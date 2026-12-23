import { expect, test } from 'vitest'
import { completeStage, currentStage, initialDocument, startBatch } from './index.js'

const MINUTE = 60_000

// '12:25' → 開工當天的時刻；第二個參數是過了幾天
const at = (clock, days = 0) => {
  const [hours, minutes] = clock.split(':').map(Number)
  return Date.UTC(2026, 0, 5 + days, hours, minutes)
}

const started = (now = at('12:25'), document = initialDocument()) => startBatch(document, 'sample', now)

// 從開工起依序在這些時刻按完成
const completedAt = (times, document = started()) => times.reduce(completeStage, document)

test('現在開始：從按下的那一刻進入自解，倒數 60 分', () => {
  const { batch } = started(at('12:25'))

  expect(currentStage(batch, at('12:25'))).toMatchObject({
    name: '自解',
    action: '加魯邦種混勻',
    startedAt: at('12:25'),
    remaining: 60 * MINUTE,
  })
  expect(currentStage(batch, at('12:45')).remaining).toBe(40 * MINUTE)
})

test('依序走完整個批次：每個階段從上一個完成起算，收尾從加魯邦種的完成起算', () => {
  // [階段, 起算, 最短, 最長, 接下來的動作, 按下完成的時刻]，時刻取自規格的行為表
  const plan = [
    ['自解', at('12:25'), at('13:25'), at('13:25'), '加魯邦種混勻', at('13:25')],
    ['加鹽前靜置', at('13:25'), at('13:55'), at('13:55'), '加鹽混勻', at('13:55')],
    ['折疊前靜置', at('13:55'), at('14:25'), at('14:25'), '第 1 次拉伸折疊', at('14:25')],
    ['折疊前靜置', at('14:25'), at('14:55'), at('14:55'), '第 2 次拉伸折疊', at('14:55')],
    ['折疊前靜置', at('14:55'), at('15:25'), at('15:25'), '第 3 次拉伸折疊', at('15:25')],
    ['折疊前靜置', at('15:25'), at('15:55'), at('15:55'), '第 4 次拉伸折疊', at('15:55')],
    ['基礎發酵收尾', at('13:25'), at('17:25'), at('18:25'), '分割預整型', at('17:55')],
    ['鬆弛', at('17:55'), at('18:15'), at('18:25'), '最終整型，入發酵籃，放冰箱', at('18:20')],
    ['冷藏發酵', at('18:20'), at('06:20', 1), at('10:20', 1), '入爐加蓋', at('08:20', 1)],
    ['加蓋烤', at('08:20', 1), at('08:40', 1), at('08:40', 1), '開蓋，降到 230°C', at('08:40', 1)],
    ['開蓋烤', at('08:40', 1), at('09:00', 1), at('09:00', 1), '出爐', at('09:00', 1)],
    ['冷卻', at('09:00', 1), at('10:00', 1), null, '結束批次', at('10:00', 1)],
  ]

  let document = started(at('12:25'))
  for (const [name, startedAt, minAt, maxAt, action, doneAt] of plan) {
    expect(currentStage(document.batch, doneAt)).toMatchObject({ name, startedAt, minAt, maxAt, action })
    document = completeStage(document, doneAt)
  }
  expect(currentStage(document.batch, at('10:00', 1))).toBeNull()
})

test('時間未到就按完成：下一個階段從按下的那一刻起算', () => {
  const { batch } = completedAt([at('13:00')])

  expect(currentStage(batch, at('13:10'))).toMatchObject({
    name: '加鹽前靜置', startedAt: at('13:00'), remaining: 20 * MINUTE,
  })
})

test('超過時間才按完成：不會自己前進，下一個階段從按下的那一刻起算', () => {
  expect(currentStage(started().batch, at('13:37'))).toMatchObject({ name: '自解', remaining: -12 * MINUTE })

  const { batch } = completedAt([at('13:37')])
  expect(currentStage(batch, at('13:37'))).toMatchObject({ name: '加鹽前靜置', remaining: 30 * MINUTE })
})

test('魯邦種 13:37 才加完：預整型改為 17:37–18:37', () => {
  const { batch } = completedAt([at('13:37'), at('14:07'), at('14:37'), at('15:07'), at('15:37'), at('16:07')])

  expect(currentStage(batch, at('16:07'))).toMatchObject({
    name: '基礎發酵收尾', minAt: at('17:37'), maxAt: at('18:37'),
  })
})

test('第 2 次折疊晚 10 分鐘：後面的折疊順延，預整型的時間範圍不變', () => {
  const lateFold = completedAt([at('13:25'), at('13:55'), at('14:25'), at('15:05')])
  expect(currentStage(lateFold.batch, at('15:05')).minAt).toBe(at('15:35'))

  const { batch } = completedAt([at('15:35'), at('16:05')], lateFold)
  expect(currentStage(batch, at('16:05'))).toMatchObject({ minAt: at('17:25'), maxAt: at('18:25') })
})

test('折疊前靜置標示第幾次、總共幾次，其他階段沒有', () => {
  const second = completedAt([at('13:25'), at('13:55'), at('14:25')])

  expect(currentStage(second.batch, at('14:25')).fold).toEqual({ number: 2, total: 4 })
  expect(currentStage(started().batch, at('12:25')).fold).toBeNull()
})

test('基礎發酵從加魯邦種的完成算起，到分割預整型為止都顯示已經過多久', () => {
  const elapsedAt = (now, ...times) => currentStage(completedAt(times).batch, now).bulkElapsed
  const untilLastFold = [at('13:25'), at('13:55'), at('14:25'), at('14:55'), at('15:25'), at('15:55')]

  expect(elapsedAt(at('13:00'))).toBeNull()
  expect(elapsedAt(at('13:40'), at('13:25'))).toBe(15 * MINUTE)
  expect(elapsedAt(at('14:35'), at('13:25'), at('13:55'), at('14:25'))).toBe(70 * MINUTE)
  expect(elapsedAt(at('17:25'), ...untilLastFold)).toBe(240 * MINUTE)
  expect(elapsedAt(at('17:55'), ...untilLastFold, at('17:55'))).toBeNull()
})

test('建議溫度：基礎發酵橫跨的階段都是 24–28°C，冷藏 4°C，加蓋烤 250°C，開蓋烤 230°C', () => {
  const temperatures = []
  let document = started()
  while (currentStage(document.batch, 0)) {
    const { name, temperature } = currentStage(document.batch, 0)
    temperatures.push([name, temperature])
    document = completeStage(document, 0)
  }

  const bulk = { min: 24, max: 28 }
  expect(temperatures).toEqual([
    ['自解', null],
    ['加鹽前靜置', bulk],
    ['折疊前靜置', bulk],
    ['折疊前靜置', bulk],
    ['折疊前靜置', bulk],
    ['折疊前靜置', bulk],
    ['基礎發酵收尾', bulk],
    ['鬆弛', null],
    ['冷藏發酵', { min: 4, max: 4 }],
    ['加蓋烤', { min: 250, max: 250 }],
    ['開蓋烤', { min: 230, max: 230 }],
    ['冷卻', null],
  ])
})
