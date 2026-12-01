/**
 * 彈幕過熱（Projectile Heat）：防止站在原地無腦連發大量投射物。
 *  · 每次施放「會發射投射物」的招式就累積熱度；站在原地發射累積 1.6 倍，邊移動／空中發射只累積 0.8 倍。
 *  · 熱度超過 45% 起，投射物傷害與擊退逐步衰減（最低 55%）。
 *  · 熱度達 100% →「過熱」2.2 秒：所有投射物招式暫時鎖住，冒煙提示。
 *  · 熱度會自然冷卻：停火 0.6 秒後開始降，移動中／空中冷卻得更快（30%/秒，站著只有 12%/秒）。
 *  → 邊跑邊打、與近戰交替使用完全不受影響；只有站樁連發會被懲罰。
 */
import type { ActiveSkill, FighterState } from './types'

export interface HeatState { heat: number; overheatMs: number; sinceCastMs: number; fxT: number }

const heatStates: Record<string, HeatState> = {}
/** 曾經實際發射過投射物的招式（過熱時鎖住這些招式） */
export const projSkillIds = new Set<string>()

export const HEAT_MAX = 100
const OVERHEAT_MS = 2200
const DECAY_DELAY_MS = 600
const DECAY_STILL = 12
const DECAY_MOVING = 30
const PENALTY_START = 45

const stateOf = (id: string) => (heatStates[id] ??= { heat: 0, overheatMs: 0, sinceCastMs: 9999, fxT: 0 })

export const getProjHeat = (id: string): HeatState | null => heatStates[id] ?? null

export function resetProjHeat() {
  for (const k of Object.keys(heatStates)) delete heatStates[k]
}
export function resetProjHeatFor(id: string) {
  delete heatStates[id]
}

/** 這招現在因為過熱而被鎖住嗎 */
export function isProjLocked(id: string, skillId: string): boolean {
  const s = heatStates[id]
  return !!s && s.overheatMs > 0 && projSkillIds.has(skillId)
}

const multOf = (heat: number) => (heat <= PENALTY_START ? 1 : Math.max(0.55, 1 - ((heat - PENALTY_START) / (HEAT_MAX - PENALTY_START)) * 0.45))

/**
 * 招式發射投射物時呼叫：同一次施放只累積一次熱度（多發彈幕也只算一次），回傳該次投射物的威力倍率。
 */
export function noteProjectileCast(f: FighterState, sk: ActiveSkill): { mult: number; firstNote: boolean; overheated: boolean } {
  if (sk.def.requiresUlt) return { mult: 1, firstNote: false, overheated: false }
  projSkillIds.add(sk.def.id)
  if (sk.scratch._heatNoted) return { mult: (sk.scratch._heatMult as number) ?? 1, firstNote: false, overheated: false }
  sk.scratch._heatNoted = true
  const s = stateOf(f.id)
  const still = f.grounded && Math.abs(f.vel[0]) < 1.6
  const base = sk.slot === 'attack' ? 7 : sk.slot === 'skill2' ? 22 : 16
  s.heat = Math.min(HEAT_MAX, s.heat + base * (still ? 1.6 : 0.8))
  s.sinceCastMs = 0
  const mult = multOf(s.heat)
  sk.scratch._heatMult = mult
  let overheated = false
  if (s.heat >= HEAT_MAX && s.overheatMs <= 0) {
    s.overheatMs = OVERHEAT_MS
    overheated = true
  }
  return { mult, firstNote: true, overheated }
}

/** 每幀冷卻；回傳 true 代表這一幀該冒一次過熱煙 */
export function stepProjHeat(f: FighterState, dt: number): boolean {
  const s = heatStates[f.id]
  if (!s) return false
  const dtMs = dt * 1000
  if (s.overheatMs > 0) {
    s.overheatMs -= dtMs
    if (s.overheatMs <= 0) { s.overheatMs = 0; s.heat = 40 }
    s.fxT -= dtMs
    if (s.fxT <= 0) { s.fxT = 140; return true }
    return false
  }
  s.sinceCastMs += dtMs
  if (s.sinceCastMs < DECAY_DELAY_MS) return false
  const moving = !f.grounded || Math.abs(f.vel[0]) > 3
  s.heat = Math.max(0, s.heat - (moving ? DECAY_MOVING : DECAY_STILL) * dt)
  if (s.heat <= 0) delete heatStates[f.id]
  return false
}
