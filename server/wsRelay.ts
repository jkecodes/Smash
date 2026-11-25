import { createHash } from 'node:crypto'
import { readFileSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import type { IncomingMessage } from 'node:http'
import type { Duplex } from 'node:stream'
import type { Plugin } from 'vite'

interface Client {
  socket: Duplex
  roomCode: string | null
  slot: string | null
  /** 支援同一裝置接 2 支以上手把（多本機玩家同時加入同一連線房間，總人數嚴格上限 8 人） */
  slots: string[]
  isHost: boolean
  buf: Buffer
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
  profiles: Record<string, { nickname: string; avatar: string | null; wins?: number; losses?: number; totalKos?: number }>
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
  try { writeFileSync(FRIENDS_FILE, JSON.stringify(d), 'utf8') } catch { /* ignore */ }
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
    if (opcode === 0x1) onText(payload.toString('utf8'))
  }
}

function attachWsServer(httpServer: any) {
  if (!httpServer || httpServer.__smashWsAttached) return
  httpServer.__smashWsAttached = true
  const rooms = new Map<string, Room>()
  const onlineByUid = new Map<string, Client>()
  const fData = loadFriendData()

  const userSummary = (uid: string) => {
    const oc = onlineByUid.get(uid)
    const prof = fData.profiles[uid]
    return {
      uid,
      nickname: oc?.nickname || prof?.nickname || `Player ${uid.slice(-4)}`,
      avatar: oc?.avatar ?? prof?.avatar ?? null,
      online: !!oc,
      inMatch: !!oc?.inMatch,
      wins: prof?.wins ?? 0,
      losses: prof?.losses ?? 0,
      totalKos: prof?.totalKos ?? 0,
    }
  }
  const buildLeaderboard = () =>
    Object.keys(fData.profiles)
      .map(userSummary)
      .sort((a, b) => (b.wins - a.wins) || (b.totalKos - a.totalKos) || (a.losses - b.losses))
      .slice(0, 30)

  const syncFriendsTo = (uid: string) => {
    const c = onlineByUid.get(uid)
    if (!c) return
    const flist = (fData.friends[uid] ?? []).map(userSummary)
    const incoming = (fData.requests[uid] ?? []).map(userSummary)
    const outgoing: ReturnType<typeof userSummary>[] = []
    for (const [targetUid, reqs] of Object.entries(fData.requests)) {
      if (reqs.includes(uid)) outgoing.push(userSummary(targetUid))
    }
    sendJson(c, { type: 'friendsSync', friends: flist, incoming, outgoing, leaderboard: buildLeaderboard() })
  }
  const notifyFriendStatus = (uid: string, online: boolean) => {
    const oc = onlineByUid.get(uid)
    const payload = {
      type: 'friendStatus',
      uid,
      online,
      inMatch: !!oc?.inMatch,
      nickname: oc?.nickname ?? fData.profiles[uid]?.nickname,
      avatar: oc?.avatar ?? fData.profiles[uid]?.avatar ?? null,
    }
    for (const fUid of fData.friends[uid] ?? []) {
      const fc = onlineByUid.get(fUid)
      if (fc) sendJson(fc, payload)
    }
  }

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
    if (disconnected && c.uid && onlineByUid.get(c.uid) === c) {
      onlineByUid.delete(c.uid)
      notifyFriendStatus(c.uid, false)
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

  httpServer.on('upgrade', (req: IncomingMessage, socket: Duplex) => {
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
    const client: Client = { socket, roomCode: null, slot: null, slots: [], isHost: false, buf: Buffer.alloc(0), uid: null, nickname: '', avatar: null, inMatch: false }

    socket.on('data', (chunk: Buffer) => {
      client.buf = Buffer.concat([client.buf, chunk])
      decodeFrames(client, (txt) => {
        let msg: any
        try { msg = JSON.parse(txt) } catch { return }
        if (msg.type === 'presence') {
          const uid = String(msg.uid ?? '').trim()
          if (!uid) return
          if (client.uid && client.uid !== uid && onlineByUid.get(client.uid) === client) {
            onlineByUid.delete(client.uid)
            notifyFriendStatus(client.uid, false)
          }
          client.uid = uid
          client.nickname = String(msg.nickname ?? 'PLAYER').slice(0, 18)
          client.avatar = typeof msg.avatar === 'string' && msg.avatar.length < 40000 && msg.avatar.startsWith('data:image') ? msg.avatar : null
          client.inMatch = !!msg.inMatch
          onlineByUid.set(uid, client)
          const prevProf = fData.profiles[uid]
          fData.profiles[uid] = {
            nickname: client.nickname,
            avatar: client.avatar,
            wins: typeof msg.wins === 'number' && Number.isFinite(msg.wins) ? Math.max(0, Math.floor(msg.wins)) : (prevProf?.wins ?? 0),
            losses: typeof msg.losses === 'number' && Number.isFinite(msg.losses) ? Math.max(0, Math.floor(msg.losses)) : (prevProf?.losses ?? 0),
            totalKos: typeof msg.totalKos === 'number' && Number.isFinite(msg.totalKos) ? Math.max(0, Math.floor(msg.totalKos)) : (prevProf?.totalKos ?? 0),
          }
          saveFriendData(fData)
          syncFriendsTo(uid)
          notifyFriendStatus(uid, true)
          return
        }
        if (msg.type === 'friendRequest') {
          if (!client.uid) { sendJson(client, { type: 'friendNotice', ok: false, message: '尚未同步 UID，請稍後再試' }); return }
          const targetUid = String(msg.targetUid ?? '').trim()
          if (!targetUid) { sendJson(client, { type: 'friendNotice', ok: false, message: '請輸入對方的 UID' }); return }
          if (targetUid === client.uid) { sendJson(client, { type: 'friendNotice', ok: false, message: '不能加自己為好友喔！' }); return }
          const myFriends = fData.friends[client.uid] ?? []
          if (myFriends.includes(targetUid)) { sendJson(client, { type: 'friendNotice', ok: false, message: '你們已經是好友了！' }); return }
          // 若對方已經寄過邀請給我，直接互相加為好友！
          const incomingMine = fData.requests[client.uid] ?? []
          if (incomingMine.includes(targetUid)) {
            fData.requests[client.uid] = incomingMine.filter((x) => x !== targetUid)
            fData.friends[client.uid] = [...new Set([...(fData.friends[client.uid] ?? []), targetUid])]
            fData.friends[targetUid] = [...new Set([...(fData.friends[targetUid] ?? []), client.uid])]
            saveFriendData(fData)
            sendJson(client, { type: 'friendNotice', ok: true, message: '雙方互相邀請，已成為好友！' })
            syncFriendsTo(client.uid)
            syncFriendsTo(targetUid)
            return
          }
          const targetReqs = fData.requests[targetUid] ?? []
          if (targetReqs.includes(client.uid)) { sendJson(client, { type: 'friendNotice', ok: false, message: '已經送出過好友邀請，等待對方接受中' }); return }
          fData.requests[targetUid] = [...targetReqs, client.uid]
          saveFriendData(fData)
          sendJson(client, { type: 'friendNotice', ok: true, message: `已送出好友邀請給 UID: ${targetUid}` })
          syncFriendsTo(client.uid)
          const tc = onlineByUid.get(targetUid)
          if (tc) {
            sendJson(tc, { type: 'friendRequestReceived', from: userSummary(client.uid) })
            syncFriendsTo(targetUid)
          }
          return
        }
        if (msg.type === 'friendRespond') {
          if (!client.uid) return
          const fromUid = String(msg.fromUid ?? '').trim()
          const accept = !!msg.accept
          fData.requests[client.uid] = (fData.requests[client.uid] ?? []).filter((x) => x !== fromUid)
          if (accept && fromUid && fromUid !== client.uid) {
            fData.friends[client.uid] = [...new Set([...(fData.friends[client.uid] ?? []), fromUid])]
            fData.friends[fromUid] = [...new Set([...(fData.friends[fromUid] ?? []), client.uid])]
            sendJson(client, { type: 'friendNotice', ok: true, message: '已成為好友！' })
            const fc = onlineByUid.get(fromUid)
            if (fc) sendJson(fc, { type: 'friendNotice', ok: true, message: `${client.nickname || client.uid} 接受了你的好友邀請！` })
          }
          saveFriendData(fData)
          syncFriendsTo(client.uid)
          syncFriendsTo(fromUid)
          return
        }
        if (msg.type === 'friendRemove') {
          if (!client.uid) return
          const targetUid = String(msg.targetUid ?? '').trim()
          fData.friends[client.uid] = (fData.friends[client.uid] ?? []).filter((x) => x !== targetUid)
          fData.friends[targetUid] = (fData.friends[targetUid] ?? []).filter((x) => x !== client.uid)
          saveFriendData(fData)
          syncFriendsTo(client.uid)
          syncFriendsTo(targetUid)
          return
        }
        if (msg.type === 'roomInvite') {
          if (!client.uid) return
          const targetUid = String(msg.targetUid ?? '').trim()
          const roomCode = String(msg.roomCode ?? client.roomCode ?? '').trim().toUpperCase()
          if (!roomCode) { sendJson(client, { type: 'inviteResult', ok: false, message: '尚未建立房間' }); return }
          const tc = onlineByUid.get(targetUid)
          if (!tc) { sendJson(client, { type: 'inviteResult', ok: false, message: '對方目前離線，無法邀請' }); return }
          if (tc.inMatch) { sendJson(client, { type: 'inviteResult', ok: false, message: '對方正在戰鬥中，暫時無法邀請！' }); return }
          sendJson(tc, { type: 'roomInviteReceived', from: userSummary(client.uid), roomCode })
          sendJson(client, { type: 'inviteResult', ok: true, message: `已邀請 ${tc.nickname || targetUid} 加入房間 ${roomCode}！` })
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
    })
    socket.on('close', () => cleanup(client, true))
    socket.on('error', () => cleanup(client, true))
  })
}

export function smashRelayPlugin(): Plugin {
  return {
    name: 'smash-ws-relay',
    configureServer(server) { attachWsServer(server.httpServer) },
    configurePreviewServer(server) { attachWsServer(server.httpServer) },
  }
}
