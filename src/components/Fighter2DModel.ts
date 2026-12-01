import { CHARACTERS } from '../game/characters'
import { PARTNERS } from '../game/partners'
import type { CharacterId } from '../game/types'

export type Pose2D =
  | 'idle'
  | 'run'
  | 'jump'
  | 'attack'
  | 'hitstun'
  | 'shield'
  | 'dodge'
  | 'ledge'
  | 'victory'
  | 'clap'
  | 'vs'

export interface Fighter2DDrawOpts {
  charId: CharacterId
  /** 地面角色中心 X（像素） */
  x: number
  /** 角色正中心 Y（像素）；腳底約在 y + 0.9 * unitPx */
  y: number
  /** 1 世界單位對應的像素尺寸 */
  unitPx: number
  facing: 1 | -1
  pose: Pose2D
  timeSec: number
  flash?: boolean
  velX?: number
  velY?: number
  hideWeapon?: boolean
}

interface LookSpec {
  hair: string
  outfit: string
  accent: string
  eye: string
  skin?: string
  bladeColor?: string
  prop?: 'katana' | 'spear' | 'orb' | 'horns' | 'ears' | 'bat' | 'rifle' | 'hat' | 'mic' | 'needle' | 'book'
  shortHair?: boolean
  bobHair?: boolean
  twintails?: boolean
  horns?: boolean
  ears?: boolean
  witchHat?: boolean
  huTaoHat?: boolean
  blindfold?: boolean
  glasses?: boolean
  scar?: boolean
  instrument?: 'guitar' | 'bass' | 'drums' | 'piano'
}

const BASE_LOOKS: Partial<Record<CharacterId, LookSpec>> = {
  reimu: { hair: '#1c1412', outfit: '#dc2626', accent: '#ffffff', eye: '#ef4444', prop: 'spear', bladeColor: '#fef08a' },
  marisa: { hair: '#fde047', outfit: '#111827', accent: '#facc15', eye: '#f59e0b', witchHat: true, prop: 'spear', bladeColor: '#fef08a' },
  seija: { hair: '#1e1b4b', outfit: '#be123c', accent: '#f8fafc', eye: '#ef4444', horns: true, shortHair: true, prop: 'katana', bladeColor: '#f8fafc' },
  youmu: { hair: '#e2e8f0', outfit: '#0f766e', accent: '#34d399', eye: '#10b981', bobHair: true, prop: 'katana', bladeColor: '#a7f3d0' },
  ryu: { hair: '#1c1917', outfit: '#f8fafc', accent: '#dc2626', eye: '#451a03', shortHair: true },
  chunli: { hair: '#292524', outfit: '#2563eb', accent: '#fde047', eye: '#1e3a8a', twintails: true },
  yugi: { hair: '#18181b', outfit: '#312e81', accent: '#fde047', eye: '#a855f7', prop: 'orb' },
  kaiba: { hair: '#78350f', outfit: '#f8fafc', accent: '#38bdf8', eye: '#38bdf8', shortHair: true, prop: 'orb' },
  arisa: { hair: '#fde047', outfit: '#059669', accent: '#6ee7b7', eye: '#10b981', prop: 'spear', bladeColor: '#6ee7b7' },
  chihiro: { hair: '#09090b', outfit: '#18181b', accent: '#ef4444', eye: '#ef4444', shortHair: true, scar: true, prop: 'katana', bladeColor: '#09090b' },
  ichi: { hair: '#111827', outfit: '#1e3a8a', accent: '#38bdf8', eye: '#38bdf8', shortHair: true, witchHat: true, prop: 'orb' },
  ruri: { hair: '#1e3a8a', outfit: '#111827', accent: '#fef3c7', eye: '#ef4444', horns: true, bobHair: true, prop: 'orb' },
  nona: { hair: '#e9d5ff', outfit: '#3b0764', accent: '#e879f9', eye: '#a855f7', bobHair: true, prop: 'orb' },
  gojo: { hair: '#f8fafc', outfit: '#111827', accent: '#38bdf8', eye: '#38bdf8', blindfold: true, shortHair: true, prop: 'orb' },
  deku: { hair: '#15803d', outfit: '#14532d', accent: '#4ade80', eye: '#22c55e', shortHair: true },
  yodaka: { hair: '#334155', outfit: '#09090b', accent: '#38bdf8', eye: '#94a3b8', shortHair: true, prop: 'katana', bladeColor: '#38bdf8' },
  saki: { hair: '#fb7185', outfit: '#be123c', accent: '#fde047', eye: '#f43f5e' },
  spe: { hair: '#78350f', outfit: '#f8fafc', accent: '#c084fc', eye: '#a855f7', ears: true },
  suzuka: { hair: '#f97316', outfit: '#22c55e', accent: '#ffffff', eye: '#10b981', ears: true },
  kaoruko: { hair: '#1e1b2e', outfit: '#831843', accent: '#f9a8d4', eye: '#a855f7' },
  stelle: { hair: '#94a3b8', outfit: '#1e293b', accent: '#facc15', eye: '#eab308', prop: 'bat', bladeColor: '#e2e8f0' },
  lumine: { hair: '#fde047', outfit: '#f8fafc', accent: '#5eead4', eye: '#facc15', bobHair: true, prop: 'katana', bladeColor: '#fef08a' },
  miyabi: { hair: '#18181b', outfit: '#0f172a', accent: '#22d3ee', eye: '#ef4444', ears: true, prop: 'katana', bladeColor: '#67e8f9' },
  rover: { hair: '#09090b', outfit: '#334155', accent: '#facc15', eye: '#eab308', shortHair: true, prop: 'katana', bladeColor: '#fde047' },
  rapi: { hair: '#9a3412', outfit: '#27272a', accent: '#ef4444', eye: '#ef4444', prop: 'rifle' },
  akira: { hair: '#f472b6', outfit: '#1e3a8a', accent: '#fbcfe8', eye: '#ec4899', bobHair: true },
  kotone: { hair: '#facc15', outfit: '#f59e0b', accent: '#fef08a', eye: '#38bdf8', twintails: true, prop: 'mic' },
  hutao: { hair: '#3f2318', outfit: '#18181b', accent: '#ef4444', eye: '#ef4444', twintails: true, huTaoHat: true, prop: 'spear', bladeColor: '#f97316' },
  firefly: { hair: '#cbd5e1', outfit: '#0f766e', accent: '#f97316', eye: '#38bdf8', bobHair: true, prop: 'katana', bladeColor: '#34d399' },
  ellen: { hair: '#09090b', outfit: '#18181b', accent: '#ef4444', eye: '#ef4444', shortHair: true, prop: 'spear', bladeColor: '#93c5fd' },
  jinhsi: { hair: '#f8fafc', outfit: '#334155', accent: '#fde047', eye: '#eab308', horns: true, prop: 'katana', bladeColor: '#fef08a' },
  anis: { hair: '#facc15', outfit: '#27272a', accent: '#fb923c', eye: '#f59e0b', bobHair: true, prop: 'rifle' },
  erika: { hair: '#1e293b', outfit: '#312e81', accent: '#facc15', eye: '#818cf8', prop: 'katana', bladeColor: '#e2e8f0' },
  bocchi: { hair: '#f472b6', outfit: '#f472b6', accent: '#38bdf8', eye: '#38bdf8', instrument: 'guitar' },
  nijika: { hair: '#facc15', outfit: '#fbbf24', accent: '#ef4444', eye: '#ef4444', instrument: 'drums' },
  ryo: { hair: '#2563eb', outfit: '#1e3a8a', accent: '#facc15', eye: '#facc15', bobHair: true, instrument: 'bass' },
  kita: { hair: '#ef4444', outfit: '#dc2626', accent: '#fde047', eye: '#22c55e', instrument: 'guitar' },
  kikuri: { hair: '#c084fc', outfit: '#4c1d95', accent: '#f9a8d4', eye: '#f43f5e', instrument: 'bass' },
  tomori: { hair: '#94a3b8', outfit: '#334155', accent: '#38bdf8', eye: '#94a3b8', bobHair: true, prop: 'mic' },
  anon: { hair: '#fb7185', outfit: '#334155', accent: '#f472b6', eye: '#22c55e', instrument: 'guitar' },
  rana: { hair: '#d9f99d', outfit: '#15803d', accent: '#facc15', eye: '#22c55e', instrument: 'guitar' },
  soyo: { hair: '#a16207', outfit: '#334155', accent: '#fde047', eye: '#38bdf8', instrument: 'bass' },
  taki: { hair: '#1e293b', outfit: '#111827', accent: '#a855f7', eye: '#a855f7', instrument: 'drums' },
  uika: { hair: '#fef08a', outfit: '#3b0764', accent: '#fbbf24', eye: '#f59e0b', instrument: 'guitar' },
  mutsumi: { hair: '#86efac', outfit: '#1e1b4b', accent: '#4ade80', eye: '#facc15', bobHair: true, instrument: 'guitar' },
  umiri: { hair: '#1e293b', outfit: '#1e1b4b', accent: '#38bdf8', eye: '#38bdf8', instrument: 'bass' },
  nyamu: { hair: '#c026d3', outfit: '#4c0519', accent: '#f472b6', eye: '#f472b6', instrument: 'drums' },
  sakiko: { hair: '#7dd3fc', outfit: '#1e3a8a', accent: '#fbbf24', eye: '#fde047', instrument: 'piano' },
}

