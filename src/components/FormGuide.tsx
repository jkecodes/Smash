import { tc } from '../game/content'
import { useLangStore } from '../game/i18n'
import { getSkill } from '../game/skills'
import { CHARACTERS } from '../game/characters'
import { MJ_FORMS } from '../game/skills/mahjongSkills'
import { describeSkill, extractSkillTags, getActionKeyLabel } from './SmashSpecials'
import type { CharacterId } from '../game/types'

/** 角色解說的「型態／妖刀」補充：伯理的每一把妖刀、西洋棋／象棋／麻將的每一個型態，逐一講解招式。 */
const SLOTS: { key: string; label: string; id: string }[] = [
  { key: 's1', label: '特招', id: 's1' },
  { key: 'side', label: '特招＋左右', id: 'side' },
  { key: 'up', label: '特招＋上', id: 'up' },
  { key: 'down', label: '蓄力特招', id: 'down' },
]
const FORM_NAMES: Record<string, string[]> = {
  chess: ['兵', '騎士', '主教', '城堡', '皇后'],
  xiangqi: ['兵', '馬', '炮', '車', '帥'],
  mahjong: MJ_FORMS.map((f) => f.name),
}

interface Sword { name: string; emoji: string; color: string; owner: string; forms: [string, string][]; down?: string }
const SWORDS: Sword[] = [
  { name: '淵天', emoji: '', color: '#f97316', owner: '整套招式換成千礦的招式',
    forms: [['涅（黑金魚）', '遠程、範圍廣的強力斬擊，是淵天的基本戰技。'], ['錦（三色金魚）', '玄力纏身，高密度玄力提升攻擊與敏捷，往前突進斬擊（肉體負擔極大）。'], ['猩（紅金魚）', '吸收對手的妖術並稍微回復，再把它釋放成貫穿波。']] },
  { name: '刳雲', emoji: '', color: '#facc15', owner: '整套招式換成雙城的招式',
    forms: [['鳴（落雷）', '朝最近的對手頭上劈下落雷，附帶感電。'], ['結（冰刺）', '射出三根冰刺，命中會凍結對手。'], ['降（水流）', '一股粗大的水流衝擊，貫穿並大幅擊飛。']] },
  { name: '勾罪', emoji: '', color: '#4ade80', owner: '真打，威力最強（再額外 ×1.5），被抽到的機率較低。特招＝蜻、左右＋特招＝蜂、長按特招＝蜈、下＋特招＝蛛・蝶・蠱（上＋特招仍是伯理的回場技）',
    forms: [['蜻（直線攻擊）', '刀身浮現蜻蜓翅膀，一道極長的貫穿波加兩道斜向小波，附帶中毒。'], ['蛛（蛛網）', '在對手腳下浮現蛛網紋樣，使對方幾乎無法動彈，持續傷害。'], ['蜈（四面八方斬擊）', '周身浮現蜈蚣紋，向四面八方放出貫穿斬擊。'], ['蝶（空間斬）', '直接對目標所在的空間斬擊，沒有延遲也沒有軌跡。'], ['蜂（一點突刺）', '朝前一點突刺、削去路徑上的敵人，然後瞬移到終點。']],
    down: '勾罪「蛛・蝶・蠱」：先用蛛網定住對手、再用蝶直接斬向他所在的空間，最後以蠱奪取生命回復自己，是勾罪專屬的下＋特招。' },
  { name: '飛宗', emoji: '', color: '#cbd5e1', owner: '整套招式換成座村的招式',
    forms: [['鴉（換位）', '與空中的羽毛互換位置，瞬間出現在對手旁並近身攻擊。'], ['梟（探知）', '展開探知範圍並放出追蹤彈。'], ['雀（治癒）', '大幅回復自己並解除異常狀態。']] },
  { name: '酌搖', emoji: '', color: '#f472b6', owner: '契約者為晝彥。特招＝遊、左右＋特招＝宴（醉步：往前位移，起點與終點各留下酩酊領域）、長按特招＝宴（對手腳下的大範圍領域）、下＋特招＝宴・遊（上＋特招仍是伯理的回場技）',
    forms: [['宴（酩酊）', '引發酩酊大醉般的幻覺，在對手腳下放出大幅減速的領域。'], ['遊（操縱物體）', '自在操縱周圍的一切事物，放出追蹤的物件圍攻。']],
    down: '酌搖「宴・遊」酩酊百物：先放酩酊領域，再三輪放出追蹤物件，是酌搖專屬的下＋特招。' },
]

