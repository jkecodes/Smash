import { CHARACTERS } from '../characters'
import { registerSkill } from './registry'
import { SMASH_STYLE_OF } from './directionalSkills'
import type { SkillContext, SkillDef } from '../types'

/**
 * 「下 + 特招」依狀態分成兩種：
 *   空中：下落攻擊（俯衝砸下，從越高的地方出招越痛，傷害加成在 sim.applyHit 計算）
 *   地面：另一招（不再是原地砸下去）
 * 每位角色的原有下特招如果本來就是「下砸類」，空中沿用它、地面改用 `${id}.gdown`；
 * 如果原本是陷阱 / 反擊 / 召喚等非下砸類，地面沿用它、空中改用通用下落攻擊 `${id}.dive`。
 */
const diveCache = new Map<string, boolean>()
export function isDiveSkill(def: SkillDef): boolean {
  const cached = diveCache.get(def.id)
  if (cached !== undefined) return cached
  const src = Object.values(def.hooks ?? {}).map(String).join('\n')
  const downVel = /(setVelocity|setLocalVelocity)\([^)]*,\s*-\s*\d/.test(src)
  const downKb = (def.knockback?.dir?.[1] ?? 0) < 0
  const r = def.id.endsWith('.dive') || downVel || downKb
  diveCache.set(def.id, r)
  return r
}

const yawOf = (c: SkillContext) => Math.atan2(c.forward[0], c.forward[2])
const at = (c: SkillContext, y: number, fwd: number): [number, number, number] => {
  const w = c.toWorld([0, y, fwd])
  return [c.caster.pos[0] + w[0], c.caster.pos[1] + w[1], 0]
}

function diveSkill(id: string, name: string, color: string): SkillDef {
  return {
    id, name, energyCost: 0, cooldownMs: 1600, startupMs: 70, activeMs: 900, recoveryMs: 200,
    hitbox: { offset: [0, -0.55, 0.1], radius: 1.35 }, damage: 8.5,
    knockback: { dir: [0, -0.6, 0.55], base: 9, scaling: 12, radial: true },
    hooks: {
      onStart(c) { c.fx({ kind: 'ring', pos: [...c.caster.pos], color, ttl: 220, radius: 1.2 }) },
      onTick(c) {
        if (c.phase !== 'active') { c.setVelocity(0, null, 0); return }
        c.setLocalVelocity(0, -27, 0)
        c.scratch.tr = (c.scratch.tr ?? 0) - c.dt * 1000
        if (c.scratch.tr <= 0) { c.scratch.tr = 40; c.fx({ kind: 'afterimage', pos: [...c.caster.pos], yaw: yawOf(c), color, ttl: 220 }) }
        if (c.isGrounded() && c.phaseMs > 60) {
          c.fx({ kind: 'ring', pos: [c.caster.pos[0], c.caster.pos[1] - 0.45, 0], color, ttl: 380, radius: 2.4 })
          c.fx({ kind: 'burst', pos: [c.caster.pos[0], c.caster.pos[1] - 0.45, 0], color, ttl: 420, count: 18, speed: 7, size: 0.18 })
          c.shake(0.3 + Math.min(0.5, Math.max(0, (c.caster.diveStartY ?? 0) - c.caster.pos[1]) * 0.04))
          c.endActive()
        }
      },
    },
  }
}

type GroundKind = 'sweep' | 'quake' | 'wave' | 'mine'
function groundSkill(id: string, name: string, color: string, kind: GroundKind): SkillDef {
  if (kind === 'sweep') {
    // 低位滑步掃踢：向前滑一小段，低擊飛、容易接連段
    return {
      id, name, energyCost: 0, cooldownMs: 1300, startupMs: 75, activeMs: 220, recoveryMs: 220,
      hitbox: { offset: [0, -0.35, 0.8], radius: 1.1 }, damage: 7,
      knockback: { dir: [0, 0.55, 1], base: 8, scaling: 9 },
      hooks: {
        onTick(c) { if (c.phase === 'active') c.setLocalVelocity(0, null, 11) },
        onActive(c) { c.fx({ kind: 'slash', pos: at(c, -0.3, 0.9), yaw: yawOf(c), plane: 'horizontal', tilt: 0.1, color, ttl: 240, radius: 1.8 }) },
      },
    }
  }
  if (kind === 'quake') {
    // 重擊地面震出環形衝擊，範圍大、後搖長
    return {
      id, name, energyCost: 0, cooldownMs: 1900, startupMs: 140, activeMs: 120, recoveryMs: 280,
      hitbox: { offset: [0, -0.2, 0], radius: 2.7 }, damage: 10,
      knockback: { dir: [0, 0.8, 0.4], base: 11, scaling: 12, radial: true },
      hooks: {
        onActive(c) {
          const g: [number, number, number] = [c.caster.pos[0], c.caster.pos[1] - 0.45, 0]
          c.fx({ kind: 'ring', pos: g, color, ttl: 420, radius: 2.8 })
          c.fx({ kind: 'burst', pos: g, color, ttl: 420, count: 22, speed: 7, size: 0.18 })
          c.shake(0.4)
        },
      },
    }
  }
  if (kind === 'mine') {
    // 在腳下放一顆延遲引爆的炸彈，自己向後小退一步
    return {
      id, name, energyCost: 0, cooldownMs: 1900, startupMs: 90, activeMs: 80, recoveryMs: 220,
      damage: 10, knockback: { dir: [0, 0.75, 1], base: 12, scaling: 13, radial: true },
      hooks: {
        onActive(c) {
          c.setVelocity(-c.forward[0] * 4, 5, 0)
          c.spawnProjectile({ pos: [c.caster.pos[0], c.caster.pos[1] - 0.2, 0], vel: [0, -6, 0], radius: 0.5, ttlMs: 900, color, gravity: -22, explodeRadius: 2.3 })
        },
      },
    }
  }
  // wave：沿地面前進的低矮衝擊波（不穿透，打到人就消失）
  return {
    id, name, energyCost: 0, cooldownMs: 1500, startupMs: 100, activeMs: 70, recoveryMs: 220,
    damage: 8, knockback: { dir: [0, 0.55, 1], base: 9, scaling: 10 },
    hooks: {
      onActive(c) {
        c.spawnProjectile({ pos: at(c, -0.3, 0.9), vel: [c.forward[0] * 17, 0, 0], radius: 0.5, ttlMs: 900, color, maxRange: 9 })
        c.fx({ kind: 'ring', pos: at(c, -0.4, 0.7), color, ttl: 260, radius: 1.2 })
      },
    },
  }
}

const KIND_OF_STYLE: Record<string, GroundKind> = { heavy: 'quake', quick: 'sweep', lunge: 'sweep', wide: 'wave', blast: 'mine', standard: 'wave' }

const GROUND_NAME: Record<GroundKind, string> = { sweep: '滑步掃擊', quake: '地裂震擊', mine: '延遲爆彈', wave: '地面衝擊波' }

for (const [id, ch] of Object.entries(CHARACTERS)) {
  const color = ch.color
  // 通用下落攻擊（給「原本不是下砸類」的角色，在空中使用）
  registerSkill(diveSkill(`${id}.dive`, '俯衝墜擊', color))
  // 地面版（給「原本是下砸類」的角色，在地面使用）
  const gk = KIND_OF_STYLE[SMASH_STYLE_OF[id] ?? 'standard'] ?? 'wave'
  registerSkill(groundSkill(`${id}.gdown`, GROUND_NAME[gk], color, gk))
}
