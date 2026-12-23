// 密碼只存 scrypt 雜湊。參數和鹽跟著雜湊一起存，以後調整參數時舊的雜湊仍然驗得出來。
// 用同步版本：算雜湊時物件不會處理別的請求，同時送來的猜測就繞不過輸錯次數。
import { randomBytes, scryptSync, timingSafeEqual } from 'node:crypto'

const COST = { N: 16384, r: 8, p: 5 }
const HASH_BYTES = 32

const scrypt = (password, salt, { N, r, p }) => (
  scryptSync(password, Buffer.from(salt, 'base64'), HASH_BYTES, { N, r, p, maxmem: 256 * N * r })
)

export function hashPassword(password) {
  const salt = randomBytes(16).toString('base64')
  return { algorithm: 'scrypt', ...COST, salt, hash: scrypt(password, salt, COST).toString('base64') }
}

export function verifyPassword(password, { salt, hash, ...cost }) {
  return timingSafeEqual(scrypt(password, salt, cost), Buffer.from(hash, 'base64'))
}
