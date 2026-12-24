<script setup lang="ts">
// Data probe for /soccer-depth/all-venue (spec 011, task 2).
// Fetches the processed index, loads the first game's meta + home.parquet,
// and renders the game list, meta summary, and parquet row count.
// The full depth visualizer replaces this in task 3.
import { onMounted, ref } from "vue";
import { loadGameMeta, loadProcessedIndex } from "../data/gameLoader";
import { outcomeLoader } from "../data/parquetLoader";
import type { GameMeta, GameSummary, OutcomeFrame } from "../shared/types";

const games = ref<GameSummary[]>([]);
const selectedSlug = ref<string>("");
const selectedMeta = ref<GameMeta | null>(null);
const homeFrame = ref<OutcomeFrame | null>(null);
const loading = ref(true);
const error = ref<string>("");

let loadToken = 0;

async function selectGame(slug: string) {
  const token = ++loadToken;
  selectedSlug.value = slug;
  selectedMeta.value = null;
  homeFrame.value = null;
  error.value = "";
  loading.value = true;
  try {
    const [meta, frame] = await Promise.all([
      loadGameMeta(slug),
      outcomeLoader.loadOutcome(slug, "home"),
    ]);
    if (token !== loadToken) return;
    selectedMeta.value = meta;
    homeFrame.value = frame;
  } catch (err) {
    if (token !== loadToken) return;
    error.value = err instanceof Error ? err.message : String(err);
  } finally {
    if (token === loadToken) loading.value = false;
  }
}

onMounted(async () => {
  try {
    const index = await loadProcessedIndex();
    games.value = index.games;
    const first = index.games[0];
    if (first) await selectGame(first.slug);
  } catch (err) {
    loading.value = false;
    error.value = err instanceof Error ? err.message : String(err);
  }
});
</script>

<template>
  <section class="soccer-depth-placeholder">
    <h1>All-venue match depth</h1>
    <p>Data probe — processed index, meta, and home parquet.</p>
    <p><a href="/soccer-depth/compare">Compare venues →</a></p>

    <p v-if="loading">Loading…</p>
    <p v-else-if="error" role="alert">Failed to load data: {{ error }}</p>

    <template v-else>
      <h2>Games</h2>
      <ul>
        <li v-for="game in games" :key="game.slug">
          <button
            type="button"
            :aria-current="game.slug === selectedSlug ? 'true' : undefined"
            :disabled="game.slug === selectedSlug"
            @click="selectGame(game.slug)"
          >
            {{ game.home_team }} vs {{ game.away_team }} ({{ game.slug }})
          </button>
        </li>
      </ul>

      <template v-if="selectedMeta">
        <h2>{{ selectedMeta.home_team }} vs {{ selectedMeta.away_team }}</h2>
        <ul>
          <li>Date: {{ selectedMeta.date }}</li>
          <li>
            Final score: {{ selectedMeta.final_score.home }}–{{
              selectedMeta.final_score.away
            }}
          </li>
          <li>Seconds: {{ selectedMeta.n_seconds }}</li>
          <li>Venues: {{ selectedMeta.venues.length }}</li>
          <li>Events: {{ selectedMeta.events.length }}</li>
        </ul>
        <p>Home parquet rows: {{ homeFrame?.rowCount ?? 0 }}</p>
      </template>
    </template>
  </section>
</template>

<style scoped>
.soccer-depth-placeholder {
  max-width: var(--container-width, 1024px);
  margin-inline: auto;
  padding: 3rem 1rem;
  color: var(--color-ink);
  font-family: var(--font-text);
}

.soccer-depth-placeholder a {
  color: var(--color-accent);
}
</style>
