import { useFrame } from '@react-three/fiber'
import { useMemo, useRef } from 'react'
import * as THREE from 'three'
import { removeFx, runtime } from '../game/runtime'
import { useGameStore } from '../game/store'
import { zouLast } from '../game/skills/hakuriSkills'
import { allFeathers } from '../game/skills/animeGachaSkills'
import { PLAYER_COLORS, type CharacterId, type FxItem, type Projectile, type Summon, type Zone } from '../game/types'

const ADD = THREE.AdditiveBlending
const age01 = (it: FxItem) => (performance.now() - it.createdAt) / it.ttl
const easeOut = (t: number) => 1 - Math.pow(1 - t, 3)

type FxStyle = 'pixel' | 'katana' | 'magic' | 'martial' | 'cute'
const PIXEL_CHARS = new Set<CharacterId>([
  'tetro', 'pong', 'invader', 'snake', 'crossy', 'steve', 'frogger', 'pacman',
  'mino', 'ufo', 'bomber', 'blackbomber', 'viper', 'paddle', 'ducky', 'blinky', 'creeper', 'vaus', 'doh', 'cube' as CharacterId,
])
const KATANA_CHARS = new Set<CharacterId>([
  'chihiro', 'miyabi', 'yodaka', 'rover', 'samura', 'sojo', 'youmu', 'erika', 'hibari', 'lumine',
  'acheron', 'raiden', 'kiyoka', 'ellen', 'knight' as CharacterId,
])
const MAGIC_CHARS = new Set<CharacterId>([
  'reimu', 'marisa', 'nona', 'ichi', 'arisa', 'yugi', 'kaiba', 'angelo', 'desscaras', 'jinhsi',
  'miramira', 'raloud', 'hutao', 'seija', 'miyo', 'maomao', 'jinshi',
  'uika', 'mutsumi', 'umiri', 'nyamu', 'sakiko',
  'chatgpt', 'claude', 'gemini', 'grok', 'chess', 'xiangqi', 'mahjong', 'firefly',
  'alien' as CharacterId, 'nova' as CharacterId,
])
const MARTIAL_CHARS = new Set<CharacterId>([
  'ryu', 'chunli', 'deku', 'gojo', 'kong', 'red', 'josuke', 'sukuna', 'bakugo', 'hakuri',
  'diddy', 'chuck', 'pig', 'mario', 'luigi', 'stelle', 'ruri', 'rapi', 'anis',
  'chisato', 'takina', 'rintaro', 'hajime', 'umi', 'rayman',
  'wheelchair', 'segway', 'dad', 'shopper', 'taki', 'soyo', 'rana', 'spe', 'suzuka',
  'robot' as CharacterId, 'soldier' as CharacterId, 'zombie' as CharacterId,
])

function fxStyleOf(c?: CharacterId): FxStyle {
  if (!c) return 'martial'
  if (PIXEL_CHARS.has(c)) return 'pixel'
  if (KATANA_CHARS.has(c)) return 'katana'
  if (MAGIC_CHARS.has(c)) return 'magic'
  if (MARTIAL_CHARS.has(c)) return 'martial'
  return 'cute'
}

function Slash({ it }: { it: FxItem }) {
  const mesh = useRef<THREE.Group>(null)
  const mat = useRef<THREE.MeshBasicMaterial>(null)
  const r = it.radius ?? 1.5
  const arc = Math.PI * 0.78
  const theta = Math.PI - arc / 2
  const style = fxStyleOf(it.char)
  useFrame(() => {
    const t = age01(it)
    if (t >= 1) return removeFx(it.id)
    if (mat.current) mat.current.opacity = (1 - t) * 0.96
    if (mesh.current) {
      mesh.current.scale.setScalar(0.85 + easeOut(t) * 0.72)
      mesh.current.rotation.x = -0.4 + easeOut(t) * 0.85
    }
  })
  return (
    <group position={it.pos} rotation={[0, it.yaw ?? 0, 0]}>
      <group rotation={[(it.plane === 'vertical' ? 0 : (it.tilt ?? 0) * 2), 0, 0]} scale={[1, it.flip ? -1 : 1, 1]}>
        <group ref={mesh}>
          {style === 'pixel' ? (
            <>
              {[-0.65, -0.32, 0, 0.32, 0.65].map((a, i) => (
                <mesh key={i} position={[0, Math.sin(a) * r * 0.88, Math.cos(a) * r * 0.88]}>
                  <boxGeometry args={[0.24, 0.24, 0.24]} />
                  <meshBasicMaterial ref={i === 0 ? mat : undefined} color={i % 2 === 0 ? it.color : '#ffffff'} transparent blending={ADD} depthWrite={false} />
                </mesh>
              ))}
            </>
          ) : style === 'katana' ? (
            <>
              <mesh rotation={[0, Math.PI / 2, 0]}>
                <ringGeometry args={[r * 0.68, r * 1.04, 36, 1, theta, arc]} />
                <meshBasicMaterial ref={mat} color={it.color} transparent side={THREE.DoubleSide} blending={ADD} depthWrite={false} />
              </mesh>
              <mesh rotation={[0, Math.PI / 2, 0.16]}>
                <ringGeometry args={[r * 0.86, r * 0.98, 36, 1, theta + 0.1, arc - 0.2]} />
                <meshBasicMaterial color="#ffffff" transparent opacity={0.94} side={THREE.DoubleSide} blending={ADD} depthWrite={false} />
              </mesh>
              <mesh position={[0, Math.sin(0.35) * r * 0.95, Math.cos(0.35) * r * 0.95]}>
                <octahedronGeometry args={[0.16, 0]} />
                <meshBasicMaterial color="#ffffff" transparent opacity={0.95} blending={ADD} depthWrite={false} />
              </mesh>
            </>
          ) : style === 'magic' ? (
            <>
              <mesh rotation={[0, Math.PI / 2, 0]}>
                <ringGeometry args={[r * 0.58, r, 10, 1, theta, arc]} />
                <meshBasicMaterial ref={mat} color={it.color} transparent side={THREE.DoubleSide} blending={ADD} depthWrite={false} />
              </mesh>
              <mesh rotation={[0, Math.PI / 2, 0.2]}>
                <ringGeometry args={[r * 0.4, r * 0.54, 8, 1, theta, arc]} />
                <meshBasicMaterial color="#fde047" transparent opacity={0.78} side={THREE.DoubleSide} blending={ADD} depthWrite={false} />
              </mesh>
              <mesh position={[0, 0.18, r * 0.85]}>
                <octahedronGeometry args={[0.2, 0]} />
                <meshBasicMaterial color="#fde047" transparent opacity={0.9} blending={ADD} />
              </mesh>
              <mesh position={[0, -0.22, r * 0.72]}>
                <octahedronGeometry args={[0.15, 0]} />
                <meshBasicMaterial color="#ffffff" transparent opacity={0.85} blending={ADD} />
              </mesh>
            </>
          ) : style === 'cute' ? (
            <>
              <mesh rotation={[0, Math.PI / 2, 0]}>
                <ringGeometry args={[r * 0.55, r, 24, 1, theta, arc]} />
                <meshBasicMaterial ref={mat} color={it.color} transparent side={THREE.DoubleSide} blending={ADD} depthWrite={false} />
              </mesh>
              {[-0.48, -0.16, 0.16, 0.48].map((a, i) => (
                <mesh key={i} position={[0, Math.sin(a) * r, Math.cos(a) * r]}>
                  <octahedronGeometry args={[i % 2 === 0 ? 0.15 : 0.11, 0]} />
                  <meshBasicMaterial color={i % 2 === 0 ? '#fde047' : '#ffffff'} transparent opacity={0.88} blending={ADD} />
                </mesh>
              ))}
            </>
          ) : (
            <>
              <mesh rotation={[0, Math.PI / 2, 0]}>
                <ringGeometry args={[r * 0.5, r * 1.04, 32, 1, theta, arc]} />
                <meshBasicMaterial ref={mat} color={it.color} transparent side={THREE.DoubleSide} blending={ADD} depthWrite={false} />
              </mesh>
              <mesh rotation={[0, Math.PI / 2, 0]}>
                <ringGeometry args={[r * 0.7, r * 0.86, 32, 1, theta, arc]} />
                <meshBasicMaterial color="#ffffff" transparent opacity={0.78} side={THREE.DoubleSide} blending={ADD} depthWrite={false} />
              </mesh>
            </>
          )}
        </group>
      </group>
    </group>
  )
}

function Ring({ it }: { it: FxItem }) {
  const mesh = useRef<THREE.Group>(null)
  const mat = useRef<THREE.MeshBasicMaterial>(null)
  const R = it.radius ?? 2
  const style = fxStyleOf(it.char)
  const segs = style === 'pixel' ? 4 : style === 'magic' ? 8 : style === 'katana' ? 6 : 48
  useFrame(() => {
    const t = age01(it)
    if (t >= 1) return removeFx(it.id)
    if (mat.current) mat.current.opacity = (1 - t) * 0.9
    mesh.current?.scale.setScalar(Math.max(0.05, R * easeOut(t)))
  })
  return (
    <group ref={mesh} position={it.pos}>
      {/* 同時畫地面平放環與面向鏡頭的環，側視下都看得到 */}
      <mesh rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[0.88, 1, segs]} />
        <meshBasicMaterial ref={mat} color={it.color} transparent side={THREE.DoubleSide} blending={ADD} depthWrite={false} />
      </mesh>
      <mesh>
        <ringGeometry args={[0.9, 1, segs]} />
        <meshBasicMaterial color={style === 'magic' ? '#fde047' : it.color} transparent opacity={0.6} side={THREE.DoubleSide} blending={ADD} depthWrite={false} />
      </mesh>
    </group>
  )
}

function Burst({ it }: { it: FxItem }) {
  const pts = useRef<THREE.Points>(null)
  const mat = useRef<THREE.PointsMaterial>(null)
  const flash = useRef<THREE.Group>(null)
  const showFlash = (it.count ?? 16) >= 12
  const data = useMemo(() => {
    const n = it.count ?? 16
    const pos = new Float32Array(n * 3)
    const vel = new Float32Array(n * 3)
    for (let i = 0; i < n; i++) {
      pos.set(it.pos, i * 3)
      const a = Math.random() * Math.PI * 2
      const sp = (it.speed ?? 5) * (0.35 + Math.random() * 0.65)
      vel[i * 3] = Math.cos(a) * sp
      vel[i * 3 + 1] = Math.sin(a) * sp * 0.9 + Math.random() * 1.5
      vel[i * 3 + 2] = (Math.random() - 0.5) * sp * 0.4
    }
    return { pos, vel, n }
  }, [])
  const last = useRef(performance.now())
  useFrame(() => {
    const now = performance.now()
    const dt = Math.min(0.05, (now - last.current) / 1000)
    last.current = now
    const t = age01(it)
    if (t >= 1) return removeFx(it.id)
    const { pos, vel, n } = data
    const drag = Math.pow(0.05, dt)
    for (let i = 0; i < n; i++) {
      vel[i * 3] *= drag; vel[i * 3 + 1] = vel[i * 3 + 1] * drag - 6 * dt; vel[i * 3 + 2] *= drag
      pos[i * 3] += vel[i * 3] * dt; pos[i * 3 + 1] += vel[i * 3 + 1] * dt; pos[i * 3 + 2] += vel[i * 3 + 2] * dt
    }
    const g = pts.current?.geometry.attributes.position
    if (g) g.needsUpdate = true
    if (mat.current) mat.current.opacity = 1 - t
    if (flash.current) {
      flash.current.visible = showFlash && t < 0.35
      if (flash.current.visible) {
        const ft = t / 0.35
        flash.current.scale.setScalar(0.5 + easeOut(ft) * 1.6)
        flash.current.children.forEach((c) => {
          const m = (c as THREE.Mesh).material as THREE.MeshBasicMaterial
          m.opacity = (1 - ft) * 0.9
        })
      }
    }
  })
  return (
    <>
      <points ref={pts} frustumCulled={false}>
        <bufferGeometry>
          <bufferAttribute attach="attributes-position" array={data.pos} count={data.n} itemSize={3} />
        </bufferGeometry>
        <pointsMaterial ref={mat} color={it.color} size={it.size ?? 0.2} transparent blending={ADD} depthWrite={false} sizeAttenuation />
      </points>
      {showFlash && (
        <group ref={flash} position={it.pos}>
          <mesh><boxGeometry args={[1.35, 0.14, 0.14]} /><meshBasicMaterial color="#ffffff" transparent opacity={0.9} blending={ADD} depthWrite={false} /></mesh>
          <mesh><boxGeometry args={[0.14, 1.35, 0.14]} /><meshBasicMaterial color={it.color} transparent opacity={0.9} blending={ADD} depthWrite={false} /></mesh>
        </group>
      )}
    </>
  )
}

function Afterimage({ it }: { it: FxItem }) {
  const mesh = useRef<THREE.Mesh>(null)
  const mat = useRef<THREE.MeshBasicMaterial>(null)
  useFrame(() => {
    const t = age01(it)
    if (t >= 1) return removeFx(it.id)
    if (mat.current) mat.current.opacity = (1 - t) * 0.5
    mesh.current?.scale.setScalar((it.shape === 'sphere' ? it.size ?? 1 : 1) * (1 - t * 0.35))
  })
  return (
    <mesh ref={mesh} position={it.pos} rotation={[0, it.yaw ?? 0, 0]}>
      {it.shape === 'sphere' ? <sphereGeometry args={[0.5, 12, 12]} /> : <boxGeometry args={[1, 1, 1]} />}
      <meshBasicMaterial ref={mat} color={it.color} transparent blending={ADD} depthWrite={false} />
    </mesh>
  )
}

function Beam({ it }: { it: FxItem }) {
  const outer = useRef<THREE.Mesh>(null)
  const core = useRef<THREE.Mesh>(null)
  const muzzle = useRef<THREE.Mesh>(null)
  const ring1 = useRef<THREE.Mesh>(null)
  const ring2 = useRef<THREE.Mesh>(null)
  const L = it.length ?? 16
  const R = it.radius ?? 0.5
  useFrame(() => {
    const t = age01(it)
    if (t >= 1) return removeFx(it.id)
    const w = (1 - t) * (t < 0.1 ? t * 10 : 1)
    outer.current?.scale.set(w, 1, w)
    core.current?.scale.set(w, 1, w)
    muzzle.current?.scale.setScalar(0.6 + w * 0.85)
    ring1.current?.scale.setScalar(0.5 + w * 0.9)
    ring2.current?.scale.setScalar(0.4 + w * 1.1)
    ;(outer.current?.material as THREE.MeshBasicMaterial).opacity = 0.58 * (1 - t)
    if (muzzle.current) (muzzle.current.material as THREE.MeshBasicMaterial).opacity = 0.85 * (1 - t)
  })
  return (
    <group position={it.pos} rotation={new THREE.Euler(-(it.tilt ?? 0), it.yaw ?? 0, 0, 'YXZ')}>
      <mesh ref={muzzle} position={[0, 0, 0.3]}>
        <sphereGeometry args={[R * 1.35, 14, 12]} />
        <meshBasicMaterial color="#ffffff" transparent opacity={0.85} blending={ADD} depthWrite={false} />
      </mesh>
      <mesh ref={ring1} position={[0, 0, 0.8]}>
        <torusGeometry args={[R * 1.35, R * 0.14, 8, 20]} />
        <meshBasicMaterial color={it.color} transparent opacity={0.85} blending={ADD} depthWrite={false} />
      </mesh>
      <mesh ref={ring2} position={[0, 0, 2.2]}>
        <torusGeometry args={[R * 1.15, R * 0.1, 8, 20]} />
        <meshBasicMaterial color="#ffffff" transparent opacity={0.75} blending={ADD} depthWrite={false} />
      </mesh>
      <group position={[0, 0, L / 2]} rotation={[Math.PI / 2, 0, 0]}>
        <mesh ref={outer}>
          <cylinderGeometry args={[R, R, L, 20, 1, true]} />
          <meshBasicMaterial color={it.color} transparent blending={ADD} depthWrite={false} side={THREE.DoubleSide} />
        </mesh>
        <mesh ref={core}>
          <cylinderGeometry args={[R * 0.35, R * 0.35, L, 12]} />
          <meshBasicMaterial color="#ffffff" />
        </mesh>
      </group>
    </group>
  )
}

function Pillar({ it }: { it: FxItem }) {
  const mesh = useRef<THREE.Mesh>(null)
  const mat = useRef<THREE.MeshBasicMaterial>(null)
  const R = it.radius ?? 2
  useFrame(() => {
    const t = age01(it)
    if (t >= 1) return removeFx(it.id)
    const s = R * (0.6 + easeOut(t) * 0.8) * (1 - t * 0.6)
    mesh.current?.scale.set(s, 1, s)
    if (mat.current) mat.current.opacity = Math.pow(1 - t, 1.6) * 0.6 * Math.min(1, t / 0.06 + 0.35) // 柔和淡出（尾段慢慢消失，不會突然斷掉）
  })
  return (
    <mesh ref={mesh} position={it.tilt === undefined ? [it.pos[0], it.pos[1] + 15, it.pos[2]] : [it.pos[0] + Math.cos(it.tilt) * 15, it.pos[1] + Math.sin(it.tilt) * 15, it.pos[2]]} rotation={it.tilt === undefined ? [0, 0, 0] : [0, 0, it.tilt - Math.PI / 2]}>
      <cylinderGeometry args={[1, 1, 30, 24, 1, true]} />
      <meshBasicMaterial ref={mat} color={it.color} transparent blending={ADD} depthWrite={false} side={THREE.DoubleSide} />
    </mesh>
  )
}

function SlingshotFx({ it }: { it: FxItem }) {
  const g = useRef<THREE.Group>(null)
  const band = useRef<THREE.Mesh>(null)
  useFrame(() => {
    const t = age01(it)
    if (t >= 1) return removeFx(it.id)
    if (band.current) {
      // 前 32% 拉弓蓄力向後拉，之後彈射回彈
      const pull = t < 0.32 ? -(t / 0.32) * 0.9 : Math.max(0, 1 - (t - 0.32) * 4) * 0.45
      band.current.position.z = pull
      band.current.scale.z = 1 + Math.abs(pull) * 1.4
    }
    if (g.current) {
      const s = t > 0.78 ? 1 - (t - 0.78) / 0.22 : 1
      g.current.scale.setScalar(Math.max(0.01, s))
    }
  })
  return (
    <group ref={g} position={[it.pos[0], it.pos[1] - 0.4, it.pos[2]]} rotation={[0, it.yaw ?? 0, 0]}>
      {/* 木質 Y 型彈弓底座與雙叉臂 */}
      <mesh position={[0, 0.35, 0]}><cylinderGeometry args={[0.1, 0.12, 0.75, 8]} /><meshStandardMaterial color="#78350f" /></mesh>
      <mesh position={[-0.22, 0.92, 0]} rotation={[0, 0, 0.38]}><cylinderGeometry args={[0.075, 0.09, 0.65, 8]} /><meshStandardMaterial color="#92400e" /></mesh>
      <mesh position={[0.22, 0.92, 0]} rotation={[0, 0, -0.38]}><cylinderGeometry args={[0.075, 0.09, 0.65, 8]} /><meshStandardMaterial color="#92400e" /></mesh>
      {/* 彈力橡皮筋與皮兜 */}
      <mesh ref={band} position={[0, 1.05, 0]}>
        <boxGeometry args={[0.72, 0.07, 0.14]} />
        <meshStandardMaterial color="#451a03" emissive="#dc2626" emissiveIntensity={0.25} />
      </mesh>
    </group>
  )
}

