# Phase 6 progress

## Integration and staging

- Phase 5 merged into `development-Area` at `6e058d0` after Dev authorized
  PR #17. Phase 6 starts from that commit in its own worktree.
- Vercel CLI and MCP confirmed an empty project inventory in the owned
  `gipuzikawa` Hobby scope. The new `devvachhani-com` project uses Node 24,
  system environment variables, and no Git integration. Its Preview environment
  uses `oir24qey/development`. The Studio entry point will be publicly reachable
  for Sanity Dashboard, with Studio sign-in and the portfolio draft boundary
  enforced by Sanity and the signed session. Vercel project authentication was
  disabled before its first Preview deploy.
- Set the three project/dataset pairs in Preview only, reused the dedicated
  development Viewer credential, and generated a separate Preview session
  signer. The two server values are stored as Secret in Vercel Preview.
  The generated deployment host supplies the exact Studio and server origin.

- Vercel rejected a Preview-first deploy on the empty project. Dev approved a
  two-file static noindex bootstrap on its Production target with `--skip-domain`.
  Vercel downloaded those two files but applied the portfolio's npm command, so
  the placeholder build failed before serving a page. The deployment record
  allowed a subsequent Preview. [Vercel first-deploy behavior](https://vercel.com/blog/default-production-domain)
- Submitted reviewed commit `b091c10` from a clean Git archive to Vercel Preview.
  It uses the new local-verified Studio POST exchange, outbound Content Lake
  POST, and editor retry alert. Vercel acknowledged environment `preview`.
  This deployment was Ready, but the preview session API returned 500 because
  Node could not resolve an extensionless ESM import.

## Staging recovery — 2026-11-28

- Commit `055b394` adds an API-scoped NodeNext configuration and explicit
  deployed import specifiers. The independent reviewer reproduced the baseline
  error and loaded all four fixed handlers using native Node 24.
- Commit `92abc53` assembles the Studio discovery manifest and its schema and
  tool JSON files under `/studio/static/`. The local deploy build verified the
  artifacts and the credential scan.
- Submitted clean archive `92abc53` to Preview
  `dpl_A4bPaexj6dhCQW2FTjKfiW9qjdxa` after auditing 183 upload paths.
  [Preview deployment](https://devvachhani-o183m4ri9-gipuzikawa.vercel.app)

## Reviewed staging candidate

- `438aa18` fixes shared navigation overflow at 375px and keeps article
  anchors clear of the sticky bar. `7b2b403` adds matching build and runtime
  credential checks. The Node ESM, parity and candidate fixes were
  independently reviewed.
- Vercel Preview `dpl_HwnPQE7NHkE26wT9ht7FHbGN68EE` is Ready from `7b2b403`.
  The hosted and local builds passed 307 tests, and the hosted public and
  signed HTTP checks passed. See the [verification record](verification.md)
  for browser, CDN, routing and log evidence.
- [Preview Studio](https://devvachhani-hf9n54ak2-gipuzikawa.vercel.app/studio) uses `oir24qey/development`.
  Sanity registered this exact Studio, verified its eight document types
  and retired the superseded Preview CORS origin.
  [PR #18](https://github.com/Gipuzikawa/devvachhani.com-V4/pull/18) is open
  against `development-Area` for human review.

## Production backup and existing frontend

- A full stream export of `oir24qey/production` was taken before writes. It is
  outside the repository at
  `%LOCALAPPDATA%/devvachhani-cms-backups/oir24qey-production-20261127T185956Z.tar.gz`.
  The readable 200-byte archive has no exported documents or asset files. SHA-256
  `f092bce8fdc97ffe266e25fe6ea4a20a3e947b7af66dee5208aa168487f9c0b6`.
- An independent authenticated raw read showed zero editorial documents, drafts,
  release versions or assets, and 12 Sanity-managed records (11 groups and one
  retention record). These managed records are outside the content export and
  must be preserved. On 28 November, a separate authenticated origin query and
  the refreshed parity report confirmed the same inventory. A new verified
  full stream export is
  `%LOCALAPPDATA%/devvachhani-cms-backups/oir24qey-production-20261128T110544Z.tar.gz`.
  It contains empty data, an empty asset map and empty files/images directories.
  SHA-256 `fb26da64fc2b13e7525c264a70989b39b32c1d5e2be83c9a2f48b2c272525d03`.
  Refresh both before any approved writes.
- GitHub Pages reports `main:/docs` and latest built commit
  `aec3e22a343e6185df938872145d0ebc0c3fde38`. Its published project URL returned
  HTTP 404. Treat it as a historical build until a working rollback URL is
  verified. On 28 November the only Vercel Production deployment remained
  the failed bootstrap.
- The public apex and www hosts returned HTTP 200 before cutover. GoDaddy's
  authoritative servers returned two apex A records, `3.33.130.190` and
  `15.197.148.33` with TTL 600, and a `www` CNAME to the apex with TTL 3600.
  Both HTTPS names served a page that redirects to the registrar landing path.
  Vercel found a scope-level record for the domain and reported it needs
  project assignment to show the required DNS records.
  The [cutover and recovery guide](phase-6-cutover.md) records the proposed
  targets and separate rollback steps. Verify ownership and save a fresh
  provider snapshot before changing DNS.

## Production parity

The independently reviewed production report proposes 12 creates, zero matches,
zero preserves and zero conflicts. It reports no editor documents, assets or
asset references. The three projects each depend on a development-independent
discipline source key. The Home singleton depends on the three project source
keys. All six references have report-only placeholders because the production
target has no matching editorial documents. The remaining five seeds are the
article and the Work, Writing, About and Site settings singletons. The dry run
ran again after the asset-reference correction in `eeca427` with the same counts.

## Pending

Hands-on Studio browser acceptance and human PR review remain open.
Production writes, deployment and DNS require Dev's separate approvals.
