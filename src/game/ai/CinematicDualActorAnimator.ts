import * as THREE from 'three'
import { getCharVfxProfile } from '../charAttackVfx'
import type { CharacterId, FighterId } from '../types'
import { resolveUltCinematicProfile, resolveCharUniqueStageSpec, type UltSpectacleKind } from '../ultCinematicStage'
import {
  evaluateLanguageCameraMotion,
  resolveCharCameraSpec,
  type CharCameraAndReturnSpec,
} from './CharacterCameraChoreography'
import { isolatedStageManager, type IsolatedCinematicStageManager } from './IsolatedCinematicStageManager'
import { resolveUltStoryScript, type UltDialogueDeliveryMode } from './UltStoryScript'
import { getUltimateStoryboard, type CharacterUltStoryboard, type StoryboardMotionStyle, type StoryboardShot } from './UltimateStoryboardManifest'
import {
  evaluateSmoothHandheldNoise,
  resolveEffectiveShotPreset,
  sampleShotCamera,
  type ShotCameraContext,
  type ShotCameraSampleOut,
  type UltShotCamPreset,
} from './UltimateShotCameraPresets'
import { clearAllUltActorPoses, setUltActorPose } from './UltActorPose'
import { useGameStore } from '../store'

export interface DualActorHitImpact {
  damagePercent: number
  hitlagFrames: number
  jitterIntensity: number
  screenShake: number
  isFinalFinisher: boolean
}

export interface DualActorKeyframe {
  frame: number
  casterPos: readonly [number, number, number]
  casterRot: readonly [number, number, number]
  casterScale?: number
  victimPos: readonly [number, number, number]
  victimRot: readonly [number, number, number]
  camPos: readonly [number, number, number]
  camLookAt: readonly [number, number, number]
  camRollRad?: number
  camFov?: number
  hitImpact?: DualActorHitImpact
}

export type DualActorChoreographyStyle =
  | 'sky_omnislash_slam'
  | 'cross_air_slash'
  | 'rising_uppercut_slam'
  | 'rapid_dash_flurry'
  | 'orbital_drop_crater'
  | 'highway_ram_launch'
  | 'domain_levitate_crush'
  | 'spiral_vortex_barrage'
  | 'idol_spotlight_encore'
  | 'sniper_lockon_execute'
  | 'titan_stomp_meteor'

export interface DualActorCutsceneSpec {
  moveId: string
  charId: CharacterId
  style: DualActorChoreographyStyle
  totalDurationFrames: number
  signatureKey: string
  environment: {
    backdropHex: number
    lightHex: number
    fogHex: number
    showGrid: boolean
    showSpeedLines: boolean
  }
  keyframes: readonly DualActorKeyframe[]
  finalLaunch: {
    baseKnockback: number
    knockbackGrowth: number
    launchAngleDeg: number
  }
}

export type CinematicDualActorMode = 'IDLE' | 'DUAL_TRACK' | 'LIVE_ACCENT'

interface CachedVictimMaterial {
  fighterId: FighterId
  mat: THREE.MeshStandardMaterial
  origHex: number
  origIntensity: number
}

interface LiveReactionState {
  jitterFrames: number
  jitterAmp: number
  flashFrames: number
  maxFlashFrames: number
  tumbleRoll: number
}

const STYLES: readonly DualActorChoreographyStyle[] = [
  'cross_air_slash',
  'rising_uppercut_slam',
  'rapid_dash_flurry',
  'orbital_drop_crater',
  'highway_ram_launch',
  'domain_levitate_crush',
  'spiral_vortex_barrage',
  'idol_spotlight_encore',
  'sniper_lockon_execute',
  'titan_stomp_meteor',
]

function hashStr(s: string, seed = 2166136261): number {
  let h = seed >>> 0
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i)
    h = Math.imul(h, 16777619) >>> 0
  }
  return h >>> 0
}

function r2(n: number): number {
  return Math.round(n * 100) / 100
}

const SKY_AIR_RUSH_CHARS = new Set<string>([
  'chihiro', 'samura', 'sojo', 'acheron', 'raiden', 'miyabi', 'isshin', 'genichiro',
  'youmu', 'erika', 'siris', 'raidriar', 'donquixote', 'penitent', 'hkKnight',
  'hornet', 'jinhsi', 'rover', 'lumine',
])

export const SKY_OMNISLASH_SLAM_SPEC: DualActorCutsceneSpec = {
  moveId: 'ult_sky_omnislash_slam',
  charId: 'chihiro',
  style: 'sky_omnislash_slam',
  totalDurationFrames: 128,
  signatureKey: 'ult_sky_omnislash_slam|128|canon',
  environment: {
    backdropHex: 0x060a1c,
    lightHex: 0x66e5ff,
    fogHex: 0x050816,
    showGrid: false,
    showSpeedLines: true,
  },
  keyframes: [
    {
      frame: 0,
      casterPos: [-1.4, -1.2, 0],
      casterRot: [-0.6, Math.PI * 0.5, 0],
      victimPos: [0.4, 2.2, 0],
      victimRot: [0.3, -Math.PI * 0.5, -0.9],
      camPos: [0.0, 1.4, 4.4],
      camLookAt: [0.2, 1.6, 0],
      camRollRad: -0.11,
      camFov: 35,
    },
    {
      frame: 14,
      casterPos: [1.6, 1.5, 0.2],
      casterRot: [0.4, -Math.PI * 0.5, 0.3],
      victimPos: [0.4, 2.5, 0],
      victimRot: [-0.4, -Math.PI * 0.3, -1.4],
      camPos: [0.2, 2.3, 3.8],
      camLookAt: [0.4, 2.4, 0],
      camRollRad: 0.13,
      camFov: 34,
      hitImpact: { damagePercent: 3.5, hitlagFrames: 3, jitterIntensity: 0.14, screenShake: 0.2, isFinalFinisher: false },
    },
    {
      frame: 26,
      casterPos: [-1.2, 3.2, -0.2],
      casterRot: [-0.5, Math.PI * 0.5, -0.35],
      victimPos: [0.4, 2.7, 0],
      victimRot: [0.5, Math.PI * 0.6, 1.9],
      camPos: [0.3, 2.6, 3.6],
      camLookAt: [0.4, 2.6, 0],
      camRollRad: -0.14,
      camFov: 33,
      hitImpact: { damagePercent: 3.5, hitlagFrames: 3, jitterIntensity: 0.15, screenShake: 0.22, isFinalFinisher: false },
    },
    {
      frame: 38,
      casterPos: [2.0, 2.7, 0.15],
      casterRot: [0.1, -Math.PI * 0.5, 0.2],
      victimPos: [0.4, 2.8, 0],
      victimRot: [-0.2, -Math.PI * 0.8, -2.5],
      camPos: [0.4, 2.7, 3.5],
      camLookAt: [0.4, 2.7, 0],
      camRollRad: 0.12,
      camFov: 33,
      hitImpact: { damagePercent: 4.0, hitlagFrames: 3, jitterIntensity: 0.16, screenShake: 0.24, isFinalFinisher: false },
    },
    {
      frame: 50,
      casterPos: [-1.4, 2.3, 0.25],
      casterRot: [0.3, Math.PI * 0.4, -0.25],
      victimPos: [0.4, 2.9, 0],
      victimRot: [0.6, Math.PI * 0.2, 3.1],
      camPos: [0.2, 2.8, 3.4],
      camLookAt: [0.4, 2.8, 0],
      camRollRad: -0.16,
      camFov: 32,
      hitImpact: { damagePercent: 4.0, hitlagFrames: 4, jitterIntensity: 0.18, screenShake: 0.26, isFinalFinisher: false },
    },
    {
      frame: 64,
      casterPos: [1.3, 3.3, -0.2],
      casterRot: [-0.3, -Math.PI * 0.5, 0.3],
      victimPos: [0.4, 3.1, 0],
      victimRot: [0, -Math.PI * 0.5, -3.6],
      camPos: [0.4, 3.0, 3.8],
      camLookAt: [0.4, 3.0, 0],
      camRollRad: 0.11,
      camFov: 34,
      hitImpact: { damagePercent: 4.5, hitlagFrames: 5, jitterIntensity: 0.2, screenShake: 0.3, isFinalFinisher: false },
    },
    {
      frame: 82,
      casterPos: [0.4, 4.8, 0],
      casterRot: [1.35, 0, 0],
      victimPos: [0.4, 3.0, 0],
      victimRot: [0.2, -Math.PI * 0.5, -3.14],
      camPos: [0.4, 2.6, 4.6],
      camLookAt: [0.4, 2.4, 0],
      camRollRad: 0,
      camFov: 36,
    },
    {
      frame: 104,
      casterPos: [0.4, 0.5, 0.35],
      casterRot: [-1.45, 0, 0],
      victimPos: [0.4, 0.2, 0],
      victimRot: [0, -Math.PI * 0.5, -1.57],
      camPos: [0.2, 1.1, 3.4],
      camLookAt: [0.4, 0.6, 0],
      camRollRad: -0.13,
      camFov: 32,
      hitImpact: { damagePercent: 18.5, hitlagFrames: 14, jitterIntensity: 0.26, screenShake: 0.55, isFinalFinisher: true },
    },
    {
      frame: 128,
      casterPos: [0.4, 0.85, 0],
      casterRot: [0, 0, 0],
      victimPos: [2.6, 2.2, 0],
      victimRot: [0.2, -Math.PI * 0.5, -2.9],
      camPos: [0.3, 1.8, 4.5],
      camLookAt: [0.9, 1.1, 0],
      camRollRad: 0,
      camFov: 36,
    },
  ],
  finalLaunch: {
    baseKnockback: 74,
    knockbackGrowth: 118,
    launchAngleDeg: 62,
  },
}

