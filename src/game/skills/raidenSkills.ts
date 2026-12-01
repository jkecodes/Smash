import { getSkill, registerSkill } from './registry'
import { raidenBlade, raidenEye } from '../tortleBridge'
import type { SkillContext, SkillDef, Vec3 } from '../types'

/**
 * 《原神》雷電將軍（Raiden Shogun）——稻妻的雷神。萌百頁面沒有可操作角色的技能，
 * 這裡依參考截圖（紫色雷雲、頭上浮著雷眼與紫色光珠環、從胸口抽出太刀）與遊戲內常見招式名設計（非萌百資料）：
 *  · 特招  雷光斬：薙刀一揮，紫電斬擊波貫穿前方
 *  · 左右＋特招  雷速突刺：雷光裹身直線突刺
 *  · 技能 2  神變・惡曜開眼：頭上浮出雷眼（光珠環），對最近的敵人連續降下落雷
 *  · 大招  奧義・夢想真說（無想之一太刀）：身後浮出惡曜之眼聚氣拔刀，揮出貫穿全場的巨大紫電一刀劈裂空間，隨後進入夢想一心狀態
 */
const at = (c: SkillContext, y: number, fwd: number): Vec3 => {
  const w = c.toWorld([0, y, fwd])
  return [c.caster.pos[0] + w[0], c.caster.pos[1] + w[1], 0]
}
const yawOf = (c: SkillContext) => Math.atan2(c.forward[0], c.forward[2])
const text = (c: SkillContext, t: string, color: string, ttl = 900) =>
  undefined // 技能名稱不再在頭上冒字（參數保留以相容既有呼叫）
const VIO = '#a855f7', LIGHT = '#e9d5ff', GOLD = '#fde68a'

function rewrite(id: string, patch: Partial<SkillDef>) {
  const d = getSkill(id)
  if (!d) return
  Object.assign(d, { charge: undefined, projectile: undefined, chain: undefined, applyStatus: undefined, hitbox: undefined, noAim: undefined, heavyMs: undefined, pinMs: undefined }, patch)
}
/** 雷眼：身後一圈大紫環（環上有光珠），頂端是雷眼，左右各一枚巴紋寶珠（對應「神變・惡曜開眼」的立繪） */
export function eyeFx(c: SkillContext, ttl: number) {
  const p = c.caster.pos
  const cy = p[1] + 0.5
  c.fx({ kind: 'ring', pos: [p[0], cy, 0], color: VIO, ttl, radius: 2.6, plane: 'vertical' })
  c.fx({ kind: 'ring', pos: [p[0], cy, 0], color: LIGHT, ttl, radius: 2.45, plane: 'vertical' })
  for (let i = 0; i < 10; i++) { // 環上的光珠
    const a = (i / 10) * Math.PI * 2
    c.fx({ kind: 'burst', pos: [p[0] + Math.sin(a) * 2.6, cy + Math.cos(a) * 2.6, 0], color: i % 2 ? LIGHT : VIO, ttl: ttl * 0.7, count: 2, speed: 0.6, size: 0.13 })
  }
  c.fx({ kind: 'burst', pos: [p[0], cy + 2.6, 0], color: GOLD, ttl: ttl * 0.8, count: 9, speed: 1.2, size: 0.2 }) // 頂端的雷眼
  for (const s of [-1, 1]) c.fx({ kind: 'burst', pos: [p[0] + s * 2.6, cy, 0], color: '#c084fc', ttl: ttl * 0.8, count: 7, speed: 1, size: 0.22 }) // 左右寶珠
}
/** 一道紫電落雷（含判定彈體與雷柱） */
function bolt(c: SkillContext, x: number, y: number) {
  c.fx({ kind: 'pillar', pos: [x, y, 0], color: LIGHT, ttl: 320, radius: 0.9 })
  c.fx({ kind: 'burst', pos: [x, y + 0.2, 0], color: VIO, ttl: 380, count: 12, speed: 6, size: 0.16 })
  c.spawnProjectile({ pos: [x, y + 6, 0], vel: [0, -36, 0], radius: 0.9, ttlMs: 420, pierce: false, color: LIGHT, maxRange: 9 })
}

