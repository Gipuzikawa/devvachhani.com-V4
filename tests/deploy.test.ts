import { spawnSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterEach, describe, expect, it } from 'vitest';
import { getConfig } from '../server/config';
import vercel from '../vercel.json';

const hostname = 'portfolio-a1b2c3-owner.vercel.app';
const preview: NodeJS.ProcessEnv = {
  VERCEL: '1', VERCEL_ENV: 'preview', VERCEL_URL: hostname,
  VITE_SANITY_PROJECT_ID: 'project1', VITE_SANITY_DATASET: 'development',
  SANITY_STUDIO_PROJECT_ID: 'project1', SANITY_STUDIO_DATASET: 'development',
  SANITY_PROJECT_ID: 'project1', SANITY_DATASET: 'development',
  SANITY_API_READ_TOKEN: 'example-read-token', PREVIEW_SESSION_SECRET: 'example-secret'.repeat(3),
};
const production = {
  ...preview, VERCEL_ENV: 'production',
  VITE_SANITY_DATASET: 'production', SANITY_STUDIO_DATASET: 'production', SANITY_DATASET: 'production',
  SITE_ORIGIN: 'https://example.test',
};

let work: string;
afterEach(() => { if (work) rmSync(work, { recursive: true, force: true }); });

function build(env: NodeJS.ProcessEnv, flags: string[] = []) {
  work = mkdtempSync(join(tmpdir(), 'portfolio-deploy-'));
  const npm = join(work, 'npm.mjs');
  writeFileSync(npm, [
    "import { mkdirSync, writeFileSync } from 'node:fs';",
    "const step = process.argv[3];",
    "if (step === 'server:check') writeFileSync('started', 'yes');",
    "if (step === 'build' || step === 'studio:build') {",
    "  const dir = step === 'build' ? 'dist' : 'studio/dist';",
    "  mkdirSync(dir, { recursive: true });",
    "  const robots = step === 'studio:build' ? '<meta content=\"noindex\" name=\"robots\"/>' : '';",
    "  writeFileSync(dir + '/index.html', '<html><head>' + robots + '</head><body></body></html>');",
    "}",
    "if (step === 'studio:build') writeFileSync('studio-origin', process.env.SANITY_STUDIO_PREVIEW_ORIGIN ?? '');",
  ].join('\n'));
  return spawnSync(process.execPath, [fileURLToPath(new URL('../scripts/build-deploy.mjs', import.meta.url)), ...flags], {
    cwd: work, env: { ...env, npm_execpath: npm }, encoding: 'utf8',
  });
}

describe('deployed preview configuration', () => {
  it('uses the same exact generated origin for the server and Studio, and marks both staging entry pages noindex', () => {
    const result = build(preview);
    expect(result.stderr).toBe('');
    expect(result.status).toBe(0);
    expect(getConfig(preview).origin).toBe('https://portfolio-a1b2c3-owner.vercel.app');
    expect(readFileSync(join(work, 'studio-origin'), 'utf8')).toBe('https://portfolio-a1b2c3-owner.vercel.app');
    for (const entry of ['dist/index.html', 'dist/studio/index.html']) {
      const html = readFileSync(join(work, entry), 'utf8');
      expect(html).toContain('<meta name="robots" content="noindex, nofollow">');
      expect(html.match(/name="robots"/g)).toHaveLength(1);
    }
  });

  it('preserves matching explicit origins and production indexing', () => {
    const explicit = { ...production, SANITY_STUDIO_PREVIEW_ORIGIN: 'https://example.test' };
    const result = build(explicit);
    expect(result.stderr).toBe('');
    expect(result.status).toBe(0);
    expect(getConfig(explicit).origin).toBe('https://example.test');
    expect(readFileSync(join(work, 'studio-origin'), 'utf8')).toBe('https://example.test');
    expect(readFileSync(join(work, 'dist/index.html'), 'utf8')).not.toContain('noindex');
    expect(readFileSync(join(work, 'dist/studio/index.html'), 'utf8')).toContain('<meta content="noindex" name="robots"/>');
  });

  it.each(['https://portfolio.vercel.app', 'project.vercel.app.evil.test', 'vercel.app',
    'project.vercel.app/', 'project.vercel.app:443', 'project.vercel.app\n', 'one.two.vercel.app'])(
    'rejects invalid generated hostname %j at runtime', VERCEL_URL => {
      expect(() => getConfig({ ...preview, VERCEL_URL })).toThrow(/VERCEL_URL/);
    },
  );

  it.each([
    [{ ...preview, VERCEL_ENV: undefined }, /VERCEL_ENV/],
    [{ ...preview, SANITY_STUDIO_PROJECT_ID: 'other' }, /project IDs/],
    [{ ...preview, VITE_SANITY_DATASET: 'production' }, /development/],
    [{ ...preview, SANITY_STUDIO_PREVIEW_ORIGIN: 'https://other.test' }, /origins must match/],
    [{ ...preview, VITE_DRAFT_TOKEN: 'nonstandard-public-credential' }, /public environment/],
    [{ ...preview, SANITY_STUDIO_ALIAS: preview.PREVIEW_SESSION_SECRET }, /public environment/],
    [{ ...preview, SANITY_IMPORT_TOKEN: 'example-import-token' }, /SANITY_IMPORT_TOKEN/],
    [{ ...preview, SANITY_API_READ_TOKEN: undefined }, /server credentials/],
    [{ ...preview, PREVIEW_SESSION_SECRET: 'short' }, /server credentials/],
    [{ ...production, SANITY_API_READ_TOKEN: undefined }, /server credentials/],
    [{ ...production, PREVIEW_SESSION_SECRET: undefined }, /server credentials/],
    [{ ...production, PREVIEW_SESSION_SECRET: 'short' }, /server credentials/],
    [{ ...production, SITE_ORIGIN: undefined }, /SITE_ORIGIN/],
    [{ ...production, SITE_ORIGIN: 'https://example.test/' }, /HTTPS origin/],
    [{ ...production, SANITY_DATASET: 'development' }, /production/],
  ] as const)('rejects a bad deployment before starting the build (%#)', (env, message) => {
    const result = build(env);
    expect(result.status).toBe(1);
    expect(result.stderr).toMatch(message);
    expect(() => readFileSync(join(work, 'started'))).toThrow();
  });

  it('requires the target even if a cloud build has no Vercel system environment', () => {
    const result = build({}, ['--vercel']);
    expect(result.status).toBe(1);
    expect(result.stderr).toMatch(/VERCEL_ENV/);
    expect(() => readFileSync(join(work, 'started'))).toThrow();
  });

  it('uses the exact explicit Preview origin when configured', () => {
    const explicit = { ...preview, SITE_ORIGIN: 'https://staging.example.test' };
    expect(getConfig(explicit).origin).toBe('https://staging.example.test');
    const result = build(explicit);
    expect(result.status).toBe(0);
    expect(readFileSync(join(work, 'studio-origin'), 'utf8')).toBe('https://staging.example.test');
  });

  it.each([{ ...preview, SANITY_DATASET: 'production' }, { ...production, SANITY_DATASET: 'development' }])(
    'rejects a server runtime with the wrong dataset (%#)', env => {
      expect(() => getConfig(env)).toThrow();
    },
  );

  it('keeps local explicit HTTPS preview configuration', () => {
    const local = { ...preview, VERCEL: '1', VERCEL_ENV: 'development', SITE_ORIGIN: 'https://localhost:3000' };
    expect(getConfig(local).origin).toBe('https://localhost:3000');
  });
});

