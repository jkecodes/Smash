import { PARTNER_STAGE_OF, type PartnerId } from './partners'
import type { CharacterId } from './types'
import { LAYOUTS, layoutOf, fitTerrain } from './stageLayouts'

export type StageId = CharacterId

export interface PlatformDef {
  x: number
  y: number
  w: number
  color?: string
  edgeColor?: string
  /** 動態移動層板設定：水平/垂直擺幅與角速度 */
  move?: { ampX?: number; ampY?: number; speed: number; phase?: number }
  /** 傾斜度（dy/dx，正值＝往右上升）。x、y 是板面中心；傾斜層板不要搭配 move */
  tilt?: number
}

/** 層板板面在世界座標 x 處的高度（x 超出板寬時取端點） */
export function platformSurfaceY(p: PlatformDef, pos: { x: number; y: number }, x: number): number {
  if (!p.tilt) return pos.y
  const cx = Math.min(pos.x + p.w / 2, Math.max(pos.x - p.w / 2, x))
  return pos.y + p.tilt * (cx - pos.x)
}

/** 計算層板在指定時間點的座標與瞬時速度 */
export function getPlatformPos(p: PlatformDef, tSec: number): { x: number; y: number; vx: number; vy: number } {
  if (!p.move) return { x: p.x, y: p.y, vx: 0, vy: 0 }
  const { ampX = 0, ampY = 0, speed, phase = 0 } = p.move
  const angle = tSec * speed + phase
  const s = Math.sin(angle)
  const c = Math.cos(angle)
  return {
    x: p.x + ampX * s,
    y: p.y + ampY * s,
    vx: ampX * speed * c,
    vy: ampY * speed * c,
  }
}

export interface StageTheme {
  name: string
  subtitle: string
  tag: string
  desc: string
  bg: string
  fog: string
  ambientColor: string
  ambientIntensity: number
  dirLightColor: string
  dirLightIntensity: number
  dirLightPos: [number, number, number]
  mainColor: string
  surfaceColor: string
  edgeColor: string
  gridColor1: string
  gridColor2: string
  platColor: string
  platEdgeColor: string
  accentColor: string
}

export type StageGimmickKind = 'bumper' | 'wind' | 'hazard' | 'portal' | 'pickup'

export interface StageGimmickDef {
  kind: StageGimmickKind
  name: string
  color: string
  pos: [number, number]
  pos2?: [number, number]
  radius: number
  power: number
  interval?: number
  mode?: 'up' | 'radial' | 'patrol' | 'bomb' | 'pull' | 'heal' | 'energy'
}

export interface SolidBlockDef {
  x: number
  y: number
  w: number
  h: number
  color?: string
  edgeColor?: string
}

/** 斜坡：表面從 (x0,y0) 到 (x1,y1)（x0<x1，y ≥ 0），底下一路填到地面 y=0 */
export interface SlopeDef {
  x0: number
  y0: number
  x1: number
  y1: number
}

/** 取得 x 位置所在的斜坡片段與表面高度（margin：x 範圍兩端多算的容差） */
export function slopeAt(slopes: SlopeDef[] | undefined, x: number, margin = 0): { m: number; y: number; s: SlopeDef } | null {
  if (!slopes) return null
  let best: { m: number; y: number; s: SlopeDef } | null = null
  for (const s of slopes) {
    if (x < s.x0 - margin || x > s.x1 + margin) continue
    const m = (s.y1 - s.y0) / (s.x1 - s.x0)
    const cx = Math.min(s.x1, Math.max(s.x0, x))
    const y = s.y0 + m * (cx - s.x0)
    if (!best || y > best.y) best = { m, y, s }
  }
  return best
}

/**
 * 道具／彈跳墊放在「會動的層板」上時，要跟著層板一起動：
 * 基準位置落在某塊會動層板的板面上（水平在板寬內、高度在板面上方 1.6 格內）→ 套用該層板目前相對起點的位移。
 */
export function gimmickPosAt(stage: { platforms: PlatformDef[]; gimmick?: StageGimmickDef }, g: StageGimmickDef, tSec: number): [number, number] {
  if (g.kind !== 'pickup' && g.kind !== 'bumper') return g.pos
  for (const p of stage.platforms) {
    if (!p.move) continue
    const dy = g.pos[1] - p.y
    if (Math.abs(g.pos[0] - p.x) <= p.w / 2 + 0.3 && dy >= -0.3 && dy <= 1.6) {
      const now = getPlatformPos(p, tSec)
      return [g.pos[0] + (now.x - p.x), g.pos[1] + (now.y - p.y)]
    }
  }
  return g.pos
}

/** 主地面實際存在的區段（扣掉缺口）：建築物屋頂場地用 */
const groundSegmentsCache = new WeakMap<object, { x0: number; x1: number }[]>()
export function groundSegments(st: { half: { x: number }; gaps?: { x0: number; x1: number }[] }): { x0: number; x1: number }[] {
  const cached = typeof st === 'object' && st !== null ? groundSegmentsCache.get(st) : undefined
  if (cached) return cached
  let segs = [{ x0: -st.half.x, x1: st.half.x }]
  for (const g of st.gaps ?? []) {
    const next: { x0: number; x1: number }[] = []
    for (const sg of segs) {
      if (g.x1 <= sg.x0 || g.x0 >= sg.x1) { next.push(sg); continue }
      if (g.x0 > sg.x0) next.push({ x0: sg.x0, x1: g.x0 })
      if (g.x1 < sg.x1) next.push({ x0: g.x1, x1: sg.x1 })
    }
    segs = next
  }
  if (typeof st === 'object' && st !== null) groundSegmentsCache.set(st, segs)
  return segs
}
export function hasGround(st: { half: { x: number }; gaps?: { x0: number; x1: number }[] }, x: number): boolean {
  const segs = groundSegments(st)
  for (let i = 0; i < segs.length; i++) {
    if (x >= segs[i].x0 && x <= segs[i].x1) return true
  }
  return false
}

export interface StageDef {
  id: StageId
  half: { x: number; y: number; z: number }
  blast: { x: number; minY: number; maxY: number }
  ledgeX: number
  spawnX: { p1: number; p2: number }
  platforms: PlatformDef[]
  /** 實心方塊地形（不可從下方穿過，可站立與阻擋側面） */
  solids?: SolidBlockDef[]
  /** 斜坡地形（可直接跑上跑下） */
  slopes?: SlopeDef[]
  /** 平地延伸型舞台（無懸崖邊緣，地面左右延伸至邊界外） */
  walkOff?: boolean
  /** 主地面中間的缺口（建築物之間的空隙）：缺口內沒有地面，掉下去就是深淵 */
  gaps?: { x0: number; x1: number }[]
  theme: StageTheme
  gimmick?: StageGimmickDef
}

