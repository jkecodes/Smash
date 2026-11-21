import { useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { raidenEye, raidenZap } from '../game/tortleBridge'
import type { FighterId } from '../game/types'

const MAX_MS = 9000
/** 雷罰惡曜之眼：身後跟著的紫色大環（環上光珠、頂端雷眼、左右巴紋寶珠）。有時效，剩餘不足 1.5 秒時閃爍，協同雷擊時閃亮。 */
export function RaidenEyeRing({ id }: { id: FighterId }) {
  const g = useRef<THREE.Group>(null)
  const ring = useRef<THREE.Mesh>(null)
  const beads = useRef<THREE.Group>(null)
  const mat = useRef<THREE.MeshStandardMaterial>(null)
  useFrame(({ clock }) => {
    const ms = raidenEye[id] ?? 0
    if (!g.current) return
    g.current.visible = ms > 0
    if (ms <= 0) return
    const t = clock.elapsedTime
    const low = ms < 1500
    const zap = Math.min(1, (raidenZap[id] ?? 0) / 300)
    g.current.scale.setScalar(Math.min(1, (MAX_MS - ms) / 300 + 0.15) * (1 + zap * 0.12))
    if (ring.current) ring.current.rotation.z = t * 0.6
    if (beads.current) beads.current.rotation.z = -t * 0.9
    if (mat.current) mat.current.emissiveIntensity = (low ? 0.4 + 0.5 * Math.abs(Math.sin(t * 14)) : 0.9) + zap * 1.6
  })
  const beadPos = Array.from({ length: 10 }, (_, i) => {
    const a = (i / 10) * Math.PI * 2
    return [Math.sin(a) * 1.5, Math.cos(a) * 1.5, 0] as [number, number, number]
  })
  return (
    <group ref={g} visible={false} position={[0, 0.25, -0.5]}>
      <mesh ref={ring}>
        <torusGeometry args={[1.5, 0.05, 8, 48]} />
        <meshStandardMaterial ref={mat} color="#a855f7" emissive="#a855f7" emissiveIntensity={0.9} transparent opacity={0.85} />
      </mesh>
      <mesh><torusGeometry args={[1.38, 0.025, 8, 48]} /><meshStandardMaterial color="#e9d5ff" emissive="#e9d5ff" emissiveIntensity={0.8} transparent opacity={0.7} /></mesh>
      <group ref={beads}>
        {beadPos.map((p, i) => (
          <mesh key={i} position={p}><sphereGeometry args={[0.07, 8, 6]} /><meshStandardMaterial color={i % 2 ? '#e9d5ff' : '#a855f7'} emissive={i % 2 ? '#e9d5ff' : '#a855f7'} emissiveIntensity={1.1} /></mesh>
        ))}
      </group>
      {/* 頂端的雷眼 */}
      <mesh position={[0, 1.5, 0]}><octahedronGeometry args={[0.16, 0]} /><meshStandardMaterial color="#fde68a" emissive="#fbbf24" emissiveIntensity={1.4} /></mesh>
      {/* 左右的巴紋寶珠 */}
      {[-1.5, 1.5].map((x) => (
        <mesh key={x} position={[x, 0, 0]}><sphereGeometry args={[0.16, 12, 10]} /><meshStandardMaterial color="#c084fc" emissive="#a855f7" emissiveIntensity={1.2} /></mesh>
      ))}
    </group>
  )
}
