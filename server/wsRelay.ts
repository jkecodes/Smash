import { createHash } from 'node:crypto'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import type { IncomingMessage, ServerResponse } from 'node:http'
import { dirname, resolve } from 'node:path'
import type { Duplex } from 'node:stream'
import type { Plugin } from 'vite'
import { extractToken, getAccountByToken, getAccountByUid, isSameOriginRequest } from './accounts'

interface Client {
  socket: Duplex
  roomCode: string | null
  slot: string | null
  /** 支援同一裝置接 2 支以上手把（多本機玩家同時加入同一連線房間，總人數嚴格上限 8 人） */
  slots: string[]
  isHost: boolean
  buf: Buffer
  fragBuf: Buffer[]
  uid: string | null
  nickname: string
  avatar: string | null
  inMatch: boolean
}

interface FriendData {
  /** uid -> 好友 UID 清單 */
  friends: Record<string, string[]>
  /** targetUid -> 待處理邀請者 UID 清單 */
  requests: Record<string, string[]>
  /** uid -> 最近已知的暱稱、頭貼與對戰戰績 */
  profiles: Record<string, { nickname: string; avatar: string | null; wins?: number; losses?: number; totalKos?: number; lastSeenAt?: number }>
}

const FRIENDS_FILE = resolve(process.cwd(), 'server', 'friends-data.json')
function loadFriendData(): FriendData {
  try {
    const raw = readFileSync(FRIENDS_FILE, 'utf8')
    const p = JSON.parse(raw)
    return {
      friends: p?.friends && typeof p.friends === 'object' ? p.friends : {},
      requests: p?.requests && typeof p.requests === 'object' ? p.requests : {},
      profiles: p?.profiles && typeof p.profiles === 'object' ? p.profiles : {},
    }
  } catch {
    return { friends: {}, requests: {}, profiles: {} }
  }
}
function saveFriendData(d: FriendData) {
  try {
    mkdirSync(dirname(FRIENDS_FILE), { recursive: true })
    writeFileSync(FRIENDS_FILE, JSON.stringify(d), 'utf8')
  } catch { /* ignore */ }
}

interface Room {
  code: string
  host: Client
  guests: Map<string, Client>
}

const SLOTS = ['p1', 'p2', 'p3', 'p4', 'p5', 'p6', 'p7', 'p8']

function encodeFrame(text: string): Buffer {
  const payload = Buffer.from(text, 'utf8')
  const len = payload.length
  if (len < 126) {
    const out = Buffer.allocUnsafe(2 + len)
    out[0] = 0x81
    out[1] = len
    payload.copy(out, 2)
    return out
  }
  if (len < 65536) {
    const out = Buffer.allocUnsafe(4 + len)
    out[0] = 0x81
    out[1] = 126
    out.writeUInt16BE(len, 2)
    payload.copy(out, 4)
    return out
  }
  const out = Buffer.allocUnsafe(10 + len)
  out[0] = 0x81
  out[1] = 127
  out.writeBigUInt64BE(BigInt(len), 2)
  payload.copy(out, 10)
  return out
}

function sendJson(c: Client, obj: unknown) {
  if (c.socket.destroyed) return
  // 對方收得太慢（網路塞住）時，丟掉舊的狀態快照，避免越積越多造成「按了過幾秒才動」
  if ((obj as any)?.type === 'state' && c.socket.writableLength > 24 * 1024) return
  try {
    c.socket.write(encodeFrame(JSON.stringify(obj)))
  } catch { /* ignore */ }
}

