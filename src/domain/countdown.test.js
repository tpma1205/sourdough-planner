import { expect, test } from 'vitest'
import {
  MINUTE, adjustStage, completeStage, currentStage, estimateBatch, initialDocument, sampleRecipe, startBatch, undoStage,
} from './index.js'
import { at } from './testing.js'

const SECOND = 1000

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
  expect(timingAt(autolyse, at('13:26'))).toEqual(['overdue', '該結束了，已超過這麼久'])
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
  expect(timingAt(bulk, at('18:26'))).toEqual(['overdue', '該結束了，已超過這麼久'])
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

test('倒數說明正在數時間範圍的哪一端；固定時間和時間到了都不必說明', () => {
  const countsToAt = ({ batch }, now) => currentStage(batch, now).countsTo

  const bulk = completedAt(FOLDED)
  expect(countsToAt(bulk, at('17:00'))).toBe('最短時間')
  expect(countsToAt(bulk, at('17:30'))).toBe('最長時間')
  expect(countsToAt(bulk, at('18:25'))).toBe('')

  const autolyse = completedAt([])
  expect(countsToAt(autolyse, at('12:30'))).toBe('')
  expect(countsToAt(autolyse, at('13:25'))).toBe('')

  const cooling = completedAt([
    ...FOLDED, at('17:55'), at('18:20'), at('08:20', 1), at('08:40', 1), at('09:00', 1),
  ])
  expect(countsToAt(cooling, at('09:30', 1))).toBe('最短時間')
  expect(countsToAt(cooling, at('10:00', 1))).toBe('')
})

const rangeAt = ({ batch }, now) => {
  const { minAt, maxAt } = currentStage(batch, now)
  return [minAt, maxAt]
}

test('等待中加 5 分鐘：正在倒數的時間點往後，時間範圍整段平移，可以連續加', () => {
  const autolyse = adjustStage(completedAt([]), 5, at('12:45'))
  expect(remainingAt(autolyse, at('12:45'))).toBe(45 * MINUTE)
  expect(remainingAt(adjustStage(autolyse, 5, at('12:46')), at('12:46'))).toBe(49 * MINUTE)

  const bulk = adjustStage(completedAt(FOLDED), 5, at('17:00'))
  expect(rangeAt(bulk, at('17:00'))).toEqual([at('17:30'), at('18:30')])
})

test('可以檢查了之後加 5 分鐘：只有最長時間往後，不會退回等待中', () => {
  const benchRest = completedAt([...FOLDED, at('17:55')]) // 18:15–18:25

  const later = adjustStage(benchRest, 5, at('18:17'))
  expect(rangeAt(later, at('18:17'))).toEqual([at('18:15'), at('18:30')])
  expect(timingAt(later, at('18:17'))[0]).toBe('check')
  expect(remainingAt(later, at('18:17'))).toBe(13 * MINUTE)

  const again = adjustStage(later, 5, at('18:18'))
  expect(rangeAt(again, at('18:18'))).toEqual([at('18:15'), at('18:35')])
})

test('時間已經到了再加 5 分鐘：從現在起算 5 分鐘，後面的預估跟著變', () => {
  // 固定時間，該結束的那一刻、已超過 12 分
  for (const now of [at('13:25'), at('13:37')]) {
    const autolyse = adjustStage(completedAt([]), 5, now)
    expect(timingAt(autolyse, now)[0]).toBe('waiting')
    expect(remainingAt(autolyse, now)).toBe(5 * MINUTE)
  }
  const { stages } = estimateBatch(adjustStage(completedAt([]), 5, at('13:37')).batch, at('13:37'))
  expect(stages[0].at).toBe(at('13:42'))
  expect(stages[1].at).toBe(at('14:12'))

  // 有時間範圍，最長時間 18:25 已過 20 分
  const bulk = adjustStage(completedAt(FOLDED), 5, at('18:45'))
  expect(rangeAt(bulk, at('18:45'))).toEqual([at('17:25'), at('18:50')])
  expect(timingAt(bulk, at('18:45'))[0]).toBe('check')
  expect(remainingAt(bulk, at('18:45'))).toBe(5 * MINUTE)

  // 冷卻滿 60 分後
  const cooling = completedAt([...FOLDED, at('17:55'), at('18:20'), at('08:20', 1), at('08:40', 1), at('09:00', 1)])
  const longer = adjustStage(cooling, 5, at('10:30', 1))
  expect(timingAt(longer, at('10:30', 1))[0]).toBe('waiting')
  expect(remainingAt(longer, at('10:30', 1))).toBe(5 * MINUTE)
})

