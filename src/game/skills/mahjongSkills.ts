import { getSkill, registerSkill } from './registry'
import { build, type Spec } from './chessSkills'
import { chessForm } from '../tortleBridge'
import type { SkillContext, SkillDef, Vec3 } from '../types'

/**
 * 麻將（mahjong）：整個人是一張麻將牌，用技能 2「換牌」在 5 種牌型態間循環：
 *  萬（重擊）→ 筒（圓彈）→ 條（竹線）→ 風（風推）→ 龍（中發白三元牌）。
 * 型態 0＝萬（角色原本的招式 id），1~4 為其他型態（id + '.' + 型態編號，由 sim.tryStartSkill 替換）。
 * 與西洋棋／象棋共用 chessForm。
 */
const at = (c: SkillContext, y: number, fwd: number): Vec3 => {
  const w = c.toWorld([0, y, fwd])
  return [c.caster.pos[0] + w[0], c.caster.pos[1] + w[1], 0]
}
const text = (c: SkillContext, t: string, color: string, ttl = 900) =>
  undefined // 技能名稱不再在頭上冒字（參數保留以相容既有呼叫）
const every = (c: SkillContext, key: string, ms: number) => {
  c.scratch[key] = (c.scratch[key] ?? 0) - c.dt * 1000
  if (c.scratch[key] > 0) return false
  c.scratch[key] = ms
  return true
}
const custom = (name: string, o: Omit<Extract<Spec, { k: 'custom' }>, 'k' | 'name'>): Spec => ({ k: 'custom', name, ...o })

type Form = { name: string; glyph: string; color: string; s1: Spec; side: Spec; up: Spec; down: Spec }

