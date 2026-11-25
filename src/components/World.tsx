import { useFrame, useThree } from '@react-three/fiber'
import { ConvexHullCollider, CuboidCollider, RigidBody, interactionGroups, useRapier, type RapierRigidBody } from '@react-three/rapier'
import { Suspense, useEffect, useMemo, useRef, useState } from 'react'
import { ModelAvatar, ModelBoundary, useModelUrl } from './ModelAvatar'
import { RetroAvatar, isRetroAvatar } from './RetroAvatar'
import { UltCutinVfx3D } from './UltCutinVfx3D'
import * as THREE from 'three'
import { CHARACTERS } from '../game/characters'
import { samWings } from '../game/tortleBridge'
import { PLATFORM_THICKNESS } from '../game/constants'
import { getPlatformPos, groundSegments, resolveStage, type PlatformDef, type SolidBlockDef, type StageTheme } from '../game/stages'
import { TETROMINOES, getReadyLines, getTetroBoard } from '../game/skills/tetroSkills'
import { TIER_COLORS, TIER_STATS, getSteveBlocks, type BlockTier } from '../game/skills/steveBlocks'
import { StageDecor, StageParticles, useStageSurfaceTexture } from './StageArt'
import { StageGimmickView } from './StageGimmicks'
import { getMechanic } from '../game/mechanics'
import { runtime } from '../game/runtime'
import { ultScene, ultCamDist, ultCamStyle } from '../game/ultScene'
import { stepSimulation } from '../game/sim'
import { useProfileStore } from '../game/profile'
import { useNetStore } from '../game/net'
import { getActiveFighterIds, useGameStore } from '../game/store'
import { ALL_FIGHTER_IDS, PLAYER_COLORS, type FighterId } from '../game/types'

function PlatformView({ p, i, h, theme }: { p: PlatformDef; i: number; h: { x: number; y: number; z: number }; theme: StageTheme }) {
  const visRef = useRef<THREE.Group>(null)
  const thrusterMat = useRef<THREE.MeshBasicMaterial>(null)
  const edgeCol = p.edgeColor ?? theme.platEdgeColor
  const tilt = p.tilt ? Math.atan(p.tilt) : 0
  useFrame(() => {
    if (p.move && visRef.current) {
      const pos = getPlatformPos(p, runtime.stageTime)
      visRef.current.position.set(pos.x, pos.y, 0)
    }
    if (p.move && thrusterMat.current) {
      thrusterMat.current.opacity = 0.55 + 0.35 * Math.sin(runtime.stageTime * 6)
    }
  })
  return (
    <group>
      <RigidBody
        ref={(rb: RapierRigidBody | null) => { runtime.platformBodies[i] = rb }}
        type={p.move ? 'kinematicPosition' : 'fixed'}
        position={tilt ? [p.x, p.y, 0] : [p.x, p.y - PLATFORM_THICKNESS / 2, 0]}
        rotation={[0, 0, tilt]}
        colliders={false}
        friction={0}
        collisionGroups={interactionGroups(2 + i, [1])}
      >
        <CuboidCollider args={[p.w / 2 / Math.cos(tilt), PLATFORM_THICKNESS / 2, h.z]} position={tilt ? [0, -PLATFORM_THICKNESS / 2, 0] : [0, 0, 0]} friction={tilt ? 1.6 : 0} />
      </RigidBody>
      <group ref={visRef} position={[p.x, p.y, 0]} rotation={[0, 0, tilt]}>
        <mesh position={[0, -PLATFORM_THICKNESS / 2, 0]} castShadow receiveShadow>
          <boxGeometry args={[p.w, PLATFORM_THICKNESS, h.z * 2]} />
          <meshStandardMaterial color={p.color ?? theme.platColor} roughness={0.5} metalness={0.25} />
        </mesh>
        <mesh position={[0, -0.01, 0]} receiveShadow>
          <boxGeometry args={[Math.max(0.4, p.w - 0.12), 0.05, h.z * 1.88]} />
          <meshStandardMaterial color={theme.surfaceColor} roughness={0.45} metalness={0.2} />
        </mesh>
        <mesh position={[0, 0.01, h.z]}>
          <boxGeometry args={[p.w, 0.04, 0.06]} />
          <meshBasicMaterial color={edgeCol} />
        </mesh>
        {/* 下方斜角支撐框與兩側發光端帽 */}
        <mesh position={[0, -PLATFORM_THICKNESS - 0.06, 0]}>
          <boxGeometry args={[p.w * 0.82, 0.14, h.z * 1.6]} />
          <meshStandardMaterial color={theme.mainColor} roughness={0.6} metalness={0.3} />
        </mesh>
        {p.w >= 3.2 && [-1, 1].map((s) => (
          <mesh key={`br-${s}`} position={[s * p.w * 0.28, -PLATFORM_THICKNESS - 0.12, 0]} rotation={[0, 0, s * 0.45]}>
            <boxGeometry args={[0.14, 0.26, h.z * 1.35]} />
            <meshStandardMaterial color={theme.mainColor} roughness={0.65} metalness={0.25} />
          </mesh>
        ))}
        {[-1, 1].map((s) => (
          <mesh key={s} position={[s * (p.w / 2), -PLATFORM_THICKNESS / 2, 0]}>
            <boxGeometry args={[0.1, PLATFORM_THICKNESS + 0.05, h.z * 2 + 0.04]} />
            <meshBasicMaterial color={edgeCol} />
          </mesh>
        ))}
        {/* 動態移動浮板底部懸浮推進核心 */}
        {p.move && (
          <mesh position={[0, -PLATFORM_THICKNESS - 0.16, 0]}>
            <boxGeometry args={[p.w * 0.35, 0.08, h.z * 0.8]} />
            <meshBasicMaterial ref={thrusterMat} color={edgeCol} transparent opacity={0.85} />
          </mesh>
        )}
      </group>
    </group>
  )
}

function makeSteveBlockTextures() {
  const mk = (draw: (g: CanvasRenderingContext2D) => void) => {
    const c = document.createElement('canvas')
    c.width = 16
    c.height = 16
    const g = c.getContext('2d')!
    draw(g)
    const tex = new THREE.CanvasTexture(c)
    tex.magFilter = THREE.NearestFilter
    tex.minFilter = THREE.NearestFilter
    tex.colorSpace = THREE.SRGBColorSpace
    return tex
  }
  const px = (g: CanvasRenderingContext2D, pts: [number, number, number?, number?][], col: string) => {
    g.fillStyle = col
    for (const [x, y, w = 2, h = 2] of pts) g.fillRect(x, y, w, h)
  }
  return {
    dirt: {
      side: mk((g) => {
        g.fillStyle = '#78350f'; g.fillRect(0, 0, 16, 16)
        px(g, [[1, 3], [5, 5], [10, 4], [13, 8], [3, 11], [8, 12], [12, 13]], '#5c280b')
        px(g, [[2, 7], [7, 8], [12, 10], [5, 14]], '#92400e')
        g.fillStyle = '#22c55e'; g.fillRect(0, 0, 16, 3)
        px(g, [[2, 3, 2, 2], [7, 3, 3, 2], [12, 3, 2, 2]], '#16a34a')
      }),
      top: mk((g) => {
        g.fillStyle = '#22c55e'; g.fillRect(0, 0, 16, 16)
        px(g, [[1, 1], [6, 4], [11, 2], [4, 10], [10, 12], [14, 7]], '#4ade80')
        px(g, [[3, 6], [8, 8], [13, 3], [2, 13]], '#15803d')
      }),
    },
    wood: {
      side: mk((g) => {
        g.fillStyle = '#b45309'; g.fillRect(0, 0, 16, 16)
        g.fillStyle = '#78350f'
        for (const y of [0, 4, 8, 12]) g.fillRect(0, y, 16, 1)
        px(g, [[4, 1, 1, 3], [11, 5, 1, 3], [6, 9, 1, 3], [13, 13, 1, 3]], '#78350f')
        px(g, [[1, 2, 3, 1], [8, 6, 3, 1], [10, 10, 4, 1], [2, 14, 4, 1]], '#d97706')
      }),
      top: mk((g) => {
        g.fillStyle = '#d97706'; g.fillRect(0, 0, 16, 16)
        g.fillStyle = '#92400e'; g.fillRect(0, 4, 16, 1); g.fillRect(0, 11, 16, 1)
        px(g, [[2, 1, 4, 1], [9, 6, 4, 1], [4, 13, 5, 1]], '#fbbf24')
      }),
    },
    stone: {
      side: mk((g) => {
        g.fillStyle = '#64748b'; g.fillRect(0, 0, 16, 16)
        px(g, [[1, 1, 6, 4], [8, 2, 7, 4], [0, 7, 5, 4], [6, 6, 7, 5], [2, 12, 6, 3], [9, 11, 6, 4]], '#94a3b8')
        px(g, [[0, 5, 16, 1], [7, 0, 1, 6], [5, 6, 1, 5], [0, 11, 16, 1], [8, 11, 1, 5]], '#334155')
      }),
      top: mk((g) => {
        g.fillStyle = '#788496'; g.fillRect(0, 0, 16, 16)
        px(g, [[2, 2, 5, 4], [9, 1, 5, 5], [1, 9, 6, 5], [9, 8, 5, 6]], '#cbd5e1')
        px(g, [[0, 7, 16, 1], [8, 0, 1, 16]], '#475569')
      }),
    },
    iron: {
      side: mk((g) => {
        g.fillStyle = '#64748b'; g.fillRect(0, 0, 16, 16)
        px(g, [[1, 2], [9, 1], [5, 9], [13, 11]], '#475569')
        px(g, [[3, 3, 3, 2], [10, 4, 3, 2], [2, 10, 3, 2], [8, 8, 3, 2], [11, 12, 3, 2]], '#f8fafc')
        px(g, [[4, 4, 2, 1], [11, 5, 2, 1], [3, 11, 2, 1]], '#fdba74')
      }),
      top: mk((g) => {
        g.fillStyle = '#94a3b8'; g.fillRect(0, 0, 16, 16)
        px(g, [[3, 3, 3, 3], [10, 4, 3, 2], [5, 10, 3, 3]], '#f8fafc')
        px(g, [[4, 4, 2, 2], [6, 11, 2, 2]], '#fdba74')
      }),
    },
    gold: {
      side: mk((g) => {
        g.fillStyle = '#475569'; g.fillRect(0, 0, 16, 16)
        px(g, [[2, 2, 3, 3], [10, 3, 3, 2], [4, 9, 3, 3], [11, 10, 3, 3]], '#facc15')
        px(g, [[2, 2, 2, 1], [10, 3, 2, 1], [4, 9, 2, 1], [11, 10, 2, 1]], '#fef08a')
        px(g, [[3, 4, 2, 1], [5, 11, 2, 1]], '#b45309')
      }),
      top: mk((g) => {
        g.fillStyle = '#eab308'; g.fillRect(0, 0, 16, 16)
        px(g, [[1, 1, 14, 1], [1, 14, 14, 1], [1, 1, 1, 14], [14, 1, 1, 14]], '#ca8a04')
        px(g, [[3, 3, 4, 4], [9, 8, 4, 4]], '#fef08a')
      }),
    },
    diamond: {
      side: mk((g) => {
        g.fillStyle = '#334155'; g.fillRect(0, 0, 16, 16)
        px(g, [[2, 3, 3, 2], [10, 2, 3, 3], [5, 8, 3, 3], [11, 11, 3, 2], [2, 12, 2, 2]], '#22d3ee')
        px(g, [[3, 3, 2, 1], [11, 3, 1, 2], [6, 9, 1, 2]], '#a5f3fc')
      }),
      top: mk((g) => {
        g.fillStyle = '#06b6d4'; g.fillRect(0, 0, 16, 16)
        px(g, [[1, 1, 14, 1], [1, 14, 14, 1], [1, 1, 1, 14], [14, 1, 1, 14]], '#0891b2')
        px(g, [[3, 3, 4, 4], [9, 9, 3, 3]], '#a5f3fc')
        px(g, [[2, 10, 3, 3], [10, 3, 3, 3]], '#22d3ee')
      }),
    },
  } satisfies Record<BlockTier, { side: THREE.CanvasTexture; top: THREE.CanvasTexture }>
}

