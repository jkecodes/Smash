import { interactionGroups } from '@react-three/rapier'
import { CHARACTERS } from './characters'
import {
  AIR_ACCEL, AIR_SPEED, AIR_UP_USES, BLAST, COOLDOWN_SCALE, LEDGE_HANG_MS, LEDGE_REGRAB_MS, LEDGE_X, ENERGY_MAX, ENERGY_REGEN, GRAVITY, GROUND_ACCEL, HALF, JUMP_VEL,
  MAX_DAMAGE, MAX_JUMPS, DROP_THROUGH_MS, PLATFORMS, PLATFORM_THICKNESS, RUN_SPEED, SHIELD_MAX, SPAWN_X, STAGE_HALF,
} from './constants'
import { COUNTER_CHARS } from './skills/counterSkills'
import { zou, zouLast, zouTier, drawWeapon, resetZouFills } from './skills/hakuriSkills'
import { raidenEye, raidenBlade, chessForm, tetoPear, raidenZap, samWings, counters } from './tortleBridge'
import { getPlatformPos, groundSegments, hasGround, platformSurfaceY, resolveStage, slopeAt } from './stages'
import { resetGimmicks, stepGimmicks } from './gimmicks'
import { broadcastNetEvent, broadcastStateIfHost, netRuntime, sendGuestInput, smoothGuestFighters, useNetStore } from './net'
import { aiNoteHit, aiNoteUse, cpuInput, resetCpu } from './ai'
import { sfx } from './audio'
/** 刀劍系角色：普通近戰招式出招音用「斬擊」而非一般揮空 */
const BLADE_USERS = new Set<string>(['steve', 'chihiro', 'hakuri', 'samura', 'sojo', 'youmu', 'miyabi', 'ichi', 'ruri', 'acheron'])
import { debugKeys, readInput, rumble, stopAllRumble, type InputFrame } from './input'
import { addFx, addProjectile, addSummon, addZone, removeFx, removeProjectile, removeSummon, removeZone, runtime } from './runtime'
import { getSkill } from './skills'
import { magicCanUse, magicSpend, refillMagic, resetMagic, stepMagic } from './magicHp'
import { bellQueue, denjin, gravQueue, MAX_WHEELS, nishiki, riding, ruriFuel, spirit, spiritCharge, tortleQueue, wheelCounts, wheelQueue } from './tortleBridge'
import { isDiveSkill } from './skills/groundDownSkills'
import { resetTetroBoards } from './skills/tetroSkills'
import { getSteveBlocks, getSteveSwordMult, resetSteveBlocks, stepSteveBlocks } from './skills/steveBlocks'
import { resetAmmo, stepAmmo, ammoStates, ammoAllows, ammoConsume } from './ammo'
import { consumeSkillMechanic, drainIskandar, getMechanic, onMechanicHit, resetMechanic, resetMechanics, stepMechanics } from './mechanics'
import { CHAR_ELEMENT, ELEMENT_INFO, STATUS_COLOR, elementChance, statusDuration } from './elements'
import { getActiveFighterIds, isAlly, useGameStore } from './store'
import type {
  ActiveSkill, FighterId, FighterState, FsmState, HitSource, HitboxDef, SkillContext, SkillDef, SkillSlot, UiFighter, Vec3,
} from './types'
import { ALL_FIGHTER_IDS, PLAYER_COLORS, TEAM_COLORS } from './types'

const SLOTS: ('ult' | 'skill2' | 'skill1' | 'attack')[] = ['ult', 'skill2', 'skill1', 'attack'] // 同幀多鍵時的優先順序
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v))
const lerp = (a: number, b: number, t: number) => a + (b - a) * t
const store = () => useGameStore.getState()
const getStage = () => resolveStage(store().stageId, store().stageForm)

export const GROUP_FIGHTER_IDS = new Set([
  'bomber', 'blackbomber', 'reimu', 'marisa', 'nona', 'jinhsi', 'angelo',
  'bakugo', 'sukuna', 'ruri', 'anis', 'vaus', 'doh', 'firefly', 'omnom', 'creeper', 'desscaras', 'gojo', 'duo',
])
export const DUEL_FIGHTER_IDS = new Set([
  'chihiro', 'samura', 'sojo', 'miyabi', 'youmu', 'yodaka', 'hibari', 'erika',
  'ryu', 'chunli', 'ellen', 'josuke', 'hakuri', 'raiden', 'acheron', 'miku', 'teto', 'deku', 'spe', 'suzuka', 'seija', 'rover',
])

function nearestEnemyOf(id: FighterId): FighterState | null {
  const fs = store().fighters
  const me = fs[id]
  let best: FighterState | null = null
  let bestD = Infinity
  for (const oid of getActiveFighterIds()) {
    if (oid === id || isAlly(id, oid)) continue
    const e = fs[oid]
    if (!e?.alive) continue
    const d = Math.hypot(e.pos[0] - me.pos[0], e.pos[1] - me.pos[1])
    if (d < bestD) { bestD = d; best = e }
  }
  return best
}

// ---------------------------------------------------------------- FSM
function setFsm(f: FighterState, s: FsmState) {
  if (f.fsm !== s) { f.fsm = s; f.stateMs = 0 }
}
const isAttackState = (s: FsmState) => s === 'ATTACK_STARTUP' || s === 'ATTACK_ACTIVE' || s === 'ATTACK_RECOVERY'

// ---------------------------------------------------------------- physics helpers
const ballCache = new Map<number, any>()
function queryBall(center: Vec3, r: number): FighterId[] {
  const ph = runtime.physics
  if (!ph) return []
  let shape = ballCache.get(r)
  if (!shape) { shape = new ph.rapier.Ball(r); ballCache.set(r, shape) }
  const out: FighterId[] = []
  ph.world.intersectionsWithShape(
    { x: center[0], y: center[1], z: center[2] }, { x: 0, y: 0, z: 0, w: 1 }, shape,
    (col: any) => {
      const h = col.parent()?.handle
      const id = h !== undefined ? runtime.handles.get(h) : undefined
      if (id && !out.includes(id)) out.push(id)
      return true
    },
  )
  if (store().showDebug) runtime.debugSpheres.push({ pos: center, r, ttl: 120 })
  return out
}

/** 推進動態移動層板的剛體位置 */
function stepPlatforms(dt: number) {
  if (useNetStore.getState().role !== 'guest') runtime.stageTime += dt
  getStage().platforms.forEach((p, i) => {
    if (!p.move) return
    const pb = runtime.platformBodies[i]
    if (!pb) return
    const pos = getPlatformPos(p, runtime.stageTime)
    pb.setNextKinematicTranslation({ x: pos.x, y: pos.y - PLATFORM_THICKNESS / 2, z: 0 })
  })
}

/** 穿透式層板：腳在頂面之上且不在上衝時才與該層板碰撞（每片層板各一個碰撞群組） */
const lastMask = new Map<FighterId, number>()
const lastGroups = new Map<FighterId, number[]>()
function updatePlatformCollision(f: FighterState, rb: any, dt: number) {
  const feet = f.pos[1] - HALF
  const prev = lastGroups.get(f.id) ?? []
  const groups = [0]
  if (f.dropMs <= 0 && f.vel[1] <= 1) {
    getStage().platforms.forEach((p, i) => {
      const pos = getPlatformPos(p, runtime.stageTime)
      // 遲滯：已經在碰撞中的層板，腳在頂面下 0.55 內都維持碰撞，避免高速落下或升降時穿過去
      const sy = platformSurfaceY(p, pos, f.pos[0])
      const thr = prev.includes(2 + i) ? sy - 0.55 : sy - 0.14
      if (feet >= thr) {
        groups.push(2 + i)
        if (p.move && f.grounded && Math.abs(feet - pos.y) < 0.3 && Math.abs(f.pos[0] - pos.x) <= p.w / 2 + 0.4) {
          const nx = f.pos[0] + pos.vx * dt
          const ny = f.pos[1] + pos.vy * dt
          rb.setTranslation({ x: nx, y: ny, z: 0 }, true)
          f.pos = [nx, ny, 0]
        }
      }
    })
    // Steve 放置的方塊頂面碰撞（單向層板）
    const v = rb.linvel()
    // 側面／底面實體：不是站在頂面時，身體與方塊重疊就沿水平方向推出（不能走穿或跳穿）
    for (const b of getSteveBlocks()) {
      const topY = b.y + 0.5
      const head = f.pos[1] + HALF
      if (feet >= topY - 0.36 || head <= b.y - 0.4) continue
      const dx = f.pos[0] - b.x
      const reach = 0.5 + 0.4
      if (Math.abs(dx) >= reach) continue
      const nx = b.x + (dx >= 0 ? reach : -reach)
      rb.setTranslation({ x: nx, y: f.pos[1], z: 0 }, true)
      const pushing = dx >= 0 ? v.x < 0 : v.x > 0
      if (pushing) rb.setLinvel({ x: 0, y: v.y, z: 0 }, true)
      f.pos[0] = nx
      if (pushing) f.vel[0] = 0
    }
    if (v.y <= 0.5) {
      for (const b of getSteveBlocks()) {
        const topY = b.y + 0.5
        if (Math.abs(f.pos[0] - b.x) <= 0.68 && feet >= topY - 0.35 && feet <= topY + 0.12) {
          rb.setTranslation({ x: f.pos[0], y: topY + HALF, z: 0 }, true)
          rb.setLinvel({ x: v.x, y: 0, z: 0 }, true)
          f.pos[1] = topY + HALF
          break
        }
      }
    }
  }
  lastGroups.set(f.id, groups)
  const mask = interactionGroups(1, groups)
  if (lastMask.get(f.id) !== mask) { rb.collider(0)?.setCollisionGroups(mask); lastMask.set(f.id, mask) }
}

/** 角色腳下可走的斜面（地形斜坡或傾斜層板）：回傳坡度 m（dy/dx）與面高 y */
function groundSlope(f: FighterState, margin = 0.3): { m: number; y: number } | null {
  const st = getStage()
  const sg = slopeAt(st.slopes, f.pos[0], margin)
  if (sg) return { m: sg.m, y: sg.y }
  const feet = f.pos[1] - HALF
  for (const p of st.platforms) {
    if (!p.tilt) continue
    if (Math.abs(f.pos[0] - p.x) > p.w / 2 + margin) continue
    const y = platformSurfaceY(p, p, f.pos[0])
    if (Math.abs(feet - y) < 0.45) return { m: p.tilt, y }
  }
  return null
}

function checkGround(f: FighterState): boolean {
  const ph = runtime.physics, rb = runtime.bodies[f.id]
  if (!ph || !rb) return false
  const sg = groundSlope(f)
  // 在斜坡上跑上坡時，沿坡面的向上速度不算「起跳」
  if (f.vel[1] > (sg ? 1.2 + RUN_SPEED * Math.abs(sg.m) * 1.3 : 1.2)) return false
  const t = rb.translation()
  const mask = lastMask.get(f.id) ?? interactionGroups(1, [0])
  // 三道向下射線（中、左腳緣、右腳緣）避免高速奔跑或經過層板邊緣時單點漏判
  for (const ox of [0, -0.36, 0.36]) {
    const ray = new ph.rapier.Ray({ x: t.x + ox, y: t.y, z: t.z }, { x: 0, y: -1, z: 0 })
    const hit = ph.world.castRay(ray, HALF + 0.1, true, undefined, mask, undefined, rb)
    if (hit) return true
  }
  if (f.dropMs <= 0) {
    const feet = t.y - HALF
    for (const b of getSteveBlocks()) {
      const topY = b.y + 0.5
      if (Math.abs(t.x - b.x) <= 0.68 && feet >= topY - 0.35 && feet <= topY + 0.14) return true
    }
  }
  return false
}

function facingWorld(f: FighterState, local: Vec3): Vec3 {
  // 2.5D：z 軸鎖定，局部 z=前方(±x)，局部 x(右)忽略
  return [f.facing[0] * local[2], local[1], 0]
}

// ---------------------------------------------------------------- 抓邊（支援單島外緣及多島內外崖邊）
const ledgeOwner: Record<string, FighterId | null> = {}
const ledgeXOf: Partial<Record<FighterId, number>> = {}
const ledgeKey = (side: number, lx: number) => `${side}@${Math.round(lx * 10)}`
const stageLedges = (st: ReturnType<typeof getStage>) =>
  groundSegments(st).flatMap((sg) => [{ x: sg.x0, side: -1 as const }, { x: sg.x1, side: 1 as const }])
const hangPos = (side: number, lx: number): [number, number] => [lx + side * 0.55, -0.5]
function releaseLedge(f: FighterState) {
  for (const k of Object.keys(ledgeOwner)) if (ledgeOwner[k] === f.id) ledgeOwner[k] = null
  delete ledgeXOf[f.id]
  f.ledgeSide = 0
}

export function resetSimStage() {
  startBallDone = false
  for (const k of Object.keys(bells)) delete bells[k as FighterId]
  for (const b of fallingBells) removeFx(b.fx.id)
  for (const k of Object.keys(riding)) riding[k] = 0
  for (const k of Object.keys(spirit)) spirit[k] = 0
  for (const k of Object.keys(denjin)) denjin[k] = 0
  for (const k of Object.keys(zouLast)) delete zouLast[k]
  for (const k of Object.keys(zouTier)) delete zouTier[k]
  resetZouFills()
  for (const k of Object.keys(raidenEye)) delete raidenEye[k]
  for (const k of Object.keys(raidenBlade)) delete raidenBlade[k]
  for (const k of Object.keys(chessForm)) delete chessForm[k]
  for (const k of Object.keys(samWings)) delete samWings[k]
  for (const k of Object.keys(counters)) delete counters[k]
  for (const k of Object.keys(tetoPear)) delete tetoPear[k]
  for (const k of Object.keys(pearHits)) delete pearHits[k]
  for (const k of Object.keys(pearRamp)) delete pearRamp[k]
  for (const k of Object.keys(spiritCharge)) spiritCharge[k] = 0
  for (const k of Object.keys(ruriFuel)) delete ruriFuel[k]
  fallingBells.length = 0
  lastMask.clear()
  lastGroups.clear()
  for (const k of Object.keys(ledgeOwner)) delete ledgeOwner[k]
  for (const k of Object.keys(ledgeXOf)) delete ledgeXOf[k as FighterId]
  for (const k of Object.keys(staleQueue)) delete staleQueue[k as FighterId]
  for (const k of Object.keys(grabHold)) delete grabHold[k as FighterId]
  resetTetroBoards()
  resetSteveBlocks()
  resetMechanics()
  resetAmmo()
  resetMagic()
  resetGimmicks()
  wheels.length = 0
  for (const k of Object.keys(wheelCounts)) wheelCounts[k] = 0
}

/** 場邊被 Steve 的方塊佔住（方塊在邊緣 1.5 格內、高度貼近場地表面）就不能抓 */
export function ledgeBlocked(side: number, ledgeX: number): boolean {
  return getSteveBlocks().some((b) => Math.abs(b.x - side * ledgeX) <= 1.5 && b.y > -1.6 && b.y < 1.2)
}
const ledgeBlockedAt = (lx: number): boolean =>
  getSteveBlocks().some((b) => Math.abs(b.x - lx) <= 1.5 && b.y > -1.6 && b.y < 1.2)

function tryGrabLedge(f: FighterState, inp: InputFrame): boolean {
  const st = getStage()
  if (st.walkOff) return false
  if (f.grounded || f.ledgeCd > 0 || f.vel[1] > 2) return false
  for (const { x: lx, side } of stageLedges(st)) {
    const dx = (f.pos[0] - lx) * side // >0 = 在該島崖緣外側
    if (dx < -0.4 || dx > 2.3 || f.pos[1] > 0.4 || f.pos[1] < -2.6) continue
    if (inp.moveY < -0.5) continue // 按住「下」= 刻意不抓邊
    if (ledgeBlockedAt(lx)) continue // Steve 用方塊把邊緣擋起來：抓不到
    const key = ledgeKey(side, lx)
    const prevId = ledgeOwner[key]
    if (prevId && prevId !== f.id) {
      // 大亂鬥搶邊機制（Ledge Trump）：後抓邊者會把原本懸掛的人擠掉彈飛
      const prev = store().fighters[prevId]
      const prevRb = runtime.bodies[prevId]
      if (prev && prevRb) {
        prev.ledgeSide = 0
        delete ledgeXOf[prevId]
        prev.ledgeCd = LEDGE_REGRAB_MS
        prev.invulnMs = 0
        prev.hitstunMs = 340
        prevRb.setGravityScale(1, true)
        prevRb.setLinvel({ x: side * 6.5, y: 5.0, z: 0 }, true)
        setFsm(prev, 'HITSTUN')
        addFx({ kind: 'burst', pos: [lx, 0, 0], color: '#ff6b6b', ttl: 320, count: 12, speed: 5, size: 0.16 })
        sfx('hit', 0.4)
      }
    }
    ledgeOwner[key] = f.id
    ledgeXOf[f.id] = lx
    f.ledgeSide = side
    f.ledgeMs = 0
    f.airDodgeUsed = false
    f.upSpecialUsed = 0 // 抓邊後恢復
    f.jumpsLeft = 1 // 抓邊後恢復一次空中跳躍
    f.facing = [-side, 0]
    const rb = runtime.bodies[f.id]!
    rb.setGravityScale(0, true)
    rb.setLinvel({ x: 0, y: 0, z: 0 }, true)
    setFsm(f, 'LEDGE')
    addFx({ kind: 'ring', pos: [lx, 0, 0], color: '#ffe066', ttl: 350, radius: 1.2 })
    addFx({ kind: 'burst', pos: [lx, 0, 0], color: '#ffe066', ttl: 300, count: 8, speed: 3, size: 0.12 })
    rumble(f.id, 0.25, 60)
    sfx('ledge')
    return true
  }
  return false
}
function updateLedge(f: FighterState, dt: number, inp: InputFrame) {
  const rb = runtime.bodies[f.id]!
  const side = f.ledgeSide || 1
  const lx = ledgeXOf[f.id] ?? side * getStage().ledgeX
  const [hx, hy] = hangPos(side, lx)
  f.ledgeMs += dt * 1000
  f.invulnMs = Math.max(f.invulnMs, 120) // 懸掛期間無敵
  f.facing = [-side, 0]
  rb.setTranslation({ x: hx, y: hy, z: 0 }, true)
  rb.setLinvel({ x: 0, y: 0, z: 0 }, true)
  const leave = (vx: number, vy: number, cd = LEDGE_REGRAB_MS) => {
    releaseLedge(f)
    rb.setGravityScale(1, true)
    rb.setLinvel({ x: vx, y: vy, z: 0 }, true)
    f.ledgeCd = cd
  }
  const toward = -side * inp.moveX // >0 = 往平台內推
  if (inp.pressed.jump) { // 爬邊跳
    leave(-side * 4, 16)
    f.invulnMs = Math.max(f.invulnMs, 200)
    setFsm(f, 'JUMP')
    addFx({ kind: 'ring', pos: [hx, hy, 0], color: '#ffffff', ttl: 250, radius: 0.9 })
  } else if (toward > 0.5 || inp.pressed.attack) { // 爬上平台（按攻擊則起身攻擊）
    const wantAttack = inp.pressed.attack
    leave(0, 0, 400)
    const cx = lx - side * 0.6
    rb.setTranslation({ x: cx, y: 0.55, z: 0 }, true)
    f.pos = [cx, 0.55, 0]
    f.grounded = true
    f.invulnMs = Math.max(f.invulnMs, 450)
    setFsm(f, 'IDLE')
    addFx({ kind: 'burst', pos: [cx, 0.1, 0], color: '#ffffff', ttl: 300, count: 8, speed: 3, size: 0.12 })
    if (wantAttack) tryStartSkill(f, 'attack', inp)
  } else if (inp.moveY < -0.5 || inp.moveX * side > 0.5 || f.ledgeMs >= LEDGE_HANG_MS) { // 鬆手
    leave(side * 1.5, 0)
    setFsm(f, 'JUMP')
  }
}

// ---------------------------------------------------------------- 閃避（翻滾 / 原地 / 空中）
const DODGE = {
  roll: { total: 420, invuln: 330, speed: 12.5, move: 290 },
  spot: { total: 380, invuln: 300, speed: 0, move: 0 },
  air: { total: 440, invuln: 330, speed: 10.5, move: 260 },
} as const
function startDodge(f: FighterState, kind: 'roll' | 'spot' | 'air', dx: number, dy: number) {
  const d = DODGE[kind]
  const rb = runtime.bodies[f.id]!
  f.dodgeKind = kind
  f.dodgeMs = d.total
  f.dodgeDir = [dx, dy]
  f.invulnMs = Math.max(f.invulnMs, d.invuln)
  if (kind === 'roll' && dx) f.facing = [-dx as -1 | 1, 0] // 翻滾後轉身面向原本對手方向
  if (kind === 'air') { f.airDodgeUsed = true; rb.setGravityScale(0, true) }
  rb.setLinvel({ x: 0, y: 0, z: 0 }, true)
  setFsm(f, 'DODGE')
  sfx('dodge')
  addFx({ kind: 'ring', pos: [f.pos[0], f.pos[1] - (kind === 'air' ? 0 : 0.45), 0], color: '#6cc8ff', ttl: 280, radius: 1.25 })
  addFx({ kind: 'afterimage', pos: [f.pos[0], f.pos[1], 0], yaw: f.facing[0] >= 0 ? Math.PI / 2 : -Math.PI / 2, color: '#bfe6ff', ttl: 260 })
}
function updateDodge(f: FighterState, dt: number) {
  const rb = runtime.bodies[f.id]!
  const kind = f.dodgeKind ?? 'spot'
  const d = DODGE[kind]
  const elapsed = d.total - f.dodgeMs
  f.dodgeMs -= dt * 1000
  const [dx, dy] = f.dodgeDir
  if (kind !== 'spot') {
    if (elapsed < d.move) {
      rb.setLinvel({ x: dx * d.speed, y: kind === 'air' ? dy * d.speed : rb.linvel().y, z: 0 }, true)
      f.scratchTrail = (f.scratchTrail ?? 0) - dt * 1000
      if (f.scratchTrail <= 0) {
        f.scratchTrail = 50
        addFx({ kind: 'afterimage', pos: [f.pos[0], f.pos[1], 0], yaw: f.facing[0] >= 0 ? Math.PI / 2 : -Math.PI / 2, color: '#bfe6ff', ttl: 240 })
      }
    } else {
      const v = rb.linvel()
      rb.setLinvel({ x: v.x * Math.pow(0.8, dt * 60), y: v.y, z: 0 }, true)
      if (kind === 'air') rb.setGravityScale(1, true)
    }
  } else {
    const v = rb.linvel()
    rb.setLinvel({ x: v.x * 0.7, y: v.y, z: 0 }, true)
  }
  if (f.dodgeMs <= 0) {
    rb.setGravityScale(1, true)
    f.dodgeKind = null
    setFsm(f, f.grounded ? 'IDLE' : 'JUMP')
  }
}

// ---------------------------------------------------------------- skills
/**
 * 通用瞄準：特招／技能 2 發出的「水平投射物」依搖桿方向改變飛行方向——
 * · 沒推方向的特招：搖桿輕推（0.25~0.6）＝ 360° 任意方向；
 * · 左右+特招：搖桿上下推的幅度決定仰角（朝面向的半圓 180°，最多 ±80°）；
 * 沒瞄準（搖桿回正）就維持原本直線。已經自己處理方向的招式（def.noAim）、大招、普攻不受影響。
 */
