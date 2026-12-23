import { reset, runInDurableObject } from 'cloudflare:test'
import { env } from 'cloudflare:workers'
import { afterEach, expect, test } from 'vitest'
import { initialDocument } from '../../src/domain/index.js'
import { PASSWORD, call, logIn, read, setUp, write } from './service.js'

afterEach(reset)

test('查得到是否已設定密碼', async () => {
  expect((await call('GET', '/status')).body).toEqual({ configured: false })

  expect((await setUp()).status).toBe(200)

  expect((await call('GET', '/status')).body).toEqual({ configured: true })
})

test('首次設定把這台裝置的資料上傳，之後憑登入憑證讀得到', async () => {
  const { body } = await setUp()
  const uploaded = { ...initialDocument(), version: 1 }

  expect(body.document).toEqual(uploaded)
  expect(await read(body.token)).toMatchObject({ status: 200, body: uploaded })
})

test('首次設定只能成功一次，第二次不會改到密碼和資料', async () => {
  const first = await setUp()
  const second = await setUp('另一組夠長的密碼', { version: 0, recipes: [], batch: null })

  expect(second.status).toBe(409)
  expect(second.body.token).toBeUndefined()
  expect((await read(first.body.token)).body).toEqual(first.body.document)
  expect((await logIn('另一組夠長的密碼')).status).toBe(401)
  expect((await logIn(PASSWORD)).status).toBe(200)
})

test('兩台裝置同時設定，只有一台成功', async () => {
  const results = await Promise.all([setUp('第一台裝置的密碼'), setUp('第二台裝置的密碼')])

  expect(results.map(({ status }) => status).sort()).toEqual([200, 409])
})

test('密碼不到 8 個字不能設定', async () => {
  expect(await setUp('只有七個字的喔')).toMatchObject({ status: 400, body: { error: 'password-too-short' } })
  expect((await call('GET', '/status')).body).toEqual({ configured: false })

  expect((await setUp('剛好八個字的密碼')).status).toBe(200)
})

test('上傳的不是資料文件時不能設定，之後還可以重來', async () => {
  expect(await setUp(PASSWORD, null)).toMatchObject({ status: 400, body: { error: 'invalid-document' } })

  expect((await setUp()).status).toBe(200)
})

// 清除密碼沒有 HTTP 介面，由開發者執行 docs/sync-service.md 的 SQL，這裡執行同一句
test('清除忘記的密碼後可以重新設定，配方保留，不會被這台裝置的資料蓋掉', async () => {
  const { token, document } = (await setUp()).body
  const kept = (await write(token, { ...document, recipes: [{ ...document.recipes[0], name: '留下來的配方' }] })).body

  await runInDurableObject(env.STORE.getByName('main'), (_, { storage }) => {
    storage.sql.exec("DELETE FROM items WHERE name = 'password'")
  })

  expect((await call('GET', '/status')).body).toEqual({ configured: false })
  expect((await setUp('重新設定的同步密碼')).body.document).toEqual(kept)
  expect((await logIn(PASSWORD)).status).toBe(401)
  expect((await logIn('重新設定的同步密碼')).body.document).toEqual(kept)
})
