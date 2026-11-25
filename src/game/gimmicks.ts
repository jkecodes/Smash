import { MAX_DAMAGE } from './constants'
import { getMechanic } from './mechanics'
import { addFx, runtime } from './runtime'
import { gimmickPosAt, groundSegments, hasGround, resolveStage, type StageDef, type StageGimmickDef } from './stages'
import { getActiveFighterIds, useGameStore } from './store'
import type { FighterId } from './types'
import { sfx } from './audio'

export interface GimmickRuntimeState {
  t: number
  cooldowns: Record<string, number>
  pickupReady: boolean
  pickupTimer: number
  hazardPos: [number, number]
  hazardState: 'idle' | 'warn' | 'active'
  hazardTimer: number
  windDir: number
  bumpPulse: number
}

export const gimmickRuntime: GimmickRuntimeState = {
  t: 0,
  cooldowns: {},
  pickupReady: true,
  pickupTimer: 2,
  hazardPos: [0, 0.8],
  hazardState: 'idle',
  hazardTimer: 3,
  windDir: 1,
  bumpPulse: 0,
}

export function resetGimmicks() {
  gimmickRuntime.t = 0
  gimmickRuntime.cooldowns = {}
  gimmickRuntime.pickupReady = true
  gimmickRuntime.pickupTimer = 2
  gimmickRuntime.hazardPos = [0, 0.8]
  gimmickRuntime.hazardState = 'idle'
  gimmickRuntime.hazardTimer = 3
  gimmickRuntime.windDir = 1
  gimmickRuntime.bumpPulse = 0
}

function stepBumper(g: StageGimmickDef) {
  const fs = useGameStore.getState().fighters
  for (const id of getActiveFighterIds()) {
    const f = fs[id]
    if (!f?.alive || f.fsm === 'LEDGE') continue
    if ((gimmickRuntime.cooldowns[id] ?? 0) > 0) continue
    const dx = f.pos[0] - g.pos[0]
    const dy = f.pos[1] - g.pos[1]
    if (Math.hypot(dx, dy) > g.radius + 0.58) continue
    const rb = runtime.bodies[id]
    if (!rb) continue
    const v = rb.linvel()
    const vx = g.mode === 'radial' ? Math.sign(dx || 1) * g.power * 0.72 : v.x * 1.08
    rb.setLinvel({ x: vx, y: g.power, z: 0 }, true)
    // 踩中彈跳墊：完整重置二段跳、空中閃避與上B回場資源，並給短暫無敵防追打
    f.jumpsLeft = Math.max(2, f.jumpsLeft)
    f.airDodgeUsed = false
    f.upSpecialUsed = 0
    gimmickRuntime.cooldowns[id] = 0.55
    gimmickRuntime.bumpPulse = 1.0
    sfx('bumper')
    addFx({ kind: 'ring', pos: [g.pos[0], g.pos[1] + 0.1, 0], color: g.color, ttl: 340, radius: g.radius * 2.1 })
    addFx({ kind: 'burst', pos: [f.pos[0], f.pos[1], 0], color: g.color, ttl: 300, count: 14, speed: 6, size: 0.15 })
  }
}

function stepWind(g: StageGimmickDef, dt: number) {
  const interval = g.interval ?? 5
  gimmickRuntime.windDir = g.mode === 'up' ? 1 : (Math.sin((gimmickRuntime.t * Math.PI) / interval) >= 0 ? 1 : -1)
  const fs = useGameStore.getState().fighters
  for (const id of getActiveFighterIds()) {
    const f = fs[id]
    if (!f?.alive || f.fsm === 'LEDGE') continue
    if (Math.abs(f.pos[0] - g.pos[0]) > g.radius || Math.abs(f.pos[1] - g.pos[1]) > 5.4) continue
    const rb = runtime.bodies[id]
    const v = rb?.linvel()
    if (!rb || !v) continue
    if (g.mode === 'up') {
      // 上升氣流：若玩家往下壓搖桿（快速下墜）則減弱浮力以利落地，否則穩定托舉升空
      const boost = f.vel[1] < -8 ? g.power * 0.35 : g.power
      rb.setLinvel({ x: v.x, y: Math.min(10.5, v.y + boost * dt), z: 0 }, true)
    } else {
      rb.setLinvel({ x: v.x + gimmickRuntime.windDir * g.power * dt, y: v.y, z: 0 }, true)
    }
  }
}