function decodeFrames(c: Client, onText: (txt: string) => void) {
  while (c.buf.length >= 2) {
    const b0 = c.buf[0]
    const b1 = c.buf[1]
    const fin = (b0 & 0x80) !== 0
    const opcode = b0 & 0x0f
    const masked = (b1 & 0x80) !== 0
    let len = b1 & 0x7f
    let off = 2
    if (len === 126) {
      if (c.buf.length < 4) return
      len = c.buf.readUInt16BE(2)
      off = 4
    } else if (len === 127) {
      if (c.buf.length < 10) return
      len = Number(c.buf.readBigUInt64BE(2))
      off = 10
    }
    const maskLen = masked ? 4 : 0
    if (c.buf.length < off + maskLen + len) return
    const payload = Buffer.allocUnsafe(len)
    if (masked) {
      const mask = c.buf.subarray(off, off + 4)
      const data = c.buf.subarray(off + 4, off + 4 + len)
      for (let i = 0; i < len; i++) payload[i] = data[i] ^ mask[i & 3]
    } else {
      c.buf.subarray(off, off + len).copy(payload)
    }
    c.buf = c.buf.subarray(off + maskLen + len)
    if (opcode === 0x8) {
      c.socket.end()
      return
    }
    if (opcode === 0x9) {
      // Pong
      const pong = Buffer.allocUnsafe(2 + payload.length)
      pong[0] = 0x8a
      pong[1] = payload.length
      payload.copy(pong, 2)
      c.socket.write(pong)
      continue
    }
    if (opcode === 0x1 || opcode === 0x0) {
      if (opcode === 0x1) c.fragBuf = [payload]
      else c.fragBuf.push(payload)
      if (fin && c.fragBuf.length > 0) {
        const full = c.fragBuf.length === 1 ? c.fragBuf[0] : Buffer.concat(c.fragBuf)
        c.fragBuf = []
        onText(full.toString('utf8'))
      }
    }
  }
}

const isGuestUid = (u: string | null | undefined) => !u || u.trim().toUpperCase() === 'GUEST'
const HTTP_ONLINE_TTL_MS = 25_000
const ROOM_INVITE_TTL_MS = 120_000

