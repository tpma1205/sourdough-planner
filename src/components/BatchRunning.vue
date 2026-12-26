<script setup>
import { computed } from 'vue'
import {
  currentStage, estimateBatch, formatClock, formatCountdown, formatDay, formatDuration, formatOverdue, listIngredients,
} from '../domain/index.js'
import { useConfirm } from '../composables/useConfirm.js'
import ActionButton from './ActionButton.vue'
import BatchTimetable from './BatchTimetable.vue'
import IngredientList from './IngredientList.vue'
import ReadoutLayout from './ReadoutLayout.vue'
import StageProgress from './StageProgress.vue'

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
// 倒數數到哪個時刻，不是今天才寫哪一天。時間到了就不需要
const countsUntil = computed(() => {
  const { timing, remaining, countsTo } = stage.value
  if (timing !== 'waiting' && timing !== 'check') return ''
  const at = props.now + remaining
  const day = formatDay(at, props.now)
  return `${day === formatDay(props.now, props.now) ? '' : `${day} `}${formatClock(at)} 到${countsTo}`
})
const progress = computed(() => ({
  number: props.batch.completions.length + 1, total: estimateBatch(props.batch, props.now).stages.length,
}))
const facts = computed(() => {
  const { bulkElapsed, temperature } = stage.value
  const texts = []
  if (bulkElapsed !== null) texts.push(`基礎發酵 ${formatDuration(bulkElapsed)}`)
  if (temperature) texts.push(`建議 ${[...new Set([temperature.min, temperature.max])].join('–')}°C`)
  return texts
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
      <StageProgress v-bind="progress" />
      <h1>{{ stage.name }}</h1>
      <p v-if="stage.fold" class="soft">第 {{ stage.fold.number }} 次，共 {{ stage.fold.total }} 次</p>

      <p
        v-if="countdown !== null"
        class="figure readout-figure" :class="{ long: countdown.length > 5, longer: countdown.length > 8 }" role="timer" aria-labelledby="countdown-label"
      >
        {{ countdown }}
      </p>
      <p id="countdown-label" class="label" :class="{ big: countdown === null }">
        <span class="message" role="status">{{ stage.message }}</span><template v-if="countsUntil">，{{ countsUntil }}</template>
      </p>

      <div class="corrections">
        <ActionButton variant="quiet" :disabled="stage.remaining <= 0" @click="emit('adjust', -5)">減 5 分鐘</ActionButton>
        <ActionButton variant="quiet" @click="emit('adjust', 5)">加 5 分鐘</ActionButton>
      </div>
    </template>

    <template #band>
      <section class="next" aria-label="接下來">
        <div class="action">
          <h2>{{ stage.action }}</h2>
          <p v-if="stage.ingredient" class="needed">
            {{ stage.ingredient.name }}
            <span class="figure">{{ stage.ingredient.grams }}<span class="unit"> g</span></span>
          </p>
          <p v-if="facts.length" class="note facts">
            <template v-for="(fact, index) in facts" :key="fact"><template v-if="index">，</template><span>{{ fact }}</span></template>
          </p>
        </div>
        <ActionButton class="complete" arrow @click="emit('complete')">完成</ActionButton>
        <p class="saving" role="status">{{ savingText }}</p>
      </section>
    </template>

    <BatchTimetable :batch="batch" :now="now">
      <button v-if="batch.completions.length" type="button" class="text-link" @click="emit('undo')">
        復原上一次的完成
      </button>
    </BatchTimetable>

    <section>
      <h2 class="materials">材料<span class="note recipe">{{ batch.recipe.name }}</span></h2>
      <IngredientList :rows="ingredients" />
    </section>

    <div>
      <ActionButton variant="danger" @click="confirmAbandon">放棄批次</ActionButton>
    </div>
  </ReadoutLayout>
</template>

<style scoped>
h1 { margin-top: var(--space-2); font-size: var(--text-stage); letter-spacing: 0.08em; }
.soft { color: var(--ink-soft); }

/* 倒數撐滿主面板的寬度；滿 1 小時多了一段，字縮小，滿 100 小時再小一點 */
.readout-figure { margin: var(--space-3) 0; font-size: var(--text-clock); }
/* 行高還是一樣，字數改變時下面的按鈕才不會移位 */
.readout-figure.long { font-size: var(--text-clock-long); line-height: calc(0.86 * var(--text-clock)); }
.readout-figure.longer { font-size: var(--text-clock-longer); }
.label { font-size: var(--text-label); }
.message { font-weight: 600; }
/* 和倒數加一行文字一樣高 */
.big .message {
  color: var(--accent);
  font: 400 var(--text-clock-message) var(--font-heading);
  line-height: calc(0.86 * var(--text-clock) + 2 * var(--space-3) + 1.5 * var(--text-label));
}
.corrections {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 170px));
  gap: var(--space-3);
  margin-top: var(--space-3);
}
.corrections button { padding-inline: var(--space-1); } /* 最窄的手機上也排成一行 */

.action { display: grid; grid-template-columns: 1fr auto; align-items: baseline; column-gap: var(--space-3); }
.needed .figure { margin-left: var(--space-1); font-size: var(--text-title); }
.facts { grid-column: 1 / -1; }
.facts span { white-space: nowrap; }
.complete { margin-top: var(--space-2); }
/* 固定的高度，有字時不會推動版面 */
.saving { display: grid; place-items: center; height: var(--space-4); margin-top: var(--space-1); font-size: var(--text-note); font-weight: 600; }

.materials { margin-bottom: var(--space-2); }
.recipe { margin-left: var(--space-3); font-family: var(--font-text); letter-spacing: 0; }

/* 視窗矮的時候（手機瀏覽器有網址列、筆電）排緊一點，每個按鈕仍不必捲動就按得到 */
@media (max-height: 720px) {
  .readout-figure { margin-block: var(--space-2); }
  .big .message { line-height: calc(0.86 * var(--text-clock) + 2 * var(--space-2) + 1.5 * var(--text-label)); }
  .corrections { margin-top: var(--space-2); }
  .next { margin-block: calc(-1 * var(--space-2)); }
}
@media (min-width: 900px) {
  .next { padding-inline: var(--space-5); display: grid; grid-template-columns: 1fr minmax(200px, 48%); column-gap: var(--space-4); align-items: center; }
  .complete { grid-area: 1 / 2 / span 2; margin: 0; }
  .saving { justify-items: start; margin: 0; }
}
</style>
