import './animeGachaSkills'
import { getSkill, registerSkill } from './registry'
import type { SkillContext, SkillDef, StatusKind, Vec3 } from '../types'

/**
 * 《神樂缽》漣伯理：「藏」——從亞空間隨機掏出一件東西使用（連續不會抽到同一個）。
 * 武器只會越來越好：重生後從一般物品開始；「藏」條每集滿一次就升一級（預設漣家刀劍→淵天／刳雲→五把妖刀全開，威力 ×1.35），
 * 到妖刀之後只在那幾把妖刀的能力之間來回切換。下＋特招＝使用手上目前的武器（不抽獎）；抽取只發生在「藏」條集滿時。
 *  淵天：遠擊斬擊波／纏繞突斬（顯示名稱都叫「淵天」）
 *  刳雲：鳴（落雷）／結（冰刺凍結）／降（水流衝擊）
 *  勾罪：蜻（直線貫穿）／蛛（腳下蛛網領域）／蜈（地面節肢連衝）
 *  飛宗：鴉（與羽毛互換位置）／梟（探知＋追蹤彈）／雀（治癒自己、解除異常）
 *  酌搖：宴（酩酊遲緩領域）／遊（操縱物體追蹤圍攻）
 *  一般物品：玄力炸彈／漣家刀劍／煙幕彈／漣家飛刀
 */
const yawOf = (c: SkillContext) => Math.atan2(c.forward[0], c.forward[2])
const at = (c: SkillContext, y: number, fwd: number): Vec3 => {
  const w = c.toWorld([0, y, fwd])
  return [c.caster.pos[0] + w[0], c.caster.pos[1] + w[1], 0]
}

interface Pull {
  name: string
  emoji: string
  color: string
  dmg: number
  kb: { dir: Vec3; base: number; scaling: number; hitstunMs: number }
  status?: { kind: StatusKind; ms: number }
  run(c: SkillContext): void
}

