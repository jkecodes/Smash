/** 《我的幸福婚約》美世／清霞、《藥屋少女的呢喃》猫猫／壬氏的專屬頭像（徑向光暈背景、立體動漫眼與精細飾品）。 */
const SKIN = '#fde3d3'

const Face = ({ mouth = 'M55,74 Q60,77 65,74' }: { mouth?: string }) => (
  <>
    <rect x="53" y="84" width="14" height="14" fill="#f3c5ab" />
    <path d="M33,54 Q33,34 60,34 Q87,34 87,54 Q88,80 60,91 Q32,80 33,54 Z" fill={SKIN} />
    <ellipse cx="41" cy="69" rx="4.5" ry="2.2" fill="#fda4af" opacity="0.32" />
    <ellipse cx="79" cy="69" rx="4.5" ry="2.2" fill="#fda4af" opacity="0.32" />
    <path d={mouth} fill="none" stroke="#b46b5c" strokeWidth="1.5" strokeLinecap="round" />
  </>
)

const Eyes = ({ c }: { c: string }) => (
  <>
    <ellipse cx="48" cy="61" rx="6" ry="6.4" fill="#ffffff" />
    <ellipse cx="72" cy="61" rx="6" ry="6.4" fill="#ffffff" />
    <ellipse cx="48.5" cy="61.5" rx="4.2" ry="5.1" fill={c} />
    <ellipse cx="71.5" cy="61.5" rx="4.2" ry="5.1" fill={c} />
    <circle cx="48.5" cy="62" r="2" fill="#09090b" />
    <circle cx="71.5" cy="62" r="2" fill="#09090b" />
    <circle cx="50.3" cy="59.2" r="1.5" fill="#ffffff" />
    <circle cx="73.3" cy="59.2" r="1.5" fill="#ffffff" />
    <path d="M41.5,56.5 Q48,53.5 54.5,57" fill="none" stroke="#1e1b2e" strokeWidth="1.8" strokeLinecap="round" />
    <path d="M65.5,57 Q72,53.5 78.5,56.5" fill="none" stroke="#1e1b2e" strokeWidth="1.8" strokeLinecap="round" />
  </>
)

const Brows = ({ c }: { c: string }) => (
  <path d="M41,51 Q48,48 55,51 M65,51 Q72,48 79,51" fill="none" stroke={c} strokeWidth="1.5" strokeLinecap="round" />
)

