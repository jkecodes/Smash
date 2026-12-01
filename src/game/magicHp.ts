/**
 * 魔法生命值：伊奇、黛絲卡菈思每個召喚的魔法都有自己的 HP（顯示在玩家框）。
 * 使用魔法會消耗該魔法的 HP；HP 不夠就叫不出來；沒在用時 HP 會慢慢回復。
 * 凜太郎／薰子的同學：開局與重生時 0%，慢慢回復到 100% 才能叫出來；上場後以 % 累積傷害，達 100% 以上再被打一下就出局。
 */
import { ALL_FIGHTER_IDS, type CharacterId, type FighterId } from './types'
import { useGameStore } from './store'
import { runtime, removeSummon } from './runtime'

/** summon＝這個魔法對應的召喚物名字（有填代表「每叫一隻就扣一次，而且那隻還在場上時不回血」） */
export interface MagicDef { key: string; label: string; icon: string; color: string; skills: string[]; cost: number; regen: number; summon?: string }
export interface MagicState { def: MagicDef; hp: number }

const M = (key: string, label: string, icon: string, color: string, skills: string[], cost: number, regen = 7): MagicDef => ({ key, label, icon, color, skills, cost, regen })
const C = (key: string, label: string, icon: string, color: string, skills: string[], cost = 100, regen = 7): MagicDef => ({ key, label, icon, color, skills, cost, regen, summon: label })

export const MAGICS: Partial<Record<CharacterId, MagicDef[]>> = {
  ichi: [
    M('fox', '雷狐', '🦊', '#facc15', ['ichi.s1'], 30),
    M('shark', '冰鯊', '🦈', '#38bdf8', ['ichi.side'], 35),
    M('spider', '檻蜘蛛', '🕷️', '#94a3b8', ['ichi.up'], 40),
    M('mushroom', '菌茸', '🍄', '#86efac', ['ichi.down'], 45),
    M('baku', '夢貘', '🌙', '#c084fc', ['ichi.s2'], 50),
  ],
  desscaras: [
    M('yatsu', '綱龍', '🐉', '#f5f5f4', ['desscaras.side', 'desscaras.s2'], 40),
    M('ding', '象鐘', '🔔', '#facc15', ['desscaras.down'], 60, 5),
    M('tortle', '籠龜', '🐢', '#d6c9a3', ['desscaras.up'], 40),
    M('lazud', '拉茲德', '🌟', '#fde68a', ['desscaras.fSmash'], 35),
    M('kizashi', '爆蛸', '🐙', '#ef4444', ['desscaras.dSmash'], 45),
  ],
  rintaro: [
    C('saku', '夏澤朔', '📘', '#38bdf8', ['rintaro.s2'], 100, 7),
    C('shohei', '宇佐美翔平', '🎨', '#f59e0b', ['rintaro.s2'], 100, 7),
    C('ayato', '依田絢斗', '🏂', '#4ade80', ['rintaro.s2'], 100, 7),
  ],
  kaoruko: [
    C('subaru', '保科昴', '☕', '#e2e8f0', ['kaoruko.s2'], 100, 7),
    C('madoka', '柚原圓', '🎮', '#f472b6', ['kaoruko.s2'], 100, 7),
    C('ayu', '澤渡亞由美', '📒', '#c084fc', ['kaoruko.s2'], 100, 7),
    C('chisa', '源千紗', '🎻', '#fbbf24', ['kaoruko.s2'], 100, 7),
    C('suzuka', '淺倉鈴香', '👟', '#34d399', ['kaoruko.s2'], 100, 7),
  ],
}

const states: Partial<Record<FighterId, MagicState[]>> = {}
/** 召喚類角色目前選中的是第幾位（下+特招切換） */
const picked: Partial<Record<FighterId, number>> = {}

const initHpOf = (def: MagicDef) => (def.summon ? 0 : 100)

export function resetMagic() {
  for (const k of Object.keys(picked)) delete picked[k as FighterId]
  const sel = useGameStore.getState().selection
  for (const id of ALL_FIGHTER_IDS) {
    const defs = MAGICS[sel[id]]
    states[id] = defs ? defs.map((def) => ({ def, hp: initHpOf(def) })) : undefined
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
    if (defs) states[id] = defs.map((def) => ({ def, hp: initHpOf(def) }))
  }
  return states[id]
}

