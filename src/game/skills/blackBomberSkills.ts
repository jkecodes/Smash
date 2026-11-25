import { getSkill } from './registry'
import type { SkillContext, Vec3 } from '../types'

/**
 * 黑炸彈超人（Bomberman 的黑炸彈宿敵）：特招「黑色連鎖炸彈」改成可蓄力——
 * 輕點＝腳邊丟一顆；按住特招越久，炸彈丟得越遠（蓄滿約 14 格），蓄力中地上會顯示落點記號。
 */
const GRAV = 18 // 與投射物 gravity 同值
const flight = (r: number) => ({ vx: 3 + 13 * r, vy: 2.5 + 5.6 * r })
const landDist = (r: number) => { const { vx, vy } = flight(r); return vx * ((2 * vy) / GRAV) }
const at = (c: SkillContext, y: number, fwd: number): Vec3 => {
  const w = c.toWorld([0, y, fwd])
  return [c.caster.pos[0] + w[0], c.caster.pos[1] + w[1], 0]
}

const d = getSkill('blackbomber.s1')
if (d) {
  d.name = '黑色連鎖炸彈（按住蓄力，越久丟越遠）'
  d.charge = { maxMs: 1000, damageMult: [1, 1.2], knockbackMult: [1, 1.2] }
  d.hooks = {
    onTick(c: SkillContext) {
      if (c.phase !== 'startup') return
      // 蓄力中：在預計落點顯示記號
      c.scratch.mk = (c.scratch.mk ?? 0) - c.dt * 1000
      if (c.scratch.mk > 0) return
      c.scratch.mk = 90
      const r = c.chargeRatio
      if (r < 0.04) return
      const x = c.caster.pos[0] + c.forward[0] * (0.8 + landDist(r))
      c.fx({ kind: 'ring', pos: [x, c.caster.pos[1] - 0.45, 0], color: '#f97316', ttl: 130, radius: 0.5 + 0.9 * r, plane: 'horizontal' })
    },
    onActive(c: SkillContext) {
      const r = c.chargeRatio
      const { vx, vy } = flight(r)
      const air = (2 * vy) / GRAV
      c.spawnProjectile({ pos: at(c, 0.1, 0.8), vel: [c.forward[0] * vx, vy, 0], radius: 0.52, ttlMs: Math.round(air * 1000 + 1350), color: '#ec4899', gravity: -GRAV, explodeRadius: 3.1 + 0.6 * r, timedBomb: true })
      c.fx({ kind: 'ring', pos: at(c, 0.15, 1.0), color: '#ec4899', ttl: 240, radius: 1.4, plane: 'vertical' })
      c.fx({ kind: 'burst', pos: at(c, 0.15, 1.1), color: '#f97316', ttl: 260, count: 10 + Math.round(10 * r), speed: 5 + 4 * r, size: 0.16 })
      c.shake(0.2 + 0.2 * r)
    },
  }
}
