import { useFrame } from '@react-three/fiber'
import { useRef } from 'react'
import * as THREE from 'three'
import { gimmickRuntime } from '../game/gimmicks'
import { runtime } from '../game/runtime'
import { gimmickPosAt, type StageDef } from '../game/stages'

export function StageGimmickView({ stage }: { stage: StageDef }) {
  const g = stage.gimmick
  const mainRef = useRef<THREE.Group>(null)
  const subRef = useRef<THREE.Group>(null)
  const warnRef = useRef<THREE.Group>(null)
  const ringRef = useRef<THREE.Mesh>(null)
  const bumpRef = useRef<THREE.Group>(null)

  useFrame(({ clock }) => {
    const t = clock.elapsedTime
    if (!g) return
    const gp = gimmickPosAt(stage, g, runtime.stageTime) // 放在會動層板上的道具／彈跳墊要跟著層板走
    if (g.kind === 'bumper' && mainRef.current) {
      bumpRef.current?.position.set(gp[0], gp[1], 0)
      const pulse = gimmickRuntime.bumpPulse || 0
      const s = 1 + Math.sin(t * 5) * 0.08 + pulse * 0.38
      const sy = 1 + pulse * 0.55
      mainRef.current.scale.set(s, sy, s)
    } else if (g.kind === 'hazard') {
      if (mainRef.current) {
        mainRef.current.visible = gimmickRuntime.hazardState === 'active' || (g.mode === 'pull' && gimmickRuntime.hazardState === 'warn')
        mainRef.current.position.set(gimmickRuntime.hazardPos[0], gimmickRuntime.hazardPos[1], 0)
        const sc = g.mode === 'pull' && gimmickRuntime.hazardState === 'warn' ? 0.45 + Math.sin(t * 18) * 0.12 : 1
        mainRef.current.scale.setScalar(sc)
        mainRef.current.rotation.z = t * 3.8
        mainRef.current.rotation.y = t * 2.4
      }
      if (warnRef.current) {
        warnRef.current.visible = (g.mode === 'bomb' || g.mode === 'pull') && gimmickRuntime.hazardState === 'warn'
        warnRef.current.position.set(gimmickRuntime.hazardPos[0], g.mode === 'pull' ? gimmickRuntime.hazardPos[1] : Math.max(0.08, gimmickRuntime.hazardPos[1] - 0.5), 0)
        const pulse = 0.82 + Math.sin(t * 18) * 0.24
        warnRef.current.scale.set(pulse, pulse, 1)
      }
    } else if (g.kind === 'wind' && mainRef.current) {
      const dir = gimmickRuntime.windDir
      mainRef.current.children.forEach((child, i) => {
        if (g.mode === 'up') {
          child.position.y = ((t * 4.5 + i * 1.1) % 4.5) + 0.3
        } else {
          const span = g.radius * 1.8
          const raw = ((t * 5.5 * dir + i * (span / 5)) % span + span) % span
          child.position.x = g.pos[0] - g.radius * 0.9 + raw
        }
      })
    }
  })

  if (!g || g.kind === 'pickup' || g.kind === 'portal') return null

  if (g.kind === 'bumper') {
    return (
      <group ref={bumpRef} position={[g.pos[0], g.pos[1], 0]}>
        <group ref={mainRef}>
          <mesh position={[0, -0.18, 0]}>
            <cylinderGeometry args={[g.radius * 0.96, g.radius * 1.06, 0.1, 20]} />
            <meshStandardMaterial color="#334155" metalness={0.65} roughness={0.3} />
          </mesh>
          <mesh position={[0, -0.12, 0]} rotation={[Math.PI / 2, 0, 0]}>
            <torusGeometry args={[g.radius * 0.68, 0.055, 8, 20]} />
            <meshStandardMaterial color="#cbd5e1" metalness={0.8} roughness={0.25} />
          </mesh>
          <mesh position={[0, -0.03, 0]}>
            <cylinderGeometry args={[g.radius * 0.85, g.radius, 0.18, 20]} />
            <meshStandardMaterial color={g.color} emissive={g.color} emissiveIntensity={0.65} />
          </mesh>
          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.075, 0]}>
            <ringGeometry args={[g.radius * 0.65, g.radius * 1.05, 24]} />
            <meshBasicMaterial color="#ffffff" transparent opacity={0.8} side={THREE.DoubleSide} />
          </mesh>
        </group>
      </group>
    )
  }

  if (g.kind === 'wind') {
    return (
      <group ref={mainRef}>
        {[0, 1, 2, 3, 4].map((i) => (
          <group
            key={i}
            position={g.mode === 'up' ? [g.pos[0] + (i - 2) * (g.radius * 0.35), 1 + i, 0] : [g.pos[0], g.pos[1] + 0.6 + (i % 3) * 1.1, 0]}
          >
            <mesh>
              <boxGeometry args={g.mode === 'up' ? [0.09, 0.95, 0.09] : [1.35, 0.075, 0.075]} />
              <meshBasicMaterial color={g.color} transparent opacity={0.6} />
            </mesh>
            <mesh position={g.mode === 'up' ? [0.12, -0.2, 0] : [-0.25, 0.14, 0]}>
              <boxGeometry args={g.mode === 'up' ? [0.05, 0.55, 0.05] : [0.75, 0.045, 0.045]} />
              <meshBasicMaterial color="#ffffff" transparent opacity={0.38} />
            </mesh>
          </group>
        ))}
      </group>
    )
  }

  // kind === 'hazard'
  return (
    <>
      <group ref={warnRef} visible={false}>
        <mesh rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[g.radius * 0.58, g.radius, 24]} />
          <meshBasicMaterial color="#ef4444" transparent opacity={0.85} side={THREE.DoubleSide} />
        </mesh>
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.01, 0]}>
          <ringGeometry args={[g.radius * 0.28, g.radius * 0.42, 20]} />
          <meshBasicMaterial color="#fde047" transparent opacity={0.65} side={THREE.DoubleSide} />
        </mesh>
      </group>
      <group ref={mainRef} position={[g.pos[0], g.pos[1], 0]} visible={false}>
        {g.mode === 'pull' ? (
          <>
            <mesh>
              <sphereGeometry args={[0.7, 16, 16]} />
              <meshBasicMaterial color={g.color} transparent opacity={0.75} />
            </mesh>
            <mesh>
              <torusGeometry args={[g.radius * 0.55, 0.08, 8, 24]} />
              <meshBasicMaterial color="#ffffff" transparent opacity={0.6} />
            </mesh>
          </>
        ) : (
          <>
            <mesh>
              <dodecahedronGeometry args={[g.radius * 0.7, 0]} />
              <meshStandardMaterial color={g.color} emissive={g.color} emissiveIntensity={0.85} />
            </mesh>
            <mesh rotation={[0.7, 0.4, 0]}>
              <torusGeometry args={[g.radius * 0.92, 0.06, 8, 20]} />
              <meshBasicMaterial color="#fde047" transparent opacity={0.75} />
            </mesh>
          </>
        )}
      </group>
    </>
  )
}
