# 0003 - All-venue depth ladder beside the stacked depth chart

- Status: Accepted - implemented in spec 013 (T1-T3)
- Date: 2026-12-25
- Spec: `specs/013-all-venue-depth-ladder.md`
- Extends: ADR 0001 (feature slice), ADR 0002 (data contract from spec 012)

## Context

On `/soccer-depth/all-venue`, `DepthChart.vue` shows cumulative stacked depth
per venue, but the per-price composition behind each stacked band is not
readable from the chart. Spec 013 unpacks the stacked total into an
order-book ladder beside the chart: at each price, total shares/USD summed
over the visible venues and the split of that total across venues.
Compare-page ladder (`OrderBookPanel.vue`) is per-venue and untouched.

## Decisions

| Decision     | Value                                                                                                         |
| ------------ | ------------------------------------------------------------------------------------------------------------- |
| Breakdown    | Per-venue split - each row = sum over **visible** venues, segmented bar by venue USD share                    |
| Total source | Sum of visible venues (matches stacked bands), **not** the `all` aggregate row; caption says "visible venues" |
| Row scope    | Nearest 10 levels per side from the touch, prices inside the chart's current X domain (`filters.depthDomain`) |
| Columns      | Price (¢), Shares (level), USD (level), Cum USD (from touch) + venue segment bar                              |
| Sync         | Same second (`playback.sliderValue` clamped like `DepthChart`), same venue visibility, same outcome           |
| Visibility   | Always shown beside the chart on desktop; stacks below it ≤900px. No toggle in v1                             |
| Hover link   | Row → chart cross-highlight is out of scope (possible follow-up)                                              |

1. **Builder (`charts/depth.ts`, T1, `92172f0`).** `PriceLevel` gains
   `shares` (`sizeMicros / MICROS_PER_SHARE`, merged on duplicate prices
   exactly like `notional`; chart behaviour unchanged). New types
   `VenueSegment` `{slug, label, color, shares, usd}`,
   `LadderRow` `{price, shares, usd, cumShares, cumUsd, segments}`, and
   `DepthLadder` `{asks, bids, mid, maxCumUsd}`. `buildDepthLadder(venues,
xMin, xMax, mid?)` runs `levelsFromRow` per venue, groups by price (one
   segment per venue contributing > 0 there, in input venue order), drops
   prices outside `[xMin, xMax]`, accumulates `cum*` from the touch (asks
   ascending, bids descending), then reverses asks for display (far ask at
   top, best ask just above the mid divider; best bid just below it).
   `mid` defaults to the mean venue mid; the component passes the chart's
   center price explicitly. `maxCumUsd` covers displayed rows only.
2. **Visible-sum vs aggregate row (the sanctioned divergence).** Row totals
   are sums over `filters.visibleVenues` - the same inputs as the stacked
   bands - **not** the upstream `all` aggregate row. Hiding a venue shrinks
   the ladder (and the bands) while the aggregate dashed line/row still
   reflects all venues, so ladder totals will read lower than the aggregate
   whenever any venue is hidden. The panel caption "visible venues" states
   this. The aggregate row is still read for the header/divider mid
   (`mid_c`, else the `depthCenter` value - same precedence as the chart's
   mid guide).
3. **Domain-restricted cumulative.** Because rows are filtered to the
   chart X domain first, `cumShares`/`cumUsd` accumulate from the touch
   _within the displayed domain_, not over the full book. Widening the
   X range extends the cumulative; it is not a whole-book cumulative.
4. **Component (`features/depth-ladder/DepthLadder.vue`, T2, `12aa23c`).**
   No new plumbing: same stores as `DepthChart` - visible venue rows via
   `getBookIndex(gameStore.book).rowAt(venue.index, t)` wrapped with
   `VENUE_COLORS`, `t = clamp(playback.sliderValue, 0, n_seconds - 1)`,
   `[xMin, xMax] = depthDomainRange(filters.depthDomain,
depthCenter(aggregateRow, venueRows))`. Header = outcome title +
   aggregate mid + match clock (`outcomeLabel`/`formatClock`/`getPhaseTimes`,
   small duplication of chart helpers accepted). Each row's background is a
   right-anchored flex segment bar sized like the compare ladder's intensity
   bar: total width = `row.cumUsd` over the largest cumulative among the
   displayed rows (nearest 10 per side; clamped at 100% — a domain-wide max
   would crush touch rows to hairlines), partitioned by each venue's
   cumulative-so-far USD share of `row.cumUsd`, ordered by venue list order
   with the list-top venue rightmost (at the bar base, the right edge);
   hover tints the row and brightens the segments (bar width unchanged);
   colour = segment colour at
   `DEPTH_CHART.bandOpacity` (0.55, reused), `title` =
   `"{label} cum ${usd} ({pct}%)"`. Formatting reuses `formatCents` /
   `formatShares` / `formatUsd` from `charts/compareBook.ts`. Empty states
   reuse `LABELS.depthEmptyLoading` / `depthEmptyNone`. Asks pane
   auto-scrolls to the bottom on update so the best ask stays anchored
   above the divider.
