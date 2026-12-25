<script setup lang="ts">
import { computed, nextTick, ref } from "vue";
import {
  COMPARE_HEATMAP,
  COMPARE_HEATMAP_LABELS,
  THEME_COLORS,
  VENUE_COLORS,
} from "../../shared/constants";
import {
  buildCompareHeatmap,
  type CompareHeatmapVenueData,
} from "../../charts/compareHeatmap";
import { getBookIndex } from "../../data/bookIndex";
import { useCompareStore } from "../../stores/compare";
import HeatmapPanel from "./HeatmapPanel.vue";

const store = useCompareStore();

const goalTimes = computed(() =>
  (store.meta?.events ?? [])
    .filter((event) => event.type === "GOAL")
    .map((event) => event.t_sec),
);

const panels = computed<CompareHeatmapVenueData[]>(() => {
  const frame = store.currentFrame;
  if (!frame) return [];
  const index = getBookIndex(frame);
  const defs: Array<{
    key: "a" | "b";
    slug: string;
    venueIndex: number | null;
  }> = [
    { key: "a", slug: store.venueA, venueIndex: store.venueAIndex },
    { key: "b", slug: store.venueB, venueIndex: store.venueBIndex },
  ];
  return defs.map((def) => {
    const venue = store.venues.find((item) => item.slug === def.slug);
    return {
      key: def.key,
      slug: def.slug,
      label: venue?.label ?? def.slug,
      color: VENUE_COLORS[def.slug] ?? THEME_COLORS.muted,
      grid: buildCompareHeatmap(
        index,
        def.venueIndex,
        store.windowStart,
        store.windowEnd,
        store.heatmapFullRange,
      ),
    };
  });
});

// Expanded heatmap: one shared dialog re-mounting the clicked HeatmapPanel
// at modal width/height, grid rebuilt at expanded resolution, still bound
// to the same store computeds.
const dialogRef = ref<HTMLDialogElement | null>(null);
const closeButtonRef = ref<HTMLButtonElement | null>(null);
const expandedKey = ref<"a" | "b" | null>(null);

const expandedPanel = computed<CompareHeatmapVenueData | null>(() => {
  const key = expandedKey.value;
  const frame = store.currentFrame;
  if (!key || !frame) return null;
  const slug = key === "a" ? store.venueA : store.venueB;
  const venueIndex = key === "a" ? store.venueAIndex : store.venueBIndex;
  const venue = store.venues.find((item) => item.slug === slug);
  return {
    key,
    slug,
    label: venue?.label ?? slug,
    color: VENUE_COLORS[slug] ?? THEME_COLORS.muted,
    grid: buildCompareHeatmap(
      getBookIndex(frame),
      venueIndex,
      store.windowStart,
      store.windowEnd,
      store.heatmapFullRange,
      COMPARE_HEATMAP.expandedWidth,
      COMPARE_HEATMAP.expandedHeight,
    ),
  };
});

async function openExpanded(key: "a" | "b"): Promise<void> {
  expandedKey.value = key;
  await nextTick();
  dialogRef.value?.showModal();
  closeButtonRef.value?.focus();
}

function closeExpanded(): void {
  dialogRef.value?.close();
}

function onDialogClose(): void {
  expandedKey.value = null;
}

function onDialogClick(event: MouseEvent): void {
  if (event.target === dialogRef.value) closeExpanded();
}
</script>

<template>
  <section
    id="heatmaps"
    class="compare-heatmap"
    aria-label="Liquidity heatmaps"
  >
    <div v-if="panels.length > 0" class="heatmap-grid">
      <HeatmapPanel
        v-for="panel in panels"
        :key="panel.key"
        :panel="panel"
        :goal-times="goalTimes"
        @expand="openExpanded(panel.key)"
      />
      <div class="ab-divider" aria-hidden="true" />
    </div>
    <p v-else class="heatmap-empty">{{ COMPARE_HEATMAP_LABELS.empty }}</p>

    <dialog
      ref="dialogRef"
      class="heatmap-dialog"
      :aria-label="
        expandedPanel
          ? `${expandedPanel.label} ${COMPARE_HEATMAP_LABELS.titleSuffix} chart`
          : undefined
      "
      @click="onDialogClick"
      @close="onDialogClose"
    >
      <div class="heatmap-dialog-bar">
        <button
          ref="closeButtonRef"
          type="button"
          class="heatmap-dialog-close"
          :aria-label="COMPARE_HEATMAP_LABELS.dialogClose"
          :title="COMPARE_HEATMAP_LABELS.dialogClose"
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
      <HeatmapPanel
        v-if="expandedPanel"
        :panel="expandedPanel"
        :goal-times="goalTimes"
        :height="COMPARE_HEATMAP.expandedHeight"
        :show-expand="false"
      />
    </dialog>
  </section>
</template>

<style scoped>
.compare-heatmap {
  min-width: 0;
  background: var(--color-panel);
}

.heatmap-grid {
  position: relative;
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: var(--space-2xl);
  background: var(--color-panel);
}

.heatmap-empty {
  margin: 0;
  padding: var(--space-md) var(--space-lg);
  color: var(--color-muted);
  font-size: var(--font-sm);
}

.heatmap-dialog {
  /* Centered: preflight's `* { margin: 0 }` overrides the UA dialog's
     `margin: auto` centering, so restore it and pin height to content. */
  inset: 0;
  margin: auto;
  height: fit-content;
  width: min(96vw, v-bind("COMPARE_HEATMAP.dialogMaxWidth"));
  max-width: 96vw;
  max-height: 94dvh;
  padding: 0;
  overflow-y: auto;
  border: var(--border-width) solid var(--color-border);
  border-radius: var(--radius);
  background: var(--color-panel);
  color: var(--color-text);
}

.heatmap-dialog::backdrop {
  background: rgb(0 0 0 / 0.4);
}

.heatmap-dialog-bar {
  display: flex;
  justify-content: flex-end;
  padding: var(--space-sm) var(--space-md) 0;
}

.heatmap-dialog-close {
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

.heatmap-dialog-close svg {
  display: block;
}

.heatmap-dialog-close:hover {
  border-color: var(--color-accent);
  background: var(--tint-active-row);
}

@media (max-width: 767px) {
  .heatmap-grid {
    grid-template-columns: minmax(0, 1fr);
    gap: 0;
  }
}
</style>
