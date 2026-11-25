import type { CharacterId } from '../game/types'

export const NEW_INDIE_PORTRAIT_IDS = new Set<string>([
  'siren', 'guardian', 'hkKnight', 'hornet', 'penitent', 'joseph',
  'spongebob', 'patrick', 'jake', 'tedlutz', 'stsFool', 'stsRegent',
  'stsDefect', 'stsNecro', 'donquixote', 'glimmer',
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

    default:
      return null
  }
}
