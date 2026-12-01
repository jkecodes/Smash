import { ALL_FIGHTER_IDS, type FighterId } from '../types'
import type { OpponentHabitTracker } from './OpponentHabitTracker'

export type GroundedTechState =
  | 'NONE'
  | 'TECH_IN_PLACE'
  | 'TECH_ROLL_LEFT'
  | 'TECH_ROLL_RIGHT'
  | 'MISSED_TECH_BOUNCE'
  | 'PRONE_IDLE'
  | 'JAB_LOCKED'
  | 'FLOOR_GETUP_NORMAL'
  | 'FLOOR_GETUP_ROLL'
  | 'FLOOR_GETUP_ATTACK'

export interface MutableVec2 {
  x: number
  y: number
}

export interface TechCheckImpactContext {
  impactNormalX: number
  impactNormalY: number
  impactSpeed: number
  stickInputX: number
  stageCenterX: number
  habitTracker?: OpponentHabitTracker
}

export class TechAndJabLockController {
  // 幀數常數 (60 FPS 基準)
  private readonly TECH_WINDOW_FRAMES = 11
  private readonly TECH_LOCKOUT_FRAMES = 40
  private readonly MAX_JAB_LOCKS = 2
  // 校準至 Smash!!! 速度單位：輕攻擊／下強約 5~12，重擊／終結技 >= 14
  private readonly JAB_LOCK_KB_THRESHOLD = 13.5

  private state: GroundedTechState = 'NONE'
  private stateElapsed = 0
  private stateTotal = 0
  private intangibilityRemaining = 0

  private techBufferRemaining = 0
  private techLockoutRemaining = 0

  private currentJabLockCount = 0
  private rollDirectionSign: 1 | -1 = 1

  public get currentState(): GroundedTechState {
    return this.state
  }

  public get isProneOrVulnerableOnFloor(): boolean {
    return (
      this.state === 'MISSED_TECH_BOUNCE' ||
      this.state === 'PRONE_IDLE' ||
      this.state === 'JAB_LOCKED'
    )
  }

  public get isIntangible(): boolean {
    return this.intangibilityRemaining > 0
  }

  public get intangibilityMs(): number {
    return this.intangibilityRemaining * (1000 / 60)
  }

  public get stateElapsedFrames(): number {
    return this.stateElapsed
  }

  public get stateTotalFrames(): number {
    return this.stateTotal
  }

  public get jabLockCount(): number {
    return this.currentJabLockCount
  }

  public get hasValidTechBuffer(): boolean {
    return this.techBufferRemaining > 0
  }

  /** 翻滾受擊狀態下按下「防禦 / 閃避鍵」時呼叫 */
  public onShieldOrDodgePressed(isTumbleState: boolean): void {
    if (!isTumbleState) return

    if (this.techLockoutRemaining > 0) {
      this.techLockoutRemaining = this.TECH_LOCKOUT_FRAMES
      return
    }

    this.techBufferRemaining = this.TECH_WINDOW_FRAMES
    this.techLockoutRemaining = this.TECH_LOCKOUT_FRAMES
  }

  /**
   * 翻滾受擊中的角色撞擊「地板、牆壁或天花板」瞬間呼叫
   * @returns true = 成功觸發受身或進入倒地狀態
   */
  public onSurfaceImpactDuringTumble(
    fighterPosX: number,
    fighterVel: MutableVec2,
    ctx: TechCheckImpactContext
  ): boolean {
    if (ctx.impactSpeed < 3.5 && ctx.impactNormalY <= 0.5) {
      return false
    }

    const isFloorImpact = ctx.impactNormalY > 0.6
    const hasValidTechInput = this.techBufferRemaining > 0
    this.techBufferRemaining = 0

    if (hasValidTechInput) {
      this.techLockoutRemaining = 0
      this.currentJabLockCount = 0

      if (!isFloorImpact) {
        fighterVel.x = 0
        fighterVel.y = 0
        this.intangibilityRemaining = 14
        this.state = 'NONE'
        return true
      }

      if (Math.abs(ctx.stickInputX) >= 0.35) {
        this.rollDirectionSign = ctx.stickInputX > 0 ? 1 : -1
        this.enterState(
          this.rollDirectionSign > 0 ? 'TECH_ROLL_RIGHT' : 'TECH_ROLL_LEFT',
          40,
          21
        )
        fighterVel.x = this.rollDirectionSign * 7.8
        fighterVel.y = 0

        const isInward =
          Math.sign(this.rollDirectionSign) === Math.sign(ctx.stageCenterX - fighterPosX)
        ctx.habitTracker?.techOption.record(isInward ? 'TECH_INWARD' : 'TECH_OUTWARD')
      } else {
        this.enterState('TECH_IN_PLACE', 26, 20)
        fighterVel.x = 0
        fighterVel.y = 0
        ctx.habitTracker?.techOption.record('TECH_IN_PLACE')
      }
      return true
    }

    if (isFloorImpact) {
      this.currentJabLockCount = 0
      fighterVel.x *= 0.35
      fighterVel.y = Math.min(3.5, ctx.impactSpeed * 0.25)
      this.enterState('MISSED_TECH_BOUNCE', 26, 0)
      ctx.habitTracker?.techOption.record('MISSED_TECH')
      return true
    }

    return false
  }

