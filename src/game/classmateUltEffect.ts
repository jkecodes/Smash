import { addFx, addProjectile, addZone, runtime } from './runtime'
import { resolveStage } from './stages'
import { isAlly, useGameStore } from './store'
import type { ClassmateStyle, FighterId, SkillDef, Vec3 } from './types'

/**
 * 薰子（桔梗五閨蜜）＆ 凜太郎（千鳥三死黨）大招專用「純演出＋聯手協攻效果」系統：
 *  · 同學們不是可受擊／可打飛的 Summon，也不會在平常戰鬥出現
 *  · 只有在大招啟動期間衝入場內、多段聯手放招（遠距／突進／治療領域／聯合總攻），大招結束即華麗退場！
 */
export interface ClassmateUltActor {
  style: ClassmateStyle
  color: string
  pos: Vec3
  dir: number
  running: boolean
  attacking: boolean
  /** 站位偏移（相對於主攻目標或施術者） */
  lane: number
}

export interface ClassmateUltBurst {
  id: number
  owner: FighterId
  kind: 'rintaro' | 'kaoruko'
  sourceDef: SkillDef
  elapsedMs: number
  durationMs: number
  waveIdx: number
  actors: ClassmateUltActor[]
}

export const activeClassmateUltBursts: ClassmateUltBurst[] = []
let nextBurstId = 1

const RINTARO_SQUAD: { style: ClassmateStyle; color: string; lane: number }[] = [
  { style: 'saku', color: '#38bdf8', lane: -2.4 },
  { style: 'shohei', color: '#dc2626', lane: 0 },
  { style: 'ayato', color: '#4ade80', lane: 2.4 },
]

const KAORUKO_SQUAD: { style: ClassmateStyle; color: string; lane: number }[] = [
  { style: 'subaru', color: '#e2e8f0', lane: -3.2 },
  { style: 'madoka', color: '#f472b6', lane: -1.6 },
  { style: 'ayu', color: '#c084fc', lane: 0 },
  { style: 'chisa', color: '#fbbf24', lane: 1.6 },
  { style: 'suzuka', color: '#34d399', lane: 3.2 },
]

function nearestEnemyOf(owner: FighterId) {
  const s = useGameStore.getState()
  const me = s.fighters[owner]
  if (!me) return null
  let best = null
  let bestD = Infinity
  for (const f of Object.values(s.fighters)) {
    if (!f?.alive || f.id === owner || isAlly(owner, f.id)) continue
    const d = Math.hypot(f.pos[0] - me.pos[0], f.pos[1] - me.pos[1])
    if (d < bestD) { bestD = d; best = f }
  }
  return best
}

function bumpFxVersion() {
  useGameStore.setState((s) => ({ fxVersion: s.fxVersion + 1 }))
}

export function startClassmateUltAssist(owner: FighterId, kind: 'rintaro' | 'kaoruko', sourceDef: SkillDef) {
  const s = useGameStore.getState()
  const ownerF = s.fighters[owner]
  if (!ownerF) return
  for (let i = activeClassmateUltBursts.length - 1; i >= 0; i--) {
    if (activeClassmateUltBursts[i].owner === owner) activeClassmateUltBursts.splice(i, 1)
  }
  const squad = (kind === 'rintaro' ? RINTARO_SQUAD : KAORUKO_SQUAD).filter(
    (m) => !runtime.summons.some((su) => su.owner === owner && su.kind === 'classmate' && su.style === m.style),
  )
  if (squad.length === 0) return
  const ox = ownerF.pos[0]
  const oy = Math.max(0, ownerF.pos[1])
  const facing = ownerF.facing[0] || 1
  const actors: ClassmateUltActor[] = squad.map((m) => ({
    style: m.style,
    color: m.color,
    pos: [ox + m.lane * 0.75, oy + 0.52, 0],
    dir: facing,
    running: true,
    attacking: false,
    lane: m.lane,
  }))
  activeClassmateUltBursts.push({
    id: nextBurstId++,
    owner,
    kind,
    sourceDef,
    elapsedMs: 0,
    durationMs: 1650,
    waveIdx: 0,
    actors,
  })
  bumpFxVersion()
}

