import { useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import type * as THREE from 'three'
import { getMechanic } from '../game/mechanics'
import type { FighterId } from '../game/types'

/** 黃泉「殘夢」集滿（9 層）：外觀變成白髮、紅眼、黑衣（紅色紋路）與環繞身邊的紅色彼岸花瓣（疊在原本的紫藍模型上） */
export function AcheronForm({ id }: { id: FighterId }) {
  const g = useRef<THREE.Group>(null)
  const petals = useRef<THREE.Group>(null)
  useFrame(({ clock }) => {
    const full = (getMechanic(id)?.gauge ?? 0) >= 99
    if (g.current) g.current.visible = full
    if (petals.current && full) {
      petals.current.rotation.y = clock.elapsedTime * 1.4
      petals.current.position.y = 0.1 + Math.sin(clock.elapsedTime * 2.2) * 0.06
    }
  })
  return (
    <group ref={g} visible={false}>
      {/* 銀白長髮 */}
      <mesh position={[0, 0.39, -0.045]}><sphereGeometry args={[0.24, 14, 12]} /><meshStandardMaterial color="#e5e7eb" /></mesh>
      <mesh position={[0, -0.1, -0.22]} rotation={[Math.PI, 0, 0]}><coneGeometry args={[0.2, 0.95, 10]} /><meshStandardMaterial color="#f3f4f6" /></mesh>
      <mesh position={[-0.2, 0.22, 0]} rotation={[0, 0, 0.18]}><coneGeometry args={[0.07, 0.5, 8]} /><meshStandardMaterial color="#e5e7eb" /></mesh>
      <mesh position={[0.2, 0.22, 0]} rotation={[0, 0, -0.18]}><coneGeometry args={[0.07, 0.5, 8]} /><meshStandardMaterial color="#e5e7eb" /></mesh>
      {/* 紅色眼睛（發光） */}
      {[-0.085, 0.085].map((x) => (
        <mesh key={x} position={[x, 0.33, 0.21]} scale={[1.3, 0.8, 0.5]}><sphereGeometry args={[0.04, 10, 8]} /><meshStandardMaterial color="#dc2626" emissive="#ef4444" emissiveIntensity={1.6} /></mesh>
      ))}
      {/* 黑色披風（紅邊）與胸前、手臂上的血紅紋路、彼岸花 */}
      <mesh position={[0, -0.2, -0.28]} rotation={[0.25, 0, 0]}><boxGeometry args={[0.5, 0.8, 0.05]} /><meshStandardMaterial color="#0b0b10" emissive="#450a0a" emissiveIntensity={0.4} /></mesh>
      <mesh position={[0, -0.2, -0.305]} rotation={[0.25, 0, 0]}><boxGeometry args={[0.52, 0.82, 0.02]} /><meshStandardMaterial color="#dc2626" emissive="#ef4444" emissiveIntensity={0.7} /></mesh>
      <mesh position={[0, 0.02, 0.165]}><boxGeometry args={[0.07, 0.42, 0.03]} /><meshStandardMaterial color="#dc2626" emissive="#ef4444" emissiveIntensity={1} /></mesh>
      <mesh position={[-0.12, -0.02, 0.16]} rotation={[0, 0, 0.5]}><boxGeometry args={[0.04, 0.3, 0.03]} /><meshStandardMaterial color="#dc2626" emissive="#ef4444" emissiveIntensity={1} /></mesh>
      <mesh position={[0.12, -0.02, 0.16]} rotation={[0, 0, -0.5]}><boxGeometry args={[0.04, 0.3, 0.03]} /><meshStandardMaterial color="#dc2626" emissive="#ef4444" emissiveIntensity={1} /></mesh>
      <mesh position={[0, 0.2, 0.16]}><octahedronGeometry args={[0.09, 0]} /><meshStandardMaterial color="#9f1239" emissive="#e11d48" emissiveIntensity={1.2} /></mesh>
      <mesh position={[0.26, 0.08, 0.05]} rotation={[0, 0, 0.5]}><sphereGeometry args={[0.09, 10, 8]} /><meshStandardMaterial color="#111827" emissive="#7f1d1d" emissiveIntensity={0.5} /></mesh>
      <mesh position={[-0.26, 0.08, 0.05]} rotation={[0, 0, -0.5]}><sphereGeometry args={[0.09, 10, 8]} /><meshStandardMaterial color="#111827" emissive="#7f1d1d" emissiveIntensity={0.5} /></mesh>
      {/* 環繞的血紅花瓣 */}
      <group ref={petals}>
        {Array.from({ length: 9 }, (_, i) => {
          const a = (i / 9) * Math.PI * 2
          return (
            <mesh key={i} position={[Math.cos(a) * 0.62, 0.1 + (i % 3) * 0.2, Math.sin(a) * 0.62]} rotation={[0.6, a, 0.4]}>
              <coneGeometry args={[0.06, 0.16, 4]} />
              <meshStandardMaterial color="#e11d48" emissive="#be123c" emissiveIntensity={1} />
            </mesh>
          )
        })}
      </group>
    </group>
  )
}
