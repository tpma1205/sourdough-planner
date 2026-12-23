<script setup>
// 編輯一份配方。輸入都先留在草稿裡，按下儲存才寫進資料文件。
// 每個區塊是一個元件，用 v-model 拿到同一份草稿；要增加可設定的東西時，加一個區塊並放進下面的版面。
import { computed, ref, toRaw } from 'vue'
import {
  calculateRecipe, draftProblems, formatPercent, recipeContent, recipeFromDraft, saveRecipe, startDraft,
} from '../../domain/index.js'
import { useDocument } from '../../sync/useDocument.js'
import { confirmLeave } from '../../composables/useRoute.js'
import ActionButton from '../ActionButton.vue'
import ReadoutLayout from '../ReadoutLayout.vue'
import BasicsSection from './BasicsSection.vue'
import IngredientsSection from './IngredientsSection.vue'
import StagesSection from './StagesSection.vue'
import WeightsSection from './WeightsSection.vue'

const props = defineProps({
  recipe: { type: Object, required: true },
  isNew: { type: Boolean, default: false },
})

const { update } = useDocument()

const draft = ref(startDraft(props.recipe))
const edited = computed(() => recipeFromDraft(draft.value))
const result = computed(() => calculateRecipe(edited.value))

const problems = computed(() => draftProblems(draft.value))
const problemsOf = (...fields) => problems.value
  .filter(({ field }) => fields.includes(field))
  .map(({ message }) => message)

const content = computed(() => recipeContent(edited.value))
const savedContent = ref(content.value)
const changed = computed(() => content.value !== savedContent.value)
confirmLeave(() => changed.value)

const saving = ref(false)
const canSave = computed(() => problems.value.length === 0 && (changed.value || props.isNew) && !saving.value)

const status = computed(() => {
  if (problems.value.length > 1) return `${problems.value[0].message}，另外還有 ${problems.value.length - 1} 個地方要改`
  if (problems.value.length) return problems.value[0].message
  if (changed.value) return '有未儲存的變更'
  return props.isNew ? '還沒有儲存' : '已儲存'
})

async function save() {
  if (!canSave.value) return
  const recipe = recipeFromDraft(toRaw(draft.value))
  const saveContent = content.value

  saving.value = true
  const saved = await update((doc) => saveRecipe(doc, recipe))
  saving.value = false
  if (!saved) return

  savedContent.value = saveContent
  if (props.isNew) location.replace(`#/recipes/${recipe.id}`)
}
</script>

<template>
  <ReadoutLayout pinned>
    <template #panel>
      <h1>{{ draft.recipe.name }}</h1>
      <p class="hydration">
        <span class="label">總含水率</span>
        <span class="figure">{{ formatPercent(result.hydration) }}<span class="percent">%</span></span>
      </p>
      <p class="main-hydration">主麵團含水率 {{ formatPercent(result.mainHydration) }}%</p>
    </template>

    <form novalidate @submit.prevent="save">
      <BasicsSection v-model="draft" :problems-of="problemsOf" />
      <IngredientsSection
        v-model="draft" :recipe="edited" :ingredients="result.ingredients" :problems-of="problemsOf"
      />
      <WeightsSection v-model="draft" :result="result" :problems-of="problemsOf" />
      <StagesSection v-model="draft" :problems-of="problemsOf" />

      <div class="save">
        <p role="status" :class="{ problem: problems.length }">{{ status }}</p>
        <ActionButton type="submit" :disabled="!canSave">儲存</ActionButton>
      </div>
    </form>
  </ReadoutLayout>
</template>

<style scoped>
form { display: grid; gap: var(--space-5); }
form :deep(h2) { margin-bottom: var(--space-2); }

/* 手機：主面板釘在頂端，往下改材料時仍看得到總含水率，所以排成矮矮的一條 */
h1 { display: none; }
.hydration { display: flex; justify-content: space-between; align-items: center; }
.hydration .figure { font-size: 4rem; line-height: 0.9; }
.percent { font-size: 0.5em; margin-left: 0.08em; }
.main-hydration { color: var(--on-panel-soft); font-size: var(--text-note); }

.save {
  position: sticky;
  bottom: calc(var(--nav-height) + env(safe-area-inset-bottom));
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: var(--space-3);
  margin: 0 calc(-1 * var(--space-4)) calc(-1 * var(--space-5)); /* 撐滿版面，捲到底時貼齊 */
  padding: var(--space-2) var(--space-4);
  background: var(--surface);
  border-top: 1px solid var(--line);
}
.save button { flex: none; width: auto; min-height: var(--tap); padding: 0 var(--space-4); font-size: inherit; }

/* 用鍵盤移動時，欄位不會被釘住的主面板和儲存列蓋住 */
form :deep(input) { scroll-margin-block: 160px; }

@media (min-width: 900px) {
  h1 { display: block; overflow-wrap: anywhere; }
  .hydration { display: block; margin-top: var(--space-4); }
  .hydration .label { display: block; }
  .hydration .figure { display: block; font-size: var(--text-readout); margin-left: -0.04em; }
  .main-hydration { margin-top: var(--space-3); }
  .save { bottom: 0; }
}
</style>
