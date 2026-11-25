import { Icon } from './Icon'
import { useEffect, useRef, useState } from 'react'
import { create } from 'zustand'
import { useT } from '../game/i18n'
import { tc } from '../game/content'
import { applyControlPreset, loadControlPresets, saveActiveControls, saveControlPreset } from '../game/controlPresets'
import { touchInput } from '../game/input'
import { useGameStore } from '../game/store'
import { useNetStore } from '../game/net'
import type { Btn } from '../game/types'

/** 「調整按鈕位置」模式開關（由設定／暫停選單開啟，全螢幕編輯，不在戰鬥中調整） */
export const useTouchEdit = create<{ on: boolean; set: (v: boolean) => void }>((set) => ({ on: false, set: (on) => set({ on }) }))

const ALL_TOUCH_BTNS: Btn[] = ['jump', 'attack', 'skill1', 'skill2', 'ult', 'shield', 'grab']

// ---- 按鈕位置自訂：每顆按鈕可拖曳偏移，另有整體大小，存在瀏覽器 localStorage ----
const LAYOUT_KEY = 'smash.touchLayout.v1'
interface Off { x: number; y: number }
interface Layout { off: Record<string, Off>; sz: Record<string, number>; size: number }
function loadLayout(): Layout {
  try {
    const d = JSON.parse(localStorage.getItem(LAYOUT_KEY) ?? '{}')
    return { off: d.off && typeof d.off === 'object' ? d.off : {}, sz: d.sz && typeof d.sz === 'object' ? d.sz : {}, size: Math.min(1.5, Math.max(0.6, Number(d.size) || 1)) }
  } catch { return { off: {}, sz: {}, size: 1 } }
}
function saveLayout(l: Layout) { try { localStorage.setItem(LAYOUT_KEY, JSON.stringify(l)) } catch { /* ignore */ } }

const BTN_NAMES: Record<string, string> = { jump: '跳躍', attack: '普攻', skill1: '特招', shield: '防禦', ult: '大招', grab: '抓取', stick: '搖桿' }
type R = { left: number; top: number; right: number; bottom: number }
/** 圓形按鈕互相重疊檢查（以外框的中心與半徑計算，留 3px 間隙） */
function hitsOther(id: string, r: R): boolean {
  const cx = (r.left + r.right) / 2; const cy = (r.top + r.bottom) / 2
  const rad = Math.min(r.right - r.left, r.bottom - r.top) / 2
  for (const el of Array.from(document.querySelectorAll<HTMLElement>('[data-dragid]'))) {
    if (el.dataset.dragid === id) continue
    const o = el.getBoundingClientRect()
    const ox = (o.left + o.right) / 2; const oy = (o.top + o.bottom) / 2
    const orad = Math.min(o.width, o.height) / 2
    if (Math.hypot(cx - ox, cy - oy) < rad + orad + 3) return true
  }
  return false
}

