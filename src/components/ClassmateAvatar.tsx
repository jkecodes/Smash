import { useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import type { ClassmateUltActor } from '../game/classmateUltEffect'
import type { ClassmateStyle, Summon } from '../game/types'

interface ClassmateSpec {
  isKikyo: boolean
  hair: string
  eye: string
  body: string
  accent: string
  shoe: string
  scale: number
}

const SPECS: Record<ClassmateStyle, ClassmateSpec> = {
  saku: { isKikyo: false, hair: '#18181b', eye: '#38bdf8', body: '#18181b', accent: '#94a3b8', shoe: '#0f172a', scale: 1.05 },
  shohei: { isKikyo: false, hair: '#b91c1c', eye: '#f59e0b', body: '#18181b', accent: '#f59e0b', shoe: '#dc2626', scale: 1.01 },
  ayato: { isKikyo: false, hair: '#57534e', eye: '#4ade80', body: '#18181b', accent: '#cbd5e1', shoe: '#1e293b', scale: 0.92 },
  subaru: { isKikyo: true, hair: '#e2e8f0', eye: '#60a5fa', body: '#334155', accent: '#831843', shoe: '#451a03', scale: 1.06 },
  madoka: { isKikyo: true, hair: '#5c2d16', eye: '#f472b6', body: '#334155', accent: '#831843', shoe: '#451a03', scale: 0.96 },
  ayu: { isKikyo: true, hair: '#171717', eye: '#c084fc', body: '#334155', accent: '#831843', shoe: '#451a03', scale: 0.97 },
  chisa: { isKikyo: true, hair: '#3f2e21', eye: '#fbbf24', body: '#334155', accent: '#831843', shoe: '#451a03', scale: 0.97 },
  suzuka: { isKikyo: true, hair: '#1c1917', eye: '#34d399', body: '#334155', accent: '#831843', shoe: '#451a03', scale: 0.96 },
}

/**
 * 正式角色等級的 3D 同學模型（比照 RetroAvatar ANIME_PRESETS 骨架比例、動漫臉部眼睛、立體分層髮型、制服細節與四肢奔跑／攻擊動畫）
 */
export function ClassmateModel3D({
  style,
  dir = 1,
  running = true,
  attacking = false,
  hurt = false,
  seed = 0,
  summon,
  ultActor,
}: {
  style: ClassmateStyle
  dir?: number
  running?: boolean
  attacking?: boolean
  hurt?: boolean
  seed?: number
  summon?: Summon
  ultActor?: ClassmateUltActor
}) {
  const st: ClassmateStyle = style
  const sp = SPECS[st]
  const root = useRef<THREE.Group>(null)
  const torso = useRef<THREE.Group>(null)
  const head = useRef<THREE.Group>(null)
  const legL = useRef<THREE.Group>(null)
  const legR = useRef<THREE.Group>(null)
  const armL = useRef<THREE.Group>(null)
  const armR = useRef<THREE.Group>(null)
  const yawRef = useRef((dir >= 0 ? 1 : -1) * Math.PI / 2)

  useFrame((_, dt) => {
    const t = performance.now() * 0.001
    // 每幀從動態實體（Summon / ClassmateUltActor）讀取最新狀態，避免掛在 spawn 瞬間的靜態 props 上
    const liveDir = summon
      ? (summon.dir ?? (Math.abs(summon.vel[0]) > 0.25 ? Math.sign(summon.vel[0]) : 1))
      : ultActor
        ? ultActor.dir
        : dir
    const liveRunning = summon ? (!!summon.grounded && Math.abs(summon.vel[0]) > 0.45) : ultActor ? ultActor.running : running
    const liveAir = summon ? !summon.grounded : false
    const liveHurt = summon ? summon.hitstunMs > 0 : hurt
    const atkRatio = summon && summon.fireIntervalMs > 0 ? summon.fireCdMs / summon.fireIntervalMs : 0
    const liveAttacking = summon ? atkRatio > 0.62 : ultActor ? ultActor.attacking : attacking
    const atkPhase = summon ? Math.max(0, Math.min(1, (1 - atkRatio) / 0.38)) : (Math.sin(t * 14 + seed) * 0.5 + 0.5)

    const sw = liveRunning ? Math.sin(t * 15 + seed) * 0.92 : Math.sin(t * 3.8 + seed) * 0.16
    const targetYaw = liveDir >= 0 ? Math.PI / 2 : -Math.PI / 2
    yawRef.current = THREE.MathUtils.lerp(yawRef.current, targetYaw, Math.min(1, dt * 16))

    if (root.current) {
      root.current.rotation.y = yawRef.current
      root.current.rotation.z = liveHurt ? 0.42 : liveRunning ? Math.sin(t * 15 + seed) * 0.07 : Math.sin(t * 2.4 + seed) * 0.025
      root.current.position.y = liveRunning ? Math.abs(Math.sin(t * 15 + seed)) * 0.1 : liveAir ? 0.04 : Math.sin(t * 3.2 + seed) * 0.025
    }
    if (torso.current) {
      torso.current.rotation.x = liveHurt ? -0.25 : liveAttacking ? 0.28 : liveRunning ? 0.16 : liveAir ? Math.max(-0.2, Math.min(0.25, (summon?.vel[1] ?? 0) * -0.02)) : 0.04
      torso.current.rotation.y = liveAttacking ? Math.sin(atkPhase * Math.PI) * 0.38 : liveRunning ? Math.sin(t * 15 + seed) * 0.14 : Math.sin(t * 2.1 + seed) * 0.06
    }
    if (head.current) {
      head.current.rotation.x = liveAttacking ? -0.14 : liveRunning ? -0.08 + Math.sin(t * 30 + seed) * 0.04 : Math.sin(t * 2.6 + seed) * 0.05
      head.current.rotation.y = liveRunning ? -Math.sin(t * 15 + seed) * 0.08 : Math.sin(t * 1.9 + seed) * 0.12
    }
    if (legL.current) legL.current.rotation.x = liveHurt ? -0.45 : liveAir ? -0.58 : sw
    if (legR.current) legR.current.rotation.x = liveHurt ? 0.55 : liveAir ? 0.36 : -sw
    if (armR.current) {
      armR.current.rotation.x = liveHurt
        ? -1.4
        : liveAttacking
          ? -1.75 + Math.sin(atkPhase * Math.PI) * 1.35
          : liveAir
            ? -0.78
            : -sw * 0.95
      armR.current.rotation.z = liveAttacking ? -0.22 : liveRunning ? 0.12 : 0.08
    }
    if (armL.current) {
      armL.current.rotation.x = liveHurt ? -1.1 : liveAttacking ? 0.55 : liveAir ? -0.55 : sw * 0.95
      armL.current.rotation.z = liveAttacking ? 0.24 : liveRunning ? -0.12 : -0.08
    }
  })

  // 模型腳底在 y = -0.58，上移對齊 s.pos 中心並縮放成與正式角色同等身高
  const k = 1.52 * sp.scale
  return (
    <group ref={root} scale={k} position={[0, 0.34 * sp.scale, 0]}>
      <group ref={torso}>
      {/* 身體：制服上衣／格紋西裝外套＋白襯衫領口＋腰帶／百褶裙＋頸部 */}
      <mesh position={[0, -0.13, 0]} castShadow>
        <cylinderGeometry args={[0.175, sp.isKikyo ? 0.275 : 0.22, 0.5, 12]} />
        <meshStandardMaterial color={sp.body} roughness={0.55} />
      </mesh>
      {/* 胸前內搭（桔梗白襯衫＋酒紅領結；千鳥學蘭內搭各自毛衣／連帽衫） */}
      <mesh position={[0, 0.05, 0.115]}>
        <boxGeometry args={[0.2, 0.26, 0.09]} />
        <meshStandardMaterial color={sp.isKikyo ? '#f8fafc' : sp.accent} roughness={0.6} />
      </mesh>
      <mesh position={[0, 0.145, 0.05]}>
        <cylinderGeometry args={[0.145, 0.165, 0.06, 12]} />
        <meshStandardMaterial color={sp.isKikyo ? '#f8fafc' : sp.body} />
      </mesh>
      {sp.isKikyo ? (
        <>
          {/* 桔梗女高領結與酒紅百褶裙 */}
          <mesh position={[0, 0.1, 0.17]}><boxGeometry args={[0.09, 0.055, 0.04]} /><meshStandardMaterial color="#831843" /></mesh>
          <mesh position={[0, -0.27, 0]}><cylinderGeometry args={[0.22, 0.295, 0.22, 14]} /><meshStandardMaterial color="#831843" roughness={0.6} /></mesh>
          <mesh position={[0, -0.37, 0]}><cylinderGeometry args={[0.29, 0.3, 0.035, 14]} /><meshStandardMaterial color="#f8fafc" /></mesh>
        </>
      ) : (
        <>
          {/* 千鳥學蘭金色鈕扣與腰帶 */}
          <mesh position={[0, -0.12, 0]}><cylinderGeometry args={[0.21, 0.22, 0.055, 12]} /><meshStandardMaterial color="#0f172a" /></mesh>
          {[0.08, -0.01, -0.09].map((by, i) => (
            <mesh key={i} position={[0, by, 0.168]}><sphereGeometry args={[0.018, 6, 6]} /><meshStandardMaterial color="#fde047" metalness={0.6} /></mesh>
          ))}
        </>
      )}
      {/* 頸部 */}
      <mesh position={[0, 0.17, 0]}><cylinderGeometry args={[0.062, 0.072, 0.12, 10]} /><meshStandardMaterial color="#fde8d7" /></mesh>

      {/* 背後專屬配件（翔平山吹黃連帽、絢斗灰色方型雙肩書包） */}
      {st === 'shohei' && (
        <mesh position={[0, 0.13, -0.18]} rotation={[-0.25, 0, 0]}><sphereGeometry args={[0.13, 10, 8]} /><meshStandardMaterial color="#f59e0b" roughness={0.6} /></mesh>
      )}
      {st === 'ayato' && (
        <mesh position={[0, -0.02, -0.21]}><boxGeometry args={[0.26, 0.32, 0.13]} /><meshStandardMaterial color="#64748b" roughness={0.65} /></mesh>
      )}

      {/* 雙腿與鞋子（正式角色可動關節） */}
      <group ref={legL} position={[-0.095, -0.36, 0]}>
        <mesh position={[0, -0.1, 0]}><cylinderGeometry args={[0.055, 0.048, 0.22, 8]} /><meshStandardMaterial color={sp.isKikyo ? '#f8fafc' : '#18181b'} /></mesh>
        <mesh position={[0, -0.22, 0.03]}><boxGeometry args={[0.09, 0.065, 0.145]} /><meshStandardMaterial color={sp.shoe} /></mesh>
      </group>
      <group ref={legR} position={[0.095, -0.36, 0]}>
        <mesh position={[0, -0.1, 0]}><cylinderGeometry args={[0.055, 0.048, 0.22, 8]} /><meshStandardMaterial color={sp.isKikyo ? '#f8fafc' : '#18181b'} /></mesh>
        <mesh position={[0, -0.22, 0.03]}><boxGeometry args={[0.09, 0.065, 0.145]} /><meshStandardMaterial color={sp.shoe} /></mesh>
      </group>

      {/* 頭部＋動漫五官＋前額瀏海＋兩側鬢角 */}
      <group ref={head}>
      <mesh position={[0, 0.34, 0.02]} castShadow><sphereGeometry args={[0.2, 14, 14]} /><meshStandardMaterial color="#fde8d7" /></mesh>
      <mesh position={[0, 0.385, -0.02]}><sphereGeometry args={[0.222, 14, 12]} /><meshStandardMaterial color={sp.hair} /></mesh>
      <mesh position={[0, 0.455, 0.125]} rotation={[0.38, 0, 0]}><boxGeometry args={[0.31, 0.072, 0.11]} /><meshStandardMaterial color={sp.hair} /></mesh>
      <mesh position={[-0.185, 0.33, 0.055]}><boxGeometry args={[0.048, 0.16, 0.06]} /><meshStandardMaterial color={sp.hair} /></mesh>
      <mesh position={[0.185, 0.33, 0.055]}><boxGeometry args={[0.048, 0.16, 0.06]} /><meshStandardMaterial color={sp.hair} /></mesh>

      {/* 立體動漫雙眼（眼白＋發光虹膜＋瞳孔＋高光＋眉毛） */}
      {[-0.068, 0.068].map((ex, idx) => (
        <group key={idx} position={[ex, 0.345, 0]}>
          <mesh position={[0, 0, 0.192]}><sphereGeometry args={[0.042, 8, 8]} /><meshBasicMaterial color="#ffffff" /></mesh>
          <mesh position={[0, 0, 0.206]}><sphereGeometry args={[0.03, 8, 8]} /><meshStandardMaterial color={sp.eye} emissive={sp.eye} emissiveIntensity={0.4} /></mesh>
          <mesh position={[0, -0.003, 0.214]}><sphereGeometry args={[0.017, 6, 6]} /><meshBasicMaterial color="#111827" /></mesh>
          <mesh position={[-0.012, 0.012, 0.218]}><sphereGeometry args={[0.008, 6, 6]} /><meshBasicMaterial color="#ffffff" /></mesh>
          <mesh position={[0, 0.056, 0.196]}><boxGeometry args={[0.055, 0.014, 0.014]} /><meshBasicMaterial color="#1e1b2e" /></mesh>
        </group>
      ))}

      {/* 8 人各自的原作標誌髮型與臉部配件 */}
      {st === 'saku' && (
        /* 夏澤朔：遮右眼長斜瀏海＋偏長俐落黑髮 */
        <>
          <mesh position={[0.06, 0.38, 0.18]} rotation={[0.25, 0, -0.32]}><coneGeometry args={[0.075, 0.22, 5]} /><meshStandardMaterial color={sp.hair} /></mesh>
          <mesh position={[0, 0.26, -0.15]} rotation={[0.1, 0, 0]}><coneGeometry args={[0.2, 0.34, 8]} /><meshStandardMaterial color={sp.hair} /></mesh>
        </>
      )}
      {st === 'shohei' && (
        /* 宇佐美翔平：熱血紅刺蝟頭 */
        <>
          <mesh position={[0, 0.58, 0.02]} rotation={[0.2, 0, 0]}><coneGeometry args={[0.1, 0.22, 5]} /><meshStandardMaterial color={sp.hair} /></mesh>
          <mesh position={[-0.13, 0.53, 0.04]} rotation={[0.1, 0, 0.52]}><coneGeometry args={[0.085, 0.2, 5]} /><meshStandardMaterial color={sp.hair} /></mesh>
          <mesh position={[0.13, 0.53, 0.04]} rotation={[0.1, 0, -0.52]}><coneGeometry args={[0.085, 0.2, 5]} /><meshStandardMaterial color={sp.hair} /></mesh>
        </>
      )}
      {st === 'ayato' && (
        /* 依田絢斗：溫和鮑伯短髮＋頭頂超大呆毛 */
        <>
          <mesh position={[0.02, 0.64, 0.02]} rotation={[0, 0, -0.25]}><coneGeometry args={[0.045, 0.24, 5]} /><meshStandardMaterial color={sp.hair} /></mesh>
          <mesh position={[0, 0.26, -0.14]} rotation={[0.1, 0, 0]}><coneGeometry args={[0.2, 0.28, 10]} /><meshStandardMaterial color={sp.hair} /></mesh>
        </>
      )}
      {st === 'subaru' && (
        /* 保科昴：及腰銀白長髮＋高馬尾＋遮眼斜瀏海 */
        <>
          <mesh position={[0, 0.1, -0.18]} rotation={[0.16, 0, 0]}><coneGeometry args={[0.22, 0.68, 10]} /><meshStandardMaterial color={sp.hair} /></mesh>
          <mesh position={[0, 0.44, -0.24]} rotation={[0.55, 0, 0]}><coneGeometry args={[0.11, 0.46, 8]} /><meshStandardMaterial color={sp.hair} /></mesh>
          <mesh position={[0.06, 0.39, 0.175]} rotation={[0.22, 0, -0.28]}><coneGeometry args={[0.068, 0.2, 5]} /><meshStandardMaterial color={sp.hair} /></mesh>
        </>
      )}
      {st === 'madoka' && (
        /* 柚原圓：黑框方眼鏡＋胸前雙麻花辮（おさげ） */
        <>
          <group position={[0, 0.345, 0.222]}>
            <mesh position={[-0.072, 0, 0]}><boxGeometry args={[0.095, 0.072, 0.015]} /><meshBasicMaterial color="#09090b" wireframe /></mesh>
            <mesh position={[0.072, 0, 0]}><boxGeometry args={[0.095, 0.072, 0.015]} /><meshBasicMaterial color="#09090b" wireframe /></mesh>
            <mesh><boxGeometry args={[0.055, 0.014, 0.015]} /><meshBasicMaterial color="#09090b" /></mesh>
          </group>
          {[-1, 1].map((sx) => (
            <group key={sx} position={[sx * 0.19, 0.18, 0.08]}>
              <mesh position={[0, 0.04, 0]}><sphereGeometry args={[0.048, 8, 8]} /><meshStandardMaterial color={sp.hair} /></mesh>
              <mesh position={[0, -0.05, 0]}><sphereGeometry args={[0.045, 8, 8]} /><meshStandardMaterial color={sp.hair} /></mesh>
              <mesh position={[0, -0.14, 0]}><coneGeometry args={[0.042, 0.14, 6]} /><meshStandardMaterial color={sp.hair} /></mesh>
            </group>
          ))}
        </>
      )}
      {st === 'ayu' && (
        /* 澤渡亞由美：及腰黑直長髮＋齊瀏海 */
        <>
          <mesh position={[-0.17, 0.22, 0.07]}><boxGeometry args={[0.055, 0.3, 0.06]} /><meshStandardMaterial color={sp.hair} /></mesh>
          <mesh position={[0.17, 0.22, 0.07]}><boxGeometry args={[0.055, 0.3, 0.06]} /><meshStandardMaterial color={sp.hair} /></mesh>
          <mesh position={[0, 0.1, -0.17]} rotation={[0.12, 0, 0]}><coneGeometry args={[0.22, 0.64, 12]} /><meshStandardMaterial color={sp.hair} /></mesh>
        </>
      )}
      {st === 'chisa' && (
        /* 源千紗：清爽深棕內彎短鮑伯頭 */
        <>
          <mesh position={[-0.17, 0.27, 0.06]} rotation={[0, 0, -0.12]}><coneGeometry args={[0.06, 0.22, 8]} /><meshStandardMaterial color={sp.hair} /></mesh>
          <mesh position={[0.17, 0.27, 0.06]} rotation={[0, 0, 0.12]}><coneGeometry args={[0.06, 0.22, 8]} /><meshStandardMaterial color={sp.hair} /></mesh>
          <mesh position={[0, 0.25, -0.15]} rotation={[0.14, 0, 0]}><coneGeometry args={[0.215, 0.32, 10]} /><meshStandardMaterial color={sp.hair} /></mesh>
        </>
      )}
      {st === 'suzuka' && (
        /* 淺倉鈴香：高綁左右對稱雙馬尾＋翡翠綠緞帶 */
        <>
          {[-1, 1].map((sx) => (
            <group key={sx} position={[sx * 0.23, 0.38, -0.04]} rotation={[0, 0, sx * -0.25]}>
              <mesh position={[0, -0.16, 0]}><coneGeometry args={[0.08, 0.48, 8]} /><meshStandardMaterial color={sp.hair} /></mesh>
              <mesh position={[0, 0.06, 0.02]}><boxGeometry args={[0.09, 0.04, 0.04]} /><meshStandardMaterial color="#34d399" /></mesh>
            </group>
          ))}
        </>
      )}
      </group>

      {/* 左手 */}
      <group ref={armL} position={[-0.24, 0.06, 0]}>
        <mesh position={[0, -0.12, 0.05]}><boxGeometry args={[0.1, 0.25, 0.11]} /><meshStandardMaterial color={sp.body} /></mesh>
        <mesh position={[0, -0.25, 0.05]}><sphereGeometry args={[0.05, 8, 8]} /><meshStandardMaterial color={st === 'ayato' ? '#4ade80' : '#fde8d7'} /></mesh>
      </group>

      {/* 右手＋各自專長 3D 手持道具 */}
      <group ref={armR} position={[0.24, 0.06, 0]}>
        <mesh position={[0, -0.12, 0.05]}><boxGeometry args={[0.1, 0.25, 0.11]} /><meshStandardMaterial color={sp.body} /></mesh>
        <mesh position={[0, -0.25, 0.05]}><sphereGeometry args={[0.05, 8, 8]} /><meshStandardMaterial color={st === 'ayato' ? '#4ade80' : '#fde8d7'} /></mesh>

        {st === 'saku' && (
          <mesh position={[0, -0.25, 0.14]} rotation={[0.4, 0, 0]}>
            <boxGeometry args={[0.16, 0.22, 0.05]} />
            <meshStandardMaterial color="#38bdf8" emissive="#0284c7" emissiveIntensity={0.3} />
          </mesh>
        )}
        {st === 'shohei' && (
          <mesh position={[0, -0.25, 0.14]} rotation={[0.35, 0, 0]}>
            <boxGeometry args={[0.18, 0.22, 0.045]} />
            <meshStandardMaterial color="#fef08a" emissive="#f59e0b" emissiveIntensity={0.25} />
          </mesh>
        )}
        {st === 'subaru' && (
          <group position={[0, -0.24, 0.14]}>
            <mesh rotation={[0.35, 0, 0]}><boxGeometry args={[0.16, 0.21, 0.055]} /><meshStandardMaterial color="#1e293b" emissive="#38bdf8" emissiveIntensity={0.3} /></mesh>
            <mesh position={[0.04, 0.13, 0.03]}><cylinderGeometry args={[0.042, 0.034, 0.08, 10]} /><meshStandardMaterial color="#fef3c7" /></mesh>
          </group>
        )}
        {st === 'madoka' && (
          <group position={[0, -0.24, 0.15]} rotation={[0.5, 0, 0]}>
            <mesh><boxGeometry args={[0.24, 0.13, 0.05]} /><meshStandardMaterial color="#1e293b" roughness={0.35} /></mesh>
            <mesh position={[0, 0, 0.028]}><boxGeometry args={[0.13, 0.08, 0.01]} /><meshBasicMaterial color="#22d3ee" /></mesh>
            <mesh position={[0.09, 0.02, 0.028]}><sphereGeometry args={[0.016, 6, 6]} /><meshBasicMaterial color="#f43f5e" /></mesh>
            <mesh position={[0.09, -0.02, 0.028]}><sphereGeometry args={[0.016, 6, 6]} /><meshBasicMaterial color="#facc15" /></mesh>
          </group>
        )}
        {st === 'ayu' && (
          <mesh position={[0, -0.25, 0.14]} rotation={[0.4, 0, 0]}>
            <boxGeometry args={[0.15, 0.2, 0.045]} />
            <meshStandardMaterial color="#c084fc" emissive="#a855f7" emissiveIntensity={0.3} />
          </mesh>
        )}
        {st === 'chisa' && (
          /* 源千紗：3D 大提琴＋琴弓 */
          <group position={[0.04, -0.22, 0.16]} rotation={[0.25, 0, 0.1]}>
            <mesh><cylinderGeometry args={[0.1, 0.12, 0.34, 10]} /><meshStandardMaterial color="#92400e" roughness={0.35} /></mesh>
            <mesh position={[0, 0.28, 0]}><boxGeometry args={[0.03, 0.26, 0.035]} /><meshStandardMaterial color="#451a03" /></mesh>
            <mesh position={[0.06, 0.04, 0.06]} rotation={[0, 0, 1.3]}><cylinderGeometry args={[0.01, 0.01, 0.45, 6]} /><meshStandardMaterial color="#fde68a" /></mesh>
          </group>
        )}
        {st === 'suzuka' && (
          <mesh position={[0, -0.24, 0.15]} rotation={[1.0, 0, 0]}>
            <cylinderGeometry args={[0.025, 0.025, 0.36, 8]} />
            <meshStandardMaterial color="#34d399" emissive="#10b981" emissiveIntensity={0.5} />
          </mesh>
        )}
      </group>
      </group>
    </group>
  )
}

export function ClassmateAvatar({ s }: { s: Summon }) {
  const st: ClassmateStyle = s.style ?? 'shohei'
  return <ClassmateModel3D style={st} summon={s} seed={s.id} />
}
