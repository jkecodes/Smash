import { getSkill, registerSkill } from './registry'
import { runtime, removeSummon } from '../runtime'
import { guardianWeapon } from '../tortleBridge'
import type { SkillContext, SkillDef, Vec3 } from '../types'

export { guardianWeapon }

/**
 * 16 位新角色專屬招牌機制強化：
 *  · Ted Lutz（Subway Surfers）：吹哨分離／召回搭檔警犬「Dog」，並與主人共用 % 損傷數值！
 *  · 亡靈契約師（Slay the Spire 2）：召喚白骨左手「Osty」協戰與厄運爆發
 *  · 故障機器人（Slay the Spire 2）：引導雷電／冰霜法球環繞自動攻擊
 *  · 愚者（Slay the Spire 2）：蓄力翡翠長箭＋高塔卡牌連招
 *  · 小美人魚（NIKKE）：言靈「禁止移動」泡泡爆發控場（氣絕／結凍）
 *  · 小騎士（空洞騎士）＆ 喬瑟夫（JOJO）：聚集靈魂／波紋呼吸回血
 */
const at = (c: SkillContext, y: number, fwd: number): Vec3 => {
  const w = c.toWorld([0, y, fwd])
  return [c.caster.pos[0] + w[0], c.caster.pos[1] + w[1], 0]
}

// Ted Lutz 搭檔警犬 Dog 陣亡紀錄：一旦被擊飛出界，直到 Ted Lutz 掉命重生（或新開局）前都不會復活！
const tedDogKo: Partial<Record<string, { stocks: number; stageTime: number }>> = {}
export function markTedDogKo(ownerId: string, stocks: number, stageTime: number) {
  tedDogKo[ownerId] = { stocks, stageTime }
}
export function isTedDogKo(ownerId: string, stocks: number, stageTime: number): boolean {
  const rec = tedDogKo[ownerId]
  if (!rec) return false
  if (stocks !== rec.stocks || stageTime < rec.stageTime) {
    delete tedDogKo[ownerId]
    return false
  }
  return true
}

// Ted Lutz：警察與忠犬搭檔 Dog 可隨時分離／召回，共用 % 損傷數值，且 Dog 被擊飛出界後直到主人掉命前不會重生！
{
  const s2 = getSkill('tedlutz.s2')
  if (s2) {
    Object.assign(s2, {
      name: '吹哨！警犬 Dog 分離突擊',
      cooldownMs: 1400,
      hooks: {
        onActive(c: SkillContext) {
          if (isTedDogKo(c.caster.id, c.caster.stocks, runtime.stageTime)) return
          const existing = runtime.summons.find((s) => s.owner === c.caster.id && s.label === 'Dog')
          if (existing) {
            // Dog 已在場上分離：吹哨讓 Dog 立刻撲向最近敵人！
            existing.ttlMs = Math.max(existing.ttlMs, 16000)
            existing.vel = [c.forward[0] * 16, 2.2, 0]
            c.fx({ kind: 'ring', pos: [...existing.pos], color: '#dc2626', ttl: 340, radius: 1.5, plane: 'vertical' })
          } else {
            c.spawnSummon({
              kind: 'puppet', behavior: 'chase', durationMs: 24000, explodeOnHit: false,
              damage: 6.5, kbBase: 8, kbScaling: 8.5, speed: 12.5, radius: 0.68,
              color: '#f5efe0', label: 'Dog',
            })
            c.fx({ kind: 'ring', pos: at(c, 0.2, 0.8), color: '#dc2626', ttl: 380, radius: 1.6, plane: 'vertical' })
          }
        },
      },
    } as Partial<SkillDef>)
  }
  const down = getSkill('tedlutz.down')
  if (down) {
    Object.assign(down, {
      name: '吹哨！Dog 分離 ⇄ 召回身邊',
      cooldownMs: 750, startupMs: 70, activeMs: 90, recoveryMs: 140,
      damage: 4, knockback: { dir: [0, 0.35, 0.8], base: 6, scaling: 6, radial: true, hitstunMs: 180 },
      hitbox: { offset: [0, 0.1, 0], radius: 1.6 },
      hooks: {
        onActive(c: SkillContext) {
          if (isTedDogKo(c.caster.id, c.caster.stocks, runtime.stageTime)) return
          const existing = runtime.summons.find((s) => s.owner === c.caster.id && s.label === 'Dog')
          if (existing) {
            c.fx({ kind: 'ring', pos: [...existing.pos], color: '#65a30d', ttl: 340, radius: 1.4, plane: 'vertical' })
            removeSummon(existing.id)
            c.fx({ kind: 'text', pos: [c.caster.pos[0], c.caster.pos[1] + 1.6, 0], color: '#f5efe0', ttl: 750, text: '吹哨召回 Dog！' })
          } else {
            c.spawnSummon({
              kind: 'puppet', behavior: 'chase', durationMs: 24000, explodeOnHit: false,
              damage: 6.5, kbBase: 8, kbScaling: 8.5, speed: 12.5, radius: 0.68,
              color: '#f5efe0', label: 'Dog',
            })
            c.fx({ kind: 'ring', pos: at(c, 0.2, 0.8), color: '#dc2626', ttl: 360, radius: 1.5, plane: 'vertical' })
          }
        },
      },
    } as Partial<SkillDef>)
  }
}

// ── Slay the Spire 2（愚者 Fool）：蓄力翡翠長箭 ＋ 高塔卡牌技能（雜技翻滾／毒荊陷阱／箭雨連發） ──
{
  // s1：蓄力翡翠長箭（按住拉弓蓄力！滿蓄力貫穿三連翡翠箭）
  const fS1 = getSkill('stsFool.s1')
  if (fS1) {
    Object.assign(fS1, {
      name: '蓄力翡翠長箭（按住拉弓蓄力！）',
      cooldownMs: 1050, startupMs: 95, activeMs: 110, recoveryMs: 210,
      damage: 9.5, knockback: { dir: [0, 0.24, 1], base: 9, scaling: 10, hitstunMs: 260 },
      charge: { maxMs: 950, damageMult: [1, 1.9], knockbackMult: [1, 1.55] },
      hooks: {
        onActive(c: SkillContext) {
          const cr = c.chargeRatio ?? 0
          const spd = 25 + cr * 15
          c.spawnProjectile({
            pos: at(c, 0.25, 0.9),
            vel: [c.forward[0] * spd, 0, 0],
            radius: 0.44 + cr * 0.22,
            ttlMs: 820,
            pierce: cr >= 0.45,
            color: '#4ade80',
            maxRange: 17 + cr * 9,
          })
          if (cr >= 0.72) {
            c.spawnProjectile({ pos: at(c, 0.48, 0.85), vel: [c.forward[0] * (spd * 0.92), 3.0, 0], radius: 0.36, ttlMs: 700, pierce: true, color: '#86efac', maxRange: 18 })
            c.spawnProjectile({ pos: at(c, 0.02, 0.85), vel: [c.forward[0] * (spd * 0.92), -3.0, 0], radius: 0.36, ttlMs: 700, pierce: true, color: '#86efac', maxRange: 18 })
          }
          c.fx({ kind: 'ring', pos: at(c, 0.25, 0.85), color: '#4ade80', ttl: 260, radius: 1.2 + cr * 0.8, plane: 'vertical' })
        },
      },
    } as Partial<SkillDef>)
  }

  // side：卡牌「雜技翻滾（Acrobatics）」——無敵翻滾突進並順手射出快箭
  const fSide = getSkill('stsFool.side')
  if (fSide) {
    const prev = fSide.hooks?.onActive
    fSide.hooks = {
      ...fSide.hooks,
      onActive(c: SkillContext) {
        c.caster.invulnMs = Math.max(c.caster.invulnMs, 150)
        prev?.(c)
        c.spawnProjectile({ pos: at(c, 0.22, 0.85), vel: [c.forward[0] * 26, 0, 0], radius: 0.38, ttlMs: 580, pierce: false, color: '#86efac', maxRange: 13 })
      },
    }
  }

  // down：卡牌「蒺藜陷阱（Caltrops）」——於地面撒下翡翠荊棘毒區
  const fDown = getSkill('stsFool.down')
  if (fDown) {
    Object.assign(fDown, {
      name: '高塔卡牌・蒺藜毒陣（Caltrops）',
      cooldownMs: 1800, startupMs: 90, activeMs: 120, recoveryMs: 200,
      damage: 7, knockback: { dir: [0, 0.45, 0.8], base: 8, scaling: 8, radial: true, hitstunMs: 240 },
      hitbox: { offset: [0, 0.1, 0], radius: 2.0 },
      hooks: {
        onActive(c: SkillContext) {
          c.spawnZone(at(c, -0.25, 1.4), { radius: 2.4, durationMs: 3600, slowFactor: 0.72, color: '#4ade80', damagePerSec: 9 })
          c.fx({ kind: 'ring', pos: at(c, -0.2, 1.4), color: '#86efac', ttl: 380, radius: 2.4 })
        },
      },
    } as Partial<SkillDef>)
  }

  // s2：卡牌「箭雨齊發（Arrow Storm）」——三連扇形翡翠魔箭齊射
  const fS2 = getSkill('stsFool.s2')
  if (fS2) {
    Object.assign(fS2, {
      name: '高塔卡牌・翡翠箭雨（三連扇射）',
      cooldownMs: 1500, startupMs: 100, activeMs: 120, recoveryMs: 230,
      damage: 7, knockback: { dir: [0, 0.25, 1], base: 8.5, scaling: 9, hitstunMs: 240 },
      hooks: {
        onActive(c: SkillContext) {
          for (const vy of [-3.8, 0, 3.8]) {
            c.spawnProjectile({ pos: at(c, 0.25, 0.9), vel: [c.forward[0] * 26, vy, 0], radius: 0.4, ttlMs: 740, pierce: false, color: '#4ade80', maxRange: 16 })
          }
          c.fx({ kind: 'ring', pos: at(c, 0.25, 0.9), color: '#eab308', ttl: 300, radius: 1.6, plane: 'vertical' })
        },
      },
    } as Partial<SkillDef>)
  }
}

