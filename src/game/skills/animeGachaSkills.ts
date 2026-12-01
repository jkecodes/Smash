import { registerSkill, getSkill } from './registry'
import { registerSmashes, registerTilts } from './directionalSkills'
import { CHAR_PROFILES, applyJabTraitFx } from './charSkillProfiles'
import { PARTNERS, partnerHas } from '../partners'
import { runtime } from '../runtime'
import { bellQueue, gravQueue, nishiki, tortleQueue, wheelQueue } from '../tortleBridge'
import { getMechanic, drainIskandar } from '../mechanics'
import { DRAGON_COST_PER_UNIT, magicHpOf, magicSpendLen } from '../magicHp'
import { getPlatformPos, groundSegments, hasGround, resolveStage } from '../stages'
import { useGameStore } from '../store'
import type { FighterId, FighterState, SkillContext, SkillDef, Vec3 } from '../types'

const reg = (d: SkillDef) => registerSkill(d)
const yawOf = (c: SkillContext) => Math.atan2(c.forward[0], c.forward[2])
const at = (c: SkillContext, y: number, fwd: number): Vec3 => {
  const w = c.toWorld([0, y, fwd])
  return [c.caster.pos[0] + w[0], c.caster.pos[1] + w[1], 0]
}
const clampStageX = (x: number) => {
  const s = useGameStore.getState()
  const hx = resolveStage(s.stageId, s.stageForm).half.x - 0.5
  return Math.max(-hx, Math.min(hx, x))
}
function trail(c: SkillContext, ms: number, color: string, ttl = 240) {
  c.scratch.tr = (c.scratch.tr ?? 0) - c.dt * 1000
  if (c.scratch.tr <= 0) {
    c.scratch.tr = ms
    c.fx({ kind: 'afterimage', pos: [...c.caster.pos], yaw: yawOf(c), color, ttl })
  }
}
const slash = (c: SkillContext, color: string, o: { d?: number; y?: number; r?: number; tilt?: number; flip?: boolean; ttl?: number } = {}) =>
  c.fx({ kind: 'slash', pos: at(c, o.y ?? 0.1, o.d ?? 0.9), yaw: yawOf(c), plane: 'horizontal', tilt: o.tilt ?? 0.25, flip: o.flip, color, ttl: o.ttl ?? 220, radius: o.r ?? 1.55 })

/** 瞄準指示：沿瞄準方向畫一支「箭頭」（較大的光點組成箭身，尖端兩側各有一排光點組成箭頭），長度隨蓄力增加 */
function drawAimArrow(c: SkillContext, ax: number, ay: number, color: string, dist = 7.5) {
  const m = Math.hypot(ax, ay) || 1
  const ux = ax / m, uy = ay / m
  const px = c.caster.pos[0], py = c.caster.pos[1]
  const dot = (x: number, y: number, size: number) => c.fx({ kind: 'burst', pos: [x, y, 0], color, ttl: 150, count: 3, speed: 0.6, size })
  for (let d = 1.2; d < dist - 0.5; d += 1.0) dot(px + ux * d, py + uy * d, 0.26) // 箭身
  const tx = px + ux * dist, ty = py + uy * dist
  dot(tx, ty, 0.36) // 箭尖
  for (const sgn of [-1, 1]) { // 箭頭兩翼：從尖端往後 ±35°
    const a = Math.atan2(uy, ux) + Math.PI + sgn * 0.62
    for (let k = 1; k <= 3; k++) dot(tx + Math.cos(a) * k * 0.55, ty + Math.sin(a) * k * 0.55, 0.28)
  }
}

/** 蓄力瞄準橫向衝刺（按住左右+特招可蓄力並選擇向左或向右，放開往純水平方向高速衝刺） */
function aimDashMove(id: string, name: string, color: string, o: { speed: number; dmg: number; base: number; scaling: number; cd?: number }): SkillDef {
  return {
    id, name: `${name}（可蓄力）`, energyCost: 0, cooldownMs: o.cd ?? 1700, startupMs: 55, activeMs: 280, recoveryMs: 210,
    charge: { maxMs: 700, damageMult: [1, 1.55], knockbackMult: [1, 1.35] },
    hitbox: { offset: [0, 0.05, 0.75], radius: 1.25 }, damage: o.dmg,
    knockback: { dir: [0, 0.45, 1], base: o.base, scaling: o.scaling },
    hooks: {
      onStart(c) {
        c.scratch.dx = c.forward[0]
      },
      onActive(c) {
        c.setGravityScale(1)
        const spd = o.speed * (1 + c.chargeRatio * 0.3)
        c.setVelocity((c.scratch.dx ?? c.forward[0]) * spd, 0, 0)
        c.fx({ kind: 'ring', pos: [...c.caster.pos], color, ttl: 260, radius: 1.4, plane: 'vertical' })
      },
      onTick(c) {
        if (c.phase === 'startup' && !c.caster.skill?.released) {
          c.setGravityScale(0.25)
          const slowFall = Math.max(-3.2, Math.min(0, c.caster.vel[1] - 6 * c.dt))
          c.setVelocity(0, slowFall, 0)
          const ax = c.aimX ?? 0
          if (Math.abs(ax) > 0.25) {
            c.scratch.dx = ax > 0 ? 1 : -1
            c.caster.facing[0] = c.scratch.dx
          }
          c.scratch.ret = (c.scratch.ret ?? 0) - c.dt * 1000
          if (c.scratch.ret <= 0) {
            c.scratch.ret = 70
            c.fx({ kind: 'ring', pos: [c.caster.pos[0] + (c.scratch.dx ?? 1) * 2.2, c.caster.pos[1], 0], color: '#fde047', ttl: 95, radius: 0.5, plane: 'vertical' })
          }
          return
        }
        if (c.phase !== 'active') return
        const spd = o.speed * (1 + c.chargeRatio * 0.3)
        c.setVelocity((c.scratch.dx ?? c.forward[0]) * spd, 0, 0)
        trail(c, 35, color, 220)
      },
      onEnd(c) { c.setGravityScale(1) },
    },
  }
}

function dashMove(id: string, name: string, color: string, o: { speed: number; dmg: number; base: number; scaling: number; cd?: number }): SkillDef {
  return {
    id, name, energyCost: 0, cooldownMs: o.cd ?? 1700, startupMs: 100, activeMs: 280, recoveryMs: 220,
    hitbox: { offset: [0, 0.05, 0.75], radius: 1.2 }, damage: o.dmg,
    knockback: { dir: [0, 0.42, 1], base: o.base, scaling: o.scaling },
    hooks: {
      onActive(c) { c.setLocalVelocity(0, 1.6, o.speed) },
      onTick(c) {
        if (c.phase !== 'active') return
        c.setLocalVelocity(0, null, o.speed)
        trail(c, 35, color, 220)
      },
      onHit(c) {
        if (id.startsWith('creeper.') || id.startsWith('bakugo.')) {
          c.fx({ kind: 'burst', pos: at(c, 0.2, 0.8), color: '#f97316', ttl: 280, count: 18, speed: 8, size: 0.2 })
          c.fx({ kind: 'ring', pos: at(c, 0.2, 0.8), color: '#fde047', ttl: 260, radius: 2.2 })
          c.shake(0.4)
        }
      },
    },
  }
}
function upRise(id: string, name: string, color: string, o: { dmg: number; base: number; scaling: number; rise?: number }): SkillDef {
  return {
    id, name, energyCost: 0, cooldownMs: 1500, startupMs: 95, activeMs: 300, recoveryMs: 290,
    hitbox: { offset: [0, 0.35, 0.55], radius: 1.25 }, damage: o.dmg,
    knockback: { dir: [0, 0.9, 0.35], base: o.base, scaling: o.scaling },
    hooks: {
      onActive(c) {
        c.setVelocity(c.forward[0] * 4, o.rise ?? 18, 0)
        if (id.startsWith('bakugo.') || id.startsWith('firefly.') || id.startsWith('creeper.') || id.startsWith('blackbomber.')) {
          c.fx({ kind: 'burst', pos: [...c.caster.pos], color: '#f97316', ttl: 340, count: 20, speed: 8, size: 0.22 })
          c.fx({ kind: 'ring', pos: [...c.caster.pos], color: '#fde047', ttl: 280, radius: 1.8 })
          c.shake(0.3)
        } else if (id.startsWith('ellen.') || id.startsWith('chihiro.') || id.startsWith('erika.') || id.startsWith('hakuri.') || id.startsWith('desscaras.')) {
          c.fx({ kind: 'slash', pos: at(c, 0.5, 0.4), yaw: yawOf(c), plane: 'vertical', tilt: 0.2, color, ttl: 280, radius: 2.1 })
          c.fx({ kind: 'beam', pos: [...c.caster.pos], yaw: yawOf(c), length: 4.5, radius: 0.25, color, ttl: 220 })
        } else {
          c.fx({ kind: 'pillar', pos: [...c.caster.pos], color, ttl: 320, radius: 1.25 })
        }
      },
      onTick(c) { if (c.phase === 'active') trail(c, 38, color, 210) },
    },
  }
}
function slamMove(id: string, name: string, color: string, o: { dmg: number; base: number; scaling: number; cd?: number }): SkillDef {
  return {
    id, name, energyCost: 0, cooldownMs: o.cd ?? 1900, startupMs: 120, activeMs: 190, recoveryMs: 250,
    hitbox: { offset: [0, -0.25, 0.2], radius: 1.9 }, damage: o.dmg,
    knockback: { dir: [0, 0.72, 1], base: o.base, scaling: o.scaling, radial: true },
    hooks: {
      onStart(c) { if (!c.isGrounded()) c.setVelocity(0, -18, 0) },
      onActive(c) {
        c.fx({ kind: 'ring', pos: [...c.caster.pos], color, ttl: 340, radius: 2.1 })
        c.shake(0.35)
      },
    },
  }
}

/** 建立一套完整的「普攻連段 + 3方向強攻 + 4方向特招 + 技能2 + 3方向重擊 + 大招」套件 */
interface KitSpec {
  p: string
  color: string
  a1: string
  a2: string
  tilts: [string, string, string]
  s1: { name: string; projColor: string; pierce?: boolean; explode?: number; speed?: number; steerable?: number }
  side: string
  up: string
  down: string
  s2: { name: string; kind: 'zone' | 'proj' | 'ring'; color: string }
  smashes: [string, string, string]
  ult: {
    name: string
    kind: 'omnislash' | 'rush' | 'longCharge' | 'train' | 'hollow' | 'barrage' | 'dragonBreath' | 'timestop' | 'ghostSpin' | 'rain' | 'burst'
    color: string
  }
}

const KIT_SUMMONS: Record<string, import('../types').SummonModel> = {
  ichi: 'baku',
  nona: 'needle',
  gojo: 'hollow',
  stelle: 'train',
  hutao: 'ghost',
  jinhsi: 'loong',
}

const CHARGE_ATTACK_CHARS = new Set(['chihiro', 'gojo', 'deku', 'miyabi', 'stelle', 'hutao', 'rover', 'youmu', 'firefly', 'ellen', 'erika', 'creeper', ...partnerHas('charge')])
const TELEPORT_SIDE_CHARS = new Set(['gojo', 'yodaka', 'miyabi', 'rover', 'seija', 'youmu', 'blinky', 'ellen', 'erika', ...partnerHas('tpSide')])
const RANGED_SIDE_CHARS = new Set(['rapi', 'hutao', 'nona', 'kotone', 'saki', 'anis', 'vaus', ...partnerHas('ranged')])
const TELEPORT_UP_CHARS = new Set(['gojo', 'yodaka', 'nona', 'miyabi', 'youmu', 'blinky', 'jinhsi', ...partnerHas('tpUp')])
const WIND_UP_CHARS = new Set(['lumine', 'ruri', 'ichi', 'akira', 'diddy', 'firefly', ...partnerHas('windUp')])
const COUNTER_DOWN_CHARS = new Set(['chihiro', 'gojo', 'kaoruko', 'kotone', 'luigi', 'erika', ...partnerHas('counter')])
const TRAP_DOWN_CHARS = new Set(['rapi', 'ichi', 'hutao', 'nona', 'seija', 'diddy', 'creeper', 'anis', ...partnerHas('trap')])
const GUN_CHARS = new Set(['rapi', 'anis', 'diddy', 'vaus', ...partnerHas('gun')])
const MARTIAL_CHARS = new Set(['gojo', 'deku', 'spe', 'luigi', 'creeper', 'chuck', 'suzuka', ...partnerHas('martial')])
const CASTER_CHARS = new Set(['ichi', 'ruri', 'nona', 'saki', 'kaoruko', 'akira', 'kotone', 'blinky', 'jinhsi', ...partnerHas('caster')])

const SUMMON_DOWN_CONFIG: Record<string, {
  kind: 'spirit' | 'drone' | 'puppet' | 'loong'
  behavior: 'shoot' | 'chase' | 'orbit'
  durationMs: number
  fireIntervalMs: number
  damage: number
  kbBase: number
  kbScaling: number
  speed?: number
  radius: number
  color: string
  explodeOnHit: boolean
}> = {
  youmu: { kind: 'spirit', behavior: 'orbit', durationMs: 8000, fireIntervalMs: 650, damage: 5.5, kbBase: 7, kbScaling: 8, radius: 0.52, color: '#34d399', explodeOnHit: false },
  firefly: { kind: 'drone', behavior: 'shoot', durationMs: 8000, fireIntervalMs: 850, damage: 5, kbBase: 6, kbScaling: 7, radius: 0.52, color: '#f97316', explodeOnHit: false },
  nona: { kind: 'puppet', behavior: 'chase', durationMs: 7500, fireIntervalMs: 700, damage: 9, kbBase: 9.5, kbScaling: 11, speed: 8.8, radius: 0.54, color: '#e879f9', explodeOnHit: true },
  jinhsi: { kind: 'loong', behavior: 'chase', durationMs: 9000, fireIntervalMs: 750, damage: 7.5, kbBase: 8.5, kbScaling: 9.5, speed: 9.8, radius: 0.9, color: '#fde047', explodeOnHit: false },
  omnom: { kind: 'puppet', behavior: 'chase', durationMs: 7500, fireIntervalMs: 650, damage: 8.5, kbBase: 9, kbScaling: 10, speed: 9.2, radius: 0.52, color: '#84cc16', explodeOnHit: true },
  blinky: { kind: 'spirit', behavior: 'chase', durationMs: 8000, fireIntervalMs: 700, damage: 5.5, kbBase: 7, kbScaling: 8, speed: 8.2, radius: 0.52, color: '#ef4444', explodeOnHit: false },
  angelo: { kind: 'spirit', behavior: 'chase', durationMs: 8500, fireIntervalMs: 700, damage: 6, kbBase: 7.5, kbScaling: 8.5, speed: 8.8, radius: 0.54, color: '#06b6d4', explodeOnHit: false },
  duo: { kind: 'spirit', behavior: 'chase', durationMs: 8000, fireIntervalMs: 650, damage: 7.5, kbBase: 8.5, kbScaling: 9.5, speed: 9.5, radius: 0.55, color: '#f97316', explodeOnHit: true },
}

function hitVfx(c: any, color: string, p: string, r: number, flip = false) {
  if (GUN_CHARS.has(p)) {
    c.fx({ kind: 'beam', pos: at(c, 0.15, 0.9), yaw: yawOf(c), length: r * 2.2, radius: 0.18, color, ttl: 150 })
    c.fx({ kind: 'burst', pos: at(c, 0.15, 0.9), color: '#fde047', ttl: 160, count: 6, speed: 5, size: 0.12 })
  } else if (MARTIAL_CHARS.has(p)) {
    c.fx({ kind: 'ring', pos: at(c, 0.12, 0.9), color, ttl: 200, radius: r * 0.95, plane: 'vertical' })
    c.fx({ kind: 'burst', pos: at(c, 0.12, 0.9), color: '#ffffff', ttl: 180, count: 8, speed: 4.5, size: 0.12 })
  } else if (CASTER_CHARS.has(p)) {
    c.fx({ kind: 'ring', pos: at(c, 0.12, 0.9), color, ttl: 220, radius: r })
    c.fx({ kind: 'burst', pos: at(c, 0.12, 0.9), color, ttl: 200, count: 8, speed: 4, size: 0.13 })
  } else {
    slash(c, color, { r, flip })
  }
}

/** 一般特招投射物打到人就會消失；只有這些角色的普通特招是「刻意設計」成穿透的（斬擊波／龍息／雷電） */
const PIERCE_S1 = new Set(['sukuna', 'jinhsi', 'samura', 'chihiro', 'sojo', 'hakuri'])
const HEAVY_CHARS = new Set(['deku', 'bakugo', 'sukuna', 'firefly', 'ellen', 'doh', 'stelle'])
const FAST_SWORD_CHARS = new Set(['chihiro', 'youmu', 'yodaka', 'miyabi', 'erika', 'hakuri', 'hibari', 'rover'])
const TONGUE_CHARS = new Set(['ladyfrog', 'omnelle'])
const EXPLODE_CHARS = new Set(['bakugo', 'creeper', 'blackbomber'])
const AIM_DASH_CHARS = new Set(['chuck', 'bakugo', 'firefly', 'deku', 'suzuka', 'spe', 'hajime', 'diddy', 'creeper'])


// ---------------------------------------------------------------- 技能2 專屬機制（依角色定位，取代通用的「投射／力場／環」）
type S2Variant = 'counter' | 'backstab' | 'trap' | 'vacuum' | 'rain'
const S2_VARIANT: Record<string, S2Variant> = {}
const assignS2 = (v: S2Variant, ids: string) => ids.split(' ').forEach((i) => { S2_VARIANT[i] = v })
// 只保留貼近原作的對應：路易吉的吸塵器（吸引）、炸彈人系的放置炸彈、諾娜的縫紉絲線（束縛陷阱）
assignS2('vacuum', 'luigi')
assignS2('trap', 'blackbomber nona')
// 《神樂缽》：千尋（淵天吸收反擊）、座村（梟感知→居合反擊）、伯理（藏：亞空間轉移斬）
assignS2('counter', 'chihiro samura')
assignS2('backstab', 'hakuri')
const S2_LABEL: Record<string, string> = { chihiro: '吸收反擊', samura: '感知居合', hakuri: '亞空間轉移斬' }

function s2Variant(p: string, name: string, color: string, v: S2Variant): SkillDef {
  const id = `${p}.s2`
  const tagOf = (d: string) => `【${S2_LABEL[p] ?? d}】`
  if (v === 'counter') {
    const iai = p === 'samura' // 座村：視覺被封、靠感知；窗口短但居合反擊更重
    const win = iai ? 380 : 460
    // 反擊架勢：短暫無敵，期間有敵人靠近就自動反擊；沒人來就空揮、破綻大
    return {
      id, name: `${name}${tagOf('反擊架勢')}`, energyCost: 15, cooldownMs: 2600, startupMs: iai ? 40 : 60, activeMs: win, recoveryMs: 300,
      hitbox: { offset: [0, 0.1, 0], radius: iai ? 3.0 : 2.7, manual: true }, damage: iai ? 15 : 12,
      knockback: { dir: [0, 0.6, 1], base: 13, scaling: 14, radial: true },
      hooks: {
        onActive(c) { c.setInvulnerable(win); c.fx({ kind: 'ring', pos: [...c.caster.pos], color, ttl: 460, radius: 1.5 }) },
        onTick(c) {
          if (c.phase !== 'active') return
          c.setLocalVelocity(0, null, 0)
          const e = c.nearestEnemy()
          if (!c.scratch.done && e && Math.hypot(e.pos[0] - c.caster.pos[0], e.pos[1] - c.caster.pos[1]) < 2.6) {
            c.scratch.done = true
            if (p === 'chihiro') c.caster.energy = Math.min(100, c.caster.energy + 15) // 淵天吸收對手的力量
            c.caster.facing = [e.pos[0] >= c.caster.pos[0] ? 1 : -1, 0]
            c.strike()
            c.shake(0.5)
            c.fx({ kind: 'ring', pos: [...c.caster.pos], color: '#ffffff', ttl: 320, radius: 3 })
            c.fx({ kind: 'burst', pos: [...c.caster.pos], color, ttl: 380, count: 22, speed: 8, size: 0.2 })
          }
        },
      },
    }
  }
  if (v === 'backstab') {
    // 瞬身背刺：閃到最近敵人背後並斬擊；距離太遠則只向前閃一小段
    return {
      id, name: `${name}${tagOf('瞬身背刺')}`, energyCost: 15, cooldownMs: 2400, startupMs: 90, activeMs: 170, recoveryMs: 320,
      hitbox: { offset: [0, 0.1, 0.9], radius: 1.6, manual: true }, damage: 11,
      knockback: { dir: [0, 0.4, 1], base: 12, scaling: 12.5 },
      hooks: {
        onActive(c) {
          const e = c.nearestEnemy()
          c.fx({ kind: 'afterimage', pos: [...c.caster.pos], yaw: yawOf(c), color, ttl: 300 })
          if (e && Math.abs(e.pos[0] - c.caster.pos[0]) < 9 && Math.abs(e.pos[1] - c.caster.pos[1]) < 5) {
            const side = -(e.facing[0] || 1)
            c.teleport([clampStageX(e.pos[0] + side * 1.2), e.pos[1], 0])
            c.caster.facing = [-side, 0]
          } else c.setLocalVelocity(0, 0, 14)
          c.strike()
          slash(c, color, { r: 2, tilt: 0.3, ttl: 260 })
          c.fx({ kind: 'burst', pos: [...c.caster.pos], color, ttl: 300, count: 14, speed: 6, size: 0.16 })
        },
      },
    }
  }
  if (v === 'trap') {
    // 設置陷阱：在前方地面放一個隱形力場，敵人踩進去會被拉向中心、減速並持續受傷
    return {
      id, name: `${name}【設置陷阱】`, energyCost: 15, cooldownMs: 3000, startupMs: 120, activeMs: 40, recoveryMs: 220,
      damage: 0, knockback: { dir: [0, 0, 0], base: 0, scaling: 0 },
      hooks: {
        onActive(c) {
          const pos: Vec3 = [clampStageX(c.caster.pos[0] + c.forward[0] * 3.2), Math.max(0, c.caster.pos[1] - 0.35), 0]
          c.spawnZone(pos, { radius: 1.7, durationMs: 6500, slowFactor: 0.55, color, damagePerSec: 11, pull: 16 })
          c.fx({ kind: 'ring', pos, color, ttl: 500, radius: 1.7 })
          c.fx({ kind: 'burst', pos, color, ttl: 400, count: 12, speed: 4, size: 0.14 })
        },
      },
    }
  }
  if (v === 'vacuum') {
    // 吸引：先把周圍敵人拉向自己，約 0.65 秒後再用爆發把人轟飛
    return {
      id, name: `${name}【吸引爆發】`, energyCost: 18, cooldownMs: 2800, startupMs: 100, activeMs: 760, recoveryMs: 260,
      hitbox: { offset: [0, 0.1, 0], radius: 2.2, manual: true }, damage: 11,
      knockback: { dir: [0, 0.6, 1], base: 14, scaling: 14, radial: true },
      hooks: {
        onActive(c) {
          c.spawnZone([...c.caster.pos] as Vec3, { radius: 4.6, durationMs: 700, slowFactor: 0.5, color, pull: 42 })
          c.fx({ kind: 'ring', pos: [...c.caster.pos], color, ttl: 700, radius: 4.4 })
        },
        onTick(c) {
          if (c.phase !== 'active') return
          c.setLocalVelocity(0, null, 0)
          if (!c.scratch.burst && c.phaseMs > 640) {
            c.scratch.burst = true
            c.strike()
            c.shake(0.5)
            c.fx({ kind: 'ring', pos: [...c.caster.pos], color: '#ffffff', ttl: 320, radius: 2.8 })
            c.fx({ kind: 'burst', pos: [...c.caster.pos], color, ttl: 400, count: 26, speed: 9, size: 0.2 })
          }
        },
      },
    }
  }
  // rain：在前方連續落下 4 顆小型爆彈，封鎖一整片區域
  return {
    id, name: `${name}【落彈封鎖】`, energyCost: 20, cooldownMs: 2600, startupMs: 140, activeMs: 60, recoveryMs: 240,
    damage: 7, knockback: { dir: [0, 0.6, 1], base: 10, scaling: 11, radial: true },
    hooks: {
      onActive(c) {
        for (let i = 0; i < 4; i++) {
          const x = clampStageX(c.caster.pos[0] + c.forward[0] * (1.8 + i * 1.7))
          c.spawnProjectile({ pos: [x, c.caster.pos[1] + 5.5 + i * 0.5, 0], vel: [0, -13, 0], radius: 0.4, ttlMs: 1100, color, explodeRadius: 1.8 })
        }
        c.fx({ kind: 'ring', pos: [...c.caster.pos], color, ttl: 260, radius: 1.4 })
      },
    },
  }
}

