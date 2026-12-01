import { CHARACTERS, CHARACTER_IDS } from '../characters'
import { getSkill } from '../skills/registry'
import type { SkillDef } from '../types'

export type FighterMoveSlot =
  | 'JAB_1'
  | 'JAB_2'
  | 'JAB_3'
  | 'D_TILT'
  | 'U_TILT'
  | 'F_TILT'
  | 'N_AIR'
  | 'F_AIR'
  | 'B_AIR'
  | 'U_AIR'
  | 'D_AIR'
  | 'U_SMASH'
  | 'F_SMASH'
  | 'D_SMASH'
  | 'NEUTRAL_B'
  | 'SIDE_B'
  | 'UP_B'
  | 'DOWN_B'

export interface CharacterMoveFrameData {
  slot: FighterMoveSlot
  moveName: string
  startupFrames: number
  activeFrames: number
  endlagFrames: number
  landingLagFrames?: number
  autoCancelAfterFrame?: number
  damage: number
  baseKnockback: number
  knockbackGrowth: number
  launchAngleDeg: number
  isComboStarter?: boolean
  allowHitCancel?: boolean
}

export interface FighterRosterMoveEntry {
  characterId: string
  weight: number
  moves: CharacterMoveFrameData[]
}

export interface ComboCalibrationOptions {
  referenceTargetWeight?: number
  referencePercent?: number
  minFrameAdvantageAt20Pct?: number
  preserveMeteorSpikes?: boolean
}

export interface CalibratedMoveReport {
  characterId: string
  slot: FighterMoveSlot
  moveName: string
  calibrated: CharacterMoveFrameData
  estimatedHitstunAt20Pct: number
  estimatedFrameAdvantageAt20Pct: number
}

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v))

export function estimateKnockbackSpeedAtPercent(
  bkb: number,
  kbg: number,
  damage: number,
  targetWeight: number,
  targetPercent: number,
): number {
  const safeWeight = Math.max(40, targetWeight)
  const scaledDmgTerm =
    (targetPercent / 10 + (targetPercent * Math.max(1, damage)) / 20) * (200 / (safeWeight + 100)) * 1.4
  const rawKb = (scaledDmgTerm + 18) * (Math.max(5, kbg) / 100) + Math.max(0, bkb)
  return rawKb * 1.45
}

export function estimateHitstunFrames(kbSpeed: number): number {
  return Math.floor(kbSpeed * 0.42)
}

function isMeteorAngleDeg(deg: number): boolean {
  const norm = ((deg % 360) + 360) % 360
  return norm >= 255 && norm <= 295
}

