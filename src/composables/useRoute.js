// 用網址的 # 切換畫面：重新整理會留在原畫面，GitHub Pages 也不必另外設定轉址。
//   #/             批次（首頁）
//   #/recipes      配方清單
//   #/recipes/:id  單一配方
import { computed, ref } from 'vue'

const hash = ref(location.hash)
addEventListener('hashchange', () => { hash.value = location.hash })

const route = computed(() => {
  const [section, recipeId] = hash.value.replace(/^#\/?/, '').split('/')
  if (section !== 'recipes') return { screen: 'batch' }
  return recipeId ? { screen: 'recipe', recipeId } : { screen: 'recipes' }
})

export const useRoute = () => route
