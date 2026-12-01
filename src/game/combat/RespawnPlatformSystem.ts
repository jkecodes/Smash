import * as THREE from 'three'

export type RespawnStage = 'NONE' | 'DESCENDING' | 'HOVERING' | 'DISSOLVING'

interface RespawnPlatformSlot {
  inUse: boolean
  fighterId: number
  stage: RespawnStage
  elapsedFrames: number
  spawnX: number
  startY: number
  targetHoverY: number
  currentY: number
  meshGroup: THREE.Group
  discMesh: THREE.Mesh
  ringMesh: THREE.Mesh
}

export interface RespawnableFighter {
  id: number
  position: THREE.Vector3
  velocity: THREE.Vector2
  isGrounded: boolean
  invincibleFramesRemaining: number
  isOnRespawnPlatform: boolean
  /** 玩家本幀是否有輸入移動、跳躍、攻擊或防禦 */
  hasAnyActionInput: boolean
}

/**
 * 60Hz 發光復活台圓盤系統（RespawnPlatformSystem，Zero-Allocation）：
 * 1. DESCENDING（36 幀 Cubic Ease-Out 從高空緩降，期間角色無敵鎖定）
 * 2. HOVERING（最多 210 幀 / 3.5 秒懸停保護，緩慢上下呼吸與光環旋轉）
 * 3. Active Dismount（玩家輸入移動 / 跳躍 / 攻擊 / 防禦或超時立刻離台並賦予 110 幀 / 1.83 秒離台無敵）
 * 4. DISSOLVING（14 幀縮小淡出消散），進入獨立大招雙場景時透過 setAllVisible(false) 完全隱藏隔離。
 */
export class RespawnPlatformSystem {
  public readonly rootGroup: THREE.Group
  private readonly slots: RespawnPlatformSlot[] = []
  private readonly MAX_PLAYERS = 8

  private readonly DESCEND_FRAMES = 36
  private readonly MAX_HOVER_FRAMES = 210
  private readonly DISSOLVE_FRAMES = 14
  private readonly POST_DISMOUNT_INVINCIBLE_FRAMES = 110

  private readonly discGeom: THREE.CylinderGeometry
  private readonly ringGeom: THREE.RingGeometry
  private readonly discMat: THREE.MeshStandardMaterial
  private readonly ringMat: THREE.MeshBasicMaterial

  constructor(mainStageGroup: THREE.Group = new THREE.Group()) {
    this.rootGroup = mainStageGroup
    this.discGeom = new THREE.CylinderGeometry(0.95, 0.75, 0.14, 24)
    this.ringGeom = new THREE.RingGeometry(1.02, 1.18, 32)
    this.ringGeom.rotateX(-Math.PI * 0.5)

    this.discMat = new THREE.MeshStandardMaterial({
      color: 0xeef8ff,
      emissive: 0x55ccff,
      emissiveIntensity: 0.65,
      transparent: true,
      opacity: 0.88,
    })
    this.ringMat = new THREE.MeshBasicMaterial({
      color: 0x88f0ff,
      transparent: true,
      opacity: 0.85,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })

    for (let i = 0; i < this.MAX_PLAYERS; i++) {
      const meshGroup = new THREE.Group()
      meshGroup.visible = false

      const discMesh = new THREE.Mesh(this.discGeom, this.discMat)
      const ringMesh = new THREE.Mesh(this.ringGeom, this.ringMat)
      ringMesh.position.y = 0.08

      meshGroup.add(discMesh, ringMesh)
      this.rootGroup.add(meshGroup)

      this.slots.push({
        inUse: false,
        fighterId: -1,
        stage: 'NONE',
        elapsedFrames: 0,
        spawnX: 0,
        startY: 0,
        targetHoverY: 0,
        currentY: 0,
        meshGroup,
        discMesh,
        ringMesh,
      })
    }
  }

  public spawnRespawnPlatform(
    fighter: RespawnableFighter,
    spawnX: number,
    stageTopY: number,
    customHoverY?: number,
  ): void {
    const slot = this.acquireSlot(fighter.id)
    if (!slot) return

    const hoverY = customHoverY !== undefined ? customHoverY : stageTopY + 2.8
    slot.stage = 'DESCENDING'
    slot.elapsedFrames = 0
    slot.spawnX = spawnX
    slot.startY = Math.max(stageTopY + 6.5, hoverY + 3.7)
    slot.targetHoverY = hoverY
    slot.currentY = slot.startY

    slot.meshGroup.visible = true
    slot.meshGroup.scale.setScalar(1.0)
    slot.meshGroup.position.set(spawnX, slot.currentY, 0)

    fighter.isOnRespawnPlatform = true
    fighter.isGrounded = true
    fighter.velocity.set(0, 0)
    fighter.position.set(spawnX, slot.currentY + 0.07, 0)
    fighter.invincibleFramesRemaining = this.DESCEND_FRAMES + this.MAX_HOVER_FRAMES
  }

  public isFighterOnPlatform(fighterId: number): boolean {
    for (let i = 0; i < this.slots.length; i++) {
      const s = this.slots[i]
      if (s.inUse && s.fighterId === fighterId && (s.stage === 'DESCENDING' || s.stage === 'HOVERING')) {
        return true
      }
    }
    return false
  }

  public getStageForFighter(fighterId: number): RespawnStage {
    for (let i = 0; i < this.slots.length; i++) {
      const s = this.slots[i]
      if (s.inUse && s.fighterId === fighterId) return s.stage
    }
    return 'NONE'
  }

