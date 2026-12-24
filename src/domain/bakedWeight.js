// 收尾時填的每顆實際重量，用來更新配方的失重率。
// 一律和批次的配方副本比較，因為原配方在批次開始後可能改過。
import { endBatch } from './batch.js'
import { formatGrams } from './format.js'

// 批次的原配方，已刪除時是 null
export function originalRecipe({ recipes, batch }) {
  return recipes.find(({ id }) => id === batch.recipe.id) ?? null
}

// 每顆實際重量不能用的原因，可以用時是 null。沒填數字時傳入 NaN。
// 以整數克比較，和畫面上的每顆麵團重一致
export function bakedWeightProblem({ recipe: { doughPerLoaf } }, bakedPerLoaf) {
  if (Number.isNaN(bakedPerLoaf)) return '每顆實際重量要填數字'
  if (bakedPerLoaf <= 0) return '每顆實際重量要大於 0 g'
  if (Math.round(bakedPerLoaf) > Math.round(doughPerLoaf)) {
    return `每顆實際重量不能超過每顆麵團重 ${formatGrams(doughPerLoaf)} g`
  }
  return null
}

// 結束待收尾的批次。更新失重率和清掉批次是同一次修改，不會只完成一半。
// bakedPerLoaf 要先通過 bakedWeightProblem；null 表示略過，配方不變
export function finishBatch(document, bakedPerLoaf) {
  if (bakedPerLoaf === null) return endBatch(document)

  const { recipe } = document.batch
  const lossRate = Math.max(0, 1 - bakedPerLoaf / recipe.doughPerLoaf) // 取整數比較時可能多出不到 1 g
  const recipes = document.recipes.map((current) => (current.id === recipe.id ? { ...current, lossRate } : current))
  return endBatch({ ...document, recipes })
}