function registerKit(k: KitSpec) {
  const { p, color } = k
  const prof = CHAR_PROFILES[p] ?? {}
  const spd = prof.speed ?? 1
  const reach = prof.reach ?? 1
  const canCharge = CHARGE_ATTACK_CHARS.has(p)
  const isHeavy = HEAVY_CHARS.has(p)
  const isFast = FAST_SWORD_CHARS.has(p)
  const isGun = GUN_CHARS.has(p)
  const isCaster = CASTER_CHARS.has(p)
  const isMartial = MARTIAL_CHARS.has(p)
  const isTongue = TONGUE_CHARS.has(p)
  const tiltStyle = isGun ? 'gun' : isHeavy ? 'heavy' : isCaster ? 'caster' : isMartial ? 'martial' : 'sword'
  reg({
    id: `${p}.a1`, name: canCharge ? `${k.a1}（可蓄力）` : k.a1, energyCost: 0, chain: `${p}.a2`,
    startupMs: Math.round((isFast || isMartial ? 45 : isHeavy ? 65 : 55) * spd), activeMs: 85, recoveryMs: Math.round((isFast || isMartial ? 120 : 135) * spd),
    ...(canCharge ? { charge: { maxMs: 650, damageMult: [1, 2.3] as [number, number], knockbackMult: [1, 1.95] as [number, number] } } : {}),
    hitbox: { offset: [0, 0.12, (isTongue ? 1.35 : isFast ? 1.05 : 0.95) * reach], radius: (isTongue ? 1.05 : isFast ? 1.02 : 0.9) * reach },
    damage: isHeavy ? 4.6 : 3.5,
    knockback: { dir: [0, 0.22, 1], base: isHeavy ? 6.5 : 5.5, scaling: isHeavy ? 6.5 : 5.5 },
    hooks: {
      onActive(c) {
        if (prof.lunge) c.setLocalVelocity(0, null, prof.lunge)
        else if (isMartial || isFast) c.setLocalVelocity(0, null, 2.4)
        if (isGun) c.spawnProjectile({ pos: at(c, 0.15, 0.85), vel: [c.forward[0] * 22, 0, 0], radius: 0.25, ttlMs: 320, color })
        else if (isCaster && !canCharge) c.spawnProjectile({ pos: at(c, 0.15, 0.85), vel: [c.forward[0] * 14, 0, 0], radius: 0.3, ttlMs: 360, color })
        if (p === 'ichi') {
          // 伊奇普攻 a1：召喚「雷狐」電光斬擊
          c.fx({ kind: 'summon', model: 'thunderFox', pos: at(c, 0.25, 1.05), color: '#facc15', ttl: 420, size: 0.72, dir: c.forward[0] })
          c.fx({ kind: 'burst', pos: at(c, 0.2, 1.0), color: '#facc15', ttl: 200, count: 10, speed: 5.5, size: 0.14 })
        } else if (p === 'desscaras') {
          // 黛絲卡菈思普攻 a1：釋放「金色束縛魔石」
          c.fx({ kind: 'ring', pos: at(c, 0.2, 1.0), color: '#fde047', ttl: 260, radius: 1.45, plane: 'vertical' })
          c.fx({ kind: 'burst', pos: at(c, 0.2, 1.0), color: '#eab308', ttl: 200, count: 8, speed: 4.5, size: 0.14 })
        }
        hitVfx(c, c.chargeRatio > 0.35 ? color : '#ffffff', p, (1.3 + c.chargeRatio * 0.5) * reach)
        if (c.chargeRatio > 0.35) {
          c.fx({ kind: 'ring', pos: at(c, 0.12, 0.9), color, ttl: 260, radius: 1.6, plane: 'vertical' })
          c.shake(0.24)
        }
      },
      onHit(c) {
        if (prof.jabTrait) applyJabTraitFx(c, prof.jabTrait, at(c, 0.15, 0.9), color)
      },
    },
  })
  const hasJab3 = CHARGE_ATTACK_CHARS.has(p) || p === 'spe' || p === 'saki' || p === 'kotone' || p === 'yodaka' || p === 'ichi' || p === 'desscaras' || EXPLODE_CHARS.has(p)
  reg({
    id: `${p}.a2`, name: k.a2, energyCost: 0, ...(hasJab3 ? { chain: `${p}.a3` } : {}),
    startupMs: Math.round((isFast || isMartial ? 55 : 65) * spd), activeMs: 90, recoveryMs: Math.round((isFast ? 155 : 175) * spd),
    hitbox: { offset: [0, 0.12, (isTongue ? 1.45 : isFast ? 1.15 : 1.05) * reach], radius: (isFast || isTongue ? 1.1 : 1.0) * reach },
    damage: isHeavy ? 5.6 : 4.5,
    knockback: { dir: [0, prof.upPop ?? (isCaster ? 0.58 : 0.35), isCaster ? 0.75 : 1], base: hasJab3 ? 6.5 : 10, scaling: hasJab3 ? 6 : 10.5 },
    hooks: {
      onActive(c) {
        if (isGun) {
          c.spawnProjectile({ pos: at(c, 0.18, 0.9), vel: [c.forward[0] * 21, 1.8, 0], radius: 0.24, ttlMs: 340, color })
          c.spawnProjectile({ pos: at(c, 0.12, 0.9), vel: [c.forward[0] * 21, -1.2, 0], radius: 0.24, ttlMs: 340, color })
        }
        if (p === 'ichi') {
          // 伊奇普攻 a2：召喚「冰鯊」撕咬斬擊
          c.fx({ kind: 'summon', model: 'iceShark', pos: at(c, 0.2, 1.15), color: '#38bdf8', ttl: 460, size: 0.78, dir: c.forward[0] })
          c.fx({ kind: 'burst', pos: at(c, 0.2, 1.1), color: '#bae6fd', ttl: 220, count: 12, speed: 6, size: 0.15 })
        } else if (p === 'desscaras') {
          // 黛絲卡菈思普攻 a2：釋放「深淵雷電魔石」
          c.fx({ kind: 'pillar', pos: at(c, 0.1, 1.15), color: '#a855f7', ttl: 240, radius: 0.85 })
          c.fx({ kind: 'burst', pos: at(c, 0.2, 1.15), color: '#c084fc', ttl: 220, count: 12, speed: 6, size: 0.15 })
        }
        hitVfx(c, color, p, 1.45, true)
      },
    },
  })
  if (hasJab3) {
    reg({
      id: `${p}.a3`, name: `${k.a2}・終結連打`, energyCost: 0,
      startupMs: isFast ? 60 : 70, activeMs: 110, recoveryMs: 205,
      hitbox: { offset: [0, 0.15, 1.2], radius: isHeavy || EXPLODE_CHARS.has(p) ? 1.35 : 1.15 },
      damage: isHeavy ? 9.2 : 7.5,
      knockback: { dir: [0, 0.52, 1], base: isHeavy ? 13.5 : 11.5, scaling: isHeavy ? 13 : 11.5 },
      hooks: {
        onActive(c) {
          c.setLocalVelocity(0, null, isFast ? 5.2 : 4)
          hitVfx(c, color, p, 1.75, false)
          if (p === 'ichi') {
            // 伊奇終結 a3：召喚「夢貘 × 烏洛洛」王之魔法重擊
            c.fx({ kind: 'summon', model: 'baku', pos: at(c, 0.3, 1.25), color: '#a855f7', ttl: 540, size: 0.9, dir: c.forward[0] })
          } else if (p === 'desscaras') {
            // 黛絲卡菈思終結 a3：萬魔石共鳴「封魔石化」貫穿細劍！
            c.fx({ kind: 'beam', pos: at(c, 0.2, 1.0), yaw: yawOf(c), length: 4.5, radius: 0.22, color: '#fde047', ttl: 220 })
            c.fx({ kind: 'ring', pos: at(c, 0.2, 1.2), color: '#a855f7', ttl: 280, radius: 1.8 })
          }
          if (p === 'youmu' || p === 'chihiro' || p === 'sukuna') {
            hitVfx(c, '#ffffff', p, 1.9, true)
          }
          if (EXPLODE_CHARS.has(p)) {
            c.fx({ kind: 'burst', pos: at(c, 0.15, 1.1), color: '#f97316', ttl: 260, count: 14, speed: 7, size: 0.18 })
            c.shake(0.32)
          }
          c.fx({ kind: 'ring', pos: at(c, 0.15, 1.0), color, ttl: 240, radius: 1.4, plane: 'vertical' })
        },
      },
    })
  }
  registerTilts(p, { color, names: k.tilts, ranged: isGun, style: tiltStyle })
  if (p === 'deku' || p === 'hakuri' || p === 'rintaro' || p === 'stelle') {
    // 近戰重擊型 S1：不再是發射飛彈，而是大威力近身拳擊／威葬／球棒全壘打！
    reg({
      id: `${p}.s1`, name: k.s1.name, energyCost: 0, cooldownMs: 1350, startupMs: 130, activeMs: 140, recoveryMs: 220,
      charge: { maxMs: 650, damageMult: [1, 1.9], knockbackMult: [1, 1.65] },
      hitbox: { offset: [0, 0.2, 1.35], radius: p === 'hakuri' ? 2.1 : 1.55 }, damage: 13,
      knockback: { dir: [0, 0.45, 1], base: 14, scaling: 14.5 },
      hooks: {
        onActive(c) {
          c.setLocalVelocity(0, null, 7)
          c.fx({ kind: 'ring', pos: at(c, 0.2, 1.2), color, ttl: 280, radius: p === 'hakuri' ? 2.2 : 1.7, plane: 'vertical' })
          c.fx({ kind: 'burst', pos: at(c, 0.2, 1.2), color: k.s1.projColor, ttl: 240, count: 16, speed: 7, size: 0.18 })
          c.shake(0.4)
        },
      },
    })
  } else if (p === 'ladyfrog' || p === 'omnelle') {
    // 舌鞭／糖絲拉扯型 S1：遠距離命中將對手拉回自己身邊！
    reg({
      id: `${p}.s1`, name: k.s1.name, energyCost: 0, cooldownMs: 1400, startupMs: 100, activeMs: 130, recoveryMs: 210,
      hitbox: { offset: [0, 0.2, 2.2], radius: 1.45 }, damage: 8,
      knockback: { dir: [0, 0.45, -0.85], base: 9, scaling: 6 },
      hooks: {
        onActive(c) {
          c.fx({ kind: 'beam', pos: at(c, 0.2, 0.5), yaw: yawOf(c), length: 3.8, radius: 0.16, color, ttl: 190 })
        },
      },
    })
  } else if (p === 'ruri') {
    // 青木瑠璃（龍娘）：按住特招從嘴巴持續噴火；按越久火勢越弱，約 2.4 秒後完全熄滅。放開或熄滅後收招
    const FIRE_MS = 2400
    reg({
      id: `${p}.s1`, name: '龍之吐息（按住噴火・越久越弱）', energyCost: 0, cooldownMs: 1900, startupMs: 60, activeMs: 80, recoveryMs: 260,
      charge: { hidden: true, maxMs: FIRE_MS, damageMult: [1, 1], knockbackMult: [1, 1] },
      hitbox: { offset: [0, 0.3, 1.6], radius: 1.0, length: 3.2, manual: true }, damage: 2.4,
      knockback: { dir: [0, 0.25, 1], base: 3, scaling: 1.5, hitstunMs: 220 },
      hooks: {
        onStart(c) { c.scratch.baseD = c.caster.skill?.dmgMult ?? 1; c.scratch.baseK = c.caster.skill?.kbMult ?? 1; c.scratch.tick = 0 },
        onTick(c) {
          if (c.phase !== 'startup' || c.caster.skill?.released) return
          c.setLocalVelocity(0, null, 0) // 噴火時站定
          const power = Math.max(0, 1 - c.chargeRatio) // 火勢：1 → 0
          c.scratch.tick = (c.scratch.tick ?? 0) - c.dt * 1000
          if (c.scratch.tick > 0) return
          c.scratch.tick = 90
          if (power < 0.04) return // 已經噴不出火
          const sk = c.caster.skill
          if (sk) { sk.dmgMult = (c.scratch.baseD ?? 1) * power; sk.kbMult = (c.scratch.baseK ?? 1) * power; sk.hitSet.clear() }
          const len = 1.2 + 3.6 * power
          c.strike({ offset: [0, 0.3, 0.9 + len * 0.5], radius: 0.55 + 0.75 * power, length: len })
          const m = at(c, 0.3, 0.7) // 嘴巴位置
          c.fx({ kind: 'beam', pos: m, yaw: yawOf(c), length: len, radius: 0.18 + 0.32 * power, color: power > 0.5 ? '#fb923c' : '#f87171', ttl: 140 })
          c.fx({ kind: 'burst', pos: at(c, 0.3, 0.7 + len), color: power > 0.5 ? '#fde047' : '#f97316', ttl: 260, count: Math.max(2, Math.round(10 * power)), speed: 2 + 5 * power, size: 0.08 + 0.12 * power })
        },
        onActive(c) {
          // 太快放開：噴一小口火
          if (c.chargeRatio < 0.12) {
            const sk = c.caster.skill
            if (sk) { sk.dmgMult = c.scratch.baseD ?? 1; sk.hitSet.clear() }
            c.strike({ offset: [0, 0.3, 1.9], radius: 1.0, length: 3.2 })
            c.fx({ kind: 'beam', pos: at(c, 0.3, 0.7), yaw: yawOf(c), length: 4, radius: 0.4, color: '#fb923c', ttl: 160 })
          }
        },
      },
    })
  } else if (p === 'chuck') {
    // Chuck S1：音速貫穿閃擊（直接衝穿敵人）
    reg({
      id: `${p}.s1`, name: k.s1.name, energyCost: 0, cooldownMs: 1200, startupMs: 60, activeMs: 180, recoveryMs: 180,
      hitbox: { offset: [0, 0.15, 0.5], radius: 1.2 }, damage: 9,
      knockback: { dir: [0, 0.5, 1], base: 11, scaling: 12 },
      hooks: {
        onTick(c) {
          if (c.phase === 'active') { c.setLocalVelocity(0, 0.4, 34); trail(c, 25, '#fde047', 200) }
        },
      },
    })
  } else {
    reg({
      id: `${p}.s1`, name: k.s1.name, energyCost: 0,
      // 天降型（鎖定頭頂）：冷卻長、擊退低，避免連發把人直接轟出場外
      cooldownMs: p === 'mino' || p === 'doh' || p === 'jinhsi' ? 3200 : p === 'desscaras' ? 1500 : 1200, startupMs: 135, activeMs: 50, recoveryMs: 215,
      damage: p === 'mino' || p === 'doh' || p === 'jinhsi' ? 7 : 9.5,
      knockback: p === 'mino' || p === 'doh' || p === 'jinhsi'
        ? { dir: [0, 0.7, 0.6], base: 6, scaling: 6.5 }
        : { dir: [0, 0.45, 1], base: 11, scaling: 11.5 },
      hooks: {
        onActive(c) {
          const baseVel = p === 'paddle' ? 26 : p === 'sukuna' || p === 'jinhsi' ? 24 : (k.s1.speed ?? 19)
          const spawnMain = (vx: number, vy: number) => c.spawnProjectile({
            pos: at(c, 0.15, 0.9),
            vel: [vx, vy, 0],
            radius: p === 'doh' ? 0.65 : 0.48,
            ttlMs: 1250,
            color: k.s1.projColor,
            pierce: PIERCE_S1.has(p),
            gravity: k.s1.explode ? -16 : 0,
            explodeRadius: k.s1.explode,
            steerable: k.s1.steerable,
          })
          if (p === 'mino' || p === 'doh' || p === 'jinhsi') {
            // 天降攻擊型 S1：鎖定最近敵人頭頂從高空落下！
            const tgt = c.nearestEnemy()
            const tx = tgt ? tgt.pos[0] : clampStageX(c.caster.pos[0] + c.forward[0] * 5)
            c.fx({ kind: 'ring', pos: [tx, 11.5, 0], color: k.s1.projColor, ttl: 260, radius: 1.4 })
            c.spawnProjectile({ pos: [tx, 12, 0], vel: [0, -21, 0], radius: p === 'doh' ? 0.72 : 0.56, ttlMs: 1400, color: k.s1.projColor, gravity: -12, explodeRadius: 2.5 })
            if (p === 'jinhsi') {
              c.fx({ kind: 'pillar', pos: [tx, 0, 0], color: '#fde047', ttl: 320, radius: 1.1 })
              c.fx({ kind: 'summon', model: 'loong', pos: [tx, 5.5, 0], color: '#fde047', ttl: 750, size: 0.95, dir: c.forward[0] })
            }
          } else if (p === 'blackbomber') {
            // 原地放置定時炸彈
            c.spawnProjectile({ pos: at(c, 0.1, 0.8), vel: [c.forward[0] * 3, 2.5, 0], radius: 0.52, ttlMs: 950, color: '#ec4899', gravity: -18, explodeRadius: 3.1 })
          } else if (p === 'nona' || p === 'akira' || p === 'hibari' || p === 'ducky') {
            const spread = p === 'nona' ? [-2.4, 0, 2.4] : [-1.5, 0, 1.5]
            for (const vy of spread) spawnMain(c.forward[0] * baseVel, vy)
          } else if (p === 'rapi' || p === 'anis' || p === 'diddy') {
            for (const [m, vy] of [[1.15, 0.8], [1.0, 0], [0.85, -0.8]] as const) {
              spawnMain(c.forward[0] * (baseVel * m), vy)
            }
            c.fx({ kind: 'burst', pos: at(c, 0.2, 0.9), color: k.s1.projColor, ttl: 180, count: 8, speed: 5, size: 0.14 })
          } else if (p === 'ufo' || p === 'viper') {
            for (const vy of [-0.9, 0.9]) spawnMain(c.forward[0] * baseVel, vy)
          } else if (p === 'bakugo') {
            // 爆豪：AP Shot 貫穿爆破彈 ＋ 雙發手榴彈弧線齊射
            c.spawnProjectile({ pos: at(c, 0.2, 0.9), vel: [c.forward[0] * 25, 0, 0], radius: 0.44, ttlMs: 1100, color: '#fde047', pierce: true })
            for (const vy of [2.8, -0.8]) {
              c.spawnProjectile({ pos: at(c, 0.25, 0.85), vel: [c.forward[0] * 17, vy, 0], radius: 0.42, ttlMs: 1150, color: '#f97316', gravity: -16, explodeRadius: 2.3 })
            }
            c.fx({ kind: 'burst', pos: at(c, 0.2, 0.9), color: '#fb923c', ttl: 220, count: 12, speed: 6, size: 0.16 })
          } else if (p === 'sukuna') {
            spawnMain(c.forward[0] * baseVel, 0.7)
            spawnMain(c.forward[0] * (baseVel * 1.08), -0.7)
          } else if (p === 'sojo') {
            // 鳴：三道連續雷鳴，高度略有不同，穿透
            for (const vy of [-1.4, 0, 1.4]) spawnMain(c.forward[0] * 27, vy)
            c.fx({ kind: 'burst', pos: at(c, 0.2, 0.9), color: '#bae6fd', ttl: 200, count: 12, speed: 6, size: 0.14 })
          } else if (p === 'seija') {
            spawnMain(c.forward[0] * baseVel, 0)
            spawnMain(-c.forward[0] * (baseVel * 0.8), 1.8)
          } else if (p === 'youmu') {
            spawnMain(c.forward[0] * baseVel, 0)
            spawnMain(c.forward[0] * (baseVel * 1.18), 1.2)
          } else if (p === 'desscaras') {
            // 黛絲卡菈思：只發射一顆直線飛行的魔彈（不追蹤；比原本的魔彈略大、爆炸範圍也大一點，補回少掉的兩顆；冷卻 1.2→1.5 秒）
            c.spawnProjectile({ pos: at(c, 0.2, 0.9), vel: [c.forward[0] * 17, 0, 0], radius: 0.6, ttlMs: 1800, color: k.s1.projColor, maxRange: 24, explodeRadius: 2.2 })
          } else if (p === 'blinky' || p === 'lumine') {
            // 可控追蹤魔彈
            c.spawnProjectile({ pos: at(c, 0.2, 0.9), vel: [c.forward[0] * 17, 0, 0], radius: 0.52, ttlMs: 1500, color: k.s1.projColor, steerable: 5.0, explodeRadius: k.s1.explode })
          } else {
            spawnMain(c.forward[0] * baseVel, k.s1.explode ? 3 : 0)
          }
        },
      },
    })
  }
  if (p === 'samura' || p === 'chihiro' || p === 'sojo') {
    reg({
      id: `${p}.side`, name: k.side, energyCost: 0, cooldownMs: 1450, startupMs: 95, activeMs: 140, recoveryMs: 180,
      hitbox: { offset: [0, 0.15, 0.4], radius: 1.65 }, damage: 11.5,
      knockback: { dir: [0, 0.45, 1], base: 12.5, scaling: 13.5 },
      hooks: {
        onStart(c) {
          c.fx({ kind: 'afterimage', pos: [...c.caster.pos], yaw: yawOf(c), color, ttl: 260 })
          c.fx({ kind: 'ring', pos: [...c.caster.pos], color: '#ffffff', ttl: 180, radius: 1.0, plane: 'vertical' })
        },
        onActive(c) {
          const m = getMechanic(c.caster.id)
          const empowered = !!m && ((m.kind === 'awaken' && m.activeMs > 0) || (m.kind === 'limit' && m.gauge >= 95))
          const startPos: Vec3 = [...c.caster.pos]
          const dist = empowered ? 8.2 : 6.2
          // 座村／千礦（淵天）／嚴一（刳雲）及拿妖刀的漣伯理：傳送方向跟著搖桿 360° 改變（斜上、斜下、正上、正下都行），沒推方向就是面向的水平方向；軌跡光束也沿著這個方向畫
          let dirX = c.forward[0], dirY = 0
          {
            const ax = c.aimX ?? 0, ay = c.aimY ?? 0
            const m2 = Math.hypot(ax, ay)
            if (m2 > 0.4) { dirX = ax / m2; dirY = ay / m2 }
            if (Math.abs(dirX) > 0.2) c.caster.facing[0] = dirX > 0 ? 1 : -1
          }
          const destX = clampStageX(startPos[0] + dirX * dist)
          const realDist = Math.abs(dirX) > 0.001 ? Math.abs(destX - startPos[0]) / Math.abs(dirX) : dist
          let destY = startPos[1] + dirY * Math.min(dist, realDist)
          const stg0 = resolveStage(useGameStore.getState().stageId, useGameStore.getState().stageForm)
          if (destY < 0.6 && hasGround(stg0, destX)) destY = Math.max(startPos[1] > 0.6 ? 0.6 : startPos[1], 0.6) // 往下傳送不要鑽進地面
          destY = Math.min(destY, 22)
          const dest = destX
          const trailLen = Math.max(2, Math.hypot(destX - startPos[0], destY - startPos[1]))
          c.fx({ kind: 'beam', pos: [startPos[0], startPos[1] + 0.15, 0], yaw: dirX >= 0 ? Math.PI / 2 : -Math.PI / 2, tilt: Math.atan2(destY - startPos[1], Math.max(0.0001, Math.abs(destX - startPos[0]))), length: trailLen, radius: empowered ? 0.34 : 0.18, color: empowered ? '#fde047' : color, ttl: empowered ? 320 : 200 })
          if (p === 'sojo') { // 鳴：雷電沿路徑劈下，路上的人也會被打到
            c.strike({ offset: [0, 0.15 + (destY - startPos[1]) / 2, Math.abs(dest - startPos[0]) / 2], radius: trailLen / 2 + 0.8 })
            c.fx({ kind: 'pillar', pos: [startPos[0] + dirX * 2.5, startPos[1] + dirY * 2.5, 0], color: '#bae6fd', ttl: 220, radius: 0.7 })
          }
          const endY = destY
          c.teleport([dest, endY, 0])
          c.setVelocity(0, 0, 0)
          slash(c, empowered ? '#fde047' : color, { r: empowered ? 2.4 : 1.7 })
          c.fx({ kind: 'ring', pos: [dest, endY, 0], color, ttl: 280, radius: empowered ? 2.2 : 1.5, plane: 'vertical' })
          c.fx({ kind: 'burst', pos: [dest, endY, 0], color: empowered ? '#ffffff' : color, ttl: 260, count: empowered ? 18 : 10, speed: empowered ? 7.5 : 5, size: 0.16 })
          if (empowered) {
            c.strike({ offset: [0, 0.15, 0], radius: 2.3 })
            c.spawnProjectile({ pos: [dest, endY + 0.15, 0], vel: [dirX * 26, dirY * 26, 0], radius: 0.55, ttlMs: 850, pierce: true, color })
            c.shake(0.45)
          }
        },
      },
    })
  } else if (TELEPORT_SIDE_CHARS.has(p)) {
    reg({
      id: `${p}.side`, name: k.side, energyCost: 0, cooldownMs: 1550, startupMs: 90, activeMs: 120, recoveryMs: 200,
      hitbox: { offset: [0, 0.15, 0.4], radius: 1.3 }, damage: 9,
      knockback: { dir: [0, 0.45, 1], base: 11.5, scaling: 12.5 },
      hooks: {
        onStart(c) { c.fx({ kind: 'afterimage', pos: [...c.caster.pos], color, ttl: 260, size: 0.7 }) },
        onActive(c) {
          // 傳送方向跟著搖桿 360° 改變；沒推方向就是面向的水平方向
          let dirX = c.forward[0], dirY = 0
          { const ax = c.aimX ?? 0, ay = c.aimY ?? 0, m2 = Math.hypot(ax, ay); if (m2 > 0.4) { dirX = ax / m2; dirY = ay / m2 }; if (Math.abs(dirX) > 0.2) c.caster.facing[0] = dirX > 0 ? 1 : -1 }
          let dest = clampStageX(c.caster.pos[0] + dirX * 6.4)
          let destY = c.caster.pos[1] + dirY * 6.4 * (Math.abs(dirX) > 0.001 ? Math.min(1, Math.abs(dest - c.caster.pos[0]) / Math.abs(dirX * 6.4)) : 1)
          { const stg0 = resolveStage(useGameStore.getState().stageId, useGameStore.getState().stageForm); if (destY < 0.6 && hasGround(stg0, dest)) destY = Math.max(c.caster.pos[1], 0.6); destY = Math.min(destY, 22) }
          if (p === 'seija') {
            const tgt = c.nearestEnemy()
            if (tgt) {
              dest = clampStageX(tgt.pos[0] - tgt.facing[0] * 1.5)
              c.caster.facing[0] = tgt.facing[0]
            }
          }
          if (p === 'seija') destY = c.caster.pos[1]
          c.teleport([dest, destY, 0])
          c.setVelocity(0, 0, 0)
          c.fx({ kind: 'ring', pos: [dest, destY, 0], color, ttl: 280, radius: 1.5, plane: 'vertical' })
          c.fx({ kind: 'burst', pos: [dest, destY, 0], color, ttl: 260, count: 10, speed: 5, size: 0.14 })
        },
      },
    })
  } else if (RANGED_SIDE_CHARS.has(p)) {
    reg({
      id: `${p}.side`, name: k.side, energyCost: 0, cooldownMs: 1500, startupMs: 100, activeMs: 180, recoveryMs: 200,
      hitbox: { offset: [0, 0.1, 0.5], radius: 1.05 }, damage: 8.5,
      knockback: { dir: [0, 0.4, 1], base: 10.5, scaling: 11.5 },
      hooks: {
        onActive(c) {
          c.setVelocity(c.forward[0] * 21, 2.5, 0)
          c.spawnProjectile({ pos: at(c, 0.15, 0.8), vel: [c.forward[0] * 21, 0, 0], radius: 0.42, ttlMs: 950, color })
        },
        onTick(c) {
          if (c.phase === 'active') c.setLocalVelocity(0, null, 20)
        },
        onHit(c) {
          if (p === 'hutao') c.caster.damage = Math.max(0, c.caster.damage - 3)
        },
      },
    })
  } else if (p === 'chuck') {
    const baseSide = aimDashMove(`${p}.side`, '彈弓音速發射！', prof.sideColor ?? color, { speed: prof.sideSpeed ?? 34, dmg: 10.5, base: 12.5, scaling: 13.5 })
    const prevStart = baseSide.hooks?.onStart
    const prevActive = baseSide.hooks?.onActive
    baseSide.startupMs = Math.max(baseSide.startupMs, 150)
    baseSide.hooks = {
      ...baseSide.hooks,
      onStart(c) {
        prevStart?.(c)
        c.setVelocity(-c.forward[0] * 2.5, 0.5, 0)
      },
      onActive(c) {
        // 蓄力結束放開的瞬間才出現彈弓並彈射出去！
        c.fx({ kind: 'slingshot', pos: [...c.caster.pos], color: '#92400e', ttl: 950, yaw: c.forward[0] > 0 ? Math.PI / 2 : -Math.PI / 2 })
        prevActive?.(c)
        c.fx({ kind: 'burst', pos: [...c.caster.pos], color: '#fde047', ttl: 260, count: 14, speed: 7, size: 0.16 })
      },
    }
    reg(baseSide)
  } else if (AIM_DASH_CHARS.has(p)) {
    reg(aimDashMove(`${p}.side`, k.side, prof.sideColor ?? color, { speed: prof.sideSpeed ?? 24, dmg: 9.5, base: 12, scaling: 13 }))
  } else {
    reg(dashMove(`${p}.side`, k.side, prof.sideColor ?? color, { speed: prof.sideSpeed ?? 24, dmg: 9.5, base: 12, scaling: 13 }))
  }

  if (p === 'nona') {
    reg({
      id: `${p}.up`, name: '魔絲針線・場邊鉤索回場', energyCost: 0, cooldownMs: 1300, startupMs: 65, activeMs: 320, recoveryMs: 140,
      hitbox: { offset: [0, 0.3, 0], radius: 1.45 }, damage: 8,
      knockback: { dir: [0, 0.85, 0.4], base: 11, scaling: 12, radial: true },
      hooks: {
        onActive(c) {
          const s = useGameStore.getState()
          const stg = resolveStage(s.stageId, s.stageForm)
          const ld = nearestLedge(c)
          const side = ld.side
          c.scratch.ledgeX = ld.x
          const ledgePos: Vec3 = [ld.x, 0.25, 0]
          const dx = ledgePos[0] - c.caster.pos[0]
          const dy = ledgePos[1] - c.caster.pos[1]
          const dist = Math.hypot(dx, dy)
          c.scratch.hooked = false
          // 只有「非走出場地、在空中、而且高度低於邊緣」才自動用線勾邊回場；站在地上或比邊緣高時不自動勾邊，照一般上特招（往上瞬移）
          if (!stg.walkOff && dist < 14 && !c.caster.grounded && c.caster.pos[1] < 0.8) {
            // 魔絲勾住場邊，像鐘擺一樣垂著盪：從外側擺進來，到內側最高點時放手往上翻上場
            c.scratch.hooked = true
            c.scratch.side = side
            const ax = ld.x - side * 0.3, ay = 1.2
            const rx = c.caster.pos[0] - ax, ry = c.caster.pos[1] - ay
            const L = Math.max(2.4, Math.min(6.5, Math.hypot(rx, ry)))
            c.scratch.pend = { ax, ay, L, th: Math.atan2(rx, -ry), w: 0, t: 0, dot: 0 }
            c.def.activeMs = 3200 // 招式在 startSkill 時已被複製一份：要改「正在施放的這份」（c.def），改註冊表不會生效
            c.fx({ kind: 'ring', pos: [ax, ay, 0], color: '#e879f9', ttl: 360, radius: 1.2, plane: 'vertical' })
            c.setGravityScale(0)
            c.setVelocity(0, 0, 0)
          } else {
            const dd = getSkill('nona.up'); if (dd) dd.activeMs = 320
            c.teleport([c.caster.pos[0] + c.forward[0] * 1.2, c.caster.pos[1] + 5.0, 0])
            c.setVelocity(c.forward[0] * 3, 4.5, 0)
            c.fx({ kind: 'ring', pos: [...c.caster.pos], color, ttl: 320, radius: 1.8 })
          }
        },
        onTick(c) {
          const P = c.scratch.pend as { ax: number; ay: number; L: number; th: number; w: number; t: number; dot: number } | undefined
          if (!c.scratch.hooked || !P || c.scratch.reeled || c.phase !== 'active') return
          const dt = Math.min(c.dt, 0.033)
          P.t += dt
          // 單擺：θ'' = -(g/L)·sinθ（g/L 取 20 ≈ 半個擺動約 0.7 秒）；推搖桿可以加一點擺盪的力
          P.w += (-20 * Math.sin(P.th) + (c.aimX ?? 0) * 6) * dt
          P.w *= 1 - 0.25 * dt
          P.th += P.w * dt
          const tx = P.ax + Math.sin(P.th) * P.L, ty = P.ay - Math.cos(P.th) * P.L
          c.setVelocity((tx - c.caster.pos[0]) / dt, (ty - c.caster.pos[1]) / dt, 0)
          // 魔絲：沿著繩子畫一排光點
          drawThread(c, c.scratch.ledgeX as number, 0.15, '#f0abfc')
          const reelToLedge = () => {
            const lx = c.scratch.ledgeX as number
            c.scratch.reeled = true
            c.setGravityScale(0)
            c.setVelocity(0, 0, 0)
            c.teleport([lx + c.scratch.side * 0.5, -0.5, 0])
            c.caster.ledgeCd = 0
            c.caster.vel = [0, 0, 0]
            c.caster.forceLedge = { x: lx, side: c.scratch.side }
            c.def.recoveryMs = 0 // 收線後立刻交給抓邊判定，不要等收招
            c.fx({ kind: 'ring', pos: [lx, 0, 0], color: '#e879f9', ttl: 320, radius: 1.3, plane: 'vertical' })
            c.fx({ kind: 'burst', pos: [...c.caster.pos], color: '#e879f9', ttl: 260, count: 12, speed: 5, size: 0.14 })
            c.endActive()
          }
          // 按一下跳躍／特招或擺盪達 2.6 秒逾時：一律穩定收線拉去抓邊，不直接放手墜落
          if (((c.jumpPressed || c.skillPressed) && P.t > 0.08) || P.t > 2.6) {
            reelToLedge()
            return
          }
        },
        onEnd(c) {
          if (c.caster.fsm !== 'LEDGE' && !c.caster.forceLedge) c.setGravityScale(1)
          const dd = getSkill('nona.up'); if (dd) dd.activeMs = 320
        },
      },
    })
  } else if (TELEPORT_UP_CHARS.has(p)) {
    reg({
      id: `${p}.up`, name: k.up, energyCost: 0, cooldownMs: 1400, startupMs: 85, activeMs: 130, recoveryMs: 240,
      hitbox: { offset: [0, 0.3, 0], radius: 1.45 }, damage: 8,
      knockback: { dir: [0, 0.85, 0.4], base: 11, scaling: 12, radial: true },
      hooks: {
        onStart(c) { c.fx({ kind: 'ring', pos: [...c.caster.pos], color, ttl: 240, radius: 1.4 }) },
        onActive(c) {
          if (p === 'sojo') {
            // 回場強化：在場外時，雷電瞬移會朝場地中央斜上方跳 9 格（原本只是垂直上升，常常回不來）
            const st = useGameStore.getState()
            const hx = resolveStage(st.stageId, st.stageForm).half.x
            const px = c.caster.pos[0]
            const out = Math.abs(px) > hx - 2.5
            const dirX = out ? -Math.sign(px) : c.forward[0]
            const destX = out ? clampStageX(px + dirX * 9) : px + dirX * 1.2
            const destY = c.caster.pos[1] + (out ? 6.5 : 5.0)
            c.fx({ kind: 'beam', pos: [...c.caster.pos], yaw: Math.atan2(destX - px, 0.001), length: Math.abs(destX - px) + 0.5, radius: 0.16, color: '#bae6fd', ttl: 260 })
            c.teleport([destX, destY, 0])
            c.setVelocity(dirX * 2, out ? 8 : 4.5, 0)
          } else {
            c.teleport([c.caster.pos[0] + c.forward[0] * 1.2, c.caster.pos[1] + 5.0, 0])
            c.setVelocity(c.forward[0] * 3, 4.5, 0)
          }
          c.fx({ kind: 'ring', pos: [...c.caster.pos], color, ttl: 320, radius: 1.8 })
          if (p === 'sojo') { // 降：升到雷雲上後，向下方劈落三道落雷
            for (const vx of [-3.5, 0, 3.5]) c.spawnProjectile({ pos: [c.caster.pos[0], c.caster.pos[1] - 0.3, 0], vel: [vx, -15, 0], radius: 0.42, ttlMs: 900, color: '#bae6fd', explodeRadius: 1.7 })
          }
        },
      },
    })
  } else if (WIND_UP_CHARS.has(p)) {
    reg({
      id: `${p}.up`, name: k.up, energyCost: 0, cooldownMs: 1350, startupMs: 80, activeMs: 320, recoveryMs: 220,
      hitbox: { offset: [0, -0.1, 0], radius: 1.55 }, damage: 7.5,
      knockback: { dir: [0, 0.9, 0.3], base: 10.5, scaling: 11.5, radial: true },
      hooks: {
        onActive(c) {
          c.setVelocity(c.forward[0] * 5, 16.5, 0)
          c.fx({ kind: 'pillar', pos: [...c.caster.pos], color, ttl: 360, radius: 1.3 })
          c.fx({ kind: 'ring', pos: [...c.caster.pos], color: '#ffffff', ttl: 320, radius: 1.8 })
        },
      },
    })
  } else {
    const customRise = prof.upRise ?? 18.5
    reg(upRise(`${p}.up`, k.up, color, { dmg: isHeavy ? 10 : 8.5, base: 11.5, scaling: 13, rise: customRise }))
  }

  if (p === 'creeper') {
    reg({
      id: `${p}.down`, name: '嘶嘶蓄力大自爆！', energyCost: 0, cooldownMs: 2100, startupMs: 240, activeMs: 140, recoveryMs: 260,
      hitbox: { offset: [0, 0.2, 0], radius: 3.3 }, damage: 16,
      knockback: { dir: [0, 0.72, 1], base: 16, scaling: 16, radial: true },
      hooks: {
        onStart(c) {
          c.caster.flashMs = 240
          c.fx({ kind: 'ring', pos: [...c.caster.pos], color: '#ffffff', ttl: 240, radius: 1.5 })
        },
        onActive(c) {
          c.fx({ kind: 'ring', pos: [...c.caster.pos], color: '#f97316', ttl: 420, radius: 3.4 })
          c.fx({ kind: 'ring', pos: [...c.caster.pos], color: '#4ade80', ttl: 380, radius: 2.8, plane: 'vertical' })
          c.fx({ kind: 'burst', pos: [...c.caster.pos], color: '#f97316', ttl: 420, count: 32, speed: 10, size: 0.24 })
          c.shake(0.65)
        },
      },
    })
  } else if (p === 'gojo') {
    // 術式順轉「蒼」：在前方製造吸引點，把敵人拉過來，最後輕微收束（再接「赫」或重擊就是經典連段）
    reg({
      id: `${p}.down`, name: '術式順轉「蒼」（吸引）', energyCost: 0, cooldownMs: 2300, startupMs: 90, activeMs: 760, recoveryMs: 230,
      hitbox: { offset: [0, 0.1, 2.3], radius: 1.5, manual: true }, damage: 8,
      knockback: { dir: [0, 0.25, -0.8], base: 6, scaling: 6 }, // 往自己方向收
      hooks: {
        onActive(c) {
          const pos: Vec3 = [clampStageX(c.caster.pos[0] + c.forward[0] * 2.4), c.caster.pos[1], 0]
          c.spawnZone(pos, { radius: 3.6, durationMs: 700, slowFactor: 0.6, color: '#60a5fa', pull: 48 })
          c.fx({ kind: 'ring', pos, color: '#60a5fa', ttl: 700, radius: 3.4 })
          c.fx({ kind: 'burst', pos, color: '#93c5fd', ttl: 500, count: 18, speed: 3, size: 0.16 })
        },
        onTick(c) {
          if (c.phase !== 'active') return
          c.setLocalVelocity(0, null, 0)
          if (!c.scratch.fin && c.phaseMs > 620) {
            c.scratch.fin = true
            c.strike()
            c.fx({ kind: 'ring', pos: [c.caster.pos[0] + c.forward[0] * 2.3, c.caster.pos[1], 0], color: '#ffffff', ttl: 260, radius: 1.8 })
          }
        },
      },
    })
  } else if (p === 'miramira') {
    reg({
      id: `${p}.down`, name: k.down, energyCost: 0, cooldownMs: 1750, startupMs: 100, activeMs: 170, recoveryMs: 220,
      hitbox: { offset: [0, -0.1, 0.6], radius: 2.1 }, damage: 10.5,
      knockback: { dir: [0, -0.85, 0.2], base: 11.5, scaling: 13, radial: true },
      hooks: {
        onActive(c) {
          c.fx({ kind: 'ring', pos: at(c, -0.35, 0.6), color: '#a855f7', ttl: 360, radius: 2.2 })
          c.fx({ kind: 'pillar', pos: at(c, -0.2, 0.6), color: '#14b8a6', ttl: 320, radius: 1.1 })
          c.shake(0.32)
        },
      },
    })
  } else if (SUMMON_DOWN_CONFIG[p]) {
    const sumCfg = SUMMON_DOWN_CONFIG[p]
    reg({
      id: `${p}.down`, name: k.down, energyCost: 0, cooldownMs: 2600, startupMs: 90, activeMs: 120, recoveryMs: 180,
      hitbox: { offset: [0, 0.2, 0], radius: 1.55 }, damage: 6,
      knockback: { dir: [0.5, 0.6, 0], base: 8, scaling: 8, radial: true },
      hooks: {
        onActive(c) {
          c.spawnSummon(sumCfg)
          c.fx({ kind: 'burst', pos: [...c.caster.pos], color: sumCfg.color, ttl: 260, count: 10, speed: 5, size: 0.14 })
        },
      },
    })
  } else if (p === 'sojo') {
    // 結：冰結反擊。無敵＋反射飛行物；成功命中會把對手凍住（擊飛很小，但硬直很長，可接連段）
    reg({
      id: `${p}.down`, name: k.down, energyCost: 0, cooldownMs: 1900, startupMs: 70, activeMs: 200, recoveryMs: 230,
      hitbox: { offset: [0, 0.1, 0], radius: 2.6 }, damage: 9,
      knockback: { dir: [0, 0.15, 1], base: 3, scaling: 2, radial: true, hitstunMs: 1000 },
      hooks: {
        onStart(c) {
          c.setInvulnerable(320)
          c.caster.reflectMs = 520
          c.fx({ kind: 'ring', pos: [...c.caster.pos], color: '#bae6fd', ttl: 420, radius: 2.0, plane: 'vertical' })
        },
        onActive(c) {
          c.fx({ kind: 'ring', pos: [...c.caster.pos], color: '#e0f2fe', ttl: 360, radius: 2.6 })
          c.fx({ kind: 'burst', pos: [...c.caster.pos], color: '#bae6fd', ttl: 360, count: 20, speed: 6, size: 0.16 })
          c.shake(0.3)
        },
      },
    })
  } else if (COUNTER_DOWN_CHARS.has(p)) {
    reg({
      id: `${p}.down`, name: k.down, energyCost: 0, cooldownMs: 1700, startupMs: 90, activeMs: 180, recoveryMs: 230,
      hitbox: { offset: [0, 0.1, 0], radius: 2.3 }, damage: 10,
      knockback: { dir: [0, 0.65, 1], base: 13, scaling: 13.5, radial: true },
      hooks: {
        onStart(c) {
          c.setInvulnerable(240)
          c.caster.reflectMs = 380
          c.fx({ kind: 'ring', pos: [...c.caster.pos], color: '#38bdf8', ttl: 380, radius: 1.8, plane: 'vertical' })
        },
        onActive(c) {
          c.fx({ kind: 'ring', pos: [...c.caster.pos], color, ttl: 340, radius: 2.3, plane: 'vertical' })
          c.fx({ kind: 'burst', pos: [...c.caster.pos], color: '#ffffff', ttl: 280, count: 12, speed: 6, size: 0.14 })
          c.shake(0.32)
        },
      },
    })
  } else if (TRAP_DOWN_CHARS.has(p)) {
    reg({
      id: `${p}.down`, name: k.down, energyCost: 0, cooldownMs: 1800, startupMs: 100, activeMs: 80, recoveryMs: 220,
      damage: 11, knockback: { dir: [0, 0.75, 1], base: 13, scaling: 14, radial: true },
      hooks: {
        onActive(c) {
          c.setVelocity(-c.forward[0] * 4, 6.5, 0)
          c.spawnProjectile({ pos: [c.caster.pos[0], c.caster.pos[1] - 0.2, 0], vel: [0, -8, 0], radius: 0.5, ttlMs: 1500, color, gravity: -18, explodeRadius: 2.5 })
        },
        onHit(_c, tgt) {
          if (p === 'seija') tgt.facing = [tgt.facing[0] === 1 ? -1 : 1, 0]
        },
      },
    })
  } else if (p === 'mino') {
    reg({
      id: `${p}.down`, name: k.down, energyCost: 0, cooldownMs: 1700, startupMs: 90, activeMs: 360, recoveryMs: 240,
      hitbox: { offset: [0, -0.45, 0.1], radius: 2.3 }, damage: 12,
      knockback: { dir: [0, -0.5, 0.8], base: 13.5, scaling: 14, radial: true },
      hooks: {
        onStart(c) { c.setVelocity(0, -24, 0) },
        onTick(c) {
          if (c.phase === 'active' && c.isGrounded()) {
            c.fx({ kind: 'ring', pos: [...c.caster.pos], color, ttl: 380, radius: 2.5 })
            c.shake(0.42)
            c.endActive()
          }
        },
      },
    })
  } else {
    reg(slamMove(`${p}.down`, k.down, color, { dmg: isHeavy ? 11.5 : 10, base: 12.5, scaling: 13.5 }))
  }

  if (S2_VARIANT[p]) {
    reg(s2Variant(p, k.s2.name, k.s2.color, S2_VARIANT[p]))
  } else if (k.s2.kind === 'zone') {
    reg({
      id: `${p}.s2`, name: k.s2.name, energyCost: 20, cooldownMs: 2600, startupMs: 160, activeMs: 60, recoveryMs: 250,
      damage: 0, knockback: { dir: [0, 0, 0], base: 0, scaling: 0 },
      hooks: {
        onActive(c) {
          const model = KIT_SUMMONS[p]
          if (model) c.fx({ kind: 'summon', model, pos: at(c, 0.4, 1.0), color: k.s2.color, ttl: 950, size: 1.0, dir: c.forward[0] })
          const pos: Vec3 = [c.caster.pos[0], Math.max(0, c.caster.pos[1] - 0.35), 0]
          const isGojo = p === 'gojo'
          const isSukuna = p === 'sukuna'
          const isViper = p === 'viper'
          const isSojo = p === 'sojo'
          c.spawnZone(pos, {
            radius: isSukuna || isSojo ? 3.8 : 3.1,
            durationMs: isGojo ? 3800 : isSojo ? 4200 : 3400,
            slowFactor: isGojo ? 0.25 : p === 'ufo' || isSojo ? 0.35 : 0.52,
            color: k.s2.color,
            damagePerSec: isSukuna ? 9 : isSojo ? 8.5 : isViper ? 8.5 : 6.5,
          })
          c.fx({ kind: 'ring', pos, color: k.s2.color, ttl: 420, radius: 3.1 })
          if (p === 'ruri' || p === 'miramira') c.fx({ kind: 'pillar', pos, color: k.s2.color, ttl: 420, radius: 1.4 })
          if (p === 'umi' || p === 'kaoruko') {
            c.caster.damage = Math.max(0, c.caster.damage - 5)
            c.fx({ kind: 'burst', pos, color: '#4ade80', ttl: 360, count: 14, speed: 5, size: 0.16 })
          }
          if (p === 'sukuna') {
            c.fx({ kind: 'slash', pos: [pos[0], pos[1] + 0.8, 0], yaw: 0.4, plane: 'horizontal', tilt: 0.3, color: '#ef4444', ttl: 300, radius: 3.2 })
          }
          if (p === 'lumine') {
            c.caster.damage = Math.max(0, c.caster.damage - 4)
            const existingPaimon = runtime.summons.find((s) => s.owner === c.caster.id && s.label === 'Paimon')
            if (existingPaimon) {
              existingPaimon.ttlMs = Math.max(existingPaimon.ttlMs, 16000)
              existingPaimon.durationMs = Math.max(existingPaimon.durationMs, 16000)
              existingPaimon.fireCdMs = 0
              c.fx({ kind: 'ring', pos: [...existingPaimon.pos], color: '#fde047', ttl: 340, radius: 1.4, plane: 'vertical' })
            } else {
              c.spawnSummon({
                kind: 'drone',
                behavior: 'shoot',
                label: 'Paimon',
                durationMs: 16000,
                fireIntervalMs: 1050,
                damage: 6.8,
                kbBase: 8.5,
                kbScaling: 9.5,
                speed: 11.5,
                radius: 0.52,
                color: '#fde047',
                offset: [-c.forward[0] * 0.9, 1.35, 0],
              })
            }
            c.fx({ kind: 'burst', pos: [pos[0], pos[1] + 1.0, 0], color: '#fde047', ttl: 420, count: 16, speed: 6.5, size: 0.16 })
            for (const vx of [-7, 7]) {
              c.spawnProjectile({ pos: [pos[0], pos[1] + 0.8, 0], vel: [vx, 7, 0], radius: 0.45, ttlMs: 1100, color: '#4ade80', gravity: -18, explodeRadius: 2.0 })
            }
          }
        },
      },
    })
  } else if (p === 'ellen') {
    // 艾蓮：鯊捲風高速旋轉龍捲連斬（多段拉扯斬擊）
    reg({
      id: `${p}.s2`, name: k.s2.name, energyCost: 0, cooldownMs: 2200, startupMs: 110, activeMs: 440, recoveryMs: 220,
      hitbox: { offset: [0, 0.2, 0.4], radius: 2.5, manual: true }, damage: 3.2,
      knockback: { dir: [0, 0.55, 0.6], base: 8, scaling: 9, radial: true },
      hooks: {
        onTick(c) {
          if (c.phase !== 'active') return
          c.setLocalVelocity(0, 0.6, 12)
          c.scratch.sh = (c.scratch.sh ?? 0) - c.dt * 1000
          if (c.scratch.sh <= 0) {
            c.scratch.sh = 110
            c.strike()
            c.fx({ kind: 'slash', pos: [...c.caster.pos], yaw: c.phaseMs * 0.02, plane: 'horizontal', tilt: 0.25, color: '#38bdf8', ttl: 200, radius: 2.5 })
          }
        },
      },
    })
  } else if (k.s2.kind === 'ring') {
    const isCreeper = p === 'creeper'
    const isBakugo = p === 'bakugo'
    reg({
      id: `${p}.s2`, name: k.s2.name, energyCost: 18, cooldownMs: 2100, startupMs: 140, activeMs: 130, recoveryMs: 240,
      hitbox: { offset: [0, 0.1, 0], radius: isCreeper ? 3.6 : 3.0 }, damage: isCreeper ? 14 : isBakugo ? 8 : 10,
      knockback: {
        dir: [0, 0.65, 1], base: isCreeper ? 16 : isBakugo ? 9 : 14, scaling: isCreeper ? 15.5 : isBakugo ? 9 : 14, radial: true,
        ...(isBakugo ? { hitstunMs: 950 } : {}),
      },
      hooks: {
        onActive(c) {
          const model = KIT_SUMMONS[p]
          if (model) c.fx({ kind: 'summon', model, pos: at(c, 0.4, 1.0), color: k.s2.color, ttl: 950, size: 1.0, dir: c.forward[0] })
          c.fx({ kind: 'ring', pos: [...c.caster.pos], color: isCreeper ? '#38bdf8' : isBakugo ? '#ffffff' : k.s2.color, ttl: 380, radius: isCreeper ? 3.6 : 3.0, plane: 'vertical' })
          c.fx({ kind: 'ring', pos: [...c.caster.pos], color: '#ffffff', ttl: 340, radius: isCreeper ? 3.2 : 2.6 })
          if (isCreeper) c.fx({ kind: 'burst', pos: [...c.caster.pos], color: '#f97316', ttl: 420, count: 30, speed: 9.5, size: 0.24 })
          if (isBakugo) c.fx({ kind: 'burst', pos: [...c.caster.pos], color: '#fef08a', ttl: 360, count: 28, speed: 9, size: 0.24 })
          c.shake(isCreeper ? 0.6 : 0.38)
        },
        onHit(_c, tgt) {
          if (p === 'seija') tgt.facing = [tgt.facing[0] === 1 ? -1 : 1, 0]
        },
      },
    })
  } else {
    reg({
      id: `${p}.s2`, name: k.s2.name, energyCost: 20, cooldownMs: 2200, startupMs: 165, activeMs: 60, recoveryMs: 240,
      damage: 14, knockback: { dir: [0, 0.58, 1], base: 15, scaling: 15.5, radial: true },
      hooks: {
        onActive(c) {
          if (p === 'gojo') {
            c.fx({ kind: 'summon', model: 'hollow', pos: at(c, 0.2, 0.9), color: '#a855f7', ttl: 1000, size: 1.15, dir: c.forward[0] })
            c.spawnProjectile({ pos: at(c, 0.2, 0.9), vel: [c.forward[0] * 17, 0, 0], radius: 0.85, ttlMs: 1450, color: '#a855f7', pierce: true })
          } else if (p === 'rapi') {
            for (const vy of [-1.2, 2.6]) {
              c.spawnProjectile({ pos: at(c, 0.2, 0.9), vel: [c.forward[0] * 21, vy, 0], radius: 0.48, ttlMs: 1300, color: k.s2.color, explodeRadius: 2.3 })
            }
          } else {
            c.spawnProjectile({ pos: at(c, 0.2, 0.9), vel: [c.forward[0] * 20, 0, 0], radius: 0.58, ttlMs: 1350, color: k.s2.color, explodeRadius: 2.3 })
          }
        },
      },
    })
  }
  registerSmashes(p, { color, names: k.smashes })

  const CATCH_BURST_CHARS = new Set(['deku', 'bakugo', 'luigi', 'jinshi'])
  const isCatchUlt = k.ult.kind === 'omnislash' || k.ult.kind === 'rush' || (k.ult.kind === 'burst' && CATCH_BURST_CHARS.has(p))

  if (isCatchUlt) {
    // 第一類大招（突進捕獲型）：先快速突進／揮擊抓住 1 名以上對手 → 觸發特寫並僅對被捕獲對象輸出全套連段與終結擊飛；沒抓到則直接空揮收招
    reg({
      id: `${p}.ult`, name: k.ult.name, energyCost: 0, requiresUlt: true, ultStyle: 'catch',
      startupMs: 160, activeMs: 1850, recoveryMs: 360,
      hitbox: { offset: [0, 0.2, 1.1], radius: 3.1, manual: true },
      damage: 8,
      knockback: { dir: [0, 0.22, 0.2], base: 2.0, scaling: 0.4, hitstunMs: 650 },
      hooks: {
        onStart(c) {
          const e = c.nearestEnemy()
          if (e) c.caster.facing = [e.pos[0] >= c.caster.pos[0] ? 1 : -1, 0]
          c.setGravityScale(0.18)
          c.setVelocity(0, 1.6, 0)
          c.scratch.caught = [] as FighterId[]
          c.scratch.stage = 'catch'
        },
        onActive(c) {
          c.setLocalVelocity(0, 1.0, 28)
          if (k.ult.kind === 'omnislash') slash(c, k.ult.color, { r: 3.0, ttl: 240 })
          else {
            c.fx({ kind: 'ring', pos: at(c, 0.2, 0.8), color: k.ult.color, ttl: 240, radius: 2.4, plane: 'vertical' })
            c.fx({ kind: 'afterimage', pos: [...c.caster.pos], yaw: yawOf(c), color: k.ult.color, ttl: 220 })
          }
        },
        onHit(c, tgt) {
          if (c.scratch.stage !== 'catch') return
          const caught = c.scratch.caught as FighterId[]
          if (!caught.includes(tgt.id)) {
            caught.push(tgt.id)
            c.fx({ kind: 'ring', pos: [tgt.pos[0], tgt.pos[1] + 0.2, 0], color: '#fde047', ttl: 340, radius: 2.0, plane: 'vertical' })
            c.fx({ kind: 'burst', pos: [tgt.pos[0], tgt.pos[1] + 0.2, 0], color: k.ult.color, ttl: 320, count: 16, speed: 7, size: 0.18 })
            c.holdTarget(tgt, [clampStageX(c.caster.pos[0] + c.forward[0] * (1.8 + (caught.length - 1) * 0.65)), Math.max(1.5, c.caster.pos[1] + 0.5), 0], 600)
          }
        },
        onTick(c) {
          if (c.phase === 'recovery') { c.setGravityScale(1); return }
          c.setInvulnerable(160)
          if (c.phase !== 'active') return

          const caughtIds = (c.scratch.caught ?? []) as FighterId[]
          if (c.scratch.stage === 'catch') {
            if (c.phaseMs < 340) {
              const e = c.nearestEnemy()
              const trackVy = e && Math.hypot(e.pos[0] - c.caster.pos[0], e.pos[1] - c.caster.pos[1]) < 10
                ? Math.max(-6, Math.min(8, (e.pos[1] - c.caster.pos[1]) * 4))
                : 0.2
              c.setLocalVelocity(0, trackVy, 28)
              trail(c, 32, k.ult.color, 220)
              c.strike({ offset: [0, 0.2, 1.1], radius: 3.1 })
              const living = c.enemies()
              caughtIds.forEach((id, idx) => {
                const t = living.find((en) => en.id === id)
                if (t) c.holdTarget(t, [clampStageX(c.caster.pos[0] + c.forward[0] * (1.8 + idx * 0.65)), Math.max(1.5, c.caster.pos[1] + 0.5), 0], 600)
              })
              return
            }

            const living = c.enemies()
            const caughtTargets = caughtIds.map((id) => living.find((e) => e.id === id)).filter((e): e is FighterState => !!e)
            if (caughtTargets.length === 0) {
              c.setVelocity(c.forward[0] * 4, 0, 0)
              c.fx({ kind: 'ring', pos: [...c.caster.pos], color: '#94a3b8', ttl: 280, radius: 1.8, plane: 'vertical' })
              c.fx({ kind: 'text', pos: [c.caster.pos[0], c.caster.pos[1] + 1.4, 0], color: '#cbd5e1', ttl: 600, text: 'MISS' })
              c.endActive()
              return
            }

            const ax = clampStageX(c.caster.pos[0] + c.forward[0] * 1.2)
            const ay = Math.max(2.2, c.caster.pos[1] + 0.6)
            c.scratch.anchor = [ax, ay, 0]
            c.scratch.stage = 'combo'
            c.scratch.comboMs = 0
            c.scratch.hitTimer = 0
            c.scratch.step = 0
            caughtTargets.forEach((t, idx) => {
              const tx = clampStageX(ax + (idx - (caughtTargets.length - 1) / 2) * 0.95)
              c.holdTarget(t, [tx, ay, 0], 520)
            })
            const model = KIT_SUMMONS[p]
            if (model) c.fx({ kind: 'summon', model, pos: [ax, ay + 0.8, 0], color: k.ult.color, ttl: 1200, size: 1.45, dir: c.forward[0] })
            c.triggerUltCutin(caughtTargets.length, caughtTargets.map((t) => t.id))
            return
          }

          if (c.scratch.stage === 'combo') {
            c.scratch.comboMs = (c.scratch.comboMs ?? 0) + c.dt * 1000
            const living = c.enemies()
            const targets = caughtIds.map((id) => living.find((e) => e.id === id)).filter((e): e is FighterState => !!e)
            if (targets.length === 0) { c.endActive(); return }

            const [ax, ay] = c.scratch.anchor as Vec3
            const slotPos = (idx: number): Vec3 => [clampStageX(ax + (idx - (targets.length - 1) / 2) * 0.95), ay, 0]

            if (c.scratch.comboMs < 780) {
              targets.forEach((t, idx) => c.holdTarget(t, slotPos(idx), 420))
              c.scratch.hitTimer = (c.scratch.hitTimer ?? 0) - c.dt * 1000
              if (c.scratch.hitTimer <= 0) {
                c.scratch.hitTimer = 150
                const step = (c.scratch.step = (c.scratch.step ?? 0) + 1)
                const primary = targets[step % targets.length]
                const side = step % 2 === 0 ? 1.55 : -1.55
                c.teleport([clampStageX(primary.pos[0] + side), primary.pos[1] + (step % 3) * 0.25, 0])
                c.caster.facing[0] = side > 0 ? -1 : 1

                targets.forEach((t, idx) => {
                  if (k.ult.kind === 'omnislash') {
                    c.fx({ kind: 'slash', pos: [t.pos[0], t.pos[1] + 0.15, 0], yaw: yawOf(c), plane: 'horizontal', tilt: (Math.random() - 0.5) * 1.6, flip: step % 2 === 0, color: k.ult.color, ttl: 240, radius: 2.8 })
                  } else if (p === 'bakugo') {
                    c.fx({ kind: 'ring', pos: [t.pos[0], t.pos[1] + 0.15, 0], color: '#fb923c', ttl: 240, radius: 2.7 })
                    c.fx({ kind: 'burst', pos: [t.pos[0], t.pos[1] + 0.15, 0], color: '#fde047', ttl: 220, count: 16, speed: 8, size: 0.18 })
                  } else {
                    c.fx({ kind: 'ring', pos: [t.pos[0], t.pos[1] + 0.15, 0], color: k.ult.color, ttl: 240, radius: 2.3, plane: 'vertical' })
                    c.fx({ kind: 'burst', pos: [t.pos[0], t.pos[1] + 0.15, 0], color: '#ffffff', ttl: 220, count: 14, speed: 7, size: 0.18 })
                  }
                  c.hitTarget(t, { damage: 6.5, kb: { dir: [0, 0.2, 0.15], base: 0.8, scaling: 0.1, hitstunMs: 420 } })
                  c.holdTarget(t, slotPos(idx), 420)
                })
                c.shake(0.38)
              }
              return
            }

            if (!c.scratch.finished) {
              c.scratch.finished = true
              for (const t of targets) {
                const fxColor = p === 'bakugo' ? '#f97316' : k.ult.color
                c.fx({ kind: 'ring', pos: [t.pos[0], t.pos[1] + 0.2, 0], color: '#ffffff', ttl: 540, radius: 4.8, plane: 'vertical' })
                c.fx({ kind: 'ring', pos: [t.pos[0], t.pos[1] + 0.2, 0], color: fxColor, ttl: 600, radius: 5.6 })
                c.fx({ kind: 'pillar', pos: [t.pos[0], t.pos[1] - 0.5, 0], color: fxColor, ttl: 620, radius: 3.0 })
                c.fx({ kind: 'burst', pos: [t.pos[0], t.pos[1] + 0.2, 0], color: fxColor, ttl: 720, count: 48, speed: 14, size: 0.25 })
                if (k.ult.kind === 'omnislash') {
                  c.fx({ kind: 'slash', pos: [t.pos[0], t.pos[1] + 0.2, 0], yaw: yawOf(c), plane: 'vertical', tilt: 0.3, color: '#ffffff', ttl: 420, radius: 4.6 })
                }
                c.hitTarget(t, { damage: 22, kb: { dir: [0, 0.68, 1], base: 28, scaling: 20, hitstunMs: 1400 } })
              }
              c.shake(1.35)
              c.endActive()
            }
          }
        },
        onEnd(c) { c.setGravityScale(1) },
      },
    })
    return
  }

  if (k.ult.kind === 'longCharge') {
    // 第三類大招（長距離突進貫穿轟飛型）：短起手後以超音速向前橫貫整個戰場，到場邊自動折返再衝，沿路碰撞的對手通通轟飛！
    reg({
      id: `${p}.ult`, name: k.ult.name, energyCost: 0, requiresUlt: true, ultStyle: 'charge',
      startupMs: 180, activeMs: 1150, recoveryMs: 320,
      hitbox: { offset: [0, 0.25, 0.85], radius: 2.35, manual: true },
      damage: 28,
      knockback: { dir: [0, 0.64, 1], base: 27, scaling: 20, hitstunMs: 1450 },
      hooks: {
        onStart(c) {
          c.setGravityScale(0)
          c.setLocalVelocity(0, 0.25, -4.5)
          c.scratch.hitIds = new Set<string>()
          c.scratch.ringT = 0
          c.scratch.turnCdMs = 0
          c.fx({ kind: 'ring', pos: [...c.caster.pos], color: k.ult.color, ttl: 320, radius: 2.6, plane: 'vertical' })
          c.fx({ kind: 'burst', pos: [...c.caster.pos], color: '#ffffff', ttl: 300, count: 18, speed: 6, size: 0.18 })
        },
        onActive(c) {
          c.setGravityScale(0)
          c.setLocalVelocity(0, 0, 38)
          c.fx({ kind: 'beam', pos: at(c, 0.2, 0.8), yaw: yawOf(c), length: 6.5, radius: 0.42, color: k.ult.color, ttl: 260 })
          c.fx({ kind: 'ring', pos: at(c, 0.2, 0.8), color: k.ult.color, ttl: 340, radius: 3.0, plane: 'vertical' })
          c.fx({ kind: 'burst', pos: [...c.caster.pos], color: k.ult.color, ttl: 360, count: 24, speed: 9, size: 0.2 })
          c.shake(0.75)
        },
        onTick(c) {
          if (c.phase === 'recovery') { c.setGravityScale(1); return }
          c.setInvulnerable(180)
          if (c.phase === 'startup') {
            c.setLocalVelocity(0, 0.15, -4.5)
            return
          }
          c.setGravityScale(0)
          c.setLocalVelocity(0, 0, 38)
          trail(c, 36, k.ult.color, 280)
          c.scratch.ringT = (c.scratch.ringT ?? 0) - c.dt * 1000
          c.scratch.turnCdMs = Math.max(0, (c.scratch.turnCdMs ?? 0) - c.dt * 1000)
          if (c.scratch.ringT <= 0) {
            c.scratch.ringT = 75
            c.fx({ kind: 'ring', pos: at(c, 0.2, 0.6), color: k.ult.color, ttl: 260, radius: 2.4, plane: 'vertical' })
            c.fx({ kind: 'beam', pos: at(c, 0.2, 0.8), yaw: yawOf(c), length: 5.2, radius: 0.26, color: '#ffffff', ttl: 180 })
            c.fx({ kind: 'burst', pos: [...c.caster.pos], color: '#ffffff', ttl: 220, count: 10, speed: 7, size: 0.16 })
          }
          const hitIds = (c.scratch.hitIds ??= new Set<string>()) as Set<string>
          const frontX = c.caster.pos[0] + c.forward[0] * 0.65
          for (const t of c.enemies()) {
            if (hitIds.has(t.id)) continue
            if (Math.abs(t.pos[0] - frontX) <= 2.4 && Math.abs(t.pos[1] - c.caster.pos[1]) <= 2.3) {
              hitIds.add(t.id)
              c.fx({ kind: 'ring', pos: [t.pos[0], t.pos[1] + 0.2, 0], color: '#ffffff', ttl: 420, radius: 3.8, plane: 'vertical' })
              c.fx({ kind: 'ring', pos: [t.pos[0], t.pos[1] + 0.2, 0], color: k.ult.color, ttl: 460, radius: 4.5 })
              c.fx({ kind: 'pillar', pos: [t.pos[0], t.pos[1] - 0.4, 0], color: k.ult.color, ttl: 460, radius: 2.2 })
              c.fx({ kind: 'burst', pos: [t.pos[0], t.pos[1] + 0.2, 0], color: k.ult.color, ttl: 540, count: 36, speed: 12, size: 0.22 })
              slash(c, k.ult.color, { r: 3.6, ttl: 300 })
              c.hitTarget(t, { damage: 28, kb: { dir: [0, 0.64, 1], base: 27, scaling: 20, hitstunMs: 1450 } })
              c.shake(0.95)
            }
          }
          const gs = useGameStore.getState()
          const st = resolveStage(gs.stageId, gs.stageForm)
          if (c.caster.pos[0] * c.forward[0] > st.half.x + 1.2) {
            if (c.phaseMs < 820 && (c.scratch.turnCdMs ?? 0) <= 0) {
              c.caster.facing = [-c.caster.facing[0] as 1 | -1, 0]
              hitIds.clear()
              c.scratch.turnCdMs = 160
              c.fx({ kind: 'ring', pos: [...c.caster.pos], color: '#ffffff', ttl: 260, radius: 2.8, plane: 'vertical' })
            } else if (c.phaseMs >= 820) {
              c.setGravityScale(1)
              c.setVelocity(c.forward[0] * 2, 0, 0)
              c.endActive()
            }
          }
        },
        onEnd(c) {
          c.setGravityScale(1)
          c.setVelocity(c.forward[0] * 3, 0, 0)
          c.fx({ kind: 'ring', pos: [...c.caster.pos], color: '#ffffff', ttl: 260, radius: 2.2, plane: 'vertical' })
          c.fx({ kind: 'burst', pos: [...c.caster.pos], color: k.ult.color, ttl: 280, count: 14, speed: 5, size: 0.16 })
        },
      },
    })
    return
  }

  // 第二類大招（全場彈幕／領域型）：發動瞬間進特寫並直接向場地傾瀉全場彈幕、光束或天降轟炸
  const isRadialUlt = k.ult.kind === 'burst' || k.ult.kind === 'ghostSpin' || k.ult.kind === 'timestop'
  reg({
    id: `${p}.ult`, name: k.ult.name, energyCost: 0, requiresUlt: true, ultStyle: 'barrage',
    startupMs: 520, activeMs: k.ult.kind === 'barrage' ? 1200 : 1150, recoveryMs: 400,
    hitbox: { offset: [0, 0.2, isRadialUlt ? 0 : 0.9], radius: isRadialUlt ? 5.2 : 2.6 },
    damage: k.ult.kind === 'barrage' ? 9.5 : 22,
    knockback: { dir: [0, 0.65, 1], base: 26, scaling: 19, radial: isRadialUlt, hitstunMs: 1350 },
    hooks: {
      onStart(c) {
        const tgt = c.nearestEnemy()
        if (tgt) c.caster.facing = [tgt.pos[0] >= c.caster.pos[0] ? 1 : -1, 0]
        c.setGravityScale(0.12)
        c.setVelocity(0, 3.2, 0)
        if (k.ult.kind === 'hollow' || k.ult.kind === 'timestop') {
          // 領域展開／時停結界：大範圍定身緩速結界＋無量空處瞬間壓制全場範圍內對手
          c.spawnZone([...c.caster.pos], {
            radius: 13,
            durationMs: 2200,
            slowFactor: 0.05,
            color: k.ult.kind === 'hollow' ? '#312e81' : '#eab308',
            damagePerSec: 12,
          })
          c.fx({ kind: 'ring', pos: [...c.caster.pos], color: k.ult.color, ttl: 560, radius: 10.5, plane: 'vertical' })
          c.fx({ kind: 'pillar', pos: [...c.caster.pos], color: k.ult.color, ttl: 560, radius: 7.8 })
          if (p === 'gojo') {
            for (const e of c.enemies()) {
              if (Math.hypot(e.pos[0] - c.caster.pos[0], e.pos[1] - c.caster.pos[1]) <= 12.5) {
                c.hitTarget(e, { damage: 14, kb: { dir: [0, 0.25, 0.15], base: 3.5, scaling: 1.5, hitstunMs: 950 } })
              }
            }
          }
        }
      },
      onTick(c) {
        if (c.phase === 'recovery') return
        c.setInvulnerable(140)
        if (c.phase !== 'active') return

        if (k.ult.kind === 'hollow' && p !== 'sukuna') {
          if (c.phaseMs >= 620 && !c.scratch.hollowFinisher) {
            c.scratch.hollowFinisher = true
            c.fx({ kind: 'ring', pos: [...c.caster.pos], color: '#a855f7', ttl: 580, radius: 7.2, plane: 'vertical' })
            c.fx({ kind: 'burst', pos: [...c.caster.pos], color: '#c084fc', ttl: 640, count: 48, speed: 12, size: 0.24 })
            for (const e of c.enemies()) {
              if (Math.hypot(e.pos[0] - c.caster.pos[0], e.pos[1] - c.caster.pos[1]) <= 12.5 && e.hitstunMs < 1100) {
                c.hitTarget(e, { damage: 22, kb: { dir: [0, 0.68, 1], base: 27, scaling: 19, hitstunMs: 1400 } })
              }
            }
          }
        } else if (k.ult.kind === 'rain') {
          c.scratch.rn = (c.scratch.rn ?? 0) - c.dt * 1000
          if (c.scratch.rn <= 0) {
            c.scratch.rn = 115
            const tgt = c.nearestEnemy()
            const anchorX = tgt ? tgt.pos[0] : c.caster.pos[0] + c.forward[0] * 4
            for (let i = 0; i < 2; i++) {
              const spread = i === 0 ? 3.0 : 12.0
              const x = clampStageX(anchorX + (Math.random() - 0.5) * spread)
              c.fx({ kind: 'ring', pos: [x, 12.8, 0], color: k.ult.color, ttl: 240, radius: 1.4 })
              c.spawnProjectile({ pos: [x, 13.2, 0], vel: [(Math.random() - 0.5) * 2.5, -22, 0], radius: 0.72, ttlMs: 1500, color: k.ult.color, gravity: -14, explodeRadius: 2.8 })
            }
          }
        } else if (k.ult.kind === 'barrage') {
          // 全彈發射：自動追蹤目標仰角之雙連發導彈＋終結雷射光束
          c.scratch.ba = (c.scratch.ba ?? 0) - c.dt * 1000
          if (c.scratch.ba <= 0) {
            c.scratch.ba = 110
            const tgt = c.nearestEnemy()
            const dx = tgt ? tgt.pos[0] - c.caster.pos[0] : c.forward[0] * 10
            const dy = tgt ? tgt.pos[1] - c.caster.pos[1] : 0
            const len = Math.hypot(dx, dy) || 1
            for (let i = 0; i < 2; i++) {
              const spd = 21 + Math.random() * 4
              const vySpread = (Math.random() - 0.5) * 6.5
              c.spawnProjectile({ pos: at(c, 0.3, 1.0), vel: [(dx / len) * spd, (dy / len) * spd + vySpread, 0], radius: 0.54, ttlMs: 1400, color: k.ult.color, explodeRadius: 2.6 })
            }
            c.fx({ kind: 'ring', pos: at(c, 0.3, 1.0), color: '#fde047', ttl: 180, radius: 1.2, plane: 'vertical' })
          }
          if (c.phaseMs >= 800 && !c.scratch.barrageBeam) {
            c.scratch.barrageBeam = true
            const tgt = c.nearestEnemy()
            const dx = tgt ? tgt.pos[0] - c.caster.pos[0] : c.forward[0] * 10
            const dy = tgt ? tgt.pos[1] - c.caster.pos[1] : 0
            const len = Math.hypot(dx, dy) || 1
            c.fx({ kind: 'beam', pos: at(c, 0.3, 1.0), yaw: yawOf(c), tilt: Math.atan2(dy, Math.abs(dx)), length: 20, radius: 0.95, color: k.ult.color, ttl: 420 })
            c.spawnProjectile({ pos: at(c, 0.3, 1.1), vel: [(dx / len) * 29, (dy / len) * 29, 0], radius: 1.1, ttlMs: 950, color: '#ffffff', pierce: true, dmgMult: 2.2, kbMult: 1.35 })
            c.shake(0.95)
          }
        } else if (p === 'sukuna') {
          // 伏魔御廚子：領域內高頻率四方「解・捌」紅色斬擊必中連發＋終結大解！
          c.scratch.sk = (c.scratch.sk ?? 0) - c.dt * 1000
          if (c.scratch.sk <= 0) {
            c.scratch.sk = 145
            const rx = (Math.random() - 0.5) * 6.5
            const ry = (Math.random() - 0.2) * 3.0
            c.fx({ kind: 'slash', pos: [c.caster.pos[0] + rx, c.caster.pos[1] + ry, 0], yaw: Math.random() * Math.PI * 2, plane: Math.random() < 0.5 ? 'horizontal' : 'vertical', tilt: (Math.random() - 0.5) * 1.6, color: '#ef4444', ttl: 200, radius: 2.8 })
            c.resetHits()
            c.strike({ offset: [0, 0.2, 0], radius: 6.8 })
            c.shake(0.28)
          }
          if (c.phaseMs >= 860 && !c.scratch.sukunaFin) {
            c.scratch.sukunaFin = true
            c.fx({ kind: 'ring', pos: [...c.caster.pos], color: '#ef4444', ttl: 540, radius: 6.8 })
            for (const e of c.enemies()) {
              if (Math.hypot(e.pos[0] - c.caster.pos[0], e.pos[1] - c.caster.pos[1]) <= 7.2) {
                c.hitTarget(e, { damage: 18, kb: { dir: [0, 0.68, 1], base: 27, scaling: 19, hitstunMs: 1400 } })
              }
            }
          }
        } else if (k.ult.kind === 'dragonBreath') {
          // 九霄雷炎吐息：朝最近對手掃射火球＋實彈落雷轟擊
          c.scratch.dr = (c.scratch.dr ?? 0) - c.dt * 1000
          if (c.scratch.dr <= 0) {
            c.scratch.dr = 135
            const tgt = c.nearestEnemy()
            const dx = tgt ? tgt.pos[0] - c.caster.pos[0] : c.forward[0] * 10
            const dy = tgt ? tgt.pos[1] - (c.caster.pos[1] + 0.5) : -4
            const len = Math.hypot(dx, dy) || 1
            c.spawnProjectile({ pos: at(c, 0.5, 0.9), vel: [(dx / len) * 20, (dy / len) * 20, 0], radius: 0.68, ttlMs: 1300, color: '#f97316', gravity: -6, explodeRadius: 2.9 })
            const lx = clampStageX(tgt ? tgt.pos[0] + (Math.random() - 0.5) * 3.0 : c.caster.pos[0] + c.forward[0] * (2 + Math.random() * 8))
            c.fx({ kind: 'pillar', pos: [lx, 0, 0], color: '#34d399', ttl: 280, radius: 1.25 })
            c.fx({ kind: 'ring', pos: [lx, 0.2, 0], color: '#fde047', ttl: 240, radius: 1.8 })
            c.spawnProjectile({ pos: [lx, 10.5, 0], vel: [0, -26, 0], radius: 0.72, ttlMs: 850, color: '#34d399', explodeRadius: 2.6, dmgMult: 0.8 })
          }
        } else if (k.ult.kind === 'timestop') {
          // 時停結界：週期性金環閃耀＋多段 resetHits 定身必中判定
          c.scratch.ts = (c.scratch.ts ?? 0) - c.dt * 1000
          if (c.scratch.ts <= 0) {
            c.scratch.ts = 220
            c.fx({ kind: 'ring', pos: [...c.caster.pos], color: '#fde047', ttl: 280, radius: 5.5 })
            c.resetHits()
            c.strike({ offset: [0, 0.2, 0], radius: 6.0 })
          }
        } else if (k.ult.kind === 'ghostSpin') {
          // 安神秘法：胡桃把小幽靈一把抓出來放大狂甩，全場火環橫掃＋二段擊打
          c.scratch.gs = (c.scratch.gs ?? 0) - c.dt * 1000
          if (c.scratch.gs <= 0) {
            c.scratch.gs = 165
            const col = (c.scratch.gsFlip = !c.scratch.gsFlip) ? '#ef4444' : '#f97316'
            c.fx({ kind: 'slash', pos: [c.caster.pos[0], c.caster.pos[1] + 0.25, 0], yaw: Math.random() * Math.PI * 2, plane: 'horizontal', tilt: (Math.random() - 0.5) * 0.5, color: col, ttl: 240, radius: 4.3 })
            c.fx({ kind: 'burst', pos: [c.caster.pos[0], c.caster.pos[1] + 0.2, 0], color: '#fef3c7', ttl: 220, count: 10, speed: 7.5, size: 0.16 })
          }
          if (c.phaseMs >= 460 && !c.scratch._secondSwing) {
            c.scratch._secondSwing = true
            c.resetHits()
            c.strike({ offset: [0, 0.2, 0], radius: 4.8 })
            c.shake(0.65)
          }
        } else if (k.ult.kind === 'train') {
          // 星穹列車星軌火花＋持續震動
          if (c.phaseMs < 950) {
            c.scratch.trT = (c.scratch.trT ?? 0) - c.dt * 1000
            if (c.scratch.trT <= 0) {
              c.scratch.trT = 95
              const dist = -3 + (c.phaseMs / 1350) * 34
              c.fx({ kind: 'burst', pos: at(c, 0.25, dist), color: '#fde047', ttl: 260, count: 10, speed: 6, size: 0.18 })
              c.fx({ kind: 'ring', pos: at(c, 0.5, dist + 2), color: '#38bdf8', ttl: 220, radius: 1.6, plane: 'vertical' })
              c.shake(0.28)
            }
          }
        } else if (k.ult.kind === 'burst') {
          // 場地彈幕爆發型大招（米諾／黑炸彈／苦力怕／藍寶石等）：蓄能震波同時向全場放射彈幕，最後引爆 5.6m 終極大爆炸！
          if (c.phaseMs < 650) {
            c.scratch.bu = (c.scratch.bu ?? 0) - c.dt * 1000
            if (c.scratch.bu <= 0) {
              c.scratch.bu = 130
              c.fx({ kind: 'ring', pos: [...c.caster.pos], color: k.ult.color, ttl: 240, radius: 2.8, plane: 'vertical' })
              c.fx({ kind: 'burst', pos: [...c.caster.pos], color: '#ffffff', ttl: 220, count: 14, speed: 6, size: 0.18 })
              for (const dir of [-1, 0, 1]) {
                const vx = dir === 0 ? c.forward[0] * 18 : dir * (16 + Math.random() * 5)
                const vy = dir === 0 ? 7 + Math.random() * 4 : (Math.random() - 0.25) * 9
                c.spawnProjectile({ pos: [c.caster.pos[0], c.caster.pos[1] + 0.5, 0], vel: [vx, vy, 0], radius: 0.52, ttlMs: 1200, color: k.ult.color, explodeRadius: 2.1, dmgMult: 0.35, kbMult: 0.55 })
              }
              c.strike({ offset: [0, 0.2, 0], radius: 3.4 })
              c.shake(0.35)
            }
          } else if (!c.scratch.burstFinisher) {
            c.scratch.burstFinisher = true
            if (p === 'mino') {
              for (const yOff of [-0.6, 0.2, 1.0, 1.8]) {
                c.spawnProjectile({ pos: [c.caster.pos[0], c.caster.pos[1] + yOff, 0], vel: [c.forward[0] * 26, 0, 0], radius: 0.55, ttlMs: 1200, color: '#22d3ee', pierce: true })
              }
            } else if (p === 'blackbomber') {
              for (const [vx, vy] of [[18, 0], [-18, 0], [0, 16], [0, -16]]) {
                c.spawnProjectile({ pos: [...c.caster.pos], vel: [vx, vy, 0], radius: 0.65, ttlMs: 1100, color: '#ec4899', explodeRadius: 3.0 })
              }
            } else if (p === 'umi') {
              c.caster.damage = Math.max(0, c.caster.damage - 10)
            }
            c.fx({ kind: 'ring', pos: [...c.caster.pos], color: k.ult.color, ttl: 580, radius: 6.2 })
            c.fx({ kind: 'ring', pos: [...c.caster.pos], color: '#ffffff', ttl: 480, radius: 4.8, plane: 'vertical' })
            c.fx({ kind: 'pillar', pos: [...c.caster.pos], color: k.ult.color, ttl: 600, radius: 3.4 })
            c.fx({ kind: 'burst', pos: [...c.caster.pos], color: k.ult.color, ttl: 740, count: 75, speed: 14, size: 0.26 })
            c.resetHits()
            c.strike({ offset: [0, 0.2, 0], radius: 6.0 })
            c.shake(1.3)
          }
        }
      },
      onActive(c) {
        if (p === 'ichi') {
          c.fx({ kind: 'summon', model: 'thunderFox', pos: at(c, 0.8, 1.2), color: '#facc15', ttl: 1200, size: 1.25, dir: c.forward[0] })
          c.fx({ kind: 'summon', model: 'iceShark', pos: at(c, -0.4, 2.2), color: '#38bdf8', ttl: 1200, size: 1.25, dir: c.forward[0] })
          c.fx({ kind: 'summon', model: 'baku', pos: at(c, 0.2, 0.6), color: '#a855f7', ttl: 1200, size: 1.25, dir: -c.forward[0] })
          c.fx({ kind: 'summon', model: 'cageSpider', pos: at(c, -0.6, 0.4), color: '#64748b', ttl: 1200, size: 1.2, dir: c.forward[0] })
          c.fx({ kind: 'summon', model: 'urolo', pos: at(c, 0.2, 3.4), color: '#ef4444', ttl: 1200, size: 1.6, dir: c.forward[0] })
        } else if (k.ult.kind === 'hollow' && p !== 'sukuna') {
          // 虛式「茈」：自動鎖定最近對手方位直線貫穿巨大虛式紫球（確保不因高度差揮空）
          const tgt = c.nearestEnemy()
          if (tgt) c.caster.facing = [tgt.pos[0] >= c.caster.pos[0] ? 1 : -1, 0]
          const start = at(c, 0.3, 1.0)
          const dx = tgt ? tgt.pos[0] - start[0] : c.forward[0] * 10
          const dy = tgt ? (tgt.pos[1] + 0.3) - start[1] : 0
          const len = Math.hypot(dx, dy) || 1
          c.spawnProjectile({
            pos: start,
            vel: [(dx / len) * 24, (dy / len) * 24, 0],
            radius: 2.6,
            ttlMs: 1700,
            color: '#a855f7',
            pierce: true,
            maxRange: 34,
            dmgMult: 1.25,
          })
          c.fx({ kind: 'summon', model: 'hollow', pos: start, color: '#a855f7', ttl: 1450, size: 2.1, dir: c.forward[0] })
        } else if (k.ult.kind === 'train') {
          // 星穹列車全速撞擊：貼合對手高度貫穿撞擊（確保不偏高射空）
          const tgt = c.nearestEnemy()
          if (tgt) c.caster.facing = [tgt.pos[0] >= c.caster.pos[0] ? 1 : -1, 0]
          const hitY = tgt ? tgt.pos[1] + 0.35 : c.caster.pos[1] + 0.35
          c.spawnProjectile({ pos: [c.caster.pos[0] + c.forward[0] * 1.4, hitY, 0], vel: [c.forward[0] * 26, 0, 0], radius: 2.5, ttlMs: 1400, color: '#facc15', pierce: true, maxRange: 36, dmgMult: 1.25 })
          c.fx({ kind: 'summon', model: 'train', pos: [c.caster.pos[0] + c.forward[0] * 0.6, hitY - 0.5, 0], color: '#facc15', ttl: 1400, size: 1.35, dir: c.forward[0] })
        } else if (k.ult.kind === 'ghostSpin') {
          // 安神秘法：大範圍橫掃＋向四面八方飛出會爆炸的 Boo Tao 鬼火
          for (const vx of [-11, -5, 5, 11]) {
            c.spawnProjectile({ pos: [c.caster.pos[0], c.caster.pos[1] + 0.5, 0], vel: [vx, 6, 0], radius: 0.65, ttlMs: 1400, color: '#f97316', gravity: -16, explodeRadius: 2.5 })
          }
          c.fx({ kind: 'summon', model: 'ghost', pos: at(c, 1.0, 0.8), color: '#ef4444', ttl: 1200, size: 1.75, dir: c.forward[0] })
        } else if (k.ult.kind === 'timestop') {
          // 時停光刃：環繞自身放射 8 把貫穿光刃
          for (let i = 0; i < 8; i++) {
            const a = (i / 8) * Math.PI * 2
            c.spawnProjectile({ pos: [...c.caster.pos], vel: [Math.cos(a) * 19, Math.sin(a) * 19, 0], radius: 0.62, ttlMs: 1200, color: '#fde047', pierce: true })
          }
        } else {
          const model = KIT_SUMMONS[p]
          if (model) c.fx({ kind: 'summon', model, pos: at(c, 0.8, 1.4), color: k.ult.color, ttl: 1200, size: 1.45, dir: c.forward[0] })
        }
        c.fx({ kind: 'ring', pos: [...c.caster.pos], color: k.ult.color, ttl: 480, radius: 4.6, plane: 'vertical' })
        c.fx({ kind: 'pillar', pos: [...c.caster.pos], color: k.ult.color, ttl: 520, radius: 2.4 })
        c.fx({ kind: 'burst', pos: [...c.caster.pos], color: k.ult.color, ttl: 680, count: 60, speed: 12, size: 0.24 })
        c.shake(1.2)
      },
      onEnd(c) { c.setGravityScale(1) },
    },
  })
}