  public updateFighterSlot(
    fighterId: number,
    gameplayDelta: number,
    fighter: RespawnableFighter | null,
  ): void {
    if (gameplayDelta <= 0) return
    const frameStep = gameplayDelta * 60
    for (let i = 0; i < this.slots.length; i++) {
      const slot = this.slots[i]
      if (slot.inUse && slot.fighterId === fighterId) {
        this.stepSlot(slot, frameStep, gameplayDelta, fighter)
        return
      }
    }
  }

  public updateDissolvingSlots(gameplayDelta: number): void {
    if (gameplayDelta <= 0) return
    const frameStep = gameplayDelta * 60
    for (let i = 0; i < this.slots.length; i++) {
      const slot = this.slots[i]
      if (!slot.inUse || slot.stage !== 'DISSOLVING') continue
      this.stepSlot(slot, frameStep, gameplayDelta, null)
    }
  }

  public update(
    gameplayDelta: number,
    getFighter: (id: number) => RespawnableFighter | null,
  ): void {
    if (gameplayDelta <= 0) return
    const frameStep = gameplayDelta * 60
    for (let i = 0; i < this.slots.length; i++) {
      const slot = this.slots[i]
      if (!slot.inUse) continue
      this.stepSlot(slot, frameStep, gameplayDelta, getFighter(slot.fighterId))
    }
  }

  private stepSlot(
    slot: RespawnPlatformSlot,
    frameStep: number,
    gameplayDelta: number,
    fighter: RespawnableFighter | null,
  ): void {
    slot.elapsedFrames += frameStep
    slot.ringMesh.rotation.y += gameplayDelta * 2.4

    if (slot.stage === 'DESCENDING') {
      const t = Math.min(1, slot.elapsedFrames / this.DESCEND_FRAMES)
      const easeOut = 1 - Math.pow(1 - t, 3)
      slot.currentY = THREE.MathUtils.lerp(slot.startY, slot.targetHoverY, easeOut)
      slot.meshGroup.position.y = slot.currentY

      if (fighter) {
        fighter.position.set(slot.spawnX, slot.currentY + 0.07, 0)
        fighter.velocity.set(0, 0)
        fighter.isGrounded = true
        fighter.isOnRespawnPlatform = true
      }

      if (t >= 1) {
        slot.stage = 'HOVERING'
        slot.elapsedFrames = 0
      }
      return
    }

    if (slot.stage === 'HOVERING') {
      const bobY = slot.targetHoverY + Math.sin(slot.elapsedFrames * 0.1) * 0.06
      slot.currentY = bobY
      slot.meshGroup.position.y = bobY

      if (!fighter) {
        this.beginDissolve(slot)
        return
      }

      if (fighter.hasAnyActionInput || slot.elapsedFrames >= this.MAX_HOVER_FRAMES) {
        fighter.isOnRespawnPlatform = false
        fighter.isGrounded = false
        fighter.invincibleFramesRemaining = this.POST_DISMOUNT_INVINCIBLE_FRAMES
        this.beginDissolve(slot)
      } else {
        fighter.position.set(slot.spawnX, bobY + 0.07, 0)
        fighter.velocity.set(0, 0)
        fighter.isGrounded = true
        fighter.isOnRespawnPlatform = true
      }
      return
    }

    if (slot.stage === 'DISSOLVING') {
      const t = Math.min(1, slot.elapsedFrames / this.DISSOLVE_FRAMES)
      const scale = Math.max(0.001, 1.0 - t)
      slot.meshGroup.scale.set(scale, scale, scale)
      if (t >= 1) {
        slot.inUse = false
        slot.fighterId = -1
        slot.stage = 'NONE'
        slot.meshGroup.visible = false
      }
    }
  }

  public setAllVisible(visible: boolean): void {
    for (let i = 0; i < this.slots.length; i++) {
      if (this.slots[i].inUse) {
        this.slots[i].meshGroup.visible = visible
      }
    }
  }

  public clearFighter(fighterId: number): void {
    for (let i = 0; i < this.slots.length; i++) {
      const s = this.slots[i]
      if (s.inUse && s.fighterId === fighterId) {
        s.inUse = false
        s.fighterId = -1
        s.stage = 'NONE'
        s.elapsedFrames = 0
        s.meshGroup.visible = false
      }
    }
  }

  public resetAll(): void {
    for (let i = 0; i < this.slots.length; i++) {
      const s = this.slots[i]
      s.inUse = false
      s.fighterId = -1
      s.stage = 'NONE'
      s.elapsedFrames = 0
      s.meshGroup.visible = false
    }
  }

  public dispose(): void {
    this.resetAll()
    this.discGeom.dispose()
    this.ringGeom.dispose()
    this.discMat.dispose()
    this.ringMat.dispose()
  }

  private beginDissolve(slot: RespawnPlatformSlot): void {
    slot.stage = 'DISSOLVING'
    slot.elapsedFrames = 0
  }

  private acquireSlot(fighterId: number): RespawnPlatformSlot | null {
    for (let i = 0; i < this.slots.length; i++) {
      if (this.slots[i].inUse && this.slots[i].fighterId === fighterId) {
        return this.slots[i]
      }
    }
    for (let i = 0; i < this.slots.length; i++) {
      if (!this.slots[i].inUse) {
        this.slots[i].inUse = true
        this.slots[i].fighterId = fighterId
        return this.slots[i]
      }
    }
    return null
  }
}

export const respawnPlatformSystem = new RespawnPlatformSystem(new THREE.Group())
