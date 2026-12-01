import type { FighterId } from '../types'

export interface ClankCandidateHit {
  index: number
  attId: FighterId
  tgtId: FighterId
  damage: number
  isGroundedMelee: boolean
  isGrabOrCommandGrab: boolean
  isUlt: boolean
  canClank: boolean
  centerX: number
  centerY: number
}

export interface ClankDecision {
  suppressedIndices: Set<number>
  clankSparks: Array<{
    fighterA: FighterId
    fighterB: FighterId
    x: number
    y: number
    reboundMsA: number
    reboundMsB: number
  }>
}

/**
 * 地面近戰武器互抵與高傷壓制判定器（Weapon Clank & Priority Override）：
 * - 同幀兩方皆為地面近戰 Hitbox（非抓投／非大招）對撞時：
 *   - 傷害差 <= 9.0%：雙方同時抵消並陷入彈刀硬直（10 + 對方傷害 * 0.45 幀，上限 22 幀）
 *   - 傷害差 > 9.0%：高傷招式直接壓過低傷招式繼續命中
 * - 空中招式不參與 Clank，照常形成相殺（Trade）
 */
export class WeaponClankAndReboundResolver {
  public readonly CLANK_DAMAGE_DIFF_LIMIT = 9.0
  private readonly _suppressed = new Set<number>()
  private readonly _sparks: ClankDecision['clankSparks'] = []
  private readonly _decision: ClankDecision = {
    suppressedIndices: this._suppressed,
    clankSparks: this._sparks,
  }

  public resolveSimultaneousHits(hits: readonly ClankCandidateHit[]): ClankDecision {
    this._suppressed.clear()
    this._sparks.length = 0

    for (let i = 0; i < hits.length; i++) {
      if (this._suppressed.has(i)) continue
      const a = hits[i]
      if (!a.isGroundedMelee || a.isGrabOrCommandGrab || a.isUlt || !a.canClank) continue

      for (let j = i + 1; j < hits.length; j++) {
        if (this._suppressed.has(j)) continue
        const b = hits[j]
        if (b.attId !== a.tgtId || b.tgtId !== a.attId) continue
        if (!b.isGroundedMelee || b.isGrabOrCommandGrab || b.isUlt || !b.canClank) continue

        const diff = a.damage - b.damage
        if (Math.abs(diff) <= this.CLANK_DAMAGE_DIFF_LIMIT) {
          // 傷害差在 9% 內 -> 雙方彈刀抵消！
          this._suppressed.add(i)
          this._suppressed.add(j)
          const framesA = Math.min(22, Math.round(10 + b.damage * 0.45))
          const framesB = Math.min(22, Math.round(10 + a.damage * 0.45))
          this._sparks.push({
            fighterA: a.attId,
            fighterB: b.attId,
            x: (a.centerX + b.centerX) * 0.5,
            y: (a.centerY + b.centerY) * 0.5,
            reboundMsA: framesA * (1000 / 60),
            reboundMsB: framesB * (1000 / 60),
          })
          break
        } else if (diff > this.CLANK_DAMAGE_DIFF_LIMIT) {
          this._suppressed.add(j)
        } else {
          this._suppressed.add(i)
          break
        }
      }
    }

    return this._decision
  }
}

export const weaponClankResolver = new WeaponClankAndReboundResolver()
