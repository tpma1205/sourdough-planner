// 全站共用的資料文件。畫面只從這裡讀寫，不知道資料存在哪裡。
import { ref, shallowReadonly, shallowRef, watch } from 'vue'
import { offline, readAt } from './connection.js'
import { device } from './device.js'
import { serviceStore as store } from './serviceStore.js'
import { useAccess } from './useAccess.js'

const doc = shallowRef(null) // null：還沒讀到
const error = ref('')

// 沒有收到回應時，資料服務也可能已經存了，所以要先看過內容
const NOT_REACHED = '沒有存成功，因為連不上資料服務。恢復連線後，先看過畫面上的內容再試一次。'

// 登入後先顯示這台裝置最後一次讀到的，同時讀取最新的；登出後清掉
const { access } = useAccess()
watch(access, (state) => {
  const last = state === 'granted' ? device.last() : null
  doc.value = last?.document ?? null
  readAt.value = last?.readAt ?? null
  offline.value = null
  error.value = ''
  if (state === 'granted') load()
}, { immediate: true })

addEventListener('online', () => { if (access.value === 'granted') load() })

function show(latest) {
  doc.value = latest
  offline.value = false
}

async function load() {
  try {
    const latest = await store.read()
    // 版本一樣時，之前沒有存成功的說明仍然成立，先留著
    if (latest.version !== doc.value?.version) error.value = ''
    show(latest)
  } catch {
    offline.value ??= true
    if (!doc.value) error.value = '連不上資料服務，還沒有讀到資料。恢復連線後會自動讀取。'
  }
}

// change 是「舊文件 → 新文件」的純函式，回傳值表示有沒有存成功。
// 版本不符時改顯示最新資料，不自動重送。離線時不送出也不排隊，只趁這時再試著連線一次。
async function update(change) {
  if (offline.value) {
    error.value = NOT_REACHED
    load()
    return false
  }
  const proposed = change(doc.value)
  try {
    const { saved, document } = await store.write(proposed)
    show(document)
    error.value = saved ? '' : '資料剛在別處更新過，已顯示最新內容，這次的變更沒有存。'
    return saved
  } catch {
    error.value = offline.value ? NOT_REACHED : '沒有存成功，請再試一次。'
    return false
  }
}

export function useDocument() {
  return {
    doc: shallowReadonly(doc),
    error: shallowReadonly(error),
    offline: shallowReadonly(offline), // null：這次開啟後還不知道，doc 可能不是最新的
    readAt: shallowReadonly(readAt), // doc 是什麼時候讀到的
    update,
  }
}
