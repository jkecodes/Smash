import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { getCharVfxProfile } from '../game/charAttackVfx'
import { useGameStore } from '../game/store'
import type { CharacterId, ClassmateStyle, FighterId } from '../game/types'
import { ClassmateModel3D } from './ClassmateAvatar'
import { ZhongliMeteor3D } from './ZhongliMeteor3D'

/** 凜太郎／薰子大招特寫：同學們在主角身後兩側登場（局部座標，位於背景襯底 z=-0.92 之前、主角身後） */
const CUTIN_SQUADS: Partial<Record<CharacterId, { style: ClassmateStyle; x: number; y: number; z: number; s: number }[]>> = {
  rintaro: [
    { style: 'saku', x: -0.95, y: -0.12, z: -0.5, s: 0.78 },
    { style: 'shohei', x: 0.95, y: -0.12, z: -0.5, s: 0.78 },
    { style: 'ayato', x: -0.55, y: -0.02, z: -0.72, s: 0.68 },
  ],
  kaoruko: [
    { style: 'subaru', x: -1.12, y: -0.14, z: -0.48, s: 0.74 },
    { style: 'madoka', x: 1.12, y: -0.14, z: -0.48, s: 0.74 },
    { style: 'ayu', x: -0.68, y: -0.02, z: -0.7, s: 0.66 },
    { style: 'chisa', x: 0.68, y: -0.02, z: -0.7, s: 0.66 },
    { style: 'suzuka', x: 0, y: 0.12, z: -0.82, s: 0.6 },
  ],
}

function CutinClassmates({ charId, active }: { charId: CharacterId; active: React.MutableRefObject<number | null> }) {
  const squad = CUTIN_SQUADS[charId]
  const grp = useRef<THREE.Group>(null)
  const items = useRef<(THREE.Group | null)[]>([])
  useEffect(() => { if (grp.current) grp.current.userData.cutinIgnoreBounds = true }, [])
  useFrame(() => {
    const startedAt = active.current
    if (!squad || startedAt == null) return
    const sec = Math.max(0, (performance.now() - startedAt) / 1000)
    squad.forEach((m, i) => {
      const g = items.current[i]
      if (!g) return
      const u = Math.min(1, Math.max(0, (sec - 0.08 - i * 0.07) / 0.26))
      const e = 1 - Math.pow(1 - u, 3)
      const side = m.x === 0 ? 0 : Math.sign(m.x)
      g.position.set(m.x + side * (1 - e) * 1.4, m.y - (m.x === 0 ? (1 - e) * 0.8 : 0) + Math.sin(sec * 6 + i) * 0.015, m.z)
      g.scale.setScalar(m.s * Math.max(0.0001, e))
    })
  })
  if (!squad) return null
  return (
    <group ref={grp}>
      {squad.map((m, i) => (
        <group key={m.style} ref={(el) => { items.current[i] = el }} position={[m.x, m.y, m.z]} scale={0.0001}>
          {/* ClassmateModel3D 內部以 dir 轉成側身；外層再轉回正面朝鏡頭 */}
          <group rotation={[0, -Math.PI / 2 + (m.x < 0 ? 0.35 : m.x > 0 ? -0.35 : 0), 0]}>
            <ClassmateModel3D style={m.style} dir={1} running={false} attacking={i % 2 === 0} seed={i * 3} />
          </group>
        </group>
      ))}
    </group>
  )
}

