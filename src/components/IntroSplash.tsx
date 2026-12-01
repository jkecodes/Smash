import { useEffect, useMemo, useRef, useState } from 'react'
import { playIntroSfx } from '../game/audio'

type SplashStage = 'HIT_1' | 'HIT_2' | 'SHATTER' | 'OUT'

/** 建立一階細分正二十面體（對應場上大招球 icosahedronGeometry(0.95, 1) 的白色立體線框籠） */
function buildIcosahedronWireframe() {
  const t = (1 + Math.sqrt(5)) / 2
  const rawV: [number, number, number][] = [
    [-1, t, 0], [1, t, 0], [-1, -t, 0], [1, -t, 0],
    [0, -1, t], [0, 1, t], [0, -1, -t], [0, 1, -t],
    [t, 0, -1], [t, 0, 1], [-t, 0, -1], [-t, 0, 1],
  ]
  const norm = (v: [number, number, number]): [number, number, number] => {
    const l = Math.hypot(v[0], v[1], v[2]) || 1
    return [v[0] / l, v[1] / l, v[2] / l]
  }
  const verts = rawV.map(norm)
  const faces: [number, number, number][] = [
    [0, 11, 5], [0, 5, 1], [0, 1, 7], [0, 7, 10], [0, 10, 11],
    [1, 5, 9], [5, 11, 4], [11, 10, 2], [10, 7, 6], [7, 1, 8],
    [3, 9, 4], [3, 4, 2], [3, 2, 6], [3, 6, 8], [3, 8, 9],
    [4, 9, 5], [2, 4, 11], [6, 2, 10], [8, 6, 7], [9, 8, 1],
  ]
  const midCache = new Map<string, number>()
  const mid = (a: number, b: number) => {
    const k = a < b ? `${a}_${b}` : `${b}_${a}`
    const ex = midCache.get(k)
    if (ex !== undefined) return ex
    const va = verts[a], vb = verts[b]
    const idx = verts.length
    verts.push(norm([(va[0] + vb[0]) * 0.5, (va[1] + vb[1]) * 0.5, (va[2] + vb[2]) * 0.5]))
    midCache.set(k, idx)
    return idx
  }
  const subFaces: [number, number, number][] = []
  for (const [a, b, c] of faces) {
    const ab = mid(a, b), bc = mid(b, c), ca = mid(c, a)
    subFaces.push([a, ab, ca], [b, bc, ab], [c, ca, bc], [ab, bc, ca])
  }
  const edgeSet = new Set<string>()
  const edges: [number, number][] = []
  for (const [a, b, c] of subFaces) {
    for (const [u, v] of [[a, b], [b, c], [c, a]] as [number, number][]) {
      const k = u < v ? `${u}_${v}` : `${v}_${u}`
      if (!edgeSet.has(k)) { edgeSet.add(k); edges.push([u, v]) }
    }
  }
  return { verts, edges }
}

const ICO_MESH = buildIcosahedronWireframe()

/**
 * 全黑背景開場動畫：遊戲內「二十面體線框大招球」連續挨打裂解、最終被打爆炸出 Smash!!!
 * - 全程 100% 純黑不透明背景（完全遮住背後的選地圖 UI）
 * - 畫面上只顯示 Smash!!!，不加任何多餘文字
 * - 支援點擊／按任意鍵解鎖音效或快轉跳過，播畢自動進入主畫面
 */
