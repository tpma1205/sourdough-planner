import { expect, test } from 'vitest'
import { sampleRecipe, stageSettings } from './index.js'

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
