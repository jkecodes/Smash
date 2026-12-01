import type { CharacterId, FighterId } from '../types'
import { getUltimateStoryboard, type StoryboardShot } from './UltimateStoryboardManifest'

/** 非大招主體角色的時間倍率預設值（0.08 = 極慢動作；設為 0 即完全暫停） */
export const OTHERS_TIME_SCALE_DEFAULT = 0.08

/** 原場地大招技能長度低於此值（ms）時只演兩鏡（第一鏡＋最後一鏡） */
export const SHORT_ULT_TWO_SHOT_MS = 1800

/**
 * 彈幕排除名單（31 名）：大招為滿畫面射出／落下大量彈體，需維持全場視角與正常節奏
 */
export const DANMAKU_EXCLUDED_CHARS: ReadonlySet<CharacterId> = new Set<CharacterId>([
  'mario', 'invader', 'ufo', 'diddy', 'pong', 'paddle', 'vaus',
  'reimu', 'marisa', 'kong', 'omnom', 'omnelle', 'arisa', 'nona',
  'klee', 'march7th', 'lumine', 'rapi', 'anis', 'neon', 'takina',
  'joseph', 'akira', 'chatgpt', 'sbBastion', 'mahjong',
  'teto', 'tetro', 'mino', 'duo', 'chess',
])

export function isCinematicUltChar(charId: CharacterId): boolean {
  return !DANMAKU_EXCLUDED_CHARS.has(charId)
}

export type UltTimelinePhase = 'IDLE' | 'CUTIN' | 'STUDIO' | 'LIVE_OVERDRIVE' | 'EXIT_BLEND'

export interface UltClockNetEvent {
  kind: 'ultClock'
  op: 'start' | 'launch' | 'end'
  charId?: CharacterId
  casterId?: FighterId
  victimIds?: FighterId[]
  isIsolatedStudio?: boolean
  cutinMs?: number
  mainDurationMs?: number
  targetId?: FighterId
}

export interface ActiveShotInfoOut {
  shotIdx: number
  shotT01: number
  shotDurationSec: number
  shotElapsedSec: number
  isFinalShot: boolean
  totalElapsedSec: number
  shot: StoryboardShot | null
}

/**
 * 大招統一時間軸與慢動作／凍結協調器（Zero-Allocation Pause-Aware Single Clock）：
 * - 驅動 CUTIN (1100ms) -> STUDIO | LIVE_OVERDRIVE -> EXIT_BLEND (380ms) -> IDLE
 * - 涵蓋全部 125 名電影級大招角色（28 攝影棚 + 12 衝撞 + ~85 非彈幕範圍型），排除 31 名彈幕角
 * - 大招期間：施放者與已被擊飛的目標維持 1.0x，其餘角色與背景機關降至 `othersTimeScale` (0.08x)
 */
export class UltTimelineClock {
  public phase: UltTimelinePhase = 'IDLE'
  public charId: CharacterId | null = null
  public casterId: FighterId | null = null
  public readonly victimIds: FighterId[] = []
  public readonly launchedIds = new Set<FighterId>()
  public isIsolatedStudio = false
  public othersTimeScale = OTHERS_TIME_SCALE_DEFAULT

  private startedAtMs = 0
  private phaseStartedAtMs = 0
  private cutinMs = 1100
  private mainDurationMs = 4500
  private readonly exitBlendMs = 380
  private lastTickMs = 0

  public start(opts: {
    charId: CharacterId
    casterId: FighterId | null
    victimIds?: readonly FighterId[]
    isIsolatedStudio: boolean
    cutinMs?: number
    mainDurationMs?: number
    now?: number
  }): void {
    const now = opts.now ?? (typeof performance !== 'undefined' ? performance.now() : Date.now())
    const sb = getUltimateStoryboard(opts.charId)
    this.charId = opts.charId
    this.casterId = opts.casterId
    this.victimIds.length = 0
    if (opts.victimIds) {
      for (let i = 0; i < opts.victimIds.length; i++) {
        this.victimIds.push(opts.victimIds[i])
      }
    }
    this.launchedIds.clear()
    this.isIsolatedStudio = opts.isIsolatedStudio
    this.cutinMs = Math.max(0, opts.cutinMs ?? 1100)
    this.mainDurationMs = Math.max(800, opts.mainDurationMs ?? sb?.totalDurationMs ?? 4500)
    this.startedAtMs = now
    this.phaseStartedAtMs = now
    this.lastTickMs = now
    this.phase = this.cutinMs > 0 ? 'CUTIN' : (opts.isIsolatedStudio ? 'STUDIO' : 'LIVE_OVERDRIVE')
  }

