import * as THREE from 'three'
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js'

export interface BalancedCinematicLightingOptions {
  /** 泛光觸發門檻（提高至 0.95 ~ 1.05，避免一般高光也跟著糊掉） */
  bloomThreshold?: number
  /** 泛光強度（降至 0.35 ~ 0.45，保留光暈但不刺眼） */
  bloomStrength?: number
  /** 泛光擴散半徑（降至 0.28 ~ 0.35，光暈更集中緊緻） */
  bloomRadius?: number
  /** 進入大招攝影棚時的渲染器曝光倍率（略降至 0.85 防止過曝） */
  studioToneMappingExposure?: number
}

/**
 * 一鍵校準大招攝影棚的 Bloom 與曝光參數，消除多重 AdditiveBlending 造成的死白過曝
 */
export function applyBalancedCinematicBrightness(
  renderer: THREE.WebGLRenderer,
  bloomPass: UnrealBloomPass,
  studioScene: THREE.Scene,
  options: BalancedCinematicLightingOptions = {},
): void {
  bloomPass.threshold = options.bloomThreshold ?? 0.98
  bloomPass.strength = options.bloomStrength ?? 0.38
  bloomPass.radius = options.bloomRadius ?? 0.3

  renderer.toneMapping = THREE.ACESFilmicToneMapping
  renderer.toneMappingExposure = options.studioToneMappingExposure ?? 0.85

  studioScene.traverse((obj) => {
    if (obj instanceof THREE.Light) {
      if (obj.intensity > 1.8) {
        obj.intensity = 1.6
      }
      return
    }

    if (obj instanceof THREE.Mesh && obj.material instanceof THREE.MeshBasicMaterial) {
      const mat = obj.material
      if (mat.blending === THREE.AdditiveBlending) {
        if (mat.opacity > 0.55) {
          mat.opacity = 0.52
        }
        const maxChannel = Math.max(mat.color.r, mat.color.g, mat.color.b)
        if (maxChannel > 1.85) {
          mat.color.multiplyScalar(1.85 / maxChannel)
        }
      }
    }
  })
}
