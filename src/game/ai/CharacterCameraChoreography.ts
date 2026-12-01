import * as THREE from 'three'
import { getCharVfxProfile } from '../charAttackVfx'
import type { CharacterId } from '../types'
import { resolveCharUniqueStageSpec, resolveUltCinematicProfile } from '../ultCinematicStage'

export type CameraLanguage =
  | 'heroic_low_orbit'
  | 'whip_pan_slash'
  | 'orbital_crane_drop'
  | 'domain_dolly_out'
  | 'side_track_chase'
  | 'concert_crane_sweep'
  | 'sniper_rack_focus'
  | 'spiral_vortex_zoom'
  | 'voxel_isometric_snap'
  | 'cyber_matrix_arc'
  | 'brawler_impact_punch'
  | 'duel_horizon_glide'

export type CameraZoomProfile =
  | 'tight_telephoto_punch'
  | 'vertigo_dolly_out'
  | 'orbital_wide_drop'
  | 'rhythm_pump_zoom'
  | 'speed_tunnel_wide'
  | 'crescendo_push_in'

export type UltTransitionStyle =
  | 'slash_cleave'
  | 'glass_shatter'
  | 'whiteout_impact'
  | 'iris_portal'
  | 'speed_wipe'
  | 'curtain_spotlight'
  | 'glitch_pixel'
  | 'ink_wash'
  | 'shockwave_ring'
  | 'sniper_aperture'

export type ReturnEaseKind = 'cubic_out' | 'expo_out' | 'back_settle' | 'quint_out'

export interface CharCameraAndReturnSpec {
  charId: CharacterId
  cameraLanguage: CameraLanguage
  zoomProfile: CameraZoomProfile
  entryStyle: UltTransitionStyle
  returnStyle: UltTransitionStyle
  returnEase: ReturnEaseKind
  entryFlashMs: number
  entryCamBlendMs: number
  returnFlashMs: number
  returnBlendMs: number
  orbitSpanRad: number
  elevationArc: number
  dutchAngleRad: number
  beatFreqHz: number
  wipeAngleDeg: number
  // 每個角色專屬的 Zoom-In / Zoom-Out 程度（FOV 壓縮擴張＋攝影機 Z 軸推拉距離）
  zoomInFov: number
  zoomOutFov: number
  zDollyIn: number
  zDollyOut: number
  finisherZoomPunchFov: number
  returnOvershootFov: number
  primaryColor: string
  secondaryColor: string
  accentColor: string
  signatureKey: string
}

const CAMERA_LANGUAGES: readonly CameraLanguage[] = [
  'heroic_low_orbit',
  'whip_pan_slash',
  'orbital_crane_drop',
  'domain_dolly_out',
  'side_track_chase',
  'concert_crane_sweep',
  'sniper_rack_focus',
  'spiral_vortex_zoom',
  'voxel_isometric_snap',
  'cyber_matrix_arc',
  'brawler_impact_punch',
  'duel_horizon_glide',
]

const ZOOM_PROFILES: readonly CameraZoomProfile[] = [
  'tight_telephoto_punch',
  'vertigo_dolly_out',
  'orbital_wide_drop',
  'rhythm_pump_zoom',
  'speed_tunnel_wide',
  'crescendo_push_in',
]

const TRANSITION_STYLES: readonly UltTransitionStyle[] = [
  'slash_cleave',
  'glass_shatter',
  'whiteout_impact',
  'iris_portal',
  'speed_wipe',
  'curtain_spotlight',
  'glitch_pixel',
  'ink_wash',
  'shockwave_ring',
  'sniper_aperture',
]

const RETURN_EASES: readonly ReturnEaseKind[] = ['cubic_out', 'expo_out', 'back_settle', 'quint_out']

function hashCam(str: string, seed = 2166136261): number {
  let h = seed >>> 0
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i)
    h = Math.imul(h, 16777619) >>> 0
  }
  return h >>> 0
}

function r2(n: number): number {
  return Math.round(n * 100) / 100
}

