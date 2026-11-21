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
import { chessForm, denjin, nishiki, raidenBlade, raidenEye, raidenZap, riding, samWings, spirit, tetoPear } from './tortleBridge'
import { useGameStore } from './store'
import type { StageForm, StageId } from './stages'
import { ALL_FIGHTER_IDS, type CharacterId, type FighterId } from './types'

export type NetRole = 'offline' | 'host' | 'guest'

interface NetStore {
  role: NetRole
  status: 'disconnected' | 'connecting' | 'connected'
  roomCode: string | null
  mySlot: FighterId | null
  guests: FighterId[]
  /** 選角「已準備」狀態（房主彙整後廣播；遠端玩家用） */
  readyMap: Partial<Record<FighterId, boolean>>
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
  guests: [],
  readyMap: {},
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
}
/** 每位角色的「外觀／變身狀態」：只存在房主的模擬裡，要隨快照傳給房客，房客才看得到（棋子型態、梨子、翅膀、鬼火…） */
const VIS: Record<string, Record<string, number>> = { chessForm, riding, nishiki, spirit, denjin, raidenEye, raidenBlade, raidenZap, tetoPear, samWings }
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

function connectWs(onOpen: () => void) {
  if (netRuntime.ws && netRuntime.ws.readyState <= WebSocket.OPEN) {
    onOpen()
    return
  }
  const proto = location.protocol === 'https:' ? 'wss:' : 'ws:'
  const ws = new WebSocket(`${proto}//${location.host}/ws`)
  netRuntime.ws = ws
  useNetStore.getState().setNet({ status: 'connecting', error: null })

  ws.onopen = () => {
    useNetStore.getState().setNet({ status: 'connected' })
    onOpen()
  }

  ws.onmessage = (ev) => {
    let msg: any
    try { msg = JSON.parse(ev.data) } catch { return }
    const ns = useNetStore.getState()
    const gs = useGameStore.getState()

    if (msg.type === 'hosted') {
      ns.setNet({ role: 'host', roomCode: msg.code, mySlot: 'p1', guests: [], error: null })
      return
    }
    if (msg.type === 'joined') {
      ns.setNet({ role: 'guest', roomCode: msg.code, mySlot: msg.slot, error: null })
      return
    }
    if (msg.type === 'error') {
      ns.setNet({ error: msg.message })
      return
    }
    if (msg.type === 'closed') {
      ns.setNet({ role: 'offline', roomCode: null, mySlot: null, guests: [], error: msg.reason ?? '房間已關閉' })
      return
    }
    if (msg.type === 'peerJoined') {
      const guests = (msg.guests ?? []) as FighterId[]
      ns.setNet({ guests })
      const slot = msg.slot as FighterId
      const slotNum = ALL_FIGHTER_IDS.indexOf(slot) + 1
      if (slotNum > gs.playerCount) gs.setPlayerCount(slotNum)
      gs.setCpu(slot, 0)
      broadcastLobby()
      return
    }
    if (msg.type === 'peerLeft') {
      const guests = (msg.guests ?? []) as FighterId[]
      const rm = { ...ns.readyMap }; delete rm[msg.slot as FighterId]
      ns.setNet({ guests, readyMap: rm })
      const slot = msg.slot as FighterId
      gs.setCpu(slot, 1)
      broadcastLobby()
      return
    }
    if (msg.type === 'ping' && ns.role === 'host') { sendRaw({ type: 'pong', t: msg.t, to: msg.from }); return }
    if (msg.type === 'pong' && ns.role === 'guest' && msg.to === ns.mySlot) { ns.setNet({ stats: { ...ns.stats, rtt: Math.round(performance.now() - msg.t) } }); return }
    if (msg.type === 'toMenu' && ns.role === 'guest') { if (gs.phase !== 'menu') gs.toMenu(); return }
    if (msg.type === 'pause' && ns.role === 'guest') { gs.setPaused(!!msg.paused); return }
    if (msg.type === 'ready' && ns.role === 'host') {
      const from = msg.from as FighterId
      if (from) { ns.setNet({ readyMap: { ...ns.readyMap, [from]: !!msg.ready } }); broadcastLobby() }
      return
    }
    if (msg.type === 'pick' && ns.role === 'host') {
      const from = msg.from as FighterId
      if (from && msg.charId) {
        gs.select(from, msg.charId as CharacterId)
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
          if (msg.selection[id]) gs.select(id, msg.selection[id])
        }
      }
      if (msg.cpu) {
        for (const id of ALL_FIGHTER_IDS) {
          if (msg.cpu[id] !== undefined) gs.setCpu(id, msg.cpu[id])
        }
      }
      if (msg.guests) ns.setNet({ guests: msg.guests })
      if (msg.readyMap) ns.setNet({ readyMap: msg.readyMap })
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
      else if (msg.kind === 'fatalFlash') gs.triggerFatalFlash(msg.x, msg.y)
      else if (msg.kind === 'gameFinish') gs.triggerGameFinish(msg.winner, msg.x ?? 0, msg.y ?? 2)
      return
    }
  }

  ws.onclose = () => {
    netRuntime.ws = null
    useNetStore.getState().setNet({ status: 'disconnected', role: 'offline', roomCode: null, mySlot: null, guests: [] })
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
  if (typeof msg.paused === 'boolean' && msg.phase === 'playing' && gs.paused !== msg.paused) gs.setPaused(msg.paused)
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
      f.revivalMs = snap.revivalMs ?? 0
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
    const list = msg.pj.map((a: any[]) => ({ id: a[0], owner: a[1], pos: [a[2], a[3], 0], vel: [a[4], a[5], 0], radius: a[6], color: a[7], skillId: a[8] }))
    const oldIds = runtime.projectiles.map((p: any) => p.id).join(',')
    const newIds = list.map((p: any) => p.id).join(',')
    runtime.projectiles = list.map((p: any) => ({
      ...p,
      source: { def: { id: p.skillId ?? '' }, hitSet: new Set(), kbMult: 1, dmgMult: 1 },
      trailMs: 0,
      gravity: 0,
      explodeRadius: 0,
      pierce: false,
      ttlMs: 999,
    }))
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
  netRuntime.ws?.close()
  netRuntime.ws = null
  useNetStore.getState().setNet({ role: 'offline', status: 'disconnected', roomCode: null, mySlot: null, guests: [], error: null })
}

