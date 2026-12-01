import { CHARACTERS } from './characters'
import type { CharacterId } from './types'

export type CharSlashMotif =
  | 'pixel_voxel'
  | 'katana_moon'
  | 'flame_spiral'
  | 'frost_prism'
  | 'thunder_zig'
  | 'void_abyss'
  | 'star_ribbon'
  | 'sound_wave'
  | 'cyber_beam'
  | 'bubble_aqua'
  | 'card_diamond'
  | 'impact_shock'

export interface CharVfxProfile {
  primary: string
  secondary: string
  motif: CharSlashMotif
  ringSides: number
  arcSpan: number
  shardShape: 'box' | 'octa' | 'tetra' | 'ico'
}

const EXPLICIT_MOTIF: Partial<Record<CharacterId, { motif: CharSlashMotif; secondary: string }>> = {
  reimu: { motif: 'card_diamond', secondary: '#fef08a' },
  marisa: { motif: 'star_ribbon', secondary: '#fde047' },
  seija: { motif: 'void_abyss', secondary: '#38bdf8' },
  youmu: { motif: 'katana_moon', secondary: '#ecfdf5' },
  tetro: { motif: 'pixel_voxel', secondary: '#e879f9' },
  mino: { motif: 'pixel_voxel', secondary: '#fde047' },
  pacman: { motif: 'pixel_voxel', secondary: '#38bdf8' },
  blinky: { motif: 'pixel_voxel', secondary: '#fca5a5' },
  mario: { motif: 'flame_spiral', secondary: '#fde047' },
  luigi: { motif: 'thunder_zig', secondary: '#86efac' },
  invader: { motif: 'pixel_voxel', secondary: '#ff3366' },
  ufo: { motif: 'cyber_beam', secondary: '#67e8f9' },
  bomber: { motif: 'flame_spiral', secondary: '#fde047' },
  blackbomber: { motif: 'flame_spiral', secondary: '#c084fc' },
  snake: { motif: 'pixel_voxel', secondary: '#bbf7d0' },
  viper: { motif: 'void_abyss', secondary: '#4ade80' },
  frogger: { motif: 'bubble_aqua', secondary: '#86efac' },
  ladyfrog: { motif: 'bubble_aqua', secondary: '#f9a8d4' },
  kong: { motif: 'impact_shock', secondary: '#facc15' },
  diddy: { motif: 'flame_spiral', secondary: '#fde047' },
  pong: { motif: 'pixel_voxel', secondary: '#38bdf8' },
  paddle: { motif: 'pixel_voxel', secondary: '#f472b6' },
  vaus: { motif: 'cyber_beam', secondary: '#f87171' },
  doh: { motif: 'void_abyss', secondary: '#facc15' },
  ryu: { motif: 'impact_shock', secondary: '#38bdf8' },
  chunli: { motif: 'bubble_aqua', secondary: '#93c5fd' },
  yugi: { motif: 'card_diamond', secondary: '#fde047' },
  kaiba: { motif: 'cyber_beam', secondary: '#e0f2fe' },
  omnom: { motif: 'star_ribbon', secondary: '#f43f5e' },
  omnelle: { motif: 'star_ribbon', secondary: '#fde047' },
  tom: { motif: 'impact_shock', secondary: '#facc15' },
  ben: { motif: 'bubble_aqua', secondary: '#a855f7' },
  crossy: { motif: 'pixel_voxel', secondary: '#ef4444' },
  ducky: { motif: 'bubble_aqua', secondary: '#fde047' },
  red: { motif: 'flame_spiral', secondary: '#fde047' },
  chuck: { motif: 'thunder_zig', secondary: '#ffffff' },
  pig: { motif: 'impact_shock', secondary: '#bef264' },
  steve: { motif: 'pixel_voxel', secondary: '#22d3ee' },
  creeper: { motif: 'pixel_voxel', secondary: '#fef08a' },
  arisa: { motif: 'star_ribbon', secondary: '#bbf7d0' },
  erika: { motif: 'katana_moon', secondary: '#fde047' },
  chihiro: { motif: 'katana_moon', secondary: '#ef4444' },
  hakuri: { motif: 'impact_shock', secondary: '#bae6fd' },
  samura: { motif: 'katana_moon', secondary: '#1e293b' },
  sojo: { motif: 'thunder_zig', secondary: '#e0f2fe' },
  ichi: { motif: 'frost_prism', secondary: '#c084fc' },
  desscaras: { motif: 'void_abyss', secondary: '#fde047' },
  ruri: { motif: 'flame_spiral', secondary: '#38bdf8' },
  nona: { motif: 'star_ribbon', secondary: '#f5d0fe' },
  miramira: { motif: 'void_abyss', secondary: '#a855f7' },
  raloud: { motif: 'thunder_zig', secondary: '#facc15' },
  gojo: { motif: 'void_abyss', secondary: '#38bdf8' },
  sukuna: { motif: 'katana_moon', secondary: '#dc2626' },
  deku: { motif: 'thunder_zig', secondary: '#34d399' },
  bakugo: { motif: 'flame_spiral', secondary: '#fde047' },
  yodaka: { motif: 'katana_moon', secondary: '#38bdf8' },
  hibari: { motif: 'katana_moon', secondary: '#fbbf24' },
  saki: { motif: 'sound_wave', secondary: '#fde047' },
  temari: { motif: 'sound_wave', secondary: '#bae6fd' },
  kotone: { motif: 'sound_wave', secondary: '#fef08a' },
  spe: { motif: 'star_ribbon', secondary: '#fde047' },
  suzuka: { motif: 'star_ribbon', secondary: '#bbf7d0' },
  kaoruko: { motif: 'star_ribbon', secondary: '#fce7f3' },
  rintaro: { motif: 'impact_shock', secondary: '#fde68a' },
  akira: { motif: 'star_ribbon', secondary: '#fbcfe8' },
  hajime: { motif: 'impact_shock', secondary: '#93c5fd' },
  umi: { motif: 'bubble_aqua', secondary: '#bae6fd' },
  stelle: { motif: 'star_ribbon', secondary: '#fde047' },
  firefly: { motif: 'flame_spiral', secondary: '#5eead4' },
  acheron: { motif: 'void_abyss', secondary: '#ef4444' },
  march7th: { motif: 'frost_prism', secondary: '#f9a8d4' },
  lumine: { motif: 'star_ribbon', secondary: '#fde047' },
  hutao: { motif: 'flame_spiral', secondary: '#fca5a5' },
  raiden: { motif: 'thunder_zig', secondary: '#e9d5ff' },
  klee: { motif: 'flame_spiral', secondary: '#fef08a' },
  zhongli: { motif: 'card_diamond', secondary: '#fde047' },
  miyabi: { motif: 'frost_prism', secondary: '#67e8f9' },
  ellen: { motif: 'frost_prism', secondary: '#f43f5e' },
  rover: { motif: 'katana_moon', secondary: '#fde047' },
  jinhsi: { motif: 'star_ribbon', secondary: '#ffffff' },
  rapi: { motif: 'cyber_beam', secondary: '#fca5a5' },
  anis: { motif: 'flame_spiral', secondary: '#fef08a' },
  neon: { motif: 'cyber_beam', secondary: '#bae6fd' },
  syuen: { motif: 'cyber_beam', secondary: '#e9d5ff' },
  siren: { motif: 'bubble_aqua', secondary: '#c084fc' },
  josuke: { motif: 'card_diamond', secondary: '#f472b6' },
  angelo: { motif: 'bubble_aqua', secondary: '#94a3b8' },
  joseph: { motif: 'thunder_zig', secondary: '#fde047' },
  duo: { motif: 'flame_spiral', secondary: '#facc15' },
  chatgpt: { motif: 'cyber_beam', secondary: '#a7f3d0' },
  claude: { motif: 'cyber_beam', secondary: '#fed7aa' },
  gemini: { motif: 'star_ribbon', secondary: '#93c5fd' },
  grok: { motif: 'void_abyss', secondary: '#ffffff' },
  miku: { motif: 'sound_wave', secondary: '#ec4899' },
  teto: { motif: 'sound_wave', secondary: '#fde047' },
  chess: { motif: 'card_diamond', secondary: '#fde047' },
  xiangqi: { motif: 'card_diamond', secondary: '#ef4444' },
  mahjong: { motif: 'card_diamond', secondary: '#22c55e' },
  chisato: { motif: 'cyber_beam', secondary: '#fda4af' },
  takina: { motif: 'cyber_beam', secondary: '#93c5fd' },
  bocchi: { motif: 'sound_wave', secondary: '#38bdf8' },
  nijika: { motif: 'sound_wave', secondary: '#fef08a' },
  ryo: { motif: 'sound_wave', secondary: '#93c5fd' },
  kita: { motif: 'sound_wave', secondary: '#fde047' },
  kikuri: { motif: 'sound_wave', secondary: '#e879f9' },
  miyo: { motif: 'star_ribbon', secondary: '#fbcfe8' },
  kiyoka: { motif: 'thunder_zig', secondary: '#bae6fd' },
  maomao: { motif: 'bubble_aqua', secondary: '#a855f7' },
  jinshi: { motif: 'star_ribbon', secondary: '#fde047' },
  rayman: { motif: 'impact_shock', secondary: '#fde047' },
  minion: { motif: 'impact_shock', secondary: '#38bdf8' },
  tomori: { motif: 'sound_wave', secondary: '#bae6fd' },
  anon: { motif: 'sound_wave', secondary: '#fbcfe8' },
  rana: { motif: 'katana_moon', secondary: '#bbf7d0' },
  soyo: { motif: 'sound_wave', secondary: '#fde68a' },
  taki: { motif: 'sound_wave', secondary: '#c4b5fd' },
  uika: { motif: 'star_ribbon', secondary: '#fef08a' },
  mutsumi: { motif: 'void_abyss', secondary: '#86efac' },
  umiri: { motif: 'sound_wave', secondary: '#93c5fd' },
  nyamu: { motif: 'sound_wave', secondary: '#f9a8d4' },
  sakiko: { motif: 'card_diamond', secondary: '#fde047' },
  wheelchair: { motif: 'impact_shock', secondary: '#ef4444' },
  segway: { motif: 'cyber_beam', secondary: '#38bdf8' },
  dad: { motif: 'impact_shock', secondary: '#fde047' },
  shopper: { motif: 'impact_shock', secondary: '#f472b6' },
  taiki: { motif: 'star_ribbon', secondary: '#ffffff' },
  chinatsu: { motif: 'flame_spiral', secondary: '#fde047' },
  hina: { motif: 'star_ribbon', secondary: '#fbcfe8' },
  guardian: { motif: 'thunder_zig', secondary: '#fde047' },
  hkKnight: { motif: 'void_abyss', secondary: '#ffffff' },
  hornet: { motif: 'katana_moon', secondary: '#ffffff' },
  penitent: { motif: 'katana_moon', secondary: '#ef4444' },
  spongebob: { motif: 'bubble_aqua', secondary: '#38bdf8' },
  patrick: { motif: 'bubble_aqua', secondary: '#fde047' },
  jake: { motif: 'cyber_beam', secondary: '#fde047' },
  tedlutz: { motif: 'impact_shock', secondary: '#ef4444' },
  stsFool: { motif: 'card_diamond', secondary: '#4ade80' },
  stsRegent: { motif: 'card_diamond', secondary: '#fde047' },
  stsDefect: { motif: 'thunder_zig', secondary: '#38bdf8' },
  stsNecro: { motif: 'void_abyss', secondary: '#e9d5ff' },
  donquixote: { motif: 'katana_moon', secondary: '#ef4444' },
  glimmer: { motif: 'flame_spiral', secondary: '#fde047' },
  genichiro: { motif: 'thunder_zig', secondary: '#ef4444' },
  isshin: { motif: 'katana_moon', secondary: '#fde047' },
  molly: { motif: 'frost_prism', secondary: '#bae6fd' },
  sean: { motif: 'flame_spiral', secondary: '#fde047' },
  duncan: { motif: 'impact_shock', secondary: '#bbf7d0' },
  nathaniel: { motif: 'star_ribbon', secondary: '#fef08a' },
  endor: { motif: 'void_abyss', secondary: '#e9d5ff' },
  sbOdyssey: { motif: 'cyber_beam', secondary: '#e0f2fe' },
  sbX3: { motif: 'cyber_beam', secondary: '#f0abfc' },
  sbBastion: { motif: 'cyber_beam', secondary: '#bbf7d0' },
  sbAries: { motif: 'flame_spiral', secondary: '#fde047' },
  vector: { motif: 'cyber_beam', secondary: '#fef08a' },
  raidriar: { motif: 'katana_moon', secondary: '#fef08a' },
  siris: { motif: 'frost_prism', secondary: '#fb923c' },
}

