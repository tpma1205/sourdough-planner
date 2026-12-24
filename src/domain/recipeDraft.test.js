import { expect, test } from 'vitest'
import {
  calculateRecipe, canChangeMode, changeDoughPerLoaf, changeLoaves, changeMode, draftProblems, formatPercent,
  recipeContent, recipeFromDraft, sampleRecipe, stageSettings, startDraft,
} from './index.js'

test('打開配方就存回去，克數和含水率都不變', () => {
  const result = calculateRecipe(recipeFromDraft(startDraft(sampleRecipe())))

  expect(result.ingredients.flours).toEqual([{ name: '高筋麵粉', grams: expect.closeTo(450) }])
  expect(result.ingredients.water).toBeCloseTo(325)
  expect(result.doughWeight).toBeCloseTo(885)
  expect(result.hydration).toBeCloseTo(0.75)
})

test('改水的克數：其他材料克數不變，麵團總重和總含水率跟著變', () => {
  const draft = startDraft(sampleRecipe())
  draft.grams.water = 350
  const result = calculateRecipe(recipeFromDraft(draft))

  expect(result.ingredients.flours[0].grams).toBeCloseTo(450)
  expect(result.ingredients.levain).toBeCloseTo(100)
  expect(result.ingredients.salt).toBeCloseTo(10)
  expect(result.doughWeight).toBeCloseTo(910)
  expect(result.hydration).toBeCloseTo(0.8) // (350 + 50) ÷ 500
})

test('改草稿不會動到原本的配方', () => {
  const recipe = sampleRecipe()
  const draft = startDraft(recipe)
  draft.recipe.levain.hydration = 0.5
  draft.grams.flours[0].grams = 0

  expect(recipe).toEqual(sampleRecipe())
})

test('改顆數：比例和每顆麵團重不變，1 顆改 2 顆得到粉 900、水 650、魯邦種 200、鹽 20', () => {
  const draft = changeLoaves(startDraft(sampleRecipe()), 2)
  const result = calculateRecipe(recipeFromDraft(draft))

  expect(draft.grams.flours).toEqual([{ name: '高筋麵粉', grams: expect.closeTo(900) }])
  expect(draft.grams.water).toBeCloseTo(650)
  expect(draft.grams.levain).toBeCloseTo(200)
  expect(draft.grams.salt).toBeCloseTo(20)
  expect(result.doughPerLoaf).toBeCloseTo(885)
  expect(result.hydration).toBeCloseTo(0.75)
})

test('重新輸入顆數的途中清空或打出 0，材料克數先不動，最後仍依原本的顆數縮放', () => {
  const cleared = changeLoaves(changeLoaves(startDraft(sampleRecipe()), 2), NaN)
  expect(cleared.grams.water).toBeCloseTo(650)

  const retyped = changeLoaves(changeLoaves(cleared, 0), 3)
  expect(retyped.grams.water).toBeCloseTo(975)
  expect(retyped.recipe.loaves).toBe(3)
})

// 以百分比編輯範例配方
const percentDraft = () => changeMode(startDraft(sampleRecipe()), 'percent')

test('改百分比時麵團總重不變：總含水率改為 80%，得到粉 438、水 340、魯邦種 97、鹽 9.7', () => {
  const draft = percentDraft()
  draft.recipe.hydration = 0.8
  const { doughWeight, ingredients } = calculateRecipe(recipeFromDraft(draft))

  expect(doughWeight).toBeCloseTo(885)
  expect(ingredients.flours[0].grams).toBeCloseTo(437.6, 1)
  expect(ingredients.water).toBeCloseTo(340.4, 1)
  expect(ingredients.levain).toBeCloseTo(97.3, 1)
  expect(ingredients.salt).toBeCloseTo(9.7, 1)
})

test('來回切換輸入方式很多次，克數和百分比都不漂移', () => {
  let draft = percentDraft()
  draft.recipe.hydration = 0.8
  for (let round = 0; round < 500; round += 1) {
    draft = changeMode(changeMode(draft, 'grams'), 'percent')
  }

  expect(draft.recipe.hydration).toBeCloseTo(0.8, 9)
  expect(draft.recipe.levain.ratio).toBeCloseTo(0.2, 9)
  expect(draft.recipe.doughPerLoaf).toBeCloseTo(885, 9)
  expect(changeMode(draft, 'grams').grams.water).toBeCloseTo(340.3846, 4) // 總粉量 885 ÷ 1.82，主麵團的水占 70%
})

