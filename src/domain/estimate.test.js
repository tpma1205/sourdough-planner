import { expect, test } from 'vitest'
import { MINUTE, adjustStage, completeStage, estimateBatch, initialDocument, sampleRecipe, startBatch, undoStage } from './index.js'
import { at } from './testing.js'

const HOUR = 60 * MINUTE

// 用範例配方現在開始，stages 是改過的流程設定
const started = (now = at('12:25'), stages = {}) =>
  startBatch({ ...initialDocument(), recipes: [{ ...sampleRecipe(), stages }] }, 'sample', now)

// 從開工起依序在這些時刻按完成
const completedAt = (times, document = started()) => times.reduce(completeStage, document)

test('現在開始：目標出爐時間是開工後 20 小時 35 分，預估與它相同', () => {
  const { batch } = started(at('12:25'))

  expect(batch.targetAt).toBe(at('12:25') + 20 * HOUR + 35 * MINUTE)
  expect(estimateBatch(batch, at('12:25'))).toMatchObject({ targetAt: at('09:00', 1), bakedAt: at('09:00', 1) })
})

// 每個階段做完動作的時刻，依序排列
const timesOf = (batch, now) => estimateBatch(batch, now).stages.map((stage) => stage.at)

test('行為表「完全照計畫」：開工時就排出每個階段的時刻，依序按完成後也不變', () => {
  const plan = [
    ['加魯邦種混勻', at('13:25')],
    ['加鹽混勻', at('13:55')],
    ['第 1 次拉伸折疊', at('14:25')],
    ['第 2 次拉伸折疊', at('14:55')],
    ['第 3 次拉伸折疊', at('15:25')],
    ['第 4 次拉伸折疊', at('15:55')],
    ['分割預整型', at('17:55')],
    ['最終整型，入發酵籃，放冰箱', at('18:20')],
    ['入爐加蓋，烤箱 250°C', at('08:20', 1)],
    ['開蓋，降到 230°C', at('08:40', 1)],
    ['出爐', at('09:00', 1)],
    ['結束批次', at('10:00', 1)],
  ]

  let document = started(at('12:25'))
  const { stages } = estimateBatch(document.batch, at('12:25'))
  expect(stages.map((stage) => [stage.action, stage.at])).toEqual(plan)
  expect(stages.find(({ key }) => key === 'bulk')).toMatchObject({ minAt: at('17:25'), maxAt: at('18:25') })

  for (const [, doneAt] of plan) {
    document = completeStage(document, doneAt)
    expect(estimateBatch(document.batch, doneAt).stages.map((stage) => [stage.action, stage.at])).toEqual(plan)
    expect(estimateBatch(document.batch, doneAt).bakedAt).toBe(at('09:00', 1))
  }
})

// 用動作的關鍵字找出一個階段的預估，例如「預整型」
const stageAt = (batch, now, action) => estimateBatch(batch, now).stages.find((stage) => stage.action.includes(action))

test('行為表「魯邦種 13:37 才加完」：預整型改為 18:07（17:37–18:37），18:32 冷藏，仍 09:00 出爐', () => {
  const { batch } = completedAt([at('13:37')])
  const now = at('13:37')

  expect(stageAt(batch, now, '加魯邦種').at).toBe(at('13:37'))
  expect(stageAt(batch, now, '預整型')).toMatchObject({ at: at('18:07'), minAt: at('17:37'), maxAt: at('18:37') })
  expect(stageAt(batch, now, '放冰箱').at).toBe(at('18:32'))
  expect(stageAt(batch, now, '入爐').at).toBe(at('08:20', 1))
  expect(estimateBatch(batch, now)).toMatchObject({ bakedAt: at('09:00', 1), targetAt: at('09:00', 1) })
})

test('行為表「第 2 次折疊晚 10 分鐘」：第 3、4 次順延為 15:35、16:05，預整型仍是 17:55', () => {
  const { batch } = completedAt([at('13:25'), at('13:55'), at('14:25'), at('15:05')])
  const now = at('15:05')

  expect(stageAt(batch, now, '第 2 次').at).toBe(at('15:05'))
  expect(stageAt(batch, now, '第 3 次').at).toBe(at('15:35'))
  expect(stageAt(batch, now, '第 4 次').at).toBe(at('16:05'))
  expect(stageAt(batch, now, '預整型').at).toBe(at('17:55'))
  expect(estimateBatch(batch, now).bakedAt).toBe(at('09:00', 1))
})