rewrite('raiden.s1', {
  name: '雷光斬（紫電薙刀波）',
  energyCost: 0, cooldownMs: 1200, startupMs: 120, activeMs: 100, recoveryMs: 280,
  damage: 9, knockback: { dir: [0, 0.25, 1], base: 9, scaling: 10, hitstunMs: 280 },
  applyStatus: { kind: 'shock', ms: 900 },
  hooks: {
    onActive(c: SkillContext) {
      const eyeOn = (raidenEye[c.caster.id] ?? 0) > 0
      c.spawnProjectile({
        pos: at(c, 0.2, 0.9),
        vel: [c.forward[0] * (eyeOn ? 29 : 25), 0, 0],
        radius: eyeOn ? 1.15 : 0.8,
        ttlMs: 850,
        pierce: true,
        color: eyeOn ? '#c084fc' : VIO,
        maxRange: eyeOn ? 18 : 16,
        dmgMult: eyeOn ? 1.25 : 1,
        kbMult: eyeOn ? 1.12 : 1,
      })
      c.fx({ kind: 'slash', pos: at(c, 0.2, 1.0), yaw: yawOf(c), plane: 'vertical', color: VIO, ttl: 280, radius: eyeOn ? 3.2 : 2.6 })
      c.fx({ kind: 'beam', pos: at(c, 0.2, 0.9), yaw: yawOf(c), length: eyeOn ? 9 : 7, radius: eyeOn ? 0.28 : 0.2, color: LIGHT, ttl: 240 })
      if (eyeOn) {
        c.fx({ kind: 'ring', pos: at(c, 0.2, 1.1), yaw: yawOf(c), color: GOLD, ttl: 280, radius: 2.2, plane: 'vertical' })
        c.fx({ kind: 'burst', pos: at(c, 0.2, 1.2), color: '#c084fc', ttl: 320, count: 14, speed: 7.5, size: 0.16 })
      }
    },
  },
})