// 亡靈契約師（The Necrobinder）：卡牌「召喚 Osty」、「厄運（Doom）」、「白骨衝鋒」、「靈魂收割（Reap）」
{
  const nS1 = getSkill('stsNecro.s1')
  if (nS1) {
    Object.assign(nS1, {
      name: '高塔卡牌・厄運詛咒（Doom）',
      cooldownMs: 1250, startupMs: 100, activeMs: 110, recoveryMs: 220,
      damage: 9, knockback: { dir: [0, 0.3, 1], base: 9, scaling: 10, hitstunMs: 260 },
      hooks: {
        onActive(c: SkillContext) {
          c.spawnProjectile({ pos: at(c, 0.25, 0.9), vel: [c.forward[0] * 20, 0, 0], radius: 0.52, ttlMs: 850, pierce: false, explodeRadius: 2.3, color: '#a855f7', maxRange: 16 })
          c.fx({ kind: 'ring', pos: at(c, 0.25, 0.9), color: '#38bdf8', ttl: 300, radius: 1.5, plane: 'vertical' })
        },
      },
    } as Partial<SkillDef>)
  }
  const nSide = getSkill('stsNecro.side')
  if (nSide) {
    Object.assign(nSide, {
      name: '高塔卡牌・Osty 白骨猛擊（Skeletal Smash）',
      cooldownMs: 1450, startupMs: 90, activeMs: 280, recoveryMs: 230,
      damage: 11, knockback: { dir: [0, 0.35, 1], base: 10.5, scaling: 11, hitstunMs: 280 },
      hitbox: { offset: [0, 0.15, 1.55], radius: 1.8 },
      hooks: {
        onActive(c: SkillContext) {
          c.setLocalVelocity(0, 0, 32)
          c.scratch.dt = 0
          c.fx({ kind: 'afterimage', pos: [...c.caster.pos], yaw: c.forward[0] >= 0 ? Math.PI / 2 : -Math.PI / 2, color: '#38bdf8', ttl: 380 })
          c.fx({ kind: 'beam', pos: at(c, 0.2, 0.8), yaw: c.forward[0] >= 0 ? Math.PI / 2 : -Math.PI / 2, length: 7.4, radius: 0.32, color: '#e2e8f0', ttl: 300 })
          c.fx({ kind: 'burst', pos: at(c, 0.2, 1.4), color: '#38bdf8', ttl: 380, count: 16, speed: 6, size: 0.15 })
        },
        onTick(c: SkillContext) {
          if (c.phase !== 'active') return
          c.setLocalVelocity(0, 0, 29)
          c.scratch.dt = (c.scratch.dt ?? 0) - c.dt * 1000
          if (c.scratch.dt <= 0) {
            c.scratch.dt = 75
            c.fx({ kind: 'afterimage', pos: [...c.caster.pos], yaw: c.forward[0] >= 0 ? Math.PI / 2 : -Math.PI / 2, color: '#a855f7', ttl: 300 })
          }
        },
      },
    } as Partial<SkillDef>)
  }
  const down = getSkill('stsNecro.down')
  if (down) {
    const prev = down.hooks?.onActive
    down.hooks = {
      ...down.hooks,
      onActive(c: SkillContext) {
        prev?.(c)
        c.spawnSummon({
          kind: 'puppet', behavior: 'chase', durationMs: 5600,
          damage: 7, kbBase: 9, kbScaling: 9, speed: 11.5, radius: 0.78,
          color: '#e2e8f0', label: 'Osty',
        })
        c.fx({ kind: 'ring', pos: at(c, 0.3, 0.8), color: '#a855f7', ttl: 420, radius: 1.8, plane: 'vertical' })
      },
    }
  }
  const nS2 = getSkill('stsNecro.s2')
  if (nS2) {
    Object.assign(nS2, {
      name: '高塔卡牌・靈魂收割（Reap 鐮刀吸血）',
      cooldownMs: 2200, startupMs: 120, activeMs: 190, recoveryMs: 260,
      damage: 12, knockback: { dir: [0, 0.45, 0.9], base: 10, scaling: 11, radial: true, hitstunMs: 290 },
      hitbox: { offset: [0, 0.2, 0], radius: 2.9 },
      hooks: {
        onActive(c: SkillContext) {
          c.caster.damage = Math.max(0, c.caster.damage - 7)
          c.spawnZone(at(c, -0.2, 0.4), { radius: 2.6, durationMs: 3200, slowFactor: 0.78, color: '#a855f7', damagePerSec: 8 })
          c.fx({ kind: 'slash', pos: [c.caster.pos[0], c.caster.pos[1] + 0.2, 0], yaw: 0, plane: 'horizontal', color: '#f472b6', ttl: 340, radius: 3.1 })
          c.fx({ kind: 'ring', pos: [...c.caster.pos], color: '#38bdf8', ttl: 420, radius: 3.0 })
        },
      },
    } as Partial<SkillDef>)
  }
}

// 故障機器人（The Defect）：卡牌「電擊 Zap」、「冰川推進 Glacier」、「引導法球 Channel」、「雙重釋放 Dualcast」
{
  const dSide = getSkill('stsDefect.side')
  if (dSide) {
    Object.assign(dSide, {
      name: '高塔卡牌・冰川推進（Glacier）',
      cooldownMs: 1450, startupMs: 85, activeMs: 220, recoveryMs: 220,
      damage: 9.5, knockback: { dir: [0, 0.3, 1], base: 9.5, scaling: 10, hitstunMs: 260 },
      hitbox: { offset: [0, 0.15, 1.1], radius: 1.5 },
      hooks: {
        onActive(c: SkillContext) {
          c.caster.invulnMs = Math.max(c.caster.invulnMs, 140)
          c.setLocalVelocity(0, 0, 26)
          c.spawnZone(at(c, -0.25, -0.3), { radius: 2.1, durationMs: 2800, slowFactor: 0.68, color: '#7dd3fc', damagePerSec: 6 })
          c.fx({ kind: 'ring', pos: [...c.caster.pos], color: '#38bdf8', ttl: 340, radius: 1.8, plane: 'vertical' })
        },
      },
    } as Partial<SkillDef>)
  }
  const down = getSkill('stsDefect.down')
  if (down) {
    const prev = down.hooks?.onActive
    down.hooks = {
      ...down.hooks,
      onActive(c: SkillContext) {
        prev?.(c)
        c.spawnSummon({
          kind: 'drone', behavior: 'orbit', durationMs: 6800,
          damage: 5.5, kbBase: 6, kbScaling: 7, speed: 11, radius: 0.45,
          color: '#38bdf8', fireIntervalMs: 640,
        })
        c.fx({ kind: 'ring', pos: [...c.caster.pos], color: '#38bdf8', ttl: 420, radius: 1.7 })
      },
    }
  }
  const dS2 = getSkill('stsDefect.s2')
  if (dS2) {
    Object.assign(dS2, {
      name: '高塔卡牌・雙重釋放（Dualcast 雷暗雙球）',
      cooldownMs: 1700, startupMs: 110, activeMs: 140, recoveryMs: 240,
      damage: 8.5, knockback: { dir: [0, 0.3, 1], base: 9, scaling: 10, hitstunMs: 260 },
      hooks: {
        onActive(c: SkillContext) {
          c.spawnProjectile({ pos: at(c, 0.35, 0.9), vel: [c.forward[0] * 25, 1.5, 0], radius: 0.46, ttlMs: 800, pierce: true, color: '#fde047', maxRange: 17 })
          c.spawnProjectile({ pos: at(c, 0.05, 0.9), vel: [c.forward[0] * 19, -1.2, 0], radius: 0.54, ttlMs: 900, pierce: false, explodeRadius: 2.5, color: '#a855f7', maxRange: 15 })
          c.fx({ kind: 'burst', pos: at(c, 0.25, 0.8), color: '#38bdf8', ttl: 380, count: 16, speed: 6, size: 0.14 })
        },
      },
    } as Partial<SkillDef>)
  }
}

// 儲君（The Regent）：卡牌「君王之刃（Sovereign Blade）」、「凝聚星光（Gather Light）」
{
  const rSide = getSkill('stsRegent.side')
  if (rSide) {
    Object.assign(rSide, {
      name: '高塔卡牌・君王之刃（Sovereign Blade）',
      cooldownMs: 1500, startupMs: 95, activeMs: 320, recoveryMs: 210,
      damage: 12, knockback: { dir: [0, 0.35, 1], base: 11, scaling: 11.5, hitstunMs: 290 },
      hitbox: { offset: [0, 0.2, 1.6], radius: 1.8 },
      hooks: {
        onStart(c: SkillContext) { c.scratch.trail = 0 },
        onActive(c: SkillContext) {
          c.setLocalVelocity(0, 0.5, 34)
          c.fx({ kind: 'beam', pos: at(c, 0.2, 0.6), yaw: c.forward[0] >= 0 ? Math.PI / 2 : -Math.PI / 2, length: 9.5, radius: 0.34, color: '#fde047', ttl: 340 })
          c.fx({ kind: 'slash', pos: at(c, 0.25, 1.5), yaw: c.forward[0] >= 0 ? Math.PI / 2 : -Math.PI / 2, plane: 'vertical', color: '#f59e0b', ttl: 300, radius: 2.5 })
        },
        onTick(c: SkillContext) {
          if (c.phase !== 'active') return
          c.setLocalVelocity(0, 0.3, 32)
          c.scratch.trail = (c.scratch.trail ?? 0) - c.dt * 1000
          if (c.scratch.trail <= 0) {
            c.scratch.trail = 45
            c.fx({ kind: 'afterimage', pos: [...c.caster.pos], yaw: c.forward[0] >= 0 ? Math.PI / 2 : -Math.PI / 2, color: '#fde047', ttl: 260 })
          }
        },
      },
    } as Partial<SkillDef>)
  }
  const rDown = getSkill('stsRegent.down')
  if (rDown) {
    Object.assign(rDown, {
      name: '高塔卡牌・凝聚星光（Gather Light 回血）',
      cooldownMs: 2100, startupMs: 110, activeMs: 140, recoveryMs: 210,
      damage: 7, knockback: { dir: [0, 0.5, 0.8], base: 8.5, scaling: 9, radial: true, hitstunMs: 240 },
      hitbox: { offset: [0, 0.2, 0], radius: 2.3 },
      hooks: {
        onActive(c: SkillContext) {
          c.caster.damage = Math.max(0, c.caster.damage - 6)
          c.caster.invulnMs = Math.max(c.caster.invulnMs, 150)
          c.fx({ kind: 'ring', pos: [...c.caster.pos], color: '#fde047', ttl: 420, radius: 2.5, plane: 'vertical' })
          c.fx({ kind: 'burst', pos: [...c.caster.pos], color: '#38bdf8', ttl: 440, count: 16, speed: 5.5, size: 0.14 })
        },
      },
    } as Partial<SkillDef>)
  }
}

