<script setup lang="ts">
// Placeholder root for /soccer-depth/all-venue (spec 011, task 1).
// The match depth visualizer replaces this in task 3.
</script>

<template>
  <section class="soccer-depth-placeholder">
    <h1>All-venue match depth</h1>
    <p>
      Vue route shell is mounted. The depth visualizer lands in a later task.
    </p>
    <p><a href="/soccer-depth/compare">Compare venues →</a></p>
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
