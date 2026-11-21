/**
 * 魔法生命值：伊奇、笛絲卡菈絲每個召喚的魔法都有自己的 HP（顯示在玩家框）。
 * 使用魔法會消耗該魔法的 HP；HP 不夠就叫不出來；沒在用時 HP 會慢慢回復。
 */
import { ALL_FIGHTER_IDS, type CharacterId, type FighterId } from './types'
import { useGameStore } from './store'

export interface MagicDef { key: string; label: string; icon: string; color: string; skills: string[]; cost: number; regen: number }
export interface MagicState { def: MagicDef; hp: number }

const M = (key: string, label: string, icon: string, color: string, skills: string[], cost: number, regen = 7): MagicDef => ({ key, label, icon, color, skills, cost, regen })

export const MAGICS: Partial<Record<CharacterId, MagicDef[]>> = {
  ichi: [
    M('fox', '雷狐', '🦊', '#facc15', ['ichi.s1'], 30),
    M('shark', '冰鯊', '🦈', '#38bdf8', ['ichi.side'], 35),
    M('spider', '檻蜘蛛', '🕷️', '#94a3b8', ['ichi.up'], 40),
    M('mushroom', '菌茸', '🍄', '#86efac', ['ichi.down'], 45),
    M('baku', '夢貘', '🌙', '#c084fc', ['ichi.s2'], 50),
  ],
  desscaras: [
    M('yatsu', '綱龍', '🐉', '#f5f5f4', ['desscaras.side'], 40),
    M('ding', '象鐘', '🔔', '#facc15', ['desscaras.down'], 60, 5),
    M('tortle', '籠龜', '🐢', '#d6c9a3', ['desscaras.up', 'desscaras.s2'], 40),
    M('lazud', '拉茲德', '🌟', '#fde68a', ['desscaras.fSmash'], 35),
    M('kizashi', '爆蛸', '🐙', '#ef4444', ['desscaras.dSmash'], 45),
  ],
}

const states: Partial<Record<FighterId, MagicState[]>> = {}

export function resetMagic() {
  const sel = useGameStore.getState().selection
  for (const id of ALL_FIGHTER_IDS) {
    const defs = MAGICS[sel[id]]
    states[id] = defs ? defs.map((def) => ({ def, hp: 100 })) : undefined
  }
}
/** 取得（必要時自動建立）該玩家的魔法 HP：即使遊戲中途熱更新或沒經過 reset，也能正常顯示 */
/** 連線同步：魔法 HP */
export const netExportMagic = () => Object.fromEntries(ALL_FIGHTER_IDS.flatMap((id) => { const m = getMagic(id); return m ? [[id, m.map((x) => Math.round(x.hp))]] : [] }))
export function netImportMagic(d: any) {
  if (!d) return
  for (const id of ALL_FIGHTER_IDS) { const m = getMagic(id); if (m && d[id]) m.forEach((x, i) => { if (typeof d[id][i] === 'number') x.hp = d[id][i] }) }
}

export function getMagic(id: FighterId): MagicState[] | undefined {
  if (states[id] === undefined) {
    const defs = MAGICS[useGameStore.getState().selection[id]]
    if (defs) states[id] = defs.map((def) => ({ def, hp: 100 }))
  }
  return states[id]
}

const find = (id: FighterId, skillId: string) => getMagic(id)?.find((m) => m.def.skills.includes(skillId))
/** 這招用到的魔法 HP 夠不夠 */
export function magicCanUse(id: FighterId, skillId: string): boolean {
  const m = find(id, skillId)
  return !m || m.hp >= m.def.cost
}
/** 出招時消耗魔法 HP */
export function magicSpend(id: FighterId, skillId: string) {
  const m = find(id, skillId)
  if (m) m.hp = Math.max(0, m.hp - m.def.cost)
}
export function stepMagic(dt: number) {
  for (const id of ALL_FIGHTER_IDS) for (const m of getMagic(id) ?? []) m.hp = Math.min(100, m.hp + m.def.regen * dt)
}
/** 被擊倒：魔法 HP 全部補滿（重生） */
export function refillMagic(id: FighterId) { for (const m of states[id] ?? []) m.hp = 100 }
