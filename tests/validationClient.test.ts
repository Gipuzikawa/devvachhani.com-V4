import { afterEach, describe, expect, it, vi } from 'vitest';
import { createClient } from '@sanity/client';
import { validatePreviewUrl } from '@sanity/preview-url-secret';
import { validationClient } from '../server/preview/validationClient';

const origin = 'https://portfolio.example';
const studioUrl = origin + '/studio';
const grant = 'test-preview-grant';
const reader = 'test-reader';
const enableUrl = origin + '/api/preview/enable?sanity-preview-secret=' + grant;
const privateRecord = { _id: 'drafts.secret', _updatedAt: new Date().toISOString(), secret: grant, studioUrl };

function setup(response: Response, allowSharedAccess = false) {
  const transport = vi.fn<typeof fetch>().mockResolvedValue(response);
  const client = createClient({ projectId: 'testproject', dataset: 'development', token: reader,
    apiVersion: '2026-10-01', useCdn: true, perspective: 'drafts', resolveFetch: () => transport,
  });
  const validate = () => validatePreviewUrl(validationClient(client, origin, allowSharedAccess), enableUrl);
  return { transport, validate };
}

afterEach(() => vi.restoreAllMocks());
describe('preview helper diagnostics boundary', () => {
  it('posts the private grant to the official raw query endpoint without putting it in the URL', async () => {
    const { validate, transport } = setup(Response.json({ result: { private: privateRecord, public: null } }));
    await expect(validate()).resolves.toMatchObject({ isValid: true, studioOrigin: origin });
    expect(transport).toHaveBeenCalledOnce();
    const request = new Request(...transport.mock.calls[0]);
    const url = new URL(request.url);
    expect(request.method).toBe('POST');
    expect(url.origin).toBe('https://testproject.api.sanity.io');
    expect(url.pathname).toBe('/v2025-02-19/data/query/development');
    expect(url.searchParams.get('perspective')).toBe('raw');
    expect(url.searchParams.get('tag')).toBe('sanity.preview-url-secret');
    expect(url.searchParams.has('$secret')).toBe(false);
    expect(request.url).not.toContain(grant);
    expect(request.headers.get('authorization')).toBe('Bearer ' + reader);
    expect(request.headers.get('cache-control')).toBe('no-store');
    expect(request.headers.get('content-type')).toMatch(/^application\/json/);
    expect(request.redirect).toBe('manual');
    expect(await request.json()).toMatchObject({
      query: expect.stringContaining('secret == $secret'), params: { secret: grant },
    });
  });

  it.each([false, true])('only accepts a long-lived sharing secret on the legacy path (legacy: %s)', async legacy => {
    const { validate } = setup(Response.json({ result: {
      private: null, public: { secret: grant, studioUrl },
    } }), legacy);
    await expect(validate()).resolves.toMatchObject({ isValid: legacy });
  });

  it.each([null, 'malformed', 'https://other.example/studio'])('rejects invalid Studio URL %s before the helper can log secret URLs', async invalidUrl => {
    const { validate } = setup(Response.json({ result: { private: { ...privateRecord, studioUrl: invalidUrl }, public: null } }));
    const log = vi.spyOn(console, 'error').mockImplementation(() => {});
    await expect(validate()).rejects.toThrow('Invalid Studio origin');
    expect(log).not.toHaveBeenCalled();
  });

  it('redacts upstream failure details before returning control to the preview API', async () => {
    const { validate } = setup(Response.json({ error: { description: 'Rejected ' + grant + ' with ' + reader } }, { status: 400 }));
    const log = vi.spyOn(console, 'error').mockImplementation(() => {});
    await expect(validate()).rejects.toThrow(/^Preview secret validation request failed[.]$/);
    expect(log).not.toHaveBeenCalled();
  });
});
