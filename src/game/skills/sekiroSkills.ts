import { getSkill } from './registry'
import type { SkillContext, SkillDef, Vec3 } from '../types'

const at = (c: SkillContext, y: number, fwd: number): Vec3 => {
  const w = c.toWorld([0, y, fwd])
  return [c.caster.pos[0] + w[0], c.caster.pos[1] + w[1], 0]
}
const yawOf = (c: SkillContext) => Math.atan2(c.forward[0], c.forward[2])

// ── 隻狼：暗影雙死・巴流 葦名弦一郎（Genichiro Ashina） ──
{
  // s1：大弓・巴雷速射（兩連貫穿黃金雷箭＋感電）
  const gS1 = getSkill('genichiro.s1')
  if (gS1) {
    Object.assign(gS1, {
      name: '大弓・巴雷速射',
      cooldownMs: 1200, startupMs: 95, activeMs: 180, recoveryMs: 220,
      damage: 7.2, knockback: { dir: [0, 0.25, 1], base: 8.5, scaling: 9.0, hitstunMs: 230 },
      applyStatus: { kind: 'shock', ms: 650 },
      projectile: undefined, charge: undefined,
      hooks: {
        onStart(c: SkillContext) { c.scratch.k = 0; c.scratch.t = 0 },
        onTick(c: SkillContext) {
          if (c.phase !== 'active') return
          c.scratch.t = (c.scratch.t ?? 0) - c.dt * 1000
          if (c.scratch.t <= 0 && (c.scratch.k ?? 0) < 2) {
            c.scratch.t = 100
            c.scratch.k = (c.scratch.k ?? 0) + 1
            const k = c.scratch.k
            c.spawnProjectile({
              pos: at(c, 0.3 + (k === 2 ? 0.14 : 0), 0.9),
              vel: [c.forward[0] * 30, k === 2 ? 1.4 : 0, 0],
              radius: 0.42, ttlMs: 750, pierce: true, color: '#fde047', maxRange: 19,
            })
            c.fx({ kind: 'ring', pos: at(c, 0.3, 0.8), color: '#facc15', ttl: 240, radius: 1.35, plane: 'vertical' })
          }
        },
      },
    } as Partial<SkillDef>)
  }

  // side：浮舟渡（4 段高速突進連斬）
  const gSide = getSkill('genichiro.side')
  if (gSide) {
    Object.assign(gSide, {
      name: '浮舟渡（連擊突進斬）',
      cooldownMs: 1450, startupMs: 70, activeMs: 360, recoveryMs: 220,
      damage: 3.4, knockback: { dir: [0, 0.32, 1], base: 8.5, scaling: 8.5, hitstunMs: 240 },
      hitbox: { offset: [0, 0.15, 1.3], radius: 1.65, manual: true },
      charge: undefined,
      hooks: {
        onStart(c: SkillContext) { c.scratch.k = 0; c.scratch.t = 0 },
        onTick(c: SkillContext) {
          if (c.phase !== 'active') return
          c.setLocalVelocity(0, null, 24)
          c.scratch.t = (c.scratch.t ?? 0) - c.dt * 1000
          if (c.scratch.t <= 0 && (c.scratch.k ?? 0) < 4) {
            c.scratch.t = 85
            const k = (c.scratch.k = (c.scratch.k ?? 0) + 1)
            c.resetHits()
            c.strike({ offset: [0, 0.15, 1.35], radius: 1.75 })
            c.fx({
              kind: 'slash', pos: at(c, 0.2, 1.15), yaw: yawOf(c),
              plane: 'horizontal', tilt: k % 2 ? 0.42 : -0.42, flip: k % 2 === 0,
              color: k === 4 ? '#facc15' : '#ef4444', ttl: 230, radius: 2.15,
            })
            if (k % 2 === 1) c.fx({ kind: 'afterimage', pos: [...c.caster.pos], yaw: yawOf(c), color: '#facc15', ttl: 260 })
          }
        },
      },
    } as Partial<SkillDef>)
  }

  // up：巴流・躍空雷矢（高躍回場＋向下二連貫穿雷箭）
  const gUp = getSkill('genichiro.up')
  if (gUp) {
    Object.assign(gUp, {
      name: '巴流・躍空雷矢',
      cooldownMs: 1200, startupMs: 80, activeMs: 280, recoveryMs: 210,
      damage: 7.5, knockback: { dir: [0, -0.35, 0.9], base: 9.5, scaling: 9.5, hitstunMs: 250 },
      hitbox: { offset: [0, 0.45, 0.45], radius: 1.55 },
      applyStatus: { kind: 'shock', ms: 700 },
      noAim: true,
      hooks: {
        onActive(c: SkillContext) {
          c.setLocalVelocity(0, 20.5, 4)
          for (const vx of [4.5, 12.5]) {
            c.spawnProjectile({
              pos: [c.caster.pos[0], c.caster.pos[1] + 0.1, 0],
              vel: [c.forward[0] * vx, -16, 0],
              radius: 0.38, ttlMs: 650, pierce: true, color: '#fde047', maxRange: 15,
            })
          }
          c.fx({ kind: 'ring', pos: [...c.caster.pos], color: '#facc15', ttl: 320, radius: 1.8 })
          c.fx({ kind: 'afterimage', pos: [...c.caster.pos], yaw: yawOf(c), color: '#facc15', ttl: 280 })
        },
      },
    } as Partial<SkillDef>)
  }

  // down：巴流・雷電橫掃（360° 落雷橫掃＋感電）
  const gDown = getSkill('genichiro.down')
  if (gDown) {
    Object.assign(gDown, {
      name: '巴流・雷電橫掃',
      cooldownMs: 1650, startupMs: 95, activeMs: 160, recoveryMs: 220,
      damage: 11.5, knockback: { dir: [0, 0.52, 0.85], base: 12.5, scaling: 12.5, radial: true, hitstunMs: 320 },
      hitbox: { offset: [0, 0.05, 0.1], radius: 2.55 },
      applyStatus: { kind: 'shock', ms: 1100 },
      charge: undefined,
      hooks: {
        onActive(c: SkillContext) {
          c.setLocalVelocity(0, 2.5, 4)
          c.fx({ kind: 'slash', pos: [c.caster.pos[0], c.caster.pos[1] + 0.05, 0], yaw: yawOf(c), plane: 'horizontal', tilt: 0.12, color: '#fde047', ttl: 300, radius: 2.85 })
          c.fx({ kind: 'pillar', pos: [c.caster.pos[0], c.caster.pos[1] - 0.3, 0], color: '#facc15', ttl: 380, radius: 1.65 })
          c.fx({ kind: 'ring', pos: [c.caster.pos[0], c.caster.pos[1] - 0.2, 0], color: '#ef4444', ttl: 320, radius: 2.6 })
          c.shake(0.38)
        },
      },
    } as Partial<SkillDef>)
  }

  // s2：巴流・櫻舞雷斬（3 段騰空旋斬雷光＋強力感電爆發）
  const gS2 = getSkill('genichiro.s2')
  if (gS2) {
    Object.assign(gS2, {
      name: '巴流・櫻舞雷斬',
      cooldownMs: 2250, startupMs: 115, activeMs: 420, recoveryMs: 260,
      damage: 6.2, knockback: { dir: [0, 0.62, 0.9], base: 11.5, scaling: 12.0, hitstunMs: 320 },
      hitbox: { offset: [0, 0.4, 0.8], radius: 2.5, manual: true },
      applyStatus: { kind: 'shock', ms: 1300 },
      projectile: undefined, charge: undefined,
      hooks: {
        onStart(c: SkillContext) { c.scratch.k = 0; c.scratch.t = 0 },
        onTick(c: SkillContext) {
          if (c.phase !== 'active') return
          c.scratch.t = (c.scratch.t ?? 0) - c.dt * 1000
          if (c.scratch.t <= 0 && (c.scratch.k ?? 0) < 3) {
            c.scratch.t = 130
            const k = (c.scratch.k = (c.scratch.k ?? 0) + 1)
            c.setLocalVelocity(0, k === 1 ? 8.5 : k === 2 ? 5.5 : -2, k === 3 ? 11 : 8)
            c.resetHits()
            c.strike({ offset: [0, 0.35, 0.9], radius: 2.65 })
            c.fx({
              kind: 'slash', pos: at(c, 0.35, 0.75), yaw: yawOf(c),
              plane: k === 2 ? 'vertical' : 'horizontal', tilt: k === 1 ? 0.5 : -0.5, flip: k === 2,
              color: k === 3 ? '#fde047' : '#ef4444', ttl: 320, radius: 2.8,
            })
            c.fx({ kind: 'ring', pos: [...c.caster.pos], color: '#facc15', ttl: 320, radius: 2.4 + k * 0.25 })
            if (k === 3) {
              c.fx({ kind: 'pillar', pos: at(c, -0.25, 1.4), color: '#fde047', ttl: 420, radius: 1.9 })
              c.shake(0.55)
            }
          }
        },
      },
    } as Partial<SkillDef>)
  }

  // ult：「巴之雷・天雷貫穿」！
  const gUlt = getSkill('genichiro.ult')
  if (gUlt) {
    Object.assign(gUlt, {
      name: '「巴之雷・天雷貫穿」！',
      energyCost: 0, requiresUlt: true, ultStyle: 'barrage', bypassShield: true,
      cooldownMs: 0, startupMs: 260, activeMs: 760, recoveryMs: 280,
      damage: 8.5, knockback: { dir: [0, 0.55, 1], base: 18.5, scaling: 18.5, hitstunMs: 440 },
      hitbox: { offset: [0, 0.35, 5.2], radius: 3.1, length: 13, manual: true },
      applyStatus: { kind: 'shock', ms: 1800 },
      noAim: true,
      hooks: {
        onStart(c: SkillContext) {
          c.scratch.k = 0; c.scratch.t = 0; c.scratch.done = false
          c.setGravityScale(0.15)
          c.fx({ kind: 'ring', pos: [...c.caster.pos], color: '#facc15', ttl: 480, radius: 2.6, plane: 'vertical' })
        },
        onTick(c: SkillContext) {
          if (c.phase === 'recovery') return
          c.setInvulnerable(140)
          if (c.phase !== 'active') return
          c.setLocalVelocity(0, 0, 0)
          c.scratch.t = (c.scratch.t ?? 0) - c.dt * 1000
          if (c.scratch.t <= 0 && (c.scratch.k ?? 0) < 4) {
            c.scratch.t = 125
            const k = (c.scratch.k = (c.scratch.k ?? 0) + 1)
            const dist = 2.4 + (k - 1) * 3.1
            const px = c.caster.pos[0] + c.forward[0] * dist
            const py = c.caster.pos[1] - 0.3
            c.resetHits()
            c.strike({ offset: [0, 0.3, dist], radius: 2.5 })
            c.fx({ kind: 'pillar', pos: [px, py, 0], color: '#fde047', ttl: 460, radius: 2.2 })
            c.fx({ kind: 'ring', pos: [px, py + 0.3, 0], color: '#ef4444', ttl: 340, radius: 2.5 })
            c.shake(0.45)
          }
          if ((c.scratch.k ?? 0) >= 4 && !c.scratch.done && c.phaseMs >= 580) {
            c.scratch.done = true
            c.resetHits()
            c.strike({ offset: [0, 0.35, 2.2], radius: 3.0, length: 15 })
            c.spawnProjectile({
              pos: at(c, 0.35, 0.8), vel: [c.forward[0] * 42, 0, 0],
              radius: 0.78, ttlMs: 850, pierce: true, color: '#fde047', maxRange: 26, dmgMult: 1.5, kbMult: 1.25,
            })
            c.fx({ kind: 'beam', pos: at(c, 0.35, 0.8), yaw: yawOf(c), length: 18, radius: 0.72, color: '#fde047', ttl: 480 })
            c.fx({ kind: 'burst', pos: at(c, 0.35, 3.0), color: '#ef4444', ttl: 480, count: 24, speed: 9, size: 0.18 })
            c.shake(1.0)
          }
        },
        onEnd(c: SkillContext) { c.setGravityScale(1) },
      },
    } as Partial<SkillDef>)
  }
}