function pickThematicCamera(
  charId: CharacterId,
  h1: number,
  h2: number,
): {
  cameraLanguage: CameraLanguage
  zoomProfile: CameraZoomProfile
  entryStyle: UltTransitionStyle
  returnStyle: UltTransitionStyle
  returnEase: ReturnEaseKind
} {
  const prof = resolveUltCinematicProfile(charId)
  const vfx = getCharVfxProfile(charId)
  let cameraLanguage: CameraLanguage
  let zoomProfile: CameraZoomProfile
  let entryStyle: UltTransitionStyle
  let returnStyle: UltTransitionStyle

  if (charId === 'gojo' || charId === 'sukuna' || charId === 'seija') {
    cameraLanguage = 'domain_dolly_out'
    zoomProfile = 'vertigo_dolly_out'
    entryStyle = charId === 'sukuna' ? 'slash_cleave' : 'glass_shatter'
    returnStyle = charId === 'gojo' ? 'glass_shatter' : 'ink_wash'
  } else if (charId === 'acheron' || charId === 'raiden' || charId === 'chihiro' || charId === 'youmu' || charId === 'miyabi' || charId === 'isshin' || charId === 'samura' || charId === 'sojo') {
    cameraLanguage = h1 % 3 === 0 ? 'duel_horizon_glide' : 'whip_pan_slash'
    zoomProfile = h2 % 2 === 0 ? 'tight_telephoto_punch' : 'crescendo_push_in'
    entryStyle = charId === 'acheron' ? 'ink_wash' : 'slash_cleave'
    returnStyle = charId === 'raiden' ? 'glass_shatter' : 'slash_cleave'
  } else if (charId === 'zhongli' || charId === 'firefly' || charId === 'klee' || charId === 'bomber' || charId === 'blackbomber' || prof.themeKey === 'orbital_space') {
    cameraLanguage = charId === 'rapi' || charId === 'anis' || charId === 'neon' || charId === 'chisato' || charId === 'takina' ? 'sniper_rack_focus' : 'orbital_crane_drop'
    zoomProfile = cameraLanguage === 'sniper_rack_focus' ? 'tight_telephoto_punch' : 'orbital_wide_drop'
    entryStyle = cameraLanguage === 'sniper_rack_focus' ? 'sniper_aperture' : 'iris_portal'
    returnStyle = 'whiteout_impact'
  } else if (charId === 'steve' || vfx.motif === 'pixel_voxel') {
    cameraLanguage = h1 % 2 === 0 ? 'voxel_isometric_snap' : 'cyber_matrix_arc'
    zoomProfile = charId === 'steve' ? 'orbital_wide_drop' : ZOOM_PROFILES[h2 % ZOOM_PROFILES.length]
    entryStyle = 'glitch_pixel'
    returnStyle = charId === 'steve' ? 'whiteout_impact' : 'glitch_pixel'
  } else if (prof.themeKey === 'uma_turf' || prof.themeKey === 'neon_highway') {
    cameraLanguage = 'side_track_chase'
    zoomProfile = 'speed_tunnel_wide'
    entryStyle = 'speed_wipe'
    returnStyle = h2 % 2 === 0 ? 'speed_wipe' : 'shockwave_ring'
  } else if (prof.themeKey === 'idol_stage') {
    cameraLanguage = h1 % 3 === 0 ? 'spiral_vortex_zoom' : 'concert_crane_sweep'
    zoomProfile = 'rhythm_pump_zoom'
    entryStyle = 'curtain_spotlight'
    returnStyle = h2 % 2 === 0 ? 'curtain_spotlight' : 'iris_portal'
  } else if (vfx.motif === 'cyber_beam' || charId === 'chatgpt' || charId === 'claude' || charId === 'gemini' || charId === 'grok') {
    cameraLanguage = 'cyber_matrix_arc'
    zoomProfile = h1 % 2 === 0 ? 'vertigo_dolly_out' : 'tight_telephoto_punch'
    entryStyle = 'glitch_pixel'
    returnStyle = 'iris_portal'
  } else if (vfx.motif === 'impact_shock' || charId === 'ryu' || charId === 'deku' || charId === 'bakugo' || charId === 'chunli') {
    cameraLanguage = 'brawler_impact_punch'
    zoomProfile = 'crescendo_push_in'
    entryStyle = 'shockwave_ring'
    returnStyle = 'whiteout_impact'
  } else {
    cameraLanguage = CAMERA_LANGUAGES[h1 % CAMERA_LANGUAGES.length]
    zoomProfile = ZOOM_PROFILES[(h1 >>> 3) % ZOOM_PROFILES.length]
    entryStyle = TRANSITION_STYLES[h2 % TRANSITION_STYLES.length]
    returnStyle = TRANSITION_STYLES[(h2 >>> 4) % TRANSITION_STYLES.length]
  }

  const returnEase = RETURN_EASES[(h1 + h2) % RETURN_EASES.length]
  return { cameraLanguage, zoomProfile, entryStyle, returnStyle, returnEase }
}

