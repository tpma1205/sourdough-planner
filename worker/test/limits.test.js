import { reset } from 'cloudflare:test'
import { afterEach, expect, test } from 'vitest'
import { initialDocument, newRecipe, saveRecipe, startBatch } from '../../src/domain/index.js'
import { PAGE, call, logIn, read, sendBytes, setUp, storeWasUsed, write } from './service.js'

afterEach(reset)

const MB = 1_000_000
const TAKES_BODY = [['POST', '/setup'], ['POST', '/login'], ['POST', '/logout'], ['PUT', '/document']]

test('要登入的操作沒有帶憑證時直接拒絕，不動用保存資料的地方', async () => {
  for (const [method, path] of [['GET', '/document'], ['PUT', '/document'], ['POST', '/logout']]) {
    const { status, headers, body } = await call(method, path)

    expect({ status, body }).toEqual({ status: 401, body: { error: 'not-logged-in' } })
    expect(headers.get('Access-Control-Allow-Origin')).toBe(PAGE)
  }
  expect(await storeWasUsed()).toBe(false)

  await call('GET', '/status')
  expect(await storeWasUsed()).toBe(true)
})

test('先確認登入才讀內容：憑證不對時，內容幾乎沒有被拿走', async () => {
  await setUp()

  for (const [method, path] of [['PUT', '/document'], ['POST', '/logout']]) {
    const { status, bytesTaken } = await sendBytes(method, path, 0.9 * MB, { token: 'guessed-token' })

    expect(status).toBe(401)
    expect(bytesTaken).toBeLessThan(0.3 * MB)
  }
})

test.each(TAKES_BODY)('%s %s 的內容超過 1 MB 就拒絕，沒有宣告長度也不會整份讀完', async (method, path) => {
  const { token, document } = (await setUp()).body

  const declared = await sendBytes(method, path, 40 * MB, { token, declared: true })
  expect(declared).toMatchObject({ status: 413, body: { error: 'too-large' } })
  expect(declared.bytesTaken).toBeLessThan(0.3 * MB)

  const undeclared = await sendBytes(method, path, 40 * MB, { token })
  expect(undeclared).toMatchObject({ status: 413, body: { error: 'too-large' } })
  expect(undeclared.headers.get('Access-Control-Allow-Origin')).toBe(PAGE)
  expect(undeclared.bytesTaken).toBeLessThan(1.4 * MB)

  expect((await read(token)).body).toEqual(document) // 還登入著，資料也沒變
})

test('太大的內容不算輸錯密碼，也不會用掉首次設定的機會', async () => {
  await sendBytes('POST', '/setup', 2 * MB)
  expect((await call('GET', '/status')).body).toEqual({ configured: false })
  expect((await setUp()).status).toBe(200)

  for (let count = 0; count < 6; count += 1) await sendBytes('POST', '/login', 2 * MB)
  expect((await logIn()).status).toBe(200)
})

test('平常大小的資料文件照樣能設定和寫入：200 份配方加上進行中的批次', async () => {
  const many = [...Array(200).keys()].reduce(
    (document, index) => saveRecipe(document, { ...newRecipe(`recipe-${index}`), name: `第 ${index} 份配方` }),
    initialDocument(),
  )
  const { token, document } = (await setUp(undefined, many)).body
  expect(document.recipes).toHaveLength(201)

  const saved = await write(token, startBatch(document, 'recipe-7', 1_800_000_000_000))

  expect(saved.status).toBe(200)
  expect((await read(token)).body).toEqual(saved.body)
})

test('剛好 1 MB 還可以，多一個位元組就拒絕', async () => {
  const { token, document } = (await setUp()).body
  const sized = (size) => {
    const padded = { ...document, recipes: [{ ...document.recipes[0], name: '' }] }
    padded.recipes[0].name = 'a'.repeat(size - new TextEncoder().encode(JSON.stringify(padded)).length)
    return padded
  }

  expect((await write(token, sized(MB + 1))).status).toBe(413)
  expect((await write(token, sized(MB))).status).toBe(200)
})
