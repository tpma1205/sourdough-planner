<script setup>
import { useId } from 'vue'
import { changeLoaves, parseNumber } from '../../domain/index.js'
import NumberField from './NumberField.vue'

defineProps({ problemsOf: { type: Function, required: true } })
const draft = defineModel({ type: Object, required: true })

const id = useId()
</script>

<template>
  <section>
    <div class="recipe-name">
      <label class="name" :for="id">配方名稱</label>
      <input
        :id="id" v-model="draft.recipe.name" class="input" type="text" autocomplete="off"
        :aria-invalid="problemsOf('name').length > 0" :aria-describedby="`${id}-problems`"
      >
      <p :id="`${id}-problems`" class="problem">{{ problemsOf('name')[0] }}</p>
    </div>
    <NumberField
      label="顆數" note="材料會跟著縮放" unit="顆"
      :model-value="draft.recipe.loaves" :format="String" :parse="parseNumber"
      :problems="problemsOf('loaves')"
      @update:model-value="draft = changeLoaves(draft, $event)"
    />
  </section>
</template>

<style scoped>
.recipe-name { padding-bottom: var(--space-3); }
.recipe-name .input { width: 100%; margin-top: var(--space-1); font-family: var(--font-heading); font-size: var(--text-name); }
</style>
