import { useEffect, useRef, useState } from 'react'
import { Canvas, useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { RetroAvatar, isRetroAvatar } from './RetroAvatar'
import { cutsceneStyleOf } from '../game/victoryLines'
import { sfx } from '../game/audio'
import type { CharacterId, FighterId } from '../game/types'

const DURATION_MS = 4400
const SETTLE_AT_MS = 3700 // 這之後開始縮到結算畫面的頒獎台位置
const SETTLE_MS = 700
const T0 = 1.5 // 進場動作結束的秒數，之後回到站姿

interface Pose { x: number; y: number; rx: number; ry: number; rz: number; s: number; vis: boolean }
const easeOut = (u: number) => 1 - Math.pow(1 - u, 3)
const easeOutBack = (u: number) => { const c = 1.70158; return 1 + (c + 1) * Math.pow(u - 1, 3) + c * Math.pow(u - 1, 2) }

/** 12 種進場動作，結束時都會回到同一個站姿 */
function motionAt(k: number, t: number): Pose {
  const base: Pose = { x: 0, y: 0.28, rx: 0, ry: 0.25, rz: 0, s: 1.35, vis: true }
  if (t >= T0) { const a = performance.now() / 1000; return { ...base, y: base.y + Math.sin(a * 3.2) * 0.04, ry: base.ry + Math.sin(a * 1.4) * 0.14, rz: Math.sin(a * 2.4) * 0.04 } } // 待機用絕對時間：和頒獎台同相位
  const u = t / T0
  const e = easeOut(u)
  switch (k) {
    case 0: return { ...base, y: base.y + Math.sin(u * Math.PI) * 1.25, ry: base.ry - (1 - e) * Math.PI * 4 } // 高跳旋轉兩圈
    case 1: return { ...base, x: -6.5 * (1 - e), rz: -0.35 * (1 - e), ry: base.ry - 0.6 * (1 - e) } // 從左側急衝滑入
    case 2: return { ...base, y: base.y + (1 - u * u) * 6.5, x: u > 0.88 ? Math.sin(t * 90) * 0.12 * (1 - (u - 0.88) / 0.12) : 0 } // 從天而降重擊落地
    case 3: return { ...base, y: base.y + Math.sin(u * Math.PI) * 1.0, rx: -(1 - e) * Math.PI * 2 } // 後空翻
    case 4: return { ...base, y: base.y - 3.2 * (1 - e), ry: base.ry + (1 - e) * Math.PI * 2, s: base.s * (0.8 + 0.2 * e) } // 從地底旋轉升起
    case 5: return { ...base, s: base.s * Math.max(0.05, easeOutBack(u)), ry: base.ry + Math.sin(u * 14) * 0.3 * (1 - u) } // 彈出放大
    case 6: return { ...base, vis: u > 0.6 || Math.floor(t * 14) % 2 === 0, ry: base.ry + (u > 0.6 ? (1 - (u - 0.6) / 0.4) * Math.PI * 2 : 0) } // 閃爍瞬移現身
    case 7: return { ...base, x: -5 * (1 - e), y: base.y + Math.sin(u * Math.PI) * 0.8, ry: base.ry - (1 - e) * Math.PI } // 弧線飛入
    case 8: return { ...base, y: base.y + Math.abs(Math.sin(u * Math.PI * 3)) * (1 - u) * 1.2 } // 三連彈跳
    case 9: return { ...base, rx: Math.sin(u * Math.PI) * 0.55, ry: base.ry + Math.sin(u * Math.PI * 2) * 0.5 } // 鞠躬行禮
    case 10: return { ...base, y: base.y + (1 - e) * 2.4, ry: base.ry + (1 - e) * Math.PI * 4 } // 從上方緩緩旋轉降落
    case 13: { // 馬力歐兄弟：從綠色水管鑽出來，衝上半空再落回台座（水管同時縮回地下）
      const w = u < 0.5 ? easeOut(u / 0.5) : 1 - Math.pow((u - 0.5) / 0.5, 2) * 0
      const y = u < 0.5 ? -1.5 + (1.6 + 1.5) * w : 1.6 - (1.6 - base.y) * Math.pow((u - 0.5) / 0.5, 2)
      return { ...base, y, ry: base.ry + (u < 0.5 ? 0 : -(1 - (u - 0.5) / 0.5) * Math.PI * 2) }
    }
    case 12: { // 座村：躲在羽毛堆裡，羽毛炸開的瞬間現身
      const v = (u - 0.73) / 0.27
      return { ...base, vis: u > 0.73, s: base.s * (u > 0.73 ? Math.max(0.2, easeOutBack(Math.min(1, v))) : 0.2), y: base.y - 0.5 * (1 - easeOut(Math.max(0, Math.min(1, v)))), ry: base.ry + (1 - easeOut(Math.max(0, Math.min(1, v)))) * Math.PI * 2 }
    }
    default: return { ...base, s: base.s * (1 + 0.22 * Math.sin(u * Math.PI * 5) * (1 - u)), y: base.y + Math.abs(Math.sin(u * Math.PI * 5)) * 0.15 * (1 - u) } // 連環踏地
  }
}

function Actor({ id, charId, motion, color, stageColors, instant, onFirstFrame }: { onFirstFrame?: () => void; id: FighterId; charId: CharacterId; motion: number; color: string; stageColors?: { main: string; surface: string; edge: string }; instant?: boolean }) {
  const rig = useRef<THREE.Group>(null)
  const ring = useRef<THREE.Mesh>(null)
  const pipe = useRef<THREE.Group>(null)
  const t0 = useRef<number | null>(null)
  useFrame(({ clock }) => {
    const now = clock.elapsedTime
    if (t0.current === null) { t0.current = now; onFirstFrame?.() }
    const t = instant ? 99 : now - t0.current
    const p = motionAt(motion, t)
    if (rig.current) {
      rig.current.position.set(p.x, p.y, 0)
      rig.current.rotation.set(p.rx, p.ry, p.rz)
      rig.current.scale.setScalar(p.s)
      rig.current.visible = p.vis
    }
    if (ring.current) ring.current.rotation.z = (performance.now() / 1000) * 0.7
    if (pipe.current) { // 水管：角色衝出後縮回台座裡
      const u = t / T0
      const k = u < 0.45 ? 1 : Math.max(0, 1 - (u - 0.45) / 0.3)
      pipe.current.scale.set(1, k, 1)
      pipe.current.visible = k > 0.01
    }
  })
  return (
    <group>
      {/* 台座與頒獎台完全相同，縮到結算位置時才能無縫銜接 */}
      <mesh position={[0, -0.58, 0]}>
        <cylinderGeometry args={[1.28, 1.44, 0.22, 32]} />
        <meshStandardMaterial color={stageColors?.main ?? '#1e293b'} metalness={0.55} roughness={0.3} />
      </mesh>
      <mesh position={[0, -0.45, 0]}>
        <cylinderGeometry args={[1.04, 1.14, 0.11, 32]} />
        <meshStandardMaterial color={stageColors?.surface ?? '#0f172a'} metalness={0.45} roughness={0.35} />
      </mesh>
      <mesh ref={ring} position={[0, -0.39, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[0.88, 1.02, 32]} />
        <meshBasicMaterial color={stageColors?.edge ?? color} transparent opacity={0.85} side={THREE.DoubleSide} />
      </mesh>
      {motion === 13 && !instant && (
        <group ref={pipe} position={[0, -0.39, 0]}>
          <mesh position={[0, 0.45, 0]}><cylinderGeometry args={[0.5, 0.5, 0.9, 24]} /><meshStandardMaterial color="#16a34a" roughness={0.35} metalness={0.15} /></mesh>
          <mesh position={[0, 0.98, 0]}><cylinderGeometry args={[0.6, 0.6, 0.24, 24]} /><meshStandardMaterial color="#22c55e" roughness={0.3} metalness={0.15} /></mesh>
          <mesh position={[0, 1.105, 0]} rotation={[-Math.PI / 2, 0, 0]}><circleGeometry args={[0.5, 24]} /><meshBasicMaterial color="#052e16" /></mesh>
        </group>
      )}
      <group ref={rig}>
        {isRetroAvatar(charId) ? (
          <RetroAvatar id={id} charId={charId} />
        ) : (
          <group>
            <mesh position={[0, 0.15, 0]}><boxGeometry args={[0.8, 0.26, 0.32]} /><meshStandardMaterial color="#00f0f0" emissive="#06b6d4" emissiveIntensity={0.45} /></mesh>
            <mesh position={[0, 0.42, 0]}><boxGeometry args={[0.28, 0.28, 0.32]} /><meshStandardMaterial color="#22d3ee" emissive="#0891b2" emissiveIntensity={0.5} /></mesh>
          </group>
        )}
      </group>
    </group>
  )
}

interface Particle { x: number; y: number; vx: number; vy: number; life: number; max: number; size: number; rot: number; vr: number; c: string; ch?: string }
const PALETTE = ['#fde047', '#f472b6', '#38bdf8', '#4ade80', '#fb923c', '#c084fc', '#ffffff']

/** 11 種背景特效（紙花、落雷、櫻花、火星、雪、音符、故障條、泡泡、星星、集中線、落葉） */
function FxLayer({ kind, color, front }: { kind: number; color: string; front?: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const cv = ref.current
    if (!cv) return
    const ctx = cv.getContext('2d')
    if (!ctx) return
    let raf = 0
    let last = performance.now()
    let W = 0
    let H = 0
    const fit = () => { W = cv.width = cv.clientWidth; H = cv.height = cv.clientHeight }
    fit()
    window.addEventListener('resize', fit)
    const ps: Particle[] = []
    const born = performance.now()
    let burst = false // 座村羽毛：堆在畫面中下方，約 1.1 秒時炸開
    const REVEAL = 1100
    if (kind === 11) {
      const n = front ? 130 : 190
      for (let i = 0; i < n; i++) {
        const a = Math.random() * Math.PI * 2
        const r = Math.sqrt(Math.random())
        ps.push({ x: W * 0.5 + Math.cos(a) * r * W * 0.1, y: H * 0.64 + Math.sin(a) * r * H * 0.09, vx: 0, vy: 0, life: 0, max: 99, size: 7 + Math.random() * 9, rot: Math.random() * Math.PI * 2, vr: 0, c: Math.random() < 0.8 ? '#0b0f1a' : '#1e1b3a' })
      }
    }
    let flash = 0
    let bolt: { x: number; y: number }[] | null = null
    let boltT = 0
    const rnd = (a: number, b: number) => a + Math.random() * (b - a)
    const spawn = () => {
      switch (kind) {
        case 0: ps.push({ x: rnd(0, W), y: -10, vx: rnd(-40, 40), vy: rnd(120, 260), life: 0, max: 5, size: rnd(6, 11), rot: rnd(0, 6), vr: rnd(-6, 6), c: PALETTE[Math.floor(Math.random() * PALETTE.length)] }); break
        case 2: ps.push({ x: rnd(0, W), y: -10, vx: rnd(-30, 60), vy: rnd(50, 110), life: 0, max: 7, size: rnd(7, 13), rot: rnd(0, 6), vr: rnd(-3, 3), c: Math.random() < 0.5 ? '#f9a8d4' : '#fbcfe8' }); break
        case 3: ps.push({ x: rnd(0, W), y: H + 10, vx: rnd(-25, 25), vy: -rnd(70, 190), life: 0, max: rnd(2, 4), size: rnd(2, 5), rot: 0, vr: 0, c: Math.random() < 0.5 ? '#fb923c' : '#fde047' }); break
        case 4: ps.push({ x: rnd(0, W), y: -10, vx: rnd(-20, 20), vy: rnd(40, 100), life: 0, max: 8, size: rnd(2, 5), rot: 0, vr: 0, c: '#e0f2fe' }); break
        case 5: ps.push({ x: rnd(0, W), y: H + 10, vx: rnd(-30, 30), vy: -rnd(60, 130), life: 0, max: 5, size: rnd(18, 34), rot: rnd(-0.4, 0.4), vr: 0, c: PALETTE[Math.floor(Math.random() * 6)], ch: Math.random() < 0.5 ? '♪' : '♫' }); break
        case 7: ps.push({ x: rnd(0, W), y: H + 10, vx: rnd(-15, 15), vy: -rnd(50, 140), life: 0, max: 6, size: rnd(6, 22), rot: 0, vr: 0, c: '#bae6fd' }); break
        case 8: { const a = rnd(0, Math.PI * 2); const sp = rnd(120, 420); ps.push({ x: W * 0.5, y: H * 0.5, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 0, max: rnd(1.2, 2.4), size: rnd(10, 26), rot: rnd(0, 6), vr: rnd(-4, 4), c: PALETTE[Math.floor(Math.random() * 3)], ch: '★' }); break }
        case 10: ps.push({ x: rnd(0, W), y: -10, vx: rnd(-50, 50), vy: rnd(60, 130), life: 0, max: 7, size: rnd(8, 14), rot: rnd(0, 6), vr: rnd(-4, 4), c: Math.random() < 0.5 ? '#4ade80' : '#a3e635' }); break
      }
    }
    let acc = 0
    const frame = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000)
      last = now
      ctx.clearRect(0, 0, W, H)
      if (kind === 11) {
        const el = now - born
        if (!burst && el >= REVEAL) { // 炸開：所有羽毛朝四面八方（偏上）飛出
          burst = true
          flash = 0.28
          for (const p of ps) { const a = Math.atan2(p.y - H * 0.6, p.x - W * 0.5) + (Math.random() - 0.5) * 1.2; const sp = 260 + Math.random() * 620; p.vx = Math.cos(a) * sp; p.vy = Math.sin(a) * sp - 260 - Math.random() * 260; p.vr = (Math.random() - 0.5) * 9; p.life = 0; p.max = 3.6 + Math.random() * 2 }
        }
        if (!burst) for (const p of ps) { p.rot += (Math.random() - 0.5) * 0.25; p.x += (Math.random() - 0.5) * 1.6; p.y += (Math.random() - 0.5) * 1.2 } // 堆裡的羽毛微微騷動
        else { for (const p of ps) { p.vx *= Math.pow(0.35, dt); p.vy = p.vy * Math.pow(0.35, dt) + 150 * dt } if (Math.random() < 0.5) ps.push({ x: Math.random() * W, y: -12, vx: (Math.random() - 0.5) * 50, vy: 70 + Math.random() * 110, life: 0, max: 7, size: 6 + Math.random() * 9, rot: Math.random() * 6, vr: (Math.random() - 0.5) * 3, c: '#0b0f1a' }) }
      }
      acc += dt
      const rate = kind === 8 ? 0.02 : kind === 0 ? 0.012 : 0.03
      while (acc > rate) { acc -= rate; if ([0, 2, 3, 4, 5, 7, 8, 10].includes(kind)) spawn() }
      if (kind === 1) { // 落雷
        boltT -= dt
        if (boltT <= 0) {
          boltT = rnd(0.25, 0.6)
          const x0 = rnd(W * 0.15, W * 0.85)
          bolt = [{ x: x0, y: 0 }]
          let y = 0
          let x = x0
          while (y < H * 0.85) { y += rnd(30, 70); x += rnd(-40, 40); bolt.push({ x, y }) }
          flash = 0.35
        }
      }
      if (kind === 6 && Math.random() < 0.5) { // 故障色條
        ctx.fillStyle = Math.random() < 0.5 ? 'rgba(34,211,238,0.35)' : 'rgba(244,114,182,0.35)'
        ctx.fillRect(rnd(0, W) - 120, rnd(0, H), rnd(80, 340), rnd(3, 16))
      }
      if (kind === 9) { // 集中線
        const cx = W * 0.5
        const cy = H * 0.5
        ctx.strokeStyle = 'rgba(255,255,255,0.22)'
        for (let i = 0; i < 46; i++) {
          const a = Math.random() * Math.PI * 2
          const r0 = rnd(Math.min(W, H) * 0.28, Math.min(W, H) * 0.5)
          ctx.lineWidth = rnd(1, 3)
          ctx.beginPath()
          ctx.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0)
          ctx.lineTo(cx + Math.cos(a) * (r0 + rnd(80, 360)), cy + Math.sin(a) * (r0 + rnd(80, 360)))
          ctx.stroke()
        }
      }
      for (let i = ps.length - 1; i >= 0; i--) {
        const p = ps[i]
        p.life += dt
        if (p.life > p.max || p.y > H + 30 || p.y < -40 || p.x < -40 || p.x > W + 40) { ps.splice(i, 1); continue }
        p.x += p.vx * dt + (kind === 2 || kind === 10 ? Math.sin(p.life * 3 + p.rot) * 30 * dt : 0)
        p.y += p.vy * dt
        p.rot += p.vr * dt
        ctx.save()
        ctx.translate(p.x, p.y)
        ctx.rotate(p.rot)
        ctx.globalAlpha = Math.max(0, Math.min(1, (p.max - p.life) / 0.8))
        ctx.fillStyle = p.c
        if (p.ch) { ctx.font = `${p.size}px sans-serif`; ctx.fillText(p.ch, 0, 0) }
        else if (kind === 0) ctx.fillRect(-p.size / 2, -p.size / 4, p.size, p.size / 2)
        else if (kind === 2 || kind === 10) { ctx.beginPath(); ctx.ellipse(0, 0, p.size, p.size / 2.2, 0, 0, Math.PI * 2); ctx.fill() }
        else if (kind === 11) { // 黑羽毛：細長的葉形＋淡紫色羽軸
          const L = p.size * 1.8
          ctx.beginPath(); ctx.moveTo(-L, 0); ctx.bezierCurveTo(-L * 0.4, -p.size * 0.7, L * 0.5, -p.size * 0.6, L, 0); ctx.bezierCurveTo(L * 0.5, p.size * 0.6, -L * 0.4, p.size * 0.7, -L, 0); ctx.fill()
          ctx.strokeStyle = 'rgba(167,139,250,0.55)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(-L, 0); ctx.lineTo(L, 0); ctx.stroke()
        }
        else if (kind === 7) { ctx.strokeStyle = p.c; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(0, 0, p.size, 0, Math.PI * 2); ctx.stroke() }
        else { ctx.shadowColor = p.c; ctx.shadowBlur = kind === 3 ? 12 : 0; ctx.beginPath(); ctx.arc(0, 0, p.size, 0, Math.PI * 2); ctx.fill() }
        ctx.restore()
      }
      if (bolt) {
        ctx.save()
        ctx.strokeStyle = '#fef08a'
        ctx.shadowColor = '#fde047'
        ctx.shadowBlur = 18
        ctx.lineWidth = 4
        ctx.beginPath()
        bolt.forEach((q, i) => (i ? ctx.lineTo(q.x, q.y) : ctx.moveTo(q.x, q.y)))
        ctx.stroke()
        ctx.restore()
        if (boltT < 0.2) bolt = null
      }
      if (flash > 0) { ctx.fillStyle = `rgba(255,255,255,${flash})`; ctx.fillRect(0, 0, W, H); flash = Math.max(0, flash - dt * 1.2) }
      raf = requestAnimationFrame(frame)
    }
    raf = requestAnimationFrame(frame)
    return () => { cancelAnimationFrame(raf); window.removeEventListener('resize', fit) }
  }, [kind, color])
  return <canvas ref={ref} className="pointer-events-none absolute inset-0 h-full w-full" />
}

