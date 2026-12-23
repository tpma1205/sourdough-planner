import { expect, test } from 'vitest'
import { defaultTarget, sampleRecipe, startTimes } from './index.js'

// '12:25' → 出爐前一天的時刻；第二個參數是過了幾天
const at = (clock, days = 0) => {
  const [hours, minutes] = clock.split(':').map(Number)
  return Date.UTC(2026, 0, 5 + days, hours, minutes)
}

const recipeWith = (stages) => ({ ...sampleRecipe(), stages })

test('目標隔天 09:00 出爐：建議 12:25 開工，最早 10:25，最晚 14:25', () => {
  expect(startTimes({ recipe: sampleRecipe(), targetAt: at('09:00', 1) }, at('08:00'))).toMatchObject({
    earliestAt: at('10:25'), suggestedAt: at('12:25'), latestAt: at('14:25'),
  })
})

test('改過的流程設定：用配方自己的時間和冷藏範圍倒推', () => {
  // 開工到冷藏 4 小時 55 分，冷藏 8–10 小時，加蓋烤和開蓋烤共 40 分
  const recipe = recipeWith({
    autolyse: { minutes: 45 },
    foldRest: { minutes: 20, count: 2 },
    bulk: { minMinutes: 180, maxMinutes: 240 },
    benchRest: { minMinutes: 30, maxMinutes: 50 },
    coldProof: { minMinutes: 480, maxMinutes: 600 },
    coveredBake: { minutes: 25 },
    openBake: { minutes: 15 },
  })

  expect(startTimes({ recipe, targetAt: at('10:35', 1) }, at('18:00'))).toMatchObject({
    earliestAt: at('19:00'), suggestedAt: at('20:00'), latestAt: at('21:00'),
  })
})

test('折疊排得比基礎發酵還久時，倒推的開工時間跟著提早', () => {
  // 9 次折疊讓預整型晚 30 分，見預估的同名測試
  const recipe = recipeWith({ foldRest: { count: 9 } })

  expect(startTimes({ recipe, targetAt: at('09:00', 1) }, at('08:00'))).toMatchObject({
    earliestAt: at('09:55'), suggestedAt: at('11:55'), latestAt: at('13:55'),
  })
})

test('冷藏時間固定時，最早、建議和最晚是同一個時刻', () => {
  const recipe = recipeWith({ coldProof: { minMinutes: 720, maxMinutes: 720 } })

  expect(startTimes({ recipe, targetAt: at('09:00', 1) }, at('08:00'))).toMatchObject({
    earliestAt: at('14:25'), suggestedAt: at('14:25'), latestAt: at('14:25'),
  })
})

test('已過建議時間但未過最晚時間：標明已過，仍能準時出爐', () => {
  const statusAt = (now) => startTimes({ recipe: sampleRecipe(), targetAt: at('09:00', 1) }, now)

  expect(statusAt(at('12:25'))).toMatchObject({ status: 'onTime', bakedAt: at('09:00', 1) })
  expect(statusAt(at('12:26'))).toMatchObject({ status: 'pastSuggested', bakedAt: at('09:00', 1) })
  expect(statusAt(at('14:25'))).toMatchObject({ status: 'pastSuggested', bakedAt: at('09:00', 1) })
})

test('已過最晚開工時間：現在開工最快 18 小時 35 分後出爐', () => {
  const recipe = sampleRecipe()

  expect(startTimes({ recipe, targetAt: at('09:00', 1) }, at('14:26'))).toMatchObject({
    status: 'tooLate', bakedAt: at('09:01', 1), latestAt: at('14:25'),
  })
  expect(startTimes({ recipe, targetAt: at('09:00', 1) }, at('20:00'))).toMatchObject({
    status: 'tooLate', bakedAt: at('14:35', 1),
  })
  // 目標已經過去也一樣
  expect(startTimes({ recipe, targetAt: at('09:00') }, at('20:00'))).toMatchObject({
    status: 'tooLate', bakedAt: at('14:35', 1),
  })
})

test('已過最晚開工時間：改過流程設定時，最快幾點照配方的最短冷藏時間算', () => {
  // 自解 45 分，冷藏最短 8 小時：最快 14 小時 20 分後
  const recipe = recipeWith({ autolyse: { minutes: 45 }, coldProof: { minMinutes: 480, maxMinutes: 600 } })

  expect(startTimes({ recipe, targetAt: at('09:00', 1) }, at('18:40'))).toMatchObject({
    status: 'pastSuggested', latestAt: at('18:40'), bakedAt: at('09:00', 1),
  })
  expect(startTimes({ recipe, targetAt: at('09:00', 1) }, at('19:00'))).toMatchObject({
    status: 'tooLate', bakedAt: at('09:20', 1),
  })
})

test('來不及時建議的目標出爐時間：最快 18 小時 35 分後，取到 5 分鐘，至少留 5 分鐘可以排定', () => {
  const soonest = (now) => startTimes({ recipe: sampleRecipe(), targetAt: at('09:00', 1) }, now).soonestTarget

  expect(soonest(at('20:00'))).toBe(at('14:40', 1))
  expect(soonest(at('20:00') + 1)).toBe(at('14:45', 1))
  expect(soonest(at('20:04'))).toBe(at('14:45', 1))
})

test('照著建議的目標出爐時間填，看過之後五分鐘內都還排得定', () => {
  const recipe = sampleRecipe()
  for (let seen = at('20:00'); seen < at('20:10'); seen += 7_000) {
    const { soonestTarget } = startTimes({ recipe, targetAt: at('09:00', 1) }, seen)
    expect(startTimes({ recipe, targetAt: soonestTarget }, seen + 5 * 60_000).status).toBe('pastSuggested')
  }
})

test('比最早開工時間還早就開工：冷藏最長也等不到目標，會提早出爐', () => {
  const recipe = sampleRecipe()

  expect(startTimes({ recipe, targetAt: at('09:00', 1) }, at('10:25')).bakedAt).toBe(at('09:00', 1))
  expect(startTimes({ recipe, targetAt: at('09:00', 1) }, at('10:00'))).toMatchObject({
    status: 'onTime', bakedAt: at('08:35', 1),
  })
})

test('預設的目標出爐時間：照建議開工還來得及的第一個整點', () => {
  // 整點以裝置時區為準，所以用裝置時區建立
  const local = (day, hours, minutes, seconds = 0) => new Date(2026, 0, day, hours, minutes, seconds).getTime()

  expect(defaultTarget(sampleRecipe(), local(5, 12, 25))).toBe(local(6, 9, 0))
  expect(defaultTarget(sampleRecipe(), local(5, 12, 25, 1))).toBe(local(6, 10, 0))
  expect(defaultTarget(sampleRecipe(), local(5, 2, 40))).toBe(local(6, 0, 0))
  // 冷藏 8–10 小時，總共 15 小時 35 分
  const quick = recipeWith({ coldProof: { minMinutes: 480, maxMinutes: 600 } })
  expect(defaultTarget(quick, local(5, 12, 25))).toBe(local(6, 4, 0))
})
