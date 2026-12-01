import type { CharacterId, Element, SkillDef, StatusKind } from './types'

export type { Element }

export const ALL_ELEMENTS: readonly Element[] = ['wind', 'water', 'thunder', 'light', 'dark', 'fire', 'earth'] as const

export type ReactionCategory = 'amplify' | 'blast' | 'swirl' | 'crystal' | 'control' | 'support'

export const REACTION_CATEGORY_INFO: Record<ReactionCategory, { label: string; color: string }> = {
  amplify: { label: '增幅爆發', color: '#fb7185' },
  blast: { label: '範圍爆破', color: '#f97316' },
  swirl: { label: '擴散連鎖', color: '#2dd4bf' },
  crystal: { label: '結晶護盾', color: '#fbbf24' },
  control: { label: '控制壓制', color: '#a78bfa' },
  support: { label: '回復續航', color: '#4ade80' },
}

export const ELEMENT_INFO: Record<Element, { label: string; icon: string; color: string; bg: string; status: StatusKind | null; desc: string }> = {
  wind: { label: '風', icon: '🌪️', color: '#2dd4bf', bg: '#042f2e', status: null, desc: '與他元素碰撞可觸發擴散，將周圍敵人牽引並傳播元素附著' },
  water: { label: '水', icon: '💧', color: '#38bdf8', bg: '#082f49', status: 'freeze', desc: '有機會短暫凍結敵人，與炎／雷／地／光／暗打出蒸發與感電' },
  thunder: { label: '雷', icon: '⚡', color: '#facc15', bg: '#422006', status: 'shock', desc: '高機率令目標感電延長硬直，與水／炎／地／光／暗觸發超載與磁暴' },
  light: { label: '光', icon: '✨', color: '#fef9c3', bg: '#451a03', status: null, desc: '聖光屬性可回復能量或治癒自身，與暗碰撞爆發高倍「湮滅」' },
  dark: { label: '暗', icon: '🌑', color: '#a855f7', bg: '#2e1065', status: 'poison', desc: '附加持續劇毒侵蝕並壓制行動，與風／地／光組成控制與爆發' },
  fire: { label: '炎', icon: '🔥', color: '#fb923c', bg: '#431407', status: 'burn', desc: '附加持續灼燒累積百分比，與水／雷／光搭配能迅速擊飛收頭' },
  earth: { label: '地', icon: '🪨', color: '#d97706', bg: '#292524', status: null, desc: '重擊兼具破盾與結晶能力，可替攻方生成減傷護盾結晶' },
}

export const STATUS_COLOR: Record<StatusKind, string> = {
  freeze: '#7dd3fc',
  burn: '#fb923c',
  shock: '#facc15',
  poison: '#a3e635',
}

/**
 * 依「單一招式」決定元素屬性（不再強綁整個角色只能有一種屬性；純體術／無屬性招式回傳 null）。
 * 嚴格避免把「紅石／粉紅／地面／貼地」誤判成炎／地元素。
 */
