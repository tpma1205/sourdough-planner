import { expect, test } from 'vitest'
import { listIngredients, sampleRecipe } from './index.js'

test('依秤料順序列出材料，克數已照顯示規則取位', () => {
  const recipe = {
    ...sampleRecipe(),
    hydration: 0.8,
    flours: [{ name: '高筋麵粉', share: 0.8 }, { name: '全麥粉', share: 0.2 }],
  }

  // 規格的基準值：粉 438、水 340、魯邦種 97、鹽 9.7
  expect(listIngredients(recipe)).toEqual([
    { key: 'flour', name: '高筋麵粉', grams: '350' },
    { key: 'flour', name: '全麥粉', grams: '88' },
    { key: 'water', name: '水', grams: '340' },
    { key: 'levain', name: '魯邦種', grams: '97' },
    { key: 'salt', name: '鹽', grams: '9.7' },
  ])
})

test('配料列在最後', () => {
  const recipe = { ...sampleRecipe(), doughPerLoaf: 985, addIns: [{ name: '核桃', ratio: 0.2 }] }

  expect(listIngredients(recipe).at(-1)).toEqual({ key: 'addIn', name: '核桃', grams: '100' })
})