/** 可拖曳外框：編輯模式下拖動會改變偏移（限制在畫面內、不可疊到其他按鈕），平常只是平移＋縮放 */
function DragWrap({ id, editing, off, sz = 1, selected, onSelect, onMove, className, style, children }: {
  id: string; editing: boolean; off?: Off; sz?: number; selected?: boolean; onSelect?: (id: string) => void
  onMove: (id: string, o: Off) => void
  className: string; style?: React.CSSProperties; children: React.ReactNode
}) {
  const ref = useRef<HTMLDivElement>(null)
  const drag = useRef<{ pid: number; px: number; py: number; ox: number; oy: number; rect: DOMRect; k: number; lx: number; ly: number } | null>(null)
  const o = off ?? { x: 0, y: 0 }
  return (
    <div
      ref={ref}
      data-dragid={id}
      className={`${className} ${editing ? `cursor-move rounded-full [&>*]:pointer-events-none outline-2 ${selected ? 'outline outline-yellow-300' : 'outline-dashed outline-white/60'}` : ''}`}
      style={{ ...style, transform: `translate(${o.x}px, ${o.y}px) scale(${sz})`, transformOrigin: 'center', touchAction: 'none' }}
      onPointerDown={(e) => {
        if (!editing) return
        e.preventDefault(); e.stopPropagation()
        const el = ref.current; if (!el) return
        onSelect?.(id)
        try { el.setPointerCapture(e.pointerId) } catch { /* ignore */ }
        const rect = el.getBoundingClientRect()
        drag.current = { pid: e.pointerId, px: e.clientX, py: e.clientY, ox: o.x, oy: o.y, rect, k: el.offsetWidth > 0 ? rect.width / (el.offsetWidth * sz) : 1, lx: 0, ly: 0 }
      }}
      onPointerMove={(e) => {
        const d = drag.current
        if (!editing || !d || d.pid !== e.pointerId) return
        const vw = window.visualViewport?.width ?? window.innerWidth
        const vh = window.visualViewport?.height ?? window.innerHeight
        const wx = Math.min(vw - 4 - d.rect.right, Math.max(4 - d.rect.left, e.clientX - d.px))
        const wy = Math.min(vh - 4 - d.rect.bottom, Math.max(4 - d.rect.top, e.clientY - d.py))
        const at = (dx: number, dy: number): R => ({ left: d.rect.left + dx, right: d.rect.right + dx, top: d.rect.top + dy, bottom: d.rect.bottom + dy })
        let nx = wx; let ny = wy
        if (hitsOther(id, at(nx, ny))) {
          if (!hitsOther(id, at(wx, d.ly))) { nx = wx; ny = d.ly }
          else if (!hitsOther(id, at(d.lx, wy))) { nx = d.lx; ny = wy }
          else { nx = d.lx; ny = d.ly }
        }
        d.lx = nx; d.ly = ny
        const k = d.k || 1
        onMove(id, { x: Math.round(d.ox + nx / k), y: Math.round(d.oy + ny / k) })
      }}
      onPointerUp={(e) => { if (drag.current?.pid === e.pointerId) drag.current = null }}
      onPointerCancel={() => { drag.current = null }}
    >
      {children}
    </div>
  )
}

function clearTouchInput() {
  touchInput.moveX = 0
  touchInput.moveY = 0
  for (const k of ALL_TOUCH_BTNS) touchInput.held[k] = false
}

function ActionBtn({
  btn, label, sub, className, cd = 0, glow = false,
}: {
  btn: Btn
  label: string
  sub?: string
  className: string
  cd?: number
  glow?: boolean
}) {
  const [down, setDown] = useState(false)
  const ptrRef = useRef<number | null>(null)
  const pressed = useRef<Btn>(btn)
  const set = (v: boolean) => {
    if (v) pressed.current = btn
    touchInput.held[pressed.current] = v
    setDown(v)
  }
  const release = (pointerId?: number) => {
    if (pointerId !== undefined && ptrRef.current !== pointerId) return
    ptrRef.current = null
    set(false)
  }
  return (
    <button
      type="button"
      onPointerDown={(e) => {
        e.preventDefault()
        e.stopPropagation()
        if (ptrRef.current !== null && ptrRef.current !== e.pointerId) return
        ptrRef.current = e.pointerId
        try { e.currentTarget.setPointerCapture(e.pointerId) } catch { /* ignore */ }
        set(true)
        try { navigator.vibrate?.(10) } catch { /* ignore */ }
      }}
      onPointerUp={(e) => {
        if (ptrRef.current !== e.pointerId) return
        e.preventDefault()
        release(e.pointerId)
      }}
      onPointerCancel={(e) => release(e.pointerId)}
      onLostPointerCapture={(e) => release(e.pointerId)}
      className={`relative overflow-hidden touch-none select-none flex flex-col items-center justify-center rounded-full border-2 font-black shadow-lg backdrop-blur-sm transition-[transform,opacity] ${down || glow ? 'opacity-90' : 'opacity-40'} ${
        down ? 'scale-90 brightness-125 ring-2 ring-yellow-300/80' : ''
      } ${className}`}
    >
      {glow && (
        <>
          <span aria-hidden className="pointer-events-none absolute inset-0 rounded-full animate-ping bg-yellow-300/30" />
          <span aria-hidden className="pointer-events-none absolute -inset-1 rounded-full border-2 border-yellow-200/80 animate-pulse" />
          <span aria-hidden className="pointer-events-none absolute inset-0 rounded-full bg-[conic-gradient(from_0deg,rgba(253,224,71,0.0),rgba(253,224,71,0.55),rgba(168,85,247,0.0))] animate-spin" style={{ animationDuration: '1.4s' }} />
        </>
      )}
      {cd > 0.01 && (
        <span
          aria-hidden
          className="pointer-events-none absolute inset-x-0 bottom-0 bg-black/65 transition-[height] duration-75"
          style={{ height: `${Math.min(100, Math.round(cd * 100))}%` }}
        />
      )}
      <span className="relative z-10 leading-none">{label}</span>
      {sub && <span className="relative z-10 mt-0.5 text-[9px] font-bold opacity-85 leading-none">{sub}</span>}
    </button>
  )
}