export const MJ_FORMS: Form[] = [
  {
    name: '萬', glyph: '萬', color: '#dc2626',
    s1: { k: 'shots', name: '萬・重擊（粗大彈）', angles: [0], speed: 19, radius: 1.0, dmg: 14, kb: 12, cd: 1700 },
    side: { k: 'rush', name: '萬・骰子翻滾（衝撞）', speed: 19, ms: 440, dmg: 12, radius: 1.4, kb: 12 },
    up: { k: 'leap', name: '萬・翻桌', vx: 2, vy: 16, dmg: 10, radius: 1.6 },
    down: { k: 'field', name: '萬・洗牌震地', radius: 2.8, ms: 1200, slow: 0.7, dps: 4, dmg: 12, kb: 12 },
  },
  {
    name: '筒', glyph: '筒', color: '#2563eb',
    s1: { k: 'shots', name: '筒・圓彈散射', angles: [-24, -12, 0, 12, 24], speed: 17, radius: 0.38, dmg: 6, kb: 7, cd: 1700 },
    side: custom('筒・滾輪突進（多段）', {
      cd: 1900, startup: 120, active: 520, recovery: 300, dmg: 7, kb: 9, radius: 1.4, hitbox: true,
      hooks: { onTick(c: SkillContext) { if (c.phase !== 'active') return; c.setLocalVelocity(0, null, 20); if (every(c, 'r', 150)) c.resetHits() } },
    }),
    up: { k: 'leap', name: '筒・滾輪躍', vx: 4, vy: 15, dmg: 8, radius: 1.4 },
    down: { k: 'field', name: '筒・圓牌地雷', radius: 3, ms: 2400, slow: 0.7, dps: 7, dmg: 8 },
  },
  {
    name: '條', glyph: '條', color: '#16a34a',
    s1: custom('條・竹線（三條平行貫穿）', {
      cd: 1800, startup: 130, active: 120, recovery: 300, dmg: 8, kb: 8,
      hooks: { onActive(c: SkillContext) { for (const y of [-0.5, 0, 0.5]) { const o = at(c, 0.3 + y, 0.9); c.spawnProjectile({ pos: o, vel: [c.forward[0] * 24, 0, 0], radius: 0.3, ttlMs: 800, pierce: true, color: '#16a34a', maxRange: 16 }) } c.fx({ kind: 'ring', pos: at(c, 0.3, 1), color: '#4ade80', ttl: 300, radius: 1.4, plane: 'vertical' }) } },
    }),
    side: { k: 'shots', name: '條・竹節連射', angles: [8, 0, -8], speed: 24, radius: 0.35, dmg: 6, pierce: true, kb: 7, cd: 1800 },
    up: { k: 'leap', name: '條・竹竿撐跳', vx: 5, vy: 18, dmg: 8, radius: 1.4 },
    down: { k: 'field', name: '條・竹林（減速區）', radius: 3.2, ms: 2600, slow: 0.45, dps: 8, dmg: 7 },
  },
  {
    name: '風', glyph: '東', color: '#0ea5e9',
    s1: { k: 'shots', name: '風・強風推擊（大擊飛）', angles: [0], speed: 15, radius: 1.6, dmg: 6, pierce: true, kb: 16, cd: 1800 },
    side: { k: 'rush', name: '風・疾風突進', speed: 27, ms: 300, dmg: 8, radius: 1.3, kb: 11 },
    up: { k: 'leap', name: '風・旋風升空', vx: 1, vy: 21, dmg: 6, radius: 1.8 },
    down: { k: 'field', name: '風・龍捲（大擊飛）', radius: 3.4, ms: 1600, slow: 0.5, dps: 6, dmg: 7, kb: 15 },
  },
  {
    name: '龍', glyph: '中', color: '#facc15',
    s1: custom('龍・中發白（三元牌齊發）', {
      cd: 2200, startup: 150, active: 140, recovery: 320, dmg: 9, kb: 10,
      hooks: {
        onActive(c: SkillContext) {
          const o = at(c, 0.3, 0.9), f = c.forward[0]
          c.spawnProjectile({ pos: o, vel: [f * 34, 0, 0], radius: 0.6, ttlMs: 700, pierce: true, color: '#ef4444', maxRange: 24 }) // 中：貫穿紅光
          c.spawnProjectile({ pos: o, vel: [f * 12, 5, 0], radius: 0.5, ttlMs: 1300, pierce: false, color: '#22c55e', gravity: -24, explodeRadius: 2.4 }) // 發：爆炸彈
          c.caster.damage = Math.max(0, c.caster.damage - 4) // 白：回復一點
          c.fx({ kind: 'burst', pos: [c.caster.pos[0], c.caster.pos[1], 0], color: '#f8fafc', ttl: 500, count: 10, speed: 3, size: 0.12 })
          text(c, '中・發・白', '#facc15')
        },
      },
    }),
    side: { k: 'rush', name: '龍・白板衝撞', speed: 17, ms: 480, dmg: 11, radius: 1.5, kb: 12 },
    up: { k: 'leap', name: '龍・昇龍', vx: 2, vy: 17, dmg: 11, radius: 1.8 },
    down: custom('龍・發財結界（回復）', {
      cd: 3200, startup: 130, active: 120, recovery: 320, dmg: 7, kb: 6, radius: 3,
      hooks: {
        onActive(c: SkillContext) {
          c.caster.damage = Math.max(0, c.caster.damage - 8)
          const p: Vec3 = [c.caster.pos[0], c.caster.pos[1] - 0.6, 0]
          c.spawnZone(p, { radius: 3.4, durationMs: 2600, slowFactor: 0.5, color: '#22c55e', damagePerSec: 6 })
          c.fx({ kind: 'ring', pos: p, color: '#86efac', ttl: 700, radius: 3.4 })
          c.strike()
        },
      },
    }),
  },
]

for (let i = 0; i < MJ_FORMS.length; i++) {
  for (const slot of ['s1', 'side', 'up', 'down'] as const) {
    const base = getSkill(`mahjong.${slot}`)
    if (!base) continue
    if (i === 0) Object.assign(base, build(base.id, base, MJ_FORMS[0].color, MJ_FORMS[0][slot])) // 萬＝基礎招式
    else registerSkill(build(`mahjong.${slot}.${i}`, base, MJ_FORMS[i].color, MJ_FORMS[i][slot]))
  }
}

