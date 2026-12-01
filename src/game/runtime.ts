import { registerPauseShiftListener, ultImpactListeners, useGameStore } from './store'
import { ultTimelineClock } from './ai/UltTimelineClock'
import { clearClassmateUltAssists } from './classmateUltEffect'
import type { FxSpec, Runtime, Projectile, Zone, ZoneDef, Summon, FighterId, Vec3, HitSource } from './types'

/** 60FPS 會變動、但 React 不需要訂閱的資料（剛體參考、投射物、特效清單）。 */
export const runtime: Runtime = {
  bodies: { p1: null, p2: null, p3: null, p4: null, p5: null, p6: null, p7: null, p8: null },
  platformBodies: [],
  handles: new Map(),
  physics: null,
  projectiles: [],
  zones: [],
  summons: [],
  fx: [],
  ball: null,
  debugSpheres: [],
  shake: 0,
  trauma: 0,
  dirShake: null,
  impulseCooldownSec: 0,
  hitstopJitter: null,
  koKick: null,
  /** 鏡頭目前在 z=0 平面看得到的範圍（世界座標），特效要放在這個範圍內才看得到 */
  camView: { l: -30, r: 30, t: 20, b: -10 },
  stageTime: 0,
  gameMs: 0,
  hitstopMs: 0,
}

registerPauseShiftListener((deltaMs) => {
  ultTimelineClock.shiftPause(deltaMs)
  for (let i = 0; i < runtime.fx.length; i++) {
    runtime.fx[i].createdAt += deltaMs
  }
  if (runtime.koKick) {
    runtime.koKick.at += deltaMs
  }
})

/**
 * 1. 觸發方向性打擊震動（內建 2～8 人多人混戰自動節流、輕招門檻過濾、AI 互打降權、邊際遞減與 110ms 最強衝擊波仲裁鎖）
 */
export function addDirectionalHitShake(
  dx: number,
  dy: number,
  rawTraumaAdd: number,
  damage: number,
  hitstopFrames = 0,
  humanInvolved = true,
) {
  const st = useGameStore.getState()
  const fs = st.fighters
  const activeCount = Math.max(
    2,
    st.playerCount ? Object.values(fs).filter((f) => f && f.stocks > 0).length : 2,
  )

  // ① 多人混戰輕招門檻過濾：5 人以上傷害 < 11%、3~4 人傷害 < 7% 完全不震動鏡頭（只保留火花與音效）
  if (activeCount >= 5 && damage < 11) return
  if (activeCount >= 3 && damage < 7) return

  // ② 玩家人數動態縮放係數（2人=1.0, 3~4人=0.62, 5~8人=0.35）＋ AI 互打降權（CPU vs CPU 額外 × 0.25）
  const playerCountScale = activeCount <= 2 ? 1.0 : activeCount <= 4 ? 0.62 : 0.35
  const cpuScale = humanInvolved ? 1.0 : 0.25
  const scaledAdd = rawTraumaAdd * playerCountScale * cpuScale

  // ③ 邊際遞減疊加：trauma += scaledAdd * (1 - trauma)^2，避免 8 人混戰 trauma 永遠卡死在 1.0
  const curTrauma = runtime.trauma || 0
  const headroom = Math.max(0, 1.0 - curTrauma)
  runtime.trauma = Math.min(1.0, curTrauma + scaledAdd * headroom * headroom)

  // ④ 110ms 全域衝擊波仲裁鎖：只有在冷卻結束或新招力道 > 當前振幅 1.25 倍時才覆蓋方向
  const len = Math.hypot(dx, dy)
  const nx = len > 0.001 ? dx / len : 1
  const ny = len > 0.001 ? dy / len : 0
  const candidateMag = Math.min(0.5, scaledAdd * 0.48)
  const cdSec = runtime.impulseCooldownSec || 0
  if (cdSec <= 0 || !runtime.dirShake || candidateMag > runtime.dirShake.amp * 1.25) {
    runtime.dirShake = {
      dx: nx,
      dy: ny,
      amp: candidateMag,
      elapsed: 0,
      dur: 0.16 + scaledAdd * 0.08,
    }
    runtime.impulseCooldownSec = 0.11
  }

  // ⑤ 頓幀高頻微震（僅限 4 人以下且包含人類玩家或重擊）
  if (hitstopFrames > 0 && activeCount <= 4 && (humanInvolved || damage >= 16)) {
    runtime.hitstopJitter = {
      dx: nx,
      dy: ny,
      frames: hitstopFrames,
      intensity: Math.min(0.05, scaledAdd * 0.045),
    }
  }
}