interface StickUiState {
  active: boolean
  cx: number
  cy: number
  kx: number
  ky: number
  dirX: -1 | 0 | 1
  dirY: -1 | 0 | 1
}

export function TouchControls() {
  const t = useT()
  const btnNames: Record<string, string> = {
    jump: t('act.jump'),
    attack: t('act.attack'),
    skill1: t('act.skill1'),
    shield: t('act.shield'),
    ult: t('touch.ult'),
    grab: t('act.grab'),
    stick: t('touch.stick'),
  }
  const setPaused = useGameStore((s) => s.setPaused)
  const p1Ui = useGameStore((s) => s.ui.p1)
  const ultReady = p1Ui?.ultReady
  const skill1Cd = p1Ui?.slots.find((s) => s.slot === 'skill1')?.cd ?? 0
  const editing0 = useTouchEdit((st) => st.on) // 編輯模式：只顯示按鈕與工具列

  const zoneRef = useRef<HTMLDivElement>(null)
  const stickPtrRef = useRef<number | null>(null)
  const anchorRef = useRef<{ clientX: number; clientY: number; localX: number; localY: number }>({
    clientX: 0, clientY: 0, localX: 0, localY: 0,
  })
  const [stickUi, setStickUi] = useState<StickUiState>({
    active: false, cx: 0, cy: 0, kx: 0, ky: 0, dirX: 0, dirY: 0,
  })
  const [isFs, setIsFs] = useState(false)
  const [layout, setLayout] = useState<Layout>(loadLayout)
  const [presets, setPresets] = useState(() => loadControlPresets())
  const [savedToast, setSavedToast] = useState(false)
  const editing = useTouchEdit((st) => st.on)
  const setEditing = useTouchEdit((st) => st.set)
  const [selected, setSelected] = useState<string | null>(null)
  useEffect(() => {
    const sync = () => {
      setLayout(loadLayout())
      setPresets(loadControlPresets())
    }
    window.addEventListener('smash-controls-updated', sync)
    return () => window.removeEventListener('smash-controls-updated', sync)
  }, [])
  const moveBtn = (id: string, o: Off) => setLayout((l) => { const n = { ...l, off: { ...l.off, [id]: o } }; saveLayout(n); return n })
  const setSize = (v: number) => setLayout((l) => { const n = { ...l, size: Math.min(1.5, Math.max(0.6, Math.round(v * 20) / 20)) }; saveLayout(n); return n })
  const resetLayout = () => { const n: Layout = { off: {}, sz: {}, size: 1 }; saveLayout(n); setLayout(n); setSelected(null); saveActiveControls() }
  /** 調整單顆按鈕大小；放大後若會碰到別的按鈕就拒絕 */
  const setBtnSize = (id: string, next: number) => {
    const cur = layout.sz[id] ?? 1
    const v = Math.min(1.8, Math.max(0.6, Math.round(next * 20) / 20))
    if (v === cur) return
    if (v > cur) {
      const el = document.querySelector<HTMLElement>(`[data-dragid="${id}"]`)
      if (el) {
        const r = el.getBoundingClientRect(); const f = v / cur
        const cx = (r.left + r.right) / 2; const cy = (r.top + r.bottom) / 2
        const hw = (r.width * f) / 2; const hh = (r.height * f) / 2
        if (hitsOther(id, { left: cx - hw, right: cx + hw, top: cy - hh, bottom: cy + hh })) { try { navigator.vibrate?.(30) } catch { /* ignore */ } return }
      }
    }
    setLayout((l) => { const n = { ...l, sz: { ...l.sz, [id]: v } }; saveLayout(n); return n })
  }
  const bump = (d: number) => { if (selected) setBtnSize(selected, (layout.sz[selected] ?? 1) + d); else setSize(layout.size + d) }
  const uiScale = `scale(calc(var(--ui-s, 1) * ${layout.size}))`
  const btnScale = `scale(calc(var(--btn-s, 1.6) * ${layout.size}))` // 右側按鈕組：預設放大一倍（矮螢幕自動收斂）
  const canFs = typeof document !== 'undefined' && typeof document.documentElement.requestFullscreen === 'function'

  useEffect(() => {
    const onFs = () => setIsFs(!!document.fullscreenElement)
    const onBlurOrHide = () => {
      stickPtrRef.current = null
      clearTouchInput()
      setStickUi({ active: false, cx: 0, cy: 0, kx: 0, ky: 0, dirX: 0, dirY: 0 })
    }
    const onVis = () => { if (document.hidden) onBlurOrHide() }
    document.addEventListener('fullscreenchange', onFs)
    window.addEventListener('blur', onBlurOrHide)
    document.addEventListener('visibilitychange', onVis)
    return () => {
      document.removeEventListener('fullscreenchange', onFs)
      window.removeEventListener('blur', onBlurOrHide)
      document.removeEventListener('visibilitychange', onVis)
      clearTouchInput()
    }
  }, [])

  const updateStick = (clientX: number, clientY: number) => {
    const a = anchorRef.current
    const maxR = 54
    const dx = clientX - a.clientX
    const dy = clientY - a.clientY
    const dist = Math.hypot(dx, dy)
    const clamped = Math.min(dist, maxR)
    const angle = Math.atan2(dy, dx)
    const nx = dist > 5 ? (Math.cos(angle) * clamped) / maxR : 0
    const ny = dist > 5 ? (Math.sin(angle) * clamped) / maxR : 0
    const moveX = Math.abs(nx) < 0.15 ? 0 : nx
    const moveY = Math.abs(ny) < 0.2 ? 0 : -ny
    touchInput.moveX = moveX
    touchInput.moveY = moveY
    setStickUi({
      active: true,
      cx: a.localX,
      cy: a.localY,
      kx: nx * maxR,
      ky: ny * maxR,
      dirX: Math.abs(moveX) > 0.6 ? (moveX > 0 ? 1 : -1) : 0,
      dirY: Math.abs(moveY) > 0.6 ? (moveY > 0 ? 1 : -1) : 0,
    })
  }

  const resetStick = (pointerId?: number) => {
    if (pointerId !== undefined && stickPtrRef.current !== pointerId) return
    stickPtrRef.current = null
    touchInput.moveX = 0
    touchInput.moveY = 0
    setStickUi({ active: false, cx: 0, cy: 0, kx: 0, ky: 0, dirX: 0, dirY: 0 })
  }

  const toggleFullscreen = async () => {
    try {
      if (document.fullscreenElement) await document.exitFullscreen()
      else await document.documentElement.requestFullscreen()
    } catch { /* 瀏覽器不允許就略過 */ }
  }

  const ringClass = `pointer-events-none h-[8.5rem] w-[8.5rem] rounded-full border-2 flex items-center justify-center backdrop-blur-sm transition-colors ${
    stickUi.active
      ? 'border-yellow-300/75 bg-black/50 shadow-[0_0_24px_rgba(253,224,71,0.25)]'
      : 'border-white/30 bg-black/40'
  }`

  const ringInner = (
    <>
      <div className="pointer-events-none h-14 w-14 rounded-full border border-white/15" />
      <span className={`pointer-events-none absolute top-1.5 text-[10px] leading-none transition-transform ${stickUi.dirY === 1 ? 'text-yellow-300 scale-125 drop-shadow-[0_0_6px_rgba(253,224,71,0.9)]' : 'text-white/35'}`}>▲</span>
      <span className={`pointer-events-none absolute bottom-1.5 text-[10px] leading-none transition-transform ${stickUi.dirY === -1 ? 'text-yellow-300 scale-125 drop-shadow-[0_0_6px_rgba(253,224,71,0.9)]' : 'text-white/35'}`}>▼</span>
      <span className={`pointer-events-none absolute left-1.5 text-[10px] leading-none transition-transform ${stickUi.dirX === -1 ? 'text-yellow-300 scale-125 drop-shadow-[0_0_6px_rgba(253,224,71,0.9)]' : 'text-white/35'}`}>◀</span>
      <span className={`pointer-events-none absolute right-1.5 text-[10px] leading-none transition-transform ${stickUi.dirX === 1 ? 'text-yellow-300 scale-125 drop-shadow-[0_0_6px_rgba(253,224,71,0.9)]' : 'text-white/35'}`}>▶</span>
      <div
        className={`pointer-events-none absolute h-12 w-12 rounded-full border-2 shadow-xl transition-colors ${
          stickUi.active ? 'bg-yellow-300/95 border-black shadow-yellow-400/30' : 'bg-white/80 border-yellow-300'
        }`}
        style={{ transform: `translate(${stickUi.kx}px, ${stickUi.ky}px)` }}
      />
    </>
  )

  return (
    <div className="pointer-events-none absolute inset-0 z-30 select-none touch-none">
      {/* 左上角暫停與全螢幕列 */}
      {!editing0 && <div
        className="pointer-events-auto absolute z-40 flex items-center gap-1.5"
        style={{
          top: 'max(0.65rem, env(safe-area-inset-top))',
          left: 'max(0.65rem, env(safe-area-inset-left))',
        }}
      >
        <button
          type="button"
          onPointerDown={(e) => {
            e.preventDefault()
            e.stopPropagation()
            if (useNetStore.getState().role !== 'guest') setPaused(true)
          }}
          className="rounded-full bg-black/65 border border-white/25 px-3 py-1.5 text-sm font-black text-white shadow backdrop-blur active:scale-95" aria-label={t('pause.title')}
        >
          <Icon n="pause" />
        </button>
        {canFs && (
          <button
            type="button"
            onPointerDown={(e) => {
              e.preventDefault()
              e.stopPropagation()
              void toggleFullscreen()
            }}
            aria-label={isFs ? tc('退出全螢幕') : tc('全螢幕')}
            className="rounded-full bg-black/65 border border-white/25 px-2.5 py-1.5 text-xs font-black text-yellow-300 shadow backdrop-blur active:scale-95"
          >
            {isFs ? '✕' : '⛶'}
          </button>
        )}
      </div>}

      {editing && (
        <div className="pointer-events-auto absolute inset-x-0 top-0 z-50 flex flex-col items-center gap-1.5 pt-2" onPointerDown={(e) => e.stopPropagation()}>
          <div className="rounded-full bg-black/80 border border-yellow-300/60 px-3 py-1 text-[11px] font-black text-yellow-200">{t('touch.dragHint')}</div>
          <div className="flex flex-wrap items-center justify-center gap-1.5 px-2">
            <button type="button" onPointerDown={(e) => { e.preventDefault(); bump(-0.1) }} className="rounded-full bg-black/75 border border-white/30 px-3 py-1.5 text-xs font-black text-white active:scale-95">{t('touch.shrink')}</button>
            <span className="rounded-full bg-black/75 px-2 py-1.5 text-xs font-black text-white">{selected ? `${btnNames[selected] ?? ''} ${Math.round((layout.sz[selected] ?? 1) * 100)}%` : t('touch.allSize', { n: Math.round(layout.size * 100) })}</span>
            <button type="button" onPointerDown={(e) => { e.preventDefault(); bump(0.1) }} className="rounded-full bg-black/75 border border-white/30 px-3 py-1.5 text-xs font-black text-white active:scale-95">{t('touch.grow')}</button>
            {selected && <button type="button" onPointerDown={(e) => { e.preventDefault(); setSelected(null) }} className="rounded-full bg-black/75 border border-white/30 px-3 py-1.5 text-xs font-black text-sky-300 active:scale-95">{t('touch.editAll')}</button>}
            <button type="button" onPointerDown={(e) => { e.preventDefault(); resetLayout() }} className="rounded-full bg-black/75 border border-white/30 px-3 py-1.5 text-xs font-black text-orange-300 active:scale-95">{t('touch.reset')}</button>
            <button type="button" onPointerDown={(e) => { e.preventDefault(); saveActiveControls(); setSavedToast(true); setTimeout(() => setSavedToast(false), 1500) }} className="rounded-full bg-emerald-500/85 border border-emerald-200/70 px-3 py-1.5 text-xs font-black text-white active:scale-95">{savedToast ? tc('✓ 已儲存！') : tc('儲存配置')}</button>
            <button type="button" onPointerDown={(e) => { e.preventDefault(); saveActiveControls(); setEditing(false); setSelected(null) }} className="rounded-full bg-yellow-300 border border-black px-3 py-1.5 text-xs font-black text-black active:scale-95">{t('touch.done')}</button>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-1 px-2">
            {[0, 1, 2].map((idx) => {
              const slot = presets[idx]
              return (
                <div key={idx} className="flex items-center gap-0.5 rounded-full bg-black/75 border border-white/20 px-2 py-0.5 text-[11px]">
                  <button
                    type="button"
                    disabled={!slot}
                    onPointerDown={(e) => { e.preventDefault(); if (slot) { applyControlPreset(idx); setLayout(loadLayout()) } }}
                    className={`font-black ${slot ? 'text-sky-300 active:scale-95' : 'text-white/35'}`}
                  >
                    {slot ? `${tc('載入')} #${idx + 1}` : `${tc('空槽')} #${idx + 1}`}
                  </button>
                  <button
                    type="button"
                    onPointerDown={(e) => { e.preventDefault(); setPresets(saveControlPreset(idx)); setSavedToast(true); setTimeout(() => setSavedToast(false), 1200) }}
                    className="ml-1 rounded-full bg-white/15 px-1.5 py-0.5 font-black text-yellow-200 active:scale-95"
                  >
                    {tc('存')}
                  </button>
                </div>
              )
            })}
          </div>
        </div>
      )}

      {/* 左下半區：動態浮動虛擬搖桿觸控區（隨拇指落點定位） */}
      <div
        ref={zoneRef}
        onPointerDown={(e) => {
          if (editing) return
          e.preventDefault()
          e.stopPropagation()
          if (stickPtrRef.current !== null) return
          const el = zoneRef.current
          if (!el) return
          const rect = el.getBoundingClientRect()
          const maxR = 54
          const localX = Math.max(maxR + 12, Math.min(rect.width - maxR - 6, e.clientX - rect.left))
          const localY = Math.max(maxR + 12, Math.min(rect.height - maxR - 12, e.clientY - rect.top))
          stickPtrRef.current = e.pointerId
          try { e.currentTarget.setPointerCapture(e.pointerId) } catch { /* ignore */ }
          anchorRef.current = {
            clientX: rect.left + localX,
            clientY: rect.top + localY,
            localX,
            localY,
          }
          updateStick(e.clientX, e.clientY)
        }}
        onPointerMove={(e) => {
          if (stickPtrRef.current !== e.pointerId) return
          e.preventDefault()
          updateStick(e.clientX, e.clientY)
        }}
        onPointerUp={(e) => {
          if (stickPtrRef.current !== e.pointerId) return
          e.preventDefault()
          resetStick(e.pointerId)
        }}
        onPointerCancel={(e) => resetStick(e.pointerId)}
        onLostPointerCapture={(e) => resetStick(e.pointerId)}
        className="pointer-events-auto absolute bottom-0 left-0 h-[60%] w-[42%] touch-none"
      >
        {stickUi.active ? (
          <div
            className={`absolute ${ringClass}`}
            style={{ left: stickUi.cx - 68, top: stickUi.cy - 68 }}
          >
            {ringInner}
          </div>
        ) : (
          <DragWrap
            id="stick" editing={editing} off={layout.off.stick} sz={layout.sz.stick} selected={selected === 'stick'} onSelect={setSelected} onMove={moveBtn}
            className="absolute pointer-events-auto"
            style={{ bottom: 'max(1.25rem, env(safe-area-inset-bottom))', left: 'max(1.25rem, env(safe-area-inset-left))' }}
          >
            <div style={{ width: `calc(8.5rem * var(--ui-s, 1) * ${layout.size})`, height: `calc(8.5rem * var(--ui-s, 1) * ${layout.size})` }}>
              <div className={ringClass} style={{ transform: uiScale, transformOrigin: 'top left' }}>
                {ringInner}
              </div>
            </div>
          </DragWrap>
        )}
      </div>

      {/* 右下角：仿手把右側菱形 4 鍵（上＝跳躍、右＝普攻、下＝特招／大招、左＝防禦）＋ 抓取小鍵；大招可用時，特招鍵會變成發光的大招鍵 */}
      <div
        className="pointer-events-auto absolute touch-none"
        style={{
          width: '14rem',
          height: '12rem',
          bottom: 'max(0.9rem, env(safe-area-inset-bottom))',
          right: 'max(0.9rem, env(safe-area-inset-right))',
          transform: btnScale,
          transformOrigin: 'bottom right',
        }}
      >
        <DragWrap id="jump" editing={editing} off={layout.off.jump} sz={layout.sz['jump']} selected={selected === 'jump'} onSelect={setSelected} onMove={moveBtn} className="absolute left-[9.1rem] top-[0.85rem]">
          <ActionBtn
          btn="jump"
          label={t('act.jump')}
          className="h-[3.7rem] w-[3.7rem] text-sm border-cyan-300/80 bg-slate-900/85 text-cyan-100"
        />
        </DragWrap>
        <DragWrap id="attack" editing={editing} off={layout.off.attack} sz={layout.sz['attack']} selected={selected === 'attack'} onSelect={setSelected} onMove={moveBtn} className="absolute left-[9.1rem] top-[4.75rem]">
          <ActionBtn
          btn="attack"
          label={t('act.attack')}
          className="h-[3.7rem] w-[3.7rem] text-sm border-red-300 bg-red-600/90 text-white"
        />
        </DragWrap>
        <DragWrap id="skill1" editing={editing} off={layout.off.skill1} sz={layout.sz['skill1']} selected={selected === 'skill1'} onSelect={setSelected} onMove={moveBtn} className="absolute left-[6.35rem] top-[7.5rem]">
          <ActionBtn
          btn={ultReady ? 'ult' : 'skill1'}
          label={ultReady ? t('touch.ult') : t('act.skill1')}
          cd={ultReady ? 0 : skill1Cd}
          glow={!!ultReady}
          className={`h-[3.7rem] w-[3.7rem] text-sm ${ultReady ? 'border-yellow-200 bg-purple-600/95 text-yellow-100 shadow-[0_0_22px_rgba(250,204,21,0.9)]' : 'border-yellow-300 bg-amber-600/90 text-white'}`}
        />
        </DragWrap>
        <DragWrap id="shield" editing={editing} off={layout.off.shield} sz={layout.sz['shield']} selected={selected === 'shield'} onSelect={setSelected} onMove={moveBtn} className="absolute left-[3.6rem] top-[4.75rem]">
          <ActionBtn
          btn="shield"
          label={t('act.shield')}
          sub={t('touch.dodge')}
          className="h-[3.7rem] w-[3.7rem] text-sm border-emerald-300/80 bg-emerald-700/85 text-white"
        />
        </DragWrap>
        <DragWrap id="grab" editing={editing} off={layout.off.grab} sz={layout.sz['grab']} selected={selected === 'grab'} onSelect={setSelected} onMove={moveBtn} className="absolute left-[0.4rem] top-[8rem]">
          <ActionBtn
          btn="grab"
          label={t('act.grab')}
          className="h-11 w-11 text-[11px] border-orange-300/70 bg-zinc-800/85 text-orange-100"
        />
        </DragWrap>
      </div>
    </div>
  )
}
