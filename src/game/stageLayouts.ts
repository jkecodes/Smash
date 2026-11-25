import type { PlatformDef, SlopeDef, SolidBlockDef, StageId } from './stages'

/**
 * 大亂鬥風格的場地地形：把每個場地的浮空層板換成大亂鬥經典場地的配置（戰場、小戰場、Yoshi's Story、金黃市、
 * Fountain of Dreams、寶可夢體育館 2、卡洛斯聯盟、萊拉特巡航、天空界、階梯、德爾菲諾、雙翼…），
 * 保留各場地原本的美術主題、機關、實心地形與平地延伸型設定（那些場地不改）。
 */
export type Layout = 'battlefield' | 'smallBF' | 'yoshi' | 'town' | 'fountain' | 'stadium' | 'kalos' | 'lylat' | 'skyworld' | 'stairs' | 'delfino' | 'drifter' | 'wings' | 'moray' | 'greenhill'

type P = Omit<PlatformDef, 'color' | 'edgeColor'>
const PI = Math.PI
export const LAYOUTS: Record<Layout, P[]> = {
  // 戰場：左右層板＋高處中央層板
  battlefield: [{ x: -5, y: 2.6, w: 3.6 }, { x: 5, y: 2.6, w: 3.6 }, { x: 0, y: 4.9, w: 3.6 }],
  // 小戰場：層板更靠中間、更窄，空間更緊湊
  smallBF: [{ x: -3.8, y: 2.5, w: 3 }, { x: 3.8, y: 2.5, w: 3 }, { x: 0, y: 4.9, w: 3 }],
  // Yoshi's Story：低而寬的左右層板、中央高台
  yoshi: [{ x: -6.5, y: 2.0, w: 3.4 }, { x: 6.5, y: 2.0, w: 3.4 }, { x: 0, y: 4.6, w: 3 }],
  // 金黃市：左右層板上下交錯移動，頂上一塊水平巡邏
  town: [
    { x: -5, y: 3.4, w: 3.2, move: { ampY: 1.5, speed: 0.8 } },
    { x: 5, y: 3.4, w: 3.2, move: { ampY: 1.5, speed: 0.8, phase: PI } },
    { x: 0, y: 6.0, w: 2.8, move: { ampX: 3, speed: 0.5 } },
  ],
  // Fountain of Dreams：左右層板隨水位上下，中央固定高台
  fountain: [
    { x: -5.2, y: 3.0, w: 3.2, move: { ampY: 1.2, speed: 0.7 } },
    { x: 5.2, y: 3.0, w: 3.2, move: { ampY: 1.2, speed: 0.7, phase: PI } },
    { x: 0, y: 4.9, w: 3.2 },
  ],
  // 寶可夢體育館 2：只有兩塊低層板，沒有高台
  stadium: [{ x: -5.5, y: 2.2, w: 3.8 }, { x: 5.5, y: 2.2, w: 3.8 }],
  // 卡洛斯聯盟：低左右層板＋會升降的高台
  kalos: [{ x: -6, y: 2.4, w: 3.4 }, { x: 6, y: 2.4, w: 3.4 }, { x: 0, y: 4.9, w: 2.6, move: { ampY: 0.9, speed: 0.9 } }],
  // 萊拉特巡航：兩塊層板左右來回漂移，中間高台固定
  lylat: [
    { x: -3.5, y: 2.8, w: 3.2, move: { ampX: 1.7, speed: 0.7 } }, // 振幅 1.7：兩塊同高度的層板在中央最近時還留 0.4 格空隙（原 2.4 會互相穿插）
    { x: 3.5, y: 2.8, w: 3.2, move: { ampX: 1.7, speed: 0.7, phase: PI } },
    { x: 0, y: 5.2, w: 2.6 },
  ],
  // 天空界：左右高低錯落＋頂層
  skyworld: [{ x: -6.5, y: 3.0, w: 3.4 }, { x: 4, y: 2.2, w: 3.2 }, { x: -1.5, y: 5.2, w: 2.8 }],
  // 階梯：由左往右逐級升高
  stairs: [{ x: -6.5, y: 2.0, w: 3 }, { x: -2.2, y: 3.6, w: 3 }, { x: 2.2, y: 5.2, w: 3 }],
  // 德爾菲諾：中央一塊寬層板，兩側小高台
  delfino: [{ x: 0, y: 3.4, w: 6 }, { x: -7, y: 5.2, w: 2.4 }, { x: 7, y: 5.2, w: 2.4 }],
  // 漂流：中央一塊層板在場中巡邏，兩側固定低層板
  drifter: [{ x: -6, y: 2.4, w: 3 }, { x: 6, y: 2.4, w: 3 }, { x: 0, y: 4.2, w: 3.4, move: { ampX: 5, speed: 0.55 } }],
  // 海膽高塔（Moray Towers）：三層之字形斜坡，上下交錯往不同方向傾斜，可以一路走上去
  moray: [
    { x: -3.2, y: 2.3, w: 6.4, tilt: 0.26 },
    { x: 3.2, y: 3.9, w: 6.4, tilt: -0.26 },
    { x: -1.2, y: 5.9, w: 5.2, tilt: 0.22 },
  ],
  // 綠丘（Sonic 風）：浮空的草地斜坡，左右高低起伏，中間有一塊平的高台
  greenhill: [
    { x: -6.2, y: 3.4, w: 4.6, tilt: -0.2 },
    { x: 6.2, y: 2.9, w: 4.8, tilt: 0.3 },
    { x: -0.6, y: 2.5, w: 4.2, tilt: 0.14 },
    { x: 0.4, y: 5.4, w: 3 },
  ],
  // 雙翼：兩側外延的層板（接近場邊，方便回場）＋中央高台
  wings: [{ x: -8, y: 3.2, w: 2.6 }, { x: 8, y: 3.2, w: 2.6 }, { x: 0, y: 5.4, w: 2.6 }],
}

