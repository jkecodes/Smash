import { getSkill } from './registry'
import { tetoPear } from '../tortleBridge'
import type { SkillContext, SkillDef, Vec3 } from '../types'

/**
 * VOCALOID：初音未來（Miku）與重音テト（Teto）。招式依兩人的代表曲與設定推演（非原作招式）。
 *  Miku：World is Mine 公主殿下指令貫穿波／DIVA 音符節拍地雷／みくみく 音符彈幕／Miku Expo 演唱會（最後 39 爆發）
 *  Teto：軍鼓音符彈幕／0401 愚人節假炸彈／嵌合體翼俯衝／Mesmerizer 大招（最後 31 爆發）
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

const TEAL = '#39c5bb', TEAL2 = '#5eead4', RED = '#ef4444', RED2 = '#fca5a5'

// ---------------------------------------------------------------- 初音未來
rewrite('miku.s1', {
  name: 'モニタリング（監視之眼）',
  homing: 3,
  energyCost: 0, cooldownMs: 1700, startupMs: 160, activeMs: 120, recoveryMs: 340,
  damage: 9, knockback: { dir: [0, 0.3, 1], base: 10, scaling: 10, hitstunMs: 300 },
  hooks: {
    onActive(c: SkillContext) {
      text(c, 'モニタリング', TEAL)
      c.spawnProjectile({ pos: at(c, 0.4, 0.9), vel: [c.forward[0] * 22, 0, 0], radius: 0.8, ttlMs: 650, pierce: true, color: TEAL, maxRange: 12 })
      c.fx({ kind: 'ring', pos: at(c, 0.4, 1.0), color: TEAL2, ttl: 320, radius: 1.8, plane: 'vertical' })
      c.fx({ kind: 'burst', pos: at(c, 0.4, 0.9), color: TEAL2, ttl: 300, count: 10, speed: 6, size: 0.1 })
    },
  },
})

rewrite('miku.down', {
  name: 'LOVELY♥CAVITY（愛心地雷）',
  energyCost: 0, cooldownMs: 2200, startupMs: 120, activeMs: 100, recoveryMs: 300,
  damage: 8, knockback: { dir: [0, 0.6, 0.5], base: 9, scaling: 9, radial: true, hitstunMs: 300 },
  hooks: {
    onActive(c: SkillContext) {
      text(c, 'LOVELY CAVITY', '#f9a8d4')
      c.spawnProjectile({ pos: at(c, 0.6, 0.6), vel: [c.forward[0] * 7, 4, 0], radius: 0.4, ttlMs: 1500, pierce: false, color: '#f472b6', gravity: 1, explodeRadius: 2.2 })
      c.fx({ kind: 'burst', pos: at(c, 0.6, 0.6), color: TEAL2, ttl: 300, count: 8, speed: 4, size: 0.1 })
    },
  },
})

// いますぐ輪廻（Retry Now）：往前衝出去後「倒帶」回到原位，原位爆開
rewrite('miku.s2', {
  name: 'いますぐ輪廻（Retry Now・倒帶）',
  energyCost: 0, cooldownMs: 3000, startupMs: 120, activeMs: 900, recoveryMs: 260,
  damage: 9, knockback: { dir: [0, 0.5, 0.6], base: 10, scaling: 10, radial: true, hitstunMs: 300 },
  hooks: {
    onStart(c: SkillContext) {
      c.scratch.ox = c.caster.pos[0]; c.scratch.oy = c.caster.pos[1]; c.scratch.back = 0
      text(c, 'Retry Now', TEAL2)
      c.fx({ kind: 'ring', pos: [c.caster.pos[0], c.caster.pos[1], 0], color: TEAL2, ttl: 800, radius: 2 })
    },
    onTick(c: SkillContext) {
      if (c.phase !== 'active') return
      if (c.phaseMs < 700) { c.setLocalVelocity(0, null, 5); return }
      if (!c.scratch.back) {
        c.scratch.back = 1
        const o: Vec3 = [c.scratch.ox, c.scratch.oy, 0]
        c.spawnProjectile({ pos: o, vel: [0, 0, 0], radius: 0.5, ttlMs: 80, pierce: false, color: TEAL, explodeRadius: 2.8 })
        c.fx({ kind: 'ring', pos: o, color: TEAL, ttl: 500, radius: 2.8 })
        c.teleport(o)
      }
    },
  },
})

/** 共用大招：音符暴雨，結尾以環形爆發收尾 */
function concert(id: string, name: string, finale: string, c1: string, c2: string, ms: number) {
  const d = getSkill(id)
  if (!d) return
  Object.assign(d, {
    charge: undefined, projectile: undefined, chain: undefined, noAim: undefined, hitbox: undefined,
    name,
    startupMs: 420, activeMs: ms, recoveryMs: 420,
    damage: 6, knockback: { dir: [0, -0.2, 0.6], base: 8, scaling: 8, hitstunMs: 260 },
    hooks: {
      onStart(c: SkillContext) { text(c, name, c1, 1400) },
      onTick(c: SkillContext) {
        if (c.phase === 'startup') { c.setLocalVelocity(0, null, 0); return }
        if (c.phase !== 'active') return
        c.setLocalVelocity(0, null, 0)
        if (c.phaseMs > ms - 300 && !c.scratch.fin) {
          c.scratch.fin = 1
          text(c, finale, c2, 1200)
          c.fx({ kind: 'ring', pos: [c.caster.pos[0], c.caster.pos[1] + 0.5, 0], color: c1, ttl: 700, radius: 6, plane: 'vertical' })
          for (let i = 0; i < 12; i++) {
            const a = (i / 12) * Math.PI * 2
            c.spawnProjectile({ pos: [c.caster.pos[0], c.caster.pos[1] + 0.8, 0], vel: [Math.cos(a) * 14, Math.sin(a) * 14, 0], radius: 0.5, ttlMs: 700, pierce: true, color: c2, maxRange: 10 })
          }
          c.shake(0.4)
        }
        c.scratch.t = (c.scratch.t ?? 0) - c.dt * 1000
        if (c.scratch.t > 0) return
        c.scratch.t = 60
        for (let k = 0; k < 2; k++) {
          const x = c.caster.pos[0] + (Math.random() * 2 - 1) * 11
          c.spawnProjectile({
            pos: [x, c.caster.pos[1] + 8 + Math.random() * 2, 0], vel: [(Math.random() - 0.5) * 2, -(14 + Math.random() * 6), 0],
            radius: 0.4, ttlMs: 1200, pierce: false, color: Math.random() < 0.5 ? c1 : c2, maxRange: 16,
          })
        }
        if (Math.random() < 0.25) c.fx({ kind: 'text', pos: [c.caster.pos[0] + (Math.random() * 2 - 1) * 8, c.caster.pos[1] + 4, 0], color: c2, ttl: 700, text: Math.random() < 0.5 ? '♪' : '♬' })
      },
    },
  } as Partial<SkillDef>)
}
concert('miku.ult', '《Mesmerizer》與 Teto 的合唱 LIVE！', '39！', TEAL, '#f9a8d4', 2800)

