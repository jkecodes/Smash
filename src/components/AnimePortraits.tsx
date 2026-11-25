import type { CharacterId } from '../game/types'

export interface AnimePortraitSpec {
  bg: string; hair: string; outfit: string; accent: string; eye: string
  blindfold?: boolean; ears?: boolean; horns?: boolean; shortHair?: boolean
  bobHair?: boolean; scar?: boolean; twintails?: boolean; huTaoHat?: boolean
  witchHat?: boolean; glasses?: boolean
}

/** 升級版動漫／遊戲／VOCALOID SVG 肖像繪製器（含徑向光暈、立體動漫眼、高光髮絲與全部 40 位角色專屬細節）。 */
export function AnimePortrait({ id, p, uid }: { id: CharacterId; p: AnimePortraitSpec; uid: string }) {
  const gId = `anbg-${uid}-${id}`
  const isBrownSkin = id === 'rintaro' ? '#f7d8c4' : '#fde3d3'
  return (
    <>
      <defs>
        <radialGradient id={gId} cx="50%" cy="40%" r="74%">
          <stop offset="0%" stopColor={p.accent} stopOpacity="0.45" />
          <stop offset="48%" stopColor={p.bg} />
          <stop offset="100%" stopColor="#060913" />
        </radialGradient>
      </defs>
      <rect width="120" height="120" fill={p.bg} />
      <rect width="120" height="120" fill={`url(#${gId})`} />

      {/* 角色專屬背後光環／氣場 */}
      {id === 'raiden' && <circle cx="60" cy="54" r="44" fill="none" stroke="#a855f7" strokeWidth="3.5" strokeDasharray="10 6" opacity="0.65" />}
      {id === 'jinhsi' && <circle cx="60" cy="50" r="38" fill="none" stroke="#fde047" strokeWidth="2.5" opacity="0.7" />}
      {id === 'acheron' && <path d="M12,102 L108,16" stroke="#ef4444" strokeWidth="4" opacity="0.75" />}
      {id === 'hakuri' && <circle cx="60" cy="56" r="42" fill="none" stroke="#38bdf8" strokeWidth="2.5" opacity="0.5" />}
      {id === 'chihiro' && <path d="M14,88 Q26,76 38,88 Q26,98 14,88 Z" fill="#ef4444" opacity="0.75" />}
      {id === 'hibari' && (
        <>
          {/* 雲雀（單行本第 3 集封面）：背後斜揹黑白纏布長槍 ＋ 右上方淡粉紅皺褶髮圈高馬尾 */}
          <line x1="34" y1="7" x2="108" y2="79" stroke="#18181b" strokeWidth="7.5" strokeLinecap="round" />
          <line x1="88" y1="59" x2="105" y2="76" stroke="#f8fafc" strokeWidth="5.8" strokeDasharray="4 2.8" strokeLinecap="round" />
          <path d="M78,26 Q62,4 28,15 Q16,20 12,28 Q32,20 56,28 Q68,31 76,34 Z" fill="#271714" />
          <path d="M72,26 Q52,12 22,22 Q45,20 68,30 Z" fill="#f59e0b" opacity="0.88" />
          <circle cx="80" cy="28" r="7.5" fill="#fbcfe8" stroke="#f472b6" strokeWidth="1.2" />
          <circle cx="76" cy="23" r="3.4" fill="#fdf2f8" />
          <circle cx="84" cy="25" r="3.4" fill="#fdf2f8" />
          <circle cx="85" cy="31" r="3.2" fill="#fbcfe8" />
        </>
      )}

      {/* 背後髮型與特製雙馬尾／鑽頭／飛機頭 */}
      {id === 'josuke' ? (
        <path d="M28,56 L30,22 Q60,4 88,16 L96,42 L84,56 Z" fill="#1e1b4b" stroke="#312e81" strokeWidth="1.5" />
      ) : p.shortHair ? (
        <path d="M31,56 L24,36 L38,22 L52,14 L64,20 L76,14 L87,26 L96,38 L89,56 Z" fill={p.hair} />
      ) : p.bobHair ? (
        <>
          <path d="M28,46 C28,16 92,16 92,46 L94,82 L26,82 Z" fill={p.hair} />
          {id === 'hibari' && (
            <>
              <path d="M27,48 Q26,68 35,78 L39,72 Q34,61 35,48 Z" fill="#f59e0b" />
              <path d="M93,48 Q94,68 85,78 L81,72 Q86,61 85,48 Z" fill="#f59e0b" />
            </>
          )}
        </>
      ) : (
        <path d="M24,46 C24,16 96,16 96,46 L98,108 L22,108 Z" fill={p.hair} />
      )}

      {/* Teto 招牌雙螺旋鑽頭／Miku＆胡桃雙馬尾 */}
      {id === 'teto' ? (
        <>
          <polygon points="24,42 12,62 20,76 14,96 28,84 34,54" fill="#b4373f" stroke="#7f1d1d" strokeWidth="1.4" />
          <polygon points="96,42 108,62 100,76 106,96 92,84 86,54" fill="#b4373f" stroke="#7f1d1d" strokeWidth="1.4" />
        </>
      ) : p.twintails ? (
        <>
          <path d="M28,44 C14,52 10,86 20,108 C28,100 32,76 34,54 Z" fill={p.hair} />
          <path d="M92,44 C106,52 110,86 100,108 C92,100 88,76 86,54 Z" fill={p.hair} />
          {id === 'miku' && (
            <>
              <rect x="24" y="38" width="9" height="9" rx="1.5" fill="#ec4899" stroke="#111827" strokeWidth="1.4" />
              <rect x="87" y="38" width="9" height="9" rx="1.5" fill="#ec4899" stroke="#111827" strokeWidth="1.4" />
            </>
          )}
        </>
      ) : null}

      {/* 龍角與獸耳 */}
      {id === 'ruri' ? (
        <>
          <path d="M38,32 Q30,14 42,6 Q46,18 46,30 Z" fill="#fef3c7" stroke="#f59e0b" strokeWidth="1.2" />
          <path d="M82,32 Q90,14 78,8 Q74,20 74,30 Z" fill="#fef3c7" stroke="#f59e0b" strokeWidth="1.2" />
        </>
      ) : p.horns ? (
        <>
          <polygon points="36,30 42,9 49,28" fill={p.accent} />
          <polygon points="84,30 78,9 71,28" fill={p.accent} />
        </>
      ) : null}

      {p.ears && (
        <>
          <polygon points="30,36 39,6 50,30" fill={id === 'miyabi' ? '#09090b' : p.hair} />
          <polygon points="35,32 40,14 46,29" fill="#fda4af" opacity="0.7" />
          <polygon points="90,36 81,6 70,30" fill={id === 'miyabi' ? '#09090b' : p.hair} />
          <polygon points="85,32 80,14 74,29" fill="#fda4af" opacity="0.7" />
        </>
      )}

      {/* 頸部陰影與立體下巴臉型 */}
      <rect x="53" y="81" width="14" height="14" fill="#e6b99f" />
      <path d="M35,54 Q35,34 60,34 Q85,34 85,54 Q86,79 60,89 Q34,79 35,54 Z" fill={isBrownSkin} />
      <ellipse cx="42" cy="67" rx="4.5" ry="2.2" fill="#fda4af" opacity="0.32" />
      <ellipse cx="78" cy="67" rx="4.5" ry="2.2" fill="#fda4af" opacity="0.32" />

      {/* 瀏海層次與高光（含正邪黑白分色） */}
      {id === 'seija' ? (
        <>
          <path d="M34,48 L44,30 L52,44 L60,30 L60,46 Q46,40 34,48 Z" fill="#1e1b4b" />
          <path d="M60,30 L70,46 L86,36 L86,48 Q72,40 60,46 Z" fill="#f8fafc" />
        </>
      ) : p.shortHair ? (
        <path d="M34,48 L43,29 L52,45 L61,27 L71,45 L84,35 L85,49 Q60,38 34,48 Z" fill={p.hair} />
      ) : (
        <path d="M34,49 Q60,33 86,49 L82,31 Q60,21 38,31 Z" fill={p.hair} />
      )}
      {id === 'spe' && <rect x="57" y="25" width="6" height="14" rx="2" fill="#f8fafc" />}

      {/* 頭頂帽／髮飾／耳機／蝴蝶結 */}
      {p.huTaoHat && (
        <>
          <ellipse cx="60" cy="36" rx="34" ry="8" fill="#18181b" stroke="#ef4444" strokeWidth="1.8" />
          <path d="M38,35 C40,14 80,14 82,35 Z" fill="#27272a" />
          <circle cx="48" cy="28" r="5" fill="#ef4444" /><circle cx="48" cy="28" r="2" fill="#fde047" />
        </>
      )}
      {p.witchHat && (
        <>
          <ellipse cx="60" cy="36" rx="39" ry="8.5" fill="#0f172a" stroke="#fbbf24" strokeWidth="1.6" />
          <polygon points="39,35 60,5 81,35" fill="#1e3a8a" />
        </>
      )}
      {id === 'rapi' && (
        <path d="M36,34 C38,14 86,16 86,34 Z" fill="#991b1b" stroke="#7f1d1d" strokeWidth="1.5" />
      )}
      {id === 'neon' && (
        <path d="M35,34 C37,15 84,15 84,33 Z" fill="#1e293b" stroke="#38bdf8" strokeWidth="1.4" />
      )}
      {id === 'klee' && (
        <>
          <ellipse cx="60" cy="34" rx="34" ry="9" fill="#b91c1c" stroke="#7f1d1d" strokeWidth="1.6" />
          <path d="M34,34 C36,11 84,11 86,34 Z" fill="#dc2626" />
          <circle cx="80" cy="27" r="5.5" fill="#fef3c7" />
          <circle cx="80" cy="27" r="2.2" fill="#fde047" />
        </>
      )}
      {id === 'zhongli' && (
        <>
          <polygon points="60,18 55,28 60,33 65,28" fill="#f59e0b" />
          <circle cx="36" cy="64" r="2.6" fill="#fbbf24" />
          <line x1="36" y1="66" x2="36" y2="75" stroke="#fde047" strokeWidth="1.8" />
        </>
      )}
      {id === 'erika' && (
        <path d="M36,34 Q60,20 84,34" fill="none" stroke="#f8fafc" strokeWidth="5.5" strokeDasharray="5 3" />
      )}
      {id === 'youmu' && (
        <>
          <polygon points="60,24 44,14 48,28" fill="#111827" />
          <polygon points="60,24 76,14 72,28" fill="#111827" />
        </>
      )}
      {id === 'lumine' && (
        <>
          <circle cx="80" cy="38" r="5.5" fill="#ffffff" /><circle cx="80" cy="38" r="2" fill="#5eead4" />
        </>
      )}
      {id === 'chisato' && (
        <polygon points="84,36 98,28 96,46" fill="#dc2626" />
      )}
      {id === 'temari' && (
        <rect x="40" y="34" width="11" height="4" rx="1.5" fill="#38bdf8" />
      )}
      {id === 'raiden' && (
        <circle cx="83" cy="39" r="5.5" fill="#f472b6" />
      )}
      {id === 'yodaka' && (
        <circle cx="34" cy="60" r="5" fill="#0f172a" stroke="#38bdf8" strokeWidth="2" />
      )}
      {id === 'suzuka' && (
        <>
          <rect x="34" y="24" width="8" height="14" rx="3" fill="#22c55e" stroke="#f8fafc" strokeWidth="1.5" />
          <rect x="78" y="24" width="8" height="14" rx="3" fill="#22c55e" stroke="#f8fafc" strokeWidth="1.5" />
        </>
      )}

      {/* 五官：眼罩 or 完整動漫雙眼 + 雀斑 + 刀疤 + 表情嘴線 */}
      {p.blindfold ? (
        <>
          <rect x="36" y="49" width="48" height="14" rx="2.5" fill="#09090b" />
          <line x1="43" y1="56" x2="52" y2="56" stroke="#38bdf8" strokeWidth="1.6" opacity="0.8" />
          <line x1="68" y1="56" x2="77" y2="56" stroke="#38bdf8" strokeWidth="1.6" opacity="0.8" />
        </>
      ) : (
        <>
          <ellipse cx="49" cy="59" rx="5.8" ry="6.2" fill="#ffffff" />
          <ellipse cx="71" cy="59" rx="5.8" ry="6.2" fill="#ffffff" />
          <ellipse cx="49.5" cy="59.5" rx="4.1" ry="5" fill={p.eye} />
          <ellipse cx="70.5" cy="59.5" rx="4.1" ry="5" fill={p.eye} />
          {id === 'hibari' && (
            <>
              <ellipse cx="49.5" cy="61.5" rx="2.8" ry="2.2" fill="#fbbf24" opacity="0.88" />
              <ellipse cx="70.5" cy="61.5" rx="2.8" ry="2.2" fill="#fbbf24" opacity="0.88" />
            </>
          )}
          <circle cx="49.5" cy="60" r="2" fill={id === 'hutao' ? '#fef08a' : '#09090b'} />
          <circle cx="70.5" cy="60" r="2" fill={id === 'hutao' ? '#fef08a' : '#09090b'} />
          <circle cx="51.2" cy="57.2" r="1.45" fill="#ffffff" />
          <circle cx="72.2" cy="57.2" r="1.45" fill="#ffffff" />
          <path d="M43,54.5 Q49,51.5 55,55" fill="none" stroke="#18181b" strokeWidth="1.8" strokeLinecap="round" />
          <path d="M65,55 Q71,51.5 77,54.5" fill="none" stroke="#18181b" strokeWidth="1.8" strokeLinecap="round" />
          {p.glasses && (
            <g>
              <rect x="38.5" y="53" width="19.5" height="12" rx="2" fill="rgba(255,255,255,0.14)" stroke="#e2e8f0" strokeWidth="1.7" />
              <rect x="62" y="53" width="19.5" height="12" rx="2" fill="rgba(255,255,255,0.14)" stroke="#e2e8f0" strokeWidth="1.7" />
              <line x1="58" y1="58.5" x2="62" y2="58.5" stroke="#e2e8f0" strokeWidth="1.6" />
              <line x1="34" y1="57" x2="38.5" y2="58" stroke="#cbd5e1" strokeWidth="1.4" />
              <line x1="81.5" y1="58" x2="86" y2="57" stroke="#cbd5e1" strokeWidth="1.4" />
            </g>
          )}
        </>
      )}

      {id === 'deku' && (
        <>
          <circle cx="42" cy="66" r="1.1" fill="#9a3412" /><circle cx="46" cy="68" r="1.1" fill="#9a3412" />
          <circle cx="78" cy="66" r="1.1" fill="#9a3412" /><circle cx="74" cy="68" r="1.1" fill="#9a3412" />
        </>
      )}
      {id === 'hibari' && (
        <path d="M35,54 Q31,74 49,79 Q36,71 38,54 Z" fill="#271714" />
      )}
      {p.scar && (
        <path d="M68,48 L77,67" stroke="#ef4444" strokeWidth="2.5" strokeLinecap="round" />
      )}
      {id === 'hibari' ? (
        <g>
          <path d="M51,71 Q60,70 69,71 Q68,81 60,81 Q52,81 51,71 Z" fill="#9f1239" stroke="#18181b" strokeWidth="0.9" />
          <path d="M52.5,71.8 Q60,71 67.5,71.8 L66.5,74.8 L53.5,74.8 Z" fill="#ffffff" />
          <ellipse cx="60" cy="78.2" rx="4.5" ry="2.1" fill="#fb7185" />
        </g>
      ) : (
        <path d="M55,74 Q60,77 65,74" fill="none" stroke="#a66253" strokeWidth="1.4" strokeLinecap="round" />
      )}

      {/* 身體服裝、領飾與前緣小特效 */}
      <path d="M30,84 L90,84 L98,120 L22,120 Z" fill={p.outfit} />
      <polygon points="47,84 60,104 73,84" fill={p.accent} />
      {id === 'hibari' && (
        <>
          {/* 寬鬆鮮紅連帽領 ＋ 白色襯衫翻領 ＋ 飄逸洋紅領帶 */}
          <path d="M27,92 Q36,80 48,86 L45,100 L26,101 Z" fill="#b91c1c" />
          <path d="M93,92 Q84,80 72,86 L75,100 L94,101 Z" fill="#b91c1c" />
          <polygon points="48,84 55,95 60,87 65,95 72,84" fill="#ffffff" stroke="#18181b" strokeWidth="0.9" />
          <path d="M58,90 L53,115 L45,119 L59,105 L63,90 Z" fill="#db2777" stroke="#9d174d" strokeWidth="0.8" />
          <path d="M47,98 L47,120" stroke="#18181b" strokeWidth="2.4" />
          <path d="M73,98 L73,120" stroke="#cbd5e1" strokeWidth="1.4" />
        </>
      )}
      {id === 'deku' && <rect x="42" y="80" width="36" height="8" rx="3" fill="#facc15" />}
      {id === 'josuke' && (
        <>
          <circle cx="44" cy="96" r="4" fill="#ec4899" />
          <circle cx="76" cy="96" r="4" fill="#facc15" />
        </>
      )}
      {id === 'hutao' && (
        <g opacity="0.9">
          <circle cx="98" cy="92" r="9" fill="#ffffff" />
          <circle cx="95" cy="91" r="1.6" fill="#09090b" /><circle cx="101" cy="91" r="1.6" fill="#09090b" />
        </g>
      )}
      {id === 'firefly' && (
        <>
          <circle cx="22" cy="28" r="3" fill="#d9f99d" opacity="0.9" />
          <circle cx="96" cy="76" r="2.5" fill="#bef264" opacity="0.85" />
        </>
      )}
      {id === 'ruri' && (
        <>
          <circle cx="22" cy="76" r="4" fill="#fb923c" opacity="0.85" />
          <circle cx="96" cy="30" r="3.5" fill="#67e8f9" opacity="0.85" />
        </>
      )}
    </>
  )
}
