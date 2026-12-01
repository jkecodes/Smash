export interface LandingAerialCandidate {
  moveId: string
  startupFrames: number
  horizontalReach: number
  verticalReach: number
  isCrossUpMove: boolean
}

export interface AILandingAerialContext {
  selfX: number
  selfY: number
  selfVelY: number
  selfFacing: 1 | -1
  isFastFalling: boolean
  fastFallSpeed: number
  floorYBelowSelf: number

  targetX: number
  targetY: number
  targetVelX: number
  targetIsShielding: boolean
  targetEndlagFrames: number
  cpuLevel: number
}

export type LandingAerialAction =
  | { type: 'NONE' }
  | { type: 'TRIGGER_FAST_FALL_ONLY' }
  | { type: 'EXECUTE_AERIAL'; moveId: string; aimBackward: boolean }

export class LandingAerialEvaluator {
  /**
   * 評估空中 AI 本幀是否該執行「快落」或「貼地下墜攻擊」
   */
  public evaluate(
    ctx: AILandingAerialContext,
    candidates: readonly LandingAerialCandidate[]
  ): LandingAerialAction {
    // 1. 場外深淵上方禁止隨意快落與下墜攻擊 (防止自殺)
    if (!Number.isFinite(ctx.floorYBelowSelf)) {
      return { type: 'NONE' }
    }

    // 2. 必須過了跳躍上升頂點 (vy <= 1.2) 才開始考慮快落下墜攻擊
    if (ctx.selfVelY > 1.2) {
      return { type: 'NONE' }
    }

    const heightAboveFloor = ctx.selfY - ctx.floorYBelowSelf
    if (heightAboveFloor <= 0.05 || heightAboveFloor > 4.2) {
      return { type: 'NONE' }
    }

    // 3. 預測對手未來約 0.15 秒後的水平位置
    const predictedTargetX = ctx.targetX + ctx.targetVelX * 0.15
    const dx = predictedTargetX - ctx.selfX
    const absDx = Math.abs(dx)
    const dyToTarget = ctx.selfY - ctx.targetY

    if (dyToTarget < -0.4 || dyToTarget > 3.6) {
      return { type: 'NONE' }
    }

    // 4. 計算「若現在進入快落狀態」距離觸地還剩幾幀 (60 FPS)
    const framesUntilLanding = (heightAboveFloor / ctx.fastFallSpeed) * 60

    // Lv.1 ~ Lv.3 低難度電腦不會使用快落貼地攻擊
    if (ctx.cpuLevel <= 3) {
      return { type: 'NONE' }
    }

    // 5. 篩選最適合當前距離與狀態的空中招式
    let bestMove: LandingAerialCandidate | null = null
    for (let i = 0; i < candidates.length; i++) {
      const m = candidates[i]
      if (absDx <= m.horizontalReach + 0.4) {
        if (ctx.targetIsShielding && ctx.cpuLevel >= 7 && m.isCrossUpMove) {
          bestMove = m
          break
        }
        if (!bestMove || m.startupFrames < bestMove.startupFrames) {
          bestMove = m
        }
      }
    }

    if (!bestMove) {
      return { type: 'NONE' }
    }

    // 6. 判斷現在是「太高（先按快落）」還是「剛好進入出招幀數窗口（立刻揮擊）」
    const minWindow = Math.max(2, bestMove.startupFrames - 1)
    const maxWindow = bestMove.startupFrames + 4

    if (framesUntilLanding > maxWindow) {
      if (!ctx.isFastFalling && ctx.cpuLevel >= 6) {
        return { type: 'TRIGGER_FAST_FALL_ONLY' }
      }
      return { type: 'NONE' }
    }

    if (framesUntilLanding >= minWindow && framesUntilLanding <= maxWindow) {
      const targetIsBehind = Math.sign(dx) !== 0 && Math.sign(dx) !== ctx.selfFacing
      return {
        type: 'EXECUTE_AERIAL',
        moveId: bestMove.moveId,
        aimBackward: targetIsBehind,
      }
    }

    return { type: 'NONE' }
  }
}

export const landingAerialEvaluator = new LandingAerialEvaluator()
