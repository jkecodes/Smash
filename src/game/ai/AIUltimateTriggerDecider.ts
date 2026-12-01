import type { FighterId, SkillDef } from '../types'

export type UltimateArchetype =
  | 'DASH_GRAB'       // 向前水平衝刺抓取（如連環斬）
  | 'FULLSCREEN_BEAM' // 橫向貫穿全舞台的光束或彈幕掃射
  | 'RETICLE_SNIPE'   // 準心瞄準 / 全場點名
  | 'TRANSFORMATION'  // 變身強化狀態 / 全場降臨

export interface UltimateMoveProfile {
  archetype: UltimateArchetype
  /** 有效水平射程 */
  effectiveRangeX: number
  /** 有效垂直覆蓋半高 */
  effectiveHalfHeightY: number
  /** 揮空時是否會帶動角色往前衝出懸崖（true = 嚴禁在崖邊朝場外施放） */
  hasSelfDestructRiskOffstage: boolean
  /** 是否能將施放者救回舞台或懸停保命 */
  canSaveFromOffstage: boolean
}

export interface AIUltimateEnemyView {
  id: FighterId
  posX: number
  posY: number
  damagePercent: number
  isDead: boolean
  isInvincibleOrRespawning: boolean
  isVulnerableInEndlagOrStun: boolean
}

export interface AIUltimateDecisionContext {
  cpuLevel: number
  hasUltimateReady: boolean
  /** 大招光環剩餘有效秒數（無限制傳入 Infinity） */
  standbyRemainingSec: number
  /** 距離被打掉大招球還剩多少韌性血量（無掉球機制傳入 Infinity） */
  remainingDropToughness: number

  selfPosX: number
  selfPosY: number
  selfFacingSign: 1 | -1
  selfIsGrounded: boolean
  selfIsOffstageInDanger: boolean
  stageHalfWidth: number

  profile: UltimateMoveProfile
  enemies: readonly AIUltimateEnemyView[]
  enemyCount: number
}

export interface AIUltimateDirective {
  shouldActivateUltimate: boolean
  /** 若尚未對準理想方向或站位，先引導 AI 轉身或移動到此 X 座標 */
  desiredSetupX: number | null
  desiredFacingSign: 1 | -1 | null
}

const DEFAULT_ULT_PROFILE: UltimateMoveProfile = {
  archetype: 'FULLSCREEN_BEAM',
  effectiveRangeX: 12.0,
  effectiveHalfHeightY: 1.85,
  hasSelfDestructRiskOffstage: false,
  canSaveFromOffstage: true,
}

/** 依招式定義自動推導該角色大招的幾何分類與保命風險 */
export function inferUltimateProfile(ultDef?: SkillDef): UltimateMoveProfile {
  if (!ultDef) return DEFAULT_ULT_PROFILE
  if (ultDef.ultStyle === 'catch') {
    return {
      archetype: 'DASH_GRAB',
      effectiveRangeX: Math.max(3.2, (ultDef.hitbox?.length ?? 2.8) + (ultDef.hitbox?.radius ?? 1.4)),
      effectiveHalfHeightY: 1.45,
      hasSelfDestructRiskOffstage: true,
      canSaveFromOffstage: false,
    }
  }
  if (ultDef.ultStyle === 'charge') {
    return {
      archetype: 'FULLSCREEN_BEAM',
      effectiveRangeX: 18.0,
      effectiveHalfHeightY: 2.0,
      hasSelfDestructRiskOffstage: false,
      canSaveFromOffstage: true,
    }
  }
  if (ultDef.projectile || (ultDef.hitbox?.length ?? 0) >= 6) {
    return {
      archetype: 'FULLSCREEN_BEAM',
      effectiveRangeX: Math.max(10.0, ultDef.hitbox?.length ?? 16.0),
      effectiveHalfHeightY: Math.max(1.85, ultDef.hitbox?.radius ?? 1.85),
      hasSelfDestructRiskOffstage: false,
      canSaveFromOffstage: true,
    }
  }
  return {
    archetype: 'TRANSFORMATION',
    effectiveRangeX: 9.0,
    effectiveHalfHeightY: 2.4,
    hasSelfDestructRiskOffstage: false,
    canSaveFromOffstage: true,
  }
}

/**
 * 大招施放時機決策器（Zero-Allocation）：
 * 依大招型態（近戰突進 / 全螢幕光束 / 準心狙擊 / 變身召喚）選位與確認命中條件，
 * 並內建防掉球・防過期・場外懸停緊急開大觸發器。
 */
export class AIUltimateTriggerDecider {
  private readonly _directive: AIUltimateDirective = {
    shouldActivateUltimate: false,
    desiredSetupX: null,
    desiredFacingSign: null,
  }

