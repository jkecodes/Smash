import { create } from 'zustand'
import type { InputFrame } from './input'
import { addFx, clearEntities, pendingNetFx, removeFx, runtime } from './runtime'
import { getMechanic, resetMechanics } from './mechanics'
import { gimmickRuntime } from './gimmicks'
import { netExportSteve, netImportSteve } from './skills/steveBlocks'
import { netExportFeathers, netImportFeathers } from './skills/animeGachaSkills'
import { netExportTetro, netImportTetro } from './skills/tetroSkills'
import { netExportMagic, netImportMagic } from './magicHp'
import { netExportAmmo, netImportAmmo } from './ammo'
import { zouLast, zouTier } from './skills/hakuriSkills'
import { chessForm, denjin, guardianWeapon, marchPath, nishiki, raidenBlade, raidenEye, raidenZap, riding, samWings, spirit, tetoPear } from './tortleBridge'
import { sfx } from './audio'
import { ultTimelineClock, type UltClockNetEvent } from './ai/UltTimelineClock'
import { useGameStore } from './store'
import { getAuthToken, useProfileStore } from './profile'
import { handleFriendMessage, useFriendsStore } from './friends'
import type { StageForm, StageId } from './stages'
import { ALL_FIGHTER_IDS, type CharacterId, type FighterId } from './types'

export type NetRole = 'offline' | 'host' | 'guest'
export interface NetProfile { name: string; avatar?: string }

interface NetStore {
  role: NetRole
  status: 'disconnected' | 'connecting' | 'connected'
  roomCode: string | null
  mySlot: FighterId | null
  /** 本機在此房間擁有的所有格位（支援同裝置 2+ 支手把，總房間人數嚴格上限 8） */
  mySlots: FighterId[]
  guests: FighterId[]
  /** 房內每位玩家的暱稱與頭貼（房客傳給房主，房主隨 lobby 廣播） */
  profiles: Partial<Record<FighterId, NetProfile>>
  /** 選角「已準備」狀態（房主彙整後廣播；遠端玩家用） */
  readyMap: Partial<Record<FighterId, boolean>>
  /** 大廳目前在哪一步（房主決定、隨 lobby 廣播；房客只能跟著走，不能自己先進選角） */
  lobbyStep: 'stage' | 'char'
  /** 連線診斷：往返延遲（毫秒）、每秒收到／送出的快照數、本機畫面 FPS */
  stats: { rtt: number | null; snapHz: number; fps: number }
  error: string | null
  setNet: (patch: Partial<NetStore>) => void
}

export const useNetStore = create<NetStore>((set) => ({
  role: 'offline',
  status: 'disconnected',
  roomCode: null,
  mySlot: null,
  mySlots: [],
  guests: [],
  profiles: {},
  readyMap: {},
  lobbyStep: 'stage',
  stats: { rtt: null, snapHz: 0, fps: 0 },
  error: null,
  setNet: (patch) => set(patch),
}))

const emptyInput = (): InputFrame => ({
  moveX: 0,
  moveY: 0,
  held: { jump: false, attack: false, skill1: false, skill2: false, ult: false, shield: false, grab: false },
  pressed: { jump: false, attack: false, skill1: false, skill2: false, ult: false, shield: false, grab: false },
})

export const netRuntime = {
  ws: null as WebSocket | null,
  remoteInputs: Object.fromEntries(ALL_FIGHTER_IDS.map((id) => [id, emptyInput()])) as Record<FighterId, InputFrame>,
  lastBroadcastMs: 0,
  lastInputMs: 0,
  lastInputKey: '',
  lastInputBySlot: {} as Record<string, { key: string; ms: number }>,
  remoteInputAt: {} as Partial<Record<FighterId, number>>,
  /** 快照間隔（毫秒）：畫面很複雜、封包很大時自動放慢，避免塞爆網路 */
  interval: 33,
  statsTick: 0,
  snapCount: 0,
  lastBytes: 0,
  frameCount: 0,
  extraTick: 0,
  /** 房客端：房主「持續型特效」（輪子、籠龜、重力領域、象鐘、Iskandar…）的 id → 本地特效物件 */
  pfx: new Map<number, any>(),
  /** 房客端：房主最新快照的角色位置目標（用來平滑，不直接瞬移） */
  targets: {} as Partial<Record<FighterId, { pos: [number, number, number]; vel: [number, number, number]; at: number }>>,
  /** 房客端剛送出暫停／繼續請求時，短暫忽略在途快照的 paused 狀態，避免閃回原狀 */
  pauseGuardUntil: 0,
}
/** 每位角色的「外觀／變身狀態」：只存在房主的模擬裡，要隨快照傳給房客，房客才看得到（棋子型態、守護者武器、梨子、翅膀、鬼火…） */
const VIS: Record<string, Record<string, number>> = { chessForm, guardianWeapon, marchPath, riding, nishiki, spirit, denjin, raidenEye, raidenBlade, raidenZap, tetoPear, samWings }
/** 召喚物：只留可序列化的基本欄位（source 含 Set，不能傳） */
const plainSummon = (s: any) => Object.fromEntries(Object.entries(s).filter(([k, v]) => k !== 'source' && (typeof v === 'number' || typeof v === 'string' || typeof v === 'boolean' || (Array.isArray(v) && v.every((x) => typeof x === 'number')))).map(([k, v]) => [k, typeof v === 'number' ? r3(v) : Array.isArray(v) ? v.map(r3) : v]))
const r3 = (n: number) => Math.round(n * 1000) / 1000
const v3 = (v: number[]) => [r3(v[0]), r3(v[1]), r3(v[2] ?? 0)]

function sendRaw(obj: unknown): number {
  if (netRuntime.ws?.readyState === WebSocket.OPEN) {
    const txt = JSON.stringify(obj)
    netRuntime.ws.send(txt)
    return txt.length
  }
  return 0
}