const PULLS: Pull[] = [
  // ---------------- 淵天
  {
    name: '淵天', emoji: '🗡️', color: '#111827', dmg: 11, kb: { dir: [0, 0.3, 1], base: 11, scaling: 12, hitstunMs: 300 },
    run(c) {
      c.spawnProjectile({ pos: at(c, 0.2, 0.9), vel: [c.forward[0] * 26, 0, 0], radius: 0.7, ttlMs: 900, pierce: true, color: '#0f172a', maxRange: 17 })
      c.fx({ kind: 'slash', pos: at(c, 0.2, 1.0), yaw: yawOf(c), plane: 'vertical', color: '#0f172a', ttl: 260, radius: 2.2 })
      c.fx({ kind: 'beam', pos: at(c, 0.2, 0.9), yaw: yawOf(c), length: 6, radius: 0.3, color: '#38bdf8', ttl: 220 })
    },
  },
  {
    name: '淵天', emoji: '🐟', color: '#f97316', dmg: 12, kb: { dir: [0, 0.35, 1], base: 12, scaling: 13, hitstunMs: 300 },
    run(c) {
      c.setLocalVelocity(0, 0, 20)
      c.strike({ offset: [0, 0.2, 1.4], radius: 1.7 })
      c.fx({ kind: 'afterimage', pos: [...c.caster.pos], color: '#fb923c', ttl: 320 })
      c.fx({ kind: 'slash', pos: at(c, 0.2, 1.2), yaw: yawOf(c), plane: 'horizontal', color: '#fb923c', ttl: 240, radius: 2.0 })
    },
  },
  {
    name: '淵天', emoji: '🌀', color: '#a855f7', dmg: 10, kb: { dir: [0, 0.3, 1], base: 10, scaling: 11, hitstunMs: 300 }, // 猩：吸收並釋放
    run(c) {
      c.caster.damage = Math.max(0, c.caster.damage - 8) // 吸收妖術，稍微回復
      c.fx({ kind: 'ring', pos: [...c.caster.pos], color: '#c084fc', ttl: 500, radius: 2.4 })
      c.fx({ kind: 'burst', pos: [...c.caster.pos], color: '#a855f7', ttl: 600, count: 22, speed: 3, size: 0.14 })
      c.spawnProjectile({ pos: at(c, 0.2, 0.9), vel: [c.forward[0] * 22, 0, 0], radius: 0.9, ttlMs: 800, pierce: true, color: '#ef4444', maxRange: 14 }) // 釋放
      c.fx({ kind: 'slash', pos: at(c, 0.2, 1.0), yaw: yawOf(c), plane: 'vertical', color: '#c084fc', ttl: 260, radius: 2.4 })
    },
  },
  // ---------------- 刳雲
  {
    name: '刳雲', emoji: '⚡', color: '#facc15', dmg: 12, kb: { dir: [0, 0.8, 0.2], base: 12, scaling: 13, hitstunMs: 380 }, status: { kind: 'shock', ms: 1400 },
    run(c) {
      const t = c.nearestEnemy()
      const x = t ? t.pos[0] : c.caster.pos[0] + c.forward[0] * 4
      const y = t ? t.pos[1] : c.caster.pos[1]
      c.fx({ kind: 'pillar', pos: [x, y, 0], color: '#fde047', ttl: 380, radius: 1.0 })
      c.spawnProjectile({ pos: [x, y + 6, 0], vel: [0, -34, 0], radius: 0.95, ttlMs: 500, pierce: false, color: '#fde047', maxRange: 9 })
      c.shake(0.4)
    },
  },
  {
    name: '刳雲', emoji: '🧊', color: '#7dd3fc', dmg: 8, kb: { dir: [0, 0.2, 1], base: 6, scaling: 6, hitstunMs: 500 }, status: { kind: 'freeze', ms: 1300 },
    run(c) {
      for (let i = 0; i < 3; i++) { // 冰刺
        c.spawnProjectile({ pos: at(c, 0.1, 0.9 + i * 0.5), vel: [c.forward[0] * 18, (i - 1) * 2.2, 0], radius: 0.45, ttlMs: 800, pierce: false, color: '#bae6fd', maxRange: 11 })
      }
      c.fx({ kind: 'burst', pos: at(c, 0.2, 1.2), color: '#e0f2fe', ttl: 380, count: 18, speed: 6, size: 0.12 })
      c.fx({ kind: 'ring', pos: at(c, 0.2, 1.0), color: '#7dd3fc', ttl: 340, radius: 1.8, plane: 'vertical' })
    },
  },
  {
    name: '刳雲', emoji: '🌊', color: '#3b82f6', dmg: 9, kb: { dir: [0, 0.35, 1], base: 14, scaling: 12, hitstunMs: 340 },
    run(c) {
      c.spawnProjectile({ pos: at(c, 0.1, 0.9), vel: [c.forward[0] * 16, 0, 0], radius: 1.2, ttlMs: 900, pierce: true, color: '#60a5fa', maxRange: 11 })
      c.fx({ kind: 'beam', pos: at(c, 0.1, 0.8), yaw: yawOf(c), length: 7, radius: 0.9, color: '#3b82f6', ttl: 360 })
      c.fx({ kind: 'burst', pos: at(c, 0.1, 1.2), color: '#bfdbfe', ttl: 420, count: 24, speed: 7, size: 0.14 })
    },
  },
  // ---------------- 勾罪（真打）
  {
    name: '勾罪', emoji: '🪰', color: '#22c55e', dmg: 20, kb: { dir: [0, 0.25, 1], base: 18, scaling: 18, hitstunMs: 420 }, status: { kind: 'poison', ms: 1800 },
    run(c) {
      c.spawnProjectile({ pos: at(c, 0.2, 0.9), vel: [c.forward[0] * 36, 0, 0], radius: 0.8, ttlMs: 800, pierce: true, color: '#4ade80', maxRange: 26 })
      for (const a of [-1.2, 1.2]) c.spawnProjectile({ pos: at(c, 0.2, 0.9), vel: [c.forward[0] * 34, a * 4, 0], radius: 0.55, ttlMs: 700, pierce: true, color: '#86efac', maxRange: 22 })
      c.fx({ kind: 'beam', pos: at(c, 0.2, 0.9), yaw: yawOf(c), length: 10, radius: 0.28, color: '#bbf7d0', ttl: 240 })
      c.fx({ kind: 'slash', pos: at(c, 0.4, 1.0), yaw: yawOf(c), plane: 'vertical', color: '#86efac', ttl: 260, radius: 2.4 })
    },
  },
  {
    name: '勾罪', emoji: '🕷️', color: '#84cc16', dmg: 9, kb: { dir: [0, 0.1, 0.6], base: 9, scaling: 7, hitstunMs: 600 }, status: { kind: 'poison', ms: 2600 },
    run(c) {
      const t = c.nearestEnemy()
      const p: Vec3 = t && Math.abs(t.pos[0] - c.caster.pos[0]) < 8 ? [t.pos[0], t.pos[1], 0] : at(c, -0.2, 2.2) // 在對手腳下張網
      c.spawnZone(p, { radius: 3.4, durationMs: 3400, slowFactor: 0.3, color: '#65a30d', damagePerSec: 22, pull: 12 })
      c.fx({ kind: 'ring', pos: p, color: '#84cc16', ttl: 600, radius: 2.8 })
      c.fx({ kind: 'ring', pos: p, color: '#bef264', ttl: 600, radius: 1.6 })
      c.fx({ kind: 'burst', pos: p, color: '#bef264', ttl: 500, count: 20, speed: 5, size: 0.14 })
    },
  },
  {
    name: '勾罪', emoji: '🐛', color: '#a3e635', dmg: 14, kb: { dir: [0, 0.35, 1], base: 14, scaling: 14, hitstunMs: 380 }, status: { kind: 'poison', ms: 1800 },
    run(c) {
      // 蜈：周身浮現蜈蚣紋，向四面八方斬擊
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2
        c.spawnProjectile({ pos: [c.caster.pos[0], c.caster.pos[1] + 0.4, 0], vel: [Math.cos(a) * 17, Math.sin(a) * 17, 0], radius: 0.6, ttlMs: 600, pierce: true, color: i % 2 ? '#a3e635' : '#4d7c0f', maxRange: 8 })
      }
      c.fx({ kind: 'ring', pos: [c.caster.pos[0], c.caster.pos[1] + 0.4, 0], color: '#a3e635', ttl: 450, radius: 3.2 })
      c.fx({ kind: 'burst', pos: [c.caster.pos[0], c.caster.pos[1] + 0.4, 0], color: '#bef264', ttl: 380, count: 16, speed: 5, size: 0.14 })
    },
  },
  {
    // 蝶：以揮刀為媒介，直接對目標所在的空間斬擊，沒有延遲也沒有軌跡
    name: '勾罪', emoji: '🦋', color: '#a3e635', dmg: 18, kb: { dir: [0, 0.4, 1], base: 16, scaling: 16, hitstunMs: 420 }, status: { kind: 'poison', ms: 1600 },
    run(c) {
      const t = c.nearestEnemy()
      const p: Vec3 = t ? [t.pos[0], t.pos[1], 0] : at(c, 0.2, 3)
      c.spawnProjectile({ pos: p, vel: [0, 0, 0], radius: 1.0, ttlMs: 80, pierce: false, color: '#bef264', explodeRadius: 2.2 })
      c.fx({ kind: 'slash', pos: p, yaw: yawOf(c), plane: 'vertical', color: '#bef264', ttl: 260, radius: 3.2 })
      c.fx({ kind: 'pillar', pos: p, color: '#4d7c0f', ttl: 300, radius: 0.5 })
      c.shake(0.3)
    },
  },
  {
    // 蜂：一點突刺，削去範圍內的物體，然後瞬移到終點
    name: '勾罪', emoji: '🐝', color: '#facc15', dmg: 17, kb: { dir: [0, 0.2, 1], base: 15, scaling: 15, hitstunMs: 400 }, status: { kind: 'poison', ms: 1600 },
    run(c) {
      // 可瞄準：出招前搖時搖桿／方向鍵指的方向（8 方向）；沒按方向就朝面向的方向
      let ax = c.aimX ?? c.forward[0]
      let ay = c.aimY ?? 0
      if (Math.hypot(ax, ay) < 0.35) { ax = c.forward[0]; ay = 0 }
      const ang = Math.round(Math.atan2(ay, ax) / (Math.PI / 4)) * (Math.PI / 4)
      const dx = Math.round(Math.cos(ang) * 1000) / 1000
      const dy = Math.round(Math.sin(ang) * 1000) / 1000
      const dist = 7
      const p0: Vec3 = [c.caster.pos[0], c.caster.pos[1] + 0.8, 0]
      c.spawnProjectile({ pos: [p0[0] + dx * 0.4, p0[1] + dy * 0.4, 0], vel: [dx * 46, dy * 46, 0], radius: 0.75, ttlMs: 170, pierce: true, color: '#facc15', maxRange: dist }) // 蜜蜂一點突刺
      const yaw = dx === 0 ? yawOf(c) : dx > 0 ? Math.PI / 2 : -Math.PI / 2
      c.fx({ kind: 'beam', pos: [p0[0], p0[1] - 0.2, 0], yaw, tilt: Math.atan2(dy, Math.abs(dx)), length: dist, radius: 0.22, color: '#fde047', ttl: 240 })
      const destX = Math.max(-12, Math.min(12, c.caster.pos[0] + dx * dist))
      const destY = Math.max(-6, Math.min(16, c.caster.pos[1] + dy * dist))
      c.teleport([destX, destY, 0])
      c.fx({ kind: 'burst', pos: [destX, destY, 0], color: '#fde047', ttl: 300, count: 14, speed: 6, size: 0.14 })
    },
  },
  // ---------------- 飛宗
  {
    name: '飛宗', emoji: '🪶', color: '#94a3b8', dmg: 10, kb: { dir: [0, 0.4, 1], base: 11, scaling: 12, hitstunMs: 300 },
    run(c) {
      c.fx({ kind: 'burst', pos: [...c.caster.pos], color: '#e2e8f0', ttl: 500, count: 22, speed: 6, size: 0.12 })
      const t = c.nearestEnemy() // 與空中的羽毛互換位置
      if (t) {
        const side = t.pos[0] >= c.caster.pos[0] ? -1 : 1
        c.teleport([t.pos[0] + side * 1.3, t.pos[1], 0])
        c.fx({ kind: 'burst', pos: [t.pos[0], t.pos[1], 0], color: '#cbd5e1', ttl: 500, count: 22, speed: 6, size: 0.12 })
      }
      c.strike({ offset: [0, 0.2, 1.3], radius: 1.8 })
    },
  },
  {
    name: '飛宗', emoji: '🦉', color: '#a78bfa', dmg: 9, kb: { dir: [0, 0.3, 1], base: 9, scaling: 9, hitstunMs: 260 },
    run(c) {
      c.fx({ kind: 'ring', pos: [...c.caster.pos], color: '#c4b5fd', ttl: 700, radius: 6 }) // 探知玄力反應
      c.fx({ kind: 'ring', pos: [...c.caster.pos], color: '#a78bfa', ttl: 500, radius: 3.5 })
      c.spawnProjectile({ pos: at(c, 0.4, 0.8), vel: [c.forward[0] * 15, 2, 0], radius: 0.5, ttlMs: 1600, pierce: false, color: '#c4b5fd', homing: 3.2 })
    },
  },
  {
    name: '飛宗', emoji: '💚', color: '#4ade80', dmg: 3, kb: { dir: [0, 0.2, 1], base: 4, scaling: 3, hitstunMs: 160 },
    run(c) {
      c.caster.damage = Math.max(0, c.caster.damage - 18) // 強力治癒
      c.caster.statusKind = null
      c.caster.statusMs = 0
      c.fx({ kind: 'ring', pos: [...c.caster.pos], color: '#fb923c', ttl: 600, radius: 2.2 })
      c.fx({ kind: 'burst', pos: [...c.caster.pos], color: '#86efac', ttl: 700, count: 26, speed: 4, size: 0.14 })
      c.strike({ offset: [0, 0.1, 0.8], radius: 1.8 })
    },
  },
  // ---------------- 酌搖
  {
    name: '酌搖', emoji: '🍶', color: '#f472b6', dmg: 5, kb: { dir: [0, 0.2, 1], base: 5, scaling: 4, hitstunMs: 700 },
    run(c) {
      const p = at(c, 0, 2.2)
      c.spawnZone(p, { radius: 3, durationMs: 2400, slowFactor: 0.3, color: '#f472b6', damagePerSec: 4 }) // 酩酊：行動大幅遲緩
      c.strike({ offset: [0, 0.2, 2.0], radius: 2.4 })
      c.fx({ kind: 'ring', pos: p, color: '#f9a8d4', ttl: 700, radius: 3 })
      c.fx({ kind: 'burst', pos: p, color: '#fbcfe8', ttl: 600, count: 18, speed: 3, size: 0.14 })
    },
  },
  {
    name: '酌搖', emoji: '🪨', color: '#d97706', dmg: 8, kb: { dir: [0, 0.4, 1], base: 9, scaling: 9, hitstunMs: 280 },
    run(c) {
      for (let i = 0; i < 4; i++) { // 操縱周圍物體圍攻
        c.spawnProjectile({ pos: at(c, 0.2 + (i % 2) * 1.4, -0.6 + i * 0.1), vel: [c.forward[0] * 13, (i % 2 ? -1 : 2) + i * 0.4, 0], radius: 0.42, ttlMs: 1500, pierce: false, color: '#f59e0b', homing: 4 })
      }
      c.fx({ kind: 'burst', pos: [...c.caster.pos], color: '#fbbf24', ttl: 400, count: 16, speed: 5, size: 0.14 })
    },
  },
]