// ── NIKKE 小美人魚（Little Mermaid / Siren）：科幻泡沫衝鋒槍連射＋言靈禁止移動＋追蹤爆裂泡群！ ──
{
  // s1：深海泡沫衝鋒槍（4 連發高速虹彩泡彈）
  const s1 = getSkill('siren.s1')
  if (s1) {
    Object.assign(s1, {
      name: '深海泡沫衝鋒槍（4 連射）',
      cooldownMs: 980, startupMs: 75, activeMs: 260, recoveryMs: 180,
      damage: 4.0, knockback: { dir: [0, 0.2, 1], base: 6.5, scaling: 7.5, hitstunMs: 210 },
      hooks: {
        onStart(c: SkillContext) { c.scratch.k = 0; c.scratch.t = 0 },
        onTick(c: SkillContext) {
          if (c.phase !== 'active') return
          c.scratch.t = (c.scratch.t ?? 0) - c.dt * 1000
          if (c.scratch.t > 0 || (c.scratch.k ?? 0) >= 4) return
          c.scratch.t = 62
          const k = (c.scratch.k = (c.scratch.k ?? 0) + 1)
          const spread = (k % 2 === 0 ? 1 : -1) * 0.9
          c.spawnProjectile({ pos: at(c, 0.22, 0.9), vel: [c.forward[0] * 29, spread, 0], radius: 0.38, ttlMs: 650, pierce: false, color: k % 2 ? '#2dd4bf' : '#e879f9', maxRange: 16 })
          c.fx({ kind: 'burst', pos: at(c, 0.22, 0.9), color: '#7dd3fc', ttl: 180, count: 4, speed: 4, size: 0.1 })
        },
      },
    } as Partial<SkillDef>)
  }

  // side：泡沫滑步連射（短無敵高速滑步＋雙連泡彈）
  const side = getSkill('siren.side')
  if (side) {
    Object.assign(side, {
      name: '泡沫滑步突進連射',
      cooldownMs: 1350, startupMs: 75, activeMs: 250, recoveryMs: 210,
      damage: 8.5, knockback: { dir: [0, 0.3, 1], base: 9.5, scaling: 10, hitstunMs: 260 },
      hitbox: { offset: [0, 0.15, 1.2], radius: 1.5 },
      hooks: {
        onActive(c: SkillContext) {
          c.caster.invulnMs = Math.max(c.caster.invulnMs, 150)
          c.setLocalVelocity(0, 0, 29)
          c.spawnProjectile({ pos: at(c, 0.25, 0.9), vel: [c.forward[0] * 27, 1.2, 0], radius: 0.42, ttlMs: 650, pierce: false, color: '#2dd4bf', maxRange: 15 })
          c.spawnProjectile({ pos: at(c, 0.15, 0.9), vel: [c.forward[0] * 27, -1.2, 0], radius: 0.42, ttlMs: 650, pierce: false, color: '#c084fc', maxRange: 15 })
          c.fx({ kind: 'afterimage', pos: [...c.caster.pos], yaw: c.forward[0] >= 0 ? Math.PI / 2 : -Math.PI / 2, color: '#2dd4bf', ttl: 340 })
        },
        onTick(c: SkillContext) {
          if (c.phase !== 'active') return
          c.setLocalVelocity(0, 0, 25)
        },
      },
    } as Partial<SkillDef>)
  }

  // down：言靈「禁止移動！」——大範圍音波結界爆發＋強制定身控場
  const down = getSkill('siren.down')
  if (down) {
    Object.assign(down, {
      name: '言靈・「禁止移動！」（範圍定身）',
      cooldownMs: 2100, startupMs: 100, activeMs: 150, recoveryMs: 220,
      damage: 8, knockback: { dir: [0, 0.2, 0.4], base: 4.5, scaling: 4, radial: true, hitstunMs: 260 },
      hitbox: { offset: [0, 0.2, 0], radius: 4.0 },
      applyStatus: { kind: 'freeze', ms: 1350 },
      hooks: {
        onActive(c: SkillContext) {
          c.fx({ kind: 'ring', pos: [...c.caster.pos], color: '#2dd4bf', ttl: 420, radius: 4.0, plane: 'vertical' })
          c.fx({ kind: 'ring', pos: [...c.caster.pos], color: '#e879f9', ttl: 380, radius: 3.4 })
          c.fx({ kind: 'text', pos: [c.caster.pos[0], c.caster.pos[1] + 1.65, 0], color: '#2dd4bf', ttl: 900, text: '言靈：禁止移動！' })
        },
      },
    } as Partial<SkillDef>)
  }

  // s2：古童話・追蹤爆裂泡群（3 顆自動追蹤引爆大泡泡！）
  const s2 = getSkill('siren.s2')
  if (s2) {
    Object.assign(s2, {
      name: '古童話・追蹤爆裂泡群（3 連追蹤泡）',
      cooldownMs: 1950, startupMs: 110, activeMs: 160, recoveryMs: 240,
      damage: 7.5, knockback: { dir: [0, 0.45, 0.9], base: 9.5, scaling: 10.5, hitstunMs: 270 },
      hooks: {
        onActive(c: SkillContext) {
          for (const vy of [-4.2, 0, 4.2]) {
            c.spawnProjectile({
              pos: at(c, 0.3, 0.9),
              vel: [c.forward[0] * 17, vy, 0],
              radius: 0.56,
              ttlMs: 1300,
              pierce: false,
              explodeRadius: 2.35,
              homing: 3.8,
              color: vy === 0 ? '#e879f9' : '#2dd4bf',
              maxRange: 19,
            })
          }
          c.fx({ kind: 'ring', pos: at(c, 0.25, 0.8), color: '#c084fc', ttl: 340, radius: 1.9, plane: 'vertical' })
        },
      },
    } as Partial<SkillDef>)
  }
}

