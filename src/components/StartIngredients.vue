<script setup>
// 開工前後要用的材料：先混勻粉和水，中間放開工的按鈕（slot），其他材料之後才加
import { computed } from 'vue'
import { listIngredients } from '../domain/index.js'
import ActionBand from './ActionBand.vue'
import IngredientList from './IngredientList.vue'

const props = defineProps({ recipe: { type: Object, required: true } })

const ingredients = computed(() => {
  const rows = listIngredients(props.recipe)
  const isMixedFirst = ({ key }) => key === 'flour' || key === 'water'
  return { first: rows.filter(isMixedFirst), rest: rows.filter((row) => !isMixedFirst(row)) }
})
</script>

<template>
  <section>
    <h2>先混勻粉和水</h2>
    <IngredientList :rows="ingredients.first" />
  </section>

  <ActionBand>
    <slot />
    <p class="note hint">混勻後按下，從這一刻開始自解。</p>
  </ActionBand>

  <section>
    <h2>其他材料</h2>
    <IngredientList :rows="ingredients.rest" />
  </section>
</template>

<style scoped>
h2 { margin-bottom: var(--space-2); }
section { margin-bottom: calc(-1 * var(--space-3)); }
.hint { margin-top: var(--space-2); }
</style>