const FULL_SLOTS: { label: string; id: string }[] = [
  { label: '特招', id: 's1' },
  { label: '特招＋左右', id: 'side' },
  { label: '特招＋上', id: 'up' },
  { label: '特招＋下', id: 'down' },
  { label: '蓄力特招', id: 's2' },
  { label: '大招', id: 'ult' },
]
interface Mode { title: string; color: string; desc: string; prefix: string }
const DUAL: Record<string, { title: string; intro: string; modes: Mode[] }> = {
  firefly: {
    title: '流螢 ⇄ 薩姆：兩種形態',
    intro: '平常是輕巧的「流螢」：出招快、用踢擊與流火彈幕作戰。衝能（覺醒）條集滿，或放大招「完全燃燒」，就會變身成裝甲重砲的「薩姆」12 秒，招式整組換掉、威力更重；時間到或條空了變回流螢。',
    modes: [
      { title: '流螢（平常）', color: '#4ade80', prefix: 'firefly', desc: '身形輕、動作快，威力略輕。大招「完全燃燒」不是攻擊，而是直接進入薩姆形態。' },
      { title: '薩姆（覺醒中）', color: '#f97316', prefix: 'sam', desc: '推進器噴射移動、重砲與貫穿炎刃，每一招都更重；大招換成星海連斬。' },
    ],
  },
  acheron: {
    title: '黃泉：殘夢與居合',
    intro: '特招「雨霽」每放一次，殘夢 +1 層（上限 9 層）並替目標打上「集真赤」標記；殘夢集滿 9 層後，長按特招會變成「殘夢盡染・一刀繚斷」：推著左右＝朝面向貫穿很遠的直線斬、不推方向＝以自己為中心的大型範圍斬，放完殘夢歸零。大招在殘夢集滿時會強化（斬擊更密、威力更高並消耗全部殘夢，場景變成黑洞把人吸向中心），被標記的對手在最後一擊還會再吃一道由上而下的血色斬。',
    modes: [
      { title: '黃泉的招式', color: '#e11d48', prefix: 'acheron', desc: '殘夢條沒滿時，長按特招是「結繩（八刃）」：以自己為中心八道雷光放射狀斬出。' },
    ],
  },
}

/** 這把妖刀「怎麼按出來」：每個按鍵組合對應到哪一招（和 sim.tryStartSkill 的換招規則一致） */
const KIT_OF: Record<string, CharacterId> = { 淵天: 'chihiro', 刳雲: 'sojo', 飛宗: 'samura' }
function keyRowsOf(s: Sword, skKey: string): [string, string][] {
  const kit = KIT_OF[s.name]
  const rows: [string, string][] = []
  if (kit) {
    const lo = CHARACTERS[kit].loadout
    const pick = (key: string) => tc(getSkill(lo[key] ?? lo[key.startsWith('skill2') ? 'skill2' : 'skill1'])?.name ?? '—')
    rows.push([tc('特招 {k}', { k: skKey }), pick('skill1')], [tc('左右＋{k}', { k: skKey }), pick('skill1:side')], [tc('上＋{k}', { k: skKey }), pick('skill1:up')], [tc('下＋{k}', { k: skKey }), pick('skill1:down')], [tc('蓄力特招（長按 {k}）', { k: skKey }), pick('skill2')])
  } else {
    const n = (id: string) => tc(getSkill(`hakuri.${id}.${s.name}`)?.name ?? '—')
    rows.push([tc('特招 {k}', { k: skKey }), n('s1')], [tc('左右＋{k}', { k: skKey }), n('side')], [tc('上＋{k}', { k: skKey }), tc('伯理自己的回場技（不變）')], [tc('下＋{k}', { k: skKey }), n('down')], [tc('蓄力特招（長按 {k}）', { k: skKey }), n('s2')])
  }
  return rows
}

