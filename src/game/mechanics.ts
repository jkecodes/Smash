import { addFx } from './runtime'
import { useGameStore } from './store'
import { ALL_FIGHTER_IDS, type CharacterId, type FighterId, type FighterState } from './types'
import { nishiki, samRequest } from './tortleBridge'
import { benPotion } from './benPotion'

export type MechanicKind = 'limit' | 'awaken' | 'aura' | 'ko' | 'mana'

export interface MechanicState {
  kind: MechanicKind
  label: string
  color: string
  /** 0..100 */
  gauge: number
  /** 覺醒剩餘秒數（僅 awaken 使用） */
  activeMs: number
  /** 黛絲卡菈思：魔力滿時施放特招 → 這一招要召喚 Iskandar */
  callReady?: boolean
}

const CHAR_MECHANIC: Partial<Record<CharacterId, { kind: MechanicKind; label: string; color: string }>> = {
  chihiro: { kind: 'limit', label: '錦', color: '#ef4444' },
  deku: { kind: 'limit', label: 'OFA 100%', color: '#22c55e' },
  gojo: { kind: 'awaken', label: '六眼覺醒', color: '#a855f7' },
  miyabi: { kind: 'limit', label: '落霜', color: '#22d3ee' },
  ryu: { kind: 'aura', label: '波導背水', color: '#38bdf8' },
  rover: { kind: 'aura', label: '共鳴波導', color: '#facc15' },
  kong: { kind: 'ko', label: 'K.O. 重拳', color: '#f97316' },
  spe: { kind: 'ko', label: '末腳爆衝', color: '#c084fc' },
  ichi: { kind: 'mana', label: '魔力共鳴', color: '#38bdf8' },
  nona: { kind: 'mana', label: '魔絲充盈', color: '#e879f9' },
  marisa: { kind: 'mana', label: '八卦爐魔力', color: '#fde047' },
  seija: { kind: 'limit', label: '逆轉極限', color: '#e11d48' },
  youmu: { kind: 'limit', label: '半靈人鬼極限', color: '#34d399' },
  firefly: { kind: 'awaken', label: '薩姆', color: '#f97316' },
  ellen: { kind: 'limit', label: '急凍剪刃充能', color: '#38bdf8' },
  jinhsi: { kind: 'limit', label: '韶光歲主共鳴', color: '#fde047' },
  suzuka: { kind: 'ko', label: '異次元大逃げ', color: '#22c55e' },
  creeper: { kind: 'ko', label: '高壓苦力怕', color: '#4ade80' },
  josuke: { kind: 'ko', label: '髮型暴怒重拳', color: '#ec4899' },
  samura: { kind: 'awaken', label: '飛宗「雀」覺醒', color: '#f59e0b' },
  reimu: { kind: 'mana', label: '靈力夢想封印', color: '#ef4444' },
  hakuri: { kind: 'limit', label: '藏', color: '#38bdf8' },
  sukuna: { kind: 'awaken', label: '伏魔御廚子覺醒', color: '#ef4444' },
  bakugo: { kind: 'ko', label: '爆破汗液臨界', color: '#fb923c' },
  desscaras: { kind: 'mana', label: '深淵魔女魔力', color: '#a855f7' },
  sojo: { kind: 'limit', label: '刳雲「鳴」過載', color: '#38bdf8' },
  duo: { kind: 'ko', label: '連勝中斷狂怒', color: '#58cc02' },
  acheron: { kind: 'limit', label: '殘夢', color: '#e11d48' },
}

export function getMechanicDef(charId: CharacterId) {
  return CHAR_MECHANIC[charId] ?? null
}

const states: Record<FighterId, MechanicState | null> = Object.fromEntries(
  ALL_FIGHTER_IDS.map((id) => [id, null])
) as any

export function resetMechanics() {
  for (const k of Object.keys(benPotion)) delete benPotion[k]
  const sel = useGameStore.getState().selection
  for (const id of ALL_FIGHTER_IDS) {
    const def = getMechanicDef(sel[id])
    states[id] = def ? { kind: def.kind, label: def.label, color: def.color, gauge: 0, activeMs: 0 } : null
  }
}

/** 被擊倒時：該玩家的專屬充能條歸零（覺醒狀態也一併結束） */
export function resetMechanic(id: FighterId) {
  const m = states[id]
  if (m) { m.gauge = 0; m.activeMs = 0 }
}

export const MECHANIC_GUIDE: Record<MechanicKind, { title: string; desc: string }> = {
  limit: {
    title: '極限充能條（Limit）',
    desc: '攻擊命中或被打中時累積充能；集滿 100% 後，下一次施放「特招」將消耗極限條，大幅提升該招式的威力與擊飛力！',
  },
  awaken: {
    title: '覺醒充能條（Awaken）',
    desc: '輸出或受擊累積覺醒值，集滿 100% 即自動進入覺醒狀態：全身燃起氣場、判定範圍擴大 1.35 倍、特招追加貫穿覺醒波（座村更會長出烏鴉翅膀自由飛行＋回血）。',
  },
  ko: {
    title: 'K.O. 必殺拳充能條（K.O.）',
    desc: '出手命中或被打中時累積，滿 100% 進入一擊必殺準備狀態，下一次攻擊或特招會附加超高擊飛力將對手轟出場外！',
  },
  aura: {
    title: '波導背水條（Aura）',
    desc: '隨自身累積的 % 同步提升！自身 % 越高、波導條越滿，全招式威力與擊飛力越強（絕地反殺機制）。',
  },
  mana: {
    title: '魔力充能條（Mana）',
    desc: '隨時間自動恢復魔力；當魔力高於 75% 時施放特招會消耗魔力並獲得額外威力與擊飛加成。',
  },
}

