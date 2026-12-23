// 這台裝置能不能讀寫資料。access 是目前的情況：
//   checking     正在查詢是否已設定密碼
//   unreachable  連不上資料服務，查不到
//   setup        還沒有人設定密碼
//   login        已設定密碼，這台裝置還沒登入
//   replacing    密碼對了，但這台裝置自己的資料（lost）會被換掉，等使用者確認
//   granted      已登入，可以讀寫
import { ref, shallowReadonly, shallowRef } from 'vue'
import { lostByReplacing } from '../domain/index.js'
import { device } from './device.js'
import { service } from './service.js'

const MESSAGES = {
  'password-too-short': () => '密碼至少要 8 個字。',
  'already-configured': () => '密碼已經設定過了，請輸入那組密碼。',
  'not-configured': () => '密碼已經清除，請重新設定。',
  'wrong-password': () => '密碼不對，請再試一次。',
  locked: ({ minutesLeft }) => `連續輸錯 5 次，暫停登入。請在 ${minutesLeft} 分鐘後再試。`,
}

const access = ref(device.token() ? 'granted' : 'checking')
const message = ref('') // 沒有成功的原因
const lost = shallowRef(null)
let pendingToken = null // 確認之前不存到裝置上，重新整理就要重新登入

async function check() {
  access.value = 'checking'
  try {
    const { body } = await service.status()
    access.value = body.configured ? 'login' : 'setup'
  } catch {
    access.value = 'unreachable'
  }
}

const setUp = (password) => enter(service.setUp(password, device.ownDocument()))
const logIn = (password) => enter(service.logIn(password))

async function enter(request) {
  message.value = ''
  try {
    const { status, body } = await request
    if (status === 200) return accept(body)
    if (status === 409) await check() // 剛在別處設定好，或剛被清除
    message.value = MESSAGES[body.error]?.(body) ?? '沒有成功，請再試一次。'
  } catch {
    message.value = '連不上資料服務，請確認網路後再試一次。'
  }
}

function accept({ token, document }) {
  lost.value = lostByReplacing(device.ownDocument(), document)
  if (!lost.value) return grant(token)
  pendingToken = token
  access.value = 'replacing'
}

function grant(token) {
  device.logIn(token)
  access.value = 'granted'
}

const replaceOwn = () => grant(pendingToken)

function keepOwn() {
  service.logOut(pendingToken).catch(() => {}) // 這個憑證沒有存在任何地方，沒登出也不會有人用到
  access.value = 'login'
}

// 連不上時不登出：憑證要在資料服務上失效才算登出
async function logOut() {
  message.value = ''
  try {
    await service.logOut(device.token())
  } catch {
    message.value = '沒有登出，連不上資料服務，請再試一次。'
    return
  }
  device.logOut()
  await check()
}

// 憑證已經失效
async function expire() {
  device.logOut()
  await check()
  message.value = '這台裝置已經登出。'
}

export function useAccess() {
  return {
    access: shallowReadonly(access),
    message: shallowReadonly(message),
    lost: shallowReadonly(lost),
    check, setUp, logIn, replaceOwn, keepOwn, logOut, expire,
  }
}
