// 從 HTTP 介面呼叫資料服務。測試只用這裡的函式，不碰裡面的儲存。
import { exports } from 'cloudflare:workers'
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

export const write = (token, document) => call('PUT', '/document', { token, body: document })
