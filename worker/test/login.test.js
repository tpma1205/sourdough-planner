import { reset } from 'cloudflare:test'
import { afterEach, expect, test, vi } from 'vitest'
import { PASSWORD, call, logIn, read, setUp } from './service.js'

afterEach(async () => {
  vi.useRealTimers()
  await reset()
})

const wrongPassword = () => logIn('不對的同步密碼')

async function failTimes(times) {
  for (let count = 0; count < times; count += 1) await wrongPassword()
}

test('每台裝置用密碼登入一次，各自拿到憑證，讀到同一份資料', async () => {
  const first = await setUp()
  const second = await logIn()

  expect(second.body.token).not.toBe(first.body.token)
  expect(second.body.document).toEqual(first.body.document)
  expect((await read(second.body.token)).body).toEqual(first.body.document)
})

test('密碼不對時不能登入', async () => {
  await setUp()

  expect(await wrongPassword()).toMatchObject({ status: 401, body: { error: 'wrong-password' } })
})

test('還沒設定密碼時不能登入', async () => {
  expect(await logIn()).toMatchObject({ status: 409, body: { error: 'not-configured' } })
})

test('連續輸錯 5 次，暫停登入 15 分鐘，已登入的裝置不受影響', async () => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date('2027-01-01T00:00:00Z'))
  const { token } = (await setUp()).body

  await failTimes(4)
  expect(await wrongPassword()).toMatchObject({ status: 429, body: { error: 'locked', minutesLeft: 15 } })

  vi.setSystemTime(new Date('2027-01-01T00:14:59Z'))
  expect(await logIn(PASSWORD)).toMatchObject({ status: 429, body: { minutesLeft: 1 } })
  expect((await read(token)).status).toBe(200)

  vi.setSystemTime(new Date('2027-01-01T00:15:00Z'))
  expect((await logIn(PASSWORD)).status).toBe(200)
})

test('登入成功後，輸錯次數重新計算', async () => {
  await setUp()

  await failTimes(4)
  await logIn()
  await failTimes(4)

  expect((await logIn()).status).toBe(200)
})

test('同時送出很多次猜測，也只有 5 次機會', async () => {
  await setUp()

  const guesses = await Promise.all([...Array(8)].map(wrongPassword))

  expect(guesses.filter(({ status }) => status === 401)).toHaveLength(4)
  expect((await logIn()).status).toBe(429)
})

test('登出後憑證失效，其他裝置不受影響', async () => {
  const other = (await setUp()).body.token
  const { token } = (await logIn()).body

  expect((await call('POST', '/logout', { token })).status).toBe(200)

  expect((await read(token)).status).toBe(401)
  expect((await read(other)).status).toBe(200)
})
