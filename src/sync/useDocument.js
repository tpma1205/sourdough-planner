// 全站共用的資料文件。畫面只從這裡讀寫，不知道資料存在哪裡。
import { ref, shallowReadonly, shallowRef } from 'vue'
import { initialDocument } from '../domain/index.js'
import { deviceStore as store } from './deviceStore.js'

const doc = shallowRef(null) // null：還沒讀到
const error = ref('')

async function load() {
  try {
    doc.value = (await store.read()) ?? (await store.write(initialDocument())).document
    error.value = ''
  } catch {
    error.value = '讀不到配方資料，請重新整理再試一次。'
  }
}

// change 是「舊文件 → 新文件」的純函式，回傳值表示有沒有存成功。
// 版本不符時改顯示最新資料，不自動重送。
async function update(change) {
  const proposed = change(doc.value)
  try {
    const { saved, document } = await store.write(proposed)
    doc.value = document
    error.value = saved ? '' : '資料剛在別處更新過，已顯示最新內容，這次的變更沒有存。'
    return saved
  } catch {
    error.value = '沒有存成功，請再試一次。'
    return false
  }
}

export function useDocument() {
  return { doc: shallowReadonly(doc), error: shallowReadonly(error), load, update }
}