// ---------------------------------------------------------------- 重音テト
rewrite('teto.s1', {
  name: 'Triple Baka（三連馬鹿音波）',
  energyCost: 0, cooldownMs: 1500, startupMs: 110, activeMs: 300, recoveryMs: 280,
  damage: 5, knockback: { dir: [0, 0.2, 1], base: 7, scaling: 7, hitstunMs: 220 },
  hooks: {
    onStart(c: SkillContext) { c.scratch.n = 0; text(c, 'Triple Baka', RED) },
    onTick(c: SkillContext) {
      if (c.phase !== 'active') { if (c.phase === 'startup') c.setLocalVelocity(0, null, 0); return }
      c.setLocalVelocity(0, null, 0)
      const due = Math.min(3, 1 + Math.floor(c.phaseMs / 100))
      while ((c.scratch.n ?? 0) < due) {
        const i = c.scratch.n ?? 0
        c.scratch.n = i + 1
        c.resetHits()
        c.spawnProjectile({ pos: at(c, 0.4, 0.9), vel: [c.forward[0] * 20, (i - 1) * 1.6, 0], radius: 0.36, ttlMs: 800, pierce: false, color: RED, maxRange: 13 })
      }
    },
  },
})

rewrite('teto.down', {
  name: '0401 愚人節假炸彈',
  energyCost: 0, cooldownMs: 2600, startupMs: 120, activeMs: 100, recoveryMs: 280,
  damage: 8, knockback: { dir: [0, 0.6, 0.5], base: 9, scaling: 9, radial: true, hitstunMs: 300 },
  hooks: {
    onActive(c: SkillContext) {
      text(c, '0401 愚人節！', RED2)
      const p = at(c, 0.2, 1.4)
      c.spawnProjectile({ pos: p, vel: [0, 0, 0], radius: 0.5, ttlMs: 1400, pierce: false, color: '#7f1d1d', gravity: 1, explodeRadius: 2.6 })
      c.fx({ kind: 'burst', pos: p, color: RED2, ttl: 400, count: 10, speed: 3, size: 0.12 })
    },
  },
})

// Teto Pear（テトペア）：變成一顆梨子滾出去，滾動期間持續撞人
rewrite('teto.s2', {
  name: 'Teto Pear（變身梨子・翻滾）',
  energyCost: 0, cooldownMs: 3200, startupMs: 120, activeMs: 2200, recoveryMs: 300,
  damage: 7, knockback: { dir: [0, 0.4, 1], base: 8, scaling: 8, hitstunMs: 260 },
  hitbox: { offset: [0, 0, 0.3], radius: 1.1 },
  hooks: {
    onStart(c: SkillContext) { c.scratch.t = 0; text(c, 'Teto Pear！', '#a3e635', 1200); c.fx({ kind: 'burst', pos: [c.caster.pos[0], c.caster.pos[1], 0], color: '#bef264', ttl: 500, count: 16, speed: 4, size: 0.14 }) },
    onTick(c: SkillContext) {
      tetoPear[c.caster.id] = 250
      if (c.phase !== 'active') return
      c.setLocalVelocity(0, null, 9)
      c.scratch.t = (c.scratch.t ?? 0) - c.dt * 1000
      if (c.scratch.t <= 0) { c.scratch.t = 380; c.resetHits() }
    },
    onEnd(c: SkillContext) { tetoPear[c.caster.id] = 0 },
  },
})
concert('teto.ult', '《Tetoris》俄羅斯方塊轟炸！', 'LINE CLEAR!', RED, '#fde047', 2600)
