import { getSkill } from './registry'
import type { SkillContext, SkillDef, Vec3 } from '../types'

const at = (c: SkillContext, y: number, fwd: number): Vec3 => {
  const w = c.toWorld([0, y, fwd])
  return [c.caster.pos[0] + w[0], c.caster.pos[1] + w[1], 0]
}
const yawOf = (c: SkillContext) => Math.atan2(c.forward[0], c.forward[2])

// ── 神魔之塔・大魔導士莫莉（水屬性主角） ──
{
  const s1 = getSkill('molly.s1')
  if (s1) {
    Object.assign(s1, {
      name: '水符石連彈',
      cooldownMs: 1150, startupMs: 90, activeMs: 240, recoveryMs: 210,
      damage: 4.5, knockback: { dir: [0, 0.25, 1], base: 7.5, scaling: 7.5, hitstunMs: 210 },
      applyStatus: { kind: 'freeze', ms: 650 },
      projectile: undefined, charge: undefined,
      hooks: {
        onStart(c: SkillContext) { c.scratch.k = 0; c.scratch.t = 0 },
        onTick(c: SkillContext) {
          if (c.phase !== 'active') return
          c.scratch.t = (c.scratch.t ?? 0) - c.dt * 1000
          if (c.scratch.t <= 0 && (c.scratch.k ?? 0) < 3) {
            c.scratch.t = 75
            const k = (c.scratch.k = (c.scratch.k ?? 0) + 1)
            const vy = (k - 2) * 1.4
            c.spawnProjectile({
              pos: at(c, 0.28, 0.85),
              vel: [c.forward[0] * 24, vy, 0],
              radius: 0.44, ttlMs: 850, pierce: false, color: '#38bdf8', maxRange: 17,
            })
            c.fx({ kind: 'ring', pos: at(c, 0.28, 0.85), color: '#7dd3fc', ttl: 220, radius: 1.25, plane: 'vertical' })
          }
        },
      },
    } as Partial<SkillDef>)
  }

  const side = getSkill('molly.side')
  if (side) {
    Object.assign(side, {
      name: '潮汐推進浪',
      cooldownMs: 1400, startupMs: 80, activeMs: 280, recoveryMs: 210,
      damage: 5.5, knockback: { dir: [0, 0.42, 1], base: 9.5, scaling: 9.5, hitstunMs: 250 },
      hitbox: { offset: [0, 0.2, 1.35], radius: 1.75, manual: true },
      charge: undefined,
      hooks: {
        onStart(c: SkillContext) { c.scratch.k = 0; c.scratch.t = 0 },
        onTick(c: SkillContext) {
          if (c.phase !== 'active') return
          c.setLocalVelocity(0, 1.4, 22)
          c.scratch.t = (c.scratch.t ?? 0) - c.dt * 1000
          if (c.scratch.t <= 0 && (c.scratch.k ?? 0) < 2) {
            c.scratch.t = 120
            c.scratch.k = (c.scratch.k ?? 0) + 1
            c.resetHits()
            c.strike({ offset: [0, 0.2, 1.35], radius: 1.8 })
            c.fx({ kind: 'ring', pos: at(c, 0.2, 1.1), color: '#38bdf8', ttl: 260, radius: 2.1, plane: 'vertical' })
            c.fx({ kind: 'afterimage', pos: [...c.caster.pos], yaw: yawOf(c), color: '#7dd3fc', ttl: 260 })
          }
        },
      },
    } as Partial<SkillDef>)
  }

  const up = getSkill('molly.up')
  if (up) {
    Object.assign(up, {
      name: '寒冰水柱躍',
      cooldownMs: 1200, startupMs: 75, activeMs: 270, recoveryMs: 200,
      damage: 8.5, knockback: { dir: [0, 0.8, 0.5], base: 10.5, scaling: 10.5, hitstunMs: 260 },
      hitbox: { offset: [0, 0.55, 0.4], radius: 1.65 },
      applyStatus: { kind: 'freeze', ms: 750 },
      noAim: true,
      hooks: {
        onActive(c: SkillContext) {
          c.setLocalVelocity(0, 20.5, 4)
          c.fx({ kind: 'pillar', pos: [c.caster.pos[0], c.caster.pos[1] - 0.3, 0], color: '#38bdf8', ttl: 380, radius: 1.75 })
          c.fx({ kind: 'ring', pos: [...c.caster.pos], color: '#bae6fd', ttl: 300, radius: 2.0 })
        },
      },
    } as Partial<SkillDef>)
  }

  const down = getSkill('molly.down')
  if (down) {
    Object.assign(down, {
      name: '水元素凍結領域',
      cooldownMs: 2100, startupMs: 100, activeMs: 180, recoveryMs: 220,
      damage: 8.0, knockback: { dir: [0, 0.55, 0.7], base: 9.5, scaling: 9.5, radial: true, hitstunMs: 260 },
      hitbox: { offset: [0, 0.05, 0.3], radius: 2.35 },
      applyStatus: { kind: 'freeze', ms: 900 },
      charge: undefined,
      hooks: {
        onActive(c: SkillContext) {
          c.spawnZone([c.caster.pos[0], c.caster.pos[1] - 0.1, 0], {
            radius: 2.9, durationMs: 3600, slowFactor: 0.42, color: '#0ea5e9', damagePerSec: 6.5,
          })
          c.fx({ kind: 'ring', pos: [c.caster.pos[0], c.caster.pos[1] - 0.1, 0], color: '#38bdf8', ttl: 380, radius: 2.9 })
          c.fx({ kind: 'burst', pos: [...c.caster.pos], color: '#bae6fd', ttl: 340, count: 14, speed: 6, size: 0.14 })
        },
      },
    } as Partial<SkillDef>)
  }

  const s2 = getSkill('molly.s2')
  if (s2) {
    Object.assign(s2, {
      name: '浪濤護盾・極冰漩渦',
      cooldownMs: 2150, startupMs: 110, activeMs: 390, recoveryMs: 250,
      damage: 4.8, knockback: { dir: [0, 0.58, 0.82], base: 11.5, scaling: 11.5, radial: true, hitstunMs: 310 },
      hitbox: { offset: [0, 0.2, 0.1], radius: 2.7, manual: true },
      applyStatus: { kind: 'freeze', ms: 1200 },
      projectile: undefined, charge: undefined,
      hooks: {
        onStart(c: SkillContext) { c.scratch.k = 0; c.scratch.t = 0 },
        onTick(c: SkillContext) {
          if (c.phase !== 'active') return
          c.scratch.t = (c.scratch.t ?? 0) - c.dt * 1000
          if (c.scratch.t <= 0 && (c.scratch.k ?? 0) < 3) {
            c.scratch.t = 120
            const k = (c.scratch.k = (c.scratch.k ?? 0) + 1)
            c.resetHits()
            c.strike({ offset: [0, 0.2, 0.1], radius: 2.75 })
            c.fx({ kind: 'ring', pos: [...c.caster.pos], color: k === 3 ? '#bae6fd' : '#38bdf8', ttl: 320, radius: 2.3 + k * 0.25 })
            if (k === 3) {
              c.fx({ kind: 'pillar', pos: [c.caster.pos[0], c.caster.pos[1] - 0.25, 0], color: '#7dd3fc', ttl: 400, radius: 2.0 })
              c.shake(0.5)
            }
          }
        },
      },
    } as Partial<SkillDef>)
  }

  const ult = getSkill('molly.ult')
  if (ult) {
    Object.assign(ult, {
      name: '「界限突破・水（冰海星河連消）」！',
      energyCost: 0, requiresUlt: true, ultStyle: 'barrage', bypassShield: true,
      cooldownMs: 0, startupMs: 250, activeMs: 820, recoveryMs: 280,
      damage: 6.5, knockback: { dir: [0, 0.52, 1], base: 17.5, scaling: 18.0, hitstunMs: 420 },
      hitbox: { offset: [0, 0.3, 5.0], radius: 2.8, length: 14, manual: true },
      applyStatus: { kind: 'freeze', ms: 1700 },
      noAim: true,
      hooks: {
        onStart(c: SkillContext) {
          c.scratch.k = 0; c.scratch.t = 0; c.scratch.done = false
          c.setGravityScale(0.12)
          c.fx({ kind: 'ring', pos: [...c.caster.pos], color: '#38bdf8', ttl: 480, radius: 2.6, plane: 'vertical' })
        },
        onTick(c: SkillContext) {
          if (c.phase === 'recovery') return
          c.setInvulnerable(140)
          if (c.phase !== 'active') return
          c.setLocalVelocity(0, 0, 0)
          c.scratch.t = (c.scratch.t ?? 0) - c.dt * 1000
          if (c.scratch.t <= 0 && (c.scratch.k ?? 0) < 7) {
            c.scratch.t = 82
            const k = (c.scratch.k = (c.scratch.k ?? 0) + 1)
            const rx = c.caster.pos[0] + c.forward[0] * (1.8 + k * 1.45)
            const ry = c.caster.pos[1] + 5.6
            c.spawnProjectile({
              pos: [rx, ry, 0], vel: [c.forward[0] * 3.5, -24, 0],
              radius: 0.56, ttlMs: 820, pierce: true, color: '#38bdf8', maxRange: 18,
            })
            c.fx({ kind: 'ring', pos: [rx, ry - 0.5, 0], color: '#bae6fd', ttl: 240, radius: 1.3 })
          }
          if (!c.scratch.done && c.phaseMs >= 640) {
            c.scratch.done = true
            c.resetHits()
            c.strike({ offset: [0, 0.3, 2.0], radius: 2.8, length: 16 })
            c.fx({ kind: 'beam', pos: at(c, 0.3, 0.8), yaw: yawOf(c), length: 17, radius: 0.8, color: '#38bdf8', ttl: 500 })
            c.fx({ kind: 'burst', pos: at(c, 0.3, 4.0), color: '#bae6fd', ttl: 480, count: 24, speed: 9, size: 0.18 })
            c.shake(0.95)
          }
        },
        onEnd(c: SkillContext) { c.setGravityScale(1) },
      },
    } as Partial<SkillDef>)
  }
}

