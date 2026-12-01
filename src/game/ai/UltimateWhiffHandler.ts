import * as THREE from 'three'

export interface UltimateWhiffConfig {
  /** 揮空後的收招硬直幀數（單點突進約 18~24 幀；大範圍爆發約 30~40 幀） */
  whiffEndlagFrames: number
  /** 地面突進揮空時，是否在懸崖邊緣強制煞車防止衝出場外（預設 true） */
  preventWalkOffLedgeOnGround: boolean
  /** 衝刺結束進入收招硬直時的水平速度保留倍率 */
  endDashVelocityDamping: number
}

export interface WhiffManagedFighter {
  id: number
  position: THREE.Vector3
  velocity: THREE.Vector2
  facingSign: 1 | -1
  isGrounded: boolean
  isInvincible: boolean
  whiffEndlagRemainingFrames: number
}

export class UltimateWhiffHandler {
  /**
   * 1. 突進大招衝刺期間每幀呼叫：防止地面衝刺過頭直接衝下懸崖自爆
   */
  public applyLedgeSafetyBrake(
    fighter: WhiffManagedFighter,
    stageHalfWidth: number,
    config: UltimateWhiffConfig,
  ): boolean {
    if (!config.preventWalkOffLedgeOnGround || !fighter.isGrounded) {
      return false
    }

    const safeLimitX = Math.max(1.0, stageHalfWidth - 0.35)
    if (fighter.facingSign > 0 && fighter.position.x >= safeLimitX) {
      fighter.position.x = safeLimitX
      fighter.velocity.x = 0
      return true
    }

    if (fighter.facingSign < 0 && fighter.position.x <= -safeLimitX) {
      fighter.position.x = -safeLimitX
      fighter.velocity.x = 0
      return true
    }

    return false
  }

  /**
   * 2. 當大招起手判定持續幀數結束、且未命中任何敵人時呼叫：
   * 解除無敵、施加差異化收招硬直懲罰、急停煞車並清除預警與大招狀態
   */
  public onUltimateWhiffed(
    fighter: WhiffManagedFighter,
    config: UltimateWhiffConfig,
    callbacks: {
      releaseTelegraph: (fighterId: number) => void
      terminateUltimateFlow: () => void
    },
  ): void {
    fighter.isInvincible = false
    fighter.whiffEndlagRemainingFrames = config.whiffEndlagFrames
    fighter.velocity.x *= config.endDashVelocityDamping
    if (!fighter.isGrounded && fighter.velocity.y > 0) {
      fighter.velocity.y *= 0.4
    }

    callbacks.releaseTelegraph(fighter.id)
    callbacks.terminateUltimateFlow()
  }

  /**
   * 3. 在 60Hz 固定物理迴圈倒數角色的揮空硬直幀數
   */
  public stepWhiffEndlag(fighter: WhiffManagedFighter, fighterDt: number): boolean {
    if (fighter.whiffEndlagRemainingFrames <= 0) {
      return false
    }

    fighter.whiffEndlagRemainingFrames = Math.max(
      0,
      fighter.whiffEndlagRemainingFrames - fighterDt * 60,
    )
    return fighter.whiffEndlagRemainingFrames > 0
  }
}

export const ultimateWhiffHandler = new UltimateWhiffHandler()

const WHIFF_NARROW_CONFIG: UltimateWhiffConfig = {
  whiffEndlagFrames: 21,
  preventWalkOffLedgeOnGround: true,
  endDashVelocityDamping: 0.15,
}

const WHIFF_WIDE_CONFIG: UltimateWhiffConfig = {
  whiffEndlagFrames: 34,
  preventWalkOffLedgeOnGround: true,
  endDashVelocityDamping: 0.15,
}

/**
 * 依大招起手幾何類型動態決定差異化揮空懲罰設定（窄範圍突進 18~24f；大範圍扇形/黑洞/全周爆發 30~40f）
 */
export function resolveWhiffConfigForTrigger(shape: string, whiffRecoveryFrames = 0): UltimateWhiffConfig {
  if (whiffRecoveryFrames > 0) {
    const isNarrow = shape === 'SWEPT_CAPSULE'
    return {
      whiffEndlagFrames: isNarrow
        ? Math.max(18, Math.min(24, whiffRecoveryFrames))
        : Math.max(30, Math.min(40, whiffRecoveryFrames)),
      preventWalkOffLedgeOnGround: true,
      endDashVelocityDamping: 0.15,
    }
  }
  return shape === 'SWEPT_CAPSULE' ? WHIFF_NARROW_CONFIG : WHIFF_WIDE_CONFIG
}
