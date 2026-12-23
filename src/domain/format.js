// 顯示用的取位規則：克數取整數，鹽和百分比取一位小數（整數時不補 .0）。
// 回傳不含單位的字串，單位由畫面加上。算不出來時（例如欄位還空著）顯示 —。

const rounded = (value, digits) => (Number.isFinite(value) ? String(Number(value.toFixed(digits))) : '—')

export const formatGrams = (grams) => rounded(grams, 0)

export const formatSaltGrams = (grams) => rounded(grams, 1)

export const formatPercent = (ratio) => rounded(ratio * 100, 1)

// 反過來把輸入的文字換成數字。空白或不是數字時是 NaN，用到它的計算結果也會是 NaN，不會悄悄當成 0。
// NFKC 把全形數字轉成半形。
export function parseNumber(text) {
  const plain = text.normalize('NFKC').trim()
  return plain === '' ? NaN : Number(plain)
}

export const parsePercent = (text) => parseNumber(text) / 100
