# 0002 - Move static computations to Python prep (sync pm spec 008)

- Status: Accepted - implemented in spec 012 (T1-T5)
- Date: 2026-12-25
- Spec: `specs/012-move-computations-to-python.md`
- Upstream: `../pm-soccer-depth` branch `spec/008-move-computations-to-python`
  @ `ba6f134` (complete T1-T8; commits `0aed086` T5, `a675e90` T6,
  `ce16319` T7, `67bbc5a` T8), upstream spec 008 + ADR 0008
- Extends: ADR 0001 (feature slice); mirrors upstream ADR 0008

## Context

Static, view-independent derivations lived in Vue (`compareCharts.ts`
slip-from-mid math, `charts/table.ts` last-update-age scan,
`compareHeatmap.ts` `rowNotionalBins`, running-score loop in
`shared/compare.ts`, score-stretch reprojection in
`shared/matchTimeline.ts`, warning synthesis from `instruments` in
`Warnings.vue`). Upstream spec 008 moves each formula to Python prep in
`../pm-soccer-depth` exactly once; the browser keeps only
window/interaction/render work. Python prep has no code in this repo: the
processed files are generated upstream and copied in (T1, `cd91c40`). This
ADR records the yoapp slice consuming the new data contract.

## Decisions

1. **Scalar parquet columns** (17 -> 29 columns, additive; shared columns
   and rows unchanged, `null` when the row has no book): `touch_spread_c`,
   `buy_slip_from_mid_<10|100|1000>_c` / `sell_slip_from_mid_<10|100|1000>_c`
   (Float32), `n_bid_levels` / `n_ask_levels` (Int32, levels with price > 0
   and size > 0), `last_update_age_s` (Int32 per 1 s grid row: unchanged book
   +1, changed book 0, gap resets to `null`). Aggregate pseudo-venue gets the
   same columns from its merged levels.
2. **Heatmap bins precomputed per side**: `heat_bins_bid_usd` /
   `heat_bins_ask_usd`, dense `List<Float32>` x 101 (1 cent bins 0-100,
   notional $ = price_c/100 x shares), `null` with no book, all-zero list for
   an empty book, forward-filled like the depth lists. Upstream profiled
   alternatives (spec 008): combined bins (+39% on-disk) lose the bid/ask
   split irreversibly; per-side bins cost only +0.26 MB more across both games
   (+41%); sparse index+value lists (+43%) and whole-dollar rounding (+32%,
   zeroes sub-$0.50 bins the log alpha still shows) were rejected. Cell
   colour may differ from the old combined bin only where a bid and an ask
   level shared a bin - the one sanctioned parity exception.
3. **`meta.json` carries the rest** (additions only, existing fields
   unchanged): `phases` (kickoff/half-time/second-half/full-time seconds or
   `null`), per-event running `home_score` / `away_score`, `score_stretches`
   (constant-score segments clipped to [kickoff, full_time]),
   per-venue `outcomes_available`, and deduped fully-resolved
   `"${slug}: ${outcome} market not ingested"` warnings.
4. **Vue deletes the moved derivations** (`slipFromMid` math -> thin column
   accessor, `sameBookState`/`getLastUpdateAges` scan, `rowNotionalBins` /
   `SIDES`, running-score loop, `buildScoreStretches` reprojection,
   `Warnings.vue` synthesis from `instruments`). Presentation stays in Vue:
   score-stretch colours/labels, sampling, quantile domains, ticks, scales,
   canvas, playback, hover plumbing. Heatmap hover additionally shows
   bid/ask/total level counts from `n_bid_levels` / `n_ask_levels`
   (`null` renders "-").
5. **No dual-path fallback.** Vue reads the new columns/fields only.
6. **Stacking.** Branch `spec/012-move-computations-to-python` is stacked on
   `spec/011-soccer-depth-vue` (PR #6, still open - the slice does not exist
   on `main`); the PR for 012 bases on `spec/011-soccer-depth-vue`, never on
   `main`. Spec 011 decisions (routes, theme adapter, data serving, export
   root) stay in force and win on conflict.
7. **Yoapp divergences preserved.** Routes `/soccer-depth/all-venue` and
   `/soccer-depth/compare`, data at `/soccer-depth/data`; theme via
   `subscribeSiteTheme` applied to the feature root only; yo-only features
   kept (`minorEvents` yellows/subs filter, venues collapse, `--feature-sticky-top`,
   visuals back-link, feature-root export cloning).
8. **Dead-code sweep (T5).** Removed from Vue types: `VenueMeta.instruments`
   and `GameMeta.team_names` (zero code read sites in `*.ts`/`*.vue`; upstream
   prep still emits both fields in `meta.json` - Vue no longer models them,
   and `fetchJson<GameMeta>` casts on load, so runtime is unaffected).
   Verified absent (already removed in yoapp cleanup `b4ee1a4`, not
   re-added): `scoreAt`, `ThemeTints`, `SLIDER_STEP`,
   `LOW_DATA_MIN_ACTIVE_SECONDS`, `COMPARE_LAYOUT`; and gone via T2-T4:
   `ageCache`/`sameLevels`/`sameBookState`/`getLastUpdateAges`,
   `rowNotionalBins`/`SIDES`, `buildScoreStretches`, `fallbackMid`.
   `slipFromMid` / `isSlipUnfillable` remain as accessors in
   `charts/compareCharts.ts` with no external callers (kept, as upstream).
9. **`docs/er-diagram.md` not applicable** - no database; parquet/meta are
   static files. Schema change is recorded here and upstream in
   `output_schema()` / `grid.py`.

