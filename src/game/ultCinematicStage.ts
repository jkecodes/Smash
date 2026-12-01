import { CHARACTERS } from './characters'
import { getCharVfxProfile, type CharSlashMotif } from './charAttackVfx'
import type { CharacterId, FighterId } from './types'

export type UltCinematicArchetype =
  | 'slash_dimension'
  | 'team_allout'
  | 'orbital_strike'
  | 'highway_ram'
  | 'domain_execution'

export type UltCinematicThemeKey =
  | 'acheron_nihility'
  | 'raiden_euthymia'
  | 'chihiro_enten'
  | 'slash_generic'
  | 'idol_stage'
  | 'zhongli_meteor'
  | 'firefly_sam'
  | 'orbital_space'
  | 'uma_turf'
  | 'neon_highway'
  | 'gojo_void'
  | 'sukuna_shrine'
  | 'steve_boom'
  | 'domain_generic'

export type CharStageCenterShape =
  | 'blackhole_ring'
  | 'crystal_prism'
  | 'floating_crown'
  | 'gear_halo'
  | 'shrine_gate'
  | 'sword_fan'
  | 'planet_saturn'
  | 'pixel_monolith'

export type CharStageSurroundKind =
  | 'pillars'
  | 'arches'
  | 'floating_cubes'
  | 'energy_blades'
  | 'spotlight_towers'
  | 'star_obelisk'

export type CharStageFloorStyle =
  | 'polygon_sigil'
  | 'concentric_rings'
  | 'runway_lanes'
  | 'checker_grid'
  | 'water_mirror'

export type CharStageParticleMode =
  | 'speed_lines'
  | 'rising_sparks'
  | 'orbit_vortex'
  | 'falling_shards'
  | 'burst_grid'

export type UltSpectacleKind =
  | 'rainbow_stampede'
  | 'shadow_clone_16'
  | 'drone_swarm'
  | 'giant_stomp'
  | 'blackhole_vortex'
  | 'ghost_train_ram'
  | 'magician_seal_box'
  | 'symphony_shatter'

export interface CharUniqueStageSpec {
  charId: CharacterId
  backdropHex: number
  fogHex: number
  primaryColor: string
  secondaryColor: string
  accentColor: string
  centerShape: CharStageCenterShape
  centerScale: number
  centerSpinSpeed: number
  surroundKind: CharStageSurroundKind
  surroundCount: number
  surroundRadius: number
  surroundHeight: number
  surroundTilt: number
  floorStyle: CharStageFloorStyle
  floorSides: number
  orbitTilt: number
  particleMode: CharStageParticleMode
  spectacleKind: UltSpectacleKind
  ribbonTurns: number
  isSoloCanonTheme: boolean
  signatureKey: string
}

export interface UltCinematicProfile {
  archetype: UltCinematicArchetype
  themeKey: UltCinematicThemeKey
  backdropHex: number
  primaryColor: string
  secondaryColor: string
  fogHex: number
  durationMs: number
}

