import * as THREE from 'three'
import type { UltimateArchetype } from './ArchetypeUltimateCameraDirector'

export interface AerialUltimateFighterState {
  id: number
  position: THREE.Vector3
  velocity: THREE.Vector2
  facingSign: 1 | -1
  isGrounded: boolean
  ignoreGravity: boolean
  remainingAirJumps: number
  maxAirJumps: number
  hasUsedUpSpecial: boolean
  postUltimateSafetyFrames: number
}

export class AerialUltimatePhysicsHandler {
  /**
   * 1. 按下大招鍵瞬間呼叫：若角色在半空中，立即凍結重力並懸停擺出特寫姿勢
   */
  public onAerialUltimateActivated(fighter: AerialUltimateFighterState): boolean {
    if (fighter.isGrounded) {
      return false
    }

    fighter.ignoreGravity = true
    fighter.velocity.x *= 0.15
    fighter.velocity.y = 0
    return true
  }

  /**
   * 2. ACTIVE_REALTIME 判定期間依大招類型更新空中軌跡與回場資源
   */
  public stepAerialActivePhysics(
    fighter: AerialUltimateFighterState,
    archetype: UltimateArchetype,
    stickY: number,
    dashSpeed: number,
  ): void {
    if (fighter.isGrounded) {
      fighter.ignoreGravity = false
      return
    }

    switch (archetype) {
      case 'DASH_GRAB': {
        fighter.ignoreGravity = true
        const clampedStickY = THREE.MathUtils.clamp(stickY, -1, 1)
        const pitchRad = clampedStickY * (Math.PI / 9) // 最大 ±20° 斜向空中追擊
        fighter.velocity.x = Math.cos(pitchRad) * dashSpeed * fighter.facingSign
        fighter.velocity.y = Math.sin(pitchRad) * dashSpeed
        break
      }

      case 'FULLSCREEN_BEAM': {
        fighter.ignoreGravity = true
        fighter.velocity.set(0, 0)
        break
      }

      case 'RETICLE_SNIPE': {
        fighter.ignoreGravity = true
        fighter.velocity.set(0, 14.0)
        break
      }

      case 'TRANSFORMATION': {
        fighter.ignoreGravity = false
        fighter.remainingAirJumps = fighter.maxAirJumps
        fighter.hasUsedUpSpecial = false
        break
      }
    }
  }

  /**
   * 3. 客製化大招過場動畫結束、還原回主場地時呼叫：
   * 重置二段跳與上必殺回場資源，並賦予微幅向上浮力，避免在場外播完大招直接墜海自爆
   */
  public onAerialCutsceneRestored(
    fighter: AerialUltimateFighterState,
    bottomBlastZoneY: number,
  ): void {
    fighter.ignoreGravity = false

    if (!fighter.isGrounded) {
      fighter.remainingAirJumps = fighter.maxAirJumps
      fighter.hasUsedUpSpecial = false
      fighter.postUltimateSafetyFrames = 18

      fighter.velocity.x *= 0.25
      fighter.velocity.y = 4.6

      const minSafeY = bottomBlastZoneY + 3.5
      if (fighter.position.y < minSafeY) {
        fighter.position.y = minSafeY
      }
    }
  }

  /**
   * 4. 空中大招揮空或一般彈幕結束時呼叫：解除重力凍結並保留回場能力
   */
  public onAerialUltimateEnded(fighter: AerialUltimateFighterState): void {
    fighter.ignoreGravity = false
    if (!fighter.isGrounded && fighter.velocity.y > 0) {
      fighter.velocity.y *= 0.35
    }
  }
}

export const aerialUltimateHandler = new AerialUltimatePhysicsHandler()

/**
 * 計算克勞德／艾克類大招砸地結束還原回主場地時的安全 Y 座標：
 * 若下方有主舞台或浮空平台，將雙方精準對齊平台表面引發砸地衝擊波；
 * 若在場外深淵上方，則保留安全高度避免墜海。
 */
export function resolveSlamRestoreGroundY(
  worldX: number,
  originalWorldY: number,
  platforms: ReadonlyArray<{ minX: number; maxX: number; topY: number }>,
  bottomBlastZoneY: number,
): { restoredY: number; landedOnSolidGround: boolean } {
  let highestGroundBelow = -Infinity

  for (let i = 0; i < platforms.length; i++) {
    const p = platforms[i]
    if (worldX >= p.minX && worldX <= p.maxX && p.topY <= originalWorldY + 1.5) {
      if (p.topY > highestGroundBelow) {
        highestGroundBelow = p.topY
      }
    }
  }

  if (highestGroundBelow > -Infinity) {
    return { restoredY: highestGroundBelow, landedOnSolidGround: true }
  }

  return {
    restoredY: Math.max(originalWorldY, bottomBlastZoneY + 4.5),
    landedOnSolidGround: false,
  }
}
