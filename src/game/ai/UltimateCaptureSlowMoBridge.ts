import * as THREE from 'three'

export type CaptureTransitionStage = 'NONE' | 'IMPACT_FREEZE' | 'DRAMATIC_SLOWMO'

/**
 * 大招起手捕獲兩段式轉場橋接器（UltimateCaptureSlowMoBridge）：
 * 第 1 拍（IMPACT_FREEZE，預設 8 幀，0.0x 完全定格）確立「打中了」的打擊感；
 * 第 2 拍（DRAMATIC_SLOWMO，預設 12 幀，0.15x 極慢動作＋攝影機平滑推進特寫），
 * 隨後無縫交棒切入獨立雙場景大招演出。全程 Zero-Allocation。
 */
export class UltimateCaptureSlowMoBridge {
  private stage: CaptureTransitionStage = 'NONE'
  private stageRemainingSec = 0
  private slowMoDurationSec = 0.2
  private pendingEnterCutscene: (() => void) | null = null

  private readonly _focusTarget = new THREE.Vector3()

  public get isActive(): boolean {
    return this.stage !== 'NONE'
  }

  public get currentStage(): CaptureTransitionStage {
    return this.stage
  }

  public get focusTarget(): THREE.Vector3 {
    return this._focusTarget
  }

  /**
   * 供主物理步進查詢當前全局時間縮放倍率：
   * - IMPACT_FREEZE 期間回傳 0.0（完全定格）
   * - DRAMATIC_SLOWMO 期間回傳 0.15（極慢動作推近特寫）
   * - 其餘時間回傳 1.0
   */
  public getWorldTimeScale(): number {
    if (this.stage === 'IMPACT_FREEZE') return 0.0
    if (this.stage === 'DRAMATIC_SLOWMO') return 0.15
    return 1.0
  }

  /**
   * 當大招起手判定命中目標時觸發兩段式過渡節拍
   */
  public triggerCaptureSequence(
    impactWorldPos: THREE.Vector3,
    freezeFrames = 8,
    slowMoFrames = 12,
    onSequenceFinishedEnterCutscene: () => void,
  ): void {
    this._focusTarget.copy(impactWorldPos)
    this.stage = 'IMPACT_FREEZE'
    this.stageRemainingSec = Math.max(1 / 60, freezeFrames / 60)
    this.slowMoDurationSec = Math.max(1 / 60, slowMoFrames / 60)
    this.pendingEnterCutscene = onSequenceFinishedEnterCutscene
  }

  /**
   * 以真實時間（rawDeltaSec）推進兩段節拍並推動鏡頭特寫拉近
   */
  public update(rawDeltaSec: number, camera?: THREE.PerspectiveCamera): boolean {
    if (this.stage === 'NONE') return false

    this.stageRemainingSec -= rawDeltaSec

    if (this.stage === 'IMPACT_FREEZE') {
      if (this.stageRemainingSec <= 0) {
        this.stage = 'DRAMATIC_SLOWMO'
        this.stageRemainingSec = this.slowMoDurationSec
      }
      return true
    }

    if (this.stage === 'DRAMATIC_SLOWMO') {
      const progress = 1.0 - Math.max(0, this.stageRemainingSec / this.slowMoDurationSec)
      const dt = Math.min(0.05, Math.max(0.001, rawDeltaSec))
      const k = 1 - Math.exp(-9 * dt * (0.4 + 0.6 * progress))

      if (camera) {
        const targetZ = Math.max(7.2, Math.min(camera.position.z, 11.5) * 0.68)
        camera.position.x = THREE.MathUtils.lerp(camera.position.x, this._focusTarget.x, k)
        camera.position.y = THREE.MathUtils.lerp(camera.position.y, this._focusTarget.y + 0.9, k)
        camera.position.z = THREE.MathUtils.lerp(camera.position.z, targetZ, k)
        camera.lookAt(this._focusTarget.x, this._focusTarget.y + 0.8, 0)
        const desiredFov = THREE.MathUtils.lerp(camera.fov, 36, k)
        if (Math.abs(camera.fov - desiredFov) > 0.02) {
          camera.fov = desiredFov
          camera.updateProjectionMatrix()
        }
      }

      if (this.stageRemainingSec <= 0) {
        this.stage = 'NONE'
        const cb = this.pendingEnterCutscene
        this.pendingEnterCutscene = null
        if (cb) cb()
        return false
      }
      return true
    }

    return false
  }

  public reset(): void {
    this.stage = 'NONE'
    this.stageRemainingSec = 0
    this.pendingEnterCutscene = null
  }
}

export const captureSlowMoBridge = new UltimateCaptureSlowMoBridge()
