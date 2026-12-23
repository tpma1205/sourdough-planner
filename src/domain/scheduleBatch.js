// 指定目標出爐時間：排定後待開工，按下開始才開工。
import { batchStatus, newBatch } from './batch.js'
import { startTimes } from './startTimes.js'

// 已過最晚開工時間就不能排定，或已經有批次時，資料文件不變
export function scheduleBatch(document, recipeId, targetAt, now) {
  if (document.batch) return document
  const batch = { ...newBatch(document, recipeId), targetAt }
  return startTimes(batch, now).status === 'tooLate' ? document : { ...document, batch }
}

// 待開工的批次在按下開始的那一刻開工，目標出爐時間不變。已經開工就不變
export function startScheduledBatch(document, now) {
  if (batchStatus(document.batch) !== 'scheduled') return document
  return { ...document, batch: { ...document.batch, startedAt: now } }
}
