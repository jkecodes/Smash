import { createPortal, useFrame, useThree } from '@react-three/fiber'
import { useEffect, useMemo, useRef, type ReactNode } from 'react'
import * as THREE from 'three'
import { cinematicTransitionBridge } from '../game/ai/CharacterCameraChoreography'
import { CinematicBloomComposer } from '../game/ai/CinematicBloomComposer'
import { cinematicDualActorAnimator } from '../game/ai/CinematicDualActorAnimator'
import { EpicCinematicBackdrop } from '../game/ai/EpicCinematicBackdrop'
import { isolatedStageManager } from '../game/ai/IsolatedCinematicStageManager'
import { SlashRibbonAfterimagePool } from '../game/ai/SlashRibbonAfterimagePool'
import { playCharUltSfx } from '../game/ai/UltimateAudioSynthesizer'
import { runtime } from '../game/runtime'
import { MalevolentShrine3D } from './MalevolentShrine3D'
import { resolveStage } from '../game/stages'
import { getActiveFighterIds, useGameStore } from '../game/store'
import type { CharacterId, FighterId } from '../game/types'
import {
  ultCinematicStage,
  type CharStageCenterShape,
  type CharStageFloorStyle,
  type CharStageSurroundKind,
  type UltCinematicThemeKey,
  type UltSpectacleKind,
} from '../game/ultCinematicStage'
import { fighterVisualGroups } from './World'

const IS_MOBILE = typeof window !== 'undefined' && (
  window.matchMedia?.('(pointer: coarse)').matches ||
  window.innerWidth < 900 ||
  (navigator.maxTouchPoints ?? 0) > 0
)
const INST_COUNT = IS_MOBILE ? 64 : 140
const SURROUND_POOL_MAX = 12
const HERD_COUNT = 36
const DUST_COUNT = 18
const DRONE_COUNT = 44

const _dummy = new THREE.Object3D()
const _col = new THREE.Color()
const _colSec = new THREE.Color()
const _colAcc = new THREE.Color()
const _lightCol = new THREE.Color()
const _handoffPos = new THREE.Vector3()
const _handoffLook = new THREE.Vector3()
const _pulsePos = new THREE.Vector3()
const _pulseCol = new THREE.Color()
const _actorEntries: Array<{ id: FighterId; meshRoot: THREE.Object3D }> = []

export const combatEffectsGroupRef: { current: THREE.Group | null } = { current: null }

/**
 * 包裹主場景的投射物、召喚物、斬擊與爆光圖層：
 * 一進入 FULL_SWAP 獨立雙場景大招，立即整組轉掛進 `isolatedStageManager.cinematicScene`，
 * 讓所有刀氣、光柱、鍾離隕石與爆炸特效精準疊合在客製化大招舞台中而不被主場地遺漏。
 */
export function CombatEffectsTransferGroup({ children }: { children: ReactNode }) {
  const groupRef = useRef<THREE.Group>(null)

  useEffect(() => {
    const el = groupRef.current
    combatEffectsGroupRef.current = el
    return () => {
      if (combatEffectsGroupRef.current === el) combatEffectsGroupRef.current = null
      isolatedStageManager.releaseEffectsGroup(el)
    }
  }, [])

  return <group ref={groupRef}>{children}</group>
}

interface ParticleSeed {
  x: number
  y: number
  z: number
  ang: number
  rad: number
  spd: number
  phase: number
  scale: number
}

const SEEDS: ParticleSeed[] = Array.from({ length: INST_COUNT }, (_, i) => {
  const s1 = Math.sin(i * 12.9898) * 43758.5453
  const r1 = s1 - Math.floor(s1)
  const s2 = Math.sin(i * 78.233 + 1.7) * 24634.6345
  const r2 = s2 - Math.floor(s2)
  const s3 = Math.sin(i * 45.164 + 3.1) * 19531.231
  const r3 = s3 - Math.floor(s3)
  return {
    x: (r1 - 0.5) * 32,
    y: -3 + r2 * 18,
    z: r3 < 0.72 ? -18 + r3 * 13 : 2 + (r3 - 0.72) * 14,
    ang: r1 * Math.PI * 2,
    rad: 4.5 + r2 * 16,
    spd: 0.6 + r3 * 1.4,
    phase: r2 * Math.PI * 2,
    scale: 0.14 + r3 * 0.24,
  }
})

/**
 * 雙場景渲染切換控制器（DualSceneRenderController）：
 * 使用 R3F `useFrame(..., 1)` 接管最終繪製順序：
 * 1. 特寫結束瞬間立即將角色與戰鬥特效群組轉掛進獨立的 `isolatedStageManager.cinematicScene`（零主舞台重疊）
 * 2. 依大招模式選擇 `CinematicDualActorAnimator.DUAL_TRACK`（雙軌浮空受擊＋閃白抖動）或 `LIVE_ACCENT`（自由閃避混戰＋專屬運鏡微偏）
 * 3. 結束瞬間立即還原所有模型、特效父節點與材質發光，確保主舞台與擊飛收尾毫無穿幫。
 */
export function DualSceneRenderController() {
  const { gl, scene, camera, size } = useThree()
  const precompiled = useRef(false)
  const lastAnchorRef = useRef<{ charId: CharacterId; anchorX: number; anchorY: number } | null>(null)
  const backdropRef = useRef<EpicCinematicBackdrop | null>(null)
  const slashPoolRef = useRef<SlashRibbonAfterimagePool | null>(null)
  const bloomComposerRef = useRef<CinematicBloomComposer | null>(null)
  const lastPulseSeqRef = useRef(0)

  useEffect(() => {
    const backdrop = new EpicCinematicBackdrop()
    backdrop.group.visible = false
    isolatedStageManager.cinematicScene.add(backdrop.group)
    backdropRef.current = backdrop

    const slashPool = new SlashRibbonAfterimagePool(isolatedStageManager.cinematicScene)
    slashPoolRef.current = slashPool

    const composer = new CinematicBloomComposer(
      gl,
      isolatedStageManager.cinematicScene,
      isolatedStageManager.cinematicCamera,
      Math.max(2, size.width),
      Math.max(2, size.height),
    )
    bloomComposerRef.current = composer

    return () => {
      cinematicTransitionBridge.reset()
      cinematicDualActorAnimator.stop()
      isolatedStageManager.exitCinematicStage()
      isolatedStageManager.cinematicScene.remove(backdrop.group)
      backdrop.dispose()
      backdropRef.current = null
      slashPool.dispose()
      slashPoolRef.current = null
      composer.dispose()
      bloomComposerRef.current = null
    }
  }, [gl])

  useFrame((_, delta) => {
    if (!precompiled.current) {
      precompiled.current = true
      gl.compile(isolatedStageManager.cinematicScene, isolatedStageManager.cinematicCamera)
    }

    const now = performance.now()
    const gs = useGameStore.getState()
    const cutin = gs.ultCutin
    const inPortraitCutin = !!cutin && now < cutin.until
    const st = ultCinematicStage.getState(now)
    const shouldSwap = !inPortraitCutin && ultCinematicStage.isDualTrackStudioActive(now)

    const backdrop = backdropRef.current
    const slashPool = slashPoolRef.current
    const composer = bloomComposerRef.current
    if (composer) composer.onResize(size.width, size.height)

    if (shouldSwap && st && !isolatedStageManager.isActive) {
      _actorEntries.length = 0
      if (st.casterId) {
        const cm = fighterVisualGroups[st.casterId]
        if (cm) _actorEntries.push({ id: st.casterId, meshRoot: cm })
      }
      for (let i = 0; i < st.victimIds.length; i++) {
        const vid = st.victimIds[i]
        if (vid === st.casterId) continue
        const vm = fighterVisualGroups[vid]
        if (vm) _actorEntries.push({ id: vid, meshRoot: vm })
      }

      if (_actorEntries.length > 0) {
        const stage = resolveStage(gs.stageId, gs.stageForm)
        _lightCol.set(st.uniqueSpec.primaryColor)
        isolatedStageManager.enterCinematicStage(
          _actorEntries,
          {
            backdropHex: st.uniqueSpec.backdropHex,
            lightHex: _lightCol.getHex(),
            fogHex: st.uniqueSpec.fogHex,
            showFloorGuide: false,
            stageHalfX: stage.half.x,
            hideHud: true,
          },
          null,
        )

        lastAnchorRef.current = { charId: st.charId, anchorX: st.anchorX, anchorY: st.anchorY }
        lastPulseSeqRef.current = cinematicDualActorAnimator.latestSlashPulse.seq
        backdrop?.reset()
        slashPool?.clearAll()
        composer?.applyStudioExposure(isolatedStageManager.cinematicScene)

        const facingSign: 1 | -1 =
          st.casterId && gs.fighters[st.casterId]?.facing[0] !== undefined
            ? (gs.fighters[st.casterId]!.facing[0] >= 0 ? 1 : -1)
            : 1

        if (st.useDualTrack && st.casterId && st.victimIds.length > 0) {
          cinematicDualActorAnimator.startDualTrack(st.charId, st.casterId, st.victimIds, facingSign)
        } else if (st.casterId) {
          cinematicDualActorAnimator.startLiveAccent(st.charId, st.casterId, facingSign)
        }

        cinematicTransitionBridge.triggerEntry(st.charId, now)
      }
    } else if ((!shouldSwap || !st) && isolatedStageManager.isActive) {
      const last = lastAnchorRef.current
      const inFatal = !!(gs.fatalFlash && now < gs.fatalFlash.until)
      if (last && !gs.gameFinish && !inFatal) {
        const cinCam = isolatedStageManager.cinematicCamera
        const stage = resolveStage(gs.stageId, gs.stageForm)
        const aliveList = getActiveFighterIds().map((i) => gs.fighters[i]).filter((f) => f?.alive)
        let sumX = 0
        let sumY = 0
        for (let i = 0; i < aliveList.length; i++) {
          sumX += aliveList[i]!.pos[0]
          sumY += aliveList[i]!.pos[1]
        }
        const safeMx = aliveList.length > 0
          ? THREE.MathUtils.clamp(sumX / aliveList.length, -stage.half.x, stage.half.x)
          : THREE.MathUtils.clamp(last.anchorX, -stage.half.x, stage.half.x)
        const safeMy = aliveList.length > 0
          ? THREE.MathUtils.clamp(sumY / aliveList.length + 1.2, 0.8, 8)
          : THREE.MathUtils.clamp(last.anchorY + 1.2, 0.8, 8)
        const safeZ = Math.max(10.5, cinCam.position.z + 3.5)
        _handoffPos.set(safeMx, safeMy + 1.2, safeZ)
        _handoffLook.set(safeMx, safeMy, 0)

        cinematicTransitionBridge.triggerReturn(last.charId, _handoffPos, _handoffLook, 40, 0, now)

        camera.position.copy(_handoffPos)
        camera.lookAt(_handoffLook)
        const persp = camera as THREE.PerspectiveCamera
        if (typeof persp.fov === 'number' && Math.abs(persp.fov - 40) > 0.05) {
          persp.fov = 40
          persp.updateProjectionMatrix()
        }
      }
      lastAnchorRef.current = null
      if (backdrop) backdrop.group.visible = false
      backdrop?.reset()
      slashPool?.clearAll()
      composer?.restoreMainExposure()
      composer?.setBloomIntensity(0.38, 0.98)
      cinematicDualActorAnimator.stop()
      isolatedStageManager.exitCinematicStage()
    }

    if (isolatedStageManager.isActive && st) {
      isolatedStageManager.onResize(size.width / Math.max(1, size.height))
      const cinCam = isolatedStageManager.cinematicCamera

      if (cinematicDualActorAnimator.currentMode === 'DUAL_TRACK') {
        isolatedStageManager.syncEffectsOffset(st.anchorX, st.anchorY)
        cinematicDualActorAnimator.updateDualTrack(
          delta,
          (impact) => {
            runtime.shake = Math.max(runtime.shake, impact.screenShake)
          },
          () => {
            ultCinematicStage.exit()
          },
        )
      } else {
        const fs = gs.fighters
        isolatedStageManager.syncActorWorldOffset(
          (fid) => {
            const fp = fs[fid]?.pos
            return fp ? [fp[0], fp[1]] : null
          },
          st.anchorX,
          st.anchorY,
        )

        cinCam.position.set(
          camera.position.x - st.anchorX,
          camera.position.y - st.anchorY + 1.15,
          camera.position.z,
        )
        cinCam.quaternion.copy(camera.quaternion)
        const persp = camera as THREE.PerspectiveCamera
        if (typeof persp.fov === 'number' && Math.abs(cinCam.fov - persp.fov) > 0.05) {
          cinCam.fov = persp.fov
          cinCam.updateProjectionMatrix()
        }
        cinematicDualActorAnimator.updateLiveAccent(delta, cinCam, ultCinematicStage.getProgress(now))
      }

      if (backdrop && slashPool) {
        backdrop.group.visible = true
        const pulse = cinematicDualActorAnimator.latestSlashPulse
        if (pulse.seq !== lastPulseSeqRef.current) {
          lastPulseSeqRef.current = pulse.seq
          playCharUltSfx(st.charId, pulse.isFinisher ? 'finisher' : 'hit')
          _pulsePos.set(pulse.x, pulse.y, pulse.z)
          _pulseCol.set(st.uniqueSpec.primaryColor)
          backdrop.triggerSlashHitFlare(_pulsePos, pulse.isFinisher, _pulseCol.getHex())
          slashPool.spawnSlashAfterimage(
            _pulsePos,
            pulse.angleRad,
            pulse.isFinisher ? 2.1 : 1.45,
            pulse.isFinisher ? 0.3 : 0.22,
            0.42 + _pulseCol.r * 1.32,
            0.42 + _pulseCol.g * 1.32,
            0.42 + _pulseCol.b * 1.32,
          )
          if (pulse.isFinisher) {
            composer?.setBloomIntensity(0.46, 0.95)
          }
        }
        backdrop.update(delta, isolatedStageManager.cinematicScene, st.uniqueSpec.backdropHex)
        slashPool.update(delta)
      }
    }

    if (composer) {
      composer.render(isolatedStageManager.isActive, scene, camera)
    } else {
      isolatedStageManager.renderFrame(gl, scene, camera)
    }
  }, 1)

  return null
}

