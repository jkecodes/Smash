import { useEffect, useState } from 'react'
import { CharacterPortrait } from './CharacterPortrait'
import { getMechanic } from '../game/mechanics'
import { chessForm, guardianWeapon, marchPath, raidenBlade, riding, samWings, tetoPear } from '../game/tortleBridge'
import type { CharacterId, FighterId } from '../game/types'

const MULTI_FORM_CHARS = new Set<CharacterId>([
  'firefly',
  'march7th',
  'guardian',
  'chess',
  'xiangqi',
  'mahjong',
  'teto',
  'samura',
  'raiden',
  'jinhsi',
])

function readFormKey(id: FighterId, charId: CharacterId): string {
  switch (charId) {
    case 'firefly': {
      const m = getMechanic(id)
      return m?.kind === 'awaken' && m.activeMs > 0 ? 'firefly:sam' : 'default'
    }
    case 'march7th': {
      const p = marchPath[id] ?? 0
      return p === 1 ? 'march7th:1' : p === 2 ? 'march7th:2' : 'default'
    }
    case 'guardian':
      return (guardianWeapon[id] ?? 0) === 1 ? 'guardian:bow' : 'default'
    case 'chess':
      return `chess:${(chessForm[id] ?? 0) % 5}`
    case 'xiangqi':
      return `xiangqi:${(chessForm[id] ?? 0) % 5}`
    case 'mahjong':
      return `mahjong:${(chessForm[id] ?? 0) % 5}`
    case 'teto':
      return (tetoPear[id] ?? 0) > 0 ? 'teto:pear' : 'default'
    case 'samura': {
      const m = getMechanic(id)
      return (samWings[id] ?? 0) > 0 || (m?.kind === 'awaken' && m.activeMs > 0) ? 'samura:awaken' : 'default'
    }
    case 'raiden':
      return (raidenBlade[id] ?? 0) > 0 ? 'raiden:blade' : 'default'
    case 'jinhsi':
      return (riding[id] ?? 0) > 0 ? 'jinhsi:dragon' : 'default'
    default:
      return 'default'
  }
}

const CHESS_FORMS = [
  { glyph: '♟', bg: '#1e293b', ring: '#94a3b8', fill: '#e2e8f0', accent: '#cbd5e1' },
  { glyph: '♞', bg: '#1e1b4b', ring: '#38bdf8', fill: '#bae6fd', accent: '#38bdf8' },
  { glyph: '♝', bg: '#3b0764', ring: '#c084fc', fill: '#e9d5ff', accent: '#a855f7' },
  { glyph: '♜', bg: '#451a03', ring: '#fb923c', fill: '#fed7aa', accent: '#f97316' },
  { glyph: '♛', bg: '#422006', ring: '#facc15', fill: '#fef08a', accent: '#eab308' },
] as const

const XIANGQI_FORMS = [
  { glyph: '兵', bg: '#450a0a', wood: '#fde68a', rim: '#b45309', ink: '#b91c1c' },
  { glyph: '馬', bg: '#1e1b4b', wood: '#fef3c7', rim: '#0369a1', ink: '#1d4ed8' },
  { glyph: '炮', bg: '#431407', wood: '#fde68a', rim: '#c2410c', ink: '#c2410c' },
  { glyph: '車', bg: '#14532d', wood: '#fef3c7', rim: '#15803d', ink: '#15803d' },
  { glyph: '帥', bg: '#422006', wood: '#fef08a', rim: '#ca8a04', ink: '#991b1b' },
] as const

const MAHJONG_FORMS = [
  { top: '五', bot: '萬', color: '#dc2626', sub: '#18181b' },
  { top: '●', bot: '筒', color: '#2563eb', sub: '#1d4ed8' },
  { top: '║', bot: '條', color: '#16a34a', sub: '#15803d' },
  { top: '東', bot: '', color: '#111827', sub: '#334155' },
  { top: '中', bot: '', color: '#dc2626', sub: '#dc2626' },
] as const

