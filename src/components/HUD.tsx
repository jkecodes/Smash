import { useEffect, useRef, useState } from 'react'
import { VirtualCursors, cursorClick } from './VirtualCursors'
import { debugKeys, pollPause, captureAxis, captureBase, captureButton, clearMap, connectedPadCount, describePad, getManualAssign, getPad, loadMap, padSlotOf, padSlotOffset, readMenuPad, setManualAssign, saveMap, type PadMap } from '../game/input'
import { CHARACTERS, CHARACTER_IDS } from '../game/characters'
import { clearEntities, runtime } from '../game/runtime'
import { DUEL_FIGHTER_IDS, GROUP_FIGHTER_IDS, resetSimStage } from '../game/sim'
import { getSkill } from '../game/skills'
import { TETROMINOES, getReadyLines, getTetroBoard } from '../game/skills/tetroSkills'
import { TIER_COLORS, getSteveInv } from '../game/skills/steveBlocks'
import { getMagic } from '../game/magicHp'
import { MECHANIC_GUIDE, getMechanic, getMechanicDef } from '../game/mechanics'
import { nextBenPotion } from '../game/benPotion'
import { STAGES, STAGE_IDS, resolveStage, type StageForm, type StageId } from '../game/stages'
import { getActiveFighterIds, useGameStore } from '../game/store'
import { seriesOf } from '../game/series'
import { ALL_FIGHTER_IDS, PLAYER_COLORS, type Btn, type CharacterId, type FighterId, type UiFighter } from '../game/types'
import { sfx, useAudioStore } from '../game/audio'
import { CharacterPortrait, SHORT_NAMES } from './CharacterPortrait'
import { SmashSpecials, describeSkill, extractSkillTags } from './SmashSpecials'
import { FormGuide, hasFormGuide } from './FormGuide'
import { weaponOf } from '../game/weapons'
import { ClappingPodium3D } from './VictoryPodium3D'
import { VictoryCutscene } from './VictoryCutscene'
import { resetFormsForResult } from '../game/resultReset'
import { StagePreview } from './StagePreview'
import { TouchControls } from './TouchControls'
import { broadcastLobby, broadcastStart, hostRoom, joinRoom, leaveRoom, netRuntime, sendPick, sendReady, useNetStore } from '../game/net'
/** 多人連線時只有房主能暫停／重來／回主畫面／選地圖 */
const isGuestNow = () => useNetStore.getState().role === 'guest'
import { resizeAvatarFile, useProfileStore } from '../game/profile'
import { EdgeMarksOverlay } from './EdgeMarks'
import { AMMO, ammoStates, hasAmmo } from '../game/ammo'

/** 槍械角色：玩家框顯示目前彈種與彈匣剩餘子彈（填彈中顯示進度） */
function AmmoBar({ id, charId, compact }: { id: FighterId; charId: CharacterId; compact: boolean }) {
  const [, tick] = useState(0)
  useEffect(() => { const t = setInterval(() => tick((n) => n + 1), 100); return () => clearInterval(t) }, [])
  const s = ammoStates[id]
  const types = AMMO[charId]
  const ti = s && s.char === charId ? s.type : 0
  const t = types[ti]
  const mag = s && s.char === charId ? s.mags[ti] : t.mag
  const reloading = !!s && s.char === charId && s.reload > 0
  return (
    <div className={`mt-1 rounded bg-white/10 px-1.5 py-0.5 ${compact ? 'text-[10px]' : 'text-[11px]'}`}>
      <div className="flex items-center justify-between gap-1">
        <span className="font-black" style={{ color: t.color }}>🔫 {t.name}</span>
        <span className="font-mono text-white/80">{reloading ? <span className="animate-pulse text-yellow-300">填彈中…</span> : `${mag}/${t.mag}`}</span>
      </div>
      <div className="mt-0.5 flex flex-wrap gap-[2px]">
        {Array.from({ length: t.mag }, (_, i) => (
          <span key={i} className="inline-block h-2 w-1.5 rounded-[1px]" style={{ backgroundColor: !reloading && i < mag ? t.color : 'rgba(255,255,255,0.15)' }} />
        ))}
      </div>
      <div className="mt-0.5 flex gap-1 text-[9px] text-white/50">
        {types.map((o, i) => <span key={o.name} style={{ color: i === ti ? o.color : undefined, fontWeight: i === ti ? 800 : 400 }}>{o.name}{s && s.char === charId ? ` ${s.mags[i]}` : ` ${o.mag}`}</span>)}
      </div>
    </div>
  )
}