export function calibrateComboStarterMoves(
  roster: FighterRosterMoveEntry[],
  options?: ComboCalibrationOptions,
): CalibratedMoveReport[] {
  const refWeight = options?.referenceTargetWeight ?? 100
  const refPct = options?.referencePercent ?? 20
  const minAdv = options?.minFrameAdvantageAt20Pct ?? 8
  const preserveMeteor = options?.preserveMeteorSpikes ?? true

  const reports: CalibratedMoveReport[] = []

  for (let i = 0; i < roster.length; i++) {
    const entry = roster[i]
    for (let j = 0; j < entry.moves.length; j++) {
      const m = entry.moves[j]
      const totalFrames = Math.max(
        m.startupFrames + m.activeFrames + m.endlagFrames,
        m.autoCancelAfterFrame ?? 0,
      )
      const cal: CharacterMoveFrameData = { ...m }

      if (m.slot === 'D_TILT') {
        cal.launchAngleDeg = clamp(m.launchAngleDeg, 70, 76)
        cal.baseKnockback = clamp(m.baseKnockback, 20, 28)
        cal.knockbackGrowth = clamp(m.knockbackGrowth, 28, 42)
        cal.endlagFrames = Math.round(clamp(m.endlagFrames, 9, 14))
        cal.allowHitCancel = false
        cal.isComboStarter = true
      } else if (m.slot === 'U_TILT') {
        cal.launchAngleDeg = clamp(m.launchAngleDeg, 76, 82)
        cal.baseKnockback = clamp(m.baseKnockback, 22, 30)
        cal.knockbackGrowth = clamp(m.knockbackGrowth, 30, 45)
        cal.endlagFrames = Math.round(clamp(m.endlagFrames, 10, 15))
        cal.allowHitCancel = false
        cal.isComboStarter = true
      } else if (m.slot === 'F_AIR' || m.slot === 'N_AIR' || m.slot === 'U_AIR' || m.slot === 'D_AIR') {
        const isMeteor = preserveMeteor && isMeteorAngleDeg(m.launchAngleDeg)
        const isStarter = m.slot !== 'D_AIR' && !isMeteor && (m.isComboStarter !== false)
        if (isMeteor) {
          cal.launchAngleDeg = m.launchAngleDeg
        } else if (isStarter) {
          cal.launchAngleDeg = clamp(m.launchAngleDeg, 70, 75)
          cal.baseKnockback = clamp(m.baseKnockback, 18, 28)
          cal.knockbackGrowth = clamp(m.knockbackGrowth, 25, 42)
          cal.endlagFrames = Math.round(clamp(m.endlagFrames, 10, 15))
          cal.isComboStarter = true
        }
        cal.landingLagFrames = Math.round(clamp(m.landingLagFrames ?? 8, 6, 11))
        cal.autoCancelAfterFrame = Math.max(m.startupFrames + m.activeFrames + 2, totalFrames - 9)
      } else if (m.slot === 'JAB_1' || m.slot === 'JAB_2') {
        cal.allowHitCancel = true
        cal.endlagFrames = Math.round(clamp(m.endlagFrames, 8, 12))
      }

      const enforceStarterAdv =
        cal.slot === 'D_TILT' ||
        cal.slot === 'U_TILT' ||
        ((cal.slot === 'F_AIR' || cal.slot === 'N_AIR' || cal.slot === 'U_AIR') &&
          cal.isComboStarter &&
          !(preserveMeteor && isMeteorAngleDeg(cal.launchAngleDeg)))

      let hitstun = estimateHitstunFrames(
        estimateKnockbackSpeedAtPercent(cal.baseKnockback, cal.knockbackGrowth, cal.damage, refWeight, refPct),
      )
      let adv = hitstun - cal.endlagFrames

      if (enforceStarterAdv) {
        while (adv < minAdv && cal.endlagFrames > 8) {
          cal.endlagFrames -= 1
          adv = hitstun - cal.endlagFrames
        }
        while (adv < minAdv && cal.baseKnockback < 32) {
          cal.baseKnockback = Math.min(32, cal.baseKnockback + 1)
          hitstun = estimateHitstunFrames(
            estimateKnockbackSpeedAtPercent(cal.baseKnockback, cal.knockbackGrowth, cal.damage, refWeight, refPct),
          )
          adv = hitstun - cal.endlagFrames
        }
        while (adv < minAdv && cal.knockbackGrowth < 48) {
          cal.knockbackGrowth = Math.min(48, cal.knockbackGrowth + 2)
          hitstun = estimateHitstunFrames(
            estimateKnockbackSpeedAtPercent(cal.baseKnockback, cal.knockbackGrowth, cal.damage, refWeight, refPct),
          )
          adv = hitstun - cal.endlagFrames
        }
      }

      reports.push({
        characterId: entry.characterId,
        slot: cal.slot,
        moveName: cal.moveName,
        calibrated: cal,
        estimatedHitstunAt20Pct: hitstun,
        estimatedFrameAdvantageAt20Pct: adv,
      })
    }
  }

  return reports
}

let _smashStartersCalibrated = false
let _lastCalibrationSummary = {
  calibratedCharacters: 0,
  calibratedSkills: 0,
  avgFrameAdvantageAt20Pct: 0,
}

function smashDirToAngleDeg(def: SkillDef): number {
  const dy = def.knockback.dir[1]
  const dz = Math.max(0.01, Math.abs(def.knockback.dir[2]))
  const deg = (Math.atan2(dy, dz) * 180) / Math.PI
  return ((deg % 360) + 360) % 360
}

