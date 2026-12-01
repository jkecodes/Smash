import { useEffect, useMemo, useRef } from 'react'
import { Canvas, useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { RetroAvatar, isRetroAvatar } from './RetroAvatar'
import { WebGLCanvasBoundary, detectWebGLMode } from './WebGLSafe'
import { drawFighter2D } from './Fighter2DModel'
import type { CharacterId, FighterId } from '../game/types'

const CONFETTI_PALETTE = ['#fde047', '#f472b6', '#38bdf8', '#4ade80', '#fb923c', '#c084fc', '#ffffff']
const _confettiDummy = new THREE.Object3D()

/** 頒獎台 3D 雙面彩色碎紙屑粒子（InstancedMesh）：隨正弦擺動與三軸翻滾飄落 */
function ConfettiParticles() {
  const count = 110
  const meshRef = useRef<THREE.InstancedMesh>(null)
  const items = useMemo(() => Array.from({ length: count }, (_, i) => ({
    x: (Math.random() - 0.5) * 6.8,
    y: Math.random() * 6.0 - 1.5,
    z: (Math.random() - 0.5) * 3.2 - 0.4,
    vy: 0.75 + Math.random() * 0.95,
    swayAmp: 0.18 + Math.random() * 0.25,
    swaySpd: 1.4 + Math.random() * 1.8,
    phase: Math.random() * Math.PI * 2,
    rx: Math.random() * Math.PI,
    ry: Math.random() * Math.PI,
    rz: Math.random() * Math.PI,
    vrx: (Math.random() - 0.5) * 5.2,
    vry: (Math.random() - 0.5) * 5.2,
    vrz: (Math.random() - 0.5) * 4.0,
    scale: 0.75 + Math.random() * 0.65,
    color: CONFETTI_PALETTE[i % CONFETTI_PALETTE.length],
  })), [])

  useEffect(() => {
    const m = meshRef.current
    if (!m) return
    const col = new THREE.Color()
    items.forEach((p, i) => {
      col.set(p.color)
      m.setColorAt(i, col)
    })
    if (m.instanceColor) m.instanceColor.needsUpdate = true
  }, [items])

  useFrame((_, rawDt) => {
    const m = meshRef.current
    if (!m) return
    const dt = Math.min(rawDt, 0.05)
    const now = performance.now() / 1000
    for (let i = 0; i < count; i++) {
      const p = items[i]
      p.y -= p.vy * dt
      if (p.y < -1.8) {
        p.y = 4.2
        p.x = (Math.random() - 0.5) * 6.8
      }
      p.rx += p.vrx * dt
      p.ry += p.vry * dt
      p.rz += p.vrz * dt
      _confettiDummy.position.set(p.x + Math.sin(now * p.swaySpd + p.phase) * p.swayAmp, p.y, p.z)
      _confettiDummy.rotation.set(p.rx, p.ry, p.rz)
      _confettiDummy.scale.set(0.09 * p.scale, 0.055 * p.scale, 1)
      _confettiDummy.updateMatrix()
      m.setMatrixAt(i, _confettiDummy.matrix)
    }
    m.instanceMatrix.needsUpdate = true
  })

  return (
    <instancedMesh ref={meshRef} args={[undefined, undefined, count]}>
      <planeGeometry args={[1, 1]} />
      <meshBasicMaterial color="#ffffff" side={THREE.DoubleSide} />
    </instancedMesh>
  )
}

function VictoryActor({ id, charId, color, stageColors, skipIntro }: { id: FighterId; charId: CharacterId; color: string; stageColors?: { main: string; surface: string; edge: string }; skipIntro?: boolean }) {
  const rig = useRef<THREE.Group>(null)
  const ring = useRef<THREE.Mesh>(null)
  const startRef = useRef<number | null>(null)

  useFrame(({ clock }) => {
    const t = performance.now() / 1000 // 絕對時間：和結算前的過場站姿同相位，交接時不會跳動
    if (startRef.current === null) startRef.current = clock.elapsedTime
    const elapsed = skipIntro ? 99 : clock.elapsedTime - startRef.current
    if (rig.current) {
      // 開場跳躍落地 + 英雄勝利轉身擺 Pose + 輕微呼吸起伏
      const introT = Math.min(1, elapsed / 0.55)
      const jumpArc = Math.sin(introT * Math.PI) * 0.75
      const idleBob = introT >= 1 ? Math.sin(t * 3.2) * 0.04 : 0
      rig.current.position.y = 0.28 + jumpArc + idleBob
      const isFrontLogoAi = charId === 'chatgpt' || charId === 'gemini' || charId === 'grok'
      const targetRy = isFrontLogoAi ? 0 : 0.25
      rig.current.rotation.y = introT < 1
        ? THREE.MathUtils.lerp(-Math.PI * 1.2, targetRy, introT)
        : targetRy + Math.sin(t * 1.4) * (isFrontLogoAi ? 0.05 : 0.14)
      rig.current.rotation.z = introT >= 1 ? Math.sin(t * 2.4) * 0.04 : 0
    }
    if (ring.current) {
      ring.current.rotation.z = t * 0.7
    }
  })

  return (
    <group>
      {/* 勝利舞台底座（雙層發光頒獎台，套用該場地配色） */}
      <mesh position={[0, -0.58, 0]} receiveShadow>
        <cylinderGeometry args={[1.28, 1.44, 0.22, 32]} />
        <meshStandardMaterial color={stageColors?.main ?? '#1e293b'} metalness={0.55} roughness={0.3} />
      </mesh>
      <mesh position={[0, -0.45, 0]} receiveShadow>
        <cylinderGeometry args={[1.04, 1.14, 0.11, 32]} />
        <meshStandardMaterial color={stageColors?.surface ?? '#0f172a'} metalness={0.45} roughness={0.35} />
      </mesh>
      <mesh ref={ring} position={[0, -0.39, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[0.88, 1.02, 32]} />
        <meshBasicMaterial color={stageColors?.edge ?? color} transparent opacity={0.85} side={THREE.DoubleSide} />
      </mesh>
      {/* 第一名腳色 3D 模型 */}
      <group ref={rig} scale={[1.35, 1.35, 1.35]}>
        {isRetroAvatar(charId) ? (
          <RetroAvatar id={id} charId={charId} />
        ) : (
          <group>
            <mesh position={[0, 0.15, 0]} castShadow><boxGeometry args={[0.8, 0.26, 0.32]} /><meshStandardMaterial color="#00f0f0" emissive="#06b6d4" emissiveIntensity={0.45} /></mesh>
            <mesh position={[0, 0.42, 0]} castShadow><boxGeometry args={[0.28, 0.28, 0.32]} /><meshStandardMaterial color="#22d3ee" emissive="#0891b2" emissiveIntensity={0.5} /></mesh>
          </group>
        )}
      </group>
    </group>
  )
}

function VictoryPodium2D({ id: _id, charId, color, stageColors }: { id: FighterId; charId: CharacterId; color: string; stageColors?: { main: string; surface: string; edge: string } }) {
  const cvsRef = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    let raf = 0
    const t0 = performance.now()
    const confetti = Array.from({ length: 28 }, (_, i) => ({
      rx: (i * 0.37) % 1,
      ry: (i * 0.61) % 1,
      sp: 0.18 + (i % 5) * 0.06,
      col: CONFETTI_PALETTE[i % CONFETTI_PALETTE.length],
    }))
    const draw = (now: number) => {
      const cvs = cvsRef.current
      if (cvs) {
        const dpr = Math.min(1.5, window.devicePixelRatio || 1)
        const w = cvs.clientWidth || 300
        const h = cvs.clientHeight || 300
        if (cvs.width !== Math.round(w * dpr) || cvs.height !== Math.round(h * dpr)) {
          cvs.width = Math.round(w * dpr)
          cvs.height = Math.round(h * dpr)
        }
        const g = cvs.getContext('2d')
        if (g) {
          g.setTransform(dpr, 0, 0, dpr, 0, 0)
          g.clearRect(0, 0, w, h)
          const t = (now - t0) / 1000
          const unitPx = Math.min(w, h) * 0.28
          const cx = w * 0.5
          const cy = h * 0.54
          for (const cf of confetti) {
            const py = ((cf.ry + t * cf.sp) % 1) * h
            const px = (cf.rx + Math.sin(t * 2 + cf.rx * 8) * 0.04) * w
            g.fillStyle = cf.col
            g.fillRect(px, py, 6, 4)
          }
          g.fillStyle = stageColors?.surface ?? '#1e293b'
          g.beginPath(); g.ellipse(cx, cy + unitPx * 0.92, unitPx * 1.15, unitPx * 0.24, 0, 0, Math.PI * 2); g.fill()
          g.strokeStyle = stageColors?.edge ?? color
          g.lineWidth = 3; g.stroke()
          drawFighter2D(g, { charId, x: cx, y: cy, unitPx, facing: 1, pose: 'victory', timeSec: t })
        }
      }
      raf = window.requestAnimationFrame(draw)
    }
    raf = window.requestAnimationFrame(draw)
    return () => window.cancelAnimationFrame(raf)
  }, [charId, color, stageColors])
  return <canvas ref={cvsRef} className="block h-full w-full" />
}

