import * as THREE from 'three'
import type { CharacterId, FighterId } from '../types'
import { resolveCharUniqueStageSpec, resolveUltCinematicProfile } from '../ultCinematicStage'

export type UltimateTriggerShape =
  | 'SWEPT_CAPSULE'
  | 'FRONT_CONE'
  | 'VORTEX_VACUUM'
  | 'GROUND_RUNE'
  | 'RADIAL_NOVA'

export interface UltimateTriggerSpec {
  shape: UltimateTriggerShape
  maxVictims: number
  radius: number
  /** 僅 FRONT_CONE 使用：半張開角度（弧度） */
  halfConeAngleRad?: number
  /** 僅 VORTEX_VACUUM 使用：外圈吸力半徑與每秒向心拉力 */
  vacuumOuterRadius?: number
  vacuumPullSpeed?: number
  /** 僅 GROUND_RUNE 使用：光柱向上延伸高度 */
  runeColumnHeight?: number
  /** 僅 SWEPT_CAPSULE 使用：預期突進軌跡長度 */
  predictedDashLength?: number
  /** 揮空差異化硬直（幀數） */
  whiffRecoveryFrames: number
  /** 抓人確認頓幀（幀數，8..10 幀） */
  captureFreezeFrames: number
}

export interface TriggerCandidateFighter {
  id: FighterId
  teamId: number
  position: THREE.Vector3
  velocity: THREE.Vector2
  hurtboxRadius: number
  isDead: boolean
  isIntangibleOrInvincible: boolean
}

const TRIGGER_SHAPES: readonly UltimateTriggerShape[] = [
  'SWEPT_CAPSULE',
  'FRONT_CONE',
  'VORTEX_VACUUM',
  'GROUND_RUNE',
  'RADIAL_NOVA',
]

function hashTrig(s: string): number {
  let h = 2166136261
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i)
    h = Math.imul(h, 16777619) >>> 0
  }
  return h >>> 0
}

const _triggerSpecCache = new Map<CharacterId, UltimateTriggerSpec>()

/**
 * 依據角色大招原型與招牌演出，分配五種「起手抓人判定幾何原型」與平衡參數
 */
export function resolveUltimateTriggerSpec(charId: CharacterId): UltimateTriggerSpec {
  const cached = _triggerSpecCache.get(charId)
  if (cached) return cached

  const prof = resolveUltCinematicProfile(charId)
  const us = resolveCharUniqueStageSpec(charId)
  const h = hashTrig(charId)

  let shape: UltimateTriggerShape
  if (us.spectacleKind === 'blackhole_vortex' || us.spectacleKind === 'symphony_shatter') {
    shape = 'VORTEX_VACUUM'
  } else if (us.spectacleKind === 'magician_seal_box' || prof.themeKey === 'steve_boom' || prof.themeKey === 'sukuna_shrine') {
    shape = 'GROUND_RUNE'
  } else if (us.spectacleKind === 'shadow_clone_16' || prof.archetype === 'highway_ram') {
    shape = 'SWEPT_CAPSULE'
  } else if (us.spectacleKind === 'giant_stomp' || us.spectacleKind === 'drone_swarm') {
    shape = 'RADIAL_NOVA'
  } else if (prof.archetype === 'slash_dimension') {
    shape = h % 2 === 0 ? 'SWEPT_CAPSULE' : 'FRONT_CONE'
  } else {
    shape = TRIGGER_SHAPES[h % TRIGGER_SHAPES.length]
  }

  let spec: UltimateTriggerSpec
  switch (shape) {
    case 'SWEPT_CAPSULE':
      spec = {
        shape,
        maxVictims: 3,
        radius: 1.25 + (h % 3) * 0.15,
        predictedDashLength: 4.8 + (h % 4) * 0.55,
        whiffRecoveryFrames: 20,
        captureFreezeFrames: 8,
      }
      break
    case 'FRONT_CONE':
      spec = {
        shape,
        maxVictims: 3,
        radius: 3.4 + (h % 3) * 0.25,
        halfConeAngleRad: Math.PI * 0.34,
        whiffRecoveryFrames: 28,
        captureFreezeFrames: 9,
      }
      break
    case 'VORTEX_VACUUM':
      spec = {
        shape,
        maxVictims: 4,
        radius: 1.4,
        vacuumOuterRadius: 4.6 + (h % 3) * 0.3,
        vacuumPullSpeed: 9.2,
        whiffRecoveryFrames: 34,
        captureFreezeFrames: 10,
      }
      break
    case 'GROUND_RUNE':
      spec = {
        shape,
        maxVictims: 3,
        radius: 1.85 + (h % 2) * 0.25,
        runeColumnHeight: 5.0,
        whiffRecoveryFrames: 32,
        captureFreezeFrames: 9,
      }
      break
    case 'RADIAL_NOVA':
    default:
      spec = {
        shape: 'RADIAL_NOVA',
        maxVictims: 4,
        radius: 3.6 + (h % 3) * 0.25,
        whiffRecoveryFrames: 36,
        captureFreezeFrames: 9,
      }
      break
  }
  _triggerSpecCache.set(charId, spec)
  return spec
}

