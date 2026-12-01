import type { CharacterId, FighterId } from '../types'
import type { StoryboardMotionStyle } from './UltimateStoryboardManifest'

export interface UltActorPoseState {
  active: boolean
  role: 'caster' | 'victim'
  charId: CharacterId
  motion: StoryboardMotionStyle
  shotIdx: number
  shotT01: number
  hitPulse01: number
  hitstopFreeze: boolean
  launchT01: number
  elapsedSec: number
}

export interface UltLimbPoseTarget {
  rootPosY: number
  rootRotX: number
  rootRotY: number
  rootRotZ: number
  scaleX: number
  scaleY: number
  scaleZ: number
  armA: [number, number, number]
  armB: [number, number, number]
  legL: [number, number, number]
  legR: [number, number, number]
  secondaryTargetX: number
  secondaryTargetZ: number
}

const _poseMap = new Map<FighterId, UltActorPoseState>()

export function setUltActorPose(
  fighterId: FighterId,
  next: Omit<UltActorPoseState, 'active'> & { active?: boolean },
): void {
  let slot = _poseMap.get(fighterId)
  if (!slot) {
    slot = {
      active: next.active ?? true,
      role: next.role,
      charId: next.charId,
      motion: next.motion,
      shotIdx: next.shotIdx,
      shotT01: next.shotT01,
      hitPulse01: next.hitPulse01,
      hitstopFreeze: next.hitstopFreeze,
      launchT01: next.launchT01,
      elapsedSec: next.elapsedSec,
    }
    _poseMap.set(fighterId, slot)
    return
  }
  slot.active = next.active ?? true
  slot.role = next.role
  slot.charId = next.charId
  slot.motion = next.motion
  slot.shotIdx = next.shotIdx
  slot.shotT01 = next.shotT01
  slot.hitPulse01 = next.hitPulse01
  slot.hitstopFreeze = next.hitstopFreeze
  slot.launchT01 = next.launchT01
  slot.elapsedSec = next.elapsedSec
}

export function clearUltActorPose(fighterId: FighterId): void {
  const slot = _poseMap.get(fighterId)
  if (slot) slot.active = false
}

export function clearAllUltActorPoses(): void {
  _poseMap.forEach((slot) => {
    slot.active = false
  })
}

export function getUltActorPose(fighterId: FighterId): UltActorPoseState | null {
  const slot = _poseMap.get(fighterId)
  return slot && slot.active ? slot : null
}

function clamp01(v: number): number {
  return v < 0 ? 0 : v > 1 ? 1 : v
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t
}

function easeOutCubic(t: number): number {
  const u = clamp01(t)
  return 1 - Math.pow(1 - u, 3)
}

function easeOutBack(t: number, overshoot = 1.70158): number {
  const u = clamp01(t) - 1
  return 1 + (overshoot + 1) * u * u * u + overshoot * u * u
}

function applyVolumeStretch(out: UltLimbPoseTarget, targetScaleY: number): void {
  const sy = Math.max(0.76, Math.min(1.18, targetScaleY))
  const sxz = 1 / Math.sqrt(sy)
  out.scaleY = sy
  out.scaleX = sxz
  out.scaleZ = sxz
}

function setPoseDefaults(out: UltLimbPoseTarget): void {
  out.rootPosY = 0
  out.rootRotX = 0
  out.rootRotY = 0
  out.rootRotZ = 0
  out.scaleX = 1
  out.scaleY = 1
  out.scaleZ = 1
  out.armA[0] = 0
  out.armA[1] = 0
  out.armA[2] = 0
  out.armB[0] = 0
  out.armB[1] = 0
  out.armB[2] = 0
  out.legL[0] = 0
  out.legL[1] = 0
  out.legL[2] = 0
  out.legR[0] = 0
  out.legR[1] = 0
  out.legR[2] = 0
  out.secondaryTargetX = 0
  out.secondaryTargetZ = 0
}

