<script setup>
import { computed } from 'vue'
import { calculateRecipe, formatGrams, formatPercent, formatSaltGrams } from '../domain/index.js'
import ReadoutLayout from './ReadoutLayout.vue'

const props = defineProps({ recipe: { type: Object, required: true } })

const result = computed(() => calculateRecipe(props.recipe))

const ingredients = computed(() => {
  const { flours, water, levain, salt, addIns } = result.value.ingredients
  const plain = ({ name, grams }) => ({ name, grams: formatGrams(grams) })
  return [
    ...flours.map(plain),
    { name: '水', grams: formatGrams(water) },
    {
      name: '魯邦種',
      note: `魯邦種含水率 ${formatPercent(props.recipe.levain.hydration)}%`,
      grams: formatGrams(levain),
    },
    { name: '鹽', grams: formatSaltGrams(salt) },
    ...addIns.map(plain),
  ]
})

const weights = computed(() => [
  { name: '麵團總重', grams: formatGrams(result.value.doughWeight) },
  { name: '每顆麵團重', grams: formatGrams(result.value.doughPerLoaf) },
  {
    name: '預估出爐重',
    note: `失重率 ${formatPercent(props.recipe.lossRate)}%`,
    grams: formatGrams(result.value.bakedWeight),
  },
])

const sections = computed(() => [
  { title: '材料', rows: ingredients.value },
  { title: '重量', rows: weights.value },
])
</script>

<template>
  <ReadoutLayout>
    <template #panel>
      <div class="heading">
        <h1>{{ recipe.name }}</h1>
        <p>{{ recipe.loaves }} 顆</p>
      </div>
      <p class="hydration">
        <span class="label">總含水率</span>
        <span class="figure">{{ formatPercent(result.hydration) }}<span class="percent">%</span></span>
      </p>
      <p class="main-hydration">主麵團含水率 {{ formatPercent(result.mainHydration) }}%</p>
    </template>

    <section v-for="section in sections" :key="section.title">
      <h2>{{ section.title }}</h2>
      <dl>
        <div v-for="(row, index) in section.rows" :key="index" class="row">
          <dt>{{ row.name }}<span v-if="row.note" class="note">{{ row.note }}</span></dt>
          <dd class="figure">{{ row.grams }}<span class="unit"> g</span></dd>
        </div>
      </dl>
    </section>
  </ReadoutLayout>
</template>

<style scoped>
.heading { display: flex; justify-content: space-between; align-items: baseline; gap: var(--space-3); }
.heading p { flex: none; }

.hydration { margin-top: var(--space-4); }
.hydration .label { display: block; }
.hydration .figure { display: block; font-size: var(--text-readout); line-height: 0.9; margin-left: -0.04em; }
.percent { font-size: 0.5em; margin-left: 0.08em; }
.main-hydration { margin-top: var(--space-3); color: var(--on-panel-soft); font-size: var(--text-note); }

h2 { margin-bottom: var(--space-2); }
.row {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: var(--space-3);
  min-height: var(--tap);
  padding: var(--space-2) 0;
  border-top: 1px solid var(--line);
}
dt .note { display: block; }
dd { flex: none; }
</style>