// ── 隻狼：暗影雙死・劍聖 葦名一心（Isshin, the Sword Saint） ──
{
  // s1：劍聖・火繩銃四連射（高速連發火繩銃彈幕）
  const iS1 = getSkill('isshin.s1')
  if (iS1) {
    Object.assign(iS1, {
      name: '劍聖・火繩銃四連射',
      cooldownMs: 1350, startupMs: 95, activeMs: 320, recoveryMs: 230,
      damage: 3.8, knockback: { dir: [0, 0.22, 1], base: 7.5, scaling: 7.5, hitstunMs: 210 },
      projectile: undefined, charge: undefined,
      hooks: {
        onStart(c: SkillContext) { c.scratch.k = 0; c.scratch.t = 0 },
        onTick(c: SkillContext) {
          if (c.phase !== 'active') return
          c.scratch.t = (c.scratch.t ?? 0) - c.dt * 1000
          if (c.scratch.t <= 0 && (c.scratch.k ?? 0) < 4) {
            c.scratch.t = 75
            const k = (c.scratch.k = (c.scratch.k ?? 0) + 1)
            const vy = (k - 2.5) * 0.95
            c.spawnProjectile({
              pos: at(c, 0.28, 0.9),
              vel: [c.forward[0] * 32, vy, 0],
              radius: 0.32, ttlMs: 650, pierce: false, color: '#fbbf24', maxRange: 17,
            })
            c.fx({ kind: 'burst', pos: at(c, 0.28, 0.95), color: '#fb923c', ttl: 180, count: 6, speed: 5, size: 0.12 })
          }
        },
      },
    } as Partial<SkillDef>)
  }

  // side：葦名十文字（居合極速突進十字二連閃）
  const iSide = getSkill('isshin.side')
  if (iSide) {
    Object.assign(iSide, {
      name: '葦名十文字（居合二連閃）',
      cooldownMs: 1450, startupMs: 105, activeMs: 260, recoveryMs: 220,
      damage: 7.2, knockback: { dir: [0, 0.38, 1], base: 11.0, scaling: 11.5, hitstunMs: 290 },
      hitbox: { offset: [0, 0.15, 1.5], radius: 1.85, manual: true },
      charge: undefined,
      hooks: {
        onStart(c: SkillContext) {
          c.scratch.k = 0; c.scratch.t = 0
          c.fx({ kind: 'ring', pos: at(c, 0.15, 0.4), color: '#fde047', ttl: 240, radius: 1.35, plane: 'vertical' })
        },
        onTick(c: SkillContext) {
          if (c.phase !== 'active') return
          c.setLocalVelocity(0, 0, 32)
          c.scratch.t = (c.scratch.t ?? 0) - c.dt * 1000
          if (c.scratch.t <= 0 && (c.scratch.k ?? 0) < 2) {
            c.scratch.t = 110
            const k = (c.scratch.k = (c.scratch.k ?? 0) + 1)
            c.resetHits()
            c.strike({ offset: [0, 0.15, 1.55], radius: 1.95 })
            c.fx({
              kind: 'slash', pos: at(c, 0.2, 1.4), yaw: yawOf(c),
              plane: 'horizontal', tilt: k === 1 ? 0.55 : -0.55, flip: k === 2,
              color: k === 2 ? '#93c5fd' : '#f8fafc', ttl: 280, radius: 2.55,
            })
            c.fx({ kind: 'afterimage', pos: [...c.caster.pos], yaw: yawOf(c), color: '#93c5fd', ttl: 300 })
          }
        },
      },
    } as Partial<SkillDef>)
  }

  // up：十文字槍・雷電飛躍突刺
  const iUp = getSkill('isshin.up')
  if (iUp) {
    Object.assign(iUp, {
      name: '十文字槍・雷電飛躍突刺',
      cooldownMs: 1200, startupMs: 75, activeMs: 280, recoveryMs: 210,
      damage: 11, knockback: { dir: [0, 0.72, 0.65], base: 11.5, scaling: 11.5, hitstunMs: 280 },
      hitbox: { offset: [0, 0.7, 0.9], radius: 2.0 },
      applyStatus: { kind: 'shock', ms: 850 },
      noAim: true,
      hooks: {
        onActive(c: SkillContext) {
          c.setLocalVelocity(0, 21, 5)
          c.fx({ kind: 'slash', pos: at(c, 0.6, 0.8), yaw: yawOf(c), plane: 'vertical', tilt: 0.15, color: '#fde047', ttl: 300, radius: 2.4 })
          c.fx({ kind: 'ring', pos: [...c.caster.pos], color: '#fde047', ttl: 320, radius: 1.9 })
          c.fx({ kind: 'afterimage', pos: [...c.caster.pos], yaw: yawOf(c), color: '#e0f2fe', ttl: 280 })
        },
      },
    } as Partial<SkillDef>)
  }

  // s2：秘傳・龍閃（蓄力後橫劈超高貫穿蒼白劍氣風壓！）
  const iS2 = getSkill('isshin.s2')
  if (iS2) {
    Object.assign(iS2, {
      name: '秘傳・龍閃',
      cooldownMs: 2350, startupMs: 165, activeMs: 260, recoveryMs: 270,
      damage: 17.5, knockback: { dir: [0, 0.42, 1], base: 14.5, scaling: 14.5, hitstunMs: 360 },
      hitbox: { offset: [0, 0.3, 1.5], radius: 2.15, length: 11.5 },
      projectile: undefined, charge: undefined,
      hooks: {
        onStart(c: SkillContext) {
          c.fx({ kind: 'ring', pos: at(c, 0.2, 0.4), color: '#93c5fd', ttl: 260, radius: 1.6, plane: 'vertical' })
        },
        onActive(c: SkillContext) {
          c.setLocalVelocity(0, 0, 12)
          c.fx({ kind: 'beam', pos: at(c, 0.3, 0.7), yaw: yawOf(c), length: 14.5, radius: 0.58, color: '#e0f2fe', ttl: 380 })
          c.fx({ kind: 'slash', pos: at(c, 0.3, 1.8), yaw: yawOf(c), plane: 'vertical', tilt: 0.08, color: '#f8fafc', ttl: 340, radius: 3.1 })
          for (const d of [4.2, 8.5]) {
            c.fx({ kind: 'pillar', pos: at(c, -0.35, d), color: '#93c5fd', ttl: 380, radius: 1.65 })
          }
          c.spawnProjectile({
            pos: at(c, 0.3, 1.2), vel: [c.forward[0] * 36, 0, 0],
            radius: 0.75, ttlMs: 650, pierce: true, color: '#e0f2fe', maxRange: 19, dmgMult: 0.8, kbMult: 0.85,
          })
          c.shake(0.6)
        },
      },
    } as Partial<SkillDef>)
  }

  // ult：「秘傳・一心（無雙雷劍連斬）」！
  const iUlt = getSkill('isshin.ult')
  if (iUlt) {
    Object.assign(iUlt, {
      name: '「秘傳・一心（無雙雷劍連斬）」！',
      energyCost: 0, requiresUlt: true, ultStyle: 'catch', bypassShield: true,
      cooldownMs: 0, startupMs: 160, activeMs: 1850, recoveryMs: 280,
      damage: 6.5, knockback: { dir: [0, 0.55, 1], base: 20, scaling: 19, hitstunMs: 520 },
      hitbox: { offset: [0, 0.3, 1.8], radius: 3.4, manual: true },
      applyStatus: { kind: 'shock', ms: 1600 },
      noAim: true,
      hooks: {
        onStart(c: SkillContext) {
          const e = c.nearestEnemy()
          if (e) c.caster.facing = [e.pos[0] >= c.caster.pos[0] ? 1 : -1, 0]
          c.scratch.caught = [] as ReturnType<SkillContext['enemies']>
          c.scratch.k = 0; c.scratch.t = 0; c.scratch.done = false
          c.scratch.origin = [...c.caster.pos] as Vec3
          c.setGravityScale(0.1)
        },
        onTick(c: SkillContext) {
          if (c.phase === 'recovery') return
          c.setInvulnerable(140)
          if (c.phase !== 'active') return
          const caught = c.scratch.caught as ReturnType<SkillContext['enemies']>
          if (caught.length === 0) {
            c.setLocalVelocity(0, 0, 34)
            c.fx({ kind: 'afterimage', pos: [...c.caster.pos], yaw: yawOf(c), color: '#93c5fd', ttl: 240 })
            const center = at(c, 0.25, 1.5)
            const hits = c.enemies().filter((e) => Math.hypot(e.pos[0] - center[0], e.pos[1] - center[1]) < 3.4)
            if (hits.length > 0) {
              caught.push(...hits)
              c.triggerUltCutin(hits.length, hits.map((h) => h.id))
              c.scratch.t = 0
              c.scratch.k = 0
            }
            return
          }
          c.setLocalVelocity(0, 0, 0)
          const anchor = caught[0]
          for (const tgt of caught) {
            if (tgt.alive) c.holdTarget(tgt, [anchor.pos[0], anchor.pos[1], 0], 600)
          }
          c.scratch.t = (c.scratch.t ?? 0) - c.dt * 1000
          if (c.scratch.t <= 0 && (c.scratch.k ?? 0) < 5) {
            c.scratch.t = 115
            const k = (c.scratch.k = (c.scratch.k ?? 0) + 1)
            const ox = (k % 2 ? 1 : -1) * 1.4
            c.teleport([anchor.pos[0] + ox, anchor.pos[1] + 0.15, 0])
            for (const tgt of caught) {
              if (tgt.alive) c.hitTarget(tgt, { damage: 3.4, kb: { dir: [0, 0.12, 0], base: 0.4, scaling: 0, hitstunMs: 360 } })
            }
            c.fx({
              kind: 'slash', pos: [anchor.pos[0], anchor.pos[1] + 0.25, 0],
              yaw: k * 1.15, plane: k % 2 ? 'horizontal' : 'vertical', tilt: (k - 3) * 0.3,
              color: k % 2 ? '#e0f2fe' : '#fde047', ttl: 260, radius: 3.2,
            })
            c.shake(0.32)
          }
          if ((c.scratch.k ?? 0) >= 5 && !c.scratch.done && c.phaseMs >= 640) {
            c.scratch.done = true
            c.teleport([anchor.pos[0] - c.forward[0] * 1.6, anchor.pos[1] + 0.2, 0])
            for (const tgt of caught) {
              if (tgt.alive) c.hitTarget(tgt, { damage: 11.5, kb: { dir: [0, 0.52, 1], base: 20, scaling: 19, hitstunMs: 520 } })
            }
            c.fx({ kind: 'pillar', pos: [anchor.pos[0], anchor.pos[1] - 0.3, 0], color: '#fde047', ttl: 520, radius: 2.5 })
            c.fx({ kind: 'ring', pos: [...anchor.pos], color: '#93c5fd', ttl: 480, radius: 5.5 })
            c.fx({ kind: 'burst', pos: [...anchor.pos], color: '#e0f2fe', ttl: 520, count: 28, speed: 10, size: 0.2 })
            c.shake(1.1)
            c.endActive()
          }
        },
        onEnd(c: SkillContext) { c.setGravityScale(1) },
      },
    } as Partial<SkillDef>)
  }
}
