import { getSkill } from './registry'
import type { SkillContext, SkillDef, Vec3 } from '../types'

const at = (c: SkillContext, y: number, fwd: number): Vec3 => {
  const w = c.toWorld([0, y, fwd])
  return [c.caster.pos[0] + w[0], c.caster.pos[1] + w[1], 0]
}
const yawOf = (c: SkillContext) => Math.atan2(c.forward[0], c.forward[2])

// ── Infinity Blade：不死神王 雷德里亞（Raidriar）──
{
  const s1 = getSkill('raidriar.s1')
  if (s1) {
    Object.assign(s1, {
      name: '無盡光刃波',
      element: 'light',
      cooldownMs: 1150, startupMs: 95, activeMs: 160, recoveryMs: 200,
      damage: 10.6, knockback: { dir: [0, 0.34, 1], base: 10.8, scaling: 11.2, hitstunMs: 270 },
      projectile: { speed: 28, radius: 0.48, lifetimeMs: 850, pierce: true, offset: [0, 0.25, 1.0], color: '#fef08a' },
      charge: undefined,
      hooks: {
        onActive(c: SkillContext) {
          c.fx({ kind: 'slash', pos: at(c, 0.25, 0.9), yaw: yawOf(c), tilt: 0.3, color: '#fef08a', ttl: 240, radius: 1.8 })
        },
      },
    } as Partial<SkillDef>)
  }

  const side = getSkill('raidriar.side')
  if (side) {
    Object.assign(side, {
      name: '神王瞬閃突刺',
      element: 'thunder',
      cooldownMs: 1350, startupMs: 75, activeMs: 260, recoveryMs: 220,
      damage: 12.2, knockback: { dir: [0, 0.38, 1], base: 12.2, scaling: 12.4, hitstunMs: 300 },
      hitbox: { offset: [0, 0.22, 1.45], radius: 1.95 },
      applyStatus: { kind: 'shock', ms: 650 },
      charge: undefined,
      hooks: {
        onTick(c: SkillContext) {
          if (c.phase !== 'active') return
          c.setLocalVelocity(0, 0.8, 28)
        },
        onActive(c: SkillContext) {
          c.fx({ kind: 'afterimage', pos: [...c.caster.pos], yaw: yawOf(c), color: '#facc15', ttl: 280 })
          c.fx({ kind: 'ring', pos: at(c, 0.22, 1.2), color: '#7dd3fc', ttl: 260, radius: 2.0, plane: 'vertical' })
        },
      },
    } as Partial<SkillDef>)
  }

  const up = getSkill('raidriar.up')
  if (up) {
    Object.assign(up, {
      name: '太陽風暴昇天斬',
      element: 'fire',
      cooldownMs: 1250, startupMs: 75, activeMs: 280, recoveryMs: 210,
      damage: 10.2, knockback: { dir: [0, 0.8, 0.5], base: 11.2, scaling: 11.0, hitstunMs: 270 },
      hitbox: { offset: [0, 0.55, 0.5], radius: 1.85 },
      applyStatus: { kind: 'burn', ms: 2200 },
      noAim: true,
      hooks: {
        onActive(c: SkillContext) {
          c.setLocalVelocity(0, 21.5, 5.5)
          c.fx({ kind: 'pillar', pos: [c.caster.pos[0], c.caster.pos[1] - 0.2, 0], color: '#fb923c', ttl: 360, radius: 1.7 })
          c.fx({ kind: 'slash', pos: at(c, 0.4, 0.5), yaw: yawOf(c), tilt: 1.1, color: '#fde047', ttl: 260, radius: 1.9 })
        },
      },
    } as Partial<SkillDef>)
  }

  const down = getSkill('raidriar.down')
  if (down) {
    Object.assign(down, {
      name: '太陽風暴格擋反擊',
      element: 'earth',
      cooldownMs: 1850, startupMs: 70, activeMs: 220, recoveryMs: 220,
      damage: 11.5, knockback: { dir: [0, 0.55, 0.85], base: 13.0, scaling: 13.0, radial: true, hitstunMs: 320 },
      hitbox: { offset: [0, 0.1, 0], radius: 2.55 },
      isCommandGrab: true, bypassShield: true, canClank: false, commandGrab: { frames: 20, holdX: 1.05, holdY: 0.25 },
      charge: undefined,
      hooks: {
        onStart(c: SkillContext) { c.setInvulnerable(240) },
        onActive(c: SkillContext) {
          c.fx({ kind: 'ring', pos: [...c.caster.pos], color: '#d97706', ttl: 340, radius: 2.6 })
          c.fx({ kind: 'burst', pos: [...c.caster.pos], color: '#fef08a', ttl: 300, count: 14, speed: 6.5, size: 0.15 })
          c.shake(0.45)
        },
      },
    } as Partial<SkillDef>)
  }

  const s2 = getSkill('raidriar.s2')
  if (s2) {
    Object.assign(s2, {
      name: '不死族雷鳴斬擊',
      element: 'thunder',
      cooldownMs: 2150, startupMs: 130, activeMs: 210, recoveryMs: 240,
      damage: 14.5, knockback: { dir: [0, 0.42, 1], base: 14.5, scaling: 14.8, hitstunMs: 350 },
      hitbox: { offset: [0, 0.28, 1.3], radius: 2.3 },
      applyStatus: { kind: 'shock', ms: 850 },
      projectile: undefined, charge: undefined,
      hooks: {
        onStart(c: SkillContext) {
          c.fx({ kind: 'ring', pos: at(c, 0.35, 0.6), color: '#facc15', ttl: 240, radius: 1.6, plane: 'vertical' })
        },
        onActive(c: SkillContext) {
          c.spawnProjectile({
            pos: at(c, 0.25, 1.0), vel: [c.forward[0] * 32, 0, 0],
            radius: 0.56, ttlMs: 750, pierce: true, color: '#facc15', maxRange: 20, dmgMult: 0.85,
          })
          c.fx({ kind: 'slash', pos: at(c, 0.28, 1.2), yaw: yawOf(c), tilt: -0.25, color: '#38bdf8', ttl: 320, radius: 2.6 })
          c.shake(0.6)
        },
      },
    } as Partial<SkillDef>)
  }

  const ult = getSkill('raidriar.ult')
  if (ult) {
    Object.assign(ult, {
      name: '「無盡之劍・神王永恆裁決」！',
      element: 'light',
      energyCost: 0, requiresUlt: true, ultStyle: 'barrage', bypassShield: true,
      cooldownMs: 0, startupMs: 240, activeMs: 820, recoveryMs: 280,
      damage: 8.8, knockback: { dir: [0, 0.56, 1], base: 19.5, scaling: 20.0, hitstunMs: 480 },
      hitbox: { offset: [0, 0.35, 2.2], radius: 3.1, length: 12, manual: true },
      noAim: true,
      hooks: {
        onStart(c: SkillContext) {
          c.scratch.k = 0; c.scratch.t = 0; c.scratch.done = false
          c.setGravityScale(0.15)
          c.fx({ kind: 'ring', pos: [...c.caster.pos], color: '#fef08a', ttl: 460, radius: 2.8, plane: 'vertical' })
        },
        onTick(c: SkillContext) {
          if (c.phase === 'recovery') return
          c.setInvulnerable(140)
          if (c.phase !== 'active') return
          c.setLocalVelocity(0, 0, 0)
          c.scratch.t = (c.scratch.t ?? 0) - c.dt * 1000
          if (c.scratch.t <= 0 && (c.scratch.k ?? 0) < 4) {
            c.scratch.t = 105
            const k = (c.scratch.k = (c.scratch.k ?? 0) + 1)
            c.resetHits()
            c.strike({ offset: [0, 0.35, 1.8], radius: 2.4, length: 11 })
            c.fx({ kind: 'slash', pos: at(c, 0.3, 1.5), yaw: yawOf(c), tilt: k % 2 ? 0.8 : -0.8, color: k % 2 ? '#fef08a' : '#38bdf8', ttl: 260, radius: 2.8 })
            c.shake(0.4)
          }
          if ((c.scratch.k ?? 0) >= 4 && !c.scratch.done && c.phaseMs >= 540) {
            c.scratch.done = true
            c.resetHits()
            c.strike({ offset: [0, 0.4, 2.5], radius: 3.3, length: 15 })
            c.fx({ kind: 'beam', pos: at(c, 0.35, 0.9), yaw: yawOf(c), length: 16, radius: 0.95, color: '#fef08a', ttl: 460 })
            c.fx({ kind: 'pillar', pos: at(c, -0.4, 3.5), color: '#38bdf8', ttl: 520, radius: 3.0 })
            c.shake(1.0)
          }
        },
        onEnd(c: SkillContext) { c.setGravityScale(1) },
      },
    } as Partial<SkillDef>)
  }
}