// 照計畫做到最後一次折疊，再依序在這些時刻完成預整型和最終整型
const inFridgeAt = (preshapedAt, fridgeAt) => completedAt([
  at('13:25'), at('13:55'), at('14:25'), at('14:55'), at('15:25'), at('15:55'), preshapedAt, fridgeAt,
]).batch

test('行為表「19:20 才冷藏」：冷藏 13 小時，仍 09:00 出爐', () => {
  const batch = inFridgeAt(at('18:55'), at('19:20'))
  const coldProof = stageAt(batch, at('19:20'), '入爐')

  expect(coldProof).toMatchObject({ startedAt: at('19:20'), at: at('08:20', 1) })
  expect(coldProof.at - coldProof.startedAt).toBe(13 * HOUR)
  expect(estimateBatch(batch, at('19:20'))).toMatchObject({ bakedAt: at('09:00', 1), targetAt: at('09:00', 1) })
})

test('行為表「20:50 才冷藏」：冷藏最短 12 小時，出爐改為 09:30，原訂仍是 09:00', () => {
  const batch = inFridgeAt(at('20:25'), at('20:50'))

  expect(stageAt(batch, at('20:50'), '入爐').at).toBe(at('08:50', 1))
  expect(estimateBatch(batch, at('20:50'))).toMatchObject({ bakedAt: at('09:30', 1), targetAt: at('09:00', 1) })
})

test('行為表「15:50 就冷藏」：冷藏最長 16 小時，出爐改為 08:30，原訂仍是 09:00', () => {
  const { batch } = completedAt([
    at('13:25'), at('13:40'), at('13:55'), at('14:10'), at('14:25'), at('14:40'), at('15:25'), at('15:50'),
  ])

  expect(stageAt(batch, at('15:50'), '入爐').at).toBe(at('07:50', 1))
  expect(estimateBatch(batch, at('15:50'))).toMatchObject({ bakedAt: at('08:30', 1), targetAt: at('09:00', 1) })
})

test('超時未完成：目前階段視為現在完成，後面的預估隨時間往後推', () => {
  const { batch } = started(at('12:25'))

  expect(timesOf(batch, at('13:20'))).toEqual(timesOf(batch, at('12:25')))

  expect(stageAt(batch, at('13:37'), '加魯邦種').at).toBe(at('13:37'))
  expect(stageAt(batch, at('13:37'), '加鹽').at).toBe(at('14:07'))
  expect(stageAt(batch, at('13:37'), '預整型')).toMatchObject({ at: at('18:07'), minAt: at('17:37'), maxAt: at('18:37') })
  expect(estimateBatch(batch, at('13:37')).bakedAt).toBe(at('09:00', 1))

  expect(stageAt(batch, at('13:50'), '加鹽').at).toBe(at('14:20'))
})

test('有時間範圍的階段過了中間值還沒完成，也視為現在完成', () => {
  const { batch } = completedAt([at('13:25'), at('13:55'), at('14:25'), at('14:55'), at('15:25'), at('15:55')])

  expect(stageAt(batch, at('17:30'), '預整型').at).toBe(at('17:55'))
  expect(stageAt(batch, at('18:05'), '預整型').at).toBe(at('18:05'))
  expect(stageAt(batch, at('18:05'), '放冰箱').at).toBe(at('18:30'))
  expect(estimateBatch(batch, at('18:05')).bakedAt).toBe(at('09:00', 1))
})

test('隔天早上過了該入爐的時刻還沒入爐：預估出爐跟著現在往後推，目標不變', () => {
  const batch = inFridgeAt(at('17:55'), at('18:20'))

  expect(estimateBatch(batch, at('08:20', 1)).bakedAt).toBe(at('09:00', 1))
  expect(estimateBatch(batch, at('08:50', 1))).toMatchObject({ bakedAt: at('09:30', 1), targetAt: at('09:00', 1) })
  expect(estimateBatch(batch, at('11:00', 1)).bakedAt).toBe(at('11:40', 1))
})

