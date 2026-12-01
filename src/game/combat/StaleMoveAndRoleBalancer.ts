import { CHARACTERS, CHARACTER_IDS } from '../characters'
import { getSkill } from '../skills/registry'
import type { FighterId, SkillDef, SkillSlot } from '../types'

export type MoveCategory =
  | 'JAB_OR_TILT'
  | 'AERIAL'
  | 'SMASH'
  | 'SPECIAL_RANGED'
  | 'SPECIAL_MELEE'
  | 'GRAB_THROW'

export interface MoveBalanceSpec {
  moveId: string
  category: MoveCategory
  startupFrames: number
  endlagFrames: number
  baseDamage: number
  baseKnockback: number
  knockbackGrowth: number
}

/**
 * 固定長度環形佇列招式新鮮度追蹤器（Zero-Allocation）：
 * 連續重複使用同一招式時逐步衰減傷害、擊飛與削盾值（最低降至 0.55 倍），
 * 鼓勵穿插普攻（弱／強攻擊）、空中攻擊與抓投。
 */
export class StaleMoveQueue {
  private static readonly QUEUE_SIZE = 9
  private readonly history: Array<string | null> = new Array(StaleMoveQueue.QUEUE_SIZE).fill(null)
  private writeIndex = 0

  public getFreshnessMultiplier(moveId: string): number {
    let repeatCount = 0
    for (let i = 0; i < StaleMoveQueue.QUEUE_SIZE; i++) {
      if (this.history[i] === moveId) repeatCount++
    }
    if (repeatCount === 0) return 1.0
    return Math.max(0.55, Number((1.0 - repeatCount * 0.08).toFixed(4)))
  }

  public recordHit(moveId: string) {
    this.history[this.writeIndex] = moveId
    this.writeIndex = (this.writeIndex + 1) % StaleMoveQueue.QUEUE_SIZE
  }

  public resetOnRespawn() {
    for (let i = 0; i < StaleMoveQueue.QUEUE_SIZE; i++) {
      this.history[i] = null
    }
    this.writeIndex = 0
  }
}

const _queues = new Map<FighterId, StaleMoveQueue>()

export function getStaleQueue(id: FighterId): StaleMoveQueue {
  let q = _queues.get(id)
  if (!q) {
    q = new StaleMoveQueue()
    _queues.set(id, q)
  }
  return q
}

export function resetStaleQueueFor(id: FighterId) {
  _queues.get(id)?.resetOnRespawn()
}

export function resetAllStaleQueues() {
  _queues.forEach((q) => q.resetOnRespawn())
}

export function classifyMoveCategory(slot: SkillSlot, def: SkillDef, isSelfGrounded: boolean): MoveCategory {
  if (slot === 'smash') return 'SMASH'
  if (slot === 'attack') return isSelfGrounded ? 'JAB_OR_TILT' : 'AERIAL'
  if (slot === 'skill1' || slot === 'skill2') {
    if (!def.hitbox || def.projectile) return 'SPECIAL_RANGED'
    return 'SPECIAL_MELEE'
  }
  return 'JAB_OR_TILT'
}

/**
 * AI 招式類別選擇權重計算器：
 * 近身低 % 時重用弱／強攻擊（Jab/Tilt/Aerial）起手連段，高 % 或對手破綻用猛擊（Smash）斬殺，特招回歸控場與中遠距牽制。
 */
