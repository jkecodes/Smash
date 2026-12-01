import type { FighterId } from '../types'

export type UltimatePhase =
  | 'NONE'
  | 'SUPER_FREEZE'
  | 'ACTIVE_REALTIME'
  | 'CINEMATIC_LOCK'

export interface UltimateGlobalState {
  phase: UltimatePhase
  casterId: FighterId | null
  remainingFreezeFrames: number
  capturedVictimIds: Set<FighterId>
}

/**
 * 大招時間凍結與狀態仲裁器（Super Freeze / Active Realtime / Cinematic Lock）：
 * 區分特寫暗轉凍結期與實戰判定期，確保其他玩家在大招特寫期間能預先輸入閃避緩衝，
 * 並在暗轉結束瞬間於第一幀執行閃避、跳躍或互相干擾。
 */
export class UltimateTimeArbiter {
  public readonly state: UltimateGlobalState = {
    phase: 'NONE',
    casterId: null,
    remainingFreezeFrames: 0,
    capturedVictimIds: new Set<FighterId>(),
  }

  public triggerSuperFreeze(casterId: FighterId, freezeFrames = 35) {
    this.state.phase = 'SUPER_FREEZE'
    this.state.casterId = casterId
    this.state.remainingFreezeFrames = freezeFrames
    this.state.capturedVictimIds.clear()
  }

  public enterActiveRealtime(casterId: FighterId) {
    this.state.phase = 'ACTIVE_REALTIME'
    this.state.casterId = casterId
    this.state.remainingFreezeFrames = 0
    this.state.capturedVictimIds.clear()
  }

  public enterCinematicCapture(casterId: FighterId, victimIds: readonly FighterId[] = []) {
    this.state.phase = 'CINEMATIC_LOCK'
    this.state.casterId = casterId
    this.state.remainingFreezeFrames = 0
    this.state.capturedVictimIds.clear()
    for (let i = 0; i < victimIds.length; i++) {
      this.state.capturedVictimIds.add(victimIds[i])
    }
  }

  public endUltimate() {
    this.state.phase = 'NONE'
    this.state.casterId = null
    this.state.remainingFreezeFrames = 0
    this.state.capturedVictimIds.clear()
  }

  public updateRawTime(rawDelta: number) {
    if (this.state.phase !== 'SUPER_FREEZE') return
    this.state.remainingFreezeFrames -= rawDelta * 60
    if (this.state.remainingFreezeFrames <= 0) {
      this.state.remainingFreezeFrames = 0
      this.state.phase = 'ACTIVE_REALTIME'
    }
  }

  public getEffectiveDeltaForFighter(fighterId: FighterId, baseGameplayDelta: number): number {
    if (this.state.phase === 'NONE') return baseGameplayDelta
    if (this.state.phase === 'SUPER_FREEZE') return 0
    if (this.state.phase === 'ACTIVE_REALTIME') return baseGameplayDelta
    return fighterId === this.state.casterId ? baseGameplayDelta : 0
  }
}

export const ultimateArbiter = new UltimateTimeArbiter()
