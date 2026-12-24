// 配方：保存比例、每顆麵團重和顆數，克數一律現算，這樣反覆編輯不會累積誤差。
// 比例都是小數（0.75 就是 75%），除了粉配比以外都以總粉量為基準。

const DEFAULT_LOSS_RATE = 0.15

const sumOf = (items, key) => items.reduce((total, item) => total + item[key], 0)

export function sampleRecipe() {
  return {
    id: 'sample',
    name: '範例配方',
    loaves: 1,
    doughPerLoaf: 885,
    flours: [{ name: '高筋麵粉', share: 1 }],
    hydration: 0.75,
    levain: { ratio: 0.2, hydration: 1 },
    salt: 0.02,
    addIns: [],
    lossRate: DEFAULT_LOSS_RATE,
  }
}

export function calculateRecipe(recipe) {
  const doughWeight = recipe.doughPerLoaf * recipe.loaves
  const totalFlour = doughWeight / (1 + recipe.hydration + recipe.salt + sumOf(recipe.addIns, 'ratio'))
  const levain = recipe.levain.ratio * totalFlour
  const levainFlour = levain / (1 + recipe.levain.hydration)
  const mainFlour = totalFlour - levainFlour
  const water = recipe.hydration * totalFlour - (levain - levainFlour)

  return {
    ingredients: {
      flours: recipe.flours.map(({ name, share }) => ({ name, grams: share * mainFlour })),
      water,
      levain,
      salt: recipe.salt * totalFlour,
      addIns: recipe.addIns.map(({ name, ratio }) => ({ name, grams: ratio * totalFlour })),
    },
    totalFlour,
    mainFlour,
    hydration: recipe.hydration,
    mainHydration: water / mainFlour,
    doughWeight,
    doughPerLoaf: recipe.doughPerLoaf,
    bakedWeight: doughWeight * (1 - recipe.lossRate),
  }
}

// 換成新的材料克數（形狀和 calculateRecipe 的 ingredients 相同），重算比例與每顆麵團重。
// 其餘設定原封不動。
export function withIngredients(recipe, { flours, water, levain, salt, addIns }) {
  const levainFlour = levain / (1 + recipe.levain.hydration)
  const mainFlour = sumOf(flours, 'grams')
  const totalFlour = mainFlour + levainFlour
  const doughWeight = mainFlour + water + levain + salt + sumOf(addIns, 'grams')

  return {
    ...recipe,
    doughPerLoaf: doughWeight / recipe.loaves,
    flours: flours.map(({ name, grams }) => ({ name, share: grams / mainFlour })),
    hydration: (water + levain - levainFlour) / totalFlour,
    levain: { ...recipe.levain, ratio: levain / totalFlour },
    salt: salt / totalFlour,
    addIns: addIns.map(({ name, grams }) => ({ name, ratio: grams / totalFlour })),
  }
}
