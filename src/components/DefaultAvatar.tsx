import { tc } from '../game/content'

/** 預設頭像：沒設定頭貼時使用。依種子（暱稱或玩家編號）決定底色，圖案是簡單的人形剪影（SVG，不用表情符號）。 */
const hueOf = (seed: string) => {
  let h = 0
  for (let i = 0; i < seed.length; i++) h = (h * 31 + seed.charCodeAt(i)) % 360
  return h
}

export function DefaultAvatar({ seed = 'player', className = 'h-full w-full' }: { seed?: string; className?: string }) {
  const h = hueOf(seed)
  return (
    <svg viewBox="0 0 64 64" className={className} role="img" aria-label={tc('預設頭像')}>
      <defs>
        <linearGradient id={`da-${h}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor={`hsl(${h} 70% 58%)`} />
          <stop offset="1" stopColor={`hsl(${(h + 40) % 360} 65% 36%)`} />
        </linearGradient>
      </defs>
      <rect width="64" height="64" fill={`url(#da-${h})`} />
      <circle cx="32" cy="25" r="11" fill="rgba(255,255,255,0.92)" />
      <path d="M10 64c0-13 9.5-22 22-22s22 9 22 22z" fill="rgba(255,255,255,0.92)" />
    </svg>
  )
}
