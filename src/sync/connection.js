// 連不連得上資料服務，以及畫面上的資料是什麼時候讀到的。
// 只看請求實際的結果，不看 navigator.onLine：收訊很差或資料服務出錯時，它仍然說有網路。
import { ref } from 'vue'

const PATIENCE = 3_000 // 這麼久還沒有回應就先標示離線，之後有回應再取消

export const offline = ref(null) // null：這次開啟後還沒有結果
export const readAt = ref(null)

let reachedAt = -Infinity

// 失敗或太久沒有回應時標示離線。取消標示由 useDocument.js 在換上收到的文件時一起做，
// 畫面才不會先以為舊的那一份已經是最新的。
export async function reach(request) {
  const startedAt = performance.now()
  // 比較晚送出的請求已經有回應時，這一個沒有回應不算離線
  const miss = () => { if (reachedAt < startedAt) offline.value = true }
  const timer = setTimeout(miss, PATIENCE)
  try {
    const response = await request
    reachedAt = performance.now()
    return response
  } catch (error) {
    miss()
    throw error
  } finally {
    clearTimeout(timer)
  }
}