const OF: Record<string, string> = {}
const assign = (l: Layout, ids: string) => ids.split(' ').forEach((i) => { OF[i] = l })
assign('battlefield', 'bomber deku erika duo')
assign('smallBF', 'pacman tom miyabi bocchi')
assign('yoshi', 'reimu arisa kaoruko luigi miyo')
assign('town', 'tetro frogger crossy jinhsi minion')
assign('fountain', 'yugi nona akira ellen sakiko')
assign('stadium', 'kaiba red chatgpt')
assign('kalos', 'ichi rover anis tomori')
assign('lylat', 'marisa kong stelle diddy rayman')
assign('greenhill', 'snake chihiro lumine maomao')
assign('moray', 'yodaka hutao firefly')
assign('delfino', 'omnom saki kotone miku')
assign('drifter', 'ben blinky invader chisato')
assign('wings', 'ruri seija vaus chess')

export const layoutOf = (id: StageId): Layout | undefined => OF[id] as Layout | undefined

/**
 * 地形起伏：在主舞台地面上做出真正的斜坡（可連續走上走下）、小丘、山谷與緩坡，並搭配少量實心平台肩。
 * 都放在離場邊 1.5 格以上，不影響抓邊；底層一律貼著地面（y = 0）。
 * 斜坡坡度控制在約 15°～25°，角色能直接跑上去，不需要跳。
 */
