import { expect, test } from 'vitest'
import { commitDocument, initialDocument, sampleRecipe } from './index.js'

test('第一次打開的資料文件有範例配方，沒有批次', () => {
  const document = initialDocument()

  expect(document.recipes).toEqual([sampleRecipe()])
  expect(document.batch).toBeNull()
})

test('還沒有存過資料時可以直接寫入', () => {
  const { saved, document } = commitDocument(null, initialDocument())

  expect(saved).toBe(true)
  expect(document).toEqual({ ...initialDocument(), version: 1 })
})

test('帶著最新版本號寫入：接受並遞增版本號', () => {
  const current = { version: 4, recipes: [sampleRecipe()], batch: null }
  const result = commitDocument(current, { ...current, recipes: [] })

  expect(result).toEqual({ saved: true, document: { version: 5, recipes: [], batch: null } })
})

test('帶著舊版本號寫入：拒絕並回傳最新資料', () => {
  const read = { version: 4, recipes: [sampleRecipe()], batch: null }
  const latest = commitDocument(read, { ...read, recipes: [] }).document

  expect(commitDocument(latest, read)).toEqual({ saved: false, document: latest })
})
