import { expect, test } from 'vitest'
import { completeStage, currentStage, initialDocument, sampleRecipe, startBatch } from './index.js'

const SECOND = 1000
const MINUTE = 60 * SECOND

// '12:25' → 開工當天的時刻；第二個參數是過了幾天
const at = (clock, days = 0) => {
  const [hours, minutes] = clock.split(':').map(Number)
  return Date.UTC(2026, 0, 5 + days, hours, minutes)
}

// 用範例配方 12:25 開工，再依序在這些時刻按完成；stages 是改過的流程設定
const completedAt = (times, stages = {}) => times.reduce(
  completeStage,
  startBatch({ ...initialDocument(), recipes: [{ ...sampleRecipe(), stages }] }, 'sample', at('12:25')),
)

const timingAt = ({ batch }, now) => {
  const { timing, message } = currentStage(batch, now)
  return [timing, message]
}

test('固定時間的階段：等待中，時間到是該結束，滿 1 分鐘起是已超過', () => {
  const autolyse = completedAt([]) // 12:25–13:25

  expect(timingAt(autolyse, at('12:25'))).toEqual(['waiting', '等待中'])
  expect(timingAt(autolyse, at('13:25') - 1)).toEqual(['waiting', '等待中'])
  expect(timingAt(autolyse, at('13:25'))).toEqual(['due', '該結束了'])
  expect(timingAt(autolyse, at('13:26') - 1)).toEqual(['due', '該結束了'])
  expect(timingAt(autolyse, at('13:26'))).toEqual(['overdue', '該結束了，已超過'])
})

const remainingAt = ({ batch }, now) => currentStage(batch, now).remaining

// 照計畫做到最後一次折疊，下一個是基礎發酵收尾 17:25–18:25
const FOLDED = [at('13:25'), at('13:55'), at('14:25'), at('14:55'), at('15:25'), at('15:55')]

test('有時間範圍的階段：先倒數到最短時間，可以檢查後倒數到最長時間，再來是該結束和已超過', () => {
  const bulk = completedAt(FOLDED)

  expect(timingAt(bulk, at('17:25') - 1)).toEqual(['waiting', '等待中'])
  expect(remainingAt(bulk, at('17:20'))).toBe(5 * MINUTE)

  expect(timingAt(bulk, at('17:25'))).toEqual(['check', '可以檢查了'])
  expect(remainingAt(bulk, at('17:25'))).toBe(60 * MINUTE)
  expect(timingAt(bulk, at('18:25') - 1)).toEqual(['check', '可以檢查了'])
  expect(remainingAt(bulk, at('18:20'))).toBe(5 * MINUTE)

  expect(timingAt(bulk, at('18:25'))).toEqual(['due', '該結束了'])
  expect(timingAt(bulk, at('18:26') - 1)).toEqual(['due', '該結束了'])
  expect(timingAt(bulk, at('18:26'))).toEqual(['overdue', '該結束了，已超過'])
  expect(remainingAt(bulk, at('18:37'))).toBe(-12 * MINUTE)
})

test('冷卻只有最短時間：滿 60 分是可以切了，放再久也不算超時', () => {
  const cooling = completedAt([ // 隔天 09:00 出爐
    ...FOLDED, at('17:55'), at('18:20'), at('08:20', 1), at('08:40', 1), at('09:00', 1),
  ])

  expect(timingAt(cooling, at('10:00', 1) - 1)).toEqual(['waiting', '等待中'])
  expect(remainingAt(cooling, at('09:45', 1))).toBe(15 * MINUTE)
  expect(timingAt(cooling, at('10:00', 1))).toEqual(['ready', '可以切了'])
  expect(timingAt(cooling, at('10:01', 1))).toEqual(['ready', '可以切了'])
  expect(timingAt(cooling, at('23:00', 1))).toEqual(['ready', '可以切了'])
})
