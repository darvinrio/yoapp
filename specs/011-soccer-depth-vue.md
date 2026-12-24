# 011 - Soccer Depth Vue integration

## Overall task

Port the two Vue routes from the sibling `../pm-soccer-depth/apps/web` app into this
Astro site as one self-contained feature slice. The routes become
`/soccer-depth/all-venue` (match depth visualizer) and `/soccer-depth/compare`
(venue comparison replay, including client-side MP4 export). Both render inside the
existing site `Layout.astro` (site navbar + footer) with live theme sync, link from
`/visualizations`, and read the committed processed parquet/JSON data copied into
this repo.

Source app: `../pm-soccer-depth/apps/web/src` (Vue 3, Pinia, d3, hyparquet,
mp4-muxer). Source data: `../pm-soccer-depth/data/processed/`. There is no live
Python backend; `../pm-soccer-depth/apps/prep` only generates static files and stays
out of scope.

## Decisions locked with the human

| Decision      | Value                                                                                                      |
| ------------- | ---------------------------------------------------------------------------------------------------------- |
| Routes        | `/soccer-depth/all-venue`, `/soccer-depth/compare`                                                         |
| Layout        | Inside existing `Layout.astro`; site navbar/footer stay; feature owns its full-bleed app shell             |
| Theme         | Synced from the site `.dark` class (site toggle owns theme); feature CSS vars scoped to feature root       |
| Data          | Copy `data/processed/` (9 files, ~12 MB) into the slice in-repo, plain git (not LFS); prettier-ignored     |
| Scope         | Both pages fully functional, including compare MP4 export                                                  |
| Visuals entry | Add an "Interactive" link block above the gallery on `/visualizations`; no Navbar change                   |
| Architecture  | One feature slice `src/features/soccer-depth/`; Astro pages are thin route shells mounting client-only Vue |
| Prep pipeline | Out of scope; no runtime or build dependency on `../pm-soccer-depth`                                       |

## Adjacent tasks

- `specs/007-visualizations-gallery.md` — gallery filter/lightbox is frozen; the new
  interactive links sit above it and do not change tile/lightbox behaviour.
- `specs/008-professional-redesign.md` — load-bearing constraint: the site makes **no
  third-party runtime requests**. Feature fonts must be self-hosted; feature CSS must
  not leak into site chrome or overwrite site tokens.
- `specs/005-seo-geo-agent-friendly.md` — sitemap automatically includes the new
  Astro routes; do not regress `llms.txt`, BaseHead metadata, or structured data.
- `docs/er-diagram.md` — not applicable (no database/schema changes in this repo).
- Source specs in `../pm-soccer-depth/spec/` (001-007) and source
  `../pm-soccer-depth/docs/adr/` — source behaviour and visual semantics are the
  reference; do not re-design the visualizer.

## Key constants & config

