import { BLAST, PLATFORM_THICKNESS } from './constants'
import { groundSegments, slopeAt, type StageDef } from './stages'
import type { FighterId } from './types'

const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v))

/** 出生／復活點用的場地輔助函式：把 x 挪回有實體地面的區段、算出不會卡進平台或斜坡的安全高度 */
export function makeSpawnHelpers(stage: StageDef, charScale: number) {
  // 建築物屋頂場地：地面中間有缺口，出生／復活點不能落在缺口上，要挪到最近的屋頂區段內（確保下方有實體地面）
  const onRoof = (x: number): number => {
    const segs = groundSegments(stage)
    if (segs.length <= 1 || segs.some((g) => x >= g.x0 + 0.8 && x <= g.x1 - 0.8)) return x
    let best = x, bd = 1e9
    for (const g of segs) { const cx = clamp(x, g.x0 + 0.9, g.x1 - 0.9); const d = Math.abs(cx - x); if (d < bd) { bd = d; best = cx } }
    return best
  }
  // 防穿模高度解析：把「角色本體（依身高縮放）＋ 懸浮重生圓盤（半徑 1.15、底部 -0.66）」整體包進安全淨空框，多輪掃描避開所有層板／斜坡／實心方塊
  const resolveClearY = (x: number, baseY: number, isFirst: boolean): number => {
    const halfW = isFirst ? 0.75 : 1.45
    const footClear = isFirst ? 0.75 : 0.95
    const headClear = Math.max(1.2, 1.55 * charScale)
    const maxSafeY = (stage.blast?.maxY ?? BLAST.maxY) - 2.2
    let y = baseY
    for (let pass = 0; pass < 6; pass++) {
      let changed = false
      const sl = slopeAt(stage.slopes, x, halfW)
      if (sl && y - footClear < sl.y + 0.15 && y + headClear > -0.15) {
        y = Math.max(y, sl.y + footClear + 0.2)
        changed = true
      }
      for (const so of stage.solids ?? []) {
        if (Math.abs(x - so.x) <= so.w / 2 + halfW && y - footClear < so.y + so.h + 0.15 && y + headClear > so.y - 0.15) {
          y = Math.max(y, so.y + so.h + footClear + 0.2)
          changed = true
        }
      }
      for (const p of stage.platforms) {
        const ax = p.move?.ampX ?? 0
        const ay = p.move?.ampY ?? 0
        const tl = Math.abs(p.tilt ?? 0) * p.w / 2
        const pTop = p.y + ay + tl
        const pBot = p.y - ay - tl - PLATFORM_THICKNESS
        if (Math.abs(x - p.x) <= p.w / 2 + ax + halfW && y - footClear < pTop + 0.15 && y + headClear > pBot - 0.15) {
          y = Math.max(y, pTop + footClear + 0.25)
          changed = true
        }
      }
      if (!changed) break
    }
    return Math.min(y, maxSafeY)
  }
  const blocked = (x: number) => {
    let t = 0
    const s2 = slopeAt(stage.slopes, x, 0.6); if (s2) t = Math.max(t, s2.y)
    for (const so of stage.solids ?? []) if (Math.abs(x - so.x) <= so.w / 2 + 0.6) t = Math.max(t, so.y + so.h)
    const y0 = 1 + t
    return stage.platforms.some((p) => {
      const ay = p.move?.ampY ?? 0, ax = p.move?.ampX ?? 0, tl = Math.abs(p.tilt ?? 0) * p.w / 2
      return Math.abs(x - p.x) <= p.w / 2 + ax + 0.7 && p.y + ay + tl + PLATFORM_THICKNESS > y0 - 0.9 && p.y - ay - tl < y0 + 1.1
    })
  }
  return { onRoof, resolveClearY, blocked }
}

type StageAnchor = { x: number; y: number; facing: 1 | -1; onPlatform?: boolean }

