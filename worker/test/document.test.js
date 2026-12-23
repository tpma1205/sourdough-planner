import { reset } from 'cloudflare:test'
import { afterEach, expect, test } from 'vitest'
import { completeStage, startBatch } from '../../src/domain/index.js'
import { call, logIn, read, setUp, write } from './service.js'

afterEach(reset)

const START = 1_800_000_000_000

test('未登入時讀寫都被拒絕', async () => {
  const { document } = (await setUp()).body

  for (const token of [undefined, 'guessed-token']) {
    expect((await read(token)).status).toBe(401)
    expect((await write(token, { ...document, recipes: [] })).status).toBe(401)
  }
  expect((await logIn()).body.document).toEqual(document)
})

test('帶著最新版本號寫入，其他裝置讀得到', async () => {
  const { token, document } = (await setUp()).body
  const other = (await logIn()).body.token

  const result = await write(token, startBatch(document, 'sample', START))

  expect(result).toMatchObject({ status: 200, body: { version: 2, batch: { startedAt: START } } })
  expect((await read(other)).body).toEqual(result.body)
})

test('版本號不符時拒絕寫入，並回傳最新資料', async () => {
  const { token, document } = (await setUp()).body
  const latest = (await write(token, { ...document, recipes: [] })).body

  expect(await write(token, startBatch(document, 'sample', START))).toMatchObject({ status: 409, body: latest })
  expect((await read(token)).body).toEqual(latest)
})

test('兩台裝置同時完成同一個階段，只有一次成功', async () => {
  const { token, document } = (await setUp()).body
  const other = (await logIn()).body.token
  const started = (await write(token, startBatch(document, 'sample', START))).body

  const results = await Promise.all([
    write(token, completeStage(started, START + 60_000)),
    write(other, completeStage(started, START + 61_000)),
  ])

  expect(results.map(({ status }) => status).sort()).toEqual([200, 409])
  expect((await read(token)).body.batch.completions).toHaveLength(1)
})

test('兩台裝置先後完成同一個階段：慢的那台收到最新資料，批次只前進一個階段', async () => {
  const { token, document } = (await setUp()).body
  const other = (await logIn()).body.token
  const started = (await write(token, startBatch(document, 'sample', START))).body
  const advanced = (await write(token, completeStage(started, START + 60_000))).body

  const refused = await write(other, completeStage(started, START + 90_000))

  expect(refused).toMatchObject({ status: 409, body: advanced })
  expect((await read(other)).body.batch.completions).toEqual([{ at: START + 60_000, adjustment: 0 }])
})

test('不是資料文件的內容不能寫入，原本的資料不變', async () => {
  const { token, document } = (await setUp()).body

  for (const body of [undefined, {}, { version: 1 }, { version: 1, recipes: null, batch: null }]) {
    expect((await write(token, body)).status).toBe(400)
  }
  expect((await read(token)).body).toEqual(document)
})
