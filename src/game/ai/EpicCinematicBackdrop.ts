import * as THREE from 'three'

/**
 * 電影級獨立大招異空間背景層（EpicCinematicBackdrop，Zero-Allocation）：
 * 1. 高對比三點戲劇打光（Rim Light + Hemisphere Fill），讓暗黑背景下的角色輪廓鮮明立體
 * 2. 逆向高速旋轉的雙層空間魔法陣光環
 * 3. 天頂斜射體積光束（God Ray Cone）
 * 4. 48 道指向畫面中心的放射狀動漫集中線
 * 5. 斬擊命中十字星芒（Cross-Flare）＋ 終結一擊 3 幀黑白負片衝擊幀（Impact Frame）
 */
export class EpicCinematicBackdrop {
  public readonly group = new THREE.Group()

  private readonly radialLinesGroup = new THREE.Group()
  private readonly outerMagicRing: THREE.Mesh
  private readonly innerMagicRing: THREE.Mesh
  private readonly godRayCone: THREE.Mesh
  private readonly impactCrossFlareGroup = new THREE.Group()

  private readonly rimLight = new THREE.DirectionalLight(0x66f0ff, 1.55)
  private readonly fillLight = new THREE.HemisphereLight(0x88aaff, 0x1a0826, 0.48)

  private readonly spikeGeom: THREE.PlaneGeometry
  private readonly spikeMat: THREE.MeshBasicMaterial
  private readonly horizBeamGeom: THREE.PlaneGeometry
  private readonly vertBeamGeom: THREE.PlaneGeometry
  private readonly coreDiscGeom: THREE.CircleGeometry
  private readonly flareMat: THREE.MeshBasicMaterial

  private flareTimerSec = 0
  public impactInvertFrames = 0

