import * as THREE from 'three'
import type { CharacterId, FighterId, SkillDef } from '../types'
import type { UltimatePhase } from './UltimateTimeArbiter'

export type UltimateArchetype =
  | 'DASH_GRAB'          // 1. 近戰突進抓取過場型 (抓到人後全螢幕特寫受擊者連擊)
  | 'FULLSCREEN_BEAM'    // 2. 全螢幕彈幕/光束型 (保持舞台全景視野，打中人時微幅偏移聚焦防遮擋)
  | 'RETICLE_SNIPE'      // 3. 準心狙擊型 (全景瞄準 -> 開火命中推近看受擊 -> 退回全景)
  | 'TRANSFORMATION'     // 4. 變身強化型 (暗轉後交回動態格鬥攝影機，僅終結技特寫)

export type UltimateCameraBeat =
  | 'INACTIVE'
  | 'CASTER_PORTRAIT'     // 開大招正臉特寫 + 台詞
  | 'ACTION_EXECUTION'    // 依大招種類執行的主鏡頭 (衝刺跟隨 / 舞台全景 / 瞄準全景)
  | 'VICTIM_FOCUS'        // 打中人後的受擊慘況鏡頭
  | 'RETURN_BLEND'        // 平滑交還主攝影機

export interface CameraTargetSnapshot {
  position: THREE.Vector3
  facingSign: 1 | -1
  isDead: boolean
}

const TRANSFORMATION_ULT_CHARS = new Set<CharacterId>([
  'firefly', 'raiden', 'jinhsi', 'teto', 'march7th', 'kaoruko', 'rintaro',
])

const RETICLE_SNIPE_ULT_CHARS = new Set<CharacterId>([
  'sbX3', 'stsFool', 'chisato', 'takina', 'rapi', 'neon', 'genichiro', 'nathaniel',
])

export function classifyUltimateArchetype(def: SkillDef, charId: CharacterId): UltimateArchetype {
  if (def.ultStyle === 'catch') return 'DASH_GRAB'
  if (TRANSFORMATION_ULT_CHARS.has(charId)) return 'TRANSFORMATION'
  if (RETICLE_SNIPE_ULT_CHARS.has(charId)) return 'RETICLE_SNIPE'
  return 'FULLSCREEN_BEAM'
}

export class ArchetypeUltimateCameraDirector {
  private beat: UltimateCameraBeat = 'INACTIVE'
  private activeArchetype: UltimateArchetype = 'DASH_GRAB'
  private beatElapsedSec = 0
  private victimFocusHoldSec = 0

  public readonly victimIds = new Set<FighterId>()
  public readonly desiredCamPos = new THREE.Vector3()
  public readonly desiredLookAt = new THREE.Vector3()
  public desiredRollRad = 0

  // 零配置暫存向量
  private readonly _victimCentroid = new THREE.Vector3()
  private readonly _groupCenter = new THREE.Vector3()
  private readonly _returnStartPos = new THREE.Vector3()
  private readonly _returnStartLook = new THREE.Vector3()
  private _returnSnapshotTaken = false
  private readonly _tmpPos = new THREE.Vector3()
  private readonly _tmpLook = new THREE.Vector3()
  private _tmpSpanX = 0
  private _tmpSpanY = 0

  public get isControllingCamera(): boolean {
    return this.beat !== 'INACTIVE'
  }

  public getActiveBeat(): UltimateCameraBeat {
    return this.beat
  }

  public getActiveArchetype(): UltimateArchetype {
    return this.activeArchetype
  }

  public reset(): void {
    this.beat = 'INACTIVE'
    this.beatElapsedSec = 0
    this.victimFocusHoldSec = 0
    this.desiredRollRad = 0
    this._returnSnapshotTaken = false
    this.victimIds.clear()
  }

  /** 1. 開大招進入正臉特寫與台詞時呼叫，並指定本次大招類型 */
  public onUltimateStarted(archetype: UltimateArchetype) {
    this.activeArchetype = archetype
    this.beat = 'CASTER_PORTRAIT'
    this.beatElapsedSec = 0
    this.victimFocusHoldSec = 0
    this.desiredRollRad = 0
    this._returnSnapshotTaken = false
    this.victimIds.clear()
  }

  /** 記錄大招受擊對象並切換至對應的受擊運鏡 */
  public recordVictim(victimId: FighterId, isFinalFinisherHit = false) {
    this.victimIds.add(victimId)
    this.onUltimateHitVictim(isFinalFinisherHit)
  }

  /**
   * 2. 大招打中目標時呼叫：自動依據大招種類決定穩重聚焦構圖，避免多段連擊反覆拉扯鏡頭
   */
  public onUltimateHitVictim(isFinalFinisherHit = false) {
    if (this.activeArchetype === 'TRANSFORMATION' && !isFinalFinisherHit) {
      return
    }

    const holdTarget = this.activeArchetype === 'DASH_GRAB'
      ? (isFinalFinisherHit ? 0.55 : 0.85)
      : this.activeArchetype === 'RETICLE_SNIPE'
        ? 0.5
        : 0.45

    if (this.beat === 'VICTIM_FOCUS') {
      this.victimFocusHoldSec = Math.max(this.victimFocusHoldSec, holdTarget)
      return
    }

    this.beat = 'VICTIM_FOCUS'
    this.beatElapsedSec = 0
    this.victimFocusHoldSec = holdTarget
  }

