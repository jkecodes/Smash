import { getSkill } from './registry'
import { build, type Spec } from './chessSkills'
import type { SkillContext, Vec3 } from '../types'

/**
 * 《我的幸福婚約》斎森美世／久堂清霞、《藥屋少女的呢喃》猫猫／壬氏。
 * 招式依萌百條目的設定推演（美世＝夢見之力；清霞＝雷之異能、火之異能、式神；猫猫＝毒與藥、試毒、推理；壬氏＝宦官的美貌、統率禁軍），非原作招式。
 */
const at = (c: SkillContext, y: number, fwd: number): Vec3 => {
  const w = c.toWorld([0, y, fwd])
  return [c.caster.pos[0] + w[0], c.caster.pos[1] + w[1], 0]
}
const text = (c: SkillContext, t: string, color: string, ttl = 900) =>
  undefined // 技能名稱不再在頭上冒字（參數保留以相容既有呼叫）
const custom = (name: string, o: Omit<Extract<Spec, { k: 'custom' }>, 'k' | 'name'>): Spec => ({ k: 'custom', name, ...o })
function set(id: string, color: string, spec: Spec) {
  const base = getSkill(id)
  if (!base) return
  Object.assign(base, build(id, base, color, spec))
}
const heal = (id: string, color: string, name: string, amount: number, cd: number, glyph: string) =>
  set(id, color, custom(name, {
    cd, startup: 140, active: 120, recovery: 280, dmg: 3, kb: 6, radius: 2.4,
    hooks: {
      onActive(c: SkillContext) {
        c.caster.damage = Math.max(0, c.caster.damage - amount)
        text(c, name.split('（')[0], color, 1100)
        c.fx({ kind: 'ring', pos: [c.caster.pos[0], c.caster.pos[1] + 0.4, 0], color, ttl: 600, radius: 2.4 })
        c.fx({ kind: 'text', pos: [c.caster.pos[0], c.caster.pos[1] + 1, 0], color, ttl: 700, text: glyph })
        c.strike()
      },
    },
  }))

// ---------------------------------------------------------------- 斎森美世：夢見之力
const DREAM = '#f9a8d4', DREAM2 = '#c4b5fd'
set('miyo.s1', DREAM, custom('夢見・夢境絲線（追蹤）', {
  cd: 1800, startup: 140, active: 140, recovery: 300, dmg: 6, kb: 8,
  hooks: {
    onStart(c: SkillContext) { text(c, '夢見之力', DREAM) },
    onActive(c: SkillContext) {
      for (const a of [-16, 0, 16]) { const r = (a * Math.PI) / 180; c.spawnProjectile({ pos: at(c, 0.5, 0.8), vel: [c.forward[0] * Math.cos(r) * 17, Math.sin(r) * 17, 0], radius: 0.4, ttlMs: 1100, pierce: false, color: a === 0 ? DREAM2 : DREAM, maxRange: 15, homing: 3.2 }) }
      c.fx({ kind: 'ring', pos: at(c, 0.5, 1), color: DREAM, ttl: 350, radius: 1.6, plane: 'vertical' })
    },
  },
}))
set('miyo.side', DREAM, { k: 'rush', name: '麻雀與小鳥（輕盈疾飛）', speed: 21, ms: 380, dmg: 8, radius: 1.2, kb: 9 })
set('miyo.up', DREAM, { k: 'leap', name: '櫻色和服・翩然升空', vx: 2, vy: 17, dmg: 8, radius: 1.4 })
set('miyo.down', DREAM2, { k: 'field', name: '夢中沉眠（夢境陷阱）', radius: 2.8, ms: 2600, slow: 0.35, dps: 5, dmg: 7 })
set('miyo.s2', DREAM2, { k: 'field', name: '夢之結界（進入夢境）', radius: 3.6, ms: 2800, slow: 0.4, dps: 3, dmg: 6, kb: 6, cd: 3400 })

