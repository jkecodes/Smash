import { useEffect, useState, type ReactNode } from 'react'
import { useT } from '../game/i18n'
import { punct, tc } from '../game/content'
import { getKeyBinds, keyLabel, padButtonLabel, type KeyAction } from '../game/input'
import { getSkill } from '../game/skills'
import { ELEMENT_INFO, resolveSkillElement } from '../game/elements'
import type { CharacterDef, SkillDef } from '../game/types'

/**
 * 角色教學：仿《任天堂明星大亂鬥 特別版》的「必殺技」說明頁——
 * 左邊四列（紅＝通常 B、藍＝左右＋B、橘＝上＋B、綠＝下＋B），右邊是紫色的最終絕招面板。
 */

/** 把招式名稱拆成「標題」與括號裡的簡述（例如「德拉瓦爆碎風（彈指氣彈・連發）」） */
export function splitName(rawName: string): { title: string; hint: string } {
  const name = tc(rawName)
  const m = name.match(/^(.*?)[（(](.+)[）)]\s*$/)
  return m ? { title: m[1].trim(), hint: m[2].replace(/・/g, punct().comma) } : { title: name, hint: '' }
}

const STATUS_TEXT: Record<string, string> = { freeze: '凍結無法行動', burn: '持續灼傷', shock: '感電麻痺', poison: '中毒持續扣血' }

export interface SkillTag { label: string; color: string }

const KEYWORDS: [RegExp, string][] = [
  [/反擊|格擋|招架|看破|防禦|吸收/, '擺出防禦架式，擋下或吸收來襲攻擊後立刻順勢反擊'],
  [/護盾|霸體|守護|無敵|金剛/, '獲得短暫防護或霸體減傷效果，適合硬拚換血'],
  [/召喚|式神|使魔|夥伴|分身/, '召喚夥伴、分身或使魔協同作戰並自動追擊對手'],
  [/陷阱|地雷|設置|埋|陣/, '在戰場上設置滯留陷阱或結界，敵人踩入即會中招'],
  [/吸引|引力|牽引|拉扯|黑洞|蒼/, '產生強大牽引力，把附近敵人拉向核心控制站位'],
  [/轉移|傳送|瞬移|換位|瞬步|居合|鴉/, '高速空間移動或換位突襲，適合繞背奇襲或脫離險境'],
  [/治癒|回復|回血|補血|吃|治療/, '恢復自身狀態並穩住場上續航'],
  [/升空|回場|昇|上升|飛翔|鉤索|彈跳|高躍|火箭/, '往高空高速衝刺，兼顧空中追擊與場外回場救命'],
  [/突進|衝刺|衝撞|疾走|突刺|突斬|猛衝/, '朝前方快速位移突進並掃蕩沿途對手'],
  [/爆|轟|炸|砲|破滅/, '引發大範圍爆風與高吹飛衝擊，適合終結殘血敵人'],
  [/雷射|光束|砲擊|滅殺|波動/, '射出長距離直線光波貫穿對手，封鎖水平走位'],
  [/環|波|震|嵐/, '以自身為中心向四周擴散衝擊波，彈開近身敵人'],
  [/蓄力|聚能|集氣/, '可長按累積威力的爆發技，蓄滿後大幅強化擊飛'],
  [/連斬|亂舞|百裂|連擊|連發/, '連續傾瀉多段攻擊壓制對手護盾與硬直'],
  [/雷|電|落雷/, '附帶雷電屬性，命中後可使目標感電麻痺'],
  [/冰|凍|霜|雪|零度/, '附帶極寒冰屬性，命中可將敵人凍結成冰塊'],
  [/火|炎|燃|焰|紅蓮/, '附帶熾熱火屬性，命中後持續燃燒消耗對手'],
  [/毒|蟲|蠱/, '附帶劇毒侵蝕，命中後令敵人持續承受傷害'],
]

