# Architecture

## Sanity content boundary

Work/project, Writing/article, About, Home and site settings use typed Sanity queries.
Home reads shared facts from About and resolves featured projects in the Home singleton’s order.
The persistent shell reads the Site settings singleton. `studio/` builds separately at
`/studio`, including the discovery manifest for Sanity Dashboard.
`src/sanity/` provides generated query contracts, token-free published reads, preview session state and cancellable content loading. Animated
views mount only after resolution and remount on relevant content revisions.
Session polling leaves content mounted; explicit refresh keeps same-mode content
until new data arrives, while exit/expiry immediately masks and clears drafts. Thin Vercel
handlers in `api/preview/` call `server/` for official secret validation, signed
sessions and allowlisted draft queries. Studio exchanges the short-lived grant in
a same-origin JSON POST and the server validates it against Sanity with POST.
The Vercel handlers compile as Node ESM and routes give API and Studio precedence
over the portfolio fallback. Server credentials stay outside browser bundles.

Vercel Preview uses the Sanity development dataset and its registered Preview
Studio. The Production target uses the production dataset and
`https://devvachhani.com` as the canonical preview origin. The deployment is
Ready. Custom-domain activation, exact-origin CORS and the production Studio
registration remain the final release step. See the [Phase 6 handoff](sanity/session-handoff.md).

## Layers

```
Pages (src/pages/)
  ↓ composes
Components (src/components/{ui,cards,layout,motion}/)
  ↓ animated by
Hooks (src/hooks/) + motion core (src/motion/core.ts) — GSAP + ScrollTrigger
  ↓ styled with
Design tokens (src/styles/) — CSS custom properties
  ↓ fed by
Data (src/sanity/) — typed CMS reads and shared preview state
```

## Routing

React Router with real, crawlable routes: `/` (Home), `/about`, `/work`, `/work/:slug` (project detail — unknown slugs redirect to `/work`), `/writing`, `/writing/:slug` (article reading page — unknown slugs redirect to `/writing`). A single persistent `Layout` (`src/components/layout/Layout.tsx`) renders `SiteNav` + the routed page + `SiteFooter` — the footer is always mounted so the nav's `Contact` link can jump to `#contact` with a plain in-page anchor, no route change needed.

`ScrollToTop` resets scroll position on route change (but not on hash-only navigation, so `#contact` still scrolls smoothly instead of snapping).

## Components

- `components/ui/` — `Button`, `TextLink`, `Tag`, `SectionHeading`: the core primitives, ported 1:1 from the original design system's compiled output (`design-export/designSystem/_ds_bundle.js`). Plus `Figure`, an archival figure plate that reserves its aspect ratio (empty-plate placeholder until a real image exists).
- `components/cards/` — `ProjectCard`, `ArticleCard`.
- `components/layout/` — `SiteNav`, `SiteFooter`, `Layout`, `ScrollToTop`.
- `components/motion/` — `RouteTransition`: enter-only page transition wrapping the routed `Outlet`. (The old dependency-free `Reveal` wrapper was retired when the motion foundation landed — two parallel entrance systems was one too many; the GSAP hook layer is the single system now.)

## Motion

`src/motion/core.ts` is the foundation everything animates through. It is the **only** place that calls `gsap.registerPlugin` (ScrollTrigger, CustomEase, SplitText, ScrambleText, Flip, useGSAP); it re-exports `SplitText`/`Flip` so plugin access always routes through the core; it exports `DUR`/`EASE`/`REVEAL_RISE` constants that mirror the CSS motion tokens in `src/styles/tokens/effects.css` (the token eases are registered as named `CustomEase` curves — `ds-out`, `ds-in-out`, `ds-emph`, `ds-spring` — so CSS transitions and GSAP tweens share the literal same curves); it exports `DECODE_CHARS` (the one character well every scramble draws from) and `cssToken()` (token → computed value, for tweens that need a literal color); and it exports `prefersReducedMotion()`, the single JS-side reduced-motion check. Rules for anything new: register plugins in core only, draw timing from `DUR`/`EASE` only (add a CSS token first if a new value is needed), and consult `prefersReducedMotion()` instead of calling `matchMedia` directly — reduced-motion users get content in its final state, never gated.

**The reactive-text signature — "set & print":** the two typefaces carry one identity. Serif display text is *set* — it rises into place from behind per-line masks (`useSplitReveal`); mono labels are *printed* — they scramble-settle through `DECODE_CHARS` (`useDecode`). Reactive effects live on the display layer only (headlines, eyebrows, metadata, pull quotes, CTAs); body paragraphs never animate while being read, and no effect may reflow text mid-read (`useInkResolve` is color-only for exactly this reason). Decodes guard assistive tech with an `aria-label` of the final text while scrambling.

All GSAP lifecycle runs through `@gsap/react`'s `useGSAP()` (StrictMode-safe cleanup, scoped selector queries) — no manual `useEffect` + `gsap.context()`.

The hook layer (`src/hooks/`):

