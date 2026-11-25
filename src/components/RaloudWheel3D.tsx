import { useRef, type RefObject } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'

const SPOKE_ANGLES = Array.from({ length: 8 }, (_, i) => (i / 8) * Math.PI * 2)
const RIVET_ANGLES = Array.from({ length: 12 }, (_, i) => (i / 12) * Math.PI * 2)
const FELLOE_ANGLES = Array.from({ length: 8 }, (_, i) => ((i + 0.5) / 8) * Math.PI * 2)

/**
 * 拉羅德「車輪魔法 Ruvuorogu」專用立體 3D 木製鐵箍馬車輪模型：
 * 1. 加寬鍛造鐵外胎圈＋前後側邊倒角鐵箍＋12 顆 3D 鐵鉚釘（側面與斜視角度皆呈現明顯 3D 輪胎厚度）
 * 2. 八段拼木厚實輪輞（Oak Felloes）＋ 8 根圓柱車削木輪輻與輻頸套
 * 3. 兩側凸出立體木輪轂（Hub）＋ 雙鐵環束帶 ＋ 中央金屬車軸梢
 * 4. 預設帶細微 3D 傾角（tilt）並可自旋，避免從 +Z 正側面看起來像平面圓餅
 */
export function RaloudWheel3D({
  radius = 0.9,
  tilt = [0.16, 0.38, 0],
  autoSpin = 0,
  spinRef,
  withRope = false,
  bright = false,
}: {
  radius?: number
  tilt?: [number, number, number]
  /** >0 時自動繞自身輪軸旋轉（弧度/秒） */
  autoSpin?: number
  /** 外部由 useFrame 直接驅動繞 Z 輪軸旋轉的 group ref */
  spinRef?: RefObject<THREE.Group | null>
  /** 是否附帶麻繩殘段 */
  withRope?: boolean
  /** 特寫／發光亮面風格 */
  bright?: boolean
}) {
  const internalSpin = useRef<THREE.Group>(null)
  const targetRef = spinRef ?? internalSpin

  useFrame((_, dt) => {
    if (autoSpin && targetRef.current) {
      targetRef.current.rotation.z -= dt * autoSpin
    }
  })

  const r = radius
  const wTire = r * 0.34
  const wWood = r * 0.28
  const wHub = r * 0.56
  const spokeLen = r * 0.64
  const woodColor = bright ? '#d97706' : '#a16207'
  const spokeColor = bright ? '#b45309' : '#78350f'
  const ironColor = '#3f3f46'
  const rivetColor = '#d4d4d8'

  return (
    <group rotation={tilt}>
      <group ref={targetRef as RefObject<THREE.Group>}>
        {/* 外層鍛鐵胎面（中空加寬圓筒，帶真實輪胎寬度與內外厚度） */}
        <mesh rotation={[Math.PI / 2, 0, 0]} castShadow>
          <cylinderGeometry args={[r, r, wTire, 32, 1, true]} />
          <meshStandardMaterial color={ironColor} metalness={0.82} roughness={0.32} side={THREE.DoubleSide} />
        </mesh>
        {/* 內側木質輪輞弧面 */}
        <mesh rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[r * 0.8, r * 0.8, wWood, 32, 1, true]} />
          <meshStandardMaterial color={spokeColor} roughness={0.85} side={THREE.DoubleSide} />
        </mesh>
        {/* 前後立體倒角鐵箍環（構成實心 3D 輪輞側壁） */}
        {[-1, 1].map((sz) => (
          <group key={sz}>
            <mesh position={[0, 0, sz * (wTire * 0.45)]}>
              <torusGeometry args={[r * 0.9, r * 0.085, 8, 32]} />
              <meshStandardMaterial color="#52525b" metalness={0.78} roughness={0.35} />
            </mesh>
            <mesh position={[0, 0, sz * (wWood * 0.42)]}>
              <torusGeometry args={[r * 0.83, r * 0.068, 8, 32]} />
              <meshStandardMaterial color={woodColor} roughness={0.82} />
            </mesh>
          </group>
        ))}

        {/* 八段厚實橡木拼合輪輞塊（Felloe Segments） */}
        {FELLOE_ANGLES.map((a, i) => (
          <mesh
            key={`f-${i}`}
            position={[Math.cos(a) * r * 0.87, Math.sin(a) * r * 0.87, 0]}
            rotation={[0, 0, a]}
            castShadow
          >
            <boxGeometry args={[r * 0.16, r * 0.68, wWood]} />
            <meshStandardMaterial color={woodColor} roughness={0.86} />
          </mesh>
        ))}

        {/* 12 顆突出鐵外胎上的立體金屬鉚釘 */}
        {RIVET_ANGLES.map((a, i) => (
          <mesh
            key={`rv-${i}`}
            position={[Math.cos(a) * r * 1.005, Math.sin(a) * r * 1.005, 0]}
          >
            <sphereGeometry args={[r * 0.042, 6, 6]} />
            <meshStandardMaterial color={rivetColor} metalness={0.88} roughness={0.22} />
          </mesh>
        ))}

        {/* 8 根立體圓柱車削木輪輻＋輪輻榫頭套 */}
        {SPOKE_ANGLES.map((a, i) => (
          <group key={`sp-${i}`} rotation={[0, 0, a]}>
            <mesh position={[0, r * 0.52, 0]} castShadow>
              <cylinderGeometry args={[r * 0.046, r * 0.058, spokeLen, 8]} />
              <meshStandardMaterial color={spokeColor} roughness={0.82} />
            </mesh>
            <mesh position={[0, r * 0.3, 0]}>
              <cylinderGeometry args={[r * 0.068, r * 0.068, r * 0.09, 8]} />
              <meshStandardMaterial color="#27272a" metalness={0.75} roughness={0.4} />
            </mesh>
          </group>
        ))}

        {/* 中央兩側大幅凸出的立體木質輪轂（Hub）＋ 雙鍛鐵箍環 ＋ 車軸鐵帽 */}
        <mesh rotation={[Math.PI / 2, 0, 0]} castShadow>
          <cylinderGeometry args={[r * 0.22, r * 0.22, wHub, 18]} />
          <meshStandardMaterial color={woodColor} roughness={0.78} />
        </mesh>
        {[-1, 1].map((sz) => (
          <group key={`hb-${sz}`}>
            <mesh position={[0, 0, sz * wHub * 0.36]} rotation={[Math.PI / 2, 0, 0]}>
              <cylinderGeometry args={[r * 0.245, r * 0.245, r * 0.09, 18]} />
              <meshStandardMaterial color={ironColor} metalness={0.85} roughness={0.28} />
            </mesh>
            <mesh position={[0, 0, sz * wHub * 0.53]} rotation={[Math.PI / 2, 0, 0]}>
              <cylinderGeometry args={[r * 0.095, r * 0.13, r * 0.12, 12]} />
              <meshStandardMaterial color={rivetColor} metalness={0.9} roughness={0.2} />
            </mesh>
          </group>
        ))}
        {/* 中央貫穿鐵軸心 */}
        <mesh rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[r * 0.085, r * 0.085, wHub * 1.24, 12]} />
          <meshStandardMaterial color="#18181b" metalness={0.88} roughness={0.25} />
        </mesh>
      </group>

      {/* 拖曳在輪軸旁的編織麻繩殘段 */}
      {withRope && (
        <mesh position={[-r * 1.55, r * 0.32, 0]} rotation={[0, 0, 0.35]}>
          <cylinderGeometry args={[r * 0.025, r * 0.025, r * 1.9, 6]} />
          <meshStandardMaterial color="#d6d3d1" roughness={0.92} />
        </mesh>
      )}
    </group>
  )
}