export type Terrain = 'hill' | 'valley' | 'bumps' | 'slopeR' | 'slopeL' | 'terrace' | 'twinMesa' | 'bridge' | 'wave' | 'flat'
interface TerrainDef { solids: SolidBlockDef[]; slopes: SlopeDef[] }
const mirror = (t: TerrainDef): TerrainDef => ({
  solids: t.solids.map((b) => ({ ...b, x: -b.x })),
  slopes: t.slopes.map((s) => ({ x0: -s.x1, y0: s.y1, x1: -s.x0, y1: s.y0 })),
})
// 高低差加大（原本最高只有 0.9～1.6 格）：山丘 2.0、山谷肩 2.0、雙台地 1.25、階梯高台 1.8、拱橋 1.4；坡度控制在 ≤ 27°，角色仍可直接跑上去。
// 實心方塊的 y 是「底面」（World 的碰撞體和畫面都是 y ~ y + h），貼地的方塊 y = 0，頂面 = h，才會和斜坡頂端接齊。
const TERRAINS: Record<Terrain, () => TerrainDef> = {
  // 中央梯形山丘：兩側斜坡＋平頂
  hill: () => ({
    solids: [{ x: 0, y: 0, w: 4, h: 2.0 }],
    slopes: [{ x0: -6.6, y0: 0, x1: -2, y1: 2.0 }, { x0: 2, y0: 2.0, x1: 6.6, y1: 0 }],
  }),
  // 山谷：中央低、兩側往上爬，外側有平台肩
  valley: () => ({
    solids: [{ x: -7.8, y: 0, w: 1.4, h: 2.0 }, { x: 7.8, y: 0, w: 1.4, h: 2.0 }],
    slopes: [{ x0: -7.1, y0: 2.0, x1: -3.2, y1: 0 }, { x0: 3.2, y0: 0, x1: 7.1, y1: 2.0 }],
  }),
  // 兩座小山包：左右各一個三角形小丘
  bumps: () => ({
    solids: [],
    slopes: [
      { x0: -7.8, y0: 0, x1: -5.0, y1: 1.6 }, { x0: -5.0, y0: 1.6, x1: -2.2, y1: 0 },
      { x0: 2.2, y0: 0, x1: 5.0, y1: 1.6 }, { x0: 5.0, y0: 1.6, x1: 7.8, y1: 0 },
    ],
  }),
  // 雙層神社／神殿階梯祭壇
  terrace: () => ({
    solids: [
      { x: -4.1, y: 0, w: 1.8, h: 0.9 },
      { x: 0, y: 0, w: 2.6, h: 1.8 },
      { x: 4.1, y: 0, w: 1.8, h: 0.9 },
    ],
    slopes: [
      { x0: -7.4, y0: 0, x1: -5.0, y1: 0.9 },
      { x0: -3.2, y0: 0.9, x1: -1.3, y1: 1.8 },
      { x0: 1.3, y0: 1.8, x1: 3.2, y1: 0.9 },
      { x0: 5.0, y0: 0.9, x1: 7.4, y1: 0 },
    ],
  }),
  // 雙子平頂台地（中央保留平坦擂台盆地）
  twinMesa: () => ({
    solids: [
      { x: -4.75, y: 0, w: 1.9, h: 1.25 },
      { x: 4.75, y: 0, w: 1.9, h: 1.25 },
    ],
    slopes: [
      { x0: -8.3, y0: 0, x1: -5.7, y1: 1.25 },
      { x0: -3.8, y0: 1.25, x1: -1.2, y1: 0 },
      { x0: 1.2, y0: 0, x1: 3.8, y1: 1.25 },
      { x0: 5.7, y0: 1.25, x1: 8.3, y1: 0 },
    ],
  }),
  // 寬闊拱橋伸展台
  bridge: () => ({
    solids: [{ x: 0, y: 0, w: 5.2, h: 1.4 }],
    slopes: [{ x0: -7.4, y0: 0, x1: -2.6, y1: 1.4 }, { x0: 2.6, y0: 1.4, x1: 7.4, y1: 0 }],
  }),
  // 非對稱波浪丘陵（左低右高）
  wave: () => ({
    solids: [
      { x: -5.2, y: 0, w: 1.6, h: 1.15 },
      { x: 4.7, y: 0, w: 1.4, h: 1.55 },
    ],
    slopes: [
      { x0: -8.3, y0: 0, x1: -6.0, y1: 1.15 },
      { x0: -4.4, y0: 1.15, x1: -1.8, y1: 0 },
      { x0: 0.6, y0: 0, x1: 4.0, y1: 1.55 },
      { x0: 5.4, y0: 1.55, x1: 8.5, y1: 0 },
    ],
  }),
  // 單邊長斜坡：右側緩緩升高，頂端是平台
  slopeR: () => ({
    solids: [{ x: 7.6, y: 0, w: 1.8, h: 2.6 }],
    slopes: [{ x0: 1.2, y0: 0, x1: 6.7, y1: 2.6 }],
  }),
  slopeL: () => mirror(TERRAINS.slopeR()),
  flat: () => ({ solids: [], slopes: [] }),
}
const FALLBACK_ORDER: Exclude<Terrain, 'flat'>[] = ['twinMesa', 'valley', 'bridge', 'hill', 'terrace', 'wave', 'bumps', 'slopeR', 'slopeL']
const TERRAIN_OF: Record<string, Terrain> = {}
const assignTerrain = (t: Terrain, ids: string) => ids.split(' ').forEach((id) => { TERRAIN_OF[id] = t })
assignTerrain('terrace', 'reimu yugi yodaka rover jinhsi erika miyo')
assignTerrain('twinMesa', 'chihiro deku ruri firefly ellen kong diddy anis chess minion')
assignTerrain('bridge', 'stelle saki kotone frogger crossy arisa red miku rayman')
assignTerrain('wave', 'lumine marisa akira omnom snake maomao chisato')
assignTerrain('hill', 'ichi nona tom ben duo')
assignTerrain('valley', 'bomber luigi hutao bocchi sakiko')
assignTerrain('slopeL', 'seija tomori')
assignTerrain('slopeR', 'blinky')
assignTerrain('bumps', 'kaoruko')
assignTerrain('flat', 'tetro pacman invader kaiba miyabi vaus chatgpt')

