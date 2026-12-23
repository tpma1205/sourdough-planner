import { expect, test } from 'vitest'
import {
  PART_NAMES, calculateRecipe, changeLoaves, changeMode, changedParts, followLatest, recipeFromDraft, sampleRecipe,
  startDraft,
} from './index.js'

// 編輯途中，另一台裝置把範例配方改成 latest，然後在這裡按儲存
const saveAfter = (latest, edit) => {
  const draft = startDraft(sampleRecipe())
  return recipeFromDraft(followLatest(edit(draft) ?? draft, sampleRecipe(), latest))
}

test('只改了自解的時間：另一台裝置收尾時更新的失重率留著，不會寫回舊的', () => {
  const saved = saveAfter({ ...sampleRecipe(), lossRate: 0.188 }, (draft) => {
    draft.recipe.stages.autolyse.minutes = 50
  })

  expect(saved.lossRate).toBe(0.188)
  expect(saved.stages).toEqual({ autolyse: { minutes: 50 } })
})

const grams = (recipe) => calculateRecipe(recipe).ingredients
const heavier = { ...sampleRecipe(), name: '濕一點', hydration: 0.8, salt: 0.022, lossRate: 0.188, stages: { bulk: { maxMinutes: 330 } } }

test.each(['grams', 'percent'])('什麼都還沒改：整份換成最新的配方，輸入方式不變（以 %s 輸入）', (mode) => {
  const draft = followLatest(changeMode(startDraft(sampleRecipe()), mode), sampleRecipe(), heavier)

  expect(draft.mode).toBe(mode)
  expect(changedParts(heavier, recipeFromDraft(draft))).toEqual([])
})

test('這裡改了水、另一台改成 2 顆：打好的 350 g 不會自己變成 700 g，連同 1 顆一起留著', () => {
  const draft = startDraft(sampleRecipe())
  draft.grams.water = 350
  const followed = followLatest(draft, sampleRecipe(), { ...sampleRecipe(), loaves: 2, lossRate: 0.188 })

  expect(followed.grams.water).toBe(350)
  expect(recipeFromDraft(followed)).toMatchObject({ loaves: 1, doughPerLoaf: expect.closeTo(910), lossRate: 0.188 })
})

test('這裡改成 2 顆、另一台改了鹽：顆數和材料整組用這裡的', () => {
  const saved = saveAfter({ ...sampleRecipe(), salt: 0.022 }, (draft) => changeLoaves(draft, 2))

  expect(saved.loaves).toBe(2)
  expect(saved.salt).toBeCloseTo(0.02)
  expect(grams(saved).water).toBeCloseTo(650)
})

test('改了顆數和改了材料是同一項，兩邊各改一樣也算撞到，說得出是哪一項', () => {
  const [more, wetter] = [{ ...sampleRecipe(), loaves: 2 }, { ...sampleRecipe(), hydration: 0.8 }]

  expect(changedParts(sampleRecipe(), more)).toEqual(changedParts(sampleRecipe(), wetter))
  expect(changedParts(sampleRecipe(), more).map((part) => PART_NAMES[part])).toEqual(['顆數和材料'])
})

test('兩邊都改了材料：整組用這裡的，不混成誰都沒打算做的配方', () => {
  const saved = saveAfter({ ...sampleRecipe(), doughPerLoaf: 1770, salt: 0.022 }, (draft) => { draft.grams.water = 350 })

  expect(grams(saved)).toEqual({
    flours: [{ name: '高筋麵粉', grams: expect.closeTo(450) }],
    water: expect.closeTo(350),
    levain: expect.closeTo(100),
    salt: expect.closeTo(10),
    addIns: [],
  })
})

test('階段的最短和最長時間一起保留，不會合併成最短大於最長', () => {
  const latest = { ...sampleRecipe(), stages: { bulk: { minMinutes: 200, maxMinutes: 230 }, benchRest: { minMinutes: 15 } } }
  const saved = saveAfter(latest, (draft) => { draft.recipe.stages.bulk.maxMinutes = 330 })

  expect(saved.stages).toEqual({ bulk: { maxMinutes: 330 }, benchRest: { minMinutes: 15 } })
})

test('輸入到一半空著的欄位照樣空著，其他材料的重量也還在', () => {
  const draft = startDraft(sampleRecipe())
  draft.grams.water = NaN
  draft.recipe.name = ''
  const followed = followLatest(draft, sampleRecipe(), heavier)

  expect(followed.recipe.name).toBe('')
  expect(followed.recipe.lossRate).toBe(0.188)
  expect(followed.grams).toMatchObject({ water: NaN, levain: expect.closeTo(100), salt: expect.closeTo(10) })
})

test('顆數打到一半空著時，材料克數不動，補上後照樣縮放', () => {
  const followed = followLatest(changeLoaves(startDraft(sampleRecipe()), NaN), sampleRecipe(), { ...sampleRecipe(), loaves: 2 })

  expect(followed.recipe.loaves).toBeNaN()
  expect(changeLoaves(followed, 3).grams.water).toBeCloseTo(975)
})

test('跟上最新的配方之後繼續編輯，不會動到那份配方', () => {
  const latest = { ...sampleRecipe(), lossRate: 0.188 }
  const draft = followLatest(startDraft(sampleRecipe()), sampleRecipe(), latest)
  draft.recipe.levain.hydration = 0.5
  draft.recipe.stages.autolyse.minutes = 10

  expect(latest).toEqual({ ...sampleRecipe(), lossRate: 0.188 })
})

test('列出兩份配方有哪幾項不同，換算的浮點誤差不算', () => {
  const reopened = recipeFromDraft(changeMode(changeMode(startDraft(sampleRecipe()), 'percent'), 'grams'))
  const changed = { ...sampleRecipe(), lossRate: 0.2, doughPerLoaf: 900, stages: { coldProof: { temperature: 5 } } }

  expect(changedParts(sampleRecipe(), reopened)).toEqual([])
  expect(changedParts(sampleRecipe(), changed)).toEqual(['formula', 'lossRate', 'coldProof'])
})
