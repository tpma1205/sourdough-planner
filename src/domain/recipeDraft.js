// 編輯中的配方（草稿）。兩種輸入方式，差別在以哪一份資料為準：
//
//   mode：'grams' 以克數輸入，grams 為準，recipe 裡材料的比例和每顆麵團重是舊的。
//         'percent' 以百分比輸入，recipe 為準，grams 是舊的。用 changeMode 切換。
//   recipe：配方。名稱、失重率、魯邦種含水率等設定在兩種方式下都直接修改；
//           顆數例外，用 changeLoaves 改。編輯期間 recipe.stages 是完整的流程設定，儲存時才只留改過的部分。
//   grams ：各材料的克數，形狀和 calculateRecipe 的 ingredients 相同，直接修改。
//   gramsLoaves：grams 是幾顆的份量。輸入中的顆數可能不合理，所以另外記著。
//
// 輸入到一半時欄位可能是空的（NaN）或不合理，這時換算會弄丟其他材料的資料，
// 所以編輯期間只保留輸入的那一份，要顯示、儲存或切換時才換算。
import { formatPercent } from './format.js'
import { calculateRecipe, withIngredients } from './recipe.js'
import { stageChanges, stageProblems, stageSettings } from './stages.js'

const isPositive = (value) => value > 0 && value < Infinity
const isLoafCount = (loaves) => Number.isInteger(loaves) && loaves > 0

const ROUNDING = 1e-9 // 換算留下的浮點誤差，小於它就當作 0

// 粉配比合計，百分比。取到小數第四位，去掉浮點誤差（33.3% + 33.3% + 33.4% 要剛好是 100%）
const totalOf = (shares) => Number((shares.reduce((total, share) => total + share, 0) * 100).toFixed(4))
// 畫面上看到的粉配比，取位後的小數
const shownShare = (share) => Number(formatPercent(share)) / 100

// 看到的合計是 100%，存的卻因為取位後看不見的小數差一點時，把差額消掉，總重才對得起來。
// 只縮小看不見的部分，所以打的數字照存，畫面上的數字也都不變；存的合計本來就是 100% 時原樣複製。
function settledFlours(flours) {
  const shares = flours.map(({ share }) => share)
  if (totalOf(shares) === 100 || totalOf(shares.map(shownShare)) !== 100) return flours.map((flour) => ({ ...flour }))

  const hidden = shares.map((share) => share - shownShare(share))
  const sum = (values) => values.reduce((total, value) => total + value, 0)
  const over = sum(hidden.filter((part) => part > 0))
  const under = -sum(hidden.filter((part) => part < 0))
  const kept = (part) => part && part * Math.min(over, under) / (part > 0 ? over : under)
  return flours.map((flour, index) => ({ ...flour, share: shownShare(flour.share) + kept(hidden[index]) }))
}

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
  recipe: { ...recipe, stages: stageSettings(recipe) },
  grams: calculateRecipe(recipe).ingredients,
  gramsLoaves: recipe.loaves,
})

export const startDraft = (recipe, mode = 'grams') => draftOf(structuredClone(recipe), mode)

// 重量或百分比空著、不合理時，換算會弄丟輸入，要先改好才能切換。名稱、失重率和流程設定不參與換算，不受影響。
const notConverted = /(^|\.)name$|^lossRate$|^stages\./

export const canChangeMode = (draft) => draftProblems(draft).every(({ field }) => notConverted.test(field))

export const changeMode = (draft, mode) => (canChangeMode(draft) ? draftOf(recipeFromDraft(draft), mode) : draft)

// 比例和每顆麵團重不變，材料按顆數縮放。顆數不合理時先記下輸入，材料不動。
export function changeLoaves(draft, loaves) {
  const recipe = { ...draft.recipe, loaves }
  if (!isLoafCount(loaves)) return { ...draft, recipe }
  return { ...draft, recipe, grams: scaled(draft.grams, loaves / draft.gramsLoaves), gramsLoaves: loaves }
}

// 比例和顆數不變，材料按每顆麵團重縮放。輸入不合理，或材料的重量還空著時，材料不動。
export function changeDoughPerLoaf(draft, doughPerLoaf) {
  const recipe = { ...draft.recipe, doughPerLoaf }
  const factor = doughPerLoaf / fromGrams(draft).doughPerLoaf
  if (!isPositive(factor)) return { ...draft, recipe }
  return { ...draft, recipe, grams: scaled(draft.grams, factor) }
}

const fromGrams = ({ recipe, grams, gramsLoaves }) => withIngredients({ ...recipe, loaves: gramsLoaves }, grams)