function SummonFx({ it }: { it: FxItem }) {
  const g = useRef<THREE.Group>(null)
  const sub = useRef<THREE.Group>(null)
  const cloud = useRef<THREE.Group>(null)
  const dir = it.dir ?? 1
  useFrame((_, dt) => {
    const t = age01(it)
    if (t >= 1) return removeFx(it.id)
    if (!g.current) return
    const follow = it.ttl > 1e6 // 持續跟隨型（Iskandar 模式）：不淡出，位置由模擬每幀更新
    const fade = follow ? (it.model === 'dingdong' ? 1 : Math.min(1, (performance.now() - it.createdAt) / 400)) : t > 0.8 ? 1 - (t - 0.8) / 0.2 : Math.min(1, t * 5)
    g.current.scale.setScalar((it.size ?? 1) * fade)
    if (it.model === 'ufo') {
      g.current.position.x = it.pos[0] + Math.sin(t * Math.PI * 2) * 2.2 * dir
      g.current.position.y = it.pos[1] + Math.sin(t * Math.PI * 4) * 0.25
      if (sub.current) sub.current.rotation.y += dt * 4
    } else if (it.model === 'koi') {
      g.current.position.x = it.pos[0]; g.current.position.y = it.pos[1]
      g.current.rotation.y = dir < 0 ? Math.PI : 0
      if (sub.current) sub.current.rotation.y = Math.sin(performance.now() / 110 + it.id) * 0.4
    } else if (it.model === 'goldfish') {
      if (follow) { // 繞身金魚（錦披風）：位置由模擬每幀更新，朝移動方向游
        g.current.position.x = it.pos[0]; g.current.position.y = it.pos[1]
        g.current.rotation.y = dir < 0 ? Math.PI : 0
      } else {
        g.current.position.x = it.pos[0] + dir * t * 7.5
        g.current.position.y = it.pos[1] + Math.sin(t * Math.PI * 3) * 0.45
      }
      if (sub.current) sub.current.rotation.y = Math.sin(t * 22) * 0.35
    } else if (it.model === 'train') {
      g.current.position.x = it.pos[0] + dir * (-6 + t * 18)
    } else if (it.model === 'eagle') {
      g.current.position.y = it.pos[1] + (1 - Math.sin(t * Math.PI)) * 6.5
      g.current.position.x = it.pos[0] + dir * (t - 0.5) * 4
    } else if (it.model === 'needle') {
      g.current.position.y = it.pos[1] + Math.max(0, 1 - t * 3.5) * 7
    } else if (it.model === 'thunderFox') {
      const stand = it.length === 1 // 站在雲的位置放閃電：原地站著、輕微上下浮動
      g.current.position.x = it.pos[0] + (stand ? 0 : dir * t * 8.5)
      g.current.position.y = it.pos[1] + (stand ? Math.sin(performance.now() * 0.012) * 0.12 : Math.abs(Math.sin(t * Math.PI * 4)) * 0.45)
    } else if (it.model === 'bolt') {
      // 先有雲：前 40% 只有烏雲聚集，之後閃電才從雲底劈下（並閃爍）
      const instant = it.dir === 2 // 俯衝時跟著本人的閃電：不聚雲、直接顯示
      const noCloud = it.dir === 2 || it.dir === 3 // dir 3：雲的位置換成別的東西（伊奇的雷狐）
      if (cloud.current) { cloud.current.visible = !noCloud; cloud.current.scale.setScalar(Math.min(1, t * 4)); cloud.current.rotation.y += dt * 0.6 }
      if (sub.current) { sub.current.scale.x = 0.75 + Math.random() * 0.6; sub.current.visible = (instant || t > 0.4) && Math.random() > 0.12 }
    } else if (it.model === 'dingdong') {
      // 鐘受重力往下掉：從上方加速落下，過了目標點後仍繼續往下掉
      g.current.position.y = it.pos[1]
      if (sub.current) sub.current.rotation.z = follow ? Math.sin(performance.now() * 0.02) * 0.05 : Math.sin(t * 18) * 0.06
    } else if (it.model === 'wheelFall') {
      const k = Math.min(1, t / 0.28)
      g.current.position.y = it.pos[1] + (1 - k * k) * 9
      if (sub.current) sub.current.rotation.z += dt * (k < 1 ? 6 : 1.5)
    } else if (it.model === 'wheel') {
      if (follow) { g.current.position.x = it.pos[0]; g.current.position.y = it.pos[1]; if (sub.current) sub.current.rotation.z -= dt * 12 * ((it as any).spin ?? 1) }
      else {
        g.current.position.x = it.pos[0] + dir * t * 9
        if (sub.current) sub.current.rotation.z -= dir * dt * 12
      }
    } else if (it.model === 'gravField') {
      if (sub.current) { sub.current.rotation.z += dt * 0.8; sub.current.rotation.y = Math.sin(performance.now() / 700) * 0.12 }
    } else if (it.model === 'tortle') {
      if (follow) { g.current.position.x = it.pos[0]; g.current.position.y = it.pos[1] }
      else {
        g.current.position.y = it.pos[1] + Math.max(0, 1 - t * 4) * 4
        g.current.position.x = it.pos[0] + dir * Math.min(t, 0.3) * 4
      }
    } else if (it.model === 'yatsuHook') {
      // 綱龍鉤邊：頭咬在場邊、身體沿著「場邊→本人」的直線拉直（不擺盪），隨本人被拉近而縮短
      g.current.position.x = it.pos[0]; g.current.position.y = it.pos[1]
      g.current.rotation.z = it.yaw ?? 0
      if (cloud.current) cloud.current.scale.x = Math.max(0.05, 1 - Math.max(0, t - 0.35) * 1.4)
    } else if (it.model === 'yatsukami') {
      g.current.position.x = it.pos[0] + dir * (-6 + t * 14)
      g.current.position.y = it.pos[1] + Math.sin(t * 8) * 0.8
    } else if (it.model === 'speedray') {
      g.current.position.x = it.pos[0] + dir * t * 10
      g.current.position.y = it.pos[1] + t * 3 + Math.sin(t * 14) * 0.15
    } else if (it.model === 'octobomb') {
      g.current.position.y = it.pos[1] + Math.max(0, 1 - t * 3) * 3.5
      if (sub.current) sub.current.scale.setScalar(1 + 0.1 * Math.sin(t * 30))
    } else if (it.model === 'lazud') {
      g.current.position.x = it.pos[0] + dir * t * 14
      if (sub.current) sub.current.rotation.x = t * 10
    } else if (it.model === 'frillGiant') {
      g.current.position.x = it.pos[0]
      g.current.position.y = it.pos[1] + Math.sin(performance.now() / 450) * 0.2
      if (sub.current) sub.current.rotation.z = Math.sin(t * 5) * 0.03
    } else if (it.model === 'starSword') {
      g.current.position.y = it.pos[1] + Math.max(0, 1 - t * 4) * 9
      if (sub.current) sub.current.rotation.y = t * 6
    } else if (it.model === 'cageSpider') {
      g.current.position.x = it.pos[0] + dir * t * 3
      g.current.position.y = it.pos[1] + Math.max(0, 1 - t * 4) * 4
      if (sub.current) sub.current.rotation.y = Math.sin(t * 10) * 0.15
    } else if (it.model === 'urolo') {
      g.current.position.y = it.pos[1] + Math.sin(t * Math.PI) * 0.8
      if (sub.current) sub.current.rotation.z = Math.sin(t * 12) * 0.06
    } else if (it.model === 'baku') {
      g.current.position.x = it.pos[0] + dir * t * 2.2
      g.current.position.y = it.pos[1] + Math.sin(t * Math.PI * 3) * 0.3
      if (sub.current) sub.current.rotation.z = Math.sin(t * Math.PI * 4) * 0.08
    } else if (it.model === 'iceShark') {
      g.current.position.x = it.pos[0] + dir * t * 7.2
      g.current.position.y = it.pos[1] + Math.sin(t * Math.PI * 3) * 0.35
      if (sub.current) sub.current.rotation.y = Math.sin(t * 16) * 0.2
    } else if (it.model === 'hollow') {
      g.current.position.x = it.pos[0] + dir * t * 18
      if (sub.current) { sub.current.rotation.z += dt * 6; sub.current.rotation.y += dt * 4 }
    } else if (it.model === 'loong') {
      // 今汐的龍：不旋轉，沿面向方向平穩前進，只有輕微上下起伏
      if (follow) { // 今汐騎乘中的龍：位置與朝向由模擬每幀更新
        g.current.position.x = it.pos[0]
        g.current.position.y = it.pos[1] + Math.sin(performance.now() * 0.006) * 0.1
        g.current.rotation.y = (it.dir ?? 1) < 0 ? Math.PI : 0
      } else {
        g.current.position.x = it.pos[0] + dir * t * 3.5
        g.current.position.y = it.pos[1] + Math.sin(t * Math.PI * 2) * 0.25
      }
    } else if (it.model === 'exodia') {
      g.current.position.y = it.pos[1] + Math.sin(t * Math.PI) * 0.65
      if (sub.current) sub.current.rotation.z += dt * 2.2
    } else {
      g.current.position.x = it.pos[0] + dir * t * 3.5
      if (sub.current) sub.current.rotation.z += dt * 3
    }
  })

  return (
    <group ref={g} position={it.pos} rotation={[0, dir < 0 ? Math.PI : 0, 0]}>
      {it.model === 'ufo' && (
        <group ref={sub}>
          <mesh><cylinderGeometry args={[1.3, 1.8, 0.45, 16]} /><meshStandardMaterial color="#ec4899" emissive="#be185d" emissiveIntensity={0.6} /></mesh>
          <mesh position={[0, 0.45, 0]}><sphereGeometry args={[0.85, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.5]} /><meshStandardMaterial color="#4ade80" emissive="#22c55e" emissiveIntensity={0.7} /></mesh>
          <mesh position={[0, -2.2, 0]}><coneGeometry args={[1.5, 4.2, 16, 1, true]} /><meshBasicMaterial color="#4ade80" transparent opacity={0.28} blending={ADD} side={THREE.DoubleSide} depthWrite={false} /></mesh>
        </group>
      )}
      {it.model === 'koi' && (
        <>
          {/* 錦：三色金魚（錦鯉）——白底、紅色與黑色的斑塊，修長的身軀與半透明的飄逸魚鰭（原作封面造型） */}
          <mesh scale={[1.7, 0.8, 0.75]}><sphereGeometry args={[0.7, 16, 14]} /><meshStandardMaterial color="#f8fafc" roughness={0.6} emissive="#ffffff" emissiveIntensity={0.12} /></mesh>
          <mesh position={[0.45, 0.28, 0.25]} scale={[1.2, 0.5, 0.7]}><sphereGeometry args={[0.38, 12, 10]} /><meshStandardMaterial color="#dc2626" emissive="#dc2626" emissiveIntensity={0.3} /></mesh>
          <mesh position={[-0.35, 0.3, -0.2]} scale={[1.4, 0.5, 0.7]}><sphereGeometry args={[0.4, 12, 10]} /><meshStandardMaterial color="#dc2626" emissive="#dc2626" emissiveIntensity={0.3} /></mesh>
          <mesh position={[0.05, 0.38, -0.05]} scale={[1, 0.4, 0.6]}><sphereGeometry args={[0.28, 10, 8]} /><meshStandardMaterial color="#09090b" /></mesh>
          <mesh position={[-0.75, 0.1, 0.25]} scale={[1, 0.5, 0.6]}><sphereGeometry args={[0.3, 10, 8]} /><meshStandardMaterial color="#09090b" /></mesh>
          <mesh position={[0.95, 0.12, 0.3]}><sphereGeometry args={[0.08, 8, 8]} /><meshBasicMaterial color="#111827" /></mesh>
          <mesh position={[0.95, 0.12, -0.3]}><sphereGeometry args={[0.08, 8, 8]} /><meshBasicMaterial color="#111827" /></mesh>
          <mesh position={[0, -0.45, 0.45]} rotation={[0.9, 0, 0]}><boxGeometry args={[0.7, 0.05, 0.4]} /><meshBasicMaterial color="#e2e8f0" transparent opacity={0.6} /></mesh>
          <mesh position={[0, -0.45, -0.45]} rotation={[-0.9, 0, 0]}><boxGeometry args={[0.7, 0.05, 0.4]} /><meshBasicMaterial color="#e2e8f0" transparent opacity={0.6} /></mesh>
          <group ref={sub} position={[-1.15, 0, 0]}>
            <mesh position={[-0.5, 0.25, 0]} rotation={[0, 0, 0.5]}><boxGeometry args={[1.0, 0.55, 0.05]} /><meshBasicMaterial color="#f1f5f9" transparent opacity={0.7} /></mesh>
            <mesh position={[-0.5, -0.25, 0]} rotation={[0, 0, -0.5]}><boxGeometry args={[1.0, 0.55, 0.05]} /><meshBasicMaterial color="#f1f5f9" transparent opacity={0.7} /></mesh>
          </group>
        </>
      )}
      {it.model === 'goldfish' && (
        <>
          {/* 金魚：顏色跟著招式（黑＝涅、紅＝赤、紅／黃／藍＝錦披風） */}
          <mesh scale={[1.4, 0.85, 0.7]}><sphereGeometry args={[0.7, 14, 14]} /><meshStandardMaterial color={it.color === '#111827' ? '#09090b' : it.color} emissive={it.color} emissiveIntensity={it.color === '#111827' ? 0.3 : 0.6} /></mesh>
          <mesh position={[0.45, 0.12, 0.45]}><sphereGeometry args={[0.1, 8, 8]} /><meshBasicMaterial color="#ffffff" /></mesh>
          <mesh position={[0.45, 0.12, -0.45]}><sphereGeometry args={[0.1, 8, 8]} /><meshBasicMaterial color="#ffffff" /></mesh>
          <mesh position={[0.1, 0.7, 0]} rotation={[0, 0, -0.35]}><boxGeometry args={[0.7, 0.55, 0.08]} /><meshBasicMaterial color={it.color} transparent opacity={0.85} /></mesh>
          <group ref={sub} position={[-0.95, 0, 0]}>
            <mesh position={[-0.45, 0.2, 0]} rotation={[0, 0, 0.4]}><boxGeometry args={[0.95, 0.5, 0.06]} /><meshBasicMaterial color={it.color} transparent opacity={0.8} /></mesh>
            <mesh position={[-0.45, -0.2, 0]} rotation={[0, 0, -0.4]}><boxGeometry args={[0.95, 0.5, 0.06]} /><meshBasicMaterial color={it.color} transparent opacity={0.8} /></mesh>
          </group>
        </>
      )}
      {it.model === 'ghost' && (
        <group ref={sub}>
          <mesh><sphereGeometry args={[0.8, 16, 16]} /><meshStandardMaterial color="#ffffff" emissive="#f97316" emissiveIntensity={0.35} /></mesh>
          <mesh position={[0.35, 0.15, 0.65]}><sphereGeometry args={[0.12, 8, 8]} /><meshBasicMaterial color="#ef4444" /></mesh>
          <mesh position={[-0.35, 0.15, 0.65]}><sphereGeometry args={[0.12, 8, 8]} /><meshBasicMaterial color="#ef4444" /></mesh>
          <mesh position={[0, -0.55, 0]}><cylinderGeometry args={[0.75, 0.9, 0.6, 12]} /><meshStandardMaterial color="#ffffff" /></mesh>
        </group>
      )}
      {it.model === 'loong' && (
        <group ref={sub}>
          {/* 鳴潮 今汐・歲主「角」3D 白金神龍：龍首＋雙角＋金鬚＋蜿蜒龍身＋龍珠 */}
          <mesh position={[1.15, 0.35, 0]}><boxGeometry args={[0.95, 0.55, 0.6]} /><meshStandardMaterial color="#f8fafc" emissive="#fde047" emissiveIntensity={0.45} /></mesh>
          <mesh position={[1.7, 0.3, 0]}><boxGeometry args={[0.45, 0.32, 0.44]} /><meshStandardMaterial color="#fef08a" emissive="#eab308" emissiveIntensity={0.5} /></mesh>
          <mesh position={[1.35, 0.48, 0.32]}><sphereGeometry args={[0.09, 8, 8]} /><meshBasicMaterial color="#38bdf8" /></mesh>
          <mesh position={[1.35, 0.48, -0.32]}><sphereGeometry args={[0.09, 8, 8]} /><meshBasicMaterial color="#38bdf8" /></mesh>
          <mesh position={[0.95, 0.92, 0.22]} rotation={[0, 0, 0.35]}><coneGeometry args={[0.1, 0.75, 5]} /><meshStandardMaterial color="#fde047" emissive="#eab308" emissiveIntensity={0.6} /></mesh>
          <mesh position={[0.95, 0.92, -0.22]} rotation={[0, 0, 0.35]}><coneGeometry args={[0.1, 0.75, 5]} /><meshStandardMaterial color="#fde047" emissive="#eab308" emissiveIntensity={0.6} /></mesh>
          {[0.4, -0.25, -0.9, -1.55, -2.15].map((sx, idx) => (
            <mesh key={idx} position={[sx, Math.sin(idx * 1.1) * 0.32, 0]}>
              <sphereGeometry args={[0.42 - idx * 0.05, 10, 10]} />
              <meshStandardMaterial color={idx % 2 === 0 ? '#f8fafc' : '#fef08a'} emissive="#eab308" emissiveIntensity={0.35} />
            </mesh>
          ))}
          <mesh position={[2.25, 0.45, 0]}><sphereGeometry args={[0.24, 12, 12]} /><meshBasicMaterial color="#fde047" /></mesh>
        </group>
      )}
      {it.model === 'blueEyes' && (
        <group ref={sub}>
          <mesh position={[0.5, 0.2, 0]}><boxGeometry args={[1.4, 0.85, 0.9]} /><meshStandardMaterial color="#e0f2fe" emissive="#38bdf8" emissiveIntensity={0.55} /></mesh>
          <mesh position={[-0.6, 0.7, 0.9]} rotation={[0.4, 0, 0.3]}><boxGeometry args={[1.6, 0.12, 1.8]} /><meshBasicMaterial color="#bae6fd" transparent opacity={0.85} /></mesh>
          <mesh position={[-0.6, 0.7, -0.9]} rotation={[-0.4, 0, 0.3]}><boxGeometry args={[1.6, 0.12, 1.8]} /><meshBasicMaterial color="#bae6fd" transparent opacity={0.85} /></mesh>
        </group>
      )}
      {it.model === 'train' && (
        <group>
          <mesh rotation={[0, 0, Math.PI / 2]}><capsuleGeometry args={[0.9, 4.2, 8, 16]} /><meshStandardMaterial color="#e2e8f0" emissive="#facc15" emissiveIntensity={0.35} /></mesh>
          <mesh position={[2.2, 0, 0]}><sphereGeometry args={[0.95, 14, 14]} /><meshBasicMaterial color="#38bdf8" transparent opacity={0.85} /></mesh>
        </group>
      )}
      {it.model === 'eagle' && (
        <group>
          <mesh><sphereGeometry args={[1.0, 14, 14]} /><meshStandardMaterial color="#78350f" /></mesh>
          <mesh position={[0, 0.5, 0]}><sphereGeometry args={[0.7, 12, 12]} /><meshStandardMaterial color="#ffffff" /></mesh>
          <mesh position={[0.7, 0.4, 0]} rotation={[0, 0, -Math.PI / 2]}><coneGeometry args={[0.25, 0.6, 6]} /><meshStandardMaterial color="#facc15" /></mesh>
          <mesh position={[0, 0.2, 1.6]} rotation={[0.25, 0, 0]}><boxGeometry args={[1.2, 0.15, 2.8]} /><meshStandardMaterial color="#92400e" /></mesh>
          <mesh position={[0, 0.2, -1.6]} rotation={[-0.25, 0, 0]}><boxGeometry args={[1.2, 0.15, 2.8]} /><meshStandardMaterial color="#92400e" /></mesh>
        </group>
      )}
      {it.model === 'needle' && (
        <group>
          <mesh rotation={[Math.PI, 0, 0]}><coneGeometry args={[0.35, 3.8, 10]} /><meshStandardMaterial color="#e2e8f0" emissive="#e879f9" emissiveIntensity={0.6} /></mesh>
          <mesh position={[0, 2.0, 0]}><torusGeometry args={[0.38, 0.09, 8, 18]} /><meshBasicMaterial color="#f0abfc" /></mesh>
        </group>
      )}
      {it.model === 'hollow' && (
        <group ref={sub}>
          <mesh><sphereGeometry args={[1.1, 18, 18]} /><meshBasicMaterial color="#a855f7" transparent opacity={0.8} /></mesh>
          <mesh><torusGeometry args={[1.7, 0.1, 10, 24]} /><meshBasicMaterial color="#38bdf8" /></mesh>
          <mesh rotation={[0.8, 0.4, 0]}><torusGeometry args={[1.9, 0.1, 10, 24]} /><meshBasicMaterial color="#ef4444" /></mesh>
        </group>
      )}
      {it.model === 'iceShark' && (
        <group ref={sub}>
          {/* 冰鯊：蒼白的大鯊魚，張開巨口、上下兩排三角尖牙，眼睫毛很長，身上纏著黑色蕾絲裝飾（原作造型） */}
          <mesh scale={[1.7, 0.85, 0.8]}><sphereGeometry args={[0.8, 16, 12]} /><meshStandardMaterial color="#e0f2fe" emissive="#7dd3fc" emissiveIntensity={0.3} /></mesh>
          <mesh position={[0.95, 0.35, 0]} rotation={[0, 0, 0.45]} scale={[1.0, 0.45, 0.9]}><sphereGeometry args={[0.7, 12, 10]} /><meshStandardMaterial color="#e0f2fe" /></mesh>
          <mesh position={[0.95, -0.35, 0]} rotation={[0, 0, -0.35]} scale={[0.9, 0.35, 0.85]}><sphereGeometry args={[0.65, 12, 10]} /><meshStandardMaterial color="#bae6fd" /></mesh>
          <mesh position={[1.1, 0, 0]} scale={[0.6, 0.45, 0.7]}><sphereGeometry args={[0.6, 12, 10]} /><meshBasicMaterial color="#3b0a1a" /></mesh>
          {Array.from({ length: 7 }, (_, i) => (
            <group key={i}>
              <mesh position={[1.0 + i * 0.1, 0.32 - i * 0.02, (i - 3) * 0.2]} rotation={[0, 0, Math.PI]}><coneGeometry args={[0.07, 0.32, 4]} /><meshBasicMaterial color="#ffffff" /></mesh>
              <mesh position={[1.0 + i * 0.1, -0.3 + i * 0.02, (i - 3) * 0.2]}><coneGeometry args={[0.07, 0.3, 4]} /><meshBasicMaterial color="#ffffff" /></mesh>
            </group>
          ))}
          <mesh position={[0.55, 0.55, 0.62]}><sphereGeometry args={[0.09, 8, 8]} /><meshBasicMaterial color="#111827" /></mesh>
          {[0, 1, 2, 3].map((i) => (
            <mesh key={`l${i}`} position={[0.5 + i * 0.07, 0.72 + i * 0.03, 0.66]} rotation={[0, 0, 0.6 + i * 0.25]}><boxGeometry args={[0.2, 0.025, 0.025]} /><meshBasicMaterial color="#111827" /></mesh>
          ))}
          <mesh position={[-0.15, 0.95, 0]} rotation={[0, 0, -0.35]}><coneGeometry args={[0.32, 0.95, 4]} /><meshStandardMaterial color="#bae6fd" emissive="#38bdf8" emissiveIntensity={0.5} /></mesh>
          <mesh position={[-1.5, 0.1, 0]} rotation={[0, 0, 0.5]} scale={[1, 1, 0.3]}><coneGeometry args={[0.55, 1.0, 4]} /><meshStandardMaterial color="#bae6fd" /></mesh>
          {/* 黑色蕾絲裝飾帶 */}
          {[-0.3, 0.1, 0.5].map((x, i) => (
            <mesh key={`b${i}`} position={[x, 0, 0]} rotation={[0, 0, 0]} scale={[0.12, 1.0, 1]}><torusGeometry args={[0.72, 0.08, 6, 20]} /><meshStandardMaterial color="#18181b" /></mesh>
          ))}
        </group>
      )}
      {it.model === 'thunderFox' && (
        <group ref={sub}>
          {/* 雷狐：修長的白毛狐狸（朝 +x），尖吻、尖耳、深色面具紋、蓬鬆大尾巴，全身纏繞電弧 */}
          <mesh position={[0, 0, 0]} rotation={[0, 0, Math.PI / 2]}><capsuleGeometry args={[0.38, 0.95, 6, 14]} /><meshStandardMaterial color="#f8fafc" emissive="#fde047" emissiveIntensity={0.3} /></mesh>
          <mesh position={[0.7, 0.2, 0]} rotation={[0, 0, -0.5]}><capsuleGeometry args={[0.2, 0.4, 4, 10]} /><meshStandardMaterial color="#f1f5f9" /></mesh>
          <mesh position={[1.12, 0.55, 0]}><sphereGeometry args={[0.34, 14, 12]} /><meshStandardMaterial color="#ffffff" /></mesh>
          <mesh position={[1.55, 0.45, 0]} rotation={[0, 0, -Math.PI / 2]}><coneGeometry args={[0.17, 0.55, 10]} /><meshStandardMaterial color="#f1f5f9" /></mesh>
          <mesh position={[1.82, 0.42, 0]}><sphereGeometry args={[0.05, 8, 8]} /><meshBasicMaterial color="#111827" /></mesh>
          <mesh position={[1.22, 0.62, 0]} scale={[0.5, 0.45, 1.15]}><boxGeometry args={[0.4, 0.2, 0.5]} /><meshStandardMaterial color="#1e293b" /></mesh>
          <mesh position={[1.28, 0.62, 0.17]}><sphereGeometry args={[0.055, 8, 8]} /><meshBasicMaterial color="#fde047" /></mesh>
          <mesh position={[1.28, 0.62, -0.17]}><sphereGeometry args={[0.055, 8, 8]} /><meshBasicMaterial color="#fde047" /></mesh>
          <mesh position={[1.0, 0.98, 0.16]} rotation={[0, 0, -0.25]}><coneGeometry args={[0.13, 0.5, 5]} /><meshStandardMaterial color="#f8fafc" /></mesh>
          <mesh position={[1.0, 0.98, -0.16]} rotation={[0, 0, -0.25]}><coneGeometry args={[0.13, 0.5, 5]} /><meshStandardMaterial color="#f8fafc" /></mesh>
          <mesh position={[1.0, 0.95, 0.16]} rotation={[0, 0, -0.25]} scale={[0.6, 0.7, 0.6]}><coneGeometry args={[0.13, 0.5, 5]} /><meshStandardMaterial color="#1e293b" /></mesh>
          {[[0.6, -0.6, 0.2], [0.6, -0.6, -0.2], [-0.55, -0.6, 0.2], [-0.55, -0.6, -0.2]].map(([lx, ly, lz], i) => (
            <mesh key={i} position={[lx, ly, lz]}><capsuleGeometry args={[0.08, 0.5, 4, 8]} /><meshStandardMaterial color={i % 2 ? '#f8fafc' : '#1e293b'} /></mesh>
          ))}
          <mesh position={[-1.25, 0.35, 0]} rotation={[0, 0, 0.9]} scale={[1, 1, 1.5]}><coneGeometry args={[0.45, 1.5, 12]} /><meshStandardMaterial color="#ffffff" emissive="#fde047" emissiveIntensity={0.45} /></mesh>
          <mesh position={[-1.85, 0.85, 0]} rotation={[0, 0, 0.9]} scale={[1, 1, 1.4]}><coneGeometry args={[0.2, 0.5, 8]} /><meshBasicMaterial color="#fde047" /></mesh>
          {/* 電弧 */}
          {[0, 1, 2, 3].map((i) => (
            <mesh key={`z${i}`} position={[-0.9 + i * 0.7, 0.55 + (i % 2) * 0.3, i % 2 ? 0.4 : -0.4]} rotation={[0, 0, 0.9 - i * 0.6]}><boxGeometry args={[0.035, 0.5, 0.035]} /><meshBasicMaterial color="#fef08a" /></mesh>
          ))}
        </group>
      )}
      {it.model === 'bolt' && (
        <group ref={cloud} position={[0, 11.4, 0]}>
          {/* 雷雲：幾團深灰色的雲，底部偶有電光 */}
          {[[0, 0, 0, 1.3], [-1.2, -0.15, 0.2, 0.95], [1.2, -0.1, -0.2, 1.0], [-0.5, 0.35, 0, 0.9], [0.6, 0.3, 0.1, 0.85]].map(([x, y, z, r], i) => (
            <mesh key={i} position={[x, y, z]}><sphereGeometry args={[r, 12, 10]} /><meshStandardMaterial color={i % 2 ? '#475569' : '#334155'} roughness={1} /></mesh>
          ))}
          <mesh position={[0, -0.5, 0]}><sphereGeometry args={[0.5, 8, 8]} /><meshBasicMaterial color="#fde68a" transparent opacity={0.6} depthWrite={false} /></mesh>
        </group>
      )}
      {it.model === 'bolt' && (
        <group ref={sub}>
          {/* 落雷：由上而下的鋸齒閃電（亮白核心＋黃色外光暈），底部是接地的電花 */}
          {(() => {
            const N = 12, H = 11, seed = (it.id as number) * 12.9898
            const pts = Array.from({ length: N + 1 }, (_, i) => ({ x: i === 0 || i === N ? 0 : Math.sin(seed + i * 78.233) * 0.55, y: (i / N) * H }))
            return pts.slice(0, -1).map((a, i) => {
              const b = pts[i + 1]
              const len = Math.hypot(b.x - a.x, b.y - a.y), ang = Math.atan2(b.y - a.y, b.x - a.x) - Math.PI / 2
              return (
                <group key={i} position={[(a.x + b.x) / 2, (a.y + b.y) / 2, 0]} rotation={[0, 0, ang]}>
                  <mesh><boxGeometry args={[0.34, len, 0.12]} /><meshBasicMaterial color="#facc15" transparent opacity={0.45} depthWrite={false} /></mesh>
                  <mesh><boxGeometry args={[0.1, len, 0.1]} /><meshBasicMaterial color="#ffffff" /></mesh>
                </group>
              )
            })
          })()}
          <mesh position={[0, 0.1, 0]}><sphereGeometry args={[0.55, 10, 8]} /><meshBasicMaterial color="#fef9c3" transparent opacity={0.7} depthWrite={false} /></mesh>
        </group>
      )}
      {it.model === 'baku' && (
        <group ref={sub}>
          {/* 夢貘：毛皮大衣的人形魔女，蒼白笑臉＋黑色圓耳罩＋胸前吊飾（原作造型） */}
          <mesh position={[0, 0.2, 0]} scale={[1, 1.3, 0.85]}><sphereGeometry args={[0.7, 14, 14]} /><meshStandardMaterial color="#f5f5f4" emissive="#c084fc" emissiveIntensity={0.2} /></mesh>
          <mesh position={[0, 0.0, 0]} scale={[1.1, 1.0, 0.95]}><sphereGeometry args={[0.8, 12, 10]} /><meshStandardMaterial color="#e7e5e4" /></mesh>
          <mesh position={[0, 1.15, 0]}><sphereGeometry args={[0.42, 12, 12]} /><meshStandardMaterial color="#e5e5e5" /></mesh>
          <mesh position={[0.2, 1.1, 0]} scale={[0.5, 0.8, 1.4]}><boxGeometry args={[0.3, 0.25, 0.5]} /><meshStandardMaterial color="#d6d3d1" /></mesh>
          <mesh position={[0.36, 1.2, 0.15]}><sphereGeometry args={[0.06, 8, 8]} /><meshBasicMaterial color="#111827" /></mesh>
          <mesh position={[0.36, 1.2, -0.15]}><sphereGeometry args={[0.06, 8, 8]} /><meshBasicMaterial color="#111827" /></mesh>
          <mesh position={[0, 1.52, 0.3]}><sphereGeometry args={[0.2, 10, 10]} /><meshStandardMaterial color="#18181b" /></mesh>
          <mesh position={[0, 1.52, -0.3]}><sphereGeometry args={[0.2, 10, 10]} /><meshStandardMaterial color="#18181b" /></mesh>
          <mesh position={[0, 1.58, 0]}><sphereGeometry args={[0.3, 10, 10]} /><meshStandardMaterial color="#27272a" /></mesh>
          <mesh position={[0.5, 0.3, 0]}><sphereGeometry args={[0.14, 8, 8]} /><meshBasicMaterial color="#e879f9" /></mesh>
          <mesh position={[0, -0.7, 0]}><cylinderGeometry args={[0.55, 0.75, 0.8, 10]} /><meshStandardMaterial color="#44403c" /></mesh>
          <mesh position={[0, 1.95, 0]} rotation={[Math.PI / 2, 0, 0]}><torusGeometry args={[0.7, 0.06, 8, 22]} /><meshBasicMaterial color="#e879f9" /></mesh>
        </group>
      )}
      {it.model === 'mushroom' && (
        <group ref={sub}>
          {/* 菌茸：蒼白圓滾滾的蘑菇小生物，頭頂小耳、細短手臂（原作造型） */}
          <mesh scale={[1, 1.35, 0.95]}><sphereGeometry args={[0.62, 14, 14]} /><meshStandardMaterial color="#f1f5f9" emissive="#86efac" emissiveIntensity={0.2} /></mesh>
          <mesh position={[0, 0.95, 0]} scale={[1.5, 0.7, 1.4]}><sphereGeometry args={[0.7, 14, 10, 0, Math.PI * 2, 0, Math.PI / 2]} /><meshStandardMaterial color="#e2e8f0" /></mesh>
          <mesh position={[0.22, 1.5, 0]} rotation={[0, 0, -0.5]}><coneGeometry args={[0.14, 0.34, 6]} /><meshStandardMaterial color="#e2e8f0" /></mesh>
          <mesh position={[0.5, 0.3, 0.2]}><sphereGeometry args={[0.07, 8, 8]} /><meshBasicMaterial color="#1e1b4b" /></mesh>
          <mesh position={[0.5, 0.3, -0.2]}><sphereGeometry args={[0.07, 8, 8]} /><meshBasicMaterial color="#1e1b4b" /></mesh>
          <mesh position={[0.45, -0.15, 0.55]} rotation={[0.6, 0, -0.8]}><cylinderGeometry args={[0.05, 0.04, 0.5, 6]} /><meshStandardMaterial color="#e2e8f0" /></mesh>
          <mesh position={[0.45, -0.15, -0.55]} rotation={[-0.6, 0, -0.8]}><cylinderGeometry args={[0.05, 0.04, 0.5, 6]} /><meshStandardMaterial color="#e2e8f0" /></mesh>
        </group>
      )}
      {it.model === 'dingdong' && (
        <group ref={sub}>
          {/* 象鐘：金色大吊鐘，鐘頂有長鼻象臉、兩側是大象耳朵，鐘口朝下張開（原作造型） */}
          <mesh position={[0, 0.2, 0]}><cylinderGeometry args={[1.0, 1.6, 2.4, 24, 1, true]} /><meshStandardMaterial color="#eab308" metalness={0.7} roughness={0.3} emissive="#a16207" emissiveIntensity={0.3} side={THREE.DoubleSide} /></mesh>
          <mesh position={[0, 1.4, 0]}><sphereGeometry args={[1.0, 18, 10, 0, Math.PI * 2, 0, Math.PI / 2]} /><meshStandardMaterial color="#facc15" metalness={0.7} roughness={0.3} emissive="#a16207" emissiveIntensity={0.3} /></mesh>
          <mesh position={[0, -1.0, 0]} rotation={[Math.PI / 2, 0, 0]}><torusGeometry args={[1.6, 0.14, 8, 32]} /><meshStandardMaterial color="#fde047" metalness={0.8} roughness={0.25} /></mesh>
          <mesh position={[0, -0.98, 0]} rotation={[Math.PI / 2, 0, 0]}><circleGeometry args={[1.5, 28]} /><meshBasicMaterial color="#0a0a0a" /></mesh>
          {[0.55, -0.05, -0.65].map((y, i) => (
            <mesh key={i} position={[0, y, 0]} rotation={[Math.PI / 2, 0, 0]}><torusGeometry args={[1.38 - i * 0.12, 0.06, 6, 28]} /><meshStandardMaterial color="#fef08a" metalness={0.8} roughness={0.25} /></mesh>
          ))}
          {/* 象臉：額頭、眼睛、長鼻與象牙 */}
          <mesh position={[0.85, 0.75, 0]} scale={[0.75, 1.05, 0.95]}><sphereGeometry args={[0.7, 14, 12]} /><meshStandardMaterial color="#facc15" metalness={0.5} roughness={0.35} /></mesh>
          {[0.28, -0.28].map((z, i) => (
            <mesh key={`e${i}`} position={[1.18, 1.0, z]}><sphereGeometry args={[0.07, 8, 8]} /><meshBasicMaterial color="#451a03" /></mesh>
          ))}
          {[0, 1, 2, 3].map((i) => (
            <mesh key={`t${i}`} position={[1.3 + i * 0.05, 0.55 - i * 0.42, 0]} rotation={[0, 0, -0.1 * i]}><cylinderGeometry args={[0.2 - i * 0.03, 0.22 - i * 0.03, 0.5, 10]} /><meshStandardMaterial color="#eab308" metalness={0.5} roughness={0.35} /></mesh>
          ))}
          {[0.3, -0.3].map((z, i) => (
            <mesh key={`k${i}`} position={[1.4, 0.35, z * 1.4]} rotation={[0, 0, -0.9]}><coneGeometry args={[0.08, 0.55, 6]} /><meshStandardMaterial color="#fefce8" /></mesh>
          ))}
          {/* 兩側大象耳朵 */}
          {[1, -1].map((sg) => (
            <mesh key={sg} position={[-0.1, 1.2, sg * 1.55]} rotation={[sg * 0.35, 0, 0]} scale={[0.35, 1.0, 1.05]}><sphereGeometry args={[0.9, 14, 12]} /><meshStandardMaterial color="#fde047" metalness={0.4} roughness={0.4} emissive="#a16207" emissiveIntensity={0.2} /></mesh>
          ))}
        </group>
      )}
      {(it.model === 'wheel' || it.model === 'wheelFall') && (
        <group ref={sub}>
          {/* 車輪魔法「Ruvuorogu」：木板拼成的厚圓輪＋鐵箍外圈＋12 根輪輻＋鉚釘輪轂＋中央輪軸，外緣有磨損碎木 */}
          <mesh rotation={[Math.PI / 2, 0, 0]}><cylinderGeometry args={[0.92, 0.92, 0.26, 36]} /><meshStandardMaterial color="#a16207" roughness={0.95} /></mesh>
          <mesh><torusGeometry args={[0.98, 0.07, 8, 44]} /><meshStandardMaterial color="#44403c" metalness={0.6} roughness={0.5} /></mesh>
          <mesh rotation={[Math.PI / 2, 0, 0]}><cylinderGeometry args={[1.0, 1.0, 0.1, 36, 1, true]} /><meshStandardMaterial color="#57534e" metalness={0.5} side={THREE.DoubleSide} /></mesh>
          {Array.from({ length: 12 }, (_, i) => (
            <group key={i} rotation={[0, 0, (i / 12) * Math.PI]}>
              <mesh position={[0, 0, 0.14]}><boxGeometry args={[1.8, 0.09, 0.05]} /><meshStandardMaterial color="#713f12" roughness={0.9} /></mesh>
              <mesh position={[0, 0, -0.14]}><boxGeometry args={[1.8, 0.09, 0.05]} /><meshStandardMaterial color="#713f12" roughness={0.9} /></mesh>
            </group>
          ))}
          <mesh position={[0, 0, 0.16]} rotation={[Math.PI / 2, 0, 0]}><cylinderGeometry args={[0.24, 0.24, 0.1, 16]} /><meshStandardMaterial color="#292524" metalness={0.6} /></mesh>
          <mesh position={[0, 0, -0.16]} rotation={[Math.PI / 2, 0, 0]}><cylinderGeometry args={[0.24, 0.24, 0.1, 16]} /><meshStandardMaterial color="#292524" metalness={0.6} /></mesh>
          {Array.from({ length: 6 }, (_, i) => (
            <mesh key={`b${i}`} position={[Math.cos((i / 6) * Math.PI * 2) * 0.17, Math.sin((i / 6) * Math.PI * 2) * 0.17, 0.22]}><sphereGeometry args={[0.03, 6, 6]} /><meshStandardMaterial color="#d6d3d1" metalness={0.8} /></mesh>
          ))}
          <mesh position={[0, 0, 0]} rotation={[Math.PI / 2, 0, 0]}><cylinderGeometry args={[0.07, 0.07, 0.5, 8]} /><meshStandardMaterial color="#1c1917" metalness={0.7} /></mesh>
          <mesh position={[0.95, 0.35, 0.05]} rotation={[0.5, 0.4, 0.3]}><boxGeometry args={[0.18, 0.05, 0.05]} /><meshStandardMaterial color="#a16207" /></mesh>
          <mesh position={[-0.7, -0.7, 0.1]} rotation={[0.2, 0.1, 1.1]}><boxGeometry args={[0.16, 0.05, 0.05]} /><meshStandardMaterial color="#a16207" /></mesh>
          {it.model === 'wheel' && it.ttl < 1e6 && <mesh position={[-1.9, 0.5, 0]} rotation={[0, 0, 0.35]}><cylinderGeometry args={[0.025, 0.025, 2.2, 5]} /><meshBasicMaterial color="#d6d3d1" /></mesh>}
        </group>
      )}
      {it.model === 'gravField' && (
        <group ref={sub}>
          {/* 重力沉降領域：沿 z 軸（景深方向）延伸的圓柱＋球體，從鏡頭看是一個圓形的紫色漩渦領域 */}
          <mesh rotation={[Math.PI / 2, 0, 0]}><cylinderGeometry args={[1, 1, 7, 40, 1, true]} /><meshBasicMaterial color="#7e22ce" transparent opacity={0.16} side={THREE.DoubleSide} depthWrite={false} /></mesh>
          <mesh><sphereGeometry args={[1, 28, 20]} /><meshBasicMaterial color="#a855f7" transparent opacity={0.1} depthWrite={false} /></mesh>
          <mesh><sphereGeometry args={[1.002, 18, 12]} /><meshBasicMaterial color="#c084fc" wireframe transparent opacity={0.45} /></mesh>
          {[0.35, 0.65, 1.0].map((r, i) => (
            <mesh key={i} position={[0, 0, (i - 1) * 1.4]}><torusGeometry args={[r, 0.02, 6, 48]} /><meshBasicMaterial color={i === 1 ? '#14b8a6' : '#e9d5ff'} transparent opacity={0.8} /></mesh>
          ))}
          {Array.from({ length: 8 }, (_, i) => (
            <mesh key={`s${i}`} position={[Math.cos((i / 8) * Math.PI * 2) * 0.7, Math.sin((i / 8) * Math.PI * 2) * 0.7, 0]} rotation={[0, 0, (i / 8) * Math.PI * 2 + Math.PI / 2]}><coneGeometry args={[0.06, 0.3, 4]} /><meshBasicMaterial color="#14b8a6" /></mesh>
          ))}
        </group>
      )}
      {it.model === 'tortle' && (
        <group ref={sub}>
          {/* 籠龜：背著編織竹籠巨殼的烏龜，籠子能關住敵人（原作造型） */}
          <mesh position={[0, 0.9, 0]}><sphereGeometry args={[1.25, 14, 12]} /><meshBasicMaterial color="#d6c9a3" wireframe /></mesh>
          <mesh position={[0, 0.9, 0]}><sphereGeometry args={[1.2, 14, 12]} /><meshBasicMaterial color="#78716c" transparent opacity={0.25} /></mesh>
          <mesh position={[0, 0.1, 0]} scale={[1.3, 0.4, 1.0]}><sphereGeometry args={[0.9, 12, 10]} /><meshStandardMaterial color="#8d9a78" /></mesh>
          <mesh position={[1.05, 0.05, 0]}><sphereGeometry args={[0.38, 12, 12]} /><meshStandardMaterial color="#a3b18a" /></mesh>
          {[0.14, -0.14].map((z, i) => (
            <mesh key={i} position={[1.35, 0.12, z * 2]}><sphereGeometry args={[0.05, 6, 6]} /><meshBasicMaterial color="#111827" /></mesh>
          ))}
          {[[0.6, 0.45], [0.6, -0.45], [-0.6, 0.45], [-0.6, -0.45]].map(([x, z], i) => (
            <mesh key={`l${i}`} position={[x, -0.25, z]}><sphereGeometry args={[0.22, 8, 8]} /><meshStandardMaterial color="#8d9a78" /></mesh>
          ))}
        </group>
      )}
      {it.model === 'yatsuHook' && (
        <group ref={sub}>
          {/* 頭（朝 +x、咬住場邊）＋拉直的注連繩身體（往 -x 延伸到本人） */}
          <mesh position={[0.15, 0.1, 0]} scale={[1.4, 0.9, 0.9]}><sphereGeometry args={[0.5, 12, 10]} /><meshStandardMaterial color="#fafaf9" /></mesh>
          <mesh position={[0.62, -0.02, 0]} rotation={[0, 0, -Math.PI / 2]}><coneGeometry args={[0.28, 0.7, 8]} /><meshStandardMaterial color="#e7e5e4" /></mesh>
          {Array.from({ length: 7 }, (_, i) => (
            <mesh key={`m${i}`} position={[-0.15 - i * 0.12, 0.6, (i - 3) * 0.12]} rotation={[0, 0, 0.5 + i * 0.05]}><coneGeometry args={[0.08, 0.6, 4]} /><meshStandardMaterial color="#d6d3d1" /></mesh>
          ))}
          {[0.12, -0.12].map((z, i) => (
            <mesh key={`e${i}`} position={[0.42, 0.27, z * 3]}><torusGeometry args={[0.08, 0.025, 6, 12]} /><meshBasicMaterial color="#1c1917" /></mesh>
          ))}
          <mesh position={[0.58, -0.38, 0]}><boxGeometry args={[0.1, 0.45, 0.25]} /><meshBasicMaterial color="#ffffff" /></mesh>
          <group ref={cloud}>
            {Array.from({ length: Math.max(2, Math.ceil((it.length ?? 6) / 0.5)) }, (_, i) => (
              <mesh key={i} position={[-0.6 - i * 0.5, 0, 0]}><sphereGeometry args={[Math.max(0.2, 0.4 - i * 0.004), 10, 8]} /><meshStandardMaterial color={i % 2 ? '#f5f5f4' : '#e7e5e4'} /></mesh>
            ))}
          </group>
        </group>
      )}
      {it.model === 'yatsukami' && (
        <group ref={sub}>
          {/* 綱龍：以注連繩編成的龍，鬃毛蓬鬆、嘴角垂著紙垂與流蘇（原作造型） */}
          {Array.from({ length: 14 }, (_, i) => (
            <mesh key={i} position={[-i * 0.5, Math.sin(i * 0.7) * 0.5, 0]}><sphereGeometry args={[0.42 - i * 0.012, 10, 8]} /><meshStandardMaterial color={i % 2 ? '#f5f5f4' : '#e7e5e4'} /></mesh>
          ))}
          <mesh position={[0.5, 0.15, 0]} scale={[1.4, 0.9, 0.9]}><sphereGeometry args={[0.5, 12, 10]} /><meshStandardMaterial color="#fafaf9" /></mesh>
          <mesh position={[0.95, 0, 0]} rotation={[0, 0, -Math.PI / 2]}><coneGeometry args={[0.28, 0.7, 8]} /><meshStandardMaterial color="#e7e5e4" /></mesh>
          {Array.from({ length: 7 }, (_, i) => (
            <mesh key={`m${i}`} position={[0.2 - i * 0.12, 0.65, (i - 3) * 0.12]} rotation={[0, 0, 0.5 + i * 0.05]}><coneGeometry args={[0.08, 0.6, 4]} /><meshStandardMaterial color="#d6d3d1" /></mesh>
          ))}
          {[0.12, -0.12].map((z, i) => (
            <mesh key={`e${i}`} position={[0.75, 0.3, z * 3]}><torusGeometry args={[0.08, 0.025, 6, 12]} /><meshBasicMaterial color="#1c1917" /></mesh>
          ))}
          <mesh position={[0.9, -0.35, 0]}><boxGeometry args={[0.1, 0.45, 0.25]} /><meshBasicMaterial color="#ffffff" /></mesh>
        </group>
      )}
      {it.model === 'speedray' && (
        <group ref={sub}>
          {/* 飛鱝：白色大魟魚，尖長頭部、身上有星點、下方垂著觸足（原作造型） */}
          <mesh scale={[1.5, 0.45, 1.3]}><sphereGeometry args={[0.8, 14, 12]} /><meshStandardMaterial color="#f8fafc" emissive="#e0e7ff" emissiveIntensity={0.3} /></mesh>
          <mesh position={[1.35, 0, 0]} rotation={[0, 0, -Math.PI / 2]}><coneGeometry args={[0.38, 1.1, 10]} /><meshStandardMaterial color="#f1f5f9" /></mesh>
          {[1, -1].map((s) => (
            <mesh key={s} position={[-0.15, 0, s * 1.0]} rotation={[s * 0.3, 0, 0]} scale={[1.2, 0.08, 0.9]}><sphereGeometry args={[0.8, 12, 8]} /><meshStandardMaterial color="#e2e8f0" /></mesh>
          ))}
          {[[0.2, 0.37], [-0.2, 0.37], [0, 0.4], [0.35, 0.34]].map(([x, y], i) => (
            <mesh key={i} position={[x, y, 0.15 * (i % 2 ? 1 : -1)]}><sphereGeometry args={[0.05, 6, 6]} /><meshBasicMaterial color="#1e1b4b" /></mesh>
          ))}
          {[-0.3, 0, 0.3].map((z, i) => (
            <mesh key={`t${i}`} position={[-0.5, -0.5, z]} rotation={[0, 0, 0.5]}><capsuleGeometry args={[0.05, 0.8, 3, 6]} /><meshStandardMaterial color="#e2e8f0" /></mesh>
          ))}
        </group>
      )}
      {it.model === 'octobomb' && (
        <group ref={sub}>
          {/* 爆蛸 Kizashi：黑色圓頭炸彈章魚，咧嘴尖牙，身上有數字（原作造型） */}
          <mesh><sphereGeometry args={[0.8, 16, 14]} /><meshStandardMaterial color="#27272a" emissive="#ef4444" emissiveIntensity={0.3} /></mesh>
          <mesh position={[0.55, -0.1, 0]} scale={[0.5, 0.35, 1.1]}><sphereGeometry args={[0.5, 10, 8]} /><meshBasicMaterial color="#fafafa" /></mesh>
          {[-0.3, -0.1, 0.1, 0.3].map((z, i) => (
            <mesh key={i} position={[0.78, -0.2, z * 1.2]} rotation={[0, 0, -Math.PI / 2]}><coneGeometry args={[0.05, 0.14, 4]} /><meshBasicMaterial color="#ffffff" /></mesh>
          ))}
          {[0.28, -0.28].map((z, i) => (
            <mesh key={`e${i}`} position={[0.62, 0.25, z]}><sphereGeometry args={[0.07, 8, 8]} /><meshBasicMaterial color="#fde047" /></mesh>
          ))}
          {[0, 1, 2, 3, 4, 5].map((i) => (
            <mesh key={`a${i}`} position={[-0.2 + Math.cos(i) * 0.4, -0.95, Math.sin(i) * 0.5]} rotation={[0, 0, Math.cos(i) * 0.4]}><capsuleGeometry args={[0.09, 0.7, 3, 6]} /><meshStandardMaterial color="#3f3f46" /></mesh>
          ))}
          <mesh position={[0, 1.0, 0]}><cylinderGeometry args={[0.04, 0.04, 0.35, 5]} /><meshStandardMaterial color="#a8a29e" /></mesh>
          <mesh position={[0, 1.25, 0]}><sphereGeometry args={[0.12, 8, 8]} /><meshBasicMaterial color="#fb923c" /></mesh>
        </group>
      )}
      {it.model === 'lazud' && (
        <group ref={sub}>
          {/* 拉茲德（貫穿の魔法）：條紋蟲身＋菊花狀荷葉領＋彎月形長角（原作造型） */}
          {[0, 1, 2, 3, 4, 5, 6].map((i) => (
            <mesh key={i} position={[-0.9 + i * 0.32, 0, 0]} rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[0.42 - i * 0.02, 0.42 - i * 0.02, 0.3, 12]} /><meshStandardMaterial color={i % 2 ? '#f1f5f9' : '#94a3b8'} /></mesh>
          ))}
          {Array.from({ length: 12 }, (_, i) => (
            <mesh key={`f${i}`} position={[1.2, Math.cos((i / 12) * Math.PI * 2) * 0.6, Math.sin((i / 12) * Math.PI * 2) * 0.6]} rotation={[(i / 12) * Math.PI * 2 - Math.PI / 2, 0, -Math.PI / 2]}><coneGeometry args={[0.12, 0.45, 4]} /><meshStandardMaterial color="#f8fafc" /></mesh>
          ))}
          <mesh position={[1.35, 0, 0]}><sphereGeometry args={[0.38, 12, 12]} /><meshStandardMaterial color="#cbd5e1" /></mesh>
          <mesh position={[1.1, 0.9, 0]} rotation={[0, 0, -0.6]}><torusGeometry args={[0.9, 0.12, 8, 20, Math.PI * 0.9]} /><meshStandardMaterial color="#e2e8f0" emissive="#fde68a" emissiveIntensity={0.4} /></mesh>
        </group>
      )}
      {it.model === 'frillGiant' && (
        <group ref={sub}>
          {/* Iskandar：左右對稱的巨大魔法。頭與上身罩在斗篷／頭紗下，環狀多層荷葉裙身，
              兩隻外展的長指大手（雙手交扣祈禱姿勢），下身伸出多節觸手狀裙帶，周身漂浮星芒與十字。 */}
          {[0, 1, 2, 3, 4].map((i) => (
            <mesh key={i} position={[0, -0.9 + i * 0.7, 0]}><cylinderGeometry args={[0.75 + i * 0.1, 1.55 - i * 0.12, 0.66, 20]} /><meshStandardMaterial color={i % 2 ? '#f5f3ff' : '#ffffff'} emissive="#c4b5fd" emissiveIntensity={0.15} /></mesh>
          ))}
          {[0, 1, 2, 3, 4].map((i) => (
            <mesh key={`r${i}`} position={[0, -1.2 + i * 0.7, 0]} rotation={[Math.PI / 2, 0, 0]}><torusGeometry args={[1.6 - i * 0.12, 0.09, 6, 26]} /><meshStandardMaterial color="#e9d5ff" /></mesh>
          ))}
          {/* 斗篷頭紗（面部看不清） */}
          <mesh position={[0, 2.95, 0]} scale={[1, 1.15, 0.9]}><sphereGeometry args={[0.95, 16, 14, 0, Math.PI * 2, 0, Math.PI * 0.75]} /><meshStandardMaterial color="#ffffff" side={THREE.DoubleSide} /></mesh>
          <mesh position={[0, 2.6, 0.2]}><sphereGeometry args={[0.5, 10, 10]} /><meshStandardMaterial color="#27272a" /></mesh>
          <mesh position={[0, 3.2, 0]} rotation={[Math.PI / 2, 0, 0]}><torusGeometry args={[1.05, 0.05, 6, 26]} /><meshBasicMaterial color="#fde68a" /></mesh>
          {/* 雙臂＋長指大手 */}
          {[1, -1].map((s) => (
            <group key={s}>
              <mesh position={[s * 1.5, 1.5, 0]} rotation={[0, 0, s * -0.6]}><capsuleGeometry args={[0.16, 1.7, 4, 8]} /><meshStandardMaterial color="#d4d4d8" /></mesh>
              {[0, 1, 2, 3].map((i) => (
                <mesh key={i} position={[s * (2.0 + i * 0.1), 2.5 + i * 0.12, (i - 1.5) * 0.14]} rotation={[0, 0, s * -0.2]}><capsuleGeometry args={[0.04, 0.65, 3, 6]} /><meshStandardMaterial color="#111827" /></mesh>
              ))}
            </group>
          ))}
          {/* 觸手狀分節裙帶 */}
          {[-3, -2, -1, 1, 2, 3].map((k) => [0, 1, 2].map((i) => (
            <mesh key={`${k}${i}`} position={[k * 0.55 + Math.sign(k) * i * 0.18, -1.4 - i * 0.45, 0]}><sphereGeometry args={[0.22 - i * 0.04, 8, 8]} /><meshStandardMaterial color="#f5f3ff" /></mesh>
          )))}
          {/* 漂浮十字與星芒 */}
          {[[-2.6, 3.4], [2.6, 3.4], [-3, 0.6], [3, 0.6], [0, 4.6]].map(([x, y], i) => (
            <group key={`c${i}`} position={[x, y, 0.3]}>
              <mesh><boxGeometry args={[0.12, 0.7, 0.05]} /><meshBasicMaterial color="#ffffff" /></mesh>
              <mesh><boxGeometry args={[0.5, 0.1, 0.05]} /><meshBasicMaterial color="#fde68a" /></mesh>
            </group>
          ))}
        </group>
      )}
      {it.model === 'starSword' && (
        <group ref={sub}>
          {/* 星芒聖劍：細長劍身＋四芒星護手（原作造型） */}
          <mesh position={[0, -0.4, 0]}><boxGeometry args={[0.14, 3.2, 0.06]} /><meshStandardMaterial color="#f8fafc" emissive="#ddd6fe" emissiveIntensity={0.6} /></mesh>
          <mesh position={[0, 1.3, 0]} rotation={[Math.PI, 0, 0]}><coneGeometry args={[0.1, 0.4, 4]} /><meshStandardMaterial color="#f8fafc" /></mesh>
          <mesh position={[0, 0.9, 0]} rotation={[0, 0, Math.PI / 4]}><boxGeometry args={[0.9, 0.1, 0.1]} /><meshBasicMaterial color="#ffffff" /></mesh>
          <mesh position={[0, 0.9, 0]} rotation={[0, 0, -Math.PI / 4]}><boxGeometry args={[0.9, 0.1, 0.1]} /><meshBasicMaterial color="#ffffff" /></mesh>
          <mesh position={[0, -2.2, 0]}><sphereGeometry args={[0.14, 8, 8]} /><meshBasicMaterial color="#c4b5fd" /></mesh>
        </group>
      )}
      {it.model === 'cageSpider' && (
        <group ref={sub}>
          {/* 檻蜘蛛：白色蜘蛛頭＋獨角，背負鐵欄籠（原作造型） */}
          <mesh position={[0.5, 0, 0]}><sphereGeometry args={[0.45, 12, 12]} /><meshStandardMaterial color="#f8fafc" /></mesh>
          <mesh position={[0.9, 0.35, 0]} rotation={[0, 0, -0.9]}><coneGeometry args={[0.13, 0.55, 6]} /><meshStandardMaterial color="#d6d3d1" /></mesh>
          <mesh position={[-0.35, 0.1, 0]}><sphereGeometry args={[0.55, 12, 12]} /><meshStandardMaterial color="#111827" /></mesh>
          {[-0.5, -0.2, 0.2, 0.5].map((z, i) => (
            <mesh key={i} position={[-0.35, 0.65, z * 1.1]}><cylinderGeometry args={[0.035, 0.035, 1.3, 5]} /><meshStandardMaterial color="#64748b" /></mesh>
          ))}
          <mesh position={[-0.35, 1.25, 0]} rotation={[Math.PI / 2, 0, 0]}><torusGeometry args={[0.5, 0.04, 6, 18]} /><meshStandardMaterial color="#64748b" /></mesh>
          <mesh position={[-0.35, 0.25, 0]} rotation={[Math.PI / 2, 0, 0]}><torusGeometry args={[0.56, 0.04, 6, 18]} /><meshStandardMaterial color="#64748b" /></mesh>
          {[0.35, -0.35].map((z, i) => [0.5, 0, -0.5].map((x, j) => (
            <mesh key={`${i}${j}`} position={[x, -0.35, z * 1.8]} rotation={[z > 0 ? 0.7 : -0.7, 0, 0]}><capsuleGeometry args={[0.07, 0.8, 4, 8]} /><meshStandardMaterial color="#f1f5f9" /></mesh>
          )))}
        </group>
      )}
      {it.model === 'urolo' && (
        <group ref={sub}>
          {/* 烏洛洛：展翼的有角頭盔異形，胸前是被鎖鏈纏住的巨大心臟（原作造型） */}
          <mesh position={[0, 1.2, 0]}><sphereGeometry args={[0.42, 12, 12]} /><meshStandardMaterial color="#3f3f46" /></mesh>
          {[-0.25, -0.08, 0.08, 0.25].map((x, i) => (
            <mesh key={i} position={[x, 1.7, 0]} rotation={[0, 0, -x * 1.5]}><coneGeometry args={[0.06, 0.45, 5]} /><meshStandardMaterial color="#e4e4e7" /></mesh>
          ))}
          <mesh position={[0, 0.5, 0]} scale={[1, 1.2, 0.7]}><sphereGeometry args={[0.55, 12, 12]} /><meshStandardMaterial color="#27272a" /></mesh>
          {[1, -1].map((s) => [0, 1, 2, 3, 4].map((i) => (
            <mesh key={`${s}${i}`} position={[s * (0.9 + i * 0.35), 1.0 - i * 0.28, 0]} rotation={[0, 0, s * (-0.9 - i * 0.12)]}><coneGeometry args={[0.13, 1.6 - i * 0.15, 5]} /><meshStandardMaterial color={i % 2 ? '#52525b' : '#3f3f46'} /></mesh>
          )))}
          <mesh position={[0, -0.35, 0.4]} scale={[1, 1.05, 0.7]}><sphereGeometry args={[0.65, 14, 14]} /><meshStandardMaterial color="#e5e5e5" emissive="#ef4444" emissiveIntensity={0.55} /></mesh>
          <mesh position={[0, -0.35, 0.45]} rotation={[0.3, 0, 0.5]}><torusGeometry args={[0.7, 0.05, 6, 20]} /><meshStandardMaterial color="#111827" /></mesh>
        </group>
      )}
      {it.model === 'exodia' && (
        <group>
          {/* 黑暗大法師・艾克索迪亞：黃金巨軀＋千年印記胸甲 */}
          <mesh position={[0, 0.3, 0]}><boxGeometry args={[1.6, 2.0, 1.1]} /><meshStandardMaterial color="#b45309" emissive="#facc15" emissiveIntensity={0.35} metalness={0.6} /></mesh>
          <mesh position={[0.6, 0.45, 0]}><sphereGeometry args={[0.28, 12, 12]} /><meshBasicMaterial color="#ef4444" /></mesh>
          {/* 黃金巨肩甲 */}
          <mesh position={[0, 1.1, 0.95]}><boxGeometry args={[1.1, 0.7, 0.8]} /><meshStandardMaterial color="#facc15" metalness={0.7} /></mesh>
          <mesh position={[0, 1.1, -0.95]}><boxGeometry args={[1.1, 0.7, 0.8]} /><meshStandardMaterial color="#facc15" metalness={0.7} /></mesh>
          {/* 雙前伸黃金巨拳＋封印鐵鍊手銬 */}
          <mesh position={[1.45, 0.55, 0.95]}><boxGeometry args={[1.35, 0.58, 0.58]} /><meshStandardMaterial color="#eab308" emissive="#fde047" emissiveIntensity={0.4} /></mesh>
          <mesh position={[1.45, 0.55, -0.95]}><boxGeometry args={[1.35, 0.58, 0.58]} /><meshStandardMaterial color="#eab308" emissive="#fde047" emissiveIntensity={0.4} /></mesh>
          <mesh position={[0.95, 0.55, 0.95]} rotation={[0, 0, Math.PI / 2]}><torusGeometry args={[0.35, 0.08, 8, 16]} /><meshStandardMaterial color="#1e293b" /></mesh>
          <mesh position={[0.95, 0.55, -0.95]} rotation={[0, 0, Math.PI / 2]}><torusGeometry args={[0.35, 0.08, 8, 16]} /><meshStandardMaterial color="#1e293b" /></mesh>
          {/* 法老黃金頭盔＋雙角＋紅眼 */}
          <mesh position={[0.1, 1.85, 0]}><boxGeometry args={[0.85, 0.9, 0.85]} /><meshStandardMaterial color="#facc15" emissive="#ca8a04" emissiveIntensity={0.3} /></mesh>
          <mesh position={[0.15, 2.45, 0.35]} rotation={[0.3, 0, -0.2]}><coneGeometry args={[0.16, 0.65, 5]} /><meshStandardMaterial color="#fde047" /></mesh>
          <mesh position={[0.15, 2.45, -0.35]} rotation={[-0.3, 0, -0.2]}><coneGeometry args={[0.16, 0.65, 5]} /><meshStandardMaterial color="#fde047" /></mesh>
          <mesh position={[0.55, 1.9, 0.22]}><sphereGeometry args={[0.09, 8, 8]} /><meshBasicMaterial color="#ef4444" /></mesh>
          <mesh position={[0.55, 1.9, -0.22]}><sphereGeometry args={[0.09, 8, 8]} /><meshBasicMaterial color="#ef4444" /></mesh>
          {/* 背後旋轉千年魔法陣 */}
          <group ref={sub} position={[-0.75, 0.9, 0]} rotation={[0, Math.PI / 2, 0]}>
            <mesh><torusGeometry args={[2.3, 0.1, 10, 32]} /><meshBasicMaterial color="#fde047" /></mesh>
            <mesh rotation={[0, 0, Math.PI / 4]}><boxGeometry args={[3.2, 0.12, 0.12]} /><meshBasicMaterial color="#f59e0b" /></mesh>
          </group>
        </group>
      )}
    </group>
  )
}