export function FormGuide({ cid }: { cid: CharacterId }) {
  useLangStore((st) => st.lang)
  const skKey = getActionKeyLabel('skill1')
  const dual = DUAL[cid]
  if (dual) {
    return (
      <div className="space-y-2">
        <div className="text-lg font-black text-yellow-300">{tc(dual.title)}</div>
        <div className="text-[13px] text-white/75 leading-snug">{tc(dual.intro)}</div>
        {dual.modes.map((m) => (
          <div key={m.prefix} className="rounded-xl border bg-black/35 p-3 space-y-1.5" style={{ borderColor: `${m.color}66` }}>
            <div className="flex flex-wrap items-baseline gap-2">
              <span className="text-2xl font-black" style={{ color: m.color }}>{tc(m.title)}</span>
              <span className="text-xs text-white/60">{tc(m.desc)}</span>
            </div>
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-2">
              {FULL_SLOTS.map((sl) => {
                const sk = getSkill(`${m.prefix}.${sl.id}`)
                if (!sk) return null
                const tags = extractSkillTags(sk, sl.id)
                return (
                  <div key={sl.id} className="rounded-xl border border-white/10 bg-black/60 backdrop-blur-sm px-3 py-2 space-y-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="rounded bg-cyan-400/15 px-1.5 py-0.5 text-[11px] font-black text-cyan-300">{tc(sl.label)}</span>
                      <span className="text-sm font-black text-white">{tc(sk.name)}</span>
                      {tags.map((tg) => (
                        <span key={tg.label} className="rounded px-1.5 py-0.5 text-[10px] font-black border" style={{ backgroundColor: `${tg.color}22`, borderColor: `${tg.color}55`, color: tg.color }}>
                          {tg.label}
                        </span>
                      ))}
                    </div>
                    <div className="text-[12px] text-white/80 leading-relaxed">{describeSkill(sk, sl.id).split('\n').join(' ')}</div>
                  </div>
                )
              })}
            </div>
          </div>
        ))}
      </div>
    )
  }
  if (cid === 'hakuri') {
    return (
      <div className="space-y-2">
        <div className="text-lg font-black text-yellow-300">{tc('妖刀圖鑑：藏條集滿時從亞空間抽出一把，之後下＋特招／特招就是它的能力')}</div>
        <div className="rounded-xl border border-amber-300/30 bg-amber-400/10 p-3 text-[13px] leading-relaxed text-amber-100">
          <div className="text-base font-black text-amber-200">{tc('妖刀怎麼按出來？')}</div>
          <div>{tc('① 不用按任何鍵就會抽：用普攻／招式打中人、或被打中，畫面上的「藏條」就會增加。')}</div>
          <div>{tc('② 藏條集滿 100% 時，伯理會自動從亞空間抽出一件東西（頭上會跳出名字、手上握著它）；抽到妖刀就能用下面那把刀的招式。')}</div>
          <div>{tc('③ 手上握著妖刀後，直接按【特招 {k}】【左右＋{k}】【下＋{k}】【長按 {k}】就會放出那把刀的招式；【上＋{k}】永遠是伯理自己的回場技。', { k: skKey })}</div>
          <div>{tc('④ 想換另一把妖刀：再打人或被打到把藏條集滿一次，會再抽一次（只在妖刀之間切換）。被擊倒重生後，從一般物品重新開始。')}</div>
        </div>
        <div className="text-[13px] text-white/75 leading-snug">{tc('抽取只升不降：第一次集滿＝淵天／刳雲，第二次起＝五把全部；到妖刀之後只在妖刀之間來回切換，且威力 ×1.35。重生後從一般物品開始。')}</div>
        {SWORDS.map((s) => (
          <div key={s.name} className="rounded-xl border bg-black/35 p-3 space-y-1.5" style={{ borderColor: `${s.color}66` }}>
            <div className="flex flex-wrap items-baseline gap-2">
              <span className="text-2xl font-black" style={{ color: s.color }}>{s.emoji} {tc(s.name)}</span>
              <span className="text-xs text-white/60">{tc(s.owner)}</span>
            </div>
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-1.5">
              {s.forms.map(([n, d]) => (
                <div key={n} className="rounded-lg bg-white/5 px-2.5 py-1.5">
                  <div className="text-sm font-black text-white">{tc(n)}</div>
                  <div className="text-[12px] text-white/70 leading-snug">{tc(d)}</div>
                </div>
              ))}
            </div>
            <div className="rounded-lg border border-white/10 bg-black/30 p-2">
              <div className="text-[11px] font-black text-cyan-300">{tc('怎麼按')}</div>
              <div className="grid grid-cols-1 gap-x-3 gap-y-0.5 sm:grid-cols-2 lg:grid-cols-3">
                {keyRowsOf(s, skKey).map(([k, n]) => (
                  <div key={k} className="flex items-baseline gap-1.5 text-[12px] leading-snug"><span className="shrink-0 rounded bg-white/15 px-1.5 py-px font-mono font-bold text-white">{k}</span><span className="font-bold text-white/85">{n}</span></div>
                ))}
              </div>
            </div>
            {s.down && <div className="rounded-lg bg-amber-400/15 border border-amber-300/30 px-2.5 py-1.5 text-[13px] font-bold text-amber-200">{tc('下＋特招：{d}', { d: tc(s.down) })}</div>}
          </div>
        ))}
        <div className="rounded-xl border border-white/15 bg-black/35 p-3">
          <div className="text-lg font-black text-slate-200">{tc('一般物品（還沒集滿前）')}</div>
          <div className="text-[12px] text-white/70 leading-snug">{tc('玄力炸彈（拋物線爆炸）／漣家刀劍（突進斬）／煙幕彈（前方鋪三片減速煙幕）／漣家飛刀（三連射）。')}</div>
        </div>
      </div>
    )
  }
  const names = FORM_NAMES[cid]
  if (!names) return null
  const title = cid === 'chess' ? '西洋棋：五種棋子型態' : cid === 'xiangqi' ? '🀄 象棋：五種棋子型態' : '🀄 麻將：五種牌型態'
  return (
    <div className="space-y-2">
      <div className="text-lg font-black text-yellow-300">{tc('{title}（下＋特招「{swap}」依序切換，特招全部不同）', { title: tc(title), swap: tc(cid === 'mahjong' ? '換牌' : '換子') })}</div>
      {names.map((n, i) => (
        <div key={n + i} className="rounded-xl border border-white/15 bg-black/35 p-3 space-y-1">
          <div className="text-xl font-black text-white">{i + 1}. {tc(n)}</div>
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-2">
            {SLOTS.map((sl) => {
              const sk = getSkill(i === 0 ? `${cid}.${sl.id}` : `${cid}.${sl.id}.${i}`)
              if (!sk) return null
              const tags = extractSkillTags(sk, sl.id)
              return (
                <div key={sl.key} className="rounded-xl border border-white/10 bg-black/60 backdrop-blur-sm px-3 py-2 space-y-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="rounded bg-cyan-400/15 px-1.5 py-0.5 text-[11px] font-black text-cyan-300">{tc(sl.label)}</span>
                    <span className="text-sm font-black text-white">{tc(sk.name)}</span>
                    {tags.map((tg) => (
                      <span key={tg.label} className="rounded px-1.5 py-0.5 text-[10px] font-black border" style={{ backgroundColor: `${tg.color}22`, borderColor: `${tg.color}55`, color: tg.color }}>
                        {tg.label}
                      </span>
                    ))}
                  </div>
                  <div className="text-[12px] text-white/80 leading-relaxed">{describeSkill(sk, sl.id).split('\n').join(' ')}</div>
                </div>
              )
            })}
          </div>
        </div>
      ))}
    </div>
  )
}

export const hasFormGuide = (cid: string) => cid === 'hakuri' || cid in FORM_NAMES || cid in DUAL
