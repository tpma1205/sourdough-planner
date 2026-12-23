import { expect, test } from 'vitest'
import {
  adjustStage, applyChanges, commitDocument, completeStage, currentStage, endBatch, initialDocument, onSeenBatch,
  onSeenStage, startBatch, undoStage, undoTarget,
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

  expect(currentStage(saveThenApply(seen, [complete, add]).batch, START + 60 * MINUTE).remaining).toBe(30 * MINUTE)
})

test('加 5 分鐘還在存的時候按完成：先加再完成，兩個都算', () => {
  const seen = running()
  const add = press(seen, (document) => adjustStage(document, 5, START))
  const complete = press(seen, (document) => completeStage(document, START + 60 * MINUTE))

  const saved = saveThenApply(seen, [add, complete])
  expect(currentStage(saved.batch, START + 60 * MINUTE)).toMatchObject({ name: '加鹽前靜置', startedAt: START + 60 * MINUTE })
  expect(currentStage(undoStage(saved).batch, START + 60 * MINUTE).remaining).toBe(5 * MINUTE)
})

// 在畫面還顯示 seen 時按下復原，pending 是自己按了還沒存好的
const undoAfter = (seen, pending) => onSeenStage(undoTarget(seen, pending), undoStage)

test('完成還在存的時候按復原：退回的就是剛按的完成', () => {
  const seen = completeStage(running(), START + 60 * MINUTE)
  const complete = press(seen, (document) => completeStage(document, START + 90 * MINUTE))

  const undone = saveThenApply(seen, [complete, undoAfter(seen, [complete])])

  expect(undone.batch).toEqual(seen.batch)
})

test('連按兩下復原只退一個階段，先按了完成也一樣', () => {
  const seen = completeStage(completeStage(running(), START + 60 * MINUTE), START + 90 * MINUTE)
  const undo = undoAfter(seen, [])
  expect(saveThenApply(seen, [undo, undoAfter(seen, [undo])]).batch.completions).toHaveLength(1)

  const complete = press(seen, (document) => completeStage(document, START + 120 * MINUTE))
  const undoComplete = undoAfter(seen, [complete])
  const all = [complete, undoComplete, undoAfter(seen, [complete, undoComplete])]
  expect(saveThenApply(seen, all).batch).toEqual(seen.batch)
})

test('按下復原後才知道另一台裝置已經換了階段：不會退回別的完成', () => {
  const seen = completeStage(running(), START + 60 * MINUTE)
  const latest = completeStage(seen, START + 90 * MINUTE)

  expect(undoAfter(seen, [])(latest)).toBe(latest)
})

test('批次已經結束，還沒輪到的修改就不套用', () => {
  const seen = running()
  const end = press(seen, endBatch)
  const add = press(seen, (document) => adjustStage(document, 5, START))

  expect(saveThenApply(seen, [end, add]).batch).toBeNull()
})

test('另一台裝置剛按了完成，已經確認的放棄批次仍然算', () => {
  const seen = running()
  const latest = completeStage(seen, START + 60 * MINUTE)

  expect(onSeenBatch(seen.batch, endBatch)(latest).batch).toBeNull()
})

test('確認放棄的是看到的那個批次：在別處已經換成另一個批次時，不會放棄新的', () => {
  const seen = running()
  const latest = startBatch(endBatch(seen), 'sample', START + 90 * MINUTE)

  expect(onSeenBatch(seen.batch, endBatch)(latest)).toBe(latest)
})

test('確認放棄時批次已經在別處結束：沒有東西要改', () => {
  const seen = running()
  const latest = endBatch(seen)

  expect(onSeenBatch(seen.batch, endBatch)(latest)).toBe(latest)
})
