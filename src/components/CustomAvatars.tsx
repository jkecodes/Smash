import { useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { useGameStore } from '../game/store'
import { spirit } from '../game/tortleBridge'
import type { CharacterId, FighterId } from '../game/types'

type Style = 'sword' | 'spear' | 'martial' | 'gun' | 'idol' | 'mage'

/** 使用客製化 3D 模型的角色，對應其揮手與攻擊動作風格（由 RetroAvatar.tsx 的 useFrame 驅動） */
export const CUSTOM_STYLE_OF: Partial<Record<CharacterId, Style>> = {
  gojo: 'martial',
  deku: 'martial',
  josuke: 'martial',
  miyabi: 'sword',
  miku: 'idol',
  jinhsi: 'mage',
  ichi: 'mage',
  hutao: 'spear',
  ruri: 'mage',
}

interface CustomAvatarProps {
  charId: CharacterId
  id: FighterId
  hideProps: boolean
  animA: React.RefObject<THREE.Group>
  animB: React.RefObject<THREE.Group>
  legL: React.RefObject<THREE.Group>
  legR: React.RefObject<THREE.Group>
}

function AnimeEyes3D({ iris, plum = false }: { iris: string; plum?: boolean }) {
  return (
    <>
      {[-0.072, 0.072].map((x, idx) => (
        <group key={idx} position={[x, 0.355, 0.195]}>
          <mesh scale={[1.15, 1.35, 0.4]}><sphereGeometry args={[0.036, 10, 8]} /><meshBasicMaterial color="#ffffff" /></mesh>
          <mesh position={[0, -0.004, 0.012]} scale={[1, 1.25, 0.45]}><sphereGeometry args={[0.025, 10, 8]} /><meshStandardMaterial color={iris} emissive={iris} emissiveIntensity={0.4} /></mesh>
          <mesh position={[0, -0.005, 0.022]}><sphereGeometry args={[0.013, 8, 8]} /><meshBasicMaterial color={plum ? '#fef08a' : '#09090b'} /></mesh>
          <mesh position={[0.011, 0.012, 0.026]}><sphereGeometry args={[0.007, 6, 6]} /><meshBasicMaterial color="#ffffff" /></mesh>
          <mesh position={[0, 0.034, 0.01]}><boxGeometry args={[0.068, 0.014, 0.02]} /><meshBasicMaterial color="#18181b" /></mesh>
        </group>
      ))}
    </>
  )
}

function Legs3D({
  legL, legR, thigh, shoe, sock,
}: {
  legL: React.RefObject<THREE.Group>
  legR: React.RefObject<THREE.Group>
  thigh: string
  shoe: string
  sock?: string
}) {
  return (
    <>
      {[
        { ref: legR, x: 0.09 },
        { ref: legL, x: -0.09 },
      ].map(({ ref, x }, idx) => (
        <group key={idx} ref={ref} position={[x, -0.22, 0]}>
          <mesh position={[0, -0.09, 0]} castShadow><cylinderGeometry args={[0.056, 0.048, 0.18, 8]} /><meshStandardMaterial color={thigh} /></mesh>
          {sock && <mesh position={[0, -0.14, 0]}><cylinderGeometry args={[0.051, 0.047, 0.1, 8]} /><meshStandardMaterial color={sock} /></mesh>}
          <mesh position={[0, -0.2, 0.03]}><boxGeometry args={[0.105, 0.09, 0.16]} /><meshStandardMaterial color={shoe} /></mesh>
        </group>
      ))}
    </>
  )
}

/**
 * 九位高辨識度角色的專屬客製化 3D 模型（含立體動漫眼、雙腿靴子動畫與前後層次髮型）。
 * 局部座標以 +Z 為角色正前方、+Y 為上方。
 */
export function CustomAvatar({ charId, id, hideProps, animA, animB, legL, legR }: CustomAvatarProps) {
  const orbitRef = useRef<THREE.Group>(null)
  const orbitBooRef = useRef<THREE.Group>(null)
  const grabbedBooRef = useRef<THREE.Group>(null)
  const grabbedBooFlameRef = useRef<THREE.Mesh>(null)
  const homaRef = useRef<THREE.Group>(null)
  const twintailL = useRef<THREE.Mesh>(null)
  const twintailR = useRef<THREE.Mesh>(null)
  const onibiGroup = useRef<THREE.Group>(null)

  useFrame(({ clock }) => {
    const t = clock.elapsedTime
    if (orbitRef.current) {
      orbitRef.current.rotation.y = t * (charId === 'deku' ? 3.2 : 1.7)
      if (charId === 'hutao' || charId === 'miyabi' || charId === 'jinhsi') {
        orbitRef.current.position.y = 0.24 + Math.sin(t * 3.4) * 0.08
      }
    }
    if (charId === 'hutao') {
      const gs = useGameStore.getState()
      const f = gs.fighters[id]
      const cutin = gs.ultCutin
      const now = performance.now()
      const inCutin = !!cutin && now < cutin.until && (cutin.casterId ? cutin.casterId === id : cutin.charId === 'hutao')
      const sk = f?.skill
      const inUltSkill = sk?.def.id === 'hutao.ult'
      const isHutaoUlt = inCutin || inUltSkill
      if (!isHutaoUlt) {
        if (orbitBooRef.current) {
          orbitBooRef.current.visible = true
          orbitBooRef.current.position.set(-0.48, 0.08, 0.12)
          orbitBooRef.current.scale.setScalar(1)
        }
        if (grabbedBooRef.current) grabbedBooRef.current.visible = false
        if (homaRef.current) homaRef.current.visible = true
      } else {
        if (homaRef.current) homaRef.current.visible = false
        const sec = inCutin ? Math.max(0, (now - cutin!.startedAt) / 1000) : 0
        const grabbing = inCutin ? sec < 0.22 : (sk?.phase === 'startup' && sk.phaseMs < 180)
        if (grabbing) {
          const u = inCutin ? Math.min(1, sec / 0.22) : Math.min(1, (sk?.phaseMs ?? 0) / 180)
          if (orbitBooRef.current) {
            orbitBooRef.current.visible = true
            orbitBooRef.current.position.set(
              THREE.MathUtils.lerp(-0.48, 0.24, u),
              THREE.MathUtils.lerp(0.08, -0.1, u),
              THREE.MathUtils.lerp(0.12, 0.2, u)
            )
            orbitBooRef.current.scale.setScalar(THREE.MathUtils.lerp(1, 1.35, u))
          }
          if (grabbedBooRef.current) grabbedBooRef.current.visible = false
        } else {
          if (orbitBooRef.current) orbitBooRef.current.visible = false
          if (grabbedBooRef.current) {
            grabbedBooRef.current.visible = true
            let s = 2.4
            if (inCutin) {
              const p = Math.min(1, (sec - 0.22) / 0.35)
              s = THREE.MathUtils.lerp(0.9, 2.05, 1 - Math.pow(1 - p, 3)) + Math.sin(t * 16) * 0.08
            } else if (sk?.phase === 'startup') {
              const p = Math.min(1, (sk.phaseMs - 180) / 340)
              s = THREE.MathUtils.lerp(0.95, 2.4, p)
            } else if (sk?.phase === 'active') {
              s = 2.55 + Math.sin(t * 24) * 0.18
            } else if (sk?.phase === 'recovery') {
              const p = Math.min(1, sk.phaseMs / 400)
              s = THREE.MathUtils.lerp(2.45, 0.6, p)
            }
            grabbedBooRef.current.scale.setScalar(s)
          }
          if (grabbedBooFlameRef.current) {
            grabbedBooFlameRef.current.rotation.z = t * 14
            grabbedBooFlameRef.current.rotation.x = Math.sin(t * 9) * 0.35
          }
        }
      }
    }
    if (charId === 'miku') {
      const sway = Math.sin(t * 2.6) * 0.06
      const tilt = 0.1 + Math.cos(t * 2.2) * 0.05
      if (twintailL.current) twintailL.current.rotation.set(tilt, 0, 0.18 + sway)
      if (twintailR.current) twintailR.current.rotation.set(tilt, 0, -0.18 - sway)
    }
    if (charId === 'ruri' && onibiGroup.current) {
      onibiGroup.current.rotation.y = t * 2.1
      const awake = (spirit[id] ?? 0) > 0
      const cMain = awake ? '#67e8f9' : '#fb923c'
      const cEmissive = awake ? '#22d3ee' : '#f97316'
      onibiGroup.current.children.forEach((m) => {
        const mesh = m as THREE.Mesh
        const mat = mesh.material as THREE.MeshStandardMaterial | undefined
        if (mat && mat.isMeshStandardMaterial) {
          mat.color.set(cMain)
          mat.emissive.set(cEmissive)
          mat.emissiveIntensity = awake ? 1.5 : 0.9
        }
      })
    }
  })

  if (charId === 'gojo') {
    return (
      <group>
        <Legs3D legL={legL} legR={legR} thigh="#0f172a" shoe="#18181b" />
        {/* 高專深藍黑制服＋高領金扣 */}
        <mesh position={[0, -0.06, 0]} castShadow><cylinderGeometry args={[0.175, 0.23, 0.38, 12]} /><meshStandardMaterial color="#0f172a" /></mesh>
        <mesh position={[0, 0.14, 0.01]}><cylinderGeometry args={[0.17, 0.18, 0.14, 12]} /><meshStandardMaterial color="#1e1b4b" /></mesh>
        <mesh position={[0.04, 0.08, 0.17]}><sphereGeometry args={[0.025, 8, 8]} /><meshStandardMaterial color="#fbbf24" metalness={0.7} roughness={0.25} /></mesh>
        {/* 頭與招牌六眼眼罩＋上翹銀白刺蝟髮 */}
        <mesh position={[0, 0.35, 0.02]} castShadow><sphereGeometry args={[0.2, 14, 14]} /><meshStandardMaterial color="#fde8d7" /></mesh>
        <mesh position={[0, 0.39, -0.02]}><sphereGeometry args={[0.215, 14, 12]} /><meshStandardMaterial color="#f8fafc" /></mesh>
        {[[-0.1, 0.58, 0.04, 0.35], [0, 0.63, 0.05, 0], [0.1, 0.58, 0.04, -0.35], [-0.16, 0.51, -0.04, 0.55], [0.16, 0.51, -0.04, -0.55], [0, 0.55, -0.1, -0.1]].map(([x, y, z, rz], i) => (
          <mesh key={i} position={[x, y, z]} rotation={[0.15, 0, rz]}><coneGeometry args={[0.075, 0.25, 5]} /><meshStandardMaterial color="#f8fafc" /></mesh>
        ))}
        {/* 黑色眼罩＋邊緣六眼微光 */}
        <mesh position={[0, 0.37, 0.14]}><boxGeometry args={[0.35, 0.1, 0.18]} /><meshStandardMaterial color="#09090b" /></mesh>
        <mesh position={[-0.08, 0.37, 0.22]}><boxGeometry args={[0.06, 0.016, 0.02]} /><meshStandardMaterial color="#38bdf8" emissive="#38bdf8" emissiveIntensity={1.2} /></mesh>
        <mesh position={[0.08, 0.37, 0.22]}><boxGeometry args={[0.06, 0.016, 0.02]} /><meshStandardMaterial color="#38bdf8" emissive="#38bdf8" emissiveIntensity={1.2} /></mesh>
        {/* 環繞旋轉：術式反轉「赫」與順轉「蒼」 */}
        <group ref={orbitRef} position={[0, 0.22, 0]}>
          <mesh position={[0.52, 0.1, 0]}><sphereGeometry args={[0.075, 10, 10]} /><meshStandardMaterial color="#ef4444" emissive="#dc2626" emissiveIntensity={1.4} /></mesh>
          <mesh position={[-0.52, -0.05, 0]}><sphereGeometry args={[0.075, 10, 10]} /><meshStandardMaterial color="#38bdf8" emissive="#0284c7" emissiveIntensity={1.4} /></mesh>
        </group>
        <group ref={animA} position={[0.26, 0.06, 0]}>
          <mesh position={[0, -0.12, 0.05]}><boxGeometry args={[0.11, 0.28, 0.12]} /><meshStandardMaterial color="#0f172a" /></mesh>
          <mesh position={[0, -0.27, 0.05]}><sphereGeometry args={[0.055, 8, 8]} /><meshStandardMaterial color="#fde8d7" /></mesh>
          {!hideProps && <mesh position={[0, -0.26, 0.12]}><torusGeometry args={[0.07, 0.016, 6, 14]} /><meshBasicMaterial color="#818cf8" /></mesh>}
        </group>
        <group ref={animB} position={[-0.26, 0.06, 0]}>
          <mesh position={[0, -0.12, 0.05]}><boxGeometry args={[0.11, 0.28, 0.12]} /><meshStandardMaterial color="#0f172a" /></mesh>
          <mesh position={[0, -0.27, 0.05]}><sphereGeometry args={[0.055, 8, 8]} /><meshStandardMaterial color="#fde8d7" /></mesh>
        </group>
      </group>
    )
  }

  if (charId === 'deku') {
    return (
      <group>
        <Legs3D legL={legL} legR={legR} thigh="#14532d" shoe="#dc2626" />
        {/* 深綠英雄服＋黃色殘破圍巾＋金屬面罩護領＋紅腰帶 */}
        <mesh position={[0, -0.05, 0]} castShadow><cylinderGeometry args={[0.175, 0.22, 0.36, 12]} /><meshStandardMaterial color="#14532d" /></mesh>
        <mesh position={[0, 0.04, 0.12]}><boxGeometry args={[0.24, 0.22, 0.1]} /><meshStandardMaterial color="#15803d" /></mesh>
        <mesh position={[0, -0.16, 0.02]}><cylinderGeometry args={[0.225, 0.23, 0.06, 12]} /><meshStandardMaterial color="#dc2626" /></mesh>
        <mesh position={[0, 0.18, 0.02]} rotation={[Math.PI / 2, 0, 0]}><torusGeometry args={[0.17, 0.06, 8, 16]} /><meshStandardMaterial color="#facc15" /></mesh>
        <mesh position={[0, 0.14, -0.22]} rotation={[0.45, 0, 0]}><boxGeometry args={[0.2, 0.42, 0.06]} /><meshStandardMaterial color="#eab308" /></mesh>
        <mesh position={[0, 0.24, 0.14]}><boxGeometry args={[0.22, 0.08, 0.1]} /><meshStandardMaterial color="#94a3b8" metalness={0.6} roughness={0.3} /></mesh>
        {/* 頭與蓬鬆墨綠捲刺髮＋翠綠雙眼 */}
        <mesh position={[0, 0.36, 0.02]} castShadow><sphereGeometry args={[0.195, 14, 14]} /><meshStandardMaterial color="#fde8d7" /></mesh>
        <AnimeEyes3D iris="#22c55e" />
        <mesh position={[0, 0.4, -0.03]}><sphereGeometry args={[0.22, 14, 12]} /><meshStandardMaterial color="#14532d" /></mesh>
        {[[-0.14, 0.54, 0.06, 0.5], [0, 0.59, 0.04, 0], [0.14, 0.54, 0.06, -0.5], [-0.18, 0.43, -0.02, 0.8], [0.18, 0.43, -0.02, -0.8]].map(([x, y, z, rz], i) => (
          <mesh key={i} position={[x, y, z]} rotation={[0.2, 0, rz]}><coneGeometry args={[0.085, 0.22, 6]} /><meshStandardMaterial color="#15803d" /></mesh>
        ))}
        {/* OFA 全覆蓋翠綠雷弧 */}
        <group ref={orbitRef} position={[0, 0.08, 0]}>
          {[0, 1, 2].map((i) => {
            const a = (i / 3) * Math.PI * 2
            return <mesh key={i} position={[Math.cos(a) * 0.44, (i - 1) * 0.14, Math.sin(a) * 0.44]} rotation={[0.4, a, 0.5]}><boxGeometry args={[0.04, 0.26, 0.04]} /><meshBasicMaterial color="#4ade80" /></mesh>
          })}
        </group>
        <group ref={animA} position={[0.25, 0.06, 0]}>
          <mesh position={[0, -0.1, 0.05]}><boxGeometry args={[0.11, 0.24, 0.11]} /><meshStandardMaterial color="#14532d" /></mesh>
          <mesh position={[0, -0.25, 0.06]}><boxGeometry args={[0.12, 0.13, 0.13]} /><meshStandardMaterial color="#dc2626" /></mesh>
          {!hideProps && <mesh position={[0, -0.25, 0.14]}><sphereGeometry args={[0.06, 8, 8]} /><meshBasicMaterial color="#4ade80" /></mesh>}
        </group>
        <group ref={animB} position={[-0.25, 0.06, 0]}>
          <mesh position={[0, -0.1, 0.05]}><boxGeometry args={[0.11, 0.24, 0.11]} /><meshStandardMaterial color="#14532d" /></mesh>
          <mesh position={[0, -0.25, 0.06]}><boxGeometry args={[0.12, 0.13, 0.13]} /><meshStandardMaterial color="#dc2626" /></mesh>
        </group>
      </group>
    )
  }

  if (charId === 'josuke') {
    return (
      <group>
        <Legs3D legL={legL} legR={legR} thigh="#1e1b4b" shoe="#18181b" />
        {/* 高領深靛藍長版學生服＋黃內襯＋胸前金愛心與和平徽章 */}
        <mesh position={[0, -0.07, 0]} castShadow><cylinderGeometry args={[0.185, 0.24, 0.4, 12]} /><meshStandardMaterial color="#312e81" /></mesh>
        <mesh position={[0, 0.03, 0.14]}><boxGeometry args={[0.16, 0.28, 0.08]} /><meshStandardMaterial color="#fde047" /></mesh>
        <mesh position={[-0.07, 0.07, 0.19]}><sphereGeometry args={[0.042, 8, 8]} /><meshStandardMaterial color="#ec4899" emissive="#f472b6" emissiveIntensity={0.4} /></mesh>
        <mesh position={[0.07, 0.07, 0.19]}><sphereGeometry args={[0.042, 8, 8]} /><meshStandardMaterial color="#facc15" metalness={0.7} roughness={0.2} /></mesh>
        {/* 頭部＋蔚藍雙眼＋超大前凸光澤深靛藍飛機頭 */}
        <mesh position={[0, 0.35, 0.02]} castShadow><sphereGeometry args={[0.195, 14, 14]} /><meshStandardMaterial color="#fde8d7" /></mesh>
        <AnimeEyes3D iris="#38bdf8" />
        <mesh position={[0, 0.41, -0.05]}><sphereGeometry args={[0.21, 12, 10]} /><meshStandardMaterial color="#1e1b4b" /></mesh>
        <mesh position={[0, 0.52, 0.16]} rotation={[0.55, 0, 0]} castShadow><cylinderGeometry args={[0.13, 0.16, 0.44, 12]} /><meshStandardMaterial color="#1e1b4b" roughness={0.22} metalness={0.25} /></mesh>
        <mesh position={[0, 0.55, 0.24]} rotation={[0.35, 0, 0]}><boxGeometry args={[0.2, 0.18, 0.26]} /><meshStandardMaterial color="#312e81" roughness={0.2} /></mesh>
        <group ref={orbitRef} position={[0, 0.16, 0]}>
          <mesh position={[0.48, 0.08, 0]}><octahedronGeometry args={[0.085, 0]} /><meshStandardMaterial color="#f472b6" emissive="#ec4899" emissiveIntensity={1.1} /></mesh>
          <mesh position={[-0.48, -0.02, 0]}><octahedronGeometry args={[0.075, 0]} /><meshStandardMaterial color="#38bdf8" emissive="#0ea5e9" emissiveIntensity={1.0} /></mesh>
        </group>
        <group ref={animA} position={[0.26, 0.06, 0]}>
          <mesh position={[0, -0.12, 0.06]}><boxGeometry args={[0.11, 0.28, 0.12]} /><meshStandardMaterial color="#312e81" /></mesh>
          <mesh position={[0, -0.27, 0.06]}><sphereGeometry args={[0.06, 8, 8]} /><meshStandardMaterial color="#fde8d7" /></mesh>
          {!hideProps && <mesh position={[0, -0.26, 0.14]}><octahedronGeometry args={[0.07, 0]} /><meshStandardMaterial color="#f472b6" emissive="#ec4899" emissiveIntensity={0.9} /></mesh>}
        </group>
        <group ref={animB} position={[-0.26, 0.06, 0]}>
          <mesh position={[0, -0.12, 0.06]}><boxGeometry args={[0.11, 0.28, 0.12]} /><meshStandardMaterial color="#312e81" /></mesh>
          <mesh position={[0, -0.27, 0.06]}><sphereGeometry args={[0.06, 8, 8]} /><meshStandardMaterial color="#fde8d7" /></mesh>
        </group>
      </group>
    )
  }

  if (charId === 'miyabi') {
    return (
      <group>
        <Legs3D legL={legL} legR={legR} thigh="#18181b" shoe="#0f172a" />
        <mesh position={[0, -0.06, 0]} castShadow><cylinderGeometry args={[0.175, 0.27, 0.4, 12]} /><meshStandardMaterial color="#0f172a" /></mesh>
        <mesh position={[0, 0.05, 0.12]}><boxGeometry args={[0.22, 0.26, 0.08]} /><meshStandardMaterial color="#f8fafc" /></mesh>
        <mesh position={[0, -0.08, 0.16]}><boxGeometry args={[0.3, 0.06, 0.08]} /><meshStandardMaterial color="#22d3ee" emissive="#06b6d4" emissiveIntensity={0.4} /></mesh>
        <mesh position={[0, 0.34, 0.02]} castShadow><sphereGeometry args={[0.195, 14, 14]} /><meshStandardMaterial color="#fde8d7" /></mesh>
        <AnimeEyes3D iris="#ef4444" />
        <mesh position={[0, 0.38, -0.04]}><sphereGeometry args={[0.215, 14, 12]} /><meshStandardMaterial color="#18181b" /></mesh>
        {/* 側鬢與後馬尾 */}
        <mesh position={[-0.19, 0.24, 0.04]}><boxGeometry args={[0.055, 0.24, 0.09]} /><meshStandardMaterial color="#18181b" /></mesh>
        <mesh position={[0.19, 0.24, 0.04]}><boxGeometry args={[0.055, 0.24, 0.09]} /><meshStandardMaterial color="#18181b" /></mesh>
        {/* 修長尖銳黑狐耳 */}
        <mesh position={[-0.12, 0.68, 0.01]} rotation={[0, 0, 0.16]}><coneGeometry args={[0.065, 0.36, 5]} /><meshStandardMaterial color="#09090b" /></mesh>
        <mesh position={[-0.12, 0.66, 0.04]} rotation={[0, 0, 0.16]}><coneGeometry args={[0.032, 0.24, 4]} /><meshStandardMaterial color="#fda4af" /></mesh>
        <mesh position={[0.12, 0.68, 0.01]} rotation={[0, 0, -0.16]}><coneGeometry args={[0.065, 0.36, 5]} /><meshStandardMaterial color="#09090b" /></mesh>
        <mesh position={[0.12, 0.66, 0.04]} rotation={[0, 0, -0.16]}><coneGeometry args={[0.032, 0.24, 4]} /><meshStandardMaterial color="#fda4af" /></mesh>
        <group ref={orbitRef} position={[-0.36, 0.24, -0.06]}>
          <mesh><sphereGeometry args={[0.09, 10, 10]} /><meshStandardMaterial color="#22d3ee" emissive="#06b6d4" emissiveIntensity={1.4} /></mesh>
          <mesh position={[0, 0, 0.07]}><sphereGeometry args={[0.04, 8, 8]} /><meshBasicMaterial color="#0f172a" /></mesh>
        </group>
        <group ref={animA} position={[0.25, 0.06, 0]}>
          <mesh position={[0, -0.12, 0.06]}><boxGeometry args={[0.1, 0.26, 0.11]} /><meshStandardMaterial color="#0f172a" /></mesh>
          <mesh position={[0, -0.26, 0.06]}><sphereGeometry args={[0.052, 8, 8]} /><meshStandardMaterial color="#fde8d7" /></mesh>
          {!hideProps && (
            <group position={[0, -0.26, 0.08]} rotation={[1.05, 0, 0]}>
              <mesh position={[0, 0.42, 0]}><boxGeometry args={[0.038, 0.72, 0.065]} /><meshStandardMaterial color="#e0f2fe" emissive="#22d3ee" emissiveIntensity={0.85} /></mesh>
              <mesh position={[0, 0.06, 0]}><boxGeometry args={[0.14, 0.04, 0.14]} /><meshStandardMaterial color="#dc2626" /></mesh>
            </group>
          )}
        </group>
        <group ref={animB} position={[-0.25, 0.06, 0]}>
          <mesh position={[0, -0.12, 0.06]}><boxGeometry args={[0.12, 0.26, 0.13]} /><meshStandardMaterial color="#18181b" metalness={0.6} roughness={0.3} /></mesh>
          <mesh position={[0, -0.26, 0.06]}><sphereGeometry args={[0.052, 8, 8]} /><meshStandardMaterial color="#fde8d7" /></mesh>
        </group>
      </group>
    )
  }

  if (charId === 'miku') {
    return (
      <group>
        <Legs3D legL={legL} legR={legR} thigh="#fde8d7" shoe="#18181b" sock="#1f2937" />
        {/* 無袖白襯衫＋蔥綠領帶＋黑綠百褶裙 */}
        <mesh position={[0, 0.02, 0]}><cylinderGeometry args={[0.155, 0.175, 0.24, 12]} /><meshStandardMaterial color="#f8fafc" /></mesh>
        <mesh position={[0, 0.02, 0.165]}><boxGeometry args={[0.06, 0.2, 0.03]} /><meshStandardMaterial color="#39c5bb" /></mesh>
        <mesh position={[0, -0.16, 0]} castShadow><cylinderGeometry args={[0.17, 0.29, 0.2, 12]} /><meshStandardMaterial color="#1f2937" /></mesh>
        <mesh position={[0, -0.25, 0]}><cylinderGeometry args={[0.285, 0.3, 0.04, 12]} /><meshStandardMaterial color="#39c5bb" /></mesh>
        {/* 頭＋雙眼＋分層前瀏海＋自然擺動超長蔥綠雙馬尾＋黑粉髮飾＋頭戴式耳機麥克風 */}
        <mesh position={[0, 0.34, 0.02]} castShadow><sphereGeometry args={[0.195, 14, 14]} /><meshStandardMaterial color="#fde8d7" /></mesh>
        <AnimeEyes3D iris="#2dd4bf" />
        <mesh position={[0, 0.38, -0.04]}><sphereGeometry args={[0.215, 14, 12]} /><meshStandardMaterial color="#39c5bb" /></mesh>
        {/* 前額層次瀏海 */}
        {[-0.075, 0, 0.075].map((bx, i) => (
          <mesh key={i} position={[bx, 0.41, 0.18 + (i === 1 ? 0.01 : 0)]} rotation={[0.25, 0, (1 - i) * 0.14]}><coneGeometry args={[0.046, 0.16, 4]} /><meshStandardMaterial color="#39c5bb" /></mesh>
        ))}
        {/* 粉黑方塊髮圈 */}
        <mesh position={[-0.2, 0.44, -0.04]}><boxGeometry args={[0.085, 0.085, 0.085]} /><meshStandardMaterial color="#111827" /></mesh>
        <mesh position={[-0.2, 0.44, -0.04]}><boxGeometry args={[0.092, 0.065, 0.065]} /><meshStandardMaterial color="#ec4899" emissive="#ec4899" emissiveIntensity={0.45} /></mesh>
        <mesh position={[0.2, 0.44, -0.04]}><boxGeometry args={[0.085, 0.085, 0.085]} /><meshStandardMaterial color="#111827" /></mesh>
        <mesh position={[0.2, 0.44, -0.04]}><boxGeometry args={[0.092, 0.065, 0.065]} /><meshStandardMaterial color="#ec4899" emissive="#ec4899" emissiveIntensity={0.45} /></mesh>
        {/* 擺動雙馬尾 */}
        <mesh ref={twintailL} position={[-0.27, 0.04, -0.08]} rotation={[0.1, 0, 0.18]}><coneGeometry args={[0.09, 0.85, 8]} /><meshStandardMaterial color="#39c5bb" /></mesh>
        <mesh ref={twintailR} position={[0.27, 0.04, -0.08]} rotation={[0.1, 0, -0.18]}><coneGeometry args={[0.09, 0.85, 8]} /><meshStandardMaterial color="#39c5bb" /></mesh>
        {/* 耳機頭箍與雙耳罩＋青光麥克風支架 */}
        <mesh position={[0, 0.36, 0.02]}><torusGeometry args={[0.215, 0.018, 6, 20, Math.PI]} /><meshStandardMaterial color="#111827" /></mesh>
        <mesh position={[-0.21, 0.35, 0.04]}><boxGeometry args={[0.04, 0.11, 0.11]} /><meshStandardMaterial color="#111827" emissive="#39c5bb" emissiveIntensity={0.5} /></mesh>
        <mesh position={[0.21, 0.35, 0.04]}><boxGeometry args={[0.04, 0.11, 0.11]} /><meshStandardMaterial color="#111827" emissive="#39c5bb" emissiveIntensity={0.5} /></mesh>
        <mesh position={[0.2, 0.31, 0.11]} rotation={[Math.PI / 2 - 0.15, 0.42, 0]}><cylinderGeometry args={[0.008, 0.008, 0.16, 6]} /><meshStandardMaterial color="#111827" /></mesh>
        <mesh position={[0.14, 0.28, 0.19]}><sphereGeometry args={[0.016, 6, 6]} /><meshBasicMaterial color="#5eead4" /></mesh>
        <group ref={animA} position={[0.25, 0.06, 0]}>
          <mesh position={[0, -0.13, 0.05]}><boxGeometry args={[0.1, 0.26, 0.11]} /><meshStandardMaterial color="#111827" /></mesh>
          <mesh position={[0, -0.04, 0.05]}><boxGeometry args={[0.105, 0.028, 0.115]} /><meshStandardMaterial color="#39c5bb" emissive="#39c5bb" emissiveIntensity={0.75} /></mesh>
          <mesh position={[0, -0.27, 0.05]}><sphereGeometry args={[0.05, 8, 8]} /><meshStandardMaterial color="#fde8d7" /></mesh>
          {!hideProps && (
            <group position={[0, -0.27, 0.08]} rotation={[0.95, 0, 0]}>
              <mesh position={[0, 0.08, 0]}><cylinderGeometry args={[0.032, 0.036, 0.24, 8]} /><meshStandardMaterial color="#f8fafc" /></mesh>
              <mesh position={[0, 0.3, 0]}><cylinderGeometry args={[0.028, 0.032, 0.28, 8]} /><meshStandardMaterial color="#22c55e" /></mesh>
              <mesh position={[0.03, 0.42, 0]} rotation={[0, 0, -0.3]}><cylinderGeometry args={[0.015, 0.02, 0.14, 6]} /><meshStandardMaterial color="#4ade80" /></mesh>
            </group>
          )}
        </group>
        <group ref={animB} position={[-0.25, 0.06, 0]}>
          <mesh position={[0, -0.13, 0.05]}><boxGeometry args={[0.1, 0.26, 0.11]} /><meshStandardMaterial color="#111827" /></mesh>
          <mesh position={[0, -0.04, 0.05]}><boxGeometry args={[0.105, 0.028, 0.115]} /><meshStandardMaterial color="#39c5bb" emissive="#39c5bb" emissiveIntensity={0.75} /></mesh>
          <mesh position={[0, -0.27, 0.05]}><sphereGeometry args={[0.05, 8, 8]} /><meshStandardMaterial color="#fde8d7" /></mesh>
        </group>
      </group>
    )
  }

  if (charId === 'jinhsi') {
    return (
      <group>
        <Legs3D legL={legL} legR={legR} thigh="#f8fafc" shoe="#334155" />
        {/* 白金今州令尹長袍＋深灰腰封＋金龍角與歲主光環 */}
        <mesh position={[0, -0.08, 0]} castShadow><cylinderGeometry args={[0.175, 0.28, 0.42, 14]} /><meshStandardMaterial color="#f8fafc" /></mesh>
        <mesh position={[0, 0.02, 0.02]}><cylinderGeometry args={[0.195, 0.21, 0.1, 12]} /><meshStandardMaterial color="#334155" /></mesh>
        <mesh position={[0, 0.02, 0.19]}><octahedronGeometry args={[0.05, 0]} /><meshStandardMaterial color="#fde047" emissive="#fbbf24" emissiveIntensity={0.8} /></mesh>
        <mesh position={[0, 0.34, 0.02]} castShadow><sphereGeometry args={[0.195, 14, 14]} /><meshStandardMaterial color="#fde8d7" /></mesh>
        <AnimeEyes3D iris="#eab308" />
        <mesh position={[0, 0.38, -0.04]}><sphereGeometry args={[0.22, 14, 12]} /><meshStandardMaterial color="#f8fafc" /></mesh>
        <mesh position={[0, 0.02, -0.22]} rotation={[Math.PI, 0, 0]}><coneGeometry args={[0.2, 0.72, 10]} /><meshStandardMaterial color="#e2e8f0" /></mesh>
        <mesh position={[-0.19, 0.2, 0.03]}><boxGeometry args={[0.055, 0.32, 0.08]} /><meshStandardMaterial color="#f8fafc" /></mesh>
        <mesh position={[0.19, 0.2, 0.03]}><boxGeometry args={[0.055, 0.32, 0.08]} /><meshStandardMaterial color="#f8fafc" /></mesh>
        <mesh position={[-0.12, 0.62, 0.04]} rotation={[0, 0, 0.28]}><coneGeometry args={[0.045, 0.26, 6]} /><meshStandardMaterial color="#fde047" emissive="#fbbf24" emissiveIntensity={0.75} /></mesh>
        <mesh position={[0.12, 0.62, 0.04]} rotation={[0, 0, -0.28]}><coneGeometry args={[0.045, 0.26, 6]} /><meshStandardMaterial color="#fde047" emissive="#fbbf24" emissiveIntensity={0.75} /></mesh>
        <mesh position={[0, 0.38, -0.25]}><torusGeometry args={[0.32, 0.02, 8, 28]} /><meshBasicMaterial color="#fde047" /></mesh>
        <group ref={orbitRef} position={[0, 0.24, 0]}>
          <mesh position={[0.5, 0.1, 0]}><sphereGeometry args={[0.06, 10, 10]} /><meshStandardMaterial color="#fef08a" emissive="#fde047" emissiveIntensity={1.3} /></mesh>
          <mesh position={[-0.5, -0.1, 0]}><sphereGeometry args={[0.06, 10, 10]} /><meshStandardMaterial color="#fef08a" emissive="#fde047" emissiveIntensity={1.3} /></mesh>
        </group>
        <group ref={animA} position={[0.25, 0.06, 0]}>
          <mesh position={[0, -0.12, 0.06]}><boxGeometry args={[0.11, 0.26, 0.11]} /><meshStandardMaterial color="#f8fafc" /></mesh>
          <mesh position={[0, -0.26, 0.06]}><sphereGeometry args={[0.052, 8, 8]} /><meshStandardMaterial color="#fde8d7" /></mesh>
          {!hideProps && (
            <group position={[0, -0.26, 0.08]} rotation={[1.05, 0, 0]}>
              <mesh position={[0, 0.44, 0]}><boxGeometry args={[0.055, 0.76, 0.08]} /><meshStandardMaterial color="#fef08a" emissive="#facc15" emissiveIntensity={0.7} /></mesh>
              <mesh position={[0, 0.06, 0]}><boxGeometry args={[0.16, 0.05, 0.16]} /><meshStandardMaterial color="#f59e0b" /></mesh>
            </group>
          )}
        </group>
        <group ref={animB} position={[-0.25, 0.06, 0]}>
          <mesh position={[0, -0.12, 0.06]}><boxGeometry args={[0.11, 0.26, 0.11]} /><meshStandardMaterial color="#f8fafc" /></mesh>
          <mesh position={[0, -0.26, 0.06]}><sphereGeometry args={[0.052, 8, 8]} /><meshStandardMaterial color="#fde8d7" /></mesh>
        </group>
      </group>
    )
  }

  if (charId === 'ichi') {
    return (
      <group>
        <Legs3D legL={legL} legR={legR} thigh="#1e293b" shoe="#451a03" />
        {/* 藍黑獵人魔女斗篷外套＋毛領＋腰袋 */}
        <mesh position={[0, -0.06, 0]} castShadow><cylinderGeometry args={[0.18, 0.26, 0.4, 12]} /><meshStandardMaterial color="#1e3a8a" /></mesh>
        <mesh position={[0, 0.12, -0.04]}><cylinderGeometry args={[0.25, 0.28, 0.12, 12]} /><meshStandardMaterial color="#334155" /></mesh>
        <mesh position={[-0.14, -0.14, 0.16]}><boxGeometry args={[0.12, 0.12, 0.08]} /><meshStandardMaterial color="#78350f" /></mesh>
        <mesh position={[0, 0.34, 0.02]} castShadow><sphereGeometry args={[0.195, 14, 14]} /><meshStandardMaterial color="#fde8d7" /></mesh>
        <AnimeEyes3D iris="#38bdf8" />
        <mesh position={[0, 0.38, -0.04]}><sphereGeometry args={[0.215, 14, 12]} /><meshStandardMaterial color="#111827" /></mesh>
        <group position={[0, 0.5, 0]} rotation={[-0.08, 0, -0.08]}>
          <mesh><cylinderGeometry args={[0.38, 0.4, 0.04, 16]} /><meshStandardMaterial color="#0f172a" /></mesh>
          <mesh position={[0, 0.04, 0]}><cylinderGeometry args={[0.21, 0.22, 0.04, 14]} /><meshStandardMaterial color="#facc15" /></mesh>
          <mesh position={[-0.02, 0.24, -0.02]} rotation={[0, 0, 0.14]}><coneGeometry args={[0.21, 0.44, 12]} /><meshStandardMaterial color="#1e293b" /></mesh>
        </group>
        <group ref={orbitRef} position={[0, 0.22, 0]}>
          <mesh position={[0.48, 0.08, 0]}><octahedronGeometry args={[0.075, 0]} /><meshStandardMaterial color="#facc15" emissive="#eab308" emissiveIntensity={1.2} /></mesh>
          <mesh position={[-0.48, -0.04, 0]}><octahedronGeometry args={[0.075, 0]} /><meshStandardMaterial color="#38bdf8" emissive="#0284c7" emissiveIntensity={1.2} /></mesh>
        </group>
        <group ref={animA} position={[0.26, 0.06, 0]}>
          <mesh position={[0, -0.12, 0.06]}><boxGeometry args={[0.11, 0.26, 0.12]} /><meshStandardMaterial color="#1e3a8a" /></mesh>
          <mesh position={[0, -0.26, 0.06]}><sphereGeometry args={[0.052, 8, 8]} /><meshStandardMaterial color="#fde8d7" /></mesh>
          {!hideProps && (
            <group position={[0, -0.26, 0.08]} rotation={[1.05, 0, 0]}>
              <mesh position={[0, 0.27, 0]}><boxGeometry args={[0.04, 0.44, 0.07]} /><meshStandardMaterial color="#e2e8f0" emissive="#38bdf8" emissiveIntensity={0.65} /></mesh>
              <mesh position={[0, 0.05, 0]}><boxGeometry args={[0.12, 0.035, 0.12]} /><meshStandardMaterial color="#92400e" /></mesh>
            </group>
          )}
        </group>
        <group ref={animB} position={[-0.26, 0.06, 0]}>
          <mesh position={[0, -0.12, 0.06]}><boxGeometry args={[0.11, 0.26, 0.12]} /><meshStandardMaterial color="#1e3a8a" /></mesh>
          <mesh position={[0, -0.26, 0.06]}><sphereGeometry args={[0.052, 8, 8]} /><meshStandardMaterial color="#fde8d7" /></mesh>
        </group>
      </group>
    )
  }

  if (charId === 'hutao') {
    return (
      <group>
        <Legs3D legL={legL} legR={legR} thigh="#fde8d7" shoe="#18181b" sock="#f8fafc" />
        {/* 往生堂黑紅立領長褂＋三顆金盤扣＋背後分岔燕尾下擺與火神之眼 */}
        <mesh position={[0, -0.06, 0]} castShadow><cylinderGeometry args={[0.175, 0.27, 0.38, 12]} /><meshStandardMaterial color="#18181b" /></mesh>
        <mesh position={[0, -0.22, 0]}><cylinderGeometry args={[0.25, 0.3, 0.1, 12]} /><meshStandardMaterial color="#991b1b" /></mesh>
        <mesh position={[0, 0.13, 0.02]}><cylinderGeometry args={[0.155, 0.17, 0.075, 12]} /><meshStandardMaterial color="#dc2626" /></mesh>
        <mesh position={[0, 0.04, 0.135]}><boxGeometry args={[0.18, 0.22, 0.08]} /><meshStandardMaterial color="#b91c1c" /></mesh>
        {[0.1, 0.02, -0.06].map((by, idx) => (
          <mesh key={idx} position={[0, by, 0.18]}><boxGeometry args={[0.052, 0.018, 0.016]} /><meshStandardMaterial color="#facc15" metalness={0.7} /></mesh>
        ))}
        {/* 背後黑紅金邊燕尾長擺＋火神之眼 */}
        {[-1, 1].map((sx) => (
          <group key={sx} position={[sx * 0.1, -0.2, -0.2]} rotation={[0.2, 0, sx * -0.08]}>
            <mesh><boxGeometry args={[0.13, 0.44, 0.032]} /><meshStandardMaterial color="#18181b" /></mesh>
            <mesh position={[0, 0, 0.015]}><boxGeometry args={[0.11, 0.4, 0.012]} /><meshStandardMaterial color="#991b1b" /></mesh>
            <mesh position={[0, -0.2, -0.005]}><boxGeometry args={[0.132, 0.03, 0.036]} /><meshStandardMaterial color="#facc15" metalness={0.7} /></mesh>
          </group>
        ))}
        <group position={[0, -0.05, -0.215]}>
          <mesh><torusGeometry args={[0.055, 0.01, 6, 10]} /><meshStandardMaterial color="#facc15" metalness={0.75} /></mesh>
          <mesh><sphereGeometry args={[0.04, 8, 8]} /><meshStandardMaterial color="#ef4444" emissive="#f97316" emissiveIntensity={0.85} /></mesh>
        </group>

        {/* 頭臉＋梅花瞳＋齊瀏海與褐轉紅雙馬尾 */}
        <mesh position={[0, 0.34, 0.02]} castShadow><sphereGeometry args={[0.195, 14, 14]} /><meshStandardMaterial color="#fde8d7" /></mesh>
        <AnimeEyes3D iris="#ef4444" plum />
        <mesh position={[0, 0.38, -0.04]}><sphereGeometry args={[0.215, 14, 12]} /><meshStandardMaterial color="#3f2318" /></mesh>
        <mesh position={[0, 0.45, 0.125]} rotation={[0.35, 0, 0]}><boxGeometry args={[0.29, 0.07, 0.1]} /><meshStandardMaterial color="#3f2318" /></mesh>
        {[-1, 1].map((sx) => (
          <group key={sx} position={[sx * 0.22, 0.24, -0.04]} rotation={[0, 0, sx * -0.22]}>
            <mesh position={[0, 0.09, 0]}><torusGeometry args={[0.042, 0.012, 6, 10]} /><meshStandardMaterial color="#dc2626" /></mesh>
            <mesh position={[0, 0, 0]}><cylinderGeometry args={[0.052, 0.068, 0.24, 8]} /><meshStandardMaterial color="#3f2318" /></mesh>
            <mesh position={[0, -0.2, 0]} rotation={[Math.PI, 0, 0]}><coneGeometry args={[0.068, 0.24, 8]} /><meshStandardMaterial color="#9f1239" /></mesh>
          </group>
        ))}

        {/* 往生堂乾坤帽：寬帽簷＋紅飾帶＋五瓣梅花與雙葉＋金印符籙 */}
        <group position={[0, 0.52, 0]}>
          <mesh><cylinderGeometry args={[0.3, 0.32, 0.042, 14]} /><meshStandardMaterial color="#18181b" /></mesh>
          <mesh position={[0, 0.03, 0]}><cylinderGeometry args={[0.205, 0.21, 0.032, 14]} /><meshStandardMaterial color="#b91c1c" /></mesh>
          <mesh position={[0, 0.1, 0]}><cylinderGeometry args={[0.17, 0.2, 0.17, 14]} /><meshStandardMaterial color="#27272a" /></mesh>
          {/* 五瓣梅花＋雙片翡翠綠葉 */}
          <group position={[-0.105, 0.1, 0.18]} rotation={[0.1, -0.25, 0]}>
            {[0, 1, 2, 3, 4].map((p) => {
              const a = (p / 5) * Math.PI * 2
              return (
                <mesh key={p} position={[Math.cos(a) * 0.036, Math.sin(a) * 0.036, 0]}>
                  <sphereGeometry args={[0.024, 6, 6]} />
                  <meshStandardMaterial color="#ef4444" emissive="#dc2626" emissiveIntensity={0.45} />
                </mesh>
              )
            })}
            <mesh position={[0, 0, 0.012]}><sphereGeometry args={[0.018, 6, 6]} /><meshStandardMaterial color="#facc15" /></mesh>
            <mesh position={[0.045, -0.03, -0.01]} rotation={[0, 0, -0.6]}><coneGeometry args={[0.02, 0.065, 4]} /><meshStandardMaterial color="#15803d" /></mesh>
            <mesh position={[-0.045, -0.03, -0.01]} rotation={[0, 0, 0.6]}><coneGeometry args={[0.02, 0.065, 4]} /><meshStandardMaterial color="#15803d" /></mesh>
          </group>
          {/* 金色符籙＋硃墨紋 */}
          <group position={[0.065, 0.115, 0.185]}>
            <mesh><boxGeometry args={[0.068, 0.1, 0.026]} /><meshStandardMaterial color="#fbbf24" /></mesh>
            <mesh position={[0, 0.01, 0.014]}><boxGeometry args={[0.02, 0.068, 0.008]} /><meshBasicMaterial color="#991b1b" /></mesh>
          </group>
        </group>

        {/* 環繞的可愛白色水滴狀小幽靈 Boo Tao（圓頭漸細水滴尾，含小手臂與腮紅；大招時會被胡桃抓著尾巴甩打）＋ 赤紅火蝶 */}
        <group ref={orbitRef} position={[0, 0.24, 0]}>
          <group ref={orbitBooRef} position={[-0.48, 0.08, 0.12]}>
            <mesh position={[0, 0.04, 0]}><sphereGeometry args={[0.102, 12, 12]} /><meshStandardMaterial color="#ffffff" emissive="#e2e8f0" emissiveIntensity={0.5} /></mesh>
            <mesh position={[0, -0.03, 0]}><cylinderGeometry args={[0.092, 0.038, 0.1, 10]} /><meshStandardMaterial color="#ffffff" emissive="#e2e8f0" emissiveIntensity={0.35} /></mesh>
            <mesh position={[-0.015, -0.105, -0.01]} rotation={[Math.PI - 0.15, 0, 0.28]}><coneGeometry args={[0.04, 0.1, 8]} /><meshStandardMaterial color="#ffffff" /></mesh>
            <mesh position={[-0.095, 0.02, 0.02]} rotation={[0, 0, 0.5]}><sphereGeometry args={[0.034, 6, 6]} /><meshStandardMaterial color="#ffffff" /></mesh>
            <mesh position={[0.095, 0.02, 0.02]} rotation={[0, 0, -0.5]}><sphereGeometry args={[0.034, 6, 6]} /><meshStandardMaterial color="#ffffff" /></mesh>
            <mesh position={[-0.035, 0.06, 0.092]}><sphereGeometry args={[0.018, 6, 6]} /><meshBasicMaterial color="#111827" /></mesh>
            <mesh position={[0.035, 0.06, 0.092]}><sphereGeometry args={[0.018, 6, 6]} /><meshBasicMaterial color="#111827" /></mesh>
            <mesh position={[-0.055, 0.035, 0.084]}><sphereGeometry args={[0.014, 6, 6]} /><meshBasicMaterial color="#fca5a5" /></mesh>
            <mesh position={[0.055, 0.035, 0.084]}><sphereGeometry args={[0.014, 6, 6]} /><meshBasicMaterial color="#fca5a5" /></mesh>
          </group>
          <group position={[0.48, 0.12, 0]} rotation={[0.3, 0.5, 0]}>
            <mesh position={[-0.04, 0, 0]} rotation={[0, 0, 0.4]} scale={[1.2, 0.8, 0.3]}><octahedronGeometry args={[0.055, 0]} /><meshStandardMaterial color="#ef4444" emissive="#f97316" emissiveIntensity={1.2} /></mesh>
            <mesh position={[0.04, 0, 0]} rotation={[0, 0, -0.4]} scale={[1.2, 0.8, 0.3]}><octahedronGeometry args={[0.055, 0]} /><meshStandardMaterial color="#ef4444" emissive="#f97316" emissiveIntensity={1.2} /></mesh>
          </group>
        </group>

        <group ref={animA} position={[0.25, 0.06, 0]}>
          <mesh position={[0, -0.12, 0.06]}><boxGeometry args={[0.11, 0.26, 0.11]} /><meshStandardMaterial color="#18181b" /></mesh>
          <mesh position={[0, -0.26, 0.06]}><sphereGeometry args={[0.052, 8, 8]} /><meshStandardMaterial color="#fde8d7" /></mesh>
          {!hideProps && (
            /* 護摩之杖（Staff of Homa）：金環紋長桿＋雙翼分岔金紅護手＋烈焰槍尖 */
            <group ref={homaRef} position={[0, -0.26, 0.08]} rotation={[1.05, 0, 0]}>
              <mesh><cylinderGeometry args={[0.022, 0.022, 1.14, 8]} /><meshStandardMaterial color="#18181b" /></mesh>
              <mesh position={[0, -0.54, 0]}><octahedronGeometry args={[0.036, 0]} /><meshStandardMaterial color="#facc15" metalness={0.75} /></mesh>
              <mesh position={[0, 0.42, 0]}><torusGeometry args={[0.072, 0.014, 6, 12]} /><meshStandardMaterial color="#fbbf24" metalness={0.75} /></mesh>
              <mesh position={[-0.072, 0.5, 0]} rotation={[0, 0, 0.25]}><coneGeometry args={[0.02, 0.16, 4]} /><meshStandardMaterial color="#facc15" metalness={0.75} /></mesh>
              <mesh position={[0.072, 0.5, 0]} rotation={[0, 0, -0.25]}><coneGeometry args={[0.02, 0.16, 4]} /><meshStandardMaterial color="#facc15" metalness={0.75} /></mesh>
              <mesh position={[0, 0.48, 0]}><octahedronGeometry args={[0.052, 0]} /><meshStandardMaterial color="#f97316" emissive="#ef4444" emissiveIntensity={1.0} /></mesh>
              <mesh position={[0, 0.65, 0]}><coneGeometry args={[0.08, 0.34, 4]} /><meshStandardMaterial color="#ef4444" emissive="#f97316" emissiveIntensity={1.0} /></mesh>
            </group>
          )}
          {/* 大招被胡桃捏著比較窄的「水滴尾端」揮舞，圓滾烈焰大頭朝外重砸敵人！ */}
          <group ref={grabbedBooRef} visible={false} position={[0, -0.26, 0.08]} rotation={[1.05, 0, 0]}>
            <mesh position={[0, 0.07, 0]} rotation={[Math.PI, 0, 0]}><coneGeometry args={[0.056, 0.16, 10]} /><meshStandardMaterial color="#ffffff" emissive="#fb923c" emissiveIntensity={0.45} /></mesh>
            <mesh position={[0, 0.25, 0]}><cylinderGeometry args={[0.164, 0.052, 0.23, 12]} /><meshStandardMaterial color="#ffffff" emissive="#fb923c" emissiveIntensity={0.55} /></mesh>
            <mesh position={[0, 0.41, 0]} scale={[1.02, 0.98, 1.02]}><sphereGeometry args={[0.175, 14, 14]} /><meshStandardMaterial color="#ffffff" emissive="#f97316" emissiveIntensity={0.65} /></mesh>
            <mesh position={[-0.175, 0.36, 0.02]} rotation={[0, 0, 0.65]}><sphereGeometry args={[0.058, 8, 8]} /><meshStandardMaterial color="#ffffff" emissive="#f97316" emissiveIntensity={0.5} /></mesh>
            <mesh position={[0.175, 0.36, 0.02]} rotation={[0, 0, -0.65]}><sphereGeometry args={[0.058, 8, 8]} /><meshStandardMaterial color="#ffffff" emissive="#f97316" emissiveIntensity={0.5} /></mesh>
            <mesh position={[-0.062, 0.45, 0.155]}><sphereGeometry args={[0.032, 8, 8]} /><meshBasicMaterial color="#111827" /></mesh>
            <mesh position={[0.062, 0.45, 0.155]}><sphereGeometry args={[0.032, 8, 8]} /><meshBasicMaterial color="#111827" /></mesh>
            <mesh position={[-0.062, 0.45, 0.172]}><sphereGeometry args={[0.015, 6, 6]} /><meshBasicMaterial color="#ef4444" /></mesh>
            <mesh position={[0.062, 0.45, 0.172]}><sphereGeometry args={[0.015, 6, 6]} /><meshBasicMaterial color="#ef4444" /></mesh>
            <mesh position={[-0.095, 0.415, 0.145]}><sphereGeometry args={[0.022, 6, 6]} /><meshBasicMaterial color="#fca5a5" /></mesh>
            <mesh position={[0.095, 0.415, 0.145]}><sphereGeometry args={[0.022, 6, 6]} /><meshBasicMaterial color="#fca5a5" /></mesh>
            <mesh position={[0, 0.37, 0.16]}><sphereGeometry args={[0.034, 8, 8]} /><meshBasicMaterial color="#ef4444" /></mesh>
            <mesh ref={grabbedBooFlameRef} position={[0, 0.41, 0]}>
              <torusGeometry args={[0.24, 0.032, 6, 18]} />
              <meshBasicMaterial color="#f97316" transparent opacity={0.85} />
            </mesh>
          </group>
        </group>
        <group ref={animB} position={[-0.25, 0.06, 0]}>
          <mesh position={[0, -0.12, 0.06]}><boxGeometry args={[0.11, 0.26, 0.11]} /><meshStandardMaterial color="#18181b" /></mesh>
          <mesh position={[0, -0.26, 0.06]}><sphereGeometry args={[0.052, 8, 8]} /><meshStandardMaterial color="#fde8d7" /></mesh>
        </group>
      </group>
    )
  }

  // ruri (青木瑠璃)
  return (
    <group>
      <Legs3D legL={legL} legR={legR} thigh="#fde8d7" shoe="#451a03" sock="#1e293b" />
      <mesh position={[0, 0.02, 0]}><cylinderGeometry args={[0.16, 0.18, 0.24, 12]} /><meshStandardMaterial color="#f8fafc" /></mesh>
      <mesh position={[0, 0.1, 0.08]}><boxGeometry args={[0.22, 0.08, 0.12]} /><meshStandardMaterial color="#1e3a8a" /></mesh>
      <mesh position={[0, 0.05, 0.17]}><boxGeometry args={[0.08, 0.07, 0.04]} /><meshStandardMaterial color="#ef4444" /></mesh>
      <mesh position={[0, -0.16, 0]} castShadow><cylinderGeometry args={[0.17, 0.28, 0.2, 12]} /><meshStandardMaterial color="#111827" /></mesh>
      <mesh position={[0, -0.18, -0.28]} rotation={[-0.85, 0, 0]}><coneGeometry args={[0.06, 0.4, 6]} /><meshStandardMaterial color="#34d399" /></mesh>
      <mesh position={[0, 0.34, 0.02]} castShadow><sphereGeometry args={[0.195, 14, 14]} /><meshStandardMaterial color="#fde8d7" /></mesh>
      <AnimeEyes3D iris="#ef4444" />
      <mesh position={[0, 0.38, -0.04]}><sphereGeometry args={[0.215, 14, 12]} /><meshStandardMaterial color="#1e3a8a" /></mesh>
      <mesh position={[-0.19, 0.24, 0.03]}><boxGeometry args={[0.05, 0.22, 0.08]} /><meshStandardMaterial color="#1e3a8a" /></mesh>
      <mesh position={[0.19, 0.24, 0.03]}><boxGeometry args={[0.05, 0.22, 0.08]} /><meshStandardMaterial color="#1e3a8a" /></mesh>
      {/* 雙乳金龍角（一左一右不對稱彎曲） */}
      <mesh position={[0.12, 0.62, 0.04]} rotation={[0.1, 0, -0.28]}><coneGeometry args={[0.052, 0.26, 7]} /><meshStandardMaterial color="#fef3c7" emissive="#fbbf24" emissiveIntensity={0.25} /></mesh>
      <mesh position={[-0.12, 0.6, 0.04]} rotation={[-0.08, 0, 0.34]}><coneGeometry args={[0.046, 0.23, 7]} /><meshStandardMaterial color="#fef3c7" emissive="#fbbf24" emissiveIntensity={0.25} /></mesh>
      {/* 龍族鬼火：平常暖橘，spirit 狀態變亮青藍 */}
      <group ref={onibiGroup} position={[0, 0.2, 0]}>
        {[0, 1, 2].map((i) => {
          const a = (i / 3) * Math.PI * 2
          return (
            <mesh key={i} position={[Math.cos(a) * 0.5, (i - 1) * 0.12, Math.sin(a) * 0.5]}>
              <sphereGeometry args={[0.062, 8, 8]} />
              <meshStandardMaterial color="#fb923c" emissive="#f97316" emissiveIntensity={0.9} />
            </mesh>
          )
        })}
      </group>
      <group ref={animA} position={[0.25, 0.06, 0]}>
        <mesh position={[0, -0.12, 0.06]}><boxGeometry args={[0.1, 0.26, 0.11]} /><meshStandardMaterial color="#f8fafc" /></mesh>
        <mesh position={[0, -0.27, 0.06]}><sphereGeometry args={[0.05, 8, 8]} /><meshStandardMaterial color="#fde8d7" /></mesh>
      </group>
      <group ref={animB} position={[-0.25, 0.06, 0]}>
        <mesh position={[0, -0.12, 0.06]}><boxGeometry args={[0.1, 0.26, 0.11]} /><meshStandardMaterial color="#f8fafc" /></mesh>
        <mesh position={[0, -0.27, 0.06]}><sphereGeometry args={[0.05, 8, 8]} /><meshStandardMaterial color="#fde8d7" /></mesh>
      </group>
    </group>
  )
}
