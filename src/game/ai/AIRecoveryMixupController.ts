import type { FighterId } from '../types'

export type RecoveryRouteType =
  | 'NONE'
  | 'LOW_SWEETSPOT_LEDGE'
  | 'HIGH_OVER_STAGE'
  | 'AIRDODGE_TO_LEDGE'

export interface AIRecoveryMixupInputContext {
  cpuLevel: number
  selfX: number
  selfY: number
  selfVelX: number
  selfVelY: number
  selfIsGrounded: boolean
  selfHasDoubleJump: boolean
  selfHasAirdodge: boolean
  selfHitstunFrames: number
  selfIsHangingOnLedge: boolean

  nearestLedgeX: number
  nearestLedgeY: number
  stageInwardSign: 1 | -1

  opponentX: number
  opponentY: number
  opponentIsAttackingOrCharging: boolean

  upSpecialVerticalGain: number
  upSpecialHorizontalGain: number
  stageHalfWidth?: number
  fighterHeadHeight?: number
  isOverGap?: boolean
}

export interface AIRecoveryMixupDirective {
  isRecovering: boolean
  route: RecoveryRouteType
  stickX: number
  stickY: number
  pressJump: boolean
  pressUpSpecial: boolean
  pressAirDodge: boolean
}

export class AIRecoveryMixupController {
  private committedRoute: 'LOW_SWEETSPOT_LEDGE' | 'HIGH_OVER_STAGE' | null = null

  private readonly _directive: AIRecoveryMixupDirective = {
    isRecovering: false,
    route: 'NONE',
    stickX: 0,
    stickY: 0,
    pressJump: false,
    pressUpSpecial: false,
    pressAirDodge: false,
  }

  public reset(): void {
    this.committedRoute = null
    this._directive.isRecovering = false
    this._directive.route = 'NONE'
    this._directive.stickX = 0
    this._directive.stickY = 0
    this._directive.pressJump = false
    this._directive.pressUpSpecial = false
    this._directive.pressAirDodge = false
  }