function aimVel(f: FighterState, sk: ActiveSkill, vel: Vec3, ax: number, ay: number): Vec3 {
  if (sk.def.noAim || (sk.slot !== 'skill1' && sk.slot !== 'skill2')) return vel
  if (Math.abs(vel[1]) > 1e-6 || sk.def.requiresUlt) return vel
  const spd = Math.hypot(vel[0], vel[1])
  if (spd < 1) return vel
  const mag = Math.hypot(ax, ay)
  if (Math.abs(ax) > 0.6 && Math.abs(ay) <= 0.6) { // 左右+特招：180° 半圓仰角
    const ang = clamp(ay / 0.6, -1, 1) * (Math.PI * 80 / 180)
    const sx = Math.sign(ax) || f.facing[0]
    return [Math.cos(ang) * sx * spd, Math.sin(ang) * spd, 0]
  }
  if (mag >= 0.25 && mag <= 0.62) return [(ax / mag) * spd, (ay / mag) * spd, 0] // 輕推：360°
  return vel
}
const zoneCastOf: Record<string, unknown> = {}
function makeCtx(f: FighterState, sk: ActiveSkill, dt: number): SkillContext {
  const rb = runtime.bodies[f.id]!
  const inp = store().cpu[f.id] ? latestInputs[f.id] : readInput(f.id) // 電腦也用自己當下的瞄準方向
  return {
    caster: f, def: sk.def, phase: sk.phase, phaseMs: sk.phaseMs, dt, chargeRatio: sk.chargeRatio,
    scratch: sk.scratch, forward: [f.facing[0], 0, 0],
    aimX: inp?.moveX ?? f.facing[0], aimY: inp?.moveY ?? 0, jumpPressed: !!inp?.pressed?.jump, skillPressed: !!inp?.pressed?.skill1,
    toWorld: (l) => facingWorld(f, l),
    setVelocity: (x, y, z) => { rb.setLinvel({ x, y: y ?? rb.linvel().y, z: 0 }, true); void z },
    setLocalVelocity: (x, y, z) => {
      const w = facingWorld(f, [x, 0, z])
      rb.setLinvel({ x: w[0], y: y ?? rb.linvel().y, z: 0 }, true)
    },
    setGravityScale: (s) => rb.setGravityScale(s, true),
    setInvulnerable: (ms) => { f.invulnMs = Math.max(f.invulnMs, ms) },
    teleport: (p) => { const y = liftOutOfTerrain(p[0], p[1]); rb.setTranslation({ x: p[0], y, z: 0 }, true); f.pos = [p[0], y, 0]; rb.setLinvel({ x: 0, y: 0, z: 0 }, true); sfx('warp') }, // 所有角色瞬移後速度歸零
    killFighter: (t) => {
      if (!t.alive || t.invulnMs > 0 || t.id === f.id) return false
      t.lastHitBy = f.id
      store().triggerFatalFlash(t.pos[0], t.pos[1])
      broadcastNetEvent({ kind: 'fatalFlash', x: t.pos[0], y: t.pos[1] })
      addFx({ kind: 'fatal', pos: [t.pos[0], t.pos[1], 0], color: '#0f172a', ttl: 520, radius: 4.5 })
      ko(t)
      return true
    },
    enemies: () => getActiveFighterIds().map((id) => store().fighters[id]).filter((e) => e && e.alive && e.id !== f.id && !(store().teamMode && store().teams[e.id] === store().teams[f.id])),
    spawnZone: (p0, d) => {
      let p = p0
      if (d.peel) { const sy = peelSurfaceY(p0[0], p0[1]); if (sy === null) return; p = [p0[0], sy, p0[2]] } // 香蕉皮只能貼在地面／層板上，不能飄在空中
      if (f.character === 'miramira') { // 蜜拉蜜拉：同時最多只能存在一個領域（同一次施放自己放的多個領域不互相清除）
        if (zoneCastOf[f.id] !== sk) for (const z of [...runtime.zones]) if (z.owner === f.id) removeZone(z.id)
        zoneCastOf[f.id] = sk
      }
      addZone(f.id, p, d); sfx('zone')
    },
    spawnProjectile: (p) => addProjectile({
      owner: f.id, pos: [...p.pos], vel: aimVel(f, sk, p.vel, inp?.moveX ?? 0, inp?.moveY ?? 0), radius: p.radius, ttlMs: p.ttlMs, pierce: !!p.pierce, color: p.color,
      gravity: p.gravity, explodeRadius: p.explodeRadius, steerable: p.steerable, maxRange: p.maxRange, homing: p.homing ?? sk.def.homing, landZone: p.landZone,
      source: { def: sk.def, hitSet: new Set(), kbMult: sk.kbMult * (p.kbMult ?? 1), dmgMult: sk.dmgMult * (p.dmgMult ?? 1) },
    }),
    spawnSummon: (opts = {}) => {
      const kind = opts.kind ?? 'spirit'
      const behavior = opts.behavior ?? (kind === 'drone' || kind === 'loong' ? 'shoot' : kind === 'puppet' || kind === 'mushroom' || kind === 'plush' ? 'chase' : 'orbit')
      const durationMs = opts.durationMs ?? 7000
      const damage = opts.damage ?? 5
      const kbBase = opts.kbBase ?? 6.5
      const kbScaling = opts.kbScaling ?? 7.5
      const color = opts.color ?? CHARACTERS[f.character].color
      const offset = opts.offset ?? [f.facing[0] * 0.9, 1.35, 0]
      const summonDef: SkillDef = {
        ...sk.def,
        name: `${CHARACTERS[f.character].name}・召喚物`,
        damage,
        knockback: { dir: [0.6, 0.55, 0], base: kbBase, scaling: kbScaling },
      }
      const pos: Vec3 = [f.pos[0] + offset[0], f.pos[1] + offset[1], 0]
      addSummon({
        owner: f.id,
        kind,
        behavior,
        pos,
        vel: [0, 0, 0],
        color,
        radius: opts.radius ?? 0.52,
        ttlMs: durationMs,
        durationMs,
        fireCdMs: 350,
        fireIntervalMs: opts.fireIntervalMs ?? (behavior === 'shoot' ? 950 : 650),
        damage,
        selfDamage: 0,
        hitstunMs: 0,
        flashMs: 0,
        kbBase,
        kbScaling,
        speed: opts.speed ?? (behavior === 'chase' ? 8.2 : 11),
        explodeOnHit: opts.explodeOnHit ?? (kind === 'puppet'),
        source: { def: summonDef, hitSet: new Set(), kbMult: sk.kbMult, dmgMult: sk.dmgMult },
      })
      addFx({ kind: 'ring', pos, color, ttl: 280, radius: 1.1, plane: 'vertical' })
      sfx('zone')
    },
    fx: (spec) => addFx({ char: f.character, ...spec, color: spec.color ?? PLAYER_COLORS[f.id] }),
    nearestEnemy: () => nearestEnemyOf(f.id),
    isGrounded: () => f.grounded,
    strike: (override) => {
      if (sk.def.hitbox) runHitbox(f, sk, { ...sk.def.hitbox, ...override })
    },
    resetHits: () => { sk.hitSet.clear() },
    endActive: () => { sk.ended = true },
    shake: (a) => { runtime.shake = Math.max(runtime.shake, a) },
  }
}

const S1_HOLD_MS = 450
// 縫在原地（Nona 魔針）：被釘住的人鎖在原位置，直到時間結束或狂按按鍵掙脫
// 重力沉降（蜜拉蜜拉）：被命中的人重力 3 倍，被打到場外會直線快速下墜
const heavy: Partial<Record<FighterId, { ms: number; fx: number }>> = {}
const HEAVY_GRAVITY = 3
function stepHeavy(dt: number) {
  const dtMs = dt * 1000
  for (const id of ALL_FIGHTER_IDS) {
    const h = heavy[id]
    if (!h) continue
    const f = store().fighters[id]
    const rb = runtime.bodies[id]
    h.ms -= dtMs
    if (!f || !f.alive || !rb || h.ms <= 0) {
      delete heavy[id]
      if (rb) rb.setGravityScale(1, true)
      continue
    }
    if (!f.grounded) {
      rb.setGravityScale(HEAVY_GRAVITY, true)
      const lv = rb.linvel()
      rb.setLinvel({ x: lv.x * 0.97, y: lv.y - 16 * dt, z: 0 }, true)
    }
    h.fx -= dtMs
    if (h.fx <= 0) { h.fx = 180; addFx({ kind: 'burst', pos: [f.pos[0], f.pos[1] + 0.6, 0], color: '#a855f7', ttl: 260, count: 3, speed: 2.5, size: 0.12 }) }
  }
}
// 拉羅德的車輪：朝瞄準方向飛出、碰到地面／層板／場邊會彈開，撞到敵人造成傷害；每位玩家場上最多 3 個
interface WheelEnt { power?: number; kb?: number; boom?: { back: boolean; v0: number; t: number }; heavyMs?: number; trail?: number; src?: FighterId; wild?: boolean; owner: FighterId; pos: Vec3; vel: Vec3; ttlMs: number; fx: (typeof runtime.fx)[number]; cd: Partial<Record<FighterId, number>> }
const wheels: WheelEnt[] = []
/** 車輪可以被任何攻擊打飛：往攻擊的方向飛出去（被打後以打擊者為傷害來源，不分敵我） */
function hitWheelsIfOverlap(att: FighterState, src: HitSource, center: Vec3, r: number): boolean {
  let any = false
  for (const w of wheels) {
    const key = `wh_${w.fx.id}`
    if (src.hitSet.has(key)) continue
    if (Math.hypot(center[0] - w.pos[0], center[1] - w.pos[1]) > r + 0.62) continue
    src.hitSet.add(key)
    any = true
    const kb = (src.def.knockback.base + src.def.knockback.scaling * 0.4) * src.kbMult
    let dx = w.pos[0] - att.pos[0], dy = w.pos[1] - att.pos[1]
    const m = Math.hypot(dx, dy) || 1
    dx = dx / m; dy = dy / m
    if (Math.abs(dx) < 0.25) dx = att.facing[0] * 0.5
    const sp = Math.max(9, Math.min(26, 7 + kb * 1.1))
    w.vel = [dx * sp, dy * sp + 2, 0]
    w.src = att.id
    w.wild = false
    w.cd = {}
    w.ttlMs = Math.max(w.ttlMs, 12000)
    addFx({ kind: 'burst', pos: [w.pos[0], w.pos[1], 0], color: '#fde68a', ttl: 260, count: 12, speed: 6, size: 0.15 })
    sfx('hit')
  }
  return any
}
function stepWheels(dt: number) {
  const dtMs = dt * 1000
  const fs = store().fighters
  while (wheelQueue.length) {
    const q = wheelQueue.shift()!
    const mine = wheels.filter((w) => w.owner === q.owner && !w.boom)
    if (q.boom) { for (const o of wheels.filter((w) => w.owner === q.owner && w.boom)) { removeFx(o.fx.id); wheels.splice(wheels.indexOf(o), 1) } }
    if (!q.boom && mine.length >= MAX_WHEELS) { const old = mine[0]; removeFx(old.fx.id); wheels.splice(wheels.indexOf(old), 1) }
    addFx({ kind: 'summon', model: 'wheel', pos: [...q.pos], color: '#a8a29e', ttl: 1e9, size: 0.62, dir: Math.sign(q.vel[0]) || 1 }, false)
    wheels.push({ power: q.power, kb: q.kb, boom: q.boom ? { back: false, v0: Math.hypot(q.vel[0], q.vel[1]), t: 0 } : undefined, wild: q.wild, owner: q.owner, pos: [...q.pos], vel: [...q.vel], ttlMs: 20000, fx: runtime.fx[runtime.fx.length - 1], cd: {} })
  }
  // 對帳：輪子實體與畫面特效必須一一對應——沒有實體的輪子特效（殘留）一律刪除，特效遺失的實體重新補上
  const live = new Set(wheels.map((w) => w.fx.id))
  for (let i = runtime.fx.length - 1; i >= 0; i--) {
    const f = runtime.fx[i]
    if (f.kind === 'summon' && f.model === 'wheel' && f.ttl > 1e6 && !live.has(f.id)) removeFx(f.id)
  }
  for (const w of wheels) {
    if (!runtime.fx.includes(w.fx)) { addFx({ kind: 'summon', model: 'wheel', pos: [w.pos[0], w.pos[1], 0], color: '#a8a29e', ttl: 1e9, size: 0.62, dir: 1 }, false); w.fx = runtime.fx[runtime.fx.length - 1] }
  }
  for (const k of Object.keys(wheelCounts)) wheelCounts[k] = 0
  for (const w of wheels) if (!w.boom) wheelCounts[w.owner] = (wheelCounts[w.owner] ?? 0) + 1
  const st = getStage()
  const R = 0.62
  for (let i = wheels.length - 1; i >= 0; i--) {
    const w = wheels[i]
    const owner = fs[w.owner]
    w.ttlMs -= dtMs
    if (w.ttlMs <= 0 || !owner || !owner.alive) { removeFx(w.fx.id); wheels.splice(i, 1); continue }
    const prevY = w.pos[1]
    // 操控：丟出後按住方向可改變飛輪走向；速度會逐漸變慢，停下就消失
    const wi = latestInputs[w.owner]
    if (w.boom) {
      // 迴力鏢：飛出去逐漸減速，減到一定程度就轉身飛回主人手上（接到就消失）；不受重力、不彈跳
      const b = w.boom
      b.t += dtMs
      const spd0 = Math.hypot(w.vel[0], w.vel[1])
      if (!b.back) {
        const k = Math.exp(-1.7 * dt)
        w.vel[0] *= k; w.vel[1] *= k
        if (spd0 < 4.5 || b.t > 2600) b.back = true
      } else {
        const dx = owner.pos[0] - w.pos[0], dy = owner.pos[1] + 0.8 - w.pos[1]
        const dl = Math.hypot(dx, dy) || 1
        const sp = Math.min(Math.max(b.v0 * 0.9, 14), spd0 + 46 * dt)
        w.vel[0] = (dx / dl) * sp; w.vel[1] = (dy / dl) * sp
        if (dl < 1.1) { removeFx(w.fx.id); wheels.splice(i, 1); continue }
      }
      ;(w.fx as any).spin = 1.4
      w.pos[0] += w.vel[0] * dt; w.pos[1] += w.vel[1] * dt
      if (w.pos[1] < (st.blast?.minY ?? -14) + 2 || Math.abs(w.pos[0]) > (st.blast?.x ?? 25) || w.pos[1] > (st.blast?.maxY ?? 26)) { removeFx(w.fx.id); wheels.splice(i, 1); continue }
      w.fx.pos = [w.pos[0], w.pos[1], 0]
      w.trail = (w.trail ?? 0) - dtMs
      if (w.trail <= 0) { w.trail = 50; addFx({ kind: 'ring', pos: [w.pos[0], w.pos[1], 0], color: '#fde68a', ttl: 300, radius: 0.62, plane: 'vertical' }, false) }
      for (const id of ALL_FIGHTER_IDS) {
        const tgt = fs[id]
        if (!tgt || !tgt.alive || id === w.owner || tgt.invulnMs > 0 || isAlly(w.owner, id)) continue
        w.cd[id] = (w.cd[id] ?? 0) - dtMs
        if ((w.cd[id] ?? 0) > 0) continue
        if (Math.hypot(tgt.pos[0] - w.pos[0], tgt.pos[1] - w.pos[1]) > R + 0.85) continue
        const def = getSkill('raloud.side')
        if (!def) continue
        w.cd[id] = 600
        queueHit(owner, tgt, { def, hitSet: new Set(), kbMult: w.kb ?? 1, dmgMult: w.power ?? 1 }, [w.pos[0], w.pos[1], 0])
        addFx({ kind: 'burst', pos: [w.pos[0], w.pos[1], 0], color: '#fde68a', ttl: 260, count: 10, speed: 5, size: 0.14 })
      }
      continue
    }
    if (!w.wild && wi && Math.hypot(wi.moveX, wi.moveY) > 0.3) { w.vel[0] += wi.moveX * 26 * dt; w.vel[1] += wi.moveY * 26 * dt }
    const damp = Math.exp(-0.45 * dt)
    w.vel[0] *= damp; w.vel[1] *= damp
    const spd = Math.hypot(w.vel[0], w.vel[1])
    ;(w.fx as any).spin = Math.min(1.4, spd / 9)
    if (spd < 0.6 && w.ttlMs < 19800) { removeFx(w.fx.id); wheels.splice(i, 1); continue }
    w.vel[1] -= 5 * dt
    w.pos[0] += w.vel[0] * dt
    w.pos[1] += w.vel[1] * dt
    // 場地地面
    if (Math.abs(w.pos[0]) < st.half.x && hasGround(st, w.pos[0]) && w.pos[1] - R <= 0.5 && w.vel[1] < 0) { w.pos[1] = 0.5 + R; w.vel[1] = Math.abs(w.vel[1]) * 0.8; if (w.wild) { w.vel[0] += (Math.random() - 0.5) * 16; w.vel[1] = Math.max(w.vel[1], 5 + Math.random() * 5) } }
    // 層板（只從上方彈起）
    st.platforms.forEach((p, pi) => {
      const pp = getPlatformPos(p, runtime.stageTime)
      const px = Array.isArray(pp) ? pp[0] : (pp as { x: number }).x
      const py = Array.isArray(pp) ? pp[1] : (pp as { y: number }).y
      if (Math.abs(w.pos[0] - px) < p.w / 2 + 0.2 && prevY - R >= py - 0.1 && w.pos[1] - R <= py && w.vel[1] < 0) { w.pos[1] = py + R; w.vel[1] = Math.abs(w.vel[1]) * 0.8; if (w.wild) { w.vel[0] += (Math.random() - 0.5) * 16; w.vel[1] = Math.max(w.vel[1], 5 + Math.random() * 5) } }
      void pi
    })
    // 兩側與頂部邊界（彈回）
    // 跑出邊界（場外爆破線）就消失
    if (Math.abs(w.pos[0]) > (st.blast?.x ?? 25) || w.pos[1] > (st.blast?.maxY ?? 26)) { addFx({ kind: 'burst', pos: [Math.max(-(st.blast?.x ?? 25), Math.min(st.blast?.x ?? 25, w.pos[0])), Math.min(st.blast?.maxY ?? 26, w.pos[1]), 0], color: '#d6d3d1', ttl: 300, count: 8, speed: 4, size: 0.12 }); removeFx(w.fx.id); wheels.splice(i, 1); continue }
    if (w.pos[1] < (st.blast?.minY ?? -14) + 2) { removeFx(w.fx.id); wheels.splice(i, 1); continue } // 掉出場外就消失
    w.fx.pos = [w.pos[0], w.pos[1], 0]
    // 滾過的軌跡殘影：轉得越快殘影越明顯（輪廓圈逐漸淡出）
    w.trail = (w.trail ?? 0) - dtMs
    if (spd > 4 && w.trail <= 0) {
      w.trail = 60
      addFx({ kind: 'ring', pos: [w.pos[0], w.pos[1], 0], color: spd > 12 ? '#fde68a' : '#d6d3d1', ttl: 300, radius: 0.62, plane: 'vertical' }, false)
    }
    // 命中敵人
    for (const id of ALL_FIGHTER_IDS) {
      const tgt = fs[id]
      const atkId = w.src ?? w.owner
      if (!tgt || !tgt.alive || id === atkId || tgt.invulnMs > 0 || isAlly(atkId, id)) continue
      w.cd[id] = (w.cd[id] ?? 0) - dtMs
      if ((w.cd[id] ?? 0) > 0) continue
      if (Math.hypot(tgt.pos[0] - w.pos[0], tgt.pos[1] - w.pos[1]) > R + 0.75) continue
      const def = getSkill('raloud.s1')
      if (!def) continue
      w.cd[id] = 700
      queueHit(fs[atkId] ?? owner, tgt, { def, hitSet: new Set(), kbMult: w.kb ?? 1, dmgMult: w.power ?? 1 }, [w.pos[0], w.pos[1], 0])
      w.vel[0] *= -0.85 // 打到人後彈回
      addFx({ kind: 'burst', pos: [w.pos[0], w.pos[1], 0], color: '#d6d3d1', ttl: 260, count: 10, speed: 5, size: 0.14 })
    }
  }
  // 輪子彼此碰撞：圓形彈性碰撞（等質量交換法線方向速度），並把重疊的輪子推開
  for (let a = 0; a < wheels.length; a++) {
    for (let b = a + 1; b < wheels.length; b++) {
      const A = wheels[a], B = wheels[b]
      if (A.boom || B.boom) continue
      let nx = B.pos[0] - A.pos[0], ny = B.pos[1] - A.pos[1]
      const dist = Math.hypot(nx, ny)
      if (dist >= R * 2 || dist === 0) continue
      nx /= dist; ny /= dist
      const push = (R * 2 - dist) / 2
      A.pos[0] -= nx * push; A.pos[1] -= ny * push
      B.pos[0] += nx * push; B.pos[1] += ny * push
      const rv = (A.vel[0] - B.vel[0]) * nx + (A.vel[1] - B.vel[1]) * ny
      if (rv <= 0) continue // 已經在分開
      const j = rv * 0.95
      A.vel[0] -= j * nx; A.vel[1] -= j * ny
      B.vel[0] += j * nx; B.vel[1] += j * ny
      if (rv > 3) {
        addFx({ kind: 'burst', pos: [(A.pos[0] + B.pos[0]) / 2, (A.pos[1] + B.pos[1]) / 2, 0], color: '#e7e5e4', ttl: 200, count: 6, speed: 4, size: 0.1 })
        if (rv > 6) sfx('hit')
      }
      A.fx.pos = [A.pos[0], A.pos[1], 0]; B.fx.pos = [B.pos[0], B.pos[1], 0]
    }
  }
}

// 重力領域：輻射狀的圓形領域，範圍內的人、子彈、召喚物都受 3 倍重力
interface GravField { owner: FighterId; pos: Vec3; radius: number; ttlMs: number; pulse: number }
const gravFields: GravField[] = []
function stepGravFields(dt: number) {
  const dtMs = dt * 1000
  while (gravQueue.length) {
    const q = gravQueue.shift()!
    gravFields.push({ ...q, pos: [...q.pos], pulse: 0 })
    addFx({ kind: 'summon', model: 'gravField', pos: [q.pos[0], q.pos[1], q.pos[2] ?? 0], color: '#a855f7', ttl: q.ttlMs, size: q.radius, dir: 1 }, false)
  }
  const fs = store().fighters
  for (let i = gravFields.length - 1; i >= 0; i--) {
    const g = gravFields[i]
    g.ttlMs -= dtMs
    if (g.ttlMs <= 0) { gravFields.splice(i, 1); continue }
    g.pulse -= dtMs
    if (g.pulse <= 0) {
      g.pulse = 520
      addFx({ kind: 'ring', pos: [g.pos[0], g.pos[1], 0], color: '#a855f7', ttl: 620, radius: g.radius, plane: 'vertical' })
      addFx({ kind: 'ring', pos: [g.pos[0], g.pos[1], 0], color: '#14b8a6', ttl: 620, radius: g.radius * 0.62, plane: 'vertical' })
    }
    for (const id of ALL_FIGHTER_IDS) {
      const f = fs[id]
      if (!f || !f.alive || id === g.owner || isAlly(g.owner, id)) continue
      if (Math.hypot(f.pos[0] - g.pos[0], f.pos[1] - g.pos[1]) > g.radius) continue
      const h = heavy[id]
      if (h) h.ms = Math.max(h.ms, 3000)
      else heavy[id] = { ms: 3000, fx: 0 }
    }
    // 碰到領域的投射物／召喚物／車輪：獲得 3 秒的 3 倍重力（離開領域後也持續）
    for (const p of runtime.projectiles) if (Math.hypot(p.pos[0] - g.pos[0], p.pos[1] - g.pos[1]) <= g.radius) (p as any).heavyMs = 3000
    for (const s2 of runtime.summons) if (Math.hypot(s2.pos[0] - g.pos[0], s2.pos[1] - g.pos[1]) <= g.radius) (s2 as any).heavyMs = 3000
    for (const w of wheels) {
      if (w.owner === g.owner || isAlly(g.owner, w.owner)) continue
      if (Math.hypot(w.pos[0] - g.pos[0], w.pos[1] - g.pos[1]) <= g.radius) w.heavyMs = 3000
    }
  }
}
/** 重力 3 倍的持續效果（投射物／召喚物／車輪）：每幀處理剩餘時間並施加額外重力 */
const nishikiFish: Record<string, (typeof runtime.fx)[number][]> = {}
function stepHeavyEntities(dt: number) {
  const dtMs = dt * 1000
  // 錦：倒數＋無效化異常狀態（凍結／縫住／重力／被關住），身上繞三色金魚光
  for (const id of Object.keys(nishiki)) {
    if ((nishiki[id] ?? 0) <= 0) continue
    nishiki[id] -= dtMs
    const f = store().fighters[id as FighterId]
    if (!f || !f.alive) { nishiki[id] = 0; continue }
    f.statusKind = null; f.statusMs = 0; f.slowFactor = 1; f.caged = false
    delete pins[id as FighterId]; delete heavy[id as FighterId]
    if (Math.random() < dt * 5) addFx({ kind: 'ring', pos: [f.pos[0], f.pos[1] + 0.8, 0], color: ['#ef4444', '#facc15', '#38bdf8'][Math.floor(Math.random() * 3)], ttl: 360, radius: 1.1, plane: 'vertical' }, false)
    // 三色金魚（錦鯉：白底紅黑斑）三隻繞著本人游動
    const fish = (nishikiFish[id] ??= [])
    if (!fish.length || fish.some((x) => !runtime.fx.includes(x))) {
      for (const x of fish) removeFx(x.id)
      fish.length = 0
      for (const col of ['#dc2626', '#f8fafc', '#09090b']) {
        addFx({ kind: 'summon', model: 'koi', pos: [f.pos[0], f.pos[1], 0], color: col, ttl: 1e9, size: 0.42, dir: 1 }, false)
        fish.push(runtime.fx[runtime.fx.length - 1])
      }
    }
    const ang0 = performance.now() / 420
    fish.forEach((x, i) => {
      const a = ang0 + (i * Math.PI * 2) / 3
      x.pos = [f.pos[0] + Math.cos(a) * 1.4, f.pos[1] + 0.7 + Math.sin(a) * 0.55, 0]
      x.dir = -Math.sign(Math.sin(a)) || 1
    })
  }
  // 錦結束：收起繞身金魚
  for (const id of Object.keys(nishikiFish)) {
    if ((nishiki[id] ?? 0) > 0) continue
    for (const x of nishikiFish[id]) removeFx(x.id)
    delete nishikiFish[id]
  }
  for (const p of runtime.projectiles) {
    const h = (p as any).heavyMs as number | undefined
    if (!h || h <= 0) continue
    ;(p as any).heavyMs = h - dtMs
    p.vel[1] -= 3 * 12 * dt
  }
  for (const s2 of runtime.summons) {
    const h = (s2 as any).heavyMs as number | undefined
    if (!h || h <= 0) continue
    ;(s2 as any).heavyMs = h - dtMs
    s2.vel[1] -= 3 * 12 * dt
    s2.pos[1] -= 3 * 4 * dt
  }
  for (const w of wheels) {
    if (!w.heavyMs || w.heavyMs <= 0) continue
    w.heavyMs -= dtMs
    w.vel[1] -= 3 * 5 * dt // 輪子本身重力 5 → 3 倍
  }
}
const tortleSlow: Partial<Record<FighterId, number>> = {}
const bells: Partial<Record<FighterId, (typeof runtime.fx)[number]>> = {}
const pins: Partial<Record<FighterId, { x: number; y: number; ms: number; fx: number }>> = {}
const s1Hold: Record<string, { ms: number; used: boolean }> = {}

