# Phase 6 production cutover and recovery

Production remains behind three approvals from Dev. The proposed targets are
Sanity `oir24qey/production`, Vercel `gipuzikawa/devvachhani-com` Production,
and `https://devvachhani.com` as the canonical site and preview origin.
Use `https://devvachhani.com/studio` for the Studio registration. The proposed
`www.devvachhani.com` behavior is an HTTPS redirect to the apex. Confirm the
registrar account and Vercel-assigned DNS values before making that change.

## Before approved CMS writes

1. Close the Phase 6 PR review and capture its exact commit, deployment project,
   verified Preview and remaining browser findings. Coordinate a short editor
   pause while reading the target, importing and checking the result.
2. From `studio/`, take a unique full stream export outside the repository with
   the installed CLI. Preserve drafts and assets and keep strict asset checks.
   List the archive members, verify that `data.ndjson` is readable, check
   `assets.json` and asset members, and record the SHA-256. Reconcile against a
   fresh independent authenticated `raw` Content Lake origin count grouped by
   type and by published/draft/release/asset/managed status. Keep the backup and
   manifest private.
3. Run the read-only parity command below, using the existing authenticated
   Sanity CLI session. Review all editor metadata, hash/identity/slug conflicts,
   each dependency and any asset references. Compare the report with the prior
   approved dry run. Hold if content, conflicts or dependencies differ from the
   reviewed import. Preserve every existing editor record, draft, release and
   Sanity-managed document.

```powershell
node node_modules/@sanity/cli/bin/run.js datasets export production <new-private-archive-path> --project oir24qey --mode stream
node node_modules/@sanity/cli/bin/run.js exec scripts/production-parity.ts --with-user-token -- --project oir24qey --dataset production --mode dry-run
```

The 28 November dry run proposes 12 published seeds. Start with the three
disciplines, then create the three projects using the returned production
discipline IDs. Create the five fixed singletons and the article. Build Home
after the projects and fill its three references in fixture order. The fixtures
have no binary assets. Keep all supported route slugs and article section IDs.
The parity report's pending IDs are diagnostic markers.

After CMS approval, review and run a create-only implementation against that
exact report and explicit target. Use the validated fixture transforms,
Sanity-generated IDs for ordinary documents, and fixed IDs for the five
singletons. Serialize imports, stop on occupied identities, and capture each
created ID, revision, type, source key and transaction ID as it succeeds. On
interruption, compare the first manifest and fresh parity before proceeding.
Afterward, rerun origin parity and require 12 matches and zero creates,
preserves or conflicts for the approved seeds. Verify that each of the six
references resolves to the expected source key and type, and check published
origin and CDN content on the six routes. The Phase 6 parity command is
read-only. The existing mutation command is scoped to development.

## Frontend release and rollback

1. After Vercel Production deployment approval, set the matching three Sanity
   project/dataset pairs, `SITE_ORIGIN=https://devvachhani.com`, a dedicated
   production Viewer token and an independent session signing secret. Keep
   credentials in Vercel Production server configuration.
2. Build from an audited clean archive of the reviewed release commit. Deploy to
   Vercel Production with `--skip-domain`. Capture its ID and generated URL
   and verify build diagnostics, the six public routes, routing precedence,
   production dataset parity and credential-free logs before domain activation.
   The Studio cookie flow uses the final exact origin.
3. After separate DNS approval, save the current authoritative records and
   provider snapshot before editing only the approved records. Add the
   credentialed CORS origin and register the full Studio URL with schema
   required, against `production`, after the final hostname serves the reviewed
   site. Verify TLS, apex/www behavior, protected preview, Dashboard/Studio,
   browser acceptance and Dev's edit, preview and publish workflow.

For a hosted frontend regression after a known-good Production deployment has
served the domain, record or retrieve its exact deployment ID, confirm the
deployment still works and is eligible, then use
`vercel rollback <known-good-deployment-id> --scope gipuzikawa` with approval.
Recheck the domain aliases, API, Studio, route data and published CDN. The
registered Studio URL and CMS documents remain independent of that deployment
change. [Vercel Instant Rollback](https://vercel.com/docs/instant-rollback)

The first cutover has no verified eligible prior portfolio deployment. On
28 November the Vercel Production listing contained only the failed bootstrap.
The GitHub Pages build reports `main:/docs`, but its live URL returned 404.
Both custom-domain names served the registrar's `/lander` redirect. If the
first domain cutover fails and a verified Vercel rollback target is unavailable,
restore the saved changed DNS records in GoDaddy and verify both authoritative
servers and public HTTPS after propagation. The observed prior records were
apex A `3.33.130.190` and `15.197.148.33` (TTL 600), and `www` CNAME
`devvachhani.com` (TTL 3600). That restores the prior parking service. Preserve
all other DNS records, including mail records. Recover a working historical
portfolio separately if one becomes available.

## CMS rollback

1. Obtain separate authorization for the CMS rollback and pause editorial writes.
   Take a fresh export and raw inventory before altering content. Verify the
   pre-write export/digest and the manifest from the actual create run.
2. For the approved additive seeds only, require each currently published record
   to have the manifest ID, source key and imported revision. Check for drafts,
   release versions and incoming references from records outside the rollback
   set. Hold on any difference and review individually. Start with Home and any
   other dependents, then projects, then disciplines.
3. Use a transaction with an `ifRevisionId`-guarded patch followed by the
   corresponding delete for each reviewed record, in dependency order. A
   changed revision or a strong external reference must abort the transaction.
   Keep editor and Sanity-managed records intact. Keep both exports and the
   transaction manifest for audit.
4. Verify the uncached raw inventory and token-free published view against the
   pre-write baseline, then check CDN behavior separately. If any pre-existing
   content needs restoration, inspect the verified archive in an isolated
   recovery dataset and review the specific versions to recover. Importing an
   old archive does not remove later documents, and importing over the live
   dataset can overwrite later edits. [Sanity backup and restore guidance](https://www.sanity.io/docs/content-lake/environments)