  public evaluate(ctx: AIRecoveryMixupInputContext): AIRecoveryMixupDirective {
    const out = this._directive
    out.isRecovering = false
    out.route = 'NONE'
    out.stickX = 0
    out.stickY = 0
    out.pressJump = false
    out.pressUpSpecial = false
    out.pressAirDodge = false

    // 1. 落地、掛崖或處於受擊硬直時清除已鎖定路線，等待下次離場重新決策
    if (ctx.selfIsGrounded || ctx.selfIsHangingOnLedge || ctx.selfHitstunFrames > 0) {
      this.committedRoute = null
      return out
    }

    const outwardSign = (-ctx.stageInwardSign) as 1 | -1
    const outwardDistFromLedge = (ctx.selfX - ctx.nearestLedgeX) * outwardSign
    const heightRelativeToLedge = ctx.selfY - ctx.nearestLedgeY

    // 若已回到舞台水平安全範圍上方且高度足夠，回到一般空中立回
    if (outwardDistFromLedge <= -0.85 && heightRelativeToLedge >= 0.35) {
      this.committedRoute = null
      return out
    }
    if (outwardDistFromLedge <= 0.1 && heightRelativeToLedge >= -0.2) {
      return out
    }

    out.isRecovering = true
    out.stickX = ctx.stageInwardSign

    // 2. 每次空中回場鎖定路線（低空抓崖 vs 高空越崖返場）
    if (this.committedRoute === null) {
      const oppDistToLedgeX = Math.abs(ctx.opponentX - ctx.nearestLedgeX)
      const oppHeightRel = ctx.opponentY - ctx.nearestLedgeY
      const opponentGuardingLedge =
        oppDistToLedgeX <= 2.9 &&
        oppHeightRel >= -1.2 &&
        oppHeightRel <= 2.8 &&
        (ctx.opponentIsAttackingOrCharging || oppDistToLedgeX <= 1.8)

      const canAimHigh =
        ctx.cpuLevel >= 5 &&
        (ctx.selfHasDoubleJump || heightRelativeToLedge >= 0.9)

      if (!canAimHigh) {
        this.committedRoute = 'LOW_SWEETSPOT_LEDGE'
      } else {
        const highProb = opponentGuardingLedge ? 0.6 : 0.3
        this.committedRoute = Math.random() < highProb ? 'HIGH_OVER_STAGE' : 'LOW_SWEETSPOT_LEDGE'
      }
    }

    // 若原本選高空路線但已無二段跳且高度已經落到懸崖以下，動態轉為低空保命抓崖
    if (
      this.committedRoute === 'HIGH_OVER_STAGE' &&
      !ctx.selfHasDoubleJump &&
      heightRelativeToLedge < 0.1
    ) {
      this.committedRoute = 'LOW_SWEETSPOT_LEDGE'
    }

    out.route = this.committedRoute

    // 3. 機會型「方向性空中閃避抓崖」（Lv.6+ 且距離懸崖 <= 1.5 單位）
    const dxToLedge = ctx.nearestLedgeX - ctx.selfX
    const dyToLedge = (ctx.nearestLedgeY - 0.15) - ctx.selfY
    const distToLedge = Math.hypot(dxToLedge, dyToLedge)

    if (
      ctx.cpuLevel >= 6 &&
      ctx.selfHasAirdodge &&
      distToLedge <= 1.5 &&
      distToLedge >= 0.35 &&
      outwardDistFromLedge > -0.25 &&
      heightRelativeToLedge >= -1.25 &&
      heightRelativeToLedge <= 1.25
    ) {
      const inv = 1 / Math.max(0.001, distToLedge)
      out.route = 'AIRDODGE_TO_LEDGE'
      out.stickX = dxToLedge * inv
      out.stickY = dyToLedge * inv
      out.pressAirDodge = true
      this.applyAntiBonkSteering(ctx, out)
      return out
    }

    // 4. 高空返場路線（HIGH_OVER_STAGE）：提早用二段跳維持高空並往舞台內側飄移
    if (this.committedRoute === 'HIGH_OVER_STAGE') {
      if (ctx.selfHasDoubleJump) {
        const farOutAndFalling = outwardDistFromLedge > 2.2 && ctx.selfVelY <= 0.6
        const approachingLedgePlane = heightRelativeToLedge <= 2.2 && ctx.selfVelY < -0.5
        const lowSafetyLine = heightRelativeToLedge <= 0.4
        if (farOutAndFalling || approachingLedgePlane || lowSafetyLine) {
          out.pressJump = true
          this.applyAntiBonkSteering(ctx, out)
          return out
        }
      }
      // 尚未落入 Up-B 區間時保持全力往場內飄
      if (heightRelativeToLedge > -0.6) {
        this.applyAntiBonkSteering(ctx, out)
        return out
      }
    }

    // 5. 二段跳時機判斷（修正掉到 y < 0 才跳的問題）
    if (ctx.selfHasDoubleJump) {
      // A：橫向距離過遠，上升動能一結束立即交跳保持高度並往場內飄
      const isFarHorizontallyAndApexed =
        outwardDistFromLedge > 3.0 && ctx.selfVelY <= 0.5

      // B：中距離場外已開始下墜且接近懸崖上方 1.2 單位內
      const isFallingNearLedgeHeight =
        outwardDistFromLedge > 0.5 &&
        ctx.selfVelY < -1.2 &&
        heightRelativeToLedge <= 1.2

      // C：緊急保命底線
      const isBelowEmergencyLine = heightRelativeToLedge <= -1.4

      if (isFarHorizontallyAndApexed || isFallingNearLedgeHeight || isBelowEmergencyLine) {
        out.pressJump = true
        this.applyAntiBonkSteering(ctx, out)
        return out
      }
    }

    // 6. 終端上必殺技 (Up-B) 保命抓崖判斷
    if (!ctx.selfHasDoubleJump) {
      const safeUpBTriggerY = -ctx.upSpecialVerticalGain * 0.78
      const horizontalUrgencyOffset = Math.min(1.6, Math.max(0, outwardDistFromLedge) * 0.45)
      const dynamicTriggerY = Math.min(-0.35, safeUpBTriggerY + horizontalUrgencyOffset)
      const tooFarHorizontally =
        outwardDistFromLedge > ctx.upSpecialHorizontalGain * 0.85 &&
        heightRelativeToLedge <= 0.8 &&
        ctx.selfVelY < 0.5

      if ((heightRelativeToLedge <= dynamicTriggerY && ctx.selfVelY < 1.0) || tooFarHorizontally) {
        out.pressUpSpecial = true
        out.stickY = 1.0
        out.stickX = ctx.stageInwardSign * 0.85
        this.applyAntiBonkSteering(ctx, out)
        return out
      }
    }

    this.applyAntiBonkSteering(ctx, out)
    return out
  }

  /**
   * 防撞頭 (Anti-Bonk) 幾何導引：
   * 確保角色頭頂低於懸崖平面時，若卡在舞台地板下方則先往場外滑出，再貼近懸崖外側垂直爬升。
   */
  private applyAntiBonkSteering(ctx: AIRecoveryMixupInputContext, out: AIRecoveryMixupDirective): void {
    const outwardSign = (-ctx.stageInwardSign) as 1 | -1
    const outwardDistFromLedge = (ctx.selfX - ctx.nearestLedgeX) * outwardSign
    const stageHalfWidth = ctx.stageHalfWidth ?? Math.abs(ctx.nearestLedgeX)
    const headY = ctx.selfY + (ctx.fighterHeadHeight ?? 1.7)
    if (headY >= ctx.nearestLedgeY - 0.05) return

    const isUnderneathCeiling = !ctx.isOverGap && Math.abs(ctx.selfX) < stageHalfWidth + 0.35
    if (isUnderneathCeiling) {
      out.stickX = outwardSign
      out.pressJump = false
      out.pressUpSpecial = false
      out.pressAirDodge = false
      return
    }
    if (outwardDistFromLedge < 0.55) {
      out.stickX = outwardSign * 0.45
    } else if (outwardDistFromLedge < 1.35) {
      out.stickX = ctx.stageInwardSign * 0.4
    }
  }
}

const controllers = new Map<FighterId, AIRecoveryMixupController>()

export function getRecoveryController(id: FighterId): AIRecoveryMixupController {
  let ctrl = controllers.get(id)
  if (!ctrl) {
    ctrl = new AIRecoveryMixupController()
    controllers.set(id, ctrl)
  }
  return ctrl
}

export function resetRecoveryController(id: FighterId): void {
  controllers.get(id)?.reset()
}

export function resetAllRecoveryControllers(): void {
  for (const ctrl of controllers.values()) ctrl.reset()
}
