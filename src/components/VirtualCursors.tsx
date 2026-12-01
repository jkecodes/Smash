import { useEffect, useRef } from 'react'
import { padSlotOf, readPadStick } from '../game/input'

/**
 * 虛擬游標：鍵盤（WASD、小鍵盤 8/4/2/6 或 T/G/V/B 移動，小鍵盤 0／Enter／Y 點擊，按住 Ctrl 加速）與每支手把（左搖桿移動、X/右扳機點擊、LB/RB 捲動）
 * 各自一個游標，不會動到系統滑鼠。active 為 true 時才顯示與作用。
 */
/** 目前這次點擊是哪個玩家的游標發出的（滑鼠點擊時為 null） */
export const cursorClick: { player: string | null } = { player: null }
/** 是否有任一虛擬游標正停在可點擊元素（按鈕／滑桿等）上 */
export const cursorHovering: { active: boolean } = { active: false }
const COLORS = ['#fde047', '#38bdf8', '#f87171', '#4ade80', '#c084fc', '#fb923c', '#f472b6', '#a3e635']

const KEYDIR: Record<string, [number, number]> = {
  Numpad8: [0, -1], Numpad2: [0, 1], Numpad4: [-1, 0], Numpad6: [1, 0], KeyT: [0, -1], KeyV: [0, 1], KeyG: [-1, 0], KeyB: [1, 0],
  KeyW: [0, -1], KeyS: [0, 1], KeyA: [-1, 0], KeyD: [1, 0],
}
const CLICK = ['Numpad0', 'NumpadEnter', 'Numpad5', 'KeyY']