function stepPortal(g: StageGimmickDef) {
  const posA = g.pos
  const posB = g.pos2 ?? [-g.pos[0], g.pos[1]]
  const fs = useGameStore.getState().fighters
  for (const id of getActiveFighterIds()) {
    const f = fs[id]
    if (!f?.alive || f.fsm === 'LEDGE') continue
    if ((gimmickRuntime.cooldowns[id] ?? 0) > 0) continue
    const rb = runtime.bodies[id]
    if (!rb) continue
    const dA = Math.hypot(f.pos[0] - posA[0], f.pos[1] - posA[1])
    const dB = Math.hypot(f.pos[0] - posB[0], f.pos[1] - posB[1])
    let dest: [number, number] | null = null
    let src: [number, number] | null = null
    if (dA <= g.radius + 0.45) { src = posA; dest = posB }
    else if (dB <= g.radius + 0.45) { src = posB; dest = posA }
    if (!dest || !src) continue
    const v = rb.linvel()
    rb.setTranslation({ x: dest[0], y: dest[1] + 0.3, z: 0 }, true)
    // 傳送門出口給予朝場地中心的微幅推進動量與短暫無敵，避免一出來就掉出場外或被守門偷襲
    const inDir = -Math.sign(dest[0]) || f.facing[0]
    rb.setLinvel({ x: Math.abs(v.x) > 3 ? v.x : inDir * 5.5, y: Math.max(v.y, 4.2), z: 0 }, true)
    f.pos = [dest[0], dest[1] + 0.3, 0]
    f.invulnMs = Math.max(f.invulnMs, 320)
    gimmickRuntime.cooldowns[id] = 1.6
    sfx('dodge')
    addFx({ kind: 'ring', pos: [src[0], src[1], 0], color: g.color, ttl: 340, radius: g.radius * 1.7, plane: 'vertical' })
    addFx({ kind: 'ring', pos: [dest[0], dest[1] + 0.3, 0], color: '#ffffff', ttl: 380, radius: g.radius * 1.9, plane: 'vertical' })
    addFx({ kind: 'burst', pos: [dest[0], dest[1] + 0.3, 0], color: g.color, ttl: 320, count: 14, speed: 6, size: 0.14 })
  }
}

function stepPickup(_g: StageGimmickDef, _dt: number) {
  // 已依需求移除所有地圖中的可吃／拾取型道具
  gimmickRuntime.pickupReady = false
}

function hitFighter(id: FighterId, dmg: number, srcX: number, color: string) {
  const f = useGameStore.getState().fighters[id]
  if (!f?.alive || f.fsm === 'LEDGE' || f.invulnMs > 0) return
  if ((gimmickRuntime.cooldowns[id] ?? 0) > 0) return
  const rb = runtime.bodies[id]
  if (!rb) return
  const dir = Math.sign(f.pos[0] - srcX || 1)
  // 若玩家正在舉盾防禦：可擋下場地機關傷害（只扣少量護盾並推開），提升防禦互動性
  if (f.fsm === 'SHIELD' && f.shield > 8) {
    f.shield = Math.max(2, f.shield - dmg * 1.1)
    rb.setLinvel({ x: dir * 5.5, y: 0, z: 0 }, true)
    gimmickRuntime.cooldowns[id] = 0.85
    sfx('block')
    addFx({ kind: 'ring', pos: [f.pos[0], f.pos[1], 0], color: '#38bdf8', ttl: 240, radius: 1.2, plane: 'vertical' })
    return
  }
  f.damage = Math.min(MAX_DAMAGE, f.damage + dmg)
  f.hitstunMs = 300
  f.invulnMs = 480
  f.flashMs = 150
  rb.setLinvel({ x: dir * (6.5 + f.damage * 0.055), y: 8.5 + f.damage * 0.045, z: 0 }, true)
  gimmickRuntime.cooldowns[id] = 1.0
  sfx('hit', 0.55)
  addFx({ kind: 'burst', pos: [f.pos[0], f.pos[1], 0], color, ttl: 340, count: 14, speed: 6, size: 0.16 })
}

