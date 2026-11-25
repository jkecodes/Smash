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

// ---------------------------------------------------------------- 斎森美世：夢見之力（原作薄刃家異能：侵入夢境、擾亂意識與精神守護）
const DREAM = '#f9a8d4', DREAM2 = '#c4b5fd'
set('miyo.s1', DREAM, custom('夢見・夢境絲線（追蹤・意識恍惚）', {
  cd: 1650, startup: 130, active: 140, recovery: 280, dmg: 8.5, kb: 9.5, pinMs: 420,
  hooks: {
    onStart(c: SkillContext) { text(c, '夢見之力', DREAM) },
    onActive(c: SkillContext) {
      for (const a of [-15, 0, 15]) { const r = (a * Math.PI) / 180; c.spawnProjectile({ pos: at(c, 0.5, 0.8), vel: [c.forward[0] * Math.cos(r) * 18, Math.sin(r) * 18, 0], radius: 0.44, ttlMs: 1250, pierce: false, color: a === 0 ? DREAM2 : DREAM, maxRange: 16, homing: 4.5 }) }
      c.fx({ kind: 'ring', pos: at(c, 0.5, 1), color: DREAM, ttl: 350, radius: 1.7, plane: 'vertical' })
    },
  },
}))
set('miyo.side', DREAM, { k: 'rush', name: '麻雀與小鳥（輕盈疾飛）', speed: 22, ms: 400, dmg: 10, radius: 1.3, kb: 11 })
set('miyo.up', DREAM, { k: 'leap', name: '櫻色和服・翩然升空', vx: 2.5, vy: 18, dmg: 9.5, radius: 1.5 })
set('miyo.down', DREAM2, { k: 'field', name: '夢中沉眠（夢境陷阱）', radius: 3.1, ms: 3000, slow: 0.32, dps: 7, dmg: 9.5 })
set('miyo.s2', DREAM2, custom('夢之結界（侵入夢境・沉眠＋回復）', {
  cd: 3200, startup: 130, active: 140, recovery: 300, dmg: 10, kb: 10, radius: 3.8,
  hooks: {
    onActive(c: SkillContext) {
      c.caster.damage = Math.max(0, c.caster.damage - 8)
      c.def.applyStatus = { kind: 'freeze', ms: 1100 }
      const p: Vec3 = [c.caster.pos[0], c.caster.pos[1] - 0.5, 0]
      c.strike()
      c.spawnZone(p, { radius: 3.8, durationMs: 3200, slowFactor: 0.35, color: DREAM2, damagePerSec: 5.5 })
      c.fx({ kind: 'ring', pos: p, color: DREAM, ttl: 600, radius: 3.8 })
      c.fx({ kind: 'burst', pos: [c.caster.pos[0], c.caster.pos[1] + 0.4, 0], color: DREAM2, ttl: 550, count: 22, speed: 5, size: 0.18 })
      c.shake(0.22)
    },
  },
}))

// ---------------------------------------------------------------- 久堂清霞：雷之異能・火之異能・式神（當代最強異能者）
const THUNDER = '#60a5fa', FIRE = '#f97316'
set('kiyoka.s1', THUNDER, custom('雷之異能・雷擊（貫穿感電）', {
  cd: 1550, startup: 120, active: 120, recovery: 250, dmg: 14, kb: 13.5,
  hooks: {
    onActive(c: SkillContext) {
      c.def.applyStatus = { kind: 'shock', ms: 900 }
      c.spawnProjectile({ pos: at(c, 0.45, 0.9), vel: [c.forward[0] * 35, 0, 0], radius: 0.62, ttlMs: 850, pierce: true, color: THUNDER, maxRange: 19 })
      for (const dy of [-2.2, 2.2]) c.spawnProjectile({ pos: at(c, 0.45, 0.7), vel: [c.forward[0] * 26, dy, 0], radius: 0.34, ttlMs: 700, pierce: false, color: '#fde047', maxRange: 14, homing: 2.4 })
      c.fx({ kind: 'ring', pos: at(c, 0.45, 1.0), color: THUNDER, ttl: 300, radius: 1.6, plane: 'vertical' })
    },
  },
}))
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
set('kiyoka.down', FIRE, { k: 'field', name: '式神結界（符陣）', radius: 3.2, ms: 2600, slow: 0.45, dps: 8.5, dmg: 11, kb: 11 })
set('kiyoka.s2', THUNDER, custom('雷火交加（三向異能・感電燃燒）', {
  cd: 2800, startup: 155, active: 140, recovery: 310, dmg: 12.5, kb: 13,
  hooks: {
    onStart(c: SkillContext) { text(c, '雷火交加', THUNDER, 1000) },
    onActive(c: SkillContext) {
      c.def.applyStatus = { kind: 'burn', ms: 1500 }
      for (const [a, col] of [[-16, FIRE], [0, THUNDER], [16, FIRE]] as [number, string][]) { const r = (a * Math.PI) / 180; c.spawnProjectile({ pos: at(c, 0.5, 0.9), vel: [c.forward[0] * Math.cos(r) * 29, Math.sin(r) * 29, 0], radius: 0.56, ttlMs: 850, pierce: true, color: col, maxRange: 18 }) }
      c.fx({ kind: 'beam', pos: at(c, 0.5, 1), color: THUNDER, ttl: 260, length: 10, dir: c.forward[0] }); c.shake(0.3)
    },
  },
}))