const pendingInviteUids = new Set<string>()
let wsKeepaliveTimer: number | null = null
let wsReconnectTimer: number | null = null
let friendsSyncInFlight: Promise<boolean> | null = null
const seenHttpInviteAt = new Map<string, number>()

async function callFriendsApi(route: string, body: Record<string, unknown>): Promise<any> {
  const token = getAuthToken()
  const headers: Record<string, string> = { 'Content-Type': 'application/json' }
  if (token) headers.Authorization = `Bearer ${token}`
  const res = await fetch('/api/friends' + route, {
    method: 'POST',
    headers,
    cache: 'no-store',
    body: JSON.stringify(body),
  })
  const ct = res.headers.get('content-type') ?? ''
  if (!res.ok || !ct.includes('application/json')) throw new Error('friends http unavailable')
  return await res.json()
}

function applyFriendsSyncPayload(data: any) {
  if (!data || typeof data !== 'object') return
  const st = useFriendsStore.getState()
  if (Array.isArray(data.friends) || Array.isArray(data.incoming) || Array.isArray(data.outgoing) || Array.isArray(data.leaderboard)) {
    st.setSync({
      friends: Array.isArray(data.friends) ? data.friends : st.friends,
      incoming: Array.isArray(data.incoming) ? data.incoming : st.incoming,
      outgoing: Array.isArray(data.outgoing) ? data.outgoing : st.outgoing,
      leaderboard: Array.isArray(data.leaderboard) ? data.leaderboard : undefined,
    })
  }
  if (Array.isArray(data.roomInvites)) {
    for (const inv of data.roomInvites) {
      if (!inv?.from?.uid || !inv?.roomCode) continue
      const key = `${inv.from.uid}:${inv.roomCode}`
      const at = typeof inv.at === 'number' ? inv.at : 0
      if (at > 0 && seenHttpInviteAt.get(key) === at) continue
      if (at > 0) seenHttpInviteAt.set(key, at)
      st.pushRoomInvite(inv.from, String(inv.roomCode))
    }
  }
}

export async function syncFriendsHttp(): Promise<boolean> {
  if (typeof window === 'undefined') return false
  if (friendsSyncInFlight) return friendsSyncInFlight
  friendsSyncInFlight = (async () => {
    try {
      const p = useProfileStore.getState()
      const gs = useGameStore.getState()
      const data = await callFriendsApi('/sync', {
        token: getAuthToken(),
        uid: p.uid,
        nickname: p.nickname,
        avatar: p.avatarDataUrl ?? null,
        wins: p.wins ?? 0,
        losses: p.losses ?? 0,
        totalKos: p.totalKos ?? 0,
        inMatch: gs.phase === 'playing',
      })
      applyFriendsSyncPayload(data)
      return true
    } catch {
      return false
    } finally {
      friendsSyncInFlight = null
    }
  })()
  return friendsSyncInFlight
}

export function sendPresence() {
  const p = useProfileStore.getState()
  const gs = useGameStore.getState()
  sendRaw({
    type: 'presence',
    token: getAuthToken(),
    uid: p.uid,
    nickname: p.nickname,
    avatar: p.avatarDataUrl ?? null,
    wins: p.wins ?? 0,
    losses: p.losses ?? 0,
    totalKos: p.totalKos ?? 0,
    inMatch: gs.phase === 'playing',
  })
}

export function requestSetPaused(paused: boolean) {
  const gs = useGameStore.getState()
  if (gs.phase !== 'playing' || gs.gameFinish) return
  const ns = useNetStore.getState()
  if (ns.role === 'guest') {
    netRuntime.pauseGuardUntil = performance.now() + 350
    gs.setPaused(paused)
    sendRaw({ type: 'pause', paused })
    return
  }
  gs.setPaused(paused)
}

/** 回報本機手把／本機玩家數量（支援單裝置 2+ 支手把），伺服器會嚴格限制全房總人數不超過 8 人 */
export function syncLocalPadCount(count: number) {
  const ns = useNetStore.getState()
  if (ns.role === 'offline' || !ns.roomCode) return
  sendRaw({ type: 'claimLocal', count: Math.max(1, Math.min(8, Math.round(count))) })
}

export function ensurePresenceWs() {
  if (typeof window === 'undefined') return
  if (netRuntime.ws?.readyState === WebSocket.OPEN) {
    sendPresence()
    return
  }
  connectWs(() => { })
}

const isLoggedInAccount = () => {
  const p = useProfileStore.getState()
  return !!p.username && !!p.uid && p.uid !== 'GUEST'
}

export function sendFriendRequest(targetUid: string) {
  if (!isLoggedInAccount()) {
    useFriendsStore.getState().setNotice(false, '請先登入帳號後再加入好友！')
    return
  }
  const uid = targetUid.trim()
  if (!uid) return
  const p = useProfileStore.getState()
  void callFriendsApi('/request', { token: getAuthToken(), uid: p.uid, targetUid: uid })
    .then((r) => {
      if (r.message) useFriendsStore.getState().setNotice(!!r.ok, String(r.message))
      applyFriendsSyncPayload(r)
    })
    .catch(() => {
      connectWs(() => {
        sendPresence()
        sendRaw({ type: 'friendRequest', targetUid: uid })
      })
    })
}

export function respondFriendRequest(fromUid: string, accept: boolean) {
  if (!isLoggedInAccount()) {
    useFriendsStore.getState().setNotice(false, '請先登入帳號後再使用好友功能')
    return
  }
  const p = useProfileStore.getState()
  void callFriendsApi('/respond', { token: getAuthToken(), uid: p.uid, fromUid, accept })
    .then((r) => {
      if (r.message) useFriendsStore.getState().setNotice(!!r.ok, String(r.message))
      applyFriendsSyncPayload(r)
    })
    .catch(() => {
      connectWs(() => {
        sendPresence()
        sendRaw({ type: 'friendRespond', fromUid, accept })
      })
    })
}

