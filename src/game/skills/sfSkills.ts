import { getSkill } from './registry'
import { denjin } from '../tortleBridge'
import type { SkillContext, SkillDef, Vec3 } from '../types'

/**
 * 《快打旋風》隆／春麗：依《快打旋風 6》招式表補強。
 *
 * 隆
 *  · 特招 K    波動拳；有「電刃練氣」時變大、變快、變痛（只強化一次）
 *  · 左右＋K   龍卷旋風腳（原本就有）
 *  · 上＋K     昇龍拳（原本就有）
 *  · 下＋K     電刃練氣：替自己充電，強化下一次波動拳／波掌擊／超必殺（最多 1 層，約 15 秒內有效）
 *  · 技能 2    波掌擊：掌底短距爆發；電刃強化後命中會把對手打浮空，方便追擊
 *  · 前傾斜    上段足刀蹴（改名對應原作）
 *  · 超必殺    真空波動拳 → 真・昇龍拳：自己傷害越高威力越大（原作「低血量時威力提升」），有電刃再 ×1.25
 * 春麗
 *  · 百裂腳    空中也能用：在空中會緩緩下沉並往斜下連續踢（空中百裂腳）
 */
const yawOf = (c: SkillContext) => Math.atan2(c.forward[0], c.forward[2])
const at = (c: SkillContext, y: number, fwd: number): Vec3 => {
  const w = c.toWorld([0, y, fwd])
  return [c.caster.pos[0] + w[0], c.caster.pos[1] + w[1], 0]
}
const RYU = '#38bdf8'
const CHN = '#60a5fa'

/** 這次出招是否吃到電刃強化（吃到就消耗） */
function takeDenjin(c: SkillContext): boolean {
  const id = c.caster.id
  if ((denjin[id] ?? 0) > 0) { denjin[id] = 0; return true }
  return false
}
function boost(c: SkillContext, dmg: number, kb: number) {
  const sk = c.caster.skill
  if (sk) { sk.dmgMult = (sk.dmgMult ?? 1) * dmg; sk.kbMult = (sk.kbMult ?? 1) * kb }
}

// ================================================================ 隆
{
  const d = getSkill('ryu.fTilt')
  if (d) d.name = '上段足刀蹴'
}

// 波動拳：電刃強化版更大更快更痛
{
  const d = getSkill('ryu.hadoken')
  if (d) {
    d.projectile = undefined
    d.hooks = {
      onStart(c: SkillContext) {
        c.scratch.ch = takeDenjin(c)
        if (c.scratch.ch) boost(c, 1.45, 1.2)
      },
      onActive(c: SkillContext) {
        const ch = !!c.scratch.ch
        c.spawnProjectile({
          pos: at(c, 0.12, 0.9),
          vel: [c.forward[0] * (ch ? 24 : 17.5), 0, 0],
          radius: ch ? 0.74 : 0.48,
          ttlMs: 1250,
          color: ch ? '#a5f3fc' : RYU,
          explodeRadius: ch ? 1.5 : undefined,
        })
        c.fx({ kind: 'ring', pos: at(c, 0.12, 0.9), color: ch ? '#e0f2fe' : '#bae6fd', ttl: 240, radius: ch ? 1.7 : 1.2, plane: 'vertical' })
        if (ch) c.fx({ kind: 'burst', pos: at(c, 0.12, 0.9), color: '#a5f3fc', ttl: 300, count: 14, speed: 7, size: 0.14 })
      },
    }
  }
}

// 電刃練氣（下＋K）：替自己充電
{
  const d = getSkill('ryu.focus')
  if (d) {
    Object.assign(d, {
      name: '電刃練氣（強化下一招）',
      energyCost: 0, cooldownMs: 3200, startupMs: 150, activeMs: 60, recoveryMs: 240,
      damage: 0, knockback: { dir: [0, 0, 0], base: 0, scaling: 0 },
      hitbox: undefined,
      hooks: {
        onActive(c: SkillContext) {
          denjin[c.caster.id] = 15000
          const p: Vec3 = [...c.caster.pos]
          c.fx({ kind: 'ring', pos: p, color: '#38bdf8', ttl: 520, radius: 2.4, plane: 'vertical' })
          c.fx({ kind: 'ring', pos: [p[0], Math.max(0, p[1] - 0.4), 0], color: '#e0f2fe', ttl: 460, radius: 2.0 })
          c.fx({ kind: 'burst', pos: p, color: '#7dd3fc', ttl: 600, count: 28, speed: 8, size: 0.16 })
          c.shake(0.2)
        },
      },
    } as Partial<SkillDef>)
  }
}

