# 013 - All-venue depth ladder (per-price venue breakdown beside the stacked depth chart)

- Status: in progress - 2026-12-25 (branch `spec/013-all-venue-depth-ladder`, stacked on `spec/012-move-computations-to-python`)

## Overall task

On `/soccer-depth/all-venue`, beside the stacked market depth chart
(`features/depth-chart/DepthChart.vue`), add an order-book ladder panel that
unpacks the chart's stacked total into per-price rows: at each price level,
how much total liquidity sits there and how that total splits across the
visible venues. Asks above the mid, bids below, mid divider between —
mirroring the ladder half of `features/compare-books/OrderBookPanel.vue`, but
aggregated across venues instead of per-venue.

- Branch: `spec/013-all-venue-depth-ladder`, stacked on
  `spec/012-move-computations-to-python` (the soccer-depth slice does not
  exist on `main` yet — spec 011 PR #6 still open in the fork). PR for 013
  bases on `spec/012-move-computations-to-python` in fork
  `yo-hermes-bot/yoapp`; never merged to `main` by the orchestrator.
- Zero code in this spec — pseudo code only.

## Adjacent tasks

- `specs/011-soccer-depth-vue.md` — the slice this extends; its routes,
  theme adapter (`subscribeSiteTheme`, feature-root CSS vars), and constants
  patterns stay in force.
- `specs/012-move-computations-to-python.md` — stacked base; its data
  contract (parquet columns, `BookRow` level arrays) is the input here.
- `docs/er-diagram.md` — not applicable (no database, no schema change;
  ladder types are internal view models over existing level arrays).
- Compare page (`OrderBookPanel.vue` ladder) — untouched; readout only.

## Decisions locked with the human

| Decision       | Value                                                                                                        |
| -------------- | ------------------------------------------------------------------------------------------------------------ |
| Breakdown      | Per-venue split — each row = sum over **visible** venues, segmented bar by venue USD share                    |
| Total source   | Sum of visible venues (matches stacked bands), **not** the `all` aggregate row; caption says "visible venues" |
| Row scope      | Prices inside the chart's current X domain (`filters.depthDomain` via `depthDomainRange`)                     |
| Columns        | Price (¢), Shares (level), USD (level), Cum USD (from touch) + venue segment bar                             |
| Sync           | Same second (`playback.sliderValue` clamped like `DepthChart`), same venue visibility, same outcome           |
| Visibility     | Always shown beside the chart on desktop; stacks below it ≤900px. No toggle in v1                              |
| Hover link     | Row → chart cross-highlight is out of scope (possible follow-up)                                              |
| Commits        | Orchestrator commits per task (`@exec_spec_push` override); never merge PRs to `main`                         |
| Issue tracking | GitHub issues unavailable (fork disabled; upstream create denied for token) — this TODO table is the tracker |

## Data contract (pseudo-code)

### Ladder builder — `charts/depth.ts` (new, additive)

- `PriceLevel` gains `shares: number` (level size in shares) alongside
  `price: number` (cents) and `notional: number` (USD). `levelsFromRow`
  fills it: `shares = sizeMicros / MICROS_PER_SHARE`, merged on duplicate
  prices exactly like `notional` today. Chart behaviour unchanged.
- New types:
  - `VenueSegment = { slug, label, color, shares, usd }` — one venue's
    contribution at one price (`usd` = its notional there).
  - `LadderRow = { price, shares, usd, cumShares, cumUsd, segments }` —
    totals are the sums over segments; `cum*` accumulate from the touch.
  - `DepthLadder = { asks: LadderRow[], bids: LadderRow[], mid: number|null }`
- `buildDepthLadder(venues: DepthVenueInput[], xMin, xMax)`:
  - for each side, `levelsFromRow` per venue → group by `price` →
    row per price with one segment per venue contributing `> 0` there;
  - drop prices outside `[xMin, xMax]`;
  - asks: sort ascending, accumulate `cumShares`/`cumUsd`, then reverse
    for display (far ask at top, best ask just above the mid divider);
  - bids: sort descending (best bid first), accumulate from touch;
    display in that order (best bid just below the mid divider);
  - return also `maxCumUsd` over displayed rows (segment/intensity scale).

### Component inputs — `features/depth-ladder/DepthLadder.vue` (new)

- Recompute exactly like `DepthChart` (same stores, no new plumbing):
  - rows = `getBookIndex(gameStore.book).rowAt(venue.index, t)` for
    `filters.visibleVenues`, wrapped as `DepthVenueInput[]` with
    `VENUE_COLORS`;
  - `t = clamp(playback.sliderValue, 0, n_seconds - 1)`;
  - `[xMin, xMax] = depthDomainRange(filters.depthDomain, depthCenter(aggregateRow, venueRows))`;
  - mid row text from aggregate row `mid_c`, else the `depthCenter` value
    (same precedence as the chart's mid guide).
- Render: outcome title + aggregate mid + match clock in the header
  (same helpers as `DepthChart`, small duplication acceptable);
  asks block (own scroll), mid divider, bids block (own scroll);
  per row a background segment bar: flex segments in venue order, width =
  segment `usd / row.usd`, colour = segment colour at
  `DEPTH_CHART.bandOpacity`; segment `title` = `"{label} ${usd} ({pct}%)"`.
- Empty states reuse `LABELS.depthEmptyLoading` / `depthEmptyNone`
  (no book loaded / loading).

### Layout — `pages/AllVenuePage.vue`

- Wrap `DepthChart` + `DepthLadder` in one grid row inside `.right-pane`:
  `minmax(0, 1fr)` + ladder panel width; single column under the existing
  900px breakpoint state (`.shell-body` media query lives in `style.css` —
  add the ladder media rule scoped the same way, or in the component).
- `DepthChart` already measures its container via `ResizeObserver`, so it
  shrinks correctly when the ladder takes its column. No chart changes.

## Key constants

- Panel width `340px`; row height `18px` (matches compare ladder rhythm);
  segment opacity = `DEPTH_CHART.bandOpacity` (0.55) — reuse, don't fork.
- New `DEPTH_LADDER` + label keys in `shared/constants.ts`:
  title prefix `Order book`, columns `Price (¢)` / `Shares` / `USD` /
  `Cum USD`, caption `visible venues`.
- Formatting: reuse compare-book formatters where they fit
  (`formatCents`, `formatShares`, `formatUsd` from `charts/compareBook.ts`)
  instead of new copies.

## Rules for every task

- Read this spec first. Do only your task. Function before theme.
- Verify with `bunx vue-tsc --noEmit`, `bun run build`, `bun format`
  (scoped files), plus `bun dev` smoke on `/soccer-depth/all-venue`
  (no console errors), light + dark, mobile width. Screenshots to
  `/tmp/opencode/013/` (throwaway, never committed).
- If blocked by something this spec does not cover, stop and report.
  Do not improvise.
- Report: files changed, what was verified and how, anything not done.

## TODO

| Task | Scope                                                                                                                                                         | Human reviewer criterion                                                                                                         | Commit |
| ---- | ------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------- | ------ |
| 1    | **Ladder builder.** `charts/depth.ts`: `PriceLevel.shares`; `VenueSegment`/`LadderRow`/`DepthLadder` types; `buildDepthLadder(venues, xMin, xMax)` per contract above. No UI change. | Typecheck + build pass; depth chart renders identically to baseline (additive type only); builder groups by price and accumulates from touch (spot-check via devtools/console if needed). | 92172f0 |
| 2    | **Component + mount.** New `features/depth-ladder/DepthLadder.vue`; `DEPTH_LADDER` constants/labels; `AllVenuePage` grid row + ≤900px stacking. Always visible, reads same stores/domain as chart. | Ladder sits beside chart on desktop, below it on mobile; scrubbing, X-range, venue hide/show, and outcome switch all update it in step with the chart; row totals spot-check against the stacked bands at the same price; light + dark clean, no console errors. | 12aa23c |
| 3    | **ADR + final verification.** `docs/adr/0003-all-venue-depth-ladder.md` (decisions, visible-sum vs aggregate-row divergence, flows); ER N/A note; full smoke both themes + mobile widths, compare route unchanged, `bun format` leaves no diff. | ADR records the locked decisions; typecheck/build pass; no console/network errors on `/soccer-depth/all-venue`; compare page untouched. |        |

Commit hashes filled by orchestrator after each task. GitHub issues
unavailable (fork disabled; upstream create denied for this token) —
this table is the tracking source, as in specs 011/012.