test('超時跨過午夜：折疊拖到隔天凌晨，後面照樣從現在往後排', () => {
  const { batch } = completedAt([at('23:40'), at('00:10', 1)], started(at('22:40')))
  const now = at('00:55', 1)

  expect(timesOf(batch, now)).toEqual([
    at('23:40'), at('00:10', 1), at('00:55', 1), at('01:25', 1), at('01:55', 1), at('02:25', 1),
    at('04:10', 1), at('04:35', 1), at('18:35', 1), at('18:55', 1), at('19:15', 1), at('20:15', 1),
  ])
})

test('折疊排得比基礎發酵還久：預整型不會早於最後一次折疊', () => {
  // 加鹽前靜置 30 分加 9 次折疊共 5 小時，超過基礎發酵的中間值 4.5 小時
  const { batch } = started(at('12:25'), { foldRest: { count: 9 } })

  expect(stageAt(batch, at('12:25'), '第 9 次').at).toBe(at('18:25'))
  expect(stageAt(batch, at('12:25'), '預整型')).toMatchObject({ at: at('18:25'), minAt: at('17:25'), maxAt: at('18:25') })
  expect(stageAt(batch, at('12:25'), '放冰箱').at).toBe(at('18:50'))
})

test('調整量：目前階段連同時間範圍一起平移，後面的預估跟著變', () => {
  const autolyse = adjustStage(started(at('12:25')), 5, at('12:25')).batch
  expect(stageAt(autolyse, at('12:25'), '加魯邦種').at).toBe(at('13:30'))
  expect(stageAt(autolyse, at('12:25'), '加鹽').at).toBe(at('14:00'))
  expect(stageAt(autolyse, at('12:25'), '預整型')).toMatchObject({ at: at('18:00'), minAt: at('17:30'), maxAt: at('18:30') })
  expect(estimateBatch(autolyse, at('12:25')).bakedAt).toBe(at('09:00', 1))

  const folded = completedAt([at('13:25'), at('13:55'), at('14:25'), at('14:55'), at('15:25'), at('15:55')])
  const bulk = adjustStage(folded, -10, at('16:00')).batch
  expect(stageAt(bulk, at('16:00'), '預整型')).toMatchObject({ at: at('17:45'), minAt: at('17:15'), maxAt: at('18:15') })
  expect(stageAt(bulk, at('16:00'), '放冰箱').at).toBe(at('18:10'))
})

test('調整量：冷藏的時間範圍平移，達得到目標時出爐不變，達不到時跟著範圍走', () => {
  const bakedAfterAdding = (batch, now) => estimateBatch(adjustStage({ batch }, 5, now).batch, now).bakedAt

  expect(bakedAfterAdding(inFridgeAt(at('17:55'), at('18:20')), at('18:20'))).toBe(at('09:00', 1))
  expect(bakedAfterAdding(inFridgeAt(at('20:25'), at('20:50')), at('20:50'))).toBe(at('09:35', 1))
})

test('還沒開工：以現在開工估算，不需要開工時刻', () => {
  const recipe = sampleRecipe()

  const estimate = estimateBatch({ recipe }, at('12:25'))
  expect(estimate).toMatchObject({ bakedAt: at('09:00', 1), targetAt: at('09:00', 1) })
  expect(estimate.stages[0]).toMatchObject({ startedAt: at('12:25'), at: at('13:25') })

  // 已有目標出爐時間：冷藏先吸收，來不及時最快是 18 小時 35 分後
  const scheduled = { recipe, targetAt: at('09:00', 1), startedAt: null, completions: [], adjustment: 0 }
  expect(estimateBatch(scheduled, at('14:25'))).toMatchObject({ bakedAt: at('09:00', 1), targetAt: at('09:00', 1) })
  expect(estimateBatch(scheduled, at('15:00'))).toMatchObject({ bakedAt: at('09:35', 1), targetAt: at('09:00', 1) })
})

test('舊批次沒有存目標出爐時間：從開工時刻補算，預估和剛開始時就存了的批次一樣', () => {
  const batch = inFridgeAt(at('20:25'), at('20:50'))
  const now = at('20:50')

  expect(estimateBatch({ ...batch, targetAt: null }, now)).toMatchObject({ bakedAt: at('09:30', 1), targetAt: at('09:00', 1) })
  expect(estimateBatch({ ...batch, targetAt: null }, now)).toEqual(estimateBatch(batch, now))
})

