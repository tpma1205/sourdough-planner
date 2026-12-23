// 編輯中的配方（草稿）。輸入到一半時欄位可能是空的（NaN）或不合理，這時換算成比例會弄丟其他材料的資料，
// 所以編輯期間以輸入的克數為準，要顯示或儲存時才換算。
//
//   recipe：名稱、顆數、失重率、魯邦種含水率等設定，直接修改。材料的比例和每顆麵團重是舊的，不要取用。
//           顆數例外，用 changeLoaves 改。編輯期間 recipe.stages 是完整的流程設定，儲存時才只留改過的部分。
//   grams ：各材料的克數，形狀和 calculateRecipe 的 ingredients 相同，直接修改。
//   gramsLoaves：grams 是幾顆的份量。輸入中的顆數可能不合理，所以另外記著。
import { calculateRecipe, withIngredients } from './recipe.js'
import { stageChanges, stageProblems, stageSettings } from './stages.js'

const isLoafCount = (loaves) => Number.isInteger(loaves) && loaves > 0

function scaled({ flours, water, levain, salt, addIns }, factor) {
  const scaleItem = ({ name, grams }) => ({ name, grams: grams * factor })
  return {
    flours: flours.map(scaleItem),
    water: water * factor,
    levain: levain * factor,
    salt: salt * factor,
    addIns: addIns.map(scaleItem),
  }
}

export function startDraft(recipe) {
  return {
    recipe: { ...structuredClone(recipe), stages: stageSettings(recipe) },
    grams: calculateRecipe(recipe).ingredients,
    gramsLoaves: recipe.loaves,
  }
}

// 比例和每顆麵團重不變，材料按顆數縮放。顆數不合理時先記下輸入，材料不動。
export function changeLoaves(draft, loaves) {
  const recipe = { ...draft.recipe, loaves }
  if (!isLoafCount(loaves)) return { ...draft, recipe }
  return { recipe, grams: scaled(draft.grams, loaves / draft.gramsLoaves), gramsLoaves: loaves }
}

export function recipeFromDraft({ recipe, grams }) {
  return withIngredients({ ...recipe, stages: stageChanges(recipe.stages) }, grams)
}

// 不能儲存的原因。空陣列表示可以儲存；field 指出是哪個欄位，多種粉和配料是「flours.第幾項.欄位」，流程設定是「stages.階段.設定」。
export function draftProblems({ recipe, grams }) {
  const problems = []
  const check = (valid, field, message) => { if (!valid) problems.push({ field, message }) }

  const checkName = (name, field, what) => check(name.trim() !== '', field, `請填寫${what}名稱`)
  const checkGrams = (value, field, name) => {
    check(Number.isFinite(value), field, `請填寫${name}的重量`)
    check(!(value < 0), field, `${name}的重量不能是負的`)
  }
  const checkItems = (items, list, what) => items.forEach(({ name, grams: value }, index) => {
    checkName(name, `${list}.${index}.name`, what)
    checkGrams(value, `${list}.${index}.grams`, name.trim() || what)
  })

  checkName(recipe.name, 'name', '配方')
  check(isLoafCount(recipe.loaves), 'loaves', '顆數要是正整數')

  checkItems(grams.flours, 'flours', '粉')
  check(grams.flours.some(({ grams: value }) => value !== 0), 'flours', '至少要有一種粉大於 0 g')
  checkGrams(grams.water, 'water', '水')
  checkGrams(grams.levain, 'levain', '魯邦種')
  check(recipe.levain.hydration >= 0 && recipe.levain.hydration < Infinity, 'levainHydration', '魯邦種含水率要在 0% 以上')
  checkGrams(grams.salt, 'salt', '鹽')
  checkItems(grams.addIns, 'addIns', '配料')

  check(recipe.lossRate >= 0 && recipe.lossRate < 1, 'lossRate', '失重率要在 0% 以上、小於 100%')

  return [...problems, ...stageProblems(recipe.stages)]
}