  public evaluate(ctx: AIUltimateDecisionContext): AIUltimateDirective {
    this._directive.shouldActivateUltimate = false
    this._directive.desiredSetupX = null
    this._directive.desiredFacingSign = null

    if (!ctx.hasUltimateReady) {
      return this._directive
    }

    let activeTargetCount = 0
    let nearestEnemy: AIUltimateEnemyView | null = null
    let minEnemyDist = Infinity

    for (let i = 0; i < ctx.enemyCount; i++) {
      const e = ctx.enemies[i]
      if (e.isDead || e.isInvincibleOrRespawning) continue
      activeTargetCount++

      const dist = Math.hypot(e.posX - ctx.selfPosX, e.posY - ctx.selfPosY)
      if (dist < minEnemyDist) {
        minEnemyDist = dist
        nearestEnemy = e
      }
    }

    if (activeTargetCount === 0 || nearestEnemy === null) {
      return this._directive
    }

    // 緊急保底開大：光環剩餘 <= 3.2 秒、快被打掉球（韌性 <= 8%）、或場外瀕死可用大招保命
    const isAboutToExpire = ctx.standbyRemainingSec <= 3.2
    const isAboutToDropBall = ctx.remainingDropToughness <= 8.0
    const isEmergencySave = ctx.selfIsOffstageInDanger && ctx.profile.canSaveFromOffstage

    if (isAboutToExpire || isAboutToDropBall || isEmergencySave) {
      const faceTowardEnemy: 1 | -1 = nearestEnemy.posX >= ctx.selfPosX ? 1 : -1
      if (ctx.selfFacingSign !== faceTowardEnemy) {
        this._directive.desiredFacingSign = faceTowardEnemy
        return this._directive
      }
      this._directive.shouldActivateUltimate = true
      return this._directive
    }

    // Lv.1 ~ Lv.3 低難度：距離最近敵人 5.2 單位內就直接轉身開大
    if (ctx.cpuLevel <= 3) {
      if (minEnemyDist <= 5.2) {
        const faceSign: 1 | -1 = nearestEnemy.posX >= ctx.selfPosX ? 1 : -1
        this._directive.desiredFacingSign = faceSign
        this._directive.shouldActivateUltimate = ctx.selfFacingSign === faceSign
      }
      return this._directive
    }

    switch (ctx.profile.archetype) {
      case 'DASH_GRAB': {
        const dx = nearestEnemy.posX - ctx.selfPosX
        const dy = Math.abs(nearestEnemy.posY - ctx.selfPosY)
        const absDx = Math.abs(dx)
        const requiredFacing: 1 | -1 = dx >= 0 ? 1 : -1

        if (ctx.profile.hasSelfDestructRiskOffstage) {
          const distToFacingLedge = ctx.stageHalfWidth - ctx.selfPosX * requiredFacing
          if (distToFacingLedge < 2.2 && absDx > distToFacingLedge) {
            return this._directive
          }
        }

        if (absDx > ctx.profile.effectiveRangeX * 0.88 || dy > ctx.profile.effectiveHalfHeightY) {
          const setupX = nearestEnemy.posX - requiredFacing * 2.1
          this._directive.desiredSetupX = Math.max(
            -ctx.stageHalfWidth + 0.8,
            Math.min(ctx.stageHalfWidth - 0.8, setupX),
          )
          return this._directive
        }

        if (ctx.selfFacingSign !== requiredFacing) {
          this._directive.desiredFacingSign = requiredFacing
          return this._directive
        }

        if (ctx.cpuLevel >= 8 && !nearestEnemy.isVulnerableInEndlagOrStun && Math.random() > 0.25) {
          return this._directive
        }

        this._directive.shouldActivateUltimate = true
        return this._directive
      }

      case 'FULLSCREEN_BEAM': {
        let leftHits = 0
        let rightHits = 0
        for (let i = 0; i < ctx.enemyCount; i++) {
          const e = ctx.enemies[i]
          if (e.isDead || e.isInvincibleOrRespawning) continue
          if (Math.abs(e.posY - ctx.selfPosY) <= ctx.profile.effectiveHalfHeightY) {
            if (e.posX < ctx.selfPosX) leftHits++
            else rightHits++
          }
        }

        const bestDir: 1 | -1 = rightHits >= leftHits ? 1 : -1
        const bestHitCount = Math.max(leftHits, rightHits)

        if (
          ctx.cpuLevel >= 7 &&
          activeTargetCount >= 2 &&
          bestHitCount < 2 &&
          Math.abs(ctx.selfPosX) < ctx.stageHalfWidth * 0.55
        ) {
          const retreatSide = ctx.selfPosX >= 0 ? 1 : -1
          this._directive.desiredSetupX = retreatSide * (ctx.stageHalfWidth * 0.72)
          return this._directive
        }

        if (bestHitCount >= 1) {
          if (ctx.selfFacingSign !== bestDir) {
            this._directive.desiredFacingSign = bestDir
            return this._directive
          }
          this._directive.shouldActivateUltimate = true
        }
        return this._directive
      }

      case 'RETICLE_SNIPE':
      case 'TRANSFORMATION': {
        const hasKillableTarget = nearestEnemy.damagePercent >= 75 || minEnemyDist <= 6.5
        if (hasKillableTarget && !ctx.selfIsOffstageInDanger) {
          const faceSign: 1 | -1 = nearestEnemy.posX >= ctx.selfPosX ? 1 : -1
          if (ctx.selfFacingSign !== faceSign) {
            this._directive.desiredFacingSign = faceSign
            return this._directive
          }
          this._directive.shouldActivateUltimate = true
        }
        return this._directive
      }
    }
  }
}

export const aiUltimateTriggerDecider = new AIUltimateTriggerDecider()
