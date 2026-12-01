import { ALL_FIGHTER_IDS, type FighterId } from '../types'
import type { OpponentLedgeState } from './LedgeSystem'

export interface OpponentLedgeHabitStats {
  normalRatio: number
  rollRatio: number
  jumpRatio: number
  attackRatio: number
}

export interface AILedgeTrapContext {
  selfX: number
  selfFacing: 1 | -1
  selfIsGrounded: boolean
  selfIsShielding: boolean
  cpuLevel: number

  ledgeEdgePosX: number
  stageInwardSign: 1 | -1

  opponentState: OpponentLedgeState
  opponentDamagePercent: number
  opponentRemainingIntangibilityFrames: number
  opponentLedgeRegrabCount: number
  opponentHangElapsedFrames: number
  opponentGetupRemainingFrames: number

  habits: OpponentLedgeHabitStats
}

export type LedgePunishMoveId =
  | 'DOWN_TILT'
  | 'RAPID_JAB'
  | 'DOWN_SMASH'
  | 'FORWARD_SMASH'
  | 'GRAB'
  | 'SHORT_HOP_AIR'

export type LedgeTrapDirective =
  | { type: 'NOT_APPLICABLE' }
  | { type: 'MOVE_TO_SPACING'; targetX: number; faceLedge: boolean }
  | { type: 'HOLD_SHIELD_BAIT'; faceLedge: boolean }
  | { type: 'EXECUTE_PUNISH_MOVE'; moveId: LedgePunishMoveId; aimInward: boolean }

// 人性化反應延遲緩衝（避免 0ms 讀指令作弊感）
const reactionDelayOf = (cpuLevel: number): number =>
  cpuLevel >= 9 ? 75
    : cpuLevel === 8 ? 105
      : cpuLevel === 7 ? 135
        : cpuLevel === 6 ? 185
          : cpuLevel === 5 ? 220
            : 280

interface ReactionSlot {
  observed: OpponentLedgeState
  pending: OpponentLedgeState
  timerMs: number
}

const reactionSlots = Object.fromEntries(
  ALL_FIGHTER_IDS.map((id) => [id, { observed: 'NONE' as OpponentLedgeState, pending: 'NONE' as OpponentLedgeState, timerMs: 0 }])
) as Record<FighterId, ReactionSlot>

export function resetLedgeReaction(cpuId: FighterId): void {
  const r = reactionSlots[cpuId]
  r.observed = 'NONE'
  r.pending = 'NONE'
  r.timerMs = 0
}

export function getObservedLedgeState(
  cpuId: FighterId,
  rawState: OpponentLedgeState,
  cpuLevel: number,
  dtMs: number
): OpponentLedgeState {
  const r = reactionSlots[cpuId]
  if (rawState === 'NONE' || rawState === 'LEDGE_HANG') {
    r.observed = rawState
    r.pending = rawState
    r.timerMs = 0
    return rawState
  }
  if (rawState !== r.pending) {
    r.pending = rawState
    r.timerMs = reactionDelayOf(cpuLevel)
  }
  if (r.timerMs > 0) {
    r.timerMs = Math.max(0, r.timerMs - dtMs)
  }
  if (r.timerMs <= 0) {
    r.observed = r.pending
  }
  return r.observed
}

export class LedgeTrapEvaluator {
  private clampSafeX(ctx: AILedgeTrapContext, rawX: number): number {
    const minSafeDist = 0.55
    const distInward = (rawX - ctx.ledgeEdgePosX) * ctx.stageInwardSign
    if (distInward < minSafeDist) {
      return ctx.ledgeEdgePosX + ctx.stageInwardSign * minSafeDist
    }
    return rawX
  }

