import { create } from 'zustand'
import { useGameStore } from './store'
import { useNetStore } from './net'
import { useLangStore } from './i18n'
import { ALL_FIGHTER_IDS, type Btn, type FighterId } from './types'

type Map_ = Record<'left' | 'right' | 'up' | 'down' | Btn, string[]>
const emptyKeyMap = (): Map_ => ({
  left: [], right: [], up: [], down: [],
  jump: [], attack: [], skill1: [], skill2: [], ult: [], shield: [], grab: [],
})
const KEYMAP: Record<FighterId, Map_> = {
  p1: {
    left: ['KeyA'], right: ['KeyD'], up: ['KeyW'], down: ['KeyS'],
    jump: ['Space', 'KeyW'], attack: ['ArrowLeft'], skill1: ['ArrowDown'], skill2: [], ult: [], shield: ['ShiftLeft', 'ArrowUp'], grab: ['ArrowRight'],
  },
  p2: emptyKeyMap(), // 鍵盤只給 P1（WASD＋方向鍵）；其他玩家用手把
  p3: emptyKeyMap(),
  p4: emptyKeyMap(),
  p5: emptyKeyMap(),
  p6: emptyKeyMap(),
  p7: emptyKeyMap(),
  p8: emptyKeyMap(),
}
// ---- 鍵盤按鍵綁定（只有 P1 用鍵盤）：可在設定裡改，存在 localStorage ----
export type KeyAction = 'left' | 'right' | 'up' | 'down' | 'jump' | 'attack' | 'skill1' | 'shield' | 'grab'
export const KEY_ACTIONS: { id: KeyAction; label: string }[] = [
  { id: 'left', label: '向左' }, { id: 'right', label: '向右' }, { id: 'up', label: '向上' }, { id: 'down', label: '向下／穿台' },
  { id: 'jump', label: '跳躍' }, { id: 'attack', label: '普攻' }, { id: 'skill1', label: '特招' },
  { id: 'shield', label: '防禦' }, { id: 'grab', label: '抓取' },
]
export const KEYBIND_KEY = 'smash.keybinds.v2'
const DEFAULT_P1: Map_ = { ...KEYMAP.p1 }
export const prevent = new Set<string>()
export const emitControlsUpdated = () => {
  if (typeof window !== 'undefined') window.dispatchEvent(new Event('smash-controls-updated'))
}
const rebuildPrevent = () => {
  prevent.clear()
  for (const c of Object.values(KEYMAP).flatMap((m) => Object.values(m).flat())) prevent.add(c)
}
export function applyKeyBinds(custom: Partial<Record<KeyAction, string>>) {
  const m: Map_ = { ...DEFAULT_P1 }
  for (const a of KEY_ACTIONS) { const c = custom[a.id]; if (c) m[a.id] = [c] }
  KEYMAP.p1 = m
  rebuildPrevent()
}
export function getKeyBinds(): Partial<Record<KeyAction, string[]>> { return KEYMAP.p1 }
export function getCustomKeyBinds(): Partial<Record<KeyAction, string>> {
  try {
    const raw = JSON.parse(localStorage.getItem(KEYBIND_KEY) ?? '{}')
    return raw && typeof raw === 'object' ? (raw as Partial<Record<KeyAction, string>>) : {}
  } catch { return {} }
}
export function setCustomKeyBinds(custom: Partial<Record<KeyAction, string>>) {
  const clean: Partial<Record<KeyAction, string>> = {}
  for (const a of KEY_ACTIONS) {
    const v = custom[a.id]
    if (typeof v === 'string' && v) clean[a.id] = v
  }
  try { localStorage.setItem(KEYBIND_KEY, JSON.stringify(clean)) } catch { /* ignore */ }
  applyKeyBinds(clean)
  emitControlsUpdated()
}
export function setKeyBind(a: KeyAction, code: string) {
  let cur: Partial<Record<KeyAction, string>> = getCustomKeyBinds()
  // 同一顆鍵不可同時綁兩個動作：把別的動作原本的綁定換成這個動作的舊鍵（互換）
  const old = KEYMAP.p1[a]?.[0]
  for (const x of KEY_ACTIONS) if (x.id !== a && KEYMAP.p1[x.id]?.includes(code)) { if (old) cur[x.id] = old; else delete cur[x.id] }
  cur[a] = code
  setCustomKeyBinds(cur)
}
export function resetKeyBinds() { try { localStorage.removeItem(KEYBIND_KEY) } catch { /* ignore */ } applyKeyBinds({}); emitControlsUpdated() }
export function keyLabel(code: string): string {
  if (code.startsWith('Key')) return code.slice(3)
  if (code.startsWith('Digit')) return code.slice(5)
  const lang = useLangStore.getState().lang
  const m: Record<string, string> = lang === 'ja'
    ? { Space: 'スペース', ShiftLeft: '左Shift', ShiftRight: '右Shift', ControlLeft: '左Ctrl', ControlRight: '右Ctrl', ArrowLeft: '←', ArrowRight: '→', ArrowUp: '↑', ArrowDown: '↓', Period: '.', Comma: ',', Slash: '/', Semicolon: ';', Quote: "'", Enter: 'Enter', Tab: 'Tab' }
    : lang === 'en'
      ? { Space: 'Space', ShiftLeft: 'L-Shift', ShiftRight: 'R-Shift', ControlLeft: 'L-Ctrl', ControlRight: 'R-Ctrl', ArrowLeft: '←', ArrowRight: '→', ArrowUp: '↑', ArrowDown: '↓', Period: '.', Comma: ',', Slash: '/', Semicolon: ';', Quote: "'", Enter: 'Enter', Tab: 'Tab' }
      : { Space: '空白鍵', ShiftLeft: '左Shift', ShiftRight: '右Shift', ControlLeft: '左Ctrl', ControlRight: '右Ctrl', ArrowLeft: '←', ArrowRight: '→', ArrowUp: '↑', ArrowDown: '↓', Period: '.', Comma: ',', Slash: '/', Semicolon: ';', Quote: "'", Enter: 'Enter', Tab: 'Tab' }
  return m[code] ?? code
}
try { applyKeyBinds(JSON.parse(localStorage.getItem(KEYBIND_KEY) ?? '{}')) } catch { rebuildPrevent() }

