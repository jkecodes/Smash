import { CHARACTERS } from './characters'
import { aiOffstageAttempted, evaluateOffstageMeteor } from './combatPhysics'
import { gimmickRuntime } from './gimmicks'
import { gimmickPosAt, groundSegments, hasGround, resolveStage } from './stages'
import { AIR_UP_USES, GRAVITY } from './constants'
import type { InputFrame } from './input'
import { runtime } from './runtime'
import { getSkill } from './skills'
import { isDiveSkill } from './skills/groundDownSkills'
import { magicCanUse } from './magicHp'
import { getMechanic } from './mechanics'
import { getAmmo, ammoAllows } from './ammo'
import { COUNTER_CHARS } from './skills/counterSkills'
import { MAX_WHEELS, nishiki, wheelCounts, raidenEye, raidenBlade, chessForm, tetoPear, ruriFuel, spirit, denjin } from './tortleBridge'
import { akaReady, featherPos } from './skills/animeGachaSkills'
import { getMarchPath } from './skills/blueBoxAndMarchSkills'
import { guardianWeapon, isTedDogKo } from './skills/newIndieCrossoverSkills'
import { zouLast } from './skills/hakuriSkills'
import { getSteveBlocks, getSteveInv } from './skills/steveBlocks'
import { getActiveFighterIds, isAlly, useGameStore } from './store'
import { ALL_FIGHTER_IDS, type Btn, type FighterId, type FighterState, type SkillDef, type SkillSlot } from './types'

/**
 * 電腦玩家：每幀產生一份和真人手把/鍵盤完全相同格式的 InputFrame，
 * 所以招式、狀態機、冷卻、能量等規則和真人一模一樣，沒有任何作弊。
 *
 * 難度 Lv.1~Lv.9：從「新手」到「傳說」分為 9 個等級，涵蓋反應速度、防禦閃避、盾後反擊、
 * 抓取投擲、回場與生存 DI、崖邊追擊與隕石扣殺、立回走位與地形/投射物規避。
 */
const BTNS: Btn[] = ['jump', 'attack', 'skill1', 'skill2', 'ult', 'shield', 'grab']
const noBtns = (): Record<Btn, boolean> => ({ jump: false, attack: false, skill1: false, skill2: false, ult: false, shield: false, grab: false })
const rnd = (a: number, b: number) => a + Math.random() * (b - a)
const sign = (n: number) => (n > 0 ? 1 : n < 0 ? -1 : 0)

export const CPU_LEVEL_NAMES = ['', '新手', '入門', '初級', '普通', '進階', '熟練', '高手', '大師', '傳說'] as const

export interface CpuTier {
  lv: number
  think: [number, number]
  block: number
  dodge: number
  oos: number
  recover: number
  idle: number
  grab: number
  edgeGuard: number
  di: number
  punish: number
  shortHop: number
  hazard: number
  wander: number
  ball: number
}

const CPU_TIERS: Record<number, CpuTier> = {
  1: { lv: 1, think: [640, 1050], block: 0.05, dodge: 0.03, oos: 0.00, recover: 0.28, idle: 0.46, grab: 0.00, edgeGuard: 0.00, di: 0.00, punish: 0.12, shortHop: 0.00, hazard: 0.15, wander: 0.58, ball: 0.32 },
  2: { lv: 2, think: [500, 840], block: 0.14, dodge: 0.08, oos: 0.06, recover: 0.42, idle: 0.36, grab: 0.08, edgeGuard: 0.00, di: 0.10, punish: 0.22, shortHop: 0.04, hazard: 0.28, wander: 0.50, ball: 0.45 },
  3: { lv: 3, think: [390, 660], block: 0.24, dodge: 0.16, oos: 0.16, recover: 0.56, idle: 0.28, grab: 0.18, edgeGuard: 0.22, di: 0.22, punish: 0.34, shortHop: 0.10, hazard: 0.42, wander: 0.42, ball: 0.56 },
  4: { lv: 4, think: [300, 500], block: 0.36, dodge: 0.26, oos: 0.28, recover: 0.68, idle: 0.20, grab: 0.30, edgeGuard: 0.38, di: 0.36, punish: 0.46, shortHop: 0.18, hazard: 0.56, wander: 0.34, ball: 0.66 },
  5: { lv: 5, think: [220, 380], block: 0.49, dodge: 0.38, oos: 0.42, recover: 0.78, idle: 0.14, grab: 0.45, edgeGuard: 0.54, di: 0.52, punish: 0.58, shortHop: 0.28, hazard: 0.70, wander: 0.26, ball: 0.76 },
  6: { lv: 6, think: [155, 275], block: 0.62, dodge: 0.50, oos: 0.58, recover: 0.87, idle: 0.08, grab: 0.60, edgeGuard: 0.68, di: 0.68, punish: 0.70, shortHop: 0.38, hazard: 0.82, wander: 0.18, ball: 0.84 },
  7: { lv: 7, think: [105, 195], block: 0.74, dodge: 0.64, oos: 0.74, recover: 0.94, idle: 0.04, grab: 0.75, edgeGuard: 0.80, di: 0.82, punish: 0.81, shortHop: 0.48, hazard: 0.91, wander: 0.12, ball: 0.91 },
  8: { lv: 8, think: [70, 135], block: 0.85, dodge: 0.77, oos: 0.87, recover: 0.98, idle: 0.01, grab: 0.87, edgeGuard: 0.90, di: 0.93, punish: 0.90, shortHop: 0.58, hazard: 0.97, wander: 0.07, ball: 0.95 },
  9: { lv: 9, think: [45, 95], block: 0.93, dodge: 0.88, oos: 0.96, recover: 1.00, idle: 0.00, grab: 0.95, edgeGuard: 0.98, di: 1.00, punish: 0.96, shortHop: 0.68, hazard: 1.00, wander: 0.04, ball: 0.98 },
}

interface Act { aim?: boolean; btn: Btn; taps: number; holdMs: number; x: number; y: number; t: number; smash?: boolean; shortHop?: boolean }
interface Mem {
  prev: Record<Btn, boolean>
  think: number
  act: Act | null
  shield: number
  jumpCd: number
  ledgeT: number
  ledgeWait: number
  ledgeChoice: number
  enemyAtkSeen: boolean
  idle: number
  strafe: number
  ballT: number
  ballIgnore: number
  shieldTotal: number
  dodge: 'none' | 'roll' | 'spot'
  rollDir: number
  dropT: number
  lastX: number
  stuckT: number
  stillT: number
  stillX: number
  stillY: number
  unstick: number
  unstickDir: number
  unstickN: number
  wanderT: number
  wanderDir: number
  grabT: number
  pummelsLeft: number
  throwDirX: number
  throwDirY: number
  chargeSeenMs: number
  /** 連續遠程射擊次數：防止電腦像砲台一樣原地互射不走位 */
  rangedStreak: number
  /** 強制走位換點時間（ms）：期間優先貼近／跨峽谷／上下層板而非繼續原地開槍 */
  repositionMs: number
}
const fresh = (): Mem => ({ prev: noBtns(), think: 400, act: null, shield: 0, jumpCd: 0, ledgeT: 0, ledgeWait: 500, ledgeChoice: 0, enemyAtkSeen: false, idle: 0, strafe: 0, ballT: 0, ballIgnore: 0, shieldTotal: 0, dodge: 'none', rollDir: 0, dropT: 0, lastX: 0, stuckT: 0, stillT: 0, stillX: 0, stillY: 0, unstick: 0, unstickDir: 0, unstickN: 0, wanderT: 0, wanderDir: 0, grabT: 0, pummelsLeft: 0, throwDirX: 0, throwDirY: 0, chargeSeenMs: 0, rangedStreak: 0, repositionMs: 0 })
const mem = Object.fromEntries(ALL_FIGHTER_IDS.map((id) => [id, fresh()])) as Record<FighterId, Mem>
export function resetCpu(id: FighterId) { mem[id] = fresh() }

function levelParams(rawLv: number): CpuTier {
  const n = Math.max(1, Math.min(9, Math.round(rawLv || 5)))
  return CPU_TIERS[n]
}

/**
 * 招式熟悉度：記錄每個招式「用了幾次、打中幾次」（所有玩家的出招都會計入，整個遊玩期間累積），
 * 電腦依命中率調整選招權重——常打中的招多用、老是落空的招少用，不需要為 78 隻角色逐一寫死。
 */
const stats: Record<string, { use: number; hit: number }> = {}
export function aiNoteUse(skillId: string) { (stats[skillId] ??= { use: 0, hit: 0 }).use++ }
export function aiNoteHit(skillId: string) { const s = (stats[skillId] ??= { use: 0, hit: 0 }); s.hit = Math.min(s.hit + 1, s.use + 1) }
const skillSense = (id: string) => {
  const s = stats[id]
  if (!s) return 1
  const rate = (s.hit + 1.2) / (s.use + 3) // 帶先驗：樣本少時接近中性
  return Math.max(0.45, Math.min(2.2, rate * 2.2))
}
/** 這招是否需要瞄準（遠程／投射物／鉤索類，沒有近戰判定框） */
const isAimed = (d: SkillDef) => !!d.projectile || !d.hitbox || !!d.hitbox.manual
const clampN = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v))

type Dir = 'n' | 'side' | 'up' | 'down'
const lo = (f: FighterState) => CHARACTERS[f.character].loadout
/** 漣伯理拿著淵天／飛宗／刳雲時，特招與技能 2 整組換成千礦／座村／嚴一的招式（和 sim.tryStartSkill 一致） */
const kitOf = (f: FighterState): 'chihiro' | 'samura' | 'sojo' | undefined => {
  if (f.character !== 'hakuri') return undefined
  const w = zouLast[f.id]?.name
  return w === '淵天' ? 'chihiro' : w === '飛宗' ? 'samura' : w === '刳雲' ? 'sojo' : undefined
}
const defFor = (f: FighterState, slot: SkillSlot, dir: Dir): SkillDef | undefined => {
  const key = dir === 'n' ? slot : `${slot}:${dir}`
  const kit = slot === 'skill1' || slot === 'skill2' ? kitOf(f) : undefined
  if (kit) { const slo = CHARACTERS[kit].loadout; const d = getSkill(slo[key] ?? slo[slot]); if (d) return d }
  // 伯理拿勾罪／酌搖：特招／左右／長按特招／下＋特招都換成那把刀自己的招式（和 sim.tryStartSkill 一致；冷卻與射程才會算對）
  if (f.character === 'hakuri' && (slot === 'skill2' || (slot === 'skill1' && dir !== 'up'))) {
    const w = zouLast[f.id]?.name
    if (w === '勾罪' || w === '酌搖') {
      const own = getSkill(slot === 'skill2' ? `hakuri.s2.${w}` : dir === 'down' ? `hakuri.down.${w}` : dir === 'side' ? `hakuri.side.${w}` : `hakuri.s1.${w}`)
      if (own) return own
    }
  }
  const base = getSkill(lo(f)[key])
  // 西洋棋／象棋／麻將：特招依目前的棋子／牌型態換成該型態的招式（和 sim.tryStartSkill 一致）
  if (base && (slot === 'skill1' || slot === 'skill2') && (f.character === 'chess' || f.character === 'xiangqi' || f.character === 'mahjong')) {
    const form = chessForm[f.id] ?? 0
    if (form > 0) return getSkill(`${base.id}.${form}`) ?? base
  }
  return base
}
const usable = (f: FighterState, d: SkillDef) =>
  ammoAllows(f.id, f.character, d.id) &&
  !(d.id === 'raloud.up' && (wheelCounts[f.id] ?? 0) >= MAX_WHEELS) &&
  !(d === defFor(f, 'skill1', 'up') && !f.grounded && f.upSpecialUsed >= (AIR_UP_USES[d.id] ?? 1)) && // 滯空時上+特招次數上限
  ((f.cooldowns[d.id] ?? 0) <= 0 || (d === defFor(f, 'skill1', 'up') && !f.grounded && f.upSpecialUsed > 0)) && (!d.requiresUlt || f.ultReady)
/** 招式大致的有效距離（無判定框者視為遠程投射物） */
const reachOf = (d: SkillDef) => {
  const hb = d.hitbox
  if (!hb) return 7
  return Math.hypot(hb.offset[0], hb.offset[2]) + hb.radius + (hb.length ?? 0)
}

/** 場外隕石扣殺拋物線生還鎖：禁止自殺下墜技，並確認出招硬直後剩餘跳躍＋上特招足夠安全回場 */
function canSurviveOffstageSpike(y: number, jumpsLeft: number, upReady: boolean, def?: SkillDef): boolean {
  if (def && isDiveSkill(def)) return false
  const totalSec = def ? Math.min(0.85, (def.startupMs + def.activeMs + def.recoveryMs) / 1000) : 0.42
  const dropY = 0.5 * Math.abs(GRAVITY) * totalSec * totalSec
  const recoveryMax = jumpsLeft * 3.6 + (upReady ? 5.2 : 0)
  return (y - dropY) + recoveryMax > 1.0
}