/**
 * 2. 觸發重大全場爆破事件（Blast KO 出局光柱、破盾、終結紅閃、定時炸彈大爆炸）：無視輕招過濾，保留震撼感
 */
export function addExplosionShake(rawTraumaAdd = 0.88) {
  const st = useGameStore.getState()
  const activeCount = Math.max(
    2,
    Object.values(st.fighters).filter((f) => f && f.stocks > 0).length,
  )
  const majorScale = activeCount >= 5 ? 0.65 : 1.0
  const scaledAdd = rawTraumaAdd * majorScale
  const curTrauma = runtime.trauma || 0
  const headroom = Math.max(0, 1.0 - curTrauma)
  runtime.trauma = Math.min(1.0, curTrauma + scaledAdd * headroom)
}

ultImpactListeners.add(() => addExplosionShake(0.5))
/** 遊戲時鐘（暫停時不走） */
export const gameNow = () => runtime.gameMs

let uid = 1
export const pendingNetFx: FxSpec[] = []
type VersionKey = 'projVersion' | 'zoneVersion' | 'summonVersion' | 'fxVersion'
const dirtyVersions = new Set<VersionKey>()
let flushScheduled = false
const flushBumps = () => {
  flushScheduled = false
  if (dirtyVersions.size === 0) return
  const keys = Array.from(dirtyVersions)
  dirtyVersions.clear()
  useGameStore.setState((s) => {
    const patch: Partial<Record<VersionKey, number>> = {}
    for (const k of keys) patch[k] = s[k] + 1
    return patch as any
  })
}
const bump = (k: VersionKey) => {
  dirtyVersions.add(k)
  if (!flushScheduled) {
    flushScheduled = true
    // 使用 requestAnimationFrame 合併同一幀內的所有 FX／投射物異動，避免單幀觸發多次 React 重繪造成掉幀
    if (typeof requestAnimationFrame !== 'undefined') {
      requestAnimationFrame(flushBumps)
    } else {
      queueMicrotask(flushBumps)
    }
  }
}

/** 偵測是否為手機／平板觸控或小螢幕裝置，自動調降特效與粒子上限以避免手機卡頓 */
export const IS_MOBILE_PERF = typeof window !== 'undefined' && (
  window.matchMedia?.('(pointer: coarse)').matches ||
  window.innerWidth < 900 ||
  (navigator.maxTouchPoints ?? 0) > 0
)

