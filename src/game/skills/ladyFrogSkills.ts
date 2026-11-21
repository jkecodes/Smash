import { getSkill } from './registry'
import type { SkillContext, SkillDef, Vec3 } from '../types'

/**
 * Frogger 的粉紅青蛙小姐（Lady Frog）：輕巧靈活、遠近都能打的泡泡與長舌戰術。
 *  · 特招    水泡連射：連續吐出四顆會追蹤、會爆開的粉紅泡泡
 *  · 側特招  長舌捲擊：長舌伸出去把人拉回面前，再一記重甩
 *  · 上特招  荷葉彈跳：踩著荷葉彈上天空（空中可用 2 次），腳下炸開水花
 *  · 技能 2  荷花綻放：腳下盛開荷花（範圍緩速＋持續傷害），自己回復，並往四面射出花瓣
 */
const at = (c: SkillContext, y: number, fwd: number): Vec3 => {
  const w = c.toWorld([0, y, fwd])
  return [c.caster.pos[0] + w[0], c.caster.pos[1] + w[1], 0]
}
function rewrite(id: string, patch: Partial<SkillDef>) {
  const d = getSkill(id)
  if (!d) return
  Object.assign(d, { charge: undefined, projectile: undefined, chain: undefined, applyStatus: undefined, hitbox: undefined, noAim: undefined, heavyMs: undefined, pinMs: undefined }, patch)
}

// 水泡連射：四顆泡泡依序飛出（高度、速度都不同），會微微追蹤敵人，碰到就爆開
rewrite('ladyfrog.s1', {
  name: '水泡連射（追蹤粉紅泡泡）',
  energyCost: 0, cooldownMs: 1500, startupMs: 110, activeMs: 440, recoveryMs: 260,
  damage: 5.5, knockback: { dir: [0, 0.45, 1], base: 7, scaling: 7, hitstunMs: 240 },
  hooks: {
    onStart(c: SkillContext) { c.scratch.n = 0 },
    onTick(c: SkillContext) {
      if (c.phase !== 'active') return
      c.setLocalVelocity(0, null, 0)
      const due = Math.min(4, 1 + Math.floor(c.phaseMs / 110))
      while ((c.scratch.n ?? 0) < due) {
        const i: number = c.scratch.n ?? 0
        c.scratch.n = i + 1
        const vy = [1.2, 4.2, -0.8, 2.6][i % 4]
        c.spawnProjectile({ pos: at(c, 0.25 + (i % 2) * 0.4, 0.9), vel: [c.forward[0] * (14 + i * 1.6), vy, 0], radius: 0.5, ttlMs: 1500, color: i % 2 ? '#f9a8d4' : '#f472b6', explodeRadius: 1.9, homing: 2.4 })
        c.fx({ kind: 'burst', pos: at(c, 0.4, 0.9), color: '#fbcfe8', ttl: 260, count: 7, speed: 4, size: 0.1 })
      }
    },
  },
})

// 長舌捲擊：先伸長舌把人「拉到面前」，隨即一記重甩把人打飛
rewrite('ladyfrog.side', {
  name: '長舌捲擊（拉回＋甩擊）',
  energyCost: 0, cooldownMs: 1700, startupMs: 90, activeMs: 480, recoveryMs: 260,
  damage: 6, knockback: { dir: [0, 0.2, -0.9], base: 5, scaling: 2, hitstunMs: 320 },
  hitbox: { offset: [0, 0.1, 2.7], radius: 1.0, length: 3.4, manual: true },
  hooks: {
    onStart(c: SkillContext) {
      c.scratch.s = 0
      c.def.damage = 6
      c.def.knockback = { dir: [0, 0.2, -0.9], base: 5, scaling: 2, hitstunMs: 320 }
    },
    onActive(c: SkillContext) {
      c.strike()
      c.fx({ kind: 'beam', pos: at(c, 0.1, 0.5), yaw: Math.atan2(c.forward[0], c.forward[2]), length: 5.6, radius: 0.18, color: '#f472b6', ttl: 260 })
    },
    onTick(c: SkillContext) {
      if (c.phase !== 'active') return
      c.setLocalVelocity(0, null, 0)
      if (!c.scratch.s && c.phaseMs >= 230) {
        c.scratch.s = 1
        c.resetHits()
        c.def.damage = 10
        c.def.knockback = { dir: [0, 0.5, 1], base: 12, scaling: 13, hitstunMs: 360 }
        c.strike({ offset: [0, 0.1, 1.2], radius: 1.55, length: undefined })
        c.fx({ kind: 'slash', pos: at(c, 0.2, 1.2), yaw: Math.atan2(c.forward[0], c.forward[2]), color: '#fbcfe8', ttl: 220, radius: 1.8 })
        c.shake(0.25)
      }
    },
  },
})

// 荷葉彈跳：踩荷葉彈上天（可左右微調方向，空中可連用 2 次），腳下炸開水花，起跳那一下就有攻擊判定
rewrite('ladyfrog.up', {
  name: '荷葉彈跳（踩荷葉升空）',
  energyCost: 0, cooldownMs: 1100, startupMs: 70, activeMs: 340, recoveryMs: 200,
  damage: 6.5, knockback: { dir: [0, 1, 0.3], base: 9, scaling: 10, hitstunMs: 260 },
  hitbox: { offset: [0, 0.3, 0.3], radius: 1.55 },
  hooks: {
    onActive(c: SkillContext) {
      const dir = c.aimX && Math.abs(c.aimX) > 0.3 ? Math.sign(c.aimX) : 0
      c.setVelocity(dir * 6.5, 20, 0)
      c.fx({ kind: 'ring', pos: [c.caster.pos[0], c.caster.pos[1] - 0.4, 0], color: '#f9a8d4', ttl: 360, radius: 1.8, plane: 'horizontal' })
      c.fx({ kind: 'burst', pos: [c.caster.pos[0], c.caster.pos[1] - 0.3, 0], color: '#bae6fd', ttl: 460, count: 16, speed: 5, size: 0.14 })
    },
  },
})

// 荷花綻放：腳下盛開一大片荷花，範圍內的敵人被緩速並持續受傷；自己回復一些，花瓣朝四面飛出
rewrite('ladyfrog.s2', {
  name: '荷花綻放（結界＋花瓣）',
  energyCost: 0, cooldownMs: 3000, startupMs: 150, activeMs: 120, recoveryMs: 280,
  damage: 4.5, knockback: { dir: [0, 0.5, 1], base: 6, scaling: 6, hitstunMs: 220 },
  hooks: {
    onActive(c: SkillContext) {
      const p: Vec3 = [c.caster.pos[0], c.caster.pos[1] - 0.4, 0]
      c.spawnZone(p, { radius: 4.2, durationMs: 4200, slowFactor: 0.4, color: '#f9a8d4', damagePerSec: 5 })
      c.caster.damage = Math.max(0, c.caster.damage - 8)
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2
        c.spawnProjectile({ pos: [c.caster.pos[0], c.caster.pos[1] + 0.3, 0], vel: [Math.cos(a) * 13, Math.sin(a) * 13 + 1, 0], radius: 0.4, ttlMs: 900, color: '#fbcfe8', homing: 2.8 })
      }
      c.fx({ kind: 'ring', pos: p, color: '#f9a8d4', ttl: 700, radius: 4.2, plane: 'horizontal' })
      c.fx({ kind: 'burst', pos: p, color: '#fce7f3', ttl: 700, count: 28, speed: 6, size: 0.16 })
    },
  },
})
