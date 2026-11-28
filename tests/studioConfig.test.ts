import { createClient } from '@sanity/client';
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { resolve } from '../studio/presentation/resolve';
import { structure } from '../studio/structure';

const studioRequire = createRequire(new URL('../studio/sanity.config.ts', import.meta.url));
const origin = 'https://example.test';
const singletonIds = ['homePage', 'aboutPage', 'workPage', 'writingPage', 'siteSettings'];
const ordinaryTypes = ['project', 'article', 'discipline'];

beforeAll(() => {
  vi.stubEnv('SANITY_STUDIO_PROJECT_ID', 'example');
  vi.stubEnv('SANITY_STUDIO_DATASET', 'development');
  vi.stubEnv('SANITY_STUDIO_PREVIEW_ORIGIN', origin);
});
afterAll(() => vi.unstubAllEnvs());

it('opens five fixed document editors before the three ordinary lists', async () => {
  const { default: config } = await import('../studio/sanity.config');
  const { createSourceFromConfig } = await import(pathToFileURL(studioRequire.resolve('sanity')).href);
  const { createStructureBuilder, ListBuilder } =
    await import(pathToFileURL(studioRequire.resolve('sanity/structure')).href);
  const source = await createSourceFromConfig({
    ...config,
    currentUser: { id: 'editor', name: 'Editor', email: 'editor@example.test', role: 'editor', roles: [] },
    getClient: ({ apiVersion }: { apiVersion: string }) => createClient({ projectId: 'example', dataset: 'development', useCdn: false, apiVersion }),
  });
  const builder = createStructureBuilder({ source, perspectiveStack: ['published'] });
  const root = structure(builder, { ...builder.context, documentStore: source.documentStore });
  if (!(root instanceof ListBuilder)) throw new Error('Expected the Portfolio list');
  const items = root.serialize().items.filter(item => item.type === 'listItem');
  expect(items.map(item => item.id)).toEqual([...singletonIds, ...ordinaryTypes]);
  for (const [index, id] of singletonIds.entries()) {
    expect(items[index].child).toMatchObject({ type: 'document', id, options: { id, type: id } });
    const actions = source.document.actions({ documentId: id, schemaType: id, versionType: 'published', releaseId: undefined });
    expect(actions.map(action => action.action)).toContain('publish');
    expect(actions.map(action => action.action)).not.toContain('duplicate');
    expect(actions.map(action => action.action)).not.toContain('delete');
    expect(source.document.resolveNewDocumentOptions({ type: 'structure', schemaType: id })).toEqual([]);
  }
  expect(source.document.resolveNewDocumentOptions({ type: 'global' }).map(option => option.templateId).sort())
    .toEqual(['article', 'discipline', 'project']);
  for (const schemaType of ordinaryTypes) {
    const actions = source.document.actions({ documentId: 'ordinary-doc', schemaType, versionType: 'published', releaseId: undefined });
    expect(actions.map(action => action.action)).toEqual(expect.arrayContaining(['delete', 'duplicate']));
  }
});

const createPreviewSecret = vi.hoisted(() => vi.fn());
vi.mock('../studio/node_modules/@sanity/preview-url-secret/dist/create-secret.js', () => ({ createPreviewSecret }));