function pickStyle(charId: CharacterId): DualActorChoreographyStyle {
  if (charId === 'jinshi') return 'rapid_dash_flurry'
  if (SKY_AIR_RUSH_CHARS.has(charId)) return 'sky_omnislash_slam'
  const prof = resolveUltCinematicProfile(charId)
  const vfx = getCharVfxProfile(charId)
  const h = hashStr(charId, 0x9e3779b9)

  if (prof.themeKey === 'idol_stage') return h % 3 === 0 ? 'spiral_vortex_barrage' : 'idol_spotlight_encore'
  if (prof.themeKey === 'uma_turf' || prof.themeKey === 'neon_highway') return 'highway_ram_launch'
  if (prof.themeKey === 'zhongli_meteor' || prof.themeKey === 'firefly_sam') return 'orbital_drop_crater'
  if (prof.themeKey === 'orbital_space') return h % 2 === 0 ? 'sniper_lockon_execute' : 'orbital_drop_crater'
  if (prof.archetype === 'slash_dimension') {
    if (vfx.motif === 'katana_moon') return h % 2 === 0 ? 'cross_air_slash' : 'rapid_dash_flurry'
    return h % 2 === 0 ? 'rapid_dash_flurry' : 'rising_uppercut_slam'
  }
  if (prof.themeKey === 'gojo_void' || prof.themeKey === 'sukuna_shrine') return 'domain_levitate_crush'
  if (prof.themeKey === 'steve_boom') return 'titan_stomp_meteor'
  return STYLES[h % STYLES.length]
}

const _dualSpecCache = new Map<CharacterId, DualActorCutsceneSpec>()

/**
 * 依據角色特性與雜湊生成「全場 156 名角色皆不重複」的雙人/多人客製化分鏡規格。
 * 同時描述施放者（casterPos/casterRot）、被打的人（victimPos/victimRot）、鏡頭與頓幀閃白時機。
 */
