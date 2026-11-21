import { sfx } from '../audio'
import { addFx } from '../runtime'
import { ALL_FIGHTER_IDS, type FighterId, type Vec3 } from '../types'

export type BlockTier = 'dirt' | 'wood' | 'stone' | 'iron' | 'gold' | 'diamond'

export interface SteveBlock {
  id: number
  owner: FighterId
  x: number
  y: number
  ttlMs: number
  maxTtlMs: number
  tier: BlockTier
}

export const TIER_COLORS: Record<BlockTier, { top: string; side: string; label: string }> = {
  dirt: { top: '#4ade80', side: '#78350f', label: '泥土' },
  wood: { top: '#d97706', side: '#92400e', label: '木頭' },
  stone: { top: '#94a3b8', side: '#475569', label: '石頭' },
  iron: { top: '#e2e8f0', side: '#94a3b8', label: '鐵礦' },
  gold: { top: '#facc15', side: '#a16207', label: '金礦' },
  diamond: { top: '#22d3ee', side: '#0891b2', label: '鑽石' },
}

export const SWORD_TIERS = [
  { label: '木劍', color: '#d97706', dmgMult: 1.0, kbMult: 1.0 },
  { label: '石劍', color: '#94a3b8', dmgMult: 1.12, kbMult: 1.08 },
  { label: '鐵劍', color: '#e2e8f0', dmgMult: 1.24, kbMult: 1.16 },
  { label: '金劍', color: '#facc15', dmgMult: 1.36, kbMult: 1.24 },
  { label: '鑽石劍', color: '#22d3ee', dmgMult: 1.5, kbMult: 1.35 },
] as const

/** 挖到什麼就升級成對應的劍：木頭→木劍、石頭→石劍、鐵礦→鐵劍、金礦→金劍、鑽石→鑽石劍（泥土不升級）。只會升級不會降級 */
const SWORD_OF: Record<BlockTier, number> = { dirt: -1, wood: 0, stone: 1, iron: 2, gold: 3, diamond: 4 }
/** 挖礦掉落機率：越稀有越難挖到 */
const DROPS: [BlockTier, number][] = [['dirt', 0.3], ['wood', 0.24], ['stone', 0.22], ['iron', 0.12], ['gold', 0.07], ['diamond', 0.05]]
const rollDrop = (): BlockTier => {
  let r = Math.random()
  for (const [t, w] of DROPS) { if ((r -= w) <= 0) return t }
  return 'dirt'
}
const TIER_ORDER: BlockTier[] = ['dirt', 'wood', 'stone', 'iron', 'gold', 'diamond']
const MAX_MATERIALS = 16
const MAX_BLOCKS_PER_PLAYER = 8
const BLOCK_TTL_MS = 6500

let nextId = 1
let blocks: SteveBlock[] = []
const inv: Record<FighterId, { count: number; tierIdx: number; mineMs: number; swordTier: number; minesForSword: number; mining: boolean; lastDrop: BlockTier | null }> = Object.fromEntries(
  ALL_FIGHTER_IDS.map((id) => [id, { count: 6, tierIdx: 1, mineMs: 0, swordTier: 0, minesForSword: 0, mining: false, lastDrop: null as BlockTier | null }])
) as any

/** 連線同步：房主匯出方塊與背包，房客匯入 */
export function netExportSteve() {
  return { b: blocks.map((b) => ({ ...b, ttlMs: Math.round(b.ttlMs) })), i: Object.fromEntries(ALL_FIGHTER_IDS.map((id) => [id, { ...inv[id], mineMs: Math.round(inv[id].mineMs) }])) }
}
export function netImportSteve(d: any) {
  if (!d) return
  blocks = d.b ?? []
  for (const id of ALL_FIGHTER_IDS) if (d.i?.[id]) inv[id] = { ...d.i[id] }
}

export function resetSteveBlocks() {
  blocks = []
  for (const id of ALL_FIGHTER_IDS) {
    inv[id] = { count: 6, tierIdx: 1, mineMs: 0, swordTier: 0, minesForSword: 0, mining: false, lastDrop: null }
  }
}

export function getSteveBlocks(): readonly SteveBlock[] {
  return blocks
}