const KITS: KitSpec[] = [
  {
    p: 'chihiro', color: '#ef4444', a1: '淵天抜刀斬', a2: '千礦居合斬',
    tilts: ['黑金魚橫閃', '鯉刃上挑', '水墨下切'],
    s1: { name: '妖刀「涅」黑金魚斬波', projColor: '#ef4444', pierce: true, speed: 22 },
    side: '居合白禊流・妖刀「錦」一閃', up: '涅・昇龍斬空', down: '淵天・水墨震斬',
    s2: { name: '赤金魚吸收反擊環', kind: 'ring', color: '#ef4444' },
    smashes: ['深淵黑閃重劈', '千礦破曉上斬', '金魚旋渦斬'],
    ult: { name: '妖刀「淵天」涅・赤・錦 三連奧義！', kind: 'omnislash', color: '#ef4444' },
  },
  {
    p: 'ichi', color: '#38bdf8', a1: '魔男獵刀斬', a2: '野性雙連劈',
    tilts: ['獵刀橫揮', '雷狐電弧挑擊', '冰晶下掃'],
    s1: { name: '超越特化「雷狐」電光雷鳴（可操控）', projColor: '#facc15', pierce: true, speed: 18, steerable: 4.8 },
    side: '冰鯊之魔法「冰牙突襲」', up: '檻蜘蛛之魔法「絲檻飛躍」', down: '菌茸之魔法「巨菇壓頂」',
    s2: { name: '夢貘之魔法「夢境吞噬領域」', kind: 'zone', color: '#a855f7' },
    smashes: ['魔男真紅斬', '凍結鯊牙衝', '大狩獵震地'],
    ult: { name: '烏洛洛特化「雷狐×冰鯊×夢貘×檻蜘蛛×菌茸」全收服魔法！', kind: 'burst', color: '#60a5fa' },
  },
  {
    p: 'ruri', color: '#34d399', a1: '龍角衝撞', a2: '小龍炎爪擊',
    tilts: ['龍尾橫掃', '閃電角上頂', '噴火下壓'],
    s1: { name: '龍之火炎吐息（可操控）', projColor: '#f97316', explode: 2.0, speed: 15, steerable: 4.2 },
    side: '龍鱗暴衝', up: '龍翼雷電升空', down: '青龍落雷震地',
    s2: { name: '龍角放電＋毒霧領域', kind: 'zone', color: '#a3e635' },
    smashes: ['真龍烈焰噴射', '雷角穿雲頂', '龍吼震波'],
    ult: { name: '覺醒龍神・九霄雷炎吐息！', kind: 'dragonBreath', color: '#f97316' },
  },
  {
    p: 'nona', color: '#e879f9', a1: '魔針刺擊', a2: '銀線雙連切',
    tilts: ['魔針連刺', '絲線挑飛', '縫合下掃'],
    s1: { name: 'Altoare 魔針飛射', projColor: '#e879f9', pierce: true, speed: 22 },
    side: '魔絲牽引高速滑行', up: '魔杖絲線升空', down: '針線十字封印壓',
    s2: { name: '縫紉魔法・絲線束縛陣', kind: 'zone', color: '#e879f9' },
    smashes: ['巨型魔針穿刺', '天羅銀線陣', '縫合空間震'],
    ult: { name: '魔法「Altoare」萬針裁縫大破滅！', kind: 'rain', color: '#f0abfc' },
  },
  {
    p: 'gojo', color: '#818cf8', a1: '咒力正拳', a2: '黑閃連打',
    tilts: ['無下限推擊', '咒力升龍拳', '術式下壓'],
    s1: { name: '術式反轉「赫」（可操控）', projColor: '#ef4444', explode: 2.3, speed: 17, steerable: 4.5 },
    side: '無下限瞬間移動突襲', up: '術式順轉「蒼」浮升', down: '無下限重力壓頂',
    s2: { name: '虛式「茈」貫穿彈', kind: 'proj', color: '#a855f7' },
    smashes: ['極限黑閃重拳', '赫・蒼雙重爆', '領域壓迫衝擊'],
    ult: { name: '領域展開「無量空處」→ 虛式「茈」！', kind: 'hollow', color: '#a855f7' },
  },
  {
    p: 'deku', color: '#22c55e', a1: 'Shoot Style 踢', a2: '全覆蓋二連擊',
    tilts: ['特拉華指彈', '上升飛踢', '黑鞭下掃'],
    s1: { name: 'Air Force 空氣彈', projColor: '#4ade80', speed: 22 },
    side: '全覆蓋・黑鞭突進', up: '浮遊＋發勁升空', down: '曼徹斯特重踏！',
    s2: { name: '底特律粉碎震波', kind: 'ring', color: '#22c55e' },
    smashes: ['100% 底特律粉碎', '聖路易斯上踢', '斯麥修震地'],
    ult: { name: 'ONE FOR ALL 100%「聯合王國粉碎」！', kind: 'burst', color: '#4ade80' },
  },
  {
    p: 'yodaka', color: '#64748b', a1: '無血統體術連擊', a2: '夜鷹瞬身肘擊',
    tilts: ['手裡劍近斬', '忍刀上挑', '影縫下掃'],
    s1: { name: '高速手裡劍', projColor: '#cbd5e1', speed: 24 },
    side: '夜鷹疾影・瞬身突襲', up: '忍法・屋簷躍空', down: '空中苦無急襲',
    s2: { name: '「無理無理！」煙霧脫逃反擊', kind: 'ring', color: '#94a3b8' },
    smashes: ['一擊必殺拳', '夜鷹穿雲踢', '忍道重壓'],
    ult: { name: '操作員「オペさん」連線・神速無音全滅！', kind: 'rush', color: '#38bdf8' },
  },
  {
    p: 'saki', color: '#f43f5e', a1: '偶像應援揮棒', a2: '咲季全力高踢',
    tilts: ['星光橫掃', '元氣上跳擊', '節奏下踏'],
    s1: { name: 'Starlight 應援星彈', projColor: '#f43f5e', speed: 19 },
    side: '初星學園全力衝刺', up: '舞台高音飛躍', down: 'Encore 安可重踏',
    s2: { name: '閃耀舞台應援區', kind: 'zone', color: '#fb7185' },
    smashes: ['王牌偶像重拍', '星光閃耀上鉤', '高潮舞台震'],
    ult: { name: '初星學園 LIVE「Fighting My Way」！', kind: 'rain', color: '#f43f5e' },
  },
  {
    p: 'spe', color: '#c084fc', a1: '特雷森疾踢', a2: '總大將雙連踏',
    tilts: ['草地衝刺撞', '凱旋躍頂', '蹄鐵下掃'],
    s1: { name: '特製紅蘿蔔飛彈', projColor: '#fb923c', explode: 1.9, speed: 18 },
    side: '終盤「末腳」超加速！', up: '天馬跨欄大跳躍', down: '重蹄踩踏衝擊',
    s2: { name: '日本總大將氣勢震波', kind: 'ring', color: '#c084fc' },
    smashes: ['有馬紀念衝刺撞', 'ダービー沖天踢', '草皮大震踏'],
    ult: { name: '固有技能「シューティングスター（流星）」衝線！', kind: 'longCharge', color: '#f472b6' },
  },
  {
    p: 'kaoruko', color: '#f9a8d4', a1: '甜點叉輕擊', a2: '桔梗優雅旋轉',
    tilts: ['花瓣橫拂', '提袋上揮', '裙擺下掃'],
    s1: { name: '愛心草莓蛋糕彈', projColor: '#f472b6', explode: 2.0, speed: 16 },
    side: '花朵凛然綻放衝刺', up: '花瓣舞空跳躍', down: '甜蜜禮盒壓頂',
    s2: { name: '暖心治癒花香結界', kind: 'zone', color: '#f9a8d4' },
    smashes: ['草莓蛋糕全壘打', '凛然綻放升龍', '甜點派對震'],
    ult: { name: '「薰香花朵凛然綻放」千朵櫻雨！', kind: 'rain', color: '#f9a8d4' },
  },
  {
    p: 'stelle', color: '#94a3b8', a1: '銀河球棒橫揮', a2: '全壘打・規則就是用來打破的！',
    tilts: ['球棒連打', '炎槍上挑', '存護下掃'],
    s1: { name: '熾燃不滅的琥珀・炎槍穿刺', projColor: '#f97316', pierce: true, speed: 22 },
    side: '開拓者極速衝棒', up: '喧囂的舞燈巡遊・禮帽躍升', down: '流星全壘打重砸',
    s2: { name: '炎之存護・不滅護盾爆發', kind: 'ring', color: '#f97316' },
    smashes: ['星核全壘打！', '炎槍熾熱上挑', '裂界重力砸'],
    ult: { name: '星穹列車「Star Rail 全速撞擊」！', kind: 'train', color: '#facc15' },
  },
  {
    p: 'lumine', color: '#fde047', a1: '異邦劍連斬', a2: '星辰重擊',
    tilts: ['風刃橫斬', '岩劍上挑', '雷閃下切'],
    s1: { name: '風渦劍氣彈', projColor: '#34d399', speed: 20 },
    side: '雷極瞬閃突進', up: '風場上升氣流！', down: '荒星墜落重砸',
    s2: { name: '呼喚派蒙！「最好的夥伴」星輝援護', kind: 'zone', color: '#4ade80' },
    smashes: ['七元素共鳴斬', '荒星沖天破', '千岩震地'],
    ult: { name: '元素爆發「星命定數・萬星墜落」！', kind: 'rain', color: '#fde047' },
  },
  {
    p: 'miyabi', color: '#22d3ee', a1: '普通攻擊：風花', a2: '普通攻擊：霜月',
    tilts: ['風花・橫斬', '風花・對空居合', '風花・烈霜下切'],
    s1: { name: '強化特殊技：飛雪', projColor: '#22d3ee', pierce: true, speed: 25 },
    side: '水鳥・花信風', up: '連攜技：春臨', down: '招架支援：花筏',
    s2: { name: '霜月架勢・三段拔刀', kind: 'ring', color: '#22d3ee' },
    smashes: ['霜月・三段蓄力斬', '寒炎・沖天拔刀', '霜灼・破'],
    ult: { name: '終結技「名殘雪」！', kind: 'omnislash', color: '#38bdf8' },
  },
  {
    p: 'rover', color: '#facc15', a1: '衍射迅刀斬', a2: '共鳴解放連擊',
    tilts: ['長刃橫掃', '聲骸上挑', '闇滅下劈'],
    s1: { name: '和光塵影・衍射光刃', projColor: '#facc15', pierce: true, speed: 23 },
    side: '鉤索極速突襲', up: '聲骸振翅升空', down: '時滯領域重砸',
    s2: { name: '和光塵影・聲骸共鳴環', kind: 'ring', color: '#facc15' },
    smashes: ['闇滅重劍破', '光翼升天斬', '歲主共振震'],
    ult: { name: '共鳴解放「回聲共鳴・彌光之際」！', kind: 'timestop', color: '#fde047' },
  },
  {
    p: 'rapi', color: '#ef4444', a1: '戰術步槍點射', a2: '強化榴彈槍托擊',
    tilts: ['穿甲三連發', '對空掃射', '戰術滑鏟射'],
    s1: { name: '妮姬戰術手榴彈', projColor: '#ef4444', explode: 2.2, speed: 17 },
    side: '反擊部隊戰術突進', up: '噴射背包戰術升空', down: '空投高爆集束雷',
    s2: { name: '高爆爆裂導彈', kind: 'proj', color: '#f97316' },
    smashes: ['Red Hood 核心穿射', '對空爆裂榴彈', '地雷陣引爆'],
    ult: { name: '爆裂階段 III「Red Hood 全彈發射」！', kind: 'barrage', color: '#ef4444' },
  },
  {
    p: 'akira', color: '#f472b6', a1: '初戀台本輕拍', a2: '慌張書包揮擊',
    tilts: ['害羞小手推', '緊張舉手頂', '跌倒絆腳掃'],
    s1: { name: '「台本第 1 頁」筆記飛射', projColor: '#f472b6', explode: 1.9, speed: 17 },
    side: '「計畫通！」全力衝刺', up: '緊張跳躍失誤升空', down: '笨拙滑倒震地',
    s2: { name: '「初戀破綻中」心動粉紅結界', kind: 'zone', color: '#f472b6' },
    smashes: ['超直球告白撞', '破綻百出上鉤', '書包全壘打震'],
    ult: { name: '「完璧的初戀台本！」粉紅筆記雨！', kind: 'rain', color: '#f472b6' },
  },
  {
    p: 'kotone', color: '#facc15', a1: '麥克風元氣揮擊', a2: '世界一可愛轉身踢',
    tilts: ['金幣閃耀掃', '雙馬尾甩擊', '打工托盤下壓'],
    s1: { name: 'Yellow Big Bang! 星光彈', projColor: '#facc15', explode: 2.0, speed: 19 },
    side: '打工衝刺・全速趕場！', up: '偶像飛躍高音跳', down: '閃耀金幣墜地衝',
    s2: { name: '黃色大爆炸應援區', kind: 'zone', color: '#facc15' },
    smashes: ['世界第一可愛重擊！', '黃金麥克風上鉤', '大豐收震地拍'],
    ult: { name: '《自己肯定感爆上げ↑↑しゅきしゅきソング》（自我肯定感爆棚↑↑超愛超愛之歌）', kind: 'rain', color: '#f472b6' },
  },
  {
    p: 'hutao', color: '#ef4444', a1: '往生堂秘傳槍法', a2: '蝶引來生火炎掃',
    tilts: ['護摩橫掃', '火蝶上挑', '幽靈下刺'],
    s1: { name: '胡桃鬼火彈（Boo Tao）', projColor: '#f97316', explode: 2.1, speed: 18 },
    side: '血梅香・火蝶高速突刺', up: '蝶舞幽冥升空', down: '護摩之杖重砸',
    s2: { name: '蝶引來生・彼岸蝶舞', kind: 'ring', color: '#ef4444' },
    smashes: ['護摩之杖破軍槍', '炎蝶沖天挑', '往生堂鎮魂震'],
    ult: { name: '元素爆發「安神秘法・蝶火燎原」！', kind: 'ghostSpin', color: '#ef4444' },
  },
  {
    p: 'seija', color: '#e11d48', a1: '逆轉扇擊', a2: '天邪鬼雙連踢',
    tilts: ['逆針橫掃', '天邪鬼上挑', '反轉下掃'],
    s1: { name: '逆符「鏡之國的彈幕」（可操控）', projColor: '#e11d48', pierce: true, speed: 19, steerable: 4.8 },
    side: '欺符「逆針擊」反向背刺', up: '逆弓「天壤夢弓」升空', down: '逆符「天下轉覆」反轉結界',
    s2: { name: '逆符「邪惡的結晶」反轉力場', kind: 'zone', color: '#e11d48' },
    smashes: ['天地逆轉重擊', '萬象反轉上鉤', '天下轉覆震地'],
    ult: { name: '逆符「Reverse Hierarchy・天地逆轉」！', kind: 'barrage', color: '#e11d48' },
  },
  {
    p: 'youmu', color: '#34d399', a1: '樓觀劍斬', a2: '白樓劍二刀流',
    tilts: ['樓觀橫閃', '白樓上挑', '半靈下切'],
    s1: { name: '幽鬼劍「妖童餓鬼之斷」', projColor: '#34d399', pierce: true, speed: 24 },
    side: '冥想斬「魂魄瞬閃」', up: '人界劍「悟入幻想」昇龍', down: '獄界劍「二百由旬之一閃」',
    s2: { name: '半靈守護斬環', kind: 'ring', color: '#34d399' },
    smashes: ['樓觀劍・斷鋼斬', '白樓劍沖天破', '半人半靈震地'],
    ult: { name: '人鬼「未來永劫斬」！', kind: 'omnislash', color: '#34d399' },
  },
  {
    p: 'luigi', color: '#22c55e', a1: '綠帽直拳', a2: '高跳上踢',
    tilts: ['側踢', '上鉤拳', '下蹲滑踢'],
    s1: { name: '綠色無重力火球', projColor: '#22c55e', speed: 18 },
    side: '綠箭頭槌蓄力衝！', up: '超級跳躍升空拳', down: '路易吉龍捲風',
    s2: { name: '鬼屋吸塵器「Poltergust」爆發', kind: 'ring', color: '#22c55e' },
    smashes: ['必殺綠火掌', '昇龍頭槌', '地板重踏'],
    ult: { name: '鬼屋吸塵器「大掃除暴走」！', kind: 'burst', color: '#22c55e' },
  },
  {
    p: 'blinky', color: '#ef4444', a1: '幽靈抓擊', a2: '赤影連咬',
    tilts: ['迷宮橫掃', '驚嚇上撲', '暗影下切'],
    s1: { name: '追擊紅鬼火彈', projColor: '#ef4444', explode: 2.0, speed: 17, steerable: 4.0 },
    side: '穿牆鬼步突襲', up: '幽靈飄浮傳送', down: '驚嚇反轉衝擊',
    s2: { name: '迷宮鬼影封鎖陣', kind: 'zone', color: '#ef4444' },
    smashes: ['紅幽靈狂暴咬', '天降驚嚇', '迷宮震動'],
    ult: { name: '四色幽靈「全面圍剿」大暴衝！', kind: 'rush', color: '#ef4444' },
  },
  {
    p: 'diddy', color: '#dc2626', a1: '猴爪連打', a2: '長尾鞭擊',
    tilts: ['尾鞭橫掃', '倒立上踢', '滑稽下掃'],
    s1: { name: '花生手槍（Peanut Popgun）', projColor: '#fbbf24', explode: 1.8, speed: 20 },
    side: '猴子翻滾飛撲', up: '噴射木桶背包', down: '香蕉皮爆彈陷阱',
    s2: { name: '叢林花生連發砲', kind: 'proj', color: '#f59e0b' },
    smashes: ['重拳連拍', '木桶上頂', '叢林震地'],
    ult: { name: '「Rocketbarrel Barrage」噴射木桶轟炸！', kind: 'barrage', color: '#dc2626' },
  },
  {
    p: 'creeper', color: '#4ade80', a1: '綠怪撞擊', a2: '嘶嘶前撲',
    tilts: ['方塊頭槌', '驚跳上頂', '四足下掃'],
    s1: { name: '火藥 TNT 拋射', projColor: '#ef4444', explode: 2.4, speed: 15 },
    side: '嘶嘶衝刺爆破', up: '爆炸氣浪反衝升空', down: '高壓引信定時雷',
    s2: { name: '苦力怕高壓自爆環！', kind: 'ring', color: '#4ade80' },
    smashes: ['高壓雷電炸', '沖天爆破', '地裂炸彈'],
    ult: { name: '閃電高壓苦力怕「大毀滅」！', kind: 'burst', color: '#38bdf8' },
  },
  {
    p: 'chuck', color: '#facc15', a1: '尖嘴連啄', a2: '音速回旋撞',
    tilts: ['黃風橫掃', '銳角上挑', '俯衝下切'],
    s1: { name: '三角羽毛飛鏢', projColor: '#facc15', pierce: true, speed: 26 },
    side: '音速點擊加速衝！', up: '極速斜上衝刺', down: '垂直俯衝砸擊',
    s2: { name: '黃鳥狂風衝擊波', kind: 'ring', color: '#facc15' },
    smashes: ['音速重撞', '破空升龍', '流星墜地'],
    ult: { name: '「Turbo Boost」全場音速大連撞！', kind: 'longCharge', color: '#facc15' },
  },
  {
    p: 'suzuka', color: '#22c55e', a1: '翡翠疾踢', a2: '領跑雙連踏',
    tilts: ['草地疾風掃', '輕盈上躍踢', '蹄鐵下踏'],
    s1: { name: '綠色疾風氣浪', projColor: '#22c55e', pierce: true, speed: 23 },
    side: '異次元「大逃げ」加速！', up: '翡翠飛躍跨欄', down: '疾風踩踏衝擊',
    s2: { name: '先頭領跑氣流環', kind: 'ring', color: '#22c55e' },
    smashes: ['天皇賞全速撞', '天馬沖天踢', '草地大震'],
    ult: { name: '固有技能「先頭的景色は譲らない」大逃げ！', kind: 'longCharge', color: '#22c55e' },
  },
  {
    p: 'firefly', color: '#f97316', a1: '薩姆炎拳', a2: '完全燃燒雙刃',
    tilts: ['焦土橫斬', '火翼上挑', '熔岩下砸'],
    s1: { name: '火螢Ⅳ型—死星過載', projColor: '#f97316', pierce: true, speed: 22 },
    side: 'Ⅳ型裝甲・噴射突進', up: '火螢飛翼升空', down: '指令—天火轟擊',
    s2: { name: '燃燒裝甲爆裂環', kind: 'ring', color: '#f97316' },
    smashes: ['薩姆焚天劈', '炎翼升龍', '隕石墜擊'],
    ult: { name: '「火螢Ⅳ型・完全燃燒」點燃星海！', kind: 'omnislash', color: '#f97316' },
  },
  {
    p: 'ellen', color: '#ef4444', a1: '利齒修剪法・橫切', a2: '冷酷鯊尾連擊',
    tilts: ['冰霜剪擊', '上挑剪刃', '鯊尾下掃'],
    s1: { name: '橫掃・急凍寒霜波', projColor: '#38bdf8', pierce: true, speed: 22 },
    side: '「巡游」漫遊狩獵閃襲', up: '鯊魚躍浪升空', down: '冰霜巨剪重砸',
    s2: { name: '強化特殊技「鯊捲風」', kind: 'ring', color: '#38bdf8' },
    smashes: ['冰剪斷鋼', '鯊牙沖天', '寒霜震地'],
    ult: { name: '終結技「永冬狂宴・鯊捲風」！', kind: 'omnislash', color: '#38bdf8' },
  },
  {
    p: 'jinhsi', color: '#fde047', a1: '浮光霽寒・長刃', a2: '歲華映天・連斬',
    tilts: ['龍鱗橫閃', '飛龍上挑', '天光下切'],
    s1: { name: '驚龍破空・龍息光彈', projColor: '#fde047', explode: 2.2, speed: 19 },
    side: '流光夕影・神霓飛芒', up: '乘歲凌霄・龍吟升空', down: '韶光天降・蟠龍清輝',
    s2: { name: '萬物一心・歲主結界', kind: 'zone', color: '#fde047' },
    smashes: ['龍神破曉斬', '飛龍沖天', '天光墜地'],
    ult: { name: '共鳴解放「移歲誅邪・時濟春舒」！', kind: 'rain', color: '#fde047' },
  },
  {
    p: 'anis', color: '#fb923c', a1: '榴彈槍托擊', a2: '元氣高踢',
    tilts: ['散彈橫掃', '對空榴彈', '滑鏟射擊'],
    s1: { name: '蘇打高爆榴彈', projColor: '#fb923c', explode: 2.2, speed: 17 },
    side: '反擊部隊突進射擊', up: '爆風反衝躍升', down: '蘇打地雷陣',
    s2: { name: '雙發高爆榴彈齊射', kind: 'proj', color: '#f59e0b' },
    smashes: ['超重砲擊', '對空爆裂', '地雷引爆'],
    ult: { name: '爆裂階段 III「全面蘇打轟炸」！', kind: 'barrage', color: '#fb923c' },
  },
  {
    p: 'erika', color: '#818cf8', a1: '皇家迅劍斬', a2: '女僕二連刺',
    tilts: ['銀劍橫閃', '上挑劍舞', '護衛下切'],
    s1: { name: '疾馳・真紅之炎劍氣', projColor: '#818cf8', pierce: true, speed: 23 },
    side: '潛行暗殺瞬步斬', up: '皇家飛燕升空', down: '絕對護衛反擊斬',
    s2: { name: '皇家護衛劍陣環', kind: 'ring', color: '#818cf8' },
    smashes: ['進化疾馳重斬', '銀劍沖天', '護衛震地'],
    ult: { name: '「斬斷未來」皇家護衛亂舞千斬！', kind: 'omnislash', color: '#818cf8' },
  },
  {
    p: 'vaus', color: '#38bdf8', a1: '磁力能量撞', a2: '雙管雷射掃',
    tilts: ['寬幅橫推', '折射上擊', '電磁下掃'],
    s1: { name: 'Energy Ball 能量球', projColor: '#38bdf8', pierce: true, speed: 22 },
    side: '戰機高速側移射擊', up: '推進器垂直升空', down: '重力磁場壓制',
    s2: { name: '雙管紅藍雷射齊射', kind: 'proj', color: '#ef4444' },
    smashes: ['破磚重砲', '雷射沖天', '空間裂隙震'],
    ult: { name: 'ARKANOID・次元脫出能量球狂潮！', kind: 'barrage', color: '#38bdf8' },
  },
]

