import { getSkill } from './registry'
import type { SkillContext, SkillDef, Vec3 } from '../types'

/**
 * AI 角色（ChatGPT／Claude／Gemini／Grok）：特招 1 與技能 2 各有一個「看了就知道是誰」的專屬機制，不再套用通用的發射彈／領域模板。
 *
 *  ChatGPT  特招：逐字串流——一個字一個字吐出來的連續彈幕（飄出文字）；技能 2：重新生成——自己減傷、清除異常並短暫無敵。
 *  Claude   特招：深思光束——按住蓄力，想得越久光束越長越痛；技能 2：延伸思考——大範圍時間減速領域（對手變慢）。
 *  Gemini   特招：雙子星——上下兩顆星交叉飛行；技能 2：多模態——文字／圖像／音訊／影片四色追蹤彈。
 *  Grok     特招：不設限散彈——一把爆炸散彈（近距離最痛）；技能 2：即時推文狙擊——鎖定追蹤的高傷害狙擊。
 */
const yawOf = (c: SkillContext) => Math.atan2(c.forward[0], c.forward[2])
const at = (c: SkillContext, y: number, fwd: number): Vec3 => {
  const w = c.toWorld([0, y, fwd])
  return [c.caster.pos[0] + w[0], c.caster.pos[1] + w[1], 0]
}
function rewrite(id: string, patch: Partial<SkillDef>) {
  const d = getSkill(id)
  if (!d) return
  Object.assign(d, { charge: undefined, projectile: undefined, chain: undefined, applyStatus: undefined, hitbox: undefined, noAim: undefined }, patch)
}
const LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789{}<>/_'

// ================================================================ ChatGPT
// 逐字串流：7 個字，一個一個吐出來，每個字是一顆小彈
rewrite('chatgpt.s1', {
  name: '串流回答（逐字吐出彈幕）',
  energyCost: 0, cooldownMs: 1300, startupMs: 90, activeMs: 620, recoveryMs: 200,
  damage: 3.4, knockback: { dir: [0, 0.3, 1], base: 4, scaling: 4, hitstunMs: 200 },
  hooks: {
    onStart(c: SkillContext) { c.scratch.n = 0 },
    onTick(c: SkillContext) {
      if (c.phase !== 'active') return
      c.setLocalVelocity(0, null, 0)
      const due = Math.min(7, 1 + Math.floor(c.phaseMs / 85))
      while ((c.scratch.n ?? 0) < due) {
        const i = (c.scratch.n = (c.scratch.n ?? 0) + 1)
        c.resetHits()
        const vy = Math.sin(i * 1.3) * 1.2
        c.spawnProjectile({ pos: at(c, 0.3 + Math.sin(i) * 0.2, 0.8), vel: [c.forward[0] * 21, vy, 0], radius: 0.4, ttlMs: 900, color: '#fafafa', pierce: false, maxRange: 14 })
        c.fx({ kind: 'text', pos: at(c, 0.9, 0.9 + i * 0.25), color: '#e5e7eb', ttl: 600, text: LETTERS[Math.floor(Math.random() * LETTERS.length)] })
        c.fx({ kind: 'burst', pos: at(c, 0.3, 0.9), color: '#e5e7eb', ttl: 160, count: 4, speed: 4, size: 0.1 })
      }
    },
  },
})
// 重新生成：自己減傷、清除異常、短暫無敵
rewrite('chatgpt.s2', {
  name: '重新生成（減傷・淨化・短暫無敵）',
  energyCost: 25, cooldownMs: 6000, startupMs: 160, activeMs: 80, recoveryMs: 280,
  damage: 0, knockback: { dir: [0, 0, 0], base: 0, scaling: 0 },
  hooks: {
    onActive(c: SkillContext) {
      const f = c.caster
      f.damage = Math.max(0, f.damage - 15)
      f.statusKind = null
      f.statusMs = 0
      c.setInvulnerable(500)
      c.fx({ kind: 'ring', pos: [...f.pos], color: '#fafafa', ttl: 500, radius: 2.6, plane: 'vertical' })
      c.fx({ kind: 'burst', pos: [...f.pos], color: '#e5e7eb', ttl: 600, count: 26, speed: 6, size: 0.16 })
      c.fx({ kind: 'text', pos: [f.pos[0], f.pos[1] + 1.4, 0], color: '#fafafa', ttl: 900, text: '↻ 重新生成' })
    },
  },
})

