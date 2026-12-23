import { expect, test } from 'vitest'
import {
  adjustStage, batchStatus, completeStage, currentStage, endBatch, estimateBatch, initialDocument, removeRecipe,
  sampleRecipe, saveRecipe, scheduleBatch, stageSettings, startBatch, startScheduledBatch, startTimes, undoStage,
} from './index.js'

// '12:25' → 出爐前一天的時刻；第二個參數是過了幾天
const at = (clock, days = 0) => {
  const [hours, minutes] = clock.split(':').map(Number)
  return Date.UTC(2026, 0, 5 + days, hours, minutes)
}

const documentWith = (stages) => ({ ...initialDocument(), recipes: [{ ...sampleRecipe(), stages }] })

// 早上 08:00 排定隔天 09:00 出爐
const scheduled = (document = initialDocument()) => scheduleBatch(document, 'sample', at('09:00', 1), at('08:00'))

test('排定後是待開工：還沒有目前階段，不會自己開工', () => {
  const { batch } = scheduled()

  expect(batchStatus(batch)).toBe('waiting')
  expect(startTimes(batch, at('08:00'))).toMatchObject({ suggestedAt: at('12:25'), status: 'onTime' })
  expect(currentStage(batch, at('12:25'))).toBeNull()
  expect(batchStatus(batch)).toBe('waiting')
})

test('待開工時倒數離建議開工和最晚開工還有多久，過了是負數', () => {
  const { batch } = scheduled()
  const MINUTE = 60_000

  expect(startTimes(batch, at('08:00'))).toMatchObject({
    untilSuggested: 265 * MINUTE, untilLatest: 385 * MINUTE, targetAt: at('09:00', 1),
  })
  expect(startTimes(batch, at('12:25'))).toMatchObject({ untilSuggested: 0, status: 'onTime' })
  expect(startTimes(batch, at('13:00'))).toMatchObject({
    untilSuggested: -35 * MINUTE, untilLatest: 85 * MINUTE, status: 'pastSuggested',
  })
  expect(startTimes(batch, at('15:00'))).toMatchObject({
    untilLatest: -35 * MINUTE, status: 'tooLate', bakedAt: at('09:35', 1), targetAt: at('09:00', 1),
  })
})

test('待開工也佔用唯一的批次位置：不能再排定或開始另一個', () => {
  const document = scheduled()

  expect(startBatch(document, 'sample', at('09:00'))).toEqual(document)
  expect(scheduleBatch(document, 'sample', at('12:00', 1), at('09:00'))).toEqual(document)

  const running = startBatch(initialDocument(), 'sample', at('08:00'))
  expect(scheduled(running)).toEqual(running)
})

test('已過建議時間仍可排定，剛好最晚開工時間也可以；過了最晚時間就不能排定', () => {
  const scheduledAt = (now) => scheduleBatch(initialDocument(), 'sample', at('09:00', 1), now)

  expect(batchStatus(scheduledAt(at('13:00')).batch)).toBe('waiting')
  expect(batchStatus(scheduledAt(at('14:25')).batch)).toBe('waiting')
  expect(scheduledAt(at('14:26'))).toEqual(initialDocument())
})

// 排定後在 startedAt 按下開始，回傳開工當下的預估
const estimateWhenStarted = (startedAt, document = scheduled()) =>
  estimateBatch(startScheduledBatch(document, startedAt).batch, startedAt)

test('按下開始：從實際時刻進入自解，目標出爐時間不變', () => {
  const { batch } = startScheduledBatch(scheduled(), at('12:40'))

  expect(batchStatus(batch)).toBe('running')
  expect(currentStage(batch, at('12:40'))).toMatchObject({ name: '自解', startedAt: at('12:40'), minAt: at('13:40') })
  expect(estimateBatch(batch, at('12:40'))).toMatchObject({ targetAt: at('09:00', 1), bakedAt: at('09:00', 1) })
})

test('照建議時間開工：排出規格行為表的時間表', () => {
  const { stages } = estimateWhenStarted(at('12:25'))

  expect(stages.map((stage) => stage.at)).toEqual([
    at('13:25'), at('13:55'), at('14:25'), at('14:55'), at('15:25'), at('15:55'),
    at('17:55'), at('18:20'), at('08:20', 1), at('08:40', 1), at('09:00', 1), at('10:00', 1),
  ])
})

test('提早或延後開工：最早到最晚之間都準時出爐，冷藏時間吸收落差', () => {
  // [開工, 冷藏幾小時]
  for (const [startedAt, hours] of [[at('10:25'), 16], [at('11:25'), 15], [at('13:25'), 13], [at('14:25'), 12]]) {
    const { stages, bakedAt } = estimateWhenStarted(startedAt)
    const coldProof = stages.find(({ key }) => key === 'coldProof')

    expect(bakedAt).toBe(at('09:00', 1))
    expect((coldProof.at - coldProof.startedAt) / 3_600_000).toBe(hours)
  }
})