for (const k of KITS) registerKit(k)
for (const p of PARTNERS) registerKit({ p: p.id, color: p.color, ...p.kit })

// 伊奇：上特招召喚檻蜘蛛、下特招召喚菌茸（為既有招式疊加 3D 召喚獸演出）
function addSummonFx(id: string, model: 'cageSpider' | 'mushroom', color: string, y: number, fwd: number, size: number) {
  const d = getSkill(id)
  if (!d) return
  const prev = d.hooks?.onActive
  d.hooks = {
    ...d.hooks,
    onActive(c) {
      c.fx({ kind: 'summon', model, pos: at(c, y, fwd), color, ttl: 700, size, dir: c.forward[0] })
      prev?.(c)
    },
  }
}
addSummonFx('ichi.up', 'cageSpider', '#64748b', 0.3, 0.9, 0.9)
addSummonFx('ichi.down', 'mushroom', '#86efac', 2.4, 0.9, 1.0)

// 黛絲卡菈思：荷葉裙巨像與星芒聖劍
{
  const wrap = (id: string, fn: (c: SkillContext) => void, hook: 'onActive' | 'onStart' = 'onActive') => {
    const d = getSkill(id)
    if (!d) return
    const prev = d.hooks?.[hook]
    d.hooks = { ...d.hooks, [hook]: (c: SkillContext) => { fn(c); prev?.(c) } }
  }
  wrap('desscaras.s2', (c) => c.fx({ kind: 'summon', model: 'frillGiant', pos: at(c, 0.8, -0.2), color: '#e9d5ff', ttl: 900, size: 1.0, dir: c.forward[0] }))
  wrap('desscaras.up', (c) => c.fx({ kind: 'summon', model: 'starSword', pos: at(c, 0.4, 0.5), color: '#f5f3ff', ttl: 500, size: 0.8, dir: c.forward[0] }))
  wrap('desscaras.ult', (c) => {
    c.fx({ kind: 'summon', model: 'frillGiant', pos: at(c, 2.2, -1.2), color: '#e9d5ff', ttl: 2800, size: 1.6, dir: c.forward[0] })
    for (const dx of [-3, -1.5, 1.5, 3]) c.fx({ kind: 'summon', model: 'starSword', pos: [c.caster.pos[0] + dx, c.caster.pos[1] + 3, 0], color: '#f5f3ff', ttl: 1100, size: 1.5, dir: c.forward[0] })
  }, 'onStart')
}

