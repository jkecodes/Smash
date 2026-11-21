import './animeGachaSkills'
import { getSkill, registerSkill } from './registry'
import { chessForm } from '../tortleBridge'
import type { SkillContext, SkillDef, Vec3 } from '../types'

/**
 * 西洋棋（chess）與象棋（xiangqi）：用技能 2「換子」在 5 種棋子型態間循環，
 * 型態 0＝兵（角色原本的招式），1~4＝其他棋子。每種棋子型態各有一組特招（特招／側特招／上特招／下特招），
 * 招式依棋子走法推演：騎士／馬走日、主教斜線、城堡／車直線、皇后八方向、炮隔山打牛、帥將軍。
 * 實際替換在 sim.tryStartSkill：def.id + '.' + 型態編號。
 */
const at = (c: SkillContext, y: number, fwd: number): Vec3 => {
  const w = c.toWorld([0, y, fwd])
  return [c.caster.pos[0] + w[0], c.caster.pos[1] + w[1], 0]
}
const text = (c: SkillContext, t: string, color: string, ttl = 900) =>
  undefined // 技能名稱不再在頭上冒字（參數保留以相容既有呼叫）

type Shots = { k: 'shots'; name: string; angles: number[]; speed: number; radius: number; dmg: number; kb?: number; pierce?: boolean; explode?: number; gravity?: number; pin?: number; ttl?: number; range?: number; cd?: number }
type Rush = { k: 'rush'; name: string; speed: number; dy?: number; ms: number; dmg: number; radius: number; kb?: number; cd?: number }
type Leap = { k: 'leap'; name: string; vx: number; vy: number; dmg: number; radius: number; kb?: number; cd?: number }
type Field = { k: 'field'; name: string; radius: number; ms: number; slow: number; dps: number; dmg: number; kb?: number; cd?: number }
export type Custom = {
  k: 'custom'; name: string; cd: number; startup: number; active: number; recovery: number; dmg: number; kb: number
  radius?: number; manual?: boolean; hitbox?: boolean; pinMs?: number; hooks: SkillDef['hooks']
}
export type Spec = Shots | Rush | Leap | Field | Custom
type Form = { name: string; color: string; s1: Spec; side: Spec; up: Spec; down: Spec }

/** 棋子／牌類招式的移動軌跡：招式出力期間只要人有位移，就沿路留下殘影與火花 */
function withTrail(d: SkillDef, color: string): SkillDef {
  const prev = d.hooks?.onTick
  d.hooks = {
    ...d.hooks,
    onTick(c: SkillContext) {
      prev?.(c)
      if (c.phase !== 'active') return
      const p = c.caster.pos
      const lp = c.scratch.__tp as [number, number] | undefined
      c.scratch.__tp = [p[0], p[1]]
      if (!lp) return
      const dist = Math.hypot(p[0] - lp[0], p[1] - lp[1])
      if (dist < 0.2) return
      const n = Math.min(4, Math.ceil(dist / 0.7))
      for (let i = 0; i < n; i++) {
        const t = i / n
        c.fx({ kind: 'afterimage', pos: [lp[0] + (p[0] - lp[0]) * t, lp[1] + (p[1] - lp[1]) * t, 0], color, ttl: 340 })
        c.fx({ kind: 'burst', pos: [lp[0] + (p[0] - lp[0]) * t, lp[1] + (p[1] - lp[1]) * t + 0.3, 0], color, ttl: 300, count: 3, speed: 3, size: 0.14 })
      }
    },
  }
  return d
}

export function build(id: string, base: SkillDef, color: string, s: Spec): SkillDef {
  return withTrail(buildRaw(id, base, color, s), color)
}

