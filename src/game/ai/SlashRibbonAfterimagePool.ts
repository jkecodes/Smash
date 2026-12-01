import * as THREE from 'three'

interface SlashTrailSlot {
  active: boolean
  ageSec: number
  maxLifeSec: number
  expandSpeed: number
  mesh: THREE.Mesh
  material: THREE.MeshBasicMaterial
}

/**
 * 零配置 HDR 新月刀光斬擊殘影物件池（SlashRibbonAfterimagePool，16 槽位 Ring Buffer）：
 * 共用單一 150 度新月弧形幾何體搭配超過 1.0 的 HDR RGB 輝度與 AdditiveBlending，
 * 精準觸發 Half-Res UnrealBloomPass 霓虹劍氣泛光，同時維持每幀 Zero-Allocation。
 */
export class SlashRibbonAfterimagePool {
  private readonly slots: SlashTrailSlot[] = []
  private readonly POOL_SIZE = 16
  private readonly sharedArcGeometry: THREE.RingGeometry

  constructor(cinematicScene: THREE.Scene) {
    this.sharedArcGeometry = new THREE.RingGeometry(0.65, 1.18, 24, 1, -Math.PI * 0.42, Math.PI * 0.84)

    for (let i = 0; i < this.POOL_SIZE; i++) {
      const material = new THREE.MeshBasicMaterial({
        color: new THREE.Color(1.5, 3.0, 4.0),
        transparent: true,
        opacity: 0,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        fog: false,
      })

      const mesh = new THREE.Mesh(this.sharedArcGeometry, material)
      mesh.visible = false
      cinematicScene.add(mesh)

      this.slots.push({
        active: false,
        ageSec: 0,
        maxLifeSec: 0.22,
        expandSpeed: 5.5,
        mesh,
        material,
      })
    }
  }

  public spawnSlashAfterimage(
    worldPos: THREE.Vector3,
    angleZRad: number,
    scale = 1.4,
    durationSec = 0.22,
    hdrR = 1.4,
    hdrG = 3.2,
    hdrB = 4.2,
  ): void {
    let chosen: SlashTrailSlot | null = null
    let oldestAge = -1

    for (let i = 0; i < this.POOL_SIZE; i++) {
      const s = this.slots[i]
      if (!s.active) {
        chosen = s
        break
      }
      if (s.ageSec > oldestAge) {
        oldestAge = s.ageSec
        chosen = s
      }
    }

    if (!chosen) return

    chosen.active = true
    chosen.ageSec = 0
    chosen.maxLifeSec = Math.max(0.05, durationSec)
    chosen.expandSpeed = 4.5

    chosen.material.color.setRGB(hdrR, hdrG, hdrB)
    chosen.material.opacity = 0.95

    chosen.mesh.visible = true
    chosen.mesh.position.copy(worldPos)
    chosen.mesh.position.z += 0.25
    chosen.mesh.rotation.set(
      (Math.random() - 0.5) * 0.45,
      (Math.random() - 0.5) * 0.45,
      angleZRad,
    )
    chosen.mesh.scale.set(scale, scale * 0.78, 1)
  }

  public update(rawDeltaSec: number): void {
    for (let i = 0; i < this.POOL_SIZE; i++) {
      const s = this.slots[i]
      if (!s.active) continue

      s.ageSec += rawDeltaSec
      const t = s.ageSec / s.maxLifeSec

      if (t >= 1.0) {
        s.active = false
        s.mesh.visible = false
        continue
      }

      const grow = 1.0 + s.expandSpeed * rawDeltaSec
      s.mesh.scale.x *= grow
      s.mesh.scale.y *= grow
      s.material.opacity = (1.0 - t) * (1.0 - t)
    }
  }

  public clearAll(): void {
    for (let i = 0; i < this.POOL_SIZE; i++) {
      this.slots[i].active = false
      this.slots[i].mesh.visible = false
    }
  }

  public dispose(): void {
    this.clearAll()
    for (let i = 0; i < this.POOL_SIZE; i++) {
      this.slots[i].mesh.parent?.remove(this.slots[i].mesh)
      this.slots[i].material.dispose()
    }
    this.sharedArcGeometry.dispose()
  }
}