5. **Layout (`pages/AllVenuePage.vue`).** `DepthChart` + `DepthLadder` in
   one grid row inside `.right-pane`: `minmax(0, 1fr)` + `340px`
   (`DEPTH_LADDER.panelWidth`); single column ≤900px with the ladder below
   the chart (border moves from left to top). `DepthChart` already measures
   its container (`ResizeObserver`), so no chart changes were needed.
   Row height `18px` (`DEPTH_LADDER.rowHeight`), side panes `180px`
   (`DEPTH_LADDER.sideHeight` = 10 rows × 18px, no scrolling; asks stay
   bottom-anchored above the divider when fewer than 10 levels exist).
6. **Stacking.** Branch `spec/013-all-venue-depth-ladder` is stacked on
   `spec/012-move-computations-to-python` (spec 011 PR #6 still open - the
   slice does not exist on `main`); the PR for 013 bases on
   `spec/012-move-computations-to-python`. Spec 011/012 decisions stay in
   force and win on conflict.
7. **`docs/er-diagram.md` not applicable** - no database, no schema change;
   ladder types are internal view models over existing `BookRow` level
   arrays (spec 012 parquet contract unchanged).

## Flows

```
playback/filters/outcome stores (same as DepthChart)
  t = clamp(sliderValue, 0, n_seconds-1); venues = filters.visibleVenues
  rows = bookIndex.rowAt(venue.index, t) + aggregate rowAt(all.index, t)
  [xMin,xMax] = depthDomainRange(filters.depthDomain, depthCenter(agg, rows))
buildDepthLadder(visibleRows, xMin, xMax, center)
  per venue levelsFromRow -> group by price -> segment per venue
  -> drop outside [xMin,xMax] -> accumulate cum* from touch -> order asks desc
DepthLadder.vue: header (outcome, aggregate mid_c, clock) / asks pane /
  mid divider / bids pane; display = nearest 10 levels/side; segment bar
  width = row.cumUsd / displayed max cumUsd (clamped 100%), segments =
  venue cumulative-so-far shares; hover = row tint + segment brighten
layout: .depth-row grid 1fr + 340px; <=900px single column (ladder below)
```

## Verification (T3)

- `./node_modules/.bin/vue-tsc --noEmit` - pass. `bun run build` - pass
  (23 pages). Prettier scoped to the T1/T2 files and this ADR - no diff.
- Browser smoke (`bun run preview` on 4323, own session `t3-013`,
  1440x900 + 390x844): deep link
  `liverpool-vs-tottenham&outcome=home&t=4000` -> "Order book - Liverpool",
  caption "visible venues", divider "72.61¢ mid", 41 ask + 36 bid rows;
  best ask `73.00¢ $1.86k` with Cum USD = its own USD (touch), far ask
  `87.00¢` at top; best bid `72.22¢ $1.17k` Cum = own. Segment widths sum
  to 100% per row (e.g. best-bid row MagicMarkets 100%; next row
  Polymarket 76% + Pascal 24%; titles `"{label} ${usd} ({pct}%)"` present).
  Desktop: ladder rect 340px wide, right-aligned beside the chart in the
  same grid row. Same-second sync spot-check: `t=1000` re-render gives a
  different divider (52.42¢ mid) and row counts (49 asks / 53 bids).
  Dark (site toggle -> `html.dark` + feature `data-theme` = dark): ladder
  panel background follows the dark palette, rows unchanged. Mobile
  (390x844): ladder stacks below the chart, `scrollWidth == innerWidth`.
- Console: `errors` list empty on all-venue (light/dark/mobile) and
  compare. Only site-wide pre-existing entries: Vercel Analytics/Speed
  Insights `[log]` script 404s for `/_vercel/...` in local preview (same
  on every site page and in ADR 0002 verification; resolves on Vercel).
- Compare route unchanged: T1+T2 diff (`92172f0^..12aa23c`) touches only
  `charts/depth.ts`, `features/depth-ladder/`, `pages/AllVenuePage.vue`,
  `shared/constants.ts`; compare smoke shows 2 `.book-panel`s with their
  own ladder intact and no `.depth-ladder` panel, mobile no overflow.
- Screenshots (throwaway, not committed): `/tmp/opencode/013/t3-allvenue-light.png`,
  `t3-allvenue-dark.png`, `t3-allvenue-mobile.png`, `t3-compare-dark.png`.

## Consequences / risks

- Visible-sum totals diverge from the `all` aggregate row whenever venues
  are hidden - intentional (matches the stacked bands), labelled by the
  "visible venues" caption; do not "fix" by switching totals to the
  aggregate row.
- Cum USD/Shares are domain-restricted cumulatives (decision 3), so they
  grow when the X range widens; row USD/Shares are always per-price levels.
- Only the nearest 10 levels per side display (no scrolling); levels beyond
  the 10th are reachable only via the chart, and widening the X range does
  not add rows beyond 10/side.
- Row → chart hover cross-highlight remains a possible follow-up (out of
  scope in v1); compare-page `OrderBookPanel` ladder is per-venue and
  intentionally not shared with this aggregated ladder.
