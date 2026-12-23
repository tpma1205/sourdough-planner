// 批次：只保存使用者做過的事，倒數與預估都由它加上「現在」算出。
import { stagesOf } from './stages.js'

const MINUTE = 60_000

export function startBatch(document, recipeId, now) {
  const recipe = document.recipes.find(({ id }) => id === recipeId)
  return { ...document, batch: { recipe, startedAt: now, completions: [] } }
}

export function completeStage(document, now) {
  const { batch } = document
  return { ...document, batch: { ...batch, completions: [...batch.completions, { at: now }] } }
}

export function currentStage(batch, now) {
  const stage = stagesOf(batch.recipe)[batch.completions.length]
  if (!stage) return null

  const { inBulk, minMinutes, maxMinutes, ...rest } = stage
  const levainAddedAt = batch.completions[0]?.at
  const startedAt = stage.key === 'bulk' ? levainAddedAt : batch.completions.at(-1)?.at ?? batch.startedAt
  const minAt = startedAt + minMinutes * MINUTE
  const maxAt = maxMinutes === null ? null : startedAt + maxMinutes * MINUTE

  return {
    ...rest,
    startedAt,
    minAt,
    maxAt,
    remaining: minAt - now,
    bulkElapsed: inBulk ? now - levainAddedAt : null,
  }
}