const find = (id: FighterId, skillId: string) => getMagic(id)?.find((m) => m.def.skills.includes(skillId))
/** 這招牽涉到的「召喚物魔法」（可能不只一個，例如特招 2 同時叫好幾位） */
const summonAll = (id: FighterId) => (getMagic(id) ?? []).filter((m) => m.def.summon)
const pickedIdx = (id: FighterId) => { const n = summonAll(id).length; return n ? ((picked[id] ?? 0) % n + n) % n : 0 }
/** 目前選中的召喚物魔法（沒有召喚類的角色回 undefined） */
export const magicPicked = (id: FighterId) => summonAll(id)[pickedIdx(id)]
/** 切換到下一位；若場上有舊的常駐同學召喚物則收回，並回傳新選中的那一位 */
export function magicCycle(id: FighterId) {
  picked[id] = pickedIdx(id) + 1
  const next = magicPicked(id)
  // 切換成別人時，原本場上的常駐同學消失（大招限時召喚物 durationMs < 1e6 不受影響）
  for (let i = runtime.summons.length - 1; i >= 0; i--) {
    const s = runtime.summons[i]
    if (s.owner === id && s.kind === 'classmate' && s.durationMs >= 1e6 && s.label !== next?.def.summon) {
      removeSummon(s.id)
    }
  }
  return next
}
/** 這招是不是「叫召喚物」的招式，是的話回傳目前選中的那一位 */
const summonMagics = (id: FighterId, skillId: string) => { const p = magicPicked(id); return p && p.def.skills.includes(skillId) ? [p] : [] }
/** 這招用到的魔法 HP 夠不夠 */
export function magicCanUse(id: FighterId, skillId: string): boolean {
  const sm = summonMagics(id, skillId)
  if (sm.length) {
    // 召喚類：選中的那一位還沒以常駐召喚物待在場上，且血量足夠即可叫出
    return sm.some((m) => m.hp >= m.def.cost && !runtime.summons.some((s) => s.owner === id && s.durationMs >= 1e6 && s.label === m.def.summon))
  }
  const m = find(id, skillId)
  if (m && VAR_COST.has(skillId)) return m.hp >= VAR_MIN // 依長度計費的招式：出招只要求有一點點生命值，實際消耗在伸出去時才扣
  return !m || m.hp >= m.def.cost
}
/** 依「伸出去的長度」計費的招式（綱龍）：每伸出 1 格扣 DRAGON_COST_PER_UNIT 點，伸越長扣越多 */
const VAR_COST = new Set(['desscaras.side'])
const VAR_MIN = 8
export const DRAGON_COST_PER_UNIT = 3.5
/** 依長度扣魔法 HP（伸出 len 格）。回傳 false＝生命值用完了（龍該縮回來／消失） */
export function magicSpendLen(id: FighterId, skillId: string, len: number): boolean {
  const m = find(id, skillId)
  if (!m) return true
  m.hp = Math.max(0, m.hp - len * DRAGON_COST_PER_UNIT)
  return m.hp > 0
}
/** 目前這招對應的魔法 HP */
export function magicHpOf(id: FighterId, skillId: string): number { return find(id, skillId)?.hp ?? 100 }
/** 召喚物生出來時檢查這位同學是否被選中、場上尚未重複且血量足夠（不扣光血量，留著當場上 HP） */
export function magicTrySummon(id: FighterId, skillId: string, label: string): boolean {
  const registered = summonAll(id).some((x) => x.def.skills.includes(skillId))
  if (!registered) return true // 這招本來就不受召喚魔法管（例如大招）
  const m = summonMagics(id, skillId).find((x) => x.def.summon === label)
  if (!m) return false // 不是目前選中的那一位
  if (runtime.summons.some((s) => s.owner === id && s.durationMs >= 1e6 && s.label === label)) return false // 同一個同學最多只能叫一隻
  if (m.hp < m.def.cost) return false
  return true
}
/** 同學召喚物受到攻擊時扣除其血量；回傳 true 代表血量歸 0 應退場 */
export function magicDamageSummon(id: FighterId, label: string | undefined, dmg: number): boolean {
  if (!label) return false
  const m = summonAll(id).find((x) => x.def.summon === label)
  if (!m) return false
  m.hp = Math.max(0, m.hp - dmg)
  return m.hp <= 0
}
/** 有血量的召喚物掉出場外或被打出局時，血量直接歸 0 */
export function magicZeroSummon(id: FighterId, label: string | undefined) {
  if (!label) return
  const m = summonAll(id).find((x) => x.def.summon === label)
  if (m) m.hp = 0
}
export function magicSpend(id: FighterId, skillId: string) {
  if (summonMagics(id, skillId).length) return // 召喚類在場上承受傷害才扣血
  if (VAR_COST.has(skillId)) return
  const m = find(id, skillId)
  if (m) m.hp = Math.max(0, m.hp - m.def.cost)
}
export function stepMagic(dt: number) {
  for (const id of ALL_FIGHTER_IDS) for (const m of getMagic(id) ?? []) {
    // 常駐同學召喚物還在場上時不回血；收回去（切換或被打倒／出場）才開始回
    if (m.def.summon && runtime.summons.some((s) => s.owner === id && s.durationMs >= 1e6 && s.label === m.def.summon)) continue
    m.hp = Math.min(100, m.hp + m.def.regen * dt)
  }
}
/** 被擊倒：非召喚魔法補滿；同學召喚物血量歸 0，之後慢慢回復 */
export function refillMagic(id: FighterId) { for (const m of states[id] ?? []) m.hp = initHpOf(m.def) }
/** 重生瞬間：同學召喚物血量歸 0（避免等待重生期間先回了一些血） */
export function zeroSummonMagic(id: FighterId) { for (const m of states[id] ?? []) if (m.def.summon) m.hp = 0 }