export function resolveSkillElement(sk: SkillDef | undefined | null): Element | null {
  if (!sk) return null
  if (sk.element !== undefined) return sk.element
  if (sk.applyStatus) {
    switch (sk.applyStatus.kind) {
      case 'freeze': return 'water'
      case 'burn': return 'fire'
      case 'shock': return 'thunder'
      case 'poison': return 'dark'
    }
  }
  const n = sk.name
  // 1) 風：旋風／氣流／風刃等
  if (/風|嵐|旋風|暴風|颶風|氣流|龍卷|龍捲|疾風|風刃|蒼穹|風渦|風場/.test(n)) return 'wind'
  // 2) 雷：雷電／電磁／脈衝等
  if (/雷|電|霹靂|電磁|放電|脈衝|磁暴|召雷|高壓|電刃|閃電/.test(n)) return 'thunder'
  // 3) 水／冰優先於通用色彩詞，避免「粉紅泡泡」誤判為炎
  if (/水|冰|凍|霜|雪|海|浪|潮|渦|泡|泉|寒|零度|雨/.test(n)) return 'water'
  // 4) 暗／虛空／逆轉
  if (/暗|影|幽冥|深淵|虛空|死靈|冥|黑|咒|毒|蝕|獄|末影|終界|黑暗|混沌|怨|墓|逆轉|逆符/.test(n)) return 'dark'
  // 5) 炎／火（不匹配單純顏色詞如粉紅、紅石、紅蘿蔔）
  if (/炎|火|燃|焰|紅蓮|赤焰|爆炎|熔|焚|熾|炙|岩漿|火球|鬼火|火焰|煙火|太陽|陽炎|烈日/.test(n) && !/火力/.test(n)) return 'fire'
  // 6) 光／星光／流星／夢想
  if (/光|聖|閃耀|輝|曙|極光|聖言|審判|神聖|星辰|星輝|虹|彩虹|星爆|夢想|日輪|聖域|流星/.test(n)) return 'light'
  // 7) 地／岩／木（排除地面／貼地／掃地／天地等純動作詞）
  if (/大地|地裂|地刺|震地|裂地|地震|岩|土|砂|沙|石|山崩|木|森|荊棘|藤|根|方塊|千岩|荒星|採礦|礦車|開山/.test(n)) return 'earth'
  return null
}

/** 取得角色招式表內涵蓋的所有元素（依順序去重） */
export function getCharacterMoveElements(
  loadout: Partial<Record<string, string>>,
  getSkillFn: (id: string | undefined) => SkillDef | undefined,
): Element[] {
  const seen = new Set<Element>()
  const out: Element[] = []
  for (const skId of Object.values(loadout)) {
    const el = resolveSkillElement(getSkillFn(skId))
    if (el && !seen.has(el)) {
      seen.add(el)
      out.push(el)
    }
  }
  return out
}

/** 保留為可選參考 */
export const CHAR_ELEMENT: Partial<Record<CharacterId, Element>> = {}

export interface ElementReactionDef {
  id: string
  name: string
  category: ReactionCategory
  shortEffect: string
  color: string
  secondaryColor: string
  desc: string
  bonusDmgPct?: number
  flatDmg?: number
  kbMult?: number
  hitstunBonusMs?: number
  status?: { kind: StatusKind; ms: number }
  heavyMs?: number
  slowMs?: number
  shieldGain?: { hp: number; ms: number }
  healAttacker?: number
  energyGain?: number
  aoeBlast?: { radius: number; dmg: number; kb: number }
  chain?: { radius: number; dmg: number }
  swirl?: { radius: number; spreadElem: Element; dmg: number; pull?: number }
  shieldShred?: number
  hitstopBonusMs?: number
  shake?: number
}

