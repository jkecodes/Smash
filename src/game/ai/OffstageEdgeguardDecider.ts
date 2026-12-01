export type EdgeStrategyMode =
  | 'NOT_OFFSTAGE'
  | 'LEDGE_TRAP'
  | 'PROJECTILE_SNIPE'
  | 'OFFSTAGE_EDGEGUARD'

export interface FighterRecoveryProfile {
  maxSafeHorizontalReach: number
  maxSafeVerticalDepth: number
  hasMeteorSmash: boolean
  hasOffstageProjectile: boolean
}

export interface AIEdgeDecisionContext {
  cpuLevel: number
  selfX: number
  selfY: number
  selfIsGrounded: boolean
  selfHasDoubleJump: boolean
  selfDamagePercent: number
  selfStocks: number
  selfProfile: FighterRecoveryProfile

  targetLedgeX: number
  targetLedgeY: number
  stageInwardSign: 1 | -1

  opponentX: number
  opponentY: number
  opponentVelX: number
  opponentVelY: number
  opponentDamagePercent: number
  opponentStocks: number
  opponentHasDoubleJump: boolean
  opponentHitstunFrames: number
  opponentIsHangingOnLedge: boolean
  opponentInLinearRecovery: boolean
}

export interface EdgeguardDirective {
  mode: EdgeStrategyMode
  interceptX: number
  interceptY: number
  recommendedAttack: 'FORWARD_OR_BACK_AIR' | 'METEOR_DOWN_AIR' | 'NEUTRAL_PROJECTILE' | 'FOOTSTOOL_JUMP' | 'NONE'
  shouldAttemptLedgeTrump: boolean
}

const lerpN = (a: number, b: number, t: number) => a + (b - a) * Math.max(0, Math.min(1, t))

export class OffstageEdgeguardDecider {
  private readonly _result: EdgeguardDirective = {
    mode: 'NOT_OFFSTAGE',
    interceptX: 0,
    interceptY: 0,
    recommendedAttack: 'NONE',
    shouldAttemptLedgeTrump: false,
  }

