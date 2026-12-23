// 會弄丟東西的動作先確認。全站共用一個對話框 ConfirmDialog.vue，由 App.vue 放進畫面。
import { onScopeDispose, shallowReadonly, shallowRef } from 'vue'

const question = shallowRef(null) // 正在問的，沒有時是 null

// 在元件的 setup 裡呼叫，拿到 ask({ title, text, cancel, action })：
// cancel 和 action 是兩顆按鈕的字，按下 action 才得到 true。
// 元件收掉時還沒回答的也一起收掉，當作沒有確認。
export function useConfirm() {
  let latest = null
  onScopeDispose(() => latest?.answer(false))

  return (texts) => {
    question.value?.answer(false)
    return new Promise((resolve) => {
      const asked = {
        ...texts,
        answer(confirmed) {
          if (question.value === asked) question.value = null
          resolve(confirmed)
        },
      }
      latest = asked
      question.value = asked
    })
  }
}

export const useQuestion = () => shallowReadonly(question)