/** 開局出生點：依場地、參戰人數、組隊狀況算出某位玩家的 x／y／面向（sim 與距離檢查腳本共用同一份） */
function rawSpawnPoint(
  stage: StageDef,
  active: FighterId[],
  selfId: FighterId,
  charScale: number,
  teamMode: boolean,
  teams: Partial<Record<FighterId, number>>,
): { x: number; y: number; facing: 1 | -1; onPlatform: boolean } {
  const { onRoof, resolveClearY, blocked } = makeSpawnHelpers(stage, charScale)
  const idx = Math.max(0, active.indexOf(selfId))
  // 開局標準 8 出生錨點（對稱內外分層／多平台舞台左右浮板優先＋團隊戰同邊對峙＋3人均衡三角陣型）
  const maxRx = Math.max(2.2, stage.half.x - 1.0)
  const midX = Math.min(2.6, maxRx * 0.28)
  const innerX = Math.min(4.8, maxRx * 0.52)
  const outerX = Math.min(7.4, maxRx * 0.76)
  const farX = Math.min(9.8, maxRx * 0.95)
  const sp = stage.spawnX as Partial<Record<FighterId, number>> | undefined
  const leftPlat = stage.platforms.find((p) => !p.move && p.x <= -2.0 && p.y >= 1.5 && p.y <= 4.5 && p.w >= 2.2)
  const rightPlat = stage.platforms.find((p) => !p.move && p.x >= 2.0 && p.y >= 1.5 && p.y <= 4.5 && p.w >= 2.2)
  const customSpawns = active.length <= 2 && sp && (sp.p1 !== undefined || sp.p2 !== undefined)
  const anchors: StageAnchor[] = leftPlat && rightPlat
    ? [
      { x: leftPlat.x, y: leftPlat.y + 0.92, facing: 1, onPlatform: true },
      { x: rightPlat.x, y: rightPlat.y + 0.92, facing: -1, onPlatform: true },
      { x: -midX, y: 1, facing: 1 },
      { x: midX, y: 1, facing: -1 },
      { x: -outerX, y: 1, facing: 1 },
      { x: outerX, y: 1, facing: -1 },
      { x: -farX, y: 1, facing: 1 },
      { x: farX, y: 1, facing: -1 },
    ]
    : [
      { x: customSpawns ? (sp!.p1 ?? -innerX) : -innerX, y: 1, facing: 1 },
      { x: customSpawns ? (sp!.p2 ?? innerX) : innerX, y: 1, facing: -1 },
      { x: -outerX, y: 1, facing: 1 },
      { x: outerX, y: 1, facing: -1 },
      { x: -midX, y: 1, facing: 1 },
      { x: midX, y: 1, facing: -1 },
      { x: -farX, y: 1, facing: 1 },
      { x: farX, y: 1, facing: -1 },
    ]
  let chosen: StageAnchor = anchors[idx % anchors.length]
  if (teamMode) {
    const leftSlots = anchors.filter((a) => a.facing === 1)
    const rightSlots = anchors.filter((a) => a.facing === -1)
    const isLeftTeam = (aid: FighterId) => (teams[aid] ?? 0) % 2 === 0
    const sameSide = active.filter((aid) => isLeftTeam(aid) === isLeftTeam(selfId))
    const sideIdx = Math.max(0, sameSide.indexOf(selfId))
    const pool = isLeftTeam(selfId) ? leftSlots : rightSlots
    chosen = pool[sideIdx % pool.length]
  } else if (active.length === 3) {
    chosen = idx === 0 ? anchors[0] : idx === 1 ? { x: 0, y: 1, facing: 1 } : anchors[1]
  }
  let rx = chosen.onPlatform ? chosen.x : onRoof(clamp(chosen.x, -maxRx, maxRx))
  if (!chosen.onPlatform) {
    if (blocked(rx)) {
      const lim = Math.max(2, stage.half.x - 1.2)
      for (const d of [1, -1, 2, -2, 3, -3, 4, -4, 5, -5, 6, -6].map((k) => k * 0.8)) {
        const nx = clamp(rx + d, -lim, lim)
        if (!blocked(nx)) { rx = nx; break }
      }
    }
    if (blocked(rx)) {
      const lim = Math.max(2, stage.half.x - 1.2)
      for (const d of [1, -1, 2, -2, 3, -3, 4, -4, 5, -5, 6, -6].map((k) => k * 0.8)) {
        const nx = onRoof(clamp(rx + d, -lim, lim))
        if (!blocked(nx)) { rx = nx; break }
      }
    }
  }
  const ry = resolveClearY(rx, chosen.y, true)
  const facing: 1 | -1 = rx < -0.05 ? 1 : rx > 0.05 ? -1 : chosen.facing
  return { x: rx, y: ry, facing, onPlatform: !!chosen.onPlatform }
}