const PARTNER_LOOK_CACHE: Record<string, LookSpec> = {}
for (const p of PARTNERS) {
  PARTNER_LOOK_CACHE[p.id] = {
    hair: p.preset.hair,
    outfit: p.preset.body,
    accent: p.preset.accent,
    eye: p.portrait.eye,
    bladeColor: p.preset.bladeColor,
    prop: p.preset.prop,
    shortHair: p.preset.shortHair ?? p.portrait.shortHair,
    twintails: p.preset.twintails ?? p.portrait.twintails,
    bobHair: p.portrait.bobHair,
    horns: p.portrait.horns || p.preset.prop === 'horns',
    ears: p.portrait.ears || p.preset.prop === 'ears',
    witchHat: p.portrait.witchHat,
    blindfold: p.portrait.blindfold,
    glasses: p.portrait.glasses,
    scar: p.portrait.scar,
  }
}

function lookOf(id: CharacterId): LookSpec {
  const base = BASE_LOOKS[id]
  const partner = PARTNER_LOOK_CACHE[id]
  if (base && partner) return { ...partner, ...base }
  if (base) return base
  if (partner) return partner
  const col = CHARACTERS[id]?.color ?? '#94a3b8'
  return { hair: '#1e293b', outfit: col, accent: '#fde047', eye: '#ffffff' }
}

const rrect = (g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) => {
  const rad = Math.min(r, w * 0.5, h * 0.5)
  g.beginPath()
  g.moveTo(x + rad, y)
  g.lineTo(x + w - rad, y)
  g.quadraticCurveTo(x + w, y, x + w, y + rad)
  g.lineTo(x + w, y + h - rad)
  g.quadraticCurveTo(x + w, y + h, x + w - rad, y + h)
  g.lineTo(x + rad, y + h)
  g.quadraticCurveTo(x, y + h, x, y + h - rad)
  g.lineTo(x, y + rad)
  g.quadraticCurveTo(x, y, x + rad, y)
  g.closePath()
}