/** 傳送／落點保護：若目標點落在斜坡或實心方塊裡面，就把高度抬到地形頂端之上，避免卡進地板 */
function liftOutOfTerrain(x: number, y: number): number {
  const stage = getStage()
  const HALF = 0.95
  let out = y
  const sl = slopeAt(stage.slopes, x, 0.5)
  if (sl && out < sl.y + HALF) out = sl.y + HALF
  for (const so of stage.solids ?? []) {
    const top = so.y + so.h // 實心方塊的 y 是底面（World 也是這樣畫），頂面＝y + h
    if (Math.abs(x - so.x) <= so.w / 2 + 0.4 && out < top + HALF && out > so.y - HALF) out = top + HALF
  }
  return out
}

/** 防卡地形：角色身體陷進斜坡或實心方塊內（被打飛、瞬移、碰撞殘差造成）時，直接抬回地形表面之上 */
function unstick(f: FighterState) {
  if (!f.alive || (f.revivalMs ?? 0) > 0) return
  const rb = runtime.bodies[f.id]
  if (!rb) return
  const stage = getStage()
  const x = f.pos[0], y = f.pos[1]
  let top: number | null = null
  const sl = slopeAt(stage.slopes, x, 0)
  if (sl && y < sl.y + HALF - 0.6 && y > sl.y - 2.5) top = sl.y + HALF
  for (const so of stage.solids ?? []) {
    const t = so.y + so.h
    if (Math.abs(x - so.x) <= so.w / 2 - 0.05 && y < t + HALF - 0.6 && y > so.y - 0.2) top = Math.max(top ?? -Infinity, t + HALF)
  }
  if (top === null) return
  rb.setTranslation({ x, y: top, z: 0 }, true)
  const v = rb.linvel()
  rb.setLinvel({ x: v.x, y: Math.max(0, v.y), z: 0 }, true)
  f.pos = [x, top, 0]
}

function tryStartSkill(f: FighterState, slot: SkillSlot, inp: InputFrame): boolean {
  if (slot === 'smash' && !f.grounded) return false // 重擊只能在站在地上時使用
  const lo = CHARACTERS[f.character].loadout
  // 方向 + 招式鍵：上 / 下變化招（沒有定義就用原本的招）
  // 上 / 下優先，其次左右（左右共用同一招，稱為 side）
  const dir = inp.moveY > 0.6 ? 'up' : inp.moveY < -0.6 ? 'down' : Math.abs(inp.moveX) > 0.6 ? 'side' : null
  const dirKey = dir ? `${slot}:${dir}` : null
  let def = (dirKey ? getSkill(lo[dirKey]) : undefined) ?? getSkill(lo[slot])
  if (!def) return false
  // 漣伯理的妖刀：拿著淵天＝千礦的招式、飛宗＝座村的招式、刳雲＝嚴一的招式（特招與技能2整組換成那位角色的）
  let weaponKit = false
  let kitOwner: string = f.character // 招式實際屬於誰（伯理拿妖刀時＝那把刀的原持有者，下＋特招的空中／地面變化也要照那位的）
  if (f.character === 'hakuri' && (slot === 'skill1' || slot === 'skill2')) {
    const wn = zouLast[f.id]?.name
    const src = wn === '淵天' ? 'chihiro' : wn === '飛宗' ? 'samura' : wn === '刳雲' ? 'sojo' : null
    if (src) {
      const slo = CHARACTERS[src].loadout
      const alt = getSkill((dirKey ? slo[dirKey] : undefined) ?? slo[slot])
      if (alt) { def = alt; weaponKit = true; kitOwner = src }
    }
  }
  // 伯理拿著勾罪／酌搖：下＋特招用專屬招式（勾罪「蜈・蛛・蜻」、酌搖「宴・遊」）
  if (f.character === 'hakuri' && slot === 'skill1' && dir === 'down') {
    const wn2 = zouLast[f.id]?.name
    const own = wn2 === '勾罪' || wn2 === '酌搖' ? getSkill(`hakuri.down.${wn2}`) : undefined
    if (own) def = own
  }
  // 勾罪／酌搖：特招、左右＋特招、長按特招（技能 2）也用那把刀自己的能力（上＋特招保留伯理的回場技）
  if (f.character === 'hakuri' && (slot === 'skill2' || (slot === 'skill1' && dir !== 'down' && dir !== 'up'))) {
    const wn3 = zouLast[f.id]?.name
    if (wn3 === '勾罪' || wn3 === '酌搖') {
      const own3 = getSkill(slot === 'skill2' ? `hakuri.s2.${wn3}` : dir === 'side' ? `hakuri.side.${wn3}` : `hakuri.s1.${wn3}`)
      if (own3) def = own3
    }
  }
  // 下+特招：空中 = 下落攻擊（高度越高越痛）；地面 = 另一招。原本就是下砸類的招式，地面上改用「地面版」，非下砸類的招式空中改用通用下落攻擊
  const isDownSpecial = slot === 'skill1' && dir === 'down'
  if (isDownSpecial && f.character !== 'desscaras' && f.character !== 'chess' && f.character !== 'xiangqi' && f.character !== 'mahjong' && f.character !== 'chisato' && f.character !== 'takina' && !COUNTER_CHARS.includes(f.character) && def.id !== 'samura.down' && !def.id.startsWith('hakuri.down.')) { // 座村的下特招是黑羽換位，空中也要能用（不能被換成下落攻擊）
    const diveType = isDiveSkill(def)
    if (f.grounded && diveType) def = getSkill(`${kitOwner}.gdown`) ?? def
    else if (!f.grounded && !diveType) def = getSkill(`${kitOwner}.dive`) ?? def
  }
  if (f.character === 'firefly' && (getMechanic(f.id)?.activeMs ?? 0) > 0) def = getSkill(def.id.replace(/^firefly\./, 'sam.')) ?? def // 薩姆形態：換成薩姆招式
  if ((f.character === 'chess' || f.character === 'xiangqi' || f.character === 'mahjong') && (slot === 'skill1' || slot === 'skill2') && (chessForm[f.id] ?? 0) > 0) { // 棋子型態：換成該棋子的招式
    const alt = getSkill(`${def.id}.${chessForm[f.id]}`)
    if (alt) { def = alt; weaponKit = true }
  }
  if (f.character === 'acheron' && slot !== 'ult' && !def.requiresUlt && (getMechanic(f.id)?.gauge ?? 0) >= 99) { // 殘夢 9/9：任何攻擊都變成強化的「殘夢盡染」一擊，用完殘夢歸零
    const s2 = getSkill('acheron.s2')
    if (s2) { def = s2; f.cooldowns[s2.id] = 0 }
  }
  const isUpSpecial = slot === 'skill1' && dir === 'up' && (weaponKit || def === getSkill(lo['skill1:up']))
  const airMax = AIR_UP_USES[def.id] ?? 1
  if (isUpSpecial && !f.grounded && f.upSpecialUsed >= airMax) return false // 滯空時有次數上限（預設 1）
  const chainedAir = isUpSpecial && !f.grounded && f.upSpecialUsed > 0 // 多段回場招：第二次起不受冷卻限制
  if (!chainedAir && (f.cooldowns[def.id] ?? 0) > 0) return false
  if (def.requiresUlt && !f.ultReady) return false
  if (def.id === 'raloud.up' && (wheelCounts[f.id] ?? 0) >= MAX_WHEELS) { sfx('block'); return false } // 輪子到上限：踩不了
  if (!ammoAllows(f.id, f.character, def.id)) { sfx('block'); return false } // NIKKE：填彈中／彈匣空了不能開火
  if (!magicCanUse(f.id, def.id)) { sfx('block'); return false } // 魔法 HP 不夠，叫不出來
  magicSpend(f.id, def.id)
  if (isUpSpecial && !f.grounded) f.upSpecialUsed++
  f.diveStartY = isDownSpecial && !f.grounded ? f.pos[1] : null
  startSkill(f, def, slot, inp)
  return true
}

function startSkill(f: FighterState, def: SkillDef, slot: SkillSlot, inp: InputFrame) {
  delete flashArmed[f.id]
  aiNoteUse(def.id)
  ammoConsume(f.id, f.character, def.id)
  // 能量條機制已移除，改為純冷卻制
  if (def.requiresUlt) {
    f.ultReady = false
    f.invulnMs = Math.max(f.invulnMs, def.startupMs + def.activeMs + def.recoveryMs + 300)
    sfx('ultStart')
    const ch = CHARACTERS[f.character]
    runtime.hitstopMs = Math.max(runtime.hitstopMs, 420)
    const cutin = { charId: f.character, name: ch.name, skillName: def.name, color: ch.color }
    store().triggerUltCutin(cutin)
    broadcastNetEvent({ kind: 'ultCutin', data: cutin })
    addFx({ kind: 'ring', pos: [...f.pos], color: ch.color, ttl: 480, radius: 3.2, plane: 'vertical' })
  }
  else if (def.projectile) sfx('shoot')
  else sfx(BLADE_USERS.has(f.character) ? 'slash' : 'swing', Math.min(1, def.damage / 25))
  if (def.cooldownMs) {
    const cdFactor = getMechanic(f.id) ? 1 : 0.85
    f.cooldowns[def.id] = def.cooldownMs * COOLDOWN_SCALE * cdFactor
  }
  // 面向：有移動輸入就朝輸入方向，否則自動朝向最近的對手（輔助瞄準）
  if (Math.abs(inp.moveX) > 0.3) f.facing = [Math.sign(inp.moveX), 0]
  else {
    const e = nearestEnemyOf(f.id)
    if (e && Math.abs(e.pos[0] - f.pos[0]) < 6) f.facing = [e.pos[0] >= f.pos[0] ? 1 : -1, 0]
  }
  let activeDef = def
  if (!f.grounded && slot === 'attack') {
    if (inp.moveY < -0.5) {
      activeDef = {
        ...def,
        name: '空中下擊・隕石扣殺',
        startupMs: 110,
        activeMs: 140,
        recoveryMs: 210,
        damage: Math.max(def.damage, 10),
        hitbox: { offset: [0, -0.75, 0], radius: 1.45 },
        knockback: { dir: [0, -1, 0.15], base: 10, scaling: 12 },
        hooks: {
          ...def.hooks,
          onActive(c) {
            def.hooks?.onActive?.(c)
            c.fx({ kind: 'slash', pos: [c.caster.pos[0], c.caster.pos[1] - 0.6, 0], dir: -Math.PI / 2, color: '#f97316', ttl: 240, radius: 1.5 })
            c.fx({ kind: 'ring', pos: [c.caster.pos[0], c.caster.pos[1] - 0.7, 0], color: '#fbbf24', ttl: 260, radius: 1.4, plane: 'horizontal' })
          },
        },
      }
    } else if (Math.abs(inp.moveX) < 0.35 && Math.abs(inp.moveY) < 0.35) {
      activeDef = {
        ...def,
        name: '空中旋轉迴踢',
        startupMs: 70,
        activeMs: 190,
        recoveryMs: 160,
        damage: Math.max(def.damage, 8),
        hitbox: { offset: [0, 0.1, 0], radius: 1.55 },
        knockback: { dir: [0, 0.45, 0.85], base: 7, scaling: 8, radial: true },
        hooks: {
          ...def.hooks,
          onActive(c) {
            def.hooks?.onActive?.(c)
            c.fx({ kind: 'ring', pos: [c.caster.pos[0], c.caster.pos[1] + 0.1, 0], color: '#38bdf8', ttl: 220, radius: 1.55, plane: 'vertical' })
          },
        },
      }
    }
  }
  const mechState = getMechanic(f.id)
  const isSpecial = slot === 'skill1' || slot === 'skill2'
  const isAwakened = mechState?.kind === 'awaken' && mechState.activeMs > 0
  const isLimitBurst = mechState?.kind === 'limit' && mechState.gauge >= 100 && isSpecial && f.character !== 'hakuri'
  const isKoBurst = mechState?.kind === 'ko' && mechState.gauge >= 100 && (isSpecial || slot === 'attack' || slot === 'smash')
  const isManaBurst = mechState?.kind === 'mana' && mechState.gauge >= 75 && isSpecial
  const isAuraSurge = mechState?.kind === 'aura' && mechState.gauge >= 60

  if (mechState && (isAwakened || isLimitBurst || isKoBurst || isManaBurst || isAuraSurge)) {
    const baseHooks = activeDef.hooks
    const auraColor = mechState.color
    const isSamura = f.character === 'samura'
    const tag = isSamura && isAwakened
      ? '【雀・覺醒】'
      : isAwakened
        ? '【覺醒】'
        : isLimitBurst
          ? '【極限突破】'
          : isKoBurst
            ? '【K.O.必殺】'
            : isManaBurst
              ? '【魔力超載】'
              : '【波導爆發】'
    const rScale = isLimitBurst || isKoBurst ? 1.42 : isAwakened ? 1.35 : 1.28
    activeDef = {
      ...activeDef,
      name: `${tag}${activeDef.name}`,
      hitbox: activeDef.hitbox ? { ...activeDef.hitbox, radius: activeDef.hitbox.radius * rScale } : activeDef.hitbox,
      hooks: {
        ...baseHooks,
        onActive(c) {
          baseHooks?.onActive?.(c)
          c.fx({ kind: 'ring', pos: [...c.caster.pos], color: auraColor, ttl: 300, radius: 2.1, plane: 'vertical' })
          c.fx({ kind: 'pillar', pos: [...c.caster.pos], color: auraColor, ttl: 260, radius: 1.05 })
          c.fx({ kind: 'afterimage', pos: [...c.caster.pos], yaw: c.caster.facing[0] >= 0 ? Math.PI / 2 : -Math.PI / 2, color: auraColor, ttl: 240 })
          c.fx({ kind: 'burst', pos: [...c.caster.pos], color: isSamura ? '#ef4444' : auraColor, ttl: 260, count: 14, speed: 6.5, size: 0.16 })
          if (isSpecial) {
            if (isSamura && isAwakened) {
              c.caster.damage = Math.max(0, c.caster.damage - 3)
              c.fx({ kind: 'ring', pos: [...c.caster.pos], color: '#fbbf24', ttl: 320, radius: 2.3, plane: 'horizontal' })
              c.spawnProjectile({ pos: [c.caster.pos[0] + c.forward[0] * 0.8, c.caster.pos[1] + 0.25, 0], vel: [c.forward[0] * 24, 1.5, 0], radius: 0.52, ttlMs: 900, pierce: true, color: '#f59e0b' })
              c.spawnProjectile({ pos: [c.caster.pos[0] + c.forward[0] * 0.8, c.caster.pos[1] - 0.15, 0], vel: [c.forward[0] * 24, -1.5, 0], radius: 0.52, ttlMs: 900, pierce: true, color: '#ef4444' })
            } else if (isLimitBurst || isKoBurst) {
              c.spawnProjectile({ pos: [c.caster.pos[0] + c.forward[0] * 0.8, c.caster.pos[1] + 0.15, 0], vel: [c.forward[0] * 26, 0, 0], radius: 0.6, ttlMs: 900, pierce: true, color: auraColor })
              c.shake(0.5)
            } else {
              c.spawnProjectile({ pos: [c.caster.pos[0] + c.forward[0] * 0.8, c.caster.pos[1] + 0.1, 0], vel: [c.forward[0] * 22, 0, 0], radius: 0.48, ttlMs: 850, pierce: true, color: auraColor })
            }
          }
        },
      },
    }
  }
  if (!mechState && activeDef.hitbox) {
    activeDef = { ...activeDef, hitbox: { ...activeDef.hitbox, radius: activeDef.hitbox.radius * 1.12 } }
  }
  const isGroupChar = GROUP_FIGHTER_IDS.has(f.character)
  const isDuelChar = DUEL_FIGHTER_IDS.has(f.character)
  if (isGroupChar && activeDef.hitbox) {
    activeDef = { ...activeDef, hitbox: { ...activeDef.hitbox, radius: activeDef.hitbox.radius * 1.22 } }
  }
  if (isDuelChar && getActiveFighterIds().length === 2) {
    activeDef = { ...activeDef, startupMs: Math.max(40, Math.round(activeDef.startupMs * 0.88)) }
  }
  const mech = consumeSkillMechanic(f, slot)
  const steveSword = f.character === 'steve' ? getSteveSwordMult(f.id) : null
  const duelMult = isDuelChar && getActiveFighterIds().length === 2 ? 1.16 : 1
  const slotDmgBoost = (slot === 'attack' ? 1.12 : 1.25) * (steveSword?.dmgMult ?? 1) * duelMult
  const slotKbBoost = (slot === 'attack' ? 1.1 : 1.18) * (steveSword?.kbMult ?? 1)
  f.skill = {
    def: activeDef, slot, phase: 'startup', phaseMs: 0, hitSet: new Set(),
    kbMult: mech.kbMult * slotKbBoost, dmgMult: mech.dmgMult * slotDmgBoost,
    chargeMs: 0, chargeRatio: 0, released: !activeDef.charge, ended: false, scratch: {},
  }
  f.comboBufferMs = 0
  setFsm(f, 'ATTACK_STARTUP')
  activeDef.hooks?.onStart?.(makeCtx(f, f.skill, 0))
}

function guardUltBounds(f: FighterState, rb: NonNullable<typeof runtime.bodies['p1']>, onEnd = false) {
  const stage = getStage()
  const blast = stage.blast ?? BLAST
  const p = rb.translation()
  const v = rb.linvel()
  let nx = p.x
  let ny = p.y
  let vx = v.x
  let vy = v.y
  let changed = false

  if (Math.abs(nx) > blast.x - 1.5) {
    nx = clamp(nx, -(blast.x - 1.5), blast.x - 1.5)
    vx = -Math.sign(p.x) * Math.min(Math.abs(vx), 4)
    changed = true
  }
  if (ny < blast.minY + 2.5) {
    ny = blast.minY + 2.5
    vy = Math.max(vy, 2)
    changed = true
  }
  if (!onEnd && vy < -1.5) {
    vy = -1.5
    changed = true
  }
  if (changed) {
    rb.setTranslation({ x: nx, y: ny, z: 0 }, true)
    rb.setLinvel({ x: vx, y: vy, z: 0 }, true)
    f.pos = [nx, ny, 0]
  }
}

function endSkill(f: FighterState) {
  const sk = f.skill
  if (!sk) return
  const rb = runtime.bodies[f.id]
  if (rb) {
    sk.def.hooks?.onEnd?.(makeCtx(f, sk, 0))
    rb.setGravityScale(1, true)
    if (sk.def.requiresUlt) guardUltBounds(f, rb, true)
  }
  f.skill = null
  setFsm(f, f.grounded ? 'IDLE' : 'JUMP')
}

function enterActive(f: FighterState, sk: ActiveSkill, dt: number) {
  sk.phase = 'active'; sk.phaseMs = 0
  setFsm(f, 'ATTACK_ACTIVE')
  sk.hitSet.clear()
  const ch = sk.def.charge
  if (ch) {
    // 擊退倍率採非線性曲線：輕微蓄力幾乎不加擊退，需接近蓄滿才有大幅提升
    sk.kbMult = lerp(ch.knockbackMult[0], ch.knockbackMult[1], Math.pow(sk.chargeRatio, 2.2))
    sk.dmgMult = lerp(ch.damageMult[0], ch.damageMult[1], sk.chargeRatio)
  }
  const ctx = makeCtx(f, sk, dt)
  sk.def.hooks?.onActive?.(ctx)
  const p = sk.def.projectile
  if (p) {
    const w = facingWorld(f, p.offset)
    addProjectile({
      owner: f.id, pos: [f.pos[0] + w[0], f.pos[1] + w[1], 0], vel: aimVel(f, sk, [f.facing[0] * p.speed, 0, 0], ctx.aimX ?? 0, ctx.aimY ?? 0),
      radius: p.radius, ttlMs: p.lifetimeMs, pierce: p.pierce, color: p.color, gravity: p.gravity, explodeRadius: p.explodeRadius, homing: sk.def.homing,
      source: { def: sk.def, hitSet: new Set(), kbMult: sk.kbMult, dmgMult: sk.dmgMult },
    })
  }
}

function runHitbox(f: FighterState, sk: HitSource, hb: HitboxDef) {
  const fScale = CHARACTERS[f.character]?.scale ?? 1
  const rangeBuff = ((nishiki[f.id] ?? 0) > 0 ? 1.28 : 1) * ((riding[f.id] ?? 0) > 0 ? 1.2 : 1) * ((spirit[f.id] ?? 0) > 0 ? 1.25 : 1) // 錦：攻擊範圍變大；瑠璃鬼火：範圍變大
  const scaledR = Math.round(hb.radius * clamp(fScale, 0.85, 1.35) * rangeBuff * 20) / 20
  const samples = hb.length ? Math.max(1, Math.ceil(hb.length / (scaledR * 1.2))) : 1
  for (let i = 0; i < samples; i++) {
    const local: Vec3 = [hb.offset[0] * fScale, hb.offset[1] * fScale, hb.offset[2] * fScale + (hb.length ? (hb.length * i) / Math.max(1, samples - 1) : 0)]
    const w = facingWorld(f, local)
    const center: Vec3 = [f.pos[0] + w[0], f.pos[1] + w[1], 0]
    for (const id of queryBall(center, scaledR)) {
      if (id === f.id || sk.hitSet.has(id)) continue
      const t = store().fighters[id]
      if (!t.alive) continue
      queueHit(f, t, sk, center)
    }
    hitBallIfOverlap(f, sk, center, scaledR)
    hitSummonsIfOverlap(f, sk, center, scaledR)
    hitWheelsIfOverlap(f, sk, center, scaledR)
  }
}

