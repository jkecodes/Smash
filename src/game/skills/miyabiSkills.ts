import { getSkill } from './registry'
import { getMechanic } from '../mechanics'
import { runtime } from '../runtime'
import { useGameStore } from '../store'
import { resolveStage } from '../stages'
import type { SkillContext, SkillDef, Vec3 } from '../types'

/**
 * 《絕區零》星見雅（Hoshimi Miyabi）——對空洞特別行動部第六課課長・虛狩（烈霜屬性）
 * 依萌娘百科官方技能組設計：
 *  · 核心被動〈寒炎〉：命中附著「冰焰」並累積「落霜」（上限 6 點＝100%）；再次命中觸發「霜灼・破」爆發
 *  · 特招（s1）強化特殊技：飛雪（向前斬出烈霜劍氣與冰焰花瓣，+2 點落霜）
 *  · 左右＋特招（side）閃避突擊：水鳥・花信風（高速霧藍瞬閃居合突進，+1 點落霜）
 *  · 上＋特招（up）連攜技：春臨（旋轉烈霜升空斬回場，+1 點落霜）
 *  · 技能 2（s2）普通攻擊：霜月（收刀進入「霜月架勢」蓄力，消耗落霜施放三段拔刀居合連斬）
 *  · 大招（ult）終結技：名殘雪（大範圍烈霜亂舞後延遲拔刀終結一擊，並獲得 3 點落霜）
 */
const at = (c: SkillContext, y: number, fwd: number): Vec3 => {
  const w = c.toWorld([0, y, fwd])
  return [c.caster.pos[0] + w[0], c.caster.pos[1] + w[1], 0]
}
const yawOf = (c: SkillContext) => Math.atan2(c.forward[0], c.forward[2])
const FROST = '#22d3ee'
const FLAME = '#38bdf8'
const DEEP = '#0284c7'
const WHITE = '#e0f2fe'

/** 落霜：上限 6 點（每點約 16.7%） */
const addFallenFrost = (c: SkillContext, pts: number) => {
  const m = getMechanic(c.caster.id)
  if (m) m.gauge = Math.min(100, m.gauge + pts * 16.7)
}
const frostPoints = (id: SkillContext['caster']['id']): number => {
  const m = getMechanic(id)
  return m ? Math.floor((m.gauge + 0.5) / 16.7) : 0
}

/** 冰焰標記：目標 id → 到期時間；再次命中可觸發「霜灼・破」 */
const iceFlameMarks = new Map<string, number>()
const applyIceFlame = (c: SkillContext, triggerBreak = false) => {
  const e = c.nearestEnemy()
  if (!e || Math.hypot(e.pos[0] - c.caster.pos[0], e.pos[1] - c.caster.pos[1]) > 10) return
  const had = (iceFlameMarks.get(e.id) ?? 0) > runtime.gameMs
  iceFlameMarks.set(e.id, runtime.gameMs + 6500)
  c.fx({ kind: 'ring', pos: [e.pos[0], e.pos[1] + 0.3, 0], color: FROST, ttl: 420, radius: 1.2, plane: 'vertical' })
  if (had && triggerBreak) {
    // 霜灼・破：消耗冰焰爆發額外烈霜特效與追擊
    iceFlameMarks.delete(e.id)
    c.fx({ kind: 'burst', pos: [e.pos[0], e.pos[1] + 0.5, 0], color: FLAME, ttl: 650, count: 24, speed: 9, size: 0.18 })
    c.fx({ kind: 'ring', pos: [e.pos[0], e.pos[1] + 0.4, 0], color: WHITE, ttl: 520, radius: 2.8, plane: 'vertical' })
    c.shake(0.32)
  }
}

function rewrite(id: string, patch: Partial<SkillDef>) {
  const d = getSkill(id)
  if (!d) return
  Object.assign(d, { charge: undefined, projectile: undefined, chain: undefined, applyStatus: undefined, hitbox: undefined, noAim: undefined, heavyMs: undefined, pinMs: undefined }, patch)
}

