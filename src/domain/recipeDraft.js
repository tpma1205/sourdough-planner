// 編輯中的配方（草稿）。兩種輸入方式，差別在以哪一份資料為準：
//
//   mode：'grams' 以克數輸入，grams 為準，recipe 裡材料的比例和每顆麵團重是舊的。
//         'percent' 以百分比輸入，recipe 為準，grams 是舊的。用 changeMode 切換。
//   recipe：配方，形狀和儲存的相同。名稱、失重率、魯邦種含水率等設定在兩種方式下都直接修改；
//           顆數例外，用 changeLoaves 改。
//   grams ：各材料的克數，形狀和 calculateRecipe 的 ingredients 相同，直接修改。
//   gramsLoaves：grams 是幾顆的份量。輸入中的顆數可能不合理，所以另外記著。
//
// 輸入到一半時欄位可能是空的（NaN）或不合理，這時換算會弄丟其他材料的資料，
// 所以編輯期間只保留輸入的那一份，要顯示、儲存或切換時才換算。
import { calculateRecipe, withIngredients } from './recipe.js'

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

const draftOf = (recipe, mode) => ({
  mode,
  recipe,
  grams: calculateRecipe(recipe).ingredients,
  gramsLoaves: recipe.loaves,
})

export const startDraft = (recipe) => draftOf(structuredClone(recipe), 'grams')

export const changeMode = (draft, mode) => draftOf(recipeFromDraft(draft), mode)

// 比例和每顆麵團重不變，材料按顆數縮放。顆數不合理時先記下輸入，材料不動。
export function changeLoaves(draft, loaves) {
  const recipe = { ...draft.recipe, loaves }
  if (!isLoafCount(loaves)) return { ...draft, recipe }
  return { ...draft, recipe, grams: scaled(draft.grams, loaves / draft.gramsLoaves), gramsLoaves: loaves }
}

export function recipeFromDraft({ mode, recipe, grams }) {
  if (mode === 'percent') return recipe
  return withIngredients(recipe, grams)
}

// 不能儲存的原因。空陣列表示可以儲存；field 指出是哪個欄位，多種粉和配料是「flours.第幾項.欄位」。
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

  return problems
}
