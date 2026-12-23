<script setup>
// 編輯一份配方。輸入都先留在草稿裡，按下儲存才寫進資料文件。
// 每個區塊是一個元件，用 v-model 拿到同一份草稿；要增加可設定的東西時，加一個區塊並放進下面的版面。
import { computed, onBeforeUnmount, ref, toRaw, watch } from 'vue'
import {
  PART_NAMES, calculateRecipe, clashingParts, draftProblems, editedParts, formatPercent, markSaved, receiveRecipe,
  recipeFromDraft, saveRecipe, startEditing,
} from '../../domain/index.js'
import { useAccess } from '../../sync/useAccess.js'
import { useDocument } from '../../sync/useDocument.js'
import { useKeptInput } from '../../composables/useKeptInput.js'
import { confirmLeave } from '../../composables/useRoute.js'
import ActionButton from '../ActionButton.vue'
import ReadoutLayout from '../ReadoutLayout.vue'
import BasicsSection from './BasicsSection.vue'
import IngredientsSection from './IngredientsSection.vue'
import StagesSection from './StagesSection.vue'
import WeightsSection from './WeightsSection.vue'

const props = defineProps({
  recipeId: { type: String, required: true }, // 網址裡的，新增時是 new
  recipe: { type: Object, default: null }, // 編輯途中變成 null 表示在另一台裝置刪除了
  isNew: { type: Boolean, default: false },
})
const emit = defineEmits(['unsaved']) // 帶著 true 或 false：現在離開會不會弄丟輸入

const { access } = useAccess()
const { update, dismissError } = useDocument()
const { keep, take } = useKeptInput()

const editing = ref(opened())
const draft = computed({
  get: () => editing.value.draft,
  set: (changed) => { editing.value.draft = changed },
})
const edited = computed(() => recipeFromDraft(draft.value))
const result = computed(() => calculateRecipe(edited.value))

const problems = computed(() => draftProblems(draft.value))
const problemsOf = (...fields) => problems.value
  .filter(({ field }) => fields.includes(field))
  .map(({ message }) => message)

// 編輯到一半登入失效的，接著原本的輸入；這段期間配方在別處改過的部分也要跟上
function opened() {
  const kept = take(props.recipeId)
  if (!kept) return startEditing(props.recipe)
  return props.recipe && !props.isNew ? receiveRecipe(kept, props.recipe) : kept
}

// 另一台裝置改了這份配方時，這裡沒改過的項目跟著更新，改過的留在草稿裡，按下儲存才寫入
watch(() => props.recipe, (latest) => {
  if (latest) editing.value = receiveRecipe(toRaw(editing.value), latest)
})
const clashes = computed(() => clashingParts(editing.value).map((part) => PART_NAMES[part]))

const isDeleted = computed(() => !props.recipe)
const isUnsaved = computed(() => editedParts(editing.value).length > 0 || isDeleted.value)
watch(isUnsaved, (unsaved) => emit('unsaved', unsaved))

let lastSave = null // 最近一次儲存，有結果時完成
confirmLeave(() => isUnsaved.value, { settled: () => lastSave })

let hasLeft = false
onBeforeUnmount(() => {
  hasLeft = true
  if (access.value !== 'granted' && isUnsaved.value) keep(props.recipeId, toRaw(editing.value))
})

const saving = ref(false)
const canSave = computed(() => problems.value.length === 0 && (isUnsaved.value || props.isNew) && !saving.value)

const status = computed(() => {
  if (saving.value) return '正在儲存'
  if (problems.value.length > 1) return `${problems.value[0].message}，另外還有 ${problems.value.length - 1} 個地方要改`
  if (problems.value.length) return problems.value[0].message
  if (isDeleted.value) return '這份配方已在另一台裝置刪除，儲存會重新加入'
  if (clashes.value.length) return `另一台裝置也改了${clashes.value.join('、')}，儲存會換成這裡的`
  if (isUnsaved.value) return '有未儲存的變更'
  return props.isNew ? '還沒有儲存' : '已儲存'
})

function save() {
  if (canSave.value) lastSave = store()
}

async function store() {
  const recipe = recipeFromDraft(toRaw(draft.value))

  saving.value = true
  const saved = await update((doc) => saveRecipe(doc, recipe))
  saving.value = false
  if (!saved) return

  editing.value = markSaved(toRaw(editing.value), recipe)
  // 已經離開的不再換畫面；存檔時又改了別的就先留著，下次儲存再換
  if (props.isNew && !hasLeft && !isUnsaved.value) location.replace(`#/recipes/${recipe.id}`)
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

    <!-- 再開始輸入就收掉沒有存成功的說明，讓出位置 -->
    <form novalidate @submit.prevent="save" @input="dismissError">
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
.hydration .figure { font-size: var(--text-readout-pinned); line-height: 0.9; }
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
form :deep(:is(input, button)) { scroll-margin-block: calc(160px + var(--notice-height)) 160px; }

@media (min-width: 900px) {
  h1 { display: block; }
  .hydration { display: block; margin-top: var(--space-4); }
  .hydration .label { display: block; }
  .hydration .figure { display: block; font-size: var(--text-readout); margin-left: -0.04em; }
  .main-hydration { margin-top: var(--space-3); }
  .save { bottom: 0; }
}
</style>
