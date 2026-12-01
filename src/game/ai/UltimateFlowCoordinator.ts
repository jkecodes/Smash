import * as THREE from 'three'
import type { CharacterId, FighterId } from '../types'
import { ultCinematicStage } from '../ultCinematicStage'
import { ultimateArbiter, type UltimateTimeArbiter } from './UltimateTimeArbiter'
import { captureSlowMoBridge } from './UltimateCaptureSlowMoBridge'
import { ultimateCutsceneRunner, type UltimateCutsceneRunner } from './UltimateCutsceneRunner'
import type { CutsceneKeyframe, UltimateCutsceneSpec } from './UltimateCutsceneSpec'
import {
  ultimateCameraDirector,
  type ArchetypeUltimateCameraDirector,
  type CameraTargetSnapshot,
  type UltimateArchetype,
} from './ArchetypeUltimateCameraDirector'

export interface UltimateActivationConfig {
  archetype: UltimateArchetype
  charId: CharacterId
  superFreezeFrames: number
  /** DASH_GRAB 突進抓取需先在即時物理中衝出判定，命中後才凍結切入場景 */
  skipSuperFreezeOnStart?: boolean
  cutsceneSpec?: UltimateCutsceneSpec
}

/**
 * 統一大招流程調度器（UltimateFlowCoordinator）：
 * 將四種大招生命週期（DASH_GRAB / FULLSCREEN_BEAM / RETICLE_SNIPE / TRANSFORMATION）
 * 統一收斂到時間仲裁器、客製化過場舞台與分流鏡頭導演的單一協調入口。
 */
export class UltimateFlowCoordinator {
  private activeArchetype: UltimateArchetype | null = null
  private activeCasterId: FighterId | null = null
  private activeCharId: CharacterId | null = null
  private activeCutsceneSpec: UltimateCutsceneSpec | null = null

  public readonly desiredCamPos = new THREE.Vector3()
  public readonly desiredLookAt = new THREE.Vector3()
  public desiredRollRad = 0
  public desiredFov = 40
  private readonly _captureImpactVec = new THREE.Vector3()

  constructor(
    private readonly timeArbiter: UltimateTimeArbiter,
    private readonly cutsceneRunner: UltimateCutsceneRunner,
    private readonly cameraDirector: ArchetypeUltimateCameraDirector,
  ) { }

  public getActiveArchetype(): UltimateArchetype | null {
    return this.activeArchetype
  }

  public getActiveCasterId(): FighterId | null {
    return this.activeCasterId
  }

  /** 步驟 1：大招啟動瞬間呼叫 */
  public activateUltimate(casterId: FighterId, config: UltimateActivationConfig) {
    this.activeArchetype = config.archetype
    this.activeCasterId = casterId
    this.activeCharId = config.charId
    this.activeCutsceneSpec = config.cutsceneSpec ?? null

    this.cameraDirector.onUltimateStarted(config.archetype)
    if (config.skipSuperFreezeOnStart) {
      this.timeArbiter.enterActiveRealtime(casterId)
    } else {
      this.timeArbiter.triggerSuperFreeze(casterId, config.superFreezeFrames)
    }
  }

  /** 步驟 2：大招判定抓中人或光束/狙擊/變身終結技打中人時呼叫，自動依類型分流 */
  public onUltimateHitConnected(opts: {
    casterId: FighterId
    charId: CharacterId
    victimIds: readonly FighterId[]
    anchorX: number
    anchorY: number
    facingSign: 1 | -1
    isFinalHit?: boolean
    enterCutsceneStage?: boolean
  }) {
    if (!this.activeArchetype) return

    // 分支 A：近戰突進抓取型 (DASH_GRAB) 抓到目標 -> 先執行 8f 定格 + 12f 0.15x 慢動作推近，再切入獨立大招過場舞台
    if (
      this.activeArchetype === 'DASH_GRAB' &&
      opts.enterCutsceneStage &&
      this.activeCutsceneSpec &&
      !this.cutsceneRunner.isRunning &&
      opts.victimIds.length > 0
    ) {
      const startStage = () => {
        if (!this.activeCutsceneSpec || this.cutsceneRunner.isRunning) return
        this.timeArbiter.enterCinematicCapture(opts.casterId, opts.victimIds)
        this.cutsceneRunner.start({
          spec: this.activeCutsceneSpec,
          charId: opts.charId,
          casterId: opts.casterId,
          victimIds: opts.victimIds,
          anchorX: opts.anchorX,
          anchorY: opts.anchorY,
          facingSign: opts.facingSign,
        })
        for (let i = 0; i < opts.victimIds.length; i++) {
          this.cameraDirector.recordVictim(opts.victimIds[i], false)
        }
      }
      if (!captureSlowMoBridge.isActive) {
        this._captureImpactVec.set(opts.anchorX, opts.anchorY, 0)
        captureSlowMoBridge.triggerCaptureSequence(this._captureImpactVec, 8, 12, startStage)
      } else {
        startStage()
      }
      return
    }

    // 分支 B：FULLSCREEN_BEAM (偏移35%) / RETICLE_SNIPE (0.55s中距焦點) / TRANSFORMATION (僅終結技切特寫)
    for (let i = 0; i < opts.victimIds.length; i++) {
      this.cameraDirector.recordVictim(opts.victimIds[i], !!opts.isFinalHit)
    }
  }