const _camSpecCache = new Map<CharacterId, CharCameraAndReturnSpec>()

/**
 * 為全部 156 名角色各自生成獨一無二的運鏡語言、Zoom-In／Zoom-Out 深度與進出過場參數。
 */
export function resolveCharCameraSpec(charId: CharacterId): CharCameraAndReturnSpec {
  const cached = _camSpecCache.get(charId)
  if (cached) return cached

  const h1 = hashCam(charId, 0x811c9dc5)
  const h2 = hashCam(`${charId}:zoom`, 0x9e3779b9)
  const h3 = hashCam(`${charId}:return`, 0x517cc1b7)

  const uniqueStage = resolveCharUniqueStageSpec(charId)
  const { cameraLanguage, zoomProfile, entryStyle, returnStyle, returnEase } = pickThematicCamera(charId, h1, h2)

  // 依 ZoomProfile 決定核心 Zoom-In / Zoom-Out 程度，並為每位角色疊加獨特微調
  let baseInFov = 28
  let baseOutFov = 46
  let baseDollyIn = -1.8
  let baseDollyOut = 2.4
  let baseFinPunch = -5.5
  let baseOvershoot = 2.5

  switch (zoomProfile) {
    case 'tight_telephoto_punch':
      baseInFov = 23 + (h1 % 5)        // 23..27° 超緊特寫長焦壓縮
      baseOutFov = 42 + (h2 % 4)       // 42..45°
      baseDollyIn = -(2.3 + (h3 % 6) * 0.18)
      baseDollyOut = 1.2 + (h1 % 4) * 0.25
      baseFinPunch = -(6.5 + (h2 % 4) * 0.6)
      baseOvershoot = 1.8 + (h3 % 3) * 0.5
      break
    case 'vertigo_dolly_out':
      baseInFov = 26 + (h1 % 4)        // 26..29° -> 拉遠至 48..56° 強烈景深擴張
      baseOutFov = 48 + (h2 % 9)
      baseDollyIn = -(1.4 + (h3 % 4) * 0.2)
      baseDollyOut = 3.2 + (h1 % 6) * 0.3
      baseFinPunch = -(5.0 + (h2 % 4) * 0.5)
      baseOvershoot = 3.2 + (h3 % 4) * 0.45
      break
    case 'orbital_wide_drop':
      baseInFov = 28 + (h1 % 5)        // 超廣角 50..58° 俯衝急拉近至 28..32°
      baseOutFov = 50 + (h2 % 9)
      baseDollyIn = -(2.0 + (h3 % 5) * 0.22)
      baseDollyOut = 3.8 + (h1 % 6) * 0.28
      baseFinPunch = -(7.0 + (h2 % 4) * 0.5)
      baseOvershoot = 3.5 + (h3 % 4) * 0.35
      break
    case 'rhythm_pump_zoom':
      baseInFov = 29 + (h1 % 5)        // 29..33° <-> 44..49° 節拍呼吸推拉
      baseOutFov = 44 + (h2 % 6)
      baseDollyIn = -(1.5 + (h3 % 4) * 0.2)
      baseDollyOut = 1.8 + (h1 % 5) * 0.25
      baseFinPunch = -(4.8 + (h2 % 4) * 0.5)
      baseOvershoot = 2.4 + (h3 % 4) * 0.4
      break
    case 'speed_tunnel_wide':
      baseInFov = 30 + (h1 % 4)        // 48..55° 速度線廣角拉開 ＋ 撞擊鎖近
      baseOutFov = 48 + (h2 % 8)
      baseDollyIn = -(1.6 + (h3 % 4) * 0.22)
      baseDollyOut = 2.6 + (h1 % 5) * 0.32
      baseFinPunch = -(6.0 + (h2 % 4) * 0.55)
      baseOvershoot = 3.8 + (h3 % 3) * 0.4
      break
    case 'crescendo_push_in':
    default:
      baseInFov = 24 + (h1 % 6)        // 44..48° 漸進推進至 24..29° 超近身收尾
      baseOutFov = 44 + (h2 % 5)
      baseDollyIn = -(2.4 + (h3 % 5) * 0.2)
      baseDollyOut = 1.6 + (h1 % 4) * 0.28
      baseFinPunch = -(6.8 + (h2 % 4) * 0.55)
      baseOvershoot = 3.0 + (h3 % 4) * 0.5
      break
  }

  const entryFlashMs = 190 + (h1 % 11) * 10   // 190..290ms
  const entryCamBlendMs = 210 + (h2 % 10) * 10 // 210..300ms
  const returnFlashMs = 250 + (h3 % 16) * 10  // 250..400ms
  const returnBlendMs = 430 + (h1 % 24) * 10  // 430..660ms

  const orbitSign = h2 & 1 ? 1 : -1
  const orbitSpanRad = r2(orbitSign * (0.28 + ((h1 >>> 4) % 9) * 0.06))
  const elevationArc = r2(0.45 + ((h2 >>> 6) % 9) * 0.22)
  const dutchAngleRad = r2((h3 & 1 ? 1 : -1) * (0.06 + ((h3 >>> 5) % 8) * 0.025))
  const beatFreqHz = r2(1.4 + ((h1 >>> 8) % 11) * 0.25)
  const wipeAngleDeg = ((h2 >>> 7) % 101) - 50 // -50..50 deg

  const zoomInFov = r2(baseInFov)
  const zoomOutFov = r2(Math.max(baseInFov + 10, baseOutFov))
  const zDollyIn = r2(baseDollyIn)
  const zDollyOut = r2(baseDollyOut)
  const finisherZoomPunchFov = r2(baseFinPunch)
  const returnOvershootFov = r2(baseOvershoot)

  const signatureKey = [
    charId,
    cameraLanguage,
    zoomProfile,
    entryStyle,
    returnStyle,
    returnEase,
    entryCamBlendMs,
    returnBlendMs,
    orbitSpanRad,
    elevationArc,
    dutchAngleRad,
    beatFreqHz,
    wipeAngleDeg,
    zoomInFov,
    zoomOutFov,
    zDollyIn,
    zDollyOut,
    finisherZoomPunchFov,
    returnOvershootFov,
  ].join('|')

  const spec: CharCameraAndReturnSpec = {
    charId,
    cameraLanguage,
    zoomProfile,
    entryStyle,
    returnStyle,
    returnEase,
    entryFlashMs,
    entryCamBlendMs,
    returnFlashMs,
    returnBlendMs,
    orbitSpanRad,
    elevationArc,
    dutchAngleRad,
    beatFreqHz,
    wipeAngleDeg,
    zoomInFov,
    zoomOutFov,
    zDollyIn,
    zDollyOut,
    finisherZoomPunchFov,
    returnOvershootFov,
    primaryColor: uniqueStage.primaryColor,
    secondaryColor: uniqueStage.secondaryColor,
    accentColor: uniqueStage.accentColor,
    signatureKey,
  }
  _camSpecCache.set(charId, spec)
  return spec
}