/** 妖刀大獎池（上面全部）；一般物品池（炸彈／刀劍／煙幕／飛刀）——平常的小獎 */
const SWORDS = PULLS
const MUNDANE: Pull[] = [
  {
    name: '玄力炸彈', emoji: '💣', color: '#f43f5e', dmg: 13, kb: { dir: [0, 0.7, 0.8], base: 13, scaling: 14, hitstunMs: 360 },
    run(c) {
      c.spawnProjectile({ pos: at(c, 0.4, 0.8), vel: [c.forward[0] * 12, 6, 0], radius: 0.4, ttlMs: 1100, color: '#f43f5e', gravity: 1, explodeRadius: 2.6 })
      c.fx({ kind: 'burst', pos: at(c, 0.4, 0.8), color: '#fb7185', ttl: 300, count: 10, speed: 5, size: 0.12 })
    },
  },
  {
    name: '漣家刀劍', emoji: '⚔️', color: '#e2e8f0', dmg: 9, kb: { dir: [0, 0.25, 1], base: 9, scaling: 10, hitstunMs: 240 },
    run(c) {
      c.setLocalVelocity(0, 0, 14)
      c.strike({ offset: [0, 0.2, 1.4], radius: 1.5 })
      c.fx({ kind: 'slash', pos: at(c, 0.2, 1.1), yaw: yawOf(c), plane: 'horizontal', color: '#f8fafc', ttl: 200, radius: 1.8 })
    },
  },
  {
    name: '煙幕彈', emoji: '💨', color: '#94a3b8', dmg: 4, kb: { dir: [0, 0.2, 1], base: 4, scaling: 3, hitstunMs: 200 },
    run(c) {
      // 連丟三顆，在前方鋪出一整片煙幕，持續約 4.5 秒（會減速並持續小幅傷害）
      for (let i = 0; i < 3; i++) {
        const p = at(c, 0, 1.6 + i * 1.8)
        c.spawnZone(p, { radius: 2.4, durationMs: 4500, slowFactor: 0.5, color: '#64748b', damagePerSec: 3 })
        c.fx({ kind: 'burst', pos: p, color: '#cbd5e1', ttl: 900, count: 26, speed: 3, size: 0.22 })
        c.fx({ kind: 'ring', pos: p, color: '#94a3b8', ttl: 500, radius: 2.4 })
      }
      c.strike({ offset: [0, 0.2, 1.8], radius: 1.8 })
    },
  },
  {
    name: '漣家飛刀', emoji: '🔪', color: '#cbd5e1', dmg: 6, kb: { dir: [0, 0.2, 1], base: 6, scaling: 6, hitstunMs: 220 },
    run(c) {
      for (let i = 0; i < 3; i++) c.spawnProjectile({ pos: at(c, 0.4 - i * 0.3, 0.9), vel: [c.forward[0] * 23, (1 - i) * 1.6, 0], radius: 0.32, ttlMs: 800, pierce: false, color: '#e2e8f0', maxRange: 13 })
    },
  },
]