  /** 步驟 3：大招結束、揮空或被重置時統一清理狀態與過場舞台 */
  public terminateUltimate(hardReset = false) {
    captureSlowMoBridge.reset()
    this.activeArchetype = null
    this.activeCasterId = null
    this.activeCharId = null
    this.activeCutsceneSpec = null

    if (this.cutsceneRunner.isRunning) {
      if (hardReset) this.cutsceneRunner.abort()
      else this.cutsceneRunner.finishAndRestoreMainStage()
    } else if (hardReset) {
      ultCinematicStage.exit()
    }

    this.timeArbiter.endUltimate()
    if (hardReset) {
      this.cameraDirector.reset()
    } else {
      this.cameraDirector.onUltimateEnded()
    }
  }

  /**
   * 步驟 4：主渲染迴圈鏡頭驅動（先檢查獨立過場 CutsceneRunner，再交由 ArchetypeUltimateCameraDirector）
   * @returns true 代表由大招流程控制鏡頭
   */
  public updateVisualsAndCamera(
    rawDeltaSec: number,
    caster: CameraTargetSnapshot,
    victims: readonly CameraTargetSnapshot[],
    allAliveFighters: readonly CameraTargetSnapshot[],
    stageHalfWidth: number,
    defaultCamPos: THREE.Vector3,
    defaultLookAt: THREE.Vector3,
    onCutsceneHitEvent?: (hit: NonNullable<CutsceneKeyframe['hitEvent']>, victimIds: readonly FighterId[]) => void,
    onCutsceneFinished?: (spec: UltimateCutsceneSpec, facingSign: 1 | -1, victimIds: readonly FighterId[]) => void,
  ): boolean {
    if (this.cutsceneRunner.isRunning) {
      const stillRunning = this.cutsceneRunner.update(
        rawDeltaSec,
        caster.position.x,
        Math.max(0.8, caster.position.y),
        onCutsceneHitEvent,
        (spec, dir, vIds) => {
          onCutsceneFinished?.(spec, dir, vIds)
          this.terminateUltimate(false)
        },
      )
      if (stillRunning) {
        this.desiredCamPos.copy(this.cutsceneRunner.currentCamPos)
        this.desiredLookAt.copy(this.cutsceneRunner.currentCamLookAt)
        this.desiredRollRad = this.cutsceneRunner.currentCamRollRad
        this.desiredFov = this.cutsceneRunner.currentCamFov
        return true
      }
    }

    const dirActive = this.cameraDirector.update(
      rawDeltaSec,
      this.timeArbiter.state.phase,
      caster,
      victims,
      allAliveFighters,
      stageHalfWidth,
      defaultCamPos,
      defaultLookAt,
    )
    if (dirActive) {
      this.desiredCamPos.copy(this.cameraDirector.desiredCamPos)
      this.desiredLookAt.copy(this.cameraDirector.desiredLookAt)
      this.desiredRollRad = this.cameraDirector.desiredRollRad
      this.desiredFov =
        this.cameraDirector.getActiveBeat() === 'VICTIM_FOCUS' &&
          this.cameraDirector.getActiveArchetype() !== 'FULLSCREEN_BEAM'
          ? 35
          : 42
      return true
    }

    return false
  }
}

export const ultimateFlow = new UltimateFlowCoordinator(
  ultimateArbiter,
  ultimateCutsceneRunner,
  ultimateCameraDirector,
)
