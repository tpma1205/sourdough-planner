<script setup>
// 沒有批次時：選配方，再選現在開始或指定出爐時間
import { computed, ref, watch } from 'vue'
import {
  calculateRecipe, defaultTarget, estimateBatch, formatClock, formatDateTime, formatDay, formatGrams, listIngredients,
  parseDateTime, startTimes,
} from '../domain/index.js'
import { useUnsaved } from '../composables/useUnsaved.js'
import ActionButton from './ActionButton.vue'
import IngredientList from './IngredientList.vue'
import ReadoutLayout from './ReadoutLayout.vue'
import StartIngredients from './StartIngredients.vue'

const props = defineProps({
  recipes: { type: Array, required: true },
  now: { type: Number, required: true },
})
const emit = defineEmits(['start', 'schedule']) // schedule 帶著配方 id 和目標出爐時間

const MODES = { now: '現在開始', target: '指定出爐時間' }

const selectedId = ref(props.recipes[0]?.id)
// 選好的配方可能在別處刪掉，這時改用第一份
const recipe = computed(() => props.recipes.find(({ id }) => id === selectedId.value) ?? props.recipes[0])
const doughWeight = computed(() => formatGrams(calculateRecipe(recipe.value).doughWeight))

const mode = ref('now')
useUnsaved(() => mode.value === 'target') // 還沒排定的目標出爐時間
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
    ? { label: '現在開工，最快出爐時間', at: times.value.bakedAt }
    : { label: '建議開工時間', at: times.value.suggestedAt }
})
const dayAndClock = (at) => `${formatDay(at, props.now)} ${formatClock(at)}`
</script>

<template>
  <p v-if="!recipe" class="empty">還沒有配方，先到<a href="#/recipes">配方清單</a>新增一份，再開始批次。</p>

  <ReadoutLayout v-else>
    <template #panel>
      <h1>開始批次</h1>
      <label class="field">
        配方
        <select :value="recipe.id" @change="selectedId = $event.target.value">
          <option v-for="{ id, name } in recipes" :key="id" :value="id">{{ name }}</option>
        </select>
      </label>
      <p class="summary">{{ recipe.loaves }} 顆，麵團總重 {{ doughWeight }} g</p>

      <div class="modes" role="radiogroup" aria-label="開始的方式">
        <label v-for="(name, key) in MODES" :key="key">
          <input v-model="mode" type="radio" name="start-mode" :value="key">
          <span>{{ name }}</span>
        </label>
      </div>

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
        <p v-if="tooLate" class="mark">已過最晚開工時間 {{ dayAndClock(times.latestAt) }}</p>
        <template v-else>
          <p v-if="times.status === 'pastSuggested'" class="mark">已過建議開工時間，仍可準時出爐</p>
          <p class="summary">最早 {{ dayAndClock(times.earliestAt) }}，最晚 {{ dayAndClock(times.latestAt) }}</p>
        </template>
      </template>
    </template>

    <StartIngredients v-if="mode === 'now'" :recipe="recipe">
      <ActionButton @click="emit('start', recipe.id)">現在開始</ActionButton>
    </StartIngredients>

    <template v-else>
      <div>
        <ActionButton :disabled="!times || tooLate" @click="emit('schedule', recipe.id, targetAt)">排定</ActionButton>
        <p v-if="tooLate" class="note hint">來不及在目標時間出爐。把目標出爐時間改晚一點，就能排定。</p>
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
.empty { padding: calc(var(--space-5) + env(safe-area-inset-top)) var(--space-4) var(--space-5); }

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
.field input { appearance: none; color-scheme: dark; }
.panel :focus-visible { outline-color: var(--on-panel); }
.summary { margin-top: var(--space-2); color: var(--on-panel-soft); }

.modes {
  display: grid;
  grid-template-columns: 1fr 1fr;
  margin-top: var(--space-3);
  border: 1px solid var(--on-panel-soft);
  border-radius: var(--radius);
}
.modes label { position: relative; display: grid; cursor: pointer; }
.modes input { position: absolute; inset: 0; width: 100%; height: 100%; margin: 0; opacity: 0; cursor: pointer; }
.modes span {
  display: grid;
  place-items: center;
  min-height: var(--tap);
  border-radius: calc(var(--radius) - 1px);
  font-weight: 600;
}
.modes input:checked + span { background: var(--on-panel); color: var(--panel); }
.modes input:focus-visible + span { outline: 3px solid var(--on-panel); outline-offset: 2px; }

/* 比進行中的倒數小一點，手機不捲動也按得到按鈕 */
.readout { container-type: inline-size; margin-top: var(--space-3); }
.readout .figure { font-size: min(9rem, 36cqi); line-height: 1; margin-left: -0.04em; }
.day { font-weight: 600; }
.mark {
  margin-top: var(--space-2);
  padding: var(--space-2) var(--space-3);
  border-radius: var(--radius);
  background: var(--on-panel);
  color: var(--panel);
  font-weight: 600;
}

h2 { margin-bottom: var(--space-2); }
.hint { margin-top: var(--space-2); }
</style>