// ── 神魔之塔・龍焰騎士肖恩（火屬性主角） ──
{
  const s1 = getSkill('sean.s1')
  if (s1) {
    Object.assign(s1, {
      name: '火符石烈焰斬波',
      cooldownMs: 1150, startupMs: 90, activeMs: 160, recoveryMs: 210,
      damage: 10.5, knockback: { dir: [0, 0.3, 1], base: 9.5, scaling: 9.8, hitstunMs: 240 },
      applyStatus: { kind: 'burn', ms: 2600 },
      projectile: { speed: 25, radius: 0.52, lifetimeMs: 750, pierce: true, offset: [0, 0.25, 0.85], color: '#fb923c' },
      charge: undefined,
      hooks: {
        onActive(c: SkillContext) {
          c.fx({ kind: 'slash', pos: at(c, 0.25, 1.0), yaw: yawOf(c), plane: 'vertical', tilt: 0.2, color: '#ef4444', ttl: 260, radius: 2.1 })
        },
      },
    } as Partial<SkillDef>)
  }

  const side = getSkill('sean.side')
  if (side) {
    Object.assign(side, {
      name: '龍焰衝鋒斬',
      cooldownMs: 1400, startupMs: 70, activeMs: 300, recoveryMs: 220,
      damage: 4.5, knockback: { dir: [0, 0.35, 1], base: 9.5, scaling: 9.5, hitstunMs: 250 },
      hitbox: { offset: [0, 0.18, 1.35], radius: 1.75, manual: true },
      applyStatus: { kind: 'burn', ms: 2400 },
      charge: undefined,
      hooks: {
        onStart(c: SkillContext) { c.scratch.k = 0; c.scratch.t = 0 },
        onTick(c: SkillContext) {
          if (c.phase !== 'active') return
          c.setLocalVelocity(0, null, 25)
          c.scratch.t = (c.scratch.t ?? 0) - c.dt * 1000
          if (c.scratch.t <= 0 && (c.scratch.k ?? 0) < 3) {
            c.scratch.t = 90
            const k = (c.scratch.k = (c.scratch.k ?? 0) + 1)
            c.resetHits()
            c.strike({ offset: [0, 0.18, 1.4], radius: 1.8 })
            c.fx({
              kind: 'slash', pos: at(c, 0.2, 1.2), yaw: yawOf(c),
              plane: 'horizontal', tilt: k % 2 ? 0.38 : -0.38, flip: k % 2 === 0,
              color: k === 3 ? '#fde047' : '#ef4444', ttl: 240, radius: 2.35,
            })
            c.fx({ kind: 'afterimage', pos: [...c.caster.pos], yaw: yawOf(c), color: '#fb923c', ttl: 250 })
          }
        },
      },
    } as Partial<SkillDef>)
  }

  const up = getSkill('sean.up')
  if (up) {
    Object.assign(up, {
      name: '炎龍昇天斬',
      cooldownMs: 1200, startupMs: 70, activeMs: 280, recoveryMs: 210,
      damage: 11.2, knockback: { dir: [0, 0.78, 0.6], base: 11.5, scaling: 11.5, hitstunMs: 280 },
      hitbox: { offset: [0, 0.65, 0.85], radius: 1.95 },
      applyStatus: { kind: 'burn', ms: 2600 },
      noAim: true,
      hooks: {
        onActive(c: SkillContext) {
          c.setLocalVelocity(0, 21, 5.5)
          c.fx({ kind: 'slash', pos: at(c, 0.6, 0.8), yaw: yawOf(c), plane: 'vertical', tilt: 0.12, color: '#ef4444', ttl: 300, radius: 2.45 })
          c.fx({ kind: 'pillar', pos: [...c.caster.pos], color: '#fb923c', ttl: 340, radius: 1.6 })
        },
      },
    } as Partial<SkillDef>)
  }

  const down = getSkill('sean.down')
  if (down) {
    Object.assign(down, {
      name: '烈焰破地重劈',
      cooldownMs: 1600, startupMs: 110, activeMs: 180, recoveryMs: 220,
      damage: 12.5, knockback: { dir: [0, 0.58, 0.8], base: 13.0, scaling: 13.0, radial: true, hitstunMs: 320 },
      hitbox: { offset: [0, 0.05, 0.5], radius: 2.55 },
      applyStatus: { kind: 'burn', ms: 3000 },
      charge: undefined,
      hooks: {
        onActive(c: SkillContext) {
          c.setLocalVelocity(0, -12, 2)
          c.fx({ kind: 'pillar', pos: [c.caster.pos[0] - 1.5, c.caster.pos[1] - 0.3, 0], color: '#ef4444', ttl: 380, radius: 1.4 })
          c.fx({ kind: 'pillar', pos: [c.caster.pos[0] + 1.5, c.caster.pos[1] - 0.3, 0], color: '#fb923c', ttl: 380, radius: 1.4 })
          c.fx({ kind: 'ring', pos: [...c.caster.pos], color: '#fde047', ttl: 300, radius: 2.7 })
          c.shake(0.45)
        },
      },
    } as Partial<SkillDef>)
  }

  const s2 = getSkill('sean.s2')
  if (s2) {
    Object.assign(s2, {
      name: '焚天火環・赤焰爆發',
      cooldownMs: 2150, startupMs: 125, activeMs: 200, recoveryMs: 250,
      damage: 15.5, knockback: { dir: [0, 0.56, 0.85], base: 14.5, scaling: 14.5, radial: true, hitstunMs: 350 },
      hitbox: { offset: [0, 0.2, 0.2], radius: 2.85 },
      applyStatus: { kind: 'burn', ms: 3200 },
      projectile: undefined, charge: undefined,
      hooks: {
        onStart(c: SkillContext) {
          c.fx({ kind: 'ring', pos: [...c.caster.pos], color: '#fb923c', ttl: 240, radius: 1.4, plane: 'vertical' })
        },
        onActive(c: SkillContext) {
          c.fx({ kind: 'pillar', pos: [c.caster.pos[0], c.caster.pos[1] - 0.3, 0], color: '#ef4444', ttl: 460, radius: 2.45 })
          c.fx({ kind: 'ring', pos: [...c.caster.pos], color: '#fde047', ttl: 380, radius: 3.3 })
          c.fx({ kind: 'burst', pos: [...c.caster.pos], color: '#fb923c', ttl: 420, count: 22, speed: 8.5, size: 0.16 })
          c.shake(0.65)
        },
      },
    } as Partial<SkillDef>)
  }

  const ult = getSkill('sean.ult')
  if (ult) {
    Object.assign(ult, {
      name: '「界限突破・火（龍焰焚天連斬）」！',
      energyCost: 0, requiresUlt: true, ultStyle: 'charge', bypassShield: true,
      cooldownMs: 0, startupMs: 220, activeMs: 780, recoveryMs: 280,
      damage: 5.5, knockback: { dir: [0, 0.56, 1], base: 18.5, scaling: 18.5, hitstunMs: 450 },
      hitbox: { offset: [0, 0.25, 1.3], radius: 2.6, manual: true },
      applyStatus: { kind: 'burn', ms: 3800 },
      noAim: true,
      hooks: {
        onStart(c: SkillContext) {
          c.scratch.k = 0; c.scratch.t = 0; c.scratch.done = false
          c.setGravityScale(0.15)
        },
        onTick(c: SkillContext) {
          if (c.phase === 'recovery') return
          c.setInvulnerable(140)
          if (c.phase !== 'active') return
          c.setLocalVelocity(0, 0, 26)
          c.scratch.t = (c.scratch.t ?? 0) - c.dt * 1000
          if (c.scratch.t <= 0 && (c.scratch.k ?? 0) < 5) {
            c.scratch.t = 105
            const k = (c.scratch.k = (c.scratch.k ?? 0) + 1)
            c.resetHits()
            c.strike({ offset: [0, 0.25, 1.35], radius: 2.6 })
            c.fx({
              kind: 'slash', pos: at(c, 0.25, 1.2), yaw: yawOf(c),
              plane: k % 2 ? 'horizontal' : 'vertical', tilt: (k % 2 ? 1 : -1) * 0.45,
              color: k === 5 ? '#fde047' : '#ef4444', ttl: 280, radius: 2.9,
            })
            c.fx({ kind: 'afterimage', pos: [...c.caster.pos], yaw: yawOf(c), color: '#fb923c', ttl: 260 })
          }
          if ((c.scratch.k ?? 0) >= 5 && !c.scratch.done && c.phaseMs >= 580) {
            c.scratch.done = true
            c.setLocalVelocity(0, 0, 0)
            c.resetHits()
            c.strike({ offset: [0, 0.3, 1.6], radius: 3.4 })
            c.fx({ kind: 'pillar', pos: at(c, -0.3, 1.4), color: '#ef4444', ttl: 540, radius: 3.4 })
            c.fx({ kind: 'burst', pos: at(c, 0.3, 1.4), color: '#fde047', ttl: 500, count: 28, speed: 10, size: 0.2 })
            c.shake(1.0)
          }
        },
        onEnd(c: SkillContext) { c.setGravityScale(1) },
      },
    } as Partial<SkillDef>)
  }
}

