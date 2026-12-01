import { useEffect, useRef } from 'react'
import { CHARACTERS } from '../game/characters'
import { resolveActiveStoryboardDialogue } from '../game/ai/UltimateStoryboardManifest'
import { useGameStore } from '../game/store'
import { ultCinematicStage } from '../game/ultCinematicStage'
import { cancelUltSpeech } from '../game/ultLines'

/**
 * 獨立攝影棚大招後續台詞字幕層（Zero React re-render）：
 * - 僅在「抓到對象、實際切入獨立攝影棚（isDualTrackStudioActive）」的後續演出期間顯示接續原作台詞
 * - 非捕獲型大招：特寫台詞在特寫結束後延續顯示到讀得完為止，不額外疊加其他台詞
 * - 每句字幕保證停留 >= 1520ms 且句間固定留白 >= 280ms，字體尺寸與開大招特寫完全一致（無右上角文字與 TTS）
 */
export function UltStoryDialogueOverlay() {
  const rootRef = useRef<HTMLDivElement>(null)
  const speakerRef = useRef<HTMLSpanElement>(null)
  const boxRef = useRef<HTMLDivElement>(null)
  const origLineRef = useRef<HTMLDivElement>(null)
  const mainLineRef = useRef<HTMLDivElement>(null)

  const wasActiveRef = useRef(false)
  /** 非攝影棚大招：特寫台詞在 1.1 秒特寫結束後繼續顯示到讀得完（中文約每秒 8 字） */
  const heldRef = useRef<{ key: number; line: string; orig?: string; charId: string; color: string; until: number } | null>(null)

  useEffect(() => {
    let rafId = 0

    const tick = () => {
      rafId = requestAnimationFrame(tick)
      const root = rootRef.current
      if (!root) return
      if (useGameStore.getState().paused) return

      const now = performance.now()
      const gs = useGameStore.getState()
      const cutin = gs.ultCutin
      const inPortrait = !!cutin && now < cutin.until
      const st = ultCinematicStage.isDualTrackStudioActive(now) ? ultCinematicStage.getState(now) : null

      if (cutin && inPortrait && heldRef.current?.key !== cutin.startedAt) {
        const line = cutin.line || ''
        const needMs = Math.max(1520, (Array.from(line).length / 8) * 1000, cutin.origLine ? (Array.from(cutin.origLine).length / 10) * 1000 : 0)
        const cutinMs = cutin.until - cutin.startedAt
        heldRef.current = { key: cutin.startedAt, line, orig: cutin.origLine, charId: cutin.charId, color: cutin.color, until: cutin.until + Math.max(700, needMs - cutinMs + 300) }
      }
      const held = heldRef.current
      if (!st && !inPortrait && held && held.line && now < held.until && !gs.gameFinish) {
        if (root.style.display !== 'block') root.style.display = 'block'
        if (boxRef.current) {
          boxRef.current.style.opacity = '1'
          boxRef.current.style.borderColor = `${held.color}88`
        }
        if (speakerRef.current) {
          speakerRef.current.textContent = CHARACTERS[held.charId as keyof typeof CHARACTERS]?.name ?? held.charId.toUpperCase()
          speakerRef.current.style.color = held.color
        }
        if (origLineRef.current) {
          origLineRef.current.style.display = held.orig ? 'block' : 'none'
          origLineRef.current.textContent = held.orig ? `「${held.orig}」` : ''
        }
        if (mainLineRef.current) mainLineRef.current.textContent = held.line
        return
      }

      if (!st || inPortrait) {
        if (root.style.display !== 'none') root.style.display = 'none'
        if (wasActiveRef.current) {
          wasActiveRef.current = false
          cancelUltSpeech()
        }
        return
      }

      wasActiveRef.current = true
      if (root.style.display !== 'block') root.style.display = 'block'

      const elapsedMs = Math.max(0, now - st.startedAt)
      const sub = resolveActiveStoryboardDialogue(st.charId, elapsedMs)

      if (!sub) {
        if (boxRef.current) boxRef.current.style.opacity = '0'
        return
      }

      const primary = st.uniqueSpec.primaryColor
      const chName = CHARACTERS[st.charId]?.name ?? st.charId.toUpperCase()

      if (boxRef.current) {
        boxRef.current.style.opacity = '1'
        boxRef.current.style.borderColor = `${primary}88`
      }
      if (speakerRef.current) {
        speakerRef.current.textContent = chName
        speakerRef.current.style.color = primary
      }
      if (origLineRef.current) {
        if (sub.origLine) {
          origLineRef.current.style.display = 'block'
          origLineRef.current.textContent = `「${sub.origLine}」`
        } else {
          origLineRef.current.style.display = 'none'
          origLineRef.current.textContent = ''
        }
      }
      if (mainLineRef.current) {
        mainLineRef.current.textContent = sub.text
      }
    }

    rafId = requestAnimationFrame(tick)
    return () => {
      cancelAnimationFrame(rafId)
      cancelUltSpeech()
    }
  }, [])

  return (
    <div
      ref={rootRef}
      style={{ display: 'none' }}
      className="pointer-events-none absolute inset-0 z-[28] select-none overflow-hidden"
      aria-hidden
    >
      {/* 上下電影黑邊 Letterbox（獨立攝影棚專屬，此時玩家框已完全隱藏） */}
      <div className="absolute inset-x-0 top-0 h-[5.5vh] bg-gradient-to-b from-black/90 via-black/65 to-transparent" />
      <div className="absolute inset-x-0 bottom-0 h-[12vh] bg-gradient-to-t from-black/95 via-black/75 to-transparent" />

      {/* 獨立攝影棚下方電影字幕（字體與開大招特寫一致，無玩家框重疊、無右上角文字） */}
      <div className="absolute inset-x-4 bottom-[6vh] mx-auto max-w-4xl text-center">
        <div
          ref={boxRef}
          style={{ opacity: 0 }}
          className="inline-block max-w-full rounded-xl border border-white/15 bg-black/78 px-6 py-2.5 backdrop-blur-sm shadow-[0_6px_24px_rgba(0,0,0,0.85)] transition-opacity duration-150"
        >
          <span
            ref={speakerRef}
            className="text-xs sm:text-sm font-black tracking-widest uppercase"
          />
          <div
            ref={origLineRef}
            className="mb-0.5 max-w-4xl text-xs sm:text-sm font-bold tracking-wider text-yellow-200/90 drop-shadow-[0_2px_4px_rgba(0,0,0,0.95)]"
          />
          <div
            ref={mainLineRef}
            className="max-w-4xl text-lg sm:text-2xl md:text-[27px] font-bold leading-snug tracking-[0.05em] text-white"
            style={{
              textShadow: '0 2px 4px #000, 0 -1px 3px #000, 2px 0 4px #000, -2px 0 4px #000, 0 4px 16px rgba(0,0,0,0.98)',
            }}
          />
        </div>
      </div>
    </div>
  )
}
