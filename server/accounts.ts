import { createHash, randomBytes, scrypt, scryptSync, timingSafeEqual } from 'node:crypto'
import { chmodSync, existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs'
import type { IncomingMessage, ServerResponse } from 'node:http'
import { join } from 'node:path'
import type { Plugin } from 'vite'

/**
 * 帳號伺服器：帳號與戰績存在執行遊戲那台電腦的 data/accounts.json。
 * 安全防護：
 *  - 密碼使用高成本非同步 scrypt (N=32768, r=8, p=1, keylen=64) + 32-byte 隨機鹽值，舊帳號登入時自動透明升級雜湊
 *  - 定時常數驗證 + 虛擬帳號雜湊比對，防止帳號列舉（Timing Attack）
 *  - 256-bit 會話 Token 僅以 SHA-256 雜湊後寫入磁碟（啟動時自動遷移舊版明文 session），並設 30 天有效期
 *  - 真實來源 IP（支援 Caddy X-Forwarded-For）滑動視窗限流 + 單帳號漸進式錯誤鎖定
 *  - 同源檢查（CSRF）+ 嚴格圖片格式檢查（阻擋 SVG XSS）+ 密碼強度檢查
 */
interface Profile {
  nickname: string
  avatarDataUrl: string | null
  wins: number
  losses: number
  totalKos: number
  controls?: unknown
}
interface Rec {
  uid: string
  username: string
  salt: string
  hash: string
  profile: Profile
  createdAt: number
}
interface SessionEntry {
  uid: string
  createdAt: number
  expiresAt: number
}
interface Db {
  accounts: Rec[]
  sessions: Record<string, SessionEntry>
}

const DATA_DIR = join(process.cwd(), 'data')
const DB_FILE = join(DATA_DIR, 'accounts.json')
const SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1000
const MAX_SESSIONS = 5000
const SAFE_AVATAR_RE = /^data:image\/(jpeg|jpg|png|webp);base64,[A-Za-z0-9+/=]+$/i

const SCRYPT_N = 32768
const SCRYPT_R = 8
const SCRYPT_P = 1
const SCRYPT_KEYLEN = 64
const SCRYPT_MAXMEM = 64 * 1024 * 1024

const hashToken = (rawToken: string): string =>
  createHash('sha256').update(rawToken).digest('hex')

function scryptAsync(pw: string, salt: string, keylen: number, opts?: { N?: number; r?: number; p?: number; maxmem?: number }): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    scrypt(pw, salt, keylen, opts ?? {}, (err, derivedKey) => {
      if (err) reject(err)
      else resolve(derivedKey)
    })
  })
}

async function hashPwStrong(pw: string, salt: string): Promise<string> {
  const buf = await scryptAsync(pw, salt, SCRYPT_KEYLEN, {
    N: SCRYPT_N,
    r: SCRYPT_R,
    p: SCRYPT_P,
    maxmem: SCRYPT_MAXMEM,
  })
  return `scrypt$${SCRYPT_N}$${SCRYPT_R}$${SCRYPT_P}$${buf.toString('hex')}`
}

async function verifyPw(pw: string, salt: string, storedHash: string): Promise<{ ok: boolean; upgrade: boolean }> {
  if (storedHash.startsWith('scrypt$')) {
    const parts = storedHash.split('$')
    if (parts.length !== 5) return { ok: false, upgrade: false }
    const n = Number(parts[1]) || SCRYPT_N
    const r = Number(parts[2]) || SCRYPT_R
    const p = Number(parts[3]) || SCRYPT_P
    const hex = parts[4]
    if (!hex || hex.length % 2 !== 0) return { ok: false, upgrade: false }
    const b = Buffer.from(hex, 'hex')
    const a = await scryptAsync(pw, salt, b.length, { N: n, r, p, maxmem: Math.max(SCRYPT_MAXMEM, 128 * n * r * 2) })
    const ok = a.length === b.length && timingSafeEqual(a, b)
    const upgrade = ok && (n < SCRYPT_N || salt.length < 64)
    return { ok, upgrade }
  }
  // 舊版格式相容：scrypt(pw, salt, 32) hex
  if (!storedHash || storedHash.length % 2 !== 0) return { ok: false, upgrade: false }
  const b = Buffer.from(storedHash, 'hex')
  const a = await scryptAsync(pw, salt, b.length || 32)
  const ok = a.length === b.length && timingSafeEqual(a, b)
  return { ok, upgrade: ok }
}

