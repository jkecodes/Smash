import { useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'

const ADD = THREE.AdditiveBlending

const FACE_PLATES: { pos: [number, number, number]; size: [number, number, number]; cap: [number, number, number]; capPos: [number, number, number] }[] = [
  { pos: [0.54, 0, 0], size: [0.22, 0.78, 0.78], capPos: [0.68, 0, 0], cap: [0.12, 0.48, 0.48] },
  { pos: [-0.54, 0, 0], size: [0.22, 0.78, 0.78], capPos: [-0.68, 0, 0], cap: [0.12, 0.48, 0.48] },
  { pos: [0, 0.54, 0], size: [0.78, 0.22, 0.78], capPos: [0, 0.68, 0], cap: [0.48, 0.12, 0.48] },
  { pos: [0, -0.54, 0], size: [0.78, 0.22, 0.78], capPos: [0, -0.68, 0], cap: [0.48, 0.12, 0.48] },
  { pos: [0, 0, 0.54], size: [0.78, 0.78, 0.22], capPos: [0, 0, 0.68], cap: [0.48, 0.48, 0.12] },
  { pos: [0, 0, -0.54], size: [0.78, 0.78, 0.22], capPos: [0, 0, -0.68], cap: [0.48, 0.48, 0.12] },
]

const CORNER_BLOCKS: [number, number, number][] = [
  [0.44, 0.44, 0.44],
  [-0.44, 0.44, 0.44],
  [0.44, -0.44, 0.44],
  [-0.44, -0.44, 0.44],
  [0.44, 0.44, -0.44],
  [-0.44, 0.44, -0.44],
  [0.44, -0.44, -0.44],
  [-0.44, -0.44, -0.44],
]

const SHARD_OFFSETS: { pos: [number, number, number]; rot: [number, number, number]; s: number; gold: boolean }[] = [
  { pos: [0.95, 0.42, 0.28], rot: [0.4, 0.8, 0.2], s: 0.17, gold: false },
  { pos: [-0.92, -0.35, 0.42], rot: [0.9, 0.2, 0.6], s: 0.15, gold: true },
  { pos: [0.35, -0.96, -0.25], rot: [0.2, 1.1, 0.5], s: 0.18, gold: false },
  { pos: [-0.38, 0.94, -0.36], rot: [0.7, 0.5, 1.0], s: 0.14, gold: true },
  { pos: [0.48, 0.28, -0.94], rot: [1.1, 0.4, 0.3], s: 0.16, gold: false },
  { pos: [-0.52, -0.26, 0.92], rot: [0.3, 0.9, 0.8], s: 0.15, gold: false },
]

/** 鍾離「天動萬象」3D 岩王天星隕石模型（階梯黑曜岩甲＋熔金裂縫核心＋燃燒彗星尾焰） */
export function ZhongliMeteor3D({
  scale = 1,
  tailRotation = [0, 0, Math.PI / 2],
  spinSpeed = 1.6,
}: {
  scale?: number
  tailRotation?: [number, number, number]
  spinSpeed?: number
}) {
  const coreRef = useRef<THREE.Group>(null)

  useFrame((_, dt) => {
    if (!coreRef.current) return
    const d = Math.min(dt, 0.05)
    coreRef.current.rotation.x += d * spinSpeed * 0.8
    coreRef.current.rotation.y += d * spinSpeed
    coreRef.current.rotation.z += d * spinSpeed * 0.55
  })

  return (
    <group scale={scale}>
      {/* 自轉岩星本體：內核熔金＋階梯玄岩方塊裝甲＋金珀光環＋環繞碎石 */}
      <group ref={coreRef}>
        {/* 熔金裂縫發光核心 */}
        <mesh>
          <boxGeometry args={[0.92, 0.92, 0.92]} />
          <meshStandardMaterial color="#fbbf24" emissive="#f59e0b" emissiveIntensity={1.6} roughness={0.25} />
        </mesh>
        <mesh>
          <sphereGeometry args={[0.64, 14, 12]} />
          <meshBasicMaterial color="#fef08a" transparent opacity={0.45} blending={ADD} depthWrite={false} />
        </mesh>

        {/* 六面階梯黑曜褐岩塊裝甲（面間保留縫隙透出熔金裂痕） */}
        {FACE_PLATES.map((f, idx) => (
          <group key={idx}>
            <mesh position={f.pos} castShadow>
              <boxGeometry args={f.size} />
              <meshStandardMaterial color="#29180d" roughness={0.65} metalness={0.25} />
            </mesh>
            <mesh position={f.capPos}>
              <boxGeometry args={f.cap} />
              <meshStandardMaterial color="#3b1d0c" roughness={0.55} metalness={0.3} />
            </mesh>
          </group>
        ))}

        {/* 八角玄岩角塊 */}
        {CORNER_BLOCKS.map((pos, idx) => (
          <mesh key={`c-${idx}`} position={pos}>
            <boxGeometry args={[0.3, 0.3, 0.3]} />
            <meshStandardMaterial color="#3b1d0c" roughness={0.62} metalness={0.25} />
          </mesh>
        ))}

        {/* 三道金色共鳴裂紋光環 */}
        <mesh rotation={[Math.PI / 4, 0.3, 0]}>
          <torusGeometry args={[0.88, 0.045, 8, 28]} />
          <meshBasicMaterial color="#fde047" transparent opacity={0.85} blending={ADD} depthWrite={false} />
        </mesh>
        <mesh rotation={[-Math.PI / 3, 0.9, 0.2]}>
          <torusGeometry args={[0.92, 0.036, 8, 28]} />
          <meshBasicMaterial color="#f59e0b" transparent opacity={0.8} blending={ADD} depthWrite={false} />
        </mesh>
        <mesh rotation={[0.18, -Math.PI / 4, Math.PI / 3]}>
          <torusGeometry args={[0.96, 0.032, 8, 24]} />
          <meshBasicMaterial color="#fef08a" transparent opacity={0.75} blending={ADD} depthWrite={false} />
        </mesh>

        {/* 環繞浮空碎岩與金珀結晶 */}
        {SHARD_OFFSETS.map((sh, idx) => (
          <mesh key={`s-${idx}`} position={sh.pos} rotation={sh.rot}>
            <boxGeometry args={[sh.s, sh.s * 0.78, sh.s * 0.88]} />
            <meshStandardMaterial
              color={sh.gold ? '#fbbf24' : '#29180d'}
              emissive={sh.gold ? '#f59e0b' : '#78350f'}
              emissiveIntensity={sh.gold ? 1.2 : 0.35}
              roughness={0.5}
            />
          </mesh>
        ))}
      </group>

      {/* 非自轉彗星再入尾焰與前端突破衝擊環（+Y 為尾跡方向，依 tailRotation 對齊軌道） */}
      <group rotation={tailRotation}>
        <mesh position={[0, 1.35, 0]}>
          <coneGeometry args={[1.08, 3.0, 14, 1, true]} />
          <meshBasicMaterial color="#f59e0b" transparent opacity={0.38} side={THREE.DoubleSide} blending={ADD} depthWrite={false} fog={false} />
        </mesh>
        <mesh position={[0, 1.15, 0]}>
          <coneGeometry args={[0.74, 2.5, 12, 1, true]} />
          <meshBasicMaterial color="#fde047" transparent opacity={0.54} side={THREE.DoubleSide} blending={ADD} depthWrite={false} fog={false} />
        </mesh>
        <mesh position={[0, 0.88, 0]}>
          <coneGeometry args={[0.42, 1.85, 10, 1, true]} />
          <meshBasicMaterial color="#fef9c3" transparent opacity={0.72} side={THREE.DoubleSide} blending={ADD} depthWrite={false} fog={false} />
        </mesh>
        {/* 前緣大氣突入金色衝擊環 */}
        <mesh position={[0, -0.78, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[0.88, 0.08, 8, 28]} />
          <meshBasicMaterial color="#fde047" transparent opacity={0.85} blending={ADD} depthWrite={false} fog={false} />
        </mesh>
        <mesh position={[0, -0.35, 0]}>
          <sphereGeometry args={[1.15, 14, 12]} />
          <meshBasicMaterial color="#f59e0b" transparent opacity={0.2} blending={ADD} depthWrite={false} fog={false} />
        </mesh>
      </group>
    </group>
  )
}