// ── 神魔之塔・大地王者鄧肯（木屬性主角） ──
{
  const s1 = getSkill('duncan.s1')
  if (s1) {
    Object.assign(s1, {
      name: '木符石飛葉旋斧',
      cooldownMs: 1200, startupMs: 100, activeMs: 160, recoveryMs: 220,
      damage: 11.2, knockback: { dir: [0, 0.3, 1], base: 10.2, scaling: 10.5, hitstunMs: 260 },
      applyStatus: { kind: 'poison', ms: 3000 },
      projectile: { speed: 22, radius: 0.56, lifetimeMs: 850, pierce: true, offset: [0, 0.25, 0.9], color: '#22c55e' },
      charge: undefined,
      hooks: {
        onActive(c: SkillContext) {
          c.fx({ kind: 'ring', pos: at(c, 0.25, 0.9), color: '#4ade80', ttl: 260, radius: 1.5, plane: 'vertical' })
        },
      },
    } as Partial<SkillDef>)
  }

  const side = getSkill('duncan.side')
  if (side) {
    Object.assign(side, {
      name: '狂野大地衝撞',
      cooldownMs: 1450, startupMs: 95, activeMs: 280, recoveryMs: 230,
      damage: 12.8, knockback: { dir: [0, 0.42, 1], base: 13.0, scaling: 13.0, hitstunMs: 320 },
      hitbox: { offset: [0, 0.2, 1.4], radius: 2.0 },
      applyStatus: { kind: 'poison', ms: 2600 },
      charge: undefined,
      hooks: {
        onTick(c: SkillContext) {
          if (c.phase !== 'active') return
          c.setLocalVelocity(0, 1.0, 22)
        },
        onActive(c: SkillContext) {
          c.fx({ kind: 'ring', pos: at(c, 0.2, 1.2), color: '#22c55e', ttl: 300, radius: 2.2, plane: 'vertical' })
          c.fx({ kind: 'slash', pos: at(c, 0.2, 1.4), yaw: yawOf(c), plane: 'vertical', tilt: 0.18, color: '#bbf7d0', ttl: 280, radius: 2.4 })
        },
      },
    } as Partial<SkillDef>)
  }

  const up = getSkill('duncan.up')
  if (up) {
    Object.assign(up, {
      name: '藤蔓騰躍重擊',
      cooldownMs: 1250, startupMs: 80, activeMs: 280, recoveryMs: 210,
      damage: 11.8, knockback: { dir: [0, 0.78, 0.55], base: 12.0, scaling: 12.0, hitstunMs: 290 },
      hitbox: { offset: [0, 0.65, 0.75], radius: 2.05 },
      noAim: true,
      hooks: {
        onActive(c: SkillContext) {
          c.setLocalVelocity(0, 20, 4.5)
          c.fx({ kind: 'slash', pos: at(c, 0.6, 0.7), yaw: yawOf(c), plane: 'vertical', tilt: 0.1, color: '#22c55e', ttl: 320, radius: 2.55 })
          c.fx({ kind: 'ring', pos: [...c.caster.pos], color: '#4ade80', ttl: 300, radius: 2.0 })
        },
      },
    } as Partial<SkillDef>)
  }

  const down = getSkill('duncan.down')
  if (down) {
    Object.assign(down, {
      name: '荊棘大地裂震',
      cooldownMs: 2100, startupMs: 110, activeMs: 180, recoveryMs: 230,
      damage: 10.5, knockback: { dir: [0, 0.6, 0.75], base: 11.5, scaling: 11.5, radial: true, hitstunMs: 300 },
      hitbox: { offset: [0, 0.05, 0.2], radius: 2.45 },
      applyStatus: { kind: 'poison', ms: 3400 },
      charge: undefined,
      hooks: {
        onActive(c: SkillContext) {
          c.spawnZone([c.caster.pos[0], c.caster.pos[1] - 0.1, 0], {
            radius: 2.95, durationMs: 3800, slowFactor: 0.5, color: '#16a34a', damagePerSec: 7.5,
          })
          c.fx({ kind: 'pillar', pos: [c.caster.pos[0] - 1.6, c.caster.pos[1] - 0.3, 0], color: '#22c55e', ttl: 400, radius: 1.5 })
          c.fx({ kind: 'pillar', pos: [c.caster.pos[0] + 1.6, c.caster.pos[1] - 0.3, 0], color: '#4ade80', ttl: 400, radius: 1.5 })
          c.shake(0.5)
        },
      },
    } as Partial<SkillDef>)
  }

  const s2 = getSkill('duncan.s2')
  if (s2) {
    Object.assign(s2, {
      name: '森羅萬象・巨斧迴旋斬',
      cooldownMs: 2200, startupMs: 115, activeMs: 360, recoveryMs: 260,
      damage: 8.0, knockback: { dir: [0, 0.55, 0.85], base: 13.5, scaling: 13.5, radial: true, hitstunMs: 340 },
      hitbox: { offset: [0, 0.2, 0.1], radius: 2.95, manual: true },
      applyStatus: { kind: 'poison', ms: 3400 },
      projectile: undefined, charge: undefined,
      hooks: {
        onStart(c: SkillContext) { c.scratch.k = 0; c.scratch.t = 0 },
        onTick(c: SkillContext) {
          if (c.phase !== 'active') return
          c.scratch.t = (c.scratch.t ?? 0) - c.dt * 1000
          if (c.scratch.t <= 0 && (c.scratch.k ?? 0) < 2) {
            c.scratch.t = 160
            const k = (c.scratch.k = (c.scratch.k ?? 0) + 1)
            c.resetHits()
            c.strike({ offset: [0, 0.2, 0.1], radius: 2.95 })
            c.fx({ kind: 'slash', pos: at(c, 0.2, 0.2), yaw: yawOf(c) + (k === 2 ? Math.PI : 0), plane: 'horizontal', tilt: 0.15, color: k === 2 ? '#bbf7d0' : '#22c55e', ttl: 300, radius: 3.1 })
            c.fx({ kind: 'ring', pos: [...c.caster.pos], color: '#4ade80', ttl: 320, radius: 3.0 })
            c.shake(0.5)
          }
        },
      },
    } as Partial<SkillDef>)
  }

  const ult = getSkill('duncan.ult')
  if (ult) {
    Object.assign(ult, {
      name: '「界限突破・木（大地王者天崩裂）」！',
      energyCost: 0, requiresUlt: true, ultStyle: 'barrage', bypassShield: true,
      cooldownMs: 0, startupMs: 250, activeMs: 780, recoveryMs: 280,
      damage: 7.2, knockback: { dir: [0, 0.62, 0.9], base: 18.5, scaling: 19.0, radial: true, hitstunMs: 450 },
      hitbox: { offset: [0, 0.3, 4.5], radius: 3.0, length: 12, manual: true },
      applyStatus: { kind: 'poison', ms: 4000 },
      noAim: true,
      hooks: {
        onStart(c: SkillContext) {
          c.scratch.k = 0; c.scratch.t = 0; c.scratch.done = false
          c.fx({ kind: 'ring', pos: [...c.caster.pos], color: '#22c55e', ttl: 420, radius: 2.5 })
        },
        onTick(c: SkillContext) {
          if (c.phase === 'recovery') return
          c.setInvulnerable(140)
          if (c.phase !== 'active') return
          c.setLocalVelocity(0, 0, 0)
          c.scratch.t = (c.scratch.t ?? 0) - c.dt * 1000
          if (c.scratch.t <= 0 && (c.scratch.k ?? 0) < 5) {
            c.scratch.t = 105
            const k = (c.scratch.k = (c.scratch.k ?? 0) + 1)
            const dist = 2.0 + (k - 1) * 2.4
            c.resetHits()
            c.strike({ offset: [0, 0.25, dist], radius: 2.45 })
            c.fx({ kind: 'pillar', pos: at(c, -0.3, dist), color: '#22c55e', ttl: 480, radius: 2.15 })
            c.fx({ kind: 'ring', pos: at(c, 0.1, dist), color: '#bbf7d0', ttl: 340, radius: 2.5 })
            c.shake(0.55)
          }
          if ((c.scratch.k ?? 0) >= 5 && !c.scratch.done && c.phaseMs >= 600) {
            c.scratch.done = true
            c.resetHits()
            c.strike({ offset: [0, 0.3, 0.5], radius: 4.5 })
            c.fx({ kind: 'ring', pos: [...c.caster.pos], color: '#4ade80', ttl: 500, radius: 5.5 })
            c.fx({ kind: 'burst', pos: at(c, 0.3, 2.0), color: '#bbf7d0', ttl: 500, count: 28, speed: 10, size: 0.2 })
            c.shake(1.05)
          }
        },
      },
    } as Partial<SkillDef>)
  }
}