test('以百分比編輯時改顆數：比例和每顆麵團重不變', () => {
  const draft = changeLoaves(percentDraft(), 2)
  const { doughPerLoaf, hydration, ingredients } = calculateRecipe(recipeFromDraft(draft))

  expect(ingredients.flours[0].grams).toBeCloseTo(900)
  expect(ingredients.water).toBeCloseTo(650)
  expect(doughPerLoaf).toBeCloseTo(885)
  expect(hydration).toBeCloseTo(0.75)
  expect(changeMode(draft, 'grams').grams.water).toBeCloseTo(650)
  expect(changeLoaves(changeMode(draft, 'grams'), 1).grams.water).toBeCloseTo(325)
})

test.each(['grams', 'percent'])('改每顆麵團重時，比例和顆數不變（以 %s 輸入）', (mode) => {
  const draft = changeDoughPerLoaf(changeMode(changeLoaves(startDraft(sampleRecipe()), 2), mode), 442.5)
  const recipe = recipeFromDraft(draft)
  const { doughWeight, hydration, ingredients } = calculateRecipe(recipe)

  expect(recipe.loaves).toBe(2)
  expect(recipe.doughPerLoaf).toBeCloseTo(442.5)
  expect(doughWeight).toBeCloseTo(885)
  expect(hydration).toBeCloseTo(0.75)
  expect(ingredients.flours[0].grams).toBeCloseTo(450)
  expect(ingredients.water).toBeCloseTo(325)
  expect(ingredients.levain).toBeCloseTo(100)
  expect(ingredients.salt).toBeCloseTo(10)
})

test.each(['grams', 'percent'])('重新輸入每顆麵團重的途中清空或打出 0，不能儲存，材料最後仍依比例縮放（以 %s 輸入）', (mode) => {
  let draft = changeMode(startDraft(sampleRecipe()), mode)
  for (const doughPerLoaf of [NaN, 0, -5]) {
    draft = changeDoughPerLoaf(draft, doughPerLoaf)
    expect(recipeFromDraft(draft).doughPerLoaf).toBe(doughPerLoaf)
    expect(draftProblems(draft).map(({ field }) => field)).toEqual(['doughPerLoaf'])
  }

  draft = changeDoughPerLoaf(draft, 442.5)
  expect(draftProblems(draft)).toEqual([])
  expect(calculateRecipe(recipeFromDraft(draft)).ingredients.water).toBeCloseTo(162.5)
})

test('有材料的重量空著時，改每顆麵團重不會弄丟其他材料的重量', () => {
  const draft = startDraft(sampleRecipe())
  draft.grams.salt = NaN
  const { grams } = changeDoughPerLoaf(draft, 900)

  expect(grams.flours[0].grams).toBeCloseTo(450)
  expect(grams.water).toBeCloseTo(325)
})

test('顆數空著時，每顆麵團重不變，也可以先改', () => {
  const draft = changeLoaves(startDraft(sampleRecipe()), NaN)
  expect(recipeFromDraft(draft).doughPerLoaf).toBeCloseTo(885)

  const halved = changeLoaves(changeDoughPerLoaf(draft, 442.5), 2)
  expect(halved.grams.water).toBeCloseTo(325)
})

// 改過的範例配方有哪些欄位不能儲存
function problemFields(change) {
  const draft = startDraft(sampleRecipe())
  change(draft)
  return draftProblems(draft).map(({ field }) => field)
}

test('範例配方可以儲存', () => {
  expect(draftProblems(startDraft(sampleRecipe()))).toEqual([])
})

test('任何重量為負都不能儲存，並指出是哪一項', () => {
  expect(problemFields((draft) => { draft.grams.water = -1 })).toEqual(['water'])
  expect(problemFields((draft) => { draft.grams.levain = -1 })).toEqual(['levain'])
  expect(problemFields((draft) => { draft.grams.salt = -0.1 })).toEqual(['salt'])
  expect(problemFields((draft) => {
    draft.grams.flours.push({ name: '全麥粉', grams: -50 })
  })).toEqual(['flours.1.grams'])
  expect(problemFields((draft) => {
    draft.grams.addIns.push({ name: '核桃', grams: -50 })
  })).toEqual(['addIns.0.grams'])
})

test('不能儲存的原因寫明是哪樣材料', () => {
  const draft = startDraft(sampleRecipe())
  draft.grams.flours.push({ name: '全麥粉', grams: -50 })

  expect(draftProblems(draft)[0].message).toBe('全麥粉的重量不能是負的')
})