// ---------------------------------------------------------------- 同幀判定結算（避免 P1/P2 先後順序造成的不公平）
interface PendingHit { att: FighterState; tgt: FighterState; src: HitSource; center: Vec3 }
let pending: PendingHit[] = []
function queueHit(att: FighterState, tgt: FighterState, src: HitSource, center: Vec3) {
  if (isAlly(att.id, tgt.id)) return
  src.hitSet.add(tgt.id)
  pending.push({ att, tgt, src, center })
}
const CLASH_PRIORITY = 9 // 傷害差 >= 9% 時，強者壓過弱者（和大亂鬥相同概念）
function resolveHits() {
  const list = pending
  pending = []
  for (const h of list) {
    const rev = list.find((o) => o !== h && o.att === h.tgt && o.tgt === h.att)
    if (rev) {
      const mine = h.src.def.damage * h.src.dmgMult
      const theirs = rev.src.def.damage * rev.src.dmgMult
      if (theirs - mine >= CLASH_PRIORITY) continue // 我方判定被壓過
      // 其餘情況：雙方同時命中（互相抵銷/對撞）
    }
    applyHit(h.att, h.tgt, h.src, h.center, 'hit')
  }
}

// ---------------------------------------------------------------- 大招球（Smash Ball，參照《大亂鬥 特別版》機制）
let ballTimer = 0
let ballCooldown = 0
let startBallDone = false
function hitBallIfOverlap(att: FighterState, src: HitSource, center: Vec3, r: number): boolean {
  const b = runtime.ball
  if (!b || src.hitSet.has('ball')) return false
  if (Math.hypot(center[0] - b.pos[0], center[1] - b.pos[1]) > r + b.radius) return false
  src.hitSet.add('ball')
  const dmg = Math.max(2, src.def.damage * src.dmgMult * (CHARACTERS[att.character]?.damageMult ?? 1))
  b.hp -= dmg
  b.flashMs = 150
  sfx('ballHit')
  const dx = Math.sign(b.pos[0] - center[0]) || att.facing[0]
  b.vel = [dx * 5.5, 2.5, 0]
  addFx({ kind: 'burst', pos: [...b.pos], color: '#ffe066', ttl: 400, count: 16, speed: 6, size: 0.2 })
  rumble(att.id, 0.4, 90)
  if (b.hp <= 0) {
    addFx({ kind: 'ring', pos: [...b.pos], color: '#ffffff', ttl: 700, radius: 4 })
    addFx({ kind: 'burst', pos: [...b.pos], color: '#ffd24d', ttl: 900, count: 70, speed: 11, size: 0.28 })
    runtime.shake = Math.max(runtime.shake, 0.8)
    att.ultReady = true
    sfx('ballBreak'); setTimeout(() => sfx('ultReady'), 450)
    rumble(att.id, 1, 350)
    runtime.ball = null
    ballCooldown = 80
    ballTimer = 6 + Math.random() * 4
  }
  return true
}
function hitSummonsIfOverlap(att: FighterState, src: HitSource, center: Vec3, r: number): boolean {
  let hitAny = false
  for (const s of runtime.summons) {
    if (isAlly(att.id, s.owner) || src.hitSet.has(`sum_${s.id}`)) continue
    if (Math.hypot(center[0] - s.pos[0], center[1] - s.pos[1]) > r + s.radius) continue
    src.hitSet.add(`sum_${s.id}`)
    hitAny = true
    const dmg = Math.max(1, src.def.damage * src.dmgMult * (CHARACTERS[att.character]?.damageMult ?? 1))
    s.selfDamage = Math.min(MAX_DAMAGE, s.selfDamage + dmg)
    const kb = (src.def.knockback.base + src.def.knockback.scaling * (s.selfDamage / 100)) * src.kbMult
    const dirX = Math.sign(s.pos[0] - att.pos[0]) || att.facing[0]
    s.vel = [dirX * Math.max(4, kb * 0.9), Math.max(3.5, kb * 0.55), 0]
    s.hitstunMs = Math.min(950, 200 + kb * 18)
    s.flashMs = 160
    addFx({ kind: 'burst', pos: [...s.pos], color: '#ffffff', ttl: 240, count: 10, speed: 5, size: 0.16 })
    sfx('hit')
  }
  return hitAny
}
function updateBall(dt: number) {
  if (store().ballMode === 'off') { if (runtime.ball) runtime.ball = null; return } // 大招球設定為「關」：完全不出現
  const b = runtime.ball
  const stage = getStage()
  if (!b) {
    // 0. 設定「開局就出現大招球」：開戰後立刻在場中央上空放一顆（只放一次）
    if (store().ballMode === 'start' && !startBallDone) {
      startBallDone = true
      addFx({ kind: 'ring', pos: [0, 6.5, 0], color: '#ffe066', ttl: 700, radius: 3 })
      sfx('ballSpawn')
      runtime.ball = { pos: [0, 6.5, 0], vel: [(Math.random() < 0.5 ? -1 : 1) * 3, 0, 0], hp: 40, maxHp: 40, radius: 0.6, ttlMs: 20000, turnMs: 1400, flashMs: 0 }
      ballCooldown = 80
      return
    }
    // 1. 開局前 15 秒（900 幀）絕對不會出現大招球
    if (runtime.stageTime < 15) return
    // 2. 場上出現過大招球後進入 80 秒冷卻鎖定期；若已有玩家持有大招資格也不重複生成
    if (ballCooldown > 0) { ballCooldown = Math.max(0, ballCooldown - dt); return }
    const ids = getActiveFighterIds()
    const fs = store().fighters
    if (ids.some((id) => fs[id]?.ultReady)) return
    ballTimer -= dt
    if (ballTimer <= 0) {
      // 3. 抽籤間隔（5.0～8.3 秒）
      ballTimer = 5 + Math.random() * 3.3
      // 4. 開局漸進機率：15s 後從 0% 於 111 秒內線性升至基礎上限 10%
      const ramp = Math.min(1, Math.max(0, (runtime.stageTime - 15) / 111))
      // 5. 戰況差距補償：命數落後 3 條以上時倍率最高達 2.55 倍
      const aliveStocks = ids.map((id) => fs[id]?.stocks ?? 0).filter((s) => s > 0)
      const stockGap = aliveStocks.length >= 2 ? Math.max(...aliveStocks) - Math.min(...aliveStocks) : 0
      const underdogMult = 1 + Math.min(3, stockGap) * (1.55 / 3)
      const chance = Math.min(0.45, 0.1 * ramp * underdogMult)
      if (Math.random() >= chance) return
      const side = Math.random() < 0.5 ? -1 : 1
      const spawnX = side * (Math.min(stage.half.x, 18.5) + 8)
      addFx({ kind: 'ring', pos: [spawnX, 6.5, 0], color: '#ffe066', ttl: 700, radius: 3 })
      sfx('ballSpawn')
      runtime.ball = { pos: [spawnX, 6.5, 0], vel: [-side * 5.2, 0, 0], hp: 40, maxHp: 40, radius: 0.6, ttlMs: 20000, turnMs: 1400, flashMs: 0 }
      ballCooldown = 80
    }
    return
  }
  const ms = dt * 1000
  b.ttlMs -= ms; b.flashMs = Math.max(0, b.flashMs - ms); b.turnMs -= ms
  if (b.ttlMs > 0) {
    const maxBallX = Math.min(stage.half.x, 18.5) + 2
    const inside = Math.abs(b.pos[0]) <= maxBallX
    if (b.turnMs <= 0 && inside) {
      b.turnMs = 1500 + Math.random() * 1500
      const a = Math.random() * Math.PI * 2
      b.vel = [Math.cos(a) * 4.2, Math.sin(a) * 2.6, 0]
    } else if (!inside) {
      b.vel[0] = -Math.sign(b.pos[0]) * 5.2
    }
    b.pos = [b.pos[0] + b.vel[0] * dt, b.pos[1] + b.vel[1] * dt, 0]
    if (inside && Math.abs(b.pos[0]) > maxBallX) { b.pos[0] = Math.sign(b.pos[0]) * maxBallX; b.vel[0] *= -1 }
    if (b.pos[1] < 2.5 || b.pos[1] > 9) { b.pos[1] = clamp(b.pos[1], 2.5, 9); b.vel[1] *= -1 }
  } else {
    // 太久沒人打破時不再折返，而是斜上方緩緩飄出畫面外
    const exitDir = b.pos[0] >= 0 ? 1 : -1
    b.vel = [exitDir * 9.5, 5.5, 0]
    b.pos = [b.pos[0] + b.vel[0] * dt, b.pos[1] + b.vel[1] * dt, 0]
    const blast = stage.blast ?? BLAST
    if (Math.abs(b.pos[0]) > blast.x + 2 || b.pos[1] > blast.maxY + 2) {
      runtime.ball = null
      ballCooldown = 80
      ballTimer = 6 + Math.random() * 4
    }
  }
}

/** 角色互相重疊時輕微推開（角色之間沒有剛體碰撞，支援最多 8 人兩兩分離） */
function separateFighters(dt: number) {
  const fs = store().fighters
  const ids = getActiveFighterIds()
  const free = (f: FighterState) => f.alive && f.fsm !== 'HITSTUN' && f.fsm !== 'ATTACK_ACTIVE'
  for (let i = 0; i < ids.length; i++) {
    const a = fs[ids[i]], ra = runtime.bodies[ids[i]]
    if (!a || !ra || !free(a)) continue
    for (let j = i + 1; j < ids.length; j++) {
      const b = fs[ids[j]], rb = runtime.bodies[ids[j]]
      if (!b || !rb || !free(b)) continue
      const ta = ra.translation(), tb = rb.translation()
      const dx = tb.x - ta.x
      if (Math.abs(tb.y - ta.y) >= 0.95 || Math.abs(dx) >= 0.95) continue
      const push = ((0.95 - Math.abs(dx)) / 2) * Math.min(1, dt * 12)
      const dir = dx === 0 ? 1 : Math.sign(dx)
      ra.setTranslation({ x: ta.x - dir * push, y: ta.y, z: 0 }, true)
      rb.setTranslation({ x: tb.x + dir * push, y: tb.y, z: 0 }, true)
    }
  }
}

function armFlash(f: FighterState) {
  flashArmed[f.id] = true
  addFx({ kind: 'burst', pos: [f.pos[0], f.pos[1] + 0.3, 0], color: '#ef4444', ttl: 260, count: 10, speed: 6, size: 0.1 })
  addFx({ kind: 'ring', pos: [f.pos[0], f.pos[1], 0], color: '#111827', ttl: 240, radius: 1.3, plane: 'vertical' })
}

function updateSkill(f: FighterState, dt: number, inp: InputFrame) {
  const sk = f.skill!
  if (sk.def.requiresUlt && sk.phase !== 'recovery') {
    f.invulnMs = Math.max(f.invulnMs, 120)
  }
  const dtMs = dt * 1000
  const rb = runtime.bodies[f.id]!
  // 施放中水平速度快速衰減（hook 可在 onTick 覆寫）
  const v = rb.linvel()
  const k = Math.pow(0.8, dt * 60)
  rb.setLinvel({ x: v.x * k, y: v.y, z: 0 }, true)
  if (sk.def.requiresUlt) guardUltBounds(f, rb, false)

  // 連段輸入緩衝（連按或長按普攻皆可順暢接續下一段）
  const atkHoldReady = inp.held.attack && (!sk.def.charge || sk.released)
  if (sk.def.chain && (inp.pressed.attack || atkHoldReady) && sk.phase !== 'recovery') f.comboBufferMs = 280

  // 同按升級：先按普攻/特招，約 0.1 秒內補按另一個 → 改成蓄力重擊（僅限地面，退還原招式的消耗）
  if (f.grounded && sk.phase === 'startup' && sk.phaseMs < 110 && (sk.slot === 'attack' || sk.slot === 'skill1')) {
    const other = sk.slot === 'attack' ? inp.pressed.skill1 : inp.pressed.attack
    if (other && getSkill(CHARACTERS[f.character].loadout.smash)) {
      if (sk.def.cooldownMs) f.cooldowns[sk.def.id] = 0
      f.energy = Math.min(ENERGY_MAX, f.energy + sk.def.energyCost)
      endSkill(f)
      tryStartSkill(f, 'smash', inp)
      return
    }
  }

  if (sk.phase === 'startup') {
    if (sk.def.charge && !sk.released) {
      // 重擊（普攻+特招同按）只要任一鍵還按著就持續保持蓄力狀態，直到放開才打下去
      const held = sk.slot === 'smash' ? inp.held.attack || inp.held.skill1 : sk.slot === 'skill2' ? inp.held.skill2 || inp.held.skill1 : inp.held[sk.slot]
      if (held) {
        if (!f.grounded && Math.abs(inp.moveX) > 0.35) f.facing = [Math.sign(inp.moveX), 0] // 空中蓄力時可以改變左右面向
        if (sk.chargeMs < sk.def.charge.maxMs) {
          sk.chargeMs = Math.min(sk.def.charge.maxMs, sk.chargeMs + dtMs)
          sfx('charge', sk.chargeRatio)
        }
        sk.chargeRatio = clamp(sk.chargeMs / sk.def.charge.maxMs, 0, 1)
        sk.phaseMs = 0 // 蓄力中（含蓄滿未放開）：前搖計時暫停
      } else {
        sk.chargeRatio = clamp(sk.chargeMs / sk.def.charge.maxMs, 0, 1)
        sk.released = true
      }
    }
    sk.phaseMs += dtMs
    sk.def.hooks?.onTick?.(makeCtx(f, sk, dt))
    if (sk.released && sk.phaseMs >= sk.def.startupMs) enterActive(f, sk, dt)
  } else if (sk.phase === 'active') {
    sk.phaseMs += dtMs
    const ctx = makeCtx(f, sk, dt)
    sk.def.hooks?.onTick?.(ctx)
    if (sk.def.hitbox && !sk.def.hitbox.manual) runHitbox(f, sk, sk.def.hitbox)
    if (sk.ended || sk.phaseMs >= sk.def.activeMs) {
      if (sk.slot === 'attack') {
        if (sk.hitSet.size > 0) delete f.cooldowns[sk.def.id]
        else f.cooldowns[sk.def.id] = Math.max(f.cooldowns[sk.def.id] ?? 0, 420)
      }
      sk.phase = 'recovery'; sk.phaseMs = 0
      setFsm(f, 'ATTACK_RECOVERY')
    }
  } else {
    sk.phaseMs += dtMs
    sk.def.hooks?.onTick?.(makeCtx(f, sk, dt))
    const hitLanded = sk.hitSet.size > 0
    const next = getSkill(sk.def.chain)
    if (next && hitLanded && (inp.pressed.attack || f.comboBufferMs > 0 || atkHoldReady)) {
      const timed = sk.phaseMs <= FLASH_WINDOW_MS && BLACK_FLASH_CHARS.has(f.character)
      endSkill(f)
      startSkill(f, next, 'attack', inp)
      if (timed) armFlash(f)
      return
    }
    // 普攻接招延伸：只有打到敵人時才能無冷卻立即再打普攻／銜接方向攻擊；沒打到則需走完收招並進入冷卻
    if (sk.slot === 'attack' && hitLanded) {
      const hasDir = Math.abs(inp.moveX) > 0.6 || Math.abs(inp.moveY) > 0.6
      if ((hasDir && inp.pressed.attack) || inp.pressed.attack || (atkHoldReady && sk.phaseMs >= sk.def.recoveryMs * 0.45)) {
        const timed = inp.pressed.attack && sk.phaseMs <= FLASH_WINDOW_MS && BLACK_FLASH_CHARS.has(f.character)
        endSkill(f)
        const ok = tryStartSkill(f, 'attack', inp)
        if (timed && ok) armFlash(f)
        return
      }
      if (inp.pressed.jump && f.jumpsLeft > 0) {
        endSkill(f)
        f.jumpsLeft--
        f.jumpBufferMs = 0
        sfx('jump', 0)
        rb.setLinvel({ x: v.x, y: JUMP_VEL * 0.85, z: 0 }, true)
        setFsm(f, 'JUMP')
        return
      }
    }
    if (sk.phaseMs >= sk.def.recoveryMs) endSkill(f)
  }
}

// ---------------------------------------------------------------- combat
/** 抓取狀態表：抓取者 ID → { 被抓目標 ID, 剩餘抓持時間 ms, 防誤觸寬限 graceMs } */
const grabHold: Partial<Record<FighterId, { target: FighterId; ms: number; graceMs: number }>> = {}

function executeThrow(att: FighterState, tgt: FighterState, dirX: number, dirY: number) {
  const trb = runtime.bodies[tgt.id]
  if (!trb) return
  const throwDmg = 7.5
  tgt.damage = Math.min(MAX_DAMAGE, tgt.damage + throwDmg)
  tgt.lastHitBy = att.id
  att.stats.damageDealt += throwDmg
  tgt.stats.damageTaken += throwDmg
  let tx = att.facing[0], ty = 0.5, base = 15, scaling = 14
  if (dirY > 0.45) { tx = 0; ty = 1; base = 14; scaling = 13.5 } // 上投
  else if (dirY < -0.45) { tx = att.facing[0] * 0.35; ty = 0.92; base = 12.5; scaling = 12 } // 下投（地面彈起）
  else if (dirX * att.facing[0] < -0.45) { tx = -att.facing[0]; ty = 0.55; base = 16.5; scaling = 15.5; att.facing = [-att.facing[0] as 1 | -1, 0] } // 後投（轉身甩出）
  const len = Math.hypot(tx, ty) || 1
  const p = tgt.damage
  const weightFactor = 1 / (CHARACTERS[tgt.character]?.weightMult ?? 1)
  const spd = (base + ((p / 10 + (p * throwDmg) / 20) * 0.095) * (scaling / 10)) * weightFactor
  if (tgt.skill) endSkill(tgt)
  trb.setGravityScale(1, true)
  trb.setLinvel({ x: (tx / len) * spd, y: (ty / len) * spd, z: 0 }, true)
  tgt.hitstunMs = clamp(180 + spd * 22, 240, 1800)
  setFsm(tgt, 'HITSTUN')
  tgt.flashMs = 150
  sfx('hit', spd / 35)
  addFx({ kind: 'burst', pos: [tgt.pos[0], tgt.pos[1], 0], color: PLAYER_COLORS[att.id], ttl: 340, count: 16, speed: 6.5, size: 0.16 })
}

/** 招式衰減佇列（記錄每位玩家最近命中的 9 次招式 ID） */
const staleQueue: Partial<Record<FighterId, string[]>> = {}

/**
 * 終結特寫（參照《大亂鬥 特別版》）：命中的瞬間用「當下的擊飛速度與方向（已含 DI）」做彈道預判，
 * 預判會飛出上／下／左／右任一條死亡線，且場上只剩最後兩名存活玩家（1v1）、單發高擊飛力時才觸發。
 * 預判只在命中那一刻決定——事後才補的 DI 或撞到地形彈開，就會變成「紅閃了卻沒死」的詐騙紅閃。
 */
function isKillShot(tgt: FighterState, dir: Vec3, speed: number, hitstunMs: number): boolean {
  if (speed < 16) return false
  const fs = store().fighters
  const alive = ALL_FIGHTER_IDS.filter((id) => fs[id]?.alive && getActiveFighterIds().includes(id))
  if (alive.length !== 2 || isAlly(alive[0], alive[1])) return false
  const blast = getStage().blast ?? BLAST
  let x = tgt.pos[0], y = tgt.pos[1]
  let vx = dir[0] * speed, vy = dir[1] * speed
  const dt = 1 / 30
  const horizon = hitstunMs / 1000 + 0.3 // 受擊硬直＋一點點反應時間內撞出死亡線才算
  for (let t = 0; t < horizon; t += dt) {
    x += vx * dt; y += vy * dt
    vy += GRAVITY * dt
    if (x > blast.x || x < -blast.x || y > blast.maxY || y < blast.minY) return true
  }
  return false
}

