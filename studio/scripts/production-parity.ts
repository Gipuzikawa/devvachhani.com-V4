import { getCliClient } from 'sanity/cli';
import { runProductionParity } from '../../scripts/sanity/productionParity';

async function main() {
  const report = await runProductionParity(process.argv.slice(2), config => {
    const token = process.env.SANITY_AUTH_TOKEN;
    if (!token || token === process.env.SANITY_IMPORT_TOKEN) throw new Error('Authenticated read access is required.');
    return { fetch: query => getCliClient({ ...config, token }).fetch(query) };
  });
  console.log(JSON.stringify(report, null, 2));
  if (report.totals.conflict || report.assetReferences.some(asset => asset.status !== 'retained')) process.exitCode = 2;
}

main().catch(() => {
  console.error('Production parity stopped. Check the explicit production dry-run arguments and authenticated Sanity read access.');
  process.exitCode = 1;
});