/** 飄字特效：把文字畫成貼圖，往上飄並淡出（多鄰國的各國語言招式用） */
function TextFx({ it }: { it: FxItem }) {
  const g = useRef<THREE.Group>(null)
  const tex = useMemo(() => {
    const cv = document.createElement('canvas')
    cv.width = 512; cv.height = 160
    const ctx = cv.getContext('2d')!
    ctx.font = '900 84px system-ui, "Microsoft JhengHei", "Malgun Gothic", "Yu Gothic", sans-serif'
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle'
    const tw = ctx.measureText(it.text ?? '').width
    if (tw > 470) ctx.font = `900 ${Math.floor(84 * 470 / tw)}px system-ui, "Microsoft JhengHei", "Malgun Gothic", "Yu Gothic", sans-serif`
    ctx.lineWidth = 14; ctx.strokeStyle = 'rgba(0,0,0,0.9)'; ctx.strokeText(it.text ?? '', 256, 84)
    ctx.fillStyle = it.color; ctx.fillText(it.text ?? '', 256, 84)
    const t = new THREE.CanvasTexture(cv)
    return t
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  useFrame(() => {
    const t = age01(it)
    if (t >= 1) return removeFx(it.id)
    if (!g.current) return
    g.current.position.set(it.pos[0], it.pos[1] + t * 1.1, it.pos[2] ?? 0)
    g.current.scale.setScalar((it.size ?? 1) * (t < 0.15 ? 0.6 + t * 2.7 : 1))
    const m = (g.current.children[0] as THREE.Sprite).material as THREE.SpriteMaterial
    m.opacity = t > 0.7 ? 1 - (t - 0.7) / 0.3 : 1
  })
  return (
    <group ref={g} position={it.pos}>
      <sprite scale={[3.2, 1.0, 1]}><spriteMaterial map={tex} transparent depthTest={false} /></sprite>
    </group>
  )
}

function FatalFx({ it }: { it: FxItem }) {
  const g = useRef<THREE.Group>(null)
  const ring2 = useRef<THREE.Mesh>(null)
  useFrame(() => {
    const t = age01(it)
    if (t >= 1) return removeFx(it.id)
    if (!g.current) return
    const s = 0.6 + easeOut(t) * 1.45
    g.current.scale.setScalar(s)
    g.current.rotation.z = t * 0.45
    const fade = t > 0.55 ? 1 - (t - 0.55) / 0.45 : 1
    g.current.children.forEach((c) => {
      const m = (c as THREE.Mesh).material as THREE.MeshBasicMaterial
      if (m) m.opacity = fade * 0.9
    })
    if (ring2.current) {
      ring2.current.scale.setScalar(1 + t * 2.1)
      ;(ring2.current.material as THREE.MeshBasicMaterial).opacity = (1 - t) * 0.8
    }
  })
  return (
    <group ref={g} position={it.pos}>
      {/* 大亂鬥致命一擊：黑紅閃電交叉裂空星芒＋二次震波與白光核心 */}
      {[0, 0.78, 1.57, 2.35].map((a, i) => (
        <mesh key={i} rotation={[0, 0, a]}>
          <boxGeometry args={[it.radius ? it.radius * 2.4 : 9, i % 2 === 0 ? 0.35 : 0.22, 0.2]} />
          <meshBasicMaterial color={i % 2 === 0 ? '#ef4444' : '#ffffff'} transparent opacity={0.95} blending={ADD} depthWrite={false} />
        </mesh>
      ))}
      <mesh>
        <ringGeometry args={[2.0, 2.7, 32]} />
        <meshBasicMaterial color="#dc2626" transparent opacity={0.85} side={THREE.DoubleSide} blending={ADD} depthWrite={false} />
      </mesh>
      <mesh ref={ring2}>
        <ringGeometry args={[1.4, 1.75, 32]} />
        <meshBasicMaterial color="#ffffff" transparent opacity={0.8} side={THREE.DoubleSide} blending={ADD} depthWrite={false} />
      </mesh>
      <mesh>
        <sphereGeometry args={[1.2, 16, 16]} />
        <meshBasicMaterial color="#000000" transparent opacity={0.65} />
      </mesh>
      <mesh>
        <sphereGeometry args={[0.55, 14, 14]} />
        <meshBasicMaterial color="#ffffff" transparent opacity={0.95} blending={ADD} depthWrite={false} />
      </mesh>
    </group>
  )
}

export function FxLayer() {
  useGameStore((s) => s.fxVersion)
  return (
    <>
      {runtime.fx.map((it) => {
        switch (it.kind) {
          case 'slash': return <Slash key={it.id} it={it} />
          case 'ring': return <Ring key={it.id} it={it} />
          case 'burst': return <Burst key={it.id} it={it} />
          case 'afterimage': return <Afterimage key={it.id} it={it} />
          case 'beam': return <Beam key={it.id} it={it} />
          case 'pillar': return <Pillar key={it.id} it={it} />
          case 'slingshot': return <SlingshotFx key={it.id} it={it} />
          case 'summon': return <SummonFx key={it.id} it={it} />
          case 'fatal': return <FatalFx key={it.id} it={it} />
          case 'text': return <TextFx key={it.id} it={it} />
        }
      })}
    </>
  )
}

function ProjectileView({ p }: { p: Projectile }) {
  const g = useRef<THREE.Group>(null)
  const spin = useRef<THREE.Group>(null)
  const ownerChar = useGameStore.getState().selection[p.owner]
  const ownerColor = PLAYER_COLORS[p.owner] ?? p.color
  const skillId = p.source.def.id
  // 漣伯理拿妖刀時招式是原持有者的：淵天＝千礦的金魚、飛宗＝座村、刳雲＝嚴一，投射物外觀也要照那位的
  const kitChar = ownerChar === 'hakuri' ? (skillId.split('.')[0] as CharacterId) : null
  const hakuriSword = ownerChar === 'hakuri' ? zouLast[p.owner]?.name : undefined
  const hs = hakuriSword === '勾罪' || hakuriSword === '酌搖' ? hakuriSword : null // 勾罪＝蟲、酌搖＝酒器與被操縱的物件
  const charId: CharacterId | undefined = kitChar && ['chihiro', 'samura', 'sojo'].includes(kitChar) ? kitChar : ownerChar === 'hakuri' && hakuriSword === '淵天' ? 'chihiro' : ownerChar
  const r = p.radius

  useFrame((_, dt) => {
    if (g.current) {
      g.current.position.set(p.pos[0], p.pos[1], p.pos[2])
      if (skillId === 'desscaras.side') g.current.rotation.z = Math.atan2(p.vel[1], p.vel[0])
      if (skillId === 'raloud.s1') g.current.rotation.z += 0.35
    }
    if (spin.current) {
      if (
        charId === 'minion' || charId === 'shopper' || charId === 'rayman' || charId === 'wheelchair' || charId === 'segway' || charId === 'dad' ||
        charId === 'taki' || charId === 'kikuri' || charId === 'nyamu' || charId === 'uika' || charId === 'mutsumi' || charId === 'miku' || charId === 'teto' ||
        charId === 'kong' || charId === 'mario' || charId === 'bomber' || charId === 'snake' || charId === 'marisa' || charId === 'reimu' ||
        charId === 'yugi' || charId === 'kaiba' || charId === 'tetro' || charId === 'rapi' || charId === 'yodaka' || charId === 'kaoruko' ||
        charId === 'akira' || charId === 'kotone' || (charId === 'pig' && p.color !== '#ffffff')
      ) {
        spin.current.rotation.z -= Math.sign(p.vel[0] || 1) * dt * 10
        spin.current.rotation.y += dt * 4
      } else {
        spin.current.rotation.z = Math.atan2(p.vel[1], p.vel[0])
      }
    }
  })

  return (
    <group ref={g} position={p.pos}>
      {p.gravity === 0 && (
        <mesh>
          <torusGeometry args={[r * 1.18, Math.max(0.06, r * 0.12), 8, 20]} />
          <meshBasicMaterial color={ownerColor} transparent opacity={0.8} blending={ADD} depthWrite={false} />
        </mesh>
      )}
      <group ref={spin}>
        {charId === 'minion' ? (
          <>
            {/* 香蕉：兩段彎曲的黃色身體＋褐色蒂頭與黑色尾端 */}
            <mesh position={[0, 0, 0]} rotation={[0, 0, 0.5]} scale={[2.0, 0.55, 0.55]}><sphereGeometry args={[r * 0.75, 12, 10]} /><meshStandardMaterial color="#fde047" roughness={0.45} /></mesh>
            <mesh position={[r * 0.75, r * 0.45, 0]} rotation={[0, 0, 1.0]} scale={[1.2, 0.5, 0.5]}><sphereGeometry args={[r * 0.6, 10, 8]} /><meshStandardMaterial color="#facc15" roughness={0.45} /></mesh>
            <mesh position={[-r * 0.85, -r * 0.35, 0]}><sphereGeometry args={[r * 0.13, 6, 6]} /><meshStandardMaterial color="#1c1917" /></mesh>
            <mesh position={[r * 1.25, r * 0.75, 0]} rotation={[0, 0, 0.9]}><cylinderGeometry args={[r * 0.08, r * 0.12, r * 0.3, 6]} /><meshStandardMaterial color="#78350f" /></mesh>
          </>
        ) : charId === 'shopper' ? (
          (() => {
            const k = p.id % 4 // 四種買來的箱子：紙箱／禮物盒／麥片盒／木板條箱
            return k === 0 ? (
              <>
                <mesh><boxGeometry args={[r * 1.9, r * 1.6, r * 1.6]} /><meshStandardMaterial color="#b8864b" roughness={0.8} /></mesh>
                <mesh position={[0, 0, r * 0.82]}><boxGeometry args={[r * 0.4, r * 1.62, r * 0.05]} /><meshStandardMaterial color="#e7d3a8" /></mesh>
                <mesh position={[0, r * 0.82, 0]}><boxGeometry args={[r * 0.4, r * 0.05, r * 1.62]} /><meshStandardMaterial color="#e7d3a8" /></mesh>
              </>
            ) : k === 1 ? (
              <>
                <mesh><boxGeometry args={[r * 1.7, r * 1.7, r * 1.7]} /><meshStandardMaterial color="#ef4444" roughness={0.5} /></mesh>
                <mesh><boxGeometry args={[r * 0.35, r * 1.74, r * 1.74]} /><meshStandardMaterial color="#fde047" /></mesh>
                <mesh position={[0, r * 0.95, 0]}><torusGeometry args={[r * 0.3, r * 0.08, 6, 12]} /><meshStandardMaterial color="#fde047" /></mesh>
              </>
            ) : k === 2 ? (
              <>
                <mesh><boxGeometry args={[r * 1.0, r * 2.0, r * 0.7]} /><meshStandardMaterial color="#f59e0b" roughness={0.55} /></mesh>
                <mesh position={[0, 0, r * 0.36]}><boxGeometry args={[r * 0.8, r * 0.9, r * 0.03]} /><meshStandardMaterial color="#fef3c7" /></mesh>
              </>
            ) : (
              <>
                <mesh><boxGeometry args={[r * 1.8, r * 1.5, r * 1.5]} /><meshStandardMaterial color="#a16207" roughness={0.85} /></mesh>
                <mesh><boxGeometry args={[r * 1.85, r * 0.2, r * 1.55]} /><meshStandardMaterial color="#713f12" /></mesh>
                <mesh position={[0, r * 0.5, 0]}><boxGeometry args={[r * 1.85, r * 0.2, r * 1.55]} /><meshStandardMaterial color="#713f12" /></mesh>
                <mesh position={[0, -r * 0.5, 0]}><boxGeometry args={[r * 1.85, r * 0.2, r * 1.55]} /><meshStandardMaterial color="#713f12" /></mesh>
              </>
            )
          })()
        ) : charId === 'tetro' ? (
          <>
            <mesh><boxGeometry args={[r * 1.6, r * 1.6, r * 1.6]} /><meshStandardMaterial color={p.color} emissive={p.color} emissiveIntensity={0.6} /></mesh>
            <mesh><boxGeometry args={[r * 1.75, r * 1.75, r * 1.75]} /><meshBasicMaterial color="#ffffff" wireframe transparent opacity={0.45} /></mesh>
          </>
        ) : charId === 'pacman' && skillId.includes('cherry') ? (
          <>
            <mesh position={[-r * 0.4, -r * 0.25, 0]}><sphereGeometry args={[r * 0.55, 12, 12]} /><meshStandardMaterial color="#ef4444" emissive="#991b1b" emissiveIntensity={0.4} /></mesh>
            <mesh position={[r * 0.4, -r * 0.25, 0]}><sphereGeometry args={[r * 0.55, 12, 12]} /><meshStandardMaterial color="#ef4444" emissive="#991b1b" emissiveIntensity={0.4} /></mesh>
            <mesh position={[0, r * 0.45, 0]}><boxGeometry args={[r * 0.2, r * 0.7, r * 0.2]} /><meshStandardMaterial color="#22c55e" /></mesh>
          </>
        ) : charId === 'mario' && skillId.includes('shell') ? (
          <>
            <mesh><cylinderGeometry args={[r * 0.9, r * 0.9, r * 0.7, 14]} /><meshStandardMaterial color="#22c55e" emissive="#15803d" emissiveIntensity={0.35} /></mesh>
            <mesh><cylinderGeometry args={[r * 0.96, r * 0.96, r * 0.22, 14]} /><meshStandardMaterial color="#fef3c7" /></mesh>
          </>
        ) : charId === 'invader' ? (
          <>
            <mesh><boxGeometry args={[r * 2.4, r * 0.55, r * 0.55]} /><meshBasicMaterial color="#4ade80" /></mesh>
            <mesh><boxGeometry args={[r * 2.8, r * 0.95, r * 0.95]} /><meshBasicMaterial color={p.color} transparent opacity={0.4} blending={ADD} depthWrite={false} /></mesh>
          </>
        ) : charId === 'bomber' ? (
          <>
            <mesh><sphereGeometry args={[r * 0.9, 14, 14]} /><meshStandardMaterial color="#0f172a" roughness={0.3} /></mesh>
            <mesh position={[0, r * 0.95, 0]}><cylinderGeometry args={[r * 0.2, r * 0.25, r * 0.35, 8]} /><meshStandardMaterial color="#64748b" /></mesh>
            <mesh position={[0, r * 1.25, 0]}><sphereGeometry args={[r * 0.35, 8, 8]} /><meshBasicMaterial color="#fb923c" /></mesh>
          </>
        ) : charId === 'snake' ? (
          <>
            <mesh><sphereGeometry args={[r * 0.92, 14, 14]} /><meshStandardMaterial color="#ef4444" emissive="#991b1b" emissiveIntensity={0.4} /></mesh>
            <mesh position={[0, r * 0.95, 0]}><cylinderGeometry args={[r * 0.1, r * 0.12, r * 0.4, 6]} /><meshStandardMaterial color="#78350f" /></mesh>
            <mesh position={[r * 0.3, r * 1.0, 0]} rotation={[0, 0, -0.6]}><boxGeometry args={[r * 0.45, r * 0.2, r * 0.12]} /><meshStandardMaterial color="#22c55e" /></mesh>
          </>
        ) : charId === 'kong' ? (
          <>
            <mesh rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[r * 0.85, r * 0.85, r * 1.35, 14]} /><meshStandardMaterial color="#92400e" roughness={0.7} /></mesh>
            <mesh rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[r * 0.9, r * 0.9, r * 0.2, 14]} /><meshStandardMaterial color="#1e293b" /></mesh>
          </>
        ) : charId === 'pong' ? (
          <>
            <mesh><boxGeometry args={[r * 1.5, r * 1.5, r * 1.5]} /><meshBasicMaterial color="#ffffff" /></mesh>
            <mesh><boxGeometry args={[r * 2.1, r * 2.1, r * 2.1]} /><meshBasicMaterial color="#38bdf8" transparent opacity={0.45} blending={ADD} depthWrite={false} /></mesh>
          </>
        ) : charId === 'reimu' ? (
          skillId.includes('amulet') ? (
            <>
              <mesh><boxGeometry args={[r * 1.7, r * 1.1, r * 0.18]} /><meshStandardMaterial color="#ffffff" emissive="#fecdd3" emissiveIntensity={0.5} /></mesh>
              <mesh><boxGeometry args={[r * 0.7, r * 0.7, r * 0.22]} /><meshBasicMaterial color="#ef4444" /></mesh>
            </>
          ) : (
            <>
              <mesh><sphereGeometry args={[r * 0.85, 16, 16]} /><meshStandardMaterial color="#ffffff" emissive="#ef4444" emissiveIntensity={0.65} /></mesh>
              <mesh><torusGeometry args={[r * 1.05, r * 0.12, 8, 20]} /><meshBasicMaterial color="#fb7185" /></mesh>
            </>
          )
        ) : charId === 'marisa' ? (
          skillId.includes('potion') ? (
            <>
              <mesh><sphereGeometry args={[r * 0.85, 12, 12]} /><meshStandardMaterial color="#a855f7" emissive="#7e22ce" emissiveIntensity={0.6} /></mesh>
              <mesh position={[0, r * 0.95, 0]}><cylinderGeometry args={[r * 0.25, r * 0.3, r * 0.4, 8]} /><meshStandardMaterial color="#fde047" /></mesh>
            </>
          ) : (
            <>
              <mesh><octahedronGeometry args={[r * 1.05, 0]} /><meshStandardMaterial color="#fde047" emissive="#facc15" emissiveIntensity={0.85} /></mesh>
              <mesh><sphereGeometry args={[r * 1.25, 12, 12]} /><meshBasicMaterial color={p.color} transparent opacity={0.35} blending={ADD} depthWrite={false} /></mesh>
            </>
          )
        ) : charId === 'ryu' || charId === 'chunli' ? (
          <>
            <mesh><sphereGeometry args={[r * 0.65, 16, 16]} /><meshBasicMaterial color="#ffffff" /></mesh>
            <mesh><sphereGeometry args={[r * 1.05, 16, 16]} /><meshBasicMaterial color={p.color} transparent opacity={0.55} blending={ADD} depthWrite={false} /></mesh>
            <mesh rotation={[Math.PI / 4, 0, 0]}><torusGeometry args={[r * 1.15, r * 0.12, 8, 24]} /><meshBasicMaterial color={p.color} transparent opacity={0.8} blending={ADD} /></mesh>
          </>
        ) : charId === 'yugi' || charId === 'kaiba' ? (
          skillId.includes('a1') ? (
            <mesh><boxGeometry args={[r * 1.8, r * 1.3, r * 0.14]} /><meshStandardMaterial color={charId === 'kaiba' ? '#38bdf8' : '#a855f7'} emissive="#ffffff" emissiveIntensity={0.4} /></mesh>
          ) : (
            <>
              <mesh><boxGeometry args={[r * 2.4, r * 0.7, r * 0.7]} /><meshBasicMaterial color="#ffffff" /></mesh>
              <mesh><sphereGeometry args={[r * 1.25, 16, 16]} /><meshBasicMaterial color={p.color} transparent opacity={0.5} blending={ADD} depthWrite={false} /></mesh>
              <mesh><torusGeometry args={[r * 1.1, r * 0.12, 8, 20]} /><meshBasicMaterial color="#fde047" transparent opacity={0.75} blending={ADD} /></mesh>
            </>
          )
        ) : charId === 'omnom' ? (
          <>
            <mesh><sphereGeometry args={[r * 0.9, 16, 16]} /><meshStandardMaterial color="#f43f5e" emissive="#be123c" emissiveIntensity={0.35} /></mesh>
            <mesh><torusGeometry args={[r * 0.92, r * 0.14, 8, 20]} /><meshBasicMaterial color="#ffffff" /></mesh>
          </>
        ) : charId === 'tom' ? (
          <>
            <mesh><cylinderGeometry args={[r, r, r * 0.45, 14]} /><meshStandardMaterial color="#fef3c7" /></mesh>
            <mesh position={[0, r * 0.25, 0]}><sphereGeometry args={[r * 0.7, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.5]} /><meshStandardMaterial color="#ffffff" /></mesh>
          </>
        ) : charId === 'ben' ? (
          <>
            <mesh><cylinderGeometry args={[r * 0.45, r * 0.55, r * 1.6, 12]} /><meshStandardMaterial color={p.color} emissive={p.color} emissiveIntensity={0.6} /></mesh>
            <mesh position={[0, r * 0.9, 0]}><cylinderGeometry args={[r * 0.25, r * 0.25, r * 0.35, 10]} /><meshStandardMaterial color="#e2e8f0" /></mesh>
          </>
        ) : charId === 'crossy' ? (
          <mesh><boxGeometry args={[r * 1.4, r * 1.6, r * 1.4]} /><meshStandardMaterial color={p.color} /></mesh>
        ) : charId === 'red' ? (
          <>
            <mesh><sphereGeometry args={[r * 0.9, 14, 14]} /><meshStandardMaterial color={p.color} /></mesh>
            <mesh position={[r * 0.75, 0, 0]} rotation={[0, 0, -Math.PI / 2]}><coneGeometry args={[r * 0.3, r * 0.6, 6]} /><meshStandardMaterial color="#facc15" /></mesh>
          </>
        ) : charId === 'pig' && p.color !== '#ffffff' ? (
          // 綠豬的 TNT：紅色木箱＋白色 TNT 標籤條＋上方冒火的引信（和大招整排轟炸的飛彈同一個模型）
          <>
            <mesh><boxGeometry args={[r * 1.7, r * 1.7, r * 1.7]} /><meshStandardMaterial color="#dc2626" emissive="#7f1d1d" emissiveIntensity={0.3} roughness={0.7} /></mesh>
            <mesh><boxGeometry args={[r * 1.75, r * 0.6, r * 1.75]} /><meshStandardMaterial color="#fef3c7" roughness={0.8} /></mesh>
            {[-0.5, 0, 0.5].map((k) => (
              <mesh key={k} position={[r * 0.88, 0, k * r * 0.45]}><boxGeometry args={[r * 0.02, r * 0.4, r * 0.22]} /><meshBasicMaterial color="#111827" /></mesh>
            ))}
            <mesh position={[0, r * 1.05, 0]} rotation={[0, 0, 0.35]}><cylinderGeometry args={[r * 0.06, r * 0.06, r * 0.5, 6]} /><meshStandardMaterial color="#44403c" /></mesh>
            <mesh position={[r * 0.1, r * 1.35, 0]}><sphereGeometry args={[r * 0.18, 8, 8]} /><meshBasicMaterial color="#fde047" /></mesh>
          </>
        ) : charId === 'steve' ? (
          skillId.includes('tnt') ? (
            <>
              <mesh><boxGeometry args={[r * 1.7, r * 1.7, r * 1.7]} /><meshStandardMaterial color="#ef4444" emissive="#991b1b" emissiveIntensity={0.35} /></mesh>
              <mesh><boxGeometry args={[r * 1.75, r * 0.55, r * 1.75]} /><meshBasicMaterial color="#ffffff" /></mesh>
            </>
          ) : (
            <mesh><boxGeometry args={[r * 2.5, r * 0.35, r * 0.35]} /><meshStandardMaterial color="#a855f7" emissive="#c084fc" emissiveIntensity={0.65} /></mesh>
          )
        ) : (charId === 'chisato' || charId === 'takina') && skillId.endsWith('.s1') ? (
          <group scale={[r * 1.3, r * 1.3, r * 1.3]}>
            {(() => {
              const c = p.color
              if (c === '#fecaca') return ( // 橡膠彈：圓滾滾的粉紅橡膠球
                <><mesh><sphereGeometry args={[0.7, 14, 14]} /><meshStandardMaterial color="#fb7185" roughness={0.9} /></mesh>
                  <mesh position={[0, 0, 0.1]}><torusGeometry args={[0.7, 0.07, 6, 18]} /><meshBasicMaterial color="#fff1f2" /></mesh></>
              )
              if (c === '#fdba74') return ( // 霰彈：一小顆橘銅色鉛丸
                <mesh><sphereGeometry args={[0.55, 10, 10]} /><meshStandardMaterial color="#c2410c" emissive="#fb923c" emissiveIntensity={0.6} metalness={0.6} /></mesh>
              )
              if (c === '#fffbeb') return ( // 閃光彈：白熱發光的小罐子＋光暈
                <><mesh rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[0.5, 0.5, 1.2, 12]} /><meshStandardMaterial color="#e5e7eb" emissive="#ffffff" emissiveIntensity={1} /></mesh>
                  <mesh><sphereGeometry args={[1.5, 14, 14]} /><meshBasicMaterial color="#fef9c3" transparent opacity={0.45} blending={ADD} depthWrite={false} /></mesh></>
              )
              if (c === '#93c5fd') return ( // 消音彈：細長的藍黑曳光彈
                <><mesh rotation={[0, 0, -Math.PI / 2]}><capsuleGeometry args={[0.22, 1.5, 4, 8]} /><meshStandardMaterial color="#1e3a8a" emissive="#60a5fa" emissiveIntensity={0.9} /></mesh>
                  <mesh position={[-1.4, 0, 0]} scale={[2.2, 0.12, 0.12]}><sphereGeometry args={[0.5, 6, 6]} /><meshBasicMaterial color="#bfdbfe" transparent opacity={0.6} blending={ADD} depthWrite={false} /></mesh></>
              )
              if (c === '#fde047') return ( // 穿甲彈：金黃尖頭長彈＋銳利尾焰
                <><mesh rotation={[0, 0, -Math.PI / 2]}><coneGeometry args={[0.34, 1.1, 8]} /><meshStandardMaterial color="#facc15" emissive="#f59e0b" emissiveIntensity={0.9} metalness={0.8} /></mesh>
                  <mesh position={[-0.9, 0, 0]} rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[0.34, 0.34, 0.9, 8]} /><meshStandardMaterial color="#a16207" metalness={0.7} /></mesh>
                  <mesh position={[-2, 0, 0]} scale={[2.5, 0.2, 0.2]}><sphereGeometry args={[0.5, 6, 6]} /><meshBasicMaterial color="#fde68a" transparent opacity={0.65} blending={ADD} depthWrite={false} /></mesh></>
              )
              return ( // 拘束彈：紫色的網／繩球（兩圈環套著核心）
                <><mesh><sphereGeometry args={[0.45, 10, 10]} /><meshStandardMaterial color="#6d28d9" emissive="#a78bfa" emissiveIntensity={0.8} /></mesh>
                  <mesh><torusGeometry args={[0.85, 0.07, 6, 18]} /><meshBasicMaterial color="#c4b5fd" /></mesh>
                  <mesh rotation={[Math.PI / 2, 0, 0]}><torusGeometry args={[0.85, 0.07, 6, 18]} /><meshBasicMaterial color="#c4b5fd" /></mesh></>
              )
            })()}
          </group>
        ) : hs ? (
          <group scale={[r * 1.2, r * 1.2, r * 1.2]}>
            {(() => {
              const c = p.color
              if (hs === '酌搖') {
                const cup = c === '#d97706'
                return cup ? (
                  <>{/* 被操縱的酒杯 */}
                    <mesh><cylinderGeometry args={[0.7, 0.45, 0.6, 14]} /><meshStandardMaterial color="#fde68a" emissive="#f59e0b" emissiveIntensity={0.45} /></mesh>
                    <mesh position={[0, 0.3, 0]} rotation={[Math.PI / 2, 0, 0]}><torusGeometry args={[0.7, 0.07, 6, 16]} /><meshBasicMaterial color="#f472b6" /></mesh>
                  </>
                ) : (
                  <>{/* 被操縱的酒壺（葫蘆形） */}
                    <mesh position={[0, -0.25, 0]}><sphereGeometry args={[0.6, 14, 14]} /><meshStandardMaterial color="#b45309" emissive="#f59e0b" emissiveIntensity={0.4} /></mesh>
                    <mesh position={[0, 0.4, 0]}><sphereGeometry args={[0.36, 12, 12]} /><meshStandardMaterial color="#b45309" emissive="#f59e0b" emissiveIntensity={0.4} /></mesh>
                    <mesh position={[0, 0.8, 0]}><cylinderGeometry args={[0.1, 0.14, 0.25, 8]} /><meshStandardMaterial color="#fde68a" /></mesh>
                  </>
                )
              }
              const wing = (x: number, y: number, rz: number, w: number, h: number, col: string) => <mesh position={[x, y, 0]} rotation={[0, 0, rz]}><boxGeometry args={[w, h, 0.05]} /><meshBasicMaterial color={col} transparent opacity={0.7} blending={ADD} depthWrite={false} /></mesh>
              if (c === '#a3e635' || c === '#4d7c0f') {
                return ( // 蜈：一節一節的蜈蚣
                  <>{[0, 1, 2, 3, 4].map((i) => (
                    <group key={i} position={[0.9 - i * 0.45, Math.sin(i * 1.3) * 0.12, 0]}>
                      <mesh><sphereGeometry args={[0.28 - i * 0.015, 10, 10]} /><meshStandardMaterial color={i % 2 ? '#4d7c0f' : '#a3e635'} emissive="#65a30d" emissiveIntensity={0.5} /></mesh>
                      <mesh position={[0, 0, 0.3]} rotation={[Math.PI / 2, 0, 0]}><cylinderGeometry args={[0.025, 0.025, 0.5, 4]} /><meshBasicMaterial color="#1a2e05" /></mesh>
                    </group>
                  ))}</>
                )
              }
              if (c === '#facc15') {
                return ( // 蜂：蜜蜂（黃黑條紋身軀＋尾針＋翅膀），朝前一點突刺
                  <>
                    <mesh scale={[1.3, 0.8, 0.8]}><sphereGeometry args={[0.5, 12, 12]} /><meshStandardMaterial color="#facc15" emissive="#eab308" emissiveIntensity={0.6} /></mesh>
                    <mesh position={[-0.15, 0, 0]} scale={[0.14, 0.82, 0.82]}><sphereGeometry args={[0.55, 10, 10]} /><meshStandardMaterial color="#111827" /></mesh>
                    <mesh position={[-0.5, 0, 0]} scale={[0.14, 0.7, 0.7]}><sphereGeometry args={[0.5, 10, 10]} /><meshStandardMaterial color="#111827" /></mesh>
                    <mesh position={[0.7, 0, 0]} rotation={[0, 0, -Math.PI / 2]}><coneGeometry args={[0.09, 0.9, 6]} /><meshStandardMaterial color="#fef08a" emissive="#fde047" emissiveIntensity={0.9} /></mesh>
                    {wing(0, 0.55, 0.5, 0.6, 0.3, '#fef9c3')}{wing(-0.2, 0.5, 0.2, 0.6, 0.28, '#fef9c3')}
                  </>
                )
              }
              if (c === '#bef264') {
                return ( // 蝶：蝴蝶
                  <>
                    <mesh scale={[0.12, 0.7, 0.12]}><sphereGeometry args={[0.5, 8, 8]} /></mesh>
                    {wing(-0.35, 0.3, 0.5, 0.7, 0.8, '#bef264')}{wing(0.35, 0.3, -0.5, 0.7, 0.8, '#bef264')}
                    {wing(-0.3, -0.35, -0.4, 0.5, 0.55, '#4d7c0f')}{wing(0.3, -0.35, 0.4, 0.5, 0.55, '#4d7c0f')}
                  </>
                )
              }
              return ( // 蜻：蜻蜓（細長身軀＋兩對透明翅膀）
                <>
                  <mesh rotation={[0, 0, -Math.PI / 2]}><cylinderGeometry args={[0.09, 0.05, 2.2, 8]} /><meshStandardMaterial color="#16a34a" emissive="#4ade80" emissiveIntensity={0.7} /></mesh>
                  <mesh position={[0.85, 0, 0]}><sphereGeometry args={[0.2, 8, 8]} /><meshStandardMaterial color="#22c55e" emissive="#86efac" emissiveIntensity={0.6} /></mesh>
                  {wing(0.3, 0.45, 0.2, 0.95, 0.2, '#bbf7d0')}{wing(0.3, -0.45, -0.2, 0.95, 0.2, '#bbf7d0')}
                  {wing(-0.15, 0.4, 0.25, 0.85, 0.18, '#bbf7d0')}{wing(-0.15, -0.4, -0.25, 0.85, 0.18, '#bbf7d0')}
                </>
              )
            })()}
          </group>
        ) : charId === 'chihiro' ? (
          <group scale={[r * 1.15, r * 1.15, r * 1.15]}>
            {/* 六平千礦：金魚顏色跟著招式——涅＝黑金魚（深色身軀、白眼、墨色魚鰭）、赤＝紅金魚（鮮紅發光） */}
            {(() => {
              const red = p.color === '#ef4444'
              const body = red ? '#ef4444' : '#09090b'
              const glow = red ? '#ef4444' : '#475569'
              const fin = red ? '#fca5a5' : '#1e293b'
              const eye = red ? '#ffffff' : '#e2e8f0'
              return (
                <>
                  <mesh scale={[1.4, 0.85, 0.7]}><sphereGeometry args={[0.7, 14, 14]} /><meshStandardMaterial color={body} emissive={glow} emissiveIntensity={red ? 0.8 : 0.35} /></mesh>
                  <mesh position={[0.45, 0.12, 0.45]}><sphereGeometry args={[0.1, 8, 8]} /><meshBasicMaterial color={eye} /></mesh>
                  <mesh position={[0.45, 0.12, -0.45]}><sphereGeometry args={[0.1, 8, 8]} /><meshBasicMaterial color={eye} /></mesh>
                  <mesh position={[0.1, 0.7, 0]} rotation={[0, 0, -0.35]}><boxGeometry args={[0.7, 0.55, 0.08]} /><meshBasicMaterial color={fin} transparent opacity={0.9} /></mesh>
                  <mesh position={[-1.1, 0.2, 0]} rotation={[0, 0, 0.4]}><boxGeometry args={[0.95, 0.5, 0.06]} /><meshBasicMaterial color={fin} transparent opacity={0.85} /></mesh>
                  <mesh position={[-1.1, -0.2, 0]} rotation={[0, 0, -0.4]}><boxGeometry args={[0.95, 0.5, 0.06]} /><meshBasicMaterial color={fin} transparent opacity={0.9} /></mesh>
                </>
              )
            })()}
          </group>
        ) : charId === 'hutao' ? (
          <>
            <mesh><sphereGeometry args={[r * 0.85, 14, 14]} /><meshStandardMaterial color="#ffffff" emissive="#f97316" emissiveIntensity={0.5} /></mesh>
            <mesh position={[r * 0.35, r * 0.2, r * 0.5]}><sphereGeometry args={[r * 0.16, 8, 8]} /><meshBasicMaterial color="#ef4444" /></mesh>
            <mesh position={[r * 0.35, r * 0.2, -r * 0.5]}><sphereGeometry args={[r * 0.16, 8, 8]} /><meshBasicMaterial color="#ef4444" /></mesh>
          </>
        ) : charId === 'kotone' ? (
          <>
            <mesh><octahedronGeometry args={[r * 1.05, 0]} /><meshStandardMaterial color="#fde047" emissive="#facc15" emissiveIntensity={0.85} /></mesh>
            <mesh><torusGeometry args={[r * 1.15, r * 0.12, 8, 20]} /><meshBasicMaterial color="#ffffff" blending={ADD} /></mesh>
          </>
        ) : charId === 'rapi' ? (
          <>
            {/* NIKKE 拉毗：3D 軍用手榴彈 */}
            <mesh><cylinderGeometry args={[r * 0.65, r * 0.65, r * 1.35, 10]} /><meshStandardMaterial color="#3f6212" roughness={0.5} /></mesh>
            <mesh position={[0, r * 0.85, 0]}><cylinderGeometry args={[r * 0.25, r * 0.3, r * 0.35, 8]} /><meshStandardMaterial color="#94a3b8" metalness={0.7} /></mesh>
            <mesh position={[r * 0.35, r * 0.65, 0]} rotation={[0, 0, -0.4]}><boxGeometry args={[r * 0.14, r * 0.9, r * 0.22]} /><meshStandardMaterial color="#cbd5e1" /></mesh>
            <mesh position={[0, 0, r * 0.68]}><sphereGeometry args={[r * 0.2, 8, 8]} /><meshBasicMaterial color="#ef4444" /></mesh>
          </>
        ) : charId === 'spe' ? (
          <>
            {/* 賽馬娘：3D 特製紅蘿蔔飛彈 */}
            <mesh rotation={[0, 0, -Math.PI / 2]}><coneGeometry args={[r * 0.55, r * 2.2, 10]} /><meshStandardMaterial color="#f97316" emissive="#ea580c" emissiveIntensity={0.35} /></mesh>
            <mesh position={[-r * 1.15, 0, 0]}><boxGeometry args={[r * 0.7, r * 0.6, r * 0.25]} /><meshStandardMaterial color="#22c55e" /></mesh>
          </>
        ) : charId === 'kaoruko' ? (
          <>
            {/* 薰子：3D 草莓鮮奶油蛋糕 */}
            <mesh><cylinderGeometry args={[r * 0.9, r * 0.9, r * 0.95, 12]} /><meshStandardMaterial color="#fff1f2" /></mesh>
            <mesh position={[0, r * 0.05, 0]}><cylinderGeometry args={[r * 0.92, r * 0.92, r * 0.25, 12]} /><meshStandardMaterial color="#f472b6" /></mesh>
            <mesh position={[0, r * 0.68, 0]}><sphereGeometry args={[r * 0.35, 10, 10]} /><meshStandardMaterial color="#ef4444" /></mesh>
          </>
        ) : charId === 'akira' ? (
          <>
            {/* 百瀨晶：3D 粉紅初戀作戰筆記 / 情書 */}
            <mesh><boxGeometry args={[r * 1.8, r * 1.25, r * 0.22]} /><meshStandardMaterial color="#fbcfe8" emissive="#f472b6" emissiveIntensity={0.35} /></mesh>
            <mesh position={[0, 0, r * 0.14]}><sphereGeometry args={[r * 0.3, 8, 8]} /><meshBasicMaterial color="#ef4444" /></mesh>
          </>
        ) : charId === 'yodaka' ? (
          <>
            {/* 夜鷹：3D 忍者十字手裡劍 */}
            <mesh><boxGeometry args={[r * 2.4, r * 0.42, r * 0.12]} /><meshStandardMaterial color="#cbd5e1" metalness={0.85} roughness={0.2} /></mesh>
            <mesh><boxGeometry args={[r * 0.42, r * 2.4, r * 0.12]} /><meshStandardMaterial color="#cbd5e1" metalness={0.85} roughness={0.2} /></mesh>
            <mesh><cylinderGeometry args={[r * 0.25, r * 0.25, r * 0.18, 10]} /><meshBasicMaterial color="#38bdf8" /></mesh>
          </>
        ) : charId === 'nona' ? (
          <>
            {/* 諾娜：3D 銀白縫紉魔針 */}
            <mesh rotation={[0, 0, -Math.PI / 2]}><coneGeometry args={[r * 0.35, r * 2.5, 8]} /><meshStandardMaterial color="#e2e8f0" emissive="#e879f9" emissiveIntensity={0.55} /></mesh>
            <mesh position={[-r * 1.25, 0, 0]}><torusGeometry args={[r * 0.32, r * 0.09, 6, 14]} /><meshBasicMaterial color="#f0abfc" /></mesh>
          </>
        ) : charId === 'stelle' ? (
          <>
            {/* 星：3D 存護炎槍槍尖 */}
            <mesh rotation={[0, 0, -Math.PI / 2]}><coneGeometry args={[r * 0.52, r * 2.5, 6]} /><meshStandardMaterial color="#f97316" emissive="#facc15" emissiveIntensity={0.75} /></mesh>
            <mesh position={[-r * 0.9, 0, 0]} rotation={[0, Math.PI / 2, 0]}><torusGeometry args={[r * 0.65, r * 0.1, 8, 16]} /><meshBasicMaterial color="#fde047" /></mesh>
          </>
        ) : charId === 'arisa' || charId === 'miyabi' || charId === 'rover' ? (
          <>
            <mesh><boxGeometry args={[r * 2.5, r * 0.38, r * 0.38]} /><meshBasicMaterial color="#ffffff" /></mesh>
            <mesh><sphereGeometry args={[r * 0.95, 12, 12]} /><meshBasicMaterial color={p.color} transparent opacity={0.5} blending={ADD} depthWrite={false} /></mesh>
          </>
        ) : charId === 'ichi' ? (
          <group scale={[r * 0.9, r * 0.9, r * 0.9]}>
            {/* 伊奇：3D 雷狐動物魔彈 */}
            <mesh scale={[1.3, 0.85, 0.85]}><sphereGeometry args={[0.65, 12, 12]} /><meshStandardMaterial color="#facc15" emissive="#eab308" emissiveIntensity={0.65} /></mesh>
            <mesh position={[0.65, 0.3, 0]}><sphereGeometry args={[0.42, 12, 12]} /><meshStandardMaterial color="#fef08a" emissive="#facc15" emissiveIntensity={0.5} /></mesh>
            <mesh position={[0.92, 0.36, 0.2]}><sphereGeometry args={[0.07, 8, 8]} /><meshBasicMaterial color="#38bdf8" /></mesh>
            <mesh position={[0.92, 0.36, -0.2]}><sphereGeometry args={[0.07, 8, 8]} /><meshBasicMaterial color="#38bdf8" /></mesh>
            {[[0.35, -0.55, 0.25], [0.35, -0.55, -0.25], [-0.4, -0.55, 0.25], [-0.4, -0.55, -0.25]].map(([lx, ly, lz], i) => (
              <mesh key={i} position={[lx, ly, lz]}><cylinderGeometry args={[0.1, 0.08, 0.5, 6]} /><meshStandardMaterial color="#eab308" /></mesh>
            ))}
            <mesh position={[0.55, 0.82, 0.22]} rotation={[0, 0, -0.25]}><coneGeometry args={[0.14, 0.45, 5]} /><meshStandardMaterial color="#facc15" /></mesh>
            <mesh position={[0.55, 0.82, -0.22]} rotation={[0, 0, -0.25]}><coneGeometry args={[0.14, 0.45, 5]} /><meshStandardMaterial color="#facc15" /></mesh>
            <mesh position={[-0.85, 0.35, 0]} rotation={[0, 0, 0.65]}><coneGeometry args={[0.32, 1.1, 6]} /><meshStandardMaterial color="#38bdf8" emissive="#facc15" emissiveIntensity={0.7} /></mesh>
            <mesh rotation={[Math.PI / 2, 0, 0]}><torusGeometry args={[1.05, 0.06, 8, 20]} /><meshBasicMaterial color="#38bdf8" /></mesh>
          </group>
        ) : charId === 'gojo' || charId === 'ruri' || charId === 'lumine' || charId === 'saki' ? (
          <>
            <mesh><octahedronGeometry args={[r * 0.95, 0]} /><meshBasicMaterial color="#ffffff" /></mesh>
            <mesh><sphereGeometry args={[r * 1.15, 14, 14]} /><meshBasicMaterial color={p.color} transparent opacity={0.55} blending={ADD} depthWrite={false} /></mesh>
            <mesh rotation={[Math.PI / 4, 0, 0]}><torusGeometry args={[r * 1.1, r * 0.1, 8, 20]} /><meshBasicMaterial color={p.color} blending={ADD} /></mesh>
          </>
        ) : charId === 'deku' ? (
          <>
            {/* 綠谷：Air Force 綠色空氣壓縮氣環 */}
            <mesh rotation={[0, Math.PI / 2, 0]}><torusGeometry args={[r * 0.95, r * 0.2, 8, 20]} /><meshBasicMaterial color="#4ade80" /></mesh>
            <mesh><octahedronGeometry args={[r * 0.55, 0]} /><meshBasicMaterial color="#ffffff" /></mesh>
          </>
        ) : charId === 'mario' ? (
          <>
            {/* 瑪利歐：3D 跳彈火球 */}
            <mesh><sphereGeometry args={[r * 0.85, 12, 12]} /><meshStandardMaterial color="#f97316" emissive="#ef4444" emissiveIntensity={0.85} /></mesh>
            <mesh><torusGeometry args={[r * 0.95, r * 0.14, 8, 16]} /><meshBasicMaterial color="#fde047" /></mesh>
          </>
        ) : charId === 'frogger' ? (
          <>
            {/* 青蛙：3D 荷葉 / 水泡彈 */}
            <mesh><cylinderGeometry args={[r * 0.95, r * 0.95, r * 0.24, 14]} /><meshStandardMaterial color="#22c55e" emissive="#4ade80" emissiveIntensity={0.4} /></mesh>
            <mesh position={[0, r * 0.35, 0]}><sphereGeometry args={[r * 0.45, 10, 10]} /><meshBasicMaterial color="#38bdf8" transparent opacity={0.75} /></mesh>
          </>
        ) : charId === 'pacman' ? (
          <>
            {/* 小精靈：3D 能量豆 Power Pellet */}
            <mesh><octahedronGeometry args={[r * 0.9, 0]} /><meshStandardMaterial color="#fde047" emissive="#facc15" emissiveIntensity={0.9} /></mesh>
          </>
        ) : charId === 'bakugo' ? (
          <>
            {/* 爆豪：3D 手榴彈爆炎彈 */}
            <mesh><sphereGeometry args={[r * 0.85, 10, 10]} /><meshStandardMaterial color="#14532d" emissive="#f97316" emissiveIntensity={0.5} /></mesh>
            <mesh><torusGeometry args={[r * 1.05, r * 0.14, 8, 16]} /><meshBasicMaterial color="#fde047" /></mesh>
          </>
        ) : charId === 'sukuna' ? (
          <>
            {/* 宿儺：交叉紅色「解」斬擊波 */}
            <mesh rotation={[0, 0, 0.55]}><boxGeometry args={[r * 2.4, r * 0.25, r * 0.25]} /><meshBasicMaterial color="#ef4444" /></mesh>
            <mesh rotation={[0, 0, -0.55]}><boxGeometry args={[r * 2.4, r * 0.25, r * 0.25]} /><meshBasicMaterial color="#ffffff" /></mesh>
          </>
        ) : charId === 'ellen' ? (
          <>
            {/* 艾蓮：急凍鯊魚鰭冰刃 */}
            <mesh rotation={[0, 0, -Math.PI / 2]}><coneGeometry args={[r * 0.75, r * 2.1, 4]} /><meshStandardMaterial color="#1e293b" emissive="#38bdf8" emissiveIntensity={0.75} /></mesh>
            <mesh><torusGeometry args={[r * 0.95, r * 0.1, 6, 14]} /><meshBasicMaterial color="#ef4444" /></mesh>
          </>
        ) : charId === 'firefly' ? (
          <>
            {/* 流螢：薩姆烈焰翠綠核心爆彈 */}
            <mesh><octahedronGeometry args={[r * 0.85, 0]} /><meshStandardMaterial color="#4ade80" emissive="#22c55e" emissiveIntensity={0.95} /></mesh>
            <mesh><torusGeometry args={[r * 1.08, r * 0.14, 8, 18]} /><meshBasicMaterial color="#f97316" /></mesh>
          </>
        ) : charId === 'jinhsi' ? (
          <>
            {/* 今汐：歲主金色龍珠光束 */}
            <mesh><sphereGeometry args={[r * 0.85, 14, 14]} /><meshStandardMaterial color="#fef08a" emissive="#eab308" emissiveIntensity={1} /></mesh>
            <mesh rotation={[0, Math.PI / 2, 0]}><torusGeometry args={[r * 1.2, r * 0.12, 8, 20]} /><meshBasicMaterial color="#fde047" /></mesh>
          </>
        ) : charId === 'youmu' || charId === 'erika' ? (
          <>
            {/* 妖夢／艾莉卡：雙重劍氣斬波 */}
            <mesh rotation={[0, 0, 0.35]}><boxGeometry args={[r * 2.3, r * 0.28, r * 0.16]} /><meshBasicMaterial color={p.color} /></mesh>
            <mesh rotation={[0, 0, -0.35]}><boxGeometry args={[r * 1.9, r * 0.22, r * 0.16]} /><meshBasicMaterial color="#ffffff" /></mesh>
          </>
        ) : charId === 'seija' ? (
          <>
            {/* 正邪：逆轉天邪鬼赤紅箭矢 */}
            <mesh rotation={[0, 0, -Math.PI / 2]}><coneGeometry args={[r * 0.55, r * 2.0, 5]} /><meshStandardMaterial color="#be123c" emissive="#f43f5e" emissiveIntensity={0.85} /></mesh>
          </>
        ) : charId === 'luigi' ? (
          <>
            {/* 路易吉：綠色跳彈火球 */}
            <mesh><sphereGeometry args={[r * 0.85, 12, 12]} /><meshStandardMaterial color="#22c55e" emissive="#16a34a" emissiveIntensity={0.85} /></mesh>
            <mesh><torusGeometry args={[r * 0.95, r * 0.12, 8, 16]} /><meshBasicMaterial color="#fde047" /></mesh>
          </>
        ) : charId === 'blinky' ? (
          <>
            {/* 紅幽靈：迷你紅幽靈飛彈 */}
            <mesh><sphereGeometry args={[r * 0.85, 12, 12]} /><meshStandardMaterial color="#ef4444" emissive="#dc2626" emissiveIntensity={0.5} /></mesh>
            <mesh position={[r * 0.35, r * 0.2, r * 0.65]}><sphereGeometry args={[r * 0.2, 6, 6]} /><meshBasicMaterial color="#ffffff" /></mesh>
            <mesh position={[r * 0.35, r * 0.2, -r * 0.65]}><sphereGeometry args={[r * 0.2, 6, 6]} /><meshBasicMaterial color="#ffffff" /></mesh>
          </>
        ) : charId === 'diddy' ? (
          <>
            {/* 狄狄剛：3D 花生彈 */}
            <mesh rotation={[0, 0, Math.PI / 2]}><capsuleGeometry args={[r * 0.45, r * 0.9, 6, 10]} /><meshStandardMaterial color="#d97706" /></mesh>
          </>
        ) : charId === 'creeper' ? (
          <>
            {/* 苦力怕：3D 像素 TNT 炸藥方塊 */}
            <mesh><boxGeometry args={[r * 1.5, r * 1.5, r * 1.5]} /><meshStandardMaterial color="#ef4444" /></mesh>
            <mesh><boxGeometry args={[r * 1.55, r * 0.5, r * 1.55]} /><meshBasicMaterial color="#ffffff" /></mesh>
          </>
        ) : charId === 'chuck' || charId === 'ducky' ? (
          <>
            {/* Chuck／鴨子：金黃三角飛鏢／羽毛箭 */}
            <mesh rotation={[0, 0, -Math.PI / 2]}><coneGeometry args={[r * 0.65, r * 2.0, 4]} /><meshStandardMaterial color="#facc15" emissive="#f97316" emissiveIntensity={0.5} /></mesh>
          </>
        ) : charId === 'suzuka' ? (
          <>
            {/* 賽馬娘：疾風馬蹄光環 */}
            <mesh rotation={[0, Math.PI / 2, 0]}><torusGeometry args={[r * 0.9, r * 0.18, 8, 16, Math.PI * 1.4]} /><meshBasicMaterial color={p.color} /></mesh>
          </>
        ) : charId === 'anis' ? (
          <>
            {/* 阿妮絲：橘白蘇打榴彈罐 */}
            <mesh rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[r * 0.55, r * 0.55, r * 1.3, 12]} /><meshStandardMaterial color="#fb923c" emissive="#f97316" emissiveIntensity={0.5} /></mesh>
            <mesh rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[r * 0.58, r * 0.58, r * 0.3, 12]} /><meshBasicMaterial color="#ffffff" /></mesh>
          </>
        ) : charId === 'vaus' || charId === 'paddle' || charId === 'ufo' ? (
          <>
            {/* 街機機體：方塊像素光球／外星雷射 */}
            <mesh><boxGeometry args={[r * 1.4, r * 1.4, r * 1.4]} /><meshStandardMaterial color={p.color} emissive={p.color} emissiveIntensity={0.85} /></mesh>
          </>
        ) : charId === 'mino' ? (
          <>
            {/* 米諾：3D L 型俄羅斯方塊飛彈 */}
            <mesh position={[0, 0, 0]}><boxGeometry args={[r * 1.1, r * 1.1, r * 1.1]} /><meshStandardMaterial color="#a855f7" emissive="#7c3aed" emissiveIntensity={0.6} /></mesh>
            <mesh position={[-r * 1.05, r * 0.9, 0]}><boxGeometry args={[r * 1.0, r * 1.0, r * 1.0]} /><meshStandardMaterial color="#22d3ee" emissive="#06b6d4" emissiveIntensity={0.6} /></mesh>
          </>
        ) : charId === 'blackbomber' ? (
          <>
            {/* 黑炸彈人：黑球炸彈＋粉紅導火線 */}
            <mesh><sphereGeometry args={[r * 0.95, 12, 12]} /><meshStandardMaterial color="#18181b" /></mesh>
            <mesh position={[0, r * 0.95, 0]}><sphereGeometry args={[r * 0.35, 8, 8]} /><meshBasicMaterial color="#ec4899" /></mesh>
          </>
        ) : charId === 'viper' ? (
          <>
            {/* 毒蛇：霓虹雙毒牙光刺 */}
            <mesh position={[0, r * 0.3, 0]} rotation={[0, 0, -Math.PI / 2]}><coneGeometry args={[r * 0.3, r * 1.8, 6]} /><meshBasicMaterial color="#a3e635" /></mesh>
            <mesh position={[0, -r * 0.3, 0]} rotation={[0, 0, -Math.PI / 2]}><coneGeometry args={[r * 0.3, r * 1.8, 6]} /><meshBasicMaterial color="#84cc16" /></mesh>
          </>
        ) : charId === 'ladyfrog' || charId === 'omnelle' || charId === 'rintaro' ? (
          <>
            {/* 粉紅水泡／糖果／花瓣爆彈 */}
            <mesh><sphereGeometry args={[r * 0.9, 14, 14]} /><meshStandardMaterial color="#f472b6" emissive="#ec4899" emissiveIntensity={0.45} transparent opacity={0.88} /></mesh>
            <mesh><torusGeometry args={[r * 1.05, r * 0.1, 8, 18]} /><meshBasicMaterial color="#fde047" /></mesh>
          </>
        ) : charId === 'hakuri' ? (
          <>
            {/* 威葬／風渦雙重共鳴光環 */}
            <mesh rotation={[0, Math.PI / 2, 0]}><torusGeometry args={[r * 0.95, r * 0.16, 8, 20]} /><meshBasicMaterial color={p.color} /></mesh>
            <mesh><sphereGeometry args={[r * 0.55, 10, 10]} /><meshBasicMaterial color="#ffffff" /></mesh>
          </>
        ) : skillId === 'raloud.s1' ? (
          <>
            <mesh rotation={[Math.PI / 2, 0, 0]}><cylinderGeometry args={[r * 1.0, r * 1.0, r * 0.25, 28]} /><meshStandardMaterial color="#a8a29e" roughness={0.9} /></mesh>
            <mesh><torusGeometry args={[r * 0.97, r * 0.1, 8, 28]} /><meshStandardMaterial color="#78716c" /></mesh>
            {[0, 1, 2, 3, 4, 5].map((i) => <mesh key={i} position={[0, 0, r * 0.14]} rotation={[0, 0, (i / 6) * Math.PI]}><boxGeometry args={[r * 1.9, r * 0.08, r * 0.05]} /><meshStandardMaterial color="#57534e" /></mesh>)}
            <mesh position={[-r * 1.8, r * 0.3, 0]} rotation={[0, 0, 0.3]}><cylinderGeometry args={[0.02, 0.02, r * 3, 5]} /><meshBasicMaterial color="#d6d3d1" /></mesh>
          </>
        ) : skillId === 'desscaras.side' ? (
          <>
            {/* 綱龍龍頭：蓬鬆鬃毛、尖吻，身後拖著長長的注連繩 */}
            <mesh><sphereGeometry args={[r * 0.9, 12, 10]} /><meshStandardMaterial color="#fafaf9" /></mesh>
            <mesh position={[r * 1.0, -r * 0.1, 0]} rotation={[0, 0, -Math.PI / 2]}><coneGeometry args={[r * 0.45, r * 1.2, 8]} /><meshStandardMaterial color="#e7e5e4" /></mesh>
            {[0, 1, 2, 3, 4].map((i) => (
              <mesh key={i} position={[-r * 0.1 - i * r * 0.18, r * 0.8, (i - 2) * r * 0.2]} rotation={[0, 0, 0.7 + i * 0.05]}><coneGeometry args={[r * 0.16, r * 0.9, 4]} /><meshStandardMaterial color="#d6d3d1" /></mesh>
            ))}
            <mesh position={[r * 0.6, r * 0.3, r * 0.4]}><torusGeometry args={[r * 0.18, r * 0.05, 6, 12]} /><meshBasicMaterial color="#1c1917" /></mesh>
            <mesh position={[r * 0.6, r * 0.3, -r * 0.4]}><torusGeometry args={[r * 0.18, r * 0.05, 6, 12]} /><meshBasicMaterial color="#1c1917" /></mesh>
            <mesh position={[r * 0.5, -r * 0.75, 0]}><boxGeometry args={[r * 0.18, r * 0.8, r * 0.4]} /><meshBasicMaterial color="#ffffff" /></mesh>
          </>
        ) : charId === 'desscaras' || charId === 'miramira' ? (
          <>
            {/* 深淵／沉降魔法：雙色魔導法球 */}
            <mesh><sphereGeometry args={[r * 0.85, 12, 12]} /><meshStandardMaterial color={charId === 'desscaras' ? '#09090b' : '#14b8a6'} emissive={p.color} emissiveIntensity={0.75} /></mesh>
            <mesh rotation={[Math.PI / 3, 0, 0]}><torusGeometry args={[r * 1.15, r * 0.12, 8, 18]} /><meshBasicMaterial color={charId === 'desscaras' ? '#fde047' : '#a855f7'} /></mesh>
          </>
        ) : charId === 'hibari' ? (
          <>
            {/* 忍者：旋轉十字手裏劍 */}
            <mesh><boxGeometry args={[r * 2.1, r * 0.35, r * 0.16]} /><meshStandardMaterial color="#cbd5e1" metalness={0.8} roughness={0.2} /></mesh>
            <mesh><boxGeometry args={[r * 0.35, r * 2.1, r * 0.16]} /><meshStandardMaterial color="#cbd5e1" metalness={0.8} roughness={0.2} /></mesh>
          </>
        ) : charId === 'hajime' ? (
          <>
            {/* 久我山元：白底紅線棒球直球 */}
            <mesh><sphereGeometry args={[r * 0.85, 14, 14]} /><meshStandardMaterial color="#ffffff" /></mesh>
            <mesh rotation={[0.4, 0.4, 0]}><torusGeometry args={[r * 0.86, r * 0.08, 6, 18]} /><meshBasicMaterial color="#ef4444" /></mesh>
          </>
        ) : charId === 'umi' ? (
          <>
            {/* 青木海：3D 便當盒炸彈 */}
            <mesh><boxGeometry args={[r * 1.5, r * 0.9, r * 1.2]} /><meshStandardMaterial color="#d97706" /></mesh>
            <mesh><boxGeometry args={[r * 1.55, r * 0.25, r * 1.25]} /><meshBasicMaterial color="#ef4444" /></mesh>
          </>
        ) : charId === 'doh' ? (
          <>
            {/* 多夫：浮空摩艾巨岩磚塊 */}
            <mesh><boxGeometry args={[r * 1.3, r * 1.8, r * 1.1]} /><meshStandardMaterial color="#92400e" emissive="#a855f7" emissiveIntensity={0.4} /></mesh>
          </>
        ) : charId === 'josuke' ? (
          <>
            {/* 東方仗助：瘋狂鑽石修復碎石 */}
            <mesh><dodecahedronGeometry args={[r * 0.95, 0]} /><meshStandardMaterial color="#f472b6" emissive="#38bdf8" emissiveIntensity={0.65} /></mesh>
            <mesh><torusGeometry args={[r * 1.1, 0.1, 8, 18]} /><meshBasicMaterial color="#ec4899" transparent opacity={0.85} blending={ADD} depthWrite={false} /></mesh>
          </>
        ) : charId === 'angelo' ? (
          <>
            {/* 片桐安十郎：水項鍊水彈 */}
            <mesh><sphereGeometry args={[r * 0.95, 14, 12]} /><meshStandardMaterial color="#06b6d4" emissive="#22d3ee" emissiveIntensity={0.85} transparent opacity={0.88} /></mesh>
            <mesh><torusGeometry args={[r * 1.12, 0.1, 8, 20]} /><meshBasicMaterial color="#67e8f9" transparent opacity={0.8} blending={ADD} depthWrite={false} /></mesh>
          </>
        ) : charId === 'samura' ? (
          <>
            {/* 座村清市：飛宗黑金鴉羽斬波 */}
            <mesh rotation={[0, 0, Math.PI / 4]}><boxGeometry args={[r * 2.1, r * 0.42, r * 0.16]} /><meshStandardMaterial color="#0f172a" emissive="#f59e0b" emissiveIntensity={1.1} /></mesh>
            <mesh><torusGeometry args={[r * 1.05, 0.08, 8, 20]} /><meshBasicMaterial color="#fbbf24" transparent opacity={0.85} blending={ADD} depthWrite={false} /></mesh>
          </>
        ) : charId === 'sojo' ? (
          <>
            {/* 雙城嚴一：刳雲「鳴」雷電斬波 */}
            <mesh rotation={[0, 0, Math.PI / 6]}><boxGeometry args={[r * 2.2, r * 0.36, r * 0.2]} /><meshStandardMaterial color="#e0f2fe" emissive="#38bdf8" emissiveIntensity={1.4} /></mesh>
            <mesh><torusGeometry args={[r * 1.1, 0.09, 8, 18]} /><meshBasicMaterial color="#38bdf8" transparent opacity={0.9} blending={ADD} depthWrite={false} /></mesh>
          </>
        ) : charId === 'duo' ? (
          <>
            {/* Duolingo 貓頭鷹：綠色通知炸彈 */}
            <mesh><sphereGeometry args={[r * 0.95, 14, 12]} /><meshStandardMaterial color="#58cc02" emissive="#89e219" emissiveIntensity={0.8} /></mesh>
            <mesh position={[0, r * 0.5, r * 0.45]}><sphereGeometry args={[r * 0.36, 10, 10]} /><meshBasicMaterial color="#ef4444" /></mesh>
          </>
        ) : charId === 'rayman' ? (
          <>
            {/* Rayman：白手套飛拳 */}
            <mesh><sphereGeometry args={[r * 0.92, 14, 12]} /><meshStandardMaterial color="#f8fafc" roughness={0.35} /></mesh>
            <mesh><torusGeometry args={[r * 1.1, r * 0.14, 8, 18]} /><meshBasicMaterial color="#f59e0b" transparent opacity={0.85} blending={ADD} depthWrite={false} /></mesh>
          </>
        ) : charId === 'miku' ? (
          skillId === 'miku.down' ? (
            <>
              {/* 初音愛心地雷 */}
              <mesh position={[-r * 0.36, r * 0.2, 0]}><sphereGeometry args={[r * 0.46, 10, 10]} /><meshStandardMaterial color="#f472b6" emissive="#ec4899" emissiveIntensity={0.8} /></mesh>
              <mesh position={[r * 0.36, r * 0.2, 0]}><sphereGeometry args={[r * 0.46, 10, 10]} /><meshStandardMaterial color="#f472b6" emissive="#ec4899" emissiveIntensity={0.8} /></mesh>
              <mesh position={[0, -r * 0.28, 0]} rotation={[0, 0, Math.PI]}><coneGeometry args={[r * 0.72, r * 0.85, 8]} /><meshStandardMaterial color="#ec4899" emissive="#db2777" emissiveIntensity={0.8} /></mesh>
            </>
          ) : (
            <>
              {/* 初音未來：大蔥彈／青音符 */}
              <mesh position={[-r * 0.35, 0, 0]} rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[r * 0.28, r * 0.3, r * 1.1, 8]} /><meshStandardMaterial color="#f8fafc" /></mesh>
              <mesh position={[r * 0.45, 0, 0]} rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[r * 0.24, r * 0.28, r * 1.1, 8]} /><meshStandardMaterial color="#22c55e" /></mesh>
              <mesh><torusGeometry args={[r * 1.1, r * 0.1, 8, 18]} /><meshBasicMaterial color="#39c5bb" transparent opacity={0.8} blending={ADD} depthWrite={false} /></mesh>
            </>
          )
        ) : charId === 'teto' ? (
          skillId === 'teto.down' ? (
            <>
              {/* 重音：0401 愚人節假炸彈 */}
              <mesh><sphereGeometry args={[r * 0.9, 12, 12]} /><meshStandardMaterial color="#7f1d1d" roughness={0.4} /></mesh>
              <mesh position={[0, r * 0.95, 0]}><sphereGeometry args={[r * 0.26, 8, 8]} /><meshBasicMaterial color="#fde047" /></mesh>
            </>
          ) : (
            <>
              {/* 重音テト：金褐法國麵包 */}
              <mesh rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[r * 0.36, r * 0.36, r * 2.2, 10]} /><meshStandardMaterial color="#d97706" roughness={0.6} /></mesh>
              <mesh><torusGeometry args={[r * 1.15, r * 0.1, 8, 18]} /><meshBasicMaterial color="#ef4444" transparent opacity={0.8} blending={ADD} depthWrite={false} /></mesh>
            </>
          )
        ) : charId === 'kikuri' ? (
          <>
            {/* 廣井菊里：清酒瓶 */}
            <mesh><cylinderGeometry args={[r * 0.45, r * 0.48, r * 1.6, 10]} /><meshStandardMaterial color="#b45309" /></mesh>
            <mesh position={[0, r * 0.95, 0]}><cylinderGeometry args={[r * 0.18, r * 0.32, r * 0.45, 8]} /><meshStandardMaterial color="#d97706" /></mesh>
            <mesh><cylinderGeometry args={[r * 0.47, r * 0.47, r * 0.55, 10]} /><meshBasicMaterial color="#f8fafc" /></mesh>
          </>
        ) : charId === 'bocchi' || charId === 'nijika' || charId === 'ryo' || charId === 'kita' || charId === 'tomori' ? (
          <>
            {/* 結束樂隊＋高松燈：3D 八分音符 */}
            <mesh position={[-r * 0.25, -r * 0.35, 0]} scale={[1.25, 0.9, 0.7]}><sphereGeometry args={[r * 0.45, 10, 10]} /><meshStandardMaterial color={p.color} emissive={p.color} emissiveIntensity={0.9} /></mesh>
            <mesh position={[r * 0.15, r * 0.18, 0]}><boxGeometry args={[r * 0.22, r * 1.35, r * 0.22]} /><meshStandardMaterial color={p.color} emissive={p.color} emissiveIntensity={0.85} /></mesh>
            <mesh position={[r * 0.48, r * 0.65, 0]} rotation={[0, 0, -0.5]}><boxGeometry args={[r * 0.75, r * 0.28, r * 0.2]} /><meshStandardMaterial color="#ffffff" emissive={p.color} emissiveIntensity={0.8} /></mesh>
          </>
        ) : charId === 'anon' ? (
          <>
            {/* 愛音：發光按讚愛心 */}
            <mesh position={[-r * 0.35, r * 0.2, 0]}><sphereGeometry args={[r * 0.44, 10, 10]} /><meshStandardMaterial color="#ff8899" emissive="#ec4899" emissiveIntensity={0.9} /></mesh>
            <mesh position={[r * 0.35, r * 0.2, 0]}><sphereGeometry args={[r * 0.44, 10, 10]} /><meshStandardMaterial color="#ff8899" emissive="#ec4899" emissiveIntensity={0.9} /></mesh>
            <mesh position={[0, -r * 0.28, 0]} rotation={[0, 0, Math.PI]}><coneGeometry args={[r * 0.68, r * 0.8, 8]} /><meshStandardMaterial color="#ff8899" emissive="#db2777" emissiveIntensity={0.9} /></mesh>
          </>
        ) : charId === 'rana' ? (
          <>
            {/* 要樂奈：三道翠綠貓爪痕 */}
            {[-r * 0.45, 0, r * 0.45].map((y, idx) => (
              <mesh key={idx} position={[0, y, 0]}><boxGeometry args={[r * 2.0, r * 0.2, r * 0.18]} /><meshStandardMaterial color="#77dd77" emissive="#22c55e" emissiveIntensity={1.1} /></mesh>
            ))}
          </>
        ) : charId === 'soyo' || charId === 'umiri' ? (
          <>
            {/* 爽世／海鈴：重低音雙層音波環 */}
            <mesh><torusGeometry args={[r * 0.95, r * 0.16, 8, 22]} /><meshBasicMaterial color={p.color} /></mesh>
            <mesh><torusGeometry args={[r * 0.55, r * 0.12, 8, 18]} /><meshBasicMaterial color="#ffffff" /></mesh>
            {charId === 'umiri' && <mesh><octahedronGeometry args={[r * 0.4, 0]} /><meshStandardMaterial color="#ef4444" emissive="#dc2626" emissiveIntensity={1.2} /></mesh>}
          </>
        ) : charId === 'taki' ? (
          <>
            {/* 立希：交叉雙鼓棒 */}
            <mesh rotation={[0, 0, 0.7]}><cylinderGeometry args={[r * 0.14, r * 0.16, r * 2.2, 8]} /><meshStandardMaterial color="#7777aa" emissive="#a5a5d6" emissiveIntensity={0.5} /></mesh>
            <mesh rotation={[0, 0, -0.7]}><cylinderGeometry args={[r * 0.14, r * 0.16, r * 2.2, 8]} /><meshStandardMaterial color="#e2e8f0" /></mesh>
          </>
        ) : charId === 'uika' ? (
          <>
            {/* 初華：金黃萬壽菊 */}
            <mesh><sphereGeometry args={[r * 0.45, 10, 10]} /><meshStandardMaterial color="#92400e" /></mesh>
            {[0, 1, 2, 3, 4, 5].map((i) => {
              const a = (i / 6) * Math.PI * 2
              return <mesh key={i} position={[Math.cos(a) * r * 0.72, Math.sin(a) * r * 0.72, 0]}><sphereGeometry args={[r * 0.36, 8, 8]} /><meshStandardMaterial color="#fbbf24" emissive="#f59e0b" emissiveIntensity={0.6} /></mesh>
            })}
          </>
        ) : charId === 'mutsumi' ? (
          <>
            {/* 若葉睦：青白雛菊 */}
            <mesh><sphereGeometry args={[r * 0.42, 10, 10]} /><meshStandardMaterial color="#facc15" /></mesh>
            {[0, 1, 2, 3, 4, 5].map((i) => {
              const a = (i / 6) * Math.PI * 2
              return <mesh key={i} position={[Math.cos(a) * r * 0.74, Math.sin(a) * r * 0.74, 0]}><sphereGeometry args={[r * 0.34, 8, 8]} /><meshStandardMaterial color="#d9f99d" emissive="#86efac" emissiveIntensity={0.55} /></mesh>
            })}
          </>
        ) : charId === 'nyamu' ? (
          <>
            {/* 若麥：粉紅美妝粉餅盒 */}
            <mesh rotation={[Math.PI / 2, 0, 0]}><cylinderGeometry args={[r * 0.9, r * 0.9, r * 0.36, 16]} /><meshStandardMaterial color="#f472b6" emissive="#db2777" emissiveIntensity={0.6} /></mesh>
            <mesh><torusGeometry args={[r * 1.05, r * 0.1, 8, 18]} /><meshBasicMaterial color="#fde047" transparent opacity={0.8} blending={ADD} depthWrite={false} /></mesh>
          </>
        ) : charId === 'sakiko' ? (
          <>
            {/* 祥子：黑白鋼琴和弦波 */}
            <mesh><boxGeometry args={[r * 1.8, r * 1.1, r * 0.32]} /><meshStandardMaterial color="#f8fafc" emissive="#7799cc" emissiveIntensity={0.55} /></mesh>
            {[-r * 0.36, r * 0.36].map((x, i) => (
              <mesh key={i} position={[x, r * 0.18, r * 0.18]}><boxGeometry args={[r * 0.34, r * 0.65, r * 0.2]} /><meshStandardMaterial color="#0f172a" /></mesh>
            ))}
          </>
        ) : charId === 'maomao' ? (
          <>
            {/* 猫猫：淬毒銀針 */}
            <mesh rotation={[0, 0, -Math.PI / 2]}><coneGeometry args={[r * 0.32, r * 2.2, 6]} /><meshStandardMaterial color="#e2e8f0" emissive="#a3e635" emissiveIntensity={0.95} /></mesh>
          </>
        ) : charId === 'jinshi' ? (
          <>
            {/* 壬氏：傾國花瓣月牙波 */}
            <mesh rotation={[0, 0, -Math.PI / 2]}><torusGeometry args={[r * 0.95, r * 0.2, 8, 16, Math.PI]} /><meshStandardMaterial color="#fda4af" emissive="#fbbf24" emissiveIntensity={0.9} /></mesh>
          </>
        ) : charId === 'kiyoka' ? (
          p.color === '#f97316' ? (
            <>
              {/* 清霞：火之異能火球 */}
              <mesh><sphereGeometry args={[r * 0.9, 12, 12]} /><meshStandardMaterial color="#f97316" emissive="#ef4444" emissiveIntensity={1.2} /></mesh>
              <mesh><torusGeometry args={[r * 1.15, r * 0.1, 8, 18]} /><meshBasicMaterial color="#fde047" transparent opacity={0.85} blending={ADD} depthWrite={false} /></mesh>
            </>
          ) : (
            <>
              {/* 清霞：雷之異能藍電長槍 */}
              <mesh rotation={[0, 0, -Math.PI / 2]}><coneGeometry args={[r * 0.36, r * 2.4, 6]} /><meshStandardMaterial color="#93c5fd" emissive="#60a5fa" emissiveIntensity={1.4} /></mesh>
            </>
          )
        ) : charId === 'miyo' ? (
          <>
            {/* 美世：夢境絲線球 */}
            <mesh><sphereGeometry args={[r * 0.78, 12, 12]} /><meshStandardMaterial color="#f9a8d4" emissive="#c4b5fd" emissiveIntensity={0.8} /></mesh>
            <mesh rotation={[0.6, 0.5, 0]}><torusGeometry args={[r * 1.1, r * 0.09, 6, 18]} /><meshBasicMaterial color="#c4b5fd" /></mesh>
            <mesh rotation={[-0.6, -0.5, 0]}><torusGeometry args={[r * 1.1, r * 0.09, 6, 18]} /><meshBasicMaterial color="#f9a8d4" /></mesh>
          </>
        ) : charId === 'raiden' ? (
          <>
            {/* 雷電將軍：夢想一心紫電月牙 */}
            <mesh rotation={[0, 0, -Math.PI / 2]}><torusGeometry args={[r * 1.0, r * 0.22, 8, 18, Math.PI]} /><meshStandardMaterial color="#e9d5ff" emissive="#a855f7" emissiveIntensity={1.4} /></mesh>
          </>
        ) : charId === 'acheron' ? (
          <>
            {/* 黃泉：赤黑殘夢雙重斬波 */}
            <mesh rotation={[0, 0, Math.PI / 5]}><boxGeometry args={[r * 2.2, r * 0.34, r * 0.14]} /><meshStandardMaterial color="#09090b" emissive="#e11d48" emissiveIntensity={1.2} /></mesh>
            <mesh rotation={[0, 0, -Math.PI / 5]}><boxGeometry args={[r * 2.2, r * 0.28, r * 0.14]} /><meshStandardMaterial color="#e11d48" emissive="#be123c" emissiveIntensity={1.3} /></mesh>
          </>
        ) : charId === 'wheelchair' ? (
          <>
            {/* 輪椅人：旋轉銀色輪椅輪胎 */}
            <mesh><torusGeometry args={[r * 0.88, r * 0.18, 8, 20]} /><meshStandardMaterial color="#475569" metalness={0.6} /></mesh>
            <mesh><torusGeometry args={[r * 0.66, r * 0.07, 6, 18]} /><meshStandardMaterial color="#cbd5e1" /></mesh>
            <mesh><boxGeometry args={[r * 1.5, r * 0.1, r * 0.1]} /><meshStandardMaterial color="#94a3b8" /></mesh>
            <mesh><boxGeometry args={[r * 0.1, r * 1.5, r * 0.1]} /><meshStandardMaterial color="#94a3b8" /></mesh>
          </>
        ) : charId === 'segway' ? (
          <>
            {/* 賽格威：皮革公事包 */}
            <mesh><boxGeometry args={[r * 1.7, r * 1.3, r * 0.6]} /><meshStandardMaterial color="#92400e" roughness={0.65} /></mesh>
            <mesh position={[0, r * 0.72, 0]}><torusGeometry args={[r * 0.25, r * 0.07, 6, 12, Math.PI]} /><meshStandardMaterial color="#451a03" /></mesh>
            <mesh position={[0, 0, r * 0.32]}><boxGeometry args={[r * 0.26, r * 0.26, r * 0.08]} /><meshStandardMaterial color="#facc15" /></mesh>
          </>
        ) : charId === 'dad' ? (
          <>
            {/* 不負責任的老爸：被丟出去的小兒子 */}
            <mesh position={[0, -r * 0.15, 0]}><boxGeometry args={[r * 0.9, r * 1.0, r * 0.75]} /><meshStandardMaterial color="#facc15" /></mesh>
            <mesh position={[0, r * 0.65, 0]}><sphereGeometry args={[r * 0.5, 10, 10]} /><meshStandardMaterial color="#f5c58b" /></mesh>
            <mesh position={[0, -r * 0.75, 0]}><boxGeometry args={[r * 0.85, r * 0.4, r * 0.7]} /><meshStandardMaterial color="#2563eb" /></mesh>
          </>
        ) : charId === 'chatgpt' ? (
          <>
            {/* ChatGPT：Token 六角稜鏡 */}
            <mesh rotation={[Math.PI / 2, 0, 0]}><cylinderGeometry args={[r * 0.9, r * 0.9, r * 0.7, 6]} /><meshStandardMaterial color="#18181b" emissive="#fafafa" emissiveIntensity={0.4} /></mesh>
            <mesh rotation={[Math.PI / 2, 0, 0]}><cylinderGeometry args={[r * 1.02, r * 1.02, r * 0.76, 6]} /><meshBasicMaterial color="#ffffff" wireframe /></mesh>
          </>
        ) : charId === 'claude' ? (
          <>
            {/* Claude：溫暖星芒光束核 */}
            <mesh><octahedronGeometry args={[r * 0.9, 0]} /><meshStandardMaterial color="#d97757" emissive="#fb923c" emissiveIntensity={1.1} /></mesh>
            <mesh rotation={[0, 0, Math.PI / 4]}><octahedronGeometry args={[r * 0.9, 0]} /><meshStandardMaterial color="#fde8d8" emissive="#d97757" emissiveIntensity={0.9} /></mesh>
          </>
        ) : charId === 'gemini' ? (
          <>
            {/* Gemini：雙子藍紫星芒 */}
            <mesh scale={[1.2, 0.55, 0.55]}><octahedronGeometry args={[r * 1.05, 0]} /><meshStandardMaterial color="#4285f4" emissive="#a78bfa" emissiveIntensity={1.2} /></mesh>
            <mesh scale={[0.55, 1.2, 0.55]}><octahedronGeometry args={[r * 1.05, 0]} /><meshStandardMaterial color="#a78bfa" emissive="#60a5fa" emissiveIntensity={1.2} /></mesh>
          </>
        ) : charId === 'grok' ? (
          <>
            {/* Grok：黑白電漿環刃 */}
            <mesh><torusGeometry args={[r * 0.9, r * 0.16, 8, 20]} /><meshBasicMaterial color="#ffffff" /></mesh>
            <mesh rotation={[0, 0, 0.8]}><boxGeometry args={[r * 2.2, r * 0.24, r * 0.12]} /><meshBasicMaterial color="#e5e7eb" /></mesh>
          </>
        ) : (
          <>
            <mesh><octahedronGeometry args={[r * 0.85, 0]} /><meshBasicMaterial color="#ffffff" /></mesh>
            <mesh><torusGeometry args={[r * 1.0, r * 0.12, 8, 20]} /><meshBasicMaterial color={p.color} transparent opacity={0.75} blending={ADD} depthWrite={false} /></mesh>
          </>
        )}
      </group>
    </group>
  )
}
export function Projectiles() {
  useGameStore((s) => s.projVersion)
  return <>{runtime.projectiles.map((p) => <ProjectileView key={p.id} p={p} />)}</>
}