## Size audit

Before sizes are from `cd91c40^` (pre-T1 yoapp tree); after sizes are the
copied files on disk (2 games, 6 parquet files). Matches upstream ADR 0008
(its before sizes are from `0aed086^` in pm, identical bytes).

| File                                  | Before        | After         | Delta         | Delta%     |
| ------------------------------------- | ------------- | ------------- | ------------- | ---------- |
| `liverpool-vs-tottenham/home.parquet` | 2.826 MB      | 4.323 MB      | +1.497 MB     | +53.0%     |
| `liverpool-vs-tottenham/draw.parquet` | 2.404 MB      | 3.672 MB      | +1.268 MB     | +52.8%     |
| `liverpool-vs-tottenham/away.parquet` | 2.209 MB      | 3.371 MB      | +1.162 MB     | +52.6%     |
| `man-city-vs-hull/home.parquet`       | 1.988 MB      | 2.976 MB      | +0.987 MB     | +49.7%     |
| `man-city-vs-hull/draw.parquet`       | 1.894 MB      | 2.837 MB      | +0.944 MB     | +49.8%     |
| `man-city-vs-hull/away.parquet`       | 1.180 MB      | 1.762 MB      | +0.582 MB     | +49.3%     |
| **Total (6 files)**                   | **12.501 MB** | **18.941 MB** | **+6.440 MB** | **+51.5%** |

(Bytes: 12,501,434 -> 18,941,403.) Against upstream's v5 profile expectation
(18.47 MB, +48%): actual is +51.5%; the profile measured `last_update_age_s`
as a constant placeholder, and its real entropy accounts for the difference.

## Flows

```
upstream prep: canonical books -> grid metrics (scalars, age, heat bins) -> parquet (29 cols)
               timeline/config -> meta.json (phases, running score, stretches,
                                    availability, warnings)
yoapp T1:      ../pm-soccer-depth/data/processed @ ba6f134
               -> src/features/soccer-depth/data/processed/ (9 files, plain git)
               -> served at /soccer-depth/data (dev + dist on build)
yoapp Vue:     parquet/meta -> window sampling, quantiles, ticks, scales (Vue)
               heatmap cells from heat_bins_* with log alpha; hover adds level counts
theme/export:  site html.dark -> feature root only (subscribeSiteTheme);
               compare export clones feature root only (unchanged from ADR 0001)
```

## Verification (T5)

- `./node_modules/.bin/vue-tsc --noEmit` - pass. `bun run build` - pass
  (23 pages; `dist/soccer-depth/data` contains all 9 processed files).
  Prettier (scoped to changed files) - no diff remaining.
- Dead-symbol grep over `src/features/soccer-depth` - zero code refs to
  `instruments`, `team_names`, `scoreAt`, `ThemeTints`, `SLIDER_STEP`,
  `LOW_DATA_MIN_ACTIVE_SECONDS`, `COMPARE_LAYOUT`,
  `ageCache`/`sameLevels`/`sameBookState`/`getLastUpdateAges`,
  `rowNotionalBins`/`SIDES`, `buildScoreStretches`, `fallbackMid`.
  (`meta.json` data files still contain upstream's `instruments` /
  `team_names` fields; the typed loader cast ignores them.)
  `slipFromMid` / `isSlipUnfillable` have no callers outside
  `charts/compareCharts.ts`.
- Browser smoke (`bun run preview` on 4322, own session `t5-012`,
  1440x900 + 390x844): both routes in light and dark (site toggle ->
  `html.dark` + feature `data-theme` = dark). Deep links restore state:
  `liverpool-vs-tottenham&outcome=home&t=4000` -> 36:40, "home book loaded,
  78,588 rows"; `man-city-vs-hull&outcome=away&t=6000` -> 53:04. Interactions:
  Play advances the clock/slider on both routes; `Yellows & subs` reveals
  yellow-card events; compare event buttons show running scores
  (1-0, 1-1, 2-1) from meta; 2 heatmap canvases on compare. Mobile:
  `scrollWidth == innerWidth` (390) on both routes. Export smoke: 30 s
  export rendered 300/300 frames -> "Ready. Press Save." -> Save downloaded
  a 16.1 MB MP4 (throwaway, `/tmp/opencode/012/`).
- Console: `errors` list empty on all routes/themes. Only site-wide
  pre-existing entries: Vercel Analytics/Speed Insights `[log]` script 404s
  for `/_vercel/...` in local preview (same-origin, present on every site
  page; they resolve when deployed on Vercel). Network: every http(s)
  resource origin is the preview origin only - no third-party runtime
  requests; all `/soccer-depth/data/*` fetches 200.
- Screenshots (throwaway, not committed): `/tmp/opencode/012/t5-allvenue-light.png`,
  `t5-allvenue-dark.png`, `t5-allvenue-mobile.png`, `t5-compare-light.png`,
  `t5-compare-dark.png`, `t5-compare-mobile.png`.

## Consequences / risks

- Processed data grows +51.5% (12.50 -> 18.94 MB for the current 2 games);
  decoded browser heap grows by 202 floats per retained row. Checked
  interactively in T3 (full-window scrub), no wedging.
- Each formula now lives once, in Python upstream, with pytest coverage in
  `apps/prep` (upstream); Vue behaviour can no longer silently diverge.
- Extra fields still emitted in `meta.json` (`instruments`, `team_names`) are
  ignored by the typed loader cast; do not model them again without a read
  site.
