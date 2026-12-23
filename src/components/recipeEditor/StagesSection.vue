<script setup>
// 流程設定：每個階段的時間、溫度和折疊次數。草稿裡是完整的設定，照順序列出來就好。
import { computed } from 'vue'
import {
  STAGE_NAMES, STAGE_SETTINGS, foldTimeWarning, formatHours, parseHours, parseMinutes, parseNumber, stageChanges,
  stageSettings,
} from '../../domain/index.js'
import ActionButton from '../ActionButton.vue'
import NumberField from './NumberField.vue'

defineProps({ problemsOf: { type: Function, required: true } })
const draft = defineModel({ type: Object, required: true })

const IN_HOURS = ['bulk', 'coldProof'] // 長的時間用小時輸入，其他用分鐘
const HOURS = { unit: '小時', format: formatHours, parse: parseHours }
const FIELDS = {
  time: { unit: '分', format: String, parse: parseMinutes },
  temperature: { unit: '°C', format: String, parse: parseNumber },
  count: { unit: '次', format: String, parse: parseNumber },
}
const NOTES = {
  foldRest: '每次折疊前都等這麼久',
  bulk: '從加完魯邦種算起，到分割預整型為止',
}

function fieldOf(stage, setting) {
  const { name, type } = STAGE_SETTINGS[setting]
  return { label: name, ...(type === 'time' && IN_HOURS.includes(stage) ? HOURS : FIELDS[type]) }
}

const stages = computed(() => draft.value.recipe.stages)
const warning = computed(() => foldTimeWarning(stages.value))
const isDefault = computed(() => Object.keys(stageChanges(stages.value)).length === 0)
</script>

<template>
  <section>
    <header>
      <h2>流程</h2>
      <ActionButton variant="quiet" :disabled="isDefault" @click="draft.recipe.stages = stageSettings({})">
        還原預設流程
      </ActionButton>
    </header>

    <fieldset v-for="(settings, stage) in stages" :key="stage">
      <legend>{{ STAGE_NAMES[stage] }}</legend>
      <p v-if="NOTES[stage]" class="note">{{ NOTES[stage] }}</p>
      <div v-if="stage === 'bulk'" role="status">
        <p v-if="warning" class="warning">{{ warning }}仍可儲存。</p>
      </div>
      <NumberField
        v-for="(_, setting) in settings" :key="setting" v-model="settings[setting]"
        v-bind="fieldOf(stage, setting)" :problems="problemsOf(`stages.${stage}.${setting}`)"
      />
    </fieldset>
  </section>
</template>

<style scoped>
header { display: flex; justify-content: space-between; align-items: baseline; gap: var(--space-3); }
fieldset { min-width: 0; margin: var(--space-3) 0 0; padding: 0; border: 0; }
legend { padding: 0 0 var(--space-1); font-weight: 600; }
.note, [role='status'] { padding-bottom: var(--space-1); }
.warning { color: var(--warn); font-size: var(--text-note); font-weight: 600; }
</style>