function buildRaw(id: string, base: SkillDef, color: string, s: Spec): SkillDef {
  const kb = s.kb ?? 9
  if (s.k === 'custom') {
    return {
      ...base, id, name: s.name, charge: undefined, projectile: undefined, chain: undefined, applyStatus: undefined, noAim: undefined, heavyMs: undefined, homing: undefined,
      energyCost: 0, cooldownMs: s.cd, startupMs: s.startup, activeMs: s.active, recoveryMs: s.recovery, damage: s.dmg, pinMs: s.pinMs,
      knockback: { dir: [0, 0.4, 1], base: kb, scaling: kb, hitstunMs: 280 },
      hitbox: s.radius ? { offset: [0, 0, s.hitbox ? 0.6 : 0], radius: s.radius, manual: !s.hitbox } : undefined,
      hooks: s.hooks,
    }
  }
  const d: SkillDef = {
    ...base, id, name: s.name, charge: undefined, projectile: undefined, chain: undefined, applyStatus: undefined, hitbox: undefined,
    noAim: undefined, heavyMs: undefined, pinMs: undefined, homing: undefined,
    energyCost: 0, cooldownMs: s.cd ?? 1500, hooks: {},
    knockback: { dir: [0, 0.4, 1], base: kb, scaling: kb, hitstunMs: 280 },
    damage: s.dmg,
  }
  if (s.k === 'shots') {
    Object.assign(d, { startupMs: 130, activeMs: 120, recoveryMs: 260, pinMs: s.pin })
    d.hooks = {
      onActive(c: SkillContext) {
        text(c, s.name.split('（')[0], color)
        for (const a of s.angles) {
          const r = (a * Math.PI) / 180
          c.spawnProjectile({
            pos: at(c, 0.4, 0.9), vel: [c.forward[0] * Math.cos(r) * s.speed, Math.sin(r) * s.speed, 0], radius: s.radius, ttlMs: s.ttl ?? 800,
            pierce: !!s.pierce, color, maxRange: s.range ?? 14, gravity: s.gravity, explodeRadius: s.explode,
          })
        }
        c.fx({ kind: 'ring', pos: at(c, 0.4, 1.0), color, ttl: 300, radius: 1.4, plane: 'vertical' })
      },
    }
  } else if (s.k === 'rush') {
    Object.assign(d, { startupMs: 110, activeMs: s.ms, recoveryMs: 280, hitbox: { offset: [0, 0, 0.6], radius: s.radius } })
    d.hooks = {
      onStart(c: SkillContext) { text(c, s.name.split('（')[0], color) },
      onTick(c: SkillContext) {
        if (c.phase !== 'active') return
        c.setLocalVelocity(0, s.dy ?? 0, s.speed)
        c.fx({ kind: 'burst', pos: [c.caster.pos[0], c.caster.pos[1], 0], color, ttl: 220, count: 2, speed: 2, size: 0.1 })
      },
    }
  } else if (s.k === 'leap') {
    Object.assign(d, { startupMs: 110, activeMs: 420, recoveryMs: 300, hitbox: { offset: [0, 0.3, 0.4], radius: s.radius } })
    d.hooks = {
      onStart(c: SkillContext) { text(c, s.name.split('（')[0], color) },
      onActive(c: SkillContext) { c.setLocalVelocity(0, s.vy, s.vx) },
    }
  } else {
    Object.assign(d, {
      startupMs: 130, activeMs: 120, recoveryMs: 320, hitbox: { offset: [0, 0, 0], radius: s.radius, manual: true },
      knockback: { dir: [0, 0.7, 0.6], base: kb, scaling: kb, radial: true, hitstunMs: 300 },
    })
    d.hooks = {
      onActive(c: SkillContext) {
        text(c, s.name.split('（')[0], color)
        const p: Vec3 = [c.caster.pos[0], c.caster.pos[1] - 0.6, 0]
        c.strike()
        c.spawnZone(p, { radius: s.radius, durationMs: s.ms, slowFactor: s.slow, color, damagePerSec: s.dps })
        c.fx({ kind: 'ring', pos: p, color, ttl: 500, radius: s.radius })
        c.shake(0.2)
      },
    }
  }
  return d
}

