// 批次：只保存使用者做過的事，倒數與預估都由它加上「現在」算出，不保存算出來的結果。
//   recipe       開始當下的配方副本
//   targetAt     目標出爐時間；舊批次可能是 null，讀取一律用 estimateBatch() 的 targetAt
//   startedAt    開工時刻
//   completions  每個完成的時刻 at，和那個階段當時的調整量 adjustment，依序排列
//   adjustment   目前階段的調整量，完成後歸零
// 時刻和時間長度都是毫秒。目前在哪個階段由 completions 的個數決定。
import { countdownOf } from './countdown.js'
import { estimateBatch } from './estimate.js'
import { listIngredients } from './ingredients.js'
import { stagesOf } from './stages.js'

// 同時最多一個批次，已經有批次時資料文件不變
export function startBatch(document, recipeId, now) {
  if (document.batch) return document
  const recipe = document.recipes.find(({ id }) => id === recipeId)
  const batch = { recipe, targetAt: null, startedAt: now, completions: [], adjustment: 0 }
  return { ...document, batch: { ...batch, targetAt: estimateBatch(batch, now).targetAt } }
}

// 完成目前階段。冷卻完成後沒有下一個階段，資料文件不變
export function completeStage(document, now) {
  const { batch } = document
  if (batchStatus(batch) === 'finishing') return document
  const completions = [...batch.completions, { at: now, adjustment: batch.adjustment }]
  return { ...document, batch: { ...batch, completions, adjustment: 0 } }
}

// 復原上一次的完成：退回上一個階段，起算點和調整量都和完成前一樣。第一個階段沒有可以復原的，資料文件不變
export function undoStage(document) {
  const { batch } = document
  if (!batch.completions.length) return document
  const { adjustment } = batch.completions.at(-1)
  return { ...document, batch: { ...batch, completions: batch.completions.slice(0, -1), adjustment } }
}

// 中途放棄和收尾後結束都一樣：清掉批次，不留歷史
export function endBatch(document) {
  return { ...document, batch: null }
}

// running 進行中；finishing 待收尾，也就是冷卻已完成
export function batchStatus(batch) {
  return batch.completions.length < stagesOf(batch.recipe).length ? 'running' : 'finishing'
}

// 目前階段，待收尾時是 null。除了 estimateBatch() 每個階段都有的內容，還有
//   ingredient   動作需要的材料和克數，不需要時是 null
//   timing、message、remaining    倒數的狀態、文字和剩下的時間，見 countdownOf()
//   bulkElapsed  基礎發酵已經過多久，不在基礎發酵期間是 null
export function currentStage(batch, now) {
  const current = estimateBatch(batch, now).stages.find(({ status }) => status === 'current')
  if (!current) return null

  const { needs, inBulk, ...stage } = current
  return {
    ...stage,
    ingredient: listIngredients(batch.recipe).find(({ key }) => key === needs) ?? null,
    ...countdownOf(stage, now),
    bulkElapsed: inBulk ? now - batch.completions[0].at : null,
  }
}
