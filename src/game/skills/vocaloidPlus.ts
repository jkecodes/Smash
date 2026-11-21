import { getSkill } from './registry'
import { build, type Spec } from './chessSkills'
import { tetoPear } from '../tortleBridge'
import type { SkillContext, SkillDef, Vec3 } from '../types'

/** Miku／Teto 強化版招式（覆蓋 vocaloidSkills 的同 id 招式，在其之後載入）。 */
const at = (c: SkillContext, y: number, fwd: number): Vec3 => {
  const w = c.toWorld([0, y, fwd])
  return [c.caster.pos[0] + w[0], c.caster.pos[1] + w[1], 0]
}
const text = (c: SkillContext, t: string, color: string, ttl = 900) =>
  undefined // 技能名稱不再在頭上冒字（參數保留以相容既有呼叫）
const every = (c: SkillContext, key: string, ms: number) => {
  c.scratch[key] = (c.scratch[key] ?? 0) - c.dt * 1000
  if (c.scratch[key] > 0) return false
  c.scratch[key] = ms
  return true
}
const custom = (name: string, o: Omit<Extract<Spec, { k: 'custom' }>, 'k' | 'name'>): Spec => ({ k: 'custom', name, ...o })
function set(id: string, color: string, spec: Spec) {
  const base = getSkill(id)
  if (!base) return
  Object.assign(base, build(id, base, color, spec))
}
const TEAL = '#39c5bb', TEAL2 = '#5eead4', PINK = '#f9a8d4', RED = '#ef4444', GOLD = '#fde047'

/** 大招：音符暴雨（每 tick 多發）＋中段追加一次環形衝擊波＋結尾大爆發 */
function bigConcert(id: string, name: string, finale: string, c1: string, c2: string, glyphs: string[], ms: number) {
  const d = getSkill(id)
  if (!d) return
  Object.assign(d, {
    charge: undefined, projectile: undefined, chain: undefined, noAim: undefined, hitbox: undefined,
    name, startupMs: 420, activeMs: ms, recoveryMs: 420,
    damage: 8, knockback: { dir: [0, -0.2, 0.6], base: 9, scaling: 10, hitstunMs: 280 },
    hooks: {
      onStart(c: SkillContext) { text(c, name, c1, 1400) },
      onTick(c: SkillContext) {
        if (c.phase === 'startup') { c.setLocalVelocity(0, null, 0); return }
        if (c.phase !== 'active') return
        c.setLocalVelocity(0, null, 0)
        const ring = (n: number, sp: number, r: number) => {
          for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2; c.spawnProjectile({ pos: [c.caster.pos[0], c.caster.pos[1] + 0.8, 0], vel: [Math.cos(a) * sp, Math.sin(a) * sp, 0], radius: r, ttlMs: 800, pierce: true, color: i % 2 ? c1 : c2, maxRange: 12 }) }
        }
        if (c.phaseMs > ms * 0.5 && !c.scratch.mid) { c.scratch.mid = 1; text(c, '♪♪♪', c2, 900); c.fx({ kind: 'ring', pos: [c.caster.pos[0], c.caster.pos[1] + 0.5, 0], color: c2, ttl: 600, radius: 5, plane: 'vertical' }); ring(12, 12, 0.45); c.shake(0.3) }
        if (c.phaseMs > ms - 300 && !c.scratch.fin) {
          c.scratch.fin = 1
          text(c, finale, c2, 1400)
          c.fx({ kind: 'ring', pos: [c.caster.pos[0], c.caster.pos[1] + 0.5, 0], color: c1, ttl: 800, radius: 8, plane: 'vertical' })
          ring(20, 16, 0.6); c.shake(0.6)
        }
        if (!every(c, 't', 50)) return
        for (let k = 0; k < 3; k++) {
          const x = c.caster.pos[0] + (Math.random() * 2 - 1) * 12
          c.spawnProjectile({ pos: [x, c.caster.pos[1] + 8 + Math.random() * 2, 0], vel: [(Math.random() - 0.5) * 3, -(15 + Math.random() * 7), 0], radius: 0.5, ttlMs: 1200, pierce: false, color: Math.random() < 0.5 ? c1 : c2, maxRange: 18 })
        }
        if (Math.random() < 0.35) c.fx({ kind: 'text', pos: [c.caster.pos[0] + (Math.random() * 2 - 1) * 8, c.caster.pos[1] + 4, 0], color: c2, ttl: 800, text: glyphs[Math.floor(Math.random() * glyphs.length)] })
      },
    },
  } as Partial<SkillDef>)
}