/** 確保轟炸機關（mode === 'bomb'）落點永遠選在有實體地面的島嶼區段上，不會炸在雙島／三島之間的深淵空隙裡 */
function pickSafeGroundX(stage: StageDef, rawX: number): number {
  const clampLim = Math.max(2, stage.half.x - 1.5)
  const x = Math.max(-clampLim, Math.min(clampLim, rawX))
  if (hasGround(stage, x)) return x
  const segs = groundSegments(stage)
  let best = 0
  let bestD = 1e9
  for (const sg of segs) {
    const cx = Math.max(sg.x0 + 1.0, Math.min(sg.x1 - 1.0, x))
    const d = Math.abs(cx - x)
    if (d < bestD) { bestD = d; best = cx }
  }
  return best
}

function stepHazard(stage: StageDef, g: StageGimmickDef, dt: number) {
  const fs = useGameStore.getState().fighters
  if (g.mode === 'patrol') {
    const ampX = g.pos2?.[0] ?? 6
    const ampY = g.pos2?.[1] ?? 0
    const spd = g.interval ? (Math.PI * 2) / g.interval : 1.35
    const hx = g.pos[0] + Math.sin(gimmickRuntime.t * spd) * ampX
    const hy = g.pos[1] + Math.cos(gimmickRuntime.t * spd * 1.15) * ampY
    gimmickRuntime.hazardPos = [hx, hy]
    gimmickRuntime.hazardState = 'active'
    for (const id of getActiveFighterIds()) {
      const f = fs[id]
      if (!f?.alive) continue
      if (Math.hypot(f.pos[0] - hx, f.pos[1] - hy) <= g.radius + 0.42) {
        hitFighter(id, g.power, hx, g.color)
      }
    }
    return
  }

  if (g.mode === 'pull') {
    gimmickRuntime.hazardTimer -= dt
    if (gimmickRuntime.hazardState === 'idle') {
      gimmickRuntime.hazardPos = [...g.pos]
      if (gimmickRuntime.hazardTimer <= 0) {
        gimmickRuntime.hazardState = 'warn'
        gimmickRuntime.hazardTimer = 1.1
        addFx({ kind: 'ring', pos: [g.pos[0], g.pos[1], 0], color: g.color, ttl: 420, radius: g.radius * 0.7, plane: 'vertical' })
      }
    } else if (gimmickRuntime.hazardState === 'warn') {
      if (gimmickRuntime.hazardTimer <= 0) {
        gimmickRuntime.hazardState = 'active'
        gimmickRuntime.hazardTimer = 3.2
        sfx('zone')
        addFx({ kind: 'ring', pos: [g.pos[0], g.pos[1], 0], color: g.color, ttl: 450, radius: g.radius, plane: 'vertical' })
      }
    } else {
      for (const id of getActiveFighterIds()) {
        const f = fs[id]
        if (!f?.alive || f.fsm === 'LEDGE') continue
        const dx = g.pos[0] - f.pos[0]
        const dy = g.pos[1] - f.pos[1]
        const dist = Math.hypot(dx, dy)
        if (dist > g.radius) continue
        const rb = runtime.bodies[id]
        const v = rb?.linvel()
        if (rb && v && dist > 0.4) {
          rb.setLinvel({ x: v.x + (dx / dist) * g.power * dt, y: v.y + (dy / dist) * g.power * 0.45 * dt, z: 0 }, true)
        }
        if (dist < 1.35 && f.invulnMs <= 0 && f.fsm !== 'SHIELD') {
          f.damage = Math.min(MAX_DAMAGE, f.damage + 4.5 * dt)
          f.flashMs = Math.max(f.flashMs, 50)
        }
      }
      if (gimmickRuntime.hazardTimer <= 0) {
        // 引力結束瞬間向外爆發一道震波脈衝，推開被吸在核心的角色
        addFx({ kind: 'ring', pos: [g.pos[0], g.pos[1], 0], color: '#ffffff', ttl: 340, radius: 2.6, plane: 'vertical' })
        addFx({ kind: 'burst', pos: [g.pos[0], g.pos[1], 0], color: g.color, ttl: 360, count: 16, speed: 7, size: 0.16 })
        for (const id of getActiveFighterIds()) {
          const f = fs[id]
          if (f?.alive && Math.hypot(f.pos[0] - g.pos[0], f.pos[1] - g.pos[1]) <= 2.4) {
            hitFighter(id, Math.round(g.power * 0.55), g.pos[0], g.color)
          }
        }
        gimmickRuntime.hazardState = 'idle'
        gimmickRuntime.hazardTimer = g.interval ?? 5
      }
    }
    return
  }

  // mode === 'bomb'
  gimmickRuntime.hazardTimer -= dt
  if (gimmickRuntime.hazardState === 'idle') {
    if (gimmickRuntime.hazardTimer <= 0) {
      const rawX = (Math.sin(gimmickRuntime.t * 3.7) * 0.72) * stage.half.x
      const rx = pickSafeGroundX(stage, rawX)
      gimmickRuntime.hazardPos = [rx, g.pos[1]]
      gimmickRuntime.hazardState = 'warn'
      gimmickRuntime.hazardTimer = 1.45
    }
  } else if (gimmickRuntime.hazardState === 'warn') {
    if (gimmickRuntime.hazardTimer <= 0) {
      gimmickRuntime.hazardState = 'active'
      gimmickRuntime.hazardTimer = 0.28
      const [hx, hy] = gimmickRuntime.hazardPos
      runtime.shake = Math.max(runtime.shake, 0.32)
      sfx('boom')
      addFx({ kind: 'pillar', pos: [hx, hy - 0.4, 0], color: g.color, ttl: 340, radius: g.radius * 0.65 })
      addFx({ kind: 'ring', pos: [hx, hy, 0], color: g.color, ttl: 380, radius: g.radius * 1.5, plane: 'vertical' })
      addFx({ kind: 'burst', pos: [hx, hy, 0], color: g.color, ttl: 420, count: 22, speed: 8, size: 0.2 })
      for (const id of getActiveFighterIds()) {
        const f = fs[id]
        if (!f?.alive) continue
        if (Math.hypot(f.pos[0] - hx, f.pos[1] - hy) <= g.radius + 0.55) {
          hitFighter(id, g.power, hx, g.color)
        }
      }
    }
  } else if (gimmickRuntime.hazardTimer <= 0) {
    gimmickRuntime.hazardState = 'idle'
    gimmickRuntime.hazardTimer = g.interval ?? 4.2
  }
}

export function stepGimmicks(dt: number) {
  const s = useGameStore.getState()
  const stage = resolveStage(s.stageId, s.stageForm)
  const g = stage.gimmick
  if (!g) return

  gimmickRuntime.t += dt
  if (gimmickRuntime.bumpPulse > 0) gimmickRuntime.bumpPulse = Math.max(0, gimmickRuntime.bumpPulse - dt * 3.5)
  for (const k of Object.keys(gimmickRuntime.cooldowns)) {
    gimmickRuntime.cooldowns[k] = Math.max(0, gimmickRuntime.cooldowns[k] - dt)
  }

  switch (g.kind) {
    case 'bumper': stepBumper({ ...g, pos: gimmickPosAt(stage, g, runtime.stageTime) }); break
    case 'wind': stepWind(g, dt); break
    case 'portal': stepPortal(g); break
    case 'pickup': stepPickup({ ...g, pos: gimmickPosAt(stage, g, runtime.stageTime) }, dt); break
    case 'hazard': stepHazard(stage, g, dt); break
  }
}
