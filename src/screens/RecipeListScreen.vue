<script setup>
import { computed } from 'vue'
import { calculateRecipe, formatGrams, formatPercent } from '../domain/index.js'
import { useDocument } from '../sync/useDocument.js'

const { doc } = useDocument()

const rows = computed(() => doc.value.recipes.map((recipe) => {
  const { hydration, doughWeight } = calculateRecipe(recipe)
  return {
    id: recipe.id,
    name: recipe.name,
    hydration: formatPercent(hydration),
    doughWeight: formatGrams(doughWeight),
  }
}))
</script>

<template>
  <div class="list">
    <h1>配方</h1>
    <ul>
      <li v-for="row in rows" :key="row.id">
        <a :href="`#/recipes/${row.id}`">
          <span class="name">{{ row.name }}<span class="note">麵團總重 {{ row.doughWeight }} g</span></span>
          <span class="hydration"><span class="note">總含水率</span><span class="figure">{{ row.hydration }}<span class="unit"> %</span></span></span>
        </a>
      </li>
    </ul>
  </div>
</template>

<style scoped>
.list {
  max-width: 720px;
  margin: 0 auto;
  padding: calc(var(--space-4) + env(safe-area-inset-top)) var(--space-4) var(--space-5);
}
h1 { margin-bottom: var(--space-3); }
a {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: var(--space-3);
  min-height: var(--tap);
  padding: var(--space-3) 0;
  border-top: 1px solid var(--line);
  text-decoration: none;
}
.name { font-weight: 600; }
.note { display: block; font-weight: 400; }
.hydration { flex: none; text-align: right; }
</style>
