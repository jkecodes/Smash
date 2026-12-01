import type { FighterId } from '../types'

export interface CounterStanceState {
  isActive: boolean
  elapsedFrames: number
  baseWindowFrames: number
  effectiveWindowFrames: number
  damageMultiplier: number
  minCounterDamage: number
  triggersSlowMoAura: boolean
  staleUseCount: number
  staleDecayTimerSec: number
}

export interface CounterTriggerOutcome {
  didCounterTrigger: boolean
  reflectedDamage: number
  reflectedKnockbackScale: number
  activateSlowMoFrames: number
}

/**
 * 當身反擊與視界慢動作（Counter / Witch Time）狀態機：
 * - 連續頻繁開啟當身會縮短有效反擊視窗（由 20 幀遞減至最低 10 幀）
 * - 抓投／指令投完全無視反擊架勢
 * - 可觸發基於對手來襲傷害倍率（預設 1.25x）的反擊或魔女時間局部減速領域
 */
export class CounterAndWitchTimeController {
  private readonly states = new Map<FighterId, CounterStanceState>()
  private readonly _outcome: CounterTriggerOutcome = {
    didCounterTrigger: false,
    reflectedDamage: 0,
    reflectedKnockbackScale: 1.25,
    activateSlowMoFrames: 0,
  }

  public startCounterStance(
    fighterId: FighterId,
    windowFrames = 20,
    damageMultiplier = 1.25,
    minCounterDamage = 10.0,
    triggersSlowMoAura = false,
  ): number {
    const prev = this.states.get(fighterId)
    const staleCount = prev ? Math.min(4, prev.staleUseCount + 1) : 0
    const effectiveFrames = Math.max(10, windowFrames - staleCount * 2.5)

    this.states.set(fighterId, {
      isActive: true,
      elapsedFrames: 0,
      baseWindowFrames: windowFrames,
      effectiveWindowFrames: effectiveFrames,
      damageMultiplier,
      minCounterDamage,
      triggersSlowMoAura,
      staleUseCount: staleCount,
      staleDecayTimerSec: 4.5,
    })
    return effectiveFrames
  }

  public isStanceActive(fighterId: FighterId): boolean {
    const st = this.states.get(fighterId)
    return !!st && st.isActive && st.elapsedFrames < st.effectiveWindowFrames
  }

  public endStance(fighterId: FighterId): void {
    const st = this.states.get(fighterId)
    if (st) st.isActive = false
  }

  public tryInterceptHit(
    defenderId: FighterId,
    incomingDamage: number,
    isGrabOrCommandGrab: boolean,
  ): CounterTriggerOutcome {
    this._outcome.didCounterTrigger = false
    this._outcome.activateSlowMoFrames = 0

    if (isGrabOrCommandGrab) return this._outcome

    const st = this.states.get(defenderId)
    if (!st || !st.isActive || st.elapsedFrames >= st.effectiveWindowFrames) return this._outcome

    st.isActive = false
    this._outcome.didCounterTrigger = true
    this._outcome.reflectedDamage = Math.max(
      st.minCounterDamage,
      incomingDamage * st.damageMultiplier,
    )
    this._outcome.reflectedKnockbackScale = st.damageMultiplier

    if (st.triggersSlowMoAura) {
      this._outcome.activateSlowMoFrames = Math.min(220, Math.round(110 + incomingDamage * 3.5))
    }

    return this._outcome
  }

  public resetFighter(fighterId: FighterId): void {
    this.states.delete(fighterId)
  }

  public resetAll(): void {
    this.states.clear()
  }

  public update(gameplayDelta: number): void {
    if (gameplayDelta <= 0 || this.states.size === 0) return
    const frameStep = gameplayDelta * 60

    for (const [id, st] of this.states.entries()) {
      if (st.isActive) {
        st.elapsedFrames += frameStep
        if (st.elapsedFrames >= st.effectiveWindowFrames) {
          st.isActive = false
        }
      } else if (st.staleUseCount > 0) {
        st.staleDecayTimerSec -= gameplayDelta
        if (st.staleDecayTimerSec <= 0) {
          st.staleUseCount = Math.max(0, st.staleUseCount - 1)
          st.staleDecayTimerSec = 3.0
        }
        if (st.staleUseCount === 0) {
          this.states.delete(id)
        }
      }
    }
  }
}

export const counterAndWitchTime = new CounterAndWitchTimeController()
