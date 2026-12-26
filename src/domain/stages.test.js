import { expect, test } from 'vitest'
import {
  copyRecipe, currentStage, draftProblems, endBatch, foldTimeWarning, initialDocument, recipeFromDraft, sampleRecipe,
  saveRecipe, stageSettings, stageSummary, startBatch, startDraft,
} from './index.js'

test('配方沒有存流程設定時用規格的預設值', () => {
  expect(stageSettings(sampleRecipe())).toEqual({
    autolyse: { minutes: 60 },
    saltRest: { minutes: 30 },
    foldRest: { minutes: 30, count: 4 },
    bulk: { minMinutes: 240, maxMinutes: 300, minTemperature: 24, maxTemperature: 28 },
    benchRest: { minMinutes: 20, maxMinutes: 30 },
    coldProof: { minMinutes: 720, maxMinutes: 960, temperature: 4 },
    coveredBake: { minutes: 20, temperature: 250 },
    openBake: { minutes: 20, temperature: 230 },
    cooling: { minMinutes: 60 },
  })
})

test('配方存了部分設定時，沒存的仍用預設值', () => {
  const settings = stageSettings({ ...sampleRecipe(), stages: { foldRest: { count: 2 } } })

  expect(settings.foldRest).toEqual({ minutes: 30, count: 2 })
  expect(settings.autolyse).toEqual({ minutes: 60 })
})

// 打開配方、改流程設定、存回去
function edited(change, recipe = sampleRecipe()) {
  const draft = startDraft(recipe)
  change(draft.recipe.stages)
  return recipeFromDraft(draft)
}

test('編輯流程設定：改過的部分存進配方，其他階段仍是預設值', () => {
  const recipe = edited((stages) => {
    stages.autolyse.minutes = 45
    stages.foldRest.count = 3
    stages.coldProof.maxMinutes = 1200
    stages.bulk.minTemperature = 22
  })

  expect(recipe.stages).toEqual({
    autolyse: { minutes: 45 },
    foldRest: { count: 3 },
    coldProof: { maxMinutes: 1200 },
    bulk: { minTemperature: 22 },
  })
  expect(stageSettings(recipe).coldProof).toEqual({ minMinutes: 720, maxMinutes: 1200, temperature: 4 })
})

test('還原預設流程：改過的都清掉，之後的配方也不受先前的修改影響', () => {
  const recipe = edited((stages) => { stages.autolyse.minutes = 45 })
  const draft = startDraft(recipe)
  draft.recipe.stages = stageSettings({})

  expect(recipeFromDraft(draft).stages).toEqual({})
  expect(stageSettings(recipeFromDraft(draft)).autolyse).toEqual({ minutes: 60 })
})

// 改了流程設定之後不能儲存的原因
function problemsAfter(change) {
  const draft = startDraft(sampleRecipe())
  change(draft.recipe.stages)
  return draftProblems(draft)
}

test('最短時間大於最長時間時不能儲存，並說明是哪個階段；相等可以', () => {
  expect(problemsAfter((stages) => { stages.coldProof.minMinutes = 1000 })).toEqual([
    { field: 'stages.coldProof.minMinutes', message: '冷藏發酵的最短時間不能大於最長時間' },
  ])
  expect(problemsAfter((stages) => { stages.benchRest.minMinutes = 30 })).toEqual([])
})

test('時間、溫度和折疊次數不能空白，時間不能是負的', () => {
  expect(problemsAfter((stages) => {
    stages.autolyse.minutes = NaN
    stages.saltRest.minutes = -5
    stages.coldProof.temperature = NaN
  })).toEqual([
    { field: 'stages.autolyse.minutes', message: '請填寫自解的時間' },
    { field: 'stages.saltRest.minutes', message: '加鹽前靜置的時間不能是負的' },
    { field: 'stages.coldProof.temperature', message: '請填寫冷藏發酵的溫度' },
  ])
})