const THEME_DEFS: Record<UltCinematicThemeKey, Omit<UltCinematicProfile, 'themeKey'>> = {
  // 1. 異空間高速連斬型 (Slash Dimension)
  acheron_nihility: {
    archetype: 'slash_dimension',
    backdropHex: 0x070709,
    primaryColor: '#dc2626',
    secondaryColor: '#f8fafc',
    fogHex: 0x050507,
    durationMs: 4300,
  },
  raiden_euthymia: {
    archetype: 'slash_dimension',
    backdropHex: 0x0c041e,
    primaryColor: '#a855f7',
    secondaryColor: '#e9d5ff',
    fogHex: 0x090218,
    durationMs: 4300,
  },
  chihiro_enten: {
    archetype: 'slash_dimension',
    backdropHex: 0x050507,
    primaryColor: '#ef4444',
    secondaryColor: '#fbbf24',
    fogHex: 0x050507,
    durationMs: 4300,
  },
  slash_generic: {
    archetype: 'slash_dimension',
    backdropHex: 0x0c030a,
    primaryColor: '#f43f5e',
    secondaryColor: '#38bdf8',
    fogHex: 0x080208,
    durationMs: 4200,
  },

  // 2. 團隊圍毆／總攻擊／舞台合擊型 (Team All-Out)
  idol_stage: {
    archetype: 'team_allout',
    backdropHex: 0x160524,
    primaryColor: '#f472b6',
    secondaryColor: '#fde047',
    fogHex: 0x12031c,
    durationMs: 4400,
  },

  // 3. 衛星軌道／高空墜落轟炸型 (Orbital Strike)
  zhongli_meteor: {
    archetype: 'orbital_strike',
    backdropHex: 0x140d02,
    primaryColor: '#f59e0b',
    secondaryColor: '#fde047',
    fogHex: 0x120a01,
    durationMs: 4500,
  },
  firefly_sam: {
    archetype: 'orbital_strike',
    backdropHex: 0x031812,
    primaryColor: '#10b981',
    secondaryColor: '#6ee7b7',
    fogHex: 0x02120d,
    durationMs: 4400,
  },
  orbital_space: {
    archetype: 'orbital_strike',
    backdropHex: 0x03081c,
    primaryColor: '#38bdf8',
    secondaryColor: '#fde047',
    fogHex: 0x020616,
    durationMs: 4300,
  },

  // 4. 賽道／載具高速衝撞型 (Highway Ram)
  uma_turf: {
    archetype: 'highway_ram',
    backdropHex: 0x082414,
    primaryColor: '#22c55e',
    secondaryColor: '#f8fafc',
    fogHex: 0x061d10,
    durationMs: 4200,
  },
  neon_highway: {
    archetype: 'highway_ram',
    backdropHex: 0x06071a,
    primaryColor: '#22d3ee',
    secondaryColor: '#f43f5e',
    fogHex: 0x050516,
    durationMs: 4200,
  },

  // 5. 領域展開／結界處決型 (Domain Execution)
  gojo_void: {
    archetype: 'domain_execution',
    backdropHex: 0x02020a,
    primaryColor: '#ffffff',
    secondaryColor: '#60a5fa',
    fogHex: 0x020208,
    durationMs: 4500,
  },
  sukuna_shrine: {
    archetype: 'domain_execution',
    backdropHex: 0x160306,
    primaryColor: '#ef4444',
    secondaryColor: '#fca5a5',
    fogHex: 0x120204,
    durationMs: 4400,
  },
  steve_boom: {
    archetype: 'domain_execution',
    backdropHex: 0x0d0f0c,
    primaryColor: '#4ade80',
    secondaryColor: '#ef4444',
    fogHex: 0x090b08,
    durationMs: 4300,
  },
  domain_generic: {
    archetype: 'domain_execution',
    backdropHex: 0x080418,
    primaryColor: '#a855f7',
    secondaryColor: '#fde047',
    fogHex: 0x060212,
    durationMs: 4300,
  },
}

const CHAR_THEME_MAP: Partial<Record<CharacterId, UltCinematicThemeKey>> = {}
const mapChars = (theme: UltCinematicThemeKey, ids: string) => {
  for (const id of ids.split(' ')) {
    if (id) CHAR_THEME_MAP[id as CharacterId] = theme
  }
}

// 1. 異空間高速連斬型
mapChars('acheron_nihility', 'acheron')
mapChars('raiden_euthymia', 'raiden')
mapChars('chihiro_enten', 'chihiro samura sojo hakuri youmu xiangqi')
mapChars(
  'slash_generic',
  'miyabi ellen isshin genichiro hkKnight hornet penitent raidriar siris yodaka hibari kiyoka erika chisato takina ryu chunli deku bakugo josuke donquixote rover snake viper',
)

// 2. 團隊圍毆／總攻擊／舞台合擊型
mapChars(
  'idol_stage',
  'miku teto bocchi nijika ryo kita kikuri tomori anon rana soyo taki uika mutsumi umiri nyamu sakiko saki temari kotone kaoruko rintaro akira hajime umi rayman minion spongebob patrick jake duo omnom omnelle tom ben march7th taiki chinatsu hina',
)