  public update(now = (typeof performance !== 'undefined' ? performance.now() : Date.now()), isPaused = false): UltTimelinePhase {
    if (this.phase === 'IDLE') {
      this.lastTickMs = now
      return 'IDLE'
    }
    const prev = this.lastTickMs > 0 ? this.lastTickMs : now
    const rawDelta = Math.max(0, now - prev)
    this.lastTickMs = now

    if (isPaused) {
      this.startedAtMs += rawDelta
      this.phaseStartedAtMs += rawDelta
      return this.phase
    }

    const elapsedInPhase = Math.max(0, now - this.phaseStartedAtMs)
    if (this.phase === 'CUTIN' && elapsedInPhase >= this.cutinMs) {
      this.phase = this.isIsolatedStudio ? 'STUDIO' : 'LIVE_OVERDRIVE'
      this.phaseStartedAtMs = now
    } else if ((this.phase === 'STUDIO' || this.phase === 'LIVE_OVERDRIVE') && elapsedInPhase >= this.mainDurationMs) {
      this.phase = 'EXIT_BLEND'
      this.phaseStartedAtMs = now
    } else if (this.phase === 'EXIT_BLEND' && elapsedInPhase >= this.exitBlendMs) {
      this.reset()
    }
    return this.phase
  }

  /** 暫停期間 performance.now() 仍在走：恢復時把所有時間點往後平移，避免一恢復就跳到後面的階段 */
  public shiftPause(deltaMs: number): void {
    if (this.phase === 'IDLE' || !(deltaMs > 0)) return
    this.startedAtMs += deltaMs
    this.phaseStartedAtMs += deltaMs
    if (this.lastTickMs > 0) this.lastTickMs += deltaMs
  }

  public markHitLaunched(fighterId: FighterId): void {
    this.launchedIds.add(fighterId)
  }

  public endEarly(now = (typeof performance !== 'undefined' ? performance.now() : Date.now())): void {
    if (this.phase === 'CUTIN' || this.phase === 'STUDIO' || this.phase === 'LIVE_OVERDRIVE') {
      this.phase = 'EXIT_BLEND'
      this.phaseStartedAtMs = now
      this.lastTickMs = now
    }
  }

  public reset(): void {
    this.phase = 'IDLE'
    this.charId = null
    this.casterId = null
    this.victimIds.length = 0
    this.launchedIds.clear()
    this.isIsolatedStudio = false
    this.startedAtMs = 0
    this.phaseStartedAtMs = 0
    this.lastTickMs = 0
  }

  public isActiveCinematic(now = (typeof performance !== 'undefined' ? performance.now() : Date.now())): boolean {
    if (this.phase !== 'CUTIN' && this.phase !== 'STUDIO' && this.phase !== 'LIVE_OVERDRIVE') return false
    void now
    return !!this.charId && isCinematicUltChar(this.charId)
  }

  public isCinematicLiveCameraActive(now = (typeof performance !== 'undefined' ? performance.now() : Date.now())): boolean {
    if (this.phase !== 'LIVE_OVERDRIVE' || this.isIsolatedStudio) return false
    void now
    return !!this.charId && isCinematicUltChar(this.charId)
  }

  public getFighterTimeScale(
    fighterId: FighterId,
    now = (typeof performance !== 'undefined' ? performance.now() : Date.now()),
    isPaused = false,
  ): number {
    if (isPaused) return 0
    if (!this.isActiveCinematic(now)) return 1
    if (fighterId === this.casterId) return 1
    if (this.launchedIds.has(fighterId)) return 1
    return this.othersTimeScale
  }

  public getWorldTimeScale(
    now = (typeof performance !== 'undefined' ? performance.now() : Date.now()),
    isPaused = false,
  ): number {
    if (isPaused) return 0
    if (!this.isActiveCinematic(now)) return 1
    return this.othersTimeScale
  }

