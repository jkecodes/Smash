import { useFrame } from '@react-three/fiber'
import { useEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { ultScene, type UltSceneState, type UltTheme } from '../game/ultScene'

const IS_MOBILE_ULT = typeof window !== 'undefined' && (
  window.matchMedia?.('(pointer: coarse)').matches ||
  window.innerWidth < 900 ||
  (navigator.maxTouchPoints ?? 0) > 0
)
const MAX = IS_MOBILE_ULT ? 72 : 160
const rnd = (a: number, b: number) => a + Math.random() * (b - a)

interface P { x: number; y: number; z: number; a: number; r: number; v: number; ph: number }
const makeParticles = (n: number): P[] =>
  Array.from({ length: n }, () => ({ x: rnd(-30, 30), y: rnd(-6, 24), z: Math.random() < 0.8 ? rnd(-20, -4) : rnd(3, 9), a: rnd(0, Math.PI * 2), r: rnd(6, 28), v: rnd(0.6, 1.4), ph: rnd(0, 6.28) }))

function geometryFor(shape: UltTheme['shape']): THREE.BufferGeometry {
  switch (shape) {
    case 'box': return new THREE.BoxGeometry(1, 1, 1)
    case 'card': return new THREE.PlaneGeometry(1, 1.4)
    case 'leaf': return new THREE.PlaneGeometry(1, 0.55)
    case 'streak': return new THREE.BoxGeometry(0.2, 1, 0.2)
    default: return new THREE.SphereGeometry(1, 8, 8)
  }
}

/** 大招場景：天空圓頂＋依主題運動的粒子＋遠景大光環。位置固定在舞台後方，不會干擾判定。 */
export function UltScene3D() {
  const root = useRef<THREE.Group>(null)
  const dome = useRef<THREE.Mesh>(null)
  const inst = useRef<THREE.InstancedMesh>(null)
  const rings = useRef<THREE.Group>(null)
  const shockRef = useRef<THREE.Mesh>(null)
  const shockRef2 = useRef<THREE.Mesh>(null)
  const groundRingRef = useRef<THREE.Mesh>(null)
  const raysRef = useRef<THREE.Group>(null)
  const shown = useRef<UltSceneState | null>(null)
  const parts = useRef<P[]>([])
  const dummy = useMemo(() => new THREE.Object3D(), [])
  const geoms = useMemo(() => new Map<string, THREE.BufferGeometry>(), [])
  const col = useMemo(() => new THREE.Color(), [])

  useEffect(() => () => { geoms.forEach((g) => g.dispose()) }, [geoms])

  useFrame((state, delta) => {
    const sc = ultScene
    if (!root.current) return
    const now = performance.now()
    if (!sc || now > sc.startedAt + sc.durationMs) { root.current.visible = false; shown.current = null; return }
    root.current.visible = true
    const age = now - sc.startedAt
    const fade = Math.max(0, Math.min(1, age / 260, (sc.durationMs - age) / 420))
    const th = sc.theme
    const mesh = inst.current
    if (!mesh) return

    // 新的一次大招：重置粒子、幾何、顏色
    if (shown.current !== sc) {
      shown.current = sc
      parts.current = makeParticles(Math.min(MAX, th.count))
      let g = geoms.get(th.shape)
      if (!g) { g = geometryFor(th.shape); geoms.set(th.shape, g) }
      mesh.geometry = g
      mesh.count = parts.current.length
      const pal = th.palette ?? [sc.color]
      for (let i = 0; i < parts.current.length; i++) mesh.setColorAt(i, col.set(pal[i % pal.length]))
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true
      if (dome.current) (dome.current.material as THREE.MeshBasicMaterial).color.set(th.sky)
    }
    if (dome.current) {
      dome.current.position.copy(state.camera.position)
      const domeMat = dome.current.material as THREE.MeshBasicMaterial
      domeMat.opacity = Math.min(0.92, 0.88 * fade)
      if (age < 220) {
        col.set(th.sky).lerp(new THREE.Color(sc.color), (1 - age / 220) * 0.45)
        domeMat.color.copy(col)
      } else {
        domeMat.color.set(th.sky)
      }
    }
    if (rings.current) {
      rings.current.visible = !!th.rings
      const burstScale = 1 + Math.max(0, 1 - age / 400) * 0.25
      rings.current.scale.setScalar(burstScale)
      rings.current.children.forEach((c, i) => {
        c.rotation.z = state.clock.elapsedTime * (0.4 + i * 0.25) * (i % 2 ? -1 : 1)
        c.rotation.x = 0.15 * Math.sin(state.clock.elapsedTime * 0.7 + i)
        const m = (c as THREE.Mesh).material as THREE.MeshBasicMaterial
        m.opacity = 0.55 * fade
        m.color.set(sc.color)
      })
    }
    if (shockRef.current) {
      const shT = Math.min(1, age / 550)
      shockRef.current.visible = age < 560
      shockRef.current.scale.setScalar(1 + shT * 27)
      const sm = shockRef.current.material as THREE.MeshBasicMaterial
      sm.opacity = (1 - shT) * 0.78
      sm.color.set(sc.color)
    }
    if (shockRef2.current) {
      const a2 = age - 140
      const shT2 = Math.max(0, Math.min(1, a2 / 620))
      shockRef2.current.visible = a2 > 0 && a2 < 630
      shockRef2.current.scale.setScalar(1 + shT2 * 30)
      const sm2 = shockRef2.current.material as THREE.MeshBasicMaterial
      sm2.opacity = (1 - shT2) * 0.65
      sm2.color.set('#fde047')
    }
    if (groundRingRef.current) {
      const pulse = 1 + Math.sin(state.clock.elapsedTime * 6) * 0.08 + Math.max(0, 1 - age / 480) * 0.35
      groundRingRef.current.scale.setScalar(pulse)
      groundRingRef.current.rotation.z = -state.clock.elapsedTime * 0.8
      const gm = groundRingRef.current.material as THREE.MeshBasicMaterial
      gm.opacity = 0.62 * fade
      gm.color.set(sc.color)
    }
    if (raysRef.current) {
      raysRef.current.rotation.z = state.clock.elapsedTime * 0.22
      const rayBoost = age < 450 ? 0.36 * (1 - age / 450) + 0.08 : 0.11 + 0.05 * Math.sin(state.clock.elapsedTime * 5)
      raysRef.current.children.forEach((c, idx) => {
        const rm = (c as THREE.Mesh).material as THREE.MeshBasicMaterial
        rm.opacity = rayBoost * fade
        rm.color.set(idx % 3 === 0 ? sc.color : idx % 3 === 1 ? '#ffffff' : '#fde047')
      })
    }

    const dt = Math.min(0.05, delta)
    const t = state.clock.elapsedTime
    parts.current.forEach((p, i) => {
      let x = p.x, y = p.y
      const z = p.z
      let sx = th.size, sy = th.size, sz = th.size, rotZ = 0, rotX = 0
      switch (th.motion) {
        case 'rise': p.y += th.speed * p.v * dt; if (p.y > 24) { p.y = -6; p.x = rnd(-30, 30) } x = p.x + Math.sin(t + p.ph) * 0.6; y = p.y; break
        case 'fall': p.y -= th.speed * p.v * dt; if (p.y < -6) { p.y = 24; p.x = rnd(-30, 30) } x = p.x + Math.sin(t * 0.8 + p.ph) * 0.5; y = p.y; rotZ = t * p.v + p.ph; rotX = t * 0.6 + p.ph; break
        case 'orbit': { const a = p.a + t * th.speed * p.v; x = Math.cos(a) * p.r * 1.3; y = 6 + Math.sin(a) * p.r * 0.7; sx = sy = sz = th.size * (0.6 + 0.7 * Math.abs(Math.sin(t * 2 + p.ph))); break }
        case 'drift': p.x += th.speed * p.v * dt; p.y -= th.speed * 0.25 * dt; if (p.x > 32) p.x = -32; if (p.y < -6) p.y = 24; x = p.x; y = p.y + Math.sin(t * 1.3 + p.ph) * 0.8; rotZ = t + p.ph; rotX = Math.sin(t * 2 + p.ph); break
        case 'fly': p.x += th.speed * p.v * dt; p.y -= th.speed * p.v * dt * 0.35; if (p.x > 34 || p.y < -8) { p.x = -34; p.y = rnd(6, 26) } x = p.x; y = p.y; rotZ = -1.2; sy = th.shape === 'streak' ? 3.2 : th.size; break
        case 'flash': { const on = Math.sin(t * 9 * p.v + p.ph) > 0.55; x = p.x; y = 7; sy = on ? 15 : 0; sx = sz = on ? th.size : 0.001; rotZ = (p.ph - 3) * 0.1; break }
      }
      dummy.position.set(x, y, z)
      dummy.rotation.set(rotX, 0, rotZ)
      dummy.scale.set(sx * fade, sy * fade, sz * fade)
      dummy.updateMatrix()
      mesh.setMatrixAt(i, dummy.matrix)
    })
    mesh.instanceMatrix.needsUpdate = true
  })

  return (
    <group ref={root} visible={false}>
      <mesh ref={dome} renderOrder={-10} frustumCulled={false}>
        <sphereGeometry args={[220, 24, 16]} />
        <meshBasicMaterial color="#000000" side={THREE.BackSide} transparent opacity={0} depthWrite={false} fog={false} />
      </mesh>
      <group ref={rings} position={[0, 6, -14]}>
        {[13, 18, 24].map((r, i) => (
          <mesh key={i}>
            <torusGeometry args={[r, 0.12 + i * 0.05, 8, 72]} />
            <meshBasicMaterial transparent opacity={0} blending={THREE.AdditiveBlending} depthWrite={false} fog={false} />
          </mesh>
        ))}
      </group>
      <mesh ref={shockRef} position={[0, 5.5, -10]} visible={false}>
        <ringGeometry args={[0.85, 1.0, 48]} />
        <meshBasicMaterial transparent opacity={0} blending={THREE.AdditiveBlending} side={THREE.DoubleSide} depthWrite={false} fog={false} />
      </mesh>
      <mesh ref={shockRef2} position={[0, 5.5, -10]} visible={false}>
        <ringGeometry args={[0.88, 1.0, 48]} />
        <meshBasicMaterial transparent opacity={0} blending={THREE.AdditiveBlending} side={THREE.DoubleSide} depthWrite={false} fog={false} />
      </mesh>
      <mesh ref={groundRingRef} position={[0, 0.25, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[8.5, 13.5, 64]} />
        <meshBasicMaterial transparent opacity={0} blending={THREE.AdditiveBlending} side={THREE.DoubleSide} depthWrite={false} fog={false} />
      </mesh>
      <group ref={raysRef} position={[0, 6, -18]}>
        {Array.from({ length: 18 }, (_, i) => {
          const a = (i / 18) * Math.PI * 2
          return (
            <mesh key={i} position={[Math.cos(a) * 14, Math.sin(a) * 14, 0]} rotation={[0, 0, a]}>
              <planeGeometry args={[32, i % 3 === 0 ? 1.35 : 0.72]} />
              <meshBasicMaterial transparent opacity={0} blending={THREE.AdditiveBlending} side={THREE.DoubleSide} depthWrite={false} fog={false} />
            </mesh>
          )
        })}
      </group>
      <instancedMesh ref={inst} args={[undefined as any, undefined as any, MAX]} frustumCulled={false}>
        <meshBasicMaterial transparent opacity={0.9} depthWrite={false} fog={false} side={THREE.DoubleSide} />
      </instancedMesh>
    </group>
  )
}
