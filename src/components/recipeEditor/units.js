// 數字欄位的單位，以及怎麼顯示和輸入。用 v-bind 整組交給 NumberField
import { formatGrams, formatPercent, formatSaltGrams, parseNumber, parsePercent } from '../../domain/index.js'

export const GRAMS = { unit: 'g', format: formatGrams, parse: parseNumber }
export const SALT_GRAMS = { ...GRAMS, format: formatSaltGrams }
export const PERCENT = { unit: '%', format: formatPercent, parse: parsePercent }
