# Homepage Hero Entrance Implementation Plan

**Goal** Give the headline one short entrance on a fresh homepage load.

**Architecture** `App` owns the initial Home visit across route and content remounts. `HomeHero` animates the authored line spans and surrounding copy in a single scoped GSAP timeline. The shared route wrapper skips its fade and rise on Home.

**Tech stack** React Router, GSAP, Vitest

**Design** [Homepage hero entrance](../specs/2026-11-29-home-hero-entrance-design.md)

- [x] Update `tests/homePages.test.tsx` to exercise whole-line timing, Strict Mode, delayed content, route returns, and literal copy. Run it against the current behavior.
- [x] Update `src/App.tsx`, `src/pages/Home.tsx`, and `src/components/motion/RouteTransition.tsx`. Remove the unused text-pressure helper and its tokens. Refresh the motion description in `docs/architecture.md`.
- [x] Run the focused and full tests, lint, and build. Check the initial load, route return, cursor, scroll, reduced motion, and narrow layout in Chromium using local content fixtures.
