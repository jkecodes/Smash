import { getAIDifficultyConfig } from './ai/AIDifficultyProfile'
import type { FighterId, FighterState, Vec3 } from './types'

export interface DISolveOutcome {
  dir: Vec3
  speedMult: number
  angleDeltaDeg: number
}

/** 最新一次受擊軌跡紀錄（供訓練模式繪製「灰色原始拋物線 vs 亮青色 DI 後拋物線」對比） */
export const latestTrajectoryDebug: {
  active: boolean
  startPos: [number, number, number]
  rawVel: [number, number]
  diVel: [number, number]
  angleDeltaDeg: number
  updatedAt: number
} = {
  active: false,
  startPos: [0, 1, 0],
  rawVel: [0, 0],
  diVel: [0, 0],
  angleDeltaDeg: 0,
  updatedAt: 0,
}

const MAX_DI_RAD = (18 * Math.PI) / 180
const STICK_DEADZONE = 0.15
const MAX_LSI_FACTOR = 0.08

/**
 * 標準垂直分量投影 DI（Directional Influence）＋ LSI（Launch Speed Influence）解算器
 * - 順推／逆推擊飛方向角度偏移為 0°，垂直於擊飛方向推滿獲得最大 ±18°（隕石扣殺減半為 ±9°）
 * - 非純垂直擊飛時，上下推搖桿額外微調 ±8% 初速度
 */
export function solveDIAndLSI(
  rawDir: Vec3,
  baseSpeed: number,
  stickX: number,
  stickY: number,
  enableLSI = true,
): DISolveOutcome {
  const len = Math.hypot(rawDir[0], rawDir[1]) || 1
  const kx = rawDir[0] / len
  const ky = rawDir[1] / len
  const stickMag = Math.min(1, Math.hypot(stickX, stickY))

  if (baseSpeed < 6.0 || stickMag < STICK_DEADZONE) {
    return { dir: [kx, ky, 0], speedMult: 1, angleDeltaDeg: 0 }
  }

  const eff = (stickMag - STICK_DEADZONE) / (1 - STICK_DEADZONE)
  const nxStick = (stickX / stickMag) * eff
  const nyStick = (stickY / stickMag) * eff

  // 逆時針 90° 法線向量 (-ky, kx)
  const perp = Math.max(-1, Math.min(1, -ky * nxStick + kx * nyStick))
  const isMeteor = ky < -0.85
  const maxAngle = isMeteor ? MAX_DI_RAD * 0.5 : MAX_DI_RAD
  const deltaRad = perp * maxAngle

  let speedMult = 1
  if (enableLSI && Math.abs(ky) < 0.85) {
    speedMult = 1 + nyStick * MAX_LSI_FACTOR
  }

  const cosA = Math.cos(deltaRad)
  const sinA = Math.sin(deltaRad)
  return {
    dir: [kx * cosA - ky * sinA, kx * sinA + ky * cosA, 0],
    speedMult,
    angleDeltaDeg: (deltaRad * 180) / Math.PI,
  }
}

/** 為 Lv.4 ~ Lv.9 電腦玩家計算瞄準死亡線對角角落的最佳生存 DI 搖桿向量 */
export function computeAiSurvivalStick(
  hitPos: Vec3,
  rawDir: Vec3,
  baseSpeed: number,
  blast: { x: number; maxY: number },
  cpuLv: number,
): [number, number] {
  const acc = getAIDifficultyConfig(cpuLv).survivalDiAccuracy
  if (acc <= 0 || baseSpeed < 8.0) return [0, 0]
  const len = Math.hypot(rawDir[0], rawDir[1]) || 1
  const kx = rawDir[0] / len
  const ky = rawDir[1] / len
  const nx = -ky
  const ny = kx

  const targetCornerX = kx >= 0 ? blast.x : -blast.x
  const mostlyVerticalUp = ky > Math.abs(kx) * 1.1
  const desX = mostlyVerticalUp ? 0 : targetCornerX
  const desY = mostlyVerticalUp ? hitPos[1] : blast.maxY * 0.92

  const dx = desX - hitPos[0]
  const dy = desY - hitPos[1]
  const dLen = Math.hypot(dx, dy) || 1
  const sideSign = Math.sign((dx / dLen) * nx + (dy / dLen) * ny) || 1
  return [nx * sideSign * acc, ny * sideSign * acc]
}

/** 每次離地最多允許嘗試 1 次場外主動進攻（落地或抓邊時重置，避免兩個 CPU 在場外互揮雙雙墜崖） */
export const aiOffstageAttempted: Partial<Record<FighterId, boolean>> = {}

/**
 * 評估兩個角色皆在場外時，CPU 是否應主動發動場外隕石扣殺（Meteor Smash）
 * @returns > 75 代表安全且命中率高，立即出招；0 代表放棄進攻專心回場
 */
export function evaluateOffstageMeteor(
  self: FighterState,
  target: FighterState,
  ledgeX: number,
  blastMinY: number,
  gravityAbs: number,
  cpuLv: number,
  stockMode: boolean,
): number {
  if (cpuLv < 5) return 0
  if (aiOffstageAttempted[self.id]) return 0
  // 距離下死亡線 3.0 單位內無條件鎖死進攻
  if (self.pos[1] < blastMinY + 3.0) return 0

  const meteorStartupSec = 0.14
  const meteorTotalSec = 0.48
  const jumpRecover = self.jumpsLeft * 3.6
  const upBRecover = self.upSpecialUsed > 0 ? 0 : 5.2
  const totalVerticalBudget = jumpRecover + upBRecover

  const curFall = Math.max(0, -self.vel[1])
  const fallDuringMove = curFall * meteorTotalSec + 0.5 * gravityAbs * meteorTotalSec * meteorTotalSec
  const predictedTopY = self.pos[1] - fallDuringMove + totalVerticalBudget
  const safeLedgeY = 1.2 // 懸崖高度 0 + 1.2 安全緩衝

  const isSacrificeFinisher = stockMode && self.stocks > target.stocks && target.stocks === 1 && cpuLv >= 8
  if (predictedTopY < safeLedgeY && !isSacrificeFinisher) return 0

  const tFutX = target.pos[0] + target.vel[0] * meteorStartupSec
  const tFutY = target.pos[1] + target.vel[1] * meteorStartupSec - 0.5 * gravityAbs * meteorStartupSec * meteorStartupSec
  const sFutX = self.pos[0] + self.vel[0] * meteorStartupSec
  const sFutY = self.pos[1] + self.vel[1] * meteorStartupSec - 0.5 * gravityAbs * meteorStartupSec * meteorStartupSec

  // 確認雙方確實在舞台邊緣外側
  if (Math.abs(sFutX) <= ledgeX + 0.4 || Math.abs(tFutX) <= ledgeX + 0.2) return 0

  const dx = Math.abs(tFutX - sFutX)
  const dy = sFutY - tFutY
  if (dx <= 1.35 && dy >= 0.55 && dy <= 2.45) {
    const conf = (cpuLv - 4) / 5
    return 70 + 30 * conf
  }
  return 0
}