- `useReveal` — canonical per-item scroll entrance: each `[data-reveal]` descendant of the ref'd container fades+rises as *it* crosses the viewport. For vertical lists and long flows.
- `useStagger` — orchestrated group entrance: the container's direct children enter as one staggered sequence when the *container* crosses the viewport. For grids/rows. Accepts `dependencies` to re-run on state change (the Work page's filter uses this to re-enter the visible set).
- `useParallax` — scrub-linked vertical drift; used on the project page's milestone figures.
- `usePinned` — pin-and-hold: the ref'd section pins through a scroll range while a scrubbed timeline (added via its `build` callback) plays. Desktop-only by design (`min-width: 900px`); below that, and under reduced motion, nothing pins and content renders in final state. Used by the project page's final-product section.
- `useFocusZoom` — scrubbed focus cycle for tall timeline blocks: zooms in (scale + opacity) as the block approaches the read line, holds completely static at scale 1 through the reading band, then zooms out and dims once the block's bottom clears it. The plateau is the point — text is never mid-scale or moving while actually being read. Transform-origin is the left edge so content stays anchored to the spine; only for blocks tall enough (>~25% viewport) that the approach/departure zones can't overlap. Used by the project page's timeline milestones (the wrapper excludes the spine node so it never scales off the 1px line).
- `useSplitReveal` — the serif signature: masked line/word/char rise via SplitText (`autoSplit` keeps line breaks honest across font load/resize). Self-animating `SectionHeading` titles, milestone titles, pull quotes, the footer sign-off.
- `useDecode` — the mono signature: every `[data-decode]` descendant scramble-settles as it crosses the viewport, with a cascade when several fire together. Eyebrows, index numbers, fact keys, colophon.
- `useInkResolve` — scrubbed per-line color resolve for *lead* display paragraphs ("the ink dries where you read"); never for body copy. About lead, F-35 closing reflection.
- `useMagnetic` — cursor lean + spring return for small interactive atoms; gated to `(hover: hover) and (pointer: fine)` via `gsap.matchMedia`, so touch devices get a static element.

Page-specific choreography (the project page's timeline spine draw + node activation, the article page's reading progress + active-TOC tracking, the Home hero) lives in per-page `useGSAP` blocks, composed from the same `DUR`/`EASE` vocabulary — hooks for the reusable patterns, inline timelines for one-off design moments.

**Reduced-motion nuance on the article page:** the reading-progress bar and active-TOC tracking are *not* gated on `prefersReducedMotion()` — they are information about reading position, not decoration, and the bar is scrub-linked so it only moves as far as the reader scrolls. Entrances/parallax degrade to static as everywhere else. Body paragraphs never animate at all: motion must not fight the act of reading.

The Home hero runs a one-off `useGSAP` timeline directly in `Home.tsx` — the reference for the "designed" feel: metas print, every headline character sets into its line (the split reverts to plain text once settled — split targets are the line spans, not the h1, so the revert keeps the recede's tween targets alive), then a scrub-linked recede peels the lines upward at different rates as the hero scrolls out. The Work index uses **Flip** for filter/layout changes: every card stays mounted, filtering toggles `display`, and `Flip.from` glides survivors to their new positions while entering/leaving cards fade through.

**Route transitions:** the original `.dc.html` prototype animated page swaps with a 3-direction disperse-out/slide-in transition (it was a hash-router SPA). That was deliberately dropped with real routes; what exists now is a deliberately *enter-only* transition (`RouteTransition` in `Layout`): the incoming page fades+rises over `--dur-slow`, no exit choreography (exit animations delay navigation), plus a cobalt hairline sweep across the top of the viewport (skipped on first load, which belongs to the hero; on article pages the sweep lands on the same line the reading-progress bar lives on). It is keyed by pathname so same-component navigations (e.g. between two future project slugs) still re-enter.

## Design tokens

`src/styles/tokens/*.css` are a direct copy of `design-export/designSystem/tokens/*.css` (colors, typography, spacing, effects, fonts, base reset) — except `fonts.css`, which now declares self-hosted `@font-face` rules over latin woff2 files in `public/fonts/` (the exact binaries Google Fonts served for the original `@import`), so font loading makes zero external requests at runtime. `src/styles/tokens.css` mirrors the original `styles.css` `@import` list. `src/styles/global.css` holds page-shell rules that lived inline in the original `Home.dc.html` (`scroll-behavior: smooth`, `::selection`, canvas background).

## Data

`src/sanity/` serves all editorial routes and shared shell copy. Versioned
import fixtures preserve the original values and route identifiers.

Articles use restricted Portable Text: native paragraphs/lists, safe link marks,
figures and pull quotes. Owned heading and drop-cap paragraph objects store a single
rich block plus metadata because native Sanity blocks cannot declare custom fields.
The adapter normalizes these for `@portabletext/react`, preserving marks, h2/h3 IDs,
TOC and figure order. Dates use ISO storage with UTC display formatting; reading
time uses 200 words/minute unless explicitly overridden. The example remains
placeholder content with its six-minute override. The CSS first letter preserves
rich inline markup in drop-cap paragraphs. Revision keys clean up animated views;
geometry refreshes after fonts/images settle, and TOC links jump instantly.

Sanity's project document holds detail content: intro, tool groups, skills,
milestones/figures, specifications and reflections. Only the F-35 has enabled
detail; its placeholder notice remains. Other archive cards still link to `/work`.

## Not yet built

See `docs/project_status.md` for the full list — most notably, the Article reading page and the F-35 project page both ship but with clearly-labelled placeholder content, since no real essays or build logs exist yet.
