import type { FighterId } from '../types'

export type CrowdControlStatusType = 'NONE' | 'BURY' | 'STUN_PARALYZE' | 'SLEEP'

export interface ActiveCrowdControlState {
  type: CrowdControlStatusType
  remainingFrames: number
  popOutVelocityY: number
}

export interface FreedFighterEvent {
  fighterId: FighterId
  type: Exclude<CrowdControlStatusType, 'NONE'>
  popOutVy: number
}

/**
 * 埋地／麻痺／睡眠異常狀態與連打掙脫控制器（Bury / Stun / Sleep & Mashing）：
 * - 持續幀數 = min(180, round(baseFrames + 對手% * 0.45))
 * - 受控期間連打按鍵或快速切換搖桿方向每次減少約 5 幀
 * - 受控期間吃到新攻擊時立刻解除異常並結算完整正常擊飛；自然時間結束若為埋地則小幅彈跳出土（vy = 5.8）
 */
export class BuryAndStunStatusController {
  private readonly states = new Map<FighterId, ActiveCrowdControlState>()

  public isControlled(fighterId: FighterId): boolean {
    const st = this.states.get(fighterId)
    return st !== undefined && st.type !== 'NONE' && st.remainingFrames > 0
  }

  public getStatusType(fighterId: FighterId): CrowdControlStatusType {
    const st = this.states.get(fighterId)
    return st && st.remainingFrames > 0 ? st.type : 'NONE'
  }

  public applyStatus(
    victimId: FighterId,
    type: Exclude<CrowdControlStatusType, 'NONE'>,
    victimDamagePercent: number,
    baseFrames = 35,
    percentScaling = 0.45,
  ): number {
    const totalFrames = Math.min(180, Math.max(18, Math.round(baseFrames + victimDamagePercent * percentScaling)))
    this.states.set(victimId, {
      type,
      remainingFrames: totalFrames,
      popOutVelocityY: type === 'BURY' ? 5.8 : 0,
    })
    return totalFrames
  }

  public registerMashInput(fighterId: FighterId, frameReductionPerInput = 5.0): boolean {
    const st = this.states.get(fighterId)
    if (!st || st.type === 'NONE') return false
    st.remainingFrames = Math.max(0, st.remainingFrames - frameReductionPerInput)
    return true
  }

  public breakStatusOnHit(victimId: FighterId): CrowdControlStatusType {
    const st = this.states.get(victimId)
    if (!st || st.type === 'NONE' || st.remainingFrames <= 0) return 'NONE'
    const prev = st.type
    this.states.delete(victimId)
    return prev
  }

  public resetFighter(fighterId: FighterId): void {
    this.states.delete(fighterId)
  }

  public resetAll(): void {
    this.states.clear()
  }

  public update(gameplayDelta: number, outFreedFighters: FreedFighterEvent[]): void {
    outFreedFighters.length = 0
    if (gameplayDelta <= 0 || this.states.size === 0) return

    const frameStep = gameplayDelta * 60
    for (const [id, st] of this.states.entries()) {
      st.remainingFrames -= frameStep
      if (st.remainingFrames <= 0) {
        if (st.type !== 'NONE') {
          outFreedFighters.push({ fighterId: id, type: st.type, popOutVy: st.popOutVelocityY })
        }
        this.states.delete(id)
      }
    }
  }
}

export const buryAndStunController = new BuryAndStunStatusController()
