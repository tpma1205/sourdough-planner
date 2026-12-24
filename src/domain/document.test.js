import { expect, test } from 'vitest'
import {
  commitDocument, initialDocument, lostByReplacing, newerDocument, sampleRecipe, startBatch,
} from './index.js'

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

test('讀到較新的資料文件就換上，第一次讀到的也是', () => {
  const shown = { version: 4, recipes: [sampleRecipe()], batch: null }
  const received = { version: 5, recipes: [], batch: null }

  expect(newerDocument(shown, received)).toBe(received)
  expect(newerDocument(null, received)).toBe(received)
})

test('沒有更新，或較慢的回應帶著舊資料時，顯示中的資料文件不變', () => {
  const shown = { version: 5, recipes: [], batch: null }

  expect(newerDocument(shown, { version: 5, recipes: [], batch: null })).toBe(shown)
  expect(newerDocument(shown, { version: 4, recipes: [sampleRecipe()], batch: null })).toBe(shown)
})

const myRecipe = { ...sampleRecipe(), id: 'mine', name: '自己的配方' }
const synced = { version: 9, recipes: [{ ...sampleRecipe(), name: '同步的配方' }], batch: null }

test('這台裝置只有沒改過的範例配方：換成同步的資料不會失去什麼', () => {
  expect(lostByReplacing(initialDocument(), synced)).toBeNull()
})

test('換成同步的資料前，列出會失去的配方和批次', () => {
  const own = startBatch({ version: 3, recipes: [sampleRecipe(), myRecipe], batch: null }, 'mine', 1_800_000_000_000)

  expect(lostByReplacing(own, synced)).toEqual({ recipes: [myRecipe], batch: own.batch })
})

test('改過的範例配方也算自己的資料', () => {
  const edited = { ...sampleRecipe(), hydration: 0.8 }

  expect(lostByReplacing({ version: 2, recipes: [edited], batch: null }, synced)).toEqual({ recipes: [edited], batch: null })
})

test('同步的資料裡已經有一模一樣的配方和批次，就不會失去', () => {
  const own = startBatch({ version: 3, recipes: [myRecipe], batch: null }, 'mine', 1_800_000_000_000)

  expect(lostByReplacing(own, { ...own, version: 8, recipes: [...synced.recipes, myRecipe] })).toBeNull()
})
