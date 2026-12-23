import { expect, test } from 'vitest'
import { formatGrams, formatPercent, formatSaltGrams } from './index.js'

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
