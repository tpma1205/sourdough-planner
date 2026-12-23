import { expect, test } from 'vitest'
import {
  formatClock, formatCountdown, formatDateTime, formatDay, formatDuration, formatGrams, formatHours, formatMoment,
  formatOverdue, formatPercent, formatSaltGrams, parseDateTime, parseHours, parseMinutes, parseNumber, parsePercent,
} from './index.js'

test('克數取整數', () => {
  expect(formatGrams(437.64)).toBe('438')
  expect(formatGrams(752.25)).toBe('752')
})

test('鹽取一位小數，整數時不補 .0', () => {
  expect(formatSaltGrams(9.725)).toBe('9.7')
  expect(formatSaltGrams(10.000000000000002)).toBe('10')
})

test('比例顯示為百分比，取一位小數，整數時不補 .0', () => {
  expect(formatPercent(0.72222)).toBe('72.2')
  expect(formatPercent(0.75)).toBe('75')
})

test('算不出來的數字顯示為 —', () => {
  expect(formatGrams(NaN)).toBe('—')
  expect(formatPercent(Infinity)).toBe('—')
})

test('輸入的文字換成數字，全形數字也可以', () => {
  expect(parseNumber('325')).toBe(325)
  expect(parseNumber(' 9.7 ')).toBe(9.7)
  expect(parseNumber('３２５')).toBe(325)
})

test('空白或不是數字的輸入是 NaN，不會被當成 0', () => {
  expect(parseNumber('')).toBeNaN()
  expect(parseNumber('  ')).toBeNaN()
  expect(parseNumber('一百')).toBeNaN()
  expect(parsePercent('')).toBeNaN()
})

test('輸入的百分比換成比例', () => {
  expect(parsePercent('15')).toBe(0.15)
  expect(parsePercent('72.5')).toBeCloseTo(0.725)
})

test('流程設定的時間存成整數分鐘，可以用小時或分鐘輸入', () => {
  expect(parseHours('12')).toBe(720)
  expect(parseHours('4.1')).toBe(246)
  expect(parseHours('4.33')).toBe(260)
  expect(parseHours('')).toBeNaN()
  expect(parseMinutes('45')).toBe(45)
  expect(parseMinutes('２０.4')).toBe(20)
})

test('長的時間以小時顯示，取兩位小數，足以分辨每一分鐘', () => {
  expect(formatHours(720)).toBe('12')
  expect(formatHours(270)).toBe('4.5')
  expect(formatHours(260)).toBe('4.33')
  expect(formatHours(NaN)).toBe('—')
})

test('倒數顯示到秒，滿 1 小時才顯示小時', () => {
  expect(formatCountdown(30 * 60_000)).toBe('30:00')
  expect(formatCountdown(65_000)).toBe('1:05')
  expect(formatCountdown(12 * 3600_000)).toBe('12:00:00')
  expect(formatCountdown(3600_000 + 5 * 60_000 + 9_000)).toBe('1:05:09')
})

test('倒數不足 1 秒算 1 秒，時間到了才顯示 0:00，之後停在 0:00', () => {
  expect(formatCountdown(200)).toBe('0:01')
  expect(formatCountdown(0)).toBe('0:00')
  expect(formatCountdown(-90_000)).toBe('0:00')
})

test('已超過多久從剩下的時間取得，往上數到秒，不足 1 秒不計', () => {
  expect(formatOverdue(-60_000)).toBe('1:00')
  expect(formatOverdue(-60_999)).toBe('1:00')
  expect(formatOverdue(-(12 * 60_000 + 5_000))).toBe('12:05')
  expect(formatOverdue(-(3600_000 + 5 * 60_000 + 9_000))).toBe('1:05:09')
})

test('經過的時間以小時和分表示，不足 1 分不計', () => {
  expect(formatDuration(59_000)).toBe('0 分')
  expect(formatDuration(35 * 60_000)).toBe('35 分')
  expect(formatDuration(155 * 60_000 + 59_000)).toBe('2 小時 35 分')
  expect(formatDuration(4 * 3600_000)).toBe('4 小時')
})

// 時刻依裝置時區顯示，所以用裝置時區建立
const localTime = (month, day, hours, minutes) => new Date(2026, month - 1, day, hours, minutes).getTime()

test('時刻顯示到分，24 小時制，不足 1 分不計', () => {
  expect(formatClock(localTime(1, 5, 9, 0))).toBe('09:00')
  expect(formatClock(localTime(1, 5, 17, 55) + 59_000)).toBe('17:55')
  expect(formatClock(localTime(1, 5, 0, 5))).toBe('00:05')
})

test('日期時間輸入框的文字和時刻互換，以裝置時區為準；空白是 NaN', () => {
  expect(formatDateTime(localTime(1, 6, 9, 0))).toBe('2026-01-06T09:00')
  expect(formatDateTime(localTime(12, 31, 23, 5) + 59_000)).toBe('2026-12-31T23:05')
  expect(parseDateTime('2026-01-06T09:00')).toBe(localTime(1, 6, 9, 0))
  expect(parseDateTime('')).toBeNaN()
})

test('時刻標示今天或明天，以日期而不是 24 小時區分，過了午夜就跟著變', () => {
  const now = localTime(1, 31, 23, 50)

  expect(formatDay(localTime(1, 31, 0, 0), now)).toBe('今天')
  expect(formatDay(localTime(1, 31, 23, 59), now)).toBe('今天')
  expect(formatDay(localTime(2, 1, 0, 0), now)).toBe('明天')
  expect(formatDay(localTime(2, 1, 23, 59), now)).toBe('明天')

  const afterMidnight = localTime(2, 1, 0, 1)
  expect(formatDay(localTime(2, 1, 9, 0), afterMidnight)).toBe('今天')
  expect(formatDay(localTime(1, 31, 23, 50), afterMidnight)).toBe('昨天')
})

test('寫在句子裡的時刻：哪一天加上幾點幾分', () => {
  const now = localTime(1, 5, 12, 0)

  expect(formatMoment(localTime(1, 6, 9, 0), now)).toBe('明天 09:00')
  expect(formatMoment(localTime(1, 7, 14, 5), now)).toBe('1 月 7 日 14:05')
})

test('更早或更晚的時刻標示日期', () => {
  const now = localTime(1, 5, 12, 0)

  expect(formatDay(localTime(1, 7, 9, 0), now)).toBe('1 月 7 日')
  expect(formatDay(localTime(1, 3, 9, 0), now)).toBe('1 月 3 日')
})
