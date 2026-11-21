import { useGameStore } from './store'
import { ALL_FIGHTER_IDS, type Btn, type FighterId } from './types'

type Map_ = Record<'left' | 'right' | 'up' | 'down' | Btn, string[]>
const emptyKeyMap = (): Map_ => ({
  left: [], right: [], up: [], down: [],
  jump: [], attack: [], skill1: [], skill2: [], ult: [], shield: [], grab: [],
})
const KEYMAP: Record<FighterId, Map_> = {
  p1: {
    left: ['KeyA'], right: ['KeyD'], up: ['KeyW'], down: ['KeyS'],
    jump: ['Space', 'KeyW'], attack: ['KeyJ'], skill1: ['KeyK'], skill2: [], ult: ['KeyI'], shield: ['ShiftLeft', 'KeyO'], grab: ['KeyE'],
  },
  p2: emptyKeyMap(), // 鍵盤只給 P1（WASD＋JKIO）；其他玩家用手把
  p3: emptyKeyMap(),
  p4: emptyKeyMap(),
  p5: emptyKeyMap(),
  p6: emptyKeyMap(),
  p7: emptyKeyMap(),
  p8: emptyKeyMap(),
}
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
  const prevent = new Set(Object.values(KEYMAP).flatMap((m) => Object.values(m).flat()))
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
    if (code === 'KeyH' && !e.repeat) debugKeys.toggle = true
    if (code === 'KeyU' && !e.repeat) debugKeys.giveUlt = true // 測試用：雙方立即獲得大招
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
  window.addEventListener('blur', () => { keys.clear(); justPressedKeys.clear() })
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
// 變成一支手把出現兩個。有其他真手把時，把這種虛擬手把從 getGamepads() 隱藏（位置保留成 null，索引不變）。
if (typeof navigator !== 'undefined' && typeof navigator.getGamepads === 'function' && !(navigator as any).__padFilter) {
  const orig = navigator.getGamepads.bind(navigator)
  const isVirtual = (p: Gamepad | null) => !!p && /driverkit|virtual/i.test(p.id)
  ;(navigator as any).__padFilter = true
  navigator.getGamepads = () => {
    const all = orig()
    const hasReal = all.some((p) => !!p && p.connected && !isVirtual(p))
    return hasReal ? all.map((p) => (isVirtual(p) ? null : p)) : all
  }
}
let kbFirst = false
let padSeen = false
export const padSlotOffset = () => (kbFirst ? 1 : 0)
if (typeof window !== 'undefined') {
  window.addEventListener('keydown', () => { lastKbAt = performance.now(); if (!padSeen) kbFirst = true })
  setInterval(() => {
    if (padSeen || kbFirst || !navigator.getGamepads) return
    for (const p of navigator.getGamepads()) {
      if (p?.connected && (p.buttons.some((b) => b.pressed) || p.axes.some((a) => Math.abs(a) > 0.6))) { padSeen = true; return }
    }
  }, 100)
}
/** 鍵盤算 P1；第 1 支手把＝P2、第 2 支＝P3……（依連接順序自動分配） */
/**
 * 手動手把配對（像 Switch 的「在要使用的手把上按 L+R」）：slot 索引（0=P1）→ 手把在 getGamepads() 中的位置。
 * null ＝ 沒有手動設定，走自動分配。
 */
