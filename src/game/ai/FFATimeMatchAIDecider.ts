import type { FighterId } from '../types'

export type FFATimePosture =
  | 'OPPORTUNISTIC_SKIRMISH'
  | 'STEAL_HIGH_PERCENT_KO'
  | 'HUNT_SCORE_LEADER'
  | 'AVOID_CROWD_SURVIVE'

export interface FFACombatantView {
  id: FighterId
  posX: number
  posY: number
  damagePercent: number
  netScore: number
  isDead: boolean
  isInHitstunOrTumble: boolean
}

export interface FFATimeAIDirective {
  posture: FFATimePosture
  targetFighterId: FighterId | null
  allowEnteringCrowdedBrawl: boolean
  prioritizeKillMoves: boolean
  safeEvadeSign: -1 | 0 | 1
}

/**
 * 個人混戰計時賽決策器（Zero-Allocation）：
 * 支援漁翁得利搶殘血頭、擁擠混戰迴避、殘局鎖定領先者、高傷保分游擊。
 */
export class FFATimeMatchAIDecider {
  private readonly _directive: FFATimeAIDirective = {
    posture: 'OPPORTUNISTIC_SKIRMISH',
    targetFighterId: null,
    allowEnteringCrowdedBrawl: true,
    prioritizeKillMoves: false,
    safeEvadeSign: 0,
  }

  public evaluate(
    self: FFACombatantView,
    allCombatants: readonly FFACombatantView[],
    cpuLevel: number,
    remainingMatchSeconds: number,
  ): FFATimeAIDirective {
    this._directive.posture = 'OPPORTUNISTIC_SKIRMISH'
    this._directive.targetFighterId = null
    this._directive.allowEnteringCrowdedBrawl = true
    this._directive.prioritizeKillMoves = false
    this._directive.safeEvadeSign = 0

    let leaderId: FighterId | null = null
    let highestNetScore = -Infinity
    let secondHighestScore = -Infinity
    let crowdSumX = 0
    let aliveEnemyCount = 0

    for (let i = 0; i < allCombatants.length; i++) {
      const c = allCombatants[i]
      if (c.isDead) continue

      if (c.netScore > highestNetScore) {
        secondHighestScore = highestNetScore
        highestNetScore = c.netScore
        leaderId = c.id
      } else if (c.netScore > secondHighestScore) {
        secondHighestScore = c.netScore
      }

      if (c.id !== self.id) {
        crowdSumX += c.posX
        aliveEnemyCount++
      }
    }

    if (aliveEnemyCount === 0) return this._directive

    const crowdCenterX = crowdSumX / aliveEnemyCount
    const isSelfLeadingByWideMargin = leaderId === self.id && highestNetScore - secondHighestScore >= 2
    const isEndgame = remainingMatchSeconds > 0 && remainingMatchSeconds <= 20.0

    if (cpuLevel >= 6 && (self.damagePercent >= 120 || (isEndgame && isSelfLeadingByWideMargin))) {
      this._directive.posture = 'AVOID_CROWD_SURVIVE'
      this._directive.allowEnteringCrowdedBrawl = false
      this._directive.safeEvadeSign = self.posX >= crowdCenterX ? 1 : -1
      this._directive.targetFighterId = this.findMostIsolatedEnemyId(self, allCombatants)
      return this._directive
    }

    let bestTarget: FFACombatantView | null = null
    let bestScore = -Infinity

    for (let i = 0; i < allCombatants.length; i++) {
      const candidate = allCombatants[i]
      if (candidate.id === self.id || candidate.isDead) continue

      const distToSelf = Math.hypot(candidate.posX - self.posX, candidate.posY - self.posY)
      const nearbyOthers = this.countOtherEnemiesNear(candidate, self.id, allCombatants, 2.5)

      let targetUtility = candidate.damagePercent * 1.15 - distToSelf * 5.0
      if (candidate.damagePercent >= 95) targetUtility += 35
      if (candidate.isInHitstunOrTumble && candidate.damagePercent >= 80) targetUtility += 25
      if (nearbyOthers >= 2 && candidate.damagePercent < 85) targetUtility -= 30
      if (isEndgame && leaderId === candidate.id && self.netScore < highestNetScore) targetUtility += 45

      if (targetUtility > bestScore) {
        bestScore = targetUtility
        bestTarget = candidate
      }
    }

    if (bestTarget !== null) {
      this._directive.targetFighterId = bestTarget.id
      this._directive.prioritizeKillMoves = bestTarget.damagePercent >= 85
      if (isEndgame && bestTarget.id === leaderId && self.netScore < highestNetScore) {
        this._directive.posture = 'HUNT_SCORE_LEADER'
      } else if (bestTarget.damagePercent >= 95) {
        this._directive.posture = 'STEAL_HIGH_PERCENT_KO'
      }
    }

    return this._directive
  }

  private countOtherEnemiesNear(
    target: FFACombatantView,
    selfId: FighterId,
    allCombatants: readonly FFACombatantView[],
    radius: number,
  ): number {
    let count = 0
    const rSq = radius * radius
    for (let i = 0; i < allCombatants.length; i++) {
      const c = allCombatants[i]
      if (c.id === target.id || c.id === selfId || c.isDead) continue
      const dx = c.posX - target.posX
      const dy = c.posY - target.posY
      if (dx * dx + dy * dy <= rSq) count++
    }
    return count
  }

  private findMostIsolatedEnemyId(
    self: FFACombatantView,
    allCombatants: readonly FFACombatantView[],
  ): FighterId | null {
    let bestId: FighterId | null = null
    let bestIsolationScore = -Infinity
    for (let i = 0; i < allCombatants.length; i++) {
      const c = allCombatants[i]
      if (c.id === self.id || c.isDead) continue
      const distToSelf = Math.hypot(c.posX - self.posX, c.posY - self.posY)
      const crowdCount = this.countOtherEnemiesNear(c, self.id, allCombatants, 3.0)
      const score = -crowdCount * 25 - distToSelf * 3.0
      if (score > bestIsolationScore) {
        bestIsolationScore = score
        bestId = c.id
      }
    }
    return bestId
  }
}

export const ffaTimeDecider = new FFATimeMatchAIDecider()
