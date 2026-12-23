// 全站共用的資料文件。畫面只從這裡讀寫，不知道資料存在哪裡。
import { ref, shallowReadonly, shallowRef, watch } from 'vue'
import { applyChanges, newerDocument } from '../domain/index.js'
import { serviceStore as store } from './serviceStore.js'
import { useAccess } from './useAccess.js'

const REFRESH = 15_000

const doc = shallowRef(null) // null：還沒讀到
const error = ref('')
let timer = null
let isSaving = false
const waiting = [] // 前一次還在存時按下、還沒送出的修改

const { access } = useAccess()
watch(access, () => {
  doc.value = null
  error.value = ''
  follow()
}, { immediate: true })
document.addEventListener('visibilitychange', follow)

// 登入後和回到前景時立即讀取，畫面開著時每 15 秒讀一次，在背景時停止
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
    if (!doc.value) error.value = '讀不到配方資料，請重新整理再試一次。'
  }
}

// 訊息說的是當時的資料，換上較新的資料就收掉
function show(received) {
  const latest = newerDocument(doc.value, received)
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

async function save(change) {
  try {
    const proposed = change(doc.value)
    if (proposed === doc.value) return true // 沒有東西要改
    const { saved, document } = await store.write(proposed)
    show(document)
    error.value = saved ? '' : '另一台裝置剛更新過，已顯示最新資料，這次的變更沒有存。'
    return saved
  } catch {
    error.value = '沒有存成功，請再試一次。'
    return false
  }
}

// 換畫面時收掉說明，還沒讀到資料的除外
function dismissError() {
  if (doc.value) error.value = ''
}

export function useDocument() {
  return { doc: shallowReadonly(doc), error: shallowReadonly(error), update, dismissError }
}