  constructor() {
    this.rimLight.position.set(-3, 5, -4)
    this.group.add(this.rimLight, this.fillLight)

    const ringGeom1 = new THREE.RingGeometry(3.6, 3.85, 64)
    const ringMat1 = new THREE.MeshBasicMaterial({
      color: 0x55eeff,
      transparent: true,
      opacity: 0.42,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      fog: false,
    })
    this.outerMagicRing = new THREE.Mesh(ringGeom1, ringMat1)
    this.outerMagicRing.position.set(0, 1.8, -3.5)

    const ringGeom2 = new THREE.RingGeometry(2.3, 2.42, 48)
    const ringMat2 = new THREE.MeshBasicMaterial({
      color: 0xff44aa,
      transparent: true,
      opacity: 0.46,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      fog: false,
    })
    this.innerMagicRing = new THREE.Mesh(ringGeom2, ringMat2)
    this.innerMagicRing.position.set(0, 1.8, -3.2)
    this.group.add(this.outerMagicRing, this.innerMagicRing)

    const coneGeom = new THREE.CylinderGeometry(1.2, 4.8, 14, 24, 1, true)
    const coneMat = new THREE.MeshBasicMaterial({
      color: 0x4488ff,
      transparent: true,
      opacity: 0.1,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      fog: false,
    })
    this.godRayCone = new THREE.Mesh(coneGeom, coneMat)
    this.godRayCone.position.set(0, 3.5, -2.5)
    this.godRayCone.rotation.z = -0.22
    this.group.add(this.godRayCone)

    this.spikeGeom = new THREE.PlaneGeometry(0.06, 4.5)
    this.spikeMat = new THREE.MeshBasicMaterial({
      color: 0xaaccff,
      transparent: true,
      opacity: 0.28,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      fog: false,
    })
    const count = 48
    for (let i = 0; i < count; i++) {
      const angle = (i / count) * Math.PI * 2
      const line = new THREE.Mesh(this.spikeGeom, this.spikeMat)
      const distFromCenter = 3.2 + (i % 3) * 0.65
      line.position.set(Math.cos(angle) * distFromCenter, Math.sin(angle) * distFromCenter, 0)
      line.rotation.z = angle + Math.PI * 0.5
      this.radialLinesGroup.add(line)
    }
    this.radialLinesGroup.position.set(0, 1.8, -2.8)
    this.group.add(this.radialLinesGroup)

    this.flareMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.52,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      fog: false,
    })
    this.horizBeamGeom = new THREE.PlaneGeometry(5.5, 0.14)
    this.vertBeamGeom = new THREE.PlaneGeometry(0.12, 2.8)
    this.coreDiscGeom = new THREE.CircleGeometry(0.32, 20)
    const horizBeam = new THREE.Mesh(this.horizBeamGeom, this.flareMat)
    const vertBeam = new THREE.Mesh(this.vertBeamGeom, this.flareMat)
    const coreDisc = new THREE.Mesh(this.coreDiscGeom, this.flareMat)
    this.impactCrossFlareGroup.add(horizBeam, vertBeam, coreDisc)
    this.impactCrossFlareGroup.visible = false
    this.group.add(this.impactCrossFlareGroup)
  }

  public triggerSlashHitFlare(
    hitWorldPos: THREE.Vector3,
    isFinalHit: boolean,
    accentHex = 0x7df9ff,
  ): void {
    this.impactCrossFlareGroup.visible = true
    this.impactCrossFlareGroup.position.copy(hitWorldPos)
    this.impactCrossFlareGroup.position.z += 0.35
    this.impactCrossFlareGroup.rotation.z = (Math.random() - 0.5) * 0.8
    this.impactCrossFlareGroup.scale.setScalar(isFinalHit ? 1.8 : 1.0)
    this.flareTimerSec = isFinalHit ? 0.18 : 0.1

    ;(this.outerMagicRing.material as THREE.MeshBasicMaterial).color.setHex(accentHex)
    this.rimLight.color.setHex(accentHex)

    if (isFinalHit) {
      this.impactInvertFrames = 1
    }
  }

  public update(rawDeltaSec: number, scene: THREE.Scene, normalBackdropHex = 0x060918): void {
    this.outerMagicRing.rotation.z += rawDeltaSec * 1.4
    this.innerMagicRing.rotation.z -= rawDeltaSec * 2.2

    const pulse = 1.0 + Math.sin(performance.now() * 0.025) * 0.06
    this.radialLinesGroup.scale.set(pulse, pulse, 1)
    this.radialLinesGroup.rotation.z += rawDeltaSec * 0.25

    if (this.flareTimerSec > 0) {
      this.flareTimerSec -= rawDeltaSec
      const s = this.impactCrossFlareGroup.scale.x + rawDeltaSec * 14.0
      this.impactCrossFlareGroup.scale.set(s, s * 0.85, 1)
      if (this.flareTimerSec <= 0) {
        this.impactCrossFlareGroup.visible = false
      }
    }

    if (scene.background instanceof THREE.Color) {
      if (this.impactInvertFrames > 0) {
        this.impactInvertFrames--
        scene.background.setHex(0xb8d4e8)
      } else {
        scene.background.setHex(normalBackdropHex)
      }
    }
  }

  public reset(): void {
    this.flareTimerSec = 0
    this.impactInvertFrames = 0
    this.impactCrossFlareGroup.visible = false
  }

  public dispose(): void {
    this.outerMagicRing.geometry.dispose()
    ;(this.outerMagicRing.material as THREE.Material).dispose()
    this.innerMagicRing.geometry.dispose()
    ;(this.innerMagicRing.material as THREE.Material).dispose()
    this.godRayCone.geometry.dispose()
    ;(this.godRayCone.material as THREE.Material).dispose()
    this.spikeGeom.dispose()
    this.spikeMat.dispose()
    this.horizBeamGeom.dispose()
    this.vertBeamGeom.dispose()
    this.coreDiscGeom.dispose()
    this.flareMat.dispose()
  }
}
