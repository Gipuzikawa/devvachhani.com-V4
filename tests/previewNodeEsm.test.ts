import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { expect, it } from 'vitest';

const root = fileURLToPath(new URL('../', import.meta.url));
const functions = ['enable', 'session', 'content', 'disable'];

it('loads the compiled preview functions in native Node ESM', () => {
  const output = mkdtempSync(join(root, 'node_modules', '.preview-node-esm-'));
  try {
    const compile = spawnSync(process.execPath, [
      'node_modules/typescript/bin/tsc', '--ignoreConfig', '--noCheck',
      '--module', 'NodeNext', '--rootDir', '.', '--outDir', output,
      ...functions.map(action => `api/preview/${action}.ts`),
    ], { cwd: root, encoding: 'utf8' });
    expect(compile.status, compile.stdout + compile.stderr).toBe(0);

    writeFileSync(join(output, 'package.json'), '{"type":"module"}');
    const load = spawnSync(process.execPath, [
      '--input-type=module', '--eval',
      `import assert from 'node:assert/strict';
      for (const action of ${JSON.stringify(functions)}) {
        const { default: handler } = await import('./api/preview/' + action + '.js');
        assert.equal(typeof handler, 'function', action);
      }`,
    ], { cwd: output, encoding: 'utf8' });
    expect(load.status, load.stderr).toBe(0);
  } finally {
    rmSync(output, { recursive: true, force: true });
  }
});