let manualAssign: Record<number, number> | null = null
export const getManualAssign = () => manualAssign
export const setManualAssign = (m: Record<number, number> | null) => { manualAssign = m && Object.keys(m).length ? { ...m } : null }
const connected = (): Gamepad[] => (typeof navigator === 'undefined' || !navigator.getGamepads ? [] : [...navigator.getGamepads()].filter((p): p is Gamepad => !!p && p.connected))
/** 某支手把（getGamepads 的位置）對應第幾位玩家（1 起算）；沒配對回傳 null */
export function padSlotOf(gamepadIndex: number): number | null {
  if (manualAssign) {
    for (const [slot, gi] of Object.entries(manualAssign)) if (gi === gamepadIndex) return Number(slot) + 1
    return null
  }
  const i = connected().findIndex((p) => p.index === gamepadIndex)
  return i < 0 ? null : i + 1 + padSlotOffset()
}
function padFor(id: FighterId): Gamepad | null {
  if (typeof navigator === 'undefined' || !navigator.getGamepads) return null
  const slot = ALL_FIGHTER_IDS.indexOf(id)
  if (manualAssign) {
    const gi = manualAssign[slot]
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
    act.reset?.().catch?.(() => {})
    act.playEffect?.('dual-rumble', { duration: 1, strongMagnitude: 0, weakMagnitude: 0 }).catch?.(() => {})
  }
}
/** 手把震動（受擊回饋，附帶保險停止計時器避免部分手把驅動持續震動） */
export function rumble(id: FighterId, strength: number, ms = 120) {
  const gs = useGameStore.getState()
  if (gs.phase !== 'playing' || gs.paused || gs.cpu[id] > 0) return
  const pad: any = padFor(id)
  const act = pad?.vibrationActuator
  if (!act?.playEffect) return
  const m = Math.min(1, Math.max(0, Number.isFinite(strength) ? strength : 0))
  const dur = Math.min(400, Math.max(30, Math.round(Number.isFinite(ms) ? ms : 120)))
  if (rumbleTimers[id]) clearTimeout(rumbleTimers[id])
  rumbleActive = true
  act.playEffect('dual-rumble', { duration: dur, strongMagnitude: m, weakMagnitude: m * 0.7 }).catch?.(() => {})
  rumbleTimers[id] = setTimeout(() => {
    delete rumbleTimers[id]
    act.reset?.().catch?.(() => {})
    act.playEffect?.('dual-rumble', { duration: 1, strongMagnitude: 0, weakMagnitude: 0 }).catch?.(() => {})
  }, dur + 20)
}
/** 選單用：回傳該玩家手把的「邊緣觸發」操作（左右 dx、上下 dy：上為 -1） */
const menuPrev = Object.fromEntries(ALL_FIGHTER_IDS.map((id) => [id, { dx: 0, dy: 0, ok: false, bk: false }])) as Record<FighterId, { dx: number; dy: number; ok: boolean; bk: boolean }>
export function readMenuPad(id: FighterId, legacyConfirm = false): { dx: number; dy: number; confirm: boolean; back: boolean } {
  const pad = padFor(id)
  if (!pad) return { dx: 0, dy: 0, confirm: false, back: false }
  const [ax, ay] = radial(pad.axes[0] ?? 0, pad.axes[1] ?? 0)
  let dx = ax > 0.6 ? 1 : ax < -0.6 ? -1 : 0
  let dy = ay > 0.6 ? 1 : ay < -0.6 ? -1 : 0
  if (Math.abs(ax) > Math.abs(ay)) dy = 0
  else dx = 0
  if (pad.buttons[14]?.pressed) dx = -1
  if (pad.buttons[15]?.pressed) dx = 1
  if (pad.buttons[12]?.pressed) dy = -1
  if (pad.buttons[13]?.pressed) dy = 1
  // A（按鈕 0）＝上一步；B（按鈕 1）＝選擇（由虛擬游標點擊處理，避免重複觸發）；Start＝確認
  const ok = !!(pad.buttons[9]?.pressed || (legacyConfirm && (pad.buttons[0]?.pressed || pad.buttons[1]?.pressed)))
  const bk = !legacyConfirm && !!pad.buttons[0]?.pressed
  const p = menuPrev[id]
  const out = { dx: dx !== p.dx ? dx : 0, dy: dy !== p.dy ? dy : 0, confirm: ok && !p.ok, back: bk && !p.bk }
  menuPrev[id] = { dx, dy, ok, bk }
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
  // 若另一位玩家是電腦，左右 Shift 皆可作為本機玩家的防禦／閃避鍵
  const cpu = useGameStore.getState().cpu
  if (id === 'p1' && cpu.p2 > 0 && keys.has('ShiftRight')) held.shield = true
  if (id === 'p2' && cpu.p1 > 0 && keys.has('ShiftLeft')) held.shield = true
  const pad = padFor(id)
  if (pad) {
    const map = loadMap(pad)
    const std = pad.mapping === 'standard'
    let sx = pad.axes[0] ?? 0, sy = pad.axes[1] ?? 0 // sy：向下為正
    if (map.ax) sx = -(pad.axes[map.ax.i] ?? 0) * map.ax.s
    if (map.ay) sy = -(pad.axes[map.ay.i] ?? 0) * map.ay.s
    const [ax, ay] = radial(sx, sy)
    if (ax !== 0) moveX = ax
    if (ay < -0.7) moveY = 1 // 搖桿上推 = 跳（大亂鬥 tap jump）
    if (ay > 0.5) moveY = -ay
    if (pad.buttons[14]?.pressed) moveX = -1
    if (pad.buttons[15]?.pressed) moveX = 1
    if (pad.buttons[12]?.pressed) moveY = 1
    if (pad.buttons[13]?.pressed) moveY = -1
    if (!std && !map.ax) { // 非標準手把（如單支 Joy-Con）：方向鍵常以 axes[9] 的 hat 值回報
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
      const idxs = custom !== undefined ? [custom] : PAD_BTN[b]
      if (idxs.some((i) => pad.buttons[i]?.pressed || (pad.buttons[i]?.value ?? 0) > 0.25)) held[b] = true
    }
    // 無論是否自訂按鍵，手把 Left Trigger (6) 與 Right Trigger (7) 皆可觸發防禦
    if (pad.buttons[6]?.pressed || (pad.buttons[6]?.value ?? 0) > 0.25 || pad.buttons[7]?.pressed || (pad.buttons[7]?.value ?? 0) > 0.25) {
      held.shield = true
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
const MAP_PREFIX = 'smash.padmap:'
export function loadMap(pad: Gamepad): PadMap {
  try { return JSON.parse(localStorage.getItem(MAP_PREFIX + pad.id) ?? '{}') as PadMap } catch { return {} }
}
export function saveMap(pad: Gamepad, m: PadMap) {
  try { localStorage.setItem(MAP_PREFIX + pad.id, JSON.stringify(m)) } catch { /* ignore */ }
}
export function clearMap(pad: Gamepad) {
  try { localStorage.removeItem(MAP_PREFIX + pad.id) } catch { /* ignore */ }
}
/** 非標準手把的 hat 方向：0=上 1=右上 2=右 3=右下 4=下 5=左下 6=左 7=左上，-1=無 */
function hatDir(pad: Gamepad): number {
  if (pad.axes.length < 10) return -1
  const h = pad.axes[9]
  if (h === undefined || h > 1.1) return -1
  return Math.round((h + 1) * 3.5)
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
    if (p.buttons.some((b) => b.pressed) || p.axes.some((a, i) => i < 4 && Math.abs(a) > 0.6)) { lastPadAt = performance.now(); lastPadIndex = p.index }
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
  return T[kind][idx] ?? `按鈕${idx}`
}