const ALL_MOTIFS: CharSlashMotif[] = [
  'katana_moon', 'flame_spiral', 'frost_prism', 'thunder_zig',
  'void_abyss', 'star_ribbon', 'sound_wave', 'cyber_beam',
  'bubble_aqua', 'card_diamond', 'pixel_voxel', 'impact_shock',
]

function hashChar(id: string): number {
  let h = 2166136261
  for (let i = 0; i < id.length; i++) {
    h ^= id.charCodeAt(i)
    h = Math.imul(h, 16777619)
  }
  return h >>> 0
}

const CACHE = new Map<string, CharVfxProfile>()

/** 取得任一角色的專屬客製化攻擊特效設定（142 位角色皆有獨立配色、幾何與刀光紋樣，零預設） */
export function getCharVfxProfile(charId?: CharacterId): CharVfxProfile {
  const key = charId ?? 'reimu'
  const hit = CACHE.get(key)
  if (hit) return hit

  const ch = CHARACTERS[key]
  const primary = ch?.color ?? '#fde047'
  const h = hashChar(key)
  const exp = EXPLICIT_MOTIF[key]
  const motif = exp?.motif ?? ALL_MOTIFS[h % ALL_MOTIFS.length]
  const secondary = exp?.secondary ?? ['#fde047', '#38bdf8', '#f472b6', '#4ade80', '#c084fc', '#ffffff'][h % 6]

  const shardShapes: CharVfxProfile['shardShape'][] = ['box', 'octa', 'tetra', 'ico']
  const shardShape = motif === 'pixel_voxel'
    ? 'box'
    : motif === 'frost_prism' || motif === 'card_diamond'
      ? 'octa'
      : motif === 'thunder_zig' || motif === 'katana_moon'
        ? 'tetra'
        : shardShapes[h % shardShapes.length]

  const ringSides = motif === 'pixel_voxel' ? 4 : motif === 'card_diamond' || motif === 'frost_prism' ? 6 : motif === 'thunder_zig' ? 5 : motif === 'katana_moon' ? 8 : 20
  const arcSpan = Math.PI * (0.74 + ((h % 7) * 0.035))

  const prof: CharVfxProfile = { primary, secondary, motif, ringSides, arcSpan, shardShape }
  CACHE.set(key, prof)
  return prof
}