const DUMMY_SALT = '0'.repeat(64)
const DUMMY_HASH = `scrypt$${SCRYPT_N}$${SCRYPT_R}$${SCRYPT_P}$${scryptSync('__smash_dummy_timing_pad__', DUMMY_SALT, SCRYPT_KEYLEN, {
  N: SCRYPT_N,
  r: SCRYPT_R,
  p: SCRYPT_P,
  maxmem: SCRYPT_MAXMEM,
}).toString('hex')}`

let db: Db = { accounts: [], sessions: {} }
let needsInitialPersist = false

try {
  if (existsSync(DB_FILE)) {
    const raw = JSON.parse(readFileSync(DB_FILE, 'utf8'))
    const now = Date.now()
    const accounts: Rec[] = Array.isArray(raw.accounts) ? raw.accounts : []
    const sessions: Record<string, SessionEntry> = {}
    if (raw.sessions && typeof raw.sessions === 'object') {
      for (const [k, v] of Object.entries(raw.sessions as Record<string, unknown>)) {
        if (typeof v === 'string' && v) {
          // 舊版明文 session token：轉存為 SHA-256 雜湊鍵，維持原瀏覽器登入態並抹除明文
          sessions[hashToken(k)] = { uid: v, createdAt: now, expiresAt: now + SESSION_TTL_MS }
          needsInitialPersist = true
        } else if (v && typeof v === 'object') {
          const ent = v as Partial<SessionEntry>
          if (typeof ent.uid === 'string' && typeof ent.expiresAt === 'number' && ent.expiresAt > now) {
            sessions[k] = {
              uid: ent.uid,
              createdAt: typeof ent.createdAt === 'number' ? ent.createdAt : now,
              expiresAt: ent.expiresAt,
            }
          } else {
            needsInitialPersist = true
          }
        }
      }
    }
    db = { accounts, sessions }
  }
} catch (e) {
  console.error('[smash] 讀取 data/accounts.json 失敗，將從空的帳號庫開始：', e)
}

function persist() {
  try {
    if (!existsSync(DATA_DIR)) mkdirSync(DATA_DIR, { recursive: true, mode: 0o700 })
    const tmp = DB_FILE + '.tmp'
    writeFileSync(tmp, JSON.stringify(db), { encoding: 'utf8', mode: 0o600 })
    renameSync(tmp, DB_FILE)
    try { chmodSync(DB_FILE, 0o600) } catch { /* ignore on non-POSIX */ }
  } catch (e) {
    console.error('[smash] 寫入 data/accounts.json 失敗：', e)
  }
}

if (needsInitialPersist) persist()

function genUid(): string {
  const used = new Set(db.accounts.map((a) => a.uid))
  for (let i = 0; i < 64; i++) {
    const c = String(10000000 + Math.floor(Math.random() * 90000000))
    if (!used.has(c)) return c
  }
  return String(Date.now()).slice(-8).padStart(8, '1')
}

const num = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) && v >= 0 ? Math.floor(v) : 0)
function cleanProfile(p: any, fallbackNick: string): Profile {
  const nick = typeof p?.nickname === 'string' ? p.nickname.trim().slice(0, 16) : ''
  const av = typeof p?.avatarDataUrl === 'string' && p.avatarDataUrl.length <= 60_000 && SAFE_AVATAR_RE.test(p.avatarDataUrl) ? p.avatarDataUrl : null
  let controls: unknown = undefined
  if (p?.controls && typeof p.controls === 'object') {
    try {
      if (JSON.stringify(p.controls).length <= 32_000) controls = p.controls
    } catch { /* ignore */ }
  }
  return { nickname: nick || fallbackNick, avatarDataUrl: av, wins: num(p?.wins), losses: num(p?.losses), totalKos: num(p?.totalKos), ...(controls !== undefined ? { controls } : {}) }
}

