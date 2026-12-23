// 倒推：由目標出爐時間算出幾點開工。
import { estimateBatch } from './estimate.js'

// 只看 recipe 和 targetAt，所以排定前和待開工時都能用。
//   earliestAt / latestAt  可接受的最早與最晚開工時間，冷藏發酵用到最長與最短時間
//   suggestedAt            建議的開工時間，冷藏發酵用中間值，和現在開始一樣
//   status                 onTime 還沒過建議時間；pastSuggested 已過建議、未過最晚；tooLate 已過最晚
//   bakedAt                現在開工的預估出爐時間，tooLate 時就是最快幾點能出爐
export function startTimes({ recipe, targetAt }, now) {
  // 目標無限早或無限晚時，冷藏發酵就會用到最短或最長時間；null 是中間值
  const startFor = (coldProofTarget) => targetAt - estimateBatch({ recipe, targetAt: coldProofTarget }, 0).bakedAt
  const suggestedAt = startFor(null)
  const latestAt = startFor(-Infinity)
  return {
    earliestAt: startFor(Infinity),
    suggestedAt,
    latestAt,
    status: now <= suggestedAt ? 'onTime' : now <= latestAt ? 'pastSuggested' : 'tooLate',
    bakedAt: estimateBatch({ recipe, targetAt }, now).bakedAt,
  }
}
