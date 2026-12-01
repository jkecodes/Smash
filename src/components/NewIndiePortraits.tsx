import type { CharacterId } from '../game/types'

export const NEW_INDIE_PORTRAIT_IDS = new Set<string>([
  'siren', 'guardian', 'hkKnight', 'hornet', 'penitent', 'joseph',
  'spongebob', 'patrick', 'jake', 'tedlutz', 'stsFool', 'stsRegent',
  'stsDefect', 'stsNecro', 'donquixote', 'glimmer', 'genichiro', 'isshin',
  'molly', 'sean', 'duncan', 'nathaniel', 'endor',
  'sbOdyssey', 'sbX3', 'sbBastion', 'sbAries',
  'vector',
  'raidriar', 'siris',
])

/** 16 位新增角色專屬原作還原 SVG 頭像（取代通用預設人臉） */
export function NewIndiePortrait({ id }: { id: CharacterId }) {
  switch (id) {
    case 'hkKnight':
      return (
        <>
          <rect width="120" height="120" fill="#090d16" />
          <circle cx="60" cy="54" r="46" fill="#1e293b" opacity="0.45" />
          {/* 暗藍灰披風 */}
          <path d="M26 120 L34 78 Q60 72 86 78 L94 120 Z" fill="#334155" stroke="#0f172a" strokeWidth="2.5" />
          <path d="M40 80 L48 120 M80 80 L72 120" stroke="#1e293b" strokeWidth="2" />
          {/* 小騎士蒼白雙彎角面具 */}
          <path
            d="M32 48 C30 28 36 14 45 10 C42 22 44 30 50 32 L70 32 C76 30 78 22 75 10 C84 14 90 28 88 48 C90 70 78 82 60 82 C42 82 30 70 32 48 Z"
            fill="#f8fafc" stroke="#0f172a" strokeWidth="3"
          />
          {/* 招牌漆黑空洞大雙眼 */}
          <ellipse cx="47" cy="58" rx="8.5" ry="12" fill="#05070b" />
          <ellipse cx="73" cy="58" rx="8.5" ry="12" fill="#05070b" />
        </>
      )

    case 'hornet':
      return (
        <>
          <rect width="120" height="120" fill="#180a10" />
          <circle cx="60" cy="56" r="46" fill="#7f1d1d" opacity="0.35" />
          {/* 緋紅大披風 */}
          <path d="M20 120 L36 74 Q60 68 84 74 L100 120 Z" fill="#dc2626" stroke="#450a0a" strokeWidth="2.5" />
          <path d="M36 78 L30 120 M84 78 L90 120 M60 76 L60 120" stroke="#991b1b" strokeWidth="2.2" />
          {/* 背後骨針斜露 */}
          <line x1="90" y1="22" x2="108" y2="96" stroke="#e2e8f0" strokeWidth="4" strokeLinecap="round" />
          <circle cx="88" cy="18" r="6" fill="none" stroke="#e2e8f0" strokeWidth="3" />
          {/* 大黃蜂修長雙彎角白面具 */}
          <path
            d="M36 52 C28 32 34 12 46 6 C44 20 48 34 60 36 C72 34 76 20 74 6 C86 12 92 32 84 52 C80 70 72 82 60 82 C48 82 40 70 36 52 Z"
            fill="#f8fafc" stroke="#0f172a" strokeWidth="3"
          />
          {/* 銳利斜橢圓黑眼 */}
          <ellipse cx="48" cy="58" rx="6.5" ry="11" transform="rotate(-12 48 58)" fill="#05070b" />
          <ellipse cx="72" cy="58" rx="6.5" ry="11" transform="rotate(12 72 58)" fill="#05070b" />
        </>
      )

    case 'penitent':
      return (
        <>
          <rect width="120" height="120" fill="#181210" />
          <circle cx="60" cy="62" r="46" fill="#7f1d1d" opacity="0.28" />
          {/* 深灰懺悔長袍與肩甲 */}
          <path d="M22 120 L34 86 Q60 78 86 86 L98 120 Z" fill="#3f3f46" stroke="#18181b" strokeWidth="2.5" />
          {/* 高聳尖錐鐵盔（Capirote） */}
          <path d="M60 4 L39 54 L81 54 Z" fill="#a8a29e" stroke="#292524" strokeWidth="2.5" />
          <path d="M60 4 L60 54" stroke="#57534e" strokeWidth="2" />
          {/* 鐵質悲傷面具 */}
          <path d="M40 52 L80 52 L75 84 Q60 92 45 84 Z" fill="#d6d3d1" stroke="#292524" strokeWidth="2.5" />
          {/* 纏繞荊棘冠冕 */}
          <path d="M36 52 Q60 60 84 52" fill="none" stroke="#7c2d12" strokeWidth="5" strokeLinecap="round" />
          <path d="M42 46 L46 56 M58 49 L60 60 M76 46 L73 56" stroke="#451a03" strokeWidth="2.5" />
          {/* 眼孔與血淚 */}
          <ellipse cx="50" cy="66" rx="4.5" ry="3" fill="#09090b" />
          <ellipse cx="70" cy="66" rx="4.5" ry="3" fill="#09090b" />
          <path d="M50 70 L50 79 M70 70 L70 79" stroke="#dc2626" strokeWidth="2.2" strokeLinecap="round" />
        </>
      )

    case 'spongebob':
      return (
        <>
          <rect width="120" height="120" fill="#0284c7" />
          <circle cx="20" cy="24" r="7" fill="#7dd3fc" opacity="0.45" />
          <circle cx="100" cy="20" r="9" fill="#7dd3fc" opacity="0.4" />
          {/* 棕色方褲＋白襯衫＋紅領帶 */}
          <rect x="26" y="88" width="68" height="32" fill="#78350f" />
          <rect x="26" y="84" width="68" height="12" fill="#f8fafc" />
          <polygon points="56,84 64,84 66,98 60,106 54,98" fill="#ef4444" stroke="#7f1d1d" strokeWidth="1.5" />
          {/* 黃色方形海綿本體 */}
          <rect x="26" y="18" width="68" height="68" rx="8" fill="#fde047" stroke="#ca8a04" strokeWidth="3" />
          {/* 海綿洞孔 */}
          <circle cx="36" cy="28" r="4.5" fill="#ca8a04" opacity="0.55" />
          <circle cx="84" cy="30" r="5" fill="#ca8a04" opacity="0.55" />
          <circle cx="34" cy="74" r="4" fill="#ca8a04" opacity="0.55" />
          <circle cx="85" cy="72" r="3.5" fill="#ca8a04" opacity="0.55" />
          {/* 超大圓眼＋睫毛 */}
          <circle cx="48" cy="48" r="11" fill="#ffffff" stroke="#0f172a" strokeWidth="2" />
          <circle cx="72" cy="48" r="11" fill="#ffffff" stroke="#0f172a" strokeWidth="2" />
          <circle cx="49" cy="48" r="5.5" fill="#38bdf8" />
          <circle cx="71" cy="48" r="5.5" fill="#38bdf8" />
          <circle cx="49" cy="48" r="2.8" fill="#0f172a" />
          <circle cx="71" cy="48" r="2.8" fill="#0f172a" />
          {/* 大笑＋門牙 */}
          <path d="M40 64 Q60 76 80 64" fill="none" stroke="#7f1d1d" strokeWidth="3" strokeLinecap="round" />
          <rect x="52" y="67" width="6.5" height="7.5" rx="1" fill="#ffffff" stroke="#0f172a" strokeWidth="1.2" />
          <rect x="61.5" y="67" width="6.5" height="7.5" rx="1" fill="#ffffff" stroke="#0f172a" strokeWidth="1.2" />
        </>
      )

    case 'patrick':
      return (
        <>
          <rect width="120" height="120" fill="#0369a1" />
          {/* 粉紅尖頭海星身形 */}
          <path d="M60 8 Q76 34 86 92 L92 120 L28 120 L34 92 Q44 34 60 8 Z" fill="#f472b6" stroke="#be185d" strokeWidth="3" />
          {/* 螢光綠紫花短褲 */}
          <rect x="30" y="96" width="60" height="24" fill="#a3e635" />
          <circle cx="44" cy="108" r="5" fill="#a855f7" />
          <circle cx="74" cy="110" r="6" fill="#a855f7" />
          {/* 粗黑眉毛＋呆萌雙眼 */}
          <path d="M42 46 L54 49 M78 46 L66 49" stroke="#1e293b" strokeWidth="4" strokeLinecap="round" />
          <ellipse cx="50" cy="58" rx="7" ry="9" fill="#ffffff" stroke="#0f172a" strokeWidth="2" />
          <ellipse cx="70" cy="58" rx="7" ry="9" fill="#ffffff" stroke="#0f172a" strokeWidth="2" />
          <circle cx="51" cy="58" r="3" fill="#0f172a" />
          <circle cx="69" cy="58" r="3" fill="#0f172a" />
          {/* 開心大嘴 */}
          <path d="M44 74 Q60 86 76 74" fill="none" stroke="#831843" strokeWidth="3.2" strokeLinecap="round" />
        </>
      )

    case 'stsDefect':
      return (
        <>
          <rect width="120" height="120" fill="#0c4a6e" />
          {/* 3 顆環繞法球：雷電黃 / 冰霜青 / 黑暗紫 */}
          <circle cx="18" cy="30" r="9" fill="#fde047" stroke="#ffffff" strokeWidth="1.8" />
          <circle cx="102" cy="30" r="9" fill="#38bdf8" stroke="#e0f2fe" strokeWidth="1.8" />
          <circle cx="60" cy="12" r="7.5" fill="#a855f7" stroke="#f3e8ff" strokeWidth="1.8" />
          {/* 亮藍金屬胸甲＋青藍圍巾披肩 */}
          <path d="M22 120 L34 84 L86 84 L98 120 Z" fill="#0ea5e9" stroke="#082f49" strokeWidth="2.5" />
          <path d="M18 96 Q60 72 102 96 L96 112 Q60 92 24 112 Z" fill="#0e7490" stroke="#083344" strokeWidth="2" />
          {/* 金銅色三瓣裂冠頭部 */}
          <path d="M36 52 L34 30 L48 34 L60 22 L72 34 L86 30 L84 56 L78 82 L42 82 Z" fill="#d4a843" stroke="#713f12" strokeWidth="2.8" />
          <path d="M40 38 L46 46 L42 52" fill="none" stroke="#713f12" strokeWidth="2.2" />
          {/* 大小發光青藍圓眼 */}
          <circle cx="60" cy="58" r="14" fill="#0284c7" stroke="#082f49" strokeWidth="2.5" />
          <circle cx="60" cy="58" r="9" fill="#38bdf8" />
          <circle cx="56" cy="54" r="3.5" fill="#e0f2fe" />
          <circle cx="60" cy="36" r="5.5" fill="#38bdf8" stroke="#082f49" strokeWidth="1.8" />
        </>
      )

    case 'glimmer':
      return (
        <>
          <rect width="120" height="120" fill="#291d12" />
          {/* 高燃巨型火柴火柱光暈 */}
          <ellipse cx="92" cy="36" rx="22" ry="34" fill="#f97316" opacity="0.32" />
          <path d="M84 54 Q92 4 100 54 Z" fill="#f97316" />
          <path d="M88 54 Q92 16 96 54 Z" fill="#fef08a" />
          <rect x="86" y="54" width="12" height="58" rx="3" transform="rotate(14 92 80)" fill="#7c2d12" stroke="#451a03" strokeWidth="2" />
          {/* 米黃草編披肩斗篷＋深藍黑圓身小鳥 */}
          <path d="M22 118 L34 74 L76 74 L86 118 Z" fill="#c9b57c" stroke="#451a03" strokeWidth="2" />
          <circle cx="52" cy="68" r="22" fill="#0f172a" stroke="#020617" strokeWidth="2" />
          {/* 深藍尖喙＋招牌大白眼黑瞳 */}
          <polygon points="32,68 18,73 34,76" fill="#1e3a5f" stroke="#020617" strokeWidth="1.5" />
          <circle cx="44" cy="68" r="9.5" fill="#ffffff" stroke="#020617" strokeWidth="2" />
          <circle cx="41.5" cy="68" r="5" fill="#09090b" />
          <circle cx="40" cy="66" r="1.8" fill="#ffffff" />
          {/* 招牌草編圓錐斗笠＋頂端草結 */}
          <path d="M18 62 L54 28 L86 64 Q52 54 18 62 Z" fill="#d6c38c" stroke="#574321" strokeWidth="2.5" />
          <path d="M48 30 L52 18 L60 20 L56 30 Z" fill="#bfa76f" stroke="#574321" strokeWidth="1.8" />
        </>
      )

    case 'jake':
      return (
        <>
          <rect width="120" height="120" fill="#0f172a" />
          {/* 白色帽T＋牛仔外套領口 */}
          <path d="M22 120 L34 86 L86 86 L98 120 Z" fill="#2563eb" />
          <path d="M40 86 L60 112 L80 86 Z" fill="#f8fafc" />
          {/* 臉部 */}
          <circle cx="60" cy="60" r="26" fill="#fed7aa" stroke="#7c2d12" strokeWidth="2" />
          {/* 橘金瀏海 */}
          <path d="M36 52 L44 42 L54 50 L66 42 L76 50 L84 48" fill="#d97706" />
          {/* 紅白棒球帽 */}
          <path d="M32 46 C34 22 86 22 88 46 Z" fill="#dc2626" stroke="#7f1d1d" strokeWidth="2" />
          <rect x="44" y="28" width="32" height="16" rx="4" fill="#f8fafc" />
          <path d="M26 46 L96 46 Q60 54 26 46 Z" fill="#b91c1c" />
          {/* 雙眼與自信笑容 */}
          <circle cx="50" cy="60" r="4" fill="#0284c7" />
          <circle cx="70" cy="60" r="4" fill="#0284c7" />
          <path d="M50 72 Q60 79 70 72" fill="none" stroke="#7c2d12" strokeWidth="2.5" strokeLinecap="round" />
        </>
      )

    case 'tedlutz':
      return (
        <>
          <rect width="120" height="120" fill="#1a2e05" />
          {/* 圓胖橄欖綠保安外套＋淺綠翻領＋黑領帶＋雙胸袋 */}
          <path d="M12 120 C16 84 32 82 56 82 C80 82 96 84 100 120 Z" fill="#7c942d" stroke="#365314" strokeWidth="2.2" />
          <polygon points="44,82 56,102 68,82" fill="#bef264" />
          <polygon points="53,86 59,86 57,104 55,104" fill="#18181b" />
          <rect x="26" y="96" width="15" height="12" rx="2" fill="#65a30d" stroke="#365314" strokeWidth="1.5" />
          <rect x="71" y="96" width="15" height="12" rx="2" fill="#65a30d" stroke="#365314" strokeWidth="1.5" />
          {/* 圓胖臉龐＋大橘鼻＋招牌厚黑八字鬍 */}
          <ellipse cx="56" cy="60" rx="22" ry="25" fill="#f5a962" stroke="#9a3412" strokeWidth="2" />
          {/* 橄欖綠警帽＋黑帽簷遮眼 */}
          <path d="M28 42 L34 18 Q56 12 78 18 L84 42 Z" fill="#65a30d" stroke="#365314" strokeWidth="2" />
          <path d="M26 42 Q56 34 86 42 Q56 52 26 42 Z" fill="#18181b" />
          <ellipse cx="56" cy="52" rx="8" ry="6" fill="#ea580c" />
          <path d="M35 62 Q56 50 77 62 L74 68 Q56 60 38 68 Z" fill="#18181b" />
          {/* 右下角搭檔犬 Dog：米白尖耳牛頭梗＋紅刺項圈 */}
          <ellipse cx="96" cy="98" rx="15" ry="14" fill="#f5efe0" stroke="#78716c" strokeWidth="1.8" />
          <polygon points="84,88 81,72 92,84" fill="#f5efe0" stroke="#78716c" strokeWidth="1.6" />
          <polygon points="108,88 111,72 100,84" fill="#f5efe0" stroke="#78716c" strokeWidth="1.6" />
          <path d="M84 109 Q96 116 108 109" fill="none" stroke="#dc2626" strokeWidth="5" strokeLinecap="round" />
          <circle cx="90" cy="112" r="2" fill="#e2e8f0" />
          <circle cx="96" cy="113" r="2" fill="#e2e8f0" />
          <circle cx="102" cy="112" r="2" fill="#e2e8f0" />
          <circle cx="91" cy="95" r="2.6" fill="#18181b" />
          <circle cx="101" cy="95" r="2.6" fill="#18181b" />
          <ellipse cx="96" cy="102" rx="4.5" ry="3.2" fill="#18181b" />
        </>
      )

    case 'guardian':
      return (
        <>
          <rect width="120" height="120" fill="#1e3a8a" />
          {/* 背後飄揚深紅披風＋紅頭盔羽飾 */}
          <path d="M16 120 L28 84 L92 84 L104 120 Z" fill="#b91c1c" />
          <path d="M56 12 C28 6 14 26 8 44 C26 36 40 30 56 26 Z" fill="#dc2626" stroke="#7f1d1d" strokeWidth="2" />
          {/* 銀白鎧甲＋深紅圍巾 */}
          <path d="M28 120 L36 86 L84 86 L92 120 Z" fill="#e2e8f0" stroke="#94a3b8" strokeWidth="2" />
          <path d="M36 84 Q60 96 84 84 L80 98 Q60 106 40 98 Z" fill="#dc2626" />
          {/* 金髮與溫和笑臉＋翠綠雙眼 */}
          <path d="M32 82 C30 52 38 36 60 36 C82 36 90 52 88 82 Z" fill="#fde047" />
          <circle cx="60" cy="64" r="22" fill="#fff7ed" />
          <path d="M38 56 L46 46 L54 56 L62 46 L70 56 L82 52 L80 42 Q60 34 40 42 Z" fill="#fde047" />
          <circle cx="51" cy="64" r="4.5" fill="#22c55e" />
          <circle cx="69" cy="64" r="4.5" fill="#22c55e" />
          <circle cx="49.5" cy="62.5" r="1.5" fill="#ffffff" />
          <circle cx="67.5" cy="62.5" r="1.5" fill="#ffffff" />
          <path d="M54 75 Q60 80 66 75" fill="none" stroke="#b45309" strokeWidth="2" strokeLinecap="round" />
          {/* 銀白開面騎士頭盔（帶金屬護目格柵） */}
          <path d="M34 52 C34 24 86 24 86 52 L82 44 Q60 34 38 44 Z" fill="#e2e8f0" stroke="#475569" strokeWidth="2.5" />
          <path d="M44 30 L76 30 L80 42 L40 42 Z" fill="#cbd5e1" stroke="#475569" strokeWidth="2" />
          <path d="M50 32 L50 40 M57 32 L57 40 M63 32 L63 40 M70 32 L70 40" stroke="#334155" strokeWidth="2" />
          {/* 右下角紅白金十字大盾 */}
          <path d="M84 74 L112 82 L106 118 L84 114 Z" fill="#dc2626" stroke="#fde047" strokeWidth="2.2" />
          <path d="M97 86 L97 108 M90 95 L104 95" stroke="#fde047" strokeWidth="3.5" />
        </>
      )

    case 'siren':
      return (
        <>
          <rect width="120" height="120" fill="#1e1b4b" />
          {/* 夢幻粉紫虹彩泡泡背景 */}
          <circle cx="96" cy="28" r="14" fill="#e879f9" opacity="0.48" stroke="#f5d0fe" strokeWidth="1.8" />
          <circle cx="92" cy="24" r="4" fill="#ffffff" opacity="0.7" />
          <circle cx="22" cy="96" r="16" fill="#c084fc" opacity="0.35" stroke="#e9d5ff" strokeWidth="1.5" />
          {/* 烏黑超長雙馬尾＋青綠與薰衣草紫挑染內層 */}
          <path d="M16 120 L24 38 L38 40 L30 120 Z" fill="#0f172a" />
          <path d="M22 120 L28 42 L34 42 L28 120 Z" fill="#2dd4bf" opacity="0.75" />
          <path d="M104 120 L96 38 L82 40 L90 120 Z" fill="#0f172a" />
          <path d="M98 120 L92 42 L86 42 L92 120 Z" fill="#c084fc" opacity="0.75" />
          {/* 漆黑科幻緊身戰衣＋胸腹青光紋路 */}
          <path d="M32 120 L40 84 L80 84 L88 120 Z" fill="#18181b" stroke="#334155" strokeWidth="2" />
          <path d="M52 104 L57 114 M68 104 L63 114" stroke="#2dd4bf" strokeWidth="3" strokeLinecap="round" />
          {/* 頭部＋黑髮瀏海＋雙側銀黑魚鰭機甲耳飾與細天線 */}
          <circle cx="60" cy="58" r="22" fill="#fff1f2" />
          <path d="M36 56 C36 28 84 28 84 56 L78 46 L68 54 L60 44 L52 54 L42 46 Z" fill="#0f172a" />
          <polygon points="32,42 22,22 44,32" fill="#1e293b" stroke="#cbd5e1" strokeWidth="1.8" />
          <polygon points="88,42 98,22 76,32" fill="#1e293b" stroke="#cbd5e1" strokeWidth="1.8" />
          <path d="M28 24 L16 16 M92 24 L104 16" stroke="#334155" strokeWidth="2.2" strokeLinecap="round" />
          <polygon points="60,24 65,30 60,34 55,30" fill="#2dd4bf" />
          {/* 琥珀金雙眼 */}
          <circle cx="51" cy="61" r="4.2" fill="#f59e0b" />
          <circle cx="69" cy="61" r="4.2" fill="#f59e0b" />
          <circle cx="49.5" cy="59.5" r="1.5" fill="#fef3c7" />
          <circle cx="67.5" cy="59.5" r="1.5" fill="#fef3c7" />
        </>
      )

    case 'joseph':
      return (
        <>
          <rect width="120" height="120" fill="#14532d" />
          {/* 金色波紋電光 */}
          <path d="M12 36 L24 44 L16 56 M108 32 L96 42 L104 54" stroke="#facc15" strokeWidth="2.5" fill="none" />
          {/* 條紋圍巾 */}
          <rect x="26" y="84" width="68" height="36" fill="#166534" />
          <path d="M26 84 L94 84 L90 98 L30 98 Z" fill="#facc15" />
          {/* 臉部與 JOJO 剛毅眉眼 */}
          <path d="M36 44 L84 44 L80 78 L60 88 L40 78 Z" fill="#fed7aa" />
          {/* 棕刺蝟頭＋額頭頭帶 */}
          <path d="M30 44 L36 18 L50 28 L60 12 L72 28 L86 18 L90 44 Z" fill="#451a03" />
          <rect x="34" y="38" width="52" height="9" fill="#facc15" stroke="#166534" strokeWidth="1.5" />
          <path d="M42 54 L54 57 M78 54 L66 57" stroke="#292524" strokeWidth="3.2" />
          <circle cx="49" cy="61" r="3.5" fill="#0284c7" />
          <circle cx="71" cy="61" r="3.5" fill="#0284c7" />
          <path d="M50 74 L70 72" stroke="#7c2d12" strokeWidth="2.5" strokeLinecap="round" />
        </>
      )

    case 'stsFool':
      return (
        <>
          <rect width="120" height="120" fill="#422006" />
          {/* 青綠披肩＋寬大黃袍 */}
          <path d="M16 120 L28 82 L92 82 L104 120 Z" fill="#eab308" stroke="#713f12" strokeWidth="2" />
          <path d="M28 82 Q60 98 92 82 L88 96 Q60 108 32 96 Z" fill="#0f766e" />
          {/* 黃色雙彎角鈴鐺小丑兜帽 */}
          <path d="M12 68 Q22 24 60 22 Q98 24 108 68 L90 56 L82 82 L38 82 L30 56 Z" fill="#eab308" stroke="#713f12" strokeWidth="2.5" />
          <circle cx="13" cy="70" r="4" fill="#cbd5e1" />
          <circle cx="107" cy="70" r="4" fill="#cbd5e1" />
          {/* 暗木菱形面孔＋兩顆發光螢光綠圓眼＋下巴 X 縫線 */}
          <polygon points="60,36 78,60 60,82 42,60" fill="#3b2f2f" stroke="#1c1917" strokeWidth="2" />
          <circle cx="51" cy="58" r="6" fill="#86efac" stroke="#22c55e" strokeWidth="1.5" />
          <circle cx="69" cy="58" r="6" fill="#86efac" stroke="#22c55e" strokeWidth="1.5" />
          <path d="M56 76 L64 84 M64 76 L56 84" stroke="#713f12" strokeWidth="2" />
        </>
      )

    case 'stsRegent':
      return (
        <>
          <rect width="120" height="120" fill="#1e1b4b" />
          {/* 背後高聳暗石王座輪廓 */}
          <path d="M30 120 L34 26 L60 8 L86 26 L90 120 Z" fill="#27272a" stroke="#52525b" strokeWidth="2.5" />
          {/* 星空皇家藍袍＋橘金肩甲與金鏈 */}
          <path d="M22 120 L34 86 L86 86 L98 120 Z" fill="#2563eb" stroke="#1e3a8a" strokeWidth="2" />
          <polygon points="28,86 44,78 46,92" fill="#f59e0b" />
          <polygon points="92,86 76,78 74,92" fill="#f59e0b" />
          <path d="M44 92 Q60 100 76 92" fill="none" stroke="#fde047" strokeWidth="3" strokeDasharray="4 3" />
          {/* 橘銅色四角星首＋漆黑中心與發光金黃單眼 */}
          <polygon points="60,20 70,48 94,58 70,68 60,92 50,68 26,58 50,48" fill="#d97706" stroke="#7c2d12" strokeWidth="2.5" />
          <polygon points="60,44 68,58 60,72 52,58" fill="#09090b" />
          <ellipse cx="60" cy="58" rx="6.5" ry="4" fill="#fef08a" />
        </>
      )

    case 'stsNecro':
      return (
        <>
          <rect width="120" height="120" fill="#1e1b4b" />
          {/* 衝天藍黑靈焰髮 */}
          <path d="M36 58 C28 28 52 10 66 6 C72 22 90 26 84 58 Z" fill="#0284c7" />
          <path d="M42 56 C40 34 56 22 66 16 C70 30 80 34 76 56 Z" fill="#09090b" />
          {/* 高立暗紫紅領＋粉紅破披肩＋暗酒紅長裙 */}
          <path d="M20 120 L30 82 L90 82 L100 120 Z" fill="#4c0519" />
          <path d="M22 104 L34 78 L86 78 L98 104 L84 114 L36 114 Z" fill="#f472b6" stroke="#831843" strokeWidth="2" />
          <polygon points="34,78 24,52 46,72" fill="#4c0519" />
          <polygon points="86,78 96,52 74,72" fill="#4c0519" />
          {/* 蒼白骷髏頭＋深黑眼眶＋肋骨 */}
          <circle cx="60" cy="54" r="19" fill="#e5e5cb" stroke="#44403c" strokeWidth="2" />
          <rect x="50" y="64" width="20" height="10" rx="3" fill="#e5e5cb" />
          <circle cx="53" cy="54" r="5" fill="#09090b" />
          <circle cx="67" cy="54" r="5" fill="#09090b" />
          <path d="M50 86 L70 86 M52 94 L68 94 M54 102 L66 102" stroke="#e5e5cb" strokeWidth="3" strokeLinecap="round" />
        </>
      )

    case 'donquixote':
      return (
        <>
          <rect width="120" height="120" fill="#451a03" />
          {/* 邊獄巴士黑西裝＋黃領＋紅罪人徽章 */}
          <path d="M22 120 L34 86 L86 86 L98 120 Z" fill="#18181b" />
          <polygon points="44,86 60,104 76,86" fill="#facc15" />
          <circle cx="76" cy="100" r="6" fill="#dc2626" />
          {/* 蓬鬆金黃短髮 */}
          <path d="M26 78 C24 34 38 18 60 18 C82 18 96 34 94 78 L86 86 L34 86 Z" fill="#fde047" stroke="#ca8a04" strokeWidth="2" />
          <circle cx="60" cy="58" r="22" fill="#fff7ed" />
          <path d="M36 48 L46 38 L56 48 L66 36 L76 48 L84 44 L82 32 Q60 22 38 32 Z" fill="#facc15" />
          {/* 閃亮星星黃眼＋熱血笑臉 */}
          <circle cx="50" cy="58" r="5" fill="#f59e0b" />
          <circle cx="70" cy="58" r="5" fill="#f59e0b" />
          <circle cx="50" cy="58" r="2" fill="#fef9c3" />
          <circle cx="70" cy="58" r="2" fill="#fef9c3" />
          <path d="M50 70 Q60 79 70 70 Z" fill="#ef4444" />
        </>
      )

    case 'genichiro':
      return (
        <>
          <rect width="120" height="120" fill="#18181b" />
          {/* 烏雲雷電背景 */}
          <path d="M18 14 L34 32 L26 36 L44 58" fill="none" stroke="#facc15" strokeWidth="2.5" opacity="0.7" />
          <path d="M102 18 L88 36 L96 40 L80 62" fill="none" stroke="#facc15" strokeWidth="2" opacity="0.6" />
          {/* 背後巴流巨型漆紅大弓＋弓弦 */}
          <path d="M10 38 Q30 22 44 48" fill="none" stroke="#7f1d1d" strokeWidth="7" strokeLinecap="round" />
          <path d="M76 48 Q92 24 110 42" fill="none" stroke="#7f1d1d" strokeWidth="7" strokeLinecap="round" />
          <line x1="12" y1="38" x2="108" y2="42" stroke="#e5e7eb" strokeWidth="1.4" opacity="0.8" />
          {/* 戰傷赤身＋斜纏麻繩＋袴佩楯上緣 */}
          <path d="M24 120 L34 80 L86 80 L96 120 Z" fill="#c89a78" stroke="#57534e" strokeWidth="1.5" />
          <path d="M36 82 L84 118" stroke="#6b4c35" strokeWidth="4.5" />
          <path d="M44 90 L76 112" stroke="#7f1d1d" strokeWidth="3" opacity="0.85" />
          <rect x="28" y="106" width="64" height="14" fill="#292524" />
          <rect x="34" y="102" width="52" height="6" fill="#e7e5e4" />
          {/* 披肩狂亂黑褐長髮與陰鬱臉龐 */}
          <path d="M30 78 C24 34 38 16 60 16 C82 16 96 34 90 78 L80 86 L40 86 Z" fill="#1c1411" />
          <circle cx="60" cy="54" r="21" fill="#c89a78" />
          <path d="M36 44 L44 30 L52 44 L60 28 L68 44 L76 30 L84 44 Q72 22 60 22 Q48 22 36 44 Z" fill="#261c18" />
          {/* 怒眉與金色雷光雙瞳 */}
          <path d="M44 49 L55 52 M76 49 L65 52" stroke="#1c1411" strokeWidth="2.8" strokeLinecap="round" />
          <circle cx="50" cy="54" r="3.4" fill="#fef08a" />
          <circle cx="70" cy="54" r="3.4" fill="#fef08a" />
          <path d="M52 67 L68 67" stroke="#573a28" strokeWidth="2.2" strokeLinecap="round" />
        </>
      )

    case 'isshin':
      return (
        <>
          <rect width="120" height="120" fill="#0f172a" />
          {/* 蘆葦原戰場火星餘燼 */}
          <circle cx="22" cy="30" r="2.2" fill="#ef4444" />
          <circle cx="96" cy="24" r="2.5" fill="#fb923c" />
          <circle cx="88" cy="72" r="2" fill="#ef4444" />
          <circle cx="26" cy="78" r="1.8" fill="#fbbf24" />
          {/* 淡銀藍白敞開羽織＋精瘦胸膛 */}
          <path d="M18 120 L30 82 L90 82 L102 120 Z" fill="#cbd5e1" stroke="#475569" strokeWidth="2" />
          <polygon points="48,82 60,120 72,82" fill="#c89a78" />
          {/* 背後十文字槍刃尖 */}
          <line x1="94" y1="14" x2="112" y2="86" stroke="#94a3b8" strokeWidth="3.5" />
          <line x1="88" y1="26" x2="104" y2="20" stroke="#e2e8f0" strokeWidth="3" />
          {/* 兜鍪赤色錣護頸＋滄桑臉龐與山羊鬍 */}
          <path d="M34 52 L28 78 L92 78 L86 52 Z" fill="#7f1d1d" stroke="#450a0a" strokeWidth="2" />
          <path d="M40 48 L80 48 L74 78 Q60 88 46 78 Z" fill="#d4a688" />
          <polygon points="56,78 64,78 60,92" fill="#374151" />
          {/* 華麗金銅角飾武士兜鍪 */}
          <path d="M34 50 C34 26 86 26 86 50 Z" fill="#57534e" stroke="#1c1917" strokeWidth="2" />
          <polygon points="60,8 55,38 65,38" fill="#facc15" stroke="#92400e" strokeWidth="1.5" />
          <polygon points="36,18 50,42 56,36" fill="#d97706" />
          <polygon points="84,18 70,42 64,36" fill="#d97706" />
          <path d="M36 48 Q60 44 84 48" fill="none" stroke="#eab308" strokeWidth="4" />
          {/* 劍聖銳利眼神 */}
          <path d="M45 55 L55 57 M75 55 L65 57" stroke="#1e293b" strokeWidth="2.5" strokeLinecap="round" />
          <circle cx="51" cy="59" r="2.6" fill="#93c5fd" />
          <circle cx="69" cy="59" r="2.6" fill="#93c5fd" />
        </>
      )

    case 'molly':
      return (
        <>
          <rect width="120" height="120" fill="#082f49" />
          {/* 漂浮青白水元素三角菱晶 */}
          <polygon points="98,14 110,28 94,38" fill="#7dd3fc" opacity="0.85" stroke="#e0f2fe" strokeWidth="1.8" />
          <polygon points="18,22 28,32 16,40" fill="#38bdf8" opacity="0.65" />
          {/* 大魔導士藍金抹胸上衣與銀白金邊肩甲 */}
          <path d="M22 120 L34 78 Q60 72 86 78 L98 120 Z" fill="#0284c7" stroke="#eab308" strokeWidth="2.2" />
          <path d="M18 96 Q28 74 44 82 L38 106 Z" fill="#e2e8f0" stroke="#eab308" strokeWidth="2" />
          <path d="M102 96 Q92 74 76 82 L82 106 Z" fill="#e2e8f0" stroke="#eab308" strokeWidth="2" />
          {/* 暖栗棕大波浪捲長髮 */}
          <path d="M22 86 C16 40 36 16 60 16 C84 16 104 40 98 86 Q86 92 78 78 L42 78 Q34 92 22 86 Z" fill="#6b3e26" stroke="#451a03" strokeWidth="1.5" />
          <circle cx="60" cy="54" r="19.5" fill="#fde8d7" />
          {/* 栗棕瀏海與兩側捲髮 */}
          <path d="M36 46 Q48 26 62 34 Q76 26 84 46 Q74 34 60 37 Q46 34 36 46 Z" fill="#854d27" />
          {/* 華麗金質水藍寶石王冠 */}
          <path d="M38 35 L43 18 L53 26 L60 13 L67 26 L77 18 L82 35 Q60 40 38 35 Z" fill="#eab308" stroke="#713f12" strokeWidth="1.5" />
          <circle cx="60" cy="28" r="4" fill="#0284c7" stroke="#bae6fd" strokeWidth="1.2" />
          {/* 碧綠雙眸與柔和微笑 */}
          <ellipse cx="51" cy="54" rx="3.4" ry="4" fill="#22c55e" stroke="#052e16" strokeWidth="1" />
          <ellipse cx="69" cy="54" rx="3.4" ry="4" fill="#22c55e" stroke="#052e16" strokeWidth="1" />
          <circle cx="52" cy="53" r="1.2" fill="#ffffff" />
          <circle cx="70" cy="53" r="1.2" fill="#ffffff" />
          <path d="M53 66 Q60 70 67 66" fill="none" stroke="#b91c1c" strokeWidth="2" strokeLinecap="round" />
        </>
      )

    case 'sean':
      return (
        <>
          <rect width="120" height="120" fill="#450a0a" />
          {/* 烈焰纏繞與火符石 */}
          <path d="M12 104 Q28 84 20 62" fill="none" stroke="#fb923c" strokeWidth="4" strokeLinecap="round" opacity="0.65" />
          <polygon points="98,14 109,27 98,40 87,27" fill="#ef4444" opacity="0.75" stroke="#fde047" strokeWidth="1.8" />
          {/* 後方小馬尾＋銀邊緋紅騎士戰甲 */}
          <path d="M68 68 L84 82 L76 88 Z" fill="#9a6b3e" />
          <path d="M18 120 L30 78 L90 78 L102 120 Z" fill="#b91c1c" stroke="#cbd5e1" strokeWidth="2.2" />
          <path d="M18 96 Q28 74 44 82 L40 104 Z" fill="#dc2626" stroke="#e2e8f0" strokeWidth="2" />
          <path d="M102 96 Q92 74 76 82 L80 104 Z" fill="#dc2626" stroke="#e2e8f0" strokeWidth="2" />
          {/* 暖褐金中分微亂短髮 */}
          <path d="M32 54 C28 24 44 16 60 16 C76 16 92 24 88 54 Q76 34 60 38 Q44 34 32 54 Z" fill="#9a6b3e" stroke="#451a03" strokeWidth="1.4" />
          <circle cx="60" cy="54" r="19" fill="#fde8d7" />
          <path d="M34 45 Q47 22 60 35 Q73 22 86 45 Q72 28 60 31 Q48 28 34 45 Z" fill="#a87644" />
          {/* 招牌紅色圓環額飾＋金耳環＋左臉紅痕 */}
          <path d="M40 39 Q60 44 80 39" fill="none" stroke="#dc2626" strokeWidth="3.2" />
          <circle cx="60" cy="40" r="5" fill="none" stroke="#dc2626" strokeWidth="2.5" />
          <circle cx="80" cy="60" r="3" fill="none" stroke="#eab308" strokeWidth="1.8" />
          <line x1="69" y1="62" x2="77" y2="59" stroke="#ef4444" strokeWidth="2" strokeLinecap="round" />
          {/* 深藍銳眼與自信微笑 */}
          <path d="M44 48 L55 51 M76 48 L65 51" stroke="#451a03" strokeWidth="2.2" strokeLinecap="round" />
          <circle cx="51" cy="54" r="3.2" fill="#2563eb" />
          <circle cx="69" cy="54" r="3.2" fill="#2563eb" />
          <path d="M53 66 Q61 70 68 65" fill="none" stroke="#991b1b" strokeWidth="2.2" strokeLinecap="round" />
        </>
      )

    case 'duncan':
      return (
        <>
          <rect width="120" height="120" fill="#052e16" />
          {/* 背後翡翠長槍槍刃與螢光綠符文稜鏡 */}
          <polygon points="94,16 106,30 94,44 82,30" fill="#22c55e" opacity="0.65" stroke="#bbf7d0" strokeWidth="1.8" />
          <polygon points="86,60 106,20 96,74" fill="#4ade80" stroke="#166534" strokeWidth="2" />
          {/* 壯碩古銅裸胸與毛皮鑲邊墨綠長袍 */}
          <path d="M18 120 L30 78 L90 78 L102 120 Z" fill="#e0ac8c" />
          <path d="M18 120 L28 76 L46 84 L40 120 Z" fill="#166534" stroke="#a8a29e" strokeWidth="2.5" />
          <path d="M102 120 L92 76 L74 84 L80 120 Z" fill="#166534" stroke="#a8a29e" strokeWidth="2.5" />
          {/* 後梳深棕黑髮與額前垂髮絲 */}
          <path d="M34 52 C32 22 44 16 60 16 C76 16 88 22 86 52 Z" fill="#3d281c" />
          <circle cx="60" cy="54" r="19.5" fill="#e0ac8c" />
          <path d="M40 38 Q60 28 80 38 L78 24 Q60 18 42 24 Z" fill="#3d281c" />
          <path d="M51 34 Q46 43 49 48" fill="none" stroke="#3d281c" strokeWidth="3" strokeLinecap="round" />
          {/* 雙頰橘紅三角部族戰紋與熾紅雙眸 */}
          <polygon points="40,59 47,62 42,72" fill="#ea580c" />
          <polygon points="80,59 73,62 78,72" fill="#ea580c" />
          <path d="M44 48 L55 52 M76 48 L65 52" stroke="#1c1917" strokeWidth="2.6" strokeLinecap="round" />
          <circle cx="51" cy="54" r="3.2" fill="#dc2626" />
          <circle cx="69" cy="54" r="3.2" fill="#dc2626" />
          <path d="M52 67 L68 67" stroke="#7c2d12" strokeWidth="2.4" strokeLinecap="round" />
        </>
      )

    case 'nathaniel':
      return (
        <>
          <rect width="120" height="120" fill="#422006" />
          <polygon points="96,15 107,29 96,43 85,29" fill="#facc15" opacity="0.7" stroke="#fef08a" strokeWidth="1.8" />
          {/* 飄逸淡金長直髮背後層 */}
          <path d="M22 92 C20 34 38 14 60 14 C82 14 100 34 98 92 Z" fill="#e5c158" />
          {/* 白色高立領貴族長風衣＋金質護胸鎧甲＋深藍飾邊 */}
          <path d="M20 120 L32 76 L88 76 L100 120 Z" fill="#f8fafc" stroke="#1e3a8a" strokeWidth="2" />
          <polygon points="46,78 74,78 68,118 52,118" fill="#d97706" stroke="#fde047" strokeWidth="1.5" />
          <polygon points="28,62 42,76 36,92 22,72" fill="#f8fafc" stroke="#64748b" strokeWidth="1.5" />
          <polygon points="92,62 78,76 84,92 98,72" fill="#f8fafc" stroke="#64748b" strokeWidth="1.5" />
          <circle cx="60" cy="53" r="18.5" fill="#fde8d7" />
          {/* 中分飄逸金髮 */}
          <path d="M36 58 Q38 22 60 22 Q82 22 84 58 Q74 30 60 28 Q46 30 36 58 Z" fill="#fde047" />
          {/* 藍青色澄澈雙瞳 */}
          <path d="M44 48 L55 50 M76 48 L65 50" stroke="#713f12" strokeWidth="2" strokeLinecap="round" />
          <circle cx="51" cy="53" r="3.2" fill="#0891b2" />
          <circle cx="69" cy="53" r="3.2" fill="#0891b2" />
          <path d="M53 65 Q61 69 68 64" fill="none" stroke="#b45309" strokeWidth="2" strokeLinecap="round" />
        </>
      )

    case 'endor':
      return (
        <>
          <rect width="120" height="120" fill="#2e1065" />
          {/* 招牌霓虹粉紅靈體觸鬚＋暗黑虛空球＋巨大森白骷髏頭 */}
          <path d="M10 92 Q28 60 98 68" fill="none" stroke="#ec4899" strokeWidth="5" opacity="0.7" strokeLinecap="round" />
          <circle cx="24" cy="30" r="8" fill="#09090b" stroke="#ec4899" strokeWidth="2" />
          <circle cx="24" cy="96" r="14" fill="#e5e7eb" stroke="#475569" strokeWidth="1.8" />
          <circle cx="19" cy="95" r="3.5" fill="#18181b" /><circle cx="29" cy="95" r="3.5" fill="#18181b" />
          {/* 深灰藍圍巾＋紫金蕾絲束衣 */}
          <path d="M26 120 L38 78 L82 78 L94 120 Z" fill="#581c87" stroke="#facc15" strokeWidth="2" />
          <path d="M34 74 Q60 88 86 74 L80 86 Q60 96 40 86 Z" fill="#334155" />
          {/* 深咖啡微挑酒紅短鮑伯髮＋紅金編織髮帶與紅珠垂飾 */}
          <path d="M32 62 C28 24 44 16 60 16 C76 16 92 24 88 62 Q76 70 60 68 Q44 70 32 62 Z" fill="#3b1f1a" />
          <circle cx="60" cy="52" r="18.5" fill="#f3e8ff" />
          <path d="M36 44 Q60 22 84 44 Q68 32 46 38 Z" fill="#4c1d24" />
          <path d="M35 35 Q60 40 85 35" fill="none" stroke="#dc2626" strokeWidth="3.5" />
          <circle cx="38" cy="48" r="2.5" fill="#ef4444" />
          {/* 空靈散發微光的純白無瞳雙眼 */}
          <path d="M44 47 L55 49 M76 47 L65 49" stroke="#27272a" strokeWidth="2.2" strokeLinecap="round" />
          <ellipse cx="51" cy="52" rx="3.4" ry="2.8" fill="#fefce8" stroke="#4c1d95" strokeWidth="1" />
          <ellipse cx="69" cy="52" rx="3.4" ry="2.8" fill="#fefce8" stroke="#4c1d95" strokeWidth="1" />
          <path d="M53 64 Q60 68 67 63" fill="none" stroke="#7e22ce" strokeWidth="2" strokeLinecap="round" />
        </>
      )

    case 'sbOdyssey':
      return (
        <>
          <rect width="120" height="120" fill="#020617" />
          <circle cx="16" cy="22" r="1.5" fill="#e2e8f0" /><circle cx="102" cy="26" r="2" fill="#7dd3fc" /><circle cx="22" cy="96" r="1.5" fill="#94a3b8" />
          {/* Odyssey 標誌性外圓環＋內翼十字支架＋中央巨砲重艦 */}
          <circle cx="60" cy="60" r="38" fill="none" stroke="#475569" strokeWidth="9" />
          <circle cx="60" cy="60" r="38" fill="none" stroke="#38bdf8" strokeWidth="2" strokeDasharray="10 8" />
          {/* 內連環翼支架與側翼防撞塊 */}
          <polygon points="36,46 60,54 84,46 84,72 60,64 36,72" fill="#64748b" />
          {/* 外環左右 4 門側砲 */}
          <rect x="16" y="42" width="6" height="16" rx="2" fill="#38bdf8" /><rect x="98" y="42" width="6" height="16" rx="2" fill="#38bdf8" />
          <rect x="16" y="64" width="6" height="16" rx="2" fill="#38bdf8" /><rect x="98" y="64" width="6" height="16" rx="2" fill="#38bdf8" />
          {/* 中央艦身與巨大前砲管 */}
          <polygon points="60,12 69,36 73,74 60,92 47,74 51,36" fill="#334155" stroke="#94a3b8" strokeWidth="1.5" />
          <rect x="54" y="8" width="12" height="24" rx="3" fill="#1e293b" stroke="#7dd3fc" strokeWidth="1.5" />
          <ellipse cx="60" cy="56" rx="7" ry="12" fill="#38bdf8" />
          <polygon points="49,88 53,108 58,90" fill="#38bdf8" /><polygon points="71,88 67,108 62,90" fill="#38bdf8" />
        </>
      )

    case 'sbX3':
      return (
        <>
          <rect width="120" height="120" fill="#09051a" />
          <circle cx="20" cy="20" r="1.5" fill="#e9d5ff" /><circle cx="98" cy="84" r="2" fill="#c084fc" />
          {/* Shadow X-3：尖針長鼻翼身＋後掠階梯箭矢雙翼＋翼下雙副砲推進 */}
          <polygon points="60,36 106,84 82,88 66,68 54,68 38,88 14,84" fill="#312e81" stroke="#a855f7" strokeWidth="2" />
          <polygon points="60,8 68,46 72,84 60,96 48,84 52,46" fill="#1e1b4b" stroke="#c084fc" strokeWidth="2" />
          <rect x="57" y="6" width="6" height="28" fill="#0f172a" />
          <ellipse cx="60" cy="54" rx="5" ry="14" fill="#c084fc" />
          <rect x="26" y="62" width="6" height="20" rx="2" fill="#e879f9" /><rect x="88" y="62" width="6" height="20" rx="2" fill="#e879f9" />
          <polygon points="40,86 44,104 48,86" fill="#e879f9" /><polygon points="55,94 60,114 65,94" fill="#e879f9" /><polygon points="72,86 76,104 80,86" fill="#e879f9" />
        </>
      )

    case 'sbBastion':
      return (
        <>
          <rect width="120" height="120" fill="#051a0f" />
          <circle cx="22" cy="22" r="1.5" fill="#bbf7d0" /><circle cx="96" cy="24" r="1.8" fill="#4ade80" />
          {/* Bastion：6 管錯落前收斂機砲＋V 形雙層階梯裝甲巨翼＋3 尾焰 */}
          <g fill="#4ade80" stroke="#1e293b" strokeWidth="1">
            <rect x="24" y="24" width="6" height="32" rx="2" /><rect x="37" y="14" width="6" height="40" rx="2" /><rect x="49" y="22" width="6" height="34" rx="2" />
            <rect x="65" y="22" width="6" height="34" rx="2" /><rect x="77" y="14" width="6" height="40" rx="2" /><rect x="90" y="24" width="6" height="32" rx="2" />
          </g>
          <polygon points="60,44 106,60 98,92 60,82 22,92 14,60" fill="#365314" stroke="#4ade80" strokeWidth="2.2" />
          <polygon points="60,50 86,68 78,94 42,94 34,68" fill="#4d7c0f" stroke="#86efac" strokeWidth="1.5" />
          <circle cx="60" cy="68" r="10" fill="#22c55e" stroke="#bbf7d0" strokeWidth="2" />
          <polygon points="38,90 42,110 46,90" fill="#86efac" /><polygon points="56,92 60,114 64,92" fill="#86efac" /><polygon points="74,90 78,110 82,90" fill="#86efac" />
        </>
      )

    case 'sbAries':
      return (
        <>
          <rect width="120" height="120" fill="#1c0a04" />
          <circle cx="20" cy="24" r="1.5" fill="#fed7aa" /><circle cx="98" cy="20" r="2" fill="#fb923c" />
          {/* Aries：八向星芒裝甲要塞（arm / arm45 / arm90 / arm135）＋前重砲＋4 斜角副砲 */}
          <g fill="#7c2d12" stroke="#f97316" strokeWidth="2">
            <rect x="52" y="16" width="16" height="88" rx="4" />
            <rect x="16" y="52" width="88" height="16" rx="4" />
            <rect x="52" y="16" width="16" height="88" rx="4" transform="rotate(45 60 60)" />
            <rect x="52" y="16" width="16" height="88" rx="4" transform="rotate(-45 60 60)" />
          </g>
          {/* 前重砲與 4 斜角砲台 */}
          <rect x="55" y="10" width="10" height="18" rx="2" fill="#fde047" />
          <g fill="#fb923c">
            <rect x="26" y="26" width="8" height="14" rx="2" transform="rotate(-45 30 33)" />
            <rect x="86" y="26" width="8" height="14" rx="2" transform="rotate(45 90 33)" />
            <rect x="26" y="80" width="8" height="14" rx="2" transform="rotate(45 30 87)" />
            <rect x="86" y="80" width="8" height="14" rx="2" transform="rotate(-45 90 87)" />
          </g>
          <circle cx="60" cy="60" r="16" fill="#b45309" stroke="#fde047" strokeWidth="2.5" />
          <ellipse cx="60" cy="54" rx="7" ry="11" fill="#f97316" stroke="#fde047" strokeWidth="1.5" />
          <polygon points="54,96 60,115 66,96" fill="#fde047" />
        </>
      )

    case 'vector':
      return (
        <>
          <rect width="120" height="120" fill="#1e1b4b" />
          {/* 背後小月球與橘色向量箭頭 */}
          <circle cx="94" cy="24" r="11" fill="#e2e8f0" />
          <circle cx="90" cy="21" r="2.2" fill="#94a3b8" /><circle cx="98" cy="27" r="2.8" fill="#94a3b8" />
          <path d="M16 34 L34 18 M34 18 L24 18 M34 18 L34 28" stroke="#f97316" strokeWidth="3.2" strokeLinecap="round" />
          {/* 橘色高領運動服＋白條紋＋拉鍊 */}
          <path d="M22 120 L34 74 Q60 68 86 74 L98 120 Z" fill="#f97316" stroke="#c2410c" strokeWidth="2" />
          <line x1="60" y1="74" x2="60" y2="120" stroke="#f8fafc" strokeWidth="3" />
          <line x1="34" y1="78" x2="26" y2="120" stroke="#f8fafc" strokeWidth="3.5" />
          <line x1="86" y1="78" x2="94" y2="120" stroke="#f8fafc" strokeWidth="3.5" />
          {/* 臉龐與深褐蘑菇頭 */}
          <circle cx="60" cy="52" r="20" fill="#f5ccb0" />
          <path d="M36 46 C36 22 84 22 84 46 Z" fill="#3b1f14" />
          {/* 招牌黑框粗邊方形眼鏡 */}
          <rect x="40" y="45" width="17" height="12" rx="2" fill="#ffffff" stroke="#09090b" strokeWidth="3.2" />
          <rect x="63" y="45" width="17" height="12" rx="2" fill="#ffffff" stroke="#09090b" strokeWidth="3.2" />
          <line x1="57" y1="50" x2="63" y2="50" stroke="#09090b" strokeWidth="3" />
          <circle cx="48" cy="51" r="2.8" fill="#09090b" />
          <circle cx="71" cy="51" r="2.8" fill="#09090b" />
          {/* 得意咧嘴笑 */}
          <path d="M51 64 Q60 70 69 63" fill="none" stroke="#7c2d12" strokeWidth="2.4" strokeLinecap="round" />
        </>
      )

    case 'raidriar':
      return (
        <>
          <rect width="120" height="120" fill="#18181b" />
          {/* 背後發光無盡之劍刃與藍銀星芒 */}
          <polygon points="88,12 104,16 68,108 58,104" fill="#bae6fd" stroke="#38bdf8" strokeWidth="1.8" opacity="0.85" />
          {/* 象牙金重甲雙肩甲＋炭灰內衣 */}
          <path d="M16 120 L26 76 L94 76 L104 120 Z" fill="#1e2024" stroke="#52525b" strokeWidth="2" />
          <path d="M14 96 Q24 68 46 80 L40 108 Z" fill="#d6c89d" stroke="#78716c" strokeWidth="2" />
          <path d="M106 96 Q96 68 74 80 L80 108 Z" fill="#d6c89d" stroke="#78716c" strokeWidth="2" />
          {/* 三尖冠象牙金太陽頭盔與無面垂直黑縫 */}
          <path d="M36 52 C36 28 84 28 84 52 L78 82 L60 88 L42 82 Z" fill="#27272a" stroke="#52525b" strokeWidth="1.5" />
          <polygon points="36,46 38,16 50,34 60,6 70,34 82,16 84,46 74,78 60,86 46,78" fill="#d6c89d" stroke="#78716c" strokeWidth="2" />
          <path d="M48 40 L60 84 L72 40" fill="none" stroke="#a8a29e" strokeWidth="1.6" />
          <line x1="60" y1="36" x2="60" y2="82" stroke="#09090b" strokeWidth="3.5" strokeLinecap="round" />
        </>
      )

    case 'siris':
      return (
        <>
          <rect width="120" height="120" fill="#0f172a" />
          {/* 冰火魔戒雙屬性輝光背景 */}
          <circle cx="24" cy="28" r="9" fill="#38bdf8" opacity="0.55" />
          <circle cx="96" cy="28" r="9" fill="#fb923c" opacity="0.55" />
          {/* 銀鋼雕刻騎士胸甲＋厚肩甲＋古銅渦紋 */}
          <path d="M14 120 L26 74 L94 74 L106 120 Z" fill="#475569" stroke="#92400e" strokeWidth="2" />
          <polygon points="40,78 80,78 72,118 48,118" fill="#64748b" stroke="#cbd5e1" strokeWidth="1.5" />
          <circle cx="42" cy="86" r="5" fill="#92400e" /><circle cx="78" cy="86" r="5" fill="#92400e" />
          {/* 戰損銀鋼 T 字面罩騎士頭盔＋古銅刮痕 */}
          <path d="M36 42 C36 16 84 16 84 42 L80 78 L60 86 L40 78 Z" fill="#64748b" stroke="#1e293b" strokeWidth="2.2" />
          <line x1="60" y1="18" x2="60" y2="84" stroke="#94a3b8" strokeWidth="2" />
          {/* 經典 T 字深黑眼縫與護鼻條 */}
          <path d="M40 44 H55 V66 H46 Z" fill="#09090b" opacity="0.88" />
          <path d="M80 44 H65 V66 H74 Z" fill="#09090b" opacity="0.88" />
          <polygon points="56,42 64,42 62,80 58,80" fill="#94a3b8" stroke="#1e293b" strokeWidth="1.2" />
          <path d="M42 70 Q60 76 78 70" fill="none" stroke="#92400e" strokeWidth="2.2" />
        </>
      )

    default:
      return null
  }
}