describe('deployment routing', () => {
  const existing = new Set(['/api/preview/session', '/studio/index.html', '/studio/static/asset.js', '/favicon.svg']);
  function route(path: string) {
    const headers: Record<string, string> = {};
    for (const rule of vercel.routes) {
      if ('handle' in rule) {
        if (existing.has(path)) return { destination: path, headers };
      } else if (rule.src && new RegExp('^(?:' + rule.src + ')$', 'i').test(path)) {
        Object.assign(headers, rule.headers);
        if (!rule.continue) {
          return { destination: rule.dest && path.replace(new RegExp(rule.src, 'i'), rule.dest), status: rule.status, headers };
        }
      }
    }
    return { headers };
  }

  it.each(['/api', '/api/', '/api/preview/not-a-function'])('returns 404 for %s', path => {
    expect(route(path).status).toBe(404);
  });

  it('keeps functions and actual files ahead of both app fallbacks', () => {
    expect(route('/api/preview/session').destination).toBe('/api/preview/session');
    expect(route('/studio/static/asset.js').destination).toBe('/studio/static/asset.js');
    expect(route('/favicon.svg').destination).toBe('/favicon.svg');
  });

  it.each(['/studio', '/studio/presentation', '/studio/structure/project;project-id'])(
    'serves Studio with the documented Dashboard frame origin on %s', path => {
      expect(route(path)).toMatchObject({
        destination: '/studio/index.html',
        headers: { 'Content-Security-Policy': "frame-ancestors 'self' https://www.sanity.io" },
      });
    },
  );

  it.each(['/', '/about', '/work', '/work/slug', '/writing', '/writing/slug', '/studio-other'])(
    'keeps the portfolio self-framed on %s', path => {
      expect(route(path)).toMatchObject({
        destination: '/index.html', headers: { 'Content-Security-Policy': "frame-ancestors 'self'" },
      });
    },
  );
});

describe('browser output audit', () => {
  it.each(['dist/studio/.env.local', 'dist/backup.tar.gz', 'dist/browser.mjs'])(
    'rejects private output at %s', path => {
      work = mkdtempSync(join(tmpdir(), 'portfolio-output-'));
      mkdirSync(join(work, 'dist/studio'), { recursive: true });
      writeFileSync(join(work, 'dist/index.html'), '<html></html>');
      writeFileSync(join(work, path), 'example-read-token');
      const result = spawnSync(process.execPath,
        [fileURLToPath(new URL('../scripts/sanity/check-bundles.mjs', import.meta.url))],
        { cwd: work, env: { SANITY_API_READ_TOKEN: 'example-read-token' }, encoding: 'utf8' });
      expect(result.status).toBe(1);
      expect(result.stderr).not.toContain('example-read-token');
    },
  );
});