  /** 3. 大招完全結束時平滑交還主攝影機 */
  public onUltimateEnded() {
    if (this.beat !== 'INACTIVE' && this.beat !== 'RETURN_BLEND') {
      this.beat = 'RETURN_BLEND'
      this.beatElapsedSec = 0
      this.desiredRollRad = 0
      this._returnSnapshotTaken = false
    }
  }

  public update(
    rawDeltaSec: number,
    phase: UltimatePhase,
    caster: CameraTargetSnapshot,
    victims: readonly CameraTargetSnapshot[],
    allAliveFighters: readonly CameraTargetSnapshot[],
    stageHalfWidth: number,
    defaultCamPos: THREE.Vector3,
    defaultLookAt: THREE.Vector3,
  ): boolean {
    if (this.beat === 'INACTIVE') return false

    const dt = Math.min(0.05, Math.max(0.001, rawDeltaSec))
    this.beatElapsedSec += dt

    // 暗轉正臉台詞結束 -> 進入各類型專屬實戰運鏡
    if (this.beat === 'CASTER_PORTRAIT' && phase === 'ACTIVE_REALTIME') {
      if (this.activeArchetype === 'TRANSFORMATION') {
        this.onUltimateEnded()
      } else {
        this.beat = 'ACTION_EXECUTION'
        this.beatElapsedSec = 0
        this.desiredRollRad = 0
      }
    }

    // 非鎖定過場下，受擊特寫倒數結束後自動退回該大招的主視角
    if (this.beat === 'VICTIM_FOCUS' && phase === 'ACTIVE_REALTIME') {
      this.victimFocusHoldSec -= dt
      if (this.victimFocusHoldSec <= 0) {
        this.beat = 'ACTION_EXECUTION'
        this.beatElapsedSec = 0
        this.desiredRollRad = 0
      }
    }

    if (this.beat === 'CASTER_PORTRAIT') {
      this.computeCasterPortrait(caster)
    } else if (this.beat === 'ACTION_EXECUTION') {
      this.computeArchetypeExecutionCamera(dt, caster, allAliveFighters, stageHalfWidth, defaultCamPos, defaultLookAt)
    } else if (this.beat === 'VICTIM_FOCUS') {
      this.computeArchetypeVictimCamera(dt, caster, victims, stageHalfWidth)
    } else if (this.beat === 'RETURN_BLEND') {
      if (!this._returnSnapshotTaken) {
        this._returnStartPos.copy(this.desiredCamPos)
        this._returnStartLook.copy(this.desiredLookAt)
        this._returnSnapshotTaken = true
      }
      const t = Math.min(1, this.beatElapsedSec / 0.35)
      const smooth = t * t * (3 - 2 * t)
      this.desiredLookAt.lerpVectors(this._returnStartLook, defaultLookAt, smooth)
      this.desiredCamPos.lerpVectors(this._returnStartPos, defaultCamPos, smooth)
      this.desiredRollRad = 0
      if (t >= 1) {
        this.beat = 'INACTIVE'
        this._returnSnapshotTaken = false
        this.victimIds.clear()
        return false
      }
    }

    return true
  }

  /** 正臉台詞特寫 (保持角色完整入鏡、不歪頭) */
  private computeCasterPortrait(caster: CameraTargetSnapshot) {
    const progress = Math.min(1, this.beatElapsedSec / 0.22)
    const ease = 1 - Math.pow(1 - progress, 3)
    const distZ = THREE.MathUtils.lerp(7.0, 5.4, ease)

    this.desiredLookAt.set(
      caster.position.x + caster.facingSign * 0.12,
      caster.position.y + 0.55,
      0,
    )
    this.desiredCamPos.set(
      caster.position.x + caster.facingSign * 0.45,
      caster.position.y + 0.72,
      distZ,
    )
    this.desiredRollRad = 0
  }