export interface CameraMotionSample {
  targetFov: number
  rollRad: number
}

/**
 * 零配置評估每位角色在過場進度 `t ∈ [0, 1]` 的運鏡軌跡與 Zoom-In／Zoom-Out 程度：
 * - `outOffsetPos`: 世界／演出空間額外位移與 Z 軸推拉（z < 0 為推近 Zoom-In、z > 0 為拉遠 Zoom-Out）
 * - `outOffsetLook`: 看向焦點微偏
 * - 回傳目標 `targetFov` 與荷蘭角 `rollRad`
 */
export function evaluateLanguageCameraMotion(
  spec: CharCameraAndReturnSpec,
  progress01: number,
  dirSign: 1 | -1,
  isLiveMode: boolean,
  outOffsetPos: THREE.Vector3,
  outOffsetLook: THREE.Vector3,
): CameraMotionSample {
  const t = THREE.MathUtils.clamp(progress01, 0, 1)
  // Live 混戰與獨立攝影棚均採用平滑單峰／單調軌道，嚴禁多週期震盪或階梯跳切導致暈眩
  const env = isLiveMode ? Math.sin(t * Math.PI) : 1
  const exitTaper = isLiveMode && t > 0.82 ? 1 - (t - 0.82) / 0.18 : 1
  const w = env * exitTaper
  const smoothT = t * t * (3 - 2 * t)
  const arcBell = Math.sin(t * Math.PI)

  let ox = 0
  let oy = 0
  let oz = 0
  let lx = 0
  let ly = 0
  let roll = 0

  const ang = (smoothT - 0.5) * THREE.MathUtils.clamp(spec.orbitSpanRad, -0.45, 0.45) * dirSign

  switch (spec.cameraLanguage) {
    case 'heroic_low_orbit':
      ox = Math.sin(ang * 1.4) * 0.72
      oy = -0.22 + smoothT * Math.min(0.45, spec.elevationArc * 0.35)
      lx = dirSign * 0.16
      ly = 0.14
      roll = THREE.MathUtils.clamp(spec.dutchAngleRad * 0.35, -0.045, 0.045) * arcBell
      break
    case 'whip_pan_slash':
      ox = THREE.MathUtils.lerp(-0.65, 0.72, smoothT) * dirSign
      oy = 0.08 * arcBell
      lx = 0.18 * dirSign * smoothT
      roll = THREE.MathUtils.clamp(spec.dutchAngleRad * 0.35, -0.05, 0.05) * arcBell
      break
    case 'orbital_crane_drop':
      ox = Math.sin(ang) * 0.55
      oy = THREE.MathUtils.lerp(0.38, -0.18, smoothT)
      ly = THREE.MathUtils.lerp(0.22, 0.05, smoothT)
      roll = THREE.MathUtils.clamp(spec.dutchAngleRad * 0.3, -0.04, 0.04) * (1 - smoothT)
      break
    case 'domain_dolly_out':
      ox = arcBell * 0.42 * dirSign
      oy = THREE.MathUtils.lerp(0.05, 0.36, smoothT)
      ly = 0.16 * smoothT
      roll = THREE.MathUtils.clamp(spec.dutchAngleRad * 0.25, -0.035, 0.035) * arcBell
      break
    case 'side_track_chase':
      ox = (smoothT - 0.5) * 0.9 * dirSign
      oy = 0.08 + arcBell * 0.16
      lx = 0.22 * dirSign
      roll = -0.03 * dirSign * arcBell
      break
    case 'concert_crane_sweep':
      ox = Math.sin(ang * 1.2) * 0.78
      oy = 0.12 + arcBell * 0.28
      ly = 0.12
      roll = THREE.MathUtils.clamp(spec.dutchAngleRad * 0.3, -0.04, 0.04) * arcBell
      break
    case 'sniper_rack_focus':
      ox = dirSign * 0.42 * (1 - smoothT)
      oy = 0.12 * (1 - smoothT)
      lx = dirSign * 0.2
      roll = 0
      break
    case 'spiral_vortex_zoom':
      ox = Math.cos(t * Math.PI) * -0.58 * dirSign
      oy = arcBell * 0.26
      roll = THREE.MathUtils.clamp(spec.dutchAngleRad * 0.35, -0.05, 0.05) * arcBell
      break
    case 'voxel_isometric_snap':
      // 平滑角度推移，避免階梯瞬移閃動
      ox = (smoothT - 0.5) * 0.8 * dirSign
      oy = 0.18 + smoothT * 0.22
      roll = THREE.MathUtils.clamp(spec.dutchAngleRad * 0.25, -0.035, 0.035) * (smoothT - 0.5)
      break
    case 'cyber_matrix_arc':
      ox = Math.sin((t - 0.5) * Math.PI) * 0.75 * dirSign
      oy = (0.5 - smoothT) * 0.22
      lx = -0.14 * dirSign
      roll = THREE.MathUtils.clamp(spec.dutchAngleRad * 0.3, -0.045, 0.045) * arcBell
      break
    case 'brawler_impact_punch':
      ox = arcBell * 0.38 * dirSign
      oy = arcBell * 0.15
      lx = 0.16 * dirSign
      roll = THREE.MathUtils.clamp(spec.dutchAngleRad * 0.35, -0.045, 0.045) * arcBell
      break
    case 'duel_horizon_glide':
    default:
      ox = Math.sin(ang * 1.3) * 0.78
      oy = -0.08 + arcBell * 0.18
      lx = 0.18 * dirSign
      roll = THREE.MathUtils.clamp(spec.dutchAngleRad * 0.25, -0.035, 0.035) * arcBell
      break
  }

  ox = THREE.MathUtils.clamp(ox, -0.9, 0.9)
  oy = THREE.MathUtils.clamp(oy, -0.35, 0.45)
  lx = THREE.MathUtils.clamp(lx, -0.25, 0.25)
  ly = THREE.MathUtils.clamp(ly, -0.25, 0.25)
  roll = THREE.MathUtils.clamp(roll, -0.06, 0.06)

  // 依據 6 種 CameraZoomProfile 計算溫和單峰／單調 FOV 與 Z 軸推拉（不產生暈眩拉扯）
  const safeInFov = THREE.MathUtils.clamp(spec.zoomInFov, 35, 40)
  const safeOutFov = THREE.MathUtils.clamp(spec.zoomOutFov, Math.max(safeInFov + 3, 40), 45)
  const safeDollyIn = THREE.MathUtils.clamp(spec.zDollyIn, -0.9, -0.25)
  const safeDollyOut = THREE.MathUtils.clamp(spec.zDollyOut, 0.25, 1.2)
  let fov = 40
  switch (spec.zoomProfile) {
    case 'tight_telephoto_punch': {
      const punch = Math.pow(Math.sin(t * Math.PI), 0.75)
      fov = THREE.MathUtils.lerp(safeOutFov, safeInFov, punch)
      oz = THREE.MathUtils.lerp(safeDollyOut * 0.35, safeDollyIn, punch)
      break
    }
    case 'vertigo_dolly_out': {
      fov = THREE.MathUtils.lerp(safeInFov, safeOutFov, smoothT)
      oz = THREE.MathUtils.lerp(safeDollyIn * 0.6, safeDollyOut, smoothT)
      break
    }
    case 'orbital_wide_drop': {
      const dive = THREE.MathUtils.smoothstep(t, 0.35, 0.9)
      fov = THREE.MathUtils.lerp(safeOutFov, safeInFov, dive)
      oz = THREE.MathUtils.lerp(safeDollyOut, safeDollyIn * 0.85, dive)
      break
    }
    case 'rhythm_pump_zoom': {
      // 柔和單峰呼吸推近，不做高頻反覆震盪
      const swell = Math.sin(t * Math.PI)
      fov = THREE.MathUtils.lerp(safeOutFov, safeInFov, swell * 0.85)
      oz = THREE.MathUtils.lerp(safeDollyOut * 0.5, safeDollyIn * 0.75, swell)
      break
    }
    case 'speed_tunnel_wide': {
      const crash = THREE.MathUtils.smoothstep(t, 0.55, 0.92)
      fov = THREE.MathUtils.lerp(safeOutFov, safeInFov, crash)
      oz = THREE.MathUtils.lerp(safeDollyOut * 0.7, safeDollyIn, crash)
      break
    }
    case 'crescendo_push_in':
    default: {
      fov = THREE.MathUtils.lerp(safeOutFov, safeInFov, smoothT)
      oz = THREE.MathUtils.lerp(safeDollyOut * 0.45, safeDollyIn, smoothT)
      break
    }
  }

  // 終結一擊前（0.76 ~ 0.94）加入克制的微推近（<= 1.8° FOV / -0.35 Z）
  if (t > 0.76 && t < 0.94) {
    const finBell = Math.sin(((t - 0.76) / 0.18) * Math.PI)
    fov -= 1.6 * finBell
    oz -= 0.35 * finBell
  }

  if (isLiveMode) {
    const liveScale = 0.55 * w
    outOffsetPos.set(ox * liveScale, oy * liveScale, THREE.MathUtils.clamp(oz * 0.45 * w, -0.7, 0.9))
    outOffsetLook.set(lx * liveScale, ly * liveScale, 0)
    const normalFov = 42
    fov = THREE.MathUtils.lerp(normalFov, THREE.MathUtils.clamp(fov, 38, 44), w)
    roll = roll * w
  } else {
    outOffsetPos.set(ox, oy, oz)
    outOffsetLook.set(lx, ly, 0)
    fov = THREE.MathUtils.clamp(fov, 35, 45)
  }

  return { targetFov: fov, rollRad: roll }
}