// 強化特殊技：飛雪（向前斬出烈霜刀波＋冰焰花瓣，獲得 2 點落霜）
rewrite('miyabi.s1', {
  name: '強化特殊技：飛雪（+2 落霜）',
  energyCost: 0, cooldownMs: 1350, startupMs: 100, activeMs: 140, recoveryMs: 260,
  damage: 9, knockback: { dir: [0, 0.25, 1], base: 9, scaling: 9, hitstunMs: 260 },
  hooks: {
    onActive(c: SkillContext) {
      c.spawnProjectile({ pos: at(c, 0.25, 0.9), vel: [c.forward[0] * 25, 0, 0], radius: 0.62, ttlMs: 650, pierce: true, color: FROST, maxRange: 13 })
      c.fx({ kind: 'slash', pos: at(c, 0.25, 1.1), yaw: yawOf(c), plane: 'vertical', color: FROST, ttl: 280, radius: 2.3 })
      c.fx({ kind: 'slash', pos: at(c, 0.3, 1.3), yaw: yawOf(c), plane: 'horizontal', color: WHITE, ttl: 240, radius: 2.0 })
      c.fx({ kind: 'burst', pos: at(c, 0.25, 1.2), color: FLAME, ttl: 480, count: 14, speed: 5.5, size: 0.15 })
      addFallenFrost(c, 2)
      applyIceFlame(c, false)
    },
  },
})

// 閃避突擊：水鳥・花信風（高速霧藍瞬閃居合突進，獲得 1 點落霜）
rewrite('miyabi.side', {
  name: '水鳥・花信風（高速瞬閃居合）',
  energyCost: 0, cooldownMs: 1450, startupMs: 90, activeMs: 210, recoveryMs: 260,
  damage: 10, knockback: { dir: [0, 0.3, 1], base: 10, scaling: 11, hitstunMs: 280 },
  hitbox: { offset: [0, 0.15, 1.1], radius: 1.65 },
  hooks: {
    onActive(c: SkillContext) {
      c.setLocalVelocity(0, null, 28)
      c.fx({ kind: 'afterimage', pos: [...c.caster.pos], yaw: yawOf(c), color: FROST, ttl: 380 })
      c.fx({ kind: 'beam', pos: at(c, 0.15, 0.6), yaw: yawOf(c), length: 5.2, radius: 0.2, color: WHITE, ttl: 200 })
      c.fx({ kind: 'slash', pos: at(c, 0.2, 1.3), yaw: yawOf(c), plane: 'horizontal', color: FROST, ttl: 260, radius: 2.3 })
      c.fx({ kind: 'burst', pos: [...c.caster.pos], color: FLAME, ttl: 400, count: 12, speed: 5, size: 0.13 })
      addFallenFrost(c, 1)
      applyIceFlame(c, false)
    },
  },
})

// 連攜技：春臨（烈霜斜上升空斬回場，獲得 1 點落霜）
rewrite('miyabi.up', {
  name: '連攜技：春臨（烈霜升空斬）',
  energyCost: 0, cooldownMs: 1350, startupMs: 70, activeMs: 290, recoveryMs: 220,
  damage: 9, knockback: { dir: [0, 0.9, 0.35], base: 10, scaling: 11, hitstunMs: 260 },
  hitbox: { offset: [0, 0.45, 0.75], radius: 1.7 },
  hooks: {
    onStart(c: SkillContext) { c.fx({ kind: 'ring', pos: [...c.caster.pos], color: FROST, ttl: 260, radius: 1.4 }) },
    onActive(c: SkillContext) {
      const st = useGameStore.getState()
      const hx = resolveStage(st.stageId, st.stageForm).half.x
      const px = c.caster.pos[0]
      const out = Math.abs(px) > hx - 1.5
      const dirX = out ? -Math.sign(px) : (c.aimX && Math.abs(c.aimX) > 0.3 ? Math.sign(c.aimX) : c.forward[0] >= 0 ? 1 : -1)
      c.setVelocity(dirX * (out ? 14 : 9), out ? 20 : 19, 0)
      c.fx({ kind: 'afterimage', pos: [...c.caster.pos], yaw: Math.atan2(dirX, 0.001), color: FROST, ttl: 380 })
      c.fx({ kind: 'slash', pos: at(c, 0.5, 0.5), yaw: yawOf(c), plane: 'vertical', tilt: 0.6, color: FLAME, ttl: 300, radius: 2.5 })
      c.fx({ kind: 'burst', pos: [...c.caster.pos], color: WHITE, ttl: 460, count: 16, speed: 6, size: 0.15 })
      addFallenFrost(c, 1)
    },
  },
})