// 技能 2：換牌
{
  const s2 = getSkill('mahjong.s2')
  if (s2) {
    Object.assign(s2, {
      charge: undefined, projectile: undefined, chain: undefined, applyStatus: undefined, hitbox: undefined, noAim: undefined, heavyMs: undefined, pinMs: undefined,
      name: `換牌（${MJ_FORMS.map((f) => f.name).join('→')}）`,
      energyCost: 0, cooldownMs: 600, startupMs: 70, activeMs: 60, recoveryMs: 140,
      damage: 0, knockback: { dir: [0, 0, 0], base: 0, scaling: 0 },
      hooks: {
        onActive(c: SkillContext) {
          const next = ((chessForm[c.caster.id] ?? 0) + 1) % MJ_FORMS.length
          chessForm[c.caster.id] = next
          const f = MJ_FORMS[next]
          text(c, f.name, f.color, 1100)
          c.fx({ kind: 'ring', pos: [c.caster.pos[0], c.caster.pos[1], 0], color: f.color, ttl: 500, radius: 1.8 })
          c.fx({ kind: 'burst', pos: [c.caster.pos[0], c.caster.pos[1], 0], color: f.color, ttl: 450, count: 14, speed: 4, size: 0.12 })
        },
      },
    } as Partial<SkillDef>)
  }
}

// 大招：天和——整副牌從天而降，最後「胡！」環形爆發
{
  const d = getSkill('mahjong.ult')
  if (d) {
    Object.assign(d, {
      charge: undefined, projectile: undefined, chain: undefined, noAim: undefined, hitbox: undefined,
      name: '《天和》整副牌從天而降！',
      startupMs: 420, activeMs: 2600, recoveryMs: 420,
      damage: 7, knockback: { dir: [0, -0.2, 0.6], base: 9, scaling: 9, hitstunMs: 260 },
      hooks: {
        onStart(c: SkillContext) { text(c, '天和！', '#fde047', 1400) },
        onTick(c: SkillContext) {
          if (c.phase === 'startup') { c.setLocalVelocity(0, null, 0); return }
          if (c.phase !== 'active') return
          c.setLocalVelocity(0, null, 0)
          if (c.phaseMs > 2300 && !c.scratch.fin) {
            c.scratch.fin = 1
            text(c, '胡！', '#fde047', 1300)
            c.fx({ kind: 'ring', pos: [c.caster.pos[0], c.caster.pos[1] + 0.5, 0], color: '#fde047', ttl: 700, radius: 6, plane: 'vertical' })
            for (let i = 0; i < 15; i++) {
              const a = (i / 15) * Math.PI * 2
              c.spawnProjectile({ pos: [c.caster.pos[0], c.caster.pos[1] + 0.8, 0], vel: [Math.cos(a) * 14, Math.sin(a) * 14, 0], radius: 0.5, ttlMs: 700, pierce: true, color: MJ_FORMS[i % MJ_FORMS.length].color, maxRange: 10 })
            }
            c.shake(0.45)
          }
          if (!every(c, 't', 60)) return
          for (let k = 0; k < 2; k++) {
            const x = c.caster.pos[0] + (Math.random() * 2 - 1) * 11
            const f = MJ_FORMS[Math.floor(Math.random() * MJ_FORMS.length)]
            c.spawnProjectile({ pos: [x, c.caster.pos[1] + 8 + Math.random() * 2, 0], vel: [(Math.random() - 0.5) * 2, -(14 + Math.random() * 6), 0], radius: 0.45, ttlMs: 1200, pierce: false, color: f.color, maxRange: 16 })
            if (Math.random() < 0.3) c.fx({ kind: 'text', pos: [x, c.caster.pos[1] + 4, 0], color: f.color, ttl: 700, text: f.glyph })
          }
        },
      },
    } as Partial<SkillDef>)
  }
}