function SteveBlocksView() {
  useGameStore((s) => s.ui)
  const blocks = getSteveBlocks()
  const texMap = useMemo(() => makeSteveBlockTextures(), [])
  useEffect(() => () => {
    for (const pair of Object.values(texMap)) {
      pair.side.dispose()
      pair.top.dispose()
    }
  }, [texMap])
  const blinkOff = Math.floor(performance.now() / 110) % 2 === 0
  return (
    <>
      {blocks.map((b) => {
        if (b.ttlMs < 1500 && blinkOff) return null
        const stats = TIER_STATS[b.tier]
        const tex = texMap[b.tier]
        const maxHp = b.maxHp ?? stats.hp
        const hpRatio = Math.max(0, Math.min(1, (b.hp ?? maxHp) / maxHp))
        const ttlRatio = Math.max(0, Math.min(1, b.ttlMs / Math.max(1, b.maxTtlMs)))
        const wear = Math.max(1 - hpRatio, (1 - ttlRatio) * 0.7)
        const hitFlash = (b.flashMs ?? 0) > 0
        // 最後 800ms 縮放預警（Visual Shrink Warning），提示玩家方塊即將風化碎裂
        const shrink = b.ttlMs < 800 ? 0.76 + 0.24 * Math.max(0, b.ttlMs / 800) : 1
        return (
          <group key={b.id} position={[b.x, b.y, 0]} scale={shrink}>
            <mesh castShadow receiveShadow>
              <boxGeometry args={[1, 1, 1.4]} />
              <meshStandardMaterial
                map={tex.side}
                roughness={stats.roughness}
                metalness={stats.metalness}
                emissive={hitFlash ? '#ffffff' : b.tier === 'diamond' ? '#0891b2' : b.tier === 'gold' ? '#854d0e' : '#000000'}
                emissiveIntensity={hitFlash ? 0.65 : b.tier === 'diamond' ? 0.18 : b.tier === 'gold' ? 0.14 : 0}
              />
            </mesh>
            <mesh position={[0, 0.42, 0]}>
              <boxGeometry args={[1.02, 0.18, 1.42]} />
              <meshStandardMaterial
                map={tex.top}
                roughness={Math.max(0.15, stats.roughness - 0.1)}
                metalness={stats.metalness}
                emissive={hitFlash ? '#ffffff' : '#000000'}
                emissiveIntensity={hitFlash ? 0.55 : 0}
              />
            </mesh>
            {wear > 0.25 && (
              <mesh>
                <boxGeometry args={[1.03, 1.03, 1.43]} />
                <meshBasicMaterial color="#09090b" wireframe transparent opacity={Math.min(0.8, wear * 0.85)} />
              </mesh>
            )}
          </group>
        )
      })}
    </>
  )
}

/** 斜坡地形：碰撞用凸包、外觀用擠出多邊形，並加上層面表皮、前後光條與結構框 */
function SlopeView({ sl, z, color, surfaceColor, accentColor, edge }: { sl: { x0: number; y0: number; x1: number; y1: number }; z: number; color: string; surfaceColor: string; accentColor: string; edge: string }) {
  const verts = useMemo(() => new Float32Array([
    sl.x0, 0, -z, sl.x1, 0, -z, sl.x1, sl.y1, -z, sl.x0, sl.y0, -z,
    sl.x0, 0, z, sl.x1, 0, z, sl.x1, sl.y1, z, sl.x0, sl.y0, z,
  ]), [sl, z])
  const shape = useMemo(() => {
    const sh = new THREE.Shape()
    sh.moveTo(sl.x0, 0); sh.lineTo(sl.x1, 0); sh.lineTo(sl.x1, sl.y1); sh.lineTo(sl.x0, sl.y0); sh.closePath()
    return sh
  }, [sl])
  const len = Math.hypot(sl.x1 - sl.x0, sl.y1 - sl.y0)
  const ang = Math.atan2(sl.y1 - sl.y0, sl.x1 - sl.x0)
  const mx = (sl.x0 + sl.x1) / 2
  const my = (sl.y0 + sl.y1) / 2
  const maxH = Math.max(sl.y0, sl.y1)
  return (
    <group>
      <RigidBody type="fixed" colliders={false} friction={0} collisionGroups={interactionGroups(0, [1])}>
        <ConvexHullCollider args={[verts]} friction={1.6} collisionGroups={interactionGroups(0, [1])} />
      </RigidBody>
      <mesh position={[0, 0, -z]} castShadow receiveShadow>
        <extrudeGeometry args={[shape, { depth: z * 2, bevelEnabled: false }]} />
        <meshStandardMaterial color={color} roughness={0.68} metalness={0.18} />
      </mesh>
      <mesh position={[mx, my - 0.04, 0]} rotation={[0, 0, ang]} receiveShadow>
        <boxGeometry args={[len + 0.04, 0.14, z * 2 + 0.02]} />
        <meshStandardMaterial color={surfaceColor} roughness={0.55} metalness={0.15} />
      </mesh>
      <mesh position={[mx, my + 0.01, z + 0.02]} rotation={[0, 0, ang]}>
        <boxGeometry args={[len, 0.07, 0.07]} />
        <meshBasicMaterial color={edge} />
      </mesh>
      <mesh position={[mx, my + 0.01, -z - 0.02]} rotation={[0, 0, ang]}>
        <boxGeometry args={[len, 0.07, 0.07]} />
        <meshBasicMaterial color={edge} />
      </mesh>
      <mesh position={[mx, my - 0.13, z + 0.015]} rotation={[0, 0, ang]}>
        <boxGeometry args={[len * 0.94, 0.045, 0.05]} />
        <meshBasicMaterial color={accentColor} />
      </mesh>
      {maxH >= 0.7 && (
        <mesh position={[mx, 0.08, z + 0.01]}>
          <boxGeometry args={[Math.max(0.5, (sl.x1 - sl.x0) * 0.85), 0.1, 0.04]} />
          <meshStandardMaterial color={surfaceColor} roughness={0.7} />
        </mesh>
      )}
    </group>
  )
}