function drawWeaponProp(
  g: CanvasRenderingContext2D,
  prop: LookSpec['prop'] | undefined,
  bladeCol: string,
  accent: string,
  u: number,
  swingAng: number,
  instrument?: LookSpec['instrument'],
) {
  if (instrument) {
    g.save()
    g.rotate(swingAng * 0.4 - 0.35)
    if (instrument === 'guitar' || instrument === 'bass') {
      const neckL = instrument === 'bass' ? u * 0.92 : u * 0.78
      g.fillStyle = instrument === 'bass' ? '#1e3a8a' : '#f43f5e'
      g.beginPath(); g.ellipse(0, 0, u * 0.28, u * 0.2, 0, 0, Math.PI * 2); g.fill()
      g.fillStyle = '#fef3c7'
      g.fillRect(0, -u * 0.05, neckL, u * 0.1)
      g.fillStyle = '#111827'
      g.fillRect(neckL, -u * 0.08, u * 0.16, u * 0.16)
    } else if (instrument === 'drums') {
      g.strokeStyle = '#fde68a'
      g.lineWidth = Math.max(2, u * 0.06)
      g.beginPath(); g.moveTo(-u * 0.1, 0); g.lineTo(u * 0.55, -u * 0.35); g.stroke()
      g.beginPath(); g.moveTo(-u * 0.1, u * 0.12); g.lineTo(u * 0.55, u * 0.25); g.stroke()
    } else {
      // piano keytar
      g.fillStyle = '#1e293b'
      g.fillRect(-u * 0.25, -u * 0.14, u * 0.85, u * 0.26)
      g.fillStyle = '#ffffff'
      for (let i = 0; i < 6; i++) g.fillRect(-u * 0.2 + i * u * 0.13, -u * 0.1, u * 0.1, u * 0.18)
    }
    g.restore()
    return
  }
  if (!prop) return
  g.save()
  g.rotate(swingAng)
  if (prop === 'katana' || prop === 'needle') {
    g.fillStyle = '#27272a'
    g.fillRect(-u * 0.08, -u * 0.04, u * 0.22, u * 0.08)
    g.fillStyle = accent
    g.fillRect(u * 0.12, -u * 0.1, u * 0.06, u * 0.2)
    g.fillStyle = bladeCol
    g.beginPath()
    g.moveTo(u * 0.18, -u * 0.05)
    g.lineTo(u * (prop === 'needle' ? 1.15 : 1.02), -u * 0.02)
    g.lineTo(u * 0.18, u * 0.05)
    g.closePath()
    g.fill()
  } else if (prop === 'spear') {
    g.fillStyle = '#78350f'
    g.fillRect(-u * 0.35, -u * 0.035, u * 1.15, u * 0.07)
    g.fillStyle = bladeCol
    g.beginPath()
    g.moveTo(u * 0.78, -u * 0.11)
    g.lineTo(u * 1.2, 0)
    g.lineTo(u * 0.78, u * 0.11)
    g.closePath()
    g.fill()
  } else if (prop === 'bat') {
    g.fillStyle = '#64748b'
    g.beginPath()
    g.moveTo(0, -u * 0.03)
    g.lineTo(u * 0.92, -u * 0.09)
    g.lineTo(u * 0.92, u * 0.09)
    g.lineTo(0, u * 0.03)
    g.closePath()
    g.fill()
  } else if (prop === 'rifle') {
    g.fillStyle = '#334155'
    g.fillRect(-u * 0.05, -u * 0.08, u * 0.78, u * 0.15)
    g.fillStyle = '#0f172a'
    g.fillRect(u * 0.08, u * 0.05, u * 0.16, u * 0.18)
    g.fillStyle = accent
    g.fillRect(u * 0.65, -u * 0.06, u * 0.16, u * 0.08)
  } else if (prop === 'orb') {
    g.fillStyle = accent
    g.beginPath(); g.arc(u * 0.28, 0, u * 0.18, 0, Math.PI * 2); g.fill()
    g.fillStyle = '#ffffff'
    g.beginPath(); g.arc(u * 0.24, -u * 0.04, u * 0.07, 0, Math.PI * 2); g.fill()
  } else if (prop === 'mic') {
    g.fillStyle = '#18181b'
    g.fillRect(0, -u * 0.035, u * 0.24, u * 0.07)
    g.fillStyle = '#e2e8f0'
    g.beginPath(); g.arc(u * 0.28, 0, u * 0.09, 0, Math.PI * 2); g.fill()
  } else if (prop === 'book') {
    g.fillStyle = accent
    g.fillRect(0, -u * 0.14, u * 0.26, u * 0.3)
    g.fillStyle = '#fef3c7'
    g.fillRect(u * 0.04, -u * 0.1, u * 0.18, u * 0.22)
  }
  g.restore()
}