const REACTIONS: Record<string, ElementReactionDef> = {
  'fire+water': {
    id: 'vaporize', name: '蒸發', category: 'amplify', shortEffect: '傷害 ×1.45・擊飛 ×1.18',
    color: '#38bdf8', secondaryColor: '#fb923c',
    desc: '本擊傷害 ×1.45、擊飛威力 ×1.18，瞬間放大單次爆發終結力',
    bonusDmgPct: 0.45, kbMult: 1.18, shake: 0.4,
  },
  'fire+thunder': {
    id: 'overload', name: '超載', category: 'blast', shortEffect: '範圍爆破 +6.5%・擊飛 ×1.28',
    color: '#fb7185', secondaryColor: '#facc15',
    desc: '追加 +6.5% 傷害與 ×1.28 擊飛，引發半徑 4.2 的炎雷爆破震飛周圍敵人',
    flatDmg: 6.5, kbMult: 1.28, aoeBlast: { radius: 4.2, dmg: 5.5, kb: 12 }, shake: 0.65,
  },
  'fire+wind': {
    id: 'fire_swirl', name: '炎嵐擴散', category: 'swirl', shortEffect: '範圍灼燒・炎元素擴散',
    color: '#fb923c', secondaryColor: '#2dd4bf',
    desc: '追加 +4% 傷害並灼燒目標 2.8 秒，同時將炎附著擴散至鄰近敵人',
    flatDmg: 4, status: { kind: 'burn', ms: 2800 }, swirl: { radius: 4.5, spreadElem: 'fire', dmg: 3.5 },
  },
  'earth+fire': {
    id: 'magma_crystal', name: '熔岩結晶', category: 'crystal', shortEffect: '灼燒 +4%・攻方護盾 16%',
    color: '#f97316', secondaryColor: '#d97706',
    desc: '追加 +4% 傷害並灼燒目標，同時為攻方生成 16% 熔岩減傷護盾（4.5 秒）',
    flatDmg: 4, status: { kind: 'burn', ms: 2200 }, shieldGain: { hp: 16, ms: 4500 },
  },
  'fire+light': {
    id: 'solar_flare', name: '日冕耀斑', category: 'amplify', shortEffect: '傷害 ×1.35・擊飛 ×1.16・延長硬直',
    color: '#fde047', secondaryColor: '#fb923c',
    desc: '本擊傷害 ×1.35、擊飛 ×1.16 且延長受擊硬直 150ms，利於追擊連段',
    bonusDmgPct: 0.35, kbMult: 1.16, hitstunBonusMs: 150, shake: 0.45,
  },
  'dark+fire': {
    id: 'hellfire', name: '煉獄黑炎', category: 'control', shortEffect: '追加 +5%・長效黑炎 4.2s',
    color: '#c026d3', secondaryColor: '#fb923c',
    desc: '追加 +5% 傷害並施加長達 4.2 秒的深層黑炎持續燃燒',
    flatDmg: 5, status: { kind: 'burn', ms: 4200 },
  },
  'thunder+water': {
    id: 'electro_charged', name: '感電', category: 'swirl', shortEffect: '連鎖閃電・硬直 +220ms',
    color: '#a78bfa', secondaryColor: '#38bdf8',
    desc: '追加 +4.5% 傷害與 +220ms 麻痺硬直，電流還會自動彈射至附近敵人',
    flatDmg: 4.5, status: { kind: 'shock', ms: 750 }, hitstunBonusMs: 220, chain: { radius: 5.2, dmg: 4 },
  },
  'water+wind': {
    id: 'tide_swirl', name: '寒潮擴散', category: 'swirl', shortEffect: '向心牽引・水元素擴散',
    color: '#67e8f9', secondaryColor: '#2dd4bf',
    desc: '追加 +3.5% 傷害，掀起寒潮氣流將周邊敵人往內牽引並擴散水附著',
    flatDmg: 3.5, swirl: { radius: 4.5, spreadElem: 'water', dmg: 3, pull: 5 },
  },
  'earth+water': {
    id: 'mire_crystal', name: '泥沼結晶', category: 'crystal', shortEffect: '攻方護盾 18%・強制重墜',
    color: '#0ea5e9', secondaryColor: '#d97706',
    desc: '為攻方生成 18% 水岩結晶護盾（5 秒），並令對手重力倍增急墜',
    flatDmg: 3.5, shieldGain: { hp: 18, ms: 5000 }, heavyMs: 1200,
  },
  'light+water': {
    id: 'holy_spring', name: '聖泉折光', category: 'support', shortEffect: '追加 +4.5%・攻方回復 5%',
    color: '#bae6fd', secondaryColor: '#fef9c3',
    desc: '追加 +4.5% 傷害並替攻方淨化回復 5% 累計損傷值',
    flatDmg: 4.5, healAttacker: 5,
  },
  'dark+water': {
    id: 'abyss_corrosion', name: '深淵侵蝕', category: 'control', shortEffect: '劇毒 3.8s・強制重墜',
    color: '#6366f1', secondaryColor: '#a855f7',
    desc: '追加 +4% 傷害並施加 3.8 秒劇毒扣血，同時大幅拉高目標下落重力',
    flatDmg: 4, status: { kind: 'poison', ms: 3800 }, heavyMs: 1400,
  },
  'thunder+wind': {
    id: 'storm_swirl', name: '雷暴擴散', category: 'swirl', shortEffect: '麻痺 +140ms・雷元素擴散',
    color: '#c084fc', secondaryColor: '#2dd4bf',
    desc: '追加 +4% 傷害與 +140ms 感電硬直，並向四周敵人擴散雷附著',
    flatDmg: 4, status: { kind: 'shock', ms: 550 }, hitstunBonusMs: 140, swirl: { radius: 4.8, spreadElem: 'thunder', dmg: 3.5 },
  },
  'earth+thunder': {
    id: 'superconduct_mag', name: '超導磁爆', category: 'crystal', shortEffect: '削盾 25・撃飛 ×1.22・磁盾 15%',
    color: '#eab308', secondaryColor: '#d97706',
    desc: '擊飛 ×1.22 且大幅削減目標 25 點防禦護盾，同時為攻方生成 15% 磁晶護盾',
    flatDmg: 4, kbMult: 1.22, shieldGain: { hp: 15, ms: 4500 }, shieldShred: 25,
  },
  'light+thunder': {
    id: 'aurora_strike', name: '極光閃擊', category: 'amplify', shortEffect: '傷害 ×1.38・攻方能量 +20',
    color: '#fef08a', secondaryColor: '#facc15',
    desc: '本擊傷害 ×1.38、硬直 +200ms，並立刻為攻方補充 +20 技能能量',
    bonusDmgPct: 0.38, hitstunBonusMs: 200, energyGain: 20,
  },
  'dark+thunder': {
    id: 'void_magstorm', name: '虛空磁暴', category: 'control', shortEffect: '追加 +5.5%・強效感電 +180ms',
    color: '#a855f7', secondaryColor: '#facc15',
    desc: '追加 +5.5% 高額傷害並強制目標進入感電狀態、硬直延長 180ms',
    flatDmg: 5.5, status: { kind: 'shock', ms: 650 }, hitstunBonusMs: 180,
  },
  'earth+wind': {
    id: 'sandstorm', name: '沙塵暴', category: 'swirl', shortEffect: '擊飛 ×1.22・地元素擴散',
    color: '#d97706', secondaryColor: '#2dd4bf',
    desc: '擊飛 ×1.22、追加 +4.5% 傷害並捲起沙塵向周邊擴散地元素附著',
    flatDmg: 4.5, kbMult: 1.22, swirl: { radius: 4.2, spreadElem: 'earth', dmg: 3 },
  },
  'light+wind': {
    id: 'holy_breeze', name: '聖風擴散', category: 'support', shortEffect: '攻方回復 3.5%・光元素擴散',
    color: '#6ee7b7', secondaryColor: '#fef9c3',
    desc: '追加 +3.5% 傷害、治癒攻方 3.5% 損傷並向四周擴散光元素附著',
    flatDmg: 3.5, healAttacker: 3.5, swirl: { radius: 4.5, spreadElem: 'light', dmg: 3 },
  },
  'dark+wind': {
    id: 'dark_vortex', name: '黑風渦流', category: 'swirl', shortEffect: '強力聚怪吸扯・暗元素擴散',
    color: '#8b5cf6', secondaryColor: '#2dd4bf',
    desc: '產生強力向心渦流將半徑 5.2 內敵人吸近並散播暗元素附著',
    flatDmg: 4.5, swirl: { radius: 5.2, spreadElem: 'dark', dmg: 3.5, pull: 8 },
  },
  'earth+light': {
    id: 'sacred_bulwark', name: '聖晶壁壘', category: 'crystal', shortEffect: '攻方高額聖盾 22%（5.5s）',
    color: '#fcd34d', secondaryColor: '#d97706',
    desc: '追加 +4% 傷害並為攻方鑄造高達 22% 的聖晶減傷護盾（持續 5.5 秒）',
    flatDmg: 4, shieldGain: { hp: 22, ms: 5500 },
  },
  'dark+earth': {
    id: 'petrify_crush', name: '石化重壓', category: 'control', shortEffect: '石化定身・極重墜落',
    color: '#78716c', secondaryColor: '#a855f7',
    desc: '追加 +4% 傷害並石化定身目標（0.85 秒），同時令其重力劇增急速下墜',
    flatDmg: 4, status: { kind: 'freeze', ms: 850 }, heavyMs: 1500,
  },
  'dark+light': {
    id: 'annihilation', name: '湮滅', category: 'amplify', shortEffect: '傷害 ×1.50・擊飛 ×1.26・極強頓幀',
    color: '#f43f5e', secondaryColor: '#a855f7',
    desc: '全反應最高倍率：光暗對沖引發極強頓幀與震動，本擊傷害 ×1.50、擊飛 ×1.26',
    bonusDmgPct: 0.5, kbMult: 1.26, hitstopBonusMs: 75, shake: 0.7,
  },
}