| Constant / value        | Value                                                                                                                                                            |
| ----------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Depth route             | `/soccer-depth/all-venue`                                                                                                                                        |
| Compare route           | `/soccer-depth/compare`                                                                                                                                          |
| Astro page files        | `src/pages/soccer-depth/all-venue.astro`, `src/pages/soccer-depth/compare.astro`                                                                                 |
| Feature slice root      | `src/features/soccer-depth/`                                                                                                                                     |
| Data source (copy once) | `../pm-soccer-depth/data/processed/` → `src/features/soccer-depth/data/processed/`                                                                               |
| Data public base        | `/soccer-depth/data` (dev middleware + copied into `dist/soccer-depth/data` on build)                                                                            |
| Data files              | `index.json`; `<slug>/meta.json`; `<slug>/{home,draw,away}.parquet` for 2 games                                                                                  |
| Game slugs              | `man-city-vs-hull`, `liverpool-vs-tottenham`                                                                                                                     |
| Query params            | `game`, `outcome` (`home`/`draw`/`away`), `t` (whole second) — preserve current behaviour                                                                        |
| Depth defaults          | outcome `home`; compared via `urlState` (first game fallback)                                                                                                    |
| Compare defaults        | game `liverpool-vs-tottenham`, venue A `polymarket`, venue B `hyperliquid`, outcome `home`, zoom 600 s, speed 100×                                               |
| Feature root selector   | `.soccer-depth-root` + `data-soccer-depth-root` attribute                                                                                                        |
| Site navbar height      | `61px` mobile / `69px` desktop (measured); used to offset feature sticky TopBar below site navbar                                                                |
| Z-index                 | Site Navbar stays `z-50`; feature TopBar stays existing `--timeline-slider-sticky-z-index: 10`                                                                   |
| Theme mapping           | `html.dark` → `THEME_PALETTES.dark`; otherwise `THEME_PALETTES.light`; vars applied to feature root only                                                         |
| Fonts                   | Archivo Variable self-hosted via `@fontsource-variable/archivo` (imported only by slice); mono uses site's self-hosted `JetBrains Mono`, fallback `ui-monospace` |
| Export constants        | Keep source `COMPARE_EXPORT` (10 fps, 15/30/60 s, 6 Mbps, `avc1.640033`, filename `<game-slug>.mp4`)                                                             |
| New runtime deps        | `@astrojs/vue`, `vue`, `pinia`, `hyparquet`, `hyparquet-compressors`, `d3-array`, `d3-scale`, `d3-shape`, `mp4-muxer`, `@fontsource-variable/archivo`            |
| New dev deps            | `vue-tsc`, `@types/d3-array`, `@types/d3-scale`, `@types/d3-shape`                                                                                               |
| Package manager         | `bun` / `bunx` only                                                                                                                                              |

## Target slice structure

```
src/features/soccer-depth/
  index.ts                    public exports for Astro route shells
  app/entry.ts                Vue appEntrypoint — installs Pinia
  pages/AllVenuePage.vue      root for /soccer-depth/all-venue
  pages/ComparePage.vue       root for /soccer-depth/compare
  features/                   existing source feature slices (depth + compare features)
  shared/                     existing source shared modules (theme adapter, urlState, constants, ...)
  stores/                     existing Pinia stores (game, compare, filters, playback)
  charts/                     existing chart modules
  data/processed/             copied index.json, meta.json, parquet files
  data/                       loaders, book index, data-serving plugin
  style.css                   source CSS scoped under .soccer-depth-root
src/pages/soccer-depth/all-venue.astro
src/pages/soccer-depth/compare.astro
docs/adr/0001-soccer-depth-feature-slice.md
```

Preserve source relative import layout where possible (`features/*` importing
`../../shared/*`, stores importing `../shared/*`) to keep the port mechanical.

## Flows

- **Route flow**: Astro route shell renders `Layout.astro` → full-bleed feature root
  wrapping a Vue island (`client:only="vue"`). No `App.vue` pathname sniffing; each
  page has its own root component and mount/unmount lifecycle. TopBar route links use
  `DEPTH_PATH`/`COMPARE_PATH` and preserve `game`/`outcome`/`t` query params.
- **Data flow**: components → Pinia stores → data loaders → `fetch('/soccer-depth/data/...')`
  → JSON or Hyparquet parquet rows. Dev middleware serves slice files; build copies the
  same folder under `dist/soccer-depth/data/`. No requests to `../pm-soccer-depth`.
- **Theme flow**: site `DarkToggle` toggles `html.dark` (blocking head script owns
  initial class). Feature theme adapter observes `html` class changes with a
  `MutationObserver`, maps to the source palette, applies CSS custom properties to the
  feature root only, updates root `color-scheme`/`data-theme`, and dispatches the
  existing `themechange` window event so canvas heatmap re-renders. Never write CSS
  variables or `data-theme` on `document.documentElement`.
- **Export flow**: compare snapshot reads computed theme vars and dimensions from the
  feature root, clones only the feature root (not site navbar/footer), serializes
  styles + root to SVG foreignObject, encodes frames with WebCodecs + mp4-muxer.