// 伊奇：召喚的魔法要「有用」——每隻魔法都加上實際判定／自動攻擊的召喚物
{
  const wrapHook = (id: string, hook: 'onActive' | 'onStart', fn: (c: SkillContext) => void) => {
    const d = getSkill(id)
    if (!d) return
    const prev = d.hooks?.[hook]
    d.hooks = { ...d.hooks, [hook]: (c: SkillContext) => { fn(c); prev?.(c) } }
  }
  // 冰鯊：向前衝撞，沿路都有判定
  wrapHook('ichi.side', 'onActive', (c) => {
    c.setLocalVelocity(0, null, 17)
    c.strike({ offset: [0, 0.1, 1.9], radius: 1.5 })
    c.fx({ kind: 'ring', pos: at(c, 0.1, 1.9), color: '#bae6fd', ttl: 260, radius: 1.6 })
  })
  // 檻蜘蛛：向上方撲出絲檻，上方大範圍判定
  wrapHook('ichi.up', 'onActive', (c) => {
    c.strike({ offset: [0, 1.7, 0.5], radius: 1.8 })
    c.fx({ kind: 'ring', pos: at(c, 1.6, 0.5), color: '#cbd5e1', ttl: 300, radius: 1.8, plane: 'vertical' })
  })
  // 大招：雷狐與冰鯊兩隻長時間自動追擊，另有大範圍爆發判定
  const iu = getSkill('ichi.ult')
  if (iu) { iu.damage = 32; if (iu.hitbox) iu.hitbox.radius = 6 } // 原本傷害偏低：主爆發加強、範圍加大
  wrapHook('ichi.ult', 'onStart', (c) => {
    c.spawnSummon({ kind: 'puppet', behavior: 'chase', durationMs: 5000, damage: 11, kbBase: 9, kbScaling: 10, speed: 14, radius: 0.8, color: '#facc15', fireIntervalMs: 280, offset: [c.forward[0] * 1, 0.8, 0] })
    c.spawnSummon({ kind: 'puppet', behavior: 'chase', durationMs: 5000, damage: 11, kbBase: 9, kbScaling: 10, speed: 12, radius: 0.8, color: '#38bdf8', fireIntervalMs: 280, offset: [-c.forward[0] * 1, 1.4, 0] })
  })
}