// ── 空洞騎士（小騎士）：完整原作三大暗影法術＋暗影披風＋聚集回血 ──
{
  // s1：暗影之魂（Shade Soul / 復仇之魂）——貫穿黑白虛空靈魂波
  const s1 = getSkill('hkKnight.s1')
  if (s1) {
    Object.assign(s1, {
      name: '暗影之魂（Shade Soul）',
      cooldownMs: 1200, startupMs: 90, activeMs: 120, recoveryMs: 220,
      damage: 10, knockback: { dir: [0, 0.25, 1], base: 9.5, scaling: 10, hitstunMs: 260 },
      hooks: {
        onActive(c: SkillContext) {
          c.spawnProjectile({ pos: at(c, 0.2, 0.9), vel: [c.forward[0] * 26, 0, 0], radius: 0.68, ttlMs: 700, pierce: true, color: '#f8fafc', maxRange: 14 })
          c.fx({ kind: 'ring', pos: at(c, 0.2, 0.8), color: '#f8fafc', ttl: 260, radius: 1.5, plane: 'vertical' })
          c.fx({ kind: 'burst', pos: at(c, 0.2, 1.0), color: '#1e293b', ttl: 380, count: 14, speed: 6, size: 0.16 })
        },
      },
    } as Partial<SkillDef>)
  }

  // side：暗影披風（Shade Cloak）——短暫無敵暗影穿身衝刺＋骨釘衝刺斬
  const side = getSkill('hkKnight.side')
  if (side) {
    Object.assign(side, {
      name: '暗影披風・衝刺斬（Shade Cloak）',
      cooldownMs: 1450, startupMs: 60, activeMs: 290, recoveryMs: 220,
      damage: 10, knockback: { dir: [0, 0.3, 1], base: 10, scaling: 10, hitstunMs: 260 },
      hitbox: { offset: [0, 0.15, 1.2], radius: 1.55 },
      hooks: {
        onActive(c: SkillContext) {
          c.caster.invulnMs = Math.max(c.caster.invulnMs, 220)
          c.setLocalVelocity(0, 0, 34)
          c.scratch.dt = 0
          c.fx({ kind: 'afterimage', pos: [...c.caster.pos], yaw: c.forward[0] >= 0 ? Math.PI / 2 : -Math.PI / 2, color: '#09090b', ttl: 420 })
          c.fx({ kind: 'slash', pos: at(c, 0.2, 1.4), yaw: c.forward[0] >= 0 ? Math.PI / 2 : -Math.PI / 2, plane: 'horizontal', color: '#f8fafc', ttl: 280, radius: 2.3 })
          c.fx({ kind: 'burst', pos: [...c.caster.pos], color: '#334155', ttl: 380, count: 16, speed: 5.5, size: 0.16 })
        },
        onTick(c: SkillContext) {
          if (c.phase !== 'active') return
          // 持續維持水平暗影衝刺速度，大幅延長橫向突進距離（Sharp Shadow 鋒利之影手感）
          c.setLocalVelocity(0, 0, 31)
          c.scratch.dt = (c.scratch.dt ?? 0) - c.dt * 1000
          if (c.scratch.dt <= 0) {
            c.scratch.dt = 75
            c.fx({ kind: 'afterimage', pos: [...c.caster.pos], yaw: c.forward[0] >= 0 ? Math.PI / 2 : -Math.PI / 2, color: '#09090b', ttl: 320 })
          }
        },
      },
    } as Partial<SkillDef>)
  }

  // up：深淵尖嘯（Abyss Shriek）＋ 帝王之翼升空——向上方爆發多段黑白靈魂尖嘯柱
  const up = getSkill('hkKnight.up')
  if (up) {
    Object.assign(up, {
      name: '深淵尖嘯（Abyss Shriek）',
      cooldownMs: 1500, startupMs: 90, activeMs: 320, recoveryMs: 240,
      damage: 4.5, knockback: { dir: [0, 1, 0.2], base: 9, scaling: 10, hitstunMs: 240 },
      hitbox: { offset: [0, 1.8, 0], radius: 2.1, manual: true },
      hooks: {
        onStart(c: SkillContext) { c.scratch.k = 0; c.scratch.t = 0 },
        onActive(c: SkillContext) {
          c.setVelocity((c.aimX ?? 0) * 6, 18.5, 0)
          c.fx({ kind: 'pillar', pos: [c.caster.pos[0], c.caster.pos[1] + 0.5, 0], color: '#f8fafc', ttl: 420, radius: 1.7 })
          c.fx({ kind: 'pillar', pos: [c.caster.pos[0], c.caster.pos[1] + 0.7, 0], color: '#1e293b', ttl: 460, radius: 1.35 })
        },
        onTick(c: SkillContext) {
          if (c.phase !== 'active') return
          c.scratch.t = (c.scratch.t ?? 0) - c.dt * 1000
          if (c.scratch.t > 0 || (c.scratch.k ?? 0) >= 3) return
          c.scratch.t = 90
          c.scratch.k = (c.scratch.k ?? 0) + 1
          c.resetHits()
          c.strike({ offset: [0, 1.9, 0], radius: 2.2 })
          c.fx({ kind: 'ring', pos: [c.caster.pos[0], c.caster.pos[1] + 1.4, 0], color: c.scratch.k % 2 ? '#f8fafc' : '#334155', ttl: 280, radius: 2.2 })
        },
      },
    } as Partial<SkillDef>)
  }

  // down：黑暗降臨（Descending Dark / 荒蕪俯衝）——短無敵高速下砸＋落地黑白震波雙柱
  const down = getSkill('hkKnight.down')
  if (down) {
    Object.assign(down, {
      name: '黑暗降臨（Descending Dark）',
      cooldownMs: 1650, startupMs: 110, activeMs: 360, recoveryMs: 240,
      damage: 12, knockback: { dir: [0, 0.65, 0.8], base: 11, scaling: 11.5, radial: true, hitstunMs: 300 },
      hitbox: { offset: [0, -0.1, 0], radius: 2.4, manual: true },
      hooks: {
        onStart(c: SkillContext) { c.scratch.slammed = 0 },
        onActive(c: SkillContext) {
          c.caster.invulnMs = Math.max(c.caster.invulnMs, 240)
          c.setVelocity(0, -28, 0)
        },
        onTick(c: SkillContext) {
          if (c.phase !== 'active') return
          if (!c.scratch.slammed && (c.caster.grounded || c.phaseMs > 220)) {
            c.scratch.slammed = 1
            c.setVelocity(0, 0, 0)
            c.resetHits()
            c.strike({ offset: [0, 0, 0], radius: 3.1 })
            const p = c.caster.pos
            c.fx({ kind: 'ring', pos: [p[0], p[1] - 0.3, 0], color: '#f8fafc', ttl: 420, radius: 3.4 })
            c.fx({ kind: 'pillar', pos: [p[0] - 1.5, p[1], 0], color: '#1e293b', ttl: 380, radius: 1.1 })
            c.fx({ kind: 'pillar', pos: [p[0] + 1.5, p[1], 0], color: '#1e293b', ttl: 380, radius: 1.1 })
            c.fx({ kind: 'burst', pos: [p[0], p[1], 0], color: '#f8fafc', ttl: 460, count: 22, speed: 8, size: 0.16 })
            c.shake(0.45)
          }
        },
      },
    } as Partial<SkillDef>)
  }

  // s2：聚集靈魂（Focus）——回復 9% 損傷並釋放靈魂脈衝
  const s2 = getSkill('hkKnight.s2')
  if (s2) {
    const prev = s2.hooks?.onActive
    s2.hooks = {
      ...s2.hooks,
      onActive(c: SkillContext) {
        prev?.(c)
        c.caster.damage = Math.max(0, c.caster.damage - 9)
        c.fx({ kind: 'ring', pos: [c.caster.pos[0], c.caster.pos[1] + 0.2, 0], color: '#f8fafc', ttl: 520, radius: 2.0, plane: 'vertical' })
        c.fx({ kind: 'burst', pos: [c.caster.pos[0], c.caster.pos[1] + 0.3, 0], color: '#f8fafc', ttl: 520, count: 18, speed: 5, size: 0.15 })
      },
    }
  }
}

// ── 空洞騎士：絲之歌（大黃蜂）：骨針投擲＋SHAW 突刺＋蛛絲風暴（Gossamer Storm）＋尖刺陷阱 ──
{
  // s1：骨針投擲（Needle Throw）——高速細長銀針貫穿拉絲
  const s1 = getSkill('hornet.s1')
  if (s1) {
    Object.assign(s1, {
      name: '骨針投擲（Needle Throw）',
      cooldownMs: 1150, startupMs: 90, activeMs: 110, recoveryMs: 220,
      damage: 9, knockback: { dir: [0, 0.22, 1], base: 8.5, scaling: 9.5, hitstunMs: 250 },
      hooks: {
        onActive(c: SkillContext) {
          c.spawnProjectile({ pos: at(c, 0.2, 0.9), vel: [c.forward[0] * 30, 0, 0], radius: 0.48, ttlMs: 560, pierce: true, color: '#f8fafc', maxRange: 13 })
          c.fx({ kind: 'beam', pos: at(c, 0.2, 0.6), yaw: c.forward[0] >= 0 ? Math.PI / 2 : -Math.PI / 2, length: 8.5, radius: 0.08, color: '#e2e8f0', ttl: 260 })
        },
      },
    } as Partial<SkillDef>)
  }

  // side：SHAW！極速突刺（Lunge）
  const side = getSkill('hornet.side')
  if (side) {
    Object.assign(side, {
      name: 'SHAW！骨針極速突刺',
      cooldownMs: 1300, startupMs: 80, activeMs: 280, recoveryMs: 220,
      damage: 11, knockback: { dir: [0, 0.3, 1], base: 10.5, scaling: 11, hitstunMs: 280 },
      hitbox: { offset: [0, 0.15, 1.35], radius: 1.5 },
      hooks: {
        onActive(c: SkillContext) {
          c.setLocalVelocity(0, 0, 36)
          c.scratch.dt = 0
          c.fx({ kind: 'afterimage', pos: [...c.caster.pos], yaw: c.forward[0] >= 0 ? Math.PI / 2 : -Math.PI / 2, color: '#dc2626', ttl: 380 })
          c.fx({ kind: 'beam', pos: at(c, 0.18, 0.7), yaw: c.forward[0] >= 0 ? Math.PI / 2 : -Math.PI / 2, length: 7.8, radius: 0.14, color: '#f8fafc', ttl: 260 })
        },
        onTick(c: SkillContext) {
          if (c.phase !== 'active') return
          c.setLocalVelocity(0, 0, 33)
          c.scratch.dt = (c.scratch.dt ?? 0) - c.dt * 1000
          if (c.scratch.dt <= 0) {
            c.scratch.dt = 70
            c.fx({ kind: 'afterimage', pos: [...c.caster.pos], yaw: c.forward[0] >= 0 ? Math.PI / 2 : -Math.PI / 2, color: '#dc2626', ttl: 300 })
          }
        },
      },
    } as Partial<SkillDef>)
  }

  // s2：蛛絲風暴（Gossamer Storm）——周身高速交織球形鋒利白絲多段連斬
  const s2 = getSkill('hornet.s2')
  if (s2) {
    Object.assign(s2, {
      name: '蛛絲風暴（Gossamer Storm）',
      cooldownMs: 2200, startupMs: 120, activeMs: 520, recoveryMs: 260,
      damage: 4.5, knockback: { dir: [0, 0.45, 1], base: 8, scaling: 9, radial: true, hitstunMs: 240 },
      hitbox: { offset: [0, 0.2, 0], radius: 3.1, manual: true },
      hooks: {
        onStart(c: SkillContext) { c.scratch.k = 0; c.scratch.t = 0 },
        onTick(c: SkillContext) {
          if (c.phase !== 'active') return
          c.setVelocity(0, 0, 0) // 招牌空中定格綻放蛛絲球
          c.scratch.t = (c.scratch.t ?? 0) - c.dt * 1000
          if (c.scratch.t > 0 || (c.scratch.k ?? 0) >= 4) return
          c.scratch.t = 115
          const k = (c.scratch.k = (c.scratch.k ?? 0) + 1)
          c.resetHits()
          c.strike({ offset: [0, 0.2, 0], radius: 3.1 })
          const p = c.caster.pos
          c.fx({ kind: 'ring', pos: [p[0], p[1] + 0.2, 0], color: '#f8fafc', ttl: 280, radius: 3.1, plane: k % 2 ? 'vertical' : 'horizontal' })
          c.fx({ kind: 'slash', pos: [p[0], p[1] + 0.2, 0], yaw: k * 1.1, plane: 'vertical', color: '#e2e8f0', ttl: 240, radius: 3.0 })
          c.shake(0.18)
        },
      },
    } as Partial<SkillDef>)
  }

  // down：紡都尖刺陷阱（Spike Trap）——懸空設置絲線尖刺領域
  const down = getSkill('hornet.down')
  if (down) {
    const prev = down.hooks?.onActive
    down.hooks = {
      ...down.hooks,
      onActive(c: SkillContext) {
        prev?.(c)
        c.spawnZone(at(c, 0.1, 1.5), { radius: 2.3, durationMs: 3200, slowFactor: 0.72, color: '#f8fafc', damagePerSec: 8 })
      },
    }
  }
}

