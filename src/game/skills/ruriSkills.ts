import { runtime } from '../runtime'
import { getSkill } from './registry'
import { ruriFuel, spirit, spiritCharge } from '../tortleBridge'
import type { SkillContext, Vec3 } from '../types'

/**
 * 青木瑠璃（龍娘）重做：
 *  · 特招（K）：按住噴火。火力是一條「存量」——噴越久越弱，放開後會慢慢補回來（鬼火狀態補得更快、耗得更慢）。
 *  · 技能 2（原地按住特招）：打雷。鎖定最近的敵人，先在腳下浮現預告圈，再落下三道雷（鬼火狀態五道）。
 *  · 下＋特招：釋放冰氣。以自己為中心爆出冰環，命中的人結冰，地面留下一圈減速冰面。
 *  · 鬼火：用特招會累積，滿了身邊就會燃起環繞的鬼火——傷害、攻擊範圍提升，近戰命中會點燃，
 *    身邊的敵人會被鬼火燒到，三種特招也都變強（火更長、雷更多、冰更大）。
 */
const FIRE_MS = 2600
const REGEN = 0.25 // 每秒補回的火力（強化回復速度，更符合原作隨時吐火的體質）
const REGEN_SPIRIT = 0.45
const DRAIN = 0.32 // 每秒消耗（噴滿約 3.1 秒）
const DRAIN_SPIRIT = 0.2
const SPIRIT_MS = 18000
const LOCK_RANGE = 18 // 落雷鎖定敵人的最遠距離

const yawOf = (c: SkillContext) => Math.atan2(c.forward[0], c.forward[2])
const at = (c: SkillContext, y: number, fwd: number): Vec3 => {
  const w = c.toWorld([0, y, fwd])
  return [c.caster.pos[0] + w[0], c.caster.pos[1] + w[1], 0]
}
const isSpirit = (id: string) => (spirit[id] ?? 0) > 0

function getFuel(id: string): number {
  const now = runtime.gameMs
  const e = (ruriFuel[id] ??= { v: 1, t: now })
  const dt = Math.min(30, Math.max(0, (now - e.t) / 1000))
  e.v = Math.min(1, e.v + dt * (isSpirit(id) ? REGEN_SPIRIT : REGEN))
  e.t = now
  return e.v
}
function setFuel(id: string, v: number) {
  ruriFuel[id] = { v: Math.max(0, Math.min(1, v)), t: runtime.gameMs }
}

/** 用特招累積鬼火；滿了就進入鬼火狀態（鬼火中再用特招可以延長） */
function gain(c: SkillContext, n: number) {
  const id = c.caster.id
  if (isSpirit(id)) { spirit[id] = Math.min(SPIRIT_MS, (spirit[id] ?? 0) + n * 60); return }
  spiritCharge[id] = (spiritCharge[id] ?? 0) + n
  if (spiritCharge[id] >= 100) {
    spiritCharge[id] = 0
    spirit[id] = SPIRIT_MS
    c.fx({ kind: 'ring', pos: [...c.caster.pos], color: '#67e8f9', ttl: 600, radius: 3.2, plane: 'vertical' })
    c.fx({ kind: 'burst', pos: [...c.caster.pos], color: '#a5f3fc', ttl: 700, count: 30, speed: 7, size: 0.2 })
    c.fx({ kind: 'text', pos: [c.caster.pos[0], c.caster.pos[1] + 1.4, 0], color: '#67e8f9', ttl: 1100, text: '👻🔥' })
    c.shake(0.2)
  }
}

