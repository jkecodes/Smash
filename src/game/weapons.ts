import { zouLast } from './skills/hakuriSkills'
import type { CharacterId, FighterId } from './types'

export interface WeaponInfo { icon: string; label: string; color?: string }

/** 玩家框的「目前武器」列：只有武器會變動的角色才顯示（史蒂夫的劍階另有專屬顯示） */
export function weaponOf(id: FighterId, charId: CharacterId): WeaponInfo | null {
  if (charId === 'hakuri') {
    const z = zouLast[id]
    return z ? { icon: z.emoji, label: z.name, color: z.color } : { icon: '⚔️', label: '漣家刀劍', color: '#e2e8f0' }
  }
  return null
}