test('重量是 0 可以儲存，空白不行', () => {
  expect(problemFields((draft) => { draft.grams.salt = 0 })).toEqual([])
  expect(problemFields((draft) => { draft.grams.salt = NaN })).toEqual(['salt'])
})

test('主麵團至少要有一種粉大於 0 g，否則算不出粉配比', () => {
  expect(problemFields((draft) => { draft.grams.flours[0].grams = 0 })).toEqual(['flours'])
  expect(problemFields((draft) => { draft.grams.flours = [] })).toEqual(['flours'])
})

test('顆數必須是正整數', () => {
  for (const loaves of [0, -1, 1.5, NaN]) {
    expect(problemFields((draft) => { draft.recipe.loaves = loaves })).toEqual(['loaves'])
  }
})

test('失重率在 0% 以上且小於 100%', () => {
  for (const lossRate of [-0.01, 1, NaN]) {
    expect(problemFields((draft) => { draft.recipe.lossRate = lossRate })).toEqual(['lossRate'])
  }
  for (const lossRate of [0, 0.999]) {
    expect(problemFields((draft) => { draft.recipe.lossRate = lossRate })).toEqual([])
  }
})

test('魯邦種含水率不能是負的或空白，否則魯邦種裡的水或粉會是負的', () => {
  for (const hydration of [-0.5, NaN]) {
    expect(problemFields((draft) => { draft.recipe.levain.hydration = hydration }))
      .toEqual(['levainHydration'])
  }
})

test('配方、粉和配料都要有名稱', () => {
  expect(problemFields((draft) => { draft.recipe.name = ' ' })).toEqual(['name'])
  expect(problemFields((draft) => {
    draft.grams.flours[0].name = ''
    draft.grams.addIns.push({ name: '', grams: 0 })
  })).toEqual(['flours.0.name', 'addIns.0.name'])
})

// 以百分比編輯範例配方時，不能儲存的原因
function percentProblems(change) {
  const draft = percentDraft()
  change(draft.recipe)
  return draftProblems(draft)
}
const fieldsOf = (problems) => problems.map(({ field }) => field)

test('粉配比合計必須是 100%，原因寫明目前的合計', () => {
  const rye = { name: '裸麥粉', share: 0.1 }

  expect(percentProblems((recipe) => { recipe.flours = [{ name: '高筋麵粉', share: 0.8 }, rye] }))
    .toEqual([{ field: 'flours', message: '粉配比合計要是 100%，目前是 90%' }])
  expect(fieldsOf(percentProblems((recipe) => { recipe.flours.push(rye) }))).toEqual(['flours'])
  expect(fieldsOf(percentProblems((recipe) => { recipe.flours = [] }))).toEqual(['flours'])
  expect(percentProblems((recipe) => { recipe.flours = [{ name: '高筋麵粉', share: 0.9 }, rye] })).toEqual([])
})

test('粉配比合計的浮點誤差不算錯：分成很多種粉，或由克數換算過來', () => {
  const shares = (...values) => values.map((share, index) => ({ name: `粉 ${index}`, share }))
  expect(percentProblems((recipe) => { recipe.flours = shares(0.333, 0.333, 0.334) })).toEqual([])
  expect(percentProblems((recipe) => { recipe.flours = shares(...Array(10).fill(0.1)) })).toEqual([])
  expect(fieldsOf(percentProblems((recipe) => { recipe.flours = shares(0.333, 0.333, 0.333) }))).toEqual(['flours'])

  const draft = startDraft(sampleRecipe())
  draft.grams.flours = [70, 110, 270].map((grams, index) => ({ name: `粉 ${index}`, grams }))
  expect(draftProblems(changeMode(draft, 'percent'))).toEqual([])
})

// 三種一樣重的粉以克數輸入，切換後畫面上都是 33.3%，存的是 33.333…%
function equalFlours() {
  const draft = startDraft(sampleRecipe())
  draft.grams.flours = ['高筋麵粉', '全麥粉', '裸麥粉'].map((name) => ({ name, grams: 150 }))
  return changeMode(draft, 'percent')
}

test('粉配比以畫面上的數字合計：三種 33.3% 只把一種改成 33.4%，看到的合計是 100%，可以儲存', () => {
  const draft = equalFlours()
  draft.recipe.flours[0].share = 0.334

  expect(draftProblems(draft)).toEqual([])
})

