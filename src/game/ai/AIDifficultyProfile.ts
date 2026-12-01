import { ALL_FIGHTER_IDS, type FighterId, type FighterState, type FsmState } from '../types'

export interface AIDifficultyConfig {
  level: number
  /** 讀取對手動作的視覺反應延遲幀數 (60 FPS 基準，模擬人類神經反應時間) */
  reactionDelayFrames: number
  /** AI 決策樹重新評估間隔幀數 (數值越小代表變招與微調越敏銳) */
  decisionIntervalFrames: number

  // --- 移動與進攻技巧開關 ---
  /** 移動速度倍率 (Lv.1~3 透過搖桿推幅控制節奏，不改角色物理上限) */
  stickMovementScale: number
  /** 是否允許使用「小跳＋快落貼地攻擊 (SHFFL)」 */
  allowFastFallAerials: boolean
  /** 執行高風險預判重招 (Hard Read) 時，保留改用安全招式的隨機混用率 */
  safeMixupFallbackRatio: number

  // --- 防禦與受身精準度 (0.0 ~ 1.0) ---
  /** 撞地前 11 幀內成功輸入受身 (Tech) 的機率 */
  techSuccessRate: number
  /** 被高擊飛命中時，執行最佳生存方向微調 (Survival DI) 的準確率 */
  survivalDiAccuracy: number
  /** 嘗試精準防禦 (Parry) 的機率 */
  parryAttemptRate: number

  // --- 場外、懸崖與高階系統開關 ---
  /** 是否啟動 EMA 玩家習慣學習器 (OpponentHabitTracker) */
  enableHabitTracking: boolean
  /** 觸發習慣預判所需的最低置信度門檻 */
  habitConfidenceThreshold: number
  /** 是否允許跳出場外追擊 (Offstage Edgeguarding) */
  allowOffstageEdgeguard: boolean
  /** 是否允許使用「方向空中閃避抓崖」與「高空越頂」等回場路線變化 */
  allowRecoveryMixups: boolean
  /** 是否允許嘗試「搶崖 (Ledge Trump)」與「踏頭跳 (Footstool)」 */
  allowLedgeTrumpAndFootstool: boolean
}

const DIFFICULTY_TABLE: readonly AIDifficultyConfig[] = [
  // Lv.1
  {
    level: 1,
    reactionDelayFrames: 38,
    decisionIntervalFrames: 32,
    stickMovementScale: 0.55,
    allowFastFallAerials: false,
    safeMixupFallbackRatio: 0.80,
    techSuccessRate: 0.0,
    survivalDiAccuracy: 0.0,
    parryAttemptRate: 0.0,
    enableHabitTracking: false,
    habitConfidenceThreshold: 1.0,
    allowOffstageEdgeguard: false,
    allowRecoveryMixups: false,
    allowLedgeTrumpAndFootstool: false,
  },
  // Lv.2
  {
    level: 2,
    reactionDelayFrames: 30,
    decisionIntervalFrames: 26,
    stickMovementScale: 0.65,
    allowFastFallAerials: false,
    safeMixupFallbackRatio: 0.75,
    techSuccessRate: 0.05,
    survivalDiAccuracy: 0.05,
    parryAttemptRate: 0.0,
    enableHabitTracking: false,
    habitConfidenceThreshold: 1.0,
    allowOffstageEdgeguard: false,
    allowRecoveryMixups: false,
    allowLedgeTrumpAndFootstool: false,
  },
  // Lv.3
  {
    level: 3,
    reactionDelayFrames: 24,
    decisionIntervalFrames: 20,
    stickMovementScale: 0.78,
    allowFastFallAerials: false,
    safeMixupFallbackRatio: 0.65,
    techSuccessRate: 0.15,
    survivalDiAccuracy: 0.15,
    parryAttemptRate: 0.0,
    enableHabitTracking: false,
    habitConfidenceThreshold: 1.0,
    allowOffstageEdgeguard: false,
    allowRecoveryMixups: false,
    allowLedgeTrumpAndFootstool: false,
  },
  // Lv.4
  {
    level: 4,
    reactionDelayFrames: 19,
    decisionIntervalFrames: 16,
    stickMovementScale: 0.88,
    allowFastFallAerials: false,
    safeMixupFallbackRatio: 0.55,
    techSuccessRate: 0.28,
    survivalDiAccuracy: 0.30,
    parryAttemptRate: 0.02,
    enableHabitTracking: false,
    habitConfidenceThreshold: 1.0,
    allowOffstageEdgeguard: false,
    allowRecoveryMixups: false,
    allowLedgeTrumpAndFootstool: false,
  },
  // Lv.5
  {
    level: 5,
    reactionDelayFrames: 15,
    decisionIntervalFrames: 12,
    stickMovementScale: 0.95,
    allowFastFallAerials: true,
    safeMixupFallbackRatio: 0.45,
    techSuccessRate: 0.45,
    survivalDiAccuracy: 0.45,
    parryAttemptRate: 0.06,
    enableHabitTracking: true,
    habitConfidenceThreshold: 0.58,
    allowOffstageEdgeguard: false,
    allowRecoveryMixups: false,
    allowLedgeTrumpAndFootstool: false,
  },
  // Lv.6
  {
    level: 6,
    reactionDelayFrames: 12,
    decisionIntervalFrames: 9,
    stickMovementScale: 1.0,
    allowFastFallAerials: true,
    safeMixupFallbackRatio: 0.38,
    techSuccessRate: 0.60,
    survivalDiAccuracy: 0.60,
    parryAttemptRate: 0.12,
    enableHabitTracking: true,
    habitConfidenceThreshold: 0.52,
    allowOffstageEdgeguard: true,
    allowRecoveryMixups: true,
    allowLedgeTrumpAndFootstool: false,
  },
  // Lv.7
  {
    level: 7,
    reactionDelayFrames: 9,
    decisionIntervalFrames: 6,
    stickMovementScale: 1.0,
    allowFastFallAerials: true,
    safeMixupFallbackRatio: 0.30,
    techSuccessRate: 0.75,
    survivalDiAccuracy: 0.75,
    parryAttemptRate: 0.20,
    enableHabitTracking: true,
    habitConfidenceThreshold: 0.46,
    allowOffstageEdgeguard: true,
    allowRecoveryMixups: true,
    allowLedgeTrumpAndFootstool: false,
  },
  // Lv.8
  {
    level: 8,
    reactionDelayFrames: 6,
    decisionIntervalFrames: 4,
    stickMovementScale: 1.0,
    allowFastFallAerials: true,
    safeMixupFallbackRatio: 0.22,
    techSuccessRate: 0.85,
    survivalDiAccuracy: 0.88,
    parryAttemptRate: 0.30,
    enableHabitTracking: true,
    habitConfidenceThreshold: 0.42,
    allowOffstageEdgeguard: true,
    allowRecoveryMixups: true,
    allowLedgeTrumpAndFootstool: true,
  },
  // Lv.9
  {
    level: 9,
    reactionDelayFrames: 4,
    decisionIntervalFrames: 2,
    stickMovementScale: 1.0,
    allowFastFallAerials: true,
    safeMixupFallbackRatio: 0.16,
    techSuccessRate: 0.94,
    survivalDiAccuracy: 0.96,
    parryAttemptRate: 0.42,
    enableHabitTracking: true,
    habitConfidenceThreshold: 0.38,
    allowOffstageEdgeguard: true,
    allowRecoveryMixups: true,
    allowLedgeTrumpAndFootstool: true,
  },
]