export function cancelFriendRequest(targetUid: string) {
  if (!isLoggedInAccount()) {
    useFriendsStore.getState().setNotice(false, '請先登入帳號後再使用好友功能')
    return
  }
  const uid = targetUid.trim()
  if (!uid) return
  const p = useProfileStore.getState()
  void callFriendsApi('/cancel', { token: getAuthToken(), uid: p.uid, targetUid: uid })
    .then((r) => {
      if (r.message) useFriendsStore.getState().setNotice(!!r.ok, String(r.message))
      applyFriendsSyncPayload(r)
    })
    .catch(() => {
      connectWs(() => {
        sendPresence()
        sendRaw({ type: 'friendCancel', targetUid: uid })
      })
    })
}

export function removeFriend(targetUid: string) {
  if (!isLoggedInAccount()) {
    useFriendsStore.getState().setNotice(false, '請先登入帳號後再使用好友功能')
    return
  }
  const p = useProfileStore.getState()
  void callFriendsApi('/remove', { token: getAuthToken(), uid: p.uid, targetUid })
    .then((r) => {
      if (r.message) useFriendsStore.getState().setNotice(!!r.ok, String(r.message))
      applyFriendsSyncPayload(r)
    })
    .catch(() => {
      connectWs(() => {
        sendPresence()
        sendRaw({ type: 'friendRemove', targetUid })
      })
    })
}

export function inviteFriendToRoom(targetUid: string) {
  if (!isLoggedInAccount()) {
    useFriendsStore.getState().setNotice(false, '請先登入帳號後再使用好友功能')
    return
  }
  const ns = useNetStore.getState()
  if (ns.role === 'host' && ns.roomCode) {
    connectWs(() => {
      sendPresence()
      sendRaw({ type: 'roomInvite', targetUid, roomCode: ns.roomCode })
    })
    return
  }
  // 還沒開房時按邀請：自動開一間新房間，拿到房號瞬間立刻發出邀請！
  pendingInviteUids.add(targetUid)
  hostRoom()
}

