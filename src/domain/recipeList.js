// 配方清單：新增、儲存、複製、刪除。都是「資料文件 → 新的資料文件」，直接交給 update 使用。
import { sampleRecipe } from './recipe.js'

// 新配方從範例配方的份量開始，一打開就算得出含水率和重量。
export function newRecipe(id) {
  return { ...sampleRecipe(), id, name: '新配方' }
}

// 批次用的是按下開始當下的配方，所以待開工（startedAt 是 null）的批次跟著更新，開工後就不變。
export function saveRecipe(document, recipe) {
  const exists = document.recipes.some(({ id }) => id === recipe.id)
  const recipes = exists
    ? document.recipes.map((current) => (current.id === recipe.id ? recipe : current))
    : [...document.recipes, recipe]
  const { batch } = document
  const follows = batch?.startedAt === null && batch.recipe.id === recipe.id
  return { ...document, recipes, batch: follows ? { ...batch, recipe } : batch }
}

export function copyRecipe(document, id, copyId) {
  const recipes = document.recipes.flatMap((recipe) => (
    recipe.id === id ? [recipe, { ...recipe, id: copyId, name: `${recipe.name}（複本）` }] : [recipe]
  ))
  return { ...document, recipes }
}

export function removeRecipe(document, id) {
  return { ...document, recipes: document.recipes.filter((recipe) => recipe.id !== id) }
}