// ── Infinity Blade：賽瑞斯（Siris — 冰火魔戒＋無盡之劍）──
{
  const s1 = getSkill('siris.s1')
  if (s1) {
    Object.assign(s1, {
      name: '寒冰魔戒・霜刃射擊',
      element: 'water',
      cooldownMs: 1150, startupMs: 90, activeMs: 160, recoveryMs: 200,
      damage: 9.8, knockback: { dir: [0, 0.32, 1], base: 9.8, scaling: 10.2, hitstunMs: 260 },
      projectile: { speed: 27, radius: 0.44, lifetimeMs: 900, pierce: false, offset: [0, 0.25, 0.95], color: '#38bdf8' },
      applyStatus: { kind: 'freeze', ms: 900 },
      charge: undefined,
      hooks: {
        onActive(c: SkillContext) {
          c.fx({ kind: 'ring', pos: at(c, 0.25, 0.95), color: '#38bdf8', ttl: 240, radius: 1.4, plane: 'vertical' })
        },
      },
    } as Partial<SkillDef>)
  }

  const side = getSkill('siris.side')
  if (side) {
    Object.assign(side, {
      name: '烈焰魔戒・焚鋒突進',
      element: 'fire',
      cooldownMs: 1250, startupMs: 70, activeMs: 250, recoveryMs: 200,
      damage: 11.4, knockback: { dir: [0, 0.38, 1], base: 11.6, scaling: 11.8, hitstunMs: 290 },
      hitbox: { offset: [0, 0.22, 1.4], radius: 1.85 },
      applyStatus: { kind: 'burn', ms: 2800 },
      charge: undefined,
      hooks: {
        onTick(c: SkillContext) {
          if (c.phase !== 'active') return
          c.setLocalVelocity(0, 1.0, 27)
        },
        onActive(c: SkillContext) {
          c.fx({ kind: 'afterimage', pos: [...c.caster.pos], yaw: yawOf(c), color: '#fb923c', ttl: 260 })
          c.fx({ kind: 'burst', pos: at(c, 0.22, 1.1), color: '#f97316', ttl: 260, count: 12, speed: 6, size: 0.14 })
        },
      },
    } as Partial<SkillDef>)
  }

  const up = getSkill('siris.up')
  if (up) {
    Object.assign(up, {
      name: '無盡躍空斬',
      element: 'wind',
      cooldownMs: 1200, startupMs: 70, activeMs: 270, recoveryMs: 200,
      damage: 9.8, knockback: { dir: [0, 0.82, 0.5], base: 10.8, scaling: 10.6, hitstunMs: 260 },
      hitbox: { offset: [0, 0.55, 0.45], radius: 1.75 },
      noAim: true,
      hooks: {
        onActive(c: SkillContext) {
          c.setLocalVelocity(0, 22, 6)
          c.fx({ kind: 'ring', pos: [...c.caster.pos], color: '#2dd4bf', ttl: 320, radius: 2.0 })
          c.fx({ kind: 'slash', pos: at(c, 0.45, 0.45), yaw: yawOf(c), tilt: 1.0, color: '#60a5fa', ttl: 240, radius: 1.8 })
        },
      },
    } as Partial<SkillDef>)
  }

  const down = getSkill('siris.down')
  if (down) {
    Object.assign(down, {
      name: '完美招架・奧薩爾反擊',
      element: 'dark',
      cooldownMs: 1750, startupMs: 65, activeMs: 200, recoveryMs: 210,
      damage: 11.2, knockback: { dir: [0, 0.52, 0.88], base: 12.6, scaling: 12.5, radial: true, hitstunMs: 310 },
      hitbox: { offset: [0, 0.15, 0.2], radius: 2.4 },
      charge: undefined,
      hooks: {
        onStart(c: SkillContext) { c.setInvulnerable(240) },
        onActive(c: SkillContext) {
          c.fx({ kind: 'ring', pos: [...c.caster.pos], color: '#a855f7', ttl: 340, radius: 2.4 })
          c.fx({ kind: 'slash', pos: at(c, 0.25, 0.8), yaw: yawOf(c), tilt: 0.2, color: '#c084fc', ttl: 260, radius: 2.2 })
          c.shake(0.45)
        },
      },
    } as Partial<SkillDef>)
  }

  const s2 = getSkill('siris.s2')
  if (s2) {
    Object.assign(s2, {
      name: '無盡巨劍・輪迴重劈',
      element: 'light',
      cooldownMs: 2050, startupMs: 120, activeMs: 200, recoveryMs: 230,
      damage: 13.8, knockback: { dir: [0, 0.4, 1], base: 13.8, scaling: 14.0, hitstunMs: 330 },
      hitbox: { offset: [0, 0.28, 1.3], radius: 2.15 },
      projectile: undefined, charge: undefined,
      hooks: {
        onStart(c: SkillContext) {
          c.fx({ kind: 'ring', pos: at(c, 0.3, 0.6), color: '#60a5fa', ttl: 220, radius: 1.5, plane: 'vertical' })
        },
        onActive(c: SkillContext) {
          c.spawnProjectile({
            pos: at(c, 0.25, 1.0), vel: [c.forward[0] * 30, 0, 0],
            radius: 0.5, ttlMs: 750, pierce: true, color: '#fde047', maxRange: 19, dmgMult: 0.8,
          })
          c.fx({ kind: 'slash', pos: at(c, 0.28, 1.2), yaw: yawOf(c), tilt: -0.35, color: '#fde047', ttl: 300, radius: 2.4 })
          c.shake(0.55)
        },
      },
    } as Partial<SkillDef>)
  }

  const ult = getSkill('siris.ult')
  if (ult) {
    Object.assign(ult, {
      name: '「無盡輪迴・斬神終結連擊」！',
      element: 'light',
      energyCost: 0, requiresUlt: true, ultStyle: 'charge', bypassShield: true,
      cooldownMs: 0, startupMs: 220, activeMs: 820, recoveryMs: 260,
      damage: 7.4, knockback: { dir: [0, 0.58, 1], base: 18.8, scaling: 19.2, hitstunMs: 460 },
      hitbox: { offset: [0, 0.3, 1.6], radius: 2.8, manual: true },
      noAim: true,
      hooks: {
        onStart(c: SkillContext) {
          c.scratch.k = 0; c.scratch.t = 0; c.scratch.done = false
          c.setGravityScale(0.15)
          c.fx({ kind: 'ring', pos: [...c.caster.pos], color: '#60a5fa', ttl: 420, radius: 2.4, plane: 'vertical' })
        },
        onTick(c: SkillContext) {
          if (c.phase === 'recovery') return
          c.setInvulnerable(140)
          if (c.phase !== 'active') return
          c.scratch.t = (c.scratch.t ?? 0) - c.dt * 1000
          if (c.scratch.t <= 0 && (c.scratch.k ?? 0) < 5) {
            c.scratch.t = 95
            const k = (c.scratch.k = (c.scratch.k ?? 0) + 1)
            c.setLocalVelocity(0, 0.3, 24)
            c.resetHits()
            c.strike({ offset: [0, 0.28, 1.5], radius: 2.4 })
            const cols = ['#38bdf8', '#fb923c', '#2dd4bf', '#a855f7', '#fde047']
            c.fx({ kind: 'slash', pos: at(c, 0.3, 1.4), yaw: yawOf(c), tilt: k % 2 ? 0.85 : -0.85, color: cols[k - 1] ?? '#fde047', ttl: 240, radius: 2.4 })
            c.shake(0.35)
          } else if ((c.scratch.k ?? 0) >= 5 && !c.scratch.done && c.phaseMs >= 560) {
            c.scratch.done = true
            c.setLocalVelocity(0, 0, 0)
            c.resetHits()
            c.strike({ offset: [0, 0.35, 1.8], radius: 3.4 })
            c.fx({ kind: 'pillar', pos: at(c, -0.4, 2.0), color: '#60a5fa', ttl: 480, radius: 3.1 })
            c.fx({ kind: 'burst', pos: at(c, 0.3, 1.8), color: '#fde047', ttl: 440, count: 28, speed: 9.5, size: 0.2 })
            c.shake(1.0)
          }
        },
        onEnd(c: SkillContext) { c.setGravityScale(1) },
      },
    } as Partial<SkillDef>)
  }
}
