import * as THREE from 'three'
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js'
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js'
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js'
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js'
import {
  applyBalancedCinematicBrightness,
  type BalancedCinematicLightingOptions,
} from './CinematicExposureTuner'

/**
 * 雙模式後製泛光管線（CinematicBloomComposer）：
 * - 一般對戰時：零後製開銷，直接呼叫 `renderer.render(mainScene, mainCamera)` 維持滿速 60 FPS
 * - 進入大招客製化場景時：切換至半解析度（0.5x）UnrealBloomPass 管線，搭配 HDR 刀光與星芒散發電影級霓虹泛光
 */
export class CinematicBloomComposer {
  private readonly cinematicScene: THREE.Scene
  private readonly cinematicCamera: THREE.Camera
  private readonly composer: EffectComposer
  private readonly renderPass: RenderPass
  private readonly bloomPass: UnrealBloomPass
  private readonly outputPass: OutputPass
  private readonly bloomResolution = new THREE.Vector2()
  private lastW = 0
  private lastH = 0

  constructor(
    private readonly renderer: THREE.WebGLRenderer,
    cinematicScene: THREE.Scene,
    cinematicCamera: THREE.Camera,
    width: number,
    height: number,
  ) {
    this.cinematicScene = cinematicScene
    this.cinematicCamera = cinematicCamera
    const safeW = Math.max(2, width)
    const safeH = Math.max(2, height)
    this.lastW = safeW
    this.lastH = safeH

    const isWebGL2 = renderer.capabilities?.isWebGL2 !== false
    const rt = new THREE.WebGLRenderTarget(safeW, safeH, {
      type: isWebGL2 ? THREE.HalfFloatType : THREE.UnsignedByteType,
      samples: 0,
    })

    const pr = Math.min(typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1, 1.5)
    this.composer = new EffectComposer(renderer, rt)
    this.composer.setPixelRatio(pr)
    this.composer.setSize(safeW, safeH)

    this.renderPass = new RenderPass(cinematicScene, cinematicCamera)
    this.composer.addPass(this.renderPass)

    this.bloomResolution.set(Math.max(1, Math.floor(safeW * 0.5)), Math.max(1, Math.floor(safeH * 0.5)))
    this.bloomPass = new UnrealBloomPass(this.bloomResolution, 0.38, 0.3, 0.98)
    this.composer.addPass(this.bloomPass)

    this.outputPass = new OutputPass()
    this.composer.addPass(this.outputPass)
  }

  public onResize(width: number, height: number): void {
    const safeW = Math.max(2, width)
    const safeH = Math.max(2, height)
    if (safeW === this.lastW && safeH === this.lastH) return
    this.lastW = safeW
    this.lastH = safeH

    const pr = Math.min(typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1, 1.5)
    this.composer.setPixelRatio(pr)
    this.composer.setSize(safeW, safeH)

    this.bloomResolution.set(Math.max(1, Math.floor(safeW * 0.5)), Math.max(1, Math.floor(safeH * 0.5)))
    this.bloomPass.resolution.copy(this.bloomResolution)
  }

  public setRenderTargets(scene: THREE.Scene, camera: THREE.Camera): void {
    this.renderPass.scene = scene
    this.renderPass.camera = camera
  }

  public getBloomPass(): UnrealBloomPass {
    return this.bloomPass
  }

  public applyStudioExposure(
    studioScene: THREE.Scene,
    options?: BalancedCinematicLightingOptions,
  ): void {
    applyBalancedCinematicBrightness(this.renderer, this.bloomPass, studioScene, options)
  }

  public restoreMainExposure(): void {
    this.renderer.toneMappingExposure = 1.0
  }

  public setBloomIntensity(strength: number, threshold = 0.98): void {
    this.bloomPass.strength = strength
    this.bloomPass.threshold = threshold
  }

  public render(
    isCinematicActive: boolean,
    mainScene: THREE.Scene,
    mainCamera: THREE.Camera,
  ): void {
    if (isCinematicActive) {
      this.renderer.toneMappingExposure = 0.85
      this.renderPass.scene = this.cinematicScene
      this.renderPass.camera = this.cinematicCamera
      try {
        this.composer.render()
        return
      } catch {
        // Fallback 安全降級：若裝置驅動拒絕 HalfFloat RenderTarget，仍嚴格只渲染獨立大招場景，絕不回退到 mainScene
        this.renderer.render(this.cinematicScene, this.cinematicCamera)
        return
      }
    }
    this.renderer.toneMappingExposure = 1.0
    this.renderer.render(mainScene, mainCamera)
  }

  public dispose(): void {
    this.bloomPass.dispose()
    this.outputPass.dispose?.()
    this.composer.dispose()
  }
}