// 普通攻擊：霜月（霜月架勢——依落霜點數消耗 2/4/6 點，施放 1~3 段強力拔刀居合斬＋霜灼・破）
rewrite('miyabi.s2', {
  name: '普通攻擊：霜月（霜月架勢・三段拔刀）',
  energyCost: 0, cooldownMs: 2200, startupMs: 140, activeMs: 420, recoveryMs: 300,
  damage: 10, knockback: { dir: [0, 0.42, 1], base: 11, scaling: 12, hitstunMs: 320 },
  hitbox: { offset: [0, 0.2, 2.2], radius: 2.6, manual: true },
  charge: { maxMs: 950, damageMult: [1, 1.55], knockbackMult: [1, 1.4] },
  hooks: {
    onStart(c: SkillContext) {
      c.scratch.hits = 0
      c.scratch.t = 0
      const pts = frostPoints(c.caster.id)
      // 依落霜點數決定最高拔刀段數（1~3 段，每段消耗 2 點落霜）
      const tier = Math.max(1, Math.min(3, Math.floor(pts / 2) || 1))
      c.scratch.tier = tier
      const m = getMechanic(c.caster.id)
      if (m && pts >= 2) m.gauge = Math.max(0, m.gauge - tier * 2 * 16.7)
      const d = getSkill('miyabi.s2')!
      d.damage = tier === 3 ? 13 : tier === 2 ? 11 : 9
      d.knockback = { dir: [0, 0.45, 1], base: 10 + tier * 2, scaling: 11 + tier * 2, hitstunMs: 280 + tier * 50 }
      c.fx({ kind: 'ring', pos: [...c.caster.pos], color: FROST, ttl: 380, radius: 1.6 + tier * 0.45, plane: 'vertical' })
    },
    onTick(c: SkillContext) {
      if (c.phase === 'startup') { c.setLocalVelocity(0, null, 0); return }
      if (c.phase !== 'active') return
      const tier = (c.scratch.tier as number) || 1
      // 霜月三段拔刀：往前微微踏步同時斬出多層烈霜空間斬擊
      if (c.phaseMs < 140) c.setLocalVelocity(0, null, 12 + tier * 4)
      else c.setLocalVelocity(0, null, 0)
      c.scratch.t = (c.scratch.t ?? 0) - c.dt * 1000
      if (c.scratch.t > 0 || (c.scratch.hits ?? 0) >= tier + 1) return
      c.scratch.t = 85
      const k = (c.scratch.hits = (c.scratch.hits ?? 0) + 1)
      c.resetHits()
      const reach = 1.8 + tier * 0.9
      c.strike({ offset: [0, 0.2, reach], radius: 2.1 + tier * 0.55 })
      if (tier === 3) c.strike({ offset: [0, 0.2, reach + 2.1], radius: 2.3 })
      const pos = at(c, 0.25, reach)
      const ang = yawOf(c) + (k - 1.5) * 0.45
      c.fx({ kind: 'slash', pos, yaw: ang, plane: k % 2 ? 'vertical' : 'horizontal', color: k === tier + 1 ? WHITE : FROST, ttl: 340, radius: 2.6 + tier * 0.7 })
      c.fx({ kind: 'beam', pos: at(c, 0.25, 0.6), yaw: ang, length: 4.5 + tier * 2.2, radius: 0.2 + tier * 0.08, color: k % 2 ? FLAME : WHITE, ttl: 260 })
      c.fx({ kind: 'burst', pos, color: DEEP, ttl: 480, count: 12 + tier * 5, speed: 7, size: 0.16 })
      if (k === tier + 1) {
        applyIceFlame(c, tier >= 2)
        c.shake(0.22 + tier * 0.15)
      }
    },
  },
})

