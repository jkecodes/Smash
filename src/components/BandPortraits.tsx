/** 孤獨搖滾五位角色的專屬頭像（依動畫配色、立體動漫眼、髮絲光澤與舞台聚光背景）。 */
const SKIN = '#fde3d3'

function Eyes({ iris, ring, sweat }: { iris: string; ring?: string; sweat?: boolean }) {
  return (
    <>
      <ellipse cx="48" cy="61" rx="6.2" ry="6.6" fill="#ffffff" />
      <ellipse cx="72" cy="61" rx="6.2" ry="6.6" fill="#ffffff" />
      <ellipse cx="48.5" cy="61.5" rx="4.4" ry="5.3" fill={iris} />
      <ellipse cx="71.5" cy="61.5" rx="4.4" ry="5.3" fill={iris} />
      <circle cx="48.5" cy="62" r={ring ? 2.4 : 2.1} fill={ring ?? '#18181b'} />
      <circle cx="71.5" cy="62" r={ring ? 2.4 : 2.1} fill={ring ?? '#18181b'} />
      <circle cx="50.4" cy="59.2" r="1.6" fill="#ffffff" />
      <circle cx="73.4" cy="59.2" r="1.6" fill="#ffffff" />
      <circle cx="46.8" cy="64" r="0.85" fill="#ffffff" />
      <circle cx="69.8" cy="64" r="0.85" fill="#ffffff" />
      <path d="M41.5,56.5 Q48,53.5 54.5,57" fill="none" stroke="#1e1b2e" strokeWidth="1.9" strokeLinecap="round" />
      <path d="M65.5,57 Q72,53.5 78.5,56.5" fill="none" stroke="#1e1b2e" strokeWidth="1.9" strokeLinecap="round" />
      {sweat && <path d="M84,56 Q87,62 84,66 Q81,62 84,56 Z" fill="#7dd3fc" opacity="0.85" />}
    </>
  )
}

function Face({ smile = 'M55,74 Q60,77.5 65,74' }: { smile?: string }) {
  return (
    <>
      <rect x="53" y="84" width="14" height="14" fill="#f3c5ab" />
      <path d="M33,54 Q33,34 60,34 Q87,34 87,54 Q88,80 60,91 Q32,80 33,54 Z" fill={SKIN} />
      <ellipse cx="41" cy="69" rx="5" ry="2.6" fill="#fda4af" opacity="0.45" />
      <ellipse cx="79" cy="69" rx="5" ry="2.6" fill="#fda4af" opacity="0.45" />
      <path d={smile} fill="none" stroke="#b46b5c" strokeWidth="1.5" strokeLinecap="round" />
    </>
  )
}

