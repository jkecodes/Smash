import { create } from 'zustand'

/** 畫質：auto＝依裝置與當下幀率自動調整（預設）；其他是手動固定 */
export type QualityLevel = 'auto' | 'low' | 'mid' | 'high'
const KEY = 'smash.quality.v1'
const load = (): QualityLevel => {
  try { const v = localStorage.getItem(KEY); if (v === 'auto' || v === 'low' || v === 'mid' || v === 'high') return v } catch { /* ignore */ }
  return 'auto'
}
export const useQualityStore = create<{ level: QualityLevel; setLevel: (l: QualityLevel) => void }>((set) => ({
  level: load(),
  setLevel: (level) => { try { localStorage.setItem(KEY, level) } catch { /* ignore */ } set({ level }) },
}))

const touch = typeof window !== 'undefined' && (
  window.matchMedia?.('(pointer: coarse)').matches || window.innerWidth < 900 || (navigator.maxTouchPoints ?? 0) > 0
)
/** 平板（iPad 等）：觸控裝置但短邊夠長，GPU 通常比手機強，可以用比較高的解析度 */
const tablet = touch && typeof window !== 'undefined' && Math.min(window.screen?.width ?? 0, window.screen?.height ?? 0) >= 700
export const DEVICE = { touch, tablet, ratio: typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1 }

export interface QualityConfig {
  shadows: boolean
  aa: boolean
  /** 解析度倍率範圍；min < max 時會依幀率自動調整 */
  dprMin: number
  dprMax: number
}

/** 依畫質檔位與玩家人數算出渲染設定（玩家多時比較吃力，自動檔會再降一點） */
export function qualityConfig(level: QualityLevel, playerCount: number): QualityConfig {
  // iOS / 行動端動態 DPR 硬性封頂 1.5，直接省下超過 50% Framebuffer 顯存與像素填充算力
  const r = DEVICE.touch ? Math.min(DEVICE.ratio, 1.5) : DEVICE.ratio
  if (level === 'low') return { shadows: false, aa: false, dprMin: 0.7, dprMax: 0.7 }
  if (level === 'mid') return { shadows: false, aa: false, dprMin: 1, dprMax: 1 }
  if (level === 'high') return { shadows: !DEVICE.touch, aa: !DEVICE.touch, dprMin: Math.min(1.5, r), dprMax: Math.min(1.5, r) }
  // auto
  if (!DEVICE.touch) return { shadows: playerCount < 5, aa: true, dprMin: 1, dprMax: playerCount < 5 ? 1.35 : 1 }
  // iPad / 平板與手機：關閉即時陰影節省大量 GPU pass，並用平滑動態 DPR（上限 <= 1.5）兼顧 60fps 與模型銳利度
  if (DEVICE.tablet) return { shadows: false, aa: false, dprMin: 0.8, dprMax: Math.min(playerCount < 5 ? 1.35 : 1.0, r) }
  return { shadows: false, aa: false, dprMin: 0.75, dprMax: Math.min(playerCount < 5 ? 1.2 : 0.95, r) }
}
