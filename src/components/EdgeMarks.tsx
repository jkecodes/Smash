import { useEffect, useRef, useState } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { useGameStore } from '../game/store'
import { ALL_FIGHTER_IDS, PLAYER_COLORS, type FighterId } from '../game/types'
import { isolatedStageManager } from '../game/ai/IsolatedCinematicStageManager'
import { CharacterPortrait } from './CharacterPortrait'

/**
 * 螢幕外的玩家指示（仿大亂鬥）：玩家飛出畫面時，在畫面邊緣顯示指向他的三角形箭頭（玩家顏色）。
 * 世界座標 → 螢幕座標在 Canvas 裡算（EdgeMarksProbe），DOM 疊層（EdgeMarksOverlay）讀取後畫出來。
 */
export interface EdgeMark { id: FighterId; nx: number; ny: number; dist: number }
export const edgeMarks: EdgeMark[] = []
const v = new THREE.Vector3()

export function EdgeMarksProbe() {
  const { camera } = useThree()
  useFrame(() => {
    edgeMarks.length = 0
    if (isolatedStageManager.isActive) return
    const st = useGameStore.getState()
    for (const id of ALL_FIGHTER_IDS.slice(0, st.playerCount)) {
      const f = st.fighters[id]
      if (!f || !f.alive) continue
      v.set(f.pos[0], f.pos[1], 0).project(camera)
      if (Math.abs(v.x) <= 1 && Math.abs(v.y) <= 1) continue
      edgeMarks.push({ id, nx: v.x, ny: v.y, dist: Math.hypot(v.x, v.y) })
    }
  })
  return null
}

export function EdgeMarksOverlay() {
  const selection = useGameStore((s) => s.selection)
  const fighters = useGameStore.getState().fighters
  const [, setTick] = useState(0)
  const raf = useRef(0)
  useEffect(() => {
    let last = 0
    const loop = (t: number) => {
      raf.current = requestAnimationFrame(loop)
      if (t - last < 33) return
      last = t
      setTick((n) => (n + 1) % 1e6)
    }
    raf.current = requestAnimationFrame(loop)
    return () => cancelAnimationFrame(raf.current)
  }, [])
  if (isolatedStageManager.isActive) return null
  return (
    <div className="pointer-events-none absolute inset-0 z-20 overflow-hidden">
      {edgeMarks.map((m) => {
        // 夾到畫面邊緣（留 4% 邊距），箭頭朝向角色所在方向
        const k = Math.max(Math.abs(m.nx), Math.abs(m.ny)) || 1
        const ex = Math.max(-0.94, Math.min(0.94, m.nx / k)), ey = Math.max(-0.9, Math.min(0.9, m.ny / k))
        const left = (ex * 0.5 + 0.5) * 100, top = (-ey * 0.5 + 0.5) * 100
        const ang = (Math.atan2(-m.ny, m.nx) * 180) / Math.PI
        const col = PLAYER_COLORS[m.id]
        const far = Math.min(1, m.dist / 3)
        return (
          <div key={m.id} className="absolute" style={{ left: `${left}%`, top: `${top}%`, transform: `translate(-50%, -50%) scale(${1.1 - far * 0.3})` }}>
            {/* 放大鏡圓圈：玩家顏色的圈裡放角色頭像與傷害，外圍的箭頭指向他所在的方向 */}
            <div className="relative h-14 w-14 [@media(pointer:fine)]:h-20 [@media(pointer:fine)]:w-20" style={{ filter: `drop-shadow(0 0 8px ${col})` }}>
              <div className="absolute inset-0 overflow-hidden rounded-full border-[3px] bg-zinc-900" style={{ borderColor: col }}>
                <CharacterPortrait id={selection[m.id]} className="h-full w-full" />
              </div>
              <div className="absolute inset-0" style={{ transform: `rotate(${ang}deg)` }}>
                <svg viewBox="0 0 100 100" className="h-full w-full overflow-visible">
                  <polygon points="108,50 92,38 92,62" fill={col} stroke="#000" strokeWidth="3" strokeLinejoin="round" transform="translate(4 0)" />
                </svg>
              </div>
              <span className="absolute -bottom-2 left-1/2 -translate-x-1/2 whitespace-nowrap rounded bg-black/80 px-1.5 text-[11px] [@media(pointer:fine)]:text-sm font-black tabular-nums leading-tight text-white">{m.id.toUpperCase()} {Math.round(fighters[m.id]?.damage ?? 0)}%</span>
            </div>
          </div>
        )
      })}
    </div>
  )
}
