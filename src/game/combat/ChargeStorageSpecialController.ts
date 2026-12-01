import type { FighterId } from '../types'

export interface StoredChargeSlot {
  skillId: string
  chargeRatio: number
}

/**
 * 集氣保留型飛行道具／蓄力特招控制器（Charge-Storage Specials）：
 * 蓄力中按下防禦或跳躍可立刻取消並保留進度；
 * 下次發動同一蓄力招時：
 * - 若已達 100%（>= 0.99），直接滿蓄力瞬發
 * - 否則從保留的比例繼續往上蓄力
 */
export class ChargeStorageSpecialController {
  private readonly slots = new Map<FighterId, StoredChargeSlot>()

  public getChargeRatio(fighterId: FighterId, skillId?: string): number {
    const slot = this.slots.get(fighterId)
    if (!slot) return 0
    if (skillId && slot.skillId !== skillId) return 0
    return slot.chargeRatio
  }

  public onChargeSpecialStarted(fighterId: FighterId, skillId: string): {
    mode: 'FIRE_IMMEDIATELY' | 'RESUME_OR_CHARGE'
    initialRatio: number
  } {
    const slot = this.slots.get(fighterId)
    if (!slot || slot.skillId !== skillId || slot.chargeRatio <= 0.01) {
      return { mode: 'RESUME_OR_CHARGE', initialRatio: 0 }
    }
    if (slot.chargeRatio >= 0.99) {
      this.slots.delete(fighterId)
      return { mode: 'FIRE_IMMEDIATELY', initialRatio: 1 }
    }
    const r = slot.chargeRatio
    this.slots.delete(fighterId)
    return { mode: 'RESUME_OR_CHARGE', initialRatio: r }
  }

  public storeCharge(fighterId: FighterId, skillId: string, ratio: number): void {
    const clamped = Math.max(0, Math.min(1, ratio))
    if (clamped <= 0.05) {
      this.slots.delete(fighterId)
      return
    }
    this.slots.set(fighterId, { skillId, chargeRatio: clamped })
  }

  public consumeOnFire(fighterId: FighterId): void {
    this.slots.delete(fighterId)
  }

  public onInterruptedByHit(fighterId: FighterId): void {
    const slot = this.slots.get(fighterId)
    if (slot) {
      slot.chargeRatio *= 0.5
      if (slot.chargeRatio <= 0.05) this.slots.delete(fighterId)
    }
  }

  public resetFighter(fighterId: FighterId): void {
    this.slots.delete(fighterId)
  }

  public resetAll(): void {
    this.slots.clear()
  }
}

export const chargeStorageController = new ChargeStorageSpecialController()
