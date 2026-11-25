import { useEffect } from 'react'
import { useT } from '../game/i18n'

/**
 * 手機只支援橫畫面：直放時蓋一層「請將手機橫放」提示（只在觸控裝置、窄螢幕、直向時顯示，樣式見 index.css）。
 * 另外在第一次點擊時嘗試鎖定橫向（瀏覽器多半只在全螢幕下允許，失敗就靠提示）。
 */
export function RotateNotice() {
  const t = useT()
  useEffect(() => {
    const tryLock = () => {
      try {
        const o = screen.orientation as ScreenOrientation & { lock?: (t: string) => Promise<void> }
        o.lock?.('landscape')?.catch(() => {})
      } catch { /* 不支援就略過 */ }
    }
    window.addEventListener('pointerdown', tryLock, { once: true })
    return () => window.removeEventListener('pointerdown', tryLock)
  }, [])
  return (
    <div className="rotate-notice" role="alert">
      <div className="rotate-phone" aria-hidden></div>
      <div className="rotate-title">{t('rotate.title')}</div>
      <div className="rotate-sub">{t('rotate.sub')}</div>
    </div>
  )
}
