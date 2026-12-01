import { useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { themeKeyFor } from '../game/ultScene'
import type { CharacterId } from '../game/types'
import { MalevolentShrine3D } from './MalevolentShrine3D'

const SPECIAL_IDS = new Set<CharacterId>([
  'chihiro', 'samura', 'sojo', 'hakuri',
  'yugi', 'kaiba', 'gojo', 'sukuna',
  'kotone', 'steve', 'creeper',
  'chatgpt', 'claude', 'gemini', 'grok',
  'reimu', 'marisa', 'youmu',
])

const DUEL_CARDS = [0, 1, 2] as const
const ORB_FIVE = [0, 1, 2, 3, 4] as const
const ORB_SIX = [0, 1, 2, 3, 4, 5] as const
const COINS_EIGHT = [0, 1, 2, 3, 4, 5, 6, 7] as const

/**
 * 勝利過場專屬 3D 招式演出：依角色與所屬世界主題產生對應的特徵招式動畫，
 * 於進場階段（0～1.7 秒）劇烈展開，隨後平滑收斂為頒獎台待機場內光環。
 */
export function VictorySignature3D({ charId, color, instant }: { charId: CharacterId; color: string; instant?: boolean }) {
  const spinSlow = useRef<THREE.Group>(null)
  const spinFast = useRef<THREE.Group>(null)
  const dualA = useRef<THREE.Mesh>(null)
  const dualB = useRef<THREE.Mesh>(null)
  const coreOrb = useRef<THREE.Mesh>(null)
  const sweep = useRef<THREE.Group>(null)
  const t0 = useRef<number | null>(null)
  const theme = themeKeyFor(charId)
  const special = SPECIAL_IDS.has(charId)

  useFrame(({ clock }, dt) => {
    const now = clock.elapsedTime
    if (t0.current === null) t0.current = instant ? now - 10 : now
    const el = Math.max(0, now - t0.current)
    const u = Math.min(1, el / 1.7)
    const intro = u < 1 ? Math.sin(u * Math.PI) : 0
    const spd = 0.65 + intro * 3.4

    if (spinSlow.current) {
      spinSlow.current.rotation.y += dt * spd
      spinSlow.current.scale.setScalar(0.92 + intro * 0.28 + Math.sin(now * 2.2) * 0.04)
    }
    if (spinFast.current) {
      spinFast.current.rotation.z -= dt * spd * 1.4
      spinFast.current.rotation.x = Math.sin(now * 1.3) * 0.24
    }
    if (sweep.current) {
      sweep.current.rotation.z = Math.sin(now * 2.1) * (0.28 + intro * 0.35)
    }

    if (charId === 'gojo' && dualA.current && dualB.current && coreOrb.current) {
      // 虛式「茈」：蒼與赫由兩側繞行匯聚為中央紫球
      const merge = Math.min(1, el / 1.15)
      const r = (1 - merge) * 1.25
      const a = el * 6.5
      dualA.current.position.set(Math.cos(a) * r, 0.35 + Math.sin(a * 0.5) * 0.25, Math.sin(a) * r)
      dualB.current.position.set(-Math.cos(a) * r, 0.35 - Math.sin(a * 0.5) * 0.25, -Math.sin(a) * r)
      const sOrb = 1 - merge * 0.65
      dualA.current.scale.setScalar(sOrb)
      dualB.current.scale.setScalar(sOrb)
      const sPurp = merge < 0.3 ? 0.01 : Math.min(1, (merge - 0.3) / 0.7) * (0.48 + intro * 0.35)
      coreOrb.current.scale.setScalar(sPurp)
      coreOrb.current.position.set(0, 0.45 + Math.sin(now * 3.2) * 0.08, -0.55)
    }
  })

  return (
    <group position={[0, 0.2, 0]}>
      {/* ─── 專屬角色招牌招式 3D 演出 ─── */}
      {charId === 'chihiro' && (
        <group>
          <group ref={spinSlow}>
            {[
              { c: '#111827', e: '#ef4444', y: 0.45, a: 0 },
              { c: '#dc2626', e: '#f97316', y: 0.05, a: 2.1 },
              { c: '#fde047', e: '#facc15', y: 0.75, a: 4.2 },
            ].map((k, idx) => (
              <group key={idx} rotation={[0, k.a, 0]}>
                <group position={[1.15, k.y, 0]} rotation={[0, Math.PI / 2, 0]}>
                  <mesh scale={[1.5, 0.7, 0.65]}>
                    <sphereGeometry args={[0.14, 10, 10]} />
                    <meshStandardMaterial color={k.c} emissive={k.e} emissiveIntensity={0.7} />
                  </mesh>
                  <mesh position={[-0.22, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
                    <coneGeometry args={[0.12, 0.18, 4]} />
                    <meshBasicMaterial color={k.e} transparent opacity={0.85} />
                  </mesh>
                </group>
              </group>
            ))}
          </group>
          <group ref={spinFast} position={[0, 0.3, -0.2]}>
            <mesh rotation={[0.45, 0, 0]}>
              <torusGeometry args={[1.45, 0.055, 8, 36, Math.PI * 1.15]} />
              <meshBasicMaterial color="#dc2626" transparent opacity={0.9} />
            </mesh>
            <mesh rotation={[0.45, 0, Math.PI]}>
              <torusGeometry args={[1.55, 0.04, 8, 36, Math.PI * 0.95]} />
              <meshBasicMaterial color="#18181b" />
            </mesh>
          </group>
        </group>
      )}

      {charId === 'samura' && (
        <group>
          <group ref={sweep} position={[0, 0.45, -0.35]}>
            <mesh position={[-0.85, 0.15, 0]} rotation={[0, 0, 0.45]}>
              <boxGeometry args={[1.55, 0.14, 0.06]} />
              <meshStandardMaterial color="#fde047" emissive="#f59e0b" emissiveIntensity={0.85} />
            </mesh>
            <mesh position={[0.85, 0.15, 0]} rotation={[0, 0, -0.45]}>
              <boxGeometry args={[1.55, 0.14, 0.06]} />
              <meshStandardMaterial color="#fde047" emissive="#f59e0b" emissiveIntensity={0.85} />
            </mesh>
          </group>
          <group ref={spinFast} position={[0, 0.35, -0.3]}>
            <mesh><torusGeometry args={[1.45, 0.045, 8, 32]} /><meshBasicMaterial color="#facc15" transparent opacity={0.75} /></mesh>
            <mesh rotation={[0.6, 0.5, 0]}><torusGeometry args={[1.25, 0.035, 8, 32]} /><meshBasicMaterial color="#fb923c" transparent opacity={0.65} /></mesh>
          </group>
        </group>
      )}

      {charId === 'sojo' && (
        <group>
          <group ref={spinFast} position={[0, 0.35, -0.2]}>
            <mesh rotation={[0.6, 0.2, 0]}><torusGeometry args={[1.4, 0.045, 8, 28]} /><meshBasicMaterial color="#38bdf8" /></mesh>
            <mesh rotation={[-0.6, 0.4, 0]}><torusGeometry args={[1.5, 0.035, 8, 28]} /><meshBasicMaterial color="#fde047" /></mesh>
          </group>
          <group ref={spinSlow}>
            {ORB_FIVE.map((i) => (
              <mesh key={i} position={[Math.cos((i * Math.PI * 2) / 5) * 1.18, 0.2 + (i % 2) * 0.45, Math.sin((i * Math.PI * 2) / 5) * 1.18]}>
                <octahedronGeometry args={[0.14, 0]} />
                <meshBasicMaterial color={i % 2 ? '#fde047' : '#7dd3fc'} />
              </mesh>
            ))}
          </group>
        </group>
      )}

      {charId === 'hakuri' && (
        <group>
          <group ref={spinFast} position={[0, 0.45, -0.35]}>
            <mesh><torusGeometry args={[1.38, 0.05, 8, 32]} /><meshBasicMaterial color="#fde047" /></mesh>
            <mesh rotation={[0, 0, Math.PI / 4]}><torusGeometry args={[1.15, 0.035, 6, 4]} /><meshBasicMaterial color="#c084fc" /></mesh>
          </group>
          <group ref={spinSlow}>
            {ORB_FIVE.map((i) => (
              <mesh key={i} position={[Math.cos((i * Math.PI * 2) / 5) * 1.2, 0.35 + (i % 2) * 0.35, Math.sin((i * Math.PI * 2) / 5) * 1.2]} rotation={[i, i * 0.7, 0]}>
                <boxGeometry args={[0.18, 0.18, 0.18]} />
                <meshBasicMaterial color={i % 2 ? '#fde047' : '#a855f7'} wireframe />
              </mesh>
            ))}
          </group>
        </group>
      )}

      {(charId === 'yugi' || charId === 'kaiba') && (
        <group>
          <group ref={spinFast} position={[0, -0.48, 0]} rotation={[-Math.PI / 2, 0, 0]}>
            <mesh><torusGeometry args={[1.55, 0.045, 8, 36]} /><meshBasicMaterial color={charId === 'yugi' ? '#fde047' : '#38bdf8'} /></mesh>
            <mesh rotation={[0, 0, Math.PI / 4]}><torusGeometry args={[1.18, 0.03, 6, 4]} /><meshBasicMaterial color={charId === 'yugi' ? '#a855f7' : '#e0f2fe'} /></mesh>
          </group>
          <mesh position={[0, 0.65, -0.3]}>
            <cylinderGeometry args={[1.25, 1.45, 2.8, 24, 1, true]} />
            <meshBasicMaterial color={charId === 'yugi' ? '#fde047' : '#38bdf8'} transparent opacity={0.1} side={THREE.DoubleSide} depthWrite={false} />
          </mesh>
          <group ref={spinSlow}>
            {DUEL_CARDS.map((i) => (
              <mesh
                key={i}
                position={[Math.cos((i * Math.PI * 2) / 3) * 1.28, 0.35 + i * 0.12, Math.sin((i * Math.PI * 2) / 3) * 1.28]}
                rotation={[0.25, (i * Math.PI * 2) / 3, 0.18]}
              >
                <boxGeometry args={[0.32, 0.46, 0.03]} />
                <meshStandardMaterial color={charId === 'yugi' ? '#7c3aed' : '#0284c7'} emissive={charId === 'yugi' ? '#fde047' : '#bae6fd'} emissiveIntensity={0.45} />
              </mesh>
            ))}
          </group>
        </group>
      )}

      {charId === 'gojo' && (
        <group>
          <mesh ref={dualA} position={[1.1, 0.35, 0]}>
            <sphereGeometry args={[0.28, 16, 16]} />
            <meshBasicMaterial color="#38bdf8" />
          </mesh>
          <mesh ref={dualB} position={[-1.1, 0.35, 0]}>
            <sphereGeometry args={[0.28, 16, 16]} />
            <meshBasicMaterial color="#ef4444" />
          </mesh>
          <mesh ref={coreOrb} position={[0, 0.45, -0.55]} scale={[0.01, 0.01, 0.01]}>
            <sphereGeometry args={[1, 20, 20]} />
            <meshBasicMaterial color="#a855f7" transparent opacity={0.85} />
          </mesh>
          <group ref={spinFast} position={[0, 0.35, -0.3]}>
            <mesh rotation={[0.5, 0.2, 0]}><torusGeometry args={[1.45, 0.035, 8, 32]} /><meshBasicMaterial color="#c084fc" transparent opacity={0.75} /></mesh>
          </group>
        </group>
      )}

      {charId === 'sukuna' && (
        <group>
          <MalevolentShrine3D position={[0, -0.58, -1.65]} scale={0.27} />
          <group ref={spinFast} position={[0, 0.35, -0.25]}>
            <mesh rotation={[0.35, 0, 0]}><torusGeometry args={[1.45, 0.045, 8, 32]} /><meshBasicMaterial color="#ef4444" /></mesh>
            <mesh rotation={[0.1, 0, 0.65]}><boxGeometry args={[2.75, 0.045, 0.04]} /><meshBasicMaterial color="#ef4444" /></mesh>
            <mesh rotation={[-0.1, 0, -0.65]}><boxGeometry args={[2.75, 0.045, 0.04]} /><meshBasicMaterial color="#18181b" /></mesh>
            <mesh rotation={[0, 0, 1.25]}><boxGeometry args={[2.45, 0.035, 0.04]} /><meshBasicMaterial color="#dc2626" /></mesh>
          </group>
        </group>
      )}

      {charId === 'kotone' && (
        <group>
          <group ref={sweep} position={[0, 2.2, -0.5]}>
            <mesh position={[-0.9, -1.1, 0]} rotation={[0, 0, 0.35]}>
              <coneGeometry args={[0.95, 3.2, 16, 1, true]} />
              <meshBasicMaterial color="#fde047" transparent opacity={0.14} side={THREE.DoubleSide} depthWrite={false} />
            </mesh>
            <mesh position={[0.9, -1.1, 0]} rotation={[0, 0, -0.35]}>
              <coneGeometry args={[0.95, 3.2, 16, 1, true]} />
              <meshBasicMaterial color="#f472b6" transparent opacity={0.14} side={THREE.DoubleSide} depthWrite={false} />
            </mesh>
          </group>
          <group ref={spinSlow}>
            {COINS_EIGHT.map((i) => (
              <mesh
                key={i}
                position={[Math.cos((i * Math.PI * 2) / 8) * 1.22, (i % 3) * 0.32 - 0.1, Math.sin((i * Math.PI * 2) / 8) * 1.22]}
                rotation={[Math.PI / 2, i * 0.5, 0]}
              >
                <cylinderGeometry args={[0.14, 0.14, 0.04, 16]} />
                <meshStandardMaterial color="#fde047" emissive="#facc15" emissiveIntensity={0.7} metalness={0.75} />
              </mesh>
            ))}
          </group>
        </group>
      )}

      {(charId === 'steve' || charId === 'creeper') && (
        <group ref={spinSlow}>
          {[
            { c: charId === 'creeper' ? '#22c55e' : '#38bdf8', a: 0, y: 0.25 },
            { c: charId === 'creeper' ? '#ffffff' : '#facc15', a: 1.57, y: 0.6 },
            { c: '#84cc16', a: 3.14, y: 0.1 },
            { c: charId === 'creeper' ? '#ef4444' : '#78716c', a: 4.71, y: 0.5 },
          ].map((b, idx) => (
            <mesh key={idx} position={[Math.cos(b.a) * 1.2, b.y, Math.sin(b.a) * 1.2]} rotation={[idx * 0.5, b.a, 0]}>
              <boxGeometry args={[0.24, 0.24, 0.24]} />
              <meshStandardMaterial color={b.c} emissive={b.c} emissiveIntensity={0.45} />
            </mesh>
          ))}
        </group>
      )}

      {(charId === 'chatgpt' || charId === 'claude' || charId === 'gemini' || charId === 'grok') && (
        <group>
          <group ref={spinFast} position={[0, 0.3, -0.2]}>
            <mesh rotation={[0.5, 0.4, 0]}><torusGeometry args={[1.38, 0.03, 8, 32]} /><meshBasicMaterial color={color} transparent opacity={0.85} /></mesh>
            <mesh rotation={[-0.5, 0.4, 0]}><torusGeometry args={[1.38, 0.03, 8, 32]} /><meshBasicMaterial color="#38bdf8" transparent opacity={0.75} /></mesh>
          </group>
          <group ref={spinSlow}>
            {ORB_SIX.map((i) => (
              <mesh key={i} position={[Math.cos((i * Math.PI * 2) / 6) * 1.18, 0.1 + (i % 3) * 0.25, Math.sin((i * Math.PI * 2) / 6) * 1.18]} rotation={[i, i * 0.4, 0]}>
                <boxGeometry args={[0.14, 0.14, 0.14]} />
                <meshBasicMaterial color={i % 2 ? '#ffffff' : color} />
              </mesh>
            ))}
          </group>
        </group>
      )}

      {(charId === 'reimu' || charId === 'marisa' || charId === 'youmu') && (
        <group>
          <group ref={spinSlow}>
            {charId === 'reimu' && [0, 1, 2, 3].map((i) => (
              <mesh key={i} position={[Math.cos((i * Math.PI) / 2) * 1.15, 0.35 + (i % 2) * 0.25, Math.sin((i * Math.PI) / 2) * 1.15]}>
                <sphereGeometry args={[0.14, 12, 12]} />
                <meshBasicMaterial color={i % 2 ? '#ef4444' : '#ffffff'} />
              </mesh>
            ))}
            {charId === 'youmu' && (
              <mesh position={[1.15, 0.5, 0]}>
                <sphereGeometry args={[0.2, 12, 12]} />
                <meshBasicMaterial color="#f8fafc" transparent opacity={0.9} />
              </mesh>
            )}
          </group>
          <group ref={spinFast} position={[0, 0.35, -0.2]}>
            {charId === 'marisa' ? (
              <>
                <mesh><torusGeometry args={[1.3, 0.045, 8, 32]} /><meshBasicMaterial color="#fde047" /></mesh>
                <mesh rotation={[0.5, 0.5, 0]}><torusGeometry args={[1.45, 0.035, 8, 32]} /><meshBasicMaterial color="#ec4899" /></mesh>
                <mesh rotation={[-0.5, 0.5, 0]}><torusGeometry args={[1.45, 0.035, 8, 32]} /><meshBasicMaterial color="#38bdf8" /></mesh>
              </>
            ) : charId === 'youmu' ? (
              <>
                <mesh rotation={[0.4, 0, 0]}><torusGeometry args={[1.4, 0.05, 8, 32, Math.PI * 1.1]} /><meshBasicMaterial color="#34d399" /></mesh>
                <mesh rotation={[-0.4, 0, Math.PI]}><torusGeometry args={[1.45, 0.04, 8, 32, Math.PI * 1.1]} /><meshBasicMaterial color="#e2e8f0" /></mesh>
              </>
            ) : (
              <mesh rotation={[0.5, 0, 0]}><torusGeometry args={[1.38, 0.035, 8, 32]} /><meshBasicMaterial color="#ef4444" /></mesh>
            )}
          </group>
        </group>
      )}

      {/* ─── 其餘所有角色：依所屬世界主題呈現吻合的 3D 招式光環與飛舞粒子 ─── */}
      {!special && (
        <group>
          {theme === 'stage' && (
            <>
              <group ref={sweep} position={[0, 2.2, -0.5]}>
                <mesh position={[-0.95, -1.1, 0]} rotation={[0, 0, 0.36]}>
                  <coneGeometry args={[0.9, 3.2, 16, 1, true]} />
                  <meshBasicMaterial color={color} transparent opacity={0.14} side={THREE.DoubleSide} depthWrite={false} />
                </mesh>
                <mesh position={[0.95, -1.1, 0]} rotation={[0, 0, -0.36]}>
                  <coneGeometry args={[0.9, 3.2, 16, 1, true]} />
                  <meshBasicMaterial color="#fde047" transparent opacity={0.12} side={THREE.DoubleSide} depthWrite={false} />
                </mesh>
              </group>
              <group ref={spinSlow}>
                {ORB_FIVE.map((i) => (
                  <mesh key={i} position={[Math.cos((i * Math.PI * 2) / 5) * 1.2, 0.25 + (i % 2) * 0.4, Math.sin((i * Math.PI * 2) / 5) * 1.2]}>
                    <octahedronGeometry args={[0.13, 0]} />
                    <meshBasicMaterial color={i % 2 ? '#fde047' : color} />
                  </mesh>
                ))}
              </group>
            </>
          )}

          {theme === 'ink' && (
            <group ref={spinFast} position={[0, 0.35, -0.25]}>
              <mesh rotation={[0.5, 0, 0]}><torusGeometry args={[1.4, 0.055, 8, 32, Math.PI * 1.15]} /><meshBasicMaterial color={color} /></mesh>
              <mesh rotation={[-0.45, 0, Math.PI]}><torusGeometry args={[1.48, 0.04, 8, 32, Math.PI]} /><meshBasicMaterial color="#ffffff" /></mesh>
            </group>
          )}

          {theme === 'inferno' && (
            <>
              <mesh position={[0, 0.5, -0.35]}>
                <cylinderGeometry args={[1.15, 1.35, 2.4, 20, 1, true]} />
                <meshBasicMaterial color="#f97316" transparent opacity={0.12} side={THREE.DoubleSide} depthWrite={false} />
              </mesh>
              <group ref={spinSlow}>
                {ORB_FIVE.map((i) => (
                  <mesh key={i} position={[Math.cos((i * Math.PI * 2) / 5) * 1.2, 0.1 + (i % 2) * 0.5, Math.sin((i * Math.PI * 2) / 5) * 1.2]}>
                    <sphereGeometry args={[0.13, 10, 10]} />
                    <meshBasicMaterial color={i % 2 ? '#fde047' : '#ef4444'} />
                  </mesh>
                ))}
              </group>
            </>
          )}

          {theme === 'storm' && (
            <group ref={spinFast} position={[0, 0.35, -0.25]}>
              <mesh rotation={[0.6, 0.3, 0]}><torusGeometry args={[1.38, 0.045, 8, 28]} /><meshBasicMaterial color="#fde047" /></mesh>
              <mesh rotation={[-0.6, -0.3, 0]}><torusGeometry args={[1.45, 0.035, 8, 28]} /><meshBasicMaterial color="#38bdf8" /></mesh>
            </group>
          )}

          {theme === 'ice' && (
            <>
              <group ref={spinFast} position={[0, 0.35, -0.25]}>
                <mesh rotation={[0.45, 0, 0]}><torusGeometry args={[1.38, 0.035, 8, 32]} /><meshBasicMaterial color="#bae6fd" /></mesh>
              </group>
              <group ref={spinSlow}>
                {ORB_SIX.map((i) => (
                  <mesh key={i} position={[Math.cos((i * Math.PI * 2) / 6) * 1.18, 0.25 + (i % 2) * 0.35, Math.sin((i * Math.PI * 2) / 6) * 1.18]}>
                    <octahedronGeometry args={[0.14, 0]} />
                    <meshBasicMaterial color="#e0f2fe" />
                  </mesh>
                ))}
              </group>
            </>
          )}

          {theme === 'arcade' && (
            <>
              <group ref={spinFast} position={[0, 0.3, -0.2]}>
                <mesh><torusGeometry args={[1.38, 0.04, 4, 8]} /><meshBasicMaterial color={color} wireframe /></mesh>
              </group>
              <group ref={spinSlow}>
                {ORB_SIX.map((i) => (
                  <mesh key={i} position={[Math.cos((i * Math.PI * 2) / 6) * 1.18, 0.1 + (i % 3) * 0.3, Math.sin((i * Math.PI * 2) / 6) * 1.18]} rotation={[i, i, 0]}>
                    <boxGeometry args={[0.16, 0.16, 0.16]} />
                    <meshBasicMaterial color={i % 2 ? '#22d3ee' : '#facc15'} />
                  </mesh>
                ))}
              </group>
            </>
          )}

          {theme === 'cards' && (
            <group ref={spinSlow}>
              {DUEL_CARDS.map((i) => (
                <mesh
                  key={i}
                  position={[Math.cos((i * Math.PI * 2) / 3) * 1.24, 0.3 + i * 0.14, Math.sin((i * Math.PI * 2) / 3) * 1.24]}
                  rotation={[0.25, (i * Math.PI * 2) / 3, 0.2]}
                >
                  <boxGeometry args={[0.3, 0.44, 0.03]} />
                  <meshStandardMaterial color="#f8fafc" emissive={color} emissiveIntensity={0.4} />
                </mesh>
              ))}
            </group>
          )}

          {theme === 'forest' && (
            <group ref={spinSlow}>
              {ORB_SIX.map((i) => (
                <mesh
                  key={i}
                  position={[Math.cos((i * Math.PI * 2) / 6) * 1.2, 0.2 + (i % 3) * 0.25, Math.sin((i * Math.PI * 2) / 6) * 1.2]}
                  scale={[1.5, 0.4, 0.8]}
                >
                  <octahedronGeometry args={[0.13, 0]} />
                  <meshBasicMaterial color={i % 2 ? '#4ade80' : '#a3e635'} />
                </mesh>
              ))}
            </group>
          )}

          {theme === 'ocean' && (
            <group ref={spinFast} position={[0, 0.3, -0.25]}>
              <mesh rotation={[0.45, 0.2, 0]}><torusGeometry args={[1.38, 0.04, 8, 32]} /><meshBasicMaterial color="#38bdf8" transparent opacity={0.85} /></mesh>
              <mesh rotation={[-0.35, -0.2, 0]}><torusGeometry args={[1.18, 0.035, 8, 32]} /><meshBasicMaterial color="#bae6fd" transparent opacity={0.75} /></mesh>
            </group>
          )}

          {theme !== 'stage' && theme !== 'ink' && theme !== 'inferno' && theme !== 'storm' && theme !== 'ice' && theme !== 'arcade' && theme !== 'cards' && theme !== 'forest' && theme !== 'ocean' && (
            <>
              <group ref={spinFast} position={[0, 0.35, -0.25]}>
                <mesh rotation={[0.5, 0.3, 0]}><torusGeometry args={[1.38, 0.04, 8, 32]} /><meshBasicMaterial color={color} transparent opacity={0.85} /></mesh>
                <mesh rotation={[-0.5, -0.3, 0]}><torusGeometry args={[1.22, 0.03, 8, 32]} /><meshBasicMaterial color="#fde047" transparent opacity={0.65} /></mesh>
              </group>
              <group ref={spinSlow}>
                {ORB_FIVE.map((i) => (
                  <mesh key={i} position={[Math.cos((i * Math.PI * 2) / 5) * 1.18, 0.25 + (i % 2) * 0.32, Math.sin((i * Math.PI * 2) / 5) * 1.18]}>
                    <octahedronGeometry args={[0.12, 0]} />
                    <meshBasicMaterial color={i % 2 ? '#ffffff' : color} />
                  </mesh>
                ))}
              </group>
            </>
          )}
        </group>
      )}
    </group>
  )
}
