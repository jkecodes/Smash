import { allSkills, getSkill, registerSkill } from './registry'
import { samRequest } from '../tortleBridge'
import type { SkillContext, SkillDef, Vec3 } from '../types'

/**
 * 《崩壞：星穹鐵道》流螢 ⇄ 薩姆：兩種攻擊模式。
 *  · 平常是「流螢」（firefly.*）：身形輕、出招快，用踢擊與流火彈幕作戰。
 *  · 衝能（覺醒條）集滿就變成「薩姆」（sam.*）一段時間：裝甲重砲形態，原本的重擊與貫穿炎刃。
 *  · 流螢的大招＝「完全燃燒」：直接進入薩姆形態。薩姆形態下的大招是原本的星海連斬。
 * 模式切換在 sim.tryStartSkill 依覺醒狀態把 firefly.* 換成 sam.*。
 */
const at = (c: SkillContext, y: number, fwd: number): Vec3 => {
  const w = c.toWorld([0, y, fwd])
  return [c.caster.pos[0] + w[0], c.caster.pos[1] + w[1], 0]
}

// ---- 1. 先把目前的（薩姆風格）招式整組複製成 sam.*
const FF = allSkills().filter((s) => s.id.startsWith('firefly.'))
for (const d of FF) {
  const suffix = d.id.slice('firefly.'.length)
  if (getSkill(`sam.${suffix}`)) continue
  registerSkill({
    ...d,
    id: `sam.${suffix}`,
    chain: d.chain ? d.chain.replace('firefly.', 'sam.') : undefined,
    // 薩姆：慢一點、重一點
    startupMs: Math.round(d.startupMs * 1.1),
    damage: d.damage * 1.12,
    knockback: { ...d.knockback, base: d.knockback.base * 1.1, scaling: d.knockback.scaling * 1.1 },
  })
}

// ---- 2. 流螢（平常形態）：改名、出招更快、威力略輕
const NAMES: Record<string, string> = {
  a1: '流螢・火花踢', a2: '流螢・迴旋踢',
  fTilt: '流螢・橫踢', uTilt: '流螢・火花上挑', dTilt: '流螢・低掃踢',
  fSmash: '流螢・焰踢', uSmash: '流螢・昇火蹴', dSmash: '流螢・蓄火重踢',
  side: '流螢・疾火突刺', up: '流螢・火翼升空', down: '流螢・落火踢', s2: '流螢・流火環',
}
for (const d of FF) {
  const suffix = d.id.slice('firefly.'.length)
  if (NAMES[suffix]) d.name = NAMES[suffix]
  if (suffix !== 'ult') {
    d.startupMs = Math.max(40, Math.round(d.startupMs * 0.85))
    d.recoveryMs = Math.round(d.recoveryMs * 0.9)
    d.damage = d.damage * 0.9
    d.knockback = { ...d.knockback, base: d.knockback.base * 0.93, scaling: d.knockback.scaling * 0.93 }
  }
}

// 流火彈幕：朝前方連射三發小火球，命中點燃
{
  const d = getSkill('firefly.s1')
  if (d) {
    Object.assign(d, {
      charge: undefined, projectile: undefined, chain: undefined, hitbox: undefined, noAim: undefined,
      name: '流螢・流火彈幕（三連火球）',
      energyCost: 0, cooldownMs: 1250, startupMs: 90, activeMs: 330, recoveryMs: 200,
      damage: 5, knockback: { dir: [0, 0.2, 1], base: 6, scaling: 6, hitstunMs: 200 },
      applyStatus: { kind: 'burn', ms: 1400 },
      hooks: {
        onStart(c: SkillContext) { c.scratch.shots = 0 },
        onTick(c: SkillContext) {
          if (c.phase !== 'active') return
          c.setLocalVelocity(0, null, 0)
          const due = Math.min(3, 1 + Math.floor(c.phaseMs / 110))
          while ((c.scratch.shots ?? 0) < due) {
            const i = c.scratch.shots ?? 0
            c.scratch.shots = i + 1
            c.resetHits()
            c.spawnProjectile({ pos: at(c, 0.25 + (i - 1) * 0.16, 0.9), vel: [c.forward[0] * 22, (i - 1) * 1.4, 0], radius: 0.42, ttlMs: 800, pierce: false, color: '#fb923c', maxRange: 13 })
            c.fx({ kind: 'burst', pos: at(c, 0.25, 0.9), color: '#fdba74', ttl: 200, count: 6, speed: 5, size: 0.1 })
          }
        },
      },
    } as Partial<SkillDef>)
  }
}