function connectWs(onOpen: () => void) {
  if (netRuntime.ws && netRuntime.ws.readyState === WebSocket.OPEN) {
    onOpen()
    return
  }
  if (netRuntime.ws && netRuntime.ws.readyState === WebSocket.CONNECTING) {
    netRuntime.ws.addEventListener('open', () => onOpen(), { once: true })
    return
  }
  const proto = location.protocol === 'https:' ? 'wss:' : 'ws:'
  const ws = new WebSocket(`${proto}//${location.host}/ws`)
  netRuntime.ws = ws
  useNetStore.getState().setNet({ status: 'connecting', error: null })

  ws.onopen = () => {
    if (netRuntime.ws !== ws) return
    if (wsReconnectTimer !== null) {
      window.clearTimeout(wsReconnectTimer)
      wsReconnectTimer = null
    }
    if (wsKeepaliveTimer !== null) window.clearInterval(wsKeepaliveTimer)
    wsKeepaliveTimer = window.setInterval(() => {
      sendRaw({ type: 'keepalive' })
    }, 25000)
    useNetStore.getState().setNet({ status: 'connected' })
    sendPresence()
    onOpen()
  }

  ws.onerror = () => {
    try { ws.close() } catch { /* ignore */ }
  }

  ws.onmessage = (ev) => {
    let msg: any
    try { msg = JSON.parse(ev.data) } catch { return }
    if (handleFriendMessage(msg)) return
    const ns = useNetStore.getState()
    const gs = useGameStore.getState()

    if (msg.type === 'hosted') {
      const slots = (Array.isArray(msg.slots) ? msg.slots : ['p1']) as FighterId[]
      ns.setNet({ role: 'host', roomCode: msg.code, mySlot: 'p1', mySlots: slots, guests: [], error: null })
      gs.setCpu('p1', 0)
      if (pendingInviteUids.size > 0) {
        for (const tUid of pendingInviteUids) {
          sendRaw({ type: 'roomInvite', targetUid: tUid, roomCode: msg.code })
        }
        pendingInviteUids.clear()
      }
      return
    }
    if (msg.type === 'joined') {
      const slot = (msg.slot ?? 'p2') as FighterId
      const slots = (Array.isArray(msg.slots) ? msg.slots : [slot]) as FighterId[]
      ns.setNet({ role: 'guest', roomCode: msg.code, mySlot: slot, mySlots: slots, error: null })
      for (const sl of slots) gs.setCpu(sl, 0)
      sendMyProfile()
      return
    }
    if (msg.type === 'slotsUpdated') {
      const prevMySlots = new Set(ns.mySlots)
      const mySlots = (Array.isArray(msg.mySlots) ? msg.mySlots : ns.mySlots) as FighterId[]
      const guests = (Array.isArray(msg.guests) ? msg.guests : ns.guests) as FighterId[]
      ns.setNet({ mySlots, guests, ...(mySlots[0] ? { mySlot: mySlots[0] } : {}) })
      for (const sl of mySlots) {
        const slotNum = ALL_FIGHTER_IDS.indexOf(sl) + 1
        if (ns.role === 'host' && slotNum > gs.playerCount) gs.setPlayerCount(slotNum)
        if (ns.role === 'guest' || (!prevMySlots.has(sl) && !gs.manualCpu[sl])) {
          gs.setCpu(sl, 0)
        }
      }
      if (ns.role === 'host') broadcastLobby()
      return
    }
    if (msg.type === 'error') {
      ns.setNet({ error: msg.message })
      return
    }
    if (msg.type === 'closed') {
      ns.setNet({ role: 'offline', roomCode: null, mySlot: null, mySlots: [], guests: [], error: msg.reason ?? '房間已關閉' })
      return
    }
    if (msg.type === 'peerJoined') {
      const guests = (msg.guests ?? []) as FighterId[]
      ns.setNet({ guests })
      const slot = msg.slot as FighterId
      const slotNum = ALL_FIGHTER_IDS.indexOf(slot) + 1
      if (slotNum > gs.playerCount) gs.setPlayerCount(slotNum)
      gs.setCpu(slot, 0, true)
      broadcastLobby()
      return
    }
    if (msg.type === 'peerLeft') {
      const guests = (msg.guests ?? []) as FighterId[]
      const rm = { ...ns.readyMap }; delete rm[msg.slot as FighterId]
      const pf = { ...ns.profiles }; delete pf[msg.slot as FighterId]
      ns.setNet({ guests, readyMap: rm, profiles: pf })
      const slot = msg.slot as FighterId
      gs.setCpu(slot, 1)
      broadcastLobby()
      return
    }
    if (msg.type === 'ping' && ns.role === 'host') { sendRaw({ type: 'pong', t: msg.t, to: msg.from }); return }
    if (msg.type === 'pong' && ns.role === 'guest' && msg.to === ns.mySlot) { ns.setNet({ stats: { ...ns.stats, rtt: Math.round(performance.now() - msg.t) } }); return }
    if (msg.type === 'toMenu' && ns.role === 'guest') { if (gs.phase !== 'menu') gs.toMenu(); return }
    if (msg.type === 'pause' && ns.role === 'guest') { netRuntime.pauseGuardUntil = 0; gs.setPaused(!!msg.paused); return }
    if (msg.type === 'pause' && ns.role === 'host') {
      if (gs.phase !== 'playing') return
      const want = !!msg.paused
      if (gs.paused !== want) gs.setPaused(want)
      else sendRaw({ type: 'pause', paused: gs.paused })
      return
    }
    if (msg.type === 'profile' && ns.role === 'host') {
      const from = msg.from as FighterId
      if (from) {
        const name = String(msg.name ?? '').slice(0, 16)
        const avatar = typeof msg.avatar === 'string' && msg.avatar.length <= 60_000 && msg.avatar.startsWith('data:image') ? msg.avatar : undefined
        ns.setNet({ profiles: { ...ns.profiles, [from]: { name, avatar } } })
        broadcastLobby()
      }
      return
    }
    if (msg.type === 'ready' && ns.role === 'host') {
      const from = msg.from as FighterId
      if (from) {
        const wasReady = !!ns.readyMap[from]
        ns.setNet({ readyMap: { ...ns.readyMap, [from]: !!msg.ready } })
        if (!!msg.ready && !wasReady) sfx('select', 0.75)
        broadcastLobby()
      }
      return
    }
    if (msg.type === 'pick' && ns.role === 'host') {
      const from = msg.from as FighterId
      if (from && msg.charId) {
        gs.select(from, msg.charId as CharacterId, !!msg.rand) // 選「隨機」時只記旗標，別人看到的仍是「隨機」
        broadcastLobby()
      }
      return
    }
    if (msg.type === 'lobby' && ns.role === 'guest') {
      if (msg.stageId) gs.selectStage(msg.stageId as StageId, !!msg.randomStage)
      if (msg.stageForm) gs.setStageForm(msg.stageForm as StageForm)
      if (msg.playerCount) gs.setPlayerCount(msg.playerCount)
      if (msg.stockCount) gs.setStockCount(msg.stockCount)
      if (msg.selection) {
        for (const id of ALL_FIGHTER_IDS) {
          if (msg.selection[id]) gs.select(id, msg.selection[id], !!msg.rnd?.[id])
        }
      }
      if (msg.cpu) {
        for (const id of ALL_FIGHTER_IDS) {
          if (msg.cpu[id] !== undefined) gs.setCpu(id, msg.cpu[id])
        }
      }
      const ownedLobbySlots = ns.mySlots.length ? ns.mySlots : (ns.mySlot ? [ns.mySlot] : [])
      for (const sl of ownedLobbySlots) gs.setCpu(sl, 0)
      if (msg.guests) ns.setNet({ guests: msg.guests })
      if (msg.profiles) ns.setNet({ profiles: msg.profiles })
      if (msg.readyMap) {
        if (ALL_FIGHTER_IDS.some((id) => !ownedLobbySlots.includes(id) && !!msg.readyMap[id] && !ns.readyMap[id])) {
          sfx('select', 0.75)
        }
        ns.setNet({ readyMap: msg.readyMap })
      }
      if (msg.step === 'stage' || msg.step === 'char') ns.setNet({ lobbyStep: msg.step })
      return
    }
    if (msg.type === 'start' && ns.role === 'guest') {
      if (msg.stageId) gs.selectStage(msg.stageId as StageId)
      if (msg.stageForm) gs.setStageForm(msg.stageForm as StageForm)
      if (msg.playerCount) gs.setPlayerCount(msg.playerCount)
      if (msg.stockCount) gs.setStockCount(msg.stockCount)
      if (msg.selection) {
        for (const id of ALL_FIGHTER_IDS) {
          if (msg.selection[id]) gs.select(id, msg.selection[id], false)
        }
      }
      if (msg.cpu) {
        for (const id of ALL_FIGHTER_IDS) {
          if (msg.cpu[id] !== undefined) gs.setCpu(id, msg.cpu[id])
        }
      }
      const ownedLobbySlots = ns.mySlots.length ? ns.mySlots : (ns.mySlot ? [ns.mySlot] : [])
      for (const sl of ownedLobbySlots) gs.setCpu(sl, 0)
      if (typeof msg.suddenDeath === 'boolean') useGameStore.setState({ suddenDeath: msg.suddenDeath })
      if (typeof msg.killMode === 'boolean') useGameStore.setState({ killMode: msg.killMode })
      if (typeof msg.killTarget === 'number') useGameStore.setState({ killTarget: msg.killTarget })
      if (typeof msg.timedMode === 'boolean') useGameStore.setState({ timedMode: msg.timedMode })
      if (typeof msg.timeLimitSec === 'number') useGameStore.setState({ timeLimitSec: msg.timeLimitSec })
      if (typeof msg.timeoutSDEnabled === 'boolean') useGameStore.setState({ timeoutSDEnabled: msg.timeoutSDEnabled })
      if (typeof msg.teamMode === 'boolean') {
        // 分隊以房主開局時算好的結果為準：房客不能再自己隨機分隊
        useGameStore.setState({ teamMode: msg.teamMode, randomTeams: false, ...(msg.teamCount ? { teamCount: msg.teamCount } : {}), ...(msg.teams ? { teams: { ...gs.teams, ...msg.teams } } : {}) })
      }
      clearEntities()
      gs.startMatch()
      resetMechanics()
      return
    }
    if (msg.type === 'input' && ns.role === 'host') {
      const from = msg.from as FighterId
      if (!from || !msg.input) return
      const cur = netRuntime.remoteInputs[from]
      netRuntime.remoteInputAt[from] = performance.now()
      const inc = msg.input as InputFrame
      // 保留還沒被模擬消耗掉的 pressed 邊緣觸發
      for (const k of Object.keys(inc.pressed) as (keyof InputFrame['pressed'])[]) {
        if (inc.pressed[k]) cur.pressed[k] = true
      }
      cur.moveX = inc.moveX
      cur.moveY = inc.moveY
      cur.held = inc.held
      return
    }
    if (msg.type === 'state' && ns.role === 'guest') {
      netRuntime.snapCount++
      applySnapshot(msg)
      return
    }
    if (msg.type === 'event' && ns.role === 'guest') {
      if (msg.kind === 'ultCutin') gs.triggerUltCutin(msg.data)
      else if (msg.kind === 'ultClock') ultTimelineClock.applyNetEvent(msg as UltClockNetEvent)
      else if (msg.kind === 'fatalFlash') gs.triggerFatalFlash(msg.x, msg.y, msg.ax, msg.ay, msg.zoomKind)
      else if (msg.kind === 'gameFinish') gs.triggerGameFinish(msg.winner, msg.x ?? 0, msg.y ?? 2, msg.attacker, msg.ax, msg.ay)
      return
    }
  }

  ws.onclose = () => {
    if (netRuntime.ws !== ws) return
    if (wsKeepaliveTimer !== null) {
      window.clearInterval(wsKeepaliveTimer)
      wsKeepaliveTimer = null
    }
    netRuntime.ws = null
    useNetStore.getState().setNet({ status: 'disconnected', role: 'offline', roomCode: null, mySlot: null, guests: [] })
    if (typeof window !== 'undefined' && wsReconnectTimer === null) {
      wsReconnectTimer = window.setTimeout(() => {
        wsReconnectTimer = null
        ensurePresenceWs()
      }, 4000)
    }
  }
}