/** 從真實招式欄位與效果抽出簡短戰術標籤 */
export function extractSkillTags(sk: SkillDef, slotKey?: string): SkillTag[] {
  const tags: SkillTag[] = []
  const push = (label: string, color: string) => {
    const text = tc(label)
    if (tags.length < 5 && !tags.some((t) => t.label === text)) tags.push({ label: text, color })
  }
  const el = resolveSkillElement(sk)
  if (el) {
    const ei = ELEMENT_INFO[el]
    push(`${ei.icon} ${ei.label}元素`, ei.color)
  } else {
    push('⚔️ 物理', '#94a3b8')
  }
  if (sk.requiresUlt) push('最終奧義', '#c084fc')
  if (slotKey?.endsWith(':up')) push('↑ 回場技', '#fb923c')
  if (sk.homing) push('自動追蹤', '#38bdf8')
  if (sk.projectile?.pierce) push('貫穿光波', '#22d3ee')
  else if (sk.projectile?.explodeRadius) push('範圍爆炸', '#f97316')
  else if (sk.projectile?.gravity) push('拋物線彈道', '#fbbf24')
  else if (sk.projectile) push('遠程投射', '#60a5fa')
  if (sk.charge && !sk.charge.hidden) push('可蓄力', '#facc15')
  if (sk.chain) push('多段連攜', '#a78bfa')
  if (/反擊|格擋|防禦|吸收/.test(sk.name)) push('防反 / 吸收', '#34d399')
  if (/召喚|式神|使魔|夥伴/.test(sk.name)) push('召喚協戰', '#4ade80')
  if (/瞬移|換位|傳送|瞬步/.test(sk.name)) push('高速位移', '#38bdf8')
  if (/回復|治癒|回血/.test(sk.name)) push('自我回復', '#4ade80')
  if (sk.pinMs) push('定身牽制', '#f472b6')
  if (sk.heavyMs) push('強制下墜', '#f87171')
  if (sk.applyStatus) {
    const map: Record<string, SkillTag> = {
      freeze: { label: '凍結', color: '#67e8f9' },
      burn: { label: '燃燒', color: '#fb923c' },
      shock: { label: '感電', color: '#fde047' },
      poison: { label: '中毒', color: '#4ade80' },
    }
    const tg = map[sk.applyStatus.kind]
    if (tg) push(tg.label, tg.color)
  }
  const kbPower = sk.knockback.base + sk.knockback.scaling
  if (!sk.requiresUlt && kbPower >= 24) push('強力擊飛', '#fb7185')
  else if (!sk.requiresUlt && sk.startupMs <= 90) push('快速出招', '#34d399')
  return tags
}