  public getActiveShotInfo(
    now: number,
    out: ActiveShotInfoOut,
  ): boolean {
    if (!this.charId || (this.phase !== 'STUDIO' && this.phase !== 'LIVE_OVERDRIVE')) {
      out.shotIdx = -1
      out.shotT01 = 0
      out.shotDurationSec = 1
      out.shotElapsedSec = 0
      out.isFinalShot = false
      out.totalElapsedSec = 0
      out.shot = null
      return false
    }
    const sb = getUltimateStoryboard(this.charId)
    if (!sb || sb.shots.length === 0) {
      out.shot = null
      return false
    }
    const rawElapsedMs = Math.max(0, now - this.phaseStartedAtMs)

    // 技能太短（原場地大招壓縮後不到 SHORT_ULT_TWO_SHOT_MS）：只演第一鏡與最後一鏡，避免三鏡閃得太快；
    // 最後一鏡保留，退場接力條件才會成立
    const nShots = sb.shots.length
    if (!this.isIsolatedStudio && nShots > 2 && this.mainDurationMs < SHORT_ULT_TWO_SHOT_MS) {
      const first = sb.shots[0]!
      const last = sb.shots[nShots - 1]!
      const firstSpan = Math.max(120, first.endMs - first.startMs)
      const lastSpan = Math.max(120, last.endMs - last.startMs)
      const vScale = (firstSpan + lastSpan) / Math.max(1, this.mainDurationMs)
      const vElapsed = Math.min(firstSpan + lastSpan, rawElapsedMs * vScale)
      const inFirst = vElapsed < firstSpan
      const sh = inFirst ? first : last
      const span = inFirst ? firstSpan : lastSpan
      const local = inFirst ? vElapsed : vElapsed - firstSpan
      out.shotIdx = inFirst ? 0 : nShots - 1
      out.shotElapsedSec = Math.max(0, local / 1000 / vScale)
      out.shotDurationSec = span / 1000 / vScale
      out.shotT01 = Math.max(0, Math.min(1, local / span))
      out.isFinalShot = !inFirst
      out.totalElapsedSec = vElapsed / 1000 / vScale
      out.shot = sh
      return true
    }

    const scale = sb.totalDurationMs / Math.max(1, this.mainDurationMs)
    const sbElapsedMs = Math.min(sb.totalDurationMs, rawElapsedMs * scale)

    let idx = sb.shots.length - 1
    for (let i = 0; i < sb.shots.length; i++) {
      const sh = sb.shots[i]
      if (sbElapsedMs >= sh.startMs && sbElapsedMs < sh.endMs) {
        idx = i
        break
      }
    }
    const sh = sb.shots[idx]!
    const spanMs = Math.max(120, sh.endMs - sh.startMs)
    out.shotIdx = idx
    // 回報壓縮後的真實秒數，鏡頭的角速度上限與手持晃動才會依實際時間計算
    out.shotElapsedSec = Math.max(0, (sbElapsedMs - sh.startMs) / 1000 / scale)
    out.shotDurationSec = spanMs / 1000 / scale
    out.shotT01 = Math.max(0, Math.min(1, (sbElapsedMs - sh.startMs) / spanMs))
    out.isFinalShot = idx === sb.shots.length - 1
    out.totalElapsedSec = sbElapsedMs / 1000 / scale
    out.shot = sh
    return true
  }

  public applyNetEvent(ev: UltClockNetEvent, now = (typeof performance !== 'undefined' ? performance.now() : Date.now())): void {
    if (ev.op === 'start' && ev.charId) {
      this.start({
        charId: ev.charId,
        casterId: ev.casterId ?? null,
        victimIds: ev.victimIds,
        isIsolatedStudio: !!ev.isIsolatedStudio,
        cutinMs: ev.cutinMs ?? 1100,
        mainDurationMs: ev.mainDurationMs,
        now,
      })
    } else if (ev.op === 'launch' && ev.targetId) {
      this.markHitLaunched(ev.targetId)
    } else if (ev.op === 'end') {
      this.endEarly(now)
    }
  }
}

export const ultTimelineClock = new UltTimelineClock()