/** 招式名稱飄字不顯示 emoji（純 emoji 的飄字直接不顯示） */
const EMOJI_RE = /[\p{Extended_Pictographic}️‍]/gu
let lastMobileAfterimageAt = 0
export function addFx(spec: FxSpec, queueForNet = true) {
  if (spec.kind === 'text' && spec.text) {
    const clean = spec.text.replace(EMOJI_RE, '').replace(/\s{2,}/g, ' ').trim()
    if (!clean) return
    spec = { ...spec, text: clean }
  }
  const pc = useGameStore.getState().playerCount
  if (IS_MOBILE_PERF) {
    // 手機／iPad 節流殘影特效：過於密集的殘影會觸發大量 Three.js 網格掛載卸載，是主要掉幀元凶
    if (spec.kind === 'afterimage') {
      const now = performance.now()
      if (runtime.fx.length >= 16 || now - lastMobileAfterimageAt < 80) return
      lastMobileAfterimageAt = now
    }
    if (spec.kind === 'burst' && spec.count && spec.count > 8) {
      spec = { ...spec, count: Math.max(5, Math.round(spec.count * 0.45)) }
    }
  } else if (pc >= 5 && spec.kind === 'afterimage' && runtime.fx.length >= 36) {
    const now = performance.now()
    if (now - lastMobileAfterimageAt < 60) return
    lastMobileAfterimageAt = now
  }
  // 畫面上的特效太多會讓渲染卡頓：超過上限就把最舊的一次性特效丟掉
  const maxFx = IS_MOBILE_PERF ? (pc >= 5 ? 20 : 28) : (pc >= 5 ? 55 : 90)
  if (runtime.fx.length >= maxFx) {
    const old = runtime.fx.findIndex((f) => f.ttl < 1e6)
    if (old >= 0) runtime.fx.splice(old, 1)
  }
  runtime.fx.push({ ...spec, id: uid++, createdAt: performance.now() })
  if (queueForNet && pendingNetFx.length < 40) pendingNetFx.push(spec)
  bump('fxVersion')
}
export function removeFx(id: number) {
  const i = runtime.fx.findIndex((f) => f.id === id)
  if (i >= 0) { runtime.fx.splice(i, 1); bump('fxVersion') }
}
export function addProjectile(p: Omit<Projectile, 'id' | 'trailMs' | 'gravity' | 'explodeRadius'> & { gravity?: number; explodeRadius?: number; maxRange?: number; steerable?: number; homing?: number; landZone?: import('./types').ZoneDef; timedBomb?: boolean }) {
  const gravity = p.gravity ?? 0
  const explodeRadius = p.explodeRadius ?? 0
  const maxRange = p.maxRange ?? (p.source.def.requiresUlt ? 999 : p.timedBomb ? 32 : p.steerable ? 22 : gravity !== 0 ? 14 : p.pierce ? 12.5 : 11)
  const isEnergyProjectile = p.isEnergyProjectile ?? (gravity === 0 && !p.timedBomb && explodeRadius === 0)
  const canBeReflected = p.canBeReflected ?? !p.source.def.requiresUlt
  if (runtime.projectiles.length >= 60) runtime.projectiles.shift()
  runtime.projectiles.push({
    ...p,
    gravity,
    explodeRadius,
    isEnergyProjectile,
    canBeReflected,
    traveled: 0,
    maxRange,
    steerable: p.steerable ?? 0,
    timedBomb: !!p.timedBomb,
    maxTtlMs: p.ttlMs,
    id: uid++,
    trailMs: 0,
  })
  bump('projVersion')
}
export function removeProjectile(id: number) {
  const i = runtime.projectiles.findIndex((p) => p.id === id)
  if (i >= 0) { runtime.projectiles.splice(i, 1); bump('projVersion') }
}
export function addZone(owner: FighterId, pos: Vec3, d: ZoneDef) {
  const z: Zone = { id: uid++, owner, pos, radius: d.radius, ttlMs: d.durationMs, durationMs: d.durationMs, slowFactor: d.slowFactor, color: d.color, damagePerSec: d.damagePerSec ?? 0, pull: d.pull ?? 0, peel: !!d.peel }
  if (z.peel) { const mine = runtime.zones.filter((o) => o.peel && o.owner === owner); while (mine.length >= 4) { const old = mine.shift()!; const i = runtime.zones.indexOf(old); if (i >= 0) runtime.zones.splice(i, 1) } } // 同時最多 4 張香蕉皮
  runtime.zones.push(z)
  bump('zoneVersion')
}
export function removeZone(id: number) {
  const i = runtime.zones.findIndex((z) => z.id === id)
  if (i >= 0) { runtime.zones.splice(i, 1); bump('zoneVersion') }
}
export function addSummon(s: Omit<Summon, 'id'>) {
  // 同一個同學最多只能叫一隻（已有同名召喚物則不重複生出）
  if (s.kind === 'classmate' && s.label) {
    const existing = runtime.summons.find((x) => x.owner === s.owner && x.kind === 'classmate' && x.label === s.label)
    if (existing) {
      existing.ttlMs = Math.max(existing.ttlMs, s.ttlMs)
      existing.durationMs = Math.max(existing.durationMs, s.durationMs)
      return
    }
  }
  const maxOwned = s.kind === 'loong' || s.kind === 'mushroom' || s.kind === 'cloudDragon' ? 1 : s.kind === 'classmate' ? 5 : 2
  const owned = runtime.summons.filter((x) => x.owner === s.owner && (x.kind === 'mushroom') === (s.kind === 'mushroom'))
  if (owned.length >= maxOwned) {
    const oldestIdx = runtime.summons.findIndex((x) => x.owner === s.owner)
    if (oldestIdx >= 0) runtime.summons.splice(oldestIdx, 1)
  }
  runtime.summons.push({ ...s, id: uid++ })
  bump('summonVersion')
}
export function removeSummon(id: number) {
  const i = runtime.summons.findIndex((s) => s.id === id)
  if (i >= 0) { runtime.summons.splice(i, 1); bump('summonVersion') }
}
export function clearEntities() {
  runtime.projectiles.length = 0
  runtime.zones.length = 0
  runtime.summons.length = 0
  clearClassmateUltAssists()
  runtime.fx.length = 0
  pendingNetFx.length = 0
  runtime.ball = null
  runtime.stageTime = 0
  runtime.hitstopMs = 0
  runtime.koKick = null
  bump('projVersion'); bump('zoneVersion'); bump('summonVersion'); bump('fxVersion')
}
export type { HitSource }
