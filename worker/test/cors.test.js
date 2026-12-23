import { reset } from 'cloudflare:test'
import { exports } from 'cloudflare:workers'
import { afterEach, expect, test } from 'vitest'
import { PAGE, call } from './service.js'

afterEach(reset)

const LOCAL = ['http://localhost:5173', 'http://127.0.0.1:4173']
const OTHERS = ['https://example.com', 'https://tpma1205.github.io.example.com', 'http://localhost.example.com', 'null']

test('只有正式網頁和本機開發能呼叫，成功和失敗的回應都讀得到', async () => {
  for (const origin of [PAGE, ...LOCAL]) {
    const answers = [await call('GET', '/status', { origin }), await call('GET', '/document', { origin })]

    expect(answers.map(({ status }) => status)).toEqual([200, 401])
    for (const { headers } of answers) expect(headers.get('Access-Control-Allow-Origin')).toBe(origin)
  }
})

test('其他網站的請求不處理，也搶不到首次設定', async () => {
  for (const origin of OTHERS) {
    const { status, headers } = await call('POST', '/setup', { origin, body: { password: '夠長但不該成功的密碼', document: {} } })

    expect(status).toBe(403)
    expect(headers.get('Access-Control-Allow-Origin')).toBeNull()
  }
  expect((await call('GET', '/status')).body).toEqual({ configured: false })
})

test('不用登入就能回答瀏覽器的預檢', async () => {
  const preflight = await call('OPTIONS', '/document')

  expect(preflight.status).toBe(204)
  expect(preflight.headers.get('Access-Control-Allow-Origin')).toBe(PAGE)
  expect(preflight.headers.get('Access-Control-Allow-Methods')).toContain('PUT')
  expect(preflight.headers.get('Access-Control-Allow-Headers')).toMatch(/Authorization.*Content-Type/)
  expect(Number(preflight.headers.get('Access-Control-Max-Age'))).toBeGreaterThan(0)
})

test('沒有這個操作時回 404，內容不是 JSON 時回 400', async () => {
  expect((await call('GET', '/')).status).toBe(404)
  expect((await call('DELETE', '/document')).status).toBe(404)

  const request = new Request('https://service.test/setup', { method: 'POST', headers: { Origin: PAGE }, body: '不是 JSON' })
  expect((await exports.default.fetch(request)).status).toBe(400)
})