  public evaluate(ctx: AILedgeTrapContext): LedgeTrapDirective {
    if (ctx.opponentState === 'NONE' || !ctx.selfIsGrounded) {
      return { type: 'NOT_APPLICABLE' }
    }

    const prefersRollCover = ctx.cpuLevel >= 7 && ctx.habits.rollRatio > 0.42
    const idealOffsetFromLedge = prefersRollCover ? 2.45 : 1.45
    const idealHoldX = this.clampSafeX(
      ctx,
      ctx.ledgeEdgePosX + ctx.stageInwardSign * idealOffsetFromLedge
    )
    const distToIdealX = Math.abs(ctx.selfX - idealHoldX)

    if (ctx.opponentState !== 'LEDGE_HANG') {
      return this.evaluateActiveGetupPunish(ctx)
    }

    // 2A. 偵測到二次掛崖 (無敵幀 = 0) -> 高難度 AI 立即衝向懸崖邊用下強掃擊
    if (
      ctx.cpuLevel >= 6 &&
      (ctx.opponentLedgeRegrabCount >= 1 || ctx.opponentRemainingIntangibilityFrames <= 0)
    ) {
      const twoFrameSpotX = this.clampSafeX(
        ctx,
        ctx.ledgeEdgePosX + ctx.stageInwardSign * 0.85
      )
      if (Math.abs(ctx.selfX - twoFrameSpotX) > 0.35) {
        return { type: 'MOVE_TO_SPACING', targetX: twoFrameSpotX, faceLedge: true }
      }
      return {
        type: 'EXECUTE_PUNISH_MOVE',
        moveId: 'DOWN_TILT',
        aimInward: false,
      }
    }

    // 2B. 尚未走到理想封鎖距離
    if (distToIdealX > 0.3) {
      return {
        type: 'MOVE_TO_SPACING',
        targetX: idealHoldX,
        faceLedge: true,
      }
    }

    // 2C. 對手無敵幀還充足 (> 10 幀) -> 禁止揮空大招，誘導出招
    if (ctx.opponentRemainingIntangibilityFrames > 10) {
      if (ctx.cpuLevel >= 7 && ctx.habits.attackRatio > 0.35 && ctx.opponentHangElapsedFrames % 30 < 14) {
        return { type: 'HOLD_SHIELD_BAIT', faceLedge: true }
      }
      return { type: 'MOVE_TO_SPACING', targetX: idealHoldX, faceLedge: true }
    }

    // 2D. 對手懸崖無敵即將歸零 (<= 10 幀) -> 發動覆蓋型封鎖
    if (ctx.cpuLevel >= 7) {
      if (ctx.opponentDamagePercent >= 105) {
        return {
          type: 'EXECUTE_PUNISH_MOVE',
          moveId: 'DOWN_SMASH',
          aimInward: false,
        }
      }
      return {
        type: 'EXECUTE_PUNISH_MOVE',
        moveId: 'RAPID_JAB',
        aimInward: false,
      }
    }

    return { type: 'MOVE_TO_SPACING', targetX: idealHoldX, faceLedge: true }
  }

  private evaluateActiveGetupPunish(ctx: AILedgeTrapContext): LedgeTrapDirective {
    const distFromLedge = Math.abs(ctx.selfX - ctx.ledgeEdgePosX)

    switch (ctx.opponentState) {
      case 'LEDGE_NORMAL_GETUP': {
        if (distFromLedge > 1.8) {
          return {
            type: 'MOVE_TO_SPACING',
            targetX: this.clampSafeX(ctx, ctx.ledgeEdgePosX + ctx.stageInwardSign * 1.1),
            faceLedge: true,
          }
        }
        return {
          type: 'EXECUTE_PUNISH_MOVE',
          moveId: ctx.opponentDamagePercent >= 95 ? 'FORWARD_SMASH' : 'GRAB',
          aimInward: false,
        }
      }

      case 'LEDGE_ROLL_GETUP': {
        const rollEndX = this.clampSafeX(ctx, ctx.ledgeEdgePosX + ctx.stageInwardSign * 2.7)
        if (Math.abs(ctx.selfX - rollEndX) > 0.7) {
          return { type: 'MOVE_TO_SPACING', targetX: rollEndX, faceLedge: false }
        }
        if (ctx.opponentGetupRemainingFrames <= 12) {
          return {
            type: 'EXECUTE_PUNISH_MOVE',
            moveId: ctx.opponentDamagePercent >= 95 ? 'FORWARD_SMASH' : 'GRAB',
            aimInward: true,
          }
        }
        return { type: 'MOVE_TO_SPACING', targetX: rollEndX, faceLedge: false }
      }

      case 'LEDGE_JUMP_GETUP': {
        return {
          type: 'EXECUTE_PUNISH_MOVE',
          moveId: 'SHORT_HOP_AIR',
          aimInward: false,
        }
      }

      case 'LEDGE_ATTACK_GETUP': {
        if (distFromLedge < 1.85 && ctx.opponentGetupRemainingFrames > 14) {
          return { type: 'HOLD_SHIELD_BAIT', faceLedge: true }
        }
        return {
          type: 'EXECUTE_PUNISH_MOVE',
          moveId: 'FORWARD_SMASH',
          aimInward: false,
        }
      }

      default:
        return { type: 'NOT_APPLICABLE' }
    }
  }
}

export const ledgeTrapEvaluator = new LedgeTrapEvaluator()
