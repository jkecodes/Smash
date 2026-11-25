import { useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import type * as THREE from 'three'
import { getMechanic } from '../game/mechanics'
import type { FighterId } from '../game/types'

/** 流螢（人形）⇄ 薩姆（裝甲機甲）：衝能集滿（覺醒狀態）就換成薩姆，兩個完全不同的 3D 模型 */
export function FireflyModel({
  id,
  hideProps,
  animA,
  animB,
}: {
  id: FighterId
  hideProps: boolean
  animA: React.RefObject<THREE.Group>
  animB: React.RefObject<THREE.Group>
}) {
  const sam = useRef<THREE.Group>(null)
  const human = useRef<THREE.Group>(null)
  const samHandA = useRef<THREE.Group>(null)
  const samHandB = useRef<THREE.Group>(null)
  const humHandA = useRef<THREE.Group>(null)
  const humHandB = useRef<THREE.Group>(null)
  const orbs = useRef<THREE.Group>(null)
  const flameL = useRef<THREE.Mesh>(null)
  const flameR = useRef<THREE.Mesh>(null)
  useFrame(({ clock }) => {
    const on = (getMechanic(id)?.activeMs ?? 0) > 0
    if (sam.current) sam.current.visible = on
    if (human.current) human.current.visible = !on
    if (samHandA.current) samHandA.current.visible = on
    if (samHandB.current) samHandB.current.visible = on
    if (humHandA.current) humHandA.current.visible = !on
    if (humHandB.current) humHandB.current.visible = !on
    if (orbs.current) orbs.current.rotation.y = clock.elapsedTime * 1.6
    const fl = 0.8 + Math.sin(clock.elapsedTime * 38) * 0.28 + Math.random() * 0.15 // 推進器火焰閃動
    if (flameL.current) flameL.current.scale.set(1, fl, 1)
    if (flameR.current) flameR.current.scale.set(1, fl, 1)
  })
  const M = { metalness: 0.65, roughness: 0.25 }
  return (
    <group>
      {/* ================= 薩姆：銀白裝甲＋青綠護目鏡＋烈焰反應爐＋雙翼推進器 ================= */}
      <group ref={sam} visible={false}>
        <mesh position={[0, -0.14, 0]} castShadow><boxGeometry args={[0.38, 0.52, 0.28]} /><meshStandardMaterial color="#cbd5e1" {...M} /></mesh>
        <mesh position={[0, 0.04, 0.12]}><boxGeometry args={[0.26, 0.24, 0.1]} /><meshStandardMaterial color="#334155" metalness={0.6} roughness={0.3} /></mesh>
        <mesh position={[0, 0.06, 0.18]}><octahedronGeometry args={[0.08, 0]} /><meshStandardMaterial color="#4ade80" emissive="#22c55e" emissiveIntensity={0.9} /></mesh>
        <mesh position={[-0.28, 0.14, 0]} rotation={[0, 0, 0.25]}><boxGeometry args={[0.22, 0.18, 0.3]} /><meshStandardMaterial color="#e2e8f0" {...M} /></mesh>
        <mesh position={[0.28, 0.14, 0]} rotation={[0, 0, -0.25]}><boxGeometry args={[0.22, 0.18, 0.3]} /><meshStandardMaterial color="#e2e8f0" {...M} /></mesh>
        <mesh position={[0, 0.38, 0]} castShadow><boxGeometry args={[0.32, 0.3, 0.34]} /><meshStandardMaterial color="#e2e8f0" {...M} /></mesh>
        <mesh position={[0, 0.39, 0.18]}><boxGeometry args={[0.26, 0.09, 0.04]} /><meshStandardMaterial color="#34d399" emissive="#10b981" emissiveIntensity={1} /></mesh>
        <mesh position={[-0.1, 0.58, 0.08]} rotation={[0, 0, 0.4]}><coneGeometry args={[0.04, 0.18, 4]} /><meshStandardMaterial color="#f97316" emissive="#ea580c" emissiveIntensity={0.6} /></mesh>
        <mesh position={[0.1, 0.58, 0.08]} rotation={[0, 0, -0.4]}><coneGeometry args={[0.04, 0.18, 4]} /><meshStandardMaterial color="#f97316" emissive="#ea580c" emissiveIntensity={0.6} /></mesh>
        <mesh position={[-0.22, 0.12, -0.24]} rotation={[-0.35, -0.2, 0.35]}><boxGeometry args={[0.14, 0.48, 0.12]} /><meshStandardMaterial color="#334155" emissive="#f97316" emissiveIntensity={0.55} /></mesh>
        <mesh position={[0.22, 0.12, -0.24]} rotation={[-0.35, 0.2, -0.35]}><boxGeometry args={[0.14, 0.48, 0.12]} /><meshStandardMaterial color="#334155" emissive="#f97316" emissiveIntensity={0.55} /></mesh>
        {/* 推進器噴射火焰 */}
        <mesh ref={flameL} position={[-0.22, -0.2, -0.3]} rotation={[Math.PI, 0, 0]}><coneGeometry args={[0.075, 0.4, 6]} /><meshBasicMaterial color="#fdba74" transparent opacity={0.9} /></mesh>
        <mesh ref={flameR} position={[0.22, -0.2, -0.3]} rotation={[Math.PI, 0, 0]}><coneGeometry args={[0.075, 0.4, 6]} /><meshBasicMaterial color="#fdba74" transparent opacity={0.9} /></mesh>
      </group>

      {/* ================= 流螢：銀白長髮的少女，黑色勁裝＋青綠點綴，身邊飄著流螢光點 ================= */}
      <group ref={human}>
        <mesh position={[0, -0.16, 0]} castShadow><cylinderGeometry args={[0.17, 0.27, 0.54, 12]} /><meshStandardMaterial color="#111827" /></mesh>
        <mesh position={[0, -0.36, 0]}><cylinderGeometry args={[0.27, 0.31, 0.1, 12]} /><meshStandardMaterial color="#0f766e" /></mesh>
        <mesh position={[0, 0.06, 0.12]}><boxGeometry args={[0.22, 0.24, 0.08]} /><meshStandardMaterial color="#2dd4bf" emissive="#14b8a6" emissiveIntensity={0.4} /></mesh>
        <mesh position={[0, -0.02, 0.14]}><boxGeometry args={[0.3, 0.05, 0.06]} /><meshStandardMaterial color="#f97316" emissive="#ea580c" emissiveIntensity={0.5} /></mesh>
        {/* 臉與長髮 */}
        <mesh position={[0, 0.34, 0.02]} castShadow><sphereGeometry args={[0.2, 14, 14]} /><meshStandardMaterial color="#fde8d7" /></mesh>
        <mesh position={[0, 0.39, -0.04]}><sphereGeometry args={[0.23, 14, 12]} /><meshStandardMaterial color="#e5e7eb" /></mesh>
        <mesh position={[0, 0.02, -0.2]} rotation={[Math.PI, 0, 0]}><coneGeometry args={[0.22, 0.78, 10]} /><meshStandardMaterial color="#e5e7eb" /></mesh>
        <mesh position={[0, -0.4, -0.2]} rotation={[Math.PI, 0, 0]}><coneGeometry args={[0.1, 0.18, 8]} /><meshStandardMaterial color="#86efac" emissive="#4ade80" emissiveIntensity={0.5} /></mesh>
        <mesh position={[-0.2, 0.3, 0.02]}><boxGeometry args={[0.07, 0.34, 0.12]} /><meshStandardMaterial color="#e5e7eb" /></mesh>
        <mesh position={[0.2, 0.3, 0.02]}><boxGeometry args={[0.07, 0.34, 0.12]} /><meshStandardMaterial color="#e5e7eb" /></mesh>
        {/* 青綠雙眼＋橘色髮飾 */}
        <mesh position={[-0.07, 0.35, 0.19]}><sphereGeometry args={[0.034, 8, 8]} /><meshStandardMaterial color="#5eead4" emissive="#2dd4bf" emissiveIntensity={1} /></mesh>
        <mesh position={[0.07, 0.35, 0.19]}><sphereGeometry args={[0.034, 8, 8]} /><meshStandardMaterial color="#5eead4" emissive="#2dd4bf" emissiveIntensity={1} /></mesh>
        <mesh position={[0.17, 0.5, 0.06]} rotation={[0, 0, -0.5]}><coneGeometry args={[0.04, 0.16, 4]} /><meshStandardMaterial color="#f97316" emissive="#ea580c" emissiveIntensity={0.7} /></mesh>
        {/* 環繞身邊的流螢光點 */}
        <group ref={orbs} position={[0, 0.1, 0]}>
          {[0, 1, 2].map((i) => (
            <mesh key={i} position={[Math.cos((i / 3) * Math.PI * 2) * 0.55, 0.05 * i, Math.sin((i / 3) * Math.PI * 2) * 0.55]}>
              <sphereGeometry args={[0.045, 8, 8]} />
              <meshStandardMaterial color="#d9f99d" emissive="#bef264" emissiveIntensity={1.4} />
            </mesh>
          ))}
        </group>
      </group>

      {/* ================= 雙手（共用擺動）：薩姆是裝甲拳＋雙刃，流螢是手＋細火刃 ================= */}
      <group ref={animA} position={[0.29, 0.02, 0.06]}>
        <group ref={samHandA} visible={false}>
          <mesh position={[0, -0.1, 0]}><boxGeometry args={[0.12, 0.28, 0.14]} /><meshStandardMaterial color="#334155" /></mesh>
          {!hideProps && (
            <group position={[0, -0.22, 0.04]} rotation={[1.05, 0, 0]}>
              <mesh position={[0, 0.28, 0]}><boxGeometry args={[0.04, 0.68, 0.09]} /><meshStandardMaterial color="#f97316" emissive="#4ade80" emissiveIntensity={0.8} /></mesh>
            </group>
          )}
        </group>
        <group ref={humHandA}>
          <mesh position={[0, -0.1, 0]}><boxGeometry args={[0.09, 0.26, 0.1]} /><meshStandardMaterial color="#111827" /></mesh>
          <mesh position={[0, -0.24, 0]}><sphereGeometry args={[0.05, 8, 8]} /><meshStandardMaterial color="#fde8d7" /></mesh>
          {!hideProps && (
            <group position={[0, -0.24, 0.04]} rotation={[1.05, 0, 0]}>
              <mesh position={[0, 0.24, 0]}><boxGeometry args={[0.025, 0.56, 0.06]} /><meshStandardMaterial color="#fb923c" emissive="#f97316" emissiveIntensity={0.9} /></mesh>
            </group>
          )}
        </group>
      </group>
      <group ref={animB} position={[-0.29, 0.02, 0.06]}>
        <group ref={samHandB} visible={false}>
          <mesh position={[0, -0.1, 0]}><boxGeometry args={[0.12, 0.28, 0.14]} /><meshStandardMaterial color="#334155" /></mesh>
          {!hideProps && (
            <group position={[0, -0.22, 0.04]} rotation={[1.05, 0, 0]}>
              <mesh position={[0, 0.28, 0]}><boxGeometry args={[0.04, 0.68, 0.09]} /><meshStandardMaterial color="#f97316" emissive="#4ade80" emissiveIntensity={0.8} /></mesh>
            </group>
          )}
        </group>
        <group ref={humHandB}>
          <mesh position={[0, -0.1, 0]}><boxGeometry args={[0.09, 0.26, 0.1]} /><meshStandardMaterial color="#111827" /></mesh>
          <mesh position={[0, -0.24, 0]}><sphereGeometry args={[0.05, 8, 8]} /><meshStandardMaterial color="#fde8d7" /></mesh>
        </group>
      </group>
    </group>
  )
}
