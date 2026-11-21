import { CHARACTERS } from './characters'
import { groundSegments, hasGround, resolveStage } from './stages'
import { AIR_UP_USES } from './constants'
import type { InputFrame } from './input'
import { runtime } from './runtime'
import { getSkill } from './skills'
import { magicCanUse } from './magicHp'
import { getMechanic } from './mechanics'
import { getAmmo, ammoAllows } from './ammo'
import { COUNTER_CHARS } from './skills/counterSkills'
import { MAX_WHEELS, nishiki, wheelCounts, raidenEye, raidenBlade, chessForm, tetoPear } from './tortleBridge'
import { akaReady, featherPos } from './skills/animeGachaSkills'
import { zouLast } from './skills/hakuriSkills'
import { getSteveBlocks, getSteveInv } from './skills/steveBlocks'
import { getActiveFighterIds, isAlly, useGameStore } from './store'
import { ALL_FIGHTER_IDS, type Btn, type FighterId, type FighterState, type SkillDef, type SkillSlot } from './types'

/**
 * 電腦玩家：每幀產生一份和真人手把/鍵盤完全相同格式的 InputFrame，
 * 所以招式、狀態機、冷卻、能量等規則和真人一模一樣，沒有任何作弊。
 *
 * 難度 1~3：反應時間、防禦機率、回場技巧不同。
 */
const BTNS: Btn[] = ['jump', 'attack', 'skill1', 'skill2', 'ult', 'shield']
const noBtns = (): Record<Btn, boolean> => ({ jump: false, attack: false, skill1: false, skill2: false, ult: false, shield: false, grab: false })
const rnd = (a: number, b: number) => a + Math.random() * (b - a)
const sign = (n: number) => (n > 0 ? 1 : n < 0 ? -1 : 0)

interface Act { aim?: boolean; btn: Btn; taps: number; holdMs: number; x: number; y: number; t: number; smash?: boolean }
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
}
const fresh = (): Mem => ({ prev: noBtns(), think: 400, act: null, shield: 0, jumpCd: 0, ledgeT: 0, ledgeWait: 500, ledgeChoice: 0, enemyAtkSeen: false, idle: 0, strafe: 0, ballT: 0, ballIgnore: 0, shieldTotal: 0, dodge: 'none', rollDir: 0, dropT: 0, lastX: 0, stuckT: 0, stillT: 0, stillX: 0, stillY: 0, unstick: 0, unstickDir: 0, unstickN: 0, wanderT: 0, wanderDir: 0 })
const mem = Object.fromEntries(ALL_FIGHTER_IDS.map((id) => [id, fresh()])) as Record<FighterId, Mem>
export function resetCpu(id: FighterId) { mem[id] = fresh() }

