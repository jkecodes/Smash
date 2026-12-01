import * as THREE from 'three'
import { useAudioStore } from '../audio'

interface ChargeAuraSlot {
  inUse: boolean
  ownerId: number
  hasPlayedMaxDing: boolean
  maxFlashTimerSec: number
  rootGroup: THREE.Group
  innerCoreMesh: THREE.Mesh
  outerRingMesh: THREE.Mesh
  burstFlareMesh: THREE.Mesh
  innerMat: THREE.MeshBasicMaterial
  outerMat: THREE.MeshBasicMaterial
  burstMat: THREE.MeshBasicMaterial
}

/**
 * 零每幀配置猛擊蓄力視覺／音效池（8 槽位對應 8 人亂鬥）：
 * - 0 ~ 60 幀：橘金能量逐漸凝聚漸亮、外環收束加速旋轉
 * - 第 60 幀瞬間：炸出白金色十字星芒閃光 + Web Audio A6→E7 金屬清脆「叮！」提示音
 * - 60 ~ 180 幀：HDR 金光呼吸脈動（觸發 Bloom 輝光）
 */
export class SmashChargeAuraEffectPool {
  public readonly rootGroup: THREE.Group
  private readonly slots: ChargeAuraSlot[] = []
  private readonly MAX_SLOTS = 8

  private readonly sharedDiscGeom = new THREE.CircleGeometry(0.85, 28)
  private readonly sharedRingGeom = new THREE.RingGeometry(0.88, 1.08, 32)
  private readonly sharedStarGeom = new THREE.PlaneGeometry(2.8, 0.22)

  private audioCtx: AudioContext | null = null

  constructor(mainStageGroup?: THREE.Group) {
    this.rootGroup = new THREE.Group()
    if (mainStageGroup) mainStageGroup.add(this.rootGroup)

    for (let i = 0; i < this.MAX_SLOTS; i++) {
      const slotRoot = new THREE.Group()
      slotRoot.visible = false

      const makeMat = () =>
        new THREE.MeshBasicMaterial({
          color: new THREE.Color(1, 1, 1),
          transparent: true,
          opacity: 0,
          side: THREE.DoubleSide,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        })

      const innerMat = makeMat()
      const outerMat = makeMat()
      const burstMat = makeMat()

      const innerCoreMesh = new THREE.Mesh(this.sharedDiscGeom, innerMat)
      const outerRingMesh = new THREE.Mesh(this.sharedRingGeom, outerMat)
      outerRingMesh.position.z = 0.02

      const burstFlareMesh = new THREE.Mesh(this.sharedStarGeom, burstMat)
      const verticalCross = new THREE.Mesh(this.sharedStarGeom, burstMat)
      verticalCross.rotation.z = Math.PI * 0.5
      burstFlareMesh.add(verticalCross)
      burstFlareMesh.position.z = 0.04
      burstFlareMesh.visible = false

      slotRoot.add(innerCoreMesh, outerRingMesh, burstFlareMesh)
      this.rootGroup.add(slotRoot)

      this.slots.push({
        inUse: false,
        ownerId: -1,
        hasPlayedMaxDing: false,
        maxFlashTimerSec: 0,
        rootGroup: slotRoot,
        innerCoreMesh,
        outerRingMesh,
        burstFlareMesh,
        innerMat,
        outerMat,
        burstMat,
      })
    }
  }