export function resolveCharDualActorSpec(charId: CharacterId): DualActorCutsceneSpec {
  const cached = _dualSpecCache.get(charId)
  if (cached) return cached

  const h1 = hashStr(charId, 0x811c9dc5)
  const h2 = hashStr(`${charId}:anim`, 0x243f6a88)
  const h3 = hashStr(`${charId}:cam`, 0xb7e15162)

  const uniqueStage = resolveCharUniqueStageSpec(charId)
  const style = pickStyle(charId)
  const sb = getUltimateStoryboard(charId)
  const sbFrames = Math.max(96, Math.round((sb.totalDurationMs / 1000) * 60))

  const lightHex = parseInt(uniqueStage.primaryColor.replace('#', ''), 16) || 0x38bdf8
  if (style === 'sky_omnislash_slam') {
    const baseSkyFrames = Math.max(1, SKY_OMNISLASH_SLAM_SPEC.totalDurationFrames)
    const totalDurationFrames = sbFrames
    const fovBias = (h2 % 4)
    const skyKfs: DualActorKeyframe[] = SKY_OMNISLASH_SLAM_SPEC.keyframes.map((k, idx) => ({
      ...k,
      frame:
        idx === SKY_OMNISLASH_SLAM_SPEC.keyframes.length - 1
          ? totalDurationFrames
          : Math.round((k.frame / baseSkyFrames) * totalDurationFrames),
      camFov: THREE.MathUtils.clamp((k.camFov ?? 34) + (fovBias - 1), 32, 36),
    }))
    const signatureKey = [charId, style, totalDurationFrames, uniqueStage.primaryColor, fovBias].join('|')
    const spec: DualActorCutsceneSpec = {
      moveId: `ult.${charId}.${style}`,
      charId,
      style,
      totalDurationFrames,
      signatureKey,
      environment: {
        backdropHex: uniqueStage.backdropHex,
        lightHex,
        fogHex: uniqueStage.fogHex,
        showGrid: false,
        showSpeedLines: true,
      },
      keyframes: skyKfs,
      finalLaunch: SKY_OMNISLASH_SLAM_SPEC.finalLaunch,
    }
    _dualSpecCache.set(charId, spec)
    return spec
  }

  const totalDurationFrames = sbFrames
  const hitCount = 3 + (h2 % 3) // 3..5 hits
  const hitGain = ((h1 >>> 5) % 9) * 0.08
  const flipSign = h2 & 1 ? 1 : -1
  const arcLift = 1.6 + ((h3 % 9) * 0.28)
  // 收緊電影焦距與距離（Z = 3.4 ~ 4.6、FOV = 32° ~ 36°、荷蘭角 ±6° ~ ±10°）
  const camZoom = r2(3.4 + (((h2 >>> 4) % 13) * 0.09))
  const rollAmp = r2(0.11 + (((h3 >>> 3) % 5) * 0.015))
  const zSwirl = 0.22 + (((h1 >>> 9) % 6) * 0.12)

  const keyframes: DualActorKeyframe[] = []

  // Frame 0：施放者與受擊者同時傳送進客製化場景（維持適中構圖間距）
  const f0CasterX = -1.75 - ((h1 % 3) * 0.15)
  const f0VictimX = 1.25 + ((h2 % 3) * 0.15)
  keyframes.push({
    frame: 0,
    casterPos: [r2(f0CasterX), r2(0.15 + (h3 % 3) * 0.15), r2(0.1 * flipSign)],
    casterRot: [0, 0, r2(-0.12 * flipSign)],
    casterScale: 1,
    victimPos: [r2(f0VictimX), r2(0.45 + (h1 % 3) * 0.18), 0],
    victimRot: [r2(0.12 * flipSign), 0, r2(-0.28)],
    camPos: [r2(0.2 * flipSign), r2(1.45 + (h2 % 3) * 0.22), r2(THREE.MathUtils.clamp(camZoom + 0.6, 3.4, 4.6))],
    camLookAt: [r2(0.35), r2(1.0), 0],
    camRollRad: r2(rollAmp * flipSign),
    camFov: 33 + (h1 % 4),
  })

  const midSteps = hitCount - 1
  for (let idx = 0; idx < midSteps; idx++) {
    const prog = (idx + 1) / (hitCount + 0.35)
    const frame = Math.round(totalDurationFrames * prog)
    const side = idx % 2 === 0 ? 1 : -1
    let cPos: [number, number, number] = [0, 1.5, 0]
    let cRot: [number, number, number] = [0, 0, 0]
    let vPos: [number, number, number] = [1.4, arcLift, 0]
    let vRot: [number, number, number] = [0.4 * side, 0.35 * idx, -1.1 * side]

    switch (style) {
      case 'cross_air_slash':
      case 'rapid_dash_flurry': {
        cPos = [r2(1.4 * side + (idx * 0.25)), r2(1.4 + arcLift * (0.45 + 0.2 * idx)), r2(zSwirl * side)]
        cRot = [r2(-0.28 * side), r2(0.35 * side), r2(0.32 * side)]
        vPos = [r2(1.35 + idx * 0.16), r2(1.6 + arcLift * 0.55), r2(-0.15 * side)]
        vRot = [r2(0.45 * side), r2(0.55 * (idx + 1) * flipSign), r2(-1.15 - 0.55 * idx)]
        break
      }
      case 'rising_uppercut_slam':
      case 'titan_stomp_meteor': {
        const climb = 0.8 + idx * 1.15
        cPos = [r2(0.75 + idx * 0.22), r2(climb), r2(0.2 * side)]
        cRot = [r2(-0.35 - idx * 0.12), r2(0.2 * side), r2(0.25 * side)]
        vPos = [r2(1.5 + idx * 0.12), r2(climb + 0.65), 0]
        vRot = [r2(0.65 * side), r2(0.4 * idx), r2(-1.4 * (idx + 1))]
        break
      }
      case 'orbital_drop_crater':
      case 'sniper_lockon_execute': {
        cPos = [r2(-1.25 + idx * 0.28), r2(1.55 + (h2 % 2) * 0.35), r2(0.35 * side)]
        cRot = [r2(0.18), r2(0.15 * side), r2(-0.14 * side)]
        vPos = [r2(1.35 + idx * 0.14), r2(1.45 + (midSteps - idx) * 0.25), r2(0.12 * side)]
        vRot = [r2(-0.45 * side), r2(0.75 * idx), r2(-0.85 - 0.45 * idx)]
        break
      }
      case 'highway_ram_launch': {
        cPos = [r2(-1.2 + idx * 1.15), r2(0.45 + 0.25 * idx), r2(0.3 * side)]
        cRot = [0, 0, r2(-0.22 - 0.08 * idx)]
        vPos = [r2(1.45 + idx * 0.55), r2(1.05 + 0.5 * idx), r2(-0.2 * side)]
        vRot = [r2(0.35 * side), r2(0.7 * idx), r2(-1.6 * (idx + 1))]
        break
      }
      case 'domain_levitate_crush':
      case 'spiral_vortex_barrage':
      case 'idol_spotlight_encore': {
        const ang = (idx + 1) * 1.55 * flipSign
        cPos = [r2(Math.cos(ang) * 1.7), r2(1.5 + Math.sin(ang) * 0.7), r2(Math.sin(ang) * 0.8)]
        cRot = [r2(0.2 * side), r2(ang * 0.4), r2(0.25 * side)]
        vPos = [r2(1.1 + idx * 0.15), r2(1.85 + 0.25 * side), 0]
        vRot = [r2(0.5 * side), r2(ang), r2(-1.05 - 0.5 * idx)]
        break
      }
    }

    keyframes.push({
      frame,
      casterPos: cPos,
      casterRot: cRot,
      casterScale: r2(1 + (idx % 2 === 0 ? 0.06 : 0.12)),
      victimPos: vPos,
      victimRot: vRot,
      camPos: [r2(0.55 * side), r2(vPos[1] * 0.78 + 0.35), r2(THREE.MathUtils.clamp(camZoom + 0.25 - idx * 0.12, 3.3, 4.5))],
      camLookAt: [r2((cPos[0] + vPos[0]) * 0.52), r2(vPos[1] * 0.88), 0],
      camRollRad: r2(THREE.MathUtils.clamp(rollAmp * side * (1 + idx * 0.12), -0.18, 0.18)),
      camFov: 32 + ((h3 + idx * 2) % 5),
      hitImpact: {
        damagePercent: r2(6.5 + hitGain * 4 + idx * 1.5),
        hitlagFrames: 4 + (idx % 3),
        jitterIntensity: r2(0.12 + idx * 0.025),
        screenShake: r2(0.26 + idx * 0.08),
        isFinalFinisher: false,
      },
    })
  }

  // 終結一擊關鍵影格
  const finFrame = totalDurationFrames - 12
  keyframes.push({
    frame: finFrame,
    casterPos: [r2(1.15 + ((h1 % 4) * 0.12)), r2(style === 'orbital_drop_crater' ? 2.1 : 1.35), r2(0.28 * flipSign)],
    casterRot: [r2(-0.85), 0, r2(0.24 * flipSign)],
    casterScale: 1.14,
    victimPos: [r2(1.95 + ((h2 % 4) * 0.15)), r2(1.05 + ((h3 % 3) * 0.2)), 0],
    victimRot: [r2(0.35 * flipSign), r2(Math.PI * 0.45 * flipSign), r2(-2.35 - ((h1 % 5) * 0.18))],
    camPos: [r2(0.85 * flipSign), r2(1.45), r2(THREE.MathUtils.clamp(camZoom - 0.15, 3.2, 4.4))],
    camLookAt: [r2(1.75), r2(1.1), 0],
    camRollRad: r2(THREE.MathUtils.clamp(-rollAmp * 1.25 * flipSign, -0.18, 0.18)),
    camFov: 32 + (h2 % 4),
    hitImpact: {
      damagePercent: r2(16 + (h1 % 8)),
      hitlagFrames: 10 + (h3 % 4),
      jitterIntensity: r2(0.22 + ((h2 % 4) * 0.02)),
      screenShake: r2(0.55 + ((h1 % 3) * 0.12)),
      isFinalFinisher: true,
    },
  })

  // 收招回拉鏡（銜接主舞台擊飛）
  keyframes.push({
    frame: totalDurationFrames,
    casterPos: [0.4, 0.9, 0],
    casterRot: [0, 0, 0],
    casterScale: 1,
    victimPos: [2.8, 1.85, 0],
    victimRot: [0.2, 0, -2.9],
    camPos: [0.3, 1.9, 4.5],
    camLookAt: [0.9, 1.0, 0],
    camRollRad: 0,
    camFov: 36,
  })

  const launchAngleDeg =
    style === 'highway_ram_launch'
      ? 24 + (h1 % 11)
      : style === 'orbital_drop_crater' || style === 'titan_stomp_meteor'
        ? 46 + (h2 % 12)
        : 34 + (h3 % 14)

  const signatureKey = [
    charId,
    style,
    totalDurationFrames,
    hitCount,
    r2(arcLift),
    r2(camZoom),
    r2(rollAmp),
    r2(zSwirl),
    launchAngleDeg,
    flipSign,
    keyframes.map((k) => `${k.frame}:${k.casterPos.join(',')}:${k.victimPos.join(',')}`).join(';'),
  ].join('|')

  const spec: DualActorCutsceneSpec = {
    moveId: `ult.${charId}.${style}`,
    charId,
    style,
    totalDurationFrames,
    signatureKey,
    environment: {
      backdropHex: uniqueStage.backdropHex,
      lightHex,
      fogHex: uniqueStage.fogHex,
      showGrid: style === 'domain_levitate_crush' || style === 'sniper_lockon_execute',
      showSpeedLines: style !== 'domain_levitate_crush',
    },
    keyframes,
    finalLaunch: {
      baseKnockback: 18 + (h1 % 5) * 0.4,
      knockbackGrowth: 18.5,
      launchAngleDeg,
    },
  }
  _dualSpecCache.set(charId, spec)
  return spec
}

/**
 * 雙軌 / 即時大招動畫驅動器（CinematicDualActorAnimator，零每幀記憶體配置）：
 * 1. `DUAL_TRACK`：同時把施放者與 1～7 名受擊者帶進 `isolatedStageManager.cinematicScene`，
 *    透過代理槽位（slotGroup）演繹獨立雙軌關鍵影格、多人扇形展開、受擊頓幀抖動與材質閃白。
 * 2. `LIVE_ACCENT`：即時自由混戰型大招在獨立雙場景上演時，提供每位角色專屬運鏡微偏、
 *    與命中瞬間的即時受擊者震動閃白。
 */
export class CinematicDualActorAnimator {
  private mode: CinematicDualActorMode = 'IDLE'
  private activeSpec: DualActorCutsceneSpec | null = null
  private activeCamSpec: CharCameraAndReturnSpec | null = null
  private activeSpectacle: UltSpectacleKind | null = null
  private activeDeliveryMode: UltDialogueDeliveryMode = 'SPEAK_WHILE_STRIKING'
  private activeCasterId: FighterId | null = null
  private readonly activeVictimIds: FighterId[] = []

  public readonly latestSlashPulse = {
    seq: 0,
    x: 0,
    y: 0,
    z: 0,
    angleRad: 0,
    isFinisher: false,
  }
  private elapsedFrames = 0
  private nextKfIdx = 0
  private dirSign: 1 | -1 = 1

  private dualJitterFrames = 0
  private dualJitterAmp = 0
  private dualFlashFrames = 0
  private dualHitstopFrames = 0
  private hitPulseSec = 0
  private hitPunchTimerSec = 0
  private camTrauma = 0
  private studioTimeSec = 0

  private activeStoryboard: CharacterUltStoryboard | null = null
  private activeShotIdx = -1
  private activeMotionStyle: StoryboardMotionStyle = 'dash_rush'
  private activePreset: UltShotCamPreset = 'two_shot_center'
  private readonly _shotAnchorOrigin = new THREE.Vector3()
  private readonly _prevSpherical = { az: 0, el: 6, dist: 6.5, fov: 40 }

  private hasEntrySeed = false
  private entryElapsedMs = 0
  private entryStartFov = 42
  private entryStartRollRad = 0
  private readonly _entryStartPos = new THREE.Vector3()
  private readonly _entryStartLook = new THREE.Vector3()
  private readonly _lastCamLookAt = new THREE.Vector3()
  private lastCamRollRad = 0

