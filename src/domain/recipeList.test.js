import { expect, test } from 'vitest'
import {
  copyRecipe, draftProblems, initialDocument, newRecipe, removeRecipe, sampleRecipe, saveRecipe, startDraft,
} from './index.js'

const names = (document) => document.recipes.map(({ name }) => name)

test('新配方有預設名稱和份量，不必改就能儲存', () => {
  const recipe = newRecipe('a')

  expect(recipe.id).toBe('a')
  expect(recipe.name).toBe('新配方')
  expect(draftProblems(startDraft(recipe))).toEqual([])
})

test('儲存新配方：加在清單最後，其他資料不變', () => {
  const document = { version: 3, recipes: [sampleRecipe()], batch: { startedAt: 1 } }
  const saved = saveRecipe(document, newRecipe('a'))

  expect(saved).toEqual({ ...document, recipes: [sampleRecipe(), newRecipe('a')] })
})

test('儲存既有的配方：原位置換成新內容', () => {
  const document = saveRecipe(initialDocument(), newRecipe('a'))
  const saved = saveRecipe(document, { ...sampleRecipe(), name: '週末麵包' })

  expect(names(saved)).toEqual(['週末麵包', '新配方'])
})

test('複製配方：內容相同，用新的 id 和看得出是複本的名稱，放在原配方後面', () => {
  const document = saveRecipe(initialDocument(), newRecipe('a'))
  const copied = copyRecipe(document, 'sample', 'b')

  expect(names(copied)).toEqual(['範例配方', '範例配方（複本）', '新配方'])
  expect(copied.recipes[1]).toEqual({ ...sampleRecipe(), id: 'b', name: '範例配方（複本）' })
})

test('刪除配方：可以刪到一份都不剩，之後仍能新增', () => {
  const empty = removeRecipe(initialDocument(), 'sample')

  expect(empty.recipes).toEqual([])
  expect(names(saveRecipe(empty, newRecipe('a')))).toEqual(['新配方'])
})

test('要複製或刪除的配方已經在別處刪掉：沒有東西要改，資料文件原樣回傳', () => {
  const document = initialDocument()

  expect(copyRecipe(document, 'gone', 'b')).toBe(document)
  expect(removeRecipe(document, 'gone')).toBe(document)
})
