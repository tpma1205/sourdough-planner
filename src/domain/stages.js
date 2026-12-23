// 階段：流程固定，不能新增、刪除或調換，每份配方只能改時間、溫度和折疊次數。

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

// 配方的流程設定。配方只存改過的部分（recipe.stages，形狀同上），其餘用預設值；
// 沒有 stages 的舊配方就全部是預設值。
export function stageSettings({ stages = {} }) {
  return Object.fromEntries(
    Object.entries(DEFAULT_STAGES).map(([key, defaults]) => [key, { ...defaults, ...stages[key] }]),
  )
}

// 一個批次從頭到尾的階段，折疊幾次就有幾個折疊前靜置。needs 是動作需要的材料種類
export function stagesOf(recipe) {
  const settings = stageSettings(recipe)
  const { count } = settings.foldRest
  const folds = Array.from({ length: count }, (_, index) => ({
    key: 'foldRest',
    name: '折疊前靜置',
    action: `第 ${index + 1} 次拉伸折疊`,
    fold: { number: index + 1, total: count },
    inBulk: true,
  }))
  const stages = [
    { key: 'autolyse', name: '自解', action: '加魯邦種混勻', needs: 'levain' },
    { key: 'saltRest', name: '加鹽前靜置', action: '加鹽混勻', needs: 'salt', inBulk: true },
    ...folds,
    { key: 'bulk', name: '基礎發酵收尾', action: '分割預整型', inBulk: true },
    { key: 'benchRest', name: '鬆弛', action: '最終整型，入發酵籃，放冰箱' },
    { key: 'coldProof', name: '冷藏發酵', action: '入爐加蓋' },
    { key: 'coveredBake', name: '加蓋烤', action: `開蓋，降到 ${settings.openBake.temperature}°C` },
    { key: 'openBake', name: '開蓋烤', action: '出爐' },
    { key: 'cooling', name: '冷卻', action: '結束批次' },
  ]
  return stages.map(({ needs = null, fold = null, inBulk = false, ...stage }) => {
    const { minutes, minMinutes = minutes, maxMinutes = minutes ?? null } = settings[stage.key]
    const temperature = temperatureOf(inBulk ? settings.bulk : settings[stage.key])
    return { ...stage, needs, fold, inBulk, temperature, minMinutes, maxMinutes }
  })
}

function temperatureOf({ temperature, minTemperature = temperature, maxTemperature = temperature }) {
  return minTemperature === undefined ? null : { min: minTemperature, max: maxTemperature }
}
