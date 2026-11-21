import type { ZoneDef } from './types'

/** 班（Talking Ben）的藥劑輪替：每丟一瓶就換下一種，玩家框會顯示「下一瓶」是什麼顏色、什麼效果。 */
export interface BenPotion {
  name: string
  short: string
  color: string
  glyph: string
  explode: number
  dmgMult: number
  kbMult: number
  zone?: ZoneDef
}
export const BEN_POTIONS: BenPotion[] = [
  { name: '紅色・爆炸藥劑', short: '爆炸', color: '#ef4444', glyph: '🔴', explode: 3.1, dmgMult: 1.35, kbMult: 1.3 },
  { name: '綠色・毒圈藥劑', short: '毒圈', color: '#22c55e', glyph: '🟢', explode: 1.6, dmgMult: 0.7, kbMult: 0.7, zone: { radius: 3.2, durationMs: 4200, slowFactor: 0.85, color: '#22c55e', damagePerSec: 9 } },
  { name: '藍色・凍結藥劑', short: '緩速', color: '#38bdf8', glyph: '🔵', explode: 2.2, dmgMult: 0.8, kbMult: 0.55, zone: { radius: 3.4, durationMs: 3600, slowFactor: 0.35, color: '#38bdf8', damagePerSec: 2 } },
  { name: '黃色・重力藥劑', short: '吸引', color: '#facc15', glyph: '🟡', explode: 1.8, dmgMult: 0.75, kbMult: 0.6, zone: { radius: 3.4, durationMs: 2600, slowFactor: 0.8, color: '#facc15', damagePerSec: 3, pull: 16 } },
]
/** 每位玩家「下一瓶」要丟哪一種（索引） */
export const benPotion: Record<string, number> = {}
export const nextBenPotion = (id: string): BenPotion => BEN_POTIONS[(benPotion[id] ?? 0) % BEN_POTIONS.length]