function PeelView({ z }: { z: Zone }) {
  const g = useRef<THREE.Group>(null)
  useFrame(() => { if (g.current) { const fade = Math.min(1, z.ttlMs / 500); g.current.scale.setScalar(0.6 + 0.4 * fade + 0.04 * Math.sin(performance.now() / 150)) } })
  return (
    <group ref={g} position={[z.pos[0], z.pos[1] + 0.08, 0]}>
      {/* 香蕉皮：三片翻開的黃色皮瓣＋中心的香蕉芯與褐色蒂 */}
      {[0, 1, 2].map((i) => (
        <mesh key={i} rotation={[0, (i - 1) * 0.5, (i - 1) * 0.45]} position={[(i - 1) * 0.3, 0.02, 0]} scale={[1, 0.28, 0.6]}>
          <sphereGeometry args={[0.32, 10, 8]} /><meshStandardMaterial color="#fde047" roughness={0.5} />
        </mesh>
      ))}
      <mesh position={[0, 0.1, 0]} scale={[1.4, 0.5, 0.7]}><sphereGeometry args={[0.18, 10, 8]} /><meshStandardMaterial color="#fef9c3" /></mesh>
      <mesh position={[0.34, 0.12, 0]} rotation={[0, 0, 0.5]}><cylinderGeometry args={[0.03, 0.045, 0.2, 6]} /><meshStandardMaterial color="#78350f" /></mesh>
      <mesh position={[0, 0.01, 0]} rotation={[-Math.PI / 2, 0, 0]}><ringGeometry args={[0.55, 0.7, 20]} /><meshBasicMaterial color="#fde047" transparent opacity={0.35} /></mesh>
    </group>
  )
}
function ZoneView({ z }: { z: Zone }) {
  if (z.peel) return <PeelView z={z} />
  const g = useRef<THREE.Group>(null)
  const disc = useRef<THREE.MeshBasicMaterial>(null)
  const ring = useRef<THREE.Mesh>(null)
  const charId = useGameStore.getState().selection[z.owner]
  const sides = charId === 'reimu' ? 8 : charId === 'snake' ? 4 : 6
  useFrame((_, dt) => {
    const fade = Math.min(1, z.ttlMs / 300, (z.durationMs - z.ttlMs) / 150 + 0.01)
    if (disc.current) disc.current.opacity = 0.24 * fade
    if (ring.current) ring.current.rotation.z += dt * (charId === 'reimu' ? 2.2 : 1.5)
    g.current?.scale.setScalar(0.92 + 0.08 * Math.sin(performance.now() / 200))
  })
  const hakuriZone = useGameStore.getState().selection[z.owner] === 'hakuri' ? (z.color === '#65a30d' ? 'web' : z.color === '#f472b6' ? 'sake' : null) : null
  return (
    <group position={z.pos} rotation={[-Math.PI / 2, 0, 0]}>
      {hakuriZone === 'web' && ( // 勾罪「蛛」：蛛網（放射絲線＋同心圈）
        <group position={[0, 0, 0.03]}>
          {Array.from({ length: 8 }, (_, i) => <mesh key={i} rotation={[0, 0, (i / 8) * Math.PI]}><boxGeometry args={[z.radius * 2, 0.04, 0.02]} /><meshBasicMaterial color="#d9f99d" transparent opacity={0.8} blending={ADD} depthWrite={false} /></mesh>)}
          {[0.3, 0.55, 0.8].map((k) => <mesh key={k}><ringGeometry args={[z.radius * k - 0.03, z.radius * k + 0.03, 8]} /><meshBasicMaterial color="#d9f99d" transparent opacity={0.75} blending={ADD} depthWrite={false} /></mesh>)}
          <mesh position={[0, 0, 0.1]}><sphereGeometry args={[0.28, 10, 10]} /><meshStandardMaterial color="#1a2e05" emissive="#65a30d" emissiveIntensity={0.6} /></mesh>
        </group>
      )}
      {hakuriZone === 'sake' && ( // 酌搖「宴」：酒氣漩渦（酒杯圈＋飄散的酒滴）
        <group position={[0, 0, 0.03]}>
          {[0.35, 0.6, 0.85].map((k, i) => <mesh key={k} rotation={[0, 0, i]}><ringGeometry args={[z.radius * k - 0.05, z.radius * k + 0.05, 24, 1, 0, Math.PI * 1.4]} /><meshBasicMaterial color={i % 2 ? '#fbcfe8' : '#f472b6'} transparent opacity={0.8} blending={ADD} depthWrite={false} side={THREE.DoubleSide} /></mesh>)}
          {Array.from({ length: 6 }, (_, i) => { const a = (i / 6) * Math.PI * 2; return <mesh key={i} position={[Math.cos(a) * z.radius * 0.6, Math.sin(a) * z.radius * 0.6, 0.15]}><cylinderGeometry args={[0.22, 0.14, 0.2, 10]} /><meshStandardMaterial color="#fde68a" emissive="#f472b6" emissiveIntensity={0.7} /></mesh> })}
        </group>
      )}
      <group ref={g}>
        <mesh><circleGeometry args={[z.radius, 48]} /><meshBasicMaterial ref={disc} color={z.color} transparent depthWrite={false} blending={ADD} /></mesh>
        <mesh ref={ring}>
          <ringGeometry args={[z.radius * 0.9, z.radius, sides]} />
          <meshBasicMaterial color={z.color} transparent opacity={0.85} side={THREE.DoubleSide} blending={ADD} depthWrite={false} />
        </mesh>
        <mesh><ringGeometry args={[z.radius * 0.45, z.radius * 0.5, charId === 'reimu' ? 8 : 32]} /><meshBasicMaterial color={charId === 'reimu' ? '#ffffff' : z.color} transparent opacity={0.55} blending={ADD} depthWrite={false} /></mesh>
      </group>
    </group>
  )
}
export function Zones() {
  useGameStore((s) => s.zoneVersion)
  return <>{runtime.zones.map((z) => <ZoneView key={z.id} z={z} />)}</>
}

