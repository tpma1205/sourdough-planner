<script setup>
// 待開工：倒數到建議開工時間，過了改為倒數到最晚開工時間，再過就顯示現在開工最快幾點出爐
import { computed } from 'vue'
import { formatClock, formatCountdown, formatDay, startTimes } from '../domain/index.js'
import ActionButton from './ActionButton.vue'
import ReadoutLayout from './ReadoutLayout.vue'
import StartIngredients from './StartIngredients.vue'

const props = defineProps({
  batch: { type: Object, required: true },
  now: { type: Number, required: true },
})
const emit = defineEmits(['start', 'cancel'])

const times = computed(() => startTimes(props.batch, props.now))
const dayAndClock = (at) => `${formatDay(at, props.now)} ${formatClock(at)}`

const readout = computed(() => {
  const { status, untilSuggested, untilLatest, bakedAt } = times.value
  if (status === 'onTime') return { label: '離建議開工還有', text: formatCountdown(untilSuggested) }
  if (status === 'pastSuggested') {
    return { label: '離最晚開工還有', text: formatCountdown(untilLatest), mark: '已過建議開工時間，仍可準時出爐' }
  }
  return {
    label: `現在開工，最快出爐時間 ${formatDay(bakedAt, props.now)}`,
    text: formatClock(bakedAt),
    mark: '已過最晚開工時間，來不及準時出爐',
  }
})
const rows = computed(() => [
  ['最早開工', times.value.earliestAt],
  ['建議開工', times.value.suggestedAt],
  ['最晚開工', times.value.latestAt],
  ['目標出爐時間', times.value.targetAt],
].map(([label, at]) => ({ label, day: formatDay(at, props.now), clock: formatClock(at) })))
</script>

<template>
  <ReadoutLayout>
    <template #panel>
      <h1>待開工</h1>
      <p class="fact">{{ batch.recipe.name }}，{{ batch.recipe.loaves }} 顆</p>
      <div class="readout">
        <p id="waiting-label">{{ readout.label }}</p>
        <p
          class="figure" :class="{ long: readout.text.length > 5, longer: readout.text.length > 8 }"
          role="timer" aria-labelledby="waiting-label"
        >
          {{ readout.text }}
        </p>
      </div>
      <p v-if="readout.mark" class="mark">{{ readout.mark }}</p>
      <p class="fact">建議 {{ dayAndClock(times.suggestedAt) }} 開工</p>
    </template>

    <StartIngredients :recipe="batch.recipe">
      <p v-if="times.bakedAt < times.targetAt" class="early">
        還沒到最早開工時間，現在開工會提早到{{ dayAndClock(times.bakedAt) }} 出爐。
      </p>
      <ActionButton @click="emit('start')">開始</ActionButton>
    </StartIngredients>

    <section>
      <h2>開工時間</h2>
      <dl>
        <div v-for="{ label, day, clock } in rows" :key="label">
          <dt>{{ label }}</dt>
          <dd>{{ day }} <span class="figure">{{ clock }}</span></dd>
        </div>
      </dl>
    </section>

    <div>
      <ActionButton variant="quiet" @click="emit('cancel')">取消排定</ActionButton>
    </div>
  </ReadoutLayout>
</template>

<style scoped>
.fact { margin-top: var(--space-2); color: var(--on-panel-soft); overflow-wrap: anywhere; }

.readout { container-type: inline-size; margin-top: var(--space-3); }
.readout .figure { font-size: min(11rem, 43cqi); line-height: 1; margin-left: -0.04em; }
.readout .figure.long { font-size: min(11rem, 27cqi); }
.readout .figure.longer { font-size: min(11rem, 23cqi); } /* 超過 100 小時 */
.mark {
  margin-top: var(--space-2);
  padding: var(--space-2) var(--space-3);
  border-radius: var(--radius);
  background: var(--on-panel);
  color: var(--panel);
  font-weight: 600;
}

.early { margin-bottom: var(--space-3); color: var(--warn); font-weight: 600; }
h2 { margin-bottom: var(--space-2); }
dl div {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: var(--space-3);
  min-height: var(--tap);
  padding: var(--space-2) 0;
  border-top: 1px solid var(--line);
}
</style>
