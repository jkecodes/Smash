import * as THREE from 'three'
import type { StoryboardMotionStyle, StoryboardShot } from './UltimateStoryboardManifest'

export type UltShotCamPreset =
  | 'close_hero_low'
  | 'two_shot_center'
  | 'wide_stage_overview'
  | 'over_shoulder_dash'
  | 'aerial_top_drop'
  | 'dolly_pull_domain'
  | 'side_track_pan'
  | 'impact_tight_punch'
  | 'orbital_arc_slow'
  | 'finisher_wide_launch'

export type ShotCamEase = 'inOutCubic' | 'outExpo' | 'holdThenIn'
export type ShotCamLookMode = 'caster' | 'victim' | 'mid' | 'impact'

export interface ShotCamEndpoint {
  az: number
  el: number
  dist: number | 'auto' | 'auto92'
  fov: number
  roll: number
}

export interface StoryboardShotCamOverride {
  preset: UltShotCamPreset
  from?: Partial<{ az: number; el: number; dist: number | 'auto' | 'auto92'; fov: number; roll: number }>
  to?: Partial<{ az: number; el: number; dist: number | 'auto' | 'auto92'; fov: number; roll: number }>
  look?: ShotCamLookMode
  lookOffset?: readonly [number, number, number]
  ease?: ShotCamEase
  handheldMult?: number
  /** 同一分鏡末段（>= split01）銜接不同終點姿態（不產生瞬移跳切） */
  blendToPreset?: UltShotCamPreset
  blendSplit01?: number
}

export interface ShotCameraContext {
  dirSign: 1 | -1
  aspect: number
  shotDurationSec: number
  shotElapsedSec: number
  totalElapsedSec: number
  isFinalShot: boolean
  liveStageMode?: boolean
  anchorOrigin: THREE.Vector3
  casterPos: THREE.Vector3
  victimPos: THREE.Vector3
  bboxMid: THREE.Vector3
  spanX: number
  spanY: number
  prevAz: number
  prevEl: number
  prevDist: number
  prevFov: number
  hitPunch01: number
}

export interface ShotCameraSampleOut {
  pos: THREE.Vector3
  look: THREE.Vector3
  fov: number
  roll: number
  az: number
  el: number
  dist: number
  handheldMult: number
  isTwoShot: boolean
  maxDegPerSec: number
  activePreset: UltShotCamPreset
}

interface PresetDef {
  from: ShotCamEndpoint
  to: ShotCamEndpoint
  look: ShotCamLookMode
  anchorMode: 'origin' | 'caster' | 'victim'
  lookOffset: readonly [number, number, number]
  ease: ShotCamEase
  isTwoShot: boolean
  allowRoll: boolean
  maxDegPerSec: number
  handheldMult: number
}

