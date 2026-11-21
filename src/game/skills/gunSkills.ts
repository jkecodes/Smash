import { getSkill } from './registry'
import { build, type Spec } from './chessSkills'
import { AMMO, currentType, cycleAmmo, getAmmo, spendAmmo } from '../ammo'
import type { SkillContext, Vec3 } from '../types'

/**
 * 千束與瀧奈的「彈藥系統」招式：技能 1 開槍（依目前彈種、消耗彈匣），技能 2 切換彈種。
 * 彈匣打空自動填彈，填彈中開槍只會顯示「裝填中」。彈種資料見 ammo.ts。
 */
const at = (c: SkillContext, y: number, fwd: number): Vec3 => {
  const w = c.toWorld([0, y, fwd])
  return [c.caster.pos[0] + w[0], c.caster.pos[1] + w[1], 0]
}
const text = (c: SkillContext, t: string, color: string, ttl = 800) =>
  undefined // 技能名稱不再在頭上冒字（參數保留以相容既有呼叫）
const custom = (name: string, o: Omit<Extract<Spec, { k: 'custom' }>, 'k' | 'name'>): Spec => ({ k: 'custom', name, ...o })
function set(id: string, color: string, spec: Spec) {
  const base = getSkill(id)
  if (!base) return
  Object.assign(base, build(id, base, color, spec))
}

type Shot = { dmg: number; kb: number; pin?: number; stun?: number; status?: { kind: 'freeze' | 'burn' | 'shock' | 'poison'; ms: number }; fire: (c: SkillContext, color: string) => void }
const bullet = (speed: number, radius: number, pierce = false) => (c: SkillContext, color: string) => {
  c.spawnProjectile({ pos: at(c, 0.45, 0.9), vel: [c.forward[0] * speed, 0, 0], radius, ttlMs: 700, pierce, color, maxRange: 20 })
  c.fx({ kind: 'burst', pos: at(c, 0.45, 1), color, ttl: 160, count: 4, speed: 5, size: 0.08 })
}
const SHOTS: Record<string, Shot[]> = {
  chisato: [
    { dmg: 5, kb: 10, stun: 420, fire: bullet(32, 0.3) }, // 橡膠彈：不致命但把人打得踉蹌（長硬直、擊退大）
    { dmg: 3, kb: 8, stun: 220, fire: (c, color) => { // 霰彈：一次噴出 9 顆鉛丸，扇形散開（有隨機偏差、速度不一），射程短、近距離很痛
      for (let k = 0; k < 9; k++) {
        const a = ((k - 4) * 4.2 + (Math.random() - 0.5) * 5) * Math.PI / 180
        const sp = 22 + Math.random() * 8
        c.spawnProjectile({ pos: at(c, 0.45, 0.9), vel: [c.forward[0] * Math.cos(a) * sp, Math.sin(a) * sp, 0], radius: 0.3, ttlMs: 380, pierce: false, color, maxRange: 7.5 })
      }
      c.fx({ kind: 'burst', pos: at(c, 0.45, 1.1), color: '#fde68a', ttl: 260, count: 14, speed: 9, size: 0.14 })
      c.fx({ kind: 'ring', pos: at(c, 0.45, 1.3), color: '#fdba74', ttl: 220, radius: 1.3, plane: 'vertical' })
      c.shake(0.2)
    } },
    { dmg: 3, kb: 16, stun: 300, status: { kind: 'shock', ms: 1300 }, fire: (c, color) => { c.spawnProjectile({ pos: at(c, 0.6, 0.8), vel: [c.forward[0] * 14, 6, 0], radius: 0.35, ttlMs: 1500, pierce: false, color, gravity: -22, explodeRadius: 3 }); c.fx({ kind: 'ring', pos: at(c, 0.6, 0.8), color, ttl: 300, radius: 1.2 }) } },
  ],
  takina: [
    { dmg: 4.5, kb: 5, stun: 150, fire: (c, color) => { for (const k of [0, 1]) c.spawnProjectile({ pos: at(c, 0.45 + k * 0.08, 0.9 - k * 0.5), vel: [c.forward[0] * 40, 0, 0], radius: 0.24, ttlMs: 650, pierce: false, color, maxRange: 20 }) } }, // 消音彈：無聲連發，一次兩顆小彈
    { dmg: 9, kb: 12, stun: 320, status: { kind: 'burn', ms: 1100 }, fire: bullet(44, 0.36, true) }, // 穿甲彈：貫穿、擊退大、命中者燃燒
    { dmg: 2, kb: 2, pin: 700, stun: 120, status: { kind: 'freeze', ms: 700 }, fire: bullet(30, 0.4) }, // 拘束彈：釘住並凍結原地
  ],
}