/** 由 sim 在充能條滿時設定：這次是自動抽取；大獎＝抽中妖刀 */
export const zou = { auto: false }
/** 每位玩家的武器等級：0＝一般物品、1＝刀劍、2＝妖刀（大獎）。只升不降（重生才歸零）；到 2 之後就只在妖刀之間來回切換 */
export const zouTier: Record<string, number> = {}
/** 每位玩家目前手上拿的東西（給血條旁的武器列與 3D 模型用） */
export const zouLast: Record<string, { name: string; emoji: string; color: string }> = {}

const lastPull: Record<string, string> = {}
const held: Record<string, Pull> = {}
/** 同一把妖刀不論抽到哪種型態，手上顯示（血條旁、頭上彈字）的圖示與顏色都統一，和 3D 刀身的材質一致 */
export const SWORD_LOOK: Record<string, { emoji: string; color: string }> = {
  淵天: { emoji: '🐟', color: '#f97316' },
  刳雲: { emoji: '⚡', color: '#facc15' },
  勾罪: { emoji: '🪰', color: '#4ade80' },
  飛宗: { emoji: '🪶', color: '#cbd5e1' },
  酌搖: { emoji: '🍶', color: '#f472b6' },
}
/** 藏條集滿：直接抽一件武器（只升不降），更新手上的武器；不依賴任何招式狀態。回傳是否升到妖刀階（大獎） */
const zouFills: Record<string, number> = {}
export function resetZouFills(id?: string) { if (id) delete zouFills[id]; else for (const k of Object.keys(zouFills)) delete zouFills[k] }
export function drawWeapon(id0: string): { pl: Pull; promoted: boolean } {
  zouTier[id0] = Math.min(2, (zouTier[id0] ?? 0) + 1)
  const t0 = zouTier[id0]
  const pool = t0 >= 2 ? SWORDS : SWORDS.filter((x) => x.name === '淵天' || x.name === '刳雲') // 第一次集滿＝淵天／刳雲，第二次起＝五把全部
  const opts = pool.filter((p) => p.emoji !== lastPull[id0])
  const noKing = opts.filter((x) => x.name !== '勾罪')
  let pick = opts[Math.floor(Math.random() * opts.length)] ?? pool[0]
  if (pick.name === '勾罪' && Math.random() < 0.65 && noKing.length) pick = noKing[Math.floor(Math.random() * noKing.length)] // 勾罪最強：被抽中的機率大幅降低
  lastPull[id0] = pick.emoji
  held[id0] = pick
  const look = SWORD_LOOK[pick.name]
  zouLast[id0] = look ? { name: pick.name, ...look } : { name: pick.name, emoji: pick.emoji, color: pick.color === '#111827' ? '#e2e8f0' : pick.color }
  return { pl: pick, promoted: t0 >= 2 }
}

