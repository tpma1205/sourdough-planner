// 從 HTTP 介面呼叫資料服務。測試只用這裡的函式，不碰裡面的儲存；
// 例外是 clearItem 和 clearTokens：開發者直接下 SQL 的維護動作沒有 HTTP 介面。
import { listDurableObjectIds, runInDurableObject } from 'cloudflare:test'
import { env, exports } from 'cloudflare:workers'
import { initialDocument } from '../../src/domain/index.js'

export const PAGE = 'https://tpma1205.github.io'
export const PASSWORD = '測試用的同步密碼'

// body 原樣送出，可以是文字或串流
async function send(method, path, body, { token, origin = PAGE, headers } = {}) {
  const response = await exports.default.fetch(new Request(`https://service.test${path}`, {
    method, body, headers: { Origin: origin, ...(token && { Authorization: `Bearer ${token}` }), ...headers },
  }))
  return { status: response.status, headers: response.headers, body: await response.json().catch(() => null) }
}

export const call = (method, path, { body, ...options } = {}) => send(method, path, body && JSON.stringify(body), options)

export const sendText = (method, path, text) => send(method, path, text)

const CHUNK = 100_000

// 送出這麼多位元組，一段一段產生，不必真的準備好整份內容。declared 是要不要宣告長度。
// 另外回傳 bytesTaken：資料服務拿走了多少，看得出有沒有整份讀完
export async function sendBytes(method, path, size, { token, declared } = {}) {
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
  const answer = await send(method, path, body, { token, headers: declared && { 'Content-Length': size } })
  return { ...answer, bytesTaken }
}

// 有沒有動用到保存資料的 Durable Object。它有每天的用量上限
export const storeWasUsed = async () => (await listDurableObjectIds(env.STORE)).length > 0

export const setUp = (password = PASSWORD, document = initialDocument()) => (
  call('POST', '/setup', { body: { password, document } })
)

export const read = (token) => call('GET', '/document', { token })

export const logIn = (password = PASSWORD) => call('POST', '/login', { body: { password } })

// 執行 docs/sync-service.md 裡的那一句 SQL
const maintain = (sql) => runInDurableObject(env.STORE.getByName('main'), (_, { storage }) => { storage.sql.exec(sql) })

export const clearItem = (name) => maintain(`DELETE FROM items WHERE name = '${name}'`) // password 或 attempts

export const clearTokens = () => maintain('DELETE FROM tokens')

export const write = (token, document) => call('PUT', '/document', { token, body: document })