function drawMascot2D(g: CanvasRenderingContext2D, id: CharacterId, u: number, t: number, pose: Pose2D, swing: number): boolean {
  const c = CHARACTERS[id]?.color ?? '#facc15'
  if (id === 'tetro' || id === 'mino') {
    const cell = u * 0.36
    const cells: [number, number][] = id === 'tetro'
      ? [[-1, 0], [0, 0], [1, 0], [0, -1]]
      : [[-0.5, -0.5], [0.5, -0.5], [-0.5, 0.5], [0.5, 0.5]]
    for (const [cx, cy] of cells) {
      g.fillStyle = c
      g.fillRect(cx * cell - cell * 0.48, cy * cell - cell * 0.48, cell * 0.96, cell * 0.96)
      g.strokeStyle = '#ffffffaa'
      g.lineWidth = Math.max(1.5, u * 0.04)
      g.strokeRect(cx * cell - cell * 0.48, cy * cell - cell * 0.48, cell * 0.96, cell * 0.96)
    }
    g.fillStyle = '#09090b'
    g.fillRect(u * 0.06, -cell * 0.65, u * 0.09, u * 0.13)
    g.fillRect(u * 0.24, -cell * 0.65, u * 0.09, u * 0.13)
    return true
  }
  if (id === 'pacman') {
    const chomp = pose === 'attack' ? 0.68 : 0.18 + Math.abs(Math.sin(t * 9)) * 0.4
    g.fillStyle = '#facc15'
    g.beginPath()
    g.moveTo(0, 0)
    g.arc(0, 0, u * 0.68, chomp, Math.PI * 2 - chomp)
    g.closePath()
    g.fill()
    g.fillStyle = '#111827'
    g.beginPath(); g.arc(u * 0.15, -u * 0.34, u * 0.09, 0, Math.PI * 2); g.fill()
    return true
  }
  if (id === 'blinky') {
    g.fillStyle = '#ef4444'
    g.beginPath()
    g.arc(0, -u * 0.12, u * 0.56, Math.PI, 0)
    g.lineTo(u * 0.56, u * 0.58)
    for (let i = 3; i >= -3; i--) g.lineTo((i / 3) * u * 0.56, u * (0.48 + (i % 2 === 0 ? 0.14 : -0.02)))
    g.closePath()
    g.fill()
    for (const ex of [-u * 0.05, u * 0.25]) {
      g.fillStyle = '#ffffff'
      g.beginPath(); g.ellipse(ex, -u * 0.18, u * 0.14, u * 0.18, 0, 0, Math.PI * 2); g.fill()
      g.fillStyle = '#2563eb'
      g.beginPath(); g.arc(ex + u * 0.05, -u * 0.18, u * 0.07, 0, Math.PI * 2); g.fill()
    }
    return true
  }
  if (id === 'mario' || id === 'luigi') {
    const main = id === 'mario' ? '#ef4444' : '#22c55e'
    g.fillStyle = '#2563eb'
    rrect(g, -u * 0.32, -u * 0.08, u * 0.64, u * 0.66, u * 0.12); g.fill()
    g.fillStyle = main
    g.fillRect(-u * 0.36, -u * 0.08, u * 0.72, u * 0.22)
    g.fillStyle = '#f5c58b'
    g.beginPath(); g.arc(0, -u * 0.42, u * 0.34, 0, Math.PI * 2); g.fill()
    g.fillStyle = main
    g.beginPath(); g.arc(0, -u * 0.46, u * 0.37, Math.PI, 0); g.fill()
    g.fillRect(0, -u * 0.52, u * 0.46, u * 0.12)
    g.fillStyle = '#ffffff'
    g.beginPath(); g.arc(u * 0.08, -u * 0.62, u * 0.12, 0, Math.PI * 2); g.fill()
    g.fillStyle = '#292524'
    g.beginPath(); g.ellipse(u * 0.16, -u * 0.26, u * 0.18, u * 0.06, 0, 0, Math.PI * 2); g.fill()
    g.fillStyle = '#1e293b'
    g.beginPath(); g.arc(u * 0.18, -u * 0.4, u * 0.055, 0, Math.PI * 2); g.fill()
    g.fillStyle = '#78350f'
    g.fillRect(-u * 0.28, u * 0.56, u * 0.22, u * 0.16)
    g.fillRect(u * 0.06, u * 0.56, u * 0.22, u * 0.16)
    return true
  }
  if (id === 'invader' || id === 'ufo') {
    if (id === 'ufo') {
      g.fillStyle = '#fca5a5'
      g.beginPath(); g.arc(0, -u * 0.12, u * 0.36, Math.PI, 0); g.fill()
      g.fillStyle = '#dc2626'
      g.beginPath(); g.ellipse(0, u * 0.02, u * 0.78, u * 0.26, 0, 0, Math.PI * 2); g.fill()
      g.fillStyle = '#fde047'
      for (let i = -2; i <= 2; i++) { g.beginPath(); g.arc(i * u * 0.26, u * 0.02, u * 0.07, 0, Math.PI * 2); g.fill() }
      return true
    }
    const px = u * 0.12
    const rows = ['..#...#..', '...#.#...', '..#####..', '.##.#.##.', '#########', '#.#####.#', '#.#...#.#', '..##.##..']
    g.fillStyle = '#22c55e'
    rows.forEach((row, r) => {
      for (let k = 0; k < row.length; k++) if (row[k] === '#') g.fillRect((k - 4.5) * px, (r - 4) * px, px * 0.96, px * 0.96)
    })
    return true
  }
  if (id === 'bomber' || id === 'blackbomber') {
    const blk = id === 'blackbomber'
    g.fillStyle = blk ? '#27272a' : '#f8fafc'
    g.beginPath(); g.ellipse(0, u * 0.18, u * 0.34, u * 0.38, 0, 0, Math.PI * 2); g.fill()
    g.beginPath(); g.arc(0, -u * 0.36, u * 0.38, 0, Math.PI * 2); g.fill()
    g.fillStyle = blk ? '#fde047' : '#f472b6'
    g.beginPath(); g.moveTo(0, -u * 0.72); g.lineTo(0, -u * 0.92); g.stroke()
    g.beginPath(); g.arc(0, -u * 0.94, u * 0.1, 0, Math.PI * 2); g.fill()
    g.fillStyle = '#1e293b'
    rrect(g, -u * 0.18, -u * 0.48, u * 0.48, u * 0.24, u * 0.08); g.fill()
    g.fillStyle = '#111827'
    g.beginPath(); g.arc(u * 0.02, -u * 0.36, u * 0.045, 0, Math.PI * 2); g.fill()
    g.beginPath(); g.arc(u * 0.18, -u * 0.36, u * 0.045, 0, Math.PI * 2); g.fill()
    // bomb in hand
    g.fillStyle = '#09090b'
    g.beginPath(); g.arc(u * 0.48, u * 0.08 - Math.abs(swing) * u * 0.2, u * 0.2, 0, Math.PI * 2); g.fill()
    g.fillStyle = '#f97316'
    g.beginPath(); g.arc(u * 0.52, -u * 0.16 - Math.abs(swing) * u * 0.2, u * 0.07, 0, Math.PI * 2); g.fill()
    return true
  }
  if (id === 'snake' || id === 'viper') {
    const bodyCol = id === 'viper' ? '#a855f7' : '#22c55e'
    g.strokeStyle = bodyCol
    g.lineWidth = u * 0.28
    g.lineCap = 'round'
    g.beginPath()
    g.moveTo(-u * 0.55, u * 0.45)
    g.bezierCurveTo(-u * 0.25, u * 0.1, u * 0.1, u * 0.5, u * 0.22, -u * 0.28)
    g.stroke()
    g.fillStyle = bodyCol
    g.beginPath(); g.ellipse(u * 0.28, -u * 0.34, u * 0.26, u * 0.19, 0, 0, Math.PI * 2); g.fill()
    g.fillStyle = '#fde047'
    g.beginPath(); g.arc(u * 0.38, -u * 0.38, u * 0.06, 0, Math.PI * 2); g.fill()
    g.strokeStyle = '#ef4444'; g.lineWidth = Math.max(1.5, u * 0.04)
    g.beginPath(); g.moveTo(u * 0.52, -u * 0.32); g.lineTo(u * 0.72, -u * 0.26); g.stroke()
    return true
  }
  if (id === 'frogger' || id === 'ladyfrog') {
    const col = id === 'ladyfrog' ? '#ec4899' : '#22c55e'
    g.fillStyle = col
    g.beginPath(); g.ellipse(0, u * 0.12, u * 0.46, u * 0.44, 0, 0, Math.PI * 2); g.fill()
    g.fillStyle = '#fef08a'
    g.beginPath(); g.ellipse(u * 0.08, u * 0.2, u * 0.28, u * 0.28, 0, 0, Math.PI * 2); g.fill()
    for (const ex of [-u * 0.14, u * 0.2]) {
      g.fillStyle = '#ffffff'; g.beginPath(); g.arc(ex, -u * 0.36, u * 0.16, 0, Math.PI * 2); g.fill()
      g.fillStyle = '#09090b'; g.beginPath(); g.arc(ex + u * 0.05, -u * 0.36, u * 0.07, 0, Math.PI * 2); g.fill()
    }
    if (id === 'ladyfrog') {
      g.fillStyle = '#fde047'; g.beginPath(); g.arc(-u * 0.06, -u * 0.56, u * 0.12, 0, Math.PI * 2); g.fill()
    }
    return true
  }
  if (id === 'kong' || id === 'diddy') {
    const big = id === 'kong'
    const s = big ? 1.15 : 0.85
    g.fillStyle = big ? '#78350f' : '#92400e'
    g.beginPath(); g.ellipse(0, u * 0.12 * s, u * 0.48 * s, u * 0.52 * s, 0, 0, Math.PI * 2); g.fill()
    g.beginPath(); g.arc(0, -u * 0.42 * s, u * 0.36 * s, 0, Math.PI * 2); g.fill()
    g.fillStyle = '#f5c58b'
    g.beginPath(); g.ellipse(u * 0.1 * s, -u * 0.35 * s, u * 0.24 * s, u * 0.19 * s, 0, 0, Math.PI * 2); g.fill()
    g.fillStyle = '#ef4444'
    if (big) g.fillRect(u * 0.06, -u * 0.05, u * 0.14, u * 0.42)
    else g.fillRect(-u * 0.28, -u * 0.65, u * 0.66, u * 0.18)
    g.fillStyle = '#09090b'; g.beginPath(); g.arc(u * 0.16 * s, -u * 0.46 * s, u * 0.055, 0, Math.PI * 2); g.fill()
    return true
  }
  if (id === 'pong' || id === 'paddle' || id === 'vaus') {
    g.fillStyle = id === 'vaus' ? '#38bdf8' : id === 'paddle' ? '#f472b6' : '#f8fafc'
    rrect(g, -u * 0.18, -u * 0.72, u * 0.36, u * 1.44, u * 0.12); g.fill()
    g.fillStyle = '#00f0f0'
    g.beginPath(); g.arc(u * 0.42, Math.sin(t * 5) * u * 0.25, u * 0.14, 0, Math.PI * 2); g.fill()
    return true
  }
  if (id === 'omnom' || id === 'omnelle') {
    const fCol = id === 'omnelle' ? '#f472b6' : '#84cc16'
    g.fillStyle = fCol
    g.beginPath(); g.arc(0, 0, u * 0.56, 0, Math.PI * 2); g.fill()
    g.strokeStyle = fCol; g.lineWidth = u * 0.09
    g.beginPath(); g.moveTo(0, -u * 0.54); g.quadraticCurveTo(u * 0.14, -u * 0.78, u * 0.22, -u * 0.72); g.stroke()
    g.fillStyle = '#ffffff'
    g.beginPath(); g.arc(-u * 0.08, -u * 0.14, u * 0.16, 0, Math.PI * 2); g.fill()
    g.beginPath(); g.arc(u * 0.24, -u * 0.14, u * 0.16, 0, Math.PI * 2); g.fill()
    g.fillStyle = '#09090b'
    g.beginPath(); g.arc(-u * 0.04, -u * 0.14, u * 0.07, 0, Math.PI * 2); g.fill()
    g.beginPath(); g.arc(u * 0.28, -u * 0.14, u * 0.07, 0, Math.PI * 2); g.fill()
    g.fillStyle = '#991b1b'
    g.beginPath(); g.arc(u * 0.1, u * 0.16, u * 0.24, 0, Math.PI); g.fill()
    return true
  }
  if (id === 'tom' || id === 'ben') {
    g.fillStyle = id === 'tom' ? '#64748b' : '#b45309'
    g.beginPath(); g.ellipse(0, u * 0.18, u * 0.34, u * 0.44, 0, 0, Math.PI * 2); g.fill()
    g.beginPath(); g.arc(0, -u * 0.38, u * 0.34, 0, Math.PI * 2); g.fill()
    g.beginPath(); g.moveTo(-u * 0.28, -u * 0.56); g.lineTo(-u * 0.1, -u * 0.9); g.lineTo(u * 0.02, -u * 0.65); g.closePath(); g.fill()
    g.beginPath(); g.moveTo(u * 0.05, -u * 0.65); g.lineTo(u * 0.22, -u * 0.9); g.lineTo(u * 0.3, -u * 0.56); g.closePath(); g.fill()
    g.fillStyle = '#fde047'; g.beginPath(); g.arc(u * 0.14, -u * 0.42, u * 0.08, 0, Math.PI * 2); g.fill()
    g.fillStyle = '#09090b'; g.beginPath(); g.arc(u * 0.16, -u * 0.42, u * 0.04, 0, Math.PI * 2); g.fill()
    return true
  }
  if (id === 'crossy' || id === 'ducky') {
    g.fillStyle = id === 'ducky' ? '#facc15' : '#ffffff'
    rrect(g, -u * 0.34, -u * 0.52, u * 0.68, u * 0.95, u * 0.1); g.fill()
    g.fillStyle = id === 'ducky' ? '#fb923c' : '#ef4444'
    g.fillRect(u * 0.28, -u * 0.3, u * 0.28, u * 0.18)
    if (id === 'crossy') {
      g.fillStyle = '#ef4444'
      g.fillRect(-u * 0.12, -u * 0.72, u * 0.24, u * 0.22)
    }
    g.fillStyle = '#09090b'; g.fillRect(u * 0.12, -u * 0.4, u * 0.08, u * 0.08)
    return true
  }
  if (id === 'red' || id === 'chuck' || id === 'pig') {
    if (id === 'chuck') {
      g.fillStyle = '#facc15'
      g.beginPath(); g.moveTo(-u * 0.55, u * 0.48); g.lineTo(0, -u * 0.75); g.lineTo(u * 0.55, u * 0.48); g.closePath(); g.fill()
      g.fillStyle = '#f97316'; g.beginPath(); g.moveTo(u * 0.22, -u * 0.12); g.lineTo(u * 0.62, 0); g.lineTo(u * 0.22, u * 0.1); g.closePath(); g.fill()
    } else if (id === 'pig') {
      g.fillStyle = '#4ade80'
      g.beginPath(); g.arc(0, 0, u * 0.56, 0, Math.PI * 2); g.fill()
      g.fillStyle = '#86efac'
      g.beginPath(); g.ellipse(u * 0.18, u * 0.06, u * 0.22, u * 0.16, 0, 0, Math.PI * 2); g.fill()
      g.fillStyle = '#14532d'
      g.beginPath(); g.arc(u * 0.12, u * 0.06, u * 0.045, 0, Math.PI * 2); g.fill()
      g.beginPath(); g.arc(u * 0.24, u * 0.06, u * 0.045, 0, Math.PI * 2); g.fill()
    } else {
      g.fillStyle = '#dc2626'
      g.beginPath(); g.arc(0, u * 0.04, u * 0.54, 0, Math.PI * 2); g.fill()
      g.fillStyle = '#f97316'; g.beginPath(); g.moveTo(u * 0.22, -u * 0.04); g.lineTo(u * 0.62, u * 0.08); g.lineTo(u * 0.22, u * 0.2); g.closePath(); g.fill()
    }
    g.fillStyle = '#ffffff'; g.beginPath(); g.arc(u * 0.18, -u * 0.18, u * 0.11, 0, Math.PI * 2); g.fill()
    g.fillStyle = '#09090b'; g.beginPath(); g.arc(u * 0.22, -u * 0.18, u * 0.055, 0, Math.PI * 2); g.fill()
    return true
  }
  if (id === 'steve' || id === 'creeper') {
    if (id === 'creeper') {
      g.fillStyle = '#22c55e'
      g.fillRect(-u * 0.28, -u * 0.22, u * 0.56, u * 0.72)
      g.fillRect(-u * 0.34, -u * 0.76, u * 0.68, u * 0.54)
      g.fillStyle = '#09090b'
      g.fillRect(-u * 0.18, -u * 0.62, u * 0.14, u * 0.14)
      g.fillRect(u * 0.08, -u * 0.62, u * 0.14, u * 0.14)
      g.fillRect(-u * 0.08, -u * 0.44, u * 0.22, u * 0.18)
      return true
    }
    g.fillStyle = '#1e3a8a'; g.fillRect(-u * 0.24, u * 0.25, u * 0.48, u * 0.5)
    g.fillStyle = '#06b6d4'; g.fillRect(-u * 0.28, -u * 0.26, u * 0.56, u * 0.52)
    g.fillStyle = '#f5c58b'; g.fillRect(-u * 0.28, -u * 0.78, u * 0.56, u * 0.52)
    g.fillStyle = '#451a03'; g.fillRect(-u * 0.28, -u * 0.78, u * 0.56, u * 0.16)
    g.fillStyle = '#38bdf8'
    g.save(); g.translate(u * 0.26, -u * 0.05); g.rotate(swing - 0.5); g.fillRect(0, -u * 0.07, u * 0.85, u * 0.14); g.restore()
    return true
  }
  if (id === 'duo') {
    g.fillStyle = '#58cc02'
    rrect(g, -u * 0.46, -u * 0.56, u * 0.92, u * 1.08, u * 0.36); g.fill()
    g.fillStyle = '#89e219'
    g.beginPath(); g.ellipse(0, u * 0.16, u * 0.32, u * 0.26, 0, 0, Math.PI * 2); g.fill()
    g.fillStyle = '#ffffff'
    g.beginPath(); g.arc(-u * 0.12, -u * 0.18, u * 0.18, 0, Math.PI * 2); g.fill()
    g.beginPath(); g.arc(u * 0.22, -u * 0.18, u * 0.18, 0, Math.PI * 2); g.fill()
    g.fillStyle = '#09090b'
    g.beginPath(); g.arc(-u * 0.08, -u * 0.18, u * 0.08, 0, Math.PI * 2); g.fill()
    g.beginPath(); g.arc(u * 0.26, -u * 0.18, u * 0.08, 0, Math.PI * 2); g.fill()
    g.fillStyle = '#fbbf24'; g.beginPath(); g.moveTo(0, -u * 0.05); g.lineTo(u * 0.16, -u * 0.05); g.lineTo(u * 0.08, u * 0.1); g.closePath(); g.fill()
    return true
  }
  if (id === 'chatgpt' || id === 'claude' || id === 'gemini' || id === 'grok') {
    g.fillStyle = c
    g.beginPath(); g.arc(0, 0, u * 0.54, 0, Math.PI * 2); g.fill()
    g.strokeStyle = '#ffffff'
    g.lineWidth = Math.max(2, u * 0.07)
    g.beginPath(); g.arc(0, 0, u * 0.32, t * 2, t * 2 + Math.PI * 1.4); g.stroke()
    g.fillStyle = '#ffffff'
    g.font = `900 ${Math.max(10, Math.round(u * 0.36))}px sans-serif`
    g.textAlign = 'center'; g.textBaseline = 'middle'
    g.fillText(id === 'chatgpt' ? 'AI' : id === 'claude' ? '✳' : id === 'gemini' ? '✦' : '𝕏', 0, 0)
    return true
  }
  if (id === 'chess' || id === 'xiangqi' || id === 'mahjong') {
    if (id === 'chess') {
      g.fillStyle = '#f8fafc'; g.beginPath(); g.moveTo(-u * 0.38, u * 0.6); g.lineTo(-u * 0.16, -u * 0.28); g.lineTo(u * 0.16, -u * 0.28); g.lineTo(u * 0.38, u * 0.6); g.closePath(); g.fill()
      g.beginPath(); g.arc(0, -u * 0.44, u * 0.24, 0, Math.PI * 2); g.fill()
      g.fillStyle = '#facc15'; g.fillRect(-u * 0.18, -u * 0.72, u * 0.36, u * 0.12)
    } else if (id === 'xiangqi') {
      g.fillStyle = '#d97706'; g.beginPath(); g.arc(0, 0, u * 0.58, 0, Math.PI * 2); g.fill()
      g.strokeStyle = '#ef4444'; g.lineWidth = 3; g.stroke()
      g.fillStyle = '#ef4444'; g.font = `900 ${Math.round(u * 0.48)}px serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('帥', 0, 0)
    } else {
      g.fillStyle = '#f8fafc'; rrect(g, -u * 0.4, -u * 0.58, u * 0.8, u * 1.16, u * 0.08); g.fill()
      g.strokeStyle = '#16a34a'; g.lineWidth = 2.5; g.stroke()
      g.fillStyle = '#16a34a'; g.font = `900 ${Math.round(u * 0.52)}px serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('發', 0, 0)
    }
    return true
  }
  if (id === 'spongebob' || id === 'patrick' || id === 'minion' || id === 'rayman') {
    if (id === 'spongebob') {
      g.fillStyle = '#fde047'; rrect(g, -u * 0.44, -u * 0.58, u * 0.88, u * 0.92, u * 0.08); g.fill()
      g.fillStyle = '#78350f'; g.fillRect(-u * 0.44, u * 0.2, u * 0.88, u * 0.26)
      g.fillStyle = '#ef4444'; g.fillRect(-u * 0.07, u * 0.16, u * 0.14, u * 0.22)
      g.fillStyle = '#ffffff'; g.beginPath(); g.arc(-u * 0.12, -u * 0.22, u * 0.14, 0, Math.PI * 2); g.fill(); g.beginPath(); g.arc(u * 0.18, -u * 0.22, u * 0.14, 0, Math.PI * 2); g.fill()
      g.fillStyle = '#38bdf8'; g.beginPath(); g.arc(-u * 0.1, -u * 0.22, u * 0.065, 0, Math.PI * 2); g.fill(); g.beginPath(); g.arc(u * 0.2, -u * 0.22, u * 0.065, 0, Math.PI * 2); g.fill()
    } else if (id === 'patrick') {
      g.fillStyle = '#f472b6'
      g.beginPath(); g.moveTo(0, -u * 0.78); g.lineTo(u * 0.46, u * 0.62); g.lineTo(-u * 0.5, -u * 0.1); g.lineTo(u * 0.5, -u * 0.1); g.lineTo(-u * 0.46, u * 0.62); g.closePath(); g.fill()
      g.fillStyle = '#a3e635'; g.fillRect(-u * 0.34, u * 0.18, u * 0.68, u * 0.26)
    } else if (id === 'minion') {
      g.fillStyle = '#facc15'; rrect(g, -u * 0.34, -u * 0.62, u * 0.68, u * 1.12, u * 0.34); g.fill()
      g.fillStyle = '#1d4ed8'; g.fillRect(-u * 0.34, u * 0.06, u * 0.68, u * 0.44)
      g.fillStyle = '#94a3b8'; g.beginPath(); g.arc(u * 0.08, -u * 0.24, u * 0.18, 0, Math.PI * 2); g.fill()
      g.fillStyle = '#ffffff'; g.beginPath(); g.arc(u * 0.08, -u * 0.24, u * 0.12, 0, Math.PI * 2); g.fill()
      g.fillStyle = '#451a03'; g.beginPath(); g.arc(u * 0.1, -u * 0.24, u * 0.055, 0, Math.PI * 2); g.fill()
    } else {
      g.fillStyle = '#7c3aed'; g.beginPath(); g.ellipse(0, u * 0.08, u * 0.34, u * 0.38, 0, 0, Math.PI * 2); g.fill()
      g.fillStyle = '#fde68a'; g.beginPath(); g.arc(0, -u * 0.48, u * 0.28, 0, Math.PI * 2); g.fill()
      g.fillStyle = '#ffffff'; g.beginPath(); g.arc(u * 0.46, u * 0.05, u * 0.16, 0, Math.PI * 2); g.fill()
      g.fillStyle = '#facc15'; g.fillRect(-u * 0.34, u * 0.56, u * 0.24, u * 0.16); g.fillRect(u * 0.1, u * 0.56, u * 0.24, u * 0.16)
    }
    return true
  }
  if (id === 'hkKnight' || id === 'hornet' || id === 'penitent') {
    if (id === 'hkKnight') {
      g.fillStyle = '#1e293b'; g.beginPath(); g.moveTo(-u * 0.32, u * 0.62); g.lineTo(-u * 0.22, -u * 0.06); g.lineTo(u * 0.22, -u * 0.06); g.lineTo(u * 0.32, u * 0.62); g.closePath(); g.fill()
      g.fillStyle = '#f8fafc'
      rrect(g, -u * 0.26, -u * 0.58, u * 0.52, u * 0.52, u * 0.18); g.fill()
      g.beginPath(); g.moveTo(-u * 0.2, -u * 0.52); g.lineTo(-u * 0.26, -u * 0.88); g.lineTo(-u * 0.06, -u * 0.55); g.fill()
      g.beginPath(); g.moveTo(u * 0.06, -u * 0.55); g.lineTo(u * 0.26, -u * 0.88); g.lineTo(u * 0.2, -u * 0.52); g.fill()
      g.fillStyle = '#09090b'; g.beginPath(); g.ellipse(u * 0.08, -u * 0.32, u * 0.07, u * 0.1, 0, 0, Math.PI * 2); g.fill()
      drawWeaponProp(g, 'katana', '#e2e8f0', '#94a3b8', u, swing)
    } else if (id === 'hornet') {
      g.fillStyle = '#dc2626'; g.beginPath(); g.moveTo(-u * 0.42, u * 0.64); g.lineTo(0, -u * 0.14); g.lineTo(u * 0.42, u * 0.64); g.closePath(); g.fill()
      g.fillStyle = '#f8fafc'
      g.beginPath(); g.moveTo(-u * 0.22, -u * 0.45); g.lineTo(-u * 0.28, -u * 0.92); g.lineTo(0, -u * 0.58); g.lineTo(u * 0.28, -u * 0.92); g.lineTo(u * 0.22, -u * 0.45); g.arc(0, -u * 0.3, u * 0.22, 0, Math.PI); g.closePath(); g.fill()
      g.fillStyle = '#09090b'; g.beginPath(); g.ellipse(u * 0.08, -u * 0.32, u * 0.06, u * 0.09, 0, 0, Math.PI * 2); g.fill()
      drawWeaponProp(g, 'needle', '#f8fafc', '#cbd5e1', u, swing)
    } else {
      g.fillStyle = '#78350f'; g.fillRect(-u * 0.28, -u * 0.06, u * 0.56, u * 0.68)
      g.fillStyle = '#94a3b8'; g.beginPath(); g.moveTo(-u * 0.2, -u * 0.12); g.lineTo(0, -u * 0.98); g.lineTo(u * 0.2, -u * 0.12); g.closePath(); g.fill()
      drawWeaponProp(g, 'katana', '#e2e8f0', '#fde047', u, swing)
    }
    return true
  }
  return false
}

