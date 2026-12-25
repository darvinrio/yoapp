<script setup lang="ts">
import { computed, nextTick, ref } from "vue";
import {
  buildWalkDatasets,
  type WalkMetricData,
  type WalkVenueRef,
} from "../../charts/walk";
import { getBookIndex } from "../../data/bookIndex";
import {
  LABELS,
  THEME_COLORS,
  VENUE_COLORS,
  WALK_CHART,
} from "../../shared/constants";
import type { VenueMeta } from "../../shared/types";
import { useGameStore } from "../../stores/game";
import { useFiltersStore } from "../../stores/filters";
import { usePlaybackStore } from "../../stores/playback";
import { getPhaseTimes } from "../../shared/compare";
import { useMediaQuery } from "../../shared/useMediaQuery";
import WalkChart from "./WalkChart.vue";

const gameStore = useGameStore();
const filters = useFiltersStore();
const playback = usePlaybackStore();
const stacked = useMediaQuery("(max-width: 767px)");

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

const nSeconds = computed(() => meta.value?.n_seconds ?? 0);

const currentT = computed(() => {
  const total = nSeconds.value;
  if (total <= 0) return 0;
  return Math.min(Math.max(0, playback.sliderValue), total - 1);
});

const phases = computed(() => (meta.value ? getPhaseTimes(meta.value) : null));

const goalTimes = computed(() =>
  (meta.value?.events ?? [])
    .filter((event) => event.type === "GOAL")
    .map((event) => event.t_sec),
);

const venueRefs = computed<WalkVenueRef[]>(() => {
  const refs: WalkVenueRef[] = visibleVenues.value.map((venue) => ({
    index: venue.index,
    slug: venue.slug,
    label: venue.label,
    color: VENUE_COLORS[venue.slug] ?? THEME_COLORS.muted,
    dashed: false,
  }));
  const aggregate = aggregateVenue.value;
  if (aggregate) {
    refs.push({
      index: aggregate.index,
      slug: aggregate.slug,
      label: aggregate.label,
      color:
        VENUE_COLORS[aggregate.slug] ?? VENUE_COLORS.all ?? THEME_COLORS.text,
      dashed: true,
    });
  }
  return refs;
});

const datasets = computed<WalkMetricData[]>(() => {
  const index = bookIndex.value;
  const total = nSeconds.value;
  if (!index || total <= 0) return [];
  return buildWalkDatasets(total, venueRefs.value, (venueIndex, t) =>
    index.rowAt(venueIndex, t),
  );
});

const leftColumn = computed(() =>
  datasets.value.filter((dataset) => dataset.metric.column === "left"),
);
const rightColumn = computed(() =>
  datasets.value.filter((dataset) => dataset.metric.column === "right"),
);

function onSeek(sec: number): void {
  playback.pause();
  playback.seek(sec);
  playback.syncTimeToUrl();
}

// Expanded chart: one shared dialog re-mounting the clicked WalkChart at
// modal width/height, still bound to the same playback/dataset computeds.
const dialogRef = ref<HTMLDialogElement | null>(null);
const closeButtonRef = ref<HTMLButtonElement | null>(null);
const expandedDataset = ref<WalkMetricData | null>(null);

async function openExpanded(dataset: WalkMetricData): Promise<void> {
  expandedDataset.value = dataset;
  await nextTick();
  dialogRef.value?.showModal();
  closeButtonRef.value?.focus();
}

function closeExpanded(): void {
  dialogRef.value?.close();
}

function onDialogClose(): void {
  expandedDataset.value = null;
}

function onDialogClick(event: MouseEvent): void {
  if (event.target === dialogRef.value) closeExpanded();
}

const labelledKeys = computed(() => {
  const keys = new Set<string>();
  const left = leftColumn.value.filter(
    (dataset) => dataset.metric.key !== "mid_c",
  );
  const right = rightColumn.value.filter(
    (dataset) => dataset.metric.key !== "mid_c",
  );
  if (left.length > 0) keys.add(left[left.length - 1].metric.key);
  if (right.length > 0) keys.add(right[right.length - 1].metric.key);
  keys.add("mid_c");
  return keys;
});

// Row-major order keeps buy/sell cells paired across the two-column grid.
const gridDatasets = computed<WalkMetricData[]>(() => {
  const left = leftColumn.value;
  const right = rightColumn.value;
  const ordered: WalkMetricData[] = [];
  const count = Math.max(left.length, right.length);
  for (let i = 0; i < count; i += 1) {
    if (left[i]) ordered.push(left[i]);
    if (right[i]) ordered.push(right[i]);
  }
  return ordered;
});
</script>

