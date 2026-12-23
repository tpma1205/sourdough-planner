import { expect, test } from 'vitest'
import {
  adjustStage, applyChanges, commitDocument, completeStage, currentStage, endBatch, initialDocument, onSeenStage,
  startBatch,
} from './index.js'

const MINUTE = 60_000
const START = 1_800_000_000_000

const running = () => commitDocument(null, startBatch(initialDocument(), 'sample', START)).document
const press = (seen, change) => onSeenStage(seen.batch, change)
// 第一次按下馬上送出；存檔期間再按的，等存好後才一起套用
const saveThenApply = (document, [first, ...waiting]) => (
  applyChanges(commitDocument(document, first(document)).document, waiting)
)

test('存檔中再按的加 5 分鐘都算：快按三次共加 15 分鐘', () => {
  const seen = running()
  const add = press(seen, (document) => adjustStage(document, 5, START))

  const { batch } = saveThenApply(seen, [add, add, add])

  expect(currentStage(batch, START).remaining).toBe(75 * MINUTE)
})

test('存檔中再按一次完成：只前進一個階段，也沒有東西要再存', () => {
  const seen = running()
  const complete = press(seen, (document) => completeStage(document, START + 60 * MINUTE))
  const saved = commitDocument(seen, complete(seen)).document

  expect(saved.batch.completions).toHaveLength(1)
  expect(applyChanges(saved, [complete])).toBe(saved)
})

test('完成還在存的時候按加 5 分鐘：那是按給上一個階段的，不會加到下一個階段', () => {
  const seen = running()
  const complete = press(seen, (document) => completeStage(document, START + 60 * MINUTE))
  const add = press(seen, (document) => adjustStage(document, 5, START + 60 * MINUTE))

  expect(saveThenApply(seen, [complete, add]).batch.adjustment).toBe(0)
})

test('加 5 分鐘還在存的時候按完成：先加再完成，兩個都算', () => {
  const seen = running()
  const add = press(seen, (document) => adjustStage(document, 5, START))
  const complete = press(seen, (document) => completeStage(document, START + 60 * MINUTE))

  expect(saveThenApply(seen, [add, complete]).batch.completions).toEqual([
    { at: START + 60 * MINUTE, adjustment: 5 * MINUTE },
  ])
})

test('批次已經結束，還沒輪到的修改就不套用', () => {
  const seen = running()
  const end = press(seen, endBatch)
  const add = press(seen, (document) => adjustStage(document, 5, START))

  expect(saveThenApply(seen, [end, add]).batch).toBeNull()
})