const KEY_FALLBACK: Record<string, string> = {
  a: 'KeyA', d: 'KeyD', w: 'KeyW', s: 'KeyS',
  j: 'KeyJ', k: 'KeyK', l: 'KeyL', i: 'KeyI', o: 'KeyO', e: 'KeyE',
  ' ': 'Space', enter: 'Enter',
  arrowleft: 'ArrowLeft', arrowright: 'ArrowRight', arrowup: 'ArrowUp', arrowdown: 'ArrowDown',
  '.': 'Period', '/': 'Slash', "'": 'Quote', ';': 'Semicolon', ',': 'Comma', '[': 'BracketLeft',
}
const BTNS: Btn[] = ['jump', 'attack', 'skill1', 'skill2', 'ult', 'shield', 'grab']
// 手把（大亂鬥配置，W3C 標準映射：0=下 1=右 2=左 3=上）
//  A(右,1)=攻擊  B(下,0)=技能1  X/Y(3,2)=跳躍  左搖桿上推=跳躍
//  技能2 已併入特招（空中原地按特招）  L3/R3(10,11)=大招  LT/RT(6,7)=防禦  LB/RB(4,5)=抓取
const PAD_BTN: Record<Btn, number[]> = { jump: [2, 3], attack: [1], skill1: [0], skill2: [], ult: [10, 11], shield: [6, 7], grab: [4, 5] }
const DEADZONE = 0.22
let lastKbAt = 0
let lastPadAt = 0
let lastPadIndex = -1

const keys = new Set<string>()
const justPressedKeys = new Set<string>()
export const debugKeys = { toggle: false, giveUlt: false, pause: false }
if (typeof window !== 'undefined') {
  const resolveCode = (e: KeyboardEvent): string => {
    if (e.code) return e.code
    if (e.key === 'Shift') return e.location === 2 ? 'ShiftRight' : 'ShiftLeft'
    return KEY_FALLBACK[(e.key ?? '').toLowerCase()] ?? ''
  }
  window.addEventListener('keydown', (e) => {
    const t = (e.target as HTMLElement | null) ?? (document.activeElement as HTMLElement | null)
    const tag = t?.tagName
    const textInput = tag === 'TEXTAREA' || t?.isContentEditable || (tag === 'INPUT' && !['range', 'checkbox', 'radio', 'button'].includes((t as HTMLInputElement).type))
    if (textInput) return
    const code = resolveCode(e)
    if (prevent.has(code) || code === 'Escape' || e.key === 'Shift') e.preventDefault()
    // Esc 由 HUD 的 usePauseControl（capture 階段）直接切換暫停；這裡若也設旗標，會被輪詢再切換一次＝按一下又立刻取消暫停
    if (code === 'KeyP' && !e.repeat) debugKeys.pause = true
    if (code) {
      keys.add(code)
      if (!e.repeat) justPressedKeys.add(code)
    }
    if (e.key === 'Shift') {
      const sCode = e.location === 2 ? 'ShiftRight' : 'ShiftLeft'
      keys.add(sCode)
      if (!e.repeat) justPressedKeys.add(sCode)
    }
  })
  window.addEventListener('keyup', (e) => {
    const code = resolveCode(e)
    if (code) keys.delete(code)
    if (e.key === 'Shift') {
      keys.delete('ShiftLeft')
      keys.delete('ShiftRight')
    }
  })
  const resetAllInputState = () => {
    keys.clear()
    justPressedKeys.clear()
    for (const id of ALL_FIGHTER_IDS) {
      for (const b of BTNS) prev[id][b] = false
      menuPrev[id] = { dx: 0, dy: 0, ok: false, bk: false, a: false, b: false }
    }
    padPrev.clear()
  }
  window.addEventListener('blur', resetAllInputState)
  window.addEventListener('focus', () => {
    resetAllInputState()
    // 切回遊戲視窗時，若正在對戰中，把殘留在按鈕／輸入框的焦點移開，避免鍵盤與手把被吃掉
    const g = useGameStore.getState()
    if (g.phase === 'playing' && !g.paused && document.activeElement instanceof HTMLElement && document.activeElement !== document.body) {
      document.activeElement.blur()
    }
  })
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) resetAllInputState()
    else {
      resetAllInputState()
      window.focus()
    }
  })
}

export interface InputFrame {
  moveX: number
  moveY: number // 向下為負：用於快速下墜
  held: Record<Btn, boolean>
  pressed: Record<Btn, boolean>
}
const emptyBtns = (): Record<Btn, boolean> => ({ jump: false, attack: false, skill1: false, skill2: false, ult: false, shield: false, grab: false })
const prev = Object.fromEntries(ALL_FIGHTER_IDS.map((id) => [id, emptyBtns()])) as Record<FighterId, Record<Btn, boolean>>
/** 圓形死區，並重新縮放讓類比輸出平滑 */
function radial(x: number, y: number): [number, number] {
  const m = Math.hypot(x, y)
  if (m < DEADZONE) return [0, 0]
  const k = Math.min(1, (m - DEADZONE) / (1 - DEADZONE)) / m
  return [x * k, y * k]
}
/**
 * 誰先動誰就是 P1：先按鍵盤 → 鍵盤是 P1、手把從 P2 開始；先動手把 → 第 1 支手把就是 P1（鍵盤也可操作 P1）。
 */