// 上＋特招（常是瞬移／上升）在地面連續亂放會卡住（例如對手站在頭上的平台）：每個 CPU 隔一陣子才允許再選一次
const lastUpPick: Record<string, number> = {}
const NEW_PARTNER_AI = new Set<string>(['tomori', 'anon', 'rana', 'soyo', 'taki', 'uika', 'mutsumi', 'umiri', 'nyamu', 'sakiko', 'wheelchair', 'segway', 'dad', 'shopper', 'rayman', 'minion', 'neon', 'syuen', 'klee', 'zhongli'])
const NOVEL_AI = new Set<string>(['miyo', 'kiyoka', 'maomao', 'jinshi', 'kaoruko', 'rintaro', 'akira', 'hajime'])
function pickAttack(f: FighterState, e: FighterState, lv: CpuTier): Act | null {
  const dx = e.pos[0] - f.pos[0], adx = Math.abs(dx), dy = e.pos[1] - f.pos[1]
  const toward = sign(dx) || f.facing[0]
  const stNow = useGameStore.getState()
  const curStage = resolveStage(stNow.stageId, stNow.stageForm)
  const blastMargin = Math.max(6, (curStage.blast?.x ?? 38) - curStage.half.x)
  // 依場地死亡線寬窄動態調整斬殺線（窄場地 75% 提早找斬殺技，超寬場地延後到 98% 先打連段累積傷害）
  const killThreshold = clampN(74 + (blastMargin - 16) * 1.4, 74, 102)
  const eVulnerable = e.fsm === 'ATTACK_RECOVERY' || e.statusKind === 'freeze' || e.statusKind === 'shock' || e.caged
  const eHoldingUlt = e.ultReady && lv.lv >= 7
  const eLowPct = e.damage < 45 || eHoldingUlt
  const eKillPct = e.damage >= killThreshold && !eHoldingUlt
  const airToAir = !f.grounded && !e.grounded && adx < 2.3 && Math.abs(dy) < 1.9
  const nearGroundVsShield = !f.grounded && f.pos[1] < 1.6 && e.fsm === 'SHIELD' && lv.lv >= 6
  // 場地平台感知（ATTACK_THROUGH_PLATFORM）：對手站在我頭頂的單向浮空層板上且高度差在穿台攻擊範圍內時，大幅提高上強／上空／上特招權重
  const enemyOnOverheadPlat = f.grounded && dy > 1.1 && dy < 2.9 && adx < 1.75
    && curStage.platforms.some((p) => Math.abs(e.pos[0] - p.x) <= p.w / 2 + 0.35 && Math.abs((e.pos[1] - 0.5) - p.y) < 0.45)
  const rangedMain = !getSkill(lo(f).attack)?.hitbox
  // 高等電腦會在近距離立回混入小跳空襲（跳＋普攻同按，觸發 72% 小跳接空中普攻）
  if (f.grounded && !rangedMain && !eVulnerable && !enemyOnOverheadPlat && adx < 2.8 && dy > -0.35 && dy < 1.8 && Math.random() < lv.shortHop * 0.34) {
    return { btn: 'attack', taps: 1, holdMs: 0, x: adx > 0.75 ? toward * 0.85 : toward * 0.05, y: 0, t: 0, shortHop: true }
  }
  const senseBlend = 0.15 + 0.85 * ((lv.lv - 1) / 8)
  const cands: { slot: SkillSlot; dir: Dir; def: SkillDef; w: number }[] = []
  for (const slot of ['attack', 'skill1', 'skill2'] as SkillSlot[]) {
    for (const dir of ['n', 'side', 'up', 'down'] as Dir[]) {
      const def = defFor(f, slot, dir)
      if (!def || !usable(f, def) || !magicCanUse(f.id, def.id)) continue
      const reach = reachOf(def)
      let ok = false
      let w = slot === 'attack' ? 3 : slot === 'skill1' ? 1.6 : 1.2
      if (dir === 'n') ok = adx < reach + 0.3 && Math.abs(dy) < 1.4
      else if (dir === 'side') ok = adx > 0.9 && adx < reach + 2.2 && Math.abs(dy) < 1.6
      else if (dir === 'up') { ok = adx < 1.8 && dy > 0.2 && dy < 3.2 && (f.grounded ? dy < 2.7 : true) && (slot !== 'skill1' || performance.now() - (lastUpPick[f.id] ?? -1e9) > 4000); w *= enemyOnOverheadPlat ? 4.5 : 2.5 }
      else { ok = adx < 2.2 && dy < 0.9 && dy > -2.5; w *= 0.8 }
      if (def.charge && adx > 7) ok = false
      // 遠程／瞄準型招式：高度差過大時不要原地空射（會從對手頭頂飛過去）；強制換點期間也不繼續原地開槍
      const maxRangedDy = def.homing ? 3.0 : 1.85
      if (isAimed(def) && !def.hitbox?.manual && adx < 9.2 && Math.abs(dy) < maxRangedDy && dir !== 'up' && dir !== 'down') {
        const allowRanged = mem[f.id].repositionMs <= 0 || adx <= 2.4
        ok = allowRanged && adx > (dir === 'n' ? 1.2 : 0.9)
        if (adx > 5.2) w *= 0.55 // 距離偏遠時降低原地互射權重，鼓勵先跨島／貼近
      }
      if (def.pinMs || def.applyStatus || def.heavyMs) w *= 1 + 0.55 * lv.punish // 控場招式依等級加權
      if (def.damage <= 0 && !def.pinMs && !def.applyStatus && !def.heavyMs && !def.projectile) w *= 0.5 // 純輔助／位移招，少用
      const kbTotal = (def.knockback?.base ?? 0) + (def.knockback?.scaling ?? 0)
      if (eLowPct && def.startupMs <= 140 && kbTotal < 22) w *= 1 + 0.65 * lv.punish // 低 % 連段區：優先快速起手輕招接連段
      if (nearGroundVsShield && (def.damage >= 12 || kbTotal >= 22)) w *= 0.35 // 落地硬直規避：敵人持盾且我快落地時少揮高硬直重空襲
      if (eKillPct && kbTotal >= 22) w *= 1 + 1.1 * lv.punish // 斬殺線：高等級優先選高擊退終結招
      if (eVulnerable && (def.damage >= 10 || kbTotal >= 20 || slot === 'skill2')) w *= 1 + 1.15 * lv.punish // 對手硬直／冰凍／麻痺：重招懲罰
      if (airToAir && (slot === 'attack' || dir === 'side' || dir === 'up')) w *= 1 + 0.8 * lv.punish // 空中追擊連段
      w *= 1 + (skillSense(def.id) - 1) * senseBlend
      if (ok) cands.push({ slot, dir, def, w })
    }
  }
  // 蓄力重擊（普攻+特招同按）：依等級與對手狀態決定使用率，低 % 少用、高傷斬殺線與破綻懲罰更準確
  const smashChance = eKillPct ? (0.08 + lv.punish * 0.48) : eVulnerable ? (0.10 + lv.punish * 0.45) : eLowPct ? (0.015 + lv.punish * 0.04) : (0.03 + lv.punish * 0.1)
  if (f.grounded && adx < 2.45 && Math.abs(dy) < 1.55 && Math.random() < smashChance) {
    const sDir: Dir = dy > 0.65 && adx < 1.65 ? 'up' : adx < 1.35 && Math.abs(dy) < 0.7 && Math.random() < 0.45 ? 'down' : 'side'
    const d = defFor(f, 'smash', sDir) ?? defFor(f, 'smash', 'side')
    if (d) {
      const hold = eVulnerable ? rnd(360, 720 + lv.punish * 180) : eKillPct ? rnd(180, 520 + lv.punish * 160) : rnd(100, 380)
      return { btn: 'attack', taps: 1, holdMs: hold, x: sDir === 'side' ? toward : toward * 0.01, y: sDir === 'up' ? 1 : sDir === 'down' ? -1 : 0, t: 0, smash: true }
    }
  }
  if (!cands.length) return null
  let r = Math.random() * cands.reduce((s, c) => s + c.w, 0)
  let pick = cands[0]
  for (const c of cands) { r -= c.w; if (r <= 0) { pick = c; break } }
  const chain = pick.def.chain
  if (pick.dir === 'up' && pick.slot === 'skill1') lastUpPick[f.id] = performance.now()
  return {
    // 技能 2 已併入「原地長按特招（約 0.45 秒）」，電腦也用同樣的方式出
    btn: (pick.slot === 'skill2' ? 'skill1' : pick.slot) as Btn,
    taps: pick.slot === 'attack' && pick.dir === 'n' && chain ? 3 : 1,
    holdMs: pick.slot === 'skill2' ? 520 : pick.def.charge ? pick.def.charge.maxMs * (eVulnerable ? rnd(0.55, 1) : rnd(0.25, 0.85)) : 0,
    x: pick.dir === 'side' ? toward : pick.dir === 'n' ? 0 : toward * 0.01,
    y: pick.dir === 'up' ? 1 : pick.dir === 'down' ? -1 : 0,
    t: 0,
    aim: isAimed(pick.def) && (pick.dir === 'n' || pick.dir === 'side'),
  }
}

/**
 * 角色專精：針對有特殊機制的角色，電腦會用對的方式玩——
 * 拉羅德：多丟飛輪並操控它追人；千礦／座村：用居合白禊流依距離蓄力貫穿對手；千礦：遠距蓄力涅、中距涅千、赤吸收後立刻放出；
 * 座村：先放黑羽再換位、場外時與場內的黑羽換位回場。
 */