// ================================================================ Claude
// 深思光束：按住越久，光束越長越痛
rewrite('claude.s1', {
  name: '「深思」光束（按住思考・越久越強）',
  energyCost: 0, cooldownMs: 1500, startupMs: 120, activeMs: 160, recoveryMs: 260,
  charge: { maxMs: 1200, damageMult: [1, 2.3], knockbackMult: [1, 1.8] },
  damage: 9, knockback: { dir: [0, 0.35, 1], base: 9, scaling: 10, hitstunMs: 300 },
  hooks: {
    onTick(c: SkillContext) {
      if (c.phase !== 'startup') return
      c.setLocalVelocity(0, null, 0)
      c.scratch.k = (c.scratch.k ?? 0) - c.dt * 1000
      if (c.scratch.k <= 0) {
        c.scratch.k = 120
        c.fx({ kind: 'text', pos: at(c, 1.3, 0.2), color: '#fdba74', ttl: 500, text: '…' })
        c.fx({ kind: 'burst', pos: at(c, 0.3, 0.8), color: '#d97757', ttl: 220, count: 2 + Math.round(c.chargeRatio * 6), speed: 3, size: 0.1 })
      }
    },
    onActive(c: SkillContext) {
      const r = c.chargeRatio
      const len = 5 + r * 9
      c.strike({ offset: [0, 0.3, 0.9 + len * 0.5], radius: 0.7 + r * 0.7, length: len })
      c.fx({ kind: 'beam', pos: at(c, 0.3, 0.7), yaw: yawOf(c), length: len, radius: 0.25 + r * 0.45, color: '#d97757', ttl: 260 })
      c.fx({ kind: 'beam', pos: at(c, 0.3, 0.7), yaw: yawOf(c), length: len, radius: 0.1 + r * 0.2, color: '#fff7ed', ttl: 260 })
      c.fx({ kind: 'burst', pos: at(c, 0.3, 0.8 + len), color: '#fdba74', ttl: 400, count: 10 + Math.round(r * 20), speed: 7, size: 0.18 })
      c.shake(0.15 + r * 0.4)
    },
  },
})
// 延伸思考：大範圍減速領域
rewrite('claude.s2', {
  name: '延伸思考（時間減速領域）',
  energyCost: 20, cooldownMs: 4200, startupMs: 160, activeMs: 80, recoveryMs: 260,
  damage: 0, knockback: { dir: [0, 0, 0], base: 0, scaling: 0 },
  hooks: {
    onActive(c: SkillContext) {
      const pos: Vec3 = [c.caster.pos[0], Math.max(0, c.caster.pos[1] - 0.35), 0]
      c.spawnZone(pos, { radius: 4.8, durationMs: 3600, slowFactor: 0.28, color: '#d97757', damagePerSec: 0 })
      c.fx({ kind: 'ring', pos, color: '#fdba74', ttl: 600, radius: 4.8 })
      c.fx({ kind: 'ring', pos: [...c.caster.pos], color: '#d97757', ttl: 520, radius: 3.4, plane: 'vertical' })
      c.fx({ kind: 'text', pos: [c.caster.pos[0], c.caster.pos[1] + 1.4, 0], color: '#fdba74', ttl: 1000, text: '思考中……' })
    },
  },
})

