import { getSkill } from './registry'
import type { SkillContext, SkillDef, Vec3 } from '../types'

/**
 * 《我的英雄學院》綠谷出久／爆豪勝己：特招依原作招式重做。
 *
 * 綠谷（OFA）：上特招空中可用 2 次
 *  · 特招 K    德拉瓦爆碎風：彈指發射遠距離氣彈（連續兩發，對應後期手套連發）
 *  · 左右＋K   黑鞭：伸出黑色能量索把對手拉到身前
 *  · 上＋K     聖路易爆碎風：由下而上的半月形踢擊（同時用來升空回場）
 *  · 下＋K     曼徹斯特爆碎風：由上往下的戰斧重踢（原本就有，沿用）
 *  · 技能 2    底特律爆碎風 100%：蓄力一記全力重拳（自己的手臂也會受傷）
 * 爆豪
 *  · 特招 K    穿甲彈（AP Shot）機關槍：三連發貫穿彈
 *  · 技能 2    閃光彈：強光刺激眼睛，命中的人短暫麻痺
 *  · 左右＋K   爆速渦輪：掌心爆破高速推進（原本的衝刺改名）
 *  · 下＋K     手腕大砲：蓄力引爆手套裡的汗水，大範圍重爆
 *  · 大招      榴彈砲撞擊（原本就有，沿用）
 */
const yawOf = (c: SkillContext) => Math.atan2(c.forward[0], c.forward[2])
const at = (c: SkillContext, y: number, fwd: number): Vec3 => {
  const w = c.toWorld([0, y, fwd])
  return [c.caster.pos[0] + w[0], c.caster.pos[1] + w[1], 0]
}

/** 覆寫招式：只換指定欄位，並把會殘留的舊欄位清掉 */
function rewrite(id: string, patch: Partial<SkillDef>) {
  const d = getSkill(id)
  if (!d) return
  Object.assign(d, { charge: undefined, projectile: undefined, chain: undefined, applyStatus: undefined, hitbox: undefined, noAim: undefined }, patch)
}

// ================================================================ 綠谷出久
// 德拉瓦爆碎風：彈指氣彈，連發兩次
rewrite('deku.s1', {
  name: '德拉瓦爆碎風（彈指氣彈・連發）',
  energyCost: 0, cooldownMs: 1100, startupMs: 110, activeMs: 300, recoveryMs: 200,
  damage: 9, knockback: { dir: [0, 0.35, 1], base: 9, scaling: 9, hitstunMs: 240 },
  hooks: {
    onStart(c: SkillContext) { c.scratch.shots = 0 },
    onTick(c: SkillContext) {
      if (c.phase !== 'active') return
      c.setLocalVelocity(0, null, 0)
      const due = c.phaseMs >= 150 ? 2 : 1
      while ((c.scratch.shots ?? 0) < due) {
        c.scratch.shots = (c.scratch.shots ?? 0) + 1
        c.resetHits()
        c.spawnProjectile({ pos: at(c, 0.3, 0.9), vel: [c.forward[0] * 27, 0, 0], radius: 0.62, ttlMs: 900, color: '#bbf7d0', pierce: false, maxRange: 15 })
        c.fx({ kind: 'ring', pos: at(c, 0.3, 1.0), color: '#4ade80', ttl: 220, radius: 1.2, plane: 'vertical' })
        c.fx({ kind: 'burst', pos: at(c, 0.3, 0.9), color: '#dcfce7', ttl: 200, count: 8, speed: 6, size: 0.12 })
        c.shake(0.12)
      }
    },
  },
})

// 黑鞭：把對手拉過來
rewrite('deku.side', {
  name: '黑鞭（拘束拉扯）',
  energyCost: 0, cooldownMs: 1600, startupMs: 120, activeMs: 180, recoveryMs: 250,
  damage: 7, knockback: { dir: [0, 0.2, -0.9], base: 9, scaling: 5, hitstunMs: 320 },
  hitbox: { offset: [0, 0.3, 2.7], radius: 1.1, length: 4.6 },
  hooks: {
    onActive(c: SkillContext) {
      c.fx({ kind: 'beam', pos: at(c, 0.3, 0.6), yaw: yawOf(c), length: 5.6, radius: 0.2, color: '#0f172a', ttl: 260 })
      c.fx({ kind: 'beam', pos: at(c, 0.3, 0.6), yaw: yawOf(c), length: 5.6, radius: 0.09, color: '#ef4444', ttl: 260 })
      c.fx({ kind: 'burst', pos: at(c, 0.3, 5.0), color: '#ef4444', ttl: 260, count: 8, speed: 4, size: 0.12 })
    },
  },
})

