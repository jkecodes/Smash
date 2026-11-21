import { useFrame } from '@react-three/fiber'
import { useRef } from 'react'
import * as THREE from 'three'
import type { StageDef, StageId } from '../game/stages'
import { StageBackdrop, StageBasePedestal } from './StageCanonBackdrops'

export { StageBackdrop, StageBasePedestal }

export type Biome = 'shrine' | 'forest' | 'city' | 'concert' | 'cosmos' | 'cyber' | 'castle'

const BIOME_GROUPS: Record<Biome, string> = {
  shrine: 'reimu youmu yodaka chihiro hutao rover jinhsi ryu seija',
  forest: 'marisa arisa lumine kong diddy mario red steve creeper chuck spe suzuka',
  city: 'gojo deku ruri kaoruko akira ellen chunli crossy frogger tom ben omnom rapi anis',
  concert: 'saki kotone',
  cosmos: 'stelle firefly invader vaus miyabi ichi',
  cyber: 'tetro pacman blinky pong kaiba snake bomber',
  castle: 'yugi erika luigi nona',
}

const BIOME_MAP: Partial<Record<StageId, Biome>> = {}
for (const [b, ids] of Object.entries(BIOME_GROUPS) as [Biome, string][]) {
  for (const id of ids.split(' ')) BIOME_MAP[id as StageId] = b
}

export const biomeOf = (id: StageId): Biome => BIOME_MAP[id] ?? 'city'

