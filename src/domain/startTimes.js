// 倒推：由目標出爐時間算出幾點開工。
import { estimateBatch } from './estimate.js'
import { MINUTE } from './time.js'

const TARGET_STEP = 5 * MINUTE // 建議的目標出爐時間取到 5 分鐘，也至少留 5 分鐘讓人填好再排定

const MESSAGES = {
  pastSuggested: '已過建議開工時間，仍可準時出爐',
  tooLate: '已過最晚開工時間，來不及準時出爐',
}

// batch 只需要 recipe 和 targetAt，所以排定前和待開工時都能用。
//   earliestAt / latestAt         可接受的最早與最晚開工時間，冷藏發酵用到最長與最短時間
//   suggestedAt                   建議的開工時間，冷藏發酵用中間值，和現在開始一樣
//   untilSuggested / untilLatest  離建議和最晚開工時間還有多久，過了是負數
//   status                        tooEarly 還沒到最早；onTime 還沒過建議時間；pastSuggested 已過建議、未過最晚；tooLate 已過最晚
//   message                       要提醒的文字，不必提醒時是空的
//   bakedAt                       現在開工的預估出爐時間，tooEarly 時比目標早，tooLate 時就是最快幾點能出爐
//   targetAt                      目標出爐時間
//   soonestTarget                 來不及時建議改成的目標出爐時間，照著填幾分鐘內都還來得及
export function startTimes(batch, now) {
  const { bakedAt, targetAt } = estimateBatch(batch, now)
  // 目標無限早或無限晚時，冷藏發酵就會用到最短或最長時間；null 是中間值
  const totalFor = (coldProofTarget) => estimateBatch({ recipe: batch.recipe, targetAt: coldProofTarget }, 0).bakedAt
  const suggestedAt = targetAt - totalFor(null)
  const shortest = totalFor(-Infinity)
  const latestAt = targetAt - shortest
  const earliestAt = targetAt - totalFor(Infinity)
  const status = statusAt(now, { earliestAt, suggestedAt, latestAt })
  return {
    earliestAt,
    suggestedAt,
    latestAt,
    untilSuggested: suggestedAt - now,
    untilLatest: latestAt - now,
    status,
    message: MESSAGES[status] ?? '',
    bakedAt,
    targetAt,
    soonestTarget: Math.ceil((now + shortest + TARGET_STEP) / TARGET_STEP) * TARGET_STEP,
  }
}

function statusAt(now, { earliestAt, suggestedAt, latestAt }) {
  if (now < earliestAt) return 'tooEarly'
  if (now <= suggestedAt) return 'onTime'
  return now <= latestAt ? 'pastSuggested' : 'tooLate'
}

// 還沒指定時預設的目標出爐時間：現在依建議開工，出爐後的第一個整點
export function defaultTarget(recipe, now) {
  const { bakedAt } = estimateBatch({ recipe }, now)
  const hour = new Date(bakedAt).setMinutes(0, 0, 0)
  return hour < bakedAt ? hour + 60 * MINUTE : hour
}
