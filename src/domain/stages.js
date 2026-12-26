// 階段：流程固定，不能新增、刪除或調換，每份配方只能改時間、溫度和折疊次數。
import { formatDuration, formatHours } from './format.js'
import { MINUTE } from './time.js'

// 規格的預設流程，時間是分鐘、溫度是 °C。
//   minutes                          固定時間
//   minMinutes / maxMinutes          時間範圍；只有 minMinutes 表示沒有最長時間
//   temperature                      建議溫度；有範圍的是 minTemperature / maxTemperature
const DEFAULT_STAGES = {
  autolyse: { minutes: 60 },
  saltRest: { minutes: 30 },
  foldRest: { minutes: 30, count: 4 },
  // 整段基礎發酵：時間從加魯邦種的完成起算，溫度適用橫跨的每個階段
  bulk: { minMinutes: 240, maxMinutes: 300, minTemperature: 24, maxTemperature: 28 },
  benchRest: { minMinutes: 20, maxMinutes: 30 },
  coldProof: { minMinutes: 720, maxMinutes: 960, temperature: 4 },
  coveredBake: { minutes: 20, temperature: 250 },
  openBake: { minutes: 20, temperature: 230 },
  cooling: { minMinutes: 60 },
}

// 流程設定的名稱。基礎發酵的設定涵蓋整段發酵，用到最短與最長時間的階段另外叫「基礎發酵收尾」
export const STAGE_NAMES = {
  autolyse: '自解',
  saltRest: '加鹽前靜置',
  foldRest: '折疊前靜置',
  bulk: '基礎發酵',
  benchRest: '鬆弛',
  coldProof: '冷藏發酵',
  coveredBake: '加蓋烤',
  openBake: '開蓋烤',
  cooling: '冷卻',
}

// 每個階段可以改的設定；type 決定怎麼檢查，也讓畫面決定單位
export const STAGE_SETTINGS = {
  minutes: { name: '時間', type: 'time' },
  minMinutes: { name: '最短時間', type: 'time' },
  maxMinutes: { name: '最長時間', type: 'time' },
  temperature: { name: '溫度', type: 'temperature' },
  minTemperature: { name: '最低溫度', type: 'temperature' },
  maxTemperature: { name: '最高溫度', type: 'temperature' },
  count: { name: '折疊次數', type: 'count' },
}

// 長的時間用小時輸入和顯示，其他用分鐘
export const HOUR_STAGES = ['bulk', 'coldProof']

// 一個階段的設定寫成一行，例如 12–16 小時・4°C。還空著的寫 —
export function stageSummary(stage, settings) {
  const { minutes, minMinutes = minutes, maxMinutes = minutes } = settings
  const inHours = HOUR_STAGES.includes(stage)
  const shown = (value) => (Number.isNaN(value) ? '—' : String(value))
  const range = (from, to, format = shown) => [...new Set([from, to].map(format))].join('–')

  const isOpenEnded = maxMinutes === undefined
  const time = range(minMinutes, isOpenEnded ? minMinutes : maxMinutes, inHours ? formatHours : shown)
  const texts = [`${isOpenEnded ? '至少 ' : ''}${time} ${inHours ? '小時' : '分'}`]
  if ('count' in settings) texts.push(`${shown(settings.count)} 次`)
  const temperature = temperatureOf(settings)
  if (temperature) texts.push(`${range(temperature.min, temperature.max)}°C`)
  return texts.join('・')
}

// 配方的流程設定。配方只存改過的部分（recipe.stages，形狀同上），其餘用預設值；
// 沒有 stages 的舊配方就全部是預設值。
export function stageSettings({ stages = {} }) {
  return Object.fromEntries(
    Object.entries(DEFAULT_STAGES).map(([key, defaults]) => [key, { ...defaults, ...stages[key] }]),
  )
}

// 帶著完整流程設定的配方，不再依賴預設值。批次的配方副本和編輯中的草稿用它
export const withStageSettings = (recipe) => ({ ...recipe, stages: stageSettings(recipe) })

// 反過來，從完整的流程設定挑出改過的部分，也就是要存進 recipe.stages 的內容
export function stageChanges(settings) {
  return Object.fromEntries(Object.entries(DEFAULT_STAGES).flatMap(([key, defaults]) => {
    const changed = Object.entries(settings[key]).filter(([name, value]) => value !== defaults[name])
    return changed.length ? [[key, Object.fromEntries(changed)]] : []
  }))
}