/** 其餘 33 座動漫／遊戲／原創場地的精緻地標造景與獨立分島舞台底座 */
export function UpgradedAnimeDecor({ stage }: { stage: StageDef }) {
  const spin = useRef<THREE.Group>(null)
  const spin2 = useRef<THREE.Mesh>(null)
  const pulse = useRef<THREE.Group>(null)
  useFrame(({ clock }, dt) => {
    const t = clock.elapsedTime
    if (spin.current) spin.current.rotation.z += dt * 0.45
    if (spin2.current) spin2.current.rotation.y += dt * 0.65
    if (pulse.current) pulse.current.position.y = Math.sin(t * 1.4) * 0.35
  })

  switch (stage.id) {
    case 'arisa':
      return (
        <>
          <StageBasePedestal stage={stage} color="#064e3b" subColor="#78350f" shape="taper" />
          <mesh position={[0, 3.6, -15]}><cylinderGeometry args={[1.3, 2.2, 11, 10]} /><meshStandardMaterial color="#451a03" /></mesh>
          {[[-3.4, 7.6, 3.2], [0, 9.2, 4.0], [3.4, 7.6, 3.2], [-6.0, 6.2, 2.4], [6.0, 6.2, 2.4]].map(([x, y, r], i) => (
            <mesh key={i} position={[x, y, -15]}><sphereGeometry args={[r, 12, 10]} /><meshStandardMaterial color="#059669" emissive="#10b981" emissiveIntensity={0.25} /></mesh>
          ))}
          {[-7.5, 7.5].map((x, i) => (
            <mesh key={i} position={[x, 3.8, -12]}><octahedronGeometry args={[0.7, 0]} /><meshStandardMaterial color="#fde047" emissive="#34d399" emissiveIntensity={0.8} /></mesh>
          ))}
          <group ref={spin} position={[0, 6.4, -14]}>
            <mesh><torusGeometry args={[5.4, 0.16, 12, 36]} /><meshBasicMaterial color="#34d399" transparent opacity={0.55} /></mesh>
            <mesh rotation={[0.4, 0.3, 0]}><torusGeometry args={[3.9, 0.1, 10, 32]} /><meshBasicMaterial color="#fde047" transparent opacity={0.5} /></mesh>
          </group>
        </>
      )
    case 'steve':
      return (
        <>
          <StageBasePedestal stage={stage} color="#78350f" subColor="#451a03" shape="rock" />
          {/* 村民小屋 */}
          <group position={[-8.5, 2.0, -12]}>
            <mesh><boxGeometry args={[4.4, 3.6, 3.4]} /><meshStandardMaterial color="#92400e" /></mesh>
            <mesh position={[0, 2.4, 0]}><boxGeometry args={[4.8, 1.2, 3.8]} /><meshStandardMaterial color="#78350f" /></mesh>
            <mesh position={[0, 0.4, 1.75]}><boxGeometry args={[1.2, 1.2, 0.12]} /><meshStandardMaterial color="#fef08a" emissive="#facc15" emissiveIntensity={0.6} /></mesh>
          </group>
          {/* 地獄傳送門 */}
          <group position={[0, 3.2, -13]}>
            <mesh position={[-2.2, 0, 0]}><boxGeometry args={[0.9, 5.8, 0.9]} /><meshStandardMaterial color="#1e1b4b" /></mesh>
            <mesh position={[2.2, 0, 0]}><boxGeometry args={[0.9, 5.8, 0.9]} /><meshStandardMaterial color="#1e1b4b" /></mesh>
            <mesh position={[0, 2.6, 0]}><boxGeometry args={[5.3, 0.9, 0.9]} /><meshStandardMaterial color="#1e1b4b" /></mesh>
            <mesh position={[0, -2.6, 0]}><boxGeometry args={[5.3, 0.9, 0.9]} /><meshStandardMaterial color="#1e1b4b" /></mesh>
            <mesh><planeGeometry args={[3.5, 4.4]} /><meshBasicMaterial color="#a855f7" transparent opacity={0.68} side={THREE.DoubleSide} /></mesh>
          </group>
          {/* 方塊橡樹＋方塊雲 */}
          {[-11.5, 9.5].map((x, i) => (
            <group key={i} position={[x, 2.0, -11 - i]}>
              <mesh><boxGeometry args={[1.2, 5.2, 1.2]} /><meshStandardMaterial color="#78350f" /></mesh>
              <mesh position={[0, 3.3, 0]}><boxGeometry args={[3.8, 3.0, 3.8]} /><meshStandardMaterial color="#16a34a" /></mesh>
            </group>
          ))}
          <mesh position={[-4, 9.4, -17]}><boxGeometry args={[6.5, 1.1, 2.4]} /><meshBasicMaterial color="#f8fafc" transparent opacity={0.7} /></mesh>
          <mesh position={[6, 10.2, -18]}><boxGeometry args={[5.2, 1.0, 2.2]} /><meshBasicMaterial color="#f8fafc" transparent opacity={0.65} /></mesh>
        </>
      )
    case 'chihiro':
      return (
        <>
          <StageBasePedestal stage={stage} color="#271216" />
          {[-8.5, 0, 8.5].map((x, i) => (
            <mesh key={i} position={[x, 3.6, -12]}><boxGeometry args={[0.9, 8.8, 0.9]} /><meshStandardMaterial color="#451a03" /></mesh>
          ))}
          <mesh position={[0, 7.8, -12]}><boxGeometry args={[20, 0.9, 1.2]} /><meshStandardMaterial color="#78350f" /></mesh>
          {/* 雙鍛造爐 */}
          {[-6.5, 6.5].map((x, i) => (
            <group key={i} position={[x, 1.8, -11]}>
              <mesh><boxGeometry args={[2.6, 5.2, 2.0]} /><meshStandardMaterial color="#18181b" /></mesh>
              <mesh position={[0, -0.8, 1.05]}><boxGeometry args={[1.5, 2.0, 0.25]} /><meshStandardMaterial color="#ef4444" emissive="#f97316" emissiveIntensity={1.1} /></mesh>
            </group>
          ))}
          {/* 刀架 */}
          {[-3.2, 3.2].map((x, i) => (
            <group key={i} position={[x, 1.2, -10.5]}>
              <mesh position={[0, 0.8, 0]}><boxGeometry args={[2.6, 0.14, 0.2]} /><meshStandardMaterial color="#cbd5e1" metalness={0.8} /></mesh>
              <mesh position={[0, 0.2, 0]}><boxGeometry args={[2.4, 0.12, 0.2]} /><meshStandardMaterial color="#ef4444" emissive="#dc2626" emissiveIntensity={0.4} /></mesh>
            </group>
          ))}
          <group ref={spin} position={[0, 6.2, -14]}>
            <mesh rotation={[0, 0, -0.45]}><boxGeometry args={[11, 0.45, 0.3]} /><meshStandardMaterial color="#18181b" emissive="#ef4444" emissiveIntensity={0.5} /></mesh>
            <mesh rotation={[0, 0, 0.45]}><boxGeometry args={[11, 0.45, 0.3]} /><meshStandardMaterial color="#7f1d1d" emissive="#f87171" emissiveIntensity={0.5} /></mesh>
            <mesh><torusGeometry args={[3.4, 0.12, 8, 28]} /><meshBasicMaterial color="#ef4444" transparent opacity={0.55} /></mesh>
          </group>
        </>
      )
    case 'ichi':
      return (
        <>
          <StageBasePedestal stage={stage} color="#0f172a" shape="taper" />
          {[-9.5, -5.5, 5.5, 9.5].map((x, i) => (
            <group key={i} position={[x, 2.2 + (i % 2) * 1.4, -12]} rotation={[0.1, 0, (i - 1.5) * 0.2]}>
              <mesh><coneGeometry args={[1.5, 8.2, 5]} /><meshStandardMaterial color="#0c4a6e" emissive="#38bdf8" emissiveIntensity={0.45} transparent opacity={0.85} /></mesh>
              <mesh position={[0.7, -1.5, 0.4]} rotation={[0, 0, -0.25]}><coneGeometry args={[0.8, 4.4, 5]} /><meshStandardMaterial color="#1e3a8a" emissive="#7dd3fc" emissiveIntensity={0.35} /></mesh>
            </group>
          ))}
          <group ref={spin} position={[0, 6.8, -14]}>
            <mesh ref={spin2}><octahedronGeometry args={[2.8, 0]} /><meshStandardMaterial color="#38bdf8" emissive="#818cf8" emissiveIntensity={0.75} wireframe /></mesh>
            <mesh rotation={[0.5, 0, 0]}><torusGeometry args={[4.4, 0.12, 8, 32]} /><meshBasicMaterial color="#7dd3fc" transparent opacity={0.6} /></mesh>
          </group>
        </>
      )
    case 'ruri':
      return (
        <>
          <StageBasePedestal stage={stage} color="#334155" />
          {/* 天台護欄與樓梯間小屋 */}
          {Array.from({ length: 14 }, (_, i) => (
            <mesh key={i} position={[-10.4 + i * 1.6, 1.0, -8.5]}><cylinderGeometry args={[0.06, 0.06, 2.0, 6]} /><meshStandardMaterial color="#94a3b8" /></mesh>
          ))}
          <mesh position={[0, 1.9, -8.5]}><boxGeometry args={[21, 0.1, 0.1]} /><meshStandardMaterial color="#cbd5e1" /></mesh>
          <mesh position={[-7.5, 2.2, -11.5]}><boxGeometry args={[3.8, 3.6, 3.0]} /><meshStandardMaterial color="#475569" /></mesh>
          <mesh position={[-7.5, 1.8, -9.95]}><boxGeometry args={[1.1, 2.2, 0.1]} /><meshStandardMaterial color="#0f766e" /></mesh>
          {/* 水塔＋冷氣室外機 */}
          <mesh position={[7.5, 4.4, -11.5]}><cylinderGeometry args={[1.8, 1.8, 4.0, 12]} /><meshStandardMaterial color="#cbd5e1" /></mesh>
          <mesh position={[7.5, 6.8, -11.5]}><coneGeometry args={[2.0, 1.4, 12]} /><meshStandardMaterial color="#0f766e" /></mesh>
          <mesh position={[3.2, 1.1, -10]}><boxGeometry args={[1.6, 1.2, 0.9]} /><meshStandardMaterial color="#e2e8f0" /></mesh>
          <group ref={pulse} position={[0, 0, -15]}>
            {[-5.5, -1.5, 3.5].map((x, i) => (
              <mesh key={i} position={[x, 7.4 + (i % 2) * 0.9, 0]}><sphereGeometry args={[2.1, 12, 10]} /><meshStandardMaterial color="#e2e8f0" emissive="#34d399" emissiveIntensity={0.2} /></mesh>
            ))}
          </group>
        </>
      )
    case 'nona':
      return (
        <>
          <StageBasePedestal stage={stage} color="#2e1065" />
          <mesh position={[-7.5, 4.4, -12]} rotation={[0, 0, -0.32]}><cylinderGeometry args={[0.25, 0.08, 12.5, 8]} /><meshStandardMaterial color="#e2e8f0" emissive="#e879f9" emissiveIntensity={0.45} /></mesh>
          <mesh position={[7.5, 4.4, -12]} rotation={[0, 0, 0.32]}><cylinderGeometry args={[0.25, 0.08, 12.5, 8]} /><meshStandardMaterial color="#e2e8f0" emissive="#e879f9" emissiveIntensity={0.45} /></mesh>
          {[-2.2, 2.2].map((dy, i) => (
            <mesh key={i} position={[0, 4.2 + dy, -12]} rotation={[0, 0, (i === 0 ? 1 : -1) * 0.14]}><boxGeometry args={[15, 0.08, 0.08]} /><meshBasicMaterial color="#f0abfc" transparent opacity={0.75} /></mesh>
          ))}
          <group ref={spin} position={[0, 6.2, -15]}>
            <mesh><torusGeometry args={[4.4, 0.16, 10, 24]} /><meshBasicMaterial color="#f0abfc" transparent opacity={0.65} /></mesh>
            <mesh><torusGeometry args={[2.8, 0.12, 8, 16]} /><meshBasicMaterial color="#e879f9" transparent opacity={0.55} /></mesh>
            <mesh rotation={[0, 0, 0.78]}><boxGeometry args={[8.4, 0.12, 0.12]} /><meshBasicMaterial color="#e879f9" /></mesh>
          </group>
        </>
      )
    case 'gojo':
      return (
        <>
          <StageBasePedestal stage={stage} color="#1e1b4b" trimColor="#818cf8" />
          {[-9, -3, 3, 9].map((x, i) => (
            <group key={i} position={[x, 3.0, -11]}>
              <mesh><cylinderGeometry args={[0.55, 0.55, 10, 10]} /><meshStandardMaterial color="#312e81" emissive="#818cf8" emissiveIntensity={0.28} /></mesh>
              <mesh position={[0, 3.6, 0]}><boxGeometry args={[1.6, 0.55, 1.4]} /><meshStandardMaterial color="#1e1b4b" /></mesh>
            </group>
          ))}
          <mesh position={[0, 8.2, -11]}><boxGeometry args={[22, 0.65, 1.4]} /><meshStandardMaterial color="#1e1b4b" /></mesh>
          <mesh position={[-6, 6.2, -10.5]}><boxGeometry args={[4.2, 1.0, 0.3]} /><meshStandardMaterial color="#0f172a" emissive="#38bdf8" emissiveIntensity={0.55} /></mesh>
          <mesh position={[6, 6.2, -10.5]}><boxGeometry args={[4.2, 1.0, 0.3]} /><meshStandardMaterial color="#0f172a" emissive="#a855f7" emissiveIntensity={0.55} /></mesh>
          <group ref={spin} position={[0, 6.4, -14]}>
            <mesh><sphereGeometry args={[2.3, 20, 20]} /><meshBasicMaterial color="#a855f7" transparent opacity={0.72} /></mesh>
            <mesh><torusGeometry args={[3.5, 0.14, 12, 32]} /><meshBasicMaterial color="#38bdf8" /></mesh>
            <mesh rotation={[0.5, 0.4, 0]}><torusGeometry args={[4.3, 0.11, 12, 32]} /><meshBasicMaterial color="#f43f5e" /></mesh>
          </group>
        </>
      )
    case 'deku':
      return (
        <>
          <StageBasePedestal stage={stage} color="#1e293b" />
          {[-9, -3, 4, 9.5].map((x, i) => (
            <group key={i} position={[x, 1.5 + i * 0.85, -12 - (i % 2) * 2]}>
              <mesh><boxGeometry args={[2.8, 7.2 + i * 1.8, 2.4]} /><meshStandardMaterial color="#334155" /></mesh>
              <mesh position={[0, 2.5, 1.25]}><boxGeometry args={[1.8, 0.35, 0.2]} /><meshBasicMaterial color="#22c55e" /></mesh>
            </group>
          ))}
          <mesh position={[-6, 4.6, -12.5]}><cylinderGeometry args={[0.9, 0.9, 9, 12]} /><meshStandardMaterial color="#475569" /></mesh>
          <mesh position={[0, 5.2, -12]}><boxGeometry args={[14, 0.65, 1.2]} /><meshStandardMaterial color="#14532d" emissive="#22c55e" emissiveIntensity={0.25} /></mesh>
        </>
      )
    case 'yodaka':
      return (
        <>
          <StageBasePedestal stage={stage} color="#0f172a" />
          <mesh position={[0, 7.5, -18]}><circleGeometry args={[4.8, 32]} /><meshBasicMaterial color="#e2e8f0" /></mesh>
          {[-7.5, 7.5].map((x, i) => (
            <group key={i} position={[x, 2.2, -11]}>
              <mesh><boxGeometry args={[3.8, 5.2, 2.2]} /><meshStandardMaterial color="#1e293b" /></mesh>
              <mesh position={[0, 1.2, 1.15]}><boxGeometry args={[1.6, 1.2, 0.1]} /><meshStandardMaterial color="#fde68a" emissive="#fbbf24" emissiveIntensity={0.4} /></mesh>
              <mesh position={[0, 3.2, 0]} rotation={[0, Math.PI / 4, 0]}><coneGeometry args={[3.5, 1.8, 4]} /><meshStandardMaterial color="#020617" /></mesh>
              <mesh position={[0, 4.6, 0]} rotation={[0, Math.PI / 4, 0]}><coneGeometry args={[2.3, 1.4, 4]} /><meshStandardMaterial color="#0f172a" /></mesh>
            </group>
          ))}
        </>
      )
    case 'saki':
      return (
        <>
          <StageBasePedestal stage={stage} color="#4c0519" />
          <mesh position={[0, 8.6, -12]}><boxGeometry args={[21, 0.55, 0.8]} /><meshStandardMaterial color="#334155" /></mesh>
          <mesh position={[0, 5.4, -14]}><boxGeometry args={[7.4, 4.0, 0.4]} /><meshStandardMaterial color="#1e1b4b" emissive="#f43f5e" emissiveIntensity={0.45} /></mesh>
          {[-9, 9].map((x, i) => (
            <group key={i} position={[x, 3.2, -11]}>
              <mesh><boxGeometry args={[3.2, 7.2, 2.0]} /><meshStandardMaterial color="#1e1b4b" /></mesh>
              <mesh position={[0, 1.4, 1.05]}><torusGeometry args={[0.9, 0.18, 10, 24]} /><meshBasicMaterial color="#f43f5e" /></mesh>
              <mesh position={[0, -1.4, 1.05]}><torusGeometry args={[1.1, 0.18, 10, 24]} /><meshBasicMaterial color="#fde047" /></mesh>
            </group>
          ))}
          {[-4, 0, 4].map((x, i) => (
            <mesh key={i} position={[x, 6.5, -13.5]} rotation={[0, 0, (i - 1) * 0.25]}>
              <coneGeometry args={[2.2, 11, 12, 1, true]} />
              <meshBasicMaterial color={i === 1 ? '#fde047' : '#fb7185'} transparent opacity={0.18} side={THREE.DoubleSide} />
            </mesh>
          ))}
        </>
      )
    case 'kotone':
      return (
        <>
          <StageBasePedestal stage={stage} color="#422006" />
          <mesh position={[0, 8.4, -12]}><boxGeometry args={[19, 0.55, 0.7]} /><meshStandardMaterial color="#713f12" /></mesh>
          <group ref={spin} position={[0, 6.2, -14]}>
            <mesh><torusGeometry args={[3.8, 0.2, 10, 5]} /><meshBasicMaterial color="#facc15" /></mesh>
            <mesh><octahedronGeometry args={[1.5, 0]} /><meshStandardMaterial color="#fde047" emissive="#facc15" emissiveIntensity={0.8} /></mesh>
          </group>
          {[-8.5, 8.5].map((x, i) => (
            <group key={i} position={[x, 3.5, -12]}>
              <mesh><boxGeometry args={[2.0, 7.6, 1.8]} /><meshStandardMaterial color="#713f12" emissive="#facc15" emissiveIntensity={0.25} /></mesh>
              <mesh position={[0, 0, 0.95]}><torusGeometry args={[0.65, 0.12, 8, 18]} /><meshBasicMaterial color="#fde047" /></mesh>
            </group>
          ))}
          <mesh position={[0, 0.6, -9.5]}><boxGeometry args={[18, 0.28, 0.2]} /><meshBasicMaterial color="#facc15" /></mesh>
        </>
      )
    case 'spe':
      return (
        <>
          <StageBasePedestal stage={stage} color="#14532d" />
          {[-9, -4.5, 0, 4.5, 9].map((x, i) => (
            <mesh key={i} position={[x, 0.4, -7.5]}><boxGeometry args={[0.3, 1.8, 0.3]} /><meshStandardMaterial color="#ffffff" /></mesh>
          ))}
          <mesh position={[0, 0.9, -7.5]}><boxGeometry args={[22, 0.25, 0.25]} /><meshStandardMaterial color="#ffffff" /></mesh>
          {/* 看台雨棚 */}
          <mesh position={[-9.5, 4.5, -14]}><boxGeometry args={[8.5, 5.2, 3.0]} /><meshStandardMaterial color="#1e293b" /></mesh>
          <mesh position={[9.5, 4.5, -14]}><boxGeometry args={[8.5, 5.2, 3.0]} /><meshStandardMaterial color="#1e293b" /></mesh>
          <mesh position={[0, 6.4, -13]}><torusGeometry args={[6.2, 0.38, 10, 32, Math.PI]} /><meshStandardMaterial color="#c084fc" emissive="#c084fc" emissiveIntensity={0.45} /></mesh>
          <mesh position={[0, 6.4, -12.8]}><boxGeometry args={[3.6, 0.9, 0.3]} /><meshStandardMaterial color="#f8fafc" emissive="#c084fc" emissiveIntensity={0.4} /></mesh>
        </>
      )
    case 'suzuka':
      return (
        <>
          <StageBasePedestal stage={stage} color="#14532d" />
          <mesh position={[0, 0.85, -7.8]}><boxGeometry args={[22, 0.24, 0.2]} /><meshStandardMaterial color="#ffffff" /></mesh>
          {[-8.5, 8.5].map((x, i) => (
            <group key={i} position={[x, 4.2, -13]}>
              <mesh><cylinderGeometry args={[0.25, 0.35, 9.0, 8]} /><meshStandardMaterial color="#334155" /></mesh>
              <mesh position={[0, 4.5, 0.4]}><boxGeometry args={[2.0, 1.0, 0.6]} /><meshStandardMaterial color="#fef08a" emissive="#fde047" emissiveIntensity={0.9} /></mesh>
              <mesh position={[0, 0.8, 1.2]} rotation={[0.45, 0, 0]}><coneGeometry args={[2.4, 8, 10, 1, true]} /><meshBasicMaterial color="#fef08a" transparent opacity={0.1} side={THREE.DoubleSide} /></mesh>
            </group>
          ))}
        </>
      )
    case 'stelle':
      return (
        <>
          <StageBasePedestal stage={stage} color="#1e293b" trimColor="#facc15" />
          <mesh position={[0, -0.5, -10.5]}><boxGeometry args={[24, 0.2, 0.4]} /><meshBasicMaterial color="#facc15" /></mesh>
          <group position={[-3, 3.2, -13]}>
            <mesh rotation={[0, 0, Math.PI / 2]}><capsuleGeometry args={[1.7, 10.5, 8, 16]} /><meshStandardMaterial color="#334155" emissive="#38bdf8" emissiveIntensity={0.28} /></mesh>
            {[-3.2, -0.8, 1.6, 4.0].map((wx, i) => (
              <mesh key={i} position={[wx, 0.2, 1.72]}><boxGeometry args={[1.4, 0.9, 0.1]} /><meshStandardMaterial color="#fef08a" emissive="#facc15" emissiveIntensity={0.65} /></mesh>
            ))}
          </group>
          <mesh position={[7, 7.2, -17]}><sphereGeometry args={[2.6, 20, 20]} /><meshStandardMaterial color="#facc15" emissive="#ca8a04" emissiveIntensity={0.35} /></mesh>
          <mesh position={[7, 7.2, -17]} rotation={[1.1, 0.3, 0]}><torusGeometry args={[4.4, 0.16, 10, 32]} /><meshBasicMaterial color="#fde68a" /></mesh>
        </>
      )
    case 'lumine':
      return (
        <>
          <StageBasePedestal stage={stage} color="#134e4a" subColor="#78350f" shape="taper" />
          <mesh position={[0, 3.2, -14]}><cylinderGeometry args={[1.3, 2.1, 9.0, 10]} /><meshStandardMaterial color="#78350f" /></mesh>
          {[-3.4, 0, 3.4, -5.2, 5.2].map((x, i) => (
            <mesh key={i} position={[x, 8.0 + (i === 1 ? 1.2 : i > 2 ? -1.0 : 0), -14]}>
              <sphereGeometry args={[3.3, 14, 12]} />
              <meshStandardMaterial color="#16a34a" emissive="#5eead4" emissiveIntensity={0.22} />
            </mesh>
          ))}
          <mesh position={[0, 1.2, -10.5]}><cylinderGeometry args={[1.2, 1.7, 2.2, 8]} /><meshStandardMaterial color="#94a3b8" /></mesh>
          <mesh ref={spin2} position={[0, 4.5, -11]}><torusGeometry args={[2.8, 0.12, 10, 32]} /><meshBasicMaterial color="#fde047" transparent opacity={0.75} /></mesh>
        </>
      )
    case 'miyabi':
      return (
        <>
          <StageBasePedestal stage={stage} color="#0f172a" trimColor="#22d3ee" shape="taper" />
          {[-8.5, -3.5, 3.5, 8.5].map((x, i) => (
            <mesh key={i} position={[x, 2.5 + i * 0.8, -11]} rotation={[0.2, 0.4, 0.2]}>
              <boxGeometry args={[1.8, 5.5, 1.8]} />
              <meshStandardMaterial color="#164e63" emissive="#22d3ee" emissiveIntensity={0.5} />
            </mesh>
          ))}
          <group ref={spin} position={[0, 6.2, -14]}>
            <mesh ref={spin2}><icosahedronGeometry args={[3.0, 0]} /><meshBasicMaterial color="#22d3ee" wireframe /></mesh>
            <mesh><torusGeometry args={[4.8, 0.1, 8, 32]} /><meshBasicMaterial color="#f43f5e" transparent opacity={0.55} /></mesh>
          </group>
        </>
      )
    case 'rover':
      return (
        <>
          <StageBasePedestal stage={stage} color="#1e293b" trimColor="#facc15" shape="rock" />
          {[-8.5, 8.5].map((x, i) => (
            <group key={i} position={[x, 3.2, -12]}>
              <mesh><cylinderGeometry args={[0.6, 0.7, 7.5, 8]} /><meshStandardMaterial color="#334155" /></mesh>
              <mesh position={[0, 3.9, 0]}><boxGeometry args={[4.4, 0.6, 1.8]} /><meshStandardMaterial color="#ca8a04" /></mesh>
              <mesh position={[0, 5.0, 0]}><coneGeometry args={[2.6, 1.5, 4]} /><meshStandardMaterial color="#1e293b" /></mesh>
            </group>
          ))}
          <group ref={spin} position={[0, 6.4, -14]}>
            <mesh><torusGeometry args={[3.8, 0.14, 10, 32]} /><meshBasicMaterial color="#facc15" /></mesh>
            <mesh rotation={[0, 0, Math.PI / 4]}><boxGeometry args={[5.4, 0.14, 0.14]} /><meshBasicMaterial color="#fde047" /></mesh>
          </group>
        </>
      )
    case 'rapi':
      return (
        <>
          <StageBasePedestal stage={stage} color="#27272a" />
          {[-8, 8].map((x, i) => (
            <group key={i} position={[x, 2.4, -11]}>
              <mesh><boxGeometry args={[4.2, 5.2, 2.8]} /><meshStandardMaterial color="#3f3f46" /></mesh>
              <mesh position={[x > 0 ? -1.8 : 1.8, 1.4, 0]} rotation={[0, 0, x > 0 ? 0.35 : -0.35]}>
                <cylinderGeometry args={[0.28, 0.35, 3.8, 8]} />
                <meshStandardMaterial color="#18181b" emissive="#ef4444" emissiveIntensity={0.45} />
              </mesh>
            </group>
          ))}
          <mesh ref={spin2} position={[0, 6.0, -13]}><torusGeometry args={[2.2, 0.12, 8, 20]} /><meshBasicMaterial color="#ef4444" transparent opacity={0.55} /></mesh>
        </>
      )
    case 'hutao':
      return (
        <>
          <StageBasePedestal stage={stage} color="#271216" />
          <mesh position={[0, 7.0, -12]}><boxGeometry args={[15.5, 0.8, 1.4]} /><meshStandardMaterial color="#991b1b" /></mesh>
          {[-7.5, 7.5].map((x, i) => (
            <group key={i} position={[x, 3.2, -11]}>
              <mesh><cylinderGeometry args={[0.35, 0.45, 7.5, 8]} /><meshStandardMaterial color="#18181b" /></mesh>
              <mesh position={[0, 2.6, 0.8]}><sphereGeometry args={[0.9, 12, 12]} /><meshStandardMaterial color="#ef4444" emissive="#f97316" emissiveIntensity={0.85} /></mesh>
            </group>
          ))}
          <mesh ref={spin2} position={[0, 6.5, -14]}><torusGeometry args={[3.2, 0.14, 10, 24]} /><meshBasicMaterial color="#ef4444" transparent opacity={0.75} /></mesh>
        </>
      )
    case 'seija':
      return (
        <>
          <StageBasePedestal stage={stage} color="#4c0519" subColor="#1e1b4b" trimColor="#e11d48" shape="rock" />
          <mesh position={[0, 7.5, -18]}><circleGeometry args={[4.5, 24]} /><meshBasicMaterial color="#e11d48" transparent opacity={0.48} /></mesh>
          <group position={[0, 8.6, -13]} rotation={[Math.PI, 0, 0]}>
            <mesh><coneGeometry args={[7.5, 3.6, 4]} /><meshStandardMaterial color="#881337" emissive="#f43f5e" emissiveIntensity={0.25} /></mesh>
            <mesh position={[0, 2.4, 0]}><coneGeometry args={[4.8, 2.4, 4]} /><meshStandardMaterial color="#4c0519" /></mesh>
          </group>
        </>
      )
    case 'youmu':
      return (
        <>
          <StageBasePedestal stage={stage} color="#064e3b" />
          <mesh position={[0, 6.5, -18]}><circleGeometry args={[3.8, 24]} /><meshBasicMaterial color="#d1fae5" transparent opacity={0.48} /></mesh>
          <mesh position={[0, 2.2, -13]}><cylinderGeometry args={[1.4, 2.2, 7.5, 10]} /><meshStandardMaterial color="#451a03" /></mesh>
          {[[-5.5, 5.2], [0, 6.6], [5.5, 5.2], [-8.5, 3.8], [8.5, 3.8]].map(([x, y], i) => (
            <mesh key={i} position={[x, y, -12.5]}><sphereGeometry args={[3.1, 12, 10]} /><meshStandardMaterial color="#f9a8d4" emissive="#fbcfe8" emissiveIntensity={0.28} /></mesh>
          ))}
        </>
      )
    case 'luigi':
      return (
        <>
          <StageBasePedestal stage={stage} color="#2e1065" />
          {[-8, 8].map((x, i) => (
            <mesh key={i} position={[x, 3.5, -12]}><boxGeometry args={[1.8, 8.5, 1.8]} /><meshStandardMaterial color="#3b0764" emissive="#a855f7" emissiveIntensity={0.22} /></mesh>
          ))}
          <group ref={pulse} position={[0, 7.6, -12]}>
            <mesh><torusGeometry args={[2.0, 0.14, 8, 20]} /><meshStandardMaterial color="#18181b" /></mesh>
            {[-1.8, 0, 1.8].map((cx, i) => (
              <mesh key={i} position={[cx, 0.4, 0.2]}><sphereGeometry args={[0.35, 8, 8]} /><meshBasicMaterial color="#4ade80" /></mesh>
            ))}
          </group>
          <mesh position={[6, 8, -18]}><circleGeometry args={[3.2, 24]} /><meshBasicMaterial color="#fef08a" transparent opacity={0.5} /></mesh>
        </>
      )
    case 'blinky':
      return (
        <>
          <StageBasePedestal stage={stage} color="#0f172a" />
          {[-7, 0, 7].map((x, i) => (
            <mesh key={i} position={[x, 3.5, -13]}><boxGeometry args={[4.4, 0.65, 0.65]} /><meshStandardMaterial color="#2563eb" emissive="#3b82f6" emissiveIntensity={0.8} /></mesh>
          ))}
          <mesh position={[0, 5.2, -13]}><boxGeometry args={[6.2, 0.4, 0.4]} /><meshStandardMaterial color="#f472b6" emissive="#f472b6" emissiveIntensity={0.85} /></mesh>
          {[-6, -3, 3, 6].map((x, i) => (
            <mesh key={i} position={[x, 2.1, -12]}><sphereGeometry args={[0.32, 8, 8]} /><meshBasicMaterial color="#fde047" /></mesh>
          ))}
        </>
      )
    case 'diddy':
      return (
        <>
          <StageBasePedestal stage={stage} color="#451a03" subColor="#271002" shape="rock" />
          <mesh position={[0, 1.5, -12]}><boxGeometry args={[20, 0.4, 1.2]} /><meshStandardMaterial color="#92400e" /></mesh>
          {[-7, 7].map((x, i) => (
            <group key={i} position={[x, 2.5, -12]}>
              <mesh><cylinderGeometry args={[0.45, 0.6, 6.5, 8]} /><meshStandardMaterial color="#78350f" /></mesh>
              <mesh position={[0, 3.2, 0]}><sphereGeometry args={[2.6, 10, 8]} /><meshStandardMaterial color="#15803d" /></mesh>
              <mesh position={[x > 0 ? -1.4 : 1.4, -1.6, 0.5]}><cylinderGeometry args={[0.65, 0.65, 1.4, 10]} /><meshStandardMaterial color="#b45309" /></mesh>
            </group>
          ))}
        </>
      )
    case 'creeper':
      return (
        <>
          <StageBasePedestal stage={stage} color="#14532d" />
          {[-8, 8].map((x, i) => (
            <group key={i} position={[x, 3.5, -12]}>
              <mesh><boxGeometry args={[1.4, 8, 1.4]} /><meshStandardMaterial color="#78350f" /></mesh>
              <mesh position={[x > 0 ? -0.9 : 0.9, 1.2, 0.6]}><boxGeometry args={[0.25, 0.9, 0.25]} /><meshStandardMaterial color="#facc15" emissive="#f97316" emissiveIntensity={1} /></mesh>
            </group>
          ))}
          <mesh position={[0, 7.2, -12]}><boxGeometry args={[17.5, 1.2, 1.2]} /><meshStandardMaterial color="#92400e" /></mesh>
          {[-4, 4].map((x, i) => (
            <mesh key={i} position={[x, 2.4, -12]}><boxGeometry args={[1.6, 1.6, 1.2]} /><meshStandardMaterial color={i === 0 ? '#22c55e' : '#38bdf8'} emissive={i === 0 ? '#22c55e' : '#38bdf8'} emissiveIntensity={0.45} /></mesh>
          ))}
        </>
      )
    case 'chuck':
      return (
        <>
          <StageBasePedestal stage={stage} color="#713f12" />
          {[-7.5, 7.5].map((x, i) => (
            <group key={i} position={[x, 3.2, -12]}>
              <mesh><boxGeometry args={[2.2, 6.5, 2.2]} /><meshStandardMaterial color="#92400e" /></mesh>
              <mesh position={[0, 4.2, 0]}><coneGeometry args={[1.8, 2.0, 4]} /><meshStandardMaterial color="#b45309" /></mesh>
            </group>
          ))}
        </>
      )
    case 'firefly':
      return (
        <>
          <StageBasePedestal stage={stage} color="#0f172a" trimColor="#f97316" shape="taper" />
          {[-8, 8].map((x, i) => (
            <mesh key={i} position={[x, 3.8, -12]}><boxGeometry args={[2.4, 7.6, 2.0]} /><meshStandardMaterial color="#1e293b" emissive="#f59e0b" emissiveIntensity={0.25} /></mesh>
          ))}
          <group ref={spin} position={[0, 6.2, -15]}>
            <mesh><torusGeometry args={[3.9, 0.28, 8, 16]} /><meshStandardMaterial color="#f59e0b" emissive="#fb923c" emissiveIntensity={0.55} /></mesh>
            <mesh><torusGeometry args={[2.4, 0.16, 8, 14]} /><meshStandardMaterial color="#5eead4" emissive="#14b8a6" emissiveIntensity={0.65} /></mesh>
          </group>
        </>
      )
    case 'ellen':
      return (
        <>
          <StageBasePedestal stage={stage} color="#1e293b" trimColor="#38bdf8" />
          {[-8, 8].map((x, i) => (
            <group key={i} position={[x, 4, -12]}>
              <mesh><boxGeometry args={[2.4, 8.2, 2.0]} /><meshStandardMaterial color="#0f172a" emissive={i === 0 ? '#ef4444' : '#38bdf8'} emissiveIntensity={0.38} /></mesh>
              <mesh position={[0, 1.5, 1.1]}><boxGeometry args={[1.4, 3.2, 0.15]} /><meshBasicMaterial color={i === 0 ? '#ef4444' : '#38bdf8'} /></mesh>
            </group>
          ))}
          <mesh position={[0, 6.2, -13]}><boxGeometry args={[9, 0.6, 0.5]} /><meshStandardMaterial color="#e2e8f0" /></mesh>
        </>
      )
    case 'jinhsi':
      return (
        <>
          <StageBasePedestal stage={stage} color="#1e293b" trimColor="#fde047" shape="rock" />
          {[-8.5, 8.5].map((x, i) => (
            <mesh key={i} position={[x, 2.8, -14]}><coneGeometry args={[4.4, 9.0, 5]} /><meshStandardMaterial color="#334155" /></mesh>
          ))}
          <group ref={spin} position={[0, 6.6, -15]}>
            <mesh><torusGeometry args={[3.6, 0.18, 10, 28]} /><meshBasicMaterial color="#fde047" transparent opacity={0.78} /></mesh>
            <mesh><torusGeometry args={[2.2, 0.1, 8, 24]} /><meshBasicMaterial color="#fef08a" transparent opacity={0.65} /></mesh>
          </group>
        </>
      )
    case 'anis':
      return (
        <>
          <StageBasePedestal stage={stage} color="#27272a" />
          {[-8, 8].map((x, i) => (
            <group key={i} position={[x, 3.6, -12]}>
              <mesh><boxGeometry args={[2.8, 7.6, 2.4]} /><meshStandardMaterial color="#3f3f46" emissive="#f59e0b" emissiveIntensity={0.25} /></mesh>
              <mesh position={[0, 4.2, 0]}><cylinderGeometry args={[0.5, 0.5, 1.2, 10]} /><meshStandardMaterial color="#fb923c" emissive="#f97316" emissiveIntensity={0.6} /></mesh>
            </group>
          ))}
        </>
      )
    case 'erika':
      return (
        <>
          <StageBasePedestal stage={stage} color="#1e1b4b" />
          <mesh position={[0, 6.2, -15]}><torusGeometry args={[3.2, 0.22, 10, 28]} /><meshStandardMaterial color="#facc15" emissive="#818cf8" emissiveIntensity={0.45} /></mesh>
          {[-7.5, 7.5].map((x, i) => (
            <group key={i} position={[x, 3.8, -12]}>
              <mesh><boxGeometry args={[1.6, 8, 1.6]} /><meshStandardMaterial color="#312e81" emissive="#818cf8" emissiveIntensity={0.28} /></mesh>
              <mesh position={[0, 0.8, 0.9]}><boxGeometry args={[1.1, 4.2, 0.12]} /><meshStandardMaterial color="#1e40af" /></mesh>
            </group>
          ))}
        </>
      )
    case 'vaus':
      return (
        <>
          <StageBasePedestal stage={stage} color="#020617" />
          {[-6, -3, 0, 3, 6].map((x, i) => (
            <group key={i}>
              <mesh position={[x, 6.8, -12]}><boxGeometry args={[2.3, 0.9, 0.9]} /><meshStandardMaterial color={['#ef4444', '#facc15', '#22c55e', '#38bdf8', '#a855f7'][i]} emissive={['#ef4444', '#facc15', '#22c55e', '#38bdf8', '#a855f7'][i]} emissiveIntensity={0.55} /></mesh>
              <mesh position={[x, 5.4, -12]}><boxGeometry args={[2.3, 0.9, 0.9]} /><meshStandardMaterial color={['#38bdf8', '#a855f7', '#ef4444', '#facc15', '#22c55e'][i]} emissive={['#38bdf8', '#a855f7', '#ef4444', '#facc15', '#22c55e'][i]} emissiveIntensity={0.45} /></mesh>
            </group>
          ))}
        </>
      )
    case 'akira':
    default:
      return (
        <>
          <StageBasePedestal stage={stage} color="#334155" />
          {[-5.5, 5.5].map((x, i) => (
            <mesh key={i} position={[x, 2.4, -11]}><boxGeometry args={[1.6, 5.6, 1.6]} /><meshStandardMaterial color="#9f1239" /></mesh>
          ))}
          <mesh position={[0, 5.4, -11]}><torusGeometry args={[5.5, 0.16, 8, 24, Math.PI]} /><meshStandardMaterial color="#1e293b" /></mesh>
          {[-9.5, 9.5].map((x, i) => (
            <group key={i} position={[x, 3.0, -13]}>
              <mesh position={[0, -1.2, 0]}><cylinderGeometry args={[0.5, 0.7, 4.5, 8]} /><meshStandardMaterial color="#78350f" /></mesh>
              <mesh position={[0, 2.2, 0]}><sphereGeometry args={[3.0, 12, 10]} /><meshStandardMaterial color="#f472b6" emissive="#fbcfe8" emissiveIntensity={0.28} /></mesh>
            </group>
          ))}
        </>
      )
  }
}
