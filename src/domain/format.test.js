import { expect, test } from 'vitest'
import {
  formatCountdown, formatDuration, formatGrams, formatHours, formatPercent, formatSaltGrams, parseHours,
  parseMinutes, parseNumber, parsePercent,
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

test('經過的時間以小時和分表示，不足 1 分不計', () => {
  expect(formatDuration(59_000)).toBe('0 分')
  expect(formatDuration(35 * 60_000)).toBe('35 分')
  expect(formatDuration(155 * 60_000 + 59_000)).toBe('2 小時 35 分')
  expect(formatDuration(4 * 3600_000)).toBe('4 小時')
})