// 3. 衛星軌道／高空墜落轟炸型
mapChars('zhongli_meteor', 'zhongli')
mapChars('firefly_sam', 'firefly')
mapChars(
  'orbital_space',
  'vector sbOdyssey sbX3 sbBastion sbAries stelle lumine ufo invader vaus doh rapi anis neon syuen klee red pig bomber blackbomber creeper chatgpt claude gemini grok tedlutz',
)

// 4. 賽道／載具高速衝撞型
mapChars('uma_turf', 'suzuka spe')
mapChars(
  'neon_highway',
  'wheelchair segway dad shopper chuck diddy crossy frogger ladyfrog ducky',
)

// 5. 領域展開／結界處決型
mapChars('gojo_void', 'gojo')
mapChars('sukuna_shrine', 'sukuna')
mapChars('steve_boom', 'steve')
// 路易吉（鬼屋吸塵器）與瑪利歐／森喜剛／小精靈改用領域或結界特化舞台，避免誤歸類到賽道
mapChars('domain_generic', 'luigi mario kong pacman blinky')
// 補齊原本落到預設的 37 位（依各自大招內容歸類）
// 從天而降／光束／整片轟炸
mapChars('orbital_space', 'marisa kaiba ruri jinhsi arisa desscaras stsDefect stsRegent stsFool nathaniel glimmer mahjong tetro mino pong paddle')
// 結界、封印、詛咒、魔法陣
mapChars('domain_generic', 'reimu seija yugi ichi nona miramira miyo maomao hutao angelo chess stsNecro endor molly duncan')
// 斬擊、突擊、軍勢
mapChars('slash_generic', 'jinshi guardian sean joseph')
// 歌聲
mapChars('idol_stage', 'siren')
// 車輪滾落
mapChars('neon_highway', 'raloud')

const SOLO_CANON_CHAR_SET = new Set<CharacterId>([
  'gojo',
  'sukuna',
  'steve',
  'acheron',
  'raiden',
  'zhongli',
  'firefly',
])

const CENTER_SHAPES: readonly CharStageCenterShape[] = [
  'blackhole_ring',
  'crystal_prism',
  'floating_crown',
  'gear_halo',
  'shrine_gate',
  'sword_fan',
  'planet_saturn',
  'pixel_monolith',
]

const SURROUND_KINDS: readonly CharStageSurroundKind[] = [
  'pillars',
  'arches',
  'floating_cubes',
  'energy_blades',
  'spotlight_towers',
  'star_obelisk',
]

const FLOOR_STYLES: readonly CharStageFloorStyle[] = [
  'polygon_sigil',
  'concentric_rings',
  'runway_lanes',
  'checker_grid',
  'water_mirror',
]

const PARTICLE_MODES: readonly CharStageParticleMode[] = [
  'speed_lines',
  'rising_sparks',
  'orbit_vortex',
  'falling_shards',
  'burst_grid',
]

function fnv1a32(str: string, seed = 2166136261): number {
  let h = seed >>> 0
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i)
    h = Math.imul(h, 16777619) >>> 0
  }
  return h >>> 0
}

function parseHexToRgb(hexStr: string): [number, number, number] {
  const clean = hexStr.replace('#', '')
  const num = parseInt(clean.length === 3 ? clean.replace(/(.)/g, '$1$1') : clean, 16)
  if (!Number.isFinite(num)) return [120, 160, 255]
  return [(num >> 16) & 255, (num >> 8) & 255, num & 255]
}

function rgbToHsl(r: number, g: number, b: number): [number, number, number] {
  const rn = r / 255
  const gn = g / 255
  const bn = b / 255
  const max = Math.max(rn, gn, bn)
  const min = Math.min(rn, gn, bn)
  const l = (max + min) / 2
  if (max === min) return [0, 0, l]
  const d = max - min
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min)
  let h = 0
  if (max === rn) h = (gn - bn) / d + (gn < bn ? 6 : 0)
  else if (max === gn) h = (bn - rn) / d + 2
  else h = (rn - gn) / d + 4
  return [h / 6, s, l]
}