function evaluateVictimPose(pose: UltActorPoseState, out: UltLimbPoseTarget): void {
  const sec = pose.elapsedSec
  const hp = clamp01(pose.hitPulse01)
  const lt = clamp01(pose.launchT01)

  if (lt > 0.001) {
    // 擊飛段：四肢向外張開甩開，沿飛行軸旋轉，隨飛遠略微縮小
    const tumble = lt * 8.5
    out.rootRotX = Math.sin(tumble * 0.7) * 0.75
    out.rootRotZ = -tumble
    out.rootRotY = Math.cos(tumble * 0.5) * 0.45
    const sprawl = 0.65 + 0.55 * easeOutCubic(Math.min(1, lt * 2.5))
    out.armA[0] = -1.6 * sprawl
    out.armA[2] = -0.95 * sprawl
    out.armB[0] = -1.35 * sprawl
    out.armB[2] = 0.95 * sprawl
    out.legL[0] = 0.85 * sprawl
    out.legL[2] = -0.45
    out.legR[0] = -0.95 * sprawl
    out.legR[2] = 0.45
    applyVolumeStretch(out, 1.04)
    out.secondaryTargetX = 0.55
    out.secondaryTargetZ = 0.35
    return
  }

  if (pose.motion === 'air_flurry') {
    // 空中連擊中：布偶般四肢鬆散不同相位擺動（非剛體）
    const wA = Math.sin(sec * 9.5)
    const wB = Math.sin(sec * 8.1 + 1.9)
    const wL = Math.sin(sec * 7.2 + 3.4)
    out.rootRotX = -0.32 - hp * 0.45 + wA * 0.14
    out.rootRotZ = Math.sin(sec * 5.8) * 0.28 + hp * 0.26
    out.rootRotY = Math.cos(sec * 4.9) * 0.22
    out.armA[0] = -0.85 + wA * 0.65 - hp * 0.6
    out.armA[2] = -0.55 + Math.cos(sec * 7.5) * 0.35
    out.armB[0] = -0.75 + wB * 0.65 - hp * 0.55
    out.armB[2] = 0.55 + Math.sin(sec * 7.1) * 0.35
    out.legL[0] = 0.45 + wL * 0.55
    out.legL[2] = -0.22 + wB * 0.18
    out.legR[0] = 0.35 - wL * 0.52
    out.legR[2] = 0.22 - wA * 0.18
    applyVolumeStretch(out, 1 - hp * 0.1)
    out.secondaryTargetX = 0.35 + wA * 0.25
    out.secondaryTargetZ = wB * 0.25
    return
  }

  // 一般命中：依受擊方向後仰甩頭，150ms 回復
  const recoil = hp * hp
  out.rootRotX = -0.52 * recoil + Math.sin(sec * 3.5) * 0.08
  out.rootRotZ = 0.26 * recoil
  out.rootRotY = -0.18 * recoil
  out.armA[0] = -1.25 * recoil - 0.35
  out.armA[2] = -0.45 * recoil - 0.2
  out.armB[0] = -1.1 * recoil - 0.35
  out.armB[2] = 0.45 * recoil + 0.2
  out.legL[0] = 0.42 * recoil
  out.legR[0] = -0.28 * recoil
  applyVolumeStretch(out, 1 - 0.12 * recoil)
  out.secondaryTargetX = 0.45 * recoil
  out.secondaryTargetZ = 0.22 * recoil
}

