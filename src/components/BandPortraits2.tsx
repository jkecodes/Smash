/** BanG Dream! MyGO!!!!! ＋ Ave Mujica 十位樂手專屬精緻 SVG 頭像（不含與其他作品重複的 ID）。 */
const SKIN = '#fde3d3'

export const BAND2_IDS = new Set([
  'tomori', 'anon', 'rana', 'soyo', 'taki',
  'uika', 'mutsumi', 'umiri', 'nyamu', 'sakiko',
])

function Eyes({ l, r, brow }: { l: string; r?: string; brow: string }) {
  const rc = r ?? l
  return (
    <>
      <ellipse cx="48" cy="61" rx="6.2" ry="6.5" fill="#ffffff" />
      <ellipse cx="72" cy="61" rx="6.2" ry="6.5" fill="#ffffff" />
      <ellipse cx="48.5" cy="61.5" rx="4.4" ry="5.2" fill={l} />
      <ellipse cx="71.5" cy="61.5" rx="4.4" ry="5.2" fill={rc} />
      <circle cx="48.5" cy="62" r="2.1" fill="#09090b" />
      <circle cx="71.5" cy="62" r="2.1" fill="#09090b" />
      <circle cx="50.3" cy="59.2" r="1.5" fill="#ffffff" />
      <circle cx="73.3" cy="59.2" r="1.5" fill="#ffffff" />
      <circle cx="46.8" cy="64" r="0.8" fill="#ffffff" />
      <circle cx="69.8" cy="64" r="0.8" fill="#ffffff" />
      <path d="M41.5,56.5 Q48,53.5 54.5,57" fill="none" stroke="#1e1b2e" strokeWidth="1.9" strokeLinecap="round" />
      <path d="M65.5,57 Q72,53.5 78.5,56.5" fill="none" stroke="#1e1b2e" strokeWidth="1.9" strokeLinecap="round" />
      <path d="M42,50 Q48,48 54,50 M66,50 Q72,48 78,50" fill="none" stroke={brow} strokeWidth="1.4" strokeLinecap="round" />
    </>
  )
}

function Face({ mouth = 'M55,74 Q60,77 65,74' }: { mouth?: string }) {
  return (
    <>
      <rect x="53" y="84" width="14" height="14" fill="#f3c5ab" />
      <path d="M33,54 Q33,34 60,34 Q87,34 87,54 Q88,80 60,91 Q32,80 33,54 Z" fill={SKIN} />
      <ellipse cx="41" cy="69" rx="4.6" ry="2.4" fill="#fda4af" opacity="0.38" />
      <ellipse cx="79" cy="69" rx="4.6" ry="2.4" fill="#fda4af" opacity="0.38" />
      <path d={mouth} fill="none" stroke="#b46b5c" strokeWidth="1.5" strokeLinecap="round" />
    </>
  )
}

function MujicaMask({ trim }: { trim: string }) {
  return (
    <g>
      <path
        fillRule="evenodd"
        d="M32,53 Q46,46 60,54 Q74,46 88,53 L86,68 Q72,70 60,62 Q48,70 34,68 Z M41,60.5 A7,4.8 0 1,0 55,60.5 A7,4.8 0 1,0 41,60.5 Z M65,60.5 A7,4.8 0 1,0 79,60.5 A7,4.8 0 1,0 65,60.5 Z"
        fill="#11131c"
        stroke={trim}
        strokeWidth="2"
      />
      <path d="M35,55 Q47,50 60,57 Q73,50 85,55" fill="none" stroke={trim} strokeWidth="0.9" opacity="0.7" />
    </g>
  )
}