/** 實心方塊地形：帶紋理頂面、邊柱裝飾與腰線光條 */
function SolidBlockView({ s, z, theme, surfaceTex }: { s: SolidBlockDef; z: number; theme: StageTheme; surfaceTex: THREE.Texture }) {
  const col = s.color ?? theme.mainColor
  const edgeCol = s.edgeColor ?? theme.edgeColor
  const topY = s.y + s.h
  return (
    <group>
      <RigidBody type="fixed" colliders={false} friction={0} collisionGroups={interactionGroups(0, [1])}>
        <CuboidCollider args={[s.w / 2, s.h / 2, z]} position={[s.x, s.y + s.h / 2, 0]} friction={0} collisionGroups={interactionGroups(0, [1])} />
      </RigidBody>
      <mesh position={[s.x, s.y + s.h / 2, 0]} castShadow receiveShadow>
        <boxGeometry args={[s.w, s.h, z * 2]} />
        <meshStandardMaterial color={col} roughness={0.65} metalness={0.2} />
      </mesh>
      <mesh position={[s.x, topY - 0.05, 0]} receiveShadow>
        <boxGeometry args={[s.w + 0.06, 0.12, z * 2 + 0.06]} />
        <meshStandardMaterial color={theme.surfaceColor} roughness={0.55} metalness={0.2} />
      </mesh>
      <mesh position={[s.x, topY + 0.012, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[s.w, z * 2]} />
        <meshStandardMaterial map={surfaceTex} roughness={0.6} metalness={0.18} />
      </mesh>
      {[-1, 1].map((side) => (
        <mesh key={`se-${side}`} position={[s.x, topY + 0.01, side * (z + 0.02)]}>
          <boxGeometry args={[s.w + 0.04, 0.06, 0.07]} />
          <meshBasicMaterial color={edgeCol} />
        </mesh>
      ))}
      {s.w >= 0.8 && [-1, 1].map((side) => (
        <mesh key={`pil-${side}`} position={[s.x + side * (s.w / 2 - 0.08), s.y + s.h / 2, 0]} castShadow>
          <boxGeometry args={[0.14, s.h, z * 2 + 0.05]} />
          <meshStandardMaterial color={theme.mainColor} roughness={0.7} metalness={0.25} />
        </mesh>
      ))}
      {s.h >= 1.0 && (
        <mesh position={[s.x, s.y + s.h * 0.5, z + 0.02]}>
          <boxGeometry args={[Math.max(0.2, s.w - 0.16), 0.07, 0.05]} />
          <meshBasicMaterial color={theme.accentColor} />
        </mesh>
      )}
    </group>
  )
}

/** 場地：動態載入懸空主平台與穿透式層板 */
export function Arena() {
  const stageId = useGameStore((s) => s.stageId)
  const stageForm = useGameStore((s) => s.stageForm)
  const stage = resolveStage(stageId, stageForm)
  const h = stage.half
  const theme = stage.theme
  const surfaceTex = useStageSurfaceTexture(stage.id)

  useEffect(() => {
    return () => { runtime.platformBodies = [] }
  }, [stage.id, stageForm])

  return (
    <group key={`${stage.id}-${stageForm}`}>
      {groundSegments(stage).map((sg, si) => {
        const cx = (sg.x0 + sg.x1) / 2, w = sg.x1 - sg.x0
        const pedH = stage.id === 'kaoruko' ? 16 : 2.7
        const pedW = stage.id === 'kaoruko' ? w : Math.max(0.8, w - 0.36)
        return (
          <group key={`ground-${si}`}>
            <RigidBody type="fixed" colliders={false} friction={0} collisionGroups={interactionGroups(0, [1])}>
              <CuboidCollider args={[w / 2, h.y, h.z]} position={[cx, -h.y, 0]} friction={0} collisionGroups={interactionGroups(0, [1])} />
              <CuboidCollider args={[pedW / 2, pedH / 2, h.z]} position={[cx, -h.y * 2 - pedH / 2, 0]} friction={0} collisionGroups={interactionGroups(0, [1])} />
            </RigidBody>
            <mesh position={[cx, -h.y, 0]} receiveShadow castShadow>
              <boxGeometry args={[w, h.y * 2, h.z * 2]} />
              <meshStandardMaterial color={theme.mainColor} roughness={0.6} metalness={0.25} />
            </mesh>
            <mesh position={[cx, -h.y * 2 - 0.14, 0]}>
              <boxGeometry args={[Math.max(1, w - 0.6), 0.28, h.z * 1.65]} />
              <meshStandardMaterial color={theme.gridColor2} roughness={0.7} metalness={0.25} />
            </mesh>
            <mesh position={[cx, 0.01, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
              <planeGeometry args={[w, h.z * 2]} />
              <meshStandardMaterial map={surfaceTex} roughness={0.6} metalness={0.2} />
            </mesh>
            {/* 主舞台前後金屬斜角飾條 */}
            {[-1, 1].map((s) => (
              <mesh key={`trim-${s}`} position={[cx, -h.y, s * (h.z + 0.03)]}>
                <boxGeometry args={[w, 0.16, 0.06]} />
                <meshBasicMaterial color={theme.accentColor} />
              </mesh>
            ))}
            <mesh position={[cx, -0.05, h.z + 0.03]}>
              <boxGeometry args={[w, 0.07, 0.06]} />
              <meshBasicMaterial color={theme.platEdgeColor} />
            </mesh>
            {!stage.walkOff && [-1, 1].map((s) => {
              const ex = s < 0 ? sg.x0 : sg.x1
              return (
                <group key={`ledge-${si}-${s}`} position={[ex + s * 0.04, -0.06, 0]}>
                  <mesh>
                    <boxGeometry args={[0.14, 0.16, h.z * 2 + 0.06]} />
                    <meshBasicMaterial color={theme.edgeColor} />
                  </mesh>
                  <mesh position={[s * 0.05, -0.22, 0]}>
                    <boxGeometry args={[0.08, 0.36, h.z * 1.9]} />
                    <meshStandardMaterial color={theme.accentColor} metalness={0.45} roughness={0.35} />
                  </mesh>
                </group>
              )
            })}
          </group>
        )
      })}
      {stage.platforms.map((p, i) => (
        <PlatformView key={`plat-${stage.id}-${i}`} p={p} i={i} h={h} theme={theme} />
      ))}
      {(stage.solids ?? []).map((s, i) => (
        <SolidBlockView key={`solid-${stage.id}-${i}`} s={s} z={h.z} theme={theme} surfaceTex={surfaceTex} />
      ))}
      {(stage.slopes ?? []).map((sl, i) => (
        <SlopeView key={`slope-${stage.id}-${i}`} sl={sl} z={h.z} color={theme.mainColor} surfaceColor={theme.surfaceColor} accentColor={theme.accentColor} edge={theme.edgeColor} />
      ))}
      <StageDecor stage={stage} />
      <StageGimmickView stage={stage} />
      <SteveBlocksGate />
      <StageParticles stage={stage} />
    </group>
  )
}

function SteveBlocksGate() {
  const hasSteve = useGameStore((s) =>
    s.phase === 'playing' && ALL_FIGHTER_IDS.slice(0, s.playerCount).some((id) => s.fighters[id]?.character === 'steve' || s.selection[id] === 'steve'),
  )
  return hasSteve ? <SteveBlocksView /> : null
}

/** 把 rapier world 交給模擬層，並每幀驅動模擬。 */
export function SimLoop() {
  const { world, rapier, step } = useRapier()
  useEffect(() => {
    runtime.physics = { world, rapier }
    return () => { runtime.physics = null }
  }, [world, rapier])
  useFrame((_, dt) => {
    stepSimulation(dt)
    // 慢動作：<Physics> 這時是暫停的（App 依 slowMo 決定），由這裡用縮小的時間步長手動推進物理，角色的飛行／掉落才會真的變慢
    const st = useGameStore.getState()
    if (st.slowMo > 0 && st.slowMo < 1 && !st.paused && !st.ultCutin && st.phase === 'playing') step(Math.min(dt, 1 / 30) * st.slowMo)
  })
  return null
}

const CHAR_SCALE = 1.4 // 角色視覺放大倍率（碰撞體不變）
const TEAM_TAG_COLORS = ['#f87171', '#60a5fa', '#facc15', '#4ade80']
function makeMarkTexture(label: string, color: string, textColor = '#ffffff') {
  const c = document.createElement('canvas'); c.width = 512; c.height = 192
  const g = c.getContext('2d')!
  // 頭上名字：沒有底框、沒有黑背景，只有字（加柔和陰影讓它在亮背景上也看得清楚）＋ 下方玩家色小三角形
  g.fillStyle = textColor; g.font = '900 68px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'
  g.shadowColor = 'rgba(0, 0, 0, 0.75)'; g.shadowBlur = 10; g.shadowOffsetY = 2
  g.fillText(label.slice(0, 12), 256, 68, 448)
  g.shadowColor = 'transparent'; g.shadowBlur = 0; g.shadowOffsetY = 0
  // 下方玩家代表色倒三角形
  g.fillStyle = color
  g.beginPath(); g.moveTo(256, 178); g.lineTo(226, 132); g.lineTo(286, 132); g.closePath(); g.fill()
  g.lineWidth = 4; g.strokeStyle = '#000000'; g.stroke()
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace
  return t
}
function PlayerMarker({ id }: { id: FighterId }) {
  const cpu = useGameStore((s) => s.cpu[id])
  const charId = useGameStore((s) => s.selection[id])
  const mySlot = useNetStore((s) => s.mySlot) ?? 'p1'
  const nickname = useProfileStore((s) => s.nickname)
  const charScale = CHARACTERS[charId]?.scale ?? 1
  const tag = id.toUpperCase()
  const netName = useNetStore((s) => s.profiles[id]?.name)
  const label = cpu ? `CPU` : id === mySlot ? nickname : (netName?.trim() ? netName.trim().slice(0, 10) : tag) // 連線的其他真人：顯示他設定的名字
  const teamMode = useGameStore((s) => s.teamMode)
  const teamIdx = useGameStore((s) => s.teams[id])
  // 字的顏色：團體戰＝所屬隊伍的顏色，個人混戰＝玩家代表色
  const textColor = teamMode ? TEAM_TAG_COLORS[(teamIdx ?? 0) % TEAM_TAG_COLORS.length] : PLAYER_COLORS[id]
  const tex = useState(() => ({ t: null as THREE.CanvasTexture | null }))[0]
  useEffect(() => { tex.t = makeMarkTexture(label, PLAYER_COLORS[id], textColor); setV((v) => v + 1); return () => tex.t?.dispose() }, [label, id, tex, textColor])
  const [, setV] = useState(0)
  const ref = useRef<THREE.Sprite>(null)
  useFrame(() => {
    if (!ref.current) return
    ref.current.position.y = 1.9 * charScale + 0.55 + Math.sin(performance.now() / 300) * 0.06
    const f = useGameStore.getState().fighters[id]
    const invuln = !!f && ((f.revivalMs ?? 0) > 0 || f.invulnMs > 0)
    const p = invuln ? 1 + 0.08 * Math.sin(performance.now() * 0.025) : 1
    ref.current.scale.set(4.8 * p, 1.8 * p, 1)
  })
  if (!tex.t) return null
  return (
    <sprite ref={ref} position={[0, 1.9 * charScale + 0.6, 0]} scale={[4.8, 1.8, 1]} renderOrder={10}>
      <spriteMaterial map={tex.t} transparent depthTest={false} />
    </sprite>
  )
}

const _tq = new THREE.Quaternion()
const _te = new THREE.Euler()
const _tv = new THREE.Vector3()
const NEXT_OFF = new THREE.Vector3(-1.05, 1.05, 0.5) // 「下一個」預覽：角色左上方
const MATRIX_OFF = new THREE.Vector3(1.05, 1.25, 0.2) // 4×6 矩陣：角色右上方
/** TETRO 專屬 3D 俄羅斯方塊戰士 ＋ 頭頂懸浮 4×6 即時方塊矩陣 */
function TetroAvatar({ id }: { id: FighterId }) {
  const bodyGroup = useRef<THREE.Group>(null)
  const blockRefs = useRef<THREE.Mesh[]>([])
  const blockMats = useRef<THREE.MeshStandardMaterial[]>([])
  const cellRefs = useRef<THREE.Mesh[]>([])
  const cellMats = useRef<THREE.MeshBasicMaterial[]>([])
  const frameMat = useRef<THREE.MeshBasicMaterial>(null)
  const nextRefs = useRef<THREE.Mesh[]>([])
  const nextMats = useRef<THREE.MeshBasicMaterial[]>([])
  const nextGroup = useRef<THREE.Group>(null)
  const matrixGroup = useRef<THREE.Group>(null)

  useFrame(() => {
    const f = useGameStore.getState().fighters[id]
    const b = getTetroBoard(id)
    // 面板永遠正對鏡頭、位置用「世界座標偏移」固定在角色左上／右上方：
    // 不會因為角色轉身而繞到身體前後、也不會背面朝鏡頭（否則半透明底板會蓋住方塊、或和模型穿插）
    for (const [g, off] of [[nextGroup.current, NEXT_OFF], [matrixGroup.current, MATRIX_OFF]] as const) {
      const par = g?.parent
      if (g && par) {
        par.getWorldQuaternion(_tq); _te.setFromQuaternion(_tq, 'YXZ'); g.rotation.y = -_te.y
        _tv.copy(off).applyQuaternion(_tq.invert()); g.position.copy(_tv)
      }
    }
    const piece = TETROMINOES[b.current]
    // 「下一個」方塊預覽（顯示在角色旁邊）
    const nx = TETROMINOES[b.next]
    nx.blocks.forEach(([bx, by], i) => {
      const m = nextRefs.current[i]
      const mt = nextMats.current[i]
      if (m) m.position.set(bx * 0.2, by * 0.2, 0)
      if (mt) mt.color.set(nx.color)
    })
    const flash = f.flashMs > 0
    const blink = f.invulnMs > 0 && Math.floor(performance.now() / 80) % 2 === 0

    // 更新本體 4 顆俄羅斯方塊的位置與顏色
    piece.blocks.forEach(([bx, by], i) => {
      const m = blockRefs.current[i]
      const mat = blockMats.current[i]
      if (m) m.position.set(0, by * 0.36, bx * 0.36)
      if (mat) {
        mat.color.set(flash ? '#ffffff' : piece.color)
        mat.emissive.set(piece.color).multiplyScalar(f.fsm === 'ATTACK_ACTIVE' ? 0.8 : 0.25)
        mat.opacity = blink ? 0.45 : 1
        mat.transparent = true
      }
    })

    if (bodyGroup.current) {
      if (f.fsm === 'DODGE' || f.fsm === 'ATTACK_ACTIVE') {
        bodyGroup.current.rotation.x = (f.stateMs / 260) * Math.PI * 2
      } else {
        bodyGroup.current.rotation.x *= 0.75
      }
    }

    // 更新背後的 6×4 全息俄羅斯方塊矩陣
    for (let r = 0; r < 6; r++) {
      for (let c = 0; c < 4; c++) {
        const idx = r * 4 + c
        const cm = cellRefs.current[idx]
        const cmat = cellMats.current[idx]
        const col = b.grid[r][c]
        if (cm && cmat) {
          cm.visible = true
          cmat.color.set(col ?? '#1e293b')
          cmat.opacity = col ? 0.95 : 0.25
        }
      }
    }
    if (frameMat.current) {
      const ready = getReadyLines(id)
      frameMat.current.color.set(ready >= 4 ? '#ffe066' : ready >= 2 ? '#00e850' : '#00f0f0')
    }
  })

  return (
    <group>
      {/* 動態變形的 4 格俄羅斯方塊本體 */}
      <group ref={bodyGroup}>
        {[0, 1, 2, 3].map((i) => (
          <mesh key={i} ref={(el) => { if (el) blockRefs.current[i] = el }} castShadow>
            <boxGeometry args={[0.34, 0.34, 0.34]} />
            <meshStandardMaterial ref={(el) => { if (el) blockMats.current[i] = el }} roughness={0.25} metalness={0.2} />
          </mesh>
        ))}
      </group>
      {/* 「下一個」方塊預覽：放在角色旁邊（朝向鏡頭） */}
      <group ref={nextGroup}>
        <mesh position={[0, 0, -0.07]}>
          <planeGeometry args={[0.95, 0.95]} />
          <meshBasicMaterial color="#090d16" transparent opacity={0.6} side={THREE.DoubleSide} depthWrite={false} />
        </mesh>
        {[0, 1, 2, 3].map((i) => (
          <mesh key={i} ref={(el) => { if (el) nextRefs.current[i] = el }}>
            <boxGeometry args={[0.19, 0.19, 0.08]} />
            <meshBasicMaterial ref={(el) => { if (el) nextMats.current[i] = el }} />
          </mesh>
        ))}
      </group>
      {/* 懸浮於角色後上方的 4×6 迷你俄羅斯方塊矩陣（固定朝向鏡頭） */}
      <group ref={matrixGroup} scale={[0.75, 0.75, 0.75]}>
        <mesh position={[0, 0, -0.07]}>
          <planeGeometry args={[0.92, 1.32]} />
          <meshBasicMaterial color="#090d16" transparent opacity={0.75} side={THREE.DoubleSide} depthWrite={false} />
        </mesh>
        <mesh position={[0, 0, -0.08]}>
          <planeGeometry args={[0.98, 1.38]} />
          <meshBasicMaterial ref={frameMat} color="#00f0f0" transparent opacity={0.5} side={THREE.DoubleSide} depthWrite={false} />
        </mesh>
        {Array.from({ length: 24 }, (_, idx) => {
          const r = Math.floor(idx / 4)
          const c = idx % 4
          return (
            <mesh
              key={idx}
              ref={(el) => { if (el) cellRefs.current[idx] = el }}
              position={[(c - 1.5) * 0.2, (r - 2.5) * 0.2, 0]}
            >
              <boxGeometry args={[0.17, 0.17, 0.06]} />
              <meshBasicMaterial ref={(el) => { if (el) cellMats.current[idx] = el }} transparent />
            </mesh>
          )
        })}
      </group>
    </group>
  )
}

const _cBase = new THREE.Color()
const _cWhite = new THREE.Color('#ffffff')

function FighterView({ id }: { id: FighterId }) {
  const group = useRef<THREE.Group>(null)
  const body = useRef<THREE.Mesh>(null)
  const nose = useRef<THREE.Mesh>(null)
  const orb = useRef<THREE.Group>(null)
  const shield = useRef<THREE.Group>(null)
  const aura = useRef<THREE.Mesh>(null)
  const mechAura = useRef<THREE.Group>(null)
  const samuraWings = useRef<THREE.Group>(null)
  const wingL = useRef<THREE.Group>(null)
  const wingR = useRef<THREE.Group>(null)
  const revivalPlat = useRef<THREE.Mesh>(null)
  const freezeIce = useRef<THREE.Mesh>(null)
  const mat = useRef<THREE.MeshStandardMaterial>(null)
  const charId = useGameStore((s) => s.selection[id])
  const tint = CHARACTERS[charId].color
  const modelUrl = useModelUrl(id)
  // 已載入完成的模型網址；與目前要顯示的網址相同才隱藏備用方塊（不依賴 effect 執行順序）
  const readyUrl = useRef<string | null>(null)

  useFrame(() => {
    const gs = useGameStore.getState()
    const f = gs.fighters[id]
    if (!group.current || !mat.current) return
    const now = performance.now()
    const cutin = gs.ultCutin
    const inCutin = !!cutin && now < cutin.until
    const resolvedCasterId = inCutin
      ? (cutin!.casterId ?? getActiveFighterIds().find((fid) => gs.fighters[fid]?.alive && gs.fighters[fid]?.character === cutin!.charId))
      : null
    const isCutinCaster = !!inCutin && resolvedCasterId === id
    let vis = f.alive
    if (inCutin && !isCutinCaster && resolvedCasterId && gs.fighters[resolvedCasterId]) {
      const cf = gs.fighters[resolvedCasterId]
      if (Math.hypot(f.pos[0] - cf.pos[0], f.pos[1] - cf.pos[1]) < 2.6) vis = false
    }
    group.current.visible = vis
    const modelShown = !!modelUrl && readyUrl.current === modelUrl
    const isTetro = f.character === 'tetro' && !modelShown
    const isRetro = isRetroAvatar(f.character) && !modelShown
    if (body.current) {
      body.current.visible = !modelShown && !isTetro && !isRetro
      body.current.rotation.x = f.fsm === 'DODGE' ? (f.stateMs / 340) * Math.PI * 2 : 0
    }
    if (nose.current) nose.current.visible = !modelShown && !isTetro && !isRetro
    if (isCutinCaster) {
      const age = Math.max(0, now - cutin!.startedAt)
      const turnT = THREE.MathUtils.clamp(age / 170, 0, 1)
      const turnEase = 1 - Math.pow(1 - turnT, 3)
      const startYaw = f.character === 'chatgpt' ? 0 : f.facing[0] >= 0 ? 0.65 : -0.65
      group.current.rotation.y = THREE.MathUtils.lerp(startYaw, Math.sin(age * 0.0024) * 0.08, turnEase)
    } else {
      group.current.rotation.y = f.character === 'chatgpt' ? 0 : f.facing[0] >= 0 ? Math.PI / 2 : -Math.PI / 2
    }
    const flash = f.flashMs > 0
    _cBase.set(tint)
    mat.current.color.copy(flash ? _cWhite : _cBase)
    mat.current.emissive.copy(_cBase).multiplyScalar(isCutinCaster ? 0.36 : f.fsm === 'ATTACK_ACTIVE' ? 0.9 : f.fsm === 'HITSTUN' ? 0.5 : 0.12)
    mat.current.opacity = !isCutinCaster && f.invulnMs > 0 && Math.floor(now / 80) % 2 === 0 ? 0.45 : 1
    mat.current.transparent = true
    const squash = isCutinCaster ? 1 : f.fsm === 'ATTACK_STARTUP' ? 0.85 : f.fsm === 'SHIELD' ? 0.88 : 1
    const cs = CHAR_SCALE * (CHARACTERS[f.character]?.scale ?? 1)
    group.current.scale.set(cs, cs * squash, cs)
    // 受擊頓幀高頻微幅震顫（Hitstop Micro-Jitter）：沿受擊方向每幀正負交替擺動，保留蓄勢待發的動能張力
    const inHitstopJitter = !isCutinCaster && runtime.hitstopMs > 0 && f.fsm === 'HITSTUN'
    const jitterX = inHitstopJitter ? Math.sin(now * 0.24) * 0.14 : 0
    const jitterY = inHitstopJitter ? Math.cos(now * 0.31) * 0.05 : 0
    group.current.position.set(jitterX, (cs - 1) * 0.5 + jitterY, 0) // 腳底維持貼地，受擊頓幀時震顫
    if (aura.current) {
      const holdMs = f.ultHoldMs ?? 18000
      const warnBlink = f.ultReady && holdMs > 0 && holdMs <= 3000 && Math.floor(now / 75) % 2 === 0
      aura.current.visible = !isCutinCaster && f.ultReady && !warnBlink
      aura.current.scale.setScalar(1.35 + 0.12 * Math.sin(now / (holdMs <= 3000 ? 55 : 120)))
        ; (aura.current.material as THREE.MeshBasicMaterial).color.setHSL((now / (holdMs <= 3000 ? 450 : 1500)) % 1, 1, holdMs <= 3000 ? 0.72 : 0.6)
    }
    if (mechAura.current) {
      const m = getMechanic(id)
      const awakened = !!m && m.kind === 'awaken' && m.activeMs > 0
      const ready = !!m && (
        awakened ||
        (m.kind === 'mana' && m.gauge >= 75) ||
        ((m.kind === 'limit' || m.kind === 'ko' || m.kind === 'aura') && m.gauge >= 100)
      )
      mechAura.current.visible = ready
      if (ready && m) {
        const now = performance.now()
        const pulse = 1.0 + 0.14 * Math.sin(now / 110)
        mechAura.current.scale.setScalar(pulse)
        mechAura.current.rotation.y = now / 280
        mechAura.current.rotation.z = Math.sin(now / 360) * 0.25
        mechAura.current.children.forEach((ch) => {
          const mat = (ch as THREE.Mesh).material as THREE.MeshBasicMaterial | undefined
          if (mat?.color) mat.color.set(m.color)
        })
      }
    }
    if (samuraWings.current) {
      const m = getMechanic(id)
      const showWings = f.alive && ((f.character === 'samura' && m?.kind === 'awaken' && m.activeMs > 0) || (samWings[id] ?? 0) > 0)
      samuraWings.current.visible = showWings
      if (showWings) {
        const flap = Math.sin(performance.now() / (f.grounded ? 260 : 95)) * (f.grounded ? 0.18 : 0.48)
        if (wingL.current) wingL.current.rotation.set(0.15, -0.32 - flap * 0.35, 0.25 + flap)
        if (wingR.current) wingR.current.rotation.set(0.15, 0.32 + flap * 0.35, -0.25 - flap)
      }
    }
    if (shield.current) {
      shield.current.visible = f.fsm === 'SHIELD'
      shield.current.scale.setScalar(0.65 + 0.45 * Math.max(0, f.shield) / 100) // 護盾耐久越低越小
      shield.current.rotation.y = performance.now() / 600
    }
    if (orb.current) {
      const netChg = f.netCharge ?? -1 // 房客端：房主同步來的蓄力進度（房客本機沒有 skill 狀態）
      const r = f.skill ? (f.skill.chargeRatio ?? 0) : Math.max(0, netChg) / 100
      orb.current.visible = (!!f.skill && f.skill.def.charge !== undefined && !f.skill.def.charge.hidden && f.skill.phase === 'startup' && !f.skill.released) || (!f.skill && netChg >= 0)
      orb.current.scale.setScalar(0.15 + r * 0.55)
      orb.current.rotation.y = performance.now() / 160
      orb.current.rotation.z = performance.now() / 220
    }
    if (revivalPlat.current) {
      revivalPlat.current.visible = (f.revivalMs ?? 0) > 0
      revivalPlat.current.rotation.y = performance.now() / 500
    }
    if (freezeIce.current) {
      freezeIce.current.visible = f.statusKind === 'freeze' && (f.statusMs ?? 0) > 0
    }
  })

  return (
    <>
      <PlayerMarkerGate id={id} />
      <group ref={group}>
        <UltCutinVfx3D id={id} charId={charId} />
        {modelUrl && (
          <ModelBoundary resetKey={modelUrl}>
            <Suspense fallback={null}>
              <ModelAvatar id={id} url={modelUrl} onReady={() => { readyUrl.current = modelUrl }} />
            </Suspense>
          </ModelBoundary>
        )}
        {charId === 'tetro' && !modelUrl && <TetroAvatar id={id} />}
        {isRetroAvatar(charId) && !modelUrl && <RetroAvatar id={id} charId={charId} />}
        <mesh ref={body} castShadow>
          <boxGeometry args={[1, 1, 1]} />
          <meshStandardMaterial ref={mat} color={tint} />
        </mesh>
        <mesh ref={nose} position={[0, 0.12, 0.55]}>
          <boxGeometry args={[0.5, 0.18, 0.12]} />
          <meshBasicMaterial color="#ffffff" />
        </mesh>
        <group ref={orb} position={[0, 0.1, 0.95]} visible={false}>
          <mesh>
            <octahedronGeometry args={[0.85, 0]} />
            <meshBasicMaterial color={CHARACTERS[charId].color} transparent opacity={0.9} blending={THREE.AdditiveBlending} />
          </mesh>
          <mesh rotation={[Math.PI / 2, 0, 0]}>
            <torusGeometry args={[1.05, 0.08, 8, 20]} />
            <meshBasicMaterial color="#ffffff" transparent opacity={0.75} blending={THREE.AdditiveBlending} />
          </mesh>
        </group>
        <mesh ref={aura} visible={false}>
          <sphereGeometry args={[0.8, 20, 20]} />
          <meshBasicMaterial color="#ffd24d" transparent opacity={0.35} blending={THREE.AdditiveBlending} depthWrite={false} />
        </mesh>
        <mesh ref={revivalPlat} position={[0, -0.58, 0]} visible={false}>
          <cylinderGeometry args={[1.15, 0.85, 0.16, 8]} />
          <meshBasicMaterial color={PLAYER_COLORS[id]} transparent opacity={0.75} blending={THREE.AdditiveBlending} />
        </mesh>
        <mesh ref={freezeIce} position={[0, 0.05, 0]} visible={false}>
          <boxGeometry args={[1.25, 1.35, 1.25]} />
          <meshBasicMaterial color="#7dd3fc" transparent opacity={0.52} blending={THREE.AdditiveBlending} depthWrite={false} />
        </mesh>
        <group ref={samuraWings} position={[0, 0.28, -0.26]} visible={false}>
          <group ref={wingL} position={[-0.18, 0, 0]}>
            <mesh position={[-0.75, 0.22, -0.1]} rotation={[0, 0, 0.28]}><boxGeometry args={[1.35, 0.22, 0.08]} /><meshStandardMaterial color="#09090b" emissive="#1e293b" emissiveIntensity={0.4} /></mesh>
            <mesh position={[-1.05, 0.02, -0.14]} rotation={[0, 0, 0.1]}><boxGeometry args={[1.25, 0.16, 0.07]} /><meshStandardMaterial color="#18181b" emissive="#f59e0b" emissiveIntensity={0.35} /></mesh>
            <mesh position={[-0.75, -0.18, -0.12]} rotation={[0, 0, -0.12]}><boxGeometry args={[0.95, 0.14, 0.06]} /><meshStandardMaterial color="#09090b" /></mesh>
          </group>
          <group ref={wingR} position={[0.18, 0, 0]}>
            <mesh position={[0.75, 0.22, -0.1]} rotation={[0, 0, -0.28]}><boxGeometry args={[1.35, 0.22, 0.08]} /><meshStandardMaterial color="#09090b" emissive="#1e293b" emissiveIntensity={0.4} /></mesh>
            <mesh position={[1.05, 0.02, -0.14]} rotation={[0, 0, -0.1]}><boxGeometry args={[1.25, 0.16, 0.07]} /><meshStandardMaterial color="#18181b" emissive="#f59e0b" emissiveIntensity={0.35} /></mesh>
            <mesh position={[0.75, -0.18, -0.12]} rotation={[0, 0, 0.12]}><boxGeometry args={[0.95, 0.14, 0.06]} /><meshStandardMaterial color="#09090b" /></mesh>
          </group>
        </group>
        <group ref={mechAura} visible={false}>
          <mesh position={[0, 0.35, 0]}>
            <cylinderGeometry args={[0.92, 0.65, 2.2, 16, 1, true]} />
            <meshBasicMaterial color={CHARACTERS[charId].color} transparent opacity={0.28} side={THREE.DoubleSide} blending={THREE.AdditiveBlending} depthWrite={false} />
          </mesh>
          <mesh rotation={[Math.PI / 2, 0, 0]} position={[0, -0.35, 0]}>
            <torusGeometry args={[0.95, 0.075, 8, 28]} />
            <meshBasicMaterial color={CHARACTERS[charId].color} transparent opacity={0.9} blending={THREE.AdditiveBlending} depthWrite={false} />
          </mesh>
          <mesh rotation={[0.45, 0.3, 0]}>
            <torusGeometry args={[1.08, 0.055, 8, 28]} />
            <meshBasicMaterial color="#fde047" transparent opacity={0.78} blending={THREE.AdditiveBlending} depthWrite={false} />
          </mesh>
        </group>
        <group ref={shield} position={[0, 0.1, 0]} visible={false}>
          <mesh>
            <sphereGeometry args={[1.02, 24, 24]} />
            <meshBasicMaterial color="#38bdf8" transparent opacity={0.38} blending={THREE.AdditiveBlending} depthWrite={false} />
          </mesh>
          <mesh>
            <icosahedronGeometry args={[1.05, 1]} />
            <meshBasicMaterial color="#bae6fd" wireframe transparent opacity={0.7} depthWrite={false} />
          </mesh>
        </group>
      </group>
    </>
  )
}

function PlayerMarkerGate({ id }: { id: FighterId }) {
  const [show, setShow] = useState(true)
  useFrame(() => {
    const st = useGameStore.getState()
    const cutinOn = !!st.ultCutin && performance.now() < st.ultCutin.until
    const next = st.fighters[id].alive && !cutinOn
    if (next !== show) setShow(next)
  })
  return show ? <PlayerMarker id={id} /> : null
}

function Fighter({ id }: { id: FighterId }) {
  const idx = ALL_FIGHTER_IDS.indexOf(id)
  const initX = idx === 0 ? -4 : idx === 1 ? 4 : -6 + idx * 1.7
  const handleRef = useRef<number | null>(null)
  const releaseHandle = () => {
    const prev = handleRef.current
    if (prev !== null) {
      if (runtime.handles.get(prev) === id) runtime.handles.delete(prev)
      handleRef.current = null
    }
  }
  useEffect(() => () => {
    const prev = handleRef.current
    releaseHandle()
    if (prev !== null && runtime.bodies[id]?.handle === prev) runtime.bodies[id] = null
  }, [id])
  return (
    <RigidBody
      ref={(rb: RapierRigidBody | null) => {
        releaseHandle()
        runtime.bodies[id] = rb
        if (rb) {
          handleRef.current = rb.handle
          runtime.handles.set(rb.handle, id)
        }
      }}
      position={[initX, 1, 0]}
      enabledRotations={[false, false, false]}
      enabledTranslations={[true, true, false]} // 2.5D：鎖定 Z 軸
      colliders={false}
      canSleep={false}
      ccd
      linearDamping={0}
      collisionGroups={interactionGroups(1, [0, 2, 3, 4])}
    >
      <CuboidCollider args={[0.5, 0.5, 0.5]} friction={0} restitution={0} />
      <FighterView id={id} />
    </RigidBody>
  )
}

export function Fighters() {
  const playerCount = useGameStore((s) => s.playerCount)
  return <>{ALL_FIGHTER_IDS.slice(0, playerCount).map((id) => <Fighter key={id} id={id} />)}</>
}

const _camNormalPos = new THREE.Vector3()
const _camNormalLook = new THREE.Vector3()
const _camTarget = new THREE.Vector3()
const _camLookTarget = new THREE.Vector3()
const _projFx = new THREE.Vector3()
const _rollAxis = new THREE.Vector3(0, 0, 1)
const _rollQuat = new THREE.Quaternion()

/** 輕量級平滑多頻偽雜訊函數（輸出範圍 -1.0 ~ 1.0，免引入外部 Noise 庫） */
function pseudoNoise1D(t: number, seed: number): number {
  return (
    Math.sin(t + seed) * 0.55 +
    Math.sin(t * 2.13 + seed * 1.7) * 0.3 +
    Math.sin(t * 4.37 + seed * 3.1) * 0.15
  )
}

let _screenFxEl: HTMLDivElement | null = null
export function setScreenFxOverlayEl(el: HTMLDivElement | null) {
  _screenFxEl = el
}

/** 自動取景的側視攝影機（2.5D）＋ 非破壞性創傷值畫面震動控制器（CameraShakeRig） */
export function CameraRig() {
  const { camera } = useThree()
  const basePos = useRef(new THREE.Vector3(0, 5.4, 15))
  const baseQuat = useRef(new THREE.Quaternion())
  const look = useRef(new THREE.Vector3(0, 2, 0))
  const shakeTime = useRef(0)
  const finishSnap = useRef<{ until: number; startedAt: number; pos: THREE.Vector3; look: THREE.Vector3; fov: number } | null>(null)
  const stageId = useGameStore((s) => s.stageId)
  const stageForm = useGameStore((s) => s.stageForm)
  const stage = resolveStage(stageId, stageForm)

  useFrame((_, rawDt) => {
    const dt = Math.min(0.05, rawDt)
    const fs = useGameStore.getState().fighters
    const pts = getActiveFighterIds().map((i) => fs[i]).filter((f) => f?.alive).map((f) => f.pos)
    let cx = 0, cy = 2, spread = 6.5
    if (pts.length) {
      const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1])
      cx = (Math.min(...xs) + Math.max(...xs)) / 2
      const sortedY = [...ys].sort((a, b) => a - b)
      const minY = sortedY[0]
      const rawMaxY = sortedY[sortedY.length - 1]
      const medianY = sortedY[Math.floor((sortedY.length - 1) / 2)]
      // 避免單一角色被擊飛到高空時把整個鏡頭往上拖走，導致地面多數角色沉到畫面下方被玩家框擋住
      let effMaxY = rawMaxY
      if (sortedY.length >= 3) {
        const secondMaxY = sortedY[sortedY.length - 2]
        const softCap = secondMaxY + 3.5
        effMaxY = rawMaxY <= softCap ? rawMaxY : softCap + (rawMaxY - softCap) * 0.12
      } else if (sortedY.length === 2) {
        const softCap = minY + 7.0
        effMaxY = rawMaxY <= softCap ? rawMaxY : softCap + (rawMaxY - softCap) * 0.35
      }
      spread = Math.max(6.5, Math.max(...xs) - Math.min(...xs) + 4.8, (effMaxY - minY) * 1.5 + 4.8)
      spread = Math.min(spread, 32) // 鏡頭最多拉到這麼遠：支援廣闊三島舞台構圖，同時放大戰鬥角色清晰度
      const rawCy = (minY + effMaxY) / 2
      cy = sortedY.length >= 3 ? rawCy * 0.55 + medianY * 0.45 : rawCy
      // 保底讓地面與下層角色留在畫面下方玩家血條框之上（視野 FOV 42°）
      const camZ = 9.2 + spread * 0.88
      const halfH = camZ * Math.tan(THREE.MathUtils.degToRad(42 / 2))
      const stageMinY = Math.max(-2.5, minY)
      const maxHudSafeCy = stageMinY - 1.5 + halfH * 0.56
      cy = Math.min(cy, maxHudSafeCy)
    }
    const boundX = stage.half.x + 2
    cx = THREE.MathUtils.clamp(cx, -boundX, boundX)
    cy = THREE.MathUtils.clamp(cy, -2, 13)
    const k = 1 - Math.pow(0.02, dt)
    const gs = useGameStore.getState()
    const fatal = gs.fatalFlash
    const finish = gs.gameFinish
    const cd = gs.countdown
    const cutin = gs.ultCutin
    const now = performance.now()
    const finishZoom = finish && now < finish.until
    const fatalZoom = fatal && now < fatal.until
    const cutinCaster = !finishZoom && cutin && now < cutin.until
      ? ((cutin.casterId ? fs[cutin.casterId] : null) ??
        getActiveFighterIds().map((i) => fs[i]).find((f) => f?.alive && f.character === cutin.charId) ??
        null)
      : null
    if (cutinCaster && cutin) {
      const cs = CHAR_SCALE * (CHARACTERS[cutinCaster.character]?.scale ?? 1)
      const age = Math.max(0, now - cutin.startedAt)
      const inT = THREE.MathUtils.clamp(age / 210, 0, 1)
      const easeIn = 1 - Math.pow(1 - inT, 3)
      const faceY = cutinCaster.pos[1] + (cs - 1) * 0.5 + 0.21 * cs
      const camX = cutinCaster.pos[0] + Math.sin(age * 0.002) * 0.08
      const camY = faceY + 0.04 * cs
      const camZ = THREE.MathUtils.lerp(4.4 * cs, 2.65 * cs, easeIn)
      const fov = THREE.MathUtils.lerp(38, 28, easeIn)
      basePos.current.set(camX, camY, camZ)
      look.current.set(cutinCaster.pos[0], faceY - 0.02 * cs, 0)
      if (camera instanceof THREE.PerspectiveCamera) {
        camera.fov = fov
        camera.updateProjectionMatrix()
      }
      camera.position.copy(basePos.current)
      camera.lookAt(look.current)
      baseQuat.current.copy(camera.quaternion)
      return
    }
    // 大招運鏡：依角色流派分三段動態運鏡與視角縮放（FOV punch），結束時平滑銜接回全域構圖
    let ultZoom: { x: number; y: number; ageMs: number; dist: number; dir: number; style: ReturnType<typeof ultCamStyle> } | null = null
    if (!finishZoom && !fatalZoom && ultScene && now < ultScene.startedAt + 2700) {
      const owner = getActiveFighterIds().map((i) => fs[i]).find((f) => f?.alive && f.skill?.def.requiresUlt)
      if (owner) {
        ultZoom = {
          x: owner.pos[0],
          y: owner.pos[1],
          ageMs: now - ultScene.startedAt,
          dist: ultCamDist(ultScene.charId),
          dir: owner.facing[0] || 1,
          style: ultCamStyle(ultScene.charId),
        }
      }
    }

    // 1. 先計算不含震動的乾淨基準座標（basePos / look），確保震動絕不污染插值狀態或造成鏡頭震偏
    _camNormalPos.set(cx * 0.9, cy + 3.4, 9.2 + spread * 0.88)
    _camNormalLook.set(cx * 0.9, cy + 1, 0)
    let target = _camNormalPos
    let lookTarget = _camNormalLook
    let targetFov = 42

    if (finishZoom) {
      // GAME! 雙階段目標推進運鏡（Two-Stage Victory Focus Camera）：
      // Phase 1 (0 ~ 0.42s)：維持大廣角構圖不動（保留 Blast KO 光柱阻尼震動），讓玩家看清出界爆破光柱與 GAME! 字樣
      // Phase 2 (0.42s ~ 1.75s)：Cubic Ease-Out 迅速推向勝利者胸口並加入微幅側面仰角（Heroic Angle Offset），FOV 收窄至 30° 營造長焦景深壓縮感
      if (!finishSnap.current || finishSnap.current.until !== finish!.until) {
        finishSnap.current = {
          until: finish!.until,
          startedAt: now,
          pos: basePos.current.clone(),
          look: look.current.clone(),
          fov: camera instanceof THREE.PerspectiveCamera ? camera.fov : 42,
        }
      }
      const snap = finishSnap.current
      const elapsedSec = Math.max(0, (now - snap.startedAt) / 1000)
      const HOLD_PHASE_SEC = 0.42
      const ZOOM_PHASE_SEC = 1.33

      if (elapsedSec <= HOLD_PHASE_SEC) {
        target = _camTarget.copy(snap.pos)
        lookTarget = _camLookTarget.copy(snap.look)
        targetFov = snap.fov
      } else {
        const winner = (finish!.attacker && fs[finish!.attacker]?.alive ? fs[finish!.attacker] : null)
          ?? getActiveFighterIds().map((i) => fs[i]).find((f) => f?.alive)
          ?? null
        const zoomElapsed = elapsedSec - HOLD_PHASE_SEC
        const rawT = Math.min(1.0, zoomElapsed / ZOOM_PHASE_SEC)
        const easeT = 1.0 - Math.pow(1.0 - rawT, 3.0) // Cubic Ease-Out

        let endPosX = 0, endPosY = 2.2, endPosZ = 13.0
        let endLookX = 0, endLookY = 1.5
        let endFov = 33
        if (winner) {
          // 即使勝利者在場外（例如右下角場外邊緣追擊／扣殺完成最後 KO），鏡頭依然特寫鎖定勝利者，不再拉回場地正中央！
          const wFacing = (winner.facing[0] >= 0 ? 1 : -1) as 1 | -1
          const wx = THREE.MathUtils.clamp(winner.pos[0], -(stage.half.x + 11), stage.half.x + 11)
          const wy = THREE.MathUtils.clamp(winner.pos[1], -7.5, 14)
          endLookX = wx
          endLookY = wy + 1.15 // 鎖定勝利者胸口至下巴高度
          endPosX = wx + wFacing * 1.35 // 斜向英雄仰角偏心構圖
          endPosY = wy + 0.85
          endPosZ = 5.8
          endFov = 30
        }
        target = _camTarget.set(
          THREE.MathUtils.lerp(snap.pos.x, endPosX, easeT),
          THREE.MathUtils.lerp(snap.pos.y, endPosY, easeT),
          THREE.MathUtils.lerp(snap.pos.z, endPosZ, easeT),
        )
        lookTarget = _camLookTarget.set(
          THREE.MathUtils.lerp(snap.look.x, endLookX, easeT),
          THREE.MathUtils.lerp(snap.look.y, endLookY, easeT),
          0,
        )
        targetFov = THREE.MathUtils.lerp(snap.fov, endFov, easeT)
      }
      basePos.current.copy(target)
      look.current.copy(lookTarget)
      if (camera instanceof THREE.PerspectiveCamera) {
        camera.fov = targetFov
        camera.updateProjectionMatrix()
      }
    } else if (fatalZoom) {
      // 終結／高威力／破盾兩段式特寫運鏡：定格期間快速拉近特寫，慢動作飛出期間順滑拉遠追蹤出界軌跡
      const elapsed = now - fatal!.startedAt
      const vx = fatal!.x
      const vy = fatal!.y
      const ax = fatal!.ax ?? vx
      const ay = fatal!.ay ?? vy
      const mx = (vx + ax) / 2
      const my = (vy + ay) / 2
      const sep = Math.hypot(vx - ax, vy - ay)
      const freezeT = THREE.MathUtils.clamp(elapsed / Math.max(1, fatal!.freezeMs), 0, 1)
      const closeCamZ = THREE.MathUtils.clamp(6.4 + sep * 0.68, 7.2, 14.8) - freezeT * 1.0
      const closePos = _camTarget.set(
        mx + Math.sin(freezeT * Math.PI) * 0.4,
        my + 0.55,
        closeCamZ,
      )
      const closeLook = _camLookTarget.set(mx, my + 0.35, 0)
      if (elapsed <= fatal!.freezeMs) {
        target = closePos
        lookTarget = closeLook
        targetFov = 29.5
      } else {
        const outT = THREE.MathUtils.clamp((elapsed - fatal!.freezeMs) / Math.max(1, fatal!.slowMs), 0, 1)
        const ease = outT * outT * (3 - 2 * outT)
        target = closePos.lerp(_camNormalPos, ease)
        lookTarget = closeLook.lerp(_camNormalLook, ease)
        targetFov = THREE.MathUtils.lerp(29.5, 42, ease)
      }
    } else if (cd) {
      // 開局倒數（3 → 2 → 1 → SMASH!!!）舞台巡禮過場運鏡：由高空廣角俯瞰平滑推進至戰鬥視角
      const stageSpan = Math.min(34, Math.max(14, stage.half.x * 1.35))
      if (cd === '3') {
        target = _camTarget.set(cx * 0.4 - 3.2, cy + 7.5, 16 + stageSpan * 1.18)
        lookTarget = _camLookTarget.set(0, cy + 1.6, 0)
        targetFov = 50
      } else if (cd === '2') {
        target = _camTarget.set(cx * 0.65 + 2.4, cy + 5.8, 14 + spread * 1.15)
        lookTarget = _camLookTarget.set(cx * 0.5, cy + 1.2, 0)
        targetFov = 47
      } else if (cd === '1') {
        target = _camTarget.set(cx * 0.85, cy + 3.8, 10.0 + spread * 0.9)
        lookTarget = _camLookTarget.set(cx * 0.85, cy + 1.0, 0)
        targetFov = 41
      } else {
        // SMASH!!! 開戰瞬間微幅推進 FOV Punch
        target = _camTarget.set(cx * 0.9, cy + 3.3, 8.8 + spread * 0.84)
        lookTarget = _camLookTarget.set(cx * 0.9, cy + 1.0, 0)
        targetFov = 39.5
      }
    } else if (ultZoom) {
      const { x, y, ageMs, dist, dir, style } = ultZoom
      const inT = Math.min(1, ageMs / 420)
      const easeIn = 1 - Math.pow(1 - inT, 3)
      const outT = Math.max(0, (ageMs - 1900) / 800)
      let camX = x + Math.sin(ageMs * 0.0019) * 4.0
      let camY = y + 1.4 + dist * 0.07
      let camZ = dist * 0.92
      let lookX = x
      let lookY = y + 0.45
      let ultFov = 39

      if (style === 'slashSnap') {
        const pull = ageMs > 850 ? Math.min(1, (ageMs - 850) / 450) : 0
        camX = x + dir * (1.2 + Math.sin(ageMs * 0.004) * 2.2)
        camY = y + 0.85 - 0.25 * (1 - pull)
        camZ = THREE.MathUtils.lerp(dist * 0.72, dist * 1.15, pull)
        lookX = x + dir * 0.9
        lookY = y + 0.4
        ultFov = 36
      } else if (style === 'domainPull') {
        const pull = Math.min(1, ageMs / 1600)
        camX = x + Math.sin(ageMs * 0.0014) * 2.4
        camY = THREE.MathUtils.lerp(y + 0.6, y + 3.0, pull)
        camZ = THREE.MathUtils.lerp(dist * 0.68, dist * 1.22, pull)
        lookY = THREE.MathUtils.lerp(y + 0.4, y + 1.5, pull)
        ultFov = THREE.MathUtils.lerp(40, 47, pull)
      } else if (style === 'lowHeroic') {
        camX = x + Math.sin(ageMs * 0.0022) * 4.2
        camY = y + 0.45
        camZ = dist * 0.88
        lookY = y + 0.8
        ultFov = 38
      } else if (style === 'skyDive') {
        camX = x + dir * (2.8 - easeIn * 0.8)
        camY = y + 3.0
        camZ = dist * 1.05
        lookX = x + dir * 1.4
        lookY = y + 0.5
        ultFov = 40
      }

      target = _camTarget.set(camX, camY, camZ).lerp(_camNormalPos, outT)
      lookTarget = _camLookTarget.set(lookX, lookY, 0).lerp(_camNormalLook, outT)
      targetFov = THREE.MathUtils.lerp(ultFov, 45, outT)
    }

    if (!finishZoom) {
      const zoomActive = !!(fatalZoom || ultZoom)
      // 平常取景：拉遠快、拉近慢（有人被打飛時鏡頭快速拉遠，重新聚在一起時慢慢推近）
      const kPos = zoomActive ? Math.min(1, k * 2.5) : target.z > basePos.current.z ? Math.min(1, k * 1.6) : k * 0.55
      basePos.current.lerp(target, kPos)
      look.current.lerp(lookTarget, zoomActive ? Math.min(1, k * 2.5) : k)
      if (camera instanceof THREE.PerspectiveCamera && Math.abs(camera.fov - targetFov) > 0.02) {
        camera.fov = THREE.MathUtils.lerp(camera.fov, targetFov, Math.min(1, k * 2.2))
        camera.updateProjectionMatrix()
      }
    }

    // 先將攝影機定位至乾淨的 basePos 與 lookAt，擷取基準旋轉四元數 baseQuat
    camera.position.copy(basePos.current)
    camera.lookAt(look.current)
    baseQuat.current.copy(camera.quaternion)

    // ========================================================================
    // 2. 非破壞性多人自適應畫面震動疊加層（MultiplayerCameraShakeRig：真實 dt）
    // ========================================================================
    shakeTime.current += dt
    if ((runtime.impulseCooldownSec ?? 0) > 0) {
      runtime.impulseCooldownSec = Math.max(0, (runtime.impulseCooldownSec ?? 0) - dt)
    }
    const activeAliveCount = Math.max(2, pts.length)
    // 兼容各種招式透過 ctx.shake() / runtime.shake 寫入的震動量，套用人數衰減與邊際遞減匯入 trauma
    if (runtime.shake > 0.01) {
      const pScale = activeAliveCount <= 2 ? 1.0 : activeAliveCount <= 4 ? 0.62 : 0.35
      const scaledAdd = Math.min(0.85, runtime.shake * 0.78) * pScale
      const curT = runtime.trauma || 0
      const headroom = Math.max(0, 1.0 - curT)
      runtime.trauma = Math.min(1.0, curT + scaledAdd * headroom * headroom)
      runtime.shake = 0
    }

    let offsetX = 0
    let offsetY = 0
    let offsetZ = 0
    let rollAngle = 0

    // A. 頓幀期間高頻方波微震（Hitstop Micro-Jitter，僅限 4 人以下對局避免 8 人混戰高頻閃動）
    const hj = runtime.hitstopJitter
    if (hj && hj.frames > 0 && runtime.hitstopMs > 0 && activeAliveCount <= 4) {
      hj.frames--
      const sign = hj.frames % 2 === 0 ? 1 : -1
      offsetX += hj.dx * sign * hj.intensity
      offsetY += hj.dy * sign * hj.intensity
      if (hj.frames <= 0) runtime.hitstopJitter = null
    } else if (hj && (runtime.hitstopMs <= 0 || activeAliveCount >= 5)) {
      runtime.hitstopJitter = null
    }

    // B. 方向性阻尼諧振衝擊波（沿擊飛方向向量 d̂ 先猛推再回彈衰減：A * e^(-18t) * cos(56t)）
    const ds = runtime.dirShake
    if (ds) {
      ds.elapsed += dt
      if (ds.elapsed >= ds.dur || ds.amp <= 0.001) {
        runtime.dirShake = null
      } else {
        const t = ds.elapsed
        const wave = ds.amp * Math.exp(-18.0 * t) * Math.cos(56.0 * t)
        offsetX += ds.dx * wave
        offsetY += ds.dy * wave
      }
    }

    // B2. 擊墜光柱方向阻尼震退（Blast KO Kick：ΔP = N * A * e^(-6t) * sin(26t)）
    const kk = runtime.koKick
    if (kk) {
      const tt = (now - kk.at) / 1000
      if (tt > 0.6) {
        runtime.koKick = null
      } else {
        const majorScale = activeAliveCount >= 5 ? 0.65 : 1.0
        const a = kk.amp * majorScale * Math.exp(-6.0 * tt) * Math.sin(26.0 * tt)
        offsetX += kk.dx * a
        offsetY += kk.dy * a
      }
    }

    // C. 三次方衰減多頻雜訊震動（Trauma^3 非線性曲線：中低段餘震迅速收斂；5~8 人模式大幅壓低 Z 軸 Roll 防頭暈）
    const trauma = runtime.trauma || 0
    if (trauma > 0.001) {
      const shakePower = trauma * trauma * trauma
      const t = shakeTime.current
      const nX = pseudoNoise1D(t * 36.0, 1.3)
      const nY = pseudoNoise1D(t * 39.0, 7.9)
      const nZ = pseudoNoise1D(t * 31.0, 15.2)
      const nRoll = pseudoNoise1D(t * 27.0, 23.7)

      const BASE_MAX_OFFSET_XY = 0.60
      const BASE_MAX_OFFSET_Z = 0.40
      const BASE_MAX_ROLL_RAD = THREE.MathUtils.degToRad(1.6)
      const rollScale = activeAliveCount >= 5 ? 0.15 : 1.0

      offsetX += BASE_MAX_OFFSET_XY * shakePower * nX
      offsetY += BASE_MAX_OFFSET_XY * shakePower * nY
      offsetZ += BASE_MAX_OFFSET_Z * shakePower * nZ
      rollAngle += BASE_MAX_ROLL_RAD * rollScale * shakePower * nRoll

      // 隨真實時間線性衰減創傷值（decayRate = 3.4 / sec，多人混戰下更快恢復平穩）
      runtime.trauma = Math.max(0, trauma - 3.4 * dt)
    }

    // D. 將最終偏移量與微傾角非破壞性地疊加到攝影機上
    camera.position.set(
      basePos.current.x + offsetX,
      basePos.current.y + offsetY,
      basePos.current.z + offsetZ,
    )
    if (Math.abs(rollAngle) > 0.0001) {
      _rollQuat.setFromAxisAngle(_rollAxis, rollAngle)
      camera.quaternion.copy(baseQuat.current).multiply(_rollQuat)
    } else {
      camera.quaternion.copy(baseQuat.current)
    }

    if (camera instanceof THREE.PerspectiveCamera) {
      const dist = Math.max(1, basePos.current.z)
      const hh = dist * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2))
      const hw = hh * camera.aspect
      runtime.camView = { l: look.current.x - hw, r: look.current.x + hw, t: look.current.y + hh * 0.9, b: look.current.y - hh * 0.9 }
    }
    const fx = useGameStore.getState().screenFx
    if (fx?.local && _screenFxEl) {
      let wx = fx.worldPos?.[0]
      let wy = fx.worldPos?.[1]
      if (wx === undefined || wy === undefined) {
        const caster = getActiveFighterIds().map((i) => fs[i]).find((f) => f?.alive && f.character === fx.charId)
        if (caster) {
          wx = caster.pos[0]
          wy = caster.pos[1] + 0.5
        }
      }
      if (wx !== undefined && wy !== undefined) {
        camera.updateMatrixWorld()
        _projFx.set(wx, wy, 0).project(camera)
        const sx = THREE.MathUtils.clamp((_projFx.x * 0.5 + 0.5) * 100, 8, 92)
        const sy = THREE.MathUtils.clamp((-_projFx.y * 0.5 + 0.5) * 100, 8, 92)
        _screenFxEl.style.setProperty('--fx-x', `${sx.toFixed(1)}%`)
        _screenFxEl.style.setProperty('--fx-y', `${sy.toFixed(1)}%`)
      }
    }
  })
  return null
}