// ---------------------------------------------------------------- 初音未來
set('miku.s1', TEAL, custom('World is Mine（公主殿下的貫穿波）', {
  cd: 2800, startup: 220, active: 160, recovery: 400, dmg: 11, kb: 12,
  hooks: {
    onStart(c: SkillContext) { text(c, 'World is Mine！', PINK, 1000) },
    onActive(c: SkillContext) {
      c.spawnProjectile({ pos: at(c, 0.4, 0.9), vel: [c.forward[0] * 30, 0, 0], radius: 1.0, ttlMs: 700, pierce: true, color: TEAL, maxRange: 20 })
      for (const dy of [-0.5, 0.5]) c.spawnProjectile({ pos: at(c, 0.4 + dy, 0.8), vel: [c.forward[0] * 26, dy * 3, 0], radius: 0.5, ttlMs: 700, pierce: true, color: PINK, maxRange: 16 })
      c.fx({ kind: 'ring', pos: at(c, 0.4, 1), color: TEAL2, ttl: 400, radius: 2.4, plane: 'vertical' })
      c.fx({ kind: 'beam', pos: at(c, 0.4, 1), color: TEAL2, ttl: 300, length: 10, dir: c.forward[0] })
      c.shake(0.3)
    },
  },
}))
set('miku.side', TEAL, custom('Ievan Polkka（大蔥舞步・多段突進）', {
  cd: 3000, startup: 130, active: 480, recovery: 340, dmg: 5, kb: 8, radius: 1.5, hitbox: true,
  hooks: {
    onStart(c: SkillContext) { text(c, 'Ievan Polkka', TEAL2, 1000) },
    onTick(c: SkillContext) {
      if (c.phase !== 'active') return
      c.setLocalVelocity(0, null, 18)
      if (every(c, 'r', 200)) { c.resetHits(); c.fx({ kind: 'text', pos: [c.caster.pos[0], c.caster.pos[1] + 1, 0], color: TEAL2, ttl: 500, text: Math.random() < 0.5 ? '♪' : '♬' }) }
    },
  },
}))
set('miku.up', TEAL, custom('Tell Your World（光之升空）', {
  cd: 3200, startup: 130, active: 480, recovery: 340, dmg: 8, kb: 10, radius: 1.8, hitbox: true,
  hooks: {
    onStart(c: SkillContext) { text(c, 'Tell Your World', TEAL2, 1000) },
    onActive(c: SkillContext) {
      c.setLocalVelocity(0, 20, 1)
      c.fx({ kind: 'pillar', pos: [c.caster.pos[0], c.caster.pos[1], 0], color: TEAL2, ttl: 600, radius: 1.2 })
      c.fx({ kind: 'ring', pos: [c.caster.pos[0], c.caster.pos[1], 0], color: TEAL, ttl: 500, radius: 2.4 })
    },
    onTick(c: SkillContext) { if (c.phase === 'active' && every(c, 'r', 220)) { c.resetHits(); c.spawnProjectile({ pos: [c.caster.pos[0], c.caster.pos[1], 0], vel: [0, 12, 0], radius: 0.5, ttlMs: 500, pierce: true, color: TEAL2, maxRange: 6 }) } },
  },
}))
set('miku.down', PINK, custom('LOVELY♥CAVITY（三連愛心地雷）', {
  cd: 3400, startup: 150, active: 140, recovery: 360, dmg: 8, kb: 9,
  hooks: {
    onStart(c: SkillContext) { text(c, 'LOVELY♥CAVITY', PINK, 1000) },
    onActive(c: SkillContext) {
      for (const vx of [4, 8, 12]) c.spawnProjectile({ pos: at(c, 0.6, 0.6), vel: [c.forward[0] * vx, 5, 0], radius: 0.42, ttlMs: 1500, pierce: false, color: '#f472b6', gravity: -24, explodeRadius: 2.6 })
      c.fx({ kind: 'burst', pos: at(c, 0.6, 0.6), color: PINK, ttl: 400, count: 12, speed: 4, size: 0.12 })
    },
  },
}))
{
  // Retry Now：倒帶爆炸加大，落點與原位都爆
  const d = getSkill('miku.s2')
  if (d) { d.damage = 10; d.knockback = { dir: [0, 0.5, 0.6], base: 10, scaling: 10, radial: true, hitstunMs: 340 } }
}
bigConcert('miku.ult', '《Mesmerizer》與 Teto 的合唱 LIVE！', '39！Thank You!', TEAL, PINK, ['♪', '♬', '39', '♡', '蔥'], 2400)