  private readonly _victimMaterials: CachedVictimMaterial[] = []
  private readonly _liveReactions = new Map<FighterId, LiveReactionState>()

  // 零配置暫存向量與四元數
  private readonly _baseCasterPos = new THREE.Vector3()
  private readonly _baseVictimPos = new THREE.Vector3()
  private readonly _langPos = new THREE.Vector3()
  private readonly _langLook = new THREE.Vector3()
  private readonly _camDesiredPos = new THREE.Vector3()
  private readonly _camDesiredLook = new THREE.Vector3()
  private readonly _smoothCamPos = new THREE.Vector3(0, 2.0, 7.2)
  private readonly _smoothCamLook = new THREE.Vector3(0, 1.6, 0)
  private smoothCamFov = 40
  private smoothCamRoll = 0
  private camDampInitialized = false
  private readonly _camRight = new THREE.Vector3()
  private readonly _camUp = new THREE.Vector3()
  private readonly _camFwd = new THREE.Vector3()
  private readonly _rollAxis = new THREE.Vector3(0, 0, 1)
  private readonly _rollQuat = new THREE.Quaternion()
  private readonly _handheldPos = new THREE.Vector3()
  private readonly _traumaPos = new THREE.Vector3()
  private readonly _actorCheckPos = new THREE.Vector3()
  private readonly _projVec = new THREE.Vector3()
  private readonly _pushDir = new THREE.Vector3()
  private readonly _pullVec = new THREE.Vector3()
  private readonly _camCtx: ShotCameraContext = {
    dirSign: 1,
    aspect: 16 / 9,
    shotDurationSec: 2,
    shotElapsedSec: 0,
    totalElapsedSec: 0,
    isFinalShot: false,
    liveStageMode: false,
    anchorOrigin: new THREE.Vector3(),
    casterPos: new THREE.Vector3(),
    victimPos: new THREE.Vector3(),
    bboxMid: new THREE.Vector3(),
    spanX: 3,
    spanY: 2,
    prevAz: 0,
    prevEl: 6,
    prevDist: 6.5,
    prevFov: 40,
    hitPunch01: 0,
  }
  private readonly _camOut: ShotCameraSampleOut = {
    pos: new THREE.Vector3(),
    look: new THREE.Vector3(),
    fov: 40,
    roll: 0,
    az: 0,
    el: 6,
    dist: 6.5,
    handheldMult: 1,
    isTwoShot: true,
    maxDegPerSec: 60,
    activePreset: 'two_shot_center',
  }

  public get currentMode(): CinematicDualActorMode {
    return this.mode
  }

  public get isRunning(): boolean {
    return this.mode !== 'IDLE'
  }

  constructor(private readonly stageManager: IsolatedCinematicStageManager) { }

  public isControllingSlot(fighterId: FighterId): boolean {
    if (this.mode !== 'DUAL_TRACK') return false
    if (fighterId === this.activeCasterId) return true
    return this.activeVictimIds.includes(fighterId)
  }

  public getVictimFlashFactor(fighterId: FighterId): number {
    if (this.mode === 'DUAL_TRACK') {
      if (this.dualFlashFrames > 0 && this.activeVictimIds.includes(fighterId)) {
        return Math.min(1, this.dualFlashFrames / 5)
      }
      return 0
    }
    const lr = this._liveReactions.get(fighterId)
    if (!lr || lr.flashFrames <= 0) return 0
    return Math.min(1, lr.flashFrames / Math.max(1, lr.maxFlashFrames))
  }

  public seedEntryCamera(camPos: THREE.Vector3, camLookAt: THREE.Vector3, fov: number, rollRad = 0) {
    this._entryStartPos.copy(camPos)
    this._entryStartLook.copy(camLookAt)
    this.entryStartFov = Number.isFinite(fov) ? fov : 42
    this.entryStartRollRad = Number.isFinite(rollRad) ? rollRad : 0
    this.entryElapsedMs = 0
    this.hasEntrySeed = true
  }

  public getLastCameraRollRad(): number {
    return this.lastCamRollRad
  }

  public getLastCameraLookAt(out: THREE.Vector3): THREE.Vector3 {
    return out.copy(this._lastCamLookAt)
  }

  public getActiveShotIndex(): number {
    return this.activeShotIdx
  }

  public getActiveCamPreset(): UltShotCamPreset {
    return this.activePreset
  }

  public isHitstopFrozen(): boolean {
    return this.dualHitstopFrames > 0
  }

  public getLastCameraSpherical(): { az: number; el: number; dist: number; fov: number; roll: number } {
    return {
      az: this._camOut.az,
      el: this._camOut.el,
      dist: this._camOut.dist,
      fov: this.smoothCamFov,
      roll: this.lastCamRollRad,
    }
  }

  public startDualTrack(
    charId: CharacterId,
    casterId: FighterId,
    victimIds: readonly FighterId[],
    facingSign: 1 | -1,
  ) {
    this.stop()
    const spec = resolveCharDualActorSpec(charId)
    this.mode = 'DUAL_TRACK'
    this.activeSpec = spec
    this.activeStoryboard = getUltimateStoryboard(charId)
    this.activeShotIdx = -1
    this.activeCamSpec = resolveCharCameraSpec(charId)
    this.activeSpectacle = resolveCharUniqueStageSpec(charId).spectacleKind
    this.activeDeliveryMode = resolveUltStoryScript(charId).deliveryMode
    this.activeCasterId = casterId
    this.activeVictimIds.length = 0
    for (let i = 0; i < victimIds.length; i++) {
      if (victimIds[i] !== casterId) this.activeVictimIds.push(victimIds[i])
    }
    this.elapsedFrames = 0
    this.nextKfIdx = 0
    this.dirSign = facingSign
    this.dualJitterFrames = 0
    this.dualJitterAmp = 0
    this.dualFlashFrames = 0
    this.dualHitstopFrames = 0
    this.hitPulseSec = 0
    this.hitPunchTimerSec = 0
    this.camTrauma = 0
    this.studioTimeSec = 0

    this.cacheVictimMaterials(this.activeVictimIds)

    if (spec.keyframes.length > 0) {
      this.applyDualKeyframe(spec.keyframes[0], spec.keyframes[0], 0)
    }
  }

  public startLiveAccent(charId: CharacterId, casterId: FighterId, facingSign: 1 | -1) {
    this.stop()
    const spec = resolveCharDualActorSpec(charId)
    this.mode = 'LIVE_ACCENT'
    this.activeSpec = spec
    this.activeCamSpec = resolveCharCameraSpec(charId)
    this.activeSpectacle = resolveCharUniqueStageSpec(charId).spectacleKind
    this.activeDeliveryMode = resolveUltStoryScript(charId).deliveryMode
    this.activeCasterId = casterId
    this.activeVictimIds.length = 0
    this.elapsedFrames = 0
    this.nextKfIdx = 0
    this.dirSign = facingSign
  }

  public triggerLiveHitReaction(victimId: FighterId, jitterAmp = 0.14, flashFrames = 6) {
    if (this.mode !== 'LIVE_ACCENT' || !this.stageManager.hasActor(victimId)) return
    let slot = this._liveReactions.get(victimId)
    if (!slot) {
      slot = { jitterFrames: 0, jitterAmp: 0, flashFrames: 0, maxFlashFrames: 6, tumbleRoll: 0 }
      this._liveReactions.set(victimId, slot)
    }
    slot.jitterFrames = Math.max(slot.jitterFrames, flashFrames + 4)
    slot.jitterAmp = Math.max(slot.jitterAmp, jitterAmp)
    slot.flashFrames = flashFrames
    slot.maxFlashFrames = flashFrames
    slot.tumbleRoll = (Math.random() > 0.5 ? 1 : -1) * (0.35 + Math.random() * 0.35)
    this.ensureVictimMaterialCached(victimId)
    const vSlot = this.stageManager.getSlotGroup(victimId)
    this.latestSlashPulse.seq += 1
    this.latestSlashPulse.x = vSlot ? vSlot.position.x : 0
    this.latestSlashPulse.y = vSlot ? vSlot.position.y + 0.65 : 1.6
    this.latestSlashPulse.z = vSlot ? vSlot.position.z : 0
    this.latestSlashPulse.angleRad = (Math.random() - 0.5) * 2.4
    this.latestSlashPulse.isFinisher = flashFrames >= 7
  }

