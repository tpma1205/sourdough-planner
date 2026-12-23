// 儲存介面（換儲存方式時維持同樣的形狀）：
//   read()          → 資料文件
//   write(document) → { saved, document }；版本號不符時 saved 是 false，document 是最新資料
// 讀寫失敗時丟出錯誤。憑證失效時另外回到密碼畫面。
import { reach, readAt } from './connection.js'
import { device } from './device.js'
import { service } from './service.js'
import { useAccess } from './useAccess.js'

const { expire } = useAccess()

let newest = null // 這次開啟後收到的最新文件

async function documentFrom(request) {
  const before = newest
  const { status, body } = await reach(request)
  if (status === 401) await expire()
  if (status !== 200 && status !== 409) throw new Error(body.error)
  // 等待時已經從另一個請求收到更新的文件，晚到的舊內容就不用
  if (newest === before || body.version >= newest.version) {
    newest = body
    readAt.value = Date.now()
    device.keepLast(newest, readAt.value)
  }
  return { saved: status === 200, document: newest }
}

export const serviceStore = {
  read: async () => (await documentFrom(service.read(device.token()))).document,
  async write(document) {
    writing += 1
    try {
      return await documentFrom(service.write(device.token(), document))
    } finally {
      writing -= 1
    }
  },
}

let writing = 0
export const isWriting = () => writing > 0