rewrite('raiden.side', {
  name: '雷速突刺（雷光裹身・惡曜瞬步）',
  energyCost: 0, cooldownMs: 1450, startupMs: 95, activeMs: 320, recoveryMs: 240,
  damage: 11, knockback: { dir: [0, 0.3, 1], base: 11, scaling: 12, hitstunMs: 300 },
  applyStatus: { kind: 'shock', ms: 900 },
  hitbox: { offset: [0, 0.1, 1.45], radius: 1.85 },
  hooks: {
    onActive(c: SkillContext) {
      const eyeOn = (raidenEye[c.caster.id] ?? 0) > 0
      c.scratch.eyeDash = eyeOn
      c.scratch.blinked = false
      c.scratch.braked = false
      c.scratch.tr = 0
      c.setGravityScale(0)
      c.setLocalVelocity(0, 0, eyeOn ? 38 : 30)
      c.fx({ kind: 'afterimage', pos: [...c.caster.pos], yaw: yawOf(c), color: VIO, ttl: 380 })
      c.fx({ kind: 'beam', pos: at(c, 0.1, 0.8), yaw: yawOf(c), length: eyeOn ? 8.5 : 6.5, radius: eyeOn ? 0.34 : 0.26, color: LIGHT, ttl: 280 })
      c.fx({ kind: 'ring', pos: at(c, 0.15, 0.5), color: eyeOn ? GOLD : VIO, ttl: 280, radius: eyeOn ? 2.2 : 1.5, plane: 'vertical' })
      if (eyeOn) {
        c.fx({ kind: 'slash', pos: at(c, 0.2, 1.1), yaw: yawOf(c), plane: 'vertical', color: LIGHT, ttl: 260, radius: 2.6 })
        c.fx({ kind: 'pillar', pos: [...c.caster.pos], color: VIO, ttl: 280, radius: 0.9 })
        c.fx({ kind: 'burst', pos: at(c, 0.2, 0.8), color: GOLD, ttl: 320, count: 14, speed: 7.5, size: 0.16 })
      }
    },
    onTick(c: SkillContext) {
      const eyeOn = !!c.scratch.eyeDash
      if (c.phase === 'active') {
        c.setLocalVelocity(0, 0, eyeOn ? 38 : 30)
        // 惡曜開眼啟動中：中段發動「雷閃瞬步」瞬間突進一段距離並補上二段紫金電斬！
        if (eyeOn && !c.scratch.blinked && c.phaseMs >= 135) {
          c.scratch.blinked = true
          const nextX = Math.max(-22, Math.min(22, c.caster.pos[0] + c.forward[0] * 2.4))
          c.teleport([nextX, c.caster.pos[1], 0])
          c.setLocalVelocity(0, 0, 36)
          c.resetHits()
          c.strike()
          c.fx({ kind: 'beam', pos: at(c, 0.2, -1.6), yaw: yawOf(c), length: 7.2, radius: 0.36, color: LIGHT, ttl: 260 })
          c.fx({ kind: 'pillar', pos: [...c.caster.pos], color: LIGHT, ttl: 300, radius: 1.05 })
          c.fx({ kind: 'slash', pos: at(c, 0.25, 1.2), yaw: yawOf(c), plane: 'vertical', tilt: 0.28, color: VIO, ttl: 260, radius: 3.1 })
          c.fx({ kind: 'ring', pos: [...c.caster.pos], color: GOLD, ttl: 280, radius: 2.4, plane: 'vertical' })
          c.fx({ kind: 'burst', pos: at(c, 0.25, 0.9), color: GOLD, ttl: 320, count: 16, speed: 8.5, size: 0.17 })
        }
        c.scratch.tr = (c.scratch.tr ?? 0) - c.dt * 1000
        if (c.scratch.tr <= 0) {
          c.scratch.tr = 55
          c.fx({ kind: 'afterimage', pos: [...c.caster.pos], yaw: yawOf(c), color: eyeOn ? GOLD : VIO, ttl: 260 })
          if (eyeOn) c.fx({ kind: 'burst', pos: [...c.caster.pos], color: '#c084fc', ttl: 220, count: 6, speed: 5, size: 0.14 })
        }
      } else if (c.phase === 'recovery' && !c.scratch.braked) {
        c.scratch.braked = true
        c.setGravityScale(1)
        c.setLocalVelocity(0, null, 5)
      }
    },
    onEnd(c: SkillContext) {
      c.setGravityScale(1)
    },
  },
})

rewrite('raiden.s2', {
  name: '神變・惡曜開眼（雷眼落雷）',
  energyCost: 0, cooldownMs: 3000, startupMs: 140, activeMs: 720, recoveryMs: 180,
  damage: 8, knockback: { dir: [0, 0.6, 0.3], base: 8, scaling: 9, hitstunMs: 300 },
  applyStatus: { kind: 'shock', ms: 1100 },
  hooks: {
    onStart(c: SkillContext) { c.scratch.k = 0; c.scratch.t = 0; text(c, '惡曜開眼', LIGHT); eyeFx(c, 1300); raidenEye[c.caster.id] = 9000 }, // 雷罰惡曜之眼 9 秒
    onTick(c: SkillContext) {
      if (c.phase !== 'active') { if (c.phase === 'startup') c.setLocalVelocity(0, null, 0); return }
      c.setLocalVelocity(0, null, 0)
      c.scratch.t = (c.scratch.t ?? 0) - c.dt * 1000
      if (c.scratch.t > 0 || c.scratch.k >= 3) return
      c.scratch.t = 220
      c.scratch.k++
      const e = c.nearestEnemy()
      const x = e && Math.abs(e.pos[0] - c.caster.pos[0]) < 14 ? e.pos[0] : c.caster.pos[0] + c.forward[0] * (3 + c.scratch.k * 1.5)
      const y = e ? e.pos[1] : c.caster.pos[1]
      bolt(c, x, y)
      c.shake(0.25)
    },
  },
})