const PRESET_DEFS: Record<UltShotCamPreset, PresetDef> = {
  close_hero_low: {
    from: { az: 35, el: -18, dist: 3.2, fov: 30, roll: 0.06 },
    to: { az: 20, el: -10, dist: 2.6, fov: 28, roll: 0.03 },
    look: 'caster',
    anchorMode: 'caster',
    lookOffset: [0.24, 0.52, 0],
    ease: 'inOutCubic',
    isTwoShot: false,
    allowRoll: true,
    maxDegPerSec: 60,
    handheldMult: 1.0,
  },
  two_shot_center: {
    from: { az: 0, el: 6, dist: 'auto', fov: 40, roll: 0 },
    to: { az: 12, el: 4, dist: 'auto92', fov: 38, roll: 0 },
    look: 'mid',
    anchorMode: 'origin',
    lookOffset: [0, 0.35, 0],
    ease: 'inOutCubic',
    isTwoShot: true,
    allowRoll: false,
    maxDegPerSec: 60,
    handheldMult: 0.85,
  },
  wide_stage_overview: {
    from: { az: -20, el: 22, dist: 14, fov: 50, roll: 0 },
    to: { az: 20, el: 16, dist: 12, fov: 46, roll: 0 },
    look: 'mid',
    anchorMode: 'origin',
    lookOffset: [0, 0.45, 0],
    ease: 'inOutCubic',
    isTwoShot: true,
    allowRoll: false,
    maxDegPerSec: 60,
    handheldMult: 0.65,
  },
  over_shoulder_dash: {
    from: { az: -150, el: 4, dist: 2.4, fov: 38, roll: 0 },
    to: { az: -165, el: 2, dist: 1.95, fov: 42, roll: 0 },
    look: 'victim',
    anchorMode: 'caster',
    lookOffset: [0, 0.35, 0],
    ease: 'inOutCubic',
    isTwoShot: false,
    allowRoll: false,
    maxDegPerSec: 60,
    handheldMult: 1.0,
  },
  aerial_top_drop: {
    from: { az: 10, el: 70, dist: 9, fov: 44, roll: 0 },
    to: { az: 0, el: 55, dist: 6, fov: 40, roll: 0 },
    look: 'impact',
    anchorMode: 'origin',
    lookOffset: [0, 0.2, 0],
    ease: 'inOutCubic',
    isTwoShot: true,
    allowRoll: false,
    maxDegPerSec: 60,
    handheldMult: 0.9,
  },
  dolly_pull_domain: {
    from: { az: 0, el: 0, dist: 4, fov: 24, roll: 0 },
    to: { az: 0, el: 0, dist: 9, fov: 52, roll: 0 },
    look: 'caster',
    anchorMode: 'caster',
    lookOffset: [0.18, 0.48, 0],
    ease: 'inOutCubic',
    isTwoShot: false,
    allowRoll: false,
    maxDegPerSec: 60,
    handheldMult: 0.55,
  },
  side_track_pan: {
    from: { az: 70, el: 2, dist: 6, fov: 40, roll: 0.08 },
    to: { az: -70, el: 2, dist: 6, fov: 40, roll: -0.06 },
    look: 'caster',
    anchorMode: 'caster',
    lookOffset: [0.15, 0.4, 0],
    ease: 'inOutCubic',
    isTwoShot: false,
    allowRoll: true,
    maxDegPerSec: 140,
    handheldMult: 1.0,
  },
  impact_tight_punch: {
    from: { az: 12, el: -4, dist: 4.2, fov: 36, roll: 0.06 },
    to: { az: 10, el: -2, dist: 3.15, fov: 28, roll: 0.09 },
    look: 'impact',
    anchorMode: 'origin',
    lookOffset: [0, 0.3, 0],
    ease: 'outExpo',
    isTwoShot: false,
    allowRoll: true,
    maxDegPerSec: Number.POSITIVE_INFINITY,
    handheldMult: 1.15,
  },
  orbital_arc_slow: {
    from: { az: -60, el: 10, dist: 5.5, fov: 38, roll: 0 },
    to: { az: 60, el: 14, dist: 5, fov: 36, roll: 0 },
    look: 'mid',
    anchorMode: 'origin',
    lookOffset: [0, 0.35, 0],
    ease: 'inOutCubic',
    isTwoShot: true,
    allowRoll: false,
    maxDegPerSec: 60,
    handheldMult: 0.9,
  },
  finisher_wide_launch: {
    from: { az: 15, el: -6, dist: 4, fov: 34, roll: 0 },
    to: { az: 5, el: 8, dist: 11, fov: 45, roll: 0 },
    look: 'victim',
    anchorMode: 'origin',
    lookOffset: [0, 0.35, 0],
    ease: 'holdThenIn',
    isTwoShot: false,
    allowRoll: false,
    maxDegPerSec: 60,
    handheldMult: 0.75,
  },
}

const MOTION_STYLE_TO_PRESET: Record<StoryboardMotionStyle, UltShotCamPreset> = {
  startup_pose: 'close_hero_low',
  dash_rush: 'over_shoulder_dash',
  air_flurry: 'orbital_arc_slow',
  domain_chant: 'dolly_pull_domain',
  beam_fire: 'over_shoulder_dash',
  sky_slam: 'aerial_top_drop',
  finisher_burst: 'finisher_wide_launch',
}

function evalEase(kind: ShotCamEase, tRaw: number, durationSec: number): number {
  const t = THREE.MathUtils.clamp(tRaw, 0, 1)
  if (kind === 'outExpo') {
    return t >= 1 ? 1 : 1 - Math.pow(2, -9 * t)
  }
  if (kind === 'holdThenIn') {
    const holdFrac = Math.min(0.25, 0.12 / Math.max(0.4, durationSec))
    if (t <= holdFrac) return 0
    const u = (t - holdFrac) / Math.max(0.01, 1 - holdFrac)
    return u * u * (3 - 2 * u)
  }
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) * 0.5
}