/** 鍾離「天動萬象」特寫專用：持續斜向俯衝貫穿天際的 3D 岩王隕石與金色餘燼雲氣 */
function CutinZhongliMeteor({ id, charId, active }: { id: FighterId; charId: CharacterId; active: React.MutableRefObject<number | null> }) {
  const grp = useRef<THREE.Group>(null)
  const meteorRef = useRef<THREE.Group>(null)
  const glowRef = useRef<THREE.Group>(null)
  useEffect(() => { if (grp.current) grp.current.userData.cutinIgnoreBounds = true }, [])
  useFrame(() => {
    const startedAt = active.current
    if (charId !== 'zhongli' || !meteorRef.current || startedAt == null) return
    const gs = useGameStore.getState()
    const f = gs.fighters[id]
    const cutin = gs.ultCutin
    const fallDir = (f?.facing[0] ?? 1) >= 0 ? 1 : -1
    const dur = Math.max(0.85, ((cutin?.until ?? startedAt + 1250) - startedAt) / 1000)
    const sec = Math.max(0, (performance.now() - startedAt) / 1000)
    const rawT = Math.max(0, sec / dur)
    const prog = Math.min(1.4, rawT * 0.92 + rawT * rawT * 0.22)
    const approach = Math.pow(Math.min(1, prog), 1.4)
    meteorRef.current.position.set(
      fallDir * (-3.4 + 5.5 * prog),
      2.85 - 3.85 * prog,
      THREE.MathUtils.lerp(-0.80, -0.34, approach),
    )
    meteorRef.current.rotation.z = fallDir * 0.92
    meteorRef.current.scale.setScalar(THREE.MathUtils.lerp(0.14, 1.15, approach))
    if (glowRef.current) glowRef.current.scale.x = fallDir
  })
  if (charId !== 'zhongli') return null
  return (
    <group ref={grp}>
      <group ref={meteorRef} position={[-3.4, 2.85, -0.80]} rotation={[0, 0, 0.92]} scale={0.14}>
        <ZhongliMeteor3D scale={1} tailRotation={[0, 0, 0]} spinSpeed={2.0} />
      </group>
      <group ref={glowRef}>
        <mesh position={[-1.4, 1.4, -0.8]}>
          <sphereGeometry args={[1.4, 12, 10]} />
          <meshBasicMaterial color="#f59e0b" transparent opacity={0.14} blending={THREE.AdditiveBlending} depthWrite={false} fog={false} />
        </mesh>
        <mesh position={[0.75, 0.85, -0.78]}>
          <sphereGeometry args={[0.16, 8, 8]} />
          <meshBasicMaterial color="#fde047" transparent opacity={0.75} blending={THREE.AdditiveBlending} depthWrite={false} fog={false} />
        </mesh>
        <mesh position={[-0.35, 1.32, -0.76]}>
          <sphereGeometry args={[0.11, 8, 8]} />
          <meshBasicMaterial color="#fef08a" transparent opacity={0.7} blending={THREE.AdditiveBlending} depthWrite={false} fog={false} />
        </mesh>
      </group>
    </group>
  )
}

const SHARD_COUNT = 10
const SLASH_THREADS = [
  { x: -0.58, y: 0.38, z: -0.32, rz: 0.48, w: 1.75 },
  { x: 0.56, y: 0.24, z: -0.36, rz: -0.52, w: 1.85 },
  { x: -0.45, y: 0.08, z: -0.42, rz: -0.34, w: 1.95 },
  { x: 0.42, y: 0.52, z: -0.38, rz: 0.36, w: 1.6 },
]

/**
 * 大招「正臉特寫專屬」3D 近距離特效（與全場大招舞台 UltScene3D 完全區隔）：
 * 1. 戲劇化暗色切屏襯底 ＋ 雙斜向動態分色條
 * 2. 第二拍發動瞬間的動漫眼睛星芒閃光（Eye-Gleam Star）＋ 橫向變形鏡頭耀斑
 * 3. 高舉武器／掌心身邊的緊湊聚能微光螺旋
 * 4. 依角色紋章流派配置的近景刀絲／紋章背光環／外圍上升碎芒（嚴格避開臉部正前方）
 * 5. 左右雙色無光源疊加邊緣光弧（Rim Glow），不更動場景光源數量避免著色器重編譯掉幀
 */
