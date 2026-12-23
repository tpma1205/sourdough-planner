// 用網址的 # 切換畫面：重新整理會留在原畫面，GitHub Pages 也不必另外設定轉址。
//   #/             批次（首頁）
//   #/recipes      配方清單
//   #/recipes/new  新增配方
//   #/recipes/:id  單一配方
import { computed, onBeforeUnmount, ref } from 'vue'
import { useUnsaved } from './useUnsaved.js'

const hash = ref(location.hash)
let mayLeave = () => true

addEventListener('hashchange', (event) => {
  if (mayLeave()) hash.value = location.hash
  else history.pushState(null, '', event.oldURL) // 留在原畫面，把網址改回來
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
  mayLeave = () => !hasUnsaved() || confirm('變更還沒有儲存，要放棄嗎？')

  onBeforeUnmount(() => {
    removeEventListener('beforeunload', onBeforeUnload)
    mayLeave = () => true
  })
}
