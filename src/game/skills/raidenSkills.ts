import { getSkill, registerSkill } from './registry'
import { raidenBlade, raidenEye } from '../tortleBridge'
import type { SkillContext, SkillDef, Vec3 } from '../types'

/**
 * 《原神》雷電將軍（Raiden Shogun）——稻妻的雷神。萌百頁面沒有可操作角色的技能，
 * 這裡依參考截圖（紫色雷雲、頭上浮著雷眼與紫色光珠環、從胸口抽出太刀）與遊戲內常見招式名設計（非萌百資料）：
 *  · 特招  雷光斬：薙刀一揮，紫電斬擊波貫穿前方
 *  · 左右＋特招  雷速突刺：雷光裹身直線突刺
 *  · 技能 2  神變・惡曜開眼：頭上浮出雷眼（光珠環），對最近的敵人連續降下落雷
 *  · 大招  奧義・夢想真說：天空化為紫色雷雲，落雷遍布全場，最後從胸口抽出太刀斬出無想的一刀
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
      c.spawnProjectile({ pos: at(c, 0.2, 0.9), vel: [c.forward[0] * 25, 0, 0], radius: 0.8, ttlMs: 800, pierce: true, color: VIO, maxRange: 16 })
      c.fx({ kind: 'slash', pos: at(c, 0.2, 1.0), yaw: yawOf(c), plane: 'vertical', color: VIO, ttl: 280, radius: 2.6 })
      c.fx({ kind: 'beam', pos: at(c, 0.2, 0.9), yaw: yawOf(c), length: 7, radius: 0.2, color: LIGHT, ttl: 220 })
    },
  },
})

rewrite('raiden.side', {
  name: '雷速突刺（雷光裹身）',
  energyCost: 0, cooldownMs: 1500, startupMs: 110, activeMs: 220, recoveryMs: 300,
  damage: 11, knockback: { dir: [0, 0.3, 1], base: 11, scaling: 12, hitstunMs: 300 },
  applyStatus: { kind: 'shock', ms: 900 },
  hitbox: { offset: [0, 0.1, 1.3], radius: 1.6 },
  hooks: {
    onActive(c: SkillContext) {
      c.setLocalVelocity(0, null, 24)
      c.fx({ kind: 'afterimage', pos: [...c.caster.pos], yaw: yawOf(c), color: VIO, ttl: 360 })
      c.fx({ kind: 'beam', pos: at(c, 0.1, 0.8), yaw: yawOf(c), length: 5, radius: 0.25, color: LIGHT, ttl: 240 })
    },
  },
})

rewrite('raiden.s2', {
  name: '神變・惡曜開眼（雷眼落雷）',
  energyCost: 0, cooldownMs: 3000, startupMs: 160, activeMs: 1000, recoveryMs: 300,
  damage: 8, knockback: { dir: [0, 0.6, 0.3], base: 8, scaling: 9, hitstunMs: 300 },
  applyStatus: { kind: 'shock', ms: 1100 },
  hooks: {
    onStart(c: SkillContext) { c.scratch.k = 0; c.scratch.t = 0; text(c, '惡曜開眼', LIGHT); eyeFx(c, 1300); raidenEye[c.caster.id] = 9000 }, // 雷罰惡曜之眼 9 秒
    onTick(c: SkillContext) {
      if (c.phase !== 'active') { if (c.phase === 'startup') c.setLocalVelocity(0, null, 0); return }
      c.setLocalVelocity(0, null, 0)
      c.scratch.t = (c.scratch.t ?? 0) - c.dt * 1000
      if (c.scratch.t > 0 || c.scratch.k >= 3) return
      c.scratch.t = 300
      c.scratch.k++
      const e = c.nearestEnemy()
      const x = e && Math.abs(e.pos[0] - c.caster.pos[0]) < 14 ? e.pos[0] : c.caster.pos[0] + c.forward[0] * (3 + c.scratch.k * 1.5)
      const y = e ? e.pos[1] : c.caster.pos[1]
      bolt(c, x, y)
      c.shake(0.25)
    },
  },
})

// 大招：奧義・夢想真說
{
  const d = getSkill('raiden.ult')
  if (d) {
    Object.assign(d, {
      charge: undefined, projectile: undefined, chain: undefined, noAim: undefined, applyStatus: { kind: 'shock', ms: 1500 },
      name: '奧義・夢想真說（無想之一太刀）',
      startupMs: 520, activeMs: 2200, recoveryMs: 520,
      damage: 7, knockback: { dir: [0, 0.2, 0.8], base: 9, scaling: 10, radial: true, hitstunMs: 280 },
      hitbox: { offset: [0, 0.1, 0], radius: 7, manual: true },
      hooks: {
        onStart(c: SkillContext) {
          d.damage = (raidenEye[c.caster.id] ?? 0) > 0 ? 9.5 : 7 // 惡曜之眼期間：大招更痛
          text(c, '⚡ 奧義・夢想真說', LIGHT, 1500)
          eyeFx(c, 1400)
          const p: Vec3 = [...c.caster.pos]
          c.fx({ kind: 'ring', pos: [p[0], p[1] + 1.2, 0], color: VIO, ttl: 900, radius: 5, plane: 'vertical' })
          c.shake(0.4)
        },
        onTick(c: SkillContext) {
          if (c.phase === 'startup') { c.setLocalVelocity(0, null, 0); return }
          if (c.phase !== 'active') return
          c.setLocalVelocity(0, null, 0)
          c.scratch.t = (c.scratch.t ?? 0) - c.dt * 1000
          if (c.scratch.t > 0) return
          c.scratch.t = 130
          // 紫色雷雲：落雷遍布全場
          for (let k = 0; k < 2; k++) {
            const x = c.caster.pos[0] + (Math.random() * 2 - 1) * 11
            bolt(c, x, c.caster.pos[1])
          }
          if (Math.random() < 0.4) c.fx({ kind: 'ring', pos: [c.caster.pos[0], c.caster.pos[1] + 2.4, 0], color: LIGHT, ttl: 260, radius: 1.5, plane: 'vertical' })
          c.shake(0.15)
        },
        onEnd(c: SkillContext) {
          // 從胸口抽出太刀，斬出無想的一刀
          c.resetHits()
          c.strike()
          const p: Vec3 = [...c.caster.pos]
          c.fx({ kind: 'slash', pos: [p[0], p[1] + 0.8, 0], yaw: yawOf(c), plane: 'vertical', color: '#ffffff', ttl: 520, radius: 6 })
          c.fx({ kind: 'ring', pos: p, color: LIGHT, ttl: 800, radius: 7 })
          c.fx({ kind: 'burst', pos: p, color: VIO, ttl: 1000, count: 50, speed: 12, size: 0.22 })
          c.shake(0.8)
          raidenBlade[c.caster.id] = 7000 // 拔出夢想一心：進入刀刃狀態
          c.fx({ kind: 'text', pos: [p[0], p[1] + 1.7, 0], color: GOLD, ttl: 1200, text: '夢想一心' })
        },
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