export const STAGES: Partial<Record<StageId, StageDef>> = {
  reimu: {
    id: 'reimu',
    half: { x: 14.2, y: 0.5, z: 2.5 },
    blast: { x: 38, minY: -20, maxY: 34 },
    ledgeX: 14.2,
    spawnX: { p1: -5.8, p2: 5.8 },
    platforms: [
      { x: -6.8, y: 2.3, w: 4.2, color: '#991b1b', edgeColor: '#ffd76a' },
      { x: 6.8, y: 2.3, w: 4.2, color: '#991b1b', edgeColor: '#ffd76a' },
      { x: 0, y: 4.5, w: 4.2, color: '#7f1d1d', edgeColor: '#fef3c7' },
    ],
    theme: {
      name: '博麗神社',
      subtitle: 'Hakurei Shrine',
      tag: '靈夢主場・寬闊神社群台',
      desc: '櫻花飛舞的幻想鄉博麗神社境內！朱紅鳥居雙側層板搭配御神籤高台，攻守平衡。',
      bg: '#1c0f1d',
      fog: '#1c0f1d',
      ambientColor: '#f5b8c8',
      ambientIntensity: 0.85,
      dirLightColor: '#fff1e6',
      dirLightIntensity: 1.75,
      dirLightPos: [10, 22, 12],
      mainColor: '#4a3538',
      surfaceColor: '#63484c',
      edgeColor: '#ef4444',
      gridColor1: '#5e2334',
      gridColor2: '#24101a',
      platColor: '#991b1b',
      platEdgeColor: '#ffd76a',
      accentColor: '#fda4af',
    },
  },
  marisa: {
    id: 'marisa',
    half: { x: 13.8, y: 0.5, z: 2.5 },
    blast: { x: 38, minY: -20, maxY: 34 },
    ledgeX: 13.8,
    spawnX: { p1: -5.6, p2: 5.6 },
    platforms: [
      { x: -6.8, y: 2.1, w: 3.8, color: '#4c1d95', edgeColor: '#facc15' },
      { x: 6.8, y: 3.1, w: 3.8, color: '#5b21b6', edgeColor: '#38bdf8' },
      { x: 0, y: 4.6, w: 3.6, color: '#1e1b4b', edgeColor: '#fde047', move: { ampX: 3.0, speed: 1.0 } },
    ],
    theme: {
      name: '魔法森林',
      subtitle: 'Forest of Magic',
      tag: '魔理沙主場・魔導書浮板',
      desc: '霧雨魔法店前的夜星森林！非對稱發光蘑菇台與左右巡弋的浮空魔導書。',
      bg: '#0c0f24',
      fog: '#0c0f24',
      ambientColor: '#9385d8',
      ambientIntensity: 0.8,
      dirLightColor: '#fef9c3',
      dirLightIntensity: 1.75,
      dirLightPos: [-10, 20, 14],
      mainColor: '#1e1b38',
      surfaceColor: '#2e2954',
      edgeColor: '#facc15',
      gridColor1: '#3b2d7a',
      gridColor2: '#13122b',
      platColor: '#4c1d95',
      platEdgeColor: '#fde047',
      accentColor: '#a855f7',
    },
  },
  tetro: {
    id: 'tetro',
    half: { x: 13.5, y: 0.5, z: 2.5 },
    blast: { x: 37, minY: -20, maxY: 34 },
    ledgeX: 13.5,
    spawnX: { p1: -5.5, p2: 5.5 },
    platforms: [
      { x: -6.4, y: 2.0, w: 3.6, color: '#0f766e', edgeColor: '#00f0f0' },
      { x: 6.4, y: 2.0, w: 3.6, color: '#b45309', edgeColor: '#ffaa00' },
      { x: 0, y: 4.1, w: 4.6, color: '#581c87', edgeColor: '#e879f9', move: { ampY: 0.75, speed: 1.35 } },
    ],
    theme: {
      name: '俄羅斯矩陣',
      subtitle: 'Tetris Matrix',
      tag: '方塊使主場・升降 I 型塊',
      desc: '七彩方塊不斷從天而降的電子矩陣！中央紫色 I 型長條層板會隨節奏上下升降。',
      bg: '#070b18',
      fog: '#070b18',
      ambientColor: '#67e8f9',
      ambientIntensity: 0.78,
      dirLightColor: '#ffffff',
      dirLightIntensity: 1.75,
      dirLightPos: [6, 20, 14],
      mainColor: '#111827',
      surfaceColor: '#1e293b',
      edgeColor: '#00f0f0',
      gridColor1: '#155e75',
      gridColor2: '#09192b',
      platColor: '#0f766e',
      platEdgeColor: '#00f0f0',
      accentColor: '#e879f9',
    },
  },
  pacman: {
    id: 'pacman',
    half: { x: 14.5, y: 0.5, z: 2.5 },
    blast: { x: 38, minY: -20, maxY: 34 },
    ledgeX: 14.5,
    spawnX: { p1: -6.0, p2: 6.0 },
    platforms: [
      { x: -7.2, y: 2.0, w: 4.0, color: '#0f172a', edgeColor: '#3b82f6' },
      { x: 7.2, y: 2.0, w: 4.0, color: '#0f172a', edgeColor: '#3b82f6' },
      { x: -3.6, y: 4.2, w: 3.2, color: '#172554', edgeColor: '#fde047' },
      { x: 3.6, y: 4.2, w: 3.2, color: '#172554', edgeColor: '#fde047' },
    ],
    theme: {
      name: '霓虹迷宮',
      subtitle: 'Pac-Maze',
      tag: '吃豆人主場・4層雙迴廊',
      desc: '致敬 1980 經典街機霓虹藍牆迷宮！雙層對稱能量豆走廊搭配背後潛行的幽靈軍團。',
      bg: '#030712',
      fog: '#030712',
      ambientColor: '#60a5fa',
      ambientIntensity: 0.75,
      dirLightColor: '#fef08a',
      dirLightIntensity: 1.7,
      dirLightPos: [0, 22, 12],
      mainColor: '#090f24',
      surfaceColor: '#0f1c3f',
      edgeColor: '#3b82f6',
      gridColor1: '#1d4ed8',
      gridColor2: '#091536',
      platColor: '#0f172a',
      platEdgeColor: '#3b82f6',
      accentColor: '#ffe01b',
    },
  },
  mario: {
    id: 'mario',
    half: { x: 18.5, y: 0.5, z: 2.5 },
    blast: { x: 42, minY: -20, maxY: 34 },
    ledgeX: 18.5,
    gaps: [{ x0: -7.5, x1: -4.5 }, { x0: 4.5, x1: 7.5 }],
    spawnX: { p1: -12.2, p2: 12.2 },
    solids: [
      { x: -15.0, y: 0, w: 1.6, h: 1.8, color: '#16a34a', edgeColor: '#4ade80' },
      { x: -9.2, y: 0, w: 1.5, h: 1.3, color: '#16a34a', edgeColor: '#4ade80' },
      { x: 9.2, y: 0, w: 1.5, h: 1.3, color: '#16a34a', edgeColor: '#4ade80' },
      { x: 15.0, y: 0, w: 1.6, h: 1.8, color: '#16a34a', edgeColor: '#4ade80' },
    ],
    platforms: [
      { x: -12.0, y: 3.1, w: 3.8, color: '#9a3412', edgeColor: '#fb923c' },
      { x: 0, y: 3.4, w: 3.6, color: '#ca8a04', edgeColor: '#fef08a', move: { ampY: 0.35, speed: 2.0 } },
      { x: 12.0, y: 3.1, w: 3.8, color: '#9a3412', edgeColor: '#fb923c' },
    ],
    theme: {
      name: '蘑菇王國 1-1',
      subtitle: 'World 1-1 Triple Islands',
      tag: '馬力歐主場・三座蘑菇島',
      desc: '紅磚、問號磚與雙側綠色水管的蘑菇王國三連島！三座分離島嶼隔開兩道無底峽谷，看準中央上下浮動的問號高台飛躍戰場！',
      bg: '#102447',
      fog: '#102447',
      ambientColor: '#bae6fd',
      ambientIntensity: 0.9,
      dirLightColor: '#fffbeb',
      dirLightIntensity: 1.8,
      dirLightPos: [10, 22, 12],
      mainColor: '#7c2d12',
      surfaceColor: '#16a34a',
      edgeColor: '#facc15',
      gridColor1: '#1e3a8a',
      gridColor2: '#0f172a',
      platColor: '#9a3412',
      platEdgeColor: '#fb923c',
      accentColor: '#e62325',
    },
  },
  invader: {
    id: 'invader',
    half: { x: 13.8, y: 0.5, z: 2.5 },
    blast: { x: 37, minY: -20, maxY: 34 },
    ledgeX: 13.8,
    spawnX: { p1: -5.6, p2: 5.6 },
    platforms: [
      { x: -7.2, y: 1.8, w: 3.2, color: '#14532d', edgeColor: '#4ade80' },
      { x: 0, y: 1.8, w: 3.2, color: '#14532d', edgeColor: '#4ade80' },
      { x: 7.2, y: 1.8, w: 3.2, color: '#14532d', edgeColor: '#4ade80' },
      { x: 0, y: 4.8, w: 3.4, color: '#7f1d1d', edgeColor: '#ff3366', move: { ampX: 6.5, speed: 1.1 } },
    ],
    theme: {
      name: '太空防線',
      subtitle: 'Space Bunker',
      tag: '侵略者主場・3碉堡＋飛碟',
      desc: '下層三座綠色防空像素碉堡與高空高速橫越的神秘紅色 UFO 浮板！',
      bg: '#040a07',
      fog: '#040a07',
      ambientColor: '#4ade80',
      ambientIntensity: 0.72,
      dirLightColor: '#dcfce7',
      dirLightIntensity: 1.65,
      dirLightPos: [0, 22, 14],
      mainColor: '#0b2012',
      surfaceColor: '#133a1e',
      edgeColor: '#22c55e',
      gridColor1: '#14532d',
      gridColor2: '#061a0e',
      platColor: '#14532d',
      platEdgeColor: '#4ade80',
      accentColor: '#ff3366',
    },
  },
  bomber: {
    id: 'bomber',
    half: { x: 13.8, y: 0.5, z: 2.5 },
    blast: { x: 38, minY: -20, maxY: 34 },
    ledgeX: 13.8,
    spawnX: { p1: -5.6, p2: 5.6 },
    platforms: [
      { x: -6.8, y: 2.2, w: 3.4, color: '#475569', edgeColor: '#fb923c' },
      { x: 6.8, y: 2.2, w: 3.4, color: '#475569', edgeColor: '#fb923c' },
      { x: 0, y: 4.0, w: 4.0, color: '#334155', edgeColor: '#f97316' },
    ],
    theme: {
      name: '爆風競技場',
      subtitle: 'Bomber Grid',
      tag: '炸彈人主場・棋盤石陣',
      desc: '綠色草地棋盤配灰鋼防爆柱！爆風四散的標準戰鬥石台，適合轟炸派對亂鬥。',
      bg: '#141923',
      fog: '#141923',
      ambientColor: '#fed7aa',
      ambientIntensity: 0.85,
      dirLightColor: '#fff7ed',
      dirLightIntensity: 1.75,
      dirLightPos: [10, 20, 12],
      mainColor: '#334155',
      surfaceColor: '#15803d',
      edgeColor: '#fb923c',
      gridColor1: '#475569',
      gridColor2: '#1e293b',
      platColor: '#475569',
      platEdgeColor: '#fb923c',
      accentColor: '#ec4899',
    },
  },
  snake: {
    id: 'snake',
    half: { x: 14.4, y: 0.5, z: 2.5 },
    blast: { x: 38, minY: -20, maxY: 34 },
    ledgeX: 14.4,
    spawnX: { p1: -5.8, p2: 5.8 },
    platforms: [
      { x: -4.2, y: 2.3, w: 3.8, color: '#15803d', edgeColor: '#86efac', move: { ampX: 4.2, speed: 1.0, phase: 0 } },
      { x: 4.2, y: 4.2, w: 3.8, color: '#166534', edgeColor: '#4ade80', move: { ampX: 4.2, speed: 1.0, phase: Math.PI } },
    ],
    theme: {
      name: '貪食蛇螢幕',
      subtitle: 'Nokia LCD Grid',
      tag: '貪食蛇主場・雙巡弋蛇身',
      desc: '復古像素點陣螢幕！兩條交錯水平遊走的長條蛇身浮板讓戰局隨時大洗牌。',
      bg: '#0c1910',
      fog: '#0c1910',
      ambientColor: '#86efac',
      ambientIntensity: 0.82,
      dirLightColor: '#ecfccb',
      dirLightIntensity: 1.7,
      dirLightPos: [6, 22, 12],
      mainColor: '#14301d',
      surfaceColor: '#214d2f',
      edgeColor: '#4ade80',
      gridColor1: '#166534',
      gridColor2: '#091f11',
      platColor: '#15803d',
      platEdgeColor: '#86efac',
      accentColor: '#ef4444',
    },
  },
  frogger: {
    id: 'frogger',
    half: { x: 16.5, y: 0.5, z: 2.5 },
    blast: { x: 40, minY: -20, maxY: 34 },
    ledgeX: 16.5,
    gaps: [{ x0: -2.4, x1: 2.4 }],
    spawnX: { p1: -8.5, p2: 8.5 },
    platforms: [
      { x: -3.5, y: 2.6, w: 4.2, color: '#78350f', edgeColor: '#fbbf24', move: { ampX: 4.5, speed: 1.15, phase: 0 } },
      { x: 3.5, y: 4.4, w: 4.0, color: '#991b1b', edgeColor: '#4ade80', move: { ampX: 4.5, speed: 1.05, phase: Math.PI } },
      { x: 0, y: 6.2, w: 3.6, color: '#713f12', edgeColor: '#fde047', move: { ampX: 3.6, speed: 0.9, phase: 1.4 } },
    ],
    theme: {
      name: '湍流大河',
      subtitle: 'Frogger River',
      tag: '青蛙主場・雙岸大河峽谷',
      desc: '橫跨中央湍流大河的雙岸舞台！三列水平漂流浮木與紅殼烏龜在兩岸上空來回接駁！',
      bg: '#071521',
      fog: '#071521',
      ambientColor: '#7dd3fc',
      ambientIntensity: 0.85,
      dirLightColor: '#f0f9ff',
      dirLightIntensity: 1.75,
      dirLightPos: [8, 22, 12],
      mainColor: '#1e293b',
      surfaceColor: '#334155',
      edgeColor: '#4ade80',
      gridColor1: '#0369a1',
      gridColor2: '#082f49',
      platColor: '#78350f',
      platEdgeColor: '#fbbf24',
      accentColor: '#38bdf8',
    },
  },
  kong: {
    id: 'kong',
    half: { x: 14.0, y: 0.5, z: 2.5 },
    blast: { x: 38, minY: -20, maxY: 34 },
    ledgeX: 14.0,
    spawnX: { p1: -5.6, p2: 5.6 },
    platforms: [
      { x: -6.2, y: 1.9, w: 5.2, color: '#9d174d', edgeColor: '#f472b6' },
      { x: 3.4, y: 3.5, w: 5.4, color: '#be185d', edgeColor: '#fb7185' },
      { x: -2.4, y: 5.1, w: 4.4, color: '#db2777', edgeColor: '#facc15' },
    ],
    theme: {
      name: '25m 鋼樑工地',
      subtitle: 'Construction 25m',
      tag: '大金剛主場・3層錯落鋼樑',
      desc: '經典桃紅鉚釘鋼樑與攀爬鐵梯工地！一路沿著交錯長鋼樑搶佔最高制高點。',
      bg: '#160812',
      fog: '#160812',
      ambientColor: '#f472b6',
      ambientIntensity: 0.8,
      dirLightColor: '#ffe4e6',
      dirLightIntensity: 1.75,
      dirLightPos: [-8, 20, 14],
      mainColor: '#701a3c',
      surfaceColor: '#9d174d',
      edgeColor: '#ec4899',
      gridColor1: '#831843',
      gridColor2: '#3b0724',
      platColor: '#9d174d',
      platEdgeColor: '#f472b6',
      accentColor: '#38bdf8',
    },
  },
  pong: {
    id: 'pong',
    half: { x: 15.0, y: 0.5, z: 2.5 },
    blast: { x: 39, minY: -20, maxY: 34 },
    ledgeX: 15.0,
    spawnX: { p1: -6.5, p2: 6.5 },
    solids: [
      { x: -13.2, y: 0, w: 1.5, h: 2.8, color: '#e2e8f0', edgeColor: '#38bdf8' },
      { x: 13.2, y: 0, w: 1.5, h: 2.8, color: '#e2e8f0', edgeColor: '#38bdf8' },
    ],
    platforms: [
      { x: -9.5, y: 2.8, w: 2.6, color: '#e2e8f0', edgeColor: '#38bdf8', move: { ampY: 1.5, speed: 1.7, phase: 0 } },
      { x: 9.5, y: 2.8, w: 2.6, color: '#e2e8f0', edgeColor: '#38bdf8', move: { ampY: 1.5, speed: 1.7, phase: Math.PI } },
    ],
    theme: {
      name: '雅達利球場',
      subtitle: 'Atari Pong Court',
      tag: '打磚塊主場・寬闊雙球拍',
      desc: '極簡黑白虛線對決場！中央寬闊無障礙，兩端各有一塊會幫你「救回場內」的升降球拍板。',
      bg: '#05080f',
      fog: '#05080f',
      ambientColor: '#94a3b8',
      ambientIntensity: 0.85,
      dirLightColor: '#f8fafc',
      dirLightIntensity: 1.8,
      dirLightPos: [0, 22, 12],
      mainColor: '#0f172a',
      surfaceColor: '#1e293b',
      edgeColor: '#f8fafc',
      gridColor1: '#334155',
      gridColor2: '#0f172a',
      platColor: '#e2e8f0',
      platEdgeColor: '#38bdf8',
      accentColor: '#38bdf8',
    },
  },
  ryu: {
    id: 'ryu',
    half: { x: 19.5, y: 0.5, z: 2.5 },
    blast: { x: 40, minY: -20, maxY: 34 },
    ledgeX: 19.5,
    walkOff: true,
    spawnX: { p1: -6.5, p2: 6.5 },
    platforms: [
      { x: -7.2, y: 2.5, w: 4.4, color: '#78350f', edgeColor: '#fb923c' },
      { x: 7.2, y: 2.5, w: 4.4, color: '#78350f', edgeColor: '#fb923c' },
      { x: 0, y: 5.0, w: 4.2, color: '#991b1b', edgeColor: '#fde047' },
    ],
    theme: {
      name: '朱雀城道場',
      subtitle: 'Suzaku Castle',
      tag: '隆主場・古武屋脊台',
      desc: '經典《Street Fighter》夕陽武道天守閣！木造雙翼屋簷與高空朱紅道場旗台。',
      bg: '#1c0f0e',
      fog: '#1c0f0e',
      ambientColor: '#fca5a5',
      ambientIntensity: 0.85,
      dirLightColor: '#ffedd5',
      dirLightIntensity: 1.8,
      dirLightPos: [10, 20, 12],
      mainColor: '#451a03',
      surfaceColor: '#78350f',
      edgeColor: '#ef4444',
      gridColor1: '#7f1d1d',
      gridColor2: '#270e0b',
      platColor: '#78350f',
      platEdgeColor: '#fb923c',
      accentColor: '#38bdf8',
    },
  },
  chunli: {
    id: 'chunli',
    half: { x: 19.5, y: 0.5, z: 2.5 },
    blast: { x: 40, minY: -20, maxY: 34 },
    ledgeX: 19.5,
    walkOff: true,
    spawnX: { p1: -6.5, p2: 6.5 },
    platforms: [
      { x: -7.4, y: 2.4, w: 4.2, color: '#1e3a8a', edgeColor: '#60a5fa' },
      { x: 7.4, y: 2.4, w: 4.2, color: '#991b1b', edgeColor: '#fde047' },
      { x: 0, y: 4.8, w: 4.4, color: '#14532d', edgeColor: '#34d399', move: { ampX: 4.2, speed: 1.15 } },
    ],
    theme: {
      name: '香港霓虹街市',
      subtitle: 'Hong Kong Night',
      tag: '春麗主場・巡弋叮叮車',
      desc: '燈籠與霓虹招牌閃耀的香港街市！中央雙層電車車頂浮板左右巡弋穿梭。',
      bg: '#0b1022',
      fog: '#0b1022',
      ambientColor: '#93c5fd',
      ambientIntensity: 0.85,
      dirLightColor: '#fef08a',
      dirLightIntensity: 1.75,
      dirLightPos: [-8, 20, 14],
      mainColor: '#1e293b',
      surfaceColor: '#334155',
      edgeColor: '#60a5fa',
      gridColor1: '#1d4ed8',
      gridColor2: '#0f172a',
      platColor: '#1e3a8a',
      platEdgeColor: '#60a5fa',
      accentColor: '#facc15',
    },
  },
  yugi: {
    id: 'yugi',
    half: { x: 14.5, y: 0.5, z: 2.5 },
    blast: { x: 38, minY: -20, maxY: 34 },
    ledgeX: 14.5,
    spawnX: { p1: -5.8, p2: 5.8 },
    platforms: [
      { x: -7.0, y: 2.2, w: 4.0, color: '#4c1d95', edgeColor: '#e879f9' },
      { x: 7.0, y: 2.2, w: 4.0, color: '#0f766e', edgeColor: '#2dd4bf' },
      { x: 0, y: 4.4, w: 3.8, color: '#a16207', edgeColor: '#fde047', move: { ampY: 0.6, speed: 1.4 } },
    ],
    theme: {
      name: '決鬥者王國擂台',
      subtitle: 'Duelist Arena',
      tag: '遊戲主場・千年積木祭壇',
      desc: '魔法・陷阱卡格線鋪陳的決鬥舞台！中央浮動千年黃金祭壇緩緩上下吐納神光。',
      bg: '#130b24',
      fog: '#130b24',
      ambientColor: '#d8b4fe',
      ambientIntensity: 0.85,
      dirLightColor: '#fef3c7',
      dirLightIntensity: 1.8,
      dirLightPos: [0, 22, 12],
      mainColor: '#2e1065',
      surfaceColor: '#3b0764',
      edgeColor: '#facc15',
      gridColor1: '#7e22ce',
      gridColor2: '#1e0b3b',
      platColor: '#4c1d95',
      platEdgeColor: '#fde047',
      accentColor: '#a855f7',
    },
  },
  kaiba: {
    id: 'kaiba',
    half: { x: 14.5, y: 0.5, z: 2.5 },
    blast: { x: 38, minY: -20, maxY: 34 },
    ledgeX: 14.5,
    spawnX: { p1: -5.8, p2: 5.8 },
    platforms: [
      { x: -8.2, y: 2.8, w: 3.6, color: '#0e7490', edgeColor: '#e0f2fe', move: { ampY: 1.2, speed: 1.5, phase: 0 } },
      { x: 8.2, y: 2.8, w: 3.6, color: '#0e7490', edgeColor: '#e0f2fe', move: { ampY: 1.2, speed: 1.5, phase: Math.PI } },
      { x: 0, y: 5.2, w: 4.8, color: '#1e293b', edgeColor: '#38bdf8' },
    ],
    theme: {
      name: '海馬巨蛋決鬥塔',
      subtitle: 'KaibaCorp Dome',
      tag: '海馬主場・雙升降全息台',
      desc: '海馬娛樂集團頂尖全息投影決鬥塔！左右青眼白龍投影板交錯升降。',
      bg: '#04121d',
      fog: '#04121d',
      ambientColor: '#bae6fd',
      ambientIntensity: 0.9,
      dirLightColor: '#f0f9ff',
      dirLightIntensity: 1.85,
      dirLightPos: [8, 22, 12],
      mainColor: '#0f172a',
      surfaceColor: '#1e293b',
      edgeColor: '#38bdf8',
      gridColor1: '#0284c7',
      gridColor2: '#082f49',
      platColor: '#0e7490',
      platEdgeColor: '#e0f2fe',
      accentColor: '#67e8f9',
    },
  },
  omnom: {
    id: 'omnom',
    half: { x: 13.2, y: 0.5, z: 2.5 },
    blast: { x: 37, minY: -20, maxY: 34 },
    ledgeX: 13.2,
    spawnX: { p1: -5.4, p2: 5.4 },
    platforms: [
      { x: 0, y: 1.8, w: 3.8, color: '#be185d', edgeColor: '#f472b6' },
      { x: -7.2, y: 2.8, w: 2.6, color: '#92400e', edgeColor: '#fbbf24', move: { ampY: 1.4, speed: 1.35, phase: 0 } },
      { x: 7.2, y: 2.8, w: 2.6, color: '#92400e', edgeColor: '#fbbf24', move: { ampY: 1.4, speed: 1.35, phase: Math.PI } },
    ],
    theme: {
      name: '糖果盒實驗室',
      subtitle: 'Candy Box',
      tag: '奧姆主場・雙繩垂吊台',
      desc: '《Cut the Rope》牛皮紙糖果盒舞台！中央低橋配兩側上下垂吊擺盪的糖果繩小台。',
      bg: '#1c120c',
      fog: '#1c120c',
      ambientColor: '#fde68a',
      ambientIntensity: 0.85,
      dirLightColor: '#fffbeb',
      dirLightIntensity: 1.8,
      dirLightPos: [8, 22, 12],
      mainColor: '#78350f',
      surfaceColor: '#b45309',
      edgeColor: '#4ade80',
      gridColor1: '#92400e',
      gridColor2: '#451a03',
      platColor: '#92400e',
      platEdgeColor: '#fbbf24',
      accentColor: '#f43f5e',
    },
  },
  tom: {
    id: 'tom',
    half: { x: 14.2, y: 0.5, z: 2.5 },
    blast: { x: 38, minY: -20, maxY: 34 },
    ledgeX: 14.2,
    spawnX: { p1: -5.8, p2: 5.8 },
    platforms: [
      { x: -7.4, y: 1.8, w: 4.8, color: '#334155', edgeColor: '#cbd5e1' },
      { x: 5.2, y: 3.3, w: 5.2, color: '#ca8a04', edgeColor: '#fef08a' },
    ],
    theme: {
      name: '湯姆客廳沙發',
      subtitle: "Tom's Living Room",
      tag: '湯姆貓主場・高低錯落沙發',
      desc: '《Talking Tom》非對稱客廳舞台！左側低矮沙發扶手與右側高架大長椅高低錯落。',
      bg: '#161b26',
      fog: '#161b26',
      ambientColor: '#cbd5e1',
      ambientIntensity: 0.85,
      dirLightColor: '#fef9c3',
      dirLightIntensity: 1.75,
      dirLightPos: [6, 20, 14],
      mainColor: '#475569',
      surfaceColor: '#64748b',
      edgeColor: '#38bdf8',
      gridColor1: '#334155',
      gridColor2: '#1e293b',
      platColor: '#334155',
      platEdgeColor: '#cbd5e1',
      accentColor: '#94a3b8',
    },
  },
  ben: {
    id: 'ben',
    half: { x: 13.8, y: 0.5, z: 2.5 },
    blast: { x: 37, minY: -20, maxY: 34 },
    ledgeX: 13.8,
    spawnX: { p1: -5.6, p2: 5.6 },
    platforms: [
      { x: 0, y: 2.3, w: 5.4, color: '#78350f', edgeColor: '#facc15' },
      { x: -8.2, y: 3.6, w: 2.8, color: '#166534', edgeColor: '#4ade80', move: { ampY: 1.3, speed: 1.3, phase: 0 } },
      { x: 8.2, y: 3.6, w: 2.8, color: '#581c87', edgeColor: '#c084fc', move: { ampY: 1.3, speed: 1.3, phase: Math.PI } },
    ],
    theme: {
      name: '阿班化學實驗室',
      subtitle: "Ben's Lab",
      tag: '阿班主場・中央實驗桌＋雙燒瓶',
      desc: '《Talking Ben》瘋狂實驗室！中央寬大實驗長桌搭配左右兩側大幅上下升降的燒瓶台。',
      bg: '#14111c',
      fog: '#14111c',
      ambientColor: '#d8b4fe',
      ambientIntensity: 0.82,
      dirLightColor: '#ecfccb',
      dirLightIntensity: 1.75,
      dirLightPos: [-8, 22, 12],
      mainColor: '#451a03',
      surfaceColor: '#78350f',
      edgeColor: '#22c55e',
      gridColor1: '#581c87',
      gridColor2: '#1e1b4b',
      platColor: '#166534',
      platEdgeColor: '#4ade80',
      accentColor: '#a855f7',
    },
  },
  crossy: {
    id: 'crossy',
    half: { x: 14.5, y: 0.5, z: 2.5 },
    blast: { x: 38, minY: -20, maxY: 34 },
    ledgeX: 14.5,
    spawnX: { p1: -6.0, p2: 6.0 },
    platforms: [
      { x: -4.8, y: 2.1, w: 3.6, color: '#dc2626', edgeColor: '#fef08a', move: { ampX: 4.5, speed: 1.4, phase: 0 } },
      { x: 4.8, y: 3.7, w: 3.6, color: '#2563eb', edgeColor: '#ffffff', move: { ampX: 4.5, speed: 1.4, phase: Math.PI } },
      { x: 0, y: 5.2, w: 3.8, color: '#78350f', edgeColor: '#4ade80', move: { ampX: 3.5, speed: 1.1, phase: 1.2 } },
    ],
    theme: {
      name: '無限車流十字路',
      subtitle: 'Crossy Highway',
      tag: '過馬路雞主場・3列飛車台',
      desc: '《Crossy Road》方塊像素大馬路！紅藍賽車與河道木頭化身高速移動層板。',
      bg: '#0c1824',
      fog: '#0c1824',
      ambientColor: '#bae6fd',
      ambientIntensity: 0.9,
      dirLightColor: '#ffffff',
      dirLightIntensity: 1.85,
      dirLightPos: [10, 22, 12],
      mainColor: '#1e293b',
      surfaceColor: '#334155',
      edgeColor: '#facc15',
      gridColor1: '#15803d',
      gridColor2: '#0f172a',
      platColor: '#dc2626',
      platEdgeColor: '#fef08a',
      accentColor: '#ef4444',
    },
  },
  red: {
    id: 'red',
    half: { x: 14.0, y: 0.5, z: 2.5 },
    blast: { x: 38, minY: -20, maxY: 34 },
    ledgeX: 14.0,
    spawnX: { p1: -5.6, p2: 5.6 },
    platforms: [
      { x: -6.4, y: 1.7, w: 3.6, color: '#b45309', edgeColor: '#fde68a' },
      { x: 6.4, y: 1.7, w: 3.6, color: '#b45309', edgeColor: '#fde68a' },
      { x: -3.2, y: 3.5, w: 3.2, color: '#64748b', edgeColor: '#38bdf8' },
      { x: 3.2, y: 3.5, w: 3.2, color: '#64748b', edgeColor: '#38bdf8' },
      { x: 0, y: 5.2, w: 2.8, color: '#15803d', edgeColor: '#86efac' },
    ],
    theme: {
      name: '綠豬木石堡壘',
      subtitle: 'Piggy Fortress',
      tag: '怒鳥紅主場・木石堡壘台',
      desc: '《Angry Birds》彈弓戰場！木樑與石磚堆疊而成的綠豬城堡對決地。',
      bg: '#10263b',
      fog: '#10263b',
      ambientColor: '#bae6fd',
      ambientIntensity: 0.9,
      dirLightColor: '#fffbeb',
      dirLightIntensity: 1.85,
      dirLightPos: [10, 22, 12],
      mainColor: '#15803d',
      surfaceColor: '#22c55e',
      edgeColor: '#ef4444',
      gridColor1: '#166534',
      gridColor2: '#052e16',
      platColor: '#b45309',
      platEdgeColor: '#fde68a',
      accentColor: '#dc2626',
    },
  },
  steve: {
    id: 'steve',
    half: { x: 18.5, y: 0.5, z: 2.5 },
    blast: { x: 42, minY: -20, maxY: 34 },
    ledgeX: 18.5,
    gaps: [{ x0: -7.5, x1: -4.5 }, { x0: 4.5, x1: 7.5 }],
    spawnX: { p1: -12.2, p2: 12.2 },
    platforms: [
      { x: -12.0, y: 3.5, w: 3.6, color: '#78350f', edgeColor: '#4ade80' },
      { x: 0, y: 4.4, w: 3.8, color: '#312e81', edgeColor: '#a855f7' },
      { x: 12.0, y: 3.7, w: 3.6, color: '#475569', edgeColor: '#38bdf8' },
    ],
    solids: [
      { x: -14.8, y: 0, w: 2.0, h: 1.5, color: '#78350f', edgeColor: '#4ade80' },
      { x: 14.8, y: 0, w: 2.0, h: 2.0, color: '#475569', edgeColor: '#38bdf8' },
    ],
    theme: {
      name: '麥塊平原三空島',
      subtitle: 'Minecraft Triple Sky Islands',
      tag: '史蒂夫主場・三座浮空島嶼',
      desc: '《Minecraft》三座分離的浮空空島！左右村莊與礦山空島夾著中央黑曜石祭壇島，兩側峽谷直通深淵，必須跳躍飛越！',
      bg: '#0f2744',
      fog: '#0f2744',
      ambientColor: '#bae6fd',
      ambientIntensity: 0.9,
      dirLightColor: '#fef9c3',
      dirLightIntensity: 1.85,
      dirLightPos: [10, 22, 12],
      mainColor: '#78350f',
      surfaceColor: '#22c55e',
      edgeColor: '#38bdf8',
      gridColor1: '#15803d',
      gridColor2: '#451a03',
      platColor: '#78350f',
      platEdgeColor: '#4ade80',
      accentColor: '#38bdf8',
    },
  },
  arisa: {
    id: 'arisa',
    half: { x: 18.5, y: 0.5, z: 2.5 },
    blast: { x: 42, minY: -20, maxY: 34 },
    ledgeX: 18.5,
    gaps: [{ x0: -7.5, x1: -4.6 }, { x0: 4.6, x1: 7.5 }],
    spawnX: { p1: -12.2, p2: 12.2 },
    platforms: [
      { x: -12.8, y: 3.5, w: 4.4, color: '#065f46', edgeColor: '#34d399' },
      { x: 0, y: 4.6, w: 3.8, color: '#065f46', edgeColor: '#34d399' },
      { x: 12.8, y: 3.5, w: 4.4, color: '#065f46', edgeColor: '#34d399' },
    ],
    theme: {
      name: '闇影精靈三聖樹島',
      subtitle: 'Forest Archipelago',
      tag: '亞里莎主場・三座世界樹島',
      desc: '《Shadowverse》三座獨立精靈森林浮空巨島！上升微風從中央聖樹吹拂，藉氣流躍過島間無底深谷！',
      bg: '#061c17',
      fog: '#061c17',
      ambientColor: '#6ee7b7',
      ambientIntensity: 0.85,
      dirLightColor: '#ecfdf5',
      dirLightIntensity: 1.8,
      dirLightPos: [8, 22, 12],
      mainColor: '#064e3b',
      surfaceColor: '#047857',
      edgeColor: '#10b981',
      gridColor1: '#065f46',
      gridColor2: '#022c22',
      platColor: '#065f46',
      platEdgeColor: '#34d399',
      accentColor: '#10b981',
    },
  },
  chihiro: {
    id: 'chihiro', half: { x: 11.8, y: 0.5, z: 2.5 }, blast: { x: 36, minY: -20, maxY: 34 }, ledgeX: 11.8, spawnX: { p1: -4.8, p2: 4.8 },
    platforms: [{ x: -6.2, y: 3.2, w: 3.0, color: '#7f1d1d', edgeColor: '#ef4444' }, { x: 6.2, y: 3.2, w: 3.0, color: '#18181b', edgeColor: '#f87171' }],
    theme: { name: '六平鍛刀工坊', subtitle: 'Kagurabachi Forge', tag: '千礦主場・鍛刀雙刀架', desc: '《神樂鉢》火光衝天的鍛刀工坊，兩側高懸雙刀架台。', bg: '#16090c', fog: '#16090c', ambientColor: '#fca5a5', ambientIntensity: 0.82, dirLightColor: '#ffe4e6', dirLightIntensity: 1.8, dirLightPos: [8, 20, 12], mainColor: '#271216', surfaceColor: '#4c1d24', edgeColor: '#ef4444', gridColor1: '#7f1d1d', gridColor2: '#1f080b', platColor: '#7f1d1d', platEdgeColor: '#ef4444', accentColor: '#ef4444' },
  },
  ichi: {
    id: 'ichi', half: { x: 14.2, y: 0.5, z: 2.5 }, blast: { x: 38, minY: -20, maxY: 34 }, ledgeX: 14.2, spawnX: { p1: -5.8, p2: 5.8 },
    platforms: [{ x: -7.5, y: 4.0, w: 3.8, color: '#0c4a6e', edgeColor: '#38bdf8' }, { x: 7.5, y: 4.0, w: 3.8, color: '#0c4a6e', edgeColor: '#38bdf8' }, { x: 0, y: 2.0, w: 3.4, color: '#1e1b4b', edgeColor: '#818cf8', move: { ampX: 4.6, speed: 1.3 } }],
    theme: { name: '烏洛洛魔法荒野', subtitle: 'Witch Hunt Wilds', tag: '伊奇主場・高崖＋巡弋晶石', desc: '《魔男伊奇》兩側高聳冰崖與低空左右巡弋的反世界晶石台。', bg: '#081526', fog: '#081526', ambientColor: '#bae6fd', ambientIntensity: 0.85, dirLightColor: '#e0f2fe', dirLightIntensity: 1.8, dirLightPos: [-8, 22, 12], mainColor: '#0f172a', surfaceColor: '#1e3a8a', edgeColor: '#38bdf8', gridColor1: '#0369a1', gridColor2: '#082f49', platColor: '#0c4a6e', platEdgeColor: '#38bdf8', accentColor: '#38bdf8' },
  },
  ruri: {
    id: 'ruri', half: { x: 15.0, y: 0.5, z: 2.5 }, blast: { x: 39, minY: -20, maxY: 34 }, ledgeX: 15.0, spawnX: { p1: -6.2, p2: 6.2 },
    platforms: [{ x: -4.6, y: 1.7, w: 6.8, color: '#475569', edgeColor: '#34d399' }, { x: 6.4, y: 3.6, w: 4.4, color: '#0f766e', edgeColor: '#f97316' }],
    theme: { name: '瑠璃龍教室天台', subtitle: 'School Rooftop', tag: '瑠璃主場・非對稱階梯天台', desc: '《RuriDragon》青空校舍長椅天台與右側高架水塔平台。', bg: '#0f2338', fog: '#0f2338', ambientColor: '#bae6fd', ambientIntensity: 0.9, dirLightColor: '#fef9c3', dirLightIntensity: 1.85, dirLightPos: [10, 22, 12], mainColor: '#334155', surfaceColor: '#475569', edgeColor: '#34d399', gridColor1: '#0f766e', gridColor2: '#1e293b', platColor: '#475569', platEdgeColor: '#34d399', accentColor: '#34d399' },
  },
  nona: {
    id: 'nona', half: { x: 14.0, y: 0.5, z: 2.5 }, blast: { x: 38, minY: -20, maxY: 34 }, ledgeX: 14.0, spawnX: { p1: -5.6, p2: 5.6 },
    platforms: [{ x: -4.8, y: 1.9, w: 3.4, color: '#4a044e', edgeColor: '#e879f9', move: { ampX: 4.2, speed: 1.15, phase: 0 } }, { x: 4.8, y: 3.4, w: 3.4, color: '#4a044e', edgeColor: '#e879f9', move: { ampX: 4.2, speed: 1.15, phase: Math.PI } }, { x: 0, y: 5.0, w: 3.2, color: '#3b0764', edgeColor: '#f0abfc', move: { ampX: 3.4, speed: 1.4, phase: 1.5 } }],
    theme: { name: '魔法監察局逃亡網', subtitle: 'Altoare Threads', tag: '諾娜主場・三層交錯魔絲', desc: '《WITCHRIV》三層水平交錯穿梭的銀白縫紉魔絲浮台！', bg: '#16091f', fog: '#16091f', ambientColor: '#f5d0fe', ambientIntensity: 0.85, dirLightColor: '#fae8ff', dirLightIntensity: 1.8, dirLightPos: [0, 22, 12], mainColor: '#2e1065', surfaceColor: '#4a044e', edgeColor: '#e879f9', gridColor1: '#701a75', gridColor2: '#1e082e', platColor: '#4a044e', platEdgeColor: '#e879f9', accentColor: '#e879f9' },
  },
  gojo: {
    id: 'gojo', half: { x: 16.5, y: 0.5, z: 2.5 }, blast: { x: 40, minY: -20, maxY: 34 }, ledgeX: 16.5, gaps: [{ x0: -1.8, x1: 1.8 }], spawnX: { p1: -8.5, p2: 8.5 },
    platforms: [{ x: -10.5, y: 4.2, w: 4.0, color: '#1e1b4b', edgeColor: '#818cf8' }, { x: 10.5, y: 4.2, w: 4.0, color: '#312e81', edgeColor: '#c084fc' }],
    solids: [{ x: -5.8, y: 0, w: 1.6, h: 1.3, color: '#312e81', edgeColor: '#818cf8' }, { x: 5.8, y: 0, w: 1.6, h: 1.3, color: '#312e81', edgeColor: '#c084fc' }],
    theme: { name: '涉谷地下鐵雙月台', subtitle: 'Shibuya Platforms', tag: '五條悟主場・雙線地下鐵月台', desc: '《咒術迴戰》橫跨地下鐵軌裂隙的兩座巨大涉谷月台！小心軌道深淵與中央懸浮的「蒼」重力球！', bg: '#09091a', fog: '#09091a', ambientColor: '#a5b4fc', ambientIntensity: 0.8, dirLightColor: '#e0e7ff', dirLightIntensity: 1.75, dirLightPos: [6, 22, 12], mainColor: '#1e1b4b', surfaceColor: '#312e81', edgeColor: '#818cf8', gridColor1: '#4338ca', gridColor2: '#0f102b', platColor: '#1e1b4b', platEdgeColor: '#818cf8', accentColor: '#a855f7' },
  },
  deku: {
    id: 'deku', half: { x: 13.4, y: 0.5, z: 2.5 }, blast: { x: 37, minY: -20, maxY: 34 }, ledgeX: 13.4, spawnX: { p1: -5.4, p2: 5.4 },
    platforms: [{ x: -7.0, y: 1.8, w: 3.6, color: '#14532d', edgeColor: '#22c55e' }, { x: -1.8, y: 3.4, w: 3.6, color: '#1e293b', edgeColor: '#4ade80' }, { x: 5.2, y: 4.8, w: 4.6, color: '#334155', edgeColor: '#4ade80' }],
    theme: { name: '雄英訓練場 γ', subtitle: 'UA Ground Gamma', tag: '綠谷主場・工業攀登階梯', desc: '《我的英雄學院》由左向右逐層攀升的立體工業鋼樑階梯！', bg: '#0c1a16', fog: '#0c1a16', ambientColor: '#bbf7d0', ambientIntensity: 0.85, dirLightColor: '#f0fdf4', dirLightIntensity: 1.8, dirLightPos: [10, 22, 12], mainColor: '#1e293b', surfaceColor: '#334155', edgeColor: '#22c55e', gridColor1: '#15803d', gridColor2: '#0f172a', platColor: '#14532d', platEdgeColor: '#22c55e', accentColor: '#4ade80' },
  },
  yodaka: {
    id: 'yodaka', half: { x: 14.0, y: 0.5, z: 2.5 }, blast: { x: 38, minY: -20, maxY: 34 }, ledgeX: 14.0, spawnX: { p1: -5.6, p2: 5.6 },
    platforms: [{ x: 0, y: 2.1, w: 8.6, color: '#1e293b', edgeColor: '#94a3b8' }, { x: 0, y: 4.5, w: 5.6, color: '#0f172a', edgeColor: '#38bdf8' }],
    theme: { name: '忍事暗夜屋簷', subtitle: 'Midnight Rooftops', tag: '夜鷹主場・雙層中央城樓', desc: '《忍事 Shinobigoto》中央重疊的雙層和風天守屋簷，適合垂直交鋒！', bg: '#070b14', fog: '#070b14', ambientColor: '#94a3b8', ambientIntensity: 0.8, dirLightColor: '#e2e8f0', dirLightIntensity: 1.75, dirLightPos: [-8, 22, 12], mainColor: '#0f172a', surfaceColor: '#1e293b', edgeColor: '#64748b', gridColor1: '#334155', gridColor2: '#020617', platColor: '#1e293b', platEdgeColor: '#94a3b8', accentColor: '#38bdf8' },
  },
  saki: {
    id: 'saki', half: { x: 15.0, y: 0.5, z: 2.5 }, blast: { x: 39, minY: -20, maxY: 34 }, ledgeX: 15.0, spawnX: { p1: -6.2, p2: 6.2 },
    platforms: [{ x: -9.2, y: 2.4, w: 3.0, color: '#881337', edgeColor: '#fb7185', move: { ampY: 1.2, speed: 1.5, phase: 0 } }, { x: 9.2, y: 2.4, w: 3.0, color: '#be123c', edgeColor: '#fde047', move: { ampY: 1.2, speed: 1.5, phase: Math.PI } }],
    theme: { name: '初星學園 LIVE 舞台', subtitle: 'Hatsuboshi Stage', tag: '咲季主場・雙側音響升降台', desc: '《學園偶像大師》寬廣主舞台搭配兩側邊緣隨節拍交替升降的音響高台！', bg: '#1e0b18', fog: '#1e0b18', ambientColor: '#fda4af', ambientIntensity: 0.88, dirLightColor: '#fff1f2', dirLightIntensity: 1.85, dirLightPos: [0, 22, 12], mainColor: '#4c0519', surfaceColor: '#881337', edgeColor: '#f43f5e', gridColor1: '#9f1239', gridColor2: '#2e0512', platColor: '#881337', platEdgeColor: '#fb7185', accentColor: '#f43f5e' },
  },
  spe: {
    id: 'spe', half: { x: 19.5, y: 0.5, z: 2.5 }, blast: { x: 40, minY: -20, maxY: 34 }, ledgeX: 19.5, walkOff: true, spawnX: { p1: -6.8, p2: 6.8 },
    solids: [{ x: -7.5, y: 0, w: 1.1, h: 1.1, color: '#581c87', edgeColor: '#c084fc' }, { x: 7.5, y: 0, w: 1.1, h: 1.1, color: '#581c87', edgeColor: '#c084fc' }],
    platforms: [{ x: -4.8, y: 2.0, w: 2.4, color: '#581c87', edgeColor: '#c084fc' }, { x: 4.8, y: 2.0, w: 2.4, color: '#581c87', edgeColor: '#c084fc' }],
    theme: { name: '東京競馬場終點線', subtitle: 'Tokyo Racecourse', tag: '特別週主場・超寬直線障礙賽', desc: '《賽馬娘》超寬日本ダービー草地大直道與兩座低矮障礙跳欄！', bg: '#0c2419', fog: '#0c2419', ambientColor: '#bbf7d0', ambientIntensity: 0.9, dirLightColor: '#ffffff', dirLightIntensity: 1.85, dirLightPos: [10, 22, 12], mainColor: '#14532d', surfaceColor: '#16a34a', edgeColor: '#c084fc', gridColor1: '#15803d', gridColor2: '#052e16', platColor: '#581c87', platEdgeColor: '#c084fc', accentColor: '#c084fc' },
  },
  kaoruko: {
    id: 'kaoruko', half: { x: 15.0, y: 0.5, z: 2.5 }, blast: { x: 39, minY: -20, maxY: 34 }, ledgeX: 15.0, spawnX: { p1: -8.0, p2: 8.0 },
    gaps: [{ x0: -2.0, x1: 2.0 }], // 兩棟校舍之間的峽谷（雙校大島屋頂）
    solids: [
      { x: -11.4, y: 0, w: 1.6, h: 1.1, color: '#64748b', edgeColor: '#bae6fd' }, // 千鳥高校：頂樓水塔基座
      { x: 11.4, y: 0, w: 1.6, h: 1.1, color: '#9f1239', edgeColor: '#fbcfe8' }, // 桔梗女學院：鐘塔小屋
    ],
    platforms: [
      { x: -7.6, y: 3.1, w: 4.2, color: '#94a3b8', edgeColor: '#e0f2fe' }, // 千鳥：頂樓圍網上的檢修平台
      { x: 7.6, y: 3.1, w: 4.2, color: '#be185d', edgeColor: '#fbcfe8' }, // 桔梗：露台屋簷
    ],
    theme: { name: '千鳥高校＆桔梗女學院', subtitle: 'Chidori × Kikyo Rooftops', tag: '薰子主場・兩校雙島屋頂對決', desc: '《薰香花朵凛然綻放》的兩所分離學校大屋頂：左邊千鳥高校、右邊桔梗女學院，兩校間隔著深淵縫隙！', bg: '#21101b', fog: '#21101b', ambientColor: '#fbcfe8', ambientIntensity: 0.88, dirLightColor: '#fff1f2', dirLightIntensity: 1.8, dirLightPos: [8, 22, 12], mainColor: '#500724', surfaceColor: '#831843', edgeColor: '#f9a8d4', gridColor1: '#9d174d', gridColor2: '#310416', platColor: '#831843', platEdgeColor: '#fbcfe8', accentColor: '#f9a8d4' },
  },
  stelle: {
    id: 'stelle', half: { x: 19.5, y: 0.5, z: 2.5 }, blast: { x: 43, minY: -20, maxY: 34 }, ledgeX: 19.5, gaps: [{ x0: -7.6, x1: -4.8 }, { x0: 4.8, x1: 7.6 }], spawnX: { p1: -13.0, p2: 13.0 },
    platforms: [
      { x: -13.2, y: 3.4, w: 4.2, color: '#1e293b', edgeColor: '#38bdf8' },
      { x: 13.2, y: 3.4, w: 4.2, color: '#1e293b', edgeColor: '#38bdf8' },
      { x: 0, y: 4.6, w: 5.6, color: '#334155', edgeColor: '#facc15', move: { ampX: 8.2, speed: 0.95 } },
    ],
    theme: { name: '星穹列車三節車廂', subtitle: 'Astral Express Trio', tag: '星主場・三節星穹列車頂', desc: '《崩壞：星穹鐵道》橫跨三節宏偉星穹列車車廂的宇宙航道！高空觀景車頂橫越三車廂！', bg: '#070b1a', fog: '#070b1a', ambientColor: '#fde68a', ambientIntensity: 0.85, dirLightColor: '#fef9c3', dirLightIntensity: 1.8, dirLightPos: [6, 22, 12], mainColor: '#1e293b', surfaceColor: '#334155', edgeColor: '#facc15', gridColor1: '#1d4ed8', gridColor2: '#090d16', platColor: '#334155', platEdgeColor: '#facc15', accentColor: '#facc15' },
  },
  lumine: {
    id: 'lumine', half: { x: 19.0, y: 0.5, z: 2.5 }, blast: { x: 42, minY: -20, maxY: 34 }, ledgeX: 19.0, gaps: [{ x0: -7.8, x1: -4.8 }, { x0: 4.8, x1: 7.8 }], spawnX: { p1: -12.5, p2: 12.5 },
    slopes: [
      { x0: -17.4, y0: 0, x1: -15.6, y1: 0.9 }, { x0: -15.6, y0: 0.9, x1: -13.8, y1: 0 },
      { x0: 13.8, y0: 0, x1: 15.6, y1: 0.9 }, { x0: 15.6, y0: 0.9, x1: 17.4, y1: 0 },
    ],
    platforms: [
      { x: -12.8, y: 3.9, w: 3.8, color: '#0f766e', edgeColor: '#5eead4' },
      { x: 0, y: 4.4, w: 4.4, color: '#115e59', edgeColor: '#fde047', move: { ampY: 0.9, speed: 1.25 } },
      { x: 12.8, y: 3.9, w: 3.8, color: '#0f766e', edgeColor: '#5eead4' },
    ],
    theme: { name: '風起地七天三浮島', subtitle: 'Windrise Archipelago', tag: '熒主場・風起地三浮島', desc: '《原神》風起地七天神像飄浮三島！上升氣流圍繞著中央主島與左右草原雙島，藉風勢跨越天塹！', bg: '#0b2224', fog: '#0b2224', ambientColor: '#99f6e4', ambientIntensity: 0.88, dirLightColor: '#fefce8', dirLightIntensity: 1.85, dirLightPos: [10, 22, 12], mainColor: '#134e4a', surfaceColor: '#16a34a', edgeColor: '#fde047', gridColor1: '#0f766e', gridColor2: '#042f2e', platColor: '#0f766e', platEdgeColor: '#5eead4', accentColor: '#fde047' },
  },
  miyabi: {
    id: 'miyabi', half: { x: 19.0, y: 0.5, z: 2.5 }, blast: { x: 42, minY: -20, maxY: 34 }, ledgeX: 19.0, gaps: [{ x0: -7.8, x1: -4.8 }, { x0: 4.8, x1: 7.8 }], spawnX: { p1: -12.5, p2: 12.5 },
    platforms: [
      { x: -13.0, y: 3.2, w: 3.8, color: '#164e63', edgeColor: '#22d3ee' },
      { x: 0, y: 4.6, w: 3.8, color: '#164e63', edgeColor: '#22d3ee' },
      { x: 13.0, y: 3.2, w: 3.8, color: '#164e63', edgeColor: '#22d3ee' },
    ],
    theme: { name: '新艾利都三重空洞', subtitle: 'Hollow Three Islands', tag: '星見雅主場・三重空洞碎島', desc: '《絕區零》三座分離的空洞以太分裂浮島與三塊空間結晶高台，立體高速跳島對決！', bg: '#061219', fog: '#061219', ambientColor: '#67e8f9', ambientIntensity: 0.82, dirLightColor: '#ecfeff', dirLightIntensity: 1.8, dirLightPos: [-8, 22, 12], mainColor: '#0f172a', surfaceColor: '#164e63', edgeColor: '#22d3ee', gridColor1: '#0891b2', gridColor2: '#082f49', platColor: '#164e63', platEdgeColor: '#22d3ee', accentColor: '#22d3ee' },
  },
  rover: {
    id: 'rover', half: { x: 16.5, y: 0.5, z: 2.5 }, blast: { x: 40, minY: -20, maxY: 34 }, ledgeX: 16.5, gaps: [{ x0: -2.0, x1: 2.0 }], spawnX: { p1: -8.0, p2: 8.0 },
    solids: [
      { x: -12.2, y: 0, w: 1.8, h: 1.1, color: '#1e293b', edgeColor: '#facc15' },
      { x: 12.2, y: 0, w: 1.8, h: 1.1, color: '#1e293b', edgeColor: '#facc15' },
    ],
    slopes: [
      { x0: -15.3, y0: 0, x1: -13.1, y1: 1.1 }, { x0: -11.3, y0: 1.1, x1: -9.1, y1: 0 },
      { x0: 9.1, y0: 0, x1: 11.3, y1: 1.1 }, { x0: 13.1, y0: 1.1, x1: 15.3, y1: 0 },
    ],
    platforms: [
      { x: -8.6, y: 4.0, w: 4.6, color: '#334155', edgeColor: '#facc15' },
      { x: 8.6, y: 4.0, w: 4.6, color: '#334155', edgeColor: '#fde047' },
    ],
    theme: { name: '瑝瓏今州雙子島', subtitle: 'Jinzhou Twin Islands', tag: '漂泊者主場・瑝瓏雙子飛簷島', desc: '《鳴潮》被無底深谷一分為二的瑝瓏雙子大島！雙側古風階梯高台對望，中間聲骸共鳴核懸浮峽谷上方！', bg: '#141721', fog: '#141721', ambientColor: '#fef08a', ambientIntensity: 0.85, dirLightColor: '#fffbeb', dirLightIntensity: 1.8, dirLightPos: [8, 22, 12], mainColor: '#1e293b', surfaceColor: '#334155', edgeColor: '#facc15', gridColor1: '#ca8a04', gridColor2: '#0f172a', platColor: '#334155', platEdgeColor: '#facc15', accentColor: '#facc15' },
  },
  rapi: {
    id: 'rapi', half: { x: 19.5, y: 0.5, z: 2.5 }, blast: { x: 40, minY: -20, maxY: 34 }, ledgeX: 19.5, walkOff: true, spawnX: { p1: -6.5, p2: 6.5 },
    solids: [{ x: -9.5, y: 0, w: 2.4, h: 1.2, color: '#27272a', edgeColor: '#ef4444' }, { x: 9.5, y: 0, w: 2.4, h: 1.2, color: '#27272a', edgeColor: '#ef4444' }],
    platforms: [{ x: -7.5, y: 2.7, w: 3.4, color: '#450a0a', edgeColor: '#ef4444' }, { x: 0, y: 2.7, w: 3.4, color: '#450a0a', edgeColor: '#ef4444' }, { x: 7.5, y: 2.7, w: 3.4, color: '#450a0a', edgeColor: '#ef4444' }, { x: 0, y: 5.0, w: 4.0, color: '#1e293b', edgeColor: '#f97316', move: { ampX: 5.2, speed: 1.1 } }],
    theme: { name: '地面奪回戰壕', subtitle: 'Surface Outpost', tag: '拉毗主場・寬闊掩體戰線', desc: '《NIKKE》妮姬地面奪回戰線！下層三座防禦掩體與高空巡弋補給台。', bg: '#170a0a', fog: '#170a0a', ambientColor: '#fca5a5', ambientIntensity: 0.82, dirLightColor: '#fee2e2', dirLightIntensity: 1.8, dirLightPos: [0, 22, 12], mainColor: '#27272a', surfaceColor: '#3f3f46', edgeColor: '#ef4444', gridColor1: '#991b1b', gridColor2: '#18181b', platColor: '#450a0a', platEdgeColor: '#ef4444', accentColor: '#ef4444' },
  },
  akira: {
    id: 'akira', half: { x: 13.8, y: 0.5, z: 2.5 }, blast: { x: 38, minY: -20, maxY: 34 }, ledgeX: 13.8, spawnX: { p1: -5.5, p2: 5.5 },
    platforms: [{ x: -6.4, y: 1.8, w: 3.6, color: '#831843', edgeColor: '#f472b6' }, { x: 6.4, y: 3.3, w: 3.6, color: '#1e3a8a', edgeColor: '#fbcfe8' }, { x: 0, y: 4.8, w: 2.8, color: '#831843', edgeColor: '#f472b6' }],
    theme: { name: '鄉間通學小路', subtitle: 'Countryside School', tag: '百瀨晶主場・高低門柱＋拱樑', desc: '《百瀨同學的初戀破綻百出。》左低右高的鄉間校門柱與正中央高懸校門拱樑！', bg: '#1b111a', fog: '#1b111a', ambientColor: '#fbcfe8', ambientIntensity: 0.88, dirLightColor: '#fff1f2', dirLightIntensity: 1.82, dirLightPos: [8, 22, 12], mainColor: '#334155', surfaceColor: '#475569', edgeColor: '#f472b6', gridColor1: '#be185d', gridColor2: '#1e293b', platColor: '#831843', platEdgeColor: '#f472b6', accentColor: '#f472b6' },
  },
  kotone: {
    id: 'kotone', half: { x: 14.0, y: 0.5, z: 2.5 }, blast: { x: 38, minY: -20, maxY: 34 }, ledgeX: 14.0, spawnX: { p1: -5.6, p2: 5.6 },
    platforms: [{ x: -7.0, y: 2.4, w: 3.6, color: '#854d0e', edgeColor: '#facc15' }, { x: 0, y: 4.0, w: 3.4, color: '#a16207', edgeColor: '#fde047', move: { ampX: 4.2, speed: 1.35 } }, { x: 7.0, y: 2.4, w: 3.6, color: '#854d0e', edgeColor: '#facc15' }],
    theme: { name: '初星黃金街頭舞台', subtitle: 'Yellow Big Bang!', tag: '言音主場・巡迴星車台', desc: '《學園偶像大師》閃耀金黃色燈海的街頭舞台，中央載著應援燈牌的舞台車左右巡迴移動！', bg: '#1c1506', fog: '#1c1506', ambientColor: '#fef08a', ambientIntensity: 0.9, dirLightColor: '#fffbeb', dirLightIntensity: 1.85, dirLightPos: [8, 22, 12], mainColor: '#422006', surfaceColor: '#713f12', edgeColor: '#facc15', gridColor1: '#ca8a04', gridColor2: '#1c1104', platColor: '#854d0e', platEdgeColor: '#facc15', accentColor: '#facc15' },
  },
  hutao: {
    id: 'hutao', half: { x: 13.8, y: 0.5, z: 2.5 }, blast: { x: 38, minY: -20, maxY: 34 }, ledgeX: 13.8, spawnX: { p1: -5.5, p2: 5.5 },
    platforms: [{ x: -7.2, y: 1.9, w: 3.2, color: '#450a0a', edgeColor: '#ef4444' }, { x: 0, y: 3.2, w: 3.8, color: '#18181b', edgeColor: '#f97316' }, { x: 7.2, y: 4.5, w: 3.2, color: '#450a0a', edgeColor: '#ef4444' }],
    theme: { name: '往生堂無妄坡祭壇', subtitle: 'Wuwang Hill Parlor', tag: '胡桃主場・幽冥三階壇', desc: '《原神》璃月無妄坡與往生堂朱紅燈籠高懸的三階幽冥祭壇！', bg: '#16080b', fog: '#16080b', ambientColor: '#fca5a5', ambientIntensity: 0.82, dirLightColor: '#ffe4e6', dirLightIntensity: 1.78, dirLightPos: [-8, 22, 12], mainColor: '#271216', surfaceColor: '#3f1d24', edgeColor: '#ef4444', gridColor1: '#991b1b', gridColor2: '#180609', platColor: '#450a0a', platEdgeColor: '#ef4444', accentColor: '#f97316' },
  },
  seija: {
    id: 'seija', half: { x: 16.0, y: 0.5, z: 2.5 }, blast: { x: 40, minY: -20, maxY: 34 }, ledgeX: 16.0, gaps: [{ x0: -2.0, x1: 2.0 }], spawnX: { p1: -10.5, p2: 10.5 },
    solids: [
      { x: -3.7, y: 0, w: 1.4, h: 1.3, color: '#9f1239', edgeColor: '#38bdf8' },
      { x: 3.7, y: 0, w: 1.4, h: 1.3, color: '#1e3a8a', edgeColor: '#e11d48' },
    ],
    slopes: [
      { x0: -7.2, y0: 0, x1: -4.4, y1: 1.3 },
      { x0: 4.4, y0: 1.3, x1: 7.2, y1: 0 },
    ],
    platforms: [
      { x: -10.0, y: 3.7, w: 4.0, color: '#9f1239', edgeColor: '#38bdf8', move: { ampY: 0.65, speed: 1.6, phase: 0 } },
      { x: 10.0, y: 3.7, w: 4.0, color: '#1e3a8a', edgeColor: '#e11d48', move: { ampY: 0.65, speed: 1.6, phase: Math.PI } },
    ],
    theme: { name: '輝針城・逆轉雙島', subtitle: 'Shining Needle Split', tag: '正邪主場・逆轉天守雙島', desc: '《東方輝針城》一分為二的倒懸天守雙島！對稱城牆斜坡隔出中空裂谷，兩島上空各有一座上下翻動的逆轉平台！', bg: '#1a0914', fog: '#1a0914', ambientColor: '#fda4af', ambientIntensity: 0.85, dirLightColor: '#e0f2fe', dirLightIntensity: 1.8, dirLightPos: [6, 22, 12], mainColor: '#311022', surfaceColor: '#4c0519', edgeColor: '#e11d48', gridColor1: '#be123c', gridColor2: '#1e1b4b', platColor: '#9f1239', platEdgeColor: '#38bdf8', accentColor: '#e11d48' },
  },
  youmu: {
    id: 'youmu', half: { x: 19.5, y: 0.5, z: 2.5 }, blast: { x: 40, minY: -20, maxY: 34 }, ledgeX: 19.5, walkOff: true, spawnX: { p1: -6.5, p2: 6.5 },
    solids: [
      { x: -9.8, y: 0, w: 2.6, h: 1.3, color: '#065f46', edgeColor: '#34d399' },
      { x: 9.8, y: 0, w: 2.6, h: 1.3, color: '#065f46', edgeColor: '#34d399' },
    ],
    platforms: [
      { x: -6.2, y: 2.8, w: 3.8, color: '#064e3b', edgeColor: '#fbcfe8' },
      { x: 6.2, y: 2.8, w: 3.8, color: '#064e3b', edgeColor: '#fbcfe8' },
      { x: 0, y: 5.0, w: 4.2, color: '#0f766e', edgeColor: '#34d399' },
    ],
    theme: { name: '白玉樓・西行妖櫻階梯', subtitle: 'Hakugyokurou', tag: '妖夢主場・冥界石階平地', desc: '《東方妖妖夢》西行妖櫻花樹下的白玉樓長石階平地，兩側有實心石階高台與櫻枝平台！', bg: '#091b18', fog: '#091b18', ambientColor: '#a7f3d0', ambientIntensity: 0.88, dirLightColor: '#fdf2f8', dirLightIntensity: 1.82, dirLightPos: [8, 22, 12], mainColor: '#134e4a', surfaceColor: '#065f46', edgeColor: '#34d399', gridColor1: '#10b981', gridColor2: '#022c22', platColor: '#064e3b', platEdgeColor: '#fbcfe8', accentColor: '#34d399' },
  },
  luigi: {
    id: 'luigi', half: { x: 14.2, y: 0.5, z: 2.5 }, blast: { x: 38, minY: -20, maxY: 34 }, ledgeX: 14.2, spawnX: { p1: -5.8, p2: 5.8 },
    platforms: [{ x: -6.8, y: 2.2, w: 3.8, color: '#3b0764', edgeColor: '#22c55e' }, { x: 6.8, y: 2.2, w: 3.8, color: '#3b0764', edgeColor: '#22c55e' }, { x: 0, y: 4.4, w: 4.0, color: '#1e1b4b', edgeColor: '#a855f7' }],
    theme: { name: '路易吉鬼屋大廳', subtitle: "Luigi's Mansion", tag: '路易吉主場・幽靈吊燈', desc: '《路易吉洋樓》陰森紫色洋館大廳與漂浮幽靈吊燈層板！', bg: '#130b21', fog: '#130b21', ambientColor: '#bbf7d0', ambientIntensity: 0.82, dirLightColor: '#e9d5ff', dirLightIntensity: 1.75, dirLightPos: [6, 22, 12], mainColor: '#2e1065', surfaceColor: '#3b0764', edgeColor: '#22c55e', gridColor1: '#6b21a8', gridColor2: '#1e1b4b', platColor: '#3b0764', platEdgeColor: '#22c55e', accentColor: '#22c55e' },
  },
  blinky: {
    id: 'blinky', half: { x: 14.5, y: 0.5, z: 2.5 }, blast: { x: 38, minY: -20, maxY: 34 }, ledgeX: 14.5, spawnX: { p1: -5.8, p2: 5.8 },
    platforms: [{ x: -7.0, y: 2.3, w: 4.0, color: '#0f172a', edgeColor: '#ef4444' }, { x: 7.0, y: 2.3, w: 4.0, color: '#0f172a', edgeColor: '#ef4444' }],
    theme: { name: '幽靈重生中樞', subtitle: 'Ghost House', tag: '紅幽靈主場・霓虹雙翼', desc: 'Pac-Man 迷宮中央的幽靈出生匣，紅藍霓虹牆面包圍！', bg: '#09040a', fog: '#09040a', ambientColor: '#fca5a5', ambientIntensity: 0.8, dirLightColor: '#fee2e2', dirLightIntensity: 1.75, dirLightPos: [0, 22, 12], mainColor: '#1e293b', surfaceColor: '#0f172a', edgeColor: '#ef4444', gridColor1: '#991b1b', gridColor2: '#090d16', platColor: '#0f172a', platEdgeColor: '#ef4444', accentColor: '#ef4444' },
  },
  diddy: {
    id: 'diddy', half: { x: 18.5, y: 0.5, z: 2.5 }, blast: { x: 42, minY: -20, maxY: 34 }, ledgeX: 18.5, gaps: [{ x0: -7.5, x1: -4.6 }, { x0: 4.6, x1: 7.5 }], spawnX: { p1: -12.2, p2: 12.2 },
    platforms: [{ x: -12.4, y: 2.8, w: 3.8, color: '#78350f', edgeColor: '#facc15' }, { x: 12.4, y: 2.8, w: 3.8, color: '#78350f', edgeColor: '#facc15' }, { x: 0, y: 4.5, w: 4.2, color: '#92400e', edgeColor: '#ef4444', move: { ampX: 7.5, speed: 1.05 } }],
    theme: { name: '叢林礦車三峽谷', subtitle: 'Mine Cart Ravines', tag: '狄狄剛主場・礦車三峽谷', desc: '《Donkey Kong Country》三座叢林斷崖高島！高速來回穿梭三島上空的木製礦車台橫跨雙重深谷！', bg: '#161107', fog: '#161107', ambientColor: '#fde68a', ambientIntensity: 0.86, dirLightColor: '#fef9c3', dirLightIntensity: 1.82, dirLightPos: [8, 22, 12], mainColor: '#451a03', surfaceColor: '#78350f', edgeColor: '#ef4444', gridColor1: '#92400e', gridColor2: '#1c1004', platColor: '#78350f', platEdgeColor: '#facc15', accentColor: '#facc15' },
  },
  creeper: {
    id: 'creeper', half: { x: 14.2, y: 0.5, z: 2.5 }, blast: { x: 38, minY: -20, maxY: 34 }, ledgeX: 14.2, spawnX: { p1: -5.8, p2: 5.8 },
    solids: [{ x: -8.8, y: 0, w: 2.2, h: 1.4, color: '#15803d', edgeColor: '#4ade80' }, { x: 8.8, y: 0, w: 2.2, h: 1.4, color: '#15803d', edgeColor: '#4ade80' }],
    platforms: [{ x: 0, y: 3.6, w: 5.0, color: '#334155', edgeColor: '#4ade80' }],
    theme: { name: 'Minecraft 地底礦坑', subtitle: 'Creeper Cavern', tag: '苦力怕主場・方塊岩階', desc: '深邃方塊洞窟與兩側實心草地礦階，小心腳下的高壓爆炸！', bg: '#06140c', fog: '#06140c', ambientColor: '#bbf7d0', ambientIntensity: 0.84, dirLightColor: '#dcfce7', dirLightIntensity: 1.78, dirLightPos: [6, 22, 12], mainColor: '#1e293b', surfaceColor: '#16a34a', edgeColor: '#4ade80', gridColor1: '#15803d', gridColor2: '#052e16', platColor: '#334155', platEdgeColor: '#4ade80', accentColor: '#4ade80' },
  },
  chuck: {
    id: 'chuck', half: { x: 19.5, y: 0.5, z: 2.5 }, blast: { x: 40, minY: -20, maxY: 34 }, ledgeX: 19.5, walkOff: true, spawnX: { p1: -6.5, p2: 6.5 },
    solids: [{ x: 0, y: 0, w: 2.8, h: 1.5, color: '#92400e', edgeColor: '#facc15' }],
    platforms: [{ x: -7.8, y: 2.9, w: 3.8, color: '#78350f', edgeColor: '#facc15' }, { x: 7.8, y: 2.9, w: 3.8, color: '#78350f', edgeColor: '#facc15' }],
    theme: { name: '豬豬木頭堡壘', subtitle: 'Wood Fortress', tag: '飛鏢黃主場・中央木堡平地', desc: '《Angry Birds》寬闊草地平地與正中央可站立的實心木塊堡壘！', bg: '#0c1b29', fog: '#0c1b29', ambientColor: '#fef08a', ambientIntensity: 0.9, dirLightColor: '#ffffff', dirLightIntensity: 1.85, dirLightPos: [10, 22, 12], mainColor: '#15803d', surfaceColor: '#22c55e', edgeColor: '#facc15', gridColor1: '#16a34a', gridColor2: '#052e16', platColor: '#78350f', platEdgeColor: '#facc15', accentColor: '#facc15' },
  },
  suzuka: {
    id: 'suzuka', half: { x: 19.5, y: 0.5, z: 2.5 }, blast: { x: 40, minY: -20, maxY: 34 }, ledgeX: 19.5, walkOff: true, spawnX: { p1: -6.8, p2: 6.8 },
    platforms: [{ x: -6.8, y: 2.6, w: 4.2, color: '#14532d', edgeColor: '#22c55e' }, { x: 6.8, y: 2.6, w: 4.2, color: '#14532d', edgeColor: '#22c55e' }],
    theme: { name: '阪神競馬場彎道', subtitle: 'Hanshin Turf', tag: '無聲鈴鹿主場・極速草地直道', desc: '一望無際的綠色草地大直道，專為異次元大逃げ打造的高速戰場！', bg: '#061a12', fog: '#061a12', ambientColor: '#bbf7d0', ambientIntensity: 0.9, dirLightColor: '#ffffff', dirLightIntensity: 1.85, dirLightPos: [10, 22, 12], mainColor: '#14532d', surfaceColor: '#16a34a', edgeColor: '#22c55e', gridColor1: '#15803d', gridColor2: '#052e16', platColor: '#14532d', platEdgeColor: '#22c55e', accentColor: '#22c55e' },
  },
  firefly: {
    id: 'firefly', half: { x: 18.5, y: 0.5, z: 2.5 }, blast: { x: 42, minY: -20, maxY: 34 }, ledgeX: 18.5, gaps: [{ x0: -7.4, x1: -4.5 }, { x0: 4.5, x1: 7.4 }], spawnX: { p1: -12.2, p2: 12.2 },
    platforms: [
      { x: -12.6, y: 3.2, w: 4.0, color: '#0f172a', edgeColor: '#f97316' },
      { x: 0, y: 4.8, w: 4.2, color: '#134e4a', edgeColor: '#5eead4' },
      { x: 12.6, y: 3.2, w: 4.0, color: '#0f172a', edgeColor: '#f97316' },
    ],
    theme: { name: '匹諾康尼流夢三礁', subtitle: 'Dreamflux Trio', tag: '流螢主場・流夢三礁群島', desc: '《崩壞：星穹鐵道》匹諾康尼流夢三礁浮島！三座獨立夢境天台隔開兩道深谷，螢火與青焰平台點亮高空！', bg: '#070f1c', fog: '#070f1c', ambientColor: '#99f6e4', ambientIntensity: 0.85, dirLightColor: '#ffedd5', dirLightIntensity: 1.82, dirLightPos: [8, 22, 12], mainColor: '#0f172a', surfaceColor: '#1e293b', edgeColor: '#f97316', gridColor1: '#0f766e', gridColor2: '#090d16', platColor: '#134e4a', platEdgeColor: '#5eead4', accentColor: '#f97316' },
  },
  ellen: {
    id: 'ellen', half: { x: 16.5, y: 0.5, z: 2.5 }, blast: { x: 40, minY: -20, maxY: 34 }, ledgeX: 16.5, gaps: [{ x0: -2.0, x1: 2.0 }], spawnX: { p1: -8.5, p2: 8.5 },
    platforms: [{ x: -9.0, y: 3.2, w: 4.4, color: '#1e293b', edgeColor: '#ef4444' }, { x: 9.0, y: 3.2, w: 4.4, color: '#1e293b', edgeColor: '#38bdf8' }],
    theme: { name: '光映廣場・維多利亞雙碼頭', subtitle: 'Lumina Twin Piers', tag: '艾蓮主場・維多利亞雙碼頭', desc: '《絕區零》隔著港灣海溝對望的光映廣場雙碼頭！海灣中央懸浮著維多利亞冰淇淋靜候飛躍爭奪！', bg: '#09111e', fog: '#09111e', ambientColor: '#bae6fd', ambientIntensity: 0.86, dirLightColor: '#f8fafc', dirLightIntensity: 1.82, dirLightPos: [8, 22, 12], mainColor: '#0f172a', surfaceColor: '#1e293b', edgeColor: '#ef4444', gridColor1: '#0284c7', gridColor2: '#090d16', platColor: '#1e293b', platEdgeColor: '#38bdf8', accentColor: '#ef4444' },
  },
  jinhsi: {
    id: 'jinhsi', half: { x: 19.0, y: 0.5, z: 2.5 }, blast: { x: 42, minY: -20, maxY: 34 }, ledgeX: 19.0, gaps: [{ x0: -7.8, x1: -4.8 }, { x0: 4.8, x1: 7.8 }], spawnX: { p1: -11.4, p2: 11.4 },
    solids: [
      { x: -16.0, y: 0, w: 1.8, h: 1.0, color: '#1e293b', edgeColor: '#fde047' },
      { x: 16.0, y: 0, w: 1.8, h: 1.0, color: '#1e293b', edgeColor: '#fde047' },
    ],
    slopes: [
      { x0: -15.1, y0: 1.0, x1: -13.1, y1: 0 },
      { x0: 13.1, y0: 0, x1: 15.1, y1: 1.0 },
    ],
    platforms: [{ x: -11.4, y: 3.1, w: 3.6, color: '#1e293b', edgeColor: '#fde047' }, { x: 0, y: 5.0, w: 4.2, color: '#334155', edgeColor: '#ffffff', move: { ampY: 0.6, speed: 1.4 } }, { x: 11.4, y: 3.1, w: 3.6, color: '#1e293b', edgeColor: '#fde047' }],
    theme: { name: '乘霄山・盤龍三峰', subtitle: 'Mt. Firmament Peaks', tag: '今汐主場・盤龍三峰雲海', desc: '《鳴潮》乘霄山雲霧繚繞的三座孤峰！雙重深壑分隔三峰，歲主浮雲壇於中央孤峰之上昇降吐息！', bg: '#0d1522', fog: '#0d1522', ambientColor: '#fef08a', ambientIntensity: 0.88, dirLightColor: '#ffffff', dirLightIntensity: 1.85, dirLightPos: [10, 22, 12], mainColor: '#1e293b', surfaceColor: '#334155', edgeColor: '#fde047', gridColor1: '#eab308', gridColor2: '#0f172a', platColor: '#334155', platEdgeColor: '#fde047', accentColor: '#fde047' },
  },
  anis: {
    id: 'anis', half: { x: 14.5, y: 0.5, z: 2.5 }, blast: { x: 38, minY: -20, maxY: 34 }, ledgeX: 14.5, spawnX: { p1: -5.8, p2: 5.8 },
    platforms: [{ x: -6.8, y: 2.0, w: 3.8, color: '#27272a', edgeColor: '#fb923c' }, { x: 6.8, y: 2.0, w: 3.8, color: '#27272a', edgeColor: '#fb923c' }, { x: 0, y: 4.2, w: 3.8, color: '#422006', edgeColor: '#facc15' }],
    theme: { name: '方舟指揮官前哨站', subtitle: 'Ark Outpost', tag: '阿妮絲主場・補給沙發台', desc: '《NIKKE》方舟前哨基地休息區，蘇打罐與榴彈齊飛的戰術舞台！', bg: '#171209', fog: '#171209', ambientColor: '#fed7aa', ambientIntensity: 0.85, dirLightColor: '#fef3c7', dirLightIntensity: 1.8, dirLightPos: [6, 22, 12], mainColor: '#27272a', surfaceColor: '#3f3f46', edgeColor: '#fb923c', gridColor1: '#ea580c', gridColor2: '#18181b', platColor: '#27272a', platEdgeColor: '#fb923c', accentColor: '#fb923c' },
  },
  erika: {
    id: 'erika', half: { x: 14.2, y: 0.5, z: 2.5 }, blast: { x: 38, minY: -20, maxY: 34 }, ledgeX: 14.2, spawnX: { p1: -5.8, p2: 5.8 },
    platforms: [{ x: -6.8, y: 2.3, w: 3.8, color: '#1e1b4b', edgeColor: '#facc15' }, { x: 6.8, y: 2.3, w: 3.8, color: '#1e1b4b', edgeColor: '#facc15' }, { x: 0, y: 4.5, w: 4.0, color: '#312e81', edgeColor: '#818cf8' }],
    theme: { name: '亞雷斯達王城大殿', subtitle: 'Alester Royal Hall', tag: '艾莉卡主場・皇家決鬥廳', desc: '《Shadowverse》皇家護衛駐守的莊嚴王城大殿，金黃劍徽高懸！', bg: '#0f1024', fog: '#0f1024', ambientColor: '#c7d2fe', ambientIntensity: 0.85, dirLightColor: '#fef9c3', dirLightIntensity: 1.82, dirLightPos: [8, 22, 12], mainColor: '#1e1b4b', surfaceColor: '#312e81', edgeColor: '#facc15', gridColor1: '#4f46e5', gridColor2: '#0f172a', platColor: '#1e1b4b', platEdgeColor: '#facc15', accentColor: '#818cf8' },
  },
  vaus: {
    id: 'vaus', half: { x: 15.0, y: 0.5, z: 2.5 }, blast: { x: 39, minY: -20, maxY: 34 }, ledgeX: 15.0, spawnX: { p1: -6.2, p2: 6.2 },
    platforms: [{ x: -7.8, y: 3.2, w: 4.0, color: '#ef4444', edgeColor: '#ffffff' }, { x: 0, y: 5.0, w: 4.4, color: '#38bdf8', edgeColor: '#ffffff' }, { x: 7.8, y: 3.2, w: 4.0, color: '#22c55e', edgeColor: '#ffffff' }],
    theme: { name: '打磚塊霓虹矩陣', subtitle: 'Arkanoid Matrix', tag: 'VAUS主場・彩色磚塊層', desc: '經典街機《Arkanoid》霓虹彩色磚塊陣列與能量球反彈場！', bg: '#040814', fog: '#040814', ambientColor: '#7dd3fc', ambientIntensity: 0.84, dirLightColor: '#ffffff', dirLightIntensity: 1.8, dirLightPos: [0, 22, 12], mainColor: '#0f172a', surfaceColor: '#1e293b', edgeColor: '#38bdf8', gridColor1: '#0284c7', gridColor2: '#020617', platColor: '#1e293b', platEdgeColor: '#ffffff', accentColor: '#38bdf8' },
  },
  josuke: {
    id: 'josuke', half: { x: 18.0, y: 0.5, z: 2.5 }, blast: { x: 40, minY: -20, maxY: 34 }, ledgeX: 18.0, walkOff: true, spawnX: { p1: -6.5, p2: 6.5 },
    solids: [{ x: 0, y: 0, w: 2.2, h: 1.5, color: '#475569', edgeColor: '#c084fc' }],
    platforms: [{ x: -6.8, y: 2.8, w: 4.0, color: '#1e1b4b', edgeColor: '#c084fc' }, { x: 6.8, y: 2.8, w: 4.0, color: '#1e1b4b', edgeColor: '#facc15' }],
    theme: { name: '杜王町・莫里歐廣場', subtitle: 'Morioh Cho', tag: '仗助主場・安傑羅岩平地', desc: '《JoJo 第四部》杜王町標誌性的黃色天空與龜友百貨廣場，中央佇立著不祥的安傑羅岩！', bg: '#1e1b10', fog: '#1e1b10', ambientColor: '#fde68a', ambientIntensity: 0.9, dirLightColor: '#fef08a', dirLightIntensity: 1.85, dirLightPos: [10, 22, 12], mainColor: '#312e81', surfaceColor: '#334155', edgeColor: '#c084fc', gridColor1: '#9333ea', gridColor2: '#1e1b4b', platColor: '#1e1b4b', platEdgeColor: '#c084fc', accentColor: '#c084fc' },
  },
  duo: {
    id: 'duo', half: { x: 14.2, y: 0.5, z: 2.5 }, blast: { x: 38, minY: -20, maxY: 34 }, ledgeX: 14.2, spawnX: { p1: -5.8, p2: 5.8 },
    platforms: [{ x: -6.8, y: 2.3, w: 3.8, color: '#15803d', edgeColor: '#58cc02' }, { x: 0, y: 4.4, w: 4.0, color: '#166534', edgeColor: '#facc15' }, { x: 6.8, y: 2.3, w: 3.8, color: '#15803d', edgeColor: '#58cc02' }],
    theme: { name: '多鄰國連勝學院', subtitle: 'Streak Academy', tag: 'Duo主場・每日連勝庭園', desc: '充滿翡翠綠草與金色連勝火焰獎盃的多鄰國學習廣場——今天忘記打卡了嗎？', bg: '#051c0c', fog: '#051c0c', ambientColor: '#bbf7d0', ambientIntensity: 0.88, dirLightColor: '#ffffff', dirLightIntensity: 1.84, dirLightPos: [8, 22, 12], mainColor: '#14532d', surfaceColor: '#16a34a', edgeColor: '#58cc02', gridColor1: '#22c55e', gridColor2: '#052e16', platColor: '#15803d', platEdgeColor: '#58cc02', accentColor: '#58cc02' },
  },
  chatgpt: {
    id: 'chatgpt', half: { x: 15.0, y: 0.5, z: 2.5 }, blast: { x: 39, minY: -20, maxY: 34 }, ledgeX: 15.0, spawnX: { p1: -6.0, p2: 6.0 },
    platforms: [{ x: -7.2, y: 2.6, w: 3.8, color: '#18181b', edgeColor: '#10a37f' }, { x: 0, y: 4.8, w: 4.2, color: '#09090b', edgeColor: '#ffffff' }, { x: 7.2, y: 2.6, w: 3.8, color: '#18181b', edgeColor: '#10a37f' }],
    theme: { name: 'AI 雲端資料中心', subtitle: 'Neural Data Core', tag: 'AI群雄主場・全白算力核心', desc: '純白全息玻璃與霓虹神經元交織的雲端機房，無數 Token 光束高速傳輸！', bg: '#070a0f', fog: '#070a0f', ambientColor: '#e2e8f0', ambientIntensity: 0.9, dirLightColor: '#ffffff', dirLightIntensity: 1.88, dirLightPos: [0, 22, 12], mainColor: '#18181b', surfaceColor: '#27272a', edgeColor: '#ffffff', gridColor1: '#10a37f', gridColor2: '#09090b', platColor: '#18181b', platEdgeColor: '#ffffff', accentColor: '#10a37f' },
  },
  miku: {
    id: 'miku', half: { x: 15.5, y: 0.5, z: 2.5 }, blast: { x: 39, minY: -20, maxY: 34 }, ledgeX: 15.5, spawnX: { p1: -6.2, p2: 6.2 },
    platforms: [{ x: -7.6, y: 2.6, w: 3.8, color: '#0f172a', edgeColor: '#39c5bb', move: { ampY: 0.85, speed: 1.1 } }, { x: 0, y: 4.8, w: 4.6, color: '#134e4a', edgeColor: '#fde047' }, { x: 7.6, y: 2.6, w: 3.8, color: '#0f172a', edgeColor: '#ec4899', move: { ampY: 0.85, speed: 1.1, phase: Math.PI } }],
    theme: { name: '未來全息演唱會舞台', subtitle: '39 Hologram Live', tag: '初音／Teto主場・蒼綠霓虹音台', desc: '蒼綠螢光棒海洋與巨大全息音響高塔環繞的虛擬偶像萬人演唱會！', bg: '#041216', fog: '#041216', ambientColor: '#99f6e4', ambientIntensity: 0.88, dirLightColor: '#ecfeff', dirLightIntensity: 1.85, dirLightPos: [6, 22, 12], mainColor: '#0f172a', surfaceColor: '#134e4a', edgeColor: '#39c5bb', gridColor1: '#14b8a6', gridColor2: '#042f2e', platColor: '#0f172a', platEdgeColor: '#39c5bb', accentColor: '#39c5bb' },
  },
  chess: {
    id: 'chess', half: { x: 15.2, y: 0.5, z: 2.5 }, blast: { x: 39, minY: -20, maxY: 34 }, ledgeX: 15.2, spawnX: { p1: -6.0, p2: 6.0 },
    solids: [{ x: -10.5, y: 0, w: 2.0, h: 1.5, color: '#e2e8f0', edgeColor: '#facc15' }, { x: 10.5, y: 0, w: 2.0, h: 1.5, color: '#1e293b', edgeColor: '#facc15' }],
    platforms: [{ x: -5.4, y: 2.5, w: 3.6, color: '#f8fafc', edgeColor: '#ca8a04' }, { x: 5.4, y: 2.5, w: 3.6, color: '#18181b', edgeColor: '#ca8a04' }, { x: 0, y: 4.8, w: 4.0, color: '#334155', edgeColor: '#fde047' }],
    theme: { name: '黑白象牙巨型棋盤', subtitle: 'Grandmaster Board', tag: '棋類主場・堡壘雙車方格場', desc: '由象牙白與黑曜石鋪成的皇家對弈棋盤，兩側矗立著實心城堡戰車石柱！', bg: '#100e16', fog: '#100e16', ambientColor: '#fef3c7', ambientIntensity: 0.86, dirLightColor: '#ffffff', dirLightIntensity: 1.82, dirLightPos: [8, 22, 12], mainColor: '#1e1b2e', surfaceColor: '#27272a', edgeColor: '#facc15', gridColor1: '#f8fafc', gridColor2: '#18181b', platColor: '#334155', platEdgeColor: '#facc15', accentColor: '#facc15' },
  },
  chisato: {
    id: 'chisato', half: { x: 14.5, y: 0.5, z: 2.5 }, blast: { x: 38, minY: -20, maxY: 34 }, ledgeX: 14.5, spawnX: { p1: -5.8, p2: 5.8 },
    platforms: [{ x: -6.8, y: 2.3, w: 3.8, color: '#7f1d1d', edgeColor: '#fda4af' }, { x: 6.8, y: 2.3, w: 3.8, color: '#1e3a8a', edgeColor: '#93c5fd' }, { x: 0, y: 4.5, w: 4.0, color: '#451a03', edgeColor: '#fde047' }],
    theme: { name: '喫茶リコリコ屋頂', subtitle: 'Cafe LycoReco', tag: '千束／瀧奈主場・紅藍招牌天台', desc: '《Lycoris Recoil》充滿咖啡香氣的日落喫茶店屋頂，晴空塔遠眺東京夜景！', bg: '#1a0b12', fog: '#1a0b12', ambientColor: '#fecdd3', ambientIntensity: 0.86, dirLightColor: '#fff1f2', dirLightIntensity: 1.82, dirLightPos: [8, 22, 12], mainColor: '#451a03', surfaceColor: '#78350f', edgeColor: '#ef4444', gridColor1: '#dc2626', gridColor2: '#1e1b4b', platColor: '#7f1d1d', platEdgeColor: '#fda4af', accentColor: '#f43f5e' },
  },
  bocchi: {
    id: 'bocchi', half: { x: 14.0, y: 0.5, z: 2.5 }, blast: { x: 38, minY: -20, maxY: 34 }, ledgeX: 14.0, spawnX: { p1: -5.6, p2: 5.6 },
    platforms: [{ x: -6.6, y: 2.1, w: 3.6, color: '#27272a', edgeColor: '#f472b6' }, { x: 6.6, y: 2.1, w: 3.6, color: '#27272a', edgeColor: '#facc15' }, { x: 0, y: 4.3, w: 3.8, color: '#18181b', edgeColor: '#38bdf8' }],
    theme: { name: '下北澤 STARRY', subtitle: 'Shimokitazawa Livehouse', tag: '團結Band主場・地下搖滾音箱台', desc: '下北澤地下 Livehouse《STARRY》的狹小熱血舞台，巨大音箱牆與舞台霓虹閃耀！', bg: '#120816', fog: '#120816', ambientColor: '#f9a8d4', ambientIntensity: 0.84, dirLightColor: '#fef9c3', dirLightIntensity: 1.82, dirLightPos: [6, 22, 12], mainColor: '#18181b', surfaceColor: '#27272a', edgeColor: '#ec4899', gridColor1: '#db2777', gridColor2: '#09090b', platColor: '#27272a', platEdgeColor: '#f472b6', accentColor: '#ec4899' },
  },
  miyo: {
    id: 'miyo', half: { x: 14.8, y: 0.5, z: 2.5 }, blast: { x: 38, minY: -20, maxY: 34 }, ledgeX: 14.8, spawnX: { p1: -5.8, p2: 5.8 },
    platforms: [{ x: -6.8, y: 2.3, w: 3.8, color: '#3b0764', edgeColor: '#f9a8d4' }, { x: 6.8, y: 2.3, w: 3.8, color: '#3b0764', edgeColor: '#a78bfa' }, { x: 0, y: 4.6, w: 4.2, color: '#4c1d95', edgeColor: '#fde047' }],
    theme: { name: '久堂家櫻花庭園', subtitle: 'Kudou Sakura Manor', tag: '美世／清霞主場・古風櫻月廊橋', desc: '《我的幸福婚約》薄櫻繽紛飄落的久堂宅邸長廊與紫藤花燈籠，微光如夢！', bg: '#130b1f', fog: '#130b1f', ambientColor: '#fbcfe8', ambientIntensity: 0.86, dirLightColor: '#fdf2f8', dirLightIntensity: 1.8, dirLightPos: [8, 22, 12], mainColor: '#2e1065', surfaceColor: '#4c1d95', edgeColor: '#f472b6', gridColor1: '#c084fc', gridColor2: '#1e1b4b', platColor: '#3b0764', platEdgeColor: '#f9a8d4', accentColor: '#f472b6' },
  },
  maomao: {
    id: 'maomao', half: { x: 14.8, y: 0.5, z: 2.5 }, blast: { x: 38, minY: -20, maxY: 34 }, ledgeX: 14.8, spawnX: { p1: -5.8, p2: 5.8 },
    platforms: [{ x: -7.0, y: 2.2, w: 3.8, color: '#064e3b', edgeColor: '#4ade80' }, { x: 6.8, y: 2.2, w: 3.8, color: '#064e3b', edgeColor: '#c084fc' }, { x: 0, y: 4.5, w: 4.2, color: '#022c22', edgeColor: '#fde047' }],
    theme: { name: '後宮翡翠宮藥園', subtitle: 'Jade Pavilion', tag: '貓貓／壬氏主場・朱欄琉璃藥圃', desc: '《藥屋少女的呢喃》翠綠屋瓦與藥草香飄浮的翡翠宮涼亭，暗藏致命試毒機關！', bg: '#041410', fog: '#041410', ambientColor: '#a7f3d0', ambientIntensity: 0.86, dirLightColor: '#fefce8', dirLightIntensity: 1.82, dirLightPos: [8, 22, 12], mainColor: '#064e3b', surfaceColor: '#065f46', edgeColor: '#34d399', gridColor1: '#10b981', gridColor2: '#022c22', platColor: '#064e3b', platEdgeColor: '#4ade80', accentColor: '#10b981' },
  },
  rayman: {
    id: 'rayman', half: { x: 17.5, y: 0.5, z: 2.5 }, blast: { x: 40, minY: -20, maxY: 34 }, ledgeX: 17.5, gaps: [{ x0: -2.2, x1: 2.2 }], spawnX: { p1: -9.5, p2: 9.5 },
    platforms: [{ x: -9.2, y: 3.0, w: 4.2, color: '#15803d', edgeColor: '#fde047' }, { x: 0, y: 4.8, w: 3.8, color: '#a855f7', edgeColor: '#fde047', move: { ampY: 1.0, speed: 1.2 } }, { x: 9.2, y: 3.0, w: 4.2, color: '#15803d', edgeColor: '#38bdf8' }],
    theme: { name: '夢境林地浮島', subtitle: 'Glade of Dreams', tag: '雷曼主場・奇幻浮石雙島', desc: '《Rayman》奇幻夢境樹海的雙座草地浮島，中央升降紫晶島上閃耀著 Lum 精靈光球！', bg: '#071426', fog: '#071426', ambientColor: '#fde68a', ambientIntensity: 0.88, dirLightColor: '#ffffff', dirLightIntensity: 1.85, dirLightPos: [8, 22, 12], mainColor: '#78350f', surfaceColor: '#16a34a', edgeColor: '#fde047', gridColor1: '#22c55e', gridColor2: '#14532d', platColor: '#15803d', platEdgeColor: '#fde047', accentColor: '#facc15' },
  },
  minion: {
    id: 'minion', half: { x: 15.2, y: 0.5, z: 2.5 }, blast: { x: 39, minY: -20, maxY: 34 }, ledgeX: 15.2, spawnX: { p1: -6.0, p2: 6.0 },
    platforms: [{ x: -6.5, y: 2.5, w: 3.8, color: '#334155', edgeColor: '#facc15', move: { ampX: 1.8, speed: 1.0 } }, { x: 6.5, y: 2.5, w: 3.8, color: '#334155', edgeColor: '#facc15', move: { ampX: 1.8, speed: 1.0, phase: Math.PI } }, { x: 0, y: 4.9, w: 4.2, color: '#1e3a8a', edgeColor: '#38bdf8' }],
    theme: { name: '格魯的地下實驗室', subtitle: 'Gru Underground Lab', tag: '小小兵主場・香蕉輸送帶機械台', desc: '無數小小兵忙著試射冰凍槍與搶奪香蕉的反派地下工廠，金屬輸送帶不斷移動！', bg: '#0f1218', fog: '#0f1218', ambientColor: '#fef08a', ambientIntensity: 0.86, dirLightColor: '#f8fafc', dirLightIntensity: 1.84, dirLightPos: [6, 22, 12], mainColor: '#1e293b', surfaceColor: '#334155', edgeColor: '#facc15', gridColor1: '#eab308', gridColor2: '#0f172a', platColor: '#334155', platEdgeColor: '#facc15', accentColor: '#facc15' },
  },
  tomori: {
    id: 'tomori', half: { x: 14.5, y: 0.5, z: 2.5 }, blast: { x: 38, minY: -20, maxY: 34 }, ledgeX: 14.5, spawnX: { p1: -5.8, p2: 5.8 },
    platforms: [{ x: -6.8, y: 2.2, w: 3.8, color: '#1e293b', edgeColor: '#38bdf8' }, { x: 6.8, y: 2.2, w: 3.8, color: '#1e293b', edgeColor: '#fb7185' }, { x: 0, y: 4.5, w: 4.0, color: '#0f172a', edgeColor: '#ffffff' }],
    theme: { name: 'LIVE HOUSE RiNG', subtitle: 'MyGO!!!!! Stage', tag: 'MyGO主場・雨晴交錯音樂廳', desc: "《It's MyGO!!!!!》五人迷失與吶喊的交匯舞台「RiNG」，冰藍聚光與創可貼詩箋共鳴！", bg: '#070f1d', fog: '#070f1d', ambientColor: '#bae6fd', ambientIntensity: 0.86, dirLightColor: '#ffffff', dirLightIntensity: 1.85, dirLightPos: [6, 22, 12], mainColor: '#0f172a', surfaceColor: '#1e293b', edgeColor: '#38bdf8', gridColor1: '#0ea5e9', gridColor2: '#020617', platColor: '#1e293b', platEdgeColor: '#38bdf8', accentColor: '#38bdf8' },
  },
  sakiko: {
    id: 'sakiko', half: { x: 15.0, y: 0.5, z: 2.5 }, blast: { x: 39, minY: -20, maxY: 34 }, ledgeX: 15.0, spawnX: { p1: -6.0, p2: 6.0 },
    platforms: [{ x: -7.0, y: 2.4, w: 3.8, color: '#3b0764', edgeColor: '#c084fc' }, { x: 7.0, y: 2.4, w: 3.8, color: '#3b0764', edgeColor: '#ef4444' }, { x: 0, y: 4.7, w: 4.2, color: '#1e1b4b', edgeColor: '#facc15' }],
    theme: { name: '假面歌劇院', subtitle: 'Masquerade Opera', tag: 'Ave Mujica主場・哥德齒輪殿堂', desc: '《Ave Mujica》巨大玫瑰齒輪與深紅幕簾垂掛的華麗假面歌劇院舞台！', bg: '#0b0414', fog: '#0b0414', ambientColor: '#e9d5ff', ambientIntensity: 0.82, dirLightColor: '#fef2f2', dirLightIntensity: 1.82, dirLightPos: [8, 22, 12], mainColor: '#1e1b4b', surfaceColor: '#312e81', edgeColor: '#a855f7', gridColor1: '#7e22ce', gridColor2: '#09040f', platColor: '#3b0764', platEdgeColor: '#c084fc', accentColor: '#a855f7' },
  },
  wheelchair: {
    id: 'wheelchair', half: { x: 18.5, y: 0.5, z: 2.5 }, blast: { x: 40, minY: -20, maxY: 34 }, ledgeX: 18.5, walkOff: true, spawnX: { p1: -8.0, p2: 8.0 },
    solids: [{ x: -4.2, y: 0, w: 2.2, h: 1.5, color: '#dc2626', edgeColor: '#fde047' }, { x: 4.2, y: 0, w: 2.2, h: 1.5, color: '#dc2626', edgeColor: '#fde047' }],
    slopes: [{ x0: -9.5, y0: 0, x1: -5.3, y1: 1.5 }, { x0: 5.3, y0: 1.5, x1: 9.5, y1: 0 }],
    platforms: [{ x: 0, y: 4.2, w: 4.8, color: '#18181b', edgeColor: '#ef4444' }],
    theme: { name: '極限障礙賽道', subtitle: 'Happy Obstacles', tag: 'Happy Wheels主場・雙斜坡死鬥跑道', desc: '《Happy Wheels》經典地獄飛車斜坡跑道！高速衝上雙跳台小心中央砸落的巨型鐵球！', bg: '#160909', fog: '#160909', ambientColor: '#fecaca', ambientIntensity: 0.88, dirLightColor: '#ffffff', dirLightIntensity: 1.86, dirLightPos: [10, 22, 12], mainColor: '#3f3f46', surfaceColor: '#27272a', edgeColor: '#ef4444', gridColor1: '#dc2626', gridColor2: '#18181b', platColor: '#18181b', platEdgeColor: '#ef4444', accentColor: '#ef4444' },
  },
}

