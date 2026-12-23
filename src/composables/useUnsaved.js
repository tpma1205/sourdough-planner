// 還沒存的輸入。有新版網頁時不能直接重新載入，會把它清掉。
import { onScopeDispose } from 'vue'

const checks = new Set()

export const hasUnsavedInput = () => [...checks].some((check) => check())

// 在元件的 setup 裡呼叫，check() 為 true 表示這個元件有還沒存的輸入。在元件外面呼叫就一直有效
export function useUnsaved(check) {
  checks.add(check)
  onScopeDispose(() => checks.delete(check), true)
}
