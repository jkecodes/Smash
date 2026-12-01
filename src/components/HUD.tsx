import { DEVICE, useQualityStore } from '../game/quality'
import { useRumbleStore, rumbleTest } from '../game/input'
import { LANGS, useLangStore, useT, type I18nKey } from '../game/i18n'
import { useCallback, useEffect, useRef, useState, useSyncExternalStore, type CSSProperties } from 'react'
import { isolatedStageManager } from '../game/ai/IsolatedCinematicStageManager'
import { VirtualCursors, cursorClick, cursorHovering } from './VirtualCursors'
import { KEY_ACTIONS, getKeyBinds, keyLabel, resetKeyBinds, setKeyBind, type KeyAction, debugKeys, pollPause, captureAxis, captureBase, captureButton, clearMap, connectedPadCount, describePad, getManualAssign, getPad, loadMap, padSlotOf, padSlotOffset, readMenuPad, readPadStick, setDraftAssign, setManualAssign, saveMap, type PadMap } from '../game/input'
import { CHARACTERS, CHARACTER_IDS } from '../game/characters'
import { charDisplayName, charFullName, charLocalName } from '../game/charNames'
import { applyControlPreset, deleteControlPreset, loadControlPresets, renameControlPreset, saveActiveControls, saveControlPreset } from '../game/controlPresets'
import { guideTc, tc } from '../game/content'
import { clearEntities, runtime } from '../game/runtime'
import { DUEL_FIGHTER_IDS, GROUP_FIGHTER_IDS, resetSimStage } from '../game/sim'
import { getSkill } from '../game/skills'
import { TETROMINOES, getReadyLines, getTetroBoard } from '../game/skills/tetroSkills'
import { TIER_COLORS, getSteveInv } from '../game/skills/steveBlocks'
import { getMagic, magicPicked } from '../game/magicHp'
import { getProjHeat } from '../game/projHeat'
import { MECHANIC_GUIDE, getMechanic, getMechanicDef } from '../game/mechanics'
import { ALL_ELEMENTS, ELEMENT_INFO, ELEMENT_REACTIONS_LIST, REACTION_CATEGORY_INFO, findSelfReactionCombos, getCharacterMoveElements, resolveSkillElement, type Element } from '../game/elements'
import { nextBenPotion } from '../game/benPotion'
import { STAGES, STAGE_IDS, resolveStage, type StageForm, type StageId } from '../game/stages'
import { getActiveFighterIds, useGameStore } from '../game/store'
import { seriesOf } from '../game/series'
import { ALL_FIGHTER_IDS, PLAYER_COLORS, type Btn, type CharacterId, type FighterId, type UiFighter } from '../game/types'
import { sfx, useAudioStore } from '../game/audio'
import { auraRageOf } from '../game/constants'
import { CharacterPortrait, SHORT_NAMES } from './CharacterPortrait'
import { FormPortrait } from './FormPortrait'
import { ClappingPodium3D } from './VictoryPodium3D'
import { SmashSpecials, describeSkill, extractSkillTags, getActionKeyLabel } from './SmashSpecials'
import { FormGuide, hasFormGuide } from './FormGuide'
import { weaponOf } from '../game/weapons'
import { VictoryCutscene } from './VictoryCutscene'
import { VsFighters3D } from './VsFighters3D'
import { resetFormsForResult } from '../game/resultReset'
import { clearFeathers } from '../game/skills/animeGachaSkills'
import { StagePreview } from './StagePreview'
import { DefaultAvatar } from './DefaultAvatar'
import { Icon } from './Icon'
import { TouchControls, useTouchEdit } from './TouchControls'
import { broadcastLobby, broadcastStart, hostRoom, joinRoom, leaveRoom, netRuntime, requestSetPaused, sendPick, sendReady, syncLocalPadCount, useNetStore } from '../game/net'
/** 多人連線時只有房主能暫停／重來／回主畫面／選地圖 */
const isGuestNow = () => useNetStore.getState().role === 'guest'
import { resizeAvatarFile, useProfileStore, validatePasswordStrength } from '../game/profile'
import { EdgeMarksOverlay } from './EdgeMarks'
import { FriendsModal, LeaderboardModal, RoomInviteToast, useFriendsPresenceSync } from './FriendsModal'
import { useFriendsStore } from '../game/friends'
import { useTrainingStore } from '../game/training'
import { AMMO, ammoStates, hasAmmo } from '../game/ammo'
/** 電腦強度顏色：Lv1～9 依序 藍→綠→黃→橘→紅（不顯示稱號，只看 Lv 和顏色） */
const cpuLvColor = (lv: number) => lv >= 9 ? 'text-red-400' : lv >= 7 ? 'text-orange-400' : lv >= 5 ? 'text-yellow-300' : lv >= 3 ? 'text-emerald-400' : 'text-sky-400'

/** 槍械角色：玩家框顯示目前彈種與彈匣剩餘子彈（填彈中顯示進度） */
function AmmoBar({ id, charId, compact }: { id: FighterId; charId: CharacterId; compact: boolean }) {
  const t0 = useT()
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
        <span className="min-w-0 truncate font-black" style={{ color: t.color }}>{tc(t.name)}</span>
        <span className="shrink-0 font-mono text-white/80">{reloading ? <span className="animate-pulse text-yellow-300">{t0('hud.reloading')}</span> : `${mag}/${t.mag}`}</span>
      </div>
      <div className="mt-0.5 flex flex-wrap gap-[2px]">
        {Array.from({ length: t.mag }, (_, i) => (
          <span key={i} className="inline-block h-2 w-1.5 rounded-[1px]" style={{ backgroundColor: !reloading && i < mag ? t.color : 'rgba(255,255,255,0.15)' }} />
        ))}
      </div>
      {types.length > 1 && (
        <div className="mt-0.5 flex min-w-0 flex-wrap gap-x-1 text-[9px] text-white/50">
          {types.map((o, i) => <span key={o.name} style={{ color: i === ti ? o.color : undefined, fontWeight: i === ti ? 800 : 400 }}>{tc(o.name)}{s && s.char === charId ? ` ${s.mags[i]}` : ` ${o.mag}`}</span>)}
        </div>
      )}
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
  p1: { attack: '←', skill1: '↓', skill2: '↓', ult: '↓' },
  p2: { attack: '.', skill1: '/', skill2: '/', ult: ';' },
}