// ── 神魔之塔・聖言學者奈寶尼（光屬性主角） ──
{
  const s1 = getSkill('nathaniel.s1')
  if (s1) {
    Object.assign(s1, {
      name: '光符石聖輝箭',
      cooldownMs: 1150, startupMs: 85, activeMs: 180, recoveryMs: 200,
      damage: 5.6, knockback: { dir: [0, 0.24, 1], base: 8.5, scaling: 8.8, hitstunMs: 220 },
      applyStatus: { kind: 'shock', ms: 600 },
      projectile: undefined, charge: undefined,
      hooks: {
        onStart(c: SkillContext) { c.scratch.k = 0; c.scratch.t = 0 },
        onTick(c: SkillContext) {
          if (c.phase !== 'active') return
          c.scratch.t = (c.scratch.t ?? 0) - c.dt * 1000
          if (c.scratch.t <= 0 && (c.scratch.k ?? 0) < 2) {
            c.scratch.t = 85
            const k = (c.scratch.k = (c.scratch.k ?? 0) + 1)
            c.spawnProjectile({
              pos: at(c, 0.26 + (k === 2 ? 0.14 : 0), 0.9),
              vel: [c.forward[0] * 31, 0, 0],
              radius: 0.42, ttlMs: 700, pierce: true, color: '#fde047', maxRange: 19,
            })
            c.fx({ kind: 'ring', pos: at(c, 0.26, 0.9), color: '#fef08a', ttl: 220, radius: 1.3, plane: 'vertical' })
          }
        },
      },
    } as Partial<SkillDef>)
  }

  const side = getSkill('nathaniel.side')
  if (side) {
    Object.assign(side, {
      name: '聖光瞬步閃',
      cooldownMs: 1350, startupMs: 65, activeMs: 240, recoveryMs: 210,
      damage: 10.2, knockback: { dir: [0, 0.35, 1], base: 10.5, scaling: 10.5, hitstunMs: 260 },
      hitbox: { offset: [0, 0.2, 1.4], radius: 1.75 },
      applyStatus: { kind: 'shock', ms: 650 },
      charge: undefined,
      hooks: {
        onTick(c: SkillContext) {
          if (c.phase !== 'active') return
          c.setLocalVelocity(0, 0.5, 27)
        },
        onActive(c: SkillContext) {
          c.fx({ kind: 'afterimage', pos: [...c.caster.pos], yaw: yawOf(c), color: '#fde047', ttl: 280 })
          c.fx({ kind: 'slash', pos: at(c, 0.25, 1.2), yaw: yawOf(c), plane: 'horizontal', tilt: 0.2, color: '#fef08a', ttl: 260, radius: 2.3 })
        },
      },
    } as Partial<SkillDef>)
  }

  const up = getSkill('nathaniel.up')
  if (up) {
    Object.assign(up, {
      name: '天界光翼飛升',
      cooldownMs: 1200, startupMs: 70, activeMs: 260, recoveryMs: 200,
      damage: 9.0, knockback: { dir: [0, 0.8, 0.5], base: 10.8, scaling: 10.5, hitstunMs: 260 },
      hitbox: { offset: [0, 0.6, 0.45], radius: 1.7 },
      noAim: true,
      hooks: {
        onActive(c: SkillContext) {
          c.setLocalVelocity(0, 21.5, 3.5)
          c.fx({ kind: 'ring', pos: [...c.caster.pos], color: '#facc15', ttl: 340, radius: 2.2 })
          c.fx({ kind: 'burst', pos: [...c.caster.pos], color: '#fef08a', ttl: 300, count: 14, speed: 6, size: 0.14 })
        },
      },
    } as Partial<SkillDef>)
  }

  const down = getSkill('nathaniel.down')
  if (down) {
    Object.assign(down, {
      name: '聖言審判光柱',
      cooldownMs: 1650, startupMs: 105, activeMs: 180, recoveryMs: 220,
      damage: 12.2, knockback: { dir: [0, 0.65, 0.75], base: 12.5, scaling: 12.5, hitstunMs: 320 },
      hitbox: { offset: [0, 0.4, 2.8], radius: 2.2 },
      applyStatus: { kind: 'shock', ms: 1000 },
      charge: undefined,
      hooks: {
        onActive(c: SkillContext) {
          c.fx({ kind: 'pillar', pos: at(c, -0.25, 2.8), color: '#fde047', ttl: 420, radius: 2.0 })
          c.fx({ kind: 'ring', pos: at(c, 0.1, 2.8), color: '#fef08a', ttl: 320, radius: 2.3 })
          c.shake(0.42)
        },
      },
    } as Partial<SkillDef>)
  }

  const s2 = getSkill('nathaniel.s2')
  if (s2) {
    Object.assign(s2, {
      name: '輝耀聖印・極光折射',
      cooldownMs: 2200, startupMs: 140, activeMs: 220, recoveryMs: 250,
      damage: 14.5, knockback: { dir: [0, 0.36, 1], base: 13.5, scaling: 13.5, hitstunMs: 340 },
      hitbox: { offset: [0, 0.3, 1.3], radius: 1.55, length: 13 },
      applyStatus: { kind: 'shock', ms: 1000 },
      projectile: undefined, charge: undefined,
      hooks: {
        onStart(c: SkillContext) {
          c.fx({ kind: 'ring', pos: at(c, 0.3, 0.6), color: '#fde047', ttl: 240, radius: 1.5, plane: 'vertical' })
        },
        onActive(c: SkillContext) {
          c.fx({ kind: 'beam', pos: at(c, 0.3, 0.8), yaw: yawOf(c), length: 15, radius: 0.62, color: '#fef08a', ttl: 400 })
          c.spawnProjectile({
            pos: at(c, 0.3, 1.1), vel: [c.forward[0] * 35, 0, 0],
            radius: 0.62, ttlMs: 650, pierce: true, color: '#facc15', maxRange: 19, dmgMult: 0.75, kbMult: 0.8,
          })
          c.shake(0.55)
        },
      },
    } as Partial<SkillDef>)
  }

  const ult = getSkill('nathaniel.ult')
  if (ult) {
    Object.assign(ult, {
      name: '「界限突破・光（聖言天譴光瀑）」！',
      energyCost: 0, requiresUlt: true, ultStyle: 'barrage', bypassShield: true,
      cooldownMs: 0, startupMs: 250, activeMs: 780, recoveryMs: 280,
      damage: 8.0, knockback: { dir: [0, 0.5, 1], base: 18.5, scaling: 18.5, hitstunMs: 440 },
      hitbox: { offset: [0, 0.3, 5.2], radius: 2.9, length: 14, manual: true },
      applyStatus: { kind: 'shock', ms: 1600 },
      noAim: true,
      hooks: {
        onStart(c: SkillContext) {
          c.scratch.k = 0; c.scratch.t = 0; c.scratch.done = false
          c.setGravityScale(0.12)
          c.fx({ kind: 'ring', pos: [...c.caster.pos], color: '#facc15', ttl: 460, radius: 2.5, plane: 'vertical' })
        },
        onTick(c: SkillContext) {
          if (c.phase === 'recovery') return
          c.setInvulnerable(140)
          if (c.phase !== 'active') return
          c.setLocalVelocity(0, 0, 0)
          c.scratch.t = (c.scratch.t ?? 0) - c.dt * 1000
          if (c.scratch.t <= 0 && (c.scratch.k ?? 0) < 4) {
            c.scratch.t = 120
            const k = (c.scratch.k = (c.scratch.k ?? 0) + 1)
            const dist = 2.4 + (k - 1) * 3.0
            c.resetHits()
            c.strike({ offset: [0, 0.3, dist], radius: 2.4 })
            c.fx({ kind: 'pillar', pos: at(c, -0.3, dist), color: '#fde047', ttl: 450, radius: 2.2 })
            c.shake(0.45)
          }
          if ((c.scratch.k ?? 0) >= 4 && !c.scratch.done && c.phaseMs >= 580) {
            c.scratch.done = true
            c.resetHits()
            c.strike({ offset: [0, 0.35, 2.0], radius: 2.9, length: 18 })
            c.fx({ kind: 'beam', pos: at(c, 0.35, 0.8), yaw: yawOf(c), length: 20, radius: 0.9, color: '#fde047', ttl: 520 })
            c.fx({ kind: 'burst', pos: at(c, 0.35, 4.0), color: '#fef08a', ttl: 500, count: 26, speed: 10, size: 0.2 })
            c.shake(1.0)
          }
        },
        onEnd(c: SkillContext) { c.setGravityScale(1) },
      },
    } as Partial<SkillDef>)
  }
}

