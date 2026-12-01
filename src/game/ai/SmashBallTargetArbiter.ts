import type { FighterId } from '../types'

export interface AISmashBallCandidate {
  fighterId: FighterId
  teamId: number
  isCpu: boolean
  cpuLevel: number
  posX: number
  posY: number
  isDead: boolean
  isRecoveringOffstage: boolean
  hitstunFrames: number
}

/**
 * 大招球去擁擠化仲裁器（Zero-Allocation）：
 * - 團隊戰每隊最多派 1 名離球最近的 CPU 搶球
 * - 個人混戰全場最多派 2 名（殘血 <= 35% 時放寬至 3 名）CPU 搶球
 * - 滿血只吸引 <= 4.0 單位內的近距離角色；殘血才吸引至 7.5 單位
 */
export class SmashBallTargetArbiter {
  private readonly authorizedChaserIds = new Set<FighterId>()
  private readonly scoredPool: Array<{ id: FighterId; teamId: number; score: number }> = []
  private readonly teamQuotaUsed = new Map<number, number>()

  public reset(): void {
    this.authorizedChaserIds.clear()
    this.teamQuotaUsed.clear()
  }

  public updateAssignments(
    smashBallActive: boolean,
    ballX: number,
    ballY: number,
    smashBallHpRatio: number,
    combatants: readonly AISmashBallCandidate[],
    isTeamBattle: boolean,
    combatantCount = combatants.length,
  ): ReadonlySet<FighterId> {
    this.authorizedChaserIds.clear()
    if (!smashBallActive) return this.authorizedChaserIds

    const n = Math.min(combatantCount, combatants.length)
    while (this.scoredPool.length < n) {
      this.scoredPool.push({ id: 'p1', teamId: -1, score: -Infinity })
    }

    const maxEngageDist = smashBallHpRatio <= 0.4 ? 7.5 : 4.0
    let validCount = 0

    for (let i = 0; i < n; i++) {
      const c = combatants[i]
      if (!c.isCpu || c.isDead || c.isRecoveringOffstage || c.hitstunFrames > 0) continue

      const dx = ballX - c.posX
      const dy = ballY - (c.posY + 0.9)
      const dist = Math.hypot(dx, dy)
      if (dist > maxEngageDist) continue

      const desperationBonus = smashBallHpRatio <= 0.35 && c.cpuLevel >= 6 ? 2.5 : 0
      const entry = this.scoredPool[validCount++]
      entry.id = c.fighterId
      entry.teamId = c.teamId
      entry.score = -dist + desperationBonus
    }

    if (validCount === 0) return this.authorizedChaserIds

    for (let i = 0; i < validCount - 1; i++) {
      let maxIdx = i
      for (let j = i + 1; j < validCount; j++) {
        if (this.scoredPool[j].score > this.scoredPool[maxIdx].score) maxIdx = j
      }
      if (maxIdx !== i) {
        const tmpId = this.scoredPool[i].id
        const tmpTeam = this.scoredPool[i].teamId
        const tmpScore = this.scoredPool[i].score
        this.scoredPool[i].id = this.scoredPool[maxIdx].id
        this.scoredPool[i].teamId = this.scoredPool[maxIdx].teamId
        this.scoredPool[i].score = this.scoredPool[maxIdx].score
        this.scoredPool[maxIdx].id = tmpId
        this.scoredPool[maxIdx].teamId = tmpTeam
        this.scoredPool[maxIdx].score = tmpScore
      }
    }

    if (isTeamBattle) {
      this.teamQuotaUsed.clear()
      for (let i = 0; i < validCount; i++) {
        const item = this.scoredPool[i]
        const used = this.teamQuotaUsed.get(item.teamId) ?? 0
        if (used < 1) {
          this.teamQuotaUsed.set(item.teamId, used + 1)
          this.authorizedChaserIds.add(item.id)
        }
      }
    } else {
      const maxGlobalChasers = smashBallHpRatio <= 0.35 ? 3 : 2
      const limit = Math.min(validCount, maxGlobalChasers)
      for (let i = 0; i < limit; i++) {
        this.authorizedChaserIds.add(this.scoredPool[i].id)
      }
    }

    return this.authorizedChaserIds
  }

  public isAuthorizedToChaseBall(fighterId: FighterId): boolean {
    return this.authorizedChaserIds.has(fighterId)
  }
}

export const smashBallArbiter = new SmashBallTargetArbiter()