function tintGroupChildren(group: THREE.Group | null, c1: THREE.Color, c2: THREE.Color, c3: THREE.Color, fade: number) {
  if (!group) return
  let idx = 0
  for (let i = 0; i < group.children.length; i++) {
    const ch = group.children[i] as THREE.Mesh
    const mat = ch.material as THREE.MeshBasicMaterial | undefined
    if (mat?.color) {
      mat.color.copy(idx % 3 === 0 ? c1 : idx % 3 === 1 ? c2 : c3)
      if (mat.transparent) mat.opacity = Math.min(0.88, Math.max(0.25, fade * 0.78))
      idx++
    }
  }
}

/**
 * 獨立 3D 大招演出舞台內容（透過 createPortal 直接掛載於 isolatedStageManager.cinematicScene 原點）：
 * 結合 14 種原作主題中央場景 ＋ 156 名角色零重複程序化舞台建築池，
 * 全數物件在掛載時一次性預先建立，於 `useFrame` 中零記憶體配置切換顯示與配色。
 */
export function UltCinematicStage3D() {
  const root = useRef<THREE.Group>(null)
  const warmFrames = useRef(0)

  const themeRefs = useRef<Partial<Record<UltCinematicThemeKey, THREE.Group | null>>>({})
  const centerRefs = useRef<Partial<Record<CharStageCenterShape, THREE.Group | null>>>({})
  const surroundRefs = useRef<Partial<Record<CharStageSurroundKind, THREE.Group | null>>>({})
  const floorRefs = useRef<Partial<Record<CharStageFloorStyle, THREE.Group | null>>>({})
  const orbitRibbonRef = useRef<THREE.Group>(null)
  const uniqueLayerRef = useRef<THREE.Group>(null)

  const instRef = useRef<THREE.InstancedMesh>(null)
  const floorGridRef = useRef<THREE.Mesh>(null)
  const skyDomeRef = useRef<THREE.Mesh>(null)

  const gojoRingOuter = useRef<THREE.Mesh>(null)
  const gojoRingInner = useRef<THREE.Mesh>(null)
  const sukunaSlashes = useRef<THREE.Group>(null)
  const steveTnts = useRef<THREE.Group>(null)
  const steveFlash = useRef<THREE.Mesh>(null)
  const acheronRing = useRef<THREE.Mesh>(null)
  const acheronSlashes = useRef<THREE.Group>(null)
  const raidenHalo = useRef<THREE.Group>(null)
  const chihiroFishes = useRef<THREE.Group>(null)
  const slashGenericGrp = useRef<THREE.Group>(null)
  const idolEqGrp = useRef<THREE.Group>(null)
  const zhongliSigil = useRef<THREE.Group>(null)
  const fireflyWings = useRef<THREE.Group>(null)
  const orbitalRings = useRef<THREE.Group>(null)
  const umaStripes = useRef<THREE.Group>(null)
  const highwayDashes = useRef<THREE.Group>(null)
  const domainMonoliths = useRef<THREE.Group>(null)

  // 8 大零配置客製化演出群組（彩虹大軍踩踏／16影分身／無人機蜂群／巨人踏碎／黑洞漩渦／暴走列車／魔術封印箱／交響音浪碎裂）
  const spectacleRefs = useRef<Partial<Record<UltSpectacleKind, THREE.Group | null>>>({})
  const spectacleRootRef = useRef<THREE.Group>(null)
  const herdInstRef = useRef<THREE.InstancedMesh>(null)
  const dustInstRef = useRef<THREE.InstancedMesh>(null)
  const herdBossRef = useRef<THREE.Mesh>(null)
  const shadowClonesRef = useRef<THREE.Group>(null)
  const droneInstRef = useRef<THREE.InstancedMesh>(null)
  const droneCoreRef = useRef<THREE.Mesh>(null)
  const stompRingsRef = useRef<THREE.Group>(null)
  const vortexDebrisRef = useRef<THREE.Group>(null)
  const ghostTrainRef = useRef<THREE.Group>(null)
  const magBoxRef = useRef<THREE.Group>(null)
  const magBladesRef = useRef<THREE.Group>(null)
  const symphEqRef = useRef<THREE.Group>(null)
  const symphShardsRef = useRef<THREE.Group>(null)

  const particleGeom = useMemo(() => new THREE.BoxGeometry(0.32, 0.32, 0.32), [])
  const herdGeom = useMemo(() => new THREE.CapsuleGeometry(0.38, 0.42, 4, 8), [])
  const dustGeom = useMemo(() => new THREE.SphereGeometry(0.45, 8, 6), [])
  const droneGeom = useMemo(() => new THREE.OctahedronGeometry(0.35, 0), [])
  useEffect(() => () => {
    particleGeom.dispose()
    herdGeom.dispose()
    dustGeom.dispose()
    droneGeom.dispose()
  }, [particleGeom, herdGeom, dustGeom, droneGeom])

  useFrame((state) => {
    const r = root.current
    if (!r) return
    const now = performance.now()
    const st = ultCinematicStage.getState(now)

    if (!st && warmFrames.current < 2) {
      warmFrames.current += 1
      r.visible = true
      r.scale.setScalar(0.0001)
      for (const k of Object.keys(themeRefs.current) as UltCinematicThemeKey[]) {
        const g = themeRefs.current[k]
        if (g) g.visible = true
      }
      if (uniqueLayerRef.current) uniqueLayerRef.current.visible = true
      if (spectacleRootRef.current) spectacleRootRef.current.visible = true
      return
    }

    if (!st || st.stageMode !== 'FULL_SWAP') {
      r.visible = false
      return
    }

    r.visible = true
    r.scale.setScalar(1)
    r.position.set(0, 0, 0)

    const prof = st.profile
    const us = st.uniqueSpec
    const age = Math.max(0, now - st.startedAt)
    const sec = age * 0.001
    const fadeIn = Math.min(1, age / 200)
    const fadeOut = st.exitingAt
      ? Math.max(0, 1 - (now - st.exitingAt) / 360)
      : Math.min(1, Math.max(0, (st.durationMs - age) / 320))
    const fade = Math.min(fadeIn, fadeOut)

    _col.set(us.primaryColor)
    _colSec.set(us.secondaryColor)
    _colAcc.set(us.accentColor)

    for (const k of Object.keys(themeRefs.current) as UltCinematicThemeKey[]) {
      const g = themeRefs.current[k]
      if (g) g.visible = k === prof.themeKey
    }

    if (floorGridRef.current) {
      const m = floorGridRef.current.material as THREE.MeshBasicMaterial
      m.color.copy(_col)
      m.opacity = 0.24 * fade
    }
    if (skyDomeRef.current) {
      const sm = skyDomeRef.current.material as THREE.MeshBasicMaterial
      sm.color.setHex(us.backdropHex)
      sm.opacity = Math.min(1, fade * 1.15)
    }

    // 專屬 156 角色零重複程序化建築層（每個人不同中央雕塑、環形列柱、地面法陣、天空光環）
    if (uniqueLayerRef.current) {
      uniqueLayerRef.current.visible = true

      for (const shape of Object.keys(centerRefs.current) as CharStageCenterShape[]) {
        const cg = centerRefs.current[shape]
        if (!cg) continue
        const showCenter = !us.isSoloCanonTheme && shape === us.centerShape
        cg.visible = showCenter
        if (showCenter) {
          cg.scale.setScalar(us.centerScale * (1 + 0.04 * Math.sin(sec * 3.5)))
          cg.rotation.z = sec * us.centerSpinSpeed
          cg.rotation.y = Math.sin(sec * 0.7) * 0.22
          tintGroupChildren(cg, _col, _colSec, _colAcc, fade)
        }
      }

      for (const skind of Object.keys(surroundRefs.current) as CharStageSurroundKind[]) {
        const sg = surroundRefs.current[skind]
        if (!sg) continue
        const showS = skind === us.surroundKind
        sg.visible = showS
        if (showS) {
          const cnt = Math.min(SURROUND_POOL_MAX, us.surroundCount)
          const hScale = us.surroundHeight / 4.5
          for (let i = 0; i < sg.children.length; i++) {
            const child = sg.children[i] as THREE.Mesh
            if (i >= cnt) {
              child.visible = false
              continue
            }
            child.visible = true
            const baseAng = (i / cnt) * Math.PI * 2 + sec * 0.14
            const px = Math.cos(baseAng) * us.surroundRadius
            const pz = Math.sin(baseAng) * us.surroundRadius - 4.5
            const py = skind === 'floating_cubes' ? 2.8 + Math.sin(sec * 2.4 + i) * 0.65 : us.surroundHeight * 0.45
            child.position.set(px, py, pz)
            child.rotation.set(us.surroundTilt * 0.45, -baseAng, us.surroundTilt * Math.cos(baseAng))
            child.scale.set(1, hScale, 1)
            const mat = child.material as THREE.MeshBasicMaterial | undefined
            if (mat?.color) {
              mat.color.copy(i % 3 === 0 ? _col : i % 3 === 1 ? _colSec : _colAcc)
              if (mat.transparent) mat.opacity = 0.74 * fade
            }
          }
        }
      }

      for (const fstyle of Object.keys(floorRefs.current) as CharStageFloorStyle[]) {
        const fg = floorRefs.current[fstyle]
        if (!fg) continue
        const showF = fstyle === us.floorStyle
        fg.visible = showF
        if (showF) {
          fg.rotation.y = sec * (fstyle === 'runway_lanes' ? 0 : 0.28)
          const polyScale = 0.85 + (us.floorSides % 5) * 0.08
          fg.scale.set(polyScale, 1, polyScale)
          tintGroupChildren(fg, _col, _colSec, _colAcc, fade)
        }
      }

      if (orbitRibbonRef.current) {
        orbitRibbonRef.current.rotation.set(us.orbitTilt, sec * 0.32, us.orbitTilt * 0.6)
        for (let i = 0; i < orbitRibbonRef.current.children.length; i++) {
          const ring = orbitRibbonRef.current.children[i] as THREE.Mesh
          ring.visible = i < us.ribbonTurns
          ring.rotation.z = sec * (0.4 + i * 0.25) * (i % 2 === 0 ? 1 : -1)
          const mat = ring.material as THREE.MeshBasicMaterial | undefined
          if (mat?.color) {
            mat.color.copy(i % 2 === 0 ? _colAcc : _colSec)
            mat.opacity = 0.65 * fade
          }
        }
      }
    }

    switch (prof.themeKey) {
      case 'gojo_void': {
        if (gojoRingOuter.current) gojoRingOuter.current.rotation.z = sec * 0.65
        if (gojoRingInner.current) {
          gojoRingInner.current.rotation.z = -sec * 1.15
          gojoRingInner.current.scale.setScalar(1 + 0.06 * Math.sin(sec * 5))
        }
        break
      }
      case 'sukuna_shrine': {
        if (sukunaSlashes.current) {
          sukunaSlashes.current.children.forEach((c, idx) => {
            const pulse = Math.sin(sec * 18 + idx * 1.7)
            c.visible = pulse > -0.15
            c.scale.x = 0.8 + 0.35 * Math.abs(pulse)
          })
        }
        break
      }
      case 'steve_boom': {
        if (steveTnts.current) {
          const blink = Math.floor(sec * 8) % 2 === 0
          steveTnts.current.children.forEach((c, idx) => {
            const sc = 1 + 0.14 * Math.abs(Math.sin(sec * 9 + idx))
            c.scale.setScalar(sc)
            const mat = (c as THREE.Mesh).material as THREE.MeshBasicMaterial
            if (mat) mat.color.set(blink ? '#ffffff' : '#ef4444')
          })
        }
        if (steveFlash.current) {
          const blast = age > st.durationMs - 650
          steveFlash.current.visible = blast
          if (blast) {
            const bt = Math.min(1, (age - (st.durationMs - 650)) / 420)
            steveFlash.current.scale.setScalar(1 + bt * 12)
            ;(steveFlash.current.material as THREE.MeshBasicMaterial).opacity = (1 - bt) * 0.85
          }
        }
        break
      }
      case 'acheron_nihility': {
        if (acheronRing.current) {
          acheronRing.current.rotation.z = sec * 0.9
          acheronRing.current.scale.setScalar(1 + 0.08 * Math.sin(sec * 6))
        }
        if (acheronSlashes.current) {
          acheronSlashes.current.children.forEach((c, i) => {
            c.visible = ((Math.floor(sec * 14) + i) % 3) !== 0
          })
        }
        break
      }
      case 'raiden_euthymia': {
        if (raidenHalo.current) {
          raidenHalo.current.rotation.z = sec * 0.55
          raidenHalo.current.scale.setScalar(1 + 0.05 * Math.sin(sec * 4))
        }
        break
      }
      case 'chihiro_enten': {
        if (chihiroFishes.current) chihiroFishes.current.rotation.z = sec * 1.45
        tintGroupChildren(chihiroFishes.current, _col, _colSec, _colAcc, fade)
        break
      }
      case 'slash_generic': {
        if (slashGenericGrp.current) {
          slashGenericGrp.current.rotation.z = Math.sin(sec * 2.2) * 0.14
          slashGenericGrp.current.children.forEach((c, i) => {
            c.visible = Math.sin(sec * 20 + i * 2.1) > -0.25
          })
          tintGroupChildren(slashGenericGrp.current, _col, _colSec, _colAcc, fade)
        }
        break
      }
      case 'idol_stage': {
        if (idolEqGrp.current) {
          idolEqGrp.current.children.forEach((c, i) => {
            c.scale.y = 0.6 + 1.15 * Math.abs(Math.sin(sec * 7.5 + i * 0.7))
          })
          tintGroupChildren(idolEqGrp.current, _col, _colSec, _colAcc, fade)
        }
        break
      }
      case 'zhongli_meteor': {
        if (zhongliSigil.current) {
          zhongliSigil.current.rotation.z = sec * 0.8
          zhongliSigil.current.children.forEach((c, i) => {
            c.rotation.z = (i % 2 ? -1 : 1) * sec * (0.6 + i * 0.35)
          })
        }
        break
      }
      case 'firefly_sam': {
        if (fireflyWings.current) {
          const flap = Math.sin(sec * 8.5) * 0.12
          fireflyWings.current.scale.set(1 + flap * 0.5, 1 - flap * 0.3, 1)
        }
        break
      }
      case 'orbital_space': {
        if (orbitalRings.current) {
          orbitalRings.current.children.forEach((c, i) => {
            c.rotation.z = sec * (0.45 + i * 0.35) * (i % 2 ? -1 : 1)
          })
          tintGroupChildren(orbitalRings.current, _col, _colSec, _colAcc, fade)
        }
        break
      }
      case 'uma_turf': {
        if (umaStripes.current) {
          const scroll = (sec * 18) % 6
          umaStripes.current.children.forEach((c, i) => {
            c.position.x = -24 + ((i * 6 - scroll + 36) % 48)
          })
          tintGroupChildren(umaStripes.current, _col, _colSec, _colAcc, fade)
        }
        break
      }
      case 'neon_highway': {
        if (highwayDashes.current) {
          const scroll = (sec * 26) % 6
          highwayDashes.current.children.forEach((c, i) => {
            c.position.x = -24 + ((i * 6 - scroll + 36) % 48)
          })
          tintGroupChildren(highwayDashes.current, _col, _colSec, _colAcc, fade)
        }
        break
      }
      case 'domain_generic': {
        if (domainMonoliths.current) {
          domainMonoliths.current.rotation.y = sec * 0.5
          tintGroupChildren(domainMonoliths.current, _col, _colSec, _colAcc, fade)
        }
        break
      }
    }

    const mesh = instRef.current
    if (mesh) {
      const pmode = us.particleMode
      const timeSec = state.clock.elapsedTime
      for (let i = 0; i < INST_COUNT; i++) {
        const s = SEEDS[i]
        let px = s.x
        let py = s.y
        const pz = s.z
        let sx = s.scale * 2.2
        let sy = s.scale * 2.2
        let sz = s.scale * 2.2
        let rx = 0
        let rz = 0

        if (pmode === 'speed_lines') {
          const travel = ((s.x + sec * 26 * s.spd + 32) % 64) - 32
          px = travel
          py = s.y + Math.sin(timeSec * 3 + s.phase) * 0.25
          sx = 3.4
          sy = 0.14
          rz = i % 2 === 0 ? 0.22 : -0.18
        } else if (pmode === 'rising_sparks') {
          py = -3 + ((s.y + 3 + sec * 10 * s.spd) % 20)
          px = s.x + Math.sin(timeSec * 2.5 + s.phase) * 0.9
          sx = 0.24
          sy = 1.25
        } else if (pmode === 'falling_shards') {
          py = -4 + ((s.y + 4 - sec * 14 * s.spd + 22) % 22)
          px = s.x + Math.sin(timeSec + s.phase) * 0.6
          sx = 0.22
          sy = 1.6
          rz = 0.28
        } else if (pmode === 'burst_grid') {
          px = s.x + Math.sin(timeSec * 2 + s.phase) * 0.8
          py = s.y * 0.8 + Math.sin(timeSec * 6 + s.phase) * 0.65
          rz = timeSec * 3 + s.phase
          rx = timeSec * 2
          sx = 0.42
          sy = 0.42
        } else {
          // orbit_vortex
          const a = s.ang + timeSec * 0.55 * s.spd
          px = Math.cos(a) * s.rad
          py = 2.5 + Math.sin(a) * (s.rad * 0.55)
          rz = timeSec * 1.6 + s.phase
          sx = sy = sz = s.scale * (1.2 + 0.6 * Math.sin(timeSec * 3 + s.phase))
        }

        _dummy.position.set(px, py, pz)
        _dummy.rotation.set(rx, 0, rz)
        _dummy.scale.set(sx * fade, sy * fade, sz * fade)
        _dummy.updateMatrix()
        mesh.setMatrixAt(i, _dummy.matrix)
        mesh.setColorAt(i, i % 3 === 0 ? _col : i % 3 === 1 ? _colSec : _colAcc)
      }
      mesh.instanceMatrix.needsUpdate = true
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true
    }

    // 8 大招牌大招演出道具動畫（全部以零配置就地更新矩陣與屬性）
    if (spectacleRootRef.current) {
      spectacleRootRef.current.visible = true
      const sk = us.spectacleKind
      const p01 = Math.max(0, Math.min(1, age / Math.max(1, st.durationMs)))

      for (const k of Object.keys(spectacleRefs.current) as UltSpectacleKind[]) {
        const sg = spectacleRefs.current[k]
        if (sg) sg.visible = k === sk
      }

      if (sk === 'rainbow_stampede') {
        const hMesh = herdInstRef.current
        if (hMesh) {
          for (let i = 0; i < HERD_COUNT; i++) {
            const laneZ = ((i % 5) - 2) * 1.15
            const flowX = ((p01 * 42 + i * 1.15) % 42) - 21
            const hopY = 0.65 + Math.abs(Math.sin(sec * 18 + i * 1.3)) * 0.72
            _dummy.position.set(flowX, hopY, laneZ)
            _dummy.rotation.set(0, 0, -0.25 + Math.sin(sec * 16 + i) * 0.12)
            _dummy.scale.setScalar((0.85 + (i % 3) * 0.18) * fade)
            _dummy.updateMatrix()
            hMesh.setMatrixAt(i, _dummy.matrix)
            _colAcc.setHSL((i / HERD_COUNT + sec * 0.25) % 1, 0.88, 0.58)
            hMesh.setColorAt(i, _colAcc)
          }
          hMesh.instanceMatrix.needsUpdate = true
          if (hMesh.instanceColor) hMesh.instanceColor.needsUpdate = true
        }
        const dMesh = dustInstRef.current
        if (dMesh) {
          for (let i = 0; i < DUST_COUNT; i++) {
            const dx = ((p01 * 38 + i * 2.1) % 38) - 19
            const dy = 0.25 + ((sec * 2.2 + i * 0.37) % 1) * 1.1
            const dz = ((i % 4) - 1.5) * 1.3
            const sc = (0.45 + ((i * 0.29) % 0.8)) * fade
            _dummy.position.set(dx, dy, dz)
            _dummy.rotation.set(0, 0, 0)
            _dummy.scale.setScalar(sc)
            _dummy.updateMatrix()
            dMesh.setMatrixAt(i, _dummy.matrix)
          }
          dMesh.instanceMatrix.needsUpdate = true
        }
        if (herdBossRef.current) {
          const bossShow = p01 > 0.65
          herdBossRef.current.visible = bossShow
          if (bossShow) {
            const bt = Math.min(1, (p01 - 0.65) / 0.22)
            herdBossRef.current.position.set(0, THREE.MathUtils.lerp(11, 1.85, bt * bt), 0)
            herdBossRef.current.scale.setScalar(2.85 * fade)
            ;(herdBossRef.current.material as THREE.MeshBasicMaterial).color.copy(_col)
          }
        }
      } else if (sk === 'shadow_clone_16' && shadowClonesRef.current) {
        shadowClonesRef.current.children.forEach((child, idx) => {
          const a = (idx / 16) * Math.PI * 2 + sec * 1.8
          const dashPhase = (p01 * 3.2 + idx / 16) % 1
          const rad = dashPhase < 0.35 ? THREE.MathUtils.lerp(5.8, 0.35, dashPhase / 0.35) : 5.8
          child.position.set(Math.cos(a) * rad, 1.9 + Math.sin(idx * 1.7 + sec * 4) * 0.9, Math.sin(a) * rad * 0.6)
          child.rotation.set(0, -a, dashPhase < 0.35 ? 0.6 : 0)
          const mat = (child as THREE.Mesh).material as THREE.MeshBasicMaterial
          if (mat) {
            mat.color.copy(idx % 2 === 0 ? _col : _colSec)
            mat.opacity = (dashPhase < 0.35 ? 0.88 : 0.42) * fade
          }
        })
      } else if (sk === 'drone_swarm') {
        const drMesh = droneInstRef.current
        if (drMesh) {
          const shrink = p01 < 0.78 ? THREE.MathUtils.lerp(1, 0.32, p01 / 0.78) : 1 + (p01 - 0.78) * 3.5
          for (let i = 0; i < DRONE_COUNT; i++) {
            const phi = i * 2.39996 + sec * 1.4
            const yBand = ((i / DRONE_COUNT) - 0.5) * 6.5
            const rad = (5.2 + (i % 4) * 0.9) * shrink
            _dummy.position.set(Math.cos(phi) * rad, 2.2 + yBand * shrink, Math.sin(phi) * rad)
            _dummy.rotation.set(sec * 3, phi, sec * 2)
            _dummy.scale.setScalar(0.95 * fade)
            _dummy.updateMatrix()
            drMesh.setMatrixAt(i, _dummy.matrix)
            drMesh.setColorAt(i, i % 2 === 0 ? _col : _colAcc)
          }
          drMesh.instanceMatrix.needsUpdate = true
          if (drMesh.instanceColor) drMesh.instanceColor.needsUpdate = true
        }
        if (droneCoreRef.current) {
          const boom = p01 > 0.76
          droneCoreRef.current.visible = boom
          if (boom) {
            const bt = (p01 - 0.76) / 0.24
            droneCoreRef.current.scale.setScalar(1 + bt * 9)
            const mat = droneCoreRef.current.material as THREE.MeshBasicMaterial
            mat.color.copy(_colSec)
            mat.opacity = (1 - bt) * 0.85
          }
        }
      } else if (sk === 'giant_stomp' && stompRingsRef.current) {
        stompRingsRef.current.children.forEach((child, idx) => {
          const c = child as THREE.Mesh
          const beatT = ((p01 * 3 + idx * 0.15) % 1)
          c.scale.setScalar((0.6 + beatT * 6.5) * fade)
          const mat = c.material as THREE.MeshBasicMaterial
          if (mat) {
            mat.color.copy(idx % 2 === 0 ? _col : _colSec)
            mat.opacity = (1 - beatT) * 0.8 * fade
          }
        })
      } else if (sk === 'blackhole_vortex' && vortexDebrisRef.current) {
        const pullT = p01 < 0.76 ? p01 / 0.76 : 1
        const burst = p01 > 0.76 ? (p01 - 0.76) / 0.24 : 0
        vortexDebrisRef.current.children.forEach((child, idx) => {
          const a = idx * 0.55 + sec * (2.5 + pullT * 6)
          const rad = burst > 0 ? 0.5 + burst * 12 : (1 - pullT) * (4.5 + (idx % 3) * 1.4) + 0.4
          child.position.set(Math.cos(a) * rad, 2.3 + Math.sin(a * 1.3) * rad * 0.45, Math.sin(a) * 1.2)
          child.rotation.set(sec * 3, sec * 4, a)
          child.scale.setScalar((burst > 0 ? 1.2 : Math.max(0.2, 1 - pullT * 0.75)) * fade)
          const mat = (child as THREE.Mesh).material as THREE.MeshBasicMaterial
          if (mat) mat.color.copy(idx % 2 === 0 ? _col : _colAcc)
        })
      } else if (sk === 'ghost_train_ram' && ghostTrainRef.current) {
        const trainX = p01 < 0.2 ? -22 : THREE.MathUtils.lerp(-20, 22, (p01 - 0.2) / 0.8)
        ghostTrainRef.current.position.set(trainX, 1.35, 0)
        ghostTrainRef.current.visible = p01 >= 0.15
        tintGroupChildren(ghostTrainRef.current, _col, _colSec, _colAcc, fade)
      } else if (sk === 'magician_seal_box') {
        if (magBoxRef.current) {
          const beatSquash = Math.abs(Math.sin(p01 * Math.PI * 8))
          const burst = p01 > 0.8 ? (p01 - 0.8) / 0.2 : 0
          magBoxRef.current.position.set(0, 1.2 + burst * 1.8, 0)
          magBoxRef.current.scale.set(
            (1 + beatSquash * 0.24) * fade,
            (1 - beatSquash * 0.18 + burst * 0.5) * fade,
            (1 + beatSquash * 0.24) * fade,
          )
          magBoxRef.current.rotation.y = sec * 0.8
          tintGroupChildren(magBoxRef.current, _col, _colSec, _colAcc, fade)
        }
        if (magBladesRef.current) {
          magBladesRef.current.children.forEach((child, idx) => {
            const appear = p01 >= 0.1 + idx * 0.08
            child.visible = appear && p01 < 0.82
            const mat = (child as THREE.Mesh).material as THREE.MeshBasicMaterial
            if (mat) mat.color.copy(idx % 2 === 0 ? _colSec : _colAcc)
          })
        }
      } else if (sk === 'symphony_shatter') {
        if (symphEqRef.current) {
          symphEqRef.current.children.forEach((child, idx) => {
            child.scale.y = (0.45 + 1.9 * Math.abs(Math.sin(sec * 11 + idx * 0.65))) * fade
            const mat = (child as THREE.Mesh).material as THREE.MeshBasicMaterial
            if (mat) mat.color.copy(idx % 3 === 0 ? _col : idx % 3 === 1 ? _colSec : _colAcc)
          })
        }
        if (symphShardsRef.current) {
          const shatter = p01 > 0.74 ? (p01 - 0.74) / 0.26 : 0
          symphShardsRef.current.children.forEach((child, idx) => {
            const a = (idx / 16) * Math.PI * 2
            const rDist = 4.2 + shatter * 14
            child.position.set(Math.cos(a) * rDist, 2.2 + Math.sin(a) * rDist * 0.6, Math.sin(a * 2) * 1.5)
            child.rotation.set(sec * 2 + shatter * 6, sec * 1.5, a + shatter * 4)
            child.scale.setScalar((1 - shatter * 0.45) * fade)
            const mat = (child as THREE.Mesh).material as THREE.MeshBasicMaterial
            if (mat) mat.opacity = (1 - shatter * 0.8) * 0.78 * fade
          })
        }
      }
    }
  })

  return createPortal(
    <group ref={root} visible={false}>
      {/* 360 度攝影棚天球背景，確保低角度仰拍與背面特寫不露底空 */}
      <mesh ref={skyDomeRef} frustumCulled={false}>
        <sphereGeometry args={[48, 28, 18]} />
        <meshBasicMaterial color="#070414" side={THREE.BackSide} transparent opacity={1} depthWrite={false} fog={false} />
      </mesh>
      <mesh ref={floorGridRef} position={[0, -0.04, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[2.2, 22, 48]} />
        <meshBasicMaterial color="#ffffff" transparent opacity={0.22} side={THREE.DoubleSide} depthWrite={false} fog={false} />
      </mesh>

      {/* 156 角色零重複專屬程序化舞台層（中央雕塑 ×8、環場建築 ×6、地面紋章 ×5、天空軌跡環） */}
      <group ref={uniqueLayerRef} visible={false}>
        {/* 8 種中央雕塑 */}
        <group position={[0, 3.3, -9.5]}>
          <group ref={(el) => { centerRefs.current.blackhole_ring = el }} visible={false}>
            <mesh><sphereGeometry args={[2.4, 22, 18]} /><meshBasicMaterial color="#030712" fog={false} /></mesh>
            <mesh><torusGeometry args={[3.4, 0.2, 10, 48]} /><meshBasicMaterial color="#ffffff" blending={THREE.AdditiveBlending} depthWrite={false} fog={false} /></mesh>
            <mesh rotation={[0.45, 0.35, 0]}><torusGeometry args={[4.6, 0.14, 8, 48]} /><meshBasicMaterial color="#ffffff" blending={THREE.AdditiveBlending} depthWrite={false} fog={false} /></mesh>
          </group>

          <group ref={(el) => { centerRefs.current.crystal_prism = el }} visible={false}>
            <mesh><octahedronGeometry args={[2.8, 0]} /><meshBasicMaterial color="#ffffff" wireframe transparent opacity={0.78} blending={THREE.AdditiveBlending} depthWrite={false} fog={false} /></mesh>
            <mesh position={[-3.4, 0.8, 0]}><octahedronGeometry args={[0.9, 0]} /><meshBasicMaterial color="#ffffff" transparent opacity={0.7} blending={THREE.AdditiveBlending} depthWrite={false} fog={false} /></mesh>
            <mesh position={[3.4, -0.6, 0]}><octahedronGeometry args={[0.9, 0]} /><meshBasicMaterial color="#ffffff" transparent opacity={0.7} blending={THREE.AdditiveBlending} depthWrite={false} fog={false} /></mesh>
          </group>

          <group ref={(el) => { centerRefs.current.floating_crown = el }} visible={false}>
            <mesh rotation={[Math.PI * 0.35, 0, 0]}><torusGeometry args={[3.2, 0.22, 8, 32]} /><meshBasicMaterial color="#ffffff" blending={THREE.AdditiveBlending} depthWrite={false} fog={false} /></mesh>
            {[0, 1, 2, 3, 4, 5].map((i) => {
              const a = (i / 6) * Math.PI * 2
              return <mesh key={i} position={[Math.cos(a) * 3.2, Math.sin(a) * 3.2, 0]} rotation={[0, 0, a - Math.PI / 2]}><coneGeometry args={[0.42, 1.5, 4]} /><meshBasicMaterial color="#ffffff" blending={THREE.AdditiveBlending} depthWrite={false} fog={false} /></mesh>
            })}
          </group>

          <group ref={(el) => { centerRefs.current.gear_halo = el }} visible={false}>
            <mesh><torusGeometry args={[3.5, 0.25, 6, 12]} /><meshBasicMaterial color="#ffffff" blending={THREE.AdditiveBlending} depthWrite={false} fog={false} /></mesh>
            <mesh><torusGeometry args={[2.2, 0.18, 6, 8]} /><meshBasicMaterial color="#ffffff" blending={THREE.AdditiveBlending} depthWrite={false} fog={false} /></mesh>
            {[0, 1, 2, 3].map((i) => {
              const a = (i / 4) * Math.PI * 2
              return <mesh key={i} rotation={[0, 0, a]}><boxGeometry args={[7.8, 0.24, 0.24]} /><meshBasicMaterial color="#ffffff" transparent opacity={0.68} blending={THREE.AdditiveBlending} depthWrite={false} fog={false} /></mesh>
            })}
          </group>

          <group ref={(el) => { centerRefs.current.shrine_gate = el }} visible={false}>
            <mesh position={[-2.6, -0.4, 0]}><boxGeometry args={[0.55, 5.4, 0.55]} /><meshBasicMaterial color="#ffffff" transparent opacity={0.78} fog={false} /></mesh>
            <mesh position={[2.6, -0.4, 0]}><boxGeometry args={[0.55, 5.4, 0.55]} /><meshBasicMaterial color="#ffffff" transparent opacity={0.78} fog={false} /></mesh>
            <mesh position={[0, 2.2, 0]}><boxGeometry args={[7.2, 0.6, 0.7]} /><meshBasicMaterial color="#ffffff" transparent opacity={0.85} fog={false} /></mesh>
            <mesh position={[0, 1.15, 0]}><boxGeometry args={[5.8, 0.35, 0.5]} /><meshBasicMaterial color="#ffffff" transparent opacity={0.75} fog={false} /></mesh>
          </group>

          <group ref={(el) => { centerRefs.current.sword_fan = el }} visible={false}>
            {[-0.9, -0.6, -0.3, 0, 0.3, 0.6, 0.9].map((ang, i) => (
              <mesh key={i} position={[Math.sin(ang) * 2.6, Math.cos(ang) * 0.6, 0]} rotation={[0, 0, -ang]}>
                <boxGeometry args={[0.26, 4.6, 0.14]} />
                <meshBasicMaterial color="#ffffff" transparent opacity={0.82} blending={THREE.AdditiveBlending} depthWrite={false} fog={false} />
              </mesh>
            ))}
          </group>

          <group ref={(el) => { centerRefs.current.planet_saturn = el }} visible={false}>
            <mesh><sphereGeometry args={[2.1, 20, 16]} /><meshBasicMaterial color="#ffffff" transparent opacity={0.65} fog={false} /></mesh>
            <mesh rotation={[1.15, 0.3, 0]}><torusGeometry args={[3.8, 0.18, 6, 48]} /><meshBasicMaterial color="#ffffff" blending={THREE.AdditiveBlending} depthWrite={false} fog={false} /></mesh>
            <mesh rotation={[1.15, -0.3, 0]}><torusGeometry args={[4.9, 0.12, 6, 48]} /><meshBasicMaterial color="#ffffff" blending={THREE.AdditiveBlending} depthWrite={false} fog={false} /></mesh>
          </group>

          <group ref={(el) => { centerRefs.current.pixel_monolith = el }} visible={false}>
            <mesh><boxGeometry args={[2.8, 2.8, 2.8]} /><meshBasicMaterial color="#ffffff" wireframe transparent opacity={0.8} blending={THREE.AdditiveBlending} depthWrite={false} fog={false} /></mesh>
            {[-2.4, 2.4].map((x) => [-1.8, 1.8].map((y) => (
              <mesh key={`${x},${y}`} position={[x, y, 0]}><boxGeometry args={[0.8, 0.8, 0.8]} /><meshBasicMaterial color="#ffffff" transparent opacity={0.75} blending={THREE.AdditiveBlending} depthWrite={false} fog={false} /></mesh>
            )))}
          </group>
        </group>

        {/* 6 種環場建築池（至多 12 座，動態依每個角色的數量、半徑、高度、傾角配置） */}
        <group ref={(el) => { surroundRefs.current.pillars = el }} visible={false}>
          {Array.from({ length: SURROUND_POOL_MAX }, (_, i) => (
            <mesh key={i}><boxGeometry args={[0.85, 4.5, 0.85]} /><meshBasicMaterial color="#ffffff" transparent opacity={0.72} blending={THREE.AdditiveBlending} depthWrite={false} fog={false} /></mesh>
          ))}
        </group>
        <group ref={(el) => { surroundRefs.current.arches = el }} visible={false}>
          {Array.from({ length: SURROUND_POOL_MAX }, (_, i) => (
            <mesh key={i}><torusGeometry args={[1.6, 0.18, 6, 16, Math.PI]} /><meshBasicMaterial color="#ffffff" transparent opacity={0.72} blending={THREE.AdditiveBlending} depthWrite={false} fog={false} /></mesh>
          ))}
        </group>
        <group ref={(el) => { surroundRefs.current.floating_cubes = el }} visible={false}>
          {Array.from({ length: SURROUND_POOL_MAX }, (_, i) => (
            <mesh key={i}><boxGeometry args={[1.35, 1.35, 1.35]} /><meshBasicMaterial color="#ffffff" transparent opacity={0.75} blending={THREE.AdditiveBlending} depthWrite={false} fog={false} /></mesh>
          ))}
        </group>
        <group ref={(el) => { surroundRefs.current.energy_blades = el }} visible={false}>
          {Array.from({ length: SURROUND_POOL_MAX }, (_, i) => (
            <mesh key={i}><coneGeometry args={[0.45, 4.6, 4]} /><meshBasicMaterial color="#ffffff" transparent opacity={0.76} blending={THREE.AdditiveBlending} depthWrite={false} fog={false} /></mesh>
          ))}
        </group>
        <group ref={(el) => { surroundRefs.current.spotlight_towers = el }} visible={false}>
          {Array.from({ length: SURROUND_POOL_MAX }, (_, i) => (
            <mesh key={i}><cylinderGeometry args={[0.25, 1.1, 5.2, 10, 1, true]} /><meshBasicMaterial color="#ffffff" transparent opacity={0.34} blending={THREE.AdditiveBlending} side={THREE.DoubleSide} depthWrite={false} fog={false} /></mesh>
          ))}
        </group>
        <group ref={(el) => { surroundRefs.current.star_obelisk = el }} visible={false}>
          {Array.from({ length: SURROUND_POOL_MAX }, (_, i) => (
            <mesh key={i}><octahedronGeometry args={[1.15, 0]} /><meshBasicMaterial color="#ffffff" transparent opacity={0.75} blending={THREE.AdditiveBlending} depthWrite={false} fog={false} /></mesh>
          ))}
        </group>

        {/* 5 種地面紋章／賽道幾何 */}
        <group position={[0, -0.02, 0]}>
          <group ref={(el) => { floorRefs.current.polygon_sigil = el }} visible={false}>
            <mesh rotation={[-Math.PI / 2, 0, 0]}><ringGeometry args={[3.6, 4.1, 6]} /><meshBasicMaterial color="#ffffff" transparent opacity={0.62} side={THREE.DoubleSide} depthWrite={false} fog={false} /></mesh>
            <mesh rotation={[-Math.PI / 2, 0, Math.PI / 6]}><ringGeometry args={[6.4, 6.8, 6]} /><meshBasicMaterial color="#ffffff" transparent opacity={0.55} side={THREE.DoubleSide} depthWrite={false} fog={false} /></mesh>
          </group>
          <group ref={(el) => { floorRefs.current.concentric_rings = el }} visible={false}>
            <mesh rotation={[-Math.PI / 2, 0, 0]}><ringGeometry args={[2.4, 2.7, 36]} /><meshBasicMaterial color="#ffffff" transparent opacity={0.65} side={THREE.DoubleSide} depthWrite={false} fog={false} /></mesh>
            <mesh rotation={[-Math.PI / 2, 0, 0]}><ringGeometry args={[5.1, 5.4, 36]} /><meshBasicMaterial color="#ffffff" transparent opacity={0.52} side={THREE.DoubleSide} depthWrite={false} fog={false} /></mesh>
            <mesh rotation={[-Math.PI / 2, 0, 0]}><ringGeometry args={[8.2, 8.6, 36]} /><meshBasicMaterial color="#ffffff" transparent opacity={0.4} side={THREE.DoubleSide} depthWrite={false} fog={false} /></mesh>
          </group>
          <group ref={(el) => { floorRefs.current.runway_lanes = el }} visible={false}>
            <mesh position={[0, 0, -3.2]} rotation={[-Math.PI / 2, 0, 0]}><planeGeometry args={[54, 0.36]} /><meshBasicMaterial color="#ffffff" transparent opacity={0.7} depthWrite={false} fog={false} /></mesh>
            <mesh position={[0, 0, 3.2]} rotation={[-Math.PI / 2, 0, 0]}><planeGeometry args={[54, 0.36]} /><meshBasicMaterial color="#ffffff" transparent opacity={0.7} depthWrite={false} fog={false} /></mesh>
          </group>
          <group ref={(el) => { floorRefs.current.checker_grid = el }} visible={false}>
            {[-6, -2, 2, 6].map((gx) => (
              <mesh key={gx} position={[gx, 0, -2]} rotation={[-Math.PI / 2, 0, 0]}><planeGeometry args={[1.6, 16]} /><meshBasicMaterial color="#ffffff" transparent opacity={0.35} depthWrite={false} fog={false} /></mesh>
            ))}
          </group>
          <group ref={(el) => { floorRefs.current.water_mirror = el }} visible={false}>
            <mesh rotation={[-Math.PI / 2, 0, 0]}><circleGeometry args={[11.5, 48]} /><meshBasicMaterial color="#ffffff" transparent opacity={0.22} depthWrite={false} fog={false} /></mesh>
            <mesh rotation={[-Math.PI / 2, 0, 0]}><ringGeometry args={[9.5, 9.9, 48]} /><meshBasicMaterial color="#ffffff" transparent opacity={0.55} side={THREE.DoubleSide} depthWrite={false} fog={false} /></mesh>
          </group>
        </group>

        {/* 天空軌跡光環 */}
        <group ref={orbitRibbonRef} position={[0, 3.4, -7.2]}>
          {[6.8, 8.4, 10.2, 11.8].map((rVal, i) => (
            <mesh key={i} rotation={[0.4 + i * 0.25, i * 0.3, 0]}>
              <torusGeometry args={[rVal, 0.08, 6, 48]} />
              <meshBasicMaterial color="#ffffff" transparent opacity={0.55} blending={THREE.AdditiveBlending} depthWrite={false} fog={false} />
            </mesh>
          ))}
        </group>
      </group>

      {/* 五條悟・無量空處 */}
      <group ref={(el) => { themeRefs.current.gojo_void = el }} visible={false}>
        <mesh position={[0, 3.2, -9]}>
          <sphereGeometry args={[3.4, 24, 20]} />
          <meshBasicMaterial color="#000000" fog={false} />
        </mesh>
        <mesh ref={gojoRingInner} position={[0, 3.2, -8.8]}>
          <torusGeometry args={[3.75, 0.22, 10, 64]} />
          <meshBasicMaterial color="#ffffff" blending={THREE.AdditiveBlending} depthWrite={false} fog={false} />
        </mesh>
        <mesh ref={gojoRingOuter} position={[0, 3.2, -9.2]} rotation={[0.25, 0, 0]}>
          <torusGeometry args={[5.8, 0.14, 8, 64]} />
          <meshBasicMaterial color="#60a5fa" transparent opacity={0.85} blending={THREE.AdditiveBlending} depthWrite={false} fog={false} />
        </mesh>
      </group>

      {/* 宿儺・伏魔御廚子 */}
      <group ref={(el) => { themeRefs.current.sukuna_shrine = el }} visible={false}>
        <mesh position={[0, -0.02, -4]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[56, 36]} />
          <meshBasicMaterial color="#2a0408" transparent opacity={0.88} fog={false} />
        </mesh>
        <MalevolentShrine3D position={[0, 0.1, -9.2]} scale={1.42} />
        <group ref={sukunaSlashes} position={[0, 2.2, -3]}>
          {[0.4, -0.5, 1.05, -1.1, 0.1, 1.55].map((ang, i) => (
            <mesh key={i} position={[(i - 2.5) * 1.4, (i % 3) * 0.9, 0]} rotation={[0, 0, ang]}>
              <planeGeometry args={[18, 0.14]} />
              <meshBasicMaterial color="#ef4444" transparent opacity={0.9} blending={THREE.AdditiveBlending} side={THREE.DoubleSide} depthWrite={false} fog={false} />
            </mesh>
          ))}
        </group>
      </group>

      {/* 史蒂夫・House of Boom */}
      <group ref={(el) => { themeRefs.current.steve_boom = el }} visible={false}>
        <mesh position={[0, 3.8, -8]}><boxGeometry args={[20, 9.5, 0.6]} /><meshBasicMaterial color="#27272a" fog={false} /></mesh>
        <mesh position={[-9.5, 3.8, -3]} rotation={[0, Math.PI / 2, 0]}><boxGeometry args={[12, 9.5, 0.6]} /><meshBasicMaterial color="#18181b" fog={false} /></mesh>
        <mesh position={[9.5, 3.8, -3]} rotation={[0, Math.PI / 2, 0]}><boxGeometry args={[12, 9.5, 0.6]} /><meshBasicMaterial color="#18181b" fog={false} /></mesh>
        <group position={[0, 4.2, -7.4]}>
          <mesh><boxGeometry args={[4.4, 4.4, 0.25]} /><meshBasicMaterial color="#22c55e" fog={false} /></mesh>
          <mesh position={[-1.0, 0.9, 0.18]}><boxGeometry args={[0.9, 0.9, 0.1]} /><meshBasicMaterial color="#09090b" fog={false} /></mesh>
          <mesh position={[1.0, 0.9, 0.18]}><boxGeometry args={[0.9, 0.9, 0.1]} /><meshBasicMaterial color="#09090b" fog={false} /></mesh>
          <mesh position={[0, -0.35, 0.18]}><boxGeometry args={[1.4, 1.5, 0.1]} /><meshBasicMaterial color="#09090b" fog={false} /></mesh>
        </group>
        <group ref={steveTnts} position={[0, 1.0, -5.2]}>
          {[-4.2, 0, 4.2].map((tx, i) => (
            <mesh key={i} position={[tx, 0, 0]}>
              <boxGeometry args={[1.6, 1.6, 1.6]} />
              <meshBasicMaterial color="#ef4444" fog={false} />
            </mesh>
          ))}
        </group>
        <mesh ref={steveFlash} position={[0, 2.4, -3]} visible={false}>
          <sphereGeometry args={[1.2, 16, 16]} />
          <meshBasicMaterial color="#ffffff" transparent opacity={0} blending={THREE.AdditiveBlending} depthWrite={false} fog={false} />
        </mesh>
      </group>

      {/* 黃泉・殘夢哭聲 */}
      <group ref={(el) => { themeRefs.current.acheron_nihility = el }} visible={false}>
        <mesh position={[0, 3.5, -11]}>
          <sphereGeometry args={[4.2, 24, 20]} />
          <meshBasicMaterial color="#000000" fog={false} />
        </mesh>
        <mesh ref={acheronRing} position={[0, 3.5, -10.8]}>
          <torusGeometry args={[4.5, 0.24, 10, 64]} />
          <meshBasicMaterial color="#dc2626" blending={THREE.AdditiveBlending} depthWrite={false} fog={false} />
        </mesh>
        <group ref={acheronSlashes} position={[0, 2.6, -4]}>
          {[-0.48, 0.35, -0.15, 0.72].map((rz, i) => (
            <mesh key={i} rotation={[0, 0, rz]}>
              <planeGeometry args={[28, 0.22]} />
              <meshBasicMaterial color={i % 2 === 0 ? '#dc2626' : '#f8fafc'} transparent opacity={0.9} blending={THREE.AdditiveBlending} side={THREE.DoubleSide} depthWrite={false} fog={false} />
            </mesh>
          ))}
        </group>
      </group>

      {/* 雷電將軍・夢想真說 */}
      <group ref={(el) => { themeRefs.current.raiden_euthymia = el }} visible={false}>
        <group ref={raidenHalo} position={[0, 3.0, -7.5]}>
          <mesh>
            <torusGeometry args={[4.4, 0.18, 10, 64]} />
            <meshBasicMaterial color="#c084fc" blending={THREE.AdditiveBlending} depthWrite={false} fog={false} />
          </mesh>
          {Array.from({ length: 8 }, (_, i) => {
            const a = (i / 8) * Math.PI * 2
            return (
              <mesh key={i} position={[Math.cos(a) * 4.4, Math.sin(a) * 4.4, 0]}>
                <sphereGeometry args={[0.28, 8, 8]} />
                <meshBasicMaterial color="#f3e8ff" blending={THREE.AdditiveBlending} depthWrite={false} fog={false} />
              </mesh>
            )
          })}
        </group>
        <mesh position={[0, 2.6, -5]} rotation={[0, 0, -0.32]}>
          <planeGeometry args={[28, 0.65]} />
          <meshBasicMaterial color="#a855f7" transparent opacity={0.85} blending={THREE.AdditiveBlending} side={THREE.DoubleSide} depthWrite={false} fog={false} />
        </mesh>
      </group>

      {/* 六平千礦・淵天 */}
      <group ref={(el) => { themeRefs.current.chihiro_enten = el }} visible={false}>
        <group ref={chihiroFishes} position={[0, 2.6, -6.5]}>
          {[0, Math.PI * 0.66, Math.PI * 1.33].map((a, i) => (
            <group key={i} position={[Math.cos(a) * 4.2, Math.sin(a) * 2.6, 0]} rotation={[0, 0, a + Math.PI / 2]}>
              <mesh><coneGeometry args={[0.6, 2.1, 6]} /><meshBasicMaterial color={i === 1 ? '#ef4444' : i === 2 ? '#fbbf24' : '#e2e8f0'} fog={false} /></mesh>
            </group>
          ))}
        </group>
        <mesh position={[0, 2.2, -5.5]} rotation={[0, 0, 0.25]}>
          <planeGeometry args={[30, 0.42]} />
          <meshBasicMaterial color="#ef4444" transparent opacity={0.82} blending={THREE.AdditiveBlending} side={THREE.DoubleSide} depthWrite={false} fog={false} />
        </mesh>
      </group>

      {/* 通用異空間高速連斬 */}
      <group ref={(el) => { themeRefs.current.slash_generic = el }} visible={false}>
        <group ref={slashGenericGrp} position={[0, 2.4, -5.5]}>
          {[-0.65, -0.22, 0.28, 0.68, -0.95].map((ang, i) => (
            <mesh key={i} rotation={[0, 0, ang]}>
              <planeGeometry args={[28, i % 2 === 0 ? 0.34 : 0.18]} />
              <meshBasicMaterial color={i % 2 === 0 ? '#f43f5e' : '#38bdf8'} transparent opacity={0.85} blending={THREE.AdditiveBlending} side={THREE.DoubleSide} depthWrite={false} fog={false} />
            </mesh>
          ))}
        </group>
      </group>

      {/* 團隊合擊／偶像舞台總攻擊 */}
      <group ref={(el) => { themeRefs.current.idol_stage = el }} visible={false}>
        <mesh position={[0, -0.02, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <circleGeometry args={[7.5, 48]} />
          <meshBasicMaterial color="#be185d" transparent opacity={0.35} depthWrite={false} fog={false} />
        </mesh>
        <group ref={idolEqGrp} position={[0, 1.2, -8.5]}>
          {Array.from({ length: 11 }, (_, i) => (
            <mesh key={i} position={[(i - 5) * 2.1, 1.5, 0]}>
              <boxGeometry args={[1.1, 3.6, 0.4]} />
              <meshBasicMaterial color={i % 3 === 0 ? '#f472b6' : i % 3 === 1 ? '#fde047' : '#38bdf8'} transparent opacity={0.72} blending={THREE.AdditiveBlending} depthWrite={false} fog={false} />
            </mesh>
          ))}
        </group>
      </group>

      {/* 鍾離・天動萬象 */}
      <group ref={(el) => { themeRefs.current.zhongli_meteor = el }} visible={false}>
        <group ref={zhongliSigil} position={[0, 5.2, -10]}>
          {[3.8, 6.2].map((rVal, i) => (
            <mesh key={i}>
              <torusGeometry args={[rVal, 0.18, 6, 8]} />
              <meshBasicMaterial color="#fbbf24" blending={THREE.AdditiveBlending} depthWrite={false} fog={false} />
            </mesh>
          ))}
        </group>
        {[-6.8, -3.5, 3.5, 6.8].map((px, i) => (
          <mesh key={i} position={[px, 2.0, -9.5]}>
            <boxGeometry args={[1.2, 5.5 + (i % 2) * 1.8, 1.2]} />
            <meshBasicMaterial color="#78350f" fog={false} />
          </mesh>
        ))}
      </group>

      {/* 流螢・完全燃燒 */}
      <group ref={(el) => { themeRefs.current.firefly_sam = el }} visible={false}>
        <group ref={fireflyWings} position={[0, 2.6, -6.5]}>
          {[-1, 1].map((side) => (
            <group key={side} scale={[side, 1, 1]}>
              <mesh position={[3.6, 1.2, 0]} rotation={[0, 0, -0.35]}>
                <boxGeometry args={[6.5, 1.1, 0.2]} />
                <meshBasicMaterial color="#10b981" transparent opacity={0.8} blending={THREE.AdditiveBlending} depthWrite={false} fog={false} />
              </mesh>
              <mesh position={[4.2, -0.4, 0]} rotation={[0, 0, -0.58]}>
                <boxGeometry args={[5.4, 0.85, 0.2]} />
                <meshBasicMaterial color="#6ee7b7" transparent opacity={0.78} blending={THREE.AdditiveBlending} depthWrite={false} fog={false} />
              </mesh>
            </group>
          ))}
        </group>
      </group>

      {/* 衛星軌道轟炸通用 */}
      <group ref={(el) => { themeRefs.current.orbital_space = el }} visible={false}>
        <mesh position={[0, -24, -14]}>
          <sphereGeometry args={[22, 32, 16]} />
          <meshBasicMaterial color="#0c4a6e" transparent opacity={0.78} fog={false} />
        </mesh>
        <group ref={orbitalRings} position={[0, 4.2, -9.5]}>
          {[3.5, 5.4, 7.2].map((rad, i) => (
            <mesh key={i}>
              <torusGeometry args={[rad, 0.12, 8, 48]} />
              <meshBasicMaterial color={i % 2 === 0 ? '#38bdf8' : '#fde047'} transparent opacity={0.8} blending={THREE.AdditiveBlending} depthWrite={false} fog={false} />
            </mesh>
          ))}
        </group>
      </group>

      {/* 賽馬娘草地馬場 */}
      <group ref={(el) => { themeRefs.current.uma_turf = el }} visible={false}>
        <mesh position={[0, -0.02, -1]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[64, 18]} />
          <meshBasicMaterial color="#15803d" fog={false} />
        </mesh>
        <mesh position={[0, 0.65, -4.5]}><boxGeometry args={[56, 0.18, 0.14]} /><meshBasicMaterial color="#f8fafc" fog={false} /></mesh>
        <mesh position={[0, 0.65, 3.8]}><boxGeometry args={[56, 0.18, 0.14]} /><meshBasicMaterial color="#f8fafc" fog={false} /></mesh>
        <group ref={umaStripes} position={[0, 0.01, -1]}>
          {Array.from({ length: 8 }, (_, i) => (
            <mesh key={i} position={[-24 + i * 6, 0, 0]} rotation={[-Math.PI / 2, 0, 0]}>
              <planeGeometry args={[1.4, 14]} />
              <meshBasicMaterial color="#22c55e" transparent opacity={0.55} depthWrite={false} fog={false} />
            </mesh>
          ))}
        </group>
      </group>

      {/* 霓虹高速賽道 */}
      <group ref={(el) => { themeRefs.current.neon_highway = el }} visible={false}>
        <mesh position={[0, -0.02, -1]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[64, 16]} />
          <meshBasicMaterial color="#0f172a" fog={false} />
        </mesh>
        <mesh position={[0, 0.01, -4.2]} rotation={[-Math.PI / 2, 0, 0]}><planeGeometry args={[64, 0.35]} /><meshBasicMaterial color="#22d3ee" fog={false} /></mesh>
        <mesh position={[0, 0.01, 2.8]} rotation={[-Math.PI / 2, 0, 0]}><planeGeometry args={[64, 0.35]} /><meshBasicMaterial color="#f43f5e" fog={false} /></mesh>
        <group ref={highwayDashes} position={[0, 0.02, -0.7]}>
          {Array.from({ length: 8 }, (_, i) => (
            <mesh key={i} position={[-24 + i * 6, 0, 0]} rotation={[-Math.PI / 2, 0, 0]}>
              <planeGeometry args={[2.4, 0.28]} />
              <meshBasicMaterial color="#fde047" fog={false} />
            </mesh>
          ))}
        </group>
      </group>

      {/* 領域展開／結界處決通用 */}
      <group ref={(el) => { themeRefs.current.domain_generic = el }} visible={false}>
        <group ref={domainMonoliths} position={[0, 2.4, -4]}>
          {Array.from({ length: 8 }, (_, i) => {
            const a = (i / 8) * Math.PI * 2
            return (
              <mesh key={i} position={[Math.cos(a) * 8.5, 0.6, Math.sin(a) * 8.5]}>
                <boxGeometry args={[0.7, 5.2, 0.7]} />
                <meshBasicMaterial color={i % 2 === 0 ? '#a855f7' : '#fde047'} transparent opacity={0.72} blending={THREE.AdditiveBlending} depthWrite={false} fog={false} />
              </mesh>
            )
          })}
        </group>
      </group>

      {/* 8 大高張力零配置客製化大招演出群組 */}
      <group ref={spectacleRootRef} visible={false}>
        {/* 1. 彩虹同族大軍踩踏 */}
        <group ref={(el) => { spectacleRefs.current.rainbow_stampede = el }} visible={false}>
          <instancedMesh ref={herdInstRef} args={[herdGeom, undefined as any, HERD_COUNT]} frustumCulled={false}>
            <meshBasicMaterial fog={false} />
          </instancedMesh>
          <instancedMesh ref={dustInstRef} args={[dustGeom, undefined as any, DUST_COUNT]} frustumCulled={false}>
            <meshBasicMaterial color="#ffffff" transparent opacity={0.55} depthWrite={false} fog={false} />
          </instancedMesh>
          <mesh ref={herdBossRef} visible={false}>
            <sphereGeometry args={[1.15, 16, 14]} />
            <meshBasicMaterial color="#ffffff" fog={false} />
          </mesh>
        </group>

        {/* 2. 影分身十六方位圍毆 */}
        <group ref={(el) => { spectacleRefs.current.shadow_clone_16 = el }} visible={false}>
          <group ref={shadowClonesRef}>
            {Array.from({ length: 16 }, (_, i) => (
              <mesh key={i}>
                <capsuleGeometry args={[0.35, 0.9, 4, 8]} />
                <meshBasicMaterial color="#ffffff" transparent opacity={0.48} blending={THREE.AdditiveBlending} depthWrite={false} fog={false} />
              </mesh>
            ))}
          </group>
        </group>

        {/* 3. 機械無人機蜂群轟炸 */}
        <group ref={(el) => { spectacleRefs.current.drone_swarm = el }} visible={false}>
          <instancedMesh ref={droneInstRef} args={[droneGeom, undefined as any, DRONE_COUNT]} frustumCulled={false}>
            <meshBasicMaterial blending={THREE.AdditiveBlending} depthWrite={false} fog={false} />
          </instancedMesh>
          <mesh ref={droneCoreRef} position={[0, 2.0, 0]} visible={false}>
            <sphereGeometry args={[1, 16, 14]} />
            <meshBasicMaterial color="#ffffff" transparent opacity={0} blending={THREE.AdditiveBlending} depthWrite={false} fog={false} />
          </mesh>
        </group>

        {/* 4. 巨人化踩扁／積木微縮街景 */}
        <group ref={(el) => { spectacleRefs.current.giant_stomp = el }} visible={false}>
          {[-7, -4.2, -1.8, 1.8, 4.2, 7].map((bx, i) => (
            <mesh key={i} position={[bx, 0.35 + (i % 2) * 0.25, i % 2 === 0 ? -3.5 : 2.8]}>
              <boxGeometry args={[1.1, 0.7 + (i % 3) * 0.4, 1.1]} />
              <meshBasicMaterial color="#334155" fog={false} />
            </mesh>
          ))}
          <group ref={stompRingsRef} position={[0, 0.05, 0]}>
            {[0, 1, 2].map((i) => (
              <mesh key={i} rotation={[-Math.PI / 2, 0, 0]}>
                <ringGeometry args={[1.1, 1.45, 32]} />
                <meshBasicMaterial color="#ffffff" transparent opacity={0.8} side={THREE.DoubleSide} blending={THREE.AdditiveBlending} depthWrite={false} fog={false} />
              </mesh>
            ))}
          </group>
        </group>

        {/* 5. 黑洞引力吞噬與吐出 */}
        <group ref={(el) => { spectacleRefs.current.blackhole_vortex = el }} visible={false}>
          <mesh position={[0, 2.3, -2]}>
            <sphereGeometry args={[1.35, 18, 16]} />
            <meshBasicMaterial color="#000000" fog={false} />
          </mesh>
          <group ref={vortexDebrisRef}>
            {Array.from({ length: 20 }, (_, i) => (
              <mesh key={i}>
                <octahedronGeometry args={[0.38, 0]} />
                <meshBasicMaterial color="#ffffff" blending={THREE.AdditiveBlending} depthWrite={false} fog={false} />
              </mesh>
            ))}
          </group>
        </group>

        {/* 6. 幽靈列車／暴走巴士撞擊 */}
        <group ref={(el) => { spectacleRefs.current.ghost_train_ram = el }} visible={false}>
          <mesh position={[0, 0.03, -0.9]} rotation={[-Math.PI / 2, 0, 0]}><planeGeometry args={[56, 0.22]} /><meshBasicMaterial color="#94a3b8" fog={false} /></mesh>
          <mesh position={[0, 0.03, 0.9]} rotation={[-Math.PI / 2, 0, 0]}><planeGeometry args={[56, 0.22]} /><meshBasicMaterial color="#94a3b8" fog={false} /></mesh>
          <group ref={ghostTrainRef} position={[-20, 1.35, 0]} visible={false}>
            <mesh><boxGeometry args={[7.4, 2.2, 2.3]} /><meshBasicMaterial color="#ffffff" transparent opacity={0.85} fog={false} /></mesh>
            <mesh position={[3.9, 0.1, 0]} rotation={[0, 0, -Math.PI / 2]}><coneGeometry args={[1.8, 5.2, 12, 1, true]} /><meshBasicMaterial color="#fef08a" transparent opacity={0.42} side={THREE.DoubleSide} blending={THREE.AdditiveBlending} depthWrite={false} fog={false} /></mesh>
          </group>
        </group>

        {/* 7. 魔術師大禮帽／封印箱 ＋ 8飛刀穿刺 */}
        <group ref={(el) => { spectacleRefs.current.magician_seal_box = el }} visible={false}>
          <group ref={magBoxRef} position={[0, 1.2, 0]}>
            <mesh><boxGeometry args={[2.2, 2.3, 2.2]} /><meshBasicMaterial color="#7e22ce" transparent opacity={0.82} fog={false} /></mesh>
            <mesh position={[0, 1.25, 0]}><boxGeometry args={[2.5, 0.25, 2.5]} /><meshBasicMaterial color="#fde047" fog={false} /></mesh>
          </group>
          <group ref={magBladesRef} position={[0, 1.25, 0]}>
            {Array.from({ length: 8 }, (_, i) => {
              const a = (i / 8) * Math.PI * 2
              return (
                <mesh key={i} position={[Math.cos(a) * 1.9, Math.sin(a) * 1.5, 0]} rotation={[0, 0, a + Math.PI / 2]}>
                  <coneGeometry args={[0.16, 2.8, 4]} />
                  <meshBasicMaterial color="#ffffff" blending={THREE.AdditiveBlending} depthWrite={false} fog={false} />
                </mesh>
              )
            })}
          </group>
        </group>

        {/* 8. 交響樂／搖滾音浪震碎空間 */}
        <group ref={(el) => { spectacleRefs.current.symphony_shatter = el }} visible={false}>
          <group ref={symphEqRef} position={[0, 1.5, -8]}>
            {Array.from({ length: 18 }, (_, i) => (
              <mesh key={i} position={[(i - 8.5) * 1.35, 1.5, 0]}>
                <boxGeometry args={[0.9, 3.4, 0.45]} />
                <meshBasicMaterial color="#ffffff" transparent opacity={0.78} blending={THREE.AdditiveBlending} depthWrite={false} fog={false} />
              </mesh>
            ))}
          </group>
          <group ref={symphShardsRef}>
            {Array.from({ length: 16 }, (_, i) => (
              <mesh key={i}>
                <planeGeometry args={[1.35, 1.95]} />
                <meshBasicMaterial color="#e0f2fe" transparent opacity={0.78} side={THREE.DoubleSide} blending={THREE.AdditiveBlending} depthWrite={false} fog={false} />
              </mesh>
            ))}
          </group>
        </group>
      </group>

      <instancedMesh ref={instRef} args={[particleGeom, undefined as any, INST_COUNT]} frustumCulled={false}>
        <meshBasicMaterial transparent opacity={0.42} depthWrite={false} fog={false} />
      </instancedMesh>
    </group>,
    isolatedStageManager.cinematicScene,
  )
}