const BLACK_FLASH_CHARS = new Set<string>(['gojo', 'sukuna'])
/** 黑閃（時機系統）：命中後的短暫收招初期（約 0.14 秒內）補按下一擊，下一擊必定是黑閃 */
const flashArmed: Record<string, boolean> = {}
const FLASH_WINDOW_MS = 140
const pearHits: Record<string, number> = {}
const pearTick: Record<string, number> = {}
const pearRamp: Record<string, number> = {}
const pearVx: Record<string, number> = {}
const pearLast: Record<string, number> = {}
function popPear(f: FighterState) {
  tetoPear[f.id] = 0; pearHits[f.id] = 0
  addFx({ kind: 'ring', pos: [f.pos[0], f.pos[1] + 0.4, 0], color: '#a3e635', ttl: 500, radius: 2.4 })
  addFx({ kind: 'burst', pos: [f.pos[0], f.pos[1] + 0.4, 0], color: '#d9f99d', ttl: 500, count: 24, speed: 7, size: 0.16 })
}
function applyHit(att: FighterState, tgt: FighterState, src: HitSource, center: Vec3, _kind: string) {
  if (tgt.invulnMs > 0 || !tgt.alive) return
  // 反擊姿勢：被打中就免傷，立刻（必要時瞬移到對方身後）反擊
  const ct = counters[tgt.id]
  if (ct && ct.until > runtime.gameMs && att.id !== tgt.id && tgt.skill && !src.def.requiresUlt) {
    delete counters[tgt.id]
    src.hitSet.add(tgt.id)
    const dirX = Math.sign(att.pos[0] - tgt.pos[0]) || att.facing[0]
    if (ct.teleport) {
      const nx = clamp(att.pos[0] + dirX * 1.3, -26, 26), ny = liftOutOfTerrain(nx, att.pos[1])
      runtime.bodies[tgt.id]?.setTranslation({ x: nx, y: ny, z: 0 }, true)
      tgt.pos = [nx, ny, 0]
    }
    tgt.facing = [ct.teleport ? -dirX : dirX, 0]
    endSkill(tgt)
    addFx({ kind: 'text', pos: [tgt.pos[0], tgt.pos[1] + 1.6, 0], color: ct.color, ttl: 900, text: ct.label })
    addFx({ kind: 'ring', pos: [att.pos[0], att.pos[1] + 0.4, 0], color: ct.color, ttl: 420, radius: 2.4 })
    addFx({ kind: 'burst', pos: [att.pos[0], att.pos[1] + 0.4, 0], color: ct.color, ttl: 400, count: 22, speed: 8, size: 0.18 })
    addFx({ kind: 'slash', pos: [att.pos[0], att.pos[1] + 0.4, 0], dir: 0.4, color: '#ffffff', ttl: 260, radius: 2.4 })
    runtime.hitstopMs = Math.max(runtime.hitstopMs, 140)
    runtime.shake = Math.max(runtime.shake, 0.5)
    sfx('perfect')
    applyHit(tgt, att, { def: ct.def, hitSet: new Set(), kbMult: 1, dmgMult: 1 }, [att.pos[0], att.pos[1], 0], 'counter')
    return
  }
  src.hitSet.add(tgt.id)
  aiNoteHit(src.def.id)
  const def = src.def
  const attChar = CHARACTERS[att.character]
  const tgtChar = CHARACTERS[tgt.character]
  // 下落攻擊：從越高的地方衝下來，傷害與擊飛越大（最高約 +110% 傷害）
  const diveBonus = att.diveStartY != null && att.skill?.slot === 'skill1' && att.skill.def === def ? clamp((att.diveStartY - att.pos[1]) / 9, 0, 1.1) : 0
  // 咒術迴戰角色：有機率打出「黑閃」（和咒力撞擊的誤差在 0.000001 秒內時的爆擊）——傷害 ×2.5 左右、擊飛更強，黑紅電光
  const blackFlash = BLACK_FLASH_CHARS.has(att.character) && def.damage > 0 && tgt.fsm !== 'SHIELD' && (!!flashArmed[att.id] || Math.random() < 0.03)
  const rawDmg = def.damage * src.dmgMult * (attChar?.damageMult ?? 1) * (1 + diveBonus) * ((nishiki[att.id] ?? 0) > 0 ? 1.3 : 1) * ((riding[att.id] ?? 0) > 0 ? 1.25 : 1) * ((spirit[att.id] ?? 0) > 0 ? 1.3 : 1) * (blackFlash ? 2.3 : 1) * ((raidenBlade[att.id] ?? 0) > 0 ? 1.3 : 1)
  if ((raidenBlade[att.id] ?? 0) > 0) att.energy = Math.min(ENERGY_MAX, att.energy + 3) // 夢想一心：命中回復能量
  const kb = def.knockback
  const trb = runtime.bodies[tgt.id]!

  // 招式衰減（Stale-Move Negation）：最近 9 次命中重複同一招會遞減威力（最低 0.55 倍）
  const q = staleQueue[att.id] ?? (staleQueue[att.id] = [])
  const staleHits = q.filter((id) => id === def.id).length
  const staleMult = def.id.endsWith('.ult') || def.requiresUlt ? 1 : Math.max(0.55, 1 - staleHits * 0.08) // 大招的多段連擊不吃「重複招式衰減」
  const dmg = rawDmg * staleMult

  // 世界方向
  let dir: Vec3
  if (kb.radial) {
    const out = tgt.pos[0] === center[0] ? att.facing[0] : Math.sign(tgt.pos[0] - center[0])
    dir = [out * kb.dir[2], kb.dir[1], 0]
  } else dir = facingWorld(att, kb.dir)
  const len = Math.hypot(dir[0], dir[1]) || 1
  dir = [dir[0] / len, dir[1] / len, 0]

  if (tgt.fsm === 'SHIELD' && tgt.shield > 0) {
    const perfect = tgt.stateMs < 140 // 完美防禦：剛按下防禦就擋住，不扣護盾
    if (!perfect) { tgt.shield -= dmg * 2 + 4; sfx('block') }
    else {
      addFx({ kind: 'ring', pos: [tgt.pos[0], tgt.pos[1], 0], color: '#ffe066', ttl: 350, radius: 1.8 })
      addFx({ kind: 'burst', pos: [tgt.pos[0], tgt.pos[1], 0], color: '#ffe066', ttl: 300, count: 14, speed: 6, size: 0.14 })
      tgt.energy = Math.min(ENERGY_MAX, tgt.energy + 8)
      tgt.stats.perfectShields += 1
      sfx('perfect')
      rumble(tgt.id, 0.5, 80)
    }
    trb.setLinvel({ x: dir[0] * 4, y: 0, z: 0 }, true)
    addFx({ kind: 'ring', pos: [tgt.pos[0], tgt.pos[1], 0], color: '#8fd0ff', ttl: 220, radius: 1.1, plane: 'vertical' })
    if (tgt.shield <= 0) { tgt.shield = 0; tgt.lastHitBy = att.id; tgt.coyoteMs = 0; tgt.hitstunMs = 1500; endSkill(tgt); setFsm(tgt, 'HITSTUN'); sfx('shieldBreak') }
    return
  }
  const wasInHitstun = tgt.fsm === 'HITSTUN'
  q.push(def.id)
  if (q.length > 9) q.shift()
  tgt.lastHitBy = att.id
  tgt.coyoteMs = 0
  tgt.damage = Math.min(MAX_DAMAGE, tgt.damage + dmg)
  att.stats.damageDealt += dmg
  tgt.stats.damageTaken += dmg
  onMechanicHit(att, tgt, dmg)
  att.comboCount = wasInHitstun || att.comboTimerMs > 0 ? att.comboCount + 1 : 1
  att.comboTimerMs = 1600
  att.stats.maxCombo = Math.max(att.stats.maxCombo, att.comboCount)
  tgt.comboCount = 0
  tgt.comboTimerMs = 0

  // 1. 官方大亂鬥雪球擊飛公式：(p/10 + p*d/20) * 體重係數 * 招式成長率 + 基礎擊飛
  const p = tgt.damage
  const weightFactor = 1 / (tgtChar?.weightMult ?? 1)
  const snowball = (p / 10 + (p * dmg) / 20) * 0.122
  // 2. 復仇補正（Rage）：自身 >= 35% 時提升擊飛力，150% 達上限 1.18 倍
  const rageT = att.damage >= 35 ? Math.min(1, (att.damage - 35) / 115) : 0
  const rageMult = 1 + rageT * 0.18
  let speed = (kb.base + snowball * (kb.scaling / 10)) * src.kbMult * staleMult * rageMult * weightFactor * (1 + diveBonus * 0.7) * (blackFlash ? 1.35 : 1)

  // 3. 方向影響（DI）：受擊者推搖桿可微調最多 ±18° 擊飛角度
  if (!store().cpu[tgt.id]) {
    const di = readInput(tgt.id)
    const diX = di.moveX
    const diY = di.moveY
    if (diX !== 0 || diY !== 0) {
      const perp = -dir[1] * diX + dir[0] * diY
      const angle = Math.atan2(dir[1], dir[0]) + clamp(perp, -1, 1) * 0.314
      dir = [Math.cos(angle), Math.sin(angle), 0]
    }
  }
  if (tgt.statusKind === 'freeze') {
    tgt.statusKind = null
    tgt.statusMs = 0
    speed *= 1.22 // 破冰追加擊飛！
    addFx({ kind: 'burst', pos: [tgt.pos[0], tgt.pos[1], 0], color: '#bae6fd', ttl: 320, count: 14, speed: 7, size: 0.16 })
  }
  const pearOn = (tetoPear[tgt.id] ?? 0) > 0 // Teto Pear：擊退抗性，被打 4 下變回來
  if (pearOn) {
    speed *= 0.3
    pearHits[tgt.id] = (pearHits[tgt.id] ?? 0) + 1
    if (pearHits[tgt.id] >= 4) popPear(tgt)
  }
  if (tgt.skill && !pearOn) endSkill(tgt) // 受擊打斷施放
  // 被象鐘罩住的人：不會被擊退（照樣吃傷害，鐘繼續罩著、困住時間不縮短）
  const belled = !!bells[tgt.id] && def.id !== 'desscaras.down'
  trb.setGravityScale(1, true)
  if (belled) { speed = 0; trb.setLinvel({ x: 0, y: Math.min(trb.linvel().y, 0), z: 0 }, true) }
  else trb.setLinvel({ x: dir[0] * speed, y: dir[1] * speed, z: 0 }, true)
  let hitstun = belled ? Math.max(tgt.hitstunMs, 200) : (kb.hitstunMs ?? clamp(120 + speed * 22, 160, 2200))
  if (pearOn) hitstun = Math.min(hitstun, 90)
  // 屬性傷害異常狀態判定
  const elem = CHAR_ELEMENT[att.character]
  if (elem && Math.random() < elementChance(dmg, !!def.requiresUlt)) {
    const info = ELEMENT_INFO[elem]
    tgt.statusKind = info.status
    tgt.statusMs = statusDuration(info.status, dmg, !!def.requiresUlt)
    tgt.statusBy = att.id
    if (info.status === 'shock') hitstun += 140
    addFx({ kind: 'ring', pos: [tgt.pos[0], tgt.pos[1], 0], color: info.color, ttl: 340, radius: 1.5, plane: 'vertical' })
  }
  if (def.heavyMs) {
    heavy[tgt.id] = { ms: def.heavyMs, fx: 0 }
    addFx({ kind: 'ring', pos: [tgt.pos[0], tgt.pos[1], 0], color: '#a855f7', ttl: 420, radius: 1.6, plane: 'vertical' })
    addFx({ kind: 'pillar', pos: [tgt.pos[0], tgt.pos[1] + 0.5, 0], color: '#7e22ce', ttl: 360, radius: 0.9 })
  }
  if (def.pinMs) {
    pins[tgt.id] = { x: tgt.pos[0], y: tgt.pos[1], ms: def.pinMs, fx: 0 }
    tgt.hitstunMs = Math.max(tgt.hitstunMs, def.pinMs)
    tgt.caged = true
    trb.setLinvel({ x: 0, y: 0, z: 0 }, true)
    for (const a of [Math.PI / 4, -Math.PI / 4]) addFx({ kind: 'beam', pos: [tgt.pos[0] - Math.cos(a) * 1.3, tgt.pos[1] - Math.sin(a) * 1.3, 0], yaw: a > 0 ? Math.PI / 2 : -Math.PI / 2, length: 2.6, radius: 0.1, color: '#f0abfc', ttl: 400 })
    addFx({ kind: 'ring', pos: [tgt.pos[0], tgt.pos[1], 0], color: '#e879f9', ttl: 420, radius: 1.5, plane: 'vertical' })
  }
  // 瑠璃鬼火：攻擊會點燃對手（沒有被別的異常狀態影響時，約六成機率）
  if ((spirit[att.id] ?? 0) > 0 && !def.applyStatus && !tgt.statusKind && Math.random() < 0.6) {
    tgt.statusKind = 'burn'; tgt.statusMs = 2600; tgt.statusBy = att.id
    addFx({ kind: 'burst', pos: [tgt.pos[0], tgt.pos[1], 0], color: '#67e8f9', ttl: 380, count: 10, speed: 5, size: 0.14 })
  }
  if (def.applyStatus) {
    tgt.statusKind = def.applyStatus.kind
    tgt.statusMs = def.applyStatus.ms
    tgt.statusBy = att.id
    addFx({ kind: 'ring', pos: [tgt.pos[0], tgt.pos[1], 0], color: STATUS_COLOR[def.applyStatus.kind], ttl: 420, radius: 1.8, plane: 'vertical' })
    addFx({ kind: 'burst', pos: [tgt.pos[0], tgt.pos[1], 0], color: '#e0f2fe', ttl: 420, count: 16, speed: 6, size: 0.16 })
  }
  // 持有大招球資格被打重擊時有機會掉出大招球
  if (tgt.ultReady && !runtime.ball && (speed >= 14 || dmg >= 10) && Math.random() < (speed >= 20 ? 0.55 : 0.3)) {
    tgt.ultReady = false
    runtime.ball = {
      pos: [tgt.pos[0], tgt.pos[1] + 0.9, 0],
      vel: [-dir[0] * 6, 5.5, 0],
      hp: 25,
      maxHp: 25,
      radius: 0.6,
      ttlMs: 14000,
      turnMs: 900,
      flashMs: 250,
    }
    sfx('ballSpawn')
    addFx({ kind: 'ring', pos: [tgt.pos[0], tgt.pos[1] + 0.9, 0], color: '#fde047', ttl: 420, radius: 2.2 })
  }
  tgt.hitstunMs = hitstun
  // 被打到：恢復空中跳躍次數、上特招次數與空中閃避（和大亂鬥一樣，被打飛後可以重新回場）
  {
    const tm = getMechanic(tgt.id)
    const samuraFlight = tgt.character === 'samura' && (tm?.activeMs ?? 0) > 0
    const boost = samuraFlight ? 5 : tm?.kind === 'awaken' && tm.activeMs > 0 ? 2 : 0
    tgt.jumpsLeft = Math.max(tgt.jumpsLeft, 1 + (CHARACTERS[tgt.character]?.extraJumps ?? 0) + boost)
    tgt.upSpecialUsed = 0
    tgt.airDodgeUsed = false
  }
  tgt.caged = def.id === 'desscaras.down' || ((kb.hitstunMs ?? 0) >= 650 && (kb.hitstunMs ?? 0) < 1000 && speed < 8) // 象鐘：被鐘罩住，狂按按鍵可掙脫
  if (def.id === 'desscaras.down') { // 象鐘抓到人：鐘留在對方身上，直到對方被困時間結束或掙脫
    const old = bells[tgt.id]; if (old) removeFx(old.id)
    { const v0 = trb.linvel(); trb.setLinvel({ x: 0, y: Math.min(v0.y, -7), z: 0 }, true) } // 鐘壓下來：被罩住的人帶著鐘受重力往下掉
    addFx({ kind: 'summon', model: 'dingdong', pos: [tgt.pos[0], tgt.pos[1] + 0.9, 0], color: '#facc15', ttl: 1e9, size: 1.1, dir: 1 }, false)
    bells[tgt.id] = runtime.fx[runtime.fx.length - 1]
  }
  setFsm(tgt, 'HITSTUN')
  tgt.flashMs = 160
  if (blackFlash) {
    addFx({ kind: 'ring', pos: [center[0], center[1], 0], color: '#0a0a0a', ttl: 420, radius: 2.8, plane: 'vertical' })
    addFx({ kind: 'ring', pos: [center[0], center[1], 0], color: '#ef4444', ttl: 520, radius: 3.6, plane: 'vertical' })
    addFx({ kind: 'burst', pos: [tgt.pos[0], tgt.pos[1], 0], color: '#0a0a0a', ttl: 520, count: 26, speed: 11, size: 0.22 })
    addFx({ kind: 'burst', pos: [tgt.pos[0], tgt.pos[1], 0], color: '#dc2626', ttl: 520, count: 22, speed: 13, size: 0.16 })
    addFx({ kind: 'beam', pos: [tgt.pos[0] - 2.2, tgt.pos[1], 0], yaw: Math.PI / 2, length: 4.4, radius: 0.12, color: '#ef4444', ttl: 220 })
    addFx({ kind: 'pillar', pos: [tgt.pos[0], tgt.pos[1] - 0.5, 0], color: '#0a0a0a', ttl: 360, radius: 1.1 })
    runtime.shake = Math.max(runtime.shake, 0.9)
    runtime.hitstopMs = Math.max(runtime.hitstopMs, 240)
    sfx('blackFlash')
  }
  sfx('hit', speed / 40)
  att.energy = Math.min(ENERGY_MAX, att.energy + dmg * 1.2)
  tgt.energy = Math.min(ENERGY_MAX, tgt.energy + dmg * 0.6)
  runtime.shake = Math.max(runtime.shake, Math.min(0.9, speed * 0.02))
  if (isKillShot(tgt, dir, speed, hitstun)) {
    runtime.hitstopMs = Math.max(runtime.hitstopMs, 260)
    runtime.shake = Math.max(runtime.shake, 1.1)
    store().triggerFatalFlash(tgt.pos[0], tgt.pos[1])
    broadcastNetEvent({ kind: 'fatalFlash', x: tgt.pos[0], y: tgt.pos[1] })
    addFx({ kind: 'fatal', pos: [tgt.pos[0], tgt.pos[1], 0], color: '#ef4444', ttl: 480, radius: 4.5 })
  } else if (speed >= 13) {
    runtime.hitstopMs = Math.max(runtime.hitstopMs, clamp((speed - 12) * 3.8, 45, 130))
    const hitColor = attChar?.color ?? PLAYER_COLORS[att.id]
    addFx({ kind: 'ring', pos: [tgt.pos[0], tgt.pos[1], 0], color: speed >= 20 ? '#fde047' : hitColor, ttl: 280, radius: 1.4 + speed * 0.05, plane: 'vertical' })
    addFx({ kind: 'slash', char: att.character, pos: [tgt.pos[0], tgt.pos[1], 0], yaw: dir[0] >= 0 ? Math.PI / 2 : -Math.PI / 2, color: hitColor, ttl: 200, radius: 1.35 + speed * 0.03 })
  }
  rumble(tgt.id, 0.3 + speed * 0.02, 100 + speed * 5)
  rumble(att.id, 0.2, 60)
  addFx({ kind: 'burst', char: att.character, pos: [tgt.pos[0], tgt.pos[1], 0], color: PLAYER_COLORS[att.id], ttl: 350, count: 10 + Math.min(20, Math.round(speed)), speed: 3 + speed * 0.25, size: 0.14 })
  if (att.skill && att.skill.def === def) def.hooks?.onHit?.(makeCtx(att, att.skill, 0), tgt)
}

// ---------------------------------------------------------------- lifecycle
function ko(f: FighterState) {
  // 「GAME!!!」結束演出（最後一擊的慢動作）期間：場上還活著的人（贏家）不能再被打出界／掉下去，否則結算會多一次死亡、勝利動畫會壞掉。
  // 把他救回場內、短暫無敵、速度歸零，繼續撐到結算。
  if (store().gameFinish) {
    const stage = getStage()
    const segs = groundSegments(stage)
    const cx = clamp(f.pos[0], -stage.half.x, stage.half.x)
    let seg = segs[0]
    for (const g of segs) if (Math.abs(clamp(cx, g.x0, g.x1) - cx) < Math.abs(clamp(cx, seg.x0, seg.x1) - cx)) seg = g
    const nx = clamp(cx, seg.x0 + 0.9, seg.x1 - 0.9)
    const body = runtime.bodies[f.id]
    if (body) { body.setTranslation({ x: nx, y: 8, z: 0 }, true); body.setLinvel({ x: 0, y: 0, z: 0 }, true) }
    f.pos = [nx, 8, 0]
    f.vel = [0, 0, 0]
    f.invulnMs = Math.max(f.invulnMs, 4000)
    f.hitstunMs = 0
    if (f.fsm === 'HITSTUN') setFsm(f, 'JUMP')
    addFx({ kind: 'ring', pos: [nx, 8, 0], color: CHARACTERS[f.character].color, ttl: 500, radius: 2.2 })
    return
  }
  resetMechanic(f.id)
  tetoPear[f.id] = 0; pearHits[f.id] = 0; pearRamp[f.id] = 0 // 掉下去：梨子變回 Teto
  refillMagic(f.id)
  delete pins[f.id]
  delete heavy[f.id]
  for (let i = wheels.length - 1; i >= 0; i--) if (wheels[i].owner === f.id) { removeFx(wheels[i].fx.id); wheels.splice(i, 1) }
  const rb = runtime.bodies[f.id]!
  const kv = rb.linvel()
  const p = f.pos
  const blast = getStage().blast ?? BLAST
  const ex = clamp(p[0], -blast.x + 1, blast.x - 1)
  const ey = clamp(p[1], blast.minY + 1, blast.maxY - 1)
  const col = CHARACTERS[f.character].color
  addFx({ kind: 'burst', pos: [ex, ey, 0], color: col, ttl: 900, count: 70, speed: 14, size: 0.35 })
  addFx({ kind: 'ring', pos: [ex, ey, 0], color: col, ttl: 650, radius: 5.5, plane: 'vertical' })
  { // 光柱沿著被擊飛的方向噴出（和最後一擊的彩虹光柱同方向）
    const klen = Math.hypot(kv.x, kv.y) || 1
    addFx({ kind: 'pillar', pos: [ex, ey, 0], color: store().teamMode ? TEAM_COLORS[(store().teams[f.id] ?? 0) % TEAM_COLORS.length] : PLAYER_COLORS[f.id], ttl: 750, radius: 2.2, tilt: Math.atan2(-kv.y / klen, -kv.x / klen) })
  }
  runtime.shake = 1.2
  rumble(f.id, 1, 400)
  if (f.skill) endSkill(f)
  releaseLedge(f)
  const fs = store().fighters
  const killerId = f.lastHitBy && f.lastHitBy !== f.id ? f.lastHitBy : nearestEnemyOf(f.id)?.id
  if (killerId && fs[killerId]) { fs[killerId].stats.kos += 1; (fs[killerId].stats.koList ??= []).push(f.character) }
  f.lastHitBy = null
  f.comboCount = 0
  f.comboTimerMs = 0
  if (!store().killMode) f.stocks -= 1 // 擊墜競賽：命數不減，靠擊墜數決勝
  f.ultReady = false
  f.damage = store().suddenDeath ? 300 : 0
  f.alive = false
  f.respawnMs = 1300
  rb.setEnabled(false)
  const aliveIds = getActiveFighterIds().filter((id) => fs[id].stocks > 0)
  const { teamMode, teams } = store()
  const aliveTeams = teamMode ? new Set(aliveIds.map((id) => teams[id])) : null
  const km = store().killMode
  let matchOver = teamMode ? (aliveTeams?.size ?? 0) <= 1 : aliveIds.length <= 1
  let kmWin: FighterId | null = null
  if (km) {
    matchOver = false
    const ids = getActiveFighterIds()
    const grp = (id: FighterId) => (teamMode ? `t${teams[id]}` : id)
    const score: Record<string, number> = {}
    for (const id of ids) score[grp(id)] = (score[grp(id)] ?? 0) + fs[id].stats.kos
    const hit = Object.keys(score).filter((g) => score[g] >= store().killTarget).sort((a, b) => score[b] - score[a])[0]
    if (hit) {
      matchOver = true
      kmWin = ids.filter((id) => grp(id) === hit).sort((a, b) => fs[b].stats.kos - fs[a].stats.kos)[0] ?? null
    }
  }
  if (!(matchOver && !store().gameFinish)) sfx('ko')
  if (matchOver && !store().gameFinish) {
    const winId = kmWin ?? aliveIds[0] ?? killerId ?? f.id
    publishUi(0, true)
    store().triggerGameFinish(winId, ex, ey)
    broadcastNetEvent({ kind: 'gameFinish', winner: winId, x: ex, y: ey })
    sfx('finalKo')
    runtime.shake = 1.4
    rainbowBlast(ex, ey, kv.x, kv.y)
  }
}

/** 最後一擊飛出場外的專屬特效：彩虹七色光柱／光環從出界點噴向場外（同時開始慢動作） */
function rainbowBlast(ex: number, ey: number, vx: number, vy: number) {
  const cols = ['#ef4444', '#f97316', '#facc15', '#4ade80', '#38bdf8', '#6366f1', '#c084fc']
  const len = Math.hypot(vx, vy) || 1
  const nx = vx / len, ny = vy / len // 噴出方向＝被擊飛的飛行方向
  cols.forEach((c, i) => {
    const t = i / (cols.length - 1)
    addFx({ kind: 'ring', pos: [ex, ey, 0], color: c, ttl: 1400 + i * 120, radius: 4 + i * 1.6, plane: 'vertical' })
    addFx({ kind: 'burst', pos: [ex + nx * i * 0.9, ey + ny * i * 0.9, 0], color: c, ttl: 1500, count: 36, speed: 10 + t * 14, size: 0.45 })
    addFx({ kind: 'pillar', pos: [ex - ny * (t - 0.5) * 3.2, ey + nx * (t - 0.5) * 3.2, 0], color: c, ttl: 1300, radius: 1.1, tilt: Math.atan2(-ny, -nx) }) // 光柱沿噴出方向
  })
  addFx({ kind: 'text', pos: [ex, ey, 0], color: '#ffffff', ttl: 1450, size: 2.4, text: '🌈' })
}

