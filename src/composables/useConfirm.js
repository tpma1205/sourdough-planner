// 會弄丟東西的動作先確認。全站共用一個對話框 ConfirmDialog.vue，由 App.vue 放進畫面。
import { onScopeDispose, shallowReadonly, shallowRef } from 'vue'

const question = shallowRef(null) // 正在問的，沒有時是 null

// 在元件的 setup 裡呼叫，拿到 ask({ title, text, cancel, action })：
// cancel 和 action 是兩顆按鈕的字，按下 action 才得到 true。要列出東西時加上 items。
// ask.cancel() 收掉還沒回答的，當作沒有確認。元件收掉時也一樣。
export function useConfirm() {
  let latest = null
  const cancel = () => latest?.answer(false)
  onScopeDispose(cancel)

  const ask = (texts) => {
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
  return Object.assign(ask, { cancel })
}

export const useQuestion = () => shallowReadonly(question)