/**
 * 通用大招起手判定解析器（Zero-Allocation）：
 * 支援連續軌跡膠囊防穿模、扇形氣浪、外圈吸力黑洞、地面延遲光柱法陣、全周身爆發，
 * 並嚴格過濾隊友、已死亡或處於閃避／重生無敵狀態的對手。
 */
export class UltimateTriggerHitboxEvaluator {
  private readonly _capturedIds: FighterId[] = []

  public evaluateTriggerHits(
    casterId: FighterId,
    casterTeamId: number,
    casterFacingSign: 1 | -1,
    prevCasterPos: THREE.Vector3,
    currCasterPos: THREE.Vector3,
    spec: UltimateTriggerSpec,
    candidates: readonly TriggerCandidateFighter[],
    dt: number,
  ): readonly FighterId[] {
    this._capturedIds.length = 0

    for (let i = 0; i < candidates.length; i++) {
      if (this._capturedIds.length >= spec.maxVictims) break

      const target = candidates[i]
      if (
        target.id === casterId ||
        (casterTeamId >= 0 && target.teamId === casterTeamId) ||
        target.isDead ||
        target.isIntangibleOrInvincible
      ) {
        continue
      }

      const tx = target.position.x
      const ty = target.position.y + 0.85
      const rSum = spec.radius + target.hurtboxRadius
      let isHit = false

      switch (spec.shape) {
        case 'SWEPT_CAPSULE': {
          const distSq = this.pointToSegmentDistSq(
            tx,
            ty,
            prevCasterPos.x,
            prevCasterPos.y + 0.85,
            currCasterPos.x,
            currCasterPos.y + 0.85,
          )
          isHit = distSq <= rSum * rSum
          break
        }

        case 'RADIAL_NOVA': {
          const dx = tx - currCasterPos.x
          const dy = ty - (currCasterPos.y + 0.85)
          isHit = dx * dx + dy * dy <= rSum * rSum
          break
        }

        case 'FRONT_CONE': {
          const dx = tx - currCasterPos.x
          const dy = ty - (currCasterPos.y + 0.85)
          const distSq = dx * dx + dy * dy
          if (distSq <= rSum * rSum) {
            const forwardX = dx * casterFacingSign
            if (forwardX >= -0.2) {
              const angle = Math.abs(Math.atan2(dy, Math.max(0.001, forwardX)))
              isHit = angle <= (spec.halfConeAngleRad ?? Math.PI * 0.34)
            }
          }
          break
        }

        case 'VORTEX_VACUUM': {
          const cx = currCasterPos.x + casterFacingSign * 1.4
          const cy = currCasterPos.y + 1.0
          const dx = cx - tx
          const dy = cy - ty
          const dist = Math.hypot(dx, dy)

          if (dist <= rSum) {
            isHit = true
          } else if (
            spec.vacuumOuterRadius &&
            spec.vacuumPullSpeed &&
            dist <= spec.vacuumOuterRadius &&
            dist > 0.001
          ) {
            const pull = spec.vacuumPullSpeed * dt
            target.position.x += (dx / dist) * pull
            target.position.y += (dy / dist) * pull
          }
          break
        }

        case 'GROUND_RUNE': {
          const dx = Math.abs(tx - currCasterPos.x)
          const dy = ty - currCasterPos.y
          const colHeight = spec.runeColumnHeight ?? 4.8
          isHit = dx <= rSum && dy >= -0.35 && dy <= colHeight
          break
        }
      }

      if (isHit) {
        this._capturedIds.push(target.id)
      }
    }

    return this._capturedIds
  }