// ── 神魔之塔・死靈魔導安多（暗屬性主角） ──
{
  const s1 = getSkill('endor.s1')
  if (s1) {
    Object.assign(s1, {
      name: '暗符石幽冥彈',
      cooldownMs: 1200, startupMs: 90, activeMs: 190, recoveryMs: 210,
      damage: 5.8, knockback: { dir: [0, 0.28, 1], base: 8.8, scaling: 9.0, hitstunMs: 230 },
      applyStatus: { kind: 'poison', ms: 2800 },
      projectile: undefined, charge: undefined,
      hooks: {
        onStart(c: SkillContext) { c.scratch.k = 0; c.scratch.t = 0 },
        onTick(c: SkillContext) {
          if (c.phase !== 'active') return
          c.scratch.t = (c.scratch.t ?? 0) - c.dt * 1000
          if (c.scratch.t <= 0 && (c.scratch.k ?? 0) < 2) {
            c.scratch.t = 90
            const k = (c.scratch.k = (c.scratch.k ?? 0) + 1)
            c.spawnProjectile({
              pos: at(c, 0.25, 0.85),
              vel: [c.forward[0] * 23, k === 2 ? 2.2 : -0.6, 0],
              radius: 0.45, ttlMs: 820, pierce: false, explodeRadius: 1.7, color: '#a855f7', maxRange: 16,
            })
            c.fx({ kind: 'ring', pos: at(c, 0.25, 0.85), color: '#c084fc', ttl: 220, radius: 1.3, plane: 'vertical' })
          }
        },
      },
    } as Partial<SkillDef>)
  }

  const side = getSkill('endor.side')
  if (side) {
    Object.assign(side, {
      name: '暗影瞬殺閃',
      cooldownMs: 1350, startupMs: 65, activeMs: 260, recoveryMs: 210,
      damage: 5.5, knockback: { dir: [0, 0.35, 1], base: 10.5, scaling: 10.5, hitstunMs: 260 },
      hitbox: { offset: [0, 0.2, 1.4], radius: 1.8, manual: true },
      charge: undefined,
      hooks: {
        onStart(c: SkillContext) { c.scratch.k = 0; c.scratch.t = 0 },
        onTick(c: SkillContext) {
          if (c.phase !== 'active') return
          c.setLocalVelocity(0, 0, 28)
          c.scratch.t = (c.scratch.t ?? 0) - c.dt * 1000
          if (c.scratch.t <= 0 && (c.scratch.k ?? 0) < 2) {
            c.scratch.t = 105
            const k = (c.scratch.k = (c.scratch.k ?? 0) + 1)
            c.resetHits()
            c.strike({ offset: [0, 0.2, 1.4], radius: 1.85 })
            c.fx({
              kind: 'slash', pos: at(c, 0.2, 1.2), yaw: yawOf(c),
              plane: 'horizontal', tilt: k === 1 ? 0.48 : -0.48, flip: k === 2,
              color: k === 2 ? '#e879f9' : '#a855f7', ttl: 260, radius: 2.35,
            })
            c.fx({ kind: 'afterimage', pos: [...c.caster.pos], yaw: yawOf(c), color: '#a855f7', ttl: 280 })
          }
        },
      },
    } as Partial<SkillDef>)
  }

  const up = getSkill('endor.up')
  if (up) {
    Object.assign(up, {
      name: '冥影躍空裂隙',
      cooldownMs: 1200, startupMs: 70, activeMs: 260, recoveryMs: 200,
      damage: 9.2, knockback: { dir: [0, 0.78, 0.55], base: 10.8, scaling: 10.8, hitstunMs: 260 },
      hitbox: { offset: [0, 0.55, 0.6], radius: 1.75 },
      noAim: true,
      hooks: {
        onActive(c: SkillContext) {
          c.setLocalVelocity(0, 21, 5)
          c.fx({ kind: 'ring', pos: [...c.caster.pos], color: '#a855f7', ttl: 320, radius: 2.1 })
          c.fx({ kind: 'afterimage', pos: [...c.caster.pos], yaw: yawOf(c), color: '#c084fc', ttl: 280 })
        },
      },
    } as Partial<SkillDef>)
  }

  const down = getSkill('endor.down')
  if (down) {
    Object.assign(down, {
      name: '死靈吸魂領域',
      cooldownMs: 2150, startupMs: 100, activeMs: 180, recoveryMs: 220,
      damage: 7.5, knockback: { dir: [0, 0.45, 0.4], base: 8.5, scaling: 8.5, radial: true, hitstunMs: 250 },
      hitbox: { offset: [0, 0.1, 0.3], radius: 2.4 },
      applyStatus: { kind: 'poison', ms: 3000 },
      charge: undefined,
      hooks: {
        onActive(c: SkillContext) {
          c.spawnZone([c.caster.pos[0], c.caster.pos[1] - 0.1, 0], {
            radius: 3.1, durationMs: 3600, slowFactor: 0.55, color: '#7e22ce', damagePerSec: 8, pull: 16,
          })
          c.fx({ kind: 'ring', pos: [...c.caster.pos], color: '#c084fc', ttl: 380, radius: 3.1 })
        },
      },
    } as Partial<SkillDef>)
  }

  const s2 = getSkill('endor.s2')
  if (s2) {
    Object.assign(s2, {
      name: '深淵符文・暗黑連斬',
      cooldownMs: 2150, startupMs: 105, activeMs: 390, recoveryMs: 250,
      damage: 5.5, knockback: { dir: [0, 0.55, 0.88], base: 12.2, scaling: 12.5, hitstunMs: 320 },
      hitbox: { offset: [0, 0.3, 1.0], radius: 2.55, manual: true },
      applyStatus: { kind: 'poison', ms: 3200 },
      projectile: undefined, charge: undefined,
      hooks: {
        onStart(c: SkillContext) {
          c.scratch.k = 0; c.scratch.t = 0
          c.setGravityScale(0.25)
        },
        onTick(c: SkillContext) {
          if (c.phase !== 'active') return
          c.setLocalVelocity(0, 1.5, 6)
          c.scratch.t = (c.scratch.t ?? 0) - c.dt * 1000
          if (c.scratch.t <= 0 && (c.scratch.k ?? 0) < 3) {
            c.scratch.t = 120
            const k = (c.scratch.k = (c.scratch.k ?? 0) + 1)
            c.resetHits()
            c.strike({ offset: [0, 0.3, 1.0], radius: 2.55 })
            c.fx({
              kind: 'slash', pos: at(c, 0.3, 0.9), yaw: yawOf(c),
              plane: k === 2 ? 'vertical' : 'horizontal', tilt: k === 1 ? 0.5 : -0.5, flip: k === 2,
              color: k === 3 ? '#e879f9' : '#a855f7', ttl: 300, radius: 2.8,
            })
            if (k === 3) {
              c.fx({ kind: 'pillar', pos: at(c, -0.3, 1.5), color: '#7e22ce', ttl: 400, radius: 1.9 })
              c.shake(0.55)
            }
          }
        },
        onEnd(c: SkillContext) { c.setGravityScale(1) },
      },
    } as Partial<SkillDef>)
  }

  const ult = getSkill('endor.ult')
  if (ult) {
    Object.assign(ult, {
      name: '「界限突破・暗（幽冥符石萬象滅）」！',
      energyCost: 0, requiresUlt: true, ultStyle: 'barrage', bypassShield: true,
      cooldownMs: 0, startupMs: 240, activeMs: 820, recoveryMs: 280,
      damage: 4.8, knockback: { dir: [0, 0.55, 0.85], base: 18.5, scaling: 19.0, radial: true, hitstunMs: 460 },
      hitbox: { offset: [0, 0.3, 3.0], radius: 3.4, manual: true },
      applyStatus: { kind: 'poison', ms: 4000 },
      noAim: true,
      hooks: {
        onStart(c: SkillContext) {
          c.scratch.k = 0; c.scratch.t = 0; c.scratch.done = false
          c.setGravityScale(0.12)
          c.fx({ kind: 'ring', pos: at(c, 0.3, 2.8), color: '#a855f7', ttl: 480, radius: 3.2 })
        },
        onTick(c: SkillContext) {
          if (c.phase === 'recovery') return
          c.setInvulnerable(140)
          if (c.phase !== 'active') return
          c.setLocalVelocity(0, 0, 0)
          const cx = at(c, 0.35, 3.0)
          for (const e of c.enemies()) {
            const dx = cx[0] - e.pos[0], dy = cx[1] - e.pos[1]
            const d = Math.hypot(dx, dy)
            if (d > 0.4 && d < 9) {
              c.holdTarget(e, [e.pos[0] + (dx / d) * c.dt * 12, e.pos[1] + (dy / d) * c.dt * 12, 0], 220)
            }
          }
          c.scratch.t = (c.scratch.t ?? 0) - c.dt * 1000
          if (c.scratch.t <= 0 && (c.scratch.k ?? 0) < 4) {
            c.scratch.t = 135
            c.scratch.k = (c.scratch.k ?? 0) + 1
            c.resetHits()
            c.strike({ offset: [0, 0.35, 3.0], radius: 3.2 })
            c.fx({ kind: 'ring', pos: cx, color: '#c084fc', ttl: 300, radius: 3.1 - (c.scratch.k ?? 1) * 0.4 })
          }
          if (!c.scratch.done && c.phaseMs >= 620) {
            c.scratch.done = true
            c.resetHits()
            c.strike({ offset: [0, 0.35, 3.0], radius: 4.0 })
            for (const [vx, vy] of [[18, 8], [-18, 8], [18, -8], [-18, -8]]) {
              c.spawnProjectile({
                pos: cx, vel: [vx, vy, 0], radius: 0.56, ttlMs: 800, pierce: true, color: '#a855f7', maxRange: 18,
              })
            }
            c.fx({ kind: 'pillar', pos: [cx[0], cx[1] - 0.5, 0], color: '#7e22ce', ttl: 540, radius: 3.1 })
            c.fx({ kind: 'burst', pos: cx, color: '#e879f9', ttl: 520, count: 30, speed: 11, size: 0.22 })
            c.shake(1.05)
          }
        },
        onEnd(c: SkillContext) { c.setGravityScale(1) },
      },
    } as Partial<SkillDef>)
  }
}
