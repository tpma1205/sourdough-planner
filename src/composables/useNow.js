// 畫面用的「現在」，毫秒。倒數都由保存的時刻加上它算出，所以鎖屏或關掉網頁不影響結果；
// 計時器在背景會停住，回到前景時立即更新。
import { onScopeDispose, shallowReadonly, shallowRef } from 'vue'

export function useNow() {
  const now = shallowRef(Date.now())
  const tick = () => { now.value = Date.now() }

  const timer = setInterval(tick, 250) // 比 1 秒密，倒數才不會偶爾跳過一秒
  document.addEventListener('visibilitychange', tick)
  onScopeDispose(() => {
    clearInterval(timer)
    document.removeEventListener('visibilitychange', tick)
  })

  return { now: shallowReadonly(now), tick }
}
