<script setup>
// 沒有批次時：選配方，再選現在開始或指定出爐時間
import { computed, ref, watch } from 'vue'
import {
  calculateRecipe, defaultTarget, estimateBatch, formatClock, formatDateTime, formatDay, formatGrams, formatMoment,
  listIngredients, parseDateTime, startTimes,
} from '../domain/index.js'
import { useUnsaved } from '../composables/useUnsaved.js'
import ActionBand from './ActionBand.vue'
import ActionButton from './ActionButton.vue'
import ChoiceSwitch from './ChoiceSwitch.vue'
import IngredientList from './IngredientList.vue'
import PhotoLayout from './PhotoLayout.vue'
import ReadoutLayout from './ReadoutLayout.vue'
import StartIngredients from './StartIngredients.vue'

const props = defineProps({
  recipes: { type: Array, required: true },
  recipeId: { type: String, default: null }, // 從配方清單帶過來的
  now: { type: Number, required: true },
})
const emit = defineEmits(['start', 'schedule']) // schedule 帶著配方 id 和目標出爐時間

const MODES = { now: '現在開始', target: '指定出爐時間' }

// 沒有選過或帶過來時是第一份；選好的可能在別處刪掉，這時也改用第一份
const recipeOf = (chosen) => props.recipes.find(({ id }) => id === chosen) ?? props.recipes[0]
const chosenId = ref(props.recipeId)
watch(() => props.recipeId, (id) => { if (id) chosenId.value = id })
const recipe = computed(() => recipeOf(chosenId.value))
const doughWeight = computed(() => formatGrams(calculateRecipe(recipe.value).doughWeight))

const mode = ref('now')
// 改選的配方和還沒排定的目標出爐時間。帶過來的配方寫在網址裡，重新載入也還在
useUnsaved(() => recipe.value !== recipeOf(props.recipeId) || mode.value === 'target')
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
  <PhotoLayout v-if="!recipe">
    <p>還沒有配方，先到<a href="#/recipes">配方清單</a>新增一份，再開始批次。</p>
  </PhotoLayout>

  <ReadoutLayout v-else>
    <template #panel>
      <h1>開始批次</h1>
      <label class="field">
        <span>配方<span class="note summary">{{ recipe.loaves }} 顆，麵團總重 {{ doughWeight }} g</span></span>
        <select class="input" :value="recipe.id" @change="chosenId = $event.target.value">
          <option v-for="{ id, name } in recipes" :key="id" :value="id">{{ name }}</option>
        </select>
      </label>

      <ChoiceSwitch v-model="mode" class="modes" :options="MODES" aria-label="開始的方式" />

      <label v-if="mode === 'target'" class="field">
        目標出爐時間
        <input v-model="typedTarget" class="input" type="datetime-local">
      </label>

      <div v-if="readout" class="readout">
        <p>{{ readout.label }} <span class="day">{{ formatDay(readout.at, now) }}</span></p>
        <p class="figure readout-figure">{{ formatClock(readout.at) }}</p>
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
      <ActionButton arrow @click="emit('start', recipe.id)">現在開始</ActionButton>
    </StartIngredients>

    <template v-else>
      <ActionBand>
        <ActionButton arrow :disabled="!times || tooLate" @click="emit('schedule', recipe.id, targetAt)">排定</ActionButton>
        <p v-if="tooLate" class="note hint">來不及在目標時間出爐。目標出爐時間改成{{ formatMoment(times.soonestTarget, now) }} 或更晚，就能排定。</p>
        <p v-else class="note hint">排定後不會自己開工，按下「開始」才算。</p>
      </ActionBand>
      <section>
        <h2>材料</h2>
        <IngredientList :rows="listIngredients(recipe)" />
      </section>
    </template>
  </ReadoutLayout>
</template>

<style scoped>
h1 { font-size: var(--text-stage); letter-spacing: 0.08em; }

.field { display: block; margin-top: var(--space-2); }
.field .summary { float: right; margin: 0; }
.field .input {
  display: block;
  width: 100%;
  min-width: 0;
  margin-top: var(--space-1);
  font-weight: 500;
}
.field input { appearance: none; font-size: var(--text-datetime); } /* iPhone 的日期時間欄位預設會比容器寬 */
.summary { margin-top: var(--space-2); color: var(--ink-soft); }

.modes { margin-top: var(--space-2); }

.readout { margin: var(--space-4) 0 var(--space-2); }
.readout .readout-figure { margin-top: var(--space-2); font-size: var(--text-clock-compact); }
.day { font-weight: 600; }

h2 { margin-bottom: var(--space-2); }
.hint { margin-top: var(--space-2); }

/* 電腦：名稱和欄位排在同一行，視窗不高時也不必捲動 */
@media (min-width: 1200px) {
  .field { display: grid; grid-template-columns: 11em 1fr; align-items: center; margin-top: var(--space-3); }
  .field .input { margin-top: 0; }
  .field .summary { float: none; display: block; }
}
</style>
