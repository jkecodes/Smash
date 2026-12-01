import * as THREE from 'three'
import type { FighterId } from '../types'
import type { UltimateTriggerSpec } from './UltimateTriggerHitboxEvaluator'

interface TelegraphPoolSlot {
  inUse: boolean
  ownerId: FighterId | null
  rootGroup: THREE.Group
  coneMesh: THREE.Mesh
  novaRingMesh: THREE.Mesh
  vortexOuterRing: THREE.Mesh
  vortexInnerCore: THREE.Mesh
  runeBaseRing: THREE.Mesh
  runeColumnMesh: THREE.Mesh
  capsuleBeamMesh: THREE.Mesh
}

/**
 * 零每幀配置大招起手判定範圍視覺化器（UltimateTriggerTelegraphVisualizer）：
 * 於初始化時一次性預建 4 組共享幾何體與材質的物件池，戰鬥中僅切換 `visible` 與縮放／顏色，
 * 在主戰場上直觀標示 5 種起手判定範圍（突進膠囊軌道、前方扇形氣浪、黑洞吸力圈、地面延遲光柱、周身爆發環）。
 */
export class UltimateTriggerTelegraphVisualizer {
  private readonly pool: TelegraphPoolSlot[] = []
  private readonly MAX_CONCURRENT_TELEGRAPHS = 4

  private readonly sharedUnitRingGeom = new THREE.RingGeometry(0.86, 1.0, 36)
  private readonly sharedUnitDiscGeom = new THREE.CircleGeometry(1.0, 36)
  private readonly sharedUnitCylinderGeom = new THREE.CylinderGeometry(1.0, 1.0, 1.0, 24, 1, true)
  private readonly sharedUnitPlaneGeom = new THREE.PlaneGeometry(1.0, 1.0)
  private readonly sharedConeGeom = new THREE.CircleGeometry(1.0, 28, -Math.PI / 3, (Math.PI * 2) / 3)

  constructor(private readonly mainStageGroup: THREE.Group) {
    for (let i = 0; i < this.MAX_CONCURRENT_TELEGRAPHS; i++) {
      this.pool.push(this.createPoolSlot())
    }
  }

  private createPoolSlot(): TelegraphPoolSlot {
    const rootGroup = new THREE.Group()
    rootGroup.visible = false

    const makeAdditiveMat = (hex: number, opacity: number) =>
      new THREE.MeshBasicMaterial({
        color: hex,
        transparent: true,
        opacity,
        side: THREE.DoubleSide,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      })

    const coneMesh = new THREE.Mesh(this.sharedConeGeom, makeAdditiveMat(0x44eeff, 0.35))
    const novaRingMesh = new THREE.Mesh(this.sharedUnitRingGeom, makeAdditiveMat(0xffaa33, 0.65))
    const vortexOuterRing = new THREE.Mesh(this.sharedUnitRingGeom, makeAdditiveMat(0xaa44ff, 0.45))
    const vortexInnerCore = new THREE.Mesh(this.sharedUnitDiscGeom, makeAdditiveMat(0xff2266, 0.55))

    const runeBaseRing = new THREE.Mesh(this.sharedUnitRingGeom, makeAdditiveMat(0x00ffcc, 0.72))
    runeBaseRing.rotation.x = -Math.PI * 0.5
    const runeColumnMesh = new THREE.Mesh(this.sharedUnitCylinderGeom, makeAdditiveMat(0x00ffcc, 0.32))
    const capsuleBeamMesh = new THREE.Mesh(this.sharedUnitPlaneGeom, makeAdditiveMat(0x66f0ff, 0.38))

    rootGroup.add(
      coneMesh,
      novaRingMesh,
      vortexOuterRing,
      vortexInnerCore,
      runeBaseRing,
      runeColumnMesh,
      capsuleBeamMesh,
    )
    this.mainStageGroup.add(rootGroup)

    return {
      inUse: false,
      ownerId: null,
      rootGroup,
      coneMesh,
      novaRingMesh,
      vortexOuterRing,
      vortexInnerCore,
      runeBaseRing,
      runeColumnMesh,
      capsuleBeamMesh,
    }
  }