// ---------------------------------------------------------------- 久堂清霞：雷之異能・火之異能
const THUNDER = '#60a5fa', FIRE = '#f97316'
set('kiyoka.s1', THUNDER, { k: 'shots', name: '雷之異能・雷擊', angles: [0], speed: 34, radius: 0.55, dmg: 12, kb: 12, pierce: true, cd: 1700 })
set('kiyoka.side', THUNDER, custom('雷閃（雷光突進）', {
  cd: 2400, startup: 110, active: 300, recovery: 280, dmg: 11, kb: 12, radius: 1.3, hitbox: true,
  hooks: {
    onStart(c: SkillContext) { text(c, '雷閃', THUNDER); c.fx({ kind: 'ring', pos: [c.caster.pos[0], c.caster.pos[1] + 0.3, 0], color: '#bfdbfe', ttl: 260, radius: 1.6, plane: 'vertical' }) },
    onTick(c: SkillContext) {
      if (c.phase !== 'active') return
      c.setLocalVelocity(0, 0, 27)
      const x = c.caster.pos[0], y = c.caster.pos[1] + 0.3
      // 藍色閃電軌跡：身後留下一道亮藍光束＋白芯、殘影與迸射的電火花
      c.fx({ kind: 'beam', pos: [x - c.forward[0] * 1.5, y, 0], color: THUNDER, ttl: 380, length: 3.2, radius: 0.28, dir: c.forward[0] })
      c.fx({ kind: 'beam', pos: [x - c.forward[0] * 1.5, y + (Math.random() - 0.5) * 0.7, 0], color: '#e0f2fe', ttl: 260, length: 2.4, radius: 0.1, dir: c.forward[0] })
      c.fx({ kind: 'afterimage', pos: [x, c.caster.pos[1], 0], color: THUNDER, ttl: 360 })
      c.fx({ kind: 'burst', pos: [x, y, 0], color: '#93c5fd', ttl: 320, count: 6, speed: 7, size: 0.16 })
    },
    onEnd(c: SkillContext) {
      c.fx({ kind: 'pillar', pos: [c.caster.pos[0], c.caster.pos[1], 0], color: '#93c5fd', ttl: 300, radius: 0.8 })
      c.fx({ kind: 'ring', pos: [c.caster.pos[0], c.caster.pos[1] + 0.3, 0], color: THUNDER, ttl: 340, radius: 2.2, plane: 'vertical' })
    },
  },
}))
set('kiyoka.up', FIRE, custom('火之異能・炎柱沖天', {
  cd: 2400, startup: 110, active: 420, recovery: 300, dmg: 11, kb: 11, radius: 1.8, hitbox: true,
  hooks: {
    onStart(c: SkillContext) { // 腳下先竄出火柱
      const x = c.caster.pos[0], y = c.caster.pos[1]
      c.fx({ kind: 'pillar', pos: [x, y, 0], color: FIRE, ttl: 700, radius: 1.5 })
      c.fx({ kind: 'pillar', pos: [x, y, 0], color: '#fde047', ttl: 500, radius: 0.8 })
      c.fx({ kind: 'ring', pos: [x, y + 0.1, 0], color: FIRE, ttl: 400, radius: 2.4, plane: 'horizontal' })
    },
    onActive(c: SkillContext) { c.setLocalVelocity(0, 20, 1); c.shake(0.25) },
    onTick(c: SkillContext) {
      if (c.phase !== 'active') return
      const x = c.caster.pos[0], y = c.caster.pos[1]
      // 沿著上升的路徑一路留下一整條火柱
      c.fx({ kind: 'pillar', pos: [x, y - 0.5, 0], color: FIRE, ttl: 420, radius: 1.1 })
      c.fx({ kind: 'burst', pos: [x, y, 0], color: '#fb923c', ttl: 420, count: 8, speed: 4, size: 0.22 })
      c.fx({ kind: 'burst', pos: [x, y - 0.8, 0], color: '#fde047', ttl: 350, count: 4, speed: 3, size: 0.16 })
    },
  },
}))
set('kiyoka.down', FIRE, { k: 'field', name: '式神結界（符陣）', radius: 3.0, ms: 2400, slow: 0.5, dps: 7, dmg: 9, kb: 10 })
set('kiyoka.s2', THUNDER, custom('雷火交加（三向異能）', {
  cd: 3000, startup: 170, active: 140, recovery: 330, dmg: 9, kb: 11,
  hooks: {
    onStart(c: SkillContext) { text(c, '雷火交加', THUNDER, 1000) },
    onActive(c: SkillContext) {
      for (const [a, col] of [[-18, FIRE], [0, THUNDER], [18, FIRE]] as [number, string][]) { const r = (a * Math.PI) / 180; c.spawnProjectile({ pos: at(c, 0.5, 0.9), vel: [c.forward[0] * Math.cos(r) * 28, Math.sin(r) * 28, 0], radius: 0.5, ttlMs: 800, pierce: true, color: col, maxRange: 17 }) }
      c.fx({ kind: 'beam', pos: at(c, 0.5, 1), color: THUNDER, ttl: 260, length: 9, dir: c.forward[0] }); c.shake(0.25)
    },
  },
}))