function LoongDragonMesh({ scale = 1 }: { scale?: number }) {
  return (
    <group scale={scale}>
      {/* 鳴潮 今汐・歲主「角」3D 白金神龍：龍首＋雙角＋金鬚＋蜿蜒龍身＋龍珠 */}
      <mesh position={[1.15, 0.35, 0]}><boxGeometry args={[0.95, 0.55, 0.6]} /><meshStandardMaterial color="#f8fafc" emissive="#fde047" emissiveIntensity={0.45} /></mesh>
      <mesh position={[1.7, 0.3, 0]}><boxGeometry args={[0.45, 0.32, 0.44]} /><meshStandardMaterial color="#fef08a" emissive="#eab308" emissiveIntensity={0.5} /></mesh>
      <mesh position={[1.35, 0.48, 0.32]}><sphereGeometry args={[0.09, 8, 8]} /><meshBasicMaterial color="#38bdf8" /></mesh>
      <mesh position={[1.35, 0.48, -0.32]}><sphereGeometry args={[0.09, 8, 8]} /><meshBasicMaterial color="#38bdf8" /></mesh>
      <mesh position={[0.95, 0.92, 0.22]} rotation={[0, 0, 0.35]}><coneGeometry args={[0.1, 0.75, 5]} /><meshStandardMaterial color="#fde047" emissive="#eab308" emissiveIntensity={0.6} /></mesh>
      <mesh position={[0.95, 0.92, -0.22]} rotation={[0, 0, 0.35]}><coneGeometry args={[0.1, 0.75, 5]} /><meshStandardMaterial color="#fde047" emissive="#eab308" emissiveIntensity={0.6} /></mesh>
      {[0.4, -0.25, -0.9, -1.55, -2.15].map((sx, idx) => (
        <mesh key={idx} position={[sx, Math.sin(idx * 1.1) * 0.32, 0]}>
          <sphereGeometry args={[0.42 - idx * 0.05, 10, 10]} />
          <meshStandardMaterial color={idx % 2 === 0 ? '#f8fafc' : '#fef08a'} emissive="#eab308" emissiveIntensity={0.35} />
        </mesh>
      ))}
      <mesh position={[2.25, 0.45, 0]}><sphereGeometry args={[0.24, 12, 12]} /><meshBasicMaterial color="#fde047" /></mesh>
    </group>
  )
}

