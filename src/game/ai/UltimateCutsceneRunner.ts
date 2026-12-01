import * as THREE from 'three'
import type { CharacterId, FighterId } from '../types'
import { ultCinematicStage } from '../ultCinematicStage'
import type { CutsceneKeyframe, UltimateCutsceneSpec } from './UltimateCutsceneSpec'

export interface CutsceneParticipant {
  id: FighterId
  positionX: number
  positionY: number
  facingSign: 1 | -1
}

/**
 * 大招客製化異空間過場關鍵影格播放器（Zero-Allocation）：
 * 僅在 DASH_GRAB 抓到目標時接管主舞台視覺、隔離旁觀玩家、依關鍵影格插值推拉運鏡，並在最後一幀還原主舞台。
 */
export class UltimateCutsceneRunner {
  public readonly currentCamPos = new THREE.Vector3()
  public readonly currentCamLookAt = new THREE.Vector3()
  public currentCamRollRad = 0
  public currentCamFov = 38

  public isRunning = false
  public elapsedFrames = 0
  public nextHitKeyframeIdx = 0
  public spec: UltimateCutsceneSpec | null = null
  public casterId: FighterId | null = null
  public charId: CharacterId | null = null
  public victimIds: FighterId[] = []
  public anchorX = 0
  public anchorY = 1
  public facingSign: 1 | -1 = 1

  public start(opts: {
    spec: UltimateCutsceneSpec
    charId: CharacterId
    casterId: FighterId
    victimIds: readonly FighterId[]
    anchorX: number
    anchorY: number
    facingSign: 1 | -1
  }) {
    this.spec = opts.spec
    this.charId = opts.charId
    this.casterId = opts.casterId
    this.victimIds = Array.from(opts.victimIds)
    this.anchorX = opts.anchorX
    this.anchorY = opts.anchorY
    this.facingSign = opts.facingSign
    this.elapsedFrames = 0
    this.nextHitKeyframeIdx = 0
    this.isRunning = true

    const k0 = opts.spec.keyframes[0]
    if (k0) {
      this.currentCamPos.set(
        opts.anchorX + k0.camOffset[0] * opts.facingSign,
        opts.anchorY + k0.camOffset[1],
        k0.camOffset[2],
      )
      this.currentCamLookAt.set(
        opts.anchorX + k0.lookOffset[0] * opts.facingSign,
        opts.anchorY + k0.lookOffset[1],
        k0.lookOffset[2],
      )
      this.currentCamRollRad = k0.rollRad * opts.facingSign
      this.currentCamFov = k0.fov ?? 38
    }

    ultCinematicStage.enter({
      charId: opts.charId,
      casterId: opts.casterId,
      victimIds: this.victimIds,
      anchorX: opts.anchorX,
      anchorY: opts.anchorY,
      stageMode: 'FULL_SWAP',
      durationMs: Math.round((opts.spec.totalDurationFrames / 60) * 1000) + 350,
    })
  }

  public update(
    rawDeltaSec: number,
    anchorX: number,
    anchorY: number,
    onHitEvent?: (hit: NonNullable<CutsceneKeyframe['hitEvent']>, victimIds: readonly FighterId[]) => void,
    onFinished?: (spec: UltimateCutsceneSpec, facingSign: 1 | -1, victimIds: readonly FighterId[]) => void,
  ): boolean {
    if (!this.isRunning || !this.spec) return false

    this.anchorX = anchorX
    this.anchorY = anchorY
    this.elapsedFrames += Math.min(0.05, Math.max(0.001, rawDeltaSec)) * 60

    const kfs = this.spec.keyframes
    while (this.nextHitKeyframeIdx < kfs.length) {
      const kf = kfs[this.nextHitKeyframeIdx]
      if (this.elapsedFrames < kf.frame) break
      if (kf.hitEvent) onHitEvent?.(kf.hitEvent, this.victimIds)
      this.nextHitKeyframeIdx++
    }

    let prev = kfs[0]
    let next = kfs[kfs.length - 1]
    for (let i = 0; i < kfs.length - 1; i++) {
      if (this.elapsedFrames >= kfs[i].frame && this.elapsedFrames <= kfs[i + 1].frame) {
        prev = kfs[i]
        next = kfs[i + 1]
        break
      }
    }

    if (prev && next) {
      const span = Math.max(1, next.frame - prev.frame)
      const u = THREE.MathUtils.clamp((this.elapsedFrames - prev.frame) / span, 0, 1)
      const smooth = u * u * (3 - 2 * u)
      const s = this.facingSign

      this.currentCamPos.set(
        anchorX + THREE.MathUtils.lerp(prev.camOffset[0], next.camOffset[0], smooth) * s,
        anchorY + THREE.MathUtils.lerp(prev.camOffset[1], next.camOffset[1], smooth),
        THREE.MathUtils.lerp(prev.camOffset[2], next.camOffset[2], smooth),
      )
      this.currentCamLookAt.set(
        anchorX + THREE.MathUtils.lerp(prev.lookOffset[0], next.lookOffset[0], smooth) * s,
        anchorY + THREE.MathUtils.lerp(prev.lookOffset[1], next.lookOffset[1], smooth),
        THREE.MathUtils.lerp(prev.lookOffset[2], next.lookOffset[2], smooth),
      )
      this.currentCamRollRad = THREE.MathUtils.lerp(prev.rollRad, next.rollRad, smooth) * s
      this.currentCamFov = THREE.MathUtils.lerp(prev.fov ?? 38, next.fov ?? 38, smooth)
    }

    if (this.elapsedFrames >= this.spec.totalDurationFrames) {
      const finishedSpec = this.spec
      const dir = this.facingSign
      const vIds = this.victimIds
      this.finishAndRestoreMainStage()
      onFinished?.(finishedSpec, dir, vIds)
      return false
    }

    return true
  }

  public finishAndRestoreMainStage() {
    if (!this.isRunning) return
    this.isRunning = false
    this.spec = null
    this.casterId = null
    this.charId = null
    this.victimIds = []
    this.elapsedFrames = 0
    this.nextHitKeyframeIdx = 0
    ultCinematicStage.exit()
  }

  public abort() {
    this.isRunning = false
    this.spec = null
    this.casterId = null
    this.charId = null
    this.victimIds = []
    this.elapsedFrames = 0
    this.nextHitKeyframeIdx = 0
    ultCinematicStage.exit()
  }
}

export const ultimateCutsceneRunner = new UltimateCutsceneRunner()