export const STAGE_GIMMICKS: Partial<Record<StageId, StageGimmickDef>> = {
  marisa: { kind: 'wind', name: '魔法森林星塵上升氣流', color: '#facc15', pos: [0, 0.5], radius: 5.2, power: 16, mode: 'up' },
  tetro: { kind: 'hazard', name: '天降 T-Spin 能量方塊轟炸', color: '#00f0f0', pos: [0, 0.9], radius: 1.9, power: 11, interval: 4.0, mode: 'bomb' },
  pacman: { kind: 'hazard', name: '巡邏紅幽靈 Blinky', color: '#ef4444', pos: [0, 1.0], pos2: [7.8, 0.3], radius: 0.9, power: 10, interval: 5.8, mode: 'patrol' },
  mario: { kind: 'bumper', name: '中央問號彈簧磚', color: '#facc15', pos: [0, 0.45], radius: 1.05, power: 17.5, mode: 'up' },
  invader: { kind: 'hazard', name: 'UFO 母艦空襲死光', color: '#4ade80', pos: [0, 0.9], radius: 1.85, power: 11, interval: 4.2, mode: 'bomb' },
  bomber: { kind: 'hazard', name: '十字定時連鎖炸彈', color: '#fb923c', pos: [0, 0.8], radius: 2.2, power: 13, interval: 3.6, mode: 'bomb' },
  frogger: { kind: 'wind', name: '湍流大河雙向激流', color: '#38bdf8', pos: [0, 0.5], radius: 14.0, power: 12, interval: 5.5 },
  kong: { kind: 'hazard', name: '25m 滾動木桶巡邏', color: '#d97706', pos: [0, 0.9], pos2: [8.4, 0], radius: 0.9, power: 10, interval: 5.0, mode: 'patrol' },
  pong: { kind: 'bumper', name: '雅達利高彈力像素球核心', color: '#ffffff', pos: [0, 0.45], radius: 1.05, power: 18, mode: 'radial' },
  yugi: { kind: 'hazard', name: '神聖彗星・闇影陷阱發動', color: '#c084fc', pos: [0, 0.9], radius: 2.0, power: 12, interval: 4.5, mode: 'bomb' },
  kaiba: { kind: 'wind', name: '青眼白龍毀滅爆裂疾風', color: '#38bdf8', pos: [0, 0.5], radius: 7.5, power: 16.5, mode: 'up' },
  omnom: { kind: 'bumper', name: '超彈力泡泡糖果墊', color: '#f43f5e', pos: [0, 0.4], radius: 1.0, power: 16.5, mode: 'up' },
  tom: { kind: 'bumper', name: '客廳沙發超級彈簧墊', color: '#fbbf24', pos: [0, 0.45], radius: 1.0, power: 16, mode: 'up' },
  crossy: { kind: 'wind', name: '高速公路飛車氣浪橫風', color: '#facc15', pos: [0, 0.5], radius: 13.0, power: 14, interval: 4.2 },
  red: { kind: 'bumper', name: '怒鳥巨型彈弓彈射台', color: '#ef4444', pos: [0, 0.45], radius: 1.05, power: 18, mode: 'up' },
  steve: { kind: 'bumper', name: '史萊姆活塞彈跳方塊', color: '#4ade80', pos: [0, 0.45], radius: 1.0, power: 17, mode: 'up' },
  arisa: { kind: 'wind', name: '世界樹精靈上升旋風', color: '#34d399', pos: [0, 0.5], radius: 11.0, power: 15.5, mode: 'up' },
  chihiro: { kind: 'hazard', name: '淵天・涅黑金魚巡弋斬', color: '#ef4444', pos: [0, 1.2], pos2: [7.2, 0.4], radius: 0.95, power: 11, interval: 4.8, mode: 'patrol' },
  ichi: { kind: 'hazard', name: '反世界烏洛洛魔力爆破', color: '#38bdf8', pos: [0, 1.0], radius: 1.9, power: 11, interval: 4.4, mode: 'bomb' },
  nona: { kind: 'wind', name: '縫紉魔絲上升氣流網', color: '#e879f9', pos: [0, 0.5], radius: 8.5, power: 15.5, mode: 'up' },
  gojo: { kind: 'hazard', name: '術式順轉「蒼」黑洞引力球', color: '#818cf8', pos: [0, 3.2], radius: 9.0, power: 17, interval: 5.0, mode: 'pull' },
  yodaka: { kind: 'hazard', name: '忍事暗夜苦無機關巡弋', color: '#38bdf8', pos: [0, 2.7], pos2: [6.5, 0.6], radius: 0.9, power: 10, interval: 4.8, mode: 'patrol' },
  saki: { kind: 'bumper', name: '初星 LIVE 重低音氣柱', color: '#fb7185', pos: [0, 0.45], radius: 1.05, power: 17.5, mode: 'up' },
  spe: { kind: 'bumper', name: '日本ダービー終點衝刺跳欄', color: '#c084fc', pos: [0, 0.45], radius: 1.05, power: 16.5, mode: 'radial' },
  stelle: { kind: 'wind', name: '星穹列車躍遷軌道強風', color: '#facc15', pos: [0, 0.5], radius: 15.0, power: 14.5, interval: 4.8 },
  lumine: { kind: 'wind', name: '風起地七天神像風場', color: '#5eead4', pos: [0, 0.5], radius: 11.5, power: 16.5, mode: 'up' },
  miyabi: { kind: 'hazard', name: '零號空洞以太黑洞裂隙', color: '#22d3ee', pos: [0, 2.8], radius: 8.5, power: 16, interval: 4.8, mode: 'pull' },
  rapi: { kind: 'hazard', name: '地面奪回戰線精準砲擊', color: '#ef4444', pos: [0, 0.8], radius: 2.1, power: 12, interval: 3.8, mode: 'bomb' },
  hutao: { kind: 'hazard', name: '往生堂巡邏鬼火 Boo Tao', color: '#f97316', pos: [0, 1.5], pos2: [7.2, 0.8], radius: 0.9, power: 10.5, interval: 5.0, mode: 'patrol' },
  seija: { kind: 'hazard', name: '輝針城天邪鬼逆轉引力核', color: '#e11d48', pos: [0, 3.0], radius: 8.5, power: 16, interval: 4.8, mode: 'pull' },
  luigi: { kind: 'bumper', name: '鬼屋驚嚇彈簧吊燈墊', color: '#22c55e', pos: [0, 0.45], radius: 1.0, power: 16.5, mode: 'up' },
  diddy: { kind: 'bumper', name: 'DK 木桶火箭彈射器', color: '#facc15', pos: [0, 0.45], radius: 1.05, power: 17.5, mode: 'up' },
  creeper: { kind: 'hazard', name: '高壓苦力怕 TNT 連環爆', color: '#4ade80', pos: [0, 0.8], radius: 2.1, power: 12.5, interval: 4.2, mode: 'bomb' },
  chuck: { kind: 'wind', name: '飛鏢黃超音速順風帶', color: '#facc15', pos: [0, 2.2], radius: 14.0, power: 15, interval: 4.5 },
  suzuka: { kind: 'wind', name: '異次元大逃げ草地順風', color: '#22c55e', pos: [0, 0.5], radius: 15.0, power: 15, interval: 4.5 },
  firefly: { kind: 'hazard', name: '薩姆完全燃燒焦土隕擊', color: '#f97316', pos: [0, 0.9], radius: 2.0, power: 11.5, interval: 4.5, mode: 'bomb' },
  vaus: { kind: 'bumper', name: 'Arkanoid 高速反彈能量艙', color: '#38bdf8', pos: [0, 0.45], radius: 1.05, power: 17.5, mode: 'radial' },
  miku: { kind: 'bumper', name: '39 全息重低音音箱彈墊', color: '#39c5bb', pos: [0, 0.45], radius: 1.05, power: 17.5, mode: 'up' },
  chess: { kind: 'bumper', name: '王車易位黃金跳躍陣', color: '#facc15', pos: [0, 0.45], radius: 1.0, power: 16.5, mode: 'radial' },
  bocchi: { kind: 'wind', name: '下北澤吉他爆音上升音浪', color: '#ec4899', pos: [0, 0.5], radius: 11.5, power: 15.5, mode: 'up' },
  maomao: { kind: 'hazard', name: '翡翠宮試毒迷霧香爐', color: '#a855f7', pos: [0, 1.1], pos2: [7.0, 0.3], radius: 0.9, power: 10.5, interval: 5.0, mode: 'patrol' },
  minion: { kind: 'bumper', name: '格魯實驗室香蕉彈跳墊', color: '#facc15', pos: [0, 0.45], radius: 1.05, power: 17.5, mode: 'up' },
  sakiko: { kind: 'hazard', name: 'Ave Mujica 哥德吊燈崩落', color: '#a855f7', pos: [0, 0.9], radius: 2.0, power: 12, interval: 4.5, mode: 'bomb' },
  wheelchair: { kind: 'hazard', name: 'Happy Wheels 尖刺大鐵球轟炸', color: '#ef4444', pos: [0, 1.0], radius: 2.1, power: 13, interval: 3.8, mode: 'bomb' },
}