function respawn(f: FighterState) {
  const rb = runtime.bodies[f.id]!
  const first = f.firstSpawn
  const stage = getStage()
  const active = getActiveFighterIds()
  const idx = Math.max(0, active.indexOf(f.id))
  const span = stage.half.x * 0.78
  const sx = active.length <= 2
    ? ((stage.spawnX as Partial<Record<FighterId, number>>)[f.id] ?? (SPAWN_X as Partial<Record<FighterId, number>>)[f.id] ?? (idx === 0 ? -span * 0.5 : span * 0.5))
    : -span + (2 * span * idx) / Math.max(1, active.length - 1)
  // 建築物屋頂場地：地面中間有缺口，出生／復活點不能落在缺口上，要挪到最近的屋頂區段內
  const onRoof = (x: number): number => {
    const segs = groundSegments(stage)
    if (segs.length <= 1 || segs.some((g) => x >= g.x0 + 0.8 && x <= g.x1 - 0.8)) return x
    let best = x, bd = 1e9
    for (const g of segs) { const cx = clamp(x, g.x0 + 0.9, g.x1 - 0.9); const d = Math.abs(cx - x); if (d < bd) { bd = d; best = cx } }
    return best
  }
  let rx = first ? onRoof(sx) : 0
  if (!first) {
    const fs = store().fighters
    const reviving = getActiveFighterIds()
      .filter((oid) => oid !== f.id && fs[oid].alive && (fs[oid].revivalMs ?? 0) > 0)
      .map((oid) => fs[oid].pos[0])
    const maxRx = Math.max(2, stage.half.x - 1.2)
    const candidates = [0, -2.8, 2.8, -5.6, 5.6, -8.2, 8.2, sx].map((x) => clamp(x, -maxRx, maxRx))
    rx = onRoof(candidates.find((cx) => reviving.every((ox) => Math.abs(cx - ox) >= 2.4)) ?? candidates[idx % candidates.length])
  }
  // 地形（斜坡／實心方塊）在出生點可能比地面高：把出生高度墊高到地形頂端之上，避免卡進地底
  // 第一次出生：出生點的身體範圍（腳下 0.9～頭上 1.1）若和層板重疊，往左右找最近的空位，避免一開始就卡進層板
  if (first) {
    const blocked = (x: number) => {
      let t = 0
      const s2 = slopeAt(stage.slopes, x, 0.6); if (s2) t = Math.max(t, s2.y)
      for (const so of stage.solids ?? []) if (Math.abs(x - so.x) <= so.w / 2 + 0.6) t = Math.max(t, so.y + so.h)
      const y0 = 1 + t
      return stage.platforms.some((p) => {
        const ay = p.move?.ampY ?? 0, ax = p.move?.ampX ?? 0, tl = Math.abs(p.tilt ?? 0) * p.w / 2
        return Math.abs(x - p.x) <= p.w / 2 + ax + 0.7 && p.y + ay + tl + PLATFORM_THICKNESS > y0 - 0.9 && p.y - ay - tl < y0 + 1.1
      })
    }
    if (blocked(rx)) {
      const lim = Math.max(2, stage.half.x - 1.2)
      for (const d of [1, -1, 2, -2, 3, -3, 4, -4, 5, -5, 6, -6].map((k) => k * 0.8)) {
        const nx = clamp(rx + d, -lim, lim)
        if (!blocked(nx)) { rx = nx; break }
      }
    }
  }
  let top = 0
  const sl = slopeAt(stage.slopes, rx, 0.6)
  if (sl) top = Math.max(top, sl.y)
  for (const so of stage.solids ?? []) if (Math.abs(rx - so.x) <= so.w / 2 + 0.6) top = Math.max(top, so.y + so.h)
  const ry = (first ? 1 : 6.2) + top
  f.firstSpawn = false
  delete zouTier[f.id]
  resetZouFills(f.id)
  delete ammoStates[f.id] // 復活時槍械角色的子彈全部重新裝滿、彈種回到第一種
  delete zouLast[f.id] // 伯理重生後手上先拿回預設武器
  rb.setEnabled(true)
  if (first) resetCpu(f.id)
  rb.setTranslation({ x: rx, y: ry, z: 0 }, true)
  rb.setLinvel({ x: 0, y: 0, z: 0 }, true)
  rb.setGravityScale(1, true)
  f.alive = true
  f.revivalMs = first ? 0 : 3000
  f.statusKind = null
  f.statusMs = 0
  f.statusBy = null
  f.invulnMs = first ? 300 : 2500
  f.hitstunMs = 0
  f.lastHitBy = null
  f.jumpBufferMs = 0
  f.coyoteMs = 0
  f.slowFactor = 1
  f.shield = SHIELD_MAX
  f.skill = null
  releaseLedge(f)
  f.ledgeCd = 0
  f.upSpecialUsed = 0
  f.airDodgeUsed = false
  f.pos = [rx, ry, 0]
  setFsm(f, 'JUMP')
  if (!first) sfx('respawn')
}

const latestInputs: Partial<Record<FighterId, InputFrame>> = {}

function updateFighter(f: FighterState, dt: number) {
  const rb = runtime.bodies[f.id]
  if (!rb) return
  const dtMs = dt * 1000
  // Sudden Death（含時間到的延長賽）：全員傷害固定從 300% 起跳，回血招式不能把它補回 300% 以下（否則會看到 289%、290% 之類的怪數字）
  if (f.alive && (store().suddenDeath || store().timeoutSD) && f.damage < 300) f.damage = 300
  if (!f.alive) {
    f.respawnMs -= dtMs
    if (f.respawnMs <= 0 && f.stocks > 0) respawn(f)
    return
  }
  const t = rb.translation(), lv = rb.linvel()
  f.pos = [t.x, t.y, 0]
  f.vel = [lv.x, lv.y, 0]
  const blast = getStage().blast ?? BLAST
  if (t.x < -blast.x || t.x > blast.x || t.y < blast.minY || t.y > blast.maxY) { ko(f); return }

  f.stateMs += dtMs
  f.invulnMs = Math.max(0, f.invulnMs - dtMs)
  if (f.skill?.def.requiresUlt) f.invulnMs = Math.max(f.invulnMs, 250) // 大招演出期間施放者無敵
  f.reflectMs = Math.max(0, (f.reflectMs ?? 0) - dtMs)
  f.flashMs = Math.max(0, f.flashMs - dtMs)
  f.comboBufferMs = Math.max(0, f.comboBufferMs - dtMs)
  f.comboTimerMs = Math.max(0, f.comboTimerMs - dtMs)
  if (f.comboTimerMs <= 0) f.comboCount = 0
  f.ledgeCd = Math.max(0, f.ledgeCd - dtMs)
  for (const k in f.cooldowns) f.cooldowns[k] = Math.max(0, f.cooldowns[k] - dtMs)
  f.energy = Math.min(ENERGY_MAX, f.energy + ENERGY_REGEN * dt)
  f.dropMs = Math.max(0, f.dropMs - dtMs)
  updatePlatformCollision(f, rb, dt)
  const wasGrounded = f.grounded
  f.grounded = checkGround(f)
  const mCur = getMechanic(f.id)
  const samuraFlight = f.character === 'samura' && (mCur?.activeMs ?? 0) > 0
  const awakenAirBoost = !samuraFlight && mCur?.kind === 'awaken' && mCur.activeMs > 0 ? 2 : 0
  const extraJumps = (CHARACTERS[f.character]?.extraJumps ?? 0) + (samuraFlight || (samWings[f.id] ?? 0) > 0 ? 5 : awakenAirBoost)
  const maxJumps = MAX_JUMPS + extraJumps
  if (f.grounded) {
    if (!wasGrounded && f.vel[1] < -1.5) sfx('land', Math.min(1, Math.abs(f.vel[1]) / 20))
    f.jumpsLeft = maxJumps; f.airDodgeUsed = false; f.upSpecialUsed = 0
    f.coyoteMs = 110 // 土狼時間：剛離開平台邊緣的一瞬間仍視為接地起跳
  } else {
    f.coyoteMs = Math.max(0, (f.coyoteMs ?? 0) - dtMs)
    const maxAir = 1 + extraJumps
    if (f.coyoteMs <= 0 && f.jumpsLeft > maxAir) f.jumpsLeft = maxAir
  }

  // 減速力場（只影響敵方）
  f.slowFactor = 1
  for (const z of runtime.zones) {
    if (!isAlly(z.owner, f.id) && Math.abs(t.x - z.pos[0]) < z.radius && Math.abs(t.y - z.pos[1]) < 3) f.slowFactor = Math.min(f.slowFactor, z.slowFactor)
  }
  if ((tortleSlow[f.id] ?? 0) > 0) { f.slowFactor = Math.min(f.slowFactor, 0.3); tortleSlow[f.id]! -= dtMs } // 被籠龜罩到：緩速

  const ns = useNetStore.getState()
  let inp: InputFrame
  if (ns.role === 'host' && ns.guests.includes(f.id)) {
    const ri = netRuntime.remoteInputs[f.id]
    // 保險：房客超過 0.7 秒沒送任何輸入（心跳每 250ms 一次）就視為放開，避免角色卡住一直往同方向走
    const lastAt = netRuntime.remoteInputAt[f.id]
    if (lastAt !== undefined && performance.now() - lastAt > 700) {
      ri.moveX = 0; ri.moveY = 0
      for (const k of Object.keys(ri.held) as (keyof InputFrame['held'])[]) ri.held[k] = false
    }
    inp = { moveX: ri.moveX, moveY: ri.moveY, held: { ...ri.held }, pressed: { ...ri.pressed } }
    for (const k of Object.keys(ri.pressed) as (keyof InputFrame['pressed'])[]) ri.pressed[k] = false
  } else {
    inp = store().cpu[f.id] ? cpuInput(f.id, dt) : readInput(f.id)
  }
  latestInputs[f.id] = inp
  if (store().phase !== 'playing') return
  unstick(f)

  // 座村清市・飛宗「雀/鴉」覺醒飛行：長出烏鴉翅膀可在空中自由振翅飛翔與滑翔
  if (samuraFlight && !f.grounded && f.fsm !== 'HITSTUN' && !f.skill) {
    if (inp.held.jump || inp.moveY > 0.55) {
      rb.setLinvel({ x: clamp(lv.x + inp.moveX * 22 * dt, -11.5, 11.5), y: Math.max(lv.y, 6.8), z: 0 }, true)
      if (Math.random() < 0.08) {
        addFx({ kind: 'burst', pos: [t.x, t.y + 0.1, 0], color: '#1e293b', ttl: 260, count: 3, speed: 3.5, size: 0.14 })
      }
    } else if (lv.y < -4.2 && inp.moveY > -0.5) {
      rb.setLinvel({ x: lv.x, y: -4.2, z: 0 }, true)
    }
  }

  // 飛宗「鴉」黑羽翔空：長著翅膀時緩降，直到落地（受擊或落地就收翅）
  if ((samWings[f.id] ?? 0) > 0) {
    samWings[f.id] -= dtMs
    if ((f.grounded && samWings[f.id] < 8700) || f.fsm === 'HITSTUN' || !f.alive) samWings[f.id] = 0
    else if (!f.grounded && lv.y < -1.7) rb.setLinvel({ x: lv.x, y: -1.7, z: 0 }, true)
  }

  // Teto Pear：梨子形態。攻擊方式＝衝撞：持續朝同一方向跑會越跑越快（助跑），速度越快，撞到人的傷害與擊退越大；撞上牆壁／方塊會彈回並失去衝勁
  if ((tetoPear[f.id] ?? 0) > 0) {
    tetoPear[f.id] -= dtMs
    if (!f.alive) tetoPear[f.id] = 0
    else if (tetoPear[f.id] <= 0) popPear(f)
    else {
      const vx = lv.x
      const dirIn = Math.sign(inp.moveX) * (Math.abs(inp.moveX) > 0.3 ? 1 : 0)
      const prev = pearVx[f.id] ?? 0
      let ramp = pearRamp[f.id] ?? 0
      if (dirIn !== 0 && Math.sign(vx) === dirIn && Math.abs(vx) > 2.5) ramp = Math.min(1, ramp + dtMs / 1300) // 助跑：越跑越快
      else ramp = Math.max(0, ramp - dtMs / 450)
      // 撞牆：前一幀還在高速、這一幀速度驟降而且還在往前推 → 彈回
      if (Math.abs(prev) > 9 && dirIn === Math.sign(prev) && Math.abs(vx) < 2.5 && f.grounded !== undefined) {
        rb.setLinvel({ x: -Math.sign(prev) * Math.abs(prev) * 0.45, y: Math.max(lv.y, 4), z: 0 }, true)
        addFx({ kind: 'burst', pos: [f.pos[0] + Math.sign(prev) * 0.8, f.pos[1] + 0.3, 0], color: '#d9f99d', ttl: 350, count: 14, speed: 6, size: 0.16 })
        addFx({ kind: 'ring', pos: [f.pos[0] + Math.sign(prev) * 0.8, f.pos[1] + 0.3, 0], color: '#a3e635', ttl: 300, radius: 1.4, plane: 'vertical' })
        runtime.shake = Math.max(runtime.shake, 0.3)
        ramp = 0
      }
      pearRamp[f.id] = ramp
      pearVx[f.id] = vx
      // 衝撞判定：速度夠快才算，傷害／擊退隨速度放大；同一個人 0.5 秒內只撞一次
      const sp = Math.abs(vx)
      const pd = getSkill('teto.s2')
      pearTick[f.id] = (pearTick[f.id] ?? 0) - dtMs
      if (pd && sp > 5.5 && pearTick[f.id] <= 0) {
        for (const oid of getActiveFighterIds()) {
          const e = store().fighters[oid]
          if (!e || e.id === f.id || !e.alive || (pearLast[f.id + oid] ?? 0) > runtime.gameMs) continue
          if (Math.abs(e.pos[0] - f.pos[0]) < 1.35 && Math.abs(e.pos[1] - f.pos[1]) < 1.4) {
            const k = clamp(sp / 11, 0.6, 2.4) // 衝勁係數：跑得越快越大
            pd.damage = 5 * k
            pd.knockback = { dir: [0, 0.3, 1], base: 7 * k, scaling: 9 * k, hitstunMs: 300 + Math.round(120 * k) }
            f.facing = [Math.sign(e.pos[0] - f.pos[0]) || f.facing[0], 0]
            pearLast[f.id + oid] = runtime.gameMs + 500
            applyHit(f, e, { def: pd, hitSet: new Set(), kbMult: 1, dmgMult: 1 }, [f.pos[0], f.pos[1], 0], 'pear')
            addFx({ kind: 'burst', pos: [e.pos[0], e.pos[1] + 0.3, 0], color: '#d9f99d', ttl: 380, count: Math.round(10 + 8 * k), speed: 5 + 3 * k, size: 0.16 })
            runtime.shake = Math.max(runtime.shake, Math.min(0.7, 0.2 * k))
            rb.setLinvel({ x: lv.x * 0.55, y: lv.y, z: 0 }, true) // 撞到人：自己也被減速
            pearRamp[f.id] = ramp * 0.5
          }
        }
      }
    }
  } else { pearRamp[f.id] = 0; pearVx[f.id] = 0 }

  // 復活暫時懸浮小平台：開始移動／跳躍／出招就立刻消失，否則最多停留 3 秒
  if ((f.revivalMs ?? 0) > 0) {
    const moved = Math.abs(inp.moveX) > 0.25 || inp.moveY < -0.5 || inp.pressed.jump || inp.pressed.attack || inp.pressed.skill1 || inp.pressed.skill2 || inp.pressed.grab
    if (moved) {
      f.revivalMs = 0
    } else {
      f.revivalMs = Math.max(0, (f.revivalMs ?? 0) - dtMs)
      rb.setTranslation({ x: t.x, y: 6.2, z: 0 }, true)
      rb.setLinvel({ x: 0, y: 0, z: 0 }, true)
      f.pos = [t.x, 6.2, 0]
      f.grounded = true
      f.jumpsLeft = maxJumps
      return
    }
  }

  // 屬性異常狀態推進（冰凍定身 / 燃燒・中毒持續扣血）
  if (f.statusKind && (f.statusMs ?? 0) > 0) {
    f.statusMs = Math.max(0, (f.statusMs ?? 0) - dtMs)
    if (f.statusKind === 'burn' || f.statusKind === 'poison') {
      const rate = f.statusKind === 'burn' ? 2.2 : 2.6
      f.damage = Math.min(MAX_DAMAGE, f.damage + rate * dt)
      if (Math.random() < dt * 4) {
        addFx({ kind: 'burst', pos: [t.x, t.y, 0], color: STATUS_COLOR[f.statusKind], ttl: 240, count: 3, speed: 2.2, size: 0.1 })
      }
    } else if (f.statusKind === 'freeze') {
      rb.setLinvel({ x: lv.x * 0.86, y: Math.min(0, lv.y), z: 0 }, true)
      if (f.statusMs <= 0) f.statusKind = null
      return
    }
    if (f.statusMs <= 0) f.statusKind = null
  }

  // 技能2 併入特招：原地（不推方向）按住特招超過 600ms → 技能2（只觸發一次，放開後重新計時）
  {
    const h = (s1Hold[f.id] ??= { ms: 0, used: false })
    if (inp.held.skill1 && !inp.held.attack && Math.abs(inp.moveX) < 0.35 && Math.abs(inp.moveY) < 0.35) h.ms += dtMs
    else { h.ms = 0; h.used = false }
  }
  // 跳躍輸入緩衝（150ms）：避免跑步換手、剛結束硬直或起跳前一刻按跳沒反應
  f.jumpBufferMs = Math.max(0, (f.jumpBufferMs ?? 0) - dtMs)
  if (inp.pressed.jump) f.jumpBufferMs = 150

  if (f.fsm === 'HITSTUN') {
    const pin = pins[f.id]
    if (pin) {
      pin.ms -= dtMs + (inp.pressed.jump || inp.pressed.attack || inp.pressed.skill1 || inp.pressed.shield || inp.pressed.grab ? 180 : 0)
      pin.fx -= dtMs
      if (pin.fx <= 0) { pin.fx = 260; addFx({ kind: 'burst', pos: [pin.x, pin.y, 0], color: '#f0abfc', ttl: 260, count: 4, speed: 2.5, size: 0.1 }) }
      if (pin.ms > 0) {
        rb.setTranslation({ x: pin.x, y: pin.y, z: 0 }, true)
        rb.setLinvel({ x: 0, y: 0, z: 0 }, true)
        f.hitstunMs = Math.max(f.hitstunMs, 120)
        return
      }
      delete pins[f.id]
      f.hitstunMs = 0
      f.caged = false
      addFx({ kind: 'burst', pos: [pin.x, pin.y, 0], color: '#ffffff', ttl: 360, count: 14, speed: 6, size: 0.16 })
    }
    f.hitstunMs -= dtMs
    if (f.caged) {
      // 被關住：狂按任何按鍵可以掙脫（每次按下縮短 170ms）
      const b = inp.pressed
      if (b.jump || b.attack || b.skill1 || b.skill2 || b.shield || b.grab) {
        f.hitstunMs -= 170
        addFx({ kind: 'burst', pos: [t.x, t.y, 0], color: '#fde68a', ttl: 180, count: 5, speed: 4, size: 0.12 })
        sfx('hit')
      }
      if (f.hitstunMs <= 0) {
        f.caged = false
        addFx({ kind: 'ring', pos: [t.x, t.y, 0], color: '#fde68a', ttl: 360, radius: 2 })
        addFx({ kind: 'burst', pos: [t.x, t.y, 0], color: '#ffffff', ttl: 380, count: 16, speed: 7, size: 0.18 })
      }
    }
    const k = Math.pow(f.grounded ? 0.9 : 0.995, dt * 60)
    rb.setLinvel({ x: lv.x * k, y: lv.y, z: 0 }, true)
    if (Math.hypot(lv.x, lv.y) > 15) {
      f.scratchTrail = (f.scratchTrail ?? 0) - dtMs
      if (f.scratchTrail <= 0) {
        f.scratchTrail = 45
        addFx({ kind: 'afterimage', pos: [t.x, t.y, 0], color: CHARACTERS[f.character].color, ttl: 240, shape: 'sphere', size: 0.45 })
      }
    }
    if (f.hitstunMs <= 0) setFsm(f, f.grounded ? 'IDLE' : 'JUMP')
    return
  }
  if (f.fsm === 'DODGE') { updateDodge(f, dt); return }
  if (f.fsm === 'SHIELD') {
    if ((inp.pressed.jump || (f.jumpBufferMs ?? 0) > 0) && f.jumpsLeft > 0) { // 防禦中按跳躍：直接跳出
      f.jumpsLeft--
      f.jumpBufferMs = 0
      f.coyoteMs = 0
      sfx('jump', 0)
      rb.setLinvel({ x: lv.x, y: JUMP_VEL, z: 0 }, true)
      setFsm(f, 'JUMP')
      return
    }
    if (f.grounded) {
      if (Math.abs(inp.moveX) > 0.5) { startDodge(f, 'roll', Math.sign(inp.moveX), 0); return }
      if (inp.moveY < -0.5) { startDodge(f, 'spot', 0, 0); return }
    }
    f.shield -= 14 * dt
    rb.setLinvel({ x: lv.x * 0.7, y: lv.y, z: 0 }, true)
    if (!inp.held.shield || !f.grounded) setFsm(f, f.grounded ? 'IDLE' : 'JUMP')
    else if (f.shield <= 0) { f.shield = 0; f.hitstunMs = 1500; setFsm(f, 'HITSTUN'); sfx('shieldBreak') }
    return
  }
  // 若正在被別人抓住，維持被抓定身狀態
  for (const [holderId, h] of Object.entries(grabHold)) {
    if (h && h.target === f.id) {
      const holder = store().fighters[holderId as FighterId]
      if (holder?.alive) {
        rb.setGravityScale(0, true)
        rb.setLinvel({ x: 0, y: 0, z: 0 }, true)
        return
      }
      delete grabHold[holderId as FighterId]
    }
  }
  const hold = grabHold[f.id]
  if (hold) {
    const tgt = store().fighters[hold.target]
    const trb = tgt ? runtime.bodies[tgt.id] : null
    if (!tgt || !tgt.alive || !trb) {
      if (trb) trb.setGravityScale(1, true)
      delete grabHold[f.id]
    } else {
      hold.ms -= dt * 1000
      hold.graceMs = Math.max(0, hold.graceMs - dt * 1000)
      rb.setLinvel({ x: 0, y: Math.min(0, rb.linvel().y), z: 0 }, true)
      const pinX = t.x + f.facing[0] * 1.05
      const pinY = t.y + 0.15
      trb.setGravityScale(0, true)
      trb.setTranslation({ x: pinX, y: pinY, z: 0 }, true)
      trb.setLinvel({ x: 0, y: 0, z: 0 }, true)
      tgt.pos = [pinX, pinY, 0]
      if (inp.pressed.attack) {
        tgt.damage = Math.min(MAX_DAMAGE, tgt.damage + 2.5)
        f.stats.damageDealt += 2.5
        tgt.stats.damageTaken += 2.5
        tgt.flashMs = 100
        sfx('hit', 0.45)
        addFx({ kind: 'burst', pos: [pinX, pinY + 0.2, 0], color: '#fde047', ttl: 180, count: 6, speed: 4, size: 0.12 })
      }
      if (hold.graceMs <= 0 && (Math.abs(inp.moveX) > 0.45 || Math.abs(inp.moveY) > 0.45 || inp.pressed.grab)) {
        delete grabHold[f.id]
        executeThrow(f, tgt, inp.moveX, inp.moveY)
      } else if (hold.ms <= 0) {
        delete grabHold[f.id]
        trb.setGravityScale(1, true)
        trb.setLinvel({ x: f.facing[0] * 6, y: 4, z: 0 }, true)
        addFx({ kind: 'ring', pos: [pinX, pinY, 0], color: '#ffffff', ttl: 200, radius: 1.1 })
      }
      return
    }
  }
  if (f.fsm === 'LEDGE') { updateLedge(f, dt, inp); return }
  if (isAttackState(f.fsm)) { updateSkill(f, dt, inp); return }

  // ---- 自由狀態 IDLE / RUN / JUMP
  f.shield = Math.min(SHIELD_MAX, f.shield + 10 * dt)
  if (f.grounded && inp.pressed.shield) {
    if (Math.abs(inp.moveX) > 0.5) { startDodge(f, 'roll', Math.sign(inp.moveX), 0); return }
    if (inp.moveY < -0.5) { startDodge(f, 'spot', 0, 0); return }
  }
  if (inp.held.shield && f.grounded && f.shield > 5) {
    setFsm(f, 'SHIELD')
    rb.setLinvel({ x: lv.x * 0.5, y: lv.y, z: 0 }, true)
    return
  }
  if (tryGrabLedge(f, inp)) return
  if (!f.grounded && inp.pressed.shield && !f.airDodgeUsed) { // 空中閃避（落地前只能一次）
    const m = Math.hypot(inp.moveX, inp.moveY > 0.5 ? inp.moveY : inp.moveY < -0.5 ? inp.moveY : 0)
    startDodge(f, 'air', m > 0.4 ? inp.moveX / Math.max(1, m) : 0, m > 0.4 ? (Math.abs(inp.moveY) > 0.5 ? Math.sign(inp.moveY) : 0) : 0)
    return
  }
  // 抓取與投擲（Grab 鍵，或防禦中按普攻：先抓住對手定身，過 220ms 寬限後推方向鍵投擲或按普攻膝擊！）
  if (inp.pressed.grab || (inp.held.shield && inp.pressed.attack)) {
    const grabCenter: Vec3 = [t.x + f.facing[0] * 1.15, t.y + 0.1, 0]
    addFx({ kind: 'ring', pos: grabCenter, color: PLAYER_COLORS[f.id], ttl: 180, radius: 0.95, plane: 'vertical' })
    const hitIds = queryBall(grabCenter, 1.35).filter((id) => id !== f.id && store().fighters[id]?.alive)
    if (hitIds.length > 0) {
      const tgt = store().fighters[hitIds[0]]
      if (tgt.skill) endSkill(tgt)
      setFsm(tgt, 'HITSTUN')
      tgt.hitstunMs = 1200
      grabHold[f.id] = { target: tgt.id, ms: 1200, graceMs: 220 }
      sfx('block')
      addFx({ kind: 'ring', pos: [tgt.pos[0], tgt.pos[1] + 0.2, 0], color: '#fde047', ttl: 260, radius: 1.3 })
      return
    }
  }
  // 持有大招資格時，按「特招」且不推方向（Neutral B）直接開大招（同大亂鬥 Final Smash）
  const neutralDir = Math.abs(inp.moveX) < 0.35 && Math.abs(inp.moveY) < 0.35
  if (inp.pressed.skill1 && f.ultReady && neutralDir && tryStartSkill(f, 'ult', inp)) return
  // 普攻 + 特招 同按 = 蓄力重擊
  if (((inp.pressed.attack && inp.held.skill1) || (inp.pressed.skill1 && inp.held.attack)) && tryStartSkill(f, 'smash', inp)) return
  // 小跳攻擊（同大亂鬥 跳躍 + 普攻 同時按）：立即以 72% 跳躍高度起跳並接空中普攻
  const speedMult = CHARACTERS[f.character]?.speedMult ?? 1
  const jumpMult = 0.9 + 0.1 * speedMult
  const coyotePre = !f.grounded && (f.coyoteMs ?? 0) > 0
  if ((f.grounded || coyotePre) && (inp.pressed.jump || (f.jumpBufferMs ?? 0) > 0) && inp.pressed.attack) {
    rb.setLinvel({ x: lv.x, y: JUMP_VEL * 0.72 * jumpMult, z: 0 }, true)
    f.grounded = false
    f.jumpsLeft = 1 + extraJumps
    f.jumpBufferMs = 0
    f.coyoteMs = 0
    sfx('jump', 0)
    addFx({ kind: 'ring', pos: [t.x, t.y - 0.45, 0], color: '#ffffff', ttl: 220, radius: 0.75 })
    if (tryStartSkill(f, 'attack', inp)) return
  }
  for (const slot of SLOTS) if (inp.pressed[slot] && tryStartSkill(f, slot, inp)) return
  {
    const h = s1Hold[f.id]
    if (h && !h.used && h.ms >= S1_HOLD_MS && !f.skill && getSkill(CHARACTERS[f.character].loadout.skill2)) {
      h.used = true
      if (tryStartSkill(f, 'skill2', inp)) return
    }
  }

  // 站在層板上向下推（約 0.1 秒）→ 穿下去
  f.downMs = inp.moveY < -0.7 ? f.downMs + dtMs : 0
  if (f.grounded && f.pos[1] > 0.8 && f.downMs > 90 && !slopeAt(getStage().slopes, f.pos[0], 0.3)) { f.dropMs = DROP_THROUGH_MS; f.grounded = false; f.downMs = 0; f.coyoteMs = 0 }

  let vy = lv.y
  const wantJump = inp.pressed.jump || (f.jumpBufferMs ?? 0) > 0
  const coyote = !f.grounded && (f.coyoteMs ?? 0) > 0
  if (wantJump && (f.jumpsLeft > 0 || coyote)) {
    const groundJump = f.grounded || coyote
    vy = JUMP_VEL * jumpMult
    f.jumpsLeft = groundJump ? 1 + extraJumps : Math.max(0, f.jumpsLeft - 1)
    f.jumpBufferMs = 0
    f.coyoteMs = 0
    sfx('jump', groundJump ? 0 : 1)
    addFx({ kind: 'ring', pos: [t.x, t.y - 0.45, 0], color: '#ffffff', ttl: 250, radius: 0.9 })
  }
  if (!f.grounded && inp.moveY < -0.5 && vy < 2) vy = Math.max(vy, -22) - 40 * dt // 快速下墜

  const speed = (f.grounded ? RUN_SPEED : AIR_SPEED) * f.slowFactor * speedMult * ((nishiki[f.id] ?? 0) > 0 ? 1.4 : 1) * ((riding[f.id] ?? 0) > 0 ? 1.35 : 1) * ((tetoPear[f.id] ?? 0) > 0 ? 1.1 + 1.5 * (pearRamp[f.id] ?? 0) : 1)
  const target = inp.moveX * speed
  const accel = f.grounded ? GROUND_ACCEL : inp.moveX !== 0 ? AIR_ACCEL : 4
  const vx = lv.x + clamp(target - lv.x, -accel * dt, accel * dt)
  // 斜坡：站在坡上時速度沿坡面走（上坡不減速、下坡貼地、停下不會滑）
  const sgm = f.grounded && vy <= 1 ? groundSlope(f) : null
  if (sgm && f.pos[1] - HALF - sgm.y < 0.5) vy = vx * sgm.m
  rb.setLinvel({ x: vx, y: vy, z: 0 }, true)
  if (Math.abs(inp.moveX) > 0.2) f.facing = [Math.sign(inp.moveX), 0]
  setFsm(f, !f.grounded ? 'JUMP' : Math.abs(inp.moveX) > 0.1 ? 'RUN' : 'IDLE')
}