/**
 * 繪製全角色通用的高品質 2D 向量格鬥模型（含獨立吉祥物角色與動漫人形角色）。
 */
export function drawFighter2D(g: CanvasRenderingContext2D, opts: Fighter2DDrawOpts) {
  const { charId, x, y, unitPx, facing, pose, timeSec, flash, velX = 0, velY = 0, hideWeapon = false } = opts
  const u = unitPx
  const look = lookOf(charId)
  const charColor = CHARACTERS[charId]?.color ?? look.outfit

  g.save()
  g.translate(x, y)

  // 姿態幾何參數
  let bobY = Math.sin(timeSec * 4.2) * u * 0.04
  let tilt = 0
  let scaleX = 1
  let scaleY = 1
  let legSwing = 0
  let armSwing = 0.12

  if (pose === 'run') {
    bobY = -Math.abs(Math.sin(timeSec * 15)) * u * 0.09
    tilt = 0.18
    legSwing = Math.sin(timeSec * 15) * 0.65
    armSwing = -legSwing * 0.7
  } else if (pose === 'jump') {
    bobY = 0
    tilt = Math.max(-0.22, Math.min(0.22, velY * -0.015 + velX * 0.012))
    scaleX = 0.94
    scaleY = 1.07
    legSwing = 0.35
    armSwing = -0.55
  } else if (pose === 'attack') {
    tilt = 0.24
    scaleX = 1.08
    scaleY = 0.94
    armSwing = -0.85 + Math.sin(timeSec * 28) * 0.95
  } else if (pose === 'hitstun') {
    tilt = -0.35
    bobY = Math.sin(timeSec * 36) * u * 0.05
    armSwing = -0.9
  } else if (pose === 'victory') {
    bobY = -Math.abs(Math.sin(timeSec * 4.8)) * u * 0.12
    armSwing = -0.95 + Math.sin(timeSec * 6) * 0.18
  } else if (pose === 'clap') {
    bobY = -Math.abs(Math.sin(timeSec * 7.5)) * u * 0.07
    armSwing = -0.3 + Math.sin(timeSec * 15) * 0.45
  } else if (pose === 'vs') {
    bobY = Math.sin(timeSec * 2.8) * u * 0.05
    armSwing = 0.22
  } else if (pose === 'dodge') {
    scaleX = 0.85
    scaleY = 1.12
    g.globalAlpha *= 0.65
  }

  g.translate(0, bobY)
  g.scale(facing * scaleX, scaleY)
  g.rotate(tilt)

  if (flash) {
    g.filter = 'brightness(3.2) contrast(1.4)'
  }

  if (drawMascot2D(g, charId, u, timeSec, pose, armSwing)) {
    g.restore()
    return
  }

  // ── 通用高辨識度動漫／人形 2D 角色模型 ──
  const headR = u * 0.27
  const skin = look.skin ?? '#fde4cf'

  // 背部飄動長髮（非短髮／妹妹頭）
  if (!look.shortHair) {
    g.fillStyle = look.hair
    if (look.twintails) {
      for (const sx of [-1, 1]) {
        g.save()
        g.translate(sx * u * 0.18, -u * 0.42)
        g.rotate(sx * (0.28 + Math.sin(timeSec * 5 + sx) * 0.1))
        rrect(g, -u * 0.09, 0, u * 0.18, u * 0.68, u * 0.08); g.fill()
        g.restore()
      }
    } else {
      const hairH = look.bobHair ? u * 0.56 : u * 0.88
      g.beginPath()
      g.moveTo(-headR * 1.08, -u * 0.56)
      g.lineTo(-headR * 1.26 - Math.sin(timeSec * 4) * u * 0.06, -u * 0.56 + hairH)
      g.lineTo(headR * 0.72, -u * 0.56 + hairH)
      g.lineTo(headR * 0.9, -u * 0.56)
      g.closePath()
      g.fill()
    }
  }

  // 雙腿（含跑步擺動與膝靴）
  for (let li = 0; li < 2; li++) {
    const s = li === 0 ? 1 : -1
    g.save()
    g.translate(s * u * 0.08, u * 0.22)
    g.rotate(legSwing * s)
    g.fillStyle = li === 0 ? '#18181b' : '#27272a'
    rrect(g, -u * 0.085, 0, u * 0.17, u * 0.46, u * 0.06); g.fill()
    g.fillStyle = look.accent
    rrect(g, -u * 0.09, u * 0.36, u * 0.24, u * 0.14, u * 0.05); g.fill()
    g.restore()
  }

  // 輪椅人／賽格威／老爸／購物車特殊載具底座
  if (charId === 'wheelchair' || charId === 'segway' || charId === 'dad' || charId === 'shopper') {
    g.strokeStyle = '#94a3b8'
    g.lineWidth = Math.max(2.5, u * 0.07)
    g.beginPath(); g.arc(0, u * 0.52, u * 0.32, 0, Math.PI * 2); g.stroke()
    g.fillStyle = charColor
    g.fillRect(-u * 0.34, u * 0.34, u * 0.68, u * 0.12)
  }

  // 後手
  g.save()
  g.translate(-u * 0.1, -u * 0.18)
  g.rotate(-armSwing * 0.6)
  g.fillStyle = look.outfit
  rrect(g, -u * 0.07, 0, u * 0.14, u * 0.34, u * 0.06); g.fill()
  g.restore()

  // 軀幹上衣＋披風／裙襬／領結飾品
  g.fillStyle = look.outfit
  g.beginPath()
  g.moveTo(-u * 0.22, -u * 0.22)
  g.lineTo(u * 0.22, -u * 0.22)
  g.lineTo(u * 0.29, u * 0.3)
  g.lineTo(-u * 0.29, u * 0.3)
  g.closePath()
  g.fill()
  g.fillStyle = look.accent
  g.fillRect(-u * 0.16, -u * 0.18, u * 0.32, u * 0.09)
  g.fillRect(-u * 0.27, u * 0.22, u * 0.54, u * 0.08)

  // 頭部與臉
  g.fillStyle = skin
  g.beginPath(); g.arc(0, -u * 0.48, headR, 0, Math.PI * 2); g.fill()

  // 前髮劉海
  g.fillStyle = look.hair
  g.beginPath()
  g.arc(0, -u * 0.52, headR * 1.08, Math.PI * 0.95, Math.PI * 2.05)
  g.lineTo(headR * 0.95, -u * 0.38)
  g.lineTo(u * 0.08, -u * 0.5)
  g.lineTo(-u * 0.05, -u * 0.38)
  g.lineTo(-headR * 1.05, -u * 0.42)
  g.closePath()
  g.fill()

  // 動物耳／龍角
  if (look.ears) {
    g.fillStyle = look.hair
    for (const ex of [-u * 0.12, u * 0.14]) {
      g.beginPath(); g.moveTo(ex - u * 0.08, -u * 0.68); g.lineTo(ex, -u * 1.02); g.lineTo(ex + u * 0.09, -u * 0.68); g.closePath(); g.fill()
    }
  }
  if (look.horns) {
    g.fillStyle = look.accent
    for (const hx of [-u * 0.13, u * 0.15]) {
      g.beginPath(); g.moveTo(hx - u * 0.06, -u * 0.68); g.lineTo(hx + u * 0.06, -u * 0.98); g.lineTo(hx + u * 0.08, -u * 0.66); g.closePath(); g.fill()
    }
  }

  // 專屬帽子／眼罩／大蝴蝶結
  if (charId === 'reimu') {
    g.fillStyle = '#ef4444'
    g.beginPath(); g.ellipse(-u * 0.22, -u * 0.72, u * 0.22, u * 0.12, -0.35, 0, Math.PI * 2); g.fill()
    g.beginPath(); g.ellipse(u * 0.06, -u * 0.76, u * 0.2, u * 0.11, 0.25, 0, Math.PI * 2); g.fill()
  } else if (look.witchHat || look.huTaoHat) {
    g.fillStyle = '#18181b'
    g.beginPath(); g.ellipse(0, -u * 0.68, u * 0.48, u * 0.11, 0, 0, Math.PI * 2); g.fill()
    g.beginPath()
    g.moveTo(-u * 0.26, -u * 0.68)
    g.lineTo(-u * 0.06, look.huTaoHat ? -u * 0.96 : -u * 1.15)
    g.lineTo(u * 0.26, -u * 0.68)
    g.closePath()
    g.fill()
    g.fillStyle = look.accent
    g.fillRect(-u * 0.23, -u * 0.75, u * 0.46, u * 0.07)
  }

  // 眼睛 / 眼罩 / 眼鏡 / 傷疤
  if (look.blindfold) {
    g.fillStyle = '#09090b'
    g.fillRect(-headR * 0.9, -u * 0.56, headR * 1.9, u * 0.18)
  } else {
    g.fillStyle = '#ffffff'
    g.beginPath(); g.ellipse(u * 0.13, -u * 0.44, u * 0.075, u * 0.065, 0, 0, Math.PI * 2); g.fill()
    g.fillStyle = look.eye
    g.beginPath(); g.arc(u * 0.145, -u * 0.44, u * 0.045, 0, Math.PI * 2); g.fill()
    if (look.glasses) {
      g.strokeStyle = look.accent
      g.lineWidth = Math.max(1.5, u * 0.03)
      g.strokeRect(u * 0.05, -u * 0.5, u * 0.17, u * 0.12)
    }
    if (look.scar) {
      g.strokeStyle = '#ef4444'
      g.lineWidth = Math.max(1.5, u * 0.035)
      g.beginPath(); g.moveTo(u * 0.08, -u * 0.52); g.lineTo(u * 0.19, -u * 0.36); g.stroke()
    }
  }

  // 前手＋手持武器或樂器
  g.save()
  g.translate(u * 0.1, -u * 0.16)
  g.rotate(armSwing)
  g.fillStyle = look.outfit
  rrect(g, -u * 0.07, 0, u * 0.14, u * 0.34, u * 0.06); g.fill()
  g.fillStyle = skin
  g.beginPath(); g.arc(0, u * 0.34, u * 0.075, 0, Math.PI * 2); g.fill()
  if (!hideWeapon) {
    g.translate(0, u * 0.34)
    drawWeaponProp(g, look.prop, look.bladeColor ?? look.accent, look.accent, u, 0, look.instrument)
  }
  g.restore()

  g.restore()
}