export function NovelPortrait({ id, uid = 'nv' }: { id: string; uid?: string }) {
  const gId = `nvbg-${uid}-${id}`
  if (id === 'jinshi') return (
    <>
      <defs><radialGradient id={gId} cx="50%" cy="42%" r="72%"><stop offset="0%" stopColor="#5b21b6" /><stop offset="100%" stopColor="#1e0944" /></radialGradient></defs>
      <rect width="120" height="120" fill={`url(#${gId})`} />
      <path d="M12,120 L22,94 Q60,82 98,94 L108,120 Z" fill="#1f2937" />
      <path d="M48,92 L60,108 L72,92" fill="none" stroke="#fbbf24" strokeWidth="2.4" />
      {/* 束髮冠＋長紫髮 */}
      <rect x="52" y="10" width="16" height="10" rx="3" fill="#fbbf24" stroke="#92400e" strokeWidth="1.2" />
      <line x1="42" y1="15" x2="78" y2="15" stroke="#f8fafc" strokeWidth="2" />
      <path d="M22,76 Q14,22 60,16 Q106,22 98,76 L102,118 L88,118 L86,70 L34,70 L32,118 L18,118 Z" fill="#4c2a6e" />
      <Face mouth="M54,74 Q60,77.5 66,74" />
      <path d="M33,58 Q34,28 60,24 Q86,28 87,58 Q76,42 62,50 Q56,40 44,46 Z" fill="#4c2a6e" />
      <path d="M92,40 L96,116" stroke="#e5e7eb" strokeWidth="2.2" strokeLinecap="round" />
      <Eyes c="#7f1d1d" />
      <Brows c="#2e1065" />
    </>
  )
  if (id === 'maomao') return (
    <>
      <defs><radialGradient id={gId} cx="50%" cy="42%" r="72%"><stop offset="0%" stopColor="#166534" /><stop offset="100%" stopColor="#082e18" /></radialGradient></defs>
      <rect width="120" height="120" fill={`url(#${gId})`} />
      <path d="M14,120 L22,94 Q60,82 98,94 L106,120 Z" fill="#d9e08a" />
      <circle cx="36" cy="108" r="3.5" fill="#7c2d12" /><circle cx="78" cy="104" r="3.5" fill="#7c2d12" /><circle cx="58" cy="112" r="3" fill="#15803d" />
      <path d="M48,92 L60,104 L72,92" fill="none" stroke="#f8fafc" strokeWidth="2.4" />
      {/* 雙側包子髮髻＋橘花 */}
      <circle cx="36" cy="20" r="8.5" fill="#1f4d3a" /><circle cx="84" cy="20" r="8.5" fill="#1f4d3a" />
      <circle cx="84" cy="20" r="4" fill="#fb923c" />
      <path d="M26,78 Q16,20 60,16 Q104,20 94,78 L90,90 L84,72 L36,72 L30,90 Z" fill="#1f4d3a" />
      <Face mouth="M56,75 L64,74" />
      <path d="M32,60 L32,38 Q60,20 88,38 L88,60 L80,48 L40,48 Z" fill="#1f4d3a" />
      <Eyes c="#60a5fa" />
      <Brows c="#14532d" />
      <circle cx="44" cy="70" r="1.2" fill="#a16207" /><circle cx="48" cy="73" r="1.2" fill="#a16207" /><circle cx="76" cy="73" r="1.2" fill="#a16207" /><circle cx="72" cy="70" r="1.2" fill="#a16207" />
    </>
  )
  if (id === 'kiyoka') return (
    <>
      <defs><radialGradient id={gId} cx="50%" cy="42%" r="72%"><stop offset="0%" stopColor="#1e40af" /><stop offset="100%" stopColor="#061226" /></radialGradient></defs>
      <rect width="120" height="120" fill={`url(#${gId})`} />
      <path d="M10,120 L20,94 Q60,84 100,94 L110,120 Z" fill="#1e293b" />
      <ellipse cx="22" cy="96" rx="12" ry="4.5" fill="#facc15" /><ellipse cx="98" cy="96" rx="12" ry="4.5" fill="#facc15" />
      <circle cx="60" cy="104" r="2" fill="#facc15" /><circle cx="60" cy="113" r="2" fill="#facc15" />
      <path d="M24,76 Q16,22 60,16 Q104,22 96,76 L92,88 L86,70 L34,70 L28,88 Z" fill="#e8e2cf" />
      <path d="M86,50 Q100,76 90,108" fill="none" stroke="#e8e2cf" strokeWidth="7" strokeLinecap="round" />
      <rect x="84" y="46" width="8" height="5" rx="1.5" fill="#7c3aed" />
      <Face mouth="M55,75 L65,75" />
      <path d="M33,58 Q34,28 60,24 Q86,28 87,58 Q78,40 64,48 Q58,38 46,46 Z" fill="#e8e2cf" />
      <Eyes c="#64748b" />
      <Brows c="#a8a29e" />
    </>
  )
  if (id === 'miyo') return (
    <>
      <defs><radialGradient id={gId} cx="50%" cy="42%" r="72%"><stop offset="0%" stopColor="#831843" /><stop offset="100%" stopColor="#2e0c21" /></radialGradient></defs>
      <rect width="120" height="120" fill={`url(#${gId})`} />
      <path d="M14,120 L22,94 Q60,82 98,94 L106,120 Z" fill="#fbcfe8" />
      <path d="M44,96 L60,108 L76,96" fill="none" stroke="#fff" strokeWidth="2.4" />
      <rect x="40" y="108" width="40" height="12" fill="#fde68a" />
      <path d="M22,76 Q14,20 60,14 Q106,20 98,76 L102,118 L88,118 L86,70 L34,70 L32,118 L18,118 Z" fill="#3b1f33" />
      <Face mouth="M55,74 Q60,77 65,74" />
      <path d="M33,58 Q34,28 60,24 Q86,28 87,58 Q76,40 62,48 Q50,38 42,48 Z" fill="#3b1f33" />
      <circle cx="40" cy="34" r="4.2" fill="#f9a8d4" /><circle cx="40" cy="34" r="1.6" fill="#fff" />
      <circle cx="50" cy="28" r="3.4" fill="#fbcfe8" /><circle cx="82" cy="36" r="3.8" fill="#f9a8d4" />
      <Eyes c="#6b5b95" />
      <Brows c="#3b1f33" />
    </>
  )
  return null
}