  public syncChargeVisuals(
    ownerId: number,
    worldPos: THREE.Vector3,
    isCharging: boolean,
    heldFrames: number,
    fullPowerFrames = 60,
    dt = 1 / 60,
  ): void {
    if (!isCharging) {
      this.releaseSlot(ownerId)
      return
    }

    const slot = this.acquireSlot(ownerId)
    if (!slot) return

    slot.rootGroup.visible = true
    slot.rootGroup.position.set(worldPos.x, worldPos.y + 0.85, 0.12)

    const powerRatio = Math.min(1.0, heldFrames / fullPowerFrames)
    const isAtMaxPower = heldFrames >= fullPowerFrames

    if (isAtMaxPower && !slot.hasPlayedMaxDing) {
      slot.hasPlayedMaxDing = true
      slot.maxFlashTimerSec = 0.16
      slot.burstFlareMesh.visible = true
      slot.burstFlareMesh.scale.setScalar(0.6)
      this.playMaxChargeDingSound()
    }

    if (!isAtMaxPower) {
      slot.innerMat.color.setRGB(1.4 + powerRatio * 1.4, 0.7 + powerRatio * 1.3, 0.15)
      slot.outerMat.color.setRGB(1.8 + powerRatio * 1.6, 1.0 + powerRatio * 1.4, 0.25)

      slot.innerMat.opacity = 0.22 + powerRatio * 0.35
      slot.outerMat.opacity = 0.35 + powerRatio * 0.45

      const coreScale = 0.65 + powerRatio * 0.45
      const ringScale = 1.45 - powerRatio * 0.4
      slot.innerCoreMesh.scale.setScalar(coreScale)
      slot.outerRingMesh.scale.setScalar(ringScale)
      slot.outerRingMesh.rotation.z += dt * (2.5 + powerRatio * 6.0)
    } else {
      const pulse = Math.sin((heldFrames - fullPowerFrames) * 0.45)
      const brightness = 3.2 + pulse * 0.8
      slot.innerMat.color.setRGB(brightness, brightness * 0.78, brightness * 0.22)
      slot.outerMat.color.setRGB(brightness * 1.15, brightness * 0.88, brightness * 0.3)

      slot.innerMat.opacity = 0.52 + pulse * 0.14
      slot.outerMat.opacity = 0.78 + pulse * 0.16

      const breathScale = 1.12 + pulse * 0.12
      slot.innerCoreMesh.scale.setScalar(breathScale)
      slot.outerRingMesh.scale.setScalar(1.08 - pulse * 0.08)
      slot.outerRingMesh.rotation.z += dt * 9.5
    }

    if (slot.maxFlashTimerSec > 0) {
      slot.maxFlashTimerSec -= dt
      const expand = slot.burstFlareMesh.scale.x + dt * 11.0
      slot.burstFlareMesh.scale.setScalar(expand)
      slot.burstMat.color.setRGB(4.5, 3.8, 1.4)
      slot.burstMat.opacity = Math.max(0, slot.maxFlashTimerSec / 0.16)

      if (slot.maxFlashTimerSec <= 0) {
        slot.burstFlareMesh.visible = false
      }
    }
  }

  public releaseSlot(ownerId: number): void {
    for (let i = 0; i < this.MAX_SLOTS; i++) {
      const slot = this.slots[i]
      if (slot.inUse && slot.ownerId === ownerId) {
        slot.inUse = false
        slot.ownerId = -1
        slot.hasPlayedMaxDing = false
        slot.maxFlashTimerSec = 0
        slot.rootGroup.visible = false
        slot.burstFlareMesh.visible = false
        return
      }
    }
  }

  public releaseAll(): void {
    for (let i = 0; i < this.MAX_SLOTS; i++) {
      const slot = this.slots[i]
      slot.inUse = false
      slot.ownerId = -1
      slot.hasPlayedMaxDing = false
      slot.maxFlashTimerSec = 0
      slot.rootGroup.visible = false
      slot.burstFlareMesh.visible = false
    }
  }

  public setAllVisible(visible: boolean): void {
    this.rootGroup.visible = visible
  }

  public dispose(): void {
    this.releaseAll()
    this.sharedDiscGeom.dispose()
    this.sharedRingGeom.dispose()
    this.sharedStarGeom.dispose()
    for (let i = 0; i < this.slots.length; i++) {
      this.slots[i].innerMat.dispose()
      this.slots[i].outerMat.dispose()
      this.slots[i].burstMat.dispose()
    }
  }

  private playMaxChargeDingSound(): void {
    if (typeof window === 'undefined') return
    const { muted, volume } = useAudioStore.getState()
    if (muted || volume <= 0.01) return
    try {
      if (!this.audioCtx) {
        const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext
        if (!AudioCtx) return
        this.audioCtx = new AudioCtx()
      }
      if (this.audioCtx.state === 'suspended') {
        void this.audioCtx.resume()
      }

      const now = this.audioCtx.currentTime
      const osc = this.audioCtx.createOscillator()
      const gain = this.audioCtx.createGain()

      osc.type = 'sine'
      osc.frequency.setValueAtTime(1760, now)
      osc.frequency.exponentialRampToValueAtTime(2637, now + 0.04)

      const peak = Math.min(0.28, Math.max(0.05, 0.16 * volume))
      gain.gain.setValueAtTime(peak, now)
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.24)

      osc.connect(gain)
      gain.connect(this.audioCtx.destination)

      osc.start(now)
      osc.stop(now + 0.25)
    } catch {
      /* 忽略瀏覽器尚未解鎖音訊上下文時的例外 */
    }
  }

  private acquireSlot(ownerId: number): ChargeAuraSlot | null {
    for (let i = 0; i < this.MAX_SLOTS; i++) {
      if (this.slots[i].inUse && this.slots[i].ownerId === ownerId) {
        return this.slots[i]
      }
    }
    for (let i = 0; i < this.MAX_SLOTS; i++) {
      if (!this.slots[i].inUse) {
        this.slots[i].inUse = true
        this.slots[i].ownerId = ownerId
        this.slots[i].hasPlayedMaxDing = false
        this.slots[i].maxFlashTimerSec = 0
        return this.slots[i]
      }
    }
    return null
  }
}

export const smashChargeAuraPool = new SmashChargeAuraEffectPool()