function applySnapshot(msg: any) {
  const gs = useGameStore.getState()
  if (msg.phase === 'playing' && gs.phase !== 'playing') {
    if (msg.stageId) gs.selectStage(msg.stageId as StageId)
    if (msg.stageForm) gs.setStageForm(msg.stageForm as StageForm)
    if (msg.playerCount) gs.setPlayerCount(msg.playerCount)
    if (msg.stockCount) gs.setStockCount(msg.stockCount)
    if (msg.selection) {
      for (const id of ALL_FIGHTER_IDS) {
        if (msg.selection[id]) gs.select(id, msg.selection[id], false)
      }
    }
    clearEntities()
    gs.startMatch()
    resetMechanics()
  } else if (msg.phase === 'menu' && gs.phase !== 'menu') {
    gs.toMenu()
    return
  } else if (msg.phase === 'ended' && msg.winner && gs.phase !== 'ended') {
    gs.endMatch(msg.winner)
  }
  if (typeof msg.paused === 'boolean' && msg.phase === 'playing' && gs.paused !== msg.paused && performance.now() >= netRuntime.pauseGuardUntil) gs.setPaused(msg.paused)
  if (msg.phase === 'playing' && (typeof msg.mt === 'number' || msg.mt === null) && gs.matchTimeLeft !== msg.mt) useGameStore.setState({ matchTimeLeft: msg.mt })
  if (typeof msg.sd === 'boolean' && msg.phase === 'playing' && gs.timeoutSD !== msg.sd) useGameStore.setState({ timeoutSD: msg.sd })
  const nextGs = useGameStore.getState()
  if (typeof msg.stageTime === 'number') runtime.stageTime = msg.stageTime
  if (msg.fighters) {
    for (const id of ALL_FIGHTER_IDS) {
      const snap = msg.fighters[id]
      const f = nextGs.fighters[id]
      if (!snap || !f) continue
      const prevT = netRuntime.targets[id]
      const jump = !prevT || !f.alive || !snap.alive || Math.hypot(f.pos[0] - snap.pos[0], f.pos[1] - snap.pos[1]) > 3.5
      netRuntime.targets[id] = { pos: snap.pos, vel: snap.vel, at: performance.now() }
      if (jump) f.pos = snap.pos
      f.vel = snap.vel
      f.facing = snap.facing
      f.fsm = snap.fsm
      f.damage = snap.damage
      f.stocks = snap.stocks
      f.energy = snap.energy
      f.shield = snap.shield
      f.ultReady = snap.ultReady
      f.alive = snap.alive
      f.comboCount = snap.comboCount
      f.flashMs = snap.flashMs
      f.invulnMs = snap.invulnMs
      f.statusKind = snap.statusKind ?? null
      f.statusMs = snap.statusMs ?? 0
      f.elementAura = snap.elementAura ?? null
      f.elementAuraMs = snap.elementAuraMs ?? 0
      f.elementAuraMaxMs = snap.elementAuraMaxMs ?? (snap.elementAuraMs > 0 ? snap.elementAuraMs : 0)
      f.revivalMs = snap.revivalMs ?? 0
      f.netCharge = snap.chg ?? -1
      if (snap.stats) f.stats = snap.stats
      for (const [k, rec] of Object.entries(VIS)) rec[id] = snap.vis?.[k] ?? 0
      const gm = getMechanic(id)
      if (gm && snap.mech) { gm.gauge = snap.mech.g; gm.activeMs = snap.mech.a; gm.callReady = !!snap.mech.c }
      const rb = runtime.bodies[id]
      if (rb) {
        rb.setEnabled(!!f.alive)
        if (f.alive) {
          if (jump) rb.setTranslation({ x: f.pos[0], y: f.pos[1], z: f.pos[2] }, true)
          rb.setLinvel({ x: f.vel[0], y: f.vel[1], z: f.vel[2] }, true)
        }
      }
    }
  }
  if (msg.ball !== undefined) runtime.ball = msg.ball
  if (Array.isArray(msg.pj)) {
    const byId = new Map(runtime.projectiles.map((p) => [p.id, p]))
    const oldIds = runtime.projectiles.map((p) => p.id).join(',')
    const newIds = msg.pj.map((a: any[]) => a[0]).join(',')
    runtime.projectiles = msg.pj.map((a: any[]) => {
      const pos: [number, number, number] = [a[2], a[3], 0]
      const vel: [number, number, number] = [a[4], a[5], 0]
      const existing = byId.get(a[0])
      if (existing) {
        existing.owner = a[1]
        existing.pos = pos
        existing.vel = vel
        existing.radius = a[6]
        existing.color = a[7]
        return existing
      }
      return {
        id: a[0],
        owner: a[1],
        pos,
        vel,
        radius: a[6],
        color: a[7],
        source: { def: { id: a[8] ?? '' } as any, hitSet: new Set(), kbMult: 1, dmgMult: 1 },
        trailMs: 0,
        gravity: 0,
        explodeRadius: 0,
        pierce: false,
        ttlMs: 999,
      }
    })
    if (oldIds !== newIds) useGameStore.setState((s) => ({ projVersion: s.projVersion + 1 }))
  }
  if (Array.isArray(msg.zones)) {
    const oldZ = runtime.zones.map((z: any) => z.id).join(',')
    const newZ = msg.zones.map((z: any) => z.id).join(',')
    runtime.zones = msg.zones.map((z: any) => ({
      id: z.id,
      owner: z.owner,
      pos: z.pos,
      radius: z.radius,
      color: z.color,
      slowFactor: 1,
      ttlMs: z.ttlMs,
      tickMs: 0,
    }))
    if (oldZ !== newZ) useGameStore.setState((s) => ({ zoneVersion: s.zoneVersion + 1 }))
  }
  if (Array.isArray(msg.fx)) {
    for (const spec of msg.fx) if (!(spec.ttl > 1e6)) addFx(spec, false) // 持續型的走 pfx
  }
  if (Array.isArray(msg.pfx)) {
    const seen = new Set<number>()
    for (const p of msg.pfx) {
      seen.add(p.id)
      const cur = netRuntime.pfx.get(p.id)
      if (cur && runtime.fx.includes(cur)) Object.assign(cur, { ...p, id: cur.id, ttl: 1e9 })
      else {
        addFx({ ...p, ttl: 1e9 }, false)
        netRuntime.pfx.set(p.id, runtime.fx[runtime.fx.length - 1])
      }
    }
    for (const [hid, item] of [...netRuntime.pfx]) {
      if (!seen.has(hid)) { removeFx(item.id); netRuntime.pfx.delete(hid) }
    }
  }
  if (Array.isArray(msg.summons)) {
    const oldS = runtime.summons.map((s) => s.id).join(',')
    runtime.summons = msg.summons.map((s: any) => ({ ...s, source: { def: { id: '' }, hitSet: new Set(), kbMult: 1, dmgMult: 1 } }))
    if (oldS !== runtime.summons.map((s) => s.id).join(',')) useGameStore.setState((s) => ({ summonVersion: s.summonVersion + 1 }))
  }
  if (msg.extra) {
    const x = msg.extra
    if (x.gim) { gimmickRuntime.t = x.gim.t; gimmickRuntime.pickupReady = x.gim.pr; gimmickRuntime.hazardPos = x.gim.hp; gimmickRuntime.hazardState = x.gim.hs; gimmickRuntime.windDir = x.gim.wd }
    netImportSteve(x.steve); netImportFeathers(x.feathers); netImportTetro(x.tetro); netImportMagic(x.magic); netImportAmmo(x.ammo)
    for (const k of Object.keys(zouLast)) delete zouLast[k]
    Object.assign(zouLast, x.zl ?? {})
    for (const k of Object.keys(zouTier)) delete zouTier[k]
    Object.assign(zouTier, x.zt ?? {})
  }
  if (msg.phase === 'ended' && msg.winner && gs.phase !== 'ended') {
    gs.endMatch(msg.winner)
  }
}

