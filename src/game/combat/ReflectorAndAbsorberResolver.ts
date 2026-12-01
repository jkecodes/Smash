import type { FighterId } from '../types'

export interface ProjectileFieldInput {
  ownerId: FighterId
  damage: number
  isEnergyProjectile: boolean
  canBeReflected: boolean
  velX: number
  velY: number
}

export interface ProjectileFieldOutcome {
  intercepted: boolean
  action: 'NONE' | 'REFLECT' | 'ABSORB' | 'SHATTER'
  newOwnerId: FighterId
  newVelX: number
  newVelY: number
  newDamageMult: number
  healAmount: number
}

/**
 * 反射盾與能量吸收仲裁器：
 * - REFLECT：反轉投射物速度與所有權並附加 1.4x 威力，但單發超過 50% 上限時力場碎裂
 * - ABSORB：僅對能量型投射物有效，吞噬彈幕並按原傷 1.5x ~ 2.0x 扣減自身累積 %
 */
export class ReflectorAndAbsorberResolver {
  private readonly _result: ProjectileFieldOutcome = {
    intercepted: false,
    action: 'NONE',
    newOwnerId: 'p1',
    newVelX: 0,
    newVelY: 0,
    newDamageMult: 1,
    healAmount: 0,
  }

  public resolveHit(
    defenderId: FighterId,
    mode: 'REFLECT' | 'ABSORB',
    proj: ProjectileFieldInput,
    opts?: {
      reflectSpeedMult?: number
      reflectDamageMult?: number
      maxSingleHitDamage?: number
      absorbHealMult?: number
    },
  ): ProjectileFieldOutcome {
    this._result.intercepted = false
    this._result.action = 'NONE'
    this._result.newOwnerId = proj.ownerId
    this._result.newVelX = proj.velX
    this._result.newVelY = proj.velY
    this._result.newDamageMult = 1
    this._result.healAmount = 0

    if (defenderId === proj.ownerId) return this._result

    if (mode === 'REFLECT') {
      if (!proj.canBeReflected) return this._result
      const maxCap = opts?.maxSingleHitDamage ?? 50.0
      if (proj.damage > maxCap) {
        this._result.action = 'SHATTER'
        return this._result
      }
      const spdMult = opts?.reflectSpeedMult ?? 1.35
      this._result.intercepted = true
      this._result.action = 'REFLECT'
      this._result.newOwnerId = defenderId
      this._result.newVelX = -proj.velX * spdMult
      this._result.newVelY = -proj.velY * Math.min(1.2, spdMult)
      this._result.newDamageMult = opts?.reflectDamageMult ?? 1.4
      return this._result
    }

    if (mode === 'ABSORB' && proj.isEnergyProjectile) {
      this._result.intercepted = true
      this._result.action = 'ABSORB'
      this._result.healAmount = Math.max(0, proj.damage * (opts?.absorbHealMult ?? 1.65))
      return this._result
    }

    return this._result
  }
}

export const reflectorAndAbsorber = new ReflectorAndAbsorberResolver()