// ---------------------------------------------------------------- 重音テト
set('teto.s1', RED, custom('Triple Baka（三連馬鹿・貫穿音波）', {
  cd: 1800, startup: 110, active: 340, recovery: 300, dmg: 8, kb: 10,
  hooks: {
    onStart(c: SkillContext) { c.scratch.n = 0; text(c, 'Triple Baka！', RED) },
    onTick(c: SkillContext) {
      if (c.phase !== 'active') { if (c.phase === 'startup') c.setLocalVelocity(0, null, 0); return }
      c.setLocalVelocity(0, null, 0)
      const due = Math.min(3, 1 + Math.floor(c.phaseMs / 110))
      while ((c.scratch.n ?? 0) < due) {
        const i = c.scratch.n ?? 0; c.scratch.n = i + 1
        c.spawnProjectile({ pos: at(c, 0.4, 0.9), vel: [c.forward[0] * 24, (i - 1) * 2.2, 0], radius: 0.55 + i * 0.12, ttlMs: 800, pierce: true, color: i === 2 ? GOLD : RED, maxRange: 16 })
        c.fx({ kind: 'text', pos: at(c, 1.3, 1.1), color: RED, ttl: 500, text: '馬鹿' })
      }
    },
  },
}))
set('teto.side', RED, custom('フランスパン突進（長棍麵包衝鋒）', {
  cd: 2000, startup: 120, active: 480, recovery: 320, dmg: 7, kb: 12, radius: 1.5, hitbox: true,
  hooks: {
    onStart(c: SkillContext) { text(c, 'バゲット！', '#fbbf24', 1000) },
    onTick(c: SkillContext) {
      if (c.phase !== 'active') return
      c.setLocalVelocity(0, null, 20)
      if (every(c, 'r', 120)) { c.resetHits(); c.fx({ kind: 'burst', pos: [c.caster.pos[0], c.caster.pos[1], 0], color: '#fbbf24', ttl: 300, count: 5, speed: 3, size: 0.12 }) }
    },
  },
}))
set('teto.up', RED, custom('ドリル旋風昇天（鑽頭髮旋轉）', {
  cd: 2400, startup: 110, active: 560, recovery: 320, dmg: 8, kb: 11, radius: 1.8, hitbox: true,
  hooks: {
    onStart(c: SkillContext) { text(c, 'ドリル！', RED, 1000) },
    onActive(c: SkillContext) { c.setLocalVelocity(0, 19, 1.5); c.fx({ kind: 'ring', pos: [c.caster.pos[0], c.caster.pos[1], 0], color: RED, ttl: 500, radius: 2.2 }) },
    onTick(c: SkillContext) { if (c.phase === 'active' && every(c, 'r', 120)) c.resetHits() },
  },
}))
set('teto.down', RED, custom('0401 愚人節大成功（連鎖假炸彈）', {
  cd: 2800, startup: 130, active: 160, recovery: 320, dmg: 11, kb: 12,
  hooks: {
    onStart(c: SkillContext) { text(c, '0401！愚人節！', '#fca5a5', 1100) },
    onActive(c: SkillContext) {
      for (const vx of [0, 5, 10]) c.spawnProjectile({ pos: at(c, 0.4, 0.9), vel: [c.forward[0] * vx, 7, 0], radius: 0.5, ttlMs: 1400, pierce: false, color: '#7f1d1d', gravity: -24, explodeRadius: 3 })
      c.fx({ kind: 'burst', pos: at(c, 0.4, 1), color: '#fca5a5', ttl: 400, count: 12, speed: 3, size: 0.13 })
    },
  },
}))
{
  // Teto Pear：變成梨子後可以自由操控、被打只受 30% 擊退；攻擊方式＝衝撞（助跑越久越快，速度越快撞擊傷害與擊退越大；撞牆會彈回）；被打 4 下或 6 秒後變回來並爆開（衝撞判定在 sim.ts）
  const d = getSkill('teto.s2')
  if (d) {
    d.name = 'Teto Pear！（變成梨子・助跑衝撞・抗擊退）'
    d.cooldownMs = 9000
    d.damage = 7
    d.knockback = { dir: [0, 0.4, 1], base: 9, scaling: 8, hitstunMs: 260 }
    d.hitbox = undefined
    d.startupMs = 110; d.activeMs = 80; d.recoveryMs = 120
    d.hooks = {
      onStart(c: SkillContext) {
        tetoPear[c.caster.id] = 6000 // 一按下就變身（不用等前搖結束，前搖被打斷也不會白費）
        c.fx({ kind: 'burst', pos: [c.caster.pos[0], c.caster.pos[1], 0], color: '#bef264', ttl: 500, count: 18, speed: 4, size: 0.14 })
        c.fx({ kind: 'text', pos: [c.caster.pos[0], c.caster.pos[1] + 1.8, 0], color: '#a3e635', ttl: 1100, text: 'Teto Pear！' })
      },
      onActive(c: SkillContext) {
        tetoPear[c.caster.id] = 6000
        c.fx({ kind: 'ring', pos: [c.caster.pos[0], c.caster.pos[1] + 0.4, 0], color: '#a3e635', ttl: 500, radius: 2.2 })
        c.shake(0.2)
      },
    }
  }
}
bigConcert('teto.ult', '《Tetoris》俄羅斯方塊轟炸！', 'LINE CLEAR ×4！', RED, GOLD, ['■', '▮', '馬鹿', '♪', 'T'], 3000)
