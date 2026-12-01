import type { CharacterId } from '../game/types'

export interface AnimePortraitSpec {
  bg: string; hair: string; outfit: string; accent: string; eye: string
  blindfold?: boolean; ears?: boolean; horns?: boolean; shortHair?: boolean
  bobHair?: boolean; scar?: boolean; twintails?: boolean; huTaoHat?: boolean
  witchHat?: boolean; glasses?: boolean
}

function renderGenshinPortrait(id: CharacterId, p: AnimePortraitSpec, uid: string) {
  const gId = `anbg-${uid}-${id}`
  const bg = (
    <>
      <defs>
        <radialGradient id={gId} cx="50%" cy="40%" r="74%">
          <stop offset="0%" stopColor={p.accent} stopOpacity="0.48" />
          <stop offset="50%" stopColor={p.bg} />
          <stop offset="100%" stopColor="#060913" />
        </radialGradient>
      </defs>
      <rect width="120" height="120" fill={p.bg} />
      <rect width="120" height="120" fill={`url(#${gId})`} />
    </>
  )

  if (id === 'raiden') {
    return (
      <>
        {bg}
        {/* 諸願百眼之輪（背後雷環與 8 顆發光雷珠） */}
        <circle cx="60" cy="54" r="46" fill="none" stroke="#a855f7" strokeWidth="3.2" opacity="0.6" />
        <circle cx="60" cy="54" r="42" fill="none" stroke="#facc15" strokeWidth="1.2" strokeDasharray="6 5" opacity="0.55" />
        {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => {
          const a = (i / 8) * Math.PI * 2 - Math.PI / 2
          return <circle key={i} cx={60 + Math.cos(a) * 46} cy={54 + Math.sin(a) * 46} r="3" fill="#e879f9" stroke="#fde047" strokeWidth="1" />
        })}
        {/* 深紫背髮＋肩側漸層紫麻花辮與金髮扣 */}
        <path d="M24,48 C24,18 96,18 96,48 L96,94 L24,94 Z" fill="#2e1065" />
        <path d="M26,64 C16,74 14,96 24,114 C34,104 36,84 36,68 Z" fill="#581c87" stroke="#3b0764" strokeWidth="1.2" />
        <circle cx="24" cy="84" r="5" fill="#6b21a8" />
        <circle cx="22" cy="96" r="4.5" fill="#9333ea" />
        <rect x="24" y="64" width="10" height="4" rx="1.5" fill="#facc15" />
        {/* 臉部、銳利紫眸與淚痣 */}
        <rect x="53" y="81" width="14" height="14" fill="#e6b99f" />
        <path d="M35,54 Q35,34 60,34 Q85,34 85,54 Q86,79 60,89 Q34,79 35,54 Z" fill="#fde8dc" />
        <path d="M33,50 L43,31 L52,44 L61,28 L71,44 L84,33 L87,51 Q60,39 33,50 Z" fill="#3b0764" />
        <path d="M33,48 Q30,68 38,84 L41,76 Q37,62 37,48 Z" fill="#4c1d95" />
        <path d="M87,48 Q90,68 82,84 L79,76 Q83,62 83,48 Z" fill="#4c1d95" />
        <ellipse cx="49" cy="59" rx="5.8" ry="5.6" fill="#ffffff" />
        <ellipse cx="71" cy="59" rx="5.8" ry="5.6" fill="#ffffff" />
        <ellipse cx="49.5" cy="59.5" rx="4" ry="4.6" fill="#a855f7" />
        <ellipse cx="70.5" cy="59.5" rx="4" ry="4.6" fill="#a855f7" />
        <circle cx="49.5" cy="60" r="2" fill="#1e1b4b" />
        <circle cx="70.5" cy="60" r="2" fill="#1e1b4b" />
        <circle cx="51.2" cy="57.2" r="1.4" fill="#ffffff" />
        <circle cx="72.2" cy="57.2" r="1.4" fill="#ffffff" />
        <path d="M42,54 Q49,51 55,54.5" fill="none" stroke="#1e1b4b" strokeWidth="1.9" strokeLinecap="round" />
        <path d="M65,54.5 Q71,51 78,54" fill="none" stroke="#1e1b4b" strokeWidth="1.9" strokeLinecap="round" />
        <circle cx="73.5" cy="67" r="1.35" fill="#3b0764" />
        <path d="M56,74 Q60,76 64,74" fill="none" stroke="#9d5d52" strokeWidth="1.4" strokeLinecap="round" />
        {/* 右側櫻花折扇髮飾與紫流蘇 */}
        <g transform="translate(84,38)">
          <path d="M2,-2 L16,-10 L18,4 Z" fill="#facc15" stroke="#ca8a04" strokeWidth="0.9" />
          <line x1="0" y1="4" x2="0" y2="19" stroke="#9333ea" strokeWidth="2.6" strokeLinecap="round" />
          {[0, 1, 2, 3, 4].map((k) => {
            const a = (k / 5) * Math.PI * 2
            return <circle key={k} cx={Math.cos(a) * 5.2} cy={Math.sin(a) * 5.2} r="3.4" fill="#f472b6" />
          })}
          <circle cx="0" cy="0" r="2.5" fill="#fde047" />
        </g>
        {/* 和服不對稱交領、左側巴紋肩甲與朱紅繩雷紋寶石 */}
        <path d="M26,85 L94,85 L102,120 L18,120 Z" fill="#4c1d95" />
        <path d="M40,85 L62,107 L80,85 L72,85 L61,98 L49,85 Z" fill="#e9d5ff" stroke="#facc15" strokeWidth="1.2" />
        <path d="M24,84 L42,84 L38,101 L20,101 Z" fill="#312e81" stroke="#facc15" strokeWidth="1.4" />
        <path d="M35,109 Q60,116 85,109" fill="none" stroke="#dc2626" strokeWidth="3.2" />
        <polygon points="60,105 55,112 60,119 65,112" fill="#facc15" stroke="#a855f7" strokeWidth="1.3" />
      </>
    )
  }

  if (id === 'lumine') {
    return (
      <>
        {bg}
        {/* 星光點綴 */}
        <polygon points="22,26 24,31 29,33 24,35 22,40 20,35 15,33 20,31" fill="#5eead4" opacity="0.85" />
        <polygon points="96,74 97.5,77.5 101,79 97.5,80.5 96,84 94.5,80.5 91,79 94.5,77.5" fill="#fde047" opacity="0.85" />
        {/* 雙分岔白金星光披肩背景 */}
        <path d="M22,86 L46,84 L38,120 L14,120 Z" fill="#f8fafc" stroke="#facc15" strokeWidth="1.3" />
        <path d="M98,86 L74,84 L82,120 L106,120 Z" fill="#f8fafc" stroke="#facc15" strokeWidth="1.3" />
        {/* 金髮鮑伯頭＋貼頰長鬢角 */}
        <path d="M26,48 C26,15 94,15 94,48 L93,82 L27,82 Z" fill="#fde047" />
        <path d="M35,34 Q60,24 85,34" fill="none" stroke="#fef9c3" strokeWidth="2.5" opacity="0.7" />
        <rect x="53" y="81" width="14" height="14" fill="#e6b99f" />
        <path d="M35,54 Q35,34 60,34 Q85,34 85,54 Q86,79 60,89 Q34,79 35,54 Z" fill="#fde8dc" />
        <path d="M32,49 Q58,31 88,49 L83,30 Q60,19 37,30 Z" fill="#fde047" />
        <path d="M32,48 Q28,72 39,92 L44,82 Q38,67 38,48 Z" fill="#facc15" />
        <path d="M88,48 Q92,72 81,92 L76,82 Q82,67 82,48 Z" fill="#facc15" />
        {/* 明亮金眸與柔和笑容 */}
        <ellipse cx="49" cy="59" rx="5.8" ry="6.1" fill="#ffffff" />
        <ellipse cx="71" cy="59" rx="5.8" ry="6.1" fill="#ffffff" />
        <ellipse cx="49.5" cy="59.5" rx="4.1" ry="4.9" fill="#eab308" />
        <ellipse cx="70.5" cy="59.5" rx="4.1" ry="4.9" fill="#eab308" />
        <circle cx="49.5" cy="60" r="1.9" fill="#713f12" />
        <circle cx="70.5" cy="60" r="1.9" fill="#713f12" />
        <circle cx="51.2" cy="57.2" r="1.45" fill="#ffffff" />
        <circle cx="72.2" cy="57.2" r="1.45" fill="#ffffff" />
        <path d="M43,54.2 Q49,51.5 55,54.5" fill="none" stroke="#a16207" strokeWidth="1.7" strokeLinecap="round" />
        <path d="M65,54.5 Q71,51.5 77,54.2" fill="none" stroke="#a16207" strokeWidth="1.7" strokeLinecap="round" />
        <path d="M55,74 Q60,77.5 65,74" fill="none" stroke="#b46b5a" strokeWidth="1.5" strokeLinecap="round" />
        {/* 雙朵因提瓦特花＋雙白色長翎 */}
        <g transform="translate(83,38)">
          <path d="M3,2 L18,16 L8,14 Z" fill="#f8fafc" stroke="#cbd5e1" strokeWidth="0.7" />
          <path d="M5,-1 L22,6 L10,8 Z" fill="#e0f2fe" stroke="#bae6fd" strokeWidth="0.7" />
          {[0, 1, 2, 3, 4].map((k) => {
            const a = (k / 5) * Math.PI * 2
            return <circle key={k} cx={Math.cos(a) * 5} cy={Math.sin(a) * 5} r="3.2" fill="#ffffff" />
          })}
          <circle cx="0" cy="0" r="2.5" fill="#5eead4" />
          <g transform="translate(-7,-7) scale(0.65)">
            {[0, 1, 2, 3, 4].map((k) => {
              const a = (k / 5) * Math.PI * 2
              return <circle key={k} cx={Math.cos(a) * 5} cy={Math.sin(a) * 5} r="3.2" fill="#ffffff" />
            })}
            <circle cx="0" cy="0" r="2.4" fill="#5eead4" />
          </g>
        </g>
        {/* 旅人白金裙領與青光胸針 */}
        <path d="M32,85 L88,85 L94,120 L26,120 Z" fill="#f8fafc" />
        <polygon points="46,85 60,104 74,85" fill="#1e3a8a" stroke="#facc15" strokeWidth="1.3" />
        <polygon points="60,92 55,99 60,106 65,99" fill="#5eead4" stroke="#facc15" strokeWidth="1.2" />
      </>
    )
  }

  if (id === 'hutao') {
    return (
      <>
        {bg}
        {/* 火蝶飛舞 */}
        <path d="M18,74 Q12,68 17,64 Q22,68 18,74 Q24,68 25,74 Z" fill="#ef4444" opacity="0.9" />
        <path d="M98,28 Q94,22 99,19 Q103,23 98,28 Q104,23 105,29 Z" fill="#f97316" opacity="0.9" />
        {/* 褐轉紅雙馬尾＋紅髮圈 */}
        <path d="M27,46 C14,54 11,86 20,108 L29,98 Q32,76 34,54 Z" fill="#3f2318" />
        <path d="M19,82 C16,94 17,104 20,110 C27,104 29,94 30,82 Z" fill="#9f1239" />
        <path d="M93,46 C106,54 109,86 100,108 L91,98 Q88,76 86,54 Z" fill="#3f2318" />
        <path d="M101,82 C104,94 103,104 100,110 C93,104 91,94 90,82 Z" fill="#9f1239" />
        <circle cx="29" cy="48" r="3.5" fill="#dc2626" />
        <circle cx="91" cy="48" r="3.5" fill="#dc2626" />
        <path d="M26,46 C26,18 94,18 94,46 L94,82 L26,82 Z" fill="#3f2318" />
        {/* 臉部與招牌梅花瞳 */}
        <rect x="53" y="81" width="14" height="14" fill="#e6b99f" />
        <path d="M35,54 Q35,34 60,34 Q85,34 85,54 Q86,79 60,89 Q34,79 35,54 Z" fill="#fde8d7" />
        <ellipse cx="42" cy="67" rx="4.4" ry="2.1" fill="#fda4af" opacity="0.35" />
        <ellipse cx="78" cy="67" rx="4.4" ry="2.1" fill="#fda4af" opacity="0.35" />
        <path d="M34,49 Q60,35 86,49 L83,32 Q60,22 37,32 Z" fill="#3f2318" />
        <ellipse cx="49" cy="59" rx="5.8" ry="6.2" fill="#ffffff" />
        <ellipse cx="71" cy="59" rx="5.8" ry="6.2" fill="#ffffff" />
        <ellipse cx="49.5" cy="59.5" rx="4.2" ry="5" fill="#ef4444" />
        <ellipse cx="70.5" cy="59.5" rx="4.2" ry="5" fill="#ef4444" />
        {/* 梅花狀金黃瞳孔 */}
        <polygon points="49.5,56.5 52,59.5 49.5,62.5 47,59.5" fill="#fef08a" />
        <polygon points="70.5,56.5 73,59.5 70.5,62.5 68,59.5" fill="#fef08a" />
        <circle cx="51.2" cy="57" r="1.4" fill="#ffffff" />
        <circle cx="72.2" cy="57" r="1.4" fill="#ffffff" />
        <path d="M43,54.5 Q49,51.5 55,55" fill="none" stroke="#271714" strokeWidth="1.8" strokeLinecap="round" />
        <path d="M65,55 Q71,51.5 77,54.5" fill="none" stroke="#271714" strokeWidth="1.8" strokeLinecap="round" />
        <path d="M54,73.5 Q60,78 66,73.5" fill="none" stroke="#a66253" strokeWidth="1.5" strokeLinecap="round" />
        {/* 往生堂乾坤帽：寬帽簷＋紅帶＋五瓣梅花綠葉＋金色符籙 */}
        <ellipse cx="60" cy="36" rx="35" ry="8" fill="#18181b" stroke="#991b1b" strokeWidth="1.6" />
        <path d="M38,34 C40,13 80,13 82,34 Z" fill="#27272a" />
        <path d="M38,32 Q60,36 82,32" fill="none" stroke="#dc2626" strokeWidth="3.2" />
        <g transform="translate(46,27)">
          <polygon points="4,2 9,6 4,5" fill="#15803d" />
          <polygon points="-4,2 -9,6 -4,5" fill="#15803d" />
          {[0, 1, 2, 3, 4].map((k) => {
            const a = (k / 5) * Math.PI * 2
            return <circle key={k} cx={Math.cos(a) * 3.8} cy={Math.sin(a) * 3.8} r="2.5" fill="#ef4444" />
          })}
          <circle cx="0" cy="0" r="1.8" fill="#fde047" />
        </g>
        <rect x="65" y="19" width="7" height="12" rx="1" fill="#fbbf24" stroke="#92400e" strokeWidth="0.8" />
        <line x1="68.5" y1="21" x2="68.5" y2="29" stroke="#991b1b" strokeWidth="1.4" />
        {/* 往生堂立領黑紅長褂＋三金盤扣 */}
        <path d="M29,85 L91,85 L99,120 L21,120 Z" fill="#18181b" />
        <path d="M44,85 L60,104 L76,85 Z" fill="#b91c1c" />
        <rect x="46" y="83" width="28" height="5" rx="2" fill="#dc2626" />
        {[93, 101, 109].map((y) => <rect key={y} x="56.5" y={y} width="7" height="2.4" rx="1" fill="#facc15" />)}
        {/* 招牌可愛水滴狀小幽靈 Boo Tao */}
        <g transform="translate(97,94)">
          <path d="M0,-10 C9,-10 12,-2 10,6 C8,12 2,16 -5,19 C-1,14 -8,11 -10,5 C-12,-2 -9,-10 0,-10 Z" fill="#ffffff" stroke="#e2e8f0" strokeWidth="1" />
          <circle cx="-11" cy="2" r="3.4" fill="#ffffff" />
          <circle cx="11" cy="2" r="3.4" fill="#ffffff" />
          <circle cx="-4" cy="-1" r="1.8" fill="#111827" />
          <circle cx="4" cy="-1" r="1.8" fill="#111827" />
          <ellipse cx="-6.5" cy="1.5" rx="2" ry="1" fill="#fca5a5" />
          <ellipse cx="6.5" cy="1.5" rx="2" ry="1" fill="#fca5a5" />
          <path d="M-2.5,2.5 Q0,5 2.5,2.5" fill="none" stroke="#111827" strokeWidth="1.2" strokeLinecap="round" />
        </g>
      </>
    )
  }

  if (id === 'klee') {
    return (
      <>
        {bg}
        {/* 金髮低雙辮子與紅髮圈 */}
        <path d="M28,48 L22,94 L35,92 L38,54 Z" fill="#fde68a" />
        <path d="M92,48 L98,94 L85,92 L82,54 Z" fill="#fde68a" />
        <circle cx="30" cy="60" r="3.5" fill="#dc2626" />
        <circle cx="90" cy="60" r="3.5" fill="#dc2626" />
        <path d="M28,46 C28,18 92,18 92,46 L90,82 L30,82 Z" fill="#facc15" />
        {/* 精靈尖耳 */}
        <polygon points="35,55 18,48 34,64" fill="#fde8d8" stroke="#eab89d" strokeWidth="1" />
        <polygon points="85,55 102,48 86,64" fill="#fde8d8" stroke="#eab89d" strokeWidth="1" />
        {/* 臉部與活力笑臉 */}
        <rect x="53" y="81" width="14" height="14" fill="#e6b99f" />
        <path d="M35,54 Q35,34 60,34 Q85,34 85,54 Q86,79 60,89 Q34,79 35,54 Z" fill="#fde8d8" />
        <ellipse cx="42" cy="67" rx="4.5" ry="2.2" fill="#fda4af" opacity="0.4" />
        <ellipse cx="78" cy="67" rx="4.5" ry="2.2" fill="#fda4af" opacity="0.4" />
        <path d="M34,49 L44,32 L54,44 L63,31 L73,44 L85,34 L86,49 Q60,38 34,49 Z" fill="#fde047" />
        <ellipse cx="49" cy="59" rx="5.9" ry="6.3" fill="#ffffff" />
        <ellipse cx="71" cy="59" rx="5.9" ry="6.3" fill="#ffffff" />
        <ellipse cx="49.5" cy="59.5" rx="4.2" ry="5" fill="#dc2626" />
        <ellipse cx="70.5" cy="59.5" rx="4.2" ry="5" fill="#dc2626" />
        <circle cx="49.5" cy="60" r="2" fill="#450a0a" />
        <circle cx="70.5" cy="60" r="2" fill="#450a0a" />
        <circle cx="51.2" cy="57.2" r="1.5" fill="#ffffff" />
        <circle cx="72.2" cy="57.2" r="1.5" fill="#ffffff" />
        <path d="M43,54 Q49,51 55,54.5" fill="none" stroke="#a16207" strokeWidth="1.6" strokeLinecap="round" />
        <path d="M65,54.5 Q71,51 77,54" fill="none" stroke="#a16207" strokeWidth="1.6" strokeLinecap="round" />
        <path d="M54,73 Q60,79 66,73" fill="none" stroke="#b91c1c" strokeWidth="1.6" strokeLinecap="round" />
        {/* 紅貝雷帽＋深棕帽簷＋金色四葉草徽章＋雙白羽 */}
        <path d="M26,34 Q60,26 94,34 L88,40 Q60,34 32,40 Z" fill="#451a03" />
        <path d="M28,33 C30,8 90,8 92,33 Z" fill="#dc2626" stroke="#991b1b" strokeWidth="1.4" />
        <polygon points="80,24 96,12 88,28" fill="#fef3c7" />
        <polygon points="82,27 98,20 88,31" fill="#ffffff" />
        <g transform="translate(65,24)">
          <circle cx="-2.4" cy="0" r="2.2" fill="#facc15" /><circle cx="2.4" cy="0" r="2.2" fill="#facc15" />
          <circle cx="0" cy="-2.4" r="2.2" fill="#facc15" /><circle cx="0" cy="2.4" r="2.2" fill="#facc15" />
        </g>
        {/* 紅白圍巾與白色毛絨衣領＋蹦蹦炸彈 */}
        <path d="M30,85 L90,85 L98,120 L22,120 Z" fill="#dc2626" />
        <path d="M40,84 Q60,96 80,84 L82,94 Q60,104 38,94 Z" fill="#b91c1c" />
        <rect x="64" y="92" width="10" height="22" rx="2" fill="#dc2626" />
        <rect x="64" y="104" width="10" height="5" fill="#fef3c7" />
        <circle cx="52" cy="95" r="3.5" fill="#facc15" />
        <g transform="translate(96,101)">
          <ellipse cx="-5" cy="-12" rx="3" ry="6" transform="rotate(-18 -5 -12)" fill="#fef3c7" stroke="#f472b6" strokeWidth="1" />
          <ellipse cx="5" cy="-12" rx="3" ry="6" transform="rotate(18 5 -12)" fill="#fef3c7" stroke="#f472b6" strokeWidth="1" />
          <circle cx="0" cy="0" r="11" fill="#fef3c7" />
          <path d="M-10,-3 C-8,-12 8,-12 10,-3 Z" fill="#dc2626" />
          <circle cx="-3.5" cy="1" r="1.4" fill="#dc2626" />
          <circle cx="3.5" cy="1" r="1.4" fill="#dc2626" />
        </g>
      </>
    )
  }

  // id === 'zhongli'
  return (
    <>
      {bg}
      {/* 玉璋護盾幾何金紋背景 */}
      <polygon points="60,8 106,54 60,100 14,54" fill="none" stroke="#fbbf24" strokeWidth="1.6" opacity="0.45" />
      <polygon points="60,15 99,54 60,93 21,54" fill="none" stroke="#f59e0b" strokeWidth="1" opacity="0.35" />
      {/* 玄黑漸層琥珀長馬尾 */}
      <path d="M29,50 C29,18 91,18 91,50 L90,82 L30,82 Z" fill="#27272a" />
      <path d="M24,68 L17,112 L31,106 L34,70 Z" fill="#27272a" />
      <path d="M18,92 L17,112 L31,106 L31,90 Z" fill="#f59e0b" />
      {/* 單側琥珀耳墜 */}
      <polygon points="86,61 83,66 86,71 89,66" fill="#fbbf24" stroke="#d97706" strokeWidth="0.9" />
      <circle cx="86" cy="74" r="1.7" fill="#facc15" />
      {/* 臉部與沉穩金珀岩眸 */}
      <rect x="53" y="81" width="14" height="14" fill="#e6b99f" />
      <path d="M36,54 Q36,34 60,34 Q84,34 84,54 Q85,79 60,89 Q35,79 36,54 Z" fill="#fde4d2" />
      <path d="M34,49 L44,30 L53,45 L62,27 L72,44 L84,34 L86,50 Q60,38 34,49 Z" fill="#27272a" />
      <path d="M46,35 Q60,31 74,36" fill="none" stroke="#d97706" strokeWidth="1.6" opacity="0.65" />
      <ellipse cx="49" cy="59" rx="5.6" ry="5.5" fill="#ffffff" />
      <ellipse cx="71" cy="59" rx="5.6" ry="5.5" fill="#ffffff" />
      <ellipse cx="49.5" cy="59.5" rx="3.9" ry="4.5" fill="#f59e0b" />
      <ellipse cx="70.5" cy="59.5" rx="3.9" ry="4.5" fill="#f59e0b" />
      <circle cx="49.5" cy="60" r="1.9" fill="#451a03" />
      <circle cx="70.5" cy="60" r="1.9" fill="#451a03" />
      <circle cx="51.2" cy="57.2" r="1.4" fill="#ffffff" />
      <circle cx="72.2" cy="57.2" r="1.4" fill="#ffffff" />
      <path d="M42,54.2 Q49,51.8 55,54.8" fill="none" stroke="#18181b" strokeWidth="1.9" strokeLinecap="round" />
      <path d="M65,54.8 Q71,51.8 78,54.2" fill="none" stroke="#18181b" strokeWidth="1.9" strokeLinecap="round" />
      <path d="M55,74.5 Q60,76 65,74.5" fill="none" stroke="#9d6352" strokeWidth="1.4" strokeLinecap="round" />
      {/* 玄金雙襟高領燕尾服＋白襯衫琥珀領帶＋金岩菱胸針 */}
      <path d="M27,85 L93,85 L101,120 L19,120 Z" fill="#27170a" />
      <polygon points="48,85 60,109 72,85" fill="#f8fafc" stroke="#facc15" strokeWidth="1.3" />
      <polygon points="57.5,87 62.5,87 61.5,112 58.5,112" fill="#d97706" />
      <polygon points="60,86 56,92 60,98 64,92" fill="#facc15" stroke="#92400e" strokeWidth="0.9" />
      <rect x="26" y="83" width="16" height="5" rx="1.5" fill="#facc15" />
      <rect x="78" y="83" width="16" height="5" rx="1.5" fill="#facc15" />
    </>
  )
}

