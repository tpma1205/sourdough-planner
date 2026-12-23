// 顯示用的取位規則：克數取整數，鹽和百分比取一位小數（整數時不補 .0）。
// 回傳不含單位的字串，單位由畫面加上。

const rounded = (value, digits) => String(Number(value.toFixed(digits)))

export const formatGrams = (grams) => rounded(grams, 0)

export const formatSaltGrams = (grams) => rounded(grams, 1)

export const formatPercent = (ratio) => rounded(ratio * 100, 1)
