<script setup>
// 編輯一份配方。輸入都先留在草稿裡，按下儲存才寫進資料文件。
// 每個區塊是一個元件，用 v-model 拿到同一份草稿；要增加可設定的東西時，加一個區塊並放進下面的版面。
import { computed, onBeforeUnmount, ref, toRaw, watch } from 'vue'
import {
  PART_NAMES, calculateRecipe, clashingParts, draftProblems, editedParts, formatPercent, markSaved, receiveRecipe,
  recipeFromDraft, removeRecipe, saveRecipe, startEditing,
} from '../../domain/index.js'
import { useAccess } from '../../sync/useAccess.js'
import { useDocument } from '../../sync/useDocument.js'
import { useConfirm } from '../../composables/useConfirm.js'
import { useKeptInput } from '../../composables/useKeptInput.js'
import { confirmLeave } from '../../composables/useRoute.js'
import ActionBand from '../ActionBand.vue'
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
const isRemoved = ref(false) // 在這裡刪除的，沒有要留的輸入
const isUnsaved = computed(() => !isRemoved.value && (editedParts(editing.value).length > 0 || isDeleted.value))
watch(isUnsaved, (unsaved) => emit('unsaved', unsaved))

let lastSave = null // 最近一次儲存或刪除，有結果時完成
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

const ask = useConfirm()
async function confirmRemove() {
  const confirmed = await ask({
    title: `要刪除「${props.recipe.name}」嗎？`, text: '刪除後無法復原。', cancel: '保留配方', action: '刪除配方',
  })
  if (confirmed && !saving.value) lastSave = remove()
}

async function remove() {
  const own = location.hash
  saving.value = true
  const removed = await update((doc) => removeRecipe(doc, props.recipeId))
  saving.value = false
  if (!removed) return
  isRemoved.value = true
  if (location.hash === own) location.replace('#/recipes') // 等待時沒有去別的地方，才回到清單
}
</script>

<template>
  <ReadoutLayout pinned photo="pans">
    <template #panel>
      <h1>{{ draft.recipe.name }}</h1>
      <p class="hydration">
        <span class="figure readout-figure">{{ formatPercent(result.hydration) }}%</span>
        <span>總含水率</span>
      </p>
      <p class="note main-hydration">主麵團含水率 {{ formatPercent(result.mainHydration) }}%</p>
    </template>

    <!-- 再開始輸入就收掉沒有存成功的說明，讓出位置 -->
    <form novalidate @submit.prevent="save" @input="dismissError">
      <BasicsSection v-model="draft" :problems-of="problemsOf" />
      <IngredientsSection
        v-model="draft" :recipe="edited" :ingredients="result.ingredients" :problems-of="problemsOf"
      />
      <WeightsSection v-model="draft" :result="result" :problems-of="problemsOf" />
      <StagesSection v-model="draft" :problems-of="problemsOf" />

      <div v-if="!isNew && !isDeleted">
        <ActionButton variant="danger" :disabled="saving" @click="confirmRemove">刪除配方</ActionButton>
      </div>

      <ActionBand class="save">
        <p role="status" :class="{ problem: problems.length }">{{ status }}</p>
        <ActionButton type="submit" :disabled="!canSave">儲存</ActionButton>
      </ActionBand>
    </form>
  </ReadoutLayout>
</template>

<style scoped>
form { display: grid; gap: var(--space-5); }
form :deep(h2) { margin-bottom: var(--space-2); }

/* 手機：主面板釘在頂端，往下改材料時仍看得到總含水率，所以排成矮矮的一條，名稱只留一行 */
h1 { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.hydration { color: var(--ink-soft); font-size: var(--text-note); line-height: 1.3; }
.hydration span { display: block; }
.hydration .readout-figure { font-size: var(--text-readout-pinned); }
@media (max-width: 899px) {
  :deep(.readout) { display: grid; grid-template-columns: minmax(0, 1fr) auto; column-gap: var(--space-3); align-items: center; }
  h1 { align-self: end; }
  .hydration { grid-area: 1 / 2 / span 2; text-align: right; }
  .main-hydration { align-self: start; }
}

.save {
  position: sticky;
  bottom: calc(var(--nav-height) + env(safe-area-inset-bottom));
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: var(--space-3);
  margin-bottom: calc(-1 * var(--space-5)); /* 捲到底時貼齊 */
  padding-block: var(--space-2);
}
.save button { flex: none; width: auto; min-height: var(--tap); min-width: 9rem; padding: 0 var(--space-3); font-size: var(--text-name); }

/* 用鍵盤移動時，欄位不會被釘住的主面板和儲存列蓋住 */
form :deep(:is(input, button)) { scroll-margin-block: calc(160px + var(--notice-height)) 160px; }

@media (min-width: 900px) {
  h1 { overflow: visible; font-size: var(--text-stage); white-space: normal; }
  .hydration { margin-top: var(--space-5); font-size: var(--text-title); }
  .hydration .readout-figure { margin-bottom: var(--space-3); font-size: var(--text-readout); }
  .main-hydration { margin-top: var(--space-1); }
  .save { bottom: 0; }
}
</style>