  public updateDualTrack(
    rawDeltaSec: number,
    onHitImpact?: (impact: DualActorHitImpact, victimIds: readonly FighterId[]) => void,
    onCompleted?: (spec: DualActorCutsceneSpec, dirSign: 1 | -1, victimIds: readonly FighterId[]) => void,
  ): boolean {
    if (this.mode !== 'DUAL_TRACK' || !this.activeSpec) return false
    if (useGameStore.getState().paused) return true

    const spec = this.activeSpec
    const dt = Math.min(0.05, Math.max(0.001, rawDeltaSec))
    const frameStep = Math.min(3.5, Math.max(0.05, dt * 60))

    // 命中停格：雙方同時停格 3~6 幀（不推動時間與動作），強化打擊重量感
    if (this.dualHitstopFrames > 0) {
      this.dualHitstopFrames = Math.max(0, this.dualHitstopFrames - frameStep)
      const freezeIdx = Math.max(0, Math.min(spec.keyframes.length - 1, this.nextKfIdx - 1))
      const kFreeze = spec.keyframes[freezeIdx]
      if (kFreeze) {
        this.publishCurrentActorPoses(spec.charId, true)
      }
      return true
    }

    this.studioTimeSec += dt
    this.hitPulseSec = Math.max(0, this.hitPulseSec - dt)
    this.hitPunchTimerSec = Math.max(0, this.hitPunchTimerSec - dt)
    this.camTrauma = Math.max(0, this.camTrauma - dt / 0.25)

    this.elapsedFrames += frameStep
    if (this.hasEntrySeed) this.entryElapsedMs += frameStep * (1000 / 60)

    const kfs = spec.keyframes
    const prog01 = THREE.MathUtils.clamp(this.elapsedFrames / Math.max(1, spec.totalDurationFrames), 0, 1)
    const holdBuild = this.activeDeliveryMode === 'SPEAK_THEN_STRIKE' && prog01 < 0.62
    while (this.nextKfIdx < kfs.length && this.elapsedFrames >= kfs[this.nextKfIdx].frame) {
      const kf = kfs[this.nextKfIdx]
      if (kf.hitImpact) {
        this.dualJitterFrames = holdBuild ? Math.max(2, Math.round(kf.hitImpact.hitlagFrames * 0.45)) : kf.hitImpact.hitlagFrames + 4
        this.dualJitterAmp = holdBuild ? kf.hitImpact.jitterIntensity * 0.38 : kf.hitImpact.jitterIntensity
        this.dualFlashFrames = holdBuild && !kf.hitImpact.isFinalFinisher ? 2 : 6
        this.dualHitstopFrames = kf.hitImpact.isFinalFinisher ? 6 : (this.activeMotionStyle === 'air_flurry' ? 3 : 4)
        this.hitPulseSec = 0.15
        this.hitPunchTimerSec = 0.16
        this.camTrauma = Math.min(1, this.camTrauma + (kf.hitImpact.isFinalFinisher ? 0.92 : 0.58))
        this.latestSlashPulse.seq += 1
        this.latestSlashPulse.x = this._baseVictimPos.x
        this.latestSlashPulse.y = this._baseVictimPos.y + 0.55
        this.latestSlashPulse.z = this._baseVictimPos.z
        this.latestSlashPulse.angleRad = (this.nextKfIdx % 2 === 0 ? 1 : -1) * (0.45 + (this.nextKfIdx % 3) * 0.45) * this.dirSign
        this.latestSlashPulse.isFinisher = kf.hitImpact.isFinalFinisher
        onHitImpact?.(kf.hitImpact, this.activeVictimIds)
      }
      this.nextKfIdx++
    }

    const prevIdx = Math.max(0, this.nextKfIdx - 1)
    const nextIdx = Math.min(kfs.length - 1, this.nextKfIdx)
    const kfA = kfs[prevIdx]
    const kfB = kfs[nextIdx]
    let alpha = 0
    if (kfB.frame > kfA.frame) {
      alpha = THREE.MathUtils.clamp((this.elapsedFrames - kfA.frame) / (kfB.frame - kfA.frame), 0, 1)
      alpha = alpha * alpha * (3 - 2 * alpha)
    }

    this.applyDualKeyframe(kfA, kfB, alpha, dt)
    this.applyDualHitReactions(frameStep)

    if (this.elapsedFrames >= spec.totalDurationFrames) {
      const finishedSpec = spec
      const dir = this.dirSign
      const vCopy = this.activeVictimIds.slice()
      this.stop()
      onCompleted?.(finishedSpec, dir, vCopy)
      return false
    }
    return true
  }

  public updateLiveAccent(rawDeltaSec: number, cinCam: THREE.PerspectiveCamera, stageProgress01 = 0.5) {
    if (this.mode !== 'LIVE_ACCENT' || !this.activeSpec) return
    const spec = this.activeSpec
    const camSpec = this.activeCamSpec
    const frameStep = Math.min(3.5, Math.max(0.05, rawDeltaSec * 60))
    this.elapsedFrames = (this.elapsedFrames + frameStep) % Math.max(1, spec.totalDurationFrames)
    if (this.hasEntrySeed) this.entryElapsedMs += frameStep * (1000 / 60)

    const kfs = spec.keyframes
    let kfA = kfs[0]
    let kfB = kfs[kfs.length - 1]
    for (let i = 0; i < kfs.length - 1; i++) {
      if (this.elapsedFrames >= kfs[i].frame && this.elapsedFrames <= kfs[i + 1].frame) {
        kfA = kfs[i]
        kfB = kfs[i + 1]
        break
      }
    }

    const span = Math.max(1, kfB.frame - kfA.frame)
    const u = THREE.MathUtils.clamp((this.elapsedFrames - kfA.frame) / span, 0, 1)
    const t = u * u * (3 - 2 * u)
    const dir = this.dirSign

    // 結合 12 種運鏡語言 ＋ 6 種專屬 Zoom-In / Zoom-Out 程度（安全保持在可讀對戰框內）
    let roll = THREE.MathUtils.lerp(kfA.camRollRad ?? 0, kfB.camRollRad ?? 0, t) * dir * 0.35
    let shiftX = THREE.MathUtils.lerp(kfA.camPos[0], kfB.camPos[0], t) * dir * 0.16
    let shiftY = (THREE.MathUtils.lerp(kfA.camPos[1], kfB.camPos[1], t) - 1.4) * 0.14
    let shiftZ = 0
    let fovTarget = THREE.MathUtils.lerp(kfA.camFov ?? 40, kfB.camFov ?? 40, t)

    if (camSpec) {
      const sample = evaluateLanguageCameraMotion(camSpec, stageProgress01, dir, true, this._langPos, this._langLook)
      shiftX += this._langPos.x
      shiftY += this._langPos.y
      shiftZ += this._langPos.z
      roll = sample.rollRad
      fovTarget = sample.targetFov
    }

    this._camRight.set(1, 0, 0).applyQuaternion(cinCam.quaternion)
    this._camUp.set(0, 1, 0).applyQuaternion(cinCam.quaternion)
    cinCam.position.addScaledVector(this._camRight, shiftX)
    cinCam.position.addScaledVector(this._camUp, shiftY)
    cinCam.position.z = Math.max(7.2, cinCam.position.z + shiftZ)

    if (this.hasEntrySeed && camSpec && this.entryElapsedMs < camSpec.entryCamBlendMs) {
      const eRaw = THREE.MathUtils.clamp(this.entryElapsedMs / Math.max(1, camSpec.entryCamBlendMs), 0, 1)
      const eEase = 1 - Math.pow(1 - eRaw, 3)
      cinCam.position.lerpVectors(this._entryStartPos, cinCam.position, eEase)
      fovTarget = THREE.MathUtils.lerp(this.entryStartFov, fovTarget, eEase)
      roll = THREE.MathUtils.lerp(this.entryStartRollRad, roll, eEase)
    }

    if (Math.abs(roll) > 0.0005) {
      this._rollQuat.setFromAxisAngle(this._rollAxis, roll)
      cinCam.quaternion.multiply(this._rollQuat)
    }
    const clampedFov = THREE.MathUtils.clamp(fovTarget, 26, 56)
    if (Math.abs(cinCam.fov - clampedFov) > 0.05) {
      cinCam.fov = clampedFov
      cinCam.updateProjectionMatrix()
    }

    // 記錄此幀在 `cinematicScene` 中的注視點與荷蘭角，供退場瞬間 0 幀接力還原主舞台
    this._camFwd.set(0, 0, -1).applyQuaternion(cinCam.quaternion)
    this._lastCamLookAt.copy(cinCam.position).addScaledVector(this._camFwd, 12)
    this.lastCamRollRad = roll

    // 施放者槽位加上角色專屬動作張力姿態
    if (this.activeCasterId) {
      const cSlot = this.stageManager.getSlotGroup(this.activeCasterId)
      if (cSlot) {
        const rz = THREE.MathUtils.lerp(kfA.casterRot[2], kfB.casterRot[2], t) * dir * 0.45
        const sc = THREE.MathUtils.lerp(kfA.casterScale ?? 1, kfB.casterScale ?? 1, t)
        cSlot.rotation.set(0, 0, rz)
        cSlot.scale.setScalar(sc)
      }
    }

    // 即時模式受擊者程序化反應：頓幀高頻抖動＋受擊後仰＋材質閃白
    this._liveReactions.forEach((lr, fid) => {
      const slot = this.stageManager.getSlotGroup(fid)
      if (lr.jitterFrames > 0) {
        lr.jitterFrames -= frameStep
        if (slot) {
          slot.position.x += (Math.random() - 0.5) * 2 * lr.jitterAmp
          slot.position.y += (Math.random() - 0.5) * 2 * lr.jitterAmp
          slot.rotation.z = lr.tumbleRoll * (lr.jitterFrames / 10)
        }
      } else if (slot) {
        slot.rotation.z = 0
      }

      if (lr.flashFrames > 0) {
        lr.flashFrames -= frameStep
        this.applyWhiteFlashForFighter(fid, Math.min(1, lr.flashFrames / Math.max(1, lr.maxFlashFrames)))
        if (lr.flashFrames <= 0) {
          this.restoreMaterialsForFighter(fid)
        }
      }
    })
  }

