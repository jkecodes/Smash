import { ALL_FIGHTER_IDS, type FighterId } from '../types'

export interface SmashChargeConfig {
  /** 達到最大傷害／擊飛倍率（1.4x）所需的蓄力幀數（預設 60 幀 = 1.0 秒） */
  fullPowerFrames: number
  /** 強制自動放開揮出的總蓄力上限幀數（預設 180 幀 = 3.0 秒） */
  autoReleaseMaxFrames: number
  /** 滿蓄力時的傷害與擊飛倍率上限（預設 1.4 倍） */
  maxChargeMultiplier: number
  /** 蓄力期間被打中時，承受額外擊飛的懲罰倍率（預設 1.2 倍） */
  vulnerableKnockbackMultiplier: number
}

export const DEFAULT_SMASH_CHARGE_CONFIG: SmashChargeConfig = {
  fullPowerFrames: 60,
  autoReleaseMaxFrames: 180,
  maxChargeMultiplier: 1.4,
  vulnerableKnockbackMultiplier: 1.2,
}

export interface SmashChargeStepResult {
  shouldRelease: boolean
  currentMultiplier: number
  isAtMaxPower: boolean
}

/**
 * 60Hz 零配置猛擊蓄力狀態機（SmashChargeState）：
 * - 0 ~ 60 幀線性蓄力成長至 1.4x 上限
 * - 60 ~ 180 幀保持 1.4x 最大威力憋招牽制（無法防禦取消），滿 180 幀立刻強制揮出
 * - 蓄力期間受擊直接中斷並承受 1.2x 擊飛懲罰
 */
export class SmashChargeState {
  public isCharging = false
  public heldFrames = 0
  public currentMultiplier = 1.0
  public isAtMaxPower = false

  private readonly stepOut: SmashChargeStepResult = {
    shouldRelease: false,
    currentMultiplier: 1.0,
    isAtMaxPower: false,
  }

  public beginCharge(): void {
    this.isCharging = true
    this.heldFrames = 0
    this.currentMultiplier = 1.0
    this.isAtMaxPower = false
  }

  public stepCharge(
    dt: number,
    isAttackButtonHeld: boolean,
    config: SmashChargeConfig = DEFAULT_SMASH_CHARGE_CONFIG,
  ): SmashChargeStepResult {
    if (!this.isCharging) {
      this.stepOut.shouldRelease = false
      this.stepOut.currentMultiplier = 1.0
      this.stepOut.isAtMaxPower = false
      return this.stepOut
    }

    this.heldFrames += Math.max(0, dt) * 60

    const powerRatio = Math.min(1.0, this.heldFrames / config.fullPowerFrames)
    const mult = 1.0 + (config.maxChargeMultiplier - 1.0) * powerRatio
    const atMax = this.heldFrames >= config.fullPowerFrames

    this.currentMultiplier = mult
    this.isAtMaxPower = atMax

    if (!isAttackButtonHeld || this.heldFrames >= config.autoReleaseMaxFrames) {
      this.isCharging = false
      this.stepOut.shouldRelease = true
      this.stepOut.currentMultiplier = mult
      this.stepOut.isAtMaxPower = atMax
      return this.stepOut
    }

    this.stepOut.shouldRelease = false
    this.stepOut.currentMultiplier = mult
    this.stepOut.isAtMaxPower = atMax
    return this.stepOut
  }

  public interruptByHit(config: SmashChargeConfig = DEFAULT_SMASH_CHARGE_CONFIG): number {
    if (!this.isCharging) return 1.0
    this.reset()
    return config.vulnerableKnockbackMultiplier
  }

  public reset(): void {
    this.isCharging = false
    this.heldFrames = 0
    this.currentMultiplier = 1.0
    this.isAtMaxPower = false
  }
}

export class SmashChargeController {
  private readonly states: Record<FighterId, SmashChargeState> = {
    p1: new SmashChargeState(),
    p2: new SmashChargeState(),
    p3: new SmashChargeState(),
    p4: new SmashChargeState(),
    p5: new SmashChargeState(),
    p6: new SmashChargeState(),
    p7: new SmashChargeState(),
    p8: new SmashChargeState(),
  }

  public getState(id: FighterId): SmashChargeState {
    return this.states[id]
  }

  public beginCharge(id: FighterId): void {
    this.states[id].beginCharge()
  }

  public stepCharge(
    id: FighterId,
    dt: number,
    isAttackButtonHeld: boolean,
    config: SmashChargeConfig = DEFAULT_SMASH_CHARGE_CONFIG,
  ): SmashChargeStepResult {
    return this.states[id].stepCharge(dt, isAttackButtonHeld, config)
  }

  public interruptByHit(
    id: FighterId,
    config: SmashChargeConfig = DEFAULT_SMASH_CHARGE_CONFIG,
  ): number {
    return this.states[id].interruptByHit(config)
  }

  public resetFighter(id: FighterId): void {
    this.states[id].reset()
  }

  public resetAll(): void {
    for (let i = 0; i < ALL_FIGHTER_IDS.length; i++) {
      this.states[ALL_FIGHTER_IDS[i]].reset()
    }
  }
}

export const smashChargeController = new SmashChargeController()