function evaluateLuigiPose(pose: UltActorPoseState, out: UltLimbPoseTarget): void {
  const t = clamp01(pose.shotT01)
  const sec = pose.elapsedSec

  if (pose.shotIdx === 0) {
    // Shot 1：膝蓋高頻小幅發抖＋雙手緊抱吸塵器 -> 後半深吸一口氣挺胸
    if (t < 0.62) {
      const tremble = Math.sin(sec * 38) * 0.12
      const armTremble = Math.sin(sec * 32 + 0.8) * 0.07
      out.rootPosY = -0.05 + Math.abs(Math.sin(sec * 19)) * 0.018
      out.rootRotX = 0.16
      out.rootRotZ = Math.sin(sec * 24) * 0.04
      out.armA[0] = -0.95 + armTremble
      out.armA[1] = -0.42
      out.armB[0] = -0.95 - armTremble
      out.armB[1] = 0.42
      out.legL[0] = tremble
      out.legR[0] = -tremble
      applyVolumeStretch(out, 0.96)
    } else {
      const p = easeOutBack((t - 0.62) / 0.38, 1.3)
      out.rootPosY = lerp(-0.04, 0.03, p)
      out.rootRotX = lerp(0.14, -0.1, p)
      out.armA[0] = lerp(-0.95, -1.12, p)
      out.armA[1] = -0.28
      out.armB[0] = lerp(-0.95, -1.12, p)
      out.armB[1] = 0.28
      out.legL[0] = -0.15 * p
      out.legR[0] = 0.15 * p
      applyVolumeStretch(out, lerp(0.95, 1.05, p))
    }
    return
  }

  if (pose.shotIdx === 1) {
    // Shot 2：雙腳弓步撐地、身體後仰對抗強大吸力、吸口前端高速微震
    const vib = Math.sin(sec * 44) * 0.06
    const brace = easeOutCubic(Math.min(1, t * 2.5))
    out.rootPosY = -0.06 * brace
    out.rootRotX = -0.36 * brace + vib * 0.35
    out.armA[0] = -1.25 + vib
    out.armA[1] = -0.22
    out.armB[0] = -1.25 - vib
    out.armB[1] = 0.22
    out.legL[0] = -0.68 * brace
    out.legR[0] = 0.58 * brace
    applyVolumeStretch(out, 0.96)
    out.secondaryTargetX = -0.24
    return
  }

  // Shot 3：反轉噴射被後座力推著往後滑 -> 最後舉臂比出勝利姿勢
  if (t < 0.72) {
    const recoilVib = Math.sin(sec * 36) * 0.09
    out.rootPosY = -0.04
    out.rootRotX = -0.32
    out.rootRotY = Math.sin(t * Math.PI * 2) * 0.42
    out.armA[0] = -1.35 + recoilVib
    out.armB[0] = -1.35 - recoilVib
    out.legL[0] = -0.45
    out.legR[0] = 0.42
    applyVolumeStretch(out, 0.94)
  } else {
    const vic = easeOutBack((t - 0.72) / 0.28, 1.45)
    out.rootPosY = 0.02 * vic
    out.rootRotX = -0.05 * vic
    out.armA[0] = lerp(-1.2, -2.55, vic)
    out.armA[2] = -0.35 * vic
    out.armB[0] = lerp(-1.1, 0.25, vic)
    out.armB[2] = 0.3 * vic
    out.legL[0] = lerp(-0.3, 0.08, vic)
    out.legR[0] = lerp(0.3, -0.08, vic)
    applyVolumeStretch(out, lerp(0.95, 1.04, vic))
  }
}

