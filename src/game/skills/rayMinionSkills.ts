import { getSkill } from './registry'
import { build, type Spec } from './chessSkills'
import type { SkillContext, Vec3 } from '../types'

/**
 * Rayman Run（雷射人：沒有手腳的英雄，拳擊／螺旋槳頭髮滑翔／跑牆衝刺／吸取 Lums）與小小兵（香蕉、護目鏡、吊帶褲、「Bello!」「Banana!」）。
 */
const at = (c: SkillContext, y: number, fwd: number): Vec3 => {
  const w = c.toWorld([0, y, fwd])
  return [c.caster.pos[0] + w[0], c.caster.pos[1] + w[1], 0]
}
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
        c.fx({ kind: 'ring', pos: [c.caster.pos[0], c.caster.pos[1] + 0.4, 0], color, ttl: 600, radius: 2.4 })
        c.fx({ kind: 'burst', pos: [c.caster.pos[0], c.caster.pos[1] + 0.5, 0], color, ttl: 600, count: 16, speed: 5, size: 0.2 })
        c.fx({ kind: 'text', pos: [c.caster.pos[0], c.caster.pos[1] + 1, 0], color, ttl: 700, text: glyph })
        c.strike()
      },
    },
  }))

// ---------------------------------------------------------------- Rayman
const YEL = '#facc15', WHITE = '#f8fafc', ORG = '#f59e0b'
set('rayman.s1', WHITE, { k: 'shots', name: '飛拳（遠距離拳擊）', angles: [0], speed: 27, radius: 0.6, dmg: 11, kb: 12, cd: 1500, range: 16 })
set('rayman.side', ORG, { k: 'rush', name: '跑牆衝刺（Dash）', speed: 23, ms: 400, dmg: 9, radius: 1.3, kb: 11 })
set('rayman.up', ORG, { k: 'leap', name: '頭髮螺旋槳滑翔', vx: 2.5, vy: 17, dmg: 8, radius: 1.5 })
set('rayman.down', YEL, { k: 'field', name: '重踏（地面衝擊波）', radius: 3.0, ms: 600, slow: 0.2, dps: 6, dmg: 10, kb: 13 })
heal('rayman.s2', YEL, '吸取 Lums（回復）', 12, 4200, '✦')

// ---------------------------------------------------------------- 小小兵
const BAN = '#fde047'
const PEEL = { radius: 0.9, durationMs: 14000, slowFactor: 1, color: '#fde047', peel: true }
set('minion.s1', BAN, custom('香蕉投擲（落地留下香蕉皮）', {
  cd: 1400, startup: 140, active: 60, recovery: 240, dmg: 8, kb: 8, radius: 0.5,
  hooks: {
    onActive(c: SkillContext) {
      c.spawnProjectile({ pos: at(c, 0.3, 0.8), vel: [c.forward[0] * 14, 6.5, 0], radius: 0.45, ttlMs: 1500, color: BAN, gravity: -20, explodeRadius: 1.5, landZone: PEEL })
    },
  },
}))
set('minion.side', BAN, { k: 'rush', name: '「Bello!」滾動衝撞', speed: 21, ms: 420, dmg: 9, radius: 1.3, kb: 10 })
set('minion.up', BAN, { k: 'leap', name: '「Para tú!」大跳', vx: 2, vy: 17.5, dmg: 7, radius: 1.4 })
set('minion.down', BAN, custom('香蕉皮陷阱（踩到就滑倒）', {
  cd: 1800, startup: 120, active: 60, recovery: 260, dmg: 0, kb: 0, radius: 1.0,
  hooks: {
    onActive(c: SkillContext) {
      const y = Math.max(0, c.caster.pos[1] - 0.45)
      c.spawnZone([c.caster.pos[0] + c.forward[0] * 1.2, y, 0], PEEL)
      c.spawnZone([c.caster.pos[0] + c.forward[0] * 2.6, y, 0], PEEL)
      c.fx({ kind: 'text', pos: [c.caster.pos[0], c.caster.pos[1] + 1.0, 0], color: '#fde047', ttl: 600, text: '🍌' })
    },
  },
}))
set('minion.s2', YEL, custom('「Banana!!」狂熱（全場尖叫）', {
  cd: 3600, startup: 160, active: 260, recovery: 300, dmg: 8, kb: 11, radius: 3.4, hitbox: true,
  hooks: {
    onActive(c: SkillContext) {
      c.fx({ kind: 'ring', pos: [c.caster.pos[0], c.caster.pos[1] + 0.4, 0], color: YEL, ttl: 500, radius: 3.4 })
      c.fx({ kind: 'text', pos: [c.caster.pos[0], c.caster.pos[1] + 1.1, 0], color: YEL, ttl: 800, text: '🍌' })
      c.shake?.(0.3)
      c.strike()
    },
  },
}))