export function VictoryPodium3D({ id, charId, color, stageColors, skipIntro }: { id: FighterId; charId: CharacterId; color: string; stageColors?: { main: string; surface: string; edge: string }; skipIntro?: boolean }) {
  const mode = detectWebGLMode()
  const fallback = <VictoryPodium2D id={id} charId={charId} color={color} stageColors={stageColors} />
  if (mode === 'none') return fallback
  const isSoft = mode === 'software'
  return (
    <WebGLCanvasBoundary fallback={fallback}>
      <Canvas camera={{ position: [0, 1.05, 4.75], fov: 40 }} gl={{ alpha: true, antialias: !isSoft, powerPreference: isSoft ? 'default' : 'high-performance', failIfMajorPerformanceCaveat: false }}>
        <ambientLight intensity={0.95} />
        <directionalLight position={[3, 6, 4]} intensity={1.7} color="#fffbeb" />
        <directionalLight position={[-3, 4, -4]} intensity={1.25} color="#ffffff" />
        <pointLight position={[-3, 2, 2]} intensity={1.2} color={color} />
        <ConfettiParticles />
        <VictoryActor id={id} charId={charId} color={color} stageColors={stageColors} skipIntro={skipIntro} />
      </Canvas>
    </WebGLCanvasBoundary>
  )
}