// macOS 裝了 Razer 驅動（Synapse）時，同一支手把會多出一個「Razer DriverKit Virtual…」的虛擬手把，
// Windows 上的 Steam Input / DS4Windows / PS5 DualSense 也常將同一支實體手把同時回報為兩支（例如 DualSense HID + 虛擬 Xbox 360）。
// 在未偵測到兩支手把確實各自獨立操作前，自動合併鏡像重複裝置。
const shadowToPrimary = new Map<number, number>()
const independentPads = new Set<number>()
const soloSince = new Map<number, number>()
if (typeof navigator !== 'undefined' && typeof navigator.getGamepads === 'function' && !(navigator as any).__padFilter) {
  const orig = navigator.getGamepads.bind(navigator)
  const isVirtual = (p: Gamepad | null) => !!p && /driverkit/i.test(p.id)
  const isPsPad = (p: Gamepad) => /054c|dualsense|dualshock|playstation|wireless controller/i.test(p.id)
  const isSwitchProPad = (p: Gamepad) => /057e.*2009|pro controller/i.test(p.id)
  const isXInputPad = (p: Gamepad) => /xinput|xbox\s*360|045e/i.test(p.id)
  const isSingleJoyConPad = (p: Gamepad) => /057e.*200[67]|200[67].*057e|joy-?con\s*\([lr]\)/i.test(p.id)
  const padDiscretePressed = (p: Gamepad) =>
    [0, 1, 2, 3, 4, 5, 8, 9, 10, 11, 12, 13, 14, 15].some((i) => !!p.buttons[i]?.pressed)
  const padAnyInput = (p: Gamepad) => {
    const stickAxes = p.mapping === 'standard' ? 4 : 2
    return p.buttons.some((b) => !!b?.pressed) || p.axes.slice(0, stickAxes).some((a) => Math.abs(a) >= 0.22)
  }
  ;(navigator as any).__padFilter = true
  navigator.getGamepads = () => {
    const rawAll = orig()
    const hasReal = rawAll.some((p) => !!p && p.connected && !isVirtual(p))
    const base = [...rawAll].map((p) => (p && p.connected && (!hasReal || !isVirtual(p)) ? p : null))
    shadowToPrimary.clear()
    const live = base.filter((p): p is Gamepad => !!p)
    for (const idx of [...soloSince.keys()]) {
      if (!live.some((p) => p.index === idx)) soloSince.delete(idx)
    }
    if (live.length >= 2) {
      const markShadow = (primary: Gamepad, shadow: Gamepad) => {
        if (primary.index === shadow.index) return
        if (independentPads.has(primary.index) && independentPads.has(shadow.index)) return
        if (shadowToPrimary.has(shadow.index) || shadowToPrimary.has(primary.index)) return
        const now = performance.now()
        if (padDiscretePressed(shadow) && !padAnyInput(primary)) {
          const t0 = soloSince.get(shadow.index) ?? now
          soloSince.set(shadow.index, t0)
          if (now - t0 >= 90) {
            independentPads.add(primary.index)
            independentPads.add(shadow.index)
            soloSince.delete(shadow.index)
            return
          }
        } else {
          soloSince.delete(shadow.index)
        }
        shadowToPrimary.set(shadow.index, primary.index)
      }
      const psPads = live.filter((p) => isPsPad(p) && !isSingleJoyConPad(p))
      for (let i = 0; i < psPads.length; i++) {
        for (let j = i + 1; j < psPads.length; j++) {
          const a = psPads[i], b = psPads[j]
          const primary = b.mapping === 'standard' && a.mapping !== 'standard' ? b : a
          const shadow = primary === a ? b : a
          markShadow(primary, shadow)
        }
      }
      const consolePads = live.filter((p) => (isPsPad(p) || isSwitchProPad(p)) && !isSingleJoyConPad(p) && !shadowToPrimary.has(p.index))
      const xiPads = live.filter((p) => isXInputPad(p) && !shadowToPrimary.has(p.index))
      for (let i = 0; i < Math.min(consolePads.length, xiPads.length); i++) {
        const cp = consolePads[i], xi = xiPads[i]
        const primary = cp.mapping === 'standard' || xi.mapping !== 'standard' ? cp : xi
        const shadow = primary === cp ? xi : cp
        markShadow(primary, shadow)
      }
    }
    return base.map((p) => (p && shadowToPrimary.has(p.index) ? null : p)) as ReturnType<typeof orig>
  }
}
let kbFirst = false
let padSeen = false
export const padSlotOffset = () => {
  const n = connected().length
  if (n > 0) {
    const net = useNetStore.getState()
    // 線上房客端只控制自己的單一角色，手把永遠配給本機第 1 格（offset = 0）
    if (net.role === 'guest') return 0
    const st = useGameStore.getState()
    const active = ALL_FIGHTER_IDS.slice(0, st.playerCount)
    // 只計算「本機」真人玩家人數（排除線上遠端房客），避免朋友一進房就把房主的手把從 P1 擠成 P2！
    const localHumans = active.filter((id) => st.cpu[id] === 0 && !(net.role === 'host' && net.guests.includes(id))).length
    // 本機真人玩家比手把多（例如單機雙人 P1 鍵盤＋P2 手把），手把才從 P2 起算
    if (localHumans > n) return 1
    // 每位本機真人玩家都夠配一支手把 → 手把直接從 P1 開始
    if (localHumans >= 2 && n >= localHumans) return 0
    // 單機時若只有 P2 是本機玩家（P1 是電腦），手把配給 P2
    if (localHumans === 1 && st.cpu.p1 > 0 && st.cpu.p2 === 0 && !(net.role === 'host' && net.guests.includes('p2'))) return 1
    // 只有 <= 1 位本機人類玩家時，第 1 支手把固定配給 P1（避免開戰／選角動過鍵盤後，一按手把就把 P2 從電腦翻成玩家）
    if (localHumans <= 1) return 0
  }
  return kbFirst ? 1 : 0
}
if (typeof window !== 'undefined') {
  window.addEventListener('keydown', (e) => {
    lastKbAt = performance.now()
    // 只有按下實際操作鍵（非 Esc / Alt / Tab / F11 等系統鍵）才視為鍵盤 P1
    if (prevent.has(e.code)) kbFirst = true
  })
  setInterval(() => {
    if (padSeen || kbFirst || !navigator.getGamepads) return
    for (const p of navigator.getGamepads()) {
      const stickAxes = p?.mapping === 'standard' ? 4 : 2
      if (p?.connected && (p.buttons.some((b) => b.pressed) || p.axes.slice(0, stickAxes).some((a) => Math.abs(a) > 0.6))) { padSeen = true; return }
    }
  }, 100)
}
/** 鍵盤算 P1；第 1 支手把＝P2、第 2 支＝P3……（依連接順序自動分配） */
/**
 * 手動手把配對（像 Switch 的「在要使用的手把上按 L+R」）：slot 索引（0=P1）→ 手把在 getGamepads() 中的位置。
 * null ＝ 沒有手動設定，走自動分配。
 */