function evaluateJinshiPose(pose: UltActorPoseState, out: UltLimbPoseTarget): void {
  const t = clamp01(pose.shotT01)
  const smooth = t * t * (3 - 2 * t)

  if (pose.shotIdx === 0) {
    // Shot 1：緩慢優雅轉身 ＋ 抬手撥袖（無過衝）
    out.rootPosY = Math.sin(smooth * Math.PI) * 0.03
    out.rootRotY = lerp(-0.32, 0.14, smooth)
    out.rootRotX = lerp(0.06, -0.05, smooth)
    out.armA[0] = -0.45 - Math.sin(smooth * Math.PI) * 0.52
    out.armA[2] = -0.22 - smooth * 0.24
    out.armB[0] = -0.22
    out.armB[2] = 0.18
    out.legL[0] = 0.08
    out.legR[0] = -0.12
    out.secondaryTargetX = -0.18 * Math.sin(smooth * Math.PI)
    out.secondaryTargetZ = 0.14
    return
  }

  if (pose.shotIdx === 1) {
    // Shot 2：抬手舉臂後優雅向前揮落，下令禁軍出陣
    if (t < 0.35) {
      const u = easeOutCubic(t / 0.35)
      out.armA[0] = lerp(-0.3, -2.25, u)
      out.armA[2] = lerp(-0.15, -0.55, u)
      out.armB[0] = -0.35
      out.rootRotY = lerp(0.1, -0.12, u)
      out.rootRotX = -0.06 * u
    } else {
      const u = easeOutCubic(Math.min(1, (t - 0.35) / 0.32))
      out.armA[0] = lerp(-2.25, -0.95, u)
      out.armA[2] = lerp(-0.55, 0.18, u)
      out.armA[1] = 0.32 * u
      out.armB[0] = -0.42
      out.rootRotY = lerp(-0.12, 0.24, u)
      out.rootRotX = lerp(-0.06, 0.1, u)
    }
    out.legL[0] = -0.18
    out.legR[0] = 0.18
    out.secondaryTargetX = 0.26
    return
  }

  // Shot 3：揮斬後緩緩背對鏡頭、回頭一瞥並停格
  if (t < 0.28) {
    const u = easeOutCubic(t / 0.28)
    out.armA[0] = lerp(-1.8, -0.25, u)
    out.armA[2] = lerp(0.35, -0.55, u)
    out.rootRotY = lerp(0.1, 0.45, u)
  } else {
    const turn = easeOutCubic(Math.min(1, (t - 0.28) / 0.42))
    out.rootRotY = lerp(0.45, Math.PI * 0.78, turn) // 轉身背對鏡頭，微側臉回眸
    out.rootRotX = -0.05
    out.armA[0] = 0.12
    out.armA[2] = -0.25
    out.armB[0] = -0.18
    out.armB[2] = 0.22
    out.legL[0] = 0.08
    out.legR[0] = -0.1
  }
  out.secondaryTargetX = -0.22
  out.secondaryTargetZ = 0.18
}