// ---- 各棋子的專屬招式（依棋子走法與特色，不再只是參數不同的通用招式）
const fwd = (c: SkillContext) => c.forward[0]
const ray = (c: SkillContext, deg: number, color: string, speed = 26, r = 0.55, range = 18, back = false) => {
  const a = (deg * Math.PI) / 180
  const sx = (back ? -1 : 1) * fwd(c)
  c.spawnProjectile({ pos: at(c, 0.3, 0.6), vel: [sx * Math.cos(a) * speed, Math.sin(a) * speed, 0], radius: r, ttlMs: 900, pierce: true, color, maxRange: range })
}
const heal = (c: SkillContext, n: number) => { c.caster.damage = Math.max(0, c.caster.damage - n) }
const custom = (name: string, o: Omit<Custom, 'k' | 'name'>): Custom => ({ k: 'custom', name, ...o })

/** 把 phaseMs 轉成「每 stepMs 觸發一次」的計數器 */
const every = (c: SkillContext, key: string, ms: number) => {
  c.scratch[key] = (c.scratch[key] ?? 0) - c.dt * 1000
  if (c.scratch[key] > 0) return false
  c.scratch[key] = ms
  return true
}

const CHESS: Form[] = [
  { name: '兵', color: '#e5e7eb', s1: null as unknown as Spec, side: null as unknown as Spec, up: null as unknown as Spec, down: null as unknown as Spec },
  {
    // 騎士：跳過棋子、走 L 形
    name: '騎士', color: '#cbd5e1',
    s1: custom('騎士・越過（跳到對手身後）', {
      cd: 2400, startup: 160, active: 160, recovery: 320, dmg: 11, kb: 11, radius: 1.8,
      hooks: {
        onActive(c: SkillContext) {
          const e = c.nearestEnemy()
          const dir = e ? Math.sign(e.pos[0] - c.caster.pos[0]) || fwd(c) : fwd(c)
          const tx = e && Math.abs(e.pos[0] - c.caster.pos[0]) < 9 ? e.pos[0] + dir * 1.6 : c.caster.pos[0] + dir * 4.5
          const ty = e && Math.abs(e.pos[0] - c.caster.pos[0]) < 9 ? e.pos[1] + 0.2 : c.caster.pos[1]
          c.fx({ kind: 'ring', pos: [c.caster.pos[0], c.caster.pos[1], 0], color: '#cbd5e1', ttl: 300, radius: 1.2 })
          c.teleport([tx, ty, 0])
          c.fx({ kind: 'ring', pos: [tx, ty, 0], color: '#cbd5e1', ttl: 400, radius: 2 })
          c.strike()
          c.shake(0.2)
        },
      },
    }),
    side: custom('騎士・L 形跳（上二、前一）', {
      cd: 1800, startup: 110, active: 640, recovery: 300, dmg: 13, kb: 12, radius: 1.5, manual: true,
      hooks: {
        onTick(c: SkillContext) {
          if (c.phase !== 'active') return
          if (c.phaseMs < 280) c.setLocalVelocity(0, 15, 0) // 先直上
          else if (c.phaseMs < 520) c.setLocalVelocity(0, 0, 13) // 再橫跳
          else if (!c.scratch.hit) { c.scratch.hit = 1; c.setLocalVelocity(0, -18, 0); c.strike(); c.fx({ kind: 'ring', pos: [c.caster.pos[0], c.caster.pos[1] - 0.4, 0], color: '#cbd5e1', ttl: 420, radius: 2.2 }); c.shake(0.25) }
        },
      },
    }),
    up: { k: 'leap', name: '騎士・高躍', vx: 3, vy: 15, dmg: 8, radius: 1.3 },
    down: { k: 'field', name: '騎士・踏碎', radius: 2.2, ms: 1200, slow: 0.7, dps: 4, dmg: 8, kb: 9 },
  },
  {
    // 主教：只走斜線
    name: '主教', color: '#fde68a',
    s1: custom('主教・對角斜線（X 字光束）', {
      cd: 1900, startup: 140, active: 120, recovery: 300, dmg: 9, kb: 9,
      hooks: { onActive(c: SkillContext) { for (const d of [38, -38]) { ray(c, d, '#fde68a'); ray(c, d, '#fde68a', 26, 0.55, 18, true) } c.fx({ kind: 'ring', pos: at(c, 0.3, 0), color: '#fde68a', ttl: 300, radius: 1.5, plane: 'vertical' }) } },
    }),
    side: { k: 'rush', name: '主教・斜向衝刺', speed: 15, dy: 7, ms: 340, dmg: 10, radius: 1.2 },
    up: custom('主教・斜線瞬移', {
      cd: 2200, startup: 120, active: 120, recovery: 300, dmg: 8, kb: 8, radius: 1.6,
      hooks: {
        onActive(c: SkillContext) {
          const p = c.caster.pos
          c.fx({ kind: 'ring', pos: [p[0], p[1], 0], color: '#fde68a', ttl: 300, radius: 1.2 })
          const nx = p[0] + fwd(c) * 4.5, ny = p[1] + 4
          c.teleport([nx, ny, 0])
          for (const d of [-40, -140]) ray(c, d, '#fde68a', 22, 0.5, 10)
          c.strike()
        },
      },
    }),
    down: custom('主教・祝福領域（回復）', {
      cd: 3000, startup: 130, active: 120, recovery: 320, dmg: 6, kb: 6, radius: 2.8,
      hooks: {
        onActive(c: SkillContext) {
          heal(c, 10)
          const p: Vec3 = [c.caster.pos[0], c.caster.pos[1] - 0.6, 0]
          c.spawnZone(p, { radius: 3, durationMs: 2200, slowFactor: 0.65, color: '#fde68a', damagePerSec: 6 })
          c.fx({ kind: 'ring', pos: p, color: '#fef3c7', ttl: 600, radius: 3 })
          c.fx({ kind: 'burst', pos: p, color: '#fef3c7', ttl: 600, count: 18, speed: 3, size: 0.12 })
          c.strike()
        },
      },
    }),
  },
  {
    // 城堡：直線與防守，水平兩側
    name: '城堡', color: '#94a3b8',
    s1: custom('城堡・橫貫（左右直線）', {
      cd: 2000, startup: 150, active: 120, recovery: 320, dmg: 13, kb: 12,
      hooks: { onActive(c: SkillContext) { ray(c, 0, '#94a3b8', 28, 1.0, 20); ray(c, 0, '#94a3b8', 28, 1.0, 20, true); c.shake(0.25); c.fx({ kind: 'ring', pos: at(c, 0.2, 0), color: '#cbd5e1', ttl: 360, radius: 1.8, plane: 'vertical' }) } },
    }),
    side: custom('城堡・戰車衝撞（多段）', {
      cd: 2000, startup: 140, active: 560, recovery: 320, dmg: 9, kb: 11, radius: 1.5, hitbox: true,
      hooks: {
        onTick(c: SkillContext) {
          if (c.phase !== 'active') return
          c.setLocalVelocity(0, null, 20)
          if (every(c, 'r', 160)) c.resetHits() // 衝撞過程每 0.16 秒可再次命中
        },
      },
    }),
    up: { k: 'leap', name: '城堡・塔樓升', vx: 0, vy: 12, dmg: 9, radius: 1.7 },
    down: custom('城堡・崩塔（貼地雙向震波）', {
      cd: 2600, startup: 150, active: 120, recovery: 340, dmg: 11, kb: 12, radius: 2.4,
      hooks: {
        onActive(c: SkillContext) {
          c.strike()
          for (const s of [1, -1]) c.spawnProjectile({ pos: [c.caster.pos[0] + s * 0.8, c.caster.pos[1] - 0.55, 0], vel: [s * 17, 0, 0], radius: 0.8, ttlMs: 800, pierce: true, color: '#94a3b8', maxRange: 13 })
          c.fx({ kind: 'ring', pos: [c.caster.pos[0], c.caster.pos[1] - 0.6, 0], color: '#cbd5e1', ttl: 500, radius: 2.4 })
          c.shake(0.35)
        },
      },
    }),
  },
  {
    // 皇后：直線＋斜線＝八方向
    name: '皇后', color: '#f9a8d4',
    s1: custom('皇后・八方向射線', {
      cd: 2200, startup: 150, active: 120, recovery: 320, dmg: 8, kb: 9,
      hooks: { onActive(c: SkillContext) { for (let i = 0; i < 8; i++) { const a = i * 45; c.spawnProjectile({ pos: at(c, 0.3, 0), vel: [Math.cos((a * Math.PI) / 180) * 24, Math.sin((a * Math.PI) / 180) * 24, 0], radius: 0.5, ttlMs: 900, pierce: true, color: '#f9a8d4', maxRange: 14 }) } c.fx({ kind: 'ring', pos: at(c, 0.3, 0), color: '#f9a8d4', ttl: 400, radius: 2 }) } },
    }),
    side: custom('皇后・飛撲＋終結爆發', {
      cd: 2400, startup: 110, active: 520, recovery: 320, dmg: 11, kb: 12, radius: 1.4, hitbox: true,
      hooks: {
        onTick(c: SkillContext) {
          if (c.phase !== 'active') return
          if (c.phaseMs < 400) c.setLocalVelocity(0, null, 22)
          else if (!c.scratch.fin) { c.scratch.fin = 1; for (let i = 0; i < 8; i++) { const a = (i * 45 * Math.PI) / 180; c.spawnProjectile({ pos: [c.caster.pos[0], c.caster.pos[1] + 0.3, 0], vel: [Math.cos(a) * 16, Math.sin(a) * 16, 0], radius: 0.45, ttlMs: 500, pierce: true, color: '#f9a8d4', maxRange: 8 }) } c.fx({ kind: 'ring', pos: [c.caster.pos[0], c.caster.pos[1], 0], color: '#f9a8d4', ttl: 400, radius: 3 }) }
        },
      },
    }),
    up: custom('皇后・升天（斜線瞬移）', {
      cd: 2400, startup: 110, active: 120, recovery: 300, dmg: 9, kb: 9, radius: 1.8,
      hooks: { onActive(c: SkillContext) { const p = c.caster.pos; c.teleport([p[0] + fwd(c) * 3.5, p[1] + 5, 0]); for (const d of [-40, -90, -140]) ray(c, d, '#f9a8d4', 20, 0.5, 9); c.strike(); c.fx({ kind: 'ring', pos: [p[0], p[1] + 5, 0], color: '#f9a8d4', ttl: 400, radius: 2 }) } },
    }),
    down: { k: 'field', name: '皇后・凌駕', radius: 3.4, ms: 1500, slow: 0.6, dps: 6, dmg: 11, kb: 12, cd: 2400 },
  },
]
const XIANGQI: Form[] = [
  { name: '兵', color: '#fbbf24', s1: null as unknown as Spec, side: null as unknown as Spec, up: null as unknown as Spec, down: null as unknown as Spec },
  {
    // 馬：走日、蹩馬腿
    name: '馬', color: '#fca5a5',
    s1: { k: 'shots', name: '馬・踏蹄衝擊', angles: [12, -12], speed: 17, radius: 0.5, dmg: 8 },
    side: custom('馬・走日（橫二、上一）', {
      cd: 1800, startup: 110, active: 600, recovery: 300, dmg: 12, kb: 12, radius: 1.5, manual: true,
      hooks: {
        onTick(c: SkillContext) {
          if (c.phase !== 'active') return
          if (c.phaseMs < 300) c.setLocalVelocity(0, 5, 16) // 先橫衝、略往上
          else if (!c.scratch.hit) { c.scratch.hit = 1; c.setLocalVelocity(0, -16, 6); c.strike(); c.fx({ kind: 'ring', pos: [c.caster.pos[0], c.caster.pos[1] - 0.4, 0], color: '#fca5a5', ttl: 420, radius: 2 }); c.shake(0.2) }
        },
      },
    }),
    up: { k: 'leap', name: '馬・躍起', vx: 3, vy: 15, dmg: 8, radius: 1.3 },
    down: custom('馬・蹩馬腿（定身）', {
      cd: 3000, startup: 140, active: 120, recovery: 340, dmg: 6, kb: 4, radius: 2.4, pinMs: 1100,
      hooks: { onActive(c: SkillContext) { const p: Vec3 = [c.caster.pos[0] + fwd(c) * 1.2, c.caster.pos[1] - 0.5, 0]; c.strike(); c.spawnZone(p, { radius: 2.4, durationMs: 2600, slowFactor: 0.35, color: '#fca5a5', damagePerSec: 3 }); c.fx({ kind: 'ring', pos: p, color: '#fca5a5', ttl: 500, radius: 2.4 }) } },
    }),
  },
  {
    // 炮：隔山打牛、間接火力
    name: '炮', color: '#f97316',
    s1: { k: 'shots', name: '炮・隔山打牛（拋射重炮）', angles: [40], speed: 15, radius: 0.5, dmg: 15, gravity: 1, explode: 2.8, kb: 13, cd: 2000 },
    side: custom('炮・齊射（落在對手頭上）', {
      cd: 2600, startup: 200, active: 600, recovery: 360, dmg: 8, kb: 10,
      hooks: {
        onStart(c: SkillContext) { c.scratch.n = 0; c.scratch.t = 0 },
        onTick(c: SkillContext) {
          if (c.phase !== 'active') { if (c.phase === 'startup') c.setLocalVelocity(0, null, 0); return }
          c.setLocalVelocity(0, null, 0)
          if (c.scratch.n >= 3 || !every(c, 't', 200)) return
          c.scratch.n++
          const e = c.nearestEnemy()
          const x = e && Math.abs(e.pos[0] - c.caster.pos[0]) < 15 ? e.pos[0] + (c.scratch.n - 2) * 1.4 : c.caster.pos[0] + fwd(c) * (4 + c.scratch.n * 2)
          const y = (e ? e.pos[1] : c.caster.pos[1]) + 6
          c.spawnProjectile({ pos: [x, y, 0], vel: [0, -16, 0], radius: 0.45, ttlMs: 1200, pierce: false, color: '#f97316', gravity: 0, explodeRadius: 2.2 })
          c.fx({ kind: 'ring', pos: [x, y, 0], color: '#fdba74', ttl: 300, radius: 0.9 })
        },
      },
    }),
    up: { k: 'leap', name: '炮・後座力升空', vx: -2, vy: 22, dmg: 7, radius: 1.3 },
    down: { k: 'field', name: '炮・埋設地雷', radius: 3, ms: 2400, slow: 0.7, dps: 7, dmg: 8 },
  },
  {
    // 車：長驅直入
    name: '車', color: '#ef4444',
    s1: { k: 'shots', name: '車・長驅直射（全場貫穿）', angles: [0], speed: 34, radius: 0.7, dmg: 12, pierce: true, kb: 11, cd: 1700, range: 26, ttl: 900 },
    side: custom('車・橫衝直撞（貫穿衝鋒）', {
      cd: 2200, startup: 120, active: 700, recovery: 360, dmg: 10, kb: 13, radius: 1.5, hitbox: true,
      hooks: {
        onTick(c: SkillContext) {
          if (c.phase !== 'active') return
          c.setLocalVelocity(0, null, 26)
          if (every(c, 'r', 200)) c.resetHits()
        },
      },
    }),
    up: { k: 'leap', name: '車・升樓', vx: 0, vy: 12, dmg: 9, radius: 1.7 },
    down: { k: 'field', name: '車・碾壓震地', radius: 3.3, ms: 1000, slow: 0.7, dps: 5, dmg: 13, kb: 13, cd: 2400 },
  },
  {
    // 帥：九宮、將軍、老將對臉
    name: '帥', color: '#facc15',
    s1: { k: 'shots', name: '帥・將軍！（定身）', angles: [0], speed: 15, radius: 1.3, dmg: 9, pierce: false, pin: 900, kb: 5, cd: 2200 },
    side: custom('帥・老將對臉（瞬間長線）', {
      cd: 2600, startup: 260, active: 140, recovery: 360, dmg: 12, kb: 10, pinMs: 700,
      hooks: {
        onActive(c: SkillContext) {
          c.spawnProjectile({ pos: at(c, 0.3, 0.6), vel: [fwd(c) * 60, 0, 0], radius: 0.9, ttlMs: 500, pierce: true, color: '#facc15', maxRange: 28 })
          c.fx({ kind: 'beam', pos: at(c, 0.3, 0.6), yaw: Math.atan2(fwd(c), 0), length: 26, radius: 0.3, color: '#fde68a', ttl: 300 })
          c.shake(0.3)
        },
      },
    }),
    up: { k: 'leap', name: '帥・九宮升', vx: 2, vy: 13, dmg: 8, radius: 1.5 },
    down: custom('帥・九宮結界（回復）', {
      cd: 3200, startup: 130, active: 120, recovery: 320, dmg: 7, kb: 6, radius: 3,
      hooks: {
        onActive(c: SkillContext) {
          heal(c, 8)
          const p: Vec3 = [c.caster.pos[0], c.caster.pos[1] - 0.6, 0]
          c.spawnZone(p, { radius: 3.6, durationMs: 3000, slowFactor: 0.45, color: '#facc15', damagePerSec: 6 })
          c.fx({ kind: 'ring', pos: p, color: '#fde68a', ttl: 700, radius: 3.6 })
          c.strike()
        },
      },
    }),
  },
]

