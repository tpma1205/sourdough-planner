// 儲存介面（換儲存方式時維持同樣的形狀）：
//   read()          → 資料文件
//   write(document) → { saved, document }；版本號不符時 saved 是 false，document 是最新資料
// 讀寫失敗時丟出錯誤。憑證失效時另外回到密碼畫面。
import { reach } from './connection.js'
import { device } from './device.js'
import { service } from './service.js'
import { useAccess } from './useAccess.js'

const { expire } = useAccess()

async function documentFrom(request) {
  const { status, body } = await reach(request)
  if (status === 401) await expire()
  if (status !== 200 && status !== 409) throw new Error(body.error)
  return { saved: status === 200, document: body }
}

export const serviceStore = {
  read: async () => (await documentFrom(service.read(device.token()))).document,
  write: (document) => documentFrom(service.write(device.token(), document)),
}
