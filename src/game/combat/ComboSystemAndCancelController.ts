/**
 * 60Hz 連段追蹤器、命中取消（Hit-Cancel）、落地自動取消（Auto-Cancel）與小跳空攻巨集控制器
 * 全程 Zero-Allocation 設計：熱迴圈重複使用既有 Map 實例，不產生每幀堆積垃圾。
 */

export interface ComboSequenceState {
  attackerId: string
  victimId: string
  hitCount: number
  totalDamage: number
  isTrueCombo: boolean
  displayHoldSec: number
}

export class ComboTracker {
  private readonly combosByVictim = new Map<string, ComboSequenceState>()

  private ensureState(victimId: string): ComboSequenceState {
    let state = this.combosByVictim.get(victimId)
    if (!state) {
      state = {
        attackerId: '',
        victimId,
        hitCount: 0,
        totalDamage: 0,
        isTrueCombo: false,
        displayHoldSec: 0,
      }
      this.combosByVictim.set(victimId, state)
    }
    return state
  }

  public onFighterHit(
    attackerId: string,
    victimId: string,
    damageDealt: number,
    victimWasInHitstun: boolean,
  ): ComboSequenceState {
    const state = this.ensureState(victimId)
    if (victimWasInHitstun && state.attackerId === attackerId && state.hitCount > 0) {
      state.hitCount += 1
      state.totalDamage += damageDealt
      state.isTrueCombo = true
    } else {
      state.attackerId = attackerId
      state.victimId = victimId
      state.hitCount = 1
      state.totalDamage = damageDealt
      state.isTrueCombo = true
    }
    state.displayHoldSec = 1.6
    return state
  }

  public update(dt: number, isVictimStillInHitstun: (victimId: string) => boolean): void {
    this.combosByVictim.forEach((state, victimId) => {
      if (state.hitCount <= 0) return
      if (!isVictimStillInHitstun(victimId)) {
        state.displayHoldSec -= dt
        if (state.displayHoldSec <= 0) {
          state.hitCount = 0
          state.totalDamage = 0
          state.attackerId = ''
          state.isTrueCombo = false
          state.displayHoldSec = 0
        }
      }
    })
  }

  public getComboForVictim(victimId: string): ComboSequenceState | null {
    const state = this.combosByVictim.get(victimId)
    if (!state || state.hitCount <= 0) return null
    return state
  }

  public getBestActiveComboForAttacker(attackerId: string): ComboSequenceState | null {
    let best: ComboSequenceState | null = null
    this.combosByVictim.forEach((state) => {
      if (state.hitCount > 0 && state.attackerId === attackerId) {
        if (!best || state.hitCount > best.hitCount) {
          best = state
        }
      }
    })
    return best
  }

  public clearVictim(victimId: string): void {
    const state = this.combosByVictim.get(victimId)
    if (!state) return
    state.hitCount = 0
    state.totalDamage = 0
    state.attackerId = ''
    state.isTrueCombo = false
    state.displayHoldSec = 0
  }

  public resetAll(): void {
    this.combosByVictim.forEach((state) => {
      state.hitCount = 0
      state.totalDamage = 0
      state.attackerId = ''
      state.isTrueCombo = false
      state.displayHoldSec = 0
    })
  }
}

export const comboTracker = new ComboTracker()

export interface CancelableMoveState {
  moveId: string
  currentFrame: number
  totalFrames: number
  hasConnectedHit: boolean
  hasConnectedShield: boolean
  allowHitCancel: boolean
  autoCancelAfterFrame: number
  landingLagFrames: number
}

export class MoveCancelController {
  public canCancelIntoNextJab(moveState: CancelableMoveState, isAttackPressed: boolean): boolean {
    if (moveState.moveId !== 'JAB_1' && moveState.moveId !== 'JAB_2') return false
    if (!moveState.hasConnectedHit && !moveState.hasConnectedShield) return false
    if (!moveState.allowHitCancel || !isAttackPressed) return false
    return moveState.currentFrame >= 4 && moveState.currentFrame <= 12
  }

  public resolveAerialLandingLag(moveState: CancelableMoveState, baseLandingLagFrames = 4): number {
    if (moveState.currentFrame <= 3 || moveState.currentFrame >= moveState.autoCancelAfterFrame) {
      return baseLandingLagFrames
    }
    return moveState.landingLagFrames
  }
}

export const moveCancelController = new MoveCancelController()

export type AerialDirection = 'NEUTRAL' | 'FORWARD' | 'BACK' | 'UP' | 'DOWN'

export class ShortHopAerialMacro {
  private lastJumpPressFrame = -999
  private lastAttackPressFrame = -999
  public pendingMacroAerial: AerialDirection | null = null
  public shortHopActive = false

  public onInputUpdate(
    currentFrame: number,
    isGrounded: boolean,
    jumpJustPressed: boolean,
    attackJustPressed: boolean,
    stickX: number,
    stickY: number,
    facingSign: 1 | -1,
  ): boolean {
    if (jumpJustPressed) this.lastJumpPressFrame = currentFrame
    if (attackJustPressed) this.lastAttackPressFrame = currentFrame

    if (
      isGrounded &&
      this.lastJumpPressFrame >= 0 &&
      this.lastAttackPressFrame >= 0 &&
      Math.abs(this.lastJumpPressFrame - this.lastAttackPressFrame) <= 3
    ) {
      this.shortHopActive = true
      if (stickY > 0.5) {
        this.pendingMacroAerial = 'UP'
      } else if (stickY < -0.5) {
        this.pendingMacroAerial = 'DOWN'
      } else if (stickX * facingSign > 0.35) {
        this.pendingMacroAerial = 'FORWARD'
      } else if (stickX * facingSign < -0.35) {
        this.pendingMacroAerial = 'BACK'
      } else {
        this.pendingMacroAerial = 'NEUTRAL'
      }
      this.lastJumpPressFrame = -999
      this.lastAttackPressFrame = -999
      return true
    }

    return false
  }

  public consumeMacroAerialOnLiftoff(): AerialDirection | null {
    const dir = this.pendingMacroAerial
    this.pendingMacroAerial = null
    return dir
  }

  public reset(): void {
    this.lastJumpPressFrame = -999
    this.lastAttackPressFrame = -999
    this.pendingMacroAerial = null
    this.shortHopActive = false
  }
}

const shortHopMacroRegistry = new Map<string, ShortHopAerialMacro>()

export function getShortHopMacro(fighterId: string): ShortHopAerialMacro {
  let macro = shortHopMacroRegistry.get(fighterId)
  if (!macro) {
    macro = new ShortHopAerialMacro()
    shortHopMacroRegistry.set(fighterId, macro)
  }
  return macro
}

export function resetAllShortHopMacros(): void {
  shortHopMacroRegistry.forEach((macro) => macro.reset())
}
