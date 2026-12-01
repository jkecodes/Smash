import { getSkill } from './registry'
import type { SkillContext, SkillDef, Vec3 } from '../types'

const at = (c: SkillContext, y: number, fwd: number): Vec3 => {
  const w = c.toWorld([0, y, fwd])
  return [c.caster.pos[0] + w[0], c.caster.pos[1] + w[1], 0]
}
const yawOf = (c: SkillContext) => Math.atan2(c.forward[0], c.forward[2])

// ── Starblast Tier 7：Odyssey（重型巨砲脈衝旗艦） ──
{
  const s1 = getSkill('sbOdyssey.s1')
  if (s1) {
    Object.assign(s1, {
      name: '巨型主砲脈衝',
      cooldownMs: 1550, startupMs: 140, activeMs: 180, recoveryMs: 260,
      damage: 15.5, knockback: { dir: [0, 0.35, 1], base: 14.5, scaling: 15.0, hitstunMs: 360 },
      applyStatus: { kind: 'shock', ms: 900 },
      projectile: { speed: 17, radius: 0.72, lifetimeMs: 1050, pierce: false, explodeRadius: 2.3, offset: [0, 0.22, 1.0], color: '#38bdf8' },
      charge: undefined,
      hooks: {
        onActive(c: SkillContext) {
          // 奧德賽招牌巨砲後座力（RCS-off recoil）
          c.setLocalVelocity(0, null, -7.5)
          c.fx({ kind: 'ring', pos: at(c, 0.22, 1.0), color: '#7dd3fc', ttl: 280, radius: 1.85, plane: 'vertical' })
          c.shake(0.35)
        },
      },
    } as Partial<SkillDef>)
  }

  const side = getSkill('sbOdyssey.side')
  if (side) {
    Object.assign(side, {
      name: '重艦推進撞擊',
      cooldownMs: 1500, startupMs: 100, activeMs: 280, recoveryMs: 240,
      damage: 11.5, knockback: { dir: [0, 0.42, 1], base: 12.5, scaling: 12.5, hitstunMs: 300 },
      hitbox: { offset: [0, 0.2, 1.4], radius: 2.0 },
      charge: undefined,
      hooks: {
        onActive(c: SkillContext) {
          for (const dy of [-0.18, 0.22]) {
            c.spawnProjectile({
              pos: at(c, dy, 0.9), vel: [c.forward[0] * 26, 0, 0],
              radius: 0.32, ttlMs: 600, pierce: false, color: '#7dd3fc', maxRange: 14, dmgMult: 0.45,
            })
          }
          c.fx({ kind: 'afterimage', pos: [...c.caster.pos], yaw: yawOf(c), color: '#38bdf8', ttl: 280 })
        },
        onTick(c: SkillContext) {
          if (c.phase !== 'active') return
          c.setLocalVelocity(0, 0.8, 19.5)
        },
      },
    } as Partial<SkillDef>)
  }

  const up = getSkill('sbOdyssey.up')
  if (up) {
    Object.assign(up, {
      name: '重型反重力推進',
      cooldownMs: 1300, startupMs: 85, activeMs: 280, recoveryMs: 220,
      damage: 9.5, knockback: { dir: [0, -0.3, 0.8], base: 10.5, scaling: 10.5, hitstunMs: 260 },
      hitbox: { offset: [0, 0.4, 0.4], radius: 1.85 },
      noAim: true,
      hooks: {
        onActive(c: SkillContext) {
          c.setLocalVelocity(0, 19.5, 3)
          for (const vx of [-5.5, 5.5]) {
            c.spawnProjectile({
              pos: [c.caster.pos[0], c.caster.pos[1] - 0.1, 0], vel: [vx, -18, 0],
              radius: 0.34, ttlMs: 600, pierce: false, color: '#38bdf8', maxRange: 14, dmgMult: 0.55,
            })
          }
          c.fx({ kind: 'ring', pos: [...c.caster.pos], color: '#38bdf8', ttl: 340, radius: 2.2 })
        },
      },
    } as Partial<SkillDef>)
  }

  const down = getSkill('sbOdyssey.down')
  if (down) {
    Object.assign(down, {
      name: '四向側翼防禦砲',
      cooldownMs: 1400, startupMs: 80, activeMs: 180, recoveryMs: 210,
      damage: 7.5, knockback: { dir: [0, 0.35, 1], base: 9.5, scaling: 9.5, radial: true, hitstunMs: 250 },
      hitbox: { offset: [0, 0.2, 0], radius: 2.2 },
      noAim: true, charge: undefined,
      hooks: {
        onActive(c: SkillContext) {
          for (const dir of [-1, 1]) {
            for (const dy of [-0.15, 0.25]) {
              c.spawnProjectile({
                pos: [c.caster.pos[0] + dir * 0.85, c.caster.pos[1] + dy, 0], vel: [dir * 27, 0, 0],
                radius: 0.34, ttlMs: 650, pierce: false, color: '#7dd3fc', maxRange: 15,
              })
            }
          }
          c.fx({ kind: 'ring', pos: [...c.caster.pos], color: '#38bdf8', ttl: 300, radius: 2.3 })
        },
      },
    } as Partial<SkillDef>)
  }

  const s2 = getSkill('sbOdyssey.s2')
  if (s2) {
    Object.assign(s2, {
      name: '過載巨砲・雙重脈衝',
      cooldownMs: 2300, startupMs: 150, activeMs: 200, recoveryMs: 260,
      damage: 16.5, knockback: { dir: [0, 0.42, 1], base: 15.5, scaling: 15.5, hitstunMs: 360 },
      hitbox: { offset: [0, 0.25, 1.3], radius: 1.95 },
      applyStatus: { kind: 'shock', ms: 1000 },
      projectile: undefined, charge: undefined,
      hooks: {
        onStart(c: SkillContext) {
          c.fx({ kind: 'ring', pos: at(c, 0.25, 0.8), color: '#7dd3fc', ttl: 260, radius: 1.7, plane: 'vertical' })
        },
        onActive(c: SkillContext) {
          c.setLocalVelocity(0, null, -5)
          c.spawnProjectile({
            pos: at(c, 0.25, 1.05), vel: [c.forward[0] * 24, 0, 0],
            radius: 0.85, ttlMs: 950, pierce: true, color: '#38bdf8', maxRange: 21,
          })
          c.fx({ kind: 'ring', pos: at(c, 0.25, 1.05), color: '#bae6fd', ttl: 360, radius: 2.6, plane: 'vertical' })
          c.shake(0.6)
        },
      },
    } as Partial<SkillDef>)
  }

  const ult = getSkill('sbOdyssey.ult')
  if (ult) {
    Object.assign(ult, {
      name: '「Tier 7 奧德賽・毀滅級星艦主砲」！',
      energyCost: 0, requiresUlt: true, ultStyle: 'barrage', bypassShield: true,
      cooldownMs: 0, startupMs: 260, activeMs: 800, recoveryMs: 280,
      damage: 8.5, knockback: { dir: [0, 0.5, 1], base: 19.0, scaling: 19.5, hitstunMs: 460 },
      hitbox: { offset: [0, 0.3, 5.5], radius: 3.1, length: 16, manual: true },
      applyStatus: { kind: 'shock', ms: 1600 },
      noAim: true,
      hooks: {
        onStart(c: SkillContext) {
          c.scratch.k = 0; c.scratch.t = 0; c.scratch.done = false
          c.setGravityScale(0.1)
          c.fx({ kind: 'ring', pos: [...c.caster.pos], color: '#38bdf8', ttl: 480, radius: 2.8, plane: 'vertical' })
        },
        onTick(c: SkillContext) {
          if (c.phase === 'recovery') return
          c.setInvulnerable(140)
          if (c.phase !== 'active') return
          c.setLocalVelocity(0, 0, 0)
          c.scratch.t = (c.scratch.t ?? 0) - c.dt * 1000
          if (c.scratch.t <= 0 && (c.scratch.k ?? 0) < 3) {
            c.scratch.t = 135
            const k = (c.scratch.k = (c.scratch.k ?? 0) + 1)
            c.spawnProjectile({
              pos: at(c, 0.25 + (k - 2) * 0.35, 1.1), vel: [c.forward[0] * 28, 0, 0],
              radius: 0.78, ttlMs: 900, pierce: true, color: '#38bdf8', maxRange: 22,
            })
            c.fx({ kind: 'ring', pos: at(c, 0.25, 1.1), color: '#bae6fd', ttl: 260, radius: 2.2, plane: 'vertical' })
            c.shake(0.4)
          }
          if ((c.scratch.k ?? 0) >= 3 && !c.scratch.done && c.phaseMs >= 580) {
            c.scratch.done = true
            c.resetHits()
            c.strike({ offset: [0, 0.3, 2.2], radius: 3.1, length: 19 })
            c.fx({ kind: 'beam', pos: at(c, 0.3, 1.0), yaw: yawOf(c), length: 22, radius: 1.0, color: '#38bdf8', ttl: 540 })
            c.fx({ kind: 'burst', pos: at(c, 0.3, 3.5), color: '#bae6fd', ttl: 520, count: 28, speed: 10, size: 0.22 })
            c.shake(1.1)
          }
        },
        onEnd(c: SkillContext) { c.setGravityScale(1) },
      },
    } as Partial<SkillDef>)
  }
}