// 黛絲卡菈思：Iskandar 模式中（魔力滿 100 後 8 秒），每次施放特招都再追加一道 Iskandar 的貫穿光束
{
  let lastCall = 0
  const callIskandar = (c: SkillContext) => {
    const m = getMechanic(c.caster.id)
    if (!m || m.activeMs <= 0) return
    const now = runtime.gameMs
    if (now - lastCall < 400) return
    lastCall = now
    drainIskandar(c.caster.id, 10)
    c.shake(0.3)
    c.fx({ kind: 'beam', pos: at(c, 1.6, 0.3), yaw: yawOf(c), length: 24, radius: 0.55, color: '#f5f3ff', ttl: 420 })
    c.fx({ kind: 'burst', pos: at(c, 1.6, 6), color: '#ffffff', ttl: 400, count: 16, speed: 6, size: 0.18 })
    c.strike({ offset: [0, 1.4, 0.3], radius: 0.9, length: 22 })
  }
  for (const id of ['desscaras.s1', 'desscaras.s2', 'desscaras.side', 'desscaras.up', 'desscaras.down']) {
    const d = getSkill(id)
    if (!d) continue
    const prev = d.hooks?.onActive
    d.hooks = { ...d.hooks, onActive: (c: SkillContext) => { callIskandar(c); prev?.(c) } }
  }
}

// 黛絲卡菈思：飛鱝（上特招，載著她向上飛）與爆蛸「幾」（下特招，投下會爆炸的炸彈章魚）
{
  const wrapA = (id: string, fn: (c: SkillContext) => void) => {
    const d = getSkill(id)
    if (!d) return
    const prev = d.hooks?.onActive
    d.hooks = { ...d.hooks, onActive: (c: SkillContext) => { fn(c); prev?.(c) } }
  }
}

// 黛絲卡菈思：籠龜（技能2，把敵人關進竹籠、長硬直，但可被掙脫）與綱龍（大招）
{
  const wrapA = (id: string, hook: 'onActive' | 'onStart', fn: (c: SkillContext) => void) => {
    const d = getSkill(id)
    if (!d) return
    const prev = d.hooks?.[hook]
    d.hooks = { ...d.hooks, [hook]: (c: SkillContext) => { fn(c); prev?.(c) } }
  }
  const s2 = getSkill('desscaras.s2')
  if (s2 && s2.knockback) s2.knockback = { ...s2.knockback, dir: [0, 0.15, 0.2], base: 2, scaling: 1, hitstunMs: 900 }
  wrapA('desscaras.ult', 'onStart', (c) => {
    c.fx({ kind: 'summon', model: 'yatsukami', pos: at(c, 1.4, -5), color: '#f5f5f4', ttl: 1300, size: 1.8, dir: c.forward[0] })
    c.fx({ kind: 'summon', model: 'yatsukami', pos: at(c, 2.4, 5), color: '#f5f5f4', ttl: 1300, size: 1.8, dir: -c.forward[0] })
    c.spawnSummon({ kind: 'puppet', behavior: 'chase', durationMs: 4500, damage: 6, kbBase: 8, kbScaling: 9, speed: 12, radius: 0.8, color: '#f5f5f4', fireIntervalMs: 400 })
  })
}

// 黛絲卡菈思（最終版魔法配置）
//  側特招＝綱龍 Yatsukami（長長的繩龍伸出去咬對手，可用搖桿控制方向）
//  下特招＝象鐘 Dingdong（巨鐘向下蓋，蓋到地面產生衝擊波，被蓋到的人 1 秒無法動）
//  前重擊＝拉茲德 Lazud（貫穿衝）、下重擊＝爆蛸 Kizashi（炸彈章魚）
{
  const hookA = (id: string, fn: (c: SkillContext) => void) => {
    const d = getSkill(id)
    if (!d) return
    const prev = d.hooks?.onActive
    d.hooks = { ...d.hooks, onActive: (c: SkillContext) => { fn(c); prev?.(c) } }
  }
  const side = getSkill('desscaras.side')
  if (side) { side.name = '綱龍之魔法「八神」（可蓄力：蓄越久龍伸越長、越痛）'; side.charge = { maxMs: 900, knockbackMult: [1, 1.5], damageMult: [1, 1.8] } }
  // 綱龍：在場外（離開地面或超出場邊）使用時，繩龍會伸長鉤住場邊並把她拉回場上（回場手段）
  {
    const d2 = getSkill('desscaras.side')
    if (d2) {
      const prevA = d2.hooks?.onActive
      const prevT = d2.hooks?.onTick
      const prevE = d2.hooks?.onEnd
      d2.hooks = {
        ...d2.hooks,
        onActive(c: SkillContext) {
          const ld = nearestLedge(c, pickHookSide(c))
          const side = ld.side
          c.scratch.ledgeX = ld.x
          const ledge: Vec3 = [ld.x, 0.25, 0]
          const dx = ledge[0] - c.caster.pos[0], dy = ledge[1] - c.caster.pos[1]
          const dist = Math.hypot(dx, dy)
          c.scratch.hooked = false
          const st = useGameStore.getState()
          const stg = resolveStage(st.stageId, st.stageForm)
          // 綱龍是攻擊技（朝面向發射）：只有「非走出場地、在空中、而且高度低於邊緣」才自動鉤邊回場；站在地上或高於邊緣時一律朝面向打人
          // 鉤邊的龍也依長度扣血：要伸到邊緣的距離 × 每格消耗；生命值不夠就不鉤，改成朝面向發射
          if (!stg.walkOff && dist <= HOOK_MAX && !c.caster.grounded && c.caster.pos[1] < 0.6 && magicHpOf(c.caster.id, 'desscaras.side') >= dist * DRAGON_COST_PER_UNIT) {
            magicSpendLen(c.caster.id, 'desscaras.side', dist)
            c.scratch.hooked = true
            c.scratch.dest = [ld.x - side * 0.9, 1.05, 0]
            c.scratch.side = side
            // 綱龍咬住推桿方向那一側的場邊，身體從場邊拉直到本人身上（不擺盪）；再按一次特招／跳躍＝把自己拉到邊緣變成抓邊
            c.fx({ kind: 'summon', model: 'yatsuHook', pos: [ledge[0], ledge[1] + 0.1, 0], color: '#f5f5f4', ttl: 520, size: 1, dir: side, yaw: Math.atan2(-dy, -dx) + Math.PI, length: dist })
            c.fx({ kind: 'ring', pos: ledge, color: '#f5f5f4', ttl: 320, radius: 1.3, plane: 'vertical' })
            c.setGravityScale(0)
            c.setVelocity(0, 1.5, 0)
            return
          }
          // 身體由投射物（龍頭）畫面自己接到施放者身上（會伸縮），不再另外放一條固定的龍
          c.spawnProjectile({ pos: at(c, 0.5, 1.0), vel: [c.forward[0] * 78, 0, 0], radius: 0.65, ttlMs: 900, color: '#f5f5f4', steerable: 9, maxRange: 6 + 8 * c.chargeRatio }) // 蓄力越久龍伸越長（6～14 格）
          prevA?.(c)
        },
        onTick(c: SkillContext) {
          if (c.scratch.hooked) {
            if (!c.scratch.reeled && snapToLedge(c, c.scratch.side, '#f5f5f4')) return
            if (c.phase === 'active' && c.phaseMs >= 200 && !c.scratch.reeled) {
              c.scratch.reeled = true
              c.teleport(c.scratch.dest)
              c.setGravityScale(1)
              c.setVelocity(-c.scratch.side * 2.2, 7.5, 0)
              c.fx({ kind: 'burst', pos: [...c.caster.pos], color: '#f5f5f4', ttl: 260, count: 12, speed: 5, size: 0.14 })
            }
            return
          }
          prevT?.(c)
        },
        onEnd(c: SkillContext) { c.setGravityScale(1); prevE?.(c) },
      }
    }
  }

  const down = getSkill('desscaras.down')
  if (down) {
    down.name = '象鐘之魔法「叮咚」'
    down.cooldownMs = 3000
    down.knockback = { dir: [0, 0.08, 0.1], base: 1, scaling: 0.5, hitstunMs: 1000 }
    down.damage = 17 // 象鐘砸下來：比較痛
    delete (down as any).hitbox // 判定改由墜落的鐘本身負責
  }
  // 原本的下砸招式自己會對身邊的人判定，命中時會立刻在對方身上罩出第二個鐘；改成只放鐘（整組 hooks 換掉），罩人完全交給墜落的鐘
  if (down) down.hooks = {}
  hookA('desscaras.down', (c) => {
    const gx = c.caster.pos[0] + c.forward[0] * 1.3
    const gy = c.isGrounded() ? c.caster.pos[1] - 0.45 : c.caster.pos[1] - 0.45
    c.setVelocity(0, c.isGrounded() ? 0 : -22, 0)
    bellQueue.push({ owner: c.caster.id, pos: [gx, c.caster.pos[1] + 6.5, 0] }) // 鐘從上方墜落：碰到人就罩住，碰到地板才消失
    c.fx({ kind: 'ring', pos: [gx, gy, 0], color: '#e7e5e4', ttl: 520, radius: 3.4 })
    c.fx({ kind: 'ring', pos: [gx, gy, 0], color: '#fde68a', ttl: 360, radius: 2.0 })
    c.fx({ kind: 'burst', pos: [gx, gy, 0], color: '#e7e5e4', ttl: 460, count: 24, speed: 8, size: 0.2 })
    c.shake(0.6)
  })

  const fs = getSkill('desscaras.fSmash')
  if (fs) fs.name = '拉茲德之魔法「貫穿」'
  hookA('desscaras.fSmash', (c) => {
    c.fx({ kind: 'summon', model: 'lazud', pos: at(c, 0.7, 0.8), color: '#e2e8f0', ttl: 600, size: 1.0, dir: c.forward[0] })
    c.fx({ kind: 'beam', pos: at(c, 0.7, 0.4), yaw: yawOf(c), length: 12, radius: 0.35, color: '#fde68a', ttl: 260 })
    c.strike({ offset: [0, 0.5, 0.3], radius: 0.8, length: 11 })
  })
  const ds = getSkill('desscaras.dSmash')
  if (ds) ds.name = '爆蛸之魔法「幾」'
  hookA('desscaras.dSmash', (c) => {
    c.fx({ kind: 'summon', model: 'octobomb', pos: at(c, 2.2, 1.2), color: '#ef4444', ttl: 800, size: 1.1, dir: c.forward[0] })
    c.spawnProjectile({ pos: at(c, 1.6, 1.0), vel: [c.forward[0] * 5, -6, 0], radius: 0.55, ttlMs: 1100, color: '#ef4444', gravity: -20, explodeRadius: 2.8 })
  })
}

// 黛絲卡菈思：技能2 = 籠龜（把前方敵人關住）。Iskandar 模式中，技能2（長按特招）改成 Iskandar 的大絕「射落・十字星孔」：
// 非常痛的貫穿重擊，但會消耗掉全部魔力 → Iskandar 立刻消失，要重新等魔力滿
{
  const d = getSkill('desscaras.s2')
  if (d) {
    // 原本的 s2 是「召喚領域」型（沒有判定），這裡補上籠龜的判定：前方範圍，擊退很小、長硬直
    d.hitbox = { offset: [0, 0.6, 1.6], radius: 2.1, manual: true }
    d.damage = 4
    // knockback.dir 是角色本地座標 [側向Z, 向上Y, 向前X]：原本誤寫成 [0.7, 0.5, 0] 導致向前分量為 0、敵人只會垂直往上飛
    const DRAGON_KB = { dir: [0, 0.35, 0.9] as [number, number, number], base: 13, scaling: 14 } // 沒有 Iskandar 時：綱龍重擊
    const HEAVY_KB = { dir: [0, 0.32, 0.95] as [number, number, number], base: 16, scaling: 17 }
    d.knockback = DRAGON_KB
    d.damage = 15
    d.charge = { maxMs: 800, knockbackMult: [1, 1.5], damageMult: [1, 1.7] } // 長按特招後繼續按住＝蓄力：龍伸越長、越痛
    const restore = () => { d.knockback = DRAGON_KB; d.damage = 15 }
    d.hooks = {
      ...d.hooks,
      onStart(c: SkillContext) {
        restore()
        const m = getMechanic(c.caster.id)
        c.scratch.isk = !!(m && m.activeMs > 0)
      },
      onActive(c: SkillContext) {
        if (!c.scratch.isk) {
          // 沒有 Iskandar：叫出綱龍打一記重擊（伸縮型：龍頭伸出去再縮回來，比平常打人的綱龍更大、金色，特效不同）
          c.shake(0.7)
          const L = 6 + 8 * c.chargeRatio // 蓄力越久龍伸越長（6～14 格）
          c.fx({ kind: 'summon', model: 'yatsuLunge', pos: at(c, 0.9, 0.1), color: '#fde047', ttl: 700, size: 1.5, dir: c.forward[0], length: L / 1.5 }) // 伸縮型：龍頭伸出去再縮回來
          c.fx({ kind: 'beam', pos: at(c, 1.0, 0.3), yaw: yawOf(c), length: L + 1, radius: 1.1, color: '#fde047', ttl: 380 })
          c.fx({ kind: 'beam', pos: at(c, 1.0, 0.3), yaw: yawOf(c), length: L + 1, radius: 0.45, color: '#ffffff', ttl: 480 })
          c.fx({ kind: 'ring', pos: at(c, 1.0, L * 0.55), color: '#fde047', ttl: 420, radius: 2.6 })
          c.fx({ kind: 'burst', pos: at(c, 1.0, L * 0.65), color: '#fef08a', ttl: 460, count: 26, speed: 8, size: 0.2 })
          c.strike({ offset: [0, 0.9, 0.3], radius: 1.5, length: L })
          return
        }
        d.knockback = HEAVY_KB
        d.damage = 22
        c.shake(1.0)
        c.fx({ kind: 'beam', pos: at(c, 1.4, 0.3), yaw: yawOf(c), length: 26, radius: 1.3, color: '#ffffff', ttl: 700 })
        c.fx({ kind: 'beam', pos: at(c, 1.4, 0.3), yaw: yawOf(c), length: 26, radius: 0.6, color: '#f5f3ff', ttl: 900 })
        c.fx({ kind: 'ring', pos: at(c, 1.4, 6), color: '#f5f3ff', ttl: 500, radius: 3 })
        c.fx({ kind: 'burst', pos: at(c, 1.4, 8), color: '#ffffff', ttl: 600, count: 30, speed: 9, size: 0.22 })
        c.strike({ offset: [0, 1.4, 0.3], radius: 1.4, length: 24 })
        drainIskandar(c.caster.id, 100) // 魔力歸零 → Iskandar 消失
      },
      onEnd() { restore() },
    }
    d.name = '綱龍之魔法「八神」・蓄力重擊／Iskandar・射落'
  }
}

// 黛絲卡菈思：上+特招 = 把籠龜往下丟（把下方的敵人關住，長硬直、可掙脫），自己則向上飛起
{
  const d = getSkill('desscaras.up')
  if (d) {
    d.name = '籠龜之魔法「托塔魯」・墜籠'
    d.knockback = { dir: [0, 0.15, 0.2], base: 2, scaling: 1, hitstunMs: 800 }
    const prev = d.hooks?.onActive
    d.hooks = {
      ...d.hooks,
      onActive(c: SkillContext) {
        tortleQueue.push({ owner: c.caster.id, pos: [c.caster.pos[0], c.caster.pos[1] - 0.9, 0], vel: [c.forward[0] * 1.2, -4, 0] })
        c.fx({ kind: 'ring', pos: [c.caster.pos[0], c.caster.pos[1] - 0.4, 0], color: '#d6c9a3', ttl: 320, radius: 1.8 })
        prev?.(c)
      },
    }
  }
}

