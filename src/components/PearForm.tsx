import { useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import type * as THREE from 'three'
import { tetoPear } from '../game/tortleBridge'
import type { FighterId } from '../game/types'

/** 重音テト「Teto Pear」：變成一顆黃綠色的梨子，正面是 Teto 的臉（紅眼、赤褐鑽頭髮絲、微笑），滾動時會晃動。 */
export function PearForm({ id }: { id: FighterId }) {
  const g = useRef<THREE.Group>(null)
  const roll = useRef<THREE.Group>(null)
  useFrame(() => {
    const on = (tetoPear[id] ?? 0) > 0
    if (g.current) g.current.visible = on
    if (roll.current && on) roll.current.rotation.z = Math.sin(performance.now() / 120) * 0.12
  })
  return (
    <group ref={g} name="pearForm" visible={false} position={[0, -0.05, 0]}>
      <group ref={roll}>
        {/* 梨身：下方大球＋上方小球 */}
        <mesh position={[0, -0.14, 0]}><sphereGeometry args={[0.52, 20, 16]} /><meshStandardMaterial color="#d9e04a" roughness={0.6} /></mesh>
        <mesh position={[0, 0.32, 0]}><sphereGeometry args={[0.34, 18, 14]} /><meshStandardMaterial color="#cfd94a" roughness={0.6} /></mesh>
        {/* 梗與葉子 */}
        <mesh position={[0.03, 0.72, 0]} rotation={[0, 0, -0.2]}><cylinderGeometry args={[0.03, 0.045, 0.26, 8]} /><meshStandardMaterial color="#6b4423" /></mesh>
        <mesh position={[0.14, 0.7, 0]} rotation={[0, 0, -0.9]} scale={[1, 0.35, 0.6]}><sphereGeometry args={[0.14, 10, 8]} /><meshStandardMaterial color="#4d7c0f" /></mesh>
        {/* Teto 的臉（貼在前方） */}
        <group position={[0, -0.02, 0.46]}>
          <mesh position={[0, 0.02, -0.03]} scale={[1.15, 0.9, 0.3]}><sphereGeometry args={[0.26, 16, 12]} /><meshStandardMaterial color="#fde4dc" /></mesh>
          <mesh position={[-0.12, 0.05, 0.02]}><sphereGeometry args={[0.06, 10, 8]} /><meshStandardMaterial color="#dc2626" emissive="#ef4444" emissiveIntensity={0.5} /></mesh>
          <mesh position={[0.12, 0.05, 0.02]}><sphereGeometry args={[0.06, 10, 8]} /><meshStandardMaterial color="#dc2626" emissive="#ef4444" emissiveIntensity={0.5} /></mesh>
          <mesh position={[0, -0.09, 0.03]} rotation={[0, 0, Math.PI]} scale={[1, 0.5, 0.3]}><torusGeometry args={[0.06, 0.012, 6, 12, Math.PI]} /><meshStandardMaterial color="#9f1239" /></mesh>
          {/* 赤褐色髮絲與兩側鑽頭 */}
          <mesh position={[0, 0.2, 0]} scale={[1.2, 0.5, 0.4]}><sphereGeometry args={[0.24, 14, 10]} /><meshStandardMaterial color="#b4373f" /></mesh>
          <mesh position={[-0.3, 0.02, -0.02]} rotation={[0, 0, 0.1]}><coneGeometry args={[0.08, 0.38, 8]} /><meshStandardMaterial color="#b4373f" /></mesh>
          <mesh position={[0.3, 0.02, -0.02]} rotation={[0, 0, -0.1]}><coneGeometry args={[0.08, 0.38, 8]} /><meshStandardMaterial color="#b4373f" /></mesh>
        </group>
      </group>
    </group>
  )
}