const d = getSkill('hakuri.down')
if (d) {
  Object.assign(d, {
    charge: undefined, projectile: undefined, chain: undefined, applyStatus: undefined, noAim: undefined,
    hitbox: { offset: [0, 0.2, 1.4], radius: 1.5, manual: true }, // 只在 c.strike() 時判定（近戰類抽取物用）
    name: '「藏」亞空間取物（使用手上的武器）',
    energyCost: 0, cooldownMs: 1500, startupMs: 130, activeMs: 160, recoveryMs: 260,
    damage: 10, knockback: { dir: [0, 0.3, 1], base: 10, scaling: 11, hitstunMs: 300 },
    hooks: {
      onStart(c: SkillContext) {
        const id0 = c.caster.id
        let pl: Pull
        if (zou.auto) {
          // 「藏」條集滿：自動抽取並升級（下＋特招本身不抽獎）
          zouTier[id0] = Math.min(2, (zouTier[id0] ?? 0) + 1)
          const t0 = zouTier[id0]
          const pool = t0 >= 2 ? SWORDS : SWORDS.filter((x) => x.name === '淵天' || x.name === '刳雲') // 第一次集滿＝淵天／刳雲，第二次起＝五把全部
          const opts = pool.filter((p) => p.emoji !== lastPull[id0])
          let pick = opts[Math.floor(Math.random() * opts.length)]
          if (pick.name === '勾罪' && Math.random() < 0.65) pick = opts.filter((x) => x.name !== '勾罪')[Math.floor(Math.random() * Math.max(1, opts.filter((x) => x.name !== '勾罪').length))] ?? pick // 勾罪最強：被抽中的機率大幅降低
          pl = pick
          lastPull[id0] = pl.emoji
          held[id0] = pl
          zouLast[id0] = pl.name === '淵天' ? { name: '淵天', emoji: '🐟', color: '#f97316' } : { name: pl.name, emoji: pl.emoji, color: pl.color === '#111827' ? '#e2e8f0' : pl.color }
          c.scratch.promoted = zouTier[id0] >= 2
        } else {
          // 平常按下＋特招：使用手上目前的武器（重生後是預設的漣家刀劍）
          pl = (zouLast[id0] && held[id0]) || MUNDANE[1]
          c.scratch.promoted = false
        }
        zou.auto = false
        const tier = zouTier[id0] ?? 0
        const jackpot = tier >= 2
        c.scratch.pull = pl
        c.scratch.jackpot = jackpot
        const kingMult = pl.name === '勾罪' ? 1.5 : 1 // 勾罪＝威力最強的妖刀，再額外 ×1.5
        const boost = (jackpot ? 1.35 : tier === 1 ? 1.15 : 1) * kingMult
        const kbNext = jackpot || tier === 1 ? { ...pl.kb, base: pl.kb.base * 1.15 * kingMult, scaling: pl.kb.scaling * 1.15 * kingMult } : pl.kb
        d.damage = pl.dmg * boost
        d.knockback = kbNext
        d.applyStatus = pl.status
        c.def.damage = d.damage
        c.def.knockback = kbNext
        c.def.applyStatus = pl.status
        // 亞空間裂縫（從身旁張開）
        c.fx({ kind: 'ring', pos: at(c, 0.3, 0.5), color: jackpot ? '#fde047' : '#7dd3fc', ttl: 380, radius: jackpot ? 2.1 : 1.5, plane: 'vertical' })
        c.fx({ kind: 'ring', pos: at(c, 0.3, 0.5), color: '#0f172a', ttl: 380, radius: 1.0, plane: 'vertical' })
        if (c.scratch.promoted) c.fx({ kind: 'burst', pos: [...c.caster.pos], color: '#fde047', ttl: 600, count: 30, speed: 8, size: 0.16 })
      },
      onActive(c: SkillContext) {
        const pl = c.scratch.pull as Pull
        const jp = !!c.scratch.jackpot
        c.fx({ kind: 'text', pos: [c.caster.pos[0], c.caster.pos[1] + 1.6, 0], color: jp ? '#fde047' : (SWORD_LOOK[pl.name]?.color ?? (pl.color === '#111827' ? '#e2e8f0' : pl.color)), ttl: jp ? 1400 : 900, text: `${SWORD_LOOK[pl.name]?.emoji ?? pl.emoji} ${pl.name}` })
        if (jp) c.shake(0.5)
        pl.run(c)
      },
    },
  } as Partial<SkillDef>)
}

