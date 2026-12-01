import { ALL_FIGHTER_IDS, type FighterId } from '../types'

export type OpponentLedgeState =
  | 'NONE'
  | 'LEDGE_HANG'
  | 'LEDGE_NORMAL_GETUP'
  | 'LEDGE_ROLL_GETUP'
  | 'LEDGE_JUMP_GETUP'
  | 'LEDGE_ATTACK_GETUP'

// 60 FPS 基準常數
export const MAX_LEDGE_HANG_MS = 5000          // 300 幀 / 5 秒強制鬆手
export const MAX_CONSECUTIVE_REGRABS = 5       // 離地期間最多連續抓崖 5 次
export const LEDGE_REGRAB_COOLDOWN_MS = 467    // 28 幀主動鬆手冷卻
export const TRUMP_STUN_MS = 433               // 26 幀搶崖硬直
export const TRUMP_LOCK_MS = 200               // 12 幀搶崖反擊窗口（禁閃避與跳躍）

/**
 * 計算抓崖瞬間應獲得的無敵幀數 (60 FPS)
 * 百分比越高無敵越短；二次及以上連續抓崖直接歸零
 */
export function computeInitialLedgeIntangibilityFrames(
  damagePercent: number,
  regrabCount: number,
  airborneFramesBeforeGrab: number
): number {
  if (regrabCount >= 1) return 0

  const baseFrames = 65
  const damagePenalty = Math.min(40, damagePercent * 0.28)
  const airtimeBonus = Math.min(12, Math.floor(airborneFramesBeforeGrab / 15))

  return Math.max(20, Math.round(baseFrames - damagePenalty + airtimeBonus))
}

export interface LedgeFighterMeta {
  regrabCount: number
  airborneFrames: number
  remainingIntangMs: number
  hangElapsedMs: number
  getupState: OpponentLedgeState
  getupRemainingMs: number
  trumpLockMs: number
  ledgeX: number
  ledgeSide: -1 | 1 | 0
}

const freshMeta = (): LedgeFighterMeta => ({
  regrabCount: 0,
  airborneFrames: 0,
  remainingIntangMs: 0,
  hangElapsedMs: 0,
  getupState: 'NONE',
  getupRemainingMs: 0,
  trumpLockMs: 0,
  ledgeX: 0,
  ledgeSide: 0,
})

const ledgeMetas = Object.fromEntries(
  ALL_FIGHTER_IDS.map((id) => [id, freshMeta()])
) as Record<FighterId, LedgeFighterMeta>

export function getLedgeMeta(id: FighterId): LedgeFighterMeta {
  return ledgeMetas[id]
}

export function resetLedgeMeta(id: FighterId): void {
  Object.assign(ledgeMetas[id], freshMeta())
}

export function resetAllLedgeMeta(): void {
  for (const id of ALL_FIGHTER_IDS) resetLedgeMeta(id)
}

export function resetLedgeRegrabOnGroundOrHit(id: FighterId): void {
  const m = ledgeMetas[id]
  m.regrabCount = 0
  m.airborneFrames = 0
}