function evaluateGenericCasterPose(pose: UltActorPoseState, out: UltLimbPoseTarget): void {
  const t = clamp01(pose.shotT01)
  const sec = pose.elapsedSec

  switch (pose.motion) {
    case 'startup_pose': {
      // 0–0.3 重心下沉手收胸前；0.3–0.45 抬頭挺胸展開（10% 回彈過衝）；0.45–1.0 呼吸律動
      if (t < 0.3) {
        const u = easeOutCubic(t / 0.3)
        out.rootPosY = -0.09 * u
        out.rootRotX = 0.22 * u
        out.armA[0] = -0.95 * u
        out.armA[1] = -0.55 * u
        out.armB[0] = -0.95 * u
        out.armB[1] = 0.55 * u
        out.legL[0] = -0.28 * u
        out.legR[0] = 0.22 * u
        applyVolumeStretch(out, lerp(1, 0.92, u))
        out.secondaryTargetX = -0.2 * u
      } else if (t < 0.48) {
        const u = easeOutBack((t - 0.3) / 0.18, 1.75)
        out.rootPosY = lerp(-0.09, 0.04, u)
        out.rootRotX = lerp(0.22, -0.12, u)
        out.armA[0] = lerp(-0.95, -1.85, u)
        out.armA[2] = -0.68 * u
        out.armB[0] = lerp(-0.95, -0.75, u)
        out.armB[2] = 0.62 * u
        out.legL[0] = lerp(-0.28, 0.18, u)
        out.legR[0] = lerp(0.22, -0.22, u)
        applyVolumeStretch(out, lerp(0.92, 1.06, u))
        out.secondaryTargetX = 0.35
      } else {
        const breath = Math.sin(sec * 3.4) * 0.025
        out.rootPosY = 0.04 + breath
        out.rootRotX = -0.1
        out.armA[0] = -1.78 + breath * 2
        out.armA[2] = -0.64
        out.armB[0] = -0.72 - breath * 2
        out.armB[2] = 0.58
        out.legL[0] = 0.16
        out.legR[0] = -0.2
        applyVolumeStretch(out, 1.01 + breath * 0.4)
        out.secondaryTargetX = 0.28 + Math.sin(sec * 4.5) * 0.15
      }
      break
    }

    case 'dash_rush': {
      // 0–0.15 後腳蹬地前傾30°；0.15–0.35 爆發前衝拉伸 1.1x 手後甩；0.35–1.0 揮擊弧線延續
      if (t < 0.15) {
        const u = easeOutCubic(t / 0.15)
        out.rootPosY = -0.08 * u
        out.rootRotX = 0.48 * u
        out.armA[0] = 0.85 * u
        out.armB[0] = 0.65 * u
        out.legL[0] = -0.55 * u
        out.legR[0] = 0.68 * u
        applyVolumeStretch(out, lerp(1, 0.9, u))
        out.secondaryTargetX = -0.35 * u
      } else if (t < 0.35) {
        const u = easeOutCubic((t - 0.15) / 0.2)
        out.rootPosY = 0.05 * u
        out.rootRotX = lerp(0.48, 0.52, u)
        out.armA[0] = lerp(0.85, 1.25, u)
        out.armA[2] = -0.35 * u
        out.armB[0] = lerp(0.65, 1.15, u)
        out.armB[2] = 0.35 * u
        out.legL[0] = lerp(-0.55, 0.55, u)
        out.legR[0] = lerp(0.68, -0.75, u)
        applyVolumeStretch(out, lerp(0.92, 1.1, u))
        out.secondaryTargetX = 0.55
      } else {
        const u = easeOutBack(Math.min(1, (t - 0.35) / 0.25), 1.5)
        const arcSwing = Math.sin(u * Math.PI * 0.65) * 0.55
        out.rootRotX = lerp(0.5, 0.18, u)
        out.rootRotY = lerp(-0.35, 0.38, u)
        out.armA[0] = lerp(1.25, -2.1, u)
        out.armA[2] = -0.45 - arcSwing
        out.armB[0] = lerp(1.15, 0.45, u)
        out.legL[0] = 0.25
        out.legR[0] = -0.42
        applyVolumeStretch(out, lerp(1.1, 1.0, u))
        out.secondaryTargetX = -0.32
      }
      break
    }

    case 'air_flurry': {
      // 反覆連段循環：0.08 比例收手 -> 左右交替弧線揮擊
      const cycles = 4.5
      const cyc = (t * cycles) % 1
      const stepIdx = Math.floor(t * cycles)
      const useRight = stepIdx % 2 === 0
      const dirSign = useRight ? 1 : -1

      if (cyc < 0.45) {
        // 收手預備（反方向蓄力）
        const u = easeOutCubic(cyc / 0.45)
        out.rootRotY = lerp(dirSign * 0.25, -dirSign * 0.36, u)
        out.rootRotX = 0.14
        if (useRight) {
          out.armA[0] = lerp(-1.4, 0.75, u)
          out.armA[2] = -0.55
          out.armB[0] = -0.45
        } else {
          out.armB[0] = lerp(-1.4, 0.75, u)
          out.armB[2] = 0.55
          out.armA[0] = -0.45
        }
        applyVolumeStretch(out, 0.96)
      } else {
        // 弧線揮擊（ease-out + back overshoot）
        const u = easeOutBack((cyc - 0.45) / 0.55, 1.4)
        const arc = Math.sin(u * Math.PI) * 0.65
        out.rootRotY = lerp(-dirSign * 0.36, dirSign * 0.42, u)
        out.rootRotX = -0.1
        if (useRight) {
          out.armA[0] = lerp(0.75, -2.25, u)
          out.armA[2] = -0.25 - arc
          out.armB[0] = 0.35
        } else {
          out.armB[0] = lerp(0.75, -2.25, u)
          out.armB[2] = 0.25 + arc
          out.armA[0] = 0.35
        }
        applyVolumeStretch(out, 1.05)
        out.secondaryTargetX = -dirSign * 0.4
      }
      out.legL[0] = 0.32
      out.legR[0] = -0.28
      break
    }

    case 'domain_chant': {
      // 0–0.2 結印交扣 -> 0.2–0.4 張開雙手浮起 +0.3 -> 懸浮擺動
      if (t < 0.2) {
        const u = easeOutCubic(t / 0.2)
        out.armA[0] = -1.18 * u
        out.armA[1] = -0.62 * u
        out.armB[0] = -1.18 * u
        out.armB[1] = 0.62 * u
        out.rootPosY = -0.05 * u
        applyVolumeStretch(out, 0.95)
      } else if (t < 0.45) {
        const u = easeOutBack((t - 0.2) / 0.25, 1.4)
        out.rootPosY = lerp(-0.05, 0.3, u)
        out.rootRotX = -0.14 * u
        out.armA[0] = lerp(-1.18, -1.65, u)
        out.armA[1] = lerp(-0.62, 0.25, u)
        out.armA[2] = -0.95 * u
        out.armB[0] = lerp(-1.18, -1.65, u)
        out.armB[1] = lerp(0.62, -0.25, u)
        out.armB[2] = 0.95 * u
        out.legL[0] = 0.22 * u
        out.legR[0] = -0.18 * u
        out.secondaryTargetZ = 0.45
      } else {
        const hover = Math.sin(sec * 3.1) * 0.06
        out.rootPosY = 0.3 + hover
        out.rootRotX = -0.12 + Math.sin(sec * 2.2) * 0.04
        out.armA[0] = -1.6 + hover
        out.armA[2] = -0.92
        out.armB[0] = -1.6 - hover
        out.armB[2] = 0.92
        out.legL[0] = 0.25 + hover
        out.legR[0] = -0.15 - hover
        out.secondaryTargetZ = 0.55
        out.secondaryTargetX = Math.sin(sec * 4) * 0.22
      }
      break
    }

    case 'beam_fire': {
      // 0–0.3 蓄力手後拉壓縮 -> 0.3–0.4 猛推前傾發射 -> 發射震動與收招
      if (t < 0.3) {
        const u = easeOutCubic(t / 0.3)
        out.rootPosY = -0.06 * u
        out.rootRotX = 0.12 * u
        out.armA[0] = lerp(-0.4, 0.65, u)
        out.armB[0] = lerp(-0.4, 0.65, u)
        applyVolumeStretch(out, lerp(1, 0.92, u))
      } else if (t < 0.42) {
        const u = easeOutBack((t - 0.3) / 0.12, 1.5)
        out.rootRotX = lerp(0.12, -0.22, u)
        out.armA[0] = lerp(0.65, -1.65, u)
        out.armA[1] = -0.18
        out.armB[0] = lerp(0.65, -1.65, u)
        out.armB[1] = 0.18
        out.legL[0] = -0.42 * u
        out.legR[0] = 0.45 * u
        applyVolumeStretch(out, lerp(0.92, 1.05, u))
      } else {
        const trem = t < 0.85 ? Math.sin(sec * 42) * 0.075 : 0
        const settle = t > 0.85 ? clamp01((t - 0.85) / 0.15) : 0
        out.rootRotX = lerp(-0.2, 0, settle)
        out.armA[0] = lerp(-1.62 + trem, -0.35, settle)
        out.armB[0] = lerp(-1.62 - trem, -0.35, settle)
        out.legL[0] = -0.38
        out.legR[0] = 0.4
        out.secondaryTargetX = -0.45 * (1 - settle)
      }
      break
    }

    case 'sky_slam': {
      // 0–0.25 躍起蜷縮 -> 0.25–0.5 頭下腳上俯衝（允許大幅整體旋轉）-> 0.5–1.0 落地壓扁 0.85 回彈
      if (t < 0.25) {
        const u = easeOutCubic(t / 0.25)
        out.rootPosY = 0.25 * u
        out.rootRotX = -0.45 * u
        out.armA[0] = -2.2 * u
        out.armB[0] = -2.2 * u
        out.legL[0] = -0.95 * u
        out.legR[0] = -0.95 * u
        applyVolumeStretch(out, 0.9)
      } else if (t < 0.5) {
        const u = (t - 0.25) / 0.25
        out.rootRotX = lerp(-0.45, Math.PI * 0.92, u)
        out.armA[0] = -2.5
        out.armB[0] = -2.5
        out.legL[0] = 0.35
        out.legR[0] = 0.35
        applyVolumeStretch(out, 1.12)
      } else {
        const landU = clamp01((t - 0.5) / 0.18)
        const rebU = clamp01((t - 0.68) / 0.32)
        const squash = landU < 1 ? lerp(1.0, 0.85, easeOutCubic(landU)) : lerp(0.85, 1.0, easeOutBack(rebU, 1.3))
        out.rootRotX = lerp(0.45, 0.08, clamp01((t - 0.5) * 3))
        out.rootPosY = -0.1 * (1 - rebU)
        out.armA[0] = -1.1
        out.armA[2] = -0.65
        out.armB[0] = -1.1
        out.armB[2] = 0.65
        out.legL[0] = -0.45
        out.legR[0] = 0.45
        applyVolumeStretch(out, squash)
      }
      break
    }

    case 'finisher_burst':
    default: {
      // 0–0.2 最大幅度蓄力 -> 0.2–0.32 全力一擊（弧線揮斬）-> 0.32–1.0 帥氣收招停格
      if (t < 0.2) {
        const u = easeOutCubic(t / 0.2)
        out.rootPosY = -0.1 * u
        out.rootRotY = -0.48 * u
        out.rootRotX = 0.24 * u
        out.armA[0] = 0.95 * u
        out.armA[2] = -0.65 * u
        out.armB[0] = -0.8 * u
        out.legL[0] = -0.45 * u
        out.legR[0] = 0.55 * u
        applyVolumeStretch(out, lerp(1, 0.88, u))
        out.secondaryTargetX = -0.3 * u
      } else if (t < 0.34) {
        const u = easeOutBack((t - 0.2) / 0.14, 1.75)
        const arc = Math.sin(u * Math.PI) * 0.72
        out.rootPosY = lerp(-0.1, 0.06, u)
        out.rootRotY = lerp(-0.48, 0.45, u)
        out.rootRotX = lerp(0.24, -0.16, u)
        out.armA[0] = lerp(0.95, -2.45, u)
        out.armA[2] = -0.45 - arc
        out.armB[0] = lerp(-0.8, 0.55, u)
        out.armB[2] = 0.42
        out.legL[0] = 0.45
        out.legR[0] = -0.52
        applyVolumeStretch(out, lerp(0.9, 1.1, Math.sin(u * Math.PI * 0.7)))
        out.secondaryTargetX = 0.55
      } else {
        const settle = easeOutCubic(Math.min(1, (t - 0.34) / 0.25))
        out.rootRotY = lerp(0.45, 0.36, settle)
        out.rootRotX = lerp(-0.16, -0.06, settle)
        out.armA[0] = lerp(-2.45, -1.95, settle)
        out.armA[2] = -0.55
        out.armB[0] = 0.45
        out.armB[2] = 0.35
        out.legL[0] = 0.32
        out.legR[0] = -0.38
        applyVolumeStretch(out, 1.0)
        out.secondaryTargetX = 0.25
      }
      break
    }
  }
}

/**
 * 依據大招動作通道狀態計算角色四肢／重心／體積縮放／延遲物理目標（Zero-Allocation）
 */
export function evaluateUltLimbPose(pose: UltActorPoseState, out: UltLimbPoseTarget): UltLimbPoseTarget {
  setPoseDefaults(out)
  if (pose.role === 'victim') {
    evaluateVictimPose(pose, out)
    return out
  }
  if (pose.charId === 'luigi') {
    evaluateLuigiPose(pose, out)
    return out
  }
  if (pose.charId === 'jinshi') {
    evaluateJinshiPose(pose, out)
    return out
  }
  evaluateGenericCasterPose(pose, out)
  return out
}