// 伊奇：在場外使用上特招（檻蜘蛛），會吐絲鉤住場邊並把自己拉回場上（回場手段）
{
  const d = getSkill('ichi.up')
  if (d) {
    const prevA = d.hooks?.onActive
    const prevT = d.hooks?.onTick
    const prevE = d.hooks?.onEnd
    d.hooks = {
      ...d.hooks,
      onActive(c: SkillContext) {
        const st = useGameStore.getState()
        const stg = resolveStage(st.stageId, st.stageForm)
        const ld = nearestLedge(c, pickHookSide(c))
        const side = ld.side
        c.scratch.ledgeX = ld.x
        const ledge: Vec3 = [ld.x, 0.25, 0]
        const dx = ledge[0] - c.caster.pos[0], dy = ledge[1] - c.caster.pos[1]
        const dist = Math.hypot(dx, dy)
        c.scratch.hooked = false
        // 只有「非走出場地、在空中、而且高度低於邊緣」才自動用蜘蛛絲勾邊回場；站在地上或比邊緣高時不自動勾邊
        if (!stg.walkOff && dist <= HOOK_MAX && !c.caster.grounded && c.caster.pos[1] < 0.6) {
          // 蜘蛛絲勾住場邊，像 Nona 一樣垂著盪（單擺）；再按一次特招／跳躍＝把自己拉到邊緣變成抓邊
          c.scratch.hooked = true
          c.scratch.side = side
          const ax = ld.x - side * 0.3, ay = 1.2
          const rx = c.caster.pos[0] - ax, ry = c.caster.pos[1] - ay
          const L = Math.max(2.4, Math.min(6.5, Math.hypot(rx, ry)))
          c.scratch.pend = { ax, ay, L, th: Math.atan2(rx, -ry), w: 0, t: 0, dot: 0 }
          c.def.activeMs = 3200
          c.fx({ kind: 'summon', model: 'cageSpider', pos: [ledge[0] - side * 1.0, ledge[1] + 0.6, 0], color: '#64748b', ttl: 480, size: 0.9, dir: -side })
          c.fx({ kind: 'ring', pos: [ax, ay, 0], color: '#e2e8f0', ttl: 320, radius: 1.3, plane: 'vertical' })
          c.setGravityScale(0)
          c.setVelocity(0, 0, 0)
          return
        }
        prevA?.(c)
      },
      onTick(c: SkillContext) {
        if (c.scratch.hooked) {
          swingTick(c, '#e2e8f0')
          return
        }
        prevT?.(c)
      },
      onEnd(c: SkillContext) { c.setGravityScale(1); const dd = getSkill('ichi.up'); if (dd) dd.activeMs = 130; prevE?.(c) },
    }
  }
}

// ---- 蜘蛛絲單擺（伊奇用，與 Nona 的魔絲相同手感）
function swingTick(c: SkillContext, color: string) {
  const P = c.scratch.pend as { ax: number; ay: number; L: number; th: number; w: number; t: number; dot: number } | undefined
  if (!P || c.scratch.reeled || c.phase !== 'active') return
  const dt = Math.min(c.dt, 0.033)
  P.t += dt
  P.w += (-20 * Math.sin(P.th) + (c.aimX ?? 0) * 6) * dt
  P.w *= 1 - 0.25 * dt
  P.th += P.w * dt
  const tx = P.ax + Math.sin(P.th) * P.L, ty = P.ay - Math.cos(P.th) * P.L
  c.setVelocity((tx - c.caster.pos[0]) / dt, (ty - c.caster.pos[1]) / dt, 0)
  drawThread(c, c.scratch.ledgeX as number, 0.15, color)
  if ((c.jumpPressed || c.skillPressed) && P.t > 0.08) { snapToLedge(c, c.scratch.side, color); return }
  const inward = -c.scratch.side
  if (P.t > 3) {
    c.scratch.reeled = true
    c.setGravityScale(1)
    c.setVelocity(inward * 4.5 + Math.sin(P.th) * Math.abs(P.w) * 0.6, 9.5, 0)
    c.fx({ kind: 'burst', pos: [...c.caster.pos], color, ttl: 260, count: 12, speed: 5, size: 0.14 })
    c.endActive()
  }
}

// 伊奇：雷狐 = 從天上降下閃電。雷狐現身在空中，連續三道落雷依序劈向最近敵人的位置（每道都重新鎖定，會追著劈）
{
  const d = getSkill('ichi.s1')
  if (d) {
    const prevA = d.hooks?.onActive
    const prevT = d.hooks?.onTick
    d.hitbox = { offset: [0, 0, 0], radius: 0.8, manual: true }
    d.hooks = {
      ...d.hooks,
      onActive(c: SkillContext) {
        c.scratch.bolts = 0
        c.scratch.boltT = 120
        const tgt = c.nearestEnemy()
        const fx0 = tgt ? tgt.pos[0] : c.caster.pos[0] + c.forward[0] * 4
        void fx0
        prevA?.(c)
      },
      onTick(c: SkillContext) {
        prevT?.(c)
        // 雲聚好之後才真正落雷（造成傷害）
        const pend: { x: number; gy: number; t: number }[] = c.scratch.pend ?? []
        for (let i = pend.length - 1; i >= 0; i--) {
          const q = pend[i]
          q.t -= c.dt * 1000
          if (q.t > 0) continue
          pend.splice(i, 1)
          // 落雷一路劈到地板才停：雷柱上的人都會被打到，落地再爆炸
          const sgn = c.forward[0] >= 0 ? 1 : -1
          const dz = (q.x - c.caster.pos[0]) * sgn
          for (let yy = q.gy; yy <= q.gy + 12; yy += 1.3) c.strike({ offset: [0, yy - c.caster.pos[1], dz], radius: 0.95 })
          c.strike({ offset: [0, q.gy - c.caster.pos[1] + 0.3, dz], radius: 1.9 })
          c.fx({ kind: 'pillar', pos: [q.x, q.gy, 0], color: '#facc15', ttl: 300, radius: 1.1 })
          c.fx({ kind: 'ring', pos: [q.x, q.gy + 0.3, 0], color: '#facc15', ttl: 360, radius: 1.9, plane: 'vertical' })
          c.fx({ kind: 'burst', pos: [q.x, q.gy + 0.2, 0], color: '#fef08a', ttl: 320, count: 14, speed: 7, size: 0.16 })
          c.shake(0.3)
        }
        if (c.phase === 'recovery' || c.scratch.bolts >= 3) return
        c.scratch.boltT -= c.dt * 1000
        if (c.scratch.boltT > 0) return
        c.scratch.boltT = 260
        c.scratch.bolts++
        const tgt = c.nearestEnemy()
        const x = tgt ? tgt.pos[0] : c.caster.pos[0] + c.forward[0] * 3.5
        const y = tgt ? tgt.pos[1] : c.caster.pos[1]
        const gy = groundYAt(x, y + 0.5) // 從目標高度往下找第一個地板
        c.fx({ kind: 'summon', model: 'bolt', pos: [x, gy - 0.5, 0], color: '#facc15', ttl: 600, size: 1, dir: 3 }) // 雲的位置改成雷狐：狐狸站在那裡放閃電
        c.fx({ kind: 'summon', model: 'thunderFox', pos: [x, gy + 10.9, 0], color: '#facc15', ttl: 620, size: 1.0, dir: c.forward[0], length: 1 })
        c.fx({ kind: 'ring', pos: [x, gy + 10.9, 0], color: '#facc15', ttl: 300, radius: 1.6, plane: 'vertical' })
          ; (c.scratch.pend ??= []).push({ x, gy, t: 240 })
      },
    }
    d.name = '超越特化「雷狐」落雷'
  }
}

// ---- 鉤邊回場：搖桿瞄準 + 最大距離
const HOOK_MAX = 11
/** 鉤到場邊後「按一下跳躍」：立刻把自己拉到場邊外側並結束技能，下一幀由一般抓邊判定接手。成功回傳 true */
/** 鉤索的線：從錨點到施放者畫一條細線（每幀重畫，壽命很短） */
function drawThread(c: SkillContext, ax: number, ay: number, color: string) {
  const cx = c.caster.pos[0], cy = c.caster.pos[1] + 0.35
  const dx = cx - ax, dy = cy - ay
  const len = Math.hypot(dx, dy)
  if (len < 0.05) return
  c.fx({ kind: 'beam', thread: true, pos: [ax, ay, 0], yaw: dx >= 0 ? Math.PI / 2 : -Math.PI / 2, tilt: Math.atan2(dy, Math.abs(dx)), length: len, radius: 0.016, color, ttl: 70 })
}
/** 實際可抓的場邊（跟 sim 的 tryGrabLedge 同一套：地面區段的左右端點，含缺口場地）；以離施放者最近的為準，aimSide≠0 時優先該側 */
function nearestLedge(c: SkillContext, aimSide = 0): { x: number; side: number } {
  const st = useGameStore.getState()
  const stg = resolveStage(st.stageId, st.stageForm)
  const edges = groundSegments(stg).flatMap((sg) => [{ x: sg.x0, side: -1 }, { x: sg.x1, side: 1 }])
  const px = c.caster.pos[0]
  let best = edges[0] ?? { x: stg.half.x, side: 1 }, bd = 1e9
  for (const e of edges) {
    // 只看「從外側靠近」：施放者在該崖緣外側（或離得很近）才算；aimSide 指定時偏好該側
    const d = Math.abs(px - e.x) + (aimSide && e.side !== aimSide ? 6 : 0) + ((px - e.x) * e.side < -2 ? 8 : 0)
    if (d < bd) { bd = d; best = e }
  }
  return best
}
function snapToLedge(c: SkillContext, side: number, color: string): boolean {
  if (!(c.jumpPressed || (c.skillPressed && c.phaseMs > 70)) || c.phase !== 'active') return false
  const st = useGameStore.getState()
  void st
  const lx = c.scratch.ledgeX as number
  c.scratch.reeled = true
  c.setGravityScale(0)
  c.setVelocity(0, 0, 0)
  c.teleport([lx + side * 0.5, -0.6, 0])
  c.caster.ledgeCd = 0
  c.caster.vel = [0, 0, 0]
  c.caster.forceLedge = { x: lx, side }
  c.def.recoveryMs = 0
  c.fx({ kind: 'ring', pos: [lx, 0, 0], color, ttl: 320, radius: 1.3, plane: 'vertical' })
  c.fx({ kind: 'burst', pos: [...c.caster.pos], color, ttl: 260, count: 12, speed: 5, size: 0.14 })
  c.endActive()
  return true
}
/** 依搖桿方向決定要鉤哪一側的場邊；沒推搖桿就鉤最近的一側 */
function pickHookSide(c: SkillContext): number {
  const ax = c.aimX ?? 0
  if (Math.abs(ax) > 0.3) return ax > 0 ? 1 : -1
  return c.caster.pos[0] >= 0 ? 1 : -1
}

// 伊奇：菌茸（下特招）= 召喚一隻菌茸幫忙打架（場上最多一隻）；已經有菌茸時，改成「孢子爆發」
{
  const d = getSkill('ichi.down')
  if (d) {
    d.name = '菌茸之魔法「召喚菌茸／孢子爆發」'
    const prevA = d.hooks?.onActive
    d.hooks = {
      ...d.hooks,
      onActive(c: SkillContext) {
        const has = runtime.summons.some((s) => s.owner === c.caster.id && s.kind === 'mushroom')
        if (!has) {
          c.spawnSummon({ kind: 'mushroom', behavior: 'chase', durationMs: 15000, damage: 5, kbBase: 6, kbScaling: 7, speed: 7, radius: 0.6, color: '#e2e8f0', fireIntervalMs: 700, offset: [c.forward[0] * 1.2, 0.8, 0] })
          c.fx({ kind: 'ring', pos: at(c, 0.6, 1.2), color: '#86efac', ttl: 380, radius: 1.8 })
          c.strike({ offset: [0, -0.2, 1.2], radius: 2.1 })
          c.shake(0.3)
          prevA?.(c)
        } else {
          // 孢子爆發：以自己為中心的大範圍綠色孢子爆炸
          c.fx({ kind: 'ring', pos: [...c.caster.pos], color: '#86efac', ttl: 460, radius: 3.4 })
          c.fx({ kind: 'ring', pos: [...c.caster.pos], color: '#bbf7d0', ttl: 360, radius: 2.2, plane: 'vertical' })
          c.fx({ kind: 'burst', pos: [...c.caster.pos], color: '#86efac', ttl: 520, count: 30, speed: 8, size: 0.2 })
          c.shake(0.5)
          c.strike({ offset: [0, 0, 0], radius: 3.0 })
        }
      },
    }
  }
}

// 伊奇：冰鯊（側特招）命中必定結凍（定身約 1.6 秒，被再打一下會「破冰」追加擊飛）
{
  const d = getSkill('ichi.side')
  if (d) d.applyStatus = { kind: 'freeze', ms: 1600 }
}

// 諾娜：下特招「針線十字封印壓」命中後，把對手用魔絲縫在原地 2.2 秒（無法移動；狂按按鍵可縮短），冷卻拉長避免無限控場
{
  const d = getSkill('nona.down')
  if (d) {
    d.pinMs = 2200
    d.cooldownMs = Math.max(d.cooldownMs ?? 0, 4500)
    d.name = '針線十字封印壓（縫在原地）'
  }
}

// 蜜拉蜜拉：下特招命中後，對手重力變 3 倍 2.8 秒，同時可就近展開較小範圍的重力沉降領域
{
  const dn = getSkill('miramira.down')
  if (dn) {
    dn.heavyMs = 2800
    const prevDown = dn.hooks?.onActive
    dn.hooks = {
      ...dn.hooks,
      onActive(c: SkillContext) {
        prevDown?.(c)
        const pos: Vec3 = [c.caster.pos[0] + c.forward[0] * 1.4, c.caster.pos[1] + 0.1, 0]
        const radius = 1.55
        gravQueue.push({ owner: c.caster.id, pos, radius, ttlMs: 2600 })
        c.fx({ kind: 'ring', pos, color: '#a855f7', ttl: 420, radius })
      },
    }
  }
  // 特招 = 「重力沉降領域」：按住蓄力（越久範圍越大），短按即在前方展開較小範圍的重力領域，
  // 領域內的人、子彈、召喚物都會受到 3 倍重力，持續 4 秒；有冷卻
  const d = getSkill('miramira.s1')
  if (d) {
    d.name = '重力沉降領域（按住蓄力・越久範圍越大）'
    d.charge = { maxMs: 1500, damageMult: [1, 1], knockbackMult: [1, 1] }
    d.cooldownMs = 5500
    d.damage = 0
    d.hooks = {
      onActive(c: SkillContext) {
        const r = c.chargeRatio
        const radius = 1.7 + r * 2.7 // 1.7 ~ 4.4
        const dist = 2.2 + r * 3.0 // 前方距離上限 2.2 ~ 5.2
        const pos: Vec3 = [c.caster.pos[0] + c.forward[0] * dist, c.caster.pos[1] + 0.3, 0]
        gravQueue.push({ owner: c.caster.id, pos, radius, ttlMs: 4000 })
        c.fx({ kind: 'ring', pos, color: '#a855f7', ttl: 500, radius })
        c.fx({ kind: 'burst', pos, color: '#14b8a6', ttl: 500, count: 20, speed: 6, size: 0.18 })
        c.shake(0.2 + r * 0.3)
      },
    }
  }
}

// 拉羅德（WITCHRIV 送貨員）：車輪魔法「Ruvuorogu」——用繩索操控的大木輪，砸地時地面會炸出碎木尖刺
{
  const hook = (id: string, fn: (c: SkillContext) => void) => {
    const d = getSkill(id)
    if (!d) return
    const prev = d.hooks?.onActive
    d.hooks = { ...d.hooks, onActive: (c: SkillContext) => { fn(c); prev?.(c) } }
  }
  const nm = (id: string, name: string) => { const d = getSkill(id); if (d) d.name = name }
  /** 木輪砸地：地面炸出碎木尖刺（多根柱狀特效＋碎片） */
  const spikes = (c: SkillContext, x: number, y: number, n = 3) => {
    for (let i = 0; i < n; i++) {
      const sx = x + (i - (n - 1) / 2) * 1.0
      c.fx({ kind: 'pillar', pos: [sx, y, 0], color: '#a8a29e', ttl: 520, radius: 0.55 })
    }
    c.fx({ kind: 'ring', pos: [x, y, 0], color: '#d6d3d1', ttl: 460, radius: 2.6 })
    c.fx({ kind: 'burst', pos: [x, y + 0.3, 0], color: '#a8a29e', ttl: 520, count: 24, speed: 8, size: 0.18 })
  }
  // 飛輪：搖桿瞄準方向射出，會在地面／層板／場邊彈來彈去，場上最多 3 個
  {
    const d = getSkill('raloud.s1')
    if (d) {
      d.name = '車輪魔法「Ruvuorogu」彈跳飛輪（可瞄準・可操控・最多3個）'
      d.cooldownMs = 550
      d.charge = { maxMs: 900, damageMult: [1, 2.1], knockbackMult: [1, 1.7] } // 蓄力：初速越快、傷害越高
      d.hooks = {
        onActive(c: SkillContext) {
          const r = c.chargeRatio ?? 0
          let ax = c.aimX ?? c.forward[0], ay = c.aimY ?? 0
          if (Math.hypot(ax, ay) < 0.3) { ax = c.forward[0]; ay = 0 }
          const m = Math.hypot(ax, ay) || 1
          wheelQueue.push({ owner: c.caster.id, pos: [c.caster.pos[0] + (ax / m) * 1.0, c.caster.pos[1] + (ay / m) * 1.0 + 0.2, 0], vel: [(ax / m) * (15 + r * 17), (ay / m) * (15 + r * 17), 0], power: 1 + r * 1.1, kb: 1 + r * 0.7 })
          c.fx({ kind: 'ring', pos: [c.caster.pos[0] + (ax / m) * 1.0, c.caster.pos[1] + (ay / m) * 1.0, 0], color: r > 0.6 ? '#fde68a' : '#d6d3d1', ttl: 260, radius: 1.1 + r })
        },
      }
    }
  }
  nm('raloud.side', '車輪迴力鏢（可蓄力・越久越快越遠越痛）')
  {
    const d = getSkill('raloud.side')
    if (d) {
      d.cooldownMs = 900
      d.charge = { maxMs: 900, damageMult: [1, 1.9], knockbackMult: [1, 1.6] }
      d.hitbox = { offset: [0, 0.2, 0.6], radius: 0.8, manual: true }
      d.hooks = {
        onActive(c: SkillContext) {
          const r = c.chargeRatio ?? 0
          let ax = c.aimX ?? c.forward[0], ay = c.aimY ?? 0
          if (Math.hypot(ax, ay) < 0.3) { ax = c.forward[0]; ay = 0 }
          const m = Math.hypot(ax, ay) || 1
          if (Math.abs(ax) > 0.15) c.caster.facing = [Math.sign(ax), 0]
          const v = 17 + r * 17 // 初速越快 → 飛得越遠
          wheelQueue.push({ owner: c.caster.id, pos: [c.caster.pos[0] + (ax / m) * 1.0, c.caster.pos[1] + (ay / m) * 1.0 + 0.4, 0], vel: [(ax / m) * v, (ay / m) * v, 0], boom: true, power: 1 + r * 0.9, kb: 1 + r * 0.6 })
          c.fx({ kind: 'ring', pos: [c.caster.pos[0] + (ax / m) * 1.0, c.caster.pos[1] + (ay / m) * 1.0, 0], color: r > 0.6 ? '#fde68a' : '#d6d3d1', ttl: 260, radius: 1.1 + r })
          c.shake(0.15 + r * 0.3)
        },
      }
    }
  }
  nm('raloud.up', '車輪高跳（踩著自己的輪子騰空・輪子滿3個不能用）')
  hook('raloud.up', (c) => {
    // 在腳下放一個輪子（算進場上 3 個上限），踩上去往上飛；搖桿可微調左右
    const x = c.caster.pos[0], y = c.caster.pos[1] - 0.8
    wheelQueue.push({ owner: c.caster.id, pos: [x, y, 0], vel: [0, -1.5, 0] })
    c.setVelocity((c.aimX ?? 0) * 5, 19, 0)
    c.fx({ kind: 'burst', pos: [x, y, 0], color: '#d6d3d1', ttl: 360, count: 14, speed: 6, size: 0.14 })
    c.strike({ offset: [0, -0.4, 0.2], radius: 1.4 })
  })
  nm('raloud.down', '車輪魔法・落輪（巨輪砸地、碎木尖刺）')
  hook('raloud.down', (c) => {
    const x = c.caster.pos[0] + c.forward[0] * 1.8
    const gy = c.caster.pos[1] - 0.45
    wheelQueue.push({ owner: c.caster.id, pos: [x, gy + 4, 0], vel: [c.forward[0] * 3, -9, 0], wild: true })
    spikes(c, x, gy, 3)
    c.shake(0.5)
    c.strike({ offset: [0, 0, 1.8], radius: 2.4 })
  })
  hook('raloud.s2', (c) => {
    for (const dx of [-1.5, 0, 1.5]) wheelQueue.push({ owner: c.caster.id, pos: [c.caster.pos[0] + dx * 1.8, c.caster.pos[1] + 5, 0], vel: [dx * 2, -8, 0], wild: true })
  })
  // 大招：數個大木輪從天而降砸在場上，地面炸出碎木尖刺（照原作「不管來幾次都沒用」那一幕）
  hook('raloud.ult', (c) => {
    for (const dx of [-5, 0, 5]) {
      const x = c.caster.pos[0] + dx
      const gy = c.caster.pos[1] - 0.45
      wheelQueue.push({ owner: c.caster.id, pos: [x, gy + 8, 0], vel: [dx * 0.6, -10, 0], wild: true })
      spikes(c, x, gy, 3)
    }
    c.shake(0.8)
  })
}

