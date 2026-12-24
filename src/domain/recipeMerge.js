// 編輯途中另一台裝置改了同一份配方：這裡沒改過的項目跟著最新的內容，改過的留著。
import { recipeContent, recipeFromDraft, startDraft } from './recipeDraft.js'
import { STAGE_NAMES, stageSettings } from './stages.js'

// 配方分成幾項，每一項不是整項用這裡的，就是整項用最新的。
// 顆數、每顆麵團重和材料互相影響，一個階段的最短和最長時間也是，拆開來合併會變成誰都沒打算做的配方，
// 打好的克數也會自己改變。
// 配方增加欄位時要加在這裡，否則改了也不算有變更。
export const PART_NAMES = { name: '配方名稱', formula: '顆數和材料', lossRate: '失重率', ...STAGE_NAMES }

const formulaOf = ({ loaves, doughPerLoaf, flours, hydration, levain, salt, addIns }) => (
  { loaves, doughPerLoaf, flours, hydration, levain, salt, addIns }
)

const partsOf = (recipe) => ({
  name: recipe.name,
  formula: formulaOf(recipe),
  lossRate: recipe.lossRate,
  ...stageSettings(recipe),
})

// 兩份配方有哪幾項不同，PART_NAMES 的 key
function changedParts(before, after) {
  const [from, to] = [partsOf(before), partsOf(after)]
  return Object.keys(PART_NAMES).filter((part) => recipeContent(from[part]) !== recipeContent(to[part]))
}

// 編輯一份配方的狀態：
//   draft      草稿，見 recipeDraft.js
//   base       草稿依據的配方，和它不同的項目才算這裡改過
//   contested  這裡改過之後，另一台裝置也改了的項目
export const startEditing = (recipe) => ({ draft: startDraft(recipe), base: recipe, contested: [] })

// 這裡改過的項目
export const editedParts = ({ draft, base }) => changedParts(base, recipeFromDraft(draft))

// 兩邊都改了、儲存會換成這裡的項目。改回和最新的一樣就不算
export const clashingParts = (editing) => editedParts(editing).filter((part) => editing.contested.includes(part))

// 另一台裝置改了這份配方
export function receiveRecipe(editing, latest) {
  const { draft, base, contested } = editing
  const edited = editedParts(editing)
  const clashing = changedParts(base, latest).filter((part) => edited.includes(part))
  return { draft: followLatest(draft, edited, latest), base: latest, contested: [...contested, ...clashing] }
}

// 已經存成 recipe。存檔時繼續輸入的留在草稿裡
export const markSaved = ({ draft }, recipe) => ({ draft, base: recipe, contested: [] })

// 改過的項目（edited）留著，其他的換成最新的。輸入方式不變；輸入到一半、空著的欄位也算改過。
function followLatest(draft, edited, latest) {
  const theirs = startDraft(latest, draft.mode)
  const sourceOf = (part) => (edited.includes(part) ? draft : theirs)

  const { mode, recipe, grams, gramsLoaves } = sourceOf('formula')
  const merged = {
    ...theirs.recipe,
    ...formulaOf(recipe),
    name: sourceOf('name').recipe.name,
    lossRate: sourceOf('lossRate').recipe.lossRate,
    stages: Object.fromEntries(
      Object.keys(theirs.recipe.stages).map((stage) => [stage, sourceOf(stage).recipe.stages[stage]]),
    ),
  }
  return { mode, recipe: merged, grams, gramsLoaves }
}