for (const [cid, forms] of [['chess', CHESS], ['xiangqi', XIANGQI]] as const) {
  for (let i = 1; i < forms.length; i++) {
    for (const slot of ['s1', 'side', 'up', 'down'] as const) {
      const base = getSkill(`${cid}.${slot}`)
      if (!base) continue
      registerSkill(build(`${cid}.${slot}.${i}`, base, forms[i].color, forms[i][slot]))
    }
  }
  // 技能 2：換子
  const s2 = getSkill(`${cid}.s2`)
  if (s2) {
    Object.assign(s2, {
      charge: undefined, projectile: undefined, chain: undefined, applyStatus: undefined, hitbox: undefined, noAim: undefined, heavyMs: undefined, pinMs: undefined,
      name: `換子（${forms.map((f) => f.name).join('→')}）`,
      energyCost: 0, cooldownMs: 600, startupMs: 70, activeMs: 60, recoveryMs: 140,
      damage: 0, knockback: { dir: [0, 0, 0], base: 0, scaling: 0 },
      hooks: {
        onActive(c: SkillContext) {
          const next = ((chessForm[c.caster.id] ?? 0) + 1) % forms.length
          chessForm[c.caster.id] = next
          const f = forms[next]
          text(c, `${f.name}`, f.color, 1100)
          c.fx({ kind: 'ring', pos: [c.caster.pos[0], c.caster.pos[1], 0], color: f.color, ttl: 500, radius: 1.8 })
          c.fx({ kind: 'burst', pos: [c.caster.pos[0], c.caster.pos[1], 0], color: f.color, ttl: 450, count: 14, speed: 4, size: 0.12 })
        },
      },
    } as Partial<SkillDef>)
  }
}