for (const cid of ['chisato', 'takina'] as const) {
  set(`${cid}.s1`, AMMO[cid][0].color, custom(cid === 'chisato' ? 'Detonics 1911／KSG（依彈種開槍）' : 'S&W M&P9L／KRISS（依彈種開槍）', {
    cd: 380, startup: 90, active: 80, recovery: 150, dmg: 5, kb: 7,
    hooks: {
      onActive(c: SkillContext) {
        const s = getAmmo(c.caster.id, cid)
        if (!s) return
        const t = currentType(s)
        if (s.reload > 0) { text(c, '裝填中…', '#e5e7eb', 600); return }
        if (!spendAmmo(s)) { text(c, '裝填中…', '#e5e7eb', 600); return }
        const sh = SHOTS[cid][s.type]
        c.def.damage = sh.dmg
        c.def.knockback = { dir: [0, 0.25, 1], base: sh.kb, scaling: sh.kb, hitstunMs: sh.stun ?? 260 }
        c.def.pinMs = sh.pin
        c.def.applyStatus = sh.status
        sh.fire(c, t.color)
        if (s.mags[s.type] <= 0) text(c, '彈匣空了！填彈', '#fca5a5', 900)
      },
    },
  }))
  set(`${cid}.s2`, AMMO[cid][0].color, custom(`彈種切換（${AMMO[cid].map((t) => t.name).join('→')}）`, {
    cd: 450, startup: 70, active: 60, recovery: 160, dmg: 0, kb: 0,
    hooks: {
      onActive(c: SkillContext) {
        const s = getAmmo(c.caster.id, cid)
        if (!s) return
        cycleAmmo(s)
        const t = currentType(s)
        text(c, `${t.name}（${s.mags[s.type]}/${t.mag}）`, t.color, 1000)
        c.fx({ kind: 'ring', pos: [c.caster.pos[0], c.caster.pos[1] + 0.5, 0], color: t.color, ttl: 400, radius: 1.5 })
      },
    },
  }))
}

// 上＋特招：跳躍連射（原本只有通用的 18.5 升力，比別人矮）——升力提高到 24，並在空中對前下方連射三發
for (const cid of ['chisato', 'takina'] as const) {
  const col = AMMO[cid][0].color
  set(`${cid}.up`, col, custom(cid === 'chisato' ? '跳躍連射（升空＋前下方三連射）' : '空中精準射擊（升空＋前下方三連射）', {
    cd: 1900, startup: 95, active: 360, recovery: 260, dmg: 5, kb: 9, radius: 1.3, hitbox: true,
    hooks: {
      onActive(c: SkillContext) {
        c.setVelocity(c.forward[0] * 3, 24, 0)
        c.fx({ kind: 'ring', pos: [c.caster.pos[0], c.caster.pos[1], 0], color: col, ttl: 340, radius: 1.8, plane: 'horizontal' })
        c.fx({ kind: 'burst', pos: [c.caster.pos[0], c.caster.pos[1], 0], color: col, ttl: 300, count: 10, speed: 5, size: 0.14 })
      },
      onTick(c: SkillContext) {
        if (c.phase !== 'active') return
        const n = Math.floor(c.phaseMs / 110)
        if (n > ((c.scratch.n as number) ?? -1) && n < 3) {
          c.scratch.n = n
          c.spawnProjectile({ pos: at(c, 0.2, 0.7), vel: [c.forward[0] * 20, -12, 0], radius: 0.3, ttlMs: 600, pierce: false, color: col, maxRange: 12 })
          c.fx({ kind: 'burst', pos: at(c, 0.2, 0.8), color: col, ttl: 160, count: 4, speed: 5, size: 0.08 })
        }
      },
    },
  }))
}