// ================================================================ Gemini
// 雙子星：上下兩顆星交叉
rewrite('gemini.s1', {
  name: '雙子星彈（兩顆星交叉爆裂）',
  energyCost: 0, cooldownMs: 1300, startupMs: 120, activeMs: 60, recoveryMs: 230,
  damage: 8, knockback: { dir: [0, 0.45, 1], base: 9, scaling: 9, hitstunMs: 260 },
  hooks: {
    onActive(c: SkillContext) {
      const v = c.forward[0] * 15
      c.spawnProjectile({ pos: at(c, 1.4, 0.8), vel: [v, -3.6, 0], radius: 0.5, ttlMs: 1300, color: '#a78bfa', explodeRadius: 1.9 })
      c.spawnProjectile({ pos: at(c, -0.7, 0.8), vel: [v, 3.2, 0], radius: 0.5, ttlMs: 1300, color: '#60a5fa', explodeRadius: 1.9 })
      c.fx({ kind: 'burst', pos: at(c, 0.4, 0.9), color: '#c7d2fe', ttl: 240, count: 14, speed: 6, size: 0.14 })
    },
  },
})
// 多模態：文字／圖像／音訊／影片四色追蹤彈
rewrite('gemini.s2', {
  name: '多模態（四色追蹤彈）',
  energyCost: 20, cooldownMs: 3000, startupMs: 200, activeMs: 80, recoveryMs: 300,
  damage: 5, knockback: { dir: [0, 0.4, 1], base: 6, scaling: 6, hitstunMs: 240 },
  hooks: {
    onActive(c: SkillContext) {
      const cols = ['#4285f4', '#ea4335', '#fbbc04', '#34a853']
      cols.forEach((col, i) => {
        c.resetHits()
        const a = (i - 1.5) * 0.45
        c.spawnProjectile({ pos: at(c, 0.6, 0.4), vel: [c.forward[0] * 13 * Math.cos(a), 13 * Math.sin(a) + 2, 0], radius: 0.38, ttlMs: 1600, color: col, homing: 3.6, maxRange: 16 })
      })
      c.fx({ kind: 'ring', pos: at(c, 0.6, 0.6), color: '#a5b4fc', ttl: 320, radius: 1.8, plane: 'vertical' })
    },
  },
})

// ================================================================ Grok
// 不設限散彈：一把近距離最痛的爆炸散彈
rewrite('grok.s1', {
  name: '「不設限」散彈（近距離最痛）',
  energyCost: 0, cooldownMs: 1500, startupMs: 130, activeMs: 70, recoveryMs: 280,
  damage: 5, knockback: { dir: [0, 0.45, 1], base: 6, scaling: 6, hitstunMs: 240 },
  hooks: {
    onActive(c: SkillContext) {
      for (let i = 0; i < 6; i++) {
        c.resetHits()
        const a = (i - 2.5) * 0.17 + (Math.random() - 0.5) * 0.08
        c.spawnProjectile({ pos: at(c, 0.25, 0.9), vel: [c.forward[0] * 22 * Math.cos(a), 22 * Math.sin(a), 0], radius: 0.34, ttlMs: 500, color: '#e5e7eb', explodeRadius: 1.2, maxRange: 7 })
      }
      c.fx({ kind: 'burst', pos: at(c, 0.25, 1.0), color: '#f4f4f5', ttl: 260, count: 22, speed: 9, size: 0.14 })
      c.fx({ kind: 'text', pos: at(c, 1.1, 0.8), color: '#f4f4f5', ttl: 600, text: 'NO FILTER' })
      c.setLocalVelocity(0, null, -5) // 後座力
      c.shake(0.3)
    },
  },
})
// 即時推文狙擊：鎖定追蹤的高傷害狙擊
rewrite('grok.s2', {
  name: '即時推文狙擊（鎖定追蹤）',
  energyCost: 20, cooldownMs: 3200, startupMs: 280, activeMs: 70, recoveryMs: 320,
  damage: 15, knockback: { dir: [0, 0.4, 1], base: 12, scaling: 12, hitstunMs: 340 },
  hooks: {
    onTick(c: SkillContext) {
      if (c.phase !== 'startup') return
      c.setLocalVelocity(0, null, 0)
      const e = c.nearestEnemy()
      if (e) c.fx({ kind: 'ring', pos: [e.pos[0], e.pos[1], 0], color: '#f4f4f5', ttl: 120, radius: 0.9 + (1 - c.phaseMs / 280) * 0.8, plane: 'vertical' }) // 瞄準圈
    },
    onActive(c: SkillContext) {
      c.spawnProjectile({ pos: at(c, 0.3, 0.9), vel: [c.forward[0] * 34, 0, 0], radius: 0.5, ttlMs: 1400, color: '#fafafa', pierce: false, homing: 5.5, maxRange: 26, explodeRadius: 1.6 })
      c.fx({ kind: 'beam', pos: at(c, 0.3, 0.7), yaw: yawOf(c), length: 3, radius: 0.12, color: '#fafafa', ttl: 140 })
      c.fx({ kind: 'text', pos: at(c, 1.1, 0.8), color: '#e5e7eb', ttl: 600, text: '@grok 發佈' })
      c.shake(0.2)
    },
  },
})