// ── Starblast Tier 7：Shadow X-3（極速狙擊刺客戰機） ──
{
  const s1 = getSkill('sbX3.s1')
  if (s1) {
    Object.assign(s1, {
      name: '高速狙擊脈衝',
      cooldownMs: 1100, startupMs: 75, activeMs: 150, recoveryMs: 190,
      damage: 10.2, knockback: { dir: [0, 0.26, 1], base: 10.5, scaling: 10.8, hitstunMs: 250 },
      applyStatus: { kind: 'shock', ms: 650 },
      projectile: { speed: 36, radius: 0.44, lifetimeMs: 750, pierce: true, offset: [0, 0.22, 0.95], color: '#c084fc' },
      charge: undefined,
      hooks: {
        onActive(c: SkillContext) {
          c.fx({ kind: 'ring', pos: at(c, 0.22, 0.95), color: '#e879f9', ttl: 220, radius: 1.35, plane: 'vertical' })
        },
      },
    } as Partial<SkillDef>)
  }

  const side = getSkill('sbX3.side')
  if (side) {
    Object.assign(side, {
      name: '暗影極速掠擊',
      cooldownMs: 1300, startupMs: 55, activeMs: 240, recoveryMs: 200,
      damage: 10.5, knockback: { dir: [0, 0.36, 1], base: 11.2, scaling: 11.2, hitstunMs: 270 },
      hitbox: { offset: [0, 0.2, 1.4], radius: 1.8 },
      charge: undefined,
      hooks: {
        onTick(c: SkillContext) {
          if (c.phase !== 'active') return
          c.setLocalVelocity(0, 0.5, 30)
        },
        onActive(c: SkillContext) {
          c.fx({ kind: 'afterimage', pos: [...c.caster.pos], yaw: yawOf(c), color: '#a855f7', ttl: 280 })
          c.fx({ kind: 'slash', pos: at(c, 0.22, 1.25), yaw: yawOf(c), plane: 'horizontal', tilt: 0.22, color: '#e879f9', ttl: 240, radius: 2.3 })
        },
      },
    } as Partial<SkillDef>)
  }

  const up = getSkill('sbX3.up')
  if (up) {
    Object.assign(up, {
      name: '暗影躍遷推進',
      cooldownMs: 1150, startupMs: 60, activeMs: 260, recoveryMs: 190,
      damage: 9.0, knockback: { dir: [0, 0.8, 0.5], base: 10.8, scaling: 10.8, hitstunMs: 260 },
      hitbox: { offset: [0, 0.6, 0.5], radius: 1.75 },
      noAim: true,
      hooks: {
        onActive(c: SkillContext) {
          c.setLocalVelocity(0, 22, 6)
          c.fx({ kind: 'ring', pos: [...c.caster.pos], color: '#c084fc', ttl: 300, radius: 2.0 })
          c.fx({ kind: 'afterimage', pos: [...c.caster.pos], yaw: yawOf(c), color: '#a855f7', ttl: 260 })
        },
      },
    } as Partial<SkillDef>)
  }

  const down = getSkill('sbX3.down')
  if (down) {
    Object.assign(down, {
      name: '四連副砲散射',
      cooldownMs: 1350, startupMs: 75, activeMs: 200, recoveryMs: 200,
      damage: 4.5, knockback: { dir: [0, 0.28, 1], base: 8.5, scaling: 8.5, hitstunMs: 210 },
      projectile: undefined, charge: undefined,
      hooks: {
        onActive(c: SkillContext) {
          for (const vy of [-5.5, -1.8, 1.8, 5.5]) {
            c.spawnProjectile({
              pos: at(c, 0.2, 0.85), vel: [c.forward[0] * 28, vy, 0],
              radius: 0.3, ttlMs: 650, pierce: false, color: '#e879f9', maxRange: 16,
            })
          }
          c.fx({ kind: 'burst', pos: at(c, 0.2, 0.9), color: '#c084fc', ttl: 240, count: 10, speed: 6, size: 0.12 })
        },
      },
    } as Partial<SkillDef>)
  }

  const s2 = getSkill('sbX3.s2')
  if (s2) {
    Object.assign(s2, {
      name: '暗影狙殺・貫穿雷射',
      cooldownMs: 2150, startupMs: 130, activeMs: 200, recoveryMs: 250,
      damage: 15.2, knockback: { dir: [0, 0.35, 1], base: 14.5, scaling: 14.5, hitstunMs: 350 },
      hitbox: { offset: [0, 0.25, 1.3], radius: 1.5, length: 14.5 },
      applyStatus: { kind: 'shock', ms: 1000 },
      projectile: undefined, charge: undefined,
      hooks: {
        onStart(c: SkillContext) {
          c.fx({ kind: 'ring', pos: at(c, 0.25, 0.7), color: '#e879f9', ttl: 220, radius: 1.45, plane: 'vertical' })
        },
        onActive(c: SkillContext) {
          c.fx({ kind: 'beam', pos: at(c, 0.25, 0.9), yaw: yawOf(c), length: 16, radius: 0.52, color: '#c084fc', ttl: 380 })
          c.spawnProjectile({
            pos: at(c, 0.25, 1.1), vel: [c.forward[0] * 40, 0, 0],
            radius: 0.54, ttlMs: 620, pierce: true, color: '#e879f9', maxRange: 21, dmgMult: 0.75, kbMult: 0.85,
          })
          c.shake(0.55)
        },
      },
    } as Partial<SkillDef>)
  }

  const ult = getSkill('sbX3.ult')
  if (ult) {
    Object.assign(ult, {
      name: '「Tier 7 暗影 X-3・超光速狙殺彈幕」！',
      energyCost: 0, requiresUlt: true, ultStyle: 'charge', bypassShield: true,
      cooldownMs: 0, startupMs: 220, activeMs: 780, recoveryMs: 260,
      damage: 5.5, knockback: { dir: [0, 0.48, 1], base: 18.5, scaling: 18.5, hitstunMs: 440 },
      hitbox: { offset: [0, 0.25, 2.0], radius: 2.6, length: 14, manual: true },
      applyStatus: { kind: 'shock', ms: 1500 },
      noAim: true,
      hooks: {
        onStart(c: SkillContext) {
          c.scratch.k = 0; c.scratch.t = 0; c.scratch.done = false
          c.setGravityScale(0.12)
        },
        onTick(c: SkillContext) {
          if (c.phase === 'recovery') return
          c.setInvulnerable(140)
          if (c.phase !== 'active') return
          c.setLocalVelocity(0, 0, 14)
          c.scratch.t = (c.scratch.t ?? 0) - c.dt * 1000
          if (c.scratch.t <= 0 && (c.scratch.k ?? 0) < 5) {
            c.scratch.t = 95
            const k = (c.scratch.k = (c.scratch.k ?? 0) + 1)
            c.spawnProjectile({
              pos: at(c, 0.22 + (k % 2 ? 0.2 : -0.2), 1.0), vel: [c.forward[0] * 38, 0, 0],
              radius: 0.52, ttlMs: 750, pierce: true, color: k % 2 ? '#c084fc' : '#e879f9', maxRange: 22,
            })
            c.fx({ kind: 'afterimage', pos: [...c.caster.pos], yaw: yawOf(c), color: '#a855f7', ttl: 260 })
          }
          if ((c.scratch.k ?? 0) >= 5 && !c.scratch.done && c.phaseMs >= 580) {
            c.scratch.done = true
            c.setLocalVelocity(0, 0, 0)
            c.resetHits()
            c.strike({ offset: [0, 0.25, 2.0], radius: 2.8, length: 18 })
            c.fx({ kind: 'beam', pos: at(c, 0.25, 0.9), yaw: yawOf(c), length: 20, radius: 0.85, color: '#e879f9', ttl: 480 })
            c.fx({ kind: 'burst', pos: at(c, 0.25, 3.0), color: '#c084fc', ttl: 460, count: 24, speed: 9.5, size: 0.18 })
            c.shake(0.95)
          }
        },
        onEnd(c: SkillContext) { c.setGravityScale(1) },
      },
    } as Partial<SkillDef>)
  }
}