export function getSteveInv(id: FighterId): { count: number; tier: BlockTier; sword: (typeof SWORD_TIERS)[number]; swordIdx: number; mining: boolean; lastDrop: BlockTier | null } {
  const st = inv[id]
  return { count: st.count, tier: TIER_ORDER[st.tierIdx % TIER_ORDER.length], sword: SWORD_TIERS[st.swordTier], swordIdx: st.swordTier, mining: st.mining, lastDrop: st.lastDrop }
}

export function getSteveSwordMult(id: FighterId) {
  return SWORD_TIERS[inv[id]?.swordTier ?? 0]
}

/** 設定「正在挖礦」狀態（頭像會換成鎬子；結束時由技能 onEnd 清除） */
export function setSteveMining(id: FighterId, on: boolean) { if (inv[id]) inv[id].mining = on }

export function mineSteveStep(id: FighterId, dtMs: number, pos: Vec3) {
  const st = inv[id]
  st.mining = true
  st.mineMs += dtMs
  if (st.mineMs < 420) return
  st.mineMs -= 420
  const drop = rollDrop()
  st.lastDrop = drop
  st.count = Math.min(MAX_MATERIALS, st.count + 1)
  st.tierIdx = TIER_ORDER.indexOf(drop) // 放置的方塊用最近挖到的材質
  const up = SWORD_OF[drop]
  if (up > st.swordTier) {
    st.swordTier = up
    const sw = SWORD_TIERS[st.swordTier]
    sfx('perfect')
    addFx({ kind: 'ring', pos: [pos[0], pos[1] + 0.2, 0], color: sw.color, ttl: 420, radius: 2.0, plane: 'vertical' })
    addFx({ kind: 'burst', pos: [pos[0], pos[1] + 0.4, 0], color: sw.color, ttl: 500, count: 18, speed: 6, size: 0.16 })
  }
  sfx('block')
  addFx({ kind: 'burst', pos: [pos[0], Math.max(0, pos[1] - 0.3), 0], color: TIER_COLORS[drop].top, ttl: 260, count: 8, speed: 4.5, size: 0.14 })
}

export function tryPlaceSteveBlock(owner: FighterId, rawX: number, rawY: number, stageHalfX: number): boolean {
  const st = inv[owner]
  if (st.count <= 0) return false
  const x = Math.round(rawX)
  const y = Math.round((rawY - 0.95) * 2) / 2

  // 不能放太遠、太高或太低
  if (Math.abs(x) > stageHalfX + 3.2) return false
  if (y < -2.5 || y > 8.5) return false
  if (blocks.some((b) => Math.abs(b.x - x) < 0.85 && Math.abs(b.y - y) < 0.85)) return false

  st.count -= 1
  const tier = TIER_ORDER[st.tierIdx % TIER_ORDER.length]
  const owned = blocks.filter((b) => b.owner === owner)
  if (owned.length >= MAX_BLOCKS_PER_PLAYER) {
    const oldest = owned[0]
    blocks = blocks.filter((b) => b.id !== oldest.id)
    addFx({ kind: 'burst', pos: [oldest.x, oldest.y, 0], color: TIER_COLORS[oldest.tier].side, ttl: 220, count: 6, speed: 3, size: 0.12 })
  }

  blocks.push({ id: nextId++, owner, x, y, ttlMs: BLOCK_TTL_MS, maxTtlMs: BLOCK_TTL_MS, tier })
  sfx('block')
  addFx({ kind: 'burst', pos: [x, y, 0], color: TIER_COLORS[tier].top, ttl: 240, count: 7, speed: 3.5, size: 0.13 })
  return true
}

export function stepSteveBlocks(dt: number) {
  if (!blocks.length) return
  const dtMs = dt * 1000
  const alive: SteveBlock[] = []
  for (const b of blocks) {
    b.ttlMs -= dtMs
    if (b.ttlMs > 0) alive.push(b)
    else addFx({ kind: 'burst', pos: [b.x, b.y, 0], color: TIER_COLORS[b.tier].side, ttl: 240, count: 8, speed: 3.5, size: 0.14 })
  }
  blocks = alive
}
