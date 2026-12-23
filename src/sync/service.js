// 呼叫資料服務，操作和錯誤代碼見 worker/src/index.js。
// 回傳 { status, body }；連不上、逾時或服務出錯時丟出錯誤。
const TIMEOUT = 10_000

async function call(method, path, { token, body } = {}) {
  const response = await fetch(import.meta.env.VITE_SYNC_URL + path, {
    method,
    headers: {
      ...(token && { Authorization: `Bearer ${token}` }),
      ...(body && { 'Content-Type': 'application/json' }),
    },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(TIMEOUT),
  })
  if (response.status >= 500) throw new Error(`資料服務回應 ${response.status}`)
  return { status: response.status, body: await response.json() }
}

export const service = {
  status: () => call('GET', '/status'),
  setUp: (password, document) => call('POST', '/setup', { body: { password, document } }),
  logIn: (password) => call('POST', '/login', { body: { password } }),
  logOut: (token) => call('POST', '/logout', { token }),
  read: (token) => call('GET', '/document', { token }),
  write: (token, document) => call('PUT', '/document', { token, body: document }),
}