/** 刳雲的雲龍：蓬鬆的白雲組成的東洋龍——雲團身軀蜿蜒起伏，龍頭有角、鬚與金色眼睛（面向 +x） */
function CloudDragonMesh() {
  const puffs = useRef<(THREE.Mesh | null)[]>([])
  useFrame(() => {
    const t = performance.now() / 260
    puffs.current.forEach((m, i) => { if (m) m.position.y = Math.sin(t - i * 0.85) * 0.3 })
  })
  const N = 9
  return (
    <group scale={0.9}>
      {Array.from({ length: N }, (_, i) => (
        <mesh key={i} ref={(m) => { puffs.current[i] = m }} position={[-i * 0.36, 0, 0]} scale={1 - i * 0.07}>
          <sphereGeometry args={[0.34, 12, 10]} />
          <meshStandardMaterial color="#f1f5f9" emissive="#bae6fd" emissiveIntensity={0.35} roughness={1} />
        </mesh>
      ))}
      {/* 龍頭 */}
      <mesh position={[0.5, 0.05, 0]} scale={[1.2, 0.85, 0.9]}><sphereGeometry args={[0.36, 14, 12]} /><meshStandardMaterial color="#ffffff" emissive="#bae6fd" emissiveIntensity={0.4} /></mesh>
      <mesh position={[0.9, 0, 0]} rotation={[0, 0, -Math.PI / 2]}><coneGeometry args={[0.2, 0.5, 8]} /><meshStandardMaterial color="#e2e8f0" /></mesh>
      <mesh position={[0.58, 0.18, 0.2]}><sphereGeometry args={[0.055, 8, 8]} /><meshBasicMaterial color="#fde047" /></mesh>
      <mesh position={[0.58, 0.18, -0.2]}><sphereGeometry args={[0.055, 8, 8]} /><meshBasicMaterial color="#fde047" /></mesh>
      {[0.14, -0.14].map((z, i) => (
        <group key={i}>
          <mesh position={[0.32, 0.45, z]} rotation={[0, 0, 0.7]}><coneGeometry args={[0.07, 0.42, 6]} /><meshStandardMaterial color="#cbd5e1" /></mesh>
          <mesh position={[0.95, -0.1, z * 1.6]} rotation={[0, 0, 1.2]}><cylinderGeometry args={[0.015, 0.015, 0.55, 5]} /><meshBasicMaterial color="#e2e8f0" /></mesh>
        </group>
      ))}
    </group>
  )
}

