import { execFileSync } from 'node:child_process';
import { cpSync, readFileSync, writeFileSync } from 'node:fs';
import { deploymentTarget, validateDeployEnvironment } from '../server/deploymentEnvironment.ts';

// Invoke npm through Node so this works without shell quoting on Windows.
const npm = process.env.npm_execpath;
if (!npm) throw new Error('Run through npm run build:deploy.');

const target = deploymentTarget(process.env, process.argv.includes('--vercel'));
const env = target
  ? { ...process.env, SANITY_STUDIO_PREVIEW_ORIGIN: validateDeployEnvironment(process.env, target) }
  : process.env;
for (const args of [['run', 'server:check'], ['run', 'test'], ['run', 'build'],
  ['run', 'studio:check'], ['run', 'studio:build']]) {
  execFileSync(process.execPath, [npm, ...args], { env, stdio: 'inherit' });
}
cpSync('studio/dist', 'dist/studio', { recursive: true });

if (target === 'preview') {
  const directive = '<meta name="robots" content="noindex, nofollow">';
  const robots = /<meta\b[^>]*\bname=["']robots["'][^>]*>/i;
  for (const path of ['dist/index.html', 'dist/studio/index.html']) {
    const html = readFileSync(path, 'utf8');
    if (!html.includes('</head>')) throw new Error('A staging entry page has no closing head tag.');
    writeFileSync(path, robots.test(html) ? html.replace(robots, directive) : html.replace('</head>', directive + '</head>'));
  }
}
execFileSync(process.execPath, [npm, 'run', 'check:bundles'], { env, stdio: 'inherit' });