function ClappingPodium2D({ charId }: { charId: CharacterId }) {
  const cvsRef = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    let raf = 0
    const t0 = performance.now()
    const draw = (now: number) => {
      const cvs = cvsRef.current
      if (cvs) {
        const dpr = Math.min(1.5, window.devicePixelRatio || 1)
        const w = cvs.clientWidth || 120
        const h = cvs.clientHeight || 120
        if (cvs.width !== Math.round(w * dpr) || cvs.height !== Math.round(h * dpr)) {
          cvs.width = Math.round(w * dpr)
          cvs.height = Math.round(h * dpr)
        }
        const g = cvs.getContext('2d')
        if (g) {
          g.setTransform(dpr, 0, 0, dpr, 0, 0)
          g.clearRect(0, 0, w, h)
          drawFighter2D(g, {
            charId,
            x: w * 0.5,
            y: h * 0.54,
            unitPx: Math.min(w, h) * 0.34,
            facing: 1,
            pose: 'clap',
            timeSec: (now - t0) / 1000,
            hideWeapon: true,
          })
        }
      }
      raf = window.requestAnimationFrame(draw)
    }
    raf = window.requestAnimationFrame(draw)
    return () => window.cancelAnimationFrame(raf)
  }, [charId])
  return <canvas ref={cvsRef} className="block h-full w-full" />
}

function ClappingActor({ id, charId }: { id: FighterId; charId: CharacterId }) {
  const rig = useRef<THREE.Group>(null)
  useFrame(({ clock }) => {
    const t = clock.elapsedTime
    const clap = Math.abs(Math.sin(t * 7.5))
    if (rig.current) {
      rig.current.position.y = 0.2 + clap * 0.06
      rig.current.rotation.y = Math.sin(t * 2.2) * 0.14
    }
  })
  return (
    <group ref={rig} scale={[1.15, 1.15, 1.15]}>
      {isRetroAvatar(charId) ? (
        <RetroAvatar id={id} charId={charId} hideProps />
      ) : (
        <group>
          <mesh position={[0, 0.15, 0]}><boxGeometry args={[0.8, 0.26, 0.32]} /><meshStandardMaterial color="#00f0f0" emissive="#06b6d4" emissiveIntensity={0.45} /></mesh>
          <mesh position={[0, 0.42, 0]}><boxGeometry args={[0.28, 0.28, 0.32]} /><meshStandardMaterial color="#22d3ee" emissive="#0891b2" emissiveIntensity={0.5} /></mesh>
        </group>
      )}
    </group>
  )
}

export function ClappingPodium3D({ id, charId }: { id: FighterId; charId: CharacterId }) {
  const mode = detectWebGLMode()
  const fallback = <ClappingPodium2D charId={charId} />
  if (mode === 'none') return fallback
  const isSoft = mode === 'software'
  return (
    <WebGLCanvasBoundary fallback={fallback}>
      <Canvas camera={{ position: [0.14, 0.5, 2.45], fov: 34 }} dpr={1} gl={{ alpha: true, antialias: !isSoft, powerPreference: isSoft ? 'default' : 'high-performance', failIfMajorPerformanceCaveat: false }} onCreated={({ camera }) => camera.lookAt(0.14, 0.4, 0)}>
        <ambientLight intensity={1.0} />
        <directionalLight position={[2, 5, 4]} intensity={1.5} color="#ffffff" />
        <ClappingActor id={id} charId={charId} />
      </Canvas>
    </WebGLCanvasBoundary>
  )
}
