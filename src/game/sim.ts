import * as THREE from 'three'
import { interactionGroups } from '@react-three/rapier'
import { CHARACTERS } from './characters'
import {
  AIR_ACCEL, AIR_SPEED, AIR_UP_USES, auraRageOf, BLAST, COOLDOWN_SCALE, LEDGE_HANG_MS, LEDGE_REGRAB_MS, LEDGE_X, ENERGY_MAX, ENERGY_REGEN, GRAVITY, GROUND_ACCEL, HALF, JUMP_VEL,
  MAX_DAMAGE, MAX_JUMPS, DROP_THROUGH_MS, PLATFORMS, PLATFORM_THICKNESS, RUN_SPEED, SHIELD_MAX, SPAWN_X, STAGE_HALF,
} from './constants'
import { COUNTER_CHARS } from './skills/counterSkills'
import { zou, zouLast, zouTier, drawWeapon, resetZouFills } from './skills/hakuriSkills'
import { raidenEye, raidenBlade, chessForm, guardianWeapon, marchPath, tetoPear, raidenZap, samWings, counters } from './tortleBridge'
import { getPlatformPos, groundSegments, hasGround, platformSurfaceY, resolveStage, slopeAt } from './stages'
import { firstSpawnPoint, makeSpawnHelpers } from './spawn'
import { resetGimmicks, stepGimmicks } from './gimmicks'
import { broadcastNetEvent, broadcastStateIfHost, netRuntime, sendGuestInput, smoothGuestFighters, useNetStore } from './net'
import { aiNoteHit, aiNoteUse, cpuInput, resetCpu } from './ai'
import { sfx } from './audio'
import { playCharUltSfx } from './ai/UltimateAudioSynthesizer'
/** 刀劍系角色：普通近戰招式出招音用「斬擊」而非一般揮空 */
const BLADE_USERS = new Set<string>(['steve', 'chihiro', 'hakuri', 'samura', 'sojo', 'youmu', 'miyabi', 'ichi', 'ruri', 'acheron', 'genichiro', 'isshin', 'sean', 'duncan', 'endor'])
import { debugKeys, readInput, rumble, stopAllRumble, type InputFrame } from './input'
import { addFx, addProjectile, addSummon, addZone, clearEntities, IS_MOBILE_PERF, removeFx, removeProjectile, removeSummon, removeZone, runtime } from './runtime'
import { clearClassmateUltAssists, endClassmateUltAssist, stepClassmateUltAssists } from './classmateUltEffect'
import { recordFighterSnapshot, resetPerceptionBuffer } from './ai/AIDifficultyProfile'
import { footstoolSystem, type FighterFootstoolParticipant } from './ai/FootstoolSystem'
import { smashBallController } from './ai/SmashBallController'
import { smashBallDropManager } from './ai/SmashBallDropAndStandbyManager'
import { smashBallArbiter, type AISmashBallCandidate } from './ai/SmashBallTargetArbiter'
import { ultimateArbiter } from './ai/UltimateTimeArbiter'
import { captureSlowMoBridge } from './ai/UltimateCaptureSlowMoBridge'
import { ultimateWhiffHandler, resolveWhiffConfigForTrigger, type WhiffManagedFighter } from './ai/UltimateWhiffHandler'
import { aerialUltimateHandler, resolveSlamRestoreGroundY, type AerialUltimateFighterState } from './ai/AerialUltimatePhysicsHandler'
import { classifyUltimateArchetype, ultimateCameraDirector } from './ai/ArchetypeUltimateCameraDirector'
import { ultimateFlow } from './ai/UltimateFlowCoordinator'
import { ultTimelineClock, isCinematicUltChar } from './ai/UltTimelineClock'
import { clearAllUltActorPoses } from './ai/UltActorPose'
import { getUltimateStoryboard } from './ai/UltimateStoryboardManifest'
import { getCutsceneSpecForArchetype } from './ai/UltimateCutsceneSpec'
import { isolatedStageManager } from './ai/IsolatedCinematicStageManager'
import { cinematicTransitionBridge } from './ai/CharacterCameraChoreography'
import { cinematicDualActorAnimator } from './ai/CinematicDualActorAnimator'
import { ultCinematicStage, resolveUltCinematicProfile } from './ultCinematicStage'
import { DEFAULT_SMASH_CHARGE_CONFIG, smashChargeController } from './combat/SmashChargeController'
import { smashChargeAuraPool } from './combat/SmashChargeAuraEffectPool'
import { getSkill } from './skills'
import { markTedDogKo } from './skills/newIndieCrossoverSkills'
import { magicCanUse, magicDamageSummon, magicSpend, magicSpendLen, magicTrySummon, magicZeroSummon, refillMagic, resetMagic, stepMagic, zeroSummonMagic } from './magicHp'
import { bellQueue, denjin, gravQueue, MAX_WHEELS, nishiki, riding, ruriFuel, spirit, spiritCharge, tortleQueue, wheelCounts, wheelQueue } from './tortleBridge'
import { isDiveSkill } from './skills/groundDownSkills'
import { resetTetroBoards } from './skills/tetroSkills'
import { consumeSteveSwordDurability, damageSteveBlocksAt, getSteveBlocks, getSteveSwordMult, resetSteveBlocks, resetSteveSword, stepSteveBlocks } from './skills/steveBlocks'
import { resetAmmo, stepAmmo, ammoStates, ammoAllows, ammoConsume } from './ammo'
import { isProjLocked, noteProjectileCast, resetProjHeat, resetProjHeatFor, stepProjHeat } from './projHeat'
import { consumeSkillMechanic, drainIskandar, getMechanic, onMechanicHit, resetMechanic, resetMechanics, stepMechanics } from './mechanics'
import { ELEMENT_INFO, STATUS_COLOR, elementChance, resolveElementReaction, resolveSkillElement, statusDuration, type ElementReactionDef } from './elements'
import { commandGrabResolver, type CommandGrabMoveSpec } from './combat/CommandGrabResolver'
import { counterAndWitchTime } from './combat/CounterAndWitchTimeController'
import { reflectorAndAbsorber } from './combat/ReflectorAndAbsorberResolver'
import { oosAndGetupResolver } from './combat/OutOfShieldAndGetupResolver'
import { weaponClankResolver, type ClankCandidateHit } from './combat/WeaponClankAndReboundResolver'
import { chargeStorageController } from './combat/ChargeStorageSpecialController'
import { buryAndStunController, type FreedFighterEvent } from './combat/BuryAndStunStatusController'
import { getStaleQueue, resetAllStaleQueues, resetStaleQueueFor } from './combat/StaleMoveAndRoleBalancer'
import {
  comboTracker,
  moveCancelController,
  getShortHopMacro,
  resetAllShortHopMacros,
  type CancelableMoveState,
  type AerialDirection,
} from './combat/ComboSystemAndCancelController'
import { respawnPlatformSystem, type RespawnableFighter } from './combat/RespawnPlatformSystem'
import {
  clearAllUltTelegraphs,
  releaseUltTelegraph,
  resolveUltimateTriggerSpec,
  setUltTelegraph,
  ultimateTriggerEvaluator,
  type TriggerCandidateFighter,
} from './combat/UltimateTriggerHitboxEvaluator'
import { getActiveFighterIds, isAlly, useGameStore } from './store'
import { getCharVfxProfile } from './charAttackVfx'
import { aiOffstageAttempted, computeAiSurvivalStick, latestTrajectoryDebug, solveDIAndLSI } from './combatPhysics'
import { getHabitTracker, resetAllHabitTrackers } from './ai/OpponentHabitTracker'
import { getTechController, resetAllTechControllers, resetTechController } from './ai/TechAndJabLockController'
import {
  computeInitialLedgeIntangibilityFrames, getLedgeMeta, LEDGE_REGRAB_COOLDOWN_MS,
  MAX_CONSECUTIVE_REGRABS, MAX_LEDGE_HANG_MS, resetAllLedgeMeta, resetLedgeMeta,
  resetLedgeRegrabOnGroundOrHit, TRUMP_LOCK_MS, TRUMP_STUN_MS,
} from './ai/LedgeSystem'
import { computeTrainingDummyInput, noteDummyShieldHit, useTrainingStore } from './training'
import type {
  ActiveSkill, FighterId, FighterState, FsmState, HitSource, HitboxDef, SkillContext, SkillDef, SkillSlot, UiFighter, Vec3,
} from './types'
import { ALL_FIGHTER_IDS, PLAYER_COLORS, TEAM_COLORS } from './types'

const tumbleActive: Partial<Record<FighterId, boolean>> = {}
const shieldEscWatchUntil: Partial<Record<FighterId, number>> = {}
const airDisadvWatchUntil: Partial<Record<FighterId, number>> = {}
const floorGetupHitFired: Partial<Record<FighterId, boolean>> = {}
const shieldDropLagMs: Partial<Record<FighterId, number>> = {}
const reboundLagMs: Partial<Record<FighterId, number>> = {}
const witchSlowMs: Partial<Record<FighterId, number>> = {}
const prevMashStickQuad: Partial<Record<FighterId, number>> = {}
const ultWhiffEndlagFrames: Partial<Record<FighterId, number>> = {}
const heldBySkillFrame: Partial<Record<FighterId, number>> = {}
const slowMoSavedVel: Partial<Record<FighterId, { x: number; y: number }>> = {}
const _ultImpactVec = new THREE.Vector3()
const _whiffAdapter: WhiffManagedFighter = {
  id: 0,
  position: new THREE.Vector3(),
  velocity: new THREE.Vector2(),
  facingSign: 1,
  isGrounded: true,
  isInvincible: false,
  whiffEndlagRemainingFrames: 0,
}
const _aerialUltAdapter: AerialUltimateFighterState = {
  id: 0,
  position: new THREE.Vector3(),
  velocity: new THREE.Vector2(),
  facingSign: 1,
  isGrounded: false,
  ignoreGravity: false,
  remainingAirJumps: 1,
  maxAirJumps: 1,
  hasUsedUpSpecial: false,
  postUltimateSafetyFrames: 0,
}
const _slamPlatformsPool: Array<{ minX: number; maxX: number; topY: number }> = []
const FIGHTER_NUM_ID: Record<FighterId, number> = {
  p1: 0, p2: 1, p3: 2, p4: 3, p5: 4, p6: 5, p7: 6, p8: 7,
}
const _respawnFighterPool: RespawnableFighter[] = ALL_FIGHTER_IDS.map((_, idx) => ({
  id: idx,
  position: new THREE.Vector3(),
  velocity: new THREE.Vector2(),
  isGrounded: false,
  invincibleFramesRemaining: 0,
  isOnRespawnPlatform: false,
  hasAnyActionInput: false,
}))
const _freedCcEvents: FreedFighterEvent[] = []
const _clankCandidates: ClankCandidateHit[] = []
let _isCmdGrabRelease = false
let simTickFrame = 0
const _cancelMoveState: CancelableMoveState = {
  moveId: '',
  currentFrame: 0,
  totalFrames: 0,
  hasConnectedHit: false,
  hasConnectedShield: false,
  allowHitCancel: false,
  autoCancelAfterFrame: 999,
  landingLagFrames: 8,
}
const _macroInp: InputFrame = {
  moveX: 0,
  moveY: 0,
  pressed: { attack: true, skill1: false, skill2: false, ult: false, jump: false, shield: false, grab: false },
  held: { attack: true, skill1: false, skill2: false, ult: false, jump: false, shield: false, grab: false },
}
const ENERGY_ABSORB_CHARS = new Set<string>(['gojo', 'ichi', 'desscaras', 'marisa', 'reimu', 'rover'])
const _techVel = { x: 0, y: 0 }
const FLOOR_GETUP_DEF: SkillDef = {
  id: 'floor.getup',
  name: '起身攻擊',
  energyCost: 0,
  startupMs: 0,
  activeMs: 120,
  recoveryMs: 0,
  damage: 6,
  knockback: { dir: [0, 0.55, 1], base: 8.5, scaling: 6 },
}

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
  'genichiro', 'isshin',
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
  if (!ph) {
    const out: FighterId[] = []
    const fs = store().fighters
    for (const id of getActiveFighterIds()) {
      const f = fs[id]
      if (!f?.alive) continue
      if (Math.hypot(f.pos[0] - center[0], f.pos[1] - center[1]) <= r + 0.55) out.push(id)
    }
    if (store().showDebug) runtime.debugSpheres.push({ pos: center, r, ttl: 120 })
    return out
  }
  let shape = ballCache.get(r)
  if (!shape) { shape = new ph.rapier.Ball(r); ballCache.set(r, shape) }
  const out: FighterId[] = []
  ph.world.intersectionsWithShape(
    { x: center[0], y: center[1], z: center[2] }, { x: 0, y: 0, z: 0, w: 1 }, shape,
    (col: any) => {
      const h = col.parent()?.handle
      const id = h !== undefined ? runtime.handles.get(h) : undefined
      if (id && runtime.bodies[id]?.handle === h && !out.includes(id)) out.push(id)
      return true
    },
  )
  if (store().showDebug) runtime.debugSpheres.push({ pos: center, r, ttl: 120 })
  return out
}