function hslToRgb(h: number, s: number, l: number): [number, number, number] {
  const hn = ((h % 1) + 1) % 1
  if (s <= 0) {
    const v = Math.round(l * 255)
    return [v, v, v]
  }
  const q = l < 0.5 ? l * (1 + s) : l + s - l * s
  const p = 2 * l - q
  const hue2rgb = (t: number) => {
    let tt = ((t % 1) + 1) % 1
    if (tt < 1 / 6) return p + (q - p) * 6 * tt
    if (tt < 1 / 2) return q
    if (tt < 2 / 3) return p + (q - p) * (2 / 3 - tt) * 6
    return p
  }
  return [
    Math.round(hue2rgb(hn + 1 / 3) * 255),
    Math.round(hue2rgb(hn) * 255),
    Math.round(hue2rgb(hn - 1 / 3) * 255),
  ]
}

function rgbToHexNum(r: number, g: number, b: number): number {
  return ((r & 255) << 16) | ((g & 255) << 8) | (b & 255)
}

function rgbToCssHex(r: number, g: number, b: number): string {
  return '#' + rgbToHexNum(r, g, b).toString(16).padStart(6, '0')
}

function motifDefaults(motif: CharSlashMotif): {
  center: CharStageCenterShape
  surround: CharStageSurroundKind
  floor: CharStageFloorStyle
  particle: CharStageParticleMode
} {
  switch (motif) {
    case 'katana_moon':
      return { center: 'sword_fan', surround: 'energy_blades', floor: 'water_mirror', particle: 'speed_lines' }
    case 'pixel_voxel':
      return { center: 'pixel_monolith', surround: 'floating_cubes', floor: 'checker_grid', particle: 'burst_grid' }
    case 'flame_spiral':
      return { center: 'floating_crown', surround: 'pillars', floor: 'polygon_sigil', particle: 'rising_sparks' }
    case 'frost_prism':
      return { center: 'crystal_prism', surround: 'star_obelisk', floor: 'water_mirror', particle: 'falling_shards' }
    case 'thunder_zig':
      return { center: 'gear_halo', surround: 'spotlight_towers', floor: 'runway_lanes', particle: 'speed_lines' }
    case 'void_abyss':
      return { center: 'blackhole_ring', surround: 'arches', floor: 'concentric_rings', particle: 'orbit_vortex' }
    case 'star_ribbon':
      return { center: 'floating_crown', surround: 'spotlight_towers', floor: 'concentric_rings', particle: 'rising_sparks' }
    case 'sound_wave':
      return { center: 'gear_halo', surround: 'spotlight_towers', floor: 'runway_lanes', particle: 'burst_grid' }
    case 'cyber_beam':
      return { center: 'planet_saturn', surround: 'floating_cubes', floor: 'checker_grid', particle: 'speed_lines' }
    case 'bubble_aqua':
      return { center: 'crystal_prism', surround: 'arches', floor: 'water_mirror', particle: 'orbit_vortex' }
    case 'card_diamond':
      return { center: 'shrine_gate', surround: 'star_obelisk', floor: 'polygon_sigil', particle: 'orbit_vortex' }
    case 'impact_shock':
    default:
      return { center: 'planet_saturn', surround: 'pillars', floor: 'concentric_rings', particle: 'falling_shards' }
  }
}

const SPECTACLE_KINDS: readonly UltSpectacleKind[] = [
  'rainbow_stampede',
  'shadow_clone_16',
  'drone_swarm',
  'giant_stomp',
  'blackhole_vortex',
  'ghost_train_ram',
  'magician_seal_box',
  'symphony_shatter',
]

const MAGIC_CARD_CHARS = new Set<string>(['reimu', 'marisa', 'yugi', 'kaiba', 'stsFool', 'donquixote', 'cirno'])
const MASCOT_HERD_CHARS = new Set<string>(['suzuka', 'spe', 'ducky', 'omnom', 'omnelle', 'tom', 'ben', 'spongebob', 'patrick', 'jake', 'minion', 'duo', 'rayman', 'frogger', 'ladyfrog', 'crossy', 'pacman', 'blinky', 'pig'])
const GIANT_SLAM_CHARS = new Set<string>(['zhongli', 'kong', 'steve', 'creeper', 'deku', 'bakugo', 'ryu', 'josuke', 'doh', 'tetro', 'mino', 'tedlutz'])
const DRONE_TECH_CHARS = new Set<string>(['firefly', 'chatgpt', 'claude', 'gemini', 'grok', 'ufo', 'invader', 'alien', 'vaus', 'rapi', 'anis', 'neon', 'syuen', 'vector', 'sbOdyssey', 'sbX3', 'sbBastion', 'sbAries'])

