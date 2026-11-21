import { useFrame, useThree } from '@react-three/fiber'
import { ConvexHullCollider, CuboidCollider, RigidBody, interactionGroups, useRapier, type RapierRigidBody } from '@react-three/rapier'
import { Suspense, useEffect, useMemo, useRef, useState } from 'react'
import { ModelAvatar, ModelBoundary, useModelUrl } from './ModelAvatar'
import { RetroAvatar, isRetroAvatar } from './RetroAvatar'
import * as THREE from 'three'
import { CHARACTERS } from '../game/characters'
import { samWings } from '../game/tortleBridge'
import { PLATFORM_THICKNESS } from '../game/constants'
import { getPlatformPos, groundSegments, resolveStage, type PlatformDef, type SolidBlockDef, type StageTheme } from '../game/stages'
import { TETROMINOES, getReadyLines, getTetroBoard } from '../game/skills/tetroSkills'
import { TIER_COLORS, getSteveBlocks } from '../game/skills/steveBlocks'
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

function SteveBlocksView() {
  useGameStore((s) => s.ui)
  const blocks = getSteveBlocks()
  const blinkOff = Math.floor(performance.now() / 110) % 2 === 0
  return (
    <>
      {blocks.map((b) => {
        if (b.ttlMs < 1500 && blinkOff) return null
        const col = TIER_COLORS[b.tier]
        return (
          <group key={b.id} position={[b.x, b.y, 0]}>
            <mesh castShadow receiveShadow>
              <boxGeometry args={[1, 1, 1.4]} />
              <meshStandardMaterial color={col.side} roughness={0.7} />
            </mesh>
            <mesh position={[0, 0.42, 0]}>
              <boxGeometry args={[1.02, 0.18, 1.42]} />
              <meshStandardMaterial color={col.top} roughness={0.5} />
            </mesh>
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
        <ConvexHullCollider args={[verts]} friction={1.6} />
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
        <CuboidCollider args={[s.w / 2, s.h / 2, z]} position={[s.x, s.y + s.h / 2, 0]} friction={0} />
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
        return (
          <group key={`ground-${si}`}>
            <RigidBody type="fixed" colliders={false} friction={0} collisionGroups={interactionGroups(0, [1])}>
              <CuboidCollider args={[w / 2, h.y, h.z]} position={[cx, -h.y, 0]} friction={0} />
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
      <SteveBlocksView />
      <StageParticles stage={stage} />
    </group>
  )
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
    if (st.slowMo < 1 && !st.paused && !st.ultCutin && st.phase === 'playing') step(Math.min(dt, 1 / 30) * st.slowMo)
  })
  return null
}

const CHAR_SCALE = 1.4 // 角色視覺放大倍率（碰撞體不變）
const TEAM_TAG_COLORS = ['#f87171', '#60a5fa', '#facc15', '#4ade80']
function makeMarkTexture(label: string, color: string, textColor = '#ffffff') {
  const c = document.createElement('canvas'); c.width = 512; c.height = 192
  const g = c.getContext('2d')!
  // 真正的任天堂明星大亂鬥頭上 Tag：半透明深灰圓角標籤 ＋ 下方玩家色小三角形
  g.fillStyle = 'rgba(15, 23, 42, 0.8)'
  g.beginPath(); g.roundRect(16, 10, 480, 112, 22); g.fill()
  g.lineWidth = 4; g.strokeStyle = 'rgba(255, 255, 255, 0.28)'; g.stroke()
  g.fillStyle = textColor; g.font = '900 68px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'
  g.fillText(label.slice(0, 12), 256, 68, 448)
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
  const label = cpu ? `CPU` : id === mySlot ? nickname : tag
  const teamMode = useGameStore((s) => s.teamMode)
  const teamIdx = useGameStore((s) => s.teams[id])
  // 字的顏色：團體戰＝所屬隊伍的顏色，個人混戰＝玩家代表色
  const textColor = teamMode ? TEAM_TAG_COLORS[(teamIdx ?? 0) % TEAM_TAG_COLORS.length] : PLAYER_COLORS[id]
  const tex = useState(() => ({ t: null as THREE.CanvasTexture | null }))[0]
  useEffect(() => { tex.t = makeMarkTexture(label, PLAYER_COLORS[id], textColor); setV((v) => v + 1); return () => tex.t?.dispose() }, [label, id, tex, textColor])
  const [, setV] = useState(0)
  const ref = useRef<THREE.Sprite>(null)
  useFrame(() => { if (ref.current) ref.current.position.y = 1.9 * charScale + 0.1 + Math.sin(performance.now() / 300) * 0.06 })
  if (!tex.t) return null
  return (
    <sprite ref={ref} position={[0, 1.9 * charScale + 0.15, 0]} scale={[2.4, 0.9, 1]} renderOrder={10}>
      <spriteMaterial map={tex.t} transparent depthTest={false} />
    </sprite>
  )
}

const _tq = new THREE.Quaternion()
const _te = new THREE.Euler()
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
    // 面板永遠正對鏡頭（抵銷角色左右轉向）：否則角色轉身後會從背面看到面板，半透明底板跑到方塊前面蓋住
    for (const g of [nextGroup.current, matrixGroup.current]) {
      const par = g?.parent
      if (g && par) { par.getWorldQuaternion(_tq); _te.setFromQuaternion(_tq, 'YXZ'); g.rotation.y = -_te.y }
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
      <group ref={nextGroup} position={[0, 0.25, 0.95]}>
        <mesh position={[0, 0, -0.07]}>
          <planeGeometry args={[0.95, 0.7]} />
          <meshBasicMaterial color="#090d16" transparent opacity={0.6} side={THREE.DoubleSide} />
        </mesh>
        {[0, 1, 2, 3].map((i) => (
          <mesh key={i} ref={(el) => { if (el) nextRefs.current[i] = el }}>
            <boxGeometry args={[0.19, 0.19, 0.08]} />
            <meshBasicMaterial ref={(el) => { if (el) nextMats.current[i] = el }} />
          </mesh>
        ))}
      </group>
      {/* 懸浮於角色後上方的 4×6 迷你俄羅斯方塊矩陣（固定朝向鏡頭） */}
      <group ref={matrixGroup} position={[0, 1.05, -0.65]} scale={[0.75, 0.75, 0.75]}>
        <mesh position={[0, 0, -0.07]}>
          <planeGeometry args={[0.92, 1.32]} />
          <meshBasicMaterial color="#090d16" transparent opacity={0.75} side={THREE.DoubleSide} />
        </mesh>
        <mesh position={[0, 0, -0.08]}>
          <planeGeometry args={[0.98, 1.38]} />
          <meshBasicMaterial ref={frameMat} color="#00f0f0" transparent opacity={0.5} side={THREE.DoubleSide} />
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
    const f = useGameStore.getState().fighters[id]
    if (!group.current || !mat.current) return
    group.current.visible = f.alive
    const modelShown = !!modelUrl && readyUrl.current === modelUrl
    const isTetro = f.character === 'tetro' && !modelShown
    const isRetro = isRetroAvatar(f.character) && !modelShown
    if (body.current) {
      body.current.visible = !modelShown && !isTetro && !isRetro
      body.current.rotation.x = f.fsm === 'DODGE' ? (f.stateMs / 340) * Math.PI * 2 : 0
    }
    if (nose.current) nose.current.visible = !modelShown && !isTetro && !isRetro
    group.current.rotation.y = f.facing[0] >= 0 ? Math.PI / 2 : -Math.PI / 2
    const flash = f.flashMs > 0
    const base = new THREE.Color(tint)
    mat.current.color.copy(flash ? new THREE.Color('#ffffff') : base)
    mat.current.emissive.copy(base).multiplyScalar(f.fsm === 'ATTACK_ACTIVE' ? 0.9 : f.fsm === 'HITSTUN' ? 0.5 : 0.12)
    mat.current.opacity = f.invulnMs > 0 && Math.floor(performance.now() / 80) % 2 === 0 ? 0.45 : 1
    mat.current.transparent = true
    const squash = f.fsm === 'ATTACK_STARTUP' ? 0.85 : f.fsm === 'SHIELD' ? 0.88 : 1
    const cs = CHAR_SCALE * (CHARACTERS[f.character]?.scale ?? 1)
    group.current.scale.set(cs, cs * squash, cs)
    const jitter = runtime.hitstopMs > 0 && f.fsm === 'HITSTUN' ? (Math.random() - 0.5) * 0.22 : 0
    group.current.position.set(jitter, (cs - 1) * 0.5, 0) // 腳底維持貼地，受擊頓幀時震顫
    if (aura.current) {
      aura.current.visible = f.ultReady
      aura.current.scale.setScalar(1.35 + 0.12 * Math.sin(performance.now() / 120))
      ;(aura.current.material as THREE.MeshBasicMaterial).color.setHSL((performance.now() / 1500) % 1, 1, 0.6)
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
      const showWings = (f.character === 'samura' && m?.kind === 'awaken' && m.activeMs > 0) || (samWings[id] ?? 0) > 0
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
      const r = f.skill?.chargeRatio ?? 0
      orb.current.visible = !!f.skill && f.skill.def.charge !== undefined && !f.skill.def.charge.hidden && f.skill.phase === 'startup' && !f.skill.released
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
  const [alive, setAlive] = useState(true)
  useFrame(() => { const a = useGameStore.getState().fighters[id].alive; if (a !== alive) setAlive(a) })
  return alive ? <PlayerMarker id={id} /> : null
}

function Fighter({ id }: { id: FighterId }) {
  const idx = ALL_FIGHTER_IDS.indexOf(id)
  const initX = idx === 0 ? -4 : idx === 1 ? 4 : -6 + idx * 1.7
  return (
    <RigidBody
      ref={(rb: RapierRigidBody | null) => {
        runtime.bodies[id] = rb
        if (rb) runtime.handles.set(rb.handle, id)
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

/** 自動取景的側視攝影機（2.5D） */
export function CameraRig() {
  const { camera } = useThree()
  const look = useRef(new THREE.Vector3(0, 2, 0))
  const stageId = useGameStore((s) => s.stageId)
  const stageForm = useGameStore((s) => s.stageForm)
  const stage = resolveStage(stageId, stageForm)

  useFrame((_, dt) => {
    const fs = useGameStore.getState().fighters
    const pts = getActiveFighterIds().map((i) => fs[i]).filter((f) => f?.alive).map((f) => f.pos)
    let cx = 0, cy = 2, spread = 8
    if (pts.length) {
      const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1])
      cx = (Math.min(...xs) + Math.max(...xs)) / 2
      cy = (Math.min(...ys) + Math.max(...ys)) / 2
      spread = Math.max(8, Math.max(...xs) - Math.min(...xs) + 6, (Math.max(...ys) - Math.min(...ys)) * 1.6 + 6)
      spread = Math.min(spread, 38) // 鏡頭最多拉到這麼遠：支援廣闊三島舞台構圖，同時看清場上角色
    }
    const boundX = stage.half.x + 2
    cx = THREE.MathUtils.clamp(cx, -boundX, boundX)
    cy = THREE.MathUtils.clamp(cy, -2, 13)
    const k = 1 - Math.pow(0.02, dt)
    const sh = runtime.shake
    const fatal = useGameStore.getState().fatalFlash
    const finish = useGameStore.getState().gameFinish
    const finishZoom = finish && performance.now() < finish.until
    const fatalZoom = fatal && performance.now() < fatal.until
    // 大招運鏡：依角色流派分三段動態運鏡與視角縮放（FOV punch），結束時平滑銜接回全域構圖
    const now = performance.now()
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

    const normalPos = new THREE.Vector3(cx * 0.9 + (Math.random() - 0.5) * sh, cy + 4 + (Math.random() - 0.5) * sh, 12 + spread * 1.05)
    const normalLook = new THREE.Vector3(cx * 0.9, cy + 1, 0)
    let target = normalPos
    let lookTarget = normalLook
    let targetFov = 45

    if (finishZoom || fatalZoom) {
      const zt = (finishZoom ? finish : fatal)!
      target = new THREE.Vector3(zt.x + (Math.random() - 0.5) * sh, zt.y + 0.65 + (Math.random() - 0.5) * sh, finishZoom ? 9.2 : 10.2)
      lookTarget = new THREE.Vector3(zt.x, zt.y + 0.35, 0)
      targetFov = 38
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

      const jx = (Math.random() - 0.5) * sh
      const jy = (Math.random() - 0.5) * sh
      target = new THREE.Vector3(camX + jx, camY + jy, camZ).lerp(normalPos, outT)
      lookTarget = new THREE.Vector3(lookX, lookY, 0).lerp(normalLook, outT)
      targetFov = THREE.MathUtils.lerp(ultFov, 45, outT)
    }

    const zoomActive = !!(finishZoom || fatalZoom || ultZoom)
    camera.position.lerp(target, zoomActive ? Math.min(1, k * 2.5) : k)
    look.current.lerp(lookTarget, zoomActive ? Math.min(1, k * 2.5) : k)
    if (camera instanceof THREE.PerspectiveCamera && Math.abs(camera.fov - targetFov) > 0.02) {
      camera.fov = THREE.MathUtils.lerp(camera.fov, targetFov, Math.min(1, k * 2.2))
      camera.updateProjectionMatrix()
    }
    camera.lookAt(look.current)
  })
  return null
}