test('看到的合計是 100% 就儲存時，存的合計也剛好 100%，打的數字照存，畫面上的粉配比都不變', () => {
  const draft = equalFlours()
  draft.recipe.flours[0].share = 0.334
  const recipe = recipeFromDraft(draft)
  const { ingredients, doughWeight, mainFlour } = calculateRecipe(recipe)

  expect(recipe.flours[0].share).toBeCloseTo(0.334, 12)
  expect(recipe.flours.map(({ share }) => formatPercent(share))).toEqual(['33.4', '33.3', '33.3'])
  expect(ingredients.flours.reduce((total, { grams }) => total + grams, 0)).toBeCloseTo(mainFlour, 9)
  expect(calculateRecipe(recipeFromDraft(changeMode(draft, 'grams'))).doughWeight).toBeCloseTo(doughWeight, 9)
})

test('沒有打過的粉配比不會換成取位後的數字', () => {
  expect(recipeFromDraft(equalFlours()).flours[0].share).toBeCloseTo(1 / 3, 12)

  // 25.02、24.98、24.96 看到的都是 25%，另一種打 25%：多出來和不足的互相抵掉，不必全部變成 25%
  const draft = percentDraft()
  draft.recipe.flours = [0.2502, 0.2498, 0.2496, 0.25].map((share, index) => ({ name: `粉 ${index}`, share }))
  const shares = recipeFromDraft(draft).flours.map(({ share }) => share)
  expect(shares[0]).toBeCloseTo(0.2502, 12)
  expect(shares.map(formatPercent)).toEqual(['25', '25', '25', '25'])
  expect(shares.reduce((total, share) => total + share, 0)).toBeCloseTo(1, 12)
  expect(shares[1]).toBeLessThan(0.25)
})

test('粉配比合計不對時，原因裡的合計也是畫面上看到的數字相加', () => {
  const draft = equalFlours()
  draft.recipe.flours[0].share = 0.5

  expect(draftProblems(draft)).toEqual([{ field: 'flours', message: '粉配比合計要是 100%，目前是 116.6%' }])
})

test('百分比和名稱空著或是負的都不能儲存，並指出是哪一項', () => {
  expect(percentProblems((recipe) => { recipe.salt = NaN })).toEqual([{ field: 'salt', message: '請填寫鹽的百分比' }])
  expect(percentProblems((recipe) => { recipe.salt = -0.02 }))
    .toEqual([{ field: 'salt', message: '鹽的百分比不能是負的' }])
  expect(fieldsOf(percentProblems((recipe) => { recipe.hydration = NaN }))).toEqual(['hydration'])
  expect(fieldsOf(percentProblems((recipe) => { recipe.hydration = -0.1 }))).toEqual(['hydration'])
  expect(fieldsOf(percentProblems((recipe) => { recipe.levain.ratio = -0.1 }))).toEqual(['levain'])
  expect(fieldsOf(percentProblems((recipe) => { recipe.levain.hydration = NaN }))).toEqual(['levainHydration'])
  expect(fieldsOf(percentProblems((recipe) => { recipe.addIns = [{ name: '核桃', ratio: NaN }] })))
    .toEqual(['addIns.0.ratio'])
  expect(percentProblems((recipe) => { recipe.flours = [{ name: '高筋麵粉', share: NaN }] }))
    .toEqual([{ field: 'flours.0.share', message: '請填寫高筋麵粉的粉配比' }])
  expect(fieldsOf(percentProblems((recipe) => {
    recipe.flours = [{ name: '高筋麵粉', share: 1.1 }, { name: '', share: -0.1 }]
  }))).toEqual(['flours.1.name', 'flours.1.share'])
})

test('魯邦種的粉多過總粉量時，主麵團的粉會小於 0，不能儲存並說明原因', () => {
  // 魯邦種 210%、含水率 100%：裡面的粉是總粉量的 105%
  const problems = percentProblems((recipe) => { recipe.levain.ratio = 2.1; recipe.hydration = 1.2 })

  expect(fieldsOf(problems)).toEqual(['levain'])
  expect(problems[0].message).toContain('主麵團沒有粉')
  // 剛好用完也不行，和以克數輸入時至少要有一種粉大於 0 g 一致
  expect(fieldsOf(percentProblems((recipe) => { recipe.levain.ratio = 2; recipe.hydration = 1.2 }))).toEqual(['levain'])
})