function SummonView({ s }: { s: Summon }) {
  const g = useRef<THREE.Group>(null)
  const spin = useRef<THREE.Group>(null)
  const lastPct = useRef(-1)
  const pctTex = useMemo(() => {
    const canvas = document.createElement('canvas')
    canvas.width = 160
    canvas.height = 64
    const tex = new THREE.CanvasTexture(canvas)
    return { canvas, tex }
  }, [])
  useFrame((_, dt) => {
    const pct = Math.round(s.selfDamage)
    if (pct !== lastPct.current) {
      lastPct.current = pct
      const ctx = pctTex.canvas.getContext('2d')
      if (ctx) {
        ctx.clearRect(0, 0, 160, 64)
        ctx.fillStyle = 'rgba(15, 23, 42, 0.78)'
        ctx.beginPath()
        ctx.roundRect(14, 10, 132, 44, 14)
        ctx.fill()
        ctx.strokeStyle = s.color
        ctx.lineWidth = 3
        ctx.stroke()
        ctx.font = '900 28px system-ui, sans-serif'
        ctx.textAlign = 'center'
        ctx.textBaseline = 'middle'
        ctx.fillStyle = pct >= 140 ? '#ef4444' : pct >= 90 ? '#fb923c' : pct >= 45 ? '#fde047' : '#ffffff'
        ctx.fillText(`${pct}%`, 80, 33)
        pctTex.tex.needsUpdate = true
      }
    }
    if (g.current) {
      const jitter = s.flashMs > 0 ? (Math.random() - 0.5) * 0.14 : 0
      g.current.position.set(s.pos[0] + jitter, s.pos[1] + jitter, s.pos[2])
      const fade = Math.min(1, s.ttlMs / 350, (s.durationMs - s.ttlMs) / 180 + 0.05)
      const pulse = 0.94 + 0.08 * Math.sin(performance.now() / 130 + s.id)
      g.current.scale.setScalar(fade * pulse)
    }
    if (spin.current) {
      if (s.kind === 'loong' || s.kind === 'cloudDragon') {
        const dirX = Math.abs(s.vel[0]) > 0.2 ? Math.sign(s.vel[0]) : 1
        spin.current.rotation.set(0, dirX < 0 ? Math.PI : 0, s.kind === 'loong' ? 0 : s.hitstunMs > 0 ? 0 : Math.sin(performance.now() / 180) * 0.14) // 今汐的龍：不旋轉、不晃，只面向移動方向
      } else {
        spin.current.rotation.y += dt * (s.hitstunMs > 0 ? 12 : 3.8)
        spin.current.rotation.z += dt * (s.hitstunMs > 0 ? 9 : 2.1)
      }
    }
  })
  return (
    <group ref={g} position={s.pos}>
      <sprite position={[0, s.radius + 0.72, 0]} scale={[1.45, 0.58, 1]}>
        <spriteMaterial map={pctTex.tex} transparent depthTest={false} />
      </sprite>
      <group ref={spin}>
        {s.kind === 'drone' ? (
          <>
            <mesh><octahedronGeometry args={[s.radius * 0.72, 0]} /><meshStandardMaterial color={s.color} emissive={s.color} emissiveIntensity={1.2} metalness={0.6} roughness={0.2} /></mesh>
            <mesh position={[-s.radius * 0.65, 0, 0]}><boxGeometry args={[0.12, 0.52, 0.28]} /><meshStandardMaterial color="#e2e8f0" metalness={0.8} roughness={0.2} /></mesh>
            <mesh position={[s.radius * 0.65, 0, 0]}><boxGeometry args={[0.12, 0.52, 0.28]} /><meshStandardMaterial color="#e2e8f0" metalness={0.8} roughness={0.2} /></mesh>
          </>
        ) : s.kind === 'puppet' ? (
          <>
            <mesh><boxGeometry args={[s.radius * 1.15, s.radius * 1.15, s.radius * 1.15]} /><meshStandardMaterial color={s.color} emissive={s.color} emissiveIntensity={0.65} roughness={0.35} /></mesh>
            <mesh position={[-0.14, 0.12, s.radius * 0.58]}><sphereGeometry args={[0.07, 8, 8]} /><meshBasicMaterial color="#ffffff" /></mesh>
            <mesh position={[0.14, 0.12, s.radius * 0.58]}><sphereGeometry args={[0.07, 8, 8]} /><meshBasicMaterial color="#ffffff" /></mesh>
          </>
        ) : s.kind === 'mushroom' ? (
          <>
            {/* 菌茸：蒼白的蘑菇小生物（幫忙打架的召喚物） */}
            <mesh scale={[1, 1.3, 0.95]}><sphereGeometry args={[s.radius * 0.8, 14, 12]} /><meshStandardMaterial color="#f1f5f9" emissive="#86efac" emissiveIntensity={0.25} /></mesh>
            <mesh position={[0, s.radius * 0.85, 0]} scale={[1.5, 0.7, 1.4]}><sphereGeometry args={[s.radius * 0.85, 14, 10, 0, Math.PI * 2, 0, Math.PI / 2]} /><meshStandardMaterial color="#e2e8f0" /></mesh>
            <mesh position={[s.radius * 0.55, s.radius * 0.1, s.radius * 0.3]}><sphereGeometry args={[0.06, 8, 8]} /><meshBasicMaterial color="#1e1b4b" /></mesh>
            <mesh position={[s.radius * 0.55, s.radius * 0.1, -s.radius * 0.3]}><sphereGeometry args={[0.06, 8, 8]} /><meshBasicMaterial color="#1e1b4b" /></mesh>
          </>
        ) : s.kind === 'plush' ? (
          <>
            {/* ちびぬいぐるみ：大頭小身體的月村手毬布偶（青綠長髮、大眼睛、灰色外套） */}
            <mesh position={[0, -s.radius * 0.45, 0]}><sphereGeometry args={[s.radius * 0.5, 12, 10]} /><meshStandardMaterial color="#9ca3af" /></mesh>
            <mesh position={[0, s.radius * 0.18, 0]}><sphereGeometry args={[s.radius * 0.78, 16, 14]} /><meshStandardMaterial color="#fde8d7" /></mesh>
            <mesh position={[0, s.radius * 0.3, -s.radius * 0.1]} scale={[1.05, 0.95, 1]}><sphereGeometry args={[s.radius * 0.82, 16, 12]} /><meshStandardMaterial color="#2f5d5f" /></mesh>
            <mesh position={[-s.radius * 0.3, s.radius * 0.1, s.radius * 0.68]}><sphereGeometry args={[s.radius * 0.17, 10, 10]} /><meshStandardMaterial color="#d9f99d" emissive="#a3e635" emissiveIntensity={0.7} /></mesh>
            <mesh position={[s.radius * 0.3, s.radius * 0.1, s.radius * 0.68]}><sphereGeometry args={[s.radius * 0.17, 10, 10]} /><meshStandardMaterial color="#d9f99d" emissive="#a3e635" emissiveIntensity={0.7} /></mesh>
          </>
        ) : s.kind === 'cloudDragon' ? (
          <CloudDragonMesh />
        ) : s.kind === 'loong' ? (
          <LoongDragonMesh scale={0.72} />
        ) : (
          <>
            <mesh><sphereGeometry args={[s.radius * 0.62, 16, 12]} /><meshStandardMaterial color="#ffffff" emissive={s.color} emissiveIntensity={1.5} /></mesh>
            <mesh rotation={[Math.PI / 2, 0, 0]}><torusGeometry args={[s.radius * 0.98, 0.05, 8, 24]} /><meshBasicMaterial color={s.color} blending={ADD} transparent opacity={0.85} /></mesh>
          </>
        )}
      </group>
      {s.kind !== 'loong' && s.kind !== 'cloudDragon' && (
        <mesh><sphereGeometry args={[s.radius * 1.25, 12, 10]} /><meshBasicMaterial color={s.color} transparent opacity={0.18} blending={ADD} depthWrite={false} /></mesh>
      )}
    </group>
  )
}
export function Summons() {
  useGameStore((s) => s.summonVersion)
  return <>{runtime.summons.map((s) => <SummonView key={s.id} s={s} />)}</>
}

