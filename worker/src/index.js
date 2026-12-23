// 資料服務的 HTTP 介面：檢查來源、分派操作、加上 CORS 標頭。規則都在 store.js。
//   GET  /status                         是否已設定密碼 { configured }
//   POST /setup    { password, document } 首次設定並上傳資料 → { token, document }
//   POST /login    { password }           登入 → { token, document }
//   POST /logout                          讓這個憑證失效
//   GET  /document                        讀取資料文件
//   PUT  /document 資料文件               寫入，版本號不符時 409，內容是最新的資料文件
// 後三種要帶 Authorization: Bearer 憑證。其他失敗的內容是 { error }，暫停登入時另有 minutesLeft。
export { Store } from './store.js'

const ALLOWED_ORIGIN = /^(https:\/\/tpma1205\.github\.io|http:\/\/(localhost|127\.0\.0\.1)(:\d+)?)$/

const routes = {
  'GET /status': (store) => store.status(),
  'POST /setup': (store, { body }) => store.setUp(text(body.password), body.document),
  'POST /login': (store, { body }) => store.logIn(text(body.password)),
  'POST /logout': (store, { token }) => store.logOut(token),
  'GET /document': (store, { token }) => store.read(token),
  'PUT /document': (store, { token, body }) => store.write(token, body),
}

const text = (value) => (typeof value === 'string' ? value : '')

async function answer(request, env) {
  const route = routes[`${request.method} ${new URL(request.url).pathname}`]
  if (!route) return { status: 404, body: { error: 'not-found' } }

  const token = text(request.headers.get('Authorization')).replace(/^Bearer /, '')
  const body = await request.json().catch(() => null) ?? {}
  try {
    return await route(env.STORE.getByName('main'), { token, body })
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