  public syncTelegraph(
    ownerId: FighterId,
    worldPos: THREE.Vector3,
    facingSign: 1 | -1,
    spec: UltimateTriggerSpec,
    progressRatio: number,
    isActiveHitboxFrame: boolean,
    colorHex?: number,
  ) {
    const slot = this.acquireSlotForOwner(ownerId)
    if (!slot) return

    slot.rootGroup.visible = true
    this.hideAllSubMeshes(slot)

    const flashBoost = isActiveHitboxFrame ? 1.65 : 1.0
    const tintHex = colorHex ?? 0x44eeff

    switch (spec.shape) {
      case 'SWEPT_CAPSULE': {
        slot.capsuleBeamMesh.visible = true
        const len = Math.max(1.2, spec.predictedDashLength ?? 5.0)
        const height = spec.radius * 2.0
        slot.capsuleBeamMesh.position.set(worldPos.x + facingSign * (len * 0.5), worldPos.y + 0.85, 0.05)
        slot.capsuleBeamMesh.scale.set(len, height, 1)
        const mat = slot.capsuleBeamMesh.material as THREE.MeshBasicMaterial
        mat.color.setHex(isActiveHitboxFrame ? 0xffffff : tintHex)
        mat.opacity = Math.min(0.85, 0.34 * flashBoost)
        break
      }

      case 'FRONT_CONE': {
        slot.coneMesh.visible = true
        const expandScale = spec.radius * (0.45 + 0.55 * Math.min(1, progressRatio * 1.4))
        slot.coneMesh.position.set(worldPos.x, worldPos.y + 0.85, 0.05)
        slot.coneMesh.scale.set(expandScale * facingSign, expandScale, 1)
        const mat = slot.coneMesh.material as THREE.MeshBasicMaterial
        mat.color.setHex(isActiveHitboxFrame ? 0xffffff : tintHex)
        mat.opacity = Math.min(0.8, 0.35 * flashBoost)
        break
      }

      case 'VORTEX_VACUUM': {
        slot.vortexOuterRing.visible = true
        slot.vortexInnerCore.visible = true

        const cx = worldPos.x + facingSign * 1.4
        const cy = worldPos.y + 1.0
        const pulse = 1.0 - ((progressRatio * 3.0) % 1.0) * 0.45
        const outerR = (spec.vacuumOuterRadius ?? 4.6) * pulse

        slot.vortexOuterRing.position.set(cx, cy, 0.04)
        slot.vortexOuterRing.scale.set(outerR, outerR, 1)
        ;(slot.vortexOuterRing.material as THREE.MeshBasicMaterial).color.setHex(tintHex)

        slot.vortexInnerCore.position.set(cx, cy, 0.06)
        slot.vortexInnerCore.scale.set(spec.radius, spec.radius, 1)
        break
      }

      case 'GROUND_RUNE': {
        slot.runeBaseRing.visible = true
        const r = spec.radius
        slot.runeBaseRing.position.set(worldPos.x, Math.max(0.03, worldPos.y - 0.8), 0)
        slot.runeBaseRing.scale.set(r, r, 1)
        slot.runeBaseRing.rotation.z += 0.08
        ;(slot.runeBaseRing.material as THREE.MeshBasicMaterial).color.setHex(tintHex)

        if (isActiveHitboxFrame) {
          slot.runeColumnMesh.visible = true
          const colH = spec.runeColumnHeight ?? 4.8
          slot.runeColumnMesh.position.set(worldPos.x, Math.max(0, worldPos.y - 0.8) + colH * 0.5, 0)
          slot.runeColumnMesh.scale.set(r * 0.92, colH, r * 0.92)
          ;(slot.runeColumnMesh.material as THREE.MeshBasicMaterial).color.setHex(tintHex)
        }
        break
      }

      case 'RADIAL_NOVA': {
        slot.novaRingMesh.visible = true
        const currentR = THREE.MathUtils.lerp(0.5, spec.radius, Math.min(1, progressRatio))
        slot.novaRingMesh.position.set(worldPos.x, worldPos.y + 0.85, 0.05)
        slot.novaRingMesh.scale.set(currentR, currentR, 1)
        const mat = slot.novaRingMesh.material as THREE.MeshBasicMaterial
        mat.color.setHex(isActiveHitboxFrame ? 0xffffff : tintHex)
        mat.opacity = Math.min(0.9, 0.55 * flashBoost)
        break
      }
    }
  }

  public releaseTelegraph(ownerId: FighterId) {
    for (let i = 0; i < this.pool.length; i++) {
      const slot = this.pool[i]
      if (slot.inUse && slot.ownerId === ownerId) {
        slot.inUse = false
        slot.ownerId = null
        slot.rootGroup.visible = false
      }
    }
  }

  public releaseUnused(activeOwners: ReadonlyMap<FighterId, unknown>) {
    for (let i = 0; i < this.pool.length; i++) {
      const slot = this.pool[i]
      if (slot.inUse && slot.ownerId && !activeOwners.has(slot.ownerId)) {
        slot.inUse = false
        slot.ownerId = null
        slot.rootGroup.visible = false
      }
    }
  }

  public get activeSlotCount(): number {
    let n = 0
    for (let i = 0; i < this.pool.length; i++) if (this.pool[i].inUse) n++
    return n
  }

  public dispose() {
    for (let i = 0; i < this.pool.length; i++) {
      const slot = this.pool[i]
      this.mainStageGroup.remove(slot.rootGroup)
      ;[
        slot.coneMesh,
        slot.novaRingMesh,
        slot.vortexOuterRing,
        slot.vortexInnerCore,
        slot.runeBaseRing,
        slot.runeColumnMesh,
        slot.capsuleBeamMesh,
      ].forEach((m) => (m.material as THREE.Material).dispose())
    }
    this.sharedUnitRingGeom.dispose()
    this.sharedUnitDiscGeom.dispose()
    this.sharedUnitCylinderGeom.dispose()
    this.sharedUnitPlaneGeom.dispose()
    this.sharedConeGeom.dispose()
    this.pool.length = 0
  }

  private acquireSlotForOwner(ownerId: FighterId): TelegraphPoolSlot | null {
    for (let i = 0; i < this.pool.length; i++) {
      if (this.pool[i].inUse && this.pool[i].ownerId === ownerId) {
        return this.pool[i]
      }
    }
    for (let i = 0; i < this.pool.length; i++) {
      if (!this.pool[i].inUse) {
        this.pool[i].inUse = true
        this.pool[i].ownerId = ownerId
        return this.pool[i]
      }
    }
    return null
  }

  private hideAllSubMeshes(slot: TelegraphPoolSlot) {
    slot.coneMesh.visible = false
    slot.novaRingMesh.visible = false
    slot.vortexOuterRing.visible = false
    slot.vortexInnerCore.visible = false
    slot.runeBaseRing.visible = false
    slot.runeColumnMesh.visible = false
    slot.capsuleBeamMesh.visible = false
  }
}