- **Visuals entry flow**: static links on `/visualizations` → the two feature routes.

## Constraints

- Function before theme: each task ends in a working, verifiable route/behaviour; do
  not add styling polish before data/behaviour is wired.
- Each new integration is one step and one dependency group at a time.
- Do not modify site-wide theme tokens, site Navbar/Footer structure, gallery
  filter/lightbox logic, or other pages beyond the Visuals links.
- Feature CSS must not leak: no bare `html`, `body`, `:root`, `#app`, `*`, `button`,
  `::selection`, or focus-visible rules outside `.soccer-depth-root`.
- All assets self-hosted; no third-party runtime requests.
- Subagents perform one task at a time; orchestrator reviews and commits. Never merge
  PRs to `main`.

## TODO

| Task | Scope                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    | Human reviewer criterion                                                                                                                                                                                                                                                                                                                                                                                                         | Commit  |
| ---- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------- |
| 1    | **Vue foundation + route shells + ADR.** Add `@astrojs/vue`, `vue`, `pinia`, `vue-tsc`. Wire Vue integration with Pinia `appEntrypoint`. Create slice skeleton (`app/entry.ts`, placeholder `pages/AllVenuePage.vue` and `pages/ComparePage.vue`, `index.ts`) and the two Astro route shells inside `Layout.astro` with `client:only="vue"` and full-bleed feature root. Add `docs/adr/0001-soccer-depth-feature-slice.md` recording decisions and flows above.                                                                                                                                                          | `bun dev`: both `/soccer-depth/all-venue` and `/soccer-depth/compare` render placeholder content inside the site navbar/footer; `/` and other pages unchanged; no console errors; `bun run build` and `bunx vue-tsc --noEmit` pass.                                                                                                                                                                                              | c33c0be |
| 2    | **Static data slice + serving + loader probe.** Add `hyparquet`, `hyparquet-compressors`. Copy `data/processed/` into slice. Copy source `shared/` and `data/` loaders preserving layout; update `DATA_BASE_PATH` to `/soccer-depth/data`. Add slice-owned data plugin wired into `astro.config.mjs`: dev middleware serves `/soccer-depth/data/*` from slice; build copies processed data to `dist/soccer-depth/data`. Replace all-venue placeholder with a plain data probe: fetch index, select first game, fetch meta and `home.parquet`, render game list, meta summary and row count.                              | `bun dev`: `/soccer-depth/all-venue` shows both games and non-zero parquet row count; network requests to `/soccer-depth/data/index.json`, `meta.json`, `home.parquet` return 200; `/soccer-depth/compare` still placeholder; `bun run build && bun preview` loads the same data from `dist/soccer-depth/data`.                                                                                                                  | 5a970b0 |
| 3    | **All-venue match depth page.** Add `d3-array`, `d3-scale`, `d3-shape` + `@types/*`. Port source `charts/` (depth), `stores/`, depth `features/` (`timeline`, `venues`, `depth-chart`, `walk-charts`, `metrics-table`, `warnings`), and `shared` components needed by depth. Extract `App.vue` depth branch into `AllVenuePage.vue`; remove route sniffing; set route constants and `getRouteHrefs` to new routes. Copy `style.css` scoped under `.soccer-depth-root`; apply source palette to feature root temporarily from `prefers-color-scheme` so page is readable without touching site tokens.                    | `bun dev`: `/soccer-depth/all-venue` renders full visualizer with real data: game/outcome switching, play/pause, speed, timeline slider/markers/drill-down, venue list, depth chart, walk charts, metrics table, events. TopBar Compare link opens `/soccer-depth/compare` placeholder with same `game`/`outcome`/`t`. Home page styles unaffected. `bun run build` passes.                                                      | 4bf62cb |
| 4    | **Compare page + MP4 export.** Add `mp4-muxer`. Port compare features (`compare-books`, `compare-charts`, `compare-events`, `compare-export`, `compare-heatmap`, `compare-timeline`, `compare-tools`) and compare chart modules. Turn `ComparisonPage.vue` into `ComparePage.vue` root with mount/unmount and keyboard handler; wire route shell. Update TopBar route switch both ways preserving query params. Update export snapshot/video code to measure, clone and read theme vars from `[data-soccer-depth-root]` only (not site chrome/body/html), so exported MP4 contains only the compare app.                 | `bun dev`: `/soccer-depth/compare` runs full compare replay: venue selectors, outcome/outcome mids, window/event zoom/full-match, order books/ladders, heatmaps, metric charts, events, play/pause; Depth link returns to all-venue preserving state; MP4 export completes and downloads `<game-slug>.mp4` with matching theme (unsupported message on unsupported browsers); links between routes work; `bun run build` passes. | 921ef7e |
| 5    | **Site theme sync + layout polish + self-hosted font.** Add `@fontsource-variable/archivo`; import Archivo CSS only on feature routes; map mono to site JetBrains Mono. Replace temporary theme setup with site `.dark` adapter: MutationObserver on `html` class, vars on feature root only, keep `themechange` event, cleanup on unmount. Fully scope `style.css` under `.soccer-depth-root` (including `*`, focus, selection, reduced-motion). Offset sticky feature TopBar (desktop + mobile playback row) below site navbar using `61px`; adjust app min-height so site footer sits below app; verify no CSS leaks. | Dark toggle on site updates both routes live (charts, canvas heatmap, controls) and persists across reload with no flash; site pages pixel/behaviour unchanged; no `--color-*`/`--font-*` vars or `data-theme` written on `<html>`; no third-party runtime requests; Archivo loads only on soccer-depth routes; TopBar sticks directly under site navbar on scroll desktop + mobile. `bun run build` passes.                     | 8ab2b9d |
| 6    | **Visuals entry links.** Add an "Interactive" section above the masonry gallery on `/visualizations` with two accessible cards/links: "All-venue match depth" → `/soccer-depth/all-venue` and "Compare venues" → `/soccer-depth/compare`, with short descriptions, using existing site tokens and responsive 2-col → 1-col layout. Keep gallery filter/lightbox and Navbar untouched.                                                                                                                                                                                                                                    | `/visualizations` shows both interactive cards above the gallery in light/dark; clicking each navigates to the right route; back navigation works; gallery filtering/lightbox unchanged; other pages unaffected; `bun run build` passes.                                                                                                                                                                                         | 82c7faf |
| 7    | **Cleanup + final verification.** Remove dead ported code/imports/assets (no unused `App.vue` route logic, no system-theme leftovers, no sibling-repo references at runtime/build), run `bun format`, `bunx vue-tsc --noEmit`, `bun run build`. Use browser automation to verify both routes, deep links (`?game=&outcome=&t=`), theme toggle, mobile rail drawer, compare interactions, and no console/network errors; confirm spec + ADR accurate.                                                                                                                                                                     | Fresh `bun dev`: both routes pass full checklist in light/dark and mobile; deep links restore state; no console errors; `bun format` leaves no diff; `bun run build` + `bunx vue-tsc --noEmit` pass; no third-party runtime requests; all committed data loads from `/soccer-depth/data`.                                                                                                                                        | pending |

Commit hashes are filled in by the orchestrator after each task is committed. GitHub
issue creation was unavailable in this environment (fork issues disabled; token lacks
issues write), so this TODO table is the tracking source.

## Verification

1. Task-by-task dev server checks listed in the table; each task must leave the site buildable.
2. `bun format` — no diff after final task.
3. `bunx vue-tsc --noEmit` and `bun run build` — both pass.
4. `bun preview` after build — `/soccer-depth/data/*` files exist in `dist/` and both routes hydrate.
5. Browser checks (light + dark + mobile): `/soccer-depth/all-venue`, `/soccer-depth/compare`, `/visualizations`; site home/blog unaffected.
6. Search `dist` and source for `pm-soccer-depth` runtime references and third-party runtime URLs; none.
