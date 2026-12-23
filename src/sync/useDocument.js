// 全站共用的資料文件。畫面只從這裡讀寫，不知道資料存在哪裡。
import { ref, shallowReadonly, shallowRef, watch } from 'vue'
import { applyChanges, newerDocument } from '../domain/index.js'
import { offline, readAt } from './connection.js'
import { device } from './device.js'
import { serviceStore as store } from './serviceStore.js'
import { useAccess } from './useAccess.js'

const REFRESH = 15_000

const doc = shallowRef(null) // null：還沒讀到
const error = ref('')
let timer = null
let isSaving = false
const waiting = [] // 前一次還在存時按下、還沒送出的修改

// 沒有收到回應時，資料服務也可能已經存了，所以要先看過內容
const NOT_REACHED = '沒有存成功，因為連不上資料服務。恢復連線後，先看過畫面上的內容再試一次。'

// 登入後先顯示這台裝置最後一次讀到的，不必等網路；登出後清掉
const { access } = useAccess()
watch(access, (state) => {
  const last = state === 'granted' ? device.last() : null
  doc.value = last?.document ?? null
  readAt.value = last?.readAt ?? null
  offline.value = null
  error.value = ''
  follow()
}, { immediate: true })
document.addEventListener('visibilitychange', follow)
addEventListener('online', follow)

// 登入後、回到前景和恢復連線時立即讀取，畫面開著時每 15 秒讀一次，在背景時停止
function follow() {
  clearInterval(timer)
  if (access.value !== 'granted' || document.hidden) return
  load()
  timer = setInterval(load, REFRESH)
}

// 讀不到時繼續顯示上次讀到的，下次再讀
async function load() {
  try {
    show(await store.read())
  } catch {
    offline.value ??= true
    if (!doc.value) error.value = '連不上資料服務，還沒有讀到資料。恢復連線後會自動讀取。'
  }
}

// 訊息說的是當時的資料，換上較新的資料就收掉
function show(received) {
  // 開啟後第一次收到的一律採用；裝置上保存的那份只是還沒收到之前先看的
  const latest = offline.value === null ? received : newerDocument(doc.value, received)
  offline.value = false
  readAt.value = Date.now()
  device.keepLast(latest, readAt.value)
  if (latest === doc.value) return
  doc.value = latest
  error.value = ''
}

// change 是「舊文件 → 新文件」的純函式，回傳值表示有沒有存成功。
// 前一次還在存時先排隊，存好後合成一次送出，套用在最新的資料文件上。
// 前一次沒有存成，排隊的就一起放棄：那些是看著舊資料按的。任何修改都不自動重送。
function update(change) {
  return new Promise((resolve) => {
    waiting.push({ change, resolve })
    if (!isSaving) saveWaiting()
  })
}

async function saveWaiting() {
  isSaving = true
  while (waiting.length) {
    const sent = waiting.splice(0)
    const saved = await save((document) => applyChanges(document, sent.map(({ change }) => change)))
    const settled = saved ? sent : [...sent, ...waiting.splice(0)]
    settled.forEach(({ resolve }) => resolve(saved))
  }
  isSaving = false
}

// 離線時不送出也不留著補送，只趁這時再試著連線一次。
async function save(change) {
  if (offline.value) {
    error.value = NOT_REACHED
    load()
    return false
  }
  try {
    const proposed = change(doc.value)
    if (proposed === doc.value) return true // 沒有東西要改
    const { saved, document } = await store.write(proposed)
    show(document)
    error.value = saved ? '' : '另一台裝置剛更新過，已顯示最新資料，這次的變更沒有存。'
    return saved
  } catch {
    error.value = offline.value ? NOT_REACHED : '沒有存成功，請再試一次。'
    // 也可能已經存好，只是回應弄丟了。立刻讀一次，存好了就會換成最新的，說明也跟著收掉
    if (access.value === 'granted') load()
    return false
  }
}

// 換畫面時收掉說明，還沒讀到資料的除外
function dismissError() {
  if (doc.value) error.value = ''
}

export function useDocument() {
  return {
    doc: shallowReadonly(doc),
    error: shallowReadonly(error),
    offline: shallowReadonly(offline), // null：這次開啟後還沒有結果
    readAt: shallowReadonly(readAt), // doc 是什麼時候讀到的
    update,
    dismissError,
  }
}

// 有修改正在送出或排隊，這時重新載入網頁會弄丟
export const hasPendingChanges = () => isSaving
