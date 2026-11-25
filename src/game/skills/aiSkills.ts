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

// ================================================================ ChatGPT（全面強化版）
// 逐字串流：9 顆高速微追蹤 Token 彈幕，最後一顆附帶爆裂終結！
rewrite('chatgpt.s1', {
  name: '串流回答（9連高速追蹤 Token 彈幕）',
  energyCost: 0, cooldownMs: 1050, startupMs: 75, activeMs: 560, recoveryMs: 170,
  damage: 4.6, knockback: { dir: [0, 0.35, 1], base: 5.5, scaling: 5.5, hitstunMs: 220 },
  hooks: {
    onStart(c: SkillContext) { c.scratch.n = 0 },
    onTick(c: SkillContext) {
      if (c.phase !== 'active') return
      const due = Math.min(9, 1 + Math.floor(c.phaseMs / 62))
      while ((c.scratch.n ?? 0) < due) {
        const i = (c.scratch.n = (c.scratch.n ?? 0) + 1)
        const isLast = i === 9
        c.resetHits()
        const vy = Math.sin(i * 1.35) * 1.4
        c.spawnProjectile({
          pos: at(c, 0.3 + Math.sin(i) * 0.18, 0.85),
          vel: [c.forward[0] * (isLast ? 27 : 24.5), vy, 0],
          radius: isLast ? 0.54 : 0.42,
          ttlMs: 1000,
          color: isLast ? '#10b981' : '#fafafa',
          pierce: false,
          homing: 2.4,
          explodeRadius: isLast ? 2.2 : 0,
          dmgMult: isLast ? 1.85 : 1,
          kbMult: isLast ? 1.9 : 1,
          maxRange: 17,
        })
        c.fx({ kind: 'text', pos: at(c, 0.9, 0.9 + i * 0.2), color: isLast ? '#34d399' : '#e5e7eb', ttl: 550, text: LETTERS[Math.floor(Math.random() * LETTERS.length)] })
        c.fx({ kind: 'burst', pos: at(c, 0.3, 0.9), color: isLast ? '#10b981' : '#e5e7eb', ttl: 160, count: isLast ? 10 : 4, speed: 5, size: 0.11 })
      }
    },
  },
})
// Deep Research 側特招：高速突進＋三連追蹤資料彈
rewrite('chatgpt.side', {
  name: 'Deep Research（高速突進＋三連搜尋彈）',
  energyCost: 0, cooldownMs: 1200, startupMs: 70, activeMs: 250, recoveryMs: 180,
  hitbox: { offset: [0, 0.2, 0.7], radius: 1.35 },
  damage: 11.5, knockback: { dir: [0, 0.45, 1], base: 12.5, scaling: 13.5 },
  hooks: {
    onActive(c: SkillContext) {
      c.setVelocity(c.forward[0] * 23, 2.0, 0)
      for (const vy of [-2.0, 0, 2.0]) {
        c.spawnProjectile({
          pos: at(c, 0.25, 0.9),
          vel: [c.forward[0] * 21, vy, 0],
          radius: 0.38,
          ttlMs: 950,
          color: '#10b981',
          homing: 2.2,
          maxRange: 15,
          dmgMult: 0.65,
        })
      }
      c.fx({ kind: 'ring', pos: [...c.caster.pos], color: '#10b981', ttl: 260, radius: 1.6, plane: 'vertical' })
    },
    onTick(c: SkillContext) {
      if (c.phase === 'active') c.setLocalVelocity(0, null, 20)
    },
  },
})
// 重新生成：大幅回血 22%、淨化異常、0.7 秒無敵＋大範圍擊退震波！
rewrite('chatgpt.s2', {
  name: '重新生成（回血22%・淨化・無敵震波）',
  energyCost: 0, cooldownMs: 4200, startupMs: 110, activeMs: 110, recoveryMs: 210,
  hitbox: { offset: [0, 0.2, 0], radius: 3.4 },
  damage: 12, knockback: { dir: [0, 0.65, 1], base: 13.5, scaling: 14, radial: true },
  hooks: {
    onActive(c: SkillContext) {
      const f = c.caster
      f.damage = Math.max(0, f.damage - 22)
      f.statusKind = null
      f.statusMs = 0
      c.setInvulnerable(700)
      c.fx({ kind: 'ring', pos: [...f.pos], color: '#10b981', ttl: 520, radius: 3.4, plane: 'vertical' })
      c.fx({ kind: 'ring', pos: [...f.pos], color: '#fafafa', ttl: 420, radius: 2.6 })
      c.fx({ kind: 'burst', pos: [...f.pos], color: '#34d399', ttl: 560, count: 28, speed: 7.5, size: 0.17 })
      c.fx({ kind: 'text', pos: [f.pos[0], f.pos[1] + 1.5, 0], color: '#34d399', ttl: 900, text: '↻ 重新生成 -22%' })
      c.shake(0.38)
    },
  },
})