  /** 倒地狀態中的角色受到攻擊命中時呼叫，判斷是否觸發 Jab Lock */
  public tryTriggerJabLockOnHit(
    kbSpeed: number,
    isMeteorSmash: boolean,
    fighterVel: MutableVec2
  ): boolean {
    if (!this.isProneOrVulnerableOnFloor) {
      return false
    }

    if (
      this.currentJabLockCount >= this.MAX_JAB_LOCKS ||
      kbSpeed >= this.JAB_LOCK_KB_THRESHOLD ||
      isMeteorSmash
    ) {
      this.reset()
      return false
    }

    this.currentJabLockCount++
    fighterVel.x = 0
    fighterVel.y = 3.2
    this.enterState('JAB_LOCKED', 25, 0)
    return true
  }

  /** 每幀在固定物理迴圈中更新狀態與計時器 */
  public update(
    gameplayDeltaSec: number,
    fighterVel: MutableVec2,
    playerStickInputX: number,
    isAttackPressed: boolean
  ): void {
    if (gameplayDeltaSec <= 0) return
    const frameStep = gameplayDeltaSec * 60

    if (this.techBufferRemaining > 0) {
      this.techBufferRemaining = Math.max(0, this.techBufferRemaining - frameStep)
    }
    if (this.techLockoutRemaining > 0) {
      this.techLockoutRemaining = Math.max(0, this.techLockoutRemaining - frameStep)
    }
    if (this.intangibilityRemaining > 0) {
      this.intangibilityRemaining = Math.max(0, this.intangibilityRemaining - frameStep)
    }

    if (this.state === 'NONE') return

    this.stateElapsed += frameStep

    if (
      this.state === 'TECH_ROLL_LEFT' ||
      this.state === 'TECH_ROLL_RIGHT' ||
      this.state === 'FLOOR_GETUP_ROLL'
    ) {
      if (this.stateElapsed > 22) {
        fighterVel.x *= 0.72
      }
    }

    if (this.state === 'PRONE_IDLE') {
      fighterVel.x *= 0.8
      if (isAttackPressed) {
        this.enterState('FLOOR_GETUP_ATTACK', 36, 18)
      } else if (Math.abs(playerStickInputX) >= 0.45) {
        this.rollDirectionSign = playerStickInputX > 0 ? 1 : -1
        fighterVel.x = this.rollDirectionSign * 7.2
        this.enterState('FLOOR_GETUP_ROLL', 38, 19)
      } else if (this.stateElapsed >= 180) {
        this.enterState('FLOOR_GETUP_NORMAL', 28, 16)
      }
      return
    }

    if (this.stateElapsed >= this.stateTotal) {
      if (this.state === 'MISSED_TECH_BOUNCE') {
        this.enterState('PRONE_IDLE', 180, 0)
      } else if (this.state === 'JAB_LOCKED') {
        if (this.currentJabLockCount >= this.MAX_JAB_LOCKS) {
          this.enterState('FLOOR_GETUP_NORMAL', 28, 14)
        } else {
          this.enterState('PRONE_IDLE', 180, 0)
        }
      } else {
        this.reset()
      }
    }
  }

  public reset(): void {
    this.state = 'NONE'
    this.stateElapsed = 0
    this.stateTotal = 0
    this.intangibilityRemaining = 0
    this.currentJabLockCount = 0
    this.techBufferRemaining = 0
    this.techLockoutRemaining = 0
  }

  private enterState(
    nextState: GroundedTechState,
    totalFrames: number,
    intangibilityFrames: number
  ): void {
    this.state = nextState
    this.stateElapsed = 0
    this.stateTotal = totalFrames
    this.intangibilityRemaining = intangibilityFrames
  }
}

const controllers = Object.fromEntries(
  ALL_FIGHTER_IDS.map((id) => [id, new TechAndJabLockController()])
) as Record<FighterId, TechAndJabLockController>

export function getTechController(id: FighterId): TechAndJabLockController {
  return controllers[id]
}

export function resetTechController(id: FighterId): void {
  controllers[id]?.reset()
}

export function resetAllTechControllers(): void {
  for (const id of ALL_FIGHTER_IDS) controllers[id].reset()
}
