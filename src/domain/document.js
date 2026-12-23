// 資料文件：所有配方加上目前批次，整份一起讀寫。
// version 由寫入方遞增；0 表示還沒存過。batch 是 null 時沒有批次。
import { sampleRecipe } from './recipe.js'

export function initialDocument() {
  return { version: 0, recipes: [sampleRecipe()], batch: null }
}

// 寫入規則：proposed 要帶著讀到的版本號，和 current 不符就拒絕，並回傳最新資料。
// current 是 null 表示目前沒有任何資料。
export function commitDocument(current, proposed) {
  if (current && current.version !== proposed.version) return { saved: false, document: current }
  return { saved: true, document: { ...proposed, version: proposed.version + 1 } }
}

// 收到資料文件後要顯示哪一份。回應不一定照順序回來：儲存前送出的讀取可能比儲存晚到，帶著舊資料的不採用。
// 版本號沒變時也留著原本的那一份，畫面就不必重新整理
export const newerDocument = (shown, received) => (shown && received.version <= shown.version ? shown : received)

const same = (one, other) => JSON.stringify(one) === JSON.stringify(other)

// current 換成 next 會失去的配方和批次，沒有時是 null。沒改過的範例配方不算。
export function lostByReplacing(current, next) {
  const kept = [sampleRecipe(), ...next.recipes]
  const recipes = current.recipes.filter((recipe) => !kept.some((other) => same(recipe, other)))
  const batch = same(current.batch, next.batch) ? null : current.batch
  return recipes.length || batch ? { recipes, batch } : null
}