function resolveSpectacleKind(charId: CharacterId, themeKey: UltCinematicThemeKey, h1: number): UltSpectacleKind {
  if (charId === 'jinshi') return 'shadow_clone_16'
  if (MASCOT_HERD_CHARS.has(charId) || themeKey === 'uma_turf') return 'rainbow_stampede'
  if (GIANT_SLAM_CHARS.has(charId)) return 'giant_stomp'
  if (DRONE_TECH_CHARS.has(charId)) return 'drone_swarm'
  if (MAGIC_CARD_CHARS.has(charId)) return 'magician_seal_box'
  if (themeKey === 'idol_stage') return h1 % 5 === 0 ? 'rainbow_stampede' : 'symphony_shatter'
  if (themeKey === 'neon_highway') return 'ghost_train_ram'
  if (themeKey === 'gojo_void' || themeKey === 'sukuna_shrine' || themeKey === 'acheron_nihility' || themeKey === 'raiden_euthymia') {
    return charId === 'raiden' && h1 % 2 === 1 ? 'shadow_clone_16' : 'blackhole_vortex'
  }
  if (themeKey === 'chihiro_enten' || themeKey === 'slash_generic') return 'shadow_clone_16'
  return SPECTACLE_KINDS[h1 % SPECTACLE_KINDS.length]
}

const _uniqueStageCache = new Map<CharacterId, CharUniqueStageSpec>()