// ── 守望傳說（守護者騎士）：雙專屬武器型態切換（0 = 利貝拉單手劍＆盾，1 = 利貝拉 Type.B 雷霆長弓）──
{
  // 下＋特招：切換武器型態（單手劍 ⇄ 弓）並釋放雷光震波
  const down = getSkill('guardian.down')
  if (down) {
    Object.assign(down, {
      name: '武器切換（利貝拉單手劍 ⇄ 利貝拉 Type.B 弓）',
      cooldownMs: 700, startupMs: 70, activeMs: 90, recoveryMs: 140,
      damage: 6, knockback: { dir: [0, 0.4, 0.8], base: 7, scaling: 7, radial: true, hitstunMs: 220 },
      hitbox: { offset: [0, 0.2, 0], radius: 2.0 },
      hooks: {
        onActive(c: SkillContext) {
          const next: 0 | 1 = guardianWeapon[c.caster.id] === 1 ? 0 : 1
          guardianWeapon[c.caster.id] = next
          const col = next === 1 ? '#38bdf8' : '#facc15'
          c.fx({ kind: 'ring', pos: [...c.caster.pos], color: col, ttl: 420, radius: 2.1, plane: 'vertical' })
          c.fx({ kind: 'text', pos: [c.caster.pos[0], c.caster.pos[1] + 1.8, 0], color: col, ttl: 800, text: next === 1 ? '利貝拉 Type.B（弓）' : '利貝拉（單手劍）' })
        },
      },
    } as Partial<SkillDef>)
  }

  // 單手劍型態 特招（s1）：寬幅金色雷霆劍氣波＋近身斬擊
  const s1 = getSkill('guardian.s1')
  if (s1) {
    Object.assign(s1, {
      name: '利貝拉・雷霆劍氣',
      cooldownMs: 1150, startupMs: 100, activeMs: 110, recoveryMs: 220,
      damage: 10, knockback: { dir: [0, 0.25, 1], base: 9, scaling: 10, hitstunMs: 260 },
      charge: { maxMs: 950, damageMult: [1, 1.75], knockbackMult: [1, 1.45] },
      hooks: {
        onActive(c: SkillContext) {
          const cr = c.chargeRatio ?? 0
          c.spawnProjectile({ pos: at(c, 0.2, 0.95), vel: [c.forward[0] * (20 + cr * 6), 0, 0], radius: 0.65 + cr * 0.25, ttlMs: 620, pierce: true, color: '#facc15', maxRange: 12 })
          c.fx({ kind: 'slash', pos: at(c, 0.25, 1.2), yaw: c.forward[0] >= 0 ? Math.PI / 2 : -Math.PI / 2, plane: 'vertical', color: '#fde047', ttl: 280, radius: 2.3 })
        },
      },
    } as Partial<SkillDef>)
  }

  // 單手劍型態 左右＋特招（side）：舉盾突進衝鋒（長距離突進）
  const side = getSkill('guardian.side')
  if (side) {
    Object.assign(side, {
      name: '守護者衝鋒盾擊',
      cooldownMs: 1350, startupMs: 90, activeMs: 340, recoveryMs: 220,
      damage: 10, knockback: { dir: [0, 0.3, 1], base: 10, scaling: 10, hitstunMs: 260 },
      hitbox: { offset: [0, 0.15, 1.2], radius: 1.6 },
      hooks: {
        onActive(c: SkillContext) {
          c.setLocalVelocity(0, 0.3, 32)
          c.scratch.dashFxT = 0
          c.fx({ kind: 'afterimage', pos: [...c.caster.pos], yaw: c.forward[0] >= 0 ? Math.PI / 2 : -Math.PI / 2, color: '#facc15', ttl: 340 })
          c.fx({ kind: 'slash', pos: at(c, 0.2, 1.3), yaw: c.forward[0] >= 0 ? Math.PI / 2 : -Math.PI / 2, plane: 'horizontal', color: '#fde047', ttl: 260, radius: 2.2 })
        },
        onTick(c: SkillContext) {
          if (c.phase !== 'active') return
          c.setLocalVelocity(0, 0.15, 31)
          c.scratch.dashFxT = (c.scratch.dashFxT ?? 0) - c.dt * 1000
          if (c.scratch.dashFxT <= 0) {
            c.scratch.dashFxT = 75
            c.fx({ kind: 'afterimage', pos: [...c.caster.pos], yaw: c.forward[0] >= 0 ? Math.PI / 2 : -Math.PI / 2, color: '#facc15', ttl: 260 })
          }
        },
      },
    } as Partial<SkillDef>)
  }

  // ════ 利貝拉 Type.B（長弓型態）全套獨立招式（共 14 招：普攻3段／橫上下強／橫上下重／特招／側／上／技2／大招）════
  const bowYaw = (c: SkillContext) => (c.forward[0] >= 0 ? Math.PI / 2 : -Math.PI / 2)

  // 1. 普攻1：Type.B 速射雷箭
  registerSkill({
    id: 'guardian.a1.bow', name: 'Type.B 速射雷箭', energyCost: 0, chain: 'guardian.a2.bow',
    startupMs: 55, activeMs: 75, recoveryMs: 135,
    damage: 3.4, knockback: { dir: [0, 0.18, 1], base: 4.8, scaling: 4.5 },
    hooks: {
      onActive(c) {
        c.spawnProjectile({ pos: at(c, 0.25, 0.9), vel: [c.forward[0] * 26, 0, 0], radius: 0.26, ttlMs: 420, pierce: false, color: '#38bdf8', maxRange: 11 })
        c.fx({ kind: 'ring', pos: at(c, 0.25, 0.85), color: '#38bdf8', ttl: 180, radius: 0.75, plane: 'vertical' })
      },
    },
  })

  // 2. 普攻2：Type.B 雙發電弧箭
  registerSkill({
    id: 'guardian.a2.bow', name: 'Type.B 雙發電弧箭', energyCost: 0, chain: 'guardian.a3.bow',
    startupMs: 60, activeMs: 85, recoveryMs: 160,
    damage: 3.0, knockback: { dir: [0, 0.28, 1], base: 5.5, scaling: 5.2 },
    hooks: {
      onActive(c) {
        for (const vy of [-1.6, 1.6]) {
          c.spawnProjectile({ pos: at(c, 0.25, 0.9), vel: [c.forward[0] * 25, vy, 0], radius: 0.26, ttlMs: 440, pierce: false, color: '#fde047', maxRange: 11 })
        }
        c.fx({ kind: 'burst', pos: at(c, 0.25, 0.85), color: '#38bdf8', ttl: 180, count: 6, speed: 4.5, size: 0.11 })
      },
    },
  })

  // 3. 普攻3：Type.B 三連扇形雷箭＋後跳
  registerSkill({
    id: 'guardian.a3.bow', name: 'Type.B 三連扇形雷箭', energyCost: 0,
    startupMs: 70, activeMs: 100, recoveryMs: 215,
    damage: 4.0, knockback: { dir: [0, 0.42, 1], base: 10.5, scaling: 10.5, hitstunMs: 240 },
    hooks: {
      onActive(c) {
        c.setLocalVelocity(0, null, -3.5)
        for (const vy of [-3.2, 0, 3.2]) {
          c.spawnProjectile({ pos: at(c, 0.28, 0.95), vel: [c.forward[0] * 27, vy, 0], radius: 0.3, ttlMs: 480, pierce: false, color: '#38bdf8', maxRange: 13 })
        }
        c.fx({ kind: 'burst', pos: at(c, 0.25, 0.9), color: '#fde047', ttl: 240, count: 12, speed: 6, size: 0.14 })
        c.fx({ kind: 'ring', pos: at(c, 0.25, 0.9), color: '#38bdf8', ttl: 240, radius: 1.35, plane: 'vertical' })
      },
    },
  })

  // 4. 橫強：Type.B 貫穿平射雷箭
  registerSkill({
    id: 'guardian.fTilt.bow', name: 'Type.B 貫穿平射雷箭', energyCost: 0, cooldownMs: 420,
    startupMs: 85, activeMs: 100, recoveryMs: 195,
    damage: 7.5, knockback: { dir: [0, 0.22, 1], base: 8.5, scaling: 9.0, hitstunMs: 220 },
    hooks: {
      onActive(c) {
        c.spawnProjectile({ pos: at(c, 0.25, 1.0), vel: [c.forward[0] * 28, 0, 0], radius: 0.34, ttlMs: 560, pierce: true, color: '#38bdf8', maxRange: 15 })
        c.fx({ kind: 'beam', pos: at(c, 0.25, 1.0), yaw: bowYaw(c), length: 3.6, radius: 0.16, color: '#38bdf8', ttl: 180 })
      },
    },
  })

  // 5. 上強：Type.B 對空三叉雷矢
  registerSkill({
    id: 'guardian.uTilt.bow', name: 'Type.B 對空三叉雷矢', energyCost: 0, cooldownMs: 420,
    startupMs: 80, activeMs: 110, recoveryMs: 205,
    damage: 6.2, knockback: { dir: [0, 0.92, 0.35], base: 9.5, scaling: 9.5, hitstunMs: 240 },
    hooks: {
      onActive(c) {
        for (const deg of [45, 75, 105]) {
          const rad = (deg * Math.PI) / 180
          c.spawnProjectile({
            pos: at(c, 0.55, 0.35),
            vel: [c.forward[0] * Math.cos(rad) * 24, Math.sin(rad) * 24, 0],
            radius: 0.3, ttlMs: 540, pierce: true, color: '#fde047', maxRange: 13,
          })
        }
        c.fx({ kind: 'burst', pos: at(c, 0.55, 0.3), color: '#38bdf8', ttl: 220, count: 10, speed: 6, size: 0.13 })
      },
    },
  })

  // 6. 下強：Type.B 滑步低射雷箭
  registerSkill({
    id: 'guardian.dTilt.bow', name: 'Type.B 滑步低射雷箭', energyCost: 0, cooldownMs: 420,
    startupMs: 70, activeMs: 110, recoveryMs: 195,
    damage: 6.8, knockback: { dir: [0, 0.75, 0.6], base: 9.0, scaling: 8.5, hitstunMs: 230 },
    hooks: {
      onActive(c) {
        c.setLocalVelocity(0, null, 7)
        c.spawnProjectile({ pos: at(c, -0.15, 0.9), vel: [c.forward[0] * 24, -1.8, 0], radius: 0.32, ttlMs: 480, pierce: false, color: '#fde047', maxRange: 11 })
        c.fx({ kind: 'afterimage', pos: [...c.caster.pos], yaw: bowYaw(c), color: '#38bdf8', ttl: 220 })
      },
    },
  })

  // 7. 橫重擊：Type.B 超電磁雷槍箭
  registerSkill({
    id: 'guardian.fSmash.bow', name: 'Type.B 超電磁雷槍箭', energyCost: 0, cooldownMs: 650,
    startupMs: 145, activeMs: 120, recoveryMs: 280,
    damage: 14, knockback: { dir: [0, 0.28, 1], base: 14.5, scaling: 15.5, hitstunMs: 320 },
    charge: { maxMs: 750, damageMult: [1, 1.9], knockbackMult: [1, 1.55] },
    hooks: {
      onActive(c) {
        const cr = c.chargeRatio ?? 0
        c.spawnProjectile({ pos: at(c, 0.25, 1.05), vel: [c.forward[0] * (34 + cr * 12), 0, 0], radius: 0.44 + cr * 0.2, ttlMs: 660, pierce: true, color: '#38bdf8', maxRange: 20 })
        c.fx({ kind: 'beam', pos: at(c, 0.25, 1.0), yaw: bowYaw(c), length: 6.5 + cr * 3, radius: 0.26, color: '#fde047', ttl: 240 })
        c.fx({ kind: 'ring', pos: at(c, 0.25, 0.9), color: '#38bdf8', ttl: 300, radius: 1.8, plane: 'vertical' })
        c.shake(0.32 + cr * 0.22)
      },
    },
  })

  // 8. 上重擊：Type.B 天雷齊射
  registerSkill({
    id: 'guardian.uSmash.bow', name: 'Type.B 天雷齊射', energyCost: 0, cooldownMs: 650,
    startupMs: 135, activeMs: 130, recoveryMs: 280,
    hitbox: { offset: [0, 2.2, 0.4], radius: 1.8, manual: true },
    damage: 12.5, knockback: { dir: [0, 0.95, 0.22], base: 14.0, scaling: 15.0, hitstunMs: 310 },
    charge: { maxMs: 750, damageMult: [1, 1.85], knockbackMult: [1, 1.5] },
    hooks: {
      onActive(c) {
        c.strike()
        for (const deg of [68, 86, 104]) {
          const rad = (deg * Math.PI) / 180
          c.spawnProjectile({
            pos: at(c, 0.7, 0.35),
            vel: [c.forward[0] * Math.cos(rad) * 28, Math.sin(rad) * 28, 0],
            radius: 0.36, ttlMs: 620, pierce: true, color: '#fde047', maxRange: 17,
          })
        }
        c.fx({ kind: 'pillar', pos: at(c, 0.1, 0.45), color: '#38bdf8', ttl: 340, radius: 1.55 })
        c.fx({ kind: 'burst', pos: at(c, 1.2, 0.45), color: '#fde047', ttl: 300, count: 16, speed: 7, size: 0.16 })
        c.shake(0.34)
      },
    },
  })

  // 9. 下重擊：Type.B 雙向爆裂雷箭
  registerSkill({
    id: 'guardian.dSmash.bow', name: 'Type.B 雙向爆裂雷箭', energyCost: 0, cooldownMs: 650,
    startupMs: 135, activeMs: 120, recoveryMs: 280,
    damage: 12.5, knockback: { dir: [0, 0.55, 0.9], base: 13.5, scaling: 14.5, radial: true, hitstunMs: 300 },
    charge: { maxMs: 750, damageMult: [1, 1.85], knockbackMult: [1, 1.5] },
    noAim: true,
    hooks: {
      onActive(c) {
        const cr = c.chargeRatio ?? 0
        for (const dir of [-1, 1]) {
          c.spawnProjectile({
            pos: [c.caster.pos[0] + dir * 0.7, c.caster.pos[1] + 0.25, 0],
            vel: [dir * (20 + cr * 5), -4.5, 0],
            radius: 0.4, ttlMs: 560, pierce: false, color: '#38bdf8', explodeRadius: 2.1 + cr * 0.4, maxRange: 11,
          })
        }
        c.fx({ kind: 'ring', pos: [c.caster.pos[0], c.caster.pos[1] - 0.25, 0], color: '#fde047', ttl: 320, radius: 2.5 })
        c.shake(0.35)
      },
    },
  })

  // 10. 特招（s1）：Type.B 蓄力雷霆貫穿箭
  registerSkill({
    id: 'guardian.s1.bow', name: 'Type.B 蓄力雷霆貫穿箭', energyCost: 0,
    cooldownMs: 1150, startupMs: 100, activeMs: 110, recoveryMs: 220,
    damage: 10.5, knockback: { dir: [0, 0.25, 1], base: 9.5, scaling: 10.5, hitstunMs: 260 },
    charge: { maxMs: 950, damageMult: [1, 1.85], knockbackMult: [1, 1.5] },
    hooks: {
      onActive(c) {
        const cr = c.chargeRatio ?? 0
        const spd = 25 + cr * 14
        c.spawnProjectile({ pos: at(c, 0.25, 0.95), vel: [c.forward[0] * spd, 0, 0], radius: 0.45 + cr * 0.25, ttlMs: 800, pierce: true, color: '#38bdf8', maxRange: 19 + cr * 8 })
        c.fx({ kind: 'ring', pos: at(c, 0.25, 0.8), color: '#fde047', ttl: 260, radius: 1.2 + cr * 0.8, plane: 'vertical' })
        if (cr >= 0.65) {
          c.spawnProjectile({ pos: at(c, 0.55, 0.9), vel: [c.forward[0] * (spd * 0.95), 2.6, 0], radius: 0.38, ttlMs: 700, pierce: true, color: '#facc15', maxRange: 18 })
          c.spawnProjectile({ pos: at(c, -0.05, 0.9), vel: [c.forward[0] * (spd * 0.95), -2.6, 0], radius: 0.38, ttlMs: 700, pierce: true, color: '#facc15', maxRange: 18 })
        }
      },
    },
  })

  // 11. 左右＋特招（side）：Type.B 閃步散射（加長閃避距離）
  registerSkill({
    id: 'guardian.side.bow', name: 'Type.B 閃步散射', energyCost: 0,
    cooldownMs: 1250, startupMs: 75, activeMs: 220, recoveryMs: 200,
    damage: 5.2, knockback: { dir: [0, 0.32, 1], base: 8.5, scaling: 9.0, hitstunMs: 240 },
    hooks: {
      onActive(c) {
        c.setLocalVelocity(0, 3.8, -19)
        for (const vy of [-3.2, 0, 3.2]) {
          c.spawnProjectile({ pos: at(c, 0.25, 0.85), vel: [c.forward[0] * 26, vy, 0], radius: 0.36, ttlMs: 650, pierce: false, color: '#38bdf8', maxRange: 14 })
        }
        c.fx({ kind: 'afterimage', pos: [...c.caster.pos], yaw: bowYaw(c), color: '#38bdf8', ttl: 260 })
        c.fx({ kind: 'burst', pos: at(c, 0.2, 0.85), color: '#fde047', ttl: 300, count: 12, speed: 5.5, size: 0.14 })
      },
      onTick(c) {
        if (c.phase === 'active' && c.phaseMs < 130) {
          c.setLocalVelocity(0, null, -16)
        }
      },
    },
  })

  // 12. 上＋特招（up）：Type.B 雷箭反衝躍升
  registerSkill({
    id: 'guardian.up.bow', name: 'Type.B 雷箭反衝躍升', energyCost: 0,
    cooldownMs: 1150, startupMs: 75, activeMs: 280, recoveryMs: 210,
    damage: 6.5, knockback: { dir: [0, -0.45, 0.8], base: 9.0, scaling: 9.5, hitstunMs: 240 },
    noAim: true,
    hooks: {
      onActive(c) {
        c.setLocalVelocity(0, 19, 3.5)
        for (const vx of [-5, 0, 5]) {
          c.spawnProjectile({ pos: [c.caster.pos[0], c.caster.pos[1] - 0.1, 0], vel: [c.forward[0] * vx, -15, 0], radius: 0.34, ttlMs: 560, pierce: true, color: '#38bdf8', maxRange: 14 })
        }
        c.fx({ kind: 'ring', pos: [...c.caster.pos], color: '#fde047', ttl: 300, radius: 1.7 })
        c.fx({ kind: 'afterimage', pos: [...c.caster.pos], yaw: bowYaw(c), color: '#38bdf8', ttl: 280 })
      },
    },
  })

  // 13. 長按特招／技能 2（s2）：Type.B 雷霆箭雨領域
  registerSkill({
    id: 'guardian.s2.bow', name: 'Type.B 雷霆箭雨領域', energyCost: 0,
    cooldownMs: 2200, startupMs: 120, activeMs: 160, recoveryMs: 240,
    damage: 5.5, knockback: { dir: [0, 0.65, 0.6], base: 8.5, scaling: 9.0, hitstunMs: 240 },
    noAim: true,
    hooks: {
      onActive(c) {
        const center = at(c, -0.2, 4.5)
        c.spawnZone(center, { radius: 3.0, durationMs: 2800, slowFactor: 0.68, color: '#38bdf8', damagePerSec: 9 })
        for (const dx of [-1.8, -0.6, 0.6, 1.8]) {
          c.spawnProjectile({
            pos: [center[0] + dx, center[1] + 5.6, 0],
            vel: [c.forward[0] * 1.2, -14, 0],
            radius: 0.34, ttlMs: 750, pierce: false, color: '#fde047', gravity: 24, explodeRadius: 1.5, maxRange: 16,
          })
        }
        c.fx({ kind: 'ring', pos: center, color: '#38bdf8', ttl: 420, radius: 3.0 })
        c.fx({ kind: 'burst', pos: at(c, 0.7, 0.4), color: '#fde047', ttl: 260, count: 14, speed: 6, size: 0.14 })
      },
    },
  })

  // 14. 大招（ult）：武器技能「利貝拉 Type.B・雷霆流星箭雨」！
  registerSkill({
    id: 'guardian.ult.bow', name: '武器技能「利貝拉 Type.B・雷霆流星箭雨」！', energyCost: 0,
    requiresUlt: true, ultStyle: 'barrage', bypassShield: true,
    cooldownMs: 0, startupMs: 260, activeMs: 720, recoveryMs: 280,
    hitbox: { offset: [0, 0.3, 4.8], radius: 3.2, manual: true },
    damage: 5.2, knockback: { dir: [0, 0.55, 1], base: 18.5, scaling: 17.5, hitstunMs: 420 },
    noAim: true,
    hooks: {
      onStart(c) {
        c.scratch.k = 0; c.scratch.t = 0; c.scratch.done = false
        c.setGravityScale(0.15)
        c.fx({ kind: 'ring', pos: [...c.caster.pos], color: '#38bdf8', ttl: 480, radius: 2.6, plane: 'vertical' })
      },
      onTick(c) {
        if (c.phase === 'recovery') return
        c.setInvulnerable(140)
        if (c.phase !== 'active') return
        c.setLocalVelocity(0, 0, 0)
        c.scratch.t = (c.scratch.t ?? 0) - c.dt * 1000
        if (c.scratch.t <= 0 && (c.scratch.k ?? 0) < 5) {
          c.scratch.t = 105
          const k = (c.scratch.k = (c.scratch.k ?? 0) + 1)
          for (const vy of [-4.2, -1.4, 1.4, 4.2]) {
            c.spawnProjectile({
              pos: at(c, 0.35 + (k % 2) * 0.25, 0.9),
              vel: [c.forward[0] * 34, vy, 0],
              radius: 0.38, ttlMs: 800, pierce: true, color: k % 2 === 0 ? '#fde047' : '#38bdf8', maxRange: 24,
            })
          }
          c.fx({ kind: 'burst', pos: at(c, 0.35, 0.9), color: '#38bdf8', ttl: 220, count: 10, speed: 6, size: 0.14 })
          c.shake(0.28)
        }
        if ((c.scratch.k ?? 0) >= 5 && !c.scratch.done && c.phaseMs >= 580) {
          c.scratch.done = true
          c.resetHits()
          c.strike({ offset: [0, 0.3, 4.8], radius: 3.4 })
          c.spawnProjectile({ pos: at(c, 0.3, 1.0), vel: [c.forward[0] * 42, 0, 0], radius: 0.72, ttlMs: 850, pierce: true, color: '#fde047', maxRange: 26, dmgMult: 2.0, kbMult: 1.3 })
          c.fx({ kind: 'beam', pos: at(c, 0.3, 1.0), yaw: bowYaw(c), length: 14, radius: 0.55, color: '#38bdf8', ttl: 380 })
          c.fx({ kind: 'pillar', pos: at(c, -0.3, 5.0), color: '#fde047', ttl: 420, radius: 2.2 })
          c.shake(0.95)
        }
      },
      onEnd(c) { c.setGravityScale(1) },
    },
  })
}