// ================================================================ 居合白禊流（千礦／座村）＋ 千礦的三金魚 ＋ 座村的黑羽換位
// 居合白禊流：瞬間移動到指定方向，路徑上所有人都會被斬到。覺醒時（座村「雀」覺醒／千礦錦滿）有特殊演出與更痛的傷害。
const feathers = new Map<string, { pos: Vec3; until: number }>() // 座村留下的黑羽標記（可與之換位）
const akaStored: Record<string, number> = {} // 千礦「赤」吸收後的解放時限（performance.now 毫秒）
/** 羽毛是否還有效：剩餘時間必須在 0～7 秒內。重新開局時遊戲時鐘會歸零，上一場留下的羽毛（到期時間遠大於 7 秒後）就視為已失效 */
const featherLive = (f: { until: number }) => { const left = f.until - runtime.gameMs; return left > 0 && left <= 7000 }
export const clearFeathers = () => feathers.clear()
const nowMs = () => runtime.gameMs // 遊戲時鐘：暫停時羽毛／迷霧／雲的秒數不會繼續跑
/** 千礦「錦」滿／座村「雀」覺醒中，在空中蓄力時給緩降（重力變小、下墜速度上限降低） */
const isEmpowered = (c: SkillContext) => {
  const m = getMechanic(c.caster.id)
  return (nishiki[c.caster.id] ?? 0) > 0 || (!!m && ((m.kind === 'awaken' && m.activeMs > 0) || (m.kind === 'limit' && m.gauge >= 95)))
}
function slowFallWhileCharging(c: SkillContext) {
  if (c.phase === 'active' || c.phase === 'recovery') { if (c.scratch.slowFall) { c.scratch.slowFall = false; c.setGravityScale(1) } return } // 放出去後恢復重力
  if (c.isGrounded() || !isEmpowered(c)) return
  c.scratch.slowFall = true
  c.setGravityScale(0.12)
  // 只緩緩往下掉：不往上飄、也不往左右漂移
  c.setVelocity(0, Math.max(-1.6, Math.min(0, c.caster.vel[1])), 0)
  if (Math.random() < c.dt * 8) c.fx({ kind: 'burst', pos: [c.caster.pos[0], c.caster.pos[1] - 0.6, 0], color: '#e2e8f0', ttl: 260, count: 2, speed: 1.2, size: 0.1 })
}
for (const who of ['chihiro', 'samura'] as const) {
  const d = getSkill(`${who}.side`)
  if (!d) continue
  const col = who === 'samura' ? '#f59e0b' : '#ef4444'
  d.name = '居合白禊流（可蓄力）'
  d.cooldownMs = 1500
  d.charge = { maxMs: 900, knockbackMult: [1, 1.4], damageMult: [1, 1.6] } // 按住蓄力：越久瞬移越遠、越痛
  d.hooks = {
    onStart(c: SkillContext) {
      const emp = isEmpowered(c)
      c.scratch.emp = emp
      d.damage = emp ? 21 : 11.5 // 覺醒：更痛
      d.knockback.base = emp ? 17 : 12.5
      c.fx({ kind: 'afterimage', pos: [...c.caster.pos], yaw: yawOf(c), color: col, ttl: emp ? 420 : 260 })
      c.fx({ kind: 'ring', pos: [...c.caster.pos], color: '#ffffff', ttl: emp ? 360 : 180, radius: emp ? 2.2 : 1.0, plane: 'vertical' })
      if (emp) { c.fx({ kind: 'pillar', pos: [...c.caster.pos], color: '#0f172a', ttl: 420, radius: 1.6 }); c.shake(0.5) }
    },
    onTick(c: SkillContext) {
      slowFallWhileCharging(c)
      if (c.phase === 'active' || c.phase === 'recovery') return
      // 瞄準指示：沿搖桿方向的一排光點
      let ax = c.aimX ?? c.forward[0]
      let ay = c.aimY ?? 0
      if (Math.hypot(ax, ay) < 0.3) { ax = c.forward[0]; ay = 0 }
      const m = Math.hypot(ax, ay) || 1
      c.scratch.aimT = (c.scratch.aimT ?? 0) - c.dt * 1000
      if (c.scratch.aimT > 0) return
      c.scratch.aimT = 70
      drawAimArrow(c, ax / m, ay / m, col)
    },
    onEnd(c: SkillContext) { c.setGravityScale(1) },
    onActive(c: SkillContext) {
      const emp = !!c.scratch.emp
      const sp: Vec3 = [...c.caster.pos]
      // 360° 瞄準：按住蓄力時轉搖桿選方向（任何角度，含斜上／正上／正下），放開就閃過去；沒推搖桿＝朝面向
      let ax = c.aimX ?? c.forward[0]
      let ay = c.aimY ?? 0
      if (Math.hypot(ax, ay) < 0.3) { ax = c.forward[0]; ay = 0 }
      if (Math.abs(ax) > 0.15) c.caster.facing = [Math.sign(ax), 0]
      const sx = Math.sign(ax) || c.caster.facing[0] || 1
      const m = Math.hypot(ax, ay) || 1
      const cr = c.chargeRatio ?? 0
      const dist = (emp ? 10 : 6.8) + cr * 4.5
      let dx = (ax / m) * dist
      let dy = (ay / m) * dist
      if (dy < 0 && c.isGrounded()) dy = 0
      // 從哪裡發動就從哪裡橫向移動（不把落點拉回場地）；遇到障礙物（主舞台本體、地形方塊）就停在它前面，不會穿過去
      const stg = resolveStage(useGameStore.getState().stageId, useGameStore.getState().stageForm)
      let destX = Math.max(-(stg.blast.x - 1), Math.min(stg.blast.x - 1, sp[0] + dx))
      dx = destX - sp[0]
      let destY = sp[1] + dy
      if (sp[1] >= 0 && destY < 0.6) destY = 0.6 // 在地面／層板上發動時不落進地板
      dy = destY - sp[1]
      const boxes = [...groundSegments(stg).map((g) => ({ x0: g.x0, x1: g.x1, y0: -stg.half.y * 2, y1: 0 })), ...(stg.solids ?? []).map((b) => ({ x0: b.x - b.w / 2, x1: b.x + b.w / 2, y0: b.y, y1: b.y + b.h }))]
      let tStop = 1
      for (const b of boxes) {
        const x0 = b.x0 - 0.4, x1 = b.x1 + 0.4, y0 = b.y0 - 0.7, y1 = b.y1 + 0.7 // 依身體大小外擴
        if (sp[0] > x0 && sp[0] < x1 && sp[1] > y0 && sp[1] < y1) continue // 本來就貼在上面／裡面：不擋
        let tmin = 0, tmax = 1, miss = false
        for (const [o, d, lo, hi] of [[sp[0], dx, x0, x1], [sp[1], dy, y0, y1]] as const) {
          if (Math.abs(d) < 1e-6) { if (o < lo || o > hi) miss = true } else {
            const t1 = (lo - o) / d, t2 = (hi - o) / d
            tmin = Math.max(tmin, Math.min(t1, t2)); tmax = Math.min(tmax, Math.max(t1, t2))
          }
        }
        if (!miss && tmin <= tmax && tmin > 0) tStop = Math.min(tStop, Math.max(0, tmin - 0.02))
      }
      if (tStop < 1) { dx *= tStop; dy *= tStop; destX = sp[0] + dx; destY = sp[1] + dy }
      const len = Math.hypot(dx, dy)
      // 路徑：沿途每 1.3 格一個判定球，經過的人全部受到傷害（同一人只吃一次）
      const n = Math.max(2, Math.ceil(len / 1.3))
      for (let i = 0; i <= n; i++) {
        const t = i / n
        c.strike({ offset: [0, dy * t + 0.15, Math.abs(dx) * t], radius: (emp ? 1.35 : 1.05) + cr * 0.35 })
        if (i % 2 === 0) c.fx({ kind: 'afterimage', pos: [sp[0] + dx * t, sp[1] + dy * t, 0], yaw: yawOf(c), color: emp ? '#0f172a' : col, ttl: emp ? 520 : 300 })
      }
      c.fx({ kind: 'beam', pos: [sp[0], sp[1] + 0.15, 0], yaw: yawOf(c), length: Math.max(2, Math.abs(dx)), radius: emp ? 0.45 : 0.2, color: emp ? '#ffffff' : col, ttl: emp ? 420 : 260 })
      if (who === 'samura') {
        // 黑色羽毛：沿路飄落，並在起點留下可換位的羽毛標記
        for (let i = 0; i <= n; i++) {
          const t = i / n
          c.fx({ kind: 'burst', pos: [sp[0] + dx * t, sp[1] + dy * t + 0.3, 0], color: '#0f172a', ttl: 900, count: emp ? 14 : 7, speed: 2.5, size: 0.2 })
        }
        feathers.set(c.caster.id, { pos: [sp[0], sp[1], 0], until: nowMs() + 7000 })
      }
      c.teleport([destX, destY, 0])
      slash(c, emp ? '#ffffff' : col, { r: emp ? 3 : 1.8, ttl: emp ? 360 : 240 })
      c.fx({ kind: 'ring', pos: [destX, destY, 0], color: col, ttl: 320, radius: emp ? 3 : 1.5, plane: 'vertical' })
      c.fx({ kind: 'burst', pos: [destX, destY, 0], color: emp ? '#ffffff' : col, ttl: 300, count: emp ? 28 : 10, speed: emp ? 9 : 5, size: 0.16 })
      c.shake((emp ? 0.9 : 0.25) + cr * 0.4)
    },
  }
}

// 座村：「梟」黑羽換位——與自己留下的黑羽交換位置（沒有羽毛時先放下一根）
{
  const d = getSkill('samura.down')
  if (d) {
    d.name = '「梟」黑羽換位（與黑羽交換位置）'
    d.cooldownMs = 2200
    d.hooks = {
      onActive(c: SkillContext) {
        const f0 = feathers.get(c.caster.id)
        const f = f0 && f0.pos[1] > -8 && Math.abs(f0.pos[0]) < 26 ? f0 : undefined // 羽毛掉到場外／太遠就視為失效，不會把人傳到怪地方
        const here: Vec3 = [c.caster.pos[0], c.caster.pos[1], 0]
        if (f && featherLive(f)) {
          c.fx({ kind: 'burst', pos: here, color: '#0f172a', ttl: 700, count: 22, speed: 5, size: 0.2 })
          c.teleport([f.pos[0], f.pos[1], 0])
          feathers.set(c.caster.id, { pos: here, until: nowMs() + 7000 }) // 原位置留下新的羽毛，可再換回去
          c.fx({ kind: 'burst', pos: [f.pos[0], f.pos[1], 0], color: '#0f172a', ttl: 700, count: 22, speed: 5, size: 0.2 })
          c.fx({ kind: 'ring', pos: [f.pos[0], f.pos[1], 0], color: '#f59e0b', ttl: 320, radius: 1.8, plane: 'vertical' })
          c.strike({ offset: [0, 0.1, 0], radius: 1.7 })
        } else {
          feathers.set(c.caster.id, { pos: here, until: nowMs() + 7000 })
          c.fx({ kind: 'burst', pos: here, color: '#0f172a', ttl: 600, count: 14, speed: 4, size: 0.18 })
        }
      },
    }
  }
}

// 千礦：三隻金魚——涅（黑）蓄力飛斬、涅千（碎黑）大量小金魚斬、赤（吸收反擊後解放）、錦（三色披風強化）
{
  // 涅：召喚黑金魚附著淵天，飛出大小可變的斬擊；蓄力越久金魚越大
  const s1 = getSkill('chihiro.s1')
  if (s1) {
    s1.name = '涅（黑金魚）飛斬（蓄力＝金魚大小）'
    s1.charge = { maxMs: 1100, knockbackMult: [1, 1.5], damageMult: [1, 1.8] }
    delete (s1 as any).projectile
    s1.hooks = {
      onTick(c: SkillContext) { slowFallWhileCharging(c) },
      onEnd(c: SkillContext) { c.setGravityScale(1) },
      onActive(c: SkillContext) {
        const r = c.chargeRatio ?? 0
        const aka = (akaStored[c.caster.id] ?? 0) > nowMs()
        const cloak = (nishiki[c.caster.id] ?? 0) > 0 // 錦：涅也被強化（更大、更快、飛得更遠）
        const size = (0.45 + r * 1.1) * (aka ? 1.35 : 1) * (cloak ? 1.45 : 1)
        const col = aka ? '#ef4444' : '#111827'
        c.spawnProjectile({ pos: at(c, 0.3, 0.9), vel: [c.forward[0] * (cloak ? 28 : 22), 0, 0], radius: size, ttlMs: cloak ? 1200 : 900, pierce: true, color: col })
        if (cloak) for (const a of [-0.2, 0.2]) c.spawnProjectile({ pos: at(c, 0.3, 0.9), vel: [c.forward[0] * 26, 26 * a, 0], radius: 0.4, ttlMs: 1000, pierce: true, color: col }) // 錦：兩側再各多一隻小金魚
        slash(c, col, { r: 1.6 + r * 1.4 })
        if (aka) { // 赤：只叫出一隻紅金魚（一道更大的赤色斬擊），不再額外散射
          akaStored[c.caster.id] = 0
          c.fx({ kind: 'ring', pos: [...c.caster.pos], color: '#ef4444', ttl: 360, radius: 2.2 })
        }
      },
    }
  }
  // 涅千：放出大量小黑金魚，各自是一道小斬擊（呈扇形，單發弱、整體強）
  const dn = getSkill('chihiro.down')
  if (dn) {
    dn.name = '涅千（碎黑・千金魚斬）'
    dn.cooldownMs = 4200
    dn.noAim = true // 涅千的扇形自己決定方向
    delete (dn as any).hitbox
    dn.damage = 3.4
    dn.knockback = { dir: [0.2, 0.5, 1], base: 5, scaling: 5 }
    dn.hooks = {
      onActive(c: SkillContext) {
        const N = 9
        for (let i = 0; i < N; i++) {
          const a = ((i - (N - 1) / 2) / ((N - 1) / 2)) * 0.62
          c.spawnProjectile({ pos: at(c, 0.4, 0.8), vel: [Math.cos(a) * c.forward[0] * 17, Math.sin(a) * 17, 0], radius: 0.3, ttlMs: 650, color: '#111827' })
        }
        c.fx({ kind: 'burst', pos: at(c, 0.4, 0.8), color: '#111827', ttl: 400, count: 24, speed: 8, size: 0.14 })
        c.shake(0.3)
      },
    }
  }
  // 赤：吸收反擊（成功後，下一次涅會被「解放」成更大＋散射的赤色斬擊）
  const s2 = getSkill('chihiro.s2')
  if (s2) {
    s2.name = '赤（赤金魚）吸收反擊・解放'
    const prevT = s2.hooks?.onTick
    s2.hooks = {
      ...s2.hooks,
      onTick(c: SkillContext) {
        const before = !!c.scratch.done
        prevT?.(c)
        if (!before && c.scratch.done) {
          akaStored[c.caster.id] = nowMs() + 6000
          c.fx({ kind: 'summon', model: 'goldfish', pos: at(c, 0.5, 0.3), color: '#ef4444', ttl: 800, size: 0.35, dir: c.forward[0] })
          c.fx({ kind: 'ring', pos: [...c.caster.pos], color: '#ef4444', ttl: 600, radius: 2.4 })
        }
      },
    }
  }
}

/** 給電腦玩家：千礦的「赤」是否已吸收（下一發涅會變紅）／座村目前可換位的黑羽位置 */
export const akaReady = (id: string): boolean => (akaStored[id] ?? 0) > nowMs()
/** 目前所有有效的黑羽位置（給 3D 標記顯示用） */
export const allFeathers = (): Vec3[] => { const out: Vec3[] = []; for (const f of feathers.values()) if (featherLive(f)) out.push(f.pos); return out }
/** 連線同步：座村的黑羽 */
export const netExportFeathers = () => [...feathers.entries()].filter(([, f]) => featherLive(f)).map(([id, f]) => [id, f.pos, Math.round(f.until - nowMs())] as const)
export function netImportFeathers(list: any) {
  if (!Array.isArray(list)) return
  feathers.clear()
  for (const [id, pos, remain] of list) feathers.set(id, { pos, until: nowMs() + remain })
}
export const featherPos = (id: string): Vec3 | null => { const f = feathers.get(id); return f && featherLive(f) ? f.pos : null }

// ================================================================ 雙城嚴一（Sojo）：妖刀「刳雲」——鳴（雷）、結（冰）、降（水霧）、雲龍
// 依原作設定：鳴＝可蓄力的雷電（蓄越久越強，高蓄力會使目標麻痺）；鳴（披風）＝把雷披在身上的雷速突進；
// 結＝冰（凍結、冰刺、巨大冰柱）；降＝大量水形成的霧（擾亂敵人、傳導「鳴」的雷電使範圍大增、與「結」併用冰更多）；
// 刳雲本身會放出最多兩條東洋龍形狀的雲環繞持有者。
/**
 * 落雷的「地板」：從 (x, y) 往下找第一個會擋住雷的表面——浮空層板頂面、地形方塊頂面、主舞台地面；
 * 都沒有（場外）就一路劈到很低的地方。y 省略時從最高處往下找，等於最上面那層地板。
 */
function groundYAt(x: number, y = 1e3): number {
  const stg = resolveStage(useGameStore.getState().stageId, useGameStore.getState().stageForm)
  let best = -8
  if (Math.abs(x) < stg.half.x && hasGround(stg, x)) best = 0
  for (const b of stg.solids ?? []) if (Math.abs(x - b.x) <= b.w / 2 && b.y + b.h <= y + 0.3) best = Math.max(best, b.y + b.h)
  for (const pl of stg.platforms) {
    const pp = getPlatformPos(pl, runtime.stageTime)
    if (Math.abs(x - pp.x) <= pl.w / 2 + 0.2 && pp.y <= y + 0.3) best = Math.max(best, pp.y)
  }
  return best
}
/** 沿 (dx,dy) 的瞬移路徑找第一個障礙（主舞台本體、地形方塊），回傳可前進的比例 0~1（停在障礙前面） */
function rayStop(stg: ReturnType<typeof resolveStage>, sp: Vec3, dx: number, dy: number): number {
  const boxes = [...groundSegments(stg).map((g) => ({ x0: g.x0, x1: g.x1, y0: -stg.half.y * 2, y1: 0 })), ...(stg.solids ?? []).map((b) => ({ x0: b.x - b.w / 2, x1: b.x + b.w / 2, y0: b.y, y1: b.y + b.h }))]
  let tStop = 1
  for (const b of boxes) {
    const x0 = b.x0 - 0.4, x1 = b.x1 + 0.4, y0 = b.y0 - 0.7, y1 = b.y1 + 0.7
    if (sp[0] > x0 && sp[0] < x1 && sp[1] > y0 && sp[1] < y1) continue
    let tmin = 0, tmax = 1, miss = false
    for (const [o, d, lo, hi] of [[sp[0], dx, x0, x1], [sp[1], dy, y0, y1]] as const) {
      if (Math.abs(d) < 1e-6) { if (o < lo || o > hi) miss = true } else {
        const t1 = (lo - o) / d, t2 = (hi - o) / d
        tmin = Math.max(tmin, Math.min(t1, t2)); tmax = Math.min(tmax, Math.max(t1, t2))
      }
    }
    if (!miss && tmin <= tmax && tmin > 0) tStop = Math.min(tStop, Math.max(0, tmin - 0.02))
  }
  return tStop
}
const mist: { pos: Vec3; until: number } = { pos: [0, 0, 0], until: 0 } // 降：水霧領域（鳴／結在霧中會被增幅）
const cloudUntil: Record<string, number> = {}
const inMist = (c: SkillContext) => mist.until > nowMs() && Math.hypot(c.caster.pos[0] - mist.pos[0], c.caster.pos[1] - mist.pos[1]) < 4.2
{
  const ICE = '#bae6fd', BOLT = '#7dd3fc'
  // 鳴（Mei）：可蓄力的雷電。先聚雲，再從雲底一路劈到地面（整條雷柱上的人都會被打到）；
  // 蓄力的雷打到地面會爆炸，蓄越久範圍越大；在「降」的水霧裡範圍再增幅
  const s1 = getSkill('sojo.s1')
  if (s1) {
    s1.name = '鳴（Mei）落雷（蓄力＝地面爆炸範圍）'
    s1.charge = { maxMs: 1500, knockbackMult: [1, 1.7], damageMult: [1, 2.1] }
    delete (s1 as any).projectile
    s1.hitbox = { offset: [0, 0, 0], radius: 0.8, manual: true }
    s1.hooks = {
      onActive(c: SkillContext) {
        const r = c.chargeRatio ?? 0
        const wet = inMist(c)
        s1.applyStatus = { kind: 'shock', ms: 500 + r * 1700 } // 高蓄力：麻痺更久
        const e = c.nearestEnemy()
        const bx = e && Math.abs(e.pos[0] - c.caster.pos[0]) < 12 ? e.pos[0] : c.caster.pos[0] + c.forward[0] * 5
        const ty = e && Math.abs(e.pos[0] - c.caster.pos[0]) < 12 ? e.pos[1] : c.caster.pos[1]
        const gy = groundYAt(bx, ty + 0.5) // 從目標高度往下找第一個地板：雷劈到碰到地板才停
          ; (c.scratch.pend ??= []).push({ bx, gy, r, wet, t: 240 })
        c.fx({ kind: 'summon', model: 'bolt', pos: [bx, gy - 0.5, 0], color: '#facc15', ttl: 600, size: 1, dir: 1 }) // 先聚雲（前 40%），再劈下
        if (wet) for (const dx of [-2.2, 2.2]) c.fx({ kind: 'summon', model: 'bolt', pos: [bx + dx, groundYAt(bx + dx) - 0.5, 0], color: '#facc15', ttl: 600, size: 1, dir: 1 })
        c.fx({ kind: 'ring', pos: [...c.caster.pos], color: BOLT, ttl: 300, radius: 1.4 + r, plane: 'vertical' })
      },
      onTick(c: SkillContext) {
        const pend: { bx: number; gy: number; r: number; wet: boolean; t: number }[] = c.scratch.pend ?? []
        for (let i = pend.length - 1; i >= 0; i--) {
          const q = pend[i]
          q.t -= c.dt * 1000
          if (q.t > 0) continue
          pend.splice(i, 1)
          const sgn = c.forward[0] >= 0 ? 1 : -1
          const dz = (q.bx - c.caster.pos[0]) * sgn // 相對於面向的前後距離
          // 雷柱：從雲底一路劈到地面，沿途每 1.3 格一個判定球
          const colR = (0.7 + q.r * 0.3) * (q.wet ? 1.8 : 1)
          for (let y = q.gy; y <= q.gy + 12; y += 1.3) c.strike({ offset: [0, y - c.caster.pos[1], dz], radius: colR })
          // 蓄力雷：打到地面爆炸，範圍隨蓄力變大
          const blast = (q.r > 0.12 ? 1.3 + q.r * 3.4 : 0) * (q.wet ? 1.5 : 1)
          if (blast > 0) {
            c.strike({ offset: [0, q.gy - c.caster.pos[1] + 0.3, dz], radius: blast })
            c.fx({ kind: 'ring', pos: [q.bx, q.gy + 0.3, 0], color: '#facc15', ttl: 480, radius: blast, plane: 'vertical' })
            c.fx({ kind: 'ring', pos: [q.bx, q.gy + 0.2, 0], color: '#ffffff', ttl: 360, radius: blast * 0.65 })
            c.fx({ kind: 'burst', pos: [q.bx, q.gy + 0.3, 0], color: '#fde047', ttl: 520, count: 18 + Math.round(q.r * 30), speed: 6 + q.r * 6, size: 0.2 })
          }
          c.fx({ kind: 'pillar', pos: [q.bx, q.gy, 0], color: '#fef9c3', ttl: 300, radius: colR })
          c.shake(0.3 + q.r * 0.7)
        }
      },
    }
  }
  // 鳴（披風）：把雷披在身上，閃現——可 360 度瞄準（按住特招蓄力，轉搖桿選方向，放開就閃過去），路徑上全部受傷
  const sd = getSkill('sojo.side')
  if (sd) {
    sd.name = '鳴（披風）雷速閃現（360° 瞄準）'
    sd.charge = { maxMs: 800, knockbackMult: [1, 1.2], damageMult: [1, 1.3] }
    sd.hooks = {
      onTick(c: SkillContext) {
        // 瞄準指示：沿著目前搖桿方向畫一排電光點
        if (c.phase === 'active' || c.phase === 'recovery') return
        let ax = c.aimX ?? c.forward[0]
        const ay = c.aimY ?? 0
        if (Math.hypot(ax, ay) < 0.3) { ax = c.forward[0] }
        const m = Math.hypot(ax, ay) || 1
        c.scratch.aimT = (c.scratch.aimT ?? 0) - c.dt * 1000
        if (c.scratch.aimT > 0) return
        c.scratch.aimT = 70
        drawAimArrow(c, ax / m, ay / m, BOLT, 7.5 + (c.chargeRatio ?? 0) * 3.5)
      },
      onActive(c: SkillContext) {
        const sp: Vec3 = [...c.caster.pos]
        let ax = c.aimX ?? c.forward[0]
        let ay = c.aimY ?? 0
        if (Math.hypot(ax, ay) < 0.3) { ax = c.forward[0]; ay = 0 }
        const m = Math.hypot(ax, ay) || 1
        ax /= m; ay /= m
        if (Math.abs(ax) > 0.15) c.caster.facing = [Math.sign(ax), 0]
        const dist = 7.5 + (c.chargeRatio ?? 0) * 3.5
        const stg = resolveStage(useGameStore.getState().stageId, useGameStore.getState().stageForm)
        let dx = ax * dist, dy = ay * dist
        if (dy < 0 && c.isGrounded()) dy = 0
        const t = rayStop(stg, sp, dx, dy)
        dx *= t; dy *= t
        const destX = Math.max(-(stg.blast.x - 1), Math.min(stg.blast.x - 1, sp[0] + dx))
        const destY = sp[1] + dy
        const len = Math.hypot(destX - sp[0], dy)
        const fwd = c.caster.facing[0] >= 0 ? 1 : -1
        const n = Math.max(2, Math.ceil(len / 1.3))
        c.setInvulnerable(240)
        for (let i = 0; i <= n; i++) {
          const k = i / n
          c.strike({ offset: [0, dy * k + 0.1, (destX - sp[0]) * fwd * k], radius: 1.1 })
          if (i % 2 === 0) c.fx({ kind: 'summon', model: 'bolt', pos: [sp[0] + (destX - sp[0]) * k, sp[1] + dy * k - 0.5, 0], color: '#facc15', ttl: 260, size: 0.45, dir: 1 })
        }
        c.teleport([destX, destY, 0])
        c.fx({ kind: 'ring', pos: [destX, destY, 0], color: BOLT, ttl: 320, radius: 1.8, plane: 'vertical' })
        c.fx({ kind: 'burst', pos: [destX, destY, 0], color: '#fde047', ttl: 300, count: 16, speed: 6, size: 0.16 })
        c.shake(0.3)
      },
    }
  }
  // 刳雲：刀身放出最多兩條東洋龍形狀的雲，環繞持有者（接在上特招的騰空上）
  const up = getSkill('sojo.up')
  if (up) {
    up.name = '刳雲「雲龍」騰空（雲龍護衛）'
    const prev = up.hooks?.onActive
    up.hooks = {
      ...up.hooks,
      onActive(c: SkillContext) {
        prev?.(c)
        if ((cloudUntil[c.caster.id] ?? 0) > nowMs()) return
        cloudUntil[c.caster.id] = nowMs() + 7000
        c.spawnSummon({ kind: 'cloudDragon', behavior: 'orbit', durationMs: 7000, damage: 4, kbBase: 6, kbScaling: 6, radius: 0.7, color: '#e0f2fe', offset: [1.4, 1.2, 0] })
        c.fx({ kind: 'ring', pos: [...c.caster.pos], color: '#e0f2fe', ttl: 500, radius: 2.2 })
      },
    }
  }
  // 結（Yui）：站在地面時，冰柱由近到遠「依序」冒出並逐根凍結；霧中冰柱更多更大
  const dn = getSkill('sojo.down')
  if (dn) {
    dn.name = '結（Yui）冰柱依序冒出（空中＝落雷俯衝）'
    dn.cooldownMs = 3600
    dn.applyStatus = { kind: 'freeze', ms: 1400 }
    dn.activeMs = 760
    dn.hitbox = { offset: [0, 0.1, 1.8], radius: 1.2, manual: true }
    dn.hooks = {
      onActive(c: SkillContext) { c.scratch.step = 0; c.scratch.stepT = 0; c.scratch.wet = inMist(c) },
      onTick(c: SkillContext) {
        if (c.phase !== 'active') return
        const wet = !!c.scratch.wet
        const total = wet ? 7 : 5
        c.scratch.stepT -= c.dt * 1000
        if (c.scratch.stepT > 0 || c.scratch.step >= total) return
        c.scratch.stepT = 95 // 每 95ms 冒出下一根
        const i = c.scratch.step++
        const dz = 1 + i * 0.95
        const x = c.caster.pos[0] + c.forward[0] * dz
        c.fx({ kind: 'pillar', pos: [x, groundYAt(x), 0], color: ICE, ttl: 520, radius: (wet ? 0.85 : 0.6) + i * 0.04 })
        c.fx({ kind: 'burst', pos: [x, groundYAt(x) + 0.2, 0], color: ICE, ttl: 300, count: 8, speed: 4, size: 0.12 })
        c.strike({ offset: [0, 0.3, dz], radius: wet ? 1.4 : 1.05 })
        c.shake(0.12 + i * 0.03)
      },
    }
  }
  // 降（Kou）：大量的水化為霧擾亂敵人（慢＋持續傷害）；霧中的「鳴」範圍大增、「結」冰更多
  const s2 = getSkill('sojo.s2')
  if (s2) {
    s2.name = '降（Kou）水霧領域（增幅鳴／結）'
    s2.hooks = {
      onActive(c: SkillContext) {
        const pos: Vec3 = [c.caster.pos[0] + c.forward[0] * 2.4, c.caster.pos[1], 0]
        c.spawnZone(pos, { radius: 3.6, durationMs: 6000, slowFactor: 0.7, color: '#cbd5e1', damagePerSec: 6 })
        mist.pos = pos
        mist.until = nowMs() + 6000
        c.fx({ kind: 'ring', pos, color: '#e2e8f0', ttl: 700, radius: 3.6 })
        c.fx({ kind: 'burst', pos, color: '#e2e8f0', ttl: 900, count: 30, speed: 3, size: 0.4 })
      },
    }
  }
}
