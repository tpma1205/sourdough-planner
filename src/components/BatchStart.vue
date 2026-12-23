<script setup>
// 沒有批次時：選配方，再選現在開始或指定出爐時間
import { computed, ref, watch } from 'vue'
import {
  calculateRecipe, defaultTarget, estimateBatch, formatClock, formatDateTime, formatDay, formatGrams, formatMoment,
  listIngredients, parseDateTime, startTimes,
} from '../domain/index.js'
import { useUnsaved } from '../composables/useUnsaved.js'
import ActionButton from './ActionButton.vue'
import ChoiceSwitch from './ChoiceSwitch.vue'
import IngredientList from './IngredientList.vue'
import ReadoutLayout from './ReadoutLayout.vue'
import StartIngredients from './StartIngredients.vue'

const props = defineProps({
  recipes: { type: Array, required: true },
  now: { type: Number, required: true },
})
const emit = defineEmits(['start', 'schedule']) // schedule 帶著配方 id 和目標出爐時間

const MODES = { now: '現在開始', target: '指定出爐時間' }

const chosenId = ref(null) // 沒選過時是第一份；選好的可能在別處刪掉，這時也改用第一份
const recipe = computed(() => props.recipes.find(({ id }) => id === chosenId.value) ?? props.recipes[0])
const doughWeight = computed(() => formatGrams(calculateRecipe(recipe.value).doughWeight))

const mode = ref('now')
// 選好的配方和還沒排定的目標出爐時間
useUnsaved(() => recipe.value !== props.recipes[0] || mode.value === 'target')
const typedTarget = ref('')
watch(mode, () => {
  if (!typedTarget.value) typedTarget.value = formatDateTime(defaultTarget(recipe.value, props.now))
})

const targetAt = computed(() => parseDateTime(typedTarget.value))
// 目標出爐時間還沒填好時是 null
const times = computed(() => (
  Number.isNaN(targetAt.value) ? null : startTimes({ recipe: recipe.value, targetAt: targetAt.value }, props.now)
))
const tooLate = computed(() => times.value?.status === 'tooLate')

// 主面板的大字。沒有時刻可以顯示時是 null
const readout = computed(() => {
  if (mode.value === 'now') {
    return { label: '預估出爐時間', at: estimateBatch({ recipe: recipe.value }, props.now).bakedAt }
  }
  if (!times.value) return null
  return tooLate.value
    ? { label: '來得及的最快出爐時間', at: times.value.soonestTarget }
    : { label: '建議開工時間', at: times.value.suggestedAt }
})
</script>

<template>
  <p v-if="!recipe" class="empty">還沒有配方，先到<a href="#/recipes">配方清單</a>新增一份，再開始批次。</p>

  <ReadoutLayout v-else>
    <template #panel>
      <h1>開始批次</h1>
      <label class="field">
        配方
        <select :value="recipe.id" @change="chosenId = $event.target.value">
          <option v-for="{ id, name } in recipes" :key="id" :value="id">{{ name }}</option>
        </select>
      </label>
      <p class="summary">{{ recipe.loaves }} 顆，麵團總重 {{ doughWeight }} g</p>

      <ChoiceSwitch v-model="mode" class="modes" :options="MODES" aria-label="開始的方式" on-panel />

      <label v-if="mode === 'target'" class="field">
        目標出爐時間
        <input v-model="typedTarget" type="datetime-local">
      </label>

      <div v-if="readout" class="readout">
        <p>{{ readout.label }} <span class="day">{{ formatDay(readout.at, now) }}</span></p>
        <p class="figure">{{ formatClock(readout.at) }}</p>
      </div>
      <p v-else class="summary">填好目標出爐時間，就會算出幾點開工。</p>

      <template v-if="mode === 'target' && times">
        <p v-if="tooLate" class="mark">已過最晚開工時間 {{ formatMoment(times.latestAt, now) }}</p>
        <template v-else>
          <p v-if="times.message" class="mark">{{ times.message }}</p>
          <p class="summary">最早 {{ formatMoment(times.earliestAt, now) }}，最晚 {{ formatMoment(times.latestAt, now) }}</p>
        </template>
      </template>
    </template>

    <StartIngredients v-if="mode === 'now'" :recipe="recipe">
      <ActionButton @click="emit('start', recipe.id)">現在開始</ActionButton>
    </StartIngredients>

    <template v-else>
      <div>
        <ActionButton :disabled="!times || tooLate" @click="emit('schedule', recipe.id, targetAt)">排定</ActionButton>
        <p v-if="tooLate" class="note hint">來不及在目標時間出爐。目標出爐時間改成{{ formatMoment(times.soonestTarget, now) }} 或更晚，就能排定。</p>
        <p v-else class="note hint">排定後不會自己開工，按下「開始」才算。</p>
      </div>
      <section>
        <h2>材料</h2>
        <IngredientList :rows="listIngredients(recipe)" />
      </section>
    </template>
  </ReadoutLayout>
</template>

<style scoped>
.empty { padding: calc(var(--space-5) + var(--safe-top)) var(--space-4) var(--space-5); }

.field { display: block; margin-top: var(--space-3); }
.field :is(select, input) {
  display: block;
  width: 100%;
  min-width: 0;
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
/* iPhone 的日期時間欄位預設會比容器寬；圖示要配深色的主面板 */
.field input { appearance: none; color-scheme: dark; font-size: var(--text-datetime); }
.summary { margin-top: var(--space-2); color: var(--on-panel-soft); }

.modes { margin-top: var(--space-3); }

.readout { container-type: inline-size; margin-top: var(--space-3); }
.readout .figure { font-size: var(--text-clock-compact); line-height: 1; margin-left: -0.04em; }
.day { font-weight: 600; }

h2 { margin-bottom: var(--space-2); }
.hint { margin-top: var(--space-2); }

/* 筆電的視窗常常不夠高：名稱和欄位排在同一行，最早和最晚開工時間不必捲動就看得到 */
@media (min-width: 1200px) and (max-height: 720px) {
  .field { display: grid; grid-template-columns: 7em 1fr; align-items: center; }
  .field :is(select, input) { margin-top: 0; font-size: var(--text-body); }
}
</style>