function applyReturnEase(kind: ReturnEaseKind, tRaw: number): number {
  const t = THREE.MathUtils.clamp(tRaw, 0, 1)
  switch (kind) {
    case 'expo_out':
      return t >= 1 ? 1 : 1 - Math.pow(2, -10 * t)
    case 'quint_out':
      return 1 - Math.pow(1 - t, 5)
    case 'back_settle': {
      // 柔和微過衝後定格於 1，無劇烈反彈
      const c1 = 0.85
      const c3 = c1 + 1
      const u = t - 1
      return Math.min(1.035, 1 + c3 * u * u * u + c1 * u * u)
    }
    case 'cubic_out':
    default:
      return 1 - Math.pow(1 - t, 3)
  }
}

export interface ActiveTransitionOverlayState {
  phase: 'ENTRY' | 'RETURN'
  style: UltTransitionStyle
  charId: CharacterId
  progress01: number
  wipeAngleDeg: number
  primaryColor: string
  secondaryColor: string
  accentColor: string
}

export interface CameraHandoffSample {
  pos: THREE.Vector3
  look: THREE.Vector3
  fov: number
  rollRad: number
  progress: number
}

/**
 * 零配置雙場景進出轉場與鏡頭接力橋接器（CinematicTransitionBridge）：
 * 1. ENTRY：紀錄轉場遮罩動效並與 `CinematicDualActorAnimator.seedEntryCamera` 搭配平順拉近。
 * 2. RETURN：擷取 `cinematicCamera` 在退場瞬間的精確世界座標、注視點、FOV 與荷蘭角，
 *    於 0 幀跳切下平順交棒給主場地 `CameraRig`，並搭配角色專屬視覺轉場橋接回一般戰鬥視角。
 */