/** 依招式真實數據與原作詞彙產生自然、清楚的繁體中文說明 */
export function describeSkill(sk: SkillDef, slotKey?: string): string {
  const { hint } = splitName(sk.name)
  const P = punct()
  const parts: string[] = []
  if (hint) parts.push(`${hint}${P.stop}`)
  const kw = KEYWORDS.filter(([re]) => re.test(sk.name)).slice(0, 2).map(([, t]) => t)
  if (kw.length) parts.push(kw.map((x) => tc(x)).join(P.sp ? '; ' : '；') + P.stop)
  const how: string[] = []
  if (sk.projectile) {
    const pr = sk.projectile
    if (pr.explodeRadius) how.push('朝前方投出彈體，命中敵人或落地時觸發範圍爆炸')
    else if (pr.pierce) how.push('朝前方貫穿射出，可同時擊穿多名對手')
    else how.push('朝前方發射遠程彈體進行牽制')
    if (pr.gravity) how.push('彈道帶重力拋物線，適合封鎖落點')
  } else if (sk.hitbox) {
    how.push(sk.hitbox.length ? '向前方橫掃出一道寬廣判定軌跡' : '迅速近身揮擊壓制對手')
  }
  if (sk.homing) how.push('彈體會自動鎖定並追蹤鄰近目標')
  if (sk.charge && !sk.charge.hidden) how.push('按住蓄力後放開可打出更高傷害與擊飛')
  if (sk.chain) how.push('連續點擊攻擊鍵即可銜接下一段攻勢')
  if (slotKey?.endsWith(':up')) how.push('被打出場外時按下即可往高空搶救回場')
  if (sk.applyStatus && !kw.some((t) => /凍結|感電|燃燒|劇毒/.test(t))) {
    how.push(tc('命中目標將附帶{s}', { s: tc(STATUS_TEXT[sk.applyStatus.kind] ?? '異常狀態') }))
  }
  const el = resolveSkillElement(sk)
  if (el && !kw.some((t) => /雷電|冰屬性|火屬性|劇毒/.test(t))) {
    const ei = ELEMENT_INFO[el]
    how.push(tc(`命中附著【${ei.label}】元素，可與他元素觸發反應`))
  }
  if (sk.pinMs) how.push('命中後可短暫將對手定在原地')
  if (sk.heavyMs) how.push('被打中的對手重力倍增、在場外會急速下墜')
  if (!sk.requiresUlt && sk.knockback.base + sk.knockback.scaling >= 24 && !kw.some((t) => /終結|擊飛/.test(t))) {
    how.push('擁有優秀的終結擊飛力')
  }
  if (how.length) {
    const sel = how.slice(0, hint && kw.length ? 2 : 3).map((x) => tc(x))
    const joined = P.sp ? sel.map((x, i) => (i === 0 ? x.charAt(0).toUpperCase() + x.slice(1) : x)).join(P.comma) + P.stop : sel.join(P.comma) + P.stop
    if (!parts.includes(joined)) parts.push(joined)
  }
  if (!parts.length) parts.push(tc('近身發動俐落攻勢打亂對手節奏。'))
  return parts.join(P.sp ? ' ' : '\n')
}

/** 搖桿圖示：白色橢圓＋方向箭頭（紅色） */
function Stick({ dir }: { dir: 'none' | 'side' | 'up' | 'down' }) {
  const arrow = (d: string) => <path d={d} fill="#ef4444" stroke="#7f1d1d" strokeWidth="0.8" />
  return (
    <svg viewBox="0 0 40 40" className="h-9 w-9">
      <ellipse cx="20" cy="22" rx="11" ry="7.5" fill="#fff" stroke="#111827" strokeWidth="1.5" />
      <ellipse cx="20" cy="19" rx="9" ry="5.5" fill="#f8fafc" stroke="#111827" strokeWidth="1" />
      {dir === 'side' && <>{arrow('M2,19 L9,14 L9,24 Z')}{arrow('M38,19 L31,14 L31,24 Z')}</>}
      {dir === 'up' && arrow('M20,2 L26,11 L14,11 Z')}
      {dir === 'down' && arrow('M20,38 L26,29 L14,29 Z')}
    </svg>
  )
}

function KeyCircle({ label }: { label: string }) {
  return (
    <span className="flex h-8 min-w-8 items-center justify-center rounded-full border-2 border-black bg-white px-1 text-[13px] font-black text-black shadow">
      {label}
    </span>
  )
}

interface RowCfg {
  key: string
  title: string
  dir: 'none' | 'side' | 'up' | 'down'
  /** 左側色條／標題底色 */
  main: string
  dark: string
  glyph: string
}

const ROWS: RowCfg[] = [
  { key: 'skill1', title: '通常特招', dir: 'none', main: '#c0392b', dark: '#7f1d1d', glyph: '●' },
  { key: 'skill1:side', title: '左右＋特招', dir: 'side', main: '#2b6cb0', dark: '#1e3a5f', glyph: '↔' },
  { key: 'skill1:up', title: '上＋特招', dir: 'up', main: '#d9822b', dark: '#7c4a12', glyph: '↑' },
  { key: 'skill1:down', title: '下＋特招', dir: 'down', main: '#38a169', dark: '#1f5c3a', glyph: '↓' },
]

const DEFAULT_CODES: Record<'attack' | 'skill1' | 'shield' | 'grab', string> = {
  attack: 'ArrowLeft',
  skill1: 'ArrowDown',
  shield: 'ShiftLeft',
  grab: 'ArrowRight',
}

