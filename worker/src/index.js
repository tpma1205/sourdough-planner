// 資料服務的 HTTP 介面：檢查來源、分派操作、加上 CORS 標頭。規則都在 store.js。
//   GET  /status                         是否已設定密碼 { configured }
//   POST /setup    { password, document } 首次設定並上傳資料 → { token, document }
//   POST /login    { password }           登入 → { token, document }
//   POST /logout                          讓這個憑證失效
//   GET  /document                        讀取資料文件
//   PUT  /document 資料文件               寫入，版本號不符時 409，內容是最新的資料文件
// 後三種要帶 Authorization: Bearer 憑證。其他失敗的內容是 { error }，暫停登入時另有 minutesLeft。
// 任何人都能送請求來，所以這三種沒帶憑證就不動用 Store，確認登入後才讀內容；每一種的內容超過 1 MB 都不讀完。
export { Store } from './store.js'

const ALLOWED_ORIGIN = /^(https:\/\/tpma1205\.github\.io|http:\/\/(localhost|127\.0\.0\.1)(:\d+)?)$/

const MAX_BODY_BYTES = 1_000_000 // 一份配方不到 1 KB

const openRoutes = {
  'GET /status': (store) => store.status(),
  'POST /setup': (store, { body }) => store.setUp(text(body.password), body.document),
  'POST /login': (store, { body }) => store.logIn(text(body.password)),
}

const loginRoutes = {
  'POST /logout': (store, { token }) => store.logOut(token),
  'GET /document': (store, { token }) => store.read(token),
  'PUT /document': (store, { token, body }) => store.write(token, body),
}

const NOT_LOGGED_IN = { status: 401, body: { error: 'not-logged-in' } }
const TOO_LARGE = { status: 413, body: { error: 'too-large' } }

const text = (value) => (typeof value === 'string' ? value : '')

// 請求的內容，太大時是 null。宣告的長度可能沒有或不實，所以邊讀邊算，超過就不再讀
async function readBody(request) {
  if (Number(request.headers.get('Content-Length')) > MAX_BODY_BYTES) return null

  const chunks = []
  let size = 0
  for await (const chunk of request.body ?? []) {
    size += chunk.byteLength
    if (size > MAX_BODY_BYTES) return null // 離開迴圈就會取消剩下的
    chunks.push(chunk)
  }
  return new Blob(chunks).text()
}

const parse = (json) => {
  try {
    return JSON.parse(json) ?? {}
  } catch {
    return {}
  }
}

async function answer(request, env) {
  const name = `${request.method} ${new URL(request.url).pathname}`
  const route = openRoutes[name] ?? loginRoutes[name]
  if (!route) return { status: 404, body: { error: 'not-found' } }

  const needsLogin = name in loginRoutes
  const token = text(request.headers.get('Authorization')).replace(/^Bearer /, '')
  if (needsLogin && !token) return NOT_LOGGED_IN

  try {
    const store = env.STORE.getByName('main')
    if (needsLogin && request.body && !await store.isLoggedIn(token)) return NOT_LOGGED_IN
    const json = await readBody(request)
    if (json === null) return TOO_LARGE
    return await route(store, { token, body: parse(json) })
  } catch (error) {
    console.error(error)
    return { status: 500, body: { error: 'failed' } }
  }
}

export default {
  async fetch(request, env) {
    // 瀏覽器只擋讀取回應，不擋請求本身，所以其他網站的請求要在這裡拒絕，免得被搶先設定密碼或鎖住登入。
    const origin = request.headers.get('Origin')
    if (origin && !ALLOWED_ORIGIN.test(origin)) {
      return Response.json({ error: 'origin-not-allowed' }, { status: 403 })
    }

    // 失敗的回應也要有 CORS 標頭，否則網頁分不出是被拒絕還是連不上
    const headers = {
      Vary: 'Origin',
      'Cache-Control': 'no-store',
      ...(origin && { 'Access-Control-Allow-Origin': origin }),
    }
    if (request.method === 'OPTIONS') {
      return new Response(null, {
        status: 204,
        headers: {
          ...headers,
          'Access-Control-Allow-Methods': 'GET, POST, PUT',
          'Access-Control-Allow-Headers': 'Authorization, Content-Type',
          'Access-Control-Max-Age': '7200', // 不設的話，每次讀取都要多一次預檢
        },
      })
    }

    const { status, body } = await answer(request, env)
    return Response.json(body, { status, headers })
  },
}
