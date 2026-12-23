import { DurableObject } from 'cloudflare:workers'
import { createHash, randomBytes } from 'node:crypto'
import { MINUTE, commitDocument } from '../../src/domain/index.js'
import { hashPassword, verifyPassword } from './password.js'

const MIN_PASSWORD_LENGTH = 8
const MAX_FAILURES = 5
const LOCK_MINUTES = 15 // 輸錯的次數也只記這麼久，從最後一次起算

const DAY = 24 * 60 * MINUTE
const TOKEN_LIFE = 90 * DAY // 憑證這麼久沒有用就失效

const NO_ATTEMPTS = { failures: 0, expiresAt: 0 }

const NOT_LOGGED_IN = { status: 401, body: { error: 'not-logged-in' } }
const INVALID_DOCUMENT = { status: 400, body: { error: 'invalid-document' } }
const locked = (remaining) => ({ status: 429, body: { error: 'locked', minutesLeft: Math.ceil(remaining / MINUTE) } })
const hashToken = (token) => createHash('sha256').update(token).digest('hex')

// 只擋下明顯不是資料文件的內容，免得一次錯誤的寫入蓋掉所有配方
const isDocument = (value) => Number.isInteger(value?.version) && Array.isArray(value.recipes) && value.batch !== undefined

// 整個服務只有一個 Store，保存密碼雜湊、憑證雜湊、輸錯次數和資料文件。每個方法對應一種操作，
// 除了 isLoggedIn 都回傳 { status, body }。方法裡沒有 await，檢查和寫入之間不會插進別的請求。
export class Store extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env)
    ctx.storage.sql.exec('CREATE TABLE IF NOT EXISTS items (name TEXT PRIMARY KEY, value TEXT NOT NULL)')
    ctx.storage.sql.exec('CREATE TABLE IF NOT EXISTS tokens (hash TEXT PRIMARY KEY, used_at INTEGER NOT NULL)')
  }

  status() {
    return { status: 200, body: { configured: this.#get('password') !== null } }
  }

  setUp(password, document) {
    if (this.#get('password')) return { status: 409, body: { error: 'already-configured' } }
    if ([...password].length < MIN_PASSWORD_LENGTH) return { status: 400, body: { error: 'password-too-short' } }
    if (!isDocument(document)) return INVALID_DOCUMENT

    // 清除忘記的密碼後重新設定時，資料文件還在，要保留。
    // 先存資料再存密碼：資料存不進去時還可以重新設定。
    if (!this.#get('document')) this.#set('document', commitDocument(null, document).document)
    this.#set('attempts', NO_ATTEMPTS)
    this.#set('password', hashPassword(password))
    return this.#enter()
  }

  // 暫停登入時連密碼都不比對，所以暫停期間輸入對的密碼也不能登入
  logIn(password) {
    const stored = this.#get('password')
    if (!stored) return { status: 409, body: { error: 'not-configured' } }

    const now = Date.now()
    const recent = this.#get('attempts') ?? NO_ATTEMPTS
    const { failures, expiresAt } = now < recent.expiresAt ? recent : NO_ATTEMPTS
    if (failures === MAX_FAILURES) return locked(expiresAt - now)

    if (verifyPassword(password, stored)) {
      this.#set('attempts', NO_ATTEMPTS)
      return this.#enter()
    }
    this.#set('attempts', { failures: failures + 1, expiresAt: now + LOCK_MINUTES * MINUTE })
    if (failures + 1 === MAX_FAILURES) return locked(LOCK_MINUTES * MINUTE)
    return { status: 401, body: { error: 'wrong-password' } }
  }

  // 讀取請求的內容之前先問一次；read 和 write 自己還會再檢查。
  // 有在用的憑證就往後延，一天最多記一次，每 15 秒的讀取才不會用掉每天的寫入上限
  isLoggedIn(token) {
    const { sql } = this.ctx.storage
    const [hash, now] = [hashToken(token), Date.now()]
    const [found] = sql.exec('SELECT used_at FROM tokens WHERE hash = ? AND used_at > ?', hash, now - TOKEN_LIFE).toArray()
    if (!found) return false
    if (now - found.used_at >= DAY) sql.exec('UPDATE tokens SET used_at = ? WHERE hash = ?', now, hash)
    return true
  }

  logOut(token) {
    this.ctx.storage.sql.exec('DELETE FROM tokens WHERE hash = ?', hashToken(token))
    return { status: 200, body: {} }
  }

  read(token) {
    if (!this.isLoggedIn(token)) return NOT_LOGGED_IN
    return { status: 200, body: this.#get('document') }
  }

  write(token, proposed) {
    if (!this.isLoggedIn(token)) return NOT_LOGGED_IN
    if (!isDocument(proposed)) return INVALID_DOCUMENT

    const { saved, document } = commitDocument(this.#get('document'), proposed)
    if (saved) this.#set('document', document)
    return { status: saved ? 200 : 409, body: document }
  }

  #enter() {
    const { sql } = this.ctx.storage
    const [token, now] = [randomBytes(32).toString('base64url'), Date.now()]
    sql.exec('DELETE FROM tokens WHERE used_at <= ?', now - TOKEN_LIFE)
    sql.exec('INSERT INTO tokens (hash, used_at) VALUES (?, ?)', hashToken(token), now)
    return { status: 200, body: { token, document: this.#get('document') } }
  }

  #get(name) {
    const [row] = this.ctx.storage.sql.exec('SELECT value FROM items WHERE name = ?', name).toArray()
    return row ? JSON.parse(row.value) : null
  }

  #set(name, value) {
    this.ctx.storage.sql.exec('INSERT OR REPLACE INTO items (name, value) VALUES (?, ?)', name, JSON.stringify(value))
  }
}