export function getMechanic(id: FighterId): MechanicState | null {
  return states[id]
}

export const ISKANDAR_MIN = 20
/** Iskandar 魔力累積：時間自然回復（每秒）與命中累積倍率，符合深淵魔女全知全能設定 */
const ISK_REGEN = 3.2
/** Iskandar 出手消耗魔力 */
export function drainIskandar(id: FighterId, amt: number) {
  const m = states[id]
  if (m && m.activeMs > 0) m.gauge = Math.max(0, m.gauge - amt)
}
/** 覺醒持續時間：流螢的薩姆形態比較久 */
export const awakenMs = (c: CharacterId) => (c === 'firefly' ? 12000 : 6500)
const prevSam: Record<string, boolean> = {}
let auraFxTimer = 0
export function stepMechanics(dt: number, fighters: Record<FighterId, FighterState>) {
  const dtMs = dt * 1000
  auraFxTimer -= dtMs
  const emitSpark = auraFxTimer <= 0
  if (emitSpark) auraFxTimer = 420
  for (const id of ALL_FIGHTER_IDS) {
    const m = states[id]
    const f = fighters[id]
    if (!m || !f) continue
    if (f.character === 'chihiro' && m.kind === 'limit') {
      // 千礦：極限條集滿 100% → 自動開啟「錦」（三色金魚披風）6.5 秒，期間條會隨時間倒數；結束後重新累積
      if ((nishiki[id] ?? 0) > 0) m.gauge = Math.max(0, Math.round(((nishiki[id] ?? 0) / 6500) * 100))
      else if (f.alive && m.gauge >= 100) {
        m.gauge = 100
        nishiki[id] = 6500
        addFx({ kind: 'ring', pos: [...f.pos], color: '#facc15', ttl: 520, radius: 2.6, plane: 'vertical' })
        addFx({ kind: 'ring', pos: [...f.pos], color: '#38bdf8', ttl: 520, radius: 1.8 })
      }
    }
    if (f.character === 'firefly' && m.kind === 'awaken') {
      if (samRequest[id]) { samRequest[id] = false; if (f.alive) { m.gauge = 100; m.activeMs = awakenMs('firefly') } }
      const on = m.activeMs > 0
      if (on !== !!prevSam[id]) { // 形態切換特效
        prevSam[id] = on
        addFx({ kind: 'ring', pos: [...f.pos], color: on ? '#f97316' : '#4ade80', ttl: 520, radius: 2.8, plane: 'vertical' })
        addFx({ kind: 'burst', pos: [...f.pos], color: on ? '#fdba74' : '#bbf7d0', ttl: 600, count: 26, speed: 8, size: 0.18 })
        addFx({ kind: 'text', pos: [f.pos[0], f.pos[1] + 1.5, 0], color: on ? '#fb923c' : '#86efac', ttl: 1100, text: on ? '薩姆' : '流螢' })
      }
    }
    if (m.kind === 'aura') {
      m.gauge = Math.min(100, Math.round((f.damage / 150) * 100))
    } else if (m.kind === 'mana' && f.character === 'desscaras') {
      // Iskandar 模式：魔力滿 100 → 現身；魔力只會因 Iskandar 出手而下降，掉到 20 以下就消失，要重新等魔力滿
      if (m.activeMs > 0) {
        if (m.gauge <= ISKANDAR_MIN) m.activeMs = 0
      } else {
        m.gauge = Math.min(100, m.gauge + dt * ISK_REGEN)
        if (f.alive && m.gauge >= 99.5) { m.gauge = 100; m.activeMs = 1; m.callReady = true } // 畫面顯示 100%（四捨五入）就直接叫出
      }
    } else if (m.kind === 'mana') {
      m.gauge = Math.min(100, m.gauge + dt * 5)
    } else if (m.kind === 'awaken' && m.activeMs > 0) {
      m.activeMs = Math.max(0, m.activeMs - dtMs)
      m.gauge = Math.round((m.activeMs / awakenMs(f.character)) * 100)
    }
    const ready =
      f.alive &&
      ((m.kind === 'awaken' && m.activeMs > 0) ||
        (m.kind === 'mana' && (m.gauge >= 75 || m.activeMs > 0)) ||
        ((m.kind === 'limit' || m.kind === 'ko' || m.kind === 'aura') && m.gauge >= 100))
    if (emitSpark && ready) {
      addFx({ kind: 'burst', pos: [f.pos[0], f.pos[1], 0], color: m.color, ttl: 260, count: 4, speed: 2.8, size: 0.1 })
    }
  }
}