  private pointToSegmentDistSq(
    px: number,
    py: number,
    ax: number,
    ay: number,
    bx: number,
    by: number,
  ): number {
    const abx = bx - ax
    const aby = by - ay
    const apx = px - ax
    const apy = py - ay
    const abLenSq = abx * abx + aby * aby
    if (abLenSq < 1e-6) return apx * apx + apy * apy
    const t = THREE.MathUtils.clamp((apx * abx + apy * aby) / abLenSq, 0, 1)
    const closestX = ax + abx * t
    const closestY = ay + aby * t
    const dx = px - closestX
    const dy = py - closestY
    return dx * dx + dy * dy
  }
}

export const ultimateTriggerEvaluator = new UltimateTriggerHitboxEvaluator()

export interface ActiveUltTelegraphEntry {
  ownerId: FighterId
  charId: CharacterId
  teamId: number
  x: number
  y: number
  facingSign: 1 | -1
  spec: UltimateTriggerSpec
  progressRatio: number
  isActiveHitboxFrame: boolean
  colorHex: number
}

export const activeUltTelegraphs = new Map<FighterId, ActiveUltTelegraphEntry>()

export function setUltTelegraph(
  ownerId: FighterId,
  charId: CharacterId,
  teamId: number,
  x: number,
  y: number,
  facingSign: 1 | -1,
  spec: UltimateTriggerSpec,
  progressRatio: number,
  isActiveHitboxFrame: boolean,
  colorHex: number,
) {
  let entry = activeUltTelegraphs.get(ownerId)
  if (!entry) {
    entry = { ownerId, charId, teamId, x, y, facingSign, spec, progressRatio, isActiveHitboxFrame, colorHex }
    activeUltTelegraphs.set(ownerId, entry)
  } else {
    entry.charId = charId
    entry.teamId = teamId
    entry.x = x
    entry.y = y
    entry.facingSign = facingSign
    entry.spec = spec
    entry.progressRatio = progressRatio
    entry.isActiveHitboxFrame = isActiveHitboxFrame
    entry.colorHex = colorHex
  }
}

export function releaseUltTelegraph(ownerId: FighterId) {
  activeUltTelegraphs.delete(ownerId)
}

export function clearAllUltTelegraphs() {
  activeUltTelegraphs.clear()
}

const _dangerResult = { inDanger: false, escapeDirX: 0 }

/** AI 高等級規避查詢（Zero-Allocation）：檢測自己是否踩在敵人大招起手範圍內並回傳逃離方向 */
export function queryEnemyUltDanger(
  myId: FighterId,
  myTeamId: number,
  myX: number,
  myY: number,
): { inDanger: boolean; escapeDirX: number } {
  _dangerResult.inDanger = false
  _dangerResult.escapeDirX = 0
  let bestDistSq = 1e9

  activeUltTelegraphs.forEach((tg) => {
    if (tg.ownerId === myId) return
    if (myTeamId >= 0 && tg.teamId === myTeamId) return

    const sp = tg.spec
    const effR =
      sp.shape === 'VORTEX_VACUUM'
        ? (sp.vacuumOuterRadius ?? 4.6) + 0.9
        : sp.shape === 'SWEPT_CAPSULE'
          ? (sp.predictedDashLength ?? 5.0) + 1.0
          : sp.radius + 1.1

    const dx = myX - tg.x
    const dy = myY - tg.y
    const distSq = dx * dx + dy * dy
    if (distSq <= effR * effR && distSq < bestDistSq) {
      if (sp.shape === 'SWEPT_CAPSULE' && dx * tg.facingSign < -1.0) return
      if (sp.shape === 'FRONT_CONE' && dx * tg.facingSign < -0.6) return
      bestDistSq = distSq
      _dangerResult.inDanger = true
      _dangerResult.escapeDirX = dx >= 0 ? 1 : -1
    }
  })

  return _dangerResult
}