describe('Presentation signed entry', () => {
  async function presentationOptions() {
    const { default: config } = await import('../studio/sanity.config');
    return config.plugins?.flatMap(plugin => Array.isArray(plugin.tools) ? plugin.tools : [])
      .find(tool => tool.name === 'presentation')?.options;
  }

  function renderHeader(options: Awaited<ReturnType<typeof presentationOptions>>, props: Record<string, unknown>) {
    // The Studio has its own React install. Use its renderer for the real header.
    const { createElement } = studioRequire('react');
    const { renderToStaticMarkup } = studioRequire('react-dom/server');
    return renderToStaticMarkup(createElement(options.components.unstable_header.component, props));
  }

  afterEach(() => {
    vi.unstubAllGlobals();
    createPreviewSecret.mockReset();
  });

  it('configures a clean initial resolver, omits native query entry and delegates the header with Share disabled', async () => {
    const options = await presentationOptions();
    expect(options.allowOrigins).toEqual([origin]);
    expect(options.previewUrl.initial).toBeTypeOf('function');
    expect(options.previewUrl).not.toHaveProperty('previewMode');
    const renderDefault = vi.fn().mockReturnValue('default toolbar');
    const props = { canSharePreviewAccess: true, targetOrigin: origin, renderDefault };
    expect(renderHeader(options, props)).toBe('default toolbar');
    expect(renderDefault).toHaveBeenCalledWith({ ...props, canSharePreviewAccess: false });
  });

  it.each([200, 401])('exchanges the secret before iframe navigation after session status %d', async status => {
    const fetch = vi.fn().mockResolvedValueOnce(new Response(JSON.stringify({ active: false }), { status }))
      .mockResolvedValueOnce(new Response(null, { status: 204 }));
    vi.stubGlobal('fetch', fetch);
    createPreviewSecret.mockResolvedValue({ secret: 'test-studio-secret' });
    const client = createClient({ projectId: 'example', dataset: 'development', apiVersion: '2026-10-01', useCdn: false });
    const { previewUrl } = await presentationOptions();
    expect(await previewUrl.initial({ client, origin })).toBe(origin);
    const requestOptions = { credentials: 'same-origin', cache: 'no-store', redirect: 'error' };
    expect(fetch).toHaveBeenNthCalledWith(1, '/api/preview/session', requestOptions);
    expect(createPreviewSecret).toHaveBeenCalledWith(client, 'portfolio-presentation', origin + '/studio');
    expect(fetch).toHaveBeenNthCalledWith(2, '/api/preview/enable', { ...requestOptions, method: 'POST',
      headers: { 'Content-Type': 'application/json' }, body: '{"secret":"test-studio-secret"}',
    });
  });

  it('reuses an active signed session and skips setup from standalone Studio', async () => {
    const fetch = vi.fn().mockResolvedValue(new Response(JSON.stringify({ active: true,
      projectId: 'example', dataset: 'development', expiresAt: Date.now() + 60_000,
    })));
    vi.stubGlobal('fetch', fetch);
    const { previewUrl } = await presentationOptions();
    expect(await previewUrl.initial({ origin })).toBe(origin);
    expect(await previewUrl.initial({ origin: 'http://localhost:3333' })).toBe(origin);
    expect(fetch).toHaveBeenCalledOnce();
    expect(createPreviewSecret).not.toHaveBeenCalled();
  });

  it('opens the clean preview with an accessible Studio alert and retry after exchange fails', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValueOnce(new Response('{"active":false}'))
      .mockRejectedValueOnce(new Error('test-studio-secret'))
      .mockResolvedValueOnce(new Response('{"active":false}'))
      .mockResolvedValueOnce(new Response(null, { status: 204 })));
    createPreviewSecret.mockResolvedValue({ secret: 'test-studio-secret' });
    const options = await presentationOptions();
    const props = { canSharePreviewAccess: true, targetOrigin: origin, renderDefault: () => 'default toolbar' };
    await expect(options.previewUrl.initial({ origin })).resolves.toBe(origin);
    const fallback = renderHeader(options, props);
    expect(fallback).toContain('default toolbar');
    expect(fallback).toContain('<span role="alert">Draft preview could not start.</span>');
    expect(fallback).toContain('<button type="button">Reload Studio</button>');
    expect(fallback).not.toContain('test-studio-secret');

    await expect(options.previewUrl.initial({ origin })).resolves.toBe(origin);
    expect(renderHeader(options, props)).toBe('default toolbar');
  });
});

describe('Presentation route resolution', () => {
  it.each([
    ['/', 'homePage'], ['/about', 'aboutPage'], ['/work', 'workPage'], ['/writing', 'writingPage'],
  ])('binds %s to its fixed singleton ID', (route, id) => {
    const resolver = resolve?.mainDocuments?.find(entry => entry.route === route);
    const context = { origin, params: {}, path: route };
    expect(resolver?.resolve?.(context) ?? resolver).toMatchObject({
      filter: '_type == $type && _id == $id',
      params: { type: id, id },
    });
  });

  it.each([
    ['/work/:slug', '_type == "project" && detailEnabled == true && slug.current == $slug'],
    ['/writing/:slug', '_type == "article" && slug.current == $slug'],
  ])('binds %s to a validated slug parameter', (route, filter) => {
    const select = resolve?.mainDocuments?.find(entry => entry.route === route)?.resolve;
    expect(select).toBeTypeOf('function');
    const selectSlug = (slug: string) => select?.({ origin, params: { slug }, path: route.replace(':slug', slug) });
    for (const slug of ['a1-slug', 'a'.repeat(160)]) {
      expect(selectSlug(slug)).toEqual({ filter, params: { slug } });
    }
    for (const slug of ['', 'a'.repeat(161), 'foo--bar', 'A-1', 'a/b', 'a%2Fb', 'foo\n']) {
      expect(selectSlug(slug)).toBeUndefined();
    }
  });

  it('offers settings on all editorial entry points and retains the other document locations', () => {
    const locations = resolve?.locations;
    if (!locations || typeof locations === 'function') throw new Error('Expected location mappings');
    function urls(type: string, doc?: Record<string, unknown>) {
      const location = locations![type];
      if (!location || typeof location === 'function') return undefined;
      return ('resolve' in location ? location.resolve(doc ?? null) : location)?.locations.map(entry => entry.href);
    }
    expect(urls('siteSettings')).toEqual(['/', '/about', '/work', '/writing']);
    expect(urls('homePage')).toEqual(['/']);
    expect(urls('aboutPage')).toEqual(['/about', '/']);
    expect(urls('workPage')).toEqual(['/work']);
    expect(urls('writingPage')).toEqual(['/writing']);
    expect(urls('discipline')).toEqual(['/work']);
    expect(urls('project', { slug: 'example-slug', detailEnabled: true })).toEqual(['/work', '/work/example-slug']);
    expect(urls('project', { slug: 'example-slug', detailEnabled: false })).toEqual(['/work']);
    expect(urls('article', { slug: 'example-slug' })).toEqual(['/writing', '/writing/example-slug']);
    for (const slug of ['a'.repeat(161), 'foo--bar', 'foo\n']) {
      expect(urls('project', { slug, detailEnabled: true })).toEqual(['/work']);
      expect(urls('article', { slug })).toEqual(['/writing']);
    }
  });
});