// ---------------------------------------------------------------- 特招：按住噴火（火力存量）
{
  const d = getSkill('ruri.s1')
  if (d) {
    d.name = '龍之吐息（按住噴火・越噴越弱・慢慢補充）'
    d.cooldownMs = 600
    const hooks = d.hooks!
    hooks.onStart = (c) => {
      c.scratch.baseD = c.caster.skill?.dmgMult ?? 1
      c.scratch.baseK = c.caster.skill?.kbMult ?? 1
      c.scratch.tick = 0
      c.scratch.f0 = getFuel(c.caster.id)
      c.fx({ kind: 'text', pos: [c.caster.pos[0], c.caster.pos[1] + 1.3, 0], color: '#fb923c', ttl: 700, text: `🔥 ${Math.round(c.scratch.f0 * 100)}%` })
    }
    hooks.onTick = (c) => {
      if (c.phase !== 'startup' || c.caster.skill?.released) return
      const id = c.caster.id
      c.setLocalVelocity(0, null, 0) // 噴火時站定
      const sp = isSpirit(id)
      const used = ((c.chargeRatio * FIRE_MS) / 1000) * (sp ? DRAIN_SPIRIT : DRAIN)
      const cur = Math.max(0, (c.scratch.f0 ?? 1) - used)
      setFuel(id, cur)
      const power = cur // 火勢：存量越低越弱
      c.scratch.tick = (c.scratch.tick ?? 0) - c.dt * 1000
      if (c.scratch.tick > 0) return
      c.scratch.tick = 90
      if (power < 0.04) return // 沒火了
      gain(c, 2.2)
      const sk = c.caster.skill
      if (sk) {
        sk.dmgMult = (c.scratch.baseD ?? 1) * (0.48 + 0.68 * power)
        sk.kbMult = (c.scratch.baseK ?? 1) * (0.45 + 0.65 * power)
        sk.hitSet.clear()
      }
      c.def.applyStatus = power > 0.35 ? { kind: 'burn', ms: sp ? 1600 : 1100 } : undefined
      const wide = sp ? 1.35 : 1.08
      const len = (1.5 + 3.8 * power) * wide
      c.strike({ offset: [0, 0.3, 0.9 + len * 0.5], radius: (0.6 + 0.8 * power) * wide, length: len })
      const hot = power > 0.5
      const col = sp ? (hot ? '#67e8f9' : '#818cf8') : hot ? '#fb923c' : '#f87171'
      // 翻湧的龍之吐息：錐形擴散火流＋沿火舌分段竄出的火團與火星，視覺上就像真的從嘴裡噴出熊熊烈火
      c.fx({ kind: 'beam', pos: at(c, 0.3, 0.65), yaw: yawOf(c), length: len, radius: (0.24 + 0.38 * power) * wide, color: col, ttl: 165 })
      for (const frac of [0.35, 0.7, 1.0]) {
        c.fx({
          kind: 'burst',
          pos: at(c, 0.3 + frac * 0.18 * power, 0.65 + len * frac),
          color: sp ? (frac > 0.6 ? '#67e8f9' : '#e0f2fe') : (frac < 0.45 ? '#fef08a' : hot ? '#fb923c' : '#ef4444'),
          ttl: 240,
          count: Math.max(3, Math.round(7 * power)),
          speed: 2.5 + 4.5 * power,
          size: (0.11 + 0.14 * frac * power) * wide,
        })
      }
    }
    hooks.onActive = (c) => {
      // 太快放開：噴一小口火球與火舌（耗 12% 火力）
      if (c.chargeRatio < 0.12) {
        const id = c.caster.id
        const f = getFuel(id)
        if (f < 0.05) return
        setFuel(id, f - 0.12)
        const sk = c.caster.skill
        if (sk) { sk.dmgMult = (c.scratch.baseD ?? 1) * (0.5 + 0.5 * f); sk.hitSet.clear() }
        const wide = isSpirit(id) ? 1.3 : 1
        c.strike({ offset: [0, 0.3, 1.9], radius: 1.0 * wide, length: 3.2 * wide })
        c.fx({ kind: 'beam', pos: at(c, 0.3, 0.65), yaw: yawOf(c), length: 3.8 * wide, radius: 0.45, color: isSpirit(id) ? '#67e8f9' : '#fb923c', ttl: 190 })
        c.fx({ kind: 'burst', pos: at(c, 0.3, 2.2), color: isSpirit(id) ? '#a5f3fc' : '#fde047', ttl: 280, count: 14, speed: 6, size: 0.18 })
        gain(c, 3)
      }
    }
  }
}

