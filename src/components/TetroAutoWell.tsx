import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'

/** 背景自動玩的俄羅斯方塊井：10×20，AI 挑「洞最少、堆最低、最平整」的落點，會旋轉、平移、落下、消行，滿了就重開 */
const W = 10
const H = 20
const COLORS: Record<string, string> = { I: '#00f0f0', O: '#f0f000', T: '#b84dff', S: '#00e850', Z: '#ff3040', J: '#3080ff', L: '#ff9000' }
const BASE: Record<string, [number, number][]> = {
  I: [[0, 0], [1, 0], [2, 0], [3, 0]],
  O: [[0, 0], [1, 0], [0, 1], [1, 1]],
  T: [[0, 0], [1, 0], [2, 0], [1, 1]],
  S: [[1, 0], [2, 0], [0, 1], [1, 1]],
  Z: [[0, 0], [1, 0], [1, 1], [2, 1]],
  J: [[0, 0], [0, 1], [1, 1], [2, 1]],
  L: [[2, 0], [0, 1], [1, 1], [2, 1]],
}
const KINDS = Object.keys(BASE)

function rotations(kind: string): [number, number][][] {
  const out: [number, number][][] = []
  let cur = BASE[kind]
  for (let r = 0; r < 4; r++) {
    const mx = Math.min(...cur.map(([x]) => x)); const my = Math.min(...cur.map(([, y]) => y))
    const norm = cur.map(([x, y]) => [x - mx, y - my] as [number, number])
    const key = JSON.stringify([...norm].sort())
    if (!out.some((o) => JSON.stringify([...o].sort()) === key)) out.push(norm)
    cur = norm.map(([x, y]) => [-y, x] as [number, number])
  }
  return out
}
const ROTS: Record<string, [number, number][][]> = Object.fromEntries(KINDS.map((k) => [k, rotations(k)]))

type Grid = (string | null)[][] // [row 0 = 頂][col]

function fits(g: Grid, cells: [number, number][], ox: number, oy: number) {
  return cells.every(([x, y]) => { const cx = ox + x; const cy = oy + y; return cx >= 0 && cx < W && cy < H && (cy < 0 || !g[cy][cx]) })
}

function score(g: Grid, cells: [number, number][], ox: number, oy: number) {
  const t = g.map((r) => r.slice())
  for (const [x, y] of cells) if (oy + y >= 0) t[oy + y][ox + x] = 'x'
  let lines = 0
  const kept = t.filter((r) => { const full = r.every(Boolean); if (full) lines++; return !full })
  while (kept.length < H) kept.unshift(new Array(W).fill(null))
  const heights: number[] = []
  let holes = 0
  for (let c = 0; c < W; c++) {
    let r = 0
    while (r < H && !kept[r][c]) r++
    heights.push(H - r)
    for (let k = r + 1; k < H; k++) if (!kept[k][c]) holes++
  }
  let bump = 0
  for (let c = 0; c < W - 1; c++) bump += Math.abs(heights[c] - heights[c + 1])
  const agg = heights.reduce((a, b) => a + b, 0)
  return -0.51 * agg + 0.76 * lines - 0.36 * holes * 3 - 0.18 * bump
}

function plan(g: Grid, kind: string) {
  let best = { s: -1e9, rot: 0, x: 0 }
  ROTS[kind].forEach((cells, rot) => {
    const w = Math.max(...cells.map(([x]) => x)) + 1
    for (let x = 0; x + w <= W; x++) {
      let y = -2
      if (!fits(g, cells, x, y)) continue
      while (fits(g, cells, x, y + 1)) y++
      const s = score(g, cells, x, y) + Math.random() * 0.05
      if (s > best.s) best = { s, rot, x }
    }
  })
  return best
}

interface Sim {
  grid: Grid
  kind: string
  rot: number
  x: number
  y: number
  tx: number
  trot: number
  acc: number
  flash: number
  bag: string[]
}
function newGrid(): Grid { return Array.from({ length: H }, () => new Array(W).fill(null)) }
function pull(s: Sim) {
  if (s.bag.length === 0) { s.bag = [...KINDS]; for (let i = 6; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [s.bag[i], s.bag[j]] = [s.bag[j], s.bag[i]] } }
  return s.bag.pop()!
}
function spawn(s: Sim) {
  s.kind = pull(s)
  s.rot = 0
  const cells = ROTS[s.kind][0]
  s.x = Math.floor((W - (Math.max(...cells.map(([x]) => x)) + 1)) / 2)
  s.y = -1
  const p = plan(s.grid, s.kind)
  s.tx = p.x; s.trot = p.rot
  if (!fits(s.grid, cells, s.x, s.y)) { s.grid = newGrid(); s.flash = 1 }
}

