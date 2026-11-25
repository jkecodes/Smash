import { randomBytes, scryptSync, timingSafeEqual } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs'
import type { IncomingMessage, ServerResponse } from 'node:http'
import { join } from 'node:path'
import type { Plugin } from 'vite'

/**
 * 帳號伺服器：帳號與戰績存在執行遊戲那台電腦的 data/accounts.json，
 * 所以不同裝置（電腦、iPad、手機）連到同一個遊戲網址就能用同一個帳號。
 * 密碼用 scrypt 加鹽雜湊，伺服器不存明文；登入後發一組 token 給瀏覽器代替密碼。
 */
interface Profile { nickname: string; avatarDataUrl: string | null; wins: number; losses: number; totalKos: number; controls?: unknown }
interface Rec { uid: string; username: string; salt: string; hash: string; profile: Profile; createdAt: number }
interface Db { accounts: Rec[]; sessions: Record<string, string> }

const DATA_DIR = join(process.cwd(), 'data')
const DB_FILE = join(DATA_DIR, 'accounts.json')

let db: Db = { accounts: [], sessions: {} }
try {
  if (existsSync(DB_FILE)) {
    const raw = JSON.parse(readFileSync(DB_FILE, 'utf8'))
    db = { accounts: Array.isArray(raw.accounts) ? raw.accounts : [], sessions: raw.sessions && typeof raw.sessions === 'object' ? raw.sessions : {} }
  }
} catch (e) {
  console.error('[smash] 讀取 data/accounts.json 失敗，將從空的帳號庫開始：', e)
}

function persist() {
  try {
    if (!existsSync(DATA_DIR)) mkdirSync(DATA_DIR, { recursive: true })
    const tmp = DB_FILE + '.tmp'
    writeFileSync(tmp, JSON.stringify(db), 'utf8')
    renameSync(tmp, DB_FILE)
  } catch (e) {
    console.error('[smash] 寫入 data/accounts.json 失敗：', e)
  }
}

const hashPw = (pw: string, salt: string) => scryptSync(pw, salt, 32).toString('hex')
const samePw = (pw: string, salt: string, hash: string) => {
  const a = Buffer.from(hashPw(pw, salt), 'hex')
  const b = Buffer.from(hash, 'hex')
  return a.length === b.length && timingSafeEqual(a, b)
}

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
  const av = typeof p?.avatarDataUrl === 'string' && p.avatarDataUrl.startsWith('data:image/') && p.avatarDataUrl.length <= 400_000 ? p.avatarDataUrl : null
  let controls: unknown = undefined
  if (p?.controls && typeof p.controls === 'object') {
    try {
      if (JSON.stringify(p.controls).length <= 32_000) controls = p.controls
    } catch { /* ignore */ }
  }
  return { nickname: nick || fallbackNick, avatarDataUrl: av, wins: num(p?.wins), losses: num(p?.losses), totalKos: num(p?.totalKos), ...(controls !== undefined ? { controls } : {}) }
}

// 簡單防暴力破解：同一個來源 1 分鐘內失敗超過 10 次就先擋住
const fails = new Map<string, { n: number; t: number }>()
const blocked = (ip: string) => {
  const f = fails.get(ip)
  if (!f) return false
  if (Date.now() - f.t > 60_000) { fails.delete(ip); return false }
  return f.n >= 10
}
const addFail = (ip: string) => {
  const f = fails.get(ip)
  if (!f || Date.now() - f.t > 60_000) fails.set(ip, { n: 1, t: Date.now() })
  else f.n++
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
  res.end(JSON.stringify(body))
}

function session(rec: Rec) {
  const token = randomBytes(24).toString('hex')
  db.sessions[token] = rec.uid
  const tokens = Object.keys(db.sessions)
  if (tokens.length > 5000) for (const t of tokens.slice(0, tokens.length - 5000)) delete db.sessions[t] // 只留最近的登入
  persist()
  return token
}
const byToken = (token: unknown) => {
  const uid = typeof token === 'string' ? db.sessions[token] : undefined
  return uid ? db.accounts.find((a) => a.uid === uid) ?? null : null
}

async function handle(req: IncomingMessage, res: ServerResponse, next: () => void) {
  if (req.method !== 'POST') { next(); return }
  const route = (req.url ?? '').split('?')[0]
  const ip = req.socket.remoteAddress ?? '?'
  let body: any
  try { body = await readBody(req) } catch { send(res, 400, { ok: false, error: '請求格式錯誤' }); return }

  if (route === '/register') {
    const username = String(body.username ?? '').trim()
    const password = String(body.password ?? '')
    if (!/^[a-zA-Z0-9_]{3,16}$/.test(username)) { send(res, 200, { ok: false, error: '帳號需為 3~16 位英文、數字或底線' }); return }
    if (password.length < 4 || password.length > 128) { send(res, 200, { ok: false, error: '密碼長度至少需要 4 個字元' }); return }
    if (db.accounts.some((a) => a.username.toLowerCase() === username.toLowerCase())) { send(res, 200, { ok: false, error: '此帳號已被註冊' }); return }
    const uid = genUid()
    const salt = randomBytes(16).toString('hex')
    const rec: Rec = {
      uid, username, salt, hash: hashPw(password, salt), createdAt: Date.now(),
      profile: cleanProfile({ nickname: String(body.nickname ?? '') }, username.slice(0, 16)),
    }
    db.accounts.push(rec)
    const token = session(rec)
    send(res, 200, { ok: true, uid, username, token, profile: rec.profile })
    return
  }

  if (route === '/login') {
    if (blocked(ip)) { send(res, 429, { ok: false, error: '嘗試次數太多，請一分鐘後再試' }); return }
    const username = String(body.username ?? '').trim()
    const password = String(body.password ?? '')
    if (!username || !password) { send(res, 200, { ok: false, error: '請輸入帳號與密碼' }); return }
    const rec = db.accounts.find((a) => a.username.toLowerCase() === username.toLowerCase())
    if (!rec) { addFail(ip); send(res, 200, { ok: false, error: '找不到此帳號' }); return }
    if (!samePw(password, rec.salt, rec.hash)) { addFail(ip); send(res, 200, { ok: false, error: '密碼錯誤' }); return }
    const token = session(rec)
    send(res, 200, { ok: true, uid: rec.uid, username: rec.username, token, profile: rec.profile })
    return
  }

  if (route === '/me') {
    const rec = byToken(body.token)
    if (!rec) { send(res, 200, { ok: false, error: '登入已失效，請重新登入' }); return }
    send(res, 200, { ok: true, uid: rec.uid, username: rec.username, profile: rec.profile })
    return
  }

  if (route === '/save') {
    const rec = byToken(body.token)
    if (!rec) { send(res, 200, { ok: false, error: '登入已失效，請重新登入' }); return }
    rec.profile = cleanProfile(body.profile, rec.profile.nickname)
    persist()
    send(res, 200, { ok: true })
    return
  }

  if (route === '/logout') {
    if (typeof body.token === 'string') { delete db.sessions[body.token]; persist() }
    send(res, 200, { ok: true })
    return
  }

  next()
}

export function smashAccountsPlugin(): Plugin {
  const mount = (server: { middlewares: { use: (path: string, fn: (req: IncomingMessage, res: ServerResponse, next: () => void) => void) => void } }) => {
    server.middlewares.use('/api/account', (req, res, next) => { void handle(req, res, next) })
  }
  return { name: 'smash-accounts', configureServer: mount, configurePreviewServer: mount }
}