  public stop() {
    this.restoreAllMaterials()
    clearAllUltActorPoses()
    this._victimMaterials.length = 0
    this._liveReactions.clear()
    this.activeSpec = null
    this.activeStoryboard = null
    this.activeShotIdx = -1
    this.activeCamSpec = null
    this.activeSpectacle = null
    this.activeCasterId = null
    this.activeVictimIds.length = 0
    this.elapsedFrames = 0
    this.nextKfIdx = 0
    this.dualJitterFrames = 0
    this.dualJitterAmp = 0
    this.dualFlashFrames = 0
    this.dualHitstopFrames = 0
    this.hitPulseSec = 0
    this.hitPunchTimerSec = 0
    this.camTrauma = 0
    this.studioTimeSec = 0
    this.hasEntrySeed = false
    this.entryElapsedMs = 0
    this.camDampInitialized = false
    this.smoothCamFov = 40
    this.smoothCamRoll = 0
    this.lastCamRollRad = 0
    this.mode = 'IDLE'
  }

  private lastShotT01 = 0
  private lastLaunchT01 = 0

  private publishCurrentActorPoses(charId: CharacterId, frozen: boolean) {
    const pulse01 = this.hitPulseSec > 0 ? THREE.MathUtils.clamp(this.hitPulseSec / 0.15, 0, 1) : 0
    if (this.activeCasterId) {
      setUltActorPose(this.activeCasterId, {
        role: 'caster',
        charId,
        motion: this.activeMotionStyle,
        shotIdx: Math.max(0, this.activeShotIdx),
        shotT01: this.lastShotT01,
        hitPulse01: pulse01,
        hitstopFreeze: frozen,
        launchT01: 0,
        elapsedSec: this.studioTimeSec,
      })
    }
    for (let i = 0; i < this.activeVictimIds.length; i++) {
      setUltActorPose(this.activeVictimIds[i], {
        role: 'victim',
        charId,
        motion: this.activeMotionStyle,
        shotIdx: Math.max(0, this.activeShotIdx),
        shotT01: this.lastShotT01,
        hitPulse01: pulse01,
        hitstopFreeze: frozen,
        launchT01: this.lastLaunchT01,
        elapsedSec: this.studioTimeSec,
      })
    }
  }