export function calibrateAllSmashComboStarters(): {
  calibratedCharacters: number
  calibratedSkills: number
  avgFrameAdvantageAt20Pct: number
} {
  if (_smashStartersCalibrated) return _lastCalibrationSummary
  _smashStartersCalibrated = true

  // 收集不能被普攻連段校準覆寫的特招／猛擊／大招 ID
  const protectedSpecialOrSmashIds = new Set<string>()
  for (const cid of CHARACTER_IDS) {
    const lo = CHARACTERS[cid].loadout
    for (const key of ['skill1', 'skill1:side', 'skill1:up', 'skill1:down', 'skill2', 'smash', 'smash:up', 'smash:down', 'ult'] as const) {
      const sid = lo[key]
      if (sid) protectedSpecialOrSmashIds.add(sid)
    }
  }

  const slotMap: Array<{ key: 'attack' | 'attack:down' | 'attack:up' | 'attack:side'; slot: FighterMoveSlot }> = [
    { key: 'attack', slot: 'JAB_1' },
    { key: 'attack:down', slot: 'D_TILT' },
    { key: 'attack:up', slot: 'U_TILT' },
    { key: 'attack:side', slot: 'F_AIR' },
  ]

  const rosterEntries: FighterRosterMoveEntry[] = []
  const skillByEntryKey = new Map<string, SkillDef>()

  for (const cid of CHARACTER_IDS) {
    const charDef = CHARACTERS[cid]
    const lo = charDef.loadout
    const moves: CharacterMoveFrameData[] = []

    for (const { key, slot } of slotMap) {
      const sid = lo[key]
      if (!sid || protectedSpecialOrSmashIds.has(sid)) continue
      const def = getSkill(sid)
      if (!def || def.requiresUlt || def.projectile || def.id.endsWith('.ult')) continue

      const startupFrames = Math.max(3, Math.round(def.startupMs / (1000 / 60)))
      const activeFrames = Math.max(2, Math.round(def.activeMs / (1000 / 60)))
      const endlagFrames = Math.max(6, Math.round(def.recoveryMs / (1000 / 60)))
      const angleDeg = def.knockback.dir[1] < -0.5 ? 270 : smashDirToAngleDeg(def)
      const mappedBkb = clamp(Math.round(def.knockback.base * 3.6), 18, 30)
      const mappedKbg = clamp(Math.round(def.knockback.scaling * 4.2), 26, 44)

      moves.push({
        slot,
        moveName: def.name,
        startupFrames,
        activeFrames,
        endlagFrames,
        damage: clamp(def.damage, 3, 10),
        baseKnockback: mappedBkb,
        knockbackGrowth: mappedKbg,
        launchAngleDeg: angleDeg,
        isComboStarter: slot === 'D_TILT' || slot === 'U_TILT' || slot === 'F_AIR',
        allowHitCancel: slot === 'JAB_1' || Boolean(def.chain),
      })
      skillByEntryKey.set(`${cid}::${slot}`, def)

      if (key === 'attack' && def.chain) {
        const jab2 = getSkill(def.chain)
        if (jab2 && !jab2.requiresUlt && !protectedSpecialOrSmashIds.has(jab2.id)) {
          moves.push({
            slot: 'JAB_2',
            moveName: jab2.name,
            startupFrames: Math.max(3, Math.round(jab2.startupMs / (1000 / 60))),
            activeFrames: Math.max(2, Math.round(jab2.activeMs / (1000 / 60))),
            endlagFrames: Math.max(6, Math.round(jab2.recoveryMs / (1000 / 60))),
            damage: clamp(jab2.damage, 2, 8),
            baseKnockback: 18,
            knockbackGrowth: 25,
            launchAngleDeg: 55,
            allowHitCancel: true,
          })
          skillByEntryKey.set(`${cid}::JAB_2`, jab2)
        }
      }
    }

    if (moves.length > 0) {
      rosterEntries.push({
        characterId: cid,
        weight: Math.round((charDef.weightMult ?? 1) * 100),
        moves,
      })
    }
  }

  const reports = calibrateComboStarterMoves(rosterEntries, {
    referenceTargetWeight: 100,
    referencePercent: 20,
    minFrameAdvantageAt20Pct: 8,
    preserveMeteorSpikes: true,
  })

  const mutatedSkillIds = new Set<string>()
  let starterAdvSum = 0
  let starterAdvCount = 0

  for (let i = 0; i < reports.length; i++) {
    const rep = reports[i]
    const def = skillByEntryKey.get(`${rep.characterId}::${rep.slot}`)
    if (!def) continue

    if (rep.slot === 'D_TILT' || rep.slot === 'U_TILT') {
      starterAdvSum += rep.estimatedFrameAdvantageAt20Pct
      starterAdvCount += 1
    }

    if (mutatedSkillIds.has(def.id)) continue
    mutatedSkillIds.add(def.id)

    const cal = rep.calibrated
    const msPerFrame = 1000 / 60

    def.recoveryMs = Math.round(cal.endlagFrames * msPerFrame)
    if (cal.allowHitCancel) {
      def.allowHitCancel = true
    }
    if (cal.landingLagFrames !== undefined) {
      def.landingLagMs = Math.round(cal.landingLagFrames * msPerFrame)
    }
    if (cal.autoCancelAfterFrame !== undefined) {
      def.autoCancelAfterMs = Math.round(cal.autoCancelAfterFrame * msPerFrame)
    }

    if (rep.slot === 'D_TILT' || rep.slot === 'U_TILT') {
      const rad = (cal.launchAngleDeg * Math.PI) / 180
      if (!def.knockback.radial) {
        def.knockback.dir = [0, Number(Math.sin(rad).toFixed(3)), Number(Math.cos(rad).toFixed(3))]
      } else {
        def.knockback.dir = [0, Math.max(0.86, Math.sin(rad)), Math.cos(rad)]
      }
      // 壓低擊飛使低 % 對手滯留在可追擊範圍內
      def.knockback.base = clamp(def.knockback.base, 5.4, 7.6)
      def.knockback.scaling = clamp(def.knockback.scaling, 4.2, 6.8)
      def.comboStarter = true
      def.minHitstunMs = Math.round((cal.endlagFrames + Math.max(8, rep.estimatedFrameAdvantageAt20Pct)) * msPerFrame)
    }
  }

  _lastCalibrationSummary = {
    calibratedCharacters: rosterEntries.length,
    calibratedSkills: mutatedSkillIds.size,
    avgFrameAdvantageAt20Pct:
      starterAdvCount > 0 ? Number((starterAdvSum / starterAdvCount).toFixed(2)) : 0,
  }
  return _lastCalibrationSummary
}
