<script setup>
import { computed, ref } from 'vue'
import { calculateRecipe, formatGrams, listIngredients } from '../domain/index.js'
import ActionButton from './ActionButton.vue'
import IngredientList from './IngredientList.vue'
import ReadoutLayout from './ReadoutLayout.vue'

const props = defineProps({ recipes: { type: Array, required: true } })
const emit = defineEmits(['start'])

const selectedId = ref(props.recipes[0]?.id)
// 選好的配方可能在別處刪掉，這時改用第一份
const recipe = computed(() => props.recipes.find(({ id }) => id === selectedId.value) ?? props.recipes[0])

const doughWeight = computed(() => formatGrams(calculateRecipe(recipe.value).doughWeight))
const ingredients = computed(() => {
  const rows = listIngredients(recipe.value)
  const isMixedFirst = ({ key }) => key === 'flour' || key === 'water'
  return { first: rows.filter(isMixedFirst), rest: rows.filter((row) => !isMixedFirst(row)) }
})
</script>

<template>
  <p v-if="!recipe" class="empty">還沒有配方，先到<a href="#/recipes">配方清單</a>新增一份，再開始批次。</p>

  <ReadoutLayout v-else>
    <template #panel>
      <h1>開始批次</h1>
      <label>
        配方
        <select :value="recipe.id" @change="selectedId = $event.target.value">
          <option v-for="{ id, name } in recipes" :key="id" :value="id">{{ name }}</option>
        </select>
      </label>
      <p class="summary">{{ recipe.loaves }} 顆，麵團總重 {{ doughWeight }} g</p>
    </template>

    <section>
      <h2>先混勻粉和水</h2>
      <IngredientList :rows="ingredients.first" />
    </section>

    <div>
      <ActionButton @click="emit('start', recipe.id)">現在開始</ActionButton>
      <p class="note hint">混勻後按下，從這一刻開始自解。</p>
    </div>

    <section>
      <h2>其他材料</h2>
      <IngredientList :rows="ingredients.rest" />
    </section>
  </ReadoutLayout>
</template>

<style scoped>
.empty { padding: calc(var(--space-5) + env(safe-area-inset-top)) var(--space-4) var(--space-5); }

label { display: block; margin-top: var(--space-4); }
select {
  display: block;
  width: 100%;
  min-height: var(--tap);
  margin-top: var(--space-2);
  padding: 0 var(--space-3);
  border: 1px solid var(--on-panel-soft);
  border-radius: var(--radius);
  background: var(--panel);
  color: var(--on-panel);
  font-size: var(--text-title);
  font-weight: 600;
}
select:focus-visible { outline-color: var(--on-panel); }
.summary { margin-top: var(--space-3); color: var(--on-panel-soft); }

h2 { margin-bottom: var(--space-2); }
.hint { margin-top: var(--space-2); }
</style>
