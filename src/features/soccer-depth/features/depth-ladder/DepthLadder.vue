<script setup lang="ts">
import { computed, ref, watch } from "vue";
import {
  buildDepthLadder,
  depthCenter,
  depthDomainRange,
  type DepthVenueInput,
  type LadderRow,
  type VenueSegment,
} from "../../charts/depth";
import { formatCents, formatShares, formatUsd } from "../../charts/compareBook";
import { getBookIndex } from "../../data/bookIndex";
import {
  DEPTH_CHART,
  DEPTH_LADDER,
  LABELS,
  THEME_COLORS,
  VENUE_COLORS,
} from "../../shared/constants";
import { formatClock, getPhaseTimes, outcomeLabel } from "../../shared/compare";
import type { VenueMeta } from "../../shared/types";
import { useGameStore } from "../../stores/game";
import { useFiltersStore } from "../../stores/filters";
import { usePlaybackStore } from "../../stores/playback";

const gameStore = useGameStore();
const playback = usePlaybackStore();
const filters = useFiltersStore();

const asksRef = ref<HTMLElement | null>(null);

const meta = computed(() => gameStore.meta);
const bookIndex = computed(() =>
  gameStore.book ? getBookIndex(gameStore.book) : null,
);

const visibleVenues = computed<VenueMeta[]>(() => filters.visibleVenues);

const aggregateVenue = computed<VenueMeta | null>(() => {
  const currentMeta = meta.value;
  if (!currentMeta) return null;
  return (
    currentMeta.venues.find((venue) => venue.slug === "all") ??
    currentMeta.venues[currentMeta.venues.length - 1] ??
    null
  );
});

const currentT = computed(() => {
  const nSeconds = meta.value?.n_seconds ?? 0;
  if (nSeconds <= 0) return 0;
  return Math.min(Math.max(0, playback.sliderValue), nSeconds - 1);
});

// Same inputs as DepthChart: visible venue rows + aggregate row at second t.
const ladderRows = computed(() => {
  const index = bookIndex.value;
  const aggVenue = aggregateVenue.value;
  if (!index || !aggVenue) {
    return { aggregateRow: null, venues: [] as DepthVenueInput[] };
  }
  const t = currentT.value;
  const venues: DepthVenueInput[] = visibleVenues.value.map((venue) => ({
    slug: venue.slug,
    label: venue.label,
    color: VENUE_COLORS[venue.slug] ?? THEME_COLORS.muted,
    row: index.rowAt(venue.index, t),
  }));
  return {
    aggregateRow: index.rowAt(aggVenue.index, t),
    venues,
  };
});

const centerPrice = computed(() =>
  depthCenter(
    ladderRows.value.aggregateRow,
    ladderRows.value.venues.map((venue) => venue.row),
  ),
);

const xRange = computed(() =>
  depthDomainRange(filters.depthDomain, centerPrice.value),
);

const ladder = computed(() => {
  if (!bookIndex.value) return null;
  const [xMin, xMax] = xRange.value;
  // Mid precedence: aggregate mid_c, else the depthCenter value.
  return buildDepthLadder(
    ladderRows.value.venues,
    xMin,
    xMax,
    centerPrice.value,
  );
});

// Keep the best ask anchored just above the mid divider on every update.
watch(
  () => ladder.value?.asks,
  () => {
    const element = asksRef.value;
    if (element) element.scrollTop = element.scrollHeight;
  },
  { flush: "post", immediate: true },
);

function formatMidCents(value: number): string {
  const core = value.toFixed(1);
  return Number(core) === 0 ? "0¢" : `${core}¢`;
}

function segmentPct(segment: VenueSegment, row: LadderRow): number {
  return row.usd > 0 ? (segment.usd / row.usd) * 100 : 0;
}

function segmentTitle(segment: VenueSegment, row: LadderRow): string {
  return `${segment.label} ${formatUsd(segment.usd)} (${Math.round(segmentPct(segment, row))}%)`;
}

const outcomeTitle = computed(() =>
  meta.value ? outcomeLabel(meta.value, gameStore.outcome) : "",
);

const matchTime = computed(() =>
  formatClock(currentT.value, meta.value ? getPhaseTimes(meta.value) : null),
);

const headerMidLabel = computed(() => {
  const mid = ladderRows.value.aggregateRow?.mid_c;
  return mid != null && Number.isFinite(mid) ? formatMidCents(mid) : "—";
});

const dividerMidLabel = computed(() => {
  const mid = ladder.value?.mid;
  return mid != null && Number.isFinite(mid)
    ? `${formatCents(mid)} ${LABELS.depthLadderMidSuffix}`
    : "—";
});
</script>