// ── Starblast Tier 7：Bastion（六管機砲堡壘 Bullet Hose） ──
{
  const s1 = getSkill('sbBastion.s1')
  if (s1) {
    Object.assign(s1, {
      name: '六管機砲連射（Bullet Hose）',
      cooldownMs: 1350, startupMs: 90, activeMs: 360, recoveryMs: 220,
      damage: 2.8, knockback: { dir: [0, 0.2, 1], base: 6.5, scaling: 6.8, hitstunMs: 190 },
      projectile: undefined, charge: undefined,
      hooks: {
        onStart(c: SkillContext) { c.scratch.k = 0; c.scratch.t = 0 },
        onTick(c: SkillContext) {
          if (c.phase !== 'active') return
          c.scratch.t = (c.scratch.t ?? 0) - c.dt * 1000
          if (c.scratch.t <= 0 && (c.scratch.k ?? 0) < 6) {
            c.scratch.t = 54
            const k = (c.scratch.k = (c.scratch.k ?? 0) + 1)
            const vy = (k - 3.5) * 0.55
            c.spawnProjectile({
              pos: at(c, 0.22 + (k % 2 ? 0.12 : -0.08), 0.9), vel: [c.forward[0] * 28, vy, 0],
              radius: 0.28, ttlMs: 650, pierce: false, color: '#4ade80', maxRange: 17,
            })
            c.fx({ kind: 'burst', pos: at(c, 0.22, 0.95), color: '#86efac', ttl: 150, count: 4, speed: 4.5, size: 0.1 })
          }
        },
      },
    } as Partial<SkillDef>)
  }

  const side = getSkill('sbBastion.side')
  if (side) {
    Object.assign(side, {
      name: '重火網掃射推進',
      cooldownMs: 1450, startupMs: 85, activeMs: 280, recoveryMs: 220,
      damage: 4.2, knockback: { dir: [0, 0.34, 1], base: 8.5, scaling: 8.8, hitstunMs: 230 },
      hitbox: { offset: [0, 0.2, 1.3], radius: 1.75 },
      charge: undefined,
      hooks: {
        onStart(c: SkillContext) { c.scratch.k = 0; c.scratch.t = 0 },
        onTick(c: SkillContext) {
          if (c.phase !== 'active') return
          c.setLocalVelocity(0, 0.5, 20)
          c.scratch.t = (c.scratch.t ?? 0) - c.dt * 1000
          if (c.scratch.t <= 0 && (c.scratch.k ?? 0) < 4) {
            c.scratch.t = 65
            c.scratch.k = (c.scratch.k ?? 0) + 1
            c.spawnProjectile({
              pos: at(c, 0.2, 0.9), vel: [c.forward[0] * 28, 0, 0],
              radius: 0.28, ttlMs: 600, pierce: false, color: '#4ade80', maxRange: 15, dmgMult: 0.65,
            })
          }
        },
      },
    } as Partial<SkillDef>)
  }

  const up = getSkill('sbBastion.up')
  if (up) {
    Object.assign(up, {
      name: '推進器滿載升空',
      cooldownMs: 1250, startupMs: 75, activeMs: 270, recoveryMs: 210,
      damage: 8.5, knockback: { dir: [0, 0.72, 0.5], base: 10.2, scaling: 10.2, hitstunMs: 250 },
      hitbox: { offset: [0, 0.5, 0.45], radius: 1.75 },
      noAim: true,
      hooks: {
        onActive(c: SkillContext) {
          c.setLocalVelocity(0, 20, 4.5)
          for (const vx of [-7, 0, 7]) {
            c.spawnProjectile({
              pos: [c.caster.pos[0], c.caster.pos[1] - 0.1, 0], vel: [vx, -18, 0],
              radius: 0.28, ttlMs: 600, pierce: false, color: '#4ade80', maxRange: 14, dmgMult: 0.55,
            })
          }
          c.fx({ kind: 'ring', pos: [...c.caster.pos], color: '#22c55e', ttl: 300, radius: 2.0 })
        },
      },
    } as Partial<SkillDef>)
  }

  const down = getSkill('sbBastion.down')
  if (down) {
    Object.assign(down, {
      name: '滿載寶石護盾波',
      cooldownMs: 1650, startupMs: 90, activeMs: 170, recoveryMs: 220,
      damage: 11.0, knockback: { dir: [0, 0.55, 0.85], base: 13.0, scaling: 13.0, radial: true, hitstunMs: 310 },
      hitbox: { offset: [0, 0.15, 0], radius: 2.75 },
      noAim: true, charge: undefined,
      hooks: {
        onActive(c: SkillContext) {
          for (const dir of [-1, 1]) {
            c.spawnProjectile({
              pos: [c.caster.pos[0] + dir * 0.8, c.caster.pos[1] + 0.15, 0], vel: [dir * 26, 0, 0],
              radius: 0.34, ttlMs: 650, pierce: false, color: '#86efac', maxRange: 14, dmgMult: 0.6,
            })
          }
          c.fx({ kind: 'ring', pos: [...c.caster.pos], color: '#4ade80', ttl: 360, radius: 2.9 })
          c.fx({ kind: 'burst', pos: [...c.caster.pos], color: '#22c55e', ttl: 320, count: 16, speed: 7, size: 0.14 })
          c.shake(0.45)
        },
      },
    } as Partial<SkillDef>)
  }

  const s2 = getSkill('sbBastion.s2')
  if (s2) {
    Object.assign(s2, {
      name: '六連收斂火網・全彈壓制',
      cooldownMs: 2250, startupMs: 105, activeMs: 520, recoveryMs: 250,
      damage: 2.4, knockback: { dir: [0, 0.25, 1], base: 7.5, scaling: 7.8, hitstunMs: 210 },
      projectile: undefined, charge: undefined,
      hooks: {
        onStart(c: SkillContext) {
          c.scratch.k = 0; c.scratch.t = 0
          c.fx({ kind: 'ring', pos: at(c, 0.22, 0.7), color: '#4ade80', ttl: 240, radius: 1.5, plane: 'vertical' })
        },
        onTick(c: SkillContext) {
          if (c.phase !== 'active') return
          c.scratch.t = (c.scratch.t ?? 0) - c.dt * 1000
          if (c.scratch.t <= 0 && (c.scratch.k ?? 0) < 10) {
            c.scratch.t = 48
            const k = (c.scratch.k = (c.scratch.k ?? 0) + 1)
            const spread = ((k % 3) - 1) * 1.1
            c.spawnProjectile({
              pos: at(c, 0.22 + (k % 2 ? 0.14 : -0.1), 0.95), vel: [c.forward[0] * 31, spread, 0],
              radius: 0.32, ttlMs: 700, pierce: false, color: k % 2 ? '#4ade80' : '#86efac', maxRange: 19,
            })
            if (k === 10) c.shake(0.45)
          }
        },
      },
    } as Partial<SkillDef>)
  }

  const ult = getSkill('sbBastion.ult')
  if (ult) {
    Object.assign(ult, {
      name: '「Tier 7 堡壘・無盡六管毀滅火網」！',
      energyCost: 0, requiresUlt: true, ultStyle: 'barrage', bypassShield: true,
      cooldownMs: 0, startupMs: 240, activeMs: 840, recoveryMs: 280,
      damage: 2.8, knockback: { dir: [0, 0.45, 1], base: 17.0, scaling: 17.5, hitstunMs: 420 },
      hitbox: { offset: [0, 0.25, 4.5], radius: 2.8, length: 15, manual: true },
      noAim: true,
      hooks: {
        onStart(c: SkillContext) {
          c.scratch.k = 0; c.scratch.t = 0; c.scratch.done = false
          c.setGravityScale(0.12)
          c.fx({ kind: 'ring', pos: [...c.caster.pos], color: '#22c55e', ttl: 480, radius: 2.6, plane: 'vertical' })
        },
        onTick(c: SkillContext) {
          if (c.phase === 'recovery') return
          c.setInvulnerable(140)
          if (c.phase !== 'active') return
          c.setLocalVelocity(0, 0, 0)
          c.scratch.t = (c.scratch.t ?? 0) - c.dt * 1000
          if (c.scratch.t <= 0 && (c.scratch.k ?? 0) < 16) {
            c.scratch.t = 38
            const k = (c.scratch.k = (c.scratch.k ?? 0) + 1)
            const vy = ((k % 5) - 2) * 1.15
            c.spawnProjectile({
              pos: at(c, 0.22 + (k % 2 ? 0.18 : -0.14), 1.0), vel: [c.forward[0] * 35, vy, 0],
              radius: 0.36, ttlMs: 780, pierce: false, color: k % 2 ? '#4ade80' : '#86efac', maxRange: 22,
            })
            c.shake(0.18)
          }
          if ((c.scratch.k ?? 0) >= 16 && !c.scratch.done && c.phaseMs >= 650) {
            c.scratch.done = true
            c.resetHits()
            c.strike({ offset: [0, 0.25, 2.0], radius: 2.9, length: 16 })
            c.spawnProjectile({
              pos: at(c, 0.25, 1.0), vel: [c.forward[0] * 34, 0, 0],
              radius: 0.8, ttlMs: 850, pierce: false, explodeRadius: 3.2, color: '#22c55e', maxRange: 23, dmgMult: 2.5, kbMult: 1.35,
            })
            c.fx({ kind: 'burst', pos: at(c, 0.25, 2.5), color: '#86efac', ttl: 480, count: 26, speed: 10, size: 0.2 })
            c.shake(0.95)
          }
        },
        onEnd(c: SkillContext) { c.setGravityScale(1) },
      },
    } as Partial<SkillDef>)
  }
}