export class CinematicTransitionBridge {
  private overlayActive = false
  private overlayPhase: 'ENTRY' | 'RETURN' = 'ENTRY'
  private overlayStyle: UltTransitionStyle = 'slash_cleave'
  private overlaySpec: CharCameraAndReturnSpec | null = null
  private overlayStartMs = 0
  private overlayDurationMs = 240

  private handoffActive = false
  private handoffSpec: CharCameraAndReturnSpec | null = null
  private handoffStartMs = 0
  private handoffDurationMs = 520
  private readonly handoffStartPos = new THREE.Vector3()
  private readonly handoffStartLook = new THREE.Vector3()
  private handoffStartFov = 38
  private handoffStartRollRad = 0

  private readonly _outOverlay: ActiveTransitionOverlayState = {
    phase: 'ENTRY',
    style: 'slash_cleave',
    charId: 'reimu',
    progress01: 0,
    wipeAngleDeg: -24,
    primaryColor: '#ffffff',
    secondaryColor: '#38bdf8',
    accentColor: '#fde047',
  }

  private readonly _outSample: CameraHandoffSample = {
    pos: new THREE.Vector3(),
    look: new THREE.Vector3(),
    fov: 42,
    rollRad: 0,
    progress: 0,
  }

  public triggerEntry(charId: CharacterId, now = performance.now()) {
    const spec = resolveCharCameraSpec(charId)
    this.handoffActive = false
    this.overlayActive = true
    this.overlayPhase = 'ENTRY'
    this.overlayStyle = spec.entryStyle
    this.overlaySpec = spec
    this.overlayStartMs = now
    this.overlayDurationMs = spec.entryFlashMs
  }