/** 動作按鍵目前的顯示名稱：用手把就顯示手把按鍵，否則讀取 P1 實際鍵盤綁定 */
export function getActionKeyLabel(action: 'attack' | 'skill1' | 'shield' | 'grab'): string {
  const pad = padButtonLabel(action)
  if (pad) return pad
  const code = getKeyBinds()[action as KeyAction]?.[0] ?? DEFAULT_CODES[action]
  return keyLabel(code)
}

/** 特招鍵的顯示名稱：依目前手把或 P1 鍵盤綁定動態更新 */
function useSkillKeyLabel(): string {
  const [label, setLabel] = useState(() => getActionKeyLabel('skill1'))
  useEffect(() => {
    setLabel(getActionKeyLabel('skill1'))
    const t = setInterval(() => setLabel(getActionKeyLabel('skill1')), 250)
    return () => clearInterval(t)
  }, [])
  return label
}

export function SmashSpecials({
  c,
  Diagram,
}: {
  c: CharacterDef
  Diagram: (p: { kind: string; color: string; accent?: string; small?: boolean }) => ReactNode
}) {
  const t = useT()
  const keyLabel = useSkillKeyLabel()
  const rowTitle = (key: string) =>
    key === 'skill1' ? t('guide.row.nb') : key === 'skill1:side' ? t('guide.row.sb') : key === 'skill1:up' ? t('guide.row.ub') : t('guide.row.db')
  const kindOf = (key: string, sk: SkillDef) =>
    key.endsWith(':up') ? 'up' : key.endsWith(':down') ? 'down' : sk.projectile?.pierce ? 'beam' : sk.projectile || key === 'skill1' ? 'proj' : 'melee'

  const sk2 = getSkill(c.loadout.skill2)
  const ult = getSkill(c.loadout.ult)
  const ultName = ult ? splitName(ult.name) : null

  return (
    <div className="space-y-3">
      <div className="flex items-center gap-2 text-lg font-black tracking-wider text-white/95">
        <span className="rounded bg-yellow-300 px-2 py-0.5 text-[11px] font-black tracking-widest text-black uppercase">SPECIALS</span>
        <span>{t('guide.specialsHeader')}</span>
      </div>
      <div className="grid grid-cols-1 gap-3 lg:grid-cols-[minmax(0,1.65fr)_minmax(0,1fr)]">
        {/* 左：四個方向的特招 */}
        <div className="min-w-0 space-y-2.5">
          {ROWS.map((r) => {
            const sk = getSkill(c.loadout[r.key]) ?? getSkill(c.loadout.skill1)
            if (!sk) return null
            const { title } = splitName(sk.name)
            const tags = extractSkillTags(sk, r.key)
            return (
              <div key={r.key} className="flex overflow-hidden rounded-xl border border-white/15 bg-black/65 backdrop-blur-md shadow-xl">
                {/* 方向鍵＋特招鍵色條欄 */}
                <div className="flex w-[94px] shrink-0 flex-row items-center justify-center gap-0.5 py-1.5" style={{ backgroundColor: r.main }}>
                  {r.dir !== 'none' && (
                    <>
                      <Stick dir={r.dir} />
                      <span className="text-base font-black leading-none text-white">+</span>
                    </>
                  )}
                  <KeyCircle label={keyLabel} />
                </div>
                {/* 示意圖欄 */}
                <div className="flex w-[104px] shrink-0 items-center justify-center border-r border-white/10 bg-black/50 p-1">
                  <Diagram kind={kindOf(r.key, sk)} color={c.color} accent={r.main} small />
                </div>
                {/* 文字欄 */}
                <div className="flex min-w-0 flex-1 flex-col">
                  <div className="flex flex-wrap items-center gap-2 border-b border-white/10 px-3 py-1 text-white" style={{ backgroundColor: `${r.dark}cc` }}>
                    <span className="text-sm font-black leading-none">{r.glyph}</span>
                    <span className="text-[11px] font-bold text-white/75">{rowTitle(r.key)}</span>
                    <span className="text-base font-black text-white">{title}</span>
                    {tags.length > 0 && (
                      <div className="ml-auto flex flex-wrap gap-1">
                        {tags.map((tg) => (
                          <span
                            key={tg.label}
                            className="rounded px-1.5 py-0.5 text-[10px] font-black leading-none border"
                            style={{ backgroundColor: `${tg.color}22`, borderColor: `${tg.color}66`, color: tg.color }}
                          >
                            {tg.label}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                  <div className="flex flex-1 items-center px-3 py-2">
                    <div className="text-left text-[12.5px] font-medium leading-relaxed text-white/85">
                      {describeSkill(sk, r.key).split('\n').join(' ')}
                    </div>
                  </div>
                </div>
              </div>
            )
          })}
          {sk2?.charge && (
            <div className="flex flex-wrap items-center gap-2.5 rounded-xl border border-yellow-400/35 bg-black/65 backdrop-blur-md px-3.5 py-2.5 text-sm shadow-lg">
              <span className="shrink-0 whitespace-nowrap rounded-md border border-yellow-400/50 bg-yellow-400/15 px-2.5 py-0.5 text-xs font-black text-yellow-200">
                {t('guide.holdKey', { key: keyLabel })}
              </span>
              <span className="text-base font-black text-white">{splitName(sk2.name).title}</span>
              {extractSkillTags(sk2, 'skill2').map((tg) => (
                <span
                  key={tg.label}
                  className="rounded px-1.5 py-0.5 text-[10px] font-black border"
                  style={{ backgroundColor: `${tg.color}22`, borderColor: `${tg.color}66`, color: tg.color }}
                >
                  {tg.label}
                </span>
              ))}
              <div className="basis-full text-[12.5px] leading-relaxed text-white/80">
                {describeSkill(sk2, 'skill2').split('\n').join(' ')}
              </div>
            </div>
          )}
        </div>

        {/* 右：最終絕招 */}
        {ult && ultName && (
          <div className="flex min-w-0 flex-col overflow-hidden rounded-xl border border-purple-400/40 bg-black/70 backdrop-blur-md shadow-xl">
            <div className="flex items-center gap-2 border-b border-purple-300/25 px-3 py-1.5 text-white" style={{ backgroundColor: '#5b2a82cc' }}>
              <span className="flex h-7 w-7 items-center justify-center rounded-full bg-yellow-300 text-sm font-black text-black">✦</span>
              <span className="shrink-0 whitespace-nowrap text-lg font-black tracking-wide">{t('guide.finalSmash')}</span>
              <span className="ml-auto min-w-0 text-right text-[11px] font-bold leading-tight text-purple-200">{t('guide.breakBallHint', { key: keyLabel })}</span>
            </div>
            <div className="flex items-center justify-center border-b border-white/10 bg-[#0b0614]/80 p-3">
              <div className="scale-110 py-1">
                <Diagram kind="ult" color={c.color} accent="#c084fc" />
              </div>
            </div>
            <div className="border-b border-white/10 px-3 py-2 text-center" style={{ backgroundColor: '#7e3aa844' }}>
              <div className="text-lg font-black text-white">{ultName.title}</div>
              <div className="mt-1 flex flex-wrap justify-center gap-1">
                {extractSkillTags(ult, 'ult').map((tg) => (
                  <span
                    key={tg.label}
                    className="rounded px-1.5 py-0.5 text-[10px] font-black border"
                    style={{ backgroundColor: `${tg.color}22`, borderColor: `${tg.color}66`, color: tg.color }}
                  >
                    {tg.label}
                  </span>
                ))}
              </div>
            </div>
            <div className="flex-1 whitespace-pre-line px-3.5 py-2.5 text-left text-[13px] font-medium leading-relaxed text-white/85">
              {describeSkill(ult, 'ult')}
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
