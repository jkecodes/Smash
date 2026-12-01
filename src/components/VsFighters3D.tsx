import { Component, type ReactNode, useEffect, useRef } from 'react'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { RetroAvatar, isRetroAvatar } from './RetroAvatar'
import { detectWebGLMode } from './WebGLSafe'
import { drawFighter2D } from './Fighter2DModel'
import type { CharacterId, FighterId } from '../game/types'

interface VsFighter {
  id: FighterId
  charId: CharacterId
  color: string
}

function VsActor({
  f,
  index,
  isLeft,
  cellAspect,
  setGroupRef,
}: {
  f: VsFighter
  index: number
  isLeft: boolean
  cellAspect: number
  setGroupRef: (el: THREE.Group | null) => void
}) {
  const rig = useRef<THREE.Group>(null)
  const startRef = useRef<number | null>(null)
  const baseScale = Math.min(1.65, Math.max(0.95, cellAspect * 1.45))
  const isFrontLogoAi = f.charId === 'chatgpt' || f.charId === 'gemini' || f.charId === 'grok'
  const baseRotY = isFrontLogoAi ? 0 : isLeft ? 0.36 : -0.36

  useFrame(({ clock }) => {
    const t = clock.elapsedTime
    if (startRef.current === null) startRef.current = t
    const elapsed = Math.max(0, t - startRef.current)
    const inT = Math.min(1, elapsed / 0.48)
    const ease = 1 - Math.pow(1 - inT, 3)
    const slideOffset = (1 - ease) * (isLeft ? -0.9 : 0.9)
    const zoom = 1 + Math.min(1, elapsed / 2.2) * 0.06
    const bob = Math.sin(t * 2.8 + index * 1.1) * 0.03
    const sway = Math.sin(t * 1.5 + index * 0.9) * 0.08
    if (rig.current) {
      rig.current.position.set(slideOffset, 0.16 + bob, 0)
      rig.current.rotation.y = baseRotY + (isFrontLogoAi ? sway * 0.35 : sway)
      rig.current.scale.setScalar(baseScale * zoom)
    }
  })

  return (
    <group ref={setGroupRef}>
      <group ref={rig} position={[0, 0.16, 0]} rotation={[0, baseRotY, 0]} scale={[baseScale, baseScale, baseScale]}>
        {isRetroAvatar(f.charId) ? (
          <RetroAvatar id={f.id} charId={f.charId} preview />
        ) : (
          <group>
            <mesh position={[0, 0.15, 0]}>
              <boxGeometry args={[0.8, 0.26, 0.32]} />
              <meshStandardMaterial color="#00f0f0" emissive="#06b6d4" emissiveIntensity={0.45} />
            </mesh>
            <mesh position={[0, 0.42, 0]}>
              <boxGeometry args={[0.28, 0.28, 0.32]} />
              <meshStandardMaterial color="#22d3ee" emissive="#0891b2" emissiveIntensity={0.5} />
            </mesh>
          </group>
        )}
      </group>
    </group>
  )
}

function VsStage({ fighters }: { fighters: VsFighter[] }) {
  const { gl, size } = useThree()
  const refs = useRef<(THREE.Group | null)[]>([])

  useEffect(() => {
    return () => {
      gl.setScissorTest(false)
      gl.autoClear = true
    }
  }, [gl])

  const total = fighters.length
  const numRows = total <= 4 ? 1 : 2
  const topCount = Math.ceil(total / 2)
  const botCount = total - topCount

  useFrame((state) => {
    const { gl: renderer, scene, camera, size: vp } = state
    const persp = camera as THREE.PerspectiveCamera
    renderer.autoClear = false
    renderer.setScissorTest(false)
    renderer.setViewport(0, 0, vp.width, vp.height)
    renderer.clear()
    renderer.setScissorTest(true)

    for (let i = 0; i < total; i++) {
      const row = total <= 4 ? 0 : i < topCount ? 0 : 1
      const col = total <= 4 ? i : row === 0 ? i : i - topCount
      const rowCols = total <= 4 ? total : row === 0 ? topCount : botCount
      const cellW = vp.width / rowCols
      const cellH = vp.height / numRows
      const vx = col * cellW
      const vy = (numRows - 1 - row) * cellH

      persp.aspect = cellW / Math.max(1, cellH)
      persp.updateProjectionMatrix()
      renderer.setViewport(vx, vy, cellW, cellH)
      renderer.setScissor(vx, vy, cellW, cellH)

      for (let j = 0; j < total; j++) {
        const g = refs.current[j]
        if (g) g.visible = j === i
      }
      renderer.clearDepth()
      renderer.render(scene, persp)
    }

    renderer.setScissorTest(false)
    for (let j = 0; j < total; j++) {
      const g = refs.current[j]
      if (g) g.visible = true
    }
  }, 1)

  return (
    <>
      <ambientLight intensity={1.15} />
      <directionalLight position={[2, 5, 5]} intensity={1.9} color="#fffbeb" />
      <directionalLight position={[-3, 3, -2]} intensity={0.85} color="#ffffff" />
      {fighters.map((f, i) => {
        const row = total <= 4 ? 0 : i < topCount ? 0 : 1
        const col = total <= 4 ? i : row === 0 ? i : i - topCount
        const rowCols = total <= 4 ? total : row === 0 ? topCount : botCount
        const cellW = size.width / rowCols
        const cellH = size.height / numRows
        const isLeft = col < Math.ceil(rowCols / 2)
        return (
          <VsActor
            key={f.id}
            f={f}
            index={i}
            isLeft={isLeft}
            cellAspect={cellW / Math.max(1, cellH)}
            setGroupRef={(el) => { refs.current[i] = el }}
          />
        )
      })}
    </>
  )
}