export function sendPick(charId: CharacterId) {
  if (useNetStore.getState().role === 'guest') {
    sendRaw({ type: 'pick', charId })
  }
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
    cpu: gs.cpu,
    guests: useNetStore.getState().guests,
    readyMap: useNetStore.getState().readyMap,
  })
}

/** 回報自己選角「已準備」與否：房客送給房主；房主直接寫入並廣播 */
export function sendReady(slot: FighterId, ready: boolean) {
  const ns = useNetStore.getState()
  if (ns.role === 'guest') sendRaw({ type: 'ready', ready })
  else if (ns.role === 'host') { ns.setNet({ readyMap: { ...ns.readyMap, [slot]: ready } }); broadcastLobby() }
}

export function broadcastStart() {
  if (useNetStore.getState().role !== 'host') return
  const gs = useGameStore.getState()
  sendRaw({
    type: 'start',
    stageId: gs.stageId,
    stageForm: gs.stageForm,
    playerCount: gs.playerCount,
    stockCount: gs.stockCount,
    selection: gs.selection,
    cpu: gs.cpu,
  })
}

export function sendGuestInput(inp: InputFrame) {
  if (useNetStore.getState().role !== 'guest') return
  const now = performance.now()
  const hasPress = Object.values(inp.pressed).some(Boolean)
  // 沒變化就不重送（房主會保留上一次的按住狀態），每 250ms 補送一次當心跳
  const key = `${Math.round(inp.moveX * 20)},${Math.round(inp.moveY * 20)},${Object.values(inp.held).map((b) => (b ? 1 : 0)).join('')}`
  if (!hasPress && key === netRuntime.lastInputKey && now - netRuntime.lastInputMs < 250) return
  if (!hasPress && now - netRuntime.lastInputMs < 16) return
  netRuntime.lastInputKey = key
  netRuntime.lastInputMs = now
  sendRaw({ type: 'input', input: inp })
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
      statusKind: f.statusKind ?? null, statusMs: f.statusMs ?? 0, revivalMs: f.revivalMs ?? 0,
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

export function broadcastNetEvent(ev: { kind: 'ultCutin'; data: any } | { kind: 'fatalFlash'; x: number; y: number } | { kind: 'gameFinish'; winner: FighterId; x: number; y: number }) {
  if (useNetStore.getState().role !== 'host') return
  sendRaw({ type: 'event', ...ev })
}

// 房主暫停／繼續：通知所有房客，讓大家一起看到暫停畫面並凍結
useGameStore.subscribe((s, prev) => {
  if (s.paused !== prev.paused && useNetStore.getState().role === 'host') sendRaw({ type: 'pause', paused: s.paused })
})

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