test('魯邦種的水多過麵團所有的水時，主麵團的水會小於 0，不能儲存並說明原因', () => {
  // 魯邦種 20%、含水率 100%：裡面的水是總粉量的 10%
  const problems = percentProblems((recipe) => { recipe.hydration = 0.09 })

  expect(fieldsOf(problems)).toEqual(['hydration'])
  expect(problems[0].message).toContain('主麵團的水')
  expect(percentProblems((recipe) => { recipe.hydration = 0.11 })).toEqual([])
})

test('主麵團不另外加水可以儲存，由克數換算過來也一樣', () => {
  for (const levain of [70, 100, 110, 330]) {
    const draft = startDraft(sampleRecipe())
    Object.assign(draft.grams, { water: 0, levain })
    expect(draftProblems(changeMode(draft, 'percent'))).toEqual([])
  }
})

test('每顆麵團重不合理時，不會另外說主麵團的粉或水小於 0', () => {
  for (const doughPerLoaf of [NaN, 0, -5]) {
    expect(fieldsOf(percentProblems((recipe) => { recipe.doughPerLoaf = doughPerLoaf }))).toEqual(['doughPerLoaf'])
  }
})

test('換算會弄丟輸入的草稿不能切換輸入方式，原本的輸入都留著', () => {
  const blank = startDraft(sampleRecipe())
  blank.grams.salt = NaN
  expect(canChangeMode(blank)).toBe(false)
  expect(changeMode(blank, 'percent')).toEqual(blank)

  const incomplete = percentDraft()
  incomplete.recipe.flours[0].share = 0.9
  expect(canChangeMode(incomplete)).toBe(false)
  expect(changeMode(incomplete, 'grams')).toEqual(incomplete)

  expect(canChangeMode(changeLoaves(percentDraft(), 0))).toBe(false)
})

test('只是還沒填名稱或失重率時，仍可以切換輸入方式', () => {
  const draft = startDraft(sampleRecipe())
  draft.recipe.name = ''
  draft.recipe.lossRate = NaN
  draft.grams.addIns.push({ name: '', grams: 50 })

  expect(canChangeMode(draft)).toBe(true)
  expect(changeMode(draft, 'percent').recipe.addIns).toEqual([{ name: '', ratio: expect.closeTo(0.1) }])
})

test('只切換輸入方式不算改過配方，真的改了才算', () => {
  const recipe = sampleRecipe()
  const contentOf = (draft) => recipeContent(recipeFromDraft(draft))
  const original = contentOf(startDraft(recipe))

  let draft = startDraft(recipe)
  for (const mode of ['percent', 'grams', 'percent']) {
    draft = changeMode(draft, mode)
    expect(contentOf(draft)).toBe(original)
  }

  draft.recipe.salt = 0.021
  expect(contentOf(draft)).not.toBe(original)
  draft.recipe.salt = NaN
  expect(contentOf(draft)).not.toBe(original)
})

test('拿草稿換算出配方之後繼續編輯，不會改到那份配方', () => {
  const draft = percentDraft()
  const recipe = recipeFromDraft(draft)
  draft.recipe.flours[0].share = 0.5
  draft.recipe.levain.ratio = 0.5
  draft.recipe.addIns.push({ name: '核桃', ratio: 0.1 })

  expect(recipe.flours).toEqual([{ name: '高筋麵粉', share: expect.closeTo(1) }])
  expect(recipe.levain.ratio).toBeCloseTo(0.2)
  expect(recipe.addIns).toEqual([])
})

test.each(['grams', 'percent'])('改過流程設定後切換輸入方式再儲存：設定都在，只存改過的部分（最後以 %s 輸入）', (mode) => {
  let draft = startDraft({ ...sampleRecipe(), stages: { autolyse: { minutes: 45 } } })
  draft.recipe.stages.foldRest.count = 3
  for (const next of ['percent', 'grams', mode]) draft = changeMode(draft, next)

  expect(draft.recipe.stages).toEqual(stageSettings({
    stages: { autolyse: { minutes: 45 }, foldRest: { count: 3 } },
  }))
  expect(recipeFromDraft(draft).stages).toEqual({ autolyse: { minutes: 45 }, foldRest: { count: 3 } })
})

test('流程設定還空著時也能切換輸入方式，空著的欄位照樣空著', () => {
  const draft = startDraft(sampleRecipe())
  draft.recipe.stages.autolyse.minutes = NaN
  const switched = changeMode(draft, 'percent')

  expect(switched.mode).toBe('percent')
  expect(switched.recipe.stages.autolyse.minutes).toBeNaN()
})
