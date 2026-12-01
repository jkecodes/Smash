import * as THREE from 'three'
import type { FighterId } from '../types'

interface ReparentedActorState {
  fighterId: FighterId
  meshRoot: THREE.Object3D
  originalParent: THREE.Object3D
  slotGroup: THREE.Group
  savedPosition: THREE.Vector3
  savedQuaternion: THREE.Quaternion
  savedScale: THREE.Vector3
}

interface ReparentedEffectsState {
  group: THREE.Object3D
  originalParent: THREE.Object3D
  savedPosition: THREE.Vector3
  savedQuaternion: THREE.Quaternion
  savedScale: THREE.Vector3
}

export interface CinematicStageEnvConfig {
  backdropHex: number
  lightHex: number
  fogHex?: number
  showFloorGuide?: boolean
  stageHalfX?: number
  hideHud?: boolean
}

/**
 * 獨立雙場景大招切換器（Dual-Scene Render Swap，零每幀記憶體配置）：
 * 將客製化大招演出空間放進完全獨立的 `cinematicScene`（擁有獨立燈光、霧效與背景色），
 * 進入大招時把演出角色（施放者與受擊者／全場參戰者）與戰鬥特效群組（投射物、斬擊、隕石、爆光）
 * 暫時轉掛（Reparent）進預先配置好的代理槽位（`slotGroups` 與 `effectsSlotGroup`），
 * 並切換主渲染器直接渲染 `cinematicScene`；確保主舞台地板、平台與遠景 100% 不會穿模或重疊！
 */
export class IsolatedCinematicStageManager {
  public readonly cinematicScene = new THREE.Scene()
  public readonly cinematicCamera = new THREE.PerspectiveCamera(45, 16 / 9, 0.1, 160)

  private isCinematicActive = false
  private studioHudHidden = false
  private readonly hudListeners = new Set<() => void>()
  private readonly reparentedActors: ReparentedActorState[] = []
  private readonly slotGroups: THREE.Group[] = []
  private readonly actorSlotMap = new Map<FighterId, THREE.Group>()

  // 戰鬥特效／投射物／召喚物轉掛槽位與即時對戰邊界輔助線
  public readonly effectsSlotGroup = new THREE.Group()
  private reparentedEffects: ReparentedEffectsState | null = null
  private readonly stageFloorGuide = new THREE.Group()
  private readonly stageGuideSurface: THREE.Mesh
  private readonly stageGuideBorder: THREE.Mesh
  private readonly stageGuideEdgeL: THREE.Mesh
  private readonly stageGuideEdgeR: THREE.Mesh
  private readonly stageGuideMat: THREE.MeshBasicMaterial
  private readonly stageEdgeMat: THREE.MeshBasicMaterial

  // 專屬客製化過場空間燈光（與主戰場完全隔離，不會互染霧效與陰影）
  private readonly ambientLight = new THREE.AmbientLight(0x7c8cc8, 0.5)
  private readonly keyLight = new THREE.DirectionalLight(0x88eeff, 1.45)
  private readonly rimLight = new THREE.DirectionalLight(0xf472b6, 1.15)

  public get isActive(): boolean {
    return this.isCinematicActive
  }

  public isStudioIsolatedHudHidden(): boolean {
    return this.studioHudHidden
  }

  public subscribe(listener: () => void): () => void {
    this.hudListeners.add(listener)
    return () => {
      this.hudListeners.delete(listener)
    }
  }

  private setStudioHudHidden(hidden: boolean): void {
    if (this.studioHudHidden === hidden) return
    this.studioHudHidden = hidden
    this.hudListeners.forEach((listener) => listener())
  }