// 波掌擊（技能 2）：掌底短距爆發；電刃強化後把人打浮空
{
  const d = getSkill('ryu.shakunetsu')
  if (d) {
    Object.assign(d, {
      name: '波掌擊（掌底爆發・電刃浮空）',
      energyCost: 12, cooldownMs: 1800, startupMs: 130, activeMs: 100, recoveryMs: 280,
      damage: 11, knockback: { dir: [0, 0.3, 1], base: 10, scaling: 11, hitstunMs: 300 },
      hitbox: { offset: [0, 0.15, 1.15], radius: 1.35 },
      hooks: {
        onStart(c: SkillContext) {
          const ch = takeDenjin(c)
          c.scratch.ch = ch
          if (ch) boost(c, 1.35, 1.15)
          d.knockback = ch ? { dir: [0, 1.1, 0.35], base: 12, scaling: 12, hitstunMs: 520 } : { dir: [0, 0.3, 1], base: 10, scaling: 11, hitstunMs: 300 }
        },
        onActive(c: SkillContext) {
          const ch = !!c.scratch.ch
          const p = at(c, 0.15, 1.25)
          c.setLocalVelocity(0, null, 4)
          c.fx({ kind: 'ring', pos: p, color: ch ? '#e0f2fe' : RYU, ttl: 300, radius: ch ? 2.0 : 1.5, plane: 'vertical' })
          c.fx({ kind: 'burst', pos: p, color: ch ? '#a5f3fc' : '#bae6fd', ttl: 320, count: ch ? 22 : 12, speed: 7, size: 0.15 })
          c.shake(ch ? 0.4 : 0.22)
        },
      },
    } as Partial<SkillDef>)
  }
}

// 真空波動拳 → 真・昇龍拳：自己傷害越高威力越大；有電刃再強化
{
  const d = getSkill('ryu.shinku')
  const prev = d?.hooks?.onStart
  if (d) {
    d.hooks = {
      ...d.hooks,
      onStart(c: SkillContext) {
        prev?.(c)
        const ch = takeDenjin(c)
        boost(c, (1 + Math.min(0.6, c.caster.damage / 250)) * (ch ? 1.25 : 1), ch ? 1.1 : 1)
      },
    }
  }
}

// ================================================================ 春麗
// 空中百裂腳：在空中會緩緩下沉並往斜下連續踢
{
  const d = getSkill('chunli.hyakuretsu')
  if (d) {
    d.name = '百裂腳（地面／空中）'
    d.hooks = {
      onStart(c: SkillContext) {
        c.scratch.air = !c.caster.grounded
        if (c.scratch.air) { c.setGravityScale(0.12); c.setVelocity(c.forward[0] * 1.5, 0.5, 0) }
      },
      onTick(c: SkillContext) {
        if (c.phase !== 'active') return
        const air = !!c.scratch.air
        if (air) c.setLocalVelocity(0, -1.4, 2.5)
        c.scratch.hk = (c.scratch.hk ?? 0) - c.dt * 1000
        if (c.scratch.hk <= 0) {
          c.scratch.hk = 75
          c.strike(air ? { offset: [0, -0.5, 1.0], radius: 1.3 } : undefined)
          c.fx({ kind: 'slash', pos: at(c, air ? -0.4 + Math.random() * 0.5 : -0.15 + Math.random() * 0.55, 1.05), yaw: yawOf(c), plane: 'horizontal', tilt: (Math.random() - 0.5) * 0.8 + (air ? -0.5 : 0), color: Math.random() > 0.4 ? CHN : '#ffffff', ttl: 200, radius: 1.35 })
        }
      },
      onEnd(c: SkillContext) { c.setGravityScale(1) },
    }
  }
}
// 前傾斜／上傾斜改名對應原作特殊技
{
  const f = getSkill('chunli.fTilt')
  if (f) f.name = '追突拳'
  const u = getSkill('chunli.uTilt')
  if (u) u.name = '天空腳'
  const dn = getSkill('chunli.dTilt')
  if (dn) dn.name = '鶴腳落'
}
