import { getSkill } from './registry'
import type { SkillContext, SkillDef, Vec3 } from '../types'

/**
 * 《咒術迴戰》兩面宿儺：「捌」——依咒力差調整斬擊強度，可一刀致命，需要貼身接觸目標；
 * 斬在地面上會順著地面劈出「蜘蛛之網」般的裂痕（捌·蜘蛛之網）。
 * 對手的傷害％越高，這一刀越重；對手傷害％很高時就是一刀斬殺級的終結技。
 * （五條悟的「黑閃」是時機系統：命中後的短時間內補上下一擊，見 sim.ts 的 flashArmed）
 */
const at = (c: SkillContext, y: number, fwd: number): Vec3 => {
  const w = c.toWorld([0, y, fwd])
  return [c.caster.pos[0] + w[0], c.caster.pos[1] + w[1], 0]
}
const d = getSkill('sukuna.down')
if (d) {
  Object.assign(d, {
    charge: undefined, projectile: undefined, chain: undefined, applyStatus: undefined, noAim: undefined,
    name: '「捌」（依咒力差斬斷・貼身一刀）',
    cooldownMs: 2600, startupMs: 160, activeMs: 150, recoveryMs: 340,
    damage: 9, knockback: { dir: [0, 0.35, 1], base: 10, scaling: 11, hitstunMs: 340 },
    hitbox: { offset: [0, 0.2, 1.25], radius: 1.55, manual: true },
    hooks: {
      onStart(c: SkillContext) {
        const e = c.nearestEnemy()
        const near = e && Math.hypot(e.pos[0] - c.caster.pos[0], e.pos[1] - c.caster.pos[1]) < 3.2
        const dmgPct = near ? e!.damage : 0
        // 咒力差：對手傷害％越高越重；超過 120％幾乎是一刀斬殺
        const mult = 1 + Math.min(2.2, dmgPct / 70) + (dmgPct >= 120 ? 0.6 : 0)
        d.damage = 9 * mult
        d.knockback = { dir: [0, 0.35, 1], base: 10 + dmgPct * 0.06, scaling: 11 + dmgPct * 0.05, hitstunMs: 340 }
        c.scratch.cut = dmgPct >= 120
        c.fx({ kind: 'text', pos: [c.caster.pos[0], c.caster.pos[1] + 1.6, 0], color: '#ef4444', ttl: 900, text: '捌' })
      },
      onActive(c: SkillContext) {
        c.setLocalVelocity(0, null, 7)
        c.strike()
        const col = c.scratch.cut ? '#ffffff' : '#ef4444'
        c.fx({ kind: 'slash', pos: at(c, 0.2, 1.1), yaw: Math.atan2(c.forward[0], c.forward[2]), plane: 'vertical', color: col, ttl: 300, radius: c.scratch.cut ? 3.2 : 2.2 })
        // 蜘蛛之網：沿地面向前裂開
        for (let i = 0; i < 4; i++) {
          c.spawnProjectile({ pos: at(c, -0.4, 0.9 + i * 0.5), vel: [c.forward[0] * (12 + i * 2), 0, 0], radius: 0.4, ttlMs: 500, pierce: true, color: '#7f1d1d', maxRange: 8 })
        }
        c.fx({ kind: 'burst', pos: at(c, -0.4, 1.4), color: '#fca5a5', ttl: 380, count: 16, speed: 6, size: 0.14 })
        c.shake(c.scratch.cut ? 0.7 : 0.25)
      },
    },
  } as Partial<SkillDef>)
}
