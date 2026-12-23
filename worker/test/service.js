// 從 HTTP 介面呼叫資料服務。測試只用這裡的函式，不碰裡面的儲存；
// 唯一的例外是 clearItem：開發者直接下 SQL 的維護動作沒有 HTTP 介面。
import { runInDurableObject } from 'cloudflare:test'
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