function charTactics(f: FighterState, e: FighterState): Act | null {
  const id = kitOf(f) ?? f.character // 伯理拿著淵天／飛宗時，用千礦／座村的戰術
  const dx = e.pos[0] - f.pos[0], adx = Math.abs(dx), dy = e.pos[1] - f.pos[1]
  const toward = sign(dx) || f.facing[0]
  const ok = (slot: SkillSlot, dir: Dir) => { const d = defFor(f, slot, dir); return d && usable(f, d) && magicCanUse(f.id, d.id) ? d : undefined }
  const mk = (dir: Dir, hold = 0, aim = false): Act => ({
    btn: 'skill1', taps: 1, holdMs: hold, t: 0, aim,
    x: dir === 'side' ? toward : dir === 'n' ? 0 : toward * 0.01, y: dir === 'up' ? 1 : dir === 'down' ? -1 : 0,
  })
  // 下＋特招是反擊技能的角色：對手近身、正在出招時擺反擊姿勢（成功才有回報，所以不會一直擺）
  if (COUNTER_CHARS.includes(f.character) && e.skill && adx < 3.4 && Math.abs(dy) < 2.5 && ok('skill1', 'down') && Math.random() < 0.35) return mk('down')
  if (id === 'raloud') {
    // 場上輪子不到 3 個就繼續丟（朝對手瞄準），輪子會自己彈、再用方向鍵追人
    if (ok('skill1', 'n') && adx > 1.8 && adx < 11 && Math.abs(dy) < 5 && (wheelCounts[f.id] ?? 0) < MAX_WHEELS && Math.random() < 0.75) return mk('n', 0, true)
    // 輪子迴力鏢：中遠距離，依距離蓄力（越遠蓄越久），迴力鏢去回都會打到人
    const bm = ok('skill1', 'side')
    if (bm && adx > 3 && adx < 15 && Math.abs(dy) < 5 && Math.random() < 0.5) return mk('side', clampN((adx - 6) / 9, 0, 1) * 880, true)
    return null
  }
  // 伊奇：雷狐落雷（不用瞄準、對最近的敵人從天劈下）是主力；冰鯊近中距離突襲；魔力滿（≥75）時特招有加成，更常用
  if (id === 'ichi') {
    const mana = (getMechanic(f.id)?.gauge ?? 0) >= 75
    const s1 = ok('skill1', 'n')
    if (s1 && adx > 1.5 && adx < 12 && Math.abs(dy) < 7 && Math.random() < (mana ? 0.8 : 0.5)) return mk('n')
    const sd = ok('skill1', 'side')
    if (sd && adx > 2 && adx < 7 && Math.abs(dy) < 1.8 && Math.random() < 0.45) return mk('side', 0, true)
    const dn = ok('skill1', 'down')
    if (dn && adx < 5 && Math.abs(dy) < 2.5 && Math.random() < 0.3) return mk('down')
    const s2 = ok('skill2', 'n')
    if (s2 && adx < 9 && Math.random() < 0.3) return mk('n', 520)
  }
  // 黛絲卡菈思：綱龍（可操控）中遠距離；象鐘從天砸下罩人、籠龜往下丟關住腳下的人；Iskandar 模式中用長按特招放「射落・十字星孔」
  if (id === 'desscaras') {
    const isk = (getMechanic(f.id)?.activeMs ?? 0) > 0
    const s2 = ok('skill2', 'n')
    if (isk && s2 && adx > 2 && adx < 13 && Math.abs(dy) < 4 && Math.random() < 0.4) return mk('n', 520, true)
    const up = ok('skill1', 'up')
    if (up && dy < -0.8 && dy > -4 && adx < 1.8 && f.grounded && Math.random() < 0.5) return mk('up') // 敵人在腳下：把籠龜丟下去
    const dn = ok('skill1', 'down')
    if (dn && adx > 0.8 && adx < 4 && Math.abs(dy) < 2.2 && Math.random() < 0.5) return mk('down') // 象鐘：落在前方罩人
    const sd = ok('skill1', 'side')
    if (sd && adx > 3 && adx < 16 && Math.abs(dy) < 5 && Math.random() < 0.55) return mk('side', 0, true) // 綱龍
  }
  // 漣伯理：下＋特招＝使用手上的武器（亞空間取物）。
  // 當抽到最強妖刀「勾罪（真打）」時，不論哪個技能（下B 蛛・蝶・蠱、中B 蜻 26格貫穿、橫B 蜂 瞬移突刺、長按B 蜈 全方位斬）威力都高達 1.5×1.35 倍，只要一有空檔就積極全距離狂轟！
  if (id === 'hakuri') {
    const w = zouLast[f.id]?.name
    const dn = ok('skill1', 'down')
    const s1 = ok('skill1', 'n')
    const sd = ok('skill1', 'side')
    const s2 = ok('skill2', 'n')
    if (w === '勾罪') {
      // 1) 下＋特招「蛛・蝶・蠱」：直接鎖定最近的敵人腳下張網＋零延遲空間斬擊，全場幾乎無死角，冷卻好就優先施放
      if (dn && adx < 22 && Math.abs(dy) < 9 && Math.random() < 0.92) return mk('down', 0, true)
      // 2) 特招「蜻」：射程高達 26 格的超高速三向貫穿斬，任何距離都能直接轟飛對手
      if (s1 && adx < 25 && Math.abs(dy) < 5.5 && Math.random() < 0.9) return mk('n', 0, true)
      // 3) 技能 2（長按特招）「蜈」：周身 8 格全方位 12 道蜈蚣斬擊，中近距離壓制力極強
      if (s2 && adx < 8.5 && Math.abs(dy) < 5 && Math.random() < 0.85) return mk('n', 520)
      // 4) 橫＋特招「蜂」：7 格瞬移突刺（確認落點不會直接衝出場外深淵時積極突襲）
      if (sd && adx > 1.5 && adx < 11 && Math.abs(dy) < 4.5 && Math.abs(f.pos[0] + toward * 7) < resolveStage(useGameStore.getState().stageId, useGameStore.getState().stageForm).half.x - 0.8 && Math.random() < 0.82) return mk('side', 0, true)
    }
    if (w === '酌搖') {
      if (dn && adx < 12 && Math.abs(dy) < 4.5 && Math.random() < 0.8) return mk('down', 0, true)
      if (s1 && adx < 14 && Math.abs(dy) < 5 && Math.random() < 0.78) return mk('n', 0, true)
      if (s2 && adx < 10 && Math.abs(dy) < 4 && Math.random() < 0.72) return mk('n', 520)
    }
    if (dn && w && w !== '淵天' && w !== '刳雲' && w !== '飛宗' && adx > 0.8 && adx < 10 && Math.abs(dy) < 3.5 && Math.random() < 0.75) return mk('down', 0, true)
    if (dn && !w && adx > 1.0 && adx < 7.5 && Math.abs(dy) < 2.8 && Math.random() < 0.5) return mk('down', 0, true)
  }
  // 棋子／麻將型態專用判斷（依各型態招式的特性挑時機）
  if (id === 'chess' || id === 'xiangqi' || id === 'mahjong') {
    const form = chessForm[f.id] ?? 0
    const hurt = f.damage > 45
    const label = `${id}:${form}`
    // 回復型下特招（主教祝福／龍發財結界／帥九宮結界）：受傷較多、敵人不在身邊時用
    if ((label === 'chess:2' || label === 'mahjong:4' || label === 'xiangqi:4') && hurt && adx > 3 && ok('skill2', 'n') && Math.random() < 0.5) return mk('n', 520) // 回復招已移到技能 2（長按特招鍵＝技能 2）
    // 騎士：跳到對手身後（越過）
    if (label === 'chess:1' && adx > 2 && adx < 8.5 && Math.abs(dy) < 3 && ok('skill1', 'n') && Math.random() < 0.55) return mk('n')
    // 象棋各子的走法：馬＝「日」字踏蹄／躍起接近，車＝直線長驅（遠距貫穿、近距衝撞），兵＝貼身小步前進
    if (label === 'xiangqi:1') {
      if (adx > 2.5 && adx < 10 && Math.abs(dy) < 3 && ok('skill1', 'n') && Math.random() < 0.5) return mk('n', 0, true)
      if (adx > 3 && adx < 9 && ok('skill1', 'side') && Math.random() < 0.4) return mk('side', 0, true)
      if (dy > 2.5 && adx < 4 && ok('skill1', 'up') && Math.random() < 0.5) return mk('up')
    }
    if (label === 'xiangqi:3') {
      if (adx > 5 && adx < 26 && Math.abs(dy) < 2.5 && ok('skill1', 'n') && Math.random() < 0.6) return mk('n', 0, true)
      if (adx > 1.5 && adx < 7 && Math.abs(dy) < 2.5 && ok('skill1', 'side') && Math.random() < 0.5) return mk('side', 0, true)
    }
    if (label === 'xiangqi:0') {
      if (adx > 1.2 && adx < 5 && Math.abs(dy) < 2.5 && ok('skill1', 'side') && Math.random() < 0.4) return mk('side', 0, true)
    }
    // 炮：中遠距離齊射（落在對手頭上）／拋射重炮
    if (label === 'xiangqi:2') {
      if (adx > 4 && adx < 14.5 && ok('skill1', 'side') && Math.random() < 0.55) return mk('side', 0, true)
      if (adx > 3 && adx < 13 && ok('skill1', 'n') && Math.random() < 0.5) return mk('n', 0, true)
    }
    // 帥：遠距離老將對臉，近中距離將軍定身
    if (label === 'xiangqi:4') {
      if (adx > 5 && adx < 24 && Math.abs(dy) < 2 && ok('skill1', 'side') && Math.random() < 0.5) return mk('side', 0, true)
      if (adx > 1.5 && adx < 9 && ok('skill1', 'n') && Math.random() < 0.5) return mk('n', 0, true)
    }
    // 車／城堡：貼近用衝撞，遠距離用直線
    if (label === 'xiangqi:3' || label === 'chess:3') {
      if (adx > 2.5 && adx < 12 && Math.abs(dy) < 2 && ok('skill1', 'side') && Math.random() < 0.5) return mk('side', 0, true)
    }
    // 麻將：筒／條遠中距離連射；風用大擊飛推開貼身的人
    if (label === 'mahjong:1' || label === 'mahjong:2') {
      if (adx > 2.5 && adx < 13 && ok('skill1', 'n') && Math.random() < 0.55) return mk('n', 0, true)
    }
    if (label === 'mahjong:3' && adx < 5 && Math.abs(dy) < 2.5 && ok('skill1', 'n') && Math.random() < 0.5) return mk('n', 0, true)
  }
  // 初音未來：モニタリング（追蹤）中遠距離；Retry Now 中距離衝出再倒帶；LOVELY♥CAVITY 近中距離愛心地雷
  if (id === 'miku') {
    if (adx > 3 && adx < 9 && Math.abs(dy) < 3 && ok('skill2', 'n') && Math.random() < 0.35) return mk('n', 520)
    if (adx > 1.5 && adx < 7 && Math.abs(dy) < 2.5 && ok('skill1', 'down') && Math.random() < 0.4) return mk('down', 0, true)
    if (adx > 2.5 && adx < 14 && ok('skill1', 'n') && Math.random() < 0.55) return mk('n', 0, true)
  }
  // 重音テト：Teto Pear 中距離翻滾衝撞；0401 假炸彈近距離；Triple Baka 中遠距離
  if (id === 'teto') {
    if (adx > 2.5 && adx < 13 && Math.abs(dy) < 3.5 && ok('skill2', 'n') && Math.random() < 0.7) return mk('n', 520)
    if (adx > 1 && adx < 5 && ok('skill1', 'down') && Math.random() < 0.35) return mk('down', 0, true)
    if (adx > 2 && adx < 12 && ok('skill1', 'n') && Math.random() < 0.5) return mk('n', 0, true)
  }
  // 孤獨搖滾五人：依樂器射程出招（波奇／喜多／菊里遠距音符與酒瓶、凉近身 slap、虹夏鼓點與回復）
  if (id === 'bocchi' || id === 'kita' || id === 'kikuri' || id === 'nijika' || id === 'ryo') {
    const R = Math.random
    if (id === 'ryo') {
      if (adx > 0.8 && adx < 4.5 && Math.abs(dy) < 2.2 && ok('skill1', 'n') && R() < 0.65) return mk('n', 0, true)
      if (adx > 2 && adx < 9 && Math.abs(dy) < 2.5 && ok('skill2', 'n') && R() < 0.35) return mk('n', 520)
      if (adx > 2 && adx < 7 && Math.abs(dy) < 2 && ok('skill1', 'side') && R() < 0.4) return mk('side', 0, true)
    } else if (id === 'nijika') {
      if (f.damage > 40 && adx < 6 && ok('skill2', 'n') && R() < 0.3) return mk('n', 520)
      if (adx > 2 && adx < 10 && Math.abs(dy) < 2.5 && ok('skill1', 'n') && R() < 0.55) return mk('n', 0, true)
      if (adx > 1.5 && adx < 7 && Math.abs(dy) < 2 && ok('skill1', 'side') && R() < 0.4) return mk('side', 0, true)
      if (adx < 3.4 && ok('skill1', 'down') && R() < 0.35) return mk('down', 0, true)
    } else {
      if (adx > 3 && adx < 14 && Math.abs(dy) < 3 && ok('skill1', 'n') && R() < 0.6) return mk('n', 0, true)
      if (adx > 2 && adx < 12 && Math.abs(dy) < 3 && ok('skill2', 'n') && R() < 0.35) return mk('n', 520)
      if (adx > 1.5 && adx < 6 && Math.abs(dy) < 2 && ok('skill1', 'side') && R() < 0.4) return mk('side', 0, true)
      if (adx < 4 && ok('skill1', 'down') && R() < 0.3) return mk('down', 0, true)
    }
  }
  // 新增搭檔（MyGO／Ave Mujica 十位、Happy Wheels 四位、Rayman、小小兵）：依招式型態出招——遠距彈幕、中距衝刺、近身陷阱／震地，受傷後會用回復招
  if (NEW_PARTNER_AI.has(id)) {
    const R = Math.random
    const heals = id === 'anon' || id === 'mutsumi' || id === 'dad' || id === 'rayman'
    const rushS2 = id === 'rana' || id === 'wheelchair' || id === 'segway' || id === 'shopper'
    if (heals && f.damage > 35 && adx < 7 && ok('skill2', 'n') && R() < 0.3) return mk('n', 520)
    if (rushS2 && adx > 3 && adx < 10 && Math.abs(dy) < 2.2 && ok('skill2', 'n') && R() < 0.35) return mk('n', 520)
    if (!heals && !rushS2 && adx > 1.5 && adx < 9 && Math.abs(dy) < 3 && ok('skill2', 'n') && R() < 0.3) return mk('n', 520)
    if (adx > 2.5 && adx < 14 && Math.abs(dy) < 3.2 && ok('skill1', 'n') && R() < 0.55) return mk('n', 0, true)
    if (adx > 2 && adx < 8 && Math.abs(dy) < 2 && ok('skill1', 'side') && R() < 0.45) return mk('side', 0, true)
    if (adx < 3.2 && Math.abs(dy) < 2.2 && ok('skill1', 'down') && R() < 0.32) return mk('down', 0, true)
  }
  // ── 三月七（三命途切換）：依距離自動切換 存護冰弓 / 巡獵雙劍 / 長夜月記憶冰 ──
  if (id === 'march7th') {
    const R = Math.random
    const path = getMarchPath(f.id)
    if (ok('skill1', 'down') && ((path === 0 && adx < 2.6 && R() < 0.28) || (path === 1 && adx > 6.8 && R() < 0.25) || (path === 2 && adx < 2.2 && R() < 0.22))) return mk('down')
    if (path === 0 && adx > 3.2 && adx < 14 && Math.abs(dy) < 3.5 && ok('skill1', 'n') && R() < 0.62) return mk('n', rnd(360, 720), true)
    if (path === 1 && adx > 1.8 && adx < 7.5 && Math.abs(dy) < 2.2 && ok('skill1', 'side') && R() < 0.6) return mk('side', 0, true)
    if (adx > 2.2 && adx < 12 && Math.abs(dy) < 3.2 && ok('skill2', 'n') && R() < 0.35) return mk('n', 520)
    if (adx > 2.5 && adx < 13 && Math.abs(dy) < 3 && ok('skill1', 'n') && R() < 0.5) return mk('n', path === 2 ? rnd(250, 550) : 0, true)
  }

  // ── 守望傳說・守護者騎士（單手劍 ⇄ 利貝拉 Type.B 雷霆長弓雙型態 AI） ──
  if (id === 'guardian') {
    const R = Math.random
    const isBow = guardianWeapon[f.id] === 1
    // 遠距離切換為弓型態、貼身壓迫切換回單手劍盾型態
    if (ok('skill1', 'down') && ((!isBow && adx > 6.4 && R() < 0.36) || (isBow && adx < 2.6 && R() < 0.34))) return mk('down')
    if (isBow) {
      if (adx > 3.6 && adx < 15 && Math.abs(dy) < 3.2 && ok('skill1', 'n') && R() < 0.68) return mk('n', rnd(380, 780), true)
      if (adx < 4.0 && Math.abs(dy) < 2.4 && ok('skill1', 'side') && R() < 0.58) return mk('side', 0, true) // 後撤步三連雷箭散射
    } else {
      if (adx > 2.0 && adx < 6.8 && Math.abs(dy) < 2.0 && ok('skill1', 'side') && R() < 0.55) return mk('side', 0, true) // 舉盾衝鋒
      if (adx > 2.4 && adx < 10 && Math.abs(dy) < 2.6 && ok('skill1', 'n') && R() < 0.52) return mk('n', rnd(150, 420), true)
    }
    if (adx < 6.5 && Math.abs(dy) < 3.0 && ok('skill2', 'n') && R() < 0.32) return mk('n', 520)
  }

  // ── 空洞騎士・小騎士（暗影之魂／暗影披風長衝／深淵尖嘯／黑暗降臨／聚集靈魂回血） ──
  if (id === 'hkKnight') {
    const R = Math.random
    if (f.damage >= 45 && adx > 4.8 && f.grounded && ok('skill2', 'n') && R() < 0.42) return mk('n', 520) // 安全距離回血 Focus
    if (dy > 1.2 && adx < 2.6 && ok('skill1', 'up') && R() < 0.65) return mk('up') // 深淵尖嘯打上方敵人
    if (!f.grounded && dy < -1.0 && adx < 2.5 && ok('skill1', 'down') && R() < 0.58) return mk('down') // 空中黑暗降臨下砸
    if (adx > 2.6 && adx < 8.5 && Math.abs(dy) < 2.0 && ok('skill1', 'side') && R() < 0.52) return mk('side', 0, true) // 暗影披風穿刺
    if (adx > 3.0 && adx < 13.5 && Math.abs(dy) < 2.8 && ok('skill1', 'n') && R() < 0.58) return mk('n', 0, true) // 暗影之魂
  }

  // ── 空洞騎士：絲之歌・大黃蜂（骨針投擲／SHAW 極速突刺／蛛絲風暴／尖刺陷阱） ──
  if (id === 'hornet') {
    const R = Math.random
    if (adx < 3.1 && Math.abs(dy) < 2.6 && ok('skill2', 'n') && R() < 0.62) return mk('n', 520) // 貼身蛛絲風暴
    if (f.grounded && adx > 1.5 && adx < 4.6 && Math.abs(dy) < 2.0 && ok('skill1', 'down') && R() < 0.34) return mk('down') // 尖刺陷阱
    if (adx > 2.8 && adx < 9.0 && Math.abs(dy) < 2.0 && ok('skill1', 'side') && R() < 0.56) return mk('side', 0, true) // SHAW 突刺
    if (adx > 3.0 && adx < 12.5 && Math.abs(dy) < 2.6 && ok('skill1', 'n') && R() < 0.56) return mk('n', 0, true) // 骨針投擲
  }

  // ── Blasphemous・懺悔者（聖光天柱／荊棘血月波） ──
  if (id === 'penitent') {
    const R = Math.random
    if (adx < 5.5 && Math.abs(dy) < 4.5 && ok('skill2', 'n') && R() < 0.45) return mk('n', 520) // Debla of the Lights
    if (adx > 2.5 && adx < 12 && Math.abs(dy) < 2.8 && ok('skill1', 'n') && R() < 0.55) return mk('n', 0, true)
    if (adx > 2.0 && adx < 6.5 && Math.abs(dy) < 2.0 && ok('skill1', 'side') && R() < 0.48) return mk('side', 0, true)
  }

  // ── JOJO・喬瑟夫喬斯達（波紋鋼球雙射／湯姆遜衝鋒槍／「你的下一句話是…」反擊回血／紫色隱者電鞭） ──
  if (id === 'joseph') {
    const R = Math.random
    if ((f.damage >= 40 || adx < 2.8) && f.grounded && ok('skill1', 'down') && R() < 0.48) return mk('down')
    if (adx > 1.8 && adx < 7.8 && Math.abs(dy) < 2.4 && ok('skill2', 'n') && R() < 0.55) return mk('n', 520) // 紫色隱者電鞭麻痺
    if (adx > 2.4 && adx < 10.5 && Math.abs(dy) < 2.2 && ok('skill1', 'side') && R() < 0.52) return mk('side', 0, true) // 湯姆遜衝鋒槍掃射
    if (adx > 3.0 && adx < 13.5 && Math.abs(dy) < 2.8 && ok('skill1', 'n') && R() < 0.58) return mk('n', 0, true) // 波紋雙鋼球
  }

  // ── 海綿寶寶＆派大星 ──
  if (id === 'spongebob') {
    const R = Math.random
    if ((f.damage >= 35 || (adx > 2.2 && adx < 9.5)) && ok('skill2', 'n') && R() < 0.46) return mk('n', 520) // 美味蟹堡回血兼拋擲
    if (adx > 2.8 && adx < 12 && Math.abs(dy) < 2.8 && ok('skill1', 'n') && R() < 0.52) return mk('n', 0, true)
  }
  if (id === 'patrick') {
    const R = Math.random
    if (dy < -0.5 && adx < 2.8 && ok('skill1', 'down') && R() < 0.62) return mk('down') // 肚皮泰山壓頂
    if (adx > 2.8 && adx < 11 && Math.abs(dy) < 2.8 && ok('skill1', 'n') && R() < 0.5) return mk('n', 0, true)
  }

  // ── Subway Surfers・Jake（3D 滑板衝刺／噴漆罐炸彈） ──
  if (id === 'jake') {
    const R = Math.random
    if (adx > 2.6 && adx < 8.8 && Math.abs(dy) < 2.0 && ok('skill1', 'side') && R() < 0.58) return mk('side', 0, true)
    if (adx > 3.0 && adx < 12.5 && Math.abs(dy) < 3.0 && ok('skill1', 'n') && R() < 0.52) return mk('n', 0, true)
  }

  // ── Subway Surfers・Ted Lutz ＆ Dog（警犬分離／突擊／陣亡判斷） ──
  if (id === 'tedlutz') {
    const R = Math.random
    const dogDead = isTedDogKo(f.id, f.stocks, runtime.stageTime)
    const dogOut = runtime.summons.some((s) => s.owner === f.id && s.label === 'Dog')
    if (!dogDead && !dogOut && ok('skill1', 'down') && R() < 0.55) return mk('down') // 開場主動放 Dog 分離圍攻
    if (!dogDead && dogOut && adx > 2.5 && adx < 11 && ok('skill2', 'n') && R() < 0.38) return mk('n', 520) // 吹哨令 Dog 撲咬突擊
    if (adx > 2.2 && adx < 7.0 && Math.abs(dy) < 2.0 && ok('skill1', 'side') && R() < 0.52) return mk('side', 0, true)
  }

  // ── Slay the Spire 2 四位角色（愚者／儲君／故障機器人／亡靈契約師） ──
  if (id === 'stsFool') {
    const R = Math.random
    if (adx > 3.8 && adx < 15 && Math.abs(dy) < 3.2 && ok('skill1', 'n') && R() < 0.65) return mk('n', rnd(400, 860), true) // 蓄力翡翠長箭
    if (adx > 2.5 && adx < 11 && Math.abs(dy) < 3.0 && ok('skill2', 'n') && R() < 0.45) return mk('n', 520) // 翡翠箭雨
    if (f.grounded && adx < 3.8 && Math.abs(dy) < 2.0 && ok('skill1', 'down') && R() < 0.36) return mk('down') // 蒺藜毒陣
    if (adx > 1.8 && adx < 6.5 && Math.abs(dy) < 2.0 && ok('skill1', 'side') && R() < 0.48) return mk('side', 0, true) // 雜技翻滾
  }
  if (id === 'stsRegent') {
    const R = Math.random
    if (f.damage >= 42 && ok('skill1', 'down') && R() < 0.42) return mk('down') // 凝聚星光回血
    if (adx > 2.0 && adx < 7.0 && Math.abs(dy) < 2.2 && ok('skill1', 'side') && R() < 0.55) return mk('side', 0, true) // 君王之刃
    if (adx > 3.0 && adx < 13.5 && Math.abs(dy) < 3.2 && ok('skill1', 'n') && R() < 0.62) return mk('n', 0, true) // 星塵轟炸三連星
  }
  if (id === 'stsDefect') {
    const R = Math.random
    const hasOrb = runtime.summons.some((s) => s.owner === f.id && s.kind === 'drone')
    if (!hasOrb && ok('skill1', 'down') && R() < 0.55) return mk('down') // 優先引導環繞法球
    if (adx > 2.6 && adx < 12.5 && Math.abs(dy) < 3.0 && ok('skill2', 'n') && R() < 0.52) return mk('n', 520) // 雙重釋放雷暗雙球
    if (adx > 2.0 && adx < 6.8 && Math.abs(dy) < 2.0 && ok('skill1', 'side') && R() < 0.48) return mk('side', 0, true) // 冰川推進
    if (adx > 3.0 && adx < 14 && Math.abs(dy) < 2.8 && ok('skill1', 'n') && R() < 0.54) return mk('n', 0, true) // 電擊
  }
  if (id === 'stsNecro') {
    const R = Math.random
    const hasOsty = runtime.summons.some((s) => s.owner === f.id && s.label === 'Osty')
    if (!hasOsty && ok('skill1', 'down') && R() < 0.58) return mk('down') // 召喚白骨左手 Osty
    if ((adx < 3.0 || (f.damage >= 40 && adx < 3.6)) && Math.abs(dy) < 2.2 && ok('skill2', 'n') && R() < 0.56) return mk('n', 520) // 靈魂收割吸血
    if (adx > 2.6 && adx < 8.8 && Math.abs(dy) < 2.0 && ok('skill1', 'side') && R() < 0.54) return mk('side', 0, true) // Osty 白骨猛擊
    if (adx > 3.0 && adx < 13 && Math.abs(dy) < 3.0 && ok('skill1', 'n') && R() < 0.52) return mk('n', 0, true) // 厄運詛咒
  }

  // ── NIKKE 小美人魚 / Limbus Company Don Quixote / Well Dweller 微光 ──
  if (id === 'siren') {
    const R = Math.random
    if (adx < 4.2 && Math.abs(dy) < 2.5 && ok('skill1', 'down') && R() < 0.55) return mk('down') // 言靈「禁止移動」範圍定身
    if (adx > 2.5 && adx < 13 && Math.abs(dy) < 3.5 && ok('skill2', 'n') && R() < 0.52) return mk('n', 520) // 3 連追蹤爆裂泡群
    if (adx > 2.2 && adx < 7.5 && Math.abs(dy) < 2.0 && ok('skill1', 'side') && R() < 0.48) return mk('side', 0, true) // 泡沫滑步連射
    if (adx > 2.8 && adx < 14 && Math.abs(dy) < 3.0 && ok('skill1', 'n') && R() < 0.62) return mk('n', 0, true) // 衝鋒槍 4 連射
  }
  if (id === 'donquixote') {
    const R = Math.random
    if (adx < 6.8 && Math.abs(dy) < 2.4 && ok('skill2', 'n') && R() < (f.damage >= 35 ? 0.6 : 0.45)) return mk('n', 520) // 桑丘之血吸血槍陣
    if (adx > 2.2 && adx < 8.0 && Math.abs(dy) < 2.0 && ok('skill1', 'side') && R() < 0.54) return mk('side', 0, true)
  }
  if (id === 'glimmer') {
    const R = Math.random
    if (adx > 3.0 && adx < 10.0 && Math.abs(dy) < 3.2 && ok('skill2', 'n') && R() < 0.55) return mk('n', 520) // 燃燒瓶前拋砸擊起火
    if (adx > 3.0 && adx < 13 && Math.abs(dy) < 2.8 && ok('skill1', 'n') && R() < 0.54) return mk('n', 0, true) // 飛行火柴棒
    if (adx > 2.0 && adx < 6.5 && Math.abs(dy) < 2.0 && ok('skill1', 'side') && R() < 0.46) return mk('side', 0, true)
  }

  // 千束／瀧奈：有子彈就遠距開槍；填彈中改用近身招式；依距離切換彈種
  if (id === 'chisato' || id === 'takina') {
    const am = getAmmo(f.id, id)
    if (am && am.reload <= 0) {
      if (id === 'chisato' && Math.random() < 0.12 && ok('skill1', 'down') && am.reload <= 0 && ((adx < 3.5 && am.type !== 1) || (adx > 6 && am.type === 1))) return mk('down')
      if (id === 'takina' && Math.random() < 0.1 && ok('skill1', 'down') && am.reload <= 0 && ((adx < 4 && am.type === 0) || (adx > 5 && am.type === 2))) return mk('down')
      if (adx > 1.5 && adx < 14 && Math.abs(dy) < 3 && ok('skill1', 'n') && Math.random() < 0.75) return mk('n', 0, true)
    }
  }
  // 黃泉：用戰技（特招）累積殘夢；集滿（≥99）後近身放長按特招＝殘夢盡染（範圍斬）
  if (id === 'acheron') {
    const full = (getMechanic(f.id)?.gauge ?? 0) >= 99
    if (full) {
      if (ok('skill2', 'n') && adx < 3.4 && Math.abs(dy) < 2.2) return mk('n', 520)
      return null // 還沒靠近：交給一般移動去貼身
    }
    const s1 = ok('skill1', 'n')
    if (s1 && adx > 1.2 && adx < 9 && Math.abs(dy) < 3 && Math.random() < 0.65) return mk('n', 0, true)
    const sd = ok('skill1', 'side')
    if (sd && adx > 1.5 && adx < 6 && Math.abs(dy) < 1.8 && Math.random() < 0.5) return mk('side', 0, true)
  }
  // 雷電將軍：惡曜開眼未啟動時先開眼（落雷協同攻擊）；夢想一心刀刃狀態近身多砍
  if (id === 'raiden') {
    const eyeOn = (raidenEye[f.id] ?? 0) > 0
    if (!eyeOn && ok('skill2', 'n') && adx < 11 && Math.abs(dy) < 5) return mk('n', 520)
    if ((raidenBlade[f.id] ?? 0) > 0 && adx < 2.6 && Math.abs(dy) < 1.4 && Math.random() < 0.6) return { btn: 'attack', taps: 3, holdMs: 0, t: 0, x: 0, y: 0 }
    const s1 = ok('skill1', 'n')
    if (s1 && adx > 1.5 && adx < 10 && Math.abs(dy) < 4 && Math.random() < 0.45) return mk('n', 0, true)
  }
  // 西洋棋／象棋：依距離換棋子——遠距離換成皇后／炮／主教，近距離換成車／城堡／騎士／馬；已經合適就不再換
  if (id === 'chess' || id === 'xiangqi' || id === 'mahjong') {
    const form = chessForm[f.id] ?? 0
    const want = id === 'mahjong'
      ? (adx > 7 ? [1, 2] : adx > 3 ? [3, 4] : [0, 4])
      : adx > 7 ? (id === 'chess' ? [4, 2] : [2]) : adx > 3 ? (id === 'chess' ? [1, 4] : [1, 2]) : [3]
    if (!want.includes(form) && ok('skill1', 'down') && Math.random() < 0.6) return mk('down')
  }
  // 流螢：薩姆形態（覺醒）時多用推進器噴射追擊
  if (id === 'firefly') {
    const sam = (getMechanic(f.id)?.activeMs ?? 0) > 0
    if (sam) {
      const sd = ok('skill1', 'side')
      if (sd && adx > 2.5 && adx < 12 && Math.abs(dy) < 3 && Math.random() < 0.55) return mk('side', 0, true)
    }
  }
  if (id === 'chihiro' || id === 'samura') {
    // 居合白禊流：瞬移距離 = 6.8 + 蓄力×4.5，依與對手的距離蓄到剛好貫穿
    const side = ok('skill1', 'side')
    if (side && adx > 2.5 && adx < 14 && Math.abs(dy) < 1.8 && Math.random() < 0.5) return mk('side', clampN((adx - 6.5) / 4.5, 0, 1) * 880)
  }
  if (id === 'chihiro') {
    const s1 = ok('skill1', 'n')
    if (s1 && akaReady(f.id) && adx > 2 && adx < 11) return mk('n', 760, true) // 赤：把吸收的力量放出
    const dn = ok('skill1', 'down')
    if (dn && adx > 2.6 && adx < 8 && Math.abs(dy) < 2.5 && Math.random() < 0.45) return mk('down', 0, true) // 涅千：中距離碎黑金魚
    if (s1 && adx > 4.5 && adx < 12 && Math.abs(dy) < 3 && Math.random() < 0.5) return mk('n', clampN(adx / 12, 0.2, 1) * 1100, true) // 涅：遠距離蓄大金魚
  }
  if (id === 'samura') {
    const sw = ok('skill1', 'down')
    const fp = featherPos(f.id)
    if (sw && !fp && adx < 9 && Math.random() < 0.2) return mk('down') // 先放一根黑羽
    if (sw && fp && Math.hypot(fp[0] - e.pos[0], fp[1] - e.pos[1]) < 2.4 && adx > 3 && Math.random() < 0.5) return mk('down') // 黑羽在對手身邊：換過去偷襲
  }
  // 雙城嚴一（Sojo）：先放技能 2「降（水霧領域）」，在霧中施放蓄力「鳴（落雷）」與「結（冰柱）」範圍大增
  if (id === 'sojo') {
    if (adx < 6.5 && Math.abs(dy) < 2.5 && ok('skill2', 'n') && Math.random() < 0.38) return mk('n', 520)
    if (adx > 1.8 && adx < 11 && Math.abs(dy) < 4 && ok('skill1', 'n') && Math.random() < 0.55) return mk('n', clampN(adx / 10, 0.25, 0.9) * 1400)
    if (f.grounded && adx > 1.2 && adx < 6 && Math.abs(dy) < 1.8 && ok('skill1', 'down') && Math.random() < 0.45) return mk('down')
    if (adx > 2.5 && adx < 9.5 && ok('skill1', 'side') && Math.random() < 0.42) return mk('side', clampN((adx - 4) / 6, 0.15, 0.85) * 750, true)
  }
  // 青木瑠璃（Ruri）：火力充足時按住特招持續噴火；中遠距離用技能 2 龍角落雷鎖定；近身用下特招冰息凍結
  if (id === 'ruri') {
    const fuel = ruriFuel[f.id]?.v ?? 1
    const sp = (spirit[f.id] ?? 0) > 0
    if (adx < (sp ? 4.2 : 3.2) && Math.abs(dy) < 1.8 && ok('skill1', 'down') && Math.random() < 0.48) return mk('down')
    if (adx > 1.2 && adx < (sp ? 5.8 : 4.5) && Math.abs(dy) < 1.6 && fuel > 0.38 && ok('skill1', 'n') && Math.random() < 0.62) {
      return mk('n', rnd(550, Math.min(1650, fuel * 2100)))
    }
    if (adx > 2 && adx < 14 && Math.abs(dy) < 5 && ok('skill2', 'n') && Math.random() < 0.45) return mk('n', 520)
  }
  // Steve：
  // 1) 資源控管與挖礦（Resource Mining & Iron Conservation）：對手距離 > 4.5 且安全時優先挖礦補庫存／升鑽石劍
  // 2) 空中連段墊腳追擊（Up-Air / Up-Tilt Ladder Extension）：對手在正上方受擊硬直、且非鐵礦庫存充足時，空中腳下放方塊刷新起跳點追擊
  if (id === 'steve') {
    const inv = getSteveInv(f.id)
    if (!f.grounded && e.fsm === 'HITSTUN' && dy > 1.2 && dy < 3.8 && adx < 1.85 && (inv.nonIronCount > 0 || inv.count > 4) && ok('skill1', 'n') && Math.random() < 0.52) {
      return { btn: 'skill1', taps: 1, holdMs: 0, t: 0, x: 0, y: 0 }
    }
    if (f.grounded && adx > 4.5 && (inv.count < 12 || inv.swordIdx < 4) && ok('skill2', 'n') && Math.random() < 0.72) {
      return mk('n', rnd(850, 1450))
    }
  }
  // 隆（Ryu）：距離安全且沒有電刃練氣時先下＋特招充電；有電刃時優先放強化波動拳或波掌擊
  if (id === 'ryu') {
    const hasDenjin = (denjin[f.id] ?? 0) > 0
    if (!hasDenjin && f.grounded && adx > 4.5 && ok('skill1', 'down') && Math.random() < 0.45) return mk('down')
    if (hasDenjin && adx < 2.2 && Math.abs(dy) < 1.4 && ok('skill2', 'n') && Math.random() < 0.65) return mk('n', 520)
    if (adx > 2.2 && adx < 13 && Math.abs(dy) < 2.5 && ok('skill1', 'n') && Math.random() < (hasDenjin ? 0.75 : 0.48)) return mk('n', 0, true)
  }
  // 黑炸彈超人：依與對手的距離蓄力投擲黑色連鎖炸彈
  if (id === 'blackbomber') {
    if (adx > 2 && adx < 14 && Math.abs(dy) < 3.5 && ok('skill1', 'n') && Math.random() < 0.58) {
      return mk('n', clampN((adx - 2.5) / 11, 0.1, 0.95) * 980)
    }
  }
  // 學園偶像大師（言音／咲季／手毬）：依原作招式距離出招
  if (id === 'kotone' || id === 'saki' || id === 'temari') {
    if (id === 'saki' && adx < 1.8 && Math.abs(dy) < 1.3 && ok('skill2', 'n') && Math.random() < 0.5) return mk('n', 520) // 硬灌 SSD
    if (id === 'temari' && adx > 2.5 && adx < 12 && ok('skill2', 'n') && Math.random() < 0.42) return mk('n', 520) // 放出兩隻ちび布偶
    if (id === 'kotone' && adx > 2 && adx < 8.5 && ok('skill2', 'n') && Math.random() < 0.38) return mk('n', 520) // 現金大放送錢雨
    if (adx > 2.2 && adx < 13 && Math.abs(dy) < 3 && ok('skill1', 'n') && Math.random() < 0.58) return mk('n', 0, true)
    if (adx > 1.6 && adx < 7.5 && Math.abs(dy) < 1.8 && ok('skill1', 'side') && Math.random() < 0.46) return mk('side')
  }
  // 戀愛喜劇與小說組（美世／清霞／猫猫／壬氏／薰子／凜太郎／晶／一）：善用回血／結界／毒霧與追蹤技
  if (NOVEL_AI.has(id)) {
    const canHealS2 = id === 'miyo' || id === 'maomao' || id === 'jinshi' || id === 'kaoruko' || id === 'rintaro'
    if (canHealS2 && (f.damage > 32 || adx < 4.2) && ok('skill2', 'n') && Math.random() < 0.38) return mk('n', 520)
    if (!canHealS2 && adx > 2 && adx < 11 && Math.abs(dy) < 3.5 && ok('skill2', 'n') && Math.random() < 0.36) return mk('n', 520, true)
    if (adx > 2.2 && adx < 14 && Math.abs(dy) < 3.5 && ok('skill1', 'n') && Math.random() < 0.56) return mk('n', 0, true)
    if (adx > 1.8 && adx < 7.5 && Math.abs(dy) < 2 && ok('skill1', 'side') && Math.random() < 0.44) return mk('side', 0, true)
    if (adx < 3.5 && Math.abs(dy) < 2.2 && ok('skill1', 'down') && Math.random() < 0.35) return mk('down')
  }
  // AI 四大角色（ChatGPT／Claude／Gemini／Grok）
  if (id === 'chatgpt' || id === 'claude' || id === 'gemini' || id === 'grok') {
    if (id === 'chatgpt' && (f.damage > 35 || f.statusKind != null) && ok('skill2', 'n') && Math.random() < 0.55) return mk('n', 520)
    if (id === 'claude') {
      if (adx < 4.6 && Math.abs(dy) < 2.5 && ok('skill2', 'n') && Math.random() < 0.4) return mk('n', 520)
      if (adx > 2 && adx < 13 && Math.abs(dy) < 2.2 && ok('skill1', 'n') && Math.random() < 0.58) return mk('n', clampN((adx - 3) / 9, 0.2, 0.95) * 1150)
    }
    if ((id === 'gemini' || id === 'grok') && adx > 3 && adx < 15 && ok('skill2', 'n') && Math.random() < 0.45) return mk('n', 520)
    if (adx > 1.8 && adx < 12 && Math.abs(dy) < 3 && ok('skill1', 'n') && Math.random() < 0.55) return mk('n', 0, true)
  }
  return null
}

