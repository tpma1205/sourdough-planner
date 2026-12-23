import { expect, test } from 'vitest'
import {
  bakedWeightProblem,
  completeStage, finishBatch, formatPercent, initialDocument, originalRecipe, removeRecipe, sampleRecipe,
  startBatch,
} from './index.js'

const NOW = Date.UTC(2026, 0, 6, 10)

// 冷卻已完成、還沒結束的批次。範例配方每顆麵團重 885 g，失重率 15%
const cooled = (document = initialDocument()) => (
  Array(12).fill(NOW).reduce(completeStage, startBatch(document, 'sample', NOW))
)

test('每顆麵團重 885 g、實際 760 g：配方的失重率更新為 14.1%，同時清掉批次', () => {
  const { recipes, batch } = finishBatch(cooled(), 760)

  expect(formatPercent(recipes[0].lossRate)).toBe('14.1')
  expect(batch).toBeNull()
})

test('略過不填：配方不變，直接清掉批次', () => {
  expect(finishBatch(cooled(), null)).toEqual(initialDocument())
})

test('以批次開始當下的每顆麵團重計算，只更新原配方的失重率，之後改過的內容和其他配方都不動', () => {
  const edited = { ...sampleRecipe(), name: '改過的配方', doughPerLoaf: 1000, hydration: 0.8, lossRate: 0.2 }
  const other = { ...sampleRecipe(), id: 'other' }

  const { recipes } = finishBatch({ ...cooled(), recipes: [other, edited] }, 760)

  expect(recipes).toEqual([other, { ...edited, lossRate: expect.closeTo(0.1412, 4) }])
})

test('原配方已刪除：找不到可以更新的配方，結束批次也不會把它加回來', () => {
  expect(originalRecipe(cooled())).toEqual(sampleRecipe())

  const deleted = removeRecipe(cooled(), 'sample')
  expect(originalRecipe(deleted)).toBeNull()
  expect(finishBatch(deleted, 760)).toEqual({ ...initialDocument(), recipes: [] })
})

test('實際重量必須大於 0 且不超過每顆麵團重，否則說明原因', () => {
  const problem = (bakedPerLoaf) => bakedWeightProblem(cooled().batch, bakedPerLoaf)

  expect(problem(760)).toBeNull()
  expect(problem(0.1)).toBeNull()
  expect(problem(885)).toBeNull()
  expect(problem(0)).toBe('每顆實際重量要大於 0 g')
  expect(problem(-760)).toBe('每顆實際重量要大於 0 g')
  expect(problem(886)).toBe('每顆實際重量不能超過每顆麵團重 885 g')
  expect(problem(NaN)).toBe('每顆實際重量要填數字')
})

test('每顆麵團重有小數時以畫面上的整數克比較，失重率不會變成負的', () => {
  const recipes = [{ ...sampleRecipe(), doughPerLoaf: 884.6 }] // 畫面顯示 885 g
  const document = cooled({ ...initialDocument(), recipes })

  expect(bakedWeightProblem(document.batch, 885)).toBeNull()
  expect(finishBatch(document, 885).recipes[0].lossRate).toBe(0)
  expect(bakedWeightProblem(document.batch, 886)).toBe('每顆實際重量不能超過每顆麵團重 885 g')
})