export function evaluateAIMoveCategoryWeight(
  category: MoveCategory,
  distToTarget: number,
  isSelfGrounded: boolean,
  targetDamagePercent: number,
  targetIsShielding: boolean,
  targetInEndlag: boolean,
): number {
  if (targetIsShielding && distToTarget < 1.9) {
    if (category === 'GRAB_THROW') return 5.5
    if (category === 'JAB_OR_TILT') return 1.8
    return 0.3
  }

  if (!isSelfGrounded) {
    if (category === 'AERIAL') return 6.0
    if (category === 'SPECIAL_RANGED' && distToTarget > 3.2) return 2.2
    return 0.4
  }

  if (distToTarget < 2.0) {
    if (targetInEndlag && targetDamagePercent >= 85 && category === 'SMASH') {
      return 6.5
    }
    if (category === 'JAB_OR_TILT') {
      return targetDamagePercent < 75 ? 6.2 : 3.5
    }
    if (category === 'GRAB_THROW') return 2.4
    if (category === 'SMASH') return targetDamagePercent >= 90 ? 3.2 : 0.6
    return 0.5
  }

  if (category === 'SPECIAL_RANGED') return distToTarget > 3.5 ? 4.2 : 2.0
  if (category === 'SPECIAL_MELEE') return targetInEndlag ? 3.5 : 1.5
  if (category === 'AERIAL') return 2.8

  return 1.0
}

let _normalized = false

/**
 * 全角色幀數定位分工與連段橋接正規化（載入時一次性套用）：
 * 1. 弱攻擊／強攻擊：極快前搖（50~135ms）＋極短收招（165~265ms），下強／上強具備低擊飛斜上角方便接續空連段
 * 2. 猛擊：收招偏長但具備高擊飛成長率作為高 % 斬殺核心
 * 3. 特招（非上+特招回場／非大招）：拉長揮空收招（>=365~430ms）與遠程前搖，防止特招完全取代普攻
 */
export function normalizeGlobalFrameDataRoles() {
  if (_normalized) return
  _normalized = true

  const visited = new Set<string>()
  const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v))

  for (const cid of CHARACTER_IDS) {
    const lo = CHARACTERS[cid].loadout

    // 1. 弱／強攻擊（普攻與連段起手）
    for (const slotKey of ['attack', 'attack:side', 'attack:up', 'attack:down'] as const) {
      const sid = lo[slotKey]
      if (!sid || visited.has(sid)) continue
      const def = getSkill(sid)
      if (!def || def.requiresUlt || def.id.endsWith('.ult')) continue
      visited.add(sid)

      def.startupMs = clamp(def.startupMs, 50, 135)
      def.recoveryMs = clamp(def.recoveryMs, 165, 265)

      if (slotKey === 'attack:up' || slotKey === 'attack:down' || (slotKey === 'attack' && def.chain)) {
        def.knockback.base = Math.min(def.knockback.base, 6.4)
        def.knockback.scaling = Math.min(def.knockback.scaling, 8.2)
        if ((slotKey === 'attack:up' || slotKey === 'attack:down') && !def.knockback.radial) {
          const d0 = def.knockback.dir[0]
          const d1 = Math.max(0.75, Math.abs(def.knockback.dir[1]))
          const d2 = def.knockback.dir[2] * 0.65
          def.knockback.dir = [d0, d1, d2]
        }
      }
    }

    // 2. 猛擊（Smash Attacks）
    for (const slotKey of ['smash', 'smash:up', 'smash:down'] as const) {
      const sid = lo[slotKey]
      if (!sid || visited.has(sid)) continue
      const def = getSkill(sid)
      if (!def || def.requiresUlt || def.id.endsWith('.ult')) continue
      visited.add(sid)

      def.startupMs = Math.max(def.startupMs, 165)
      def.recoveryMs = Math.max(def.recoveryMs, 380)
      def.knockback.scaling = Math.max(def.knockback.scaling, 14.5)
    }

    // 3. 必殺技／特招（保留 skill1:up 回場自由落體與計數器型例外）
    for (const slotKey of ['skill1', 'skill1:side', 'skill1:down', 'skill2'] as const) {
      const sid = lo[slotKey]
      if (!sid || visited.has(sid)) continue
      const def = getSkill(sid)
      if (!def || def.requiresUlt || def.id.endsWith('.ult') || def.charge?.hidden) continue
      visited.add(sid)

      const isRangedOrDash = !def.hitbox || !!def.projectile || slotKey === 'skill1:side'
      def.recoveryMs = Math.max(def.recoveryMs, isRangedOrDash ? 420 : 365)
      if (!def.hitbox || def.projectile) {
        def.startupMs = Math.max(def.startupMs, 165)
      }
    }
  }
}
