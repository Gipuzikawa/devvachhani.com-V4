import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { SERVER_CREDENTIALS } from '../../server/deploymentEnvironment.ts';

if (existsSync('.env.local')) process.loadEnvFile('.env.local');
const secrets = SERVER_CREDENTIALS.map(name => process.env[name]).filter(Boolean);
function inspect(directory) {
  for (const entry of readdirSync(directory, { withFileTypes: true })) {
    const path = join(directory, entry.name);
    if (/^\.env(?:\.|$)|\.(?:tar|tgz|gz|zip|ndjson|jsonl|pem|key)$/i.test(entry.name) || entry.isSymbolicLink()) {
      throw new Error('A private file or link was found in browser output.');
    }
    if (entry.isDirectory()) inspect(path);
    else if (secrets.length) {
      const content = readFileSync(path);
      if (secrets.some(secret => content.includes(secret))) throw new Error('A server credential was found in browser output.');
    }
  }
}
if (!existsSync('dist/index.html')) throw new Error('Build the frontend before checking bundles.');
inspect('dist');
if (existsSync('studio/dist')) inspect('studio/dist');
console.log('PASS: browser output contains none of the ' + secrets.length + ' configured server credentials.');