/** 2D VS 讀取過場模型渲染：無 WebGL 時仍於每位參戰者格子中央滑入全身像 */
function VsFighters2D({ fighters }: { fighters: VsFighter[] }) {
  const cvsRef = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    let raf = 0
    const t0 = performance.now()
    const total = fighters.length
    const numRows = total <= 4 ? 1 : 2
    const topCount = Math.ceil(total / 2)
    const botCount = total - topCount
    const draw = (now: number) => {
      const cvs = cvsRef.current
      if (cvs) {
        const dpr = Math.min(1.5, window.devicePixelRatio || 1)
        const w = cvs.clientWidth || window.innerWidth
        const h = cvs.clientHeight || window.innerHeight
        if (cvs.width !== Math.round(w * dpr) || cvs.height !== Math.round(h * dpr)) {
          cvs.width = Math.round(w * dpr)
          cvs.height = Math.round(h * dpr)
        }
        const g = cvs.getContext('2d')
        if (g) {
          g.setTransform(dpr, 0, 0, dpr, 0, 0)
          g.clearRect(0, 0, w, h)
          const elapsed = Math.max(0, (now - t0) / 1000)
          const inT = Math.min(1, elapsed / 0.48)
          const ease = 1 - Math.pow(1 - inT, 3)
          const zoom = 1 + Math.min(1, elapsed / 2.2) * 0.08
          for (let i = 0; i < total; i++) {
            const f = fighters[i]
            const row = total <= 4 ? 0 : i < topCount ? 0 : 1
            const col = total <= 4 ? i : row === 0 ? i : i - topCount
            const rowCols = total <= 4 ? total : row === 0 ? topCount : botCount
            const cellW = w / Math.max(1, rowCols)
            const cellH = h / numRows
            const isLeft = col < Math.ceil(rowCols / 2)
            const slidePx = (1 - ease) * cellW * 0.45 * (isLeft ? -1 : 1)
            const cx = (col + 0.5) * cellW + slidePx
            const cy = (row + 0.52) * cellH
            const unitPx = Math.min(cellW * 0.42, cellH * 0.42) * zoom

            g.save()
            const halo = g.createRadialGradient(cx, cy, unitPx * 0.15, cx, cy, unitPx * 1.15)
            halo.addColorStop(0, `${f.color}66`)
            halo.addColorStop(1, 'transparent')
            g.fillStyle = halo
            g.beginPath(); g.arc(cx, cy, unitPx * 1.15, 0, Math.PI * 2); g.fill()
            drawFighter2D(g, {
              charId: f.charId,
              x: cx,
              y: cy,
              unitPx,
              facing: isLeft ? 1 : -1,
              pose: 'vs',
              timeSec: elapsed + i * 0.35,
            })
            g.restore()
          }
        }
      }
      raf = window.requestAnimationFrame(draw)
    }
    raf = window.requestAnimationFrame(draw)
    return () => window.cancelAnimationFrame(raf)
  }, [fighters])
  return <canvas ref={cvsRef} className="pointer-events-none block h-full w-full" />
}

class VsCanvasBoundary extends Component<{ children: ReactNode; fallback: ReactNode }, { failed: boolean }> {
  state = { failed: false }
  static getDerivedStateFromError() { return { failed: true } }
  componentDidCatch(e: unknown) { console.warn('[smash] VS 3D 預覽建立失敗，改用 2D 人物顯示：', e) }
  render() { return this.state.failed ? this.props.fallback : this.props.children }
}

/** 戰前 VS 讀取過場：有 WebGL 時以 Scissor Viewport 渲染 3D，無 WebGL 時自動使用 2D 向量全身像 */
export function VsFighters3D({ fighters }: { fighters: VsFighter[] }) {
  const mode = detectWebGLMode()
  if (mode === 'none') return <VsFighters2D fighters={fighters} />
  const isSoft = mode === 'software'
  return (
    <VsCanvasBoundary fallback={<VsFighters2D fighters={fighters} />}>
      <Canvas
        camera={{ position: [0, 0.25, 4.6], fov: 38, near: 0.5, far: 30 }}
        dpr={1}
        gl={{ alpha: true, antialias: !isSoft, stencil: false, powerPreference: isSoft ? 'default' : 'high-performance', failIfMajorPerformanceCaveat: false }}
        onCreated={({ gl }) => {
          gl.domElement.addEventListener('webglcontextlost', (e) => { e.preventDefault() }, false)
        }}
      >
        <VsStage fighters={fighters} />
      </Canvas>
    </VsCanvasBoundary>
  )
}