// ---------------------------------------------------------------- 猫猫：毒與藥（原作以身試毒的抗毒體質＋藥師調劑：命中附加中毒並留毒霧，技能2可解自身異常並回血）
const POISON = '#a3e635', HERB = '#4ade80', POISON2 = '#65a30d'
const poison = (c: SkillContext, ms = 2600) => { c.def.applyStatus = { kind: 'poison', ms } }
const cloud = (c: SkillContext, p: Vec3, r: number, ms: number, dps: number, slow = 0.55) => {
  c.spawnZone(p, { radius: r, durationMs: ms, slowFactor: slow, color: POISON2, damagePerSec: dps })
  c.fx({ kind: 'ring', pos: p, color: POISON, ttl: 600, radius: r })
  c.fx({ kind: 'burst', pos: p, color: '#bef264', ttl: 700, count: 22, speed: 2.5, size: 0.22 })
}
set('maomao.s1', POISON, custom('毒針（三連銀針・微追蹤中毒）', {
  cd: 1400, startup: 95, active: 120, recovery: 240, dmg: 7.5, kb: 8,
  hooks: {
    onActive(c: SkillContext) {
      poison(c, 2800)
      for (const a of [-7, 0, 7]) { const r = (a * Math.PI) / 180; c.spawnProjectile({ pos: at(c, 0.5, 0.8), vel: [c.forward[0] * Math.cos(r) * 28, Math.sin(r) * 28, 0], radius: 0.34, ttlMs: 850, pierce: false, color: POISON, maxRange: 17, homing: 2.2 }) }
      c.fx({ kind: 'burst', pos: at(c, 0.5, 1), color: '#d9f99d', ttl: 220, count: 6, speed: 4, size: 0.1 })
    },
  },
}))
set('maomao.side', HERB, custom('試毒翻滾（滾過之處留下毒霧）', {
  cd: 2400, startup: 95, active: 420, recovery: 280, dmg: 9, kb: 10.5, radius: 1.35, hitbox: true,
  hooks: {
    onStart(c: SkillContext) { poison(c, 2400) },
    onTick(c: SkillContext) {
      if (c.phase !== 'active') return
      c.setLocalVelocity(0, null, 18.5)
      if (!c.scratch.l || c.phaseMs - (c.scratch.l as number) > 140) {
        c.scratch.l = c.phaseMs
        cloud(c, [c.caster.pos[0], c.caster.pos[1], 0], 1.5, 2400, 7, 0.7)
      }
    },
  },
}))
set('maomao.up', HERB, custom('毒霧升空（一躍而起，腳下噴出毒霧）', {
  cd: 2200, startup: 95, active: 380, recovery: 260, dmg: 8, kb: 9.5, radius: 1.55, hitbox: true,
  hooks: {
    onStart(c: SkillContext) { poison(c, 2200) },
    onActive(c: SkillContext) {
      cloud(c, [c.caster.pos[0], c.caster.pos[1], 0], 2.4, 2800, 8, 0.6)
      c.setLocalVelocity(0, 18, 3.5)
    },
  },
}))
set('maomao.down', POISON, custom('毒煙（藥草毒霧・大範圍持續中毒）', {
  cd: 2800, startup: 130, active: 160, recovery: 300, dmg: 8.5, kb: 8, radius: 3.4,
  hooks: {
    onActive(c: SkillContext) {
      poison(c, 3200)
      cloud(c, [c.caster.pos[0], c.caster.pos[1], 0], 3.6, 3800, 12, 0.48)
      c.strike()
      c.shake(0.18)
    },
  },
}))
set('maomao.s2', POISON, custom('這可是毒藥呢（試毒淨化回血＋雙重毒霧領域）', {
  cd: 3900, startup: 150, active: 200, recovery: 320, dmg: 11, kb: 11, radius: 4.4,
  hooks: {
    onActive(c: SkillContext) {
      poison(c, 3600)
      c.caster.damage = Math.max(0, c.caster.damage - 9)
      c.caster.statusKind = null
      c.caster.statusMs = 0
      const p: Vec3 = [c.caster.pos[0], c.caster.pos[1], 0]
      cloud(c, p, 4.6, 4200, 13.5, 0.45)
      cloud(c, [p[0] + c.forward[0] * 4, p[1], 0], 3.2, 3200, 9.5, 0.52)
      c.strike()
      c.fx({ kind: 'ring', pos: p, color: '#d9f99d', ttl: 500, radius: 5, plane: 'vertical' })
      c.shake(0.32)
    },
  },
}))
{
  const u = getSkill('maomao.ult')
  if (u) u.applyStatus = { kind: 'poison', ms: 3400 } // 《藥師的獨語》百毒齊發：命中全部中毒
}

