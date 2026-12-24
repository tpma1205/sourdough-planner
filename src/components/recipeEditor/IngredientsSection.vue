<script setup>
import { computed } from 'vue'
import { formatGrams, formatPercent, formatSaltGrams } from '../../domain/index.js'
import ModeSwitch from './ModeSwitch.vue'
import NamedItems from './NamedItems.vue'
import NumberField from './NumberField.vue'
import { GRAMS, PERCENT, SALT_GRAMS } from './units.js'

// 輸入其中一種，另一種由草稿換算出來，寫在附註
const props = defineProps({
  recipe: { type: Object, required: true }, // 換算出來的配方，提供百分比
  ingredients: { type: Object, required: true }, // 換算出來的克數
  problemsOf: { type: Function, required: true },
})
const draft = defineModel({ type: Object, required: true })

const ofTotalFlour = (ratio) => `總粉量的 ${formatPercent(ratio)}%`
const inGrams = ({ grams }) => `${formatGrams(grams)} g`
const notes = computed(() => (draft.value.mode === 'grams'
  ? {
      flours: props.recipe.flours.map(({ share }) => `粉配比 ${formatPercent(share)}%`),
      addIns: props.recipe.addIns.map(({ ratio }) => ofTotalFlour(ratio)),
    }
  : { flours: props.ingredients.flours.map(inGrams), addIns: props.ingredients.addIns.map(inGrams) }
))
</script>

<template>
  <section>
    <h2>材料</h2>
    <ModeSwitch v-model="draft" />

    <template v-if="draft.mode === 'grams'">
      <NamedItems
        v-model="draft.grams.flours" what="粉" field="flours" :notes="notes.flours" :problems-of="problemsOf"
      />
      <NumberField
        v-model="draft.grams.water" label="水" :note="`總含水率 ${formatPercent(recipe.hydration)}%`"
        v-bind="GRAMS" :problems="problemsOf('water')"
      />
      <NumberField
        v-model="draft.grams.levain" label="魯邦種" :note="ofTotalFlour(recipe.levain.ratio)"
        v-bind="GRAMS" :problems="problemsOf('levain')"
      />
    </template>
    <template v-else>
      <NamedItems
        v-model="draft.recipe.flours" what="粉" field="flours" amount="share" :notes="notes.flours"
        :problems-of="problemsOf"
      />
      <NumberField
        v-model="draft.recipe.hydration" label="總含水率" :note="`水 ${formatGrams(ingredients.water)} g`"
        v-bind="PERCENT" :problems="problemsOf('hydration')"
      />
      <NumberField
        v-model="draft.recipe.levain.ratio" label="魯邦種" :note="`${formatGrams(ingredients.levain)} g`"
        v-bind="PERCENT" :problems="problemsOf('levain')"
      />
    </template>

    <NumberField
      v-model="draft.recipe.levain.hydration" label="魯邦種含水率"
      v-bind="PERCENT" :problems="problemsOf('levainHydration')"
    />

    <template v-if="draft.mode === 'grams'">
      <NumberField
        v-model="draft.grams.salt" label="鹽" :note="ofTotalFlour(recipe.salt)"
        v-bind="SALT_GRAMS" :problems="problemsOf('salt')"
      />
      <NamedItems
        v-model="draft.grams.addIns" what="配料" field="addIns" :notes="notes.addIns" :problems-of="problemsOf"
      />
    </template>
    <template v-else>
      <NumberField
        v-model="draft.recipe.salt" label="鹽" :note="`${formatSaltGrams(ingredients.salt)} g`"
        v-bind="PERCENT" :problems="problemsOf('salt')"
      />
      <NamedItems
        v-model="draft.recipe.addIns" what="配料" field="addIns" amount="ratio" :notes="notes.addIns"
        :problems-of="problemsOf"
      />
    </template>
  </section>
</template>