// 聖路易爆碎風：半月形上踢，同時是升空回場招
// Full Cowl 全身纏電：先小蓄一拍，衝天連踢三下（把人一路帶上天），最後一記聖路易爆碎風踢出強力風壓
rewrite('deku.up', {
  name: '聖路易爆碎風（Full Cowl 衝天連踢）',
  energyCost: 0, cooldownMs: 1100, startupMs: 90, activeMs: 560, recoveryMs: 240,
  damage: 5, knockback: { dir: [0, 1, 0.15], base: 6, scaling: 4, hitstunMs: 220 },
  hitbox: { offset: [0, 1.2, 0.4], radius: 1.55, manual: true },
  hooks: {
    onStart(c: SkillContext) { c.scratch.h = 0 },
    onActive(c: SkillContext) {
      const dir = c.aimX && Math.abs(c.aimX) > 0.3 ? Math.sign(c.aimX) : 0
      c.scratch.dir = dir
      c.setVelocity(dir * 5, 21, 0)
      c.fx({ kind: 'ring', pos: [c.caster.pos[0], c.caster.pos[1] - 0.4, 0], color: '#4ade80', ttl: 320, radius: 2, plane: 'horizontal' })
      c.fx({ kind: 'burst', pos: [c.caster.pos[0], c.caster.pos[1] - 0.3, 0], color: '#bbf7d0', ttl: 380, count: 18, speed: 6, size: 0.14 })
      c.strike()
    },
    onTick(c: SkillContext) {
      if (c.phase !== 'active') return
      c.setVelocity((c.scratch.dir ?? 0) * 5, c.phaseMs < 400 ? 15 : 6, 0) // 一路往上推，最後一踢才收速
      const n: number = c.scratch.h ?? 0
      if (n < 2 && c.phaseMs >= 140 * (n + 1)) { // 第 2、3 踢：多段、把人黏在腳上
        c.scratch.h = n + 1
        c.resetHits()
        c.def.damage = 5
        c.def.knockback = { dir: [0, 1, 0.15], base: 6, scaling: 4, hitstunMs: 220 }
        c.strike()
        c.fx({ kind: 'slash', pos: at(c, 1.1, 0.4), yaw: yawOf(c), color: '#4ade80', ttl: 200, radius: 1.8 })
      }
      if (n === 2 && c.phaseMs >= 420) { // 終結：聖路易爆碎風，強力把人轟上天
        c.scratch.h = 3
        c.resetHits()
        c.def.damage = 11
        c.def.knockback = { dir: [0, 1, 0.25], base: 15, scaling: 16, hitstunMs: 380 }
        c.strike({ offset: [0, 1.4, 0.5], radius: 2.1 })
        c.fx({ kind: 'ring', pos: at(c, 1.3, 0.5), color: '#22c55e', ttl: 360, radius: 2.8, plane: 'vertical' })
        c.fx({ kind: 'burst', pos: at(c, 1.3, 0.5), color: '#dcfce7', ttl: 420, count: 26, speed: 9, size: 0.18 })
        c.fx({ kind: 'slash', pos: at(c, 1.3, 0.5), yaw: yawOf(c), color: '#bbf7d0', ttl: 260, radius: 2.4 })
        c.shake(0.35)
      }
    },
  },
})

// 曼徹斯特爆碎風：沿用原本的下踢，改名對應原作
{
  const d = getSkill('deku.down')
  if (d) d.name = '曼徹斯特爆碎風（戰斧重踢）'
}

// 底特律爆碎風 100%：全力重拳（手臂也會受傷）
rewrite('deku.s2', {
  name: '底特律爆碎風 100%（全力重拳）',
  energyCost: 20, cooldownMs: 2600, startupMs: 380, activeMs: 120, recoveryMs: 420,
  damage: 22, knockback: { dir: [0, 0.45, 1], base: 17, scaling: 19, hitstunMs: 420 },
  hitbox: { offset: [0, 0.2, 1.5], radius: 1.7 },
  hooks: {
    onTick(c: SkillContext) {
      if (c.phase !== 'startup') return
      c.setLocalVelocity(0, null, 0)
      c.scratch.sp = (c.scratch.sp ?? 0) - c.dt * 1000
      if (c.scratch.sp <= 0) { // 綠色雷光纏在手臂上
        c.scratch.sp = 60
        c.fx({ kind: 'burst', pos: at(c, 0.3, 0.6), color: '#4ade80', ttl: 200, count: 3, speed: 3, size: 0.1 })
      }
    },
    onActive(c: SkillContext) {
      c.setLocalVelocity(0, null, 10)
      c.fx({ kind: 'ring', pos: at(c, 0.2, 1.3), color: '#22c55e', ttl: 340, radius: 2.4, plane: 'vertical' })
      c.fx({ kind: 'burst', pos: at(c, 0.2, 1.4), color: '#bbf7d0', ttl: 420, count: 30, speed: 10, size: 0.2 })
      c.fx({ kind: 'beam', pos: at(c, 0.2, 0.8), yaw: yawOf(c), length: 6, radius: 0.5, color: '#4ade80', ttl: 220 })
      c.caster.damage = Math.min(999, c.caster.damage + 4) // 100% 的代價：手臂受傷
      c.shake(0.6)
    },
  },
})