// ---------------------------------------------------------------- 勾罪／酌搖 專屬的下＋特招
// 這兩把妖刀沒有對應的原持有者可抄（勾罪契約者欄空白、酌搖契約者為晝彥），所以依原作的能力名稱各做一招：
//  勾罪「蛛・蝶・蠱」：蛛＝對手腳下浮現蛛網使其無法動彈、蝶＝直接對目標所在空間斬擊、蠱＝奪取生命反哺使用者（真打，威力最高）
//  酌搖「宴・遊」：宴＝引發酩酊大醉般的幻覺（對手遲緩）、遊＝自在操縱周圍的一切事物（物件追蹤圍攻）
if (d) {
  const later = (c: SkillContext, key: string, ms: number) => {
    if (c.scratch[key] || c.phaseMs < ms) return false
    c.scratch[key] = 1
    return true
  }
  const boostOf = (c: SkillContext, mult: number) => {
    const tier = zouTier[c.caster.id] ?? 0
    return (tier >= 2 ? 1.35 : tier === 1 ? 1.15 : 1) * mult
  }
  const kouzai: SkillDef = {
    ...d, id: 'hakuri.down.勾罪', name: '勾罪「蛛・蝶・蠱」',
    cooldownMs: 2600, startupMs: 160, activeMs: 1000, recoveryMs: 320,
    damage: 14, knockback: { dir: [0, 0.35, 1], base: 15, scaling: 15, hitstunMs: 400 },
    hitbox: undefined, applyStatus: { kind: 'poison', ms: 2000 },
    hooks: {
      onStart(c: SkillContext) {
        const b = boostOf(c, 1.5)
        const kbNext = { dir: [0, 0.35, 1] as Vec3, base: 15 * b, scaling: 15 * b, hitstunMs: 400 }
        const me = getSkill('hakuri.down.勾罪')
        if (me) { me.damage = 14 * b; me.knockback = kbNext }
        c.def.damage = 14 * b
        c.def.knockback = kbNext
        c.fx({ kind: 'text', pos: [c.caster.pos[0], c.caster.pos[1] + 1.6, 0], color: '#4ade80', ttl: 1200, text: '🪰 勾罪「蛛・蝶・蠱」' })
        c.fx({ kind: 'ring', pos: at(c, 0.3, 0.5), color: '#4ade80', ttl: 380, radius: 1.8, plane: 'vertical' })
      },
      onTick(c: SkillContext) {
        if (c.phase === 'startup') { c.setLocalVelocity(0, null, 0); return }
        if (c.phase !== 'active') return
        c.setLocalVelocity(0, null, 0)
        const t = c.nearestEnemy()
        const tp: Vec3 = t && Math.abs(t.pos[0] - c.caster.pos[0]) < 10 ? [t.pos[0], t.pos[1], 0] : at(c, -0.2, 3)
        if (later(c, 'a', 0)) { // 蛛：對手腳下浮現蛛網紋樣，使對方無法動彈
          c.spawnZone(tp, { radius: 2.8, durationMs: 1800, slowFactor: 0.04, color: '#65a30d', damagePerSec: 8, pull: 8 })
          c.fx({ kind: 'ring', pos: tp, color: '#84cc16', ttl: 600, radius: 2.6 })
          c.fx({ kind: 'text', pos: [tp[0], tp[1] + 1.2, 0], color: '#bef264', ttl: 700, text: '蛛' })
        }
        if (later(c, 'b', 450)) { // 蝶：直接對目標所在的空間斬擊（沒有延遲、沒有軌跡）
          const p: Vec3 = t ? [t.pos[0], t.pos[1], 0] : tp
          c.spawnProjectile({ pos: p, vel: [0, 0, 0], radius: 1.0, ttlMs: 80, pierce: false, color: '#bef264', explodeRadius: 2.4 })
          c.fx({ kind: 'slash', pos: p, yaw: yawOf(c), plane: 'vertical', color: '#bef264', ttl: 280, radius: 3.4 })
          c.fx({ kind: 'text', pos: [p[0], p[1] + 1.2, 0], color: '#bef264', ttl: 600, text: '蝶' })
          c.shake(0.35)
        }
        if (later(c, 'c', 800)) { // 蠱：奪取周圍生命並反哺給使用者
          c.caster.damage = Math.max(0, c.caster.damage - 12)
          c.fx({ kind: 'ring', pos: [c.caster.pos[0], c.caster.pos[1] + 0.4, 0], color: '#4ade80', ttl: 700, radius: 4 })
          c.fx({ kind: 'burst', pos: [c.caster.pos[0], c.caster.pos[1] + 0.4, 0], color: '#86efac', ttl: 600, count: 24, speed: 3, size: 0.14 })
          c.fx({ kind: 'text', pos: [c.caster.pos[0], c.caster.pos[1] + 1.2, 0], color: '#86efac', ttl: 700, text: '蠱' })
        }
      },
    },
  }
  const shaku: SkillDef = {
    ...d, id: 'hakuri.down.酌搖', name: '酌搖「宴・遊」酩酊百物',
    cooldownMs: 2400, startupMs: 150, activeMs: 900, recoveryMs: 300,
    damage: 7, knockback: { dir: [0, 0.4, 1], base: 8, scaling: 8, hitstunMs: 320 },
    hitbox: undefined, applyStatus: undefined,
    hooks: {
      onStart(c: SkillContext) {
        const b = boostOf(c, 1)
        const kbNext = { dir: [0, 0.4, 1] as Vec3, base: 8 * b, scaling: 8 * b, hitstunMs: 320 }
        const me = getSkill('hakuri.down.酌搖')
        if (me) { me.damage = 7 * b; me.knockback = kbNext }
        c.def.damage = 7 * b
        c.def.knockback = kbNext
        c.fx({ kind: 'text', pos: [c.caster.pos[0], c.caster.pos[1] + 1.6, 0], color: '#f472b6', ttl: 1200, text: '🍶 酌搖「宴・遊」' })
      },
      onTick(c: SkillContext) {
        if (c.phase === 'startup') { c.setLocalVelocity(0, null, 0); return }
        if (c.phase !== 'active') return
        c.setLocalVelocity(0, null, 0)
        if (later(c, 'a', 0)) { // 宴：酩酊大醉的幻覺領域（對手大幅遲緩）
          const t = c.nearestEnemy()
          const p: Vec3 = t && Math.abs(t.pos[0] - c.caster.pos[0]) < 9 ? [t.pos[0], t.pos[1], 0] : at(c, 0, 2.6)
          c.spawnZone(p, { radius: 3.4, durationMs: 3000, slowFactor: 0.28, color: '#f472b6', damagePerSec: 4 })
          c.fx({ kind: 'ring', pos: p, color: '#f9a8d4', ttl: 700, radius: 3.4 })
          c.fx({ kind: 'burst', pos: p, color: '#fbcfe8', ttl: 600, count: 18, speed: 3, size: 0.14 })
          c.fx({ kind: 'text', pos: [p[0], p[1] + 1.3, 0], color: '#f9a8d4', ttl: 800, text: '宴' })
        }
        for (const [key, ms] of [['b1', 250], ['b2', 450], ['b3', 650]] as [string, number][]) {
          if (later(c, key, ms)) { // 遊：從周圍浮起的物件追著對手圍攻
            for (let i = 0; i < 3; i++) c.spawnProjectile({ pos: at(c, -0.2 + i * 0.5, -1.2 + i * 1.2), vel: [c.forward[0] * 10, 4 + i, 0], radius: 0.45, ttlMs: 1600, pierce: false, color: i % 2 ? '#f59e0b' : '#d97706', homing: 4.5 })
            c.fx({ kind: 'text', pos: at(c, 1.2, 0), color: '#fbbf24', ttl: 500, text: '遊' })
          }
        }
      },
    },
  }
  registerSkill(kouzai)
  registerSkill(shaku)

  // 拿著勾罪／酌搖時，特招、左右＋特招、長按特招（技能 2）也換成那把刀的能力（原本只有下＋特招會變，其他按鍵還是伯理自己的招式，看起來像「按不出技能」）
  // 勾罪：特招＝蜻、左右＝蜂、技能 2＝蜈（上＋特招保留回場技）；酌搖：特招＝遊、左右＝宴、技能 2＝宴（對手腳下）
  const pullOf = (name: string, emoji: string) => PULLS.find((x) => x.name === name && x.emoji === emoji)!
  const kingMult = (name: string) => (name === '勾罪' ? 1.5 : 1)
  const fromPull = (id: string, pl: Pull, label: string, o: { cd: number; startup: number; active: number; recovery: number; run?: (c: SkillContext) => void }) => {
    const sk: SkillDef = {
      ...d, id, name: `${pl.name}「${label}」`,
      cooldownMs: o.cd, startupMs: o.startup, activeMs: o.active, recoveryMs: o.recovery,
      damage: pl.dmg, knockback: pl.kb, applyStatus: pl.status,
      hitbox: undefined,
      hooks: {
        onStart(c: SkillContext) {
          const b = boostOf(c, kingMult(pl.name))
          const kbNext = { ...pl.kb, base: pl.kb.base * b, scaling: pl.kb.scaling * b }
          const me = getSkill(id)
          if (me) { me.damage = pl.dmg * b; me.knockback = kbNext }
          c.def.damage = pl.dmg * b
          c.def.knockback = kbNext
          c.fx({ kind: 'ring', pos: at(c, 0.3, 0.5), color: SWORD_LOOK[pl.name]?.color ?? pl.color, ttl: 360, radius: 1.5, plane: 'vertical' })
        },
        onActive(c: SkillContext) {
          if (!id.startsWith('hakuri.side')) c.fx({ kind: 'text', pos: [c.caster.pos[0], c.caster.pos[1] + 1.6, 0], color: SWORD_LOOK[pl.name]?.color ?? pl.color, ttl: 900, text: `${SWORD_LOOK[pl.name]?.emoji ?? pl.emoji} ${pl.name}「${label}」` })
          ;(o.run ?? pl.run)(c)
        },
      },
    }
    registerSkill(sk)
  }
  fromPull('hakuri.s1.勾罪', pullOf('勾罪', '🪰'), '蜻', { cd: 1100, startup: 120, active: 160, recovery: 260 })
  fromPull('hakuri.side.勾罪', pullOf('勾罪', '🐝'), '蜂', { cd: 1500, startup: 200, active: 200, recovery: 300 })
  fromPull('hakuri.s2.勾罪', pullOf('勾罪', '🐛'), '蜈', { cd: 2400, startup: 160, active: 300, recovery: 320 })
  fromPull('hakuri.s1.酌搖', pullOf('酌搖', '🪨'), '遊', { cd: 1200, startup: 120, active: 160, recovery: 260 })
  fromPull('hakuri.side.酌搖', pullOf('酌搖', '🍶'), '宴', {
    cd: 1700, startup: 120, active: 220, recovery: 300,
    run(c) { // 醉步：踉蹌著往前位移，沿路攻擊，起點與終點各留下一個酩酊領域
      const dist = 6
      const start: Vec3 = [c.caster.pos[0], c.caster.pos[1], 0]
      c.spawnZone(start, { radius: 2.6, durationMs: 2200, slowFactor: 0.35, color: '#f472b6', damagePerSec: 3 })
      c.spawnProjectile({ pos: at(c, 0.2, 0.8), vel: [c.forward[0] * 40, 0, 0], radius: 0.8, ttlMs: 190, pierce: true, color: '#f472b6', maxRange: dist })
      c.fx({ kind: 'beam', pos: at(c, 0.2, 0.6), yaw: yawOf(c), length: dist, radius: 0.3, color: '#f9a8d4', ttl: 260 })
      c.fx({ kind: 'burst', pos: start, color: '#fbcfe8', ttl: 500, count: 14, speed: 3, size: 0.14 })
      const dest = Math.max(-12, Math.min(12, c.caster.pos[0] + c.forward[0] * dist))
      c.teleport([dest, c.caster.pos[1], 0])
      const end: Vec3 = [dest, c.caster.pos[1], 0]
      c.spawnZone(end, { radius: 2.6, durationMs: 2200, slowFactor: 0.35, color: '#f472b6', damagePerSec: 3 })
      c.strike({ offset: [0, 0.2, 1.4], radius: 2.0 })
      c.fx({ kind: 'ring', pos: end, color: '#f9a8d4', ttl: 600, radius: 2.6 })
    },
  })
  fromPull('hakuri.s2.酌搖', pullOf('酌搖', '🍶'), '宴', {
    cd: 2400, startup: 140, active: 260, recovery: 320,
    run(c) { // 長按：在對手腳下放大範圍的酩酊領域
      const t = c.nearestEnemy()
      const p: Vec3 = t && Math.abs(t.pos[0] - c.caster.pos[0]) < 9 ? [t.pos[0], t.pos[1], 0] : at(c, 0, 2.6)
      c.spawnZone(p, { radius: 3.8, durationMs: 3200, slowFactor: 0.25, color: '#f472b6', damagePerSec: 5 })
      c.fx({ kind: 'ring', pos: p, color: '#f9a8d4', ttl: 700, radius: 3.8 })
      c.fx({ kind: 'burst', pos: p, color: '#fbcfe8', ttl: 600, count: 20, speed: 3, size: 0.14 })
    },
  })
}

