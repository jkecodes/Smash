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
import { ELEMENT_INFO } from '../game/elements'
import { getProjHeat } from '../game/projHeat'
import { runtime } from '../game/runtime'
import { ultScene, ultCamDist, ultCamStyle } from '../game/ultScene'
import { ultCinematicStage } from '../game/ultCinematicStage'
import { isolatedStageManager } from '../game/ai/IsolatedCinematicStageManager'
import { cinematicTransitionBridge } from '../game/ai/CharacterCameraChoreography'
import { cinematicDualActorAnimator } from '../game/ai/CinematicDualActorAnimator'
import { ultimateFlow } from '../game/ai/UltimateFlowCoordinator'
import { ultimateArbiter } from '../game/ai/UltimateTimeArbiter'
import { captureSlowMoBridge } from '../game/ai/UltimateCaptureSlowMoBridge'
import { ultimateCameraDirector, type CameraTargetSnapshot } from '../game/ai/ArchetypeUltimateCameraDirector'
import { ultTimelineClock, type ActiveShotInfoOut } from '../game/ai/UltTimelineClock'
import { sampleShotCamera, type ShotCameraContext, type ShotCameraSampleOut } from '../game/ai/UltimateShotCameraPresets'
import { clearAllUltActorPoses, setUltActorPose } from '../game/ai/UltActorPose'
import { stepSimulation } from '../game/sim'
import { respawnPlatformSystem } from '../game/combat/RespawnPlatformSystem'
import { DEFAULT_SMASH_CHARGE_CONFIG, smashChargeController } from '../game/combat/SmashChargeController'
import { smashChargeAuraPool } from '../game/combat/SmashChargeAuraEffectPool'
import { useProfileStore } from '../game/profile'
import { useNetStore } from '../game/net'
import { getActiveFighterIds, useGameStore } from '../game/store'
import { ALL_FIGHTER_IDS, PLAYER_COLORS, type CharacterId, type FighterId } from '../game/types'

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
  const arenaRef = useRef<THREE.Group>(null)

  useEffect(() => {
    return () => { runtime.platformBodies = [] }
  }, [stage.id, stageForm])

  useFrame(() => {
    if (!arenaRef.current) return
    const now = performance.now()
    const cutin = useGameStore.getState().ultCutin
    const inCutin = !!(cutin && now < cutin.until)
    arenaRef.current.visible = !(inCutin || ultCinematicStage.shouldHideMainStage(now))
  })

  return (
    <group key={`${stage.id}-${stageForm}`} ref={arenaRef}>
      {groundSegments(stage).map((sg, si) => {
        const cx = (sg.x0 + sg.x1) / 2, w = sg.x1 - sg.x0
        const pedH = stage.id === 'kaoruko' ? 16 : 2.7
        const pedW = stage.id === 'kaoruko' ? w : Math.max(0.8, w - 0.36)
        const useBevel = stage.id !== 'kaoruko' && w > 2.4
        const pedTopY = -h.y * 2
        const pedBotY = pedTopY - pedH
        const pedBotW = Math.max(0.6, w - 3.2)
        const bevelVerts = useBevel
          ? new Float32Array([
              cx - pedW / 2, pedTopY, -h.z, cx + pedW / 2, pedTopY, -h.z,
              cx + pedBotW / 2, pedBotY, -h.z, cx - pedBotW / 2, pedBotY, -h.z,
              cx - pedW / 2, pedTopY, h.z, cx + pedW / 2, pedTopY, h.z,
              cx + pedBotW / 2, pedBotY, h.z, cx - pedBotW / 2, pedBotY, h.z,
            ])
          : null
        return (
          <group key={`ground-${si}`}>
            <RigidBody type="fixed" colliders={false} friction={0} collisionGroups={interactionGroups(0, [1])}>
              <CuboidCollider args={[w / 2, h.y, h.z]} position={[cx, -h.y, 0]} friction={0} collisionGroups={interactionGroups(0, [1])} />
              {bevelVerts ? (
                <ConvexHullCollider args={[bevelVerts]} friction={0} collisionGroups={interactionGroups(0, [1])} />
              ) : (
                <CuboidCollider args={[pedW / 2, pedH / 2, h.z]} position={[cx, -h.y * 2 - pedH / 2, 0]} friction={0} collisionGroups={interactionGroups(0, [1])} />
              )}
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

/** 發光復活圓盤（Angel Platform）3D 渲染層：進入獨立大招雙場景時自動隱藏避免穿幫 */
export function RespawnPlatforms3D() {
  useFrame(() => {
    respawnPlatformSystem.setAllVisible(!isolatedStageManager.isActive)
  })
  return <primitive object={respawnPlatformSystem.rootGroup} />
}

const _smashAuraPos = new THREE.Vector3()

/** 60Hz 猛擊蓄力金光光環池（第 60 幀滿蓄力瞬閃十字星芒＋清脆提示音，第 60~180 幀呼吸脈動） */
export function SmashChargeAuras3D() {
  useFrame((_, delta) => {
    const st = useGameStore.getState()
    const show = st.phase === 'playing' && !isolatedStageManager.isActive
    smashChargeAuraPool.setAllVisible(show)
    if (!show || st.paused) return
    const safeDt = Math.min(delta, 1 / 30)
    for (let i = 0; i < st.playerCount && i < ALL_FIGHTER_IDS.length; i++) {
      const fid = ALL_FIGHTER_IDS[i]
      const f = st.fighters[fid]
      const cs = smashChargeController.getState(fid)
      _smashAuraPos.set(f?.pos[0] ?? 0, f?.pos[1] ?? 0, 0)
      smashChargeAuraPool.syncChargeVisuals(
        i,
        _smashAuraPos,
        !!(f && f.alive && cs.isCharging),
        cs.heldFrames,
        DEFAULT_SMASH_CHARGE_CONFIG.fullPowerFrames,
        safeDt,
      )
    }
  })
  return <primitive object={smashChargeAuraPool.rootGroup} />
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
    const hideInStudio = isolatedStageManager.isActive && cinematicDualActorAnimator.currentMode === 'DUAL_TRACK'
    ref.current.visible = !hideInStudio
    if (hideInStudio) return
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
    const gs = useGameStore.getState()
    const f = gs.fighters[id]
    const cutin = gs.ultCutin
    const now = performance.now()
    const isCutinCaster = !!cutin && now < cutin.until && (cutin.casterId ? cutin.casterId === id : cutin.charId === 'tetro')
    if (nextGroup.current) {
      nextGroup.current.visible = !isCutinCaster
      nextGroup.current.userData.cutinIgnoreBounds = true
    }
    if (matrixGroup.current) {
      matrixGroup.current.visible = !isCutinCaster
      matrixGroup.current.userData.cutinIgnoreBounds = true
    }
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
        if (mat.transparent !== blink) {
          mat.transparent = blink
        }
        mat.depthWrite = !blink
        mat.opacity = blink ? 0.45 : 1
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
const fighterAvatarGroups: Partial<Record<FighterId, THREE.Group | null>> = {}
export const fighterVisualGroups: Partial<Record<FighterId, THREE.Group | null>> = {}
const _cutinMeshBox = new THREE.Box3()
const _cutinTotalBox = new THREE.Box3()

function measureCutinVerticalBounds(root: THREE.Object3D): { minY: number; maxY: number } | null {
  root.updateWorldMatrix(true, true)
  _cutinTotalBox.makeEmpty()
  let found = false
  const walk = (obj: THREE.Object3D) => {
    if (!obj.visible || obj.userData?.cutinIgnoreBounds) return
    if ((obj as THREE.Mesh).isMesh) {
      const m = obj as THREE.Mesh
      if (!m.geometry.boundingBox) m.geometry.computeBoundingBox()
      if (m.geometry.boundingBox) {
        _cutinMeshBox.copy(m.geometry.boundingBox).applyMatrix4(m.matrixWorld)
        _cutinTotalBox.union(_cutinMeshBox)
        found = true
      }
    }
    for (const ch of obj.children) walk(ch)
  }
  walk(root)
  if (!found || !Number.isFinite(_cutinTotalBox.min.y) || !Number.isFinite(_cutinTotalBox.max.y)) return null
  return { minY: _cutinTotalBox.min.y, maxY: _cutinTotalBox.max.y }
}

function FighterView({ id }: { id: FighterId }) {
  const group = useRef<THREE.Group>(null)
  const avatarWrap = useRef<THREE.Group>(null)
  const body = useRef<THREE.Mesh>(null)
  const nose = useRef<THREE.Mesh>(null)
  const orb = useRef<THREE.Group>(null)
  const shield = useRef<THREE.Group>(null)
  const jadeShield = useRef<THREE.Group>(null)
  const jadeShieldMat = useRef<THREE.MeshBasicMaterial>(null)
  const aura = useRef<THREE.Mesh>(null)
  const mechAura = useRef<THREE.Group>(null)
  const samuraWings = useRef<THREE.Group>(null)
  const wingL = useRef<THREE.Group>(null)
  const wingR = useRef<THREE.Group>(null)
  const revivalPlat = useRef<THREE.Mesh>(null)
  const freezeIce = useRef<THREE.Mesh>(null)
  const elemParticles = useRef<THREE.Group>(null)
  const elemParticleRefs = useRef<Array<THREE.Mesh | null>>([])
  const elemParticleMat = useMemo(
    () => new THREE.MeshBasicMaterial({ color: '#38bdf8', transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false }),
    [],
  )
  const mat = useRef<THREE.MeshStandardMaterial>(null)
  const charId = useGameStore((s) => s.selection[id])
  const tint = CHARACTERS[charId].color
  const modelUrl = useModelUrl(id)
  // 已載入完成的模型網址；與目前要顯示的網址相同才隱藏備用方塊（不依賴 effect 執行順序）
  const readyUrl = useRef<string | null>(null)

  useEffect(() => {
    const gEl = group.current
    fighterAvatarGroups[id] = avatarWrap.current
    fighterVisualGroups[id] = gEl
    return () => {
      if (fighterAvatarGroups[id] === avatarWrap.current) fighterAvatarGroups[id] = null
      if (fighterVisualGroups[id] === gEl) fighterVisualGroups[id] = null
      isolatedStageManager.releaseActor(gEl)
    }
  }, [id])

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
    if (inCutin && !isCutinCaster) vis = false
    else if (isolatedStageManager.isActive && isolatedStageManager.hasActor(id)) vis = f.alive
    else if (vis && ultCinematicStage.shouldHideMainStage(now) && !ultCinematicStage.isFighterVisibleInCinematic(id, now)) vis = false
    group.current.visible = vis
    const modelShown = !!modelUrl && readyUrl.current === modelUrl
    const isTetro = f.character === 'tetro' && !modelShown
    const isRetro = isRetroAvatar(f.character) && !modelShown
    if (body.current) {
      body.current.visible = !modelShown && !isTetro && !isRetro
      body.current.rotation.x = f.fsm === 'DODGE' ? (f.stateMs / 340) * Math.PI * 2 : 0
    }
    if (nose.current) nose.current.visible = !modelShown && !isTetro && !isRetro
    const isFrontLogoAi = f.character === 'chatgpt' || f.character === 'gemini' || f.character === 'grok'
    group.current.rotation.order = 'YXZ'
    if (isCutinCaster) {
      const age = Math.max(0, now - cutin!.startedAt)
      const turnT = THREE.MathUtils.clamp(age / 170, 0, 1)
      const turnEase = 1 - Math.pow(1 - turnT, 3)
      const startYaw = isFrontLogoAi ? 0 : f.character === 'invader' ? (f.facing[0] >= 0 ? 0.38 : -0.38) : f.facing[0] >= 0 ? 0.65 : -0.65
      const zFallDir = (f.facing[0] ?? 1) >= 0 ? 1 : -1
      group.current.rotation.y = f.character === 'zhongli'
        ? THREE.MathUtils.lerp(startYaw, zFallDir * 0.42, turnEase)
        : THREE.MathUtils.lerp(startYaw, Math.sin(age * 0.0024) * 0.08, turnEase)
    } else {
      group.current.rotation.y = isFrontLogoAi ? 0 : f.character === 'invader' ? (f.facing[0] >= 0 ? 0.38 : -0.38) : f.facing[0] >= 0 ? Math.PI / 2 : -Math.PI / 2
    }
    const flash = f.flashMs > 0
    const dualFlash = cinematicDualActorAnimator.getVictimFlashFactor(id)
    const overheatRed = !isCutinCaster && !flash && dualFlash <= 0 && (getProjHeat(id)?.overheatMs ?? 0) > 0
    _cBase.set(tint)
    mat.current.color.copy(flash || dualFlash > 0.35 ? _cWhite : _cBase)
    if (dualFlash > 0) {
      mat.current.emissive.setHex(0xffffff)
      mat.current.emissiveIntensity = 0.85 * dualFlash
    } else if (overheatRed) {
      const pulse = 0.5 + 0.5 * Math.sin(now * 0.022)
      mat.current.emissive.setRGB(0.25 + pulse * 0.75, 0.04, 0.04)
      mat.current.emissiveIntensity = 1
    } else {
      mat.current.emissive.copy(_cBase).multiplyScalar(isCutinCaster ? 0.36 : f.fsm === 'ATTACK_ACTIVE' ? 0.9 : f.fsm === 'HITSTUN' ? 0.5 : 0.12)
      mat.current.emissiveIntensity = 1
    }
    const boxBlink = !isCutinCaster && f.invulnMs > 0 && Math.floor(now / 80) % 2 === 0
    if (mat.current.transparent !== boxBlink) {
      mat.current.transparent = boxBlink
    }
    mat.current.depthWrite = !boxBlink
    mat.current.opacity = boxBlink ? 0.45 : 1
    const squash = isCutinCaster ? 1 : (f.footstoolStunMs ?? 0) > 0 ? 0.84 : f.fsm === 'ATTACK_STARTUP' ? 0.85 : f.fsm === 'SHIELD' ? 0.88 : 1
    const cs = CHAR_SCALE * (CHARACTERS[f.character]?.scale ?? 1)
    const isProne = !isCutinCaster && (f.techState === 'MISSED_TECH_BOUNCE' || f.techState === 'PRONE_IDLE' || f.techState === 'JAB_LOCKED')
    const isBuried = !isCutinCaster && f.ccStatus === 'BURY'
    const isStunned = !isCutinCaster && f.ccStatus === 'STUN_PARALYZE'
    const isAsleep = !isCutinCaster && f.ccStatus === 'SLEEP'
    group.current.scale.set(cs, cs * squash, cs)
    group.current.rotation.x = isProne ? -Math.PI * 0.46 : 0
    group.current.rotation.z = isAsleep ? Math.sin(now * 0.005) * 0.22 : 0
    // 受擊頓幀高頻微幅震顫（Hitstop Micro-Jitter）：沿受擊方向每幀正負交替擺動，保留蓄勢待發的動能張力
    const inHitstopJitter = !isCutinCaster && runtime.hitstopMs > 0 && f.fsm === 'HITSTUN'
    const jitterX = inHitstopJitter ? Math.sin(now * 0.24) * 0.14 : isStunned ? Math.sin(now * 0.28) * 0.11 : 0
    const jitterY = inHitstopJitter ? Math.cos(now * 0.31) * 0.05 : 0
    group.current.position.set(jitterX, (cs - 1) * 0.5 + jitterY + (isProne ? -0.22 : 0) + (isBuried ? -0.44 : 0), 0) // 腳底維持貼地，受擊頓幀/麻痺震顫；倒地貼平；埋地半截陷土
    if (aura.current) {
      const holdMs = f.ultHoldMs ?? 20000
      const warnBlink = f.ultReady && holdMs > 0 && holdMs <= 4000 && Math.floor(now / 75) % 2 === 0
      aura.current.visible = !isCutinCaster && f.ultReady && !warnBlink
      aura.current.scale.setScalar(1.35 + 0.12 * Math.sin(now / (holdMs <= 4000 ? 55 : 120)))
        ; (aura.current.material as THREE.MeshBasicMaterial).color.setHSL((now / (holdMs <= 4000 ? 450 : 1500)) % 1, 1, holdMs <= 4000 ? 0.72 : 0.6)
    }
    if (mechAura.current) {
      const m = getMechanic(id)
      const awakened = !!m && m.kind === 'awaken' && m.activeMs > 0
      const ready = !isCutinCaster && !!m && (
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
      shield.current.visible = !isCutinCaster && f.fsm === 'SHIELD'
      shield.current.scale.setScalar(0.65 + 0.45 * Math.max(0, f.shield) / 100) // 護盾耐久越低越小
      shield.current.rotation.y = performance.now() / 600
    }
    if (jadeShield.current) {
      const jMs = f.jadeShieldMs ?? 0
      const jHp = f.jadeShieldHp ?? 0
      const jMaxHp = Math.max(1, f.jadeShieldMaxHp ?? 45)
      const hpRatio = THREE.MathUtils.clamp(jHp / jMaxHp, 0, 1)
      const activeJade = !isCutinCaster && f.alive && jMs > 0 && jHp > 0
      const lowWarn = jMs < 1800 || hpRatio <= 0.25
      const blinkOff = lowWarn && Math.floor(now / 90) % 2 === 0
      jadeShield.current.visible = activeJade && !blinkOff
      if (activeJade) {
        const pulse = 1 + 0.025 * Math.sin(now * 0.008)
        jadeShield.current.scale.set(pulse, 1, pulse)
        jadeShield.current.rotation.y = now * 0.0009
        if (jadeShieldMat.current) {
          jadeShieldMat.current.opacity = 0.22 + 0.16 * hpRatio
        }
      }
    }
    if (orb.current) {
      const netChg = f.netCharge ?? -1 // 房客端：房主同步來的蓄力進度（房客本機沒有 skill 狀態）
      const activeChg = (!!f.skill && f.skill.def.charge !== undefined && !f.skill.def.charge.hidden && f.skill.phase === 'startup' && !f.skill.released) || (!f.skill && netChg >= 0)
      const bankedChg = (f.storedCharge ?? 0) > 0.1
      const r = f.skill ? (f.skill.chargeRatio ?? 0) : bankedChg ? (f.storedCharge ?? 0) : Math.max(0, netChg) / 100
      orb.current.visible = !isCutinCaster && (activeChg || bankedChg)
      const pulseSc = bankedChg && !activeChg ? 0.22 + r * 0.24 + 0.04 * Math.sin(now * 0.015) : 0.15 + r * 0.55
      orb.current.scale.setScalar(pulseSc)
      orb.current.rotation.y = performance.now() / 160
      orb.current.rotation.z = performance.now() / 220
    }
    if (revivalPlat.current) {
      revivalPlat.current.visible = false
    }
    if (freezeIce.current) {
      freezeIce.current.visible = !isCutinCaster && f.statusKind === 'freeze' && (f.statusMs ?? 0) > 0
    }
    if (elemParticles.current) {
      const hasAura = !isCutinCaster && !!f.elementAura && (f.elementAuraMs ?? 0) > 0
      elemParticles.current.visible = hasAura
      if (hasAura && f.elementAura) {
        const nowSec = performance.now() * 0.001
        elemParticleMat.color.set(ELEMENT_INFO[f.elementAura].color)
        for (let i = 0; i < 10; i++) {
          const pm = elemParticleRefs.current[i]
          if (!pm) continue
          const phase = (nowSec * 0.9 + i * 0.1) % 1
          const ang = nowSec * 2.2 + i * 1.88
          const rad = 0.42 + (i % 3) * 0.14
          pm.position.set(
            Math.cos(ang) * rad,
            -0.55 + phase * 1.55,
            Math.sin(ang) * rad,
          )
          const sc = Math.sin(phase * Math.PI) * (0.75 + (i % 2) * 0.35)
          pm.scale.setScalar(Math.max(0.05, sc))
          pm.rotation.set(nowSec * 2 + i, nowSec * 1.5, 0)
        }
      }
    }
  })

  return (
    <>
      <PlayerMarkerGate id={id} />
      <group ref={group}>
        <UltCutinVfx3D id={id} charId={charId} />
        <group ref={avatarWrap}>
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
        </group>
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
        <group ref={elemParticles} visible={false}>
          {Array.from({ length: 10 }, (_, idx) => (
            <mesh
              key={idx}
              ref={(el) => { elemParticleRefs.current[idx] = el }}
              material={elemParticleMat}
            >
              <octahedronGeometry args={[0.065, 0]} />
            </mesh>
          ))}
        </group>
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
        <group ref={jadeShield} position={[0, 0.22, 0]} visible={false}>
          <mesh>
            <cylinderGeometry args={[0.82, 0.82, 1.72, 24, 1, false]} />
            <meshBasicMaterial ref={jadeShieldMat} color="#f97316" transparent opacity={0.34} side={THREE.DoubleSide} depthWrite={false} />
          </mesh>
          <mesh>
            <cylinderGeometry args={[0.78, 0.78, 1.66, 20, 1, true]} />
            <meshBasicMaterial color="#fbbf24" transparent opacity={0.16} side={THREE.DoubleSide} blending={THREE.AdditiveBlending} depthWrite={false} />
          </mesh>
          <mesh position={[0, 0.85, 0]} rotation={[Math.PI / 2, 0, 0]}>
            <torusGeometry args={[0.82, 0.032, 8, 28]} />
            <meshBasicMaterial color="#fdba74" transparent opacity={0.85} blending={THREE.AdditiveBlending} depthWrite={false} />
          </mesh>
          <mesh position={[0, -0.85, 0]} rotation={[Math.PI / 2, 0, 0]}>
            <torusGeometry args={[0.82, 0.032, 8, 28]} />
            <meshBasicMaterial color="#f59e0b" transparent opacity={0.85} blending={THREE.AdditiveBlending} depthWrite={false} />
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
const _ultCasterSnap: CameraTargetSnapshot = { position: new THREE.Vector3(), facingSign: 1, isDead: false }
const _ultVictimPool: CameraTargetSnapshot[] = Array.from({ length: 8 }, () => ({
  position: new THREE.Vector3(),
  facingSign: 1,
  isDead: false,
}))
const _ultAlivePool: CameraTargetSnapshot[] = Array.from({ length: 8 }, () => ({
  position: new THREE.Vector3(),
  facingSign: 1,
  isDead: false,
}))
const _ultVictimList: CameraTargetSnapshot[] = []
const _ultAliveList: CameraTargetSnapshot[] = []

const _liveShotOut: ActiveShotInfoOut = {
  shotIdx: 0,
  shotT01: 0,
  shotDurationSec: 1,
  shotElapsedSec: 0,
  isFinalShot: false,
  totalElapsedSec: 0,
  shot: null,
}
const _liveCamCtx: ShotCameraContext = {
  dirSign: 1,
  aspect: 16 / 9,
  shotDurationSec: 1,
  shotElapsedSec: 0,
  totalElapsedSec: 0,
  isFinalShot: false,
  liveStageMode: true,
  anchorOrigin: new THREE.Vector3(),
  casterPos: new THREE.Vector3(),
  victimPos: new THREE.Vector3(),
  bboxMid: new THREE.Vector3(),
  spanX: 4,
  spanY: 2.5,
  prevAz: 0,
  prevEl: 6,
  prevDist: 10,
  prevFov: 42,
  hitPunch01: 0,
}
const _liveCamOut: ShotCameraSampleOut = {
  pos: new THREE.Vector3(),
  look: new THREE.Vector3(),
  fov: 42,
  roll: 0,
  az: 0,
  el: 6,
  dist: 10,
  handheldMult: 1,
  isTwoShot: false,
  maxDegPerSec: 60,
  activePreset: 'two_shot_center',
}
const _livePrevSph = { az: 0, el: 6, dist: 12, fov: 42 }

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
  const { camera, size } = useThree()
  const basePos = useRef(new THREE.Vector3(0, 5.4, 15))
  const baseQuat = useRef(new THREE.Quaternion())
  const look = useRef(new THREE.Vector3(0, 2, 0))
  const shakeTime = useRef(0)
  const seijaFlipProgress = useRef(0)
  const liveLastShotIdx = useRef(-1)
  const cutinBoundsRef = useRef<{ key: string; minY: number; maxY: number; tries: number } | null>(null)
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
    const fatalZoom = !!fatal && fatal.kind !== 'heavy' && now < fatal.until
    ultTimelineClock.update(now, gs.paused)
    const liveCinActive =
      !finishZoom &&
      !fatalZoom &&
      !isolatedStageManager.isActive &&
      !ultCinematicStage.isDualTrackStudioActive(now) &&
      ultTimelineClock.isCinematicLiveCameraActive(now) &&
      ultTimelineClock.charId !== 'zhongli'
    if (!liveCinActive && liveLastShotIdx.current !== -1) {
      liveLastShotIdx.current = -1
      if (!isolatedStageManager.isActive && !ultCinematicStage.isDualTrackStudioActive(now)) {
        clearAllUltActorPoses()
      }
    }
    if (captureSlowMoBridge.isActive && !gs.paused) {
      captureSlowMoBridge.update(dt, camera instanceof THREE.PerspectiveCamera ? camera : undefined)
      basePos.current.copy(camera.position)
      look.current.copy(captureSlowMoBridge.focusTarget)
      baseQuat.current.copy(camera.quaternion)
      return
    }
    _camNormalPos.set(cx * 0.9, cy + 3.4, 9.2 + spread * 0.88)
    _camNormalLook.set(cx * 0.9, cy + 1, 0)
    const cutinCaster = !finishZoom && !isolatedStageManager.isActive && !ultCinematicStage.isDualTrackStudioActive(now) && cutin && now < cutin.until
      ? ((cutin.casterId ? fs[cutin.casterId] : null) ??
        getActiveFighterIds().map((i) => fs[i]).find((f) => f?.alive && f.character === cutin.charId) ??
        null)
      : null
    if (cutinCaster && cutin) {
      const cs = CHAR_SCALE * (CHARACTERS[cutinCaster.character]?.scale ?? 1)
      const age = Math.max(0, now - cutin.startedAt)
      const inT = THREE.MathUtils.clamp(age / 210, 0, 1)
      const easeIn = 1 - Math.pow(1 - inT, 3)
      const outT = THREE.MathUtils.clamp((now - (cutin.until - 220)) / 220, 0, 1)
      const easeOut = outT * outT * (3 - 2 * outT)
      const cutinKey = `${cutinCaster.id}:${cutin.startedAt}`
      let cachedBounds = cutinBoundsRef.current?.key === cutinKey ? cutinBoundsRef.current : null
      if (!cachedBounds || cachedBounds.tries < 2) {
        const wrap = fighterAvatarGroups[cutinCaster.id]
        const measured = wrap ? measureCutinVerticalBounds(wrap) : null
        if (measured) {
          const maxY = THREE.MathUtils.clamp(measured.maxY, cutinCaster.pos[1] + 0.25 * cs, cutinCaster.pos[1] + 2.15 * cs)
          const minY = THREE.MathUtils.clamp(measured.minY, cutinCaster.pos[1] - 1.1 * cs, cutinCaster.pos[1] + 0.1 * cs)
          cachedBounds = { key: cutinKey, minY, maxY, tries: (cachedBounds?.tries ?? 0) + 1 }
          cutinBoundsRef.current = cachedBounds
        }
      }
      const minY = cachedBounds?.minY ?? (cutinCaster.pos[1] - 0.5 * cs)
      const maxY = cachedBounds?.maxY ?? (cutinCaster.pos[1] + (cs - 1) * 0.5 + 0.78 * cs)
      const topBarFrac = Math.max(0.11, 56 / Math.max(320, size.height))
      const topSafe = topBarFrac + 0.048
      const botSafe = 0.215
      const ndcTop = 1 - 2 * topSafe
      const ndcBot = -1 + 2 * botSafe
      const span = Math.max(0.6 * cs, maxY - minY)
      const topWorldY = maxY + 0.12 * cs
      const botWorldY = span > 1.22 * cs ? minY + span * 0.28 : minY - 0.06 * cs
      const endFov = 32
      const fovIn = THREE.MathUtils.lerp(40, endFov, easeIn)
      const fov = THREE.MathUtils.lerp(fovIn, 42, easeOut)
      const reqHalfH = (topWorldY - botWorldY) / Math.max(0.5, ndcTop - ndcBot)
      const targetLookY = topWorldY - ndcTop * reqHalfH
      const endCamZ = Math.max(3.8 * cs, reqHalfH / Math.tan(THREE.MathUtils.degToRad(endFov / 2)))
      const isZhongliCutin = cutinCaster.character === 'zhongli'
      const zFallDir = (cutinCaster.facing[0] ?? 1) >= 0 ? 1 : -1
      const camZ = THREE.MathUtils.lerp(endCamZ * 1.45, isZhongliCutin ? endCamZ * 1.15 : endCamZ, easeIn)
      if (isZhongliCutin) {
        basePos.current.set(cutinCaster.pos[0] + zFallDir * 0.45 * cs, targetLookY - 0.28 * cs, camZ)
        look.current.set(cutinCaster.pos[0] - zFallDir * 0.28 * cs, targetLookY + 0.24 * cs, 0)
      } else {
        const camX = cutinCaster.pos[0] + Math.sin(age * 0.002) * 0.08
        basePos.current.set(camX, targetLookY + 0.02 * cs, camZ)
        look.current.set(cutinCaster.pos[0], targetLookY, 0)
      }
      if (easeOut > 0) {
        basePos.current.lerp(_camNormalPos, easeOut)
        look.current.lerp(_camNormalLook, easeOut)
      }
      if (camera instanceof THREE.PerspectiveCamera) {
        camera.fov = fov
        camera.updateProjectionMatrix()
      }
      camera.position.copy(basePos.current)
      camera.lookAt(look.current)
      if (isZhongliCutin) {
        _rollQuat.setFromAxisAngle(_rollAxis, -zFallDir * 0.26 * easeIn * (1 - easeOut))
        camera.quaternion.multiply(_rollQuat)
      }
      baseQuat.current.copy(camera.quaternion)
      return
    }
    // 大招運鏡：鍾離Meteor收尾或交由 ArchetypeUltimateCameraDirector 統一接管
    const zhongliHandoff = !!cutin && now >= cutin.until && cutin.charId === 'zhongli'
    let ultZoom: { x: number; y: number; ageMs: number; dist: number; dir: number; charId: CharacterId; style: ReturnType<typeof ultCamStyle> } | null = null
    if (!finishZoom && !fatalZoom && ((ultScene && ultScene.charId === 'zhongli' && now < ultScene.startedAt + 2700) || zhongliHandoff)) {
      const owner = getActiveFighterIds().map((i) => fs[i]).find((f) => f?.alive && f.character === 'zhongli')
      if (owner) {
        ultZoom = {
          x: owner.pos[0],
          y: owner.pos[1],
          ageMs: ultScene ? Math.max(0, now - ultScene.startedAt) : 0,
          dist: ultCamDist('zhongli'),
          dir: owner.facing[0] || 1,
          charId: 'zhongli',
          style: ultCamStyle('zhongli'),
        }
      }
    }

    // 1. 先計算不含震動的乾淨基準座標（basePos / look），確保震動絕不污染插值狀態或造成鏡頭震偏
    let target = _camNormalPos
    let lookTarget = _camNormalLook
    let targetFov = 42

    let directorActive = false
    let directorRoll = 0
    let handoffActive = false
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
    } else if (cinematicTransitionBridge.isCameraHandoffActive(now)) {
      const h = cinematicTransitionBridge.sampleCameraHandoff(now, _camNormalPos, _camNormalLook, 42)
      basePos.current.copy(h.pos)
      look.current.copy(h.look)
      targetFov = h.fov
      directorRoll = h.rollRad
      if (camera instanceof THREE.PerspectiveCamera) {
        camera.fov = targetFov
        camera.updateProjectionMatrix()
      }
      handoffActive = true
    } else if (ultZoom?.charId === 'zhongli') {
      const { x, y, ageMs, dir } = ultZoom
      const zFallDir = dir >= 0 ? 1 : -1
      const pullT = THREE.MathUtils.clamp(ageMs / 1350, 0, 1)
      const pullEase = pullT * pullT * (3 - 2 * pullT)
      const arc = Math.sin(pullT * Math.PI)
      const startPosX = x + zFallDir * 0.65
      const startPosY = y + 0.55
      const startPosZ = Math.min(_camNormalPos.z * 0.45, 5.2)
      const startLookX = x - zFallDir * 0.2
      const startLookY = y + 0.95
      target = _camTarget.set(
        THREE.MathUtils.lerp(startPosX, _camNormalPos.x, pullEase),
        THREE.MathUtils.lerp(startPosY, _camNormalPos.y, pullEase) + arc * 0.55,
        THREE.MathUtils.lerp(startPosZ, _camNormalPos.z, pullEase),
      )
      lookTarget = _camLookTarget.set(
        THREE.MathUtils.lerp(startLookX, _camNormalLook.x, pullEase),
        THREE.MathUtils.lerp(startLookY, _camNormalLook.y, pullEase) + arc * 1.35,
        0,
      )
      targetFov = THREE.MathUtils.lerp(28, 42, pullEase)
    } else if (liveCinActive && ultTimelineClock.casterId && ultTimelineClock.getActiveShotInfo(now, _liveShotOut)) {
      const lc = fs[ultTimelineClock.casterId]
      if (lc?.alive) {
        let minX = lc.pos[0], maxX = lc.pos[0]
        let minY = lc.pos[1], maxY = lc.pos[1]
        let vicRef = lc
        let bestDist = Infinity
        for (const fid of getActiveFighterIds()) {
          const ff = fs[fid]
          if (!ff || !ff.alive || fid === lc.id) continue
          const d = Math.hypot(ff.pos[0] - lc.pos[0], ff.pos[1] - lc.pos[1])
          if (d < bestDist) { bestDist = d; vicRef = ff }
          minX = Math.min(minX, ff.pos[0]); maxX = Math.max(maxX, ff.pos[0])
          minY = Math.min(minY, ff.pos[1]); maxY = Math.max(maxY, ff.pos[1])
        }
        _liveCamCtx.casterPos.set(lc.pos[0], lc.pos[1], 0)
        _liveCamCtx.victimPos.set(vicRef.pos[0], vicRef.pos[1], 0)
        _liveCamCtx.bboxMid.set((lc.pos[0] + vicRef.pos[0]) * 0.5, Math.max(0.8, (lc.pos[1] + vicRef.pos[1]) * 0.5 + 0.45), 0)
        _liveCamCtx.anchorOrigin.copy(_liveCamCtx.bboxMid)
        _liveCamCtx.dirSign = lc.facing[0] >= 0 ? 1 : -1
        _liveCamCtx.aspect = size.width / Math.max(1, size.height)
        _liveCamCtx.shotDurationSec = _liveShotOut.shotDurationSec
        _liveCamCtx.shotElapsedSec = _liveShotOut.shotElapsedSec
        _liveCamCtx.totalElapsedSec = _liveShotOut.totalElapsedSec
        _liveCamCtx.isFinalShot = _liveShotOut.isFinalShot
        _liveCamCtx.liveStageMode = true
        _liveCamCtx.spanX = Math.max(3.6, Math.min(18, maxX - minX + 2.4))
        _liveCamCtx.spanY = Math.max(2.2, Math.min(10, maxY - minY + 1.8))
        _liveCamCtx.hitPunch01 = runtime.hitstopMs > 0 ? 1 : 0

        const sameShot = liveLastShotIdx.current === _liveShotOut.shotIdx
        _liveCamCtx.prevAz = sameShot ? _livePrevSph.az : 0
        _liveCamCtx.prevEl = sameShot ? _livePrevSph.el : 6
        _liveCamCtx.prevDist = sameShot ? _livePrevSph.dist : 10
        _liveCamCtx.prevFov = sameShot ? _livePrevSph.fov : 42

        if (_liveShotOut.shot) {
          sampleShotCamera(_liveShotOut.shot, _liveShotOut.shotT01, _liveCamCtx, _liveCamOut)
          _livePrevSph.az = _liveCamOut.az
          _livePrevSph.el = _liveCamOut.el
          _livePrevSph.dist = _liveCamOut.dist
          _livePrevSph.fov = _liveCamOut.fov
          _liveCamOut.pos.y = Math.max(0.45, _liveCamOut.pos.y)

          if (!sameShot) {
            liveLastShotIdx.current = _liveShotOut.shotIdx
            basePos.current.copy(_liveCamOut.pos)
            look.current.copy(_liveCamOut.look)
            if (camera instanceof THREE.PerspectiveCamera) {
              camera.fov = _liveCamOut.fov
              camera.updateProjectionMatrix()
            }
          }
          target = _liveCamOut.pos
          lookTarget = _liveCamOut.look
          targetFov = _liveCamOut.fov
          directorRoll = _liveCamOut.roll
          directorActive = true

          setUltActorPose(lc.id, {
            role: 'caster',
            charId: ultTimelineClock.charId ?? lc.character,
            motion: _liveShotOut.shot.motionStyle,
            shotIdx: _liveShotOut.shotIdx,
            shotT01: _liveShotOut.shotT01,
            hitPulse01: _liveCamCtx.hitPunch01,
            hitstopFreeze: runtime.hitstopMs > 0,
            launchT01: 0,
            elapsedSec: _liveShotOut.totalElapsedSec,
          })
        }
      }
    } else if (ultimateCameraDirector.isControllingCamera || ultimateFlow.getActiveArchetype() !== null) {
      const casterId = ultimateArbiter.state.casterId ?? ultimateFlow.getActiveCasterId()
      const cF = (casterId ? fs[casterId] : null) ?? getActiveFighterIds().map((i) => fs[i]).find((f) => f?.alive && f.skill?.def.requiresUlt)
      if (cF) {
        _ultCasterSnap.position.set(cF.pos[0], cF.pos[1], 0)
        _ultCasterSnap.facingSign = cF.facing[0] >= 0 ? 1 : -1
        _ultCasterSnap.isDead = !cF.alive
        _ultVictimList.length = 0
        _ultAliveList.length = 0
        let vIdx = 0
        let aIdx = 0
        for (const fid of getActiveFighterIds()) {
          const ff = fs[fid]
          if (!ff) continue
          if (ff.alive && aIdx < _ultAlivePool.length) {
            const slot = _ultAlivePool[aIdx++]
            slot.position.set(ff.pos[0], ff.pos[1], 0)
            slot.facingSign = ff.facing[0] >= 0 ? 1 : -1
            slot.isDead = false
            _ultAliveList.push(slot)
          }
          if (
            (ultimateCameraDirector.victimIds.has(fid) || ultimateArbiter.state.capturedVictimIds.has(fid)) &&
            vIdx < _ultVictimPool.length
          ) {
            const vSlot = _ultVictimPool[vIdx++]
            vSlot.position.set(ff.pos[0], ff.pos[1], 0)
            vSlot.facingSign = ff.facing[0] >= 0 ? 1 : -1
            vSlot.isDead = !ff.alive
            _ultVictimList.push(vSlot)
          }
        }
        directorActive = ultimateFlow.updateVisualsAndCamera(
          dt,
          _ultCasterSnap,
          _ultVictimList,
          _ultAliveList,
          stage.half.x,
          _camNormalPos,
          _camNormalLook,
          (hit) => { runtime.shake = Math.max(runtime.shake, hit.shake) },
        )
        if (directorActive) {
          target = ultimateFlow.desiredCamPos
          lookTarget = ultimateFlow.desiredLookAt
          targetFov = ultimateFlow.desiredFov
          directorRoll = ultimateFlow.desiredRollRad
        }
      } else {
        ultimateFlow.terminateUltimate(false)
      }
    }

    if (!finishZoom && !handoffActive) {
      const zoomActive = !!(fatalZoom || ultZoom || directorActive)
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
    let rollAngle = directorRoll
    if (ultZoom?.charId === 'zhongli') {
      const zFallDir = ultZoom.dir >= 0 ? 1 : -1
      const pullT = THREE.MathUtils.clamp(ultZoom.ageMs / 1350, 0, 1)
      const pullEase = pullT * pullT * (3 - 2 * pullT)
      rollAngle += -zFallDir * 0.26 * (1 - pullEase)
    }
    const cinSt = ultCinematicStage.getState(now)
    if (gs.phase !== 'playing') {
      seijaFlipProgress.current = 0
    } else {
      // 鬼人正邪大招「逆符・天地有用」：動畫期間限定 180° 上下顛倒反轉，無論自然結束或提早結束皆平滑轉回正位
      const rem = cinSt ? Math.max(0, cinSt.startedAt + cinSt.durationMs - now) : 0
      const wantSeijaFlip = !!(cinSt && cinSt.charId === 'seija' && !finishZoom && rem > 420)
      if (wantSeijaFlip) {
        seijaFlipProgress.current = Math.min(1, seijaFlipProgress.current + dt / 0.38)
      } else if (seijaFlipProgress.current > 0) {
        seijaFlipProgress.current = Math.max(0, seijaFlipProgress.current - dt / 0.48)
      }
      if (seijaFlipProgress.current > 0.0001) {
        const sp = seijaFlipProgress.current
        const seijaFlip = sp * sp * (3 - 2 * sp)
        rollAngle += Math.PI * seijaFlip
      }
    }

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