function renderAltPortrait(formKey: string, className: string) {
  if (formKey === 'firefly:sam') {
    return (
      <svg viewBox="0 0 120 120" className={className} aria-hidden="true">
        <rect width="120" height="120" fill="#1c0d06" />
        <circle cx="60" cy="62" r="52" fill="#f97316" opacity="0.28" />
        {/* 烈焰推進器背翼 */}
        <polygon points="10,24 38,52 24,78" fill="#ea580c" stroke="#fed7aa" strokeWidth="2" />
        <polygon points="110,24 82,52 96,78" fill="#ea580c" stroke="#fed7aa" strokeWidth="2" />
        {/* 薩姆銀白重裝胸甲 */}
        <path d="M22 120 L34 80 L60 92 L86 80 L98 120 Z" fill="#cbd5e1" stroke="#334155" strokeWidth="2.5" />
        <polygon points="48,86 60,110 72,86" fill="#2dd4bf" />
        {/* 薩姆機甲頭盔 */}
        <path d="M36 42 L60 16 L84 42 L78 82 L60 90 L42 82 Z" fill="#e2e8f0" stroke="#334155" strokeWidth="2.5" />
        <polygon points="60,14 53,36 67,36" fill="#fb923c" />
        {/* 發光青綠機甲複眼護目鏡 */}
        <polygon points="40,52 57,56 54,66 39,62" fill="#2dd4bf" />
        <polygon points="80,52 63,56 66,66 81,62" fill="#2dd4bf" />
        <polygon points="44,55 54,58 52,63 43,60" fill="#ccfbf1" />
        <polygon points="76,55 66,58 68,63 77,60" fill="#ccfbf1" />
      </svg>
    )
  }

  if (formKey === 'march7th:1') {
    return (
      <svg viewBox="0 0 120 120" className={className} aria-hidden="true">
        <rect width="120" height="120" fill="#083344" />
        <circle cx="60" cy="56" r="46" fill="#2dd4bf" opacity="0.22" />
        {/* 仙舟青金短衣＋交叉雙劍光 */}
        <path d="M22 120 L36 82 L84 82 L98 120 Z" fill="#f8fafc" stroke="#0d9488" strokeWidth="2.5" />
        <polygon points="40,82 60,108 80,82" fill="#0d9488" />
        <line x1="16" y1="96" x2="104" y2="24" stroke="#fde047" strokeWidth="3.5" opacity="0.85" />
        <line x1="104" y1="96" x2="16" y2="24" stroke="#2dd4bf" strokeWidth="3.5" opacity="0.85" />
        {/* 櫻粉短髮與仙舟青金髮簪 */}
        <path d="M26 76 C26 30 40 16 60 16 C80 16 94 30 94 76 L84 84 L36 84 Z" fill="#f9a8d4" />
        <circle cx="60" cy="54" r="21" fill="#fff1f2" />
        <path d="M36 42 L48 28 L60 40 L72 28 L84 42 Q60 22 36 42 Z" fill="#f472b6" />
        <circle cx="82" cy="30" r="6" fill="#14b8a6" stroke="#fde047" strokeWidth="2" />
        <circle cx="51" cy="55" r="4" fill="#0f766e" />
        <circle cx="69" cy="55" r="4" fill="#0f766e" />
        <circle cx="52" cy="54" r="1.5" fill="#fde047" />
        <circle cx="70" cy="54" r="1.5" fill="#fde047" />
        <path d="M54 67 Q60 72 66 67" fill="none" stroke="#be185d" strokeWidth="2.2" strokeLinecap="round" />
      </svg>
    )
  }

  if (formKey === 'march7th:2') {
    return (
      <svg viewBox="0 0 120 120" className={className} aria-hidden="true">
        <rect width="120" height="120" fill="#1e1b4b" />
        <circle cx="60" cy="56" r="48" fill="#818cf8" opacity="0.24" />
        {/* 長夜月暗藍記憶斗篷 */}
        <path d="M18 120 L34 78 Q60 70 86 78 L102 120 Z" fill="#312e81" stroke="#6366f1" strokeWidth="2.2" />
        <path d="M44 82 L60 110 L76 82" fill="#e11d48" opacity="0.85" />
        {/* 淺粉銀長髮＋赤紅記憶水母髮飾 */}
        <path d="M24 88 C22 28 38 14 60 14 C82 14 98 28 96 88 L82 90 L38 90 Z" fill="#fbcfe8" />
        <circle cx="60" cy="54" r="21" fill="#fff1f2" />
        <path d="M35 44 L48 28 L60 40 L72 28 L85 44 Q60 20 35 44 Z" fill="#f9a8d4" />
        <polygon points="84,26 94,34 86,44 76,36" fill="#f43f5e" stroke="#e0e7ff" strokeWidth="1.5" />
        {/* 鮮明紅玉眼瞳 */}
        <circle cx="51" cy="55" r="4.2" fill="#e11d48" />
        <circle cx="69" cy="55" r="4.2" fill="#e11d48" />
        <circle cx="52" cy="54" r="1.5" fill="#ffffff" />
        <circle cx="70" cy="54" r="1.5" fill="#ffffff" />
        <path d="M54 67 L66 67" stroke="#9f1239" strokeWidth="2" strokeLinecap="round" />
      </svg>
    )
  }

  if (formKey === 'guardian:bow') {
    return (
      <svg viewBox="0 0 120 120" className={className} aria-hidden="true">
        <rect width="120" height="120" fill="#082f49" />
        <path d="M18 22 L38 42 L30 48 L52 72" fill="none" stroke="#fde047" strokeWidth="3" />
        {/* 利貝拉 Type.B 雷霆長弓 */}
        <path d="M88 14 Q112 60 88 106" fill="none" stroke="#38bdf8" strokeWidth="6" strokeLinecap="round" />
        <line x1="88" y1="14" x2="88" y2="106" stroke="#fde047" strokeWidth="2" />
        <line x1="48" y1="60" x2="112" y2="60" stroke="#fef08a" strokeWidth="3.5" />
        <polygon points="116,60 104,53 104,67" fill="#fde047" />
        {/* 守護者銀盔騎士 */}
        <path d="M16 120 L26 84 L74 84 L84 120 Z" fill="#2563eb" stroke="#94a3b8" strokeWidth="2" />
        <path d="M26 50 C26 24 74 24 74 50 L70 76 Q50 86 30 76 Z" fill="#cbd5e1" stroke="#475569" strokeWidth="2" />
        <circle cx="50" cy="56" r="17" fill="#fde68a" />
        <path d="M48 12 L42 32 L58 32 Z" fill="#facc15" />
        <circle cx="44" cy="56" r="2.8" fill="#0f172a" />
        <circle cx="56" cy="56" r="2.8" fill="#0f172a" />
        <path d="M44 65 Q50 70 56 65" fill="none" stroke="#92400e" strokeWidth="2" strokeLinecap="round" />
      </svg>
    )
  }

  if (formKey.startsWith('chess:')) {
    const idx = Number(formKey.split(':')[1] ?? 0) % CHESS_FORMS.length
    const c = CHESS_FORMS[idx]
    return (
      <svg viewBox="0 0 120 120" className={className} aria-hidden="true">
        <rect width="120" height="120" fill={c.bg} />
        <rect x="0" y="0" width="60" height="60" fill="#ffffff" opacity="0.06" />
        <rect x="60" y="60" width="60" height="60" fill="#ffffff" opacity="0.06" />
        <circle cx="60" cy="60" r="44" fill="none" stroke={c.ring} strokeWidth="4" opacity="0.7" />
        <circle cx="60" cy="60" r="37" fill={c.accent} opacity="0.16" />
        <text x="60" y="79" textAnchor="middle" fontSize="62" fontWeight="900" fill={c.fill} stroke="#09090b" strokeWidth="2">
          {c.glyph}
        </text>
      </svg>
    )
  }

  if (formKey.startsWith('xiangqi:')) {
    const idx = Number(formKey.split(':')[1] ?? 0) % XIANGQI_FORMS.length
    const c = XIANGQI_FORMS[idx]
    return (
      <svg viewBox="0 0 120 120" className={className} aria-hidden="true">
        <rect width="120" height="120" fill={c.bg} />
        <circle cx="60" cy="60" r="46" fill={c.wood} stroke={c.rim} strokeWidth="6" />
        <circle cx="60" cy="60" r="37" fill="none" stroke={c.ink} strokeWidth="2.5" opacity="0.8" />
        <text x="60" y="79" textAnchor="middle" fontSize="54" fontWeight="900" fill={c.ink}>
          {c.glyph}
        </text>
      </svg>
    )
  }

  if (formKey.startsWith('mahjong:')) {
    const idx = Number(formKey.split(':')[1] ?? 0) % MAHJONG_FORMS.length
    const c = MAHJONG_FORMS[idx]
    return (
      <svg viewBox="0 0 120 120" className={className} aria-hidden="true">
        <rect width="120" height="120" fill="#064e3b" />
        <rect x="22" y="10" width="76" height="100" rx="10" fill="#15803d" stroke="#052e16" strokeWidth="3" />
        <rect x="22" y="10" width="70" height="94" rx="9" fill="#fafaf5" stroke="#d6d3c4" strokeWidth="2.5" />
        {c.bot ? (<><text x="57" y="54" textAnchor="middle" fontSize="34" fontWeight="900" fill={c.color}>
          {c.top}
        </text>
        <text x="57" y="92" textAnchor="middle" fontSize="34" fontWeight="900" fill={c.sub}>
          {c.bot}
        </text></>) : (<text x="57" y="74" textAnchor="middle" fontSize="72" fontWeight="900" fill={c.color}>{c.top}</text>)}
      </svg>
    )
  }

  if (formKey === 'teto:pear') {
    return (
      <svg viewBox="0 0 120 120" className={className} aria-hidden="true">
        <rect width="120" height="120" fill="#365314" />
        <circle cx="60" cy="64" r="48" fill="#bef264" opacity="0.22" />
        {/* 梨子果蒂與葉片 */}
        <path d="M60 12 Q62 20 60 26" stroke="#78350f" strokeWidth="5" strokeLinecap="round" fill="none" />
        <ellipse cx="72" cy="18" rx="11" ry="6" transform="rotate(-20 72 18)" fill="#22c55e" stroke="#14532d" strokeWidth="1.5" />
        {/* 重音紅雙鑽頭（小梨裝飾） */}
        <polygon points="34,34 14,52 28,60" fill="#e11d48" />
        <polygon points="86,34 106,52 92,60" fill="#e11d48" />
        {/* Teto Pear 圓潤青綠西洋梨身體 */}
        <path
          d="M60 22 C76 22 80 42 86 58 C94 78 86 106 60 106 C34 106 26 78 34 58 C40 42 44 22 60 22 Z"
          fill="#a3e635" stroke="#4d7c0f" strokeWidth="3"
        />
        {/* 可愛 Teto 五官 */}
        <circle cx="48" cy="64" r="4.5" fill="#9f1239" />
        <circle cx="72" cy="64" r="4.5" fill="#9f1239" />
        <circle cx="49" cy="63" r="1.5" fill="#ffffff" />
        <circle cx="73" cy="63" r="1.5" fill="#ffffff" />
        <ellipse cx="42" cy="72" rx="5" ry="3" fill="#fda4af" opacity="0.7" />
        <ellipse cx="78" cy="72" rx="5" ry="3" fill="#fda4af" opacity="0.7" />
        <path d="M53 75 Q60 82 67 75" fill="none" stroke="#881337" strokeWidth="2.5" strokeLinecap="round" />
      </svg>
    )
  }

  if (formKey === 'samura:awaken') {
    return (
      <svg viewBox="0 0 120 120" className={className} aria-hidden="true">
        <rect width="120" height="120" fill="#291202" />
        <circle cx="60" cy="60" r="52" fill="#f59e0b" opacity="0.35" />
        {/* 覺醒飛宗「雀」金焰與展開黑羽雙翼 */}
        <polygon points="4,32 42,66 18,92" fill="#09090b" stroke="#f59e0b" strokeWidth="2" />
        <polygon points="116,32 78,66 102,92" fill="#09090b" stroke="#f59e0b" strokeWidth="2" />
        <path d="M22 120 L34 80 L86 80 L98 120 Z" fill="#18181b" stroke="#f59e0b" strokeWidth="1.5" />
        <circle cx="60" cy="54" r="22" fill="#fde68a" />
        <path d="M34 46 C34 22 86 22 86 46 Z" fill="#18181b" />
        {/* 座村橫貫雙眼的疤痕與燃燒金焰光環 */}
        <line x1="42" y1="54" x2="78" y2="54" stroke="#b45309" strokeWidth="3.5" strokeLinecap="round" />
        <path d="M52 67 L68 67" stroke="#78350f" strokeWidth="2.2" strokeLinecap="round" />
        <circle cx="60" cy="56" r="46" fill="none" stroke="#fde047" strokeWidth="3" strokeDasharray="10 6" />
      </svg>
    )
  }

  if (formKey === 'raiden:blade') {
    return (
      <svg viewBox="0 0 120 120" className={className} aria-hidden="true">
        <rect width="120" height="120" fill="#2e1065" />
        {/* 雷電將軍背後諸願百眼之輪 + 夢想一心 */}
        <circle cx="60" cy="58" r="45" fill="none" stroke="#c084fc" strokeWidth="5" />
        <circle cx="60" cy="58" r="38" fill="none" stroke="#f0abfc" strokeWidth="2" strokeDasharray="6 6" />
        <line x1="16" y1="104" x2="106" y2="14" stroke="#e9d5ff" strokeWidth="6" strokeLinecap="round" />
        <line x1="16" y1="104" x2="106" y2="14" stroke="#a855f7" strokeWidth="10" opacity="0.4" strokeLinecap="round" />
        <path d="M26 120 L38 80 L82 80 L94 120 Z" fill="#581c87" />
        <circle cx="60" cy="56" r="20" fill="#fef2f2" />
        <path d="M34 52 C34 24 86 24 86 52 Q72 34 60 36 Q48 34 34 52 Z" fill="#4c1d95" />
        <circle cx="51" cy="56" r="4" fill="#d8b4fe" />
        <circle cx="69" cy="56" r="4" fill="#d8b4fe" />
        <circle cx="51" cy="56" r="2" fill="#ffffff" />
        <circle cx="69" cy="56" r="2" fill="#ffffff" />
      </svg>
    )
  }

  if (formKey === 'jinhsi:dragon') {
    return (
      <svg viewBox="0 0 120 120" className={className} aria-hidden="true">
        <rect width="120" height="120" fill="#0c4a6e" />
        <circle cx="60" cy="58" r="48" fill="#fde047" opacity="0.28" />
        {/* 歲主「角」龍角雙輝弧線 */}
        <path d="M24 22 Q46 18 52 38" fill="none" stroke="#fde047" strokeWidth="5.5" strokeLinecap="round" />
        <path d="M96 22 Q74 18 68 38" fill="none" stroke="#fde047" strokeWidth="5.5" strokeLinecap="round" />
        <circle cx="60" cy="56" r="42" fill="none" stroke="#fef08a" strokeWidth="2.5" strokeDasharray="8 5" />
        <path d="M24 120 L36 82 L84 82 L96 120 Z" fill="#f8fafc" stroke="#38bdf8" strokeWidth="2" />
        <path d="M28 76 C28 32 42 18 60 18 C78 18 92 32 92 76 Z" fill="#e0f2fe" />
        <circle cx="60" cy="56" r="20" fill="#fff7ed" />
        <path d="M36 44 L48 30 L60 40 L72 30 L84 44 Z" fill="#bae6fd" />
        <circle cx="51" cy="56" r="3.6" fill="#ca8a04" />
        <circle cx="69" cy="56" r="3.6" fill="#ca8a04" />
        <circle cx="52" cy="55" r="1.5" fill="#fef08a" />
        <circle cx="70" cy="55" r="1.5" fill="#fef08a" />
      </svg>
    )
  }

  return null
}

/** 玩家狀態框用角色頭像：具有多重型態／變身／持刀覺醒機制的角色會即時切換成目前型態的專屬圖示 */
export function FormPortrait({
  id,
  charId,
  className = 'h-full w-full',
}: {
  id: FighterId
  charId: CharacterId
  className?: string
}) {
  const isMulti = MULTI_FORM_CHARS.has(charId)
  const [formKey, setFormKey] = useState<string>(() => (isMulti ? readFormKey(id, charId) : 'default'))

  useEffect(() => {
    if (!isMulti) {
      setFormKey('default')
      return
    }
    setFormKey(readFormKey(id, charId))
    const iv = window.setInterval(() => {
      const next = readFormKey(id, charId)
      setFormKey((prev) => (prev === next ? prev : next))
    }, 100)
    return () => window.clearInterval(iv)
  }, [id, charId, isMulti])

  if (formKey === 'default') return <CharacterPortrait id={charId} className={className} />
  return renderAltPortrait(formKey, className) ?? <CharacterPortrait id={charId} className={className} />
}