function terrainKeyOf(id: StageId, gimmick?: { x: number; y: number }): Terrain {
  let t = TERRAIN_OF[id] ?? 'flat'
  // 地面機關（彈簧、炸彈、道具）在中央時，改用中央留空的雙台地／山谷地形，避免被土堆蓋住
  if (gimmick && gimmick.y < 1.8 && Math.abs(gimmick.x) < 2.5 && (t === 'hill' || t === 'terrace' || t === 'bridge' || t === 'bumps')) {
    t = id === 'bomber' || id === 'luigi' || id === 'hutao' ? 'valley' : 'twinMesa'
  }
  return t
}
export function terrainOf(id: StageId, gimmick?: { x: number; y: number }): TerrainDef {
  return TERRAINS[terrainKeyOf(id, gimmick)]()
}
export const terrainSolids = (id: StageId, gimmick?: { x: number; y: number }): SolidBlockDef[] => terrainOf(id, gimmick).solids
export const terrainSlopes = (id: StageId, gimmick?: { x: number; y: number }): SlopeDef[] => terrainOf(id, gimmick).slopes

// ---------------------------------------------------------------- 地形自動適配
// 地形（山丘／山谷…）和浮空層板、機關不能互相穿插：先依場地寬度縮放地形的水平尺寸，再逐一試「原本的地形 → 其他地形」，
// 每種地形由高到低依序縮放高度（100%、80%、60%、45%），第一個和層板／機關都不衝突的就採用，全部都不行就用平地。
const supportAt = (t: TerrainDef, hx: number, x: number): number => {
  let h = Math.abs(x) <= hx ? 0 : -99
  for (const sl of t.slopes) {
    const lo = Math.min(sl.x0, sl.x1), hi = Math.max(sl.x0, sl.x1)
    if (x >= lo - 0.4 && x <= hi + 0.4) { const u = Math.min(1, Math.max(0, (x - sl.x0) / (sl.x1 - sl.x0))); h = Math.max(h, sl.y0 + (sl.y1 - sl.y0) * u) }
  }
  for (const so of t.solids) if (Math.abs(x - so.x) <= so.w / 2 + 0.4) h = Math.max(h, so.y + so.h)
  return h
}
const conflicts = (t: TerrainDef, hx: number, platforms: PlatformDef[], gimmick?: { x: number; y: number }): boolean => {
  for (const p of platforms) {
    const ax = p.move?.ampX ?? 0, ay = p.move?.ampY ?? 0
    for (let k = 0; k < 8; k++) {
      const a = (k / 8) * Math.PI * 2
      const cx = p.x + ax * Math.sin(a), cy = p.y + ay * Math.sin(a)
      for (let u = 0; u <= 8; u++) {
        const x = cx - p.w / 2 - 0.4 + ((p.w + 0.8) * u) / 8
        const py = p.tilt ? cy + p.tilt * (x - cx) : cy
        const sup = supportAt(t, hx, x)
        if (sup > 0.05 && py - sup < 1.2) return true // 層板埋在地形裡，或和地形頂面貼得太近（站不進去）
      }
    }
  }
  if (gimmick && gimmick.y < supportAt(t, hx, gimmick.x) + 0.9) return true
  return false
}
const scaleTerrain = (t: TerrainDef, sx: number, sy: number): TerrainDef => ({
  solids: t.solids.map((b) => ({ ...b, x: b.x * sx, w: b.w * sx, h: b.h * sy })),
  slopes: t.slopes.map((l) => ({ x0: l.x0 * sx, y0: l.y0 * sy, x1: l.x1 * sx, y1: l.y1 * sy })),
})
export function fitTerrain(id: StageId, hx: number, platforms: PlatformDef[], gimmick?: { x: number; y: number }): TerrainDef {
  const ownKey = terrainKeyOf(id, gimmick)
  if (ownKey === 'flat') return { solids: [], slopes: [] }
  const sx = Math.min(1.48, (hx - 1.4) / 8.7) // 地形最外側在 ±8.5：依實際寬度等比縮放，保持離場邊至少 1.4 格
  const order: TerrainDef[] = [TERRAINS[ownKey](), ...FALLBACK_ORDER.filter((k) => k !== ownKey).map((k) => TERRAINS[k]())]
  for (const t of order) {
    for (const sy of [1, 0.8, 0.6, 0.45]) {
      const c = scaleTerrain(t, sx, sy)
      if (!conflicts(c, hx, platforms, gimmick)) return c
    }
  }
  return { solids: [], slopes: [] }
}
