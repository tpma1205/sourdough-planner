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