<template>
  <section class="depth-ladder" aria-label="Order book ladder">
    <header class="ladder-header">
      <h2 class="ladder-title">
        {{ LABELS.depthLadderTitlePrefix }} — {{ outcomeTitle }}
      </h2>
      <div class="ladder-mid-row">
        <span class="ladder-mid-label">{{ LABELS.depthMidLabel }}</span>
        <span class="ladder-mid-value">{{ headerMidLabel }}</span>
        <span class="ladder-meta">{{ matchTime }}</span>
      </div>
      <span class="ladder-caption">{{ LABELS.depthLadderCaption }}</span>
    </header>

    <p v-if="!gameStore.book" class="ladder-empty">
      {{
        gameStore.loadingBook ? LABELS.depthEmptyLoading : LABELS.depthEmptyNone
      }}
    </p>

    <div v-else class="ladder-body">
      <div class="ladder-row ladder-head" aria-hidden="true">
        <span class="col-price">{{ LABELS.depthLadderPriceColumn }}</span>
        <span>{{ LABELS.depthLadderSharesColumn }}</span>
        <span>{{ LABELS.depthLadderUsdColumn }}</span>
        <span>{{ LABELS.depthLadderCumUsdColumn }}</span>
      </div>

      <div ref="asksRef" class="ladder-side ladder-asks">
        <div class="ladder-asks-inner">
          <div
            v-for="row in ladder?.asks ?? []"
            :key="`ask-${row.price}`"
            class="ladder-row ladder-row-ask"
          >
            <span class="segment-bar" aria-hidden="true">
              <span
                v-for="segment in row.segments"
                :key="segment.slug"
                class="segment"
                :title="segmentTitle(segment, row)"
                :style="{
                  width: `${segmentPct(segment, row)}%`,
                  backgroundColor: segment.color,
                  opacity: DEPTH_CHART.bandOpacity,
                }"
              />
            </span>
            <span class="col-price price-ask">{{
              formatCents(row.price)
            }}</span>
            <span>{{ formatShares(row.shares) }}</span>
            <span>{{ formatUsd(row.usd) }}</span>
            <span>{{ formatUsd(row.cumUsd) }}</span>
          </div>
        </div>
      </div>

      <div class="ladder-divider">{{ dividerMidLabel }}</div>

      <div class="ladder-side ladder-bids">
        <div
          v-for="row in ladder?.bids ?? []"
          :key="`bid-${row.price}`"
          class="ladder-row ladder-row-bid"
        >
          <span class="segment-bar" aria-hidden="true">
            <span
              v-for="segment in row.segments"
              :key="segment.slug"
              class="segment"
              :title="segmentTitle(segment, row)"
              :style="{
                width: `${segmentPct(segment, row)}%`,
                backgroundColor: segment.color,
                opacity: DEPTH_CHART.bandOpacity,
              }"
            />
          </span>
          <span class="col-price price-bid">{{ formatCents(row.price) }}</span>
          <span>{{ formatShares(row.shares) }}</span>
          <span>{{ formatUsd(row.usd) }}</span>
          <span>{{ formatUsd(row.cumUsd) }}</span>
        </div>
      </div>
    </div>
  </section>
</template>

<style scoped>
.depth-ladder {
  display: flex;
  flex-direction: column;
  gap: var(--space-md);
  padding: var(--space-lg);
  background: var(--color-panel);
  min-width: 0;
  border-left: var(--border-width) solid var(--color-hairline);
}

.ladder-header {
  display: flex;
  flex-direction: column;
  gap: var(--space-2xs);
  min-width: 0;
}

.ladder-title {
  margin: 0;
  font-size: var(--font-title);
  font-weight: var(--weight-semibold);
  line-height: var(--leading-snug);
  letter-spacing: var(--tracking-tight);
  color: var(--color-text-strong);
}

.ladder-mid-row {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: var(--space-sm);
}

.ladder-mid-label {
  font-size: var(--font-xs);
  color: var(--color-muted);
}

.ladder-mid-value {
  font-family: var(--font-mono);
  font-size: var(--font-mid);
  font-weight: var(--weight-semibold);
  font-variant-numeric: tabular-nums;
  line-height: var(--leading-tight);
  letter-spacing: var(--tracking-tight);
  color: var(--color-text-strong);
}

.ladder-meta,
.ladder-caption {
  color: var(--color-muted);
  font-size: var(--font-xs);
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}

.ladder-body {
  display: flex;
  flex-direction: column;
  font-family: var(--font-mono);
  font-size: var(--font-xs);
  font-variant-numeric: tabular-nums;
  color: var(--color-text);
}

.ladder-row {
  position: relative;
  display: grid;
  grid-template-columns:
    minmax(0, 1fr) minmax(0, 1.15fr) minmax(0, 1fr)
    minmax(0, 1.25fr);
  height: v-bind("DEPTH_LADDER.rowHeight");
  line-height: v-bind("DEPTH_LADDER.rowHeight");
  padding: 0 var(--space-3xs);
  white-space: nowrap;
}

.ladder-row > span:not(.segment-bar) {
  position: relative;
  z-index: 1;
  overflow: hidden;
  text-overflow: ellipsis;
}

.ladder-row > span:not(.segment-bar):not(.col-price) {
  text-align: right;
}

.ladder-head {
  font-family: var(--font-family);
  color: var(--color-muted);
}

.segment-bar {
  position: absolute;
  inset: 0;
  display: flex;
  overflow: hidden;
}

.segment {
  flex: none;
  height: 100%;
}

.ladder-side {
  display: flex;
  flex-direction: column;
  height: v-bind("DEPTH_LADDER.sideHeight");
  overflow-y: auto;
}

.ladder-asks-inner {
  display: flex;
  flex-direction: column;
  margin-top: auto;
}

.price-ask {
  color: var(--color-ask-text);
}

.price-bid {
  color: var(--color-bid-text);
}

.ladder-divider {
  padding: var(--space-3xs) var(--space-2xs);
  border-top: var(--border-width) solid var(--color-hairline);
  border-bottom: var(--border-width) solid var(--color-hairline);
  font-family: var(--font-family);
  color: var(--color-text-strong);
  font-size: var(--font-lg);
  font-weight: var(--weight-bold);
}

.ladder-empty {
  display: flex;
  align-items: center;
  justify-content: center;
  min-height: v-bind("DEPTH_CHART.emptyMinHeight");
  margin: 0;
  color: var(--color-muted);
  font-size: var(--font-sm);
}

@media (max-width: 900px) {
  .depth-ladder {
    border-left: none;
    border-top: var(--border-width) solid var(--color-hairline);
  }
}
</style>