export function hostRoom() {
  connectWs(() => sendRaw({ type: 'host' }))
}

export function joinRoom(code: string) {
  connectWs(() => sendRaw({ type: 'join', code }))
}

export function leaveRoom() {
  sendRaw({ type: 'leave' })
  const wsOpen = netRuntime.ws?.readyState === WebSocket.OPEN
  useNetStore.getState().setNet({
    role: 'offline',
    status: wsOpen ? 'connected' : 'disconnected',
    roomCode: null,
    mySlot: null,
    mySlots: [],
    guests: [],
    error: null,
  })
}

export function sendPick(charId: CharacterId, rand = false, slot?: FighterId) {
  if (useNetStore.getState().role === 'guest') {
    sendRaw({ type: 'pick', charId, rand, slot })
  }
}

function myProfile(): NetProfile {
  const p = useProfileStore.getState()
  return { name: p.nickname || 'Player', avatar: p.avatarDataUrl || undefined }
}
/** 房客把自己的暱稱／頭貼傳給房主 */
export function sendMyProfile() {
  if (useNetStore.getState().role !== 'guest') return
  const m = myProfile()
  sendRaw({ type: 'profile', name: m.name, avatar: m.avatar })
}

export function broadcastLobby() {
  if (useNetStore.getState().role !== 'host') return
  const gs = useGameStore.getState()
  sendRaw({
    type: 'lobby',
    stageId: gs.stageId,
    randomStage: gs.randomStage,
    stageForm: gs.stageForm,
    playerCount: gs.playerCount,
    stockCount: gs.stockCount,
    selection: gs.selection,
    rnd: gs.randomSlots,
    cpu: gs.cpu,
    guests: useNetStore.getState().guests,
    readyMap: useNetStore.getState().readyMap,
    step: useNetStore.getState().lobbyStep,
    profiles: { ...useNetStore.getState().profiles, p1: myProfile() },
  })
}