  public triggerReturn(
    charId: CharacterId,
    worldCamPos: THREE.Vector3,
    worldCamLook: THREE.Vector3,
    startFov: number,
    startRollRad: number,
    now = performance.now(),
  ) {
    const spec = resolveCharCameraSpec(charId)
    this.overlayActive = true
    this.overlayPhase = 'RETURN'
    this.overlayStyle = spec.returnStyle
    this.overlaySpec = spec
    this.overlayStartMs = now
    this.overlayDurationMs = spec.returnFlashMs

    this.handoffActive = true
    this.handoffSpec = spec
    this.handoffStartMs = now
    this.handoffDurationMs = spec.returnBlendMs
    this.handoffStartPos.copy(worldCamPos)
    this.handoffStartLook.copy(worldCamLook)
    this.handoffStartFov = Number.isFinite(startFov) ? startFov : 40
    this.handoffStartRollRad = Number.isFinite(startRollRad) ? startRollRad : 0
  }

  public getActiveOverlay(now = performance.now()): ActiveTransitionOverlayState | null {
    if (!this.overlayActive || !this.overlaySpec) return null
    const elapsed = now - this.overlayStartMs
    if (elapsed >= this.overlayDurationMs) {
      this.overlayActive = false
      return null
    }
    const p = THREE.MathUtils.clamp(elapsed / Math.max(1, this.overlayDurationMs), 0, 1)
    this._outOverlay.phase = this.overlayPhase
    this._outOverlay.style = this.overlayStyle
    this._outOverlay.charId = this.overlaySpec.charId
    this._outOverlay.progress01 = p
    this._outOverlay.wipeAngleDeg = this.overlaySpec.wipeAngleDeg
    this._outOverlay.primaryColor = this.overlaySpec.primaryColor
    this._outOverlay.secondaryColor = this.overlaySpec.secondaryColor
    this._outOverlay.accentColor = this.overlaySpec.accentColor
    return this._outOverlay
  }