export function TetroAutoWell({ position, cell = 0.62, seed = 0 }: { position: [number, number, number]; cell?: number; seed?: number }) {
  const mesh = useRef<THREE.InstancedMesh>(null)
  const sim = useMemo<Sim>(() => {
    const s: Sim = { grid: newGrid(), kind: 'T', rot: 0, x: 3, y: -1, tx: 3, trot: 0, acc: 0, flash: 0, bag: [] }
    // 先預熱幾顆，開場就有一小堆
    for (let i = 0; i < 6 + seed * 4; i++) {
      spawn(s)
      const cells = ROTS[s.kind][s.trot]
      let y = -2
      while (fits(s.grid, cells, s.tx, y + 1)) y++
      for (const [x, yy] of cells) if (y + yy >= 0) s.grid[y + yy][s.tx + x] = COLORS[s.kind]
    }
    spawn(s)
    return s
  }, [seed])
  const color = useMemo(() => new THREE.Color(), [])
  const m4 = useMemo(() => new THREE.Matrix4(), [])
  const acc = useRef(0)

  const draw = () => {
    const im = mesh.current
    if (!im) return
    const view: (string | null)[][] = sim.grid.map((r) => r.slice())
    const cells = ROTS[sim.kind][sim.rot % ROTS[sim.kind].length]
    for (const [x, y] of cells) { const cy = sim.y + y; const cx = sim.x + x; if (cy >= 0 && cy < H && cx >= 0 && cx < W) view[cy][cx] = COLORS[sim.kind] }
    let i = 0
    for (let r = 0; r < H; r++) {
      for (let c = 0; c < W; c++) {
        const col = view[r][c]
        m4.makeScale(col ? 1 : 0, col ? 1 : 0, col ? 1 : 0)
        m4.setPosition((c - (W - 1) / 2) * cell, (H - 1 - r) * cell, 0)
        im.setMatrixAt(i, m4)
        if (col) { color.set(col); im.setColorAt(i, color) }
        i++
      }
    }
    im.instanceMatrix.needsUpdate = true
    if (im.instanceColor) im.instanceColor.needsUpdate = true
  }
  useEffect(() => { draw() }, []) // eslint-disable-line react-hooks/exhaustive-deps

  useFrame((_, dt) => {
    acc.current += Math.min(dt, 0.1)
    const STEP = 0.09
    let changed = false
    while (acc.current >= STEP) {
      acc.current -= STEP
      changed = true
      const rots = ROTS[sim.kind]
      if (sim.rot !== sim.trot && fits(sim.grid, rots[sim.trot], sim.x, sim.y)) sim.rot = sim.trot
      if (sim.x !== sim.tx) {
        const nx = sim.x + Math.sign(sim.tx - sim.x)
        if (fits(sim.grid, rots[sim.rot], nx, sim.y)) sim.x = nx
      }
      if (fits(sim.grid, rots[sim.rot], sim.x, sim.y + 1)) sim.y++
      else {
        for (const [x, y] of rots[sim.rot]) if (sim.y + y >= 0) sim.grid[sim.y + y][sim.x + x] = COLORS[sim.kind]
        const kept = sim.grid.filter((r) => !r.every(Boolean))
        while (kept.length < H) kept.unshift(new Array(W).fill(null))
        sim.grid = kept
        spawn(sim)
      }
    }
    if (changed) draw()
  })

  const bw = W * cell
  const bh = H * cell
  return (
    <group position={position}>
      {/* 井道底板與邊框 */}
      <mesh position={[0, bh / 2 - cell / 2, -cell]}>
        <planeGeometry args={[bw + cell * 0.4, bh + cell * 0.4]} />
        <meshBasicMaterial color="#050b18" transparent opacity={0.72} />
      </mesh>
      {[-1, 1].map((s) => (
        <mesh key={s} position={[s * (bw / 2 + cell * 0.15), bh / 2 - cell / 2, -cell * 0.9]}>
          <boxGeometry args={[cell * 0.2, bh + cell * 0.4, cell * 0.3]} />
          <meshBasicMaterial color="#00f0f0" />
        </mesh>
      ))}
      <mesh position={[0, -cell * 0.65, -cell * 0.9]}>
        <boxGeometry args={[bw + cell * 0.5, cell * 0.2, cell * 0.3]} />
        <meshBasicMaterial color="#00f0f0" />
      </mesh>
      <instancedMesh ref={mesh} args={[undefined, undefined, W * H]} frustumCulled={false}>
        <boxGeometry args={[cell * 0.92, cell * 0.92, cell * 0.92]} />
        <meshBasicMaterial />
      </instancedMesh>
    </group>
  )
}