const MANUAL_ASSIGN_KEY = 'smash.manualAssign.v1'
let manualAssign: Record<number, number> | null = (() => {
  try {
    const raw = JSON.parse(localStorage.getItem(MANUAL_ASSIGN_KEY) ?? 'null')
    if (!raw || typeof raw !== 'object') return null
    const clean: Record<number, number> = {}
    for (const [k, v] of Object.entries(raw)) {
      const ki = Number(k), vi = Number(v)
      if (Number.isInteger(ki) && Number.isInteger(vi)) clean[ki] = vi
    }
    return Object.keys(clean).length ? clean : null
  } catch { return null }
})()
let draftAssign: Record<number, number> | null = null
const persistManualAssign = (m: Record<number, number> | null) => {
  try {
    if (m) localStorage.setItem(MANUAL_ASSIGN_KEY, JSON.stringify(m))
    else localStorage.removeItem(MANUAL_ASSIGN_KEY)
  } catch { /* ignore */ }
}
function healManualAssign(): Record<number, number> | null {
  if (!manualAssign) return null
  const pads = connected()
  const next: Record<number, number> = {}
  const seenGi = new Set<number>()
  const slots = Object.keys(manualAssign).map(Number).sort((a, b) => a - b)
  let changed = false
  for (const slot of slots) {
    const origGi = manualAssign[slot]
    const gi = shadowToPrimary.get(origGi) ?? origGi
    if (gi !== origGi) changed = true
    if (seenGi.has(gi)) { changed = true; continue }
    seenGi.add(gi)
    next[slot] = gi
  }
  const nextSlots = Object.keys(next).map(Number)
  if (pads.length === 1 && nextSlots.length === 1 && nextSlots[0] >= 2 && next[nextSlots[0]] === pads[0].index) {
    manualAssign = null
    persistManualAssign(null)
    return null
  }
  if (changed) {
    manualAssign = nextSlots.length ? next : null
    persistManualAssign(manualAssign)
  }
  return manualAssign
}
export const getManualAssign = () => healManualAssign()
export const setManualAssign = (m: Record<number, number> | null) => {
  manualAssign = m && Object.keys(m).length ? { ...m } : null
  persistManualAssign(manualAssign)
  emitControlsUpdated()
}
/** 手把配對畫面開啟中的即時預覽配對表：只讓畫面上已配對的 P1、P2… 對應各自游標 */
export const setDraftAssign = (m: Record<number, number> | null) => { draftAssign = m ? { ...m } : null }
const connected = (): Gamepad[] => (typeof navigator === 'undefined' || !navigator.getGamepads ? [] : [...navigator.getGamepads()].filter((p): p is Gamepad => !!p && p.connected))
/** 某支手把（getGamepads 的位置）對應第幾位玩家（1 起算）；沒配對回傳 null */
export function padSlotOf(gamepadIndex: number): number | null {
  const table = draftAssign ?? healManualAssign()
  if (table) {
    for (const [slot, gi] of Object.entries(table)) if (gi === gamepadIndex) return Number(slot) + 1
    return null
  }
  const i = connected().findIndex((p) => p.index === gamepadIndex)
  return i < 0 ? null : i + 1 + padSlotOffset()
}
function padFor(id: FighterId): Gamepad | null {
  if (typeof navigator === 'undefined' || !navigator.getGamepads) return null
  const slot = ALL_FIGHTER_IDS.indexOf(id)
  const healed = healManualAssign()
  if (healed) {
    const gi = healed[slot]
    const p = gi === undefined ? null : navigator.getGamepads()[gi]
    return p && p.connected ? p : null
  }
  const idx = slot - padSlotOffset()
  return idx >= 0 ? connected()[idx] ?? null : null
}
export function connectedPadCount(): number {
  if (typeof navigator === 'undefined' || !navigator.getGamepads) return 0
  return [...navigator.getGamepads()].filter((p) => p && p.connected).length
}
/** 手把震動開關（依玩家 P1～P8 分別設定，預設皆開，存在這台裝置） */
export const RUMBLE_KEY = 'smash.rumble.v1'
export const RUMBLE_PER_PAD_KEY = 'smash.rumble.perPad.v1'
const loadPerPadRumble = (): Partial<Record<FighterId, boolean>> => {
  try { return JSON.parse(localStorage.getItem(RUMBLE_PER_PAD_KEY) ?? '{}') as Partial<Record<FighterId, boolean>> } catch { return {} }
}
export const useRumbleStore = create<{
  on: boolean
  perPad: Partial<Record<FighterId, boolean>>
  setOn: (v: boolean) => void
  isPadOn: (id: FighterId) => boolean
  setPadOn: (id: FighterId, v: boolean) => void
  replaceAll: (on: boolean, perPad: Partial<Record<FighterId, boolean>>) => void
}>((set, get) => ({
  on: (() => { try { return localStorage.getItem(RUMBLE_KEY) !== '0' } catch { return true } })(),
  perPad: loadPerPadRumble(),
  setOn: (on) => {
    try { localStorage.setItem(RUMBLE_KEY, on ? '1' : '0') } catch { /* ignore */ }
    set({ on })
    if (!on) stopAllRumble()
  },
  isPadOn: (id) => get().perPad[id] ?? get().on,
  setPadOn: (id, v) => {
    const next = { ...get().perPad, [id]: v }
    try { localStorage.setItem(RUMBLE_PER_PAD_KEY, JSON.stringify(next)) } catch { /* ignore */ }
    set({ perPad: next })
    if (!v) stopAllRumble()
  },
  replaceAll: (on, perPad) => {
    try {
      localStorage.setItem(RUMBLE_KEY, on ? '1' : '0')
      localStorage.setItem(RUMBLE_PER_PAD_KEY, JSON.stringify(perPad))
    } catch { /* ignore */ }
    set({ on, perPad })
    if (!on) stopAllRumble()
  },
}))
const rumbleTimers: Record<string, ReturnType<typeof setTimeout>> = {}
let rumbleActive = false
/** 強制停止所有手把震動（對戰結束／暫停／保險定時停止） */
export function stopAllRumble() {
  if (!rumbleActive) return
  rumbleActive = false
  if (typeof navigator === 'undefined' || !navigator.getGamepads) return
  for (const id of Object.keys(rumbleTimers)) {
    clearTimeout(rumbleTimers[id])
    delete rumbleTimers[id]
  }
  for (const pad of navigator.getGamepads()) {
    const act = (pad as any)?.vibrationActuator
    if (!act) continue
    act.reset?.().catch?.(() => { })
    act.playEffect?.('dual-rumble', { duration: 1, strongMagnitude: 0, weakMagnitude: 0 }).catch?.(() => { })
  }
}
/** 手把震動（受擊回饋，依該玩家設定，支援 vibrationActuator 與 hapticActuators，附帶保險停止計時器） */
export function rumble(id: FighterId, strength: number, ms = 120) {
  const gs = useGameStore.getState()
  if (!useRumbleStore.getState().isPadOn(id)) return
  if (gs.phase !== 'playing' || gs.paused || gs.cpu[id] > 0) return
  const pad: any = padFor(id)
  if (!pad) return
  const act = pad.vibrationActuator
  const hap = pad.hapticActuators?.[0]
  if (!act?.playEffect && !hap?.pulse) return
  const m = Math.min(1, Math.max(0.45, Number.isFinite(strength) ? strength : 0)) // 太弱的震動多數手把感覺不到，設下限
  const dur = Math.min(400, Math.max(80, Math.round(Number.isFinite(ms) ? ms : 120)))
  if (rumbleTimers[id]) clearTimeout(rumbleTimers[id])
  rumbleActive = true
  if (act?.playEffect) {
    const type = Array.isArray(act.effects) && !act.effects.includes('dual-rumble') && act.effects[0] ? act.effects[0] : 'dual-rumble'
    act.playEffect(type, { startDelay: 0, duration: dur, strongMagnitude: m, weakMagnitude: m * 0.7 }).catch?.(() => { })
    rumbleTimers[id] = setTimeout(() => {
      delete rumbleTimers[id]
      act.reset?.().catch?.(() => { })
      act.playEffect?.(type, { startDelay: 0, duration: 1, strongMagnitude: 0, weakMagnitude: 0 }).catch?.(() => { })
    }, dur + 20)
  } else if (hap?.pulse) {
    hap.pulse(m, dur).catch?.(() => { })
  }
}
/** 選單用：回傳該玩家手把的「邊緣觸發」操作（左右 dx、上下 dy：上為 -1） */
const menuPrev = Object.fromEntries(ALL_FIGHTER_IDS.map((id) => [id, { dx: 0, dy: 0, ok: false, bk: false, a: false, b: false }])) as Record<FighterId, { dx: number; dy: number; ok: boolean; bk: boolean; a: boolean; b: boolean }>
export function readMenuPad(id: FighterId, legacyConfirm = false, splitAB = false): { dx: number; dy: number; confirm: boolean; back: boolean; a: boolean; b: boolean } {
  const pad = padFor(id)
  if (!pad) return { dx: 0, dy: 0, confirm: false, back: false, a: false, b: false }
  const [ax, ay] = readPadStick(pad)
  let dx = ax > 0.6 ? 1 : ax < -0.6 ? -1 : 0
  let dy = ay > 0.6 ? 1 : ay < -0.6 ? -1 : 0
  if (Math.abs(ax) > Math.abs(ay)) dy = 0
  else dx = 0
  if (pad.buttons[14]?.pressed) dx = -1
  if (pad.buttons[15]?.pressed) dx = 1
  if (pad.buttons[12]?.pressed) dy = -1
  if (pad.buttons[13]?.pressed) dy = 1
  // A（按鈕 0）＝上一步；B（按鈕 1）＝選擇（由虛擬游標點擊處理，避免重複觸發）；Start＝確認
  const ok = !!(pad.buttons[9]?.pressed || (legacyConfirm && !splitAB && (pad.buttons[0]?.pressed || pad.buttons[1]?.pressed)))
  const ha = splitAB && !!pad.buttons[0]?.pressed
  const hb = splitAB && !!pad.buttons[1]?.pressed
  const bk = !legacyConfirm && !!pad.buttons[0]?.pressed
  const p = menuPrev[id]
  const out = { dx: dx !== p.dx ? dx : 0, dy: dy !== p.dy ? dy : 0, confirm: ok && !p.ok, back: bk && !p.bk, a: ha && !p.a, b: hb && !p.b }
  menuPrev[id] = { dx, dy, ok, bk, a: ha, b: hb }
  return out
}
const anyKey = (list: string[]) => list.some((c) => keys.has(c))