  private applyDualKeyframe(a: DualActorKeyframe, b: DualActorKeyframe, t: number, rawDeltaSec = 1 / 60) {
    const dir = this.dirSign
    const groundOffsetY = 1.05
    const spec = this.activeSpec
    const spectacle = this.activeSpectacle
    const totalFrames = Math.max(1, spec?.totalDurationFrames ?? 96)
    const progress01 = THREE.MathUtils.clamp(this.elapsedFrames / totalFrames, 0, 1)
    const sb = this.activeStoryboard ?? (spec ? getUltimateStoryboard(spec.charId) : null)

    let curShot: StoryboardShot | null = null
    let shotIdx = 0
    let shotT01 = progress01
    let shotElapsedSec = 0
    let shotDurationSec = (sb?.totalDurationMs ?? 4500) / 1000
    let isFinalShot = true
    if (sb && sb.shots.length > 0) {
      const elapsedMs = progress01 * sb.totalDurationMs
      shotIdx = sb.shots.length - 1
      for (let i = 0; i < sb.shots.length; i++) {
        const sh = sb.shots[i]
        if (elapsedMs >= sh.startMs && elapsedMs < sh.endMs) {
          shotIdx = i
          break
        }
      }
      curShot = sb.shots[shotIdx]!
      const spanMs = Math.max(120, curShot.endMs - curShot.startMs)
      shotElapsedSec = Math.max(0, (elapsedMs - curShot.startMs) / 1000)
      shotDurationSec = spanMs / 1000
      shotT01 = THREE.MathUtils.clamp((elapsedMs - curShot.startMs) / spanMs, 0, 1)
      isFinalShot = shotIdx === sb.shots.length - 1
    }

    const curMotion: StoryboardMotionStyle = curShot?.motionStyle ?? 'dash_rush'
    const launchT01 = isFinalShot && progress01 > 0.8 ? THREE.MathUtils.clamp((progress01 - 0.8) / 0.2, 0, 1) : 0
    this.activeMotionStyle = curMotion
    this.lastShotT01 = shotT01
    this.lastLaunchT01 = launchT01
    const allowLargeWholeRot = curMotion === 'sky_slam' || launchT01 > 0.001

    this._baseCasterPos.set(
      THREE.MathUtils.lerp(a.casterPos[0], b.casterPos[0], t) * dir,
      THREE.MathUtils.lerp(a.casterPos[1], b.casterPos[1], t) + groundOffsetY,
      THREE.MathUtils.lerp(a.casterPos[2], b.casterPos[2], t),
    )

    if (spec?.charId === 'luigi' && shotIdx === 2 && shotT01 < 0.72) {
      this._baseCasterPos.x -= dir * (shotT01 / 0.72) * 1.15
    }

    if (this.activeCasterId) {
      const cSlot = this.stageManager.getSlotGroup(this.activeCasterId)
      if (cSlot) {
        cSlot.position.copy(this._baseCasterPos)
        let crx = THREE.MathUtils.lerp(a.casterRot[0], b.casterRot[0], t)
        let cry = THREE.MathUtils.lerp(a.casterRot[1], b.casterRot[1], t) * dir
        let crz = THREE.MathUtils.lerp(a.casterRot[2], b.casterRot[2], t) * dir
        if (!allowLargeWholeRot) {
          crx = THREE.MathUtils.clamp(crx, -0.5, 0.5)
          cry = THREE.MathUtils.clamp(cry, -0.5, 0.5)
          crz = THREE.MathUtils.clamp(crz, -0.5, 0.5)
        }
        cSlot.rotation.set(crx, cry, crz)
        let sc = THREE.MathUtils.lerp(a.casterScale ?? 1, b.casterScale ?? 1, t)
        if (spectacle === 'giant_stomp') {
          sc = progress01 < 0.14 ? THREE.MathUtils.lerp(1, 3.2, progress01 / 0.14) : 3.2
          cSlot.position.y += 1.15
        }
        cSlot.scale.setScalar(sc)
      }
    }

    this._baseVictimPos.set(
      THREE.MathUtils.lerp(a.victimPos[0], b.victimPos[0], t) * dir,
      THREE.MathUtils.lerp(a.victimPos[1], b.victimPos[1], t) + groundOffsetY,
      THREE.MathUtils.lerp(a.victimPos[2], b.victimPos[2], t),
    )
    const vRotX = THREE.MathUtils.lerp(a.victimRot[0], b.victimRot[0], t)
    const vRotY = THREE.MathUtils.lerp(a.victimRot[1], b.victimRot[1], t) * dir
    const vRotZ = THREE.MathUtils.lerp(a.victimRot[2], b.victimRot[2], t) * dir

    const totalV = this.activeVictimIds.length
    for (let i = 0; i < totalV; i++) {
      const vSlot = this.stageManager.getSlotGroup(this.activeVictimIds[i])
      if (!vSlot) continue
      const spreadX = i * 0.46 * dir
      const spreadY = ((i % 3) - 0.5) * 0.34
      const spreadZ = (i - (totalV - 1) * 0.5) * 0.45

      if (spec?.charId === 'luigi' && shotIdx === 1) {
        const pull = shotT01
        vSlot.position.set(
          THREE.MathUtils.lerp(this._baseVictimPos.x + spreadX, this._baseCasterPos.x + dir * 1.15, pull * 0.72),
          this._baseVictimPos.y + spreadY,
          spreadZ - pull * 0.65,
        )
        vSlot.rotation.set(0.18, 0.25, Math.sin(pull * Math.PI * 3) * 0.32)
        vSlot.scale.setScalar(Math.max(0.58, 1 - pull * 0.38))
      } else if (spectacle === 'rainbow_stampede') {
        const flattened = progress01 >= 0.18 && progress01 <= 0.78
        const bounceY = flattened ? Math.abs(Math.sin(progress01 * 48 + i)) * 0.18 : 0
        vSlot.position.set(spreadX * 1.1, groundOffsetY - 0.4 + bounceY + (progress01 > 0.78 ? (progress01 - 0.78) * 14 : 0), spreadZ)
        vSlot.rotation.set(flattened ? 0.48 : THREE.MathUtils.clamp(vRotX, -0.5, 0.5), THREE.MathUtils.clamp(vRotY, -0.5, 0.5), 0)
        if (flattened) vSlot.scale.set(1.55, 0.24, 1.45)
        else if (progress01 > 0.78) vSlot.scale.set(1.1, 1.1, 1.1)
        else vSlot.scale.set(1, 1, 1)
      } else if (spectacle === 'giant_stomp') {
        const beatSquash =
          Math.abs(progress01 - 0.28) < 0.06 ||
          Math.abs(progress01 - 0.52) < 0.06 ||
          Math.abs(progress01 - 0.78) < 0.07
        vSlot.position.set(spreadX * 0.7, groundOffsetY - 0.55 + (progress01 > 0.82 ? (progress01 - 0.82) * 16 : 0), spreadZ * 0.7)
        vSlot.rotation.set(THREE.MathUtils.clamp(vRotX + i * 0.12, -0.5, 0.5), THREE.MathUtils.clamp(vRotY, -0.5, 0.5), beatSquash ? 0.45 : THREE.MathUtils.clamp(vRotZ, -0.5, 0.5))
        if (beatSquash) vSlot.scale.set(0.58, 0.14, 0.58)
        else vSlot.scale.setScalar(0.38)
      } else if (spectacle === 'blackhole_vortex') {
        if (progress01 >= 0.12 && progress01 <= 0.76) {
          const u = (progress01 - 0.12) / 0.64
          const rad = (1 - u * 0.75) * 2.1
          const spin = u * Math.PI * 6 + i * 1.3
          vSlot.position.set(Math.cos(spin) * rad, 1.85 + Math.sin(spin) * rad * 0.45, Math.sin(spin * 0.5) * 0.6)
          vSlot.rotation.set(Math.sin(spin) * 0.38, Math.cos(spin) * 0.35, Math.sin(spin * 1.4) * 0.42)
          vSlot.scale.setScalar(Math.max(0.55, 1 - u * 0.45))
        } else if (progress01 > 0.76) {
          const blast = (progress01 - 0.76) / 0.24
          vSlot.position.set(dir * (1.2 + blast * 4.5) + spreadX, 2.2 + blast * 2.2 + spreadY, spreadZ)
          vSlot.rotation.set(vRotX, vRotY, vRotZ - blast * 4)
          vSlot.scale.setScalar(1.15)
        } else {
          vSlot.position.set(this._baseVictimPos.x + spreadX, this._baseVictimPos.y + spreadY, this._baseVictimPos.z + spreadZ)
          vSlot.rotation.set(THREE.MathUtils.clamp(vRotX + i * 0.12, -0.5, 0.5), THREE.MathUtils.clamp(vRotY, -0.5, 0.5), THREE.MathUtils.clamp(vRotZ - i * 0.15 * dir, -0.5, 0.5))
          vSlot.scale.set(1, 1, 1)
        }
      } else if (spectacle === 'magician_seal_box') {
        if (progress01 <= 0.8) {
          const shakeX = Math.sin(progress01 * 55 + i) * 0.14
          vSlot.position.set(shakeX + spreadX * 0.25, 1.25 + spreadY * 0.2, spreadZ * 0.2)
          vSlot.rotation.set(0, 0, Math.sin(progress01 * 38) * 0.3)
          vSlot.scale.setScalar(progress01 > 0.12 ? 0.55 : 1)
        } else {
          const pop = (progress01 - 0.8) / 0.2
          vSlot.position.set(dir * pop * 3.2 + spreadX, 1.25 + pop * 3.2, spreadZ)
          vSlot.rotation.set(vRotX, vRotY, vRotZ - pop * 5)
          vSlot.scale.setScalar(1.05)
        }
      } else {
        vSlot.position.set(
          this._baseVictimPos.x + spreadX,
          this._baseVictimPos.y + spreadY,
          this._baseVictimPos.z + spreadZ,
        )
        let rx = vRotX + i * 0.12
        let ry = vRotY
        let rz = vRotZ - i * 0.18 * dir
        if (!allowLargeWholeRot) {
          rx = THREE.MathUtils.clamp(rx, -0.5, 0.5)
          ry = THREE.MathUtils.clamp(ry, -0.5, 0.5)
          rz = THREE.MathUtils.clamp(rz, -0.5, 0.5)
        }
        vSlot.rotation.set(rx, ry, rz)
        vSlot.scale.set(1, 1, 1)
      }
    }

    if (spec) {
      this.publishCurrentActorPoses(spec.charId, false)
    }

    const cam = this.stageManager.cinematicCamera
    const liveCaster = this.activeCasterId ? this.stageManager.getSlotGroup(this.activeCasterId) : null
    const liveVictim = this.activeVictimIds.length > 0 ? this.stageManager.getSlotGroup(this.activeVictimIds[0]) : null
    const cx = liveCaster ? liveCaster.position.x : this._baseCasterPos.x
    const cy = liveCaster ? liveCaster.position.y : this._baseCasterPos.y
    const cz0 = liveCaster ? liveCaster.position.z : this._baseCasterPos.z
    const vx0 = liveVictim ? liveVictim.position.x : this._baseVictimPos.x
    const vy0 = liveVictim ? liveVictim.position.y : this._baseVictimPos.y
    const vz0 = liveVictim ? liveVictim.position.z : this._baseVictimPos.z

    let minX = cx
    let maxX = cx
    let minY = cy
    let maxY = cy
    if (this.activeVictimIds.length > 0) {
      for (let i = 0; i < this.activeVictimIds.length; i++) {
        const vs = this.stageManager.getSlotGroup(this.activeVictimIds[i])
        const vx = vs ? vs.position.x : this._baseVictimPos.x
        const vy = vs ? vs.position.y : this._baseVictimPos.y
        if (vx < minX) minX = vx
        if (vx > maxX) maxX = vx
        if (vy < minY) minY = vy
        if (vy > maxY) maxY = vy
      }
    } else {
      minX = Math.min(cx, vx0)
      maxX = Math.max(cx, vx0)
      minY = Math.min(cy, vy0)
      maxY = Math.max(cy, vy0)
    }

    const midX = (minX + maxX) * 0.5
    const midY = (minY + maxY) * 0.5 + 0.55
    const spanX = Math.max(2.4, maxX - minX + 1.4)
    const spanY = Math.max(1.8, maxY - minY + 1.2)

    if (shotIdx !== this.activeShotIdx) {
      if (this.activeShotIdx >= 0) {
        this._prevSpherical.az = this._camOut.az
        this._prevSpherical.el = this._camOut.el
        this._prevSpherical.dist = this._camOut.dist
        this._prevSpherical.fov = this._camOut.fov
      }
      this.activeShotIdx = shotIdx
      this._shotAnchorOrigin.set(midX, midY, 0)
      this.camDampInitialized = false
    }

    if (curShot) {
      this._camCtx.dirSign = dir
      this._camCtx.aspect = cam.aspect > 0.2 ? cam.aspect : 16 / 9
      this._camCtx.shotDurationSec = shotDurationSec
      this._camCtx.shotElapsedSec = shotElapsedSec
      this._camCtx.totalElapsedSec = this.studioTimeSec
      this._camCtx.isFinalShot = isFinalShot
      this._camCtx.liveStageMode = false
      this._camCtx.anchorOrigin.copy(this._shotAnchorOrigin)
      this._camCtx.casterPos.set(cx, cy, cz0)
      this._camCtx.victimPos.set(vx0, vy0, vz0)
      this._camCtx.bboxMid.set(midX, midY, 0)
      this._camCtx.spanX = spanX
      this._camCtx.spanY = spanY
      this._camCtx.prevAz = this._prevSpherical.az
      this._camCtx.prevEl = this._prevSpherical.el
      this._camCtx.prevDist = this._prevSpherical.dist
      this._camCtx.prevFov = this._prevSpherical.fov
      this._camCtx.hitPunch01 = this.hitPunchTimerSec > 0 ? THREE.MathUtils.clamp(this.hitPunchTimerSec / 0.16, 0, 1) : 0

      sampleShotCamera(curShot, shotT01, this._camCtx, this._camOut)
      this.activePreset = this._camOut.activePreset
    }

    if (!this.camDampInitialized) {
      this._smoothCamPos.copy(this._camOut.pos)
      this._smoothCamLook.copy(this._camOut.look)
      this.smoothCamFov = this._camOut.fov
      this.smoothCamRoll = this._camOut.roll
      this.camDampInitialized = true
    } else {
      const dt = Math.min(0.05, Math.max(0.001, rawDeltaSec))
      const posK = 1 - Math.exp(-18 * dt)
      const lookK = 1 - Math.exp(-12 * dt)
      const lensK = 1 - Math.exp(-16 * dt)
      this._smoothCamPos.lerp(this._camOut.pos, posK)
      this._smoothCamLook.lerp(this._camOut.look, lookK)
      this.smoothCamFov = THREE.MathUtils.lerp(this.smoothCamFov, this._camOut.fov, lensK)
      this.smoothCamRoll = THREE.MathUtils.lerp(this.smoothCamRoll, this._camOut.roll, lensK)
    }

    const handheldRoll = evaluateSmoothHandheldNoise(this.studioTimeSec, this._camOut.handheldMult, this._handheldPos)
    const trSq = this.camTrauma * this.camTrauma
    if (trSq > 0.0005) {
      this._traumaPos.set(
        Math.sin(this.studioTimeSec * 47.0) * 0.14 * trSq,
        Math.cos(this.studioTimeSec * 53.0) * 0.12 * trSq,
        Math.sin(this.studioTimeSec * 39.0) * 0.06 * trSq,
      )
    } else {
      this._traumaPos.set(0, 0, 0)
    }

    cam.position.copy(this._smoothCamPos).add(this._handheldPos).add(this._traumaPos)
    cam.position.y = Math.max(0.4, cam.position.y)
    if (Math.abs(cam.fov - this.smoothCamFov) > 0.05) {
      cam.fov = this.smoothCamFov
      cam.updateProjectionMatrix()
    }
    cam.lookAt(this._smoothCamLook)
    cam.updateMatrixWorld(true)
    cam.matrixWorldInverse.copy(cam.matrixWorld).invert()

    if (this._camOut.isTwoShot) {
      let maxNdc = 0
      for (const dy of [-0.45, 0.35, 1.2]) {
        this._actorCheckPos.set(cx, cy + dy, cz0)
        this._projVec.copy(this._actorCheckPos).project(cam)
        maxNdc = Math.max(maxNdc, Math.abs(this._projVec.x), Math.abs(this._projVec.y))
      }
      for (let i = 0; i < this.activeVictimIds.length; i++) {
        const vs = this.stageManager.getSlotGroup(this.activeVictimIds[i])
        const vx = vs ? vs.position.x : this._baseVictimPos.x
        const vy = vs ? vs.position.y : this._baseVictimPos.y
        const vz = vs ? vs.position.z : this._baseVictimPos.z
        for (const dy of [-0.45, 0.35, 1.2]) {
          this._actorCheckPos.set(vx, vy + dy, vz)
          this._projVec.copy(this._actorCheckPos).project(cam)
          maxNdc = Math.max(maxNdc, Math.abs(this._projVec.x), Math.abs(this._projVec.y))
        }
      }
      if (maxNdc > 0.84) {
        this._pullVec.subVectors(cam.position, this._smoothCamLook)
        const scaleBack = Math.min(2.6, Math.max(maxNdc / 0.78, 1.06))
        cam.position.copy(this._smoothCamLook).addScaledVector(this._pullVec, scaleBack)
        cam.position.y = Math.max(0.4, cam.position.y)
      }
    }

    this._actorCheckPos.set(cx, cy, cz0)
    if (cam.position.distanceTo(this._actorCheckPos) < 1.68) {
      this._pushDir.subVectors(cam.position, this._actorCheckPos)
      if (this._pushDir.lengthSq() < 1e-6) this._pushDir.set(0, 0.25, 1)
      this._pushDir.normalize()
      cam.position.copy(this._actorCheckPos).addScaledVector(this._pushDir, 1.68)
    }
    for (let i = 0; i < this.activeVictimIds.length; i++) {
      const vs = this.stageManager.getSlotGroup(this.activeVictimIds[i])
      const vx = vs ? vs.position.x : this._baseVictimPos.x
      const vy = vs ? vs.position.y : this._baseVictimPos.y
      const vz = vs ? vs.position.z : this._baseVictimPos.z
      this._actorCheckPos.set(vx, vy, vz)
      if (cam.position.distanceTo(this._actorCheckPos) < 1.68) {
        this._pushDir.subVectors(cam.position, this._actorCheckPos)
        if (this._pushDir.lengthSq() < 1e-6) this._pushDir.set(0, 0.25, 1)
        this._pushDir.normalize()
        cam.position.copy(this._actorCheckPos).addScaledVector(this._pushDir, 1.68)
      }
    }
    cam.position.y = Math.max(0.4, cam.position.y)

    cam.lookAt(this._smoothCamLook)
    const totalRoll = THREE.MathUtils.clamp(this.smoothCamRoll + handheldRoll, -0.12, 0.12)
    if (Math.abs(totalRoll) > 0.0005) {
      this._rollQuat.setFromAxisAngle(this._rollAxis, totalRoll)
      cam.quaternion.multiply(this._rollQuat)
    }
    this._lastCamLookAt.copy(this._smoothCamLook)
    this.lastCamRollRad = totalRoll
  }

