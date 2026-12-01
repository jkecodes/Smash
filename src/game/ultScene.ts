/**
 * 大招場景：施放大招時，背景變成該角色專屬的舞台（天空色、漂浮粒子、巨大光環）。
 * 沒有任何外部依賴，store 在大招特寫觸發時呼叫 startUltScene（連線的客戶端也會收到特寫，所以同樣看得到）。
 */
export type Motion = 'rise' | 'fall' | 'orbit' | 'flash' | 'drift' | 'fly'
export interface UltTheme {
  sky: string
  count: number
  shape: 'sphere' | 'box' | 'card' | 'streak' | 'leaf'
  motion: Motion
  palette?: string[] // 省略 = 使用角色主色
  size: number
  speed: number
  rings?: boolean
  /** 背景構圖：rays 放射光線（預設）／beams 舞台光柱／tunnel 向鏡頭衝來的光環隧道／slashes 交錯斬線 */
  layout?: 'rays' | 'beams' | 'tunnel' | 'slashes'
}

export const THEMES: Record<string, UltTheme> = {
  void: { sky: '#04000f', count: 150, shape: 'sphere', motion: 'orbit', palette: ['#ffffff', '#c4b5fd', '#a78bfa'], size: 0.16, speed: 0.35, rings: true },
  storm: { sky: '#031026', count: 26, shape: 'streak', motion: 'flash', palette: ['#e0f2fe', '#7dd3fc', '#facc15'], size: 0.18, speed: 1, rings: true, layout: 'slashes' },
  inferno: { sky: '#2a0600', count: 130, shape: 'sphere', motion: 'rise', palette: ['#fb923c', '#f97316', '#fde047', '#ef4444'], size: 0.2, speed: 5 },
  galaxy: { sky: '#080428', count: 150, shape: 'sphere', motion: 'orbit', palette: ['#ffffff', '#fde68a', '#93c5fd', '#f0abfc'], size: 0.14, speed: 0.22, rings: true },
  comet: { sky: '#070a2e', count: 36, shape: 'streak', motion: 'fly', palette: ['#ffffff', '#fde68a', '#93c5fd'], size: 0.14, speed: 22, layout: 'tunnel' },
  ice: { sky: '#052338', count: 150, shape: 'sphere', motion: 'fall', palette: ['#ffffff', '#bae6fd', '#e0f2fe'], size: 0.17, speed: 3.2 },
  arcade: { sky: '#02041c', count: 80, shape: 'box', motion: 'fall', palette: ['#22d3ee', '#facc15', '#a855f7', '#4ade80', '#f43f5e', '#fb923c'], size: 0.55, speed: 6, layout: 'tunnel' },
  stage: { sky: '#2b0a26', count: 150, shape: 'card', motion: 'fall', palette: ['#f472b6', '#fde047', '#67e8f9', '#a78bfa', '#ffffff'], size: 0.22, speed: 3.6, layout: 'beams' },
  forest: { sky: '#03200f', count: 90, shape: 'leaf', motion: 'drift', palette: ['#4ade80', '#86efac', '#bbf7d0', '#fde047'], size: 0.3, speed: 2.2 },
  blackhole: { sky: '#000000', count: 120, shape: 'sphere', motion: 'orbit', palette: ['#ffffff', '#ef4444', '#7f1d1d', '#e5e7eb'], size: 0.16, speed: 0.5, rings: true },
  violet: { sky: '#0a0720', count: 28, shape: 'streak', motion: 'flash', palette: ['#c4b5fd', '#818cf8', '#ffffff'], size: 0.14, speed: 1.2, rings: true, layout: 'slashes' },
  ink: { sky: '#070707', count: 30, shape: 'streak', motion: 'flash', palette: ['#ef4444', '#ffffff', '#fca5a5'], size: 0.12, speed: 1.4, rings: true, layout: 'slashes' },
  gold: { sky: '#2a1c00', count: 120, shape: 'sphere', motion: 'rise', palette: ['#fde047', '#fbbf24', '#ffffff'], size: 0.17, speed: 4, rings: true },
  ocean: { sky: '#021a30', count: 110, shape: 'sphere', motion: 'rise', palette: ['#7dd3fc', '#38bdf8', '#e0f2fe'], size: 0.2, speed: 2.6 },
  cards: { sky: '#12041f', count: 40, shape: 'card', motion: 'fly', palette: ['#ffffff', '#c084fc', '#facc15'], size: 0.5, speed: 8, layout: 'tunnel' },
  blocks: { sky: '#0a1a08', count: 70, shape: 'box', motion: 'fall', palette: ['#84cc16', '#a16207', '#65a30d', '#78716c', '#38bdf8'], size: 0.6, speed: 5, layout: 'tunnel' },
}

const OF: Record<string, string> = {}
const assign = (theme: string, ids: string) => ids.split(' ').forEach((i) => { OF[i] = theme })
assign('void', 'gojo sukuna yodaka hibari nona miramira seija uika mutsumi umiri nyamu sakiko')
assign('violet', 'acheron miyo')
assign('stage', 'miku teto bocchi nijika ryo kita kikuri tomori anon rana soyo taki rayman minion saki temari kotone kaoruko rintaro akira hajime umi omnom omnelle tom duo')
assign('storm', 'kiyoka sojo ichi desscaras chuck ruri raiden raloud')
assign('forest', 'maomao arisa erika zombie')
assign('cards', 'chess mahjong yugi')
assign('ink', 'xiangqi chihiro samura hakuri youmu chisato takina')
assign('inferno', 'hutao klee firefly bakugo rapi anis neon creeper bomber blackbomber red pig mario reimu marisa ben wheelchair segway dad shopper')
assign('galaxy', 'stelle lumine alien nova cube invader ufo vaus doh chatgpt claude gemini grok syuen')
assign('comet', 'suzuka spe diddy luigi')
assign('ice', 'miyabi ellen kaiba')
assign('arcade', 'tetro mino pong paddle pacman blinky snake viper frogger ladyfrog crossy ducky')
assign('gold', 'zhongli jinhsi rover ryu chunli knight deku josuke angelo kong jinshi')
assign('ocean', 'robot soldier')
assign('blocks', 'steve')