  public decide(ctx: AIEdgeDecisionContext): EdgeguardDirective {
    this._result.recommendedAttack = 'NONE'
    this._result.shouldAttemptLedgeTrump = false

    const outwardSign = (-ctx.stageInwardSign) as 1 | -1
    const opponentOutwardDist = (ctx.opponentX - ctx.targetLedgeX) * outwardSign
    const opponentVerticalDiff = ctx.opponentY - ctx.targetLedgeY

    // 1. 對手已經掛在懸崖上 -> 預設懸崖封鎖；Lv.9 高風險領先時可嘗試搶崖 (Ledge Trump)
    if (ctx.opponentIsHangingOnLedge) {
      if (
        ctx.cpuLevel >= 9 &&
        ctx.selfIsGrounded &&
        ctx.selfStocks > 1 &&
        ctx.opponentDamagePercent >= 85 &&
        Math.abs(ctx.selfX - ctx.targetLedgeX) < 1.8
      ) {
        this._result.mode = 'OFFSTAGE_EDGEGUARD'
        this._result.interceptX = ctx.targetLedgeX
        this._result.interceptY = ctx.targetLedgeY
        this._result.shouldAttemptLedgeTrump = true
        return this._result
      }

      this._result.mode = 'LEDGE_TRAP'
      this._result.interceptX = ctx.targetLedgeX + ctx.stageInwardSign * 1.45
      this._result.interceptY = ctx.targetLedgeY
      return this._result
    }

    // 2. 判斷對手是否處於「場外回場威脅區」
    const isOpponentOffstage =
      opponentOutwardDist > 0.35 || (opponentOutwardDist > -0.2 && opponentVerticalDiff < -0.6)

    if (!isOpponentOffstage) {
      this._result.mode = 'NOT_OFFSTAGE'
      return this._result
    }

    if (ctx.cpuLevel <= 4) {
      this._result.mode = 'LEDGE_TRAP'
      this._result.interceptX = ctx.targetLedgeX + ctx.stageInwardSign * 1.5
      this._result.interceptY = ctx.targetLedgeY
      return this._result
    }

    // 3. 預測對手未來 0.35 秒後的回場交會點
    const predictSec = 0.35
    const predX = lerpN(
      ctx.opponentX + ctx.opponentVelX * predictSec,
      ctx.targetLedgeX + outwardSign * 0.6,
      0.35
    )
    const predY = ctx.opponentY + ctx.opponentVelY * predictSec

    const predOutwardDist = Math.max(0, (predX - ctx.targetLedgeX) * outwardSign)
    const predDepthBelowLedge = Math.max(0, ctx.targetLedgeY - predY)

    // 4. 計算 AI 自身的回場安全預算 (保留安全係數防止自殺)
    const jumpMultiplier = ctx.selfHasDoubleJump ? 1.0 : 0.45
    const safeReachX = ctx.selfProfile.maxSafeHorizontalReach * jumpMultiplier * 0.72
    const safeDepthY = ctx.selfProfile.maxSafeVerticalDepth * jumpMultiplier * 0.72

    const isWithinSafeRecoveryEnvelope =
      predOutwardDist <= safeReachX && predDepthBelowLedge <= safeDepthY

    // 5. 若超出自身安全回場範圍 -> 崖邊投射物牽制或懸崖封鎖
    if (!isWithinSafeRecoveryEnvelope) {
      if (
        ctx.selfIsGrounded &&
        ctx.selfProfile.hasOffstageProjectile &&
        opponentOutwardDist > 2.5
      ) {
        this._result.mode = 'PROJECTILE_SNIPE'
        this._result.interceptX = ctx.targetLedgeX + ctx.stageInwardSign * 1.2
        this._result.interceptY = ctx.targetLedgeY
        this._result.recommendedAttack = 'NEUTRAL_PROJECTILE'
        return this._result
      }

      this._result.mode = 'LEDGE_TRAP'
      this._result.interceptX = ctx.targetLedgeX + ctx.stageInwardSign * 1.45
      this._result.interceptY = ctx.targetLedgeY
      return this._result
    }

    // 5.5. Lv.8~9 踏頭跳邊緣追擊（Footstool Edgeguard）：對手已無二段跳且 AI 剛好飄在對方頭頂上方 0.4~1.65 單位
    const dyAboveOpp = ctx.selfY - ctx.opponentY
    if (
      ctx.cpuLevel >= 8 &&
      !ctx.selfIsGrounded &&
      ctx.selfHasDoubleJump &&
      !ctx.opponentHasDoubleJump &&
      ctx.opponentHitstunFrames <= 0 &&
      !ctx.opponentIsHangingOnLedge &&
      Math.abs(ctx.selfX - ctx.opponentX) <= 1.35 &&
      dyAboveOpp >= 0.4 &&
      dyAboveOpp <= 1.65
    ) {
      this._result.mode = 'OFFSTAGE_EDGEGUARD'
      this._result.interceptX = ctx.opponentX
      this._result.interceptY = ctx.opponentY + 0.95
      this._result.recommendedAttack = 'FOOTSTOOL_JUMP'
      return this._result
    }

    // 6. 計算「追擊評分 (Edgeguard Score)」
    let edgeguardScore = 0
    if (!ctx.opponentHasDoubleJump) edgeguardScore += 35
    if (ctx.opponentHitstunFrames > 10) edgeguardScore += 25
    if (ctx.opponentInLinearRecovery) edgeguardScore += 30

    if (ctx.opponentDamagePercent >= 80) edgeguardScore += 25
    else if (ctx.opponentDamagePercent >= 45) edgeguardScore += 10

    const distSelfToIntercept = Math.hypot(predX - ctx.selfX, predY - ctx.selfY)
    if (!ctx.selfIsGrounded && distSelfToIntercept < 3.2) {
      edgeguardScore += 25
    } else if (distSelfToIntercept > 5.2) {
      edgeguardScore -= 30
    }

    if (ctx.selfStocks === 1 && ctx.opponentStocks > 1) {
      edgeguardScore -= 40
    }

    const requiredThreshold = lerpN(80, 45, (ctx.cpuLevel - 5) / 4)

    if (edgeguardScore >= requiredThreshold) {
      this._result.mode = 'OFFSTAGE_EDGEGUARD'
      this._result.interceptX = predX
      this._result.interceptY = predY

      if (
        ctx.selfProfile.hasMeteorSmash &&
        predOutwardDist < 1.15 &&
        predDepthBelowLedge > 0.6 &&
        predDepthBelowLedge < 2.6
      ) {
        this._result.recommendedAttack = 'METEOR_DOWN_AIR'
      } else {
        this._result.recommendedAttack = 'FORWARD_OR_BACK_AIR'
      }
      return this._result
    }

    this._result.mode = 'LEDGE_TRAP'
    this._result.interceptX = ctx.targetLedgeX + ctx.stageInwardSign * 1.45
    this._result.interceptY = ctx.targetLedgeY
    return this._result
  }
}

export const offstageEdgeguardDecider = new OffstageEdgeguardDecider()