// 完全燃燒：流螢的大招＝進入薩姆形態
{
  const d = getSkill('firefly.ult')
  if (d) {
    Object.assign(d, {
      charge: undefined, projectile: undefined, chain: undefined, noAim: undefined, applyStatus: undefined,
      name: '火螢Ⅳ型・完全燃燒（薩姆降臨！）', ultStyle: 'barrage',
      startupMs: 380, activeMs: 160, recoveryMs: 380,
      damage: 12, knockback: { dir: [0, 0.8, 0.6], base: 16, scaling: 15, radial: true, hitstunMs: 420 },
      hitbox: { offset: [0, 0.2, 0], radius: 2.8 },
      hooks: {
        onActive(c: SkillContext) {
          samRequest[c.caster.id] = true
          const p: Vec3 = [...c.caster.pos]
          c.fx({ kind: 'ring', pos: p, color: '#f97316', ttl: 700, radius: 4.0, plane: 'vertical' })
          c.fx({ kind: 'ring', pos: p, color: '#4ade80', ttl: 600, radius: 2.6 })
          c.fx({ kind: 'burst', pos: p, color: '#fdba74', ttl: 800, count: 40, speed: 10, size: 0.2 })
          c.shake(0.8)
        },
      },
    } as Partial<SkillDef>)
  }
}

// ---- 薩姆：用背後的推進器噴射移動（疾火突刺＝噴射衝刺、火翼升空＝噴射升空）
function jetFlame(c: SkillContext, dir: 'back' | 'down') {
  const p = c.caster.pos
  const bx = dir === 'back' ? p[0] - c.forward[0] * 0.7 : p[0] - c.forward[0] * 0.3
  const by = dir === 'back' ? p[1] + 0.1 : p[1] - 0.8
  c.fx({ kind: 'burst', pos: [bx, by, 0], color: '#fb923c', ttl: 260, count: 5, speed: 5, size: 0.17 })
  c.fx({ kind: 'burst', pos: [bx, by, 0], color: '#fde68a', ttl: 180, count: 3, speed: 3, size: 0.1 })
}
{
  const sd = getSkill('sam.side')
  if (sd) {
    Object.assign(sd, {
      name: '火螢Ⅳ型・推進器噴射衝刺',
      startupMs: 80, activeMs: 340, recoveryMs: 260, cooldownMs: 1300,
      damage: 12, knockback: { dir: [0, 0.3, 1], base: 12, scaling: 12, hitstunMs: 300 },
      hitbox: { offset: [0, 0.1, 1.2], radius: 1.55 },
      hooks: {
        onStart(c: SkillContext) { c.fx({ kind: 'ring', pos: [...c.caster.pos], color: '#fb923c', ttl: 300, radius: 1.6, plane: 'vertical' }) },
        onTick(c: SkillContext) {
          if (c.phase !== 'active') return
          c.setLocalVelocity(0, 0, 28) // 背後推進器全開，直線噴射
          jetFlame(c, 'back')
          c.scratch.t = (c.scratch.t ?? 0) - c.dt * 1000
          if (c.scratch.t <= 0) { c.scratch.t = 60; c.fx({ kind: 'afterimage', pos: [...c.caster.pos], yaw: Math.atan2(c.forward[0], c.forward[2]), color: '#f97316', ttl: 260 }) }
        },
      },
    } as Partial<SkillDef>)
  }
  const up = getSkill('sam.up')
  if (up) {
    Object.assign(up, {
      name: '火螢Ⅳ型・推進器噴射升空',
      startupMs: 90, activeMs: 520, recoveryMs: 260,
      hooks: {
        onTick(c: SkillContext) {
          if (c.phase !== 'active') return
          c.setVelocity(c.forward[0] * 4, 17, 0) // 向上噴射，微微朝面向方向
          jetFlame(c, 'down')
        },
      },
    } as Partial<SkillDef>)
  }
}