export const ELEMENT_REACTIONS_LIST: ReadonlyArray<{ a: Element; b: Element; def: ElementReactionDef }> = Object.entries(REACTIONS).map(
  ([key, def]) => {
    const [a, b] = key.split('+') as [Element, Element]
    return { a, b, def }
  },
)

/** 查詢兩種不同元素碰撞時觸發的元素反應；同元素回傳 null */
export function resolveElementReaction(aura: Element, trigger: Element): ElementReactionDef | null {
  if (aura === trigger) return null
  const key = aura < trigger ? `${aura}+${trigger}` : `${trigger}+${aura}`
  return REACTIONS[key] ?? null
}

/** 找出同一角色可自行觸發的最佳雙元素連段（優先增幅／爆破／結晶／控制） */
export function findSelfReactionCombos(
  loadout: Partial<Record<string, string>>,
  getSkillFn: (id: string | undefined) => SkillDef | undefined,
): Array<{ moveA: string; elemA: Element; moveB: string; elemB: Element; reaction: ElementReactionDef }> {
  const repMoveByElem = new Map<Element, string>()
  const slotPriority = ['skill1', 'skill1:side', 'skill1:up', 'skill1:down', 'attack', 'attack:side', 'attack:up', 'attack:down', 'smash', 'smash:up', 'smash:down', 'skill2', 'ult']
  for (const key of slotPriority) {
    const sk = getSkillFn(loadout[key])
    const el = resolveSkillElement(sk)
    if (el && sk && !repMoveByElem.has(el)) {
      repMoveByElem.set(el, sk.name.replace(/[（(].+[）)]\s*$/, '').trim())
    }
  }
  const elems = [...repMoveByElem.keys()]
  if (elems.length < 2) return []

  const catWeight: Record<ReactionCategory, number> = { amplify: 5, blast: 4, crystal: 3, control: 2, swirl: 2, support: 1 }
  const combos: Array<{ moveA: string; elemA: Element; moveB: string; elemB: Element; reaction: ElementReactionDef; score: number }> = []
  for (let i = 0; i < elems.length; i++) {
    for (let j = i + 1; j < elems.length; j++) {
      const a = elems[i]
      const b = elems[j]
      const react = resolveElementReaction(a, b)
      if (!react) continue
      combos.push({
        moveA: repMoveByElem.get(a)!,
        elemA: a,
        moveB: repMoveByElem.get(b)!,
        elemB: b,
        reaction: react,
        score: catWeight[react.category] + (react.bonusDmgPct ?? 0) * 5 + (react.flatDmg ?? 0) * 0.2,
      })
    }
  }
  combos.sort((x, y) => y.score - x.score)
  return combos.slice(0, 3).map(({ moveA, elemA, moveB, elemB, reaction }) => ({ moveA, elemA, moveB, elemB, reaction }))
}

/** 依招式傷害與是否為大招，決定觸發機率 */
export function elementChance(dmg: number, isUlt: boolean): number {
  if (isUlt) return 1
  return Math.max(0.14, Math.min(0.5, 0.14 + dmg * 0.012))
}

/** 各異常狀態持續時間（毫秒） */
export function statusDuration(kind: StatusKind, dmg: number, isUlt: boolean): number {
  switch (kind) {
    case 'freeze': return isUlt ? 2200 : Math.min(1800, 800 + dmg * 22)
    case 'shock': return isUlt ? 1200 : Math.min(900, 450 + dmg * 12)
    case 'burn': return 3200
    case 'poison': return 4200
  }
}
