import { useFrame } from '@react-three/fiber'
import { useEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'

export interface MalevolentShrine3DProps {
  position?: [number, number, number]
  rotation?: [number, number, number]
  scale?: number
}

const BULL_SKULL_PLACEMENTS: ReadonlyArray<{
  pos: [number, number, number]
  rotY: number
  rotX: number
  scale: number
}> = [
  { pos: [-2.45, 0.28, 1.35], rotY: -0.62, rotX: 0.14, scale: 0.96 },
  { pos: [-1.42, 0.26, 2.15], rotY: -0.34, rotX: 0.16, scale: 1.05 },
  { pos: [-0.36, 0.22, 2.48], rotY: -0.08, rotX: 0.18, scale: 0.94 },
  { pos: [0.46, 0.22, 2.46], rotY: 0.12, rotX: 0.18, scale: 0.95 },
  { pos: [1.46, 0.26, 2.12], rotY: 0.36, rotX: 0.16, scale: 1.04 },
  { pos: [2.42, 0.28, 1.32], rotY: 0.65, rotX: 0.14, scale: 0.96 },
  { pos: [3.02, 0.34, 0.18], rotY: 1.02, rotX: 0.12, scale: 0.88 },
  { pos: [-3.02, 0.34, 0.18], rotY: -1.02, rotX: 0.12, scale: 0.88 },
]

const UPPER_FANGS = [-0.66, -0.5, -0.34, -0.17, 0, 0.17, 0.34, 0.5, 0.66] as const
const LOWER_TEETH = [-0.54, -0.36, -0.18, 0, 0.18, 0.36, 0.54] as const
const GABLE_TEETH = [-0.38, -0.27, -0.16, -0.055, 0.055, 0.16, 0.27, 0.38] as const
const TILE_RIB_OFFSETS = [-1.65, -1.32, -0.99, -0.66, -0.33, 0, 0.33, 0.66, 0.99, 1.32, 1.65] as const
const RIB_PAIR_INDICES = [0, 1, 2, 3, 4, 5] as const

/**
 * 依三維曲線產生平滑漸細的彎角／獠牙／肋骨幾何體（端點收尖、一次建構並可共用於 Instancing 或快取）
 */
function buildTaperedHornGeometry(
  points: readonly THREE.Vector3[],
  baseRadius: number,
  tipRadius: number,
  tubularSegments = 22,
  radialSegments = 10,
): THREE.BufferGeometry {
  const curve = new THREE.CatmullRomCurve3([...points])
  const frames = curve.computeFrenetFrames(tubularSegments, false)
  const positions: number[] = []
  const normals: number[] = []
  const indices: number[] = []

  const p = new THREE.Vector3()
  const normal = new THREE.Vector3()
  const v = new THREE.Vector3()

  for (let i = 0; i <= tubularSegments; i++) {
    const u = i / tubularSegments
    curve.getPointAt(u, p)
    const r = THREE.MathUtils.lerp(baseRadius, tipRadius, Math.pow(u, 0.82))
    const N = frames.normals[i]
    const B = frames.binormals[i]
    for (let j = 0; j <= radialSegments; j++) {
      const theta = (j / radialSegments) * Math.PI * 2
      const sin = Math.sin(theta)
      const cos = -Math.cos(theta)
      normal.set(
        cos * N.x + sin * B.x,
        cos * N.y + sin * B.y,
        cos * N.z + sin * B.z,
      ).normalize()
      v.copy(p).addScaledVector(normal, r)
      positions.push(v.x, v.y, v.z)
      normals.push(normal.x, normal.y, normal.z)
    }
  }

  for (let j = 1; j <= tubularSegments; j++) {
    for (let i = 1; i <= radialSegments; i++) {
      const a = (radialSegments + 1) * (j - 1) + (i - 1)
      const b = (radialSegments + 1) * j + (i - 1)
      const c = (radialSegments + 1) * j + i
      const d = (radialSegments + 1) * (j - 1) + i
      indices.push(a, b, d, b, c, d)
    }
  }

  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3))
  geo.setIndex(indices)
  return geo
}