export function VirtualCursors({ active }: { active: boolean }) {
  const root = useRef<HTMLDivElement>(null)
  const activeRef = useRef(active)
  activeRef.current = active

  useEffect(() => {
    const W = () => window.innerWidth
    const H = () => window.innerHeight
    type Cur = {
      x: number; y: number; el: HTMLDivElement; down: boolean; hover: Element | null; pid: string; color: string; dot: HTMLElement; on: boolean; init?: boolean
      dragRange: HTMLInputElement | null
      nudgeAt: number
    }
    const curs = new Map<string, Cur>()
    const keys = new Set<string>()
    const setRangeValue = (inp: HTMLInputElement, raw: number) => {
      const min = inp.min === '' ? 0 : Number(inp.min)
      const max = inp.max === '' ? 100 : Number(inp.max)
      const step = inp.step === '' || inp.step === 'any' ? 0 : Number(inp.step)
      let v = Math.min(max, Math.max(min, raw))
      if (step > 0) v = Math.round((v - min) / step) * step + min
      v = Math.min(max, Math.max(min, Number(v.toFixed(6))))
      if (String(v) === inp.value) return
      const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set
      if (setter) setter.call(inp, String(v))
      else inp.value = String(v)
      inp.dispatchEvent(new Event('input', { bubbles: true }))
      inp.dispatchEvent(new Event('change', { bubbles: true }))
    }
    const setRangeFromX = (inp: HTMLInputElement, x: number) => {
      const rect = inp.getBoundingClientRect()
      if (rect.width <= 0) return
      const min = inp.min === '' ? 0 : Number(inp.min)
      const max = inp.max === '' ? 100 : Number(inp.max)
      const ratio = Math.min(1, Math.max(0, (x - rect.left) / rect.width))
      setRangeValue(inp, min + ratio * (max - min))
    }
    const nudgeRange = (inp: HTMLInputElement, dir: number) => {
      const min = inp.min === '' ? 0 : Number(inp.min)
      const max = inp.max === '' ? 100 : Number(inp.max)
      const step = inp.step === '' || inp.step === 'any' ? (max - min) / 20 : Number(inp.step)
      const cur = Number(inp.value)
      setRangeValue(inp, (Number.isFinite(cur) ? cur : min) + dir * step)
    }
    const make = (id: string, label: string, color: string): Cur => {
      const el = document.createElement('div')
      el.style.cssText = `position:fixed;left:0;top:0;z-index:9999;pointer-events:none;display:none;will-change:transform;`
      el.innerHTML = `<div style="width:30px;height:30px;margin:-15px 0 0 -15px;border-radius:50%;background:${color};transition:transform .08s,background .08s;border:3px solid #000;box-shadow:0 0 0 2px #fff,0 3px 8px rgba(0,0,0,.6);display:flex;align-items:center;justify-content:center;font:900 12px sans-serif;color:#000">${label}</div>`
      root.current?.appendChild(el)
      const c: Cur = { x: W() / 2, y: H() / 2, el, down: false, hover: null, pid: label.toLowerCase(), color, dot: el.firstElementChild as HTMLElement, on: false, dragRange: null, nudgeAt: 0 }
      curs.set(id, c)
      return c
    }
    const click = (c: Cur) => {
      c.el.style.display = 'none'
      const t = document.elementFromPoint(c.x, c.y) as HTMLElement | null
      c.el.style.display = 'block'
      if (!t) return
      const target = (t.closest('button, a, input, select, label, [role="button"]') as HTMLElement | null) ?? t
      if (target instanceof HTMLInputElement && target.type === 'range' && !target.disabled) {
        c.dragRange = target
        setRangeFromX(target, c.x)
        return
      }
      cursorClick.player = c.pid
      try { target.click() } finally { cursorClick.player = null }
    }
    const scrollAt = (c: Cur, dy: number) => {
      c.el.style.display = 'none'
      let t = document.elementFromPoint(c.x, c.y) as HTMLElement | null
      c.el.style.display = 'block'
      while (t) {
        if (t.scrollHeight > t.clientHeight + 2 && /(auto|scroll)/.test(getComputedStyle(t).overflowY)) { t.scrollTop += dy; return }
        t = t.parentElement
      }
    }
    const kd = (e: KeyboardEvent) => {
      if (!activeRef.current || !(navigator.getGamepads?.() ?? []).some((p) => !!p && p.connected)) return
      if (e.code.startsWith('Control')) { keys.add(e.code); return }
      if (!(e.code in KEYDIR) && !CLICK.includes(e.code)) return
      if (!e.repeat && CLICK.includes(e.code)) { const c = curs.get('kb'); if (c) click(c) }
      keys.add(e.code)
      e.preventDefault()
    }
    const ku = (e: KeyboardEvent) => { keys.delete(e.code) }
    const onBlur = () => {
      keys.clear()
      for (const c of curs.values()) { c.down = false; c.init = false; c.dragRange = null }
    }
    window.addEventListener('keydown', kd)
    window.addEventListener('keyup', ku)
    window.addEventListener('blur', onBlur)
    window.addEventListener('focus', onBlur)
    const dead = (v: number) => (Math.abs(v) < 0.2 ? 0 : v)
    let raf = 0
    let last = performance.now()
    let suppressUntil = 0
    let modalGuard = false
    const loop = (now: number) => {
      raf = requestAnimationFrame(loop)
      const dt = Math.min(0.05, (now - last) / 1000)
      last = now
      const noCursor = !!document.querySelector('[data-no-cursor]')
      const inAssign = !!document.querySelector('[data-pad-assign]')
      if (noCursor) {
        modalGuard = true
        cursorHovering.active = false
        for (const c of curs.values()) {
          c.el.style.display = 'none'
          c.down = true
          c.init = false
          c.dragRange = null
        }
        return
      }
      if (inAssign) modalGuard = true
      else if (modalGuard) {
        modalGuard = false
        suppressUntil = now + 450
        for (const c of curs.values()) {
          c.down = true
          c.init = false
          c.dragRange = null
        }
      }
      const pads = (navigator.getGamepads?.() ?? []).filter((p): p is Gamepad => !!p && p.connected)
      const on = activeRef.current && pads.length > 0 // 沒有手把連接就不顯示游標（用滑鼠／觸控）
      const seen = new Set<string>(['kb'])
      if (!curs.has('kb')) make('kb', 'P1', COLORS[0])
      // 每支手把依「配對到的玩家編號」標示；第 1 號玩家與鍵盤共用同一個 P1 游標；沒配對的手把不出游標
      let p1Pad: Gamepad | undefined
      pads.forEach((p) => {
        const slot = padSlotOf(p.index)
        if (slot === null) return
        if (slot === 1) { p1Pad = p; return }
        const id = 'p' + p.index
        seen.add(id)
        const ex = curs.get(id)
        if (ex && ex.pid !== 'p' + slot) { ex.el.remove(); curs.delete(id) } // 重新配對後換編號
        if (!curs.has(id)) make(id, 'P' + slot, COLORS[(slot - 1) % COLORS.length])
      })
      let anyHover = false
      for (const [id, c] of curs) {
        if (!seen.has(id)) { c.el.remove(); curs.delete(id); continue }
        c.el.style.display = on ? 'block' : 'none'
        if (!on) { c.down = false; c.init = false; c.dragRange = null; continue }
        let mx = 0, my = 0, speed = 700, sc = 0, pressed = false, nudge = 0
        if (id === 'kb') {
          for (const k of keys) { const d = KEYDIR[k]; if (d) { mx += d[0]; my += d[1] } }
          mx = Math.sign(mx); my = Math.sign(my)
          if (mx && my) { mx *= 0.707; my *= 0.707 }
          if (CLICK.some((k) => keys.has(k))) pressed = true
        }
        const p = id === 'kb' ? p1Pad : pads.find((q) => 'p' + q.index === id)
        if (p) {
          if (!mx && !my) {
            const [sx, sy] = readPadStick(p)
            mx = sx
            my = sy
          }
          // 捲動：LB／RB（單支 Joy-Con 的 SL／SR 也行）或雙搖桿手把的「右搖桿上下（axes[3]）」
          // （排除 PS5 DualSense 非標準映射時 axes[3] 為 L2 預設 -1 造成誤捲動）
          const isStd = p.mapping === 'standard'
          const hasRightStick = isStd || (p.axes.length >= 4 && !/dualsense|054c/i.test(p.id))
          sc = (p.buttons[5]?.pressed ? 1 : 0) - (p.buttons[4]?.pressed ? 1 : 0) || (hasRightStick ? dead(p.axes[3] ?? 0) : 0)
          const padAssignBtn = c.on && !!(document.elementFromPoint(c.x, c.y) as HTMLElement | null)?.closest('[data-pad-assign] button')
          pressed = pressed || !!(p.buttons[1]?.pressed || p.buttons[2]?.pressed || p.buttons[7]?.pressed || (padAssignBtn && p.buttons[0]?.pressed))
          if (p.buttons[6]?.pressed) speed = 1500
          const dpadX = (p.buttons[15]?.pressed ? 1 : 0) - (p.buttons[14]?.pressed ? 1 : 0)
          const rx = isStd ? dead(p.axes[2] ?? 0) : 0
          nudge = dpadX || (Math.abs(rx) > 0.35 ? Math.sign(rx) : 0)
        }
        if (id === 'kb' && (keys.has('ControlLeft') || keys.has('ControlRight'))) speed = 1400
        if (c.dragRange && (!pressed || !c.dragRange.isConnected)) c.dragRange = null
        if (c.dragRange) {
          const rect = c.dragRange.getBoundingClientRect()
          c.x = Math.min(rect.right + 2, Math.max(rect.left - 2, c.x + mx * 180 * dt))
          c.y = rect.top + rect.height / 2
          setRangeFromX(c.dragRange, c.x)
        } else {
          c.x = Math.min(W() - 2, Math.max(0, c.x + mx * speed * dt))
          c.y = Math.min(H() - 2, Math.max(0, c.y + my * speed * dt))
        }
        if (sc) scrollAt(c, sc * 900 * dt)
        // 游標剛出現（例如從暫停選單用手把開教學）時，手把上還按著的鍵不算新的一次點擊，否則會連點到兩下
        if (!c.init) c.init = true
        else if (pressed && !c.down) { if (now >= suppressUntil) click(c) }
        c.down = pressed
        c.el.style.transform = `translate(${c.x}px,${c.y}px)`
        // 游標在可點擊的東西上：變大、反白、外圈發光並加上 ▶ 提示
        const under = document.elementFromPoint(c.x, c.y) as HTMLElement | null
        const hoverRange = (under?.closest('input[type="range"]:not([disabled])') as HTMLInputElement | null) ?? null
        if (!c.dragRange && hoverRange && nudge && now - c.nudgeAt > 110) {
          c.nudgeAt = now
          nudgeRange(hoverRange, nudge)
        }
        const clickable = !!under?.closest('button:not([disabled]), a, input:not([disabled]), select, label, [role="button"], [data-pick]')
        if (clickable) anyHover = true
        if (clickable !== c.on) {
          c.on = clickable
          const d = c.dot
          d.style.transform = clickable ? 'scale(1.35)' : 'scale(1)'
          d.style.background = clickable ? '#fff' : c.color
          d.style.color = clickable ? c.color : '#000'
          d.style.webkitTextStroke = clickable ? '0.6px #000' : '0'
          d.style.borderColor = clickable ? c.color : '#000'
          d.style.boxShadow = clickable ? `0 0 0 3px ${c.color},0 0 16px 5px ${c.color}` : '0 0 0 2px #fff,0 3px 8px rgba(0,0,0,.6)'
        }
        if (mx || my) {
          const hit = (document.elementFromPoint(c.x, c.y) as HTMLElement | null)?.closest('[data-pick]') ?? null
          if (hit !== c.hover) {
            c.hover = hit
            const pick = hit?.getAttribute('data-pick')
            if (pick) window.dispatchEvent(new CustomEvent('vcursor-hover', { detail: { player: c.pid, pick } }))
          }
        }
      }
      cursorHovering.active = anyHover
    }
    raf = requestAnimationFrame(loop)
    return () => {
      cancelAnimationFrame(raf)
      window.removeEventListener('keydown', kd)
      window.removeEventListener('keyup', ku)
      window.removeEventListener('blur', onBlur)
      window.removeEventListener('focus', onBlur)
      for (const c of curs.values()) c.el.remove()
      curs.clear()
    }
  }, [])

  return <div ref={root} />
}