// 手上是一般物品（炸彈／刀劍／煙幕／飛刀）時，物品會併入伯理自己的特招：特招出手時同時使出該物品
for (const sid of ['hakuri.s1', 'hakuri.side', 'hakuri.s2']) {
  const sk = getSkill(sid)
  if (!sk) continue
  const orig = sk.hooks?.onActive
  sk.hooks = {
    ...sk.hooks,
    onActive(c: SkillContext) {
      orig?.(c)
      if ((zouTier[c.caster.id] ?? 0) > 0) return
      const it = held[c.caster.id] ?? MUNDANE[1]
      if (!MUNDANE.includes(it)) return
      if (sid !== 'hakuri.side') c.fx({ kind: 'text', pos: [c.caster.pos[0], c.caster.pos[1] + 1.6, 0], color: it.color, ttl: 700, text: `${it.emoji} ${it.name}` })
      it.run({ ...c, strike: (o) => c.strike(o) })
    },
  }
}

// ---------------------------------------------------------------- 大招：「藏」收容
// 在面前張開巨大的亞空間裂縫，把範圍內的對手收進「藏」裡——抓到就是必殺（直接擊殺），一個人也沒抓到就什麼事也沒有（只剩很長的後搖）
{
  const u = getSkill('hakuri.ult')
  if (u) {
    Object.assign(u, {
      name: '「藏」收容・亞空間', ultStyle: 'barrage', charge: undefined, projectile: undefined, chain: undefined, hitbox: undefined, noAim: undefined, applyStatus: undefined,
      startupMs: 520, activeMs: 900, recoveryMs: 700, damage: 0, knockback: { dir: [0, 0.2, 1], base: 0, scaling: 0, hitstunMs: 0 },
      hooks: {
        onStart(c: SkillContext) {
          const p = at(c, 0.5, 4.2)
          c.fx({ kind: 'ring', pos: p, color: '#7dd3fc', ttl: 520, radius: 4.8, plane: 'vertical' })
          c.fx({ kind: 'ring', pos: p, color: '#0f172a', ttl: 520, radius: 3.0, plane: 'vertical' })
          c.fx({ kind: 'text', pos: [c.caster.pos[0], c.caster.pos[1] + 1.8, 0], color: '#7dd3fc', ttl: 1200, text: '「藏」' })
        },
        onTick(c: SkillContext) {
          if (c.phase !== 'active') { c.setLocalVelocity(0, null, 0); return }
          c.setLocalVelocity(0, null, 0)
          const p = at(c, 0.5, 4.2)
          if (c.scratch.t == null) c.scratch.t = 0
          c.scratch.t = (c.scratch.t as number) + c.dt * 1000
          if (c.scratch.t > 80 && !(c.scratch.open)) { // 裂縫張開：吸氣特效
            c.scratch.open = 1
            c.fx({ kind: 'pillar', pos: [p[0], p[1] - 1, 0], color: '#0f172a', ttl: 800, radius: 2.4 })
            c.fx({ kind: 'burst', pos: p, color: '#38bdf8', ttl: 700, count: 40, speed: 2, size: 0.18 })
            c.shake(0.4)
          }
          if (c.scratch.t > 420 && !c.scratch.done) { // 收容判定：面前 9 格內、上下 3.8 格內的對手全部收進去
            c.scratch.done = 1
            let caught = 0
            for (const e of c.enemies()) {
              const dx = (e.pos[0] - c.caster.pos[0]) * c.forward[0]
              if (dx < -1 || dx > 9 || Math.abs(e.pos[1] - c.caster.pos[1]) > 3.8) continue
              c.fx({ kind: 'ring', pos: [e.pos[0], e.pos[1], 0], color: '#0f172a', ttl: 500, radius: 2 })
              c.fx({ kind: 'burst', pos: [e.pos[0], e.pos[1], 0], color: '#7dd3fc', ttl: 500, count: 24, speed: 6, size: 0.16 })
              if (c.killFighter(e)) caught++
            }
            c.fx({ kind: 'text', pos: [c.caster.pos[0], c.caster.pos[1] + 1.8, 0], color: caught ? '#fde047' : '#94a3b8', ttl: 1100, text: caught ? `收容 ×${caught}！` : '……落空' })
          }
        },
      },
    } as Partial<SkillDef>)
  }
}
