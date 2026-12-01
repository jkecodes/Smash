import { useEffect, useRef } from 'react'
import { cinematicTransitionBridge } from '../game/ai/CharacterCameraChoreography'
import { useGameStore } from '../game/store'

/**
 * 雙場景進出視覺轉場橋接層（UltTransitionOverlay）：
 * 全程透過 `requestAnimationFrame` 直接寫入 DOM 樣式（零 React re-render、零記憶體配置），
 * 依角色專屬的 10 種轉場語言在「正臉特寫 → 獨立大招舞台」與「獨立大招舞台 → 主戰場」之間平滑銜接。
 */
export function UltTransitionOverlay() {
  const rootRef = useRef<HTMLDivElement>(null)
  const washRef = useRef<HTMLDivElement>(null)
  const bladeRef = useRef<HTMLDivElement>(null)
  const ringRef = useRef<HTMLDivElement>(null)
  const scanRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    let rafId = 0
    const tick = () => {
      rafId = requestAnimationFrame(tick)
      const root = rootRef.current
      if (!root) return
      if (useGameStore.getState().paused) return

      const ov = cinematicTransitionBridge.getActiveOverlay()
      if (!ov) {
        if (root.style.display !== 'none') root.style.display = 'none'
        return
      }

      if (root.style.display !== 'block') root.style.display = 'block'

      const p = ov.progress01
      // 快速燃起再平滑消散（ENTRY 在 22% 達峰值、RETURN 在 15% 達峰值並拉長淡出尾巴）
      const peak = ov.phase === 'ENTRY' ? 0.22 : 0.16
      const env = p < peak ? p / Math.max(0.01, peak) : Math.max(0, 1 - (p - peak) / Math.max(0.01, 1 - peak))
      const easeOut = 1 - Math.pow(1 - p, 3)

      const wash = washRef.current
      const blade = bladeRef.current
      const ring = ringRef.current
      const scan = scanRef.current

      if (blade) blade.style.opacity = '0'
      if (ring) ring.style.opacity = '0'
      if (scan) scan.style.opacity = '0'

      switch (ov.style) {
        case 'slash_cleave': {
          if (wash) {
            wash.style.opacity = String((env * 0.42).toFixed(3))
            wash.style.background = `linear-gradient(${ov.wipeAngleDeg}deg, transparent 30%, ${ov.primaryColor}66 50%, transparent 70%)`
            wash.style.transform = 'none'
          }
          if (blade) {
            blade.style.opacity = String(Math.min(1, env * 1.15).toFixed(3))
            blade.style.background = `linear-gradient(90deg, transparent 0%, ${ov.secondaryColor} 20%, #ffffff 50%, ${ov.primaryColor} 80%, transparent 100%)`
            blade.style.boxShadow = `0 0 28px 6px ${ov.primaryColor}`
            const sweep = (p - 0.35) * 48
            blade.style.transform = `translate3d(0, ${sweep}vh, 0) rotate(${ov.wipeAngleDeg}deg) scaleY(${(0.35 + env * 1.4).toFixed(2)})`
          }
          break
        }
        case 'glass_shatter': {
          if (wash) {
            wash.style.opacity = String((env * 0.65).toFixed(3))
            wash.style.background = `conic-gradient(from ${Math.round(ov.wipeAngleDeg)}deg at 50% 50%, ${ov.primaryColor}cc 0deg, transparent 28deg, #ffffffcc 72deg, transparent 115deg, ${ov.accentColor}aa 165deg, transparent 220deg, ${ov.secondaryColor}cc 285deg, transparent 360deg)`
            wash.style.transform = `scale(${(0.92 + easeOut * 0.45).toFixed(3)}) rotate(${(easeOut * 14).toFixed(1)}deg)`
          }
          if (ring) {
            ring.style.opacity = String((env * 0.78).toFixed(3))
            ring.style.borderColor = '#ffffff'
            ring.style.boxShadow = `0 0 36px ${ov.secondaryColor}, inset 0 0 28px ${ov.primaryColor}`
            ring.style.transform = `translate(-50%, -50%) scale(${(0.25 + easeOut * 2.2).toFixed(3)})`
          }
          break
        }
        case 'whiteout_impact': {
          if (wash) {
            wash.style.opacity = String((env * 0.82).toFixed(3))
            wash.style.background = `radial-gradient(circle at 50% 50%, #ffffff 0%, ${ov.secondaryColor}cc 42%, ${ov.primaryColor}55 75%, transparent 100%)`
            wash.style.transform = `scale(${(0.85 + easeOut * 0.45).toFixed(3)})`
          }
          break
        }
        case 'iris_portal': {
          if (wash) {
            const innerR = Math.round(easeOut * 95)
            wash.style.opacity = String((env * 0.72).toFixed(3))
            wash.style.background = `radial-gradient(circle at 50% 50%, transparent ${Math.max(0, innerR - 18)}%, ${ov.primaryColor}cc ${innerR}%, ${ov.accentColor}44 ${innerR + 14}%, transparent 100%)`
            wash.style.transform = 'none'
          }
          if (ring) {
            ring.style.opacity = String((env * 0.85).toFixed(3))
            ring.style.borderColor = ov.accentColor
            ring.style.boxShadow = `0 0 32px ${ov.primaryColor}`
            ring.style.transform = `translate(-50%, -50%) scale(${(ov.phase === 'ENTRY' ? 1.8 - easeOut * 1.3 : 0.2 + easeOut * 2.4).toFixed(3)})`
          }
          break
        }
        case 'speed_wipe': {
          if (wash) {
            wash.style.opacity = String((env * 0.65).toFixed(3))
            wash.style.background = `linear-gradient(${ov.wipeAngleDeg}deg, transparent 0%, ${ov.primaryColor}bb 40%, #ffffffdd 50%, ${ov.secondaryColor}bb 60%, transparent 100%)`
            const xShift = (p * 180 - 90).toFixed(1)
            wash.style.transform = `translate3d(${xShift}vw, 0, 0) skewX(-18deg)`
          }
          break
        }
        case 'curtain_spotlight': {
          if (wash) {
            wash.style.opacity = String((env * 0.68).toFixed(3))
            wash.style.background = `radial-gradient(ellipse at 32% 35%, ${ov.secondaryColor}cc 0%, transparent 55%), radial-gradient(ellipse at 68% 35%, ${ov.primaryColor}cc 0%, transparent 55%), radial-gradient(circle at 50% 55%, ${ov.accentColor}77 0%, transparent 72%)`
            wash.style.transform = 'none'
          }
          break
        }
        case 'glitch_pixel': {
          if (wash) {
            wash.style.opacity = String((env * 0.52).toFixed(3))
            const jitterX = ((Math.floor(p * 24) % 2 === 0 ? 1 : -1) * (1 - p) * 2.5).toFixed(2)
            wash.style.background = `linear-gradient(90deg, ${ov.primaryColor}88 0%, transparent 33%, ${ov.secondaryColor}88 66%, ${ov.accentColor}88 100%)`
            wash.style.transform = `translate3d(${jitterX}vw, 0, 0)`
          }
          if (scan) {
            scan.style.opacity = String((env * 0.62).toFixed(3))
            scan.style.background = `repeating-linear-gradient(0deg, ${ov.accentColor}55 0px, ${ov.accentColor}55 3px, transparent 3px, transparent 10px)`
          }
          break
        }
        case 'ink_wash': {
          if (wash) {
            wash.style.opacity = String((env * 0.78).toFixed(3))
            wash.style.background = `radial-gradient(circle at 50% 50%, ${ov.primaryColor}cc 0%, #050509e6 58%, transparent 100%)`
            wash.style.transform = `scale(${(0.75 + easeOut * 0.65).toFixed(3)})`
          }
          break
        }
        case 'sniper_aperture': {
          if (wash) {
            wash.style.opacity = String((env * 0.56).toFixed(3))
            wash.style.background = `radial-gradient(circle at 50% 50%, transparent 18%, ${ov.primaryColor}99 42%, #020617dd 82%)`
            wash.style.transform = `scale(${(ov.phase === 'ENTRY' ? 1.5 - easeOut * 0.5 : 0.9 + easeOut * 0.7).toFixed(3)})`
          }
          if (ring) {
            ring.style.opacity = String((env * 0.9).toFixed(3))
            ring.style.borderColor = ov.secondaryColor
            ring.style.boxShadow = `0 0 24px ${ov.primaryColor}`
            ring.style.transform = `translate(-50%, -50%) rotate(45deg) scale(${(ov.phase === 'ENTRY' ? 1.6 - easeOut * 1.15 : 0.35 + easeOut * 2.0).toFixed(3)})`
          }
          break
        }
        case 'shockwave_ring':
        default: {
          if (wash) {
            wash.style.opacity = String((env * 0.48).toFixed(3))
            wash.style.background = `radial-gradient(circle at 50% 50%, ${ov.secondaryColor}aa 0%, ${ov.primaryColor}55 48%, transparent 80%)`
            wash.style.transform = 'none'
          }
          if (ring) {
            ring.style.opacity = String((env * 0.88).toFixed(3))
            ring.style.borderColor = '#ffffff'
            ring.style.boxShadow = `0 0 32px ${ov.primaryColor}, inset 0 0 20px ${ov.secondaryColor}`
            ring.style.transform = `translate(-50%, -50%) scale(${(0.18 + easeOut * 2.5).toFixed(3)})`
          }
          break
        }
      }
    }

    rafId = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(rafId)
  }, [])

  return (
    <div
      ref={rootRef}
      className="pointer-events-none fixed inset-0 z-[16] overflow-hidden"
      style={{ display: 'none' }}
    >
      <div
        ref={washRef}
        className="absolute inset-0 will-change-transform,opacity"
      />
      <div
        ref={scanRef}
        className="absolute inset-0 will-change-opacity"
      />
      <div
        ref={bladeRef}
        className="absolute left-[-15vw] top-1/2 h-[2.2vh] w-[130vw] -translate-y-1/2 will-change-transform,opacity"
      />
      <div
        ref={ringRef}
        className="absolute left-1/2 top-1/2 h-[52vmin] w-[52vmin] rounded-full border-[5px] will-change-transform,opacity"
      />
    </div>
  )
}