/** 推進動態移動層板的剛體位置 */
function stepPlatforms(dt: number) {
  const cd = store().countdown
  const locked = cd === 'VS' || cd === '3' || cd === '2' || cd === '1'
  if (!locked && useNetStore.getState().role !== 'guest') runtime.stageTime += dt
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
  }
  // 實心方塊與舞台實體底座碰撞：無論是否正在上升或下穿層板，皆每幀穩定阻擋，避免先穿入地板後被橫向回溯彈飛
  let bv = rb.linvel()
  for (const b of getSteveBlocks()) {
    const topY = b.y + 0.5
    const botY = b.y - 0.5
    const dx = f.pos[0] - b.x
    const headNow = f.pos[1] + HALF
    const feetNow = f.pos[1] - HALF
    // 1) 頂面站立支撐（由上往下落到方塊頂面時）
    if (bv.y <= 0.6 && Math.abs(dx) <= 0.5 + HALF - 0.08 && feetNow >= topY - 0.42 && feetNow <= topY + 0.14) {
      const ny = topY + HALF
      rb.setTranslation({ x: f.pos[0], y: ny, z: 0 }, true)
      rb.setLinvel({ x: bv.x, y: 0, z: 0 }, true)
      f.pos[1] = ny
      bv = { x: bv.x, y: 0, z: 0 }
      continue
    }
    // 2) 底面天花板碰撞（從方塊正下方起跳頂到方塊底面時停住，不再詭異橫向瞬移！）
    if (bv.y > 0 && Math.abs(dx) <= 0.5 + HALF - 0.14 && headNow >= botY - 0.12 && headNow <= botY + 0.42) {
      const ny = botY - HALF
      rb.setTranslation({ x: f.pos[0], y: ny, z: 0 }, true)
      rb.setLinvel({ x: bv.x, y: 0, z: 0 }, true)
      f.pos[1] = ny
      bv = { x: bv.x, y: 0, z: 0 }
      continue
    }
    // 3) 左右側牆實體阻擋（介於底面與頂面之間時推出至精準邊界 0.5 + HALF - 0.04）
    if (feetNow >= topY - 0.12 || headNow <= botY + 0.12) continue
    const reach = 0.5 + HALF - 0.04
    if (Math.abs(dx) >= reach) continue
    const nx = b.x + (dx >= 0 ? reach : -reach)
    rb.setTranslation({ x: nx, y: f.pos[1], z: 0 }, true)
    const pushing = dx >= 0 ? bv.x < 0 : bv.x > 0
    if (pushing) rb.setLinvel({ x: 0, y: bv.y, z: 0 }, true)
    f.pos[0] = nx
    if (pushing) { f.vel[0] = 0; bv = { x: 0, y: bv.y, z: 0 } }
  }
  const v = bv
  // 實心方塊地形（stage.solids）、斜坡地形（stage.slopes）與各島嶼主舞台／底座側牆實體碰撞：確保所有場地地形皆有扎實物理 Hitbox
  const st = getStage()
  let vxNow = v.x
  let vyNow = v.y
  const solidFeet = f.pos[1] - HALF
  const head = f.pos[1] + HALF
  for (const so of st.solids ?? []) {
    const topY = so.y + so.h
    const halfW = so.w / 2
    const reachX = halfW + HALF - 0.04
    const dx = f.pos[0] - so.x
    // 1) 頂面站立支撐（由上往下落到實心方塊頂面時）
    if (vyNow <= 0.6 && Math.abs(dx) <= halfW + 0.36 && solidFeet >= topY - 0.42 && solidFeet <= topY + 0.14) {
      const ny = topY + HALF
      rb.setTranslation({ x: f.pos[0], y: ny, z: 0 }, true)
      vyNow = 0
      rb.setLinvel({ x: vxNow, y: 0, z: 0 }, true)
      f.pos[1] = ny
      f.vel[1] = 0
      continue
    }
    // 2) 底面頂頭阻擋（由下往上撞到懸空實心方塊底面時）
    if (so.y > 0.1 && vyNow > 0 && Math.abs(dx) <= halfW + 0.3 && head >= so.y - 0.14 && head <= so.y + 0.42 && solidFeet < so.y) {
      const ny = so.y - HALF
      rb.setTranslation({ x: f.pos[0], y: ny, z: 0 }, true)
      vyNow = 0
      rb.setLinvel({ x: vxNow, y: 0, z: 0 }, true)
      f.pos[1] = ny
      f.vel[1] = 0
      continue
    }
    // 3) 左右側面牆壁阻擋（不可走穿或跳穿實心方塊）
    if (solidFeet < topY - 0.22 && head > so.y + 0.12 && Math.abs(dx) < reachX) {
      const nx = so.x + (dx >= 0 ? reachX : -reachX)
      const pushing = dx >= 0 ? vxNow < 0 : vxNow > 0
      if (pushing) vxNow = 0
      rb.setTranslation({ x: nx, y: f.pos[1], z: 0 }, true)
      rb.setLinvel({ x: vxNow, y: vyNow, z: 0 }, true)
      f.pos[0] = nx
      if (pushing) f.vel[0] = 0
    }
  }
  // 斜坡地形頂面實體支撐（防止高速衝刺或下壓技能穿透斜坡）
  const slNow = slopeAt(st.slopes, f.pos[0], 0.22)
  if (slNow && vyNow <= 1.2 && solidFeet >= slNow.y - 0.48 && solidFeet <= slNow.y + 0.12) {
    const ny = slNow.y + HALF
    if (f.pos[1] < ny) {
      rb.setTranslation({ x: f.pos[0], y: ny, z: 0 }, true)
      f.pos[1] = ny
    }
  }
  // 主舞台島嶼與下方立體底座（StageBasePedestal／校舍大樓）側牆＆底面實體阻擋（依最小穿透軸推出）
  if (!st.walkOff && f.pos[1] < 0.25) {
    const slabBottom = -st.half.y * 2
    const pedH = st.id === 'kaoruko' ? 16 : 2.7
    const pedBottom = slabBottom - pedH
    for (const sg of groundSegments(st)) {
      const cx = (sg.x0 + sg.x1) / 2
      const segW = sg.x1 - sg.x0
      const effHalfW = f.pos[1] < slabBottom
        ? (st.id === 'kaoruko' ? segW / 2 : Math.max(0.4, (segW - 0.36) / 2))
        : segW / 2
      const dx = f.pos[0] - cx
      const reachX = effHalfW + HALF - 0.04
      if (f.pos[1] - HALF < -0.18 && f.pos[1] + HALF > pedBottom && Math.abs(dx) < reachX) {
        const topPen = HALF - f.pos[1]
        const botPen = (f.pos[1] + HALF) - pedBottom
        const sidePen = reachX - Math.abs(dx)
        if (botPen <= sidePen && botPen <= topPen) {
          // 在舞台底板正下方碰到天花板時，只往下推出至底面外緣，絕不把人橫向回溯到場邊！
          const ny = pedBottom - HALF
          vyNow = Math.min(0, vyNow)
          rb.setTranslation({ x: f.pos[0], y: ny, z: 0 }, true)
          rb.setLinvel({ x: vxNow, y: vyNow, z: 0 }, true)
          f.pos[1] = ny
          f.vel[1] = vyNow
        } else if (topPen <= sidePen && topPen < 1.65) {
          // 高速下+特招／俯衝短暫穿入地面時，直接抬回地表，絕不往場邊傳送！
          const ny = HALF
          vyNow = Math.max(0, vyNow)
          rb.setTranslation({ x: f.pos[0], y: ny, z: 0 }, true)
          rb.setLinvel({ x: vxNow, y: vyNow, z: 0 }, true)
          f.pos[1] = ny
          f.vel[1] = vyNow
        } else {
          const nx = cx + (dx >= 0 ? reachX : -reachX)
          const pushing = dx >= 0 ? vxNow < 0 : vxNow > 0
          if (pushing) vxNow = 0
          rb.setTranslation({ x: nx, y: f.pos[1], z: 0 }, true)
          rb.setLinvel({ x: vxNow, y: vyNow, z: 0 }, true)
          f.pos[0] = nx
          if (pushing) f.vel[0] = 0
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
  if (!rb) return false
  const sg = groundSlope(f)
  // 在斜坡上跑上坡時，沿坡面的向上速度不算「起跳」
  if (f.vel[1] > (sg ? 1.2 + RUN_SPEED * Math.abs(sg.m) * 1.3 : 1.2)) return false
  const t = rb.translation()
  const st = getStage()
  const feet = t.y - HALF
  if (ph) {
    const mask = lastMask.get(f.id) ?? interactionGroups(1, [0])
    // 三道向下射線（中、左腳緣、右腳緣）避免高速奔跑或經過層板邊緣時單點漏判
    for (const ox of [0, -0.36, 0.36]) {
      const ray = new ph.rapier.Ray({ x: t.x + ox, y: t.y, z: t.z }, { x: 0, y: -1, z: 0 })
      const hit = ph.world.castRay(ray, HALF + 0.1, true, undefined, mask, undefined, rb)
      if (hit) return true
    }
  } else {
    // 無 WebGL / 2D 相容模式地面檢測
    if (!sg && hasGround(st, t.x) && feet >= -0.35 && feet <= 0.16) return true
    if (f.dropMs <= 0) {
      for (const p of st.platforms) {
        const pPos = getPlatformPos(p, runtime.stageTime)
        if (Math.abs(t.x - pPos.x) <= p.w / 2 + 0.36) {
          const sy = platformSurfaceY(p, pPos, t.x)
          if (feet >= sy - 0.35 && feet <= sy + 0.16) return true
        }
      }
    }
  }
  for (const so of st.solids ?? []) {
    const topY = so.y + so.h
    if (Math.abs(t.x - so.x) <= so.w / 2 + 0.36 && feet >= topY - 0.35 && feet <= topY + 0.16) return true
  }
  const sl = slopeAt(st.slopes, t.x, 0.25)
  if (sl && feet >= sl.y - 0.35 && feet <= sl.y + 0.18) return true
  if (f.dropMs <= 0) {
    for (const b of getSteveBlocks()) {
      const topY = b.y + 0.5
      if (Math.abs(t.x - b.x) <= 0.5 + HALF - 0.08 && feet >= topY - 0.35 && feet <= topY + 0.14) return true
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
  for (const k of Object.keys(bells)) {
    const b = bells[k as FighterId]
    if (b) removeFx(b.id)
    delete bells[k as FighterId]
  }
  for (const b of fallingBells) removeFx(b.fx.id)
  for (const k of Object.keys(riding)) riding[k] = 0
  for (const k of Object.keys(spirit)) spirit[k] = 0
  for (const k of Object.keys(denjin)) denjin[k] = 0
  for (const k of Object.keys(nishiki)) delete nishiki[k]
  for (const k of Object.keys(zouLast)) delete zouLast[k]
  for (const k of Object.keys(zouTier)) delete zouTier[k]
  resetZouFills()
  for (const k of Object.keys(raidenEye)) delete raidenEye[k]
  for (const k of Object.keys(raidenBlade)) delete raidenBlade[k]
  for (const k of Object.keys(chessForm)) delete chessForm[k]
  for (const k of Object.keys(guardianWeapon)) delete guardianWeapon[k]
  for (const k of Object.keys(marchPath)) delete marchPath[k]
  for (const k of Object.keys(samWings)) delete samWings[k]
  for (const k of Object.keys(counters)) delete counters[k]
  for (const k of Object.keys(tetoPear)) delete tetoPear[k]
  for (const k of Object.keys(pearHits)) delete pearHits[k]
  for (const k of Object.keys(pearRamp)) delete pearRamp[k]
  for (const k of Object.keys(spiritCharge)) spiritCharge[k] = 0
  for (const k of Object.keys(ruriFuel)) delete ruriFuel[k]
  fallingBells.length = 0
  for (const t of tortles) removeFx(t.fx.id)
  tortles.length = 0
  gravFields.length = 0
  pending = []
  wheelQueue.length = 0
  bellQueue.length = 0
  tortleQueue.length = 0
  gravQueue.length = 0
  lastMask.clear()
  lastGroups.clear()
  for (const k of Object.keys(ledgeOwner)) delete ledgeOwner[k]
  for (const k of Object.keys(ledgeXOf)) delete ledgeXOf[k as FighterId]
  resetAllStaleQueues()
  simTickFrame = 0
  comboTracker.resetAll()
  resetAllShortHopMacros()
  respawnPlatformSystem.resetAll()
  for (const k of Object.keys(grabHold)) delete grabHold[k as FighterId]
  for (const k of Object.keys(grabReadyAt)) delete grabReadyAt[k as FighterId]
  for (const k of Object.keys(dodgeStale)) delete dodgeStale[k as FighterId]
  for (const k of Object.keys(dodgeTotal)) delete dodgeTotal[k as FighterId]
  for (const k of Object.keys(dodgeSpeedScale)) delete dodgeSpeedScale[k as FighterId]
  for (const k of Object.keys(shieldStunUntil)) delete shieldStunUntil[k as FighterId]
  for (const k of Object.keys(landingLagMs)) delete landingLagMs[k as FighterId]
  for (const k of Object.keys(pendingLaunch)) delete pendingLaunch[k as FighterId]
  for (const k of Object.keys(tumbleActive)) delete tumbleActive[k as FighterId]
  for (const k of Object.keys(shieldEscWatchUntil)) delete shieldEscWatchUntil[k as FighterId]
  for (const k of Object.keys(airDisadvWatchUntil)) delete airDisadvWatchUntil[k as FighterId]
  for (const k of Object.keys(floorGetupHitFired)) delete floorGetupHitFired[k as FighterId]
  for (const k of Object.keys(shieldDropLagMs)) delete shieldDropLagMs[k as FighterId]
  for (const k of Object.keys(reboundLagMs)) delete reboundLagMs[k as FighterId]
  for (const k of Object.keys(witchSlowMs)) delete witchSlowMs[k as FighterId]
  for (const k of Object.keys(prevMashStickQuad)) delete prevMashStickQuad[k as FighterId]
  for (const k of Object.keys(ultWhiffEndlagFrames)) delete ultWhiffEndlagFrames[k as FighterId]
  for (const k of Object.keys(heldBySkillFrame)) delete heldBySkillFrame[k as FighterId]
  for (const k of Object.keys(slowMoSavedVel)) delete slowMoSavedVel[k as FighterId]
  ultTimelineClock.reset()
  clearAllUltActorPoses()
  captureSlowMoBridge.reset()
  clearAllUltTelegraphs()
  ultCinematicStage.exit()
  commandGrabResolver.resetAll()
  counterAndWitchTime.resetAll()
  chargeStorageController.resetAll()
  smashChargeController.resetAll()
  smashChargeAuraPool.releaseAll()
  buryAndStunController.resetAll()
  resetAllHabitTrackers()
  resetAllTechControllers()
  resetAllLedgeMeta()
  footstoolSystem.resetAll()
  resetPerceptionBuffer()
  smashBallController.reset()
  smashBallDropManager.reset()
  smashBallArbiter.reset()
  sdElapsedSec = 0
  sdBombTimerSec = 1.0
  cinematicTransitionBridge.reset()
  cinematicDualActorAnimator.stop()
  ultimateFlow.terminateUltimate(true)
  isolatedStageManager.exitCinematicStage()
  for (const k of Object.keys(superFreezeBuf)) delete superFreezeBuf[k as FighterId]
  clearClassmateUltAssists()
  killSlowMoMs = 0
  koFreezeMs = 0
  ultFreeze = null
  for (const it of Object.values(iskFx)) if (it) removeFx(it.id)
  for (const it of Object.values(rideFx)) if (it) removeFx(it.id)
  for (const arr of Object.values(nishikiFish)) if (arr) for (const x of arr) removeFx(x.id)
  for (const rec of [
    pins, heavy, iskFx, rideFx, nishikiFish, spiritHitT, rideHit,
    raidenEyeArmed, tortleSlow, s1Hold, ultPickupLockUntil, pearTick, pearVx, pearLast,
  ] as Record<string, unknown>[]) {
    for (const k of Object.keys(rec)) delete rec[k]
  }
  resetTetroBoards()
  resetSteveBlocks()
  resetMechanics()
  resetAmmo()
  resetProjHeat()
  resetMagic()
  resetGimmicks()
  for (const w of wheels) removeFx(w.fx.id)
  wheels.length = 0
  for (const k of Object.keys(wheelCounts)) wheelCounts[k] = 0
}

/** 場邊被 Steve 的方塊佔住（方塊在邊緣 1.5 格內、高度貼近場地表面）就不能抓 */
export function ledgeBlocked(side: number, ledgeX: number): boolean {
  return getSteveBlocks().some((b) => Math.abs(b.x - side * ledgeX) <= 1.5 && b.y > -1.6 && b.y < 1.2)
}
const ledgeBlockedAt = (lx: number): boolean =>
  getSteveBlocks().some((b) => Math.abs(b.x - lx) <= 1.5 && b.y > -1.6 && b.y < 1.2)

/** 腳下很近就有地面（正要落地）：用在抓邊判定，避免落地瞬間被誤判成抓邊 */
function aboutToLand(f: FighterState): boolean {
  const ph = runtime.physics, rb = runtime.bodies[f.id]
  if (!rb) return false
  const t = rb.translation()
  if (!ph) {
    const st = getStage()
    const feet = t.y - HALF
    if (hasGround(st, t.x) && feet >= -0.25 && feet <= 0.65) return true
    if (f.dropMs <= 0) {
      for (const p of st.platforms) {
        const pPos = getPlatformPos(p, runtime.stageTime)
        if (Math.abs(t.x - pPos.x) <= p.w / 2 + 0.36) {
          const sy = platformSurfaceY(p, pPos, t.x)
          if (feet >= sy - 0.25 && feet <= sy + 0.65) return true
        }
      }
    }
    return false
  }
  const mask = lastMask.get(f.id) ?? interactionGroups(1, [0])
  for (const ox of [0, -0.36, 0.36]) {
    const ray = new ph.rapier.Ray({ x: t.x + ox, y: t.y, z: t.z }, { x: 0, y: -1, z: 0 })
    if (ph.world.castRay(ray, HALF + 0.55, true, undefined, mask, undefined, rb)) return true
  }
  return false
}
function tryGrabLedge(f: FighterState, inp: InputFrame): boolean {
  const st = getStage()
  const forced = f.forceLedge // 鉤索收線：直接抓住指定的邊
  f.forceLedge = undefined
  if (st.walkOff) {
    if (forced) {
      const rb = runtime.bodies[f.id]
      const sx = clamp(forced.x - forced.side * 0.8, -st.half.x + 0.8, st.half.x - 0.8)
      if (rb) {
        rb.setGravityScale(1, true)
        rb.setTranslation({ x: sx, y: 0.85, z: 0 }, true)
        rb.setLinvel({ x: 0, y: 0, z: 0 }, true)
      }
      f.pos = [sx, 0.85, 0]
      f.vel = [0, 0, 0]
    }
    return false
  }
  const lMeta = getLedgeMeta(f.id)
  const airDodgeTotal = dodgeTotal[f.id] ?? (Math.hypot(f.dodgeDir[0], f.dodgeDir[1]) > 0.2 ? DODGE.air.dirTotal : DODGE.air.total)
  const airDodgeElapsed = airDodgeTotal - f.dodgeMs
  // 方向性／空中閃避第 4～16 幀（70~267ms）允許磁吸抓崖（先滑行再吸邊，避免第 1 幀瞬間閃現），第 17 幀起禁止抓崖
  const canAirDodgeGrabLedge = f.fsm === 'DODGE' && f.dodgeKind === 'air' && airDodgeElapsed >= 70 && airDodgeElapsed <= 267
  if (!forced && (f.grounded || f.ledgeCd > 0 || (!canAirDodgeGrabLedge && f.vel[1] > 2) || f.fsm === 'HITSTUN' || (f.fsm === 'DODGE' && !canAirDodgeGrabLedge) || footstoolSystem.getMeta(f.id).footstoolStunRemainingFrames > 0 || lMeta.regrabCount >= MAX_CONSECUTIVE_REGRABS)) return false
  for (const { x: lx, side } of stageLedges(st)) {
    const dx = (f.pos[0] - lx) * side // >0 = 在該島崖緣外側
    if (forced) { if (Math.abs(lx - forced.x) > 0.35 || side !== forced.side) continue }
    else if (canAirDodgeGrabLedge
      ? (dx < -0.35 || dx > 1.25 || f.pos[1] > 0.35 || f.pos[1] < -1.35)
      : (dx < -0.4 || dx > 1.65 || f.pos[1] > 0.4 || f.pos[1] < -1.85)) continue
    if (!forced && !canAirDodgeGrabLedge && inp.moveY < -0.5) continue // 按住「下」= 刻意不抓邊（鉤索／空閃磁吸除外）
    if (!forced && aboutToLand(f)) continue // 腳下就是地面（快落地了）：直接落地，不要被「吸」去抓邊
    if (ledgeBlockedAt(lx)) {
      if (forced) {
        const rb = runtime.bodies[f.id]
        const sx = lx - side * 0.8
        if (rb) {
          rb.setGravityScale(1, true)
          rb.setTranslation({ x: sx, y: 1.45, z: 0 }, true)
          rb.setLinvel({ x: 0, y: 0, z: 0 }, true)
        }
        f.pos = [sx, 1.45, 0]
        f.vel = [0, 0, 0]
        return false
      }
      continue // Steve 用方塊把邊緣擋起來：抓不到
    }
    const key = ledgeKey(side, lx)
    const prevId = ledgeOwner[key]
    if (prevId && prevId !== f.id) {
      // 大亂鬥搶邊機制（Ledge Trump）：後抓邊者會把原本懸掛的人往舞台內側斜上方擠掉彈飛
      const prev = store().fighters[prevId]
      const prevRb = runtime.bodies[prevId]
      if (prev && prevRb) {
        const prevMeta = getLedgeMeta(prevId)
        prev.ledgeSide = 0
        prev.ledgeGetupState = 'NONE'
        prevMeta.getupState = 'NONE'
        prevMeta.getupRemainingMs = 0
        prevMeta.trumpLockMs = TRUMP_LOCK_MS
        delete ledgeXOf[prevId]
        prev.ledgeCd = LEDGE_REGRAB_COOLDOWN_MS
        prev.invulnMs = 0
        prev.hitstunMs = TRUMP_STUN_MS
        prevRb.setGravityScale(1, true)
        prevRb.setLinvel({ x: -side * 4.6, y: 8.8, z: 0 }, true)
        setFsm(prev, 'HITSTUN')
        addFx({ kind: 'burst', pos: [lx, 0, 0], color: '#ff6b6b', ttl: 320, count: 12, speed: 5, size: 0.16 })
        sfx('hit', 0.4)
      }
    }
    const intangFrames = computeInitialLedgeIntangibilityFrames(f.damage, lMeta.regrabCount, lMeta.airborneFrames)
    lMeta.remainingIntangMs = intangFrames * (1000 / 60)
    lMeta.hangElapsedMs = 0
    lMeta.getupState = 'LEDGE_HANG'
    lMeta.getupRemainingMs = 0
    lMeta.ledgeX = lx
    lMeta.ledgeSide = side
    ledgeOwner[key] = f.id
    ledgeXOf[f.id] = lx
    f.ledgeSide = side
    f.ledgeGetupState = 'LEDGE_HANG'
    f.ledgeMs = forced ? -180 : 0
    f.dodgeKind = null
    f.dodgeMs = 0
    f.invulnMs = Math.max(f.invulnMs, lMeta.remainingIntangMs)
    f.airDodgeUsed = false
    f.upSpecialUsed = 0 // 抓邊後恢復
    f.jumpsLeft = 1 // 抓邊後恢復一次空中跳躍
    f.facing = [-side, 0]
    tumbleActive[f.id] = false
    getTechController(f.id).reset()
    footstoolSystem.onFighterGroundedOrLedgeGrab(f.id)
    f.footstoolStunMs = 0
    f.techState = 'NONE'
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
  const lMeta = getLedgeMeta(f.id)
  const dtMs = dt * 1000
  f.ledgeMs += dtMs
  lMeta.hangElapsedMs += dtMs
  lMeta.remainingIntangMs = Math.max(0, lMeta.remainingIntangMs - dtMs)
  f.facing = [-side, 0]
  rb.setTranslation({ x: hx, y: hy, z: 0 }, true)
  rb.setLinvel({ x: 0, y: 0, z: 0 }, true)
  const leave = (vx: number, vy: number, cd = LEDGE_REGRAB_COOLDOWN_MS) => {
    releaseLedge(f)
    rb.setGravityScale(1, true)
    rb.setLinvel({ x: vx, y: vy, z: 0 }, true)
    f.ledgeCd = cd
  }
  // 鉤索收線剛抓到邊的 0.45 秒內：忽略所有「離開邊緣」的輸入（玩家還按著方向鍵／跳躍鍵時不會一抓到就被放掉或自動爬上去）
  if (f.ledgeMs < 0) return
  const toward = -side * inp.moveX // >0 = 往平台內推
  if (inp.pressed.shield || (inp.held.shield && f.ledgeMs > 80)) { // 翻滾起身（Roll Getup）
    leave(0, 0, LEDGE_REGRAB_COOLDOWN_MS)
    const cx = lx - side * 0.6
    rb.setTranslation({ x: cx, y: 0.55, z: 0 }, true)
    f.pos = [cx, 0.55, 0]
    f.grounded = true
    f.facing = [-side, 0]
    lMeta.getupState = 'LEDGE_ROLL_GETUP'
    lMeta.getupRemainingMs = 520
    f.ledgeGetupState = 'LEDGE_ROLL_GETUP'
    f.dodgeKind = 'roll'
    f.dodgeMs = 520
    dodgeTotal[f.id] = 520
    dodgeSpeedScale[f.id] = 0.78
    f.dodgeDir = [-side, 0]
    f.invulnMs = Math.max(f.invulnMs, 350)
    setFsm(f, 'DODGE')
    sfx('dodge')
    getHabitTracker(f.id).ledgeGetup.record('ROLL')
    addFx({ kind: 'ring', pos: [cx, 0.1, 0], color: '#6cc8ff', ttl: 260, radius: 1.1 })
  } else if (inp.pressed.jump) { // 爬邊跳（給較長抓邊冷卻，避免剛跳起又立刻吸回邊緣）
    lMeta.getupState = 'LEDGE_JUMP_GETUP'
    lMeta.getupRemainingMs = 280
    f.ledgeGetupState = 'LEDGE_JUMP_GETUP'
    leave(-side * 4.5, 16, Math.max(LEDGE_REGRAB_COOLDOWN_MS, 720))
    f.invulnMs = Math.max(f.invulnMs, 150)
    setFsm(f, 'JUMP')
    getHabitTracker(f.id).ledgeGetup.record('JUMP')
    addFx({ kind: 'ring', pos: [hx, hy, 0], color: '#ffffff', ttl: 250, radius: 0.9 })
  } else if (inp.pressed.attack) { // 攻擊起身（Attack Getup）
    lMeta.getupState = 'LEDGE_ATTACK_GETUP'
    lMeta.getupRemainingMs = 520
    f.ledgeGetupState = 'LEDGE_ATTACK_GETUP'
    leave(0, 0, LEDGE_REGRAB_COOLDOWN_MS)
    const cx = lx - side * 0.65
    rb.setTranslation({ x: cx, y: 0.55, z: 0 }, true)
    f.pos = [cx, 0.55, 0]
    f.grounded = true
    f.invulnMs = Math.max(f.invulnMs, 300) // ~18 幀懸崖起身無敵
    setFsm(f, 'IDLE')
    getHabitTracker(f.id).ledgeGetup.record('ATTACK')
    addFx({ kind: 'burst', pos: [cx, 0.1, 0], color: '#ffffff', ttl: 300, count: 8, speed: 3, size: 0.12 })
    tryStartSkill(f, 'attack', inp)
  } else if (toward > 0.5) { // 普通起身（Neutral Getup）
    lMeta.getupState = 'LEDGE_NORMAL_GETUP'
    lMeta.getupRemainingMs = 380
    f.ledgeGetupState = 'LEDGE_NORMAL_GETUP'
    leave(0, 0, LEDGE_REGRAB_COOLDOWN_MS)
    const cx = lx - side * 0.75
    rb.setTranslation({ x: cx, y: 0.55, z: 0 }, true)
    f.pos = [cx, 0.55, 0]
    f.grounded = true
    f.invulnMs = Math.max(f.invulnMs, 250)
    setFsm(f, 'IDLE')
    getHabitTracker(f.id).ledgeGetup.record('NEUTRAL')
    addFx({ kind: 'burst', pos: [cx, 0.1, 0], color: '#ffffff', ttl: 300, count: 8, speed: 3, size: 0.12 })
  } else if (((inp.moveY < -0.55 || inp.moveX * side > 0.55) && f.ledgeMs > 750) || lMeta.hangElapsedMs >= MAX_LEDGE_HANG_MS) { // 鬆手或 5 秒超時強制鬆手
    lMeta.regrabCount++
    lMeta.getupState = 'NONE'
    lMeta.getupRemainingMs = 0
    f.ledgeGetupState = 'NONE'
    leave(side * 1.5, 0, LEDGE_REGRAB_COOLDOWN_MS)
    setFsm(f, 'JUMP')
  }
}

// ---------------------------------------------------------------- 閃避（翻滾 / 原地 / 空中）＋ 大亂鬥特別版「閃避劣化懲罰系統」
const DODGE = {
  roll: { total: 480, invuln: 235, speed: 12.5, move: 260 },
  spot: { total: 450, invuln: 215, speed: 0, move: 0 },
  air: { total: 535, dirTotal: 900, invuln: 250, speed: 10.5, move: 240 },
} as const
const STALE_PER_DODGE = 0.25      // 每次閃避增加 25% 疲勞度
const STALE_RECOVERY_DELAY = 1.2  // 停止閃避 1.2 秒後才開始線性恢復
const STALE_RECOVERY_RATE = 0.4   // 每秒恢復 40% 新鮮度（約 2.5～3.7 秒完全恢復）
/** 閃避劣化控制器（DodgeStaleController）：每名角色各自追蹤疲勞度與恢復冷卻 */
const dodgeStale: Partial<Record<FighterId, { level: number; cooldownSec: number }>> = {}
const dodgeTotal: Partial<Record<FighterId, number>> = {}
const dodgeSpeedScale: Partial<Record<FighterId, number>> = {}
/** 擋下攻擊後的防禦硬直：這段時間內不能收盾、跳躍或閃避 */
const shieldStunUntil: Partial<Record<FighterId, number>> = {}
/** 落地硬直（Landing Lag）：空中出招未結束或方向性空閃落地時的緩衝鎖定（毫秒） */
const landingLagMs: Partial<Record<FighterId, number>> = {}

function updateDodgeStale(f: FighterState, dt: number) {
  const st = dodgeStale[f.id]
  if (!st || st.level <= 0) { f.dodgeStale = 0; return }
  if (f.fsm === 'DODGE') { f.dodgeStale = st.level; return }
  if (st.cooldownSec > 0) {
    st.cooldownSec = Math.max(0, st.cooldownSec - dt)
  } else {
    st.level = Math.max(0, st.level - STALE_RECOVERY_RATE * dt)
  }
  f.dodgeStale = st.level
}

function startDodge(f: FighterState, kind: 'roll' | 'spot' | 'air', dx: number, dy: number) {
  const d = DODGE[kind]
  const rb = runtime.bodies[f.id]!
  const st = dodgeStale[f.id] ?? (dodgeStale[f.id] = { level: 0, cooldownSec: 0 })
  const curStale = st.level
  const isDirAir = kind === 'air' && Math.hypot(dx, dy) > 0.2

  // 1. 無敵時間隨疲勞度縮水（最低保留約 4 幀 = 67ms）
  const invuln = Math.max(67, Math.round(d.invuln * (1.0 - curStale * 0.65)))
  // 2. 總動作與收招硬直隨疲勞度拉長（最多增加 18 幀 = 300ms；方向性空閃自帶長自由落體硬直）
  const baseTotal = isDirAir ? DODGE.air.dirTotal : d.total
  const extraEndlag = Math.round(curStale * 300)
  const total = baseTotal + extraEndlag + (kind === 'roll' && dx !== 0 && dx === -f.facing[0] ? 35 : 0)
  // 3. 翻滾移動距離隨疲勞度衰減 20%～28%
  const speedScale = kind === 'roll' ? (1.0 - curStale * 0.28) : 1.0

  // 累加疲勞度並重置恢復冷卻
  st.level = Math.min(1.0, st.level + STALE_PER_DODGE)
  st.cooldownSec = STALE_RECOVERY_DELAY
  f.dodgeStale = st.level

  dodgeTotal[f.id] = total
  dodgeSpeedScale[f.id] = speedScale
  const isStale = curStale >= 0.5
  if (isStale) addFx({ kind: 'burst', pos: [f.pos[0], f.pos[1] + 0.2, 0], color: '#a1a1aa', ttl: 360, count: 8, speed: 3, size: 0.12 })
  f.dodgeKind = kind
  f.dodgeMs = total
  f.dodgeDir = [dx, dy]
  f.invulnMs = Math.max(f.invulnMs, invuln)
  if (kind === 'roll' && dx) f.facing = [-dx as -1 | 1, 0] // 翻滾後轉身面向原本對手方向
  if (kind === 'air') { f.airDodgeUsed = true; rb.setGravityScale(0, true) }
  if ((kind === 'roll' || kind === 'spot') && runtime.gameMs <= (shieldEscWatchUntil[f.id] ?? 0)) {
    shieldEscWatchUntil[f.id] = 0
    if (kind === 'spot') {
      getHabitTracker(f.id).shieldEscape.record('SPOT_DODGE')
    } else {
      const ne = nearestEnemyOf(f.id)
      const rollTowardEnemy = ne && Math.sign(dx) === Math.sign(ne.pos[0] - f.pos[0])
      getHabitTracker(f.id).shieldEscape.record(rollTowardEnemy ? 'ROLL_BEHIND' : 'ROLL_AWAY')
    }
  } else if (kind === 'air' && runtime.gameMs <= (airDisadvWatchUntil[f.id] ?? 0)) {
    airDisadvWatchUntil[f.id] = 0
    getHabitTracker(f.id).airDisadvantage.record('AIRDODGE')
  }
  rb.setLinvel({ x: 0, y: 0, z: 0 }, true)
  setFsm(f, 'DODGE')
  sfx('dodge')
  // 疲勞度 >= 50% 時殘影與光環明顯變灰暗，讓雙方一眼看出破綻
  addFx({ kind: 'ring', pos: [f.pos[0], f.pos[1] - (kind === 'air' ? 0 : 0.45), 0], color: isStale ? '#71717a' : '#6cc8ff', ttl: isStale ? 210 : 280, radius: isStale ? 1.0 : 1.25 })
  addFx({ kind: 'afterimage', pos: [f.pos[0], f.pos[1], 0], yaw: f.facing[0] >= 0 ? Math.PI / 2 : -Math.PI / 2, color: isStale ? '#52525b' : '#bfe6ff', ttl: isStale ? 190 : 260 })
}
function updateDodge(f: FighterState, dt: number) {
  const rb = runtime.bodies[f.id]!
  const kind = f.dodgeKind ?? 'spot'
  const d = DODGE[kind]
  const elapsed = (dodgeTotal[f.id] ?? d.total) - f.dodgeMs
  f.dodgeMs -= dt * 1000
  const [dx, dy] = f.dodgeDir
  const isDirAir = kind === 'air' && Math.hypot(dx, dy) > 0.2
  const isStale = (f.dodgeStale ?? 0) >= 0.5

  // 空中閃避途中落地：觸發重落地硬直（方向性空閃約 25 幀 = 420ms，原地空閃約 13 幀 = 220ms）
  if (kind === 'air' && f.grounded && elapsed > 60) {
    rb.setGravityScale(1, true)
    f.dodgeKind = null
    f.dodgeMs = 0
    f.invulnMs = 0
    landingLagMs[f.id] = isDirAir ? 420 : 220
    setFsm(f, 'ATTACK_RECOVERY')
    rb.setLinvel({ x: rb.linvel().x * 0.35, y: 0, z: 0 }, true)
    sfx('land', 0.65)
    addFx({ kind: 'ring', pos: [f.pos[0], f.pos[1] - 0.55, 0], color: '#a1a1aa', ttl: 260, radius: isDirAir ? 1.35 : 0.95 })
    return
  }

  if (kind !== 'spot') {
    if (kind === 'air' && elapsed >= 70 && elapsed <= 267 && !f.grounded) {
      const curInp = latestInputs[f.id]
      if (curInp && tryGrabLedge(f, curInp)) return
    }
    if (elapsed < d.move) {
      const spd = d.speed * (dodgeSpeedScale[f.id] ?? 1)
      rb.setLinvel({ x: dx * spd, y: kind === 'air' ? dy * spd : rb.linvel().y, z: 0 }, true)
      f.scratchTrail = (f.scratchTrail ?? 0) - dt * 1000
      if (f.scratchTrail <= 0) {
        f.scratchTrail = isStale ? 75 : 50
        addFx({ kind: 'afterimage', pos: [f.pos[0], f.pos[1], 0], yaw: f.facing[0] >= 0 ? Math.PI / 2 : -Math.PI / 2, color: isStale ? '#52525b' : '#bfe6ff', ttl: isStale ? 170 : 240 })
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
  // 用這一幀 updateFighter 讀好的輸入。不能再呼叫 readInput：它會「吃掉」按下的邊緣（pressed 變 false），技能 hook 就永遠偵測不到按了跳躍／特招
  const inp = latestInputs[f.id]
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
      triggerZoom('kill', t, f)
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
    spawnProjectile: (p) => {
      const hm = applyProjHeat(f, sk)
      addProjectile({
        owner: f.id, pos: [...p.pos], vel: aimVel(f, sk, p.vel, inp?.moveX ?? 0, inp?.moveY ?? 0), radius: p.radius, ttlMs: p.ttlMs, pierce: !!p.pierce, color: p.color,
        gravity: p.gravity, explodeRadius: p.explodeRadius, steerable: p.steerable, maxRange: p.maxRange, homing: p.homing ?? sk.def.homing, landZone: p.landZone,
        source: { def: sk.def, hitSet: new Set(), kbMult: sk.kbMult * (p.kbMult ?? 1) * hm, dmgMult: sk.dmgMult * (p.dmgMult ?? 1) * hm },
      })
    },
    spawnSummon: (opts = {}) => {
      if (opts.label && !magicTrySummon(f.id, sk.def.id, opts.label)) return // 這位同學的血不夠，叫不出來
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
        style: opts.style,
        label: opts.label,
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
    fx: (spec) => {
      // 舌頭（青蛙／奧姆系角色的光束）要黏在本體上：記下相對施放者的位置，渲染時跟著本體走
      const tongue = spec.kind === 'beam' && ['frogger', 'ladyfrog', 'omnelle', 'omnom'].includes(spec.char ?? f.character)
      return addFx({
        char: f.character, ...spec, color: spec.color ?? PLAYER_COLORS[f.id],
        ...(tongue ? { follow: f.id, followOff: [spec.pos[0] - f.pos[0], spec.pos[1] - f.pos[1], spec.pos[2] - f.pos[2]] as Vec3 } : {}),
      })
    },
    nearestEnemy: () => nearestEnemyOf(f.id),
    isGrounded: () => f.grounded,
    strike: (override) => {
      if (sk.def.hitbox) runHitbox(f, sk, { ...sk.def.hitbox, ...override })
    },
    resetHits: () => { sk.hitSet.clear() },
    triggerUltCutin: (caughtCount?: number, victimIds?: FighterId[]) => {
      sk.scratch._ultConnected = true
      releaseUltTelegraph(f.id)
      f.invulnMs = Math.max(f.invulnMs, 2600)
      sfx('ultStart')
      playCharUltSfx(f.character, 'start')
      const ch = CHARACTERS[f.character]
      const trigSpec = resolveUltimateTriggerSpec(f.character)
      const arch = classifyUltimateArchetype(sk.def, f.character)
      const launchCutinAndStage = () => {
        if (store().phase !== 'playing' || !f.alive) return
        ultFreeze = { caster: f.id, until: runtime.gameMs + 1450 }
        if (victimIds && victimIds.length > 0) {
          ultimateArbiter.enterCinematicCapture(f.id, victimIds)
          ultimateFlow.onUltimateHitConnected({
            casterId: f.id,
            charId: f.character,
            victimIds,
            anchorX: f.pos[0],
            anchorY: Math.max(0.8, f.pos[1]),
            facingSign: f.facing[0] >= 0 ? 1 : -1,
            enterCutsceneStage: false,
          })
        } else {
          ultimateArbiter.enterCinematicCapture(f.id, [])
          ultimateCameraDirector.onUltimateHitVictim(false)
        }
        runtime.hitstopMs = Math.max(runtime.hitstopMs, Math.max(380, trigSpec.captureFreezeFrames * (1000 / 60)))
        const cutin = {
          charId: f.character,
          casterId: f.id,
          name: ch.name,
          skillName: sk.def.name,
          color: ch.color,
          ultStyle: sk.def.ultStyle ?? ('catch' as const),
          archetype: arch,
          caughtCount,
          victimIds,
          useDualTrack: !!(victimIds && victimIds.length > 0),
          isolatedVictimsOnly: !!(victimIds && victimIds.length > 0),
        }
        const isIso = !!(victimIds && victimIds.length > 0)
        const mainDur = getUltimateStoryboard(f.character).totalDurationMs
        if (isCinematicUltChar(f.character)) {
          ultTimelineClock.start({
            charId: f.character,
            casterId: f.id,
            victimIds,
            isIsolatedStudio: isIso,
            cutinMs: 1100,
            mainDurationMs: mainDur,
          })
          broadcastNetEvent({
            kind: 'ultClock',
            op: 'start',
            charId: f.character,
            casterId: f.id,
            victimIds,
            isIsolatedStudio: isIso,
            cutinMs: 1100,
            mainDurationMs: mainDur,
          })
        }
        store().triggerUltCutin(cutin)
        const activeCutin = store().ultCutin
        broadcastNetEvent({ kind: 'ultCutin', data: activeCutin ? { ...cutin, line: activeCutin.line, origLine: activeCutin.origLine } : cutin })
        addFx({ kind: 'ring', pos: [...f.pos], color: ch.color, ttl: 480, radius: 3.4, plane: 'vertical' })
      }
      if (victimIds && victimIds.length > 0 && !captureSlowMoBridge.isActive) {
        const fsAll = store().fighters
        const vf = fsAll[victimIds[0]]
        const mx = vf ? (f.pos[0] + vf.pos[0]) * 0.5 : f.pos[0]
        const my = vf ? (f.pos[1] + vf.pos[1]) * 0.5 : f.pos[1]
        _ultImpactVec.set(mx, my, 0)
        captureSlowMoBridge.triggerCaptureSequence(_ultImpactVec, 8, 12, launchCutinAndStage)
      } else {
        launchCutinAndStage()
      }
    },
    holdTarget: (t, pos, hitstunMs = 360) => {
      if (!t.alive || t.id === f.id) return
      const trb = runtime.bodies[t.id]
      if (!trb) return
      heldBySkillFrame[t.id] = simTickFrame
      const y = liftOutOfTerrain(pos[0], pos[1])
      trb.setGravityScale(0, true)
      trb.setTranslation({ x: pos[0], y, z: 0 }, true)
      trb.setLinvel({ x: 0, y: 0, z: 0 }, true)
      t.pos = [pos[0], y, 0]
      t.vel = [0, 0, 0]
      t.invulnMs = 0
      t.hitstunMs = Math.max(t.hitstunMs, hitstunMs)
      if (t.skill) endSkill(t)
      setFsm(t, 'HITSTUN')
    },
    hitTarget: (t, opts) => {
      if (!t.alive || t.id === f.id) return
      // 保證大招抓投與範圍鎖定命中必穿護盾且不受無敵保護干擾，確保完整打出傷害與擊飛
      t.invulnMs = 0
      const hitDef: SkillDef = {
        ...sk.def,
        bypassShield: true,
        damage: opts?.damage ?? sk.def.damage,
        knockback: opts?.kb ?? sk.def.knockback,
      }
      const src: HitSource = {
        def: hitDef,
        hitSet: new Set(),
        kbMult: sk.kbMult * (opts?.kbMult ?? 1),
        dmgMult: sk.dmgMult * (opts?.dmgMult ?? 1),
      }
      applyHit(f, t, src, [...f.pos], 'ult')
    },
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
      ; (w.fx as any).spin = 1.4
      w.pos[0] += w.vel[0] * dt; w.pos[1] += w.vel[1] * dt
      if (!b.back) {
        for (const p of st.platforms) {
          const pp = getPlatformPos(p, runtime.stageTime)
          const px = Array.isArray(pp) ? pp[0] : (pp as { x: number }).x
          const py = platformSurfaceY(p, pp, w.pos[0])
          if (Math.abs(w.pos[0] - px) <= p.w / 2 + R * 0.25 && w.pos[1] + R * 0.55 >= py - PLATFORM_THICKNESS && w.pos[1] - R * 0.55 <= py) {
            b.back = true
            break
          }
        }
      }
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
      ; (w.fx as any).spin = Math.min(1.4, spd / 9)
    if (spd < 0.6 && w.ttlMs < 19800) { removeFx(w.fx.id); wheels.splice(i, 1); continue }
    w.vel[1] -= 5 * dt
    w.pos[0] += w.vel[0] * dt
    w.pos[1] += w.vel[1] * dt
    // 場地地面
    if (Math.abs(w.pos[0]) < st.half.x && hasGround(st, w.pos[0]) && w.pos[1] - R <= 0.5 && w.vel[1] < 0) { w.pos[1] = 0.5 + R; w.vel[1] = Math.abs(w.vel[1]) * 0.8; if (w.wild) { w.vel[0] += (Math.random() - 0.5) * 16; w.vel[1] = Math.max(w.vel[1], 5 + Math.random() * 5) } }
    // 層板（上方彈起＋下方阻擋反彈，避免飛輪從底下往上穿越）
    st.platforms.forEach((p, pi) => {
      const pp = getPlatformPos(p, runtime.stageTime)
      const px = Array.isArray(pp) ? pp[0] : (pp as { x: number }).x
      const py = platformSurfaceY(p, pp, w.pos[0])
      const botY = py - PLATFORM_THICKNESS
      if (Math.abs(w.pos[0] - px) < p.w / 2 + 0.2) {
        if (prevY - R >= py - 0.14 && w.pos[1] - R <= py && w.vel[1] < 0) {
          w.pos[1] = py + R
          w.vel[1] = Math.abs(w.vel[1]) * 0.8
          if (w.wild) { w.vel[0] += (Math.random() - 0.5) * 16; w.vel[1] = Math.max(w.vel[1], 5 + Math.random() * 5) }
        } else if (prevY + R <= botY + 0.14 && w.pos[1] + R >= botY && w.vel[1] > 0) {
          w.pos[1] = botY - R
          w.vel[1] = -Math.abs(w.vel[1]) * 0.65
        }
      }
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
    f.statusKind = null; f.statusMs = 0; f.elementAura = null; f.elementAuraMs = 0; f.slowFactor = 1; f.caged = false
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
  // 對帳：避免 resetSimStage() 或 HMR 熱重載清掉 nishikiFish 後，ttl=1e9 的殘留 koi 金魚永遠卡在畫面上
  const liveKoi = new Set<number>()
  for (const arr of Object.values(nishikiFish)) for (const x of arr) liveKoi.add(x.id)
  for (let i = runtime.fx.length - 1; i >= 0; i--) {
    const fx = runtime.fx[i]
    if (fx.kind === 'summon' && fx.model === 'koi' && fx.ttl > 1e6 && !liveKoi.has(fx.id)) removeFx(fx.id)
  }
  for (const p of runtime.projectiles) {
    const h = (p as any).heavyMs as number | undefined
    if (!h || h <= 0) continue
      ; (p as any).heavyMs = h - dtMs
    p.vel[1] -= 3 * 12 * dt
  }
  for (const s2 of runtime.summons) {
    const h = (s2 as any).heavyMs as number | undefined
    if (!h || h <= 0) continue
      ; (s2 as any).heavyMs = h - dtMs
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
const ultPickupLockUntil: Partial<Record<FighterId, number>> = {}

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

function resolveHoldSkill2Def(f: FighterState) {
  const lo = CHARACTERS[f.character]?.loadout
  if (!lo) return undefined
  let def = getSkill(lo.skill2)
  if (f.character === 'hakuri') {
    const wn = zouLast[f.id]?.name
    const src = wn === '淵天' ? 'chihiro' : wn === '飛宗' ? 'samura' : wn === '刳雲' ? 'sojo' : null
    if (src) def = getSkill(CHARACTERS[src].loadout.skill2) ?? def
    else if (wn === '勾罪' || wn === '酌搖') def = getSkill(`hakuri.s2.${wn}`) ?? def
  }
  if (f.character === 'firefly' && (getMechanic(f.id)?.activeMs ?? 0) > 0) {
    def = def ? (getSkill(def.id.replace(/^firefly\./, 'sam.')) ?? def) : def
  }
  if ((f.character === 'chess' || f.character === 'xiangqi' || f.character === 'mahjong') && (chessForm[f.id] ?? 0) > 0 && def) {
    def = getSkill(`${def.id}.${chessForm[f.id]}`) ?? def
  }
  if (f.character === 'guardian' && guardianWeapon[f.id] === 1 && def) {
    def = getSkill(`${def.id}.bow`) ?? def
  }
  return def
}
function canUseHoldSkill2(f: FighterState): boolean {
  const def = resolveHoldSkill2Def(f)
  if (!def || def.requiresUlt) return false
  if ((f.cooldowns[def.id] ?? 0) > 0) return false
  if (!ammoAllows(f.id, f.character, def.id)) return false
  if (!magicCanUse(f.id, def.id)) return false
  return true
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
  if (isDownSpecial && f.character !== 'desscaras' && f.character !== 'rintaro' && f.character !== 'kaoruko' && f.character !== 'chess' && f.character !== 'xiangqi' && f.character !== 'mahjong' && f.character !== 'chisato' && f.character !== 'takina' && f.character !== 'march7th' && f.character !== 'guardian' && !COUNTER_CHARS.includes(f.character) && def.id !== 'samura.down' && !def.id.startsWith('hakuri.down.')) { // 座村的黑羽換位、三月七命途切換、守護者武器切換、凜太郎/薰子同學切換，空中也要能用
    const diveType = isDiveSkill(def)
    if (f.grounded && diveType) def = getSkill(`${kitOwner}.gdown`) ?? def
    else if (!f.grounded && !diveType) def = getSkill(`${kitOwner}.dive`) ?? def
  }
  if (f.character === 'firefly' && (getMechanic(f.id)?.activeMs ?? 0) > 0) def = getSkill(def.id.replace(/^firefly\./, 'sam.')) ?? def // 薩姆形態：換成薩姆招式
  if ((f.character === 'chess' || f.character === 'xiangqi' || f.character === 'mahjong') && (slot === 'skill1' || slot === 'skill2') && (chessForm[f.id] ?? 0) > 0) { // 棋子型態：換成該棋子的招式
    const alt = getSkill(`${def.id}.${chessForm[f.id]}`)
    if (alt) { def = alt; weaponKit = true }
  }
  if (f.character === 'guardian' && guardianWeapon[f.id] === 1 && def.id !== 'guardian.down') { // 利貝拉 Type.B 長弓型態：全面切換成弓手專屬招式
    const alt = getSkill(`${def.id}.bow`)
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
  if (def.requiresUlt && (!f.ultReady || (ultPickupLockUntil[f.id] ?? 0) > runtime.gameMs)) return false
  if (def.id === 'raloud.up' && (wheelCounts[f.id] ?? 0) >= MAX_WHEELS) { sfx('block'); return false } // 輪子到上限：踩不了
  if (!ammoAllows(f.id, f.character, def.id)) { sfx('block'); return false } // NIKKE：填彈中／彈匣空了不能開火
  if (!def.requiresUlt && isProjLocked(f.id, def.id)) { sfx('block'); return false } // 彈幕過熱：投射物招式暫時鎖住
  if (!magicCanUse(f.id, def.id)) { sfx('block'); return false } // 魔法 HP 不夠，叫不出來
  magicSpend(f.id, def.id)
  if (isUpSpecial && !f.grounded) f.upSpecialUsed++
  if (isDownSpecial && f.character !== 'rintaro' && f.character !== 'kaoruko') f.ledgeCd = Math.max(f.ledgeCd, 650) // 下+特招（俯衝等）剛放完不要立刻被吸去抓邊
  f.diveStartY = isDownSpecial && !f.grounded ? f.pos[1] : null
  if (runtime.gameMs <= (shieldEscWatchUntil[f.id] ?? 0)) {
    shieldEscWatchUntil[f.id] = 0
    getHabitTracker(f.id).shieldEscape.record('ATTACK_OOS')
  }
  if (!f.grounded && runtime.gameMs <= (airDisadvWatchUntil[f.id] ?? 0)) {
    airDisadvWatchUntil[f.id] = 0
    getHabitTracker(f.id).airDisadvantage.record('PANIC_AERIAL')
  }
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
    f.ultHoldDmg = 0
    f.ultHoldMs = 0
    smashBallDropManager.consumeOrClearFinalSmash(f.id)
    const arch = classifyUltimateArchetype(def, f.character)
    if (!f.grounded) {
      const rbAir = runtime.bodies[f.id]
      if (rbAir) {
        const lvAir = rbAir.linvel()
        _aerialUltAdapter.position.set(f.pos[0], f.pos[1], 0)
        _aerialUltAdapter.velocity.set(lvAir.x, lvAir.y)
        _aerialUltAdapter.facingSign = f.facing[0] >= 0 ? 1 : -1
        _aerialUltAdapter.isGrounded = false
        _aerialUltAdapter.ignoreGravity = false
        if (aerialUltimateHandler.onAerialUltimateActivated(_aerialUltAdapter)) {
          rbAir.setGravityScale(0, true)
          rbAir.setLinvel({ x: _aerialUltAdapter.velocity.x, y: 0, z: 0 }, true)
        }
      }
    }
    const freezeFrames = Math.round(1100 / (1000 / 60))
    ultimateFlow.activateUltimate(f.id, {
      archetype: arch,
      charId: f.character,
      superFreezeFrames: freezeFrames,
      skipSuperFreezeOnStart: def.ultStyle === 'catch',
      cutsceneSpec: getCutsceneSpecForArchetype(resolveUltCinematicProfile(f.character).archetype),
    })
    const ch = CHARACTERS[f.character]
    if (def.ultStyle === 'catch') {
      // 突進捕獲型大招：賦予起手無敵與突進音效（無語音合成 TTS，台詞改以分鏡字幕呈現）
      f.invulnMs = Math.max(f.invulnMs, def.startupMs + 60)
      sfx('ultStart')
      playCharUltSfx(f.character, 'start')
      sfx('swing', 0.95)
      runtime.hitstopMs = Math.max(runtime.hitstopMs, 80)
      addFx({ kind: 'ring', pos: [...f.pos], color: ch.color, ttl: 260, radius: 2.2, plane: 'vertical' })
    } else {
      f.invulnMs = Math.max(f.invulnMs, def.startupMs + def.activeMs + def.recoveryMs + 600)
      sfx('ultStart')
      playCharUltSfx(f.character, 'start')
      runtime.hitstopMs = Math.max(runtime.hitstopMs, 420)
      let frozenVictimIds: FighterId[] | undefined
      if (def.ultStyle === 'charge' || def.id === 'zhongli.ult') {
        const lockedPos: Partial<Record<FighterId, [number, number]>> = {}
        const fighters = store().fighters
        for (const oid of getActiveFighterIds()) {
          if (oid === f.id) continue
          const of = fighters[oid]
          const orb = runtime.bodies[oid]
          if (of?.alive && orb) {
            const tp = orb.translation()
            lockedPos[oid] = [tp.x, tp.y]
            orb.setGravityScale(0, true)
            orb.setLinvel({ x: 0, y: 0, z: 0 }, true)
            of.vel = [0, 0, 0]
          }
        }
        frozenVictimIds = Object.keys(lockedPos) as FighterId[]
        ultFreeze = {
          caster: f.id,
          until: runtime.gameMs + 420 + def.startupMs + def.activeMs + 250,
          freezeAll: true,
          launched: new Set<FighterId>(),
          lockedPos,
        }
      }
      const cutin = {
        charId: f.character,
        casterId: f.id,
        name: ch.name,
        skillName: def.name,
        color: ch.color,
        ultStyle: def.ultStyle ?? ('barrage' as const),
        archetype: arch,
        victimIds: frozenVictimIds,
        useDualTrack: false,
        isolatedVictimsOnly: false,
      }
      if (isCinematicUltChar(f.character)) {
        // 原場地大招：技能一結束就會 endEarly，所以時間軸要壓縮到技能實際長度，三個分鏡才都演得到
        const mainDur = Math.min(getUltimateStoryboard(f.character).totalDurationMs, def.startupMs + def.activeMs + def.recoveryMs)
        ultTimelineClock.start({
          charId: f.character,
          casterId: f.id,
          victimIds: frozenVictimIds,
          isIsolatedStudio: false,
          cutinMs: 1100,
          mainDurationMs: mainDur,
        })
        broadcastNetEvent({
          kind: 'ultClock',
          op: 'start',
          charId: f.character,
          casterId: f.id,
          victimIds: frozenVictimIds,
          isIsolatedStudio: false,
          cutinMs: 1100,
          mainDurationMs: mainDur,
        })
      }
      store().triggerUltCutin(cutin)
      const activeCutin = store().ultCutin
      broadcastNetEvent({ kind: 'ultCutin', data: activeCutin ? { ...cutin, line: activeCutin.line, origLine: activeCutin.origLine } : cutin })
      addFx({ kind: 'ring', pos: [...f.pos], color: ch.color, ttl: 480, radius: 3.2, plane: 'vertical' })
    }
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
        landingLagMs: 183,
        autoCancelAfterMs: 367,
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
    } else if (inp.moveY > 0.5) {
      activeDef = {
        ...def,
        name: '空中上挑（Up-Air）',
        startupMs: 75,
        activeMs: 135,
        recoveryMs: 185,
        landingLagMs: 117,
        autoCancelAfterMs: 300,
        damage: Math.max(def.damage, 7.5),
        hitbox: { offset: [0, 0.72, 0.2], radius: 1.48 },
        knockback: { dir: [0, 0.97, 0.24], base: 7.4, scaling: 11.2 },
        comboStarter: true,
        minHitstunMs: 310,
      }
    } else if (Math.abs(inp.moveX) < 0.35 && Math.abs(inp.moveY) < 0.35) {
      activeDef = {
        ...def,
        name: '空中旋轉迴踢',
        startupMs: 70,
        activeMs: 190,
        recoveryMs: 160,
        landingLagMs: 117,
        autoCancelAfterMs: 300,
        damage: Math.max(def.damage, 8),
        hitbox: { offset: [0, 0.1, 0], radius: 1.55 },
        knockback: { dir: [0, 0.88, 0.48], base: 6.4, scaling: 5.8, radial: true },
        comboStarter: true,
        minHitstunMs: 320,
        hooks: {
          ...def.hooks,
          onActive(c) {
            def.hooks?.onActive?.(c)
            c.fx({ kind: 'ring', pos: [c.caster.pos[0], c.caster.pos[1] + 0.1, 0], color: '#38bdf8', ttl: 220, radius: 1.55, plane: 'vertical' })
          },
        },
      }
    } else {
      activeDef = {
        ...def,
        landingLagMs: def.landingLagMs ?? 133,
        autoCancelAfterMs: def.autoCancelAfterMs ?? 317,
      }
    }
  } else if (
    f.grounded &&
    slot === 'attack' &&
    Math.abs(inp.moveY) < 0.45 &&
    Math.abs(inp.moveX) > 0.6 &&
    Math.abs(f.vel[0]) >= RUN_SPEED * 0.62
  ) {
    // 衝刺攻擊（Dash Attack）：奔跑切入中按下普攻 → 向前滑行突擊，但收招較長易被盾反抓投懲罰
    const slideDir = Math.sign(f.vel[0]) || f.facing[0]
    f.facing = [slideDir, 0]
    activeDef = {
      ...def,
      name: '衝刺突擊（Dash Attack）',
      startupMs: 85,
      activeMs: 130,
      recoveryMs: 265,
      chain: undefined,
      damage: Math.max(def.damage, 9.5),
      hitbox: { offset: [0, 0.15, 0.95], radius: 1.42 },
      knockback: { dir: [0, 0.5, 0.92], base: 9.5, scaling: 11.5 },
      hooks: {
        ...def.hooks,
        onActive(c) {
          def.hooks?.onActive?.(c)
          c.setLocalVelocity(0, 0.5, 14.5)
          c.fx({ kind: 'burst', pos: [c.caster.pos[0], c.caster.pos[1] - 0.35, 0], color: '#f8fafc', ttl: 220, count: 8, speed: 5, size: 0.14 })
          c.fx({ kind: 'afterimage', pos: [...c.caster.pos], yaw: slideDir >= 0 ? Math.PI / 2 : -Math.PI / 2, color: CHARACTERS[c.caster.character]?.color ?? '#f8fafc', ttl: 200 })
        },
      },
    }
  }
  if (ENERGY_ABSORB_CHARS.has(f.character) && slot === 'skill1' && inp.moveY < -0.6) {
    // 能量吸收罩（ABSORB）：僅吞噬能量型投射物並轉為扣減自身 % 回血
    f.absorbMs = Math.max(f.absorbMs ?? 0, 560)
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
  // 大招發動第 1 幀：記錄安全退路錨點（Post-Final Smash Safe Anchor），若原本在地面舞台內則記住原座標，若在場外或高空則設為舞台中央上方 (0, 3.2)
  const stg = getStage()
  const safeUltPos: Vec3 = f.grounded && Math.abs(f.pos[0]) <= stg.half.x - 1.2 && hasGround(stg, f.pos[0])
    ? [f.pos[0], Math.max(0.95, f.pos[1]), 0]
    : [0, 3.2, 0]
  let initChargeMs = 0
  let initChargeRatio = 0
  let initReleased = !activeDef.charge
  if (activeDef.charge && !activeDef.charge.hidden) {
    if (slot === 'smash') {
      smashChargeController.beginCharge(f.id)
    } else {
      const chgInit = chargeStorageController.onChargeSpecialStarted(f.id, activeDef.id)
      f.storedCharge = 0
      if (chgInit.mode === 'FIRE_IMMEDIATELY') {
        initChargeMs = activeDef.charge.maxMs
        initChargeRatio = 1
        initReleased = true
        addFx({ kind: 'ring', pos: [...f.pos], color: '#fde047', ttl: 260, radius: 1.6, plane: 'vertical' })
      } else if (chgInit.initialRatio > 0) {
        initChargeMs = chgInit.initialRatio * activeDef.charge.maxMs
        initChargeRatio = chgInit.initialRatio
      }
    }
  }
  f.skill = {
    def: activeDef, slot, phase: 'startup', phaseMs: 0, hitSet: new Set(),
    kbMult: mech.kbMult * slotKbBoost, dmgMult: mech.dmgMult * slotDmgBoost,
    chargeMs: initChargeMs, chargeRatio: initChargeRatio, released: initReleased, ended: false,
    scratch: {
      _airStart: !f.grounded,
      _ultSafePos: activeDef.requiresUlt ? safeUltPos : undefined,
      _totalElapsedMs: 0,
      _shieldHit: false,
      _smashChargeMult: 1.0,
      _jabStep: slot === 'attack' && (activeDef.chain || activeDef.allowHitCancel) ? (activeDef.id.includes('2') ? 'JAB_2' : 'JAB_1') : null,
    },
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

const _fsPool: FighterFootstoolParticipant[] = []
const _fsParticipants: FighterFootstoolParticipant[] = []

function stepFootstools(dt: number) {
  const s = store()
  const active = getActiveFighterIds()
  _fsParticipants.length = 0
  let count = 0
  for (let i = 0; i < active.length; i++) {
    const id = active[i]
    const f = s.fighters[id]
    if (!f) continue
    const meta = footstoolSystem.getMeta(id)
    const sc = CHARACTERS[f.character]?.scale ?? 1
    let p = _fsPool[count]
    if (!p) {
      p = {
        id,
        x: 0,
        feetY: 0,
        velX: 0,
        velY: 0,
        isGrounded: false,
        isDead: false,
        teamId: -1,
        jumpPressedBufferFrames: 0,
        justSpentAirJumpFrames: 0,
        hitstunFrames: 0,
        isAttacking: false,
        isAirdodging: false,
        isHangingOnLedge: false,
        consecutiveFootstoolsPerformed: 0,
        isIntangible: false,
        footstoolStunRemainingFrames: 0,
        airborneFootstooled: false,
        headBoxCenterOffsetY: 1.02 * sc,
        headBoxHalfWidth: 0.45 * sc,
        headBoxHalfHeight: 0.3 * sc,
        footBoxHalfWidth: 0.4 * sc,
      }
      _fsPool[count] = p
    }
    p.id = id
    p.x = f.pos[0]
    p.feetY = f.pos[1] - HALF
    p.velX = f.vel[0]
    p.velY = f.vel[1]
    p.isGrounded = f.grounded
    p.isDead = !f.alive
    p.teamId = s.teamMode ? (s.teams[id] ?? -1) : -1
    p.jumpPressedBufferFrames = meta.jumpPressedBufferFrames
    p.justSpentAirJumpFrames = meta.justSpentAirJumpFrames
    p.hitstunFrames = f.fsm === 'HITSTUN' ? Math.max(1, Math.ceil(f.hitstunMs / (1000 / 60))) : 0
    p.isAttacking = isAttackState(f.fsm)
    p.isAirdodging = f.fsm === 'DODGE' && f.dodgeKind === 'air'
    p.isHangingOnLedge = f.fsm === 'LEDGE'
    p.consecutiveFootstoolsPerformed = meta.consecutiveFootstoolsPerformed
    p.isIntangible = f.invulnMs > 0 || (f.revivalMs ?? 0) > 0 || !!(ultFreeze && runtime.gameMs < ultFreeze.until && id !== ultFreeze.caster)
    p.footstoolStunRemainingFrames = meta.footstoolStunRemainingFrames
    p.airborneFootstooled = meta.airborneFootstooled
    p.headBoxCenterOffsetY = 1.02 * sc
    p.headBoxHalfWidth = 0.45 * sc
    p.headBoxHalfHeight = 0.3 * sc
    p.footBoxHalfWidth = 0.4 * sc
    _fsParticipants.push(p)
    count++
  }

  const events = footstoolSystem.update(dt, _fsParticipants)
  for (let i = 0; i < events.length; i++) {
    const ev = events[i]
    const att = s.fighters[ev.attackerId]
    const vic = s.fighters[ev.victimId]
    const arb = runtime.bodies[ev.attackerId]
    const vrb = runtime.bodies[ev.victimId]
    if (!att || !vic || !arb || !vrb) continue

    const newAttY = ev.contactY + HALF
    arb.setTranslation({ x: att.pos[0], y: newAttY, z: 0 }, true)
    att.pos[1] = newAttY
    arb.setLinvel({ x: arb.linvel().x, y: ev.attackerLaunchVy, z: 0 }, true)
    att.vel[1] = ev.attackerLaunchVy
    if (ev.refundAirJump) att.jumpsLeft++
    setFsm(att, 'JUMP')

    if (vic.skill) endSkill(vic)
    vrb.setGravityScale(1, true)
    vic.footstoolStunMs = ev.victimStunFrames * (1000 / 60)
    if (!ev.victimWasGrounded) {
      const vx = vrb.linvel().x * 0.4
      const vy = Math.min(vrb.linvel().y, -9.5)
      vrb.setLinvel({ x: vx, y: vy, z: 0 }, true)
      vic.vel[0] = vx
      vic.vel[1] = vy
      vic.lastHitBy = att.id
      setFsm(vic, 'JUMP')
    } else {
      vrb.setLinvel({ x: 0, y: 0, z: 0 }, true)
      vic.vel[0] = 0
      vic.vel[1] = 0
      setFsm(vic, 'IDLE')
    }

    addFx({ kind: 'ring', pos: [ev.contactX, ev.contactY, 0], color: '#fde047', ttl: 300, radius: 1.35 })
    addFx({ kind: 'burst', pos: [ev.contactX, ev.contactY, 0], color: '#ffffff', ttl: 260, count: 10, speed: 5.5, size: 0.14 })
    sfx('jump', 1)
    sfx('hit', 0.35)
    rumble(att.id, 0.2, 50)
    rumble(vic.id, 0.3, 80)
  }
}

function endSkill(f: FighterState) {
  const sk = f.skill
  if (!sk) return
  smashChargeController.resetFighter(f.id)
  smashChargeAuraPool.releaseSlot(FIGHTER_NUM_ID[f.id] ?? 0)
  if (ultFreeze?.freezeAll && ultFreeze.caster === f.id) releaseUltFreeze()
  const wasUlt = !!sk.def.requiresUlt
  if (wasUlt) {
    releaseUltTelegraph(f.id)
    endClassmateUltAssist(f.id)
    f.absorbMs = 0
    const curCin = ultCinematicStage.getState()
    if (curCin && (!curCin.casterId || curCin.casterId === f.id)) {
      ultCinematicStage.requestExit(!!store().gameFinish)
    }
    if (ultimateArbiter.state.casterId === f.id || ultimateFlow.getActiveCasterId() === f.id) {
      ultimateFlow.terminateUltimate(false)
    }
    if (ultTimelineClock.casterId === f.id && !ultTimelineClock.isIsolatedStudio) {
      ultTimelineClock.endEarly()
      broadcastNetEvent({ kind: 'ultClock', op: 'end' })
    }
  }
  const safeAnchor = sk.scratch._ultSafePos as Vec3 | undefined
  if (Array.isArray(sk.scratch.caught)) {
    for (const tid of sk.scratch.caught as FighterId[]) runtime.bodies[tid]?.setGravityScale(1, true)
  }
  const rb = runtime.bodies[f.id]
  if (rb) {
    sk.def.hooks?.onEnd?.(makeCtx(f, sk, 0))
    if (f.fsm !== 'LEDGE' && !f.forceLedge) rb.setGravityScale(1, true)
    if (wasUlt) {
      // 大招結束四階段收尾管線（Post-Final Smash Transition + Ground-Snap Slam + Aerial Safety）：
      // 若大招最後一擊已直接打死最後一名對手觸發 GAME!（store().gameFinish），保留角色最帥終結位置與姿勢，不傳送！
      if (!store().gameFinish) {
        const stage = getStage()
        const cur = rb.translation()
        const segs = groundSegments(stage)
        const didConnectUlt = Boolean(sk.scratch._ultConnected || sk.hitSet.size > 0)
        const bottomBlastY = -(stage.blast?.minY ?? BLAST.minY)

        _slamPlatformsPool.length = 0
        for (let i = 0; i < segs.length; i++) {
          _slamPlatformsPool.push({ minX: segs[i].x0, maxX: segs[i].x1, topY: HALF })
        }
        for (let i = 0; i < stage.platforms.length; i++) {
          const pl = stage.platforms[i]
          const pp = getPlatformPos(pl, runtime.stageTime)
          _slamPlatformsPool.push({ minX: pp.x - pl.w * 0.5, maxX: pp.x + pl.w * 0.5, topY: pp.y + PLATFORM_THICKNESS * 0.5 + HALF })
        }

        const slamRes = resolveSlamRestoreGroundY(cur.x, cur.y, _slamPlatformsPool, bottomBlastY)
        const maxExtraAir = 1 + (CHARACTERS[f.character]?.extraJumps ?? 0)
        _aerialUltAdapter.position.set(cur.x, cur.y, 0)
        _aerialUltAdapter.velocity.set(rb.linvel().x, rb.linvel().y)
        _aerialUltAdapter.facingSign = f.facing[0] >= 0 ? 1 : -1
        _aerialUltAdapter.isGrounded = f.grounded || slamRes.landedOnSolidGround
        _aerialUltAdapter.maxAirJumps = maxExtraAir
        _aerialUltAdapter.remainingAirJumps = f.jumpsLeft
        _aerialUltAdapter.hasUsedUpSpecial = f.upSpecialUsed > 0
        _aerialUltAdapter.postUltimateSafetyFrames = 0

        let targetX = cur.x
        let targetY = cur.y
        let outVy = 0

        if (didConnectUlt && slamRes.landedOnSolidGround && !f.grounded && Math.abs(cur.y - slamRes.restoredY) > 0.35) {
          // 垂直空中亂舞砸地還原點對齊（Cloud / Ike Ground-Snap Slam Point）：精準落地並炸出衝擊波
          targetX = clamp(cur.x, -stage.half.x + 1.0, stage.half.x - 1.0)
          targetY = liftOutOfTerrain(targetX, slamRes.restoredY)
          rb.setTranslation({ x: targetX, y: targetY, z: 0 }, true)
          f.pos = [targetX, targetY, 0]
          addFx({ kind: 'ring', pos: [targetX, targetY - HALF + 0.1, 0], color: CHARACTERS[f.character]?.color ?? '#ffffff', ttl: 360, radius: 3.4, plane: 'horizontal' })
          runtime.shake = Math.max(runtime.shake, 0.45)
        } else {
          const isOffstageOrDeep = Math.abs(cur.x) > stage.half.x - 1.2 || !hasGround(stage, cur.x) || cur.y < -0.5 || cur.y > 11.5
          if (didConnectUlt && (!f.grounded || !slamRes.landedOnSolidGround)) {
            aerialUltimateHandler.onAerialCutsceneRestored(_aerialUltAdapter, bottomBlastY)
            outVy = _aerialUltAdapter.velocity.y
            f.invulnMs = Math.max(f.invulnMs, _aerialUltAdapter.postUltimateSafetyFrames * (1000 / 60))
          } else if (!didConnectUlt && !f.grounded) {
            aerialUltimateHandler.onAerialUltimateEnded(_aerialUltAdapter)
            outVy = _aerialUltAdapter.velocity.y
          }
          if (isOffstageOrDeep) {
            if ((sk.def.ultStyle === 'catch' || sk.def.ultStyle === 'charge') && Math.abs(cur.x) > stage.half.x - 1.5) {
              const edgeSeg = cur.x >= 0 ? segs[segs.length - 1] : segs[0]
              targetX = cur.x >= 0 ? edgeSeg.x1 - 1.5 : edgeSeg.x0 + 1.5
              targetY = 1.15
            } else if (safeAnchor && slamRes.landedOnSolidGround) {
              targetX = safeAnchor[0]
              targetY = safeAnchor[1]
            } else if (!slamRes.landedOnSolidGround) {
              targetX = cur.x
              targetY = _aerialUltAdapter.position.y
            } else {
              targetX = clamp(cur.x, -stage.half.x + 1.5, stage.half.x - 1.5)
              targetY = Math.max(1.2, slamRes.restoredY)
            }
            targetY = liftOutOfTerrain(targetX, targetY)
            rb.setTranslation({ x: targetX, y: targetY, z: 0 }, true)
            f.pos = [targetX, targetY, 0]
          }
        }
        rb.setLinvel({ x: 0, y: outVy, z: 0 }, true)
        f.vel = [0, outVy, 0]
        f.jumpsLeft = Math.max(f.jumpsLeft, maxExtraAir)
        f.upSpecialUsed = 0
        f.airDodgeUsed = false
        f.invulnMs = Math.max(f.invulnMs, 360)
        const chCol = CHARACTERS[f.character]?.color ?? '#fde047'
        addFx({ kind: 'ring', pos: [f.pos[0], f.pos[1] + 0.2, 0], color: '#ffffff', ttl: 260, radius: 2.4, plane: 'vertical' })
        addFx({ kind: 'burst', pos: [f.pos[0], f.pos[1] + 0.2, 0], color: chCol, ttl: 320, count: 14, speed: 5.5, size: 0.14 })
      }
      store().dissolveScreenFx(450)
    }
  }
  f.skill = null
  setFsm(f, f.grounded ? 'IDLE' : 'JUMP')
}

function enterActive(f: FighterState, sk: ActiveSkill, dt: number) {
  sk.phase = 'active'; sk.phaseMs = 0
  setFsm(f, 'ATTACK_ACTIVE')
  sk.hitSet.clear()
  sk.scratch._prevHb = undefined
  if (f.id === 'p1' && useTrainingStore.getState().enabled) {
    useTrainingStore.setState({
      lastMove: {
        name: sk.def.name.split('（')[0],
        startupF: Math.max(1, Math.round(sk.def.startupMs / 16.67)),
        activeF: Math.max(1, Math.round(sk.def.activeMs / 16.67)),
        recoveryF: Math.max(1, Math.round(sk.def.recoveryMs / 16.67)),
        damage: sk.def.damage,
      },
    })
  }
  const ch = sk.def.charge
  if (ch) {
    if (sk.slot === 'smash' && typeof sk.scratch._smashChargeMult === 'number') {
      const cm = sk.scratch._smashChargeMult as number
      sk.kbMult *= cm
      sk.dmgMult *= cm
    } else {
      // 擊退倍率採非線性曲線：輕微蓄力幾乎不加擊退，需接近蓄滿才有大幅提升
      sk.kbMult = lerp(ch.knockbackMult[0], ch.knockbackMult[1], Math.pow(sk.chargeRatio, 2.2))
      sk.dmgMult = lerp(ch.damageMult[0], ch.damageMult[1], sk.chargeRatio)
    }
  }
  const fxBefore = runtime.fx.length
  const ctx = makeCtx(f, sk, dt)
  sk.def.hooks?.onActive?.(ctx)
  // 為每位角色的普攻／猛擊／未自帶刀光的近戰招式自動綻放專屬客製化 3D 攻擊特效（142 角色零預設）
  const spawnedSlash = runtime.fx.slice(fxBefore).some((it) => it.kind === 'slash')
  if (!spawnedSlash && !sk.def.projectile && (sk.slot === 'attack' || sk.slot === 'smash' || sk.def.hitbox)) {
    const vfx = getCharVfxProfile(f.character)
    const hbOff = sk.def.hitbox?.offset ?? [0, 0.35, 0.7]
    const wOff = facingWorld(f, hbOff)
    const isSm = sk.slot === 'smash'
    const rad = isSm ? 1.85 : (sk.def.hitbox?.radius ?? 1.25) * 1.08
    addFx({
      kind: 'slash',
      char: f.character,
      pos: [f.pos[0] + wOff[0] * 0.55, f.pos[1] + Math.max(0.15, wOff[1]), 0],
      yaw: f.facing[0] >= 0 ? Math.PI / 2 : -Math.PI / 2,
      tilt: (f.comboCount % 2 === 1 ? -0.28 : 0.25),
      flip: f.comboCount % 2 === 1,
      color: vfx.primary,
      ttl: isSm ? 270 : 210,
      radius: rad,
    })
    addFx({
      kind: 'burst',
      char: f.character,
      pos: [f.pos[0] + wOff[0] * 0.85, f.pos[1] + Math.max(0.2, wOff[1]), 0],
      color: isSm ? vfx.secondary : vfx.primary,
      ttl: isSm ? 280 : 200,
      count: isSm ? 12 : 6,
      speed: isSm ? 6.5 : 4.2,
      size: isSm ? 0.16 : 0.12,
    })
  }
  const p = sk.def.projectile
  if (p) {
    const w = facingWorld(f, p.offset)
    const hm = applyProjHeat(f, sk)
    addProjectile({
      owner: f.id, pos: [f.pos[0] + w[0], f.pos[1] + w[1], 0], vel: aimVel(f, sk, [f.facing[0] * p.speed, 0, 0], ctx.aimX ?? 0, ctx.aimY ?? 0),
      radius: p.radius, ttlMs: p.lifetimeMs, pierce: p.pierce, color: p.color, gravity: p.gravity, explodeRadius: p.explodeRadius, homing: sk.def.homing,
      source: { def: sk.def, hitSet: new Set(), kbMult: sk.kbMult * hm, dmgMult: sk.dmgMult * hm },
    })
  }
}

/** 彈幕過熱：累積熱度並回傳這發投射物的威力倍率；剛過熱時播放冒煙提示（模型改為紅閃，不再顯示字樣） */
function applyProjHeat(f: FighterState, sk: ActiveSkill): number {
  const r = noteProjectileCast(f, sk)
  if (r.overheated) {
    addFx({ kind: 'burst', pos: [f.pos[0], f.pos[1] + 0.6, 0], color: '#ef4444', ttl: 520, count: 16, speed: 4, size: 0.2 })
    sfx('block')
  } else if (r.firstNote && r.mult < 0.85) {
    addFx({ kind: 'burst', pos: [f.pos[0], f.pos[1] + 0.9, 0], color: '#cbd5e1', ttl: 360, count: 6, speed: 2.2, size: 0.14 })
  }
  return r.mult
}

function clankProjectilesIfOverlap(att: FighterState, src: HitSource, center: Vec3, r: number) {
  if (runtime.projectiles.length === 0) return
  const meleeDmg = Math.max(1, src.def.damage * src.dmgMult * (CHARACTERS[att.character]?.damageMult ?? 1))
  for (const p of [...runtime.projectiles]) {
    if (isAlly(att.id, p.owner)) continue
    if (p.isTranscendent || p.canBeDestroyed === false || p.source.def.requiresUlt) continue
    if (Math.hypot(center[0] - p.pos[0], center[1] - p.pos[1]) > r + p.radius + 0.15) continue
    const pOwnerChar = store().fighters[p.owner]?.character
    const projDmg = Math.max(1, p.source.def.damage * p.source.dmgMult * (pOwnerChar ? (CHARACTERS[pOwnerChar]?.damageMult ?? 1) : 1))
    // 大亂鬥經典傷害差值判定：近戰傷害 >= (投射物傷害 - 8%) 即可將飛彈擊落消散
    if (meleeDmg >= projDmg - 8.0) {
      const clashPos: Vec3 = [...p.pos]
      addFx({ kind: 'ring', pos: clashPos, color: '#f8fafc', ttl: 240, radius: Math.max(0.85, p.radius * 2.1), plane: 'vertical' })
      addFx({ kind: 'burst', pos: clashPos, color: '#f1f5f9', ttl: 260, count: 10, speed: 5.5, size: 0.14 })
      addFx({ kind: 'burst', pos: clashPos, color: '#fde047', ttl: 200, count: 6, speed: 7.5, size: 0.1 })
      sfx('clank', 0.65, clashPos[0])
      // 若近戰傷害未壓倒性勝出（差距在 9% 內），給予揮擊者 3~4 幀微型頓幀
      if (meleeDmg < projDmg + 9.0) {
        runtime.hitstopMs = Math.max(runtime.hitstopMs, 55)
      }
      removeProjectile(p.id)
    }
  }
}

function pointToSegDistSq2D(px: number, py: number, ax: number, ay: number, bx: number, by: number): number {
  const abx = bx - ax
  const aby = by - ay
  const lenSq = abx * abx + aby * aby
  if (lenSq < 1e-6) return (px - ax) * (px - ax) + (py - ay) * (py - ay)
  const t = clamp(((px - ax) * abx + (py - ay) * aby) / lenSq, 0, 1)
  const dx = px - (ax + t * abx)
  const dy = py - (ay + t * aby)
  return dx * dx + dy * dy
}

function checkSweptHurtboxes(attId: FighterId, prevC: Vec3, currC: Vec3, atkR: number, out: FighterId[]) {
  const fs = store().fighters
  for (const id of getActiveFighterIds()) {
    if (id === attId || out.includes(id)) continue
    const t = fs[id]
    if (!t?.alive || t.invulnMs > 0 || t.fsm === 'DODGE') continue
    const sc = CHARACTERS[t.character]?.scale ?? 1
    // 頭部、胸腔軀幹、雙腿三球體受擊階層（Multi-Sphere Hurtbox Hierarchy）
    const hurtSpheres: [number, number][] = [[0.42 * sc, 0.32 * sc], [0, 0.42 * sc], [-0.38 * sc, 0.34 * sc]]
    for (const [dy, hr] of hurtSpheres) {
      const sumR = atkR + hr
      if (pointToSegDistSq2D(t.pos[0], t.pos[1] + dy, prevC[0], prevC[1], currC[0], currC[1]) <= sumR * sumR) {
        out.push(id)
        break
      }
    }
  }
}

function runHitbox(f: FighterState, sk: HitSource, hb: HitboxDef) {
  const fScale = CHARACTERS[f.character]?.scale ?? 1
  const rangeBuff = ((nishiki[f.id] ?? 0) > 0 ? 1.28 : 1) * ((riding[f.id] ?? 0) > 0 ? 1.2 : 1) * ((spirit[f.id] ?? 0) > 0 ? 1.25 : 1) // 錦：攻擊範圍變大；瑠璃鬼火：範圍變大
  const scaledR = Math.round(hb.radius * clamp(fScale, 0.85, 1.35) * rangeBuff * 20) / 20
  const samples = hb.length ? Math.max(1, Math.ceil(hb.length / (scaledR * 1.2))) : 1
  const prevMap: Vec3[] = ((sk as ActiveSkill).scratch && ((sk as ActiveSkill).scratch._prevHb ??= [])) || []
  for (let i = 0; i < samples; i++) {
    const local: Vec3 = [hb.offset[0] * fScale, hb.offset[1] * fScale, hb.offset[2] * fScale + (hb.length ? (hb.length * i) / Math.max(1, samples - 1) : 0)]
    const w = facingWorld(f, local)
    const center: Vec3 = [f.pos[0] + w[0], f.pos[1] + w[1], 0]
    const prevCenter = prevMap[i] ?? center
    // Hitbox vs Hitbox 優先於受擊判定：用近戰攻擊直接擊落敵方飛行道具
    clankProjectilesIfOverlap(f, sk, center, scaledR)
    const hitIds = queryBall(center, scaledR)
    checkSweptHurtboxes(f.id, prevCenter, center, scaledR, hitIds)
    prevMap[i] = center
    for (const id of hitIds) {
      if (id === f.id || sk.hitSet.has(id)) continue
      const t = store().fighters[id]
      if (!t.alive) continue
      queueHit(f, t, sk, center)
    }
    hitBallIfOverlap(f, sk, center, scaledR)
    hitSummonsIfOverlap(f, sk, center, scaledR)
    hitWheelsIfOverlap(f, sk, center, scaledR)
    damageSteveBlocksAt(center, scaledR, Math.max(3, sk.def.damage * sk.dmgMult), f.id)
  }
}

// ---------------------------------------------------------------- 同幀判定結算（避免 P1/P2 先後順序造成的不公平）
interface PendingHit { att: FighterState; tgt: FighterState; src: HitSource; center: Vec3; kind: string }
let pending: PendingHit[] = []
function queueHit(att: FighterState, tgt: FighterState, src: HitSource, center: Vec3, kind = 'melee') {
  if (isAlly(att.id, tgt.id)) return
  src.hitSet.add(tgt.id)
  pending.push({ att, tgt, src, center, kind })
}
const CLASH_PRIORITY = 9 // 傷害差 >= 9% 時，強者壓過弱者（和大亂鬥相同概念）
function resolveHits() {
  const list = pending
  pending = []
  if (list.length === 0) return

  _clankCandidates.length = 0
  for (let i = 0; i < list.length; i++) {
    const h = list[i]
    _clankCandidates.push({
      index: i,
      attId: h.att.id,
      tgtId: h.tgt.id,
      damage: h.src.def.damage * h.src.dmgMult,
      isGroundedMelee: h.kind === 'melee' && h.att.grounded && !h.src.def.projectile,
      isGrabOrCommandGrab: !!h.src.def.isCommandGrab || h.kind === 'grab',
      isUlt: !!h.src.def.requiresUlt,
      canClank: h.src.def.canClank !== false,
      centerX: h.center[0],
      centerY: h.center[1],
    })
  }
  const decision = weaponClankResolver.resolveSimultaneousHits(_clankCandidates)
  const fs = store().fighters
  for (let i = 0; i < decision.clankSparks.length; i++) {
    const sp = decision.clankSparks[i]
    const fa = fs[sp.fighterA]
    const fb = fs[sp.fighterB]
    if (fa?.skill) endSkill(fa)
    if (fb?.skill) endSkill(fb)
    if (fa) {
      reboundLagMs[fa.id] = sp.reboundMsA
      runtime.bodies[fa.id]?.setLinvel({ x: -fa.facing[0] * 4.8, y: 0, z: 0 }, true)
    }
    if (fb) {
      reboundLagMs[fb.id] = sp.reboundMsB
      runtime.bodies[fb.id]?.setLinvel({ x: -fb.facing[0] * 4.8, y: 0, z: 0 }, true)
    }
    addFx({ kind: 'ring', pos: [sp.x, sp.y, 0], color: '#ffffff', ttl: 260, radius: 1.9, plane: 'vertical' })
    addFx({ kind: 'burst', pos: [sp.x, sp.y, 0], color: '#fde047', ttl: 280, count: 16, speed: 7.5, size: 0.16 })
    sfx('clank', 1.0, sp.x)
    runtime.hitstopMs = Math.max(runtime.hitstopMs, 75)
  }

  for (let i = 0; i < list.length; i++) {
    if (decision.suppressedIndices.has(i)) continue
    const h = list[i]
    applyHit(h.att, h.tgt, h.src, h.center, h.kind)
  }
}

// ---------------------------------------------------------------- 大招球（Smash Ball，參照《大亂鬥 特別版》機制）
const ULT_MAX_HOLD_MS = 18000 // 最長持有 18 秒（超時未放則能量自動消散，不會掉球）
const ULT_DROP_DAMAGE_BASE = 24.0 // 持有期間累積承受 24% 傷害必掉球（依體重微調）
const ULT_SINGLE_HIT_DROP = 20.0 // 單發重擊 >= 20% 且擊飛力 >= 14 直接一拳打掉
const BALL_EJECT_INVULN_MS = 500 // 剛被打出來的大招球強制 0.5 秒（30 幀）無敵保護
let ballTimer = 0
let ballCooldown = 0
let startBallDone = false
const _expiredStandbyIds: FighterId[] = []
function hitBallIfOverlap(att: FighterState, src: HitSource, center: Vec3, r: number): boolean {
  const b = runtime.ball
  if (!b || smashBallDropManager.isSmashBallInDropGracePeriod || (b.invulnMs ?? 0) > 0 || src.hitSet.has('ball')) return false
  if (Math.hypot(center[0] - b.pos[0], center[1] - b.pos[1]) > r + b.radius) return false
  src.hitSet.add('ball')
  const dmg = Math.max(2, src.def.damage * src.dmgMult * (CHARACTERS[att.character]?.damageMult ?? 1))
  sfx('ballHit')
  const kb = src.def.knockback
  const rawDx = b.pos[0] - center[0]
  const rawDy = b.pos[1] - center[1]
  const rawMag = Math.hypot(rawDx, rawDy)
  const dirX = rawMag > 0.05 ? rawDx / rawMag : (att.facing[0] || 1)
  const dirY = rawMag > 0.05 ? Math.max(0.2, rawDy / rawMag) : Math.max(0.25, kb.dir[1])
  const kbUnits = kb.base + kb.scaling
  const broken = smashBallController.applyHit(b, att.id, dmg, dirX, dirY, kbUnits, getStage().half.x)
  addFx({ kind: 'burst', pos: [...b.pos], color: '#ffe066', ttl: 400, count: 16, speed: 6, size: 0.2 })
  rumble(att.id, 0.4, 90)
  if (broken) {
    // 打破大招球瞬間：約 10 幀頓幀 + 半徑 2.5 單位無傷害風壓推開衝擊波（保護奪球者）
    runtime.hitstopMs = Math.max(runtime.hitstopMs, 165)
    addFx({ kind: 'ring', pos: [...b.pos], color: '#ffffff', ttl: 700, radius: 4 })
    addFx({ kind: 'ring', pos: [...b.pos], color: '#e0f2fe', ttl: 420, radius: 2.8, plane: 'vertical' })
    addFx({ kind: 'burst', pos: [...b.pos], color: '#ffd24d', ttl: 900, count: 70, speed: 11, size: 0.28 })
    runtime.shake = Math.max(runtime.shake, 0.85)
    const fs = store().fighters
    for (const oid of getActiveFighterIds()) {
      if (oid === att.id || isAlly(att.id, oid)) continue
      const of = fs[oid]
      const orb = runtime.bodies[oid]
      if (!of || !of.alive || !orb) continue
      const pdx = of.pos[0] - b.pos[0]
      const pdy = of.pos[1] - b.pos[1]
      if (Math.hypot(pdx, pdy) > 2.5) continue
      const pushDir = pdx === 0 ? -att.facing[0] : Math.sign(pdx)
      const lv = orb.linvel()
      orb.setLinvel({ x: pushDir * 11.5, y: Math.max(lv.y, 4.5), z: 0 }, true)
    }
    smashBallDropManager.grantFinalSmash(att.id)
    att.ultReady = true
    att.ultHoldDmg = 0
    att.ultHoldMs = smashBallDropManager.getRemainingMs(att.id)
    ultPickupLockUntil[att.id] = runtime.gameMs + 350 // 剛打破大招球 0.35 秒緩衝，防止多段技／連點立刻把大招消耗掉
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
  for (const s of [...runtime.summons]) {
    if (isAlly(att.id, s.owner) || src.hitSet.has(`sum_${s.id}`)) continue
    if (Math.hypot(center[0] - s.pos[0], center[1] - s.pos[1]) > r + s.radius) continue
    src.hitSet.add(`sum_${s.id}`)
    hitAny = true
    const dmg = Math.max(1, src.def.damage * src.dmgMult * (CHARACTERS[att.character]?.damageMult ?? 1))
    // 常駐同學召喚物（凜太郎／薰子）：以 % 累積傷害；已達 100% 以上時，再被打中任何一擊一定出局
    if (s.kind === 'classmate' && s.durationMs >= 1e6 && s.selfDamage >= 100) {
      addFx({ kind: 'ring', pos: [...s.pos], color: s.color, ttl: 340, radius: 1.8, plane: 'vertical' })
      addFx({ kind: 'burst', pos: [...s.pos], color: s.color, ttl: 320, count: 16, speed: 6.5, size: 0.16 })
      addFx({ kind: 'text', pos: [s.pos[0], s.pos[1] + 1.4, 0], color: '#ef4444', ttl: 800, text: 'OUT!' })
      sfx('ko', 0.6, s.pos[0])
      magicZeroSummon(s.owner, s.label)
      removeSummon(s.id)
      continue
    }
    // Ted Lutz 搭檔警犬 Dog：與主人完全共用 % 損傷數值！打到 Dog 等同增加 Ted Lutz 的 %
    if (s.label === 'Dog') {
      const ownerF = store().fighters[s.owner]
      if (ownerF) {
        ownerF.damage = Math.min(MAX_DAMAGE, ownerF.damage + dmg)
        ownerF.flashMs = Math.max(ownerF.flashMs, 120)
        s.selfDamage = ownerF.damage
      } else {
        s.selfDamage = Math.min(MAX_DAMAGE, s.selfDamage + dmg)
      }
    } else {
      s.selfDamage = Math.min(MAX_DAMAGE, s.selfDamage + dmg)
    }
    const snowball = (s.selfDamage / 10 + (s.selfDamage * dmg) / 20) * 0.122
    const kb = (src.def.knockback.base + snowball * (src.def.knockback.scaling / 10)) * src.kbMult
    const dirX = Math.sign(s.pos[0] - att.pos[0]) || att.facing[0]
    s.vel = [dirX * Math.max(5, kb * 1.15), Math.max(4.5, kb * 0.72), 0]
    s.hitstunMs = Math.min(2400, 220 + kb * 32)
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
      runtime.ball = { pos: [0, 6.5, 0], vel: [(Math.random() < 0.5 ? -1 : 1) * 2.5, -2, 0], hp: 30, maxHp: 30, radius: 0.55, ttlMs: 28000, turnMs: 1400, flashMs: 0 }
      smashBallController.initFromBall(runtime.ball, stage.half.x)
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
      const spawnX = side * (Math.min(stage.half.x, 18.5) + 4)
      addFx({ kind: 'ring', pos: [spawnX, 6.5, 0], color: '#ffe066', ttl: 700, radius: 3 })
      sfx('ballSpawn')
      runtime.ball = { pos: [spawnX, 6.5, 0], vel: [-side * 4.2, -1.5, 0], hp: 30, maxHp: 30, radius: 0.55, ttlMs: 28000, turnMs: 1400, flashMs: 0 }
      smashBallController.initFromBall(runtime.ball, stage.half.x)
      ballCooldown = 80
    }
    return
  }
  const stayActive = smashBallController.update(b, dt, store().fighters, getActiveFighterIds(), stage.half.x)
  const blast = stage.blast ?? BLAST
  if (!stayActive || Math.abs(b.pos[0]) > blast.x + 2 || b.pos[1] > blast.maxY + 2) {
    runtime.ball = null
    smashBallController.reset()
    ballCooldown = 80
    ballTimer = 6 + Math.random() * 4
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

const _ultPrevPosMap: Partial<Record<FighterId, THREE.Vector3>> = {}
const _ultCurrPosVec = new THREE.Vector3()
const _ultCandBacking: TriggerCandidateFighter[] = []
const _ultCandPool: TriggerCandidateFighter[] = []

function updateSkill(f: FighterState, dt: number, inp: InputFrame) {
  const sk = f.skill!
  if (sk.def.requiresUlt && sk.phase !== 'recovery') {
    f.invulnMs = Math.max(f.invulnMs, 120)
    const gsNow = store()
    if (!ultCinematicStage.shouldHideMainStage()) {
      const trigSpec = resolveUltimateTriggerSpec(f.character)
      const progRatio =
        sk.phase === 'startup'
          ? (sk.phaseMs / Math.max(1, sk.def.startupMs)) * 0.5
          : 0.5 + (sk.phaseMs / Math.max(1, sk.def.activeMs)) * 0.5
      const cHex = parseInt((CHARACTERS[f.character]?.color ?? '#44eeff').replace('#', ''), 16) || 0x44eeff
      const myTeam = gsNow.teamMode ? (gsNow.teams[f.id] ?? 0) : -1
      const facingSign: 1 | -1 = f.facing[0] >= 0 ? 1 : -1
      setUltTelegraph(
        f.id,
        f.character,
        myTeam,
        f.pos[0],
        f.pos[1],
        facingSign,
        trigSpec,
        progRatio,
        sk.phase === 'active',
        cHex,
      )

      const prevV = (_ultPrevPosMap[f.id] ??= new THREE.Vector3(f.pos[0], f.pos[1], 0))
      _ultCurrPosVec.set(f.pos[0], f.pos[1], 0)
      if (sk.phase === 'active' && trigSpec.shape === 'VORTEX_VACUUM') {
        const activeIds = getActiveFighterIds()
        _ultCandPool.length = 0
        for (let i = 0; i < activeIds.length; i++) {
          const aid = activeIds[i]
          const af = gsNow.fighters[aid]
          if (!af) continue
          const idx = _ultCandPool.length
          let cand = _ultCandBacking[idx]
          if (!cand) {
            cand = {
              id: aid,
              teamId: -1,
              position: new THREE.Vector3(),
              velocity: new THREE.Vector2(),
              hurtboxRadius: 0.5,
              isDead: false,
              isIntangibleOrInvincible: false,
            }
            _ultCandBacking.push(cand)
          }
          cand.id = aid
          cand.teamId = gsNow.teamMode ? (gsNow.teams[aid] ?? 0) : -1
          cand.position.set(af.pos[0], af.pos[1], 0)
          cand.velocity.set(af.vel[0], af.vel[1])
          cand.isDead = !af.alive
          cand.isIntangibleOrInvincible = af.invulnMs > 0 || (af.revivalMs ?? 0) > 0 || af.fsm === 'DODGE'
          _ultCandPool.push(cand)
        }
        ultimateTriggerEvaluator.evaluateTriggerHits(f.id, myTeam, facingSign, prevV, _ultCurrPosVec, trigSpec, _ultCandPool, dt)
        for (let i = 0; i < _ultCandPool.length; i++) {
          const cand = _ultCandPool[i]
          const af = gsNow.fighters[cand.id]
          const trb = runtime.bodies[cand.id]
          if (af && trb && cand.id !== f.id && (Math.abs(cand.position.x - af.pos[0]) > 0.001 || Math.abs(cand.position.y - af.pos[1]) > 0.001)) {
            trb.setTranslation({ x: cand.position.x, y: cand.position.y, z: 0 }, true)
            af.pos[0] = cand.position.x
            af.pos[1] = cand.position.y
          }
        }
      }
      prevV.copy(_ultCurrPosVec)
    }
  } else if (sk.def.requiresUlt && sk.phase === 'recovery') {
    releaseUltTelegraph(f.id)
  }
  const dtMs = dt * 1000
  sk.scratch._totalElapsedMs = (sk.scratch._totalElapsedMs ?? 0) + dtMs
  const rb = runtime.bodies[f.id]!
  // 施放中水平速度快速衰減（hook 可在 onTick 覆寫）
  const v = rb.linvel()
  const k = Math.pow(0.8, dt * 60)
  rb.setLinvel({ x: v.x * k, y: v.y, z: 0 }, true)
  if (sk.def.requiresUlt) {
    guardUltBounds(f, rb, false)
    if (sk.phase !== 'recovery' && !f.grounded) {
      // 空中施放大招物理分流：突進支援 ±20° 仰角追蹤、全屏光束懸停零重力
      const lvCur = rb.linvel()
      const arch = classifyUltimateArchetype(sk.def, f.character)
      const dashSpd = Math.hypot(lvCur.x, lvCur.y)
      if (sk.phase === 'startup' || arch === 'FULLSCREEN_BEAM' || (sk.def.ultStyle === 'catch' && dashSpd > 6)) {
        _aerialUltAdapter.position.set(f.pos[0], f.pos[1], 0)
        _aerialUltAdapter.velocity.set(lvCur.x, lvCur.y)
        _aerialUltAdapter.facingSign = f.facing[0] >= 0 ? 1 : -1
        _aerialUltAdapter.isGrounded = false
        _aerialUltAdapter.ignoreGravity = false
        if (sk.phase === 'startup') {
          aerialUltimateHandler.onAerialUltimateActivated(_aerialUltAdapter)
        } else {
          aerialUltimateHandler.stepAerialActivePhysics(_aerialUltAdapter, arch, inp.moveY, Math.max(14, dashSpd))
        }
        rb.setGravityScale(_aerialUltAdapter.ignoreGravity ? 0 : 1, true)
        rb.setLinvel({ x: _aerialUltAdapter.velocity.x, y: _aerialUltAdapter.velocity.y, z: 0 }, true)
      }
    }
    if (sk.phase === 'active' && sk.def.ultStyle === 'catch' && f.grounded && sk.hitSet.size === 0 && !sk.scratch._ultConnected) {
      // 地面突進抓取型大招懸崖防自殺煞車（停在舞台安全內緣，不掉海）
      const trigCfg = resolveWhiffConfigForTrigger(resolveUltimateTriggerSpec(f.character).shape, resolveUltimateTriggerSpec(f.character).whiffRecoveryFrames)
      const pCur = rb.translation()
      const lvCur = rb.linvel()
      _whiffAdapter.id = 0
      _whiffAdapter.position.set(pCur.x, pCur.y, 0)
      _whiffAdapter.velocity.set(lvCur.x, lvCur.y)
      _whiffAdapter.facingSign = f.facing[0] >= 0 ? 1 : -1
      _whiffAdapter.isGrounded = f.grounded
      if (ultimateWhiffHandler.applyLedgeSafetyBrake(_whiffAdapter, getStage().half.x, trigCfg)) {
        rb.setTranslation({ x: _whiffAdapter.position.x, y: pCur.y, z: 0 }, true)
        rb.setLinvel({ x: 0, y: lvCur.y, z: 0 }, true)
        f.pos[0] = _whiffAdapter.position.x
      }
    }
  }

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
      if (sk.slot === 'smash') {
        // 猛擊蓄力（SmashChargeState 60Hz：0~60 幀線性蓄至 1.4x，最多可憋至 180 幀自動揮出，不可防禦取消）
        const held = inp.held.attack || inp.held.skill1
        const res = smashChargeController.stepCharge(f.id, dt, held, DEFAULT_SMASH_CHARGE_CONFIG)
        const cst = smashChargeController.getState(f.id)
        sk.chargeMs = (cst.heldFrames / 60) * 1000
        sk.chargeRatio = clamp(cst.heldFrames / DEFAULT_SMASH_CHARGE_CONFIG.fullPowerFrames, 0, 1)
        sk.scratch._smashChargeMult = res.currentMultiplier
        if (!res.shouldRelease) {
          if (!res.isAtMaxPower) sfx('charge', sk.chargeRatio)
          sk.phaseMs = 0
        } else {
          sk.released = true
          smashChargeAuraPool.releaseSlot(FIGHTER_NUM_ID[f.id] ?? 0)
        }
      } else {
        const held = sk.slot === 'skill2' ? inp.held.skill2 || inp.held.skill1 : inp.held[sk.slot]
        const maxChgMs = sk.def.charge.maxMs
        const autoReleaseMs = sk.def.projectile || sk.def.charge.hidden ? maxChgMs : Math.min(2000, maxChgMs + 333)
        if (held) {
          // 集氣保留型特招：蓄力中途按防禦或跳躍鍵立刻取消並保留進度
          if (!sk.def.charge.hidden && (inp.pressed.shield || inp.pressed.jump)) {
            chargeStorageController.storeCharge(f.id, sk.def.id, sk.chargeRatio)
            f.storedCharge = chargeStorageController.getChargeRatio(f.id)
            if (sk.def.cooldownMs) delete f.cooldowns[sk.def.id]
            sfx('ui')
            addFx({ kind: 'ring', pos: [...f.pos], color: '#fde047', ttl: 240, radius: 1.25, plane: 'vertical' })
            endSkill(f)
            return
          }
          if (!f.grounded && Math.abs(inp.moveX) > 0.35) f.facing = [Math.sign(inp.moveX), 0] // 空中蓄力時可以改變左右面向
          const prevF = Math.floor((sk.chargeMs / 1000) * 60)
          if (sk.chargeMs < autoReleaseMs) {
            sk.chargeMs = Math.min(autoReleaseMs, sk.chargeMs + dtMs)
            if (sk.chargeMs <= maxChgMs) sfx('charge', sk.chargeRatio)
          }
          const currF = Math.floor((sk.chargeMs / 1000) * 60)
          sk.chargeRatio = clamp(sk.chargeMs / maxChgMs, 0, 1)
          if (currF > prevF && currF % 4 === 0 && !sk.def.charge.hidden) {
            addFx({ kind: 'ring', char: f.character, pos: [f.pos[0], f.pos[1] - 0.42, 0], color: sk.chargeMs >= maxChgMs ? '#fde047' : CHARACTERS[f.character].color, ttl: 190, radius: 0.85 + sk.chargeRatio * 0.55 })
          }
          if (sk.def.projectile && !sk.def.charge.hidden && sk.chargeMs >= maxChgMs) {
            // 集氣型飛道必殺技：蓄滿瞬間自動進入「待發保留狀態」並結束蓄氣動作，下次按 B 瞬發滿氣彈
            chargeStorageController.storeCharge(f.id, sk.def.id, 1)
            f.storedCharge = 1
            if (sk.def.cooldownMs) delete f.cooldowns[sk.def.id]
            sfx('ui')
            addFx({ kind: 'ring', pos: [...f.pos], color: '#fde047', ttl: 260, radius: 1.45, plane: 'vertical' })
            endSkill(f)
            return
          }
          if (!sk.def.projectile && sk.chargeMs >= autoReleaseMs) {
            sk.released = true
          } else {
            sk.phaseMs = 0 // 蓄力中：前搖計時暫停
          }
        } else {
          sk.chargeRatio = clamp(sk.chargeMs / maxChgMs, 0, 1)
          sk.released = true
        }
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
    const nextChainActive = getSkill(sk.def.chain)
    if (nextChainActive) {
      const atkTrigger = inp.pressed.attack || f.comboBufferMs > 0 || atkHoldReady
      _cancelMoveState.moveId = sk.scratch._jabStep ?? sk.def.id
      _cancelMoveState.currentFrame = Math.floor((sk.scratch._totalElapsedMs ?? sk.phaseMs) / (1000 / 60))
      _cancelMoveState.totalFrames = Math.max(1, Math.round((sk.def.startupMs + sk.def.activeMs + sk.def.recoveryMs) / (1000 / 60)))
      _cancelMoveState.hasConnectedHit = sk.hitSet.size > 0
      _cancelMoveState.hasConnectedShield = Boolean(sk.scratch._shieldHit)
      _cancelMoveState.allowHitCancel = Boolean(sk.def.allowHitCancel || sk.def.chain)
      _cancelMoveState.autoCancelAfterFrame = 999
      _cancelMoveState.landingLagFrames = 4
      if (moveCancelController.canCancelIntoNextJab(_cancelMoveState, atkTrigger)) {
        const timed = sk.phaseMs <= FLASH_WINDOW_MS && BLACK_FLASH_CHARS.has(f.character)
        endSkill(f)
        startSkill(f, nextChainActive, 'attack', inp)
        if (timed) armFlash(f)
        return
      }
    }
    if (sk.ended || sk.phaseMs >= sk.def.activeMs) {
      if (ultFreeze?.freezeAll && ultFreeze.caster === f.id) releaseUltFreeze()
      if (sk.slot === 'attack') {
        if (sk.hitSet.size > 0) delete f.cooldowns[sk.def.id]
        else f.cooldowns[sk.def.id] = Math.max(f.cooldowns[sk.def.id] ?? 0, 420)
      }
      if (sk.def.requiresUlt && sk.hitSet.size === 0 && !sk.scratch._ultConnected) {
        // 大招揮空懲罰：剝除無敵、套用差異化硬直、速度急停衰減並重置預警與鏡頭
        const trigSpec = resolveUltimateTriggerSpec(f.character)
        const whiffCfg = resolveWhiffConfigForTrigger(trigSpec.shape, trigSpec.whiffRecoveryFrames)
        const pCur = rb.translation()
        const lvCur = rb.linvel()
        _whiffAdapter.id = 0
        _whiffAdapter.position.set(pCur.x, pCur.y, 0)
        _whiffAdapter.velocity.set(lvCur.x, lvCur.y)
        _whiffAdapter.facingSign = f.facing[0] >= 0 ? 1 : -1
        _whiffAdapter.isGrounded = f.grounded
        _whiffAdapter.isInvincible = f.invulnMs > 0
        _whiffAdapter.whiffEndlagRemainingFrames = 0
        ultimateWhiffHandler.onUltimateWhiffed(_whiffAdapter, whiffCfg, {
          releaseTelegraph: () => releaseUltTelegraph(f.id),
          terminateUltimateFlow: () => ultimateFlow.terminateUltimate(false),
        })
        f.invulnMs = 0
        ultWhiffEndlagFrames[f.id] = _whiffAdapter.whiffEndlagRemainingFrames
        rb.setLinvel({ x: _whiffAdapter.velocity.x, y: _whiffAdapter.velocity.y, z: 0 }, true)
        if (!f.grounded) {
          _aerialUltAdapter.position.set(pCur.x, pCur.y, 0)
          _aerialUltAdapter.velocity.set(_whiffAdapter.velocity.x, _whiffAdapter.velocity.y)
          _aerialUltAdapter.isGrounded = false
          aerialUltimateHandler.onAerialUltimateEnded(_aerialUltAdapter)
          rb.setGravityScale(1, true)
          rb.setLinvel({ x: _aerialUltAdapter.velocity.x, y: _aerialUltAdapter.velocity.y, z: 0 }, true)
        }
      }
      if (sk.def.recoveryMs <= 0) {
        endSkill(f)
        if (f.forceLedge) tryGrabLedge(f, inp)
        return
      }
      sk.phase = 'recovery'; sk.phaseMs = 0
      setFsm(f, 'ATTACK_RECOVERY')
    }
  } else {
    sk.phaseMs += dtMs
    sk.def.hooks?.onTick?.(makeCtx(f, sk, dt))
    const hitLanded = sk.hitSet.size > 0
    const shieldConnected = Boolean(sk.scratch._shieldHit)
    const next = getSkill(sk.def.chain)
    const atkTriggerRec = inp.pressed.attack || f.comboBufferMs > 0 || atkHoldReady
    let allowJabCancelRec = false
    if (next) {
      _cancelMoveState.moveId = sk.scratch._jabStep ?? sk.def.id
      _cancelMoveState.currentFrame = Math.floor((sk.scratch._totalElapsedMs ?? sk.phaseMs) / (1000 / 60))
      _cancelMoveState.totalFrames = Math.max(1, Math.round((sk.def.startupMs + sk.def.activeMs + sk.def.recoveryMs) / (1000 / 60)))
      _cancelMoveState.hasConnectedHit = hitLanded
      _cancelMoveState.hasConnectedShield = shieldConnected
      _cancelMoveState.allowHitCancel = Boolean(sk.def.allowHitCancel || sk.def.chain)
      _cancelMoveState.autoCancelAfterFrame = 999
      _cancelMoveState.landingLagFrames = 4
      allowJabCancelRec = moveCancelController.canCancelIntoNextJab(_cancelMoveState, atkTriggerRec)
    }
    if (next && (hitLanded || allowJabCancelRec) && atkTriggerRec) {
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
    // IASA 提前取消視窗（收招最後 22% 幀數允許以跳躍／防禦／閃避或新招提前取消硬直）
    if (!sk.def.requiresUlt && sk.def.recoveryMs >= 160 && sk.phaseMs >= sk.def.recoveryMs * 0.78) {
      if (inp.pressed.jump || inp.pressed.shield || inp.pressed.attack || inp.pressed.skill1) {
        endSkill(f)
        return
      }
    }
    const whiffRecMs =
      sk.def.requiresUlt && sk.hitSet.size === 0 && !sk.scratch._ultConnected
        ? Math.max(sk.def.recoveryMs, resolveUltimateTriggerSpec(f.character).whiffRecoveryFrames * (1000 / 60))
        : sk.def.recoveryMs
    if (sk.phaseMs >= whiffRecMs) {
      endSkill(f)
      if (f.forceLedge) tryGrabLedge(f, inp)
    }
  }
}

// ---------------------------------------------------------------- combat
const latestInputs: Partial<Record<FighterId, InputFrame>> = {}
const superFreezeBuf: Partial<Record<FighterId, { dodgeMs: number; jumpMs: number; moveX: number; moveY: number }>> = {}
const pendingLaunch: Partial<Record<FighterId, { baseDir: Vec3; speed: number }>> = {}
let killSlowMoMs = 0
let koFreezeMs = 0
let ultFreeze: {
  caster: FighterId
  until: number
  freezeAll?: boolean
  launched?: Set<FighterId>
  lockedPos?: Partial<Record<FighterId, [number, number]>>
} | null = null

function releaseUltFreeze() {
  if (!ultFreeze) return
  const freezeCaster = ultFreeze.caster
  ultFreeze = null
  if (
    ultimateArbiter.state.casterId === freezeCaster &&
    (store().fighters[freezeCaster]?.character === 'zhongli' || !store().fighters[freezeCaster]?.skill?.def.requiresUlt)
  ) {
    ultimateFlow.terminateUltimate(false)
  }
  const fighters = store().fighters
  for (const fid of getActiveFighterIds()) {
    const rb = runtime.bodies[fid]
    const ff = fighters[fid]
    if (rb && !pins[fid] && ff?.fsm !== 'LEDGE') rb.setGravityScale(1, true)
  }
}

function isMeteorAngle(dir: Vec3): boolean {
  const deg = ((Math.atan2(dir[1], dir[0]) * 180) / Math.PI + 360) % 360
  return deg >= 230 && deg <= 310
}

function applyDIWithMeta(id: FighterId, dir: Vec3, baseSpeed = 14) {
  const cpuLv = store().cpu[id]
  const f = store().fighters[id]
  if (cpuLv > 0 && !(useTrainingStore.getState().enabled && useTrainingStore.getState().dummyMode !== 'cpu')) {
    const stg = getStage()
    const [sx, sy] = computeAiSurvivalStick(
      f ? f.pos : [0, 1, 0],
      dir,
      baseSpeed,
      { x: stg.blast?.x ?? 38, maxY: stg.blast?.maxY ?? 34 },
      cpuLv,
    )
    return solveDIAndLSI(dir, baseSpeed, sx, sy, true)
  }
  const di = latestInputs[id]
  if (!di) return { dir, speedMult: 1, angleDeltaDeg: 0 }
  return solveDIAndLSI(dir, baseSpeed, di.moveX, di.moveY, true)
}

function applyDI(id: FighterId, dir: Vec3): Vec3 {
  return applyDIWithMeta(id, dir, 16).dir
}

/** 是否處於「最後兩人單挑」狀態（淘汰賽僅剩 2 名非同隊存活參賽者；計分／限時賽僅在 2 人單挑局成立） */
function isFinalDuel(): boolean {
  const st = store()
  const activeIds = getActiveFighterIds()
  const contenders = st.killMode
    ? activeIds
    : activeIds.filter((id) => (st.fighters[id]?.stocks ?? 0) > 0)
  if (contenders.length !== 2 || isAlly(contenders[0], contenders[1])) return false
  return !!(st.fighters[contenders[0]]?.alive && st.fighters[contenders[1]]?.alive)
}

function triggerZoom(kind: import('./store').SpecialZoomKind, tgt: FighterState, att?: FighterState) {
  const isSd = store().suddenDeath || store().timeoutSD
  if (kind === 'kill' && !isFinalDuel() && !isSd) return
  if (kind === 'heavy') {
    runtime.hitstopMs = Math.max(runtime.hitstopMs, 90)
    runtime.shake = Math.max(runtime.shake, 0.55)
    sfx('heavyZoom')
    const fxX = att ? att.pos[0] * 0.55 + tgt.pos[0] * 0.45 : tgt.pos[0]
    const fxY = (att ? att.pos[1] * 0.55 + tgt.pos[1] * 0.45 : tgt.pos[1]) + 0.2
    addFx({ kind: 'fatal', pos: [fxX, fxY, 0], color: '#38bdf8', ttl: 320, radius: 2.4 })
    addFx({ kind: 'ring', pos: [fxX, fxY, 0], color: '#818cf8', ttl: 260, radius: 2.2, plane: 'vertical' })
    addFx({ kind: 'burst', pos: [fxX, fxY, 0], color: '#60a5fa', ttl: 280, count: 14, speed: 6.5, size: 0.15 })
    return
  }
  const hs = kind === 'kill' ? 480 : 240
  runtime.hitstopMs = Math.max(runtime.hitstopMs, hs)
  runtime.shake = Math.max(runtime.shake, kind === 'kill' ? 1.15 : 0.65)
  if (kind === 'kill') sfx('killZoom')
  store().triggerFatalFlash(tgt.pos[0], tgt.pos[1], att?.pos[0], att?.pos[1], kind)
  broadcastNetEvent({ kind: 'fatalFlash', x: tgt.pos[0], y: tgt.pos[1], ax: att?.pos[0], ay: att?.pos[1], zoomKind: kind })
  if (kind === 'kill') {
    addFx({ kind: 'fatal', pos: [tgt.pos[0], tgt.pos[1], 0], color: '#ef4444', ttl: 620, radius: 4.5 })
  } else {
    // 3D 立體破盾碎裂建模特效（球形玻璃護盾爆裂成 3D 水晶碎片四散飛濺＋震波環＋暈眩星環）
    addFx({ kind: 'shieldBreak', pos: [tgt.pos[0], tgt.pos[1], 0], color: '#38bdf8', ttl: 780, radius: 1.35 })
    addFx({ kind: 'burst', pos: [tgt.pos[0], tgt.pos[1], 0], color: '#e0f2fe', ttl: 380, count: 16, speed: 8.5, size: 0.16 })
  }
}

/** 抓取狀態表：抓取者 ID → { 被抓目標 ID, 剩餘抓持時間 ms, 防誤觸寬限 graceMs } */
const grabHold: Partial<Record<FighterId, { target: FighterId; ms: number; graceMs: number }>> = {}
/** 抓取冷卻：下次可以再抓的遊戲時間（runtime.gameMs）。揮空 1.0 秒、抓到 1.8 秒 */
const grabReadyAt: Partial<Record<FighterId, number>> = {}
const GRAB_CD_MISS = 1000
const GRAB_CD_HIT = 1800

function executeThrow(att: FighterState, tgt: FighterState, dirX: number, dirY: number) {
  const trb = runtime.bodies[tgt.id]
  if (!trb) return
  const throwDmg = 7.5
  tgt.damage = Math.min(MAX_DAMAGE, tgt.damage + throwDmg)
  tgt.lastHitBy = att.id
  tgt.lastHitAtMs = runtime.gameMs
  att.stats.damageDealt += throwDmg
  tgt.stats.damageTaken += throwDmg
  let tx = att.facing[0], ty = 0.5, base = 15, scaling = 14
  if (dirY > 0.45) { tx = 0; ty = 1; base = 14; scaling = 13.5 } // 上投
  else if (dirY < -0.45) { tx = att.facing[0] * 0.35; ty = 0.92; base = 12.5; scaling = 12 } // 下投（地面彈起）
  else if (dirX * att.facing[0] < -0.45) { tx = -att.facing[0]; ty = 0.55; base = 16.5; scaling = 15.5; att.facing = [-att.facing[0] as 1 | -1, 0] } // 後投（轉身甩出）
  const len = Math.hypot(tx, ty) || 1
  const rawDir: Vec3 = [tx / len, ty / len, 0]
  const dir = applyDI(tgt.id, rawDir)
  const p = tgt.damage
  const weightFactor = 1 / (CHARACTERS[tgt.character]?.weightMult ?? 1)
  const spd = (base + ((p / 10 + (p * throwDmg) / 20) * 0.095) * (scaling / 10)) * weightFactor
  if (tgt.skill) endSkill(tgt)
  trb.setGravityScale(1, true)
  trb.setLinvel({ x: dir[0] * spd, y: dir[1] * spd, z: 0 }, true)
  tgt.hitstunMs = clamp(180 + spd * 22, 240, 1800)
  setFsm(tgt, 'HITSTUN')
  tgt.flashMs = 150
  sfx('throw')
  sfx('hit', spd / 35)
  addFx({ kind: 'burst', pos: [tgt.pos[0], tgt.pos[1], 0], color: PLAYER_COLORS[att.id], ttl: 340, count: 16, speed: 6.5, size: 0.16 })
  if (isKillShot(tgt, dir, spd, tgt.hitstunMs, { isThrow: true, dmg: throwDmg })) {
    triggerZoom('kill', tgt, att)
    pendingLaunch[tgt.id] = { baseDir: rawDir, speed: spd }
  }
}

/**
 * 終結特寫（參照《大亂鬥 特別版》）：
 *  1) 招式門檻過濾：排除低擊飛、連段前段、與非彈道型最終絕招；
 *  2) 最後兩人單挑鐵律（`isFinalDuel()`：場上僅剩最後 2 名非同隊參賽者）；
 *  3) 前向純物理軌道預演（含初始 DI），途中先撞到地板／牆／斜坡則取消特寫；
 *  4) 撞破左／右／上死亡線，或於中高空／場邊打出強力隕石扣殺突破下死亡線時觸發。
 */
function isKillShot(
  tgt: FighterState,
  dir: Vec3,
  speed: number,
  hitstunMs: number,
  opts?: { def?: SkillDef; hitKind?: string; isThrow?: boolean; dmg?: number },
): boolean {
  const isSd = store().suddenDeath || store().timeoutSD
  if (speed < (isSd ? 12.0 : 17.5)) return false
  if (!isSd && opts?.def?.chain && speed < 21) return false
  if (!isSd && !opts?.isThrow && opts?.def && opts.def.knockback.base + opts.def.knockback.scaling < 17 && speed < 21) return false
  if (opts?.def?.requiresUlt && (opts.hitKind !== 'proj' || speed < 22)) return false
  if (!isFinalDuel() && !isSd) return false
  const stage = getStage()
  const blast = stage.blast ?? BLAST
  const segs = groundSegments(stage)
  let x = tgt.pos[0], y = tgt.pos[1]
  let vx = dir[0] * speed, vy = dir[1] * speed
  const dt = 1 / 30
  const horizon = hitstunMs / 1000 + 0.3
  for (let t = 0; t < horizon; t += dt) {
    x += vx * dt; y += vy * dt
    vy += GRAVITY * dt
    if (t >= 0.04) {
      if (segs.some((s) => x >= s.x0 - 0.35 && x <= s.x1 + 0.35) && y <= 0.08 && y >= -stage.half.y * 2 - 0.6) return false
      if (stage.solids?.some((so) => x >= so.x - so.w / 2 - 0.3 && x <= so.x + so.w / 2 + 0.3 && y >= so.y - 0.3 && y <= so.y + so.h + 0.3)) return false
      if (vy < 0 && stage.slopes?.some((sl) => {
        if (x < sl.x0 || x > sl.x1) return false
        const u = (x - sl.x0) / Math.max(0.01, sl.x1 - sl.x0)
        const sy = sl.y0 + (sl.y1 - sl.y0) * u
        return y <= sy + 0.12 && y >= sy - 0.8
      })) return false
    }
    if (x > blast.x || x < -blast.x || y > blast.maxY) return true
    if (y < blast.minY) return isMeteorAngle(dir) && tgt.pos[1] > blast.minY * 0.45 && t >= 0.14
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
  const isGrab = !!src.def.isCommandGrab || _kind === 'grab'
  // 1. 當身反擊與視界慢動作（抓投／指令投完全無視反擊架勢！）
  const ct = counters[tgt.id]
  const ctOut = !isGrab
    ? counterAndWitchTime.tryInterceptHit(tgt.id, Math.max(1, src.def.damage * src.dmgMult), false)
    : null
  if (isGrab && ct) {
    delete counters[tgt.id]
    counterAndWitchTime.endStance(tgt.id)
  } else if (ct && ct.until > runtime.gameMs && att.id !== tgt.id && tgt.skill && !src.def.requiresUlt) {
    delete counters[tgt.id]
    counterAndWitchTime.endStance(tgt.id)
    src.hitSet.add(tgt.id)
    const dirX = Math.sign(att.pos[0] - tgt.pos[0]) || att.facing[0]
    if (ct.teleport) {
      const nx = clamp(att.pos[0] + dirX * 1.3, -26, 26), ny = liftOutOfTerrain(nx, att.pos[1])
      runtime.bodies[tgt.id]?.setTranslation({ x: nx, y: ny, z: 0 }, true)
      tgt.pos = [nx, ny, 0]
    }
    tgt.facing = [ct.teleport ? -dirX : dirX, 0]
    endSkill(tgt)
    const isWitch = (ctOut?.activateSlowMoFrames ?? 0) > 0
    if (isWitch && ctOut) {
      witchSlowMs[att.id] = ctOut.activateSlowMoFrames * (1000 / 60)
      addFx({ kind: 'ring', pos: [att.pos[0], att.pos[1] + 0.4, 0], color: '#a855f7', ttl: 520, radius: 3.0 })
      addFx({ kind: 'text', pos: [tgt.pos[0], tgt.pos[1] + 1.85, 0], color: '#e879f9', ttl: 900, text: 'WITCH TIME!' })
    } else {
      addFx({ kind: 'text', pos: [tgt.pos[0], tgt.pos[1] + 1.6, 0], color: ct.color, ttl: 900, text: ct.label })
    }
    addFx({ kind: 'ring', pos: [att.pos[0], att.pos[1] + 0.4, 0], color: ct.color, ttl: 420, radius: 2.4 })
    addFx({ kind: 'burst', pos: [att.pos[0], att.pos[1] + 0.4, 0], color: ct.color, ttl: 400, count: 22, speed: 8, size: 0.18 })
    addFx({ kind: 'slash', pos: [att.pos[0], att.pos[1] + 0.4, 0], dir: 0.4, color: '#ffffff', ttl: 260, radius: 2.4 })
    runtime.hitstopMs = Math.max(runtime.hitstopMs, 210)
    runtime.shake = Math.max(runtime.shake, 0.5)
    sfx('perfect')
    const counterDmg = ctOut?.didCounterTrigger ? Math.max(ct.def.damage, ctOut.reflectedDamage) : ct.def.damage
    const counterDef: SkillDef = counterDmg === ct.def.damage ? ct.def : { ...ct.def, damage: counterDmg }
    const counterKbScale = ctOut?.didCounterTrigger ? ctOut.reflectedKnockbackScale : 1
    applyHit(tgt, att, { def: counterDef, hitSet: new Set(), kbMult: counterKbScale, dmgMult: 1 }, [att.pos[0], att.pos[1], 0], 'counter')
    return
  }
  // 2. 指令投／必殺抓投初始捕獲（無視護盾、無連打掙脫，鎖定固定演出幀數後拋飛）
  if (src.def.isCommandGrab && !_isCmdGrabRelease && att.id !== tgt.id) {
    src.hitSet.add(tgt.id)
    const spec: CommandGrabMoveSpec = {
      moveId: src.def.id,
      totalCinematicsFrames: src.def.commandGrab?.frames ?? 22,
      damagePercent: Math.max(6, src.def.damage * src.dmgMult),
      knockback: src.def.knockback,
      holdOffsetX: src.def.commandGrab?.holdX ?? 1.05,
      holdOffsetY: src.def.commandGrab?.holdY ?? 0.2,
    }
    if (commandGrabResolver.tryExecuteCommandGrab(att.id, tgt.id, tgt.invulnMs > 0, spec)) {
      if (tgt.skill) endSkill(tgt)
      setFsm(tgt, 'HITSTUN')
      tgt.hitstunMs = 650
      sfx('grab')
      addFx({ kind: 'ring', pos: [tgt.pos[0], tgt.pos[1] + 0.2, 0], color: '#fde047', ttl: 280, radius: 1.5, plane: 'vertical' })
      return
    }
  }
  src.hitSet.add(tgt.id)
  footstoolSystem.clearStun(tgt.id)
  tgt.footstoolStunMs = 0
  delete slowMoSavedVel[tgt.id]
  if (ultTimelineClock.casterId === att.id || src.def.requiresUlt) {
    ultTimelineClock.markHitLaunched(tgt.id)
    broadcastNetEvent({ kind: 'ultClock', op: 'launch', targetId: tgt.id })
  }
  if (ultFreeze?.freezeAll && ultFreeze.caster === att.id) {
    ultFreeze.launched?.add(tgt.id)
    if (ultFreeze.lockedPos) delete ultFreeze.lockedPos[tgt.id]
    runtime.bodies[tgt.id]?.setGravityScale(1, true)
  }
  if (att.character === 'steve' && src.def.hitbox && att.id !== tgt.id) consumeSteveSwordDurability(att.id, att.pos)
  aiNoteHit(src.def.id)
  const def = src.def
  const attChar = CHARACTERS[att.character]
  const tgtChar = CHARACTERS[tgt.character]
  // 下落攻擊：從越高的地方衝下來，傷害與擊飛越大（最高約 +110% 傷害）
  const diveBonus = att.diveStartY != null && att.skill?.slot === 'skill1' && att.skill.def === def ? clamp((att.diveStartY - att.pos[1]) / 9, 0, 1.1) : 0
  // 逆境增傷（% 數越高越痛，如胡桃／綠谷／爆豪／宿儺／千礦／五條／隆／流螢／大喜／大金剛）
  const aura = auraRageOf(att.character, att.damage)
  const auraDmgMult = aura?.dmgMult ?? 1
  const auraKbMult = aura?.kbMult ?? 1
  // 咒術迴戰角色：有機率打出「黑閃」（和咒力撞擊的誤差在 0.000001 秒內時的爆擊）——傷害 ×2.5 左右、擊飛更強，黑紅電光
  const blackFlash = BLACK_FLASH_CHARS.has(att.character) && def.damage > 0 && tgt.fsm !== 'SHIELD' && (!!flashArmed[att.id] || Math.random() < 0.03)
  const eyeEmpowered = (raidenEye[att.id] ?? 0) > 0 && !eyeHitSources.has(src)
  const rawDmg = def.damage * src.dmgMult * (attChar?.damageMult ?? 1) * auraDmgMult * (1 + diveBonus) * ((nishiki[att.id] ?? 0) > 0 ? 1.3 : 1) * ((riding[att.id] ?? 0) > 0 ? 1.25 : 1) * ((spirit[att.id] ?? 0) > 0 ? 1.3 : 1) * (blackFlash ? 2.3 : 1) * ((raidenBlade[att.id] ?? 0) > 0 ? 1.3 : 1) * (eyeEmpowered ? 1.22 : 1)
  if (eyeEmpowered && def.damage > 0 && tgt.fsm !== 'SHIELD') {
    addFx({ kind: 'ring', pos: [tgt.pos[0], tgt.pos[1] + 0.35, 0], color: '#a855f7', ttl: 240, radius: 1.65, plane: 'vertical' })
    addFx({ kind: 'slash', pos: [tgt.pos[0], tgt.pos[1] + 0.4, 0], yaw: Math.atan2(att.facing[0], 0), plane: 'vertical', tilt: 0.35, color: '#e9d5ff', ttl: 210, radius: 2.2 })
    addFx({ kind: 'burst', pos: [tgt.pos[0], tgt.pos[1] + 0.35, 0], color: '#c084fc', ttl: 250, count: 10, speed: 6.5, size: 0.14 })
    addFx({ kind: 'burst', pos: [tgt.pos[0], tgt.pos[1] + 0.45, 0], color: '#fde68a', ttl: 220, count: 6, speed: 5.5, size: 0.12 })
  }
  if (aura && aura.ratio >= 0.45 && def.damage > 0 && tgt.fsm !== 'SHIELD') {
    addFx({ kind: 'burst', pos: [tgt.pos[0], tgt.pos[1] + 0.15, 0], color: aura.def.color, ttl: 260, count: 8, speed: 6.5, size: 0.14 })
  }
  if ((raidenBlade[att.id] ?? 0) > 0) att.energy = Math.min(ENERGY_MAX, att.energy + 3) // 夢想一心：命中回復能量
  const kb = def.knockback
  const trb = runtime.bodies[tgt.id]!

  // 招式衰減（Stale-Move Negation）：最近 9 次命中重複同一招會遞減威力（最低 0.55 倍）
  const staleQ = getStaleQueue(att.id)
  const staleMult = def.id.endsWith('.ult') || def.requiresUlt ? 1 : staleQ.getFreshnessMultiplier(def.id) // 大招的多段連擊不吃「重複招式衰減」
  // 蓄力受擊懲罰（Charge Counter-Hit Penalty）：猛擊蓄力期間被打中直接中斷並承受 1.2x 擊飛懲罰；一般蓄力則承受 1.2x 傷害
  const smashChargeKbPenalty = smashChargeController.interruptByHit(tgt.id)
  if (smashChargeKbPenalty > 1) {
    smashChargeAuraPool.releaseSlot(FIGHTER_NUM_ID[tgt.id] ?? 0)
  }
  const isTargetCharging = smashChargeKbPenalty > 1 || !!(tgt.skill && tgt.skill.phase === 'startup' && !tgt.skill.released && tgt.skill.def.charge && !tgt.skill.def.charge.hidden)
  if (isTargetCharging) {
    chargeStorageController.onInterruptedByHit(tgt.id)
    tgt.storedCharge = chargeStorageController.getChargeRatio(tgt.id)
  }
  let dmg = rawDmg * staleMult * (isTargetCharging ? 1.2 : 1.0)

  // 世界方向（投射物與爆炸依飛彈／爆心相對位置決定水平正負號，不依賴發射者當前朝向）
  let dir: Vec3
  if (kb.radial || (_kind === 'proj' && Math.abs(tgt.pos[0] - center[0]) > 0.04)) {
    const out = tgt.pos[0] === center[0] ? att.facing[0] : Math.sign(tgt.pos[0] - center[0])
    dir = [out * kb.dir[2], kb.dir[1], 0]
  } else dir = facingWorld(att, kb.dir)
  const len = Math.hypot(dir[0], dir[1]) || 1
  dir = [dir[0] / len, dir[1] / len, 0]

  const isBeamBarrageProj = _kind === 'proj' && !!def.requiresUlt && ultimateFlow.getActiveArchetype() === 'FULLSCREEN_BEAM'
  const bypassShield = !!(def.bypassShield || def.isCommandGrab || (def.requiresUlt && !isBeamBarrageProj))
  if (tgt.fsm === 'SHIELD' && tgt.shield > 0 && bypassShield) {
    // 大招判定無視／貫穿一般護盾：強制打穿架盾並進入結算（仍可透過閃避／懸崖無敵幀規避）
    tgt.shield = Math.max(0, tgt.shield - 45)
    sfx('clank', 0.9, tgt.pos[0])
    addFx({ kind: 'ring', pos: [tgt.pos[0], tgt.pos[1] + 0.2, 0], color: '#f43f5e', ttl: 280, radius: 1.8, plane: 'vertical' })
    setFsm(tgt, 'IDLE')
  }
  if (tgt.fsm === 'SHIELD' && tgt.shield > 0 && !bypassShield) {
    noteDummyShieldHit(tgt.id)
    if (att.skill) att.skill.scratch._shieldHit = true
    const perfect = tgt.stateMs < 140 // 完美防禦：剛按下防禦就擋住，不扣護盾
    const beamChipMult = isBeamBarrageProj ? 1.35 : 1.0
    if (!perfect) { tgt.shield -= (dmg * 2 + 4) * beamChipMult; sfx('block') }
    else {
      addFx({ kind: 'ring', pos: [tgt.pos[0], tgt.pos[1], 0], color: '#ffe066', ttl: 350, radius: 1.8 })
      addFx({ kind: 'burst', pos: [tgt.pos[0], tgt.pos[1], 0], color: '#ffe066', ttl: 300, count: 14, speed: 6, size: 0.14 })
      tgt.energy = Math.min(ENERGY_MAX, tgt.energy + 8)
      tgt.stats.perfectShields += 1
      sfx('perfect')
      rumble(tgt.id, 0.5, 80)
    }
    if (!perfect) { // 防禦硬直 ≈ (傷害×0.8+2) 幀 × 招式類型倍率（飛行道具 0.29、空中攻擊 0.33、其餘 1.0），至少 3 幀
      const mult = src.def.projectile ? 0.29 : !att.grounded ? 0.33 : 1
      const frames = Math.max(3, Math.floor((dmg * 0.8 + 2) * mult))
      const stunEnd = runtime.gameMs + frames * 16.7
      shieldStunUntil[tgt.id] = stunEnd
      shieldEscWatchUntil[tgt.id] = stunEnd + 350
    } else {
      shieldEscWatchUntil[tgt.id] = runtime.gameMs + 350
    }
    trb.setLinvel({ x: dir[0] * 4, y: 0, z: 0 }, true)
    addFx({ kind: 'ring', pos: [tgt.pos[0], tgt.pos[1], 0], color: '#8fd0ff', ttl: 220, radius: 1.1, plane: 'vertical' })
    if (tgt.shield <= 0) {
      tgt.shield = 0; tgt.lastHitBy = att.id; tgt.coyoteMs = 0; tgt.hitstunMs = 1500
      trb.setGravityScale(heavy[tgt.id] ? HEAVY_GRAVITY : 1, true)
      endSkill(tgt); setFsm(tgt, 'HITSTUN'); sfx('shieldBreak')
      triggerZoom('shieldBreak', tgt, att)
    }
    return
  }
  const wasInHitstun = tgt.fsm === 'HITSTUN' && tgt.hitstunMs > 0
  staleQ.recordHit(def.id)
  tgt.lastHitBy = att.id
  tgt.lastHitAtMs = runtime.gameMs
  tgt.coyoteMs = 0

  // 定量霸體（Smash 出招期間 14% 累積霸體／重量級角色 <4.8% 輕擊 Tough Guy 霸體）
  const isSmashArmor = !def.requiresUlt && !def.pinMs && tgt.skill?.slot === 'smash' && tgt.skill.phase === 'active'
  const isToughGuy = !def.requiresUlt && !def.pinMs && (tgtChar?.weightMult ?? 1) >= 1.24 && dmg < 4.8 && tgt.grounded && tgt.fsm !== 'HITSTUN'
  if (isSmashArmor || isToughGuy) {
    const prevAcc = isSmashArmor ? (tgt.skill!.scratch._armorDmg ?? 0) : 0
    const nextAcc = prevAcc + dmg * 0.85
    if (isToughGuy || nextAcc < 14.0) {
      if (isSmashArmor && tgt.skill) tgt.skill.scratch._armorDmg = nextAcc
      tgt.damage = Math.min(MAX_DAMAGE, tgt.damage + dmg * 0.85)
      att.stats.damageDealt += dmg * 0.85
      tgt.stats.damageTaken += dmg * 0.85
      tgt.flashMs = 95
      runtime.hitstopMs = Math.max(runtime.hitstopMs, 42)
      sfx('clank', 0.75, tgt.pos[0])
      addFx({ kind: 'ring', char: tgt.character, pos: [tgt.pos[0], tgt.pos[1], 0], color: '#fbbf24', ttl: 220, radius: 1.3, plane: 'vertical' })
      addFx({ kind: 'burst', char: tgt.character, pos: [tgt.pos[0], tgt.pos[1], 0], color: '#f59e0b', ttl: 240, count: 8, speed: 5.5, size: 0.14 })
      return
    }
    // 霸體被擊碎（Armor Break）！綻放碎甲火花並照常承受完整擊飛
    sfx('clank', 1.0, tgt.pos[0])
    addFx({ kind: 'burst', char: tgt.character, pos: [tgt.pos[0], tgt.pos[1], 0], color: '#fde047', ttl: 340, count: 16, speed: 7.5, size: 0.18 })
  }

  let jadeShieldKbMult = 1
  if ((tgt.jadeShieldMs ?? 0) > 0 && (tgt.jadeShieldHp ?? 0) > 0 && dmg > 0) {
    const incomingDmg = dmg
    dmg = incomingDmg * 0.5
    jadeShieldKbMult = 0.72
    tgt.jadeShieldHp = Math.max(0, (tgt.jadeShieldHp ?? 0) - incomingDmg)
    sfx('clank', 0.65, tgt.pos[0])
    addFx({ kind: 'ring', char: tgt.character, pos: [tgt.pos[0], tgt.pos[1] + 0.2, 0], color: '#fb923c', ttl: 240, radius: 1.45, plane: 'vertical' })
    addFx({ kind: 'burst', char: tgt.character, pos: [tgt.pos[0], tgt.pos[1] + 0.2, 0], color: '#f97316', ttl: 260, count: 9, speed: 5.8, size: 0.14 })
    if (tgt.jadeShieldHp <= 0) {
      tgt.jadeShieldHp = 0
      tgt.jadeShieldMs = 0
      sfx('clank', 1.0, tgt.pos[0])
      addFx({ kind: 'ring', char: tgt.character, pos: [tgt.pos[0], tgt.pos[1] + 0.2, 0], color: '#fde047', ttl: 380, radius: 2.2, plane: 'vertical' })
      addFx({ kind: 'burst', char: tgt.character, pos: [tgt.pos[0], tgt.pos[1] + 0.2, 0], color: '#f97316', ttl: 400, count: 20, speed: 8.5, size: 0.18 })
      addFx({ kind: 'text', pos: [tgt.pos[0], tgt.pos[1] + 1.35, 0], color: '#fb923c', ttl: 750, text: '護盾破碎' })
    }
  }

  tgt.damage = Math.min(MAX_DAMAGE, tgt.damage + dmg)
  att.stats.damageDealt += dmg
  tgt.stats.damageTaken += dmg

  // 7 元素傷害與雙元素反應結算（依當下招式自身屬性判定：風／水／雷／光／暗／炎／地，物理無屬性不強加元素）
  const attackElem = resolveSkillElement(def)
  let reactedNow: ElementReactionDef | null = null
  let reactBonusDmg = 0
  if (attackElem && att.id !== tgt.id && dmg > 0 && tgt.elementAura && tgt.elementAura !== attackElem && (tgt.elementReactCdMs ?? 0) <= 0) {
    reactedNow = resolveElementReaction(tgt.elementAura, attackElem)
    if (reactedNow) {
      tgt.elementAura = null
      tgt.elementAuraMs = 0
      tgt.elementAuraMaxMs = 0
      tgt.elementReactCdMs = 450
      reactBonusDmg = Math.min(12, (reactedNow.bonusDmgPct ? dmg * reactedNow.bonusDmgPct : 0) + (reactedNow.flatDmg ?? 0))
      if (reactBonusDmg > 0) {
        tgt.damage = Math.min(MAX_DAMAGE, tgt.damage + reactBonusDmg)
        att.stats.damageDealt += reactBonusDmg
        tgt.stats.damageTaken += reactBonusDmg
      }
    }
  }
  if (def.requiresUlt && att.id !== tgt.id) {
    if (att.skill?.def.requiresUlt) att.skill.scratch._ultConnected = true
    const isFinalHit = (def.knockback?.base ?? 0) >= 16 || tgt.damage >= 95
    cinematicDualActorAnimator.triggerLiveHitReaction(tgt.id, isFinalHit ? 0.2 : 0.13, isFinalHit ? 8 : 5)
    ultimateFlow.onUltimateHitConnected({
      casterId: att.id,
      charId: att.character,
      victimIds: [tgt.id],
      anchorX: att.pos[0],
      anchorY: Math.max(0.8, att.pos[1]),
      facingSign: att.facing[0] >= 0 ? 1 : -1,
      isFinalHit,
      enterCutsceneStage: false,
    })
  }
  onMechanicHit(att, tgt, dmg)
  if (att.id === 'p1' && useTrainingStore.getState().enabled) {
    useTrainingStore.setState((ts) => ({
      trueCombo: wasInHitstun ? ts.trueCombo + 1 : 1,
      comboActive: true,
    }))
  }
  if (!eyeHitSources.has(src)) {
    const comboSt = comboTracker.onFighterHit(att.id, tgt.id, dmg, wasInHitstun)
    att.comboCount = comboSt.hitCount
    att.comboTimerMs = Math.round(comboSt.displayHoldSec * 1000)
    att.stats.maxCombo = Math.max(att.stats.maxCombo, comboSt.hitCount)
    if ((raidenEye[att.id] ?? 0) > 0) raidenEyeArmed[att.id] = true
  }
  tgt.comboCount = 0
  tgt.comboTimerMs = 0

  // 1. 官方大亂鬥雪球擊飛公式：(p/10 + p*d/20) * 體重係數 * 招式成長率 + 基礎擊飛
  const p = tgt.damage
  const weightFactor = 1 / (tgtChar?.weightMult ?? 1)
  const snowball = (p / 10 + (p * dmg) / 20) * 0.122
  // 2. 復仇補正（Rage）：自身 >= 35% 時提升擊飛力，150% 達上限 1.18 倍
  const rageT = att.damage >= 35 ? Math.min(1, (att.damage - 35) / 115) : 0
  const rageMult = 1 + rageT * 0.18
  // 2.5 蹲下減擊飛（Crouch Cancel）：地面按住下蹲時減少 15% 擊飛力
  const isCrouching = tgt.grounded && (latestInputs[tgt.id]?.moveY ?? 0) < -0.55
  const crouchMult = isCrouching ? 0.85 : 1.0
  let speed = (kb.base + snowball * (kb.scaling / 10)) * src.kbMult * staleMult * rageMult * crouchMult * smashChargeKbPenalty * auraKbMult * jadeShieldKbMult * weightFactor * (1 + diveBonus * 0.7) * (blackFlash ? 1.35 : 1) * (reactedNow?.kbMult ?? 1)

  // 3. 方向影響（DI）＋ LSI 初速度微調：記錄原始拋物線與 DI 後拋物線供訓練模式即時雙線對比
  let rawDir: Vec3 = [dir[0], dir[1], 0]
  const diRes = applyDIWithMeta(tgt.id, rawDir, speed)
  dir = diRes.dir
  speed *= diRes.speedMult
  if (speed >= 8.5) {
    latestTrajectoryDebug.active = true
    latestTrajectoryDebug.startPos = [tgt.pos[0], tgt.pos[1], 0]
    latestTrajectoryDebug.rawVel = [rawDir[0] * (speed / diRes.speedMult), rawDir[1] * (speed / diRes.speedMult)]
    latestTrajectoryDebug.diVel = [dir[0] * speed, dir[1] * speed]
    latestTrajectoryDebug.angleDeltaDeg = diRes.angleDeltaDeg
    latestTrajectoryDebug.updatedAt = performance.now()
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
  if (tgt.fsm === 'LEDGE' || tgt.forceLedge) {
    releaseLedge(tgt)
    tgt.forceLedge = undefined
  }
  if (tgt.skill && !pearOn) endSkill(tgt) // 受擊打斷施放
  // 若防守者原本處於「埋地 / 麻痺 / 睡眠」中，被新的一擊命中立刻打破狀態並轉入正常擊飛！
  const brokeCc = buryAndStunController.breakStatusOnHit(tgt.id)
  if (brokeCc !== 'NONE') {
    tgt.ccStatus = null
    addFx({
      kind: 'burst',
      pos: [tgt.pos[0], tgt.pos[1], 0],
      color: brokeCc === 'BURY' ? '#e7e5e4' : brokeCc === 'STUN_PARALYZE' ? '#fde047' : '#c4b5fd',
      ttl: 280,
      count: 12,
      speed: 6,
      size: 0.15,
    })
  }
  // 被象鐘罩住的人：不會被擊退（照樣吃傷害，鐘繼續罩著、困住時間不縮短）
  const belled = !!bells[tgt.id] && def.id !== 'desscaras.down'
  resetLedgeRegrabOnGroundOrHit(tgt.id)
  // 倒地鎖定檢查（Jab Lock）：躺地或剛重摔倒地時吃到低擊飛輕擊 -> 原地彈起硬直，不套用大擊飛
  const techCtrl = getTechController(tgt.id)
  if (!belled && !pearOn && !def.pinMs && techCtrl.isProneOrVulnerableOnFloor) {
    _techVel.x = 0
    _techVel.y = 0
    if (techCtrl.tryTriggerJabLockOnHit(speed, isMeteorAngle(dir), _techVel)) {
      trb.setGravityScale(1, true)
      trb.setLinvel({ x: _techVel.x, y: _techVel.y, z: 0 }, true)
      tgt.flashMs = 120
      tgt.techState = techCtrl.currentState
      tgt.hitstunMs = 0
      setFsm(tgt, 'IDLE')
      runtime.hitstopMs = Math.max(runtime.hitstopMs, 50)
      sfx('hit', 0.35)
      addFx({ kind: 'ring', pos: [tgt.pos[0], tgt.pos[1] - 0.3, 0], color: '#fde047', ttl: 260, radius: 1.4 })
      addFx({ kind: 'burst', pos: [tgt.pos[0], tgt.pos[1], 0], color: '#ffffff', ttl: 240, count: 10, speed: 4.5, size: 0.14 })
      return
    }
    techCtrl.reset()
    tgt.techState = 'NONE'
  }
  if (!belled && !pearOn && !def.pinMs && speed >= 9.5) {
    tumbleActive[tgt.id] = true
  }
  trb.setGravityScale(heavy[tgt.id] ? HEAVY_GRAVITY : 1, true)
  if (belled) { speed = 0; trb.setLinvel({ x: 0, y: Math.min(trb.linvel().y, 0), z: 0 }, true) }
  else trb.setLinvel({ x: dir[0] * speed, y: dir[1] * speed, z: 0 }, true)
  let hitstun = belled ? Math.max(tgt.hitstunMs, 200) : (kb.hitstunMs ?? clamp(120 + speed * 22, 160, 2200))
  if (!belled && !pearOn && def.comboStarter && tgt.damage < 80) {
    const minComboFrames = Math.floor(speed * 2.1 * 0.42)
    hitstun = Math.max(hitstun, def.minHitstunMs ?? 0, Math.round(minComboFrames * (1000 / 60)))
  }
  if (reactedNow?.hitstunBonusMs) hitstun += reactedNow.hitstunBonusMs
  if (pearOn) hitstun = Math.min(hitstun, 90)
  // 元素反應結算或新元素附著 + 基礎異常狀態判定
  if (reactedNow) {
    if (reactedNow.status) {
      tgt.statusKind = reactedNow.status.kind
      tgt.statusMs = reactedNow.status.ms
      tgt.statusBy = att.id
    }
    if (reactedNow.heavyMs) {
      heavy[tgt.id] = { ms: Math.max(heavy[tgt.id]?.ms ?? 0, reactedNow.heavyMs), fx: 0 }
    }
    if (reactedNow.shieldShred) {
      tgt.shield = Math.max(0, tgt.shield - reactedNow.shieldShred)
    }
    if (reactedNow.shieldGain) {
      const nextHp = Math.max(att.jadeShieldHp ?? 0, reactedNow.shieldGain.hp)
      att.jadeShieldHp = nextHp
      att.jadeShieldMaxHp = Math.max(att.jadeShieldMaxHp ?? nextHp, nextHp)
      att.jadeShieldMs = Math.max(att.jadeShieldMs ?? 0, reactedNow.shieldGain.ms)
      att.jadeShieldMaxMs = Math.max(att.jadeShieldMaxMs ?? reactedNow.shieldGain.ms, reactedNow.shieldGain.ms)
    }
    if (reactedNow.healAttacker) {
      att.damage = Math.max(0, att.damage - reactedNow.healAttacker)
      addFx({ kind: 'ring', pos: [att.pos[0], att.pos[1] + 0.1, 0], color: '#4ade80', ttl: 340, radius: 1.35, plane: 'vertical' })
    }
    if (reactedNow.energyGain) {
      att.energy = Math.min(ENERGY_MAX, att.energy + reactedNow.energyGain)
    }
    if (reactedNow.hitstopBonusMs) {
      runtime.hitstopMs = Math.max(runtime.hitstopMs, reactedNow.hitstopBonusMs)
    }
    if (reactedNow.shake) {
      runtime.shake = Math.max(runtime.shake, reactedNow.shake)
    }
    if (reactedNow.aoeBlast || reactedNow.chain || reactedNow.swirl) {
      const fsAll = store().fighters
      const others = getActiveFighterIds()
        .map((oid) => fsAll[oid])
        .filter((o) => o && o.alive && o.id !== att.id && o.id !== tgt.id && !isAlly(att.id, o.id) && o.invulnMs <= 0)
      if (reactedNow.aoeBlast) {
        const blast = reactedNow.aoeBlast
        for (const o of others) {
          const dx = o.pos[0] - tgt.pos[0]
          const dy = o.pos[1] - tgt.pos[1]
          const dist = Math.hypot(dx, dy)
          if (dist <= blast.radius) {
            o.damage = Math.min(MAX_DAMAGE, o.damage + blast.dmg)
            att.stats.damageDealt += blast.dmg
            o.stats.damageTaken += blast.dmg
            const orb = runtime.bodies[o.id]
            if (orb && dist > 0.05) {
              const nx = dx / dist
              const ny = Math.max(0.35, dy / dist)
              const len = Math.hypot(nx, ny) || 1
              orb.setGravityScale(heavy[o.id] ? HEAVY_GRAVITY : 1, true)
              orb.setLinvel({ x: (nx / len) * blast.kb, y: (ny / len) * blast.kb, z: 0 }, true)
              o.hitstunMs = Math.max(o.hitstunMs, 260)
              setFsm(o, 'HITSTUN')
            }
          }
        }
      }
      if (reactedNow.chain) {
        const ch = reactedNow.chain
        let bestO: FighterState | null = null
        let bestD = ch.radius
        for (const o of others) {
          const d = Math.hypot(o.pos[0] - tgt.pos[0], o.pos[1] - tgt.pos[1])
          if (d <= bestD) { bestD = d; bestO = o }
        }
        if (bestO) {
          bestO.damage = Math.min(MAX_DAMAGE, bestO.damage + ch.dmg)
          att.stats.damageDealt += ch.dmg
          bestO.stats.damageTaken += ch.dmg
          bestO.statusKind = 'shock'
          bestO.statusMs = Math.max(bestO.statusMs ?? 0, 550)
          bestO.statusBy = att.id
          const ang = Math.atan2(bestO.pos[1] - tgt.pos[1], bestO.pos[0] - tgt.pos[0])
          addFx({ kind: 'beam', pos: [tgt.pos[0], tgt.pos[1], 0], yaw: ang, length: Math.max(0.6, bestD), radius: 0.14, color: '#facc15', ttl: 280 })
          addFx({ kind: 'burst', pos: [bestO.pos[0], bestO.pos[1], 0], color: '#38bdf8', ttl: 260, count: 10, speed: 5, size: 0.14 })
        }
      }
      if (reactedNow.swirl) {
        const sw = reactedNow.swirl
        for (const o of others) {
          const dx = tgt.pos[0] - o.pos[0]
          const dy = tgt.pos[1] - o.pos[1]
          const d = Math.hypot(dx, dy)
          if (d <= sw.radius) {
            // 若鄰近敵人原本已有不同元素附著，先觸發一次 1-hop 擴散共鳴爆傷再染上擴散元素
            const chainBonus = o.elementAura && o.elementAura !== sw.spreadElem && (o.elementReactCdMs ?? 0) <= 0 ? 3.0 : 0
            if (chainBonus > 0) {
              o.elementReactCdMs = 450
              addFx({ kind: 'burst', pos: [o.pos[0], o.pos[1], 0], color: reactedNow.color, ttl: 280, count: 10, speed: 5.5, size: 0.14 })
            }
            const swDmg = sw.dmg + chainBonus
            o.damage = Math.min(MAX_DAMAGE, o.damage + swDmg)
            att.stats.damageDealt += swDmg
            o.stats.damageTaken += swDmg
            o.elementAura = sw.spreadElem
            o.elementAuraMs = 4200
            o.elementAuraMaxMs = 4200
            const orb = runtime.bodies[o.id]
            if (orb && sw.pull && d > 0.15) {
              const curV = orb.linvel()
              orb.setLinvel({ x: curV.x + (dx / d) * sw.pull, y: curV.y + (dy / d) * sw.pull * 0.5, z: 0 }, true)
            }
          }
        }
      }
    }
    sfx(reactedNow.aoeBlast || (reactedNow.kbMult ?? 1) >= 1.2 ? 'boom' : 'hit', 0.72, tgt.pos[0])
    if (reactedNow.category === 'amplify') {
      addFx({ kind: 'pillar', pos: [tgt.pos[0], tgt.pos[1] - 0.3, 0], color: reactedNow.color, ttl: 380, radius: 2.2 })
    } else if (reactedNow.category === 'blast') {
      addFx({ kind: 'ring', pos: [tgt.pos[0], tgt.pos[1], 0], color: reactedNow.secondaryColor, ttl: 440, radius: 3.6, plane: 'vertical' })
    } else if (reactedNow.category === 'crystal') {
      addFx({ kind: 'ring', pos: [att.pos[0], att.pos[1] + 0.1, 0], color: reactedNow.color, ttl: 420, radius: 1.55, plane: 'vertical' })
    }
    addFx({ kind: 'ring', pos: [tgt.pos[0], tgt.pos[1], 0], color: reactedNow.color, ttl: 420, radius: 2.1, plane: 'vertical' })
    addFx({ kind: 'burst', pos: [tgt.pos[0], tgt.pos[1], 0], color: reactedNow.secondaryColor, ttl: 380, count: 16, speed: 6.8, size: 0.17 })
    addFx({ kind: 'text', pos: [tgt.pos[0], tgt.pos[1] + 1.55, 0], color: reactedNow.color, ttl: 950, text: `${reactedNow.name}！` })
  } else if (attackElem && att.id !== tgt.id && dmg > 0) {
    if ((!tgt.elementAura || tgt.elementAura === attackElem) && (def.requiresUlt || dmg >= 5 || Math.random() < 0.7)) {
      const dur = def.requiresUlt ? 6500 : 4800
      tgt.elementAura = attackElem
      tgt.elementAuraMs = dur
      tgt.elementAuraMaxMs = dur
    }
    const info = ELEMENT_INFO[attackElem]
    const baseChance = elementChance(dmg, !!def.requiresUlt) * (info.status === 'freeze' && !def.requiresUlt ? 0.55 : 1)
    if (info.status && Math.random() < baseChance) {
      tgt.statusKind = info.status
      tgt.statusMs = statusDuration(info.status, dmg, !!def.requiresUlt)
      tgt.statusBy = att.id
      if (info.status === 'shock') hitstun += 140
      addFx({ kind: 'ring', pos: [tgt.pos[0], tgt.pos[1], 0], color: info.color, ttl: 340, radius: 1.5, plane: 'vertical' })
    }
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
  // 埋地／麻痺／睡眠異常控制技（依對手累積百分比延長持續幀數，且未在同幀被打破時施加）
  let appliedCc = false
  if (def.crowdControl && tgt.alive && !def.requiresUlt && !_isCmdGrabRelease && brokeCc === 'NONE' && !belled && !pearOn) {
    appliedCc = true
    buryAndStunController.applyStatus(tgt.id, def.crowdControl.type, tgt.damage, def.crowdControl.baseFrames ?? 35, 0.45)
    tgt.ccStatus = def.crowdControl.type
    tgt.hitstunMs = 0
    trb.setGravityScale(heavy[tgt.id] ? HEAVY_GRAVITY : 1, true)
    trb.setLinvel({ x: 0, y: 0, z: 0 }, true)
    setFsm(tgt, 'IDLE')
    const ccCol = def.crowdControl.type === 'BURY' ? '#a16207' : def.crowdControl.type === 'STUN_PARALYZE' ? '#facc15' : '#c084fc'
    addFx({ kind: 'ring', pos: [tgt.pos[0], tgt.pos[1] - 0.1, 0], color: ccCol, ttl: 460, radius: 1.75 })
    addFx({ kind: 'burst', pos: [tgt.pos[0], tgt.pos[1], 0], color: ccCol, ttl: 400, count: 14, speed: 5.5, size: 0.15 })
  }
  // 持有大招球資格被打出大招球判定（SmashBallDropAndStandbyManager）：
  // 1) 單發受擊 >= 15%（60% 機率）或累計承受 >= 38% 傷害（100% 必掉）→ 從頭頂斜上方噴出剩餘 35% 血量的殘血大招球
  // 2) 噴出後賦予 28 幀（約 0.47 秒）無敵保護期，避免同一招多段攻擊立即把球砍破
  if (tgt.ultReady && !tgt.skill?.def.requiresUlt) {
    if (!smashBallDropManager.hasFinalSmash(tgt.id)) smashBallDropManager.grantFinalSmash(tgt.id)
    tgt.ultHoldDmg = (tgt.ultHoldDmg ?? 0) + dmg
    const stageNow = getStage()
    const awayDirX = Math.sign(tgt.pos[0] - att.pos[0]) || -att.facing[0] || (Math.random() > 0.5 ? 1 : -1)
    const dropped = smashBallDropManager.onStandbyFighterDamaged(
      tgt.id,
      tgt.pos[0],
      tgt.pos[1],
      dmg,
      awayDirX,
      stageNow.half.x,
      !!runtime.ball,
      30,
    )
    if (dropped) {
      tgt.ultReady = false
      tgt.ultHoldDmg = 0
      tgt.ultHoldMs = 0
      runtime.ball = dropped
      smashBallController.initFromBall(dropped, stageNow.half.x)
      sfx('ballDrop', 0.85, tgt.pos[0])
      addFx({ kind: 'ring', pos: [...dropped.pos], color: '#fde047', ttl: 460, radius: 2.6, plane: 'vertical' })
      addFx({ kind: 'burst', pos: [...dropped.pos], color: '#fef08a', ttl: 480, count: 24, speed: 7.5, size: 0.2 })
    }
  }
  if (!appliedCc) {
    tgt.hitstunMs = hitstun
  }
  // 被打到：恢復空中跳躍次數、上特招次數與空中閃避（和大亂鬥一樣，被打飛後可以重新回場）
  {
    const tm = getMechanic(tgt.id)
    const samuraFlight = tgt.character === 'samura' && (tm?.activeMs ?? 0) > 0
    const boost = samuraFlight ? 5 : tm?.kind === 'awaken' && tm.activeMs > 0 ? 2 : 0
    tgt.jumpsLeft = Math.max(tgt.jumpsLeft, 1 + (CHARACTERS[tgt.character]?.extraJumps ?? 0) + boost)
    tgt.upSpecialUsed = 0
    tgt.airDodgeUsed = false
  }
  tgt.caged = !appliedCc && (def.id === 'desscaras.down' || ((kb.hitstunMs ?? 0) >= 650 && (kb.hitstunMs ?? 0) < 1000 && speed < 8)) // 象鐘：被鐘罩住，狂按按鍵可掙脫
  if (def.id === 'desscaras.down') { // 象鐘抓到人：鐘留在對方身上，直到對方被困時間結束或掙脫
    const old = bells[tgt.id]; if (old) removeFx(old.id)
    { const v0 = trb.linvel(); trb.setLinvel({ x: 0, y: Math.min(v0.y, -7), z: 0 }, true) } // 鐘壓下來：被罩住的人帶著鐘受重力往下掉
    addFx({ kind: 'summon', model: 'dingdong', pos: [tgt.pos[0], tgt.pos[1] + 0.9, 0], color: '#facc15', ttl: 1e9, size: 1.1, dir: 1 }, false)
    bells[tgt.id] = runtime.fx[runtime.fx.length - 1]
  }
  if (!appliedCc) {
    setFsm(tgt, 'HITSTUN')
  }
  tgt.flashMs = 160
  if (blackFlash) {
    store().triggerScreenFx('invert', 260, { letterbox: false, local: true, worldPos: [tgt.pos[0], tgt.pos[1]], radius: '30vmax' })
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
  // 隕石扣殺（Meteor Smash / Spike）：擊飛角度 230°~310° 且達擊飛門檻 → 經典藍光下砸特效／音效＋地面彈跳（高 % 可按防禦受身 Tech）
  if (!belled && !pearOn && !def.pinMs && isMeteorAngle(dir) && speed >= 11) {
    addFx({ kind: 'meteor', pos: [tgt.pos[0], tgt.pos[1], 0], color: '#38bdf8', ttl: 460, radius: clamp(1.3 + speed * 0.055, 1.8, 3.2) })
    addFx({ kind: 'burst', pos: [tgt.pos[0], tgt.pos[1], 0], color: '#38bdf8', ttl: 380, count: 16, speed: 7.5, size: 0.16 })
    sfx('meteor')
    if (tgt.grounded) {
      const cpuLv = store().cpu[tgt.id]
      const teched = tgt.damage >= 80 && (
        cpuLv > 0
          ? (cpuLv >= 5 && Math.random() < (cpuLv - 4) * 0.14)
          : !!latestInputs[tgt.id]?.pressed.shield
      )
      if (teched) {
        getHabitTracker(tgt.id).techOption.record('TECH_IN_PLACE')
        tumbleActive[tgt.id] = false
        trb.setLinvel({ x: dir[0] * 3, y: 4.2, z: 0 }, true)
        tgt.hitstunMs = 110
        tgt.invulnMs = Math.max(tgt.invulnMs, 260)
        addFx({ kind: 'ring', pos: [tgt.pos[0], tgt.pos[1] - 0.5, 0], color: '#38bdf8', ttl: 300, radius: 1.8 })
        sfx('dodge')
        speed = 4.2
      } else {
        getHabitTracker(tgt.id).techOption.record('MISSED_TECH')
        if (tgt.damage < 80) {
          const by = clamp(speed * 0.52, 7.5, 13.5)
          const bx = dir[0] * speed * 0.28
          trb.setLinvel({ x: bx, y: by, z: 0 }, true)
          tgt.hitstunMs = clamp(hitstun * 0.85, 320, 650)
          const bLen = Math.hypot(bx, by) || 1
          dir = [bx / bLen, by / bLen, 0]
          rawDir = [dir[0], dir[1], 0]
          speed = bLen
        } else {
          const by = clamp(speed * 0.86, 13, 30)
          const bx = dir[0] * speed * 0.25
          trb.setLinvel({ x: bx, y: by, z: 0 }, true)
          const bLen = Math.hypot(bx, by) || 1
          dir = [bx / bLen, by / bLen, 0]
          rawDir = [dir[0], dir[1], 0]
          speed = bLen
        }
        addFx({ kind: 'ring', pos: [tgt.pos[0], tgt.pos[1] - 0.55, 0], color: '#e0f2fe', ttl: 360, radius: 2.2 })
      }
    }
  }
  att.energy = Math.min(ENERGY_MAX, att.energy + dmg * 1.2)
  tgt.energy = Math.min(ENERGY_MAX, tgt.energy + dmg * 0.6)
  // 推入 GPU 速度拉伸火花與垂直衝擊波圓環事件，並啟動多人混戰自適應創傷值疊加器（MultiplayerCameraShakeRig）
  const hitColor = attChar?.color ?? PLAYER_COLORS[att.id]
  const impQ = (runtime.impactEvents ??= [])
  if (impQ.length < 32) {
    impQ.push({
      pos: [tgt.pos[0], tgt.pos[1], 0],
      dir: [dir[0], dir[1]],
      dmg,
      speed,
      heavy: speed >= 17 || dmg >= 15,
      color: hitColor,
    })
  }
  const killShot = isKillShot(tgt, dir, speed, tgt.hitstunMs, { def, hitKind: _kind, dmg })
  const heavyZoomShot = !killShot && !def.requiresUlt && (blackFlash || (dmg >= 22 && speed >= 15))
  const hitstopMsAdd = killShot ? 480 : heavyZoomShot ? 240 : speed >= 13 ? clamp((speed - 12) * 3.8, 45, 130) : 0
  const traumaAdd = killShot ? 1.0 : heavyZoomShot ? 0.72 : speed >= 17 || dmg >= 15 ? 0.58 : clamp(0.16 + speed * 0.018, 0.18, 0.48)
  const hitstopFrames = hitstopMsAdd > 0 ? Math.min(18, Math.max(4, Math.round(hitstopMsAdd / 16.67))) : 0
  const st = store()
  const activeCount = Math.max(2, getActiveFighterIds().filter((id) => st.fighters[id]?.stocks > 0).length)
  const humanInvolved = (st.cpu[att.id] ?? 0) === 0 || (st.cpu[tgt.id] ?? 0) === 0
  // 多人混戰輕招門檻過濾：5~8 人局傷害 < 11%、3~4 人局傷害 < 7% 完全不震動鏡頭（只保留火花粒子與音效）
  const passMultiGate = killShot || heavyZoomShot || (activeCount >= 5 ? dmg >= 11 : activeCount >= 3 ? dmg >= 7 : true)
  if (passMultiGate) {
    const pScale = activeCount <= 2 ? 1.0 : activeCount <= 4 ? 0.62 : 0.35
    const cpuScale = humanInvolved || killShot || heavyZoomShot ? 1.0 : 0.25
    const scaledAdd = traumaAdd * pScale * cpuScale
    const curTrauma = runtime.trauma || 0
    const headroom = Math.max(0, 1.0 - curTrauma)
    runtime.trauma = Math.min(1.0, curTrauma + scaledAdd * headroom * headroom)
    const impulseMag = Math.min(0.5, scaledAdd * 0.48)
    const cdSec = runtime.impulseCooldownSec || 0
    if (cdSec <= 0 || !runtime.dirShake || impulseMag > runtime.dirShake.amp * 1.25) {
      runtime.dirShake = {
        dx: dir[0],
        dy: dir[1],
        amp: impulseMag,
        elapsed: 0,
        dur: 0.16 + scaledAdd * 0.08,
      }
      runtime.impulseCooldownSec = 0.11
    }
    if (hitstopFrames > 0 && activeCount <= 4 && (humanInvolved || dmg >= 16)) {
      runtime.hitstopJitter = {
        dx: dir[0],
        dy: dir[1],
        frames: hitstopFrames,
        intensity: Math.min(0.05, scaledAdd * 0.045),
      }
    }
  }
  if (killShot) {
    triggerZoom('kill', tgt, att)
    pendingLaunch[tgt.id] = { baseDir: rawDir, speed }
  } else if (heavyZoomShot) {
    triggerZoom('heavy', tgt, att)
  } else if (speed >= 13) {
    runtime.hitstopMs = Math.max(runtime.hitstopMs, hitstopMsAdd)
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
  // 擊墜特效的位置：粒子爆發點留在鏡頭邊緣內側以便看清，但圓錐光柱（pillar）的底部必須推到鏡頭畫面邊框之外，絕對不讓畫面看到圓錐底部斷面！
  const cv = runtime.camView
  const ex = clamp(clamp(p[0], -blast.x + 1, blast.x - 1), cv.l + 2.5, cv.r - 2.5)
  const ey = clamp(clamp(p[1], blast.minY + 1, blast.maxY - 1), cv.b + 2.5, cv.t - 2.5)
  const col = CHARACTERS[f.character].color
  addFx({ kind: 'burst', pos: [ex, ey, 0], color: col, ttl: 900, count: 70, speed: 14, size: 0.35 })
  addFx({ kind: 'ring', pos: [ex, ey, 0], color: col, ttl: 650, radius: 5.5, plane: 'vertical' })
  { // 依突破的「場地死亡線邊界（Blast Zone Bounds）」世界座標生成出局光柱並朝舞台內側法線射出，光柱長度由攝影機 Z 動態延伸貫穿畫面
    const kl = Math.hypot(kv.x, kv.y) || 1
    let nx = -kv.x / kl, ny = -kv.y / kl
    let px = ex, py = ey
    if (p[0] < -blast.x) { nx = 1; ny = 0; px = -blast.x; py = clamp(p[1], blast.minY, blast.maxY) }
    else if (p[0] > blast.x) { nx = -1; ny = 0; px = blast.x; py = clamp(p[1], blast.minY, blast.maxY) }
    else if (p[1] < blast.minY) { nx = 0; ny = 1; px = clamp(p[0], -blast.x, blast.x); py = blast.minY }
    else if (p[1] > blast.maxY) { nx = 0; ny = -1; px = clamp(p[0], -blast.x, blast.x); py = blast.maxY }
    else {
      px = ex - nx * 6.5
      py = ey - ny * 6.5
    }
    const pCol = store().teamMode ? TEAM_COLORS[(store().teams[f.id] ?? 0) % TEAM_COLORS.length] : PLAYER_COLORS[f.id]
    addFx({ kind: 'pillar', pos: [px, py, 0], color: pCol, ttl: 560, radius: 2.35, tilt: Math.atan2(ny, nx) })
    runtime.shake = 1.2
    runtime.hitstopMs = Math.max(runtime.hitstopMs, 105)
    runtime.koKick = { dx: nx, dy: ny, at: performance.now(), amp: 1.2 }
  }
  rumble(f.id, 1, 400)
  if (f.skill) endSkill(f)
  releaseLedge(f)
  resetTechController(f.id)
  resetLedgeMeta(f.id)
  footstoolSystem.resetFighter(f.id)
  f.footstoolStunMs = 0
  f.jadeShieldHp = 0
  f.jadeShieldMs = 0
  f.absorbMs = 0
  f.storedCharge = 0
  f.ccStatus = null
  commandGrabResolver.cancelForFighter(f.id)
  counterAndWitchTime.resetFighter(f.id)
  chargeStorageController.resetFighter(f.id)
  smashChargeController.resetFighter(f.id)
  smashChargeAuraPool.releaseSlot(FIGHTER_NUM_ID[f.id] ?? 0)
  buryAndStunController.resetFighter(f.id)
  resetStaleQueueFor(f.id)
  comboTracker.clearVictim(f.id)
  getShortHopMacro(f.id).reset()
  respawnPlatformSystem.clearFighter(FIGHTER_NUM_ID[f.id] ?? 0)
  delete witchSlowMs[f.id]
  delete reboundLagMs[f.id]
  delete shieldDropLagMs[f.id]
  delete prevMashStickQuad[f.id]
  delete tumbleActive[f.id]
  delete ultWhiffEndlagFrames[f.id]
  delete floorGetupHitFired[f.id]
  f.techState = 'NONE'
  f.ledgeGetupState = 'NONE'
  const fs = store().fighters
  f.stats.falls = (f.stats.falls ?? 0) + 1
  const killerId = f.lastHitBy && f.lastHitBy !== f.id && !isAlly(f.id, f.lastHitBy) && (runtime.gameMs - (f.lastHitAtMs ?? -1e9)) <= 10000
    ? f.lastHitBy
    : null
  if (killerId && fs[killerId]) { fs[killerId].stats.kos += 1; (fs[killerId].stats.koList ??= []).push(f.character) }
  f.lastHitBy = null
  f.lastHitAtMs = undefined
  f.comboCount = 0
  f.comboTimerMs = 0
  if (!store().killMode) f.stocks -= 1 // 擊墜競賽：命數不減，靠擊墜數決勝
  if (f.ultReady && !f.skill?.def.requiresUlt && store().ballMode !== 'off') {
    if (!smashBallDropManager.hasFinalSmash(f.id)) smashBallDropManager.grantFinalSmash(f.id)
    const stNow = getStage()
    const koBall = smashBallDropManager.onStandbyFighterKO(f.id, f.pos[0], f.pos[1], stNow.half.x, !!runtime.ball, 30)
    if (koBall) {
      runtime.ball = koBall
      smashBallController.initFromBall(koBall, stNow.half.x)
      sfx('ballDrop', 0.9, koBall.pos[0])
      addFx({ kind: 'ring', pos: [...koBall.pos], color: '#fde047', ttl: 520, radius: 3.0, plane: 'vertical' })
      addFx({ kind: 'burst', pos: [...koBall.pos], color: '#fef08a', ttl: 520, count: 26, speed: 8.0, size: 0.22 })
    }
  }
  smashBallDropManager.consumeOrClearFinalSmash(f.id)
  f.ultReady = false
  f.ultHoldDmg = 0
  f.ultHoldMs = 0
  const trState = useTrainingStore.getState()
  if (trState.enabled) {
    f.stocks = Math.max(1, f.stocks)
    f.damage = f.id !== 'p1' && trState.lockDamage ? trState.fixedDamage : 0
    f.alive = false
    delete samWings[f.id]
    f.respawnMs = 800
    rb.setEnabled(false)
    sfx('ko')
    return
  }
  f.damage = store().suddenDeath || store().timeoutSD ? 300 : 0
  f.alive = false
  delete samWings[f.id] // 死掉：飛宗的烏鴉翅膀一起消失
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
  if (!(matchOver && !store().gameFinish)) {
    sfx('ko')
    koFreezeMs = Math.max(koFreezeMs, 105) // 一般撃墜光柱：約 6 幀（0.1 秒）全場頓挫感
  }
  if (matchOver && !store().gameFinish) {
    const winId = kmWin ?? aliveIds[0] ?? killerId ?? f.id
    const attId = killerId && killerId !== f.id ? killerId : undefined
    const attPos = attId ? fs[attId]?.pos : undefined
    publishUi(0, true)
    store().triggerGameFinish(winId, ex, ey, attId, attPos?.[0], attPos?.[1])
    broadcastNetEvent({ kind: 'gameFinish', winner: winId, x: ex, y: ey, attacker: attId, ax: attPos?.[0], ay: attPos?.[1] })
    sfx('finalKo')
    runtime.shake = 1.4
    rainbowBlast(ex, ey, kv.x, kv.y)
  }
}

/** 最後一擊飛出場外的專屬特效：彩虹七色巨型擊墜噴流＋裂空交叉光刃＋星芒震波從出界點轟向場內（同時進入慢動作特寫） */
function rainbowBlast(ex: number, ey: number, vx: number, vy: number) {
  const cols = ['#ef4444', '#f97316', '#facc15', '#4ade80', '#38bdf8', '#6366f1', '#c084fc']
  const len = Math.hypot(vx, vy) || 1
  const nx = vx / len, ny = vy / len // 噴出方向＝被擊飛的飛行方向
  const inwardTilt = Math.atan2(-ny, -nx)
  addFx({ kind: 'fatal', pos: [ex, ey, 0], color: '#fde047', ttl: 1150, radius: 6.2 })
  cols.forEach((c, i) => {
    const t = i / (cols.length - 1)
    addFx({ kind: 'ring', pos: [ex - nx * i * 0.75, ey - ny * i * 0.75, 0], color: c, ttl: 1500 + i * 130, radius: 4.8 + i * 1.85, plane: 'vertical' })
    addFx({ kind: 'burst', pos: [ex - nx * i * 0.85, ey - ny * i * 0.85, 0], color: c, ttl: 1600, count: 44, speed: 12 + t * 16, size: 0.48 })
    addFx({ kind: 'pillar', pos: [ex - ny * (t - 0.5) * 4.2, ey + nx * (t - 0.5) * 4.2, 0], color: c, ttl: 1450, radius: 1.45, tilt: inwardTilt })
  })
  addFx({ kind: 'Burst' in ({} as any) ? 'burst' : 'burst', pos: [ex, ey, 0], color: '#ffffff', ttl: 1550, count: 65, speed: 22, size: 0.52 })
}

function respawn(f: FighterState) {
  const rb = runtime.bodies[f.id]
  // 物理身體還沒掛載好（開局瞬間），或是上一場殘留、已被釋放的舊身體（會丟 null pointer / expected instance 例外把畫面弄黑）：先不動，下一幀再試，也不要提早吃掉 firstSpawn
  if (!rb) return
  try { if (rb.isValid?.() === false) return } catch { return } // 整個舊物理世界都被釋放了：isValid 本身也會丟例外
  const first = f.firstSpawn
  const stage = getStage()
  const active = getActiveFighterIds()
  const idx = Math.max(0, active.indexOf(f.id))
  const span = stage.half.x * 0.78
  const charScale = CHARACTERS[f.character]?.scale ?? 1
  const sx = active.length <= 2
    ? ((stage.spawnX as Partial<Record<FighterId, number>>)[f.id] ?? (SPAWN_X as Partial<Record<FighterId, number>>)[f.id] ?? (idx === 0 ? -span * 0.5 : span * 0.5))
    : -span + (2 * span * idx) / Math.max(1, active.length - 1)
  const { onRoof, resolveClearY } = makeSpawnHelpers(stage, charScale) // 出生／復活點共用的場地輔助（spawn.ts）

  let rx = onRoof(sx)
  let ry = 1
  let initialFacing: 1 | -1 | null = null
  if (first) {
    // 開局出生點：錨點排好後，太近的會自動拉開（邏輯在 spawn.ts，可用腳本檢查所有地圖的距離）
    const scales: Partial<Record<FighterId, number>> = {}
    for (const aid of active) scales[aid] = CHARACTERS[store().fighters[aid]?.character]?.scale ?? 1
    const sp = firstSpawnPoint(stage, active, f.id, scales, store().teamMode, store().teams)
    rx = sp.x
    ry = sp.y
    initialFacing = sp.facing
  } else {
    // 多人重生配置器：雙排高低錯落 9 個候補錨點 ＋ 硬排斥距離 2.8 ＋ 遠離混戰熱區打分 ＋ 防穿模淨空高度
    const fs = store().fighters
    const reviving = active
      .filter((oid) => oid !== f.id && fs[oid].alive && (fs[oid].revivalMs ?? 0) > 0)
      .map((oid) => fs[oid].pos)
    const othersAlive = active
      .filter((oid) => oid !== f.id && fs[oid].alive && (fs[oid].revivalMs ?? 0) <= 0)
      .map((oid) => fs[oid].pos)
    const maxRx = Math.max(2, stage.half.x - 1.2)
    const rawAnchors: Array<[number, number]> = [
      [0, 6.0], [-3.2, 6.0], [3.2, 6.0], [-6.2, 6.0], [6.2, 6.0],
      [-1.8, 7.6], [1.8, 7.6], [-4.8, 7.6], [4.8, 7.6],
    ]
    let bestScore = -Infinity
    let bestX = onRoof(clamp((idx - (active.length - 1) / 2) * 2.5, -maxRx, maxRx))
    let bestY = resolveClearY(bestX, 6.0 + (idx % 2) * 1.6, false)
    for (const [ax, ay] of rawAnchors) {
      const cx = onRoof(clamp(ax, -maxRx, maxRx))
      const cy = resolveClearY(cx, ay, false)
      if (reviving.some((rp) => Math.hypot(cx - rp[0], cy - rp[1]) < 2.8)) continue
      let minEnemyDist = 15
      for (const op of othersAlive) {
        const d = Math.hypot(cx - op[0], cy - op[1])
        if (d < minEnemyDist) minEnemyDist = d
      }
      const score = -Math.abs(cx) * 0.45 + Math.min(minEnemyDist, 8.0) * 1.25 - Math.max(0, cy - 6.5) * 0.35
      if (score > bestScore) {
        bestScore = score
        bestX = cx
        bestY = cy
      }
    }
    rx = bestX
    ry = bestY
  }
  f.firstSpawn = false
  delete zouTier[f.id]
  resetZouFills(f.id)
  delete ammoStates[f.id] // 復活時槍械角色的子彈全部重新裝滿、彈種回到第一種
  delete zouLast[f.id] // 伯理重生後手上先拿回預設武器
  rb.setEnabled(true)
  if (first) resetCpu(f.id)
  const fNumId = FIGHTER_NUM_ID[f.id] ?? 0
  let finalSpawnY = ry
  if (!first) {
    const rf = _respawnFighterPool[fNumId]
    respawnPlatformSystem.spawnRespawnPlatform(rf, rx, 0, Math.max(2.8, ry - HALF))
    finalSpawnY = rf.position.y + HALF
    rb.setGravityScale(0, true)
  } else {
    respawnPlatformSystem.clearFighter(fNumId)
    rb.setGravityScale(1, true)
  }
  rb.setTranslation({ x: rx, y: finalSpawnY, z: 0 }, true)
  rb.setLinvel({ x: 0, y: 0, z: 0 }, true)
  f.pos = [rx, finalSpawnY, 0]
  f.alive = true
  f.revivalMs = first ? 0 : 4100
  f.statusKind = null
  f.statusMs = 0
  f.statusBy = null
  f.elementAura = null
  f.elementAuraMs = 0
  f.elementAuraMaxMs = 0
  f.elementReactCdMs = 0
  // 多人混戰無敵時間動態縮減（1v1 完整無敵、3 人 80%、4 人以上 60%）
  const alivePlayers = active.filter((aid) => store().fighters[aid].stocks > 0).length
  const baseRespawnInv = 2200
  f.invulnMs = first ? 0 : (alivePlayers <= 2 ? baseRespawnInv : alivePlayers === 3 ? Math.round(baseRespawnInv * 0.8) : Math.round(baseRespawnInv * 0.6))
  f.hitstunMs = 0
  f.lastHitBy = null
  f.jumpBufferMs = 0
  f.coyoteMs = 0
  f.slowFactor = 1
  f.shield = SHIELD_MAX
  f.skill = null
  releaseLedge(f)
  resetTechController(f.id)
  resetLedgeMeta(f.id)
  footstoolSystem.resetFighter(f.id)
  f.footstoolStunMs = 0
  f.jadeShieldHp = 0
  f.jadeShieldMs = 0
  f.absorbMs = 0
  f.storedCharge = 0
  f.ccStatus = null
  commandGrabResolver.cancelForFighter(f.id)
  counterAndWitchTime.resetFighter(f.id)
  chargeStorageController.resetFighter(f.id)
  smashChargeController.resetFighter(f.id)
  smashChargeAuraPool.releaseSlot(FIGHTER_NUM_ID[f.id] ?? 0)
  buryAndStunController.resetFighter(f.id)
  resetStaleQueueFor(f.id)
  comboTracker.clearVictim(f.id)
  getShortHopMacro(f.id).reset()
  respawnPlatformSystem.clearFighter(FIGHTER_NUM_ID[f.id] ?? 0)
  delete witchSlowMs[f.id]
  delete reboundLagMs[f.id]
  delete shieldDropLagMs[f.id]
  delete prevMashStickQuad[f.id]
  delete tumbleActive[f.id]
  delete ultWhiffEndlagFrames[f.id]
  delete floorGetupHitFired[f.id]
  f.techState = 'NONE'
  f.ledgeGetupState = 'NONE'
  f.ledgeCd = 0
  f.upSpecialUsed = 0
  f.airDodgeUsed = false
  f.dodgeStale = 0
  delete dodgeStale[f.id]
  resetProjHeatFor(f.id)
  zeroSummonMagic(f.id) // 凜太郎／薰子：重生時同學血量歸 0，之後慢慢回復
  delete landingLagMs[f.id]
  f.pos = [rx, ry, 0]
  if (initialFacing !== null) f.facing = [initialFacing, 0]
  setFsm(f, 'JUMP')
  if (!first && f.character === 'steve') resetSteveSword(f.id)
  if (!first) sfx('respawn')
}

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
  if (stepProjHeat(f, dt)) addFx({ kind: 'burst', pos: [t.x + (Math.random() - 0.5) * 0.6, t.y + 0.7, 0], color: '#94a3b8', ttl: 420, count: 3, speed: 1.8, size: 0.18 }, false)
  const stgNow = getStage()
  const blast = stgNow.blast ?? BLAST
  const sdShrink = (store().suddenDeath || store().timeoutSD) && sdElapsedSec > 20
    ? Math.min(Math.max(0, blast.x - (stgNow.half.x + 2.5)), (sdElapsedSec - 20) * 0.25)
    : 0
  if (t.x < -(blast.x - sdShrink) || t.x > (blast.x - sdShrink) || t.y < blast.minY || t.y > blast.maxY) { ko(f); return }
  // 大招過場／長途突進奧義期間：凍結非施放者動作與位置（長途突進型在被打中後解除該目標凍結）
  if (ultFreeze && runtime.gameMs < ultFreeze.until && f.id !== ultFreeze.caster) {
    const shouldFreeze = ultFreeze.freezeAll
      ? !ultFreeze.launched?.has(f.id)
      : f.fsm !== 'HITSTUN'
    if (shouldFreeze) {
      const lp = ultFreeze.lockedPos?.[f.id]
      if (lp) {
        rb.setTranslation({ x: lp[0], y: lp[1], z: 0 }, true)
        f.pos = [lp[0], lp[1], 0]
      }
      rb.setGravityScale(0, true)
      rb.setLinvel({ x: 0, y: 0, z: 0 }, true)
      f.vel = [0, 0, 0]
      return
    }
  }

  // 非 isolated 電影感大招期間（0.08x 慢動作）：凍結輸入累計並以 fScale 縮放速度與計時器
  const fScale = ultTimelineClock.getFighterTimeScale(f.id, performance.now(), false)
  if (fScale < 0.999) {
    let sv = slowMoSavedVel[f.id]
    if (!sv) {
      sv = { x: lv.x, y: lv.y }
      slowMoSavedVel[f.id] = sv
    }
    if (!f.grounded) sv.y -= 28 * dt * fScale
    rb.setGravityScale(0, true)
    rb.setLinvel({ x: sv.x * fScale, y: sv.y * fScale, z: 0 }, true)
    f.vel = [sv.x * fScale, sv.y * fScale, 0]
    const sdt = dt * fScale
    const sdtMs = dtMs * fScale
    f.stateMs += sdtMs
    f.invulnMs = Math.max(0, f.invulnMs - sdtMs)
    if (f.hitstunMs > 0) f.hitstunMs = Math.max(0, f.hitstunMs - sdtMs)
    if ((f.statusMs ?? 0) > 0) f.statusMs = Math.max(0, (f.statusMs ?? 0) - sdtMs)
    if (f.skill) f.skill.phaseMs += sdtMs
    for (const k in f.cooldowns) f.cooldowns[k] = Math.max(0, f.cooldowns[k] - sdtMs)
    void sdt
    return
  } else {
    const sv = slowMoSavedVel[f.id]
    if (sv) {
      rb.setLinvel({ x: sv.x, y: sv.y, z: 0 }, true)
      rb.setGravityScale(heavy[f.id] ? HEAVY_GRAVITY : 1, true)
      f.vel = [sv.x, sv.y, 0]
      delete slowMoSavedVel[f.id]
    }
  }

  f.stateMs += dtMs
  f.invulnMs = Math.max(0, f.invulnMs - dtMs)
  if (f.skill?.def.requiresUlt) f.invulnMs = Math.max(f.invulnMs, 250) // 大招演出期間施放者全程無敵，避免誤觸中斷導致大招蒸發
  // 大招待機狀態倒數（SmashBallDropAndStandbyManager：最長持有 20 秒，最後 4 秒光環閃爍加速並發出警報音）
  if (f.ultReady && !f.skill?.def.requiresUlt) {
    if (!smashBallDropManager.hasFinalSmash(f.id)) smashBallDropManager.grantFinalSmash(f.id)
    const stSafe = getStage()
    if (Math.abs(f.pos[0]) <= stSafe.half.x - 0.5 && f.pos[1] >= 0) {
      smashBallDropManager.recordSafeStagePos(f.id, f.pos[0], f.pos[1])
    }
    const prevHoldMs = f.ultHoldMs ?? 20000
    f.ultHoldMs = smashBallDropManager.getRemainingMs(f.id)
    if (f.ultHoldMs > 0 && f.ultHoldMs <= 4000) {
      if (Math.floor(prevHoldMs / 450) !== Math.floor(f.ultHoldMs / 450)) {
        sfx('ultExpireWarn', 0.6, f.pos[0])
      }
    }
  }
  f.reflectMs = Math.max(0, (f.reflectMs ?? 0) - dtMs)
  f.absorbMs = Math.max(0, (f.absorbMs ?? 0) - dtMs)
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
    if (!wasGrounded && f.skill && f.skill.slot === 'attack' && f.skill.scratch._airStart && !f.skill.def.requiresUlt) {
      // 落地硬直與 Auto-Cancel 視窗：落回早幀／收招尾幀觸發 4 幀輕巧落地，否則套用完整空中落地硬直
      const skAir = f.skill
      const sd = skAir.def
      const heavyAir = sd.damage >= 12 || (sd.knockback.base + sd.knockback.scaling) >= 22
      const lightAir = sd.startupMs + sd.activeMs <= 260
      const baseLagMs = sd.landingLagMs ?? (heavyAir ? 210 : lightAir ? 100 : 150)
      const autoCancelMs = sd.autoCancelAfterMs ?? Math.max(sd.startupMs + sd.activeMs + 34, sd.startupMs + sd.activeMs + sd.recoveryMs - 140)
      const msPerFrame = 1000 / 60
      _cancelMoveState.moveId = skAir.scratch._jabStep ?? sd.id
      _cancelMoveState.currentFrame = Math.floor((skAir.scratch._totalElapsedMs ?? skAir.phaseMs) / msPerFrame)
      _cancelMoveState.totalFrames = Math.max(1, Math.round((sd.startupMs + sd.activeMs + sd.recoveryMs) / msPerFrame))
      _cancelMoveState.hasConnectedHit = skAir.hitSet.size > 0
      _cancelMoveState.hasConnectedShield = Boolean(skAir.scratch._shieldHit)
      _cancelMoveState.allowHitCancel = Boolean(sd.allowHitCancel)
      _cancelMoveState.autoCancelAfterFrame = Math.max(4, Math.round(autoCancelMs / msPerFrame))
      _cancelMoveState.landingLagFrames = Math.max(4, Math.round(baseLagMs / msPerFrame))
      const resolvedLagFrames = moveCancelController.resolveAerialLandingLag(_cancelMoveState, 4)
      const lag = Math.round(resolvedLagFrames * msPerFrame)
      endSkill(f)
      landingLagMs[f.id] = lag
      setFsm(f, 'ATTACK_RECOVERY')
      rb.setLinvel({ x: lv.x * 0.45, y: 0, z: 0 }, true)
      sfx('land', 0.45)
      addFx({ kind: 'burst', pos: [t.x, t.y - 0.5, 0], color: resolvedLagFrames <= 4 ? '#38bdf8' : '#e2e8f0', ttl: 200, count: 5, speed: 2.5, size: 0.1 })
    } else if (!wasGrounded && f.vel[1] < -1.5) sfx('land', Math.min(1, Math.abs(f.vel[1]) / 20))
    f.jumpsLeft = maxJumps; f.airDodgeUsed = false; f.upSpecialUsed = 0
    f.coyoteMs = 110 // 土狼時間：剛離開平台邊緣的一瞬間仍視為接地起跳
    aiOffstageAttempted[f.id] = false
    if (f.id !== 'p1' && f.hitstunMs <= 0 && useTrainingStore.getState().enabled) {
      const tr = useTrainingStore.getState()
      if (tr.comboActive) useTrainingStore.setState({ comboActive: false })
      if (tr.lockDamage && Math.abs(f.damage - tr.fixedDamage) > 0.1) f.damage = tr.fixedDamage
    }
  } else {
    f.coyoteMs = Math.max(0, (f.coyoteMs ?? 0) - dtMs)
    const maxAir = 1 + extraJumps
    if (f.coyoteMs <= 0 && f.jumpsLeft > maxAir) f.jumpsLeft = maxAir
    if (f.id !== 'p1' && f.hitstunMs <= 0 && f.fsm === 'DODGE' && useTrainingStore.getState().enabled && useTrainingStore.getState().comboActive) {
      useTrainingStore.setState({ comboActive: false })
    }
  }

  // 氣球式擊飛物理（Balloon Knockback）：中高擊飛飛出後套用強空氣阻力衰減，呈現高速彈出→驟減變灰煙的節奏
  if (f.fsm === 'HITSTUN' && f.hitstunMs > 0 && !f.grounded) {
    const lvNow = rb.linvel()
    const spdNow = Math.hypot(lvNow.x, lvNow.y)
    if (spdNow > 18.5) {
      const drag = Math.pow(0.925, dt * 60)
      rb.setLinvel({ x: lvNow.x * drag, y: lvNow.y > 0 ? lvNow.y * drag : lvNow.y, z: 0 }, true)
    }
  }

  // 減速力場（只影響敵方）
  f.slowFactor = 1
  for (const z of runtime.zones) {
    if (!isAlly(z.owner, f.id) && Math.abs(t.x - z.pos[0]) < z.radius && Math.abs(t.y - z.pos[1]) < 3) f.slowFactor = Math.min(f.slowFactor, z.slowFactor)
  }
  if ((tortleSlow[f.id] ?? 0) > 0) { f.slowFactor = Math.min(f.slowFactor, 0.3); tortleSlow[f.id]! -= dtMs } // 被籠龜罩到：緩速
  if ((witchSlowMs[f.id] ?? 0) > 0) {
    witchSlowMs[f.id] = Math.max(0, witchSlowMs[f.id]! - dtMs)
    f.slowFactor = Math.min(f.slowFactor, 0.32)
    if (Math.random() < dt * 3.5) {
      addFx({ kind: 'burst', pos: [t.x, t.y + 0.3, 0], color: '#c084fc', ttl: 240, count: 3, speed: 2.2, size: 0.1 }, false)
    }
  }

  const ns = useNetStore.getState()
  let inp: InputFrame
  if (store().gameFinish) {
    // 結算「GAME!」慢動作期間立即鎖定所有玩家與電腦的操作輸入，避免勝者誤滑出場外
    inp = {
      moveX: 0, moveY: 0,
      held: { jump: false, attack: false, skill1: false, skill2: false, ult: false, shield: false, grab: false },
      pressed: { jump: false, attack: false, skill1: false, skill2: false, ult: false, shield: false, grab: false },
    }
  } else if (ns.role === 'host' && ns.guests.includes(f.id)) {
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
    inp = store().cpu[f.id] ? (computeTrainingDummyInput(f.id) ?? cpuInput(f.id, dt)) : readInput(f.id)
  }
  latestInputs[f.id] = inp
  if (store().phase !== 'playing') return
  if (!f.grounded && inp.pressed.jump) footstoolSystem.onJumpPressedInAir(f.id)
  updateDodgeStale(f, dt)
  unstick(f)

  // 懸崖與受身系統更新（LedgeSystem & TechAndJabLockController）
  const lMetaTick = getLedgeMeta(f.id)
  lMetaTick.trumpLockMs = Math.max(0, lMetaTick.trumpLockMs - dtMs)
  if (lMetaTick.getupRemainingMs > 0) {
    lMetaTick.getupRemainingMs = Math.max(0, lMetaTick.getupRemainingMs - dtMs)
    if (lMetaTick.getupRemainingMs <= 0 && f.fsm !== 'LEDGE') {
      lMetaTick.getupState = 'NONE'
    }
  }
  f.ledgeGetupState = f.fsm === 'LEDGE' ? 'LEDGE_HANG' : lMetaTick.getupState
  if (f.grounded && f.fsm !== 'LEDGE') {
    resetLedgeRegrabOnGroundOrHit(f.id)
    footstoolSystem.onFighterGroundedOrLedgeGrab(f.id)
  } else if (!f.grounded && f.fsm !== 'LEDGE') {
    lMetaTick.airborneFrames += dt * 60
  }

  const techCtrl = getTechController(f.id)
  if (f.fsm === 'HITSTUN' && tumbleActive[f.id] && inp.pressed.shield) {
    techCtrl.onShieldOrDodgePressed(true)
  }
  if (!wasGrounded && f.grounded && f.fsm === 'HITSTUN' && tumbleActive[f.id] && !pins[f.id] && !bells[f.id] && !f.caged && lv.y <= 2.5) {
    _techVel.x = lv.x
    _techVel.y = lv.y
    const handled = techCtrl.onSurfaceImpactDuringTumble(f.pos[0], _techVel, {
      impactNormalX: 0,
      impactNormalY: 1,
      impactSpeed: Math.abs(lv.y) + Math.abs(lv.x) * 0.2,
      stickInputX: inp.moveX,
      stageCenterX: 0,
      habitTracker: getHabitTracker(f.id),
    })
    if (handled) {
      f.hitstunMs = 0
      tumbleActive[f.id] = false
      floorGetupHitFired[f.id] = false
      f.techState = techCtrl.currentState
      setFsm(f, 'IDLE')
      rb.setGravityScale(1, true)
      rb.setLinvel({ x: _techVel.x, y: _techVel.y, z: 0 }, true)
      if (techCtrl.currentState === 'MISSED_TECH_BOUNCE') {
        addFx({ kind: 'burst', pos: [f.pos[0], f.pos[1] - 0.45, 0], color: '#cbd5e1', ttl: 280, count: 12, speed: 4.5, size: 0.14 })
        runtime.shake = Math.max(runtime.shake, 0.22)
        sfx('land', 0.9)
      } else {
        f.invulnMs = Math.max(f.invulnMs, techCtrl.intangibilityMs)
        addFx({ kind: 'ring', pos: [f.pos[0], f.pos[1] - 0.45, 0], color: '#67e8f9', ttl: 300, radius: 1.6 })
        addFx({ kind: 'burst', pos: [f.pos[0], f.pos[1] - 0.35, 0], color: '#e0f2fe', ttl: 260, count: 10, speed: 5, size: 0.12 })
        sfx('dodge')
      }
    }
  }
  _techVel.x = lv.x
  _techVel.y = lv.y
  techCtrl.update(dt, _techVel, inp.moveX, inp.pressed.attack)
  if (techCtrl.currentState !== 'NONE') {
    f.techState = techCtrl.currentState
    if (techCtrl.isIntangible) f.invulnMs = Math.max(f.invulnMs, techCtrl.intangibilityMs)
    const isTechRoll =
      techCtrl.currentState === 'TECH_ROLL_LEFT' ||
      techCtrl.currentState === 'TECH_ROLL_RIGHT' ||
      techCtrl.currentState === 'FLOOR_GETUP_ROLL'
    const stg = getStage()
    if (isTechRoll && !stg.walkOff && t.y >= -0.25 && t.y <= 1.25 && !hasGround(stg, t.x + _techVel.x * dt * 2.5)) {
      _techVel.x = 0
    }
    if (isTechRoll && Math.abs(_techVel.x) > 0.5) {
      f.facing = [Math.sign(_techVel.x), 0]
    }
    const keepVertical =
      techCtrl.currentState === 'MISSED_TECH_BOUNCE' ||
      techCtrl.currentState === 'JAB_LOCKED' ||
      techCtrl.currentState === 'PRONE_IDLE'
    rb.setLinvel({ x: _techVel.x, y: (keepVertical || !f.grounded) ? lv.y : 0, z: 0 }, true)
    if (techCtrl.currentState === 'FLOOR_GETUP_ATTACK' && techCtrl.stateElapsedFrames >= 6 && !floorGetupHitFired[f.id]) {
      floorGetupHitFired[f.id] = true
      addFx({ kind: 'ring', pos: [f.pos[0], f.pos[1] - 0.1, 0], color: '#ffffff', ttl: 240, radius: 1.75 })
      const hitSet = new Set<string>()
      const src: HitSource = { def: FLOOR_GETUP_DEF, hitSet, kbMult: 1, dmgMult: 1 }
      for (const oid of queryBall([f.pos[0], f.pos[1], 0], 1.65)) {
        if (oid === f.id || isAlly(f.id, oid)) continue
        const ot = store().fighters[oid]
        if (ot?.alive) queueHit(f, ot, src, [f.pos[0], f.pos[1], 0], 'melee')
      }
      sfx('swing', 0.7)
    }
    return
  } else {
    f.techState = 'NONE'
    floorGetupHitFired[f.id] = false
  }

  // 踏頭硬直與踏頭受身（Footstool Stun & Footstool Tech）
  {
    const fsMeta = footstoolSystem.getMeta(f.id)
    f.footstoolStunMs = fsMeta.footstoolStunRemainingFrames * (1000 / 60)
    if (fsMeta.footstoolStunRemainingFrames > 0) {
      if (fsMeta.airborneFootstooled && inp.pressed.shield) {
        techCtrl.onShieldOrDodgePressed(true)
      }
      if (!wasGrounded && f.grounded && fsMeta.airborneFootstooled && !pins[f.id] && !bells[f.id] && lv.y <= 2.5) {
        _techVel.x = lv.x
        _techVel.y = lv.y
        const handled = techCtrl.onSurfaceImpactDuringTumble(f.pos[0], _techVel, {
          impactNormalX: 0,
          impactNormalY: 1,
          impactSpeed: Math.max(8.5, Math.abs(lv.y) + Math.abs(lv.x) * 0.2),
          stickInputX: inp.moveX,
          stageCenterX: 0,
          habitTracker: getHabitTracker(f.id),
        })
        if (handled) {
          footstoolSystem.clearStun(f.id)
          f.footstoolStunMs = 0
          floorGetupHitFired[f.id] = false
          const landedTech = techCtrl.currentState as NonNullable<FighterState['techState']>
          f.techState = landedTech
          setFsm(f, 'IDLE')
          rb.setGravityScale(1, true)
          rb.setLinvel({ x: _techVel.x, y: _techVel.y, z: 0 }, true)
          if (landedTech === 'MISSED_TECH_BOUNCE') {
            addFx({ kind: 'burst', pos: [f.pos[0], f.pos[1] - 0.45, 0], color: '#cbd5e1', ttl: 280, count: 12, speed: 4.5, size: 0.14 })
            runtime.shake = Math.max(runtime.shake, 0.22)
            sfx('land', 0.9)
          } else {
            f.invulnMs = Math.max(f.invulnMs, techCtrl.intangibilityMs)
            addFx({ kind: 'ring', pos: [f.pos[0], f.pos[1] - 0.45, 0], color: '#67e8f9', ttl: 300, radius: 1.6 })
            addFx({ kind: 'burst', pos: [f.pos[0], f.pos[1] - 0.35, 0], color: '#e0f2fe', ttl: 260, count: 10, speed: 5, size: 0.12 })
            sfx('dodge')
          }
          return
        }
      }
      rb.setLinvel({ x: f.grounded ? lv.x * 0.78 : lv.x * 0.99, y: lv.y, z: 0 }, true)
      return
    }
  }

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

  // 發光復活圓盤（Angel Platform）四階段狀態機：降落鎖定 36f -> 懸停最多 3.5s -> 任意操作離台並賦予 1.83s 殘留無敵 -> 14f 縮小消散
  const rNumId = FIGHTER_NUM_ID[f.id] ?? 0
  if (respawnPlatformSystem.isFighterOnPlatform(rNumId)) {
    const rf = _respawnFighterPool[rNumId]
    rf.position.set(t.x, t.y - HALF, 0)
    rf.velocity.set(lv.x, lv.y)
    rf.isGrounded = true
    rf.isOnRespawnPlatform = true
    rf.hasAnyActionInput =
      Math.abs(inp.moveX) > 0.25 ||
      inp.moveY < -0.5 ||
      inp.pressed.jump ||
      inp.pressed.attack ||
      inp.pressed.skill1 ||
      inp.pressed.skill2 ||
      inp.pressed.shield ||
      inp.pressed.grab
    respawnPlatformSystem.updateFighterSlot(rNumId, dt, rf)
    if (rf.isOnRespawnPlatform) {
      const nextY = rf.position.y + HALF
      rb.setGravityScale(0, true)
      rb.setTranslation({ x: rf.position.x, y: nextY, z: 0 }, true)
      rb.setLinvel({ x: 0, y: 0, z: 0 }, true)
      f.pos = [rf.position.x, nextY, 0]
      f.grounded = true
      f.jumpsLeft = maxJumps
      f.revivalMs = Math.max(120, f.revivalMs ?? 120)
      f.invulnMs = Math.max(f.invulnMs, 200)
      return
    }
    // 主動離台或 3.5s 超時：恢復重力並套用 110 幀（~1.83 秒）離台殘留無敵時間
    rb.setGravityScale(1, true)
    f.revivalMs = 0
    f.grounded = false
    f.invulnMs = Math.max(f.invulnMs, Math.round(rf.invincibleFramesRemaining * (1000 / 60)))
  } else if ((f.revivalMs ?? 0) > 0) {
    f.revivalMs = 0
  }

  if ((f.jadeShieldMs ?? 0) > 0) {
    f.jadeShieldMs = Math.max(0, (f.jadeShieldMs ?? 0) - dtMs)
    if (f.jadeShieldMs <= 0) {
      f.jadeShieldMs = 0
      f.jadeShieldHp = 0
    }
  }

  // 7 元素附著倒數與元素光輝微粒子
  if ((f.elementReactCdMs ?? 0) > 0) {
    f.elementReactCdMs = Math.max(0, (f.elementReactCdMs ?? 0) - dtMs)
  }
  if (f.elementAura && (f.elementAuraMs ?? 0) > 0) {
    f.elementAuraMs = Math.max(0, (f.elementAuraMs ?? 0) - dtMs)
    if (Math.random() < dt * 2.5) {
      addFx({ kind: 'burst', pos: [t.x, t.y + 0.15, 0], color: ELEMENT_INFO[f.elementAura].color, ttl: 260, count: 2, speed: 1.8, size: 0.09 }, false)
    }
    if (f.elementAuraMs <= 0) {
      f.elementAura = null
      f.elementAuraMaxMs = 0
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
      const wantG = heavy[f.id] ? HEAVY_GRAVITY : 1
      if (Math.abs(rb.gravityScale() - wantG) > 0.01) rb.setGravityScale(wantG, true)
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

  // 指令投被抓取固定中：完全交給 CommandGrabResolver 控制座標，禁止掙脫
  if (commandGrabResolver.isVictimCommandGrabbed(f.id)) {
    rb.setGravityScale(0, true)
    rb.setLinvel({ x: 0, y: 0, z: 0 }, true)
    return
  }

  // 彈刀硬直（Rebound Lag）與放盾硬直（Shield Drop Lag）
  if ((reboundLagMs[f.id] ?? 0) > 0) {
    reboundLagMs[f.id] = Math.max(0, reboundLagMs[f.id]! - dtMs)
    rb.setLinvel({ x: lv.x * 0.78, y: lv.y, z: 0 }, true)
    if (reboundLagMs[f.id]! <= 0) {
      delete reboundLagMs[f.id]
      setFsm(f, f.grounded ? 'IDLE' : 'JUMP')
    }
    return
  }
  if ((shieldDropLagMs[f.id] ?? 0) > 0) {
    shieldDropLagMs[f.id] = Math.max(0, shieldDropLagMs[f.id]! - dtMs)
    rb.setLinvel({ x: lv.x * 0.78, y: lv.y, z: 0 }, true)
    if (shieldDropLagMs[f.id]! <= 0) {
      delete shieldDropLagMs[f.id]
    } else {
      return
    }
  }

  // 埋地／麻痺／睡眠異常控制鎖定 ＋ 連打／轉搖桿掙脫（Mashing）
  const activeCc = buryAndStunController.getStatusType(f.id)
  f.ccStatus = activeCc === 'NONE' ? null : activeCc
  if (activeCc !== 'NONE') {
    const wantG = heavy[f.id] ? HEAVY_GRAVITY : 1
    if (Math.abs(rb.gravityScale() - wantG) > 0.01) rb.setGravityScale(wantG, true)
    rb.setLinvel({ x: lv.x * 0.65, y: f.grounded ? 0 : Math.min(0, lv.y), z: 0 }, true)
    const quad = (Math.abs(inp.moveX) > 0.35 || Math.abs(inp.moveY) > 0.35)
      ? ((inp.moveX > 0.35 ? 1 : inp.moveX < -0.35 ? 2 : 0) + (inp.moveY > 0.35 ? 4 : inp.moveY < -0.35 ? 8 : 0))
      : 0
    const stickFlips = quad !== 0 && prevMashStickQuad[f.id] !== quad
    prevMashStickQuad[f.id] = quad
    const btnMash = inp.pressed.jump || inp.pressed.attack || inp.pressed.skill1 || inp.pressed.skill2 || inp.pressed.shield || inp.pressed.grab
    if (btnMash || stickFlips) {
      buryAndStunController.registerMashInput(f.id, 5.0)
      addFx({
        kind: 'burst',
        pos: [t.x, t.y + 0.1, 0],
        color: activeCc === 'BURY' ? '#d6d3d1' : activeCc === 'STUN_PARALYZE' ? '#fde047' : '#e9d5ff',
        ttl: 180,
        count: 4,
        speed: 3.5,
        size: 0.11,
      })
    }
    return
  }

  // 大招揮空硬直懲罰（Whiff Recovery）：禁止舉盾、閃避、攻擊或跳躍，保留對手明確反擊窗口
  if ((ultWhiffEndlagFrames[f.id] ?? 0) > 0) {
    const curV = rb.linvel()
    _whiffAdapter.whiffEndlagRemainingFrames = ultWhiffEndlagFrames[f.id]!
    const stillLocked = ultimateWhiffHandler.stepWhiffEndlag(_whiffAdapter, dt)
    ultWhiffEndlagFrames[f.id] = _whiffAdapter.whiffEndlagRemainingFrames
    rb.setLinvel({ x: curV.x * 0.82, y: curV.y, z: 0 }, true)
    if (stillLocked) {
      setFsm(f, 'ATTACK_RECOVERY')
      return
    }
    delete ultWhiffEndlagFrames[f.id]
    setFsm(f, f.grounded ? 'IDLE' : 'JUMP')
  }

  // 落地硬直（Landing Lag）：鎖定移動／防禦／出招直到落地緩衝結束（保留跳躍緩衝）
  if ((landingLagMs[f.id] ?? 0) > 0) {
    landingLagMs[f.id] = Math.max(0, landingLagMs[f.id]! - dtMs)
    rb.setLinvel({ x: lv.x * 0.78, y: lv.y, z: 0 }, true)
    if (landingLagMs[f.id]! <= 0) {
      delete landingLagMs[f.id]
      setFsm(f, f.grounded ? 'IDLE' : 'JUMP')
    }
    return
  }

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
      rb.setGravityScale(heavy[f.id] ? HEAVY_GRAVITY : 1, true)
      addFx({ kind: 'burst', pos: [pin.x, pin.y, 0], color: '#ffffff', ttl: 360, count: 14, speed: 6, size: 0.16 })
    }
    const isActivelyHeld =
      (heldBySkillFrame[f.id] ?? -999) >= simTickFrame - 1 ||
      commandGrabResolver.isVictimCommandGrabbed(f.id) ||
      !!(ultFreeze && runtime.gameMs < ultFreeze.until && ultFreeze.lockedPos?.[f.id])
    if (!isActivelyHeld) {
      const wantG = heavy[f.id] ? HEAVY_GRAVITY : 1
      if (Math.abs(rb.gravityScale() - wantG) > 0.01) rb.setGravityScale(wantG, true)
      if (!f.grounded && rb.isSleeping()) rb.wakeUp()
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
    if (f.hitstunMs <= 0) {
      tumbleActive[f.id] = false
      if (!f.grounded) airDisadvWatchUntil[f.id] = runtime.gameMs + 350
      rb.setGravityScale(1, true)
      setFsm(f, f.grounded ? 'IDLE' : 'JUMP')
    }
    return
  }
  if (f.fsm === 'DODGE') { updateDodge(f, dt); return }
  const tryExecuteGrab = () => {
    if ((grabReadyAt[f.id] ?? 0) > runtime.gameMs) return false
    if (runtime.gameMs <= (shieldEscWatchUntil[f.id] ?? 0)) {
      shieldEscWatchUntil[f.id] = 0
      getHabitTracker(f.id).shieldEscape.record('ATTACK_OOS')
    }
    grabReadyAt[f.id] = runtime.gameMs + GRAB_CD_MISS
    const grabCenter: Vec3 = [t.x + f.facing[0] * 1.15, t.y + 0.1, 0]
    addFx({ kind: 'ring', pos: grabCenter, color: PLAYER_COLORS[f.id], ttl: 180, radius: 0.95, plane: 'vertical' })
    const hitIds = queryBall(grabCenter, 1.35).filter((id) => id !== f.id && store().fighters[id]?.alive)
    if (hitIds.length === 0) return false
    const tgt = store().fighters[hitIds[0]]
    // 普通抓投一樣穿透當身反擊架勢
    if (counters[tgt.id]) {
      delete counters[tgt.id]
      counterAndWitchTime.endStance(tgt.id)
    }
    if (tgt.skill) endSkill(tgt)
    setFsm(tgt, 'HITSTUN')
    tgt.hitstunMs = 1200
    grabHold[f.id] = { target: tgt.id, ms: 1200, graceMs: 220 }
    grabReadyAt[f.id] = runtime.gameMs + GRAB_CD_HIT
    sfx('grab')
    addFx({ kind: 'ring', pos: [tgt.pos[0], tgt.pos[1] + 0.2, 0], color: '#fde047', ttl: 260, radius: 1.3 })
    return true
  }
  if (f.fsm === 'SHIELD') {
    if (!heavy[f.id] && rb.gravityScale() === 0) rb.setGravityScale(1, true)
    const stunned = (shieldStunUntil[f.id] ?? 0) > runtime.gameMs
    if (!stunned) {
      const upSmashTriggered = ((inp.pressed.attack && inp.held.skill1) || (inp.pressed.skill1 && inp.held.attack)) && inp.moveY >= 0.55
      const oosAction = oosAndGetupResolver.evaluateSpecialCancel({
        isShielding: true,
        shieldstunRemainingMs: 0,
        isHangingOnLedge: false,
        isProneOnFloor: false,
        jumpJustPressed: (inp.pressed.jump || (f.jumpBufferMs ?? 0) > 0) && f.jumpsLeft > 0,
        attackJustPressed: inp.pressed.attack,
        specialJustPressed: inp.pressed.skill1,
        grabJustPressed: inp.pressed.grab,
        stickY: inp.moveY,
        upSmashInputTriggered: upSmashTriggered,
      })
      if (oosAction === 'OOS_UP_SMASH') {
        setFsm(f, 'IDLE')
        if (tryStartSkill(f, 'smash', { ...inp, moveY: 1 })) return
      } else if (oosAction === 'OOS_UP_SPECIAL') {
        setFsm(f, 'IDLE')
        if (tryStartSkill(f, 'skill1', { ...inp, moveY: 1 })) return
      } else if (oosAction === 'OOS_JUMP_SQUAT') {
        if (runtime.gameMs <= (shieldEscWatchUntil[f.id] ?? 0)) {
          shieldEscWatchUntil[f.id] = 0
          getHabitTracker(f.id).shieldEscape.record('JUMP_OOS')
        }
        f.jumpsLeft--
        f.jumpBufferMs = 0
        f.coyoteMs = 0
        sfx('jump', 0)
        rb.setLinvel({ x: lv.x, y: JUMP_VEL, z: 0 }, true)
        setFsm(f, 'JUMP')
        return
      } else if (oosAction === 'OOS_SHIELD_GRAB') {
        if (tryExecuteGrab()) return
      }
    }
    if (f.grounded && !stunned) {
      if (Math.abs(inp.moveX) > 0.5) { startDodge(f, 'roll', Math.sign(inp.moveX), 0); return }
      if (inp.moveY < -0.5) { startDodge(f, 'spot', 0, 0); return }
    }
    f.shield -= 14 * dt
    rb.setLinvel({ x: lv.x * 0.7, y: lv.y, z: 0 }, true)
    if (!stunned && (!inp.held.shield || !f.grounded)) {
      if (f.grounded) shieldDropLagMs[f.id] = 110
      setFsm(f, f.grounded ? 'IDLE' : 'JUMP')
    } else if (f.shield <= 0) {
      f.shield = 0; f.hitstunMs = 1500
      rb.setGravityScale(heavy[f.id] ? HEAVY_GRAVITY : 1, true)
      setFsm(f, 'HITSTUN'); sfx('shieldBreak')
      triggerZoom('shieldBreak', f)
    }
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
      rb.setGravityScale(1, true)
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
  {
    const h = s1Hold[f.id]
    if (
      h && !h.used && h.ms >= S1_HOLD_MS &&
      f.skill && f.skill.slot === 'skill1' && !f.skill.def.requiresUlt && !f.skill.def.charge &&
      canUseHoldSkill2(f)
    ) {
      h.used = true
      endSkill(f)
      if (tryStartSkill(f, 'skill2', inp)) return
    }
  }
  if (isAttackState(f.fsm)) { updateSkill(f, dt, inp); return }

  // ---- 自由狀態 IDLE / RUN / JUMP
  if (!heavy[f.id] && rb.gravityScale() === 0) rb.setGravityScale(1, true)
  f.shield = Math.min(SHIELD_MAX, f.shield + 10 * dt)
  const sfBuf = superFreezeBuf[f.id]
  if (sfBuf) {
    sfBuf.dodgeMs = Math.max(0, sfBuf.dodgeMs - dtMs)
    sfBuf.jumpMs = Math.max(0, sfBuf.jumpMs - dtMs)
    if (sfBuf.dodgeMs > 0) {
      const mx = Math.abs(inp.moveX) > 0.3 ? inp.moveX : sfBuf.moveX
      const my = Math.abs(inp.moveY) > 0.3 ? inp.moveY : sfBuf.moveY
      sfBuf.dodgeMs = 0
      if (f.grounded) {
        if (Math.abs(mx) > 0.5) { startDodge(f, 'roll', Math.sign(mx), 0); return }
        startDodge(f, 'spot', 0, 0); return
      } else if (!f.airDodgeUsed && getLedgeMeta(f.id).trumpLockMs <= 0) {
        const m = Math.hypot(mx, Math.abs(my) > 0.5 ? my : 0)
        startDodge(f, 'air', m > 0.4 ? mx / Math.max(1, m) : 0, m > 0.4 ? (Math.abs(my) > 0.5 ? Math.sign(my) : 0) : 0)
        return
      }
    }
    if (sfBuf.jumpMs > 0) {
      f.jumpBufferMs = Math.max(f.jumpBufferMs ?? 0, sfBuf.jumpMs)
      sfBuf.jumpMs = 0
    }
  }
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
  if (!f.grounded && inp.pressed.shield && !f.airDodgeUsed && getLedgeMeta(f.id).trumpLockMs <= 0) { // 空中閃避（落地前只能一次；搶崖硬直期間禁止）
    const m = Math.hypot(inp.moveX, inp.moveY > 0.5 ? inp.moveY : inp.moveY < -0.5 ? inp.moveY : 0)
    startDodge(f, 'air', m > 0.4 ? inp.moveX / Math.max(1, m) : 0, m > 0.4 ? (Math.abs(inp.moveY) > 0.5 ? Math.sign(inp.moveY) : 0) : 0)
    return
  }
  // 抓取與投擲（Grab 鍵，或防禦中按普攻：先抓住對手定身，過 220ms 寬限後推方向鍵投擲或按普攻膝擊！）
  if ((inp.pressed.grab || (inp.held.shield && inp.pressed.attack)) && tryExecuteGrab()) {
    return
  }
  // 持有大招資格時，按「特招」且不推方向（Neutral B）直接開大招（同大亂鬥 Final Smash）
  const neutralDir = Math.abs(inp.moveX) < 0.35 && Math.abs(inp.moveY) < 0.35
  if (inp.pressed.skill1 && f.ultReady && neutralDir && tryStartSkill(f, 'ult', inp)) return
  // 普攻 + 特招 同按 = 蓄力重擊
  if (((inp.pressed.attack && inp.held.skill1) || (inp.pressed.skill1 && inp.held.attack)) && tryStartSkill(f, 'smash', inp)) return
  // 小跳空中技巨集（3 幀視窗內按 跳躍 + 普攻）：立即以 72% 高度小跳並依搖桿方向自動揮出對應空攻
  const speedMult = CHARACTERS[f.character]?.speedMult ?? 1
  const jumpMult = 0.9 + 0.1 * speedMult
  const coyotePre = !f.grounded && (f.coyoteMs ?? 0) > 0
  const shMacro = getShortHopMacro(f.id)
  const facingSignMacro: 1 | -1 = f.facing[0] >= 0 ? 1 : -1
  const macroTriggered = shMacro.onInputUpdate(
    simTickFrame,
    f.grounded || coyotePre,
    !!(inp.pressed.jump || (f.jumpBufferMs ?? 0) > 0),
    !!inp.pressed.attack,
    inp.moveX,
    inp.moveY,
    facingSignMacro,
  )
  if (macroTriggered || ((f.grounded || coyotePre) && (inp.pressed.jump || (f.jumpBufferMs ?? 0) > 0) && inp.pressed.attack)) {
    rb.setLinvel({ x: lv.x, y: JUMP_VEL * 0.72 * jumpMult, z: 0 }, true)
    f.grounded = false
    f.jumpsLeft = 1 + extraJumps
    f.jumpBufferMs = 0
    f.coyoteMs = 0
    sfx('jump', 0)
    addFx({ kind: 'ring', pos: [t.x, t.y - 0.45, 0], color: '#ffffff', ttl: 220, radius: 0.75 })
    const macroDir: AerialDirection | null = macroTriggered ? shMacro.consumeMacroAerialOnLiftoff() : null
    if (macroDir) {
      _macroInp.moveX = macroDir === 'FORWARD' ? facingSignMacro : macroDir === 'BACK' ? -facingSignMacro : 0
      _macroInp.moveY = macroDir === 'UP' ? 1 : macroDir === 'DOWN' ? -1 : 0
      if (tryStartSkill(f, 'attack', _macroInp)) return
    } else if (tryStartSkill(f, 'attack', inp)) return
  }
  for (const slot of SLOTS) if (inp.pressed[slot] && tryStartSkill(f, slot, inp)) return
  {
    const h = s1Hold[f.id]
    if (h && !h.used && h.ms >= S1_HOLD_MS && !f.skill && canUseHoldSkill2(f)) {
      h.used = true
      if (tryStartSkill(f, 'skill2', inp)) return
    }
  }

  // 站在層板上向下推（約 0.1 秒）→ 穿下去（實心方塊與斜坡不可下穿）
  f.downMs = inp.moveY < -0.7 ? f.downMs + dtMs : 0
  const onSolidBlock = getStage().solids?.some((so) => Math.abs(f.pos[0] - so.x) <= so.w / 2 + 0.35 && Math.abs(f.pos[1] - HALF - (so.y + so.h)) < 0.35)
  if (f.grounded && f.pos[1] > 0.8 && f.downMs > 90 && !onSolidBlock && !slopeAt(getStage().slopes, f.pos[0], 0.3)) { f.dropMs = DROP_THROUGH_MS; f.grounded = false; f.downMs = 0; f.coyoteMs = 0 }

  let vy = lv.y
  const wantJump = inp.pressed.jump || (f.jumpBufferMs ?? 0) > 0
  const coyote = !f.grounded && (f.coyoteMs ?? 0) > 0
  if (wantJump && (f.jumpsLeft > 0 || coyote) && (f.grounded || coyote || getLedgeMeta(f.id).trumpLockMs <= 0)) {
    const groundJump = f.grounded || coyote
    if (!groundJump) {
      footstoolSystem.onAirJumpConsumed(f.id)
      if (runtime.gameMs <= (airDisadvWatchUntil[f.id] ?? 0)) {
        airDisadvWatchUntil[f.id] = 0
        getHabitTracker(f.id).airDisadvantage.record('DOUBLE_JUMP')
      }
    }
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
    queueHit(att, tgt, p.source, p.pos, 'proj')
  }
  hitBallIfOverlap(att, p.source, p.pos, p.explodeRadius)
  hitSummonsIfOverlap(att, p.source, p.pos, p.explodeRadius)
  hitWheelsIfOverlap(att, p.source, p.pos, p.explodeRadius)
  addFx({ kind: 'ring', pos: [...p.pos], color: p.color, ttl: 380, radius: p.explodeRadius })
  addFx({ kind: 'burst', pos: [...p.pos], color: p.color, ttl: 500, count: 26, speed: 8, size: 0.22 })
  if (p.source.def.id === 'zhongli.ult') {
    sfx('clank', 0.95, p.pos[0])
    addFx({ kind: 'pillar', pos: [p.pos[0], p.pos[1] - 0.3, 0], color: '#f59e0b', ttl: 760, radius: 3.8 })
    addFx({ kind: 'ring', pos: [p.pos[0], p.pos[1], 0], color: '#fde047', ttl: 660, radius: 6.2 })
    addFx({ kind: 'ring', pos: [p.pos[0], p.pos[1] + 0.2, 0], color: '#f97316', ttl: 540, radius: 4.5, plane: 'vertical' })
    addFx({ kind: 'ring', pos: [p.pos[0], p.pos[1] + 0.2, 0], color: '#ffffff', ttl: 360, radius: 2.6, plane: 'vertical' })
    addFx({ kind: 'burst', pos: [p.pos[0], p.pos[1] + 0.4, 0], color: '#fde047', ttl: 680, count: 34, speed: 13, size: 0.26 })
    addFx({ kind: 'burst', pos: [p.pos[0], p.pos[1] + 0.4, 0], color: '#f97316', ttl: 620, count: 28, speed: 9.5, size: 0.24 })
    addFx({ kind: 'burst', pos: [p.pos[0], p.pos[1] + 0.4, 0], color: '#451a03', ttl: 580, count: 18, speed: 11, size: 0.22 })
    runtime.shake = Math.max(runtime.shake, 1.25)
    if (ultFreeze && ultFreeze.caster === p.owner) releaseUltFreeze()
  }
  if (p.landZone) {
    const surf = peelSurfaceY(p.pos[0], p.pos[1]) // 落到下方最近地面／層板表面；香蕉皮在場外沒有表面時不留
    const zy = p.landZone.peel ? surf : (surf ?? p.pos[1])
    if (zy !== null) { addZone(p.owner, [p.pos[0], zy, 0], p.landZone); sfx('zone') }
  }
  runtime.shake = Math.max(runtime.shake, 0.25)
}

/** (x, y) 正下方最近的可站表面高度（含主地面、層板、斜坡、實心方塊）；允許表面略高於 y（0.6）。找不到回傳 null */
function peelSurfaceY(x: number, y: number): number | null {
  const st = getStage()
  let best: number | null = null
  const take = (sy: number) => { if (sy <= y + 0.6 && (best === null || sy > best)) best = sy }
  if (hasGround(st, x)) take(0)
  for (const pl of st.platforms) {
    const pos = getPlatformPos(pl, runtime.stageTime)
    if (Math.abs(x - pos.x) <= pl.w / 2) take(platformSurfaceY(pl, pos, x))
  }
  for (const so of st.solids ?? []) {
    if (Math.abs(x - so.x) <= so.w / 2) take(so.y + so.h)
  }
  const sg = slopeAt(st.slopes, x)
  if (sg) take(sg.y)
  return best
}

function updateProjectiles(rawDt: number) {
  const nowClk = performance.now()
  for (const p of [...runtime.projectiles]) {
    const pScale = ultTimelineClock.getFighterTimeScale(p.owner, nowClk, false)
    if (pScale <= 0) continue
    stepSingleProjectile(p, rawDt * pScale)
  }
}

function stepSingleProjectile(p: import('./types').Projectile, dt: number) {
  const dtMs = dt * 1000
  {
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
    if (p.source.def.id === 'desscaras.side' && !magicSpendLen(p.owner, 'desscaras.side', Math.hypot(dx, dy))) p.ttlMs = 0 // 綱龍伸越長扣越多血，血用完龍就消失
    const outOfRange = !p.timedBomb && p.traveled >= (p.maxRange ?? 11) && !(Math.abs(p.vel[0]) < 0.5 && p.vel[1] < 0)
    p.trailMs -= dtMs
    if (p.timedBomb) {
      // 定時炸彈引信倒數閃爍：剩餘時間越短，警示脈衝與火花跳動越急促
      const tickInterval = p.ttlMs < 600 ? 110 : p.ttlMs < 1250 ? 210 : 340
      if (p.trailMs <= 0) {
        p.trailMs = tickInterval
        const warnCol = p.ttlMs < 650 ? '#ef4444' : '#fde047'
        addFx({ kind: 'ring', pos: [...p.pos], color: warnCol, ttl: 180, radius: p.radius * (p.ttlMs < 650 ? 2.6 : 1.9) })
        addFx({ kind: 'burst', pos: [p.pos[0], p.pos[1] + p.radius * 0.85, 0], color: '#fde047', ttl: 160, count: 4, speed: 3.5, size: 0.09 })
      }
    } else if (p.trailMs <= 0 && p.radius >= 0.4) {
      p.trailMs = IS_MOBILE_PERF ? 135 : 50
      addFx({ kind: 'afterimage', pos: [...p.pos], color: p.color, ttl: 260, shape: 'sphere', size: p.radius * 1.6 })
    }
    let consumed = false
    let exploded = false
    if (hitBallIfOverlap(store().fighters[p.owner], p.source, p.pos, p.radius) && !p.pierce && !p.timedBomb) consumed = true
    if (!consumed && hitSummonsIfOverlap(store().fighters[p.owner], p.source, p.pos, p.radius) && !p.pierce && !p.timedBomb) consumed = true
    hitWheelsIfOverlap(store().fighters[p.owner], p.source, p.pos, p.radius)
    for (const id of consumed ? [] : queryBall(p.pos, p.radius)) {
      if (isAlly(p.owner, id) || p.source.hitSet.has(id)) continue
      const tgt = store().fighters[id]
      const att = store().fighters[p.owner]
      if (tgt.alive && ((tgt.reflectMs ?? 0) > 0 || (tgt.absorbMs ?? 0) > 0)) {
        const projDmg = p.source.def.damage * p.source.dmgMult * (CHARACTERS[att?.character ?? 'tetro']?.damageMult ?? 1)
        const mode = (tgt.reflectMs ?? 0) > 0 ? 'REFLECT' : 'ABSORB'
        const out = reflectorAndAbsorber.resolveHit(tgt.id, mode, {
          ownerId: p.owner,
          damage: projDmg,
          isEnergyProjectile: p.isEnergyProjectile ?? (p.gravity === 0 && !p.timedBomb && p.explodeRadius === 0),
          canBeReflected: p.canBeReflected ?? !p.source.def.requiresUlt,
          velX: p.vel[0],
          velY: p.vel[1],
        })
        if (out.action === 'SHATTER') {
          tgt.reflectMs = 0
          sfx('shieldBreak')
          addFx({ kind: 'ring', pos: [...tgt.pos], color: '#ef4444', ttl: 340, radius: 2.0, plane: 'vertical' })
          addFx({ kind: 'text', pos: [tgt.pos[0], tgt.pos[1] + 1.5, 0], color: '#fca5a5', ttl: 750, text: '反射碎裂' })
        } else if (out.action === 'REFLECT') {
          p.owner = out.newOwnerId
          p.vel[0] = out.newVelX
          p.vel[1] = out.newVelY
          p.source.hitSet.clear()
          p.source.dmgMult *= out.newDamageMult
          p.color = '#38bdf8'
          sfx('perfect')
          addFx({ kind: 'ring', pos: [...tgt.pos], color: '#38bdf8', ttl: 260, radius: 1.7, plane: 'vertical' })
          break
        } else if (out.action === 'ABSORB') {
          const minFloor = store().suddenDeath || store().timeoutSD ? 300 : 0
          tgt.damage = Math.max(minFloor, tgt.damage - out.healAmount)
          sfx('perfect')
          addFx({ kind: 'ring', pos: [...tgt.pos], color: '#4ade80', ttl: 320, radius: 1.85, plane: 'vertical' })
          addFx({ kind: 'burst', pos: [...p.pos], color: '#86efac', ttl: 280, count: 12, speed: 5, size: 0.14 })
          consumed = true
          break
        }
      }
      if (!tgt.alive || tgt.invulnMs > 0) continue
      if (p.timedBomb) {
        // 定時炸彈碰到敵人：若引信已進入最後紅閃（< 420ms）則直接引爆；否則彈開並加速引信倒數！
        if (p.ttlMs <= 420) {
          exploded = true
          consumed = true
        } else {
          p.vel[0] *= -0.42
          p.vel[1] = Math.max(p.vel[1], 3.2)
          p.ttlMs = Math.min(p.ttlMs, 420)
          sfx('hit', 0.35)
        }
        break
      }
      if (p.explodeRadius > 0) { exploded = true; consumed = true; break }
      queueHit(att, tgt, p.source, p.pos, 'proj')
      if (!p.pierce) { consumed = true; break }
    }
    // 碰撞場地主體、浮空層板與立體建築牆面（solids）
    const stage = getStage()
    if (p.timedBomb && !consumed) {
      // 定時炸彈地形物理：在主地面、浮空層板、實心方塊與斜坡上彈跳（上下皆阻擋，不可穿越層板），減速停駐至引信歸零
      let surfY: number | null = null
      const takeSurf = (sy: number) => {
        if (prevY - p.radius >= sy - 0.22 && p.pos[1] - p.radius <= sy + 0.06 && (surfY === null || sy > surfY)) surfY = sy
      }
      if (Math.abs(p.pos[0]) <= stage.half.x && hasGround(stage, p.pos[0])) takeSurf(0)
      const sl = slopeAt(stage.slopes, p.pos[0])
      if (sl) takeSurf(sl.y)
      for (const pl of stage.platforms) {
        const pos = getPlatformPos(pl, runtime.stageTime)
        if (Math.abs(p.pos[0] - pos.x) <= pl.w / 2 + p.radius * 0.25) {
          const topY = platformSurfaceY(pl, pos, p.pos[0])
          const botY = topY - PLATFORM_THICKNESS
          takeSurf(topY)
          if (p.vel[1] > 0 && prevY + p.radius <= botY + 0.2 && p.pos[1] + p.radius >= botY - 0.04) {
            p.pos[1] = botY - p.radius
            p.vel[1] = -Math.abs(p.vel[1]) * 0.45
          }
        }
      }
      for (const so of stage.solids ?? []) {
        const topY = so.y + so.h
        if (Math.abs(p.pos[0] - so.x) <= so.w / 2 + p.radius * 0.3) {
          takeSurf(topY)
          if (p.vel[1] > 0 && prevY + p.radius <= so.y + 0.2 && p.pos[1] + p.radius >= so.y - 0.04) {
            p.pos[1] = so.y - p.radius
            p.vel[1] = -Math.abs(p.vel[1]) * 0.45
          }
        }
        // 撞到實心方塊側牆時水平反彈
        if (p.pos[1] < topY - 0.1 && p.pos[1] > so.y && Math.abs(p.pos[0] - so.x) <= so.w / 2 + p.radius) {
          p.pos[0] = so.x + (p.pos[0] >= so.x ? 1 : -1) * (so.w / 2 + p.radius)
          p.vel[0] *= -0.55
        }
      }
      if (surfY !== null && p.vel[1] <= 0) {
        p.pos[1] = surfY + p.radius
        p.vel[1] = Math.abs(p.vel[1]) > 2.6 ? Math.abs(p.vel[1]) * 0.46 : 0
        p.vel[0] *= 0.72
        if (Math.abs(p.vel[0]) < 0.25) p.vel[0] = 0
      }
    } else if (!consumed && !p.source.def.requiresUlt) {
      let hitWall = false
      if (damageSteveBlocksAt(p.pos, p.radius + 0.15, Math.max(3, p.source.def.damage * p.source.dmgMult), p.owner)) {
        if (!p.pierce) hitWall = true
      }
      const pedBottom = stage.id === 'kaoruko' ? -16.5 : -3.6
      const steps = Math.max(3, Math.ceil(Math.hypot(dx, dy) / 0.2))
      const effR = p.gravity !== 0 ? p.radius * 0.55 : 0.04
      for (let step = 1; step <= steps && !hitWall; step++) {
        const t0 = (step - 1) / steps
        const t = step / steps
        const sx0 = prevX + dx * t0
        const sy0 = prevY + dy * t0
        const cx = prevX + dx * t
        const cy = prevY + dy * t
        const sl = slopeAt(stage.slopes, cx)
        if (sl && cy <= sl.y + p.radius * 0.3) {
          p.pos = [cx, cy, 0]
          hitWall = true
        } else if (stage.solids?.some((s) => Math.abs(cx - s.x) <= s.w / 2 + p.radius * 0.55 && Math.abs(cy - (s.y + s.h / 2)) <= s.h / 2 + p.radius * 0.55)) {
          p.pos = [cx, cy, 0]
          hitWall = true
        } else {
          for (const pl of stage.platforms) {
            const ppos = getPlatformPos(pl, runtime.stageTime)
            if (Math.abs(cx - ppos.x) > pl.w / 2 + p.radius * 0.25) continue
            const topY = platformSurfaceY(pl, ppos, cx)
            const botY = topY - PLATFORM_THICKNESS
            if (cy < sy0 && sy0 - effR >= topY - 0.14 && cy - effR <= topY + 0.04) {
              p.pos = [cx, topY + 0.02, 0]
              hitWall = true
              break
            }
            if (cy > sy0 && sy0 + effR <= botY + 0.14 && cy + effR >= botY - 0.04) {
              p.pos = [cx, botY - 0.02, 0]
              hitWall = true
              break
            }
            if (cy >= botY - 0.02 && cy <= topY + 0.02) {
              p.pos = [cx, cy, 0]
              hitWall = true
              break
            }
          }
          if (!hitWall && Math.abs(cx) <= stage.half.x + p.radius * 0.35 && hasGround(stage, cx) && cy <= 0.05 && cy >= pedBottom) {
            p.pos = [cx, cy, 0]
            hitWall = true
          }
        }
      }
      if (hitWall) {
        consumed = true
        if (p.explodeRadius > 0) exploded = true
      }
    }
    if (!consumed && p.source.def.id === 'zhongli.ult' && p.vel[1] < 0) {
      const sl = slopeAt(stage.slopes, p.pos[0])
      let surfY: number | null = sl ? sl.y : (Math.abs(p.pos[0]) <= stage.half.x + 1.5 && hasGround(stage, p.pos[0])) ? 0 : null
      for (const so of stage.solids ?? []) {
        if (Math.abs(p.pos[0] - so.x) <= so.w / 2 + p.radius * 0.4 && p.pos[1] >= so.y && (surfY === null || so.y + so.h > surfY)) {
          surfY = so.y + so.h
        }
      }
      if (surfY !== null && p.pos[1] <= surfY + p.radius * 0.55) {
        p.pos = [p.pos[0], surfY + 0.25, 0]
        consumed = true
        exploded = true
      }
    }
    if (!consumed && !p.timedBomb && p.gravity !== 0 && p.vel[1] < 0 && p.pos[1] <= p.radius && Math.abs(p.pos[0]) <= stage.half.x && hasGround(stage, p.pos[0])) { consumed = true; exploded = true }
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
      // 領域只影響「領域平面上方 0 ~ 2.6 格」範圍；位於領域下方（例如層板底下）絕對不會受傷！
      const dy = f.pos[1] - z.pos[1]
      if (Math.abs(f.pos[0] - z.pos[0]) >= z.radius || dy < -0.15 || dy > 2.6) continue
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

function koSummonOffstage(s: import('./types').Summon, blast: { x: number; minY: number; maxY: number }) {
  // 掉出場外時生成與角色擊墜相同的光柱特效，並直接將該同學血量歸 0！
  const bx = clamp(s.pos[0], -blast.x, blast.x)
  const by = clamp(s.pos[1], blast.minY, blast.maxY)
  const nx = Math.abs(s.pos[0]) > blast.x ? -Math.sign(s.pos[0]) : 0
  const ny = s.pos[1] < blast.minY ? 1 : s.pos[1] > blast.maxY ? -1 : 0
  const tilt = Math.atan2(ny || 1, nx)
  addFx({ kind: 'pillar', pos: [bx, by, 0], color: s.color, ttl: 620, radius: 1.75, tilt })
  addFx({ kind: 'ring', pos: [bx, by, 0], color: '#ffffff', ttl: 420, radius: 2.5, plane: 'vertical' })
  addFx({ kind: 'burst', pos: [bx, by, 0], color: s.color, ttl: 380, count: 20, speed: 8, size: 0.2 })
  sfx('ko', 0.7, bx)
  magicZeroSummon(s.owner, s.label)
  if (s.label === 'Dog') {
    const ownerF = store().fighters[s.owner]
    if (ownerF) markTedDogKo(s.owner, ownerF.stocks, runtime.stageTime)
  }
  removeSummon(s.id)
}

function updateSummons(rawDt: number) {
  const fs = store().fighters
  const nowClk = performance.now()
  for (const s of [...runtime.summons]) {
    const sScale = ultTimelineClock.getFighterTimeScale(s.owner, nowClk, false)
    if (sScale <= 0) continue
    const dt = rawDt * sScale
    const dtMs = dt * 1000
    const owner = fs[s.owner]
    if (s.durationMs < 1e6) s.ttlMs -= dtMs
    s.flashMs = Math.max(0, s.flashMs - dtMs)
    if (!owner?.alive || (s.durationMs < 1e6 && s.ttlMs <= 0)) {
      addFx({ kind: 'burst', pos: [...s.pos], color: s.color, ttl: 260, count: 10, speed: 4.5, size: 0.14 })
      removeSummon(s.id)
      continue
    }

    if (s.hitstunMs > 0) {
      s.hitstunMs = Math.max(0, s.hitstunMs - dtMs)
      s.vel[1] -= 15 * dt
      s.vel[0] *= Math.max(0, 1 - 0.55 * dt)
      s.pos[0] += s.vel[0] * dt
      s.pos[1] += s.vel[1] * dt
      const blast = getStage().blast ?? BLAST
      if (Math.abs(s.pos[0]) > blast.x || s.pos[1] < blast.minY || s.pos[1] > blast.maxY) {
        koSummonOffstage(s, blast)
      }
      continue
    }

    const target = nearestEnemyOf(s.owner)
    const stage = getStage()

    // Ted Lutz 搭檔警犬 Dog：受重力影響、地面追咬，具備 3 次空中二段跳（回場或追高處目標，落地重置）且與主人共用 % 損傷數值！
    if (s.label === 'Dog') {
      s.selfDamage = owner.damage // 時刻與 Ted Lutz 同步共用 %
      s.airJumps ??= 3
      s.jumpCdMs = Math.max(0, (s.jumpCdMs ?? 0) - dtMs)
      const prevY = s.pos[1]
      const footOff = 0.42
      s.vel[1] -= 30 * dt
      const onPlat = stage.platforms.some((pl) => {
        const pp = getPlatformPos(pl, runtime.stageTime)
        const sy = platformSurfaceY(pl, pp, s.pos[0])
        return Math.abs(s.pos[0] - pp.x) <= pl.w / 2 && Math.abs(s.pos[1] - footOff - sy) < 0.45
      })
      const offStage = Math.abs(s.pos[0]) > stage.half.x - 0.3 || (!stage.walkOff && !hasGround(stage, s.pos[0]) && !onPlat)
      const goalX = offStage ? clamp(s.pos[0], -stage.half.x + 1.8, stage.half.x - 1.8) : target ? target.pos[0] : owner.pos[0] - owner.facing[0] * 1.1
      const dxGoal = goalX - s.pos[0]
      let wantVx = Math.abs(dxGoal) > 0.35 ? Math.sign(dxGoal) * Math.min(s.speed, Math.abs(dxGoal) * 8) : 0
      const targetFace = target && Math.abs(target.pos[0] - s.pos[0]) > 0.45 ? Math.sign(target.pos[0] - s.pos[0]) : 0
      if (Math.abs(wantVx) > 0.45) s.dir = Math.sign(wantVx)
      else if (targetFace) s.dir = targetFace
      else s.dir = s.dir ?? owner.facing[0] ?? 1
      const aheadX = s.pos[0] + Math.sign(wantVx || 1) * 0.95
      const atOuterEdge = s.grounded && Math.abs(aheadX) > stage.half.x - 0.7
      const atGap = !stage.walkOff && s.pos[1] < 1.0 && Math.abs(aheadX) < stage.half.x && !hasGround(stage, aheadX)
      if (atOuterEdge && Math.sign(wantVx) === Math.sign(s.pos[0])) {
        wantVx = 0
      } else if (atGap && s.grounded && s.jumpCdMs <= 0) {
        if (target && Math.sign(target.pos[0] - s.pos[0]) === Math.sign(wantVx)) {
          s.vel[1] = 13.0
          s.grounded = false
          s.jumpCdMs = 550
        } else {
          wantVx = 0
        }
      }
      if (s.grounded && s.jumpCdMs <= 0 && !!target?.grounded && target.pos[1] - s.pos[1] > 1.85 && Math.abs(target.pos[0] - s.pos[0]) < 3.6) {
        s.vel[1] = 13.2
        s.grounded = false
        s.jumpCdMs = 550
      }
      if (!s.grounded && s.airJumps > 0 && s.jumpCdMs <= 0 && s.vel[1] < -2.2) {
        const needRecover = offStage && s.pos[1] < 0.8
        const needClimb = !offStage && !!target?.grounded && target.pos[1] - s.pos[1] > 1.9 && Math.abs(target.pos[0] - s.pos[0]) < 3.5
        if (needRecover || needClimb) {
          s.airJumps--
          s.jumpCdMs = 450
          s.vel[1] = 12.6
          s.vel[0] = wantVx
          addFx({ kind: 'ring', pos: [s.pos[0], s.pos[1] - 0.32, 0], color: '#ffffff', ttl: 240, radius: 0.75 })
          sfx('jump', 1, s.pos[0])
        }
      }
      if (s.grounded) {
        s.vel[0] = wantVx
      } else {
        // 在空中（例如被打飛到場外後）只能小幅調整空中慣性，或仰賴 3 次二段跳回場
        const airAccel = Math.abs(s.pos[0]) > stage.half.x + 1.5 ? 6 : 16
        s.vel[0] += clamp(wantVx - s.vel[0], -airAccel * dt, airAccel * dt)
      }
      s.pos[0] += s.vel[0] * dt
      s.pos[1] += s.vel[1] * dt

      let surfY: number | null = null
      const takeSurf = (sy: number) => {
        if (prevY - footOff >= sy - 0.55 && s.pos[1] - footOff <= sy + 0.08 && (surfY === null || sy > surfY)) surfY = sy
      }
      if (Math.abs(s.pos[0]) <= stage.half.x && hasGround(stage, s.pos[0])) takeSurf(0)
      const sl = slopeAt(stage.slopes, s.pos[0])
      if (sl) takeSurf(sl.y)
      const dropThrough = target && s.pos[1] - target.pos[1] > 1.6
      if (!dropThrough) {
        for (const pl of stage.platforms) {
          const pPos = getPlatformPos(pl, runtime.stageTime)
          if (Math.abs(s.pos[0] - pPos.x) <= pl.w / 2) takeSurf(platformSurfaceY(pl, pPos, s.pos[0]))
        }
      }
      for (const so of stage.solids ?? []) {
        const topY = so.y + so.h
        if (Math.abs(s.pos[0] - so.x) <= so.w / 2 + s.radius * 0.25) takeSurf(topY)
        if (s.pos[1] - footOff < topY - 0.12 && s.pos[1] + s.radius > so.y && Math.abs(s.pos[0] - so.x) <= so.w / 2 + s.radius * 0.85) {
          s.pos[0] = so.x + (s.pos[0] >= so.x ? 1 : -1) * (so.w / 2 + s.radius * 0.85)
          if (s.grounded) { s.vel[1] = 12.6; s.grounded = false }
        }
      }
      if (surfY !== null && s.vel[1] <= 0) {
        s.pos[1] = surfY + footOff
        s.vel[1] = 0
        s.grounded = true
        s.airJumps = 3
      } else {
        s.grounded = false
      }
      // 撲咬近身敵人
      s.fireCdMs = Math.max(0, s.fireCdMs - dtMs)
      if (target && s.fireCdMs <= 0 && Math.hypot(target.pos[0] - s.pos[0], target.pos[1] - s.pos[1]) <= s.radius + 0.95) {
        s.dir = Math.sign(target.pos[0] - s.pos[0]) || s.dir || 1
        s.fireCdMs = 680
        s.source.hitSet.clear()
        const biteDef: SkillDef = {
          ...s.source.def,
          name: 'Dog 撲咬',
          damage: s.damage,
          knockback: { dir: [0, 0.45, 0.9], base: s.kbBase, scaling: s.kbScaling, hitstunMs: 220 },
        }
        queueHit(owner, target, { ...s.source, def: biteDef }, s.pos)
        addFx({ kind: 'burst', pos: [...target.pos], color: '#dc2626', ttl: 260, count: 10, speed: 5.5, size: 0.14 })
      }
      const blast = stage.blast ?? BLAST
      if (Math.abs(s.pos[0]) > blast.x || s.pos[1] < blast.minY || s.pos[1] > blast.maxY) {
        koSummonOffstage(s, blast)
      }
      continue
    }

    // 凜太郎與薰子的同學召喚物（classmate）：不會飛！必須站在地面／層板上奔跑與跳躍，具備 2 次空中二段跳，且每位同學擁有各自專屬的攻擊方式！
    if (s.kind === 'classmate') {
      const prevY = s.pos[1]
      const footOff = s.radius * 0.98
      s.airJumps ??= 2
      s.vel[1] -= 28 * dt // 同學受重力影響，在地面與層板之間走跳

      const style = s.style ?? 'shohei'
      // 遠距／中距型同學（夏澤朔、柚原圓、澤渡亞由美、源千紗）保持適當距離；近戰型（宇佐美翔平、依田絢斗、保科昴、淺倉鈴香）貼身追擊
      const idealDist = style === 'saku' ? 5.2 : style === 'madoka' ? 4.6 : style === 'chisa' ? 4.2 : style === 'ayu' ? 3.8 : 0.9
      const offStage = Math.abs(s.pos[0]) > stage.half.x - 0.3 || (!stage.walkOff && !hasGround(stage, s.pos[0]))
      const goalX = offStage
        ? clamp(s.pos[0], -stage.half.x + 1.8, stage.half.x - 1.8)
        : target
          ? (Math.abs(target.pos[0] - s.pos[0]) > idealDist + 0.6
            ? target.pos[0] - Math.sign(target.pos[0] - s.pos[0]) * idealDist
            : Math.abs(target.pos[0] - s.pos[0]) < idealDist - 1.2
              ? s.pos[0] - Math.sign(target.pos[0] - s.pos[0]) * 2.0
              : s.pos[0])
          : owner.pos[0] - owner.facing[0] * 1.4
      const dxGoal = goalX - s.pos[0]
      let wantVx = Math.abs(dxGoal) > 0.35 ? Math.sign(dxGoal) * Math.min(s.speed, Math.abs(dxGoal) * 7) : 0
      const targetFace = target && Math.abs(target.pos[0] - s.pos[0]) > 0.45 ? Math.sign(target.pos[0] - s.pos[0]) : 0
      if (Math.abs(wantVx) > 0.45) s.dir = Math.sign(wantVx)
      else if (targetFace) s.dir = targetFace
      else s.dir = s.dir ?? owner.facing[0] ?? 1

      // 防止自己走下深淵峽谷或舞台邊緣：遇到峽谷缺口時若目標在對面則起跳飛越，否則停在崖邊
      const aheadX = s.pos[0] + Math.sign(wantVx || 1) * 1.1
      const atOuterEdge = s.grounded && Math.abs(aheadX) > stage.half.x - 0.8
      const atGap = !stage.walkOff && Math.abs(aheadX) < stage.half.x && !hasGround(stage, aheadX)
      if (atOuterEdge && Math.sign(wantVx) === Math.sign(s.pos[0])) {
        wantVx = 0
      } else if (atGap && s.grounded) {
        if (target && Math.sign(target.pos[0] - s.pos[0]) === Math.sign(wantVx)) {
          s.vel[1] = 12.8 // 跳過多島峽谷追擊
          s.grounded = false
        } else {
          wantVx = 0
        }
      }

      // 若目標站在上層平台且水平接近，從地面起跳跳上層板
      if (s.grounded && target && target.pos[1] - s.pos[1] > 1.35 && Math.abs(target.pos[0] - s.pos[0]) < 3.6) {
        s.vel[1] = 13.2
        s.grounded = false
      }

      // 空中二段跳（最多 2 次）：場外下墜回場、跳過缺口、或追擊高層板目標時發動
      if (!s.grounded && s.airJumps > 0 && s.vel[1] < 1.0) {
        const needRecover = offStage && (s.pos[1] < 1.2 || s.vel[1] < -3.2)
        const needClimb = !offStage && !!target && target.pos[1] - s.pos[1] > 1.6 && Math.abs(target.pos[0] - s.pos[0]) < 4.5
        if (needRecover || needClimb) {
          s.airJumps--
          s.vel[1] = 12.4
          s.vel[0] = wantVx
          addFx({ kind: 'ring', pos: [s.pos[0], s.pos[1] - footOff * 0.8, 0], color: s.color, ttl: 240, radius: 0.78 })
          sfx('jump', 1, s.pos[0])
        }
      }

      if (s.grounded) {
        s.vel[0] = wantVx
      } else {
        const airAccel = Math.abs(s.pos[0]) > stage.half.x + 1.5 ? 6 : 14
        s.vel[0] += clamp(wantVx - s.vel[0], -airAccel * dt, airAccel * dt)
      }
      s.pos[0] += s.vel[0] * dt
      s.pos[1] += s.vel[1] * dt

      // 防止與角色或其他召喚物 Hitbox 穿模：水平推開重疊的身體
      for (const fid of getActiveFighterIds()) {
        const ft = fs[fid]
        if (!ft?.alive) continue
        if (Math.abs(ft.pos[1] - s.pos[1]) > 1.25) continue
        const sepX = s.pos[0] - ft.pos[0]
        const minGap = s.radius + 0.52
        if (Math.abs(sepX) < minGap) {
          const pushDir = sepX === 0 ? (s.id % 2 === 0 ? 1 : -1) : Math.sign(sepX)
          s.pos[0] = ft.pos[0] + pushDir * minGap
        }
      }
      for (const other of runtime.summons) {
        if (other.id === s.id || other.kind !== 'classmate') continue
        if (Math.abs(other.pos[1] - s.pos[1]) > 1.1) continue
        const sepX = s.pos[0] - other.pos[0]
        const minGap = s.radius + other.radius + 0.12
        if (Math.abs(sepX) < minGap) {
          const pushDir = sepX === 0 ? (s.id > other.id ? 1 : -1) : Math.sign(sepX)
          const halfPush = (minGap - Math.abs(sepX)) * 0.5
          s.pos[0] += pushDir * halfPush
          other.pos[0] -= pushDir * halfPush
        }
      }

      // 地面、斜坡、實心方塊與浮空層板碰撞支撐（不可飛行，腳底貼齊地表）
      let surfY: number | null = null
      const takeSurf = (sy: number) => {
        if (prevY - footOff >= sy - 0.55 && s.pos[1] - footOff <= sy + 0.08 && (surfY === null || sy > surfY)) surfY = sy
      }
      if (Math.abs(s.pos[0]) <= stage.half.x && hasGround(stage, s.pos[0])) takeSurf(0)
      const sl = slopeAt(stage.slopes, s.pos[0])
      if (sl) takeSurf(sl.y)
      // 當目標在更下層（低於同學 1.5 格以上）時自動下穿單向層板
      const dropThrough = target && s.pos[1] - target.pos[1] > 1.6
      if (!dropThrough) {
        for (const pl of stage.platforms) {
          const pPos = getPlatformPos(pl, runtime.stageTime)
          if (Math.abs(s.pos[0] - pPos.x) <= pl.w / 2) takeSurf(platformSurfaceY(pl, pPos, s.pos[0]))
        }
      }
      for (const so of stage.solids ?? []) {
        const topY = so.y + so.h
        if (Math.abs(s.pos[0] - so.x) <= so.w / 2 + s.radius * 0.25) takeSurf(topY)
        // 撞到實心方塊側牆時在地面起跳翻越
        if (s.pos[1] - footOff < topY - 0.12 && s.pos[1] + s.radius > so.y && Math.abs(s.pos[0] - so.x) <= so.w / 2 + s.radius * 0.85) {
          s.pos[0] = so.x + (s.pos[0] >= so.x ? 1 : -1) * (so.w / 2 + s.radius * 0.85)
          if (s.grounded) { s.vel[1] = 12.5; s.grounded = false }
        }
      }

      if (surfY !== null && s.vel[1] <= 0) {
        s.pos[1] = surfY + footOff
        s.vel[1] = 0
        s.grounded = true
        s.airJumps = 2
      } else {
        s.grounded = false
      }

      // 掉出死亡線：播放光柱特效且血量直接歸 0！
      const blast = stage.blast ?? BLAST
      if (Math.abs(s.pos[0]) > blast.x || s.pos[1] < blast.minY || s.pos[1] > blast.maxY) {
        koSummonOffstage(s, blast)
        continue
      }

      s.fireCdMs -= dtMs
      if (s.fireCdMs > 0 || !target || !target.alive || target.invulnMs > 0) continue

      const tx = target.pos[0] - s.pos[0]
      const ty = target.pos[1] - s.pos[1]
      const distTarget = Math.hypot(tx, ty)
      const dirX = Math.sign(tx) || owner.facing[0] || 1
      s.dir = dirX

      // 8 位朋友依原作設定各自截然不同的招牌攻擊方式：
      if (style === 'saku') {
        // ① 夏澤朔（千鳥・頂級學霸／冷靜邏輯）：中遠距離投擲「參考書＆粉筆幾何三連狙擊」
        if (distTarget <= 13.5 && Math.abs(ty) < 4.5) {
          for (const ang of [-0.14, 0, 0.14]) {
            const pSpd = 22
            const baseA = Math.atan2(ty * 0.65, tx || dirX) + ang
            addProjectile({
              owner: s.owner,
              pos: [s.pos[0] + dirX * 0.5, s.pos[1] + 0.25, 0],
              vel: [Math.cos(baseA) * pSpd, Math.sin(baseA) * pSpd, 0],
              radius: 0.32,
              ttlMs: 900,
              pierce: false,
              color: '#38bdf8',
              maxRange: 14,
              source: { def: { ...s.source.def, name: '夏澤朔・學霸幾何狙擊', damage: s.damage * 0.72 }, hitSet: new Set(), kbMult: s.source.kbMult * 0.85, dmgMult: s.source.dmgMult },
            })
          }
          addFx({ kind: 'ring', pos: [s.pos[0] + dirX * 0.5, s.pos[1] + 0.25, 0], color: '#38bdf8', ttl: 180, radius: 0.85, plane: 'vertical' })
          sfx('shoot', 0.4, s.pos[0])
          s.fireCdMs = s.fireIntervalMs
        }
      } else if (style === 'shohei') {
        // ② 宇佐美翔平（千鳥・插畫特技＆氣氛製造機）：躍起投出「熱血彩繪插畫衝擊波」＋近身飛踢破冰！
        if (distTarget <= 5.5 && Math.abs(ty) < 3.0) {
          if (s.grounded) { s.vel[1] = 6.8; s.grounded = false }
          addProjectile({
            owner: s.owner,
            pos: [s.pos[0] + dirX * 0.5, s.pos[1] + 0.3, 0],
            vel: [dirX * 16.5, 1.5, 0],
            radius: 0.42,
            ttlMs: 650,
            pierce: false,
            color: '#f59e0b',
            explodeRadius: 1.6,
            source: { def: { ...s.source.def, name: '宇佐美翔平・插畫破冰衝擊', damage: s.damage * 0.95 }, hitSet: new Set(), kbMult: s.source.kbMult * 1.05, dmgMult: s.source.dmgMult },
          })
          if (distTarget <= s.radius + 1.55) {
            s.source.hitSet.clear()
            const kickDef: SkillDef = {
              ...s.source.def,
              name: '宇佐美翔平・元氣飛踢',
              damage: s.damage * 1.0,
              knockback: { dir: [0.85, 0.45, 0], base: s.kbBase * 1.05, scaling: s.kbScaling * 1.0 },
            }
            queueHit(owner, target, { ...s.source, def: kickDef }, s.pos)
          }
          addFx({ kind: 'burst', pos: [s.pos[0] + dirX * 0.55, s.pos[1] + 0.15, 0], color: '#fde047', ttl: 240, count: 12, speed: 6, size: 0.15 })
          s.fireCdMs = s.fireIntervalMs
        }
      } else if (style === 'ayato') {
        // ③ 依田絢斗（千鳥・四人組最強武力擔當＆單板滑雪好手）：貼身使出「剛腕武道連擊＆滑雪板重摔」，高傷害高擊飛！
        if (distTarget <= s.radius + 1.6) {
          s.source.hitSet.clear()
          const slamDef: SkillDef = {
            ...s.source.def,
            name: '依田絢斗・武道剛腕重摔',
            damage: s.damage * 1.45,
            knockback: { dir: [0.45, 0.88, 0], base: s.kbBase * 1.4, scaling: s.kbScaling * 1.38 },
          }
          queueHit(owner, target, { ...s.source, def: slamDef }, s.pos)
          addFx({ kind: 'ring', pos: [s.pos[0], s.pos[1] - 0.35, 0], color: '#4ade80', ttl: 320, radius: 2.2, plane: 'horizontal' })
          addFx({ kind: 'pillar', pos: [target.pos[0], target.pos[1] - 0.3, 0], color: '#4ade80', ttl: 260, radius: 0.95 })
          addFx({ kind: 'burst', pos: [...target.pos], color: '#86efac', ttl: 280, count: 16, speed: 7, size: 0.18 })
          s.fireCdMs = s.fireIntervalMs * 1.1
        }
      } else if (style === 'subaru') {
        // ④ 保科昴（桔梗・法律系高材生＆咖啡愛好者）：冷靜精準瞬步「法理裁決斬」＋熱咖啡蒸氣衝擊！
        if (distTarget <= 3.8 && Math.abs(ty) < 2.2) {
          s.pos[0] += dirX * Math.min(1.25, Math.max(0.4, Math.abs(tx) - 0.55))
          if (Math.hypot(target.pos[0] - s.pos[0], target.pos[1] - s.pos[1]) <= s.radius + 1.6) {
            s.source.hitSet.clear()
            const subaruDef: SkillDef = {
              ...s.source.def,
              name: '保科昴・法理裁決咖啡斬',
              damage: s.damage * 1.24,
              knockback: { dir: [0.78, 0.52, 0], base: s.kbBase * 1.25, scaling: s.kbScaling * 1.2 },
            }
            queueHit(owner, target, { ...s.source, def: subaruDef }, s.pos)
          }
          addFx({ kind: 'slash', pos: [s.pos[0] + dirX * 0.55, s.pos[1] + 0.15, 0], yaw: dirX >= 0 ? Math.PI / 2 : -Math.PI / 2, plane: 'vertical', color: '#e2e8f0', ttl: 220, radius: 1.8 })
          addFx({ kind: 'burst', pos: [s.pos[0] + dirX * 0.55, s.pos[1] + 0.25, 0], color: '#fef3c7', ttl: 240, count: 10, speed: 5, size: 0.14 })
          s.fireCdMs = s.fireIntervalMs
        }
      } else if (style === 'madoka') {
        // ⑤ 柚原圓（桔梗・電玩與各類遊戲達人）：發射「8-Bit 像素連射雷射」＋拋投「街機遊戲卡帶爆彈」！
        if (distTarget <= 12.0) {
          for (const vy of [-1.2, 1.2]) {
            addProjectile({
              owner: s.owner,
              pos: [s.pos[0] + dirX * 0.45, s.pos[1] + 0.3, 0],
              vel: [dirX * 21.5, vy, 0],
              radius: 0.28,
              ttlMs: 800,
              pierce: false,
              color: '#22d3ee',
              maxRange: 13,
              source: { def: { ...s.source.def, name: '柚原圓・8-Bit 像素光彈', damage: s.damage * 0.62 }, hitSet: new Set(), kbMult: s.source.kbMult * 0.78, dmgMult: s.source.dmgMult },
            })
          }
          const throwVx = clamp(tx * 1.3, -13.5, 13.5) || dirX * 8
          addProjectile({
            owner: s.owner,
            pos: [s.pos[0] + dirX * 0.45, s.pos[1] + 0.45, 0],
            vel: [throwVx, 7.8, 0],
            radius: 0.4,
            ttlMs: 1150,
            pierce: false,
            color: '#f472b6',
            gravity: -16,
            explodeRadius: 2.05,
            source: { def: { ...s.source.def, name: '柚原圓・電玩卡帶爆彈', damage: s.damage * 0.95 }, hitSet: new Set(), kbMult: s.source.kbMult * 1.05, dmgMult: s.source.dmgMult },
          })
          addFx({ kind: 'ring', pos: [s.pos[0] + dirX * 0.45, s.pos[1] + 0.3, 0], color: '#22d3ee', ttl: 200, radius: 0.95, plane: 'vertical' })
          sfx('shoot', 0.45, s.pos[0])
          s.fireCdMs = s.fireIntervalMs
        }
      } else if (style === 'ayu') {
        // ⑥ 澤渡亞由美（桔梗・勤奮規畫與貼心照顧擔當）：展開「精密讀書規畫減速陣」、射出追蹤手帳彈，並微幅替主人回復 2% 損傷！
        if (distTarget <= 9.5) {
          owner.damage = Math.max(0, owner.damage - 2)
          addZone(s.owner, [target.pos[0], target.pos[1], 0], {
            radius: 2.2,
            durationMs: 1800,
            slowFactor: 0.48,
            color: '#c084fc',
            damagePerSec: 4.5,
            pull: 9,
          })
          addProjectile({
            owner: s.owner,
            pos: [s.pos[0] + dirX * 0.5, s.pos[1] + 0.35, 0],
            vel: [dirX * 13.5, 1.8, 0],
            radius: 0.38,
            ttlMs: 1300,
            pierce: false,
            color: '#e879f9',
            homing: 3.6,
            maxRange: 13,
            source: { def: { ...s.source.def, name: '澤渡亞由美・貼心規畫追蹤彈', damage: s.damage * 0.9 }, hitSet: new Set(), kbMult: s.source.kbMult, dmgMult: s.source.dmgMult },
          })
          addFx({ kind: 'ring', pos: [target.pos[0], target.pos[1], 0], color: '#e879f9', ttl: 340, radius: 2.2 })
          s.fireCdMs = s.fireIntervalMs
        }
      } else if (style === 'chisa') {
        // ⑦ 源千紗（桔梗・大提琴音樂才女）：優雅拉奏大提琴，釋放貫穿全場的「管弦樂大提琴共鳴音波」！
        if (distTarget <= 12.0 && Math.abs(ty) < 3.8) {
          addProjectile({
            owner: s.owner,
            pos: [s.pos[0] + dirX * 0.55, s.pos[1] + 0.3, 0],
            vel: [dirX * 22.5, 0, 0],
            radius: 0.54,
            ttlMs: 900,
            pierce: true,
            color: '#fbbf24',
            maxRange: 13.5,
            source: { def: { ...s.source.def, name: '源千紗・大提琴共鳴音波', damage: s.damage * 1.12 }, hitSet: new Set(), kbMult: s.source.kbMult * 1.15, dmgMult: s.source.dmgMult },
          })
          addFx({ kind: 'beam', pos: [s.pos[0] + dirX * 0.5, s.pos[1] + 0.3, 0], yaw: dirX >= 0 ? Math.PI / 2 : -Math.PI / 2, length: 5.2, radius: 0.22, color: '#fde047', ttl: 210 })
          addFx({ kind: 'ring', pos: [s.pos[0] + dirX * 0.55, s.pos[1] + 0.3, 0], color: '#fbbf24', ttl: 240, radius: 1.25, plane: 'vertical' })
          sfx('shoot', 0.45, s.pos[0])
          s.fireCdMs = s.fireIntervalMs
        }
      } else if (style === 'suzuka') {
        // ⑧ 淺倉鈴香（桔梗・運動神經超群活力派）：高速衝刺躍起使出「活力雙連旋風飛踢」！
        if (distTarget <= 4.0 && Math.abs(ty) < 2.6) {
          if (s.grounded) { s.vel[1] = 7.6; s.grounded = false }
          s.pos[0] += dirX * 0.85
          if (Math.hypot(target.pos[0] - s.pos[0], target.pos[1] - s.pos[1]) <= s.radius + 1.6) {
            s.source.hitSet.clear()
            const suzukaDef: SkillDef = {
              ...s.source.def,
              name: '淺倉鈴香・活力旋風飛踢',
              damage: s.damage * 1.18,
              knockback: { dir: [0.85, 0.5, 0], base: s.kbBase * 1.2, scaling: s.kbScaling * 1.18 },
            }
            queueHit(owner, target, { ...s.source, def: suzukaDef }, s.pos)
          }
          addFx({ kind: 'slash', pos: [s.pos[0] + dirX * 0.55, s.pos[1] + 0.2, 0], yaw: dirX >= 0 ? Math.PI / 2 : -Math.PI / 2, plane: 'horizontal', color: '#34d399', ttl: 210, radius: 1.65 })
          addFx({ kind: 'burst', pos: [s.pos[0] + dirX * 0.55, s.pos[1] + 0.2, 0], color: '#6ee7b7', ttl: 240, count: 12, speed: 6.5, size: 0.15 })
          s.fireCdMs = s.fireIntervalMs * 0.9
        }
      }
      continue
    }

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

// 黛絲卡菈思 Iskandar 模式：魔力滿後 Iskandar 自動現身（持續到模式結束），並定時自動射落最近的敵人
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
    // 原本每 1.7 秒會自動朝最近的敵人射一道雷射光（射落）：已關閉，只保留「魔力隨時間慢慢消耗」，模式才會自然結束
    t.shot -= dtMs
    if (t.shot <= 0) {
      t.shot = 1700
      drainIskandar(id, 6)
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
const eyeHitSources = new WeakSet<HitSource>()
const raidenEyeArmed: Partial<Record<FighterId, boolean>> = {}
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
    if (!fr || !fr.alive) { raidenEye[id] = 0; raidenBlade[id] = 0; raidenEyeArmed[id] = false; continue }
    if ((raidenBlade[id] ?? 0) > 0) {
      raidenBlade[id] -= dtMs
      if (fr.statusKind === 'shock') { fr.statusKind = null; fr.statusMs = 0 }
    }
    if ((raidenEye[id] ?? 0) > 0) {
      raidenEye[id] -= dtMs
      // 惡曜之眼持續期間：身後的紫環跟著她，每 0.35 秒重畫一次
      raidenZap[id] = Math.max(0, (raidenZap[id] ?? 0) - dtMs) // 紫環改由 3D 元件（RaidenEyeRing）常駐顯示
      spiritHitT[id + 'eye'] = (spiritHitT[id + 'eye'] ?? 0) - dtMs
      // 只有本人（非協同雷擊本身）打中敵人時才觸發一次，避免自我連鎖無限劈人
      if (spiritHitT[id + 'eye'] <= 0 && raidenEyeArmed[id]) {
        const def = getSkill('raiden.s2')
        let best: FighterState | null = null
        for (const oid of ALL_FIGHTER_IDS) {
          const t = fighters[oid]
          if (!t || !t.alive || oid === id || isAlly(id, oid) || t.invulnMs > 0) continue
          if (Math.hypot(t.pos[0] - fr.pos[0], t.pos[1] - fr.pos[1]) > 11) continue
          if (!best || Math.hypot(t.pos[0] - fr.pos[0], t.pos[1] - fr.pos[1]) < Math.hypot(best.pos[0] - fr.pos[0], best.pos[1] - fr.pos[1])) best = t
        }
        if (best && def) {
          raidenEyeArmed[id] = false
          spiritHitT[id + 'eye'] = 900
          raidenZap[id] = 300
          const eyeSrc: HitSource = { def, hitSet: new Set(), kbMult: 0.6, dmgMult: 0.7 }
          eyeHitSources.add(eyeSrc)
          queueHit(fr, best, eyeSrc, [best.pos[0], best.pos[1], 0])
          sfx('hit', 0.55, best.pos[0])
          addFx({ kind: 'ring', char: fr.character, pos: [best.pos[0], best.pos[1], 0], color: '#a855f7', ttl: 320, radius: 1.8, plane: 'vertical' })
          addFx({ kind: 'pillar', char: fr.character, pos: [best.pos[0], best.pos[1], 0], color: '#e9d5ff', ttl: 320, radius: 0.95 })
          addFx({ kind: 'slash', char: fr.character, pos: [best.pos[0], best.pos[1] + 0.5, 0], yaw: 0.35, plane: 'vertical', tilt: 0.4, color: '#ffffff', ttl: 220, radius: 2.3 })
          addFx({ kind: 'burst', char: fr.character, pos: [best.pos[0], best.pos[1], 0], color: '#a855f7', ttl: 360, count: 12, speed: 5.5, size: 0.15 })
          addFx({ kind: 'burst', char: fr.character, pos: [best.pos[0], best.pos[1] + 0.3, 0], color: '#fde68a', ttl: 300, count: 8, speed: 6.5, size: 0.14 })
        }
      }
    } else {
      raidenEyeArmed[id] = false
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
    const prevY = T.pos[1]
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
    // 落到地面或層板就停下、解除
    if (!done && !T.caught && T.vel[1] < 0) {
      let landY: number | null = overGround && prevY >= 0.4 && T.pos[1] <= 1.0 ? 0.3 : null
      if (landY === null) {
        for (const pl of st.platforms) {
          const pp = getPlatformPos(pl, runtime.stageTime)
          const px = Array.isArray(pp) ? pp[0] : (pp as { x: number }).x
          const sy = platformSurfaceY(pl, pp, T.pos[0])
          if (Math.abs(T.pos[0] - px) <= pl.w / 2 + 0.3 && prevY >= sy - 0.1 && T.pos[1] <= sy + 0.65) {
            landY = sy + 0.3
            break
          }
        }
      }
      if (landY !== null) {
        done = true
        addFx({ kind: 'ring', pos: [T.pos[0], landY, 0], color: '#d6c9a3', ttl: 420, radius: 2.4 })
        addFx({ kind: 'burst', pos: [T.pos[0], landY + 0.1, 0], color: '#d6c9a3', ttl: 420, count: 18, speed: 7, size: 0.18 })
        runtime.shake = Math.max(runtime.shake, 0.4)
      }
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
  uiTimer = 0.1
  const { fighters, ui } = store()
  const active = getActiveFighterIds()
  const next = { ...ui } as Record<FighterId, UiFighter>
  let dirty = force
  for (const id of active) {
    const f = fighters[id]
    const c = CHARACTERS[f.character]
    const dmg = Math.round(f.damage)
    const nrg = Math.round(f.energy)
    const shd = Math.round(f.shield)
    const chg = f.skill?.chargeRatio ?? 0
    const dmgDealt = Math.round(f.stats.damageDealt)
    const dmgTaken = Math.round(f.stats.damageTaken)
    const slots = (['attack', 'skill1', 'skill2', 'ult'] as SkillSlot[]).flatMap((slot) => {
      const d = getSkill(c.loadout[slot])
      if (!d) return []
      const cd = d.cooldownMs ? (f.cooldowns[d.id] ?? 0) / (d.cooldownMs * COOLDOWN_SCALE) : 0
      return [{ slot, name: d.name, cd, cost: 0, locked: !!d.requiresUlt && !f.ultReady }]
    })
    const prev = ui[id]
    const slotsChanged = !prev || prev.slots.length !== slots.length || slots.some((s, i) => {
      const ps = prev.slots[i]
      return !ps || ps.name !== s.name || ps.locked !== s.locked || Math.abs(ps.cd - s.cd) > 0.02
    })
    const jsActive = (f.jadeShieldMs ?? 0) > 0 && (f.jadeShieldHp ?? 0) > 0
    const jadeShield = jsActive
      ? {
        hp: Math.ceil(f.jadeShieldHp!),
        maxHp: Math.round(f.jadeShieldMaxHp ?? 45),
        ms: Math.ceil((f.jadeShieldMs ?? 0) / 100) * 100,
        maxMs: Math.round(f.jadeShieldMaxMs ?? 10000),
      }
      : null
    const jsChanged =
      Boolean(prev?.jadeShield) !== Boolean(jadeShield) ||
      (!!prev?.jadeShield && !!jadeShield && (prev.jadeShield.hp !== jadeShield.hp || prev.jadeShield.ms !== jadeShield.ms))
    const elementAura = f.elementAura && (f.elementAuraMs ?? 0) > 0
      ? { kind: f.elementAura, ms: Math.ceil((f.elementAuraMs ?? 0) / 100) * 100, maxMs: Math.round(f.elementAuraMaxMs ?? 4800) }
      : null
    const eaChanged =
      Boolean(prev?.elementAura) !== Boolean(elementAura) ||
      (!!prev?.elementAura && !!elementAura && (prev.elementAura.kind !== elementAura.kind || prev.elementAura.ms !== elementAura.ms || prev.elementAura.maxMs !== elementAura.maxMs))
    const bestCombo = comboTracker.getBestActiveComboForAttacker(id)
    const comboHits = bestCombo ? bestCombo.hitCount : f.comboCount
    const comboDamage = bestCombo ? Math.round(bestCombo.totalDamage) : 0
    const comboTrue = bestCombo ? bestCombo.isTrueCombo : false
    if (
      prev &&
      prev.name === c.name &&
      prev.damage === dmg &&
      prev.stocks === f.stocks &&
      prev.energy === nrg &&
      prev.shield === shd &&
      prev.fsm === f.fsm &&
      Math.abs(prev.charge - chg) <= 0.02 &&
      prev.ultReady === f.ultReady &&
      prev.combo === comboHits &&
      (prev.comboDamage ?? 0) === comboDamage &&
      Boolean(prev.comboTrue) === comboTrue &&
      prev.stats.kos === f.stats.kos &&
      prev.stats.maxCombo === f.stats.maxCombo &&
      prev.stats.perfectShields === f.stats.perfectShields &&
      prev.stats.damageDealt === dmgDealt &&
      prev.stats.damageTaken === dmgTaken &&
      !jsChanged &&
      !eaChanged &&
      !slotsChanged
    ) continue

    dirty = true
    next[id] = {
      name: c.name, color: c.color, damage: dmg, stocks: f.stocks,
      energy: nrg, shield: shd, fsm: f.fsm,
      charge: chg, ultReady: f.ultReady,
      combo: comboHits, comboDamage, comboTrue, jadeShield, elementAura, stats: { ...f.stats, damageDealt: dmgDealt, damageTaken: dmgTaken },
      slots,
    }
  }
  if (dirty) store().publishUi(next)
}

const _sdBombDef: SkillDef = {
  id: 'sd.bombRain',
  name: 'Sudden Death 炸彈雨',
  energyCost: 0,
  startupMs: 0,
  activeMs: 0,
  recoveryMs: 0,
  damage: 24,
  knockback: { dir: [0, 0.7, 0.7], base: 20, scaling: 22, radial: true, hitstunMs: 500 },
}
let sdElapsedSec = 0
let sdBombTimerSec = 1.0
const _ballCandPool: AISmashBallCandidate[] = ALL_FIGHTER_IDS.map((fid) => ({
  fighterId: fid,
  teamId: 0,
  isCpu: false,
  cpuLevel: 5,
  posX: 0,
  posY: 0,
  isDead: true,
  isRecoveringOffstage: false,
  hitstunFrames: 0,
}))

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
  // 一般命數賽：比剩餘命數（跟畫面上顯示的一致，自爆也算）；擊墜競賽比擊墜數
  const net = (id: FighterId) => st.killMode ? fs[id].stats.kos : Math.max(0, fs[id].stocks)
  const grp = (id: FighterId) => (st.teamMode ? `t${st.teams[id]}` : id)
  const score: Record<string, number> = {}
  // 還活著的隊伍/玩家才參賽；團體戰要把已淘汰隊友的分數也算進隊伍總分
  const alive = new Set(ids.filter((id) => fs[id].stocks > 0).map(grp))
  for (const id of ids) if (alive.has(grp(id))) score[grp(id)] = (score[grp(id)] ?? 0) + net(id)
  const top = Math.max(...Object.values(score))
  const leaders = Object.keys(score).filter((g) => score[g] === top)
  // 開了 Sudden Death：時間到還沒有人達成勝利條件（命數賽＝只剩一人／擊墜賽＝達到目標）就算平手，一律進 Sudden Death
  if (!st.timeoutSDEnabled) {
    // 不開 Sudden Death 時平手用「總輸出傷害」決勝（團體戰算全隊總和）
    let winGrp = leaders[0]
    if (leaders.length > 1) {
      const dealt = (g: string) => ids.filter((id) => grp(id) === g).reduce((n, id) => n + (fs[id].stats.damageDealt ?? 0), 0)
      winGrp = [...leaders].sort((a, b) => dealt(b) - dealt(a))[0]
    }
    const members = ids.filter((id) => grp(id) === winGrp && fs[id].stocks > 0)
    const winId = members.sort((a, b) => net(b) - net(a))[0]
    st.setMatchTimeLeft(null)
    publishUi(0, true)
    st.triggerGameFinish(winId, fs[winId].pos[0], fs[winId].pos[1])
    broadcastNetEvent({ kind: 'gameFinish', winner: winId, x: fs[winId].pos[0], y: fs[winId].pos[1] })
    sfx('perfect')
    return
  }
  // 平手 → Sudden Death：全員回出生點重來（擊墜數等分數保留）、傷害 300%、只剩 1 命
  for (const id of ids) {
    const f = fs[id]
    if (f.skill) endSkill(f)
    // 標記成「第一次出生」，倒數 3-2-1 期間由 respawn() 放回出生點
    f.stocks = 1; f.damage = 300
    f.alive = false; f.firstSpawn = true; f.respawnMs = 0
    f.hitstunMs = 0; f.comboCount = 0; f.comboTimerMs = 0; f.ultReady = false
    runtime.bodies[id]?.setEnabled(false)
  }
  st.setMatchTimeLeft(null)
  st.setTimeoutSD(true)
  clearEntities() // 清掉場上的彈幕、區域、召喚物，像重新開局
  resetSimStage()
  st.startSuddenDeathCountdown()
  publishUi(0, true)
}

export function stepSimulation(rawDt: number) {
  const s = store()
  if (s.paused || s.phase !== 'playing') stopAllRumble()
  if (s.paused) { // 暫停：整個模擬凍結（「GAME!!!」結束演出的倒數也要一起停住，不然放開暫停時會立刻跳到結算）
    if (s.gameFinish) useGameStore.setState({ gameFinish: { ...s.gameFinish, until: s.gameFinish.until + rawDt * 1000 } })
    return
  }
  const isGuest = useNetStore.getState().role === 'guest'
  const frameDt = Math.min(rawDt, 1 / 30)
  if (s.ultCutin && performance.now() < s.ultCutin.until) {
    // 大招暗轉特寫期間（SUPER_FREEZE）：持續推進凍結計時並收集人類玩家的閃避／跳躍輸入緩衝，結束第 1 幀立刻生效
    ultimateArbiter.updateRawTime(frameDt)
    if (!isGuest && s.phase === 'playing') {
      for (const id of getActiveFighterIds()) {
        if (s.cpu[id] > 0) continue
        const inp = readInput(id)
        latestInputs[id] = inp
        const buf = (superFreezeBuf[id] ??= { dodgeMs: 0, jumpMs: 0, moveX: 0, moveY: 0 })
        if (Math.hypot(inp.moveX, inp.moveY) > 0.25) {
          buf.moveX = inp.moveX
          buf.moveY = inp.moveY
        }
        if (inp.pressed.shield) {
          buf.dodgeMs = 220
          buf.moveX = inp.moveX
          buf.moveY = inp.moveY
        }
        if (inp.pressed.jump) buf.jumpMs = 180
      }
    }
    return
  }
  if (ultCinematicStage.isDualTrackStudioActive()) {
    // 獨立攝影棚大招演出期間（僅施放者＋被捕獲對象）：暫停主場地模擬與旁觀者，待攝影棚分鏡演完後無縫返回主場地結算擊飛
    ultimateArbiter.updateRawTime(frameDt)
    return
  }
  if (ultimateArbiter.state.phase === 'SUPER_FREEZE') {
    const cid = ultimateArbiter.state.casterId
    if (cid && ultFreeze && runtime.gameMs < ultFreeze.until && ultFreeze.caster === cid) {
      ultimateArbiter.enterCinematicCapture(cid)
    } else if (cid && s.fighters[cid]?.skill?.def.requiresUlt) {
      ultimateArbiter.enterActiveRealtime(cid)
    } else {
      ultimateFlow.terminateUltimate(false)
    }
  } else if (ultimateArbiter.state.phase !== 'NONE') {
    const cid = ultimateArbiter.state.casterId
    if (!cid || (!s.fighters[cid]?.skill?.def.requiresUlt && !(ultFreeze && ultFreeze.caster === cid && runtime.gameMs < ultFreeze.until))) {
      ultimateFlow.terminateUltimate(false)
    }
  }
  const fatalActive = !!(s.fatalFlash && s.fatalFlash.kind !== 'heavy' && performance.now() < s.fatalFlash.until)
  // 第一階段：終結／高威力／破盾特寫「完全時間暫停」（定格期間持續讀取人類玩家的延遲 DI 搖桿輸入）
  if (!s.gameFinish && fatalActive && runtime.hitstopMs > 0) {
    if (s.slowMo !== 0) useGameStore.setState({ slowMo: 0 })
    if (!isGuest) {
      for (const id of getActiveFighterIds()) {
        if (!s.cpu[id]) latestInputs[id] = readInput(id)
      }
    }
    runtime.hitstopMs = Math.max(0, runtime.hitstopMs - frameDt * 1000)
    if (runtime.hitstopMs <= 0) {
      // 頓幀定格結束的這一刻：補讀防守方最後一刻推著的搖桿方向，套用延遲 DI（Late DI）
      for (const fid of Object.keys(pendingLaunch) as FighterId[]) {
        const pl = pendingLaunch[fid]
        delete pendingLaunch[fid]
        const tf = s.fighters[fid]
        const trb = runtime.bodies[fid]
        if (pl && tf?.alive && trb) {
          trb.setGravityScale(heavy[fid] ? HEAVY_GRAVITY : 1, true)
          const lateDir = applyDI(fid, pl.baseDir)
          trb.setLinvel({ x: lateDir[0] * pl.speed, y: lateDir[1] * pl.speed, z: 0 }, true)
        }
      }
      killSlowMoMs = s.fatalFlash?.kind === 'kill' ? (s.fatalFlash.slowMs ?? 0) : 0
    }
    return
  }
  // 擊墜光柱 6 幀短暫凍結（KO Freeze）：讓玩家瞬間感受到「有人出局」的衝擊
  if (!s.gameFinish && koFreezeMs > 0) {
    koFreezeMs = Math.max(0, koFreezeMs - frameDt * 1000)
    if (s.slowMo !== 0) useGameStore.setState({ slowMo: 0 })
    return
  }

  let dt = frameDt
  let slow = 1
  const trNow = useTrainingStore.getState()
  if (trNow.enabled && !s.countdown) {
    if (trNow.gameSpeed === 0) {
      if (trNow.stepTokens > 0) {
        useTrainingStore.setState({ stepTokens: trNow.stepTokens - 1 })
        dt = 1 / 60
        slow = 1
      } else {
        if (s.slowMo !== 0) useGameStore.setState({ slowMo: 0 })
        return
      }
    } else {
      slow *= trNow.gameSpeed
    }
  }
  if (s.gameFinish) {
    if (!isGuest && performance.now() >= s.gameFinish.until) {
      s.endMatch(s.gameFinish.winner)
      broadcastStateIfHost(true)
      return
    }
    slow = 0.22 // 結束瞬間慢動作演出
  } else if (killSlowMoMs > 0) {
    // 第二階段：定格結束後轉為極慢動作飛出（約 1/4～1/5 速，清楚呈現拋物線出界軌跡）
    killSlowMoMs = Math.max(0, killSlowMoMs - frameDt * 1000)
    slow = 0.22
  }
  const capScale = captureSlowMoBridge.getWorldTimeScale()
  if (captureSlowMoBridge.isActive) {
    if (s.slowMo !== capScale) useGameStore.setState({ slowMo: capScale })
    return
  }
  slow *= capScale
  dt *= slow
  // 物理引擎（Rapier）預設用真實時間推進，只縮 dt 的話角色實際飛行速度不會變慢：把倍率交給 SimLoop，讓物理也用縮小的時間步長
  if (s.slowMo !== slow) useGameStore.setState({ slowMo: slow })
  simTickFrame += 1
  runtime.gameMs += dt * 1000
  const hadHitstop = runtime.hitstopMs > 0
  runtime.hitstopMs = Math.max(0, runtime.hitstopMs - frameDt * 1000)
  if (hadHitstop && runtime.hitstopMs <= 0) {
    for (const fid of Object.keys(pendingLaunch) as FighterId[]) {
      const pl = pendingLaunch[fid]
      delete pendingLaunch[fid]
      const tf = s.fighters[fid]
      const trb = runtime.bodies[fid]
      if (pl && tf?.alive && trb) {
        trb.setGravityScale(heavy[fid] ? HEAVY_GRAVITY : 1, true)
        const lateDir = applyDI(fid, pl.baseDir)
        trb.setLinvel({ x: lateDir[0] * pl.speed, y: lateDir[1] * pl.speed, z: 0 }, true)
      }
    }
  }
  if (ultFreeze && runtime.gameMs >= ultFreeze.until) releaseUltFreeze()
  const nowClk = performance.now()
  if (s.phase === 'playing') ultTimelineClock.update(nowClk, false)
  else ultTimelineClock.reset()
  const worldScale = s.phase === 'playing' ? ultTimelineClock.getWorldTimeScale(nowClk, false) : 1
  stepPlatforms(dt * worldScale)
  if (debugKeys.toggle) { debugKeys.toggle = false; store().toggleDebug() }
  if (debugKeys.giveUlt) { debugKeys.giveUlt = false; for (const id of getActiveFighterIds()) s.fighters[id].ultReady = true }
  for (const d of runtime.debugSpheres) d.ttl -= dt * 1000
  runtime.debugSpheres = runtime.debugSpheres.filter((d) => d.ttl > 0)
  runtime.shake *= Math.pow(0.001, dt) // 指數衰減
  if (s.phase !== 'playing') { ultTimelineClock.reset(); clearClassmateUltAssists(); ballTimer = 0; ballCooldown = 0; pending = []; ledgeOwner['-1'] = null; ledgeOwner['1'] = null; publishUi(dt); return }
  if (s.countdown === 'VS' || s.countdown === '3' || s.countdown === '2' || s.countdown === '1') {
    for (const id of getActiveFighterIds()) {
      const f = s.fighters[id]
      if (!f.alive && f.firstSpawn) respawn(f)
    }
    publishUi(dt)
    return
  }
  if (useNetStore.getState().role === 'guest') {
    const ns = useNetStore.getState()
    const slots = ns.mySlots.length > 0 ? ns.mySlots : (ns.mySlot ? [ns.mySlot] : [])
    for (let i = 0; i < slots.length; i++) {
      sendGuestInput(readInput(ALL_FIGHTER_IDS[i]), slots[i])
    }
    smoothGuestFighters(dt)
    publishUi(dt)
    return
  }
  stepMatchTimer(dt)
  if ((s.suddenDeath || s.timeoutSD) && !s.countdown && !s.gameFinish) {
    sdElapsedSec += dt
    if (sdElapsedSec >= 20) {
      sdBombTimerSec -= dt
      if (sdBombTimerSec <= 0) {
        sdBombTimerSec = 0.85 + Math.random() * 0.4
        const stNow = getStage()
        const bx = (Math.random() * 2 - 1) * Math.max(2, stNow.half.x - 0.6)
        addProjectile({
          owner: 'p1',
          pos: [bx, 11.5, 0],
          vel: [(Math.random() - 0.5) * 1.4, -4.5, 0],
          radius: 0.45,
          ttlMs: 1650,
          pierce: false,
          color: '#ef4444',
          gravity: -18,
          explodeRadius: 2.5,
          timedBomb: true,
          maxTtlMs: 1650,
          source: { def: _sdBombDef, hitSet: new Set(), kbMult: 1, dmgMult: 1 },
        })
      }
    }
  }
  const activeSnapIds = getActiveFighterIds()
  const stgBall = getStage()
  const ballObj = runtime.ball
  const ballHpRatio = ballObj ? Math.max(0, ballObj.hp / Math.max(1, ballObj.maxHp)) : 1
  for (let i = 0; i < activeSnapIds.length; i++) {
    const fid = activeSnapIds[i]
    const fs = s.fighters[fid]
    recordFighterSnapshot(fid, fs)
    const bc = _ballCandPool[i]
    bc.fighterId = fid
    bc.teamId = s.teamMode ? (s.teams[fid] ?? 0) : i
    bc.isCpu = (s.cpu[fid] ?? 0) > 0
    bc.cpuLevel = s.cpu[fid] ?? 0
    bc.posX = fs.pos[0]
    bc.posY = fs.pos[1]
    bc.isDead = !fs.alive
    bc.isRecoveringOffstage = !fs.grounded && (Math.abs(fs.pos[0]) > stgBall.half.x - 0.3 || fs.pos[1] < -0.3)
    bc.hitstunFrames = Math.ceil(fs.hitstunMs / 16.67)
  }
  smashBallArbiter.updateAssignments(
    !!ballObj,
    ballObj?.pos[0] ?? 0,
    ballObj?.pos[1] ?? 0,
    ballHpRatio,
    _ballCandPool,
    s.teamMode,
    activeSnapIds.length,
  )
  for (const id of activeSnapIds) updateFighter(s.fighters[id], dt)
  respawnPlatformSystem.updateDissolvingSlots(dt)
  counterAndWitchTime.update(dt)
  commandGrabResolver.update(
    dt,
    (id) => s.fighters[id],
    (att, vic, holdX, holdY) => {
      const trb = runtime.bodies[vic.id]
      if (!trb) return
      const px = att.pos[0] + att.facing[0] * holdX
      const py = liftOutOfTerrain(px, att.pos[1] + holdY)
      trb.setGravityScale(0, true)
      trb.setTranslation({ x: px, y: py, z: 0 }, true)
      trb.setLinvel({ x: 0, y: 0, z: 0 }, true)
      vic.pos = [px, py, 0]
      vic.vel = [0, 0, 0]
    },
    (attId, vicId, spec) => {
      const att = s.fighters[attId]
      const vic = s.fighters[vicId]
      const skDef = getSkill(spec.moveId)
      if (!att || !vic || !att.alive || !vic.alive || !skDef) return
      runtime.bodies[vicId]?.setGravityScale(1, true)
      vic.invulnMs = 0
      try {
        _isCmdGrabRelease = true
        applyHit(
          att,
          vic,
          { def: { ...skDef, damage: spec.damagePercent, knockback: spec.knockback }, hitSet: new Set(), kbMult: 1, dmgMult: 1 },
          [att.pos[0], att.pos[1], 0],
          'grab',
        )
      } finally {
        _isCmdGrabRelease = false
      }
      sfx('throw')
    },
  )
  buryAndStunController.update(dt, _freedCcEvents)
  for (let i = 0; i < _freedCcEvents.length; i++) {
    const ev = _freedCcEvents[i]
    const ef = s.fighters[ev.fighterId]
    const erb = runtime.bodies[ev.fighterId]
    if (!ef) continue
    ef.ccStatus = null
    if (erb && ev.type === 'BURY' && ev.popOutVy > 0 && ef.alive) {
      const curV = erb.linvel()
      erb.setLinvel({ x: curV.x * 0.4, y: ev.popOutVy, z: 0 }, true)
      setFsm(ef, 'JUMP')
      addFx({ kind: 'burst', pos: [ef.pos[0], ef.pos[1] - 0.3, 0], color: '#d6d3d1', ttl: 260, count: 10, speed: 5, size: 0.14 })
    }
  }
  stepFootstools(dt)
  updateProjectiles(dt)
  resolveHits()
  comboTracker.update(dt, (vid) => {
    const vf = s.fighters[vid as FighterId]
    return !!(vf && vf.alive && vf.fsm === 'HITSTUN' && vf.hitstunMs > 0)
  })
  separateFighters(dt)
  updateBall(dt)
  if (!(ultFreeze && runtime.gameMs < ultFreeze.until)) {
    smashBallDropManager.update(dt, _expiredStandbyIds)
    for (let i = 0; i < _expiredStandbyIds.length; i++) {
      const ef = s.fighters[_expiredStandbyIds[i]]
      if (ef && ef.ultReady) {
        ef.ultReady = false
        ef.ultHoldDmg = 0
        ef.ultHoldMs = 0
        addFx({ kind: 'ring', pos: [ef.pos[0], ef.pos[1] + 0.5, 0], color: '#94a3b8', ttl: 420, radius: 1.9, plane: 'vertical' })
        addFx({ kind: 'burst', pos: [ef.pos[0], ef.pos[1] + 0.5, 0], color: '#cbd5e1', ttl: 400, count: 14, speed: 4.5, size: 0.14 })
        addFx({ kind: 'text', pos: [ef.pos[0], ef.pos[1] + 1.45, 0], color: '#cbd5e1', ttl: 850, text: '大招過期' })
      }
    }
  }
  updateZones(dt * worldScale)
  updateSummons(dt)
  stepClassmateUltAssists(dt)
  stepGimmicks(dt * worldScale)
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