// ================================================================ Claude（全面強化版）
// 深思光束：無需長時間卡住蓄力，瞬發超長 14m 貫穿琥珀光束＋尾端爆裂衝擊！（也確保按住特招能順暢觸發延伸思考 s2）
rewrite('claude.s1', {
  name: '「深思」超貫穿光束（14m 瞬發雷射＋爆裂）',
  energyCost: 0, cooldownMs: 920, startupMs: 80, activeMs: 180, recoveryMs: 185,
  damage: 15.5, knockback: { dir: [0, 0.4, 1], base: 14.5, scaling: 15.5, hitstunMs: 360 },
  hooks: {
    onActive(c: SkillContext) {
      const len = 14
      c.strike({ offset: [0, 0.3, 0.8 + len * 0.5], radius: 1.35, length: len })
      c.fx({ kind: 'beam', pos: at(c, 0.3, 0.7), yaw: yawOf(c), length: len, radius: 0.52, color: '#d97757', ttl: 280 })
      c.fx({ kind: 'beam', pos: at(c, 0.3, 0.7), yaw: yawOf(c), length: len, radius: 0.22, color: '#fff7ed', ttl: 280 })
      c.fx({ kind: 'burst', pos: at(c, 0.3, 0.8 + len), color: '#fdba74', ttl: 420, count: 22, speed: 8.5, size: 0.2 })
      c.fx({ kind: 'ring', pos: at(c, 0.3, 0.9), color: '#fdba74', ttl: 260, radius: 1.6, plane: 'vertical' })
      c.shake(0.38)
    },
  },
})
// Artifact 側特招：高速代碼構建突進＋雙發追蹤爆裂方塊！
rewrite('claude.side', {
  name: 'Artifact 代碼突進（衝刺＋追蹤爆裂星芒）',
  energyCost: 0, cooldownMs: 1180, startupMs: 70, activeMs: 240, recoveryMs: 175,
  hitbox: { offset: [0, 0.2, 0.7], radius: 1.4 },
  damage: 12.5, knockback: { dir: [0, 0.45, 1], base: 13.5, scaling: 14 },
  hooks: {
    onActive(c: SkillContext) {
      c.setVelocity(c.forward[0] * 24, 2.2, 0)
      for (const vy of [-1.8, 2.2]) {
        c.spawnProjectile({
          pos: at(c, 0.3, 0.85),
          vel: [c.forward[0] * 19.5, vy, 0],
          radius: 0.44,
          ttlMs: 1100,
          color: '#d97757',
          homing: 3.0,
          explodeRadius: 1.85,
          maxRange: 16,
          dmgMult: 0.72,
        })
      }
      c.fx({ kind: 'ring', pos: [...c.caster.pos], color: '#fdba74', ttl: 260, radius: 1.7, plane: 'vertical' })
    },
    onTick(c: SkillContext) {
      if (c.phase === 'active') c.setLocalVelocity(0, null, 21)
    },
  },
})
// 延伸思考：超大範圍時間減速＋高持續傷害＋近身震退＋回血 8%！
rewrite('claude.s2', {
  name: '延伸思考（超廣域時間減速・震退＋回血）',
  energyCost: 0, cooldownMs: 2800, startupMs: 105, activeMs: 110, recoveryMs: 190,
  hitbox: { offset: [0, 0.2, 0], radius: 3.6 },
  damage: 11.5, knockback: { dir: [0, 0.6, 1], base: 12.5, scaling: 13, radial: true },
  hooks: {
    onActive(c: SkillContext) {
      c.caster.damage = Math.max(0, c.caster.damage - 8)
      const pos: Vec3 = [c.caster.pos[0], Math.max(0, c.caster.pos[1] - 0.35), 0]
      c.spawnZone(pos, { radius: 6.2, durationMs: 4800, slowFactor: 0.22, color: '#d97757', damagePerSec: 12.5, pull: 8 })
      c.fx({ kind: 'ring', pos, color: '#fdba74', ttl: 620, radius: 6.0 })
      c.fx({ kind: 'ring', pos: [...c.caster.pos], color: '#d97757', ttl: 520, radius: 3.8, plane: 'vertical' })
      c.fx({ kind: 'text', pos: [c.caster.pos[0], c.caster.pos[1] + 1.5, 0], color: '#fdba74', ttl: 1000, text: '✦ 延伸思考' })
      c.shake(0.35)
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