/** 覺醒條：需集滿 100% 才會覺醒（原本 50%）。造成傷害／承受傷害的充能倍率 */
const AWAKEN_GAIN_DEAL = 1.2
const AWAKEN_GAIN_TAKEN = 1.7

export function onMechanicHit(att: FighterState, tgt: FighterState, dmg: number) {
  const ma = states[att.id]
  if (ma) {
    if (ma.kind === 'limit' || ma.kind === 'ko') {
      ma.gauge = Math.min(100, ma.gauge + dmg * 2.2 * (att.character === 'kong' ? 1 / 3 : 1)) // 大金剛 K.O. 重拳：充能速度 1/3
    } else if (ma.kind === 'awaken' && ma.activeMs <= 0) {
      ma.gauge = Math.min(100, ma.gauge + dmg * AWAKEN_GAIN_DEAL)
      if (ma.gauge >= 100) {
        ma.gauge = 100
        ma.activeMs = awakenMs(att.character)
        addFx({ kind: 'ring', pos: [...att.pos], color: ma.color, ttl: 420, radius: 2.2, plane: 'vertical' })
      }
    } else if (ma.kind === 'mana') {
      ma.gauge = Math.min(100, ma.gauge + (att.character === 'desscaras' ? dmg * 1.5 + 4.5 : dmg * 2.0 + 8))
    }
  }
  const mt = states[tgt.id]
  if (mt) {
    if (mt.kind === 'limit' || mt.kind === 'ko') {
      mt.gauge = Math.min(100, mt.gauge + dmg * 2.6 * (tgt.character === 'kong' ? 1 / 3 : 1))
    } else if (mt.kind === 'awaken' && mt.activeMs <= 0) {
      mt.gauge = Math.min(100, mt.gauge + dmg * AWAKEN_GAIN_TAKEN)
      if (mt.gauge >= 100) {
        mt.gauge = 100
        mt.activeMs = awakenMs(tgt.character)
        addFx({ kind: 'ring', pos: [...tgt.pos], color: mt.color, ttl: 420, radius: 2.2, plane: 'vertical' })
      }
    } else if (mt.kind === 'mana' && tgt.character === 'desscaras' && mt.activeMs <= 0) {
      mt.gauge = Math.min(100, mt.gauge + dmg * 0.9 + 2.5)
    }
  }
}

/** 計算角色專屬機制帶來的傷害／擊飛倍率，並在觸發消耗型極限技時歸零 */
export function consumeSkillMechanic(f: FighterState, slot: string): { dmgMult: number; kbMult: number } {
  const m = states[f.id]
  if (!m) return { dmgMult: 1.2, kbMult: 1.15 }

  if (m.kind === 'aura') {
    const bonus = Math.min(0.55, (f.damage / 150) * 0.55)
    return { dmgMult: 1 + bonus, kbMult: 1 + bonus * 0.85 }
  }
  if (m.kind === 'awaken' && m.activeMs > 0) {
    return { dmgMult: 1.32, kbMult: 1.25 }
  }
  // 黛絲卡菈思「Iskandar 模式」：魔力滿 100 後（魔力 > 20 期間），所有招式（含普攻）都變成特化版；平常也享有深淵魔女基礎加成
  if (f.character === 'desscaras') return m.activeMs > 0 ? { dmgMult: 1.48, kbMult: 1.35 } : { dmgMult: 1.2, kbMult: 1.15 } // 魔力是為了累積到 100 叫出 Iskandar，平常出招不扣魔力（否則 75% 以上每放一招就掉 50）
  if (m.kind === 'mana' && m.gauge >= 75 && (slot === 'skill1' || slot === 'skill2')) {
    m.gauge = Math.max(0, m.gauge - 50)
    addFx({ kind: 'ring', pos: [...f.pos], color: m.color, ttl: 320, radius: 1.9, plane: 'vertical' })
    return { dmgMult: 1.28, kbMult: 1.2 }
  }
  if (f.character === 'acheron') return { dmgMult: 1, kbMult: 1 } // 黃泉的殘夢由大招／殘夢盡染自己消耗，不在這裡扣
  if (f.character === 'hakuri') return { dmgMult: 1, kbMult: 1 } // 伯理的「藏」條滿了會自動抽取，不加成特招
  if (m.kind === 'limit' && m.gauge >= 100 && (slot === 'skill1' || slot === 'skill2')) {
    m.gauge = 0
    addFx({ kind: 'ring', pos: [...f.pos], color: m.color, ttl: 380, radius: 2.2, plane: 'vertical' })
    return { dmgMult: 1.55, kbMult: 1.45 }
  }
  if (m.kind === 'ko' && m.gauge >= 100 && (slot === 'attack' || slot === 'skill1')) {
    m.gauge = 0
    addFx({ kind: 'burst', pos: [...f.pos], color: m.color, ttl: 340, count: 16, speed: 7, size: 0.18 })
    return { dmgMult: 1.5, kbMult: 1.75 }
  }
  return { dmgMult: 1, kbMult: 1 }
}