/** 特定角色的場景主題依當下狀態改變（黃泉殘夢集滿時變成黑洞黑白紅） */
export const ultThemeOverride: Record<string, () => string | null> = {}
export const themeKeyFor = (charId: string): string => ultThemeOverride[charId]?.() ?? OF[charId] ?? 'gold'
export const themeFor = (charId: string): UltTheme => THEMES[themeKeyFor(charId)]

export interface UltSceneState {
  charId: string
  color: string
  theme: UltTheme
  startedAt: number
  durationMs: number
  /** 大招結束時的平滑退場起始時間（0.45s 空間收縮溶解） */
  exitingAt?: number
}
export let ultScene: UltSceneState | null = null
export function startUltScene(charId: string, color: string, durationMs = 3400) {
  ultScene = { charId, color, theme: themeFor(charId), startedAt: performance.now(), durationMs }
}
/** 正常結束大招：啟動 450ms 的平滑退場與背景淡出，避免 1 幀內瞬間消失造成視覺閃爍 */
export function finishUltSceneSmooth(fadeMs = 450) {
  if (!ultScene) return
  const now = performance.now()
  const rem = ultScene.startedAt + ultScene.durationMs - now
  if (rem > fadeMs) {
    ultScene.exitingAt = now
    ultScene.durationMs = now - ultScene.startedAt + fadeMs
  }
}
export function clearUltScene() { ultScene = null }
export function shiftUltSceneTime(deltaMs: number) {
  if (!ultScene || deltaMs <= 0) return
  ultScene.startedAt += deltaMs
  if (ultScene.exitingAt !== undefined) ultScene.exitingAt += deltaMs
}

/**
 * 大招運鏡的距離（鏡頭離施放者的 z）：依角色演出規模決定。
 * 數字越小越近（小而快的招式），越大越遠（巨大召喚物、全場演出）。預設 9.5。
 */
const CAM: Record<string, number> = {}
const camSet = (d: number, ids: string) => ids.split(' ').forEach((i) => { CAM[i] = d })
camSet(16, 'desscaras ichi ruri jinhsi gojo sukuna kong doh miramira seija yodaka')
camSet(13, 'hutao firefly sojo stelle nova cube alien ufo spe suzuka marisa reimu kaiba yugi hibari nona sakiko uika mutsumi umiri nyamu raloud')
camSet(11, 'bakugo deku rapi anis neon syuen robot soldier creeper bomber blackbomber mario luigi steve wheelchair segway dad shopper rayman minion')
camSet(10.5, 'tomori anon rana soyo taki miku teto bocchi nijika ryo kita kikuri saki kotone')
camSet(8.5, 'chisato takina jinshi maomao kiyoka miyo')
camSet(7.5, 'chihiro samura hakuri youmu knight hajime erika ryu chunli josuke angelo rover')
export const ultCamDist = (charId: string): number => CAM[charId] ?? 9.5

export type UltCamStyle = 'heroOrbit' | 'lowHeroic' | 'slashSnap' | 'domainPull' | 'skyDive'
const CAM_STYLE: Record<string, UltCamStyle> = {}
const styleSet = (s: UltCamStyle, ids: string) => ids.split(' ').forEach((i) => { CAM_STYLE[i] = s })
styleSet('slashSnap', 'chihiro samura sojo hakuri miyabi acheron raiden youmu yodaka hibari kiyoka ellen erika knight chisato takina')
styleSet('domainPull', 'gojo sukuna jinhsi desscaras ichi ruri seija sakiko uika mutsumi umiri nyamu yugi kaiba nona miramira hutao doh kong chatgpt claude gemini grok syuen')
styleSet('skyDive', 'firefly spe suzuka deku bakugo stelle lumine mario luigi red chuck diddy rapi anis neon robot soldier')
styleSet('lowHeroic', 'miku teto bocchi nijika ryo kita kikuri tomori anon rana soyo taki saki temari kotone kaoruko akira jinshi maomao miyo')
export const ultCamStyle = (charId: string): UltCamStyle => CAM_STYLE[charId] ?? 'heroOrbit'

export type ScreenFxKind = 'kaguraInk' | 'monochrome' | 'crimson' | 'invert' | 'sepia' | 'cyber' | 'letterbox'

const SCREEN_FX_OF: Record<string, ScreenFxKind> = {}
const fxSet = (k: ScreenFxKind, ids: string) => ids.split(' ').forEach((i) => { SCREEN_FX_OF[i] = k })
fxSet('kaguraInk', 'chihiro samura sojo hakuri youmu yodaka hibari xiangqi')
fxSet('crimson', 'acheron sukuna')
fxSet('invert', 'gojo seija')
fxSet('sepia', 'maomao jinshi miyo reimu marisa')
fxSet('cyber', 'claude chatgpt gemini grok tetro pacman invader vaus doh')

const LOCAL_SCREEN_FX = new Set<ScreenFxKind>(['sepia', 'cyber', 'monochrome'])

export const ultScreenFxFor = (charId: string): { kind: ScreenFxKind; letterbox: boolean; local: boolean } => {
  const kind = SCREEN_FX_OF[charId] ?? 'letterbox'
  return { kind, letterbox: true, local: LOCAL_SCREEN_FX.has(kind) }
}