// ---------------------------------------------------------------- 壬氏：傾國美貌魅惑與皇弟禁軍統帥
const GOLD = '#fbbf24', ROSE = '#fda4af'
set('jinshi.s1', ROSE, custom('傾國之眼（華麗魅惑波動）', {
  cd: 1600, startup: 120, active: 120, recovery: 250, dmg: 12.5, kb: 12,
  hooks: {
    onActive(c: SkillContext) {
      c.def.applyStatus = { kind: 'shock', ms: 850 }
      c.spawnProjectile({ pos: at(c, 0.45, 0.9), vel: [c.forward[0] * 25, 0, 0], radius: 1.25, ttlMs: 850, pierce: true, color: ROSE, maxRange: 17 })
      c.fx({ kind: 'ring', pos: at(c, 0.45, 1.0), color: GOLD, ttl: 320, radius: 1.7, plane: 'vertical' })
    },
  },
}))
set('jinshi.side', GOLD, { k: 'rush', name: '禁軍突擊（親率出陣）', speed: 23, ms: 440, dmg: 12.5, radius: 1.55, kb: 13.5 })
set('jinshi.up', GOLD, { k: 'leap', name: '羽扇昇天', vx: 2.5, vy: 18.5, dmg: 10.5, radius: 1.55 })
set('jinshi.down', ROSE, { k: 'field', name: '後宮結界（華麗威壓）', radius: 3.4, ms: 2600, slow: 0.45, dps: 7.5, dmg: 10 })
set('jinshi.s2', GOLD, custom('天女的微笑（回復＋傾國閃光麻痺）', {
  cd: 3800, startup: 130, active: 140, recovery: 280, dmg: 10, kb: 12, radius: 3.4,
  hooks: {
    onActive(c: SkillContext) {
      c.caster.damage = Math.max(0, c.caster.damage - 13)
      c.def.applyStatus = { kind: 'shock', ms: 950 }
      c.fx({ kind: 'ring', pos: [c.caster.pos[0], c.caster.pos[1] + 0.4, 0], color: GOLD, ttl: 600, radius: 3.4 })
      c.fx({ kind: 'burst', pos: [c.caster.pos[0], c.caster.pos[1] + 0.5, 0], color: ROSE, ttl: 600, count: 24, speed: 6, size: 0.2 })
      c.fx({ kind: 'text', pos: [c.caster.pos[0], c.caster.pos[1] + 1.1, 0], color: GOLD, ttl: 750, text: '✿' })
      c.strike()
    },
  },
}))
