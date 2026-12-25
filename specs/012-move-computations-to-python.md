# 012 - Move computations to Python (sync soccer-depth slice to pm spec 008)

- Status: complete - 2026-12-25 (branch `spec/012-move-computations-to-python`, stacked on `spec/011-soccer-depth-vue`)

## Overall task

Sync `src/features/soccer-depth/` to the sibling repo's
`../pm-soccer-depth` branch `spec/008-move-computations-to-python` (HEAD `ba6f134`,
complete T1-T8). Upstream moved static computations out of Vue into Python prep:
scalar parquet columns, per-side heatmap bins, `last_update_age_s`, and `meta.json`
additions (phases, running scores, score stretches, venue availability, resolved
warnings). This spec ports the upstream Vue consumption changes (pm commits
`0aed086` T5, `a675e90` T6, `ce16319` T7, `67bbc5a` T8) into the yoapp slice and
replaces the imported parquet/meta data with the regenerated files. Parity rule:
every moved computation reproduces the previous yoapp result exactly (except
heatmap cell colour where a bid and ask level share a bin — upstream sanctioned).

- Branch: `spec/012-move-computations-to-python`, stacked on
  `spec/011-soccer-depth-vue` (PR #6, still open — slice does not exist on `main`).
  PR for 012 bases on `spec/011-soccer-depth-vue`, never merged to `main` directly.
- Upstream spec (read first, every task): `../pm-soccer-depth/spec/008-move-computations-to-python.md`;
  upstream ADR: `../pm-soccer-depth/docs/adr/0008-move-computations-to-python.md`.
- Python prep itself is out of scope (no prep code in this repo); data files are
  copied from `../pm-soccer-depth/data/processed/` at `ba6f134`, generated upstream.
- Zero code in this spec — pseudo code only.

## Adjacent tasks

- `specs/011-soccer-depth-vue.md` — the port this syncs forward; its decisions
  (routes, theme adapter, data serving, export root) stay in force and win on conflict.
- Upstream specs 001-007 stacked under 008 are already reflected in the slice (011
  ported pm at pre-008 `e0bddf3`); only the 008 delta (`e0bddf3..ba6f134`) ports here.
- `docs/er-diagram.md` — not applicable (no database; parquet/meta are static files).
- Site pages outside the slice are untouched, except nothing: no new routes/links.

## Decisions locked with the human

| Decision       | Value                                                                                              |
| -------------- | -------------------------------------------------------------------------------------------------- |
| Branch base    | `spec/011-soccer-depth-vue` (stacked; PR base = that branch)                                       |
| Data source    | `../pm-soccer-depth/data/processed/` @ `ba6f134` → slice `data/processed/` (9 files, plain git)    |
| Port style     | Semantic edits in place, yoapp Prettier style (double quotes/semicolons); never file-copy pm files |
| Fallback       | None — Vue reads new columns/meta only (upstream decision, no dual path)                           |
| Theme/routes   | Preserve yoapp adaptations: `subscribeSiteTheme`, `/soccer-depth/*` paths, export root             |
| Yo-only feats  | Preserve: yellows/subs `minorEvents`, venues collapse, sticky-top var, visuals back-link           |
| Commits        | Orchestrator commits per task (`@exec_spec_push` override); never merge PRs                        |
| Issue tracking | GitHub issues disabled on fork — TODO table below is the tracking source (as in 011)               |

## Data contract (upstream 008, pseudo-code)

### Parquet — 17 → 29 columns (+12, additive; shared columns byte/value-identical, rows unchanged)

- `touch_spread_c: Float32` = best_ask_c − best_bid_c (null if either null).
- `buy_slip_from_mid_<10|100|1000>_c`, `sell_slip_from_mid_<10|100|1000>_c: Float32` (6)
  = |touch side − mid_c| + corresponding `*_slip_<size>_c` (null if any input null).
- `n_bid_levels: Int32`, `n_ask_levels: Int32` — levels with price>0 and size>0 (null = no book).
- `last_update_age_s: Int32` — per venue/outcome 1s-grid age; null resets run, first row 0,
  unchanged book +1, changed book 0.
- `heat_bins_bid_usd: List<Float32>` ×101, `heat_bins_ask_usd: List<Float32>` ×101 —
  per level bin = clamp(floor(price_c),0,100), += (price_c/100)×shares, skip price/size ≤0;
  null = no book, zero-list = empty book; forward-filled like depth lists.
- Sizes: 12.50 MB → 18.94 MB total (+51.5%; per file +49–53%). `index.json` unchanged.

### meta.json — additions only (all existing fields unchanged)

- `phases: {kickoff_sec, half_time_sec, second_half_sec, full_time_sec}` (`number|null` each).
- `events[]` gains `home_score`, `away_score` (running score after the event, every event).
- `score_stretches: [{from_sec, to_sec, home, away}]` — constant-score segments clipped to
  [kickoff, full_time]; pre-kickoff goals count in first segment, post-full-time ignored.
- `venues[]` gains `outcomes_available: {home, draw, away}` booleans (limitless draw=false).
- `warnings` — upstream emits deduped `"${slug}: ${outcome} market not ingested"` entries;
  current files contain none beyond pre-existing warnings (verified identical).

### Vue consumption after moves (mirrors pm T5-T8)

- Compare charts read `touch_spread_c` / `*_slip_from_mid_*_c`; `slipFromMid` math deleted
  (accessor retained upstream — keep shape, gut body as upstream did).
- Metrics table reads `last_update_age_s`; delete `ageCache`/`sameLevels`/`sameBookState`/
  `getLastUpdateAges` scan in `charts/table.ts`.
- Heatmap reads per-side bins; delete `rowNotionalBins`/`SIDES`; window max over sampled
  (bid[p]+ask[p]); alpha log1p-normalised² × scale, drawn bid colour then ask colour.
  Hover adds Bid levels / Ask levels / Total levels (null → "—") from `n_bid_levels`/`n_ask_levels`.
- Events/scores/phases read meta; delete running-score loop and `buildScoreStretches`
  reprojection (`shared/compare.ts`, `shared/matchTimeline.ts`); stretch colours stay Vue.
- Availability reads `outcomes_available`; `Warnings.vue` renders meta warnings filtered
  to current outcome only (delete venue/instruments synthesis).

## Adaptation constraints (yoapp divergences — preserve all)

- Formatting: yoapp slice is Prettier-formatted; edit semantically, run `bun format` at end.
- Routes: `DEPTH_PATH=/soccer-depth/all-venue`, `COMPARE_PATH=/soccer-depth/compare`,
  `DATA_BASE_PATH=/soccer-depth/data` — never pm `/`, `/compare`, `/data`.
- Theme: `subscribeSiteTheme(featureRoot())` + `applyTheme(mode, root)` feature-root only;
  no `documentElement`/`body`/`#app` selectors or vars (spec 011 constraint).
- Pages: pm `App.vue` depth branch ↔ yoapp `pages/AllVenuePage.vue`;
  pm `pages/ComparisonPage.vue` ↔ yoapp `pages/ComparePage.vue` (renamed, div root).
- Yo-only features to keep working: `stores/filters.ts` `minorEvents` (yellows/subs),
  `Timeline.vue` minor filter, `AllVenuePage` SUB markers, `VenueList.vue` collapse,
  `TopBar.vue` `--feature-sticky-top`, export root in `compare-export/*`.
- Already deleted in yoapp cleanup `b4ee1a4` (do not re-add, verify absence): `scoreAt`,
  `ThemeTints`, `SLIDER_STEP`, `LOW_DATA_MIN_ACTIVE_SECONDS`, `COMPARE_LAYOUT`.
- `instruments` used only at `Warnings.vue:30` + `stores/filters.ts:154` (both go in T4);
  `team_names` type-only, no code usage (removable in T5).

## Key constants

- Heat bins 101 (0–100¢), alpha scale 2.2, auto-pad 8¢ — unchanged upstream.
- Hover labels added upstream: `Bid levels`, `Ask levels`, `Total levels`, no-value `—`;
  `COMPARE_HEATMAP.fallbackMid` removed upstream (mid-split drawing deleted).
- Data: 2 games (`man-city-vs-hull`, `liverpool-vs-tottenham`), row counts unchanged.

## Rules for every task

- Read this spec, upstream spec 008 + ADR 0008, and the task's pm commit diff first.
  Do only your task. Function before theme; no visual redesign.
- Verify with `bunx vue-tsc --noEmit`, `bun run build`, `bun format` (scoped files),
  plus `bun dev` browser smoke on both routes (no console errors), light + dark.
  Screenshots to `/tmp/opencode/012/` (create dir; per AGENTS use repo otherwise —
  screenshots are throwaway verification aids, never committed).
- If blocked by something this spec does not cover, stop and report. Do not improvise.
- Report: files changed, what was verified and how, anything not done.

## TODO

| Task | Scope                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           | Human reviewer criterion                                                                                                                                                    | Commit  |
| ---- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------- |
| 1    | **Data swap + additive types.** Copy 9 files from `../pm-soccer-depth/data/processed/` @ `ba6f134` into `src/features/soccer-depth/data/processed/`. Extend `shared/types.ts` only additively: `BookRow` +12 columns, `GameMeta.phases`/`score_stretches`, `MatchEvent.home_score`/`away_score`, `VenueMeta.outcomes_available` (+ `PhaseSeconds`/`ScoreStretchMeta` types). No behaviour change.                                                                                                                                                                                                                                                                               | Both routes render identically to baseline on new data; sizes +~51% vs old (12.50→18.94 MB); `vue-tsc` + build pass; console clean.                                         | cd91c40 |
| 2    | **Scalars (mirror pm T5 `0aed086`).** `charts/compareCharts.ts`: spread series reads `touch_spread_c`, `slipFromMid` reads `*_slip_from_mid_*_c` (delete touch−mid+walk math). `charts/table.ts`: delete `ageCache`/`sameLevels`/`sameBookState`/`getLastUpdateAges`; `buildTableRows` reads `last_update_age_s` (finite ? age : null).                                                                                                                                                                                                                                                                                                                                         | Compare charts + metrics table values identical to baseline screenshots; typecheck/build pass, console clean.                                                               | e8bcaa0 |
| 3    | **Heatmap bins + level hover (mirror pm T6 `a675e90`).** `charts/compareHeatmap.ts`: delete `SIDES`/`rowNotionalBins`; grid gains `bidColumns`/`askColumns`/`bidLevels`/`askLevels`; window max over bid+ask; per-side alpha draw. `HeatmapPanel.vue`: draw bid then ask alpha (delete mid-split), hover items Mid + Bid/Ask/Total levels via new `formatLevelCount`. `constants.ts`: add 4 labels, remove `fallbackMid`. Check readout width token still fits.                                                                                                                                                                                                                 | Heatmap matches baseline except shared-bin cells; hover counts match book at that second (spot-check ladder/depth); no panel overflow; typecheck/build pass, console clean. | 1929a6e |
| 4    | **Meta consumption (mirror pm T7 `ce16319`).** `shared/compare.ts`: phases from `meta.phases.*_sec`, event scores from `home_score`/`away_score`, stretches = map over `meta.score_stretches` (keep colours/labels). `shared/matchTimeline.ts`: `PHASE_MARKER_DEFS` gains `phase` keys, markers from `meta.phases`, delete `buildScoreStretches`. `shared/urlState.ts`: `kickoffSec` from `meta.phases.kickoff_sec`. `stores/filters.ts`: `venueHasOutcomeData` → `outcomes_available[outcome]` (keep `minorEvents` untouched). `Warnings.vue`: filter-only. `pages/AllVenuePage.vue` + `pages/ComparePage.vue`: `getScoreStretches(meta)` guarded, drop `buildScoreStretches`. | Both routes match baseline (timeline stretches, event scores, greyed limitless-draw, warnings panel); typecheck/build pass, console clean.                                  | b25745f |
| 5    | **Dead sweep + ADR + final verification (mirror pm T8 `67bbc5a`).** Delete now-unused: `VenueMeta.instruments`, `GameMeta.team_names`, any refs to deleted helpers/tokens (verify `scoreAt`/`COMPARE_LAYOUT`/etc. still absent). Write `docs/adr/0002-move-computations-to-python.md` (decisions, size audit, stacking, flows). ER diagram N/A note. Full check: both routes light/dark/mobile, deep links `?game=&outcome=&t=`, compare interactions, export smoke.                                                                                                                                                                                                            | `bun format` leaves no diff; `vue-tsc` + build pass; no console/network errors; no third-party runtime requests; grep finds zero refs to deleted symbols.                   | 3e4456e |

Commit hashes filled by orchestrator after each task. GitHub issues unavailable
(fork disabled issues) — this table is the tracking source, as in spec 011.