function explodeProjectile(p: import('./types').Projectile) {
  sfx('boom')
  const att = store().fighters[p.owner]
  for (const id of queryBall(p.pos, p.explodeRadius)) {
    if (id === p.owner || p.source.hitSet.has(id)) continue
    const tgt = store().fighters[id]
    if (!tgt.alive || tgt.invulnMs > 0) continue
    queueHit(att, tgt, p.source, p.pos)
  }
  hitBallIfOverlap(att, p.source, p.pos, p.explodeRadius)
  hitSummonsIfOverlap(att, p.source, p.pos, p.explodeRadius)
  hitWheelsIfOverlap(att, p.source, p.pos, p.explodeRadius)
  addFx({ kind: 'ring', pos: [...p.pos], color: p.color, ttl: 380, radius: p.explodeRadius })
  addFx({ kind: 'burst', pos: [...p.pos], color: p.color, ttl: 500, count: 26, speed: 8, size: 0.22 })
  if (p.landZone) {
    let zy: number | null = p.pos[1]
    if (p.landZone.peel) zy = peelSurfaceY(p.pos[0], p.pos[1]) // 香蕉皮落到下方最近的地面／層板；下面沒有東西（出界）就不留
    if (zy !== null) { addZone(p.owner, [p.pos[0], zy, 0], p.landZone); sfx('zone') }
  }
  runtime.shake = Math.max(runtime.shake, 0.25)
}

/** (x, y) 正下方最近的可站表面高度（含主地面、層板、斜坡）；允許表面略高於 y（0.6）。找不到回傳 null */
function peelSurfaceY(x: number, y: number): number | null {
  const st = getStage()
  let best: number | null = null
  const take = (sy: number) => { if (sy <= y + 0.6 && (best === null || sy > best)) best = sy }
  if (hasGround(st, x)) take(0)
  for (const pl of st.platforms) {
    const pos = getPlatformPos(pl, runtime.stageTime)
    if (Math.abs(x - pos.x) <= pl.w / 2) take(platformSurfaceY(pl, pos, x))
  }
  const sg = slopeAt(st.slopes, x)
  if (sg) take(sg.y)
  return best
}

function updateProjectiles(dt: number) {
  const dtMs = dt * 1000
  for (const p of [...runtime.projectiles]) {
    p.ttlMs -= dtMs
    if (p.steerable && p.steerable > 0) {
      const inp = latestInputs[p.owner]
      if (inp && Math.hypot(inp.moveX, inp.moveY) > 0.2) {
        const targetAng = Math.atan2(inp.moveY, inp.moveX)
        const curAng = Math.atan2(p.vel[1], p.vel[0])
        const spd = Math.hypot(p.vel[0], p.vel[1]) || 12
        const diff = Math.atan2(Math.sin(targetAng - curAng), Math.cos(targetAng - curAng))
        const step = clamp(diff, -p.steerable * dt, p.steerable * dt)
        const nextAng = curAng + step
        p.vel[0] = Math.cos(nextAng) * spd
        p.vel[1] = Math.sin(nextAng) * spd
      }
    }
    if (p.homing && p.homing > 0) { // 自動追蹤：朝最近的敵人慢慢轉向
      let best: FighterState | null = null, bd = 16
      for (const id of ALL_FIGHTER_IDS) {
        const t = store().fighters[id]
        if (!t || !t.alive || id === p.owner || isAlly(p.owner, id)) continue
        const d = Math.hypot(t.pos[0] - p.pos[0], t.pos[1] + 0.6 - p.pos[1])
        if (d < bd) { bd = d; best = t }
      }
      if (best) {
        const targetAng = Math.atan2(best.pos[1] + 0.6 - p.pos[1], best.pos[0] - p.pos[0])
        const curAng = Math.atan2(p.vel[1], p.vel[0])
        const spd = Math.hypot(p.vel[0], p.vel[1]) || 12
        const diff = Math.atan2(Math.sin(targetAng - curAng), Math.cos(targetAng - curAng))
        const na = curAng + clamp(diff, -p.homing * dt, p.homing * dt)
        p.vel[0] = Math.cos(na) * spd; p.vel[1] = Math.sin(na) * spd
      }
    }
    p.vel[1] += p.gravity * dt
    const prevX = p.pos[0]
    const prevY = p.pos[1]
    const dx = p.vel[0] * dt
    const dy = p.vel[1] * dt
    p.pos = [prevX + dx, prevY + dy, 0]
    p.traveled = (p.traveled ?? 0) + Math.hypot(dx, dy)
    const outOfRange = p.traveled >= (p.maxRange ?? 11) && !(Math.abs(p.vel[0]) < 0.5 && p.vel[1] < 0)
    p.trailMs -= dtMs
    if (p.trailMs <= 0 && p.radius >= 0.4) {
      p.trailMs = 50
      addFx({ kind: 'afterimage', pos: [...p.pos], color: p.color, ttl: 260, shape: 'sphere', size: p.radius * 1.6 })
    }
    let consumed = false
    let exploded = false
    if (hitBallIfOverlap(store().fighters[p.owner], p.source, p.pos, p.radius) && !p.pierce) consumed = true
    if (!consumed && hitSummonsIfOverlap(store().fighters[p.owner], p.source, p.pos, p.radius) && !p.pierce) consumed = true
    hitWheelsIfOverlap(store().fighters[p.owner], p.source, p.pos, p.radius)
    for (const id of consumed ? [] : queryBall(p.pos, p.radius)) {
      if (isAlly(p.owner, id) || p.source.hitSet.has(id)) continue
      const tgt = store().fighters[id]
      const att = store().fighters[p.owner]
      if (tgt.alive && (tgt.reflectMs ?? 0) > 0) {
        p.owner = tgt.id
        p.vel[0] *= -1.4
        p.vel[1] *= -1.1
        p.source.hitSet.clear()
        p.source.dmgMult *= 1.4
        p.color = '#38bdf8'
        sfx('perfect')
        addFx({ kind: 'ring', pos: [...tgt.pos], color: '#38bdf8', ttl: 260, radius: 1.7, plane: 'vertical' })
        break
      }
      if (!tgt.alive || tgt.invulnMs > 0) continue
      if (p.explodeRadius > 0) { exploded = true; consumed = true; break }
      queueHit(att, tgt, p.source, p.pos)
      if (!p.pierce) { consumed = true; break }
    }
    // 碰撞場地主體與立體建築牆面（solids），含子步進檢測避免高速穿透（僅大招貫穿奧義不擋牆）
    const stage = getStage()
    if (!consumed && !p.source.def.requiresUlt) {
      let hitWall = false
      for (let step = 1; step <= 3 && !hitWall; step++) {
        const t = step / 3
        const cx = prevX + dx * t
        const cy = prevY + dy * t
        const sl = slopeAt(stage.slopes, cx)
        if (sl && cy <= sl.y + p.radius * 0.3) {
          p.pos = [cx, cy, 0]
          hitWall = true
        } else if (stage.solids?.some((s) => Math.abs(cx - s.x) <= s.w / 2 + p.radius * 0.55 && Math.abs(cy - (s.y + s.h / 2)) <= s.h / 2 + p.radius * 0.55)) {
          p.pos = [cx, cy, 0]
          hitWall = true
        } else if (Math.abs(cx) <= stage.half.x + p.radius * 0.35 && hasGround(stage, cx) && cy <= 0.05 && cy >= -stage.half.y * 2 - 0.8) {
          p.pos = [cx, cy, 0]
          hitWall = true
        }
      }
      if (hitWall) {
        consumed = true
        if (p.explodeRadius > 0) exploded = true
      }
    }
    if (!consumed && p.gravity !== 0 && p.vel[1] < 0 && p.pos[1] <= p.radius && Math.abs(p.pos[0]) <= stage.half.x && hasGround(stage, p.pos[0])) { consumed = true; exploded = true }
    if (!consumed && outOfRange) { consumed = true; if (p.explodeRadius > 0) exploded = true }
    if (!consumed && p.ttlMs <= 0 && p.explodeRadius > 0) { consumed = true; exploded = true }
    if (exploded && p.explodeRadius > 0) explodeProjectile(p)
    else if (consumed) addFx({ kind: 'burst', pos: [...p.pos], color: p.color, ttl: 400, count: 16, speed: 6, size: 0.18 })
    const blast = stage.blast ?? BLAST
    if (consumed || p.ttlMs <= 0 || Math.abs(p.pos[0]) > blast.x || p.pos[1] < blast.minY || p.pos[1] > blast.maxY) removeProjectile(p.id)
  }
}

function updateZones(dt: number) {
  const fs = store().fighters
  for (const z of [...runtime.zones]) {
    z.ttlMs -= dt * 1000
    if (z.ttlMs <= 0) { removeZone(z.id); continue }
    if (z.peel) { // 香蕉皮：敵人踩到 → 滑倒飛起來（吃傷害＋短暫硬直），香蕉皮用掉就消失
      for (const id of getActiveFighterIds()) {
        const f = fs[id]
        if (isAlly(z.owner, id) || !f.alive || f.fsm === 'LEDGE' || f.invulnMs > 0) continue
        if (Math.abs(f.pos[0] - z.pos[0]) > 0.8 || f.pos[1] - z.pos[1] > 1.4 || f.pos[1] - z.pos[1] < -0.9) continue
        const rb = runtime.bodies[id]
        if (!rb) continue
        const dir = Math.sign(f.pos[0] - z.pos[0]) || f.facing[0] || 1
        f.damage = Math.min(MAX_DAMAGE, f.damage + 9)
        f.lastHitBy = z.owner
        f.hitstunMs = 700
        f.flashMs = 160
        setFsm(f, 'HITSTUN')
        rb.setLinvel({ x: dir * 7, y: 10.5, z: 0 }, true)
        addFx({ kind: 'text', pos: [f.pos[0], f.pos[1] + 0.9, 0], color: '#fde047', ttl: 700, size: 1.2, text: '🍌💥' })
        addFx({ kind: 'burst', pos: [z.pos[0], z.pos[1] + 0.2, 0], color: '#fde047', ttl: 420, count: 14, speed: 6, size: 0.16 })
        sfx('hit', 0.5)
        removeZone(z.id)
        break
      }
      continue
    }
    if (!z.damagePerSec && !z.pull) continue
    for (const id of getActiveFighterIds()) {
      const f = fs[id]
      if (isAlly(z.owner, id) || !f.alive || f.fsm === 'LEDGE') continue
      if (Math.abs(f.pos[0] - z.pos[0]) >= z.radius || Math.abs(f.pos[1] - z.pos[1]) >= 3) continue
      if (z.damagePerSec && f.invulnMs <= 0) {
        f.damage = Math.min(MAX_DAMAGE, f.damage + z.damagePerSec * dt)
        f.flashMs = Math.max(f.flashMs, 40)
      }
      if (z.pull) {
        const rb = runtime.bodies[id]
        const v = rb?.linvel()
        if (rb && v) rb.setLinvel({ x: v.x + Math.sign(z.pos[0] - f.pos[0]) * z.pull * dt, y: v.y, z: 0 }, true)
      }
    }
  }
}

function updateSummons(dt: number) {
  const fs = store().fighters
  const dtMs = dt * 1000
  for (const s of [...runtime.summons]) {
    const owner = fs[s.owner]
    s.ttlMs -= dtMs
    s.flashMs = Math.max(0, s.flashMs - dtMs)
    if (!owner?.alive || s.ttlMs <= 0) {
      addFx({ kind: 'burst', pos: [...s.pos], color: s.color, ttl: 260, count: 10, speed: 4.5, size: 0.14 })
      removeSummon(s.id)
      continue
    }

    if (s.hitstunMs > 0) {
      s.hitstunMs = Math.max(0, s.hitstunMs - dtMs)
      s.vel[1] -= 18 * dt
      s.vel[0] *= Math.max(0, 1 - 1.1 * dt)
      s.pos[0] += s.vel[0] * dt
      s.pos[1] += s.vel[1] * dt
      const blast = getStage().blast ?? BLAST
      if (Math.abs(s.pos[0]) > blast.x || s.pos[1] < blast.minY || s.pos[1] > blast.maxY) {
        addFx({ kind: 'ring', pos: [...s.pos], color: '#ef4444', ttl: 380, radius: 2.2, plane: 'vertical' })
        addFx({ kind: 'burst', pos: [...s.pos], color: s.color, ttl: 340, count: 18, speed: 7, size: 0.2 })
        sfx('ko')
        removeSummon(s.id)
      }
      continue
    }

    const target = nearestEnemyOf(s.owner)
    const bob = Math.sin(runtime.stageTime * 4 + s.id) * 0.22
    let goalX = owner.pos[0] - owner.facing[0] * 1.15
    let goalY = owner.pos[1] + 1.4 + bob

    if (s.behavior === 'shoot') {
      goalX = owner.pos[0] + owner.facing[0] * 0.9
      goalY = owner.pos[1] + 1.55 + bob
    } else if (s.behavior === 'chase' && target) {
      goalX = target.pos[0]
      goalY = target.pos[1] + 0.35 + bob * 0.6
    } else if (s.behavior === 'orbit' && target) {
      const dxT = target.pos[0] - owner.pos[0]
      const dyT = target.pos[1] - owner.pos[1]
      if (Math.hypot(dxT, dyT) < 3.4) {
        goalX = target.pos[0]
        goalY = target.pos[1] + 0.3
      }
    }

    const dx = goalX - s.pos[0]
    const dy = goalY - s.pos[1]
    const distGoal = Math.hypot(dx, dy) || 1
    const moveSpd = Math.min(s.speed, distGoal * 8)
    s.vel[0] = (dx / distGoal) * moveSpd
    s.vel[1] = (dy / distGoal) * moveSpd
    s.pos[0] += s.vel[0] * dt
    s.pos[1] += s.vel[1] * dt

    s.fireCdMs -= dtMs
    if (s.fireCdMs > 0 || !target || !target.alive || target.invulnMs > 0) continue

    const tx = target.pos[0] - s.pos[0]
    const ty = target.pos[1] - s.pos[1]
    const distTarget = Math.hypot(tx, ty)

    if (s.behavior === 'shoot') {
      if (distTarget <= 13 && distTarget > 0.1) {
        const pSpd = 18
        addProjectile({
          owner: s.owner,
          pos: [...s.pos],
          vel: [(tx / distTarget) * pSpd, (ty / distTarget) * pSpd, 0],
          radius: 0.28,
          ttlMs: 950,
          pierce: false,
          color: s.color,
          maxRange: 13.5,
          source: { def: s.source.def, hitSet: new Set(), kbMult: s.source.kbMult, dmgMult: s.source.dmgMult },
        })
        addFx({ kind: 'ring', pos: [...s.pos], color: s.color, ttl: 180, radius: 0.75, plane: 'vertical' })
        s.fireCdMs = s.fireIntervalMs
      }
    } else if (distTarget <= s.radius + 0.9) {
      s.source.hitSet.clear()
      queueHit(owner, target, s.source, s.pos)
      addFx({ kind: 'burst', pos: [...s.pos], color: s.color, ttl: 260, count: 12, speed: 5.5, size: 0.16 })
      if (s.explodeOnHit) {
        addFx({ kind: 'ring', pos: [...s.pos], color: s.color, ttl: 320, radius: 1.9, plane: 'vertical' })
        sfx('boom')
        removeSummon(s.id)
      } else {
        s.fireCdMs = s.fireIntervalMs
      }
    }
  }
}

// 笛絲卡菈絲 Iskandar 模式：魔力滿後 Iskandar 自動現身（持續到模式結束），並定時自動射落最近的敵人
const iskTimers: Record<string, { fx: number; shot: number }> = {}
const iskFx: Record<string, (typeof runtime.fx)[number] | undefined> = {}
function stepIskandar(dt: number, fighters: Record<FighterId, FighterState>) {
  const dtMs = dt * 1000
  for (const id of ALL_FIGHTER_IDS) {
    const f = fighters[id]
    const m = getMechanic(id)
    if (!f || !m || f.character !== 'desscaras') continue
    if (!f.alive && iskFx[id]) { removeFx(iskFx[id]!.id); iskFx[id] = undefined }
    if (!f.alive) continue
    const t = (iskTimers[id] ??= { fx: 0, shot: 800 })
    if (m.activeMs <= 0) {
      t.shot = 800; m.callReady = false
      const it = iskFx[id]
      if (it) { removeFx(it.id); iskFx[id] = undefined }
      continue
    }
    if (m.callReady) {
      m.callReady = false
      addFx({ kind: 'ring', pos: [f.pos[0], f.pos[1], 0], color: '#f5f3ff', ttl: 520, radius: 3.4, plane: 'vertical' })
      addFx({ kind: 'burst', pos: [f.pos[0], f.pos[1], 0], color: '#ffffff', ttl: 520, count: 28, speed: 9, size: 0.2 })
      sfx('boom')
    }
    // Iskandar 跟在玩家身後飄行（一個持續存在的實體，每幀平滑跟隨，不會消失再出現）
    const goal: Vec3 = [f.pos[0] - f.facing[0] * 1.1, f.pos[1] + 1.0, 0]
    let item = iskFx[id]
    if (!item || !runtime.fx.includes(item)) {
      addFx({ kind: 'summon', model: 'frillGiant', pos: [...goal], color: '#e9d5ff', ttl: 1e9, size: 0.7, dir: f.facing[0] }, false)
      item = runtime.fx[runtime.fx.length - 1]
      iskFx[id] = item
    } else {
      const k = Math.min(1, dt * 5)
      item.pos = [item.pos[0] + (goal[0] - item.pos[0]) * k, item.pos[1] + (goal[1] - item.pos[1]) * k, 0]
    }
    t.shot -= dtMs
    const tgt = nearestEnemyOf(id)
    const def = getSkill('desscaras.s1')
    if (t.shot <= 0 && tgt && def) {
      t.shot = 1700
      drainIskandar(id, 6)
      const dx = tgt.pos[0] - f.pos[0], dy = tgt.pos[1] - f.pos[1]
      const d = Math.hypot(dx, dy) || 1
      const from: Vec3 = [f.pos[0] - f.facing[0] * 1.5, f.pos[1] + 1.8, 0]
      const vx = tgt.pos[0] - from[0], vy = tgt.pos[1] - from[1]
      const vd = Math.hypot(vx, vy) || 1
      void d; void dx; void dy
      addProjectile({
        owner: id, pos: from, vel: [(vx / vd) * 26, (vy / vd) * 26, 0], radius: 0.55, ttlMs: 900, pierce: true, color: '#f5f3ff', maxRange: 24,
        source: { def: { ...def, name: 'Iskandar・射落', damage: 9, knockback: { dir: [0.6, 0.5, 0], base: 9, scaling: 10 } }, hitSet: new Set(), kbMult: 1.1, dmgMult: 1.2 },
      })
      addFx({ kind: 'beam', pos: from, yaw: Math.atan2(vx, 0.0001) >= 0 ? Math.PI / 2 : -Math.PI / 2, length: 5, radius: 0.3, color: '#f5f3ff', ttl: 200 })
    }
  }
}

