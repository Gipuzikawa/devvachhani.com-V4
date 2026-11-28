# Sanity Phase 6 execution checklist

Base: PR #17 merged into `development-Area` at `6e058d0`.
Use the approved October design and its Phase 6 plan as the scope.

## Global constraints

Stage in the owned `gipuzikawa` Vercel account with `oir24qey/development`.
Vercel project inventory was empty. Use an unlinked Vercel project and deploy
with the Preview target. Keep Git deployment automation, production writes,
production deployment and DNS behind Dev's explicit approval. Preserve existing
Vite routes, motion, tokens, credentials, editor data and the frozen export.
Keep a separate rollback point for frontend and CMS. Record actual evidence.

### Task 1 — Reproducible staging runtime and routing

- Check the installed build/runtime boundaries. Keep both lockfile installs and
  root output assembly. Validate cloud public/server project and dataset
  agreement before building. Preview uses development. Production requires
  production and a reviewed, explicit origin. Preview may use the exact
  Vercel-provided deployment hostname. Derive the identical Studio and server
  origin from trusted configuration. Reject mismatches and request-derived hosts.
- Keep API Functions/404s ahead of Studio files, nested Studio routes and the
  six portfolio routes. Keep a self-only iframe policy for portfolio previews
  and handle the required explicit Sanity Dashboard Studio frame origin if
  verified. Add explicit noindex to staging HTML and Studio paths, preserve
  preview responses' existing noindex/private/no-store. Audit upload and output
  for environment files and credentials. Add focused regressions for boundaries.

### Task 2 — Signed preview without logging credentials

- Vercel's Runtime Logs can show request search parameters, and Log Drains can
  retain a path with its query. Use same-origin Studio to establish the draft
  session with a bounded JSON POST carrying the short-lived Sanity secret.
  Sanity's supported Presentation preview-mode resolver can perform the exchange
  before navigating the iframe and return a clean URL. Confirm the installed
  Studio API behavior. Keep credentials out of URL, response body and log
  messages. Keep local Phase 0–5 verifiers usable. Disable legacy query entry in
  cloud environments and protect the POST with exact origin and safe redirect
  validation. Add focused tests for configuration, transport and session security.
- Check the host with a non-secret canary. Verify signed staging entry, draft
  isolation, publish, exit and cookie attributes. Browser verification covers
  Studio and standalone, including iframe cookie behavior and expired sessions.

### Task 3 — Production backup and read-only parity

- Export `oir24qey/production` with drafts and assets. Keep raw backup outside
  the repository and verify archive readability, SHA-256, inventory and asset
  presence. Compare the backup to an authenticated read-only inventory. Record
  locator/digest without logging private content.
- Build production parity from the reviewed Phase 1–5 fixtures. Inspect the
  production dataset only. Resolve referenced IDs by source keys in the target,
  with placeholders in the report for approved missing records. Compare existing
  documents, surface drafts/editor and asset conflicts, and provide safe
  create-only/rollback steps. Do not enable or run production mutations until
  approved. Test the report and conflict behavior.

### Task 4 — Staging and approval checkpoint

- Provision or reuse the verified project in the owned account. Scope secrets and
  development configuration to Preview. Use dedicated preview credentials. Verify
  the generated HTTPS URL, exact CORS, Sanity Studio registration and schema.
  Check local and hosted API/Studio/SPA precedence, noindex, and negative requests.
- Run the approved matrix on Home, About, Work, F-35, Writing and article at
  desktop/375px with standard/reduced motion. Check links, filters, layout, TOC,
  Contact, direct links, motion cleanup and signed editorial workflow. Record
  automated, HTTP, CDN and browser outcomes separately. Keep independent checks
  moving if access is unavailable.
- Finish the editor guide and update repo docs with verified status. Verify the
  prior frontend deployment and DNS provider without changes. Present targets,
  import results, risks and recovery steps. Obtain production approval before
  writes, deployment or DNS. Use a reviewed PR for release and keep the goal
  open through production parity and Dev's edit, preview and publish acceptance.
