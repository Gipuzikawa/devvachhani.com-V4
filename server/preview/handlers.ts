import type { IncomingMessage, ServerResponse } from 'node:http';
import { urlSearchParamPreviewSecret, validatePreviewUrl } from '@sanity/preview-url-secret';
import { getConfig, type PreviewConfig } from '../config.js';
import { draftClient } from '../sanityClient.js';
import { parseQueryRequest, queryRegistry } from '../../src/sanity/queryRegistry.js';
import { COOKIE_NAME, issueSession, readCookie, sessionCookie, sessionExpiresAt } from './session.js';
import { safeRedirect } from './redirect.js';
import { validationClient } from './validationClient.js';

type Action = 'enable' | 'session' | 'content' | 'disable';
type Dependencies = {
  config: () => PreviewConfig;
  validate: (config: PreviewConfig, url: string, allowSharedAccess: boolean) => Promise<{ isValid: boolean; redirectTo?: string; studioPreviewPerspective?: string | null }>;
  fetch: (config: PreviewConfig, query: string, params: Record<string, string>) => Promise<unknown>;
};
const defaults: Dependencies = {
  config: getConfig,
  validate: (config, url, allowSharedAccess) =>
    validatePreviewUrl(validationClient(draftClient(config), config.origin, allowSharedAccess), url),
  fetch: (config, query, params) => draftClient(config).fetch(query, params),
};
function send(res: ServerResponse, status: number, body: unknown) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.end(JSON.stringify(body));
}
const maxBodyBytes = 2048;
const enablePath = '/api/preview/enable';

async function body(req: IncomingMessage): Promise<unknown> {
  if (req.headers['content-type']?.split(';', 1)[0].trim().toLowerCase() !== 'application/json') {
    throw new Error('Expected JSON');
  }
  if (Number(req.headers['content-length'] ?? 0) > maxBodyBytes) throw new Error('Request too large');
  // Vercel replays raw data/end events after buffering. Its parsed body getter
  // loses the original byte count, including whitespace in a chunked request.
  const bytes = await new Promise<Buffer>((resolve, reject) => {
    let length = 0;
    const chunks: Buffer[] = [];
    req.on('data', (chunk: Buffer) => {
      if (length > maxBodyBytes) return;
      length += chunk.length;
      if (length > maxBodyBytes) {
        chunks.length = 0;
        reject(new Error('Request too large'));
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      if (length <= maxBodyBytes) resolve(Buffer.concat(chunks, length));
    });
    req.on('error', reject);
  });
  return JSON.parse(bytes.toString('utf8'));
}

async function exchangeSecret(req: IncomingMessage, res: ServerResponse, config: PreviewConfig, validate: Dependencies['validate']) {
  if (req.headers.origin !== config.origin) return send(res, 403, { error: 'Origin rejected' });
  if (req.url !== enablePath) return send(res, 400, { error: 'Invalid preview request' });
  try {
    const input = await body(req);
    if (!input || typeof input !== 'object' || Object.keys(input).length !== 1 || !('secret' in input) ||
      typeof input.secret !== 'string' || input.secret.length > 512 || !input.secret.trim()) {
      return send(res, 400, { error: 'Invalid preview request' });
    }
    // The official validator expects a URL. This synthetic URL stays in memory.
    const url = new URL(enablePath, config.origin);
    url.searchParams.set(urlSearchParamPreviewSecret, input.secret);
    const result = await validate(config, url.href, false);
    if (!result.isValid) return send(res, 401, { error: 'Invalid preview secret' });
    res.setHeader('Set-Cookie', sessionCookie(issueSession(config)));
    res.statusCode = 204;
    return res.end();
  } catch { return send(res, 400, { error: 'Invalid preview request' }); }
}
export function createHandler(action: Action, dependencies: Partial<Dependencies> = {}) {
  const deps = { ...defaults, ...dependencies };
  return async (req: IncomingMessage, res: ServerResponse) => {
    res.setHeader('Cache-Control', 'private, no-store');
    res.setHeader('X-Robots-Tag', 'noindex, nofollow');
    res.setHeader('Referrer-Policy', 'no-referrer');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    const method = action === 'session' ? 'GET' : 'POST';
    const legacyRequest = action === 'enable' && req.method === 'GET';
    if (req.method !== method && !legacyRequest) {
      res.setHeader('Allow', method);
      return send(res, 405, { error: 'Method not allowed' });
    }
    let config: PreviewConfig;
    try { config = deps.config(); } catch { return send(res, 503, { error: 'Preview is unavailable' }); }
    if (legacyRequest && !config.allowLegacyQuery) {
      res.setHeader('Allow', 'POST');
      return send(res, 405, { error: 'Method not allowed' });
    }
    if ((action === 'disable' || action === 'content') && req.headers.origin !== config.origin) {
      return send(res, 403, { error: 'Origin rejected' });
    }
    if (action === 'enable') {
      if (!legacyRequest) return exchangeSecret(req, res, config, deps.validate);
      try {
        if (!req.url || req.url.length > 4096 || !req.url.startsWith(enablePath + '?')) {
          return send(res, 400, { error: 'Invalid preview link' });
        }
        const url = new URL(req.url, config.origin);
        const secret = url.searchParams.get(urlSearchParamPreviewSecret);
        if (!secret || secret.length > 512 || !secret.trim()) return send(res, 400, { error: 'Invalid preview link' });
        if (url.searchParams.has('sanity-preview-variant')) return send(res, 400, { error: 'Unsupported preview variant' });
        const perspective = url.searchParams.get('sanity-preview-perspective');
        if (perspective && perspective !== 'drafts') return send(res, 400, { error: 'Unsupported perspective' });
        // Preflight the redirect before passing the secret URL to the official validator.
        const destination = safeRedirect(url.searchParams.get('sanity-preview-pathname') ?? '/', config.origin);
        const result = await deps.validate(config, url.href, true);
        if (!result.isValid) return send(res, 401, { error: 'Invalid preview link' });
        if (result.studioPreviewPerspective && result.studioPreviewPerspective !== 'drafts') {
          return send(res, 400, { error: 'Unsupported perspective' });
        }
        const redirect = result.redirectTo ? safeRedirect(result.redirectTo, config.origin) : destination;
        res.setHeader('Set-Cookie', sessionCookie(issueSession(config)));
        res.setHeader('Location', redirect);
        res.statusCode = 303;
        return res.end();
      } catch { return send(res, 400, { error: 'Invalid preview link' }); }
    }
    if (action === 'disable') {
      // Exiting needs no valid session, so expired sessions can always be cleared.
      res.setHeader('Set-Cookie', sessionCookie('', true));
      return send(res, 200, { active: false });
    }
    const cookie = readCookie(req.headers.cookie);
    const expiresAt = cookie ? sessionExpiresAt(cookie, config) : undefined;
    const active = expiresAt !== undefined;
    if (action === 'session' && !active) {
      const present = (req.headers.cookie ?? '').includes(`${COOKIE_NAME}=`);
      return send(res, present ? 401 : 200, { active: false });
    }
    if (!active) return send(res, 401, { error: 'Preview session expired. Re-enter from Studio.' });
    if (action === 'session') return send(res, 200, { active: true, projectId: config.projectId,
      dataset: config.dataset, expiresAt });
    let request: ReturnType<typeof parseQueryRequest>;
    try { request = parseQueryRequest(await body(req)); }
    catch { return send(res, 400, { error: 'Invalid content request' }); }
    try { return send(res, 200, { result: await deps.fetch(config, queryRegistry[request.name], request.params) }); }
    catch { return send(res, 502, { error: 'Content could not be loaded' }); }
  };
}
