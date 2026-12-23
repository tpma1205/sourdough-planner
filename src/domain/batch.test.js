import { expect, test } from 'vitest'
import {
  adjustStage, batchStatus, completeStage, currentStage, endBatch, initialDocument, removeRecipe, sampleRecipe,
  saveRecipe, startBatch, undoStage, undoWarning,
} from './index.js'

const MINUTE = 60_000

// '12:25' → 開工當天的時刻；第二個參數是過了幾天
const at = (clock, days = 0) => {
  const [hours, minutes] = clock.split(':').map(Number)
  return Date.UTC(2026, 0, 5 + days, hours, minutes)
}

const started = (now = at('12:25'), document = initialDocument()) => startBatch(document, 'sample', now)

// 範例配方改用這些流程設定
const documentWith = (stages) => ({ ...initialDocument(), recipes: [{ ...sampleRecipe(), stages }] })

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
    ['冷藏發酵', at('18:20'), at('06:20', 1), at('10:20', 1), '入爐加蓋，烤箱 250°C', at('08:20', 1)],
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

test('這台裝置的時鐘比按完成的那台慢：基礎發酵已經過的時間從 0 開始，不會是負的', () => {
  expect(currentStage(completedAt([at('13:25')]).batch, at('13:25') - 20_000).bulkElapsed).toBe(0)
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

test('冷藏發酵時接下來的動作寫出烤箱溫度，用配方自己的設定', () => {
  const chilled = (stages) => completedAt(Array(8).fill(at('18:20')), started(at('12:25'), documentWith(stages)))
  const actionOf = ({ batch }) => currentStage(batch, at('18:20')).action

  expect(actionOf(chilled({}))).toBe('入爐加蓋，烤箱 250°C')
  expect(actionOf(chilled({ coveredBake: { temperature: 240 } }))).toBe('入爐加蓋，烤箱 240°C')
})

test('折疊 0 次：加鹽之後直接等基礎發酵收尾，仍能走完', () => {
  const noFolds = started(at('12:25'), documentWith({ foldRest: { count: 0 } }))

  const salted = completedAt([at('13:25'), at('13:55')], noFolds)
  expect(currentStage(salted.batch, at('13:55'))).toMatchObject({
    name: '基礎發酵收尾', action: '分割預整型', minAt: at('17:25'), maxAt: at('18:25'), bulkElapsed: 30 * MINUTE,
  })

  const { batch } = completedAt([
    at('17:55'), at('18:20'), at('08:20', 1), at('08:40', 1), at('09:00', 1), at('10:00', 1),
  ], salted)
  expect(currentStage(batch, at('10:00', 1))).toBeNull()
})

test('批次照配方存的時間與溫度走', () => {
  const custom = documentWith({ autolyse: { minutes: 45 }, openBake: { temperature: 220 } })
  const document = started(at('12:25'), custom)
  expect(currentStage(document.batch, at('12:25')).remaining).toBe(45 * MINUTE)

  const { batch } = completedAt(Array(9).fill(at('13:10')), document)
  expect(currentStage(batch, at('13:10'))).toMatchObject({ name: '加蓋烤', action: '開蓋，降到 220°C' })
})

test('批次用開始當下的配方副本，之後修改或刪除配方都不影響它', () => {
  const before = completedAt([at('13:25')])
  const edited = { ...sampleRecipe(), doughPerLoaf: 1000, stages: { saltRest: { minutes: 5 } } }

  for (const { batch } of [saveRecipe(before, edited), removeRecipe(before, 'sample')]) {
    expect(batch.recipe).toMatchObject(sampleRecipe())
    expect(currentStage(batch, at('13:25')).remaining).toBe(30 * MINUTE)
  }
})

test('批次的配方副本存完整的流程設定，之後的版本改了預設流程也不影響它', () => {
  const document = started(at('12:25'), documentWith({ autolyse: { minutes: 45 } }))

  expect(document.batch.recipe.stages).toEqual({
    autolyse: { minutes: 45 },
    saltRest: { minutes: 30 },
    foldRest: { minutes: 30, count: 4 },
    bulk: { minMinutes: 240, maxMinutes: 300, minTemperature: 24, maxTemperature: 28 },
    benchRest: { minMinutes: 20, maxMinutes: 30 },
    coldProof: { minMinutes: 720, maxMinutes: 960, temperature: 4 },
    coveredBake: { minutes: 20, temperature: 250 },
    openBake: { minutes: 20, temperature: 230 },
    cooling: { minMinutes: 60 },
  })
  expect(document.recipes[0].stages).toEqual({ autolyse: { minutes: 45 } }) // 配方仍只存改過的部分
})

test('存檔後重新打開，倒數仍然正確', () => {
  const { batch } = JSON.parse(JSON.stringify(completedAt([at('13:25')])))

  expect(currentStage(batch, at('13:35'))).toMatchObject({ name: '加鹽前靜置', remaining: 20 * MINUTE })
})

test('已經有批次時不能再開始一個', () => {
  const document = completedAt([at('13:25')])

  expect(startBatch(document, 'sample', at('14:00'))).toEqual(document)
})

test('冷卻完成後是待收尾，再按完成也不變；結束批次就清掉，不留歷史', () => {
  const cooling = completedAt(Array(11).fill(at('09:00', 1)))
  expect(currentStage(cooling.batch, at('09:00', 1)).name).toBe('冷卻')
  expect(batchStatus(cooling.batch)).toBe('running')

  const cooled = completeStage(cooling, at('10:00', 1))
  expect(batchStatus(cooled.batch)).toBe('finishing')
  expect(completeStage(cooled, at('10:01', 1))).toEqual(cooled)

  expect(endBatch(cooled)).toEqual(initialDocument())
})

test('中途放棄也是清掉批次，之後可以重新開始', () => {
  const abandoned = endBatch(completedAt([at('13:25')]))
  expect(abandoned).toEqual(initialDocument())

  expect(currentStage(started(at('15:00'), abandoned).batch, at('15:00')).name).toBe('自解')
})

test('目前階段的調整量讓整段平移，下一個階段從 0 開始', () => {
  const adjusted = adjustStage(completedAt(Array(6).fill(at('13:25'))), 5, at('13:25'))
  expect(currentStage(adjusted.batch, at('17:25'))).toMatchObject({
    startedAt: at('13:25'), minAt: at('17:30'), maxAt: at('18:30'), remaining: 5 * MINUTE,
  })

  const { batch } = completeStage(adjusted, at('17:40'))
  expect(currentStage(batch, at('17:40'))).toMatchObject({ name: '鬆弛', minAt: at('18:00') })
})

test('復原：退回上一個階段，還原它原本的起算點和調整量', () => {
  const salting = adjustStage(completedAt([at('13:25')]), 5, at('13:30')) // 加鹽前靜置 13:25–14:00
  const folding = adjustStage(completeStage(salting, at('14:02')), 5, at('14:03'))

  const undone = undoStage(folding)
  expect(undone).toEqual(salting)
  expect(currentStage(undone.batch, at('14:04'))).toMatchObject({
    name: '加鹽前靜置', startedAt: at('13:25'), minAt: at('14:00'), remaining: -4 * MINUTE,
  })

  // 重新完成後，下一個階段從新的時刻起算，沒有留下先前的調整量
  expect(currentStage(completeStage(undone, at('14:05')).batch, at('14:05')).remaining).toBe(30 * MINUTE)
})

test('復原前：目前階段過了 5 分鐘才先問，說明過了多久，再按完成會重新算起', () => {
  const chilled = completedAt([
    at('13:25'), at('13:55'), at('14:25'), at('14:55'), at('15:25'), at('15:55'), at('17:55'), at('18:20'),
  ])

  expect(undoWarning(chilled.batch, at('18:20'))).toBeNull()
  expect(undoWarning(chilled.batch, at('18:25') - 1)).toBeNull()
  expect(undoWarning(chilled.batch, at('18:25'))).toMatch('冷藏發酵已經過 5 分')
  expect(undoWarning(chilled.batch, at('06:00', 1)))
    .toBe('冷藏發酵已經過 11 小時 40 分。復原後再按一次完成，會從按下的那一刻算起。')
})

test('復原前：基礎發酵收尾從上一個完成算起，不是從加魯邦種；沒有目前階段或沒有可以復原的，不必問', () => {
  const folded = completedAt([at('13:25'), at('13:55'), at('14:25'), at('14:55'), at('15:25'), at('15:55')])
  expect(undoWarning(folded.batch, at('15:59'))).toBeNull()
  expect(undoWarning(folded.batch, at('17:00'))).toMatch('基礎發酵收尾已經過 1 小時 5 分')

  expect(undoWarning(started().batch, at('13:20'))).toBeNull()
  expect(undoWarning(completedAt(Array(12).fill(at('10:00', 1))).batch, at('15:00', 1))).toBeNull()
})

test('連續復原：從待收尾一路退到第一個階段，仍是進行中的批次，之後不再變', () => {
  const doneAt = [
    at('13:25'), at('13:55'), at('14:25'), at('14:55'), at('15:25'), at('15:55'), at('17:55'), at('18:20'),
    at('08:20', 1), at('08:40', 1), at('09:00', 1), at('10:10', 1),
  ]
  const history = [started()]
  for (const now of doneAt) history.push(completeStage(history.at(-1), now))

  let document = history.pop()
  expect(batchStatus(document.batch)).toBe('finishing')
  while (history.length) {
    document = undoStage(document)
    expect(document).toEqual(history.pop())
    expect(batchStatus(document.batch)).toBe('running')
  }

  expect(currentStage(document.batch, at('12:30'))).toMatchObject({ name: '自解', startedAt: at('12:25') })
  expect(undoStage(document)).toEqual(document)
})

test('動作需要材料時列出克數：加魯邦種 100 g、加鹽 10 g', () => {
  const needed = (...times) => currentStage(completedAt(times).batch, at('12:25')).ingredient

  expect(needed()).toMatchObject({ name: '魯邦種', grams: '100' })
  expect(needed(at('13:25'))).toMatchObject({ name: '鹽', grams: '10' })
  expect(needed(at('13:25'), at('13:55'))).toBeNull()
})
