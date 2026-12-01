import { useFrame } from '@react-three/fiber'
import { memo, useEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { removeFx, runtime } from '../game/runtime'
import { useGameStore } from '../game/store'
import { tc } from '../game/content'
import { zouLast } from '../game/skills/hakuriSkills'
import { allFeathers } from '../game/skills/animeGachaSkills'
import { PLAYER_COLORS, type CharacterId, type FxItem, type Projectile, type Summon, type Zone } from '../game/types'
import { ClassmateAvatar, ClassmateModel3D } from './ClassmateAvatar'
import { RaloudWheel3D } from './RaloudWheel3D'
import { ZhongliMeteor3D } from './ZhongliMeteor3D'
import { activeClassmateUltBursts, type ClassmateUltBurst } from '../game/classmateUltEffect'
import { getCharVfxProfile } from '../game/charAttackVfx'
import { resolveStage } from '../game/stages'
import { buildProportionalStageBoundaries, createStageBoundaryDebugHelper } from '../game/combat/StageBlastZoneBuilder'

const ADD = THREE.AdditiveBlending
const age01 = (it: FxItem) => (performance.now() - it.createdAt) / it.ttl
const easeOut = (t: number) => 1 - Math.pow(1 - t, 3)

function ShardGeo({ shape }: { shape: 'box' | 'octa' | 'tetra' | 'ico' }) {
  if (shape === 'box') return <boxGeometry args={[1, 1, 1]} />
  if (shape === 'tetra') return <tetrahedronGeometry args={[1.05, 0]} />
  if (shape === 'ico') return <icosahedronGeometry args={[0.92, 0]} />
  return <octahedronGeometry args={[1, 0]} />
}

function Slash({ it }: { it: FxItem }) {
  const mesh = useRef<THREE.Group>(null)
  const mat = useRef<THREE.MeshStandardMaterial>(null)
  const coreMat = useRef<THREE.MeshBasicMaterial>(null)
  const prof = getCharVfxProfile(it.char)
  const r = it.radius ?? 1.5
  const arc = prof.arcSpan
  const pri = it.color || prof.primary
  const sec = prof.secondary
  const motif = prof.motif

  useFrame(() => {
    const t = age01(it)
    if (t >= 1) return removeFx(it.id)
    const op = (1 - t) * 0.95
    if (mat.current) mat.current.opacity = op
    if (coreMat.current) coreMat.current.opacity = (1 - t) * 0.92
    if (mesh.current) {
      mesh.current.scale.set(0.9 + easeOut(t) * 0.56, 0.85 + easeOut(t) * 0.74, 0.85 + easeOut(t) * 0.74)
      mesh.current.rotation.x = -0.45 + easeOut(t) * 0.96
    }
  })

  return (
    <group position={it.pos} rotation={[0, it.yaw ?? 0, 0]}>
      <group rotation={[(it.plane === 'vertical' ? 0 : (it.tilt ?? 0) * 2), 0, 0]} scale={[1, it.flip ? -1 : 1, 1]}>
        <group ref={mesh}>
          {motif === 'pixel_voxel' ? (
            <>
              {[-0.68, -0.34, 0, 0.34, 0.68].map((a, i) => (
                <mesh key={i} position={[0, Math.sin(a) * r * 0.9, Math.cos(a) * r * 0.9]} rotation={[a, a * 0.8, 0]}>
                  <boxGeometry args={[0.27, 0.27, 0.27]} />
                  <meshStandardMaterial ref={i === 0 ? mat : undefined} color={i % 2 === 0 ? pri : sec} emissive={pri} emissiveIntensity={1.2} transparent blending={ADD} depthWrite={false} />
                </mesh>
              ))}
            </>
          ) : motif === 'thunder_zig' ? (
            <>
              {/* 閃電鋸齒雷弧＋四面電光尖刺 */}
              <mesh rotation={[0, Math.PI / 2, -arc / 2]} scale={[1, 1, 0.5]}>
                <torusGeometry args={[r * 0.88, Math.max(0.09, r * 0.11), 4, 7, arc]} />
                <meshStandardMaterial ref={mat} color={pri} emissive={pri} emissiveIntensity={1.5} transparent blending={ADD} depthWrite={false} />
              </mesh>
              <mesh rotation={[0.14, Math.PI / 2, -arc / 2 + 0.06]} scale={[1, 1, 0.38]}>
                <torusGeometry args={[r * 0.94, Math.max(0.05, r * 0.06), 4, 6, arc - 0.1]} />
                <meshBasicMaterial ref={coreMat} color={sec} transparent opacity={0.95} blending={ADD} depthWrite={false} />
              </mesh>
              {[-0.5, -0.15, 0.2, 0.52].map((a, i) => (
                <mesh key={i} position={[(i % 2 ? 0.15 : -0.15), Math.sin(a) * r * 0.96, Math.cos(a) * r * 0.96]} rotation={[a * 1.4, i, 0.4]}>
                  <coneGeometry args={[0.09, 0.42, 4]} />
                  <meshBasicMaterial color={i % 2 === 0 ? '#ffffff' : sec} transparent opacity={0.92} blending={ADD} depthWrite={false} />
                </mesh>
              ))}
            </>
          ) : motif === 'frost_prism' ? (
            <>
              {/* 冰晶六角稜鏡劍弧＋寒霜冰錐 */}
              <mesh rotation={[0, Math.PI / 2, -arc / 2]} scale={[1, 1, 0.56]}>
                <torusGeometry args={[r * 0.86, Math.max(0.11, r * 0.13), 6, 12, arc]} />
                <meshStandardMaterial ref={mat} color={pri} emissive={pri} emissiveIntensity={1.35} transparent blending={ADD} depthWrite={false} />
              </mesh>
              <mesh rotation={[-0.12, Math.PI / 2, -arc / 2 + 0.08]} scale={[1, 1, 0.42]}>
                <torusGeometry args={[r * 0.92, Math.max(0.05, r * 0.065), 6, 10, arc - 0.14]} />
                <meshBasicMaterial ref={coreMat} color="#e0f2fe" transparent opacity={0.94} blending={ADD} depthWrite={false} />
              </mesh>
              {[-0.42, 0, 0.42].map((a, i) => (
                <mesh key={i} position={[0, Math.sin(a) * r * 1.02, Math.cos(a) * r * 1.02]} rotation={[a, 0, Math.PI / 4]} scale={[0.7, 1.8, 0.7]}>
                  <octahedronGeometry args={[0.16, 0]} />
                  <meshBasicMaterial color={i === 1 ? '#ffffff' : sec} transparent opacity={0.9} blending={ADD} depthWrite={false} />
                </mesh>
              ))}
            </>
          ) : motif === 'flame_spiral' ? (
            <>
              {/* 雙重烈焰螺旋火弧＋火星流 */}
              <mesh rotation={[0, Math.PI / 2, -arc / 2]} scale={[1, 1, 0.68]}>
                <torusGeometry args={[r * 0.85, Math.max(0.14, r * 0.16), 8, 20, arc]} />
                <meshStandardMaterial ref={mat} color={pri} emissive={pri} emissiveIntensity={1.45} transparent blending={ADD} depthWrite={false} />
              </mesh>
              <mesh rotation={[0.24, Math.PI / 2, -arc / 2 + 0.1]} scale={[1, 1, 0.52]}>
                <torusGeometry args={[r * 0.72, Math.max(0.08, r * 0.09), 8, 16, arc - 0.12]} />
                <meshBasicMaterial ref={coreMat} color={sec} transparent opacity={0.92} blending={ADD} depthWrite={false} />
              </mesh>
              {[-0.45, -0.1, 0.25, 0.55].map((a, i) => (
                <mesh key={i} position={[(i - 1.5) * 0.09, Math.sin(a) * r * 0.95, Math.cos(a) * r * 0.95]}>
                  <dodecahedronGeometry args={[0.14, 0]} />
                  <meshBasicMaterial color={i % 2 === 0 ? sec : pri} transparent opacity={0.88} blending={ADD} depthWrite={false} />
                </mesh>
              ))}
            </>
          ) : motif === 'void_abyss' ? (
            <>
              {/* 虛空暗影裂隙雙交叉刃＋黑核外光 */}
              <mesh rotation={[0.18, Math.PI / 2, -arc / 2]} scale={[1, 1, 0.54]}>
                <torusGeometry args={[r * 0.9, Math.max(0.12, r * 0.14), 6, 18, arc]} />
                <meshStandardMaterial ref={mat} color={pri} emissive={sec} emissiveIntensity={1.4} transparent blending={ADD} depthWrite={false} />
              </mesh>
              <mesh rotation={[-0.22, Math.PI / 2, -arc / 2 + 0.06]} scale={[1, 1, 0.44]}>
                <torusGeometry args={[r * 0.84, Math.max(0.06, r * 0.07), 6, 16, arc - 0.1]} />
                <meshBasicMaterial ref={coreMat} color={sec} transparent opacity={0.92} blending={ADD} depthWrite={false} />
              </mesh>
              {[-0.3, 0.3].map((a, i) => (
                <mesh key={i} position={[0, Math.sin(a) * r * 0.94, Math.cos(a) * r * 0.94]} rotation={[a, 0.5, 0]}>
                  <octahedronGeometry args={[0.19, 0]} />
                  <meshBasicMaterial color={sec} wireframe transparent opacity={0.9} />
                </mesh>
              ))}
            </>
          ) : motif === 'sound_wave' ? (
            <>
              {/* 音律多軌共振音波環 */}
              {[0.72, 0.88, 1.02].map((mul, i) => (
                <mesh key={i} rotation={[(i - 1) * 0.14, Math.PI / 2, -arc / 2]} scale={[1, 1, 0.58]}>
                  <torusGeometry args={[r * mul, Math.max(0.045, r * (i === 1 ? 0.095 : 0.05)), 8, 22, arc]} />
                  {i === 1 ? (
                    <meshStandardMaterial ref={mat} color={pri} emissive={pri} emissiveIntensity={1.35} transparent blending={ADD} depthWrite={false} />
                  ) : (
                    <meshBasicMaterial ref={i === 0 ? coreMat : undefined} color={i === 0 ? sec : '#ffffff'} transparent opacity={0.88} blending={ADD} depthWrite={false} />
                  )}
                </mesh>
              ))}
            </>
          ) : motif === 'cyber_beam' ? (
            <>
              {/* 科幻光束幾何切線＋全息數據環 */}
              <mesh rotation={[0, Math.PI / 2, -arc / 2]} scale={[1, 1, 0.48]}>
                <torusGeometry args={[r * 0.9, Math.max(0.09, r * 0.11), 4, 14, arc]} />
                <meshStandardMaterial ref={mat} color={pri} emissive={pri} emissiveIntensity={1.5} transparent blending={ADD} depthWrite={false} />
              </mesh>
              <mesh rotation={[0, Math.PI / 2, -arc / 2]} scale={[1, 1, 0.48]}>
                <torusGeometry args={[r * 0.96, 0.035, 4, 14, arc]} />
                <meshBasicMaterial ref={coreMat} color="#ffffff" transparent opacity={0.95} blending={ADD} depthWrite={false} />
              </mesh>
              {[-0.4, 0, 0.4].map((a, i) => (
                <mesh key={i} position={[0, Math.sin(a) * r, Math.cos(a) * r]} rotation={[a, 0, 0]}>
                  <boxGeometry args={[0.06, 0.08, 0.42]} />
                  <meshBasicMaterial color={sec} transparent opacity={0.92} blending={ADD} depthWrite={false} />
                </mesh>
              ))}
            </>
          ) : motif === 'bubble_aqua' ? (
            <>
              {/* 水流泡泡晶球弧 */}
              <mesh rotation={[0, Math.PI / 2, -arc / 2]} scale={[1, 1, 0.62]}>
                <torusGeometry args={[r * 0.84, Math.max(0.11, r * 0.13), 10, 22, arc]} />
                <meshStandardMaterial ref={mat} color={pri} emissive={pri} emissiveIntensity={1.25} transparent blending={ADD} depthWrite={false} />
              </mesh>
              {[-0.52, -0.18, 0.18, 0.52].map((a, i) => (
                <mesh key={i} position={[(i % 2 ? 0.12 : -0.12), Math.sin(a) * r * 0.94, Math.cos(a) * r * 0.94]}>
                  <sphereGeometry args={[i % 2 === 0 ? 0.17 : 0.12, 10, 8]} />
                  <meshBasicMaterial ref={i === 0 ? coreMat : undefined} color={i % 2 === 0 ? sec : '#ffffff'} transparent opacity={0.85} blending={ADD} depthWrite={false} />
                </mesh>
              ))}
            </>
          ) : motif === 'card_diamond' ? (
            <>
              {/* 符卡／寶石菱形陣列斬弧 */}
              <mesh rotation={[0, Math.PI / 2, -arc / 2]} scale={[1, 1, 0.58]}>
                <torusGeometry args={[r * 0.85, Math.max(0.1, r * 0.12), 6, 14, arc]} />
                <meshStandardMaterial ref={mat} color={pri} emissive={pri} emissiveIntensity={1.35} transparent blending={ADD} depthWrite={false} />
              </mesh>
              {[-0.46, -0.15, 0.15, 0.46].map((a, i) => (
                <mesh key={i} position={[0, Math.sin(a) * r * 0.96, Math.cos(a) * r * 0.96]} rotation={[a, 0, Math.PI / 4]} scale={[0.25, 1.15, 0.85]}>
                  <boxGeometry args={[0.24, 0.24, 0.24]} />
                  <meshBasicMaterial ref={i === 0 ? coreMat : undefined} color={i % 2 === 0 ? sec : '#ffffff'} transparent opacity={0.92} blending={ADD} depthWrite={false} />
                </mesh>
              ))}
            </>
          ) : motif === 'star_ribbon' ? (
            <>
              {/* 星芒雙層流光緞帶 */}
              <mesh rotation={[0, Math.PI / 2, -arc / 2]} scale={[1, 1, 0.62]}>
                <torusGeometry args={[r * 0.84, Math.max(0.11, r * 0.13), 8, 20, arc]} />
                <meshStandardMaterial ref={mat} color={pri} emissive={pri} emissiveIntensity={1.3} transparent blending={ADD} depthWrite={false} />
              </mesh>
              <mesh rotation={[0.2, Math.PI / 2, -arc / 2 + 0.08]} scale={[1, 1, 0.48]}>
                <torusGeometry args={[r * 0.64, Math.max(0.06, r * 0.07), 6, 16, arc - 0.12]} />
                <meshBasicMaterial ref={coreMat} color={sec} transparent opacity={0.9} blending={ADD} depthWrite={false} />
              </mesh>
              {[-0.44, 0, 0.44].map((a, i) => (
                <mesh key={i} position={[(i - 1) * 0.12, Math.sin(a) * r, Math.cos(a) * r]} rotation={[a, i * 0.7, 0]}>
                  <octahedronGeometry args={[0.18, 0]} />
                  <meshBasicMaterial color={i === 1 ? '#ffffff' : sec} transparent opacity={0.92} blending={ADD} depthWrite={false} />
                </mesh>
              ))}
            </>
          ) : motif === 'katana_moon' ? (
            <>
              {/* 銳利居合月牙刀光＋副色殘刃＋碎星 */}
              <mesh rotation={[0, Math.PI / 2, -arc / 2]} scale={[1, 1, 0.52]}>
                <torusGeometry args={[r * 0.9, Math.max(0.1, r * 0.13), 8, 24, arc]} />
                <meshStandardMaterial ref={mat} color={pri} emissive={pri} emissiveIntensity={1.4} roughness={0.18} transparent blending={ADD} depthWrite={false} />
              </mesh>
              <mesh rotation={[0.08, Math.PI / 2, -arc / 2 + 0.06]} scale={[1, 1, 0.38]}>
                <torusGeometry args={[r * 0.96, Math.max(0.05, r * 0.06), 6, 20, arc - 0.14]} />
                <meshBasicMaterial ref={coreMat} color={sec} transparent opacity={0.95} blending={ADD} depthWrite={false} />
              </mesh>
              {[-0.38, 0.12, 0.46].map((a, i) => (
                <mesh key={i} position={[(i - 1) * 0.1, Math.sin(a) * r * 1.0, Math.cos(a) * r * 1.0]} rotation={[a, i, 0]}>
                  <tetrahedronGeometry args={[0.16, 0]} />
                  <meshBasicMaterial color={i === 1 ? '#ffffff' : sec} transparent opacity={0.92} blending={ADD} depthWrite={false} />
                </mesh>
              ))}
            </>
          ) : (
            <>
              {/* impact_shock：重拳破空雙氣壓震波弧 */}
              <mesh rotation={[0, Math.PI / 2, -arc / 2]} scale={[1, 1, 0.64]}>
                <torusGeometry args={[r * 0.84, Math.max(0.14, r * 0.16), 8, 22, arc]} />
                <meshStandardMaterial ref={mat} color={pri} emissive={pri} emissiveIntensity={1.38} transparent blending={ADD} depthWrite={false} />
              </mesh>
              <mesh rotation={[-0.16, Math.PI / 2, -arc / 2 + 0.08]} scale={[1, 1, 0.44]}>
                <torusGeometry args={[r * 0.9, Math.max(0.06, r * 0.075), 6, 18, arc - 0.14]} />
                <meshBasicMaterial ref={coreMat} color={sec} transparent opacity={0.9} blending={ADD} depthWrite={false} />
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
  const mat = useRef<THREE.MeshStandardMaterial>(null)
  const mat2 = useRef<THREE.MeshBasicMaterial>(null)
  const domeMat = useRef<THREE.MeshBasicMaterial>(null)
  const R = it.radius ?? 2
  const prof = getCharVfxProfile(it.char)
  const segs = prof.ringSides
  const pri = it.color || prof.primary
  const sec = prof.secondary
  useFrame(() => {
    const t = age01(it)
    if (t >= 1) return removeFx(it.id)
    if (mat.current) mat.current.opacity = (1 - t) * 0.92
    if (mat2.current) mat2.current.opacity = (1 - t) * 0.68
    if (domeMat.current) domeMat.current.opacity = Math.max(0, (1 - t * 1.35) * 0.26)
    if (mesh.current) {
      const s = Math.max(0.08, R * easeOut(t))
      mesh.current.scale.setScalar(s)
      mesh.current.rotation.y = t * 1.5
    }
  })
  return (
    <group ref={mesh} position={it.pos}>
      <mesh rotation={[-Math.PI / 2, 0, 0]}>
        <torusGeometry args={[0.92, 0.085, 8, segs]} />
        <meshStandardMaterial ref={mat} color={pri} emissive={pri} emissiveIntensity={1.35} transparent blending={ADD} depthWrite={false} />
      </mesh>
      <mesh rotation={[0.28, 0, 0.18]}>
        <torusGeometry args={[0.95, 0.055, 6, segs]} />
        <meshBasicMaterial ref={mat2} color={sec} transparent opacity={0.68} blending={ADD} depthWrite={false} />
      </mesh>
      <mesh>
        <icosahedronGeometry args={[0.78, 1]} />
        <meshBasicMaterial ref={domeMat} color={pri} transparent opacity={0.22} blending={ADD} depthWrite={false} />
      </mesh>
    </group>
  )
}

function Burst({ it }: { it: FxItem }) {
  const pts = useRef<THREE.Points>(null)
  const mat = useRef<THREE.PointsMaterial>(null)
  const shardsRef = useRef<THREE.Group>(null)
  const flash = useRef<THREE.Group>(null)
  const showFlash = (it.count ?? 16) >= 10
  const prof = getCharVfxProfile(it.char)
  const pri = it.color || prof.primary
  const sec = prof.secondary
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
      vel[i * 3 + 2] = (Math.random() - 0.5) * sp * 0.75
    }
    // 3D 立體飛濺菱形碎片（帶 Z 軸景深與 3D 翻滾速度）
    const shardN = Math.min(IS_MOBILE_FX ? 5 : 9, Math.max(4, Math.round(n * 0.42)))
    const shards = Array.from({ length: shardN }, (_, i) => {
      const a = (i / shardN) * Math.PI * 2 + Math.random() * 0.5
      const elev = (Math.random() - 0.35) * 1.1
      const sp = (it.speed ?? 5) * (0.55 + Math.random() * 0.65)
      return {
        vx: Math.cos(a) * Math.cos(elev) * sp,
        vy: Math.sin(elev) * sp + 1.4,
        vz: Math.sin(a) * Math.cos(elev) * sp * 0.85,
        rx: (Math.random() - 0.5) * 14,
        ry: (Math.random() - 0.5) * 14,
        sc: (it.size ?? 0.18) * (0.65 + Math.random() * 0.7),
      }
    })
    return { pos, vel, n, shards }
  }, [])
  const last = useRef(performance.now())
  useFrame(() => {
    const now = performance.now()
    const dt = Math.min(0.05, (now - last.current) / 1000)
    last.current = now
    const t = age01(it)
    if (t >= 1) return removeFx(it.id)
    const { pos, vel, n, shards } = data
    const drag = Math.pow(0.05, dt)
    for (let i = 0; i < n; i++) {
      vel[i * 3] *= drag; vel[i * 3 + 1] = vel[i * 3 + 1] * drag - 6 * dt; vel[i * 3 + 2] *= drag
      pos[i * 3] += vel[i * 3] * dt; pos[i * 3 + 1] += vel[i * 3 + 1] * dt; pos[i * 3 + 2] += vel[i * 3 + 2] * dt
    }
    const g = pts.current?.geometry.attributes.position
    if (g) g.needsUpdate = true
    if (mat.current) mat.current.opacity = 1 - t
    if (shardsRef.current) {
      const e = easeOut(t)
      const scFade = Math.max(0.02, 1 - t * 0.88)
      shardsRef.current.children.forEach((c, i) => {
        const s = shards[i]
        if (!s) return
        const dist = e * 0.42
        c.position.set(s.vx * dist, s.vy * dist - t * t * 1.1, s.vz * dist)
        c.rotation.set(s.rx * t, s.ry * t, s.rx * 0.5 * t)
        c.scale.setScalar(s.sc * scFade)
      })
    }
    if (flash.current) {
      flash.current.visible = showFlash && t < 0.36
      if (flash.current.visible) {
        const ft = t / 0.36
        flash.current.scale.setScalar(0.5 + easeOut(ft) * 1.65)
        flash.current.rotation.set(ft * 0.8, ft * 1.2, ft * 0.5)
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
        <pointsMaterial ref={mat} color={pri} size={it.size ?? 0.2} transparent blending={ADD} depthWrite={false} sizeAttenuation />
      </points>
      <group ref={shardsRef} position={it.pos}>
        {data.shards.map((_, i) => (
          <mesh key={i}>
            <ShardGeo shape={prof.shardShape} />
            <meshBasicMaterial color={i % 3 === 0 ? '#ffffff' : i % 2 === 0 ? sec : pri} transparent opacity={0.92} blending={ADD} depthWrite={false} />
          </mesh>
        ))}
      </group>
      {showFlash && (
        <group ref={flash} position={it.pos}>
          {/* 3D 立體六向星芒爆閃＋角色主副色核心能量球 */}
          <mesh><ShardGeo shape={prof.shardShape} /><meshBasicMaterial color="#ffffff" transparent opacity={0.92} blending={ADD} depthWrite={false} /></mesh>
          <mesh><boxGeometry args={[1.45, 0.14, 0.14]} /><meshBasicMaterial color={sec} transparent opacity={0.9} blending={ADD} depthWrite={false} /></mesh>
          <mesh><boxGeometry args={[0.14, 1.45, 0.14]} /><meshBasicMaterial color={pri} transparent opacity={0.9} blending={ADD} depthWrite={false} /></mesh>
          <mesh><boxGeometry args={[0.14, 0.14, 1.45]} /><meshBasicMaterial color={sec} transparent opacity={0.85} blending={ADD} depthWrite={false} /></mesh>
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

type BeamStyle = 'flame' | 'tongue' | 'blackwhip' | 'shockwave' | 'lightning' | 'iaslash' | 'water' | 'laser'
function classifyBeam(it: FxItem): BeamStyle {
  const c = it.char
  const col = (it.color ?? '').toLowerCase()
  if (c === 'ruri' || c === 'hutao' || c === 'firefly' || c === 'mario' || c === 'creeper' || c === 'bakugo' || c === 'sean' || c === 'sbAries') return 'flame'
  if (c === 'frogger' || c === 'ladyfrog' || c === 'omnelle' || c === 'omnom') return 'tongue'
  if (c === 'deku') return col === '#0f172a' || col === '#ef4444' ? 'blackwhip' : 'shockwave'
  if (c === 'kiyoka' || c === 'sojo' || c === 'raiden' || c === 'ichi' || c === 'kotone' || c === 'genichiro' || c === 'nathaniel' || (c === 'isshin' && (col === '#fde047' || col === '#facc15'))) return 'lightning'
  if (c === 'hakuri') {
    if (col === '#3b82f6' || col === '#60a5fa') return 'water'
    if (col === '#f9a8d4' || col === '#f472b6') return 'flame'
    return 'iaslash'
  }
  if (c === 'angelo' || c === 'molly') return 'water'
  if (c && getCharVfxProfile(c).motif === 'katana_moon') return 'iaslash'
  return 'laser'
}

function Beam({ it }: { it: FxItem }) {
  const root = useRef<THREE.Group>(null)
  const outer = useRef<THREE.Mesh>(null)
  const core = useRef<THREE.Mesh>(null)
  const muzzle = useRef<THREE.Mesh>(null)
  const ring1 = useRef<THREE.Mesh>(null)
  const ring2 = useRef<THREE.Mesh>(null)
  const puffs = useRef<(THREE.Mesh | null)[]>([])
  const boltSegRefs = useRef<(THREE.Group | null)[]>([])
  const boltBranchRefs = useRef<(THREE.Group | null)[]>([])
  const boltOuterMats = useRef<(THREE.MeshBasicMaterial | null)[]>([])
  const boltCoreMats = useRef<(THREE.MeshBasicMaterial | null)[]>([])
  const L = it.length ?? 16
  const R = it.radius ?? 0.5
  const bStyle = classifyBeam(it)
  const isSpiritFlame = it.char === 'ruri' && (it.color === '#67e8f9' || it.color === '#818cf8')
  const euler = useMemo(() => new THREE.Euler(-(it.tilt ?? 0), it.yaw ?? 0, 0, 'YXZ'), [it.tilt, it.yaw])

  const boltPts = useMemo(() => {
    if (bStyle !== 'lightning' && bStyle !== 'blackwhip') return []
    const segs = Math.max(6, Math.min(14, Math.round(L * 1.4)))
    const seed = (it.id as number) * 17.31
    return Array.from({ length: segs + 1 }, (_, i) => {
      const u = i / segs
      const amp = i === 0 || i === segs ? 0 : R * (bStyle === 'blackwhip' ? 1.15 : 1.35)
      return {
        x: Math.sin(seed + i * 43.7) * amp,
        y: Math.cos(seed + i * 29.1) * amp,
        z: u * L,
      }
    })
  }, [bStyle, L, R, it.id])

  useFrame(() => {
    const t = age01(it)
    if (t >= 1) return removeFx(it.id)
    const w = (1 - t) * (t < 0.12 ? t / 0.12 : 1)
    if (bStyle === 'lightning') {
      const step = Math.floor(performance.now() / 36)
      const seed = (it.id as number) * 17.31 + step * 7.13
      const reach = Math.min(1, t / 0.16)
      const segN = Math.max(1, boltPts.length - 1)
      const flicker = Math.sin(step * 11.7 + (it.id as number)) > -0.75 ? 1 : 0.42
      const fade = (1 - t) * flicker
      let prevX = 0, prevY = 0
      for (let i = 0; i < segN; i++) {
        const g = boltSegRefs.current[i]
        if (!g) continue
        const uNext = (i + 1) / segN
        const uMid = (i + 0.5) / segN
        const visible = i / segN <= reach
        g.visible = visible
        if (!visible) continue
        const ampNext = i + 1 === segN ? 0 : R * 1.45
        const nextX = Math.sin(seed + (i + 1) * 43.7) * ampNext
        const nextY = Math.cos(seed + (i + 1) * 29.1) * ampNext
        const dx = nextX - prevX
        const dy = nextY - prevY
        const dz = L / segN
        const pulse = (0.75 + 0.55 * Math.sin(step * 5.3 + i * 1.9)) * (1 - t * 0.45)
        g.position.set((prevX + nextX) * 0.5, (prevY + nextY) * 0.5, uMid * L)
        g.rotation.set(Math.atan2(dy, dz), -Math.atan2(dx, dz), step * 0.4 + i)
        g.scale.set(pulse, 1, pulse)
        const om = boltOuterMats.current[i]
        const cm = boltCoreMats.current[i]
        if (om) om.opacity = 0.72 * fade
        if (cm) cm.opacity = 0.96 * fade
        prevX = nextX
        prevY = nextY
      }
      for (let bi = 0; bi < boltBranchRefs.current.length; bi++) {
        const bg = boltBranchRefs.current[bi]
        if (!bg) continue
        const brU = 0.25 + bi * 0.24
        const flashOn = brU <= reach && Math.sin(step * 4.7 + bi * 3.1) > -0.25
        bg.visible = flashOn
        if (flashOn) {
          const side = ((bi + step) % 2 === 0 ? 1 : -1)
          bg.position.set(Math.sin(seed + bi * 13) * R * 0.6, Math.cos(seed + bi * 9) * R * 0.6, brU * L)
          bg.rotation.set(side * (0.45 + Math.sin(step + bi) * 0.25), side * 0.5, step * 0.7)
          bg.scale.setScalar((0.75 + Math.sin(step * 3 + bi) * 0.3) * (1 - t * 0.6))
        }
      }
      if (muzzle.current) {
        muzzle.current.rotation.set(step * 0.9, step * 1.3, 0)
        muzzle.current.scale.setScalar(0.8 + 0.65 * Math.abs(Math.sin(performance.now() * 0.04)) * (1 - t * 0.5))
          ; (muzzle.current.material as THREE.MeshBasicMaterial).opacity = 0.95 * fade
      }
      return
    }
    if (bStyle === 'flame' || bStyle === 'water') {
      // 噴火／水流：一團一團往前翻滾膨脹的火球與火舌（越往外越大），絕不是筆直死板的雷射圓柱
      const now = performance.now() * 0.015
      puffs.current.forEach((m, i) => {
        if (!m) return
        const n = puffs.current.length || 1
        const flow = ((i / n) + t * 0.85) % 1
        const z = flow * L
        const spread = (0.38 + flow * 1.65) * R * (0.75 + 0.35 * w)
        const wobbleX = Math.sin(now + i * 2.1) * R * 0.28 * flow
        const wobbleY = Math.cos(now * 1.2 + i * 1.7) * R * 0.24 * flow + (bStyle === 'flame' ? flow * flow * 0.35 : -flow * flow * 0.2)
        m.position.set(wobbleX, wobbleY, z)
        m.scale.set(spread * 1.15, spread * 0.95, spread * 1.45)
        m.rotation.z = now * 0.5 + i
        const mat = m.material as THREE.MeshBasicMaterial
        if (mat) mat.opacity = Math.sin(flow * Math.PI) * (1 - t * 0.85) * 0.9
      })
      if (outer.current) {
        outer.current.scale.set(0.75 + w * 0.5, 1, 0.75 + w * 0.5)
          ; (outer.current.material as THREE.MeshBasicMaterial).opacity = 0.42 * (1 - t)
      }
      if (core.current) {
        core.current.scale.set(0.65 + w * 0.45, 1, 0.65 + w * 0.45)
          ; (core.current.material as THREE.MeshBasicMaterial).opacity = 0.75 * (1 - t)
      }
      if (muzzle.current) {
        muzzle.current.scale.setScalar(0.7 + Math.sin(now * 2) * 0.25)
          ; (muzzle.current.material as THREE.MeshBasicMaterial).opacity = 0.9 * (1 - t)
      }
      return
    }
    if (bStyle === 'tongue') {
      // 青蛙長舌：快速伸出並在尾段縮回的彈性肉質舌頭
      const reach = t < 0.35 ? easeOut(t / 0.35) : 1 - Math.pow((t - 0.35) / 0.65, 1.8)
      if (root.current) root.current.scale.set(1, 1, Math.max(0.08, reach))
      return
    }
    outer.current?.scale.set(w, 1, w)
    core.current?.scale.set(w, 1, w)
    muzzle.current?.scale.setScalar(0.6 + w * 0.85)
    ring1.current?.scale.setScalar(0.5 + w * 0.9)
    ring2.current?.scale.setScalar(0.4 + w * 1.1)
    if (outer.current) (outer.current.material as THREE.MeshBasicMaterial).opacity = 0.58 * (1 - t)
    if (muzzle.current) (muzzle.current.material as THREE.MeshBasicMaterial).opacity = 0.85 * (1 - t)
  })

  if (bStyle === 'flame' || bStyle === 'water') {
    const isWater = bStyle === 'water'
    const cCore = isWater ? '#e0f2fe' : isSpiritFlame ? '#e0f2fe' : '#fef08a'
    const cMid = isWater ? '#38bdf8' : isSpiritFlame ? '#67e8f9' : '#fb923c'
    const cOuter = isWater ? '#0284c7' : isSpiritFlame ? '#6366f1' : '#ef4444'
    const puffCount = Math.max(7, Math.min(16, Math.round(L * 2.2)))
    return (
      <group position={it.pos} rotation={euler}>
        {/* 嘴部／起點烈焰火球 */}
        <mesh ref={muzzle} position={[0, 0, 0.25]}>
          <dodecahedronGeometry args={[R * 0.95, 1]} />
          <meshBasicMaterial color={cCore} transparent opacity={0.9} blending={ADD} depthWrite={false} />
        </mesh>
        {/* 錐形擴散外焰（嘴部窄、前端寬的喇叭狀火焰流，不再是等寬雷射管） */}
        <group position={[0, 0, L * 0.48]} rotation={[Math.PI / 2, 0, 0]}>
          <mesh ref={outer}>
            <cylinderGeometry args={[R * 1.95, R * 0.32, L * 0.96, 14, 1, true]} />
            <meshBasicMaterial color={cOuter} transparent opacity={0.42} blending={ADD} depthWrite={false} side={THREE.DoubleSide} />
          </mesh>
          <mesh ref={core} position={[0, -L * 0.12, 0]}>
            <cylinderGeometry args={[R * 0.95, R * 0.2, L * 0.72, 12, 1, true]} />
            <meshBasicMaterial color={cCore} transparent opacity={0.75} blending={ADD} depthWrite={false} side={THREE.DoubleSide} />
          </mesh>
        </group>
        {/* 翻滾湧出的 3D 火團／水浪粒子串 */}
        {Array.from({ length: puffCount }, (_, i) => (
          <mesh key={i} ref={(el) => { puffs.current[i] = el }}>
            <dodecahedronGeometry args={[0.55, 0]} />
            <meshBasicMaterial
              color={i % 3 === 0 ? cCore : i % 3 === 1 ? cMid : cOuter}
              transparent
              opacity={0.85}
              blending={ADD}
              depthWrite={false}
            />
          </mesh>
        ))}
      </group>
    )
  }

  if (bStyle === 'tongue') {
    return (
      <group position={it.pos} rotation={euler}>
        <group ref={root}>
          <mesh position={[0, 0, L / 2]} rotation={[Math.PI / 2, 0, 0]}>
            <capsuleGeometry args={[Math.max(0.11, R * 0.75), Math.max(0.2, L - 0.3), 6, 12]} />
            <meshStandardMaterial color="#f472b6" emissive="#db2777" emissiveIntensity={0.35} roughness={0.35} />
          </mesh>
          {/* 舌尖微捲肉球與水珠 */}
          <mesh position={[0, 0.05, L]} scale={[1.25, 0.9, 1.35]}>
            <sphereGeometry args={[Math.max(0.18, R * 1.25), 12, 10]} />
            <meshStandardMaterial color="#ec4899" emissive="#be185d" emissiveIntensity={0.4} roughness={0.3} />
          </mesh>
        </group>
      </group>
    )
  }

  if (bStyle === 'blackwhip') {
    return (
      <group position={it.pos} rotation={euler}>
        {/* 黑鞭：交錯扭曲的黑紅／墨綠能量觸手與閃電 */}
        {boltPts.slice(0, -1).map((a, i) => {
          const b = boltPts[i + 1]
          const dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z
          const segL = Math.hypot(dx, dy, dz) || 0.1
          return (
            <group key={i} position={[(a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2]}>
              <mesh rotation={[Math.PI / 2 + dy * 0.35, 0, -dx * 0.35]}>
                <cylinderGeometry args={[R * 0.55, R * 0.7, segL * 1.15, 8]} />
                <meshStandardMaterial color="#09090b" emissive="#14532d" emissiveIntensity={0.6} />
              </mesh>
              <mesh rotation={[Math.PI / 2 - dy * 0.4, 0, dx * 0.4]}>
                <cylinderGeometry args={[R * 0.22, R * 0.22, segL * 1.2, 6]} />
                <meshBasicMaterial color={i % 2 === 0 ? '#22c55e' : '#ef4444'} transparent opacity={0.9} blending={ADD} depthWrite={false} />
              </mesh>
            </group>
          )
        })}
      </group>
    )
  }

  if (bStyle === 'lightning') {
    return (
      <group position={it.pos} rotation={euler}>
        <mesh ref={muzzle} position={[0, 0, 0.2]}>
          <octahedronGeometry args={[R * 1.25, 0]} />
          <meshBasicMaterial color="#ffffff" transparent opacity={0.92} blending={ADD} depthWrite={false} />
        </mesh>
        {boltPts.slice(0, -1).map((a, i) => {
          const b = boltPts[i + 1]
          const dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z
          const segL = Math.hypot(dx, dy, dz) || 0.1
          return (
            <group
              key={i}
              ref={(el) => { boltSegRefs.current[i] = el }}
              position={[(a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2]}
              rotation={[Math.atan2(dy, dz), -Math.atan2(dx, dz), 0]}
            >
              <mesh rotation={[Math.PI / 2, 0, 0]}>
                <boxGeometry args={[R * 1.15, segL * 1.12, R * 1.15]} />
                <meshBasicMaterial ref={(el) => { boltOuterMats.current[i] = el }} color={it.color} transparent opacity={0.72} blending={ADD} depthWrite={false} />
              </mesh>
              <mesh rotation={[Math.PI / 2, 0, 0]}>
                <boxGeometry args={[R * 0.38, segL * 1.14, R * 0.38]} />
                <meshBasicMaterial ref={(el) => { boltCoreMats.current[i] = el }} color="#ffffff" transparent opacity={0.96} blending={ADD} depthWrite={false} />
              </mesh>
            </group>
          )
        })}
        {[0, 1, 2].map((bi) => (
          <group key={`br-${bi}`} ref={(el) => { boltBranchRefs.current[bi] = el }} position={[0, 0, (0.25 + bi * 0.24) * L]}>
            <mesh position={[0, 0, R * 1.2]} rotation={[Math.PI / 2, 0, 0]}>
              <boxGeometry args={[R * 0.42, R * 2.4, R * 0.42]} />
              <meshBasicMaterial color={it.color} transparent opacity={0.68} blending={ADD} depthWrite={false} />
            </mesh>
            <mesh position={[0, 0, R * 1.2]} rotation={[Math.PI / 2, 0, 0]}>
              <boxGeometry args={[R * 0.16, R * 2.3, R * 0.16]} />
              <meshBasicMaterial color="#ffffff" transparent opacity={0.9} blending={ADD} depthWrite={false} />
            </mesh>
          </group>
        ))}
      </group>
    )
  }

  if (bStyle === 'shockwave') {
    return (
      <group position={it.pos} rotation={euler}>
        {/* 拳壓暴風／音爆氣浪：由窄變寬的錐形旋風氣流＋多道擴散氣環 */}
        <group position={[0, 0, L / 2]} rotation={[Math.PI / 2, 0, 0]}>
          <mesh ref={outer}>
            <cylinderGeometry args={[R * 2.4, R * 0.5, L, 18, 1, true]} />
            <meshBasicMaterial color={it.color} transparent opacity={0.45} blending={ADD} depthWrite={false} side={THREE.DoubleSide} />
          </mesh>
        </group>
        {[0.18, 0.45, 0.72, 0.95].map((u, i) => (
          <mesh key={i} position={[0, 0, L * u]}>
            <torusGeometry args={[R * (0.7 + u * 1.7), R * 0.12, 8, 24]} />
            <meshBasicMaterial color={i % 2 === 0 ? '#ffffff' : it.color} transparent opacity={0.8} blending={ADD} depthWrite={false} />
          </mesh>
        ))}
      </group>
    )
  }

  if (bStyle === 'iaslash') {
    return (
      <group position={it.pos} rotation={euler}>
        {/* 居合刀光斬跡：扁平銳利的菱形刀芒與十字劍閃，不再有圓筒砲口環 */}
        <group position={[0, 0, L / 2]} rotation={[Math.PI / 2, 0, 0]} scale={[0.22, 1, 1.85]}>
          <mesh ref={outer}>
            <coneGeometry args={[R * 1.15, L, 4, 1, true]} />
            <meshBasicMaterial color={it.color} transparent opacity={0.75} blending={ADD} depthWrite={false} side={THREE.DoubleSide} />
          </mesh>
          <mesh ref={core}>
            <cylinderGeometry args={[0.04, R * 0.42, L, 4]} />
            <meshBasicMaterial color="#ffffff" />
          </mesh>
        </group>
        <mesh ref={muzzle} position={[0, 0, L * 0.85]} scale={[1.8, 0.18, 0.18]}>
          <octahedronGeometry args={[R * 1.3, 0]} />
          <meshBasicMaterial color="#ffffff" transparent opacity={0.9} blending={ADD} depthWrite={false} />
        </mesh>
      </group>
    )
  }

  return (
    <group position={it.pos} rotation={euler}>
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

type PillarStyle = 'koPlume' | 'lightning' | 'fire' | 'ice' | 'water' | 'pipe' | 'spike' | 'steam' | 'feather' | 'energy'
function classifyPillar(it: FxItem): PillarStyle {
  if (it.tilt !== undefined) return 'koPlume'
  const c = it.char
  const col = (it.color ?? '').toLowerCase()
  if (c === 'mario' && col === '#22c55e') return 'pipe'
  if (c === 'pacman' && col === '#38bdf8') return 'water'
  if (c === 'raloud' || col === '#a8a29e') return 'spike'
  if (c === 'temari' && col === '#fda4af') return 'steam'
  if (c === 'samura' && col === '#0f172a') return 'feather'
  if ((c === 'sojo' && (col === '#bae6fd' || col === '#7dd3fc' || col === '#e0f2fe')) || c === 'molly') return 'ice'
  if (c === 'ruri' || c === 'ichi' || c === 'raiden' || c === 'kotone' || c === 'genichiro' || c === 'nathaniel' || (c === 'sojo' && (col === '#fef9c3' || col === '#fde047')) || (c === 'isshin' && (col === '#fef9c3' || col === '#fde047' || col === '#facc15'))) return 'lightning'
  if (c === 'kiyoka' || c === 'bakugo' || c === 'saki' || c === 'bomber' || c === 'firefly' || c === 'hutao' || c === 'sean' || c === 'sbAries' || col === '#f97316' || col === '#fb923c') return 'fire'
  return 'energy'
}

function Pillar({ it }: { it: FxItem }) {
  const group = useRef<THREE.Group>(null)
  const mesh = useRef<THREE.Mesh>(null)
  const mat = useRef<THREE.MeshBasicMaterial>(null)
  const coreMesh = useRef<THREE.Mesh>(null)
  const coreMat = useRef<THREE.MeshBasicMaterial>(null)
  const koRings = useRef<(THREE.Mesh | null)[]>([])
  const boltSegRefs = useRef<(THREE.Group | null)[]>([])
  const boltBranchRefs = useRef<(THREE.Group | null)[]>([])
  const boltOuterMats = useRef<(THREE.MeshBasicMaterial | null)[]>([])
  const boltCoreMats = useRef<(THREE.MeshBasicMaterial | null)[]>([])
  const groundSparkRef = useRef<THREE.Group>(null)
  const R = it.radius ?? 2
  const pStyle = classifyPillar(it)

  const boltSegs = useMemo(() => {
    if (pStyle !== 'lightning') return []
    const N = 11, H = 13.5, seed = (it.id as number) * 19.73
    const pts = Array.from({ length: N + 1 }, (_, i) => ({
      x: i === 0 || i === N ? 0 : Math.sin(seed + i * 67.3) * R * 0.55,
      y: (i / N) * H,
    }))
    return pts.slice(0, -1).map((a, i) => {
      const b = pts[i + 1]
      return {
        x: (a.x + b.x) / 2,
        y: (a.y + b.y) / 2,
        len: Math.hypot(b.x - a.x, b.y - a.y),
        ang: Math.atan2(b.y - a.y, b.x - a.x) - Math.PI / 2,
      }
    })
  }, [pStyle, R, it.id])

  useFrame((state) => {
    const t = age01(it)
    if (t >= 1) return removeFx(it.id)
    const fade = Math.pow(1 - t, 1.45) * Math.min(1, t / 0.08 + 0.35)
    if (pStyle === 'koPlume') {
      if (group.current) {
        // 光柱起點固定在世界死亡線，長度動態依攝影機距離延伸確保貫穿畫面並看清角度
        const camReach = Math.max(
          14,
          state.camera.position.z * 1.15,
          Math.hypot(it.pos[0] - state.camera.position.x, it.pos[1] - state.camera.position.y) * 0.92,
        )
        const lenScale = (camReach / 18) * (0.55 + easeOut(Math.min(1, t * 1.45)) * 1.15)
        const outerRad = (t < 0.08 ? 0.65 + (t / 0.08) * 0.55 : 1.2 * (1 - t * 0.55))
        group.current.scale.set(outerRad, lenScale, outerRad)
      }
      if (mat.current) mat.current.opacity = Math.pow(1 - t, 1.1) * Math.min(1, t / 0.05 + 0.45) * 0.88
      if (coreMesh.current && coreMat.current) {
        const coreRad = t < 0.07 ? 0.55 + (t / 0.07) * 0.75 : Math.max(0.02, 1.3 * Math.pow(Math.max(0, 1 - t * 1.15), 2.1))
        coreMesh.current.scale.set(coreRad, 1, coreRad)
        coreMat.current.opacity = Math.max(0, 1 - t * 1.15) * 0.96
      }
      koRings.current.forEach((rm, i) => {
        if (!rm) return
        rm.position.y = 1.6 + i * 2.2 + easeOut(t) * (6.2 + i * 1.8)
        rm.scale.setScalar(0.85 + easeOut(t) * (1.25 + i * 0.3))
        const rmMat = rm.material as THREE.MeshBasicMaterial
        rmMat.opacity = Math.max(0, (1 - t) * (0.86 - i * 0.14))
      })
      return
    }
    if (pStyle === 'ice' || pStyle === 'spike' || pStyle === 'pipe') {
      // 由地面破土刺出的冰柱／木刺／綠水管：前 25% 快速竄出地面，尾段淡出收縮
      const grow = t < 0.22 ? easeOut(t / 0.22) : t > 0.78 ? 1 - (t - 0.78) / 0.22 : 1
      group.current?.scale.set(1, Math.max(0.05, grow), 1)
      return
    }
    if (pStyle === 'lightning') {
      const H = 13.5
      const N = boltSegs.length
      const step = Math.floor(performance.now() / 34)
      const seed = (it.id as number) * 19.73 + step * 9.31
      const strikeReach = Math.min(1, t / 0.14)
      const flicker = Math.sin(step * 13.1 + (it.id as number)) > -0.7 ? 1 : 0.38
      const op = (1 - t * 0.88) * flicker
      let prevX = 0
      for (let i = N - 1; i >= 0; i--) {
        const sg = boltSegRefs.current[i]
        if (!sg) continue
        // 由天而降劈下（top segment i=N-1 最先亮起）
        const topRatio = (N - 1 - i) / Math.max(1, N)
        const vis = topRatio <= strikeReach
        sg.visible = vis
        if (!vis) continue
        const nextX = i === 0 ? 0 : Math.sin(seed + i * 67.3) * R * 0.72
        const zJitter = Math.cos(seed + i * 31.7) * R * 0.25
        const segY = ((i + 0.5) / N) * H
        const dy = H / N
        const dx = prevX - nextX
        const widthPulse = (0.72 + 0.55 * Math.sin(step * 6.7 + i * 2.1)) * (1 - t * 0.35)
        sg.position.set((prevX + nextX) * 0.5, segY, zJitter)
        sg.rotation.set(0, step * 0.35 + i * 0.2, Math.atan2(dy, dx) - Math.PI / 2)
        sg.scale.set(widthPulse, 1, widthPulse)
        const om = boltOuterMats.current[i]
        const cm = boltCoreMats.current[i]
        if (om) om.opacity = 0.72 * op
        if (cm) cm.opacity = 0.96 * op
        prevX = nextX
      }
      for (let bi = 0; bi < boltBranchRefs.current.length; bi++) {
        const bg = boltBranchRefs.current[bi]
        if (!bg) continue
        const on = strikeReach > 0.35 && Math.sin(step * 5.9 + bi * 2.7) > -0.15
        bg.visible = on
        if (on) {
          const side = ((bi + step) % 2 === 0 ? 1 : -1)
          bg.position.set(Math.sin(seed + bi * 17) * R * 0.55, 2.2 + bi * 3.1, 0)
          bg.rotation.set(0, step * 0.5 + bi, side * (0.65 + Math.sin(step + bi) * 0.28))
          bg.scale.setScalar((0.75 + Math.sin(step * 4 + bi) * 0.35) * (1 - t * 0.6))
        }
      }
      if (groundSparkRef.current) {
        groundSparkRef.current.visible = strikeReach >= 0.65
        const gs = (0.75 + Math.abs(Math.sin(performance.now() * 0.045)) * 0.7) * (1 - t * 0.65)
        groundSparkRef.current.scale.setScalar(gs)
        groundSparkRef.current.rotation.set(step * 0.8, performance.now() * 0.012, step * 0.4)
      }
      return
    }
    if (pStyle === 'fire' || pStyle === 'water' || pStyle === 'steam') {
      if (group.current) {
        const s = 0.75 + easeOut(t) * 0.55
        group.current.scale.set(s, 0.65 + easeOut(t) * 0.65, s)
        group.current.rotation.y = t * 5
      }
      if (mat.current) mat.current.opacity = fade * 0.78
      return
    }
    const s = R * (0.6 + easeOut(t) * 0.8) * (1 - t * 0.6)
    mesh.current?.scale.set(s, 1, s)
    if (mat.current) mat.current.opacity = fade * 0.6
  })

  if (pStyle === 'ice') {
    return (
      <group ref={group} position={it.pos}>
        {/* 結（Yui）3D 冰柱簇：三根斜向刺出的半透明多面體冰晶尖刺＋底部寒霜環 */}
        <mesh position={[0, 1.55, 0]}><coneGeometry args={[R * 0.68, 3.3, 6]} /><meshStandardMaterial color="#bae6fd" emissive="#38bdf8" emissiveIntensity={0.65} roughness={0.15} metalness={0.2} transparent opacity={0.9} /></mesh>
        <mesh position={[-R * 0.45, 1.0, 0.1]} rotation={[0, 0, 0.28]}><coneGeometry args={[R * 0.42, 2.2, 5]} /><meshStandardMaterial color="#e0f2fe" emissive="#7dd3fc" emissiveIntensity={0.5} transparent opacity={0.85} /></mesh>
        <mesh position={[R * 0.45, 0.95, -0.1]} rotation={[0, 0, -0.3]}><coneGeometry args={[R * 0.4, 2.1, 5]} /><meshStandardMaterial color="#7dd3fc" emissive="#0284c7" emissiveIntensity={0.5} transparent opacity={0.85} /></mesh>
      </group>
    )
  }

  if (pStyle === 'spike') {
    return (
      <group ref={group} position={it.pos}>
        {/* 碎木／岩石地刺：從地面爆出的尖銳三角錐 */}
        <mesh position={[0, 1.15, 0]}><coneGeometry args={[R * 0.72, 2.5, 5]} /><meshStandardMaterial color="#78716c" roughness={0.85} /></mesh>
        <mesh position={[-R * 0.42, 0.75, 0.12]} rotation={[0, 0, 0.32]}><coneGeometry args={[R * 0.42, 1.65, 5]} /><meshStandardMaterial color="#a8a29e" roughness={0.85} /></mesh>
        <mesh position={[R * 0.42, 0.7, -0.12]} rotation={[0, 0, -0.32]}><coneGeometry args={[R * 0.42, 1.55, 5]} /><meshStandardMaterial color="#57534e" roughness={0.85} /></mesh>
      </group>
    )
  }

  if (pStyle === 'pipe') {
    return (
      <group ref={group} position={it.pos}>
        {/* 瑪利歐 3D 經典綠水管 */}
        <mesh position={[0, 0.9, 0]}><cylinderGeometry args={[R * 0.78, R * 0.78, 1.8, 18]} /><meshStandardMaterial color="#16a34a" roughness={0.35} metalness={0.2} /></mesh>
        <mesh position={[0, 1.82, 0]}><cylinderGeometry args={[R * 0.92, R * 0.92, 0.42, 18]} /><meshStandardMaterial color="#22c55e" roughness={0.3} metalness={0.2} /></mesh>
        <mesh position={[0, 2.04, 0]}><cylinderGeometry args={[R * 0.68, R * 0.68, 0.05, 16]} /><meshBasicMaterial color="#052e16" /></mesh>
      </group>
    )
  }

  if (pStyle === 'lightning') {
    return (
      <group ref={group} position={it.pos}>
        {/* 動態 3D 鋸齒閃電雷擊柱＋分叉電弧＋地面電漿爆閃 */}
        {boltSegs.map((s, i) => (
          <group key={i} ref={(el) => { boltSegRefs.current[i] = el }} position={[s.x, s.y, 0]} rotation={[0, 0, s.ang]}>
            <mesh><boxGeometry args={[R * 0.52, s.len * 1.12, 0.24]} /><meshBasicMaterial ref={(el) => { boltOuterMats.current[i] = el }} color={it.color} transparent opacity={0.72} blending={ADD} depthWrite={false} /></mesh>
            <mesh><boxGeometry args={[R * 0.18, s.len * 1.14, 0.16]} /><meshBasicMaterial ref={(el) => { boltCoreMats.current[i] = el }} color="#ffffff" transparent opacity={0.96} blending={ADD} depthWrite={false} /></mesh>
          </group>
        ))}
        {[0, 1, 2].map((bi) => (
          <group key={`pbr-${bi}`} ref={(el) => { boltBranchRefs.current[bi] = el }} position={[0, 2.2 + bi * 3.1, 0]}>
            <mesh position={[0, R * 0.9, 0]}><boxGeometry args={[R * 0.26, R * 2.1, 0.14]} /><meshBasicMaterial color={it.color} transparent opacity={0.72} blending={ADD} depthWrite={false} /></mesh>
            <mesh position={[0, R * 0.9, 0]}><boxGeometry args={[R * 0.09, R * 2.0, 0.1]} /><meshBasicMaterial color="#ffffff" transparent opacity={0.92} blending={ADD} depthWrite={false} /></mesh>
          </group>
        ))}
        <group ref={groundSparkRef} position={[0, 0.25, 0]}>
          <mesh><octahedronGeometry args={[R * 0.9, 1]} /><meshBasicMaterial color="#ffffff" transparent opacity={0.9} blending={ADD} depthWrite={false} /></mesh>
          <mesh rotation={[-Math.PI / 2, 0, 0]}><torusGeometry args={[R * 1.15, R * 0.11, 6, 18]} /><meshBasicMaterial color={it.color} transparent opacity={0.8} blending={ADD} depthWrite={false} /></mesh>
        </group>
      </group>
    )
  }

  if (pStyle === 'fire' || pStyle === 'water' || pStyle === 'steam') {
    const isW = pStyle === 'water'
    const isS = pStyle === 'steam'
    const c1 = isW ? '#38bdf8' : isS ? '#fda4af' : '#f97316'
    const c2 = isW ? '#e0f2fe' : isS ? '#ffe4e6' : '#fde047'
    return (
      <group ref={group} position={it.pos}>
        {/* 螺旋竄升的 3D 烈焰火柱／水柱／蒸氣雲 */}
        <mesh position={[0, 2.4, 0]}>
          <coneGeometry args={[R * 1.1, 5.2, 12, 1, true]} />
          <meshBasicMaterial ref={mat} color={c1} transparent opacity={0.72} blending={ADD} depthWrite={false} side={THREE.DoubleSide} />
        </mesh>
        <mesh position={[0, 1.9, 0]}>
          <coneGeometry args={[R * 0.62, 4.2, 10]} />
          <meshBasicMaterial color={c2} transparent opacity={0.8} blending={ADD} depthWrite={false} />
        </mesh>
        {[0, 1, 2, 3, 4].map((i) => {
          const a = (i / 5) * Math.PI * 2
          return (
            <mesh key={i} position={[Math.cos(a) * R * 0.55, 0.7 + i * 0.85, Math.sin(a) * R * 0.55]}>
              <dodecahedronGeometry args={[R * (0.58 - i * 0.06), 0]} />
              <meshBasicMaterial color={i % 2 === 0 ? c2 : c1} transparent opacity={0.78} blending={ADD} depthWrite={false} />
            </mesh>
          )
        })}
      </group>
    )
  }

  if (pStyle === 'feather') {
    return (
      <group ref={group} position={it.pos}>
        <mesh position={[0, 0.8, 0]}><cylinderGeometry args={[0.08, 0.28, 1.6, 8]} /><meshBasicMaterial color="#0f172a" transparent opacity={0.75} /></mesh>
        <mesh position={[0, 0.1, 0]} rotation={[-Math.PI / 2, 0, 0]}><ringGeometry args={[0.3, 0.52, 16]} /><meshBasicMaterial color="#f59e0b" transparent opacity={0.8} side={THREE.DoubleSide} /></mesh>
      </group>
    )
  }

  if (pStyle === 'koPlume') {
    const tilt = it.tilt ?? 0
    return (
      <group position={it.pos} rotation={[0, 0, tilt - Math.PI / 2]}>
        <group ref={group}>
          {/* 3D 建模擊飛出局光柱（Blast KO 3D Vortex Plume）：外層立體能量錐＋螺旋能量翼＋白熱電漿芯＋5 層 3D 衝擊管環＋高 renderOrder 與 depthTest=false */}
          <mesh position={[0, 4.5, 0]} renderOrder={50}>
            <coneGeometry args={[R * 1.72, 27.0, 20, 1, true]} />
            <meshStandardMaterial ref={mat as any} color={it.color} emissive={it.color} emissiveIntensity={1.45} roughness={0.2} transparent opacity={0.86} blending={ADD} depthWrite={false} depthTest={false} side={THREE.DoubleSide} />
          </mesh>
          {/* 外層旋轉 3D 螺旋能量翼（立體菱形柱環繞光柱） */}
          {[0, 1, 2, 3].map((i) => {
            const a = (i / 4) * Math.PI * 2
            return (
              <mesh key={`fin-${i}`} position={[Math.cos(a) * R * 0.72, 5.8 + i * 1.4, Math.sin(a) * R * 0.72]} rotation={[0.15, a, 0.22]} renderOrder={51}>
                <coneGeometry args={[R * 0.42, 16.5, 5]} />
                <meshStandardMaterial color={i % 2 === 0 ? '#fde047' : it.color} emissive={it.color} emissiveIntensity={1.3} transparent opacity={0.72} blending={ADD} depthWrite={false} depthTest={false} />
              </mesh>
            )
          })}
          {/* 中心白熱電漿 3D 圓柱核心 */}
          <mesh ref={coreMesh} position={[0, 4.0, 0]} renderOrder={52}>
            <cylinderGeometry args={[R * 0.62, R * 0.16, 25.5, 14, 1, true]} />
            <meshBasicMaterial ref={coreMat} color="#ffffff" transparent opacity={0.96} blending={ADD} depthWrite={false} depthTest={false} side={THREE.DoubleSide} />
          </mesh>
          {/* 5 層立體 3D 管狀衝擊波環沿光柱推進 */}
          {[0, 1, 2, 3, 4].map((i) => (
            <mesh key={i} ref={(el) => { koRings.current[i] = el }} position={[0, 3.8 + i * 2.1, 0]} rotation={[Math.PI / 2 + (i % 2 ? 0.14 : -0.14), 0, i * 0.4]} renderOrder={53}>
              <torusGeometry args={[R * (0.52 + i * 0.24), 0.15, 8, 24]} />
              <meshStandardMaterial color={i === 0 ? '#ffffff' : i % 2 ? '#fde047' : it.color} emissive={it.color} emissiveIntensity={1.2} transparent opacity={0.9 - i * 0.12} blending={ADD} depthWrite={false} depthTest={false} />
            </mesh>
          ))}
          {/* 3D 立體爆裂碎片群（多面體晶塊＋立體尖刺在三維空間噴發） */}
          {[0, 1, 2, 3, 4, 5].map((i) => {
            const a = (i / 6) * Math.PI * 2 + 0.3
            const dist = R * (0.78 + (i % 2) * 0.35)
            return (
              <mesh key={`sp-${i}`} position={[Math.cos(a) * dist, 6.2 + i * 1.45, Math.sin(a) * dist]} rotation={[i * 0.7, a, 0.4]}>
                {i % 2 === 0 ? <octahedronGeometry args={[R * 0.36, 0]} /> : <dodecahedronGeometry args={[R * 0.28, 0]} />}
                <meshStandardMaterial color={i % 2 === 0 ? '#fde047' : '#ffffff'} emissive={it.color} emissiveIntensity={1.25} transparent opacity={0.92} blending={ADD} depthWrite={false} />
              </mesh>
            )
          })}
        </group>
      </group>
    )
  }

  return (
    <mesh ref={mesh} position={it.tilt === undefined ? [it.pos[0], it.pos[1] + 5, it.pos[2]] : [it.pos[0] + Math.cos(it.tilt) * 5, it.pos[1] + Math.sin(it.tilt) * 5, it.pos[2]]} rotation={it.tilt === undefined ? [0, 0, 0] : [0, 0, it.tilt - Math.PI / 2]}>
      <cylinderGeometry args={[1, 1, 10, 24, 1, true]} />
      <meshBasicMaterial ref={mat} color={it.color} transparent blending={ADD} depthWrite={false} side={THREE.DoubleSide} />
    </mesh>
  )
}

const _slingUp = new THREE.Vector3(0, 1, 0)
const _slingDir = new THREE.Vector3()

function SlingshotFx({ it }: { it: FxItem }) {
  const g = useRef<THREE.Group>(null)
  const bandL = useRef<THREE.Mesh>(null)
  const bandR = useRef<THREE.Mesh>(null)
  const pouch = useRef<THREE.Mesh>(null)
  useFrame(() => {
    const t = age01(it)
    if (t >= 1) return removeFx(it.id)
    const tipX = 0.58
    const tipY = 2.21
    let pullZ = 0
    let pullY = tipY
    if (t < 0.3) {
      const p = t / 0.3
      pullZ = -p * 1.28
      pullY = tipY - p * 0.34
    } else {
      const u = (t - 0.3) / 0.7
      const snap = Math.exp(-u * 6.5) * Math.cos(u * 24) * 0.85
      pullZ = snap
      pullY = tipY - Math.max(0, snap) * 0.12
    }
    const updateBand = (mesh: THREE.Mesh | null, side: -1 | 1) => {
      if (!mesh) return
      const sx = side * tipX
      const dx = -sx
      const dy = pullY - tipY
      const dz = pullZ
      const len = Math.max(0.05, Math.hypot(dx, dy, dz))
      mesh.position.set(sx * 0.5, (tipY + pullY) * 0.5, pullZ * 0.5)
      _slingDir.set(dx / len, dy / len, dz / len)
      mesh.quaternion.setFromUnitVectors(_slingUp, _slingDir)
      mesh.scale.set(1, len, 1)
    }
    updateBand(bandL.current, -1)
    updateBand(bandR.current, 1)
    if (pouch.current) pouch.current.position.set(0, pullY, pullZ)
    if (g.current) {
      const popIn = t < 0.08 ? 0.35 + (t / 0.08) * 0.65 : 1
      const popOut = t > 0.82 ? Math.max(0.01, 1 - (t - 0.82) / 0.18) : 1
      g.current.scale.setScalar(popIn * popOut)
    }
  })
  return (
    <group ref={g} position={[it.pos[0], it.pos[1] - 0.55, it.pos[2] - 0.2]} rotation={[0, (it.yaw ?? 0) * 0.58, 0]}>
      {/* 底座與粗實木質 Y 型彈弓支架 */}
      <mesh position={[0, 0.07, 0]}>
        <boxGeometry args={[0.78, 0.14, 0.78]} />
        <meshStandardMaterial color="#5c2808" emissive="#451a03" emissiveIntensity={0.22} roughness={0.7} />
      </mesh>
      <mesh position={[0, 0.68, 0]}>
        <cylinderGeometry args={[0.16, 0.21, 1.25, 10]} />
        <meshStandardMaterial color="#92400e" emissive="#78350f" emissiveIntensity={0.25} roughness={0.65} />
      </mesh>
      <mesh position={[-0.36, 1.72, 0]} rotation={[0, 0, 0.42]}>
        <cylinderGeometry args={[0.115, 0.14, 1.15, 10]} />
        <meshStandardMaterial color="#b45309" emissive="#92400e" emissiveIntensity={0.25} roughness={0.6} />
      </mesh>
      <mesh position={[0.36, 1.72, 0]} rotation={[0, 0, -0.42]}>
        <cylinderGeometry args={[0.115, 0.14, 1.15, 10]} />
        <meshStandardMaterial color="#b45309" emissive="#92400e" emissiveIntensity={0.25} roughness={0.6} />
      </mesh>
      {/* 叉頭橡皮筋綁環 */}
      <mesh position={[-0.58, 2.21, 0]} rotation={[0, 0, 0.42]}>
        <cylinderGeometry args={[0.138, 0.138, 0.16, 10]} />
        <meshStandardMaterial color="#1f2937" roughness={0.5} />
      </mesh>
      <mesh position={[0.58, 2.21, 0]} rotation={[0, 0, -0.42]}>
        <cylinderGeometry args={[0.138, 0.138, 0.16, 10]} />
        <meshStandardMaterial color="#1f2937" roughness={0.5} />
      </mesh>
      {/* 雙側動態橡皮筋＋彈弓皮兜 */}
      <mesh ref={bandL} position={[-0.29, 2.21, 0]}>
        <cylinderGeometry args={[0.048, 0.048, 1, 8]} />
        <meshStandardMaterial color="#ef4444" emissive="#dc2626" emissiveIntensity={0.45} roughness={0.4} />
      </mesh>
      <mesh ref={bandR} position={[0.29, 2.21, 0]}>
        <cylinderGeometry args={[0.048, 0.048, 1, 8]} />
        <meshStandardMaterial color="#ef4444" emissive="#dc2626" emissiveIntensity={0.45} roughness={0.4} />
      </mesh>
      <mesh ref={pouch} position={[0, 2.21, 0]}>
        <boxGeometry args={[0.3, 0.24, 0.18]} />
        <meshStandardMaterial color="#451a03" emissive="#b45309" emissiveIntensity={0.3} roughness={0.6} />
      </mesh>
    </group>
  )
}

/** 青眼白龍／青眼究極龍 共用精緻龍首（朝 +X 咆哮） */
function BlueEyesHead({ position = [0, 0, 0] as [number, number, number], rotation = [0, 0, 0] as [number, number, number], scale = 1 }) {
  return (
    <group position={position} rotation={rotation} scale={scale}>
      {/* 上顎骨相與尖銳龍吻 */}
      <mesh position={[0.12, 0.1, 0]}><boxGeometry args={[0.72, 0.34, 0.48]} /><meshStandardMaterial color="#f8fafc" emissive="#38bdf8" emissiveIntensity={0.2} metalness={0.45} roughness={0.22} /></mesh>
      <mesh position={[0.58, 0.08, 0]} rotation={[0, 0, -Math.PI / 2]}><coneGeometry args={[0.2, 0.52, 6]} /><meshStandardMaterial color="#f8fafc" emissive="#bae6fd" emissiveIntensity={0.25} metalness={0.45} roughness={0.22} /></mesh>
      {/* 鼻尖銳角 */}
      <mesh position={[0.62, 0.25, 0]} rotation={[0, 0, -0.35]}><coneGeometry args={[0.06, 0.24, 5]} /><meshStandardMaterial color="#e0f2fe" metalness={0.5} /></mesh>
      {/* 雙側犀利冰藍眼瞳 */}
      {[-0.25, 0.25].map((ez, i) => (
        <group key={`eye-${i}`}>
          <mesh position={[0.22, 0.14, ez]} rotation={[0, 0, -0.15]}><boxGeometry args={[0.18, 0.08, 0.04]} /><meshBasicMaterial color="#0ea5e9" /></mesh>
          <mesh position={[0.25, 0.14, ez * 1.04]}><sphereGeometry args={[0.04, 6, 6]} /><meshBasicMaterial color="#ffffff" /></mesh>
          {/* 後掠額角與腮側鰭刃 */}
          <mesh position={[-0.26, 0.34, ez * 0.72]} rotation={[i === 0 ? -0.25 : 0.25, 0, 0.58]}><coneGeometry args={[0.085, 0.72, 5]} /><meshStandardMaterial color="#f1f5f9" emissive="#7dd3fc" emissiveIntensity={0.28} metalness={0.5} /></mesh>
          <mesh position={[-0.18, 0.02, ez * 1.05]} rotation={[0, 0, 0.45]}><boxGeometry args={[0.38, 0.1, 0.05]} /><meshStandardMaterial color="#bae6fd" metalness={0.4} /></mesh>
        </group>
      ))}
      {/* 張開咆哮的下顎與爆風彈蓄能光球 */}
      <group position={[0.08, -0.12, 0]} rotation={[0, 0, -0.3]}>
        <mesh position={[0.28, -0.05, 0]}><boxGeometry args={[0.62, 0.14, 0.36]} /><meshStandardMaterial color="#e2e8f0" metalness={0.4} roughness={0.28} /></mesh>
        {[-0.12, 0.12].map((fz, i) => (
          <mesh key={`fang-${i}`} position={[0.48, 0.05, fz]}><coneGeometry args={[0.035, 0.12, 4]} /><meshBasicMaterial color="#ffffff" /></mesh>
        ))}
      </group>
      <mesh position={[0.42, -0.06, 0]}><sphereGeometry args={[0.14, 10, 10]} /><meshBasicMaterial color="#ffffff" /></mesh>
      <mesh position={[0.42, -0.06, 0]}><sphereGeometry args={[0.22, 10, 10]} /><meshBasicMaterial color="#38bdf8" transparent opacity={0.55} blending={ADD} depthWrite={false} /></mesh>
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
      g.current.rotation.y = (it.dir ?? 1) < 0 ? Math.PI : 0
      if (sub.current) sub.current.rotation.y = Math.sin(performance.now() / 110 + it.id) * 0.4
    } else if (it.model === 'goldfish') {
      if (follow) { // 繞身金魚（錦披風）：位置由模擬每幀更新，朝移動方向游
        g.current.position.x = it.pos[0]; g.current.position.y = it.pos[1]
        g.current.rotation.y = (it.dir ?? 1) < 0 ? Math.PI : 0
      } else {
        g.current.position.x = it.pos[0] + dir * t * 7.5
        g.current.position.y = it.pos[1] + Math.sin(t * Math.PI * 3) * 0.45
      }
      if (sub.current) sub.current.rotation.y = Math.sin(t * 22) * 0.35
    } else if (it.model === 'train') {
      g.current.position.x = it.pos[0] + dir * (-4.5 + t * 34)
      g.current.position.y = it.pos[1] + Math.sin(t * 20) * 0.03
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
      // 鐘受重力往下掉：從上方加速落下，過了目標點後仍繼續往下掉（X 軸也需跟著更新，才會鎖在被罩住的人身上）
      g.current.position.x = it.pos[0]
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
    } else if (it.model === 'gaiaKnight') {
      g.current.position.x = it.pos[0] + dir * t * 9.5
      g.current.position.y = it.pos[1] + Math.abs(Math.sin(t * Math.PI * 3)) * 0.25
    } else if (it.model === 'blueEyes' || it.model === 'blueEyesUltimate') {
      g.current.position.x = it.pos[0] + dir * Math.min(1, t * 2.4) * 1.1
      g.current.position.y = it.pos[1] + Math.sin(t * Math.PI * 2) * 0.22
      if (sub.current) sub.current.rotation.z = Math.sin(t * Math.PI * 3) * 0.06
    } else if (it.model === 'blueEyesJet') {
      g.current.position.x = it.pos[0] + dir * t * 3.8
      g.current.position.y = it.pos[1] + t * 5.2
      g.current.rotation.z = -0.35
    } else if (it.model === 'swordsOfLight') {
      g.current.position.y = it.pos[1] + Math.max(0, 1 - t * 4.5) * 6.5
      if (sub.current) sub.current.rotation.y += dt * 1.4
    } else if (it.model === 'mirrorForceCard' || it.model === 'crushCardTrap' || it.model === 'enemyControllerCard') {
      g.current.position.y = it.pos[1] + Math.sin(t * Math.PI) * 0.35
      const flipT = Math.min(1, t * 4.2)
      g.current.rotation.y = (dir < 0 ? Math.PI : 0) + (1 - flipT) * Math.PI * 0.5
      if (sub.current) sub.current.rotation.z += dt * 1.8
    } else if (it.model === 'darkMagician' || it.model === 'sliferDragon') {
      g.current.position.y = it.pos[1] + Math.sin(t * Math.PI * 2) * 0.22
      if (sub.current) sub.current.rotation.z = Math.sin(t * 10) * 0.08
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
          <mesh position={[0, 0.2, 0]}><sphereGeometry args={[0.85, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.5]} /><meshStandardMaterial color="#4ade80" emissive="#22c55e" emissiveIntensity={0.7} /></mesh>
          <mesh position={[0, 0.22, 0]} rotation={[Math.PI / 2, 0, 0]}><torusGeometry args={[0.85, 0.06, 8, 20]} /><meshStandardMaterial color="#be185d" emissive="#ec4899" emissiveIntensity={0.5} /></mesh>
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
          <mesh><sphereGeometry args={[0.8, 16, 16]} /><meshStandardMaterial color="#ffffff" emissive="#f97316" emissiveIntensity={0.55} /></mesh>
          <mesh position={[-0.78, -0.1, 0.1]} rotation={[0, 0, 0.55]}><sphereGeometry args={[0.26, 8, 8]} /><meshStandardMaterial color="#ffffff" emissive="#fb923c" emissiveIntensity={0.35} /></mesh>
          <mesh position={[0.78, -0.1, 0.1]} rotation={[0, 0, -0.55]}><sphereGeometry args={[0.26, 8, 8]} /><meshStandardMaterial color="#ffffff" emissive="#fb923c" emissiveIntensity={0.35} /></mesh>
          <mesh position={[0.32, 0.16, 0.68]}><sphereGeometry args={[0.13, 8, 8]} /><meshBasicMaterial color="#111827" /></mesh>
          <mesh position={[-0.32, 0.16, 0.68]}><sphereGeometry args={[0.13, 8, 8]} /><meshBasicMaterial color="#111827" /></mesh>
          <mesh position={[0.32, 0.16, 0.74]}><sphereGeometry args={[0.06, 6, 6]} /><meshBasicMaterial color="#ef4444" /></mesh>
          <mesh position={[-0.32, 0.16, 0.74]}><sphereGeometry args={[0.06, 6, 6]} /><meshBasicMaterial color="#ef4444" /></mesh>
          <mesh position={[0.48, -0.02, 0.64]}><sphereGeometry args={[0.1, 6, 6]} /><meshBasicMaterial color="#fca5a5" /></mesh>
          <mesh position={[-0.48, -0.02, 0.64]}><sphereGeometry args={[0.1, 6, 6]} /><meshBasicMaterial color="#fca5a5" /></mesh>
          <mesh position={[0, -0.14, 0.7]}><sphereGeometry args={[0.14, 8, 8]} /><meshBasicMaterial color="#ef4444" /></mesh>
          <mesh position={[0, -0.5, 0]}><cylinderGeometry args={[0.72, 0.28, 0.62, 12]} /><meshStandardMaterial color="#ffffff" emissive="#f97316" emissiveIntensity={0.35} /></mesh>
          <mesh position={[-0.08, -1.08, -0.06]} rotation={[Math.PI - 0.18, 0, 0.25]}><coneGeometry args={[0.29, 0.68, 10]} /><meshStandardMaterial color="#ffffff" emissive="#f97316" emissiveIntensity={0.28} /></mesh>
          <mesh rotation={[Math.PI / 2, 0, 0]}><torusGeometry args={[1.15, 0.08, 6, 20]} /><meshBasicMaterial color="#ef4444" transparent opacity={0.75} /></mesh>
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
      {(it.model === 'blueEyes' || it.model === 'blueEyesUltimate') && (() => {
        const ult = it.model === 'blueEyesUltimate'
        const wingScale = ult ? 1.2 : 1
        const neckSegs = [
          { x: 0.72, y: 0.56, r: 0.28 },
          { x: 1.02, y: 0.88, r: 0.24 },
          { x: 1.36, y: 1.16, r: 0.21 },
        ]
        return (
          <group ref={sub}>
            {/* 流線白銀裝甲軀幹＋冰藍胸甲與腹鱗 */}
            <mesh position={[0.1, 0.16, 0]} rotation={[0, 0, -0.2]} scale={[1.38, 0.92, 0.85]}>
              <sphereGeometry args={[0.62, 16, 14]} />
              <meshStandardMaterial color="#f8fafc" emissive="#38bdf8" emissiveIntensity={0.22} metalness={0.42} roughness={0.24} />
            </mesh>
            <mesh position={[0.44, 0.28, 0]} rotation={[0, 0, -0.35]} scale={[0.92, 0.72, 0.95]}>
              <boxGeometry args={[0.72, 0.74, 0.72]} />
              <meshStandardMaterial color="#e0f2fe" emissive="#38bdf8" emissiveIntensity={0.35} metalness={0.45} roughness={0.22} />
            </mesh>
            {[-0.08, 0.22, 0.52].map((rx, ri) => (
              <mesh key={`rib-${ri}`} position={[rx, 0.04, 0]} rotation={[0, 0, -0.25]}>
                <boxGeometry args={[0.14, 0.42, 0.82]} />
                <meshStandardMaterial color="#7dd3fc" emissive="#0284c7" emissiveIntensity={0.3} metalness={0.5} />
              </mesh>
            ))}

            {/* 單頭青眼白龍 vs 三頭青眼究極龍 頸部與龍首 */}
            {!ult ? (
              <group>
                {neckSegs.map((s, ni) => (
                  <group key={`nk-${ni}`} position={[s.x, s.y, 0]}>
                    <mesh scale={[1.15, 0.95, 0.92]}><sphereGeometry args={[s.r, 12, 10]} /><meshStandardMaterial color="#f8fafc" emissive="#38bdf8" emissiveIntensity={0.2} metalness={0.4} roughness={0.25} /></mesh>
                    <mesh position={[-0.06, s.r * 0.95, 0]} rotation={[0, 0, 0.4]}><coneGeometry args={[0.065, 0.22, 4]} /><meshStandardMaterial color="#bae6fd" metalness={0.5} /></mesh>
                  </group>
                ))}
                <BlueEyesHead position={[1.75, 1.35, 0]} scale={1.06} />
              </group>
            ) : (
              <group>
                {/* 中央主頭 */}
                {neckSegs.map((s, ni) => (
                  <group key={`cnk-${ni}`} position={[s.x + 0.1, s.y + 0.14, 0]}>
                    <mesh scale={[1.15, 0.95, 0.92]}><sphereGeometry args={[s.r, 12, 10]} /><meshStandardMaterial color="#f8fafc" emissive="#38bdf8" emissiveIntensity={0.24} metalness={0.4} roughness={0.24} /></mesh>
                    <mesh position={[-0.06, s.r * 0.95, 0]} rotation={[0, 0, 0.4]}><coneGeometry args={[0.065, 0.22, 4]} /><meshStandardMaterial color="#7dd3fc" metalness={0.5} /></mesh>
                  </group>
                ))}
                <BlueEyesHead position={[1.95, 1.55, 0]} scale={1.08} />
                {/* 左右側副頭 */}
                {[-1, 1].map((side) => (
                  <group key={`snk-${side}`}>
                    {neckSegs.map((s, ni) => (
                      <mesh key={ni} position={[s.x - 0.05, s.y - 0.05, side * (0.28 + ni * 0.22)]} scale={[1.05, 0.9, 0.9]}>
                        <sphereGeometry args={[s.r * 0.9, 10, 8]} />
                        <meshStandardMaterial color="#f8fafc" emissive="#38bdf8" emissiveIntensity={0.22} metalness={0.4} roughness={0.25} />
                      </mesh>
                    ))}
                    <BlueEyesHead position={[1.65, 1.25, side * 0.78]} rotation={[0, side * -0.18, side * 0.06]} scale={0.94} />
                  </group>
                ))}
              </group>
            )}

            {/* 雙側寬闊白銀龍翼與冰藍翼膜 */}
            {[-1, 1].map((side) => (
              <group key={`wing-${side}`} position={[-0.1, 0.56, side * 0.44]} rotation={[side * -0.42, side * 0.24, 0.34]} scale={wingScale}>
                {/* 前緣主翼骨＋翼爪尖刺 */}
                <mesh position={[-0.18, 0.42, side * 0.72]} rotation={[side * -0.25, 0, 0.42]}>
                  <boxGeometry args={[0.16, 0.14, 1.65]} />
                  <meshStandardMaterial color="#f8fafc" emissive="#bae6fd" emissiveIntensity={0.25} metalness={0.45} />
                </mesh>
                <mesh position={[0.18, 0.78, side * 1.48]} rotation={[side * 0.5, 0, -0.45]}>
                  <coneGeometry args={[0.075, 0.42, 5]} />
                  <meshStandardMaterial color="#e0f2fe" metalness={0.6} />
                </mesh>
                {/* 外展雙片翼膜與撐骨 */}
                <mesh position={[-0.56, 0.32, side * 1.15]} rotation={[side * -0.18, side * 0.16, 0.26]}>
                  <boxGeometry args={[1.38, 0.05, 1.82]} />
                  <meshStandardMaterial color="#bae6fd" emissive="#38bdf8" emissiveIntensity={0.4} transparent opacity={0.86} roughness={0.25} />
                </mesh>
                <mesh position={[-0.95, 0.05, side * 1.52]} rotation={[side * -0.12, side * 0.28, 0.18]}>
                  <boxGeometry args={[1.05, 0.045, 1.15]} />
                  <meshStandardMaterial color="#7dd3fc" emissive="#0ea5e9" emissiveIntensity={0.4} transparent opacity={0.8} roughness={0.25} />
                </mesh>
              </group>
            ))}

            {/* 雙後足利爪 */}
            {[-0.44, 0.44].map((lz, i) => (
              <group key={`leg-${i}`} position={[-0.48, -0.35, lz]}>
                <mesh rotation={[0, 0, 0.32]}><boxGeometry args={[0.32, 0.52, 0.24]} /><meshStandardMaterial color="#f1f5f9" metalness={0.4} /></mesh>
                <mesh position={[0.14, -0.28, 0]}><coneGeometry args={[0.12, 0.28, 5]} /><meshStandardMaterial color="#bae6fd" metalness={0.6} /></mesh>
              </group>
            ))}

            {/* 5 段漸收白銀龍尾＋背棘＋矛尖尾刃 */}
            {[0, 1, 2, 3, 4].map((ti) => (
              <group key={`tail-${ti}`} position={[-0.82 - ti * 0.46, -0.06 + Math.sin(ti * 0.7) * 0.18, 0]}>
                <mesh scale={[1.25, 0.9, 0.9]}>
                  <sphereGeometry args={[0.32 - ti * 0.045, 10, 8]} />
                  <meshStandardMaterial color="#f8fafc" emissive="#38bdf8" emissiveIntensity={0.18} metalness={0.4} />
                </mesh>
                <mesh position={[0, 0.32 - ti * 0.04, 0]} rotation={[0, 0, 0.45]}>
                  <coneGeometry args={[0.055, 0.22, 4]} />
                  <meshStandardMaterial color="#bae6fd" />
                </mesh>
              </group>
            ))}
            <mesh position={[-3.05, 0.06, 0]} rotation={[0, 0, Math.PI / 2]}>
              <coneGeometry args={[0.18, 0.62, 4]} />
              <meshStandardMaterial color="#bae6fd" emissive="#38bdf8" emissiveIntensity={0.5} metalness={0.5} />
            </mesh>
          </group>
        )
      })()}
      {it.model === 'train' && (
        <group>
          {/* 星穹列車 Astral Express（依《崩壞：星穹鐵道》設定：亮黑流線車身、香檳金雕飾、背鰭探照燈、金色尖角艦艏、雙側浮空翼橇與藍白噴射燈）：車頭朝 +X 前進 */}
          {/* 藍白發光星軌與尾端躍遷尾焰 */}
          {[-0.72, 0.72].map((rz, i) => (
            <group key={`rail-${i}`}>
              <mesh position={[-0.2, -0.95, rz]}>
                <boxGeometry args={[10.4, 0.06, 0.09]} />
                <meshBasicMaterial color="#bae6fd" transparent opacity={0.9} blending={ADD} depthWrite={false} />
              </mesh>
              <mesh position={[-0.2, -0.98, rz]}>
                <boxGeometry args={[11.2, 0.04, 0.24]} />
                <meshBasicMaterial color="#60a5fa" transparent opacity={0.45} blending={ADD} depthWrite={false} />
              </mesh>
            </group>
          ))}
          <mesh position={[-5.6, 0.05, 0]} rotation={[0, 0, -Math.PI / 2]}>
            <coneGeometry args={[0.85, 2.5, 14, 1, true]} />
            <meshBasicMaterial color="#93c5fd" transparent opacity={0.32} blending={ADD} side={THREE.DoubleSide} depthWrite={false} />
          </mesh>

          {/* 主體亮黑圓柱鍋爐車身 + 香檳金箍環與縱向肋條 */}
          <mesh position={[1.85, 0.12, 0]} rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[0.68, 0.72, 2.55, 20]} />
            <meshStandardMaterial color="#09090b" metalness={0.78} roughness={0.2} />
          </mesh>
          <mesh position={[1.85, 0.8, 0]}><boxGeometry args={[2.35, 0.08, 0.28]} /><meshStandardMaterial color="#e5c17b" metalness={0.85} roughness={0.22} /></mesh>
          {[0.9, 1.85, 2.85].map((bx, i) => (
            <mesh key={`gband-${i}`} position={[bx, 0.12, 0]} rotation={[0, Math.PI / 2, 0]}>
              <torusGeometry args={[0.72, 0.045, 8, 22]} />
              <meshStandardMaterial color="#e5c17b" metalness={0.88} roughness={0.2} />
            </mesh>
          ))}
          {[-0.73, 0.73].map((sz, i) => (
            <group key={`gside-${i}`}>
              <mesh position={[1.85, 0.25, sz]}><boxGeometry args={[2.45, 0.06, 0.04]} /><meshStandardMaterial color="#e5c17b" metalness={0.85} roughness={0.22} /></mesh>
              <mesh position={[2.65, 0.18, sz]} rotation={[0, 0, Math.PI / 4]}><boxGeometry args={[0.24, 0.24, 0.05]} /><meshStandardMaterial color="#d4af37" emissive="#e5c17b" emissiveIntensity={0.35} /></mesh>
            </group>
          ))}

          {/* 車頭正圓紋章煙箱面：金邊圓環 + 發光藍白 V 型護盾徽章 */}
          <mesh position={[3.14, 0.12, 0]} rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[0.66, 0.68, 0.12, 20]} />
            <meshStandardMaterial color="#09090b" metalness={0.8} roughness={0.18} />
          </mesh>
          <mesh position={[3.18, 0.12, 0]} rotation={[0, Math.PI / 2, 0]}>
            <torusGeometry args={[0.66, 0.065, 10, 24]} />
            <meshStandardMaterial color="#e5c17b" metalness={0.9} roughness={0.18} />
          </mesh>
          <mesh position={[3.22, 0.14, 0]} rotation={[0, 0, Math.PI / 4]} scale={[0.7, 1.15, 0.2]}>
            <octahedronGeometry args={[0.38, 0]} />
            <meshBasicMaterial color="#ffffff" />
          </mesh>
          <mesh position={[3.2, 0.14, 0]} rotation={[0, 0, Math.PI / 4]} scale={[0.92, 1.4, 0.16]}>
            <octahedronGeometry args={[0.42, 0]} />
            <meshBasicMaterial color="#93c5fd" transparent opacity={0.7} blending={ADD} depthWrite={false} />
          </mesh>

          {/* 背鰭前掠亮黑金邊塔樓 + 頂端探照頭燈 + 粉白水平鏡頭耀斑 */}
          <mesh position={[2.25, 1.02, 0]} rotation={[0, 0, -0.32]}><boxGeometry args={[1.55, 0.44, 0.36]} /><meshStandardMaterial color="#09090b" metalness={0.78} roughness={0.2} /></mesh>
          <mesh position={[2.22, 1.24, 0]} rotation={[0, 0, -0.32]}><boxGeometry args={[1.45, 0.08, 0.4]} /><meshStandardMaterial color="#e5c17b" metalness={0.85} roughness={0.2} /></mesh>
          <mesh position={[2.85, 1.24, 0]} rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[0.24, 0.26, 0.22, 14]} /><meshStandardMaterial color="#e5c17b" metalness={0.85} /></mesh>
          <mesh position={[2.97, 1.24, 0]} rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[0.2, 0.2, 0.04, 14]} /><meshBasicMaterial color="#ffffff" /></mesh>
          <mesh position={[2.98, 1.24, 0]}><sphereGeometry args={[0.34, 10, 10]} /><meshBasicMaterial color="#fde68a" transparent opacity={0.45} blending={ADD} depthWrite={false} /></mesh>
          {/* 招牌水平粉白十字耀斑條 + 前照光束 */}
          <mesh position={[2.98, 1.24, 0]}><boxGeometry args={[5.8, 0.07, 0.07]} /><meshBasicMaterial color="#fecaca" transparent opacity={0.85} blending={ADD} depthWrite={false} /></mesh>
          <mesh position={[2.98, 1.24, 0]}><boxGeometry args={[3.4, 0.04, 0.04]} /><meshBasicMaterial color="#ffffff" transparent opacity={0.95} blending={ADD} depthWrite={false} /></mesh>
          <mesh position={[4.8, 1.2, 0]} rotation={[0, 0, Math.PI / 2]}>
            <coneGeometry args={[1.05, 3.6, 14, 1, true]} />
            <meshBasicMaterial color="#fef08a" transparent opacity={0.24} blending={ADD} side={THREE.DoubleSide} depthWrite={false} />
          </mesh>

          {/* 中央尖角香檳金稜線艦艏 (Prow) */}
          <mesh position={[3.05, -0.38, 0]}><boxGeometry args={[2.5, 0.34, 0.56]} /><meshStandardMaterial color="#e5c17b" metalness={0.85} roughness={0.22} /></mesh>
          <mesh position={[3.85, -0.46, 0]} rotation={[0, 0, -Math.PI / 2]}><coneGeometry args={[0.36, 1.5, 4]} /><meshStandardMaterial color="#e5c17b" metalness={0.88} roughness={0.2} /></mesh>

          {/* 雙側亮黑流線浮空翼橇 (Pontoon Skids) + 銀白下刃 + 4 顆藍白輔助推進燈 */}
          {[-0.88, 0.88].map((sz, i) => (
            <group key={`skid-${i}`}>
              <mesh position={[2.9, -0.5, sz]} rotation={[0, 0, -0.08]} scale={[1.0, 0.42, 0.52]}>
                <capsuleGeometry args={[0.58, 2.2, 6, 12]} />
                <meshStandardMaterial color="#0f172a" metalness={0.82} roughness={0.2} />
              </mesh>
              <mesh position={[2.95, -0.72, sz]}><boxGeometry args={[2.6, 0.06, 0.36]} /><meshStandardMaterial color="#e2e8f0" metalness={0.9} roughness={0.18} /></mesh>
              <mesh position={[2.65, -0.22, sz * 0.88]} rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[0.16, 0.16, 0.1, 12]} /><meshBasicMaterial color="#ffffff" /></mesh>
              <mesh position={[2.65, -0.22, sz * 0.88]}><sphereGeometry args={[0.24, 10, 10]} /><meshBasicMaterial color="#60a5fa" transparent opacity={0.55} blending={ADD} depthWrite={false} /></mesh>
              <mesh position={[3.22, -0.45, sz * 1.04]} rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[0.17, 0.17, 0.1, 12]} /><meshBasicMaterial color="#ffffff" /></mesh>
              <mesh position={[3.22, -0.45, sz * 1.04]}><sphereGeometry args={[0.26, 10, 10]} /><meshBasicMaterial color="#93c5fd" transparent opacity={0.6} blending={ADD} depthWrite={false} /></mesh>
            </group>
          ))}

          {/* 雙側拋光銀色機械管線（貫穿車頭下半身到連桿環） */}
          {[-0.82, 0.82].map((pz, i) => (
            <group key={`pipe-${i}`}>
              <mesh position={[1.05, -0.35, pz]} rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[0.075, 0.075, 2.5, 8]} /><meshStandardMaterial color="#cbd5e1" metalness={0.88} roughness={0.18} /></mesh>
              <mesh position={[0.95, -0.52, pz]} rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[0.065, 0.065, 2.2, 8]} /><meshStandardMaterial color="#94a3b8" metalness={0.85} roughness={0.22} /></mesh>
            </group>
          ))}

          {/* 車頭與客車銜接處的高亮銀白機械環領 */}
          <mesh position={[0.35, 0.08, 0]} rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[0.72, 0.72, 0.48, 16]} />
            <meshStandardMaterial color="#e2e8f0" emissive="#94a3b8" emissiveIntensity={0.35} metalness={0.85} roughness={0.2} />
          </mesh>
          <mesh position={[0.35, 0.08, 0]} rotation={[0, Math.PI / 2, 0]}>
            <torusGeometry args={[0.76, 0.055, 8, 22]} />
            <meshStandardMaterial color="#e5c17b" metalness={0.88} />
          </mesh>

          {/* 後方流線亮黑客車廂（漸收尾椎＋香檳金邊條＋冷白車窗燈條） */}
          <mesh position={[-2.1, 0.08, 0]} scale={[1.0, 0.92, 0.96]}>
            <boxGeometry args={[4.4, 1.18, 1.3]} />
            <meshStandardMaterial color="#09090b" metalness={0.72} roughness={0.22} />
          </mesh>
          <mesh position={[-4.85, 0.02, 0]} rotation={[0, 0, Math.PI / 2]}>
            <coneGeometry args={[0.68, 1.3, 10]} />
            <meshStandardMaterial color="#09090b" metalness={0.72} roughness={0.25} />
          </mesh>
          <mesh position={[-2.1, 0.66, 0]}><boxGeometry args={[4.45, 0.07, 1.32]} /><meshStandardMaterial color="#e5c17b" metalness={0.85} roughness={0.22} /></mesh>
          <mesh position={[-2.1, -0.48, 0]}><boxGeometry args={[4.45, 0.07, 1.32]} /><meshStandardMaterial color="#e5c17b" metalness={0.85} roughness={0.22} /></mesh>
          {[-0.66, 0.66].map((wz, i) => (
            <group key={`pwin-${i}`}>
              <mesh position={[-2.1, 0.16, wz]}><boxGeometry args={[3.9, 0.18, 0.04]} /><meshBasicMaterial color="#bae6fd" transparent opacity={0.88} /></mesh>
              <mesh position={[-2.1, 0.0, wz * 1.02]}><boxGeometry args={[4.1, 0.05, 0.04]} /><meshStandardMaterial color="#cbd5e1" metalness={0.85} /></mesh>
            </group>
          ))}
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
        <RaloudWheel3D radius={0.98} tilt={[0.16, 0.4, 0]} spinRef={sub} withRope={it.model === 'wheel' && it.ttl < 1e6} />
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
      {it.model === 'darkMagician' && (
        <group>
          {/* 黑魔導：紫金法師長袍、尖彎大巫師帽與翠綠寶珠法杖 */}
          <mesh position={[0, -0.15, 0]}><coneGeometry args={[0.58, 1.35, 10]} /><meshStandardMaterial color="#4c1d95" emissive="#6d28d9" emissiveIntensity={0.35} /></mesh>
          <mesh position={[0, 0.35, 0]}><boxGeometry args={[0.55, 0.5, 0.4]} /><meshStandardMaterial color="#5b21b6" /></mesh>
          <mesh position={[0.05, 0.56, 0]}><boxGeometry args={[0.62, 0.14, 0.52]} /><meshStandardMaterial color="#facc15" emissive="#eab308" emissiveIntensity={0.45} metalness={0.6} /></mesh>
          <mesh position={[0, 0.82, 0]}><sphereGeometry args={[0.25, 10, 10]} /><meshStandardMaterial color="#c4b5fd" /></mesh>
          <mesh position={[0.2, 0.85, 0.08]}><sphereGeometry args={[0.05, 6, 6]} /><meshBasicMaterial color="#22d3ee" /></mesh>
          <mesh position={[0.2, 0.85, -0.08]}><sphereGeometry args={[0.05, 6, 6]} /><meshBasicMaterial color="#22d3ee" /></mesh>
          <mesh position={[0, 1.02, 0]}><cylinderGeometry args={[0.52, 0.52, 0.06, 14]} /><meshStandardMaterial color="#4c1d95" emissive="#7c3aed" emissiveIntensity={0.35} /></mesh>
          <mesh position={[-0.08, 1.48, 0]} rotation={[0, 0, 0.25]}><coneGeometry args={[0.28, 1.0, 10]} /><meshStandardMaterial color="#4c1d95" emissive="#6d28d9" emissiveIntensity={0.35} /></mesh>
          <group ref={sub} position={[0.72, 0.22, 0.28]}>
            <mesh rotation={[0, 0, -0.35]}><cylinderGeometry args={[0.045, 0.045, 1.65, 8]} /><meshStandardMaterial color="#facc15" metalness={0.7} /></mesh>
            <mesh position={[0.28, 0.72, 0]}><sphereGeometry args={[0.17, 10, 10]} /><meshBasicMaterial color="#34d399" /></mesh>
          </group>
        </group>
      )}
      {it.model === 'gaiaKnight' && (
        <group>
          {/* 暗黑騎士蓋亞：紫黑重鎧戰馬＋雙尖螺旋長槍 */}
          <mesh position={[0, 0, 0]}><boxGeometry args={[1.45, 0.65, 0.52]} /><meshStandardMaterial color="#1e1b4b" /></mesh>
          <mesh position={[0.68, 0.35, 0]} rotation={[0, 0, -0.4]}><boxGeometry args={[0.38, 0.62, 0.34]} /><meshStandardMaterial color="#312e81" /></mesh>
          <mesh position={[0.85, 0.58, 0]}><boxGeometry args={[0.42, 0.28, 0.28]} /><meshStandardMaterial color="#facc15" metalness={0.6} /></mesh>
          <mesh position={[0.48, -0.48, 0.2]} rotation={[0, 0, 0.35]}><boxGeometry args={[0.16, 0.55, 0.14]} /><meshStandardMaterial color="#1e1b4b" /></mesh>
          <mesh position={[-0.48, -0.48, 0.2]} rotation={[0, 0, -0.35]}><boxGeometry args={[0.16, 0.55, 0.14]} /><meshStandardMaterial color="#1e1b4b" /></mesh>
          <mesh position={[-0.08, 0.58, 0]}><boxGeometry args={[0.48, 0.58, 0.42]} /><meshStandardMaterial color="#3730a3" emissive="#6366f1" emissiveIntensity={0.3} /></mesh>
          <mesh position={[-0.08, 1.02, 0]}><sphereGeometry args={[0.22, 10, 10]} /><meshStandardMaterial color="#94a3b8" metalness={0.7} /></mesh>
          <mesh position={[-0.1, 1.24, 0.16]} rotation={[0.3, 0, 0]}><coneGeometry args={[0.07, 0.34, 5]} /><meshStandardMaterial color="#facc15" /></mesh>
          <mesh position={[-0.1, 1.24, -0.16]} rotation={[-0.3, 0, 0]}><coneGeometry args={[0.07, 0.34, 5]} /><meshStandardMaterial color="#facc15" /></mesh>
          <mesh position={[-0.42, 0.55, 0]} rotation={[0, 0, 0.45]}><boxGeometry args={[0.12, 0.72, 0.48]} /><meshStandardMaterial color="#dc2626" /></mesh>
          <mesh position={[1.15, 0.52, 0.32]} rotation={[0, 0, -Math.PI / 2]}><coneGeometry args={[0.22, 2.25, 8]} /><meshStandardMaterial color="#facc15" emissive="#fef08a" emissiveIntensity={0.65} metalness={0.6} /></mesh>
        </group>
      )}
      {it.model === 'swordsOfLight' && (
        <group>
          {/* 光之護封劍：三把金色光聖劍垂直刺落結界 */}
          <group ref={sub}>
            {[[0.95, 0, 0], [-0.48, 0, 0.82], [-0.48, 0, -0.82]].map(([sx, sy, sz], k) => (
              <group key={k} position={[sx, sy, sz]}>
                <mesh position={[0, 0.3, 0]}><boxGeometry args={[0.14, 2.5, 0.08]} /><meshBasicMaterial color="#fef08a" /></mesh>
                <mesh position={[0, 1.35, 0]}><boxGeometry args={[0.56, 0.12, 0.14]} /><meshStandardMaterial color="#facc15" emissive="#fde047" emissiveIntensity={0.7} /></mesh>
                <mesh position={[0, 1.65, 0]}><cylinderGeometry args={[0.06, 0.06, 0.48, 8]} /><meshStandardMaterial color="#ffffff" emissive="#fde047" emissiveIntensity={0.5} /></mesh>
              </group>
            ))}
          </group>
          <mesh position={[0, -0.85, 0]} rotation={[-Math.PI / 2, 0, 0]}><torusGeometry args={[1.3, 0.08, 8, 24]} /><meshBasicMaterial color="#fde047" /></mesh>
        </group>
      )}
      {it.model === 'mirrorForceCard' && (
        <group>
          {/* 神聖彗星－反射力量－：立體陷阱卡＋前方稜鏡反射光壁 */}
          <mesh><boxGeometry args={[0.14, 2.1, 1.45]} /><meshStandardMaterial color="#db2777" emissive="#be185d" emissiveIntensity={0.45} /></mesh>
          <mesh position={[0.05, 0, 0]}><boxGeometry args={[0.08, 1.82, 1.2]} /><meshStandardMaterial color="#18181b" /></mesh>
          <mesh position={[0.42, 0, 0]} rotation={[0, Math.PI / 2, 0]}><circleGeometry args={[1.45, 24]} /><meshBasicMaterial color="#38bdf8" transparent opacity={0.45} side={THREE.DoubleSide} /></mesh>
          <group ref={sub} position={[0.48, 0, 0]} rotation={[0, Math.PI / 2, 0]}>
            <mesh><torusGeometry args={[1.38, 0.08, 8, 24]} /><meshBasicMaterial color="#fde047" /></mesh>
            <mesh><boxGeometry args={[1.8, 0.1, 0.1]} /><meshBasicMaterial color="#ffffff" /></mesh>
            <mesh rotation={[0, 0, Math.PI / 2]}><boxGeometry args={[1.8, 0.1, 0.1]} /><meshBasicMaterial color="#ffffff" /></mesh>
          </group>
        </group>
      )}
      {it.model === 'sliferDragon' && (
        <group>
          {/* 歐西里斯天空龍：赤紅蛇龍軀＋經典上下雙顎＋口中蓄聚召雷彈 */}
          <mesh position={[0, 0, 0]} rotation={[0, 0, 0.35]}><capsuleGeometry args={[0.48, 1.5, 8, 12]} /><meshStandardMaterial color="#dc2626" emissive="#b91c1c" emissiveIntensity={0.4} /></mesh>
          <mesh position={[0.55, 0.85, 0]}><boxGeometry args={[1.1, 0.38, 0.64]} /><meshStandardMaterial color="#b91c1c" emissive="#ef4444" emissiveIntensity={0.45} /></mesh>
          <mesh position={[0.55, 0.25, 0]}><boxGeometry args={[1.05, 0.32, 0.58]} /><meshStandardMaterial color="#991b1b" emissive="#dc2626" emissiveIntensity={0.4} /></mesh>
          <mesh position={[0.35, 1.15, 0.22]} rotation={[0.2, 0, -0.4]}><coneGeometry args={[0.14, 0.55, 5]} /><meshStandardMaterial color="#facc15" /></mesh>
          <mesh position={[0.35, 1.15, -0.22]} rotation={[-0.2, 0, -0.4]}><coneGeometry args={[0.14, 0.55, 5]} /><meshStandardMaterial color="#facc15" /></mesh>
          <mesh position={[0, 0.55, 1.1]} rotation={[0.35, 0, 0]}><boxGeometry args={[0.7, 0.12, 1.8]} /><meshStandardMaterial color="#dc2626" emissive="#ef4444" emissiveIntensity={0.35} /></mesh>
          <mesh position={[0, 0.55, -1.1]} rotation={[-0.35, 0, 0]}><boxGeometry args={[0.7, 0.12, 1.8]} /><meshStandardMaterial color="#dc2626" emissive="#ef4444" emissiveIntensity={0.35} /></mesh>
          <group ref={sub} position={[1.05, 0.55, 0]}>
            <mesh><sphereGeometry args={[0.28, 12, 12]} /><meshBasicMaterial color="#fde047" /></mesh>
            <mesh><torusGeometry args={[0.42, 0.05, 6, 16]} /><meshBasicMaterial color="#ef4444" /></mesh>
          </group>
        </group>
      )}
      {it.model === 'blueEyesJet' && (
        <group>
          {/* 青眼噴射機：銀白龍型超音速戰機＋藍色座艙＋雙引擎推進焰 */}
          <mesh rotation={[0, 0, -Math.PI / 2]}><coneGeometry args={[0.42, 2.35, 8]} /><meshStandardMaterial color="#f1f5f9" emissive="#bae6fd" emissiveIntensity={0.45} metalness={0.55} /></mesh>
          <mesh position={[0.15, 0.22, 0]} scale={[1.8, 0.65, 0.7]}><sphereGeometry args={[0.22, 10, 10]} /><meshStandardMaterial color="#38bdf8" emissive="#0284c7" emissiveIntensity={0.65} /></mesh>
          <mesh position={[-0.25, 0, 0.95]} rotation={[0, -0.45, 0]}><boxGeometry args={[0.95, 0.08, 1.6]} /><meshStandardMaterial color="#e2e8f0" emissive="#7dd3fc" emissiveIntensity={0.35} metalness={0.5} /></mesh>
          <mesh position={[-0.25, 0, -0.95]} rotation={[0, 0.45, 0]}><boxGeometry args={[0.95, 0.08, 1.6]} /><meshStandardMaterial color="#e2e8f0" emissive="#7dd3fc" emissiveIntensity={0.35} metalness={0.5} /></mesh>
          <mesh position={[-0.85, 0.45, 0]} rotation={[0, 0, 0.35]}><boxGeometry args={[0.55, 0.75, 0.08]} /><meshStandardMaterial color="#38bdf8" emissive="#0ea5e9" emissiveIntensity={0.45} /></mesh>
          <mesh position={[-1.25, -0.04, 0.22]} rotation={[0, 0, Math.PI / 2]}><coneGeometry args={[0.16, 0.55, 8]} /><meshBasicMaterial color="#38bdf8" /></mesh>
          <mesh position={[-1.25, -0.04, -0.22]} rotation={[0, 0, Math.PI / 2]}><coneGeometry args={[0.16, 0.55, 8]} /><meshBasicMaterial color="#38bdf8" /></mesh>
        </group>
      )}
      {it.model === 'crushCardTrap' && (
        <group>
          {/* 死之卡組破壞病毒：紫紅陷阱卡＋前方浮現的暗紫病毒核心 */}
          <mesh><boxGeometry args={[0.14, 2.1, 1.45]} /><meshStandardMaterial color="#db2777" emissive="#be185d" emissiveIntensity={0.4} /></mesh>
          <mesh position={[0.05, 0, 0]}><boxGeometry args={[0.08, 1.82, 1.2]} /><meshStandardMaterial color="#18181b" /></mesh>
          <group ref={sub} position={[0.55, 0, 0]}>
            <mesh><icosahedronGeometry args={[0.52, 0]} /><meshStandardMaterial color="#9333ea" emissive="#a855f7" emissiveIntensity={0.9} /></mesh>
            <mesh><torusGeometry args={[0.85, 0.07, 8, 24]} /><meshBasicMaterial color="#c084fc" /></mesh>
          </group>
        </group>
      )}
      {it.model === 'enemyControllerCard' && (
        <group>
          {/* 敵人控制器：翠綠魔法卡＋立體金屬藍銀手把（十字鍵＋紅綠 A/B 鍵） */}
          <mesh><boxGeometry args={[0.14, 2.1, 1.45]} /><meshStandardMaterial color="#10b981" emissive="#059669" emissiveIntensity={0.45} /></mesh>
          <mesh position={[0.05, 0, 0]}><boxGeometry args={[0.08, 1.82, 1.2]} /><meshStandardMaterial color="#064e3b" /></mesh>
          <group ref={sub} position={[0.56, 0, 0]}>
            <mesh><boxGeometry args={[0.24, 0.72, 1.32]} /><meshStandardMaterial color="#38bdf8" emissive="#0284c7" emissiveIntensity={0.45} metalness={0.65} /></mesh>
            <mesh position={[0.14, 0, -0.36]}><boxGeometry args={[0.08, 0.34, 0.12]} /><meshBasicMaterial color="#fde047" /></mesh>
            <mesh position={[0.14, 0, -0.36]}><boxGeometry args={[0.08, 0.12, 0.34]} /><meshBasicMaterial color="#fde047" /></mesh>
            <mesh position={[0.14, 0.12, 0.3]}><sphereGeometry args={[0.1, 10, 10]} /><meshBasicMaterial color="#ef4444" /></mesh>
            <mesh position={[0.14, -0.12, 0.44]}><sphereGeometry args={[0.1, 10, 10]} /><meshBasicMaterial color="#4ade80" /></mesh>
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
  useEffect(() => () => { tex.dispose() }, [tex])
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

const FINISH_ZOOM_TEX = new Map<string, THREE.CanvasTexture>()
function getFinishFlashTexture(): THREE.CanvasTexture {
  const key = 'flash'
  const cached = FINISH_ZOOM_TEX.get(key)
  if (cached) return cached
  const W = 512, H = 288
  const cx = W * 0.5, cy = H * 0.5
  const c = document.createElement('canvas')
  c.width = W
  c.height = H
  const g = c.getContext('2d')!
  g.fillStyle = '#090305'
  g.fillRect(0, 0, W, H)
  const grad = g.createRadialGradient(cx, cy, 8, cx, cy, W * 0.58)
  grad.addColorStop(0, '#ffffff')
  grad.addColorStop(0.28, '#fef2f2')
  grad.addColorStop(0.58, '#ef4444')
  grad.addColorStop(0.88, '#180507')
  grad.addColorStop(1, 'rgba(0,0,0,0)')
  g.fillStyle = grad
  g.fillRect(0, 0, W, H)
  const tex = new THREE.CanvasTexture(c)
  tex.colorSpace = THREE.SRGBColorSpace
  FINISH_ZOOM_TEX.set(key, tex)
  return tex
}

function getFinishZoomTexture(kind: 'kill' | 'heavy', variant = 0): THREE.CanvasTexture {
  const key = `${kind}:${variant}`
  const cached = FINISH_ZOOM_TEX.get(key)
  if (cached) return cached
  const W = 1024, H = 576
  const cx = W * 0.5, cy = H * 0.5
  const c = document.createElement('canvas')
  c.width = W
  c.height = H
  const g = c.getContext('2d')!

  let seed = (kind === 'kill' ? 133791 : 84217) + variant * 91733
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0
    return seed / 4294967296
  }

  g.fillStyle = '#030305'
  g.fillRect(0, 0, W, H)

  const isKill = kind === 'kill'
  const outerCol = isKill ? '#7f1d1d' : '#312e81'
  const midCol = isKill ? '#dc2626' : '#6366f1'
  const hotCol = isKill ? '#f97316' : '#38bdf8'
  const tipCol = isKill ? '#fef08a' : '#e0f2fe'

  // 大亂鬥終結特寫標誌性「紅黑高對比放射裂焰」
  const rayCount = 56
  for (let i = 0; i < rayCount; i++) {
    const a = (i / rayCount) * Math.PI * 2 + (rand() - 0.5) * 0.08
    const w = 0.045 + rand() * 0.11
    const innerR = 35 + rand() * 95
    const outerR = 340 + rand() * 340
    const x0 = cx + Math.cos(a) * innerR
    const y0 = cy + Math.sin(a) * innerR
    const x1 = cx + Math.cos(a - w) * outerR
    const y1 = cy + Math.sin(a - w) * outerR
    const x2 = cx + Math.cos(a + w) * outerR
    const y2 = cy + Math.sin(a + w) * outerR

    const grad = g.createLinearGradient(x0, y0, cx + Math.cos(a) * outerR, cy + Math.sin(a) * outerR)
    if (i % 4 === 0) {
      grad.addColorStop(0, outerCol)
      grad.addColorStop(0.32, midCol)
      grad.addColorStop(0.68, hotCol)
      grad.addColorStop(0.92, '#ffffff')
      grad.addColorStop(1, 'rgba(255,255,255,0)')
    } else {
      grad.addColorStop(0, 'rgba(10,4,6,0.95)')
      grad.addColorStop(0.28, outerCol)
      grad.addColorStop(0.62, midCol)
      grad.addColorStop(0.88, tipCol)
      grad.addColorStop(1, 'rgba(239,68,68,0)')
    }
    g.fillStyle = grad
    g.beginPath()
    g.moveTo(x0, y0)
    g.lineTo(x1, y1)
    g.lineTo(x2, y2)
    g.closePath()
    g.fill()
  }

  // 深黑反白楔形陰影切出銳利漫畫集中線
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2 + rand() * 0.15
    const w = 0.025 + rand() * 0.06
    const startR = 14 + rand() * 65
    const endR = 300 + rand() * 320
    g.fillStyle = 'rgba(3,3,6,0.94)'
    g.beginPath()
    g.moveTo(cx + Math.cos(a) * startR, cy + Math.sin(a) * startR)
    g.lineTo(cx + Math.cos(a - w) * endR, cy + Math.sin(a - w) * endR)
    g.lineTo(cx + Math.cos(a + w) * endR, cy + Math.sin(a + w) * endR)
    g.closePath()
    g.fill()
  }

  // 中心暗色微襯底，確保前景 3D 角色剪影與臉部高對比跳出
  const centerShade = g.createRadialGradient(cx, cy, 12, cx, cy, 175)
  centerShade.addColorStop(0, 'rgba(4,4,8,0.88)')
  centerShade.addColorStop(0.55, isKill ? 'rgba(127,29,29,0.55)' : 'rgba(49,46,129,0.55)')
  centerShade.addColorStop(1, 'rgba(0,0,0,0)')
  g.fillStyle = centerShade
  g.fillRect(cx - 200, cy - 200, 400, 400)

  // 中點位移法（Midpoint Displacement）遞迴生成 8 條主閃電 ＋ 分岔支線
  const midpointPts = (x0: number, y0: number, x1: number, y1: number, disp: number, depth: number): Array<[number, number]> => {
    let pts: Array<[number, number]> = [[x0, y0], [x1, y1]]
    let curDisp = disp
    for (let d = 0; d < depth; d++) {
      const next: Array<[number, number]> = [pts[0]]
      for (let i = 0; i < pts.length - 1; i++) {
        const [ax, ay] = pts[i]
        const [bx, by] = pts[i + 1]
        const mx = (ax + bx) * 0.5
        const my = (ay + by) * 0.5
        const dx = bx - ax, dy = by - ay
        const len = Math.hypot(dx, dy) || 1
        const nx = -dy / len, ny = dx / len
        const off = (rand() - 0.5) * 2 * curDisp
        next.push([mx + nx * off, my + ny * off], [bx, by])
      }
      pts = next
      curDisp *= 0.55
    }
    return pts
  }

  g.lineCap = 'round'
  g.lineJoin = 'miter'
  for (let b = 0; b < 8; b++) {
    const baseA = (b / 8) * Math.PI * 2 + (rand() - 0.5) * 0.24
    const x0 = cx + Math.cos(baseA) * 34
    const y0 = cy + Math.sin(baseA) * 34
    const len = 540 + rand() * 140
    const x1 = cx + Math.cos(baseA) * len
    const y1 = cy + Math.sin(baseA) * len
    const mainPts = midpointPts(x0, y0, x1, y1, 46, 4)

    // 分岔子線段
    const branches: Array<Array<[number, number]>> = []
    const bi1 = Math.floor(mainPts.length * (0.35 + rand() * 0.25))
    const [bx0, by0] = mainPts[bi1]
    const ba1 = baseA + (rand() < 0.5 ? 1 : -1) * (0.28 + rand() * 0.35)
    const bl1 = 130 + rand() * 110
    branches.push(midpointPts(bx0, by0, bx0 + Math.cos(ba1) * bl1, by0 + Math.sin(ba1) * bl1, 24, 3))
    if (b % 2 === 0) {
      const bi2 = Math.floor(mainPts.length * (0.62 + rand() * 0.18))
      const [bx2, by2] = mainPts[bi2]
      const ba2 = baseA + (rand() < 0.5 ? 1 : -1) * (0.25 + rand() * 0.32)
      const bl2 = 95 + rand() * 85
      branches.push(midpointPts(bx2, by2, bx2 + Math.cos(ba2) * bl2, by2 + Math.sin(ba2) * bl2, 18, 2))
    }

    const strokePoly = (pts: Array<[number, number]>, width: number, color: string, blur = 0) => {
      g.save()
      g.strokeStyle = color
      g.lineWidth = width
      if (blur > 0) {
        g.shadowColor = isKill ? '#ef4444' : '#818cf8'
        g.shadowBlur = blur
      }
      g.beginPath()
      pts.forEach(([px, py], idx) => (idx === 0 ? g.moveTo(px, py) : g.lineTo(px, py)))
      g.stroke()
      g.restore()
    }
    strokePoly(mainPts, 18, isKill ? 'rgba(220,38,38,0.92)' : 'rgba(99,102,241,0.92)', 18)
    strokePoly(mainPts, 8.2, hotCol)
    strokePoly(mainPts, 3.2, '#ffffff')
    for (const br of branches) {
      strokePoly(br, 10, isKill ? 'rgba(239,68,68,0.85)' : 'rgba(99,102,241,0.85)', 12)
      strokePoly(br, 4.5, hotCol)
      strokePoly(br, 2.0, '#ffffff')
    }
  }

  // 6 條黑色中點位移鋸齒裂痕
  for (let b = 0; b < 6; b++) {
    const baseA = ((b + 0.5) / 6) * Math.PI * 2 + (rand() - 0.5) * 0.28
    const pts = midpointPts(
      cx + Math.cos(baseA) * 95,
      cy + Math.sin(baseA) * 95,
      cx + Math.cos(baseA) * 580,
      cy + Math.sin(baseA) * 580,
      36,
      3,
    )
    g.strokeStyle = '#040406'
    g.lineWidth = 2.6 + rand() * 1.8
    g.beginPath()
    pts.forEach(([px, py], idx) => (idx === 0 ? g.moveTo(px, py) : g.lineTo(px, py)))
    g.stroke()
  }

  // 28 條極細白色放射速度線
  for (let i = 0; i < 28; i++) {
    const a = rand() * Math.PI * 2
    const r0 = 75 + rand() * 120
    const r1 = 360 + rand() * 280
    g.strokeStyle = `rgba(255,255,255,${(0.55 + rand() * 0.4).toFixed(2)})`
    g.lineWidth = 1.1 + rand() * 1.1
    g.beginPath()
    g.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0)
    g.lineTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1)
    g.stroke()
  }

  // 四角黑邊漸層，自然融入 3D 背景不留硬框
  const vig = g.createRadialGradient(cx, cy, H * 0.28, cx, cy, W * 0.62)
  vig.addColorStop(0, 'rgba(0,0,0,0)')
  vig.addColorStop(0.76, 'rgba(3,3,6,0.55)')
  vig.addColorStop(1, 'rgba(0,0,0,0.96)')
  g.fillStyle = vig
  g.fillRect(0, 0, W, H)

  const tex = new THREE.CanvasTexture(c)
  tex.colorSpace = THREE.SRGBColorSpace
  FINISH_ZOOM_TEX.set(key, tex)
  return tex
}

/** 終結特寫／高威力特寫 3D 背景特效：第 1~2 幀瞬白衝擊 → 定格期每 ~3 幀電光閃爍切換 → 慢動作淡出（位於 z = -3.2 絕不遮擋角色） */
export function FinishZoomBackdrop() {
  const fatalFlash = useGameStore((s) => s.fatalFlash)
  const meshRef = useRef<THREE.Mesh>(null)
  const matRef = useRef<THREE.MeshBasicMaterial>(null)
  const lastTexRef = useRef<THREE.Texture | null>(null)
  const active = !!fatalFlash && fatalFlash.kind === 'kill'
  const texKind: 'kill' | 'heavy' = fatalFlash?.kind === 'heavy' ? 'heavy' : 'kill'
  const initialTex = useMemo(() => {
    getFinishFlashTexture()
    for (let v = 0; v < 4; v++) getFinishZoomTexture(texKind, v)
    return getFinishZoomTexture(texKind, 0)
  }, [texKind])

  const mx = fatalFlash ? (fatalFlash.x + (fatalFlash.ax ?? fatalFlash.x)) / 2 : 0
  const my = fatalFlash ? (fatalFlash.y + (fatalFlash.ay ?? fatalFlash.y)) / 2 + 0.35 : 0

  useFrame(() => {
    if (!fatalFlash || !meshRef.current || !matRef.current || fatalFlash.kind !== 'kill') return
    const elapsed = performance.now() - fatalFlash.startedAt
    const wantTex = elapsed < 36
      ? getFinishFlashTexture()
      : getFinishZoomTexture(texKind, Math.floor(elapsed / 55) % 4)
    if (lastTexRef.current !== wantTex) {
      lastTexRef.current = wantTex
      matRef.current.map = wantTex
      matRef.current.needsUpdate = true
    }
    if (elapsed <= fatalFlash.freezeMs) {
      const p = Math.min(1, elapsed / Math.max(1, fatalFlash.freezeMs))
      const pulse = 1 + Math.sin(elapsed * 0.085) * 0.018
      const sc = (0.9 + Math.min(1, p * 2.4) * 0.16) * pulse
      meshRef.current.scale.set(sc, sc, 1)
      meshRef.current.position.set(
        mx + (Math.random() - 0.5) * 0.12,
        my + (Math.random() - 0.5) * 0.12,
        -3.2,
      )
      matRef.current.opacity = 0.98
    } else {
      const fadeT = Math.min(1, (elapsed - fatalFlash.freezeMs) / Math.max(1, fatalFlash.slowMs * 0.65))
      const sc = 1.06 + fadeT * 0.2
      meshRef.current.scale.set(sc, sc, 1)
      meshRef.current.position.set(mx, my, -3.2)
      matRef.current.opacity = 0.98 * (1 - fadeT)
    }
  })

  if (!active) return null
  return (
    <mesh ref={meshRef} position={[mx, my, -3.2]} renderOrder={-5}>
      <planeGeometry args={[52, 30]} />
      <meshBasicMaterial ref={matRef} map={initialTex} transparent opacity={0.98} depthWrite={false} fog={false} toneMapped={false} />
    </mesh>
  )
}

function FatalFx({ it }: { it: FxItem }) {
  const g = useRef<THREE.Group>(null)
  const ring2 = useRef<THREE.Mesh>(null)
  const bolts = useRef<THREE.Group>(null)
  useFrame(() => {
    const t = age01(it)
    if (t >= 1) return removeFx(it.id)
    if (!g.current) return
    const s = 0.65 + easeOut(t) * 1.65
    g.current.scale.setScalar(s)
    g.current.rotation.z = t * 0.55
    const fade = t > 0.5 ? 1 - (t - 0.5) / 0.5 : 1
    g.current.children.forEach((c) => {
      const m = (c as THREE.Mesh).material as THREE.MeshBasicMaterial | undefined
      if (m && 'opacity' in m) m.opacity = fade * 0.92
    })
    if (ring2.current) {
      ring2.current.scale.setScalar(1 + t * 2.5)
        ; (ring2.current.material as THREE.MeshBasicMaterial).opacity = (1 - t) * 0.88
    }
    if (bolts.current) {
      bolts.current.rotation.z = -t * 1.8
      bolts.current.scale.setScalar(0.8 + Math.random() * 0.45)
    }
  })
  const R = it.radius ? it.radius * 2.6 : 10.5
  return (
    <group ref={g} position={it.pos}>
      {/* 大亂鬥致命一擊（FINISH ZOOM）：黑紅閃電交叉裂空星芒＋鋸齒雷光＋雙層立體震波與反轉黑核 */}
      {[0, 0.52, 1.05, 1.57, 2.09, 2.62].map((a, i) => (
        <mesh key={i} rotation={[0, 0, a]}>
          <boxGeometry args={[R * (i % 2 === 0 ? 1.15 : 0.82), i % 2 === 0 ? 0.38 : 0.22, 0.22]} />
          <meshBasicMaterial color={i % 3 === 0 ? '#ef4444' : i % 3 === 1 ? '#ffffff' : '#fde047'} transparent opacity={0.95} blending={ADD} depthWrite={false} />
        </mesh>
      ))}
      <group ref={bolts}>
        {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => {
          const a = (i / 8) * Math.PI * 2
          return (
            <group key={i} rotation={[0, 0, a]}>
              <mesh position={[1.8, 0.22, 0]} rotation={[0, 0, 0.38]}>
                <boxGeometry args={[1.6, 0.16, 0.16]} />
                <meshBasicMaterial color={i % 2 === 0 ? '#ef4444' : '#fde047'} transparent opacity={0.95} blending={ADD} depthWrite={false} />
              </mesh>
              <mesh position={[3.1, -0.18, 0]} rotation={[0, 0, -0.42]}>
                <boxGeometry args={[1.7, 0.12, 0.14]} />
                <meshBasicMaterial color="#ffffff" transparent opacity={0.95} blending={ADD} depthWrite={false} />
              </mesh>
            </group>
          )
        })}
      </group>
      <mesh>
        <ringGeometry args={[2.1, 2.95, 36]} />
        <meshBasicMaterial color="#dc2626" transparent opacity={0.88} side={THREE.DoubleSide} blending={ADD} depthWrite={false} />
      </mesh>
      <mesh ref={ring2}>
        <ringGeometry args={[1.45, 1.88, 36]} />
        <meshBasicMaterial color="#fde047" transparent opacity={0.85} side={THREE.DoubleSide} blending={ADD} depthWrite={false} />
      </mesh>
      <mesh>
        <sphereGeometry args={[1.32, 18, 18]} />
        <meshBasicMaterial color="#09090b" transparent opacity={0.78} />
      </mesh>
      <mesh>
        <octahedronGeometry args={[0.85, 0]} />
        <meshBasicMaterial color="#ffffff" transparent opacity={0.98} blending={ADD} depthWrite={false} />
      </mesh>
    </group>
  )
}

const MemoSlash = memo(Slash)
const MemoRing = memo(Ring)
const MemoBurst = memo(Burst)
const MemoAfterimage = memo(Afterimage)
const MemoBeam = memo(Beam)
const MemoPillar = memo(Pillar)
const MemoSlingshotFx = memo(SlingshotFx)
const MemoSummonFx = memo(SummonFx)
const MemoTextFx = memo(TextFx)
const MemoFatalFx = memo(FatalFx)

/** 3D 建模破盾碎裂特效（Shield Break 3D Crystal Shatter）：
 *  1) 完整 3D 多面體水晶球盾龜裂閃爆
 *  2) 20 枚 3D 費氏球面玻璃水晶碎片三維炸裂＋重力墜落＋三軸翻滾
 *  3) 雙向 3D 能量衝擊管環＋頭頂旋轉 3D 金色暈眩星環 */
function ShieldBreakFx({ it }: { it: FxItem }) {
  const R = it.radius ?? 1.35
  const domeRef = useRef<THREE.Group>(null)
  const ring1Ref = useRef<THREE.Mesh>(null)
  const ring2Ref = useRef<THREE.Mesh>(null)
  const starsRef = useRef<THREE.Group>(null)
  const shardRefs = useRef<(THREE.Mesh | null)[]>([])

  const shards = useMemo(() => {
    const N = 20
    const golden = Math.PI * (3 - Math.sqrt(5))
    return Array.from({ length: N }, (_, i) => {
      const y = 1 - (i / (N - 1)) * 2
      const rad = Math.sqrt(Math.max(0, 1 - y * y))
      const theta = golden * i + (it.id % 17) * 0.37
      const nx = Math.cos(theta) * rad
      const ny = y
      const nz = Math.sin(theta) * rad
      const spd = 4.6 + ((i * 37) % 10) * 0.42
      return {
        nx, ny, nz,
        vx: nx * spd,
        vy: ny * spd + 2.2,
        vz: nz * spd * 0.85,
        rx: (i % 3 ? 1 : -1) * (8 + (i % 5) * 2.5),
        ry: (i % 2 ? 1 : -1) * (10 + (i % 4) * 2.2),
        rz: (i % 4 ? 1 : -1) * (9 + (i % 3) * 2.8),
        sx: 0.24 + (i % 4) * 0.055,
        sy: 0.32 + ((i + 1) % 3) * 0.06,
        sz: 0.08 + (i % 2) * 0.03,
        alt: i % 3 === 0,
      }
    })
  }, [it.id])

  const bornAt = useRef(performance.now())

  useFrame(() => {
    // 使用真實時間推進破盾碎裂動畫，避免在定格（hitstop / freezeMs）期間護盾球體僵直留在原地不動！
    const t = Math.min(1, Math.max(0, (performance.now() - bornAt.current) / Math.max(1, it.ttl)))
    // 1. 龜裂球殼（僅在最前 8% 瞬間閃裂，隨即立刻崩解成 20 枚碎片飛散，絕不殘留原地）
    if (domeRef.current) {
      const showDome = t < 0.08
      domeRef.current.visible = showDome
      if (showDome) {
        const dt0 = t / 0.08
        const sc = 1.0 + dt0 * 0.28
        domeRef.current.scale.setScalar(sc)
        domeRef.current.rotation.y = dt0 * 0.6
      }
    }
    // 2. 20 枚 3D 水晶碎片立刻從球面炸裂飛散
    const flyT = Math.max(0, (t - 0.03) / 0.97)
    const shardScale = flyT <= 0 ? 0.001 : Math.max(0.001, (1 - flyT * 0.78) * (t < 0.14 ? t / 0.14 : 1))
    for (let i = 0; i < shards.length; i++) {
      const m = shardRefs.current[i]
      if (!m) continue
      const s = shards[i]
      const px = s.nx * R * 0.82 + s.vx * flyT * 0.62
      const py = s.ny * R * 0.82 + s.vy * flyT * 0.56 - 4.8 * flyT * flyT * 0.55
      const pz = s.nz * R * 0.82 + s.vz * flyT * 0.55
      m.position.set(px, py, pz)
      m.rotation.set(s.rx * flyT, s.ry * flyT, s.rz * flyT)
      m.scale.set(s.sx * shardScale, s.sy * shardScale, s.sz * shardScale)
      const mat = m.material as THREE.MeshStandardMaterial
      if (mat) mat.opacity = Math.max(0, 1 - flyT * 1.08)
    }
    // 3. 雙向 3D 震波管環
    if (ring1Ref.current) {
      const sc = 0.65 + t * 2.45
      ring1Ref.current.scale.setScalar(sc)
      const mat = ring1Ref.current.material as THREE.MeshBasicMaterial
      if (mat) mat.opacity = Math.max(0, (1 - t) * 0.92)
    }
    if (ring2Ref.current) {
      const sc = 0.5 + t * 1.95
      ring2Ref.current.scale.setScalar(sc)
      ring2Ref.current.rotation.z = t * 2.2
      const mat = ring2Ref.current.material as THREE.MeshBasicMaterial
      if (mat) mat.opacity = Math.max(0, (1 - t) * 0.75)
    }
    // 4. 頭頂旋轉 3D 金色暈眩星環
    if (starsRef.current) {
      starsRef.current.position.y = R * 0.95 + t * 0.45
      starsRef.current.rotation.y = t * Math.PI * 3.2
      const stSc = t < 0.15 ? t / 0.15 : Math.max(0.01, 1 - Math.max(0, t - 0.65) / 0.35)
      starsRef.current.scale.setScalar(stSc)
    }
  })

  return (
    <group position={it.pos}>
      {/* 龜裂 3D 水晶球殼＋線框裂紋 */}
      <group ref={domeRef}>
        <mesh>
          <icosahedronGeometry args={[R, 1]} />
          <meshStandardMaterial color="#bae6fd" emissive={it.color} emissiveIntensity={1.6} transparent opacity={0.48} roughness={0.12} metalness={0.35} />
        </mesh>
        <mesh>
          <icosahedronGeometry args={[R * 1.03, 1]} />
          <meshBasicMaterial color="#ffffff" wireframe transparent opacity={0.92} blending={ADD} depthWrite={false} />
        </mesh>
      </group>

      {/* 20 枚 3D 立體水晶玻璃碎片 */}
      {shards.map((s, i) => (
        <mesh key={i} ref={(el) => { shardRefs.current[i] = el }}>
          <octahedronGeometry args={[1, 0]} />
          <meshStandardMaterial
            color={s.alt ? '#ffffff' : '#7dd3fc'}
            emissive={s.alt ? '#38bdf8' : it.color}
            emissiveIntensity={s.alt ? 1.4 : 0.9}
            roughness={0.12}
            metalness={0.55}
            transparent
            opacity={0.95}
          />
        </mesh>
      ))}

      {/* 雙向 3D 能量震波管環 */}
      <mesh ref={ring1Ref}>
        <torusGeometry args={[R * 0.92, 0.085, 8, 28]} />
        <meshBasicMaterial color="#e0f2fe" transparent opacity={0.9} blending={ADD} depthWrite={false} />
      </mesh>
      <mesh ref={ring2Ref} rotation={[Math.PI / 2.2, 0.35, 0]}>
        <torusGeometry args={[R * 0.85, 0.06, 8, 24]} />
        <meshBasicMaterial color={it.color} transparent opacity={0.75} blending={ADD} depthWrite={false} />
      </mesh>

      {/* 頭頂 5 顆旋轉 3D 金色暈眩星 */}
      <group ref={starsRef} position={[0, R * 0.95, 0]}>
        {[0, 1, 2, 3, 4].map((k) => {
          const a = (k / 5) * Math.PI * 2
          return (
            <mesh key={k} position={[Math.cos(a) * 0.72, 0, Math.sin(a) * 0.72]} rotation={[0.4, a, 0.4]}>
              <octahedronGeometry args={[0.15, 0]} />
              <meshStandardMaterial color="#fef08a" emissive="#facc15" emissiveIntensity={1.35} roughness={0.2} metalness={0.5} />
            </mesh>
          )
        })}
      </group>
    </group>
  )
}
const MemoShieldBreakFx = memo(ShieldBreakFx)

// GPU 打擊感特效系統：
// 1. 沿速度向量拉伸的圓柱體公告板火花粒子（InstancedMesh Velocity-Stretched Sparks）
// 2. 垂直於擊飛方向的 GLSL SDF 擴散衝擊波圓環（Shockwave Ring）
// 3. 揮刀／重擊期間的雙錨點動態刀光軌跡（GLSL Weapon Trail Ribbon）
// ============================================================================

interface SparkInstance {
  active: boolean
  pos: THREE.Vector3
  vel: THREE.Vector3
  age: number
  life: number
  baseWidth: number
  stretchFactor: number
  color: THREE.Color
}

interface ShockwaveRingSlot {
  active: boolean
  age: number
  duration: number
  startRadius: number
  endRadius: number
  mesh: THREE.Mesh
  mat: THREE.ShaderMaterial
}

const SPARK_VERT = /* glsl */ `
  varying vec2 vUv;
  varying vec3 vColor;
  void main() {
    vUv = uv;
    #ifdef USE_INSTANCING_COLOR
      vColor = instanceColor;
    #else
      vColor = vec3(1.0, 0.85, 0.35);
    #endif
    gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0);
  }
`

const SPARK_FRAG = /* glsl */ `
  varying vec2 vUv;
  varying vec3 vColor;
  void main() {
    float dx = (vUv.x - 0.5) * 2.0;
    float dy = (vUv.y - 0.5) * 2.0;
    float distSq = dx * dx + dy * dy;
    if (distSq > 1.0) discard;
    float core = exp(-distSq * 6.5);
    float halo = pow(1.0 - distSq, 1.8);
    vec3 finalColor = mix(vColor, vec3(1.0, 1.0, 1.0), core * 0.85);
    float alpha = clamp(core + halo * 0.75, 0.0, 1.0);
    gl_FragColor = vec4(finalColor * 2.2, alpha);
  }
`

const SHOCKWAVE_VERT = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`

const SHOCKWAVE_FRAG = /* glsl */ `
  uniform float uProgress;
  uniform float uThickness;
  uniform vec3 uColorCore;
  uniform vec3 uColorRim;
  varying vec2 vUv;
  void main() {
    vec2 p = (vUv - 0.5) * 2.0;
    float r = length(p);
    if (r > 1.0) discard;
    float outerEdge = 1.0 - smoothstep(0.92, 1.0, r);
    float innerStart = max(0.0, 0.94 - uThickness);
    float innerEdge = smoothstep(innerStart, 0.94, r);
    float ringMask = outerEdge * innerEdge;
    float angle = atan(p.y, p.x);
    float streak = 0.82 + 0.18 * sin(angle * 12.0 + uProgress * 18.0);
    float rimHighlight = smoothstep(0.86, 0.95, r) * outerEdge;
    vec3 color = mix(uColorRim, uColorCore, rimHighlight) * 2.1;
    float fadeOut = pow(1.0 - uProgress, 1.65);
    float alpha = ringMask * streak * fadeOut;
    if (alpha < 0.01) discard;
    gl_FragColor = vec4(color, alpha);
  }
`

const TRAIL_VERT = /* glsl */ `
  attribute float aProgress;
  varying vec2 vUv;
  varying float vProgress;
  void main() {
    vUv = uv;
    vProgress = aProgress;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`

const TRAIL_FRAG = /* glsl */ `
  uniform float uTime;
  uniform float uOpacity;
  uniform vec3 uColorCore;
  uniform vec3 uColorEdge;
  varying vec2 vUv;
  varying float vProgress;
  float hash(vec2 p) {
    return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
  }
  float noise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(hash(i + vec2(0.0, 0.0)), hash(i + vec2(1.0, 0.0)), u.x),
      mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
      u.y
    );
  }
  void main() {
    float lengthFade = pow(clamp(vProgress, 0.0, 1.0), 1.75);
    float bladeSharpness = smoothstep(0.12, 0.96, vUv.x);
    float edgeHighlight = smoothstep(0.75, 0.98, vUv.x);
    float leadingGlow = smoothstep(0.82, 1.0, vProgress) * 0.65;
    float n = noise(vec2(vProgress * 6.0 - uTime * 14.0, vUv.x * 4.0));
    float tailErosion = smoothstep((1.0 - vProgress) * 0.52, 1.0, n + vProgress * 0.55);
    vec3 color = mix(uColorEdge, uColorCore, edgeHighlight + leadingGlow);
    color *= (1.4 + edgeHighlight * 1.1 + leadingGlow);
    float alpha = lengthFade * bladeSharpness * tailErosion * uOpacity;
    if (alpha < 0.015) discard;
    gl_FragColor = vec4(color, clamp(alpha, 0.0, 1.0));
  }
`

const IS_MOBILE_FX = typeof window !== 'undefined' && (
  window.matchMedia?.('(pointer: coarse)').matches ||
  window.innerWidth < 900 ||
  (navigator.maxTouchPoints ?? 0) > 0
)
const MAX_SPARKS = IS_MOBILE_FX ? 96 : 220
const MAX_RINGS = IS_MOBILE_FX ? 10 : 16
const TRAIL_SEGMENTS = IS_MOBILE_FX ? 9 : 14

function GpuImpactFeelSystem() {
  const sparkMeshRef = useRef<THREE.InstancedMesh>(null)
  const ringGroupRef = useRef<THREE.Group>(null)
  const trailGroupRef = useRef<THREE.Group>(null)

  const sparks = useMemo<SparkInstance[]>(() => Array.from({ length: MAX_SPARKS }, () => ({
    active: false,
    pos: new THREE.Vector3(),
    vel: new THREE.Vector3(),
    age: 0,
    life: 0.3,
    baseWidth: 0.08,
    stretchFactor: 0.04,
    color: new THREE.Color('#fde047'),
  })), [])
  const sparkCursor = useRef(0)

  const sparkGeo = useMemo(() => new THREE.PlaneGeometry(1, 1), [])
  const sparkMat = useMemo(() => new THREE.ShaderMaterial({
    vertexShader: SPARK_VERT,
    fragmentShader: SPARK_FRAG,
    transparent: true,
    depthWrite: false,
    blending: ADD,
    side: THREE.DoubleSide,
  }), [])

  const ringGeo = useMemo(() => new THREE.PlaneGeometry(2, 2), [])
  const rings = useMemo<ShockwaveRingSlot[]>(() => Array.from({ length: MAX_RINGS }, () => {
    const mat = new THREE.ShaderMaterial({
      uniforms: {
        uProgress: { value: 0 },
        uThickness: { value: 0.36 },
        uColorCore: { value: new THREE.Color('#ffffff') },
        uColorRim: { value: new THREE.Color('#fde047') },
      },
      vertexShader: SHOCKWAVE_VERT,
      fragmentShader: SHOCKWAVE_FRAG,
      transparent: true,
      depthWrite: false,
      blending: ADD,
      side: THREE.DoubleSide,
    })
    const mesh = new THREE.Mesh(ringGeo, mat)
    mesh.visible = false
    mesh.renderOrder = 15
    return { active: false, age: 0, duration: 0.25, startRadius: 0.35, endRadius: 2.6, mesh, mat }
  }), [ringGeo])
  const ringCursor = useRef(0)

  // 8 位玩家各自的雙錨點刀光軌跡緩衝
  const trails = useMemo(() => {
    const vertCount = TRAIL_SEGMENTS * 2
    return Array.from({ length: 8 }, () => {
      const geo = new THREE.BufferGeometry()
      const positions = new Float32Array(vertCount * 3)
      const uvs = new Float32Array(vertCount * 2)
      const progress = new Float32Array(vertCount)
      const indices: number[] = []
      for (let i = 0; i < TRAIL_SEGMENTS; i++) {
        const u = i / Math.max(1, TRAIL_SEGMENTS - 1)
        uvs[(i * 2) * 2] = 0; uvs[(i * 2) * 2 + 1] = u
        uvs[(i * 2 + 1) * 2] = 1; uvs[(i * 2 + 1) * 2 + 1] = u
        progress[i * 2] = 0; progress[i * 2 + 1] = 0
      }
      for (let i = 0; i < TRAIL_SEGMENTS - 1; i++) {
        const b0 = i * 2, t0 = i * 2 + 1, b1 = (i + 1) * 2, t1 = (i + 1) * 2 + 1
        indices.push(b0, t0, b1, t0, t1, b1)
      }
      geo.setIndex(indices)
      const posAttr = new THREE.BufferAttribute(positions, 3)
      posAttr.setUsage(THREE.DynamicDrawUsage)
      const progAttr = new THREE.BufferAttribute(progress, 1)
      progAttr.setUsage(THREE.DynamicDrawUsage)
      geo.setAttribute('position', posAttr)
      geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2))
      geo.setAttribute('aProgress', progAttr)

      const mat = new THREE.ShaderMaterial({
        uniforms: {
          uTime: { value: 0 },
          uOpacity: { value: 0 },
          uColorCore: { value: new THREE.Color('#ffffff') },
          uColorEdge: { value: new THREE.Color('#fde047') },
        },
        vertexShader: TRAIL_VERT,
        fragmentShader: TRAIL_FRAG,
        transparent: true,
        depthWrite: false,
        blending: ADD,
        side: THREE.DoubleSide,
      })
      const mesh = new THREE.Mesh(geo, mat)
      mesh.frustumCulled = false
      mesh.visible = false
      mesh.renderOrder = 14
      return {
        mesh,
        mat,
        posAttr,
        progAttr,
        positions,
        progress,
        history: [] as { bx: number; by: number; bz: number; tx: number; ty: number; tz: number }[],
        fade: 0,
      }
    })
  }, [])

  useEffect(() => {
    const m = sparkMeshRef.current
    if (m) {
      const zero = new THREE.Matrix4().makeScale(0, 0, 0)
      const white = new THREE.Color('#ffffff')
      for (let i = 0; i < MAX_SPARKS; i++) {
        m.setMatrixAt(i, zero)
        m.setColorAt(i, white)
      }
      m.instanceMatrix.needsUpdate = true
      if (m.instanceColor) m.instanceColor.needsUpdate = true
    }
    const rg = ringGroupRef.current
    if (rg) rings.forEach((r) => rg.add(r.mesh))
    const tg = trailGroupRef.current
    if (tg) trails.forEach((t) => tg.add(t.mesh))
    return () => {
      if (rg) rings.forEach((r) => rg.remove(r.mesh))
      if (tg) trails.forEach((t) => tg.remove(t.mesh))
    }
  }, [rings, trails])

  const _axisX = useMemo(() => new THREE.Vector3(), [])
  const _axisY = useMemo(() => new THREE.Vector3(), [])
  const _axisZ = useMemo(() => new THREE.Vector3(), [])
  const _viewDir = useMemo(() => new THREE.Vector3(), [])
  const _mat4 = useMemo(() => new THREE.Matrix4(), [])
  const _zeroMat = useMemo(() => new THREE.Matrix4().makeScale(0, 0, 0), [])
  const _defNormal = useMemo(() => new THREE.Vector3(0, 0, 1), [])
  const _ringDir = useMemo(() => new THREE.Vector3(), [])
  const _quat = useMemo(() => new THREE.Quaternion(), [])
  const _colCore = useMemo(() => new THREE.Color('#ffffff'), [])
  const _colRim = useMemo(() => new THREE.Color('#fde047'), [])

  useFrame(({ camera }, rawDt) => {
    const dt = Math.min(0.05, rawDt)
    const inHitstop = runtime.hitstopMs > 0
    const sparkMesh = sparkMeshRef.current

    // 1. 消費 runtime.impactEvents 生成雙向動量火花與垂直衝擊波圓環
    const events = runtime.impactEvents
    if (events && events.length > 0 && sparkMesh) {
      while (events.length > 0) {
        const ev = events.shift()!
        const dirLen = Math.hypot(ev.dir[0], ev.dir[1]) || 1
        const nx = ev.dir[0] / dirLen
        const ny = ev.dir[1] / dirLen
        const count = ev.heavy ? 26 : 12
        const baseSpeed = Math.min(34, 12 + ev.speed * 0.72)
        _colRim.set(ev.color)

        for (let i = 0; i < count; i++) {
          const idx = sparkCursor.current
          sparkCursor.current = (sparkCursor.current + 1) % MAX_SPARKS
          const s = sparks[idx]
          s.active = true
          s.age = 0
          s.life = (ev.heavy ? 0.24 : 0.16) * (0.65 + Math.random() * 0.65)
          s.pos.set(ev.pos[0], ev.pos[1], (Math.random() - 0.5) * 0.35)

          // 80% 順著擊飛向量錐形噴射，20% 反向回濺
          const isBackSplash = i >= count * 0.8
          const signDir = isBackSplash ? -1 : 1
          const spread = isBackSplash ? 0.65 : 0.44
          const rx = nx * signDir + (Math.random() - 0.5) * spread
          const ry = ny * signDir + (Math.random() - 0.5) * spread
          const rz = (Math.random() - 0.5) * spread * 0.7
          const rLen = Math.hypot(rx, ry, rz) || 1
          const spd = baseSpeed * (isBackSplash ? 0.42 : 1.0) * (0.55 + Math.random() * 0.75)
          s.vel.set((rx / rLen) * spd, (ry / rLen) * spd, (rz / rLen) * spd)
          s.baseWidth = (ev.heavy ? 0.105 : 0.075) * (0.75 + Math.random() * 0.5)
          s.stretchFactor = ev.heavy ? 0.048 : 0.036
          s.color.copy(i % 3 === 0 ? _colCore : _colRim)
          sparkMesh.setColorAt(idx, s.color)
        }
        if (sparkMesh.instanceColor) sparkMesh.instanceColor.needsUpdate = true

        // 重擊或擊飛速度足夠時，生成垂直於擊飛方向的擴散氣浪圓環
        if (ev.speed >= 10) {
          const rSlot = rings[ringCursor.current]
          ringCursor.current = (ringCursor.current + 1) % MAX_RINGS
          rSlot.active = true
          rSlot.age = 0
          rSlot.duration = ev.heavy ? 0.28 : 0.20
          rSlot.startRadius = ev.heavy ? 0.45 : 0.30
          rSlot.endRadius = ev.heavy ? Math.min(4.2, 2.2 + ev.speed * 0.07) : 1.85
          rSlot.mesh.position.set(ev.pos[0], ev.pos[1], 0)

          // 將圓環法線對齊擊飛向量，並加上微幅側傾角讓正交側視攝影機能清楚看到立體橢圓環面
          _ringDir.set(nx, ny, 0.38).normalize()
          _quat.setFromUnitVectors(_defNormal, _ringDir)
          rSlot.mesh.quaternion.copy(_quat)
          rSlot.mesh.scale.setScalar(rSlot.startRadius)
          rSlot.mesh.visible = true
          rSlot.mat.uniforms.uProgress.value = 0
          rSlot.mat.uniforms.uThickness.value = ev.heavy ? 0.42 : 0.32
          rSlot.mat.uniforms.uColorCore.value.set('#ffffff')
          rSlot.mat.uniforms.uColorRim.value.set(ev.heavy && ev.speed >= 20 ? '#fde047' : ev.color)
        }
      }
    }

    // 2. 更新火花圓柱體公告板矩陣（Hitstop 期間凍結物理位移，只重算朝向攝影機的公告板法線）
    if (sparkMesh) {
      let dirty = false
      const damp = Math.exp(-9.5 * dt)
      for (let i = 0; i < MAX_SPARKS; i++) {
        const s = sparks[i]
        if (!s.active) continue
        dirty = true
        if (!inHitstop) {
          s.age += dt
          if (s.age >= s.life) {
            s.active = false
            sparkMesh.setMatrixAt(i, _zeroMat)
            continue
          }
          s.vel.multiplyScalar(damp)
          s.vel.y -= 16.0 * dt
          s.pos.addScaledVector(s.vel, dt)
        }
        const speed = s.vel.length()
        const lifeT = s.age / s.life
        const lifeScale = Math.sin((1.0 - lifeT) * Math.PI * 0.5)
        if (speed < 0.05 || lifeScale <= 0.01) {
          sparkMesh.setMatrixAt(i, _zeroMat)
          continue
        }
        _axisY.copy(s.vel).divideScalar(speed)
        _viewDir.subVectors(camera.position, s.pos).normalize()
        _axisX.crossVectors(_viewDir, _axisY)
        if (_axisX.lengthSq() < 1e-5) _axisX.set(1, 0, 0)
        else _axisX.normalize()
        _axisZ.crossVectors(_axisX, _axisY).normalize()

        const width = s.baseWidth * lifeScale
        const length = Math.max(width, (s.baseWidth + speed * s.stretchFactor) * lifeScale)
        _axisX.multiplyScalar(width)
        _axisY.multiplyScalar(length)
        _axisZ.multiplyScalar(width)
        _mat4.makeBasis(_axisX, _axisY, _axisZ)
        _mat4.setPosition(s.pos)
        sparkMesh.setMatrixAt(i, _mat4)
      }
      if (dirty) sparkMesh.instanceMatrix.needsUpdate = true
    }

    // 3. 更新垂直擊飛衝擊波圓環
    for (let i = 0; i < MAX_RINGS; i++) {
      const rSlot = rings[i]
      if (!rSlot.active) continue
      if (!inHitstop) rSlot.age += dt
      const t = Math.min(1.0, rSlot.age / rSlot.duration)
      if (t >= 1.0) {
        rSlot.active = false
        rSlot.mesh.visible = false
        continue
      }
      const ease = 1.0 - Math.pow(1.0 - t, 3.0)
      const radius = THREE.MathUtils.lerp(rSlot.startRadius, rSlot.endRadius, ease)
      rSlot.mesh.scale.setScalar(radius)
      rSlot.mat.uniforms.uProgress.value = t
    }

    // 4. 更新出招角色雙錨點動態刀光軌跡（Weapon Trail Ribbon）
    const st = useGameStore.getState()
    const fs = st.fighters
    const pCount = st.playerCount
    const pIds = ['p1', 'p2', 'p3', 'p4', 'p5', 'p6', 'p7', 'p8'] as const
    const nowSec = performance.now() * 0.001

    for (let idx = 0; idx < 8; idx++) {
      const tr = trails[idx]
      const f = idx < pCount ? fs[pIds[idx]] : null
      const emitting = !!f && f.alive && f.fsm === 'ATTACK_ACTIVE' && !!f.skill

      if (!inHitstop) {
        if (emitting && f && f.skill) {
          const def = f.skill.def
          const hb = def.hitbox
          const fDir = f.facing[0] >= 0 ? 1 : -1
          const dur = Math.max(30, def.activeMs || 140)
          const prog = THREE.MathUtils.clamp((f.skill.phaseMs || f.stateMs) / dur, 0, 1)
          // 以角色手部（Base）與攻擊判定前端弧線（Tip）合成雙錨點截面線段
          const reach = Math.max(1.15, (hb ? Math.hypot(hb.offset[0], hb.offset[1]) + hb.radius * 0.72 : 1.45))
          const centerAng = hb ? Math.atan2(hb.offset[1], Math.max(0.2, Math.abs(hb.offset[0]))) : 0.15
          const sweepAng = centerAng + (0.5 - prog) * 1.65
          const bx = f.pos[0] + fDir * 0.28
          const by = f.pos[1] + 0.12
          const bz = 0.18
          const tx = f.pos[0] + fDir * Math.cos(sweepAng) * reach
          const ty = f.pos[1] + 0.15 + Math.sin(sweepAng) * reach
          const tz = 0.28 + Math.sin(prog * Math.PI) * 0.22

          tr.history.push({ bx, by, bz, tx, ty, tz })
          if (tr.history.length > TRAIL_SEGMENTS) tr.history.shift()
          tr.fade = Math.min(1, tr.fade + dt * 16)
          tr.mat.uniforms.uColorEdge.value.set(PLAYER_COLORS[f.id])
        } else {
          tr.fade = Math.max(0, tr.fade - dt * 7.5)
          if (tr.history.length > 0) tr.history.shift()
        }
      }

      if (tr.history.length < 2 || tr.fade <= 0.01) {
        tr.mesh.visible = false
        continue
      }

      const n = tr.history.length
      for (let i = 0; i < TRAIL_SEGMENTS; i++) {
        const sampleIdx = Math.min(n - 1, Math.max(0, i - (TRAIL_SEGMENTS - n)))
        const pt = tr.history[sampleIdx]
        const normProg = n > 1 ? sampleIdx / (n - 1) : 0
        const bOff = (i * 2) * 3
        const tOff = (i * 2 + 1) * 3
        tr.positions[bOff] = pt.bx; tr.positions[bOff + 1] = pt.by; tr.positions[bOff + 2] = pt.bz
        tr.positions[tOff] = pt.tx; tr.positions[tOff + 1] = pt.ty; tr.positions[tOff + 2] = pt.tz
        tr.progress[i * 2] = normProg
        tr.progress[i * 2 + 1] = normProg
      }
      tr.posAttr.needsUpdate = true
      tr.progAttr.needsUpdate = true
      tr.mat.uniforms.uTime.value = nowSec
      tr.mat.uniforms.uOpacity.value = tr.fade * 0.88
      tr.mesh.visible = true
    }
  })

  return (
    <>
      <instancedMesh ref={sparkMeshRef} args={[sparkGeo, sparkMat, MAX_SPARKS]} frustumCulled={false} renderOrder={16} />
      <group ref={ringGroupRef} />
      <group ref={trailGroupRef} />
    </>
  )
}

export function FxLayer() {
  useGameStore((s) => s.fxVersion)
  return (
    <>
      <GpuImpactFeelSystem />
      {runtime.fx.map((it) => {
        switch (it.kind) {
          case 'slash': return <MemoSlash key={it.id} it={it} />
          case 'ring': return <MemoRing key={it.id} it={it} />
          case 'burst': return <MemoBurst key={it.id} it={it} />
          case 'afterimage': return <MemoAfterimage key={it.id} it={it} />
          case 'beam': return <MemoBeam key={it.id} it={it} />
          case 'pillar': return <MemoPillar key={it.id} it={it} />
          case 'slingshot': return <MemoSlingshotFx key={it.id} it={it} />
          case 'summon': return <MemoSummonFx key={it.id} it={it} />
          case 'fatal': return <MemoFatalFx key={it.id} it={it} />
          case 'shieldBreak': return <MemoShieldBreakFx key={it.id} it={it} />
          case 'text': return <MemoTextFx key={it.id} it={it} />
          default: return null
        }
      })}
    </>
  )
}

const MAHJONG_TILE_TEX = new Map<number, THREE.CanvasTexture>()
function getMahjongTileTex(rawIdx: number): THREE.CanvasTexture {
  const idx = ((rawIdx % 8) + 8) % 8
  const cached = MAHJONG_TILE_TEX.get(idx)
  if (cached) return cached
  const c = document.createElement('canvas')
  c.width = 128
  c.height = 160
  const g = c.getContext('2d')!
  // 象牙白底與淺灰內刻凹框
  g.fillStyle = '#fefce8'
  g.fillRect(0, 0, 128, 160)
  g.strokeStyle = '#d6d3d1'
  g.lineWidth = 4
  g.strokeRect(8, 8, 112, 144)
  g.textAlign = 'center'
  g.textBaseline = 'middle'

  if (idx === 0) {
    // 紅中
    g.fillStyle = '#dc2626'
    g.font = '900 84px serif'
    g.fillText('中', 64, 84)
  } else if (idx === 1) {
    // 青發
    g.fillStyle = '#15803d'
    g.font = '900 76px serif'
    g.fillText('發', 64, 84)
  } else if (idx === 2) {
    // 白板（經典藍金雙線框）
    g.strokeStyle = '#1d4ed8'
    g.lineWidth = 6
    g.strokeRect(22, 22, 84, 116)
    g.strokeStyle = '#d97706'
    g.lineWidth = 2.5
    g.strokeRect(30, 30, 68, 100)
  } else if (idx === 3) {
    // 九萬
    g.fillStyle = '#0f172a'
    g.font = '900 54px serif'
    g.fillText('九', 64, 48)
    g.fillStyle = '#dc2626'
    g.font = '900 58px serif'
    g.fillText('萬', 64, 112)
  } else if (idx === 4) {
    // 五筒（四隅藍綠餅＋正中紅餅）
    const dots: Array<[number, number, string]> = [
      [38, 42, '#1d4ed8'],
      [90, 42, '#15803d'],
      [38, 118, '#15803d'],
      [90, 118, '#1d4ed8'],
      [64, 80, '#dc2626'],
    ]
    for (const [dx, dy, col] of dots) {
      g.fillStyle = col
      g.beginPath(); g.arc(dx, dy, 16, 0, Math.PI * 2); g.fill()
      g.strokeStyle = '#fefce8'
      g.lineWidth = 3
      g.beginPath(); g.arc(dx, dy, 10, 0, Math.PI * 2); g.stroke()
      g.fillStyle = col
      g.beginPath(); g.arc(dx, dy, 5, 0, Math.PI * 2); g.fill()
    }
  } else if (idx === 5) {
    // 三條（翠綠竹節）
    const drawBamboo = (bx: number, by: number, h: number) => {
      g.fillStyle = '#15803d'
      g.fillRect(bx - 7, by - h / 2, 14, h)
      g.fillStyle = '#86efac'
      g.fillRect(bx - 3, by - h / 2 + 4, 6, h - 8)
      g.fillStyle = '#14532d'
      g.fillRect(bx - 9, by - 3, 18, 6)
    }
    drawBamboo(64, 48, 42)
    drawBamboo(42, 108, 44)
    drawBamboo(86, 108, 44)
  } else {
    // 東風 / 南風
    g.fillStyle = '#0f172a'
    g.font = '900 82px serif'
    g.fillText(idx === 6 ? '東' : '南', 64, 84)
  }

  const tex = new THREE.CanvasTexture(c)
  tex.colorSpace = THREE.SRGBColorSpace
  MAHJONG_TILE_TEX.set(idx, tex)
  return tex
}

function ProjectileView({ p }: { p: Projectile }) {
  const g = useRef<THREE.Group>(null)
  const spin = useRef<THREE.Group>(null)
  const gs = useGameStore.getState()
  const ownerChar = gs.fighters[p.owner]?.character ?? gs.selection[p.owner]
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
      if (skillId === 'zhongli.ult') {
        const fallProg = THREE.MathUtils.clamp((p.traveled ?? 0) / 18.5, 0, 1)
        g.current.position.z = THREE.MathUtils.lerp(-1.6, 0.15, Math.pow(fallProg, 0.85))
        g.current.scale.setScalar(THREE.MathUtils.lerp(0.16, 1.22, Math.pow(fallProg, 1.35)))
      }
      if (skillId === 'desscaras.side') g.current.rotation.z = Math.atan2(p.vel[1], p.vel[0])
      if (skillId === 'raloud.s1') g.current.rotation.z += 0.35
    }
    if (spin.current) {
      if (charId === 'mahjong') {
        const tt = performance.now() * 0.001
        spin.current.rotation.x = Math.sin(tt * 5 + p.id) * 0.45
        spin.current.rotation.y = Math.sin(tt * 4 + p.id * 1.7) * 0.6
        spin.current.rotation.z = Math.sin(tt * 3 + p.id) * 0.25
      } else if (
        charId === 'minion' || charId === 'shopper' || charId === 'rayman' || charId === 'wheelchair' || charId === 'segway' || charId === 'dad' ||
        charId === 'taki' || charId === 'kikuri' || charId === 'nyamu' || charId === 'uika' || charId === 'mutsumi' || charId === 'miku' || charId === 'teto' ||
        charId === 'kong' || charId === 'mario' || charId === 'bomber' || charId === 'snake' || charId === 'marisa' || charId === 'reimu' ||
        charId === 'yugi' || charId === 'kaiba' || charId === 'tetro' || charId === 'rapi' || charId === 'yodaka' || charId === 'kaoruko' ||
        charId === 'akira' || charId === 'kotone' || charId === 'chinatsu' || (charId === 'pig' && p.color !== '#ffffff')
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
        ) : charId === 'siren' ? (
          /* NIKKE 小美人魚：3D 夢幻虹彩泡泡球 */
          <group>
            <mesh><sphereGeometry args={[r * 0.95, 16, 14]} /><meshStandardMaterial color="#bae6fd" emissive="#38bdf8" emissiveIntensity={0.85} transparent opacity={0.62} roughness={0.08} metalness={0.2} /></mesh>
            <mesh position={[r * 0.32, r * 0.32, r * 0.42]}><sphereGeometry args={[r * 0.24, 8, 8]} /><meshBasicMaterial color="#ffffff" transparent opacity={0.85} /></mesh>
            <mesh><torusGeometry args={[r * 0.98, r * 0.06, 8, 20]} /><meshBasicMaterial color="#e0f2fe" transparent opacity={0.75} blending={ADD} depthWrite={false} /></mesh>
          </group>
        ) : charId === 'hkKnight' ? (
          /* 空洞騎士小騎士：3D 暗影之魂（黑白顛倒！漆黑虛空本體＋發光純白雙眼＋白邊靈暈＋飄散黑影尾鬚與黑滴） */
          <group>
            {/* 外層白色靈暈輪廓，讓漆黑本體在暗背景仍清晰醒目 */}
            <mesh position={[r * 0.2, 0, 0]} scale={[1.38, 1.02, 0.78]}><sphereGeometry args={[r * 0.78, 14, 12]} /><meshBasicMaterial color="#ffffff" transparent opacity={0.32} depthWrite={false} /></mesh>
            {/* 漆黑虛空主體 */}
            <mesh position={[r * 0.25, 0, 0]} scale={[1.28, 0.92, 0.72]}><sphereGeometry args={[r * 0.75, 14, 12]} /><meshBasicMaterial color="#05070b" /></mesh>
            {/* 招牌發光純白雙眼（正反兩側皆可見） */}
            <mesh position={[r * 0.62, -r * 0.08, r * 0.44]} rotation={[0, 0, 0.35]} scale={[0.75, 1.25, 0.4]}><sphereGeometry args={[r * 0.22, 10, 10]} /><meshBasicMaterial color="#ffffff" /></mesh>
            <mesh position={[r * 0.92, -r * 0.04, r * 0.24]} rotation={[0, 0, 0.15]} scale={[0.62, 1.15, 0.4]}><sphereGeometry args={[r * 0.18, 10, 10]} /><meshBasicMaterial color="#ffffff" /></mesh>
            <mesh position={[r * 0.62, -r * 0.08, -r * 0.44]} rotation={[0, 0, 0.35]} scale={[0.75, 1.25, 0.4]}><sphereGeometry args={[r * 0.22, 10, 10]} /><meshBasicMaterial color="#ffffff" /></mesh>
            <mesh position={[r * 0.92, -r * 0.04, -r * 0.24]} rotation={[0, 0, 0.15]} scale={[0.62, 1.15, 0.4]}><sphereGeometry args={[r * 0.18, 10, 10]} /><meshBasicMaterial color="#ffffff" /></mesh>
            {/* 三股漆黑尾鬚＋兩顆飄散黑滴 */}
            <mesh position={[-r * 0.68, r * 0.32, 0]} rotation={[0, 0, Math.PI / 2 - 0.12]}><coneGeometry args={[r * 0.24, r * 1.45, 8]} /><meshBasicMaterial color="#05070b" /></mesh>
            <mesh position={[-r * 0.78, -r * 0.04, 0]} rotation={[0, 0, Math.PI / 2]}><coneGeometry args={[r * 0.26, r * 1.65, 8]} /><meshBasicMaterial color="#05070b" /></mesh>
            <mesh position={[-r * 0.55, -r * 0.42, 0]} rotation={[0, 0, Math.PI / 2 + 0.15]}><coneGeometry args={[r * 0.18, r * 1.15, 8]} /><meshBasicMaterial color="#05070b" /></mesh>
            <mesh position={[-r * 1.45, r * 0.22, 0]} scale={[1.25, 0.85, 0.8]}><sphereGeometry args={[r * 0.16, 8, 8]} /><meshBasicMaterial color="#05070b" /></mesh>
            <mesh position={[-r * 1.28, -r * 0.3, 0]} scale={[1.2, 0.85, 0.8]}><sphereGeometry args={[r * 0.14, 8, 8]} /><meshBasicMaterial color="#05070b" /></mesh>
          </group>
        ) : charId === 'hornet' ? (
          /* 絲之歌大黃蜂：3D 飛射銀白骨針＋尾環＋白絲線 */
          <group>
            <mesh position={[r * 0.4, 0, 0]} rotation={[0, 0, -Math.PI / 2]}><coneGeometry args={[r * 0.22, r * 2.8, 8]} /><meshStandardMaterial color="#f1f5f9" emissive="#e2e8f0" emissiveIntensity={0.5} metalness={0.85} /></mesh>
            <mesh position={[-r * 1.15, 0, 0]}><torusGeometry args={[r * 0.3, r * 0.08, 6, 12]} /><meshStandardMaterial color="#cbd5e1" /></mesh>
            <mesh position={[-r * 2.6, 0, 0]} rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[r * 0.04, r * 0.04, r * 2.8, 6]} /><meshBasicMaterial color="#ffffff" transparent opacity={0.75} /></mesh>
          </group>
        ) : charId === 'penitent' ? (
          /* Blasphemous 懺悔者：3D 旋轉血紅荊棘斬月 */
          <group>
            <mesh><torusGeometry args={[r * 0.85, r * 0.2, 8, 16, Math.PI * 1.35]} /><meshStandardMaterial color="#dc2626" emissive="#991b1b" emissiveIntensity={1.2} /></mesh>
            <mesh><torusGeometry args={[r * 0.95, r * 0.07, 6, 16, Math.PI * 1.35]} /><meshBasicMaterial color="#fef08a" transparent opacity={0.8} blending={ADD} /></mesh>
          </group>
        ) : charId === 'joseph' ? (
          /* JOJO 喬瑟夫：3D 雙顆金色波紋鋼球（Clacker Volley）＋波紋電弧 */
          <group>
            <mesh position={[r * 0.55, 0, 0]}><sphereGeometry args={[r * 0.48, 12, 10]} /><meshStandardMaterial color="#facc15" emissive="#eab308" emissiveIntensity={0.9} metalness={0.8} /></mesh>
            <mesh position={[-r * 0.55, 0, 0]}><sphereGeometry args={[r * 0.48, 12, 10]} /><meshStandardMaterial color="#facc15" emissive="#eab308" emissiveIntensity={0.9} metalness={0.8} /></mesh>
            <mesh rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[r * 0.07, r * 0.07, r * 1.1, 6]} /><meshBasicMaterial color="#fef08a" /></mesh>
          </group>
        ) : charId === 'spongebob' ? (
          /* 海綿寶寶：s2 拋出 3D 美味蟹堡，s1 吹出 3D 七彩大泡泡 */
          skillId.endsWith('.s2') ? (
            <group>
              <mesh position={[0, r * 0.32, 0]}><sphereGeometry args={[r * 0.72, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2]} /><meshStandardMaterial color="#d97706" /></mesh>
              <mesh position={[0, r * 0.14, 0]}><cylinderGeometry args={[r * 0.76, r * 0.76, r * 0.12, 12]} /><meshStandardMaterial color="#22c55e" /></mesh>
              <mesh position={[0, 0, 0]}><cylinderGeometry args={[r * 0.74, r * 0.74, r * 0.22, 12]} /><meshStandardMaterial color="#78350f" /></mesh>
              <mesh position={[0, -r * 0.24, 0]}><cylinderGeometry args={[r * 0.72, r * 0.68, r * 0.2, 12]} /><meshStandardMaterial color="#f59e0b" /></mesh>
            </group>
          ) : (
            <group>
              <mesh><sphereGeometry args={[r * 1.0, 16, 14]} /><meshStandardMaterial color="#e0f2fe" emissive="#7dd3fc" emissiveIntensity={0.65} transparent opacity={0.55} roughness={0.05} /></mesh>
              <mesh position={[r * 0.35, r * 0.35, r * 0.45]}><sphereGeometry args={[r * 0.22, 8, 8]} /><meshBasicMaterial color="#ffffff" /></mesh>
            </group>
          )
        ) : charId === 'patrick' ? (
          /* 派大星：3D 三球巨無霸冰淇淋甜筒 */
          <group>
            <mesh position={[0, -r * 0.48, 0]} rotation={[Math.PI, 0, 0]}><coneGeometry args={[r * 0.48, r * 1.15, 10]} /><meshStandardMaterial color="#d97706" roughness={0.8} /></mesh>
            <mesh position={[0, r * 0.2, 0]}><sphereGeometry args={[r * 0.52, 12, 10]} /><meshStandardMaterial color="#f9a8d4" /></mesh>
            <mesh position={[0, r * 0.68, 0]}><sphereGeometry args={[r * 0.42, 12, 10]} /><meshStandardMaterial color="#fef3c7" /></mesh>
          </group>
        ) : charId === 'jake' ? (
          /* Subway Surfers Jake：3D 塗鴉噴漆罐 */
          <group>
            <mesh><cylinderGeometry args={[r * 0.44, r * 0.44, r * 1.35, 12]} /><meshStandardMaterial color="#38bdf8" metalness={0.55} /></mesh>
            <mesh position={[0, r * 0.75, 0]}><cylinderGeometry args={[r * 0.22, r * 0.42, r * 0.25, 10]} /><meshStandardMaterial color="#f8fafc" /></mesh>
            <mesh position={[0, r * 0.94, 0]}><cylinderGeometry args={[r * 0.14, r * 0.14, r * 0.16, 8]} /><meshStandardMaterial color="#ef4444" /></mesh>
          </group>
        ) : charId === 'stsRegent' ? (
          /* Slay the Spire 2 儲君：3D 旋轉金星彈 */
          <group>
            <mesh><octahedronGeometry args={[r * 0.95, 0]} /><meshStandardMaterial color="#fef08a" emissive="#fbbf24" emissiveIntensity={1.4} metalness={0.5} /></mesh>
            <mesh rotation={[Math.PI / 4, Math.PI / 4, 0]}><octahedronGeometry args={[r * 0.95, 0]} /><meshStandardMaterial color="#fde047" emissive="#f59e0b" emissiveIntensity={1.1} /></mesh>
          </group>
        ) : charId === 'stsFool' ? (
          /* Slay the Spire 2 愚者：3D 發光翡翠能量長箭＋紅羽箭尾 */
          <group>
            <mesh position={[0, 0, 0]} rotation={[0, 0, -Math.PI / 2]}><cylinderGeometry args={[r * 0.14, r * 0.14, r * 2.4, 8]} /><meshStandardMaterial color="#86efac" emissive="#4ade80" emissiveIntensity={1.6} /></mesh>
            <mesh position={[r * 1.25, 0, 0]} rotation={[0, 0, -Math.PI / 2]}><coneGeometry args={[r * 0.45, r * 0.9, 4]} /><meshStandardMaterial color="#86efac" emissive="#22c55e" emissiveIntensity={1.8} /></mesh>
            <mesh position={[-r * 1.05, 0, 0]}><boxGeometry args={[r * 0.55, r * 0.42, r * 0.12]} /><meshStandardMaterial color="#ef4444" emissive="#dc2626" emissiveIntensity={0.6} /></mesh>
          </group>
        ) : charId === 'stsDefect' ? (
          /* Slay the Spire 2 故障機器人：3D 雷電／冰霜元素法球 */
          <group>
            <mesh><sphereGeometry args={[r * 0.78, 14, 12]} /><meshStandardMaterial color="#7dd3fc" emissive="#38bdf8" emissiveIntensity={1.3} /></mesh>
            <mesh rotation={[Math.PI / 3, 0, 0]}><torusGeometry args={[r * 1.02, r * 0.09, 6, 18]} /><meshBasicMaterial color="#fde047" blending={ADD} /></mesh>
            <mesh rotation={[-Math.PI / 3, Math.PI / 4, 0]}><torusGeometry args={[r * 1.02, r * 0.09, 6, 18]} /><meshBasicMaterial color="#38bdf8" blending={ADD} /></mesh>
          </group>
        ) : charId === 'stsNecro' ? (
          /* Slay the Spire 2 亡靈契約師：3D 厄運亡靈紫焰骷髏球 */
          <group>
            <mesh><sphereGeometry args={[r * 0.75, 12, 10]} /><meshStandardMaterial color="#e2e8f0" emissive="#a855f7" emissiveIntensity={0.85} /></mesh>
            <mesh position={[r * 0.45, r * 0.15, r * 0.45]}><sphereGeometry args={[r * 0.16, 6, 6]} /><meshBasicMaterial color="#4ade80" /></mesh>
            <mesh position={[r * 0.45, -r * 0.15, r * 0.45]}><sphereGeometry args={[r * 0.16, 6, 6]} /><meshBasicMaterial color="#4ade80" /></mesh>
            <mesh><sphereGeometry args={[r * 1.08, 10, 10]} /><meshBasicMaterial color="#9333ea" transparent opacity={0.35} blending={ADD} depthWrite={false} /></mesh>
          </group>
        ) : charId === 'donquixote' ? (
          /* Limbus Company Don Quixote：3D 血紅 E.G.O 騎士長槍 */
          <group>
            <mesh position={[r * 0.3, 0, 0]} rotation={[0, 0, -Math.PI / 2]}><coneGeometry args={[r * 0.36, r * 2.8, 8]} /><meshStandardMaterial color="#dc2626" emissive="#ef4444" emissiveIntensity={1.1} metalness={0.5} /></mesh>
            <mesh position={[-r * 1.15, 0, 0]} rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[r * 0.42, r * 0.42, r * 0.24, 10]} /><meshStandardMaterial color="#fde047" metalness={0.7} /></mesh>
          </group>
        ) : charId === 'glimmer' ? (
          /* Well Dweller 微光：s2 拋出 3D 燃燒瓶（玻璃瓶＋橘紅燃油＋燃燒布芯火焰），s1 飛射燃燒火柴棒 */
          skillId.endsWith('.s2') ? (
            <group rotation={[0, 0, -0.45]}>
              {/* 半透明綠褐玻璃瓶身＋內部燃燒油液 */}
              <mesh position={[0, -r * 0.15, 0]}><cylinderGeometry args={[r * 0.44, r * 0.46, r * 1.1, 12]} /><meshStandardMaterial color="#84cc16" transparent opacity={0.58} roughness={0.12} metalness={0.15} /></mesh>
              <mesh position={[0, -r * 0.28, 0]}><cylinderGeometry args={[r * 0.38, r * 0.4, r * 0.72, 10]} /><meshStandardMaterial color="#f97316" emissive="#ea580c" emissiveIntensity={1.1} /></mesh>
              {/* 瓶頸與塞布條 */}
              <mesh position={[0, r * 0.62, 0]}><cylinderGeometry args={[r * 0.18, r * 0.28, r * 0.52, 10]} /><meshStandardMaterial color="#a3e635" transparent opacity={0.65} roughness={0.15} /></mesh>
              <mesh position={[0, r * 0.94, 0]}><cylinderGeometry args={[r * 0.14, r * 0.14, r * 0.24, 8]} /><meshStandardMaterial color="#f8fafc" roughness={0.85} /></mesh>
              {/* 瓶口高燃烈焰 */}
              <mesh position={[0, r * 1.32, 0]}><coneGeometry args={[r * 0.38, r * 0.85, 8]} /><meshStandardMaterial color="#f97316" emissive="#f97316" emissiveIntensity={1.6} transparent opacity={0.92} /></mesh>
              <mesh position={[0, r * 1.24, 0]}><coneGeometry args={[r * 0.22, r * 0.6, 8]} /><meshBasicMaterial color="#fef08a" /></mesh>
            </group>
          ) : (
            <group>
              <mesh position={[-r * 0.2, 0, 0]} rotation={[0, 0, -Math.PI / 2]}><boxGeometry args={[r * 0.24, r * 2.1, r * 0.24]} /><meshStandardMaterial color="#d6b48c" /></mesh>
              <mesh position={[r * 0.9, 0, 0]}><sphereGeometry args={[r * 0.34, 10, 10]} /><meshStandardMaterial color="#dc2626" emissive="#ea580c" emissiveIntensity={1.0} /></mesh>
              <mesh position={[r * 1.35, 0, 0]} rotation={[0, 0, -Math.PI / 2]}><coneGeometry args={[r * 0.42, r * 0.95, 8]} /><meshBasicMaterial color="#fef08a" /></mesh>
            </group>
          )
        ) : charId === 'genichiro' ? (
          /* 隻狼 葦名弦一郎：巴之雷・貫穿黃金雷箭 */
          <group>
            <mesh position={[0, 0, 0]} rotation={[0, 0, -Math.PI / 2]}><cylinderGeometry args={[r * 0.14, r * 0.14, r * 3.0, 6]} /><meshStandardMaterial color="#fef08a" emissive="#fde047" emissiveIntensity={1.5} /></mesh>
            <mesh position={[r * 1.4, 0, 0]} rotation={[0, 0, -Math.PI / 2]}><coneGeometry args={[r * 0.34, r * 0.9, 4]} /><meshStandardMaterial color="#ffffff" emissive="#facc15" emissiveIntensity={1.6} /></mesh>
            <mesh position={[-r * 0.5, 0, 0]}><torusGeometry args={[r * 0.52, r * 0.08, 6, 14]} /><meshBasicMaterial color="#ef4444" blending={ADD} /></mesh>
          </group>
        ) : charId === 'isshin' ? (
          /* 隻狼 葦名一心：火繩銃金焰彈丸 vs 秘傳・龍閃真空斬波 */
          skillId.endsWith('.s1') ? (
            <group>
              <mesh><sphereGeometry args={[r * 0.58, 10, 10]} /><meshStandardMaterial color="#fde047" emissive="#fb923c" emissiveIntensity={1.6} /></mesh>
              <mesh position={[-r * 0.85, 0, 0]} rotation={[0, 0, Math.PI / 2]}><coneGeometry args={[r * 0.35, r * 1.6, 8]} /><meshBasicMaterial color="#fbbf24" transparent opacity={0.85} blending={ADD} /></mesh>
            </group>
          ) : (
            <group>
              <mesh rotation={[0, 0, -Math.PI / 2]}><torusGeometry args={[r * 0.95, r * 0.22, 6, 18, Math.PI]} /><meshStandardMaterial color="#f8fafc" emissive="#93c5fd" emissiveIntensity={1.4} /></mesh>
              <mesh><ringGeometry args={[r * 0.6, r * 1.25, 16]} /><meshBasicMaterial color="#e0f2fe" transparent opacity={0.55} side={THREE.DoubleSide} blending={ADD} /></mesh>
            </group>
          )
        ) : charId === 'molly' || charId === 'sean' || charId === 'duncan' || charId === 'nathaniel' || charId === 'endor' ? (
          /* 神魔之塔五屬性主角：發光多面體 3D 元素符石 */
          <group>
            <mesh><octahedronGeometry args={[r * 0.72, 0]} /><meshStandardMaterial color={p.color} emissive={p.color} emissiveIntensity={1.45} metalness={0.3} roughness={0.18} /></mesh>
            <mesh><octahedronGeometry args={[r * 0.9, 0]} /><meshBasicMaterial color="#ffffff" wireframe transparent opacity={0.45} /></mesh>
            <mesh><torusGeometry args={[r * 0.96, r * 0.08, 6, 18]} /><meshBasicMaterial color={p.color} transparent opacity={0.7} blending={ADD} /></mesh>
          </group>
        ) : charId === 'sbOdyssey' || charId === 'sbX3' || charId === 'sbBastion' || charId === 'sbAries' ? (
          /* Starblast Tier 7 星艦：發光霓虹電漿雷射脈衝彈 */
          charId === 'sbOdyssey' || charId === 'sbAries' ? (
            <group>
              <mesh><sphereGeometry args={[r * 0.72, 12, 12]} /><meshStandardMaterial color={p.color} emissive={p.color} emissiveIntensity={1.6} /></mesh>
              <mesh><sphereGeometry args={[r * 0.42, 8, 8]} /><meshBasicMaterial color="#ffffff" /></mesh>
              <mesh><torusGeometry args={[r * 0.96, r * 0.1, 6, 18]} /><meshBasicMaterial color={p.color} transparent opacity={0.75} blending={ADD} /></mesh>
            </group>
          ) : (
            <group>
              <mesh rotation={[0, 0, -Math.PI / 2]}><cylinderGeometry args={[r * 0.24, r * 0.24, r * 3.0, 8]} /><meshStandardMaterial color={p.color} emissive={p.color} emissiveIntensity={1.65} /></mesh>
              <mesh rotation={[0, 0, -Math.PI / 2]}><cylinderGeometry args={[r * 0.11, r * 0.11, r * 2.8, 6]} /><meshBasicMaterial color="#ffffff" /></mesh>
            </group>
          )
        ) : charId === 'vector' ? (
          /* 神偷奶爸 維克特 Vector：食人魚彈 / 紫色烏賊 / 縮小的月球 / 縮小光線 */
          skillId.endsWith('.s1') ? (
            <group>
              <mesh scale={[1.25, 0.9, 0.72]}><sphereGeometry args={[r * 0.72, 10, 10]} /><meshStandardMaterial color="#ef4444" roughness={0.4} /></mesh>
              <mesh position={[r * 0.65, -r * 0.08, 0]}><boxGeometry args={[r * 0.35, r * 0.22, r * 0.3]} /><meshBasicMaterial color="#f8fafc" /></mesh>
              <mesh position={[-r * 0.85, 0, 0]} rotation={[0, 0, Math.PI / 2]}><coneGeometry args={[r * 0.42, r * 0.65, 4]} /><meshStandardMaterial color="#b91c1c" /></mesh>
            </group>
          ) : skillId.endsWith('.ult') ? (
            <group>
              <mesh><sphereGeometry args={[r * 0.92, 16, 14]} /><meshStandardMaterial color="#e2e8f0" roughness={0.85} /></mesh>
              <mesh position={[r * 0.35, r * 0.28, r * 0.62]}><sphereGeometry args={[r * 0.24, 8, 8]} /><meshStandardMaterial color="#94a3b8" /></mesh>
              <mesh position={[-r * 0.28, -r * 0.32, r * 0.65]}><sphereGeometry args={[r * 0.18, 8, 8]} /><meshStandardMaterial color="#64748b" /></mesh>
              <mesh><torusGeometry args={[r * 1.15, r * 0.08, 6, 20]} /><meshBasicMaterial color="#38bdf8" transparent opacity={0.7} blending={ADD} /></mesh>
            </group>
          ) : skillId.endsWith('.down') || skillId.endsWith('.up') ? (
            <group>
              <mesh position={[0, r * 0.25, 0]}><coneGeometry args={[r * 0.55, r * 1.1, 8]} /><meshStandardMaterial color="#a855f7" emissive="#7e22ce" emissiveIntensity={0.6} /></mesh>
              <mesh position={[0, -r * 0.45, 0]}><cylinderGeometry args={[r * 0.4, r * 0.5, r * 0.6, 8]} /><meshStandardMaterial color="#c084fc" /></mesh>
            </group>
          ) : (
            <group>
              <mesh rotation={[0, 0, -Math.PI / 2]}><cylinderGeometry args={[r * 0.2, r * 0.2, r * 2.8, 8]} /><meshStandardMaterial color="#38bdf8" emissive="#7dd3fc" emissiveIntensity={1.6} /></mesh>
              <mesh rotation={[0, 0, -Math.PI / 2]}><cylinderGeometry args={[r * 0.09, r * 0.09, r * 2.6, 6]} /><meshBasicMaterial color="#ffffff" /></mesh>
            </group>
          )
        ) : charId === 'raidriar' || charId === 'siris' ? (
          /* Infinity Blade：無盡之劍金青弧光劍氣 / 賽瑞斯冰霜・烈焰・聖光斬波 */
          <group>
            <mesh rotation={[0, 0, Math.PI / 2]}><torusGeometry args={[r * 0.85, r * 0.16, 6, 14, Math.PI]} /><meshStandardMaterial color={p.color} emissive={p.color} emissiveIntensity={1.45} /></mesh>
            <mesh><octahedronGeometry args={[r * 0.55, 0]} /><meshBasicMaterial color="#ffffff" /></mesh>
          </group>
        ) : charId === 'guardian' ? (
          /* 守望傳說守護者：3D 利貝拉雷霆箭／金光劍氣 */
          <group>
            <mesh position={[r * 0.2, 0, 0]} rotation={[0, 0, -Math.PI / 2]}><coneGeometry args={[r * 0.3, r * 2.4, 8]} /><meshStandardMaterial color={p.color} emissive={p.color} emissiveIntensity={1.25} /></mesh>
            <mesh position={[-r * 0.85, 0, 0]}><torusGeometry args={[r * 0.42, r * 0.08, 6, 14]} /><meshBasicMaterial color="#fde047" blending={ADD} /></mesh>
          </group>
        ) : charId === 'mahjong' ? (
          (() => {
            const mr = Math.min(r, 0.58) * 0.68
            return (
              <group>
                {/* 3D 麻將牌：象牙白牌體正面 + 翡翠綠玉牌背 + 繪製牌面花色 */}
                <mesh>
                  <boxGeometry args={[mr * 1.35, mr * 1.8, mr * 0.48]} />
                  <meshStandardMaterial color="#fefce8" roughness={0.28} metalness={0.05} />
                </mesh>
                <mesh position={[0, 0, -mr * 0.3]}>
                  <boxGeometry args={[mr * 1.37, mr * 1.82, mr * 0.28]} />
                  <meshStandardMaterial color="#15803d" emissive="#166534" emissiveIntensity={0.25} roughness={0.35} />
                </mesh>
                <mesh position={[0, 0, mr * 0.25]}>
                  <planeGeometry args={[mr * 1.2, mr * 1.64]} />
                  <meshBasicMaterial map={getMahjongTileTex(p.id % 8)} />
                </mesh>
              </group>
            )
          })()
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
          <RaloudWheel3D radius={r * 1.12} tilt={[0.18, 0.42, 0]} autoSpin={14} withRope />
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
            {/* ChatGPT：六瓣交織花結飛輪 */}
            <mesh rotation={[Math.PI / 2, 0, 0]}><cylinderGeometry args={[r * 0.96, r * 0.96, r * 0.22, 24]} /><meshStandardMaterial color="#0b1311" emissive="#10a37f" emissiveIntensity={0.45} /></mesh>
            {[0, 1, 2, 3, 4, 5].map((i) => (
              <group key={i} rotation={[0, 0, (i * Math.PI) / 3]}>
                <mesh position={[r * 0.14, r * 0.46, r * 0.14]} rotation={[0, 0, -0.52]}>
                  <torusGeometry args={[r * 0.3, r * 0.095, 8, 16, Math.PI * 1.05]} />
                  <meshBasicMaterial color="#ffffff" />
                </mesh>
              </group>
            ))}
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
        ) : charId === 'klee' ? (
          <>
            {/* 可莉：蹦蹦炸彈／詭雷（紅白兔耳彈體＋四葉草金徽＋引信火花） */}
            <mesh><sphereGeometry args={[r * 0.9, 14, 12]} /><meshStandardMaterial color="#fef2f2" roughness={0.35} /></mesh>
            <mesh position={[0, r * 0.22, 0]}><sphereGeometry args={[r * 0.78, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.58]} /><meshStandardMaterial color="#dc2626" roughness={0.4} /></mesh>
            <mesh position={[-r * 0.34, r * 0.98, 0]} rotation={[0, 0, 0.25]}><capsuleGeometry args={[r * 0.14, r * 0.42, 4, 8]} /><meshStandardMaterial color="#fef2f2" /></mesh>
            <mesh position={[r * 0.34, r * 0.98, 0]} rotation={[0, 0, -0.25]}><capsuleGeometry args={[r * 0.14, r * 0.42, 4, 8]} /><meshStandardMaterial color="#fef2f2" /></mesh>
            <mesh position={[0, r * 1.15, 0]}><sphereGeometry args={[r * 0.24, 8, 8]} /><meshBasicMaterial color={p.ttlMs < 650 ? '#ef4444' : '#fde047'} /></mesh>
          </>
        ) : charId === 'zhongli' ? (
          skillId === 'zhongli.ult' || r >= 1.5 ? (
            <ZhongliMeteor3D scale={r * 0.9} tailRotation={[0, 0, Math.PI / 2]} spinSpeed={2.2} />
          ) : (
            <>
              {/* 鍾離：岩脊共鳴金珀岩柱波 */}
              <mesh><boxGeometry args={[r * 0.85, r * 1.95, r * 0.85]} /><meshStandardMaterial color="#451a03" emissive="#f59e0b" emissiveIntensity={0.85} /></mesh>
              <mesh rotation={[Math.PI / 2, 0, 0]}><torusGeometry args={[r * 1.12, r * 0.1, 8, 18]} /><meshBasicMaterial color="#fde047" transparent opacity={0.85} blending={ADD} depthWrite={false} /></mesh>
            </>
          )
        ) : charId === 'chinatsu' ? (
          <>
            {/* 鹿野千夏：3D 橘色籃球（橘色球體＋三道立體黑色籃球紋路） */}
            <mesh><sphereGeometry args={[r * 0.96, 16, 14]} /><meshStandardMaterial color="#ea580c" roughness={0.6} /></mesh>
            <mesh><torusGeometry args={[r * 0.97, Math.max(0.025, r * 0.055), 6, 20]} /><meshBasicMaterial color="#18181b" /></mesh>
            <mesh rotation={[0, Math.PI / 2, 0]}><torusGeometry args={[r * 0.97, Math.max(0.025, r * 0.055), 6, 20]} /><meshBasicMaterial color="#18181b" /></mesh>
            <mesh rotation={[Math.PI / 2, 0, 0]}><torusGeometry args={[r * 0.97, Math.max(0.025, r * 0.055), 6, 20]} /><meshBasicMaterial color="#18181b" /></mesh>
          </>
        ) : charId === 'taiki' ? (
          <>
            {/* 豬股大喜：3D 羽毛球（白色圓形軟木球頭＋藍白邊條＋後方放射狀羽毛裙擺，+X 朝飛行方向） */}
            <mesh position={[r * 0.42, 0, 0]}><sphereGeometry args={[r * 0.34, 12, 10]} /><meshStandardMaterial color="#f8fafc" roughness={0.45} /></mesh>
            <mesh position={[r * 0.2, 0, 0]} rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[r * 0.32, r * 0.34, r * 0.14, 12]} /><meshStandardMaterial color="#0ea5e9" /></mesh>
            <mesh position={[-r * 0.34, 0, 0]} rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[r * 0.78, r * 0.3, r * 0.98, 12, 1, true]} /><meshStandardMaterial color="#ffffff" emissive="#e0f2fe" emissiveIntensity={0.28} side={2} roughness={0.5} /></mesh>
            <mesh position={[-r * 0.34, 0, 0]} rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[r * 0.72, r * 0.27, r * 0.94, 8, 1, true]} /><meshBasicMaterial color="#bae6fd" wireframe /></mesh>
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
        {p.timedBomb && (
          <mesh>
            <sphereGeometry args={[r * (p.ttlMs < 650 ? 1.38 : 1.18), 12, 12]} />
            <meshBasicMaterial
              color={p.ttlMs < 650 ? '#ef4444' : '#fde047'}
              transparent
              opacity={p.ttlMs < 650 ? 0.42 : 0.22}
              blending={ADD}
              depthWrite={false}
            />
          </mesh>
        )}
      </group>
    </group>
  )
}
const MemoProjectileView = memo(ProjectileView)
export function Projectiles() {
  useGameStore((s) => s.projVersion)
  return <>{runtime.projectiles.map((p) => <MemoProjectileView key={p.id} p={p} />)}</>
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
  const extraRef = useRef<THREE.Group>(null)
  const disc = useRef<THREE.MeshBasicMaterial>(null)
  const ring = useRef<THREE.Mesh>(null)
  const charId = useGameStore.getState().selection[z.owner]
  const sides = charId === 'reimu' ? 8 : charId === 'snake' ? 4 : 6
  useFrame((_, dt) => {
    const fade = Math.min(1, z.ttlMs / 300, (z.durationMs - z.ttlMs) / 150 + 0.01)
    if (disc.current) disc.current.opacity = 0.24 * fade
    if (ring.current) ring.current.rotation.z += dt * (charId === 'reimu' ? 2.2 : 1.5)
    if (extraRef.current) extraRef.current.rotation.z += dt * 0.65
    g.current?.scale.setScalar(0.92 + 0.08 * Math.sin(performance.now() / 200))
  })
  const hakuriZone = charId === 'hakuri' ? (z.color === '#65a30d' ? 'web' : z.color === '#f472b6' ? 'sake' : null) : null
  const isIceZone = charId === 'ruri' && (z.color === '#7dd3fc' || z.color === '#bae6fd')
  const isPoisonCloud = charId === 'maomao' || charId === 'viper'
  const isWaterMist = charId === 'sojo'
  const isBentoTrap = charId === 'saki'
  const isLotusPond = charId === 'ladyfrog' || charId === 'frogger'
  const isClockZone = charId === 'claude'
  const isShikigamiZone = charId === 'kiyoka'
  const isDreamZone = charId === 'miyo'
  const isGardenZone = charId === 'mutsumi'
  const isMatchaZone = charId === 'rana'
  const isGothicZone = charId === 'sakiko' || charId === 'umiri' || charId === 'uika'
  const isSingularity = (charId === 'gojo' || charId === 'acheron') && (z.pull ?? 0) > 5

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
      {isIceZone && ( // 青木瑠璃「冰息凍結」：3D 結冰晶面與環狀冰刺
        <group position={[0, 0, 0.04]}>
          {Array.from({ length: 8 }, (_, i) => {
            const a = (i / 8) * Math.PI * 2
            return (
              <mesh key={i} position={[Math.cos(a) * z.radius * 0.78, Math.sin(a) * z.radius * 0.78, 0.32]} rotation={[Math.PI / 2, 0, a]}>
                <coneGeometry args={[0.24, 0.75, 5]} />
                <meshStandardMaterial color="#e0f2fe" emissive="#38bdf8" emissiveIntensity={0.55} transparent opacity={0.85} />
              </mesh>
            )
          })}
        </group>
      )}
      {isPoisonCloud && ( // 猫猫／Viper：立體翻湧的藥草劇毒煙霧團
        <group ref={extraRef} position={[0, 0, 0.28]}>
          {Array.from({ length: 9 }, (_, i) => {
            const a = (i / 9) * Math.PI * 2
            const dist = (i % 2 === 0 ? 0.42 : 0.72) * z.radius
            return (
              <mesh key={i} position={[Math.cos(a) * dist, Math.sin(a) * dist, (i % 3) * 0.22]}>
                <sphereGeometry args={[0.42 + (i % 3) * 0.14, 10, 10]} />
                <meshBasicMaterial color={i % 2 === 0 ? '#a3e635' : '#4ade80'} transparent opacity={0.32} blending={ADD} depthWrite={false} />
              </mesh>
            )
          })}
        </group>
      )}
      {isWaterMist && ( // 雙城嚴一「降」：立體半透明水霧雲團＋游走電弧
        <group ref={extraRef} position={[0, 0, 0.35]}>
          {Array.from({ length: 8 }, (_, i) => {
            const a = (i / 8) * Math.PI * 2
            const dist = (0.35 + (i % 2) * 0.35) * z.radius
            return (
              <mesh key={i} position={[Math.cos(a) * dist, Math.sin(a) * dist, 0.2 + (i % 2) * 0.25]}>
                <sphereGeometry args={[0.58, 10, 10]} />
                <meshBasicMaterial color={i % 3 === 0 ? '#7dd3fc' : '#e2e8f0'} transparent opacity={0.28} blending={ADD} depthWrite={false} />
              </mesh>
            )
          })}
        </group>
      )}
      {isBentoTrap && ( // 花海咲季「營養便當」：中央 3D 便當盒＋詭異紫綠氣泡
        <group position={[0, 0, 0.16]}>
          <mesh rotation={[Math.PI / 2, 0, 0]}><boxGeometry args={[0.95, 0.28, 0.72]} /><meshStandardMaterial color="#1e293b" /></mesh>
          <mesh position={[0, 0, 0.15]} rotation={[Math.PI / 2, 0, 0]}><boxGeometry args={[0.82, 0.08, 0.6]} /><meshStandardMaterial color="#65a30d" emissive="#a855f7" emissiveIntensity={0.6} /></mesh>
          {[0, 1, 2, 3].map((i) => {
            const a = (i / 4) * Math.PI * 2
            return <mesh key={i} position={[Math.cos(a) * z.radius * 0.5, Math.sin(a) * z.radius * 0.5, 0.35]}><sphereGeometry args={[0.22, 8, 8]} /><meshBasicMaterial color={i % 2 ? '#a855f7' : '#84cc16'} transparent opacity={0.65} /></mesh>
          })}
        </group>
      )}
      {isLotusPond && ( // 粉紅蛙／青蛙：3D 荷葉與中央盛開粉紅荷花
        <group ref={extraRef} position={[0, 0, 0.06]}>
          {[0, 1, 2, 3, 4, 5].map((i) => {
            const a = (i / 6) * Math.PI * 2
            return (
              <mesh key={i} position={[Math.cos(a) * 0.45, Math.sin(a) * 0.45, 0.12]} rotation={[0.3, 0, a]}>
                <sphereGeometry args={[0.32, 8, 8]} />
                <meshStandardMaterial color="#f9a8d4" emissive="#ec4899" emissiveIntensity={0.45} />
              </mesh>
            )
          })}
          <mesh position={[0, 0, 0.2]}><sphereGeometry args={[0.24, 8, 8]} /><meshStandardMaterial color="#fde047" /></mesh>
        </group>
      )}
      {isClockZone && ( // Claude「延伸思考」：時間指針與思考刻度盤
        <group ref={extraRef} position={[0, 0, 0.04]}>
          <mesh position={[0, z.radius * 0.35, 0.02]}><boxGeometry args={[0.12, z.radius * 0.7, 0.03]} /><meshBasicMaterial color="#fde8d8" /></mesh>
          <mesh position={[z.radius * 0.22, 0, 0.02]}><boxGeometry args={[z.radius * 0.45, 0.1, 0.03]} /><meshBasicMaterial color="#fdba74" /></mesh>
          {Array.from({ length: 12 }, (_, i) => {
            const a = (i / 12) * Math.PI * 2
            return <mesh key={i} position={[Math.cos(a) * z.radius * 0.82, Math.sin(a) * z.radius * 0.82, 0.02]} rotation={[0, 0, a]}><boxGeometry args={[0.08, 0.28, 0.02]} /><meshBasicMaterial color="#fdba74" /></mesh>
          })}
        </group>
      )}
      {isShikigamiZone && ( // 久堂清霞「式神結界」：環繞佇立的陰陽道紙式神符咒
        <group ref={extraRef} position={[0, 0, 0.35]}>
          {Array.from({ length: 6 }, (_, i) => {
            const a = (i / 6) * Math.PI * 2
            return (
              <mesh key={i} position={[Math.cos(a) * z.radius * 0.78, Math.sin(a) * z.radius * 0.78, 0.2]} rotation={[Math.PI / 2, a, 0]}>
                <boxGeometry args={[0.32, 0.65, 0.04]} />
                <meshStandardMaterial color="#fef3c7" emissive="#f97316" emissiveIntensity={0.6} />
              </mesh>
            )
          })}
        </group>
      )}
      {(isDreamZone || isGothicZone) && ( // 美世夢之結界／Ave Mujica 哥德玫瑰彼岸花舞台
        <group ref={extraRef} position={[0, 0, 0.18]}>
          {Array.from({ length: 8 }, (_, i) => {
            const a = (i / 8) * Math.PI * 2
            return (
              <mesh key={i} position={[Math.cos(a) * z.radius * 0.7, Math.sin(a) * z.radius * 0.7, (i % 2) * 0.22]}>
                <octahedronGeometry args={[0.22, 0]} />
                <meshBasicMaterial color={isDreamZone ? (i % 2 ? '#f9a8d4' : '#c4b5fd') : (i % 2 ? '#ef4444' : z.color)} transparent opacity={0.85} blending={ADD} />
              </mesh>
            )
          })}
        </group>
      )}
      {(isGardenZone || isMatchaZone) && ( // 若葉睦小黃瓜菜園／要樂奈抹茶茶碗
        <group position={[0, 0, 0.15]}>
          {isMatchaZone ? (
            <mesh rotation={[Math.PI / 2, 0, 0]}><cylinderGeometry args={[0.48, 0.32, 0.38, 14]} /><meshStandardMaterial color="#14532d" emissive="#4ade80" emissiveIntensity={0.4} /></mesh>
          ) : (
            [0, 1, 2, 3].map((i) => {
              const a = (i / 4) * Math.PI * 2
              return <mesh key={i} position={[Math.cos(a) * z.radius * 0.45, Math.sin(a) * z.radius * 0.45, 0.1]} rotation={[0.4, a, 0]}><capsuleGeometry args={[0.11, 0.42, 4, 8]} /><meshStandardMaterial color="#15803d" emissive="#4ade80" emissiveIntensity={0.3} /></mesh>
            })
          )}
        </group>
      )}
      {isSingularity && ( // 五條悟「蒼」／黃泉黑洞：中央懸浮引力球
        <group position={[0, 0, 0.85]}>
          <mesh><sphereGeometry args={[0.62, 16, 16]} /><meshBasicMaterial color={charId === 'acheron' ? '#09090b' : '#1d4ed8'} /></mesh>
          <mesh><torusGeometry args={[0.95, 0.08, 8, 24]} /><meshBasicMaterial color={charId === 'acheron' ? '#e11d48' : '#60a5fa'} blending={ADD} /></mesh>
        </group>
      )}
      {/* 領域型傷害垂直範圍視覺標示：明確顯示領域平面上方 2.6 格內會受傷，領域下方安全 */}
      {z.damagePerSec > 0 && (
        <group>
          <mesh position={[0, 0, 1.3]} rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[z.radius, z.radius, 2.6, 28, 1, true]} />
            <meshBasicMaterial color={z.color} transparent opacity={0.14} side={THREE.DoubleSide} blending={ADD} depthWrite={false} />
          </mesh>
          <mesh position={[0, 0, 2.6]}>
            <ringGeometry args={[z.radius * 0.94, z.radius, 36]} />
            <meshBasicMaterial color={z.color} transparent opacity={0.72} side={THREE.DoubleSide} blending={ADD} depthWrite={false} />
          </mesh>
          {[0, 1, 2, 3].map((i) => {
            const a = (i / 4) * Math.PI * 2
            return (
              <mesh key={i} position={[Math.cos(a) * z.radius, Math.sin(a) * z.radius, 1.3]} rotation={[Math.PI / 2, 0, 0]}>
                <cylinderGeometry args={[0.032, 0.032, 2.6, 6]} />
                <meshBasicMaterial color={z.color} transparent opacity={0.55} blending={ADD} depthWrite={false} />
              </mesh>
            )
          })}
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
const MemoZoneView = memo(ZoneView)
export function Zones() {
  useGameStore((s) => s.zoneVersion)
  return <>{runtime.zones.map((z) => <MemoZoneView key={z.id} z={z} />)}</>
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

function DogModel3D({ s }: { s: Summon }) {
  const root = useRef<THREE.Group>(null)
  const pose = useRef<THREE.Group>(null)
  const head = useRef<THREE.Group>(null)
  const tail = useRef<THREE.Group>(null)
  const legFL = useRef<THREE.Group>(null)
  const legFR = useRef<THREE.Group>(null)
  const legBL = useRef<THREE.Group>(null)
  const legBR = useRef<THREE.Group>(null)

  useFrame(() => {
    const t = performance.now() * 0.001
    const liveDir = s.dir ?? (Math.abs(s.vel[0]) > 0.25 ? Math.sign(s.vel[0]) : 1)
    const running = !!s.grounded && Math.abs(s.vel[0]) > 0.45
    const air = !s.grounded
    const hurt = s.hitstunMs > 0
    const biting = s.fireCdMs > 400

    const fSwing = running ? Math.sin(t * 17 + s.id) * 0.75 : Math.sin(t * 3.8 + s.id) * 0.06
    const bSwing = running ? Math.sin(t * 17 + s.id + 1.1) * 0.75 : -Math.sin(t * 3.8 + s.id) * 0.06
    if (root.current) {
      // 固定只朝左或朝右，維持四腳平穩朝下站立，不左右亂轉或翻滾
      root.current.rotation.set(0, liveDir >= 0 ? Math.PI / 2 : -Math.PI / 2, 0)
      root.current.position.y = running ? Math.abs(Math.sin(t * 17 + s.id)) * 0.07 : Math.sin(t * 3.8 + s.id) * 0.015
    }
    if (pose.current) {
      pose.current.rotation.set(hurt ? -0.14 : biting ? 0.14 : 0, 0, 0)
    }
    if (head.current) {
      head.current.rotation.set(biting ? 0.28 : hurt ? -0.2 : running ? -0.05 : Math.sin(t * 3.2 + s.id) * 0.05, 0, 0)
    }
    if (tail.current) {
      tail.current.rotation.z = Math.sin(t * (running || biting ? 18 : 8) + s.id) * 0.38
      tail.current.rotation.x = running ? 0.4 : 0.2
    }
    if (legFL.current) legFL.current.rotation.x = hurt ? -0.35 : air ? -0.45 : fSwing
    if (legFR.current) legFR.current.rotation.x = hurt ? 0.25 : air ? -0.3 : -fSwing * 0.85
    if (legBL.current) legBL.current.rotation.x = hurt ? 0.35 : air ? 0.38 : -bSwing
    if (legBR.current) legBR.current.rotation.x = hurt ? -0.25 : air ? 0.28 : bSwing * 0.85
  })

  return (
    <group ref={root} scale={[1.65, 1.65, 1.65]}>
      <group ref={pose}>
        {/* 身體軀幹 */}
        <mesh position={[0, 0, -0.04]} rotation={[Math.PI / 2, 0, 0]}><capsuleGeometry args={[0.14, 0.24, 6, 10]} /><meshStandardMaterial color="#f5efe0" roughness={0.6} /></mesh>
        {/* 翹起搖擺的尾巴 */}
        <group ref={tail} position={[0, 0.08, -0.22]}>
          <mesh position={[0, 0.08, -0.04]} rotation={[-0.5, 0, 0]}><coneGeometry args={[0.036, 0.16, 6]} /><meshStandardMaterial color="#e7dcc6" /></mesh>
        </group>
        {/* 頭部關節（轉頭／撲咬張口前傾） */}
        <group ref={head} position={[0, 0.16, 0.16]}>
          <mesh scale={[0.95, 0.9, 1.25]}><sphereGeometry args={[0.13, 12, 10]} /><meshStandardMaterial color="#f5efe0" roughness={0.55} /></mesh>
          <mesh position={[0, -0.02, 0.15]}><sphereGeometry args={[0.038, 8, 8]} /><meshStandardMaterial color="#18181b" /></mesh>
          <mesh position={[-0.085, 0.14, -0.06]} rotation={[0.1, 0, 0.2]}><coneGeometry args={[0.048, 0.16, 6]} /><meshStandardMaterial color="#f5efe0" /></mesh>
          <mesh position={[0.085, 0.14, -0.06]} rotation={[0.1, 0, -0.2]}><coneGeometry args={[0.048, 0.16, 6]} /><meshStandardMaterial color="#f5efe0" /></mesh>
          <mesh position={[-0.055, 0.04, 0.09]}><sphereGeometry args={[0.024, 8, 8]} /><meshBasicMaterial color="#18181b" /></mesh>
          <mesh position={[0.055, 0.04, 0.09]}><sphereGeometry args={[0.024, 8, 8]} /><meshBasicMaterial color="#18181b" /></mesh>
        </group>
        {/* 招牌紅色尖刺項圈 */}
        <mesh position={[0, 0.08, 0.09]} rotation={[Math.PI / 2.4, 0, 0]}><torusGeometry args={[0.12, 0.03, 8, 16]} /><meshStandardMaterial color="#dc2626" roughness={0.35} /></mesh>
        <mesh position={[-0.13, 0.08, 0.1]} rotation={[0, 0, Math.PI / 2]}><coneGeometry args={[0.024, 0.06, 6]} /><meshStandardMaterial color="#e2e8f0" metalness={0.9} /></mesh>
        <mesh position={[0.13, 0.08, 0.1]} rotation={[0, 0, -Math.PI / 2]}><coneGeometry args={[0.024, 0.06, 6]} /><meshStandardMaterial color="#e2e8f0" metalness={0.9} /></mesh>
        {/* 四條可動關節腿部 */}
        <group ref={legFL} position={[-0.08, -0.07, 0.05]}><mesh position={[0, -0.09, 0]}><cylinderGeometry args={[0.032, 0.028, 0.18, 6]} /><meshStandardMaterial color="#e7dcc6" /></mesh></group>
        <group ref={legFR} position={[0.08, -0.07, 0.05]}><mesh position={[0, -0.09, 0]}><cylinderGeometry args={[0.032, 0.028, 0.18, 6]} /><meshStandardMaterial color="#e7dcc6" /></mesh></group>
        <group ref={legBL} position={[-0.08, -0.07, -0.14]}><mesh position={[0, -0.09, 0]}><cylinderGeometry args={[0.032, 0.028, 0.18, 6]} /><meshStandardMaterial color="#e7dcc6" /></mesh></group>
        <group ref={legBR} position={[0.08, -0.07, -0.14]}><mesh position={[0, -0.09, 0]}><cylinderGeometry args={[0.032, 0.028, 0.18, 6]} /><meshStandardMaterial color="#e7dcc6" /></mesh></group>
      </group>
    </group>
  )
}

function SummonView({ s }: { s: Summon }) {
  const g = useRef<THREE.Group>(null)
  const spin = useRef<THREE.Group>(null)
  const bornAt = useRef(performance.now())
  const lastPct = useRef(-1)
  const pctTex = useMemo(() => {
    const canvas = document.createElement('canvas')
    canvas.width = 300
    canvas.height = 120
    const tex = new THREE.CanvasTexture(canvas)
    return { canvas, tex }
  }, [])
  useEffect(() => () => { pctTex.tex.dispose() }, [pctTex])
  useFrame((_, dt) => {
    const pct = Math.round(s.label === 'Dog' ? (useGameStore.getState().fighters[s.owner]?.damage ?? s.selfDamage) : s.selfDamage)
    if (pct !== lastPct.current) {
      lastPct.current = pct
      const ctx = pctTex.canvas.getContext('2d')
      if (ctx) {
        ctx.clearRect(0, 0, 300, 120)
        ctx.fillStyle = 'rgba(15, 23, 42, 0.86)'
        ctx.beginPath()
        ctx.roundRect(10, 8, 280, s.label ? 104 : 80, 18)
        ctx.fill()
        ctx.strokeStyle = s.color
        ctx.lineWidth = 4
        ctx.stroke()
        ctx.textAlign = 'center'
        ctx.textBaseline = 'middle'
        if (s.label) {
          ctx.font = '900 32px system-ui, sans-serif'
          ctx.fillStyle = s.color
          ctx.fillText(tc(s.label), 150, 36)
          ctx.font = '900 42px system-ui, sans-serif'
          ctx.fillStyle = pct >= 140 ? '#ef4444' : pct >= 90 ? '#fb923c' : pct >= 45 ? '#fde047' : '#ffffff'
          ctx.fillText(`${pct}%`, 150, 82)
        } else {
          ctx.font = '900 46px system-ui, sans-serif'
          ctx.fillStyle = pct >= 140 ? '#ef4444' : pct >= 90 ? '#fb923c' : pct >= 45 ? '#fde047' : '#ffffff'
          ctx.fillText(`${pct}%`, 150, 48)
        }
        pctTex.tex.needsUpdate = true
      }
    }
    if (g.current) {
      const jitter = s.flashMs > 0 ? (Math.random() - 0.5) * 0.14 : 0
      g.current.position.set(s.pos[0] + jitter, s.pos[1] + jitter, s.pos[2])
      const ageMs = performance.now() - bornAt.current
      const fadeIn = Math.min(1, ageMs / 180 + 0.05)
      const fadeOut = s.durationMs >= 1e6 ? 1 : Math.min(1, s.ttlMs / 350)
      const fade = Math.min(fadeIn, fadeOut)
      const pulse = s.kind === 'classmate' || s.label === 'Dog' ? 1 : 0.94 + 0.08 * Math.sin(performance.now() / 130 + s.id)
      g.current.scale.setScalar(fade * pulse)
    }
    if (spin.current) {
      if (s.label === 'Dog') {
        spin.current.rotation.set(0, 0, 0)
      } else if (s.label === 'Osty') {
        const dirX = Math.abs(s.vel[0]) > 0.15 ? Math.sign(s.vel[0]) : 1
        const sway = Math.sin(performance.now() / 220) * 0.16
        spin.current.rotation.set(sway * 0.5, dirX >= 0 ? Math.PI / 2 : -Math.PI / 2, sway)
      } else if (s.label === 'Paimon') {
        const dirX = Math.abs(s.vel[0]) > 0.12 ? Math.sign(s.vel[0]) : 1
        spin.current.rotation.set(0, dirX >= 0 ? Math.PI / 2 : -Math.PI / 2, Math.sin(performance.now() / 220 + s.id) * 0.08)
      } else if (s.kind === 'loong' || s.kind === 'cloudDragon') {
        const dirX = Math.abs(s.vel[0]) > 0.2 ? Math.sign(s.vel[0]) : 1
        spin.current.rotation.set(0, dirX < 0 ? Math.PI : 0, s.kind === 'loong' ? 0 : s.hitstunMs > 0 ? 0 : Math.sin(performance.now() / 180) * 0.14)
      } else if (s.kind !== 'classmate') {
        spin.current.rotation.y += dt * (s.hitstunMs > 0 ? 12 : 3.8)
        spin.current.rotation.z += dt * (s.hitstunMs > 0 ? 9 : 2.1)
      }
    }
  })
  if (s.kind === 'classmate') {
    return (
      <group ref={g} position={s.pos}>
        <sprite position={[0, 2.02, 0]} scale={[3.15, 1.24, 1]}>
          <spriteMaterial map={pctTex.tex} transparent depthTest={false} />
        </sprite>
        <ClassmateAvatar s={s} />
      </group>
    )
  }
  return (
    <group ref={g} position={s.pos}>
      {s.label !== 'Dog' && (
        <sprite position={[0, s.radius + (s.label ? 1.15 : 0.88), 0]} scale={[s.label ? 2.65 : 2.1, s.label ? 1.06 : 0.84, 1]}>
          <spriteMaterial map={pctTex.tex} transparent depthTest={false} />
        </sprite>
      )}
      <group ref={spin}>
        {s.kind === 'drone' ? (
          <>
            <mesh><octahedronGeometry args={[s.radius * 0.72, 0]} /><meshStandardMaterial color={s.color} emissive={s.color} emissiveIntensity={1.2} metalness={0.6} roughness={0.2} /></mesh>
            <mesh position={[-s.radius * 0.65, 0, 0]}><boxGeometry args={[0.12, 0.52, 0.28]} /><meshStandardMaterial color="#e2e8f0" metalness={0.8} roughness={0.2} /></mesh>
            <mesh position={[s.radius * 0.65, 0, 0]}><boxGeometry args={[0.12, 0.52, 0.28]} /><meshStandardMaterial color="#e2e8f0" metalness={0.8} roughness={0.2} /></mesh>
          </>
        ) : s.kind === 'puppet' && s.label === 'Dog' ? (
          <DogModel3D s={s} />
        ) : s.kind === 'puppet' && s.label === 'Osty' ? (
          /* Slay the Spire 2 亡靈契約師搭檔「Osty」：巨型浮空蒼白骷髏左手（掌骨＋五指關節利爪＋幽冥紫藍腕環）！ */
          <group scale={[1.45, 1.45, 1.45]}>
            {/* 斷腕雙前臂骨＋幽冥靈焰環 */}
            <mesh position={[-0.06, -0.34, -0.02]}><cylinderGeometry args={[0.045, 0.04, 0.24, 8]} /><meshStandardMaterial color="#d6d3c4" roughness={0.6} /></mesh>
            <mesh position={[0.06, -0.34, -0.02]}><cylinderGeometry args={[0.045, 0.04, 0.24, 8]} /><meshStandardMaterial color="#d6d3c4" roughness={0.6} /></mesh>
            <mesh position={[0, -0.36, -0.02]} rotation={[Math.PI / 2, 0, 0]}><torusGeometry args={[0.16, 0.028, 8, 16]} /><meshStandardMaterial color="#a855f7" emissive="#38bdf8" emissiveIntensity={1.4} /></mesh>
            {/* 骷髏手掌主體與掌骨 */}
            <mesh position={[0, -0.04, 0]} scale={[1.15, 1.0, 0.52]}><boxGeometry args={[0.36, 0.36, 0.24]} /><meshStandardMaterial color="#e5e5cb" roughness={0.55} /></mesh>
            {/* 四根微彎骨指（食指、中指、無名指、小指）＋關節球＋尖骨爪 */}
            {[
              { x: -0.15, h: 0.26, rot: 0.14 },
              { x: -0.05, h: 0.32, rot: 0.04 },
              { x: 0.05, h: 0.3, rot: -0.04 },
              { x: 0.15, h: 0.23, rot: -0.14 },
            ].map((fg, i) => (
              <group key={i} position={[fg.x, 0.16, 0]} rotation={[0.38, 0, fg.rot]}>
                <mesh position={[0, fg.h * 0.45, 0]}><capsuleGeometry args={[0.036, fg.h * 0.7, 4, 8]} /><meshStandardMaterial color="#e5e5cb" roughness={0.55} /></mesh>
                <mesh position={[0, fg.h * 0.9, 0.04]} rotation={[0.55, 0, 0]}><coneGeometry args={[0.034, 0.14, 6]} /><meshStandardMaterial color="#f5f5e8" /></mesh>
              </group>
            ))}
            {/* 左手大拇指 */}
            <group position={[-0.22, -0.04, 0.06]} rotation={[0.35, 0, 0.65]}>
              <mesh position={[0, 0.12, 0]}><capsuleGeometry args={[0.04, 0.18, 4, 8]} /><meshStandardMaterial color="#e5e5cb" roughness={0.55} /></mesh>
              <mesh position={[0, 0.25, 0.03]} rotation={[0.45, 0, 0]}><coneGeometry args={[0.036, 0.12, 6]} /><meshStandardMaterial color="#f5f5e8" /></mesh>
            </group>
          </group>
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
        ) : s.label === 'Paimon' ? (
          /* 原神・派蒙（Paimon）：漂浮銀白鮑伯髮＋金色原石光環王冠＋玫瑰金髮夾＋星夜披風＋白金連身服＋金色小靴 */
          <group scale={[1.28, 1.28, 1.28]}>
            {/* 頭頂漂浮金光原石光環 */}
            <group position={[0, 0.62, 0]} rotation={[0.35, 0, 0]}>
              <mesh rotation={[Math.PI / 2, 0, 0]}><torusGeometry args={[0.17, 0.024, 8, 20]} /><meshStandardMaterial color="#fde047" emissive="#facc15" emissiveIntensity={1.1} metalness={0.85} /></mesh>
              <mesh position={[0, 0.02, 0.16]} rotation={[0, 0, Math.PI / 4]}><octahedronGeometry args={[0.045, 0]} /><meshStandardMaterial color="#fef08a" emissive="#fde047" emissiveIntensity={1.4} /></mesh>
            </group>
            {/* 圓滾滾 Q 版小頭與亮銀白軟髮 */}
            <mesh position={[0, 0.28, 0.02]}><sphereGeometry args={[0.21, 14, 12]} /><meshStandardMaterial color="#ffe4d6" /></mesh>
            <mesh position={[0, 0.33, -0.02]}><sphereGeometry args={[0.23, 14, 12]} /><meshStandardMaterial color="#f8fafc" roughness={0.45} /></mesh>
            <mesh position={[0, 0.39, 0.13]} rotation={[0.35, 0, 0]}><boxGeometry args={[0.3, 0.075, 0.11]} /><meshStandardMaterial color="#f8fafc" /></mesh>
            <mesh position={[-0.18, 0.22, 0.05]}><boxGeometry args={[0.06, 0.18, 0.07]} /><meshStandardMaterial color="#f8fafc" /></mesh>
            <mesh position={[0.18, 0.22, 0.05]}><boxGeometry args={[0.06, 0.18, 0.07]} /><meshStandardMaterial color="#f8fafc" /></mesh>
            {/* 右側星形玫瑰金髮夾 */}
            <mesh position={[0.15, 0.39, 0.15]} rotation={[0, 0, 0.4]}><octahedronGeometry args={[0.048, 0]} /><meshStandardMaterial color="#fb7185" emissive="#facc15" emissiveIntensity={0.65} /></mesh>
            {/* 深星空大眼睛與星芒高光 */}
            {[-0.07, 0.07].map((ex, i) => (
              <group key={i} position={[ex, 0.28, 0]}>
                <mesh position={[0, 0, 0.2]}><sphereGeometry args={[0.046, 8, 8]} /><meshBasicMaterial color="#ffffff" /></mesh>
                <mesh position={[0, 0, 0.215]}><sphereGeometry args={[0.034, 8, 8]} /><meshStandardMaterial color="#312e81" emissive="#6366f1" emissiveIntensity={0.5} /></mesh>
                <mesh position={[-0.01, 0.014, 0.228]}><sphereGeometry args={[0.01, 6, 6]} /><meshBasicMaterial color="#fde047" /></mesh>
              </group>
            ))}
            {/* 白金神聖連身小衣＋深藍領結＋金色胸飾 */}
            <mesh position={[0, -0.05, 0]}><cylinderGeometry args={[0.14, 0.2, 0.32, 12]} /><meshStandardMaterial color="#ffffff" roughness={0.4} /></mesh>
            <mesh position={[0, 0.07, 0.06]}><cylinderGeometry args={[0.16, 0.17, 0.07, 12]} /><meshStandardMaterial color="#1e1b4b" /></mesh>
            <mesh position={[0, -0.03, 0.17]}><octahedronGeometry args={[0.048, 0]} /><meshStandardMaterial color="#facc15" emissive="#eab308" emissiveIntensity={0.9} metalness={0.85} /></mesh>
            {/* 背後飄動暗藍星空小披風 */}
            <mesh position={[0, -0.04, -0.17]} rotation={[0.32, 0, 0]}><boxGeometry args={[0.34, 0.42, 0.04]} /><meshStandardMaterial color="#1e1b4b" emissive="#312e81" emissiveIntensity={0.55} /></mesh>
            <mesh position={[0.06, -0.1, -0.2]}><sphereGeometry args={[0.025, 6, 6]} /><meshBasicMaterial color="#fde047" /></mesh>
            <mesh position={[-0.08, -0.02, -0.2]}><sphereGeometry args={[0.02, 6, 6]} /><meshBasicMaterial color="#38bdf8" /></mesh>
            {/* 小小雙臂與空中踢踏白金短靴 */}
            <mesh position={[-0.19, 0.02, 0.05]} rotation={[0.4, 0, 0.3]}><capsuleGeometry args={[0.035, 0.12, 4, 8]} /><meshStandardMaterial color="#ffe4d6" /></mesh>
            <mesh position={[0.19, 0.02, 0.05]} rotation={[0.4, 0, -0.3]}><capsuleGeometry args={[0.035, 0.12, 4, 8]} /><meshStandardMaterial color="#ffe4d6" /></mesh>
            <mesh position={[-0.07, -0.27, 0.02]} rotation={[0.35, 0, 0]}><capsuleGeometry args={[0.04, 0.12, 4, 8]} /><meshStandardMaterial color="#ffffff" /></mesh>
            <mesh position={[0.07, -0.27, -0.02]} rotation={[-0.25, 0, 0]}><capsuleGeometry args={[0.04, 0.12, 4, 8]} /><meshStandardMaterial color="#ffffff" /></mesh>
            <mesh position={[-0.07, -0.36, 0.05]}><boxGeometry args={[0.075, 0.06, 0.1]} /><meshStandardMaterial color="#eab308" metalness={0.7} /></mesh>
            <mesh position={[0.07, -0.36, 0.01]}><boxGeometry args={[0.075, 0.06, 0.1]} /><meshStandardMaterial color="#eab308" metalness={0.7} /></mesh>
          </group>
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
      {s.kind !== 'loong' && s.kind !== 'cloudDragon' && s.label !== 'Dog' && s.label !== 'Paimon' && (
        <mesh><sphereGeometry args={[s.radius * 1.25, 12, 10]} /><meshBasicMaterial color={s.color} transparent opacity={0.18} blending={ADD} depthWrite={false} /></mesh>
      )}
    </group>
  )
}
const MemoSummonView = memo(SummonView)
export function Summons() {
  useGameStore((s) => s.summonVersion)
  return <>{runtime.summons.map((s) => <MemoSummonView key={s.id} s={s} />)}</>
}

function ClassmateUltActorView({ burst, idx }: { burst: ClassmateUltBurst; idx: number }) {
  const g = useRef<THREE.Group>(null)
  const actor = burst.actors[idx]
  useFrame(() => {
    if (!g.current || !actor) return
    const stillActive = activeClassmateUltBursts.includes(burst)
    const age = burst.elapsedMs
    const fadeIn = Math.min(1, age / 200)
    const fadeOut = Math.max(0, Math.min(1, (burst.durationMs - age) / 280))
    g.current.visible = stillActive && fadeOut > 0.01
    g.current.position.set(actor.pos[0], actor.pos[1], actor.pos[2])
    g.current.scale.setScalar(Math.max(0.001, Math.min(fadeIn, fadeOut)))
  })
  if (!actor) return null
  return (
    <group ref={g} position={actor.pos}>
      <mesh position={[0, -0.5, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[0.38, 0.62, 20]} />
        <meshBasicMaterial color={actor.color} transparent opacity={0.72} blending={ADD} side={THREE.DoubleSide} depthWrite={false} />
      </mesh>
      <ClassmateModel3D style={actor.style} ultActor={actor} seed={burst.id * 10 + idx} />
    </group>
  )
}

/** 薰子與凜太郎大招期間專用純演出／協攻同學特效（非 Summon 實體、無血量條、大招結束即消散） */
export function ClassmateUltEffects() {
  useGameStore((s) => s.fxVersion)
  return (
    <>
      {activeClassmateUltBursts.flatMap((b) =>
        b.actors.map((_, idx) => <ClassmateUltActorView key={`${b.id}-${idx}`} burst={b} idx={idx} />)
      )}
    </>
  )
}

/** 判定框除錯顯示（H 鍵切換）：每幀把最近的查詢球體畫出來 */
/** 判定框與受擊框除錯顯示（訓練模式／H 鍵切換）：零配置顯示紅框攻擊 Hitbox 與黃／青色角色多球體 Hurtbox（無敵狀態轉青藍） */
export function DebugHitboxes() {
  const show = useGameStore((s) => s.showDebug)
  const stageId = useGameStore((s) => s.stageId)
  const stageForm = useGameStore((s) => s.stageForm)
  const pool = useRef<THREE.Mesh[]>([])
  const hurtPool = useRef<THREE.Mesh[]>([])
  const boundaryRootRef = useRef<THREE.Group>(null)

  useEffect(() => {
    const grp = boundaryRootRef.current
    if (!grp) return
    while (grp.children.length > 0) {
      const ch = grp.children[grp.children.length - 1]
      grp.remove(ch)
      ch.traverse((o) => {
        const ls = o as THREE.LineSegments
        ls.geometry?.dispose()
        if (ls.material) (ls.material as THREE.Material).dispose()
      })
    }
    if (!show) return
    const stg = resolveStage(stageId, stageForm)
    const spec = buildProportionalStageBoundaries(stg.half.x, 0, 1.75, stg.half.x >= 16)
    createStageBoundaryDebugHelper(spec, grp)
  }, [show, stageId, stageForm])
  useFrame(() => {
    const list = runtime.debugSpheres
    pool.current.forEach((m, i) => {
      const d = list[list.length - 1 - i]
      if (!m) return
      m.visible = show && !!d
      if (d && show) { m.position.set(d.pos[0], d.pos[1], d.pos[2]); m.scale.setScalar(d.r) }
    })
    if (!show) {
      hurtPool.current.forEach((m) => { if (m) m.visible = false })
      return
    }
    const gs = useGameStore.getState()
    const ids = Object.keys(gs.fighters).slice(0, gs.playerCount)
    let cursor = 0
    for (const fid of ids) {
      const f = gs.fighters[fid as keyof typeof gs.fighters]
      if (!f?.alive) continue
      const intangible = f.invulnMs > 0 || f.fsm === 'DODGE'
      const col = intangible ? 0x38bdf8 : 0xfacc15
      const parts: [number, number][] = [[0.42, 0.32], [0.0, 0.42], [-0.38, 0.34]]
      for (const [dy, rad] of parts) {
        const m = hurtPool.current[cursor++]
        if (!m) break
        m.visible = true
        m.position.set(f.pos[0], f.pos[1] + dy, 0)
        m.scale.setScalar(rad)
          ; (m.material as THREE.MeshBasicMaterial).color.setHex(col)
      }
    }
    for (let i = cursor; i < hurtPool.current.length; i++) {
      const m = hurtPool.current[i]
      if (m) m.visible = false
    }
  })
  return (
    <>
      {Array.from({ length: 40 }, (_, i) => (
        <mesh key={`hb-${i}`} ref={(m) => { if (m) pool.current[i] = m }} visible={false} renderOrder={999}>
          <sphereGeometry args={[1, 14, 10]} />
          <meshBasicMaterial color="#ff2a55" wireframe transparent opacity={0.72} depthTest={false} depthWrite={false} />
        </mesh>
      ))}
      {Array.from({ length: 24 }, (_, i) => (
        <mesh key={`hurt-${i}`} ref={(m) => { if (m) hurtPool.current[i] = m }} visible={false} renderOrder={997}>
          <sphereGeometry args={[1, 12, 8]} />
          <meshBasicMaterial color="#facc15" wireframe transparent opacity={0.48} depthTest={false} depthWrite={false} />
        </mesh>
      ))}
      <group ref={boundaryRootRef} />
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
    const hpRatio = Math.max(0, Math.min(1, b.hp / Math.max(1, b.maxHp)))
    const invulnBlink = (b.invulnMs ?? 0) > 0 && Math.floor(t * 24) % 2 === 0
    const lowHp = hpRatio <= 0.25
    const criticalFlash = lowHp && Math.floor(t * 20) % 2 === 0
    const blink = (b.ttlMs < 4000 && Math.floor(t * 6) % 2 === 0) || invulnBlink
    // 依剩餘血量漸變提示：滿血(青藍/金黃) → 半血(橘紅) → 低於25%(劇烈閃爍紅白光)
    if (b.flashMs > 0 || invulnBlink || criticalFlash) {
      core.current?.color.set('#ffffff')
      glow.current?.color.set(lowHp ? '#ef4444' : '#fef08a')
    } else if (lowHp) {
      core.current?.color.set('#ef4444')
      glow.current?.color.set('#fca5a5')
    } else if (hpRatio <= 0.55) {
      core.current?.color.set('#f97316')
      glow.current?.color.set('#ef4444')
    } else {
      const mix = 0.5 + 0.5 * Math.sin(t * 2.8)
      core.current?.color.setHSL(0.13 + mix * 0.41, 0.98, 0.6)
      glow.current?.color.setHSL(0.54 - mix * 0.41, 1, 0.55)
    }
    if (glow.current) glow.current.opacity = (blink ? 0.1 : lowHp ? 0.62 : 0.44) * (0.5 + 0.5 * hpRatio)
    if (shell.current) {
      shell.current.rotation.y += dt * (lowHp ? 3.4 : 2.0)
      shell.current.rotation.x += dt * 1.3
      ;(shell.current.material as THREE.MeshBasicMaterial).opacity = invulnBlink ? 0.25 : 0.85
    }
    if (halo.current) halo.current.scale.setScalar((0.75 + 0.85 * hpRatio) + 0.1 * Math.sin(t * 6))
    g.current.rotation.z = Math.sin(t * 3.0) * 0.18
    g.current.scale.setScalar(b.flashMs > 0 ? 1.25 : lowHp ? 1.0 + 0.1 * Math.sin(t * 22) : 1)
  })
                return (
                <group ref={g} visible={false}>
                  <mesh><sphereGeometry args={[0.55, 20, 20]} /><meshBasicMaterial ref={core} color="#fff" /></mesh>
                  <mesh ref={halo}><sphereGeometry args={[0.85, 20, 20]} /><meshBasicMaterial ref={glow} color="#fff" transparent opacity={0.4} blending={ADD} depthWrite={false} /></mesh>
                  <mesh ref={shell}><icosahedronGeometry args={[0.95, 1]} /><meshBasicMaterial color="#ffffff" wireframe transparent opacity={0.8} /></mesh>
                </group>
                )
}

                /** 座村的黑羽標記：場上留下一根會轉動、發光的黑色大羽毛（無遮擋版），標出下＋特招要傳送到的地方 */
                export function FeatherMarks() {
  const refs = useRef<(THREE.Group | null)[]>([])
                useFrame(({clock}) => {
    const list = allFeathers()
                const t = clock.elapsedTime // 不能用 getElapsedTime()：它會偷偷呼叫 getDelta() 重置計時，害 SimLoop 拿到的 delta 變小、整個遊戲變慢
    refs.current.forEach((g, i) => {
      if (!g) return
                const p = list[i]
                g.visible = !!p
                if (p) {g.position.set(p[0], p[1] + 1.15 + Math.sin(t * 3 + i) * 0.12, 0.25); g.rotation.y = t * 1.6 }
    })
  })
                return (
                <>
                  {Array.from({ length: 8 }, (_, i) => (
                    <group key={i} ref={(el) => { refs.current[i] = el }} visible={false}>
                      {/* 傾斜旋轉的 3D 烏鴉黑羽本體（BackSide 靛紫發光輪廓＋黑曜石羽片＋羽軸，不加前方透明罩避免遮住黑羽） */}
                      <group rotation={[0, 0, 0.14]}>
                        <mesh scale={[0.34, 1.56, 0.08]}>
                          <sphereGeometry args={[0.5, 12, 12]} />
                          <meshBasicMaterial color="#818cf8" side={THREE.BackSide} />
                        </mesh>
                        <mesh scale={[0.28, 1.46, 0.055]}>
                          <sphereGeometry args={[0.5, 12, 12]} />
                          <meshStandardMaterial color="#09090b" emissive="#1e1b4b" emissiveIntensity={0.35} roughness={0.35} />
                        </mesh>
                        {[-0.25, 0.05, 0.35].map((y, idx) => (
                          <group key={idx} position={[0, y, 0]}>
                            <mesh position={[-0.085, 0.03, 0]} rotation={[0, 0, 0.45]}>
                              <boxGeometry args={[0.16, 0.055, 0.032]} />
                              <meshStandardMaterial color="#09090b" roughness={0.4} />
                            </mesh>
                            <mesh position={[0.085, 0.03, 0]} rotation={[0, 0, -0.45]}>
                              <boxGeometry args={[0.16, 0.055, 0.032]} />
                              <meshStandardMaterial color="#09090b" roughness={0.4} />
                            </mesh>
                          </group>
                        ))}
                        <mesh position={[0, -0.22, 0]} scale={[0.042, 1.5, 0.072]}>
                          <cylinderGeometry args={[0.35, 0.55, 1, 6]} />
                          <meshStandardMaterial color="#e2e8f0" emissive="#c7d2fe" emissiveIntensity={0.45} />
                        </mesh>
                      </group>
                      {/* 地面金色＆靛紫換位法陣底環 */}
                      <mesh position={[0, -1.08, 0]} rotation={[-Math.PI / 2, 0, 0]}>
                        <ringGeometry args={[0.34, 0.54, 24]} />
                        <meshBasicMaterial color="#f59e0b" transparent opacity={0.9} side={THREE.DoubleSide} depthWrite={false} />
                      </mesh>
                      <mesh position={[0, -1.1, 0]} rotation={[-Math.PI / 2, 0, 0]}>
                        <ringGeometry args={[0.56, 0.72, 24]} />
                        <meshBasicMaterial color="#a5b4fc" transparent opacity={0.82} blending={ADD} depthWrite={false} side={THREE.DoubleSide} />
                      </mesh>
                    </group>
                  ))}
                </>
                )
}
