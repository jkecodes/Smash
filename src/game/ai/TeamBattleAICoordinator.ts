import type { FighterId } from '../types'

export interface TeamCombatantSnapshot {
  id: FighterId
  teamId: number
  posX: number
  posY: number
  velX: number
  velY: number
  damagePercent: number
  stocks: number
  isDead: boolean
  isGrounded: boolean
  isGrabbedByOpponent: boolean
  isShieldBrokenOrStunned: boolean
  isRecoveringOffstage: boolean
  currentTargetId: FighterId | null
}

export interface TeamAIDirective {
  overrideTargetId: FighterId | null
  suppressHeavyAndProjectileMoves: boolean
  shouldWakeUpTeammateId: FighterId | null
  flankTargetX: number | null
  avoidLedgeSideSign: -1 | 0 | 1
}

/**
 * 團隊模式協作覆寫層（Zero-Allocation）：
 * 處理隊友被抓救援、破盾/凍結打醒、懸崖衝突避讓、友軍誤傷過濾與二打一夾擊站位。
 */
export class TeamBattleAICoordinator {
  private readonly _directive: TeamAIDirective = {
    overrideTargetId: null,
    suppressHeavyAndProjectileMoves: false,
    shouldWakeUpTeammateId: null,
    flankTargetX: null,
    avoidLedgeSideSign: 0,
  }

  public evaluate(
    self: TeamCombatantSnapshot,
    allCombatants: readonly TeamCombatantSnapshot[],
    cpuLevel: number,
    teamAttackEnabled: boolean,
    stageHalfWidth: number,
  ): TeamAIDirective {
    this._directive.overrideTargetId = null
    this._directive.suppressHeavyAndProjectileMoves = false
    this._directive.shouldWakeUpTeammateId = null
    this._directive.flankTargetX = null
    this._directive.avoidLedgeSideSign = 0

    if (cpuLevel <= 3) return this._directive

    let closestTeammate: TeamCombatantSnapshot | null = null
    let minTeammateDist = Infinity

    for (let i = 0; i < allCombatants.length; i++) {
      const other = allCombatants[i]
      if (other.id === self.id || other.isDead || other.teamId !== self.teamId) continue

      const dx = other.posX - self.posX
      const dy = other.posY - self.posY
      const dist = Math.hypot(dx, dy)

      if (dist < minTeammateDist) {
        minTeammateDist = dist
        closestTeammate = other
      }

      if (other.isRecoveringOffstage && Math.abs(other.posX) >= stageHalfWidth - 0.8) {
        this._directive.avoidLedgeSideSign = other.posX > 0 ? 1 : -1
      }

      if (teamAttackEnabled && dist < 2.6 && Math.abs(dy) < 1.3) {
        this._directive.suppressHeavyAndProjectileMoves = true
      }

      if (teamAttackEnabled && cpuLevel >= 6 && other.isShieldBrokenOrStunned && dist < 3.8) {
        this._directive.shouldWakeUpTeammateId = other.id
        this._directive.overrideTargetId = other.id
        return this._directive
      }

      if (cpuLevel >= 5 && other.isGrabbedByOpponent && dist < 5.0) {
        const captorId = this.findNearestEnemyTo(other, allCombatants)
        if (captorId !== null) {
          this._directive.overrideTargetId = captorId
          return this._directive
        }
      }
    }

    if (
      cpuLevel >= 7 &&
      closestTeammate !== null &&
      self.currentTargetId !== null &&
      closestTeammate.currentTargetId === self.currentTargetId
    ) {
      const target = this.findCombatantById(self.currentTargetId, allCombatants)
      if (target && !target.isDead) {
        const teammateSide = Math.sign(closestTeammate.posX - target.posX) || 1
        const desiredFlankSide = -teammateSide
        const bound = Math.max(0.8, stageHalfWidth - 0.6)
        this._directive.flankTargetX = Math.max(-bound, Math.min(bound, target.posX + desiredFlankSide * 1.65))
      }
    }

    return this._directive
  }

  private findNearestEnemyTo(
    anchor: TeamCombatantSnapshot,
    allCombatants: readonly TeamCombatantSnapshot[],
  ): FighterId | null {
    let bestId: FighterId | null = null
    let bestDistSq = 4.0
    for (let i = 0; i < allCombatants.length; i++) {
      const c = allCombatants[i]
      if (c.isDead || c.teamId === anchor.teamId) continue
      const dx = c.posX - anchor.posX
      const dy = c.posY - anchor.posY
      const dSq = dx * dx + dy * dy
      if (dSq < bestDistSq) {
        bestDistSq = dSq
        bestId = c.id
      }
    }
    return bestId
  }

  private findCombatantById(
    id: FighterId,
    allCombatants: readonly TeamCombatantSnapshot[],
  ): TeamCombatantSnapshot | null {
    for (let i = 0; i < allCombatants.length; i++) {
      if (allCombatants[i].id === id) return allCombatants[i]
    }
    return null
  }
}

export const teamBattleCoordinator = new TeamBattleAICoordinator()
