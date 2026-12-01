import * as THREE from 'three'
import type { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js'
import {
  applyBalancedCinematicBrightness,
  type BalancedCinematicLightingOptions,
} from './CinematicExposureTuner'

export interface StudioRenderPassTarget {
  scene: THREE.Scene
  camera: THREE.Camera
}

export interface StudioRenderComposer {
  render(): void
}

interface StudioReparentedActor {
  meshRoot: THREE.Object3D
  originalParent: THREE.Object3D
  savedPosition: THREE.Vector3
  savedQuaternion: THREE.Quaternion
  savedScale: THREE.Vector3
}

/**
 * 物理級雙場景大招攝影棚隔離器（CinematicStudioIsolator）：
 * 建立完全獨立的 `studioScene`（含專屬三點打光、背景與霧效），
 * 進入攝影棚時僅將大招參與者 Reparent 進 `studioScene`，並強制將 `RenderPass` 指標指向 `studioScene` / `studioCamera`，
 * 徹底杜絕主舞台地板、道具箱與旁觀者殘留在最終絶招畫面內。
 */
export class CinematicStudioIsolator {
  public readonly studioScene = new THREE.Scene()
  public readonly studioCamera = new THREE.PerspectiveCamera(35, 16 / 9, 0.1, 150)
  public readonly studioBackdropGroup = new THREE.Group()

  private isStudioActive = false
  private readonly reparentedActors: StudioReparentedActor[] = []
  private readonly ambientLight = new THREE.AmbientLight(0x8899cc, 0.5)
  private readonly keyLight = new THREE.DirectionalLight(0xffffff, 1.5)
  private readonly rimLight = new THREE.DirectionalLight(0xf472b6, 1.35)

  public get isActive(): boolean {
    return this.isStudioActive
  }

  constructor() {
    this.studioScene.background = new THREE.Color(0x060412)
    this.studioScene.fog = new THREE.FogExp2(0x060412, 0.024)
    this.keyLight.position.set(4, 7, 6)
    this.rimLight.position.set(-4, 5, -5)
    this.studioScene.add(this.ambientLight, this.keyLight, this.rimLight, this.studioBackdropGroup)
  }

  public enterStudio(
    actors: ReadonlyArray<THREE.Object3D>,
    backdropHex: number,
    renderPass?: StudioRenderPassTarget | null,
    exposureTarget?: { renderer: THREE.WebGLRenderer; bloomPass: UnrealBloomPass; options?: BalancedCinematicLightingOptions } | null,
  ): void {
    if (this.isStudioActive) {
      this.exitStudio(renderPass)
    }
    this.isStudioActive = true
    this.reparentedActors.length = 0

    if (this.studioScene.background instanceof THREE.Color) {
      this.studioScene.background.setHex(backdropHex)
    }
    if (this.studioScene.fog instanceof THREE.FogExp2) {
      this.studioScene.fog.color.setHex(backdropHex)
    }

    for (let i = 0; i < actors.length; i++) {
      const meshRoot = actors[i]
      if (!meshRoot || !meshRoot.parent) continue
      this.reparentedActors.push({
        meshRoot,
        originalParent: meshRoot.parent,
        savedPosition: meshRoot.position.clone(),
        savedQuaternion: meshRoot.quaternion.clone(),
        savedScale: meshRoot.scale.clone(),
      })
      this.studioScene.add(meshRoot)
      meshRoot.visible = true
    }

    if (renderPass) {
      renderPass.scene = this.studioScene
      renderPass.camera = this.studioCamera
    }
    if (exposureTarget) {
      applyBalancedCinematicBrightness(
        exposureTarget.renderer,
        exposureTarget.bloomPass,
        this.studioScene,
        exposureTarget.options,
      )
    }
  }

  public exitStudio(
    renderPass?: StudioRenderPassTarget | null,
    mainScene?: THREE.Scene,
    mainCamera?: THREE.Camera,
    renderer?: THREE.WebGLRenderer | null,
  ): void {
    this.isStudioActive = false
    for (let i = 0; i < this.reparentedActors.length; i++) {
      const rec = this.reparentedActors[i]
      rec.originalParent.add(rec.meshRoot)
      rec.meshRoot.position.copy(rec.savedPosition)
      rec.meshRoot.quaternion.copy(rec.savedQuaternion)
      rec.meshRoot.scale.copy(rec.savedScale)
    }
    this.reparentedActors.length = 0

    if (renderPass && mainScene && mainCamera) {
      renderPass.scene = mainScene
      renderPass.camera = mainCamera
    }
    if (renderer) {
      renderer.toneMappingExposure = 1.0
    }
  }

  public renderActiveScene(
    renderer: THREE.WebGLRenderer,
    composer: StudioRenderComposer | null,
    mainScene: THREE.Scene,
    mainCamera: THREE.Camera,
    renderPass?: StudioRenderPassTarget | null,
  ): void {
    if (this.isStudioActive) {
      if (renderPass) {
        renderPass.scene = this.studioScene
        renderPass.camera = this.studioCamera
      }
      if (composer) {
        try {
          composer.render()
          return
        } catch {
          // 降級時仍嚴格渲染獨立 studioScene，絕不回退到 mainScene
        }
      }
      renderer.render(this.studioScene, this.studioCamera)
      return
    }

    if (renderPass) {
      renderPass.scene = mainScene
      renderPass.camera = mainCamera
    }
    renderer.render(mainScene, mainCamera)
  }
}

export const cinematicStudioIsolator = new CinematicStudioIsolator()
