<script setup>
// 切換以克數或百分比輸入材料。
import { computed, useId } from 'vue'
import { canChangeMode, changeMode } from '../../domain/index.js'
import ChoiceSwitch from '../ChoiceSwitch.vue'

const draft = defineModel({ type: Object, required: true })

const MODES = { grams: '克數', percent: '百分比' }
const HINTS = {
  grams: '改一樣材料時，其他材料的克數不變。',
  percent: '粉配比合計 100%，其他都以總粉量為 100%。改百分比時麵團總重不變。',
}

const id = useId()
const locked = computed(() => !canChangeMode(draft.value))
</script>

<template>
  <div class="mode">
    <p :id="`${id}-name`">輸入方式</p>
    <ChoiceSwitch
      :model-value="draft.mode" :options="MODES" :locked="locked"
      :aria-labelledby="`${id}-name`" :aria-describedby="`${id}-hint`"
      @update:model-value="draft = changeMode(draft, $event)"
    />
    <p :id="`${id}-hint`" class="note">
      {{ HINTS[draft.mode] }}<template v-if="locked">要先改好標示的欄位，才能切換輸入方式。</template>
    </p>
  </div>
</template>

<style scoped>
.mode { display: grid; gap: var(--space-2); margin-bottom: var(--space-3); }
</style>
