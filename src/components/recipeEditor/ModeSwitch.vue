<script setup>
// 切換以克數或百分比輸入材料。
import { computed, useId } from 'vue'
import { canChangeMode, changeMode } from '../../domain/index.js'

const draft = defineModel({ type: Object, required: true })

const MODES = {
  grams: { name: '克數', hint: '改一樣材料時，其他材料的克數不變。' },
  percent: { name: '百分比', hint: '粉配比合計 100%，其他都以總粉量為 100%。改百分比時麵團總重不變。' },
}

const id = useId()
const locked = computed(() => !canChangeMode(draft.value))
</script>

<template>
  <fieldset :aria-describedby="`${id}-hint`">
    <legend>輸入方式</legend>
    <div class="modes">
      <label v-for="({ name }, mode) in MODES" :key="mode">
        <input
          type="radio" :name="id" :value="mode" :checked="draft.mode === mode"
          :disabled="locked && draft.mode !== mode" @change="draft = changeMode(draft, mode)"
        >
        <span>{{ name }}</span>
      </label>
    </div>
    <p :id="`${id}-hint`" class="note">
      {{ MODES[draft.mode].hint }}<template v-if="locked">要先改好標示的欄位，才能切換輸入方式。</template>
    </p>
  </fieldset>
</template>

<style scoped>
fieldset { min-width: 0; margin: 0 0 var(--space-3); padding: 0; border: 0; }
legend { padding: 0 0 var(--space-1); }
.modes {
  display: grid;
  grid-template-columns: 1fr 1fr;
  margin-bottom: var(--space-2);
  border: 1px solid var(--field-line);
  border-radius: var(--radius);
}
label { position: relative; cursor: pointer; }
input { position: absolute; inset: 0; width: 100%; height: 100%; margin: 0; opacity: 0; cursor: inherit; }
span {
  display: grid;
  place-items: center;
  min-height: var(--tap);
  border-radius: calc(var(--radius) - 1px);
  font-weight: 600;
}
input:checked + span { background: var(--accent); color: var(--surface); }
input:focus-visible + span { outline: 3px solid var(--accent); outline-offset: 2px; }
label:has(:disabled) { color: var(--ink-soft); cursor: default; }
</style>
