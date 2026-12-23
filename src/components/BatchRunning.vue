<script setup>
import { computed } from 'vue'
import { currentStage, formatCountdown, formatDuration, listIngredients } from '../domain/index.js'
import AbandonBatch from './AbandonBatch.vue'
import ActionButton from './ActionButton.vue'
import BatchTimetable from './BatchTimetable.vue'
import IngredientList from './IngredientList.vue'
import ReadoutLayout from './ReadoutLayout.vue'

const props = defineProps({
  batch: { type: Object, required: true },
  now: { type: Number, required: true },
})
const emit = defineEmits(['complete', 'abandon'])

const stage = computed(() => currentStage(props.batch, props.now))
const countdown = computed(() => formatCountdown(stage.value.remaining))
const hasRange = computed(() => stage.value.minAt !== stage.value.maxAt)
const temperature = computed(() => {
  const { min, max } = stage.value.temperature
  return min === max ? min : `${min}–${max}`
})
const ingredients = computed(() => listIngredients(props.batch.recipe))
</script>

<template>
  <ReadoutLayout>
    <template #panel>
      <div class="heading">
        <h1>{{ stage.name }}</h1>
        <p v-if="stage.fold">第 {{ stage.fold.number }} 次，共 {{ stage.fold.total }} 次</p>
      </div>
      <div class="countdown">
        <p id="countdown-label">{{ hasRange ? '距離最短時間' : '倒數' }}</p>
        <p class="figure" :class="{ long: countdown.length > 5 }" role="timer" aria-labelledby="countdown-label">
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
    </section>

    <BatchTimetable :batch="batch" :now="now" />

    <section>
      <h2>材料<span class="note recipe">{{ batch.recipe.name }}</span></h2>
      <IngredientList :rows="ingredients" />
    </section>

    <AbandonBatch @abandon="emit('abandon')" />
  </ReadoutLayout>
</template>

<style scoped>
.heading { display: flex; justify-content: space-between; align-items: baseline; gap: var(--space-3); }
.heading p { flex: none; }

/* 倒數撐滿主面板的寬度；滿 1 小時多了一段，字縮小 */
.countdown { container-type: inline-size; margin: var(--space-4) 0 var(--space-3); }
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
.needed { flex: none; display: flex; align-items: baseline; gap: var(--space-2); }
</style>