const damageColor = (d: number) => {
  const t = Math.min(1, d / 250) // 越高越紅：白 → 鮮紅 → 暗紅
  return `rgb(${Math.round(255 - t * t * 70)}, ${Math.round(255 - t * 240)}, ${Math.round(255 - t * 245)})`
}
const zhNameOf = (full: string) =>
  full.replace(/^(?:[A-Za-z0-9.'&!\- ]+\s+)+/, '').replace(/\s+[A-Za-z0-9.'&!\- ]+$/, '').trim() || full
const SLOT_KEYS: Partial<Record<FighterId, Record<string, string>>> = {
  p1: { attack: 'J', skill1: 'K', skill2: 'K', ult: 'I' },
  p2: { attack: '.', skill1: '/', skill2: '/', ult: ';' },
}

function PadSlotIcon({ kind, slot }: { kind: 'xbox' | 'ps' | 'nintendo' | 'generic'; slot: string }) {
  if (slot === 'skill2') {
    return (
      <span className="inline-flex items-center gap-0.5 rounded-full bg-blue-500/25 border border-blue-400/70 px-1.5 py-0 text-[9px] font-black text-blue-200" title="長按特招">
        長按特
      </span>
    )
  }
  if (slot === 'ult') {
    return (
      <span className="inline-flex items-center justify-center rounded-full bg-purple-500/30 border border-purple-300/70 px-1.5 py-0 text-[9px] font-black text-purple-200" title="按下 L3/R3（或持有大招球時按特招）">
        R3
      </span>
    )
  }
  if (slot === 'attack') {
    const label = kind === 'ps' ? '○' : kind === 'nintendo' ? 'A' : 'B'
    return (
      <span className="inline-flex h-4 w-4 items-center justify-center rounded-full bg-red-600/80 border border-red-300 text-[9px] font-black text-white shadow-sm">
        {label}
      </span>
    )
  }
  // skill1
  const label = kind === 'ps' ? '✕' : kind === 'nintendo' ? 'B' : 'A'
  return (
    <span className="inline-flex h-4 w-4 items-center justify-center rounded-full bg-amber-500/85 border border-yellow-200 text-[9px] font-black text-black shadow-sm">
      {label}
    </span>
  )
}

const TEAM_META = [
  { name: 'A隊', color: '#ef4444' },
  { name: 'B隊', color: '#3b82f6' },
  { name: 'C隊', color: '#eab308' },
  { name: 'D隊', color: '#22c55e' },
] as const

/** 玩家陣亡時，傷害％數字碎裂爆開：把數字切成 4×2 塊，各自飛散、旋轉、淡出 */
function ShatterNumber({ value, color, size }: { value: number; color: string; size: string }) {
  const pieces = Array.from({ length: 8 }, (_, i) => {
    const col = i % 4, row = Math.floor(i / 4)
    const ang = (Math.random() * 0.8 + (col - 1.5) * 0.55) + (row ? 0.9 : -0.9)
    const dist = 40 + Math.random() * 70
    return {
      clip: `polygon(${col * 25}% ${row * 50}%, ${col * 25 + 25}% ${row * 50}%, ${col * 25 + 25}% ${row * 50 + 50}%, ${col * 25}% ${row * 50 + 50}%)`,
      tx: Math.cos(ang) * dist * (col < 2 ? -1 : 1) * 0.8, ty: (row ? 1 : -1) * (20 + Math.random() * 60) + Math.sin(ang) * 20,
      rot: (Math.random() - 0.5) * 160,
    }
  })
  return (
    <span className="pointer-events-none absolute left-14 top-0 z-10 leading-none" style={{ fontSize: size }} aria-hidden>
      <style>{'@keyframes shatterFly{0%{transform:translate(0,0) rotate(0) scale(1);opacity:1}100%{transform:translate(var(--tx),var(--ty)) rotate(var(--rot)) scale(.4);opacity:0}}@keyframes shatterFlash{0%{opacity:.9;transform:scale(.4)}100%{opacity:0;transform:scale(2.2)}}'}</style>
      <span className="absolute -left-4 -top-4 h-16 w-16 rounded-full" style={{ background: `radial-gradient(circle, ${color}, transparent 70%)`, animation: 'shatterFlash .5s ease-out forwards' }} />
      {pieces.map((pc, i) => (
        <span
          key={i}
          className="absolute left-0 top-0 whitespace-nowrap font-black italic tracking-tight tabular-nums"
          style={{ color, clipPath: pc.clip, textShadow: '0 2px 0 #000', animation: 'shatterFly .9s cubic-bezier(.2,.7,.3,1) forwards', ['--tx' as string]: `${pc.tx}px`, ['--ty' as string]: `${pc.ty}px`, ['--rot' as string]: `${pc.rot}deg` }}
        >
          {value}%
        </span>
      ))}
    </span>
  )
}

/** 團體戰：畫面上方即時顯示每個隊伍的總剩餘生命（用成員頭像當生命圖示） */
function TeamStocksBar({ ui }: { ui: Record<FighterId, UiFighter> }) {
  const teamMode = useGameStore((st) => st.teamMode)
  const teams = useGameStore((st) => st.teams)
  const selection = useGameStore((st) => st.selection)
  const playerCount = useGameStore((st) => st.playerCount)
  const killMode = useGameStore((st) => st.killMode)
  const killTarget = useGameStore((st) => st.killTarget)
  const timedMode = useGameStore((st) => st.timedMode)
  if (!teamMode && !killMode) return null
  const ids = ALL_FIGHTER_IDS.slice(0, playerCount)
  if (!teamMode) {
    // 擊墜競賽（個人混戰）：正上方正中間顯示每位玩家的擊墜數／目標
    return (
      <div className={`pointer-events-none absolute left-1/2 z-20 flex -translate-x-1/2 flex-wrap items-stretch justify-center gap-2 ${timedMode ? 'top-14' : 'top-2'}`}>
        {ids.map((id) => (
          <div key={id} className="ui-slide flex items-center gap-1.5 rounded-lg border-2 bg-black/65 px-2 py-1 backdrop-blur" style={{ borderColor: PLAYER_COLORS[id] }}>
            <span className="rounded px-1.5 py-0.5 text-[11px] font-black text-black" style={{ backgroundColor: PLAYER_COLORS[id] }}>{id.toUpperCase()}</span>
            <span className="text-3xl font-black italic tabular-nums leading-none text-white" style={{ textShadow: '0 2px 0 #000' }}>{ui[id]?.stats.kos ?? 0}<span className="text-sm text-white/70">/{killTarget}</span></span>
          </div>
        ))}
      </div>
    )
  }
  const groups = new Map<number, FighterId[]>()
  for (const id of ids) { const t = (teams[id] ?? 0) % TEAM_META.length; groups.set(t, [...(groups.get(t) ?? []), id]) }
  return (
    <div className={`pointer-events-none absolute left-1/2 z-20 flex -translate-x-1/2 flex-wrap items-stretch justify-center gap-2 ${timedMode ? 'top-14' : 'top-2'}`}>
      {[...groups.entries()].map(([t, members]) => {
        const total = killMode ? members.reduce((n, id) => n + (ui[id]?.stats.kos ?? 0), 0) : members.reduce((n, id) => n + Math.max(0, ui[id]?.stocks ?? 0), 0)
        const meta = TEAM_META[t]
        return (
          <div key={t} className={`ui-slide flex items-center gap-1.5 rounded-lg border-2 bg-black/65 px-2 py-1 backdrop-blur ${total === 0 && !killMode ? 'opacity-35 grayscale' : ''}`} style={{ borderColor: meta.color }}>
            <span className="rounded px-1.5 py-0.5 text-[11px] font-black text-white" style={{ backgroundColor: meta.color }}>{meta.name}</span>
            <span className="text-3xl font-black italic tabular-nums leading-none" style={{ color: meta.color, textShadow: '0 2px 0 #000' }}>{total}{killMode && <span className="text-sm text-white/70">/{killTarget}</span>}</span>
          </div>
        )
      })}
    </div>
  )
}

/** 黃泉的「殘夢」：九片花瓣的花，每層點亮一片；集滿 9 層整朵變成血紅色 */
function RemnantFlower({ gauge }: { gauge: number }) {
  const layers = Math.min(9, Math.floor(gauge / 11.1 + 0.001))
  const full = layers >= 9
  return (
    <div className="flex items-center gap-2">
      <svg viewBox="-24 -24 48 48" className={`h-8 w-8 shrink-0 ${full ? 'animate-pulse' : ''}`} style={{ filter: full ? 'drop-shadow(0 0 7px #ef4444)' : 'drop-shadow(0 0 3px #7c3aed)' }}>
        {Array.from({ length: 9 }, (_, i) => {
          const on = i < layers
          const fill = full ? '#e11d48' : on ? '#ddd6fe' : '#1e1b4b'
          const stroke = full ? '#7f1d1d' : on ? '#7c3aed' : '#4c1d95'
          return (
            <g key={i} transform={`rotate(${(i / 9) * 360})`}>
              <path d="M0,-3 C7,-9 7,-18 0,-23 C-7,-18 -7,-9 0,-3 Z" fill={fill} stroke={stroke} strokeWidth="1.2" opacity={on || full ? 1 : 0.55} />
            </g>
          )
        })}
        <circle r="3.6" fill={full ? '#fecdd3' : '#312e81'} stroke={full ? '#be123c' : '#a78bfa'} strokeWidth="1" />
      </svg>
      <div className="min-w-0 flex-1">
        <div className="flex items-center justify-between font-black tracking-wide">
          <span style={{ color: full ? '#fb7185' : '#c4b5fd' }}>殘夢</span>
          <span className={`font-mono ${full ? 'animate-pulse text-rose-300' : 'text-white/90'}`}>{layers}/9</span>
        </div>
      </div>
    </div>
  )
}

/** 場景切換過場：選單 ↔ 戰鬥 ↔ 結算 切換時，兩片斜向色塊橫掃過畫面 */
function PhaseWipe({ phase }: { phase: string }) {
  const first = useRef(true)
  const [k, setK] = useState(0)
  useEffect(() => {
    if (first.current) { first.current = false; return }
    setK((n) => n + 1)
    sfx('pause')
  }, [phase])
  if (k === 0) return null
  return (
    <div key={k} className="pointer-events-none absolute inset-0 z-[90] overflow-hidden" aria-hidden>
      <div className="wipe-a absolute inset-y-[-10%] w-[70%] bg-slate-950" />
      <div className="wipe-b absolute inset-y-[-10%] w-[60%] bg-yellow-400" />
    </div>
  )
}

function Card({ id, u, compact = false }: { id: FighterId; u: UiFighter; compact?: boolean }) {
  const charId = useGameStore((s) => s.selection[id])
  const teamMode = useGameStore((s) => s.teamMode)
  const teamIdx = useGameStore((s) => s.teams[id])
  const killMode = useGameStore((s) => s.killMode)
  const killTarget = useGameStore((s) => s.killTarget)
  const teamInfo = TEAM_META[teamIdx % TEAM_META.length]
  const lastDmg = useRef(0)
  const prevStocks = useRef<number | null>(null)
  const [shatter, setShatter] = useState<{ key: number; val: number; color: string } | null>(null)
  useEffect(() => {
    if (!u) return
    if (prevStocks.current !== null && u.stocks < prevStocks.current && lastDmg.current > 0) {
      const val = lastDmg.current
      setShatter({ key: Date.now(), val, color: damageColor(val) })
      setTimeout(() => setShatter(null), 1000)
    }
    prevStocks.current = u.stocks
    if (u.damage > 0) lastDmg.current = u.damage
  }, [u?.stocks, u?.damage]) // eslint-disable-line react-hooks/exhaustive-deps
  if (!u) return null
  const fullCharName = CHARACTERS[charId]?.name ?? charId.toUpperCase()
  const charName = (fullCharName.match(/[A-Za-z][A-Za-z0-9.'&!\- ]*/)?.[0] ?? charId).trim() // 只顯示英文名（名字裡找不到英文就用角色代號）
  const isTetro = charId === 'tetro'
  const tb = isTetro ? getTetroBoard(id) : null
  const steveInv = charId === 'steve' ? getSteveInv(id) : null
  const mech = getMechanic(id)
  const weapon = weaponOf(id, charId)
  const magics = getMagic(id)
  const readyLines = isTetro ? getReadyLines(id) : 0
  const clearBanner = tb?.lastClear && performance.now() < tb.lastClear.until ? tb.lastClear : null
  const pColor = PLAYER_COLORS[id]
  const eliminated = !killMode && u.stocks <= 0
  const series = seriesOf(charId)

  return (
    <div
      className={`relative rounded-2xl bg-black/70 text-white backdrop-blur-md border-2 shadow-xl transition-all duration-500 ${eliminated ? 'opacity-35 grayscale' : ''} ${compact ? 'min-w-0 flex-1 basis-0 max-w-[14rem] p-2 xl:p-2.5' : 'w-72 p-3'}`}
      style={{ borderColor: eliminated ? 'rgba(255,255,255,0.12)' : `${pColor}88` }}
    >
      {series && (
        <div className="pointer-events-none absolute inset-0 overflow-hidden rounded-2xl" aria-hidden>
          <span
            className={`absolute select-none leading-none ${compact ? '-right-1 -bottom-2 text-[64px]' : '-right-2 -bottom-3 text-[96px]'}`}
            style={{ opacity: 0.16, filter: 'grayscale(0.2)' }}
          >
            {series.icon}
          </span>
          <span className={`absolute right-1.5 bottom-0.5 font-bold text-white/35 ${compact ? 'text-[8px]' : 'text-[10px]'}`}>{series.name}</span>
        </div>
      )}
      {clearBanner && (
        <div
          className="-top-7 right-2 absolute animate-pulse rounded-full px-2.5 py-0.5 text-[11px] font-black text-black shadow-lg"
          style={{ backgroundColor: clearBanner.color }}
        >
          {clearBanner.text}
        </div>
      )}
      <div className="flex items-baseline justify-between gap-1.5">
        <div className="flex items-center gap-1.5 min-w-0">
          {useGameStore.getState().cpu[id] === 0 && id === (useNetStore.getState().mySlot ?? 'p1') && useProfileStore.getState().avatarDataUrl && (
            <img src={useProfileStore.getState().avatarDataUrl!} alt="" className="h-4 w-4 rounded-full object-cover border border-white/40 shrink-0" />
          )}
          <span className={`font-bold tracking-wide truncate ${compact ? 'text-sm' : 'text-sm'}`} style={{ color: pColor }}>
            {id.toUpperCase()} · {useGameStore.getState().cpu[id] > 0 ? '電腦' : id === (useNetStore.getState().mySlot ?? 'p1') ? useProfileStore.getState().nickname : u.name}
          </span>
          {teamMode && (
            <span className="shrink-0 rounded px-1 py-0.5 text-[9px] font-black text-white" style={{ backgroundColor: teamInfo.color }}>
              {teamInfo.name}
            </span>
          )}
        </div>
        <span className={`shrink-0 truncate font-bold text-white/75 ${compact ? 'max-w-[96px] text-[11px]' : 'max-w-[115px] text-[11px]'}`} title={charName}>
          {charName}
        </span>
      </div>
      <div className="mt-1 flex flex-col gap-1">
        <div className="flex items-end gap-2">
          <div className={`${compact ? 'h-12 w-12' : 'h-12 w-12'} shrink-0 overflow-hidden rounded-xl border border-white/25 bg-black shadow-md`}>
            <CharacterPortrait id={charId} className="h-full w-full" />
          </div>
          {shatter && <ShatterNumber key={shatter.key} value={shatter.val} color={shatter.color} size={compact ? '2.25rem' : '3rem'} />}
          <span className={`${compact ? 'text-4xl' : 'text-5xl'} font-black italic tracking-tight leading-none tabular-nums`} style={{ color: eliminated ? '#94a3b8' : damageColor(u.damage), textShadow: '0 2px 0 #000', ...(u.damage >= 60 && !eliminated ? ({ animation: `dmgFlicker ${Math.max(0.1, 0.8 - Math.min(u.damage, 300) / 300 * 0.7).toFixed(2)}s steps(2, end) infinite`, ['--amp' as string]: `${Math.min(4, 0.6 + u.damage / 80).toFixed(1)}px` } as React.CSSProperties) : null) }} data-dmg-flicker>
            {eliminated ? <span className={compact ? 'text-xl' : 'text-2xl'}>OUT</span> : <>{u.damage}<span className={compact ? 'text-xl' : 'text-2xl'}>%</span></>}
          </span>
        </div>
        {killMode ? null : <span className="flex flex-wrap gap-1">
          {Array.from({ length: Math.max(0, u.stocks) }, (_, i) => (
            <span key={i} className={`inline-block overflow-hidden rounded-full border bg-black/50 ${compact ? 'h-4 w-4' : 'h-5 w-5'}`} style={{ borderColor: pColor }}>
              <CharacterPortrait id={charId} className="h-full w-full" />
            </span>
          ))}
        </span>}
      </div>
      {hasAmmo(charId) && <AmmoBar id={id} charId={charId} compact={compact} />}
      {charId === 'ben' && (() => {
        const pot = nextBenPotion(id)
        return (
          <div className="mt-1 flex items-center gap-1.5 rounded px-1.5 py-0.5 text-[10px] font-black text-black" style={{ backgroundColor: pot.color }}>
            <span>{pot.glyph}</span><span>下一瓶：{pot.name}</span>
          </div>
        )
      })()}
      {tb && (
        <div className="mt-1 flex items-center justify-between rounded bg-white/10 px-1.5 py-0.5 text-[10px]">
          <div className="flex items-center gap-1">
            <span className="font-bold text-cyan-300">🧩</span>
            <span className="flex gap-0.5">
              {[0, 1, 2, 3].map((i) => (
                <span
                  key={i}
                  className={`inline-block h-2 w-2 rounded-[2px] ${i < readyLines ? (readyLines >= 4 && tb.current === 'I' ? 'bg-yellow-300 animate-pulse' : 'bg-cyan-400') : 'bg-white/15'}`}
                />
              ))}
            </span>
            {readyLines >= 4 && !compact && (tb.current === 'I' ? <span className="font-black text-yellow-300">⚡TETRIS!</span> : <span className="font-black text-cyan-200/80">需 I 塊</span>)}
          </div>
          <div className="flex items-center gap-1 font-mono text-white/70">
            <span className="font-black" style={{ color: TETROMINOES[tb.current].color }}>{tb.current}</span>
          </div>
        </div>
      )}
      {steveInv && (
        <div className="mt-1 flex items-center justify-between gap-1.5 rounded bg-white/10 px-1.5 py-0.5 text-[10px]" title={steveInv.lastDrop ? `剛挖到：${TIER_COLORS[steveInv.lastDrop].label}` : '按住特招挖地上方塊'}>
          <span className="shrink-0 font-black" style={{ color: steveInv.sword.color }}>🗡️ {steveInv.sword.label}</span>
          <span className="flex shrink-0 gap-0.5">
            {[0, 1, 2, 3, 4].map((i) => (
              <span key={i} className="inline-block h-1.5 w-1.5 rounded-[1px]" style={{ background: i <= steveInv.swordIdx ? steveInv.sword.color : 'rgba(255,255,255,0.15)' }} />
            ))}
          </span>
          <span className="shrink-0 font-bold text-emerald-300">{steveInv.mining ? '⛏️ 挖礦中' : `🧱 ${steveInv.count}/16`}</span>
        </div>
      )}
      {weapon && !eliminated && (
        <div className="mt-1 flex items-center gap-1 rounded bg-white/10 px-1.5 py-0.5 text-[10px]">
          <span className="font-bold text-white/55 shrink-0">武器</span>
          <span className="truncate font-black" style={{ color: weapon.color ?? '#e2e8f0' }}>{weapon.icon} {weapon.label}</span>
        </div>
      )}
      {mech && charId === 'acheron' && (
        <div className={`mt-1.5 rounded-lg bg-white/10 px-2 py-1 ${compact ? 'text-xs' : 'text-sm'}`}><RemnantFlower gauge={mech.gauge} /></div>
      )}
      {mech && charId !== 'acheron' && (
        <div className={`mt-1 flex items-center gap-1.5 rounded-lg bg-white/10 px-2 py-0.5 ${compact ? 'text-[11px]' : 'text-xs'}`}>
          <span className="shrink-0 font-black tracking-wide" style={{ color: mech.color }}>{mech.label}</span>
          <div className="h-1.5 min-w-0 flex-1 overflow-hidden rounded-full bg-black/50">
            <div className="h-full transition-all duration-100" style={{ width: `${mech.gauge}%`, backgroundColor: mech.color }} />
          </div>
          <span className={`shrink-0 font-mono font-black ${mech.gauge >= 100 || mech.activeMs > 0 ? 'text-yellow-300 animate-pulse' : 'text-white/90'}`}>
            {mech.activeMs > 0 ? (mech.kind === 'mana' ? `ISKANDAR ${Math.round(mech.gauge)}%` : `覺醒 ${(mech.activeMs / 1000).toFixed(1)}s`) : mech.gauge >= 100 ? 'MAX!!' : `${Math.round(mech.gauge)}%`}
          </span>
        </div>
      )}
      {magics && (
        <div className="mt-1 flex items-center justify-between gap-1 rounded-lg bg-white/10 px-1.5 py-0.5">
          {magics.map((m) => {
            const lack = m.hp < m.def.cost
            const sz = compact ? 24 : 30, r = sz / 2 - 3, circ = 2 * Math.PI * r
            const col = lack ? '#ef4444' : m.def.color
            return (
              <div key={m.def.key} className="flex flex-col items-center" title={`${m.def.label}：${Math.round(m.hp)}%（需要 ${m.def.cost}）`}>
                <div className="relative" style={{ width: sz, height: sz }}>
                  <svg width={sz} height={sz} className="absolute inset-0 -rotate-90">
                    <circle cx={sz / 2} cy={sz / 2} r={r} fill="rgba(0,0,0,0.5)" stroke="rgba(255,255,255,0.15)" strokeWidth={3} />
                    <circle cx={sz / 2} cy={sz / 2} r={r} fill="none" stroke={col} strokeWidth={3} strokeLinecap="round" strokeDasharray={circ} strokeDashoffset={circ * (1 - Math.max(0, Math.min(100, m.hp)) / 100)} style={{ transition: 'stroke-dashoffset 100ms linear' }} />
                  </svg>
                  <span className="absolute inset-0 flex items-center justify-center" style={{ fontSize: sz * 0.46, opacity: lack ? 0.45 : 1, filter: lack ? 'grayscale(0.8)' : undefined }}>{m.def.icon}</span>
                </div>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}

/** 在多欄網格中依方向移動：左右循環、上下換列（超出範圍時夾在最後一格） */
function stepListGrid<T extends string>(list: readonly T[], cur: T, dx: number, dy: number, cols: number): T {
  const n = list.length
  let i = Math.max(0, list.indexOf(cur))
  if (dx) i = (i + dx + n) % n
  if (dy) {
    const j = i + dy * cols
    if (j >= 0 && j < n) i = j
    else if (dy > 0 && Math.floor(i / cols) < Math.floor((n - 1) / cols)) i = n - 1
  }
  return list[i]
}

/** 鍵盤選單：P1 用 WASD、P2 用方向鍵，上下左右移動 */
const MENU_KEYS: Partial<Record<FighterId, Record<string, [number, number]>>> = {
  p1: { KeyA: [-1, 0], KeyD: [1, 0], KeyW: [0, -1], KeyS: [0, 1] },
  p2: { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] },
}

/** 手把／鍵盤操作選單：上下左右移動、A/B/Start 確認；結算畫面按確認再來一場 */
function usePadMenu(
  active: boolean,
  onConfirm: () => void,
  onMove?: (id: FighterId, dx: number, dy: number) => void,
  onBack?: (id: FighterId) => void,
  legacyConfirm = false,
) {
  useEffect(() => {
    if (!active) return
    let raf = 0
    const loop = () => {
      const count = useGameStore.getState().playerCount
      for (const id of ALL_FIGHTER_IDS.slice(0, count)) {
        const { dx, dy, confirm, back } = readMenuPad(id, legacyConfirm)
        if (back && onBack) { onBack(id); sfx('ui') }
        if ((dx || dy) && onMove) {
          onMove(id, dx, dy)
          sfx('ui')
        }
        if (confirm) { onConfirm(); return }
      }
      raf = requestAnimationFrame(loop)
    }
    raf = requestAnimationFrame(loop)
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null
      const tag = target?.tagName
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || target?.isContentEditable) return
      if (!onMove || e.repeat) return
      for (const id of ['p1', 'p2'] as FighterId[]) {
        const d = MENU_KEYS[id]?.[e.code]
        if (!d) continue
        e.preventDefault()
        onMove(id, d[0], d[1])
        sfx('ui')
      }
    }
    window.addEventListener('keydown', onKey)
    return () => { cancelAnimationFrame(raf); window.removeEventListener('keydown', onKey) }
  }, [active, onConfirm, onMove, onBack, legacyConfirm])
}
/** 開啟後要等手把的 A／B／Start 都放開（再加一小段緩衝）才開始吃手把輸入，避免同一次按鍵連續觸發兩個畫面而來回閃爍 */
function useButtonsReleased(active: boolean): boolean {
  const [ready, setReady] = useState(false)
  useEffect(() => {
    if (!active) { setReady(false); return }
    let raf = 0
    let tm: ReturnType<typeof setTimeout> | undefined
    const held = () => Array.from(navigator.getGamepads?.() ?? []).some((g) => !!g && [0, 1, 2, 7, 9].some((b) => g.buttons[b]?.pressed))
    const poll = () => {
      if (held()) { raf = requestAnimationFrame(poll); return }
      tm = setTimeout(() => setReady(true), 140)
    }
    raf = requestAnimationFrame(poll)
    return () => { cancelAnimationFrame(raf); if (tm) clearTimeout(tm) }
  }, [active])
  return ready
}
let padAssigned = 0
function PadStatus() {
  const [n, setN] = useState(connectedPadCount())
  useEffect(() => { const t = setInterval(() => setN(connectedPadCount()), 500); return () => clearInterval(t) }, [])
  return (
    <button
      type="button"
      onClick={() => { sfx('ui'); window.dispatchEvent(new Event('open-pad-assign')) }}
      className={`rounded-full border px-3 py-1 text-[13px] font-bold transition ${n > 0 ? 'border-emerald-400/40 bg-emerald-500/15 text-emerald-300 hover:bg-emerald-500/30' : 'border-white/15 bg-white/5 text-white/50 hover:bg-white/15'}`}
    >
      {n > 0 ? `🎮 手把配對（已連接 ${n} 支）` : '🎮 手把配對（未連接）'}
    </button>
  )
}

/**
 * 手把配對畫面（仿 Switch）：在想使用的手把上同時按 L + R，依序分配到玩家 1、2、3…；
 * 再按一次 L + R 可取消；A 完成、B 返回。沒有配對的手把不會控制任何玩家。
 */
const ASSIGN_SLOTS = 8
function PadAssignScreen({ onClose }: { onClose: () => void }) {
  const [assign, setAssign] = useState<Record<number, number>>(() => {
    const m: Record<number, number> = {}
    const cur = getManualAssign()
    if (cur) return { ...cur }
    for (const p of [...(navigator.getGamepads?.() ?? [])]) {
      if (!p || !p.connected) continue
      const slot = padSlotOf(p.index)
      if (slot !== null && slot - 1 < ASSIGN_SLOTS) m[slot - 1] = p.index
    }
    return m
  })
  const assignRef = useRef(assign)
  assignRef.current = assign
  const [names, setNames] = useState<Record<number, string>>({})
  const closeRef = useRef(onClose)
  closeRef.current = onClose

  const confirm = () => {
    const m = assignRef.current
    const slots = Object.keys(m).map(Number)
    setManualAssign(slots.length ? m : null)
    if (slots.length) {
      const st = useGameStore.getState()
      const need = Math.min(8, Math.max(...slots) + 1)
      if (st.playerCount < need) st.setPlayerCount(need)
      for (const sl of slots) { const id = ALL_FIGHTER_IDS[sl]; if (id && st.cpu[id] > 0) st.setCpu(id, 0) }
    }
    sfx('select')
    closeRef.current()
  }
  const confirmRef = useRef(confirm)
  confirmRef.current = confirm

  useEffect(() => {
    let raf = 0
    const prev: Record<number, { lr: boolean; a: boolean; b: boolean }> = {}
    for (const p of navigator.getGamepads?.() ?? []) if (p) prev[p.index] = { lr: !!(p.buttons[4]?.pressed && p.buttons[5]?.pressed), a: !!p.buttons[0]?.pressed, b: !!p.buttons[1]?.pressed }
    const loop = () => {
      const nm: Record<number, string> = {}
      for (const p of navigator.getGamepads?.() ?? []) {
        if (!p || !p.connected) continue
        nm[p.index] = p.id.replace(/\s*\(.*$/, '').slice(0, 60) || 'Gamepad'
        const lr = !!(p.buttons[4]?.pressed && p.buttons[5]?.pressed)
        const a = !!p.buttons[0]?.pressed
        const b = !!p.buttons[1]?.pressed
        const pv = prev[p.index] ?? { lr: false, a: false, b: false }
        if (lr && !pv.lr) {
          const cur = assignRef.current
          const had = Object.entries(cur).find(([, gi]) => gi === p.index)
          if (had) { const n2 = { ...cur }; delete n2[Number(had[0])]; setAssign(n2); sfx('ui') }
          else {
            let slot = 0
            while (slot < ASSIGN_SLOTS && cur[slot] !== undefined) slot++
            if (slot < ASSIGN_SLOTS) { setAssign({ ...cur, [slot]: p.index }); sfx('select') }
          }
        } else if (!lr) {
          if (a && !pv.a) { confirmRef.current(); return }
          if (b && !pv.b) { sfx('ui'); closeRef.current(); return }
        }
        prev[p.index] = { lr, a, b }
      }
      setNames((o) => (JSON.stringify(o) === JSON.stringify(nm) ? o : nm))
      raf = requestAnimationFrame(loop)
    }
    raf = requestAnimationFrame(loop)
    const onKey = (e: KeyboardEvent) => {
      if (e.code === 'Enter') { e.preventDefault(); confirmRef.current() }
      else if (e.code === 'Escape' || e.code === 'Backspace') { e.preventDefault(); closeRef.current() }
    }
    window.addEventListener('keydown', onKey)
    return () => { cancelAnimationFrame(raf); window.removeEventListener('keydown', onKey) }
  }, [])

  const nConn = Object.keys(names).length
  const Key = ({ k }: { k: string }) => <span className="inline-flex h-8 w-9 items-center justify-center rounded-lg bg-yellow-300 text-lg font-black text-black shadow">{k}</span>
  return (
    <div data-cursor-ui className="ui-fade pointer-events-auto absolute inset-0 z-[70] flex flex-col bg-black/85 backdrop-blur-md text-white select-none">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/15 bg-black/75 px-6 py-4">
        <div className="flex items-center gap-3">
          <span className="rounded bg-yellow-300 px-2 py-0.5 text-xs font-black tracking-widest text-black uppercase">GAMEPAD PAIRING</span>
          <span className="text-lg font-black tracking-wide">🎮 手把多人配對</span>
        </div>
        <div className="rounded-xl border border-white/15 bg-white/5 px-4 py-1.5 text-xs sm:text-sm text-white/80">
          每人一支手把。同時按 L + R 就會加入，下一位玩家依序遞補。鍵盤不須配對。
        </div>
      </div>
      <div className="flex flex-1 flex-col items-center justify-center gap-6 px-4">
        <div className="flex items-center gap-3 text-xl font-black">
          在想使用的手把上按下 <Key k="L" /> + <Key k="R" />
        </div>
        <div className="grid w-full max-w-5xl grid-cols-2 gap-3 sm:grid-cols-4">
          {Array.from({ length: ASSIGN_SLOTS }, (_, i) => {
            const gi = assign[i]
            const on = gi !== undefined
            const col = PLAYER_COLORS[ALL_FIGHTER_IDS[i]]
            return (
              <div
                key={i}
                className={`flex h-28 flex-col items-center justify-center rounded-2xl border-2 backdrop-blur-sm transition-all ${on ? 'bg-black/70 shadow-2xl scale-[1.03]' : 'border-white/15 bg-white/5 opacity-75'}`}
                style={on ? { borderColor: col, boxShadow: `0 0 0 1px ${col}66` } : undefined}
              >
                <div className="text-4xl font-black italic" style={{ color: on ? col : 'rgba(255,255,255,0.3)' }}>P{i + 1}</div>
                {on ? <div className="mt-1 max-w-full px-2 text-center text-xs font-bold leading-tight text-white line-clamp-2 break-words" title={names[gi]}>🎮 {(names[gi] ?? '手把').replace(/\s*\(.*$/, '').replace(/\s*Vendor:.*$/i, '') || '手把'}</div> : <div className="mt-1 text-xs font-bold text-white/40">未配對</div>}
              </div>
            )
          })}
        </div>
        <div className="flex items-center gap-2 text-base font-bold text-white/85">
          完成後請按 <span className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-yellow-300 text-sm font-black text-black">A</span>
        </div>
        <div className="flex items-center gap-3 text-sm">
          <button type="button" onClick={() => confirmRef.current()} className="rounded-xl bg-yellow-300 px-6 py-2 font-black text-black hover:bg-yellow-200 transition shadow-lg shadow-yellow-500/20">完成</button>
          <button type="button" onClick={() => { setManualAssign(null); sfx('ui'); closeRef.current() }} className="rounded-xl border border-white/20 bg-white/10 px-5 py-2 font-bold text-white hover:bg-white/20 transition">重設為自動分配</button>
          <button type="button" onClick={() => { sfx('ui'); closeRef.current() }} className="rounded-xl border border-white/20 bg-white/10 px-5 py-2 font-bold text-white hover:bg-white/20 transition">返回</button>
        </div>
      </div>
      <div className="flex h-12 items-center justify-between border-t border-white/15 bg-black/75 px-6 text-xs text-white/75">
        <span>{nConn > 0 ? `偵測到 ${nConn} 支手把` : '未偵測到手把，請先按任一按鈕'}</span>
        <span><span className="mr-1.5 inline-flex h-5 w-5 items-center justify-center rounded-full bg-white/20 text-[11px] font-black text-white">B</span>返回</span>
      </div>
    </div>
  )
}

const KIND_LABEL = { xbox: 'Xbox', ps: 'PlayStation', nintendo: 'Nintendo / Joy-Con', generic: '通用手把' } as const
const KIND_KEYS = {
  xbox: 'B 普攻・A 特招・X/Y 跳・LT/RT 防禦',
  ps: '○ 普攻・✕ 特招・□/△ 跳・L2/R2 防禦',
  nintendo: 'A 普攻・B 特招・X/Y 跳・ZL/ZR 防禦',
  generic: '右鍵 攻擊・下鍵 技能1・左/上鍵 跳・LT/RT 防禦',
} as const

type Step = { label: string; kind: 'axisX' | 'axisY' | 'button'; btn?: Btn }
const STEPS: Step[] = [
  { label: '把搖桿「向左」推到底', kind: 'axisX' },
  { label: '把搖桿「向上」推到底', kind: 'axisY' },
  { label: '按下「跳躍」鍵', kind: 'button', btn: 'jump' },
  { label: '按下「攻擊」鍵', kind: 'button', btn: 'attack' },
  { label: '按下「技能1」鍵', kind: 'button', btn: 'skill1' },
  { label: '按下「大招」鍵', kind: 'button', btn: 'ult' },
  { label: '按下「防禦」鍵', kind: 'button', btn: 'shield' },
  { label: '按下「抓人」鍵', kind: 'button', btn: 'grab' },
]

/** 手把按鍵綁定精靈：適用任何手把（含非標準映射的單支 Joy-Con） */
function PadWizard({ id, onClose }: { id: FighterId; onClose: () => void }) {
  const [step, setStep] = useState(0)
  const [padFound, setPadFound] = useState(() => !!getPad(id))
  const closeRef = useRef(onClose)
  closeRef.current = onClose // Menu 重繪時 onClose 會是新函式；用 ref 避免精靈每次重繪都被重置而永遠偵測不到
  useEffect(() => {
    const map: PadMap = { btn: {} }
    let i = 0
    let base: ReturnType<typeof captureBase> | null = getPad(id) ? captureBase(id) : null
    let wait = performance.now() + 350
    let raf = 0
    const loop = () => {
      const p = getPad(id)
      if (!p) {
        setPadFound(false)
        base = null
        raf = requestAnimationFrame(loop)
        return
      }
      if (!base) {
        setPadFound(true)
        base = captureBase(id)
        wait = performance.now() + 350
        raf = requestAnimationFrame(loop)
        return
      }
      const st = STEPS[i]
      if (performance.now() > wait) {
        let ok = false
        if (st.kind === 'axisX') { const r = captureAxis(id, base); if (r) { map.ax = r; ok = true } }
        else if (st.kind === 'axisY') { const r = captureAxis(id, base); if (r) { map.ay = r; ok = true } }
        else { const r = captureButton(id, base); if (r !== null) { map.btn![st.btn!] = r; ok = true } }
        if (ok) {
          i++
          if (i >= STEPS.length) { saveMap(p, map); closeRef.current(); return }
          setStep(i); base = captureBase(id); wait = performance.now() + 400
        }
      }
      raf = requestAnimationFrame(loop)
    }
    raf = requestAnimationFrame(loop)
    return () => cancelAnimationFrame(raf)
  }, [id])
  return (
    <div className="ui-fade pointer-events-auto absolute inset-0 z-40 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4 text-white">
      <div className="ui-pop w-full max-w-md rounded-2xl border-2 border-yellow-300/70 bg-black/80 p-6 backdrop-blur-md text-center shadow-2xl space-y-4">
        <div className="text-xs font-black tracking-widest text-yellow-300 uppercase">GAMEPAD SETUP</div>
        <div className="text-lg font-black">{id.toUpperCase()} 手把按鍵綁定 {padFound ? '' : '（找不到手把，請先接上並按任一鍵）'}</div>
        <div className="rounded-xl border border-white/15 bg-white/5 px-4 py-4 text-2xl sm:text-3xl font-black text-yellow-300">{STEPS[step].label}</div>
        <div className="h-2 w-full overflow-hidden rounded-full bg-white/10">
          <div className="h-full bg-yellow-300 transition-all duration-200" style={{ width: `${((step + 1) / STEPS.length) * 100}%` }} />
        </div>
        <div className="text-xs font-mono font-bold text-white/60">步驟 {step + 1} / {STEPS.length}</div>
        <div className="flex justify-center gap-3 pt-1">
          <button className="rounded-xl border border-white/20 bg-white/10 px-5 py-2 text-sm font-bold text-white hover:bg-white/20 transition" onClick={onClose}>取消</button>
          <button className="rounded-xl border border-rose-400/50 bg-rose-500/25 px-5 py-2 text-sm font-black text-rose-200 hover:bg-rose-500/40 transition" onClick={() => { const p = getPad(id); if (p) clearMap(p); onClose() }}>還原預設配置</button>
        </div>
      </div>
    </div>
  )
}

function PadInfo({ id, onSetup, compact = false }: { id: FighterId; onSetup: () => void; compact?: boolean }) {
  const [, tick] = useState(0)
  useEffect(() => { const t = setInterval(() => tick((n) => n + 1), 700); return () => clearInterval(t) }, [])
  const d = describePad(id)
  return (
    <div className={`mt-1.5 leading-snug text-white/70 ${compact ? 'text-[12px]' : 'text-[13px]'}`} onClick={(e) => e.stopPropagation()}>
      {d ? (
        <div className="flex items-center gap-1.5">
          <span className="font-bold text-emerald-300">🎮 手把{id === 'p1' || id === 'p2' ? ' ＋ ⌨️' : ''}</span>
          <button onClick={onSetup} className="rounded bg-white/15 px-2 py-0.5 hover:bg-white/25">設定手把</button>
        </div>
      ) : id === 'p1' || id === 'p2' ? (
        <span className="font-bold text-sky-300">{id === 'p1' ? '⌨️ 鍵盤（WASD）' : '🎮 請接手把'}</span>
      ) : null}
    </div>
  )
}

function CpuPicker({ id }: { id: FighterId }) {
  const lv = useGameStore((s) => s.cpu[id])
  const setCpu = useGameStore((s) => s.setCpu)
  const lvColor = lv >= 7 ? 'text-rose-300' : lv >= 4 ? 'text-yellow-300' : 'text-emerald-300'
  return (
    <div className="mt-1.5 flex items-center gap-1" onClick={(e) => e.stopPropagation()}>
      <button
        type="button"
        onClick={() => setCpu(id, 0)}
        className={`rounded px-2 py-1 text-[12px] font-bold transition ${lv === 0 ? 'bg-yellow-300 text-black' : 'bg-white/15 text-white/70 hover:bg-white/25'}`}
      >
        玩家
      </button>
      <button
        type="button"
        onClick={() => setCpu(id, lv > 0 ? lv : useGameStore.getState().cpuDefault)}
        className={`rounded px-2 py-1 text-[12px] font-bold transition ${lv > 0 ? 'bg-cyan-400 text-black' : 'bg-white/15 text-white/70 hover:bg-white/25'}`}
      >
        CPU
      </button>
      {lv > 0 && (
        <div className="ml-auto flex items-center gap-1 rounded bg-black/40 px-1 py-0.5 border border-white/15">
          <button
            type="button"
            disabled={lv <= 1}
            onClick={() => setCpu(id, lv - 1)}
            className="h-5 w-5 rounded bg-white/15 text-[13px] font-black hover:bg-white/25 disabled:opacity-30"
          >
            －
          </button>
          <span className={`min-w-[2.4rem] text-center text-[12px] font-black font-mono ${lvColor}`}>
            Lv.{lv}
          </span>
          <button
            type="button"
            disabled={lv >= 9}
            onClick={() => setCpu(id, lv + 1)}
            className="h-5 w-5 rounded bg-white/15 text-[13px] font-black hover:bg-white/25 disabled:opacity-30"
          >
            ＋
          </button>
        </div>
      )}
    </div>
  )
}

const FORM_OPTIONS: { id: StageForm; label: string; hint: string }[] = [
  { id: 'normal', label: '一般型態', hint: '原版專屬地形' },
  { id: 'battlefield', label: '戰場化', hint: '標準 3 層板' },
  { id: 'omega', label: '終點化 Ω', hint: '純平面無層板' },
]

function StagePicker({ onNext }: { onNext?: () => void }) {
  const stageId = useGameStore((s) => s.stageId)
  const selectStage = useGameStore((s) => s.selectStage)
  const stageForm = useGameStore((s) => s.stageForm)
  const setStageForm = useGameStore((s) => s.setStageForm)
  const activeStage = resolveStage(stageId, stageForm)
  const randomStage = useGameStore((s) => s.randomStage)
  const btnRefs = useRef<Partial<Record<StageId | 'random', HTMLButtonElement>>>({})
  const stageNetRole = useNetStore((s) => s.role)

  useEffect(() => {
    const key: StageId | 'random' = randomStage ? 'random' : stageId
    btnRefs.current[key]?.scrollIntoView({ block: 'nearest', behavior: 'smooth' })
  }, [stageId, randomStage])
  const stageCards: (StageId | 'random')[] = ['random', ...STAGE_IDS]
  const pickRandomStage = () => {
    if (isGuestNow()) { sfx('block'); return }
    const next = STAGE_IDS[Math.floor(Math.random() * STAGE_IDS.length)] ?? STAGE_IDS[0]
    selectStage(next, true)
    sfx('ui')
  }

  return (
    <div className="flex flex-col lg:flex-row items-stretch justify-center gap-4 max-w-6xl w-full px-3">
      {/* 左側：Smash Ultimate 風格當前地圖焦點預覽卡 ＋ 型態切換 */}
      <div className="w-full lg:w-80 shrink-0 rounded-2xl border-2 border-yellow-300/70 bg-black/65 p-3.5 backdrop-blur-md shadow-2xl flex flex-col justify-between gap-2.5">
        <div className="space-y-2">
          {stageNetRole !== 'offline' && (
            <div className="rounded-lg bg-yellow-300/20 px-2.5 py-1 text-center text-[13px] font-black text-yellow-200">
              {stageNetRole === 'guest' ? `👑 房主選擇的地圖：${randomStage ? 'RANDOM 隨機' : activeStage.theme.name}` : '👑 你是房主：由你選地圖'}
            </div>
          )}
          <div className="flex items-center justify-between text-[12px] font-black tracking-widest text-yellow-300 uppercase">
            <span>STAGE PREVIEW</span>
            {!randomStage && <span className="rounded bg-white/10 px-2 py-0.5 text-white/80">{activeStage.theme.subtitle}</span>}
          </div>
          <div className="overflow-hidden rounded-xl border-2 border-white/25 bg-black shadow-lg">
            <StagePreview id={randomStage ? 'random' : stageId} form={stageForm} className="w-full aspect-[2/1]" />
          </div>
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-xl font-black text-white truncate">{randomStage ? 'RANDOM 隨機地圖' : activeStage.theme.name}</h2>
          </div>
          <p className="text-xs text-white/75 leading-relaxed">{randomStage ? '🎲 每次進入戰鬥都會從全部地圖中隨機抽出一張！' : activeStage.theme.desc}</p>
          {!randomStage && (activeStage.gimmick ? (
            <div className="flex items-center gap-1.5 rounded-lg border border-white/15 bg-white/5 px-2.5 py-1.5 text-[13px] font-bold text-white/90">
              <span>⚡</span>
              <span className="text-white/60">專屬機關：</span>
              <span style={{ color: activeStage.gimmick.color }}>{activeStage.gimmick.name}</span>
            </div>
          ) : (
            <div className="rounded-lg border border-white/10 bg-white/5 px-2.5 py-1 text-[12px] font-semibold text-white/45">
              ⚡ 戰場化／終點化已關閉場地機關
            </div>
          ))}
        </div>

        {/* 場地型態切換：一般 / 戰場化 / 終點化 Ω */}
        <div className="space-y-1.5 border-t border-white/10 pt-2.5">
          <div className="text-[12px] font-bold text-white/55 tracking-wider">場地型態（保留美術外觀與背景）</div>
          <div className="grid grid-cols-3 gap-1.5">
            {FORM_OPTIONS.map((f) => {
              const on = stageForm === f.id
              return (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => { setStageForm(f.id); sfx('ui') }}
                  title={f.hint}
                  className={`rounded-lg px-1.5 py-1.5 text-center transition border ${on
                    ? 'border-yellow-300 bg-yellow-300 text-black font-black shadow'
                    : 'border-white/15 bg-white/10 text-white/80 hover:bg-white/20 font-bold'
                    }`}
                >
                  <div className="text-[13px] leading-tight">{f.label}</div>
                  <div className={`text-[11px] leading-tight mt-0.5 ${on ? 'text-black/70' : 'text-white/45'}`}>{f.hint}</div>
                </button>
              )
            })}
          </div>
        </div>
      </div>

      {/* 右側：Smash Ultimate 風格高密度場地選擇矩陣（左上角為隨機） */}
      <div className="flex-1 rounded-2xl border-2 border-white/20 bg-black/70 p-2 shadow-2xl max-h-[54vh] overflow-y-auto">
        <div className="grid grid-cols-3 sm:grid-cols-6 gap-1">
          {stageCards.map((item) => {
            if (item === 'random') {
              return (
                <button
                  key="random"
                  data-pick="stage:random"
                  ref={(el) => { if (el) btnRefs.current['random'] = el }}
                  type="button"
                  onClick={() => {
                    // 點一下「隨機」就選好並直接進下一步（以前要先點選、再點一次才會往下）
                    if (!randomStage) pickRandomStage()
                    else sfx('ui')
                    onNext?.()
                  }}
                  onDoubleClick={() => onNext?.()}
                  className={`relative overflow-hidden border-[1.5px] border-black bg-slate-900 group cursor-pointer focus:outline-none transition-transform ${randomStage
                    ? 'ring-2 ring-inset ring-yellow-300 z-10 scale-[1.03]'
                    : 'opacity-85 hover:opacity-100 hover:ring-1 hover:ring-white/50'
                    }`}
                >
                  <StagePreview id="random" className="w-full aspect-[2/1] object-cover transition-transform duration-150 group-hover:scale-105" />
                  {randomStage && (
                    <span className="absolute top-1 left-1 rounded bg-yellow-300 px-1 py-0 text-[11px] font-black text-black shadow">
                      OK
                    </span>
                  )}
                  <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/90 via-black/45 to-transparent px-1.5 pb-1 pt-2 text-center">
                    <div className="text-xs font-black text-yellow-300 leading-none" style={NAME_STROKE}>RANDOM 隨機</div>
                  </div>
                </button>
              )
            }
            const st = STAGES[item]!
            const active = !randomStage && stageId === item
            return (
              <button
                key={item}
                data-pick={`stage:${item}`}
                ref={(el) => { if (el) btnRefs.current[item] = el }}
                type="button"
                onClick={() => {
                  if (isGuestNow()) { sfx('block'); return }
                  if (active && onNext) onNext()
                  else selectStage(item)
                  sfx('ui')
                }}
                onDoubleClick={() => onNext?.()}
                className={`relative overflow-hidden border-[1.5px] border-black bg-black group cursor-pointer focus:outline-none transition-transform ${active
                  ? 'ring-2 ring-inset ring-yellow-300 z-10 scale-[1.03]'
                  : 'opacity-85 hover:opacity-100 hover:ring-1 hover:ring-white/50'
                  }`}
              >
                <StagePreview id={item} form={stageForm} className="w-full aspect-[2/1] object-cover transition-transform duration-150 group-hover:scale-105" />
                <span
                  className="absolute top-1 right-1 h-2.5 w-2.5 rounded-full border border-black/60 shadow"
                  style={{ backgroundColor: CHARACTERS[item].color }}
                />
                {active && (
                  <span className="absolute top-1 left-1 rounded bg-yellow-300 px-1 py-0 text-[11px] font-black text-black shadow">
                    OK
                  </span>
                )}
                <div
                  className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/90 via-black/45 to-transparent px-1 pb-1 pt-3 text-center"
                  style={NAME_STROKE}
                >
                  <div className="text-[13px] sm:text-xs font-black text-white leading-none truncate">
                    {st.theme.name}
                  </div>
                </div>
              </button>
            )
          })}
        </div>
      </div>
    </div>
  )
}

function HelpModal({ onClose }: { onClose: () => void }) {
  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => { if (e.code === 'Escape') onClose() }
    window.addEventListener('keydown', handleKey)
    return () => window.removeEventListener('keydown', handleKey)
  }, [onClose])

  return (
    <div
      className="ui-fade pointer-events-auto absolute inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4"
      onClick={onClose}
    >
      <div
        className="relative max-w-4xl w-full max-h-[90vh] overflow-y-auto rounded-2xl bg-black/80 backdrop-blur-md border-2 border-white/20 p-5 text-white shadow-2xl space-y-4"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-white/10 pb-3">
          <div className="text-base font-black tracking-wider flex items-center gap-2.5">
            <span className="rounded bg-yellow-300 px-2 py-0.5 text-[11px] font-black tracking-widest text-black uppercase">GUIDE</span>
            <span>📖 操作指南與戰鬥技巧</span>
          </div>
          <button onClick={onClose} className="rounded-xl border border-white/20 bg-white/10 px-3 py-1 text-xs font-bold hover:bg-white/20 transition-colors">
            ✕ 關閉 (Esc)
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5 text-xs">
          <div className="rounded-xl bg-white/5 p-3.5 space-y-2.5 border border-white/5">
            <div className="font-bold text-yellow-300 flex items-center gap-1.5">
              <span>⌨️</span> 鍵盤圖解配置（P1）
            </div>
            {/* 鍵盤視覺圖解 SVG */}
            <svg viewBox="0 0 360 128" className="w-full rounded-lg bg-[#0b1020] border border-white/10 p-1">
              <text x="12" y="16" fontSize="9" fontWeight="900" fill="#f87171">P1 左側移動 / 跳躍</text>
              {/* W A S D */}
              <rect x="44" y="24" width="26" height="24" rx="4" fill="#1e293b" stroke="#f87171" strokeWidth="1.5" />
              <text x="57" y="40" textAnchor="middle" fontSize="11" fontWeight="900" fill="#fff">W</text>
              <rect x="14" y="52" width="26" height="24" rx="4" fill="#1e293b" stroke="#f87171" strokeWidth="1.5" />
              <text x="27" y="68" textAnchor="middle" fontSize="11" fontWeight="900" fill="#fff">A</text>
              <rect x="44" y="52" width="26" height="24" rx="4" fill="#1e293b" stroke="#f87171" strokeWidth="1.5" />
              <text x="57" y="68" textAnchor="middle" fontSize="11" fontWeight="900" fill="#fff">S</text>
              <rect x="74" y="52" width="26" height="24" rx="4" fill="#1e293b" stroke="#f87171" strokeWidth="1.5" />
              <text x="87" y="68" textAnchor="middle" fontSize="11" fontWeight="900" fill="#fff">D</text>
              {/* Space / Shift */}
              <rect x="14" y="84" width="86" height="22" rx="4" fill="#1e293b" stroke="#94a3b8" strokeWidth="1.2" />
              <text x="57" y="99" textAnchor="middle" fontSize="9" fontWeight="800" fill="#cbd5e1">SPACE 跳躍</text>

              <text x="135" y="16" fontSize="9" fontWeight="900" fill="#fde047">P1 右側招式區</text>
              {/* I / O */}
              <rect x="150" y="24" width="32" height="26" rx="4" fill="#4c1d95" stroke="#c084fc" strokeWidth="1.5" />
              <text x="166" y="37" textAnchor="middle" fontSize="10" fontWeight="900" fill="#fff">I</text>
              <text x="166" y="46" textAnchor="middle" fontSize="7" fontWeight="700" fill="#e9d5ff">大招</text>
              <rect x="188" y="24" width="36" height="26" rx="4" fill="#064e3b" stroke="#34d399" strokeWidth="1.5" />
              <text x="206" y="37" textAnchor="middle" fontSize="10" fontWeight="900" fill="#fff">O</text>
              <text x="206" y="46" textAnchor="middle" fontSize="7" fontWeight="700" fill="#a7f3d0">防禦</text>
              {/* J K L */}
              <rect x="134" y="56" width="32" height="28" rx="4" fill="#7f1d1d" stroke="#f87171" strokeWidth="1.5" />
              <text x="150" y="70" textAnchor="middle" fontSize="11" fontWeight="900" fill="#fff">J</text>
              <text x="150" y="80" textAnchor="middle" fontSize="7" fontWeight="700" fill="#fecaca">普攻</text>
              <rect x="170" y="56" width="32" height="28" rx="4" fill="#78350f" stroke="#fbbf24" strokeWidth="1.5" />
              <text x="186" y="70" textAnchor="middle" fontSize="11" fontWeight="900" fill="#fff">K</text>
              <text x="186" y="80" textAnchor="middle" fontSize="7" fontWeight="700" fill="#fde68a">特招</text>
              <rect x="206" y="56" width="32" height="28" rx="4" fill="#134e4a" stroke="#2dd4bf" strokeWidth="1.5" />
              <text x="222" y="70" textAnchor="middle" fontSize="11" fontWeight="900" fill="#fff">E</text>
              <text x="222" y="80" textAnchor="middle" fontSize="7" fontWeight="700" fill="#99f6e4">抓取</text>

              <text x="180" y="120" textAnchor="middle" fontSize="8" fontWeight="700" fill="#94a3b8">小技巧：地面同時按 普攻(J) + 特招(K) = 蓄力重擊！</text>
            </svg>
            <div className="space-y-1 text-white/80 text-[13px] leading-relaxed">
              <div><strong className="text-red-400">P1：</strong>WASD 移動 / 跳躍（Space 亦可）· <strong>S</strong> 穿層板 / 快墜 · <strong>Shift / O</strong> 防禦閃避</div>
              <div><strong className="text-blue-400">其他玩家：</strong>用手把（左搖桿移動，不需要右搖桿）</div>
            </div>
          </div>

          <div className="rounded-xl bg-white/5 p-3.5 space-y-2.5 border border-white/5">
            <div className="font-bold text-emerald-300 flex items-center gap-1.5">
              <span>🎮</span> 手把／搖桿圖解（大亂鬥佈局）
            </div>
            {/* 手把視覺圖解 SVG */}
            <svg viewBox="0 0 360 128" className="w-full rounded-lg bg-[#0b1020] border border-white/10 p-1">
              {/* 肩鍵 LT/LB & RT/RB */}
              <rect x="78" y="16" width="52" height="14" rx="4" fill="#064e3b" stroke="#34d399" strokeWidth="1.3" />
              <text x="104" y="26" textAnchor="middle" fontSize="8" fontWeight="900" fill="#a7f3d0">LB / LT 防禦</text>
              <rect x="230" y="16" width="52" height="14" rx="4" fill="#064e3b" stroke="#34d399" strokeWidth="1.3" />
              <text x="256" y="26" textAnchor="middle" fontSize="8" fontWeight="900" fill="#a7f3d0">RB / RT 防禦</text>

              {/* 手把本體輪廓 */}
              <path d="M90,34 L270,34 C294,34 310,60 302,102 C298,116 280,118 268,104 L244,82 L116,82 L92,104 C80,118 62,116 58,102 C50,60 66,34 90,34 Z" fill="#1e293b" stroke="#64748b" strokeWidth="2" />

              {/* 左搖桿 */}
              <circle cx="108" cy="58" r="14" fill="#0f172a" stroke="#f87171" strokeWidth="2" />
              <text x="108" y="61" textAnchor="middle" fontSize="8" fontWeight="900" fill="#fca5a5">L搖桿</text>
              <text x="42" y="56" textAnchor="middle" fontSize="8" fontWeight="800" fill="#fca5a5">移動/跳</text>
              <text x="42" y="67" textAnchor="middle" fontSize="7" fontWeight="700" fill="#94a3b8">下推穿板</text>

              {/* Start */}
              <rect x="170" y="48" width="20" height="8" rx="3" fill="#475569" />
              <text x="180" y="43" textAnchor="middle" fontSize="7" fontWeight="800" fill="#cbd5e1">START 暫停</text>

              {/* ABXY 按鍵 */}
              <circle cx="256" cy="44" r="6.5" fill="#1e293b" stroke="#cbd5e1" strokeWidth="1.2" />
              <text x="256" y="47" textAnchor="middle" fontSize="7" fontWeight="900" fill="#fff">Y</text>
              <circle cx="241" cy="56" r="6.5" fill="#1e293b" stroke="#cbd5e1" strokeWidth="1.2" />
              <text x="241" y="59" textAnchor="middle" fontSize="7" fontWeight="900" fill="#fff">X</text>
              <circle cx="271" cy="56" r="6.5" fill="#7f1d1d" stroke="#f87171" strokeWidth="1.4" />
              <text x="271" y="59" textAnchor="middle" fontSize="7" fontWeight="900" fill="#fff">B</text>
              <circle cx="256" cy="68" r="6.5" fill="#78350f" stroke="#fbbf24" strokeWidth="1.4" />
              <text x="256" y="71" textAnchor="middle" fontSize="7" fontWeight="900" fill="#fff">A</text>

              {/* 右側標籤 */}
              <text x="326" y="44" textAnchor="middle" fontSize="7.5" fontWeight="800" fill="#e2e8f0">X/Y 跳躍</text>
              <text x="326" y="58" textAnchor="middle" fontSize="7.5" fontWeight="800" fill="#fca5a5">B/○ 普攻</text>
              <text x="326" y="72" textAnchor="middle" fontSize="7.5" fontWeight="800" fill="#fde047">A/✕ 特招</text>
              <text x="180" y="120" textAnchor="middle" fontSize="8" fontWeight="700" fill="#94a3b8">L3 / R3 按下搖桿 = 大招 · 持大招球時 A/✕ 直接施放</text>
            </svg>
            <div className="space-y-1 text-white/80 text-[13px] leading-relaxed">
              <div><strong className="text-emerald-300">LT / RT / LB / RB：</strong>防禦（左或右皆可），防禦中推左搖桿＝翻滾／閃避</div>
              <div><strong className="text-blue-300">只用左搖桿＋按鍵：</strong>遊戲不需要右搖桿，單支 Joy-Con 也能玩</div>
            </div>
          </div>
        </div>

        <div className="rounded-xl bg-white/5 p-4 space-y-2 text-sm border border-white/5 text-white/90">
          <div className="text-base font-bold text-amber-300 flex items-center gap-1.5">
            <span>⚡</span> 進階戰鬥機制
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-5 gap-y-1.5 text-white/85 text-sm">
            <div>• <strong className="text-white">方向招式：</strong>方向（左右/上/下）＋普攻或特招</div>
            <div>• <strong className="text-white">蓄力重擊：</strong><span className="text-yellow-300">僅限地面</span>普攻＋特招同按，蓄滿後按住不放可等待放開再出招！</div>
            <div>• <strong className="text-white">地面閃避：</strong>防禦中按左右＝翻滾，按下＝原地閃避</div>
            <div>• <strong className="text-white">空中閃避：</strong>空中按防禦（落地前限一次）</div>
            <div>• <strong className="text-white">邊緣抓邊：</strong>落出場外靠近邊緣自動抓邊（按住下不抓）</div>
            <div>• <strong className="text-white">大招球：</strong>打破<span className="text-yellow-300">大招球</span>即獲大招資格（球有 40 點耐久，吃的傷害越高破得越快）</div>
            <div>• <strong className="text-white">空中招式：</strong>空中無方向＋普攻＝360°迴踢；空中下＋普攻＝隕石扣殺</div>
            <div>• <strong className="text-white">投射物反射：</strong>反擊型下特招可將敵方子彈 1.4 倍加速彈回</div>
          </div>
          <div className="pt-2 border-t border-white/10 text-sm text-white/85 space-y-1">
            <div className="font-bold text-base text-cyan-300">🔋 角色頭像下方的「專屬充能條」是什麼？</div>
            <div>部分角色擁有專屬充能條（攻擊／受擊或隨時間累積至 <span className="text-yellow-300">100%</span> 觸發）：</div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-5 gap-y-1 text-sm text-white/80">
              <div>• <strong className="text-red-300">極限 / K.O. 條：</strong>集滿後強化下一次特招或普攻擊飛</div>
              <div>• <strong className="text-purple-300">覺醒條：</strong>超過 50% 自動覺醒（擴大判定＋覺醒波）</div>
              <div>• <strong className="text-sky-300">波導背水條：</strong>自身 % 越高傷害越強</div>
              <div>• <strong className="text-amber-300">魔力條：</strong>自動回魔，75% 以上施放特招自動增傷</div>
            </div>
          </div>
        </div>

        <div className="flex justify-between items-center text-[13px] text-white/50 pt-1">
          <span>快捷鍵：<strong className="text-white/80">Esc/P</strong> 暫停 · <strong className="text-white/80">M</strong> 靜音 · <strong className="text-white/80">B</strong> 切換 BGM · <strong className="text-white/80">H</strong> 判定框 · <strong className="text-white/80">U</strong> 測試大招</span>
          <button onClick={onClose} className="rounded-lg bg-yellow-300 px-5 py-1.5 font-bold text-black hover:bg-yellow-200 transition-colors">
            我知道了
          </button>
        </div>
      </div>
    </div>
  )
}

type MoveEntry =
  | { kind: 'skill'; key: string; code: string; input: string }
  | { kind: 'static'; code: string; name: string; input: string; damage: string; kb: string; note: string }

const MOVE_SECTIONS: { title: string; badge: string; color: string; items: MoveEntry[] }[] = [
  {
    title: '通常攻擊・強攻擊（Ground & Tilts）',
    badge: 'A',
    color: '#38bdf8',
    items: [
      { kind: 'skill', key: 'attack', code: '弱攻擊', input: '普攻' },
      { kind: 'skill', key: 'attack:side', code: '橫強攻', input: '←/→ + 普攻' },
      { kind: 'skill', key: 'attack:up', code: '上強攻', input: '↑ + 普攻' },
      { kind: 'skill', key: 'attack:down', code: '下強攻', input: '↓ + 普攻' },
    ],
  },
  {
    title: '猛擊（Smash Attacks — 地面高擊飛終結技）',
    badge: 'SMASH',
    color: '#f97316',
    items: [
      { kind: 'skill', key: 'smash', code: '橫猛擊', input: '地面 ←/→ + 普攻+特招' },
      { kind: 'skill', key: 'smash:up', code: '上猛擊', input: '地面 ↑ + 普攻+特招' },
      { kind: 'skill', key: 'smash:down', code: '下猛擊', input: '地面 ↓ + 普攻+特招' },
    ],
  },
  {
    title: '空中攻擊（Aerials — 空中限定）',
    badge: 'AIR',
    color: '#22d3ee',
    items: [
      { kind: 'static', code: 'N-Air', name: '空中旋轉迴踢', input: '空中無方向 + 普攻', damage: '8%+', kb: '7+8× (360°)', note: '🌀 全方位空中踢擊，快速打斷貼身追擊' },
      { kind: 'static', code: 'D-Air', name: '空中下擊・隕石扣殺', input: '空中 ↓ + 普攻', damage: '10%+', kb: '10+12× (↓)', note: '☄️ 隕石扣殺！命中空中敵人垂直砸落場外' },
    ],
  },
  {
    title: '必殺技（Specials）',
    badge: 'B',
    color: '#a855f7',
    items: [
      { kind: 'skill', key: 'skill1', code: 'NB 通常必殺', input: '特招 (K)' },
      { kind: 'skill', key: 'skill1:side', code: '橫B 橫必殺', input: '←/→ + 特招' },
      { kind: 'skill', key: 'skill1:up', code: '上B 回場必殺', input: '↑ + 特招' },
      { kind: 'skill', key: 'skill1:down', code: '下B 下必殺', input: '↓ + 特招' },
      { kind: 'skill', key: 'skill2', code: '特招2', input: '原地長按特招 (K，約0.45秒)' },
    ],
  },
  {
    title: '最終絕招與基礎行動（Final Smash & Core）',
    badge: 'FS',
    color: '#eab308',
    items: [
      { kind: 'skill', key: 'ult', code: '最終絕招', input: '打破大招球後按特招' },
      { kind: 'static', code: 'GRAB', name: '抓取 / 投擲', input: '靠近按抓取鍵', damage: '投技', kb: '依方向', note: '🤏 破除防禦！抓到後可依方向鍵往左/右/上/下投擲' },
      { kind: 'static', code: 'SHIELD', name: '護盾 / 完美防禦', input: '按住防禦鍵', damage: '減傷', kb: '無敵', note: '🛡️ 舉盾防禦攻擊；受擊瞬間舉盾觸發完美防禦' },
    ],
  },
]

function MoveDiagram({ kind, color, accent = '#38bdf8', small = false }: { kind: string; color: string; accent?: string; small?: boolean }) {
  return (
    <svg viewBox="0 0 76 48" className={`${small ? 'h-14 w-[88px]' : 'h-20 w-32'} shrink-0 rounded-xl border border-white/20 bg-[#090d16]`}>
      {/* 地板基準線 */}
      <line x1="6" y1="40" x2="70" y2="40" stroke="#334155" strokeWidth="2" strokeLinecap="round" />
      {kind === 'nair' ? (
        <>
          <circle cx="38" cy="22" r="5" fill={color} />
          <circle cx="38" cy="22" r="14" fill="none" stroke="#38bdf8" strokeWidth="2.5" strokeDasharray="6 3" />
          <path d="M50,15 L55,22 L48,25" fill="none" stroke="#fde047" strokeWidth="1.8" />
        </>
      ) : kind === 'dair' ? (
        <>
          <circle cx="38" cy="14" r="5" fill={color} />
          <path d="M38,20 L38,37 M32,31 L38,38 L44,31" fill="none" stroke="#f97316" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
          <ellipse cx="38" cy="36" rx="12" ry="3.5" fill="none" stroke="#fbbf24" strokeWidth="1.6" />
        </>
      ) : kind === 'grab' ? (
        <>
          <circle cx="24" cy="32" r="5" fill={color} />
          <circle cx="44" cy="32" r="4.5" fill="#94a3b8" />
          <line x1="29" y1="32" x2="39" y2="32" stroke="#fde047" strokeWidth="2.5" />
          <path d="M44,24 L44,12 M52,32 L64,26" fill="none" stroke="#38bdf8" strokeWidth="2" strokeLinecap="round" />
        </>
      ) : kind === 'shield' ? (
        <>
          <circle cx="38" cy="32" r="5" fill={color} />
          <circle cx="38" cy="30" r="13" fill="#38bdf833" stroke="#38bdf8" strokeWidth="2" />
          <path d="M16,24 L24,28" stroke="#f87171" strokeWidth="2" strokeLinecap="round" />
          <path d="M24,28 L18,16" stroke="#fde047" strokeWidth="1.8" strokeDasharray="2 2" />
        </>
      ) : kind === 'ult' ? (
        <>
          <circle cx="18" cy="32" r="5" fill={color} />
          <polygon points="24,22 72,10 72,38 24,34" fill={color} opacity="0.35" />
          <line x1="23" y1="28" x2="70" y2="24" stroke="#fde047" strokeWidth="3.5" strokeLinecap="round" />
          <circle cx="60" cy="24" r="7" fill="none" stroke="#ffffff" strokeWidth="1.8" />
        </>
      ) : kind === 'up' ? (
        <>
          <circle cx="30" cy="34" r="4" fill={color} opacity="0.4" />
          <path d="M30,34 Q36,20 44,10" fill="none" stroke={accent} strokeWidth="2.5" strokeDasharray="4 2" />
          <circle cx="44" cy="12" r="5" fill={color} />
          <path d="M38,14 L44,8 L50,14" fill="none" stroke="#fde047" strokeWidth="2" strokeLinecap="round" />
        </>
      ) : kind === 'down' ? (
        <>
          <circle cx="38" cy="32" r="5" fill={color} />
          <circle cx="38" cy="30" r="14" fill="none" stroke={accent} strokeWidth="2.2" />
          <ellipse cx="38" cy="38" rx="22" ry="4" fill="none" stroke={color} strokeWidth="1.8" opacity="0.85" />
        </>
      ) : kind === 'proj' ? (
        <>
          <circle cx="18" cy="32" r="5" fill={color} />
          <line x1="25" y1="30" x2="54" y2="30" stroke={accent} strokeWidth="2.4" strokeDasharray="5 2" />
          <circle cx="60" cy="30" r="5.5" fill={accent} />
          <circle cx="60" cy="30" r="9" fill="none" stroke="#fde047" strokeWidth="1.4" opacity="0.7" />
        </>
      ) : kind === 'beam' ? (
        <>
          <circle cx="16" cy="32" r="5" fill={color} />
          <rect x="22" y="25" width="48" height="10" rx="5" fill={accent} opacity="0.4" />
          <line x1="23" y1="30" x2="68" y2="30" stroke="#ffffff" strokeWidth="2.6" strokeLinecap="round" />
        </>
      ) : kind === 'smash' ? (
        <>
          <circle cx="24" cy="32" r="5" fill={color} />
          <path d="M32,14 Q52,24 38,38" fill="none" stroke="#f97316" strokeWidth="4" strokeLinecap="round" />
          <path d="M46,28 L66,18 M60,17 L67,18 L63,24" fill="none" stroke="#fde047" strokeWidth="2" strokeLinecap="round" />
        </>
      ) : (
        <>
          <circle cx="24" cy="32" r="5" fill={color} />
          <path d="M32,18 Q48,26 36,38" fill="none" stroke={color} strokeWidth="3.2" strokeLinecap="round" />
          <path d="M44,28 L58,24" fill="none" stroke="#ffffff" strokeWidth="1.8" strokeLinecap="round" />
        </>
      )}
    </svg>
  )
}

function CharGuideModal({ initialChar, onClose }: { initialChar: CharacterId; onClose: () => void }) {
  const [selectedCid, setSelectedCid] = useState<CharacterId | null>(null)
  const [page, setPage] = useState(0)
  const [search, setSearch] = useState('')
  const [roleFilter, setRoleFilter] = useState<'all' | 'match' | 'duel' | 'group' | 'balance'>('all')
  const GUIDE_PAGES = ['角色簡介', '必殺技', '其他招式（普攻・猛擊・空中・基礎）']
  const goPage = (n: number) => { setPage(Math.max(0, Math.min(GUIDE_PAGES.length - 1, n))); sfx('ui') }
  useEffect(() => { setPage(0) }, [selectedCid])
  const stepChar = (delta: number) => {
    setSelectedCid((cur) => {
      const base = cur ?? initialChar
      const idx = CHARACTER_IDS.indexOf(base)
      return CHARACTER_IDS[(idx + delta + CHARACTER_IDS.length) % CHARACTER_IDS.length]
    })
    sfx('ui')
  }
  const goBack = () => { if (selectedCid) setSelectedCid(null); else onClose() }
  // 搖桿／鍵盤：左右換角色、上下換頁、A（或 Start）返回
  const padReady = useButtonsReleased(true)
  // 這場遊戲的角色（P1、P2…），以及各玩家游標目前指著哪個角色
  const matchSel = useGameStore((st) => st.selection)
  const matchCount = useGameStore((st) => st.playerCount)
  const inMatch: Partial<Record<CharacterId, number[]>> = {}
  ALL_FIGHTER_IDS.slice(0, matchCount).forEach((fid, i) => { const ch = matchSel[fid]; if (ch) (inMatch[ch] ??= []).push(i + 1) })
  const [hoverBy, setHoverBy] = useState<Record<string, CharacterId>>({})
  useEffect(() => {
    const onHover = (e: Event) => {
      const d = (e as CustomEvent<{ player: string; pick: string }>).detail
      if (d?.pick && d.pick in CHARACTERS) setHoverBy((h) => ({ ...h, [d.player]: d.pick as CharacterId }))
    }
    window.addEventListener('vcursor-hover', onHover)
    return () => window.removeEventListener('vcursor-hover', onHover)
  }, [])
  usePadMenu(padReady, goBack, (_id, dx, dy) => {
    if (!selectedCid) return
    if (dx) stepChar(dx)
    else if (dy) setPage((p) => Math.max(0, Math.min(GUIDE_PAGES.length - 1, p + dy)))
  }, goBack)
  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null
      const typing = t?.tagName === 'INPUT' || t?.tagName === 'TEXTAREA' || t?.isContentEditable
      if (e.code === 'Escape') {
        e.preventDefault()
        if (typing) { (t as HTMLInputElement).blur(); return }
        if (selectedCid) setSelectedCid(null)
        else onClose()
        return
      }
      if (typing || !selectedCid) return
      if (e.code === 'ArrowLeft') {
        e.preventDefault(); stepChar(-1)
      } else if (e.code === 'ArrowRight') {
        e.preventDefault(); stepChar(1)
      } else if (e.code === 'ArrowDown' || e.code === 'PageDown') {
        e.preventDefault(); goPage(page + 1)
      } else if (e.code === 'ArrowUp' || e.code === 'PageUp') {
        e.preventDefault(); goPage(page - 1)
      }
    }
    window.addEventListener('keydown', handleKey)
    return () => window.removeEventListener('keydown', handleKey)
  }, [onClose, selectedCid, page])

  const q = search.trim().toLowerCase()
  const visibleIds = CHARACTER_IDS.filter((id) => {
    if (roleFilter === 'match' && !inMatch[id]) return false
    if (roleFilter === 'duel' && !DUEL_FIGHTER_IDS.has(id)) return false
    if (roleFilter === 'group' && !GROUP_FIGHTER_IDS.has(id)) return false
    if (roleFilter === 'balance' && (DUEL_FIGHTER_IDS.has(id) || GROUP_FIGHTER_IDS.has(id))) return false
    if (!q) return true
    const ch = CHARACTERS[id]
    const sr = seriesOf(id)?.name ?? ''
    return ch.name.toLowerCase().includes(q) || SHORT_NAMES[id].toLowerCase().includes(q) || id.includes(q) || sr.toLowerCase().includes(q)
  })

  const cid = selectedCid ?? initialChar
  const c = CHARACTERS[cid]
  const g = c.guide
  const mechDef = getMechanicDef(cid)
  const srInfo = seriesOf(cid)
  const statBars = [
    { label: '攻擊威力', raw: c.damageMult ?? 1, fmt: `${Math.round((c.damageMult ?? 1) * 100)}%`, pct: Math.min(100, Math.round(((c.damageMult ?? 1) / 1.45) * 100)), color: '#fb7185' },
    { label: '移動敏捷', raw: c.speedMult ?? 1, fmt: `${Math.round((c.speedMult ?? 1) * 100)}%`, pct: Math.min(100, Math.round(((c.speedMult ?? 1) / 1.4) * 100)), color: '#38bdf8' },
    { label: '抗擊飛重量', raw: c.weightMult ?? 1, fmt: `${Math.round((c.weightMult ?? 1) * 100)}%`, pct: Math.min(100, Math.round(((c.weightMult ?? 1) / 1.5) * 100)), color: '#fbbf24' },
    { label: '空中跳躍段數', raw: c.extraJumps ?? 1, fmt: `${1 + (c.extraJumps ?? 1)} 段跳`, pct: Math.min(100, Math.round(((1 + (c.extraJumps ?? 1)) / 5) * 100)), color: '#4ade80' },
  ]

  return (
    <div
      className="ui-fade pointer-events-auto absolute inset-0 z-50 flex items-center justify-center bg-black/85 backdrop-blur-sm p-4"
      onClick={onClose}
    >
      <div
        className="ui-pop relative max-w-5xl w-full max-h-[90vh] flex flex-col rounded-2xl bg-black/80 backdrop-blur-md border-2 border-white/20 p-5 text-white shadow-2xl gap-3"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-2.5">
          <div className="text-base font-black tracking-wider flex items-center gap-2.5">
            <span className="rounded bg-yellow-300 px-2 py-0.5 text-[11px] font-black tracking-widest text-black uppercase">ROSTER</span>
            <span>🎓 角色圖鑑與招式解說</span>
            <span className="rounded-full border border-white/15 bg-white/5 px-2 py-0.5 text-[11px] font-bold text-white/70">
              {visibleIds.length} / {CHARACTER_IDS.length}
            </span>
          </div>
          <button onClick={onClose} className="rounded-xl border border-white/20 bg-white/10 px-3 py-1 text-xs font-bold hover:bg-white/20">
            ✕ 關閉 (Esc)
          </button>
        </div>

        {/* 搜尋與定位篩選列 */}
        <div className="flex flex-wrap items-center gap-2">
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="🔍 搜尋角色名稱、作品或代號…"
            className="min-w-[12rem] flex-1 rounded-xl border border-white/20 bg-black/60 px-3 py-1.5 text-xs font-bold text-white placeholder-white/40 focus:border-yellow-300 focus:outline-none"
          />
          {([
            ['all', '全部'],
            ['match', '本場參戰'],
            ['duel', '⚔️ 單挑'],
            ['group', '👥 群戰'],
            ['balance', '⚖️ 平衡'],
          ] as const).map(([k, lbl]) => (
            <button
              key={k}
              type="button"
              onClick={() => { sfx('ui'); setRoleFilter(k) }}
              className={`rounded-lg border px-2.5 py-1 text-xs font-black transition ${roleFilter === k ? 'border-yellow-300 bg-yellow-300 text-black' : 'border-white/15 bg-white/5 text-white/75 hover:bg-white/15'}`}
            >
              {lbl}
            </button>
          ))}
        </div>

        {/* 選角頁面同款大亂鬥方格頭像清單 */}
        <div className="overflow-y-auto pr-1 flex-1">
          <div className="grid grid-cols-5 sm:grid-cols-8 md:grid-cols-10 gap-1 rounded-xl border-2 border-white/15 bg-black p-1.5">
            {visibleIds.map((id) => {
              const ch = CHARACTERS[id]
              const active = id === selectedCid
              const hoverers = Object.entries(hoverBy).filter(([, v]) => v === id).map(([k]) => k)
              const hov = hoverers.length > 0
              const hovColor = hov ? (PLAYER_COLORS[hoverers[0] as FighterId] ?? '#fde047') : undefined
              const mine = inMatch[id]
              const mineColor = mine ? (PLAYER_COLORS[ALL_FIGHTER_IDS[mine[0] - 1]] ?? '#34d399') : undefined
              return (
                <button
                  key={id}
                  type="button"
                  data-pick={id}
                  onClick={() => { setSelectedCid(id); sfx('ui') }}
                  style={hov ? { borderColor: hovColor, boxShadow: `0 0 0 3px ${hovColor}, 0 0 14px 4px ${hovColor}` } : mineColor ? { borderColor: mineColor } : undefined}
                  className={`group relative aspect-square overflow-hidden border transition-all ${active ? 'border-yellow-300 ring-2 ring-yellow-300/70 scale-[1.03] z-10' : hov ? 'scale-[1.08] z-10' : 'border-white/15 hover:border-yellow-200 hover:scale-[1.04] hover:z-10'}`}
                  title={ch.name}
                >
                  <CharacterPortrait id={id} className="h-full w-full" />
                  {mine && (
                    <div className="absolute left-0 top-0 flex">
                      {mine.map((n) => (
                        <span key={n} className="rounded-br px-1 text-[10px] font-black leading-tight text-black" style={{ backgroundColor: PLAYER_COLORS[ALL_FIGHTER_IDS[n - 1]] ?? '#34d399' }}>{'P' + n}</span>
                      ))}
                    </div>
                  )}
                  <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/95 via-black/70 to-transparent px-1 pt-2 pb-0.5 text-center">
                    <span className="block truncate text-[11px] font-black tracking-tight text-white drop-shadow">{SHORT_NAMES[id]}</span>
                  </div>
                </button>
              )
            })}
          </div>
        </div>

        {/* 點擊角色後跳出的獨立解說視窗 */}
        {selectedCid && (
          <div
            className="ui-fade absolute inset-0 z-20 flex items-center justify-center rounded-2xl bg-black/80 backdrop-blur-sm p-3 sm:p-5"
            onClick={() => setSelectedCid(null)}
          >
            <div
              className="ui-pop relative max-w-6xl w-full max-h-[88vh] flex flex-col rounded-2xl bg-[#0e1525] border-2 border-yellow-300/40 p-5 sm:p-6 text-white shadow-2xl gap-4"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between gap-2 border-b border-white/10 pb-3">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => stepChar(-1)}
                    className="rounded-lg border border-white/15 bg-white/10 px-3.5 py-1.5 text-sm font-black hover:bg-white/20 transition"
                    title="切換至上一位角色（← / A）"
                  >
                    ◀ 上一位
                  </button>
                  <button
                    type="button"
                    onClick={() => stepChar(1)}
                    className="rounded-lg border border-white/15 bg-white/10 px-3.5 py-1.5 text-sm font-black hover:bg-white/20 transition"
                    title="切換至下一位角色（→ / D）"
                  >
                    下一位 ▶
                  </button>
                  <span className="hidden sm:inline text-sm text-white/55 ml-1">按 ← / → 鍵快速切換</span>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedCid(null)}
                  className="rounded-lg bg-white/10 px-4 py-1.5 text-sm font-bold hover:bg-white/20"
                >
                  ✕ 返回角色清單 (Esc)
                </button>
              </div>

              <div className="flex items-center gap-2">
                {GUIDE_PAGES.map((t, i) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => goPage(i)}
                    className={`rounded-lg px-4 py-1.5 text-sm font-black transition ${page === i ? 'bg-yellow-300 text-black' : 'bg-white/10 text-white/75 hover:bg-white/20'}`}
                  >
                    {i + 1}. {t}
                  </button>
                ))}
                <span className="ml-auto hidden text-sm text-white/45 sm:inline">↑ / ↓ 換頁</span>
              </div>
              <div className="flex-1 space-y-3 overflow-y-auto pr-1">
          {/* 角色概述與數值體質＋必學技巧 */}
          {page === 0 && <div className="rounded-xl border border-white/15 bg-black/60 p-4 sm:p-5 flex flex-col sm:flex-row gap-5 items-start">
            <div className="h-28 w-28 shrink-0 overflow-hidden rounded-2xl border-2 border-white/25 bg-black shadow-xl">
              <CharacterPortrait id={cid} className="h-full w-full" />
            </div>
            <div className="flex-1 space-y-3 min-w-0">
              <div className="flex flex-wrap items-baseline gap-2.5">
                <span className="text-3xl sm:text-4xl font-black tracking-tight" style={{ color: c.color }}>{c.name}</span>
                {srInfo && (
                  <span className="rounded-lg border border-white/15 bg-white/10 px-2.5 py-0.5 text-xs font-black text-white/90">
                    {srInfo.icon} {srInfo.name}
                  </span>
                )}
                <span className="rounded-lg border border-amber-300/30 bg-amber-400/10 px-2.5 py-0.5 text-xs font-bold text-amber-200">
                  🏟️ 主場：{resolveStage(cid).theme.name}
                </span>
                {GROUP_FIGHTER_IDS.has(cid) ? (
                  <span className="rounded-lg bg-purple-500/20 border border-purple-400/40 px-2.5 py-0.5 text-xs font-black text-purple-200">
                    👥 群戰專精
                  </span>
                ) : DUEL_FIGHTER_IDS.has(cid) ? (
                  <span className="rounded-lg bg-rose-500/20 border border-rose-400/40 px-2.5 py-0.5 text-xs font-black text-rose-200">
                    ⚔️ 單挑專精
                  </span>
                ) : (
                  <span className="rounded-lg bg-sky-500/20 border border-sky-400/40 px-2.5 py-0.5 text-xs font-black text-sky-200">
                    ⚖️ 全能平衡型
                  </span>
                )}
              </div>
              {/* 真實角色基礎數值量條 */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {statBars.map((sb) => (
                  <div key={sb.label} className="rounded-xl border border-white/10 bg-black/50 px-3 py-2">
                    <div className="flex items-center justify-between text-[11px] font-bold text-white/70">
                      <span>{sb.label}</span>
                      <span className="font-mono font-black text-white">{sb.fmt}</span>
                    </div>
                    <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-white/10">
                      <div className="h-full rounded-full" style={{ width: `${sb.pct}%`, backgroundColor: sb.color }} />
                    </div>
                  </div>
                ))}
              </div>
              {c.trait && <div className="text-base sm:text-lg font-black text-yellow-300">{c.trait}</div>}
              {mechDef ? (
                <div className="rounded-xl border px-3.5 py-2.5 text-sm sm:text-base space-y-1" style={{ borderColor: `${mechDef.color}55`, backgroundColor: `${mechDef.color}18` }}>
                  <div className="font-black text-base sm:text-lg flex flex-wrap items-center gap-2" style={{ color: mechDef.color }}>
                    <span>🔋 專屬充能條：{mechDef.label}</span>
                    <span className="text-xs sm:text-sm text-white/65 font-bold">（{c.id === 'hakuri' ? '藏・亞空間抽取條' : MECHANIC_GUIDE[mechDef.kind].title}）</span>
                  </div>
                  <div className="text-white/90 leading-relaxed">{c.id === 'hakuri' ? '攻擊命中或被打中時累積；集滿 100% 就會自動從亞空間抽一件東西出來使用：平常抽到炸彈、刀劍、煙幕、飛刀，約 40% 機率中大獎——抽到妖刀（淵天／刳雲／勾罪／飛宗／酌搖的能力），威力 ×1.35！' : MECHANIC_GUIDE[mechDef.kind].desc}</div>
                </div>
              ) : (
                <div className="rounded-xl border border-emerald-400/35 bg-emerald-400/10 px-3.5 py-2.5 text-sm sm:text-base space-y-1">
                  <div className="font-black text-base sm:text-lg text-emerald-300">⚔️ 純粹強化型鬥士（無充能條限制）</div>
                  <div className="text-white/90 leading-relaxed">不需依賴充能條，常駐享有 <strong>威力、擊飛、判定範圍與技能冷卻</strong> 的基礎強度補正！</div>
                </div>
              )}
              {g && (
                <>
                  <p className="text-sm text-white/90 leading-relaxed">{g.summary}</p>
                  <div className="space-y-1 rounded-xl border border-white/10 bg-black/40 p-3">
                    {g.steps.map((s, i) => (
                      <div key={i} className="text-[13px] leading-relaxed text-white/85 flex gap-2">
                        <span className="font-black text-cyan-300 shrink-0">{i + 1}.</span>
                        <span>{s}</span>
                      </div>
                    ))}
                  </div>
                  <div className="mt-1 rounded-xl bg-amber-400/15 border border-amber-300/35 px-3.5 py-2 text-[13px] text-amber-200 font-bold">
                    ⚡ 推薦連段：{g.combo}
                  </div>
                </>
              )}
            </div>
          </div>}

          {page === 1 && <SmashSpecials c={c} Diagram={MoveDiagram} />}
          {page === 1 && hasFormGuide(cid) && <FormGuide cid={cid} />}

          {/* 完整招式表（大亂鬥分類排版，完整顯示戰術標籤與招式說明） */}
          {page >= 2 && <div className="space-y-2.5">
            {MOVE_SECTIONS.map((sec) => {
              const rendered = sec.items.filter((it) => !(it.kind === 'skill' && it.key === 'ult')).map((item, idx) => {
                const card = (key: string, kindD: string, code: string, name: string, input: string, desc: string, tags: { label: string; color: string }[] = []) => (
                  <div key={key} className="flex items-center gap-3 rounded-xl border border-white/15 bg-black/65 backdrop-blur-sm px-3 py-2 shadow">
                    <MoveDiagram kind={kindD} color={c.color} accent={sec.color} small />
                    <div className="min-w-0 flex-1 space-y-0.5">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="rounded px-1.5 py-0.5 text-xs font-black shrink-0" style={{ backgroundColor: `${sec.color}25`, color: sec.color }}>{code}</span>
                        <span className="font-black text-base text-white break-words">{name}</span>
                        {tags.map((tg) => (
                          <span
                            key={tg.label}
                            className="rounded px-1.5 py-0.5 text-[10px] font-black border"
                            style={{ backgroundColor: `${tg.color}22`, borderColor: `${tg.color}55`, color: tg.color }}
                          >
                            {tg.label}
                          </span>
                        ))}
                      </div>
                      <div className="text-xs font-bold text-cyan-300">{input}</div>
                      <div className="text-[12.5px] leading-relaxed text-white/80">{desc}</div>
                    </div>
                  </div>
                )
                if (item.kind === 'static') {
                  const dKind = item.code === 'N-Air' ? 'nair' : item.code === 'D-Air' ? 'dair' : item.code === 'GRAB' ? 'grab' : 'shield'
                  return card(`${sec.badge}-${idx}`, dKind, item.code, item.name, item.input, item.note.replace(/^\S+\s/, ''))
                }
                const sk = getSkill(c.loadout[item.key])
                if (!sk) return null
                const dKind = item.key === 'ult'
                  ? 'ult'
                  : item.key.endsWith(':up')
                    ? 'up'
                    : item.key.endsWith(':down')
                      ? 'down'
                      : item.key.startsWith('smash')
                        ? 'smash'
                        : sk.projectile?.pierce
                          ? 'beam'
                          : sk.projectile || item.key === 'skill1' || item.key === 'skill2'
                            ? 'proj'
                            : 'melee'
                const d = describeSkill(sk, item.key).split(String.fromCharCode(10)).join(' ')
                return card(item.key, dKind, item.code, sk.name.replace(/[（(].+[）)]\s*$/, ''), item.input, d || '近身揮出攻擊。', extractSkillTags(sk, item.key))
              })
              if (rendered.every((x) => x === null)) return null
              return (
                <div key={sec.title} className="space-y-1.5">
                  <div className="flex items-center gap-2 border-b border-white/10 pb-1">
                    <span className="rounded px-2.5 py-0.5 text-sm font-black" style={{ backgroundColor: `${sec.color}30`, color: sec.color }}>{sec.badge}</span>
                    <span className="text-sm font-black text-white/90">{sec.title.replace(/[（(].+$/, '')}</span>
                  </div>
                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
                    {rendered}
                  </div>
                </div>
              )
            })}
          </div>}
        </div>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}

const NAME_STROKE = {
  textShadow: '-1.5px -1.5px 0 #000, 1.5px -1.5px 0 #000, -1.5px 1.5px 0 #000, 1.5px 1.5px 0 #000, 0 2px 4px #000',
}

function Menu({ onGuide, guideOpen }: { onGuide: (c: CharacterId) => void; guideOpen: boolean }) {
  const [step, setStep] = useState<'stage' | 'char'>('stage')
  const [wizard, setWizard] = useState<FighterId | null>(null)
  const [showAssign, setShowAssign] = useState(false)
  useEffect(() => {
    const open = () => setShowAssign(true)
    window.addEventListener('open-pad-assign', open)
    return () => window.removeEventListener('open-pad-assign', open)
  }, [])
  const [showHelp, setShowHelp] = useState(false)
  const [activePicker, setActivePicker] = useState<FighterId>('p1')
  const [joinCode, setJoinCode] = useState('')
  const netRole = useNetStore((s) => s.role)
  const roomCode = useNetStore((s) => s.roomCode)
  const mySlot = useNetStore((s) => s.mySlot)
  const guests = useNetStore((s) => s.guests)
  const netErr = useNetStore((s) => s.error)
  const playerCount = useGameStore((s) => s.playerCount)
  const setPlayerCount = useGameStore((s) => s.setPlayerCount)
  const stockCount = useGameStore((s) => s.stockCount)
  const setStockCount = useGameStore((s) => s.setStockCount)
  const teamMode = useGameStore((s) => s.teamMode)
  const setTeamMode = useGameStore((s) => s.setTeamMode)
  const teamCount = useGameStore((s) => s.teamCount)
  const setTeamCount = useGameStore((s) => s.setTeamCount)
  const randomTeams = useGameStore((s) => s.randomTeams)
  const setRandomTeams = useGameStore((s) => s.setRandomTeams)
  const teams = useGameStore((s) => s.teams)
  const setTeam = useGameStore((s) => s.setTeam)
  const randomizeTeams = useGameStore((s) => s.randomizeTeams)
  const suddenDeath = useGameStore((s) => s.suddenDeath)
  const killMode = useGameStore((s) => s.killMode)
  const setKillMode = useGameStore((s) => s.setKillMode)
  const killTarget = useGameStore((s) => s.killTarget)
  const setKillTarget = useGameStore((s) => s.setKillTarget)
  const setSuddenDeath = useGameStore((s) => s.setSuddenDeath)
  const timedMode = useGameStore((s) => s.timedMode)
  const setTimedMode = useGameStore((s) => s.setTimedMode)
  const timeLimitSec = useGameStore((s) => s.timeLimitSec)
  const setTimeLimitSec = useGameStore((s) => s.setTimeLimitSec)
  const ballMode = useGameStore((s) => s.ballMode)
  const [showSettings, setShowSettings] = useState(false)
  const [ready, setReady] = useState<Partial<Record<FighterId, boolean>>>({})
  const lockOrder = useRef<FighterId[]>([])
  const cpuMap = useGameStore((s) => s.cpu)
  // 電腦格：點過角色就算「已選擇」（電腦不用按準備，但要看得出來有選過）
  const [cpuDone, setCpuDone] = useState<Partial<Record<FighterId, boolean>>>({})
  useEffect(() => { if (step === 'stage') { setReady({}); setCpuDone({}); lockOrder.current = [] } }, [step])
  useEffect(() => { setCpuDone((d) => { const k = (Object.keys(d) as FighterId[]).filter((id) => d[id] && !(cpuMap[id] > 0)); if (!k.length) return d; const n = { ...d }; for (const id of k) n[id] = false; return n }) }, [cpuMap])
  // 玩家切成電腦：電腦不用按準備，清掉他原本的「已選定」狀態
  useEffect(() => {
    setReady((r) => {
      const stale = (Object.keys(r) as FighterId[]).filter((id) => r[id] && cpuMap[id] > 0)
      if (!stale.length) return r
      const n = { ...r }; for (const id of stale) n[id] = false
      lockOrder.current = lockOrder.current.filter((x) => !stale.includes(x))
      setCpuDone((d) => { const m = { ...d }; for (const id of stale) m[id] = true; return m }) // 已選定的玩家切成電腦：直接變成「電腦・已選擇」
      return n
    })
  }, [cpuMap])
  // 新手把連上就自動變成下一個玩家（鍵盤＝P1，手把從 P2 開始）：補足人數並把該位置設為玩家
  useEffect(() => {
    const check = () => {
      const n = connectedPadCount()
      if (getManualAssign() || n <= padAssigned) { padAssigned = n; return }
      const st = useGameStore.getState()
      const off = padSlotOffset()
      const need = Math.min(8, Math.max(2, n + off))
      if (st.playerCount < need) st.setPlayerCount(need)
      for (let k = padAssigned; k < n; k++) { const id = ALL_FIGHTER_IDS[k + off]; if (id && useGameStore.getState().cpu[id] > 0) st.setCpu(id, 0) }
      padAssigned = n
    }
    check()
    const t = setInterval(check, 500)
    return () => clearInterval(t)
  }, [])
  const setBallMode = useGameStore((s) => s.setBallMode)
  const cpuDefault = useGameStore((s) => s.cpuDefault)
  const setCpuDefault = useGameStore((s) => s.setCpuDefault)
  const selection = useGameStore((s) => s.selection)
  const randomSlots = useGameStore((s) => s.randomSlots)
  const setPaused = useGameStore((s) => s.setPaused)
  const select = useGameStore((s) => s.select)
  const stageId = useGameStore((s) => s.stageId)
  const selectStage = useGameStore((s) => s.selectStage)
  const start = useGameStore((s) => s.startMatch)

  const activeIds = ALL_FIGHTER_IDS.slice(0, playerCount)
  const canEditSlot = (id: FighterId) =>
    netRole === 'offline' ? true : netRole === 'guest' ? id === (mySlot ?? 'p2') : !guests.includes(id)
  const safePicker: FighterId =
    netRole === 'guest'
      ? (mySlot ?? 'p2')
      : activeIds.includes(activePicker) && canEditSlot(activePicker)
        ? activePicker
        : 'p1'
  // 鎖定制：點選角色＝確定，要改得先按返回；所有需要選角的人都確定後才能開始
  const lockIds = activeIds.filter((id) => canEditSlot(id) && !(cpuMap[id] > 0))
  const allReady = lockIds.every((id) => ready[id])
  const readyCount = lockIds.filter((id) => ready[id]).length
  // 返回：先取消這位玩家自己的確定；他沒確定的話就取消「最近一個確定的人」；沒人確定時才回上一步
  const unlock = (id: FighterId) => {
    const target = ready[id] ? id : [...lockOrder.current].reverse().find((x) => ready[x])
    if (!target) return false
    lockOrder.current = lockOrder.current.filter((x) => x !== target)
    setReady((r) => ({ ...r, [target]: false }))
    sfx('ui')
    return true
  }
  const readyMap = useNetStore((s) => s.readyMap)
  const myReadySlot: FighterId = netRole === 'guest' ? (mySlot ?? 'p2') : 'p1'
  useEffect(() => {
    if (netRole === 'offline') return
    if (netRole === 'guest') sendReady(myReadySlot, !!ready[myReadySlot])
    else for (const id of lockIds) if (!!useNetStore.getState().readyMap[id] !== !!ready[id]) sendReady(id, !!ready[id])
  }, [ready, netRole])
  const startMatchNow = () => { if (netRole === 'guest' || !allReady) return; clearEntities(); useGameStore.getState().startMatch(); resetSimStage(); broadcastStart() }
  const confirmChar = () => {
    if (lockIds.includes(safePicker) && !ready[safePicker]) { setReady((r) => ({ ...r, [safePicker]: true })); lockOrder.current.push(safePicker); sfx('select') }
    else startMatchNow()
  }
  const currentStage = resolveStage(stageId)
  const charBtnRefs = useRef<Partial<Record<CharacterId | 'random', HTMLButtonElement>>>({})

  useEffect(() => {
    if (step !== 'char') return
    const key: CharacterId | 'random' = randomSlots[safePicker] ? 'random' : selection[safePicker]
    charBtnRefs.current[key]?.scrollIntoView({ block: 'nearest', behavior: 'smooth' })
  }, [step, safePicker, selection, randomSlots])

  // 虛擬游標移到哪就選哪個（地圖／角色）；鍵盤游標算 P1，第 N 支手把算 PN
  useEffect(() => {
    if (wizard !== null || showHelp || guideOpen || showAssign) return
    const onHover = (e: Event) => {
      const { player, pick } = (e as CustomEvent<{ player: FighterId; pick: string }>).detail
      const [kind, value] = pick.split(':')
      if (kind === 'stage' && step === 'stage') {
        if (netRole === 'guest') return
        const st = useGameStore.getState()
        if (value === 'random') { if (!st.randomStage) { selectStage(STAGE_IDS[0], true); sfx('ui') } }
        else if (st.randomStage || st.stageId !== value) { selectStage(value as StageId, false); sfx('ui') }
      } else if (kind === 'char' && step === 'char') {
        const target = netRole === 'guest' ? safePicker : player
        if (!activeIds.includes(target) || !canEditSlot(target) || ready[target] || cpuDone[target]) return // 已選擇／已選定的人，游標滑過其他角色不會換掉
        const st = useGameStore.getState()
        if (value === 'random') {
          if (!st.randomSlots[target]) { select(target, st.selection[target], true); sfx('ui') }
        } else if (st.randomSlots[target] || st.selection[target] !== value) {
          select(target, value as CharacterId, false)
          if (netRole === 'guest') sendPick(value as CharacterId)
          else if (netRole === 'host') setTimeout(broadcastLobby, 0)
          sfx('ui')
        }
      }
    }
    window.addEventListener('vcursor-hover', onHover)
    return () => window.removeEventListener('vcursor-hover', onHover)
  })

  usePadMenu(
    wizard === null && !showHelp && !guideOpen && !showAssign,
    () => {
      if (step === 'stage') { sfx('ui'); setStep('char') }
      else confirmChar()
    },
    undefined, // 選地圖／選角都改用游標，不再用上下左右切換
    (id) => { if (showSettings) setShowSettings(false); else if (step === 'char') { if (!unlock(id)) setStep('stage') } },
  )

  useEffect(() => {
    if (wizard !== null || showHelp || guideOpen || showAssign) return
    const onKey = (e: KeyboardEvent) => {
      const target = (e.target as HTMLElement | null) ?? (document.activeElement as HTMLElement | null)
      const tag = target?.tagName
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || target?.isContentEditable) return
      const code = e.code
      let dx = 0, dy = 0
      if (code === 'ArrowLeft' || code === 'KeyA') dx = -1
      else if (code === 'ArrowRight' || code === 'KeyD') dx = 1
      else if (code === 'ArrowUp' || code === 'KeyW') dy = -1
      else if (code === 'ArrowDown' || code === 'KeyS') dy = 1

      if (dx !== 0 || dy !== 0) return // 選地圖／選角改用游標，方向鍵不再切換

      if (code === 'Enter' || code === 'Space' || code === 'KeyJ') {
        e.preventDefault()
        sfx('ui')
        if (step === 'stage') setStep('char')
        else confirmChar()
      } else if (code === 'Escape' || code === 'Backspace') {
        if (step === 'char') { e.preventDefault(); if (!unlock(safePicker)) { sfx('ui'); setStep('stage') } }
      } else if (code === 'KeyQ' || code === 'KeyE') {
        e.preventDefault()
        sfx('ui')
        if (step === 'stage') {
          const forms: StageForm[] = ['normal', 'battlefield', 'omega']
          const curF = useGameStore.getState().stageForm
          const nextF = forms[(forms.indexOf(curF) + (code === 'KeyE' ? 1 : 2)) % forms.length]
          useGameStore.getState().setStageForm(nextF)
        } else {
          setPlayerCount(playerCount + (code === 'KeyE' ? 1 : -1))
        }
      } else if (code === 'Tab' && step === 'char') {
        e.preventDefault()
        const editable = activeIds.filter(canEditSlot)
        if (editable.length <= 1) return
        sfx('ui')
        const idx = editable.indexOf(safePicker)
        setActivePicker(editable[(idx + 1) % editable.length])
      } else if (code === 'KeyR') {
        e.preventDefault()
        sfx('ui')
        if (step === 'stage') {
          if (netRole === 'guest') return
          const pool = STAGE_IDS.filter((id) => id !== stageId)
          selectStage(pool[Math.floor(Math.random() * pool.length)] ?? STAGE_IDS[0])
        } else {
          select(safePicker, selection[safePicker], true)
        }
      } else if (code === 'KeyC' && step === 'char') {
        e.preventDefault()
        sfx('ui')
        const target: FighterId = safePicker === 'p1' ? 'p2' : safePicker
        const curLv = useGameStore.getState().cpu[target]
        useGameStore.getState().setCpu(target, (curLv + 1) % 10)
      } else if (code === 'KeyG' && step === 'char') {
        e.preventDefault()
        onGuide(selection[safePicker])
      } else if (code === 'KeyH') {
        e.preventDefault()
        setShowHelp(true)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [wizard, showHelp, guideOpen, showAssign, step, safePicker, activeIds, playerCount, stageId, selection, selectStage, select, setPlayerCount, onGuide])

  const pickChar = (rawTarget: FighterId, item: CharacterId | 'random') => {
    const target = netRole === 'guest' ? safePicker : rawTarget
    if (!canEditSlot(target) || ready[target]) return
    const isRand = item === 'random'
    const chosen: CharacterId = isRand
      ? (CHARACTER_IDS[Math.floor(Math.random() * CHARACTER_IDS.length)] ?? CHARACTER_IDS[0])
      : item
    select(target, chosen, isRand)
    if (netRole === 'guest') sendPick(chosen)
    else if (netRole === 'host') setTimeout(broadcastLobby, 0)
    if (lockIds.includes(target)) { setReady((r) => ({ ...r, [target]: true })); lockOrder.current.push(target) }
    else if (cpuMap[target] > 0) setCpuDone((d) => ({ ...d, [target]: true }))
    sfx(lockIds.includes(target) ? 'select' : 'ui')
  }

  // 每 10 格自動換行
  const rosterGrid: (CharacterId | 'random')[] = ['random', ...CHARACTER_IDS]
  const rosterRows = Array.from(
    { length: Math.ceil(rosterGrid.length / 10) },
    (_, i) => rosterGrid.slice(i * 10, (i + 1) * 10),
  )

  const renderCell = (item: CharacterId | 'random') => {
    const isRand = item === 'random'
    const owners = isRand
      ? activeIds.filter((pid) => randomSlots[pid])
      : activeIds.filter((pid) => !randomSlots[pid] && selection[pid] === item)
    const firstOwner = owners[0]
    const zhSub = isRand ? '隨機' : CHARACTERS[item].name.replace(/^(?:[A-Z0-9-]+\s+)+/, '').replace(/\s+[A-Z0-9-]+$/, '')

    return (
      <button
        key={item}
        data-pick={`char:${item}`}
        ref={(el) => { if (el) charBtnRefs.current[item] = el }}
        type="button"
        onClick={() => pickChar(((cursorClick.player as FighterId | null) ?? safePicker), item)}
        onContextMenu={(e) => { e.preventDefault(); if (netRole === 'offline') pickChar('p2', item); else pickChar(safePicker, item) }}
        title={isRand ? '點擊隨機選擇角色' : `${CHARACTERS[item].name}（左鍵指派給 ${safePicker.toUpperCase()}／右鍵直選 P2）`}
        style={firstOwner ? { boxShadow: `inset 0 0 0 2.5px ${PLAYER_COLORS[firstOwner]}` } : undefined}
        className="relative w-14 h-14 sm:w-[4.6rem] sm:h-[4.3rem] overflow-hidden bg-black border border-black group cursor-pointer focus:outline-none"
      >
        <CharacterPortrait id={item} className="w-full h-full object-cover transition-transform duration-150 group-hover:scale-110" />
        {owners.length > 0 && (
          <div className="absolute top-0.5 left-0.5 z-10 flex flex-wrap gap-0.5 max-w-full pr-0.5">
            {owners.map((pid) => (
              <span
                key={pid}
                className="rounded px-1 py-0 text-[11px] font-black text-black shadow"
                style={{ backgroundColor: PLAYER_COLORS[pid] }}
              >
                {pid.toUpperCase()}
              </span>
            ))}
          </div>
        )}
        <div
          className="pointer-events-none absolute inset-x-0 bottom-0 z-10 bg-gradient-to-t from-black/80 via-black/30 to-transparent px-1 pb-0.5 pt-2 text-center"
          style={NAME_STROKE}
        >
          <div className="text-[13px] sm:text-xs font-black tracking-tight text-white leading-none">
            {isRand ? 'RANDOM' : SHORT_NAMES[item]}
          </div>
          {zhSub && (
            <div className="mt-0.5 text-[8px] sm:text-[9px] font-bold text-white/90 leading-none truncate">
              {zhSub}
            </div>
          )}
        </div>
      </button>
    )
  }

  return (
    <div className={`menu-root pointer-events-auto absolute inset-0 flex flex-col items-center justify-center gap-3 text-white select-none overflow-y-auto pt-3 pb-16 sm:pb-4 px-2 ${step === 'stage' ? 'bg-black/55' : 'bg-black/75'}`}>
      {/* 標題與流程步驟指示（① 選擇地圖 → ② 選擇角色） */}
      <div className="flex flex-wrap items-center justify-center gap-3">
        <h1 className="text-3xl sm:text-5xl font-black italic tracking-tight">Smash<span className="text-yellow-300">!!!</span></h1>
        <div className="flex items-center gap-1.5 rounded-full border border-white/20 bg-black/50 p-1 text-xs font-black">
          <button
            type="button"
            onClick={() => { sfx('ui'); setStep('stage') }}
            className={`rounded-full px-3 py-1 transition ${step === 'stage' ? 'bg-yellow-300 text-black' : 'text-white/70 hover:text-white'}`}
          >
            ① 選擇地圖
          </button>
          <span className="text-white/35">→</span>
          <button
            type="button"
            onClick={() => { sfx('ui'); setStep('char') }}
            className={`rounded-full px-3 py-1 transition ${step === 'char' ? 'bg-yellow-300 text-black' : 'text-white/70 hover:text-white'}`}
          >
            ② 選擇角色
          </button>
        </div>

        {step === 'char' && (
          <>
            <div className="flex items-center gap-1.5 rounded-full border border-white/20 bg-white/10 px-2.5 py-1 shadow">
              <button
                type="button"
                disabled={playerCount <= 2}
                onClick={() => { sfx('ui'); setPlayerCount(playerCount - 1) }}
                title="減少玩家人數（最少 2 人）"
                className="h-7 w-7 rounded-full bg-white/15 text-base font-black hover:bg-white/25 disabled:opacity-30 disabled:cursor-not-allowed transition"
              >
                －
              </button>
              <span className="min-w-[5.5rem] text-center text-xs font-black text-yellow-300">
                👥 {playerCount} 人戰鬥
              </span>
              <button
                type="button"
                disabled={playerCount >= 8}
                onClick={() => { sfx('ui'); setPlayerCount(playerCount + 1) }}
                title="增加玩家人數（最多 8 人）"
                className="h-7 w-7 rounded-full bg-white/15 text-base font-black hover:bg-white/25 disabled:opacity-30 disabled:cursor-not-allowed transition"
              >
                ＋
              </button>
            </div>
            <button
              type="button"
              onClick={() => { sfx('ui'); setShowSettings(true) }}
              className="rounded-full border border-white/25 bg-white/10 px-3 py-1 text-xs font-black text-white shadow hover:bg-white/20 transition"
              title="生命數、Sudden Death、計時賽、開局大招球"
            >
              ⚙️ 遊戲設定
            </button>
            {showSettings && (
              <div data-cursor-ui className="ui-fade fixed inset-0 z-[80] flex items-center justify-center bg-black/75 backdrop-blur-sm p-4" onClick={() => setShowSettings(false)}>
                <div className="ui-pop w-full max-w-md rounded-2xl border-2 border-white/20 bg-black/80 backdrop-blur-md p-5 text-white shadow-2xl" onClick={(e) => e.stopPropagation()}>
                  <div className="mb-4 flex items-center justify-between border-b border-white/10 pb-3">
                    <div className="flex items-center gap-2">
                      <span className="rounded bg-yellow-300 px-2 py-0.5 text-[11px] font-black tracking-widest text-black uppercase">RULES</span>
                      <h2 className="text-lg font-black">⚙️ 遊戲設定</h2>
                    </div>
                    <button type="button" onClick={() => { sfx('ui'); setShowSettings(false) }} className="rounded-xl border border-white/20 bg-white/10 px-3 py-0.5 text-sm font-black hover:bg-white/20">✕</button>
                  </div>
                  <div className="space-y-3 text-sm">
                    <div className="flex items-center justify-between gap-3 rounded-xl bg-white/5 px-3 py-2">
                      <div><div className="font-black">🔊 音量</div><div className="text-[13px] text-white/60">音效與背景音樂</div></div>
                      <AudioControl />
                    </div>
                    <div className="flex items-center justify-between gap-3 rounded-xl bg-white/5 px-3 py-2">
                      <div><div className="font-black">❤️ 生命數</div><div className="text-[13px] text-white/60">{killMode ? '擊墜競賽中生命無限，無法調整' : '每人幾條命（1～9）'}</div></div>
                      <div className={`flex items-center gap-2 ${killMode ? 'pointer-events-none opacity-40' : ''}`}>
                        <button type="button" disabled={killMode || stockCount <= 1} onClick={() => { sfx('ui'); setStockCount(stockCount - 1) }} className="h-8 w-8 rounded-full bg-white/15 font-black hover:bg-white/25 disabled:opacity-30">－</button>
                        <span className="min-w-[3.5rem] text-center font-black text-rose-300">{killMode ? '∞' : `${stockCount} 條命`}</span>
                        <button type="button" disabled={killMode || stockCount >= 8} onClick={() => { sfx('ui'); setStockCount(stockCount + 1) }} className="h-8 w-8 rounded-full bg-white/15 font-black hover:bg-white/25 disabled:opacity-30">＋</button>
                      </div>
                    </div>
                    <div className="rounded-xl bg-white/5 px-3 py-2">
                      <div className="flex items-center justify-between gap-3">
                        <div><div className="font-black">🎯 擊墜競賽</div><div className="text-[13px] text-white/60">生命無限（顯示 ❤️ ∞）、被擊墜隨時復活；先達到目標擊墜數的玩家／隊伍獲勝（團體戰算全隊總和）</div></div>
                        <button type="button" onClick={() => { sfx('ui'); setKillMode(!killMode) }} className={`rounded-full px-4 py-1 text-xs font-black transition ${killMode ? 'bg-rose-500 text-white' : 'bg-white/15 text-white/70 hover:bg-white/25'}`}>{killMode ? 'ON' : 'OFF'}</button>
                      </div>
                      {killMode && (
                        <div className="mt-2 flex items-center justify-end gap-2">
                          <span className="text-[13px] text-white/60">獲勝條件</span>
                          <button type="button" disabled={killTarget <= 1} onClick={() => { sfx('ui'); setKillTarget(killTarget - 1) }} className="h-8 w-8 rounded-full bg-white/15 font-black hover:bg-white/25 disabled:opacity-30">－</button>
                          <span className="min-w-[3.5rem] text-center font-black text-rose-300">{killTarget} 殺</span>
                          <button type="button" disabled={killTarget >= 30} onClick={() => { sfx('ui'); setKillTarget(killTarget + 1) }} className="h-8 w-8 rounded-full bg-white/15 font-black hover:bg-white/25 disabled:opacity-30">＋</button>
                        </div>
                      )}
                    </div>
                    <div className="flex items-center justify-between gap-3 rounded-xl bg-white/5 px-3 py-2">
                      <div><div className="font-black">💀 Sudden Death</div><div className="text-[13px] text-white/60">每條命都以 300% 傷害開始</div></div>
                      <button type="button" onClick={() => { sfx('ui'); setSuddenDeath(!suddenDeath) }} className={`rounded-full px-4 py-1 text-xs font-black transition ${suddenDeath ? 'bg-red-500 text-white' : 'bg-white/15 text-white/70 hover:bg-white/25'}`}>{suddenDeath ? 'ON' : 'OFF'}</button>
                    </div>
                    <div className="rounded-xl bg-white/5 px-3 py-2">
                      <div className="flex items-center justify-between gap-3">
                        <div><div className="font-black">⏱ 計時賽</div><div className="text-[13px] text-white/60">時間到比「擊墜數－被擊墜數」，平手進入 Sudden Death</div></div>
                        <button type="button" onClick={() => { sfx('ui'); setTimedMode(!timedMode) }} className={`rounded-full px-4 py-1 text-xs font-black transition ${timedMode ? 'bg-amber-400 text-black' : 'bg-white/15 text-white/70 hover:bg-white/25'}`}>{timedMode ? 'ON' : 'OFF'}</button>
                      </div>
                      {timedMode && (
                        <div className="mt-2 flex items-center justify-end gap-2">
                          <span className="text-[13px] text-white/60">比賽時間</span>
                          <button type="button" onClick={() => { sfx('ui'); setTimeLimitSec(timeLimitSec - 30) }} className="h-8 w-8 rounded-full bg-white/15 font-black hover:bg-white/25">－</button>
                          <span className="min-w-[3.5rem] text-center font-black text-amber-200">{Math.floor(timeLimitSec / 60)}:{String(timeLimitSec % 60).padStart(2, '0')}</span>
                          <button type="button" onClick={() => { sfx('ui'); setTimeLimitSec(timeLimitSec + 30) }} className="h-8 w-8 rounded-full bg-white/15 font-black hover:bg-white/25">＋</button>
                        </div>
                      )}
                    </div>
                    <div className="flex items-center justify-between gap-3 rounded-xl bg-white/5 px-3 py-2">
                      <div><div className="font-black">🤖 電腦難度</div><div className="text-[13px] text-white/60">預設等級（1～9），會套用到所有電腦</div></div>
                      <div className="flex items-center gap-2">
                        <button type="button" disabled={cpuDefault <= 1} onClick={() => { sfx('ui'); setCpuDefault(cpuDefault - 1) }} className="h-8 w-8 rounded-full bg-white/15 font-black hover:bg-white/25 disabled:opacity-30">－</button>
                        <span className="min-w-[3.5rem] text-center font-black text-cyan-300">Lv.{cpuDefault}</span>
                        <button type="button" disabled={cpuDefault >= 9} onClick={() => { sfx('ui'); setCpuDefault(cpuDefault + 1) }} className="h-8 w-8 rounded-full bg-white/15 font-black hover:bg-white/25 disabled:opacity-30">＋</button>
                      </div>
                    </div>
                    <div className="flex items-center justify-between gap-3 rounded-xl bg-white/5 px-3 py-2">
                      <div><div className="font-black">🔮 大招球</div><div className="text-[13px] text-white/60">關＝不出現；開＝照原規則隨機出現；一開始＝開戰就在場中央出現一顆</div></div>
                      <div className="flex gap-1">
                        {([['off', '關'], ['on', '開'], ['start', '一開始']] as const).map(([k, label]) => (
                          <button key={k} type="button" onClick={() => { sfx('ui'); setBallMode(k) }} className={`rounded-full px-3 py-1 text-xs font-black transition ${ballMode === k ? 'bg-yellow-400 text-black' : 'bg-white/15 text-white/70 hover:bg-white/25'}`}>{label}</button>
                        ))}
                      </div>
                    </div>
                  </div>
                  <button type="button" onClick={() => { sfx('ui'); setShowSettings(false) }} className="mt-4 w-full rounded-xl bg-yellow-300 py-2 text-sm font-black text-black hover:bg-yellow-200 transition shadow-lg shadow-yellow-500/20">完成</button>
                </div>
              </div>
            )}
            <div className="flex items-center gap-1.5 rounded-full border border-white/15 bg-black/50 px-2.5 py-1">
              <button
                type="button"
                onClick={() => { sfx('ui'); setTeamMode(!teamMode) }}
                className={`rounded-full px-2.5 py-0.5 text-xs font-black transition ${teamMode ? 'bg-indigo-500 text-white' : 'bg-white/10 text-white/70 hover:bg-white/20'}`}
              >
                🤝 {teamMode ? '團體戰 ON' : '個人混戰'}
              </button>
              {teamMode && (
                <>
                  {[2, 3, 4].map((tc) => (
                    <button
                      key={tc}
                      type="button"
                      onClick={() => { sfx('ui'); setTeamCount(tc) }}
                      className={`rounded-full px-2 py-0.5 text-[13px] font-black transition ${teamCount === tc ? 'bg-yellow-300 text-black' : 'bg-white/10 text-white/70 hover:bg-white/20'}`}
                    >
                      {tc}隊
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={() => { sfx('ui'); setRandomTeams(!randomTeams) }}
                    className={`rounded-full px-2 py-0.5 text-[13px] font-black transition ${randomTeams ? 'bg-emerald-400 text-black' : 'bg-white/10 text-white/70 hover:bg-white/20'}`}
                    title="開戰時自動隨機分配隊伍"
                  >
                    🎲 {randomTeams ? '開戰隨機' : '手動分隊'}
                  </button>
                  <button
                    type="button"
                    onClick={() => { sfx('ui'); randomizeTeams() }}
                    className="rounded-full bg-white/15 px-2 py-0.5 text-[13px] font-bold text-white hover:bg-white/25 transition"
                    title="立即隨機重新洗牌分隊"
                  >
                    洗牌
                  </button>
                </>
              )}
            </div>
            <button
              type="button"
              onClick={() => { sfx('ui'); setStep('stage') }}
              className="rounded-full border border-amber-300/40 bg-amber-400/15 px-3 py-1 text-xs font-bold text-amber-200 hover:bg-amber-400/25 transition"
              title="點擊返回更換對戰地圖"
            >
              🏟️ {currentStage.theme.name}（更換地圖）
            </button>
          </>
        )}
      </div>

      <div className="flex flex-wrap items-center justify-center gap-2 rounded-2xl border border-cyan-400/30 bg-black/55 px-3 py-1.5 text-xs">
        {netRole === 'offline' ? (
          <>
            <span className="font-black text-cyan-300">🌐 多人連線對戰</span>
            <button
              type="button"
              onClick={() => { sfx('ui'); hostRoom() }}
              className="rounded-lg bg-cyan-400 px-3 py-1 font-black text-black hover:bg-cyan-300 transition"
            >
              開房當房主 (Host)
            </button>
            <input
              type="text"
              maxLength={4}
              value={joinCode}
              onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
              onKeyDown={(e) => {
                e.stopPropagation()
                if (e.key === 'Enter' && joinCode.trim().length >= 4) {
                  sfx('ui')
                  joinRoom(joinCode)
                  setStep('char')
                }
              }}
              placeholder="輸入4碼房號"
              className="w-24 select-text rounded-lg border border-white/20 bg-white/10 px-2 py-1 text-center font-mono font-bold uppercase text-white placeholder:text-white/40 focus:border-cyan-300 focus:outline-none"
            />
            <button
              type="button"
              onClick={() => { if (joinCode.trim().length >= 4) { sfx('ui'); joinRoom(joinCode); setStep('char') } }}
              className="rounded-lg bg-emerald-400 px-3 py-1 font-black text-black hover:bg-emerald-300 transition"
            >
              加入房間
            </button>
            {netErr && <span className="text-red-400 font-bold">{netErr}</span>}
          </>
        ) : netRole === 'host' ? (
          <>
            <span className="font-black text-yellow-300">🏠 房號：<span className="rounded bg-yellow-300/20 px-2 py-0.5 font-mono text-sm tracking-widest">{roomCode}</span></span>
            <span className="text-emerald-300 font-bold">
              已連線：P1(你){guests.length > 0 ? guests.map((g) => ` · ${g.toUpperCase()}`).join('') : '（等待朋友輸入房號加入...）'}
            </span>
            <button type="button" onClick={leaveRoom} className="rounded bg-white/15 px-2.5 py-0.5 text-[13px] hover:bg-red-500/40">
              關閉房間
            </button>
          </>
        ) : (
          <>
            <span className="font-black text-emerald-300">🌐 已加入房間 <span className="font-mono text-yellow-300">{roomCode}</span>｜你是 {mySlot?.toUpperCase()}（請選角，等待房主按 START）</span>
            <button type="button" onClick={leaveRoom} className="rounded bg-white/15 px-2.5 py-0.5 text-[13px] hover:bg-red-500/40">
              離開房間
            </button>
          </>
        )}
      </div>

      {step === 'stage' ? (
        <>
          <StagePicker onNext={() => setStep('char')} />
          <div className="flex items-center gap-2.5 text-xs text-white/60">
            <button
              type="button"
              onClick={() => setShowHelp(true)}
              className="flex items-center gap-1.5 rounded-full bg-white/10 px-3.5 py-1 text-white/80 hover:bg-white/20 hover:text-white transition-all border border-white/10"
            >
              <span>📖</span>
              <span>操作指南 & 按鍵說明</span>
            </button>
            <span className="text-white/20">|</span>
            <PadStatus />
          </div>
          <div className="text-[13px] font-semibold text-yellow-200/80 bg-black/50 px-3 py-1 rounded-full border border-yellow-300/20">
            🖱️ 游標：小鍵盤 8/4/2/6 或 T/F/V/B 移動、Y 點擊（手把：左搖桿移動、B 選擇、A 返回）· Q/E 切換型態 · R 隨機 · Enter/J 下一步 · H 操作指南
          </div>
        </>
      ) : (
        <>
          <span className="text-[13px] text-white/60">
            左鍵指派給 <strong style={{ color: PLAYER_COLORS[safePicker] }}>{safePicker.toUpperCase()}</strong>・右鍵直選 P2（用游標移到角色上，點一下確定；返回可更改）
          </span>

          {/* 10 欄大亂鬥角色選擇盤 */}
          <div className="rounded-lg border-2 border-white/20 bg-black p-1 shadow-2xl max-h-[38vh] overflow-y-auto">
            {rosterRows.map((row, ri) => (
              <div key={ri} className="flex justify-center">{row.map(renderCell)}</div>
            ))}
          </div>

          {/* 2~8 人角色展示與控制面板 */}
          <div className={playerCount <= 2
            ? 'flex flex-wrap justify-center gap-3.5'
            : 'flex flex-wrap justify-center gap-2 max-w-5xl w-full px-2'
          }>
            {activeIds.map((id) => {
              const isRand = randomSlots[id]
              const c = CHARACTERS[selection[id]]
              const editable = canEditSlot(id)
              const isActive = safePicker === id
              const pCol = PLAYER_COLORS[id]
              const compact = playerCount > 2
              return (
                <div
                  key={id}
                  onClick={() => { if (editable) setActivePicker(id) }}
                  style={isActive ? { borderColor: pCol, boxShadow: `0 0 0 1px ${pCol}66` } : undefined}
                  className={`relative overflow-hidden ${compact ? 'w-[calc(50%-0.25rem)] md:w-[calc(25%-0.375rem)] p-2' : 'w-[21rem] p-2.5'} rounded-xl border backdrop-blur-sm transition-all ${editable ? 'cursor-pointer' : 'cursor-default'} ${isActive ? 'bg-white/15' : 'border-white/15 bg-white/10 hover:border-white/30 opacity-90'
                    }`}
                >
                  {!isRand && seriesOf(selection[id]) && (
                    <div className="pointer-events-none absolute inset-0" aria-hidden>
                      <span className={`absolute select-none leading-none ${compact ? '-right-2 top-1/2 -translate-y-1/2 text-[84px]' : '-right-3 top-1/2 -translate-y-1/2 text-[130px]'}`} style={{ opacity: 0.2 }}>
                        {seriesOf(selection[id])!.icon}
                      </span>
                      <span className="absolute right-2 bottom-1 text-[11px] font-bold text-white/40">{seriesOf(selection[id])!.name}</span>
                    </div>
                  )}
                  <div className="mb-1 flex items-center justify-between gap-1">
                    <div className="flex items-center gap-1.5">
                      <span className="text-xs font-black tracking-wider" style={{ color: pCol }}>
                        {id.toUpperCase()}
                      </span>
                      {teamMode && (
                        <button
                          type="button"
                          onClick={(e) => { e.stopPropagation(); sfx('ui'); setTeam(id, (teams[id] + 1) % teamCount) }}
                          className="rounded px-1.5 py-0.5 text-[12px] font-black text-white shadow transition hover:brightness-110"
                          style={{ backgroundColor: TEAM_META[teams[id] % TEAM_META.length].color }}
                          title="點擊切換隊伍"
                        >
                          {TEAM_META[teams[id] % TEAM_META.length].name}
                        </button>
                      )}
                    </div>
                    <div className="flex items-center gap-1">
                      {!isRand && (
                        <button
                          type="button"
                          onClick={(e) => { e.stopPropagation(); sfx('ui'); onGuide(selection[id]) }}
                          className="rounded-full bg-cyan-400/20 border border-cyan-300/35 px-2 py-0.5 text-[12px] font-bold text-cyan-200 hover:bg-cyan-400/35"
                        >
                          🎓 教學
                        </button>
                      )}
                      {ready[id] && editable && !(cpuMap[id] > 0) ? (
                        <button
                          type="button"
                          onClick={(e) => { e.stopPropagation(); unlock(id) }}
                          className="rounded-full bg-emerald-400/25 border border-emerald-300/50 px-2 py-0.5 text-[12px] font-bold text-emerald-100 active:scale-95"
                          title="點擊取消選定"
                        >
                          ✅ 已選定・取消
                        </button>
                      ) : (
                        <span className={`rounded-full px-2 py-0.5 text-[12px] font-bold ${isActive ? 'bg-yellow-300 text-black' : editable ? 'bg-white/10 text-white/60' : 'bg-cyan-500/20 text-cyan-200'}`}>
                          {cpuMap[id] > 0 ? (isActive && !cpuDone[id] ? '🤖 電腦・選擇中' : '🤖 電腦・已選擇') : ready[id] && editable ? '✅ 已選定' : !editable && readyMap[id] ? '✅ 已準備' : isActive ? '🎯 選角中' : editable ? '選我' : '⏳ 選角中'}
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <div className={`${compact ? 'h-11 w-11' : 'h-14 w-14'} shrink-0 overflow-hidden rounded-lg border border-white/25 bg-black shadow-md`}>
                      <CharacterPortrait id={isRand ? 'random' : selection[id]} className="h-full w-full" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className={`${compact ? 'text-xs' : 'text-sm'} font-black tracking-wide truncate`} style={{ color: isRand ? '#fde047' : c.color }}>
                        {isRand ? 'RANDOM 隨機' : c.name}
                      </div>
                    </div>
                  </div>

                  <CpuPicker id={id} />
                  {!(cpuMap[id] > 0) && <PadInfo id={id} onSetup={() => setWizard(id)} compact={compact} />}
                </div>
              )
            })}
          </div>

          <div className="flex flex-col items-center gap-1.5">
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => { sfx('ui'); setStep('stage') }}
                className="rounded-xl bg-white/15 border border-white/25 px-5 py-2 text-sm font-bold text-white hover:bg-white/25 transition-all"
              >
                ← 重選地圖
              </button>
              {allReady ? (
                <button
                  disabled={netRole === 'guest'}
                  onClick={startMatchNow}
                  className="rounded-xl bg-yellow-300 px-12 py-2 text-2xl font-black italic text-black hover:bg-yellow-200 active:scale-95 transition-all shadow-lg shadow-yellow-500/30 animate-pulse disabled:opacity-45 disabled:cursor-not-allowed"
                >
                  {netRole === 'guest' ? '等待房主開始...' : 'Smash!!!'}
                </button>
              ) : (
                <div className="rounded-xl border border-white/20 bg-black/50 px-6 py-2 text-sm font-bold text-white/70">
                  Ready {readyCount}/{lockIds.length}
                </div>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-center gap-2.5 text-xs text-white/60">
              <button
                type="button"
                onClick={() => { sfx('ui'); onGuide(selection[safePicker]) }}
                className="flex items-center gap-1.5 rounded-full bg-cyan-500/20 px-3.5 py-1 text-cyan-200 hover:bg-cyan-500/35 hover:text-white transition-all border border-cyan-400/35"
              >
                <span>🎓</span>
                <span>角色遊玩教學</span>
              </button>
              <button
                type="button"
                onClick={() => setShowHelp(true)}
                className="flex items-center gap-1.5 rounded-full bg-white/10 px-3.5 py-1 text-white/80 hover:bg-white/20 hover:text-white transition-all border border-white/10 hover:border-white/25"
              >
                <span>📖</span>
                <span>操作指南 & 按鍵說明</span>
              </button>
              <span className="text-white/20">|</span>
              <PadStatus />
            </div>
          </div>
        </>
      )}

      {wizard && <PadWizard id={wizard} onClose={() => setWizard(null)} />}
      {showAssign && <PadAssignScreen onClose={() => setShowAssign(false)} />}
      {showHelp && <HelpModal onClose={() => setShowHelp(false)} />}
    </div>
  )
}

/** 暫停輸入控制（Capture 階段攔截 Esc＋手把 Start / P 鍵輪詢） */
function usePauseControl(blocked: boolean) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.code !== 'Escape' || e.repeat) return
      const s = useGameStore.getState()
      if (blocked || s.phase !== 'playing' || isGuestNow()) return
      const target = (e.target as HTMLElement | null) ?? (document.activeElement as HTMLElement | null)
      const tag = target?.tagName
      const isText = (tag === 'INPUT' && !['range', 'button', 'checkbox', 'radio'].includes((target as HTMLInputElement).type)) || tag === 'TEXTAREA' || target?.isContentEditable
      if (isText) return
      e.preventDefault()
      if (document.activeElement instanceof HTMLElement && document.activeElement !== document.body) {
        document.activeElement.blur()
      }
      debugKeys.pause = false
      sfx('ui')
      s.setPaused(!s.paused)
    }
    window.addEventListener('keydown', onKey, true)
    let raf = 0
    const loop = () => {
      const { toggle } = pollPause()
      const s = useGameStore.getState()
      if (!blocked && s.phase === 'playing' && toggle && !isGuestNow()) {
        s.setPaused(!s.paused)
      }
      raf = requestAnimationFrame(loop)
    }
    raf = requestAnimationFrame(loop)
    return () => {
      window.removeEventListener('keydown', onKey, true)
      cancelAnimationFrame(raf)
    }
  }, [blocked])
}

/** 診斷資訊：連線時右上角有小標籤；按 Tab 開關詳細面板（單機也能看 FPS 與場上物件數） */
function NetStatsBadge() {
  const stats = useNetStore((s) => s.stats)
  const role = useNetStore((s) => s.role)
  const roomCode = useNetStore((s) => s.roomCode)
  const mySlot = useNetStore((s) => s.mySlot)
  const [detail, setDetail] = useState(false)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.code !== 'Tab' || e.repeat) return
      e.preventDefault() // 避免瀏覽器把焦點跳到別的按鈕
      setDetail((d) => !d)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])
  const net = role !== 'offline'
  const bad = net && ((stats.rtt ?? 0) > 150 || stats.fps < 40 || (role === 'guest' && stats.snapHz < 12))
  const warn = net && ((stats.rtt ?? 0) > 80 || stats.fps < 52 || (role === 'guest' && stats.snapHz < 22))
  const tone = bad ? 'bg-red-600/75 text-white' : warn ? 'bg-yellow-500/75 text-black' : 'bg-black/55 text-emerald-300'
  if (!detail) return null
  return (
    <div className={`pointer-events-none absolute right-2 top-2 z-30 rounded-xl px-2.5 py-1 font-mono text-[11px] font-bold backdrop-blur ${tone}`}>
      <div>{net ? (role === 'guest' ? `延遲 ${stats.rtt ?? '--'}ms · 收包 ${stats.snapHz}/s · ` : `送包 ${stats.snapHz}/s · `) : ''}FPS {stats.fps}{net ? '' : ' (Tab 關閉)'}</div>
      {detail && (
        <div className="mt-1 space-y-0.5 border-t border-white/25 pt-1 text-[10px] font-semibold leading-tight opacity-95">
          <div>模式：{role === 'offline' ? '單機' : role === 'host' ? '房主' : '房客'}{roomCode ? ` · 房號 ${roomCode}` : ''}{mySlot ? ` · ${mySlot.toUpperCase()}` : ''}</div>
          {net && <div>封包：{netRuntime.lastBytes ? `${(netRuntime.lastBytes / 1024).toFixed(1)}KB` : '--'} · 間隔 {netRuntime.interval}ms · 佇列 {Math.round((netRuntime.ws?.bufferedAmount ?? 0) / 1024)}KB</div>}
          <div>場上：投射物 {runtime.projectiles.length} · 特效 {runtime.fx.length} · 召喚物 {runtime.summons.length} · 區域 {runtime.zones.length}</div>
          <div>Tab 關閉此面板</div>
        </div>
      )}
    </div>
  )
}

function PauseOverlay({ onGuide, active }: { onGuide: () => void; active: boolean }) {
  const setPaused = useGameStore((s) => s.setPaused)
  const start = useGameStore((s) => s.startMatch)
  const toMenu = useGameStore((s) => s.toMenu)
  const stageId = useGameStore((s) => s.stageId)
  const currentStage = resolveStage(stageId)
  const [focusIdx, setFocusIdx] = useState(0)
  const ready = useButtonsReleased(active)

  const netRole = useNetStore((s) => s.role)
  const guest = netRole === 'guest'
  const actions = [
    () => { if (!guest) setPaused(false) },
    onGuide,
    () => {
      if (netRole === 'guest') return
      clearEntities(); start(); resetSimStage(); broadcastStart()
    },
    () => { if (!guest) toMenu() },
  ]

  // 焦點：0-3 按鈕列，4 音樂音量，5 音效音量（搖桿上下換列、左右在按鈕間移動／調滑桿）
  const adjustVol = (which: 4 | 5, d: number) => {
    const a = useAudioStore.getState()
    const cur = which === 4 ? a.bgmVolume : a.volume
    const v = Math.min(1, Math.max(0, Math.round((cur + d * 0.05) * 20) / 20))
    if (which === 4) { a.setBgmVolume(v); if (v > 0 && a.bgmMuted) a.setBgmMuted(false) }
    else { a.setVolume(v); if (v > 0 && a.muted) a.setMuted(false) }
  }
  const confirmFocus = () => {
    sfx('ui')
    if (focusIdx === 4) { const a = useAudioStore.getState(); a.setBgmMuted(!a.bgmMuted) }
    else if (focusIdx === 5) { const a = useAudioStore.getState(); a.setMuted(!a.muted) }
    else actions[focusIdx]?.()
  }
  usePadMenu(active && ready, confirmFocus, (_id, dx, dy) => {
    if (dy) {
      setFocusIdx((i) => {
        if (dy > 0) return i < 4 ? 4 : Math.min(5, i + 1)
        return i === 5 ? 4 : i === 4 ? 0 : i
      })
    } else if (dx) {
      if (focusIdx >= 4) adjustVol(focusIdx as 4 | 5, dx * 2)
      else setFocusIdx((i) => (i + dx + actions.length) % actions.length)
    }
  }, undefined, true) // 暫停頁不用游標：手把 A/B 直接確認

  useEffect(() => {
    if (!active) return
    const onKey = (e: KeyboardEvent) => {
      if (e.code === 'Enter' || e.code === 'Space' || e.code === 'KeyJ') {
        e.preventDefault()
        confirmFocus()
      } else if (e.code === 'KeyR') {
        e.preventDefault(); if (!guest) { clearEntities(); start(); resetSimStage(); broadcastStart() }
      } else if (e.code === 'KeyM') {
        e.preventDefault(); if (!guest) toMenu()
      } else if (e.code === 'KeyG') {
        e.preventDefault(); onGuide()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [active, focusIdx, start, toMenu, onGuide])

  const btnRing = (idx: number) =>
    focusIdx === idx ? 'ring-4 ring-yellow-300 scale-105 shadow-lg shadow-yellow-300/25' : 'opacity-85 hover:opacity-100'

  return (
    <div className="ui-fade pointer-events-auto absolute inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4 text-white">
      <div className="ui-pop w-full max-w-xl rounded-2xl border-2 border-yellow-300/70 bg-black/80 p-6 backdrop-blur-md shadow-2xl flex flex-col items-center gap-4">
        <span className="rounded bg-yellow-300 px-2.5 py-0.5 text-xs font-black tracking-widest text-black uppercase">PAUSED // 遊戲暫停</span>
        <div className="text-4xl font-black italic tracking-widest">PAUSED</div>
        <div className="flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-4 py-1 text-xs text-white/85">
          <span>🏟️ {currentStage.theme.name}</span>
          <span className="text-yellow-300 font-bold">· {currentStage.theme.tag.replace(/^.*?主場・/, '')}</span>
        </div>
        {guest && <div className="rounded-xl border border-yellow-300/40 bg-yellow-300/15 px-4 py-1.5 text-sm font-bold text-yellow-200">⏸ 房主暫停中，等房主繼續…</div>}
        <div className="flex flex-wrap justify-center gap-2.5">
          <button onClick={actions[0]} hidden={guest} className={`rounded-xl bg-yellow-300 px-6 py-2 font-black text-black hover:bg-yellow-200 transition shadow-lg shadow-yellow-500/20 ${btnRing(0)}`}>繼續</button>
          <button onClick={actions[1]} className={`rounded-xl bg-cyan-400/20 border border-cyan-300/40 px-5 py-2 font-black text-cyan-200 hover:bg-cyan-400/35 transition ${btnRing(1)}`}>🎓 角色教學</button>
          <button onClick={actions[2]} hidden={guest} className={`rounded-xl border border-white/20 bg-white/10 px-5 py-2 font-bold text-white hover:bg-white/20 transition ${btnRing(2)}`}>重新開始</button>
          <button onClick={actions[3]} hidden={guest} className={`rounded-xl border border-white/20 bg-white/10 px-5 py-2 font-bold text-white hover:bg-white/20 transition ${btnRing(3)}`}>回選單</button>
        </div>
        <AudioControl focus={focusIdx >= 4 ? (focusIdx as 4 | 5) : null} />
        <div className="rounded-full border border-white/15 bg-black/50 px-3.5 py-1 text-[11px] font-semibold text-white/65 text-center">
          WASD / 方向鍵 / 手把選擇項目（下：音量，左右調整，A 靜音） · Enter / Space / 手把 A 確認 · Esc / P / Start 繼續
        </div>
      </div>
    </div>
  )
}

function AudioControl({ focus = null }: { focus?: 4 | 5 | null } = {}) {
  const muted = useAudioStore((s) => s.muted)
  const bgmMuted = useAudioStore((s) => s.bgmMuted)
  const volume = useAudioStore((s) => s.volume)
  const bgmVolume = useAudioStore((s) => s.bgmVolume)
  const setMuted = useAudioStore((s) => s.setMuted)
  const setBgmMuted = useAudioStore((s) => s.setBgmMuted)
  const setVolume = useAudioStore((s) => s.setVolume)
  const setBgmVolume = useAudioStore((s) => s.setBgmVolume)
  const musicOff = bgmMuted || muted

  return (
    <div className={`flex items-center gap-2 rounded-full bg-black/60 px-3 py-1.5 text-xs text-white/90 backdrop-blur shadow-md ring-1 select-none ${focus ? 'ring-yellow-300 ring-2' : 'ring-white/10'}`}>
      {/* 音樂：圖示切換 BGM 開關，滑桿調音樂音量 */}
      <button
        type="button"
        onClick={() => setBgmMuted(!bgmMuted)}
        className={`text-sm hover:scale-110 active:scale-95 transition-all ${musicOff ? 'opacity-40 line-through' : ''}`}
        title="切換背景音樂 BGM（亦可按鍵盤 B）"
      >
        🎵
      </button>
      <input
        type="range" min={0} max={1} step={0.05}
        value={musicOff ? 0 : bgmVolume}
        onChange={(e) => {
          const v = parseFloat(e.target.value)
          setBgmVolume(v)
          if (v > 0 && bgmMuted) setBgmMuted(false)
        }}
        className={`h-1.5 w-16 cursor-pointer accent-sky-400 ${focus === 4 ? 'outline outline-2 outline-yellow-300' : ''}`}
        title={`音樂音量: ${Math.round((musicOff ? 0 : bgmVolume) * 100)}%`}
      />
      <span className="w-8 text-right font-mono text-[12px] text-white/70">{musicOff ? '0%' : `${Math.round(bgmVolume * 100)}%`}</span>
      <span className="h-4 w-px bg-white/20" />
      {/* 音效：圖示切換總靜音，滑桿調音效音量 */}
      <button
        type="button"
        onClick={() => setMuted(!muted)}
        className="text-sm hover:scale-110 active:scale-95 transition-transform"
        title="切換總靜音（亦可按鍵盤 M）"
      >
        {muted || volume === 0 ? '🔇' : volume < 0.5 ? '🔉' : '🔊'}
      </button>
      <input
        type="range" min={0} max={1} step={0.05}
        value={muted ? 0 : volume}
        onChange={(e) => {
          const v = parseFloat(e.target.value)
          setVolume(v)
          if (muted && v > 0) setMuted(false)
        }}
        className={`h-1.5 w-16 cursor-pointer accent-yellow-400 ${focus === 5 ? 'outline outline-2 outline-yellow-300' : ''}`}
        title={`音效音量: ${Math.round((muted ? 0 : volume) * 100)}%`}
      />
      <span className="w-8 text-right font-mono text-[12px] text-white/70">{muted ? '0%' : `${Math.round(volume * 100)}%`}</span>
    </div>
  )
}

function ProfileModal({ onClose }: { onClose: () => void }) {
  const { uid, username, nickname, avatarDataUrl, wins, losses, totalKos, register, login, logout, setNickname, setAvatar, resetStats } = useProfileStore()
  const [nameInput, setNameInput] = useState(nickname)
  const [authMode, setAuthMode] = useState<'login' | 'register'>('login')
  const [authUser, setAuthUser] = useState('')
  const [authPass, setAuthPass] = useState('')
  const [authNick, setAuthNick] = useState('')
  const [authErr, setAuthErr] = useState<string | null>(null)
  const [copied, setCopied] = useState(false)
  const [err, setErr] = useState<string | null>(null)
  const total = wins + losses
  const winRate = total > 0 ? Math.round((wins / total) * 100) : 0

  useEffect(() => {
    setNameInput(nickname)
  }, [nickname])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.code === 'Escape') { e.preventDefault(); onClose() }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  usePadMenu(true, () => {
    const tag = document.activeElement?.tagName
    if (tag !== 'INPUT' && tag !== 'TEXTAREA') onClose()
  })

  const handleCopyUid = () => {
    navigator.clipboard?.writeText(uid).catch(() => { })
    setCopied(true)
    setTimeout(() => setCopied(false), 1400)
  }

  const handleAuthSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    setAuthErr(null)
    const res = authMode === 'login'
      ? login(authUser, authPass)
      : register(authUser, authPass, authNick)
    if (!res.ok) {
      setAuthErr(res.error)
      return
    }
    sfx('ui')
    setAuthUser('')
    setAuthPass('')
    setAuthNick('')
  }

  const handleUpload = async (file: File | null) => {
    if (!file) return
    try {
      setErr(null)
      const dataUrl = await resizeAvatarFile(file)
      setAvatar(dataUrl)
      sfx('ui')
    } catch (e: any) {
      setErr(e?.message ?? '上傳失敗')
    }
  }

  return (
    <div className="ui-fade pointer-events-auto absolute inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4" onClick={onClose}>
      <div className="ui-pop w-full max-w-md max-h-[92vh] overflow-y-auto rounded-2xl border-2 border-white/20 bg-black/80 backdrop-blur-md p-5 text-white shadow-2xl space-y-4" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between border-b border-white/10 pb-3">
          <div className="flex items-center gap-2">
            <span className="rounded bg-yellow-300 px-2 py-0.5 text-[11px] font-black tracking-widest text-black uppercase">PROFILE</span>
            <span className="text-base font-black tracking-wider">👤 玩家帳號與戰績紀錄</span>
          </div>
          <button type="button" onClick={onClose} className="rounded-xl border border-white/20 bg-white/10 px-3 py-1 text-xs font-bold hover:bg-white/20">✕ 關閉</button>
        </div>

        {/* UID 顯示列 */}
        <div className="flex items-center justify-between rounded-xl border border-cyan-400/25 bg-cyan-950/30 px-3 py-2">
          <div className="flex items-center gap-2 text-xs">
            <span className="rounded bg-cyan-400/20 px-1.5 py-0.5 font-mono font-black text-cyan-300">UID</span>
            <span className="font-mono text-sm font-black tracking-wider text-white">{uid}</span>
            {username ? (
              <span className="text-[13px] text-emerald-300">· 帳號：{username}</span>
            ) : (
              <span className="text-[13px] text-amber-300">· 訪客模式</span>
            )}
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={handleCopyUid}
              className="rounded bg-white/10 px-2 py-0.5 text-[12px] font-bold hover:bg-white/20"
            >
              {copied ? '✓ 已複製' : '複製 UID'}
            </button>
            {username && (
              <button
                type="button"
                onClick={() => { sfx('ui'); logout() }}
                className="rounded bg-rose-500/25 px-2 py-0.5 text-[12px] font-bold text-rose-200 hover:bg-rose-500/40"
              >
                登出
              </button>
            )}
          </div>
        </div>

        {/* 訪客時顯示登入 / 註冊表單 */}
        {!username && (
          <form onSubmit={handleAuthSubmit} className="rounded-xl border border-white/15 bg-white/5 p-3 space-y-2.5">
            <div className="flex gap-1.5">
              <button
                type="button"
                onClick={() => { setAuthMode('login'); setAuthErr(null) }}
                className={`flex-1 rounded-lg py-1 text-xs font-black transition ${authMode === 'login' ? 'bg-yellow-300 text-black' : 'bg-white/10 text-white/70 hover:bg-white/20'}`}
              >
                登入帳號
              </button>
              <button
                type="button"
                onClick={() => { setAuthMode('register'); setAuthErr(null) }}
                className={`flex-1 rounded-lg py-1 text-xs font-black transition ${authMode === 'register' ? 'bg-cyan-400 text-black' : 'bg-white/10 text-white/70 hover:bg-white/20'}`}
              >
                註冊新帳號 (取得 UID)
              </button>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <input
                type="text"
                placeholder="帳號 (3~16位英數字)"
                value={authUser}
                onChange={(e) => setAuthUser(e.target.value)}
                onKeyDown={(e) => e.stopPropagation()}
                maxLength={16}
                className="select-text rounded-lg border border-white/20 bg-black/40 px-2.5 py-1.5 text-xs text-white placeholder:text-white/40 focus:border-yellow-300 focus:outline-none"
              />
              <input
                type="password"
                placeholder="密碼 (至少4位)"
                value={authPass}
                onChange={(e) => setAuthPass(e.target.value)}
                onKeyDown={(e) => e.stopPropagation()}
                className="select-text rounded-lg border border-white/20 bg-black/40 px-2.5 py-1.5 text-xs text-white placeholder:text-white/40 focus:border-yellow-300 focus:outline-none"
              />
            </div>
            {authMode === 'register' && (
              <input
                type="text"
                placeholder="玩家暱稱（選填，預設同帳號）"
                value={authNick}
                onChange={(e) => setAuthNick(e.target.value)}
                onKeyDown={(e) => e.stopPropagation()}
                maxLength={16}
                className="w-full select-text rounded-lg border border-white/20 bg-black/40 px-2.5 py-1.5 text-xs text-white placeholder:text-white/40 focus:border-cyan-300 focus:outline-none"
              />
            )}
            {authErr && <div className="text-xs font-bold text-rose-400">{authErr}</div>}
            <button
              type="submit"
              className={`w-full rounded-lg py-1.5 text-xs font-black text-black transition ${authMode === 'login' ? 'bg-yellow-300 hover:bg-yellow-200' : 'bg-cyan-400 hover:bg-cyan-300'}`}
            >
              {authMode === 'login' ? '🔐 登入帳號' : '✨ 註冊並配發專屬 8 位數 UID'}
            </button>
          </form>
        )}

        <div className="flex items-center gap-4">
          <div className="relative h-20 w-20 shrink-0 overflow-hidden rounded-2xl border-2 border-yellow-300/80 bg-slate-900 flex items-center justify-center shadow-lg">
            {avatarDataUrl ? (
              <img src={avatarDataUrl} alt="avatar" className="h-full w-full object-cover" />
            ) : (
              <span className="text-3xl">👤</span>
            )}
          </div>
          <div className="flex-1 space-y-2">
            <label className="block text-[13px] font-bold text-white/60">玩家暱稱</label>
            <div className="flex gap-1.5">
              <input
                type="text"
                maxLength={16}
                value={nameInput}
                onChange={(e) => { setNameInput(e.target.value); setNickname(e.target.value) }}
                onKeyDown={(e) => e.stopPropagation()}
                className="flex-1 select-text rounded-lg border border-white/20 bg-white/10 px-2.5 py-1 text-sm font-bold text-white focus:border-yellow-300 focus:outline-none"
              />
            </div>
            <div className="flex flex-wrap gap-2">
              <label className="cursor-pointer rounded-lg bg-cyan-400 px-3 py-1 text-xs font-black text-black hover:bg-cyan-300 transition">
                📷 上傳頭貼
                <input type="file" accept="image/*" className="hidden" onChange={(e) => handleUpload(e.target.files?.[0] ?? null)} />
              </label>
              {avatarDataUrl && (
                <button type="button" onClick={() => setAvatar(null)} className="rounded-lg bg-white/15 px-2.5 py-1 text-xs font-bold hover:bg-red-500/40">
                  移除頭貼
                </button>
              )}
            </div>
            {err && <div className="text-xs text-red-400">{err}</div>}
          </div>
        </div>

        <div className="grid grid-cols-4 gap-2 rounded-xl border border-white/10 bg-white/5 p-3 text-center">
          <div>
            <div className="text-[12px] text-white/55">勝場</div>
            <div className="text-xl font-black text-emerald-400 font-mono">{wins}</div>
          </div>
          <div>
            <div className="text-[12px] text-white/55">敗場</div>
            <div className="text-xl font-black text-rose-400 font-mono">{losses}</div>
          </div>
          <div>
            <div className="text-[12px] text-white/55">勝率</div>
            <div className="text-xl font-black text-yellow-300 font-mono">{winRate}%</div>
          </div>
          <div>
            <div className="text-[12px] text-white/55">總擊墜</div>
            <div className="text-xl font-black text-cyan-300 font-mono">{totalKos}</div>
          </div>
        </div>

        <div className="flex items-center justify-between pt-1">
          <button type="button" onClick={resetStats} className="rounded-lg bg-white/10 px-3 py-1.5 text-xs text-white/60 hover:bg-red-500/30 hover:text-white">
            重置勝敗紀錄
          </button>
          <button type="button" onClick={onClose} className="rounded-lg bg-yellow-300 px-5 py-1.5 text-xs font-black text-black hover:bg-yellow-200">
            完成
          </button>
        </div>
      </div>
    </div>
  )
}

/** 計時賽倒數時鐘（置頂）；平手進入 Sudden Death 後改顯示紅色 SUDDEN DEATH 橫幅 */
function MatchClock() {
  const timedMode = useGameStore((s) => s.timedMode)
  const left = useGameStore((s) => s.matchTimeLeft)
  const sd = useGameStore((s) => s.timeoutSD)
  if (sd) {
    return (
      <div className="pointer-events-none absolute left-1/2 top-2 z-30 -translate-x-1/2 animate-pulse rounded-full border-2 border-red-400 bg-red-600/85 px-5 py-1 text-sm font-black tracking-widest text-white shadow-lg">
        💀 SUDDEN DEATH
      </div>
    )
  }
  if (!timedMode || left == null) return null
  const low = left <= 10
  return (
    <div className={`pointer-events-none absolute left-1/2 top-2 z-30 -translate-x-1/2 rounded-xl border-2 px-5 py-0.5 font-mono text-2xl font-black shadow-lg ${low ? 'animate-pulse border-red-400 bg-red-900/80 text-red-200' : 'border-white/30 bg-black/60 text-white'}`}>
      ⏱ {Math.floor(left / 60)}:{String(left % 60).padStart(2, '0')}
    </div>
  )
}

export function HUD() {
  const [guideChar, setGuideChar] = useState<CharacterId | null>(null)
  const [showProfile, setShowProfile] = useState(false)
  const [cursorUi, setCursorUi] = useState(false)
  useEffect(() => {
    const iv = window.setInterval(() => setCursorUi(!!document.querySelector('[data-cursor-ui]')), 200)
    return () => window.clearInterval(iv)
  }, [])
  const [resultStep, setResultStep] = useState<'podium' | 'stats'>('podium')
  const [cutDone, setCutDone] = useState(false) // 勝利／MVP 專屬過場是否已播完
  const [cutSettling, setCutSettling] = useState(false) // 過場進入最後 700ms 縮回展台階段
  const [winQuote, setWinQuote] = useState('')
  const podiumSlotRef = useRef<HTMLDivElement>(null)
  const [endFocusIdx, setEndFocusIdx] = useState(1)
  usePauseControl(guideChar !== null || showProfile)
  const profile = useProfileStore()
  const recordedRef = useRef(false)
  const cpuMapForTouch = useGameStore((st) => st.cpu)
  const allCpu = getActiveFighterIds().every((fid) => (cpuMapForTouch[fid] ?? 0) > 0) // 全員都是電腦：不需要操控按鈕
  const [showTouch, setShowTouch] = useState(() => {
    if (typeof window === 'undefined' || connectedPadCount() > 0) return false
    return window.matchMedia?.('(pointer: coarse)').matches || window.innerWidth < 768
  })

  const touchUi = showTouch && !allCpu // 實際顯示觸控按鈕（玩家框的位置、大小也依此決定）
  useEffect(() => {
    // 自動偵測：最後一次使用的輸入裝置決定是否顯示觸控搖桿
    const off = () => setShowTouch(false)
    const onPointer = (e: PointerEvent) => setShowTouch(e.pointerType === 'touch')
    window.addEventListener('gamepadconnected', off)
    window.addEventListener('keydown', off)
    window.addEventListener('pointerdown', onPointer)
    const iv = window.setInterval(() => { if (connectedPadCount() > 0 && [...(navigator.getGamepads?.() ?? [])].some((p) => p?.buttons.some((b) => b.pressed))) off() }, 300)
    return () => {
      window.removeEventListener('gamepadconnected', off)
      window.removeEventListener('keydown', off)
      window.removeEventListener('pointerdown', onPointer)
      window.clearInterval(iv)
    }
  }, [])
  const paused = useGameStore((s) => s.paused)
  const ui = useGameStore((s) => s.ui)
  const phase = useGameStore((s) => s.phase)
  const winner = useGameStore((s) => s.winner)
  const playerCount = useGameStore((s) => s.playerCount)
  const selection = useGameStore((s) => s.selection)
  const randomSlots = useGameStore((s) => s.randomSlots)
  const setPaused = useGameStore((s) => s.setPaused)
  const ultCutin = useGameStore((s) => s.ultCutin)
  const fatalFlash = useGameStore((s) => s.fatalFlash)
  const countdown = useGameStore((s) => s.countdown)
  const gameFinish = useGameStore((s) => s.gameFinish)
  const start = useGameStore((s) => s.startMatch)
  const toMenu = useGameStore((s) => s.toMenu)

  useEffect(() => {
    if (phase === 'playing') {
      recordedRef.current = false
      setResultStep('podium')
      setCutDone(false)
      setCutSettling(false)
      setWinQuote('')
    } else if (phase === 'ended' && winner && !recordedRef.current) {
      recordedRef.current = true
      resetFormsForResult() // 結算畫面的 3D 模型回到最初的樣子（取消變身／持刀／覺醒外觀）
      const mySlot = useNetStore.getState().mySlot ?? 'p1'
      if (useGameStore.getState().cpu[mySlot] === 0) {
        const myStats = ui[mySlot]?.stats
        profile.recordMatch(winner === mySlot, myStats?.kos ?? 0)
      }
    }
  }, [phase, winner])
  const activeIds = ALL_FIGHTER_IDS.slice(0, playerCount)
  const rankedIds = [...activeIds].sort((a, b) => {
    if (a === winner) return -1
    if (b === winner) return 1
    return (ui[b]?.stats.kos ?? 0) - (ui[a]?.stats.kos ?? 0)
  })

  const [podiumFocusIdx, setPodiumFocusIdx] = useState(1)
  const hostOnly = (fn: () => void) => () => { if (isGuestNow()) { sfx('block'); return } fn() }
  const restartMatch = hostOnly(() => { clearEntities(); start(); resetSimStage(); broadcastStart() })
  const menuHost = hostOnly(toMenu)
  const podiumActions = [
    () => { sfx('ui'); setResultStep('stats'); setEndFocusIdx(1) },
    restartMatch,
    menuHost,
  ]
  const endActions = [
    () => { sfx('ui'); setResultStep('podium'); setPodiumFocusIdx(1) },
    restartMatch,
    menuHost,
  ]

  usePadMenu(
    phase === 'ended' && !guideChar && !showProfile && (cutDone || resultStep === 'stats'), // 勝利過場播放中不接受結算按鈕（打完最後一擊還在狂按時，會直接觸發「再來一場」把過場打斷）
    () => {
      sfx('ui')
      if (resultStep === 'podium') {
        podiumActions[podiumFocusIdx]?.()
      } else {
        endActions[endFocusIdx]?.()
      }
    },
    (_id, dx, dy) => {
      const step = dx || dy
      if (!step) return
      if (resultStep === 'podium') setPodiumFocusIdx((i) => (i + step + 3) % 3)
      else setEndFocusIdx((i) => (i + step + 3) % 3)
    },
    undefined,
    true, // 結算頁不用游標：手把 A/B 直接確認
  )

  useEffect(() => {
    if (guideChar || showProfile) return
    const onKey = (e: KeyboardEvent) => {
      const target = (e.target as HTMLElement | null) ?? (document.activeElement as HTMLElement | null)
      const tag = target?.tagName
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || target?.isContentEditable) return
      if (phase === 'ended') {
        if (resultStep === 'podium' && !cutDone) return // 過場還在播：先不處理（Enter／Space／Esc 由過場本身當成「跳過」）
        if (e.code === 'ArrowLeft' || e.code === 'KeyA') {
          e.preventDefault(); sfx('ui')
          if (resultStep === 'podium') setPodiumFocusIdx((i) => (i + 2) % 3)
          else setEndFocusIdx((i) => (i + 2) % 3)
        } else if (e.code === 'ArrowRight' || e.code === 'KeyD') {
          e.preventDefault(); sfx('ui')
          if (resultStep === 'podium') setPodiumFocusIdx((i) => (i + 1) % 3)
          else setEndFocusIdx((i) => (i + 1) % 3)
        } else if (e.code === 'Enter' || e.code === 'Space' || e.code === 'KeyJ') {
          e.preventDefault()
          sfx('ui')
          if (resultStep === 'podium') {
            podiumActions[podiumFocusIdx]?.()
          } else {
            endActions[endFocusIdx]?.()
          }
        } else if (e.code === 'Escape' || e.code === 'KeyM') {
          e.preventDefault()
          menuHost()
        }
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [phase, guideChar, showProfile, resultStep, podiumFocusIdx, endFocusIdx, start, toMenu, cutDone])

  return (
    <div className="pointer-events-none absolute inset-0">
      {phase !== 'playing' && (
        <button
          type="button"
          onClick={() => { sfx('ui'); setShowProfile(true) }}
          className={`pointer-events-auto absolute ${phase === 'menu' ? 'bottom-3 left-3' : 'top-3 right-3'} z-30 flex items-center gap-2 rounded-full border border-white/20 bg-black/75 pl-1.5 pr-3 py-1 text-xs text-white shadow-lg backdrop-blur-md hover:border-yellow-300/70 transition`}
          title="點擊編輯玩家頭貼與查看勝敗紀錄"
        >
          <div className="h-7 w-7 overflow-hidden rounded-full border border-yellow-300/70 bg-slate-800 flex items-center justify-center shrink-0">
            {profile.avatarDataUrl ? (
              <img src={profile.avatarDataUrl} alt="" className="h-full w-full object-cover" />
            ) : (
              <span className="text-sm">👤</span>
            )}
          </div>
          <div className="text-left leading-tight">
            <div className="flex items-center gap-1.5 font-black text-white">
              <span>{profile.nickname}</span>
              <span className="rounded bg-cyan-400/20 px-1 py-0.2 font-mono text-[9px] font-bold text-cyan-300">
                UID:{profile.uid}
              </span>
            </div>
            <div className="text-[10px] font-bold text-yellow-300">
              🏆 {profile.wins}勝 {profile.losses}敗
            </div>
          </div>
        </button>
      )}
      {phase !== 'menu' && (
        <div className={`absolute inset-x-0 flex ${playerCount > 2 ? 'flex-nowrap gap-1.5' : 'flex-wrap gap-6'} px-3 ${touchUi
          ? 'top-12 justify-center'
          : 'bottom-3 justify-center'
          }`}>
          {activeIds.map((id) => (
            <Card key={id} id={id} u={ui[id]} compact={playerCount > 2 || touchUi} />
          ))}
        </div>
      )}
      {phase === 'playing' && !paused && touchUi && <TouchControls />}
      {phase === 'playing' && !paused && showTouch && allCpu && (
        <button
          type="button"
          onPointerDown={(e) => { e.preventDefault(); if (!isGuestNow()) setPaused(true) }}
          className="absolute top-3 left-3 z-30 rounded-full bg-black/60 border border-white/25 px-3 py-1.5 text-xs font-black text-white shadow backdrop-blur"
        >
          ⏸ 暫停
        </button>
      )}
      <PhaseWipe phase={phase} />
      {phase === 'menu' && <Menu onGuide={setGuideChar} guideOpen={guideChar !== null} />}
      <VirtualCursors active={phase === 'menu' || guideChar !== null || showProfile || cursorUi} />
      {phase === 'playing' && <MatchClock />}
      {phase === 'playing' && <TeamStocksBar ui={ui} />}
      {phase === 'playing' && !paused && <EdgeMarksOverlay />}
      {phase === 'playing' && countdown && !paused && (
        <div className="pointer-events-none absolute inset-0 z-40 flex items-center justify-center">
          <div
            key={countdown}
            className={`font-black italic tracking-tight drop-shadow-[0_6px_18px_rgba(0,0,0,0.95)] animate-bounce ${countdown === 'SMASH!!!'
              ? 'text-6xl sm:text-8xl text-yellow-300'
              : 'text-7xl sm:text-9xl text-white'
              }`}
            style={{ WebkitTextStroke: '6px #000', paintOrder: 'stroke fill' }}
          >
            {countdown}
          </div>
        </div>
      )}
      {phase === 'playing' && gameFinish && !paused && (
        <div className="pointer-events-none absolute inset-0 z-40 flex items-center justify-center bg-black/20 overflow-hidden">
          <div
            className="ui-pop text-7xl sm:text-9xl font-black italic tracking-tight drop-shadow-[0_10px_28px_rgba(0,0,0,0.95)]"
            style={{ WebkitTextStroke: '4px #000', transform: 'skewX(-10deg) scale(1.06)', backgroundImage: 'linear-gradient(180deg,#fef08a 0%,#facc15 35%,#4ade80 70%,#16a34a 100%)', WebkitBackgroundClip: 'text', backgroundClip: 'text', color: 'transparent', paintOrder: 'stroke fill' }}
          >
            GAME!!!
          </div>
        </div>
      )}
      {phase === 'playing' && fatalFlash && (
        <div
          className="pointer-events-none absolute inset-0 z-40"
          style={{
            background: 'radial-gradient(circle at 50% 50%, rgba(239,68,68,0.35) 0%, rgba(185,28,28,0.65) 45%, rgba(0,0,0,0.88) 100%)',
            backgroundImage:
              'repeating-conic-gradient(from 0deg at 50% 50%, rgba(255,255,255,0.22) 0deg 2deg, transparent 2deg 14deg), radial-gradient(circle at 50% 50%, rgba(239,68,68,0.28) 0%, rgba(153,27,27,0.6) 52%, rgba(0,0,0,0.88) 100%)',
          }}
        />
      )}
      {phase === 'playing' && ultCutin && (
        <div
          className="pointer-events-none absolute inset-0 z-40 flex items-center justify-center bg-black/65 backdrop-blur-[3px]"
          style={{
            backgroundImage: `radial-gradient(circle at 50% 50%, ${ultCutin.color}33 0%, transparent 65%), repeating-conic-gradient(from 0deg at 50% 50%, rgba(255,255,255,0.08) 0deg 2deg, transparent 2deg 12deg)`,
          }}
        >
          <div
            className="relative flex w-full items-center justify-center gap-6 overflow-hidden border-y-4 border-white py-5"
            style={{
              background: `linear-gradient(110deg, #020617 0%, ${ultCutin.color}dd 38%, #020617 100%)`,
              transform: 'skewY(-3deg)',
              boxShadow: `0 0 42px ${ultCutin.color}, inset 0 0 24px rgba(255,255,255,0.28)`,
            }}
          >
            <div
              className="pointer-events-none absolute inset-0 opacity-45"
              style={{
                backgroundImage: 'repeating-linear-gradient(120deg, rgba(255,255,255,0.14) 0px, rgba(255,255,255,0.14) 8px, transparent 8px, transparent 28px)',
              }}
            />
            <div className="pointer-events-none absolute inset-x-0 top-1 h-0.5 bg-white/80" style={{ boxShadow: `0 0 12px ${ultCutin.color}` }} />
            <div className="pointer-events-none absolute inset-x-0 bottom-1 h-0.5 bg-white/80" style={{ boxShadow: `0 0 12px ${ultCutin.color}` }} />
            <div className="relative h-28 w-28 sm:h-32 sm:w-32 shrink-0 -skew-x-6 overflow-hidden rounded-2xl border-4 border-white ring-2 ring-yellow-300 bg-black shadow-2xl">
              <CharacterPortrait id={ultCutin.charId} className="h-full w-full" />
            </div>
            <div className="relative flex flex-col text-white drop-shadow-[0_4px_8px_rgba(0,0,0,0.95)]">
              <span className="inline-block w-fit rounded bg-black/50 px-2.5 py-0.5 text-[11px] sm:text-xs font-black tracking-[0.3em] text-yellow-300 uppercase border border-yellow-300/60">
                FINAL SMASH // ULTIMATE BURST
              </span>
              <span className="mt-1 text-3xl sm:text-5xl font-black italic tracking-tight">{ultCutin.name}</span>
              <span
                className="mt-1.5 inline-block w-fit rounded-lg px-3 py-0.5 text-sm sm:text-lg font-extrabold text-white border border-white/50"
                style={{ backgroundColor: `${ultCutin.color}55` }}
              >
                {ultCutin.skillName}
              </span>
            </div>
          </div>
        </div>
      )}
      {phase === 'playing' && <NetStatsBadge />}
      {phase === 'playing' && paused && <PauseOverlay active={!guideChar && !showProfile} onGuide={() => { // 開「正在操作的這位」的教學：用場上實際的角色（隨機角色會在開局才決定，selection 不一定是這一場的）
          const me = (useNetStore.getState().mySlot ?? 'p1') as FighterId
          setGuideChar(useGameStore.getState().fighters[me]?.character ?? selection[me] ?? selection.p1)
        }} />}
      {showProfile && <ProfileModal onClose={() => setShowProfile(false)} />}
      {guideChar && <CharGuideModal initialChar={guideChar} onClose={() => setGuideChar(null)} />}
      {phase === 'ended' && winner && resultStep === 'stats' && (() => {
        const gs = useGameStore.getState()
        const matchStage = resolveStage(gs.stageId, gs.stageForm)
        return (
          <div className="ui-fade pointer-events-auto absolute inset-0 z-30 flex flex-col items-center justify-center gap-4 p-4 text-white select-none overflow-y-auto bg-black/85 backdrop-blur-md">
            <StagePreview id={matchStage.id} form={gs.stageForm} className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-15" />
            <div className="relative z-10 flex flex-wrap items-center justify-center gap-3">
              <span className="rounded bg-yellow-300 px-2.5 py-0.5 text-xs font-black tracking-widest text-black uppercase">BATTLE STATS</span>
              <h2 className="text-2xl sm:text-3xl font-black italic tracking-tight">詳細戰績結算</h2>
              <span className="rounded-full border border-white/15 bg-black/60 px-3 py-1 text-xs font-bold text-white/80">
                🏟️ {matchStage.theme.name}
              </span>
            </div>
            <div className="relative z-10 flex flex-wrap items-center justify-center gap-4 max-w-6xl w-full">
              {rankedIds.map((id, rankIdx) => {
                const u = ui[id]
                const pCol = PLAYER_COLORS[id]
                const cpuLv = gs.cpu[id]
                const isWin = id === winner
                const sr = seriesOf(selection[id])
                const rows = [
                  { label: 'KOs 擊墜數', val: `${u.stats.kos}`, kos: u.stats.koList ?? [] as CharacterId[] },
                  { label: '剩餘生命', val: `${u.stocks}` },
                  { label: '最高連段', val: `${u.stats.maxCombo}` },
                  { label: '造成傷害', val: `${u.stats.damageDealt}%` },
                  { label: '承受傷害', val: `${u.stats.damageTaken}%` },
                ]
                return (
                  <div
                    key={id}
                    className={`ui-slide relative w-56 sm:w-64 overflow-hidden rounded-2xl border-2 bg-black/75 backdrop-blur-md shadow-2xl flex flex-col ${isWin ? 'border-yellow-300/80 shadow-yellow-500/15' : 'border-white/20'}`}
                    style={isWin ? undefined : { borderColor: `${pCol}88`, boxShadow: `0 0 0 1px ${pCol}33` }}
                  >
                    {sr && (
                      <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden>
                        <span className="absolute -right-2 top-8 select-none text-[84px] leading-none" style={{ opacity: 0.1 }}>{sr.icon}</span>
                      </div>
                    )}
                    <div className="relative px-3.5 pt-3 pb-2.5 border-b border-white/10">
                      <div className="flex items-center justify-between gap-2">
                        <span className={`rounded-md px-2 py-0.5 text-xs font-black ${isWin ? 'bg-yellow-300 text-black' : rankIdx === 1 ? 'bg-slate-200 text-black' : rankIdx === 2 ? 'bg-amber-400 text-black' : 'bg-white/15 text-white'}`}>
                          {isWin ? '👑 #1' : `#${rankIdx + 1}`}
                        </span>
                        <div className="flex items-center gap-1">
                          <span className="rounded px-2 py-0.5 text-[11px] font-black text-black" style={{ backgroundColor: pCol }}>
                            {id.toUpperCase()}
                          </span>
                          {cpuLv > 0 && (
                            <span className="rounded border border-white/20 bg-white/10 px-1.5 py-0.5 text-[10px] font-bold text-white/85">
                              CPU Lv.{cpuLv}
                            </span>
                          )}
                        </div>
                      </div>
                      <div className="mt-1.5 flex items-baseline justify-between gap-2">
                        <span className="text-lg font-black italic tracking-tight text-white truncate">
                          {SHORT_NAMES[selection[id]]}
                        </span>
                        <span className="text-xs font-bold text-white/65 truncate">{zhNameOf(u.name)}</span>
                      </div>
                    </div>
                    <div className="px-3 pt-2.5">
                      <div className="relative h-28 w-full overflow-hidden rounded-xl border border-white/20 bg-black shadow-lg">
                        <CharacterPortrait id={selection[id]} className="h-full w-full object-cover" />
                        <div className="pointer-events-none absolute inset-0" style={{ boxShadow: `inset 0 0 24px ${pCol}44` }} />
                      </div>
                    </div>
                    <div className="divide-y divide-white/10 text-xs mt-2">
                      {rows.map((r, i) => (
                        <div key={r.label} className={`flex items-center justify-between px-3.5 py-2 font-bold ${i % 2 === 0 ? 'bg-white/[0.03]' : 'bg-transparent'}`}>
                          <span className="text-white/75">{r.label}</span>
                          {r.kos ? (
                            <span className="flex flex-wrap justify-end gap-1 max-w-[70%]" title={r.val}>
                              {r.kos.length === 0 && <span className="font-mono text-sm font-black text-white">0</span>}
                              {r.kos.map((c, k) => (
                                <span key={k} className="relative h-6 w-6 overflow-hidden rounded-full border border-white/40 bg-black shadow">
                                  <CharacterPortrait id={c} className="h-full w-full object-cover" />
                                </span>
                              ))}
                            </span>
                          ) : <span className="font-mono text-sm font-black text-white">{r.val}</span>}
                        </div>
                      ))}
                    </div>
                  </div>
                )
              })}
            </div>
            <div className="relative z-10 flex flex-wrap justify-center gap-3 rounded-2xl border border-white/20 bg-black/70 p-2 backdrop-blur-md shadow-2xl">
              <button
                type="button"
                onClick={endActions[0]}
                className={`rounded-xl bg-white/10 border border-white/20 px-6 py-2.5 text-sm font-bold text-white hover:bg-white/20 transition ${endFocusIdx === 0 ? 'ring-4 ring-yellow-300 scale-105' : ''}`}
              >
                ← 返回勝者頒獎台
              </button>
              <button onClick={endActions[1]} className={`rounded-xl bg-yellow-300 px-8 py-2.5 text-base font-black text-black hover:bg-yellow-200 transition shadow-lg shadow-yellow-500/20 ${endFocusIdx === 1 ? 'ring-4 ring-white scale-105' : ''}`}>
                再來一場
              </button>
              <button onClick={endActions[2]} className={`rounded-xl bg-white/10 border border-white/20 px-7 py-2.5 text-base font-bold text-white hover:bg-white/20 transition ${endFocusIdx === 2 ? 'ring-4 ring-yellow-300 scale-105' : ''}`}>
                回選單
              </button>
            </div>
          </div>
        )
      })()}
      {phase === 'ended' && winner && resultStep === 'podium' && (() => {
        const gs = useGameStore.getState()
        const matchStage = resolveStage(gs.stageId, gs.stageForm)
        const th = matchStage.theme
        // 團體戰：勝利的是「整個隊伍」——標題、顏色、隊友名單與敗隊卡片都改成隊伍版
        const teamOn = gs.teamMode
        const tm = TEAM_META[(gs.teams[winner] ?? 0) % TEAM_META.length]
        const mates = teamOn ? rankedIds.filter((id) => gs.teams[id] === gs.teams[winner]) : []
        const losers = teamOn ? rankedIds.filter((id) => gs.teams[id] !== gs.teams[winner]) : rankedIds.slice(1)
        const teamKos = mates.reduce((a, id) => a + ui[id].stats.kos, 0)
        const teamDmg = mates.reduce((a, id) => a + ui[id].stats.damageDealt, 0)
        // MVP：團隊戰取隊內「擊墜最多 → 輸出傷害最高 → 仍存活」的人（個人戰就是勝利者）
        const mvp = teamOn
          ? [...mates].sort((a, b) => ui[b].stats.kos - ui[a].stats.kos || ui[b].stats.damageDealt - ui[a].stats.damageDealt || Number(ui[b].stocks > 0) - Number(ui[a].stocks > 0))[0] ?? winner
          : winner
        const winSeries = seriesOf(selection[winner])
        const mvpColor = CHARACTERS[selection[mvp]].color
        const uiShown = cutSettling || cutDone
        return (
          <div
            className="pointer-events-auto absolute inset-0 z-20 overflow-hidden bg-black/85 text-white select-none"
            style={{
              backgroundImage: `radial-gradient(ellipse at 72% 45%, ${th.accentColor}26 0%, transparent 62%), radial-gradient(ellipse at 25% 25%, ${th.surfaceColor}33 0%, transparent 58%)`,
            }}
          >
            <StagePreview id={matchStage.id} form={gs.stageForm} className="pointer-events-none absolute inset-0 z-0 h-full w-full object-cover opacity-20" />
            <div className="pointer-events-none absolute inset-x-0 bottom-0 z-0 h-44 bg-gradient-to-t from-black/90 via-black/45 to-transparent" />
            <VictoryCutscene
              id={mvp}
              charId={selection[mvp]}
              name={zhNameOf(ui[mvp].name)}
              color={mvpColor}
              label={teamOn ? `MVP · ${mvp.toUpperCase()}` : `${winner.toUpperCase()} WINNER`}
              stageColors={{ main: th.mainColor, surface: th.surfaceColor, edge: th.edgeColor }}
              played={cutDone}
              targetRef={podiumSlotRef}
              onSettleStart={() => setCutSettling(true)}
              onLine={setWinQuote}
              onSettled={() => { setCutSettling(true); setCutDone(true) }}
            />
            {teamOn && <div className="pointer-events-none absolute inset-0 z-0" style={{ background: `radial-gradient(ellipse at 75% 40%, ${tm.color}38 0%, transparent 60%)` }} />}

            {/* 右側：無外框 3D 勝者舞台展區（僅保留柔和聚光氛圍與對齊槽，讓角色自然融於背景） */}
            <div
              ref={podiumSlotRef}
              className={`pointer-events-none absolute right-[2%] top-6 bottom-24 z-10 flex w-72 sm:w-[29rem] max-w-[46vw] items-center justify-center transition-opacity duration-500 ${uiShown ? 'opacity-100' : 'opacity-0'}`}
            >
              <div
                className="pointer-events-none h-[82%] w-[82%] rounded-full blur-2xl opacity-55"
                style={{ background: `radial-gradient(circle at 50% 55%, ${mvpColor}55 0%, ${mvpColor}18 46%, transparent 72%)` }}
              />
            </div>

            {/* 左上：開放式無外框冠軍資訊（清晰標註 P 幾＋微光底飾）＋ 下方 runner-up 列 ＋ 操作列（隨過場收尾階梯式滑入） */}
            <div className="pointer-events-none relative z-30 flex flex-col justify-between h-full p-5 sm:p-8">
              <div
                className={`pointer-events-auto relative max-w-xl space-y-2.5 pt-2 sm:pt-4 pl-1 transition-all duration-500 ${cutDone ? '' : 'delay-100'} ${uiShown ? 'opacity-100 translate-y-0' : 'opacity-0 -translate-y-4'}`}
              >
                {winSeries && (
                  <div className="pointer-events-none absolute -left-2 top-0 select-none text-[132px] leading-none" style={{ opacity: 0.12 }} aria-hidden>
                    {winSeries.icon}
                  </div>
                )}
                <div className="relative flex flex-wrap items-center gap-3 text-xs font-black tracking-widest uppercase">
                  <span className="text-yellow-300 drop-shadow">MATCH RESULTS // {teamOn ? 'TEAM VICTORY' : 'WINNER'}</span>
                  <span className="text-white/30">·</span>
                  <span className="text-xs font-bold normal-case tracking-normal text-white/80 drop-shadow">
                    🏟️ {matchStage.theme.name}
                  </span>
                </div>

                <div className="relative flex flex-wrap items-center gap-2">
                  <span className="rounded-lg bg-yellow-300 px-2.5 py-0.5 text-sm font-black text-black shadow">
                    {teamOn ? '🏆 WIN' : '👑 #1'}
                  </span>
                  {teamOn ? (
                    <>
                      <span className="rounded-lg px-2.5 py-0.5 text-xs font-black text-black shadow" style={{ backgroundColor: tm.color }}>
                        {tm.name}
                      </span>
                      <span className="rounded-lg px-2.5 py-0.5 text-xs sm:text-sm font-black text-black shadow" style={{ backgroundColor: PLAYER_COLORS[mvp] }}>
                        MVP {mvp.toUpperCase()}
                      </span>
                      {gs.cpu[mvp] > 0 && (
                        <span className="rounded-lg border border-white/25 bg-black/60 px-2 py-0.5 text-xs font-bold text-white/85">
                          CPU Lv.{gs.cpu[mvp]}
                        </span>
                      )}
                    </>
                  ) : (
                    <>
                      <span
                        className="rounded-lg px-3 py-0.5 text-sm sm:text-base font-black text-black shadow"
                        style={{ backgroundColor: PLAYER_COLORS[winner] }}
                      >
                        {winner.toUpperCase()}
                      </span>
                      {gs.cpu[winner] > 0 && (
                        <span className="rounded-lg border border-white/25 bg-black/60 px-2.5 py-0.5 text-xs font-bold text-white/85">
                          CPU Lv.{gs.cpu[winner]}
                        </span>
                      )}
                    </>
                  )}
                </div>

                <div className="relative text-5xl sm:text-6xl font-black italic tracking-tight uppercase leading-none text-white drop-shadow-[0_6px_18px_rgba(0,0,0,0.95)]">
                  {teamOn ? `${tm.name}勝利！` : SHORT_NAMES[selection[winner]]}
                </div>
                <div className="relative h-1 w-20 rounded-full bg-yellow-300/90 shadow-[0_0_12px_#fde047]" />

                <div className="relative flex flex-wrap items-center gap-2.5 text-sm sm:text-base font-bold text-white/90 drop-shadow-[0_2px_6px_rgba(0,0,0,0.9)]">
                  {teamOn ? (
                    <>
                      <span>全隊擊墜 <strong className="font-mono text-yellow-300">{teamKos}</strong></span>
                      <span className="text-white/35">·</span>
                      <span>總輸出 <strong className="font-mono text-cyan-300">{teamDmg}%</strong></span>
                      <span className="text-white/35">·</span>
                      <span>MVP <strong className="text-yellow-200">{mvp.toUpperCase()} {zhNameOf(ui[mvp].name)}</strong></span>
                    </>
                  ) : (
                    <>
                      <span className="font-black text-yellow-200">{zhNameOf(ui[winner].name)}</span>
                      <span className="text-white/35">·</span>
                      <span>擊墜 <strong className="font-mono text-yellow-300">{ui[winner].stats.kos}</strong></span>
                      <span className="text-white/35">·</span>
                      <span>總輸出 <strong className="font-mono text-cyan-300">{ui[winner].stats.damageDealt}%</strong></span>
                    </>
                  )}
                </div>

                {winQuote && (
                  <div className="relative border-l-2 border-yellow-300/80 pl-3 text-sm sm:text-base font-bold italic text-white/95 drop-shadow-[0_2px_8px_rgba(0,0,0,0.95)]">
                    「{winQuote}」
                  </div>
                )}

                {teamOn && (
                  <div className="relative flex flex-wrap gap-2 pt-1">
                    {mates.map((id) => (
                      <div key={id} className="flex items-center gap-2 rounded-xl border bg-black/65 pr-3 pl-1.5 py-1 shadow-xl" style={{ borderColor: `${tm.color}99` }}>
                        <div className="h-12 w-12 overflow-hidden rounded-lg border border-white/20 bg-black"><ClappingPodium3D id={id} charId={selection[id]} /></div>
                        <div className="leading-tight">
                          <div className="flex items-center gap-1.5 text-sm font-black text-white">
                            <span className="rounded px-1.5 py-px text-[10px] font-black text-black" style={{ backgroundColor: PLAYER_COLORS[id] }}>{id.toUpperCase()}</span>
                            <span>{id === mvp ? '👑 ' : ''}{zhNameOf(ui[id].name)}</span>
                          </div>
                          <div className="text-[11px] font-bold text-white/75 font-mono">擊墜 {ui[id].stats.kos} · {ui[id].stats.damageDealt}%</div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* 左下：第 2～N 名敗者卡片列（明確標註 #名次 與 P 幾＋深色玻璃卡片）＋ 右下：操作列 */}
              <div className="flex flex-wrap items-end justify-between gap-4 pb-1">
                <div className={`pointer-events-auto grid gap-3 transition-all duration-500 ${cutDone ? '' : 'delay-200'} ${uiShown ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-4'} ${rankedIds.length > 5 ? 'grid-cols-2 sm:grid-cols-4' : 'grid-cols-2 sm:flex sm:flex-wrap'}`}>
                  {losers.map((id) => {
                    const rank = rankedIds.indexOf(id) + 1
                    const u = ui[id]
                    const pCol = PLAYER_COLORS[id]
                    const cpuLv = gs.cpu[id]
                    return (
                      <div
                        key={id}
                        className="relative flex items-center gap-3 rounded-xl border bg-black/75 backdrop-blur-md pr-4 pl-2.5 py-2 shadow-xl min-w-[14rem] sm:min-w-[15.5rem]"
                        style={{ borderColor: `${pCol}88`, boxShadow: `0 0 0 1px ${pCol}33` }}
                      >
                        <div className="absolute -top-2.5 left-2 flex items-center gap-1">
                          <span
                            className={`rounded-md px-2 py-0.5 text-xs font-black shadow ${rank === 2 ? 'bg-slate-200 text-black' : rank === 3 ? 'bg-amber-400 text-black' : 'bg-white/15 text-white border border-white/20'}`}
                          >
                            #{rank}
                          </span>
                          <span
                            className="rounded-md px-2 py-0.5 text-xs font-black text-black shadow"
                            style={{ backgroundColor: pCol }}
                          >
                            {id.toUpperCase()}
                          </span>
                        </div>
                        <div className="relative h-20 w-20 sm:h-22 sm:w-22 overflow-hidden rounded-lg border border-white/20 bg-black shrink-0 mt-1">
                          <ClappingPodium3D id={id} charId={selection[id]} />
                        </div>
                        <div className="text-sm leading-tight mt-1">
                          <div className="font-black text-white">{zhNameOf(u.name)}</div>
                          <div className="text-xs font-bold text-white/75 font-mono mt-1">
                            擊墜 {u.stats.kos} · {u.stats.damageDealt}%
                          </div>
                          <div className="mt-1.5 flex flex-wrap items-center gap-1">
                            {cpuLv > 0 && (
                              <span className="inline-block rounded border border-white/20 bg-white/10 px-1.5 py-0.5 text-[10px] font-bold text-white/80">
                                CPU Lv.{cpuLv}
                              </span>
                            )}
                            {teamOn && (
                              <span className="inline-block rounded px-2 py-0.5 text-[11px] font-black text-white" style={{ backgroundColor: TEAM_META[(gs.teams[id] ?? 0) % TEAM_META.length].color }}>
                                {TEAM_META[(gs.teams[id] ?? 0) % TEAM_META.length].name}
                              </span>
                            )}
                          </div>
                        </div>
                      </div>
                    )
                  })}
                </div>

                <div className={`pointer-events-auto flex flex-wrap gap-2.5 rounded-2xl border border-white/20 bg-black/75 p-2 backdrop-blur-md shadow-2xl transition-all duration-500 ${cutDone ? '' : 'delay-300'} ${uiShown ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-4'}`}>
                  <button
                    type="button"
                    onClick={podiumActions[0]}
                    className={`rounded-xl bg-cyan-400/20 border border-cyan-300/40 px-5 py-2.5 text-base font-black text-cyan-200 hover:bg-cyan-400/35 transition ${podiumFocusIdx === 0 ? 'ring-4 ring-yellow-300 scale-105' : 'opacity-90'}`}
                  >
                    📊 詳細戰績
                  </button>
                  <button onClick={podiumActions[1]} className={`rounded-xl bg-yellow-300 px-7 py-2.5 text-base font-black text-black hover:bg-yellow-200 transition shadow-lg shadow-yellow-500/20 ${podiumFocusIdx === 1 ? 'ring-4 ring-white scale-105' : 'opacity-90'}`}>
                    再來一場
                  </button>
                  <button onClick={podiumActions[2]} className={`rounded-xl bg-white/10 border border-white/20 px-6 py-2.5 text-base font-bold text-white hover:bg-white/20 transition ${podiumFocusIdx === 2 ? 'ring-4 ring-yellow-300 scale-105' : 'opacity-90'}`}>
                    回選單
                  </button>
                </div>
              </div>
            </div>
          </div>
        )
      })()}
    </div>
  )
}
