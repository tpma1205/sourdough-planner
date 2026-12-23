<script setup>
import { changeDoughPerLoaf, formatGrams, formatPercent, parseNumber, parsePercent } from '../../domain/index.js'
import FieldRow from './FieldRow.vue'
import NumberField from './NumberField.vue'

defineProps({
  result: { type: Object, required: true }, // calculateRecipe 的結果
  problemsOf: { type: Function, required: true },
})
const draft = defineModel({ type: Object, required: true })
</script>

<template>
  <section>
    <h2>重量</h2>
    <FieldRow label="麵團總重" unit="g"><output class="figure">{{ formatGrams(result.doughWeight) }}</output></FieldRow>
    <NumberField
      label="每顆麵團重" note="材料會跟著縮放" unit="g"
      :model-value="result.doughPerLoaf" :format="formatGrams" :parse="parseNumber"
      :problems="problemsOf('doughPerLoaf')"
      @update:model-value="draft = changeDoughPerLoaf(draft, $event)"
    />
    <NumberField
      v-model="draft.recipe.lossRate" label="失重率" unit="%"
      :format="formatPercent" :parse="parsePercent" :problems="problemsOf('lossRate')"
    />
    <FieldRow label="預估出爐重" unit="g"><output class="figure">{{ formatGrams(result.bakedWeight) }}</output></FieldRow>
  </section>
</template>

<style scoped>
output { padding-right: var(--space-3); } /* 和輸入框裡的數字對齊 */
</style>
