import { expect, test } from 'vitest'
import { calculateRecipe, sampleRecipe, withIngredients } from './index.js'

// 規格列出的範例配方克數
const sampleGrams = {
  flours: [{ name: '高筋麵粉', grams: 450 }],
  water: 325,
  levain: 100,
  salt: 10,
  addIns: [],
}

test('範例配方算出規格的基準值', () => {
  const recipe = sampleRecipe()
  const result = calculateRecipe(recipe)

  expect(recipe.loaves).toBe(1)
  expect(result.totalFlour).toBeCloseTo(500)
  expect(result.hydration).toBeCloseTo(0.75)
  expect(result.mainHydration).toBeCloseTo(0.722, 3)
  expect(result.doughWeight).toBeCloseTo(885)
  expect(result.doughPerLoaf).toBeCloseTo(885)
  expect(result.bakedWeight).toBeCloseTo(752.25)
})

test('範例配方的每樣材料是規格列出的克數', () => {
  const { ingredients } = calculateRecipe(sampleRecipe())

  expect(ingredients.flours).toEqual([{ name: '高筋麵粉', grams: expect.closeTo(450) }])
  expect(ingredients.water).toBeCloseTo(325)
  expect(ingredients.levain).toBeCloseTo(100)
  expect(ingredients.salt).toBeCloseTo(10)
  expect(ingredients.addIns).toEqual([])
})

test('加 100 g 配料：麵團總重 985，總含水率仍是 75%', () => {
  const recipe = withIngredients(sampleRecipe(), {
    ...sampleGrams,
    addIns: [{ name: '核桃', grams: 100 }],
  })
  const result = calculateRecipe(recipe)

  expect(result.doughWeight).toBeCloseTo(985)
  expect(result.hydration).toBeCloseTo(0.75)
  expect(result.ingredients.addIns).toEqual([{ name: '核桃', grams: expect.closeTo(100) }])
})

test('由克數換算比例：魯邦種 20%、鹽 2%', () => {
  const recipe = withIngredients(sampleRecipe(), sampleGrams)

  expect(recipe.levain.ratio).toBeCloseTo(0.2)
  expect(recipe.salt).toBeCloseTo(0.02)
})

test('克數不變、魯邦種含水率改為 50%：總含水率 69.4%', () => {
  const stiffLevain = { ...sampleRecipe(), levain: { ratio: 0.2, hydration: 0.5 } }
  const result = calculateRecipe(withIngredients(stiffLevain, sampleGrams))

  expect(result.hydration).toBeCloseTo(0.694, 3)
  expect(result.ingredients.water).toBeCloseTo(325)
  expect(result.ingredients.levain).toBeCloseTo(100)
})

test('總含水率 80%、麵團總重不變：粉 438、水 340、魯邦種 97、鹽 9.7', () => {
  const { doughWeight, ingredients } = calculateRecipe({ ...sampleRecipe(), hydration: 0.8 })

  expect(doughWeight).toBeCloseTo(885)
  expect(ingredients.flours[0].grams).toBeCloseTo(437.6, 1)
  expect(ingredients.water).toBeCloseTo(340.4, 1)
  expect(ingredients.levain).toBeCloseTo(97.3, 1)
  expect(ingredients.salt).toBeCloseTo(9.7, 1)
})

test('多種粉各自保有克數，每顆麵團重依顆數平分', () => {
  const twoLoaves = { ...sampleRecipe(), loaves: 2 }
  const result = calculateRecipe(withIngredients(twoLoaves, {
    ...sampleGrams,
    flours: [{ name: '高筋麵粉', grams: 360 }, { name: '全麥粉', grams: 90 }],
  }))

  expect(result.ingredients.flours).toEqual([
    { name: '高筋麵粉', grams: expect.closeTo(360) },
    { name: '全麥粉', grams: expect.closeTo(90) },
  ])
  expect(result.doughWeight).toBeCloseTo(885)
  expect(result.doughPerLoaf).toBeCloseTo(442.5)
})
