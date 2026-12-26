// 用網址的 # 切換畫面：重新整理會留在原畫面，GitHub Pages 也不必另外設定轉址。
//   #/             批次（首頁）
//   #/start/:id    批次，先選好這份配方
//   #/recipes      配方清單
//   #/recipes/new  新增配方
//   #/recipes/:id  單一配方
import { computed, onBeforeUnmount, ref } from 'vue'
import { useConfirm } from './useConfirm.js'
import { useUnsaved } from './useUnsaved.js'

const hash = ref(location.hash)
let leaving = null // 離開前要先確認的畫面：{ hasUnsaved, confirmed, abandon, destination }

addEventListener('hashchange', async ({ oldURL, newURL }) => {
  if (!leaving?.hasUnsaved()) {
    hash.value = location.hash
    return
  }
  const screen = leaving
  screen.destination = newURL
  history.pushState(null, '', oldURL) // 先留在原畫面，把網址改回來
  if (!await screen.confirmed()) return
  // 等待時畫面已經換掉，或又去了別的地方，就以後來的為準
  if (leaving !== screen || screen.destination !== newURL) return
  screen.abandon()
  leaving = null
  history.replaceState(null, '', newURL)
  dispatchEvent(new HashChangeEvent('hashchange')) // replaceState 不會自己發出
})

const route = computed(() => {
  const [section, recipeId] = hash.value.replace(/^#\/?/, '').split('/')
  if (section === 'start') return { screen: 'batch', recipeId }
  if (section !== 'recipes') return { screen: 'batch' }
  return recipeId ? { screen: 'recipe', recipeId } : { screen: 'recipes' }
})

export const useRoute = () => route

// 在元件的 setup 裡呼叫：hasUnsaved() 為 true 時，換畫面或關掉網頁前先確認。
//   settled  回傳正在進行的儲存（Promise），等它有結果才知道還要不要問；沒有在存時是 null
//   abandon  確定離開時呼叫，清掉元件以外還留著的輸入
export function confirmLeave(hasUnsaved, { settled = () => null, abandon = () => {} } = {}) {
  useUnsaved(hasUnsaved)
  const onBeforeUnload = (event) => { if (hasUnsaved()) event.preventDefault() }
  addEventListener('beforeunload', onBeforeUnload)
  const ask = useConfirm()
  const own = {
    hasUnsaved,
    abandon,
    async confirmed() {
      await settled()
      if (leaving !== own) return false
      return !hasUnsaved() || ask({
        title: '要放棄還沒儲存的變更嗎？',
        text: '離開後，這次的輸入會清掉，無法復原。',
        cancel: '繼續編輯',
        action: '放棄變更',
      })
    },
  }
  leaving = own

  onBeforeUnmount(() => {
    removeEventListener('beforeunload', onBeforeUnload)
    if (leaving === own) leaving = null
  })
}
