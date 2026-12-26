<script setup>
// 流程設定：每個階段的時間、溫度和折疊次數。很少改，所以平常每個階段收成一行，點開才編輯。
import { computed, ref, watch } from 'vue'
import {
  HOUR_STAGES, STAGE_NAMES, STAGE_SETTINGS, foldTimeWarning, formatHours, parseHours, parseMinutes, parseNumber, stageChanges,
  stageSettings, stageSummary,
} from '../../domain/index.js'
import NumberField from './NumberField.vue'

const props = defineProps({ problemsOf: { type: Function, required: true } })
const draft = defineModel({ type: Object, required: true })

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
  return { label: name, ...(type === 'time' && HOUR_STAGES.includes(stage) ? HOURS : FIELDS[type]) }
}

const stages = computed(() => draft.value.recipe.stages)
const warning = computed(() => foldTimeWarning(stages.value))
const isDefault = computed(() => Object.keys(stageChanges(stages.value)).length === 0)

const opened = ref({}) // 階段 → 有沒有點開
const problemsIn = (stage, settings) => props.problemsOf(...Object.keys(settings).map((setting) => `stages.${stage}.${setting}`))
// 有不能儲存的地方就自動打開，才找得到要改哪裡
watch(() => Object.entries(stages.value).filter(([stage, settings]) => problemsIn(stage, settings).length).map(([stage]) => stage).join(), (names) => {
  for (const stage of names.split(',').filter(Boolean)) opened.value[stage] = true
}, { immediate: true })
</script>

<template>
  <section>
    <header>
      <h2>流程</h2>
      <button type="button" class="text-link" :disabled="isDefault" @click="draft.recipe.stages = stageSettings({})">
        還原預設流程
      </button>
    </header>

    <div v-for="(settings, stage) in stages" :key="stage" class="stage">
      <h3>
        <button type="button" :aria-expanded="Boolean(opened[stage])" :aria-controls="`stage-${stage}`" @click="opened[stage] = !opened[stage]">
          <span class="name">{{ STAGE_NAMES[stage] }}</span>
          <span class="summary" :class="{ problem: problemsIn(stage, settings).length }">{{ stageSummary(stage, settings) }}</span>
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9l6 6 6-6" /></svg>
        </button>
      </h3>
      <div v-if="stage === 'bulk'" role="status">
        <p v-if="warning" class="warning">{{ warning }}仍可儲存。</p>
      </div>
      <div v-show="opened[stage]" :id="`stage-${stage}`" class="settings" role="group" :aria-label="STAGE_NAMES[stage]">
        <p v-if="NOTES[stage]" class="note">{{ NOTES[stage] }}</p>
        <NumberField
          v-for="(_, setting) in settings" :key="setting" v-model="settings[setting]"
          v-bind="fieldOf(stage, setting)" :problems="problemsOf(`stages.${stage}.${setting}`)"
        />
      </div>
    </div>
  </section>
</template>

<style scoped>
header { display: flex; justify-content: space-between; align-items: center; gap: var(--space-3); }
.stage { border-top: 1px solid var(--line); }
.stage:last-child { border-bottom: 1px solid var(--line); }
h3 { margin: 0; font: inherit; }
h3 button {
  display: grid;
  grid-template-columns: 1fr auto 24px;
  align-items: center;
  gap: var(--space-2);
  width: 100%;
  min-height: calc(var(--tap) + var(--space-1));
  padding: var(--space-1) 0;
  background: none;
  border: 0;
  text-align: left;
  cursor: pointer;
}
.summary { color: var(--ink-soft); font-size: var(--text-note); }
.summary.problem { color: var(--danger); }
svg { width: 24px; fill: none; stroke: var(--ink-soft); stroke-width: 1.5; transition: transform 0.15s; }
[aria-expanded='true'] svg { transform: rotate(180deg); }
@media (prefers-reduced-motion: reduce) { svg { transition: none; } }
.settings { padding-bottom: var(--space-3); }
.note, [role='status'] p { padding-bottom: var(--space-2); }
.warning { color: var(--warn); font-size: var(--text-note); font-weight: 600; }
</style>