const WEAK_PW_LIST = new Set([
  '12345678', '123456789', '1234567890', 'password', 'password1', 'passw0rd',
  'qwerty123', 'qwertyui', '11111111', '00000000', '88888888', 'abcdefgh',
  'iloveyou', 'admin123', 'letmein1', 'welcome1', 'aaaaaaaa',
])

export function validatePasswordStrength(pw: string, username?: string): { ok: boolean; error?: string } {
  if (typeof pw !== 'string' || pw.length < 8) return { ok: false, error: '密碼長度至少需要 8 個字元' }
  if (pw.length > 128) return { ok: false, error: '密碼長度不可超過 128 個字元' }
  const low = pw.toLowerCase()
  if (username && low === username.trim().toLowerCase()) {
    return { ok: false, error: '密碼不可與帳號相同' }
  }
  if (WEAK_PW_LIST.has(low)) {
    return { ok: false, error: '此密碼過於常見，請換一組更安全的密碼' }
  }
  let kinds = 0
  if (/[a-z]/.test(pw)) kinds++
  if (/[A-Z]/.test(pw)) kinds++
  if (/[0-9]/.test(pw)) kinds++
  if (/[^a-zA-Z0-9]/.test(pw)) kinds++
  if (pw.length < 12 && kinds < 2) {
    return { ok: false, error: '密碼需包含至少 2 種字元（例如英文＋數字）或滿 12 字元' }
  }
  return { ok: true }
}

// 取得真實來源 IP（支援 Caddy 反向代理轉發）
export function getClientIp(req: IncomingMessage): string {
  const remote = req.socket.remoteAddress ?? '?'
  const isLoopback = remote === '127.0.0.1' || remote === '::1' || remote === '::ffff:127.0.0.1'
  if (isLoopback) {
    const xff = req.headers['x-forwarded-for']
    const rawXff = Array.isArray(xff) ? xff[xff.length - 1] : xff
    if (typeof rawXff === 'string' && rawXff.trim()) {
      const parts = rawXff.split(',').map((s) => s.trim()).filter(Boolean)
      if (parts.length > 0) return parts[parts.length - 1]
    }
    const xri = req.headers['x-real-ip']
    if (typeof xri === 'string' && xri.trim()) return xri.trim()
  }
  return remote
}

export function isSameOriginRequest(req: IncomingMessage): boolean {
  const sfs = String(req.headers['sec-fetch-site'] ?? '').toLowerCase()
  if (sfs === 'cross-site') return false
  const origin = req.headers.origin
  if (typeof origin === 'string' && origin) {
    const host = req.headers.host
    if (!host) return false
    try {
      const parsed = new URL(origin)
      return parsed.host === host
    } catch {
      return false
    }
  }
  return true
}

export function extractToken(req: IncomingMessage, body?: any): string | null {
  const auth = req.headers.authorization
  if (typeof auth === 'string') {
    const m = /^Bearer\s+(.+)$/i.exec(auth.trim())
    if (m && m[1]) return m[1].trim()
  }
  return typeof body?.token === 'string' && body.token.trim() ? body.token.trim() : null
}

// 滑動視窗 IP 限流 + 單帳號漸進鎖定
const ipHits = new Map<string, number[]>()
function isIpLimited(bucket: string, ip: string, maxCount: number, windowMs: number): boolean {
  const key = `${bucket}:${ip}`
  const now = Date.now()
  const arr = (ipHits.get(key) ?? []).filter((t) => now - t <= windowMs)
  if (arr.length === 0) ipHits.delete(key)
  else ipHits.set(key, arr)
  return arr.length >= maxCount
}
function recordIpHit(bucket: string, ip: string, windowMs: number) {
  const key = `${bucket}:${ip}`
  const now = Date.now()
  const arr = (ipHits.get(key) ?? []).filter((t) => now - t <= windowMs)
  arr.push(now)
  ipHits.set(key, arr)
}

