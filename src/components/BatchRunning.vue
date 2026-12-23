<script setup>
import { computed } from 'vue'
import { currentStage, formatCountdown, formatDuration, formatOverdue, listIngredients } from '../domain/index.js'
import { useConfirm } from '../composables/useConfirm.js'
import ActionButton from './ActionButton.vue'
import BatchTimetable from './BatchTimetable.vue'
import IngredientList from './IngredientList.vue'
import ReadoutLayout from './ReadoutLayout.vue'

const props = defineProps({
  batch: { type: Object, required: true },
  now: { type: Number, required: true },
  saving: { type: Array, required: true }, // 按下後還沒存好的，每項的 minutes 是要加的分鐘
})
const emit = defineEmits(['complete', 'adjust', 'undo', 'abandon']) // adjust 帶著要加的分鐘，減少是負的

const stage = computed(() => currentStage(props.batch, props.now))
// 該結束和可以切了沒有要數的時間，null 時改以狀態的文字當大字
const countdown = computed(() => {
  const { timing, remaining } = stage.value
  if (timing === 'due' || timing === 'ready') return null
  return timing === 'overdue' ? formatOverdue(remaining) : formatCountdown(remaining)
})
// 有時間範圍的階段要說明正在數哪一端
const countsTo = computed(() => {
  const { timing, minAt, maxAt } = stage.value
  if (timing === 'check') return '距離最長時間'
  return timing === 'waiting' && minAt !== maxAt ? '距離最短時間' : ''
})
const temperature = computed(() => {
  const { min, max } = stage.value.temperature
  return min === max ? min : `${min}–${max}`
})
const ingredients = computed(() => listIngredients(props.batch.recipe))
const savingText = computed(() => {
  if (!props.saving.length) return ''
  const minutes = props.saving.reduce((total, press) => total + press.minutes, 0)
  return minutes ? `正在儲存：${minutes > 0 ? '加' : '減'} ${Math.abs(minutes)} 分鐘` : '正在儲存'
})

const ask = useConfirm()
async function confirmAbandon() {
  const confirmed = await ask({
    title: '要放棄這個批次嗎？', text: '目前的進度會清掉，無法復原。', cancel: '繼續批次', action: '放棄批次',
  })
  if (confirmed) emit('abandon')
}
</script>

<template>
  <ReadoutLayout :tone="stage.timing === 'ready' ? 'check' : stage.timing">
    <template #panel>
      <div class="heading">
        <h1>{{ stage.name }}</h1>
        <p v-if="stage.fold">第 {{ stage.fold.number }} 次，共 {{ stage.fold.total }} 次</p>
      </div>
      <div class="countdown">
        <p id="countdown-label" class="label">
          <span class="message" :class="{ big: countdown === null }" role="status">{{ stage.message }}</span>
          <span v-if="countsTo">{{ countsTo }}</span>
        </p>
        <p
          v-if="countdown !== null"
          class="figure" :class="{ long: countdown.length > 5 }" role="timer" aria-labelledby="countdown-label"
        >
          {{ countdown }}
        </p>
      </div>
      <p v-if="stage.temperature" class="fact">建議溫度 {{ temperature }}°C</p>
      <p v-if="stage.bulkElapsed !== null" class="fact">基礎發酵已經過 {{ formatDuration(stage.bulkElapsed) }}</p>
    </template>

    <section>
      <h2 class="next">接下來</h2>
      <div class="action">
        <p>{{ stage.action }}</p>
        <p v-if="stage.ingredient" class="needed">
          <span class="note">{{ stage.ingredient.name }}</span>
          <span class="figure">{{ stage.ingredient.grams }}<span class="unit"> g</span></span>
        </p>
      </div>
      <ActionButton @click="emit('complete')">完成</ActionButton>
      <p class="saving" role="status">{{ savingText }}</p>
      <div class="corrections">
        <ActionButton variant="quiet" :disabled="stage.remaining <= 0" @click="emit('adjust', -5)">減 5 分鐘</ActionButton>
        <ActionButton variant="quiet" @click="emit('adjust', 5)">加 5 分鐘</ActionButton>
        <ActionButton v-if="batch.completions.length" class="undo" variant="quiet" @click="emit('undo')">
          復原上一次的完成
        </ActionButton>
      </div>
    </section>

    <BatchTimetable :batch="batch" :now="now" />

    <section>
      <h2>材料<span class="note recipe">{{ batch.recipe.name }}</span></h2>
      <IngredientList :rows="ingredients" />
    </section>

    <div>
      <ActionButton variant="danger" @click="confirmAbandon">放棄批次</ActionButton>
    </div>
  </ReadoutLayout>
</template>

<style scoped>
.heading { display: flex; justify-content: space-between; align-items: baseline; gap: var(--space-3); }
.heading p { flex: none; }

/* 倒數撐滿主面板的寬度；滿 1 小時多了一段，字縮小 */
.countdown { container-type: inline-size; margin: var(--space-4) 0 var(--space-3); }
.label { display: flex; justify-content: space-between; align-items: baseline; gap: var(--space-3); }
.message { font-weight: 600; }
/* 和一行文字加倒數一樣高，狀態改變時下面的按鈕才不會移位 */
.message.big { font-size: min(7rem, 23cqi); line-height: calc(1.5 * var(--text-body) + min(11rem, 43cqi)); }
.countdown .figure { font-size: min(11rem, 43cqi); line-height: 1; margin-left: -0.04em; }
.countdown .figure.long { font-size: min(11rem, 27cqi); }
.fact { color: var(--on-panel-soft); }

h2 { margin-bottom: var(--space-2); }
.recipe { margin-left: var(--space-2); }
/* 要做的動作比標題重要 */
.next { margin: 0; color: var(--ink-soft); font-size: var(--text-body); }
.action {
  display: flex;
  justify-content: space-between;
  align-items: baseline;
  gap: var(--space-3);
  margin-bottom: var(--space-3);
  font-size: var(--text-title);
  font-weight: 600;
}
/* 固定的高度把完成和下面的按鈕隔開，手指沾了麵粉也不會按錯；有字時按鈕不移位 */
.saving { display: grid; align-items: center; height: var(--space-5); font-size: var(--text-note); font-weight: 600; }
.corrections { display: grid; grid-template-columns: 1fr 1fr; gap: var(--space-3); }
.undo { grid-column: 1 / -1; }
.needed { flex: none; display: flex; align-items: baseline; gap: var(--space-2); }
</style>