export function recipeFromDraft(draft) {
  const recipe = { ...draft.recipe, stages: stageChanges(draft.recipe.stages) }
  if (draft.mode === 'percent') {
    // 複製材料，之後繼續編輯草稿才不會改到已經拿出去的配方
    return {
      ...recipe,
      flours: settledFlours(recipe.flours),
      levain: { ...recipe.levain },
      addIns: recipe.addIns.map((addIn) => ({ ...addIn })),
    }
  }

  const converted = fromGrams({ ...draft, recipe })
  return {
    ...converted,
    loaves: recipe.loaves,
    // 正在輸入的每顆麵團重不合理時照樣留著，讓畫面和 draftProblems 看到同一個數字
    doughPerLoaf: isPositive(recipe.doughPerLoaf) ? converted.doughPerLoaf : recipe.doughPerLoaf,
  }
}

// 配方內容的文字，用來比較有沒有改過。數字取 9 位有效數字，換算的浮點誤差不算改過。
export const recipeContent = (recipe) => JSON.stringify(recipe, (key, value) => (
  typeof value === 'number' ? Number(value.toPrecision(9)) : value
))

// 不能儲存的原因。空陣列表示可以儲存；field 指出是哪個欄位，多種粉和配料是「flours.第幾項.欄位」，
// 流程設定是「stages.階段.設定」。
export function draftProblems({ mode, recipe, grams }) {
  const problems = []
  const check = (valid, field, message) => { if (!valid) problems.push({ field, message }) }

  const checkName = (name, field, what) => check(name.trim() !== '', field, `請填寫${what}名稱`)
  const checkAmount = (value, field, what) => {
    check(Number.isFinite(value), field, `請填寫${what}`)
    check(!(value < 0), field, `${what}不能是負的`)
  }
  const checkItems = (items, list, what, key, keyName) => items.forEach((item, index) => {
    checkName(item.name, `${list}.${index}.name`, what)
    checkAmount(item[key], `${list}.${index}.${key}`, `${item.name.trim() || what}的${keyName}`)
  })
  const checkLevainHydration = () => check(
    recipe.levain.hydration >= 0 && recipe.levain.hydration < Infinity, 'levainHydration', '魯邦種含水率要在 0% 以上',
  )

  // 百分比各自合理，組合起來仍可能讓主麵團的粉或水小於 0。以克數輸入時不會發生。
  const checkMainDough = () => {
    if (![recipe.hydration, recipe.levain.ratio, recipe.levain.hydration].every((ratio) => ratio >= 0)) return
    const { mainFlour, totalFlour, ingredients } = calculateRecipe(recipe)
    check(!(mainFlour / totalFlour <= ROUNDING), 'levain', '魯邦種太多：裡面的粉已經用完總粉量，主麵團沒有粉可以加')
    check(!(ingredients.water / totalFlour < -ROUNDING), 'hydration', '總含水率太低：魯邦種裡的水比麵團所有的水還多，主麵團的水會小於 0')
  }

  checkName(recipe.name, 'name', '配方')
  check(isLoafCount(recipe.loaves), 'loaves', '顆數要是正整數')

  if (mode === 'percent') {
    checkItems(recipe.flours, 'flours', '粉', 'share', '粉配比')
    const shares = recipe.flours.map(({ share }) => share)
    const shownTotal = totalOf(shares.map(shownShare))
    // 由克數換算來的粉配比不只一位小數，所以存的或看到的合計是 100% 都算對。
    // 有粉配比空著時算不出合計，那一列已經說明原因
    check(
      totalOf(shares) === 100 || shownTotal === 100 || Number.isNaN(shownTotal),
      'flours', `粉配比合計要是 100%，目前是 ${shownTotal}%`,
    )
    checkAmount(recipe.hydration, 'hydration', '總含水率')
    checkAmount(recipe.levain.ratio, 'levain', '魯邦種的百分比')
    checkLevainHydration()
    checkAmount(recipe.salt, 'salt', '鹽的百分比')
    checkItems(recipe.addIns, 'addIns', '配料', 'ratio', '百分比')
    checkMainDough()
  } else {
    checkItems(grams.flours, 'flours', '粉', 'grams', '重量')
    check(grams.flours.some(({ grams: value }) => value !== 0), 'flours', '至少要有一種粉大於 0 g')
    checkAmount(grams.water, 'water', '水的重量')
    checkAmount(grams.levain, 'levain', '魯邦種的重量')
    checkLevainHydration()
    checkAmount(grams.salt, 'salt', '鹽的重量')
    checkItems(grams.addIns, 'addIns', '配料', 'grams', '重量')
  }

  check(isPositive(recipe.doughPerLoaf), 'doughPerLoaf', '每顆麵團重要大於 0 g')
  check(recipe.lossRate >= 0 && recipe.lossRate < 1, 'lossRate', '失重率要在 0% 以上、小於 100%')

  return [...problems, ...stageProblems(recipe.stages)]
}