function resolveDistValue(
  raw: number | 'auto' | 'auto92',
  spanX: number,
  spanY: number,
  aspect: number,
  fovDeg: number,
): number {
  if (typeof raw === 'number') return raw
  const halfRad = THREE.MathUtils.degToRad(Math.max(18, fovDeg) * 0.5)
  const reqSpan = Math.max(spanX / Math.max(0.75, aspect), spanY, 2.4)
  const autoDist = (reqSpan / (2 * Math.tan(halfRad))) * 1.25
  const safeAuto = Math.max(4.6, autoDist)
  return raw === 'auto92' ? safeAuto * 0.92 : safeAuto
}

const _baseCenter = new THREE.Vector3()
const _finalCenter = new THREE.Vector3()

function resolveCenterVector(
  mode: ShotCamLookMode | 'origin',
  ctx: ShotCameraContext,
  out: THREE.Vector3,
): THREE.Vector3 {
  if (mode === 'origin') return out.copy(ctx.anchorOrigin)
  if (mode === 'caster') return out.copy(ctx.casterPos)
  if (mode === 'victim') return out.copy(ctx.victimPos)
  if (mode === 'impact') {
    return out.lerpVectors(ctx.casterPos, ctx.victimPos, 0.72)
  }
  return out.copy(ctx.bboxMid)
}

/**
 * 評估平滑低頻手持攝影機微晃動（Zero-Allocation，禁止 Math.random() 逐幀跳動）
 */
export function evaluateSmoothHandheldNoise(
  timeSec: number,
  mult: number,
  outPosOffset: THREE.Vector3,
): number {
  if (mult <= 0.0001) {
    outPosOffset.set(0, 0, 0)
    return 0
  }
  const amp = 0.03 * mult
  const nx = Math.sin(timeSec * Math.PI * 2 * 1.13) * 0.55 + Math.sin(timeSec * Math.PI * 2 * 2.31 + 1.2) * 0.45
  const ny = Math.sin(timeSec * Math.PI * 2 * 1.47 + 0.6) * 0.58 + Math.sin(timeSec * Math.PI * 2 * 2.71 + 2.4) * 0.42
  const nz = Math.sin(timeSec * Math.PI * 2 * 1.09 + 1.9) * 0.65 + Math.sin(timeSec * Math.PI * 2 * 2.11 + 0.3) * 0.35
  outPosOffset.set(nx * amp, ny * amp, nz * amp * 0.7)
  const rollAmp = 0.004 * mult
  return (Math.sin(timeSec * Math.PI * 2 * 1.63 + 0.8) * 0.65 + Math.sin(timeSec * Math.PI * 2 * 2.57) * 0.35) * rollAmp
}

/**
 * 解析分鏡對應的有效鏡頭預設（支援 StoryboardShot.cam 覆寫與最後一鏡退場接力保證）
 */
export function resolveEffectiveShotPreset(shot: StoryboardShot): UltShotCamPreset {
  if (shot.cam?.preset) return shot.cam.preset
  return MOTION_STYLE_TO_PRESET[shot.motionStyle] ?? 'two_shot_center'
}

/**
 * 純函式・Zero-Allocation 採樣分鏡內 t01 ∈ [0, 1] 的電影級 3D 球座標鏡位
 */
