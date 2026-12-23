// 從 HTTP 介面呼叫資料服務。測試只用這裡的函式，不碰裡面的儲存；
// 唯一的例外是 clearItem：開發者直接下 SQL 的維護動作沒有 HTTP 介面。
import { listDurableObjectIds, runInDurableObject } from 'cloudflare:test'
import { env, exports } from 'cloudflare:workers'
import { initialDocument } from '../../src/domain/index.js'

export const PAGE = 'https://tpma1205.github.io'
export const PASSWORD = '測試用的同步密碼'

export async function call(method, path, { token, body, origin = PAGE } = {}) {
  const headers = { Origin: origin }
  if (token) headers.Authorization = `Bearer ${token}`
  const response = await exports.default.fetch(new Request(`https://service.test${path}`, {
    method, headers, body: body && JSON.stringify(body),
  }))
  return { status: response.status, headers: response.headers, body: await response.json().catch(() => null) }
}

const CHUNK = 100_000

// 送出這麼多位元組，一段一段產生，不必真的準備好整份內容。declared 是要不要宣告長度。
// 另外回傳 bytesTaken：資料服務拿走了多少，看得出有沒有整份讀完
export async function sendBytes(method, path, size, { token, declared = false } = {}) {
  let bytesTaken = 0
  const body = new ReadableStream({
    type: 'bytes',
    pull(controller) {
      if (bytesTaken >= size) return controller.close()
      const chunk = new Uint8Array(Math.min(CHUNK, size - bytesTaken)).fill(0x20)
      bytesTaken += chunk.byteLength
      controller.enqueue(chunk)
    },
  })
  const headers = { Origin: PAGE, ...(token && { Authorization: `Bearer ${token}` }), ...(declared && { 'Content-Length': size }) }
  const response = await exports.default.fetch(new Request(`https://service.test${path}`, { method, headers, body }))
  return { status: response.status, headers: response.headers, body: await response.json(), bytesTaken }
}

// 有沒有動用到保存資料的 Durable Object。它有每天的用量上限
export const storeWasUsed = async () => (await listDurableObjectIds(env.STORE)).length > 0

export const setUp = (password = PASSWORD, document = initialDocument()) => (
  call('POST', '/setup', { body: { password, document } })
)

export const read = (token) => call('GET', '/document', { token })

export const logIn = (password = PASSWORD) => call('POST', '/login', { body: { password } })

// 執行 docs/sync-service.md 裡的那一句 SQL。name 是 password 或 attempts
export const clearItem = (name) => runInDurableObject(env.STORE.getByName('main'), (_, { storage }) => {
  storage.sql.exec(`DELETE FROM items WHERE name = '${name}'`)
})

export const write = (token, document) => call('PUT', '/document', { token, body: document })
