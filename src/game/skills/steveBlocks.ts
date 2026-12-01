import { sfx } from '../audio'
import { addFx, runtime } from '../runtime'
import { getPlatformPos, hasGround, platformSurfaceY, resolveStage, slopeAt } from '../stages'
import { getActiveFighterIds, useGameStore } from '../store'
import { ALL_FIGHTER_IDS, type FighterId, type Vec3 } from '../types'

export type BlockTier = 'dirt' | 'wood' | 'stone' | 'iron' | 'gold' | 'diamond'

export interface SteveBlock {
  id: number
  owner: FighterId
  x: number
  y: number
  ttlMs: number
  maxTtlMs: number
  hp: number
  maxHp: number
  flashMs?: number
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

export const TIER_STATS: Record<BlockTier, { hp: number; ttlMs: number; roughness: number; metalness: number }> = {
  dirt: { hp: 10, ttlMs: 4200, roughness: 0.92, metalness: 0.0 },
  wood: { hp: 18, ttlMs: 6500, roughness: 0.8, metalness: 0.0 },
  stone: { hp: 30, ttlMs: 9500, roughness: 0.85, metalness: 0.08 },
  iron: { hp: 46, ttlMs: 13000, roughness: 0.45, metalness: 0.55 },
  gold: { hp: 26, ttlMs: 8000, roughness: 0.3, metalness: 0.72 },
  diamond: { hp: 70, ttlMs: 18000, roughness: 0.22, metalness: 0.4 },
}

export const SWORD_TIERS = [
  { label: '木劍', color: '#d97706', dmgMult: 1.0, kbMult: 1.0, maxDurability: 10 },
  { label: '石劍', color: '#94a3b8', dmgMult: 1.06, kbMult: 1.04, maxDurability: 14 },
  { label: '鐵劍', color: '#e2e8f0', dmgMult: 1.12, kbMult: 1.08, maxDurability: 18 },
  { label: '金劍', color: '#facc15', dmgMult: 1.18, kbMult: 1.12, maxDurability: 8 },
  { label: '鑽石劍', color: '#22d3ee', dmgMult: 1.24, kbMult: 1.16, maxDurability: 18 },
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

type MaterialCounts = Record<BlockTier, number>
const makeDefaultMaterials = (): MaterialCounts => ({ dirt: 3, wood: 3, stone: 0, iron: 0, gold: 0, diamond: 0 })

/** 取得目前將被優先消耗的最低階材質（泥土 → 木頭 → 石頭 → 鐵 → 金 → 鑽石），保留高階鐵礦給礦車與鐵砧 */
function nextConsumeTier(mats: MaterialCounts | undefined, fallbackIdx: number): BlockTier {
  if (mats) {
    for (const t of TIER_ORDER) {
      if ((mats[t] ?? 0) > 0) return t
    }
  }
  return TIER_ORDER[fallbackIdx % TIER_ORDER.length]
}

let nextId = 1
let blocks: SteveBlock[] = []
const inv: Record<FighterId, { count: number; tierIdx: number; materials: MaterialCounts; mineMs: number; swordTier: number; swordDurability: number; minesForSword: number; mining: boolean; lastDrop: BlockTier | null }> = Object.fromEntries(
  ALL_FIGHTER_IDS.map((id) => [id, { count: 6, tierIdx: 0, materials: makeDefaultMaterials(), mineMs: 0, swordTier: 0, swordDurability: SWORD_TIERS[0].maxDurability, minesForSword: 0, mining: false, lastDrop: null as BlockTier | null }])
) as any

/** 連線同步：房主匯出方塊與背包，房客匯入 */
export function netExportSteve() {
  return { b: blocks.map((b) => ({ ...b, ttlMs: Math.round(b.ttlMs), hp: Math.round(b.hp * 10) / 10 })), i: Object.fromEntries(ALL_FIGHTER_IDS.map((id) => [id, { ...inv[id], materials: { ...inv[id].materials }, mineMs: Math.round(inv[id].mineMs) }])) }
}
export function netImportSteve(d: any) {
  if (!d) return
  blocks = d.b ?? []
  for (const id of ALL_FIGHTER_IDS) {
    if (d.i?.[id]) {
      const tIdx = d.i[id].swordTier ?? 0
      inv[id] = {
        ...d.i[id],
        swordDurability: d.i[id].swordDurability ?? SWORD_TIERS[tIdx]?.maxDurability ?? 10,
        materials: d.i[id].materials ? { ...d.i[id].materials } : makeDefaultMaterials(),
      }
    }
  }
}

export function resetSteveBlocks() {
  blocks = []
  for (const id of ALL_FIGHTER_IDS) {
    inv[id] = { count: 6, tierIdx: 0, materials: makeDefaultMaterials(), mineMs: 0, swordTier: 0, swordDurability: SWORD_TIERS[0].maxDurability, minesForSword: 0, mining: false, lastDrop: null }
  }
}

/** Steve 被擊墜重生時：武器重置回木劍！ */
export function resetSteveSword(id: FighterId) {
  const st = inv[id]
  if (!st) return
  st.swordTier = 0
  st.swordDurability = SWORD_TIERS[0].maxDurability
}

/** Steve 近戰命中敵人消耗 1 點武器耐久度（木劍無限，石／鐵／金／鑽石劍歸 0 時損毀退回木劍） */
export function consumeSteveSwordDurability(id: FighterId, pos?: Vec3) {
  const st = inv[id]
  if (!st || st.swordTier <= 0) return
  st.swordDurability = Math.max(0, (st.swordDurability ?? SWORD_TIERS[st.swordTier].maxDurability) - 1)
  if (st.swordDurability <= 0) {
    const oldCol = SWORD_TIERS[st.swordTier].color
    st.swordTier = 0
    st.swordDurability = SWORD_TIERS[0].maxDurability
    sfx('block')
    if (pos) {
      addFx({ kind: 'burst', pos: [pos[0], pos[1] + 0.3, 0], color: oldCol, ttl: 420, count: 16, speed: 6, size: 0.14 })
      addFx({ kind: 'text', pos: [pos[0], pos[1] + 1.5, 0], color: '#ef4444', ttl: 850, text: '武器損毀！→ 木劍' })
    }
  }
}

export function getSteveBlocks(): readonly SteveBlock[] {
  return blocks
}

export function getSteveInv(id: FighterId): { count: number; nonIronCount: number; tier: BlockTier; sword: (typeof SWORD_TIERS)[number]; swordIdx: number; swordDurability: number; swordMaxDurability: number; mining: boolean; lastDrop: BlockTier | null } {
  const st = inv[id]
  const mats = st.materials ?? makeDefaultMaterials()
  const nonIronCount = (mats.dirt ?? 0) + (mats.wood ?? 0) + (mats.stone ?? 0)
  const tier = nextConsumeTier(mats, st.tierIdx)
  const sw = SWORD_TIERS[st.swordTier]
  return {
    count: st.count,
    nonIronCount,
    tier,
    sword: sw,
    swordIdx: st.swordTier,
    swordDurability: st.swordDurability ?? sw.maxDurability,
    swordMaxDurability: sw.maxDurability,
    mining: st.mining,
    lastDrop: st.lastDrop,
  }
}

export function getSteveSwordMult(id: FighterId) {
  return SWORD_TIERS[inv[id]?.swordTier ?? 0]
}

/** 限定 Steve 只有站在舞台真實地板／斜坡／實心建築／浮動層板上才能挖礦；站在自己放的方塊上不可挖礦 */
export function isOnStageFloorForMining(pos: Vec3): boolean {
  const x = pos[0]
  const feetY = pos[1] - 0.5
  if (blocks.some((b) => Math.abs(b.x - x) <= 0.92 && Math.abs((b.y + 0.5) - feetY) <= 0.22)) {
    return false
  }
  const S = useGameStore.getState()
  const stage = resolveStage(S.stageId, S.stageForm)
  if (hasGround(stage, x)) {
    const floorY = slopeAt(stage.slopes, x, 0.35)?.y ?? 0
    if (Math.abs(feetY - floorY) <= 0.24) return true
  }
  for (const s of stage.solids ?? []) {
    if (Math.abs(x - s.x) <= s.w / 2 + 0.45 && Math.abs(feetY - (s.y + s.h)) <= 0.24) return true
  }
  for (const p of stage.platforms) {
    const pp = getPlatformPos(p, runtime.stageTime)
    if (Math.abs(x - pp.x) <= p.w / 2 + 0.45 && Math.abs(feetY - platformSurfaceY(p, pp, x)) <= 0.24) return true
  }
  return false
}

/** 設定「正在挖礦」狀態（頭像會換成鎬子；結束時由技能 onEnd 清除） */
export function setSteveMining(id: FighterId, on: boolean) { if (inv[id]) inv[id].mining = on }

export function mineSteveStep(id: FighterId, dtMs: number, pos: Vec3) {
  const st = inv[id]
  if (!st.materials) st.materials = makeDefaultMaterials()
  // 背包滿了、劍已滿級且耐久滿 → 沒東西可挖，不再挖
  if (st.count >= MAX_MATERIALS && st.swordTier >= SWORD_TIERS.length - 1 && st.swordDurability >= SWORD_TIERS[st.swordTier].maxDurability) { st.mining = false; st.mineMs = 0; return }
  st.mining = true
  st.mineMs += dtMs
  if (st.mineMs < 420) return
  st.mineMs -= 420
  const drop = rollDrop()
  st.lastDrop = drop
  if (st.count < MAX_MATERIALS) {
    st.count += 1
    st.materials[drop] = (st.materials[drop] ?? 0) + 1
  } else if (drop !== 'dirt') {
    // 背包已滿但挖到更高階材質時，自動替換掉背包中最低階的泥土／木頭
    for (const low of ['dirt', 'wood', 'stone'] as BlockTier[]) {
      if (TIER_ORDER.indexOf(drop) > TIER_ORDER.indexOf(low) && (st.materials[low] ?? 0) > 0) {
        st.materials[low] -= 1
        st.materials[drop] = (st.materials[drop] ?? 0) + 1
        break
      }
    }
  }
  st.tierIdx = TIER_ORDER.indexOf(nextConsumeTier(st.materials, st.tierIdx))
  const up = SWORD_OF[drop]
  if (up > st.swordTier) {
    st.swordTier = up
    st.swordDurability = SWORD_TIERS[st.swordTier].maxDurability
    const sw = SWORD_TIERS[st.swordTier]
    sfx('perfect')
    addFx({ kind: 'ring', pos: [pos[0], pos[1] + 0.2, 0], color: sw.color, ttl: 420, radius: 2.0, plane: 'vertical' })
    addFx({ kind: 'burst', pos: [pos[0], pos[1] + 0.4, 0], color: sw.color, ttl: 500, count: 18, speed: 6, size: 0.16 })
  } else if (up === st.swordTier && st.swordTier > 0 && st.swordDurability < SWORD_TIERS[st.swordTier].maxDurability) {
    // 挖到同階礦物自動修復耐久度！
    st.swordDurability = SWORD_TIERS[st.swordTier].maxDurability
  }
  sfx('block')
  addFx({ kind: 'burst', pos: [pos[0], Math.max(0, pos[1] - 0.3), 0], color: TIER_COLORS[drop].top, ttl: 260, count: 8, speed: 4.5, size: 0.14 })
}

export function tryPlaceSteveBlock(owner: FighterId, rawX: number, rawY: number, stageHalfX: number, lockGridY?: number): boolean {
  const st = inv[owner]
  if (st.count <= 0) return false
  if (!st.materials) st.materials = makeDefaultMaterials()

  // 1. 網格對齊吸附（Grid Snapping，1.0 整數／半格座標系，橫向連鋪時鎖定 lockGridY）
  const x = Math.round(rawX)
  const y = lockGridY !== undefined ? lockGridY : Math.round((rawY - 0.95) * 2) / 2

  const S = useGameStore.getState()
  const stage = resolveStage(S.stageId, S.stageForm)

  // 2. 三大禁建區（No-Build Zones / Red-X Zone）
  // (A) 死亡線邊緣禁建區（Blast Zone Margin）
  if (Math.abs(x) > stageHalfX + 4.2) return false
  if (y < -3.2 || y > 8.5) return false

  // (B) 主舞台地面內部重疊禁建（不可嵌進實心地板內）
  if (Math.abs(x) <= stageHalfX - 0.2 && y <= -0.1 && y >= -1.2 && hasGround(stage, x)) return false

  // (C) 懸崖抓點周圍禁建區（Ledge Grab Exclusion Zone：距離左右懸崖邊緣 1.45 格內禁止封死抓點）
  if (!stage.walkOff) {
    const ledgeX = stage.ledgeX ?? stageHalfX
    if (Math.hypot(x - (-ledgeX), y - 0) < 1.45 || Math.hypot(x - ledgeX, y - 0) < 1.45) return false
  }

  // (D) 既有方塊與其他實體重疊檢測（Entity Overlap Check：不可直接把方塊塞進對手或大招球身體裡）
  if (blocks.some((b) => Math.abs(b.x - x) < 0.85 && Math.abs(b.y - y) < 0.85)) return false
  for (const oid of getActiveFighterIds()) {
    if (oid === owner) continue
    const f = S.fighters[oid]
    if (f && f.alive && Math.abs(f.pos[0] - x) < 0.78 && Math.abs((f.pos[1] + 0.5) - y) < 0.92) return false
  }
  if (runtime.ball && Math.hypot(runtime.ball.pos[0] - x, runtime.ball.pos[1] - y) < 0.95) return false

  // 3. 材質消耗優先佇列（低階優先消耗：泥土 → 木頭 → 石頭 → 鐵 → 金 → 鑽石）
  const tier = nextConsumeTier(st.materials, st.tierIdx)
  if ((st.materials[tier] ?? 0) > 0) st.materials[tier] -= 1
  st.count = Math.max(0, st.count - 1)
  st.tierIdx = TIER_ORDER.indexOf(nextConsumeTier(st.materials, st.tierIdx))

  const owned = blocks.filter((b) => b.owner === owner)
  if (owned.length >= MAX_BLOCKS_PER_PLAYER) {
    const oldest = owned[0]
    blocks = blocks.filter((b) => b.id !== oldest.id)
    addFx({ kind: 'burst', pos: [oldest.x, oldest.y, 0], color: TIER_COLORS[oldest.tier].side, ttl: 220, count: 6, speed: 3, size: 0.12 })
  }

  const stats = TIER_STATS[tier]
  blocks.push({ id: nextId++, owner, x, y, ttlMs: stats.ttlMs, maxTtlMs: stats.ttlMs, hp: stats.hp, maxHp: stats.hp, flashMs: 0, tier })
  sfx('block')
  addFx({ kind: 'burst', pos: [x, y, 0], color: TIER_COLORS[tier].top, ttl: 240, count: 7, speed: 3.5, size: 0.13 })
  return true
}

/** 攻擊或投射物擊中方塊時扣減硬度 HP，歸零時碎裂消失 */
export function damageSteveBlocksAt(center: Vec3, radius: number, dmg: number, attackerId?: FighterId): boolean {
  if (!blocks.length) return false
  let hit = false
  const next: SteveBlock[] = []
  for (const b of blocks) {
    if (b.owner !== attackerId && Math.abs(b.x - center[0]) <= 0.55 + radius && Math.abs(b.y - center[1]) <= 0.55 + radius) {
      hit = true
      b.hp -= Math.max(2, dmg)
      b.flashMs = 130
      sfx('block')
      if (b.hp <= 0) {
        addFx({ kind: 'burst', pos: [b.x, b.y, 0], color: TIER_COLORS[b.tier].top, ttl: 320, count: 12, speed: 5, size: 0.16 })
        continue
      }
      addFx({ kind: 'burst', pos: [b.x, b.y, 0], color: TIER_COLORS[b.tier].side, ttl: 180, count: 5, speed: 3, size: 0.11 })
    }
    next.push(b)
  }
  blocks = next
  return hit
}

export function stepSteveBlocks(dt: number) {
  if (!blocks.length) return
  const dtMs = dt * 1000
  const S = useGameStore.getState()
  const stageHalfX = resolveStage(S.stageId, S.stageForm).half.x
  const alive: SteveBlock[] = []
  for (const b of blocks) {
    if (b.flashMs && b.flashMs > 0) b.flashMs = Math.max(0, b.flashMs - dtMs)
    // 場外或高空懸浮方塊加速風化衰減（場外 1.85x，高空 1.35x），防止場外永久封死
    const isOffstage = Math.abs(b.x) > stageHalfX + 0.1
    const isHighAir = b.y > 2.6
    const decayMult = isOffstage ? 1.85 : isHighAir ? 1.35 : 1.0
    b.ttlMs -= dtMs * decayMult
    if (b.ttlMs > 0 && b.hp > 0) alive.push(b)
    else addFx({ kind: 'burst', pos: [b.x, b.y, 0], color: TIER_COLORS[b.tier].side, ttl: 240, count: 8, speed: 3.5, size: 0.14 })
  }
  blocks = alive
}