export function BandPortrait({ id, uid = 'b' }: { id: string; uid?: string }) {
  const gId = `bg-${uid}-${id}`
  if (id === 'bocchi') return (
    <>
      <defs>
        <radialGradient id={gId} cx="50%" cy="42%" r="72%">
          <stop offset="0%" stopColor="#9d174d" />
          <stop offset="100%" stopColor="#3b071c" />
        </radialGradient>
      </defs>
      <rect width="120" height="120" fill={`url(#${gId})`} />
      <path d="M14,120 L22,95 Q60,84 98,95 L106,120 Z" fill="#f472b6" />
      <path d="M58,92 L62,92 L62,120 L58,120 Z" fill="#fce7f3" />
      <path d="M22,70 Q14,14 60,12 Q106,14 98,70 L101,114 L84,114 L84,70 L36,70 L36,114 L19,114 Z" fill="#f9a8d4" />
      <Face smile="M56,75 Q60,73 64,75" />
      <path d="M32,57 Q35,28 60,26 Q85,28 88,57 Q74,39 60,46 Q46,39 32,57 Z" fill="#f9a8d4" />
      <path d="M40,32 Q60,23 80,32" fill="none" stroke="#fbcfe8" strokeWidth="2.2" opacity="0.85" />
      <Eyes iris="#38bdf8" sweat />
      <path d="M42,51 Q48,48 54,52 M66,52 Q72,48 78,51" fill="none" stroke="#be185d" strokeWidth="1.4" strokeLinecap="round" />
      <rect x="82" y="25" width="11" height="11" rx="2" fill="#7dd3fc" stroke="#0284c7" strokeWidth="1.2" transform="rotate(20 87 30)" />
      <rect x="86" y="38" width="10" height="10" rx="2" fill="#fde047" stroke="#ca8a04" strokeWidth="1.2" transform="rotate(10 91 43)" />
    </>
  )
  if (id === 'nijika') return (
    <>
      <defs>
        <radialGradient id={gId} cx="50%" cy="42%" r="72%">
          <stop offset="0%" stopColor="#92400e" />
          <stop offset="100%" stopColor="#351903" />
        </radialGradient>
      </defs>
      <rect width="120" height="120" fill={`url(#${gId})`} />
      <path d="M18,120 L26,95 Q60,85 94,95 L102,120 Z" fill="#f8fafc" />
      <path d="M52,93 L60,103 L68,93 L76,99 L68,107 L60,103 L52,107 L44,99 Z" fill="#dc2626" />
      <path d="M84,26 Q112,40 108,100 Q96,104 92,96 Q96,60 80,40 Z" fill="#f6d44a" />
      <path d="M28,66 Q22,16 60,12 Q98,16 92,66 Z" fill="#f6d44a" />
      <Face smile="M53,73 Q60,79 67,73" />
      <path d="M33,58 Q34,27 60,25 Q86,27 87,58 Q78,40 66,44 L60,34 L54,44 Q42,40 33,58 Z" fill="#f6d44a" />
      <path d="M40,28 Q58,20 76,26" fill="none" stroke="#fef08a" strokeWidth="2" opacity="0.8" />
      <path d="M58,26 Q53,9 63,5 Q65,16 67,26 Z" fill="#f6d44a" />
      <rect x="85" y="29" width="8" height="8" rx="2" fill="#dc2626" />
      <Eyes iris="#c2410c" />
      <path d="M42,50 Q48,47 54,50 M66,50 Q72,47 78,50" fill="none" stroke="#92400e" strokeWidth="1.4" strokeLinecap="round" />
    </>
  )
  if (id === 'ryo') return (
    <>
      <defs>
        <radialGradient id={gId} cx="50%" cy="42%" r="72%">
          <stop offset="0%" stopColor="#1e3a8a" />
          <stop offset="100%" stopColor="#071226" />
        </radialGradient>
      </defs>
      <rect width="120" height="120" fill={`url(#${gId})`} />
      <path d="M18,120 L26,95 Q60,85 94,95 L102,120 Z" fill="#f1f5f9" />
      <path d="M50,94 L60,100 L70,94 L66,112 L54,112 Z" fill="#111827" />
      <path d="M26,74 Q18,22 60,14 Q102,22 94,74 L92,88 L84,70 L36,70 L28,88 Z" fill="#2f4fb5" />
      <Face smile="M55,75 L65,75" />
      <path d="M33,56 Q36,27 60,25 Q84,27 87,56 L78,46 Q70,38 62,50 Q52,36 42,48 Z" fill="#2f4fb5" />
      <path d="M38,30 Q60,22 82,30" fill="none" stroke="#60a5fa" strokeWidth="1.8" opacity="0.65" />
      <Eyes iris="#a3b83a" />
      <path d="M40,49 L53,52 M80,49 L67,52" stroke="#1e3a8a" strokeWidth="1.8" strokeLinecap="round" />
    </>
  )
  if (id === 'kita') return (
    <>
      <defs>
        <radialGradient id={gId} cx="50%" cy="42%" r="72%">
          <stop offset="0%" stopColor="#991b1b" />
          <stop offset="100%" stopColor="#350505" />
        </radialGradient>
      </defs>
      <rect width="120" height="120" fill={`url(#${gId})`} />
      <path d="M18,120 L26,95 Q60,85 94,95 L102,120 Z" fill="#f5ead6" />
      <path d="M44,95 L60,104 L76,95 L82,103 L60,112 L38,103 Z" fill="#dc2626" />
      <path d="M24,72 Q14,18 60,12 Q106,18 96,72 L100,102 L86,102 L84,70 L36,70 L34,102 L20,102 Z" fill="#ef4a3a" />
      <Face smile="M53,73 Q60,79 67,73" />
      <path d="M33,58 Q34,27 60,24 Q86,27 87,58 Q76,42 62,48 L58,40 Q44,42 33,58 Z" fill="#ef4a3a" />
      <path d="M84,32 Q98,40 94,58" fill="none" stroke="#ef4a3a" strokeWidth="6" strokeLinecap="round" />
      <rect x="80" y="28" width="9" height="5.5" rx="1.5" fill="#fde047" />
      <Eyes iris="#84cc16" />
      <path d="M42,50 Q48,47 54,50 M66,50 Q72,47 78,50" fill="none" stroke="#991b1b" strokeWidth="1.4" strokeLinecap="round" />
      <polygon points="104,22 106,27 111,29 106,31 104,36 102,31 97,29 102,27" fill="#fde047" opacity="0.9" />
    </>
  )
  if (id === 'kikuri') return (
    <>
      <defs>
        <radialGradient id={gId} cx="50%" cy="42%" r="72%">
          <stop offset="0%" stopColor="#581c87" />
          <stop offset="100%" stopColor="#1e0a3c" />
        </radialGradient>
      </defs>
      <rect width="120" height="120" fill={`url(#${gId})`} />
      <path d="M12,120 L20,92 Q60,80 100,92 L108,120 Z" fill="#111827" />
      <path d="M32,96 L88,96 L88,120 L32,120 Z" fill="#6b8e4e" />
      <path d="M52,92 L68,92 L60,100 Z" fill="#111827" />
      <path d="M24,76 Q16,18 60,12 Q104,18 96,76 L90,85 L30,85 Z" fill="#a8246b" />
      <path d="M30,84 Q22,100 30,112 Q40,108 36,92 Z" fill="#a8246b" />
      <Face smile="M52,73 Q60,80 68,73 Z" />
      <path d="M32,58 L88,58 L88,40 Q60,22 32,40 Z" fill="#a8246b" />
      <path d="M32,56 Q60,48 88,56" fill="none" stroke="#7a1850" strokeWidth="1.4" />
      <Eyes iris="#8b5cf6" ring="#e9d5ff" />
      <rect x="87" y="66" width="6" height="16" fill="#111827" stroke="#e5e7eb" strokeWidth="0.8" />
      <circle cx="40" cy="70" r="4.5" fill="#fda4af" opacity="0.7" />
      <circle cx="80" cy="70" r="4.5" fill="#fda4af" opacity="0.7" />
    </>
  )
  return null
}
