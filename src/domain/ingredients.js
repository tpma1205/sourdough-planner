// 秤料用的材料清單，克數已照顯示規則取位，不含單位。
// key 是材料種類：flour 粉、water 水、levain 魯邦種、salt 鹽、addIn 配料。
import { formatGrams, formatSaltGrams } from './format.js'
import { calculateRecipe } from './recipe.js'

export function listIngredients(recipe) {
  const { flours, water, levain, salt, addIns } = calculateRecipe(recipe).ingredients
  const named = (key) => ({ name, grams }) => ({ key, name, grams: formatGrams(grams) })
  return [
    ...flours.map(named('flour')),
    { key: 'water', name: '水', grams: formatGrams(water) },
    { key: 'levain', name: '魯邦種', grams: formatGrams(levain) },
    { key: 'salt', name: '鹽', grams: formatSaltGrams(salt) },
    ...addIns.map(named('addIn')),
  ]
}
