import { expect, test } from 'vitest'
import {
  PART_NAMES, calculateRecipe, changeLoaves, changeMode, clashingParts, editedParts, markSaved, receiveRecipe,
  recipeFromDraft, sampleRecipe, startEditing,
} from './index.js'

// 打開範例配方並改了一些；edit 直接改草稿，或回傳新的草稿
const edited = (edit = () => {}) => {
  const editing = startEditing(sampleRecipe())
  return { ...editing, draft: edit(editing.draft) ?? editing.draft }
}

// 編輯途中，另一台裝置把範例配方改成 latest，然後在這裡按儲存
const saveAfter = (latest, edit) => recipeFromDraft(receiveRecipe(edited(edit), latest).draft)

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
  const editing = receiveRecipe(edited((draft) => changeMode(draft, mode)), heavier)

  expect(editing.draft.mode).toBe(mode)
  expect(editedParts(editing)).toEqual([])
  expect(recipeFromDraft(editing.draft)).toMatchObject({ name: '濕一點', hydration: expect.closeTo(0.8), lossRate: 0.188 })
})

test('這裡改了水、另一台改成 2 顆：打好的 350 g 不會自己變成 700 g，連同 1 顆一起留著', () => {
  const editing = edited((draft) => { draft.grams.water = 350 })
  const { draft } = receiveRecipe(editing, { ...sampleRecipe(), loaves: 2, lossRate: 0.188 })

  expect(draft.grams.water).toBe(350)
  expect(recipeFromDraft(draft)).toMatchObject({ loaves: 1, doughPerLoaf: expect.closeTo(910), lossRate: 0.188 })
})

test('這裡改成 2 顆、另一台改了鹽：顆數和材料整組用這裡的', () => {
  const saved = saveAfter({ ...sampleRecipe(), salt: 0.022 }, (draft) => changeLoaves(draft, 2))

  expect(saved.loaves).toBe(2)
  expect(saved.salt).toBeCloseTo(0.02)
  expect(grams(saved).water).toBeCloseTo(650)
})

const clashes = (editing) => clashingParts(editing).map((part) => PART_NAMES[part])

test('兩邊都改了同一項才算撞到：說得出是哪一項，顆數和材料是同一項', () => {
  const wetter = edited((draft) => {
    draft.grams.water = 350
    draft.recipe.name = '濕一點'
  })

  expect(clashes(wetter)).toEqual([])
  expect(clashes(receiveRecipe(wetter, { ...sampleRecipe(), lossRate: 0.188 }))).toEqual([])
  expect(clashes(receiveRecipe(wetter, { ...sampleRecipe(), loaves: 2, lossRate: 0.188 }))).toEqual(['顆數和材料'])
})

test('撞到的項目一直記著，之後又改了別項也在；改回和最新的一樣就不算', () => {
  const twice = [{ ...sampleRecipe(), lossRate: 0.188 }, { ...sampleRecipe(), name: '另一個名字', lossRate: 0.188 }]
    .reduce(receiveRecipe, edited((draft) => { draft.recipe.lossRate = 0.2 }))
  expect(clashes(twice)).toEqual(['失重率'])

  twice.draft.recipe.lossRate = 0.188
  expect(clashes(twice)).toEqual([])
})

test('儲存後從存好的配方重新算起：沒有改過的，也沒有撞到的', () => {
  const editing = receiveRecipe(
    edited((draft) => { draft.recipe.lossRate = 0.2 }), { ...sampleRecipe(), lossRate: 0.188 },
  )
  const saved = markSaved(editing, recipeFromDraft(editing.draft))
  expect(editedParts(saved)).toEqual([])

  saved.draft.recipe.lossRate = 0.21
  expect(editedParts(saved)).toEqual(['lossRate'])
  expect(clashes(saved)).toEqual([])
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
  const { draft } = receiveRecipe(edited(({ grams: typed, recipe }) => {
    typed.water = NaN
    recipe.name = ''
  }), heavier)

  expect(draft.recipe.name).toBe('')
  expect(draft.recipe.lossRate).toBe(0.188)
  expect(draft.grams).toMatchObject({ water: NaN, levain: expect.closeTo(100), salt: expect.closeTo(10) })
})

test('顆數打到一半空著時，材料克數不動，補上後照樣縮放', () => {
  const { draft } = receiveRecipe(edited((typed) => changeLoaves(typed, NaN)), { ...sampleRecipe(), loaves: 2 })

  expect(draft.recipe.loaves).toBeNaN()
  expect(changeLoaves(draft, 3).grams.water).toBeCloseTo(975)
})

test('跟上最新的配方之後繼續編輯，不會動到那份配方', () => {
  const latest = { ...sampleRecipe(), lossRate: 0.188 }
  const { draft } = receiveRecipe(edited(), latest)
  draft.recipe.levain.hydration = 0.5
  draft.recipe.stages.autolyse.minutes = 10

  expect(latest).toEqual({ ...sampleRecipe(), lossRate: 0.188 })
})

test('列出這裡改過哪幾項，換算的浮點誤差不算', () => {
  expect(editedParts(edited((draft) => changeMode(changeMode(draft, 'percent'), 'grams')))).toEqual([])
  expect(editedParts(edited((draft) => {
    draft.recipe.lossRate = 0.2
    draft.recipe.stages.coldProof.temperature = 5
    return changeLoaves(draft, 2)
  }))).toEqual(['formula', 'lossRate', 'coldProof'])
})