test('改過的流程設定：每個階段都照配方的時間估算，跨過午夜，冷藏用配方自己的時間範圍', () => {
  const stages = {
    autolyse: { minutes: 45 },
    foldRest: { minutes: 20, count: 2 },
    bulk: { minMinutes: 180, maxMinutes: 240 },
    benchRest: { minMinutes: 30, maxMinutes: 50 },
    coldProof: { minMinutes: 480, maxMinutes: 600 },
    coveredBake: { minutes: 25 },
    openBake: { minutes: 15 },
    cooling: { minMinutes: 90 },
  }
  const { batch } = started(at('20:00'), stages)

  expect(timesOf(batch, at('20:00'))).toEqual([
    at('20:45'), at('21:15'), at('21:35'), at('21:55'), at('00:15', 1), at('00:55', 1),
    at('09:55', 1), at('10:20', 1), at('10:35', 1), at('12:05', 1),
  ])
  expect(batch.targetAt).toBe(at('10:35', 1))

  // 依序：冷藏 8 小時 25 分吸收延後；最短 8 小時也來不及；最長 10 小時還太早
  const bakedWhenFridgeAt = (fridgeAt) => {
    const before = [at('20:45'), at('21:15'), at('21:35'), at('21:55'), at('22:30')]
    return estimateBatch(completedAt([...before, fridgeAt], { batch }).batch, fridgeAt).bakedAt
  }
  expect(bakedWhenFridgeAt(at('01:30', 1))).toBe(at('10:35', 1))
  expect(bakedWhenFridgeAt(at('02:30', 1))).toBe(at('11:10', 1))
  expect(bakedWhenFridgeAt(at('23:00'))).toBe(at('09:40', 1))
})

test('折疊 0 次：加鹽後直接等基礎發酵收尾，總時間不變', () => {
  const { batch } = started(at('12:25'), { foldRest: { count: 0 } })

  expect(timesOf(batch, at('12:25'))).toEqual([
    at('13:25'), at('13:55'), at('17:55'), at('18:20'), at('08:20', 1), at('08:40', 1), at('09:00', 1), at('10:00', 1),
  ])
})

test('出爐後顯示實際出爐時刻；冷卻滿 60 分還沒完成就跟著現在走；冷卻完成後全部是實際時刻', () => {
  const times = [
    at('13:25'), at('13:55'), at('14:25'), at('14:55'), at('15:25'), at('15:55'), at('17:55'), at('18:20'),
    at('08:20', 1), at('08:40', 1), at('09:05', 1),
  ]
  const cooling = completedAt(times)
  expect(estimateBatch(cooling.batch, at('09:30', 1))).toMatchObject({ bakedAt: at('09:05', 1), targetAt: at('09:00', 1) })
  expect(timesOf(cooling.batch, at('09:30', 1)).at(-1)).toBe(at('10:05', 1))
  expect(timesOf(cooling.batch, at('11:00', 1)).at(-1)).toBe(at('11:00', 1))

  const finishing = completeStage(cooling, at('11:00', 1))
  expect(timesOf(finishing.batch, at('20:00', 1))).toEqual([...times, at('11:00', 1)])
})

test('每個階段標明已完成、進行中或未到；還沒開工和冷卻完成後都沒有進行中的階段', () => {
  const statuses = (batch) => estimateBatch(batch, at('14:00')).stages.map(({ status }) => status)

  expect(statuses(completedAt([at('13:25'), at('13:55')]).batch)).toEqual([
    'done', 'done', 'current', ...Array(9).fill('upcoming'),
  ])
  expect(statuses({ recipe: sampleRecipe() })).toEqual(Array(12).fill('upcoming'))
  expect(statuses(completedAt(Array(12).fill(at('13:25'))).batch)).toEqual(Array(12).fill('done'))
})

test('開蓋烤完成才算已經出爐，復原後又不算', () => {
  const { batch } = completedAt([
    at('13:25'), at('13:55'), at('14:25'), at('14:55'), at('15:25'), at('15:55'),
    at('17:55'), at('18:20'), at('08:20', 1), at('08:40', 1),
  ])
  const baked = completeStage({ batch }, at('09:05', 1))

  expect(estimateBatch(batch, at('09:00', 1)).isBaked).toBe(false)
  expect(estimateBatch(baked.batch, at('09:05', 1)).isBaked).toBe(true)
  expect(estimateBatch(undoStage(baked).batch, at('09:05', 1)).isBaked).toBe(false)
})