/** 判定框除錯顯示（H 鍵切換）：每幀把最近的查詢球體畫出來 */
export function DebugHitboxes() {
  const show = useGameStore((s) => s.showDebug)
  const pool = useRef<THREE.Mesh[]>([])
  useFrame(() => {
    const list = runtime.debugSpheres
    pool.current.forEach((m, i) => {
      const d = list[list.length - 1 - i]
      if (!m) return
      m.visible = show && !!d
      if (d && show) { m.position.set(d.pos[0], d.pos[1], d.pos[2]); m.scale.setScalar(d.r) }
    })
  })
  return (
    <>
      {Array.from({ length: 40 }, (_, i) => (
        <mesh key={i} ref={(m) => { if (m) pool.current[i] = m }} visible={false}>
          <sphereGeometry args={[1, 16, 12]} />
          <meshBasicMaterial color="#ff2d55" wireframe transparent opacity={0.5} depthWrite={false} />
        </mesh>
      ))}
    </>
  )
}

/** 大招球：打破它的人獲得一次大招 */
export function SmashBallView() {
  const g = useRef<THREE.Group>(null)
  const shell = useRef<THREE.Mesh>(null)
  const core = useRef<THREE.MeshBasicMaterial>(null)
  const glow = useRef<THREE.MeshBasicMaterial>(null)
  const halo = useRef<THREE.Mesh>(null)
  useFrame((_, dt) => {
    const b = runtime.ball
    if (!g.current) return
    g.current.visible = !!b
    if (!b) return
    g.current.position.set(b.pos[0], b.pos[1], 0)
    const t = performance.now() / 1000
    const hue = (t * 0.6) % 1
    const blink = b.ttlMs < 4000 && Math.floor(t * 6) % 2 === 0
    core.current?.color.setHSL(hue, 1, b.flashMs > 0 ? 0.95 : 0.6)
    glow.current?.color.setHSL((hue + 0.5) % 1, 1, 0.55)
    if (glow.current) glow.current.opacity = (blink ? 0.1 : 0.4) * (0.45 + 0.55 * Math.max(0, b.hp / b.maxHp))
    if (shell.current) { shell.current.rotation.y += dt * 2; shell.current.rotation.x += dt * 1.3 }
    if (halo.current) halo.current.scale.setScalar((0.75 + 0.85 * Math.max(0, b.hp / b.maxHp)) + 0.1 * Math.sin(t * 6)) // 血量越少，外圈光暈越小
    g.current.scale.setScalar(b.flashMs > 0 ? 1.25 : 1)
  })
  return (
    <group ref={g} visible={false}>
      <mesh><sphereGeometry args={[0.55, 20, 20]} /><meshBasicMaterial ref={core} color="#fff" /></mesh>
      <mesh ref={halo}><sphereGeometry args={[0.85, 20, 20]} /><meshBasicMaterial ref={glow} color="#fff" transparent opacity={0.4} blending={ADD} depthWrite={false} /></mesh>
      <mesh ref={shell}><icosahedronGeometry args={[0.95, 1]} /><meshBasicMaterial color="#ffffff" wireframe transparent opacity={0.8} /></mesh>
    </group>
  )
}

/** 座村的黑羽標記：場上留下一根會轉動、發光的黑色大羽毛，標出下＋特招要傳送到的地方 */
export function FeatherMarks() {
  const refs = useRef<(THREE.Group | null)[]>([])
  useFrame(({ clock }) => {
    const list = allFeathers()
    const t = clock.elapsedTime // 不能用 getElapsedTime()：它會偷偷呼叫 getDelta() 重置計時，害 SimLoop 拿到的 delta 變小、整個遊戲變慢
    refs.current.forEach((g, i) => {
      if (!g) return
      const p = list[i]
      g.visible = !!p
      if (p) { g.position.set(p[0], p[1] + 1.1 + Math.sin(t * 3 + i) * 0.12, 0.2); g.rotation.y = t * 1.6 }
    })
  })
  return (
    <>
      {Array.from({ length: 8 }, (_, i) => (
        <group key={i} ref={(el) => { refs.current[i] = el }} visible={false}>
          <mesh scale={[0.28, 1.5, 0.05]}><sphereGeometry args={[0.5, 10, 10]} /><meshStandardMaterial color="#0b1020" emissive="#6366f1" emissiveIntensity={0.9} /></mesh>
          <mesh position={[0, -0.95, 0]} scale={[0.05, 0.6, 0.05]}><cylinderGeometry args={[0.5, 0.5, 1, 6]} /><meshStandardMaterial color="#cbd5e1" /></mesh>
          <mesh position={[0, -1.1, 0]} rotation={[-Math.PI / 2, 0, 0]}><ringGeometry args={[0.5, 0.65, 24]} /><meshBasicMaterial color="#a5b4fc" transparent opacity={0.85} blending={ADD} depthWrite={false} side={THREE.DoubleSide} /></mesh>
        </group>
      ))}
    </>
  )
}