// 終結技：名殘雪（大範圍烈霜亂舞 → 延遲納刀終結一擊，獲得 3 點落霜）
{
  const d = getSkill('miyabi.ult')
  if (d) {
    Object.assign(d, {
      charge: undefined, projectile: undefined, chain: undefined, noAim: undefined, applyStatus: undefined,
      name: '終結技「名殘雪」（+3 落霜）', ultStyle: 'barrage',
      startupMs: 420, activeMs: 2100, recoveryMs: 420,
      damage: 7, knockback: { dir: [0, 0.35, 0.9], base: 9, scaling: 10, radial: true, hitstunMs: 260 },
      hitbox: { offset: [0, 0.2, 0], radius: 6.2, manual: true },
      hooks: {
        onStart(c: SkillContext) {
          c.scratch.t = 0
          c.scratch.n = 0
          addFallenFrost(c, 3)
          const p: Vec3 = [...c.caster.pos]
          c.fx({ kind: 'ring', pos: [p[0], p[1] + 0.5, 0], color: WHITE, ttl: 1600, radius: 5.8, plane: 'vertical' })
          c.fx({ kind: 'ring', pos: [p[0], p[1] + 0.5, 0], color: FROST, ttl: 1800, radius: 4.2, plane: 'vertical' })
        },
        onTick(c: SkillContext) {
          if (c.phase === 'startup') { c.setLocalVelocity(0, null, 0); return }
          if (c.phase !== 'active') return
          c.setLocalVelocity(0, null, 0)
          c.scratch.t = (c.scratch.t ?? 0) - c.dt * 1000
          if (c.scratch.t > 0) return
          c.scratch.t = 150
          const n = (c.scratch.n = (c.scratch.n ?? 0) + 1)
          c.resetHits()
          c.strike()
          const p = c.caster.pos
          const ang = (n * 2.15) % (Math.PI * 2)
          c.fx({ kind: 'beam', pos: [p[0], p[1] + 0.4, 0], yaw: ang, length: 9, radius: 0.2, color: n % 2 ? FROST : WHITE, ttl: 240 })
          c.fx({ kind: 'slash', pos: [p[0] + Math.cos(ang) * 2.6, p[1] + 0.8 + Math.sin(ang) * 1.1, 0], yaw: ang, plane: 'vertical', color: FLAME, ttl: 280, radius: 3.4 })
          c.fx({ kind: 'burst', pos: [p[0], p[1] + 0.5, 0], color: FROST, ttl: 600, count: 16, speed: 8, size: 0.17 })
          c.shake(0.24)
        },
        onEnd(c: SkillContext) {
          // 納刀延遲終結一擊
          c.resetHits()
          c.strike({ offset: [0, 0.2, 0], radius: 7.0 })
          const p: Vec3 = [...c.caster.pos]
          c.fx({ kind: 'ring', pos: p, color: WHITE, ttl: 750, radius: 6.8 })
          c.fx({ kind: 'ring', pos: [p[0], p[1] + 0.4, 0], color: FROST, ttl: 800, radius: 5.5, plane: 'vertical' })
          c.fx({ kind: 'burst', pos: p, color: FLAME, ttl: 950, count: 48, speed: 12, size: 0.22 })
          applyIceFlame(c, true)
          c.shake(0.75)
        },
      },
    } as Partial<SkillDef>)
  }
}