test('減 5 分鐘：正在倒數的時間點提前，等待中時範圍整段平移，可以檢查了之後只移最長時間', () => {
  const autolyse = adjustStage(completedAt([]), -5, at('12:45'))
  expect(remainingAt(autolyse, at('12:45'))).toBe(35 * MINUTE)
  expect(estimateBatch(autolyse.batch, at('12:45')).stages[1].at).toBe(at('13:50'))

  const bulk = adjustStage(completedAt(FOLDED), -5, at('17:00'))
  expect(rangeAt(bulk, at('17:00'))).toEqual([at('17:20'), at('18:20')])

  const checking = adjustStage(completedAt(FOLDED), -5, at('17:40'))
  expect(rangeAt(checking, at('17:40'))).toEqual([at('17:25'), at('18:20')])
})

test('可以檢查了之後加減，後面的預估仍用時間範圍的中間值，過了中間值就是現在', () => {
  const folded = completedAt(FOLDED) // 17:25–18:25，中間值 17:55
  const [checkedAt, lateAt] = [at('17:30'), at('18:15')]
  const preshapeAt = (document, now) => estimateBatch(document.batch, now).stages.find(({ key }) => key === 'bulk').at

  const longer = adjustStage(adjustStage(folded, 5, checkedAt), 5, checkedAt)
  expect(preshapeAt(longer, checkedAt)).toBe(at('18:00'))
  expect(preshapeAt(longer, lateAt)).toBe(lateAt)
})

test('可以檢查了之後加減過再完成，復原時還原成完成前的樣子', () => {
  const waited = adjustStage(completedAt(FOLDED), 5, at('17:00')) // 整段平移 17:30–18:30
  const checked = adjustStage(waited, -5, at('17:40')) // 只移最長時間 17:30–18:25
  const undone = undoStage(completeStage(checked, at('17:45')))

  expect(undone).toEqual(checked)
  expect(rangeAt(undone, at('17:46'))).toEqual([at('17:30'), at('18:25')])
})

test('減 5 分鐘最多減到現在，時間已經到了就不能再減', () => {
  // 剩 3 分鐘、剛好剩 5 分鐘
  for (const now of [at('13:22'), at('13:20')]) {
    const autolyse = adjustStage(completedAt([]), -5, now)
    expect(timingAt(autolyse, now)[0]).toBe('due')
    expect(remainingAt(autolyse, now)).toBe(0)
  }

  // 有時間範圍：最短時間提前到現在，最長時間平移同樣的 3 分鐘
  const bulk = adjustStage(completedAt(FOLDED), -5, at('17:22'))
  expect(rangeAt(bulk, at('17:22'))).toEqual([at('17:22'), at('18:22')])
  expect(timingAt(bulk, at('17:22'))[0]).toBe('check')
  expect(timingAt(adjustStage(completedAt(FOLDED), -5, at('18:22')), at('18:22'))[0]).toBe('due')

  const late = completedAt([])
  expect(adjustStage(late, -5, at('13:25'))).toBe(late)
  expect(adjustStage(late, -5, at('13:37'))).toBe(late)
})

test('冷卻完成後沒有倒數，加減都不變', () => {
  const finishing = completedAt(Array(12).fill(at('13:25')))

  expect(adjustStage(finishing, 5, at('14:00'))).toBe(finishing)
  expect(adjustStage(finishing, -5, at('14:00'))).toBe(finishing)
})