// ── Blasphemous（懺悔者）：禱文「聖光天罰（Debla of the Lights）」巨大天降聖光柱 ──
{
  const s2 = getSkill('penitent.s2')
  if (s2) {
    Object.assign(s2, {
      name: '禱文「聖光天罰（Debla of the Lights）」',
      cooldownMs: 2400, startupMs: 160, activeMs: 420, recoveryMs: 280,
      damage: 6.5, knockback: { dir: [0, 0.85, 0.35], base: 10, scaling: 11, hitstunMs: 280 },
      hitbox: { offset: [0, 1.5, 0], radius: 2.2, manual: true },
      hooks: {
        onStart(c: SkillContext) { c.scratch.k = 0; c.scratch.t = 0 },
        onTick(c: SkillContext) {
          if (c.phase !== 'active') return
          c.setLocalVelocity(0, null, 0)
          c.scratch.t = (c.scratch.t ?? 0) - c.dt * 1000
          if (c.scratch.t > 0 || (c.scratch.k ?? 0) >= 3) return
          c.scratch.t = 120
          c.scratch.k = (c.scratch.k ?? 0) + 1
          c.resetHits()
          c.strike({ offset: [0, 1.6, 0], radius: 2.4 })
          const p = c.caster.pos
          c.fx({ kind: 'pillar', pos: [p[0], p[1] - 0.3, 0], color: '#fde047', ttl: 420, radius: 1.9 })
          c.fx({ kind: 'pillar', pos: [p[0], p[1] - 0.3, 0], color: '#ffffff', ttl: 340, radius: 1.0 })
          c.fx({ kind: 'ring', pos: [p[0], p[1] - 0.2, 0], color: '#facc15', ttl: 380, radius: 2.8 })
          c.shake(0.32)
        },
      },
    } as Partial<SkillDef>)
  }
}