const acctLocks = new Map<string, { fails: number; lockUntil: number; lastFailAt: number }>()
function checkAccountLock(usernameKey: string): number {
  const rec = acctLocks.get(usernameKey)
  if (!rec) return 0
  const now = Date.now()
  if (now - rec.lastFailAt > 30 * 60_000 && now >= rec.lockUntil) {
    acctLocks.delete(usernameKey)
    return 0
  }
  return rec.lockUntil > now ? Math.ceil((rec.lockUntil - now) / 1000) : 0
}
function recordAccountFail(usernameKey: string): number {
  const now = Date.now()
  const prev = acctLocks.get(usernameKey)
  const fails = prev && now - prev.lastFailAt <= 30 * 60_000 ? prev.fails + 1 : 1
  let lockMs = 0
  if (fails >= 15) lockMs = 15 * 60_000
  else if (fails >= 10) lockMs = 5 * 60_000
  else if (fails >= 5) lockMs = 60_000
  const lockUntil = Math.max(prev?.lockUntil ?? 0, now + lockMs)
  acctLocks.set(usernameKey, { fails, lockUntil, lastFailAt: now })
  return lockMs > 0 ? Math.ceil(lockMs / 1000) : 0
}
function clearAccountFail(usernameKey: string) {
  acctLocks.delete(usernameKey)
}

