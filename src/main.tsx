import './game/audio'
import './game/skills'
import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App'
import './index.css'

if (typeof window !== 'undefined') {
  // 手機瀏覽器（Brave/Safari）的網址列會讓 100vh/100dvh 比「實際看得到的高度」大，按鈕就被擠到畫面外：
  // 改用 visualViewport 量實際可視高度，並依高度算出介面縮放比（矮螢幕縮小按鈕與玩家框）
  const fit = () => {
    const root = document.documentElement.style
    // 只在觸控裝置（手機／平板）啟用；電腦版維持原本的 100dvh 與 1 倍介面
    if (!window.matchMedia?.('(pointer: coarse)').matches) { root.removeProperty('--app-h'); root.removeProperty('--ui-s'); return }
    const h = Math.round(window.visualViewport?.height ?? window.innerHeight)
    root.setProperty('--app-h', `${h}px`)
    root.setProperty('--ui-s', String(Math.max(0.6, Math.min(1, h / 460))))
    // 右側按鈕組預設放大一倍；矮螢幕時最多佔可視高度的 80%（按鈕組原始高度 12rem = 192px），避免超出畫面
    root.setProperty('--btn-s', String(Math.max(0.8, Math.min(2, (h * 0.8) / 192))))
  }
  fit()
  window.addEventListener('resize', fit)
  window.addEventListener('orientationchange', () => setTimeout(fit, 200))
  window.visualViewport?.addEventListener('resize', fit)
}
if (typeof document !== 'undefined') {
  let lastTouchEnd = 0
  const isScrollableTarget = (el: EventTarget | null) =>
    el instanceof Element && !!el.closest('.overflow-y-auto, .overflow-auto, input, textarea, select')

  const blockGesture = (e: Event) => { if (e.cancelable) e.preventDefault() }
  document.addEventListener('gesturestart', blockGesture, { passive: false })
  document.addEventListener('gesturechange', blockGesture, { passive: false })
  document.addEventListener('gestureend', blockGesture, { passive: false })
  document.addEventListener('dblclick', blockGesture, { passive: false })

  // 防止雙指縮放與從螢幕底緣往上滑觸發系統／瀏覽器手勢（iOS / iPadOS）
  document.addEventListener('touchstart', (e) => {
    if (e.touches.length > 1) {
      if (e.cancelable) e.preventDefault()
      return
    }
    const t = e.touches[0]
    if (t && !isScrollableTarget(e.target)) {
      const vh = window.visualViewport?.height ?? window.innerHeight
      // 貼近底部邊緣（34px 內）起手拖曳時阻止瀏覽器預設捲動／上滑行為
      if (t.clientY >= vh - 34 && e.cancelable) {
        // 僅在非點擊按鈕時攔截 touchstart，避免吃掉原生 click；按鈕由 touch-action: none + touchmove 攔截
        if (!(e.target instanceof Element && e.target.closest('button, a, [role="button"]'))) {
          e.preventDefault()
        }
      }
    }
  }, { passive: false })

  document.addEventListener('touchmove', (e) => {
    if (e.touches.length > 1) {
      if (e.cancelable) e.preventDefault()
      return
    }
    if (!isScrollableTarget(e.target) && e.cancelable) {
      e.preventDefault()
    }
  }, { passive: false })

  document.addEventListener('touchend', (e) => {
    const now = Date.now()
    const target = e.target
    if (
      now - lastTouchEnd <= 320 &&
      target instanceof Element &&
      !target.closest('input, textarea, select')
    ) {
      if (!target.closest('button, a, [role="button"]') && e.cancelable) {
        e.preventDefault()
      }
    }
    lastTouchEnd = now
  }, { passive: false })
}

ReactDOM.createRoot(document.getElementById('root')!).render(<App />)
