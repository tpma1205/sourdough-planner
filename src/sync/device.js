// 這台裝置保存的東西。和同一個網域的其他專案共用 localStorage，所以名稱都加上前綴。
import { initialDocument } from '../domain/index.js'

const TOKEN = 'sourdough-planner:token'
const LAST = 'sourdough-planner:last-document' // 最後一次讀到的資料文件和讀到的時間，離線時顯示用
const OWN = 'sourdough-planner:document' // 開始同步之前，這台裝置自己的資料

export const device = {
  token: () => localStorage.getItem(TOKEN),

  ownDocument: () => JSON.parse(localStorage.getItem(OWN)) ?? initialDocument(),

  // 登入後改用同步的資料，自己的資料已經上傳或確認過可以換掉
  logIn(token) {
    localStorage.setItem(TOKEN, token)
    localStorage.removeItem(OWN)
  },

  // 登出後不留下任何資料
  logOut() {
    localStorage.removeItem(TOKEN)
    localStorage.removeItem(LAST)
  },

  // { document, readAt }，沒有時是 null
  last: () => JSON.parse(localStorage.getItem(LAST)),

  // 只是離線時要用的副本，存不下（例如同網域的其他專案用滿了空間）就留著上一份，不影響正在用的畫面
  keepLast(document, readAt) {
    if (!device.token()) return // 登出後才收到的回應不保存
    try {
      localStorage.setItem(LAST, JSON.stringify({ document, readAt }))
    } catch (error) {
      console.warn('這台裝置存不下最後一次讀到的資料', error)
    }
  },
}