export function resolveCharUniqueStageSpec(charId: CharacterId): CharUniqueStageSpec {
  const cached = _uniqueStageCache.get(charId)
  if (cached) return cached

  const h1 = fnv1a32(charId, 0x811c9dc5)
  const h2 = fnv1a32(`${charId}:stage_v2`, 0x9e3779b9)
  const h3 = fnv1a32(`smash:${charId}:palette`, 0x517cc1b7)

  const ch = CHARACTERS[charId]
  const vfx = getCharVfxProfile(charId)
  const themeKey: UltCinematicThemeKey = CHAR_THEME_MAP[charId] ?? 'domain_generic'
  const themeDef = THEME_DEFS[themeKey]
  const isSoloCanon = SOLO_CANON_CHAR_SET.has(charId)

  const baseColor = ch?.color ?? vfx.primary
  const [br, bg, bb] = parseHexToRgb(baseColor)
  const [bh, bs, bl] = rgbToHsl(br, bg, bb)

  // 為每位角色產生專屬天空與霧效深色底色（同系列角色也依 h1/h2 微調色相與亮度，保證外觀不重複）
  const hueShift = ((h1 % 37) - 18) / 360
  const bgHue = isSoloCanon ? bh : (bh + hueShift + 1) % 1
  const bgSat = Math.min(0.88, Math.max(0.32, bs * 0.85 + 0.12))
  const bgLight = 0.045 + ((h2 % 7) * 0.008)
  const [dr, dg, db] = hslToRgb(bgHue, bgSat, bgLight)
  const [fr, fg, fb] = hslToRgb((bgHue + 0.03) % 1, bgSat * 0.9, Math.max(0.03, bgLight * 0.82))

  // 為非單人專屬主題（或同桶多人角色）微調主色與第三點綴色
  const [ar, ag, ab] = hslToRgb((bh + 0.16 + ((h3 % 11) / 32)) % 1, Math.min(0.98, Math.max(0.55, bs)), Math.min(0.76, Math.max(0.52, bl)))
  const accentColor = rgbToCssHex(ar, ag, ab)

  const defaults = motifDefaults(vfx.motif)
  const centerShape = CENTER_SHAPES[(CENTER_SHAPES.indexOf(defaults.center) + (h1 % 8)) % CENTER_SHAPES.length]
  const surroundKind = SURROUND_KINDS[(SURROUND_KINDS.indexOf(defaults.surround) + ((h1 >>> 4) % 6)) % SURROUND_KINDS.length]
  const floorStyle =
    themeDef.archetype === 'highway_ram' && (h2 % 2 === 0)
      ? 'runway_lanes'
      : FLOOR_STYLES[(FLOOR_STYLES.indexOf(defaults.floor) + ((h2 >>> 3) % 5)) % FLOOR_STYLES.length]
  const particleMode = PARTICLE_MODES[(PARTICLE_MODES.indexOf(defaults.particle) + ((h2 >>> 7) % 5)) % PARTICLE_MODES.length]

  const surroundCount = 4 + (h1 % 9) // 4..12
  const surroundRadius = Number((6.6 + ((h2 % 13) * 0.45)).toFixed(2))
  const surroundHeight = Number((3.4 + (((h2 >>> 5) % 9) * 0.42)).toFixed(2))
  const surroundTilt = Number((((((h3 % 11) - 5) / 5) * 0.42)).toFixed(3))
  const centerScale = Number((0.88 + ((h3 >>> 4) % 7) * 0.09).toFixed(2))
  const centerSpinSpeed = Number(((h1 & 1 ? 1 : -1) * (0.45 + ((h2 >>> 9) % 8) * 0.14)).toFixed(2))
  const floorSides = 3 + ((vfx.ringSides + (h3 % 7)) % 10) // 3..12
  const orbitTilt = Number((((((h1 >>> 12) % 11) - 5) / 5) * 0.65).toFixed(3))
  const ribbonTurns = 1 + ((h3 >>> 8) % 4) // 1..4
  const spectacleKind = resolveSpectacleKind(charId, themeKey, h1)

  const backdropHex = isSoloCanon ? themeDef.backdropHex : rgbToHexNum(dr, dg, db)
  const fogHex = isSoloCanon ? themeDef.fogHex : rgbToHexNum(fr, fg, fb)
  const primaryColor = isSoloCanon ? themeDef.primaryColor : baseColor
  const secondaryColor = isSoloCanon ? themeDef.secondaryColor : vfx.secondary

  const signatureKey = [
    charId,
    backdropHex.toString(16),
    primaryColor,
    secondaryColor,
    accentColor,
    centerShape,
    surroundKind,
    surroundCount,
    surroundRadius,
    surroundHeight,
    surroundTilt,
    floorStyle,
    floorSides,
    particleMode,
    spectacleKind,
    ribbonTurns,
  ].join('|')

  const spec: CharUniqueStageSpec = {
    charId,
    backdropHex,
    fogHex,
    primaryColor,
    secondaryColor,
    accentColor,
    centerShape,
    centerScale,
    centerSpinSpeed,
    surroundKind,
    surroundCount,
    surroundRadius,
    surroundHeight,
    surroundTilt,
    floorStyle,
    floorSides,
    orbitTilt,
    particleMode,
    spectacleKind,
    ribbonTurns,
    isSoloCanonTheme: isSoloCanon,
    signatureKey,
  }
  _uniqueStageCache.set(charId, spec)
  return spec
}

export function resolveUltCinematicProfile(charId: CharacterId): UltCinematicProfile {
  const themeKey: UltCinematicThemeKey = CHAR_THEME_MAP[charId] ?? 'domain_generic'
  const def = THEME_DEFS[themeKey]
  const unique = resolveCharUniqueStageSpec(charId)
  return {
    archetype: def.archetype,
    themeKey,
    backdropHex: unique.backdropHex,
    primaryColor: unique.primaryColor,
    secondaryColor: unique.secondaryColor,
    fogHex: unique.fogHex,
    durationMs: def.durationMs,
  }
}

export type UltCinematicStageMode = 'FULL_SWAP' | 'BACKDROP_DOMAIN' | 'OVERLAY'

export interface UltCinematicState {
  active: boolean
  stageMode: UltCinematicStageMode
  charId: CharacterId
  casterId: FighterId | null
  victimIds: FighterId[]
  isolatedVictimsOnly: boolean
  useDualTrack: boolean
  profile: UltCinematicProfile
  uniqueSpec: CharUniqueStageSpec
  anchorX: number
  anchorY: number
  startedAt: number
  durationMs: number
  minExitAt: number
  exitingAt?: number
}