// ---------------------------------------------------------------- 技能 2：打雷
{
  const d = getSkill('ruri.s2')
  if (d) {
    Object.assign(d, {
      name: '龍角落雷（鎖定敵人・降下雷擊）',
      energyCost: 15, cooldownMs: 2200, startupMs: 340, activeMs: 140, recoveryMs: 260,
      damage: 13,
      knockback: { dir: [0, 0.9, 0.15], base: 9, scaling: 11, hitstunMs: 300 },
      applyStatus: { kind: 'shock', ms: 700 },
      hitbox: { offset: [0, 0, 0], radius: 1.2, manual: true },
      hooks: {
        onStart(c: SkillContext) { c.scratch.mk = 0 },
        onTick(c: SkillContext) {
          if (c.phase !== 'startup') return
          c.setLocalVelocity(0, null, 0)
          const e0 = c.nearestEnemy()
          // 落雷有射程：離對手太遠（例如被打飛到很遠的地方）就鎖不到，只會劈在自己前方
          const e = e0 && Math.hypot(e0.pos[0] - c.caster.pos[0], e0.pos[1] - c.caster.pos[1]) <= LOCK_RANGE ? e0 : null
          const fd = c.forward[0] >= 0 ? 1 : -1
          c.scratch.tx = e ? e.pos[0] : c.caster.pos[0] + fd * 4
          c.scratch.ty = e ? e.pos[1] : c.caster.pos[1]
          c.scratch.mk = (c.scratch.mk ?? 0) - c.dt * 1000
          if (c.scratch.mk <= 0) { // 預告圈：落雷位置
            c.scratch.mk = 90
            c.fx({ kind: 'ring', pos: [c.scratch.tx, c.scratch.ty - 0.4, 0], color: '#fde047', ttl: 160, radius: 1.3 + (c.phaseMs / 340) * 0.5 })
            c.fx({ kind: 'burst', pos: [c.caster.pos[0], c.caster.pos[1] + 0.9, 0], color: '#fde047', ttl: 200, count: 2, speed: 2.5, size: 0.08 }) // 龍角放電
          }
        },
        onActive(c: SkillContext) {
          const sp = isSpirit(c.caster.id)
          const fd = c.forward[0] >= 0 ? 1 : -1
          const tx: number = c.scratch.tx ?? c.caster.pos[0] + 4 * fd
          const ty: number = c.scratch.ty ?? c.caster.pos[1]
          const xs = sp ? [0, -1.9, 1.9, -3.8, 3.8] : [0, -1.9, 1.9]
          for (const off of xs) {
            const x = tx + off
            c.strike({ offset: [0, ty - c.caster.pos[1], (x - c.caster.pos[0]) * fd], radius: sp ? 1.5 : 1.2 })
            c.fx({ kind: 'summon', model: 'bolt', pos: [x, ty - 0.3, 0], color: sp ? '#67e8f9' : '#fde047', ttl: 420, size: 0.95, dir: 2 })
            c.fx({ kind: 'pillar', pos: [x, ty, 0], color: sp ? '#67e8f9' : '#fde047', ttl: 340, radius: 1.1 })
            c.fx({ kind: 'ring', pos: [x, ty - 0.4, 0], color: '#fef08a', ttl: 360, radius: 1.8 })
            c.fx({ kind: 'burst', pos: [x, ty, 0], color: '#fef9c3', ttl: 420, count: 14, speed: 6, size: 0.16 })
          }
          c.shake(0.3)
          gain(c, 26)
        },
      },
    })
  }
}

// ---------------------------------------------------------------- 下＋特招：釋放冰氣・結冰
{
  const d = getSkill('ruri.down')
  if (d) {
    Object.assign(d, {
      name: '冰息凍結（釋放冰氣・命中結冰）',
      energyCost: 15, cooldownMs: 2600, startupMs: 200, activeMs: 120, recoveryMs: 300,
      damage: 8,
      knockback: { dir: [0, 0.3, 0.6], base: 5, scaling: 5, radial: true, hitstunMs: 300 },
      applyStatus: { kind: 'freeze', ms: 1500 },
      hitbox: { offset: [0, 0, 0], radius: 3.2, manual: true },
      hooks: {
        onTick(c: SkillContext) {
          if (c.phase !== 'startup') return
          c.setLocalVelocity(0, null, 0)
          c.scratch.k = (c.scratch.k ?? 0) - c.dt * 1000
          if (c.scratch.k <= 0) { // 蓄冰氣：冰晶往身上聚集
            c.scratch.k = 60
            const a = Math.random() * Math.PI * 2
            c.fx({ kind: 'burst', pos: [c.caster.pos[0] + Math.cos(a) * 2, c.caster.pos[1] + Math.sin(a) * 1.4, 0], color: '#bae6fd', ttl: 220, count: 3, speed: 1.5, size: 0.1 })
          }
        },
        onActive(c: SkillContext) {
          const sp = isSpirit(c.caster.id)
          const r = sp ? 4.4 : 3.3
          c.strike({ offset: [0, 0, 0], radius: r })
          const pos: Vec3 = [c.caster.pos[0], c.caster.pos[1], 0]
          const ground: Vec3 = [c.caster.pos[0], Math.max(0, c.caster.pos[1] - 0.35), 0]
          c.fx({ kind: 'ring', pos, color: '#e0f2fe', ttl: 520, radius: r, plane: 'vertical' })
          c.fx({ kind: 'ring', pos: ground, color: '#7dd3fc', ttl: 600, radius: r })
          c.fx({ kind: 'burst', pos, color: '#e0f2fe', ttl: 650, count: 34, speed: 8, size: 0.2 })
          c.fx({ kind: 'burst', pos, color: '#7dd3fc', ttl: 650, count: 20, speed: 5, size: 0.16 })
          c.spawnZone(ground, { radius: r, durationMs: 2400, slowFactor: 0.42, color: '#7dd3fc', damagePerSec: 0 }) // 冰面減速
          c.shake(0.2)
          gain(c, 26)
        },
      },
    })
  }
}

// ---------------------------------------------------------------- 其他特招也會累積鬼火
for (const id of ['ruri.side', 'ruri.up']) {
  const d = getSkill(id)
  if (!d) continue
  const prev = d.hooks?.onActive
  d.hooks = { ...d.hooks, onActive(c: SkillContext) { gain(c, 12); prev?.(c) } }
}