// 大招：奧義・夢想真說（無想之一太刀 —— 巨大紫電斬擊劈裂空間，無天空落雷彈幕）
{
  const d = getSkill('raiden.ult')
  if (d) {
    Object.assign(d, {
      charge: undefined, projectile: undefined, chain: undefined, noAim: undefined, applyStatus: { kind: 'shock', ms: 1800 },
      name: '奧義・夢想真說（無想之一太刀）', ultStyle: 'barrage',
      startupMs: 560, activeMs: 460, recoveryMs: 420,
      damage: 28, knockback: { dir: [0, 0.55, 1], base: 27, scaling: 19, hitstunMs: 1400 },
      hitbox: { offset: [0, 0.4, 1.2], radius: 3.4, length: 18, manual: true },
      hooks: {
        onStart(c: SkillContext) {
          d.damage = (raidenEye[c.caster.id] ?? 0) > 0 ? 34 : 28 // 惡曜之眼期間：無想之一太刀威力再強化
          c.setGravityScale(0.12)
          c.setVelocity(0, 1.4, 0)
          c.scratch.slashed = false
          c.scratch.shatter = false
          c.scratch.t = 0
          text(c, '⚡ 無想之一太刀', LIGHT, 1400)
          eyeFx(c, 1500)
          const p: Vec3 = [...c.caster.pos]
          c.fx({ kind: 'ring', pos: [p[0], p[1] + 0.6, 0], color: VIO, ttl: 520, radius: 3.8, plane: 'vertical' })
          c.fx({ kind: 'ring', pos: [p[0], p[1] + 0.6, 0], color: '#ffffff', ttl: 460, radius: 2.2, plane: 'vertical' })
          c.shake(0.4)
        },
        onTick(c: SkillContext) {
          if (c.phase === 'recovery') return
          c.setInvulnerable(140)
          if (c.phase === 'startup') {
            c.setVelocity(0, 0.2, 0)
            c.scratch.t = (c.scratch.t ?? 0) - c.dt * 1000
            if (c.scratch.t <= 0) {
              c.scratch.t = 110
              const p: Vec3 = [...c.caster.pos]
              c.fx({ kind: 'ring', pos: [p[0], p[1] + 0.55, 0], color: LIGHT, ttl: 200, radius: Math.max(0.6, 3.0 - (c.phaseMs / 560) * 2.3), plane: 'vertical' })
              c.fx({ kind: 'burst', pos: at(c, 0.55, 0.35), color: VIO, ttl: 220, count: 10, speed: 5, size: 0.16 })
            }
            return
          }
          if (c.phase === 'active') {
            c.setVelocity(0, 0, 0)
            if (c.phaseMs >= 180 && !c.scratch.shatter) {
              c.scratch.shatter = true
              for (const dist of [5, 11, 17]) {
                c.fx({ kind: 'beam', pos: at(c, 0.55, dist - 2), yaw: yawOf(c) + (Math.random() - 0.5) * 0.45, length: 4.5, radius: 0.22, color: '#ffffff', ttl: 280 })
                c.fx({ kind: 'burst', pos: at(c, 0.55, dist), color: LIGHT, ttl: 420, count: 16, speed: 8, size: 0.2 })
              }
            }
          }
        },
        onActive(c: SkillContext) {
          if (c.scratch.slashed) return
          c.scratch.slashed = true
          c.resetHits()
          c.strike()
          const p: Vec3 = [...c.caster.pos]
          const slashPos = at(c, 0.6, 3.2)
          c.fx({ kind: 'slash', pos: slashPos, yaw: yawOf(c), plane: 'vertical', tilt: 0.22, color: VIO, ttl: 560, radius: 10.5 })
          c.fx({ kind: 'slash', pos: slashPos, yaw: yawOf(c), plane: 'vertical', tilt: 0.22, color: '#ffffff', ttl: 440, radius: 9.2 })
          c.fx({ kind: 'slash', pos: at(c, 0.5, 4.0), yaw: yawOf(c), plane: 'horizontal', tilt: -0.18, color: LIGHT, ttl: 480, radius: 8.8 })
          c.fx({ kind: 'beam', pos: at(c, 0.6, 0.8), yaw: yawOf(c), length: 22, radius: 1.35, color: VIO, ttl: 480 })
          c.fx({ kind: 'beam', pos: at(c, 0.6, 0.8), yaw: yawOf(c), length: 22, radius: 0.55, color: '#ffffff', ttl: 360 })
          for (const dist of [4, 10, 16]) {
            c.fx({ kind: 'ring', pos: at(c, 0.55, dist), color: LIGHT, ttl: 520, radius: 4.2, plane: 'vertical' })
            c.fx({ kind: 'burst', pos: at(c, 0.55, dist), color: VIO, ttl: 680, count: 24, speed: 12, size: 0.22 })
          }
          c.fx({ kind: 'ring', pos: [p[0], p[1] + 0.5, 0], color: LIGHT, ttl: 700, radius: 7.2 })
          if ((raidenEye[c.caster.id] ?? 0) > 0) {
            for (const dist of [3, 8, 13]) {
              c.fx({ kind: 'pillar', pos: at(c, 0, dist), color: LIGHT, ttl: 420, radius: 1.1 })
              c.fx({ kind: 'burst', pos: at(c, 0.55, dist), color: GOLD, ttl: 520, count: 14, speed: 9, size: 0.2 })
            }
          }
          c.shake(1.45)
          raidenBlade[c.caster.id] = 7000 // 拔出夢想一心：進入刀刃狀態
        },
        onEnd(c: SkillContext) { c.setGravityScale(1) },
      },
    } as Partial<SkillDef>)
  }
}

