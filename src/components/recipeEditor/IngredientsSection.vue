<script setup>
import { computed } from 'vue'
import {
  formatGrams, formatPercent, formatSaltGrams, parseNumber, parsePercent,
} from '../../domain/index.js'
import NamedItems from './NamedItems.vue'
import NumberField from './NumberField.vue'

const props = defineProps({
  recipe: { type: Object, required: true }, // 由草稿換算出來的配方，提供百分比
  problemsOf: { type: Function, required: true },
})
const draft = defineModel({ type: Object, required: true })

const ofTotalFlour = (ratio) => `總粉量的 ${formatPercent(ratio)}%`
const flourNotes = computed(() => props.recipe.flours.map(({ share }) => `粉配比 ${formatPercent(share)}%`))
const addInNotes = computed(() => props.recipe.addIns.map(({ ratio }) => ofTotalFlour(ratio)))
</script>

<template>
  <section>
    <h2>材料</h2>
    <NamedItems
      v-model="draft.grams.flours" what="粉" field="flours" :notes="flourNotes" :problems-of="problemsOf"
    />
    <NumberField
      v-model="draft.grams.water" label="水" :note="`總含水率 ${formatPercent(recipe.hydration)}%`" unit="g"
      :format="formatGrams" :parse="parseNumber" :problems="problemsOf('water')"
    />
    <NumberField
      v-model="draft.grams.levain" label="魯邦種" :note="ofTotalFlour(recipe.levain.ratio)" unit="g"
      :format="formatGrams" :parse="parseNumber" :problems="problemsOf('levain')"
    />
    <NumberField
      v-model="draft.recipe.levain.hydration" label="魯邦種含水率" unit="%"
      :format="formatPercent" :parse="parsePercent" :problems="problemsOf('levainHydration')"
    />
    <NumberField
      v-model="draft.grams.salt" label="鹽" :note="ofTotalFlour(recipe.salt)" unit="g"
      :format="formatSaltGrams" :parse="parseNumber" :problems="problemsOf('salt')"
    />
    <NamedItems
      v-model="draft.grams.addIns" what="配料" field="addIns" :notes="addInNotes" :problems-of="problemsOf"
    />
  </section>
</template>
