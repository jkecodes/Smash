import type { FighterId } from '../types'

export type ScoreMatchTacticalPosture =
  | 'BALANCED_SKIRMISH'
  | 'HUNT_KILL_TARGET'
  | 'ESCORT_HIGH_PERCENT'
  | 'STALL_PROTECT_LEAD'
  | 'DESPERATE_ALL_IN'

export interface ScoreCombatantView {
  id: FighterId
  teamId: number
  posX: number
  posY: number
  damagePercent: number
  isDead: boolean
  isInHitstunOrTumble: boolean
  lastHitByTeamId: number | null
}

export interface TeamScoreAIDirective {
  posture: ScoreMatchTacticalPosture
  priorityTargetId: FighterId | null
  preferKillMovesOverCombos: boolean
  enforceStrictSelfPreservation: boolean
  evadeDirectionSign: -1 | 0 | 1
}

/**
 * 團隊限時擊墜數競賽協調器（Zero-Allocation）：
 * 優先搶殺高傷對手、護衛 >=115% 高風險隊友、倒數 15 秒依領先/落後切換拖時間或 All-In。
 */
export class TeamScoreMatchAICoordinator {
  private readonly _directive: TeamScoreAIDirective = {
    posture: 'BALANCED_SKIRMISH',
    priorityTargetId: null,
    preferKillMovesOverCombos: false,
    enforceStrictSelfPreservation: true,
    evadeDirectionSign: 0,
  }

  public evaluate(
    self: ScoreCombatantView,
    allCombatants: readonly ScoreCombatantView[],
    cpuLevel: number,
    remainingMatchSeconds: number,
    teamScoreDiff: number,
  ): TeamScoreAIDirective {
    this._directive.posture = 'BALANCED_SKIRMISH'
    this._directive.priorityTargetId = null
    this._directive.preferKillMovesOverCombos = false
    this._directive.enforceStrictSelfPreservation = true
    this._directive.evadeDirectionSign = 0

    if (cpuLevel <= 3) return this._directive

    if (remainingMatchSeconds > 0 && remainingMatchSeconds <= 15.0 && cpuLevel >= 6) {
      if (teamScoreDiff >= 2 || (teamScoreDiff === 1 && self.damagePercent >= 95)) {
        this._directive.posture = 'STALL_PROTECT_LEAD'
        this._directive.evadeDirectionSign = this.computeBestEvadeDirection(self, allCombatants)
        return this._directive
      }
      if (teamScoreDiff < 0) {
        this._directive.posture = 'DESPERATE_ALL_IN'
        this._directive.preferKillMovesOverCombos = true
        this._directive.priorityTargetId = this.findHighestPercentEnemyId(self, allCombatants)
        return this._directive
      }
    }

    let bestKillEnemy: ScoreCombatantView | null = null
    let highestEnemyScore = -1e9
    let endangeredTeammate: ScoreCombatantView | null = null
    let highestTeammateDamage = 0

    for (let i = 0; i < allCombatants.length; i++) {
      const c = allCombatants[i]
      if (c.id === self.id || c.isDead) continue
      const dist = Math.hypot(c.posX - self.posX, c.posY - self.posY)

      if (c.teamId !== self.teamId) {
        let killValue = c.damagePercent - dist * 4.5
        if (c.isInHitstunOrTumble && c.damagePercent >= 85) killValue += 30
        if (killValue > highestEnemyScore) {
          highestEnemyScore = killValue
          bestKillEnemy = c
        }
      } else if (c.damagePercent >= 115 && c.damagePercent > highestTeammateDamage && dist < 6.5) {
        highestTeammateDamage = c.damagePercent
        endangeredTeammate = c
      }
    }

    if (bestKillEnemy !== null && bestKillEnemy.damagePercent >= 95 && cpuLevel >= 5) {
      this._directive.posture = 'HUNT_KILL_TARGET'
      this._directive.priorityTargetId = bestKillEnemy.id
      this._directive.preferKillMovesOverCombos = true
      return this._directive
    }

    if (endangeredTeammate !== null && self.damagePercent < 70 && cpuLevel >= 7) {
      const threatEnemyId = this.findClosestEnemyToAnchor(endangeredTeammate, allCombatants)
      if (threatEnemyId !== null) {
        this._directive.posture = 'ESCORT_HIGH_PERCENT'
        this._directive.priorityTargetId = threatEnemyId
        return this._directive
      }
    }

    if (bestKillEnemy !== null) {
      this._directive.priorityTargetId = bestKillEnemy.id
      this._directive.preferKillMovesOverCombos = bestKillEnemy.damagePercent >= 85
    }

    return this._directive
  }

  private findHighestPercentEnemyId(
    self: ScoreCombatantView,
    allCombatants: readonly ScoreCombatantView[],
  ): FighterId | null {
    let bestId: FighterId | null = null
    let maxPct = -1
    for (let i = 0; i < allCombatants.length; i++) {
      const c = allCombatants[i]
      if (!c.isDead && c.teamId !== self.teamId && c.damagePercent > maxPct) {
        maxPct = c.damagePercent
        bestId = c.id
      }
    }
    return bestId
  }

  private findClosestEnemyToAnchor(
    anchor: ScoreCombatantView,
    allCombatants: readonly ScoreCombatantView[],
  ): FighterId | null {
    let bestId: FighterId | null = null
    let minDistSq = 12.25
    for (let i = 0; i < allCombatants.length; i++) {
      const c = allCombatants[i]
      if (c.isDead || c.teamId === anchor.teamId) continue
      const dx = c.posX - anchor.posX
      const dy = c.posY - anchor.posY
      const dSq = dx * dx + dy * dy
      if (dSq < minDistSq) {
        minDistSq = dSq
        bestId = c.id
      }
    }
    return bestId
  }

  private computeBestEvadeDirection(
    self: ScoreCombatantView,
    allCombatants: readonly ScoreCombatantView[],
  ): -1 | 0 | 1 {
    let enemyCenterX = 0
    let enemyCount = 0
    for (let i = 0; i < allCombatants.length; i++) {
      const c = allCombatants[i]
      if (!c.isDead && c.teamId !== self.teamId) {
        enemyCenterX += c.posX
        enemyCount++
      }
    }
    if (enemyCount === 0) return 0
    enemyCenterX /= enemyCount
    return self.posX >= enemyCenterX ? 1 : -1
  }
}

export const teamScoreCoordinator = new TeamScoreMatchAICoordinator()
