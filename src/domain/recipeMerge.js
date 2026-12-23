// 編輯途中另一台裝置改了同一份配方：這裡沒改過的項目跟著最新的內容，改過的留著。
import { changeLoaves, recipeContent, recipeFromDraft, startDraft } from './recipeDraft.js'
import { STAGE_NAMES, stageSettings } from './stages.js'

// 配方分成幾項，每一項不是整項用這裡的，就是整項用最新的。
// 材料的比例和每顆麵團重互相影響，一個階段的最短和最長時間也是，拆開來合併會變成誰都沒打算做的配方。
// 配方增加欄位時要加在這裡，否則改了也不算有變更。
export const PART_NAMES = { name: '配方名稱', loaves: '顆數', formula: '材料', lossRate: '失重率', ...STAGE_NAMES }

const formulaOf = ({ flours, hydration, levain, salt, addIns, doughPerLoaf }) => (
  { flours, hydration, levain, salt, addIns, doughPerLoaf }
)

const partsOf = (recipe) => ({
  name: recipe.name,
  loaves: recipe.loaves,
  formula: formulaOf(recipe),
  lossRate: recipe.lossRate,
  ...stageSettings(recipe),
})

// 兩份配方有哪幾項不同，PART_NAMES 的 key
export function changedParts(before, after) {
  const [from, to] = [partsOf(before), partsOf(after)]
  return Object.keys(PART_NAMES).filter((part) => recipeContent(from[part]) !== recipeContent(to[part]))
}

// 讓草稿跟上最新的配方。base 是草稿原本依據的配方，和它不同的項目才算這裡改過。
// 輸入方式不變；輸入到一半、空著的欄位也算改過，照樣留著。
export function followLatest(draft, base, latest) {
  const edited = changedParts(base, recipeFromDraft(draft))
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
  return changeLoaves({ mode, recipe: merged, grams, gramsLoaves }, sourceOf('loaves').recipe.loaves)
}