/**
 * 宿儺領域展開「伏魔御廚子（Malevolent Shrine）」高精細程序化 3D 模型：
 * - 六根巨型三層彎曲獸骨獠牙自屋脊後方衝天而起
 * - 切妻造黑瓦屋頂＋緋紅樑柱＋頂端帶角鬼頭冠＋山牆裂嘴露齒破風口
 * - 正門張開的紫紅牙齦大口、尖銳獠牙與鮮紅巨舌
 * - 前方裸露胸骨肋架、輻射狀 8 具帶角牛頭骸骨、左右枯黑枝枒與骨塚底座
 */
export function MalevolentShrine3D({
  position = [0, 0, 0],
  rotation = [0, 0, 0],
  scale = 1,
}: MalevolentShrine3DProps) {
  const tongueMatRef = useRef<THREE.MeshStandardMaterial>(null)
  const jawGroupRef = useRef<THREE.Group>(null)

  const geoms = useMemo(() => {
    const outerHornL = buildTaperedHornGeometry(
      [
        new THREE.Vector3(-1.35, 2.75, -0.35),
        new THREE.Vector3(-2.65, 3.05, -0.25),
        new THREE.Vector3(-3.35, 4.15, -0.15),
        new THREE.Vector3(-2.95, 5.45, -0.05),
        new THREE.Vector3(-2.15, 6.08, 0.05),
      ],
      0.52,
      0.045,
      26,
      12,
    )
    const outerHornR = buildTaperedHornGeometry(
      [
        new THREE.Vector3(1.35, 2.75, -0.35),
        new THREE.Vector3(2.65, 3.05, -0.25),
        new THREE.Vector3(3.35, 4.15, -0.15),
        new THREE.Vector3(2.95, 5.45, -0.05),
        new THREE.Vector3(2.15, 6.08, 0.05),
      ],
      0.52,
      0.045,
      26,
      12,
    )

    const midHornL = buildTaperedHornGeometry(
      [
        new THREE.Vector3(-0.95, 3.35, -0.62),
        new THREE.Vector3(-1.95, 4.05, -0.45),
        new THREE.Vector3(-2.22, 5.32, -0.22),
        new THREE.Vector3(-1.45, 6.18, -0.05),
        new THREE.Vector3(-0.42, 6.26, 0.06),
      ],
      0.38,
      0.035,
      24,
      10,
    )
    const midHornR = buildTaperedHornGeometry(
      [
        new THREE.Vector3(0.95, 3.35, -0.62),
        new THREE.Vector3(1.95, 4.05, -0.45),
        new THREE.Vector3(2.22, 5.32, -0.22),
        new THREE.Vector3(1.45, 6.18, -0.05),
        new THREE.Vector3(0.42, 6.26, 0.06),
      ],
      0.38,
      0.035,
      24,
      10,
    )

    const innerHornL = buildTaperedHornGeometry(
      [
        new THREE.Vector3(-0.45, 4.28, -0.22),
        new THREE.Vector3(-1.02, 4.55, -0.12),
        new THREE.Vector3(-1.15, 5.18, -0.02),
        new THREE.Vector3(-0.72, 5.56, 0.08),
      ],
      0.22,
      0.025,
      18,
      8,
    )
    const innerHornR = buildTaperedHornGeometry(
      [
        new THREE.Vector3(0.45, 4.28, -0.22),
        new THREE.Vector3(1.02, 4.55, -0.12),
        new THREE.Vector3(1.15, 5.18, -0.02),
        new THREE.Vector3(0.72, 5.56, 0.08),
      ],
      0.22,
      0.025,
      18,
      8,
    )

    const bullHornL = buildTaperedHornGeometry(
      [
        new THREE.Vector3(-0.18, 0.18, -0.18),
        new THREE.Vector3(-0.48, 0.24, -0.08),
        new THREE.Vector3(-0.62, 0.42, 0.14),
        new THREE.Vector3(-0.44, 0.62, 0.36),
      ],
      0.095,
      0.015,
      14,
      8,
    )
    const bullHornR = buildTaperedHornGeometry(
      [
        new THREE.Vector3(0.18, 0.18, -0.18),
        new THREE.Vector3(0.48, 0.24, -0.08),
        new THREE.Vector3(0.62, 0.42, 0.14),
        new THREE.Vector3(0.44, 0.62, 0.36),
      ],
      0.095,
      0.015,
      14,
      8,
    )

    const ribArcL = buildTaperedHornGeometry(
      [
        new THREE.Vector3(0, 0.56, 0),
        new THREE.Vector3(-0.48, 0.5, 0.1),
        new THREE.Vector3(-0.76, 0.18, 0.16),
        new THREE.Vector3(-0.44, -0.06, 0.2),
      ],
      0.065,
      0.022,
      14,
      7,
    )
    const ribArcR = buildTaperedHornGeometry(
      [
        new THREE.Vector3(0, 0.56, 0),
        new THREE.Vector3(0.48, 0.5, 0.1),
        new THREE.Vector3(0.76, 0.18, 0.16),
        new THREE.Vector3(0.44, -0.06, 0.2),
      ],
      0.065,
      0.022,
      14,
      7,
    )

    const treeBranch = buildTaperedHornGeometry(
      [
        new THREE.Vector3(0, 0, 0),
        new THREE.Vector3(-0.14, 0.55, 0.06),
        new THREE.Vector3(0.08, 1.05, -0.04),
        new THREE.Vector3(-0.12, 1.48, 0.05),
      ],
      0.11,
      0.018,
      14,
      7,
    )

    // 山牆三角填充片（破風正面）
    const gableShape = new THREE.Shape()
    gableShape.moveTo(-1.35, 0)
    gableShape.lineTo(1.35, 0)
    gableShape.lineTo(0, 1.15)
    gableShape.closePath()
    const gableGeo = new THREE.ExtrudeGeometry(gableShape, { depth: 2.35, bevelEnabled: false })
    gableGeo.translate(0, 0, -1.175)

    return {
      outerHornL,
      outerHornR,
      midHornL,
      midHornR,
      innerHornL,
      innerHornR,
      bullHornL,
      bullHornR,
      ribArcL,
      ribArcR,
      treeBranch,
      gableGeo,
    }
  }, [])

  useEffect(() => {
    return () => {
      Object.values(geoms).forEach((g) => g.dispose())
    }
  }, [geoms])

  useFrame(({ clock }) => {
    const t = clock.elapsedTime
    if (tongueMatRef.current) {
      tongueMatRef.current.emissiveIntensity = 0.28 + Math.sin(t * 2.8) * 0.14
    }
    if (jawGroupRef.current) {
      jawGroupRef.current.position.y = Math.sin(t * 3.1) * 0.018
    }
  })

  return (
    <group position={position} rotation={rotation} scale={scale}>
      {/* 1. 圓形骨塚底座（泥土、骨骸丘與外緣礁岩邊） */}
      <group position={[0, -0.25, 0]}>
        <mesh position={[0, -0.06, 0]}>
          <cylinderGeometry args={[4.15, 4.45, 0.42, 28]} />
          <meshStandardMaterial color="#3c2f27" roughness={0.92} fog={false} />
        </mesh>
        <mesh position={[0, 0.16, -0.05]}>
          <cylinderGeometry args={[3.55, 3.95, 0.34, 24]} />
          <meshStandardMaterial color="#6b5a49" roughness={0.88} fog={false} />
        </mesh>
        <mesh position={[0, 0.28, -0.15]}>
          <cylinderGeometry args={[2.55, 3.15, 0.24, 20]} />
          <meshStandardMaterial color="#4a3a30" roughness={0.9} fog={false} />
        </mesh>
      </group>

      {/* 2. 六根背後衝天彎曲巨骨獠牙（三層對稱弧形） */}
      <group>
        <mesh geometry={geoms.outerHornL}><meshStandardMaterial color="#d8cbb3" roughness={0.62} fog={false} /></mesh>
        <mesh geometry={geoms.outerHornR}><meshStandardMaterial color="#d8cbb3" roughness={0.62} fog={false} /></mesh>
        <mesh geometry={geoms.midHornL}><meshStandardMaterial color="#e4d8c1" roughness={0.58} fog={false} /></mesh>
        <mesh geometry={geoms.midHornR}><meshStandardMaterial color="#e4d8c1" roughness={0.58} fog={false} /></mesh>
        <mesh geometry={geoms.innerHornL}><meshStandardMaterial color="#ebe0cb" roughness={0.55} fog={false} /></mesh>
        <mesh geometry={geoms.innerHornR}><meshStandardMaterial color="#ebe0cb" roughness={0.55} fog={false} /></mesh>
      </group>

      {/* 3. 緋紅漆木神龕主體與四根紅柱 */}
      <group position={[0, 1.52, -0.15]}>
        {/* 漆黑深處內堂 */}
        <mesh position={[0, 0, -0.12]}>
          <boxGeometry args={[2.35, 2.25, 2.1]} />
          <meshBasicMaterial color="#100306" fog={false} />
        </mesh>
        {/* 朱紅側壁與門楣 */}
        <mesh position={[0, 1.05, 0]}>
          <boxGeometry args={[2.72, 0.28, 2.45]} />
          <meshStandardMaterial color="#7f1d1d" roughness={0.55} fog={false} />
        </mesh>
        <mesh position={[-1.18, 0, 0.1]}>
          <boxGeometry args={[0.24, 2.25, 2.15]} />
          <meshStandardMaterial color="#691418" roughness={0.6} fog={false} />
        </mesh>
        <mesh position={[1.18, 0, 0.1]}>
          <boxGeometry args={[0.24, 2.25, 2.15]} />
          <meshStandardMaterial color="#691418" roughness={0.6} fog={false} />
        </mesh>
        {/* 四根正前與後方立柱 */}
        {[
          [-1.24, 0, 1.02],
          [1.24, 0, 1.02],
          [-1.24, 0, -1.02],
          [1.24, 0, -1.02],
        ].map(([px, py, pz], idx) => (
          <group key={idx} position={[px, py, pz]}>
            <mesh>
              <cylinderGeometry args={[0.135, 0.155, 2.38, 12]} />
              <meshStandardMaterial color="#991b1b" roughness={0.48} fog={false} />
            </mesh>
            <mesh position={[0, -1.08, 0]}>
              <cylinderGeometry args={[0.175, 0.185, 0.22, 12]} />
              <meshStandardMaterial color="#1f2937" roughness={0.5} metalness={0.35} fog={false} />
            </mesh>
          </group>
        ))}

        {/* 檐下兩側懸掛小骷髏與骨刺簇 */}
        {[-1, 1].map((side) => (
          <group key={side} position={[side * 1.48, 0.72, 0.88]}>
            {[0, 1, 2].map((k) => (
              <group key={k} position={[side * k * 0.14, -k * 0.14, -k * 0.12]} rotation={[0.15, side * 0.4, side * -0.35]}>
                <mesh>
                  <sphereGeometry args={[0.14, 8, 8]} />
                  <meshStandardMaterial color="#ddd0b8" roughness={0.7} fog={false} />
                </mesh>
                <mesh position={[side * 0.22, -0.04, 0]} rotation={[0, 0, side * -1.2]}>
                  <coneGeometry args={[0.055, 0.42, 6]} />
                  <meshStandardMaterial color="#cfc0a2" roughness={0.72} fog={false} />
                </mesh>
              </group>
            ))}
          </group>
        ))}
      </group>

      {/* 4. 正門張開的鬼面大口（紫紅牙齦＋鋸齒獠牙＋鮮紅肉舌） */}
      <group position={[0, 1.38, 0.82]}>
        {/* 黑洞咽喉背景 */}
        <mesh position={[0, 0, -0.18]}>
          <sphereGeometry args={[1.05, 16, 16]} />
          <meshBasicMaterial color="#0b0204" fog={false} />
        </mesh>
        {/* 上顎牙齦（圓弧） */}
        <group ref={jawGroupRef}>
          <mesh position={[0, 0.56, 0.04]} rotation={[0, 0, 0]}>
            <torusGeometry args={[0.72, 0.18, 10, 20, Math.PI]} />
            <meshStandardMaterial color="#702246" roughness={0.6} fog={false} />
          </mesh>
          {UPPER_FANGS.map((tx, idx) => {
            const normX = tx / 0.72
            const archY = 0.56 + Math.sqrt(Math.max(0, 1 - normX * normX)) * 0.64
            const isCanine = idx === 1 || idx === 7
            return (
              <mesh
                key={idx}
                position={[tx, archY - 0.16, 0.15]}
                rotation={[Math.PI, 0, tx * 0.28]}
              >
                <coneGeometry args={[isCanine ? 0.095 : 0.075, isCanine ? 0.34 : 0.24, 7]} />
                <meshStandardMaterial color="#efe5cf" roughness={0.45} fog={false} />
              </mesh>
            )
          })}
        </group>

        {/* 下顎牙齦與下排尖齒 */}
        <mesh position={[0, -0.44, 0.06]} rotation={[0, 0, Math.PI]}>
          <torusGeometry args={[0.66, 0.16, 10, 18, Math.PI]} />
          <meshStandardMaterial color="#5c1a38" roughness={0.62} fog={false} />
        </mesh>
        {LOWER_TEETH.map((tx, idx) => {
          const normX = tx / 0.66
          const archY = -0.44 - Math.sqrt(Math.max(0, 1 - normX * normX)) * 0.58
          return (
            <mesh key={idx} position={[tx, archY + 0.14, 0.16]} rotation={[0, 0, -tx * 0.22]}>
              <coneGeometry args={[0.072, 0.22, 6]} />
              <meshStandardMaterial color="#eae0c8" roughness={0.48} fog={false} />
            </mesh>
          )
        })}

        {/* 鮮紅飽滿的肉舌 */}
        <mesh position={[0, -0.58, 0.18]} rotation={[0.42, 0, 0]} scale={[1.1, 0.62, 1.35]}>
          <sphereGeometry args={[0.46, 14, 12]} />
          <meshStandardMaterial
            ref={tongueMatRef}
            color="#c84352"
            emissive="#7f1d2f"
            emissiveIntensity={0.32}
            roughness={0.42}
            fog={false}
          />
        </mesh>
      </group>

      {/* 5. 切妻造黑瓦層疊大屋頂 ＋ 上層山牆裂嘴破風口 ＋ 屋頂鬼頭冠 */}
      <group position={[0, 2.75, -0.12]}>
        {/* 山牆實心三角 */}
        <mesh geometry={geoms.gableGeo}>
          <meshStandardMaterial color="#581218" roughness={0.65} fog={false} />
        </mesh>

        {/* 左右黑瓦斜坡板 */}
        {[-1, 1].map((side) => (
          <group
            key={side}
            position={[side * 0.92, 0.68, 0]}
            rotation={[0, 0, -side * 0.72]}
          >
            <mesh>
              <boxGeometry args={[2.18, 0.14, 3.65]} />
              <meshStandardMaterial color="#1e2630" roughness={0.48} metalness={0.25} fog={false} />
            </mesh>
            {/* 赤紅屋簷椽木（底面支撐） */}
            <mesh position={[0, -0.1, 0]}>
              <boxGeometry args={[2.06, 0.08, 3.55]} />
              <meshStandardMaterial color="#7f1d1d" roughness={0.58} fog={false} />
            </mesh>
            {/* 11 條立體屋瓦隆脊 */}
            {TILE_RIB_OFFSETS.map((tz, rIdx) => (
              <mesh key={rIdx} position={[0, 0.09, tz]}>
                <boxGeometry args={[2.22, 0.075, 0.11]} />
                <meshStandardMaterial color="#2a3441" roughness={0.42} metalness={0.3} fog={false} />
              </mesh>
            ))}
          </group>
        ))}

        {/* 主屋脊大棟＋前後鬼瓦裝飾 */}
        <mesh position={[0, 1.38, 0]}>
          <boxGeometry args={[0.38, 0.34, 3.85]} />
          <meshStandardMaterial color="#181f28" roughness={0.45} metalness={0.3} fog={false} />
        </mesh>
        <mesh position={[0, 1.54, 1.88]}>
          <boxGeometry args={[0.46, 0.42, 0.24]} />
          <meshStandardMaterial color="#262f3b" roughness={0.42} fog={false} />
        </mesh>

        {/* 山牆上部三角形破風口：暗紅牙齦＋緊咬白齒 */}
        <group position={[0, 0.56, 1.18]}>
          <mesh position={[0, 0.04, 0]}>
            <torusGeometry args={[0.44, 0.11, 8, 16, Math.PI]} />
            <meshStandardMaterial color="#7a274c" roughness={0.55} fog={false} />
          </mesh>
          <mesh position={[0, -0.08, 0.02]}>
            <boxGeometry args={[0.88, 0.14, 0.12]} />
            <meshStandardMaterial color="#5e1b38" roughness={0.58} fog={false} />
          </mesh>
          {GABLE_TEETH.map((tx, idx) => (
            <group key={idx} position={[tx, 0.04, 0.1]}>
              <mesh position={[0, 0.045, 0]} rotation={[Math.PI, 0, 0]}>
                <coneGeometry args={[0.046, 0.12, 5]} />
                <meshStandardMaterial color="#efe5cf" roughness={0.45} fog={false} />
              </mesh>
              <mesh position={[0, -0.05, 0]}>
                <coneGeometry args={[0.044, 0.11, 5]} />
                <meshStandardMaterial color="#e5dac0" roughness={0.45} fog={false} />
              </mesh>
            </group>
          ))}
        </group>

        {/* 屋頂正中央的帶角惡鬼頭冠（主骨顱＋雙小側顱） */}
        <group position={[0, 1.72, 1.52]}>
          <mesh>
            <sphereGeometry args={[0.26, 10, 10]} />
            <meshStandardMaterial color="#e6dac3" roughness={0.62} fog={false} />
          </mesh>
          <mesh position={[0, -0.14, 0.12]}>
            <boxGeometry args={[0.26, 0.18, 0.24]} />
            <meshStandardMaterial color="#dfd1b6" roughness={0.65} fog={false} />
          </mesh>
          {[-0.09, 0.09].map((ex) => (
            <mesh key={ex} position={[ex, 0.02, 0.21]}>
              <sphereGeometry args={[0.055, 6, 6]} />
              <meshBasicMaterial color="#120507" fog={false} />
            </mesh>
          ))}
          {[-1, 1].map((side) => (
            <group key={side}>
              <mesh position={[side * 0.18, 0.22, -0.02]} rotation={[0.2, 0, -side * 0.55]}>
                <coneGeometry args={[0.065, 0.34, 6]} />
                <meshStandardMaterial color="#d2c3a4" roughness={0.6} fog={false} />
              </mesh>
              <mesh position={[side * 0.32, -0.12, -0.08]}>
                <sphereGeometry args={[0.14, 8, 8]} />
                <meshStandardMaterial color="#d7c9ad" roughness={0.68} fog={false} />
              </mesh>
            </group>
          ))}
        </group>
      </group>

      {/* 6. 門口正前方裸露弧形胸骨肋架 */}
      <group position={[0, 0.02, 1.48]}>
        {/* 脊椎柱 */}
        <mesh position={[0, 0.58, 0.15]} rotation={[0.92, 0, 0]}>
          <cylinderGeometry args={[0.08, 0.11, 1.28, 8]} />
          <meshStandardMaterial color="#bcae93" roughness={0.75} fog={false} />
        </mesh>
        {RIB_PAIR_INDICES.map((i) => (
          <group key={i} position={[0, 0.02 + (5 - i) * 0.03, (i - 2.5) * 0.22]} rotation={[-0.22, 0, 0]} scale={1 - i * 0.045}>
            <mesh geometry={geoms.ribArcL}><meshStandardMaterial color="#ded1b8" roughness={0.68} fog={false} /></mesh>
            <mesh geometry={geoms.ribArcR}><meshStandardMaterial color="#ded1b8" roughness={0.68} fog={false} /></mesh>
          </group>
        ))}
      </group>

      {/* 7. 底座四周輻射狀 8 具帶角牛頭／獸骨骸 */}
      {BULL_SKULL_PLACEMENTS.map((b, idx) => (
        <group key={idx} position={b.pos} rotation={[b.rotX, b.rotY, 0]} scale={b.scale}>
          {/* 腦顱部 */}
          <mesh position={[0, 0.16, -0.08]}>
            <boxGeometry args={[0.42, 0.34, 0.48]} />
            <meshStandardMaterial color="#e0d3ba" roughness={0.72} fog={false} />
          </mesh>
          {/* 尖長鼻吻部 */}
          <mesh position={[0, 0.08, 0.32]} rotation={[0.28, 0, 0]}>
            <coneGeometry args={[0.21, 0.62, 6]} />
            <meshStandardMaterial color="#d8cab0" roughness={0.74} fog={false} />
          </mesh>
          {/* 深陷眼窩 */}
          {[-0.14, 0.14].map((ex) => (
            <mesh key={ex} position={[ex, 0.18, 0.12]}>
              <sphereGeometry args={[0.075, 6, 6]} />
              <meshBasicMaterial color="#120708" fog={false} />
            </mesh>
          ))}
          {/* 雙彎牛角 */}
          <mesh geometry={geoms.bullHornL}><meshStandardMaterial color="#cbb996" roughness={0.62} fog={false} /></mesh>
          <mesh geometry={geoms.bullHornR}><meshStandardMaterial color="#cbb996" roughness={0.62} fog={false} /></mesh>
        </group>
      ))}

      {/* 8. 左右兩側枯黑畸形怪木枝枒 */}
      {[-1, 1].map((side) => (
        <group key={side} position={[side * 2.55, 0.2, 0.72]} rotation={[0.1, side * 0.35, -side * 0.12]}>
          <mesh geometry={geoms.treeBranch}><meshStandardMaterial color="#211917" roughness={0.92} fog={false} /></mesh>
          <mesh position={[side * 0.08, 0.78, 0.02]} rotation={[0.35, 0, -side * 0.75]} scale={0.58} geometry={geoms.treeBranch}>
            <meshStandardMaterial color="#211917" roughness={0.92} fog={false} />
          </mesh>
          <mesh position={[-side * 0.06, 1.02, -0.04]} rotation={[-0.25, 0, side * 0.62]} scale={0.46} geometry={geoms.treeBranch}>
            <meshStandardMaterial color="#211917" roughness={0.92} fog={false} />
          </mesh>
        </group>
      ))}
    </group>
  )
}
