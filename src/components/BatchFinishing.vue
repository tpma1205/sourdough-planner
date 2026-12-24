<script setup>
import { computed, ref } from 'vue'
import { bakedWeightProblem, parseNumber } from '../domain/index.js'
import { useUnsaved } from '../composables/useUnsaved.js'
import ActionBand from './ActionBand.vue'
import ActionButton from './ActionButton.vue'
import ReadoutLayout from './ReadoutLayout.vue'

const props = defineProps({
  batch: { type: Object, required: true },
  original: { type: Object, default: null }, // 原配方，已刪除時是 null
})
const emit = defineEmits(['finish', 'undo']) // finish 帶著每顆實際重量，略過時是 null

const typed = ref('')
useUnsaved(() => typed.value !== '')
const bakedPerLoaf = computed(() => (
  props.original && typed.value.trim() ? parseNumber(typed.value) : null
))
const problem = computed(() => (
  bakedPerLoaf.value === null ? null : bakedWeightProblem(props.batch, bakedPerLoaf.value)
))
</script>

<template>
  <ReadoutLayout>
    <template #panel>
      <h1>冷卻完成</h1>
      <p class="recipe">{{ batch.recipe.name }}，{{ batch.recipe.loaves }} 顆</p>
    </template>

    <form novalidate @submit.prevent="emit('finish', bakedPerLoaf)">
      <div v-if="original" class="weight">
        <label for="baked-weight" class="name">每顆實際重量</label>
        <span class="entry">
          <input
            id="baked-weight" v-model="typed" class="input figure" type="text" inputmode="decimal" autocomplete="off"
            :aria-invalid="problem !== null" aria-describedby="baked-weight-problem baked-weight-note"
          >
          <span class="unit">g</span>
        </span>
        <p id="baked-weight-problem" class="problem" role="status">{{ problem }}</p>
        <p id="baked-weight-note" class="note">
          可以不填。填了會更新配方的失重率，下次的預估出爐重更準。{{ batch.recipe.loaves > 1 ? '每顆不一樣重時填平均。' : '' }}
        </p>
      </div>

      <ActionBand>
        <ActionButton type="submit" :disabled="problem !== null">結束批次</ActionButton>
        <p class="note hint">結束後清掉這個批次，不留歷史。</p>
      </ActionBand>
    </form>

    <ActionButton variant="quiet" @click="emit('undo')">復原上一次的完成</ActionButton>
  </ReadoutLayout>
</template>

<style scoped>
h1 { font-size: var(--text-stage); letter-spacing: 0.08em; }
h1, .recipe { text-align: center; }
.recipe { margin-top: var(--space-2); color: var(--ink-soft); }

.weight {
  display: grid;
  grid-template-columns: 1fr auto;
  align-items: center;
  column-gap: var(--space-2);
  margin-bottom: var(--space-4);
}
.entry { display: flex; align-items: center; gap: var(--space-2); }
.entry .input { width: 6rem; font-size: var(--text-title); text-align: right; }
.problem, .weight .note { grid-column: 1 / -1; }
.problem:not(:empty), .weight .note { margin-top: var(--space-2); }

.hint { margin-top: var(--space-2); }
</style>
