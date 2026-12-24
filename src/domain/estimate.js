// 預估：由批次加上「現在」排出整張時間表，後面的時刻依實際進度重算，不保存結果。
import { stagesOf } from './stages.js'
import { MINUTE } from './time.js'

// 調整量：最短和最長時間各往後移多久，提前是負的。見 countdown.js 的 adjustStage()
export const NO_ADJUSTMENT = { min: 0, max: 0 }

// 排程的唯一入口。batch 的形狀見 batch.js；還沒開工（startedAt 是 null 或沒有）時以 now 開工估算，
// 這時只需要 recipe，想維持指定的出爐時間就加上 targetAt。
//   bakedAt   預估出爐時間，出爐後是實際時刻
//   isBaked   已經出爐，也就是開蓋烤已完成
//   targetAt  目標出爐時間；批次沒有存時，是開工那一刻按下現在開始的目標
//   stages    每個階段，除了階段本身的名稱、動作等，還有
//     status         done 已完成；current 目前階段；upcoming 未到
//     startedAt      起算點
//     at             動作做完的時刻，已完成的是實際時刻，其餘是預估
//     minAt / maxAt  最短與最長時間到的時刻，固定時間的階段兩者相同，沒有最長時間時 maxAt 是 null
//     hasRange       有沒有時間範圍，也就是最短和最長時間不同
export function estimateBatch(batch, now) {
  const targetAt = batch.targetAt ?? bakedAtOf(timetable({ recipe: batch.recipe }, batch.startedAt ?? now))
  const stages = timetable({ ...batch, targetAt }, now)
  return { stages, bakedAt: bakedAtOf(stages), isBaked: lastBake(stages).status === 'done', targetAt }
}

const lastBake = (stages) => stages.find(({ key }) => key === 'openBake')
const bakedAtOf = (stages) => lastBake(stages).at

function timetable({ recipe, targetAt = null, startedAt = null, completions = [], adjustment = NO_ADJUSTMENT }, now) {
  const flow = stagesOf(recipe)
  const currentIndex = startedAt === null ? -1 : completions.length
  const rows = []

  for (const [index, { minMinutes, maxMinutes, ...stage }] of flow.entries()) {
    const completion = completions[index]
    const previousAt = rows.at(-1)?.at ?? startedAt ?? now
    const stageStartedAt = stage.key === 'bulk' ? rows[0].at : previousAt // 收尾從加魯邦種的完成起算
    const { min, max } = completion?.adjustment ?? (index === currentIndex ? adjustment : NO_ADJUSTMENT)
    const minAt = stageStartedAt + minMinutes * MINUTE + min
    const maxAt = maxMinutes === null ? null : stageStartedAt + maxMinutes * MINUTE + max

    // 冷藏發酵吸收落差，盡量準時達到目標；其他階段用時間範圍的中間值
    const planned = stage.key === 'coldProof' && targetAt !== null
      ? Math.min(Math.max(targetAt - bakingTime(flow), minAt), maxAt)
      : (minAt + (maxAt ?? minAt)) / 2

    rows.push({
      ...stage,
      status: completion ? 'done' : index === currentIndex ? 'current' : 'upcoming',
      startedAt: stageStartedAt,
      // 還沒完成的不會早於現在，也不會早於上一個完成
      at: completion?.at ?? Math.max(planned, previousAt, now),
      minAt,
      maxAt,
      hasRange: maxMinutes !== null && minMinutes !== maxMinutes,
    })
  }
  return rows
}

// 從入爐到出爐
const bakingTime = (flow) => flow
  .filter(({ key }) => key === 'coveredBake' || key === 'openBake')
  .reduce((total, { minMinutes }) => total + minMinutes * MINUTE, 0)
