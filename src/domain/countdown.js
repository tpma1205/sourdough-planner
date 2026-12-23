// 倒數：目前階段正在等哪個時間點，等到了要說什麼，以及加減 5 分鐘。

const MINUTE = 60_000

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
//   remaining  離正在倒數的時間點還有多久，過了是負數
export function countdownOf(stage, now) {
  const timing = timingOf(stage, now)
  return { timing, message: MESSAGES[timing], remaining: countsTo(stage, now) - now }
}

// 正在倒數的時間點
const countsTo = ({ minAt, maxAt }, now) => (now < minAt ? minAt : maxAt ?? minAt)

function timingOf({ minAt, maxAt }, now) {
  if (now < minAt) return 'waiting'
  if (maxAt === null) return 'ready'
  if (now < maxAt) return 'check'
  return now - maxAt < MINUTE ? 'due' : 'overdue'
}