test('折疊次數是 0 到 20 的整數', () => {
  for (const count of [-1, 1.5, NaN, 21, 400_000, 4_444_444_444]) {
    expect(problemsAfter((stages) => { stages.foldRest.count = count })).toEqual([
      { field: 'stages.foldRest.count', message: '折疊次數要是 0 到 20 的整數' },
    ])
  }
  for (const count of [0, 20]) {
    expect(problemsAfter((stages) => { stages.foldRest.count = count })).toEqual([])
  }
})

test('每個階段的時間最多 7 天', () => {
  const sevenDays = 7 * 24 * 60
  expect(problemsAfter((stages) => {
    stages.autolyse.minutes = sevenDays + 1
    stages.coldProof.maxMinutes = 1e20
  })).toEqual([
    { field: 'stages.autolyse.minutes', message: '自解的時間不能超過 7 天' },
    { field: 'stages.coldProof.maxMinutes', message: '冷藏發酵的最長時間不能超過 7 天' },
  ])
  expect(problemsAfter((stages) => { stages.coldProof.maxMinutes = sevenDays })).toEqual([])
})

test('基礎發酵的最低溫度不能高於最高溫度', () => {
  expect(problemsAfter((stages) => { stages.bulk.minTemperature = 30 })).toEqual([
    { field: 'stages.bulk.minTemperature', message: '基礎發酵的最低溫度不能高於最高溫度' },
  ])
})

test('加鹽前靜置加上所有折疊前靜置，超過基礎發酵的最短時間時警告，但仍可儲存', () => {
  const draft = startDraft(sampleRecipe())
  const { stages } = draft.recipe
  expect(foldTimeWarning(stages)).toBeNull() // 30 + 4 × 30 分，不到 4 小時

  stages.foldRest.count = 7 // 剛好 4 小時
  expect(foldTimeWarning(stages)).toBeNull()

  stages.foldRest.count = 8
  expect(foldTimeWarning(stages))
    .toBe('加鹽前靜置加上 8 次折疊前靜置共 4 小時 30 分，已超過基礎發酵的最短時間 4 小時。')
  expect(draftProblems(draft)).toEqual([])
})

test('進行中的批次不受流程修改影響，下一個批次才採用', () => {
  const running = startBatch(initialDocument(), 'sample', 0)
  const saved = saveRecipe(running, edited((stages) => { stages.autolyse.minutes = 45 }))
  expect(currentStage(saved.batch, 0).remaining).toBe(60 * 60_000)

  const next = startBatch(endBatch(saved), 'sample', 0)
  expect(currentStage(next.batch, 0).remaining).toBe(45 * 60_000)
})

test('複製配方時一併複製流程設定，之後各改各的', () => {
  const document = saveRecipe(initialDocument(), edited((stages) => { stages.foldRest.count = 2 }))
  const copied = copyRecipe(document, 'sample', 'copy')
  const changed = saveRecipe(copied, edited((stages) => { stages.foldRest.count = 6 }, copied.recipes[1]))

  expect(changed.recipes.map((recipe) => stageSettings(recipe).foldRest.count)).toEqual([2, 6])
})

test('每個階段的設定寫成一行：時間範圍、次數和溫度', () => {
  const summaries = Object.entries(stageSettings(sampleRecipe())).map(([stage, settings]) => stageSummary(stage, settings))

  expect(summaries).toEqual([
    '60 分', '30 分', '30 分・4 次', '4–5 小時・24–28°C', '20–30 分', '12–16 小時・4°C', '20 分・250°C', '20 分・230°C', '至少 60 分',
  ])
})

test('一行的設定：最短和最長一樣時只寫一次，還空著的寫 —', () => {
  expect(stageSummary('benchRest', { minMinutes: 30, maxMinutes: 30 })).toBe('30 分')
  expect(stageSummary('coldProof', { minMinutes: NaN, maxMinutes: 960, temperature: NaN })).toBe('—–16 小時・—°C')
})