export const touchInput: { moveX: number; moveY: number; held: Record<Btn, boolean> } = {
  moveX: 0,
  moveY: 0,
  held: { jump: false, attack: false, skill1: false, skill2: false, ult: false, shield: false, grab: false },
}

export function readInput(id: FighterId): InputFrame {
  const m = KEYMAP[id]
  let moveX = (anyKey(m.right) ? 1 : 0) - (anyKey(m.left) ? 1 : 0)
  let moveY = (anyKey(m.up) ? 1 : 0) - (anyKey(m.down) ? 1 : 0)
  const held = {} as Record<Btn, boolean>
  for (const b of BTNS) held[b] = anyKey(m[b])
  // 鍵盤的大招併入特招鍵（K）：僅在搖桿回中（未推方向）且是「全新按下」特招鍵時才觸發大招，避免打破大招球還按住特招鍵、或正在推方向放上/側/下特招時誤消大招
  const kbNeutral = Math.abs(moveX) < 0.35 && Math.abs(moveY) < 0.35
  const kbUltMerge = !!useGameStore.getState().fighters[id]?.ultReady && held.skill1 && kbNeutral && !prev[id].skill1
  if (kbUltMerge) { held.ult = true; held.skill1 = false }
  // 若另一位玩家是電腦，左右 Shift 皆可作為本機玩家的防禦／閃避鍵
  const cpu = useGameStore.getState().cpu
  if (id === 'p1' && cpu.p2 > 0 && keys.has('ShiftRight')) held.shield = true
  if (id === 'p2' && cpu.p1 > 0 && keys.has('ShiftLeft')) held.shield = true
  const pad = padFor(id)
  if (pad) {
    const map = loadMap(pad)
    const std = pad.mapping === 'standard'
    const pid = pad.id.toLowerCase()
    const singleJoyCon = /057e.*200[67]|200[67].*057e|joy-?con\s*\([lr]\)/i.test(pid)
    let sx = pad.axes[0] ?? 0, sy = pad.axes[1] ?? 0 // sy：向下為正
    if (map.ax) sx = -(pad.axes[map.ax.i] ?? 0) * map.ax.s
    if (map.ay) sy = -(pad.axes[map.ay.i] ?? 0) * map.ay.s
    let [ax, ay] = radial(sx, sy)
    // 若只有右搖桿有輸入（例如單支 Joy-Con (R) 或改用右搖桿操控），自動接手移動
    if (ax === 0 && ay === 0 && std && !map.ax && !map.ay) {
      ;[ax, ay] = radial(pad.axes[2] ?? 0, pad.axes[3] ?? 0)
    }
    if (ax !== 0) moveX = ax
    if (ay < -0.7) moveY = 1 // 搖桿上推 = 跳（大亂鬥 tap jump）
    if (ay > 0.5) moveY = -ay
    if (!singleJoyCon) {
      if (pad.buttons[14]?.pressed) moveX = -1
      if (pad.buttons[15]?.pressed) moveX = 1
      if (pad.buttons[12]?.pressed) moveY = 1
      if (pad.buttons[13]?.pressed) moveY = -1
    }
    if (!map.ax) { // 非標準手把（如單支 Joy-Con）：方向鍵常以 axes[9] 的 hat 值回報
      const h = hatDir(pad)
      if (h >= 0) {
        if ([1, 2, 3].includes(h)) moveX = 1
        if ([5, 6, 7].includes(h)) moveX = -1
        if ([7, 0, 1].includes(h)) moveY = 1
        if ([3, 4, 5].includes(h)) moveY = -1
      }
    }
    for (const b of BTNS) {
      const custom = map.btn?.[b]
      // 單支 Joy-Con 橫拿（比照任天堂大亂鬥配置）：SL(4)=抓人、SR(5)=防禦／閃避
      const defaultIdxs = singleJoyCon
        ? (b === 'shield' ? [5, 6, 7, 14, 15] : b === 'grab' ? [4] : PAD_BTN[b])
        : PAD_BTN[b]
      const idxs = custom !== undefined ? [custom] : defaultIdxs
      if (idxs.some((i) => pad.buttons[i]?.pressed || (pad.buttons[i]?.value ?? 0) > 0.25)) held[b] = true
    }
    // 無論是否自訂按鍵，手把 Left Trigger (6) 與 Right Trigger (7) 皆可觸發防禦
    if (pad.buttons[6]?.pressed || (pad.buttons[6]?.value ?? 0) > 0.25 || pad.buttons[7]?.pressed || (pad.buttons[7]?.value ?? 0) > 0.25) {
      held.shield = true
    }
    // 單支 Joy-Con 大招就緒時，僅在搖桿回中且剛按下特招鍵時才觸發大招（避免方向特招／打破大招球當下誤觸發）
    const joyNeutral = Math.abs(moveX) < 0.35 && Math.abs(moveY) < 0.35
    if (singleJoyCon && !!useGameStore.getState().fighters[id]?.ultReady && held.skill1 && joyNeutral && !prev[id].skill1) {
      held.ult = true
      held.skill1 = false
    }
    if (moveY > 0.7) held.jump = true
  }
  if (id === 'p1') {
    if (Math.abs(touchInput.moveX) > 0.05) moveX = touchInput.moveX
    if (Math.abs(touchInput.moveY) > 0.05) moveY = touchInput.moveY
    for (const b of BTNS) if (touchInput.held[b]) held[b] = true
    if (touchInput.moveY > 0.72) held.jump = true
  }
  const pressed = {} as Record<Btn, boolean>
  for (const b of BTNS) {
    const tapped = m[b].some((c) => justPressedKeys.has(c))
    pressed[b] = (held[b] && !prev[id][b]) || tapped
    prev[id][b] = held[b]
    for (const c of m[b]) justPressedKeys.delete(c)
  }
  if (kbUltMerge && m.skill1.some((c) => keys.has(c))) { // 特招鍵這一下按下去 = 大招這一下，不要同時當成特招
    if (pressed.skill1) { pressed.ult = true; pressed.skill1 = false }
  }
  return { moveX: Math.max(-1, Math.min(1, moveX)), moveY, held, pressed }
}

