import { useEffect, useRef, useState } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { useGameStore } from '../game/store'
import { ALL_FIGHTER_IDS, PLAYER_COLORS, type FighterId } from '../game/types'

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
          <div key={m.id} className="absolute" style={{ left: `${left}%`, top: `${top}%`, transform: `translate(-50%, -50%) rotate(${ang}deg) scale(${1.15 - far * 0.35})` }}>
            <svg width="44" height="40" viewBox="0 0 44 40" style={{ filter: `drop-shadow(0 0 6px ${col})` }}>
              <polygon points="2,4 42,20 2,36 12,20" fill={col} stroke="#000" strokeWidth="2.5" strokeLinejoin="round" />
            </svg>
            <span className="absolute left-1 top-1/2 -translate-y-1/2 text-[10px] font-black text-black" style={{ transform: `translateY(-50%) rotate(${-ang}deg)` }}>{m.id.toUpperCase().replace('P', '')}</span>
          </div>
        )
      })}
    </div>
  )
}
