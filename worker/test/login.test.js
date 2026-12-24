import { reset } from 'cloudflare:test'
import { afterEach, expect, test, vi } from 'vitest'
import { PASSWORD, call, clearItem, clearTokens, logIn, read, setUp, write } from './service.js'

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

// 時鐘停在 2027 年 1 月的這個時刻，直到再設定一次
const setClock = (time) => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date(`2027-01-${time}Z`))
}
// 時鐘停在開始後的第幾天，可以有小數
const setDay = (day) => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(Date.UTC(2027, 0, 1) + day * 86_400_000)
}

test('連續輸錯 5 次，暫停登入 15 分鐘，已登入的裝置不受影響', async () => {
  setClock('01T00:00:00')
  const { token, document } = (await setUp()).body

  await failTimes(4)
  expect(await wrongPassword()).toMatchObject({ status: 429, body: { error: 'locked', minutesLeft: 15 } })

  setClock('01T00:14:59')
  expect(await logIn(PASSWORD)).toMatchObject({ status: 429, body: { minutesLeft: 1 } })
  expect((await read(token)).status).toBe(200)
  expect((await write(token, { ...document, recipes: [] })).status).toBe(200)

  setClock('01T00:15:00')
  expect((await logIn(PASSWORD)).status).toBe(200)
})

test('暫停期間再輸錯不會延長；暫停結束後重新計算，又有 5 次機會', async () => {
  setClock('01T00:00:00')
  await setUp()
  await failTimes(5)

  setClock('01T00:14:00')
  expect((await wrongPassword()).status).toBe(429)

  setClock('01T00:15:00')
  await failTimes(4)
  expect((await logIn()).status).toBe(200)
})

test('偶爾輸錯不會累積：最後一次輸錯 15 分鐘後就不再計算', async () => {
  setClock('01T00:00:00')
  await setUp()
  await failTimes(4)

  setClock('01T00:15:00')
  expect((await wrongPassword()).status).toBe(401)

  for (const day of ['02', '03', '04', '05', '06']) {
    setClock(`${day}T08:00:00`)
    expect((await wrongPassword()).status).toBe(401)
  }
  expect((await logIn()).status).toBe(200)
})

test('從最後一次輸錯起算 15 分鐘，不是第一次：慢慢猜也只有 5 次機會', async () => {
  for (const minute of ['00', '14', '28', '42']) {
    setClock(`01T00:${minute}:00`)
    if (minute === '00') await setUp()
    expect((await wrongPassword()).status).toBe(401)
  }

  setClock('01T00:56:59')
  expect(await wrongPassword()).toMatchObject({ status: 429, body: { minutesLeft: 15 } })
})

test('開發者清除輸錯次數後，馬上可以登入', async () => {
  await setUp()
  await failTimes(5)
  expect((await logIn()).status).toBe(429)

  await clearItem('attempts')

  expect((await logIn()).status).toBe(200)
  expect((await wrongPassword()).status).toBe(401)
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

test('憑證 90 天沒有用就失效，要重新登入；資料不變', async () => {
  setDay(0)
  const { token, document } = (await setUp()).body

  setDay(89.9)
  expect((await read((await logIn()).body.token)).status).toBe(200) // 別的裝置有在用，不算這一台的
  setDay(90)
  expect((await read(token)).status).toBe(401)
  expect((await write(token, document)).status).toBe(401)

  expect((await logIn()).body.document).toEqual(document)
})

test('一直有在用的憑證不會過期，讀取和寫入都算', async () => {
  setDay(0)
  const { token, document } = (await setUp()).body

  setDay(80)
  expect((await read(token)).status).toBe(200)
  setDay(160)
  expect((await write(token, document)).status).toBe(200)
  setDay(240)
  expect((await read(token)).status).toBe(200)
})

test('開發者讓所有裝置登出後，用原本的密碼重新登入，資料不變', async () => {
  const { token, document } = (await setUp()).body
  const other = (await logIn()).body.token

  await clearTokens()

  expect((await read(token)).status).toBe(401)
  expect((await read(other)).status).toBe(401)
  expect((await logIn()).body.document).toEqual(document)
})