/** 回報自己選角「已準備」與否：房客送給房主；房主直接寫入並廣播 */
export function sendReady(slot: FighterId, ready: boolean) {
  const ns = useNetStore.getState()
  if (ns.role === 'guest') sendRaw({ type: 'ready', ready, slot })
  else if (ns.role === 'host') { ns.setNet({ readyMap: { ...ns.readyMap, [slot]: ready } }); broadcastLobby() }
}

export function broadcastStart() {
  const ns = useNetStore.getState()
  if (ns.role !== 'host') return
  const gs = useGameStore.getState()
  // 保險：只強制遠端已連線房客（guests）維持人類玩家，不覆寫房主主動切成電腦的格位！
  const safeCpu = { ...gs.cpu }
  for (const sl of ns.guests) {
    safeCpu[sl] = 0
    if (gs.cpu[sl] !== 0) gs.setCpu(sl, 0)
  }
  sendRaw({
    type: 'start',
    stageId: gs.stageId,
    stageForm: gs.stageForm,
    playerCount: gs.playerCount,
    stockCount: gs.stockCount,
    selection: gs.selection,
    cpu: safeCpu,
    suddenDeath: gs.suddenDeath, killMode: gs.killMode, killTarget: gs.killTarget, timedMode: gs.timedMode, timeLimitSec: gs.timeLimitSec, timeoutSDEnabled: gs.timeoutSDEnabled,
    teamMode: gs.teamMode, teamCount: gs.teamCount, teams: gs.teams, // 團體戰分隊：房客要和房主一模一樣（顏色、隊友判定）
  })
}

export function sendGuestInput(inp: InputFrame, slot?: FighterId) {
  const ns = useNetStore.getState()
  if (ns.role !== 'guest') return
  const targetSlot = slot ?? ns.mySlot ?? 'p2'
  const now = performance.now()
  const hasPress = Object.values(inp.pressed).some(Boolean)
  // 沒變化就不重送（房主會保留上一次的按住狀態），每 250ms 補送一次當心跳
  const key = `${Math.round(inp.moveX * 20)},${Math.round(inp.moveY * 20)},${Object.values(inp.held).map((b) => (b ? 1 : 0)).join('')}`
  const prev = netRuntime.lastInputBySlot[targetSlot]
  if (!hasPress && prev && key === prev.key && now - prev.ms < 250) return
  if (!hasPress && prev && now - prev.ms < 16) return
  netRuntime.lastInputBySlot[targetSlot] = { key, ms: now }
  netRuntime.lastInputKey = key
  netRuntime.lastInputMs = now
  sendRaw({ type: 'input', input: inp, slot: targetSlot })
}

export function broadcastStateIfHost(force = false) {
  if (useNetStore.getState().role !== 'host') return
  const now = performance.now()
  if (!force && now - netRuntime.lastBroadcastMs < netRuntime.interval) return
  netRuntime.lastBroadcastMs = now
  // 送出佇列塞住（對方網路慢）就跳過這一次，避免延遲越積越大
  if ((netRuntime.ws?.bufferedAmount ?? 0) > 96 * 1024 && !force) return
  const gs = useGameStore.getState()
  const withStats = (netRuntime.statsTick++ % 15) === 0 || force
  const fighters: Record<string, any> = {}
  for (const id of ALL_FIGHTER_IDS.slice(0, gs.playerCount)) {
    const f = gs.fighters[id]
    fighters[id] = {
      pos: v3(f.pos), vel: v3(f.vel), facing: f.facing, fsm: f.fsm,
      damage: f.damage, stocks: f.stocks, energy: f.energy, shield: f.shield,
      ultReady: f.ultReady, alive: f.alive, comboCount: f.comboCount,
      flashMs: f.flashMs, invulnMs: f.invulnMs,
      statusKind: f.statusKind ?? null, statusMs: f.statusMs ?? 0,
      elementAura: f.elementAura ?? null, elementAuraMs: f.elementAuraMs ?? 0, elementAuraMaxMs: f.elementAuraMaxMs ?? 0,
      revivalMs: f.revivalMs ?? 0,
      chg: f.skill && f.skill.def.charge !== undefined && !f.skill.def.charge.hidden && f.skill.phase === 'startup' && !f.skill.released ? Math.round((f.skill.chargeRatio ?? 0) * 100) : -1, // 蓄力光球要讓房客也看到
      ...(withStats ? { stats: f.stats } : {}),
      vis: Object.fromEntries(Object.entries(VIS).flatMap(([k, rec]) => (rec[id] ? [[k, Math.round(rec[id]!)]] : []))),
      mech: (() => { const m = getMechanic(id); return m ? { g: Math.round(m.gauge), a: Math.round(m.activeMs), c: m.callReady ? 1 : 0 } : null })(),
    }
  }
  const fxBatch = pendingNetFx.splice(0, 14).map((f: any) => ({ ...f, pos: v3(f.pos) }))
  pendingNetFx.length = Math.min(pendingNetFx.length, 28) // 積太多的純特效直接丟掉（只影響好看，不影響判定）
  netRuntime.snapCount++
  const bytes = sendRaw({
    type: 'state',
    stageTime: r3(runtime.stageTime),
    fighters,
    ball: runtime.ball,
    pj: runtime.projectiles.slice(-80).map((p) => [p.id, p.owner, r3(p.pos[0]), r3(p.pos[1]), r3(p.vel[0]), r3(p.vel[1]), r3(p.radius), p.color, p.source.def.id]),
    zones: runtime.zones.map((z) => ({
      id: z.id, owner: z.owner, pos: v3(z.pos), radius: z.radius, color: z.color, ttlMs: Math.round(z.ttlMs),
    })),
    fx: fxBatch.length ? fxBatch : undefined,
    summons: runtime.summons.map(plainSummon),
    // 持續型特效（ttl 極大、位置由模擬每幀更新）：整份同步，房客才看得到它們移動與消失
    pfx: runtime.fx.filter((f) => f.ttl > 1e6).map((f: any) => ({ id: f.id, kind: f.kind, model: f.model, pos: v3(f.pos), color: f.color, size: f.size, dir: f.dir, char: f.char, radius: f.radius, yaw: f.yaw, length: f.length, plane: f.plane, tilt: f.tilt, flip: f.flip, shape: f.shape, spin: f.spin ? r3(f.spin) : undefined })),
    extra: (netRuntime.extraTick++ % 3 === 0 || force) ? {
      gim: { t: r3(gimmickRuntime.t), pr: gimmickRuntime.pickupReady, hp: gimmickRuntime.hazardPos, hs: gimmickRuntime.hazardState, wd: gimmickRuntime.windDir },
      steve: netExportSteve(), feathers: netExportFeathers(), tetro: netExportTetro(), magic: netExportMagic(), ammo: netExportAmmo(),
      zl: zouLast, zt: zouTier,
    } : undefined,
    phase: gs.phase,
    paused: gs.paused,
    mt: gs.matchTimeLeft, // 計時賽剩餘秒數（房客的置頂時鐘用）
    sd: gs.timeoutSD, // 只同步「時間到的延長賽」旗標（房客的橫幅／判斷用）；開局就開的 Sudden Death 設定在開局訊息裡另外送
    winner: gs.winner,
    stageId: gs.stageId,
    stageForm: gs.stageForm,
    playerCount: gs.playerCount,
    stockCount: gs.stockCount,
    selection: gs.selection,
  })
  // 依封包大小自動調整送出頻率：越大越慢（33ms≈30Hz → 50ms≈20Hz → 66ms≈15Hz），房客端用補間撐住畫面
  netRuntime.lastBytes = bytes
  netRuntime.interval = bytes > 12000 ? 66 : bytes > 6500 ? 50 : 33
}