const NEW_SERIES_STAGE: Partial<Record<StageId, StageId>> = {
  angelo: 'josuke',
  claude: 'chatgpt', gemini: 'chatgpt', grok: 'chatgpt',
  teto: 'miku',
  xiangqi: 'chess', mahjong: 'chess',
  takina: 'chisato',
  nijika: 'bocchi', ryo: 'bocchi', kita: 'bocchi', kikuri: 'bocchi',
  kiyoka: 'miyo',
  jinshi: 'maomao',
  anon: 'tomori', rana: 'tomori', soyo: 'tomori', taki: 'tomori',
  uika: 'sakiko', mutsumi: 'sakiko', umiri: 'sakiko', nyamu: 'sakiko',
  segway: 'wheelchair', dad: 'wheelchair', shopper: 'wheelchair',
}

export const STAGE_IDS = Object.keys(STAGES) as StageId[]

export type StageForm = 'normal' | 'battlefield' | 'omega'

/** 依場地型態（一般 / 戰場化 / 終點化）解析實際層板配置，保留原有美術主題與背景 */
/** 出界線至少要在場地邊緣外 15 格，避免寬場地或三島外緣還站在地上就被判出界 */
function withSafeBlast(st: StageDef): StageDef {
  const need = st.half.x + 15
  return st.blast.x >= need ? st : { ...st, blast: { ...st.blast, x: need } }
}
const resolvedStageCache = new Map<string, StageDef>()
export function resolveStage(id: StageId, form: StageForm = 'normal'): StageDef {
  const key = `${id}:${form}`
  let hit = resolvedStageCache.get(key)
  if (!hit) {
    hit = withSafeBlast(resolveStageRaw(id, form))
    resolvedStageCache.set(key, hit)
  }
  return hit
}
/** 層板高度拉開：整體垂直拉高 1.3 倍（原本最低只離地 2.0，起跳／出生時頭會頂到層板），上下起伏的層板振幅一起放大 */
const PLAT_STRETCH = 1.3
const stretchY = <T extends { y: number; move?: { ampY?: number } }>(p: T): T =>
  ({ ...p, y: p.y * PLAT_STRETCH, ...(p.move?.ampY ? { move: { ...p.move, ampY: p.move.ampY * PLAT_STRETCH } } : {}) })