export function UltCutinVfx3D({ id, charId }: { id: FighterId; charId: CharacterId }) {
  const root = useRef<THREE.Group>(null)
  const warmFrames = useRef(0)
  const rimGlowL = useRef<THREE.Mesh>(null)
  const rimGlowR = useRef<THREE.Mesh>(null)
  const barTop = useRef<THREE.Mesh>(null)
  const barBot = useRef<THREE.Mesh>(null)
  const eyeStar = useRef<THREE.Group>(null)
  const handCoil = useRef<THREE.Group>(null)
  const haloOuter = useRef<THREE.Mesh>(null)
  const haloInner = useRef<THREE.Mesh>(null)
  const beatRing = useRef<THREE.Mesh>(null)
  const slashGrp = useRef<THREE.Group>(null)
  const shardRefs = useRef<(THREE.Mesh | null)[]>([])
  const cutinStart = useRef<number | null>(null)

  const prof = useMemo(() => getCharVfxProfile(charId), [charId])
  const isBladeOrThunder = prof.motif === 'katana_moon' || prof.motif === 'thunder_zig' || prof.motif === 'impact_shock'

  useFrame(() => {
    if (!root.current) return
    const gs = useGameStore.getState()
    const cutin = gs.ultCutin
    const now = performance.now()
    const active = !!cutin && now < cutin.until && (cutin.casterId ? cutin.casterId === id : cutin.charId === charId)
    // 開場前 2 幀以極微縮比例預熱 WebGL 幾何緩衝與材質著色器，避免第一次按下大招時動態編譯掉幀
    if (!active && warmFrames.current < 2) {
      warmFrames.current += 1
      root.current.visible = true
      root.current.scale.setScalar(0.0001)
      if (eyeStar.current) eyeStar.current.visible = true
      if (beatRing.current) beatRing.current.visible = true
      if (slashGrp.current) slashGrp.current.visible = true
      return
    }
    root.current.visible = active
    root.current.scale.setScalar(1)
    cutinStart.current = active && cutin ? cutin.startedAt : null
    if (!active || !cutin) return

    const sec = Math.max(0, (now - cutin.startedAt) / 1000)
    const inEase = 1 - Math.pow(1 - Math.min(1, sec / 0.22), 3)

    // 雙色無光源疊加邊緣光（第二拍爆發時瞬間增強）
    const beatPulse = sec >= 0.28 ? Math.exp(-Math.max(0, sec - 0.3) * 4.5) : 0.4
    if (rimGlowL.current) {
      ;(rimGlowL.current.material as THREE.MeshBasicMaterial).opacity = 0.24 + beatPulse * 0.28
    }
    if (rimGlowR.current) {
      ;(rimGlowR.current.material as THREE.MeshBasicMaterial).opacity = 0.2 + beatPulse * 0.24
    }

    // 斜切角色代表色分色條由兩側滑入
    if (barTop.current) {
      barTop.current.position.x = THREE.MathUtils.lerp(-2.8, -0.1, inEase)
    }
    if (barBot.current) {
      barBot.current.position.x = THREE.MathUtils.lerp(2.8, 0.1, inEase)
    }

    // 眼睛星芒閃光：0.26s～0.82s（配合抬頭／出招定格瞬間）
    if (eyeStar.current) {
      const gleamU = (sec - 0.24) / 0.56
      const showGleam = gleamU > 0 && gleamU < 1
      eyeStar.current.visible = showGleam
      if (showGleam) {
        const s = Math.sin(gleamU * Math.PI)
        eyeStar.current.scale.set(0.35 + s * 1.15, 0.35 + s * 1.15, 1)
        eyeStar.current.rotation.z = sec * 2.6
      }
    }

    // 武器／右拳側的緊湊聚能旋轉環
    if (handCoil.current) {
      const coilScale = 0.65 + Math.min(1, sec / 0.36) * 0.45 + Math.sin(sec * 16) * 0.06
      handCoil.current.scale.setScalar(coilScale)
      handCoil.current.rotation.z = sec * 5.2
      handCoil.current.rotation.x = Math.sin(sec * 4) * 0.35
    }

    // 背後近景紋章光環對向旋轉
    if (haloOuter.current) {
      haloOuter.current.rotation.z = sec * 0.85
      haloOuter.current.scale.setScalar(0.86 + inEase * 0.18 + beatPulse * 0.08)
    }
    if (haloInner.current) {
      haloInner.current.rotation.z = -sec * 1.4
    }

    // 第二拍爆發瞬間的小範圍衝擊波環
    if (beatRing.current) {
      const rU = (sec - 0.3) / 0.45
      beatRing.current.visible = rU > 0 && rU < 1
      if (rU > 0 && rU < 1) {
        beatRing.current.scale.setScalar(0.32 + rU * 1.35)
        ;(beatRing.current.material as THREE.MeshBasicMaterial).opacity = (1 - rU) * 0.85
      }
    }

    // 刀絲／電弧掠閃動畫
    if (slashGrp.current) {
      const slU = (sec - 0.26) / 0.65
      slashGrp.current.visible = slU > 0 && slU < 1.3
      slashGrp.current.children.forEach((ch, idx) => {
        const phase = Math.max(0, Math.min(1, slU - idx * 0.08))
        ch.scale.x = phase < 0.5 ? phase * 2 : 1
        const mat = (ch as THREE.Mesh).material as THREE.MeshBasicMaterial
        if (mat) mat.opacity = phase > 0 && phase < 1 ? Math.sin(phase * Math.PI) * 0.92 : 0
      })
    }

    // 10 枚流派碎芒於兩側外圍緩緩螺旋上升（x 靠近 0 時一律推到身後 z=-0.34，絕不遮擋臉部）
    shardRefs.current.forEach((m, i) => {
      if (!m) return
      const ang = (i / SHARD_COUNT) * Math.PI * 2 + sec * 1.9
      const rad = 0.54 + (i % 3) * 0.12
      const lx = Math.cos(ang) * rad
      const lzRaw = Math.sin(ang) * 0.28 - 0.18
      const lz = Math.abs(lx) < 0.42 ? Math.min(lzRaw, -0.28) : Math.min(lzRaw, 0.04)
      const rise = ((sec * 0.55 + i * 0.13) % 1) * 0.9 - 0.25
      m.position.set(lx, rise + 0.18, lz)
      m.rotation.set(sec * 2.5 + i, sec * 3.1, ang)
      m.scale.setScalar((0.75 + 0.35 * Math.sin(sec * 8 + i)) * inEase)
    })
  })

  return (
    <group ref={root} scale={0.0001} frustumCulled={false}>
      {/* 左右雙色無光源疊加邊緣光弧（Rim Glow：避免新增 PointLight 導致全場 Shader 重編譯） */}
      <mesh ref={rimGlowL} position={[-0.48, 0.3, -0.22]} rotation={[0, 0, 0.18]}>
        <ringGeometry args={[0.26, 0.56, 20]} />
        <meshBasicMaterial color={prof.primary} transparent opacity={0.28} blending={THREE.AdditiveBlending} side={THREE.DoubleSide} depthWrite={false} fog={false} />
      </mesh>
      <mesh ref={rimGlowR} position={[0.48, 0.22, -0.22]} rotation={[0, 0, -0.18]}>
        <ringGeometry args={[0.24, 0.52, 20]} />
        <meshBasicMaterial color={prof.secondary} transparent opacity={0.24} blending={THREE.AdditiveBlending} side={THREE.DoubleSide} depthWrite={false} fog={false} />
      </mesh>

      {/* 戲劇化黑曜石切屏背景襯底 ＋ 斜向代表色分色光條 */}
      <mesh position={[0, 0.25, -0.92]}>
        <planeGeometry args={[18, 14]} />
        <meshBasicMaterial color="#05070f" transparent opacity={0.94} depthWrite={false} fog={false} />
      </mesh>
      <mesh ref={barTop} position={[-0.1, 0.48, -0.84]} rotation={[0, 0, 0.22]}>
        <planeGeometry args={[11, 0.2]} />
        <meshBasicMaterial color={prof.primary} transparent opacity={0.78} blending={THREE.AdditiveBlending} depthWrite={false} fog={false} />
      </mesh>
      <mesh ref={barBot} position={[0.1, 0.02, -0.84]} rotation={[0, 0, 0.22]}>
        <planeGeometry args={[11, 0.11]} />
        <meshBasicMaterial color={prof.secondary} transparent opacity={0.72} blending={THREE.AdditiveBlending} depthWrite={false} fog={false} />
      </mesh>

      {/* 凜太郎／薰子：同學們一起登場；鍾離：天星 3D 隕石從高空斜降 */}
      <CutinClassmates charId={charId} active={cutinStart} />
      <CutinZhongliMeteor id={id} charId={charId} active={cutinStart} />

      {/* 第二拍眼睛星芒閃光 ＋ 水平變形鏡頭耀斑（Anamorphic Flare） */}
      <group ref={eyeStar} position={[0.072, 0.348, 0.245]} visible={false}>
        <mesh>
          <planeGeometry args={[0.92, 0.015]} />
          <meshBasicMaterial color={prof.secondary} transparent opacity={0.95} blending={THREE.AdditiveBlending} depthWrite={false} />
        </mesh>
        <mesh>
          <planeGeometry args={[0.42, 0.026]} />
          <meshBasicMaterial color="#ffffff" transparent opacity={0.98} blending={THREE.AdditiveBlending} depthWrite={false} />
        </mesh>
        <mesh>
          <planeGeometry args={[0.026, 0.34]} />
          <meshBasicMaterial color="#ffffff" transparent opacity={0.98} blending={THREE.AdditiveBlending} depthWrite={false} />
        </mesh>
      </group>

      {/* 高舉手／武器側的緊湊聚能光球與微環 */}
      <group ref={handCoil} position={[0.34, 0.22, 0.12]}>
        <mesh>
          <sphereGeometry args={[0.055, 10, 10]} />
          <meshBasicMaterial color={prof.secondary} transparent opacity={0.85} blending={THREE.AdditiveBlending} depthWrite={false} />
        </mesh>
        <mesh rotation={[Math.PI / 3, 0, 0]}>
          <torusGeometry args={[0.14, 0.012, 6, 20]} />
          <meshBasicMaterial color={prof.primary} transparent opacity={0.9} blending={THREE.AdditiveBlending} depthWrite={false} />
        </mesh>
        <mesh rotation={[-Math.PI / 3, Math.PI / 4, 0]}>
          <torusGeometry args={[0.19, 0.009, 6, 20]} />
          <meshBasicMaterial color="#ffffff" transparent opacity={0.7} blending={THREE.AdditiveBlending} depthWrite={false} />
        </mesh>
      </group>

      {/* 頭肩後方流派紋章光環 ＋ 第二拍擴散衝擊波環 */}
      <mesh ref={haloOuter} position={[0, 0.28, -0.34]}>
        <ringGeometry args={[0.56, 0.62, prof.ringSides]} />
        <meshBasicMaterial color={prof.primary} transparent opacity={0.82} blending={THREE.AdditiveBlending} side={THREE.DoubleSide} depthWrite={false} />
      </mesh>
      <mesh ref={haloInner} position={[0, 0.28, -0.36]}>
        <ringGeometry args={[0.41, 0.45, prof.ringSides]} />
        <meshBasicMaterial color={prof.secondary} transparent opacity={0.75} blending={THREE.AdditiveBlending} side={THREE.DoubleSide} depthWrite={false} />
      </mesh>
      <mesh ref={beatRing} position={[0, 0.28, -0.26]} visible={false}>
        <ringGeometry args={[0.84, 0.94, 32]} />
        <meshBasicMaterial color="#fde047" transparent opacity={0.85} blending={THREE.AdditiveBlending} side={THREE.DoubleSide} depthWrite={false} />
      </mesh>

      {/* 刀光細絲／迅雷電弧掠閃（背後交錯） */}
      <group ref={slashGrp} visible={false}>
        {(isBladeOrThunder ? SLASH_THREADS : SLASH_THREADS.slice(0, 2)).map((s, idx) => (
          <mesh key={idx} position={[s.x, s.y, s.z]} rotation={[0, 0, s.rz]}>
            <boxGeometry args={[s.w, 0.016, 0.016]} />
            <meshBasicMaterial color={idx % 2 === 0 ? '#ffffff' : prof.secondary} transparent opacity={0.9} blending={THREE.AdditiveBlending} depthWrite={false} />
          </mesh>
        ))}
      </group>

      {/* 10 枚依角色紋章幾何（箱體／八面稜晶／四面銳刺／多面球）螺旋上升碎芒 */}
      {Array.from({ length: SHARD_COUNT }, (_, i) => (
        <mesh
          key={i}
          ref={(el) => { shardRefs.current[i] = el }}
          position={[0, 0.2, -0.32]}
        >
          {prof.shardShape === 'box' ? (
            <boxGeometry args={[0.065, 0.065, 0.065]} />
          ) : prof.shardShape === 'tetra' ? (
            <tetrahedronGeometry args={[0.055, 0]} />
          ) : (
            <octahedronGeometry args={[0.052, 0]} />
          )}
          <meshBasicMaterial color={i % 2 === 0 ? prof.primary : prof.secondary} transparent opacity={0.88} blending={THREE.AdditiveBlending} depthWrite={false} />
        </mesh>
      ))}
    </group>
  )
}
