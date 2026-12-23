// 儲存介面（換成資料服務時維持同樣的形狀）：
//   read()          → 資料文件；從沒存過時是 null
//   write(document) → { saved, document }；版本號不符時 saved 是 false，document 是最新資料
// 讀寫失敗時丟出錯誤。
import { commitDocument } from '../domain/index.js'

const KEY = 'sourdough-planner:document'

const readNow = () => JSON.parse(localStorage.getItem(KEY))

export const deviceStore = {
  async read() {
    return readNow()
  },

  // 讀取和寫入之間不能有 await，否則連按兩下會兩次都成功
  async write(document) {
    const result = commitDocument(readNow(), document)
    if (result.saved) localStorage.setItem(KEY, JSON.stringify(result.document))
    return result
  },
}