<template>
  <section id="metrics" class="walk-charts" aria-label="Walk metric charts">
    <p v-if="!gameStore.book" class="chart-empty">
      {{
        gameStore.loadingBook ? LABELS.walkEmptyLoading : LABELS.walkEmptyNone
      }}
    </p>
    <div v-else class="walk-grid">
      <WalkChart
        v-for="dataset in gridDatasets"
        :key="dataset.metric.key"
        class="walk-cell"
        :class="{ 'walk-cell-wide': dataset.metric.key === 'mid_c' }"
        :data="dataset"
        :current-t="currentT"
        :n-seconds="nSeconds"
        :range-start="playback.rangeStart"
        :range-end="playback.rangeEnd"
        :phases="phases"
        :goal-times="goalTimes"
        :show-time-labels="stacked || labelledKeys.has(dataset.metric.key)"
        @seek="onSeek"
        @expand="openExpanded(dataset)"
      />
    </div>

    <dialog
      ref="dialogRef"
      class="walk-dialog"
      :aria-label="
        expandedDataset ? `${expandedDataset.metric.title} chart` : undefined
      "
      @click="onDialogClick"
      @close="onDialogClose"
    >
      <div class="walk-dialog-bar">
        <button
          ref="closeButtonRef"
          type="button"
          class="walk-dialog-close"
          :aria-label="LABELS.walkDialogClose"
          :title="LABELS.walkDialogClose"
          @click="closeExpanded"
        >
          <svg
            viewBox="0 0 24 24"
            width="16"
            height="16"
            aria-hidden="true"
            focusable="false"
          >
            <path
              d="M18 6 6 18M6 6l12 12"
              fill="none"
              stroke="currentColor"
              stroke-width="2"
              stroke-linecap="round"
              stroke-linejoin="round"
            />
          </svg>
        </button>
      </div>
      <WalkChart
        v-if="expandedDataset"
        :data="expandedDataset"
        :current-t="currentT"
        :n-seconds="nSeconds"
        :range-start="playback.rangeStart"
        :range-end="playback.rangeEnd"
        :phases="phases"
        :goal-times="goalTimes"
        :height="WALK_CHART.expandedHeight"
        :show-expand="false"
        @seek="onSeek"
      />
    </dialog>
  </section>
</template>

<style scoped>
.walk-charts {
  min-width: 0;
  background: var(--color-panel);
}

.walk-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 0 var(--space-lg);
  background: var(--color-panel);
}

.walk-cell {
  min-width: 0;
}

.walk-cell-wide {
  grid-column: 1 / -1;
}

@media (max-width: 767px) {
  .walk-grid {
    grid-template-columns: minmax(0, 1fr);
  }
}

.chart-empty {
  display: flex;
  align-items: center;
  justify-content: center;
  min-height: v-bind("WALK_CHART.emptyMinHeight");
  margin: 0;
  color: var(--color-muted);
  font-size: var(--font-sm);
}

.walk-dialog {
  /* Centered: preflight's `* { margin: 0 }` overrides the UA dialog's
     `margin: auto` centering, so restore it and pin height to content. */
  inset: 0;
  margin: auto;
  height: fit-content;
  width: min(96vw, v-bind("WALK_CHART.dialogMaxWidth"));
  max-width: 96vw;
  max-height: 94dvh;
  padding: 0;
  overflow-y: auto;
  border: var(--border-width) solid var(--color-border);
  border-radius: var(--radius);
  background: var(--color-panel);
  color: var(--color-text);
}

.walk-dialog::backdrop {
  background: rgb(0 0 0 / 0.4);
}

.walk-dialog-bar {
  display: flex;
  justify-content: flex-end;
  padding: var(--space-sm) var(--space-md) 0;
}

.walk-dialog-close {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: var(--touch-target-size);
  height: var(--touch-target-size);
  border: var(--border-width) solid var(--color-border);
  border-radius: var(--radius-sm);
  background: transparent;
  color: var(--color-text);
  cursor: pointer;
}

.walk-dialog-close svg {
  display: block;
}

.walk-dialog-close:hover {
  border-color: var(--color-accent);
  background: var(--tint-active-row);
}
</style>