function resolveStageRaw(id: StageId, form: StageForm = 'normal'): StageDef {
  const mappedId = STAGES[id]
    ? id
    : (NEW_SERIES_STAGE[id] ?? (PARTNER_STAGE_OF[id as PartnerId] as StageId | undefined) ?? id)
  const base = STAGES[mappedId] ?? STAGES.reimu!
  if (form === 'normal') {
    // 沒有實心地形／峽谷缺口／平地延伸型的單島場地，套用經典大亂鬥層板配置並依場地寬度等比拉寬
    const hasCustomGeom = !!(base.solids || base.slopes || base.gaps || base.walkOff)
    const lay = !hasCustomGeom ? layoutOf(mappedId) : undefined
    const wx = lay ? Math.max(1, base.half.x / 10.2) : 1
    const scalePlatX = (p: Omit<PlatformDef, 'color' | 'edgeColor'>): Omit<PlatformDef, 'color' | 'edgeColor'> => ({
      ...p,
      x: Number((p.x * wx).toFixed(2)),
      w: Number((p.w * (1 + (wx - 1) * 0.45)).toFixed(2)),
      ...(p.move?.ampX ? { move: { ...p.move, ampX: Number((p.move.ampX * wx).toFixed(2)) } } : {}),
    })
    const platforms = lay
      ? LAYOUTS[lay].map(stretchY).map(scalePlatX).map((p, i) => ({ ...p, color: base.platforms[i % Math.max(1, base.platforms.length)]?.color ?? base.theme.platColor, edgeColor: base.platforms[i % Math.max(1, base.platforms.length)]?.edgeColor ?? base.theme.platEdgeColor }))
      : base.platforms
    let gm = base.gimmick ?? STAGE_GIMMICKS[mappedId]
    // 寬場地水平座標與巡邏半徑同步拉寬，並安全限制在主地面邊緣內側
    if (gm && lay) {
      const clampX = (x: number) => Math.max(-(base.half.x - 1.2), Math.min(base.half.x - 1.2, Number((x * wx).toFixed(2))))
      gm = {
        ...gm,
        pos: [clampX(gm.pos[0]), gm.pos[1]],
        ...(gm.pos2 ? { pos2: [clampX(gm.pos2[0]), gm.pos2[1]] as [number, number] } : {}),
        ...(gm.kind === 'wind' ? { radius: Number((gm.radius * wx).toFixed(2)) } : {}),
      }
    }
    // 層板被拉高後，放在層板上方的道具／機關（高度 > 1.8）要跟著升高，否則會卡在層板裡
    if (gm && lay && gm.pos[1] > 1.8) gm = { ...gm, pos: [gm.pos[0], gm.pos[1] * PLAT_STRETCH, ...gm.pos.slice(2)] as typeof gm.pos }
    // 道具／彈跳墊貼在層板板面上：高度太低會半截卡進板子裡，一律墊高到「板面上方剛好浮起」
    if (gm && (gm.kind === 'pickup' || gm.kind === 'bumper')) {
      const ext = gm.kind === 'pickup' ? gm.radius * 0.65 : 0.16
      let sup: PlatformDef | null = null
      for (const p of platforms) if (Math.abs(gm.pos[0] - p.x) <= p.w / 2 + 0.3 && p.y >= gm.pos[1] - 1.7 && p.y <= gm.pos[1] + 0.3 && (!sup || p.y > sup.y)) sup = p
      if (sup && gm.pos[1] - sup.y < ext + 0.15) gm = { ...gm, pos: [gm.pos[0], sup.y + ext + 0.25] }
    }
    const terr = lay ? fitTerrain(mappedId, base.half.x, platforms, gm ? { x: gm.pos[0], y: gm.pos[1] } : undefined) : undefined
    const solids = terr ? terr.solids : base.solids
    const slopes = terr ? terr.slopes : base.slopes
    return { ...base, platforms, solids, slopes, gimmick: gm }
  }
  const stdHalf = { x: 11.0, y: 0.5, z: 2.5 }
  const stdLedge = 11.0
  const stdSpawn = { p1: -4.8, p2: 4.8 }
  if (form === 'omega') return { ...base, half: stdHalf, ledgeX: stdLedge, spawnX: stdSpawn, walkOff: false, gaps: undefined, solids: undefined, slopes: undefined, platforms: [], gimmick: undefined }
  return {
    ...base,
    half: stdHalf,
    ledgeX: stdLedge,
    spawnX: stdSpawn,
    walkOff: false,
    gaps: undefined,
    solids: undefined,
    slopes: undefined,
    gimmick: undefined,
    platforms: [
      { x: -5.2, y: 2.3 * PLAT_STRETCH, w: 3.8, color: base.theme.platColor, edgeColor: base.theme.platEdgeColor },
      { x: 5.2, y: 2.3 * PLAT_STRETCH, w: 3.8, color: base.theme.platColor, edgeColor: base.theme.platEdgeColor },
      { x: 0, y: 4.6 * PLAT_STRETCH, w: 3.8, color: base.theme.platColor, edgeColor: base.theme.platEdgeColor },
    ],
  }
}