/** 兩位玩家出生點至少要隔多遠（角色比較大隻就拉開一點） */
export const SPAWN_MIN_GAP = 2.6

/**
 * 開局所有人的出生點：先照錨點排好，再把靠太近的左右推開（站在浮板上的不動、只推地面的），
 * 推完仍然要站在有地面的位置、不會卡進平台或斜坡。
 */
export function firstSpawnPoints(
  stage: StageDef,
  active: FighterId[],
  scales: Partial<Record<FighterId, number>>,
  teamMode: boolean,
  teams: Partial<Record<FighterId, number>>,
): Record<string, { x: number; y: number; facing: 1 | -1 }> {
  const out: Record<string, { x: number; y: number; facing: 1 | -1 }> = {}
  const raw: Record<string, ReturnType<typeof rawSpawnPoint>> = {}
  for (const id of active) raw[id] = rawSpawnPoint(stage, active, id, scales[id] ?? 1, teamMode, teams)
  const lim = Math.max(2, stage.half.x - 1.2)
  const gapOf = (a: FighterId, b: FighterId) => SPAWN_MIN_GAP * Math.max(1, ((scales[a] ?? 1) + (scales[b] ?? 1)) / 2)
  // 站在浮板上的（高度明顯高於地面且錨點就是浮板）先定下來，其餘的依序找「離原本位置最近、又跟已站好的人隔夠遠」的位置
  const order = [...active].sort((a, b) => (raw[b].onPlatform ? 1 : 0) - (raw[a].onPlatform ? 1 : 0))
  const placed: FighterId[] = []
  for (const id of order) {
    const r = raw[id]
    if (r.onPlatform) { out[id] = { x: r.x, y: r.y, facing: r.facing }; placed.push(id); continue }
    const { onRoof, resolveClearY, blocked } = makeSpawnHelpers(stage, scales[id] ?? 1)
    let best = { x: r.x, y: r.y, cost: Infinity }
    for (let k = 0; k <= 60; k++) {
      for (const sgn of k === 0 ? [1] : [1, -1]) {
        const off = k * 0.4 * sgn
        const x = clamp(r.x + off, -lim, lim)
        if (Math.abs(onRoof(x) - x) > 0.01) continue // 落在屋頂缺口上
        const y = k === 0 ? r.y : resolveClearY(x, 1, true)
        let slack = Infinity
        for (const o of placed) slack = Math.min(slack, Math.hypot(x - out[o].x, y - out[o].y) - gapOf(id, o))
        const cost = (slack >= 0 ? 0 : 1000 - slack * 100) + Math.abs(x - r.x) + (blocked(x) && k > 0 ? 6 : 0)
        if (cost < best.cost) best = { x, y, cost }
      }
    }
    out[id] = { x: best.x, y: best.y, facing: best.x < -0.05 ? 1 : best.x > 0.05 ? -1 : r.facing }
    placed.push(id)
  }
  return out
}

/** 單一玩家的開局出生點（sim 用） */
export function firstSpawnPoint(
  stage: StageDef,
  active: FighterId[],
  selfId: FighterId,
  scales: Partial<Record<FighterId, number>>,
  teamMode: boolean,
  teams: Partial<Record<FighterId, number>>,
): { x: number; y: number; facing: 1 | -1 } {
  return firstSpawnPoints(stage, active, scales, teamMode, teams)[selfId]
}