test('比最早還早或比最晚還晚開工：預估出爐時間跟著變，目標出爐時間不變', () => {
  expect(estimateWhenStarted(at('10:00'))).toMatchObject({ bakedAt: at('08:35', 1), targetAt: at('09:00', 1) })
  expect(estimateWhenStarted(at('15:00'))).toMatchObject({ bakedAt: at('09:35', 1), targetAt: at('09:00', 1) })
})

test('改過流程設定：提早或延後開工，用配方自己的冷藏範圍吸收', () => {
  // 自解 45 分，冷藏 8–10 小時：最早 16:40、建議 17:40、最晚 18:40
  const document = scheduled(documentWith({ autolyse: { minutes: 45 }, coldProof: { minMinutes: 480, maxMinutes: 600 } }))
  expect(startTimes(document.batch, at('08:00'))).toMatchObject({
    earliestAt: at('16:40'), suggestedAt: at('17:40'), latestAt: at('18:40'),
  })

  expect(estimateWhenStarted(at('16:10'), document)).toMatchObject({ bakedAt: at('08:30', 1), targetAt: at('09:00', 1) })
  expect(estimateWhenStarted(at('16:40'), document).bakedAt).toBe(at('09:00', 1))
  expect(estimateWhenStarted(at('18:40'), document).bakedAt).toBe(at('09:00', 1))
  expect(estimateWhenStarted(at('19:00'), document)).toMatchObject({ bakedAt: at('09:20', 1), targetAt: at('09:00', 1) })
})

test('待開工時完成、加減和復原都沒有作用；已經開工時再按開始，開工時刻不變', () => {
  const waiting = scheduled()
  expect(completeStage(waiting, at('12:25'))).toEqual(waiting)
  expect(adjustStage(waiting, 5, at('12:25'))).toEqual(waiting)
  expect(undoStage(waiting)).toEqual(waiting)

  const running = completeStage(startScheduledBatch(waiting, at('12:25')), at('13:25'))
  expect(startScheduledBatch(running, at('13:26'))).toEqual(running)
})

test('取消排定就清掉批次，之後可以重新排定或現在開始', () => {
  const cancelled = endBatch(scheduled())
  expect(cancelled).toEqual(initialDocument())

  expect(batchStatus(scheduled(cancelled).batch)).toBe('waiting')
  expect(batchStatus(startBatch(cancelled, 'sample', at('09:00')).batch)).toBe('running')
})

test('存檔後重新打開仍是待開工，建議開工時間不變，也能照常開始', () => {
  const reopened = JSON.parse(JSON.stringify(scheduled()))

  expect(batchStatus(reopened.batch)).toBe('waiting')
  expect(startTimes(reopened.batch, at('12:00'))).toMatchObject({
    earliestAt: at('10:25'), suggestedAt: at('12:25'), latestAt: at('14:25'), bakedAt: at('09:00', 1),
  })
  expect(startScheduledBatch(reopened, at('12:25'))).toEqual(startScheduledBatch(scheduled(), at('12:25')))
})

test('待開工時修改配方：開工用按下開始當下的配方，建議開工時間跟著變；開工後再改就不影響', () => {
  const longer = { ...sampleRecipe(), stages: { autolyse: { minutes: 90 } } }
  const edited = saveRecipe(scheduled(), longer)
  expect(startTimes(edited.batch, at('08:00'))).toMatchObject({ suggestedAt: at('11:55'), latestAt: at('13:55') })

  const running = startScheduledBatch(edited, at('11:55'))
  expect(currentStage(running.batch, at('11:55')).minAt).toBe(at('13:25'))
  expect(saveRecipe(running, sampleRecipe()).batch).toEqual(running.batch)
})

test('排定時和待開工時修改配方，配方副本都存完整的流程設定', () => {
  const edited = saveRecipe(scheduled(), { ...sampleRecipe(), stages: { autolyse: { minutes: 90 } } })

  expect(scheduled().batch.recipe.stages).toEqual(stageSettings(sampleRecipe()))
  expect(edited.batch.recipe.stages).toEqual({ ...stageSettings(sampleRecipe()), autolyse: { minutes: 90 } })
  expect(edited.recipes[0].stages).toEqual({ autolyse: { minutes: 90 } })
})

test('待開工時修改別的配方或刪除配方，都不影響已排定的批次', () => {
  const waiting = scheduled()

  expect(saveRecipe(waiting, { ...sampleRecipe(), id: 'other', loaves: 2 }).batch).toEqual(waiting.batch)
  const removed = removeRecipe(waiting, 'sample')
  expect(batchStatus(startScheduledBatch(removed, at('12:25')).batch)).toBe('running')
})