export class UltimateCinematicStageManager {
  private state: UltCinematicState | null = null

  public enter(opts: {
    charId: CharacterId
    casterId?: FighterId | null
    victimIds?: readonly FighterId[]
    stageMode?: UltCinematicStageMode
    isolatedVictimsOnly?: boolean
    useDualTrack?: boolean
    anchorX: number
    anchorY: number
    durationMs?: number
    minShowMs?: number
  }) {
    const profile = resolveUltCinematicProfile(opts.charId)
    const uniqueSpec = resolveCharUniqueStageSpec(opts.charId)
    const victims = opts.victimIds ? Array.from(new Set(opts.victimIds)) : []
    // 所有角色預設皆切入 FULL_SWAP 獨立雙場景（Dual-Scene Render Swap）
    const stageMode: UltCinematicStageMode = opts.stageMode ?? 'FULL_SWAP'
    const durationMs = opts.durationMs ?? profile.durationMs
    const now = performance.now()
    const minShowMs = Math.max(0, opts.minShowMs ?? 3400)
    const useDualTrack = opts.useDualTrack ?? (stageMode === 'FULL_SWAP' && victims.length > 0)
    const isolatedVictimsOnly = opts.isolatedVictimsOnly ?? (stageMode === 'FULL_SWAP' && useDualTrack && victims.length > 0)

    this.state = {
      active: true,
      stageMode,
      charId: opts.charId,
      casterId: opts.casterId ?? null,
      victimIds: victims,
      isolatedVictimsOnly,
      useDualTrack,
      profile,
      uniqueSpec,
      anchorX: opts.anchorX,
      anchorY: opts.anchorY,
      startedAt: now,
      durationMs,
      minExitAt: now + Math.min(durationMs, minShowMs),
    }
  }

  public shouldHideMainStage(now = performance.now()): boolean {
    const st = this.getState(now)
    return !!st && st.stageMode === 'FULL_SWAP'
  }

  public isDualTrackStudioActive(now = performance.now()): boolean {
    const st = this.getState(now)
    return !!st && st.stageMode === 'FULL_SWAP' && st.isolatedVictimsOnly && st.useDualTrack
  }

  public requestExit(force = false, now = performance.now()) {
    if (!this.state || !this.state.active) return
    if (force || now >= this.state.minExitAt) {
      this.state = null
      return
    }
    this.state.durationMs = Math.max(100, this.state.minExitAt - this.state.startedAt)
  }

  public finishSmooth(fadeMs = 380) {
    if (!this.state || !this.state.active) return
    if (this.state.stageMode === 'FULL_SWAP') {
      this.requestExit(true)
      return
    }
    const now = performance.now()
    const rem = this.state.startedAt + this.state.durationMs - now
    if (rem > fadeMs) {
      this.state.exitingAt = now
      this.state.durationMs = now - this.state.startedAt + fadeMs
    }
  }

  public exit() {
    this.state = null
  }

  public shiftTime(deltaMs: number) {
    if (!this.state || deltaMs <= 0) return
    this.state.startedAt += deltaMs
    this.state.minExitAt += deltaMs
    if (this.state.exitingAt !== undefined) {
      this.state.exitingAt += deltaMs
    }
  }

  public getState(now = performance.now()): UltCinematicState | null {
    if (!this.state || !this.state.active) return null
    if (now > this.state.startedAt + this.state.durationMs) {
      this.state = null
      return null
    }
    return this.state
  }

  public isActive(now = performance.now()): boolean {
    return this.getState(now) !== null
  }

  public isFighterVisibleInCinematic(id: FighterId, now = performance.now()): boolean {
    const st = this.getState(now)
    if (!st) return true
    if (!st.isolatedVictimsOnly) return true
    if (st.casterId && id === st.casterId) return true
    return st.victimIds.includes(id)
  }

  public getProgress(now = performance.now()): number {
    const st = this.getState(now)
    if (!st) return 0
    return Math.max(0, Math.min(1, (now - st.startedAt) / Math.max(1, st.durationMs)))
  }
}

export const ultCinematicStage = new UltimateCinematicStageManager()
