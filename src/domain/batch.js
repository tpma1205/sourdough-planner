// 批次：只保存使用者做過的事，倒數與預估都由它加上「現在」算出，不保存算出來的結果。
//   recipe       開始當下的配方副本
//   targetAt     目標出爐時間；null 表示還沒有
//   startedAt    開工時刻
//   completions  每個完成的時刻 at，和那個階段當時的調整量 adjustment，依序排列
//   adjustment   目前階段的調整量，完成後歸零
// 時刻和時間長度都是毫秒。目前在哪個階段由 completions 的個數決定。
import { listIngredients } from './ingredients.js'
import { stagesOf } from './stages.js'

const MINUTE = 60_000

// 同時最多一個批次，已經有批次時資料文件不變
export function startBatch(document, recipeId, now) {
  if (document.batch) return document
  const recipe = document.recipes.find(({ id }) => id === recipeId)
  return { ...document, batch: { recipe, targetAt: null, startedAt: now, completions: [], adjustment: 0 } }
}

// 完成目前階段。冷卻完成後沒有下一個階段，資料文件不變
export function completeStage(document, now) {
  const { batch } = document
  if (batchStatus(batch) === 'finishing') return document
  const completions = [...batch.completions, { at: now, adjustment: batch.adjustment }]
  return { ...document, batch: { ...batch, completions, adjustment: 0 } }
}

// 中途放棄和收尾後結束都一樣：清掉批次，不留歷史
export function endBatch(document) {
  return { ...document, batch: null }
}

// running 進行中；finishing 待收尾，也就是冷卻已完成
export function batchStatus(batch) {
  return batch.completions.length < stagesOf(batch.recipe).length ? 'running' : 'finishing'
}

// 目前階段，待收尾時是 null。
//   ingredient     動作需要的材料和克數，不需要時是 null
//   minAt / maxAt  最短與最長時間到的時刻，固定時間的階段兩者相同，沒有最長時間時 maxAt 是 null
//   remaining      離 minAt 還有多久，過了是負數
//   bulkElapsed    基礎發酵已經過多久，不在基礎發酵期間是 null
export function currentStage(batch, now) {
  if (batchStatus(batch) === 'finishing') return null

  const { needs, inBulk, minMinutes, maxMinutes, ...stage } = stagesOf(batch.recipe)[batch.completions.length]
  const levainAddedAt = batch.completions[0]?.at
  const startedAt = stage.key === 'bulk' ? levainAddedAt : batch.completions.at(-1)?.at ?? batch.startedAt
  const after = (minutes) => startedAt + minutes * MINUTE + batch.adjustment
  const minAt = after(minMinutes)

  return {
    ...stage,
    ingredient: listIngredients(batch.recipe).find(({ key }) => key === needs) ?? null,
    startedAt,
    minAt,
    maxAt: maxMinutes === null ? null : after(maxMinutes),
    remaining: minAt - now,
    bulkElapsed: inBulk ? now - levainAddedAt : null,
  }
}