// ── Starblast Tier 7：Aries（最高護盾超級裝甲重艦） ──
{
  const s1 = getSkill('sbAries.s1')
  if (s1) {
    Object.assign(s1, {
      name: '牡羊座重型脈衝砲',
      cooldownMs: 1350, startupMs: 110, activeMs: 180, recoveryMs: 230,
      damage: 11.8, knockback: { dir: [0, 0.35, 1], base: 11.8, scaling: 12.0, hitstunMs: 280 },
      applyStatus: { kind: 'burn', ms: 2600 },
      projectile: { speed: 21, radius: 0.56, lifetimeMs: 900, pierce: false, explodeRadius: 1.95, offset: [0, 0.22, 0.95], color: '#fb923c' },
      charge: undefined,
      hooks: {
        onActive(c: SkillContext) {
          c.fx({ kind: 'ring', pos: at(c, 0.22, 0.95), color: '#f97316', ttl: 260, radius: 1.65, plane: 'vertical' })
        },
      },
    } as Partial<SkillDef>)
  }

  const side = getSkill('sbAries.side')
  if (side) {
    Object.assign(side, {
      name: '牡羊重裝衝角撞擊',
      cooldownMs: 1500, startupMs: 105, activeMs: 290, recoveryMs: 240,
      damage: 14.0, knockback: { dir: [0, 0.44, 1], base: 14.5, scaling: 14.5, hitstunMs: 340 },
      hitbox: { offset: [0, 0.2, 1.4], radius: 2.1 },
      applyStatus: { kind: 'burn', ms: 2400 },
      charge: undefined,
      hooks: {
        onStart(c: SkillContext) { c.setInvulnerable(180) },
        onTick(c: SkillContext) {
          if (c.phase !== 'active') return
          c.setLocalVelocity(0, 0.8, 21)
        },
        onActive(c: SkillContext) {
          c.fx({ kind: 'ring', pos: at(c, 0.2, 1.3), color: '#fb923c', ttl: 320, radius: 2.4, plane: 'vertical' })
          c.fx({ kind: 'burst', pos: at(c, 0.2, 1.3), color: '#fde047', ttl: 280, count: 14, speed: 7, size: 0.15 })
          c.shake(0.5)
        },
      },
    } as Partial<SkillDef>)
  }

  const up = getSkill('sbAries.up')
  if (up) {
    Object.assign(up, {
      name: '超重核心噴射',
      cooldownMs: 1300, startupMs: 85, activeMs: 280, recoveryMs: 220,
      damage: 11.0, knockback: { dir: [0, 0.78, 0.55], base: 11.5, scaling: 11.5, hitstunMs: 280 },
      hitbox: { offset: [0, 0.5, 0.4], radius: 1.9 },
      applyStatus: { kind: 'burn', ms: 2400 },
      noAim: true,
      hooks: {
        onActive(c: SkillContext) {
          c.setLocalVelocity(0, 19.5, 3.5)
          c.fx({ kind: 'pillar', pos: [c.caster.pos[0], c.caster.pos[1] - 0.3, 0], color: '#f97316', ttl: 380, radius: 1.9 })
          c.fx({ kind: 'ring', pos: [...c.caster.pos], color: '#fb923c', ttl: 320, radius: 2.2 })
        },
      },
    } as Partial<SkillDef>)
  }

  const down = getSkill('sbAries.down')
  if (down) {
    Object.assign(down, {
      name: '滿載能量護盾力場',
      cooldownMs: 2200, startupMs: 100, activeMs: 190, recoveryMs: 230,
      damage: 10.5, knockback: { dir: [0, 0.58, 0.8], base: 12.0, scaling: 12.0, radial: true, hitstunMs: 300 },
      hitbox: { offset: [0, 0.1, 0], radius: 2.6 },
      charge: undefined,
      hooks: {
        onActive(c: SkillContext) {
          c.spawnZone([c.caster.pos[0], c.caster.pos[1] - 0.1, 0], {
            radius: 3.0, durationMs: 3800, slowFactor: 0.55, color: '#f97316', damagePerSec: 7.5,
          })
          // 同時啟動四斜角防禦砲（sidecannons ±45° & backsidecannons ±135°）齊射脈衝彈
          const diagDirs: Array<[number, number]> = [
            [17, 17],
            [-17, 17],
            [17, -17],
            [-17, -17],
          ]
          for (const [vx, vy] of diagDirs) {
            c.spawnProjectile({
              pos: at(c, 0.2, 0.1), vel: [vx, vy, 0],
              radius: 0.24, ttlMs: 420, pierce: false, color: '#fde047', maxRange: 10.5, dmgMult: 0.35, kbMult: 0.45,
            })
          }
          c.fx({ kind: 'ring', pos: [...c.caster.pos], color: '#fb923c', ttl: 400, radius: 3.0 })
          c.shake(0.5)
        },
      },
    } as Partial<SkillDef>)
  }

  const s2 = getSkill('sbAries.s2')
  if (s2) {
    Object.assign(s2, {
      name: '星艦重砲・爆裂齊射',
      cooldownMs: 2250, startupMs: 125, activeMs: 200, recoveryMs: 250,
      damage: 15.0, knockback: { dir: [0, 0.55, 0.9], base: 15.0, scaling: 15.0, radial: true, hitstunMs: 350 },
      hitbox: { offset: [0, 0.25, 0.4], radius: 2.95 },
      applyStatus: { kind: 'burn', ms: 3400 },
      projectile: undefined, charge: undefined,
      hooks: {
        onStart(c: SkillContext) {
          c.fx({ kind: 'ring', pos: [...c.caster.pos], color: '#fde047', ttl: 240, radius: 1.5, plane: 'vertical' })
        },
        onActive(c: SkillContext) {
          c.spawnProjectile({
            pos: at(c, 0.25, 0.95), vel: [c.forward[0] * 25, 0, 0],
            radius: 0.68, ttlMs: 850, pierce: false, explodeRadius: 2.6, color: '#f97316', maxRange: 19, dmgMult: 0.8,
          })
          c.fx({ kind: 'pillar', pos: [c.caster.pos[0], c.caster.pos[1] - 0.3, 0], color: '#fb923c', ttl: 460, radius: 2.6 })
          c.fx({ kind: 'ring', pos: [...c.caster.pos], color: '#fde047', ttl: 380, radius: 3.3 })
          c.shake(0.7)
        },
      },
    } as Partial<SkillDef>)
  }

  const ult = getSkill('sbAries.ult')
  if (ult) {
    Object.assign(ult, {
      name: '「Tier 7 牡羊座・超新星護盾殲滅砲」！',
      energyCost: 0, requiresUlt: true, ultStyle: 'barrage', bypassShield: true,
      cooldownMs: 0, startupMs: 250, activeMs: 780, recoveryMs: 280,
      damage: 8.5, knockback: { dir: [0, 0.58, 0.95], base: 19.0, scaling: 19.5, radial: true, hitstunMs: 460 },
      hitbox: { offset: [0, 0.25, 0.5], radius: 4.5, manual: true },
      applyStatus: { kind: 'burn', ms: 4000 },
      noAim: true,
      hooks: {
        onStart(c: SkillContext) {
          c.scratch.k = 0; c.scratch.t = 0; c.scratch.done = false
          c.fx({ kind: 'ring', pos: [...c.caster.pos], color: '#f97316', ttl: 460, radius: 3.2 })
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
            const vy = (k - 3) * 1.4
            c.spawnProjectile({
              pos: at(c, 0.25, 1.0), vel: [c.forward[0] * 24, vy, 0],
              radius: 0.62, ttlMs: 850, pierce: false, explodeRadius: 2.3, color: '#fb923c', maxRange: 21,
            })
            c.fx({ kind: 'ring', pos: at(c, 0.25, 1.0), color: '#fde047', ttl: 240, radius: 1.9, plane: 'vertical' })
          }
          if ((c.scratch.k ?? 0) >= 5 && !c.scratch.done && c.phaseMs >= 580) {
            c.scratch.done = true
            c.resetHits()
            c.strike({ offset: [0, 0.25, 0.4], radius: 4.6 })
            c.fx({ kind: 'pillar', pos: [c.caster.pos[0], c.caster.pos[1] - 0.3, 0], color: '#f97316', ttl: 540, radius: 3.6 })
            c.fx({ kind: 'ring', pos: [...c.caster.pos], color: '#fde047', ttl: 500, radius: 5.8 })
            c.fx({ kind: 'burst', pos: [...c.caster.pos], color: '#fb923c', ttl: 520, count: 30, speed: 11, size: 0.22 })
            c.shake(1.1)
          }
        },
      },
    } as Partial<SkillDef>)
  }
}
