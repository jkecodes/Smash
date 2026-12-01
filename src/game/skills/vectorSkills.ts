import { getSkill } from './registry'
import type { SkillContext, SkillDef, Vec3 } from '../types'

const at = (c: SkillContext, y: number, fwd: number): Vec3 => {
  const w = c.toWorld([0, y, fwd])
  return [c.caster.pos[0] + w[0], c.caster.pos[1] + w[1], 0]
}
const yawOf = (c: SkillContext) => Math.atan2(c.forward[0], c.forward[2])

// ── 神偷奶爸：Vector（維克特・方向與大小！）──
{
  const s1 = getSkill('vector.s1')
  if (s1) {
    Object.assign(s1, {
      name: '食人魚發射槍（Piranha Gun）',
      cooldownMs: 1150, startupMs: 90, activeMs: 160, recoveryMs: 210,
      damage: 9.8, knockback: { dir: [0, 0.3, 1], base: 9.8, scaling: 10.2, hitstunMs: 250 },
      projectile: { speed: 26, radius: 0.44, lifetimeMs: 950, pierce: false, offset: [0, 0.24, 0.95], color: '#ef4444' },
      homing: 2.2,
      charge: undefined,
      hooks: {
        onActive(c: SkillContext) {
          c.fx({ kind: 'ring', pos: at(c, 0.24, 0.95), color: '#f97316', ttl: 240, radius: 1.35, plane: 'vertical' })
        },
      },
    } as Partial<SkillDef>)
  }

  const side = getSkill('vector.side')
  if (side) {
    Object.assign(side, {
      name: '方向與大小・滑翔衝刺',
      cooldownMs: 1350, startupMs: 70, activeMs: 280, recoveryMs: 210,
      damage: 10.5, knockback: { dir: [0, 0.38, 1], base: 11.0, scaling: 11.0, hitstunMs: 270 },
      hitbox: { offset: [0, 0.2, 1.35], radius: 1.85 },
      charge: undefined,
      hooks: {
        onTick(c: SkillContext) {
          if (c.phase !== 'active') return
          c.setLocalVelocity(0, 1.2, 26)
        },
        onActive(c: SkillContext) {
          c.fx({ kind: 'afterimage', pos: [...c.caster.pos], yaw: yawOf(c), color: '#f97316', ttl: 280 })
          c.fx({ kind: 'ring', pos: at(c, 0.2, 1.1), color: '#fb923c', ttl: 260, radius: 2.1, plane: 'vertical' })
        },
      },
    } as Partial<SkillDef>)
  }

  const up = getSkill('vector.up')
  if (up) {
    Object.assign(up, {
      name: '橘色飛鼠裝噴射升空',
      cooldownMs: 1200, startupMs: 70, activeMs: 280, recoveryMs: 200,
      damage: 8.5, knockback: { dir: [0, 0.78, 0.55], base: 10.5, scaling: 10.5, hitstunMs: 260 },
      hitbox: { offset: [0, 0.5, 0.4], radius: 1.75 },
      noAim: true,
      hooks: {
        onActive(c: SkillContext) {
          c.setLocalVelocity(0, 21.5, 5.5)
          c.spawnProjectile({
            pos: [c.caster.pos[0], c.caster.pos[1] - 0.1, 0], vel: [c.forward[0] * 4, -18, 0],
            radius: 0.36, ttlMs: 650, pierce: false, color: '#a855f7', maxRange: 14, dmgMult: 0.65,
          })
          c.fx({ kind: 'ring', pos: [...c.caster.pos], color: '#f97316', ttl: 320, radius: 2.0 })
        },
      },
    } as Partial<SkillDef>)
  }

  const down = getSkill('vector.down')
  if (down) {
    Object.assign(down, {
      name: '烏賊發射器（Squid Launcher）',
      cooldownMs: 1650, startupMs: 95, activeMs: 180, recoveryMs: 220,
      damage: 10.8, knockback: { dir: [0, 0.5, 0.9], base: 11.5, scaling: 11.5, radial: true, hitstunMs: 290 },
      projectile: undefined, charge: undefined,
      hooks: {
        onActive(c: SkillContext) {
          c.spawnProjectile({
            pos: at(c, 0.25, 0.9), vel: [c.forward[0] * 21, 1.5, 0],
            radius: 0.48, ttlMs: 850, pierce: false, explodeRadius: 2.1, color: '#a855f7', maxRange: 17,
            landZone: { radius: 2.7, durationMs: 3400, slowFactor: 0.45, color: '#7e22ce', damagePerSec: 6.0 },
          })
          c.fx({ kind: 'burst', pos: at(c, 0.25, 0.9), color: '#c084fc', ttl: 260, count: 10, speed: 5, size: 0.13 })
        },
      },
    } as Partial<SkillDef>)
  }

  const s2 = getSkill('vector.s2')
  if (s2) {
    Object.assign(s2, {
      name: '縮小光線槍（Shrink Ray）',
      cooldownMs: 2200, startupMs: 125, activeMs: 210, recoveryMs: 240,
      damage: 13.8, knockback: { dir: [0, 0.36, 1], base: 13.5, scaling: 13.8, hitstunMs: 340 },
      hitbox: { offset: [0, 0.28, 1.2], radius: 1.45, length: 13 },
      heavyMs: 2400,
      applyStatus: { kind: 'shock', ms: 900 },
      projectile: undefined, charge: undefined,
      hooks: {
        onStart(c: SkillContext) {
          c.fx({ kind: 'ring', pos: at(c, 0.28, 0.7), color: '#38bdf8', ttl: 220, radius: 1.45, plane: 'vertical' })
        },
        onActive(c: SkillContext) {
          c.fx({ kind: 'beam', pos: at(c, 0.28, 0.9), yaw: yawOf(c), length: 15, radius: 0.56, color: '#38bdf8', ttl: 380 })
          c.spawnProjectile({
            pos: at(c, 0.28, 1.1), vel: [c.forward[0] * 36, 0, 0],
            radius: 0.54, ttlMs: 650, pierce: true, color: '#38bdf8', maxRange: 20, dmgMult: 0.7, kbMult: 0.8,
          })
          c.shake(0.5)
        },
      },
    } as Partial<SkillDef>)
  }

  const ult = getSkill('vector.ult')
  if (ult) {
    Object.assign(ult, {
      name: '「偷走月球・方向與大小終極砲（OH YEAH!）」！',
      energyCost: 0, requiresUlt: true, ultStyle: 'barrage', bypassShield: true,
      cooldownMs: 0, startupMs: 240, activeMs: 820, recoveryMs: 280,
      damage: 8.5, knockback: { dir: [0, 0.55, 1], base: 19.0, scaling: 19.5, radial: true, hitstunMs: 460 },
      hitbox: { offset: [0, 0.35, 3.8], radius: 3.5, length: 14, manual: true },
      applyStatus: { kind: 'shock', ms: 1600 },
      noAim: true,
      hooks: {
        onStart(c: SkillContext) {
          c.scratch.k = 0; c.scratch.t = 0; c.scratch.done = false; c.scratch.markT = 0
          const ne = c.nearestEnemy()
          c.scratch.tx = ne ? ne.pos[0] : c.caster.pos[0] + c.forward[0] * 5.0
          c.scratch.ty = ne ? ne.pos[1] : c.caster.pos[1] + 0.4
          c.setGravityScale(0.12)
          c.fx({ kind: 'ring', pos: [...c.caster.pos], color: '#f97316', ttl: 460, radius: 2.6, plane: 'vertical' })
        },
        onTick(c: SkillContext) {
          if (c.phase === 'recovery') return
          c.setInvulnerable(140)
          // 蓄力與光束期間可用方向鍵／搖桿瞄準月球落點，未推方向時自動鎖定最近對手
          if (!c.scratch.done) {
            const ax = c.aimX ?? 0
            const ay = c.aimY ?? 0
            if (Math.abs(ax) > 0.15 || Math.abs(ay) > 0.15) {
              c.scratch.tx = Math.max(c.caster.pos[0] - 18, Math.min(c.caster.pos[0] + 18, (c.scratch.tx ?? c.caster.pos[0]) + ax * 15 * c.dt))
              c.scratch.ty = Math.max(-2.5, Math.min(12, (c.scratch.ty ?? c.caster.pos[1]) + ay * 11 * c.dt))
            } else {
              const ne = c.nearestEnemy()
              if (ne) {
                const blend = Math.min(1, c.dt * 12)
                c.scratch.tx = (c.scratch.tx ?? ne.pos[0]) + (ne.pos[0] - (c.scratch.tx ?? ne.pos[0])) * blend
                c.scratch.ty = (c.scratch.ty ?? ne.pos[1]) + (ne.pos[1] - (c.scratch.ty ?? ne.pos[1])) * blend
              }
            }
            c.scratch.markT = (c.scratch.markT ?? 0) - c.dt * 1000
            if (c.scratch.markT <= 0) {
              c.scratch.markT = 95
              c.fx({ kind: 'ring', pos: [c.scratch.tx, c.scratch.ty, 0], color: '#ef4444', ttl: 150, radius: 1.55, plane: 'vertical' })
              c.fx({ kind: 'ring', pos: [c.scratch.tx, c.scratch.ty, 0], color: '#38bdf8', ttl: 150, radius: 0.75, plane: 'vertical' })
            }
          }
          if (c.phase !== 'active') return
          c.setLocalVelocity(0, 0, 0)
          c.scratch.t = (c.scratch.t ?? 0) - c.dt * 1000
          if (c.scratch.t <= 0 && (c.scratch.k ?? 0) < 3) {
            c.scratch.t = 120
            const k = (c.scratch.k = (c.scratch.k ?? 0) + 1)
            c.resetHits()
            c.strike({ offset: [0, 0.3, 1.5], radius: 2.0, length: 13 })
            c.fx({ kind: 'beam', pos: at(c, 0.25 + (k - 2) * 0.35, 0.9), yaw: yawOf(c), length: 15, radius: 0.5, color: '#38bdf8', ttl: 300 })
            c.shake(0.35)
          }
          if ((c.scratch.k ?? 0) >= 3 && !c.scratch.done && c.phaseMs >= 520) {
            c.scratch.done = true
            const tx = c.scratch.tx ?? (c.caster.pos[0] + c.forward[0] * 4.5)
            const ty = c.scratch.ty ?? c.caster.pos[1]
            const mx = tx
            const my = ty + 7.2
            const dx = tx - mx
            const dy = ty - my
            const len = Math.hypot(dx, dy) || 1
            c.spawnProjectile({
              pos: [mx, my, 0], vel: [(dx / len) * 24, (dy / len) * 24, 0],
              radius: 1.35, ttlMs: 1100, pierce: false, explodeRadius: 4.4, homing: 3.2, color: '#e2e8f0', maxRange: 26, dmgMult: 1.7, kbMult: 1.3,
            })
            c.fx({ kind: 'ring', pos: [mx, my, 0], color: '#38bdf8', ttl: 420, radius: 3.2 })
            c.fx({ kind: 'ring', pos: [tx, ty, 0], color: '#ef4444', ttl: 340, radius: 2.4, plane: 'vertical' })
            c.shake(1.0)
          }
        },
        onEnd(c: SkillContext) { c.setGravityScale(1) },
      },
    } as Partial<SkillDef>)
  }
}