/** 結算前的勝利／MVP 專屬過場：每個角色的（進場動作 × 背景特效 × 台詞）都不同 */
export function VictoryCutscene({ id, charId, name, color, label, stageColors, played, targetRef, onSettleStart, onLine, onSettled }: { id: FighterId; charId: CharacterId; name: string; color: string; label: string; stageColors?: { main: string; surface: string; edge: string }; played: boolean; targetRef?: React.RefObject<HTMLDivElement | null>; onSettleStart?: () => void; onLine?: (line: string) => void; onSettled: () => void }) {
  const style = cutsceneStyleOf(charId)
  const [line] = useState(() => style.lines[Math.floor(Math.random() * style.lines.length)]) // 每次結算從 3 句以上隨機抽一句（只抽一次，重繪不會換）
  // played＝這場結算已經播過過場（例如從統計頁切回來）：直接以頒獎台的最終狀態出現，不再重播
  const [settle, setSettle] = useState(played)
  // 3D 畫布（模型／著色器）第一次真的畫出畫面才開始計時：載入較慢的角色（例如剛編譯完著色器）不會在動畫還沒出現時就被計時器縮到頒獎台
  const [ready, setReady] = useState(played)
  useEffect(() => { onLine?.(line) }, [line])
  useEffect(() => { if (played) return; const t = window.setTimeout(() => setReady(true), 6000); return () => window.clearTimeout(t) }, [played])
  const [fxOn, setFxOn] = useState(!played)
  const doneRef = useRef(played)
  const rootRef = useRef<HTMLDivElement>(null)
  // 畫布尺寸固定（整個視窗），縮小時只用 transform（位移＋縮放，交給 GPU），並追蹤視窗縮放對齊右側玻璃舞台框
  const [view, setView] = useState(() => ({ W: window.innerWidth, H: window.innerHeight }))
  useEffect(() => {
    const sync = () => {
      const rr = rootRef.current?.getBoundingClientRect()
      setView({ W: rr?.width || window.innerWidth, H: rr?.height || window.innerHeight })
    }
    const raf = requestAnimationFrame(sync)
    window.addEventListener('resize', sync)
    return () => { cancelAnimationFrame(raf); window.removeEventListener('resize', sync) }
  }, [played, settle])
  const finalTransform = () => {
    const { W, H } = view
    const tr = targetRef?.current?.getBoundingClientRect()
    const rr = rootRef.current?.getBoundingClientRect()
    if (tr && tr.width > 40 && tr.height > 40) {
      const size = Math.min(tr.width * 0.96, tr.height * 0.88)
      const cx = (tr.left - (rr?.left ?? 0)) + tr.width / 2
      const cy = (tr.top - (rr?.top ?? 0)) + tr.height / 2
      const s = size / H
      return `translate(${cx - (W / 2) * s}px, ${cy - (H / 2) * s}px) scale(${s})`
    }
    const size = W >= 640 ? 448 : 320 // 後備位置：right-[2%] bottom-8 top-4
    const bx = W - W * 0.02 - size
    const by = 16 + (H - 48 - size) / 2
    const s = size / H
    return `translate(${bx + size / 2 - (W / 2) * s}px, ${by + size / 2 - (H / 2) * s}px) scale(${s})`
  }
  const finish = () => {
    if (doneRef.current) return
    doneRef.current = true
    setSettle(true) // 縮到頒獎台的位置、背景淡出；這個 3D 畫布就直接當頒獎台，不再另外建一個
    onSettleStart?.()
    window.setTimeout(() => { setFxOn(false); onSettled() }, SETTLE_MS + 30)
  }
  useEffect(() => {
    if (played || !ready) return
    sfx('ultReady')
    const born = performance.now()
    const timer = window.setTimeout(finish, SETTLE_AT_MS)
    // 只有「刻意的按鍵」才算跳過：Enter／Space／Esc，或手把 A／Start「重新按下」；而且前 1.5 秒不理（打到最後一擊還在狂按攻擊鍵時，不能被誤判成跳過）
    const skip = () => { if (performance.now() - born > 1500) finish() }
    const held = new Map<number, boolean>()
    let raf = 0
    const pad = () => {
      for (const g of navigator.getGamepads?.() ?? []) {
        if (!g) continue
        const now = !!(g.buttons[0]?.pressed || g.buttons[9]?.pressed)
        const was = held.get(g.index)
        held.set(g.index, now)
        if (was === false && now) skip() // 一開始就按著的不算；必須放開後再按下
      }
      raf = requestAnimationFrame(pad)
    }
    raf = requestAnimationFrame(pad)
    const onKey = (e: KeyboardEvent) => { if (!e.repeat && (e.code === 'Enter' || e.code === 'Space' || e.code === 'Escape')) skip() }
    window.addEventListener('keydown', onKey)
    return () => { window.clearTimeout(timer); cancelAnimationFrame(raf); window.removeEventListener('keydown', onKey) }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready])
  const ease = `${SETTLE_MS}ms cubic-bezier(.4,0,.2,1)`
  return (
    <div ref={rootRef} className="pointer-events-none absolute inset-0 select-none overflow-hidden text-white">
      {!settle && (
        <div className="pointer-events-auto absolute inset-0 z-40" onClick={() => finish()} />
      )}
      {/* 背景與特效：縮小階段平滑淡出，同時讓結算卡片滑入接軌 */}
      <div
        className="pointer-events-none absolute inset-0 z-[15]"
        style={{ transition: `opacity ${ease}`, opacity: settle ? 0 : 1, background: `radial-gradient(ellipse at 50% 48%, ${color}38 0%, rgba(2,6,23,0.92) 72%)` }}
      >
        {fxOn && ready && <FxLayer kind={style.fx} color={color} />}
      </div>
      {/* 角色＋台座：直接定位在右側玻璃展台內側上方（z-25），收尾時平順縮進結算展台框 */}
      <div
        className="pointer-events-none absolute left-0 top-0 z-[25]"
        style={{ width: view.W, height: view.H, transformOrigin: '0 0', willChange: 'transform', transition: played ? 'none' : `transform ${ease}`, transform: settle ? finalTransform() : 'none' }}
      >
        <Canvas camera={{ position: [0, 1.05, 4.75], fov: 40 }} gl={{ alpha: true, antialias: true }}>
          <ambientLight intensity={0.95} />
          <directionalLight position={[3, 6, 4]} intensity={1.7} color="#fffbeb" />
          <pointLight position={[-3, 2, 2]} intensity={1.2} color={color} />
          <Actor id={id} charId={charId} motion={style.motion} color={color} stageColors={stageColors} instant={played} onFirstFrame={() => setReady(true)} />
        </Canvas>
      </div>
      {/* 座村：前景的羽毛（蓋在角色前面，炸開時才露出他） */}
      {style.fx === 11 && (
        <div className="pointer-events-none absolute inset-0 z-[26]" style={{ transition: `opacity ${ease}`, opacity: settle ? 0 : 1 }}>
          {fxOn && ready && <FxLayer kind={11} color={color} front />}
        </div>
      )}
      {/* 標題與台詞（選角／選地圖同款黑曜石玻璃卡片風格；收尾淡出並由結算主卡無縫接續） */}
      {!played && ready && (
        <div className="pointer-events-none absolute inset-x-0 bottom-0 z-[38] pb-7 pt-16" style={{ transition: 'opacity 360ms ease-out', opacity: settle ? 0 : 1, background: 'linear-gradient(to top, rgba(0,0,0,0.92) 0%, rgba(0,0,0,0.55) 65%, transparent 100%)' }}>
          <div className="mx-auto flex w-full flex-col items-center px-4 text-center">
            <span className="animate-[vcUp_0.5s_ease-out_both] rounded-full border border-yellow-300/60 bg-black/70 px-3.5 py-0.5 text-xs font-black tracking-[0.28em] text-yellow-300 uppercase backdrop-blur-sm">
              {label} // VICTORY
            </span>
            <div className="mt-1 animate-[vcUp_0.6s_ease-out_0.15s_both] text-4xl font-black italic tracking-tight text-white drop-shadow-[0_4px_12px_rgba(0,0,0,0.95)] sm:text-6xl">
              {name}
            </div>
            <div
              className="mt-2.5 animate-[vcUp_0.6s_ease-out_1.2s_both] inline-block whitespace-nowrap rounded-xl border border-white/15 bg-black/55 px-5 py-2 font-bold text-white/95 backdrop-blur-md shadow-xl"
              style={{ fontSize: `min(1.45rem, calc(88vw / ${Math.max(8, line.length + 3)}))` }}
            >
              「{line}」
            </div>
          </div>
        </div>
      )}
      <style>{`@keyframes vcUp{from{opacity:0;transform:translateY(18px)}to{opacity:1;transform:none}}`}</style>
    </div>
  )
}