export function IntroSplash({ onDone }: { onDone?: () => void }) {
  const [stage, setStage] = useState<SplashStage>('HIT_1')
  const [hitFlash, setHitFlash] = useState(false)
  const [finished, setFinished] = useState(false)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const stageRef = useRef<SplashStage>('HIT_1')
  const shatterAtRef = useRef<number>(0)
  const joltRef = useRef<{ x: number; y: number }>({ x: 14, y: -10 })
  const timersRef = useRef<number[]>([])
  const finishingRef = useRef(false)
  const doneRef = useRef(false)

  stageRef.current = stage

  const sparks = useMemo(() => {
    return Array.from({ length: 22 }, (_, i) => {
      const ang = (i / 22) * Math.PI * 2 + (i % 3) * 0.17
      const dist = 140 + (i % 4) * 65
      return {
        tx: Math.round(Math.cos(ang) * dist),
        ty: Math.round(Math.sin(ang) * dist),
        deg: Math.round((ang * 180) / Math.PI),
        color: i % 3 === 0 ? '#fde047' : i % 3 === 1 ? '#5eead4' : '#ffffff',
      }
    })
  }, [])

  const clearAllTimers = () => {
    for (const id of timersRef.current) window.clearTimeout(id)
    timersRef.current = []
  }

  const finishIntro = () => {
    if (finishingRef.current) return
    finishingRef.current = true
    clearAllTimers()
    setStage('OUT')
    playIntroSfx('whoosh')
    window.setTimeout(() => {
      if (doneRef.current) return
      doneRef.current = true
      setFinished(true)
      onDone?.()
    }, 520)
  }

  useEffect(() => {
    // 第 1 擊：青白斬擊砍中大招球
    playIntroSfx('slash')
    joltRef.current = { x: 18, y: -12 }

    // 第 2 擊：反向重斬砍裂大招球（大招球光暈縮小、劇烈震顫閃白）
    const t1 = window.setTimeout(() => {
      setStage('HIT_2')
      joltRef.current = { x: -22, y: 14 }
      setHitFlash(true)
      playIntroSfx('parry')
      window.setTimeout(() => setHitFlash(false), 55)
    }, 340)

    // 第 3 擊（打爆！）：二十面體線框大招球徹底粉碎炸開，Smash!!! 重砸登場
    const t2 = window.setTimeout(() => {
      shatterAtRef.current = performance.now()
      setStage('SHATTER')
      setHitFlash(true)
      playIntroSfx('impact')
      window.setTimeout(() => setHitFlash(false), 70)
    }, 700)

    // 停留展示 Smash!!! 金屬掃光後滑順淡出進主選單
    const t3 = window.setTimeout(() => {
      finishIntro()
    }, 2350)

    timersRef.current = [t1, t2, t3]
    return clearAllTimers
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // Canvas 即時繪製遊戲內同款二十面體線框大招球挨打震動與碎裂飛散
  useEffect(() => {
    if (finished) return
    let raf = 0
    let rotX = 0.35
    let rotY = 0.5
    let last = performance.now()

    const draw = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000)
      last = now
      joltRef.current.x *= Math.pow(0.002, dt)
      joltRef.current.y *= Math.pow(0.002, dt)

      const cvs = canvasRef.current
      if (cvs) {
        const dpr = Math.min(2, window.devicePixelRatio || 1)
        const vw = Math.max(320, window.innerWidth)
        const vh = Math.max(240, window.innerHeight)
        if (cvs.width !== Math.round(vw * dpr) || cvs.height !== Math.round(vh * dpr)) {
          cvs.width = Math.round(vw * dpr)
          cvs.height = Math.round(vh * dpr)
        }
        const g = cvs.getContext('2d')
        if (g) {
          g.setTransform(dpr, 0, 0, dpr, 0, 0)
          g.clearRect(0, 0, vw, vh)
          const curStage = stageRef.current
          const cx = vw / 2 + joltRef.current.x
          const cy = vh / 2 + joltRef.current.y
          const screenDiag = Math.hypot(vw, vh)

          rotY += dt * (curStage === 'HIT_2' ? 5.2 : 1.8)
          rotX += dt * (curStage === 'HIT_2' ? 3.5 : 1.15)

          const cyA = Math.cos(rotY), syA = Math.sin(rotY)
          const cxA = Math.cos(rotX), sxA = Math.sin(rotX)

          const burstAge = (curStage === 'SHATTER' || curStage === 'OUT') && shatterAtRef.current > 0
            ? Math.max(0, (now - shatterAtRef.current) / 1000)
            : 0

          if (burstAge < 1.65) {
            const easeExpand = 1 - Math.pow(1 - Math.min(1, burstAge / 1.45), 3)
            const fade = burstAge > 0 ? Math.max(0, 1 - Math.pow(burstAge / 1.6, 1.5)) : 1
            // 被打爆瞬間，二十面體網格一路擴散覆蓋整個全螢幕！
            const rScale = burstAge > 0
              ? 86 + easeExpand * (screenDiag * 0.72)
              : curStage === 'HIT_2'
                ? 92
                : 82

            // 未被打爆前：繪製青綠半透明外圈光暈＋暖白發光核心
            if (burstAge === 0) {
              const haloR = curStage === 'HIT_2' ? 96 : 132
              const haloGrad = g.createRadialGradient(cx, cy, 12, cx, cy, haloR)
              haloGrad.addColorStop(0, 'rgba(255, 251, 235, 0.55)')
              haloGrad.addColorStop(0.55, 'rgba(94, 234, 212, 0.34)')
              haloGrad.addColorStop(0.88, 'rgba(45, 212, 191, 0.18)')
              haloGrad.addColorStop(1, 'rgba(45, 212, 191, 0)')
              g.fillStyle = haloGrad
              g.beginPath()
              g.arc(cx, cy, haloR, 0, Math.PI * 2)
              g.fill()

              g.fillStyle = curStage === 'HIT_2' ? '#ffffff' : '#fefae8'
              g.shadowColor = curStage === 'HIT_2' ? '#fde047' : '#5eead4'
              g.shadowBlur = curStage === 'HIT_2' ? 30 : 16
              g.beginPath()
              g.arc(cx, cy, 50, 0, Math.PI * 2)
              g.fill()
              g.shadowBlur = 0
            }

            // 二十面體白色線框網格（打爆後擴散至整個螢幕邊界外！）
            const proj = ICO_MESH.verts.map(([vx, vy, vz]) => {
              const x1 = vx * cyA + vz * syA
              const z1 = -vx * syA + vz * cyA
              const y2 = vy * cxA - z1 * sxA
              const z2 = vy * sxA + z1 * cxA
              const persp = 3.2 / (3.2 - z2 * 0.45)
              return [cx + x1 * rScale * persp, cy + y2 * rScale * persp, z2] as const
            })

            g.lineWidth = burstAge > 0 ? 1.5 : 1.45
            for (let i = 0; i < ICO_MESH.edges.length; i++) {
              const [a, b] = ICO_MESH.edges[i]
              const pa = proj[a], pb = proj[b]
              const depthAlpha = ((pa[2] + pb[2]) * 0.22 + 0.72) * fade
              let ox = 0, oy = 0
              if (burstAge > 0) {
                const mx = (pa[0] + pb[0]) * 0.5 - cx
                const my = (pa[1] + pb[1]) * 0.5 - cy
                const drift = ((i % 5) - 2) * 0.06 * easeExpand
                ox = mx * drift
                oy = my * drift
              }
              g.strokeStyle = `rgba(255, 255, 255, ${Math.max(0, Math.min(0.88, depthAlpha)).toFixed(3)})`
              g.beginPath()
              g.moveTo(pa[0] + ox, pa[1] + oy)
              g.lineTo(pb[0] + ox, pb[1] + oy)
              g.stroke()
            }
          }
        }
      }
      raf = window.requestAnimationFrame(draw)
    }
    raf = window.requestAnimationFrame(draw)
    return () => window.cancelAnimationFrame(raf)
  }, [finished])

  const handleInteraction = () => {
    if (finished || stage === 'OUT') return
    if (stage === 'HIT_1' || stage === 'HIT_2') {
      clearAllTimers()
      shatterAtRef.current = performance.now()
      setStage('SHATTER')
      playIntroSfx('impact')
      const tOut = window.setTimeout(() => finishIntro(), 950)
      timersRef.current = [tOut]
      return
    }
    playIntroSfx('confirm')
    finishIntro()
  }

  useEffect(() => {
    if (finished) return
    const onKeyDown = () => handleInteraction()
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  })

  if (finished) return null

  const shattered = stage === 'SHATTER' || stage === 'OUT'

  return (
    <div
      data-nosound
      onPointerDown={handleInteraction}
      className={`fixed inset-0 z-[200] flex items-center justify-center overflow-hidden bg-black select-none cursor-pointer ${
        stage === 'OUT' ? 'opacity-0 transition-opacity duration-500 ease-out' : 'opacity-100'
      }`}
    >
      {/* 挨打與爆裂瞬間閃白層 */}
      <div
        className={`pointer-events-none absolute inset-0 bg-white transition-opacity duration-100 ${
          hitFlash ? 'opacity-65' : 'opacity-0'
        }`}
      />

      {/* 全螢幕滿版 Canvas：大招球二十面體白色網格擴散至整個螢幕 */}
      <canvas
        ref={canvasRef}
        className="pointer-events-none fixed inset-0 h-full w-full"
      />

      {/* 第 1 擊：亮青藍斜切斬光打中大招球 */}
      <div
        className={`pointer-events-none absolute h-1.5 sm:h-2 w-[145%] -rotate-[24deg] bg-gradient-to-r from-transparent via-cyan-300 to-white shadow-[0_0_24px_#38bdf8] transition-all duration-220 ${
          stage === 'HIT_1' ? 'opacity-100 scale-y-100' : 'opacity-0 scale-y-0'
        }`}
      />

      {/* 第 2 擊：緋紅反向重斬砍裂大招球 */}
      <div
        className={`pointer-events-none absolute h-2 sm:h-2.5 w-[145%] rotate-[26deg] bg-gradient-to-r from-white via-rose-400 to-transparent shadow-[0_0_24px_#fb7185] transition-all duration-220 ${
          stage === 'HIT_2' ? 'opacity-100 scale-y-100' : 'opacity-0 scale-y-0'
        }`}
      />

      {/* 第 3 擊：大招球被打爆衝擊波與飛濺火花 */}
      {shattered && (
        <div className="pointer-events-none absolute flex items-center justify-center">
          <div
            className="absolute h-40 w-40 rounded-full border-4 border-yellow-300 shadow-[0_0_32px_#fde047]"
            style={{ animation: 'introRing 760ms cubic-bezier(0.16, 1, 0.3, 1) forwards' }}
          />
          {sparks.map((s, idx) => (
            <div
              key={idx}
              className="absolute h-[3px] w-7 rounded-full"
              style={{
                backgroundColor: s.color,
                boxShadow: `0 0 10px ${s.color}`,
                ['--tx' as string]: `${s.tx}px`,
                ['--ty' as string]: `${s.ty}px`,
                ['--rot' as string]: `${s.deg}deg`,
                animation: 'introShardFly 680ms cubic-bezier(0.16, 1, 0.3, 1) forwards',
              }}
            />
          ))}
        </div>
      )}

      {/* 大招球被打爆後炸出的唯一主標題：Smash!!!（移除 overflow-hidden 長方形裁切框並收斂微光） */}
      {shattered && (
        <div
          className="relative z-10"
          style={{ animation: 'introLogoSlam 480ms cubic-bezier(0.22, 1, 0.36, 1) forwards' }}
        >
          <h1
            className="font-display text-7xl sm:text-9xl font-black italic tracking-tighter text-yellow-300"
            style={{
              textShadow: '0 6px 0 #09090b, 0 0 14px rgba(253, 224, 71, 0.28)',
              WebkitTextStroke: '2.5px #09090b',
              paintOrder: 'stroke fill',
            }}
          >
            Smash<span className="text-white">!!!</span>
          </h1>
        </div>
      )}
    </div>
  )
}
