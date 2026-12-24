# 0001 - Soccer depth as a self-contained Vue feature slice

- Status: Accepted
- Date: 2026-12-24
- Spec: `specs/011-soccer-depth-vue.md`

## Context

The sibling app `../pm-soccer-depth/apps/web` (Vue 3, Pinia, d3, hyparquet,
mp4-muxer) holds two routes: an all-venue match depth visualizer and a venue
comparison replay with client-side MP4 export. This site is Astro and must keep
rendering both inside its existing `Layout.astro` (site navbar + footer), with
no third-party runtime requests (spec 008), no change to the frozen
visualizations gallery (spec 007), and no regression to SEO/sitemap behaviour
(spec 005). There is no live Python backend; `../pm-soccer-depth/apps/prep` only
generates static files and stays out of scope.

## Decision

Port both Vue routes into one feature slice and mount each from a thin Astro
route shell:

| Decision      | Value                                                                                                                                                                                     |
| ------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Routes        | `/soccer-depth/all-venue`, `/soccer-depth/compare`                                                                                                                                        |
| Astro pages   | `src/pages/soccer-depth/all-venue.astro`, `src/pages/soccer-depth/compare.astro`                                                                                                          |
| Slice root    | `src/features/soccer-depth/` (pages, features, shared, stores, charts, data, `style.css`)                                                                                                 |
| Vue wiring    | `@astrojs/vue` with `appEntrypoint: ./src/features/soccer-depth/app/entry.ts` installing Pinia                                                                                            |
| Mounting      | `client:only="vue"` inside `.soccer-depth-root` (`data-soccer-depth-root`), full-bleed                                                                                                    |
| Data          | Copy `../pm-soccer-depth/data/processed/` (9 files) to `src/features/soccer-depth/data/processed/`; served at `/soccer-depth/data` in dev and copied to `dist/soccer-depth/data` on build |
| Theme         | Synced from the site `html.dark` class via a `MutationObserver`; source palettes applied to the feature root only                                                                         |
| Visuals entry | "Interactive" link block above the gallery on `/visualizations`; no Navbar change                                                                                                         |

Preserve the source relative import layout (`features/*`, `shared/*`, `stores/*`,
`charts/*`) where possible to keep the port mechanical. Each Astro page has its
own Vue root (`AllVenuePage.vue`, `ComparePage.vue`) — no `App.vue` pathname
sniffing. Public exports for the route shells live in
`src/features/soccer-depth/index.ts`.

## Flows

- **Route flow**: Astro shell renders `Layout.astro` → full-bleed feature root →
  Vue island (`client:only="vue"`). TopBar links use the two route constants and
  preserve `game` / `outcome` / `t` query params.
- **Data flow**: components → Pinia stores → data loaders →
  `fetch('/soccer-depth/data/...')` → JSON or Hyparquet parquet rows
  (`index.json`, `<slug>/meta.json`, `<slug>/{home,draw,away}.parquet` for
  `man-city-vs-hull` and `liverpool-vs-tottenham`). No runtime or build
  dependency on `../pm-soccer-depth`.
- **Theme flow**: site `DarkToggle` toggles `html.dark`. The feature adapter
  observes the `html` class, maps to `THEME_PALETTES.dark` /
  `THEME_PALETTES.light`, applies CSS variables to the feature root only,
  updates the root `color-scheme` / `data-theme`, and dispatches the existing
  `themechange` window event so canvas heatmaps re-render.
- **Export flow**: compare snapshot reads theme vars and dimensions from the
  feature root and clones only that root (never site navbar/footer/`body`/`html`),
  serializes styles + root to SVG `foreignObject`, and encodes frames with
  WebCodecs + mp4-muxer (`COMPARE_EXPORT`: 10 fps, 15/30/60 s, 6 Mbps,
  `avc1.640033`, filename `<game-slug>.mp4`).

## Consequences and constraints

- Feature CSS is scoped under `.soccer-depth-root`; no bare `html`, `body`,
  `:root`, `#app`, `*`, `button`, `::selection`, or focus-visible rules outside
  it, and theme variables are never written to `document.documentElement`.
- Site Navbar stays `z-50`; the feature TopBar keeps
  `--timeline-slider-sticky-z-index: 10` and sticks below the site navbar
  (`--site-navbar-height`: 61px mobile / 69px desktop, measured).
- Fonts are self-hosted: Archivo Variable via `@fontsource-variable/archivo`
  imported only by the slice; mono uses the site's self-hosted JetBrains Mono.
- Function before theme, one dependency group per task (spec 011 tasks 1–7);
  every task ends in a buildable, human-verifiable route.
- `docs/er-diagram.md` is not applicable — no database/schema changes.

## Verification

- `bun dev`: both routes render inside site navbar/footer; `/` unchanged.
- `bun run build` and `bunx vue-tsc --noEmit` pass; `bun format` leaves no diff.
- `bun preview` after build: `/soccer-depth/data/*` files exist in
  `dist/soccer-depth/data` and both routes hydrate from them.
- Browser checks (light + dark + mobile): both soccer-depth routes and
  `/visualizations`; deep links (`?game=&outcome=&t=`) restore state; site
  theme toggle updates the feature live without writing vars on `<html>`;
  mobile rail drawer opens; compare interactions run; no console/network
  errors and no third-party runtime requests.
- No `pm-soccer-depth` or third-party runtime references in source or `dist`
  (spec/ADR prose excepted).
