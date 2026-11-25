import { getSkill } from './registry'
import type { SkillContext, SkillDef, Vec3 } from '../types'

/**
 * 《學園偶像大師》月村手毬（Temari）——超級大巨嬰：愛鬧彆扭、一不順心就大哭，
 * 身邊跟著超人氣的「ちびぬいぐるみ」布偶。寒性體質（怕冷、離不開暖水袋）。
 *  · 特招    你懂什麼！：連喊三句傷人的話（三道越來越大的貫穿音波）
 *  · 側特招  刺蝟蜷縮・翻滾衝撞：縮成帶刺的一團連續撞擊（可多段命中）
 *  · 上特招  暖水袋・蒸氣升空：抱著暖水袋噴出蒸氣往上衝（空中可用 2 次）
 *  · 技能 2  ちびぬいぐるみ出動：同時放出兩隻布偶追著敵人撞
 *  · 下＋特招 放聲大哭：原地大哭鬧脾氣，哭聲震開並濺出眼淚
 *  · 大招    《Luna say maybe》月夜 LIVE：月光下水晶碎片如雨落下，最後一擊爆開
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
const text = (c: SkillContext, t: string, color: string, ttl = 900) =>
  undefined // 技能名稱不再在頭上冒字（參數保留以相容既有呼叫）

// 你懂什麼！炸毛大吼：連喊三句傷人的話（三道貫穿音波，越喊越大聲），喊完會後悔而僵直一下
rewrite('temari.s1', {
  name: '你懂什麼！（炸毛大吼）',
  energyCost: 0, cooldownMs: 1700, startupMs: 120, activeMs: 380, recoveryMs: 380,
  damage: 8, knockback: { dir: [0, 0.3, 1], base: 9, scaling: 9, hitstunMs: 280 },
  hooks: {
    onStart(c: SkillContext) { c.scratch.n = 0 },
    onTick(c: SkillContext) {
      if (c.phase !== 'active') return
      c.setLocalVelocity(0, null, c.phaseMs < 120 ? 0 : -1.5)
      const due = Math.min(3, 1 + Math.floor(c.phaseMs / 130))
      while ((c.scratch.n ?? 0) < due) {
        const i = c.scratch.n ?? 0
        c.scratch.n = i + 1
        c.resetHits()
        const big = 0.8 + i * 0.28
        c.spawnProjectile({ pos: at(c, 0.3, 0.9), vel: [c.forward[0] * (17 + i * 2), 0, 0], radius: big, ttlMs: 620, pierce: true, color: i === 2 ? '#e0f2fe' : '#7dd3fc', maxRange: 8.5 + i })
        c.fx({ kind: 'ring', pos: at(c, 0.3, 1.0), color: '#7dd3fc', ttl: 320, radius: 1.6 + i * 0.5, plane: 'vertical' })
        c.fx({ kind: 'burst', pos: at(c, 0.3, 0.9), color: '#bae6fd', ttl: 300, count: 10 + i * 4, speed: 7, size: 0.1 })
        c.shake(0.12 + i * 0.06)
      }
    },
  },
})

// 刺蝟蜷縮・翻滾衝撞：縮成一團，帶刺連續撞擊（滾動期間可多段命中）
rewrite('temari.side', {
  name: '刺蝟蜷縮・翻滾衝撞',
  energyCost: 0, cooldownMs: 1600, startupMs: 80, activeMs: 440, recoveryMs: 240,
  damage: 6, knockback: { dir: [0, 0.45, 1], base: 9, scaling: 10, hitstunMs: 280 },
  hitbox: { offset: [0, 0, 0.6], radius: 1.35 },
  hooks: {
    onActive(c: SkillContext) { c.scratch.h = 0; text(c, '🦔', '#7dd3fc', 700) },
    onTick(c: SkillContext) {
      if (c.phase !== 'active') return
      c.setLocalVelocity(0, null, 18)
      c.scratch.h = (c.scratch.h ?? 0) - c.dt * 1000
      if (c.scratch.h <= 0) { c.scratch.h = 130; c.resetHits() } // 每 130ms 可再次命中同一人
      c.scratch.t = (c.scratch.t ?? 0) - c.dt * 1000
      if (c.scratch.t <= 0) {
        c.scratch.t = 60
        c.fx({ kind: 'burst', pos: [...c.caster.pos], color: '#4fa0ce', ttl: 220, count: 6, speed: 5, size: 0.1 })
      }
    },
  },
})

// 上＋特招：暖水袋蒸氣升空（寒性體質，抱著暖水袋噴出蒸氣往上衝；空中可連用 2 次）
rewrite('temari.up', {
  name: '暖水袋・蒸氣升空（怕冷跳）',
  energyCost: 0, cooldownMs: 1400, startupMs: 70, activeMs: 300, recoveryMs: 220,
  damage: 7, knockback: { dir: [0, 1, 0.2], base: 9, scaling: 10, hitstunMs: 260 },
  hitbox: { offset: [0, 0.7, 0.4], radius: 1.6 },
  hooks: {
    onStart(c: SkillContext) { c.fx({ kind: 'ring', pos: [...c.caster.pos], color: '#fda4af', ttl: 260, radius: 1.3 }) },
    onActive(c: SkillContext) {
      const dir = c.aimX && Math.abs(c.aimX) > 0.3 ? Math.sign(c.aimX) : 0
      c.setVelocity(dir * 7, 18, 0)
      c.fx({ kind: 'burst', pos: [...c.caster.pos], color: '#fecdd3', ttl: 520, count: 18, speed: 5, size: 0.18 })
      c.fx({ kind: 'pillar', pos: [c.caster.pos[0], c.caster.pos[1] - 0.2, 0], color: '#fda4af', ttl: 320, radius: 0.7 })
    },
    onTick(c: SkillContext) {
      if (c.phase === 'active' && Math.random() < 0.6) c.fx({ kind: 'burst', pos: [...c.caster.pos], color: '#ffe4e6', ttl: 360, count: 2, speed: 1.5, size: 0.14 })
    },
  },
})

// ちびぬいぐるみ出動：同時放出兩隻布偶
rewrite('temari.s2', {
  name: 'ちびぬいぐるみ出動（布偶追擊）',
  energyCost: 0, cooldownMs: 3200, startupMs: 130, activeMs: 100, recoveryMs: 300,
  damage: 0, knockback: { dir: [0, 0, 0], base: 0, scaling: 0 },
  hooks: {
    onActive(c: SkillContext) {
      text(c, '🧸 ちび！', '#5eead4')
      c.spawnSummon({ kind: 'plush', behavior: 'chase', durationMs: 9000, fireIntervalMs: 650, damage: 8, kbBase: 8, kbScaling: 9, speed: 10, radius: 0.55, color: '#2dd4bf', offset: [0, 0.2, 1.0] })
      c.spawnSummon({ kind: 'plush', behavior: 'chase', durationMs: 9000, fireIntervalMs: 650, damage: 8, kbBase: 8, kbScaling: 9, speed: 8, radius: 0.55, color: '#5eead4', offset: [0, 1.0, -0.6] })
      c.fx({ kind: 'burst', pos: at(c, 0.3, 1.0), color: '#99f6e4', ttl: 420, count: 14, speed: 4, size: 0.12 })
    },
  },
})

// 放聲大哭：原地鬧脾氣，連續哭聲震開，並濺出眼淚
rewrite('temari.down', {
  name: '放聲大哭（巨嬰發作）',
  energyCost: 0, cooldownMs: 2600, startupMs: 140, activeMs: 760, recoveryMs: 300,
  damage: 6, knockback: { dir: [0, 0.5, 1], base: 9, scaling: 9, radial: true, hitstunMs: 300 },
  hitbox: { offset: [0, 0.1, 0], radius: 2.8, manual: true },
  hooks: {
    onStart(c: SkillContext) { c.scratch.t = 0; text(c, '😭 嗚哇啊啊！', '#7dd3fc', 1100) },
    onTick(c: SkillContext) {
      if (c.phase === 'startup') { c.setLocalVelocity(0, null, 0); return }
      if (c.phase !== 'active') return
      c.setLocalVelocity(0, null, 0)
      c.scratch.t = (c.scratch.t ?? 0) - c.dt * 1000
      if (c.scratch.t > 0) return
      c.scratch.t = 190
      c.resetHits()
      c.strike()
      const p: Vec3 = [...c.caster.pos]
      for (const a of [-0.9, -0.45, 0.45, 0.9]) { // 眼淚往四周飛濺
        c.spawnProjectile({ pos: [p[0], p[1] + 0.5, 0], vel: [c.forward[0] * 9 * Math.cos(a) + Math.sin(a) * 2, 8 + Math.sin(a) * 4, 0], radius: 0.26, ttlMs: 900, pierce: false, color: '#bae6fd', gravity: 1.2, maxRange: 9 })
      }
      c.fx({ kind: 'ring', pos: p, color: '#7dd3fc', ttl: 380, radius: 2.8 })
      c.fx({ kind: 'burst', pos: [p[0], p[1] + 0.4, 0], color: '#bae6fd', ttl: 420, count: 14, speed: 6, size: 0.1 })
      c.shake(0.15)
    },
  },
})

// 大招：《Luna say maybe》——月夜水晶雨
{
  const d = getSkill('temari.ult')
  if (d) {
    Object.assign(d, {
      charge: undefined, projectile: undefined, chain: undefined, noAim: undefined, applyStatus: undefined,
      name: '《Luna say maybe》月夜 LIVE！', ultStyle: 'barrage',
      startupMs: 450, activeMs: 3200, recoveryMs: 460,
      damage: 6, knockback: { dir: [0, -0.2, 0.7], base: 8, scaling: 8, radial: true, hitstunMs: 260 },
      hitbox: { offset: [0, 0.1, 0], radius: 5.5, manual: true },
      hooks: {
        onStart(c: SkillContext) {
          text(c, '🌙 Luna say maybe', '#99f6e4', 1500)
          const p: Vec3 = [...c.caster.pos]
          c.fx({ kind: 'ring', pos: [p[0], p[1] + 2.5, 0], color: '#5eead4', ttl: 900, radius: 4.5, plane: 'vertical' })
          c.fx({ kind: 'ring', pos: [p[0], p[1] + 2.5, 0], color: '#e0f2fe', ttl: 900, radius: 3.0, plane: 'vertical' })
        },
        onTick(c: SkillContext) {
          if (c.phase === 'startup') { c.setLocalVelocity(0, null, 0); return }
          if (c.phase !== 'active') return
          c.setLocalVelocity(0, null, 0)
          c.scratch.t = (c.scratch.t ?? 0) - c.dt * 1000
          if (c.scratch.t > 0) return
          c.scratch.t = 55
          const COL = ['#5eead4', '#f9a8d4', '#c4b5fd', '#99f6e4']
          for (let k = 0; k < 3; k++) { // 月光下落下的彩色水晶碎片
            const x = c.caster.pos[0] + (Math.random() * 2 - 1) * 11
            c.spawnProjectile({
              pos: [x, c.caster.pos[1] + 8 + Math.random() * 2, 0], vel: [(Math.random() - 0.5) * 3, -(13 + Math.random() * 6), 0],
              radius: 0.38, ttlMs: 1200, pierce: false, color: COL[Math.floor(Math.random() * COL.length)], maxRange: 16,
            })
          }
        },
        onEnd(c: SkillContext) {
          // 最後一段副歌：以自己為中心爆開
          c.resetHits()
          c.strike()
          const p: Vec3 = [...c.caster.pos]
          c.fx({ kind: 'ring', pos: p, color: '#e0f2fe', ttl: 700, radius: 5.5 })
          c.fx({ kind: 'burst', pos: p, color: '#99f6e4', ttl: 900, count: 40, speed: 11, size: 0.2 })
          c.shake(0.6)
        },
      },
    } as Partial<SkillDef>)
  }
}
