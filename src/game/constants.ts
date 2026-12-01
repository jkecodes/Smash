// ---- 2.5D：所有戰鬥發生在 X(水平) / Y(垂直) 平面，Z 軸鎖定為 0 ----
export const GRAVITY = -34
export const STAGE_HALF = { x: 9, y: 0.5, z: 2.5 } // 平台頂面 y=0
export const BLAST = { x: 32, minY: -20, maxY: 34 }
export const RUN_SPEED = 8.5
export const AIR_SPEED = 7.5
export const GROUND_ACCEL = 70
export const AIR_ACCEL = 28
export const JUMP_VEL = 14.5
export const MAX_JUMPS = 2
/** 可在同一次滯空中連續使用多次的「上+特招」（其餘預設 1 次）。key = 技能 id */
export const AIR_UP_USES: Record<string, number> = {
  'nova.skyBlade': 2, 'robot.thruster': 2, 'alien.antigrav': 2,
  'gojo.up': 2, 'sam.up': 2, 'sojo.up': 2, 'yodaka.up': 3, 'hibari.up': 3, 'youmu.up': 2, 'miyabi.up': 2, 'blinky.up': 2, 'nona.up': 2, 'jinhsi.up': 2, 'acheron.up': 2, 'temari.up': 2, 'ladyfrog.up': 2, 'deku.up': 2, 'saki.up': 2, 'kotone.up': 2,
  'reimu.skyFloat': 2, 'marisa.starRise': 2, 'diddy.up': 2, 'chuck.up': 2,
}
export const MAX_DAMAGE = 999
export const START_STOCKS = 3
/** 全部招式冷卻的倍率（0.38 = 冷卻大幅縮短；招式資料裡的 cooldownMs 維持原值） */
export const COOLDOWN_SCALE = 0.38
export const ENERGY_MAX = 100
export const ENERGY_REGEN = 6 // /sec
export const SHIELD_MAX = 100
export const HALF = 0.5 // 方塊角色半邊長
/** 穿透式層板：頂面高度 y、中心 x、寬度 w。可從下方跳穿，站在上面，向下推可穿下去。 */
export const PLATFORMS = [
  { x: -4.8, y: 2.3, w: 3.6 },
  { x: 4.8, y: 2.3, w: 3.6 },
  { x: 0, y: 4.6, w: 3.6 },
] as const
export const PLATFORM_THICKNESS = 0.25
export const DROP_THROUGH_MS = 300
// 抓邊
export const LEDGE_X = STAGE_HALF.x
export const LEDGE_HANG_MS = 10000
export const LEDGE_REGRAB_MS = 800
export const SPAWN_X = { p1: -4, p2: 4 } as const

/**
 * 逆境增傷（% 數越高越痛，同大亂鬥路卡利歐「波導」機制）：
 * 指定角色自身累積的損傷 % 越高，造成的傷害與擊飛力隨之大幅成長（150% 達上限）。
 */
export interface AuraRageDef {
  label: string
  color: string
  maxDmgBonus: number // 150% 時額外傷害倍率（例如 0.65 = 最高 1.65 倍傷害）
  maxKbBonus: number  // 150% 時額外擊飛倍率（例如 0.42 = 最高 1.42 倍擊飛）
}
export const AURA_RAGE_CHARS: Record<string, AuraRageDef> = {
  deku: { label: 'OFA 突破', color: '#22c55e', maxDmgBonus: 0.65, maxKbBonus: 0.42 },
  bakugo: { label: '爆裂狂怒', color: '#f97316', maxDmgBonus: 0.6, maxKbBonus: 0.4 },
  hutao: { label: '蝶引壓血', color: '#ef4444', maxDmgBonus: 0.7, maxKbBonus: 0.42 },
  sukuna: { label: '詛咒興起', color: '#dc2626', maxDmgBonus: 0.6, maxKbBonus: 0.38 },
  chihiro: { label: '銘記憎恨', color: '#38bdf8', maxDmgBonus: 0.58, maxKbBonus: 0.38 },
  gojo: { label: '瀕死覺醒', color: '#a855f7', maxDmgBonus: 0.58, maxKbBonus: 0.36 },
  ryu: { label: '殺意波動', color: '#ef4444', maxDmgBonus: 0.62, maxKbBonus: 0.42 },
  firefly: { label: '燃燒生命', color: '#fb923c', maxDmgBonus: 0.62, maxKbBonus: 0.4 },
  taiki: { label: '賽點鬥志', color: '#0ea5e9', maxDmgBonus: 0.55, maxKbBonus: 0.35 },
  kong: { label: '巨猩狂怒', color: '#eab308', maxDmgBonus: 0.6, maxKbBonus: 0.42 },
}

export function auraRageOf(charId: string, damage: number): { dmgMult: number; kbMult: number; ratio: number; def: AuraRageDef } | null {
  const def = AURA_RAGE_CHARS[charId]
  if (!def) return null
  const ratio = Math.max(0, Math.min(1, damage / 150))
  return {
    dmgMult: 1 + ratio * def.maxDmgBonus,
    kbMult: 1 + ratio * def.maxKbBonus,
    ratio,
    def,
  }
}
