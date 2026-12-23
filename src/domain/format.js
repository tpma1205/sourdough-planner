// 顯示用的取位規則：克數取整數，鹽和百分比取一位小數（整數時不補 .0）。
// 重量和百分比回傳不含單位的字串，單位由畫面加上；算不出來時（例如欄位還空著）是 —。時間長度以毫秒傳入。
import { MINUTE } from './time.js'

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

// 流程設定的時間存整數分鐘。長的時間用小時輸入和顯示，兩位小數足以分辨每一分鐘
export const parseMinutes = (text) => Math.round(parseNumber(text))
export const parseHours = (text) => Math.round(parseNumber(text) * 60)
export const formatHours = (minutes) => rounded(minutes / 60, 2)

const twoDigits = (value) => String(value).padStart(2, '0')

// 倒數，例如 5:09、1:05:09。不足 1 秒算 1 秒，所以時間真的到了才是 0:00；過了停在 0:00
export const formatCountdown = (remaining) => clockOf(Math.max(0, Math.ceil(remaining / 1000)))

// 已超過多久，格式和倒數相同。傳入的是倒數剩下的時間，過了是負數；不足 1 秒不計
export const formatOverdue = (remaining) => clockOf(Math.floor(-remaining / 1000))

function clockOf(total) {
  const hours = Math.floor(total / 3600)
  const minutes = Math.floor(total / 60) % 60
  const clock = hours ? `${hours}:${twoDigits(minutes)}` : String(minutes)
  return `${clock}:${twoDigits(total % 60)}`
}

// 已經過的時間，例如 35 分、2 小時 35 分。不足 1 分不計
export function formatDuration(elapsed) {
  const total = Math.floor(elapsed / MINUTE)
  const hours = Math.floor(total / 60)
  const minutes = total % 60
  if (!hours) return `${minutes} 分`
  return minutes ? `${hours} 小時 ${minutes} 分` : `${hours} 小時`
}

// 時刻，例如 09:00。時刻一律以裝置時區顯示
export function formatClock(at) {
  const time = new Date(at)
  return `${twoDigits(time.getHours())}:${twoDigits(time.getMinutes())}`
}

// 日期時間輸入框（datetime-local）的文字和時刻互換，例如 2026-01-06T09:00。空白或不完整時是 NaN
export function formatDateTime(at) {
  const date = new Date(at)
  return `${date.getFullYear()}-${twoDigits(date.getMonth() + 1)}-${twoDigits(date.getDate())}T${formatClock(at)}`
}
export const parseDateTime = (text) => new Date(text).getTime()

const NEARBY_DAYS = { '-1': '昨天', 0: '今天', 1: '明天' }

// 時刻在哪一天：昨天、今天、明天，其他寫日期，例如 1 月 7 日
export function formatDay(at, now) {
  const date = new Date(at)
  const daysAway = Math.round((new Date(at).setHours(0, 0, 0, 0) - new Date(now).setHours(0, 0, 0, 0)) / 86_400_000)
  return NEARBY_DAYS[daysAway] ?? `${date.getMonth() + 1} 月 ${date.getDate()} 日`
}

// 寫在句子裡的時刻，例如 明天 09:00
export const formatMoment = (at, now) => `${formatDay(at, now)} ${formatClock(at)}`
