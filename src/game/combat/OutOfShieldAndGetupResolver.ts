export type ActionCancelResult =
  | 'NONE'
  | 'OOS_JUMP_SQUAT'
  | 'OOS_UP_SPECIAL'
  | 'OOS_UP_SMASH'
  | 'OOS_SHIELD_GRAB'
  | 'LEDGE_GETUP_ATTACK'
  | 'FLOOR_GETUP_ATTACK'

export interface FighterActionCancelContext {
  isShielding: boolean
  shieldstunRemainingMs: number
  isHangingOnLedge: boolean
  isProneOnFloor: boolean

  jumpJustPressed: boolean
  attackJustPressed: boolean
  specialJustPressed: boolean
  grabJustPressed: boolean
  stickY: number
  upSmashInputTriggered: boolean
}

/**
 * 盾反免除放盾硬直與起身攻擊仲裁器（Out of Shield / Getup Attacks）：
 * 舉盾且防禦硬直結束時，允許直接輸入跳躍、上必殺（Up-B）、上猛擊（Up-Smash）或盾抓（Shield Grab）
 * 跳過一般放盾硬直直接出招；一般直接放盾則走短暫放盾緩衝。
 */
export class OutOfShieldAndGetupResolver {
  public evaluateSpecialCancel(ctx: FighterActionCancelContext): ActionCancelResult {
    if (ctx.isShielding && ctx.shieldstunRemainingMs <= 0) {
      if (ctx.upSmashInputTriggered) {
        return 'OOS_UP_SMASH'
      }
      if (ctx.specialJustPressed && ctx.stickY >= 0.6) {
        return 'OOS_UP_SPECIAL'
      }
      if (ctx.jumpJustPressed) {
        return 'OOS_JUMP_SQUAT'
      }
      if (ctx.grabJustPressed || ctx.attackJustPressed) {
        return 'OOS_SHIELD_GRAB'
      }
    }

    if (ctx.isHangingOnLedge && ctx.attackJustPressed) {
      return 'LEDGE_GETUP_ATTACK'
    }

    if (ctx.isProneOnFloor && ctx.attackJustPressed) {
      return 'FLOOR_GETUP_ATTACK'
    }

    return 'NONE'
  }
}

export const oosAndGetupResolver = new OutOfShieldAndGetupResolver()
