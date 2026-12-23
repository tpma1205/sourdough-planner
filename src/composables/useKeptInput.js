// 登入失效時網頁會換成密碼畫面，正在編輯的配方也跟著收掉。還沒儲存的輸入先留在記憶體，
// 重新登入後接回去；選擇放棄或關掉網頁就沒有了，不會存到裝置上。
import { computed, shallowRef } from 'vue'
import { useUnsaved } from './useUnsaved.js'

const kept = shallowRef(null) // { recipeId, editing }，editing 見 recipeMerge.js

const hasKept = computed(() => kept.value !== null)
useUnsaved(() => hasKept.value) // 這段期間也不能換新版

const isKeptFor = (recipeId) => kept.value?.recipeId === recipeId
const drop = () => { kept.value = null }

// 拿回這份配方留著的輸入，沒有時是 null
function take(recipeId) {
  if (!isKeptFor(recipeId)) return null
  const { editing } = kept.value
  drop()
  return editing
}

export const useKeptInput = () => ({
  hasKept,
  isKeptFor,
  keep: (recipeId, editing) => { kept.value = { recipeId, editing } },
  take,
  drop,
})