  private applyDualHitReactions(frameStep: number) {
    if (this.dualJitterFrames > 0) {
      this.dualJitterFrames -= frameStep
      const amp = this.dualJitterAmp
      for (let i = 0; i < this.activeVictimIds.length; i++) {
        const slot = this.stageManager.getSlotGroup(this.activeVictimIds[i])
        if (!slot) continue
        slot.position.x += (Math.random() - 0.5) * 2 * amp
        slot.position.y += (Math.random() - 0.5) * 2 * amp
      }
    }

    if (this.dualFlashFrames > 0) {
      this.dualFlashFrames -= frameStep
      const intensity = Math.max(0.25, Math.min(0.85, (this.dualFlashFrames / 6) * 0.85))
      for (let i = 0; i < this._victimMaterials.length; i++) {
        const entry = this._victimMaterials[i]
        entry.mat.emissive.setHex(0xffffff)
        entry.mat.emissiveIntensity = intensity
      }
      if (this.dualFlashFrames <= 0) {
        this.restoreAllMaterials()
      }
    }
  }

  private cacheVictimMaterials(victimIds: readonly FighterId[]) {
    this._victimMaterials.length = 0
    for (let i = 0; i < victimIds.length; i++) {
      this.ensureVictimMaterialCached(victimIds[i])
    }
  }

  private ensureVictimMaterialCached(fighterId: FighterId) {
    for (let i = 0; i < this._victimMaterials.length; i++) {
      if (this._victimMaterials[i].fighterId === fighterId) return
    }
    const slot = this.stageManager.getSlotGroup(fighterId)
    if (!slot) return
    slot.traverse((child) => {
      const m = child as THREE.Mesh
      if (!m.isMesh) return
      const mats = Array.isArray(m.material) ? m.material : [m.material]
      for (let k = 0; k < mats.length; k++) {
        const mat = mats[k]
        if (mat instanceof THREE.MeshStandardMaterial) {
          this._victimMaterials.push({
            fighterId,
            mat,
            origHex: mat.emissive.getHex(),
            origIntensity: mat.emissiveIntensity,
          })
        }
      }
    })
  }

  private applyWhiteFlashForFighter(fighterId: FighterId, factor: number) {
    const intensity = Math.max(0.15, Math.min(0.85, factor * 0.85))
    for (let i = 0; i < this._victimMaterials.length; i++) {
      const entry = this._victimMaterials[i]
      if (entry.fighterId !== fighterId) continue
      entry.mat.emissive.setHex(0xffffff)
      entry.mat.emissiveIntensity = intensity
    }
  }

  private restoreMaterialsForFighter(fighterId: FighterId) {
    for (let i = 0; i < this._victimMaterials.length; i++) {
      const entry = this._victimMaterials[i]
      if (entry.fighterId !== fighterId) continue
      entry.mat.emissive.setHex(entry.origHex)
      entry.mat.emissiveIntensity = entry.origIntensity
    }
  }

  private restoreAllMaterials() {
    for (let i = 0; i < this._victimMaterials.length; i++) {
      const entry = this._victimMaterials[i]
      entry.mat.emissive.setHex(entry.origHex)
      entry.mat.emissiveIntensity = entry.origIntensity
    }
  }
}

export const cinematicDualActorAnimator = new CinematicDualActorAnimator(isolatedStageManager)