export function broadcastNetEvent(ev: { kind: 'ultCutin'; data: any } | UltClockNetEvent | { kind: 'fatalFlash'; x: number; y: number; ax?: number; ay?: number; zoomKind?: import('./store').SpecialZoomKind } | { kind: 'gameFinish'; winner: FighterId; x: number; y: number; attacker?: FighterId; ax?: number; ay?: number }) {
  if (useNetStore.getState().role !== 'host') return
  sendRaw({ type: 'event', ...ev })
}

// 房主暫停／繼續：通知所有房客，讓大家一起看到暫停畫面並凍結
useGameStore.subscribe((s, prev) => {
  if (s.paused !== prev.paused && useNetStore.getState().role === 'host') sendRaw({ type: 'pause', paused: s.paused })
})

// 房主（含單機）切去別的視窗／分頁就自動暫停；房客的畫面由房主控制，所以不處理
if (typeof window !== 'undefined') {
  const autoPause = () => {
    if (useNetStore.getState().role === 'guest') return
    const g = useGameStore.getState()
    if (g.phase === 'playing' && !g.paused) g.setPaused(true)
  }
  window.addEventListener('blur', autoPause)
  document.addEventListener('visibilitychange', () => { if (document.hidden) autoPause() })
}

// 房主回主畫面：房客一起回去；房主換地圖：同步給房客看
useGameStore.subscribe((s, prev) => {
  if (useNetStore.getState().role !== 'host') return
  if (s.phase === 'menu' && prev.phase !== 'menu') sendRaw({ type: 'toMenu' })
  if (s.phase === 'menu' && (s.stageId !== prev.stageId || s.stageForm !== prev.stageForm || s.randomStage !== prev.randomStage)) setTimeout(broadcastLobby, 0)
})

/** 房客端：每幀把角色位置順順地追向房主最新快照（含用速度預測），避免 30Hz 快照造成的一格一格抖動 */
export function smoothGuestFighters(dt: number) {
  const gs = useGameStore.getState()
  // 投射物：房主快照之間，房客自己順著速度前進，畫面才不會一格一格
  for (const p of runtime.projectiles) { p.pos = [p.pos[0] + p.vel[0] * dt, p.pos[1] + p.vel[1] * dt, 0] }
  const k = 1 - Math.exp(-dt * 20)
  const now = performance.now()
  for (const id of ALL_FIGHTER_IDS) {
    const t = netRuntime.targets[id]
    const f = gs.fighters[id]
    if (!t || !f || !f.alive) continue
    const age = Math.min(0.1, (now - t.at) / 1000)
    const tx = t.pos[0] + t.vel[0] * age
    const ty = t.pos[1] + t.vel[1] * age
    f.pos = [f.pos[0] + (tx - f.pos[0]) * k, f.pos[1] + (ty - f.pos[1]) * k, t.pos[2]]
    const rb = runtime.bodies[id]
    if (rb) rb.setTranslation({ x: f.pos[0], y: f.pos[1], z: f.pos[2] }, true)
  }
}

// 連線診斷：每秒統計一次（延遲、快照頻率、本機 FPS）
if (typeof window !== 'undefined') {
  const raf = () => { netRuntime.frameCount++; requestAnimationFrame(raf) }
  requestAnimationFrame(raf)
  setInterval(() => {
    const ns = useNetStore.getState()
    if (ns.role === 'offline') { ns.setNet({ stats: { rtt: null, snapHz: 0, fps: netRuntime.frameCount } }); netRuntime.snapCount = 0; netRuntime.frameCount = 0; return }
    ns.setNet({ stats: { rtt: ns.role === 'guest' ? ns.stats.rtt : null, snapHz: netRuntime.snapCount, fps: netRuntime.frameCount } })
    netRuntime.snapCount = 0; netRuntime.frameCount = 0
    if (ns.role === 'guest') sendRaw({ type: 'ping', t: performance.now() })
  }, 1000)
}
