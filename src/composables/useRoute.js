// 用網址的 # 切換畫面：重新整理會留在原畫面，GitHub Pages 也不必另外設定轉址。
//   #/             批次（首頁）
//   #/recipes      配方清單
//   #/recipes/new  新增配方
//   #/recipes/:id  單一配方
import { computed, onBeforeUnmount, ref } from 'vue'
import { useConfirm } from './useConfirm.js'
import { useUnsaved } from './useUnsaved.js'

const hash = ref(location.hash)
let leaving = null // 離開前要先確認的畫面：{ hasUnsaved, confirmed }

addEventListener('hashchange', async ({ oldURL, newURL }) => {
  if (!leaving?.hasUnsaved()) {
    hash.value = location.hash
    return
  }
  history.pushState(null, '', oldURL) // 先留在原畫面，把網址改回來
  if (!await leaving.confirmed()) return
  leaving = null
  history.replaceState(null, '', newURL)
  dispatchEvent(new HashChangeEvent('hashchange')) // replaceState 不會自己發出
})

const route = computed(() => {
  const [section, recipeId] = hash.value.replace(/^#\/?/, '').split('/')
  if (section !== 'recipes') return { screen: 'batch' }
  return recipeId ? { screen: 'recipe', recipeId } : { screen: 'recipes' }
})

export const useRoute = () => route

// 在元件的 setup 裡呼叫：hasUnsaved() 為 true 時，換畫面或關掉網頁前先確認。
export function confirmLeave(hasUnsaved) {
  useUnsaved(hasUnsaved)
  const onBeforeUnload = (event) => { if (hasUnsaved()) event.preventDefault() }
  addEventListener('beforeunload', onBeforeUnload)
  const ask = useConfirm()
  const own = {
    hasUnsaved,
    confirmed: () => ask({
      title: '要放棄還沒儲存的變更嗎？',
      text: '離開後，這次的輸入會清掉，無法復原。',
      cancel: '繼續編輯',
      action: '放棄變更',
    }),
  }
  leaving = own

  onBeforeUnmount(() => {
    removeEventListener('beforeunload', onBeforeUnload)
    if (leaving === own) leaving = null
  })
}