// ── JOJO（喬瑟夫・喬斯達）：波紋雙鋼球＋湯姆遜衝鋒槍掃射＋「你的下一句話是…！」反擊回血＋紫色隱者波紋疾走！ ──
{
  // s1：波紋鋼球連擊（Clacker Volley 雙球連射）
  const jS1 = getSkill('joseph.s1')
  if (jS1) {
    Object.assign(jS1, {
      name: '波紋鋼球連擊（Clacker Volley）',
      cooldownMs: 1150, startupMs: 90, activeMs: 130, recoveryMs: 200,
      damage: 7.0, knockback: { dir: [0, 0.28, 1], base: 9.0, scaling: 9.5, hitstunMs: 250 },
      hooks: {
        onActive(c: SkillContext) {
          c.spawnProjectile({ pos: at(c, 0.32, 0.9), vel: [c.forward[0] * 26, 2.2, 0], radius: 0.46, ttlMs: 720, pierce: false, color: '#facc15', maxRange: 16 })
          c.spawnProjectile({ pos: at(c, 0.12, 0.9), vel: [c.forward[0] * 26, -2.2, 0], radius: 0.46, ttlMs: 720, pierce: false, color: '#fde047', maxRange: 16 })
          c.fx({ kind: 'ring', pos: at(c, 0.22, 0.85), color: '#facc15', ttl: 260, radius: 1.5, plane: 'vertical' })
        },
      },
    } as Partial<SkillDef>)
  }

  // side：波紋疾走・湯姆遜衝鋒槍掃射！（突進＋5 發高速連射！）
  const jSide = getSkill('joseph.side')
  if (jSide) {
    Object.assign(jSide, {
      name: '湯姆遜衝鋒槍掃射！（Tommy Gun Overdrive）',
      cooldownMs: 1550, startupMs: 80, activeMs: 300, recoveryMs: 220,
      damage: 3.8, knockback: { dir: [0, 0.25, 1], base: 7.5, scaling: 8.5, hitstunMs: 220 },
      hooks: {
        onStart(c: SkillContext) { c.scratch.k = 0; c.scratch.t = 0 },
        onActive(c: SkillContext) {
          c.setLocalVelocity(0, 0, 22)
          c.fx({ kind: 'text', pos: [c.caster.pos[0], c.caster.pos[1] + 1.65, 0], color: '#facc15', ttl: 800, text: '湯姆遜衝鋒槍！' })
        },
        onTick(c: SkillContext) {
          if (c.phase !== 'active') return
          c.scratch.t = (c.scratch.t ?? 0) - c.dt * 1000
          if (c.scratch.t > 0 || (c.scratch.k ?? 0) >= 5) return
          c.scratch.t = 55
          const k = (c.scratch.k = (c.scratch.k ?? 0) + 1)
          const vy = ((k % 3) - 1) * 1.1
          c.spawnProjectile({ pos: at(c, 0.22, 0.95), vel: [c.forward[0] * 32, vy, 0], radius: 0.34, ttlMs: 560, pierce: false, color: '#fde047', maxRange: 15 })
          c.fx({ kind: 'burst', pos: at(c, 0.22, 0.95), color: '#facc15', ttl: 160, count: 4, speed: 5, size: 0.1 })
        },
      },
    } as Partial<SkillDef>)
  }

  // up：紫色隱者・藤蔓鉤升
  const up = getSkill('joseph.up')
  if (up) {
    const prev = up.hooks?.onActive
    up.hooks = {
      ...up.hooks,
      onActive(c: SkillContext) {
        prev?.(c)
        c.fx({ kind: 'beam', pos: [c.caster.pos[0], c.caster.pos[1] + 0.5, 0], yaw: 0, length: 5.5, radius: 0.16, color: '#a855f7', ttl: 320 })
        c.fx({ kind: 'burst', pos: [c.caster.pos[0], c.caster.pos[1] + 0.5, 0], color: '#c084fc', ttl: 400, count: 14, speed: 6, size: 0.14 })
      },
    }
  }

  // down：「你的下一句話是…！」波紋反擊衝擊＋呼吸回血 8%
  const jDown = getSkill('joseph.down')
  if (jDown) {
    Object.assign(jDown, {
      name: '「你的下一句話是…！」（波紋反擊＆回血）',
      cooldownMs: 2100, startupMs: 90, activeMs: 160, recoveryMs: 210,
      damage: 11, knockback: { dir: [0, 0.5, 0.9], base: 10.5, scaling: 11, radial: true, hitstunMs: 290 },
      hitbox: { offset: [0, 0.2, 0], radius: 2.9 },
      hooks: {
        onActive(c: SkillContext) {
          c.caster.invulnMs = Math.max(c.caster.invulnMs, 200)
          c.caster.damage = Math.max(0, c.caster.damage - 8)
          c.fx({ kind: 'ring', pos: [...c.caster.pos], color: '#facc15', ttl: 440, radius: 2.9, plane: 'vertical' })
          c.fx({ kind: 'burst', pos: [...c.caster.pos], color: '#fde047', ttl: 480, count: 18, speed: 6, size: 0.15 })
          c.fx({ kind: 'text', pos: [c.caster.pos[0], c.caster.pos[1] + 1.65, 0], color: '#fde047', ttl: 950, text: '你的下一句話是…！' })
        },
      },
    } as Partial<SkillDef>)
  }

  // s2：紫色隱者・波紋疾走！（超長距離紫藤電鞭麻痺！）
  const s2 = getSkill('joseph.s2')
  if (s2) {
    Object.assign(s2, {
      name: '紫色隱者・波紋疾走！（長鞭麻痺）',
      cooldownMs: 1850, startupMs: 110, activeMs: 180, recoveryMs: 240,
      damage: 13, knockback: { dir: [0, 0.35, 1], base: 10.5, scaling: 11, hitstunMs: 300 },
      hitbox: { offset: [0, 0.2, 2.8], radius: 1.8, length: 7.5 },
      applyStatus: { kind: 'shock', ms: 900 },
      hooks: {
        onActive(c: SkillContext) {
          const yaw = c.forward[0] >= 0 ? Math.PI / 2 : -Math.PI / 2
          c.fx({ kind: 'beam', pos: at(c, 0.25, 0.6), yaw, length: 8.2, radius: 0.28, color: '#a855f7', ttl: 340 })
          c.fx({ kind: 'beam', pos: at(c, 0.25, 0.6), yaw, length: 8.2, radius: 0.12, color: '#fde047', ttl: 300 })
          c.fx({ kind: 'burst', pos: at(c, 0.25, 3.2), color: '#c084fc', ttl: 420, count: 18, speed: 7, size: 0.15 })
        },
      },
    } as Partial<SkillDef>)
  }
}