// ================================================================ 爆豪勝己
// 穿甲彈機關槍：三連發貫穿彈
rewrite('bakugo.s1', {
  name: '穿甲彈 AP Shot（機關槍連射）',
  energyCost: 0, cooldownMs: 1300, startupMs: 100, activeMs: 380, recoveryMs: 220,
  damage: 5, knockback: { dir: [0, 0.3, 1], base: 4, scaling: 4, hitstunMs: 200 },
  hooks: {
    onStart(c: SkillContext) { c.scratch.shots = 0 },
    onTick(c: SkillContext) {
      if (c.phase !== 'active') return
      c.setLocalVelocity(0, null, 0)
      const due = Math.min(3, 1 + Math.floor(c.phaseMs / 125))
      while ((c.scratch.shots ?? 0) < due) {
        c.scratch.shots = (c.scratch.shots ?? 0) + 1
        c.resetHits()
        const vy = (c.scratch.shots - 2) * 0.5
        c.spawnProjectile({ pos: at(c, 0.25, 0.9), vel: [c.forward[0] * 32, vy, 0], radius: 0.36, ttlMs: 750, color: '#fde047', pierce: true, maxRange: 15 })
        c.fx({ kind: 'burst', pos: at(c, 0.25, 0.95), color: '#fb923c', ttl: 160, count: 6, speed: 5, size: 0.12 })
        c.fx({ kind: 'ring', pos: at(c, 0.25, 0.95), color: '#fde047', ttl: 160, radius: 0.8, plane: 'vertical' })
        c.shake(0.1)
      }
    },
  },
})

// 閃光彈：強光讓對手短暫麻痺
rewrite('bakugo.s2', {
  name: '閃光彈（強光牽制）',
  energyCost: 15, cooldownMs: 2400, startupMs: 180, activeMs: 90, recoveryMs: 260,
  damage: 4, knockback: { dir: [0, 0.4, 0.5], base: 4, scaling: 3, radial: true, hitstunMs: 260 },
  applyStatus: { kind: 'shock', ms: 900 },
  hitbox: { offset: [0, 0.3, 1.8], radius: 3.2, manual: true },
  hooks: {
    onActive(c: SkillContext) {
      c.strike()
      const p = at(c, 0.4, 1.8)
      c.fx({ kind: 'ring', pos: p, color: '#ffffff', ttl: 360, radius: 4.2, plane: 'vertical' })
      c.fx({ kind: 'burst', pos: p, color: '#ffffff', ttl: 420, count: 44, speed: 12, size: 0.24 })
      c.fx({ kind: 'text', pos: [p[0], p[1] + 1.2, 0], color: '#fef08a', ttl: 700, text: 'FLASH!' })
      c.shake(0.25)
    },
  },
})

// 爆速渦輪：掌心爆破推進（沿用原本的衝刺，改名）
{
  const d = getSkill('bakugo.side')
  if (d) d.name = '爆速渦輪（掌心爆破推進）'
}

// 手腕大砲：蓄力後引爆手套裡的汗水
rewrite('bakugo.down', {
  name: '手腕大砲（蓄力引爆）',
  energyCost: 20, cooldownMs: 3000, startupMs: 300, activeMs: 140, recoveryMs: 480,
  charge: { maxMs: 900, damageMult: [1, 1.8], knockbackMult: [1, 1.5] },
  damage: 17, knockback: { dir: [0, 0.5, 1], base: 15, scaling: 16, hitstunMs: 420 },
  hitbox: { offset: [0, 0.2, 2.2], radius: 2.5, manual: true },
  hooks: {
    onTick(c: SkillContext) {
      if (c.phase !== 'startup') return
      c.setLocalVelocity(0, null, 0)
      c.scratch.sw = (c.scratch.sw ?? 0) - c.dt * 1000
      if (c.scratch.sw <= 0) { // 手套的汗水滋滋作響
        c.scratch.sw = 70
        c.fx({ kind: 'burst', pos: at(c, 0.2, 0.7), color: '#fb923c', ttl: 220, count: 3, speed: 2.5, size: 0.1 })
      }
    },
    onActive(c: SkillContext) {
      c.strike()
      const p = at(c, 0.2, 2.4)
      c.fx({ kind: 'ring', pos: p, color: '#ef4444', ttl: 520, radius: 3.6 })
      c.fx({ kind: 'ring', pos: p, color: '#fde047', ttl: 460, radius: 3.0, plane: 'vertical' })
      c.fx({ kind: 'pillar', pos: p, color: '#f97316', ttl: 520, radius: 1.8 })
      c.fx({ kind: 'burst', pos: p, color: '#f97316', ttl: 640, count: 50, speed: 12, size: 0.24 })
      c.setLocalVelocity(0, null, -7) // 後座力
      c.shake(0.8)
    },
  },
})