// 上限只為了擋下打錯的數字：折疊幾次就有幾個階段，太多會讓畫面卡住；時間太長會算不出日期
const MAX_FOLDS = 20
const MAX_DAYS = 7
const MAX_MINUTES = MAX_DAYS * 24 * 60

// 完整的流程設定裡不能儲存的原因，形狀和 draftProblems 相同，field 是「stages.階段.設定」
export function stageProblems(settings) {
  const problems = []
  const check = (valid, field, message) => { if (!valid) problems.push({ field: `stages.${field}`, message }) }

  for (const [key, stage] of Object.entries(settings)) {
    for (const [setting, value] of Object.entries(stage)) {
      const field = `${key}.${setting}`
      const { name, type } = STAGE_SETTINGS[setting]
      if (type === 'count') {
        check(Number.isInteger(value) && value >= 0 && value <= MAX_FOLDS, field, `${name}要是 0 到 ${MAX_FOLDS} 的整數`)
      } else {
        check(Number.isFinite(value), field, `請填寫${STAGE_NAMES[key]}的${name}`)
        check(!(type === 'time' && value < 0), field, `${STAGE_NAMES[key]}的${name}不能是負的`)
        check(
          !(type === 'time' && Number.isFinite(value) && value > MAX_MINUTES),
          field, `${STAGE_NAMES[key]}的${name}不能超過 ${MAX_DAYS} 天`,
        )
      }
    }
    // 沒有範圍的階段是 undefined，比較結果是 false
    check(!(stage.minMinutes > stage.maxMinutes), `${key}.minMinutes`, `${STAGE_NAMES[key]}的最短時間不能大於最長時間`)
    check(!(stage.minTemperature > stage.maxTemperature), `${key}.minTemperature`, `${STAGE_NAMES[key]}的最低溫度不能高於最高溫度`)
  }
  return problems
}

// 折疊還沒做完，基礎發酵的最短時間就到了：值得留意，但仍可儲存，所以不算在 stageProblems。沒有問題時是 null
export function foldTimeWarning({ saltRest, foldRest, bulk }) {
  const total = saltRest.minutes + foldRest.minutes * foldRest.count
  if (!(total > bulk.minMinutes)) return null
  const [rests, shortest] = [total, bulk.minMinutes].map((minutes) => formatDuration(minutes * MINUTE))
  return `加鹽前靜置加上 ${foldRest.count} 次折疊前靜置共 ${rests}，已超過基礎發酵的最短時間 ${shortest}。`
}

// 一個批次從頭到尾的階段，折疊幾次就有幾個折疊前靜置。needs 是動作需要的材料種類
export function stagesOf(recipe) {
  const settings = stageSettings(recipe)
  const { count } = settings.foldRest
  const folds = Array.from({ length: count }, (_, index) => ({
    key: 'foldRest',
    action: `第 ${index + 1} 次拉伸折疊`,
    fold: { number: index + 1, total: count },
    inBulk: true,
  }))
  const stages = [
    { key: 'autolyse', action: '加魯邦種混勻', needs: 'levain' },
    { key: 'saltRest', action: '加鹽混勻', needs: 'salt', inBulk: true },
    ...folds,
    { key: 'bulk', name: '基礎發酵收尾', action: '分割預整型', inBulk: true },
    { key: 'benchRest', action: '最終整型，入發酵籃，放冰箱' },
    { key: 'coldProof', action: `入爐加蓋，烤箱 ${settings.coveredBake.temperature}°C` },
    { key: 'coveredBake', action: `開蓋，降到 ${settings.openBake.temperature}°C` },
    { key: 'openBake', action: '出爐' },
    { key: 'cooling', action: '結束批次' },
  ]
  return stages.map(({ needs = null, fold = null, inBulk = false, ...stage }) => {
    const { minutes, minMinutes = minutes, maxMinutes = minutes ?? null } = settings[stage.key]
    const temperature = temperatureOf(inBulk ? settings.bulk : settings[stage.key])
    return { name: STAGE_NAMES[stage.key], ...stage, needs, fold, inBulk, temperature, minMinutes, maxMinutes }
  })
}

function temperatureOf({ temperature, minTemperature = temperature, maxTemperature = temperature }) {
  return minTemperature === undefined ? null : { min: minTemperature, max: maxTemperature }
}