// 籠龜（Tortle）：有重力、會往下掉；碰到敵人就把對方關在籠裡（人在龜背的竹籠裡面），一起往下掉，落地或被掙脫就解除
interface TortleEnt { owner: FighterId; pos: Vec3; vel: Vec3; caught: FighterId | null; ttlMs: number; fx: (typeof runtime.fx)[number] }
const tortles: TortleEnt[] = []
// 今汐騎龍：騎乘期間，歲主龍跟在她身下（她坐在龍背上），龍頭會撞傷前方的敵人
const rideFx: Partial<Record<FighterId, (typeof runtime.fx)[number]>> = {}
const rideHit: Partial<Record<FighterId, number>> = {}
const spiritFxT: Record<string, number> = {}
const spiritHitT: Record<string, number> = {}
/** 瑠璃的鬼火：身邊環繞四團鬼火，靠近的敵人會被燒到；時間到就熄滅 */
function stepSpirit(dt: number, fighters: Record<FighterId, FighterState>) {
  const dtMs = dt * 1000
  // 漣伯理的「藏」條集滿：自動從亞空間抽一件東西（大獎＝妖刀）
  for (const id of ALL_FIGHTER_IDS) {
    const f0 = fighters[id]
    const m0 = getMechanic(id)
    if (!f0 || !f0.alive || f0.character !== 'hakuri' || !m0 || m0.gauge < 99.5) continue
    // 藏條集滿：立刻抽取並換上新武器（不受出招、硬直狀態影響），再視情況順便使用一次
    m0.gauge = 0
    const { pl, promoted } = drawWeapon(id)
    const look = zouLast[id]
    const col = promoted ? '#fde047' : look?.color ?? pl.color
    addFx({ kind: 'text', pos: [f0.pos[0], f0.pos[1] + 1.8, 0], color: col, ttl: promoted ? 1600 : 1100, text: `${look?.emoji ?? pl.emoji} ${pl.name}` })
    addFx({ kind: 'ring', pos: [f0.pos[0], f0.pos[1] + 0.3, 0], color: promoted ? '#fde047' : '#7dd3fc', ttl: 420, radius: promoted ? 2.4 : 1.8, plane: 'vertical' })
    if (promoted) addFx({ kind: 'burst', pos: [...f0.pos], color: '#fde047', ttl: 600, count: 30, speed: 8, size: 0.16 })
    sfx('ultStart')
  }
  // 雷電將軍：雷罰惡曜之眼（出手時引來雷光協同攻擊）與夢想一心（刀刃狀態：免疫感電）
  for (const id of ALL_FIGHTER_IDS) {
    const fr = fighters[id]
    if (!fr || !fr.alive) { raidenEye[id] = 0; raidenBlade[id] = 0; continue }
    if ((raidenBlade[id] ?? 0) > 0) {
      raidenBlade[id] -= dtMs
      if (fr.statusKind === 'shock') { fr.statusKind = null; fr.statusMs = 0 }
    }
    if ((raidenEye[id] ?? 0) > 0) {
      raidenEye[id] -= dtMs
      // 惡曜之眼持續期間：身後的紫環跟著她，每 0.35 秒重畫一次
      raidenZap[id] = Math.max(0, (raidenZap[id] ?? 0) - dtMs) // 紫環改由 3D 元件（RaidenEyeRing）常駐顯示
      spiritHitT[id + 'eye'] = (spiritHitT[id + 'eye'] ?? 0) - dtMs
      // 只要自己最近有打中人（連段計時中），每 0.9 秒對最近的敵人落下一道協同雷擊
      if (spiritHitT[id + 'eye'] <= 0 && fr.comboTimerMs > 0) {
        const def = getSkill('raiden.s2')
        let best: FighterState | null = null
        for (const oid of ALL_FIGHTER_IDS) {
          const t = fighters[oid]
          if (!t || !t.alive || oid === id || isAlly(id, oid) || t.invulnMs > 0) continue
          if (Math.hypot(t.pos[0] - fr.pos[0], t.pos[1] - fr.pos[1]) > 11) continue
          if (!best || Math.hypot(t.pos[0] - fr.pos[0], t.pos[1] - fr.pos[1]) < Math.hypot(best.pos[0] - fr.pos[0], best.pos[1] - fr.pos[1])) best = t
        }
        if (best && def) {
          spiritHitT[id + 'eye'] = 900
          raidenZap[id] = 300
          queueHit(fr, best, { def, hitSet: new Set(), kbMult: 0.6, dmgMult: 0.7 }, [best.pos[0], best.pos[1], 0])
          addFx({ kind: 'pillar', pos: [best.pos[0], best.pos[1], 0], color: '#e9d5ff', ttl: 300, radius: 0.8 })
          addFx({ kind: 'burst', pos: [best.pos[0], best.pos[1], 0], color: '#a855f7', ttl: 360, count: 10, speed: 5, size: 0.14 })
        }
      }
    }
  }
  for (const id of ALL_FIGHTER_IDS) {
    // 隆的電刃練氣：帶電期間身上跳電光，時間到或死亡就消失
    const dj = denjin[id] ?? 0
    if (dj > 0) {
      const fj = fighters[id]
      if (!fj || !fj.alive) denjin[id] = 0
      else {
        denjin[id] = dj - dtMs
        spiritFxT[id + 'dj'] = (spiritFxT[id + 'dj'] ?? 0) - dtMs
        if (spiritFxT[id + 'dj'] <= 0) {
          spiritFxT[id + 'dj'] = 90
          addFx({ kind: 'burst', pos: [fj.pos[0] + (Math.random() - 0.5) * 1.1, fj.pos[1] + (Math.random() - 0.4) * 1.2, 0], color: Math.random() < 0.5 ? '#7dd3fc' : '#e0f2fe', ttl: 220, count: 2, speed: 3, size: 0.09 })
        }
      }
    }
    const left = spirit[id] ?? 0
    if (left <= 0) continue
    const f = fighters[id]
    if (!f || !f.alive) { spirit[id] = 0; continue }
    spirit[id] = left - dtMs
    if (spirit[id] <= 0) { addFx({ kind: 'text', pos: [f.pos[0], f.pos[1] + 1.3, 0], color: '#94a3b8', ttl: 800, text: '💨' }); continue }
    const flick = spirit[id] < 2500 && Math.floor(spirit[id] / 150) % 2 === 0 // 快熄滅時閃爍
    spiritFxT[id] = (spiritFxT[id] ?? 0) - dtMs
    if (spiritFxT[id] <= 0 && !flick) {
      spiritFxT[id] = 55
      const t = runtime.stageTime * 2.6
      for (let k = 0; k < 4; k++) {
        const a = t + (k * Math.PI) / 2
        const pos: Vec3 = [f.pos[0] + Math.cos(a) * 1.25, f.pos[1] + Math.sin(a) * 0.55 + 0.1, 0]
        addFx({ kind: 'afterimage', pos, color: k % 2 ? '#67e8f9' : '#a78bfa', ttl: 150, shape: 'sphere', size: 0.34 })
      }
      if (Math.random() < 0.5) addFx({ kind: 'burst', pos: [f.pos[0] + (Math.random() - 0.5) * 1.8, f.pos[1] + (Math.random() - 0.3), 0], color: '#bae6fd', ttl: 300, count: 2, speed: 1.5, size: 0.1 })
    }
    spiritHitT[id] = (spiritHitT[id] ?? 0) - dtMs
    if (spiritHitT[id] <= 0) {
      const def = getSkill('ruri.a1')
      if (!def) continue
      for (const oid of ALL_FIGHTER_IDS) {
        const t = fighters[oid]
        if (!t || !t.alive || oid === id || isAlly(id, oid) || t.invulnMs > 0) continue
        if (Math.hypot(t.pos[0] - f.pos[0], (t.pos[1] - f.pos[1]) * 1.2) > 1.7) continue
        spiritHitT[id] = 600
        queueHit(f, t, { def, hitSet: new Set(), kbMult: 0.5, dmgMult: 0.4 }, [t.pos[0], t.pos[1], 0])
        addFx({ kind: 'burst', pos: [t.pos[0], t.pos[1], 0], color: '#67e8f9', ttl: 300, count: 8, speed: 4, size: 0.14 })
      }
    }
  }
}
function stepRiders(dt: number, fighters: Record<FighterId, FighterState>) {
  const dtMs = dt * 1000
  for (const id of ALL_FIGHTER_IDS) {
    const f = fighters[id]
    const left = riding[id] ?? 0
    let it = rideFx[id]
    if (!f || !f.alive || left <= 0) {
      if (it) { removeFx(it.id); rideFx[id] = undefined }
      if (left > 0 && (!f || !f.alive)) riding[id] = 0
      continue
    }
    riding[id] = left - dtMs
    const fx = f.facing[0] >= 0 ? 1 : -1
    if (!it || !runtime.fx.includes(it)) {
      addFx({ kind: 'summon', model: 'loong', pos: [f.pos[0], f.pos[1] - 0.65, 0], color: '#fde047', ttl: 1e9, size: 1.25, dir: fx }, false)
      it = runtime.fx[runtime.fx.length - 1]; rideFx[id] = it
      addFx({ kind: 'ring', pos: [f.pos[0], f.pos[1], 0], color: '#fde047', ttl: 420, radius: 2.4, plane: 'vertical' })
    }
    it.pos = [f.pos[0] - fx * 0.9, f.pos[1] - 0.7, 0]
    it.dir = fx
    // 龍頭撞擊：每 0.38 秒對前方的敵人造成一次傷害
    rideHit[id] = (rideHit[id] ?? 0) - dtMs
    if ((rideHit[id] ?? 0) <= 0) {
      const def = getSkill('jinhsi.side')
      const hx = f.pos[0] + fx * 2.0, hy = f.pos[1] - 0.4
      if (def) for (const oid of ALL_FIGHTER_IDS) {
        const t = fighters[oid]
        if (!t || !t.alive || oid === id || isAlly(id, oid) || t.invulnMs > 0) continue
        if (Math.hypot(t.pos[0] - hx, t.pos[1] - hy) > 2.0) continue
        rideHit[id] = 380
        queueHit(f, t, { def, hitSet: new Set(), kbMult: 0.8, dmgMult: 0.55 }, [hx, hy, 0])
        addFx({ kind: 'burst', pos: [hx, hy, 0], color: '#fde047', ttl: 300, count: 10, speed: 6, size: 0.16 })
      }
    }
  }
}
interface FallingBell { owner: FighterId; pos: Vec3; vy: number; fx: (typeof runtime.fx)[number] }
const fallingBells: FallingBell[] = []
function stepFallingBells(dt: number) {
  while (bellQueue.length) {
    const q = bellQueue.shift()!
    addFx({ kind: 'summon', model: 'dingdong', pos: [...q.pos], color: '#facc15', ttl: 1e9, size: 1.1, dir: 1 }, false)
    fallingBells.push({ owner: q.owner, pos: [...q.pos], vy: -3, fx: runtime.fx[runtime.fx.length - 1] })
  }
  const fs = store().fighters
  const st = getStage()
  for (let i = fallingBells.length - 1; i >= 0; i--) {
    const B = fallingBells[i]
    const owner = fs[B.owner]
    const prevY = B.pos[1]
    B.vy -= 24 * dt
    B.pos[1] += B.vy * dt
    B.fx.pos = [B.pos[0], B.pos[1], 0]
    let gone = !runtime.fx.includes(B.fx) || B.pos[1] < (st.blast?.minY ?? -14)
    // 罩人：碰到敵人就把他罩住（之後由 bells 跟著，直到困住結束）
    if (!gone && owner) {
      for (const id of ALL_FIGHTER_IDS) {
        const tgt = fs[id]
        if (!tgt || !tgt.alive || id === B.owner || tgt.invulnMs > 0 || isAlly(B.owner, id)) continue
        if (Math.abs(tgt.pos[0] - B.pos[0]) > 1.3 || tgt.pos[1] < B.pos[1] - 1.4 || tgt.pos[1] > B.pos[1] + 0.9) continue
        const def = getSkill('desscaras.down')
        if (!def) continue
        queueHit(owner, tgt, { def, hitSet: new Set(), kbMult: 1, dmgMult: 1 }, [tgt.pos[0], tgt.pos[1], 0])
        gone = true
        break
      }
    }
    // 碰到地板（主場地或層板上緣）才消失
    if (!gone) {
      const bottom = B.pos[1] - 0.6
      let floor = Math.abs(B.pos[0]) < st.half.x && hasGround(st, B.pos[0]) && prevY - 0.6 >= 0.4 && bottom <= 0.5
      if (!floor) {
        for (const p of st.platforms) {
          const pp = getPlatformPos(p, runtime.stageTime)
          const px = Array.isArray(pp) ? pp[0] : (pp as { x: number }).x
          const py = Array.isArray(pp) ? pp[1] : (pp as { y: number }).y
          if (Math.abs(B.pos[0] - px) < p.w / 2 + 0.2 && prevY - 0.6 >= py - 0.1 && bottom <= py) { floor = true; break }
        }
      }
      if (floor) {
        gone = true
        addFx({ kind: 'ring', pos: [B.pos[0], bottom + 0.1, 0], color: '#e7e5e4', ttl: 420, radius: 2.6 })
        addFx({ kind: 'burst', pos: [B.pos[0], bottom + 0.2, 0], color: '#e7e5e4', ttl: 420, count: 18, speed: 7, size: 0.18 })
        runtime.shake = Math.max(runtime.shake, 0.4)
        sfx('boom')
      }
    }
    if (gone) { removeFx(B.fx.id); fallingBells.splice(i, 1) }
  }
}
function stepTortles(dt: number) {
  const dtMs = dt * 1000
  stepFallingBells(dt)
  for (const id of Object.keys(bells) as FighterId[]) { // 象鐘：跟著被罩住的人，對方脫困／死亡就消失
    const b = bells[id]!, v = store().fighters[id]
    if (!v || !v.alive || v.fsm !== 'HITSTUN' || v.hitstunMs <= 0 || !runtime.fx.includes(b)) {
      removeFx(b.id); delete bells[id]
      if (v) addFx({ kind: 'ring', pos: [v.pos[0], v.pos[1] + 0.9, 0], color: '#fde68a', ttl: 360, radius: 2 })
      continue
    }
    b.pos = [v.pos[0], v.pos[1] + 0.9, 0]
  }
  while (tortleQueue.length) {
    const q = tortleQueue.shift()!
    addFx({ kind: 'summon', model: 'tortle', pos: [...q.pos], color: '#d6c9a3', ttl: 1e9, size: 1.0, dir: 1 }, false)
    tortles.push({ owner: q.owner, pos: [...q.pos], vel: [...q.vel], caught: null, ttlMs: 4200, fx: runtime.fx[runtime.fx.length - 1] })
  }
  const fs = store().fighters
  for (let i = tortles.length - 1; i >= 0; i--) {
    const T = tortles[i]
    T.ttlMs -= dtMs
    if (!T.caught) {
      T.vel[1] -= 30 * dt
      T.pos[0] += T.vel[0] * dt
      T.pos[1] += T.vel[1] * dt
    }
    T.fx.pos = [T.pos[0], T.pos[1], 0]
    const cap = T.caught ? fs[T.caught] : null
    const st = getStage()
    const overGround = Math.abs(T.pos[0]) < st.half.x && hasGround(st, T.pos[0])
    let done = T.ttlMs <= 0 || T.pos[1] < (st.blast?.minY ?? -14)
    if (T.caught) {
      if (!cap || !cap.alive) done = true
      else {
        // 被籠龜罩到：不會被鎖住，但移動變慢；籠龜跟在對方身上，約 1 秒後消失
        T.pos[0] = cap.pos[0]; T.pos[1] = cap.pos[1] - 0.9
        tortleSlow[cap.id] = 160
      }
    } else {
      const owner = fs[T.owner]
      for (const id of ALL_FIGHTER_IDS) {
        const tgt = fs[id]
        if (!tgt || !tgt.alive || id === T.owner || tgt.invulnMs > 0 || (owner && isAlly(owner.id, id))) continue
        if (Math.hypot(tgt.pos[0] - T.pos[0], tgt.pos[1] - (T.pos[1] + 0.9)) > 1.45) continue
        const def = getSkill('desscaras.up')
        if (owner && def) queueHit(owner, tgt, { def: { ...def, knockback: { dir: [0, 0.1, 0.1], base: 1.5, scaling: 0.5, hitstunMs: 120 } }, hitSet: new Set(), kbMult: 1, dmgMult: 1 }, [tgt.pos[0], tgt.pos[1], 0])
        T.caught = id
        T.vel[0] = 0
        T.ttlMs = 1000 // 困住時間 1 秒
        addFx({ kind: 'ring', pos: [T.pos[0], T.pos[1] + 0.9, 0], color: '#d6c9a3', ttl: 320, radius: 1.8 })
        sfx('block')
        break
      }
    }
    // 落到地面就停下、解除
    if (!done && !T.caught && overGround && T.pos[1] <= 1.0 && T.vel[1] < 0) {
      done = true
      addFx({ kind: 'ring', pos: [T.pos[0], 0.3, 0], color: '#d6c9a3', ttl: 420, radius: 2.4 })
      addFx({ kind: 'burst', pos: [T.pos[0], 0.4, 0], color: '#d6c9a3', ttl: 420, count: 18, speed: 7, size: 0.18 })
      runtime.shake = Math.max(runtime.shake, 0.4)
    }
    if (done) {
      removeFx(T.fx.id)
      tortles.splice(i, 1)
    }
  }
}

let uiTimer = 0
function publishUi(dt: number, force = false) {
  uiTimer -= dt
  if (uiTimer > 0 && !force) return
  uiTimer = 0.08
  const { fighters, ui } = store()
  const next = {} as Record<FighterId, UiFighter>
  for (const id of ALL_FIGHTER_IDS) {
    const f = fighters[id]
    const c = CHARACTERS[f.character]
    next[id] = {
      name: c.name, color: c.color, damage: Math.round(f.damage), stocks: f.stocks,
      energy: Math.round(f.energy), shield: Math.round(f.shield), fsm: f.fsm,
      charge: f.skill?.chargeRatio ?? 0, ultReady: f.ultReady,
      combo: f.comboCount, stats: { ...f.stats, damageDealt: Math.round(f.stats.damageDealt), damageTaken: Math.round(f.stats.damageTaken) },
      slots: (['attack', 'skill1', 'skill2', 'ult'] as SkillSlot[]).flatMap((slot) => {
        const d = getSkill(c.loadout[slot])
        if (!d) return []
        const cd = d.cooldownMs ? (f.cooldowns[d.id] ?? 0) / (d.cooldownMs * COOLDOWN_SCALE) : 0
        return [{ slot, name: d.name, cd, cost: 0, locked: !!d.requiresUlt && !f.ultReady }]
      }),
    }
  }
  void ui
  store().publishUi(next)
}

// 計時賽：倒數、時間到判勝負；平手 → Sudden Death（只留平手的人，全員 300%、1 命）
let timeLocal: number | null = null
function stepMatchTimer(dt: number) {
  const st = store()
  if (!st.timedMode || st.matchTimeLeft == null || st.gameFinish || st.countdown) return
  // 倒數用本地的小數秒計算，store 只在「整數秒改變」時更新（避免每幀重新渲染 HUD）
  if (timeLocal == null || Math.ceil(timeLocal) !== st.matchTimeLeft) timeLocal = st.matchTimeLeft
  timeLocal -= dt
  const sec = Math.ceil(Math.max(0, timeLocal))
  if (sec !== st.matchTimeLeft) st.setMatchTimeLeft(sec)
  if (timeLocal > 0) return
  timeLocal = null
  const ids = getActiveFighterIds()
  const fs = st.fighters
  const net = (id: FighterId) => fs[id].stats.kos - (st.stockCount - fs[id].stocks)
  const grp = (id: FighterId) => (st.teamMode ? `t${st.teams[id]}` : id)
  const score: Record<string, number> = {}
  for (const id of ids) if (fs[id].stocks > 0) score[grp(id)] = (score[grp(id)] ?? 0) + net(id)
  const top = Math.max(...Object.values(score))
  const leaders = Object.keys(score).filter((g) => score[g] === top)
  if (leaders.length === 1) {
    const members = ids.filter((id) => grp(id) === leaders[0] && fs[id].stocks > 0)
    const winId = members.sort((a, b) => net(b) - net(a))[0]
    st.setMatchTimeLeft(null)
    publishUi(0, true)
    st.triggerGameFinish(winId, fs[winId].pos[0], fs[winId].pos[1])
    broadcastNetEvent({ kind: 'gameFinish', winner: winId, x: fs[winId].pos[0], y: fs[winId].pos[1] })
    sfx('perfect')
    return
  }
  // 平手 → Sudden Death：平手的人全員 300%、只剩 1 命；其他人淘汰
  for (const id of ids) {
    const f = fs[id]
    if (leaders.includes(grp(id)) && f.stocks > 0) { f.stocks = 1; f.damage = 300 }
    else if (f.stocks > 0 || f.alive) {
      if (f.skill) endSkill(f)
      f.stocks = 0; f.alive = false; f.respawnMs = 999999
      runtime.bodies[id]?.setEnabled(false)
    }
  }
  st.setMatchTimeLeft(null)
  st.setTimeoutSD(true)
  addFx({ kind: 'text', pos: [0, 7, 0], color: '#ef4444', ttl: 2400, size: 2.2, text: 'SUDDEN DEATH' })
  sfx('boom')
  runtime.shake = 1
  publishUi(0, true)
}

export function stepSimulation(rawDt: number) {
  const s = store()
  if (s.paused || s.phase !== 'playing') stopAllRumble()
  if (s.paused) { // 暫停：整個模擬凍結（「GAME!!!」結束演出的倒數也要一起停住，不然放開暫停時會立刻跳到結算）
    if (s.gameFinish) useGameStore.setState({ gameFinish: { ...s.gameFinish, until: s.gameFinish.until + rawDt * 1000 } })
    return
  }
  if (s.ultCutin && performance.now() < s.ultCutin.until) return // 大招特寫動畫期間凍結全場動作
  let dt = Math.min(rawDt, 1 / 30)
  let slow = 1
  if (s.gameFinish) {
    if (useNetStore.getState().role !== 'guest' && performance.now() >= s.gameFinish.until) {
      s.endMatch(s.gameFinish.winner)
      broadcastStateIfHost(true)
      return
    }
    slow = 0.22 // 結束瞬間慢動作演出
  }
  dt *= slow
  // 物理引擎（Rapier）預設用真實時間推進，只縮 dt 的話角色實際飛行速度不會變慢：把倍率交給 SimLoop，讓物理也用縮小的時間步長
  if (s.slowMo !== slow) useGameStore.setState({ slowMo: slow })
  runtime.gameMs += dt * 1000
  runtime.hitstopMs = Math.max(0, runtime.hitstopMs - dt * 1000)
  stepPlatforms(dt)
  if (debugKeys.toggle) { debugKeys.toggle = false; store().toggleDebug() }
  if (debugKeys.giveUlt) { debugKeys.giveUlt = false; for (const id of getActiveFighterIds()) s.fighters[id].ultReady = true }
  for (const d of runtime.debugSpheres) d.ttl -= dt * 1000
  runtime.debugSpheres = runtime.debugSpheres.filter((d) => d.ttl > 0)
  runtime.shake *= Math.pow(0.001, dt) // 指數衰減
  if (s.phase !== 'playing') { ballTimer = 0; ballCooldown = 0; pending = []; ledgeOwner['-1'] = null; ledgeOwner['1'] = null; publishUi(dt); return }
  if (s.countdown === '3' || s.countdown === '2' || s.countdown === '1') {
    for (const id of getActiveFighterIds()) {
      const f = s.fighters[id]
      if (!f.alive && f.firstSpawn) respawn(f)
    }
    publishUi(dt)
    return
  }
  if (useNetStore.getState().role === 'guest') {
    sendGuestInput(readInput('p1'))
    smoothGuestFighters(dt)
    publishUi(dt)
    return
  }
  stepMatchTimer(dt)
  for (const id of getActiveFighterIds()) updateFighter(s.fighters[id], dt)
  updateProjectiles(dt)
  resolveHits()
  separateFighters(dt)
  updateBall(dt)
  updateZones(dt)
  updateSummons(dt)
  stepGimmicks(dt)
  stepSteveBlocks(dt)
  stepMechanics(dt, s.fighters)
  stepAmmo(dt)
  stepIskandar(dt, s.fighters)
  stepRiders(dt, s.fighters)
  stepSpirit(dt, s.fighters)
  stepTortles(dt)
  stepMagic(dt)
  stepHeavy(dt)
  stepGravFields(dt)
  stepHeavyEntities(dt)
  stepWheels(dt)
  publishUi(dt)
  broadcastStateIfHost()
}

export { removeFx, GRAVITY }