  /** 各大招種類的「釋放中主運鏡」 */
  private computeArchetypeExecutionCamera(
    dt: number,
    caster: CameraTargetSnapshot,
    allAlive: readonly CameraTargetSnapshot[],
    stageHalfWidth: number,
    defaultCamPos: THREE.Vector3,
    defaultLookAt: THREE.Vector3,
  ) {
    switch (this.activeArchetype) {
      case 'DASH_GRAB': {
        const lerpFactor = 1 - Math.exp(-5.5 * dt)
        const targetX = THREE.MathUtils.lerp(defaultLookAt.x, caster.position.x + caster.facingSign * 1.1, 0.35)
        const targetY = THREE.MathUtils.lerp(defaultLookAt.y, caster.position.y + 0.7, 0.35)
        const targetZ = Math.max(10.5, defaultCamPos.z * 0.85)
        this.desiredLookAt.lerp(this._tmpLook.set(targetX, targetY, 0), lerpFactor)
        this.desiredCamPos.lerp(this._tmpPos.set(targetX, targetY + 0.8, targetZ), lerpFactor)
        this.desiredRollRad = 0
        break
      }

      case 'FULLSCREEN_BEAM': {
        const lerpFactor = 1 - Math.exp(-4.5 * dt)
        const stageWideZ = Math.max(14.0, stageHalfWidth * 2.05)
        this.desiredLookAt.lerp(this._tmpLook.set(0, 1.6, 0), lerpFactor)
        this.desiredCamPos.lerp(this._tmpPos.set(0, 2.3, stageWideZ), lerpFactor)
        this.desiredRollRad = 0
        break
      }

      case 'RETICLE_SNIPE': {
        const lerpFactor = 1 - Math.exp(-4.5 * dt)
        this.computeGroupBoundingBox(allAlive, this._groupCenter)
        const snipeZ = THREE.MathUtils.clamp(
          Math.max(this._tmpSpanX * 0.85, stageHalfWidth * 2.1),
          14.5,
          18.5,
        )
        this.desiredLookAt.lerp(this._tmpLook.set(0, 1.8, 0), lerpFactor)
        this.desiredCamPos.lerp(this._tmpPos.set(0, 2.4, snipeZ), lerpFactor)
        this.desiredRollRad = 0
        break
      }

      case 'TRANSFORMATION':
        break
    }
  }

  /** 各大招種類的「打中人後的受擊構圖運鏡」（取施放者與受擊者中點，保持舒適景深） */
  private computeArchetypeVictimCamera(
    dt: number,
    caster: CameraTargetSnapshot,
    victims: readonly CameraTargetSnapshot[],
    stageHalfWidth: number,
  ) {
    const hasVictims = this.computeGroupBoundingBox(victims, this._victimCentroid)
    const target = hasVictims ? this._victimCentroid : caster.position
    const midX = (caster.position.x + target.x) * 0.5
    const midY = (caster.position.y + target.y) * 0.5 + 0.6
    const pairSpan = Math.hypot(caster.position.x - target.x, caster.position.y - target.y)
    const lerpFactor = 1 - Math.exp(-5.5 * dt)

    switch (this.activeArchetype) {
      case 'DASH_GRAB':
      case 'TRANSFORMATION': {
        const zoomZ = THREE.MathUtils.clamp(Math.max(8.2, 6.2 + Math.max(pairSpan, this._tmpSpanX) * 0.85), 8.2, 13.5)
        this.desiredLookAt.lerp(
          this._tmpLook.set(midX, midY, 0),
          lerpFactor,
        )
        this.desiredCamPos.lerp(
          this._tmpPos.set(midX, midY + 0.55, zoomZ),
          lerpFactor,
        )
        this.desiredRollRad = 0
        break
      }

      case 'FULLSCREEN_BEAM': {
        const baseWideZ = Math.max(13.8, stageHalfWidth * 2.05)
        const focusZ = Math.max(11.5, baseWideZ * 0.84)
        const blendedX = target.x * 0.25
        const blendedY = THREE.MathUtils.lerp(1.7, target.y + 0.8, 0.25)

        this.desiredLookAt.lerp(this._tmpLook.set(blendedX, blendedY, 0), lerpFactor)
        this.desiredCamPos.lerp(
          this._tmpPos.set(blendedX, blendedY + 0.5, focusZ),
          lerpFactor,
        )
        this.desiredRollRad = 0
        break
      }

      case 'RETICLE_SNIPE': {
        const snipeHitZ = THREE.MathUtils.clamp(Math.max(9.2, 7.2 + Math.max(pairSpan, this._tmpSpanX) * 0.65), 9.2, 13.5)
        this.desiredLookAt.lerp(
          this._tmpLook.set(midX, midY, 0),
          lerpFactor,
        )
        this.desiredCamPos.lerp(
          this._tmpPos.set(midX, midY + 0.6, snipeHitZ),
          lerpFactor,
        )
        this.desiredRollRad = 0
        break
      }
    }
  }

  private computeGroupBoundingBox(
    targets: readonly CameraTargetSnapshot[],
    outCenter: THREE.Vector3,
  ): boolean {
    let minX = Infinity
    let maxX = -Infinity
    let minY = Infinity
    let maxY = -Infinity
    let count = 0

    for (let i = 0; i < targets.length; i++) {
      const t = targets[i]
      if (t.isDead) continue
      count++
      if (t.position.x < minX) minX = t.position.x
      if (t.position.x > maxX) maxX = t.position.x
      if (t.position.y < minY) minY = t.position.y
      if (t.position.y > maxY) maxY = t.position.y
    }

    if (count === 0) {
      this._tmpSpanX = 0
      this._tmpSpanY = 0
      return false
    }

    this._tmpSpanX = maxX - minX
    this._tmpSpanY = maxY - minY
    outCenter.set((minX + maxX) * 0.5, (minY + maxY) * 0.5 + 0.8, 0)
    return true
  }
}

export const ultimateCameraDirector = new ArchetypeUltimateCameraDirector()