export function cpuInput(id: FighterId, dt: number): InputFrame {
  const S = useGameStore.getState()
  const f = S.fighters[id]
  const stage = resolveStage(S.stageId, S.stageForm)
  const segs = groundSegments(stage)
  const islandIdxOf = (px: number): number => {
    for (let i = 0; i < segs.length; i++) {
      if (px >= segs[i].x0 - 0.6 && px <= segs[i].x1 + 0.6) return i
    }
    return -1
  }
  const myIsland = islandIdxOf(f.pos[0])
  const others = getActiveFighterIds().filter((oid) => !isAlly(id, oid)).map((oid) => S.fighters[oid])
  const living = others.filter((o) => o.alive)
  const pool = living.length ? living : others
  const anyOnstageEnemy = pool.some((o) => Math.abs(o.pos[0]) <= stage.half.x + 0.8 && o.pos[1] > -1.8)
  let e = pool[0] ?? S.fighters.p1
  let bestD = Infinity
  // 團隊模式：隊友（還活著的）；選目標時會考慮「集火」「緊急救援」「收頭」，沒事做時會靠回隊友身邊
  const allies = S.teamMode ? getActiveFighterIds().filter((a) => a !== id && isAlly(id, a)).map((a) => S.fighters[a]).filter((a) => a.alive) : []
  let rescuingAlly = false
  for (const o of pool) {
    const d = Math.hypot(o.pos[0] - f.pos[0], o.pos[1] - f.pos[1])
    let score = d
    const oIsland = islandIdxOf(o.pos[0])
    // 單人＆團隊共通：同島嶼對手優先（避免隔著大峽谷發呆）、正在打我的敵人優先自衛、高傷可斬殺或處於硬直／控場的敵人優先追擊
    if (myIsland >= 0 && oIsland === myIsland) score -= 2.8
    if (d < 4.5 && (o.fsm === 'ATTACK_STARTUP' || o.fsm === 'ATTACK_ACTIVE')) score -= 3.2
    if (o.fsm === 'ATTACK_RECOVERY' || o.statusKind === 'freeze' || o.statusKind === 'shock' || o.caged) score -= 2.4
    if (o.ultReady) score -= 3.2 // 對手持有大招球待機：優先鎖定並猛攻把大招球從他身上打出來！
    if (o.damage >= 95) score -= Math.min(2.8, (o.damage - 80) / 35)
    // 當場上還有其他敵人在舞台上時，不要鎖定已經掉到深淵場外的敵人跟著跳下去自殺
    if (anyOnstageEnemy && (Math.abs(o.pos[0]) > stage.half.x + 1.4 || o.pos[1] < -2.2)) score += 6.0

    if (allies.length) {
      for (const al of allies) {
        const da = Math.hypot(o.pos[0] - al.pos[0], o.pos[1] - al.pos[1])
        const allyInDanger = al.fsm === 'HITSTUN' || al.caged || al.statusKind === 'freeze' || al.statusKind === 'shock' || al.damage > 95 || Math.abs(al.pos[0]) > stage.half.x - 2.2
        if (da < 4.2 && allyInDanger) {
          score -= 6.5 // 隊友被連段／被控／瀕危：最高優先級緊急救援（Peel）
          if (score < bestD) rescuingAlly = true
        } else if (da < 4.2 && (o.fsm === 'ATTACK_STARTUP' || o.fsm === 'ATTACK_ACTIVE')) {
          score -= 4.2 // 敵人正在攻擊隊友：優先去拆火
        }
        if (da < 5.2) score -= (5.2 - da) * 0.85 // 隊友正在交戰的目標：協同集火
        if (o.fsm === 'HITSTUN' && da < 4.5 && d < 7) score -= 2.6 // 隊友剛打飛／打硬直的敵人：連攜補刀
      }
      score -= Math.min(o.damage, 160) / 160 * 3.2
    }
    if (score < bestD) { bestD = score; e = o }
  }
  const m = mem[id]
  const lv = levelParams(S.cpu[id] || 5)
  const dtMs = dt * 1000
  const held = noBtns()
  let mx = 0, my = 0

  let edgeGuard: (() => void) | null = null
  const finish = (): InputFrame => {
    edgeGuard?.()
    if (f.grounded && !f.fsm.startsWith('ATTACK') && Math.abs(mx) > 0.3) {
      if (Math.abs(f.pos[0] - m.lastX) < 0.08) {
        m.stuckT += dtMs
        if (m.stuckT > 480 && m.jumpCd <= 0) {
          held.jump = true
          m.jumpCd = 420
          m.stuckT = 0
        }
      } else {
        m.stuckT = 0
      }
    } else {
      m.stuckT = 0
    }
    m.lastX = f.pos[0]
    const pressed = noBtns()
    for (const b of BTNS) { pressed[b] = held[b] && !m.prev[b]; m.prev[b] = held[b] }
    return { moveX: mx, moveY: my, held, pressed }
  }
  if (!f.alive || S.phase !== 'playing') return finish()

  m.think -= dtMs; m.jumpCd -= dtMs; m.shield -= dtMs; m.ballIgnore -= dtMs
  const x = f.pos[0], y = f.pos[1]
  const busy = f.fsm === 'HITSTUN' || f.fsm === 'DODGE' || f.fsm.startsWith('ATTACK')
  const grounded = f.grounded
  const dx = e.pos[0] - x, adx = Math.abs(dx), dy = e.pos[1] - y
  const ranged = !getSkill(lo(f).attack)?.hitbox
  let safeX = 0, safeDist = 1e9
  const biasX = x + f.vel[0] * 0.16 // 考慮當前水平慣性，避免在峽谷中央左右來回折返
  for (const sg of segs) {
    const cx = Math.min(sg.x1 - 1.0, Math.max(sg.x0 + 1.0, biasX))
    const d = Math.abs(cx - biasX)
    if (d < safeDist) { safeDist = d; safeX = cx }
  }
  const overGap = !stage.walkOff && Math.abs(x) < stage.half.x && !hasGround(stage, x)
  // 若正在跨島追擊（目標在另一座島上、高度尚安全且有跳躍／位移資源），朝目標島嶼前進，不要半途折返摔下峽谷
  const eIsland = islandIdxOf(e.pos[0])
  const targetIslandX = eIsland >= 0 ? Math.min(segs[eIsland].x1 - 1.0, Math.max(segs[eIsland].x0 + 1.0, e.pos[0])) : safeX
  const crossingGapToTarget = overGap && y > -0.32 && e.alive && eIsland >= 0 && (f.jumpsLeft > 0 || f.vel[1] > -2.5)
  const homeDir = crossingGapToTarget
    ? (sign(targetIslandX - x) || sign(dx) || -sign(x))
    : (overGap || Math.abs(x) > stage.half.x - 0.6) ? (sign(safeX - x) || -sign(x)) : -sign(x) // 朝最近的安全島嶼中心

  // 回場資源盤點：還剩幾次跳躍、上特招能不能用。沒有資源回場就不要冒險飛出邊界（以前電腦會把跳躍浪費掉，然後自己摔下去）
  const upDef0 = defFor(f, 'skill1', 'up')
  const upReady = !!upDef0 && usable(f, upDef0)
  const edgeZone = Math.abs(x) > stage.half.x - 2.6 || y < -0.3 || overGap // 邊緣／場外：這裡花掉跳躍可能就回不來
  const canSpendJump = f.jumpsLeft > 1 || (f.jumpsLeft > 0 && (!edgeZone || upReady)) // 至少替回場留一次跳躍（或上特招）
  const noRecovery = !grounded && f.jumpsLeft <= 0 && !upReady // 已經沒有任何回場手段
  // 沒有回場手段時，不要再往場外飄
  edgeGuard = () => { if (!grounded && Math.abs(x) > stage.half.x - 1.2 && sign(mx) === sign(x) && (noRecovery || f.jumpsLeft <= 1 && !upReady)) mx = -sign(x) * 0.8 }

  // ---- 0. 鉤索回場技能（Nona／黛絲卡菈思／伊奇）：勾住場邊後按一下跳躍，把自己拉去抓邊
  {
    const sc = f.skill?.scratch as { hooked?: boolean; reeled?: boolean } | undefined
    if (sc?.hooked && !sc.reeled) {
      held.jump = true
      mx = x > 0 ? -0.2 : 0.2
      return finish()
    }
  }
  // ---- 1. 抓邊：依等級與對手距離決定等待時間與上岸方式（高等級會防被守邊）
  if (f.fsm === 'LEDGE') {
    if (m.ledgeT === 0) {
      const tNorm = (lv.lv - 1) / 8
      m.ledgeWait = rnd(750 - tNorm * 630, 1450 - tNorm * 1110)
      const threatened = adx < 2.6 && Math.abs(dy) < 1.8 && lv.lv >= 5
      m.ledgeChoice = threatened
        ? (Math.random() < 0.55 ? 0.85 : 0.25) // 對手蹲邊：優先懸邊起身攻擊或跳越
        : Math.random()
    }
    m.ledgeT += dtMs
    if (m.ledgeT > m.ledgeWait) {
      if (m.ledgeChoice < 0.4) { held.jump = true; mx = homeDir }
      else if (m.ledgeChoice < 0.75) mx = homeDir
      else held.attack = true
    }
    return finish()
  }
  m.ledgeT = 0

  // ---- 1.5 抓取中：先做 0~2 次膝擊補傷，過 220ms 寬限後推方向甩出！
  if (m.grabT > 0) {
    m.grabT += dtMs
    const grabbedTarget = living.find((o) => o.fsm === 'HITSTUN' && Math.hypot(o.pos[0] - (x + f.facing[0] * 1.05), o.pos[1] - (y + 0.15)) < 0.75)
    const heldNear = e.alive && e.fsm === 'HITSTUN' && Math.hypot(e.pos[0] - x, e.pos[1] - y) < 2.4
    if (m.grabT > 90 && !grabbedTarget && !heldNear) {
      m.grabT = 0; m.pummelsLeft = 0
    } else if (m.grabT < 250) {
      if (m.pummelsLeft > 0 && m.grabT >= 55 && !m.prev.attack) {
        held.attack = true
        m.pummelsLeft--
      }
      return finish()
    } else {
      mx = m.throwDirX
      my = m.throwDirY
      if (mx === 0 && my === 0) mx = f.facing[0]
      m.grabT = 0
      m.pummelsLeft = 0
      m.think = rnd(...lv.think)
      return finish()
    }
  }

  // ---- 2. 執行中的出招（含蓄力長按、連點、小跳空襲）
  if (m.act && !busy && !grounded && (y < -0.8 || Math.abs(x) > stage.half.x - 0.3) && !(m.act.btn === 'skill1' && m.act.y === 1) && !(m.act.btn === 'attack' && y > -2.5 && (f.jumpsLeft > 0 || upReady))) m.act = null // 掉到深處：放棄進攻專心回場（保留可安全回場的空中揮擊／隕石／反擊）
  if (m.act) {
    const a = m.act
    a.t += dtMs
    const period = 170
    if (a.shortHop) {
      held.jump = a.t < 75
      held.attack = a.t < 75
      mx = a.x; my = a.y
      if (a.t >= 170) { m.act = null; m.think = rnd(...lv.think) }
    } else if (a.smash) { // 同按普攻+特招（按住蓄力）
      const dur = 120 + a.holdMs
      held.attack = a.t < dur; held.skill1 = a.t < dur
      mx = a.x
      if (a.t >= dur + 80) { m.act = null; m.think = rnd(...lv.think) }
    } else {
      held[a.btn] = a.holdMs ? a.t < a.holdMs : Math.floor(a.t / period) < a.taps && a.t % period < 70
      mx = a.x; my = a.y
      if (a.aim) { // 一邊出招一邊瞄準對手（側向＝大傾斜、無方向＝小傾斜，避免被判成上/下特招）
        const ang = clampN(Math.atan2(dy, adx || 0.01), -1.1, 1.1)
        const sgn = sign(dx) || f.facing[0]
        if (a.x === 0) { mx = sgn * 0.5 * Math.cos(ang); my = 0.5 * Math.sin(ang) }
        else { mx = sgn; my = clampN(Math.tan(ang) * 0.6, -0.55, 0.55) }
      }
      const total = (a.holdMs || a.taps * period) + 90
      if (a.t >= total) { m.act = null; m.think = rnd(...lv.think) }
    }
    return finish()
  }
  if (f.fsm === 'HITSTUN') {
    if (f.caged && lv.lv >= 4 && !m.prev.jump) held.jump = true // 被關住或釘住時掙脫連打
    const spd = Math.hypot(f.vel[0], f.vel[1])
    if (lv.di > 0 && spd > 4.5) {
      mx = (f.vel[0] !== 0 ? -sign(f.vel[0]) : homeDir) * lv.di
      my = (f.vel[1] > 4 ? -0.6 : 0.45) * lv.di
    } else {
      mx = homeDir * (Math.abs(x) > 6 ? lv.di : 0)
    }
    return finish()
  }

  const start = (a: Act | null) => {
    if (!a) return false
    // 防衝過頭自殺安全鎖：非 walk-off 場地，若即將往懸崖外／斷層方向施放「非投射物型左右＋特招（突進／瞬移）」，
    // 預判衝刺 6 格後沒有地面（且不是正在場外往內回場），直接攔截避免電腦自摔出界！
    if (a.btn === 'skill1' && !stage.walkOff && Math.abs(a.x) >= 0.5 && Math.abs(a.y) < 0.5) {
      const sDef = defFor(f, 'skill1', 'side')
      if (sDef && !sDef.projectile) {
        const dirX = sign(a.x) || f.facing[0]
        const recoveringInward = (Math.abs(x) > stage.half.x - 0.6 || overGap) && dirX === homeDir
        if (!recoveringInward) {
          const landNear = hasGround(stage, x + dirX * 3.2)
          const landMid = hasGround(stage, x + dirX * 5.6)
          const landFar = hasGround(stage, x + dirX * 7.4)
          if (!landNear || !landMid || (!landFar && !f.grounded)) return false
        }
      }
    }
    m.act = a
    return true
  }

  // ---- 3. 場外／峽谷上方回場與跨島飛越
  if (crossingGapToTarget && !busy) {
    mx = sign(targetIslandX - x) || sign(dx)
    if (f.jumpsLeft > 0 && (y < 0.75 || f.vel[1] < 1.2) && m.jumpCd <= 0) {
      held.jump = true
      m.jumpCd = 380
    } else if (f.jumpsLeft <= 0 && y < 0.1 && upReady && !m.act) {
      start({ btn: 'skill1', taps: 1, holdMs: 0, x: mx * 0.65, y: 1, t: 0 })
    }
    return finish()
  }
  // ---- 3.5 空中隕石扣殺（含雙人場外 OffstageMeteorEvaluator 垂直回場預算審計＋自爆換命規則＋單次離地進攻鎖）
  if (grounded) aiOffstageAttempted[f.id] = false
  if (lv.edgeGuard > 0 && !grounded && !busy && e.alive && !m.act && f.skill == null) {
    const bothOffstage = Math.abs(x) > stage.half.x + 0.4 && Math.abs(e.pos[0]) > stage.half.x + 0.2
    if (bothOffstage) {
      const stNow = useGameStore.getState()
      const meteorScore = evaluateOffstageMeteor(
        f,
        e,
        stage.half.x,
        stage.blast?.minY ?? -20,
        Math.abs(GRAVITY),
        lv.lv,
        !stNow.killMode,
      )
      if (meteorScore >= 75) {
        aiOffstageAttempted[f.id] = true
        start({ btn: 'attack', taps: 1, holdMs: 0, t: 0, x: 0, y: -1 })
        return finish()
      }
    }
    const below = -dy
    const dairDef = defFor(f, 'attack', 'down')
    const canOffstageSpike = lv.lv >= 4 && !aiOffstageAttempted[f.id] && Math.abs(x) < stage.half.x + 2.8 && y > (stage.blast?.minY ?? -20) + 3.0
      && canSurviveOffstageSpike(y, f.jumpsLeft, upReady, dairDef)
    const safeSpikeZone = Math.abs(x) < stage.half.x - 1.2 || canOffstageSpike
    if (safeSpikeZone) {
      // 場外懸崖下方回場截擊（真隕石秒殺）／場內正上方地面下砸（觸發低 % 彈地連段或高 % 彈飛擊殺）
      const airSpike = !e.grounded && below > 0.7 && below < 4.8 && e.pos[1] > -3.5
      const groundSpike = lv.lv >= 5 && e.grounded && below > 0.8 && below < 3.0 && y > 1.0
      if (airSpike || groundSpike) {
        if (adx < (groundSpike ? 1.25 : 1.45) && Math.random() < lv.edgeGuard * (groundSpike ? 0.65 : 0.9)) {
          if (Math.abs(x) > stage.half.x) aiOffstageAttempted[f.id] = true
          start({ btn: 'attack', taps: 1, holdMs: 0, t: 0, x: 0, y: -1 })
          return finish()
        }
        if (adx < (Math.abs(x) > stage.half.x - 0.6 ? 2.8 : 5.5) && (Math.abs(x) < stage.half.x - 1.2 || canOffstageSpike)) {
          mx = adx > 0.4 ? sign(dx) : 0
          return finish()
        }
      }
    }
  }

  const offstage = Math.abs(x) > (stage.half.x - 0.4) || (overGap && y < 0.25) || y < -0.4
  if (offstage && !busy) {
    // 1. 鎖定最近的懸崖錨點（Target Anchor）與懸崖下方磁吸判定框
    const mySide = sign(x) || 1
    let edgeX = mySide * stage.half.x
    if (overGap) {
      let bestEd = 1e9
      for (const sg of segs) {
        for (const ex of [sg.x0, sg.x1]) {
          const d = Math.abs(ex - x)
          if (d < bestEd) { bestEd = d; edgeX = ex }
        }
      }
    }
    const dxLedge = edgeX - x
    const dyLedge = -0.35 - y // 瞄準懸崖頂端下方 0.35 的抓邊磁吸框（正值＝已低於磁吸高度）
    const distToLedge = Math.hypot(dxLedge, dyLedge)
    mx = homeDir

    // 碰壁反彈防卡死（Wall-Hug / Under-Stage Prevention）：若卡在舞台底座正下方，先微幅往外側飄移繞開牆角再按上特招
    const trappedUnderStage = !overGap && Math.abs(x) < stage.half.x - 0.12 && y < -0.85
    if (trappedUnderStage) {
      mx = mySide * 0.65
    }

    // 高空回場切換（High Recovery，Y > 4.0）：死守二段跳不亂交，直接朝舞台中央／上層平台滑翔或快速下墜搶點
    if (y > 4.0 && !trappedUnderStage) {
      mx = sign(safeX - x) || homeDir
      if (lv.lv >= 6 && Math.abs(x) < stage.half.x - 1.6 && !overGap && f.vel[1] < 0) my = -0.85
      return finish()
    }

    // 座村：場內有黑羽 → 直接換位回場（比上特招穩）
    const fp = f.character === 'samura' ? featherPos(f.id) : null
    const swap = fp ? defFor(f, 'skill1', 'down') : undefined
    if (fp && swap && usable(f, swap) && Math.abs(fp[0]) < stage.half.x - 1.5 && fp[1] > -0.5 && y < -0.6 && !m.act && Math.random() < lv.recover) start({ btn: 'skill1', taps: 1, holdMs: 0, x: 0.01, y: -1, t: 0 })
    // Steve：被打到場外時，在空中腳下放方塊當墊腳石（Stepping Stone Recovery）並立即踩方塊起跳或橫向連鋪回場，省下鞘翅（Up-B）
    if (f.character === 'steve' && !m.act && y < -0.2 && y > -2.6 && f.vel[1] <= 1.8 && getSteveInv(f.id).count > 0 && Math.abs(x) < stage.half.x + 3.6 && Math.random() < lv.recover) {
      const feet = y - 0.95
      const hasStone = getSteveBlocks().some((b) => Math.abs(b.x - x) < 0.8 && b.y + 0.5 >= feet - 1.1 && b.y + 0.5 <= feet + 0.25)
      if (!hasStone && defFor(f, 'skill1', 'n') && usable(f, defFor(f, 'skill1', 'n')!)) {
        const bridgeHold = lv.lv >= 6 && Math.abs(x) > stage.half.x + 1.4 && getSteveInv(f.id).count >= 3 ? 320 : 0
        start({ btn: 'skill1', taps: 1, holdMs: bridgeHold, t: 0, x: bridgeHold ? homeDir * 0.45 : 0, y: 0 })
        mx = homeDir
        return finish()
      } else if (hasStone && m.jumpCd <= 0) {
        held.jump = true
        m.jumpCd = 280
        mx = homeDir
        return finish()
      }
    }
    const falling = f.vel[1] < 0
    const up = defFor(f, 'skill1', 'up')
    const upOk = !!up && usable(f, up)
    const upBoost = CHARACTERS[f.character]?.upSpecialBoost ?? 1
    const upBVerticalReach = 4.6 * upBoost
    const upBHorizontalReach = 3.6 * upBoost
    const criticalDropDepth = upBVerticalReach - 0.65

    // 高難度專屬（第 4 順位）：距離懸崖磁吸框極近且仍有空中閃避時，直接用方向性空閃滑進懸崖（僅在非剛離邊且非高速上升時觸發，防止抓邊→空閃→再抓邊死循環）
    if (lv.lv >= 7 && !f.airDodgeUsed && f.ledgeCd <= 0 && f.vel[1] <= 2.5 && !trappedUnderStage && distToLedge < 1.75 && dyLedge > -0.35 && dyLedge < 1.05 && Math.random() < lv.dodge) {
      held.shield = true
      mx = clampN(dxLedge / Math.max(0.4, distToLedge), -1, 1) || homeDir
      my = clampN((dyLedge + 0.35) / Math.max(0.4, distToLedge), 0.2, 0.9)
      return finish()
    }

    // 防守邊欺騙（Anti-Edgeguard Mix-up）：發現有人站在我這側的邊邊或跳出來追擊，不要傻傻直線跳過去被一直打出去！
    const guarder = living.find((o) => Math.abs(o.pos[0] - edgeX) < 3.8 && o.pos[1] > -2.5 && o.pos[1] < 3.5)
    if (guarder && lv.lv >= 4) {
      const gDist = Math.hypot(guarder.pos[0] - x, guarder.pos[1] - y)
      const gOffstageChasing = !guarder.grounded && Math.abs(guarder.pos[0]) > stage.half.x - 0.6
      // 1) 離守邊者很近時：斜向空中閃避穿過對方無敵抓邊或上岸（避免剛從邊緣起跳立刻往回閃避）
      if (gDist < 3.4 && !f.airDodgeUsed && f.ledgeCd <= 0 && f.vel[1] <= 3.5 && y > -2.0 && Math.random() < Math.max(0.45, lv.dodge)) {
        held.shield = true
        mx = homeDir
        my = y < 0.3 ? 0.65 : 0.15
        return finish()
      }
      // 2) 對手跳出場外準備空前追擊時：高等 AI 故意扣住二段跳延遲 10~15 幀（或反手揮空襲推開），避免二段跳被直接打斷必死
      if (gOffstageChasing && gDist < 2.8 && (guarder.fsm === 'ATTACK_STARTUP' || guarder.fsm === 'ATTACK_ACTIVE') && lv.lv >= 7 && y > -criticalDropDepth) {
        m.jumpCd = Math.max(m.jumpCd, 180)
      }
      if (gDist < 2.4 && y > -0.6 && y < guarder.pos[1] + 1.5 && f.jumpsLeft > 0 && !m.act && Math.random() < 0.25 + lv.punish * 0.35) {
        start({ btn: 'attack', taps: 1, holdMs: 0, t: 0, x: homeDir * 0.8, y: 0 })
        return finish()
      }
      // 3) 高位越過（High Recovery Mix-up）：只有對手死守崖邊、且我方有充足跳躍資源時才大跳從頭頂越過
      if (!gOffstageChasing && y > -0.8 && f.jumpsLeft >= 2 && m.jumpCd <= 0 && y < guarder.pos[1] + 2.2 && Math.random() < 0.45) {
        held.jump = true
        m.jumpCd = 360
        mx = homeDir * 0.85
        return finish()
      }
      // 4) 低位潛入＋上特招抓邊（Low Recovery + Up-B Ledge Snap）：先壓低貼邊再從下方開上特招直接搶抓崖邊，避開站邊壓制
      if (upOk && !m.act && !trappedUnderStage && Math.abs(x - edgeX) < 4.5 && (y <= -1.4 || f.jumpsLeft <= 0)) {
        if (y < -1.35 || f.jumpsLeft <= 0) {
          start({ btn: 'skill1', taps: 1, holdMs: 0, x: homeDir * 0.45, y: 1, t: 0 })
          mx = homeDir * 0.45
          return finish()
        }
        mx = Math.abs(x - edgeX) > 2.2 ? homeDir * 0.75 : homeDir * 0.35
        return finish()
      }
    }

    // 標準資源消耗順序：
    // (a) 高度仍高於懸崖線（dyLedge <= 0.1）時死守二段跳，純靠空中飄移（Air Drift）滑回舞台
    // (b) 掉到懸崖水平線以下且正在下墜（dyLedge > 0.1 && falling）時，先交二段跳（第 3 順位）
    // (c) 二段跳用盡且逼近 Up-B 臨界深度（或已掉到極深處 mustUseUpBNow）時，精準交出 Up-B（第 5 順位）
    const mustUseUpBNow = dyLedge >= criticalDropDepth || (f.jumpsLeft <= 0 && dyLedge > 0.75 && Math.abs(dxLedge) <= upBHorizontalReach)
    if (falling && f.jumpsLeft > 0 && dyLedge > 0.15 && !mustUseUpBNow && m.jumpCd <= 0) {
      if (Math.random() < Math.min(1, lv.recover + 0.22)) {
        held.jump = true
        m.jumpCd = 420
        return finish()
      }
    }
    if (upOk && !m.act && !trappedUnderStage && (mustUseUpBNow || (f.jumpsLeft <= 0 && y < -0.35)) && Math.random() < lv.recover) {
      start({ btn: 'skill1', taps: 1, holdMs: 0, x: homeDir * 0.48, y: 1, t: 0 })
    } else if (!upOk && f.jumpsLeft <= 0 && !f.airDodgeUsed && y < 0.35 && y > -2.6 && lv.lv >= 5 && Math.random() < lv.dodge) {
      held.shield = true
      mx = homeDir
      my = 0.75
    }
    if (m.act) mx = trappedUnderStage ? mySide * 0.5 : homeDir
    return finish()
  }

  // ---- 3.9 團隊模式：離隊友太遠、又沒有近身敵人時，靠回隊友身邊（不要各打各的被各個擊破）
  if (allies.length && grounded && !busy && !m.act && adx > 6) {
    let ax = 0, nearest = 1e9
    for (const al of allies) { ax += al.pos[0]; nearest = Math.min(nearest, Math.abs(al.pos[0] - x)) }
    ax /= allies.length
    if (nearest > 7 && Math.abs(ax) < stage.half.x - 1.5) { mx = sign(ax - x) * 0.8; return finish() }
  }
  // ---- 4. 站穩時的行動
  // Steve 封邊方塊牆（Off-stage Edgeguard Wall）：對手在場外回場時，在懸崖禁建區外側（或崖邊上層）蓋 1~2 格方塊牆阻斷對手水平回場路線；若只剩少量鐵礦則保留給礦車與鐵砧
  if (f.character === 'steve' && e.alive && !busy && grounded && !m.act) {
    const inv = getSteveInv(f.id)
    const conserveIron = inv.count <= 4 && inv.nonIronCount === 0
    if (inv.count > 0 && !conserveIron) {
      const eoff = Math.abs(e.pos[0]) > stage.half.x - 0.2 && e.pos[1] < 1.8 && e.pos[1] > -7
      const eside = sign(e.pos[0]) || 1
      const wallBlocks = getSteveBlocks().filter((b) => Math.abs(b.x - eside * stage.ledgeX) <= 2.2 && b.y > -1.8 && b.y < 2.2)
      const place = defFor(f, 'skill1', 'n')
      if (eoff && wallBlocks.length < (lv.lv >= 6 ? 2 : 1) && place && usable(f, place)) {
        // 站在距離懸崖 2.65 格處朝外放方塊（落點約在 stage.half.x - 1.5，剛好避開 1.45 懸崖抓點禁建區！）
        const gx = eside * (stage.half.x - 2.65)
        if (Math.abs(x - gx) > 0.65) { mx = sign(gx - x); return finish() }
        if (f.facing[0] !== eside) { mx = eside * 0.12; return finish() }
        if (wallBlocks.length === 1 && lv.lv >= 6 && m.jumpCd <= 0) {
          // 已有底層方塊時，小跳疊加第二層垂直封路牆
          held.jump = true
          m.jumpCd = 320
        }
        start({ btn: 'skill1', taps: 1, holdMs: 0, t: 0, x: 0, y: 0 })
        return finish()
      }
    }
  }
  // 守邊（edge guard）：對手掉到場外／正在回場時，依等級的 edgeGuard 權重站邊 intercept 或主動跳出去隕石扣殺
  if (e.alive && !busy && grounded && lv.edgeGuard > 0) {
    const ok = (slot: SkillSlot, dir: Dir) => { const d = defFor(f, slot, dir); return d && usable(f, d) && magicCanUse(f.id, d.id) ? d : undefined }
    const mk = (dir: Dir, hold = 0, aim = false): Act => ({
      btn: 'skill1', taps: 1, holdMs: hold, t: 0, aim,
      x: dir === 'side' ? sign(dx) || f.facing[0] : dir === 'n' ? 0 : (sign(dx) || f.facing[0]) * 0.01, y: dir === 'up' ? 1 : dir === 'down' ? -1 : 0,
    })
    const eOff = Math.abs(e.pos[0]) > stage.half.x - 0.2 || e.pos[1] < -0.8
    if (eOff && Math.abs(e.pos[0]) < stage.half.x + 9 && e.pos[1] > -9) {
      const eside = sign(e.pos[0]) || 1
      const guardX = eside * (stage.half.x - 1.9)
      const gdx = guardX - x
      // 主動跳出場外扣殺（Lv.7+）：對手在懸崖下方緩慢回場、且計算拋物線確認跳出去後仍能安全回場時，從崖邊躍出追擊
      if (lv.lv >= 7 && !stage.walkOff && e.pos[1] < 0.3 && e.pos[1] > -3.6
        && Math.abs(e.pos[0] - eside * stage.half.x) < 2.6
        && Math.abs(x - eside * stage.half.x) < 3.4
        && m.jumpCd <= 0
        && canSurviveOffstageSpike(y + 1.4, Math.max(0, f.jumpsLeft - 1), upReady, defFor(f, 'attack', 'down'))
        && Math.random() < lv.edgeGuard * 0.25) {
        held.jump = true
        mx = eside
        m.jumpCd = 450
        return finish()
      }
      if (adx < 3.6 && dy > -3.2 && dy < 2.8 && m.think <= 0) {
        if (Math.random() < lv.edgeGuard) {
          const sd = ok('skill1', 'side')
          if (sd && sd.projectile && Math.random() < 0.45) { start(mk('side', 0, true)); return finish() }
          const dn = ok('skill1', 'n')
          if (dn && ranged && Math.random() < 0.4) { start(mk('n', 0, true)); return finish() }
          start({ btn: 'attack', taps: 1, holdMs: 0, t: 0, x: sign(dx) * 0.6, y: 0 })
          return finish()
        }
        m.think = rnd(...lv.think)
      }
      mx = Math.abs(gdx) > 0.6 ? sign(gdx) : sign(e.pos[0] - x) * 0.05 // 站在邊上面向對手
      if (Math.abs(x) > stage.half.x - 1.2 && sign(mx) === sign(x)) mx = 0 // 不要自己走出去
      return finish()
    }
  }
  // Teto Pear 變身中：朝對手一路助跑衝撞（越跑越快），快到場邊就回頭；不做其他出招
  if ((tetoPear[f.id] ?? 0) > 0 && e.alive) {
    const edge = stage.half.x - 1.6
    mx = (x > edge && dx > 0) || (x < -edge && dx < 0) ? -sign(x) : sign(dx) || f.facing[0]
    if (m.jumpCd <= 0 && grounded && dy > 2.2) { held.jump = true; m.jumpCd = 600 }
    return finish()
  }
  // 大招釋放時機與對齊條件（Final Smash Execution Alignment Check）：
  // 區分近身捕獲型（catch）與直線光束／彈幕型（barrage），對齊高度並轉身面向對手後才按下特招鍵
  if (f.ultReady && !busy && e.alive) {
    const ultDef = defFor(f, 'ult', 'n')
    const isCatchUlt = ultDef?.ultStyle === 'catch'
    const wantX = isCatchUlt ? 2.35 : 6.2
    const wantY = lv.lv >= 6 ? 1.35 : 2.5
    const toward = sign(dx) || f.facing[0]
    if (adx < wantX && Math.abs(dy) < wantY && m.think <= 0) {
      if (f.facing[0] !== toward) {
        mx = toward * 0.45
        return finish()
      }
      held.skill1 = true
      mx = 0; my = 0
      m.think = rnd(200, 400)
      return finish()
    }
    if (adx >= wantX || Math.abs(dy) >= wantY) {
      mx = adx > (isCatchUlt ? 1.4 : 2.5) ? toward : 0
      if (m.jumpCd <= 0 && dy > 1.25 && grounded) { held.jump = true; m.jumpCd = 550 }
      else if (m.jumpCd <= 0 && dy > 1.6 && !grounded && canSpendJump && f.vel[1] < 1) { held.jump = true; m.jumpCd = 420 }
      else if (dy < -1.4 && grounded && y > 0.9) my = -1
      return finish()
    }
  }
  // 大招球爭奪（AISmashBallSolver）：前瞻 0.2 秒軌跡攔截預測＋殘血球收頭優先判斷＋團隊禮讓護衛
  const ball = runtime.ball
  const ballInBounds = !!ball && Math.abs(ball.pos[0]) <= stage.half.x - 0.8 && ball.pos[1] >= -0.4 && ball.pos[1] < 9.5 && hasGround(stage, ball.pos[0])
  const myBallDist = ball ? Math.hypot(ball.pos[0] - x, ball.pos[1] - y) : 1e9
  const allyTakingBall = !!ball && allies.some((al) => {
    const ad = Math.hypot(ball.pos[0] - al.pos[0], ball.pos[1] - al.pos[1])
    const isHumanAlly = !S.cpu[al.id]
    return (isHumanAlly && ad < 6.5 && ad < myBallDist + 1.8) || ad < myBallDist - 1.8
  })
  // 殘血大招球收頭判斷（Lv.7+）：當球接近殘血且對手正好貼在球旁邊準備補刀時，直接把攻擊目標切回對手本人（連人帶球一起打飛！）
  const enemyBoutToBreakBall = !!ball && lv.lv >= 7 && ball.hp <= Math.max(1.8, ball.maxHp * 0.22) && e.alive
    && Math.hypot(e.pos[0] - ball.pos[0], e.pos[1] - ball.pos[1]) < 1.9 && adx < 3.4
  if (ballInBounds && !allyTakingBall && m.ballIgnore <= 0 && m.ballT === 0 && Math.random() >= lv.ball) {
    m.ballIgnore = rnd(1800, 3400)
  }
  const chaseBall = ballInBounds && !allyTakingBall && !enemyBoutToBreakBall && m.ballIgnore <= 0 && (adx > 2.2 || !e.alive || m.ballT > 0)
  if (chaseBall && ball && !busy) {
    m.ballT += dtMs
    if (m.ballT > 7000) { m.ballIgnore = 3000; m.ballT = 0; return finish() }
    // 前瞻預測大招球 0.2 秒後的座標，避免追在移動球後方揮空
    const leadT = 0.08 + (lv.lv / 9) * 0.14
    const predX = clampN(ball.pos[0] + (ball.vel?.[0] ?? 0) * leadT, -(stage.half.x - 0.8), stage.half.x - 0.8)
    const predY = ball.pos[1] + (ball.vel?.[1] ?? 0) * leadT
    const bdx = predX - x, bdy = predY - (y + 0.45)
    const bDist = Math.hypot(bdx, bdy)
    const atEdge = Math.abs(x) >= stage.half.x - 0.9 && sign(bdx) === sign(x)
    mx = atEdge ? 0 : Math.abs(bdx) > 0.3 ? sign(bdx) : 0
    if (m.jumpCd <= 0 && Math.abs(bdx) < 3.4) {
      if (grounded && bdy > 0.85) { held.jump = true; m.jumpCd = 540 }
      else if (!grounded && canSpendJump && bdy > 1.25 && f.vel[1] <= 0.4) { held.jump = true; m.jumpCd = 380 }
    }
    if (m.think <= 0 && bDist < 2.35) {
      if (bdy > 0.7 && Math.abs(bdx) < 1.65) start({ btn: 'attack', taps: 1, holdMs: 0, x: 0.01, y: 1, t: 0 })
      else if (bdy < -0.6 && !grounded && Math.abs(bdx) < 1.45) start({ btn: 'attack', taps: 1, holdMs: 0, x: 0, y: -1, t: 0 })
      else start({ btn: 'attack', taps: 1, holdMs: 0, x: sign(bdx) || f.facing[0], y: 0, t: 0 })
      m.think = 140
    }
    return finish()
  }
  if (!chaseBall) m.ballT = 0
  if (!e.alive) return finish()

  // 防卡死：卡在原地（被地形方塊／牆擋住也算）超過 1.2 秒、且離對手還有段距離 → 輪流嘗試脫困：
  //   1) 往對手方向走＋連續二段跳翻越  2) 反方向退開再繞  3) 隨機方向＋穿層板
  // （水平很近但高度差大＝隔著層板／方塊，也算「還沒打到」，同樣會觸發）
  // 隔著比腳面高的方塊／牆面對著牆一直出招（攻擊中 busy 也要算卡住，否則永遠不會脫困）
  const ex = e.pos[0]
  const wallBetween = (stage.solids ?? []).some((so) => so.x > Math.min(x, ex) - so.w / 2 && so.x < Math.max(x, ex) + so.w / 2 && so.y + so.h > Math.min(y, e.pos[1]) + 0.5 && Math.abs(x - so.x) > so.w / 2 - 0.2)
    || (stage.slopes ?? []).some((sl) => sl.x1 > Math.min(x, ex) && sl.x0 < Math.max(x, ex) && Math.max(sl.y0, sl.y1) > Math.min(y, e.pos[1]) + 0.9 && (x < sl.x0 || x > sl.x1))
  if ((!busy || wallBetween) && (adx > 2.5 || Math.abs(dy) > 1.8) && Math.hypot(x - m.stillX, y - m.stillY) < 0.25) m.stillT += dtMs
  else { m.stillT = 0; m.stillX = x; m.stillY = y }
  if (m.stillT > 1200 && m.unstick <= 0) {
    m.unstickN++
    const mode = m.unstickN % 3
    m.unstick = mode === 2 ? 1300 : 1000
    m.unstickDir = mode === 1 ? (sign(dx) || homeDir) : mode === 2 ? -(sign(dx) || homeDir) : (Math.random() < 0.5 ? -1 : 1)
    m.stillT = 0; m.stillX = x; m.stillY = y
  }
  if (m.unstick > 0) {
    m.unstick -= dtMs
    mx = m.unstickDir || sign(dx) || homeDir
    if (Math.abs(x) > Math.max(6, stage.half.x - 1.4) && sign(mx) === sign(x)) mx = -mx // 別走下場去
    const goingBack = m.unstickN % 3 === 2
    if (!goingBack && dy < -1.6 && grounded && y > 0.9) my = -1 // 對手在下方、我在層板上：穿下去
    else if (grounded && m.jumpCd <= 0) { held.jump = true; m.jumpCd = 380 }
    else if (!grounded && canSpendJump && f.vel[1] < 2 && m.jumpCd <= 0) { held.jump = true; m.jumpCd = 300 } // 空中也再跳，越過方塊
    return finish()
  }

  // 防禦與閃避：看到對手近身出招、或敵方投射物飛過來時一次性反應（含護盾電量保護、即時翻滾、盾後取消反擊）
  const incomingProj = runtime.projectiles.find((p) => {
    if (p.owner === id || isAlly(id, p.owner)) return false
    const pdx = x - p.pos[0], pdy = y - p.pos[1]
    if (Math.abs(pdy) > p.radius + 1.45) return false
    if (Math.abs(p.vel[0]) < 1.5) return Math.hypot(pdx, pdy) < (p.explodeRadius ?? p.radius) + 1.2
    const tHit = pdx / p.vel[0]
    return tHit > 0 && tHit < 0.38 && Math.abs(p.pos[1] + p.vel[1] * tHit - y) < p.radius + 1.35
  })
  const eChargingSmash = !!e.skill && e.skill.slot === 'smash' && !e.skill.released && adx < 4.4 && Math.abs(dy) < 2.2
  const eAtk = !eChargingSmash && (e.fsm === 'ATTACK_STARTUP' || e.fsm === 'ATTACK_ACTIVE') && adx < 2.9 && Math.abs(dy) < 2.2
  const dangerNow = eAtk || !!incomingProj
  const lowShield = f.shield < 28 && lv.lv >= 5
  if (dangerNow && !m.enemyAtkSeen) {
    m.enemyAtkSeen = true
    const ctr = (f.character === 'chihiro' || f.character === 'samura') ? defFor(f, 'skill2', 'n') : undefined
    const downCtr = COUNTER_CHARS.includes(f.character) ? defFor(f, 'skill1', 'down') : undefined
    if (ctr && usable(f, ctr) && grounded && !busy && Math.random() < 0.25 + lv.block * 0.55) {
      start({ btn: 'skill1', taps: 1, holdMs: 520, x: 0, y: 0, t: 0 }) // 赤／感知：吸收反擊架勢
      return finish()
    } else if (downCtr && usable(f, downCtr) && grounded && !busy && eAtk && Math.random() < 0.2 + lv.block * 0.5) {
      start({ btn: 'skill1', taps: 1, holdMs: 0, x: 0.01, y: -1, t: 0 }) // 下特招反擊架勢
      return finish()
    } else if (
      lv.lv >= 7 &&
      incomingProj &&
      !incomingProj.isTranscendent &&
      incomingProj.canBeDestroyed !== false &&
      !incomingProj.source.def.requiresUlt &&
      grounded && !busy &&
      Math.random() < 0.42 + (lv.lv - 7) * 0.14
    ) {
      // Lv.7~9 高手級 AI：主動揮出快前搖地面普攻／前強，把飛過來的可破壞道具直接劈掉！
      const pDmg = incomingProj.source.def.damage * incomingProj.source.dmgMult
      const sideAtk = defFor(f, 'attack', 'side')
      const jabAtk = defFor(f, 'attack', 'n')
      const pick = (sideAtk && usable(f, sideAtk) && sideAtk.hitbox && sideAtk.startupMs <= 130 && sideAtk.damage >= pDmg - 8)
        ? { dir: 'side' as const }
        : (jabAtk && usable(f, jabAtk) && jabAtk.hitbox && jabAtk.startupMs <= 120 && jabAtk.damage >= pDmg - 8)
          ? { dir: 'n' as const }
          : null
      if (pick) {
        const towardProj = sign(incomingProj.pos[0] - x) || sign(dx) || f.facing[0]
        start({ btn: 'attack', taps: 1, holdMs: 0, x: pick.dir === 'side' ? towardProj : towardProj * 0.25, y: 0, t: 0 })
        return finish()
      }
      held.jump = true
      m.jumpCd = 450
      mx = sign(dx) * 0.7
      return finish()
    } else if (incomingProj && grounded && !busy && m.jumpCd <= 0 && incomingProj.pos[1] < y + 0.85 && Math.random() < lv.hazard * 0.72) {
      held.jump = true // 跳過低空飛來的投射物
      m.jumpCd = 450
      mx = sign(dx) * 0.7
      return finish()
    } else if (grounded && !busy && !lowShield && Math.random() < lv.block) {
      const rDodge = Math.random()
      if (lv.lv >= 6 && rDodge < lv.dodge * 0.45) {
        // 高等電腦即時閃避（按下盾瞬間直接翻滾或原地無敵閃避）
        held.shield = true
        if (Math.random() < 0.68) mx = Math.random() < 0.6 ? -sign(dx) : (sign(dx) || f.facing[0])
        else my = -1
        return finish()
      }
      // 完美防禦傾向（lv >= 6 時縮短持盾時間窗）或舉盾後接閃避
      m.shield = m.shieldTotal = lv.lv >= 6 && Math.random() < 0.55 ? rnd(140, 240) : rnd(240, 440)
      m.dodge = rDodge < 1 - lv.dodge * 0.7 ? 'none' : Math.random() < 0.65 ? 'roll' : 'spot'
      m.rollDir = Math.random() < 0.65 ? -sign(dx) : sign(dx)
    } else if (grounded && !busy && Math.random() < lv.dodge) {
      held.shield = true // 盾量偏低時改以直接閃避代替硬扛，避免破盾
      if (Math.random() < 0.7) mx = Math.random() < 0.6 ? -sign(dx) : (sign(dx) || f.facing[0])
      else my = -1
      return finish()
    } else if (!grounded && !busy && !f.airDodgeUsed && Math.random() < lv.dodge * 0.78) {
      held.shield = true // 空中閃避
      mx = Math.abs(x) > 6 ? homeDir : -sign(dx) * 0.6
      return finish()
    }
  }
  if (!dangerNow) m.enemyAtkSeen = false
  if (m.shield > 0 && grounded && !busy) {
    // 盾後反擊（Out-of-Shield）：威脅解除、敵人正收招或貼身時提前放盾立刻反打／抓技
    if (!dangerNow && (m.shieldTotal - m.shield > 70) && (e.fsm === 'ATTACK_RECOVERY' || (adx < 2.2 && Math.abs(dy) < 1.3)) && Math.random() < lv.oos) {
      m.shield = 0
      m.dodge = 'none'
      m.think = 0
      m.idle = 0
    } else {
      held.shield = true
      if (m.shieldTotal - m.shield > 110) { // 先舉盾再推方向 → 翻滾 / 原地閃避
        if (m.dodge === 'roll') mx = m.rollDir
        else if (m.dodge === 'spot') my = -1
      }
      return finish()
    }
  }

  // 對手剛復活無敵（Respawn Invulnerability）：中高等電腦主動拉開距離或跳越逃脫，絕不對無敵狀態的敵人空揮送後搖破綻
  if (e.invulnMs > 180 && !busy && lv.lv >= 4 && adx < 5.0 && Math.abs(dy) < 3.0) {
    const cornered = Math.abs(x) > stage.half.x - 2.2 && sign(x) === -sign(dx)
    if (cornered && grounded && m.jumpCd <= 0) {
      held.jump = true
      m.jumpCd = 420
      mx = -sign(x)
    } else {
      mx = Math.abs(x) > stage.half.x - 2.2 ? -sign(x) : -(sign(dx) || -sign(x))
    }
    return finish()
  }

  // 對手按住蓄力重擊誘餌（Smash Charge Bait / Patience Timer）：初期保持安全距離或舉盾尊重，蓄力超過 600ms 後有機率失去耐心翻滾／跳入
  if (eChargingSmash) {
    m.chargeSeenMs += dtMs
    if (lv.lv >= 5 && !busy && grounded) {
      if (m.chargeSeenMs < 600) {
        if (adx < 3.3 && Math.abs(x) < stage.half.x - 1.8) mx = -sign(dx)
        else if (adx < 2.6 && !lowShield) held.shield = true
        return finish()
      } else if (Math.random() < 0.035) {
        m.chargeSeenMs = 0
        if (Math.random() < 0.55) {
          held.shield = true
          mx = sign(dx) || f.facing[0]
        } else if (m.jumpCd <= 0) {
          held.jump = true
          mx = sign(dx) || f.facing[0]
          m.jumpCd = 420
        }
        return finish()
      }
    }
  } else {
    m.chargeSeenMs = 0
  }

  // 對手露出破綻（收招硬直／冰凍／麻痺／被關住）、或對手持有大招球待機（Lv.7+ 積極貼身快攻 Rushdown 把球打出來）、或團隊模式下隊友剛打中敵人／需要緊急救援時：依懲罰準確度縮短思考延遲出招追擊！
  const eOpening = e.fsm === 'ATTACK_RECOVERY' || e.statusKind === 'freeze' || e.statusKind === 'shock' || e.caged || (allies.length > 0 && e.fsm === 'HITSTUN') || (lv.lv >= 7 && e.ultReady)
  if (!busy && (eOpening || rescuingAlly) && adx < (ranged ? 9.5 : 4.5) && Math.random() < (rescuingAlly ? Math.max(0.5, lv.punish) : lv.punish)) {
    m.idle = 0
    m.think = Math.min(m.think, Math.round(35 + (1 - lv.punish) * 210))
  }

  // 決定出招（含 Lv.7+ 抓「恐慌連續翻滾」落點蓄力猛擊，以及對舉盾／貼身對手的抓取與方向投擲判斷）
  if (!busy && m.think <= 0) {
    // Lv.7～Lv.9 習慣追蹤器：偵測對手閃避劣化（連續閃避 >= 2 次）進入恐慌翻滾時，預判其翻滾終點蓄力下猛擊／橫猛擊直接抓破綻
    if (lv.lv >= 7 && grounded && !m.act && e.alive && e.fsm === 'DODGE' && (e.dodgeKind === 'roll' || e.dodgeKind === 'spot') && (e.dodgeStale ?? 0) >= 0.5 && Math.abs(dy) < 1.8) {
      const stale = e.dodgeStale ?? 0.5
      const rollDist = e.dodgeKind === 'roll' ? 2.8 * (1 - stale * 0.28) : 0
      const predX = e.pos[0] + e.dodgeDir[0] * rollDist
      const dPred = predX - x
      if (Math.abs(dPred) < 3.4) {
        const useDown = Math.abs(dPred) < 1.9 && !!getSkill(`${f.character}.dsmash`)
        const smashDir = sign(dPred) || f.facing[0]
        const hold = Math.min(360, Math.max(120, Math.round(e.dodgeMs * 0.65)))
        if (start({ btn: 'attack', taps: 1, holdMs: hold, x: useDown ? 0 : smashDir, y: useDown ? -1 : 0, t: 0, smash: true })) {
          mx = m.act!.x; my = m.act!.y
          return finish()
        }
      } else if (Math.abs(dPred) < 6.0) {
        mx = sign(dPred)
        return finish()
      }
    }
    if (grounded && !m.act && m.grabT === 0 && adx < 1.65 && Math.abs(dy) < 1.15 && lv.grab > 0) {
      const wantGrab = e.fsm === 'SHIELD' ? Math.random() < lv.grab : (lv.lv >= 5 && e.grounded && Math.random() < lv.grab * 0.16)
      if (wantGrab) {
        const toward = sign(dx) || f.facing[0]
        if (f.facing[0] !== toward) {
          mx = toward * 0.4 // 先轉身面向對手，下一幀直接抓
          return finish()
        }
        held.grab = true
        m.grabT = 1
        m.pummelsLeft = lv.lv >= 7 && e.damage >= 50 ? 2 : lv.lv >= 5 ? 1 : 0
        if (lv.lv >= 7) {
          if (Math.abs(x) > stage.half.x * 0.42) {
            m.throwDirX = sign(x) || f.facing[0]
            m.throwDirY = 0
          } else if (e.damage >= 105) {
            m.throwDirX = 0
            m.throwDirY = 1
          } else if (e.damage < 55) {
            m.throwDirX = 0
            m.throwDirY = -1
          } else {
            m.throwDirX = Math.random() < 0.65 ? -f.facing[0] : f.facing[0]
            m.throwDirY = 0
          }
        } else if (lv.lv >= 4 && e.damage >= 105) {
          m.throwDirX = 0
          m.throwDirY = 1
        } else {
          m.throwDirX = f.facing[0]
          m.throwDirY = 0
        }
        return finish()
      }
    }
    const specAct = lv.lv >= 3 || Math.random() < 0.35 ? charTactics(f, e) : null
    const chosen = specAct ?? pickAttack(f, e, lv)
    if (start(chosen)) {
      const a = m.act!
      if (a.aim && adx > 2.4) {
        m.rangedStreak++
        if (m.rangedStreak >= 2) {
          m.rangedStreak = 0
          m.repositionMs = rnd(580, 1100) // 連射 2 發後強制走位換點／跨島追擊，絕不原地互射！
        }
      } else {
        m.rangedStreak = 0
      }
      mx = a.x; my = a.y
    } else m.think = rnd(...lv.think)
    if (m.act) return finish()
    if (!eOpening && !rescuingAlly && Math.random() < lv.idle) m.idle = rnd(260, 680)
  }
  m.idle -= dtMs
  m.repositionMs = Math.max(0, m.repositionMs - dtMs)

  // 移動：近戰貼近、遠程保持靈活中距離；Lv.7+ 面對持有大招球的對手或強制換點期間轉為積極貼身／跨島移動
  const mainReach = getSkill(lo(f).attack) ? reachOf(getSkill(lo(f).attack)!) : 1.6
  const rushHolder = lv.lv >= 7 && e.ultReady && !e.skill?.def.requiresUlt
  let want = rushHolder ? 1.15 : m.repositionMs > 0 ? 2.1 : ranged ? 3.2 : clampN(mainReach * 0.75, 1.1, 2.6)
  let flankDir = 0
  if (allies.length && e.alive) {
    const sameSideAlly = allies.find((al) => Math.hypot(al.pos[0] - e.pos[0], al.pos[1] - e.pos[1]) < 4.2 && sign(al.pos[0] - e.pos[0]) === sign(x - e.pos[0]) && Math.abs(al.pos[0] - x) < 1.9)
    if (sameSideAlly) {
      if (ranged) {
        want += 1.15 // 遠程隊友：稍微退後半步在後排火力支援，不跟前排擠在一起
      } else if (adx < 3.4) {
        const otherSideX = e.pos[0] + sign(e.pos[0] - sameSideAlly.pos[0]) * 1.4
        if (Math.abs(otherSideX) < stage.half.x - 1.4 && hasGround(stage, otherSideX)) {
          flankDir = sign(otherSideX - x) // 近戰隊友：繞到敵人另一側形成左右夾擊！
        }
      }
    }
  }
  if (m.idle > 0 && m.repositionMs <= 0) mx = 0
  else if (flankDir !== 0) mx = flankDir
  else if (adx > want + 0.6 || Math.abs(dy) > 1.55) mx = sign(dx)
  else if (ranged && m.repositionMs <= 0 && adx < want - 1.4) mx = -sign(dx)
  else if (lv.lv >= 6 && adx < want - 0.35 && m.think > 60 && e.fsm !== 'HITSTUN') mx = -sign(dx) * 0.5
  else mx = 0

  // 危險區域、香蕉皮、即將引爆的定時炸彈與場地轟炸機關（gimmickRuntime.hazardState === 'warn'）規避：依等級的 hazard 權重決定迴避積極度與脫離速度
  const curStage = resolveStage(S.stageId, S.stageForm)
  const stageGm = curStage.gimmick
  const gimmickDanger = stageGm?.kind === 'hazard' && (
    (stageGm.mode === 'bomb' && gimmickRuntime.hazardState === 'warn' && Math.hypot(x - gimmickRuntime.hazardPos[0], y - gimmickRuntime.hazardPos[1]) < stageGm.radius + 0.9) ||
    (stageGm.mode === 'patrol' && gimmickRuntime.hazardState === 'active' && Math.hypot(x - gimmickRuntime.hazardPos[0], y - gimmickRuntime.hazardPos[1]) < stageGm.radius + 1.15)
  )
  const hazardZone = runtime.zones.find((z) => z.owner !== id && !isAlly(id, z.owner) && ((z.damagePerSec ?? 0) > 0 || z.peel) && Math.hypot(x - z.pos[0], y - z.pos[1]) < z.radius + 0.65)
  const tickingBomb = runtime.projectiles.find((p) => p.timedBomb && p.owner !== id && !isAlly(id, p.owner) && p.ttlMs < 1350 && Math.hypot(x - p.pos[0], y - p.pos[1]) < (p.explodeRadius || 2.2) + 0.95)
  if ((hazardZone || tickingBomb || gimmickDanger) && !busy) {
    const hzX = tickingBomb ? tickingBomb.pos[0] : gimmickDanger ? gimmickRuntime.hazardPos[0] : hazardZone!.pos[0]
    const escapeDir = sign(x - hzX) || -sign(dx) || homeDir
    if (hazardZone?.peel || gimmickDanger || (tickingBomb && tickingBomb.ttlMs < 480)) {
      if (grounded && m.jumpCd <= 0 && Math.random() < lv.hazard) { held.jump = true; m.jumpCd = 420 }
    }
    if (Math.abs(x + escapeDir * 1.5) < stage.half.x - 1.2 && hasGround(stage, x + escapeDir * 1.2)) {
      mx = escapeDir * clampN(0.45 + lv.hazard * 0.55, 0.35, 1.0)
    }
  }
  // 場地回血／充能補給機關（pickupReady）：受傷或缺乏能量且對手不在貼身範圍時，AI 會主動順路吃場地補給
  if (stageGm?.kind === 'pickup' && gimmickRuntime.pickupReady && !busy && !m.act && adx > 2.6 && lv.lv >= 4) {
    const gp = gimmickPosAt(curStage, stageGm, runtime.stageTime)
    const wantPickup = stageGm.mode === 'heal' ? f.damage >= 28 : f.energy < 75
    const pDist = Math.hypot(gp[0] - x, gp[1] - y)
    if (wantPickup && pDist < 6.5) {
      mx = Math.abs(gp[0] - x) > 0.35 ? sign(gp[0] - x) : mx
      if (gp[1] - y > 1.1 && Math.abs(gp[0] - x) < 2.8 && m.jumpCd <= 0 && (grounded || canSpendJump)) {
        held.jump = true
        m.jumpCd = 460
      }
    }
  }
  // 隨機走位：低等級較常發呆／亂晃，高等級幾乎專注於立回追擊與包圍
  m.wanderT -= dtMs
  if (m.wanderT <= 0) {
    m.wanderT = rnd(700, 1800)
    const stayNormal = 1 - lv.wander
    const r = Math.random()
    if (r < stayNormal) {
      m.wanderDir = 99
    } else {
      const sub = (r - stayNormal) / Math.max(0.01, lv.wander)
      m.wanderDir = sub < 0.35 ? 0 : sub < 0.6 ? sign(dx) : sub < 0.8 ? -sign(dx) : Math.random() < 0.5 ? -1 : 1
    }
  }
  if (m.wanderDir !== 99 && adx > 1.6 && !busy && m.idle <= 0) mx = m.wanderDir * 0.9
  if (grounded && m.jumpCd <= 0 && !busy && Math.random() < 0.006 + (lv.lv / 9) * 0.01) { held.jump = true; m.jumpCd = 600 } // 平常小跳走位
  // 拉羅德：場上有輪子時，輕推搖桿讓輪子朝對手追過去（輪子由方向鍵操控）
  if (f.character === 'raloud' && (wheelCounts[f.id] ?? 0) > 0 && !m.act) {
    if (mx === 0) mx = sign(dx) * 0.35
    my = clampN(dy / 4, -0.45, 0.45)
  }
  // 不要自己走下平台，遇到多島峽谷時主動起跳飛越或煞車停在崖邊
  const edgeX = Math.max(6, stage.half.x - 1.4) // 依場地實際寬度（以前寫死 8.2，寬地圖上電腦走到 8.2 就停住不敢靠近＝避戰）
  if (grounded && ((x > edgeX && mx > 0) || (x < -edgeX && mx < 0))) mx = 0
  if (grounded && !stage.walkOff && stage.gaps?.length && Math.abs(mx) > 0.15) {
    const aheadX = x + sign(mx) * 1.4
    if (Math.abs(aheadX) < stage.half.x && !hasGround(stage, aheadX)) {
      if (sign(dx) === sign(mx) && m.jumpCd <= 0) { held.jump = true; m.jumpCd = 450 }
      else mx = 0
    }
  }
  // 站在層板上、敵人在下方 → 積極穿層板下樓追擊（不再限制 adx < 3.5，避免站在層板上原地空射）
  if (grounded && y > 0.9 && e.alive && dy < -1.45 && m.dropT <= 0 && Math.random() < (m.repositionMs > 0 ? 0.18 : 0.02 + (lv.lv / 9) * 0.045)) m.dropT = 240
  if (m.dropT > 0) { my = -1; m.dropT -= dtMs }
  // 跳躍：敵人在上方 / 遠距離偶爾跳
  if (grounded && m.jumpCd <= 0 && !busy) {
    // 對手在上方：貼到正下方附近就依等級積極起跳追上平台
    const chaseJumpProb = 0.05 + (lv.lv / 9) * 0.14
    if ((dy > 1.0 && adx < 3.6 && Math.random() < chaseJumpProb) || (adx > 3.5 && Math.abs(mx) > 0.3 && Math.random() < 0.014) || (adx > 5 && Math.random() < 0.01)) { held.jump = true; m.jumpCd = 650 }
  }
  // 空中：對手在更高處、或飛越峽谷快墜落時使用二段跳
  if (!grounded && overGap && y < 1.2 && f.vel[1] < 0 && f.jumpsLeft > 0 && m.jumpCd <= 0) {
    held.jump = true; m.jumpCd = 420
  } else if (!grounded && !busy && canSpendJump && dy > 1.8 && adx < 3.5 && f.vel[1] < 1 && m.jumpCd <= 0 && Math.random() < 0.04 + (lv.lv / 9) * 0.08) {
    held.jump = true; m.jumpCd = 500
  }
  // 我在層板上、對手在下方且距離遠：往邊緣走下去追（以前只會原地等）
  if (grounded && y > 0.9 && dy < -1.8 && adx > 3.5 && !busy) mx = sign(dx)
  // 空中：敵人在下方且接近時用下攻擊的機會由 pickAttack 處理
  return finish()
}