function readBody(req: IncomingMessage): Promise<any> {
  return new Promise((resolve, reject) => {
    let size = 0
    const chunks: Buffer[] = []
    req.on('data', (c: Buffer) => {
      size += c.length
      if (size > 1_000_000) { reject(new Error('too large')); req.destroy(); return }
      chunks.push(c)
    })
    req.on('end', () => {
      try { resolve(JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}')) } catch { reject(new Error('bad json')) }
    })
    req.on('error', reject)
  })
}

function send(res: ServerResponse, status: number, body: unknown) {
  res.statusCode = status
  res.setHeader('Content-Type', 'application/json; charset=utf-8')
  res.setHeader('Cache-Control', 'no-store')
  res.setHeader('X-Content-Type-Options', 'nosniff')
  res.end(JSON.stringify(body))
}

function pruneSessions() {
  const now = Date.now()
  const entries = Object.entries(db.sessions)
  for (const [k, ent] of entries) {
    if (!ent || typeof ent !== 'object' || ent.expiresAt <= now) delete db.sessions[k]
  }
  const active = Object.entries(db.sessions)
  if (active.length > MAX_SESSIONS) {
    active.sort((a, b) => a[1].createdAt - b[1].createdAt)
    for (const [k] of active.slice(0, active.length - MAX_SESSIONS)) delete db.sessions[k]
  }
}

function issueSession(rec: Rec): string {
  const rawToken = randomBytes(32).toString('hex')
  const now = Date.now()
  db.sessions[hashToken(rawToken)] = { uid: rec.uid, createdAt: now, expiresAt: now + SESSION_TTL_MS }
  pruneSessions()
  persist()
  return rawToken
}

function revokeAllUserSessions(uid: string) {
  for (const [k, ent] of Object.entries(db.sessions)) {
    if (ent?.uid === uid) delete db.sessions[k]
  }
}

const byToken = (token: unknown): Rec | null => {
  if (typeof token !== 'string' || token.length < 16 || token.length > 256) return null
  const hashed = hashToken(token)
  const ent = db.sessions[hashed]
  if (!ent) return null
  if (ent.expiresAt <= Date.now()) {
    delete db.sessions[hashed]
    persist()
    return null
  }
  return db.accounts.find((a) => a.uid === ent.uid) ?? null
}

export function getAccountByUid(uid: string): { uid: string; username: string; profile: Profile } | null {
  const rec = db.accounts.find((a) => a.uid === uid)
  return rec ? { uid: rec.uid, username: rec.username, profile: rec.profile } : null
}

export function getAccountByToken(token: unknown): { uid: string; username: string; profile: Profile } | null {
  const rec = byToken(token)
  return rec ? { uid: rec.uid, username: rec.username, profile: rec.profile } : null
}

export async function handleAccountRequest(req: IncomingMessage, res: ServerResponse, next: () => void) {
  if (req.method !== 'POST') { next(); return }
  const route = (req.url ?? '').split('?')[0]
  if (!['/register', '/login', '/me', '/save', '/logout', '/change-password', '/logout-all'].includes(route)) {
    next()
    return
  }
  if (!isSameOriginRequest(req)) {
    send(res, 403, { ok: false, error: '跨站請求被拒絕' })
    return
  }
  const ct = String(req.headers['content-type'] ?? '').toLowerCase()
  if (!ct.includes('application/json')) {
    send(res, 415, { ok: false, error: '僅接受 JSON 請求格式' })
    return
  }

  const ip = getClientIp(req)
  let body: any
  try { body = await readBody(req) } catch { send(res, 400, { ok: false, error: '請求格式錯誤' }); return }
  const tokenInput = extractToken(req, body)

  if (route === '/register') {
    if (isIpLimited('register_ok', ip, 5, 15 * 60_000) || isIpLimited('register_req', ip, 25, 15 * 60_000)) {
      send(res, 429, { ok: false, error: '註冊請求過於頻繁，請 15 分鐘後再試' })
      return
    }
    recordIpHit('register_req', ip, 15 * 60_000)

    const username = String(body.username ?? '').trim()
    const password = String(body.password ?? '')
    if (!/^[a-zA-Z0-9_]{3,16}$/.test(username)) { send(res, 200, { ok: false, error: '帳號需為 3~16 位英文、數字或底線' }); return }
    const pwCheck = validatePasswordStrength(password, username)
    if (!pwCheck.ok) { send(res, 200, { ok: false, error: pwCheck.error }); return }
    if (db.accounts.some((a) => a.username.toLowerCase() === username.toLowerCase())) { send(res, 200, { ok: false, error: '此帳號已被註冊' }); return }

    recordIpHit('register_ok', ip, 15 * 60_000)

    const uid = genUid()
    const salt = randomBytes(32).toString('hex')
    const hash = await hashPwStrong(password, salt)
    const rec: Rec = {
      uid, username, salt, hash, createdAt: Date.now(),
      profile: cleanProfile({ nickname: String(body.nickname ?? '') }, username.slice(0, 16)),
    }
    db.accounts.push(rec)
    const token = issueSession(rec)
    send(res, 200, { ok: true, uid, username, token, profile: rec.profile })
    return
  }

  if (route === '/login') {
    if (isIpLimited('login_fail', ip, 15, 5 * 60_000)) {
      send(res, 429, { ok: false, error: '錯誤次數過多，請稍後再試' })
      return
    }
    const username = String(body.username ?? '').trim()
    const password = String(body.password ?? '')
    if (!username || !password) { send(res, 200, { ok: false, error: '請輸入帳號與密碼' }); return }
    const uKey = username.toLowerCase()
    const lockSec = checkAccountLock(uKey)
    if (lockSec > 0) {
      send(res, 429, { ok: false, error: `此帳號密碼錯誤過多已被暫時鎖定，請於 ${lockSec} 秒後再試` })
      return
    }

    const rec = db.accounts.find((a) => a.username.toLowerCase() === uKey)
    if (!rec) {
      // 定時常數填充：無論帳號是否存在都執行完整 scrypt，避免時序側信道探測帳號
      await verifyPw(password, DUMMY_SALT, DUMMY_HASH)
      recordIpHit('login_fail', ip, 5 * 60_000)
      recordAccountFail(uKey)
      send(res, 200, { ok: false, error: '帳號或密碼錯誤' })
      return
    }

    const v = await verifyPw(password, rec.salt, rec.hash)
    if (!v.ok) {
      recordIpHit('login_fail', ip, 5 * 60_000)
      const lockedFor = recordAccountFail(uKey)
      if (lockedFor > 0) {
        send(res, 429, { ok: false, error: `密碼錯誤次數過多，帳號已暫時鎖定 ${lockedFor} 秒` })
      } else {
        send(res, 200, { ok: false, error: '帳號或密碼錯誤' })
      }
      return
    }

    clearAccountFail(uKey)
    if (v.upgrade) {
      rec.salt = randomBytes(32).toString('hex')
      rec.hash = await hashPwStrong(password, rec.salt)
    }
    const token = issueSession(rec)
    send(res, 200, { ok: true, uid: rec.uid, username: rec.username, token, profile: rec.profile })
    return
  }

  if (route === '/me') {
    const rec = byToken(tokenInput)
    if (!rec) { send(res, 200, { ok: false, error: '登入已失效，請重新登入' }); return }
    send(res, 200, { ok: true, uid: rec.uid, username: rec.username, profile: rec.profile })
    return
  }

  if (route === '/save') {
    const rec = byToken(tokenInput)
    if (!rec) { send(res, 200, { ok: false, error: '登入已失效，請重新登入' }); return }
    rec.profile = cleanProfile(body.profile, rec.profile.nickname)
    persist()
    send(res, 200, { ok: true })
    return
  }

  if (route === '/change-password') {
    if (isIpLimited('chpw_fail', ip, 10, 15 * 60_000)) {
      send(res, 429, { ok: false, error: '嘗試次數過多，請稍後再試' })
      return
    }
    const rec = byToken(tokenInput)
    if (!rec) { send(res, 200, { ok: false, error: '登入已失效，請重新登入' }); return }
    const currentPassword = String(body.currentPassword ?? '')
    const newPassword = String(body.newPassword ?? '')
    if (!currentPassword || !newPassword) {
      send(res, 200, { ok: false, error: '請輸入目前密碼與新密碼' })
      return
    }
    const v = await verifyPw(currentPassword, rec.salt, rec.hash)
    if (!v.ok) {
      recordIpHit('chpw_fail', ip, 15 * 60_000)
      send(res, 200, { ok: false, error: '目前密碼錯誤' })
      return
    }
    if (currentPassword === newPassword) {
      send(res, 200, { ok: false, error: '新密碼不可與目前密碼相同' })
      return
    }
    const pwCheck = validatePasswordStrength(newPassword, rec.username)
    if (!pwCheck.ok) {
      send(res, 200, { ok: false, error: pwCheck.error })
      return
    }
    rec.salt = randomBytes(32).toString('hex')
    rec.hash = await hashPwStrong(newPassword, rec.salt)
    revokeAllUserSessions(rec.uid)
    const token = issueSession(rec)
    send(res, 200, { ok: true, token })
    return
  }

  if (route === '/logout-all') {
    const rec = byToken(tokenInput)
    if (!rec) { send(res, 200, { ok: false, error: '登入已失效，請重新登入' }); return }
    revokeAllUserSessions(rec.uid)
    persist()
    send(res, 200, { ok: true })
    return
  }

  if (route === '/logout') {
    if (tokenInput) {
      delete db.sessions[hashToken(tokenInput)]
      persist()
    }
    send(res, 200, { ok: true })
    return
  }

  next()
}

export function smashAccountsPlugin(): Plugin {
  const mount = (server: { middlewares: { use: (path: string, fn: (req: IncomingMessage, res: ServerResponse, next: () => void) => void) => void } }) => {
    server.middlewares.use('/api/account', (req, res, next) => { void handleAccountRequest(req, res, next) })
  }
  return { name: 'smash-accounts', configureServer: mount, configurePreviewServer: mount }
}