export function endClassmateUltAssist(owner: FighterId) {
  let removed = false
  for (let i = activeClassmateUltBursts.length - 1; i >= 0; i--) {
    const b = activeClassmateUltBursts[i]
    if (b.owner !== owner) continue
    for (const a of b.actors) {
      addFx({ kind: 'burst', pos: [...a.pos], color: a.color, ttl: 260, count: 10, speed: 5.5, size: 0.14 })
    }
    activeClassmateUltBursts.splice(i, 1)
    removed = true
  }
  if (removed) bumpFxVersion()
}

export function clearClassmateUltAssists() {
  if (activeClassmateUltBursts.length === 0) return
  activeClassmateUltBursts.length = 0
  bumpFxVersion()
}

export function stepClassmateUltAssists(dt: number) {
  if (activeClassmateUltBursts.length === 0) return
  const s = useGameStore.getState()
  const stage = resolveStage(s.stageId, s.stageForm)
  const clampX = (x: number) => Math.max(-stage.half.x + 0.6, Math.min(stage.half.x - 0.6, x))
  const dtMs = dt * 1000

  for (let i = activeClassmateUltBursts.length - 1; i >= 0; i--) {
    const b = activeClassmateUltBursts[i]
    const owner = s.fighters[b.owner]
    b.elapsedMs += dtMs
    if (!owner?.alive || !owner.skill?.def.requiresUlt || b.elapsedMs >= b.durationMs) {
      for (const a of b.actors) {
        addFx({ kind: 'burst', pos: [...a.pos], color: a.color, ttl: 280, count: 10, speed: 5.5, size: 0.14 })
      }
      activeClassmateUltBursts.splice(i, 1)
      bumpFxVersion()
      continue
    }

    const tgt = nearestEnemyOf(b.owner)
    const centerX = tgt ? tgt.pos[0] : owner.pos[0] + (owner.facing[0] || 1) * 3.5
    const centerY = tgt ? Math.max(0.55, tgt.pos[1] + 0.52) : Math.max(0.55, owner.pos[1] + 0.52)
    const sec = b.elapsedMs / 1000

    // 讓每位同學沿場地快速包夾跑動並擺出聯手出招姿態
    b.actors.forEach((a, idx) => {
      const orbitOffset = Math.sin(sec * 4.2 + idx * 1.45) * 1.35
      const goalX = clampX(centerX + a.lane + orbitOffset)
      const goalY = centerY + (idx % 2 === 0 ? 0.15 : 0.75) * Math.abs(Math.sin(sec * 5 + idx))
      const dx = goalX - a.pos[0]
      const dy = goalY - a.pos[1]
      a.pos[0] += dx * Math.min(1, dt * 8.5)
      a.pos[1] += dy * Math.min(1, dt * 8.5)
      a.dir = (tgt ? tgt.pos[0] - a.pos[0] : owner.facing[0]) >= 0 ? 1 : -1
      a.running = Math.abs(dx) > 0.25
      a.attacking = Math.sin(sec * 9 + idx) > 0.15
    })

    // 分波觸發原作聯手特效與投射物（無召喚實體、純大招技能傷害）
    const waveTimes = b.kind === 'rintaro'
      ? [160, 480, 820, 1180, 1480]
      : [140, 420, 700, 980, 1260, 1500]

    while (b.waveIdx < waveTimes.length && b.elapsedMs >= waveTimes[b.waveIdx]) {
      const w = b.waveIdx
      b.waveIdx++
      const actor = b.actors[w % b.actors.length]
      const dirX = tgt && tgt.pos[0] >= actor.pos[0] ? 1 : -1
      const isFinal = w === waveTimes.length - 1
      const dmg = isFinal ? 9.5 : 5.2
      const kbBase = isFinal ? 19 : 11
      const kbScaling = isFinal ? 16 : 9

      const src = {
        def: {
          ...b.sourceDef,
          damage: dmg,
          knockback: { dir: [0, 0.58, 1] as [number, number, number], base: kbBase, scaling: kbScaling, radial: true, hitstunMs: 420 },
        },
        hitSet: new Set<FighterId>(),
        dmgMult: 1,
        kbMult: 1,
      }

      if (b.kind === 'rintaro') {
        if (actor.style === 'saku') {
          for (const vy of [-1.8, 0, 1.8]) {
            addProjectile({
              owner: b.owner, pos: [actor.pos[0] + dirX * 0.5, actor.pos[1] + 0.25, 0],
              vel: [dirX * 24, vy, 0], radius: 0.36, ttlMs: 850, pierce: true, color: '#38bdf8', maxRange: 18, source: { ...src, hitSet: new Set() },
            })
          }
        } else if (actor.style === 'shohei') {
          addProjectile({
            owner: b.owner, pos: [actor.pos[0] + dirX * 0.5, actor.pos[1] + 0.4, 0],
            vel: [dirX * 16, 6.2, 0], radius: 0.52, ttlMs: 1100, pierce: false, gravity: -15, explodeRadius: 2.3, color: '#f59e0b', source: { ...src, hitSet: new Set() },
          })
        } else {
          addProjectile({
            owner: b.owner, pos: [actor.pos[0] + dirX * 0.4, actor.pos[1] + 0.25, 0],
            vel: [dirX * 22, 0.5, 0], radius: 0.55, ttlMs: 750, pierce: false, homing: 4.5, explodeRadius: 2.0, color: '#4ade80', source: { ...src, hitSet: new Set() },
          })
        }
      } else {
        if (actor.style === 'chisa' || actor.style === 'madoka') {
          for (const vy of [-1.5, 1.5]) {
            addProjectile({
              owner: b.owner, pos: [actor.pos[0] + dirX * 0.5, actor.pos[1] + 0.3, 0],
              vel: [dirX * 22, vy, 0], radius: 0.42, ttlMs: 900, pierce: actor.style === 'chisa', explodeRadius: actor.style === 'madoka' ? 2.0 : 0, color: actor.color, maxRange: 16, source: { ...src, hitSet: new Set() },
            })
          }
        } else if (actor.style === 'ayu') {
          addZone(b.owner, [clampX(centerX), Math.max(0, centerY - 0.5), 0], {
            radius: 2.8, durationMs: 1600, slowFactor: 0.4, color: '#c084fc', damagePerSec: 6, pull: 11,
          })
        } else {
          addProjectile({
            owner: b.owner, pos: [actor.pos[0] + dirX * 0.45, actor.pos[1] + 0.3, 0],
            vel: [dirX * 19, 2.2, 0], radius: 0.54, ttlMs: 900, pierce: false, homing: 4.2, explodeRadius: 2.1, color: actor.color, source: { ...src, hitSet: new Set() },
          })
        }
      }
      addFx({ kind: 'slash', pos: [actor.pos[0] + dirX * 0.55, actor.pos[1] + 0.2, 0], yaw: dirX >= 0 ? Math.PI / 2 : -Math.PI / 2, plane: 'vertical', color: actor.color, ttl: 240, radius: isFinal ? 2.4 : 1.7 })
      addFx({ kind: 'ring', pos: [...actor.pos], color: actor.color, ttl: 280, radius: isFinal ? 2.6 : 1.5, plane: 'vertical' })

      if (isFinal) {
        // 最終合體一擊：主角與全部同學同時爆發草莓蛋糕花雨／四天王大衝擊
        for (const all of b.actors) {
          addFx({ kind: 'burst', pos: [...all.pos], color: all.color, ttl: 420, count: 14, speed: 8.5, size: 0.18 })
        }
        addFx({ kind: 'pillar', pos: [clampX(centerX), Math.max(0, centerY - 0.6), 0], color: b.kind === 'rintaro' ? '#fda4af' : '#f472b6', ttl: 480, radius: 2.2 })
      }
    }
  }
}