function PadSlotIcon({ kind, slot }: { kind: 'xbox' | 'ps' | 'nintendo' | 'generic'; slot: string }) {
  if (slot === 'skill2') {
    return (
      <span className="inline-flex items-center gap-0.5 rounded-full bg-blue-500/25 border border-blue-400/70 px-1.5 py-0 text-[9px] font-black text-blue-200" title={tc('蓄力特招（原地長按特招）')}>
        {tc('蓄力特')}
      </span>
    )
  }
  if (slot === 'ult') {
    return (
      <span className="inline-flex items-center justify-center rounded-full bg-purple-500/30 border border-purple-300/70 px-1.5 py-0 text-[9px] font-black text-purple-200" title={tc('按下 L3/R3（或持有大招球時按特招）')}>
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

const TEAM_LETTERS = ['A', 'B', 'C', 'D'] as const
const TEAM_META = [
  { name: 'A隊', letter: 'A', color: '#ef4444' },
  { name: 'B隊', letter: 'B', color: '#3b82f6' },
  { name: 'C隊', letter: 'C', color: '#eab308' },
  { name: 'D隊', letter: 'D', color: '#22c55e' },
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

/** 團體戰／擊墜賽分數與總生命數條：電腦模式置頂，觸控模式因玩家框移至頂部而對調至畫面正下方！ */
function TeamStocksBar({ ui, touchUi = false }: { ui: Record<FighterId, UiFighter>; touchUi?: boolean }) {
  const tr = useT()
  const teamMode = useGameStore((st) => st.teamMode)
  const teams = useGameStore((st) => st.teams)
  const selection = useGameStore((st) => st.selection)
  const playerCount = useGameStore((st) => st.playerCount)
  const killMode = useGameStore((st) => st.killMode)
  const killTarget = useGameStore((st) => st.killTarget)
  const timedMode = useGameStore((st) => st.timedMode)
  if (!teamMode && !killMode) return null
  const posY = touchUi ? (timedMode ? 'bottom-14 scale-90 origin-bottom' : 'bottom-2.5 scale-90 origin-bottom') : (timedMode ? 'top-14' : 'top-2')
  const ids = ALL_FIGHTER_IDS.slice(0, playerCount)
  if (!teamMode) {
    // 擊墜競賽（個人混戰）：正上方／觸控模式正下方顯示每位玩家的擊墜數／目標（最多 8 人維持單行不換行）
    const compact = ids.length >= 5
    return (
      <div className={`pointer-events-none absolute left-1/2 z-[45] flex max-w-[96vw] -translate-x-1/2 flex-nowrap items-stretch justify-center ${compact ? 'gap-1 [@media(pointer:fine)]:gap-2' : 'gap-2 [@media(pointer:fine)]:gap-3'} ${posY}`}>
        {ids.map((id) => (
          <div key={id} className={`ui-slide flex shrink-0 items-center whitespace-nowrap rounded-lg border-2 bg-black/80 [@media(pointer:fine)]:bg-black/65 [@media(pointer:fine)]:backdrop-blur ${compact ? 'gap-1 px-1.5 py-0.5 [@media(pointer:fine)]:gap-2 [@media(pointer:fine)]:px-3 [@media(pointer:fine)]:py-1.5' : 'gap-1.5 px-2 py-1 [@media(pointer:fine)]:gap-2.5 [@media(pointer:fine)]:px-4 [@media(pointer:fine)]:py-2'}`} style={{ borderColor: PLAYER_COLORS[id] }}>
            <span className={`rounded font-black text-black ${compact ? 'px-1 py-0.5 text-[10px] [@media(pointer:fine)]:px-2 [@media(pointer:fine)]:text-sm' : 'px-1.5 py-0.5 text-[11px] [@media(pointer:fine)]:px-2 [@media(pointer:fine)]:text-base'}`} style={{ backgroundColor: PLAYER_COLORS[id] }}>{id.toUpperCase()}</span>
            <span className={`font-black italic tabular-nums leading-none text-white ${compact ? 'text-xl sm:text-2xl [@media(pointer:fine)]:text-5xl' : 'text-3xl [@media(pointer:fine)]:text-6xl'}`} style={{ textShadow: '0 2px 0 #000' }}>{ui[id]?.stats.kos ?? 0}<span className={compact ? 'text-xs text-white/70 [@media(pointer:fine)]:text-xl' : 'text-sm text-white/70 [@media(pointer:fine)]:text-2xl'}>/{killTarget}</span></span>
          </div>
        ))}
      </div>
    )
  }
  const groups = new Map<number, FighterId[]>()
  for (const id of ids) { const t = (teams[id] ?? 0) % TEAM_META.length; groups.set(t, [...(groups.get(t) ?? []), id]) }
  const sortedGroups = [...groups.entries()].sort((a, b) => a[0] - b[0])
  const compact = sortedGroups.length >= 5
  return (
    <div className={`pointer-events-none absolute left-1/2 z-[45] flex max-w-[96vw] -translate-x-1/2 flex-nowrap items-stretch justify-center ${compact ? 'gap-1 [@media(pointer:fine)]:gap-2' : 'gap-2 [@media(pointer:fine)]:gap-3'} ${posY}`}>
      {sortedGroups.map(([t, members]) => {
        const total = killMode ? members.reduce((n, id) => n + (ui[id]?.stats.kos ?? 0), 0) : members.reduce((n, id) => n + Math.max(0, ui[id]?.stocks ?? 0), 0)
        const meta = TEAM_META[t]
        return (
          <div key={t} className={`ui-slide flex shrink-0 items-center whitespace-nowrap rounded-lg border-2 bg-black/80 [@media(pointer:fine)]:bg-black/65 [@media(pointer:fine)]:backdrop-blur ${compact ? 'gap-1 px-1.5 py-0.5 [@media(pointer:fine)]:gap-2 [@media(pointer:fine)]:px-3 [@media(pointer:fine)]:py-1.5' : 'gap-1.5 px-2 py-1 [@media(pointer:fine)]:gap-2.5 [@media(pointer:fine)]:px-4 [@media(pointer:fine)]:py-2'} ${total === 0 && !killMode ? 'opacity-35 grayscale' : ''}`} style={{ borderColor: meta.color }}>
            <span className={`rounded font-black text-white ${compact ? 'px-1 py-0.5 text-[10px] [@media(pointer:fine)]:px-2 [@media(pointer:fine)]:text-sm' : 'px-1.5 py-0.5 text-[11px] [@media(pointer:fine)]:px-2 [@media(pointer:fine)]:text-base'}`} style={{ backgroundColor: meta.color }}>{tr('team.name', { t: meta.letter })}</span>
            <span className={`font-black italic tabular-nums leading-none ${compact ? 'text-xl sm:text-2xl [@media(pointer:fine)]:text-5xl' : 'text-3xl [@media(pointer:fine)]:text-6xl'}`} style={{ color: meta.color, textShadow: '0 2px 0 #000' }}>{total}{killMode && <span className={compact ? 'text-xs text-white/70 [@media(pointer:fine)]:text-xl' : 'text-sm text-white/70 [@media(pointer:fine)]:text-2xl'}>/{killTarget}</span>}</span>
          </div>
        )
      })}
    </div>
  )
}

/** 黃泉的「殘夢」：九片花瓣的花，每層點亮一片；集滿 9 層整朵變成血紅色 */
function RemnantFlower({ gauge }: { gauge: number }) {
  const t = useT()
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
          <span style={{ color: full ? '#fb7185' : '#c4b5fd' }}>{t('hud.remnant')}</span>
          <span className={`font-mono ${full ? 'animate-pulse text-rose-300' : 'text-white/90'}`}>{layers}/9</span>
        </div>
      </div>
    </div>
  )
}

/** 場景切換過場：選單（選地圖 ↔ 選角色）↔ 戰前 VS ↔ 戰鬥 ↔ 結算 切換時，黑底黃條三層斜向快門橫掃（無自創 Logo） */
function PhaseWipe({ trigger }: { trigger: string }) {
  const first = useRef(true)
  const [k, setK] = useState(0)
  useEffect(() => {
    if (first.current) { first.current = false; return }
    setK((n) => n + 1)
    sfx('pause')
  }, [trigger])
  const [done, setDone] = useState(true)
  useEffect(() => {
    if (k === 0) return
    setDone(false)
    const tm = setTimeout(() => setDone(true), 1100) // 動畫播完就移除，避免斜切的最後一塊停在畫面角落
    return () => clearTimeout(tm)
  }, [k])
  if (k === 0 || done) return null
  return (
    <div key={k} className="pointer-events-none absolute inset-0 z-[90] overflow-hidden" aria-hidden>
      <div
        className="wipe-a absolute inset-y-[-15%] w-[82%] border-x-2 border-white/25 bg-black"
      />
      <div
        className="wipe-b absolute inset-y-[-15%] w-[58%] border-x-2 border-white/80"
        style={{ background: 'linear-gradient(135deg, #fde047 0%, #facc15 100%)' }}
      />
      <div className="wipe-c absolute inset-y-[-15%] w-[36%] border-x border-white/30 bg-zinc-900" />
    </div>
  )
}

function Card({ id, u, compact = false }: { id: FighterId; u: UiFighter; compact?: boolean }) {
  const t = useT()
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
  const heat = getProjHeat(id)
  const showHeat = !!heat && (heat.overheatMs > 0 || heat.heat > 3)
  const pickedKey = magics?.some((x) => x.def.summon) ? magicPicked(id)?.def.key : undefined
  const readyLines = isTetro ? getReadyLines(id) : 0
  const clearBanner = tb?.lastClear && performance.now() < tb.lastClear.until ? tb.lastClear : null
  const pColor = teamMode ? teamInfo.color : PLAYER_COLORS[id]
  const eliminated = !killMode && u.stocks <= 0
  const series = seriesOf(charId)
  const ring = mech && charId !== 'acheron' ? mech : null // 充能量改成繞著頭像外框的進度環

  return (
    <div
      className={`relative rounded-2xl bg-black/82 [@media(pointer:fine)]:bg-black/70 text-white [@media(pointer:fine)]:backdrop-blur-md border-2 shadow-xl transition-all duration-500 ${eliminated ? 'opacity-35 grayscale' : ''} ${compact ? 'min-w-0 flex-1 basis-0 max-w-[14rem] p-2 xl:p-2.5 [container-type:inline-size]' : 'w-72 p-3'}`}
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
          <span className={`absolute right-1.5 bottom-0.5 font-bold text-white/60 ${compact ? 'text-[8px]' : 'text-[10px]'}`}>{tc(series.name)}</span>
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
            {id.toUpperCase()} · {useGameStore.getState().cpu[id] > 0 ? t('roster.cpu') : id === (useNetStore.getState().mySlot ?? 'p1') ? useProfileStore.getState().nickname : (useNetStore.getState().profiles[id]?.name || u.name)}
          </span>
          {teamMode && (
            <span className="shrink-0 rounded px-1 py-0.5 text-[9px] font-black text-white" style={{ backgroundColor: teamInfo.color }}>
              {t('team.name', { t: teamInfo.letter })}
            </span>
          )}
        </div>
        <span className={`shrink-0 truncate font-bold text-white/75 ${compact ? 'max-w-[96px] text-[11px]' : 'max-w-[115px] text-[11px]'}`} title={charName}>
          {charName}
        </span>
      </div>
      <div className="mt-1 flex flex-col gap-1">
        <div className="flex items-end gap-2">
          <div className="relative shrink-0 p-[3px]">
            <div className={`${compact ? 'h-[clamp(2rem,28cqw,3rem)] w-[clamp(2rem,28cqw,3rem)]' : 'h-12 w-12'} overflow-hidden rounded-xl border border-white/25 bg-black shadow-md`}>
              <FormPortrait id={id} charId={charId} className="h-full w-full" />
            </div>
            {ring && (
              <svg viewBox="0 0 100 100" preserveAspectRatio="none" className={`pointer-events-none absolute inset-0 h-full w-full ${ring.gauge >= 100 || ring.activeMs > 0 ? 'animate-pulse' : ''}`} aria-hidden>
                <path d="M50 3H75A22 22 0 0 1 97 25V75A22 22 0 0 1 75 97H25A22 22 0 0 1 3 75V25A22 22 0 0 1 25 3Z" pathLength={100} fill="none" stroke="rgba(255,255,255,0.14)" strokeWidth="5" />
                <path d="M50 3H75A22 22 0 0 1 97 25V75A22 22 0 0 1 75 97H25A22 22 0 0 1 3 75V25A22 22 0 0 1 25 3Z" pathLength={100} fill="none" stroke={ring.color} strokeWidth="5" strokeLinecap="round" strokeDasharray={`${Math.max(0, Math.min(100, ring.gauge))} 100`} style={{ transition: 'stroke-dasharray 100ms linear', filter: ring.gauge >= 100 || ring.activeMs > 0 ? `drop-shadow(0 0 3px ${ring.color})` : undefined }} />
              </svg>
            )}
            {showHeat && heat && !eliminated && (() => {
              const over = heat.overheatMs > 0
              const hv = over ? 100 : Math.max(0, Math.min(100, heat.heat))
              const col = over ? '#ef4444' : hv >= 70 ? '#f97316' : hv >= 45 ? '#facc15' : '#94a3b8'
              return (
                <>
                  <svg viewBox="0 0 100 100" preserveAspectRatio="none" className={`pointer-events-none absolute -inset-[4px] h-[calc(100%+8px)] w-[calc(100%+8px)] ${over ? 'animate-pulse' : ''}`} aria-hidden>
                    <title>{tc('站在原地連發投射物會累積熱度，過熱時暫時無法發射；移動中冷卻較快')}</title>
                    <path d="M50 2H76A22 22 0 0 1 98 24V76A22 22 0 0 1 76 98H24A22 22 0 0 1 2 76V24A22 22 0 0 1 24 2Z" pathLength={100} fill="none" stroke="rgba(0,0,0,0.55)" strokeWidth="4" />
                    <path d="M50 2H76A22 22 0 0 1 98 24V76A22 22 0 0 1 76 98H24A22 22 0 0 1 2 76V24A22 22 0 0 1 24 2Z" pathLength={100} fill="none" stroke={col} strokeWidth="4" strokeLinecap="round" strokeDasharray={`${hv} 100`} style={{ transition: 'stroke-dasharray 100ms linear', filter: hv >= 70 ? `drop-shadow(0 0 3px ${col})` : undefined }} />
                  </svg>
                  {over && (
                    <span className="pointer-events-none absolute inset-x-0 bottom-0 mx-[3px] mb-[3px] rounded-b-lg bg-red-600/85 text-center font-mono text-[9px] font-black leading-tight text-white animate-pulse">
                      🔥{(heat.overheatMs / 1000).toFixed(1)}
                    </span>
                  )}
                </>
              )
            })()}
            {!eliminated && u.elementAura && (() => {
              const ei = ELEMENT_INFO[u.elementAura.kind]
              const maxMs = Math.max(1, u.elementAura.maxMs || 4800)
              const eaPct = Math.max(0, Math.min(100, (u.elementAura.ms / maxMs) * 100))
              const ringCls = showHeat ? '-inset-[6px] h-[calc(100%+12px)] w-[calc(100%+12px)]' : '-inset-[4px] h-[calc(100%+8px)] w-[calc(100%+8px)]'
              return (
                <>
                  <svg viewBox="0 0 100 100" preserveAspectRatio="none" className={`pointer-events-none absolute ${ringCls}`} aria-hidden>
                    <path d="M50 2H76A22 22 0 0 1 98 24V76A22 22 0 0 1 76 98H24A22 22 0 0 1 2 76V24A22 22 0 0 1 24 2Z" pathLength={100} fill="none" stroke="rgba(0,0,0,0.5)" strokeWidth="4.5" />
                    <path
                      d="M50 2H76A22 22 0 0 1 98 24V76A22 22 0 0 1 76 98H24A22 22 0 0 1 2 76V24A22 22 0 0 1 24 2Z"
                      pathLength={100}
                      fill="none"
                      stroke={ei.color}
                      strokeWidth="4.5"
                      strokeLinecap="round"
                      strokeDasharray={`${eaPct} 100`}
                      style={{ transition: 'stroke-dasharray 100ms linear', filter: `drop-shadow(0 0 3.5px ${ei.color})` }}
                    />
                  </svg>
                  <span
                    className="pointer-events-none absolute -bottom-1.5 -right-1.5 z-10 rounded-full border px-1 py-0 text-[9px] font-black leading-tight shadow"
                    style={{ color: ei.color, borderColor: `${ei.color}99`, backgroundColor: `${ei.bg}f2` }}
                  >
                    {ei.icon}
                  </span>
                </>
              )
            })()}
          </div>
          {shatter && <ShatterNumber key={shatter.key} value={shatter.val} color={shatter.color} size={compact ? '2.25rem' : '3rem'} />}
          <span className={`${compact ? 'min-w-0 text-[clamp(1.25rem,24cqw,2.25rem)]' : 'text-5xl'} font-black italic tracking-tight leading-none tabular-nums`} style={{ color: eliminated ? '#94a3b8' : damageColor(u.damage), textShadow: '0 2px 0 #000', ...(u.damage >= 60 && !eliminated ? ({ animation: `dmgFlicker ${Math.max(0.1, 0.8 - Math.min(u.damage, 300) / 300 * 0.7).toFixed(2)}s steps(2, end) infinite`, ['--amp' as string]: `${Math.min(4, 0.6 + u.damage / 80).toFixed(1)}px` } as React.CSSProperties) : null) }} data-dmg-flicker>
            {eliminated ? <span className={compact ? 'text-xl' : 'text-2xl'}>OUT</span> : <>{u.damage}<span className={compact ? 'text-[0.55em]' : 'text-2xl'}>%</span></>}
          </span>
        </div>
        {killMode ? null : <span className="flex flex-wrap gap-1">
          {Array.from({ length: Math.max(0, u.stocks) }, (_, i) => (
            <span key={i} className={`inline-block overflow-hidden rounded-full border-2 bg-black/50 ${compact ? 'h-6 w-6' : 'h-8 w-8'}`} style={{ borderColor: pColor }}>
              <CharacterPortrait id={charId} className="h-full w-full" />
            </span>
          ))}
        </span>}
      </div>
      {hasAmmo(charId) && <AmmoBar id={id} charId={charId} compact={compact} />}
      {!eliminated && u.jadeShield && (() => {
        const js = u.jadeShield
        const hpPct = Math.max(0, Math.min(100, (js.hp / Math.max(1, js.maxHp)) * 100))
        const msPct = Math.max(0, Math.min(100, (js.ms / Math.max(1, js.maxMs)) * 100))
        const low = js.ms <= 2000 || hpPct <= 25
        return (
          <div className={`mt-1 space-y-0.5 rounded-lg border border-orange-400/50 bg-orange-950/70 px-2 py-1 ${compact ? 'text-[10px]' : 'text-xs'}`}>
            <div className="flex items-center justify-between gap-1.5">
              <span className={`truncate font-black text-orange-300 ${low ? 'animate-pulse' : ''}`}>🛡 {tc('玉璋護盾')}</span>
              <span className="shrink-0 font-mono font-black text-amber-200">{js.hp}% · {(js.ms / 1000).toFixed(1)}s</span>
            </div>
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-black/60">
              <div className="h-full bg-gradient-to-r from-orange-500 to-amber-300 transition-all" style={{ width: `${hpPct}%` }} />
            </div>
            <div className="h-0.5 w-full overflow-hidden rounded-full bg-black/50">
              <div className="h-full bg-orange-300/80 transition-all" style={{ width: `${msPct}%` }} />
            </div>
          </div>
        )
      })()}
      {!eliminated && (() => {
        const ar = auraRageOf(charId, u.damage)
        if (!ar) return null
        const bonusPct = Math.round((ar.dmgMult - 1) * 100)
        return (
          <div className={`mt-1 flex items-center justify-between gap-1.5 rounded-lg bg-white/10 px-2 py-0.5 ${compact ? 'text-[10px]' : 'text-xs'}`}>
            <span className="truncate font-black" style={{ color: ar.def.color }}>🔥 {tc(ar.def.label)}</span>
            <span className={`shrink-0 font-mono font-black ${bonusPct >= 30 ? 'text-yellow-300 animate-pulse' : 'text-white/85'}`}>+{bonusPct}%</span>
          </div>
        )
      })()}
      {charId === 'ben' && (() => {
        const pot = nextBenPotion(id)
        return (
          <div className={`mt-1 flex min-w-0 items-center gap-1.5 rounded-lg px-2 py-0.5 font-black text-black ${compact ? 'text-[11px]' : 'text-xs'}`} style={{ backgroundColor: pot.color }}>
            <span className="shrink-0">{pot.glyph}</span><span className="min-w-0 truncate">{t('hud.nextPotion', { name: tc(pot.name) })}</span>
          </div>
        )
      })()}
      {tb && (
        <div className={`mt-1 flex items-center justify-between rounded-lg bg-white/10 px-2 py-0.5 ${compact ? 'text-[11px]' : 'text-xs'}`}>
          <div className="flex items-center gap-1">

            <span className="flex gap-0.5">
              {[0, 1, 2, 3].map((i) => (
                <span
                  key={i}
                  className={`inline-block h-2 w-2 rounded-[2px] ${i < readyLines ? (readyLines >= 4 && tb.current === 'I' ? 'bg-yellow-300 animate-pulse' : 'bg-cyan-400') : 'bg-white/15'}`}
                />
              ))}
            </span>
            {readyLines >= 4 && !compact && (tb.current === 'I' ? <span className="font-black text-yellow-300">TETRIS!</span> : <span className="font-black text-cyan-200/80">{t('hud.needI')}</span>)}
          </div>
          <div className="flex items-center gap-1 font-mono text-white/70">
            <span className="font-black" style={{ color: TETROMINOES[tb.current].color }}>{tb.current}</span>
          </div>
        </div>
      )}
      {steveInv && (
        <div className={`mt-1 space-y-0.5 rounded-lg bg-white/10 px-2 py-1 ${compact ? 'text-[10px]' : 'text-xs'}`} title={steveInv.lastDrop ? tc('剛挖到：{label}', { label: tc(TIER_COLORS[steveInv.lastDrop].label) }) : tc('按住特招挖地上方塊')}>
          <div className="flex items-center justify-between gap-1.5">
            <span className="min-w-0 truncate font-black" style={{ color: steveInv.sword.color }}>
              {tc(steveInv.sword.label)}
              <span className="ml-1 font-mono text-[10px] text-white/80">
                {steveInv.swordIdx === 0 ? '∞' : `${steveInv.swordDurability}/${steveInv.swordMaxDurability}`}
              </span>
            </span>
            <span className="shrink-0 font-mono font-black text-emerald-300">
              {steveInv.mining ? '⛏ ' : '🧱 '}{steveInv.count}/16
            </span>
          </div>
          {steveInv.swordIdx > 0 && (
            <div className="h-1 w-full overflow-hidden rounded-full bg-black/50">
              <div
                className="h-full transition-all"
                style={{
                  width: `${Math.max(0, Math.min(100, (steveInv.swordDurability / Math.max(1, steveInv.swordMaxDurability)) * 100))}%`,
                  background: steveInv.swordDurability / Math.max(1, steveInv.swordMaxDurability) > 0.5 ? '#4ade80' : steveInv.swordDurability / Math.max(1, steveInv.swordMaxDurability) > 0.25 ? '#facc15' : '#ef4444',
                }}
              />
            </div>
          )}
        </div>
      )}
      {weapon && !eliminated && (
        <div className={`mt-1 flex items-center gap-1.5 rounded-lg bg-white/10 px-2 py-0.5 ${compact ? 'text-[11px]' : 'text-xs'}`}>
          <span className="font-bold text-white/55 shrink-0">{t('hud.weapon')}</span>
          <span className="truncate font-black" style={{ color: weapon.color ?? '#e2e8f0' }}>{weapon.icon} {tc(weapon.label)}</span>
        </div>
      )}
      {mech && charId === 'acheron' && (
        <div className={`mt-1.5 rounded-lg bg-white/10 px-2 py-1 ${compact ? 'text-xs' : 'text-sm'}`}><RemnantFlower gauge={mech.gauge} /></div>
      )}
      {mech && charId !== 'acheron' && (
        <div className={`relative mt-1 overflow-hidden rounded-lg border border-white/15 bg-black/55 px-2 py-0.5 ${compact ? 'text-[11px]' : 'text-xs'}`}>
          {/* 充能條作為名字背景填滿進度，不顯示 % 數字 */}
          <div
            className={`pointer-events-none absolute inset-y-0 left-0 transition-all duration-100 ${mech.gauge >= 100 || mech.activeMs > 0 ? 'animate-pulse' : ''}`}
            style={{
              width: `${Math.max(0, Math.min(100, mech.gauge))}%`,
              background: `linear-gradient(90deg, ${mech.color}aa, ${mech.color}ee)`,
            }}
          />
          <div className="relative z-10 flex items-center justify-between gap-1.5" style={{ textShadow: '0 1px 2px rgba(0,0,0,0.9)' }}>
            <span className="min-w-0 shrink truncate font-black tracking-wide text-white">{tc(mech.label)}</span>
            {(mech.activeMs > 0 || mech.gauge >= 100) && (
              <span className="shrink-0 font-mono font-black text-yellow-200 animate-pulse">
                {mech.activeMs > 0 ? (mech.kind === 'mana' ? 'ISKANDAR' : t('hud.awakened', { s: (mech.activeMs / 1000).toFixed(1) })) : 'MAX!!'}
              </span>
            )}
          </div>
        </div>
      )}
      {magics && (
        <div className="mt-1 flex min-w-0 flex-wrap items-center justify-around gap-x-1 gap-y-0.5 rounded-lg bg-white/10 px-1.5 py-0.5">
          {magics.map((m) => {
            const lack = m.hp < m.def.cost
            const sz = compact ? 24 : 30, r = sz / 2 - 3, circ = 2 * Math.PI * r
            const col = lack ? '#ef4444' : m.def.color
            return (
              <div key={m.def.key} className="flex flex-col items-center" title={`${tc(m.def.label)}：${Math.round(m.hp)}%（${tc('需要 {n}', { n: m.def.cost })}）`}>
                <div className="relative rounded-full" style={{ width: sz, height: sz, boxShadow: pickedKey === m.def.key ? `0 0 0 2px ${m.def.color}, 0 0 8px ${m.def.color}` : undefined }}>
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
  onConfirm: (id?: FighterId) => void,
  onMove?: (id: FighterId, dx: number, dy: number) => void,
  onBack?: (id: FighterId) => void,
  legacyConfirm = false,
  onAB?: (which: 'a' | 'b', id?: FighterId) => void,
) {
  useEffect(() => {
    if (!active) return
    let raf = 0
    const loop = () => {
      const count = useGameStore.getState().playerCount
      for (const id of ALL_FIGHTER_IDS.slice(0, count)) {
        const { dx, dy, confirm, back, a, b } = readMenuPad(id, legacyConfirm, !!onAB)
        if (onAB && (a || b)) { onAB(a ? 'a' : 'b', id); sfx('ui') }
        if (back && onBack) { onBack(id); sfx('ui') }
        if ((dx || dy) && onMove) {
          onMove(id, dx, dy)
          sfx('ui')
        }
        if (confirm) { onConfirm(id); break }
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
  }, [active, onConfirm, onMove, onBack, legacyConfirm, onAB])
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
/** 手機／平板才顯示：進入「調整按鈕位置」全螢幕編輯 */
function TouchEditBtn({ className = '' }: { className?: string }) {
  const t = useT()
  const setEdit = useTouchEdit((st) => st.set)
  const touch = typeof window !== 'undefined' && (window.matchMedia?.('(pointer: coarse)').matches || window.innerWidth < 768)
  if (!touch) return null
  return (
    <button
      type="button"
      onClick={() => { sfx('ui'); setEdit(true) }}
      className={`rounded-full border border-sky-400/40 bg-sky-500/15 px-3 py-1 text-[13px] font-bold text-sky-300 transition hover:bg-sky-500/30 ${className}`}
    >
      {t('pause.touchEdit')}
    </button>
  )
}
let padAssigned = 0
function PadStatus() {
  const t = useT()
  const [n, setN] = useState(connectedPadCount())
  useEffect(() => { const tm = setInterval(() => setN(connectedPadCount()), 500); return () => clearInterval(tm) }, [])
  return (
    <button
      type="button"
      onClick={() => { sfx('ui'); window.dispatchEvent(new Event('open-pad-assign')) }}
      className={`rounded-full border px-3 py-1 text-[13px] font-bold transition ${n > 0 ? 'border-emerald-400/40 bg-emerald-500/15 text-emerald-300 hover:bg-emerald-500/30' : 'border-white/15 bg-white/5 text-white/50 hover:bg-white/15'}`}
    >
      <Icon n="gamepad" /> {n > 0 ? t('menu.padConnected', { n }) : t('menu.padDisconnected')}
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
  useEffect(() => { setDraftAssign(assign) }, [assign])
  useEffect(() => () => setDraftAssign(null), [])
  const [names, setNames] = useState<Record<number, string>>({})
  const [activePads, setActivePads] = useState<Record<number, boolean>>({})
  const [rumbleHint, setRumbleHint] = useState(false)
  useEffect(() => {
    if (!rumbleHint) return
    const tm = setTimeout(() => setRumbleHint(false), 2200)
    return () => clearTimeout(tm)
  }, [rumbleHint])
  const perPadRumble = useRumbleStore((s) => s.perPad)
  const globalRumble = useRumbleStore((s) => s.on)
  const setPadRumble = useRumbleStore((s) => s.setPadOn)
  const closeRef = useRef(onClose)
  closeRef.current = onClose

  const confirm = () => {
    const m = { ...assignRef.current }
    const slots = Object.keys(m).map(Number).sort((a, b) => a - b)
    const st = useGameStore.getState()
    const ns = useNetStore.getState()
    const inMenu = st.phase === 'menu'
    if (inMenu && ns.role !== 'guest' && slots.length === 1 && slots[0] >= 2) {
      const onlyGi = m[slots[0]]
      delete m[slots[0]]
      m[st.cpu.p1 > 0 && st.cpu.p2 === 0 ? 1 : st.cpu.p1 > 0 ? 0 : 1] = onlyGi
    }
    const cleanSlots = Object.keys(m).map(Number)
    setManualAssign(cleanSlots.length ? m : null)
    if (inMenu) {
      if (ns.role === 'host') {
        const guestSet = new Set(ns.guests)
        const minOnlineCount = Math.max(2, ...ns.guests.map((g) => ALL_FIGHTER_IDS.indexOf(g) + 1))
        if (cleanSlots.length) {
          const need = Math.max(minOnlineCount, Math.min(8, Math.max(...cleanSlots) + 1))
          if (st.playerCount < need) st.setPlayerCount(need)
          for (let i = 0; i < ALL_FIGHTER_IDS.length; i++) {
            const id = ALL_FIGHTER_IDS[i]
            if (!id || guestSet.has(id)) continue
            if (m[i] !== undefined) {
              if (st.cpu[id] > 0) st.setCpu(id, 0, true)
            } else if (i > 0 && st.cpu[id] === 0) {
              st.setCpu(id, st.cpuDefault)
            }
          }
        } else {
          if (st.cpu.p1 > 0) st.setCpu('p1', 0, true)
          for (let i = 1; i < ALL_FIGHTER_IDS.length; i++) {
            const id = ALL_FIGHTER_IDS[i]
            if (guestSet.has(id)) continue
            if (st.cpu[id] === 0) st.setCpu(id, st.cpuDefault)
          }
        }
        setTimeout(broadcastLobby, 0)
      } else if (ns.role === 'offline') {
        if (cleanSlots.length) {
          const need = Math.max(2, Math.min(8, Math.max(...cleanSlots) + 1))
          if (st.playerCount !== need) st.setPlayerCount(need)
          for (let i = 0; i < ALL_FIGHTER_IDS.length; i++) {
            const id = ALL_FIGHTER_IDS[i]
            if (!id) continue
            if (m[i] !== undefined) {
              if (st.cpu[id] > 0) st.setCpu(id, 0, true)
            } else if (i > 0 && st.cpu[id] === 0) {
              st.setCpu(id, st.cpuDefault)
            }
          }
        } else {
          if (st.playerCount !== 2) st.setPlayerCount(2)
          if (st.cpu.p1 > 0) st.setCpu('p1', 0, true)
          for (let i = 1; i < ALL_FIGHTER_IDS.length; i++) {
            const id = ALL_FIGHTER_IDS[i]
            if (st.cpu[id] === 0) st.setCpu(id, st.cpuDefault)
          }
        }
      }
    }
    saveActiveControls()
    sfx('select')
    closeRef.current()
  }
  const confirmRef = useRef(confirm)
  confirmRef.current = confirm

  useEffect(() => {
    let raf = 0
    let lastLrAt = 0
    const prev: Record<number, { lr: boolean; a: boolean; b: boolean }> = {}
    for (const p of navigator.getGamepads?.() ?? []) if (p) prev[p.index] = { lr: !!(p.buttons[4]?.pressed && p.buttons[5]?.pressed), a: !!p.buttons[0]?.pressed, b: !!p.buttons[1]?.pressed }
    const loop = () => {
      const nm: Record<number, string> = {}
      const act: Record<number, boolean> = {}
      for (const p of navigator.getGamepads?.() ?? []) {
        if (!p || !p.connected) continue
        const pid = p.id.toLowerCase()
        nm[p.index] =
          /057e.*2006|2006.*057e/.test(pid) ? 'Joy-Con (L)'
            : /057e.*2007|2007.*057e/.test(pid) ? 'Joy-Con (R)'
              : /057e.*2009|2009.*057e/.test(pid) ? 'Switch Pro Controller'
                : /057e.*200e|200e.*057e/.test(pid) ? 'Joy-Con (L+R)'
                  : p.id.replace(/\s*\(.*$/, '').slice(0, 60) || 'Gamepad'
        const [sx, sy] = readPadStick(p)
        const stickAxes = p.mapping === 'standard' ? 4 : 2
        const moved = Math.abs(sx) > 0.2 || Math.abs(sy) > 0.2 || p.axes.slice(0, stickAxes).some((a) => Math.abs(a) > 0.25) || p.buttons.some((b) => b?.pressed || (b?.value ?? 0) > 0.35)
        if (moved) act[p.index] = true
        const lr = !!(p.buttons[4]?.pressed && p.buttons[5]?.pressed)
        const a = !!p.buttons[0]?.pressed
        const b = !!p.buttons[1]?.pressed
        const pv = prev[p.index] ?? { lr: false, a: false, b: false }
        if (lr && !pv.lr && performance.now() - lastLrAt >= 150) {
          lastLrAt = performance.now()
          const cur = assignRef.current
          const had = Object.entries(cur).find(([, gi]) => gi === p.index)
          if (had) { const n2 = { ...cur }; delete n2[Number(had[0])]; setAssign(n2); sfx('ui') }
          else {
            let slot = 0
            while (slot < ASSIGN_SLOTS && cur[slot] !== undefined) slot++
            if (slot < ASSIGN_SLOTS) { setAssign({ ...cur, [slot]: p.index }); sfx('select') }
          }
        } else if (!lr && !cursorHovering.active) {
          if (a && !pv.a) { confirmRef.current(); return }
          if (b && !pv.b) { sfx('ui'); closeRef.current(); return }
        }
        prev[p.index] = { lr, a, b }
      }
      setNames((o) => (JSON.stringify(o) === JSON.stringify(nm) ? o : nm))
      setActivePads((o) => (JSON.stringify(o) === JSON.stringify(act) ? o : act))
      raf = requestAnimationFrame(loop)
    }
    raf = requestAnimationFrame(loop)
    const onKey = (e: KeyboardEvent) => {
      if (e.code === 'Enter') { e.preventDefault(); e.stopPropagation(); confirmRef.current() }
      else if (e.code === 'Escape' || e.code === 'Backspace') { e.preventDefault(); e.stopPropagation(); closeRef.current() }
    }
    window.addEventListener('keydown', onKey)
    return () => { cancelAnimationFrame(raf); window.removeEventListener('keydown', onKey) }
  }, [])

  const nConn = Object.keys(names).length
  const Key = ({ k }: { k: string }) => <span className="inline-flex h-8 w-9 items-center justify-center rounded-lg bg-yellow-300 text-lg font-black text-black shadow">{k}</span>
  return (
    <div data-cursor-ui data-pad-assign className="ui-fade pointer-events-auto fixed inset-0 z-[90] flex flex-col bg-black/85 backdrop-blur-md text-white select-none">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/15 bg-black/75 px-6 py-4">
        <div className="flex items-center gap-3">
          <span className="text-lg font-black tracking-wide">{tc('手把多人配對')}</span>
        </div>
      </div>
      <div className="flex flex-1 flex-col items-center justify-center gap-6 px-4">
        <div className="flex items-center gap-3 text-xl font-black">
          {tc('在想使用的手把上按下')} <Key k="L" /> + <Key k="R" />
        </div>
        <div className="grid w-full max-w-5xl grid-cols-2 gap-3 sm:grid-cols-4">
          {Array.from({ length: ASSIGN_SLOTS }, (_, i) => {
            const gi = assign[i]
            const on = gi !== undefined
            const glow = on && !!activePads[gi]
            const fid = ALL_FIGHTER_IDS[i]
            const col = PLAYER_COLORS[fid]
            const rOn = perPadRumble[fid] ?? globalRumble
            return (
              <div
                key={i}
                className={`relative flex min-h-32 flex-col items-center justify-center rounded-2xl border-2 px-2 py-2.5 backdrop-blur-sm transition-all duration-100 ${glow ? 'bg-black/80 scale-[1.07]' : on ? 'bg-black/70 shadow-2xl scale-[1.03]' : 'border-white/15 bg-white/5 opacity-75'}`}
                style={glow
                  ? { borderColor: col, boxShadow: `0 0 24px 6px ${col}aa, inset 0 0 20px ${col}55` }
                  : on
                    ? { borderColor: col, boxShadow: `0 0 0 1px ${col}66` }
                    : undefined}
              >
                {on && (
                  <button
                    type="button"
                    title={tc('移除此配對')}
                    onClick={() => { setAssign((cur) => { const n2 = { ...cur }; delete n2[i]; return n2 }); sfx('ui') }}
                    className="absolute right-2 top-2 flex h-6 w-6 items-center justify-center rounded-full bg-white/15 text-xs font-black text-white/80 hover:bg-red-500 hover:text-white transition"
                  >
                    ✕
                  </button>
                )}
                <div
                  className="text-4xl font-black italic transition-all duration-100"
                  style={{ color: on ? col : 'rgba(255,255,255,0.3)', textShadow: glow ? `0 0 18px ${col}, 0 0 8px #fff` : undefined }}
                >
                  P{i + 1}
                </div>
                {on ? (
                  <>
                    <div className="mt-0.5 max-w-full px-1 text-center text-xs font-bold leading-tight text-white line-clamp-1 break-words" title={names[gi]}>
                      {(names[gi] ?? tc('手把')).replace(/\s*\(.*$/, '').replace(/\s*Vendor:.*$/i, '') || tc('手把')}
                    </div>
                    <div className="mt-1.5 flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => { sfx('ui'); setPadRumble(fid, !rOn); saveActiveControls() }}
                        className={`rounded-full px-2.5 py-0.5 text-[11px] font-black transition ${rOn ? 'bg-yellow-300 text-black hover:bg-yellow-200' : 'bg-white/15 text-white/60 hover:bg-white/25'}`}
                      >
                        {tc('震動：{v}', { v: rOn ? tc('開') : tc('關') })}
                      </button>
                      <button
                        type="button"
                        onClick={() => { sfx('ui'); const n = rumbleTest(gi); if (n === 0) setRumbleHint(true) }}
                        className="rounded-full bg-white/15 px-2 py-0.5 text-[11px] font-bold text-white/80 hover:bg-white/25 transition"
                      >
                        {tc('測試')}
                      </button>
                    </div>
                  </>
                ) : <div className="mt-1 text-xs font-bold text-white/60">{tc('未配對')}</div>}
              </div>
            )
          })}
        </div>
        {rumbleHint && (
          <div className="rounded-lg border border-amber-400/40 bg-amber-500/15 px-3 py-1 text-xs font-bold text-amber-300">
            {tc('此手把目前不支援瀏覽器震動')}
          </div>
        )}
        <div className="flex items-center gap-2 text-base font-bold text-white/85">
          {tc('完成後請按')} <span className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-yellow-300 text-sm font-black text-black">A</span>
        </div>
        <div className="flex items-center gap-3 text-sm">
          <button type="button" onClick={() => confirmRef.current()} className="rounded-xl bg-yellow-300 px-6 py-2 font-black text-black hover:bg-yellow-200 transition shadow-lg shadow-yellow-500/20">{tc('完成')}</button>
          <button type="button" onClick={() => { setAssign({}); sfx('ui') }} className="rounded-xl border border-white/20 bg-white/10 px-5 py-2 font-bold text-white hover:bg-white/20 transition">{tc('全部清空')}</button>
          <button type="button" onClick={() => { setManualAssign(null); saveActiveControls(); sfx('ui'); closeRef.current() }} className="rounded-xl border border-white/20 bg-white/10 px-5 py-2 font-bold text-white hover:bg-white/20 transition">{tc('重設為自動分配')}</button>
          <button type="button" onClick={() => { sfx('ui'); closeRef.current() }} className="rounded-xl border border-white/20 bg-white/10 px-5 py-2 font-bold text-white hover:bg-white/20 transition">{tc('返回')}</button>
        </div>
      </div>
      <div className="flex h-12 items-center justify-between border-t border-white/15 bg-black/75 px-6 text-xs text-white/75">
        <span>{nConn > 0 ? tc('偵測到 {n} 支手把', { n: nConn }) : tc('未偵測到手把，請先按任一按鈕')}</span>
        <span><span className="mr-1.5 inline-flex h-5 w-5 items-center justify-center rounded-full bg-white/20 text-[11px] font-black text-white">B</span>{tc('返回')}</span>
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
  const [rumbleHint, setRumbleHint] = useState(false)
  useEffect(() => {
    if (!rumbleHint) return
    const tm = setTimeout(() => setRumbleHint(false), 2200)
    return () => clearTimeout(tm)
  }, [rumbleHint])
  const perPadRumble = useRumbleStore((s) => s.perPad)
  const globalRumble = useRumbleStore((s) => s.on)
  const setPadRumble = useRumbleStore((s) => s.setPadOn)
  const padRumbleOn = perPadRumble[id] ?? globalRumble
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
          if (i >= STEPS.length) { saveMap(p, map); saveActiveControls(); closeRef.current(); return }
          setStep(i); base = captureBase(id); wait = performance.now() + 400
        }
      }
      raf = requestAnimationFrame(loop)
    }
    raf = requestAnimationFrame(loop)
    const onKey = (e: KeyboardEvent) => {
      if (e.code === 'Escape') { e.preventDefault(); e.stopPropagation(); closeRef.current() }
    }
    window.addEventListener('keydown', onKey, true)
    return () => { cancelAnimationFrame(raf); window.removeEventListener('keydown', onKey, true) }
  }, [id])
  return (
    <div data-no-cursor className="ui-fade pointer-events-auto fixed inset-0 z-[95] flex items-center justify-center bg-black/80 backdrop-blur-sm p-4 text-white">
      <div className="ui-pop w-full max-w-md rounded-2xl border-2 border-yellow-300/70 bg-black/80 p-6 backdrop-blur-md text-center shadow-2xl space-y-4">
        <div className="text-lg font-black">{tc('{pad} 手把按鍵綁定', { pad: id.toUpperCase() })} {padFound ? '' : tc('（找不到手把，請先接上並按任一鍵）')}</div>
        <div className="rounded-xl border border-white/15 bg-white/5 px-4 py-4 text-2xl sm:text-3xl font-black text-yellow-300">{tc(STEPS[step].label)}</div>
        <div className="h-2 w-full overflow-hidden rounded-full bg-white/10">
          <div className="h-full bg-yellow-300 transition-all duration-200" style={{ width: `${((step + 1) / STEPS.length) * 100}%` }} />
        </div>
        <div className="text-xs font-mono font-bold text-white/60">{tc('步驟 {a} / {b}', { a: step + 1, b: STEPS.length })}</div>
        <div className="flex items-center justify-between gap-2 rounded-xl border border-white/15 bg-white/5 px-3 py-2 text-xs">
          <span className="font-black text-white/90">{tc('{pad} 手把震動', { pad: id.toUpperCase() })}</span>
          <div className="flex items-center gap-1.5">
            {([true, false] as const).map((v) => (
              <button
                key={String(v)}
                type="button"
                onClick={() => { sfx('ui'); setPadRumble(id, v); saveActiveControls() }}
                className={`rounded-full px-3 py-0.5 text-xs font-black transition ${padRumbleOn === v ? 'bg-yellow-300 text-black' : 'bg-white/15 text-white/70 hover:bg-white/25'}`}
              >
                {v ? tc('開') : tc('關')}
              </button>
            ))}
            <button
              type="button"
              onClick={() => { sfx('ui'); const n = rumbleTest(id); if (n === 0) setRumbleHint(true) }}
              className="rounded-full bg-white/15 px-3 py-0.5 text-xs font-black text-white/80 hover:bg-white/25 transition"
            >
              {tc('測試震動')}
            </button>
          </div>
        </div>
        {rumbleHint && (
          <div className="rounded-lg border border-amber-400/40 bg-amber-500/15 px-3 py-1 text-xs font-bold text-amber-300">
            {tc('此手把目前不支援瀏覽器震動')}
          </div>
        )}
        <div className="flex justify-center gap-3 pt-1">
          <button className="rounded-xl border border-white/20 bg-white/10 px-5 py-2 text-sm font-bold text-white hover:bg-white/20 transition" onClick={onClose}>{tc('取消')}</button>
          <button className="rounded-xl border border-rose-400/50 bg-rose-500/25 px-5 py-2 text-sm font-black text-rose-200 hover:bg-rose-500/40 transition" onClick={() => { const p = getPad(id); if (p) clearMap(p); saveActiveControls(); onClose() }}>{tc('還原預設配置')}</button>
        </div>
      </div>
    </div>
  )
}

function PadInfo({ id, onSetup, compact = false, inline = false }: { id: FighterId; onSetup: () => void; compact?: boolean; inline?: boolean }) {
  const [, tick] = useState(0)
  useEffect(() => { const t = setInterval(() => tick((n) => n + 1), 700); return () => clearInterval(t) }, [])
  const d = describePad(id)
  if (inline) {
    return d ? (
      <button
        type="button"
        onClick={(e) => { e.stopPropagation(); onSetup() }}
        className="shrink-0 rounded bg-emerald-400/20 border border-emerald-300/40 px-1.5 py-0.5 text-[10px] font-bold text-emerald-200 hover:bg-emerald-400/35"
        title={tc('設定手把按鍵')}
      >
        <Icon n="settings" /> {tc('設定')}
      </button>
    ) : null
  }
  return (
    <div className={`mt-1.5 leading-snug text-white/70 ${compact ? 'text-[12px]' : 'text-[13px]'}`} onClick={(e) => e.stopPropagation()}>
      {d ? (
        <div className="flex items-center gap-1.5">
          <span className="font-bold text-emerald-300">{tc('手把')}{id === 'p1' || id === 'p2' ? tc(' ＋ 鍵盤') : ''}</span>
          <button onClick={onSetup} className="rounded bg-white/15 px-2 py-0.5 hover:bg-white/25"><Icon n="gamepad" /> {tc('設定手把')}</button>
        </div>
      ) : id === 'p1' || id === 'p2' ? (
        <span className="font-bold text-sky-300">{id === 'p1' ? tc('鍵盤') : tc('請接手把')}</span>
      ) : null}
    </div>
  )
}

function CpuPicker({ id, inline = false }: { id: FighterId; inline?: boolean }) {
  const t = useT()
  const lv = useGameStore((s) => s.cpu[id])
  const setCpu = useGameStore((s) => s.setCpu)
  const netRole = useNetStore((s) => s.role)
  const guests = useNetStore((s) => s.guests)
  const mySlot = useNetStore((s) => s.mySlot)
  const mySlots = useNetStore((s) => s.mySlots)
  // 連線房間內：房客佔用的位置鎖定為「連線玩家」，不可誤切換成電腦導致卡在等房客選角！
  const isOnlineGuestSlot = (netRole === 'host' && guests.includes(id)) || (netRole === 'guest' && (id === 'p1' || id === mySlot || mySlots.includes(id) || guests.includes(id)))
  if (isOnlineGuestSlot) {
    return (
      <div className="flex items-center gap-1 min-w-0" onClick={(e) => e.stopPropagation()}>
        <span className="shrink-0 rounded bg-cyan-400/25 border border-cyan-300/40 px-1.5 py-0.5 text-[10px] font-black text-cyan-200">
          <Icon n="user" /> {t('roster.player')}
        </span>
      </div>
    )
  }
  const applyCpu = (nextLv: number) => {
    setCpu(id, nextLv, true)
    if (netRole === 'host') setTimeout(broadcastLobby, 0)
  }
  const lvColor = cpuLvColor(lv)
  if (inline) {
    const isCpu = lv > 0
    return (
      <div className="flex items-center gap-1 min-w-0" onClick={(e) => e.stopPropagation()}>
        <button
          type="button"
          onClick={() => applyCpu(isCpu ? 0 : useGameStore.getState().cpuDefault)}
          title={tc('點擊切換 玩家 / CPU')}
          className={`shrink-0 rounded px-1.5 py-0.5 text-[10px] font-black transition ${isCpu ? 'bg-cyan-400 text-black' : 'bg-yellow-300 text-black'}`}
        >
          {isCpu ? <><Icon n="bot" /> {t('roster.cpu')}</> : <><Icon n="user" /> {t('roster.player')}</>}
        </button>
        {isCpu && (
          <div className="flex items-center gap-0.5 rounded bg-black/50 px-1 py-0.5 border border-white/15" title={`Lv.${lv}`}>
            <button type="button" disabled={lv <= 1} onClick={() => applyCpu(lv - 1)} className="h-4 w-4 rounded bg-white/15 text-[10px] font-black leading-none hover:bg-white/25 disabled:opacity-30">－</button>
            <span className={`min-w-[1.9rem] text-center text-[10px] font-black font-mono leading-none whitespace-nowrap ${lvColor}`}>Lv.{lv}</span>
            <button type="button" disabled={lv >= 9} onClick={() => applyCpu(lv + 1)} className="h-4 w-4 rounded bg-white/15 text-[10px] font-black leading-none hover:bg-white/25 disabled:opacity-30">＋</button>
          </div>
        )}
      </div>
    )
  }
  return (
    <div className="mt-1.5 flex items-center gap-1" onClick={(e) => e.stopPropagation()}>
      <button
        type="button"
        onClick={() => applyCpu(0)}
        className={`rounded px-2 py-1 text-[12px] font-bold transition ${lv === 0 ? 'bg-yellow-300 text-black' : 'bg-white/15 text-white/70 hover:bg-white/25'}`}
      >
        {t('roster.player')}
      </button>
      <button
        type="button"
        onClick={() => applyCpu(lv > 0 ? lv : useGameStore.getState().cpuDefault)}
        className={`rounded px-2 py-1 text-[12px] font-bold transition ${lv > 0 ? 'bg-cyan-400 text-black' : 'bg-white/15 text-white/70 hover:bg-white/25'}`}
      >
        {t('roster.cpu')}
      </button>
      {lv > 0 && (
        <div className="ml-auto flex items-center gap-1 rounded bg-black/40 px-1 py-0.5 border border-white/15">
          <button
            type="button"
            disabled={lv <= 1}
            onClick={() => applyCpu(lv - 1)}
            className="h-5 w-5 rounded bg-white/15 text-[13px] font-black hover:bg-white/25 disabled:opacity-30"
          >
            －
          </button>
          <span className={`min-w-[2.4rem] text-center text-[12px] font-black font-mono whitespace-nowrap ${lvColor}`}>
            Lv.{lv}
          </span>
          <button
            type="button"
            disabled={lv >= 9}
            onClick={() => applyCpu(lv + 1)}
            className="h-5 w-5 rounded bg-white/15 text-[13px] font-black hover:bg-white/25 disabled:opacity-30"
          >
            ＋
          </button>
        </div>
      )}
    </div>
  )
}

function StagePicker({ onNext }: { onNext?: () => void }) {
  const t = useT()
  const formOptions: { id: StageForm; label: string; hint: string }[] = [
    { id: 'normal', label: t('stage.form.normal'), hint: t('stage.form.normalHint') },
    { id: 'battlefield', label: t('stage.form.battlefield'), hint: t('stage.form.battlefieldHint') },
    { id: 'omega', label: t('stage.form.omega'), hint: t('stage.form.omegaHint') },
  ]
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
    <div className="flex flex-row items-stretch justify-center gap-2 sm:gap-3 max-w-[96rem] w-full flex-1 min-h-0 px-1.5 sm:px-3">
      {/* 左側：Smash Ultimate 風格當前地圖焦點預覽卡 ＋ 型態切換 */}
      <div className="w-48 sm:w-64 lg:w-72 shrink-0 rounded-xl border-2 border-yellow-300/70 bg-black/65 p-2 sm:p-3 backdrop-blur-md shadow-2xl flex flex-col justify-between gap-1.5 overflow-y-auto [@media(pointer:fine)]:self-start [@media(pointer:fine)]:max-h-full [@media(pointer:fine)]:gap-3">
        <div className="space-y-1.5 [@media(pointer:fine)]:space-y-2.5">
          {stageNetRole !== 'offline' && (
            <div className="rounded-lg bg-yellow-300/20 px-2 py-0.5 text-center text-[11px] font-black text-yellow-200 truncate">
              {stageNetRole === 'guest' ? tc('房主地圖：{name}', { name: randomStage ? 'RANDOM' : tc(activeStage.theme.name) }) : tc('你是房主：由你選地圖')}
            </div>
          )}
          <div className="flex items-center justify-between text-[10px] font-black tracking-widest text-yellow-300 uppercase">
            <span>STAGE</span>
            {!randomStage && <span className="rounded bg-white/10 px-1.5 py-0.5 text-white/80 truncate max-w-[70%]">{activeStage.theme.subtitle}</span>}
          </div>
          <div className="overflow-hidden rounded-lg border border-white/25 bg-black shadow-lg">
            <StagePreview id={randomStage ? 'random' : stageId} form={stageForm} className="w-full aspect-[2/1]" />
          </div>
          <div className="flex items-center justify-between gap-1.5">
            <h2 className="text-sm sm:text-lg [@media(pointer:fine)]:sm:text-2xl font-black text-white truncate">{randomStage ? t('stage.randomTitle') : tc(activeStage.theme.name)}</h2>
          </div>
          <p className="text-[11px] [@media(pointer:fine)]:text-sm text-white/75 leading-snug line-clamp-3">{randomStage ? t('stage.randomDesc') : tc(activeStage.theme.desc)}</p>
          {!randomStage && (activeStage.gimmick ? (
            <div className="flex items-center gap-1 rounded-lg border border-white/15 bg-white/5 px-2 py-1 text-[11px] [@media(pointer:fine)]:text-sm font-bold text-white/90 truncate">

              <span className="text-white/60 shrink-0">{t('stage.gimmick')}</span>
              <span className="truncate" style={{ color: activeStage.gimmick.color }}>{tc(activeStage.gimmick.name)}</span>
            </div>
          ) : (
            <div className="rounded-lg border border-white/10 bg-white/5 px-2 py-1 text-[10px] font-semibold text-white/60 truncate">
              {t('stage.noGimmick')}
            </div>
          ))}
        </div>

        {/* 場地型態切換：一般 / 戰場化 / 終點化 Ω */}
        <div className="space-y-1 border-t border-white/10 pt-1.5">
          <div className="text-[10px] font-bold text-white/55 tracking-wider">{t('stage.formTitle')}</div>
          <div className="grid grid-cols-3 gap-1">
            {formOptions.map((f) => {
              const on = stageForm === f.id
              return (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => { setStageForm(f.id); sfx('ui') }}
                  title={f.hint}
                  className={`rounded-lg px-1 py-1 text-center transition border ${on
                    ? 'border-yellow-300 bg-yellow-300 text-black font-black shadow'
                    : 'border-white/15 bg-white/10 text-white/80 hover:bg-white/20 font-bold'
                    }`}
                >
                  <div className="text-[11px] [@media(pointer:fine)]:text-sm leading-tight">{f.label}</div>
                  <div className={`hidden sm:block text-[9px] [@media(pointer:fine)]:text-[11px] leading-tight mt-0.5 ${on ? 'text-black/70' : 'text-white/60'}`}>{f.hint}</div>
                </button>
              )
            })}
          </div>
        </div>
      </div>

      {/* 右側：Smash Ultimate 風格高密度場地選擇矩陣（左上角為隨機） */}
      <div className="flex-1 min-h-0 rounded-xl border-2 border-white/20 bg-black/70 p-1.5 shadow-2xl overflow-y-auto">
        <div className="grid grid-cols-5 sm:grid-cols-6 [@media(pointer:coarse)]:sm:grid-cols-8 [@media(pointer:coarse)]:lg:grid-cols-10 [@media(pointer:coarse)_and_(min-height:700px)]:!grid-cols-6 [@media(pointer:coarse)_and_(min-height:700px)]:!gap-2 gap-0.5 sm:gap-1">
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
                    <span className="absolute top-0.5 left-0.5 rounded bg-yellow-300 px-1 py-0 text-[11px] [@media(pointer:coarse)]:text-[9px] [@media(pointer:coarse)_and_(min-height:700px)]:!text-[13px] font-black text-black shadow">
                      OK
                    </span>
                  )}
                  <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/95 via-black/50 to-transparent px-0.5 pb-0.5 pt-1.5 text-center">
                    <div className="text-xs [@media(pointer:coarse)]:text-[9px] [@media(pointer:coarse)]:sm:text-[10px] [@media(pointer:coarse)_and_(min-height:700px)]:!text-[15px] font-black text-yellow-300 leading-none truncate" style={NAME_STROKE}>{t('roster.random')}</div>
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
                  className="absolute top-0.5 right-0.5 h-2 w-2 [@media(pointer:coarse)_and_(min-height:700px)]:!h-3 [@media(pointer:coarse)_and_(min-height:700px)]:!w-3 rounded-full border border-black/60 shadow"
                  style={{ backgroundColor: CHARACTERS[item].color }}
                />
                {active && (
                  <span className="absolute top-0.5 left-0.5 rounded bg-yellow-300 px-1 py-0 text-[11px] [@media(pointer:coarse)]:text-[9px] [@media(pointer:coarse)_and_(min-height:700px)]:!text-[13px] font-black text-black shadow">
                    OK
                  </span>
                )}
                <div
                  className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/95 via-black/50 to-transparent px-0.5 pb-0.5 pt-2 text-center"
                  style={NAME_STROKE}
                >
                  <div className="text-[13px] [@media(pointer:coarse)]:text-[9px] [@media(pointer:coarse)]:sm:text-[10px] [@media(pointer:coarse)_and_(min-height:700px)]:!text-[15px] font-black text-white leading-none truncate">
                    {tc(st.theme.name)}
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
  const t = useT()
  const [tab, setTab] = useState<'controls' | 'mechanics'>('controls')
  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => { if (e.code === 'Escape') onClose() }
    window.addEventListener('keydown', handleKey)
    return () => window.removeEventListener('keydown', handleKey)
  }, [onClose])

  return (
    <div
      className="ui-fade pointer-events-auto absolute inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-2 sm:p-4"
      onClick={onClose}
    >
      <div
        className="relative max-w-4xl [@media(pointer:fine)]:max-w-[88rem] w-full max-h-[94dvh] rounded-2xl bg-black/85 backdrop-blur-md border-2 border-white/20 p-3 sm:p-4 text-white shadow-2xl flex flex-col gap-2.5 overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-2 shrink-0">
          <div className="text-sm sm:text-base [@media(pointer:fine)]:text-2xl font-black tracking-wider flex items-center gap-2">
            <span>{t('help.title')}</span>
          </div>
          <div className="flex items-center gap-1 rounded-full border border-white/15 bg-white/5 p-0.5 text-xs [@media(pointer:fine)]:text-lg font-bold">
            <button
              type="button"
              onClick={() => setTab('controls')}
              className={`rounded-full px-3 py-1 transition ${tab === 'controls' ? 'bg-yellow-300 text-black font-black' : 'text-white/75 hover:text-white'}`}
            >
              {t('help.tabControls')}
            </button>
            <button
              type="button"
              onClick={() => setTab('mechanics')}
              className={`rounded-full px-3 py-1 transition ${tab === 'mechanics' ? 'bg-yellow-300 text-black font-black' : 'text-white/75 hover:text-white'}`}
            >
              {t('help.tabMechanics')}
            </button>
          </div>
          <button onClick={onClose} className="rounded-xl border border-white/20 bg-white/10 px-2.5 py-1 text-xs [@media(pointer:fine)]:text-lg [@media(pointer:fine)]:px-4 font-bold hover:bg-white/20 transition-colors">
            {t('help.close')}
          </button>
        </div>

        <div className="flex-1 min-h-0 overflow-y-auto">
          {tab === 'controls' ? (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 text-xs [@media(pointer:fine)]:text-lg [@media(pointer:fine)]:gap-5">
              <div className="rounded-xl bg-white/5 p-2.5 space-y-1.5 border border-white/5">
                <div className="font-bold text-yellow-300 flex items-center gap-1.5">
                  {tc('鍵盤圖解配置')}
                </div>
                <svg viewBox="0 0 360 128" className="w-full max-h-32 sm:max-h-40 [@media(pointer:fine)]:sm:max-h-[26rem] rounded-lg bg-[#0b1020] border border-white/10 p-1">
                  <text x="12" y="16" fontSize="9" fontWeight="900" fill="#f87171">{tc('左側移動 / 跳躍')}</text>
                  <rect x="44" y="24" width="26" height="24" rx="4" fill="#1e293b" stroke="#f87171" strokeWidth="1.5" />
                  <text x="57" y="40" textAnchor="middle" fontSize="11" fontWeight="900" fill="#fff">W</text>
                  <rect x="14" y="52" width="26" height="24" rx="4" fill="#1e293b" stroke="#f87171" strokeWidth="1.5" />
                  <text x="27" y="68" textAnchor="middle" fontSize="11" fontWeight="900" fill="#fff">A</text>
                  <rect x="44" y="52" width="26" height="24" rx="4" fill="#1e293b" stroke="#f87171" strokeWidth="1.5" />
                  <text x="57" y="68" textAnchor="middle" fontSize="11" fontWeight="900" fill="#fff">S</text>
                  <rect x="74" y="52" width="26" height="24" rx="4" fill="#1e293b" stroke="#f87171" strokeWidth="1.5" />
                  <text x="87" y="68" textAnchor="middle" fontSize="11" fontWeight="900" fill="#fff">D</text>
                  <rect x="14" y="84" width="86" height="22" rx="4" fill="#1e293b" stroke="#94a3b8" strokeWidth="1.2" />
                  <text x="57" y="99" textAnchor="middle" fontSize="9" fontWeight="800" fill="#cbd5e1">{tc('SPACE 跳躍')}</text>
                  <text x="135" y="16" fontSize="9" fontWeight="900" fill="#fde047">{tc('右側招式區')}</text>
                  <rect x="170" y="20" width="34" height="28" rx="4" fill="#064e3b" stroke="#34d399" strokeWidth="1.5" />
                  <text x="187" y="34" textAnchor="middle" fontSize="11" fontWeight="900" fill="#fff">↑</text>
                  <text x="187" y="44" textAnchor="middle" fontSize="7" fontWeight="700" fill="#a7f3d0">{tc('防禦')}</text>
                  <rect x="132" y="50" width="34" height="28" rx="4" fill="#7f1d1d" stroke="#f87171" strokeWidth="1.5" />
                  <text x="149" y="64" textAnchor="middle" fontSize="11" fontWeight="900" fill="#fff">←</text>
                  <text x="149" y="74" textAnchor="middle" fontSize="7" fontWeight="700" fill="#fecaca">{tc('普攻')}</text>
                  <rect x="208" y="50" width="34" height="28" rx="4" fill="#134e4a" stroke="#2dd4bf" strokeWidth="1.5" />
                  <text x="225" y="64" textAnchor="middle" fontSize="11" fontWeight="900" fill="#fff">→</text>
                  <text x="225" y="74" textAnchor="middle" fontSize="7" fontWeight="700" fill="#99f6e4">{tc('抓取')}</text>
                  <rect x="170" y="50" width="34" height="28" rx="4" fill="#78350f" stroke="#fbbf24" strokeWidth="1.5" />
                  <text x="187" y="64" textAnchor="middle" fontSize="11" fontWeight="900" fill="#fff">↓</text>
                  <text x="187" y="74" textAnchor="middle" fontSize="6" fontWeight="700" fill="#fde68a">{tc('特招/大招')}</text>
                  <text x="180" y="120" textAnchor="middle" fontSize="8" fontWeight="700" fill="#94a3b8">{tc('小技巧：地面同時按 普攻(←) + 特招(↓) = 蓄力重擊！')}</text>
                </svg>
                <div className="text-white/80 text-[11px] sm:text-xs leading-snug">
                  <strong className="text-red-400">{tc('鍵盤：')}</strong>{tc('WASD 移動/跳（Space）·')} <strong>S</strong> {tc('穿板/快墜 ·')} <strong>Shift/↑</strong> {tc('防禦閃避 · 其他玩家用手把')}
                </div>
              </div>

              <div className="rounded-xl bg-white/5 p-2.5 space-y-1.5 border border-white/5">
                <div className="font-bold text-emerald-300 flex items-center gap-1.5">
                  {tc('手把圖解')}
                </div>
                <svg viewBox="0 0 360 128" className="w-full max-h-32 sm:max-h-40 [@media(pointer:fine)]:sm:max-h-[26rem] rounded-lg bg-[#0b1020] border border-white/10 p-1">
                  <rect x="62" y="14" width="44" height="14" rx="4" fill="#064e3b" stroke="#34d399" strokeWidth="1.3" />
                  <text x="84" y="24" textAnchor="middle" fontSize="8" fontWeight="900" fill="#a7f3d0">{tc('LT 防禦')}</text>
                  <rect x="110" y="14" width="44" height="14" rx="4" fill="#134e4a" stroke="#2dd4bf" strokeWidth="1.3" />
                  <text x="132" y="24" textAnchor="middle" fontSize="8" fontWeight="900" fill="#99f6e4">{tc('LB 抓取')}</text>
                  <rect x="206" y="14" width="44" height="14" rx="4" fill="#134e4a" stroke="#2dd4bf" strokeWidth="1.3" />
                  <text x="228" y="24" textAnchor="middle" fontSize="8" fontWeight="900" fill="#99f6e4">{tc('RB 抓取')}</text>
                  <rect x="254" y="14" width="44" height="14" rx="4" fill="#064e3b" stroke="#34d399" strokeWidth="1.3" />
                  <text x="276" y="24" textAnchor="middle" fontSize="8" fontWeight="900" fill="#a7f3d0">{tc('RT 防禦')}</text>
                  <path d="M90,34 L270,34 C294,34 310,60 302,102 C298,116 280,118 268,104 L244,82 L116,82 L92,104 C80,118 62,116 58,102 C50,60 66,34 90,34 Z" fill="#1e293b" stroke="#64748b" strokeWidth="2" />
                  <circle cx="108" cy="58" r="14" fill="#0f172a" stroke="#f87171" strokeWidth="2" />
                  <text x="108" y="61" textAnchor="middle" fontSize="8" fontWeight="900" fill="#fca5a5">{tc('L搖桿')}</text>
                  <text x="42" y="56" textAnchor="middle" fontSize="8" fontWeight="800" fill="#fca5a5">{tc('移動/跳')}</text>
                  <text x="42" y="67" textAnchor="middle" fontSize="7" fontWeight="700" fill="#94a3b8">{tc('下推穿板')}</text>
                  <rect x="170" y="48" width="20" height="8" rx="3" fill="#475569" />
                  <text x="180" y="43" textAnchor="middle" fontSize="7" fontWeight="800" fill="#cbd5e1">{tc('START 暫停')}</text>
                  <circle cx="256" cy="44" r="6.5" fill="#1e293b" stroke="#cbd5e1" strokeWidth="1.2" />
                  <text x="256" y="47" textAnchor="middle" fontSize="7" fontWeight="900" fill="#fff">Y</text>
                  <circle cx="241" cy="56" r="6.5" fill="#1e293b" stroke="#cbd5e1" strokeWidth="1.2" />
                  <text x="241" y="59" textAnchor="middle" fontSize="7" fontWeight="900" fill="#fff">X</text>
                  <circle cx="271" cy="56" r="6.5" fill="#7f1d1d" stroke="#f87171" strokeWidth="1.4" />
                  <text x="271" y="59" textAnchor="middle" fontSize="7" fontWeight="900" fill="#fff">B</text>
                  <circle cx="256" cy="68" r="6.5" fill="#78350f" stroke="#fbbf24" strokeWidth="1.4" />
                  <text x="256" y="71" textAnchor="middle" fontSize="7" fontWeight="900" fill="#fff">A</text>
                  <text x="326" y="44" textAnchor="middle" fontSize="7.5" fontWeight="800" fill="#e2e8f0">{tc('X/Y 跳躍')}</text>
                  <text x="326" y="58" textAnchor="middle" fontSize="7.5" fontWeight="800" fill="#fca5a5">{tc('B/○ 普攻')}</text>
                  <text x="326" y="72" textAnchor="middle" fontSize="7.5" fontWeight="800" fill="#fde047">{tc('A/✕ 特招')}</text>
                  <text x="180" y="120" textAnchor="middle" fontSize="8" fontWeight="700" fill="#94a3b8">{tc('L3/R3 按搖桿 = 大招 · A 特招 · B 普攻 · X/Y 跳躍')}</text>
                </svg>
                <div className="text-white/80 text-[11px] sm:text-xs leading-snug">
                  <strong className="text-emerald-300">{tc('防禦/閃避：')}</strong>{tc('LT/RT 搭配左搖桿翻滾 ·')} <strong className="text-sky-300">{tc('抓取：')}</strong>LB/RB
                </div>
              </div>

              <div className="rounded-xl bg-white/5 p-2.5 space-y-1.5 border border-white/5">
                <div className="font-bold text-sky-300 flex items-center gap-1.5">
                  {tc('手機觸控')}
                </div>
                <div className="text-white/85 leading-relaxed space-y-1">
                  <div>• <strong className="text-white">{tc('移動：')}</strong>{tc('左下任意落指即展開動態搖桿，往下推可穿板')}</div>
                  <div>• <strong className="text-white">{tc('右側按鍵：')}</strong>{tc('上＝跳躍、右＝普攻、下＝特招（大招可用時變成發光的大招鍵）、左＝防禦')}</div>
                  <div>• <strong className="text-white">{tc('抓取：')}</strong>{tc('左側有獨立的「抓取」小鍵')}</div>
                  <div>• <strong className="text-white">{tc('調整：')}</strong>{tc('暫停選單裡的「按鈕位置／大小」可拖曳與縮放每顆按鍵')}</div>
                </div>
              </div>

              <div className="rounded-xl bg-white/5 p-2.5 space-y-1.5 border border-white/5">
                <div className="font-bold text-rose-300 flex items-center gap-1.5">
                  {tc('Joy-Con 單手橫握圖解')}
                </div>
                <svg viewBox="0 0 360 128" className="w-full max-h-32 sm:max-h-40 [@media(pointer:fine)]:sm:max-h-[26rem] rounded-lg bg-[#0b1020] border border-white/10 p-1">
                  {/* SL / SR 頂部側鍵 */}
                  <rect x="78" y="12" width="56" height="14" rx="4" fill="#134e4a" stroke="#2dd4bf" strokeWidth="1.3" />
                  <text x="106" y="22" textAnchor="middle" fontSize="8" fontWeight="900" fill="#99f6e4">{tc('SL 抓取')}</text>
                  <rect x="226" y="12" width="56" height="14" rx="4" fill="#064e3b" stroke="#34d399" strokeWidth="1.3" />
                  <text x="254" y="22" textAnchor="middle" fontSize="8" fontWeight="900" fill="#a7f3d0">{tc('SR 防禦')}</text>
                  {/* 橫握 Joy-Con 主體 */}
                  <rect x="52" y="30" width="256" height="68" rx="34" fill="#1e293b" stroke="#fb7185" strokeWidth="2" />
                  {/* 左側搖桿 */}
                  <circle cx="114" cy="64" r="15" fill="#0f172a" stroke="#f87171" strokeWidth="2" />
                  <text x="114" y="67" textAnchor="middle" fontSize="8" fontWeight="900" fill="#fca5a5">{tc('搖桿')}</text>
                  <text x="26" y="58" textAnchor="middle" fontSize="8" fontWeight="800" fill="#fca5a5">{tc('移動/跳')}</text>
                  <text x="26" y="69" textAnchor="middle" fontSize="7" fontWeight="700" fill="#94a3b8">{tc('下推穿板')}</text>
                  {/* 中間 - / + 暫停 */}
                  <rect x="171" y="58" width="18" height="10" rx="3" fill="#475569" />
                  <text x="180" y="52" textAnchor="middle" fontSize="7" fontWeight="800" fill="#cbd5e1">{tc('-/+ 暫停')}</text>
                  {/* 右側四鍵（橫握方位） */}
                  <circle cx="246" cy="46" r="6.5" fill="#1e293b" stroke="#cbd5e1" strokeWidth="1.2" />
                  <text x="246" y="49" textAnchor="middle" fontSize="7" fontWeight="900" fill="#fff">{tc('上')}</text>
                  <circle cx="230" cy="62" r="6.5" fill="#1e293b" stroke="#cbd5e1" strokeWidth="1.2" />
                  <text x="230" y="65" textAnchor="middle" fontSize="7" fontWeight="900" fill="#fff">{tc('左')}</text>
                  <circle cx="262" cy="62" r="6.5" fill="#7f1d1d" stroke="#f87171" strokeWidth="1.4" />
                  <text x="262" y="65" textAnchor="middle" fontSize="7" fontWeight="900" fill="#fff">{tc('右')}</text>
                  <circle cx="246" cy="78" r="6.5" fill="#78350f" stroke="#fbbf24" strokeWidth="1.4" />
                  <text x="246" y="81" textAnchor="middle" fontSize="7" fontWeight="900" fill="#fff">{tc('下')}</text>
                  <text x="334" y="48" textAnchor="middle" fontSize="7.5" fontWeight="800" fill="#e2e8f0">{tc('上/左 跳躍')}</text>
                  <text x="334" y="64" textAnchor="middle" fontSize="7.5" fontWeight="800" fill="#fca5a5">{tc('右 普攻')}</text>
                  <text x="334" y="80" textAnchor="middle" fontSize="7.5" fontWeight="800" fill="#fde047">{tc('下 特招/大招')}</text>
                  <text x="180" y="118" textAnchor="middle" fontSize="8" fontWeight="700" fill="#94a3b8">{tc('單支 Joy-Con 支援 2+ 支同機對戰 · 大招就緒時按「下鍵」直接放大招')}</text>
                </svg>
                <div className="text-white/80 text-[11px] sm:text-xs leading-snug">
                  <strong className="text-rose-300">{tc('橫握配置：')}</strong>{tc('SL 抓取 · SR 防禦/閃避（可至「手把配對」按 L+R 自由分配席次）')}
                </div>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-2.5 text-xs [@media(pointer:fine)]:text-xl">
              <div className="rounded-xl bg-white/5 p-3 [@media(pointer:fine)]:p-6 space-y-1.5 [@media(pointer:fine)]:space-y-3 border border-white/5 text-white/85">
                <div className="text-sm [@media(pointer:fine)]:text-2xl font-bold text-amber-300 flex items-center gap-1.5">
                  {tc('進階戰鬥機制')}
                </div>
                <div>• <strong className="text-white">{tc('方向招式：')}</strong>{tc('按住方向（左右／上／下）再按特招，各方向是不同招式（左右＋特招皆為移動突進技）；原地長按特招＝蓄力特招')}</div>
                <div>• <strong className="text-white">{tc('蓄力重擊：')}</strong><span className="text-yellow-300">{tc('僅限地面')}</span>{tc('，普攻＋特招同按，蓄滿可按住待機、放開出招')}</div>
                <div>• <strong className="text-white">{tc('大招：')}</strong>{tc('擊破大招球或集滿後，特招鍵會變成大招鍵（鍵盤↓、手機特招鍵會發光），按下即發動')}</div>
                <div>• <strong className="text-white">{tc('防禦與閃避：')}</strong>{tc('地面防禦＋左右＝翻滾；防禦＋下＝閃避；空中防禦限 1 次')}</div>
                <div>• <strong className="text-white">{tc('抓取：')}</strong>{tc('按抓取鍵抓住近身敵人，抓住後可投擲；防禦中的敵人也能抓破')}</div>
                <div>• <strong className="text-white">{tc('抓邊與空戰：')}</strong>{tc('掉到場外邊緣附近會自動抓邊（按下可放棄）；空中普攻＝360° 迴踢，下＋普攻＝隕石扣殺')}</div>
                <div>• <strong className="text-white">{tc('反射：')}</strong>{tc('反擊型下特招可把子彈以 1.4 倍速度彈回去')}</div>
                <div className="pt-1.5 border-t border-white/10 text-white/80">
                  <strong className="text-yellow-300">{tc('手機操作技巧：')}</strong>{tc('左拇指推到搖桿外緣亮黃標再點特招即可精準打出方向技，右上「全螢幕」鈕可隱藏網址列。')}
                </div>
              </div>
              <div className="rounded-xl bg-white/5 p-3 [@media(pointer:fine)]:p-5 space-y-1.5 border border-cyan-400/20 text-white/85">
                <div className="text-sm [@media(pointer:fine)]:text-2xl font-bold text-cyan-300 flex items-center gap-1.5">
                  {tc('七大元素與 21 種元素反應')}
                </div>
                <div>• <strong className="text-white">{tc('招式附著：')}</strong>{tc('角色不受單一屬性限制！帶「風／水／雷／光／暗／炎／地」的招式命中後，對手身上會飄起對應元素粒子，頭像旁亦會顯示倒數進度環。')}</div>
                <div>• <strong className="text-white">{tc('引爆反應：')}</strong>{tc('對已附著元素的目標使用「不同元素」招式命中，立即引爆 21 種元素反應（同角色擁有不同元素招式時也可自己連段觸發！）。')}</div>
                <div>• <strong className="text-white">{tc('六大反應流派：')}</strong>{tc('增幅爆發（水+炎＝蒸發、光+暗＝湮滅）、範圍爆破（炎+雷＝超載）、擴散連鎖（風+他元素、水+雷＝感電）、結晶護盾（地+他元素替攻方加盾）、控制壓制（地+暗＝石化重墜）、回復續航（水+光＝聖泉補血）。')}</div>
                <div className="text-white/70 text-[11px] sm:text-xs">{tc('完整配方與角色自觸發連段推薦請至「角色圖鑑 → 4. 元素與反應」查看。')}</div>
              </div>
            </div>
          )}
        </div>

        <div className="flex flex-wrap justify-between items-center gap-2 text-[11px] sm:text-xs text-white/50 pt-1 border-t border-white/10 shrink-0">
          <span className="truncate">{tc('快捷鍵：')}<strong className="text-white/80">Esc/P</strong> {tc('暫停 ·')} <strong className="text-white/80">M</strong> {tc('靜音 ·')} <strong className="text-white/80">B</strong> BGM · <strong className="text-white/80">F</strong> {tc('全螢幕')}</span>
          <button onClick={onClose} className="rounded-lg bg-yellow-300 px-4 py-1 font-bold text-black hover:bg-yellow-200 transition-colors shrink-0">
            {t('help.gotIt')}
          </button>
        </div>
      </div>
    </div>
  )
}

type MoveEntry =
  | { kind: 'skill'; key: string; code: string; input: string }
  | { kind: 'static'; code: string; name: string; input: string; damage: string; kb: string; note: string }

function getMoveSections(): { title: string; badge: string; color: string; items: MoveEntry[] }[] {
  const atk = getActionKeyLabel('attack')
  const sk = getActionKeyLabel('skill1')
  const grab = getActionKeyLabel('grab')
  const shd = getActionKeyLabel('shield')
  return [
    {
      title: tc('通常攻擊・強攻擊（Ground & Tilts）'),
      badge: 'A',
      color: '#38bdf8',
      items: [
        { kind: 'skill', key: 'attack', code: tc('弱攻擊'), input: tc('普攻 ({k})', { k: atk }) },
        { kind: 'skill', key: 'attack:side', code: tc('橫強攻'), input: tc('左/右 + 普攻 ({k})', { k: atk }) },
        { kind: 'skill', key: 'attack:up', code: tc('上強攻'), input: tc('上 + 普攻 ({k})', { k: atk }) },
        { kind: 'skill', key: 'attack:down', code: tc('下強攻'), input: tc('下 + 普攻 ({k})', { k: atk }) },
      ],
    },
    {
      title: tc('猛擊（Smash Attacks — 地面高擊飛終結技）'),
      badge: 'SMASH',
      color: '#f97316',
      items: [
        { kind: 'skill', key: 'smash', code: tc('橫猛擊'), input: tc('地面 左/右 + 普攻({k})+特招({s})', { k: atk, s: sk }) },
        { kind: 'skill', key: 'smash:up', code: tc('上猛擊'), input: tc('地面 上 + 普攻({k})+特招({s})', { k: atk, s: sk }) },
        { kind: 'skill', key: 'smash:down', code: tc('下猛擊'), input: tc('地面 下 + 普攻({k})+特招({s})', { k: atk, s: sk }) },
      ],
    },
    {
      title: tc('空中攻擊（Aerials — 空中限定）'),
      badge: 'AIR',
      color: '#22d3ee',
      items: [
        { kind: 'static', code: 'N-Air', name: tc('空中旋轉迴踢'), input: tc('空中無方向 + 普攻 ({k})', { k: atk }), damage: tc('8%+'), kb: tc('7+8× (360°)'), note: tc('全方位空中踢擊，快速打斷貼身追擊') },
        { kind: 'static', code: 'D-Air', name: tc('空中下擊・隕石扣殺'), input: tc('空中下 + 普攻 ({k})', { k: atk }), damage: tc('10%+'), kb: tc('10+12× (↓)'), note: tc('隕石扣殺！命中空中敵人垂直砸落場外') },
      ],
    },
    {
      title: tc('必殺技（Specials）'),
      badge: 'B',
      color: '#a855f7',
      items: [
        { kind: 'skill', key: 'skill1', code: tc('NB 通常必殺'), input: tc('特招 ({k})', { k: sk }) },
        { kind: 'skill', key: 'skill1:side', code: tc('橫B 橫必殺'), input: tc('左/右 + 特招 ({k})', { k: sk }) },
        { kind: 'skill', key: 'skill1:up', code: tc('上B 回場必殺'), input: tc('上 + 特招 ({k})', { k: sk }) },
        { kind: 'skill', key: 'skill1:down', code: tc('下B 下必殺'), input: tc('下 + 特招 ({k})', { k: sk }) },
        { kind: 'skill', key: 'skill2', code: tc('蓄力特招'), input: tc('原地長按特招 ({k}，約0.45秒)', { k: sk }) },
      ],
    },
    {
      title: tc('最終絕招與基礎行動（Final Smash & Core）'),
      badge: 'FS',
      color: '#eab308',
      items: [
        { kind: 'skill', key: 'ult', code: tc('最終絕招'), input: tc('打破大招球後按特招 ({k})', { k: sk }) },
        { kind: 'static', code: 'GRAB', name: tc('抓取 / 投擲'), input: tc('靠近按抓取 ({k})', { k: grab }), damage: tc('投技'), kb: tc('依方向'), note: tc('破除防禦！抓到後可依方向鍵往左/右/上/下投擲') },
        { kind: 'static', code: 'SHIELD', name: tc('護盾 / 完美防禦'), input: tc('按住防禦 ({k})', { k: shd }), damage: tc('減傷'), kb: tc('無敵'), note: tc('舉盾防禦攻擊；受擊瞬間舉盾觸發完美防禦') },
      ],
    },
  ]
}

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

function CharGuideModal({ initialChar, direct = false, onClose }: { initialChar: CharacterId; direct?: boolean; onClose: () => void }) {
  const t = useT()
  const [selectedCid, setSelectedCid] = useState<CharacterId | null>(direct ? initialChar : null)
  const [showAllList, setShowAllList] = useState(!direct)
  const [page, setPage] = useState(0)
  const [elemFilter, setElemFilter] = useState<'all' | 'self' | Element>('all')
  const [search, setSearch] = useState('')
  const [roleFilter, setRoleFilter] = useState<'all' | 'match' | 'duel' | 'group' | 'balance'>('all')
  const GUIDE_PAGES = [t('guide.tab0'), t('guide.tab1'), t('guide.tab2'), t('guide.tab3')]
  const goPage = (n: number) => { setPage(Math.max(0, Math.min(GUIDE_PAGES.length - 1, n))); sfx('ui') }
  useEffect(() => { setPage(0); setElemFilter('all') }, [selectedCid])
  const stepChar = (delta: number) => {
    setSelectedCid((cur) => {
      const base = cur ?? initialChar
      const idx = CHARACTER_IDS.indexOf(base)
      return CHARACTER_IDS[(idx + delta + CHARACTER_IDS.length) % CHARACTER_IDS.length]
    })
    sfx('ui')
  }
  const goBack = () => { if (selectedCid && showAllList) setSelectedCid(null); else onClose() }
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
        if (selectedCid && showAllList) setSelectedCid(null)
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
  }, [onClose, selectedCid, showAllList, page])

  const q = search.trim().toLowerCase()
  const visibleIds = CHARACTER_IDS.filter((id) => {
    if (roleFilter === 'match' && !inMatch[id]) return false
    if (roleFilter === 'duel' && !DUEL_FIGHTER_IDS.has(id)) return false
    if (roleFilter === 'group' && !GROUP_FIGHTER_IDS.has(id)) return false
    if (roleFilter === 'balance' && (DUEL_FIGHTER_IDS.has(id) || GROUP_FIGHTER_IDS.has(id))) return false
    if (!q) return true
    const ch = CHARACTERS[id]
    const sr = seriesOf(id)?.name ?? ''
    return ch.name.toLowerCase().includes(q) || charFullName(id).toLowerCase().includes(q) || SHORT_NAMES[id].toLowerCase().includes(q) || id.includes(q) || sr.toLowerCase().includes(q) || tc(sr).toLowerCase().includes(q)
  })

  const cid = selectedCid ?? initialChar
  const c = CHARACTERS[cid]
  const g = c.guide
  const mechDef = getMechanicDef(cid)
  const srInfo = seriesOf(cid)
  const statBars = [
    { label: t('guide.statAtk'), raw: c.damageMult ?? 1, fmt: `${Math.round((c.damageMult ?? 1) * 100)}%`, pct: Math.min(100, Math.round(((c.damageMult ?? 1) / 1.45) * 100)), color: '#fb7185' },
    { label: t('guide.statSpd'), raw: c.speedMult ?? 1, fmt: `${Math.round((c.speedMult ?? 1) * 100)}%`, pct: Math.min(100, Math.round(((c.speedMult ?? 1) / 1.4) * 100)), color: '#38bdf8' },
    { label: t('guide.statWgt'), raw: c.weightMult ?? 1, fmt: `${Math.round((c.weightMult ?? 1) * 100)}%`, pct: Math.min(100, Math.round(((c.weightMult ?? 1) / 1.5) * 100)), color: '#fbbf24' },
    { label: t('guide.statJmp'), raw: c.extraJumps ?? 0, fmt: t('guide.jumpsN', { n: 2 + (c.extraJumps ?? 0) }), pct: Math.min(100, Math.round(((2 + (c.extraJumps ?? 0)) / 7) * 100)), color: '#4ade80' },
  ]
  const moveElements = getCharacterMoveElements(c.loadout, getSkill)
  const selfCombos = findSelfReactionCombos(c.loadout, getSkill)
  const moveNamesByElement = (() => {
    const map = Object.fromEntries(ALL_ELEMENTS.map((el) => [el, [] as string[]])) as Record<Element, string[]>
    let physCount = 0
    for (const skId of Object.values(c.loadout)) {
      const sk = getSkill(skId)
      if (!sk) continue
      const el = resolveSkillElement(sk)
      const shortTitle = tc(sk.name).replace(/[（(].+[）)]\s*$/, '')
      if (el) {
        if (!map[el].includes(shortTitle)) map[el].push(shortTitle)
      } else {
        physCount++
      }
    }
    return { map, physCount }
  })()

  const renderDetailCard = () => (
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
            title={tc('切換至上一位角色（← / A）')}
          >
            {t('guide.prevChar')}
          </button>
          <button
            type="button"
            onClick={() => stepChar(1)}
            className="rounded-lg border border-white/15 bg-white/10 px-3.5 py-1.5 text-sm font-black hover:bg-white/20 transition"
            title={tc('切換至下一位角色（→ / D）')}
          >
            {t('guide.nextChar')}
          </button>
          <span className="hidden sm:inline text-sm text-white/55 ml-1">{t('guide.switchHint')}</span>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              if (showAllList) setSelectedCid(null)
              else { sfx('ui'); setShowAllList(true); setSelectedCid(null) }
            }}
            className="rounded-lg bg-white/10 px-4 py-1.5 text-sm font-bold hover:bg-white/20"
          >
            {t('guide.backList')}
          </button>
          {!showAllList && (
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-white/20 bg-white/10 px-4 py-1.5 text-sm font-bold hover:bg-white/20"
            >
              {t('guide.close')}
            </button>
          )}
        </div>
      </div>

      <div className="flex items-center gap-2">
        {GUIDE_PAGES.map((pt, i) => (
          <button
            key={pt}
            type="button"
            onClick={() => goPage(i)}
            className={`rounded-lg px-4 py-1.5 text-sm font-black transition ${page === i ? 'bg-yellow-300 text-black' : 'bg-white/10 text-white/75 hover:bg-white/20'}`}
          >
            {i + 1}. {pt}
          </button>
        ))}
        <span className="ml-auto hidden text-sm text-white/60 sm:inline">{t('guide.pageHint')}</span>
      </div>
      <div className="flex-1 space-y-3 overflow-y-auto pr-1">
        {/* 角色概述與數值體質＋必學技巧 */}
        {page === 0 && <div className="rounded-xl border border-white/15 bg-black/60 p-4 sm:p-5 flex flex-col sm:flex-row gap-5 items-start">
                  <div className="h-28 w-28 shrink-0 overflow-hidden rounded-2xl border-2 border-white/25 bg-black shadow-xl">
                    <CharacterPortrait id={cid} className="h-full w-full" />
                  </div>
                  <div className="flex-1 space-y-3 min-w-0">
                    <div className="flex flex-wrap items-baseline gap-2.5">
                      <span className="text-3xl sm:text-4xl font-black tracking-tight" style={{ color: c.color }}>{charFullName(cid)}</span>
                      {srInfo && (
                        <span className="rounded-lg border border-white/15 bg-white/10 px-2.5 py-0.5 text-xs font-black text-white/90">
                          {srInfo.icon} {tc(srInfo.name)}
                        </span>
                      )}
                      <span className="rounded-lg border border-amber-300/30 bg-amber-400/10 px-2.5 py-0.5 text-xs font-bold text-amber-200">
                        {t('guide.homeStage', { name: tc(resolveStage(cid).theme.name) })}
                      </span>
                      {GROUP_FIGHTER_IDS.has(cid) ? (
                        <span className="rounded-lg bg-purple-500/20 border border-purple-400/40 px-2.5 py-0.5 text-xs font-black text-purple-200">
                          {t('guide.roleGroup')}
                        </span>
                      ) : DUEL_FIGHTER_IDS.has(cid) ? (
                        <span className="rounded-lg bg-rose-500/20 border border-rose-400/40 px-2.5 py-0.5 text-xs font-black text-rose-200">
                          {t('guide.roleDuel')}
                        </span>
                      ) : (
                        <span className="rounded-lg bg-sky-500/20 border border-sky-400/40 px-2.5 py-0.5 text-xs font-black text-sky-200">
                          {t('guide.roleBalance')}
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
                    {/* 招式元素構成（角色不綁死單一屬性，各招式可帶不同元素或純物理） */}
                    <div className="flex flex-wrap items-center gap-1.5 rounded-xl border border-white/10 bg-black/50 px-3 py-2 text-xs">
                      <span className="font-black text-white/75 shrink-0">{tc('招式元素：')}</span>
                      {moveElements.map((el) => {
                        const ei = ELEMENT_INFO[el]
                        return (
                          <span
                            key={el}
                            className="inline-flex items-center gap-1 rounded-md border px-2 py-0.5 font-black"
                            style={{ color: ei.color, borderColor: `${ei.color}66`, backgroundColor: `${ei.bg}cc` }}
                          >
                            <span>{ei.icon}</span>
                            <span>{tc(ei.label)}</span>
                          </span>
                        )
                      })}
                      {moveNamesByElement.physCount > 0 && (
                        <span className="inline-flex items-center gap-1 rounded-md border border-slate-400/35 bg-slate-800/70 px-2 py-0.5 font-bold text-slate-200">
                          ⚔️ {tc('物理／無屬性')}
                        </span>
                      )}
                      <button
                        type="button"
                        onClick={() => goPage(3)}
                        className="ml-auto rounded-md border border-yellow-300/40 bg-yellow-300/15 px-2.5 py-0.5 font-black text-yellow-200 hover:bg-yellow-300/25 transition"
                      >
                        {tc('查看 21 種元素反應 →')}
                      </button>
                    </div>
                    {c.trait && <div className="text-base sm:text-lg font-black text-yellow-300">{guideTc(c.id, 'trait', c.trait)}</div>}
                    {mechDef ? (
                      <div className="rounded-xl border px-3.5 py-2.5 text-sm sm:text-base space-y-1" style={{ borderColor: `${mechDef.color}55`, backgroundColor: `${mechDef.color}18` }}>
                        <div className="font-black text-base sm:text-lg flex flex-wrap items-center gap-2" style={{ color: mechDef.color }}>
                          <span>{tc('專屬充能條：{label}', { label: tc(mechDef.label) })}</span>
                          <span className="text-xs sm:text-sm text-white/65 font-bold">（{c.id === 'hakuri' ? tc('藏・亞空間抽取條') : tc(MECHANIC_GUIDE[mechDef.kind].title)}）</span>
                        </div>
                        <div className="text-white/90 leading-relaxed">{c.id === 'hakuri' ? tc('攻擊命中或被打中時累積；集滿 100% 就會自動從亞空間抽一件東西出來使用：平常抽到炸彈、刀劍、煙幕、飛刀，約 40% 機率中大獎——抽到妖刀（淵天／刳雲／勾罪／飛宗／酌搖的能力），威力 ×1.35！') : tc(MECHANIC_GUIDE[mechDef.kind].desc)}</div>
                      </div>
                    ) : (
                      <div className="rounded-xl border border-emerald-400/35 bg-emerald-400/10 px-3.5 py-2.5 text-sm sm:text-base space-y-1">
                        <div className="font-black text-base sm:text-lg text-emerald-300">{tc('純粹強化型鬥士（無充能條限制）')}</div>
                        <div className="text-white/90 leading-relaxed">{tc('不需依賴充能條，常駐享有 威力、擊飛、判定範圍與技能冷卻 的基礎強度補正！')}</div>
                      </div>
                    )}
                    {g && (
                      <>
                        <p className="text-sm text-white/90 leading-relaxed">{guideTc(c.id, 'summary', g.summary)}</p>
                        <div className="space-y-1 rounded-xl border border-white/10 bg-black/40 p-3">
                          {g.steps.map((s, i) => (
                            <div key={i} className="text-[13px] leading-relaxed text-white/85 flex gap-2">
                              <span className="font-black text-cyan-300 shrink-0">{i + 1}.</span>
                              <span>{guideTc(c.id, 'step' + i, s)}</span>
                            </div>
                          ))}
                        </div>
                        <div className="mt-1 rounded-xl bg-amber-400/15 border border-amber-300/35 px-3.5 py-2 text-[13px] text-amber-200 font-bold">
                          {tc('推薦連段：')}{guideTc(c.id, 'combo', g.combo)}
                        </div>
                      </>
                    )}
                  </div>
                </div>}

                {page === 1 && <SmashSpecials c={c} Diagram={MoveDiagram} />}
                {page === 1 && hasFormGuide(cid) && <FormGuide cid={cid} />}

                {/* 完整招式表（大亂鬥分類排版，完整顯示戰術標籤與招式說明） */}
                {page === 2 && <div className="space-y-2.5">
                  {getMoveSections().map((sec) => {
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
                      return card(item.key, dKind, item.code, tc(sk.name).replace(/[（(].+[）)]\s*$/, ''), item.input, d || tc('近身揮出攻擊。'), extractSkillTags(sk, item.key))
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
                {/* 第 4 頁：7 大元素屬性歸屬與 21 種雙元素反應表 */}
                {page === 3 && (
                  <div className="space-y-4">
                    {/* 三步驟戰鬥反應圖解條 */}
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                      {[
                        { step: '1', title: '元素招式命中', desc: '使用帶「風水雷光暗炎地」的招式擊中對手，角色身上將飄起發光粒子', col: '#38bdf8' },
                        { step: '2', title: '觀察頭像附著環', desc: '敵方頭像會圍繞剩餘時間進度環與右下角屬性徽章（持續約 4.8 秒）', col: '#facc15' },
                        { step: '3', title: '異元素引爆反應', desc: '趁附著期間用另一種元素命中，立即觸發蒸發、超載、擴散等 21 種反應！', col: '#fb7185' },
                      ].map((item) => (
                        <div key={item.step} className="rounded-xl border border-white/15 bg-black/65 p-2.5 flex items-start gap-2.5">
                          <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-black text-black" style={{ backgroundColor: item.col }}>
                            {item.step}
                          </span>
                          <div className="min-w-0">
                            <div className="text-xs sm:text-sm font-black" style={{ color: item.col }}>{tc(item.title)}</div>
                            <div className="text-[11px] leading-snug text-white/75 mt-0.5">{tc(item.desc)}</div>
                          </div>
                        </div>
                      ))}
                    </div>

                    {/* 本角色自觸發元素連段推薦 */}
                    {selfCombos.length > 0 ? (
                      <div className="rounded-xl border border-yellow-300/40 bg-yellow-400/10 p-3 space-y-2">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="rounded bg-yellow-300 px-2 py-0.5 text-[11px] font-black text-black">★ {tc('本角色推薦自觸發連段')}</span>
                          <span className="text-xs font-bold text-yellow-100/80">{tc('先用第一招附著元素，再接續第二招即可自己打出強力反應！')}</span>
                        </div>
                        <div className="grid grid-cols-1 md:grid-cols-3 gap-2">
                          {selfCombos.map((cb) => {
                            const ea = ELEMENT_INFO[cb.elemA]
                            const eb = ELEMENT_INFO[cb.elemB]
                            return (
                              <div key={cb.reaction.id} className="rounded-lg border border-white/15 bg-black/70 px-2.5 py-2 space-y-1">
                                <div className="flex flex-wrap items-center gap-1 text-[11px] font-bold text-white">
                                  <span style={{ color: ea.color }}>{ea.icon}{tc(cb.moveA)}</span>
                                  <span className="text-white/50">→</span>
                                  <span style={{ color: eb.color }}>{eb.icon}{tc(cb.moveB)}</span>
                                </div>
                                <div className="flex items-center justify-between gap-1.5">
                                  <span className="text-xs font-black" style={{ color: cb.reaction.color }}>＝ {tc(cb.reaction.name)}</span>
                                  <span className="text-[10px] font-black text-yellow-200">{tc(cb.reaction.shortEffect)}</span>
                                </div>
                              </div>
                            )
                          })}
                        </div>
                      </div>
                    ) : (
                      <div className="rounded-xl border border-white/15 bg-white/5 px-3 py-2 text-xs text-white/75">
                        {moveElements.length === 1
                          ? tc('本角色目前為單一元素（{e}），推薦在隊戰搭配其他屬性的隊友或趁對手被附著後出招引爆反應！', { e: tc(ELEMENT_INFO[moveElements[0]].label) })
                          : tc('本角色主要為純物理招式（無元素），不會覆蓋對手身上既有附著，可專心破冰或收頭輸出！')}
                      </div>
                    )}

                    <div className="space-y-2">
                      <div className="flex items-center gap-2 border-b border-white/10 pb-1">
                        <span className="rounded bg-cyan-400/20 px-2 py-0.5 text-xs font-black text-cyan-300">7 ELEMENTS</span>
                        <span className="text-sm font-black text-white/90">{tc('七大元素與本角色擁有該屬性的招式')}</span>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
                        {ALL_ELEMENTS.map((el) => {
                          const ei = ELEMENT_INFO[el]
                          const myMoves = moveNamesByElement.map[el]
                          const has = myMoves.length > 0
                          return (
                            <div
                              key={el}
                              className={`rounded-xl border p-2.5 space-y-1.5 ${has ? 'bg-black/75' : 'bg-black/40 opacity-75'}`}
                              style={{ borderColor: has ? `${ei.color}88` : 'rgba(255,255,255,0.12)' }}
                            >
                              <div className="flex items-center justify-between gap-1.5">
                                <span className="inline-flex items-center gap-1 font-black text-sm" style={{ color: ei.color }}>
                                  <span>{ei.icon}</span>
                                  <span>{tc(`${ei.label}元素`)}</span>
                                </span>
                                {has && (
                                  <span className="rounded-full px-1.5 py-0.5 text-[10px] font-black text-black" style={{ backgroundColor: ei.color }}>
                                    {myMoves.length} {tc('招')}
                                  </span>
                                )}
                              </div>
                              <div className="text-[11px] leading-snug text-white/75">{tc(ei.desc)}</div>
                              {has ? (
                                <div className="flex flex-wrap gap-1 pt-0.5">
                                  {myMoves.slice(0, 5).map((mv) => (
                                    <span key={mv} className="rounded border border-white/15 bg-white/10 px-1.5 py-0.5 text-[10px] font-bold text-white/95">
                                      {mv}
                                    </span>
                                  ))}
                                </div>
                              ) : (
                                <div className="text-[10px] font-semibold text-white/45">{tc('本角色目前沒有此元素招式（可搭配隊友觸發）')}</div>
                              )}
                            </div>
                          )
                        })}
                      </div>
                    </div>

                    <div className="space-y-2">
                      <div className="flex flex-wrap items-center gap-2 border-b border-white/10 pb-1.5">
                        <span className="rounded bg-rose-400/20 px-2 py-0.5 text-xs font-black text-rose-300">21 REACTIONS</span>
                        <span className="text-sm font-black text-white/90">{tc('全 21 種雙元素碰撞反應一覽')}</span>
                        <div className="flex flex-wrap items-center gap-1 ml-auto">
                          <button
                            type="button"
                            onClick={() => { sfx('ui'); setElemFilter('all') }}
                            className={`rounded-full border px-2 py-0.5 text-[10px] font-black transition ${elemFilter === 'all' ? 'border-yellow-300 bg-yellow-300 text-black' : 'border-white/15 bg-white/5 text-white/75 hover:bg-white/15'}`}
                          >
                            {tc('全部')} (21)
                          </button>
                          {moveElements.length >= 2 && (
                            <button
                              type="button"
                              onClick={() => { sfx('ui'); setElemFilter('self') }}
                              className={`rounded-full border px-2 py-0.5 text-[10px] font-black transition ${elemFilter === 'self' ? 'border-yellow-300 bg-yellow-300 text-black' : 'border-yellow-300/35 bg-yellow-300/10 text-yellow-200 hover:bg-yellow-300/20'}`}
                            >
                              ★ {tc('可自觸發')}
                            </button>
                          )}
                          {ALL_ELEMENTS.map((el) => {
                            const ei = ELEMENT_INFO[el]
                            const active = elemFilter === el
                            return (
                              <button
                                key={el}
                                type="button"
                                onClick={() => { sfx('ui'); setElemFilter(el) }}
                                className="rounded-full border px-2 py-0.5 text-[10px] font-black transition"
                                style={active
                                  ? { backgroundColor: ei.color, color: '#000', borderColor: ei.color }
                                  : { backgroundColor: `${ei.bg}88`, color: ei.color, borderColor: `${ei.color}44` }
                                }
                              >
                                {ei.icon}{tc(ei.label)}
                              </button>
                            )
                          })}
                        </div>
                      </div>
                      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2">
                        {[...ELEMENT_REACTIONS_LIST]
                          .filter(({ a, b }) => {
                            if (elemFilter === 'all') return true
                            if (elemFilter === 'self') return moveElements.includes(a) && moveElements.includes(b)
                            return a === elemFilter || b === elemFilter
                          })
                          .sort((x, y) => {
                            const sx = Number(moveElements.includes(x.a) && moveElements.includes(x.b))
                            const sy = Number(moveElements.includes(y.a) && moveElements.includes(y.b))
                            return sy - sx
                          })
                          .map(({ a, b, def }) => {
                            const ea = ELEMENT_INFO[a]
                            const eb = ELEMENT_INFO[b]
                            const cat = REACTION_CATEGORY_INFO[def.category]
                            const selfCombo = moveElements.includes(a) && moveElements.includes(b)
                            const partnerCombo = !selfCombo && (moveElements.includes(a) || moveElements.includes(b))
                            return (
                              <div
                                key={def.id}
                                className={`rounded-xl border p-2.5 space-y-1 ${selfCombo ? 'bg-white/10' : 'bg-black/55'}`}
                                style={{ borderColor: selfCombo ? def.color : `${def.color}44` }}
                              >
                                <div className="flex flex-wrap items-center gap-1.5">
                                  <span className="rounded px-1.5 py-0.5 text-[11px] font-black" style={{ color: ea.color, backgroundColor: `${ea.bg}cc` }}>
                                    {ea.icon}{tc(ea.label)}
                                  </span>
                                  <span className="text-white/50 font-black">+</span>
                                  <span className="rounded px-1.5 py-0.5 text-[11px] font-black" style={{ color: eb.color, backgroundColor: `${eb.bg}cc` }}>
                                    {eb.icon}{tc(eb.label)}
                                  </span>
                                  <span className="text-white/50 font-black">→</span>
                                  <span className="font-black text-sm" style={{ color: def.color }}>{tc(def.name)}</span>
                                  <span className="rounded px-1.5 py-0.5 text-[9px] font-black border" style={{ color: cat.color, borderColor: `${cat.color}55`, backgroundColor: `${cat.color}18` }}>
                                    {tc(cat.label)}
                                  </span>
                                  {selfCombo ? (
                                    <span className="ml-auto rounded-full bg-yellow-300 px-1.5 py-0.5 text-[9px] font-black text-black">
                                      ★ {tc('可自觸發')}
                                    </span>
                                  ) : partnerCombo ? (
                                    <span className="ml-auto rounded-full bg-white/15 px-1.5 py-0.5 text-[9px] font-bold text-white/80">
                                      {tc('可銜接')}
                                    </span>
                                  ) : null}
                                </div>
                                <div className="text-[11px] font-black text-amber-200">{tc(def.shortEffect)}</div>
                                <div className="text-[11px] leading-snug text-white/75">{tc(def.desc)}</div>
                              </div>
                            )
                          })}
                      </div>
                    </div>
                  </div>
                )}
      </div>
    </div>
  )

  if (selectedCid && !showAllList) {
    return (
      <div
        className="ui-fade pointer-events-auto absolute inset-0 z-50 flex items-center justify-center bg-black/85 backdrop-blur-sm p-4"
        onClick={onClose}
      >
        {renderDetailCard()}
      </div>
    )
  }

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
            <span>{t('guide.title')}</span>
            <span className="rounded-full border border-white/15 bg-white/5 px-2 py-0.5 text-[11px] font-bold text-white/70">
              {visibleIds.length} / {CHARACTER_IDS.length}
            </span>
          </div>
          <button onClick={onClose} className="rounded-xl border border-white/20 bg-white/10 px-3 py-1 text-xs font-bold hover:bg-white/20">
            {t('guide.close')}
          </button>
        </div>

        {/* 搜尋與定位篩選列 */}
        <div className="flex flex-wrap items-center gap-2">
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t('guide.search')}
            className="min-w-[12rem] flex-1 rounded-xl border border-white/20 bg-black/60 px-3 py-1.5 text-xs font-bold text-white placeholder-white/40 focus:border-yellow-300 focus:outline-none"
          />
          {([
            ['all', t('guide.filter.all')],
            ['match', t('guide.filter.match')],
            ['duel', t('guide.filter.duel')],
            ['group', t('guide.filter.group')],
            ['balance', t('guide.filter.balance')],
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
                  title={charFullName(id)}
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
                    <span className="block truncate text-[11px] font-black tracking-tight text-white drop-shadow">{charDisplayName(id)}</span>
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
            {renderDetailCard()}
          </div>
        )}
      </div>
    </div>
  )
}

const NAME_STROKE = {
  textShadow: '-1.5px -1.5px 0 #000, 1.5px -1.5px 0 #000, -1.5px 1.5px 0 #000, 1.5px 1.5px 0 #000, 0 2px 4px #000',
}

/** 偵測是否為手機窄／矮觸控裝置（平板 shortSide >= 700 與電腦版維持完整角色格） */
function useIsPhone(): boolean {
  const calc = () => {
    if (typeof window === 'undefined') return false
    const coarse = window.matchMedia?.('(pointer: coarse)').matches ?? false
    const shortSide = Math.min(window.innerWidth, window.innerHeight)
    return (coarse && shortSide < 700) || shortSide < 540
  }
  const [phone, setPhone] = useState(calc)
  useEffect(() => {
    if (typeof window === 'undefined') return
    const update = () => setPhone(calc())
    const mq = window.matchMedia?.('(pointer: coarse)')
    window.addEventListener('resize', update)
    mq?.addEventListener?.('change', update)
    return () => {
      window.removeEventListener('resize', update)
      mq?.removeEventListener?.('change', update)
    }
  }, [])
  return phone
}

function Menu({ onGuide, guideOpen, onStepChange }: { onGuide: (c: CharacterId, direct?: boolean) => void; guideOpen: boolean; onStepChange?: () => void }) {
  const isPhone = useIsPhone()
  const [showRosterModal, setShowRosterModal] = useState(false)
  const [step, setStepRaw] = useState<'stage' | 'char'>('stage')
  // 房客不能自己切換步驟：房主選好地圖進選角之後，全部人才一起進去（見下面的同步 effect）
  const setStep = (v: 'stage' | 'char') => { if (useNetStore.getState().role === 'guest') return; setStepRaw(v) }
  const lobbyStep = useNetStore((s) => s.lobbyStep)
  const t = useT()
  const lang = useLangStore((s) => s.lang)
  const setLang = useLangStore((s) => s.setLang)
  const [joinHint, setJoinHint] = useState('')
  const quality = useQualityStore((s) => s.level)
  const rumbleOn = useRumbleStore((s) => s.on)
  const setRumbleOn = useRumbleStore((s) => s.setOn)
  const setQuality = useQualityStore((s) => s.setLevel)
  const [rosterQuery, setRosterQuery] = useState('')
  const firstStepRef = useRef(true)
  useEffect(() => {
    if (firstStepRef.current) { firstStepRef.current = false; return }
    onStepChange?.()
  }, [step])
  const [wizard, setWizard] = useState<FighterId | null>(null)
  const [showAssign, setShowAssign] = useState(false)
  const [confirmLeaveRoom, setConfirmLeaveRoom] = useState(false)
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
  useEffect(() => { setConfirmLeaveRoom(false) }, [roomCode, wizard, showAssign])
  useEffect(() => {
    if (!confirmLeaveRoom) return
    const tm = setTimeout(() => setConfirmLeaveRoom(false), 3500)
    return () => clearTimeout(tm)
  }, [confirmLeaveRoom])
  useEffect(() => { // 房客：跟著房主的步驟；房主：把目前步驟廣播給大家
    if (netRole === 'guest') setStepRaw(lobbyStep)
    else if (netRole === 'host') { useNetStore.getState().setNet({ lobbyStep: step }); broadcastLobby() }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [netRole, lobbyStep, step])
  const mySlot = useNetStore((s) => s.mySlot)
  const mySlots = useNetStore((s) => s.mySlots)
  const guests = useNetStore((s) => s.guests)
  const netProfiles = useNetStore((s) => s.profiles)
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
  const timeoutSDEnabled = useGameStore((s) => s.timeoutSDEnabled)
  const setTimeoutSDEnabled = useGameStore((s) => s.setTimeoutSDEnabled)
  const ballMode = useGameStore((s) => s.ballMode)
  const [showSettings, setShowSettings] = useState(false)
  const [showRules, setShowRules] = useState(false)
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
  // 新手把連上就自動變成下一個玩家（鍵盤＝P1，手把從 P2 開始）：補足人數並把該位置設為玩家；線上模式也同步回報本機手把數（伺服器嚴格上限 8 人）
  useEffect(() => {
    let lastSyncedNetPads = -1
    const check = () => {
      const n = connectedPadCount()
      const ns = useNetStore.getState()
      if (ns.role !== 'offline' && ns.roomCode) {
        const ma = getManualAssign()
        const padN = ma ? Object.keys(ma).length : n
        const wantLocal = Math.max(1, Math.min(8, padN || 1))
        if (wantLocal !== lastSyncedNetPads) {
          lastSyncedNetPads = wantLocal
          syncLocalPadCount(wantLocal)
        }
        return
      }
      lastSyncedNetPads = -1
      if (getManualAssign() || n <= padAssigned) { padAssigned = n; return }
      const st = useGameStore.getState()
      const activeIdsNow = ALL_FIGHTER_IDS.slice(0, st.playerCount)
      if (activeIdsNow.every((id) => st.manualCpu[id])) { padAssigned = n; return }
      const off = padSlotOffset()
      const need = Math.min(8, Math.max(2, n + off))
      if (st.playerCount < need) st.setPlayerCount(need)
      for (let k = padAssigned; k < n; k++) {
        const id = ALL_FIGHTER_IDS[k + off]
        const cur = useGameStore.getState()
        if (id && cur.cpu[id] > 0 && !cur.manualCpu[id]) st.setCpu(id, 0)
      }
      padAssigned = n
    }
    check()
    const t = setInterval(check, 500)
    return () => clearInterval(t)
  }, [netRole, roomCode])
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
  const guestOwnedSlots: FighterId[] = mySlots.length ? mySlots : [mySlot ?? 'p2']
  const canEditSlot = (id: FighterId) =>
    netRole === 'offline' ? true : netRole === 'guest' ? guestOwnedSlots.includes(id) : !guests.includes(id)
  const safePicker: FighterId =
    netRole === 'guest'
      ? (guestOwnedSlots.includes(activePicker) ? activePicker : guestOwnedSlots[0])
      : activeIds.includes(activePicker) && canEditSlot(activePicker)
        ? activePicker
        : 'p1'
  // 鎖定制：點選角色＝確定，要改得先按返回；所有需要選角的人都確定後才能開始
  // 房客自己裝置的席次（mySlots，支援 2+ 手把）永遠必須能鎖定並送出 ready，不受殘留 cpuMap 狀態影響
  const lockIds = netRole === 'guest'
    ? guestOwnedSlots.filter((id) => activeIds.includes(id))
    : activeIds.filter((id) => canEditSlot(id) && !(cpuMap[id] > 0))
  const readyMap = useNetStore((s) => s.readyMap)
  // 房主要等「人類房客」也都確定角色才能開始；若該格已被設為電腦（cpuMap[id] > 0），則視為已準備不再卡住等待！
  const guestIds = netRole === 'host' ? activeIds.filter((id) => guests.includes(id) && !(cpuMap[id] > 0)) : []
  const guestReadyN = guestIds.filter((id) => readyMap[id]).length
  const allReady = lockIds.every((id) => ready[id]) && guestIds.every((id) => readyMap[id])
  const allSameTeam = teamMode && !randomTeams && new Set(activeIds.map((id) => teams[id] ?? 0)).size < 2
  const slotColor = (pid: FighterId) => (teamMode ? TEAM_META[(teams[pid] ?? 0) % TEAM_META.length].color : PLAYER_COLORS[pid])
  const readyCount = lockIds.filter((id) => ready[id]).length + guestReadyN
  const readyTotal = lockIds.length + guestIds.length
  // 返回：先取消這位玩家自己的確定；他沒確定的話就取消「最近一個確定的人」；沒人確定時才回上一步
  const unlock = (id: FighterId) => {
    const target = ready[id] ? id : [...lockOrder.current].reverse().find((x) => ready[x])
    if (!target) return false
    lockOrder.current = lockOrder.current.filter((x) => x !== target)
    setReady((r) => ({ ...r, [target]: false }))
    sfx('ui')
    return true
  }
  const guestOwnedKey = guestOwnedSlots.join(',')
  useEffect(() => {
    if (netRole === 'offline') return
    if (netRole === 'guest') {
      for (const id of guestOwnedSlots) sendReady(id, !!ready[id])
    } else {
      for (const id of lockIds) if (!!useNetStore.getState().readyMap[id] !== !!ready[id]) sendReady(id, !!ready[id])
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, netRole, guestOwnedKey])
  const startMatchNow = () => { if (netRole === 'guest' || !allReady || allSameTeam) return; clearEntities(); clearFeathers(); useGameStore.getState().startMatch(); resetSimStage(); broadcastStart() }
  const openRosterFor = (id: FighterId) => {
    if (!canEditSlot(id)) return
    setActivePicker(id)
    sfx('ui')
    setShowRosterModal(true)
  }
  useEffect(() => {
    if (step !== 'char' || !isPhone) setShowRosterModal(false)
  }, [step, isPhone])
  const confirmChar = () => {
    if (lockIds.includes(safePicker) && !ready[safePicker]) { setReady((r) => ({ ...r, [safePicker]: true })); lockOrder.current.push(safePicker); sfx('select') }
    else startMatchNow()
  }
  const currentStage = resolveStage(stageId)
  const randomStageNow = useGameStore((s) => s.randomStage)
  const charBtnRefs = useRef<Partial<Record<CharacterId | 'random', HTMLButtonElement>>>({})

  // 只在「自己這一格選的角色」改變時才捲過去；別的玩家（連線）換角色不會牽動我的捲動位置
  const myPickKey: CharacterId | 'random' = randomSlots[safePicker] ? 'random' : selection[safePicker]
  useEffect(() => {
    if (step !== 'char' || (isPhone && !showRosterModal)) return
    charBtnRefs.current[myPickKey]?.scrollIntoView({ block: 'nearest', behavior: 'smooth' })
  }, [step, safePicker, myPickKey, isPhone, showRosterModal])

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
          if (netRole === 'guest') sendPick(value as CharacterId, false, target)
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
    (id) => { if (showRosterModal) { setShowRosterModal(false); sfx('ui') } else if (showSettings) setShowSettings(false); else if (showRules) setShowRules(false); else if (step === 'char') { if (!unlock(id)) setStep('stage') } },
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
        if (showRosterModal) { e.preventDefault(); setShowRosterModal(false); sfx('ui') }
        else if (step === 'char') { e.preventDefault(); if (!unlock(safePicker)) { sfx('ui'); setStep('stage') } }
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
        useGameStore.getState().setCpu(target, (curLv + 1) % 10, true)
        if (netRole === 'host') setTimeout(broadcastLobby, 0)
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
  }, [wizard, showHelp, guideOpen, showAssign, showRosterModal, step, safePicker, activeIds, playerCount, stageId, selection, selectStage, select, setPlayerCount, onGuide])

  const pickChar = (rawTarget: FighterId, item: CharacterId | 'random', allowReplace = false) => {
    const target = netRole === 'guest' ? safePicker : rawTarget
    if (!canEditSlot(target) || (ready[target] && !allowReplace)) return
    const isRand = item === 'random'
    const chosen: CharacterId = isRand
      ? (CHARACTER_IDS[Math.floor(Math.random() * CHARACTER_IDS.length)] ?? CHARACTER_IDS[0])
      : item
    select(target, chosen, isRand)
    if (netRole === 'guest') sendPick(chosen, isRand, target)
    else if (netRole === 'host') setTimeout(broadcastLobby, 0)
    if (lockIds.includes(target)) {
      setReady((r) => ({ ...r, [target]: true }))
      if (!lockOrder.current.includes(target)) lockOrder.current.push(target)
    }
    else if (cpuMap[target] > 0) setCpuDone((d) => ({ ...d, [target]: true }))
    sfx(lockIds.includes(target) ? 'select' : 'ui')
  }

  const [recent] = useState<CharacterId[]>(() => {
    try { const v = JSON.parse(localStorage.getItem('smash.recent.v1') ?? '[]'); return Array.isArray(v) ? v.filter((x: string) => (CHARACTER_IDS as readonly string[]).includes(x)).slice(0, 6) : [] } catch { return [] }
  })
  const rq = rosterQuery.trim().toLowerCase()
  const matchChar = (id: CharacterId) => {
    if (!rq) return true
    const srName = seriesOf(id)?.name ?? ''; return CHARACTERS[id].name.toLowerCase().includes(rq) || charFullName(id).toLowerCase().includes(rq) || SHORT_NAMES[id].toLowerCase().includes(rq) || id.includes(rq) || srName.toLowerCase().includes(rq) || tc(srName).toLowerCase().includes(rq)
  }
  const rosterGrid: (CharacterId | 'random')[] = rq
    ? CHARACTER_IDS.filter(matchChar)
    : ['random', ...CHARACTER_IDS]

  const renderCell = (item: CharacterId | 'random', keyPrefix = '', modalMode = false) => {
    const isRand = item === 'random'
    const owners = isRand
      ? activeIds.filter((pid) => randomSlots[pid])
      : activeIds.filter((pid) => !randomSlots[pid] && selection[pid] === item)
    const firstOwner = owners[0]
    const zhSub = isRand ? t('roster.random') : charLocalName(item)

    return (
      <button
        key={keyPrefix + item}
        data-pick={`char:${item}`}
        ref={(el) => { if (el && (!keyPrefix || keyPrefix === 'modal-')) charBtnRefs.current[item] = el }}
        type="button"
        onClick={(e) => {
          if (modalMode) {
            pickChar(safePicker, item, true)
            setShowRosterModal(false)
            return
          }
          const target = (cursorClick.player as FighterId | null) ?? safePicker
          if (!isRand) {
            if (e.detail >= 2) return // 快速連點交由 onDoubleClick 開教學，避免誤鎖其他玩家格
            if (ready[target] && !randomSlots[target] && selection[target] === item) {
              sfx('ui')
              onGuide(item, true)
              return
            }
          }
          pickChar(target, item)
        }}
        onDoubleClick={() => {
          if (modalMode || isRand) return
          sfx('ui')
          onGuide(item, true)
        }}
        onContextMenu={(e) => { e.preventDefault(); if (netRole === 'offline') pickChar('p2', item); else pickChar(safePicker, item) }}
        title={isRand ? tc('點擊隨機選擇角色') : tc('{name}（左鍵指派給 {p}／右鍵直選 P2／點兩下開教學）', { name: charFullName(item), p: safePicker.toUpperCase() })}
        style={firstOwner ? { boxShadow: `inset 0 0 0 2.5px ${slotColor(firstOwner)}` } : undefined}
        className={`relative w-full aspect-square overflow-hidden bg-black group cursor-pointer focus:outline-none ${modalMode ? 'rounded-md border border-white/15 active:scale-95 transition-transform' : 'border border-black'}`}
      >
        <CharacterPortrait id={item} className="w-full h-full object-cover transition-transform duration-150 group-hover:scale-110" />
        {owners.length > 0 && (
          <div className="absolute top-0.5 left-0.5 z-10 flex flex-wrap gap-0.5 max-w-full pr-0.5">
            {owners.map((pid) => (
              <span
                key={pid}
                className="rounded px-1 py-0 text-[9px] [@media(pointer:fine)]:text-xs font-black text-black shadow"
                style={{ backgroundColor: slotColor(pid) }}
              >
                {pid.toUpperCase()}
              </span>
            ))}
          </div>
        )}
        <div
          className="pointer-events-none absolute inset-x-0 bottom-0 z-10 bg-gradient-to-t from-black/85 via-black/35 to-transparent px-0.5 pb-0.5 pt-2 text-center"
          style={NAME_STROKE}
        >
          <div className={`${modalMode ? 'text-[11px]' : 'text-[10px] sm:text-[11px] [@media(pointer:fine)]:sm:text-sm'} font-black tracking-tight text-white leading-none truncate`}>
            {isRand ? 'RANDOM' : SHORT_NAMES[item]}
          </div>
          {zhSub && (
            <div className={`mt-0.5 ${modalMode ? 'text-[9px]' : 'text-[7px] sm:text-[8px] [@media(pointer:fine)]:sm:text-[11px]'} font-bold text-white/90 leading-none truncate`}>
              {zhSub}
            </div>
          )}
        </div>
      </button>
    )
  }

  return (
    <div
      className="menu-root pointer-events-auto absolute inset-0 flex flex-col items-center justify-between sm:justify-center gap-1.5 sm:gap-2 text-white select-none overflow-y-auto py-1.5 sm:py-2 px-2"
      style={{
        background: step === 'stage'
          ? 'radial-gradient(ellipse at 50% 0%, rgba(250,204,21,0.12) 0%, rgba(0,0,0,0.62) 58%, rgba(0,0,0,0.78) 100%)'
          : 'radial-gradient(ellipse at 50% 0%, rgba(250,204,21,0.14) 0%, rgba(0,0,0,0.82) 55%, rgba(0,0,0,0.92) 100%)',
      }}
    >
      {/* 標題與流程步驟指示（① 選擇地圖 → ② 選擇角色） */}
      <div className="flex flex-wrap items-center justify-center gap-1.5 sm:gap-2.5 shrink-0">
        <h1 className="font-display text-xl sm:text-3xl [@media(pointer:fine)]:sm:text-5xl font-black italic tracking-tight text-white">Smash<span className="text-yellow-300">!!!</span></h1>
        <div className="flex items-center gap-1 rounded-md border border-white/20 bg-black/75 p-0.5 text-[11px] sm:text-xs [@media(pointer:fine)]:sm:text-base font-bold">
          <button
            type="button"
            onClick={() => { sfx('ui'); setStep('stage') }}
            disabled={netRole === 'guest'}
            className={`px-3 py-0.5 transition [clip-path:polygon(8%_0,100%_0,92%_100%,0_100%)] disabled:cursor-default ${step === 'stage' ? 'bg-yellow-300 text-black font-black' : 'text-white/70 enabled:hover:text-white'}`}
          >
            1 {t('step.stage')}
          </button>
          <span className="text-white/60">→</span>
          <button
            type="button"
            onClick={() => { sfx('ui'); setStep('char') }}
            disabled={netRole === 'guest'}
            className={`px-3 py-0.5 transition [clip-path:polygon(8%_0,100%_0,92%_100%,0_100%)] disabled:cursor-default ${step === 'char' ? 'bg-yellow-300 text-black font-black' : 'text-white/70 enabled:hover:text-white'}`}
          >
            2 {t('step.char')}
          </button>
        </div>

        {step === 'char' && (
          <>
            <div className="flex items-center gap-0.5 rounded-[6px] border border-white/35 p-0.5 h-[26px] [@media(pointer:fine)]:h-[34px]">
              <button
                type="button"
                disabled={playerCount <= 2}
                onClick={() => { sfx('ui'); setPlayerCount(playerCount - 1) }}
                title={t('players.dec')}
                className="h-full w-7 [@media(pointer:fine)]:w-9 rounded-[4px] text-sm font-black text-white hover:bg-white/15 hover:text-yellow-300 disabled:opacity-30 disabled:cursor-not-allowed transition"
              >
                －
              </button>
              <span className="min-w-[4.6rem] text-center text-[11px] [@media(pointer:fine)]:text-base [@media(pointer:coarse)_and_(min-height:700px)]:text-sm font-bold text-white">
                {t('players.count', { n: playerCount })}
              </span>
              <button
                type="button"
                disabled={playerCount >= 8}
                onClick={() => { sfx('ui'); setPlayerCount(playerCount + 1) }}
                title={t('players.inc')}
                className="h-full w-7 [@media(pointer:fine)]:w-9 rounded-[4px] text-sm font-black text-white hover:bg-white/15 hover:text-yellow-300 disabled:opacity-30 disabled:cursor-not-allowed transition"
              >
                ＋
              </button>
            </div>
            <button
              type="button"
              onClick={() => { sfx('ui'); setShowSettings(true) }}
              className="arcade-btn-ghost px-2.5 py-1 text-[11px] [@media(pointer:fine)]:text-base font-bold"
              title={t('settings.title')}
            >
              {t('settings.title')}
            </button>
            <button
              type="button"
              onClick={() => { sfx('ui'); setShowRules(true) }}
              className="arcade-btn-ghost px-2.5 py-1 text-[11px] [@media(pointer:fine)]:text-base font-bold"
              title={t('settings.rulesTitle')}
            >
              {t('settings.open')}
            </button>
            {netRole === 'offline' && <TrainingToggleBtn />}
            {netRole !== 'guest' && <RulePresets />}
            {showSettings && (
              <div data-cursor-ui className="ui-fade fixed inset-0 z-[80] flex items-center justify-center bg-black/80 backdrop-blur-sm p-2 sm:p-4" onClick={() => setShowSettings(false)}>
                <div className="ui-pop max-h-[94dvh] w-full max-w-xl overflow-y-auto rounded-xl border border-yellow-300/40 bg-zinc-950 p-3.5 sm:p-4 text-white" onClick={(e) => e.stopPropagation()}>
                  <div className="mb-3 flex items-center justify-between border-b border-white/15 pb-2">
                    <div className="flex items-center gap-2">
                      <h2 className="font-display text-base sm:text-lg font-extrabold">{t('settings.title')}</h2>
                    </div>
                    <button type="button" onClick={() => { sfx('ui'); setShowSettings(false) }} className="arcade-btn-ghost px-2.5 py-0.5 text-xs font-bold"><Icon n="close" /></button>
                  </div>
                  <div className="flex flex-col gap-2 text-xs sm:text-sm">
                    <div className="flex items-center justify-between gap-2 rounded-xl bg-white/5 px-2.5 py-1.5">
                      <div className="font-black">{t('settings.audio')}</div>
                      <AudioControl />
                    </div>
                    <KeyBindEditor />
                    <ControlPresetsRow />
                    <div className="flex items-center justify-between gap-2 rounded-xl bg-white/5 px-2.5 py-1.5">
                      <div className="font-black">{t('settings.lang')}</div>
                      <div className="flex gap-1">
                        {LANGS.map((l) => (
                          <button key={l.id} type="button" onClick={() => { sfx('ui'); setLang(l.id) }} className={`rounded-full px-3 py-0.5 text-xs font-black transition [@media(pointer:coarse)]:py-2 ${lang === l.id ? 'bg-yellow-300 text-black' : 'bg-white/15 text-white/70 hover:bg-white/25'}`}>{l.label}</button>
                        ))}
                      </div>
                    </div>
                    <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-white/5 px-2.5 py-1.5">
                      <div className="font-black">{t('settings.quality')}</div>
                      <div className="flex gap-1">
                        {(['auto', 'low', 'mid', 'high'] as const).map((q) => (
                          <button key={q} type="button" onClick={() => { sfx('ui'); setQuality(q) }} className={`rounded-full px-3 py-0.5 text-xs font-black transition [@media(pointer:coarse)]:py-2 ${quality === q ? 'bg-yellow-300 text-black' : 'bg-white/15 text-white/70 hover:bg-white/25'}`}>{t(('quality.' + q) as I18nKey)}</button>
                        ))}
                      </div>
                    </div>
                  </div>
                  <button type="button" onClick={() => { sfx('ui'); setShowSettings(false) }} className="mt-3 w-full rounded-xl bg-yellow-300 py-1.5 text-sm font-black text-black hover:bg-yellow-200 transition [@media(pointer:coarse)]:py-3">{t('settings.done')}</button>
                </div>
              </div>
            )}
            {showRules && (
              <div data-cursor-ui className="ui-fade fixed inset-0 z-[80] flex items-center justify-center bg-black/80 backdrop-blur-sm p-2 sm:p-4" onClick={() => setShowRules(false)}>
                <div className="ui-pop max-h-[94dvh] w-full max-w-xl overflow-y-auto rounded-xl border border-yellow-300/40 bg-zinc-950 p-3.5 sm:p-4 text-white" onClick={(e) => e.stopPropagation()}>
                  <div className="mb-3 flex items-center justify-between border-b border-white/15 pb-2">
                    <div className="flex items-center gap-2">
                      <h2 className="font-display text-base sm:text-lg font-extrabold">{t('settings.rulesTitle')}</h2>
                    </div>
                    <button type="button" onClick={() => { sfx('ui'); setShowRules(false) }} className="arcade-btn-ghost px-2.5 py-0.5 text-xs font-bold"><Icon n="close" /></button>
                  </div>
                  <div className="flex flex-col gap-2 text-xs sm:text-sm">
                    {netRole !== 'guest' ? (
                      <>
                        <div className="rounded-xl bg-white/5 px-2.5 py-1.5">
                          <div className="flex items-center justify-between gap-2">
                            <div className="font-black">{t('team.mode')}</div>
                            <button type="button" onClick={() => { sfx('ui'); setTeamMode(!teamMode) }} className={`rounded-full px-3 py-0.5 text-xs font-black transition [@media(pointer:coarse)]:py-2 ${teamMode ? 'bg-yellow-300 text-black' : 'bg-white/15 text-white/70 hover:bg-white/25'}`}>{teamMode ? 'ON' : 'OFF'}</button>
                          </div>
                          {teamMode && (
                            <div className="mt-1.5 flex flex-wrap items-center justify-end gap-1">
                              {[2, 3, 4].map((tc) => (
                                <button
                                  key={tc}
                                  type="button"
                                  onClick={() => { sfx('ui'); setTeamCount(tc) }}
                                  className={`rounded-full px-3 py-0.5 text-xs font-black transition [@media(pointer:coarse)]:py-2 ${teamCount === tc ? 'bg-yellow-300 text-black' : 'bg-white/15 text-white/70 hover:bg-white/25'}`}
                                >
                                  {t('team.count', { n: tc })}
                                </button>
                              ))}
                              <button
                                type="button"
                                onClick={() => { sfx('ui'); randomizeTeams() }}
                                className="rounded-full bg-white/15 px-3 py-0.5 text-xs font-bold text-white hover:bg-white/25 transition [@media(pointer:coarse)]:py-2"
                                title={t('team.shuffleTip')}
                              >
                                {t('team.shuffle')}
                              </button>
                            </div>
                          )}
                        </div>
                        <div className="flex items-center justify-between gap-2 rounded-xl bg-white/5 px-2.5 py-1.5">
                          <div className="font-black">{t('settings.stocks')}</div>
                          <div className={`flex items-center gap-1.5 ${killMode ? 'pointer-events-none opacity-40' : ''}`}>
                            <button type="button" disabled={killMode || stockCount <= 1} onClick={() => { sfx('ui'); setStockCount(stockCount - 1) }} className="h-7 w-7 [@media(pointer:coarse)]:h-11 [@media(pointer:coarse)]:w-11 rounded-full bg-white/15 font-black hover:bg-white/25 disabled:opacity-30">－</button>
                            <span className="min-w-[3.2rem] text-center font-black text-yellow-200">{killMode ? '∞' : t('settings.stocksN', { n: stockCount })}</span>
                            <button type="button" disabled={killMode || stockCount >= 8} onClick={() => { sfx('ui'); setStockCount(stockCount + 1) }} className="h-7 w-7 [@media(pointer:coarse)]:h-11 [@media(pointer:coarse)]:w-11 rounded-full bg-white/15 font-black hover:bg-white/25 disabled:opacity-30">＋</button>
                          </div>
                        </div>
                        <div className="rounded-xl bg-white/5 px-2.5 py-1.5">
                          <div className="flex items-center justify-between gap-2">
                            <div className="font-black">{t('settings.kill')}</div>
                            <button type="button" onClick={() => { sfx('ui'); setKillMode(!killMode) }} className={`rounded-full px-3 py-0.5 text-xs font-black transition [@media(pointer:coarse)]:py-2 ${killMode ? 'bg-yellow-300 text-black' : 'bg-white/15 text-white/70 hover:bg-white/25'}`}>{killMode ? 'ON' : 'OFF'}</button>
                          </div>
                          {killMode && (
                            <div className="mt-1.5 flex items-center justify-end gap-1.5">
                              <span className="text-xs text-white/60">{t('settings.killGoal')}</span>
                              <button type="button" disabled={killTarget <= 1} onClick={() => { sfx('ui'); setKillTarget(killTarget - 1) }} className="h-7 w-7 [@media(pointer:coarse)]:h-11 [@media(pointer:coarse)]:w-11 rounded-full bg-white/15 font-black hover:bg-white/25 disabled:opacity-30">－</button>
                              <span className="min-w-[3rem] text-center font-black text-yellow-200">{t('settings.killN', { n: killTarget })}</span>
                              <button type="button" disabled={killTarget >= 30} onClick={() => { sfx('ui'); setKillTarget(killTarget + 1) }} className="h-7 w-7 [@media(pointer:coarse)]:h-11 [@media(pointer:coarse)]:w-11 rounded-full bg-white/15 font-black hover:bg-white/25 disabled:opacity-30">＋</button>
                            </div>
                          )}
                        </div>
                        <div className="flex items-center justify-between gap-2 rounded-xl bg-white/5 px-2.5 py-1.5">
                          <div className="font-black">{t('settings.sd')}</div>
                          <button type="button" onClick={() => { sfx('ui'); setSuddenDeath(!suddenDeath) }} className={`rounded-full px-3 py-0.5 text-xs font-black transition [@media(pointer:coarse)]:py-2 ${suddenDeath ? 'bg-yellow-300 text-black' : 'bg-white/15 text-white/70 hover:bg-white/25'}`}>{suddenDeath ? 'ON' : 'OFF'}</button>
                        </div>
                        <div className="rounded-xl bg-white/5 px-2.5 py-1.5">
                          <div className="flex items-center justify-between gap-2">
                            <div className="font-black">{t('settings.timed')}</div>
                            <button type="button" onClick={() => { sfx('ui'); setTimedMode(!timedMode) }} className={`rounded-full px-3 py-0.5 text-xs font-black transition [@media(pointer:coarse)]:py-2 ${timedMode ? 'bg-yellow-300 text-black' : 'bg-white/15 text-white/70 hover:bg-white/25'}`}>{timedMode ? 'ON' : 'OFF'}</button>
                          </div>
                          {timedMode && (
                            <div className="mt-1.5 flex items-center justify-between gap-2">
                              <div className="text-xs font-bold">{t('settings.timedSd')}</div>
                              <button type="button" onClick={() => { sfx('ui'); setTimeoutSDEnabled(!timeoutSDEnabled) }} className={`shrink-0 rounded-full px-3 py-0.5 text-xs font-black transition [@media(pointer:coarse)]:py-2 ${timeoutSDEnabled ? 'bg-yellow-300 text-black' : 'bg-white/15 text-white/70 hover:bg-white/25'}`}>{timeoutSDEnabled ? 'ON' : 'OFF'}</button>
                            </div>
                          )}
                          {timedMode && (
                            <div className="mt-1.5 flex items-center justify-end gap-1.5">
                              <span className="text-xs text-white/60">{t('settings.time')}</span>
                              <button type="button" onClick={() => { sfx('ui'); setTimeLimitSec(timeLimitSec - 30) }} className="h-7 w-7 [@media(pointer:coarse)]:h-11 [@media(pointer:coarse)]:w-11 rounded-full bg-white/15 font-black hover:bg-white/25">－</button>
                              <span className="min-w-[3rem] text-center font-black text-yellow-200">{Math.floor(timeLimitSec / 60)}:{String(timeLimitSec % 60).padStart(2, '0')}</span>
                              <button type="button" onClick={() => { sfx('ui'); setTimeLimitSec(timeLimitSec + 30) }} className="h-7 w-7 [@media(pointer:coarse)]:h-11 [@media(pointer:coarse)]:w-11 rounded-full bg-white/15 font-black hover:bg-white/25">＋</button>
                            </div>
                          )}
                        </div>
                        <div className="flex items-center justify-between gap-2 rounded-xl bg-white/5 px-2.5 py-1.5">
                          <div className="font-black">{t('settings.cpu')}</div>
                          <div className="flex items-center gap-1.5">
                            <button type="button" disabled={cpuDefault <= 1} onClick={() => { sfx('ui'); setCpuDefault(cpuDefault - 1) }} className="h-7 w-7 [@media(pointer:coarse)]:h-11 [@media(pointer:coarse)]:w-11 rounded-full bg-white/15 font-black hover:bg-white/25 disabled:opacity-30">－</button>
                            <span className={`min-w-[2.8rem] text-center font-black text-sm whitespace-nowrap ${cpuLvColor(cpuDefault)}`}>Lv.{cpuDefault}</span>
                            <button type="button" disabled={cpuDefault >= 9} onClick={() => { sfx('ui'); setCpuDefault(cpuDefault + 1) }} className="h-7 w-7 [@media(pointer:coarse)]:h-11 [@media(pointer:coarse)]:w-11 rounded-full bg-white/15 font-black hover:bg-white/25 disabled:opacity-30">＋</button>
                          </div>
                        </div>
                        <div className="sm:col-span-2 flex items-center justify-between gap-2 rounded-xl bg-white/5 px-2.5 py-1.5">
                          <div className="font-black">{t('settings.ball')}</div>
                          <div className="flex gap-1">
                            {([['off', t('settings.ball.off')], ['on', t('settings.ball.on')], ['start', t('settings.ball.start')]] as const).map(([k, label]) => (
                              <button key={k} type="button" onClick={() => { sfx('ui'); setBallMode(k) }} className={`rounded-full px-3 py-0.5 text-xs font-black transition [@media(pointer:coarse)]:py-2 ${ballMode === k ? 'bg-yellow-300 text-black' : 'bg-white/15 text-white/70 hover:bg-white/25'}`}>{label}</button>
                            ))}
                          </div>
                        </div>
                      </>
                    ) : (
                      <div className="rounded-xl bg-white/5 px-2.5 py-2 text-white/70">{t('settings.hostOnly')}</div>
                    )}
                  </div>
                  <button type="button" onClick={() => { sfx('ui'); setShowRules(false) }} className="mt-3 w-full rounded-xl bg-yellow-300 py-1.5 text-sm font-black text-black hover:bg-yellow-200 transition [@media(pointer:coarse)]:py-3">{t('settings.done')}</button>
                </div>
              </div>
            )}
            <button
              type="button"
              onClick={() => { sfx('ui'); setStep('stage') }}
              disabled={netRole === 'guest'}
              className="rounded-md border border-white/20 bg-white/10 px-2.5 py-0.5 text-[11px] font-bold text-white/85 enabled:hover:bg-white/20 disabled:cursor-default transition"
              title={netRole === 'guest' ? t('settings.hostOnly') : tc('點擊返回更換對戰地圖')}
            >
              {randomStageNow ? t('roster.randomStage') : tc(currentStage.theme.name)}
            </button>
          </>
        )}
      </div>

      <div className="flex flex-wrap items-center justify-center gap-1.5 rounded-lg border border-white/20 bg-black/75 px-2.5 py-1 text-[11px] sm:text-xs [@media(pointer:fine)]:sm:text-base shrink-0">
        {netRole === 'offline' ? (
          <>
            <span className="font-bold text-yellow-300">{t('lobby.multi')}</span>
            <button
              type="button"
              onClick={() => { sfx('ui'); hostRoom() }}
              className="arcade-btn-primary px-2.5 py-1 font-black"
            >
              {t('lobby.hostBtn')}
            </button>
            <input
              type="text"
              maxLength={4}
              value={joinCode}
              onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
              onKeyDown={(e) => {
                e.stopPropagation()
                if (e.key === 'Enter') {
                  if (joinCode.trim().length >= 4) { sfx('ui'); setJoinHint(''); joinRoom(joinCode) } else setJoinHint(t('lobby.joinShort'))
                }
              }}
              placeholder={t('lobby.codePlaceholder')}
              className="w-20 select-text rounded-xl border border-white/20 bg-zinc-900 px-1.5 py-0.5 text-center font-mono font-bold uppercase text-white placeholder:text-white/60 focus:border-yellow-300 focus:outline-none"
            />
            <button
              type="button"
              onClick={() => { if (joinCode.trim().length >= 4) { sfx('ui'); setJoinHint(''); joinRoom(joinCode) } else setJoinHint(t('lobby.joinShort')) }}
              className="arcade-btn-secondary px-2.5 py-1 font-bold"
            >
              {t('lobby.joinBtn')}
            </button>
            {joinHint && !netErr && <span className="font-bold text-yellow-200">{joinHint}</span>}
            {netErr && <span className="font-bold text-red-400">{netErr}<span className="ml-1 font-semibold text-white/70">{t('lobby.errHint')}</span></span>}
          </>
        ) : netRole === 'host' ? (
          <>
            <span className="font-bold text-yellow-300">{t('lobby.roomCode')}<span className="rounded-lg bg-zinc-900 border border-white/20 px-2 py-0.5 font-mono text-sm sm:text-base tracking-widest text-white">{roomCode}</span></span>
            <span className="flex items-center gap-1.5 text-emerald-400 font-bold">
              {t('lobby.connected')}
              <SlotAvatar slot="p1" label={tc('你')} />
              {guests.map((g) => <SlotAvatar key={g} slot={g} />)}
              {guests.length === 0 && <span>{t('lobby.waiting')}</span>}
            </span>
            <button
              type="button"
              onClick={() => {
                sfx('ui')
                if (confirmLeaveRoom) { setConfirmLeaveRoom(false); leaveRoom() }
                else setConfirmLeaveRoom(true)
              }}
              className={`arcade-btn-ghost px-3 py-1 text-sm sm:text-base transition ${confirmLeaveRoom ? 'border-red-400 bg-red-500/25 text-red-200 font-black animate-pulse' : 'hover:border-red-400 hover:text-red-400'}`}
            >
              {confirmLeaveRoom ? tc('確定解散？') : t('lobby.closeRoom')}
            </button>
          </>
        ) : (
          <>
            <span className="flex items-center gap-1.5 font-bold text-emerald-400">{t('lobby.roomCode')} <span className="font-mono text-yellow-300">{roomCode}</span>｜{t('lobby.connected')}
              <SlotAvatar slot="p1" />
              {guests.map((g) => <SlotAvatar key={g} slot={g} label={g === mySlot ? tc('你') : undefined} />)}
            </span>
            <button
              type="button"
              onClick={() => {
                sfx('ui')
                if (confirmLeaveRoom) { setConfirmLeaveRoom(false); leaveRoom() }
                else setConfirmLeaveRoom(true)
              }}
              className={`arcade-btn-ghost px-3 py-1 text-sm sm:text-base transition ${confirmLeaveRoom ? 'border-red-400 bg-red-500/25 text-red-200 font-black animate-pulse' : 'hover:border-red-400 hover:text-red-400'}`}
            >
              {confirmLeaveRoom ? tc('確定離開？') : t('lobby.leaveRoom')}
            </button>
            <span className="basis-full text-center font-semibold text-white/70">{t('lobby.guest', { slot: mySlot ? mySlot.toUpperCase() : '' })}</span>
          </>
        )}
      </div>

      {step === 'stage' ? (
        <>
          <StagePicker onNext={() => setStep('char')} />
          <div className="flex items-center gap-2.5 text-xs text-white/60 shrink-0">
            <button
              type="button"
              onClick={() => setShowHelp(true)}
              className="flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-0.5 text-white/80 hover:bg-white/20 hover:text-white transition-all border border-white/10"
            >

              <span>{t('menu.controlsBtn')}</span>
            </button>
            <span className="text-white/20">|</span>
            <PadStatus />
            <TouchEditBtn />
          </div>
        </>
      ) : (
        <>
          {!isPhone ? (
            <>
              {/* 大亂鬥高密度角色選擇盤（保持 1:1 正方形頭像、不壓扁） */}
              <input
                type="search"
                value={rosterQuery}
                onChange={(e) => setRosterQuery(e.target.value)}
                onKeyDown={(e) => e.stopPropagation()}
                placeholder={t('roster.search')}
                aria-label={t('roster.search')}
                className="w-full max-w-md shrink-0 select-text rounded-md border border-white/20 bg-black/75 px-3 py-1 text-xs [@media(pointer:fine)]:text-base [@media(pointer:coarse)]:py-2.5 font-semibold text-white placeholder:text-white/60 focus:border-yellow-300 focus:outline-none"
              />
              <div className="w-full max-w-[96rem] rounded-lg border-2 border-white/20 bg-black p-1 shadow-2xl overflow-y-auto shrink-0 sm:shrink max-h-[48dvh] sm:max-h-[62dvh] [@media(pointer:coarse)]:sm:max-h-none">
                <div className="grid grid-cols-9 sm:grid-cols-10 lg:grid-cols-12 xl:grid-cols-[repeat(14,minmax(0,1fr))] [@media(pointer:coarse)]:sm:grid-cols-12 [@media(pointer:coarse)]:md:grid-cols-[repeat(15,minmax(0,1fr))] [@media(pointer:coarse)]:lg:grid-cols-[repeat(17,minmax(0,1fr))] [@media(pointer:coarse)]:xl:grid-cols-[repeat(20,minmax(0,1fr))] gap-[1px]">
                  {!rq && recent.length > 0 && (
                    <div className="col-span-full flex items-center gap-1 px-1 py-0.5 text-[11px] font-bold text-white/70">
                      <span className="shrink-0">{t('roster.recent')}</span>
                      <div className="grid w-full max-w-md grid-cols-6 gap-[1px]">{recent.map((id) => renderCell(id, 'recent-'))}</div>
                    </div>
                  )}
                  {rosterGrid.map((item) => renderCell(item))}
                </div>
                {rq && rosterGrid.length === 0 && <div className="px-3 py-6 text-center text-sm font-semibold text-white/70">{t('roster.empty')}</div>}
              </div>
            </>
          ) : (
            <button
              type="button"
              onClick={() => openRosterFor(safePicker)}
              className="flex w-full max-w-md shrink-0 items-center gap-2.5 rounded-xl border border-yellow-300/60 bg-black/80 px-3 py-2 text-left shadow-xl active:scale-[0.98] transition"
            >
              <div className="relative h-10 w-10 shrink-0 overflow-hidden rounded-lg border border-white/25 bg-black">
                <CharacterPortrait id={randomSlots[safePicker] ? 'random' : selection[safePicker]} className="h-full w-full" />
                <span
                  className="absolute top-0 left-0 rounded-br bg-black/85 px-1 py-0 text-[9px] font-black leading-tight"
                  style={{ color: slotColor(safePicker) }}
                >
                  {safePicker.toUpperCase()}
                </span>
              </div>
              <div className="min-w-0 flex-1">
                <div className="truncate text-xs font-black" style={{ color: randomSlots[safePicker] ? '#fde047' : CHARACTERS[selection[safePicker]].color }}>
                  {randomSlots[safePicker] ? t('roster.random') : charFullName(selection[safePicker])}
                </div>
                <div className="truncate text-[10px] font-semibold text-white/70">{t('roster.tapToPick')}</div>
              </div>
              <span className="arcade-btn-primary inline-flex shrink-0 items-center gap-1 px-3 py-1.5 text-xs font-black">
                <Icon n="users" />
                <span>{t('roster.openPicker')}</span>
              </span>
            </button>
          )}

          {/* 簡化版 2~8 人玩家準備條（雙行橫條，騰出上方完整空間給角色格） */}
          <div className={playerCount <= 2
            ? 'flex flex-wrap justify-center gap-2 shrink-0'
            : 'flex flex-wrap justify-center gap-1.5 max-w-[96rem] w-full shrink-0'
          }>
            {activeIds.map((id) => {
              const isRand = randomSlots[id]
              const c = CHARACTERS[selection[id]]
              const editable = canEditSlot(id)
              const isActive = safePicker === id
              const pCol = slotColor(id)
              const compact = playerCount > 2
              const isCpu = cpuMap[id] > 0
              const seriesName = !isRand ? seriesOf(selection[id])?.name : null
              return (
                <div
                  key={id}
                  onClick={() => { if (editable) setActivePicker(id) }}
                  style={isActive ? { borderColor: pCol, boxShadow: `0 0 0 1px ${pCol}66` } : undefined}
                  className={`relative overflow-hidden ${compact ? 'w-[calc(50%-0.2rem)] sm:w-[calc(25%-0.3rem)]' : 'w-[15.5rem] sm:w-[17rem]'} p-1.5 rounded-xl border backdrop-blur-sm transition-all ${editable ? 'cursor-pointer' : 'cursor-default'} ${isActive ? 'bg-white/15' : 'border-white/15 bg-white/10 hover:border-white/30 opacity-90'
                    }`}
                >
                  {seriesName && (
                    <span className="pointer-events-none absolute right-2 bottom-0.5 max-w-[72%] truncate text-[10px] font-black tracking-wide text-white/30 select-none">
                      {tc(seriesName)}
                    </span>
                  )}
                  <div className="flex items-center gap-2">
                    <div
                      onClick={isPhone && editable ? (e) => { e.stopPropagation(); openRosterFor(id) } : undefined}
                      className={`relative h-10 w-10 sm:h-11 sm:w-11 shrink-0 overflow-hidden rounded-lg border border-white/25 bg-black shadow-md ${isPhone && editable ? 'cursor-pointer active:scale-95 transition-transform' : ''}`}
                    >
                      <CharacterPortrait id={isRand ? 'random' : selection[id]} className="h-full w-full" />
                      <span
                        className="absolute top-0 left-0 rounded-br bg-black/85 px-1 py-0 text-[9px] font-black leading-tight"
                        style={{ color: pCol }}
                      >
                        {id.toUpperCase()}
                      </span>
                    </div>
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex items-center gap-1 min-w-0">
                        <div className="min-w-0 flex-1 truncate text-xs font-black leading-tight" style={{ color: isRand ? '#fde047' : c.color }}>
                          {isRand ? t('roster.random') : charFullName(selection[id])}
                        </div>
                        {isPhone && editable && (
                          <button
                            type="button"
                            onClick={(e) => { e.stopPropagation(); openRosterFor(id) }}
                            className="shrink-0 rounded-full bg-yellow-300/20 border border-yellow-300/45 px-1.5 py-0.5 text-[10px] font-black text-yellow-200 active:scale-95"
                          >
                            {t('roster.changeChar')}
                          </button>
                        )}
                        {teamMode && (
                          <button
                            type="button"
                            onClick={(e) => { e.stopPropagation(); sfx('ui'); setTeam(id, (teams[id] + 1) % teamCount) }}
                            className="shrink-0 rounded px-1 py-0 text-[10px] font-black text-white shadow transition hover:brightness-110"
                            style={{ backgroundColor: TEAM_META[teams[id] % TEAM_META.length].color }}
                            title={tc('點擊切換隊伍')}
                          >
                            {t('team.name', { t: TEAM_META[teams[id] % TEAM_META.length].letter })}
                          </button>
                        )}
                        {!isRand && (
                          <button
                            type="button"
                            onClick={(e) => { e.stopPropagation(); sfx('ui'); onGuide(selection[id], true) }}
                            className="shrink-0 rounded-full bg-cyan-400/20 border border-cyan-300/35 px-1.5 py-0.5 text-[10px] font-bold text-cyan-200 hover:bg-cyan-400/35"
                            title={t('pause.guide')}
                          >
                            <Icon n="cap" />
                          </button>
                        )}
                        {ready[id] && editable && !isCpu ? (
                          <button
                            type="button"
                            onClick={(e) => { e.stopPropagation(); unlock(id) }}
                            className="shrink-0 rounded-full bg-emerald-400/25 border border-emerald-300/50 px-1.5 py-0.5 text-[10px] font-black text-emerald-100 active:scale-95"
                            title={tc('點擊取消選定')}
                          >
                            {t('roster.cancel')}
                          </button>
                        ) : (
                          <span className={`shrink-0 rounded-full px-1.5 py-0.5 text-[10px] font-black ${isActive ? 'bg-yellow-300 text-black' : editable ? 'bg-white/10 text-white/60' : 'bg-cyan-500/20 text-cyan-200'}`}>
                            {isCpu ? (isActive && !cpuDone[id] ? t('roster.picking') : t('roster.picked')) : ready[id] && editable ? t('roster.picked') : !editable && readyMap[id] ? t('roster.picked') : isActive ? t('roster.picking') : editable ? t('roster.pickMe') : t('roster.picking')}
                          </span>
                        )}
                      </div>
                      <div className="flex items-center justify-between gap-1">
                        <CpuPicker id={id} inline />
                        {!isCpu && <PadInfo id={id} onSetup={() => setWizard(id)} compact={compact} inline />}
                      </div>
                    </div>
                  </div>
                </div>
              )
            })}
          </div>

          <div className="flex flex-col items-center gap-2 shrink-0 text-xs text-white/60">
            <div className="flex flex-wrap items-center justify-center gap-2 sm:gap-3">
              <button
                type="button"
                onClick={() => { sfx('ui'); setStep('stage') }}
                className="arcade-btn-secondary px-3.5 py-1.5 text-xs [@media(pointer:fine)]:px-6 [@media(pointer:fine)]:py-2.5 [@media(pointer:fine)]:text-lg font-bold"
              >
                {t('roster.reselectStage')}
              </button>
              {allReady ? (
                <button
                  disabled={netRole === 'guest' || allSameTeam}
                  onClick={startMatchNow}
                  className="arcade-btn-primary font-display px-8 py-1.5 sm:py-2 text-lg sm:text-xl [@media(pointer:fine)]:text-3xl [@media(pointer:fine)]:px-12 font-black italic active:scale-95 disabled:opacity-45 disabled:cursor-not-allowed"
                >
                  {netRole === 'guest' ? t('ready.waitHostStart') : 'Smash!!!'}
                </button>
              ) : (
                <div className="rounded-xl border border-white/20 bg-black/75 px-4 py-1.5 text-xs [@media(pointer:fine)]:px-7 [@media(pointer:fine)]:py-2.5 [@media(pointer:fine)]:text-lg font-bold text-white/75">
                  {t('ready.count', { a: readyCount, b: readyTotal })}
                  {guestIds.length > 0 && guestReadyN < guestIds.length && lockIds.every((id) => ready[id]) && <span className="ml-2 text-yellow-200">{t('ready.waitGuests')}</span>}
                </div>
              )}
            </div>
            {allSameTeam && (
              <div className="rounded-xl border border-amber-400/50 bg-amber-500/20 px-3 py-1 text-xs font-black text-amber-200">
                {tc('全部玩家不能在同一隊，請至少分成 2 隊才能開始！')}
              </div>
            )}
            <div className="flex flex-wrap items-center justify-center gap-2">
              <button
                type="button"
                onClick={() => { sfx('ui'); onGuide(selection[safePicker]) }}
                className="flex items-center gap-1 rounded-md bg-white/10 px-3 py-1 text-white/80 hover:bg-white/20 hover:text-white transition-all border border-white/10 hover:border-white/25 [@media(pointer:coarse)]:py-2.5"
              >
                <Icon n="cap" />
                <span>{t('pause.guide')}</span>
              </button>
              <button
                type="button"
                onClick={() => setShowHelp(true)}
                className="flex items-center gap-1 rounded-md bg-white/10 px-3 py-1 text-white/80 hover:bg-white/20 hover:text-white transition-all border border-white/10 hover:border-white/25 [@media(pointer:coarse)]:py-2.5"
              >
                <Icon n="book" />
                <span>{t('menu.controlsShort')}</span>
              </button>
              <PadStatus />
              <TouchEditBtn />
            </div>
          </div>
        </>
      )}

      {isPhone && step === 'char' && showRosterModal && (
        <div
          data-cursor-ui
          className="ui-fade fixed inset-0 z-[85] flex items-center justify-center bg-black/85 p-2"
          style={{
            paddingTop: 'max(0.5rem, env(safe-area-inset-top))',
            paddingBottom: 'max(0.5rem, env(safe-area-inset-bottom))',
            paddingLeft: 'max(0.5rem, env(safe-area-inset-left))',
            paddingRight: 'max(0.5rem, env(safe-area-inset-right))',
          }}
          onClick={() => { sfx('ui'); setShowRosterModal(false) }}
        >
          <div
            className="ui-pop flex flex-col w-full max-w-4xl h-[92dvh] rounded-xl border border-yellow-300/45 bg-zinc-950 text-white shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex flex-wrap items-center gap-1.5 border-b border-white/15 bg-black/60 px-2.5 py-2 shrink-0">
              <div className="flex items-center gap-1 overflow-x-auto max-w-full">
                {activeIds.filter(canEditSlot).map((id) => {
                  const active = safePicker === id
                  const col = slotColor(id)
                  const done = ready[id] || cpuDone[id]
                  return (
                    <button
                      key={id}
                      type="button"
                      onClick={() => { sfx('ui'); setActivePicker(id) }}
                      style={active ? { backgroundColor: col, color: '#000', borderColor: col } : { borderColor: `${col}66`, color: col }}
                      className={`inline-flex shrink-0 items-center gap-0.5 rounded-full border px-2 py-0.5 text-[11px] font-black transition ${active ? 'shadow' : 'bg-white/5 hover:bg-white/15'}`}
                    >
                      <span>{id.toUpperCase()}</span>
                      {done && <Icon n="check" className="text-[10px]" />}
                    </button>
                  )
                })}
              </div>
              <div className="relative flex-1 min-w-[9rem]">
                <input
                  type="search"
                  value={rosterQuery}
                  onChange={(e) => setRosterQuery(e.target.value)}
                  onKeyDown={(e) => e.stopPropagation()}
                  placeholder={t('roster.search')}
                  aria-label={t('roster.search')}
                  className="w-full select-text rounded-lg border border-white/25 bg-black/80 px-2.5 py-1.5 pr-7 text-xs font-semibold text-white placeholder:text-white/55 focus:border-yellow-300 focus:outline-none"
                />
                {rosterQuery && (
                  <button
                    type="button"
                    onClick={() => setRosterQuery('')}
                    aria-label="Clear search"
                    className="absolute right-1.5 top-1/2 -translate-y-1/2 rounded px-1 text-sm font-black text-white/70 hover:text-white"
                  >
                    ×
                  </button>
                )}
              </div>
              <button
                type="button"
                onClick={() => { sfx('ui'); setShowRosterModal(false) }}
                className="arcade-btn-ghost inline-flex shrink-0 items-center gap-1 px-2.5 py-1.5 text-xs font-bold"
              >
                <Icon n="close" />
                <span>{t('settings.done')}</span>
              </button>
            </div>
            <div className="flex-1 min-h-0 overflow-y-auto p-1.5">
              {!rq && recent.length > 0 && (
                <div className="mb-1.5 flex items-center gap-1.5 rounded-lg bg-white/5 px-1.5 py-1 text-[11px] font-bold text-white/75">
                  <span className="shrink-0">{t('roster.recent')}</span>
                  <div className="grid w-full max-w-md grid-cols-6 gap-1">{recent.map((id) => renderCell(id, 'modal-recent-', true))}</div>
                </div>
              )}
              <div className="grid grid-cols-5 min-[600px]:grid-cols-7 min-[780px]:grid-cols-8 gap-1.5">
                {rosterGrid.map((item) => renderCell(item, 'modal-', true))}
              </div>
              {rq && rosterGrid.length === 0 && <div className="px-3 py-8 text-center text-sm font-semibold text-white/70">{t('roster.empty')}</div>}
            </div>
          </div>
        </div>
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
      if (blocked || s.phase !== 'playing' || s.gameFinish) return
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
      requestSetPaused(!s.paused)
    }
    window.addEventListener('keydown', onKey, true)
    let raf = 0
    const loop = () => {
      const { toggle } = pollPause()
      const s = useGameStore.getState()
      if (!blocked && s.phase === 'playing' && !s.gameFinish && toggle) {
        sfx('ui')
        requestSetPaused(!s.paused)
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
    <div className={`pointer-events-none absolute right-2 top-2 z-30 rounded-xl px-2.5 py-1 font-mono text-[11px] font-bold [@media(pointer:fine)]:backdrop-blur ${tone}`}>
      <div>{net ? (role === 'guest' ? tc('延遲 {ms}ms · 收包 {hz}/s · ', { ms: stats.rtt ?? '--', hz: stats.snapHz }) : tc('送包 {hz}/s · ', { hz: stats.snapHz })) : ''}FPS {stats.fps}{net ? '' : tc(' (Tab 關閉)')}</div>
      {detail && (
        <div className="mt-1 space-y-0.5 border-t border-white/25 pt-1 text-[10px] font-semibold leading-tight opacity-95">
          <div>{tc('模式：{mode}', { mode: role === 'offline' ? tc('單機') : role === 'host' ? tc('房主') : tc('房客') })}{roomCode ? tc(' · 房號 {code}', { code: roomCode }) : ''}{mySlot ? ` · ${mySlot.toUpperCase()}` : ''}</div>
          {net && <div>{tc('封包：{size} · 間隔 {ms}ms · 佇列 {kb}KB', { size: netRuntime.lastBytes ? `${(netRuntime.lastBytes / 1024).toFixed(1)}KB` : '--', ms: netRuntime.interval, kb: Math.round((netRuntime.ws?.bufferedAmount ?? 0) / 1024) })}</div>}
          <div>{tc('場上：投射物 {p} · 特效 {fx} · 召喚物 {s} · 區域 {z}', { p: runtime.projectiles.length, fx: runtime.fx.length, s: runtime.summons.length, z: runtime.zones.length })}</div>
          <div>{tc('Tab 關閉此面板')}</div>
        </div>
      )}
    </div>
  )
}

function PauseOverlay({ onGuide, onPadAssign, active }: { onGuide: () => void; onPadAssign: () => void; active: boolean }) {
  const t = useT()
  const lang = useLangStore((s) => s.lang)
  const setLang = useLangStore((s) => s.setLang)
  const quality = useQualityStore((s) => s.level)
  const rumbleOn = useRumbleStore((s) => s.on)
  const setRumbleOn = useRumbleStore((s) => s.setOn)
  const setQuality = useQualityStore((s) => s.setLevel)
  const start = useGameStore((s) => s.startMatch)
  const toMenu = useGameStore((s) => s.toMenu)
  const stageId = useGameStore((s) => s.stageId)
  const currentStage = resolveStage(stageId)

  const [focusIdx, setFocusIdx] = useState(0)
  const [showPauseSettings, setShowPauseSettings] = useState(false)
  const [hostHint, setHostHint] = useState(false)
  useEffect(() => {
    if (!hostHint) return
    const tm = setTimeout(() => setHostHint(false), 2200)
    return () => clearTimeout(tm)
  }, [hostHint])
  const ready = useButtonsReleased(active && !showPauseSettings)

  const netRole = useNetStore((s) => s.role)
  const guest = netRole === 'guest'
  const buttons: { label: string; cls: string; hostOnly?: boolean; onClick: () => void }[] = [
    { label: t('pause.resume'), cls: 'arcade-btn-primary px-5 py-2.5 font-black', onClick: () => requestSetPaused(false) },
    { label: t('pause.guide'), cls: 'arcade-btn-secondary px-4 py-2.5 font-bold', onClick: onGuide },
    { label: tc('手把配對'), cls: 'arcade-btn-secondary px-4 py-2.5 font-bold', onClick: onPadAssign },
    { label: t('settings.title'), cls: 'arcade-btn-secondary px-4 py-2.5 font-bold', onClick: () => { sfx('ui'); setShowPauseSettings(true) } },
    {
      label: t('pause.restart'),
      cls: 'arcade-btn-ghost px-4 py-2.5 font-bold',
      hostOnly: true,
      onClick: () => {
        if (isGuestNow()) { sfx('block'); return }
        clearEntities(); clearFeathers(); start(); resetSimStage(); broadcastStart()
      },
    },
    {
      label: t('pause.menu'),
      cls: 'arcade-btn-ghost px-4 py-2.5 font-bold',
      hostOnly: true,
      onClick: () => {
        if (isGuestNow()) { sfx('block'); return }
        toMenu()
      },
    },
  ]
  const navigableCount = guest ? 4 : buttons.length
  useEffect(() => {
    setFocusIdx((i) => (i >= navigableCount && i < 4 ? 0 : i >= navigableCount + 2 ? 0 : i))
  }, [navigableCount])

  // 焦點：0-(navigableCount-1) 按鈕列，navigableCount 音樂音量，navigableCount+1 音效音量（搖桿上下換列、左右在按鈕間移動／調滑桿）
  const adjustVol = (which: 'bgm' | 'sfx', d: number) => {
    const a = useAudioStore.getState()
    const cur = which === 'bgm' ? a.bgmVolume : a.volume
    const v = Math.min(1, Math.max(0, Math.round((cur + d * 0.05) * 20) / 20))
    if (which === 'bgm') { a.setBgmVolume(v); if (v > 0 && a.bgmMuted) a.setBgmMuted(false) }
    else { a.setVolume(v); if (v > 0 && a.muted) a.setMuted(false) }
  }
  const confirmFocus = (fromId?: FighterId) => {
    if (focusIdx === navigableCount) { sfx('ui'); const a = useAudioStore.getState(); a.setBgmMuted(!a.bgmMuted); return }
    if (focusIdx === navigableCount + 1) { sfx('ui'); const a = useAudioStore.getState(); a.setMuted(!a.muted); return }
    const btn = buttons[focusIdx]
    if (!btn) return
    if (btn.hostOnly && (isGuestNow() || (fromId && fromId !== 'p1'))) {
      sfx('block')
      setHostHint(true)
      return
    }
    sfx('ui')
    btn.onClick()
  }
  usePadMenu(active && !showPauseSettings && ready, confirmFocus, (_id, dx, dy) => {
    if (dy) {
      setFocusIdx((i) => {
        if (dy > 0) return i < navigableCount ? navigableCount : Math.min(navigableCount + 1, i + 1)
        return i === navigableCount + 1 ? navigableCount : i === navigableCount ? 0 : i
      })
    } else if (dx) {
      if (focusIdx >= navigableCount) adjustVol(focusIdx === navigableCount ? 'bgm' : 'sfx', dx * 2)
      else setFocusIdx((i) => (i + dx + navigableCount) % navigableCount)
    }
  }, undefined, true, (which, id) => {
    // 音量列：A＝切換要調整的音量條（音樂⇄音效）、B＝解除／切換靜音；其他列 A/B 仍是確認
    if (focusIdx >= navigableCount) {
      if (which === 'a') { sfx('ui'); setFocusIdx(focusIdx === navigableCount ? navigableCount + 1 : navigableCount) }
      else confirmFocus(id)
    } else confirmFocus(id)
  }) // 暫停頁不用游標

  useEffect(() => {
    if (!active || showPauseSettings) return
    const onKey = (e: KeyboardEvent) => {
      if (e.code === 'Enter' || e.code === 'Space' || e.code === 'KeyJ') {
        e.preventDefault()
        confirmFocus()
      } else if (e.code === 'KeyR') {
        e.preventDefault()
        if (isGuestNow()) { sfx('block'); setHostHint(true); return }
        clearEntities(); clearFeathers(); start(); resetSimStage(); broadcastStart()
      } else if (e.code === 'KeyM') {
        e.preventDefault()
        if (isGuestNow()) { sfx('block'); setHostHint(true); return }
        toMenu()
      } else if (e.code === 'KeyG') {
        e.preventDefault(); onGuide()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [active, showPauseSettings, focusIdx, start, toMenu, onGuide, guest, navigableCount])

  const btnRing = (idx: number) =>
    focusIdx === idx ? 'ring-4 ring-yellow-300 scale-105' : 'opacity-90 hover:opacity-100'

  return (
    <div className="ui-fade pointer-events-auto absolute inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4 text-white">
      <div className="ui-pop w-full max-w-2xl rounded-3xl border border-yellow-300/60 bg-zinc-950 p-6 flex flex-col items-center gap-4">
        <div className="font-display text-4xl font-black uppercase tracking-tight text-white">{t('pause.title')}</div>
        <div className="flex items-center gap-2 rounded-full border border-white/15 bg-black/60 px-4 py-1 text-xs text-white/80">
          <span>{tc(currentStage.theme.name)}</span>
          <span className="text-yellow-300 font-bold">· {tc(currentStage.theme.tag.replace(/^.*?主場・/, ''))}</span>
        </div>
        {(guest || hostHint) && (
          <div className="rounded-xl border border-yellow-300/40 bg-yellow-300/15 px-4 py-1.5 text-sm font-bold text-yellow-200">
            {tc('僅房主（P1）可重新開始或回到主畫面')}
          </div>
        )}
        <div className="flex flex-wrap items-center justify-center gap-2">
          {buttons.map((b, idx) => {
            const disabled = !!b.hostOnly && guest
            return (
              <button
                key={b.label}
                type="button"
                disabled={disabled}
                onClick={b.onClick}
                title={disabled ? tc('僅房主可操作') : undefined}
                className={`${b.cls} whitespace-nowrap disabled:opacity-35 disabled:cursor-not-allowed ${disabled ? '' : btnRing(idx)}`}
              >
                {b.label}
              </button>
            )
          })}
        </div>
        <AudioControl focus={focusIdx >= navigableCount ? ((focusIdx === navigableCount ? 4 : 5) as 4 | 5) : null} />
        <TouchEditBtn />
      </div>

      {showPauseSettings && (
        <div data-cursor-ui className="ui-fade fixed inset-0 z-[80] flex items-center justify-center bg-black/85 backdrop-blur-md p-2 sm:p-4" onClick={() => setShowPauseSettings(false)}>
          <div className="ui-pop max-h-[94dvh] w-full max-w-xl overflow-y-auto rounded-xl border border-yellow-300/40 bg-zinc-950 p-3.5 sm:p-4 text-white shadow-2xl" onClick={(e) => e.stopPropagation()}>
            <div className="mb-3 flex items-center justify-between border-b border-white/15 pb-2">
              <div className="flex items-center gap-2">
                <h2 className="font-display text-base sm:text-lg font-extrabold">{t('settings.title')}</h2>
              </div>
              <button type="button" onClick={() => { sfx('ui'); setShowPauseSettings(false) }} className="arcade-btn-ghost px-2.5 py-0.5 text-xs font-bold"><Icon n="close" /></button>
            </div>
            <div className="flex flex-col gap-2 text-xs sm:text-sm">
              <div className="flex items-center justify-between gap-2 rounded-xl bg-white/5 px-2.5 py-1.5">
                <div className="font-black">{t('settings.audio')}</div>
                <AudioControl />
              </div>
              <KeyBindEditor />
              <ControlPresetsRow />
              <div className="flex items-center justify-between gap-2 rounded-xl bg-white/5 px-2.5 py-1.5">
                <div className="font-black">{t('settings.lang')}</div>
                <div className="flex gap-1">
                  {LANGS.map((l) => (
                    <button key={l.id} type="button" onClick={() => { sfx('ui'); setLang(l.id) }} className={`rounded-full px-3 py-0.5 text-xs font-black transition [@media(pointer:coarse)]:py-2 ${lang === l.id ? 'bg-yellow-300 text-black' : 'bg-white/15 text-white/70 hover:bg-white/25'}`}>{l.label}</button>
                  ))}
                </div>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-white/5 px-2.5 py-1.5">
                <div className="font-black">{t('settings.quality')}</div>
                <div className="flex gap-1">
                  {(['auto', 'low', 'mid', 'high'] as const).map((q) => (
                    <button key={q} type="button" onClick={() => { sfx('ui'); setQuality(q) }} className={`rounded-full px-3 py-0.5 text-xs font-black transition [@media(pointer:coarse)]:py-2 ${quality === q ? 'bg-yellow-300 text-black' : 'bg-white/15 text-white/70 hover:bg-white/25'}`}>{t(('quality.' + q) as I18nKey)}</button>
                  ))}
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => { sfx('ui'); setShowPauseSettings(false) }}
              className="mt-3 w-full rounded-xl bg-yellow-300 py-1.5 text-sm font-black text-black hover:bg-yellow-200 transition [@media(pointer:coarse)]:py-3"
            >
              {t('settings.done')}
            </button>
          </div>
        </div>
      )}
    </div>
  )
}

/** 連線列的玩家頭貼：滑過顯示 P 幾與名字（沒頭貼時用預設頭像） */
function SlotAvatar({ slot, label }: { slot: FighterId; label?: string }) {
  const prof = useNetStore((s) => s.profiles[slot])
  const mine = useProfileStore()
  const teamMode = useGameStore((s) => s.teamMode)
  const teamIdx = useGameStore((s) => s.teams[slot] ?? 0)
  const slotCol = teamMode ? TEAM_META[teamIdx % TEAM_META.length].color : PLAYER_COLORS[slot]
  const isMe = !!label && (label === '你' || label === tc('你'))
  const name = (isMe ? mine.nickname : prof?.name) || slot.toUpperCase()
  const avatar = isMe ? mine.avatarDataUrl : prof?.avatar
  return (
    <span className="group relative inline-flex">
      <span className="flex h-8 w-8 [@media(pointer:fine)]:h-10 [@media(pointer:fine)]:w-10 items-center justify-center overflow-hidden rounded-full border-2 bg-slate-800 text-xs font-black text-white" style={{ borderColor: slotCol }}>
        {avatar ? <img src={avatar} alt="" className="h-full w-full object-cover" /> : <DefaultAvatar seed={name} />}
      </span>
      <span className="pointer-events-none absolute left-1/2 top-full z-50 mt-1 -translate-x-1/2 whitespace-nowrap rounded-lg border border-white/25 bg-black/90 px-2 py-1 text-xs [@media(pointer:fine)]:text-sm font-bold text-white opacity-0 shadow-lg transition group-hover:opacity-100">
        <span style={{ color: slotCol }}>{slot.toUpperCase()}</span> {name}{isMe ? tc('（你）') : ''}
      </span>
    </span>
  )
}

/** 鍵盤按鍵綁定（P1 用鍵盤）：設定裡一列按鈕，按下去跳出視窗；在視窗裡點一格，再按想要的鍵；Esc 取消 */
/** 「最近使用」只記錄真的打完一整場的角色：對局結束（phase 變成 ended）時，記下這台裝置玩家用的角色 */
useGameStore.subscribe((s, prev) => {
  if (s.phase !== 'ended' || prev.phase === 'ended') return
  const net = useNetStore.getState()
  const slot: FighterId = net.role === 'guest' ? (net.mySlot ?? 'p2') : 'p1'
  const id = s.selection[slot]
  if (!id) return
  try {
    const old = JSON.parse(localStorage.getItem('smash.recent.v1') ?? '[]')
    const list: string[] = Array.isArray(old) ? old : []
    localStorage.setItem('smash.recent.v1', JSON.stringify([id, ...list.filter((x) => x !== id)].slice(0, 6)))
  } catch { /* ignore */ }
})

type RulePreset = {
  name?: string
  stockCount: number; teamMode: boolean; teamCount: number; suddenDeath: boolean; killMode: boolean; killTarget: number
  timedMode: boolean; timeLimitSec: number; timeoutSDEnabled: boolean; ballMode: 'off' | 'on' | 'start'; cpuDefault: number
}
const PRESET_KEY = 'smash.rulepresets.v1'
const loadPresets = (): (RulePreset | null)[] => {
  try {
    const v = JSON.parse(localStorage.getItem(PRESET_KEY) ?? '[]')
    return Array.from({ length: 5 }, (_, i) => (v && typeof v[i] === 'object' && v[i] ? (v[i] as RulePreset) : null))
  } catch { return Array(5).fill(null) }
}

function TrainingToggleBtn() {
  const enabled = useTrainingStore((s) => s.enabled)
  const setEnabled = useTrainingStore((s) => s.setEnabled)
  return (
    <button
      type="button"
      onClick={() => { sfx('ui'); setEnabled(!enabled) }}
      className={
        enabled
          ? 'arcade-btn-primary px-2.5 py-1 text-[11px] [@media(pointer:fine)]:text-base font-black'
          : 'arcade-btn-ghost px-2.5 py-1 text-[11px] [@media(pointer:fine)]:text-base font-bold'
      }
      title={tc('切換訓練模式（無限復活、假人反制、判定框與 DI 軌跡、存讀站位）')}
    >
      {enabled ? tc('訓練模式：開') : tc('訓練模式')}
    </button>
  )
}

/** 規則存檔：最多 5 個，存在這台裝置的 localStorage（不含音量、按鍵、角色與地圖） */
function RulePresets() {
  const t = useT()
  const [open, setOpen] = useState(false)
  const [slots, setSlots] = useState<(RulePreset | null)[]>(loadPresets)
  const [drafts, setDrafts] = useState<string[]>(['', '', '', '', ''])
  const persist = (n: (RulePreset | null)[]) => {
    setSlots(n)
    try { localStorage.setItem(PRESET_KEY, JSON.stringify(n)) } catch { /* ignore */ }
  }
  const save = (i: number) => {
    if (slots[i] && !window.confirm(t('preset.overwrite'))) return
    const g = useGameStore.getState()
    const snap: RulePreset = {
      name: (slots[i]?.name ?? drafts[i]).trim().slice(0, 12) || undefined,
      stockCount: g.stockCount, teamMode: g.teamMode, teamCount: g.teamCount, suddenDeath: g.suddenDeath, killMode: g.killMode, killTarget: g.killTarget,
      timedMode: g.timedMode, timeLimitSec: g.timeLimitSec, timeoutSDEnabled: g.timeoutSDEnabled, ballMode: g.ballMode, cpuDefault: g.cpuDefault,
    }
    sfx('ui')
    persist(slots.map((x, k) => (k === i ? snap : x)))
    setDrafts((d) => d.map((x, k) => (k === i ? '' : x)))
  }
  const rename = (i: number, name: string) => {
    const p = slots[i]
    if (p) persist(slots.map((x, k) => (k === i && x ? { ...x, name: name.slice(0, 12) } : x)))
    else setDrafts((d) => d.map((x, k) => (k === i ? name.slice(0, 12) : x)))
  }
  const load = (i: number) => {
    const p = slots[i]; if (!p) return
    const g = useGameStore.getState()
    sfx('select')
    g.setStockCount(p.stockCount); g.setTeamMode(p.teamMode); g.setTeamCount(p.teamCount); g.setSuddenDeath(p.suddenDeath)
    g.setKillMode(p.killMode); g.setKillTarget(p.killTarget); g.setTimedMode(p.timedMode); g.setTimeLimitSec(p.timeLimitSec)
    g.setTimeoutSDEnabled(p.timeoutSDEnabled); g.setBallMode(p.ballMode); g.setCpuDefault(p.cpuDefault)
  }
  const del = (i: number) => {
    if (!window.confirm(t('preset.delConfirm'))) return
    sfx('ui')
    persist(slots.map((x, k) => (k === i ? null : x)))
  }
  const sum = (p: RulePreset) => [
    p.killMode ? t('settings.killN', { n: p.killTarget }) : t('settings.stocksN', { n: p.stockCount }),
    p.timedMode ? `${Math.floor(p.timeLimitSec / 60)}:${String(p.timeLimitSec % 60).padStart(2, '0')}` : '',
    p.teamMode ? t('team.count', { n: p.teamCount }) : '',
    p.suddenDeath ? 'SD' : '',
    `Lv.${p.cpuDefault}`,
  ].filter(Boolean).join(' · ')
  const btn = 'rounded-full px-2.5 py-0.5 text-xs font-black transition [@media(pointer:coarse)]:py-2'
  const list = (
    <div className="flex flex-col gap-1.5">
      {slots.map((p, i) => (
        <div key={i} className="flex flex-col gap-0.5">
          <div className="flex items-center gap-1.5">
            <input
              type="text"
              maxLength={12}
              value={p ? (p.name ?? '') : drafts[i]}
              onChange={(e) => rename(i, e.target.value)}
              onKeyDown={(e) => e.stopPropagation()}
              placeholder={t('preset.slot', { n: i + 1 })}
              aria-label={t('preset.slot', { n: i + 1 })}
              className="min-w-0 flex-1 select-text rounded-md border border-white/20 bg-zinc-900 px-2 py-0.5 text-xs font-bold text-white placeholder:text-white/60 focus:border-yellow-300 focus:outline-none [@media(pointer:coarse)]:py-2"
            />
            {p && <button type="button" onClick={() => load(i)} className={`${btn} bg-yellow-300 text-black`}>{t('preset.load')}</button>}
            <button type="button" onClick={() => save(i)} className={`${btn} bg-white/15 text-white hover:bg-white/25`}>{t('preset.save')}</button>
            {p && <button type="button" onClick={() => del(i)} className={`${btn} bg-white/10 text-white/70 hover:bg-white/25`}>{t('preset.del')}</button>}
          </div>
          <span className={`truncate pl-0.5 text-[11px] ${p ? 'text-white/80' : 'text-white/60'}`}>{p ? sum(p) : t('preset.empty')}</span>
        </div>
      ))}
    </div>
  )
  return (
    <>
      <button
        type="button"
        onClick={() => { sfx('ui'); setOpen(true) }}
        className="arcade-btn-ghost px-2.5 py-1 text-[11px] [@media(pointer:fine)]:text-base font-bold"
      >
        {t('preset.open')}
      </button>
      {open && (
        <div data-cursor-ui className="ui-fade fixed inset-0 z-[80] flex items-center justify-center bg-black/80 backdrop-blur-sm p-2 sm:p-4" onClick={() => setOpen(false)}>
          <div className="ui-pop max-h-[94dvh] w-full max-w-md overflow-y-auto rounded-xl border border-yellow-300/40 bg-zinc-950 p-3.5 sm:p-4 text-white" onClick={(e) => e.stopPropagation()}>
            <div className="mb-3 flex items-center justify-between border-b border-white/15 pb-2">
              <h2 className="font-display text-base sm:text-lg font-extrabold">{t('preset.title')}</h2>
              <button type="button" onClick={() => { sfx('ui'); setOpen(false) }} className="arcade-btn-ghost px-2.5 py-0.5 text-xs font-bold"><Icon n="close" /></button>
            </div>
            <div className="text-xs sm:text-sm">{list}</div>
            <button type="button" onClick={() => { sfx('ui'); setOpen(false) }} className="mt-3 w-full rounded-xl bg-yellow-300 py-1.5 text-sm font-black text-black hover:bg-yellow-200 transition [@media(pointer:coarse)]:py-3">{t('settings.done')}</button>
          </div>
        </div>
      )}
    </>
  )
}


function ControlPresetsRow() {
  useLangStore((s) => s.lang)
  const [slots, setSlots] = useState(() => loadControlPresets())
  const [toast, setToast] = useState<string | null>(null)
  const [editingIdx, setEditingIdx] = useState<number | null>(null)
  const [draftName, setDraftName] = useState('')

  useEffect(() => {
    const sync = () => setSlots(loadControlPresets())
    window.addEventListener('smash-controls-updated', sync)
    return () => window.removeEventListener('smash-controls-updated', sync)
  }, [])

  const flash = (msg: string) => {
    setToast(msg)
    window.setTimeout(() => setToast((cur) => (cur === msg ? null : cur)), 1600)
  }

  return (
    <div className="sm:col-span-2 rounded-xl bg-white/5 px-2.5 py-2 space-y-1.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="font-black text-xs sm:text-sm text-yellow-200">{tc('控制配置預設組（自動與登入帳號同步）')}</div>
        <div className="flex items-center gap-1.5">
          {toast && <span className="text-[11px] font-black text-emerald-300">{toast}</span>}
          <button
            type="button"
            onClick={() => { sfx('ui'); saveActiveControls(); flash(tc('✓ 已儲存！')) }}
            className="rounded-full bg-emerald-500/85 px-3 py-0.5 text-xs font-black text-white hover:bg-emerald-400 transition"
          >
            {tc('儲存配置')}
          </button>
        </div>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-5 gap-1.5">
        {slots.map((slot, idx) => {
          const title = slot?.name ?? tc('預設配置 #{n}', { n: idx + 1 })
          return (
            <div key={idx} className="flex flex-col gap-1 rounded-lg border border-white/15 bg-black/45 p-1.5 text-[11px]">
              {editingIdx === idx ? (
                <input
                  type="text"
                  autoFocus
                  maxLength={16}
                  value={draftName}
                  placeholder={tc('輸入預設名稱')}
                  onChange={(e) => setDraftName(e.target.value)}
                  onKeyDown={(e) => {
                    e.stopPropagation()
                    if (e.key === 'Enter') {
                      if (draftName.trim()) setSlots(renameControlPreset(idx, draftName.trim()))
                      setEditingIdx(null)
                    } else if (e.key === 'Escape') {
                      setEditingIdx(null)
                    }
                  }}
                  onBlur={() => {
                    if (draftName.trim()) setSlots(renameControlPreset(idx, draftName.trim()))
                    setEditingIdx(null)
                  }}
                  className="w-full select-text rounded border border-yellow-300/60 bg-black/80 px-1.5 py-0.5 text-[11px] font-bold text-white focus:outline-none"
                />
              ) : (
                <div className="flex items-center justify-between gap-1">
                  <span className={`truncate font-black ${slot ? 'text-white' : 'text-white/40'}`} title={title}>
                    {slot ? (slot.name || title) : tc('目前未儲存自訂預設')}
                  </span>
                  {slot && (
                    <button
                      type="button"
                      title={tc('重新命名')}
                      onClick={() => { setDraftName(slot.name ?? ''); setEditingIdx(idx) }}
                      className="shrink-0 text-[10px] text-white/50 hover:text-yellow-300"
                    >
                      ✎
                    </button>
                  )}
                </div>
              )}
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  disabled={!slot}
                  onClick={() => { if (slot && applyControlPreset(idx)) { sfx('select'); flash(tc('已套用「{name}」', { name: slot.name ?? title })) } }}
                  className={`flex-1 rounded px-1.5 py-0.5 font-black transition ${slot ? 'bg-sky-500/80 text-white hover:bg-sky-400' : 'bg-white/5 text-white/25 cursor-default'}`}
                >
                  {tc('載入')}
                </button>
                <button
                  type="button"
                  title={slot ? tc('覆蓋儲存') : tc('儲存至槽位')}
                  onClick={() => { sfx('ui'); const next = saveControlPreset(idx, slot?.name); setSlots(next); flash(tc('已儲存到「{name}」', { name: next[idx]?.name ?? title })) }}
                  className="flex-1 rounded bg-yellow-300/85 px-1.5 py-0.5 font-black text-black hover:bg-yellow-300 transition"
                >
                  {tc('存')}
                </button>
                {slot && (
                  <button
                    type="button"
                    title={tc('刪除預設組')}
                    onClick={() => { sfx('ui'); setSlots(deleteControlPreset(idx)) }}
                    className="rounded bg-rose-500/30 px-1.5 py-0.5 font-black text-rose-200 hover:bg-rose-500/50 transition"
                  >
                    ✕
                  </button>
                )}
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}

function KeyBindEditor() {
  const t = useT()
  const [, bump] = useState(0)
  const [open, setOpen] = useState(false)
  const [wait, setWait] = useState<KeyAction | null>(null)
  const [savedToast, setSavedToast] = useState(false)
  useEffect(() => {
    if (!open) return
    const h = (e: KeyboardEvent) => {
      e.preventDefault(); e.stopPropagation(); e.stopImmediatePropagation()
      if (wait) {
        if (e.code !== 'Escape' && e.code) { setKeyBind(wait, e.code); saveActiveControls(); sfx('ui') }
        setWait(null); bump((n) => n + 1)
      } else if (e.code === 'Escape') setOpen(false)
    }
    window.addEventListener('keydown', h, true)
    return () => window.removeEventListener('keydown', h, true)
  }, [open, wait])
  useEffect(() => {
    const sync = () => bump((n) => n + 1)
    window.addEventListener('smash-controls-updated', sync)
    return () => window.removeEventListener('smash-controls-updated', sync)
  }, [])
  const binds = getKeyBinds()
  return (
    <div className="sm:col-span-2 flex items-center justify-between gap-2 rounded-xl bg-white/5 px-2.5 py-1.5 [@media(pointer:coarse)]:hidden">
      <div className="font-black">{t('key.title')}</div>
      <button type="button" onClick={() => { sfx('ui'); setOpen(true) }} className="rounded-full bg-yellow-300 px-4 py-1 text-sm font-black text-black hover:brightness-110">{t('key.adjust')}</button>
      {open && (
        <div data-cursor-ui className="ui-fade fixed inset-0 z-[90] flex items-center justify-center bg-black/80 backdrop-blur-sm p-4" onClick={() => { setWait(null); setOpen(false) }}>
          <div className="ui-pop w-full max-w-xl rounded-3xl border border-yellow-300/40 bg-zinc-950 p-4 text-white" onClick={(e) => e.stopPropagation()}>
            <div className="mb-3 flex items-center justify-between border-b border-white/15 pb-2">
              <h2 className="text-lg font-black">{t('key.modal')}</h2>
              <button type="button" onClick={() => { setWait(null); setOpen(false) }} className="arcade-btn-ghost px-3 py-1 text-sm font-bold">{t('key.close')}</button>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
              {KEY_ACTIONS.map((a) => (
                <button
                  key={a.id}
                  type="button"
                  onClick={() => { sfx('ui'); setWait(wait === a.id ? null : a.id) }}
                  className={`rounded-xl border px-2 py-2 text-center font-bold transition ${wait === a.id ? 'border-yellow-300 bg-yellow-300 text-black animate-pulse' : 'border-white/15 bg-white/10 hover:bg-white/20'}`}
                >
                  <div className="text-xs opacity-70">{t(('act.' + a.id) as I18nKey)}</div>
                  <div className="text-base font-black">{wait === a.id ? t('key.press') : (binds[a.id] ?? []).map(keyLabel).join(' / ')}</div>
                </button>
              ))}
            </div>
            <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
              <div className="text-xs text-white/60">{wait ? t('key.hintWait') : t('key.hint')}</div>
              <div className="flex items-center gap-2">
                <button type="button" onClick={() => { sfx('ui'); resetKeyBinds(); saveActiveControls(); setWait(null); bump((n) => n + 1) }} className="rounded-full bg-white/15 px-4 py-1 text-sm font-black text-orange-300 hover:bg-white/25">{t('key.reset')}</button>
                <button type="button" onClick={() => { sfx('select'); saveActiveControls(); setSavedToast(true); setTimeout(() => setSavedToast(false), 1500) }} className="rounded-full bg-emerald-500 px-4 py-1 text-sm font-black text-white hover:bg-emerald-400 transition">{savedToast ? tc('✓ 已儲存！') : tc('儲存配置')}</button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

function AudioControl({ focus = null }: { focus?: 4 | 5 | null } = {}) {
  const t = useT()
  const muted = useAudioStore((s) => s.muted)
  const bgmMuted = useAudioStore((s) => s.bgmMuted)
  const volume = useAudioStore((s) => s.volume)
  const bgmVolume = useAudioStore((s) => s.bgmVolume)
  const setMuted = useAudioStore((s) => s.setMuted)
  const setBgmMuted = useAudioStore((s) => s.setBgmMuted)
  const setVolume = useAudioStore((s) => s.setVolume)
  const setBgmVolume = useAudioStore((s) => s.setBgmVolume)
  const musicOff = bgmMuted

  return (
    <div className={`flex items-center gap-2 rounded-full bg-black/60 px-3 py-1.5 text-xs text-white/90 backdrop-blur shadow-md ring-1 select-none ring-white/10`}>
      {/* 音樂：圖示切換 BGM 開關，滑桿調音樂音量 */}
      <button
        type="button"
        onClick={() => setBgmMuted(!bgmMuted)}
        className={`text-sm font-bold hover:scale-110 active:scale-95 transition-all ${musicOff || bgmVolume === 0 ? 'opacity-40 line-through' : ''}`}
        title={tc('切換背景音樂 BGM（亦可按鍵盤 B）')}
      >
        {t('audio.music')}
      </button>
      <span className="hidden items-center gap-1 [@media(pointer:coarse)]:flex">
        <button type="button" aria-label="-" onClick={() => { const v = Math.max(0, Math.round(((musicOff ? 0 : bgmVolume) - 0.1) * 10) / 10); setBgmVolume(v) }} className="h-9 w-9 rounded-full bg-white/15 text-base font-black active:scale-95">－</button>
        <span className="w-10 text-center font-mono text-sm font-bold text-white">{Math.round((musicOff ? 0 : bgmVolume) * 100)}</span>
        <button type="button" aria-label="+" onClick={() => { const v = Math.min(1, Math.round(((musicOff ? 0 : bgmVolume) + 0.1) * 10) / 10); setBgmVolume(v); if (bgmMuted) setBgmMuted(false) }} className="h-9 w-9 rounded-full bg-white/15 text-base font-black active:scale-95">＋</button>
      </span>
      <input
        type="range" min={0} max={1} step={0.05}
        value={musicOff ? 0 : bgmVolume}
        onChange={(e) => {
          const v = parseFloat(e.target.value)
          setBgmVolume(v)
          if (v > 0 && bgmMuted) setBgmMuted(false)
        }}
        className={`h-1.5 w-16 [@media(pointer:coarse)]:hidden cursor-pointer accent-sky-400 transition-transform ${focus === 4 ? 'outline outline-2 outline-yellow-300 scale-125' : focus === 5 ? 'opacity-40' : ''}`}
        title={tc('音樂音量: {n}%', { n: Math.round((musicOff ? 0 : bgmVolume) * 100) })}
      />
      <span className="w-8 text-right font-mono text-[12px] text-white/70 [@media(pointer:coarse)]:hidden">{musicOff ? '0%' : `${Math.round(bgmVolume * 100)}%`}</span>
      <span className="h-4 w-px bg-white/20" />
      {/* 音效：圖示切換音效靜音，滑桿調音效音量 */}
      <button
        type="button"
        onClick={() => setMuted(!muted)}
        className={`text-sm font-bold hover:scale-110 active:scale-95 transition-all ${muted || volume === 0 ? 'opacity-40 line-through' : ''}`}
        title={tc('切換音效靜音')}
      >
        {t('audio.sfx')}
      </button>
      <span className="hidden items-center gap-1 [@media(pointer:coarse)]:flex">
        <button type="button" aria-label="-" onClick={() => { const v = Math.max(0, Math.round(((muted ? 0 : volume) - 0.1) * 10) / 10); setVolume(v) }} className="h-9 w-9 rounded-full bg-white/15 text-base font-black active:scale-95">－</button>
        <span className="w-10 text-center font-mono text-sm font-bold text-white">{Math.round((muted ? 0 : volume) * 100)}</span>
        <button type="button" aria-label="+" onClick={() => { const v = Math.min(1, Math.round(((muted ? 0 : volume) + 0.1) * 10) / 10); setVolume(v); if (muted) setMuted(false) }} className="h-9 w-9 rounded-full bg-white/15 text-base font-black active:scale-95">＋</button>
      </span>
      <input
        type="range" min={0} max={1} step={0.05}
        value={muted ? 0 : volume}
        onChange={(e) => {
          const v = parseFloat(e.target.value)
          setVolume(v)
          if (muted && v > 0) setMuted(false)
        }}
        className={`h-1.5 w-16 [@media(pointer:coarse)]:hidden cursor-pointer accent-yellow-400 transition-transform ${focus === 5 ? 'outline outline-2 outline-yellow-300 scale-125' : focus === 4 ? 'opacity-40' : ''}`}
        title={tc('音效音量: {n}%', { n: Math.round((muted ? 0 : volume) * 100) })}
      />
      <span className="w-8 text-right font-mono text-[12px] text-white/70 [@media(pointer:coarse)]:hidden">{muted ? '0%' : `${Math.round(volume * 100)}%`}</span>
    </div>
  )
}

function ProfileModal({ onClose }: { onClose: () => void }) {
  const { uid, username, nickname, avatarDataUrl, wins, losses, totalKos, register, login, changePassword, logoutAll, logout, setNickname, setAvatar, resetStats } = useProfileStore()
  const [nameInput, setNameInput] = useState(nickname)
  const [authMode, setAuthMode] = useState<'login' | 'register'>('login')
  const [authUser, setAuthUser] = useState('')
  const [authPass, setAuthPass] = useState('')
  const [authPass2, setAuthPass2] = useState('')
  const [authNick, setAuthNick] = useState('')
  const [authErr, setAuthErr] = useState<string | null>(null)
  const [showSec, setShowSec] = useState(false)
  const [curPass, setCurPass] = useState('')
  const [newPass, setNewPass] = useState('')
  const [newPass2, setNewPass2] = useState('')
  const [secErr, setSecErr] = useState<string | null>(null)
  const [secOk, setSecOk] = useState<string | null>(null)
  const [secBusy, setSecBusy] = useState(false)
  const [confirmLogoutAll, setConfirmLogoutAll] = useState(false)
  const [copied, setCopied] = useState(false)
  const [err, setErr] = useState<string | null>(null)
  const total = wins + losses
  const winRate = total > 0 ? Math.round((wins / total) * 100) : 0
  const regPwInfo = authMode === 'register' && authPass ? validatePasswordStrength(authPass, authUser) : null
  const chPwInfo = newPass ? validatePasswordStrength(newPass, username ?? undefined) : null

  useEffect(() => {
    setNameInput(nickname)
  }, [nickname])

  useEffect(() => {
    return () => {
      setAuthPass('')
      setAuthPass2('')
      setCurPass('')
      setNewPass('')
      setNewPass2('')
    }
  }, [])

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

  const [authBusy, setAuthBusy] = useState(false)
  const handleAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (authBusy) return
    setAuthErr(null)
    if (authMode === 'register' && authPass !== authPass2) {
      setAuthErr('兩次輸入的密碼不一致')
      return
    }
    setAuthBusy(true)
    const res = await (authMode === 'login'
      ? login(authUser, authPass)
      : register(authUser, authPass, authNick))
    setAuthBusy(false)
    if (!res.ok) {
      setAuthErr(res.error)
      return
    }
    sfx('ui')
    setAuthUser('')
    setAuthPass('')
    setAuthPass2('')
    setAuthNick('')
  }

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault()
    if (secBusy) return
    setSecErr(null)
    setSecOk(null)
    if (newPass !== newPass2) {
      setSecErr('兩次輸入的新密碼不一致')
      return
    }
    setSecBusy(true)
    const res = await changePassword(curPass, newPass)
    setSecBusy(false)
    if (!res.ok) {
      setSecErr(res.error ?? '修改密碼失敗')
      return
    }
    sfx('ui')
    setCurPass('')
    setNewPass('')
    setNewPass2('')
    setSecOk('密碼已更新，其他裝置的登入狀態已全面登出')
  }

  const handleLogoutAll = async () => {
    if (secBusy) return
    setSecErr(null)
    setSecOk(null)
    setSecBusy(true)
    const res = await logoutAll()
    setSecBusy(false)
    if (!res.ok) {
      setSecErr(res.error ?? '登出失敗')
      setConfirmLogoutAll(false)
      return
    }
    sfx('ui')
    setConfirmLogoutAll(false)
    setShowSec(false)
    setCurPass('')
    setNewPass('')
    setNewPass2('')
  }

  const isLoggedIn = !!username && uid !== 'GUEST'

  const handleUpload = async (file: File | null) => {
    if (!file) return
    if (!isLoggedIn) {
      setErr(tc('請先登入帳號後才能更換頭貼'))
      return
    }
    try {
      setErr(null)
      const dataUrl = await resizeAvatarFile(file)
      setAvatar(dataUrl)
      sfx('ui')
    } catch (e: any) {
      setErr(e?.message ?? tc('上傳失敗'))
    }
  }

  return (
    <div className="ui-fade pointer-events-auto absolute inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4" onClick={onClose}>
      <div className="ui-pop w-full max-w-md max-h-[92vh] overflow-y-auto rounded-2xl border-2 border-white/20 bg-black/80 backdrop-blur-md p-5 text-white shadow-2xl space-y-4" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between border-b border-white/10 pb-3">
          <div className="flex items-center gap-2">
            <span className="text-base font-black tracking-wider"><Icon n="user" /> {tc('玩家帳號與戰績紀錄')}</span>
          </div>
          <button type="button" onClick={onClose} className="rounded-xl border border-white/20 bg-white/10 px-3 py-1 text-xs font-bold hover:bg-white/20">{tc('✕ 關閉')}</button>
        </div>

        {/* UID 顯示列 */}
        <div className="flex items-center justify-between rounded-xl border border-cyan-400/25 bg-cyan-950/30 px-3 py-2">
          <div className="flex items-center gap-2 text-xs">
            <span className="rounded bg-cyan-400/20 px-1.5 py-0.5 font-mono font-black text-cyan-300">UID</span>
            <span className="font-mono text-sm font-black tracking-wider text-white">{uid}</span>
            {username ? (
              <span className="text-[13px] text-emerald-300">{tc('· 帳號：{u}', { u: username })}</span>
            ) : (
              <span className="text-[13px] text-amber-300">{tc('· 訪客模式')}</span>
            )}
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={handleCopyUid}
              className="rounded bg-white/10 px-2 py-0.5 text-[12px] font-bold hover:bg-white/20"
            >
              {copied ? tc('✓ 已複製') : tc('複製 UID')}
            </button>
            {username && (
              <button
                type="button"
                onClick={() => { sfx('ui'); logout() }}
                className="rounded bg-rose-500/25 px-2 py-0.5 text-[12px] font-bold text-rose-200 hover:bg-rose-500/40"
              >
                {tc('登出')}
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
                onClick={() => { setAuthMode('login'); setAuthErr(null); setAuthPass(''); setAuthPass2('') }}
                className={`flex-1 rounded-lg py-1 text-xs font-black transition ${authMode === 'login' ? 'bg-yellow-300 text-black' : 'bg-white/10 text-white/70 hover:bg-white/20'}`}
              >
                {tc('登入帳號')}
              </button>
              <button
                type="button"
                onClick={() => { setAuthMode('register'); setAuthErr(null); setAuthPass(''); setAuthPass2('') }}
                className={`flex-1 rounded-lg py-1 text-xs font-black transition ${authMode === 'register' ? 'bg-cyan-400 text-black' : 'bg-white/10 text-white/70 hover:bg-white/20'}`}
              >
                {tc('註冊新帳號 (取得 UID)')}
              </button>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <input
                type="text"
                autoComplete="username"
                placeholder={tc('帳號 (3~16位英數字)')}
                value={authUser}
                onChange={(e) => setAuthUser(e.target.value)}
                onKeyDown={(e) => e.stopPropagation()}
                maxLength={16}
                className="select-text rounded-lg border border-white/20 bg-black/40 px-2.5 py-1.5 text-xs text-white placeholder:text-white/60 focus:border-yellow-300 focus:outline-none"
              />
              <input
                type="password"
                autoComplete={authMode === 'login' ? 'current-password' : 'new-password'}
                placeholder={authMode === 'login' ? tc('密碼') : tc('密碼 (至少8位，含英數)')}
                value={authPass}
                onChange={(e) => setAuthPass(e.target.value)}
                onKeyDown={(e) => e.stopPropagation()}
                maxLength={128}
                className="select-text rounded-lg border border-white/20 bg-black/40 px-2.5 py-1.5 text-xs text-white placeholder:text-white/60 focus:border-yellow-300 focus:outline-none"
              />
            </div>
            {authMode === 'register' && (
              <>
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="password"
                    autoComplete="new-password"
                    placeholder={tc('確認密碼')}
                    value={authPass2}
                    onChange={(e) => setAuthPass2(e.target.value)}
                    onKeyDown={(e) => e.stopPropagation()}
                    maxLength={128}
                    className="select-text rounded-lg border border-white/20 bg-black/40 px-2.5 py-1.5 text-xs text-white placeholder:text-white/60 focus:border-cyan-300 focus:outline-none"
                  />
                  <input
                    type="text"
                    placeholder={tc('玩家暱稱（選填，預設同帳號）')}
                    value={authNick}
                    onChange={(e) => setAuthNick(e.target.value)}
                    onKeyDown={(e) => e.stopPropagation()}
                    maxLength={16}
                    className="select-text rounded-lg border border-white/20 bg-black/40 px-2.5 py-1.5 text-xs text-white placeholder:text-white/60 focus:border-cyan-300 focus:outline-none"
                  />
                </div>
                {regPwInfo && (
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="text-white/60">
                      {tc('密碼強度：')}
                      <strong className={regPwInfo.level === 'strong' ? 'text-emerald-400' : regPwInfo.level === 'medium' ? 'text-yellow-300' : 'text-rose-400'}>
                        {regPwInfo.level === 'strong' ? tc('強') : regPwInfo.level === 'medium' ? tc('中') : tc('弱')}
                      </strong>
                    </span>
                    {regPwInfo.error && <span className="text-rose-300">{tc(regPwInfo.error)}</span>}
                  </div>
                )}
              </>
            )}
            {authErr && <div className="text-xs font-bold text-rose-400">{tc(authErr)}</div>}
            <button
              type="submit"
              disabled={authBusy}
              className={`w-full rounded-lg py-1.5 text-xs font-black text-black transition disabled:opacity-60 ${authMode === 'login' ? 'bg-yellow-300 hover:bg-yellow-200' : 'bg-cyan-400 hover:bg-cyan-300'}`}
            >
              {authMode === 'login' ? tc('登入帳號') : tc('註冊並配發專屬 8 位數 UID')}
            </button>
          </form>
        )}

        <div className="flex items-center gap-4">
          <div className="relative h-20 w-20 shrink-0 overflow-hidden rounded-2xl border-2 border-yellow-300/80 bg-slate-900 flex items-center justify-center shadow-lg">
            {isLoggedIn && avatarDataUrl ? (
              <img src={avatarDataUrl} alt="avatar" className="h-full w-full object-cover" />
            ) : <DefaultAvatar seed={nickname} />}
          </div>
          <div className="flex-1 space-y-2">
            <label className="block text-[13px] font-bold text-white/60">{tc('玩家暱稱')}</label>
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
            {isLoggedIn ? (
              <>
                <div className="flex flex-wrap gap-2">
                  <label className="cursor-pointer rounded-lg bg-cyan-400 px-3 py-1 text-xs font-black text-black hover:bg-cyan-300 transition">
                    {tc('上傳頭貼')}
                    <input type="file" accept="image/*" className="hidden" onChange={(e) => { void handleUpload(e.target.files?.[0] ?? null); e.target.value = '' }} />
                  </label>
                  {avatarDataUrl && (
                    <button type="button" onClick={() => setAvatar(null)} className="rounded-lg bg-white/15 px-2.5 py-1 text-xs font-bold hover:bg-red-500/40">
                      {tc('移除頭貼')}
                    </button>
                  )}
                </div>
                <div className="text-[11px] text-white/45">{tc('支援圖片格式，檔案上限 2 MB（自動縮放為正方形）')}</div>
              </>
            ) : (
              <>
                <div className="flex flex-wrap gap-2">
                  <button type="button" disabled className="cursor-not-allowed rounded-lg bg-white/10 px-3 py-1 text-xs font-black text-white/40">
                    {tc('上傳頭貼')}
                  </button>
                </div>
                <div className="text-[11px] text-amber-300/80">{tc('訪客模式無法更換頭貼，請先登入帳號')}</div>
              </>
            )}
            {err && <div className="text-xs text-red-400">{tc(err)}</div>}
          </div>
        </div>

        <div className="grid grid-cols-4 gap-2 rounded-xl border border-white/10 bg-white/5 p-3 text-center">
          <div>
            <div className="text-[12px] text-white/55">{tc('勝場')}</div>
            <div className="text-xl font-black text-emerald-400 font-mono">{wins}</div>
          </div>
          <div>
            <div className="text-[12px] text-white/55">{tc('敗場')}</div>
            <div className="text-xl font-black text-rose-400 font-mono">{losses}</div>
          </div>
          <div>
            <div className="text-[12px] text-white/55">{tc('勝率')}</div>
            <div className="text-xl font-black text-yellow-300 font-mono">{winRate}%</div>
          </div>
          <div>
            <div className="text-[12px] text-white/55">{tc('總擊墜')}</div>
            <div className="text-xl font-black text-cyan-300 font-mono">{totalKos}</div>
          </div>
        </div>

        {isLoggedIn && (
          <div className="rounded-xl border border-white/15 bg-white/5 p-3 space-y-2.5">
            <button
              type="button"
              onClick={() => { sfx('ui'); setShowSec((v) => !v); setSecErr(null); setSecOk(null); setConfirmLogoutAll(false) }}
              className="flex w-full items-center justify-between text-xs font-black text-cyan-300 hover:text-cyan-200"
            >
              <span>🔒 {tc('帳號安全（修改密碼 / 登出所有裝置）')}</span>
              <span className="text-white/60">{showSec ? '▲' : '▼'}</span>
            </button>
            {showSec && (
              <div className="space-y-2.5 border-t border-white/10 pt-2.5">
                <form onSubmit={handleChangePassword} className="space-y-2">
                  <input
                    type="password"
                    autoComplete="current-password"
                    placeholder={tc('目前密碼')}
                    value={curPass}
                    onChange={(e) => setCurPass(e.target.value)}
                    onKeyDown={(e) => e.stopPropagation()}
                    maxLength={128}
                    className="w-full select-text rounded-lg border border-white/20 bg-black/40 px-2.5 py-1.5 text-xs text-white placeholder:text-white/60 focus:border-cyan-300 focus:outline-none"
                  />
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      type="password"
                      autoComplete="new-password"
                      placeholder={tc('新密碼 (至少8位，含英數)')}
                      value={newPass}
                      onChange={(e) => setNewPass(e.target.value)}
                      onKeyDown={(e) => e.stopPropagation()}
                      maxLength={128}
                      className="select-text rounded-lg border border-white/20 bg-black/40 px-2.5 py-1.5 text-xs text-white placeholder:text-white/60 focus:border-cyan-300 focus:outline-none"
                    />
                    <input
                      type="password"
                      autoComplete="new-password"
                      placeholder={tc('確認新密碼')}
                      value={newPass2}
                      onChange={(e) => setNewPass2(e.target.value)}
                      onKeyDown={(e) => e.stopPropagation()}
                      maxLength={128}
                      className="select-text rounded-lg border border-white/20 bg-black/40 px-2.5 py-1.5 text-xs text-white placeholder:text-white/60 focus:border-cyan-300 focus:outline-none"
                    />
                  </div>
                  {chPwInfo && (
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="text-white/60">
                        {tc('密碼強度：')}
                        <strong className={chPwInfo.level === 'strong' ? 'text-emerald-400' : chPwInfo.level === 'medium' ? 'text-yellow-300' : 'text-rose-400'}>
                          {chPwInfo.level === 'strong' ? tc('強') : chPwInfo.level === 'medium' ? tc('中') : tc('弱')}
                        </strong>
                      </span>
                      {chPwInfo.error && <span className="text-rose-300">{tc(chPwInfo.error)}</span>}
                    </div>
                  )}
                  {secErr && <div className="text-xs font-bold text-rose-400">{tc(secErr)}</div>}
                  {secOk && <div className="text-xs font-bold text-emerald-400">{tc(secOk)}</div>}
                  <button
                    type="submit"
                    disabled={secBusy}
                    className="w-full rounded-lg bg-cyan-400 py-1.5 text-xs font-black text-black hover:bg-cyan-300 transition disabled:opacity-60"
                  >
                    {tc('更新密碼')}
                  </button>
                </form>
                <div className="flex items-center justify-between border-t border-white/10 pt-2">
                  <span className="text-[11px] text-white/60">{tc('懷疑帳號被他人登入時可立即踢出所有裝置')}</span>
                  {confirmLogoutAll ? (
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        disabled={secBusy}
                        onClick={() => { void handleLogoutAll() }}
                        className="rounded-lg bg-rose-500 px-2.5 py-1 text-[11px] font-black text-white hover:bg-rose-400 disabled:opacity-60"
                      >
                        {tc('確定登出全部裝置？')}
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmLogoutAll(false)}
                        className="rounded-lg bg-white/15 px-2 py-1 text-[11px] font-bold text-white/80 hover:bg-white/25"
                      >
                        {tc('取消')}
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmLogoutAll(true)}
                      className="shrink-0 rounded-lg bg-rose-500/25 px-2.5 py-1 text-[11px] font-bold text-rose-200 hover:bg-rose-500/40"
                    >
                      {tc('登出所有裝置')}
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>
        )}

        <div className="flex items-center justify-between pt-1">
          <button type="button" onClick={() => { if (window.confirm(tc('重置後所有勝敗紀錄會清空，確定嗎？'))) resetStats() }} className="rounded-lg bg-white/10 px-3 py-1.5 text-xs text-white/60 hover:bg-red-500/30 hover:text-white">
            {tc('重置勝敗紀錄')}
          </button>
          <button type="button" onClick={onClose} className="rounded-lg bg-yellow-300 px-5 py-1.5 text-xs font-black text-black hover:bg-yellow-200">
            {tc('完成')}
          </button>
        </div>
      </div>
    </div>
  )
}

/** 計時賽倒數時鐘（電腦模式置頂，觸控模式對調至底部正中央；最後 5 秒中央大型倒數＋提示音）；平手進入 Sudden Death 後改顯示紅色 SUDDEN DEATH 橫幅 */
function MatchClock({ touchUi = false }: { touchUi?: boolean }) {
  const timedMode = useGameStore((s) => s.timedMode)
  const left = useGameStore((s) => s.matchTimeLeft)
  const sd = useGameStore((s) => s.timeoutSD)
  const gameFinish = useGameStore((s) => s.gameFinish)
  const lastBeepRef = useRef<number | null>(null)
  useEffect(() => {
    if (!timedMode || sd || gameFinish || left == null || left <= 0 || left > 5) {
      if (left == null || left > 5) lastBeepRef.current = null
      return
    }
    if (lastBeepRef.current !== left) {
      lastBeepRef.current = left
      sfx('ui')
    }
  }, [timedMode, sd, gameFinish, left])
  const posY = touchUi ? 'bottom-2' : 'top-2'
  const sizeCls = touchUi ? 'px-3.5 py-0.5 text-2xl' : 'px-5 py-0.5 text-3xl'
  if (sd) {
    return (
      <div className={`pointer-events-none absolute left-1/2 ${posY} z-30 -translate-x-1/2 animate-pulse rounded-full border-2 border-red-400 bg-red-600/85 ${sizeCls} font-black italic leading-none tracking-wide text-white shadow-lg`} style={{ textShadow: '0 2px 0 #000' }}>
        SUDDEN DEATH
      </div>
    )
  }
  if (!timedMode || left == null) return null
  const low = left <= 10
  return (
    <>
      <div className={`pointer-events-none absolute left-1/2 ${posY} z-30 -translate-x-1/2 rounded-xl border-2 ${sizeCls} font-black italic tabular-nums leading-none shadow-lg ${low ? 'animate-pulse border-red-400 bg-red-900/80 text-red-200' : 'border-white/30 bg-black/60 text-white'}`} style={{ textShadow: '0 2px 0 #000' }}>
        <svg viewBox="0 0 24 24" className="mr-1.5 inline-block h-[0.85em] w-[0.85em] align-[-0.05em]" fill="none" stroke={low ? '#fecaca' : '#facc15'} strokeWidth="2.6" strokeLinecap="round" aria-hidden="true"><circle cx="12" cy="13.5" r="8" /><path d="M12 13.5V8.5M9.5 2.5h5M12 2.5v3M19 6l1.5-1.5" /></svg>{Math.floor(left / 60)}:{String(left % 60).padStart(2, '0')}
      </div>
      {!gameFinish && left >= 1 && left <= 5 && (
        <div key={left} className="pointer-events-none fixed inset-0 z-30 flex items-center justify-center">
          <div
            className="animate-ping select-none font-black italic tabular-nums text-amber-300/90"
            style={{
              fontSize: 'clamp(5.5rem, 16vw, 10rem)',
              textShadow: '0 6px 24px rgba(0,0,0,0.85), 0 0 28px rgba(251,191,36,0.65)',
              animationDuration: '900ms',
              animationIterationCount: 1,
            }}
          >
            {left}
          </div>
        </div>
      )}
    </>
  )
}

export function HUD() {
  const [guideChar, setGuideChar] = useState<CharacterId | null>(null)
  const [guideDirect, setGuideDirect] = useState(false)
  const openGuide = useCallback((c: CharacterId, direct = false) => {
    setGuideDirect(direct)
    setGuideChar(c)
  }, [])
  const [showProfile, setShowProfile] = useState(false)
  const [showFriends, setShowFriends] = useState(false)
  const [showLeaderboard, setShowLeaderboard] = useState(false)
  const [showPauseAssign, setShowPauseAssign] = useState(false)
  useFriendsPresenceSync()
  const friendBadge = useFriendsStore((s) => s.incoming.length + s.roomInvites.length)
  const [menuWipeTick, setMenuWipeTick] = useState(0)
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
  usePauseControl(guideChar !== null || showProfile || showPauseAssign)
  // 結束暫停繼續對戰時，一併關閉暫停期間打開的教學／個人資料／手把配對視窗，不要蓋住戰鬥
  useEffect(() => {
    return useGameStore.subscribe((st, prev) => {
      if (prev.paused && !st.paused && st.phase === 'playing') { setGuideChar(null); setShowProfile(false); setShowPauseAssign(false) }
    })
  }, [])
  const profile = useProfileStore()
  const recordedRef = useRef(false)
  const cpuMapForTouch = useGameStore((st) => st.cpu)
  const allCpu = getActiveFighterIds().every((fid) => (cpuMapForTouch[fid] ?? 0) > 0) // 全員都是電腦：不需要操控按鈕
  const [showTouch, setShowTouch] = useState(() => {
    if (typeof window === 'undefined' || connectedPadCount() > 0) return false
    return window.matchMedia?.('(pointer: coarse)').matches || window.innerWidth < 768
  })

  const touchEditOn = useTouchEdit((st) => st.on)
  const touchUi = showTouch && !allCpu // 實際顯示觸控按鈕（玩家框的位置、大小也依此決定）
  useEffect(() => {
    // 自動偵測：最後一次使用的輸入裝置決定是否顯示觸控搖桿
    const off = () => setShowTouch(false)
    const onKey = (e: KeyboardEvent) => { if (e.code !== 'Tab') off() } // Tab 只是開關診斷面板，不代表改用鍵盤操作
    const onPointer = (e: PointerEvent) => setShowTouch(e.pointerType === 'touch')
    window.addEventListener('gamepadconnected', off)
    window.addEventListener('keydown', onKey)
    window.addEventListener('pointerdown', onPointer)
    const iv = window.setInterval(() => { if (connectedPadCount() > 0 && [...(navigator.getGamepads?.() ?? [])].some((p) => p?.buttons.some((b) => b.pressed))) off() }, 300)
    return () => {
      window.removeEventListener('gamepadconnected', off)
      window.removeEventListener('keydown', onKey)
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
  const studioIsolated = useSyncExternalStore(
    (cb) => isolatedStageManager.subscribe(cb),
    () => isolatedStageManager.isStudioIsolatedHudHidden(),
  )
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
  const resultGuest = useNetStore((s) => s.role) === 'guest'
  const tr = useT()
  const hostOnly = (fn: () => void) => () => { if (isGuestNow()) { sfx('block'); return } fn() }
  const restartMatch = hostOnly(() => { clearEntities(); clearFeathers(); start(); resetSimStage(); broadcastStart() })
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
          className={`pointer-events-auto absolute ${phase === 'menu' ? 'bottom-3 left-3 [@media(pointer:fine)]:origin-bottom-left' : 'top-3 right-3 [@media(pointer:fine)]:origin-top-right'} [@media(pointer:fine)]:scale-[1.4] z-30 flex items-center gap-2 rounded-full border border-white/20 bg-black/75 pl-1.5 pr-3 py-1 text-xs text-white shadow-lg backdrop-blur-md hover:border-yellow-300/70 transition`}
          title={tc('點擊編輯玩家頭貼與查看勝敗紀錄')}
        >
          <div className="h-7 w-7 overflow-hidden rounded-full border border-yellow-300/70 bg-slate-800 flex items-center justify-center shrink-0">
            {profile.username && profile.avatarDataUrl ? (
              <img src={profile.avatarDataUrl} alt="" className="h-full w-full object-cover" />
            ) : <DefaultAvatar seed={profile.nickname} />}
          </div>
          <div className="text-left leading-tight">
            <div className="flex items-center gap-1.5 font-black text-white">
              <span>{profile.nickname}</span>
              <span className="rounded bg-cyan-400/20 px-1 py-0.2 font-mono text-[9px] font-bold text-cyan-300">
                UID:{profile.uid}
              </span>
            </div>
            <div className="text-[10px] font-bold text-yellow-300">
              {tr('hud.profileWinLoss', { w: profile.wins, l: profile.losses })}
            </div>
          </div>
        </button>
      )}
      {phase === 'menu' && (
        <div className="pointer-events-auto absolute bottom-3 right-3 z-30 flex items-center gap-2 [@media(pointer:fine)]:scale-[1.2] [@media(pointer:fine)]:origin-bottom-right">
          <button
            type="button"
            onClick={() => { sfx('ui'); setShowLeaderboard(true) }}
            className="flex items-center gap-1.5 rounded-full border border-cyan-300/45 bg-black/85 px-4 py-2 text-xs font-black text-cyan-300 shadow-lg backdrop-blur-md hover:border-cyan-300 hover:bg-cyan-300 hover:text-black transition"
            title={tc('開啟全服與好友勝場排行榜')}
          >
            <span>{tc('排行榜')}</span>
          </button>
          <button
            type="button"
            onClick={() => { sfx('ui'); setShowFriends(true) }}
            className="flex items-center gap-1.5 rounded-full border border-yellow-300/50 bg-black/85 px-4 py-2 text-xs font-black text-yellow-300 shadow-lg backdrop-blur-md hover:border-yellow-300 hover:bg-yellow-300 hover:text-black transition"
            title={tc('開啟好友系統')}
          >
            <span>{tc('好友')}</span>
            {friendBadge > 0 && (
              <span className="flex h-4 min-w-[1rem] items-center justify-center rounded-full bg-red-500 px-1 text-[10px] font-black text-white animate-pulse">
                {friendBadge}
              </span>
            )}
          </button>
        </div>
      )}
      <RoomInviteToast />
      <FriendsModal open={showFriends} onClose={() => setShowFriends(false)} onOpenLogin={() => { setShowFriends(false); setShowProfile(true) }} />
      <LeaderboardModal open={showLeaderboard} onClose={() => setShowLeaderboard(false)} />
      {phase !== 'menu' && phase !== 'ended' && countdown !== 'VS' && (
        <div className={`absolute inset-x-0 z-[45] flex transition-opacity duration-150 ${ultCutin || studioIsolated ? 'opacity-0 invisible' : 'opacity-100'} ${playerCount > 2 ? 'flex-nowrap gap-1.5' : 'flex-wrap gap-6'} ${touchUi
          ? 'top-1.5 justify-center px-24 origin-top'
          : 'bottom-3 justify-center px-3'
          }`} style={touchUi ? { transform: 'scale(calc(var(--ui-s, 1) * 0.86))' } : undefined}>
          {activeIds.map((id) => (
            <Card key={id} id={id} u={ui[id]} compact={playerCount > 2 || touchUi} />
          ))}
        </div>
      )}
      {phase === 'playing' && !paused && touchUi && countdown !== 'VS' && !touchEditOn && <TouchControls />}
      {touchEditOn && (
        <div className="pointer-events-auto absolute inset-0 z-[60] bg-black/70">
          <TouchControls />
        </div>
      )}
      {phase === 'playing' && !paused && !gameFinish && showTouch && allCpu && (
        <button
          type="button"
          onPointerDown={(e) => { e.preventDefault(); requestSetPaused(true) }}
          style={{
            top: 'max(0.75rem, env(safe-area-inset-top))',
            left: 'max(0.75rem, env(safe-area-inset-left))',
          }}
          aria-label={tr('pause.title')}
          className="pointer-events-auto absolute z-30 rounded-full bg-black/65 border border-white/25 px-3 py-1.5 text-sm font-black text-white shadow [@media(pointer:fine)]:backdrop-blur"
        >
          <Icon n="pause" />
        </button>
      )}
      <PhaseWipe trigger={`${phase}:${countdown === 'VS' ? 'vs' : 'live'}:${menuWipeTick}`} />
      {phase === 'menu' && <Menu onGuide={openGuide} guideOpen={guideChar !== null} onStepChange={() => setMenuWipeTick((n) => n + 1)} />}
      <VirtualCursors active={phase === 'menu' || guideChar !== null || showProfile || showFriends || showLeaderboard || showPauseAssign || cursorUi} />
      <div className={`pointer-events-none absolute inset-0 transition-opacity duration-150 ${ultCutin || studioIsolated ? 'opacity-0 invisible' : 'opacity-100'}`}>
        {phase === 'playing' && countdown !== 'VS' && <MatchClock touchUi={touchUi} />}
        {phase === 'playing' && countdown !== 'VS' && <TeamStocksBar ui={ui} touchUi={touchUi} />}
        {phase === 'playing' && !paused && countdown !== 'VS' && <EdgeMarksOverlay />}
      </div>
      {phase === 'playing' && countdown === 'VS' && !paused && (() => {
        const gs = useGameStore.getState()
        const stg = resolveStage(gs.stageId, gs.stageForm)
        const n = activeIds.length
        const vsList = activeIds.map((fid) => {
          const charId = gs.fighters[fid]?.character ?? selection[fid]
          const color = gs.teamMode ? TEAM_META[(gs.teams[fid] ?? 0) % TEAM_META.length].color : PLAYER_COLORS[fid]
          return { id: fid, charId, color }
        })
        const rows = n <= 4 ? [vsList] : [vsList.slice(0, Math.ceil(n / 2)), vsList.slice(Math.ceil(n / 2))]
        return (
          <div className="pointer-events-none absolute inset-0 z-[85] overflow-hidden bg-black text-white select-none">
            <StagePreview id={stg.id} form={gs.stageForm} className="absolute inset-0 h-full w-full object-cover opacity-20 scale-105" />
            <div className="absolute inset-0 bg-gradient-to-b from-black/80 via-transparent to-black/95" />

            {/* 底層（z-0）：嚴格貼合螢幕內的響應式 1 列（<=4人）或 2 列（>=5人）角色主色背景面板 */}
            <div className="relative z-0 flex h-full w-full flex-col pb-16">
              {rows.map((rowList, ri) => (
                <div key={ri} className="flex flex-1 min-h-0 w-full">
                  {rowList.map((item, ci) => {
                    const isLeft = ci < Math.ceil(rowList.length / 2)
                    return (
                      <div
                        key={item.id}
                        className="relative flex-1 min-w-0 overflow-hidden border border-white/25"
                        style={{
                          background: `radial-gradient(circle at 50% 42%, ${item.color}cc 0%, ${item.color}55 48%, #000000 100%)`,
                          animation: `${isLeft ? 'uiSlideSkew' : 'uiPopIn'} 0.45s cubic-bezier(.16,.88,.3,1) both`,
                        }}
                      >
                        <div className="absolute inset-0 bg-gradient-to-t from-black/95 via-transparent to-black/35" />
                      </div>
                    )
                  })}
                </div>
              ))}
            </div>

            {/* 中層（z-10）：去背大尺寸 3D 角色全身渲染（先黑影登場，隨蹦聲爆亮現形；位於文字後方） */}
            <div
              className="pointer-events-none absolute inset-0 z-10 pb-16"
              style={{ animation: 'vsSilhouetteReveal 2.2s ease-out both' }}
            >
              <VsFighters3D fighters={vsList} />
            </div>

            {/* 閃爆揭露層（z-[15]）：配合蹦音效的瞬閃光暈 */}
            <div
              className="pointer-events-none absolute inset-0 z-[15]"
              style={{
                background: 'radial-gradient(circle at 50% 45%, rgba(254, 240, 138, 0.85) 0%, rgba(249, 115, 22, 0.4) 45%, transparent 78%)',
                animation: 'vsBoomFlash 2.2s ease-out both',
              }}
            />

            {/* 火光餘燼層（z-20）：由畫面底部飄出的暖色火光與上昇火星 */}
            <div className="pointer-events-none absolute inset-0 z-20 overflow-hidden">
              <div className="absolute inset-x-0 bottom-0 h-40 bg-gradient-to-t from-orange-500/45 via-amber-500/15 to-transparent" />
              {Array.from({ length: 32 }, (_, idx) => {
                const left = 2 + ((idx * 31 + (idx % 3) * 7) % 96)
                const size = 3 + (idx % 6)
                const dur = (1.1 + ((idx * 17) % 11) * 0.1).toFixed(2)
                const delay = (0.15 + ((idx * 23) % 25) * 0.05).toFixed(2)
                const dx = ((idx % 2 === 0 ? 1 : -1) * (10 + ((idx * 7) % 26))).toFixed(0)
                const colors = ['#fef08a', '#fde047', '#fb923c', '#f97316', '#ef4444']
                const col = colors[idx % colors.length]
                return (
                  <span
                    key={idx}
                    className="absolute rounded-full"
                    style={{
                      left: `${left}%`,
                      bottom: '-10px',
                      width: `${size}px`,
                      height: `${size}px`,
                      backgroundColor: col,
                      boxShadow: `0 0 ${size * 2.5}px ${col}, 0 0 ${size * 4.5}px #ea580c`,
                      '--dx': `${dx}px`,
                      animation: `vsEmberRise ${dur}s ease-out ${delay}s infinite`,
                    } as CSSProperties}
                  />
                )
              })}
            </div>

            {/* 文字名牌層（z-[25]）：置於 3D 模型前景，讓 3D 模型完整呈現在文字後方 */}
            <div className="pointer-events-none absolute inset-0 z-[25] flex h-full w-full flex-col pb-16">
              {rows.map((rowList, ri) => (
                <div key={ri} className="flex flex-1 min-h-0 w-full">
                  {rowList.map((item, ci) => {
                    const isLeft = ci < Math.ceil(rowList.length / 2)
                    return (
                      <div
                        key={item.id}
                        className="relative flex-1 min-w-0 overflow-hidden border border-transparent"
                        style={{ animation: `${isLeft ? 'uiSlideSkew' : 'uiPopIn'} 0.45s cubic-bezier(.16,.88,.3,1) both` }}
                      >
                        <div className="absolute inset-x-0 bottom-2 px-2 text-center">
                          <div className="inline-flex items-center gap-1 rounded-full border border-white/35 bg-black/80 px-2.5 py-0.5 text-[10px] sm:text-xs font-black backdrop-blur-sm">
                            <span className="h-2 w-2 rounded-full shrink-0" style={{ backgroundColor: item.color }} />
                            <span>{item.id.toUpperCase()}</span>
                            {gs.cpu[item.id] > 0 && <span className="text-white/75">· CPU</span>}
                          </div>
                          <div
                            className={`font-display mt-0.5 truncate font-black italic uppercase tracking-tight text-white drop-shadow-[0_4px_12px_rgba(0,0,0,0.98)] ${n <= 2 ? 'text-4xl sm:text-6xl' : n <= 4 ? 'text-2xl sm:text-4xl' : 'text-lg sm:text-2xl'}`}
                            style={{ WebkitTextStroke: n <= 4 ? '2px #000' : '1.5px #000', paintOrder: 'stroke fill' }}
                          >
                            {SHORT_NAMES[item.charId]}
                          </div>
                          <div className={`truncate font-bold text-white/75 drop-shadow ${n <= 4 ? 'text-xs sm:text-sm' : 'text-[11px]'}`}>
                            {charLocalName(item.charId)}
                          </div>
                        </div>
                      </div>
                    )
                  })}
                </div>
              ))}
            </div>

            {/* 整個底部滿版當作大地圖衝能讀取條（左到右滿版填滿，文字直接顯示在地圖衝能條上） */}
            <div className="pointer-events-none absolute inset-x-0 bottom-0 z-30 flex h-11 sm:h-14 w-full items-center justify-center overflow-hidden border-t-2 border-yellow-300/75 bg-black/90 shadow-[0_-6px_28px_rgba(0,0,0,0.9)]">
              {/* 進度填滿背景層（從最左緣掃到最右緣） */}
              <div
                className="pointer-events-none absolute inset-y-0 left-0"
                style={{
                  background: 'linear-gradient(90deg, rgba(234,179,8,0.88) 0%, rgba(250,204,21,0.94) 65%, rgba(254,240,138,1) 100%)',
                  boxShadow: '0 0 28px rgba(250,204,21,0.65)',
                  animation: 'vsLoadBar 2.15s cubic-bezier(.3,0,.2,1) both',
                }}
              />
              {/* 微微斜條紋光澤 */}
              <div
                className="pointer-events-none absolute inset-0 opacity-20"
                style={{
                  backgroundImage: 'repeating-linear-gradient(120deg, rgba(255,255,255,0.28) 0px, rgba(255,255,255,0.28) 10px, transparent 10px, transparent 26px)',
                }}
              />
              {/* 衝能條名稱＝地圖名稱（無 % 數） */}
              <div className="relative z-10 flex items-center gap-2.5 px-4 text-base sm:text-xl font-black tracking-wider text-white drop-shadow-[0_2px_6px_rgba(0,0,0,0.98)]">
                <span>{tc(stg.theme.name)}</span>
                {gs.stageForm !== 'normal' && (
                  <span className="rounded bg-black/80 px-2 py-0.5 text-[10px] sm:text-xs font-black text-yellow-300 uppercase border border-yellow-300/60">
                    {gs.stageForm === 'omega' ? tr('stage.form.omega') : tr('stage.form.battlefield')}
                  </span>
                )}
              </div>
            </div>
          </div>
        )
      })()}
      {phase === 'playing' && countdown && countdown !== 'VS' && !paused && (() => {
        const isSD = countdown === 'SUDDEN DEATH'
        const isGo = countdown === 'SMASH!!!' || isSD
        return (
          <div className="pointer-events-none absolute inset-0 z-40 flex items-center justify-center overflow-hidden">
            {/* 中央倒數衝擊環與立體斜切巨字（3 → 2 → 1 → Smash!!!，簡潔聚焦於場中央） */}
            <div key={countdown} className="relative flex items-center justify-center">
              <div
                className="cd-ring absolute left-1/2 top-1/2 h-44 w-44 sm:h-64 sm:w-64 rounded-full border-4"
                style={{ borderColor: isSD ? '#ef4444' : isGo ? '#fde047' : '#ffffff', boxShadow: isSD ? '0 0 45px #ef4444, inset 0 0 25px #f87171' : isGo ? '0 0 45px #facc15, inset 0 0 25px #fde047' : '0 0 30px rgba(255,255,255,0.7)' }}
              />
              {isGo && (
                <div
                  className="game-slash absolute left-1/2 top-1/2 h-6 sm:h-10 w-[120vw]"
                  style={{ background: isSD ? 'linear-gradient(90deg, transparent 0%, #ef4444 25%, #ffffff 50%, #dc2626 75%, transparent 100%)' : 'linear-gradient(90deg, transparent 0%, #fde047 25%, #ffffff 50%, #facc15 75%, transparent 100%)', boxShadow: isSD ? '0 0 36px #ef4444' : '0 0 36px #facc15' }}
                />
              )}
              <div
                className={`font-display cd-slam relative font-black italic tracking-tight text-white drop-shadow-[0_10px_28px_rgba(0,0,0,0.95)] ${isSD ? 'text-5xl sm:text-8xl' : isGo ? 'text-6xl sm:text-9xl' : 'text-7xl sm:text-9xl'}`}
                style={{ WebkitTextStroke: isGo ? '5px #000' : '6px #000', paintOrder: 'stroke fill' }}
              >
                {isSD ? (
                  <span className="text-red-500">SUDDEN DEATH</span>
                ) : isGo ? (
                  <>
                    Smash<span className="text-yellow-300">!!!</span>
                  </>
                ) : (
                  countdown
                )}
              </div>
            </div>
          </div>
        )
      })()}
      {phase === 'playing' && gameFinish && !paused && (() => {
        const gs = useGameStore.getState()
        const winId = gameFinish.winner
        const winChar = gs.fighters[winId]?.character ?? selection[winId]
        const teamOn = gs.teamMode
        const tm = TEAM_META[(gs.teams[winId] ?? 0) % TEAM_META.length]
        const winColor = teamOn ? tm.color : PLAYER_COLORS[winId]
        const isTimeUp = gs.timedMode && gs.matchTimeLeft === null && !gs.timeoutSD
        return (
          <div className="pointer-events-none absolute inset-0 z-40 flex items-center justify-center overflow-hidden">
            {/* 全畫面放射速度線與勝者代表色光暈 */}
            <div
              className="absolute inset-0"
              style={{
                background: `radial-gradient(circle at 50% 50%, transparent 18%, ${winColor}33 62%, rgba(0,0,0,0.84) 100%)`,
                backgroundImage: `repeating-conic-gradient(from 0deg at 50% 50%, rgba(255,255,255,0.12) 0deg 1.5deg, transparent 1.5deg 10deg), radial-gradient(circle at 50% 50%, transparent 20%, ${winColor}30 65%, rgba(0,0,0,0.86) 100%)`,
              }}
            />

            {/* 橫貫畫面的斜切爆閃光刃與震波環 */}
            <div
              className="game-slash absolute left-1/2 top-1/2 h-10 sm:h-16 w-[130vw]"
              style={{
                background: `linear-gradient(90deg, transparent 0%, ${winColor} 22%, #ffffff 50%, #fde047 78%, transparent 100%)`,
                boxShadow: `0 0 48px ${winColor}, 0 0 24px #ffffff`,
              }}
            />
            <div
              className="cd-ring absolute left-1/2 top-1/2 h-56 w-56 sm:h-80 sm:w-80 rounded-full border-4"
              style={{ borderColor: '#fde047', boxShadow: `0 0 60px ${winColor}, inset 0 0 30px #fde047` }}
            />

            {/* 正中央 Game!!! / Time Up!!! 終結巨字（與選地圖畫面 Smash!!! 同款白字＋黃色驚嘆號字體） */}
            <div className="relative flex flex-col items-center">
              <div
                className="font-display cd-slam text-7xl sm:text-9xl font-black italic tracking-tight text-white drop-shadow-[0_14px_34px_rgba(0,0,0,0.98)]"
                style={{ WebkitTextStroke: '5px #000', paintOrder: 'stroke fill' }}
              >
                {isTimeUp ? (
                  <>
                    Time Up<span className="text-yellow-300">!!!</span>
                  </>
                ) : (
                  <>
                    Game<span className="text-yellow-300">!!!</span>
                  </>
                )}
              </div>
            </div>
          </div>
        )
      })()}
      {phase === 'playing' && ultCutin && (() => {
        const lineText = ultCutin.line || ''
        let inQuote = false
        return (
          <div className="pointer-events-none absolute inset-0 z-[48] overflow-hidden" style={{ willChange: 'transform, opacity' }}>
            {/* 四周集中線與暗角（中央留白 100% 透空，單層合成避免遮罩重繪掉幀） */}
            <div
              className="pointer-events-none absolute inset-0"
              style={{
                background: `radial-gradient(circle at 50% 46%, transparent 34%, ${ultCutin.color}48 74%, rgba(0,0,0,0.88) 100%)`,
              }}
            />
            {!DEVICE.touch && <div
              className="pointer-events-none absolute inset-0"
              style={{
                background: `radial-gradient(circle at 50% 46%, rgba(255,255,255,0.4) 0%, ${ultCutin.color}77 55%, #ffffff 100%)`,
                animation: 'ultFlashPulse 0.32s ease-out both',
                willChange: 'opacity',
              }}
            />}
            {/* 集中線：由中央向外放射、隨特寫推進脈動（純 CSS 單層；觸控裝置略過閃光層以保住幀數） */}
            <div
              className="pointer-events-none absolute inset-0"
              style={{
                background: `repeating-conic-gradient(from 3deg at 50% 46%, ${ultCutin.color}cc 0deg 0.9deg, transparent 0.9deg 6.5deg)`,
                WebkitMaskImage: 'radial-gradient(circle at 50% 46%, transparent 26%, #000 78%)',
                maskImage: 'radial-gradient(circle at 50% 46%, transparent 26%, #000 78%)',
                animation: 'ultSpeedLines 0.42s ease-out both',
              }}
            />

            {/* 電影寬螢幕上黑邊 ＋ 左上招式名片 */}
            <div
              className="absolute inset-x-0 top-0 flex h-[11vh] min-h-[54px] items-center justify-between border-b-2 bg-black/95 px-5 sm:px-8"
              style={{
                borderColor: ultCutin.color,
                boxShadow: `0 6px 28px ${ultCutin.color}55`,
                animation: 'ultBarTop 0.24s cubic-bezier(.16,.88,.3,1) both',
              }}
            >
              <div className="flex flex-wrap items-center gap-2 sm:gap-3">
                <span className="rounded bg-yellow-300 px-2 py-0.5 text-[10px] sm:text-xs font-black tracking-[0.2em] text-black uppercase">
                  FINAL SMASH
                </span>
                <span className="text-lg sm:text-2xl font-black italic tracking-tight text-white">
                  {charFullName(ultCutin.charId)}
                </span>
                <span
                  className="rounded-md border px-2.5 py-0.5 text-xs sm:text-sm font-extrabold text-white"
                  style={{ borderColor: `${ultCutin.color}aa`, backgroundColor: `${ultCutin.color}44` }}
                >
                  {tc(ultCutin.skillName)}
                </span>
              </div>
              <span className="hidden sm:inline-block rounded border border-yellow-300/70 bg-black/80 px-2.5 py-0.5 text-xs font-black tracking-wider text-yellow-300">
                {ultCutin.ultStyle === 'catch'
                  ? `${tr('hud.ultCatch')}${ultCutin.caughtCount ? tr('hud.ultCaughtN', { n: ultCutin.caughtCount }) : ''}`
                  : ultCutin.ultStyle === 'charge'
                    ? tr('hud.ultCharge')
                    : tr('hud.ultBarrage')}
              </span>
            </div>

            {/* 電影寬螢幕下黑邊 ＋ 電影風格底部台詞字幕 */}
            <div
              className="absolute inset-x-0 bottom-0 flex min-h-[19vh] flex-col items-center justify-center px-5 pb-4 pt-3 text-center"
              style={{
                background: 'linear-gradient(to top, rgba(0,0,0,0.98) 0%, rgba(0,0,0,0.92) 76%, transparent 100%)',
                animation: 'ultBarBot 0.24s cubic-bezier(.16,.88,.3,1) both',
              }}
            >
              <div className="mb-1.5 flex items-center gap-2">
                <span className="h-1.5 w-6 rounded-full" style={{ backgroundColor: ultCutin.color, boxShadow: `0 0 10px ${ultCutin.color}` }} />
                <span className="text-[11px] sm:text-xs font-black tracking-[0.22em] uppercase" style={{ color: ultCutin.color }}>
                  {charLocalName(ultCutin.charId)}
                </span>
                <div className="flex items-end gap-0.5 opacity-85">
                  {[0, 1, 2].map((bi) => (
                    <span
                      key={bi}
                      className="inline-block w-1 rounded-full animate-[ultVoiceWave_0.55s_ease-in-out_infinite]"
                      style={{ height: '10px', backgroundColor: ultCutin.color, animationDelay: `${bi * 0.11}s` }}
                    />
                  ))}
                </div>
              </div>

              {ultCutin.origLine && (
                <div className="mb-0.5 max-w-4xl text-xs sm:text-sm font-bold tracking-wider text-yellow-200/90 drop-shadow-[0_2px_4px_rgba(0,0,0,0.95)]">
                  「{ultCutin.origLine}」
                </div>
              )}

              <div
                className="max-w-4xl text-lg sm:text-2xl md:text-[27px] font-bold leading-snug tracking-[0.05em] text-white"
                style={{
                  textShadow: '0 2px 4px #000, 0 -1px 3px #000, 2px 0 4px #000, -2px 0 4px #000, 0 4px 16px rgba(0,0,0,0.98)',
                }}
              >
                {Array.from(lineText).map((ch, idx) => {
                  if (ch === '『') inQuote = true
                  const isAccent = inQuote || ch === '！' || ch === '!' || ch === '☆'
                  if (ch === '』') inQuote = false
                  const delay = (0.06 + idx * 0.013).toFixed(3)
                  return (
                    <span
                      key={idx}
                      className="inline-block animate-[ultSubChar_0.24s_ease-out_both]"
                      style={{
                        animationDelay: `${delay}s`,
                        color: isAccent ? '#fde047' : '#ffffff',
                      }}
                    >
                      {ch === ' ' ? '\u00A0' : ch}
                    </span>
                  )
                })}
              </div>
            </div>
          </div>
        )
      })()}
      {phase === 'playing' && <NetStatsBadge />}
      {phase === 'playing' && paused && countdown === 'VS' && <div className="pointer-events-none absolute inset-0 z-[49] bg-black" />}
      {phase === 'playing' && paused && <PauseOverlay active={!guideChar && !showProfile && !showPauseAssign} onPadAssign={() => { sfx('ui'); setShowPauseAssign(true) }} onGuide={() => { // 開「正在操作的這位」的教學：用場上實際的角色（隨機角色會在開局才決定，selection 不一定是這一場的）
        const me = (useNetStore.getState().mySlot ?? 'p1') as FighterId
        openGuide(useGameStore.getState().fighters[me]?.character ?? selection[me] ?? selection.p1, true)
      }} />}
      {showProfile && <ProfileModal onClose={() => setShowProfile(false)} />}
      {guideChar && <CharGuideModal initialChar={guideChar} direct={guideDirect} onClose={() => setGuideChar(null)} />}
      {showPauseAssign && <PadAssignScreen onClose={() => setShowPauseAssign(false)} />}
      {phase === 'ended' && winner && resultStep === 'stats' && (() => {
        const gs = useGameStore.getState()
        const matchStage = resolveStage(gs.stageId, gs.stageForm)
        const teamOn = gs.teamMode
        return (
          <div className="ui-fade pointer-events-auto absolute inset-0 z-30 flex flex-col items-center gap-3 overflow-hidden bg-black/90 p-3 sm:p-4 text-white select-none backdrop-blur-md">
            <StagePreview id={matchStage.id} form={gs.stageForm} className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-15" />
            <div className="relative z-10 flex shrink-0 flex-wrap items-center justify-center gap-3">
              <h2 className="font-display text-2xl sm:text-3xl font-black italic tracking-tight">{tr('results.statsTitle')}</h2>
              <span className="rounded-full border border-white/20 bg-zinc-950 px-3 py-1 text-xs font-bold text-white/80">
                {tc(matchStage.theme.name)}
              </span>
            </div>
            <div className="relative z-10 flex w-full flex-1 min-h-0 justify-center overflow-y-auto py-1">
              <div className="my-auto flex w-full max-w-6xl flex-wrap items-start justify-center gap-3 sm:gap-4">
                {rankedIds.map((id, rankIdx) => {
                  const u = ui[id]
                  const teamMeta = TEAM_META[(gs.teams[id] ?? 0) % TEAM_META.length]
                  const pCol = teamOn ? teamMeta.color : PLAYER_COLORS[id]
                  const cpuLv = gs.cpu[id]
                  const isWin = id === winner
                  const sr = seriesOf(selection[id])
                  const rows = [
                    { label: tr('results.kos'), val: `${u.stats.kos}`, kos: u.stats.koList ?? [] as CharacterId[] },
                    { label: tr('results.stocksLeft'), val: `${u.stocks}` },
                    { label: tr('results.maxCombo'), val: `${u.stats.maxCombo}` },
                    { label: tr('results.dmgDealt'), val: `${u.stats.damageDealt}%` },
                    { label: tr('results.dmgTaken'), val: `${u.stats.damageTaken}%` },
                  ]
                  return (
                    <div
                      key={id}
                      className={`ui-slide relative w-56 sm:w-64 overflow-hidden rounded-2xl border-2 bg-zinc-950/90 backdrop-blur-md flex flex-col ${isWin ? 'border-yellow-300/80' : 'border-white/20'}`}
                      style={isWin ? undefined : { borderColor: `${pCol}88` }}
                    >
                      {sr && (
                        <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden>
                          <span className="absolute -right-2 top-8 select-none text-[84px] leading-none" style={{ opacity: 0.1 }}>{sr.icon}</span>
                        </div>
                      )}
                      <div className="relative px-3.5 pt-3 pb-2.5 border-b border-white/10">
                        <div className="flex items-center justify-between gap-2">
                          <span className={`rounded-md px-2 py-0.5 text-xs font-black ${isWin ? 'bg-yellow-300 text-black' : rankIdx === 1 ? 'bg-slate-200 text-black' : rankIdx === 2 ? 'bg-amber-400 text-black' : 'bg-white/15 text-white'}`}>
                            {isWin ? '#1' : `#${rankIdx + 1}`}
                          </span>
                          <div className="flex items-center gap-1">
                            {teamOn && (
                              <span className="rounded px-1.5 py-0.5 text-[10px] font-black text-black" style={{ backgroundColor: teamMeta.color }}>
                                {tr('team.name', { t: teamMeta.letter })}
                              </span>
                            )}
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
                          <span className="text-xs font-bold text-white/65 truncate">{charLocalName(selection[id])}</span>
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
            </div>
            <div className="relative z-10 flex shrink-0 flex-wrap justify-center gap-3 rounded-2xl border border-white/20 bg-black/85 p-2.5">
              <button
                type="button"
                onClick={endActions[0]}
                className={`arcade-btn-secondary px-6 py-2.5 text-sm font-bold ${endFocusIdx === 0 ? 'ring-4 ring-yellow-300 scale-105' : ''}`}
              >
                {tr('results.backPodium')}
              </button>
              <button onClick={endActions[1]} disabled={resultGuest} className={`disabled:opacity-40 arcade-btn-primary px-8 py-2.5 text-base font-black ${endFocusIdx === 1 ? 'ring-4 ring-white scale-105' : ''}`}>
                {tr('results.rematch')}
              </button>
              <button onClick={endActions[2]} disabled={resultGuest} className={`disabled:opacity-40 arcade-btn-ghost px-7 py-2.5 text-base font-bold ${endFocusIdx === 2 ? 'ring-4 ring-yellow-300 scale-105' : ''}`}>
                {tr('results.toMenu')}
              </button>
              {resultGuest && <span className="basis-full text-center text-sm font-semibold text-white/70">{tr('results.waitHost')}</span>}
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
        const manyPlayers = rankedIds.length > 4
        return (
          <div
            className="pointer-events-auto absolute inset-0 z-20 overflow-hidden bg-black/90 text-white select-none"
            style={{
              backgroundImage: `radial-gradient(ellipse at 72% 45%, ${th.accentColor}24 0%, transparent 62%), radial-gradient(ellipse at 25% 25%, rgba(250,204,21,0.14) 0%, transparent 58%)`,
            }}
          >
            <StagePreview id={matchStage.id} form={gs.stageForm} className="pointer-events-none absolute inset-0 z-0 h-full w-full object-cover opacity-20 [@media(pointer:fine)]:opacity-40" />
            <div className="pointer-events-none absolute inset-x-0 bottom-0 z-0 h-44 bg-gradient-to-t from-black/90 via-black/45 to-transparent" />
            <VictoryCutscene
              id={mvp}
              charId={selection[mvp]}
              name={charDisplayName(selection[mvp])}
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
              className={`pointer-events-none absolute right-[2%] top-6 bottom-24 z-10 flex w-72 sm:w-[29rem] [@media(pointer:fine)]:sm:w-[44rem] max-w-[46vw] [@media(pointer:fine)]:max-w-[50vw] items-center justify-center transition-opacity duration-500 ${uiShown ? 'opacity-100' : 'opacity-0'}`}
            >
              <div
                className="pointer-events-none h-[82%] w-[82%] rounded-full blur-2xl opacity-55"
                style={{ background: `radial-gradient(circle at 50% 55%, ${mvpColor}55 0%, ${mvpColor}18 46%, transparent 72%)` }}
              />
            </div>

            {/* 左上：開放式無外框冠軍資訊（清晰標註 P 幾＋微光底飾）＋ 下方 runner-up 列（底部右下角固定操作列改採浮層，不擠壓左側空間） */}
            <div className="pointer-events-none relative z-30 h-full overflow-y-auto p-3 sm:p-5">
              <div className={`min-h-full flex flex-col justify-between gap-2.5 sm:gap-3 pr-1 ${manyPlayers || losers.length > 2 ? 'pb-20' : 'pb-20 sm:pb-1'}`}>
                <div
                  className={`${manyPlayers || teamOn ? '[@media(pointer:fine)_and_(min-height:840px)]:[zoom:1.12] ' : '[@media(pointer:fine)_and_(min-height:760px)]:[zoom:1.22] '}pointer-events-auto relative max-w-xl space-y-1.5 sm:space-y-2 pt-1 sm:pt-2 pl-1 transition-all duration-500 ${cutDone ? '' : 'delay-100'} ${uiShown ? 'opacity-100 translate-y-0' : 'opacity-0 -translate-y-4'}`}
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
                      {tc(matchStage.theme.name)}
                    </span>
                  </div>

                  <div className="relative flex flex-wrap items-center gap-2">
                    <span className="rounded-lg bg-yellow-300 px-2.5 py-0.5 text-sm font-black text-black shadow">
                      {teamOn ? 'WIN' : '#1'}
                    </span>
                    {teamOn ? (
                      <>
                        <span className="rounded-lg px-2.5 py-0.5 text-xs font-black text-black shadow" style={{ backgroundColor: tm.color }}>
                          {tr('team.name', { t: tm.letter })}
                        </span>
                        <span className="rounded-lg px-2.5 py-0.5 text-xs sm:text-sm font-black text-black shadow" style={{ backgroundColor: tm.color }}>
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

                  <div className={`relative ${teamOn ? 'text-4xl sm:text-5xl' : 'text-4xl sm:text-6xl'} font-black italic tracking-tight uppercase leading-none text-white drop-shadow-[0_6px_18px_rgba(0,0,0,0.95)]`}>
                    {teamOn ? tr('results.teamWin', { name: tr('team.name', { t: tm.letter }) }) : SHORT_NAMES[selection[winner]]}
                  </div>
                  <div className="relative h-1 w-20 rounded-full bg-yellow-300/90 shadow-[0_0_12px_#fde047]" />

                  <div className="relative flex flex-wrap items-center gap-2.5 text-sm sm:text-base font-bold text-white/90 drop-shadow-[0_2px_6px_rgba(0,0,0,0.9)]">
                    {teamOn ? (
                      <>
                        <span>{tr('results.teamKos')} <strong className="font-mono text-yellow-300">{teamKos}</strong></span>
                        <span className="text-white/60">·</span>
                        <span>{tr('results.totalDmg')} <strong className="font-mono text-cyan-300">{teamDmg}%</strong></span>
                        <span className="text-white/60">·</span>
                        <span>MVP <strong className="text-yellow-200">{mvp.toUpperCase()} {charDisplayName(selection[mvp])}</strong></span>
                      </>
                    ) : (
                      <>
                        <span className="font-black text-yellow-200">{charDisplayName(selection[winner])}</span>
                        <span className="text-white/60">·</span>
                        <span>{tr('results.kosShort')} <strong className="font-mono text-yellow-300">{ui[winner].stats.kos}</strong></span>
                        <span className="text-white/60">·</span>
                        <span>{tr('results.totalDmg')} <strong className="font-mono text-cyan-300">{ui[winner].stats.damageDealt}%</strong></span>
                      </>
                    )}
                  </div>

                  {winQuote && (
                    <div
                      className="ui-pop relative w-max max-w-[calc(100vw-3rem)] overflow-hidden rounded-xl border bg-slate-950/75 pl-4 pr-4 py-1.5 sm:py-2 text-xs sm:text-sm font-extrabold italic text-white/95 shadow-xl backdrop-blur-md"
                      style={{ borderColor: `${mvpColor}88`, boxShadow: `0 0 22px ${mvpColor}28, inset 0 0 14px ${mvpColor}18` }}
                    >
                      <div className="pointer-events-none absolute inset-y-1.5 left-1.5 w-1 rounded-full" style={{ backgroundColor: mvpColor, boxShadow: `0 0 8px ${mvpColor}` }} />
                      <span className="mr-1 font-black not-italic" style={{ color: mvpColor }}>「</span>
                      <span>{winQuote}</span>
                      <span className="ml-1 font-black not-italic" style={{ color: mvpColor }}>」</span>
                    </div>
                  )}

                  {teamOn && (
                    <div className="relative flex flex-wrap gap-2 pt-1">
                      {mates.map((id) => (
                        <div key={id} className="flex items-center gap-2 rounded-xl border bg-black/65 pr-3 pl-1.5 py-1 shadow-xl" style={{ borderColor: `${tm.color}99` }}>
                          <div className="relative h-12 w-12 sm:h-14 sm:w-14 shrink-0 overflow-hidden rounded-lg border border-white/20 bg-black"><ClappingPodium3D id={id} charId={selection[id]} /></div>
                          <div className="leading-tight">
                            <div className="flex items-center gap-1.5 text-sm font-black text-white">
                              <span className="rounded px-1.5 py-px text-[10px] font-black text-black" style={{ backgroundColor: tm.color }}>{id.toUpperCase()}</span>
                              {id === mvp && (
                                <span className="rounded border border-yellow-300/90 bg-yellow-300/15 px-1.5 py-px text-[10px] font-black tracking-wide text-yellow-300">
                                  MVP
                                </span>
                              )}
                              <span>{charDisplayName(selection[id])}</span>
                            </div>
                            <div className="text-[11px] font-bold text-white/75 font-mono">{tr('results.kosShort')} {ui[id].stats.kos} · {ui[id].stats.damageDealt}%</div>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* 左下：第 2～N 名敗者卡片列（明確標註 #名次 與 P 幾＋深色玻璃卡片） */}
                <div className={`${manyPlayers || teamOn ? '[@media(pointer:fine)_and_(min-height:840px)]:[zoom:1.1] ' : '[@media(pointer:fine)_and_(min-height:760px)]:[zoom:1.2] '}pointer-events-auto grid transition-all duration-500 pt-3 pb-1 ${cutDone ? '' : 'delay-200'} ${uiShown ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-4'} ${manyPlayers ? 'grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2' : 'grid-cols-2 sm:flex sm:flex-wrap sm:max-w-[calc(100%-24rem)] gap-2.5'}`}>
                  {losers.map((id) => {
                    const rank = rankedIds.indexOf(id) + 1
                    const u = ui[id]
                    const pCol = teamOn ? TEAM_META[(gs.teams[id] ?? 0) % TEAM_META.length].color : PLAYER_COLORS[id]
                    const cpuLv = gs.cpu[id]
                    const compactLoser = manyPlayers || teamOn
                    return (
                      <div
                        key={id}
                        className={`relative flex items-center gap-2.5 rounded-2xl border bg-zinc-950/90 backdrop-blur-md ${compactLoser ? 'min-w-0 pr-3 pl-2 py-1.5' : 'pr-3.5 pl-2 py-1.5 min-w-[12.5rem] sm:min-w-[13.5rem]'}`}
                        style={{ borderColor: `${pCol}88` }}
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
                        <div className={`relative overflow-hidden rounded-lg border border-white/20 bg-black shrink-0 mt-1 ${compactLoser ? 'h-12 w-12 sm:h-14 sm:w-14' : 'h-16 w-16 sm:h-[4.5rem] sm:w-[4.5rem]'}`}>
                          <ClappingPodium3D id={id} charId={selection[id]} />
                        </div>
                        <div className="text-sm leading-tight mt-1 min-w-0">
                          <div className="font-black text-white truncate">{charDisplayName(selection[id])}</div>
                          <div className="text-xs font-bold text-white/75 font-mono mt-1">
                            {tr('results.kosShort')} {u.stats.kos} · {u.stats.damageDealt}%
                          </div>
                          <div className="mt-1.5 flex flex-wrap items-center gap-1">
                            {cpuLv > 0 && (
                              <span className="inline-block rounded border border-white/20 bg-white/10 px-1.5 py-0.5 text-[10px] font-bold text-white/80">
                                CPU Lv.{cpuLv}
                              </span>
                            )}
                            {teamOn && (
                              <span className="inline-block rounded px-2 py-0.5 text-[11px] font-black text-white" style={{ backgroundColor: TEAM_META[(gs.teams[id] ?? 0) % TEAM_META.length].color }}>
                                {tr('team.name', { t: TEAM_META[(gs.teams[id] ?? 0) % TEAM_META.length].letter })}
                              </span>
                            )}
                          </div>
                        </div>
                      </div>
                    )
                  })}
                </div>
              </div>
            </div>

            <div className="pointer-events-none absolute bottom-3 right-3 sm:bottom-5 sm:right-5 z-40 flex justify-end">
              <div className={`[@media(pointer:fine)_and_(min-height:780px)]:[zoom:1.12] flex flex-wrap justify-end gap-2.5 rounded-2xl border border-white/20 bg-black/85 p-2.5 transition-all duration-500 ${cutDone ? '' : 'delay-300'} ${uiShown ? 'pointer-events-auto opacity-100 translate-y-0' : 'pointer-events-none opacity-0 translate-y-4'}`}>
                <button
                  type="button"
                  onClick={podiumActions[0]}
                  className={`arcade-btn-secondary px-5 py-2.5 text-base font-bold ${podiumFocusIdx === 0 ? 'ring-4 ring-yellow-300 scale-105' : 'opacity-95'}`}
                >
                  {tr('results.detailBtn')}
                </button>
                <button onClick={podiumActions[1]} disabled={resultGuest} className={`disabled:opacity-40 arcade-btn-primary px-8 py-2.5 text-base font-black ${podiumFocusIdx === 1 ? 'ring-4 ring-white scale-105' : 'opacity-95'}`}>
                  {tr('results.rematch')}
                </button>
                <button onClick={podiumActions[2]} disabled={resultGuest} className={`disabled:opacity-40 arcade-btn-ghost px-6 py-2.5 text-base font-bold ${podiumFocusIdx === 2 ? 'ring-4 ring-yellow-300 scale-105' : 'opacity-95'}`}>
                  {tr('results.toMenu')}
                </button>
                {resultGuest && <span className="basis-full text-center text-sm font-semibold text-white/70">{tr('results.waitHost')}</span>}
              </div>
            </div>
          </div>
        )
      })()}
    </div>
  )
}