// ---- 普通攻擊（源流）：五段連續槍擊
{
  const a2 = getSkill('raiden.a2')
  if (a2) {
    const names = ['薙刀突刺', '槍擊・二段', '槍擊・三段', '槍擊・四段', '槍擊・五段（雷光收束）']
    const a1 = getSkill('raiden.a1'); if (a1) a1.name = names[0]
    a2.name = names[1]
    for (let n = 3; n <= 5; n++) {
      const id = `raiden.a${n}`
      const ex = getSkill(id)
      const prev = getSkill(`raiden.a${n - 1}`)
      if (ex) { ex.name = names[n - 1]; continue }
      registerSkill({ ...a2, id, name: names[n - 1], damage: a2.damage * (1 + 0.07 * (n - 2)), knockback: { ...a2.knockback, base: a2.knockback.base * (n === 5 ? 1.4 : 1.05), scaling: a2.knockback.scaling * (n === 5 ? 1.4 : 1.05) }, chain: undefined })
      void prev
    }
    for (let n = 2; n <= 4; n++) { const d = getSkill(`raiden.a${n}`); if (d) d.chain = `raiden.a${n + 1}` }
    const a5 = getSkill('raiden.a5'); if (a5) a5.chain = undefined
  }
}
// ---- 重擊：消耗體力向前突進的上挑攻擊
{
  const d = getSkill('raiden.fSmash')
  if (d) {
    d.name = '突進上挑（重擊・體力突進）'
    d.knockback = { ...d.knockback, dir: [0, 0.9, 0.6] }
    const prev = d.hooks?.onTick
    d.hooks = { ...d.hooks, onTick(c: SkillContext) { prev?.(c); if (c.phase === 'active') c.setLocalVelocity(0, null, 16) } }
  }
}