  constructor() {
    this.cinematicScene.background = new THREE.Color(0x070414)
    this.cinematicScene.fog = new THREE.FogExp2(0x070414, 0.022)

    this.keyLight.position.set(4, 8, 6)
    this.rimLight.position.set(-5, 6, -6)
    this.cinematicScene.add(this.ambientLight, this.keyLight, this.rimLight)

    for (let i = 0; i < 8; i++) {
      const slot = new THREE.Group()
      slot.visible = false
      this.cinematicScene.add(slot)
      this.slotGroups.push(slot)
    }

    this.effectsSlotGroup.visible = false
    this.cinematicScene.add(this.effectsSlotGroup)

    this.stageGuideMat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.16,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      fog: false,
    })
    this.stageEdgeMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.72,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      fog: false,
    })

    this.stageGuideSurface = new THREE.Mesh(new THREE.BoxGeometry(1, 0.08, 2.2), this.stageGuideMat)
    this.stageGuideSurface.position.set(0, -0.04, 0)
    this.stageGuideBorder = new THREE.Mesh(new THREE.BoxGeometry(1, 0.06, 0.14), this.stageEdgeMat)
    this.stageGuideBorder.position.set(0, 0.01, 1.05)
    this.stageGuideEdgeL = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.85, 1.8), this.stageEdgeMat)
    this.stageGuideEdgeR = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.85, 1.8), this.stageEdgeMat)

    this.stageFloorGuide.add(this.stageGuideSurface, this.stageGuideBorder, this.stageGuideEdgeL, this.stageGuideEdgeR)
    this.stageFloorGuide.visible = false
    this.effectsSlotGroup.add(this.stageFloorGuide)
  }

  public onResize(aspectRatio: number) {
    if (!Number.isFinite(aspectRatio) || aspectRatio <= 0) return
    if (Math.abs(this.cinematicCamera.aspect - aspectRatio) > 0.001) {
      this.cinematicCamera.aspect = aspectRatio
      this.cinematicCamera.updateProjectionMatrix()
    }
  }

  public enterCinematicStage(
    actors: ReadonlyArray<{ id: FighterId; meshRoot: THREE.Object3D }>,
    envConfig: CinematicStageEnvConfig,
    effectsGroup?: THREE.Object3D | null,
  ) {
    if (this.isCinematicActive) this.exitCinematicStage()
    this.isCinematicActive = true
    this.setStudioHudHidden(!!envConfig.hideHud)
    this.reparentedActors.length = 0
    this.actorSlotMap.clear()

    if (this.cinematicScene.background instanceof THREE.Color) {
      this.cinematicScene.background.setHex(envConfig.backdropHex)
    }
    if (this.cinematicScene.fog instanceof THREE.FogExp2) {
      this.cinematicScene.fog.color.setHex(envConfig.fogHex ?? envConfig.backdropHex)
    }
    this.keyLight.color.setHex(envConfig.lightHex)

    for (let i = 0; i < actors.length && i < this.slotGroups.length; i++) {
      const { id, meshRoot } = actors[i]
      if (!meshRoot.parent) continue

      const slot = this.slotGroups[i]
      this.reparentedActors.push({
        fighterId: id,
        meshRoot,
        originalParent: meshRoot.parent,
        slotGroup: slot,
        savedPosition: meshRoot.position.clone(),
        savedQuaternion: meshRoot.quaternion.clone(),
        savedScale: meshRoot.scale.clone(),
      })
      this.actorSlotMap.set(id, slot)

      slot.position.set(0, 1.15, 0)
      slot.rotation.set(0, 0, 0)
      slot.scale.set(1, 1, 1)
      slot.visible = true
      slot.add(meshRoot)
      meshRoot.visible = true
    }

    if (effectsGroup && effectsGroup.parent) {
      this.reparentedEffects = {
        group: effectsGroup,
        originalParent: effectsGroup.parent,
        savedPosition: effectsGroup.position.clone(),
        savedQuaternion: effectsGroup.quaternion.clone(),
        savedScale: effectsGroup.scale.clone(),
      }
      this.effectsSlotGroup.position.set(0, 1.15, 0)
      this.effectsSlotGroup.visible = true
      this.effectsSlotGroup.add(effectsGroup)
      effectsGroup.position.set(0, 0, 0)
      effectsGroup.quaternion.identity()
      effectsGroup.scale.set(1, 1, 1)
      effectsGroup.visible = true
    } else {
      this.effectsSlotGroup.visible = !!envConfig.showFloorGuide
      this.effectsSlotGroup.position.set(0, 1.15, 0)
    }

    if (envConfig.showFloorGuide) {
      const halfX = Math.max(4, envConfig.stageHalfX ?? 11)
      this.stageGuideSurface.scale.set(halfX * 2, 1, 1)
      this.stageGuideBorder.scale.set(halfX * 2, 1, 1)
      this.stageGuideEdgeL.position.set(-halfX, 0.38, 0)
      this.stageGuideEdgeR.position.set(halfX, 0.38, 0)
      this.stageGuideMat.color.setHex(envConfig.lightHex)
      this.stageEdgeMat.color.setHex(envConfig.lightHex)
      this.stageFloorGuide.visible = true
    } else {
      this.stageFloorGuide.visible = false
    }
  }

  public getSlotGroup(fighterId: FighterId): THREE.Group | null {
    return this.actorSlotMap.get(fighterId) ?? null
  }

  public hasActor(fighterId: FighterId): boolean {
    return this.actorSlotMap.has(fighterId)
  }

  public syncEffectsOffset(anchorX: number, anchorY: number) {
    if (!this.isCinematicActive) return
    this.effectsSlotGroup.position.set(-anchorX, -anchorY + 1.15, 0)
  }

  public syncActorWorldOffset(
    getFighterPos: (id: FighterId) => [number, number] | null,
    anchorX: number,
    anchorY: number,
  ) {
    if (!this.isCinematicActive) return
    this.syncEffectsOffset(anchorX, anchorY)
    for (let i = 0; i < this.reparentedActors.length; i++) {
      const st = this.reparentedActors[i]
      const pos = getFighterPos(st.fighterId)
      if (!pos) continue
      st.slotGroup.position.set(pos[0] - anchorX, pos[1] - anchorY + 1.15, 0)
    }
  }

  public exitCinematicStage() {
    this.setStudioHudHidden(false)
    if (!this.isCinematicActive && this.reparentedActors.length === 0 && !this.reparentedEffects) return
    this.isCinematicActive = false

    for (let i = 0; i < this.reparentedActors.length; i++) {
      const st = this.reparentedActors[i]
      st.originalParent.add(st.meshRoot)
      st.meshRoot.position.copy(st.savedPosition)
      st.meshRoot.quaternion.copy(st.savedQuaternion)
      st.meshRoot.scale.copy(st.savedScale)
      st.slotGroup.position.set(0, 0, 0)
      st.slotGroup.rotation.set(0, 0, 0)
      st.slotGroup.scale.set(1, 1, 1)
      st.slotGroup.visible = false
    }
    this.reparentedActors.length = 0
    this.actorSlotMap.clear()

    if (this.reparentedEffects) {
      const ef = this.reparentedEffects
      ef.originalParent.add(ef.group)
      ef.group.position.copy(ef.savedPosition)
      ef.group.quaternion.copy(ef.savedQuaternion)
      ef.group.scale.copy(ef.savedScale)
      this.reparentedEffects = null
    }
    this.stageFloorGuide.visible = false
    this.effectsSlotGroup.visible = false
    this.effectsSlotGroup.position.set(0, 0, 0)
  }

  public releaseActor(meshRoot: THREE.Object3D | null) {
    if (!meshRoot) return
    for (let i = this.reparentedActors.length - 1; i >= 0; i--) {
      const st = this.reparentedActors[i]
      if (st.meshRoot === meshRoot) {
        st.originalParent.add(st.meshRoot)
        st.meshRoot.position.copy(st.savedPosition)
        st.meshRoot.quaternion.copy(st.savedQuaternion)
        st.meshRoot.scale.copy(st.savedScale)
        st.slotGroup.position.set(0, 0, 0)
        st.slotGroup.rotation.set(0, 0, 0)
        st.slotGroup.visible = false
        this.actorSlotMap.delete(st.fighterId)
        this.reparentedActors.splice(i, 1)
      }
    }
  }

  public releaseEffectsGroup(group: THREE.Object3D | null) {
    if (!group || !this.reparentedEffects || this.reparentedEffects.group !== group) return
    const ef = this.reparentedEffects
    ef.originalParent.add(ef.group)
    ef.group.position.copy(ef.savedPosition)
    ef.group.quaternion.copy(ef.savedQuaternion)
    ef.group.scale.copy(ef.savedScale)
    this.reparentedEffects = null
    this.stageFloorGuide.visible = false
    this.effectsSlotGroup.visible = false
  }

  public renderFrame(
    renderer: THREE.WebGLRenderer,
    mainScene: THREE.Scene,
    mainCamera: THREE.Camera,
  ) {
    if (this.isCinematicActive) {
      renderer.render(this.cinematicScene, this.cinematicCamera)
    } else {
      renderer.render(mainScene, mainCamera)
    }
  }
}

export const isolatedStageManager = new IsolatedCinematicStageManager()