function levelParams(rawLv: number) {
  const n = Math.max(1, Math.min(9, rawLv || 5))
  const t = (n - 1) / 8 // 0 (Lv.1) -> 1 (Lv.9)
  return {
    think: [Math.round(580 - t * 525), Math.round(980 - t * 865)] as [number, number],
    block: 0.08 + t * 0.8,
    recover: Math.min(1, 0.35 + t * 0.72),
    idle: Math.max(0, 0.44 * (1 - t)),
  }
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

// 上＋特招（常是瞬移／上升）在地面連續亂放會卡住（例如對手站在頭上的平台）：每個 CPU 隔一陣子才允許再選一次
const lastUpPick: Record<string, number> = {}
const NEW_PARTNER_AI = new Set<string>(['tomori', 'anon', 'rana', 'soyo', 'taki', 'uika', 'mutsumi', 'umiri', 'nyamu', 'sakiko', 'wheelchair', 'segway', 'dad', 'shopper', 'rayman', 'minion'])
function pickAttack(f: FighterState, e: FighterState): Act | null {
  const dx = e.pos[0] - f.pos[0], adx = Math.abs(dx), dy = e.pos[1] - f.pos[1]
  const toward = sign(dx) || f.facing[0]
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
      else if (dir === 'up') { ok = adx < 1.8 && dy > 0.2 && dy < 3.2 && (f.grounded ? dy < 2.2 : true) && performance.now() - (lastUpPick[f.id] ?? -1e9) > 4000; w *= 2.5 }
      else { ok = adx < 2.2 && dy < 0.9 && dy > -2.5; w *= 0.8 }
      if (def.charge && adx > 7) ok = false
      // 遠程／瞄準型招式：距離放寬（可朝任意方向瞄準），太近反而不好用
      if (isAimed(def) && !def.hitbox?.manual && adx < 9 && Math.abs(dy) < 5 && dir !== 'up' && dir !== 'down') ok = adx > (dir === 'n' ? 1.2 : 0.9)
      if (def.pinMs || def.applyStatus || def.heavyMs) w *= 1.35 // 控場招式優先
      if (def.damage <= 0 && !def.pinMs && !def.applyStatus && !def.heavyMs && !def.projectile) w *= 0.5 // 純輔助／位移招，少用
      w *= skillSense(def.id)
      if (ok) cands.push({ slot, dir, def, w })
    }
  }
  // 蓄力重擊（普攻+特招同按）：敵人較近時偶爾使用
  if (adx < 2.4 && Math.abs(dy) < 1.4 && Math.random() < 0.12) {
    const d = defFor(f, 'smash', 'side')
    if (d) return { btn: 'attack', taps: 1, holdMs: rnd(150, 900), x: toward, y: 0, t: 0, smash: true }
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
    holdMs: pick.slot === 'skill2' ? 520 : pick.def.charge ? pick.def.charge.maxMs * rnd(0.25, 1) : 0,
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
  // 笛絲卡菈絲：綱龍（可操控）中遠距離；象鐘從天砸下罩人、籠龜往下丟關住腳下的人；Iskandar 模式中用長按特招放「射落・十字星孔」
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
  // 漣伯理：下＋特招＝使用手上的武器（亞空間取物）。電腦依武器種類在合適距離常用；淵天／刳雲／飛宗會直接換成對應角色的招式，交給一般選招
  if (id === 'hakuri') {
    const w = zouLast[f.id]?.name
    const dn = ok('skill1', 'down')
    if (dn && w && w !== '淵天' && w !== '刳雲' && w !== '飛宗' && adx > 1.2 && adx < (w === '勾罪' ? 12 : 8) && Math.abs(dy) < 3 && Math.random() < 0.75) return mk('down', 0, true)
    if (dn && !w && adx > 1.2 && adx < 7 && Math.abs(dy) < 2.5 && Math.random() < 0.45) return mk('down', 0, true)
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
  return null
}

export function cpuInput(id: FighterId, dt: number): InputFrame {
  const S = useGameStore.getState()
  const f = S.fighters[id]
  const others = getActiveFighterIds().filter((oid) => !isAlly(id, oid)).map((oid) => S.fighters[oid])
  const living = others.filter((o) => o.alive)
  const pool = living.length ? living : others
  let e = pool[0] ?? S.fighters.p1
  let bestD = Infinity
  // 團隊模式：隊友（還活著的）；選目標時會考慮「集火」「救援」，沒事做時會靠回隊友身邊
  const allies = S.teamMode ? getActiveFighterIds().filter((a) => a !== id && isAlly(id, a)).map((a) => S.fighters[a]).filter((a) => a.alive) : []
  for (const o of pool) {
    const d = Math.hypot(o.pos[0] - f.pos[0], o.pos[1] - f.pos[1])
    let score = d
    if (allies.length) {
      for (const al of allies) {
        const da = Math.hypot(o.pos[0] - al.pos[0], o.pos[1] - al.pos[1])
        if (da < 5) score -= (5 - da) * 0.7 // 隊友正在打的敵人：一起圍（集火）
        if (da < 4 && (o.fsm === 'ATTACK_STARTUP' || o.fsm === 'ATTACK_ACTIVE')) score -= 3 // 敵人正在打隊友：優先去救
        if (da < 4 && al.damage > 90) score -= 1.5 // 隊友快撐不住了：幫忙擋
      }
      score -= Math.min(o.damage, 160) / 160 * 3 // 傷害高的敵人容易擊飛：優先收掉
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
  const st = useGameStore.getState()
  const stage = resolveStage(st.stageId, st.stageForm)
  const segs = groundSegments(stage)
  let safeX = 0, safeDist = 1e9
  for (const sg of segs) {
    const cx = Math.min(sg.x1 - 1.1, Math.max(sg.x0 + 1.1, x))
    const d = Math.abs(cx - x)
    if (d < safeDist) { safeDist = d; safeX = cx }
  }
  const overGap = !stage.walkOff && Math.abs(x) < stage.half.x && !hasGround(stage, x)
  const homeDir = (overGap || Math.abs(x) > stage.half.x - 0.6) ? (sign(safeX - x) || -sign(x)) : -sign(x) // 朝最近的安全島嶼中心

  // 回場資源盤點：還剩幾次跳躍、上特招能不能用。沒有資源回場就不要冒險飛出邊界（以前電腦會把跳躍浪費掉，然後自己摔下去）
  const upDef0 = defFor(f, 'skill1', 'up')
  const upReady = !!upDef0 && usable(f, upDef0)
  const edgeZone = Math.abs(x) > stage.half.x - 2.6 || y < -0.3 || overGap // 邊緣／場外：這裡花掉跳躍可能就回不來
  const canSpendJump = f.jumpsLeft > 1 || (f.jumpsLeft > 0 && (!edgeZone || upReady)) // 至少替回場留一次跳躍（或上特招）
  const noRecovery = !grounded && f.jumpsLeft <= 0 && !upReady // 已經沒有任何回場手段
  // 沒有回場手段時，不要再往場外飄
  edgeGuard = () => { if (!grounded && Math.abs(x) > stage.half.x - 1.2 && sign(mx) === sign(x) && (noRecovery || f.jumpsLeft <= 1 && !upReady)) mx = -sign(x) * 0.8 }

  // ---- 0. 鉤索回場技能（Nona／笛絲卡菈絲／伊奇）：勾住場邊後按一下跳躍，把自己拉去抓邊
  {
    const sc = f.skill?.scratch as { hooked?: boolean; reeled?: boolean } | undefined
    if (sc?.hooked && !sc.reeled) {
      held.jump = true
      mx = x > 0 ? -0.2 : 0.2
      return finish()
    }
  }
  // ---- 1. 抓邊：停一下再選擇動作
  if (f.fsm === 'LEDGE') {
    if (m.ledgeT === 0) { m.ledgeWait = rnd(350, 1100); m.ledgeChoice = Math.random() }
    m.ledgeT += dtMs
    if (m.ledgeT > m.ledgeWait) {
      if (m.ledgeChoice < 0.4) held.jump = true
      else if (m.ledgeChoice < 0.75) mx = homeDir
      else held.attack = true
    }
    return finish()
  }
  m.ledgeT = 0

  // ---- 2. 執行中的出招（含蓄力長按、連點）
  if (m.act && !busy && !grounded && (y < -0.8 || Math.abs(x) > stage.half.x - 0.3) && !(m.act.btn === 'skill1' && m.act.y === 1)) m.act = null // 掉到場外：放棄還沒出手的進攻，專心回場
  if (m.act) {
    const a = m.act
    a.t += dtMs
    const period = 170
    if (a.smash) { // 同按普攻+特招（按住蓄力）
      const dur = 120 + a.holdMs
      held.attack = a.t < dur; held.skill1 = a.t < dur
      mx = a.x
      if (a.t >= dur + 80) { m.act = null; m.think = rnd(...(lv.think as unknown as [number, number])) }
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
      if (a.t >= total) { m.act = null; m.think = rnd(...(lv.think as unknown as [number, number])) }
    }
    return finish()
  }
  if (f.fsm === 'HITSTUN') { mx = homeDir * (Math.abs(x) > 6 ? 1 : 0); return finish() } // 受擊時往場內修正方向

  const start = (a: Act | null) => { if (a) m.act = a; return !!a }

  // ---- 3. 場外／峽谷上方回場
  const offstage = Math.abs(x) > (stage.half.x - 0.4) || (overGap && y < 0.25) || y < -0.4
  if (offstage && !busy) {
    mx = homeDir
    // 座村：場內有黑羽 → 直接換位回場（比上特招穩）
    const fp = f.character === 'samura' ? featherPos(f.id) : null
    const swap = fp ? defFor(f, 'skill1', 'down') : undefined
    if (fp && swap && usable(f, swap) && Math.abs(fp[0]) < stage.half.x - 1.5 && fp[1] > -0.5 && y < -0.6 && !m.act) start({ btn: 'skill1', taps: 1, holdMs: 0, x: 0.01, y: -1, t: 0 })
    // Steve：被打到場外時，在空中放方塊當墊腳石（放完會往上彈一下、落在方塊上再走回場內）
    if (f.character === 'steve' && !m.act && y < -0.3 && y > -2.2 && f.vel[1] <= 1.5 && getSteveInv(f.id).count > 0 && Math.abs(x) < stage.half.x + 3) {
      const feet = y - 0.95
      const hasStone = getSteveBlocks().some((b) => Math.abs(b.x - x) < 0.8 && b.y + 0.5 >= feet - 1.2 && b.y + 0.5 <= feet + 0.2)
      if (!hasStone && defFor(f, 'skill1', 'n') && usable(f, defFor(f, 'skill1', 'n')!)) {
        start({ btn: 'skill1', taps: 1, holdMs: 0, t: 0, x: 0, y: 0 })
        mx = homeDir
        return finish()
      }
    }
    const falling = f.vel[1] < 0
    // 習慣先用上特招回場（不要把跳躍浪費在空中亂跳）：掉到平台高度以下、上特招可用就優先放；
    // 上特招不能用（冷卻中／空中次數用完）時才靠跳躍撐一下
    const up = defFor(f, 'skill1', 'up')
    const upOk = !!up && usable(f, up)
    if (y < -0.7 && upOk && !m.act && Math.random() < Math.min(1, lv.recover + 0.35)) {
      start({ btn: 'skill1', taps: 1, holdMs: 0, x: homeDir * 0.55, y: 1, t: 0 })
    } else if (falling && f.jumpsLeft > 0 && y < -0.6 && m.jumpCd <= 0 && (!upOk || y < -2.6)) { held.jump = true; m.jumpCd = 450 }
    if (m.act) mx = homeDir
    return finish()
  }

  // ---- 3.5 空中隕石扣殺（空中普攻＋按住下）：在滯空對手的正上方往下打，打中會把人往下砸（對手滯空時特別好用）
  if (!grounded && !busy && e.alive && !m.act && f.skill == null) {
    const below = -dy // 對手在我下方多少
    const eAir = !e.grounded && e.pos[1] > 0.6
    if (below > 0.9 && below < 5.5 && eAir && y > 1.8 && Math.abs(x) < stage.half.x - 1.2) {
      if (adx < 1.25 && Math.random() < 0.55 + lv.block * 0.4) {
        start({ btn: 'attack', taps: 1, holdMs: 0, t: 0, x: 0, y: -1 })
        return finish()
      }
      if (adx < 6) { mx = adx > 0.5 ? sign(dx) : 0; return finish() } // 在空中微調位置，移到對手正上方
    }
  }
  // ---- 3.9 團隊模式：離隊友太遠、又沒有近身敵人時，靠回隊友身邊（不要各打各的被各個擊破）
  if (allies.length && grounded && !busy && !m.act && adx > 6) {
    let ax = 0, nearest = 1e9
    for (const al of allies) { ax += al.pos[0]; nearest = Math.min(nearest, Math.abs(al.pos[0] - x)) }
    ax /= allies.length
    if (nearest > 7 && Math.abs(ax) < stage.half.x - 1.5) { mx = sign(ax - x) * 0.8; return finish() }
  }
  // ---- 4. 站穩時的行動
  // Steve 封邊：對手在場外要回來抓邊時，站到邊上面朝外放方塊把邊緣擋起來（抓不到邊）
  if (f.character === 'steve' && e.alive && !busy && grounded && !m.act && getSteveInv(f.id).count > 0) {
    const eoff = Math.abs(e.pos[0]) > stage.half.x - 0.2 && e.pos[1] < 1.5 && e.pos[1] > -7
    const eside = sign(e.pos[0]) || 1
    const ledgeHasBlock = getSteveBlocks().some((b) => Math.abs(b.x - eside * stage.ledgeX) <= 1.5 && b.y > -1.6 && b.y < 1.2)
    const place = defFor(f, 'skill1', 'n')
    if (eoff && !ledgeHasBlock && place && usable(f, place)) {
      const gx = eside * (stage.half.x - 1.5)
      if (Math.abs(x - gx) > 0.7) { mx = sign(gx - x); return finish() }
      if (f.facing[0] !== eside) { mx = eside * 0.1; return finish() }
      start({ btn: 'skill1', taps: 1, holdMs: 0, t: 0, x: 0, y: 0 })
      return finish()
    }
  }
  // 守邊（edge guard）：對手掉到場外／正在回場時，站到場邊守著，進入攻擊範圍就用招式或普攻把他打回去
  if (e.alive && !busy && grounded && (S.cpu[id] || 5) >= 3) {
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
      if (adx < 3.6 && dy > -3.2 && dy < 2.8 && m.think <= 0) {
        const sd = ok('skill1', 'side')
        if (sd && Math.random() < 0.45) { start(mk('side', 0, true)); return finish() }
        const dn = ok('skill1', 'n')
        if (dn && ranged && Math.random() < 0.4) { start(mk('n', 0, true)); return finish() }
        start({ btn: 'attack', taps: 1, holdMs: 0, t: 0, x: sign(dx) * 0.6, y: 0 })
        return finish()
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
  // 大招：持有資格且敵人在附近 → 按特招直接開
  if (f.ultReady && !busy && adx < 6 && Math.abs(dy) < 3 && m.think <= 0) {
    held.skill1 = true
    m.think = rnd(200, 400)
    return finish()
  }
  // 有大招卻離對手太遠：主動找對手、靠近到有效範圍再放（不要抱著大招亂晃）
  if (f.ultReady && !busy && e.alive && (adx >= 6 || Math.abs(dy) >= 3)) {
    mx = adx > 2.5 ? sign(dx) : 0
    if (m.jumpCd <= 0 && dy > 2.2 && grounded) { held.jump = true; m.jumpCd = 600 }
    else if (m.jumpCd <= 0 && dy > 2.4 && !grounded && canSpendJump && f.vel[1] < 1) { held.jump = true; m.jumpCd = 450 }
    return finish()
  }
  // 大招球：只追在場地內且構得到的球（禁止追出場外），單次最多追 7 秒，放棄後 3 秒內不再追
  const ball = runtime.ball
  const ballInBounds = !!ball && Math.abs(ball.pos[0]) <= stage.half.x - 0.8 && ball.pos[1] >= 0 && ball.pos[1] < 9
  const chaseBall = ballInBounds && m.ballIgnore <= 0 && (adx > 2.2 || !e.alive)
  if (chaseBall && ball && !busy) {
    m.ballT += dtMs
    if (m.ballT > 7000) { m.ballIgnore = 3000; m.ballT = 0; return finish() }
    const bdx = ball.pos[0] - x, bdy = ball.pos[1] - y
    const atEdge = Math.abs(x) >= stage.half.x - 0.9 && sign(bdx) === sign(x)
    mx = atEdge ? 0 : Math.abs(bdx) > 1.2 ? sign(bdx) : 0
    if (m.jumpCd <= 0 && Math.abs(bdx) < 2.5) {
      if (grounded && bdy > 1.2) { held.jump = true; m.jumpCd = 600 }
      else if (!grounded && canSpendJump && bdy > 2.0 && f.vel[1] < 1) { held.jump = true; m.jumpCd = 400 }
    }
    if (m.think <= 0 && Math.abs(bdx) < 2.8 && Math.abs(bdy) < 3.4) {
      if (bdy > 0.8 && Math.abs(bdx) < 1.6) start({ btn: 'attack', taps: 1, holdMs: 0, x: 0.01, y: 1, t: 0 })
      else start({ btn: 'attack', taps: 1, holdMs: 0, x: sign(bdx), y: 0, t: 0 })
      m.think = 150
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

  // 防禦：看到對手出招時一次性擲骰
  const eAtk = e.fsm === 'ATTACK_STARTUP' || e.fsm === 'ATTACK_ACTIVE'
  if (eAtk && !m.enemyAtkSeen) {
    m.enemyAtkSeen = true
    const ctr = (f.character === 'chihiro' || f.character === 'samura') ? defFor(f, 'skill2', 'n') : undefined
    if (ctr && usable(f, ctr) && grounded && !busy && adx < 2.8 && Math.random() < 0.3 + lv.block * 0.5) {
      start({ btn: 'skill1', taps: 1, holdMs: 520, x: 0, y: 0, t: 0 }) // 赤／感知：吸收反擊架勢
      return finish()
    } else if (grounded && !busy && adx < 2.6 && Math.random() < lv.block) {
      m.shield = m.shieldTotal = rnd(280, 520)
      const r = Math.random() // 一半防禦、一半閃避（翻滾 / 原地）
      m.dodge = r < 0.5 ? 'none' : r < 0.8 ? 'roll' : 'spot'
      m.rollDir = Math.random() < 0.7 ? -sign(dx) : sign(dx) // 多數往後滾，偶爾穿過對手
    } else if (!grounded && !busy && !f.airDodgeUsed && adx < 3 && Math.random() < lv.block * 0.5) {
      held.shield = true // 空中閃避
      mx = Math.abs(x) > 6 ? homeDir : 0
      return finish()
    }
  }
  if (!eAtk) m.enemyAtkSeen = false
  if (m.shield > 0 && grounded && !busy) {
    held.shield = true
    if (m.shieldTotal - m.shield > 110) { // 先舉盾再推方向 → 翻滾 / 原地閃避
      if (m.dodge === 'roll') mx = m.rollDir
      else if (m.dodge === 'spot') my = -1
    }
    return finish()
  }

  // 決定出招
  if (!busy && m.think <= 0) {
    if (start(charTactics(f, e) ?? pickAttack(f, e))) {
      const a = m.act!
      mx = a.x; my = a.y
    } else m.think = rnd(...(lv.think as unknown as [number, number]))
    if (m.act) return finish()
    if (Math.random() < lv.idle) m.idle = rnd(300, 800)
  }
  m.idle -= dtMs

  // 移動：近戰貼近、遠程保持距離
  const mainReach = getSkill(lo(f).attack) ? reachOf(getSkill(lo(f).attack)!) : 1.6
  const want = ranged ? 4.5 : clampN(mainReach * 0.75, 1.1, 2.6)
  if (m.idle > 0) mx = 0
  else if (adx > want + 0.6) mx = sign(dx)
  else if (ranged && adx < want - 1.6) mx = -sign(dx)
  else mx = 0
  // 隨機走位：每 0.7~1.8 秒重抽一次「走位意圖」——停一下／逼近／後退／亂走，再偶爾原地小跳，不要像機器人一直直線追著打
  m.wanderT -= dtMs
  if (m.wanderT <= 0) {
    m.wanderT = rnd(700, 1800)
    const r = Math.random()
    m.wanderDir = r < 0.45 ? 0 : r < 0.6 ? sign(dx) : r < 0.78 ? -sign(dx) : Math.random() < 0.5 ? -1 : 1
    if (r < 0.45) m.wanderDir = 99 // 99 = 沒有特別意圖，維持原本移動
  }
  if (m.wanderDir !== 99 && adx > 1.6 && !busy && m.idle <= 0) mx = m.wanderDir * 0.9
  if (grounded && m.jumpCd <= 0 && !busy && Math.random() < 0.011) { held.jump = true; m.jumpCd = 600 } // 平常也會小跳走位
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
  // 站在層板上、敵人在下方 → 偶爾向下穿過去
  if (grounded && y > 0.9 && e.alive && dy < -1.6 && adx < 3.5 && m.dropT <= 0 && Math.random() < 0.02) m.dropT = 220
  if (m.dropT > 0) { my = -1; m.dropT -= dtMs }
  // 跳躍：敵人在上方 / 遠距離偶爾跳
  if (grounded && m.jumpCd <= 0 && !busy) {
    // 對手在上方：貼到正下方附近就跳（以前只有 1.2% 機率，常常站著不上去）
    if ((dy > 1.0 && adx < 3.6 && Math.random() < 0.13) || (adx > 3.5 && Math.abs(mx) > 0.3 && Math.random() < 0.014) || (adx > 5 && Math.random() < 0.01)) { held.jump = true; m.jumpCd = 650 }
  }
  // 空中：對手在更高處、或飛越峽谷快墜落時使用二段跳
  if (!grounded && overGap && y < 1.2 && f.vel[1] < 0 && f.jumpsLeft > 0 && m.jumpCd <= 0) {
    held.jump = true; m.jumpCd = 420
  } else if (!grounded && !busy && canSpendJump && dy > 1.8 && adx < 3.5 && f.vel[1] < 1 && m.jumpCd <= 0 && Math.random() < 0.08) {
    held.jump = true; m.jumpCd = 500
  }
  // 我在層板上、對手在下方且距離遠：往邊緣走下去追（以前只會原地等）
  if (grounded && y > 0.9 && dy < -1.8 && adx > 3.5 && !busy) mx = sign(dx)
  // 空中：敵人在下方且接近時用下攻擊的機會由 pickAttack 處理
  return finish()
}