const DIFFICULTY_TAGS = ['', '新手', '新手', '休閒', '休閒', '進階', '標準', '競技', '競技', '大師'] as const

export function getAIDifficultyConfig(level: number): AIDifficultyConfig {
  const clampedIndex = Math.max(0, Math.min(8, Math.round(level) - 1))
  return DIFFICULTY_TABLE[clampedIndex]
}

export function getAIDifficultyTag(level: number): string {
  const clamped = Math.max(1, Math.min(9, Math.round(level)))
  return DIFFICULTY_TAGS[clamped]
}

// ============================================================================
// 視覺狀態歷史環形緩衝區（State History Ring Buffer，45 幀、零每幀記憶體配置）
// ============================================================================

export const HISTORY_CAPACITY = 45

export interface FighterPerceptionSnapshot {
  posX: number
  posY: number
  velX: number
  velY: number
  facingX: number
  fsm: FsmState
  isAttacking: boolean
  isShielding: boolean
  grounded: boolean
  valid: boolean
}

interface PerceptionRing {
  ring: FighterPerceptionSnapshot[]
  writeIdx: number
  count: number
}

const makeSnapshot = (): FighterPerceptionSnapshot => ({
  posX: 0,
  posY: 0,
  velX: 0,
  velY: 0,
  facingX: 1,
  fsm: 'IDLE',
  isAttacking: false,
  isShielding: false,
  grounded: true,
  valid: false,
})

const perceptionRings = Object.fromEntries(
  ALL_FIGHTER_IDS.map((id) => [
    id,
    {
      ring: Array.from({ length: HISTORY_CAPACITY }, makeSnapshot),
      writeIdx: 0,
      count: 0,
    } satisfies PerceptionRing,
  ]),
) as Record<FighterId, PerceptionRing>

export function resetPerceptionBuffer(): void {
  for (let i = 0; i < ALL_FIGHTER_IDS.length; i++) {
    const slot = perceptionRings[ALL_FIGHTER_IDS[i]]
    slot.writeIdx = 0
    slot.count = 0
    for (let j = 0; j < HISTORY_CAPACITY; j++) slot.ring[j].valid = false
  }
}

export function recordFighterSnapshot(id: FighterId, f: FighterState): void {
  const slot = perceptionRings[id]
  if (!slot) return
  const snap = slot.ring[slot.writeIdx]
  snap.posX = f.pos[0]
  snap.posY = f.pos[1]
  snap.velX = f.vel[0]
  snap.velY = f.vel[1]
  snap.facingX = f.facing[0]
  snap.fsm = f.fsm
  snap.isAttacking = f.fsm === 'ATTACK_STARTUP' || f.fsm === 'ATTACK_ACTIVE'
  snap.isShielding = f.fsm === 'SHIELD'
  snap.grounded = f.grounded
  snap.valid = f.alive
  slot.writeIdx = (slot.writeIdx + 1) % HISTORY_CAPACITY
  if (slot.count < HISTORY_CAPACITY) slot.count++
}

export function getDelayedSnapshot(id: FighterId, delayFrames: number): FighterPerceptionSnapshot | null {
  const slot = perceptionRings[id]
  if (!slot || slot.count <= 0) return null
  const clampedDelay = Math.max(0, Math.min(slot.count - 1, Math.round(delayFrames)))
  const idx = (slot.writeIdx - 1 - clampedDelay + HISTORY_CAPACITY) % HISTORY_CAPACITY
  const snap = slot.ring[idx]
  return snap && snap.valid ? snap : null
}
