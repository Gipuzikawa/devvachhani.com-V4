# Sanity session handoff

## Phase 6 review gate — 2026-11-28

PR #17 merged Phase 5 into `development-Area` at `6e058d0`. Phase 6 runs on
`feature/sanity-vercel-cutover` in the existing isolated worktree at
`%TEMP%/devvachhani-sanity-cutover`.

The Vercel Preview serves `oir24qey/development`. Use the exact
[Preview Studio](https://devvachhani-hf9n54ak2-gipuzikawa.vercel.app/studio)
for account-backed editing and Presentation. The registered Studio and
production dry-run evidence are in the [Phase 6 log](phase-6-progress.md).
The [verification record](verification.md) distinguishes HTTP, CDN, build
and browser results. See the [editor guide](editor-guide.md) for the workflow.

## Continue Phase 6

1. Review [PR #18](https://github.com/Gipuzikawa/devvachhani.com-V4/pull/18) against `development-Area` and close the remaining
   browser acceptance on the exact Preview origin.
2. Review the 12 proposed production creates and their six relationships.
   Refresh the backup and independent authenticated raw inventory before
   any approved CMS writes.
3. Follow the [cutover and recovery guide](phase-6-cutover.md). Dev separately
   approves production Sanity writes, the Vercel Production deployment and
   DNS. Record approved targets, deployment IDs, verification and the
   separate rollback points.
4. Record live production parity and Dev's own edit, preview and publish
   acceptance before closing Phase 6.

## Working boundaries

Use the existing CLI login. Preserve editor records, Sanity-managed metadata,
other worktrees and stashes. Keep server/session/import credentials out of
browser and Studio variables. Preserve the frozen design export, public routes
and motion core. Run `npm run typegen`, `npm run build:deploy` and
`npm run lint -- --ignore-pattern design-export` from the root.