  public isCameraHandoffActive(now = performance.now()): boolean {
    if (!this.handoffActive || !this.handoffSpec) return false
    if (now - this.handoffStartMs >= this.handoffDurationMs) {
      this.handoffActive = false
      return false
    }
    return true
  }

  public sampleCameraHandoff(
    now: number,
    targetNormalPos: THREE.Vector3,
    targetNormalLook: THREE.Vector3,
    targetNormalFov: number,
  ): CameraHandoffSample {
    if (!this.handoffActive || !this.handoffSpec) {
      this._outSample.pos.copy(targetNormalPos)
      this._outSample.look.copy(targetNormalLook)
      this._outSample.fov = targetNormalFov
      this._outSample.rollRad = 0
      this._outSample.progress = 1
      return this._outSample
    }

    const rawT = THREE.MathUtils.clamp((now - this.handoffStartMs) / Math.max(1, this.handoffDurationMs), 0, 1)
    if (rawT >= 1) {
      this.handoffActive = false
      this._outSample.pos.copy(targetNormalPos)
      this._outSample.look.copy(targetNormalLook)
      this._outSample.fov = targetNormalFov
      this._outSample.rollRad = 0
      this._outSample.progress = 1
      return this._outSample
    }

    const eased = applyReturnEase(this.handoffSpec.returnEase, rawT)
    this._outSample.pos.lerpVectors(this.handoffStartPos, targetNormalPos, eased)
    this._outSample.look.lerpVectors(this.handoffStartLook, targetNormalLook, eased)

    // 絲滑單調回歸對戰標準焦距，消除 FOV 過衝閃動
    this._outSample.fov = THREE.MathUtils.lerp(this.handoffStartFov, targetNormalFov, eased)
    this._outSample.rollRad = THREE.MathUtils.lerp(this.handoffStartRollRad, 0, eased)
    this._outSample.progress = rawT
    return this._outSample
  }

  public shiftTime(deltaMs: number) {
    if (deltaMs <= 0) return
    if (this.overlayActive) this.overlayStartMs += deltaMs
    if (this.handoffActive) this.handoffStartMs += deltaMs
  }

  public reset() {
    this.overlayActive = false
    this.overlaySpec = null
    this.handoffActive = false
    this.handoffSpec = null
  }
}

export const cinematicTransitionBridge = new CinematicTransitionBridge()