function readJsonBody(req: IncomingMessage): Promise<any> {
  return new Promise((resolveBody, reject) => {
    let size = 0
    const chunks: Buffer[] = []
    req.on('data', (c: Buffer) => {
      size += c.length
      if (size > 256_000) { reject(new Error('too large')); req.destroy(); return }
      chunks.push(c)
    })
    req.on('end', () => {
      try { resolveBody(JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}')) } catch { reject(new Error('bad json')) }
    })
    req.on('error', reject)
  })
}

function sendHttpJson(res: ServerResponse, status: number, body: unknown) {
  res.statusCode = status
  res.setHeader('Content-Type', 'application/json; charset=utf-8')
  res.setHeader('Cache-Control', 'no-store')
  res.end(JSON.stringify(body))
}

function createFriendHub() {
  const onlineByUid = new Map<string, Set<Client>>()
  const httpOnlineUntil = new Map<string, number>()
  const httpInMatch = new Map<string, boolean>()
  const pendingRoomInvites = new Map<string, Array<{ fromUid: string; roomCode: string; at: number }>>()
  const fData = loadFriendData()

  const addOnline = (uid: string, c: Client) => {
    let set = onlineByUid.get(uid)
    if (!set) { set = new Set<Client>(); onlineByUid.set(uid, set) }
    set.add(c)
  }
  const removeOnline = (uid: string, c: Client) => {
    const set = onlineByUid.get(uid)
    if (!set) return false
    set.delete(c)
    if (set.size === 0) {
      onlineByUid.delete(uid)
      if (fData.profiles[uid]) {
        fData.profiles[uid].lastSeenAt = Date.now()
        saveFriendData(fData)
      }
      return true
    }
    return false
  }
  const pickPrimary = (uid: string): Client | undefined => {
    const set = onlineByUid.get(uid)
    if (!set || set.size === 0) return undefined
    for (const c of set) if (!c.inMatch) return c
    return set.values().next().value
  }
  const isUidOnline = (uid: string): boolean => {
    const set = onlineByUid.get(uid)
    if (set && set.size > 0) return true
    return (httpOnlineUntil.get(uid) ?? 0) > Date.now()
  }
  const isUidInMatch = (uid: string): boolean => {
    const set = onlineByUid.get(uid)
    if (set && set.size > 0) {
      for (const c of set) if (c.inMatch) return true
      return false
    }
    if ((httpOnlineUntil.get(uid) ?? 0) > Date.now()) return !!httpInMatch.get(uid)
    return false
  }
  const sendToUid = (uid: string, obj: unknown) => {
    const set = onlineByUid.get(uid)
    if (!set) return
    for (const c of set) sendJson(c, obj)
  }

  const userSummary = (uid: string) => {
    const oc = pickPrimary(uid)
    const prof = fData.profiles[uid]
    const acc = getAccountByUid(uid)?.profile
    const online = isUidOnline(uid)
    const httpUntil = httpOnlineUntil.get(uid)
    const inferredHttpLastSeen = httpUntil ? httpUntil - HTTP_ONLINE_TTL_MS : 0
    const lastSeenAt = online ? Date.now() : (prof?.lastSeenAt ?? (inferredHttpLastSeen > 0 ? inferredHttpLastSeen : null))
    return {
      uid,
      nickname: oc?.nickname || prof?.nickname || acc?.nickname || `Player ${uid.slice(-4)}`,
      avatar: oc?.avatar ?? prof?.avatar ?? acc?.avatarDataUrl ?? null,
      online,
      inMatch: isUidInMatch(uid),
      lastSeenAt,
      wins: Math.max(prof?.wins ?? 0, acc?.wins ?? 0),
      losses: Math.max(prof?.losses ?? 0, acc?.losses ?? 0),
      totalKos: Math.max(prof?.totalKos ?? 0, acc?.totalKos ?? 0),
    }
  }

  const buildLeaderboard = () =>
    Object.keys(fData.profiles)
      .filter((uid) => uid.toUpperCase() !== 'GUEST')
      .map(userSummary)
      .sort((a, b) => (b.wins - a.wins) || (b.totalKos - a.totalKos) || (a.losses - b.losses))
      .slice(0, 30)

  const buildSyncPayload = (uid: string | null) => {
    if (!uid || isGuestUid(uid)) {
      return { friends: [], incoming: [], outgoing: [], leaderboard: buildLeaderboard(), roomInvites: [] as Array<{ from: ReturnType<typeof userSummary>; roomCode: string; at: number }> }
    }
    const flist = (fData.friends[uid] ?? []).map(userSummary)
    const incoming = (fData.requests[uid] ?? []).map(userSummary)
    const outgoing: ReturnType<typeof userSummary>[] = []
    for (const [targetUid, reqs] of Object.entries(fData.requests)) {
      if (reqs.includes(uid)) outgoing.push(userSummary(targetUid))
    }
    const now = Date.now()
    const rawInvites = (pendingRoomInvites.get(uid) ?? []).filter((x) => now - x.at <= ROOM_INVITE_TTL_MS)
    if (rawInvites.length > 0) pendingRoomInvites.set(uid, rawInvites)
    else pendingRoomInvites.delete(uid)
    const roomInvites = rawInvites.map((x) => ({ from: userSummary(x.fromUid), roomCode: x.roomCode, at: x.at }))
    return { friends: flist, incoming, outgoing, leaderboard: buildLeaderboard(), roomInvites }
  }

  const syncFriendsTo = (uid: string) => {
    const set = onlineByUid.get(uid)
    if (!set || set.size === 0) return
    const payload = buildSyncPayload(uid)
    const msg = { type: 'friendsSync', friends: payload.friends, incoming: payload.incoming, outgoing: payload.outgoing, leaderboard: payload.leaderboard }
    for (const c of set) sendJson(c, msg)
  }

  const notifyFriendStatus = (uid: string) => {
    const u = userSummary(uid)
    const payload = {
      type: 'friendStatus',
      uid,
      online: u.online,
      inMatch: u.inMatch,
      lastSeenAt: u.lastSeenAt,
      nickname: u.nickname,
      avatar: u.avatar,
      wins: u.wins,
      losses: u.losses,
      totalKos: u.totalKos,
    }
    const targets = new Set<string>(fData.friends[uid] ?? [])
    for (const reqFrom of fData.requests[uid] ?? []) targets.add(reqFrom)
    for (const [targetUid, reqs] of Object.entries(fData.requests)) {
      if (reqs.includes(uid)) targets.add(targetUid)
    }
    for (const tUid of targets) sendToUid(tUid, payload)
  }

  const upsertPresence = (
    uid: string,
    info: { nickname?: unknown; avatar?: unknown; wins?: unknown; losses?: unknown; totalKos?: unknown; inMatch?: unknown },
    fromHttp: boolean
  ) => {
    const accProf = getAccountByUid(uid)?.profile
    const prevProf = fData.profiles[uid]
    const rawNick = typeof info.nickname === 'string' ? info.nickname.trim().slice(0, 18) : ''
    const nickname = rawNick || accProf?.nickname || prevProf?.nickname || 'PLAYER'
    const SAFE_AVATAR_RE = /^data:image\/(jpeg|jpg|png|webp);base64,[A-Za-z0-9+/=]+$/i
    const msgAv = typeof info.avatar === 'string' && info.avatar.length <= 60_000 && SAFE_AVATAR_RE.test(info.avatar) ? info.avatar : null
    const avatar = msgAv ?? accProf?.avatarDataUrl ?? prevProf?.avatar ?? null
    const mW = typeof info.wins === 'number' && Number.isFinite(info.wins) ? Math.max(0, Math.floor(info.wins)) : 0
    const mL = typeof info.losses === 'number' && Number.isFinite(info.losses) ? Math.max(0, Math.floor(info.losses)) : 0
    const mK = typeof info.totalKos === 'number' && Number.isFinite(info.totalKos) ? Math.max(0, Math.floor(info.totalKos)) : 0
    const wins = Math.max(mW, prevProf?.wins ?? 0, accProf?.wins ?? 0)
    const losses = Math.max(mL, prevProf?.losses ?? 0, accProf?.losses ?? 0)
    const totalKos = Math.max(mK, prevProf?.totalKos ?? 0, accProf?.totalKos ?? 0)
    const now = Date.now()
    const changed =
      !prevProf ||
      prevProf.nickname !== nickname ||
      prevProf.avatar !== avatar ||
      (prevProf.wins ?? 0) !== wins ||
      (prevProf.losses ?? 0) !== losses ||
      (prevProf.totalKos ?? 0) !== totalKos
    const needLastSeenSave = !prevProf?.lastSeenAt || now - prevProf.lastSeenAt >= 60_000
    fData.profiles[uid] = { nickname, avatar, wins, losses, totalKos, lastSeenAt: now }
    if (fromHttp) {
      httpOnlineUntil.set(uid, now + HTTP_ONLINE_TTL_MS)
      if (typeof info.inMatch === 'boolean') httpInMatch.set(uid, info.inMatch)
    }
    if (changed || needLastSeenSave) saveFriendData(fData)
    return { nickname, avatar, wins, losses, totalKos, lastSeenAt: now }
  }

  const doFriendRequest = (myUid: string, rawTargetUid: string): { ok: boolean; message: string } => {
    const targetUid = rawTargetUid.trim()
    if (!targetUid) return { ok: false, message: '請輸入對方的 UID' }
    if (isGuestUid(targetUid)) return { ok: false, message: '無法加入訪客為好友，請輸入對方的正式 UID' }
    if (targetUid === myUid) return { ok: false, message: '不能加自己為好友喔！' }
    const targetKnown = !!getAccountByUid(targetUid) || !!fData.profiles[targetUid] || isUidOnline(targetUid)
    if (!targetKnown) return { ok: false, message: '找不到此 UID 玩家，請確認 UID 是否輸入正確' }
    const myFriends = fData.friends[myUid] ?? []
    if (myFriends.includes(targetUid)) return { ok: false, message: '你們已經是好友了！' }
    // 若對方已經寄過邀請給我，直接互相加為好友！
    const incomingMine = fData.requests[myUid] ?? []
    if (incomingMine.includes(targetUid)) {
      fData.requests[myUid] = incomingMine.filter((x) => x !== targetUid)
      fData.friends[myUid] = [...new Set([...(fData.friends[myUid] ?? []), targetUid])]
      fData.friends[targetUid] = [...new Set([...(fData.friends[targetUid] ?? []), myUid])]
      saveFriendData(fData)
      syncFriendsTo(myUid)
      syncFriendsTo(targetUid)
      return { ok: true, message: '雙方互相邀請，已成為好友！' }
    }
    const targetReqs = fData.requests[targetUid] ?? []
    if (targetReqs.includes(myUid)) return { ok: false, message: '已經送出過好友邀請，等待對方接受中' }
    fData.requests[targetUid] = [...targetReqs, myUid]
    saveFriendData(fData)
    syncFriendsTo(myUid)
    sendToUid(targetUid, { type: 'friendRequestReceived', from: userSummary(myUid) })
    syncFriendsTo(targetUid)
    return { ok: true, message: `已送出好友邀請給 UID: ${targetUid}` }
  }

  const doFriendCancel = (myUid: string, rawTargetUid: string): { ok: boolean; message: string } => {
    const targetUid = rawTargetUid.trim()
    const targetReqs = fData.requests[targetUid] ?? []
    if (targetReqs.includes(myUid)) {
      fData.requests[targetUid] = targetReqs.filter((x) => x !== myUid)
      saveFriendData(fData)
    }
    syncFriendsTo(myUid)
    syncFriendsTo(targetUid)
    return { ok: true, message: '已取消好友邀請' }
  }

  const doFriendRespond = (myUid: string, rawFromUid: string, accept: boolean): { ok: boolean; message: string } => {
    const fromUid = rawFromUid.trim()
    fData.requests[myUid] = (fData.requests[myUid] ?? []).filter((x) => x !== fromUid)
    let message = '已拒絕好友邀請'
    if (accept && fromUid && fromUid !== myUid) {
      fData.friends[myUid] = [...new Set([...(fData.friends[myUid] ?? []), fromUid])]
      fData.friends[fromUid] = [...new Set([...(fData.friends[fromUid] ?? []), myUid])]
      const myNick = pickPrimary(myUid)?.nickname || fData.profiles[myUid]?.nickname || getAccountByUid(myUid)?.profile.nickname || myUid
      sendToUid(fromUid, { type: 'friendNotice', ok: true, message: `${myNick} 接受了你的好友邀請！` })
      message = '已成為好友！'
    }
    saveFriendData(fData)
    syncFriendsTo(myUid)
    syncFriendsTo(fromUid)
    return { ok: true, message }
  }

  const doFriendRemove = (myUid: string, rawTargetUid: string): { ok: boolean; message: string } => {
    const targetUid = rawTargetUid.trim()
    fData.friends[myUid] = (fData.friends[myUid] ?? []).filter((x) => x !== targetUid)
    fData.friends[targetUid] = (fData.friends[targetUid] ?? []).filter((x) => x !== myUid)
    saveFriendData(fData)
    syncFriendsTo(myUid)
    syncFriendsTo(targetUid)
    return { ok: true, message: '已移除好友' }
  }

  const doRoomInvite = (myUid: string, rawTargetUid: string, rawRoomCode: string): { ok: boolean; message: string } => {
    const targetUid = rawTargetUid.trim()
    const roomCode = rawRoomCode.trim().toUpperCase()
    if (!roomCode) return { ok: false, message: '尚未建立房間' }
    if (!isUidOnline(targetUid)) return { ok: false, message: '對方目前離線，無法邀請' }
    if (isUidInMatch(targetUid)) return { ok: false, message: '對方正在戰鬥中，暫時無法邀請！' }
    const now = Date.now()
    const existing = (pendingRoomInvites.get(targetUid) ?? []).filter((x) => now - x.at <= ROOM_INVITE_TTL_MS && !(x.fromUid === myUid && x.roomCode === roomCode))
    pendingRoomInvites.set(targetUid, [{ fromUid: myUid, roomCode, at: now }, ...existing].slice(0, 5))
    const tc = pickPrimary(targetUid)
    const tNick = tc?.nickname || fData.profiles[targetUid]?.nickname || getAccountByUid(targetUid)?.profile.nickname || targetUid
    sendToUid(targetUid, { type: 'roomInviteReceived', from: userSummary(myUid), roomCode })
    return { ok: true, message: `已邀請 ${tNick} 加入房間 ${roomCode}！` }
  }

  return {
    fData,
    onlineByUid,
    hasProfile: (uid: string) => !!fData.profiles[uid],
    addOnline,
    removeOnline,
    isUidOnline,
    isUidInMatch,
    sendToUid,
    userSummary,
    buildLeaderboard,
    buildSyncPayload,
    syncFriendsTo,
    notifyFriendStatus,
    upsertPresence,
    doFriendRequest,
    doFriendCancel,
    doFriendRespond,
    doFriendRemove,
    doRoomInvite,
  }
}

let sharedHub: ReturnType<typeof createFriendHub> | null = null
function getFriendHub() {
  if (!sharedHub) sharedHub = createFriendHub()
  return sharedHub
}

export async function handleFriendsRequest(req: IncomingMessage, res: ServerResponse, next: () => void) {
  if (req.method !== 'POST') { next(); return }
  if (!isSameOriginRequest(req)) { sendHttpJson(res, 403, { ok: false, message: '跨站請求被拒絕' }); return }
  const ct = String(req.headers['content-type'] ?? '').toLowerCase()
  if (!ct.includes('application/json')) { sendHttpJson(res, 415, { ok: false, message: '僅接受 JSON 請求格式' }); return }
  const route = (req.url ?? '').split('?')[0]
  let body: any
  try { body = await readJsonBody(req) } catch { sendHttpJson(res, 400, { ok: false, message: '請求格式錯誤' }); return }

  const h = getFriendHub()
  const tokenAcc = getAccountByToken(extractToken(req, body))
  const rawUid = String(body.uid ?? '').trim()
  const isRegisteredUid = !isGuestUid(rawUid) && !!getAccountByUid(rawUid)
  let myUid: string | null = tokenAcc?.uid ?? null
  if (!myUid && !isGuestUid(rawUid) && !isRegisteredUid && h.hasProfile(rawUid)) {
    // 僅針對未綁定伺服器帳號的舊本機試玩資料保留相容；正式帳號一律必須持有效 token
    myUid = rawUid
  }

  if (route === '/sync') {
    if (myUid) h.upsertPresence(myUid, body, true)
    sendHttpJson(res, 200, { ok: true, ...h.buildSyncPayload(myUid) })
    return
  }

  const unauthMsg = isRegisteredUid ? '登入驗證已失效，請重新登入' : '請先登入帳號後再使用好友功能'
  if (route === '/request') {
    if (!myUid) { sendHttpJson(res, 200, { ok: false, message: isRegisteredUid ? unauthMsg : '請先登入帳號後再加入好友！' }); return }
    const out = h.doFriendRequest(myUid, String(body.targetUid ?? ''))
    sendHttpJson(res, 200, { ...out, ...h.buildSyncPayload(myUid) })
    return
  }

  if (route === '/respond') {
    if (!myUid) { sendHttpJson(res, 200, { ok: false, message: unauthMsg }); return }
    const out = h.doFriendRespond(myUid, String(body.fromUid ?? ''), !!body.accept)
    sendHttpJson(res, 200, { ...out, ...h.buildSyncPayload(myUid) })
    return
  }

  if (route === '/cancel') {
    if (!myUid) { sendHttpJson(res, 200, { ok: false, message: unauthMsg }); return }
    const out = h.doFriendCancel(myUid, String(body.targetUid ?? ''))
    sendHttpJson(res, 200, { ...out, ...h.buildSyncPayload(myUid) })
    return
  }

  if (route === '/remove') {
    if (!myUid) { sendHttpJson(res, 200, { ok: false, message: unauthMsg }); return }
    const out = h.doFriendRemove(myUid, String(body.targetUid ?? ''))
    sendHttpJson(res, 200, { ...out, ...h.buildSyncPayload(myUid) })
    return
  }

  if (route === '/invite') {
    if (!myUid) { sendHttpJson(res, 200, { ok: false, message: isRegisteredUid ? unauthMsg : '請先登入帳號後再使用好友邀請功能' }); return }
    const out = h.doRoomInvite(myUid, String(body.targetUid ?? ''), String(body.roomCode ?? ''))
    sendHttpJson(res, 200, out)
    return
  }

  next()
}

export function attachWsServer(httpServer: any) {
  if (!httpServer || httpServer.__smashWsAttached) return
  httpServer.__smashWsAttached = true
  const rooms = new Map<string, Room>()
  const h = getFriendHub()

  const genCode = () => {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
    let code = ''
    do {
      code = Array.from({ length: 4 }, () => chars[Math.floor(Math.random() * chars.length)]).join('')
    } while (rooms.has(code))
    return code
  }

  const broadcastRoomSlots = (room: Room) => {
    const guests = [...room.guests.keys()]
    sendJson(room.host, { type: 'slotsUpdated', hostSlots: room.host.slots, guests, mySlots: room.host.slots })
    const sent = new Set<Client>()
    for (const g of room.guests.values()) {
      if (sent.has(g)) continue
      sent.add(g)
      sendJson(g, { type: 'slotsUpdated', hostSlots: room.host.slots, guests, mySlots: g.slots })
    }
  }

  const cleanup = (c: Client, disconnected = false) => {
    if (disconnected && c.uid) {
      h.removeOnline(c.uid, c)
      h.notifyFriendStatus(c.uid)
    }
    if (!c.roomCode) return
    const room = rooms.get(c.roomCode)
    if (!room) return
    if (c.isHost) {
      const notified = new Set<Client>()
      for (const g of room.guests.values()) {
        if (notified.has(g)) continue
        notified.add(g)
        sendJson(g, { type: 'closed', reason: '房主已離開房間' })
        g.roomCode = null
        g.slot = null
        g.slots = []
      }
      rooms.delete(room.code)
    } else if (c.slots.length > 0) {
      for (const sl of c.slots) room.guests.delete(sl)
      sendJson(room.host, { type: 'peerLeft', slot: c.slots[0], removedSlots: c.slots, guests: [...room.guests.keys()] })
      broadcastRoomSlots(room)
    }
    c.roomCode = null
    c.slot = null
    c.slots = []
  }

  httpServer.on('upgrade', (req: IncomingMessage, socket: Duplex, head: Buffer) => {
    if (!req.url?.startsWith('/ws')) return
    const key = req.headers['sec-websocket-key']
    if (!key) { socket.destroy(); return }
    const accept = createHash('sha1').update(key + '258EAFA5-E914-47DA-95CA-C5AB0DC85B11').digest('base64')
    socket.write(
      'HTTP/1.1 101 Switching Protocols\r\n' +
      'Upgrade: websocket\r\n' +
      'Connection: Upgrade\r\n' +
      `Sec-WebSocket-Accept: ${accept}\r\n\r\n`
    )
    socket.setNoDelay(true) // 關掉 Nagle：小封包（操作輸入）立刻送出
    const client: Client = { socket, roomCode: null, slot: null, slots: [], isHost: false, buf: Buffer.alloc(0), fragBuf: [], uid: null, nickname: '', avatar: null, inMatch: false }

    const handleChunk = (chunk: Buffer) => {
      if (!chunk || chunk.length === 0) return
      client.buf = Buffer.concat([client.buf, chunk])
      decodeFrames(client, (txt) => {
        let msg: any
        try { msg = JSON.parse(txt) } catch { return }
        if (msg.type === 'keepalive') return
        if (msg.type === 'presence') {
          const uid = String(msg.uid ?? '').trim()
          if (!uid) return
          const isServerAcc = !isGuestUid(uid) && !!getAccountByUid(uid)
          const tokenAcc = getAccountByToken(msg.token)
          const verifiedServerAcc = !isServerAcc || tokenAcc?.uid === uid
          if (isGuestUid(uid) || !verifiedServerAcc) {
            if (client.uid) {
              h.removeOnline(client.uid, client)
              h.notifyFriendStatus(client.uid)
            }
            client.uid = null
            client.nickname = String(msg.nickname ?? 'Guest').slice(0, 18)
            client.avatar = null
            client.inMatch = !!msg.inMatch
            sendJson(client, { type: 'friendsSync', friends: [], incoming: [], outgoing: [], leaderboard: h.buildLeaderboard() })
            return
          }
          if (client.uid && client.uid !== uid) {
            h.removeOnline(client.uid, client)
            h.notifyFriendStatus(client.uid)
          }
          const prof = h.upsertPresence(uid, msg, false)
          client.uid = uid
          client.nickname = prof.nickname
          client.avatar = prof.avatar
          client.inMatch = !!msg.inMatch
          h.addOnline(uid, client)
          h.syncFriendsTo(uid)
          h.notifyFriendStatus(uid)
          return
        }
        if (msg.type === 'friendRequest') {
          if (isGuestUid(client.uid)) { sendJson(client, { type: 'friendNotice', ok: false, message: '請先登入帳號後再加入好友！' }); return }
          const out = h.doFriendRequest(client.uid!, String(msg.targetUid ?? ''))
          sendJson(client, { type: 'friendNotice', ...out })
          return
        }
        if (msg.type === 'friendCancel') {
          if (isGuestUid(client.uid)) { sendJson(client, { type: 'friendNotice', ok: false, message: '請先登入帳號後再使用好友功能' }); return }
          const out = h.doFriendCancel(client.uid!, String(msg.targetUid ?? ''))
          sendJson(client, { type: 'friendNotice', ...out })
          return
        }
        if (msg.type === 'friendRespond') {
          if (isGuestUid(client.uid)) { sendJson(client, { type: 'friendNotice', ok: false, message: '請先登入帳號後再使用好友功能' }); return }
          const out = h.doFriendRespond(client.uid!, String(msg.fromUid ?? ''), !!msg.accept)
          if (msg.accept) sendJson(client, { type: 'friendNotice', ...out })
          return
        }
        if (msg.type === 'friendRemove') {
          if (isGuestUid(client.uid)) { sendJson(client, { type: 'friendNotice', ok: false, message: '請先登入帳號後再使用好友功能' }); return }
          const out = h.doFriendRemove(client.uid!, String(msg.targetUid ?? ''))
          sendJson(client, { type: 'friendNotice', ...out })
          return
        }
        if (msg.type === 'roomInvite') {
          if (isGuestUid(client.uid)) { sendJson(client, { type: 'inviteResult', ok: false, message: '請先登入帳號後再使用好友邀請功能' }); return }
          const out = h.doRoomInvite(client.uid!, String(msg.targetUid ?? ''), String(msg.roomCode ?? client.roomCode ?? ''))
          sendJson(client, { type: 'inviteResult', ...out })
          return
        }
        if (msg.type === 'host') {
          cleanup(client)
          const code = genCode()
          client.roomCode = code
          client.slot = 'p1'
          client.slots = ['p1']
          client.isHost = true
          rooms.set(code, { code, host: client, guests: new Map() })
          sendJson(client, { type: 'hosted', code, slot: 'p1', slots: ['p1'] })
          return
        }
        if (msg.type === 'join') {
          cleanup(client)
          const code = String(msg.code ?? '').trim().toUpperCase()
          const room = rooms.get(code)
          if (!room) { sendJson(client, { type: 'error', message: `找不到房間 ${code}` }); return }
          const taken = new Set<string>([...room.host.slots, ...room.guests.keys()])
          const free = SLOTS.find((s) => !taken.has(s))
          if (!free) { sendJson(client, { type: 'error', message: '房間已滿（最多 8 人）' }); return }
          client.roomCode = code
          client.slot = free
          client.slots = [free]
          client.isHost = false
          room.guests.set(free, client)
          sendJson(client, { type: 'joined', code, slot: free, slots: [free] })
          sendJson(room.host, { type: 'peerJoined', slot: free, guests: [...room.guests.keys()] })
          broadcastRoomSlots(room)
          return
        }
        if (msg.type === 'claimLocal') {
          if (!client.roomCode) return
          const room = rooms.get(client.roomCode)
          if (!room) return
          const want = Math.max(1, Math.min(SLOTS.length, Math.round(Number(msg.count) || 1)))
          const taken = new Set<string>([...room.host.slots, ...room.guests.keys()])
          if (client.slots.length > want) {
            const removed = client.slots.splice(want)
            if (!client.isHost) {
              for (const sl of removed) room.guests.delete(sl)
              sendJson(room.host, { type: 'peerLeft', slot: removed[0], removedSlots: removed, guests: [...room.guests.keys()] })
            }
          } else if (client.slots.length < want) {
            const added: string[] = []
            while (client.slots.length < want) {
              const free = SLOTS.find((s) => !taken.has(s))
              if (!free) break // 嚴格遵守房間 8 人總人數上限！
              taken.add(free)
              client.slots.push(free)
              if (!client.isHost) room.guests.set(free, client)
              added.push(free)
            }
            if (!client.isHost && added.length > 0) {
              for (const sl of added) sendJson(room.host, { type: 'peerJoined', slot: sl, guests: [...room.guests.keys()] })
            }
          }
          broadcastRoomSlots(room)
          return
        }
        if (msg.type === 'leave') { cleanup(client); return }
        if (!client.roomCode) return
        const room = rooms.get(client.roomCode)
        if (!room) return
        if (client.isHost) {
          const sent = new Set<Client>()
          for (const g of room.guests.values()) {
            if (sent.has(g)) continue
            sent.add(g)
            sendJson(g, msg)
          }
        } else {
          const fromSlot = typeof msg.slot === 'string' && client.slots.includes(msg.slot) ? msg.slot : client.slot
          sendJson(room.host, { ...msg, from: fromSlot })
        }
      })
    }
    if (head && head.length > 0) handleChunk(head)
    socket.on('data', handleChunk)
    socket.on('end', () => { cleanup(client, true); try { socket.end() } catch { /* ignore */ } })
    socket.on('close', () => cleanup(client, true))
    socket.on('error', () => cleanup(client, true))
  })
}

export function smashRelayPlugin(): Plugin {
  const mount = (server: { httpServer: any; middlewares: { use: (path: string, fn: (req: IncomingMessage, res: ServerResponse, next: () => void) => void) => void } }) => {
    attachWsServer(server.httpServer)
    server.middlewares.use('/api/friends', (req, res, next) => { void handleFriendsRequest(req, res, next) })
  }
  return {
    name: 'smash-ws-relay',
    configureServer: mount,
    configurePreviewServer: mount,
  }
}
