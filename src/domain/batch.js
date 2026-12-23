// 批次：只保存使用者做過的事，倒數與預估都由它加上「現在」算出，不保存算出來的結果。
//   recipe       開始當下的配方副本，流程設定是完整的，之後改了預設值也不影響；待開工時跟著配方更新，見 saveRecipe()
//   targetAt     目標出爐時間；舊批次可能是 null，讀取一律用 estimateBatch() 的 targetAt
//   startedAt    開工時刻，待開工時是 null
//   completions  每個完成的時刻 at，和那個階段當時的調整量 adjustment，依序排列
//   adjustment   目前階段的調整量 { min, max }，完成後歸零
// 時刻和時間長度都是毫秒。目前在哪個階段由 completions 的個數決定。
import { countdownOf } from './countdown.js'
import { NO_ADJUSTMENT, estimateBatch } from './estimate.js'
import { formatDuration } from './format.js'
import { listIngredients } from './ingredients.js'
import { stagesOf, withStageSettings } from './stages.js'
import { startTimes } from './startTimes.js'

const copyForBatch = ({ recipes }, recipeId) => withStageSettings(recipes.find(({ id }) => id === recipeId))

// 同時最多一個批次，已經有批次時資料文件不變
export function startBatch(document, recipeId, now) {
  if (document.batch) return document
  const recipe = copyForBatch(document, recipeId)
  const batch = { recipe, targetAt: null, startedAt: now, completions: [], adjustment: NO_ADJUSTMENT }
  return { ...document, batch: { ...batch, targetAt: estimateBatch(batch, now).targetAt } }
}

// 指定目標出爐時間，排定後待開工。已過最晚開工時間就不能排定，資料文件不變
export function scheduleBatch(document, recipeId, targetAt, now) {
  if (document.batch) return document
  const recipe = copyForBatch(document, recipeId)
  if (startTimes({ recipe, targetAt }, now).status === 'tooLate') return document
  return { ...document, batch: { recipe, targetAt, startedAt: null, completions: [], adjustment: NO_ADJUSTMENT } }
}

// 待開工的批次在按下開始的那一刻開工，目標出爐時間不變。已經開工就不變
export function startScheduledBatch(document, now) {
  if (batchStatus(document.batch) !== 'waiting') return document
  return { ...document, batch: { ...document.batch, startedAt: now } }
}

// 完成目前階段。待開工和待收尾時沒有目前階段，資料文件不變
export function completeStage(document, now) {
  const { batch } = document
  if (batchStatus(batch) !== 'running') return document
  const completions = [...batch.completions, { at: now, adjustment: batch.adjustment }]
  return { ...document, batch: { ...batch, completions, adjustment: NO_ADJUSTMENT } }
}

// 復原上一次的完成：退回上一個階段，起算點和調整量都和完成前一樣。第一個階段沒有可以復原的，資料文件不變
export function undoStage(document) {
  const { batch } = document
  if (!batch.completions.length) return document
  const { adjustment } = batch.completions.at(-1)
  return { ...document, batch: { ...batch, completions: batch.completions.slice(0, -1), adjustment } }
}

const ASK_AFTER = 5 * 60_000

// 復原會弄丟上一次完成的時刻，之後再按完成就從新的時刻算起。剛按錯時沒有差別；
// 目前階段已經過 5 分鐘以上才需要先問，這時回傳要說明的內容，不必問時是 null
export function undoWarning(batch, now) {
  const stage = currentStage(batch, now)
  const elapsed = now - batch.completions.at(-1)?.at
  if (!stage || !(elapsed >= ASK_AFTER)) return null
  return `${stage.name}已經過 ${formatDuration(elapsed)}。復原後再按一次完成，會從按下的那一刻算起。`
}

// 取消排定、中途放棄和收尾後結束都一樣：清掉批次，不留歷史
export function endBatch(document) {
  return { ...document, batch: null }
}

// waiting 待開工；running 進行中；finishing 待收尾，也就是冷卻已完成
export function batchStatus(batch) {
  if (batch.startedAt === null) return 'waiting'
  return batch.completions.length < stagesOf(batch.recipe).length ? 'running' : 'finishing'
}

// 目前階段，待開工和待收尾時是 null。除了 estimateBatch() 每個階段都有的內容，還有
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
    bulkElapsed: inBulk ? Math.max(0, now - batch.completions[0].at) : null, // 另一台裝置的時鐘可能比較快
  }
}