// ── 海綿寶寶：美味蟹堡補血拋投 / 派大星：肚皮泰山壓頂 ──
{
  const sbS2 = getSkill('spongebob.s2')
  if (sbS2) {
    const prev = sbS2.hooks?.onActive
    sbS2.hooks = {
      ...sbS2.hooks,
      onActive(c: SkillContext) {
        prev?.(c)
        c.caster.damage = Math.max(0, c.caster.damage - 5)
        c.fx({ kind: 'burst', pos: [c.caster.pos[0], c.caster.pos[1] + 0.4, 0], color: '#fde047', ttl: 420, count: 12, speed: 5, size: 0.14 })
      },
    }
  }
  const patDown = getSkill('patrick.down')
  if (patDown) {
    Object.assign(patDown, {
      name: '肚皮泰山壓頂（Belly Flop）',
      cooldownMs: 1500, startupMs: 110, activeMs: 360, recoveryMs: 260,
      damage: 13, knockback: { dir: [0, 0.7, 0.85], base: 11, scaling: 12, radial: true, hitstunMs: 300 },
      hitbox: { offset: [0, -0.1, 0], radius: 2.5, manual: true },
      hooks: {
        onStart(c: SkillContext) { c.scratch.slammed = 0; c.setVelocity(0, 8, 0) },
        onActive(c: SkillContext) { c.setVelocity(0, -27, 0) },
        onTick(c: SkillContext) {
          if (c.phase !== 'active') return
          if (!c.scratch.slammed && (c.caster.grounded || c.phaseMs > 230)) {
            c.scratch.slammed = 1
            c.setVelocity(0, 0, 0)
            c.resetHits()
            c.strike({ offset: [0, -0.1, 0], radius: 3.0 })
            c.fx({ kind: 'ring', pos: [c.caster.pos[0], c.caster.pos[1] - 0.3, 0], color: '#f472b6', ttl: 420, radius: 3.2 })
            c.fx({ kind: 'burst', pos: [c.caster.pos[0], c.caster.pos[1] - 0.2, 0], color: '#a3e635', ttl: 460, count: 20, speed: 8, size: 0.17 })
            c.shake(0.48)
          }
        },
      },
    } as Partial<SkillDef>)
  }
}

// ── Subway Surfers（Jake）：懸浮滑板衝刺＋彩虹噴射背包升空 ──
{
  const jSide = getSkill('jake.side')
  if (jSide) {
    const prev = jSide.hooks?.onActive
    Object.assign(jSide, { activeMs: 320 })
    jSide.hooks = {
      ...jSide.hooks,
      onActive(c: SkillContext) {
        c.caster.invulnMs = Math.max(c.caster.invulnMs, 180)
        prev?.(c)
        c.setLocalVelocity(0, 0, 30)
        c.fx({ kind: 'beam', pos: at(c, -0.35, 0.4), yaw: c.forward[0] >= 0 ? Math.PI / 2 : -Math.PI / 2, length: 6.2, radius: 0.18, color: '#38bdf8', ttl: 300 })
      },
      onTick(c: SkillContext) {
        if (c.phase !== 'active') return
        c.setLocalVelocity(0, 0, 27)
      },
    }
  }
  const jUp = getSkill('jake.up')
  if (jUp) {
    const prev = jUp.hooks?.onActive
    jUp.hooks = {
      ...jUp.hooks,
      onActive(c: SkillContext) {
        prev?.(c)
        for (const col of ['#ef4444', '#facc15', '#38bdf8']) {
          c.fx({ kind: 'burst', pos: [c.caster.pos[0], c.caster.pos[1] - 0.3, 0], color: col, ttl: 480, count: 8, speed: 6, size: 0.16 })
        }
      },
    }
  }
}

// ── Slay the Spire 2（儲君）：星塵轟炸三連星扇射 ──
{
  const rS1 = getSkill('stsRegent.s1')
  if (rS1) {
    Object.assign(rS1, {
      name: '星塵轟炸（三連金星）',
      cooldownMs: 1350, startupMs: 110, activeMs: 120, recoveryMs: 240,
      damage: 7, knockback: { dir: [0, 0.25, 1], base: 8, scaling: 8.5, hitstunMs: 240 },
      hooks: {
        onActive(c: SkillContext) {
          for (const vy of [-3.6, 0, 3.6]) {
            c.spawnProjectile({ pos: at(c, 0.25, 0.9), vel: [c.forward[0] * 23, vy, 0], radius: 0.44, ttlMs: 750, pierce: false, color: '#fde047', maxRange: 16 })
          }
          c.fx({ kind: 'ring', pos: at(c, 0.25, 0.9), color: '#fbbf24', ttl: 300, radius: 1.6, plane: 'vertical' })
        },
      },
    } as Partial<SkillDef>)
  }
}

// ── Limbus Company（Don Quixote）：E.G.O「桑丘之血（La Sangre de Sancho）」鮮血長槍貫穿＋吸血 ──
{
  const dS2 = getSkill('donquixote.s2')
  if (dS2) {
    Object.assign(dS2, {
      name: 'E.G.O「桑丘之血（La Sangre de Sancho）」',
      cooldownMs: 2400, startupMs: 140, activeMs: 240, recoveryMs: 280,
      damage: 14, knockback: { dir: [0, 0.35, 1], base: 12, scaling: 12.5, hitstunMs: 320 },
      hitbox: { offset: [0, 0.2, 2.2], radius: 1.9, length: 6.5 },
      hooks: {
        onActive(c: SkillContext) {
          c.setLocalVelocity(0, 0, 26)
          c.caster.damage = Math.max(0, c.caster.damage - 7)
          const yaw = c.forward[0] >= 0 ? Math.PI / 2 : -Math.PI / 2
          c.fx({ kind: 'beam', pos: at(c, 0.2, 0.6), yaw, length: 8.5, radius: 0.42, color: '#dc2626', ttl: 360 })
          c.fx({ kind: 'beam', pos: at(c, 0.2, 0.6), yaw, length: 8.5, radius: 0.16, color: '#fde047', ttl: 320 })
          c.fx({ kind: 'ring', pos: at(c, 0.2, 1.4), color: '#ef4444', ttl: 380, radius: 2.2, plane: 'vertical' })
          c.fx({ kind: 'burst', pos: at(c, 0.2, 2.5), color: '#dc2626', ttl: 520, count: 24, speed: 8, size: 0.17 })
          c.shake(0.45)
        },
      },
    } as Partial<SkillDef>)
  }
}

// ── Well Dweller（微光）：火柴彈跳躍升火花平台 ＋ 燃燒瓶投擲（Molotov Cocktail）砸擊敵人！ ──
{
  const gUp = getSkill('glimmer.up')
  if (gUp) {
    const prev = gUp.hooks?.onActive
    gUp.hooks = {
      ...gUp.hooks,
      onActive(c: SkillContext) {
        prev?.(c)
        c.fx({ kind: 'ring', pos: [c.caster.pos[0], c.caster.pos[1] - 0.25, 0], color: '#fb923c', ttl: 420, radius: 1.9 })
        c.fx({ kind: 'burst', pos: [c.caster.pos[0], c.caster.pos[1] - 0.2, 0], color: '#fef08a', ttl: 480, count: 18, speed: 6.5, size: 0.16 })
      },
    }
  }

  // s2：燃燒瓶投擲——向前拋物線砸向敵人，落地／命中碎裂爆燃、附加灼傷並留下持續燃燒火海！
  const gS2 = getSkill('glimmer.s2')
  if (gS2) {
    Object.assign(gS2, {
      name: '燃燒瓶投擲（砸擊起火！）',
      cooldownMs: 1850, startupMs: 110, activeMs: 130, recoveryMs: 240,
      damage: 18, knockback: { dir: [0, 0.58, 0.85], base: 13.5, scaling: 13.5, radial: true, hitstunMs: 340 },
      applyStatus: { kind: 'burn', ms: 2600 },
      hooks: {
        onActive(c: SkillContext) {
          c.spawnProjectile({
            pos: at(c, 0.35, 0.7),
            vel: [c.forward[0] * 19.5, 6.2, 0],
            gravity: -26,
            radius: 0.55,
            ttlMs: 1400,
            pierce: false,
            explodeRadius: 3.0,
            color: '#f97316',
            maxRange: 18,
            landZone: { radius: 2.8, durationMs: 3800, slowFactor: 0.78, color: '#f97316', damagePerSec: 14 },
          })
          c.fx({ kind: 'burst', pos: at(c, 0.35, 0.7), color: '#fef08a', ttl: 320, count: 10, speed: 4.5, size: 0.13 })
        },
      },
    } as Partial<SkillDef>)
  }
}
