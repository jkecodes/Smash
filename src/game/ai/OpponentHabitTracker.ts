import { ALL_FIGHTER_IDS, type FighterId } from '../types'

export type LedgeGetupOption = 'NEUTRAL' | 'ROLL' | 'JUMP' | 'ATTACK'
export type TechOption = 'TECH_IN_PLACE' | 'TECH_INWARD' | 'TECH_OUTWARD' | 'MISSED_TECH'
export type ShieldEscapeOption = 'ROLL_AWAY' | 'ROLL_BEHIND' | 'SPOT_DODGE' | 'JUMP_OOS' | 'ATTACK_OOS'
export type AirDisadvantageOption = 'AIRDODGE' | 'DOUBLE_JUMP' | 'PANIC_AERIAL' | 'DRIFT_AWAY'

export interface HabitPrediction<T extends string> {
  /** 預測最可能出現的選項（若無明顯傾向則為 null） */
  predictedOption: T | null
  /** 該選項的當前 EMA 機率權重（0.0 ~ 1.0） */
  confidence: number
}

class CategoricalHabitBucket<T extends string> {
  private readonly weights = new Map<T, number>()
  private readonly options: readonly T[]
  private readonly alpha: number
  private sampleCount = 0

  constructor(options: readonly T[], learningRateAlpha = 0.28) {
    this.options = options
    this.alpha = learningRateAlpha
    this.reset()
  }

  public reset(): void {
    this.sampleCount = 0
    const uniformProb = 1.0 / this.options.length
    for (let i = 0; i < this.options.length; i++) {
      this.weights.set(this.options[i], uniformProb)
    }
  }

  /** 記錄對手剛執行的一次真實選擇，更新所有選項的 EMA 權重 */
  public record(observed: T): void {
    this.sampleCount++
    for (let i = 0; i < this.options.length; i++) {
      const opt = this.options[i]
      const prev = this.weights.get(opt) ?? 0
      const target = opt === observed ? 1.0 : 0.0
      this.weights.set(opt, prev * (1.0 - this.alpha) + target * this.alpha)
    }
  }

  public getProbability(option: T): number {
    return this.weights.get(option) ?? 0
  }

  /**
   * 根據 AI 難度等級輸出預測結果：
   * 低難度 (Lv.1~4) 不具備讀習慣能力；Lv.7~9 累積 2 次即可開始針對
   */
  public predict(cpuLevel: number, minConfidenceThreshold = 0.42): HabitPrediction<T> {
    if (cpuLevel <= 4) {
      return { predictedOption: null, confidence: 0 }
    }

    const minRequiredSamples = cpuLevel >= 7 ? 2 : 3
    if (this.sampleCount < minRequiredSamples) {
      return { predictedOption: null, confidence: 0 }
    }

    const levelAdjustedThreshold =
      minConfidenceThreshold + Math.max(0, (9 - cpuLevel) * 0.035)

    let bestOpt: T | null = null
    let bestProb = 0

    for (let i = 0; i < this.options.length; i++) {
      const opt = this.options[i]
      const prob = this.weights.get(opt) ?? 0
      if (prob > bestProb) {
        bestProb = prob
        bestOpt = opt
      }
    }

    if (bestOpt !== null && bestProb >= levelAdjustedThreshold) {
      return { predictedOption: bestOpt, confidence: bestProb }
    }

    return { predictedOption: null, confidence: bestProb }
  }
}

export class OpponentHabitTracker {
  public readonly ledgeGetup = new CategoricalHabitBucket<LedgeGetupOption>(
    ['NEUTRAL', 'ROLL', 'JUMP', 'ATTACK'],
    0.28
  )

  public readonly techOption = new CategoricalHabitBucket<TechOption>(
    ['TECH_IN_PLACE', 'TECH_INWARD', 'TECH_OUTWARD', 'MISSED_TECH'],
    0.3
  )

  public readonly shieldEscape = new CategoricalHabitBucket<ShieldEscapeOption>(
    ['ROLL_AWAY', 'ROLL_BEHIND', 'SPOT_DODGE', 'JUMP_OOS', 'ATTACK_OOS'],
    0.26
  )

  public readonly airDisadvantage = new CategoricalHabitBucket<AirDisadvantageOption>(
    ['AIRDODGE', 'DOUBLE_JUMP', 'PANIC_AERIAL', 'DRIFT_AWAY'],
    0.28
  )

  public resetAll(): void {
    this.ledgeGetup.reset()
    this.techOption.reset()
    this.shieldEscape.reset()
    this.airDisadvantage.reset()
  }

  /** 輸出給 LedgeTrapEvaluator 使用的標準化統計物件（Zero-Allocation 填寫） */
  public fillLedgeHabitStats(outStats: {
    normalRatio: number
    rollRatio: number
    jumpRatio: number
    attackRatio: number
  }): void {
    outStats.normalRatio = this.ledgeGetup.getProbability('NEUTRAL')
    outStats.rollRatio = this.ledgeGetup.getProbability('ROLL')
    outStats.jumpRatio = this.ledgeGetup.getProbability('JUMP')
    outStats.attackRatio = this.ledgeGetup.getProbability('ATTACK')
  }
}

const trackers = Object.fromEntries(
  ALL_FIGHTER_IDS.map((id) => [id, new OpponentHabitTracker()])
) as Record<FighterId, OpponentHabitTracker>

export function getHabitTracker(id: FighterId): OpponentHabitTracker {
  return trackers[id]
}

export function resetHabitTracker(id: FighterId): void {
  trackers[id]?.resetAll()
}

export function resetAllHabitTrackers(): void {
  for (const id of ALL_FIGHTER_IDS) trackers[id].resetAll()
}