// ---------------------------------------------------------------- 猫猫：毒與藥（招式都是釋放毒：命中附加中毒，並留下毒霧）
const POISON = '#a3e635', HERB = '#4ade80', POISON2 = '#65a30d'
const poison = (c: SkillContext, ms = 2400) => { c.def.applyStatus = { kind: 'poison', ms } }
const cloud = (c: SkillContext, p: Vec3, r: number, ms: number, dps: number, slow = 0.6) => {
  c.spawnZone(p, { radius: r, durationMs: ms, slowFactor: slow, color: POISON2, damagePerSec: dps })
  c.fx({ kind: 'ring', pos: p, color: POISON, ttl: 600, radius: r })
  c.fx({ kind: 'burst', pos: p, color: '#bef264', ttl: 700, count: 22, speed: 2.5, size: 0.22 })
}
set('maomao.s1', POISON, custom('毒針（銀針投擲・中毒）', {
  cd: 1500, startup: 100, active: 120, recovery: 260, dmg: 5, kb: 6,
  hooks: {
    onActive(c: SkillContext) {
      poison(c, 2600)
      for (const a of [-7, 0, 7]) { const r = (a * Math.PI) / 180; c.spawnProjectile({ pos: at(c, 0.5, 0.8), vel: [c.forward[0] * Math.cos(r) * 28, Math.sin(r) * 28, 0], radius: 0.28, ttlMs: 800, pierce: false, color: POISON, maxRange: 17 }) }
      c.fx({ kind: 'burst', pos: at(c, 0.5, 1), color: '#d9f99d', ttl: 220, count: 6, speed: 4, size: 0.1 })
    },
  },
}))
set('maomao.side', HERB, custom('試毒翻滾（滾過之處留下毒霧）', {
  cd: 2600, startup: 100, active: 420, recovery: 300, dmg: 7, kb: 9, radius: 1.3, hitbox: true,
  hooks: {
    onStart(c: SkillContext) { poison(c, 2200) },
    onTick(c: SkillContext) {
      if (c.phase !== 'active') return
      c.setLocalVelocity(0, null, 17)
      if (!c.scratch.l || c.phaseMs - (c.scratch.l as number) > 140) {
        c.scratch.l = c.phaseMs
        cloud(c, [c.caster.pos[0], c.caster.pos[1], 0], 1.4, 2200, 6, 0.75)
      }
    },
  },
}))
set('maomao.up', HERB, custom('毒霧升空（一躍而起，腳下噴出毒霧）', {
  cd: 2400, startup: 100, active: 380, recovery: 280, dmg: 6, kb: 8, radius: 1.5, hitbox: true,
  hooks: {
    onStart(c: SkillContext) { poison(c, 2000) },
    onActive(c: SkillContext) {
      cloud(c, [c.caster.pos[0], c.caster.pos[1], 0], 2.2, 2600, 7, 0.65)
      c.setLocalVelocity(0, 17, 3)
    },
  },
}))
set('maomao.down', POISON, custom('毒煙（藥草毒霧・大範圍持續中毒）', {
  cd: 3000, startup: 140, active: 160, recovery: 320, dmg: 6, kb: 6, radius: 3.2,
  hooks: {
    onActive(c: SkillContext) {
      poison(c, 3000)
      cloud(c, [c.caster.pos[0], c.caster.pos[1], 0], 3.4, 3600, 11, 0.5)
      c.strike()
      c.shake(0.15)
    },
  },
}))
set('maomao.s2', POISON, custom('百毒齊放（巨大毒霧領域）', {
  cd: 4200, startup: 160, active: 200, recovery: 340, dmg: 8, kb: 9, radius: 4.2,
  hooks: {
    onActive(c: SkillContext) {
      poison(c, 3400)
      const p: Vec3 = [c.caster.pos[0], c.caster.pos[1], 0]
      cloud(c, p, 4.6, 4200, 13, 0.45)
      cloud(c, [p[0] + c.forward[0] * 4, p[1], 0], 3, 3000, 9, 0.55)
      c.strike()
      c.fx({ kind: 'ring', pos: p, color: '#d9f99d', ttl: 500, radius: 5, plane: 'vertical' })
      c.shake(0.3)
    },
  },
}))
{
  const u = getSkill('maomao.ult')
  if (u) u.applyStatus = { kind: 'poison', ms: 3200 } // 《藥師的獨語》百毒齊發：命中全部中毒
}

// ---------------------------------------------------------------- 壬氏：宦官的絕世美貌、禁軍
const GOLD = '#fbbf24', ROSE = '#fda4af'
set('jinshi.s1', ROSE, { k: 'shots', name: '傾國之眼（華麗波動）', angles: [0], speed: 24, radius: 1.2, dmg: 10, kb: 10, pierce: true, cd: 1800 })
set('jinshi.side', GOLD, { k: 'rush', name: '禁軍突擊（親率出陣）', speed: 22, ms: 420, dmg: 10, radius: 1.5, kb: 12 })
set('jinshi.up', GOLD, { k: 'leap', name: '羽扇昇天', vx: 2, vy: 18, dmg: 9, radius: 1.5 })
set('jinshi.down', ROSE, { k: 'field', name: '後宮結界（華麗威壓）', radius: 3.2, ms: 2400, slow: 0.5, dps: 6, dmg: 8 })
heal('jinshi.s2', GOLD, '天女的微笑（回復＋閃光）', 10, 4200, '✿')