export function BandPortrait2({ id, uid = 'b2' }: { id: string; uid?: string }) {
  const gId = `bg2-${uid}-${id}`
  if (id === 'tomori') return (
    <>
      <defs><radialGradient id={gId} cx="50%" cy="42%" r="72%"><stop offset="0%" stopColor="#1e4d6b" /><stop offset="100%" stopColor="#081a28" /></radialGradient></defs>
      <rect width="120" height="120" fill={`url(#${gId})`} />
      <path d="M16,120 L24,94 Q60,84 96,94 L104,120 Z" fill="#f1f5f9" />
      <path d="M44,94 L60,108 L76,94" fill="none" stroke="#77bbdd" strokeWidth="4" />
      <path d="M26,78 Q18,22 60,14 Q102,22 94,78 L90,88 L30,88 Z" fill="#9790a4" />
      <Face mouth="M56,75 Q60,74 64,75" />
      <path d="M33,58 Q36,28 60,25 Q84,28 87,58 Q74,44 60,50 Q46,44 33,58 Z" fill="#9790a4" />
      <Eyes l="#ec4899" brow="#6b6478" />
      <rect x="65" y="67" width="8" height="3.5" rx="1" fill="#f8fafc" stroke="#cbd5e1" strokeWidth="0.6" transform="rotate(-12 69 68)" />
      <circle cx="96" cy="24" r="3.5" fill="#77bbdd" opacity="0.85" />
    </>
  )
  if (id === 'anon') return (
    <>
      <defs><radialGradient id={gId} cx="50%" cy="42%" r="72%"><stop offset="0%" stopColor="#831843" /><stop offset="100%" stopColor="#2e0717" /></radialGradient></defs>
      <rect width="120" height="120" fill={`url(#${gId})`} />
      <path d="M16,120 L24,94 Q60,84 96,94 L104,120 Z" fill="#f5f5f4" />
      <path d="M48,94 L60,104 L72,94 Z" fill="#ff8899" />
      <path d="M22,74 Q14,16 60,12 Q106,16 98,74 L102,114 L86,114 L84,70 L36,70 L34,114 L18,114 Z" fill="#ff9fb2" />
      <Face mouth="M53,73 Q60,79 67,73" />
      <path d="M33,56 Q34,26 60,24 Q86,26 87,56 Q74,40 60,46 Q46,40 33,56 Z" fill="#ff9fb2" />
      <Eyes l="#9ca3af" brow="#be185d" />
      <circle cx="48" cy="61" r="8.2" fill="#ffffff" fillOpacity="0.12" stroke="#e2e8f0" strokeWidth="1.6" />
      <circle cx="72" cy="61" r="8.2" fill="#ffffff" fillOpacity="0.12" stroke="#e2e8f0" strokeWidth="1.6" />
      <line x1="56.2" y1="61" x2="63.8" y2="61" stroke="#e2e8f0" strokeWidth="1.6" />
    </>
  )
  if (id === 'rana') return (
    <>
      <defs><radialGradient id={gId} cx="50%" cy="42%" r="72%"><stop offset="0%" stopColor="#166534" /><stop offset="100%" stopColor="#071f10" /></radialGradient></defs>
      <rect width="120" height="120" fill={`url(#${gId})`} />
      <path d="M16,120 L24,94 Q60,84 96,94 L104,120 Z" fill="#e7e5e4" />
      <polygon points="32,36 42,10 52,32" fill="#d4d4d8" /><polygon points="36,33 42,16 48,30" fill="#fda4af" />
      <polygon points="88,36 78,10 68,32" fill="#d4d4d8" /><polygon points="84,33 78,16 72,30" fill="#fda4af" />
      <path d="M26,74 Q20,20 60,16 Q100,20 94,74 L88,82 L32,82 Z" fill="#d4d4d8" />
      <Face mouth="M53,74 Q56.5,78 60,74 Q63.5,78 67,74" />
      <path d="M32,56 L42,32 L52,46 L60,30 L70,46 L82,32 L88,56 Q60,40 32,56 Z" fill="#d4d4d8" />
      <Eyes l="#facc15" r="#38bdf8" brow="#71717a" />
      <circle cx="96" cy="26" r="4" fill="#77dd77" opacity="0.85" />
    </>
  )
  if (id === 'soyo') return (
    <>
      <defs><radialGradient id={gId} cx="50%" cy="42%" r="72%"><stop offset="0%" stopColor="#78350f" /><stop offset="100%" stopColor="#261704" /></radialGradient></defs>
      <rect width="120" height="120" fill={`url(#${gId})`} />
      <path d="M16,120 L24,94 Q60,84 96,94 L104,120 Z" fill="#f5f0e6" />
      <path d="M44,94 L60,106 L76,94" fill="none" stroke="#ffdd88" strokeWidth="3.5" />
      <path d="M22,76 Q14,16 60,12 Q106,16 98,76 L102,116 L86,116 L84,70 L36,70 L34,116 L18,116 Z" fill="#8b5a2b" />
      <Face mouth="M54,74 Q60,78 66,74" />
      <path d="M33,58 Q36,26 60,24 Q84,26 87,58 Q74,40 60,48 Q46,40 33,58 Z" fill="#8b5a2b" />
      <Eyes l="#60a5fa" brow="#5c3a1a" />
    </>
  )
  if (id === 'taki') return (
    <>
      <defs><radialGradient id={gId} cx="50%" cy="42%" r="72%"><stop offset="0%" stopColor="#312e81" /><stop offset="100%" stopColor="#101024" /></radialGradient></defs>
      <rect width="120" height="120" fill={`url(#${gId})`} />
      <path d="M16,120 L24,94 Q60,84 96,94 L104,120 Z" fill="#e5e7eb" />
      <path d="M46,94 L60,105 L74,94 Z" fill="#7777aa" />
      <path d="M22,76 Q14,16 60,12 Q106,16 98,76 L100,116 L86,116 L84,70 L36,70 L34,116 L20,116 Z" fill="#2b2230" />
      <Face mouth="M55,75 L65,74" />
      <path d="M33,58 Q36,26 60,24 Q84,26 87,58 L78,42 L62,50 L48,40 Z" fill="#2b2230" />
      <Eyes l="#a78bfa" brow="#18181b" />
    </>
  )
  if (id === 'uika') return (
    <>
      <defs><radialGradient id={gId} cx="50%" cy="42%" r="72%"><stop offset="0%" stopColor="#713f12" /><stop offset="100%" stopColor="#261905" /></radialGradient></defs>
      <rect width="120" height="120" fill={`url(#${gId})`} />
      <path d="M14,120 L22,94 Q60,84 98,94 L106,120 Z" fill="#1f1f2a" />
      <polygon points="48,92 60,108 72,92" fill="#bb9955" />
      <path d="M22,76 Q14,16 60,12 Q106,16 98,76 L102,116 L86,116 L84,70 L36,70 L34,116 L18,116 Z" fill="#f4d27a" />
      <Face mouth="M55,74 Q60,77 65,74" />
      <MujicaMask trim="#d4af37" />
      <path d="M33,56 Q34,26 60,24 Q86,26 87,56 Q74,40 60,46 Q46,40 33,56 Z" fill="#f4d27a" />
      <Eyes l="#a78bfa" brow="#92400e" />
      <circle cx="88" cy="40" r="6" fill="#fbbf24" /><circle cx="88" cy="40" r="2.5" fill="#78350f" />
    </>
  )
  if (id === 'mutsumi') return (
    <>
      <defs><radialGradient id={gId} cx="50%" cy="42%" r="72%"><stop offset="0%" stopColor="#14532d" /><stop offset="100%" stopColor="#071e11" /></radialGradient></defs>
      <rect width="120" height="120" fill={`url(#${gId})`} />
      <path d="M14,120 L22,94 Q60,84 98,94 L106,120 Z" fill="#1f1f2a" />
      <polygon points="48,92 60,108 72,92" fill="#779977" />
      <path d="M24,78 Q18,20 60,14 Q102,20 96,78 L92,88 L28,88 Z" fill="#bfe3c0" />
      <Face mouth="M56,75 L64,75" />
      <MujicaMask trim="#779977" />
      <path d="M33,56 Q36,26 60,24 Q84,26 87,56 Q74,42 60,48 Q46,42 33,56 Z" fill="#bfe3c0" />
      <Eyes l="#f5d06a" brow="#3f6212" />
      <circle cx="32" cy="40" r="5" fill="#f8fafc" /><circle cx="32" cy="40" r="2" fill="#facc15" />
    </>
  )
  if (id === 'umiri') return (
    <>
      <defs><radialGradient id={gId} cx="50%" cy="42%" r="72%"><stop offset="0%" stopColor="#164e63" /><stop offset="100%" stopColor="#06141d" /></radialGradient></defs>
      <rect width="120" height="120" fill={`url(#${gId})`} />
      <path d="M14,120 L22,94 Q60,84 98,94 L106,120 Z" fill="#1f1f2a" />
      <polygon points="48,92 60,108 72,92" fill="#44778f" />
      <path d="M22,76 Q14,16 60,12 Q106,16 98,76 L102,116 L86,116 L84,70 L36,70 L34,116 L18,116 Z" fill="#1c2330" />
      <Face mouth="M55,75 L65,75" />
      <MujicaMask trim="#44778f" />
      <path d="M33,56 Q36,26 60,24 Q84,26 87,56 L76,42 L60,48 L44,42 Z" fill="#1c2330" />
      <Eyes l="#34d399" brow="#0f172a" />
      <circle cx="88" cy="42" r="5" fill="#ef4444" />
    </>
  )
  if (id === 'nyamu') return (
    <>
      <defs><radialGradient id={gId} cx="50%" cy="42%" r="72%"><stop offset="0%" stopColor="#831843" /><stop offset="100%" stopColor="#260718" /></radialGradient></defs>
      <rect width="120" height="120" fill={`url(#${gId})`} />
      <path d="M14,120 L22,94 Q60,84 98,94 L106,120 Z" fill="#1f1f2a" />
      <polygon points="48,92 60,108 72,92" fill="#aa4477" />
      <path d="M24,78 Q18,20 60,14 Q102,20 96,78 L92,86 L28,86 Z" fill="#b58bd6" />
      <Face mouth="M53,73 Q60,79 67,73" />
      <MujicaMask trim="#ec4899" />
      <path d="M33,56 Q34,26 60,24 Q86,26 87,56 Q74,40 60,46 Q46,40 33,56 Z" fill="#b58bd6" />
      <Eyes l="#f472b6" brow="#701a75" />
      <polygon points="94,26 96,30 100,32 96,34 94,38 92,34 88,32 92,30" fill="#f9a8d4" />
    </>
  )
  // sakiko
  return (
    <>
      <defs><radialGradient id={gId} cx="50%" cy="42%" r="72%"><stop offset="0%" stopColor="#1e3a8a" /><stop offset="100%" stopColor="#0c172b" /></radialGradient></defs>
      <rect width="120" height="120" fill={`url(#${gId})`} />
      <path d="M14,120 L22,94 Q60,84 98,94 L106,120 Z" fill="#1f1f2a" />
      <polygon points="48,92 60,108 72,92" fill="#7799cc" />
      <path d="M24,44 C14,54 12,84 22,106 C28,96 32,74 34,54 Z" fill="#4a6fa5" />
      <path d="M96,44 C106,54 108,84 98,106 C92,96 88,74 86,54 Z" fill="#4a6fa5" />
      <path d="M26,74 Q20,20 60,14 Q100,20 94,74 L86,70 L34,70 Z" fill="#4a6fa5" />
      <Face mouth="M55,74 Q60,76.5 65,74" />
      <MujicaMask trim="#7799cc" />
      <path d="M33,56 Q34,26 60,24 Q86,26 87,56 Q74,40 60,46 Q46,40 33,56 Z" fill="#4a6fa5" />
      <path d="M52,20 A9,9 0 1,0 68,20 A7,7 0 1,1 52,20 Z" fill="#fde047" />
      <Eyes l="#f59e0b" brow="#1e3a8a" />
    </>
  )
}
