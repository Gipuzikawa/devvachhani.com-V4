# Sanity session handoff

## Phase 6 checkpoint — 2026-11-28

[PR #18](https://github.com/Gipuzikawa/devvachhani.com-V4/pull/18) merged into
`development-Area` at `d43b6a1` after Dev verified editing, previewing and
publishing in [Preview Studio](https://devvachhani-hf9n54ak2-gipuzikawa.vercel.app/studio)
on `oir24qey/development`.

Dev separately approved the production import and deployment. All 12 approved
records were published to `oir24qey/production` and verified. That exact merge
built [Vercel Production](https://vercel.com/gipuzikawa/devvachhani-com/7WQEjfstKCEtgtnohWVQiYAGBWZF)
with `--skip-domain`. The deployment is Ready. See the [Phase 6 log](phase-6-progress.md)
for the private backup and receipt locations and the [verification record](verification.md)
for the results and browser limits.

## Final open step

Dev deferred the custom-domain and DNS cutover. The apex and www still serve
the registrar. Use [Preview Studio](https://devvachhani-hf9n54ak2-gipuzikawa.vercel.app/studio)
with the [editor guide](editor-guide.md) for staging.

1. Resume only after Dev explicitly approves the domain and DNS changes.
   Follow the [cutover and recovery guide](phase-6-cutover.md) for current DNS
   values, canonical Sanity CORS and external Studio registration.
2. Verify the canonical site and Studio, including the browser matrix, published
   parity and Dev's production edit, preview and publish workflow. Close Phase 6
   after recording those results.

## Working boundaries

Use the existing CLI login and the isolated `%TEMP%/devvachhani-sanity-cutover`
worktree. Branch from updated `development-Area` for new changes. Preserve
editor records, Sanity-managed metadata,
other worktrees and stashes. Keep server/session/import credentials out of
browser and Studio variables. Preserve the frozen design export, public routes
and motion core. Run `npm run typegen`, `npm run build:deploy` and
`npm run lint -- --ignore-pattern design-export` from the root.
