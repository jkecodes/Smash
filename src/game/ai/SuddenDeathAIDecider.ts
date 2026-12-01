export type SuddenDeathActionMode =
  | 'ZONE_WITH_PROJECTILE'
  | 'BAIT_AND_FAST_PUNISH'
  | 'ANTI_GRAB_ESCAPE'
  | 'DODGE_BOMB_RAIN'

export interface FallingBombHazard {
  posX: number
  posY: number
  velY: number
  explosionRadius: number
  isExplodingOrArmed: boolean
}

export interface SuddenDeathAIContext {
  cpuLevel: number
  selfX: number
  selfY: number
  selfIsGrounded: boolean
  selfIsShielding: boolean
  selfHasProjectile: boolean
  selfFastestMoveStartupFrames: number

  targetX: number
  targetY: number
  targetIsApproachingFast: boolean
  targetIsAttacking: boolean
  targetEndlagFrames: number

  suddenDeathElapsedSec: number
  stageHalfWidth: number
  activeBombs: readonly FallingBombHazard[]
}

export interface SuddenDeathAIDirective {
  mode: SuddenDeathActionMode
  desiredX: number
  pressShieldOrDodge: boolean
  recommendedMove: 'FAST_TILT_OR_JAB' | 'NEUTRAL_PROJECTILE' | 'GRAB' | 'FAST_OOS_PUNISH' | 'NONE'
  banSlowHeavyMoves: boolean
}

const clampX = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v))

/**
 * Sudden Death（300% 一擊必殺驟死賽）AI 決策器（Zero-Allocation）：
 * 禁用慢前搖重擊，優先快幀起手、彈幕壓制、反盾抓閃避，並躲避 20 秒後的天降炸彈雨。
 */
export class SuddenDeathAIDecider {
  private readonly _directive: SuddenDeathAIDirective = {
    mode: 'BAIT_AND_FAST_PUNISH',
    desiredX: 0,
    pressShieldOrDodge: false,
    recommendedMove: 'NONE',
    banSlowHeavyMoves: true,
  }

  public evaluate(ctx: SuddenDeathAIContext): SuddenDeathAIDirective {
    this._directive.mode = 'BAIT_AND_FAST_PUNISH'
    this._directive.desiredX = ctx.selfX
    this._directive.pressShieldOrDodge = false
    this._directive.recommendedMove = 'NONE'
    this._directive.banSlowHeavyMoves = true

    const dangerBomb = this.findMostImmediateBombThreat(ctx.selfX, ctx.selfY, ctx.activeBombs)
    if (dangerBomb !== null && ctx.cpuLevel >= 4) {
      this._directive.mode = 'DODGE_BOMB_RAIN'
      const awaySign = ctx.selfX >= dangerBomb.posX ? 1 : -1
      this._directive.desiredX = clampX(
        dangerBomb.posX + awaySign * (dangerBomb.explosionRadius + 1.2),
        -ctx.stageHalfWidth + 0.8,
        ctx.stageHalfWidth - 0.8,
      )
      const distToBomb = Math.hypot(ctx.selfX - dangerBomb.posX, ctx.selfY - dangerBomb.posY)
      if (ctx.cpuLevel >= 7 && distToBomb < dangerBomb.explosionRadius * 0.95) {
        this._directive.pressShieldOrDodge = true
      }
      return this._directive
    }

    const dxToTarget = ctx.targetX - ctx.selfX
    const absDx = Math.abs(dxToTarget)
    const dyToTarget = Math.abs(ctx.targetY - ctx.selfY)
    const awayFromEnemySign = dxToTarget >= 0 ? -1 : 1

    if (
      absDx <= 2.2 &&
      dyToTarget <= 1.2 &&
      ctx.targetEndlagFrames >= ctx.selfFastestMoveStartupFrames &&
      ctx.cpuLevel >= 5
    ) {
      this._directive.mode = 'BAIT_AND_FAST_PUNISH'
      this._directive.desiredX = ctx.targetX
      this._directive.recommendedMove = absDx <= 1.35 ? 'GRAB' : 'FAST_TILT_OR_JAB'
      return this._directive
    }

    if (absDx <= 1.9 && dyToTarget <= 1.1 && ctx.targetIsApproachingFast && ctx.cpuLevel >= 6) {
      this._directive.mode = 'ANTI_GRAB_ESCAPE'
      if (ctx.targetIsAttacking) {
        this._directive.pressShieldOrDodge = true
        this._directive.recommendedMove = 'FAST_OOS_PUNISH'
      } else {
        this._directive.desiredX = clampX(
          ctx.selfX + awayFromEnemySign * 1.4,
          -ctx.stageHalfWidth + 0.8,
          ctx.stageHalfWidth - 0.8,
        )
        this._directive.recommendedMove = 'FAST_TILT_OR_JAB'
      }
      return this._directive
    }

    if (ctx.selfHasProjectile && absDx >= 3.2 && ctx.cpuLevel >= 5) {
      this._directive.mode = 'ZONE_WITH_PROJECTILE'
      this._directive.desiredX = clampX(
        ctx.selfX + awayFromEnemySign * 0.8,
        -ctx.stageHalfWidth + 1.2,
        ctx.stageHalfWidth - 1.2,
      )
      this._directive.recommendedMove = 'NEUTRAL_PROJECTILE'
      return this._directive
    }

    const idealSpacingDist = 2.6
    this._directive.desiredX = clampX(
      ctx.targetX + awayFromEnemySign * idealSpacingDist,
      -ctx.stageHalfWidth + 1.0,
      ctx.stageHalfWidth - 1.0,
    )
    return this._directive
  }

  private findMostImmediateBombThreat(
    selfX: number,
    selfY: number,
    bombs: readonly FallingBombHazard[],
  ): FallingBombHazard | null {
    let closestBomb: FallingBombHazard | null = null
    let minScore = Infinity
    for (let i = 0; i < bombs.length; i++) {
      const b = bombs[i]
      const predictedY = b.posY + b.velY * 0.35
      const dx = Math.abs(b.posX - selfX)
      const dy = Math.abs(predictedY - (selfY + 0.9))
      const dangerRadius = b.explosionRadius + 1.1
      if (dx <= dangerRadius && dy <= dangerRadius + 1.5) {
        const threatScore = dx + dy * 0.7
        if (threatScore < minScore) {
          minScore = threatScore
          closestBomb = b
        }
      }
    }
    return closestBomb
  }
}

export const suddenDeathDecider = new SuddenDeathAIDecider()