/** 升級版動漫／遊戲／VOCALOID SVG 肖像繪製器（含徑向光暈、立體動漫眼、高光髮絲與全部 40 位角色專屬細節）。 */
export function AnimePortrait({ id, p, uid }: { id: CharacterId; p: AnimePortraitSpec; uid: string }) {
  if (id === 'raiden' || id === 'lumine' || id === 'hutao' || id === 'klee' || id === 'zhongli') {
    return renderGenshinPortrait(id, p, uid)
  }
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
      {id === 'erika' && (
        <path d="M36,34 Q60,20 84,34" fill="none" stroke="#f8fafc" strokeWidth="5.5" strokeDasharray="5 3" />
      )}
      {id === 'youmu' && (
        <>
          <polygon points="60,24 44,14 48,28" fill="#111827" />
          <polygon points="60,24 76,14 72,28" fill="#111827" />
        </>
      )}
      {id === 'chisato' && (
        <polygon points="84,36 98,28 96,46" fill="#dc2626" />
      )}
      {id === 'temari' && (
        <rect x="40" y="34" width="11" height="4" rx="1.5" fill="#38bdf8" />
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
          <circle cx="49.5" cy="60" r="2" fill="#09090b" />
          <circle cx="70.5" cy="60" r="2" fill="#09090b" />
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
