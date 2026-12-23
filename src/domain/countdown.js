// 倒數：目前階段正在等哪個時間點，等到了要說什麼，以及加減 5 分鐘。

import { estimateBatch } from './estimate.js'
import { MINUTE } from './time.js'

// 倒數的狀態
const MESSAGES = {
  waiting: '等待中',
  check: '可以檢查了',
  due: '該結束了',
  overdue: '該結束了，已超過', // 滿 1 分鐘才算，後面接著顯示已經過了多久
  ready: '可以切了', // 只有最短時間的冷卻，不算超時
}

// 目前階段的倒數。先數到最短時間，過了再數到最長時間；minAt / maxAt 見 estimate.js。
//   timing     倒數的狀態，MESSAGES 的其中一個
//   message    狀態的文字
//   countsTo   有時間範圍時，說明正在數哪一端的文字；不必說明時是空的
//   remaining  離正在倒數的時間點還有多久，過了是負數
export function countdownOf(stage, now) {
  const timing = timingOf(stage, now)
  return { timing, message: MESSAGES[timing], countsTo: endName(stage, timing), remaining: targetOf(stage, now) - now }
}

function endName({ minAt, maxAt }, timing) {
  if (timing === 'check') return '距離最長時間'
  return timing === 'waiting' && minAt !== maxAt ? '距離最短時間' : ''
}

// 正在倒數的時間點
const targetOf = ({ minAt, maxAt }, now) => (now < minAt ? minAt : maxAt ?? minAt)

function timingOf({ minAt, maxAt }, now) {
  if (now < minAt) return 'waiting'
  if (maxAt === null) return 'ready'
  if (now < maxAt) return 'check'
  return now - maxAt < MINUTE ? 'due' : 'overdue'
}

// 加減目前正在倒數的時間點，minutes 是正的往後、負的提前，所以倒數一定跟著變這麼多。
// 等待中時整段時間範圍一起平移；可以檢查了之後只移最長時間，不會又退回等待中。
// 時間已經到了再加，從現在起算；減最多減到現在，已經到了就不變，資料文件原樣回傳
export function adjustStage(document, minutes, now) {
  const { batch } = document
  const current = estimateBatch(batch, now).stages.find(({ status }) => status === 'current')
  if (!current) return document

  const target = targetOf(current, now)
  const adjusted = minutes > 0
    ? Math.max(target, now) + minutes * MINUTE
    : Math.max(target + minutes * MINUTE, Math.min(target, now))
  const change = adjusted - target
  if (!change) return document

  const keepsMin = current.hasRange && now >= current.minAt
  const { min, max } = batch.adjustment
  const adjustment = { min: keepsMin ? min : min + change, max: max + change }
  return { ...document, batch: { ...batch, adjustment } }
}