// ------------------------------------------------------------ 手把辨識與自訂綁定
export type PadKind = 'xbox' | 'ps' | 'nintendo' | 'generic'
export function padKind(pad: Gamepad): PadKind {
  const id = pad.id.toLowerCase()
  if (/054c|dualsense|dualshock|playstation|wireless controller/.test(id)) return 'ps'
  if (/057e|nintendo|joy-?con|pro controller|switch/.test(id)) return 'nintendo'
  if (/xbox|xinput|045e/.test(id)) return 'xbox'
  return 'generic'
}
export interface PadMap {
  ax?: { i: number; s: number }
  ay?: { i: number; s: number }
  btn?: Partial<Record<Btn, number>>
}
export const MAP_PREFIX = 'smash.padmap:'
export function loadMap(pad: Gamepad): PadMap {
  try { return JSON.parse(localStorage.getItem(MAP_PREFIX + pad.id) ?? '{}') as PadMap } catch { return {} }
}
export function saveMap(pad: Gamepad, m: PadMap) {
  try { localStorage.setItem(MAP_PREFIX + pad.id, JSON.stringify(m)) } catch { /* ignore */ }
  emitControlsUpdated()
}
export function clearMap(pad: Gamepad) {
  try { localStorage.removeItem(MAP_PREFIX + pad.id) } catch { /* ignore */ }
  emitControlsUpdated()
}
export function getAllSavedPadMaps(): Record<string, PadMap> {
  const out: Record<string, PadMap> = {}
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i)
      if (!k || !k.startsWith(MAP_PREFIX)) continue
      const pid = k.slice(MAP_PREFIX.length)
      const val = JSON.parse(localStorage.getItem(k) ?? '{}') as PadMap
      if (val && typeof val === 'object') out[pid] = val
    }
  } catch { /* ignore */ }
  return out
}
export function setAllSavedPadMaps(maps: Record<string, PadMap>) {
  try {
    const existing: string[] = []
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i)
      if (k?.startsWith(MAP_PREFIX)) existing.push(k)
    }
    for (const k of existing) localStorage.removeItem(k)
    for (const [pid, m] of Object.entries(maps)) {
      if (pid && m && typeof m === 'object') localStorage.setItem(MAP_PREFIX + pid, JSON.stringify(m))
    }
  } catch { /* ignore */ }
  emitControlsUpdated()
}
/** 非標準手把的 hat 方向：0=上 1=右上 2=右 3=右下 4=下 5=左下 6=左 7=左上，-1=無 */
function hatDir(pad: Gamepad): number {
  if (pad.axes.length < 10) return -1
  const h = pad.axes[9]
  if (h === undefined || h < -1.1 || h > 1.1) return -1
  return Math.round((h + 1) * 3.5)
}
/** 讀取手把主搖桿（相容標準手把 axes[0..1]、自訂軸、以及單支 Joy-Con 的 axes[9] hat 方向；y 向下為正） */
export function readPadStick(pad: Gamepad): [number, number] {
  const map = loadMap(pad)
  let sx = pad.axes[0] ?? 0
  let sy = pad.axes[1] ?? 0
  if (map.ax) sx = -(pad.axes[map.ax.i] ?? 0) * map.ax.s
  if (map.ay) sy = -(pad.axes[map.ay.i] ?? 0) * map.ay.s
  const [rx, ry] = radial(sx, sy)
  if (rx !== 0 || ry !== 0) return [rx, ry]
  // 僅在「單支右側 Joy-Con (R)」這種只有右搖桿的裝置上才回退讀取右搖桿；
  // 雙搖桿手把一律保留左搖桿控制移動／游標、右搖桿控制上下捲動！
  const isSingleRightJoyCon = /joy-con.*\(?r\)?/i.test(pad.id) && !/l\+r|dual|combined/i.test(pad.id)
  if (isSingleRightJoyCon && pad.mapping === 'standard' && !map.ax && !map.ay) {
    const [rx2, ry2] = radial(pad.axes[2] ?? 0, pad.axes[3] ?? 0)
    if (rx2 !== 0 || ry2 !== 0) return [rx2, ry2]
  }
  const h = hatDir(pad)
  if (h >= 0) {
    let hx = 0, hy = 0
    if (h === 1 || h === 2 || h === 3) hx = 1
    if (h === 5 || h === 6 || h === 7) hx = -1
    if (h === 7 || h === 0 || h === 1) hy = -1
    if (h === 3 || h === 4 || h === 5) hy = 1
    if (hx && hy) { hx *= 0.707; hy *= 0.707 }
    return [hx, hy]
  }
  return [0, 0]
}
export function getPad(id: FighterId): Gamepad | null { return padFor(id) }
export function describePad(id: FighterId): { name: string; kind: PadKind; standard: boolean; custom: boolean } | null {
  const p = padFor(id)
  if (!p) return null
  return { name: p.id.replace(/\s*\(.*$/, '').slice(0, 32) || 'Gamepad', kind: padKind(p), standard: p.mapping === 'standard', custom: !!loadMap(p).btn || !!loadMap(p).ax }
}

/** 綁定精靈用：偵測「下一個」新輸入（按鈕或搖桿軸） */
export interface CaptureBase { pressed: Set<number>; axes: number[] }
export function captureBase(id: FighterId): CaptureBase {
  const p = padFor(id)
  return { pressed: new Set((p?.buttons ?? []).flatMap((b, i) => (b.pressed ? [i] : []))), axes: [...(p?.axes ?? [])] }
}
export function captureButton(id: FighterId, base: CaptureBase): number | null {
  const p = padFor(id)
  if (!p) return null
  for (let i = 0; i < p.buttons.length; i++) {
    const on = p.buttons[i].pressed
    if (!on) base.pressed.delete(i)
    else if (!base.pressed.has(i)) return i
  }
  return null
}
export function captureAxis(id: FighterId, base: CaptureBase): { i: number; s: number } | null {
  const p = padFor(id)
  if (!p) return null
  const skipHat = p.mapping !== 'standard' && p.axes.length >= 10
  for (let i = 0; i < p.axes.length; i++) {
    if (skipHat && i === 9) continue
    const d = p.axes[i] - (base.axes[i] ?? 0)
    if (Math.abs(d) > 0.5) return { i, s: Math.sign(d) }
  }
  return null
}

/** 暫停：Esc / P / 任一手把 Start(+) 切換；暫停中按手把 A 或 B 也可繼續 */
const padPrev = new Map<number, { start: boolean; ok: boolean }>()
export function pollPause(): { toggle: boolean; confirm: boolean } {
  let toggle = debugKeys.pause
  debugKeys.pause = false
  let confirm = false
  if (typeof navigator !== 'undefined' && navigator.getGamepads) {
    for (const p of navigator.getGamepads()) {
      if (!p || !p.connected) continue
      const start = !!p.buttons[9]?.pressed
      const ok = !!(p.buttons[0]?.pressed || p.buttons[1]?.pressed)
      const prev = padPrev.get(p.index) ?? { start: false, ok: false }
      if (start && !prev.start) toggle = true
      if (ok && !prev.ok) confirm = true
      padPrev.set(p.index, { start, ok })
    }
  }
  return { toggle, confirm }
}

// ------------------------------------------------------------ 說明文字用：目前玩家在用鍵盤還是手把
/** 回傳最近一次操作的裝置（呼叫時順便偵測手把有沒有被按）；沒接手把一律是鍵盤 */
export function inputDevice(): 'kb' | 'pad' {
  if (typeof navigator === 'undefined' || !navigator.getGamepads) return 'kb'
  let any = false
  for (const p of navigator.getGamepads()) {
    if (!p || !p.connected) continue
    any = true
    const stickAxes = p.mapping === 'standard' ? 4 : 2
    if (p.buttons.some((b) => b.pressed) || p.axes.some((a, i) => i < stickAxes && Math.abs(a) > 0.6)) { lastPadAt = performance.now(); lastPadIndex = p.index }
  }
  if (!any) return 'kb'
  return lastPadAt > lastKbAt ? 'pad' : 'kb'
}

/** 某個遊戲按鍵在目前使用的手把上叫什麼（依手機型號顯示 A/B/✕/○ 等）；不是用手把時回傳 null */
export function padButtonLabel(b: Btn): string | null {
  if (inputDevice() !== 'pad') return null
  const pad = [...(navigator.getGamepads?.() ?? [])].find((p) => p && p.index === lastPadIndex) ?? null
  if (!pad) return null
  const idx = loadMap(pad).btn?.[b] ?? PAD_BTN[b][0]
  if (idx === undefined) return null
  const kind = padKind(pad)
  const T: Record<PadKind, string[]> = {
    xbox: ['A', 'B', 'X', 'Y', 'LB', 'RB', 'LT', 'RT'],
    generic: ['A', 'B', 'X', 'Y', 'L1', 'R1', 'L2', 'R2'],
    ps: ['✕', '○', '□', '△', 'L1', 'R1', 'L2', 'R2'],
    nintendo: ['B', 'A', 'Y', 'X', 'L', 'R', 'ZL', 'ZR'],
  }
  return T[kind][idx] ?? (useLangStore.getState().lang === 'en' ? `Btn ${idx}` : `ボタン${idx}`).replace(
    /^ボタン(\d+)$/,
    useLangStore.getState().lang === 'ja' ? `ボタン${idx}` : `按鈕${idx}`,
  )
}

/** 手把設定／配對畫面「測試震動」：可指定玩家 id 或手把 index，未指定則測試全部已連線手把；回傳支援震動的手把數 */
export function rumbleTest(target?: FighterId | number): number {
  if (typeof navigator === 'undefined' || !navigator.getGamepads) return 0
  const list: (Gamepad | null)[] =
    typeof target === 'string'
      ? [padFor(target)]
      : typeof target === 'number'
        ? [navigator.getGamepads()[target] ?? null]
        : [...navigator.getGamepads()]
  let n = 0
  for (const pad of list) {
    if (!pad || !pad.connected) continue
    const act = (pad as any)?.vibrationActuator
    const hap = (pad as any)?.hapticActuators?.[0]
    if (!act?.playEffect && !hap?.pulse) continue
    n++
    rumbleActive = true
    if (act?.playEffect) {
      const type = Array.isArray(act.effects) && !act.effects.includes('dual-rumble') && act.effects[0] ? act.effects[0] : 'dual-rumble'
      act.playEffect(type, { startDelay: 0, duration: 400, strongMagnitude: 1, weakMagnitude: 0.8 }).catch?.(() => { })
    } else if (hap?.pulse) {
      hap.pulse(1, 400).catch?.(() => { })
    }
  }
  return n
}