export function sampleShotCamera(
  shot: StoryboardShot,
  t01: number,
  ctx: ShotCameraContext,
  out: ShotCameraSampleOut,
): ShotCameraSampleOut {
  const override = shot.cam
  const presetKey = resolveEffectiveShotPreset(shot)
  const def = PRESET_DEFS[presetKey]
  const dur = Math.max(0.25, ctx.shotDurationSec)
  const t = THREE.MathUtils.clamp(t01, 0, 1)

  let fromAz = override?.from?.az ?? def.from.az
  let fromEl = override?.from?.el ?? def.from.el
  const fromDistRaw = override?.from?.dist ?? def.from.dist
  let fromFov = override?.from?.fov ?? def.from.fov
  let fromRoll = override?.from?.roll ?? def.from.roll

  let toAz = override?.to?.az ?? def.to.az
  let toEl = override?.to?.el ?? def.to.el
  const toDistRaw = override?.to?.dist ?? def.to.dist
  let toFov = override?.to?.fov ?? def.to.fov
  let toRoll = override?.to?.roll ?? def.to.roll

  const lookMode = override?.look ?? def.look
  const lookOff = override?.lookOffset ?? def.lookOffset
  const easeKind = override?.ease ?? def.ease
  const handheldMult = override?.handheldMult ?? def.handheldMult
  const allowRoll = def.allowRoll
  const maxDegPerSec = def.maxDegPerSec
  const isTwoShot = def.isTwoShot

  if (presetKey === 'impact_tight_punch') {
    fromAz = ctx.prevAz
    fromEl = ctx.prevEl
    fromFov = ctx.prevFov
    toAz = ctx.prevAz
    toEl = ctx.prevEl
    toFov = Math.max(24, ctx.prevFov - 8)
  }

  // 規格第 4 節第 10 條：最後一鏡結束時必須安全進入退場接力條件（az ±25°、el ±15°、FOV 38..46、roll 0）
  if (ctx.isFinalShot) {
    toAz = THREE.MathUtils.clamp(toAz, -22, 22)
    toEl = THREE.MathUtils.clamp(toEl, -12, 12)
    toFov = THREE.MathUtils.clamp(toFov, 39, 45)
    toRoll = 0
  }

  // 原場地運鏡限制：嚴禁繞到 2.5D 布景邊緣（az ±35°、el -15°～30°）
  if (ctx.liveStageMode) {
    fromAz = THREE.MathUtils.clamp(fromAz, -35, 35)
    toAz = THREE.MathUtils.clamp(toAz, -35, 35)
    fromEl = THREE.MathUtils.clamp(fromEl, -15, 30)
    toEl = THREE.MathUtils.clamp(toEl, -15, 30)
  }

  // 規格第 4 節第 9 條：一般鏡頭角速度 <= 60°/s（side_track_pan <= 140°/s）
  // 注意：inOutCubic 在 t=0.5 的瞬時斜率為 3.0（平滑階躍為 1.5）；若有 blendToPreset 則再保留頻寬餘裕
  if (Number.isFinite(maxDegPerSec)) {
    const basePeak = easeKind === 'outExpo' ? 6.0 : easeKind === 'holdThenIn' ? 2.4 : 3.05
    const peakSlope = override?.blendToPreset ? basePeak * 1.25 : basePeak
    const safeDegPerSec = maxDegPerSec * 0.88
    const maxSpan = (safeDegPerSec * dur) / peakSlope
    const dAz = toAz - fromAz
    if (Math.abs(dAz) > maxSpan) {
      if (ctx.isFinalShot) {
        fromAz = toAz - Math.sign(dAz) * maxSpan
      } else {
        const midAz = (fromAz + toAz) * 0.5
        const halfSpan = maxSpan * 0.5
        fromAz = midAz - Math.sign(dAz) * halfSpan
        toAz = midAz + Math.sign(dAz) * halfSpan
      }
    }
    const dEl = toEl - fromEl
    if (Math.abs(dEl) > maxSpan) {
      if (ctx.isFinalShot) {
        fromEl = toEl - Math.sign(dEl) * maxSpan
      } else {
        const midEl = (fromEl + toEl) * 0.5
        const halfSpan = maxSpan * 0.5
        fromEl = midEl - Math.sign(dEl) * halfSpan
        toEl = midEl + Math.sign(dEl) * halfSpan
      }
    }
  }

  // 荷蘭角規則第 7 條：非指定特寫／甩鏡不傾斜，其餘嚴格限縮在 ±0.12 rad
  if (!allowRoll) {
    fromRoll = 0
    toRoll = 0
  } else {
    fromRoll = THREE.MathUtils.clamp(fromRoll, -0.11, 0.11)
    toRoll = THREE.MathUtils.clamp(toRoll, -0.11, 0.11)
  }

  const fromDist = Math.max(
    ctx.liveStageMode ? 4.4 : 0,
    presetKey === 'impact_tight_punch'
      ? Math.max(2.0, ctx.prevDist)
      : resolveDistValue(fromDistRaw, ctx.spanX, ctx.spanY, ctx.aspect, fromFov),
  )
  const toDist = Math.max(
    ctx.liveStageMode ? 4.4 : 0,
    presetKey === 'impact_tight_punch'
      ? Math.max(2.0, ctx.prevDist * 0.75)
      : resolveDistValue(toDistRaw, ctx.spanX, ctx.spanY, ctx.aspect, toFov),
  )

  // Finisher 起手 280ms 疊加無跳變壓縮感，再平滑展開 Finisher_Wide_Launch 急退
  let punchDistScale = 1
  let punchFovDelta = 0
  if (shot.motionStyle === 'finisher_burst' && presetKey === 'finisher_wide_launch') {
    const punchWindow = Math.min(0.32, dur * 0.18)
    if (ctx.shotElapsedSec < punchWindow) {
      const pu = ctx.shotElapsedSec / Math.max(0.05, punchWindow)
      const bell = Math.sin(pu * Math.PI)
      punchDistScale = 1 - bell * 0.22
      punchFovDelta = -bell * 5.5
    }
  }

  // 空中連打每次命中時疊加溫和微推近（無瞬移）
  if (ctx.hitPunch01 > 0.001) {
    punchDistScale *= 1 - ctx.hitPunch01 * 0.14
    punchFovDelta -= ctx.hitPunch01 * 4.5
  }

  const e = evalEase(easeKind, t, dur)
  let az = THREE.MathUtils.lerp(fromAz, toAz, e)
  let el = THREE.MathUtils.lerp(fromEl, toEl, e)
  let dist = THREE.MathUtils.lerp(fromDist, toDist, e) * punchDistScale
  let fov = THREE.MathUtils.clamp(THREE.MathUtils.lerp(fromFov, toFov, e) + punchFovDelta, 24, 56)
  let roll = THREE.MathUtils.lerp(fromRoll, toRoll, e) * ctx.dirSign

  // 選填同鏡後半段平滑轉接另一鏡位預設
  if (override?.blendToPreset) {
    const split = override.blendSplit01 ?? 0.58
    if (t > split) {
      const bDef = PRESET_DEFS[override.blendToPreset]
      const bu = (t - split) / Math.max(0.05, 1 - split)
      const be = bu * bu * (3 - 2 * bu)
      const endAz = ctx.isFinalShot ? THREE.MathUtils.clamp(bDef.to.az, -22, 22) : bDef.to.az
      const endEl = ctx.isFinalShot ? THREE.MathUtils.clamp(bDef.to.el, -12, 12) : bDef.to.el
      const endFov = ctx.isFinalShot ? THREE.MathUtils.clamp(bDef.to.fov, 39, 45) : bDef.to.fov
      const endDist = resolveDistValue(bDef.to.dist, ctx.spanX, ctx.spanY, ctx.aspect, endFov)
      az = THREE.MathUtils.lerp(az, endAz, be)
      el = THREE.MathUtils.lerp(el, endEl, be)
      dist = THREE.MathUtils.lerp(dist, endDist, be)
      fov = THREE.MathUtils.clamp(THREE.MathUtils.lerp(fov, endFov, be), 24, 56)
      roll = THREE.MathUtils.lerp(roll, 0, be)
    }
  }

  resolveCenterVector(lookMode, ctx, _finalCenter)
  out.look.set(
    _finalCenter.x + lookOff[0] * ctx.dirSign,
    _finalCenter.y + lookOff[1],
    _finalCenter.z + lookOff[2],
  )

  const anchorTarget = def.anchorMode === 'origin' ? 'origin' : def.anchorMode
  resolveCenterVector(anchorTarget, ctx, _baseCenter)
  if (def.anchorMode === 'caster') {
    _baseCenter.y += 0.65
  }

  const azRad = THREE.MathUtils.degToRad(az * ctx.dirSign)
  const elRad = THREE.MathUtils.degToRad(el)
  const cosEl = Math.cos(elRad)
  const sx = Math.sin(azRad) * cosEl
  const sy = Math.sin(elRad)
  const sz = Math.cos(azRad) * cosEl

  out.pos.set(
    _baseCenter.x + sx * dist,
    _baseCenter.y + sy * dist,
    _baseCenter.z + sz * dist,
  )

  out.fov = fov
  out.roll = roll
  out.az = az
  out.el = el
  out.dist = dist
  out.handheldMult = handheldMult
  out.isTwoShot = isTwoShot
  out.maxDegPerSec = maxDegPerSec
  out.activePreset = presetKey
  return out
}
