import { useFrame } from '@react-three/fiber'
import { useMemo, useRef, type ReactNode } from 'react'
import * as THREE from 'three'
import { ultScene } from '../game/ultScene'
import { MalevolentShrine3D } from './MalevolentShrine3D'
import { RaloudWheel3D } from './RaloudWheel3D'

/**
 * 角色專屬的大招「主角造型」：在舞台後方出現的巨大 3D 演出（只在放大招的角色對應的造型顯示）。
 * 17 種造型，每位角色對應其中一種，並使用自己的主色（RECIPE_OF）。
 * 顏色角色：main = 角色主色、accent = 主色提亮、dark = 主色壓暗、white = 白；沒有標記的物件是固定色。
 */
type Role = 'main' | 'accent' | 'dark' | 'white' | 'rainbow'
interface PieceProps {
  recipe: string
  children: ReactNode
  position?: [number, number, number]
  update?: (g: THREE.Group, t: number, fade: number, age: number) => void
}

const tmp = new THREE.Color()
const WHITE = new THREE.Color('#ffffff')

const easeOutBackUlt = (u: number) => {
  const c1 = 1.70158
  const c3 = c1 + 1
  return 1 + c3 * Math.pow(u - 1, 3) + c1 * Math.pow(u - 1, 2)
}

function Piece({ recipe, children, position = [0, 8, -16], update }: PieceProps) {
  const g = useRef<THREE.Group>(null)
  const meshes = useRef<THREE.Mesh[]>([])
  const paintedFor = useRef<unknown>(null)
  useFrame((state) => {
    if (!g.current) return
    const sc = ultScene
    const now = performance.now()
    const on = !!sc && recipeOf(sc.charId) === recipe && now < sc.startedAt + sc.durationMs
    g.current.visible = on
    if (!on || !sc) { paintedFor.current = null; return }
    const age = now - sc.startedAt
    const fade = Math.max(0, Math.min(1, age / 240, (sc.durationMs - age) / 420))
    const slam = age < 360 ? Math.max(0.05, easeOutBackUlt(age / 360)) : 1
    const exit = Math.max(0, Math.min(1, (sc.durationMs - age) / 420))
    g.current.scale.setScalar(slam * exit)
    if (paintedFor.current !== sc) {
      paintedFor.current = sc
      meshes.current = []
      g.current.traverse((o) => { if ((o as THREE.Mesh).isMesh && o.userData.role) meshes.current.push(o as THREE.Mesh) })
    }
    const t = state.clock.elapsedTime
    for (const m of meshes.current) {
      const role = m.userData.role as Role
      const mat = m.material as THREE.MeshBasicMaterial
      if (role === 'rainbow' || (role === 'main' && sc.charId === 'mario')) mat.color.setHSL((t * 0.8) % 1, 1, 0.58)
      else if (role === 'main') mat.color.set(sc.color)
      else if (role === 'accent') mat.color.set(sc.color).lerp(WHITE, 0.55)
      else if (role === 'dark') mat.color.set(sc.color).multiplyScalar(0.22)
      else if (role === 'white') mat.color.set('#ffffff')
      mat.opacity = Math.min(mat.opacity, 1)
    }
    update?.(g.current, t, fade, age)
    void tmp
  })
  return <group ref={g} position={position} visible={false}>{children}</group>
}

const mb = (role: Role, opacity = 0.9) => <meshBasicMaterial transparent opacity={opacity} depthWrite={false} fog={false} side={THREE.DoubleSide} />
// 帶角色標記的 mesh 簡寫
function M({ role, op = 0.9, geo, ...rest }: { role: Role; op?: number; geo: ReactNode } & JSX.IntrinsicElements['mesh']) {
  return <mesh userData={{ role }} {...rest}>{geo}{mb(role, op)}</mesh>
}

// ---------------------------------------------------------------- 17 種造型

/** 黑洞：領域展開（五條悟…） */
function BlackHole() {
  return (
    <Piece recipe="blackhole" update={(g, t) => { g.children.forEach((c, i) => { if (i >= 1 && i <= 3) c.rotation.set(t * (0.5 + i * 0.3), t * 0.4 * (i % 2 ? 1 : -1), t * 0.7) }); g.children[4]?.scale.setScalar(1 + 0.12 * Math.sin(t * 8)) }}>
      <M role="dark" op={0.95} geo={<sphereGeometry args={[9, 28, 20]} />} />
      {[11, 13.5, 16].map((r, i) => <M key={i} role={i === 1 ? 'accent' : 'white'} op={0.8} geo={<torusGeometry args={[r, 0.14, 8, 90]} />} />)}
      <M role="main" op={0.95} geo={<sphereGeometry args={[3.2, 20, 16]} />} />
      <M role="white" op={1} geo={<sphereGeometry args={[1.6, 16, 12]} />} />
    </Piece>
  )
}

/** 能量球：波動拳、氣功類 */
function Orb() {
  return (
    <Piece recipe="orb" position={[0, 6.5, -12]} update={(g, t) => { g.children.forEach((c, i) => { if (i >= 1 && i <= 3) c.rotation.set(t * (1 + i * 0.6), t * 0.8, t * 1.3) }); g.children[0].scale.setScalar(1 + 0.1 * Math.sin(t * 14)) }}>
      <M role="main" op={0.85} geo={<sphereGeometry args={[4.5, 24, 18]} />} />
      {[6, 7.4, 8.8].map((r, i) => <M key={i} role={i === 1 ? 'white' : 'accent'} op={0.8} geo={<torusGeometry args={[r, 0.2, 8, 60]} />} />)}
      <M role="accent" op={0.5} position={[-14, 0, 0]} rotation={[0, 0, Math.PI / 2]} geo={<cylinderGeometry args={[3.2, 0.4, 24, 16, 1, true]} />} />
      <M role="white" op={1} geo={<sphereGeometry args={[2.4, 16, 12]} />} />
    </Piece>
  )
}

function starShape(outer: number, inner: number) {
  const sh = new THREE.Shape()
  for (let i = 0; i < 10; i++) {
    const r = i % 2 ? inner : outer
    const a = (i / 10) * Math.PI * 2 + Math.PI / 2
    const x = Math.cos(a) * r, y = Math.sin(a) * r
    if (i === 0) sh.moveTo(x, y)
    else sh.lineTo(x, y)
  }
  sh.closePath()
  return sh
}
const STAR = new THREE.ExtrudeGeometry(starShape(8, 3.6), { depth: 2.4, bevelEnabled: false })

/** 巨大旋轉星星：馬力歐（彩虹） */
function Star() {
  return (
    <Piece recipe="star" position={[0, 9, -15]} update={(g, t) => { g.rotation.y = t * 1.6; g.rotation.z = Math.sin(t * 2) * 0.12 }}>
      <M role="main" op={0.92} geo={<primitive object={STAR} attach="geometry" />} position={[0, 0, -1.2]} />
    </Piece>
  )
}

/** 巨大張嘴咬合的圓：吃豆人 */
function Chomp() {
  const mouth = useRef<THREE.Mesh>(null)
  return (
    <Piece recipe="chomp" position={[0, 8, -15]} update={(_g, t) => {
      const open = 0.15 + 0.5 * Math.abs(Math.sin(t * 6))
      const mesh = mouth.current
      if (mesh) { mesh.geometry.dispose(); mesh.geometry = new THREE.CircleGeometry(8, 40, open, Math.PI * 2 - open * 2) }
    }}>
      <mesh ref={mouth} userData={{ role: 'main' }}><circleGeometry args={[8, 40, 0.3, Math.PI * 2 - 0.6]} />{mb('main', 0.95)}</mesh>
      <mesh position={[1.5, 3.8, 0.1]}><circleGeometry args={[0.8, 16]} /><meshBasicMaterial color="#111827" fog={false} /></mesh>
      {[0, 1, 2, 3, 4].map((i) => <M key={i} role="accent" op={0.95} position={[11 + i * 3, 0, 0]} geo={<circleGeometry args={[0.55, 12]} />} />)}
    </Piece>
  )
}

/** 血紅圓盤＋放射斬線：領域（宿儺等） */
function Shrine() {
  return (
    <Piece recipe="shrine" update={(g, t) => { g.children.forEach((c, i) => { if (i >= 1 && i <= 3) c.rotation.z = t * (0.35 + i * 0.2) * (i % 2 ? -1 : 1) }) }}>
      <M role="dark" op={0.92} geo={<circleGeometry args={[10, 40]} />} />
      {[8, 11, 14].map((r, i) => <M key={i} role={i === 1 ? 'white' : 'main'} op={0.85} geo={<torusGeometry args={[r, 0.16, 8, 90]} />} />)}
      {Array.from({ length: 12 }, (_, i) => <M key={`s${i}`} role="accent" op={0.7} rotation={[0, 0, (i / 12) * Math.PI * 2]} position={[0, 0, 0.1]} geo={<planeGeometry args={[24, 0.12]} />} />)}
    </Piece>
  )
}

/** 宿儺專屬・實體 3D 伏魔御廚子自舞台後方升起，並搭配領域血紅法陣旋轉 */
function MalevolentShrinePiece() {
  return (
    <Piece
      recipe="malevolentShrine"
      position={[0, 0.35, -14.5]}
      update={(g, t, _f, age) => {
        const rise = Math.min(1, age / 520)
        const ease = 1 - Math.pow(1 - rise, 3)
        g.position.y = -4.2 + ease * 4.55
        const ring = g.children[1]
        if (ring) ring.rotation.z = t * 0.45
      }}
    >
      <MalevolentShrine3D scale={2.15} />
      <group position={[0, 4.6, -2.4]}>
        <M role="main" op={0.72} geo={<torusGeometry args={[11, 0.18, 8, 72]} />} />
        <M role="accent" op={0.62} rotation={[0, 0, 0.42]} geo={<planeGeometry args={[24, 0.16]} />} />
        <M role="accent" op={0.62} rotation={[0, 0, -0.42]} geo={<planeGeometry args={[24, 0.16]} />} />
      </group>
    </Piece>
  )
}

/** 巨劍從天而降＋多道高對比十字星芒斬線：劍士（Final Smash Omnislash 風格） */
function Blade() {
  return (
    <Piece recipe="blade" position={[0, 8, -14]} update={(g, t, _f, age) => {
      const drop = Math.min(1, age / 650)
      g.children[0].position.y = 26 * (1 - drop * drop) // 巨劍落下
      for (let i = 3; i < g.children.length; i++) {
        g.children[i].visible = Math.sin(t * 16 + i * 1.4) > -0.15
      }
    }}>
      <group>
        <M role="accent" op={0.95} geo={<boxGeometry args={[2.4, 22, 0.5]} />} position={[0, 4, 0]} />
        <M role="main" op={0.95} geo={<boxGeometry args={[7, 0.9, 0.9]} />} position={[0, -7.5, 0]} />
        <M role="dark" op={0.95} geo={<boxGeometry args={[1, 5, 1]} />} position={[0, -10.5, 0]} />
      </group>
      <group />
      <group />
      <M role="white" op={0.85} rotation={[0, 0, Math.PI / 4]} geo={<planeGeometry args={[36, 0.42]} />} />
      <M role="white" op={0.85} rotation={[0, 0, -Math.PI / 4]} geo={<planeGeometry args={[36, 0.42]} />} />
      <M role="accent" op={0.8} position={[-2, 1.5, 0.2]} rotation={[0, 0, Math.PI / 7]} geo={<planeGeometry args={[34, 0.28]} />} />
      <M role="main" op={0.82} position={[2, -1.5, 0.2]} rotation={[0, 0, -Math.PI / 6]} geo={<planeGeometry args={[34, 0.28]} />} />
    </Piece>
  )
}

/** 巨大拳頭轟過來：格鬥／力量系 */
function Fist() {
  return (
    <Piece recipe="fist" position={[0, 7, -14]} update={(g, t, _f, age) => {
      const k = Math.min(1, age / 520)
      g.position.z = -34 + 20 * (1 - Math.pow(1 - k, 3)) + Math.sin(t * 40) * 0.12 * (k >= 1 ? 1 : 0)
      g.rotation.z = -0.15
    }}>
      <M role="main" op={0.95} geo={<boxGeometry args={[7, 6, 6]} />} />
      {[-2.4, -0.8, 0.8, 2.4].map((x, i) => <M key={i} role="accent" op={0.95} position={[x, 3.6, 0.4]} geo={<boxGeometry args={[1.5, 2.4, 2.6]} />} />)}
      <M role="accent" op={0.95} position={[3.2, 0, 0]} geo={<boxGeometry args={[2, 2.2, 3]} />} />
      <M role="dark" op={0.95} position={[0, -6.5, 0]} geo={<cylinderGeometry args={[2.6, 3, 7, 14]} />} />
    </Piece>
  )
}

/** 橫貫畫面的巨大光束砲：槍砲／機甲（附 4 道脈動電漿螺線光環） */
function Cannon() {
  return (
    <Piece recipe="cannon" position={[0, 6, -12]} update={(g, t) => {
      const s = 1 + 0.14 * Math.sin(t * 32)
      g.children[0].scale.set(1, s, s)
      for (let i = 2; i < g.children.length; i++) {
        g.children[i].rotation.z = t * (1.8 + i * 0.4) * (i % 2 ? 1 : -1)
        g.children[i].scale.setScalar(1 + 0.08 * Math.sin(t * 18 + i))
      }
    }}>
      <M role="main" op={0.74} rotation={[0, 0, Math.PI / 2]} geo={<cylinderGeometry args={[3.6, 3.6, 74, 20, 1, true]} />} />
      <M role="white" op={0.96} rotation={[0, 0, Math.PI / 2]} geo={<cylinderGeometry args={[1.65, 1.65, 74, 16, 1, true]} />} />
      {[-24, -10, 4, 18].map((rx, idx) => (
        <M key={idx} role={idx % 2 === 0 ? 'accent' : 'white'} op={0.82} position={[rx, 0, 0]} rotation={[0, Math.PI / 2, 0]} geo={<torusGeometry args={[5.2 + (idx % 2) * 1.8, 0.28, 8, 40]} />} />
      ))}
    </Piece>
  )
}

/** 巨大隕石帶著尾焰衝下：太空／星系 */
function Meteor() {
  return (
    <Piece recipe="meteor" position={[0, 8, -14]} update={(g, t, _f, age) => {
      const k = Math.min(1, age / 900)
      g.position.set(-26 + 26 * k, 28 - 20 * k, -14)
      g.children[0].rotation.set(t, t * 0.7, 0)
    }}>
      <M role="main" op={0.95} geo={<icosahedronGeometry args={[5.5, 1]} />} />
      <M role="accent" op={0.6} position={[-9, 8, 0]} rotation={[0, 0, Math.atan2(8, -9) - Math.PI / 2 + Math.PI]} geo={<coneGeometry args={[4.5, 20, 16, 1, true]} />} />
      <M role="white" op={0.9} geo={<icosahedronGeometry args={[3, 0]} />} />
    </Piece>
  )
}

/** 巨大炸彈（引信閃爍）：炸彈系 */
function Bomb() {
  return (
    <Piece recipe="bomb" position={[0, 7, -14]} update={(g, t) => { const s = 1 + 0.07 * Math.sin(t * 18); g.children[0].scale.setScalar(s); g.children[3].visible = Math.sin(t * 22) > 0 }}>
      <M role="dark" op={0.98} geo={<sphereGeometry args={[7, 24, 18]} />} />
      <M role="main" op={0.9} position={[0, 7.8, 0]} geo={<cylinderGeometry args={[1.6, 2.2, 2, 12]} />} />
      <M role="accent" op={0.9} position={[2.4, 10.6, 0]} rotation={[0, 0, -0.6]} geo={<cylinderGeometry args={[0.2, 0.2, 4, 6]} />} />
      <M role="white" op={1} position={[4.4, 12.2, 0]} geo={<icosahedronGeometry args={[1.1, 0]} />} />
      <M role="accent" op={0.6} position={[-2.4, 2.8, 5.6]} geo={<sphereGeometry args={[1.8, 12, 10]} />} />
    </Piece>
  )
}

/** 巨大俄羅斯方塊：方塊類 */
function Blocks() {
  const cells: [number, number][] = [[-3, 0], [0, 0], [3, 0], [0, 3]] // T 形
  return (
    <Piece recipe="blocks" position={[0, 8, -15]} update={(g, t) => { g.rotation.z = Math.sin(t * 1.5) * 0.3; g.rotation.y = t * 0.8 }}>
      {cells.map(([x, y], i) => <M key={i} role={i % 2 ? 'accent' : 'main'} op={0.92} position={[x, y, 0]} geo={<boxGeometry args={[2.8, 2.8, 2.8]} />} />)}
      {[[-9, -6], [9, -4], [-8, 7], [10, 6]].map(([x, y], i) => <M key={`b${i}`} role="main" op={0.7} position={[x, y, -2]} geo={<boxGeometry args={[2, 2, 2]} />} />)}
    </Piece>
  )
}

/** 蜿蜒的巨龍：龍／蛇 */
function Dragon() {
  const N = 20
  const idx = useMemo(() => Array.from({ length: N }, (_, i) => i), [])
  return (
    <Piece recipe="dragon" position={[0, 8, -15]} update={(g, t) => {
      for (let i = 0; i < N; i++) {
        const c = g.children[i]
        const p = i * 0.55 - t * 2
        c.position.set((i - N / 2) * 2.2, Math.sin(p) * 3.4, Math.cos(p * 0.8) * 1.2)
        c.scale.setScalar(i === N - 1 ? 1 : 0.4 + (i / N) * 0.9)
      }
    }}>
      {idx.map((i) => <M key={i} role={i === N - 1 ? 'accent' : i % 2 ? 'main' : 'dark'} op={0.92} geo={<sphereGeometry args={[i === N - 1 ? 2.4 : 1.8, 14, 10]} />} />)}
    </Piece>
  )
}

/** 舞台聚光燈＋光圈：偶像／表演 */
function Spotlights() {
  return (
    <Piece recipe="spotlights" position={[0, 0, -12]} update={(g, t) => { g.children.forEach((c, i) => { if (i < 5) c.rotation.z = Math.sin(t * 1.4 + i * 1.3) * 0.5 }) }}>
      {[-16, -8, 0, 8, 16].map((x, i) => (
        <group key={i} position={[x, 22, 0]}>
          <M role={i % 2 ? 'accent' : 'main'} op={0.35} position={[0, -12, 0]} geo={<cylinderGeometry args={[0.3, 4.2, 24, 20, 1, true]} />} />
        </group>
      ))}
      <M role="accent" op={0.7} rotation={[Math.PI / 2, 0, 0]} position={[0, 0.5, 0]} geo={<torusGeometry args={[13, 0.3, 8, 80]} />} />
    </Piece>
  )
}

/** 冰晶：冰系 */
function Ice() {
  return (
    <Piece recipe="ice" position={[0, 8, -14]} update={(g, t) => { g.rotation.y = t * 0.7; g.children.forEach((c, i) => { if (i > 0) c.rotation.set(t * 0.9 + i, t * 0.6, 0) }) }}>
      <M role="main" op={0.75} geo={<octahedronGeometry args={[7, 0]} />} />
      {Array.from({ length: 6 }, (_, i) => {
        const a = (i / 6) * Math.PI * 2
        return <M key={i} role="accent" op={0.8} position={[Math.cos(a) * 11, Math.sin(a) * 6, 0]} geo={<octahedronGeometry args={[2.4, 0]} />} />
      })}
    </Piece>
  )
}

/** 火柱：火焰系 */
function Fire() {
  return (
    <Piece recipe="fire" position={[0, 2, -12]} update={(g, t) => { g.children.forEach((c, i) => { if (i < 3) c.scale.set(1, 1 + 0.18 * Math.sin(t * 9 + i * 2), 1) }) }}>
      <M role="main" op={0.7} position={[0, 7, 0]} geo={<coneGeometry args={[7, 17, 20, 1, true]} />} />
      <M role="accent" op={0.75} position={[0, 6, 0]} geo={<coneGeometry args={[4.6, 13, 18, 1, true]} />} />
      <M role="white" op={0.85} position={[0, 4.5, 0]} geo={<coneGeometry args={[2.4, 9, 14, 1, true]} />} />
      <M role="main" op={0.6} rotation={[Math.PI / 2, 0, 0]} geo={<torusGeometry args={[9, 0.4, 8, 60]} />} />
    </Piece>
  )
}

/** 巨大雙翼拍動：鳥／天使 */
function Wings() {
  const feathers = Array.from({ length: 7 }, (_, i) => i)
  return (
    <Piece recipe="wings" position={[0, 8, -14]} update={(g, t) => { const f = Math.sin(t * 4) * 0.28; g.children[0].rotation.z = -f; g.children[1].rotation.z = f }}>
      {[1, -1].map((s) => (
        <group key={s} scale={[s, 1, 1]}>
          {feathers.map((i) => (
            <group key={i} rotation={[0, 0, -0.25 - i * 0.2]}>
              <M role={i % 2 ? 'main' : 'accent'} op={0.88} position={[0, 7 + i * 0.4, 0]} geo={<coneGeometry args={[1.5, 14 - i * 0.8, 6]} />} />
            </group>
          ))}
        </group>
      ))}
      <M role="white" op={1} geo={<sphereGeometry args={[2.4, 14, 12]} />} />
    </Piece>
  )
}

/** 飛舞的大紙牌：卡牌 */
function Cards() {
  return (
    <Piece recipe="cards" position={[0, 8, -14]} update={(g, t) => { g.children.forEach((c, i) => { c.rotation.set(t * 0.6 + i, t * (0.8 + i * 0.1), (i - 3) * 0.3); c.position.set((i - 3) * 5, Math.sin(t * 1.5 + i) * 3, 0) }) }}>
      {Array.from({ length: 7 }, (_, i) => <M key={i} role={i % 3 === 0 ? 'white' : i % 3 === 1 ? 'main' : 'accent'} op={0.9} geo={<planeGeometry args={[4.2, 6]} />} />)}
    </Piece>
  )
}

/** 閃電：雷系（動態跳躍劈落的 3D 鋸齒電弧） */
function Lightning() {
  return (
    <Piece recipe="lightning" position={[0, 8, -13]} update={(g, t) => {
      const step = Math.floor(t * 24)
      g.children.forEach((col, i) => {
        const wave = (t * 2.8 + i * 0.27) % 1
        col.visible = Math.sin(step * 7.3 + i * 2.1) > -0.45
        col.position.y = Math.sin(step * 3.1 + i) * 0.4
        col.children.forEach((seg, j) => {
          const jx = Math.sin(step * 11.7 + i * 5.3 + j * 3.9) * 1.85
          seg.position.x = jx
          seg.rotation.z = (jx >= 0 ? 0.45 : -0.45) + Math.sin(step + j) * 0.22
          const pulse = 0.75 + 0.55 * Math.sin(step * 4.9 + j * 1.7)
          const casc = (j / 6) <= Math.min(1, wave * 2.2) ? 1 : 0.35
          seg.scale.set(pulse * casc, 1, pulse * casc)
        })
      })
    }}>
      {[-14, -7, 0, 7, 14].map((x, i) => (
        <group key={i} position={[x, 0, 0]}>
          {Array.from({ length: 6 }, (_, j) => (
            <M key={j} role={j % 2 ? 'white' : 'accent'} op={0.95} position={[(j % 2 ? 1.4 : -1.4) + (i % 2 ? 0.8 : -0.8), 14 - j * 5, 0]} rotation={[0, 0, (j % 2 ? 0.5 : -0.5)]} geo={<boxGeometry args={[0.5, 6, 0.5]} />} />
          ))}
        </group>
      ))}
    </Piece>
  )
}

/** 巨大鋼琴鍵盤＋弦月面具光環：豐川祥子（Ave Mujica） */
function Piano() {
  const keys = Array.from({ length: 11 }, (_, i) => i - 5)
  const sharps = [-4.5, -3.5, -1.5, -0.5, 0.5, 2.5, 3.5]
  return (
    <Piece recipe="piano" position={[0, 7.5, -15]} update={(g, t) => {
      g.rotation.z = Math.sin(t * 1.4) * 0.08
      const whiteGroup = g.children[1]
      if (whiteGroup) {
        whiteGroup.children.forEach((k, i) => { k.position.y = Math.sin(t * 7 + i * 0.55) * 0.35 })
      }
      const halo = g.children[3]
      if (halo) halo.rotation.z = -t * 0.6
    }}>
      {/* 哥德底座外框 */}
      <M role="dark" op={0.96} position={[0, -0.5, -0.8]} geo={<boxGeometry args={[22, 3.2, 4.2]} />} />
      {/* 起伏的白鍵列 */}
      <group position={[0, 0.7, 0.5]}>
        {keys.map((idx) => (
          <M key={idx} role="white" op={0.95} position={[idx * 1.85, 0, 0]} geo={<boxGeometry args={[1.6, 1.0, 3.8]} />} />
        ))}
      </group>
      {/* 黑色半音鍵列 */}
      <group position={[0, 1.35, -0.2]}>
        {sharps.map((sx, i) => (
          <M key={i} role="dark" op={1} position={[sx * 1.85, 0, 0]} geo={<boxGeometry args={[0.95, 0.9, 2.4]} />} />
        ))}
      </group>
      {/* 弦月／假面金色光環 */}
      <group position={[0, 7.5, -1]}>
        <M role="accent" op={0.8} geo={<torusGeometry args={[5.5, 0.28, 10, 48, Math.PI * 1.35]} />} rotation={[0, 0, 0.9]} />
        <M role="main" op={0.75} geo={<torusGeometry args={[6.6, 0.14, 8, 60]} />} />
      </group>
    </Piece>
  )
}

/** 巨大 3D 魔法馬車輪陣：拉羅德（車輪魔法百輪滾落） */
function GiantWheel() {
  return (
    <Piece recipe="wheel" position={[0, 7.8, -13.5]} update={(g, t) => { g.position.y = 7.8 + Math.sin(t * 2.4) * 0.35 }}>
      <RaloudWheel3D radius={6.2} tilt={[0.2, 0.42, 0]} autoSpin={3.4} bright />
      <group position={[-8.8, -2.0, -2.4]}>
        <RaloudWheel3D radius={3.2} tilt={[-0.18, -0.45, 0]} autoSpin={-5.0} bright />
      </group>
      <group position={[8.8, 1.8, -2.4]}>
        <RaloudWheel3D radius={3.2} tilt={[0.22, -0.42, 0]} autoSpin={4.8} bright />
      </group>
    </Piece>
  )
}

/** 巨大旋轉鋸片：Happy Wheels 經典機關 */
function Sawblade() {
  const teeth = Array.from({ length: 12 }, (_, i) => (i / 12) * Math.PI * 2)
  return (
    <Piece recipe="sawblade" position={[0, 8, -14]} update={(g, t) => { g.rotation.z = -t * 5.2 }}>
      <M role="white" op={0.9} rotation={[Math.PI / 2, 0, 0]} geo={<cylinderGeometry args={[7.2, 7.2, 0.6, 36]} />} />
      {teeth.map((a, i) => (
        <M key={i} role="accent" op={0.95} position={[Math.cos(a) * 8.1, Math.sin(a) * 8.1, 0]} rotation={[0, 0, a - Math.PI / 2]} geo={<coneGeometry args={[1.25, 2.6, 4]} />} />
      ))}
      <M role="main" op={0.98} rotation={[Math.PI / 2, 0, 0]} geo={<cylinderGeometry args={[2.6, 2.6, 0.9, 24]} />} />
      <M role="dark" op={1} rotation={[Math.PI / 2, 0, 0]} geo={<torusGeometry args={[4.8, 0.35, 8, 32]} />} />
    </Piece>
  )
}

// ---------------------------------------------------------------- 角色 → 造型
const OF: Record<string, string> = {}
const assign = (recipe: string, ids: string) => ids.split(' ').forEach((i) => { OF[i] = recipe })
assign('blackhole', 'gojo nona miramira seija')
assign('orb', 'ryu hakuri chunli rover josuke angelo lumine omnelle maomao chatgpt claude')
assign('wheel', 'raloud')
assign('star', 'mario luigi cube nova gemini')
assign('chomp', 'pacman blinky omnom')
assign('shrine', 'jinshi')
assign('malevolentShrine', 'sukuna')
assign('blade', 'desscaras knight chihiro samura youmu erika zombie yodaka hibari')
assign('fist', 'deku bakugo kong doh chuck tom ben rayman hajime umi')
assign('cannon', 'marisa robot soldier rapi anis neon syuen vaus paddle pong invader grok')
assign('meteor', 'alien stelle ufo suzuka spe zhongli')
assign('bomb', 'bomber blackbomber creeper minion pig klee')
assign('blocks', 'tetro mino steve')
assign('dragon', 'ichi ruri jinhsi kaiba snake viper')
assign('spotlights', 'bocchi nijika ryo kita kikuri chisato takina miku teto saki temari kotone rintaro akira duo ladyfrog kaoruko tomori')
assign('guitar', 'bocchi kita anon rana uika mutsumi')
assign('bass', 'ryo kikuri soyo umiri')
assign('drums', 'nijika taki nyamu')
assign('piano', 'sakiko')
assign('sawblade', 'wheelchair segway dad shopper')
assign('ice', 'miyabi ellen')
assign('fire', 'hutao firefly reimu')
assign('wings', 'red crossy ducky arisa frogger diddy miyo')
assign('cards', 'yugi chess xiangqi mahjong')
assign('lightning', 'sojo raiden acheron kiyoka')
export const recipeOf = (charId: string): string => OF[charId] ?? 'orb'


/** 巨大電吉他／貝斯：孤獨搖滾（波奇、郁代＝吉他，凉、菊里＝貝斯），隨節拍搖晃，琴弦發亮 */
function GiantString({ kind }: { kind: 'guitar' | 'bass' }) {
  const bass = kind === 'bass'
  const neck = bass ? 15 : 12
  const strings = bass ? 4 : 6
  return (
    <Piece recipe={kind} position={[0, 7, -15]} update={(g, t) => { g.rotation.z = -0.42 + Math.sin(t * 3.2) * 0.04; g.position.y = 7 + Math.sin(t * 6.4) * 0.25 }}>
      <group scale={1.25}>
        {/* 琴身：上下兩個圓＋腰 */}
        <M role="main" op={0.95} position={[0, -5, 0]} rotation={[Math.PI / 2, 0, 0]} geo={<cylinderGeometry args={[bass ? 3.2 : 3.7, bass ? 3.2 : 3.7, 1.1, 36]} />} />
        <M role="main" op={0.95} position={[0, -1.4, 0]} rotation={[Math.PI / 2, 0, 0]} geo={<cylinderGeometry args={[bass ? 2.4 : 2.9, bass ? 2.4 : 2.9, 1.1, 32]} />} />
        <M role="main" op={0.95} position={[0, -3.2, 0]} geo={<boxGeometry args={[3.2, 3.2, 1.1]} />} />
        <M role="white" op={0.9} position={[0, -4.6, 0.62]} rotation={[Math.PI / 2, 0, 0]} geo={<cylinderGeometry args={[2.4, 2.4, 0.1, 28]} />} />
        {/* 拾音器與琴橋 */}
        <M role="dark" op={1} position={[0, -3.4, 0.75]} geo={<boxGeometry args={[2.6, 0.6, 0.3]} />} />
        <M role="dark" op={1} position={[0, -4.7, 0.75]} geo={<boxGeometry args={[2.6, 0.6, 0.3]} />} />
        <M role="accent" op={1} position={[0, -6.2, 0.75]} geo={<boxGeometry args={[2.8, 0.35, 0.3]} />} />
        {/* 琴頸與琴頭 */}
        <M role="dark" op={1} position={[0, -0.5 + neck / 2, 0]} geo={<boxGeometry args={[1.3, neck, 0.9]} />} />
        <M role="main" op={1} position={[0, neck - 0.5 + 1.6, 0]} geo={<boxGeometry args={[2, 3.4, 0.8]} />} />
        {Array.from({ length: bass ? 2 : 3 }, (_, i) => [-1, 1].map((sx) => (
          <M key={`${i}${sx}`} role="white" op={1} position={[sx * 1.35, neck + 0.2 + i * 1, 0]} geo={<sphereGeometry args={[0.3, 10, 8]} />} />
        )))}
        {/* 琴格與琴弦 */}
        {Array.from({ length: 9 }, (_, i) => <M key={i} role="white" op={0.8} position={[0, 0.8 + i * (neck / 9.5), 0.5]} geo={<boxGeometry args={[1.3, 0.08, 0.1]} />} />)}
        {Array.from({ length: strings }, (_, i) => {
          const x = (i - (strings - 1) / 2) * (1.0 / strings) * 1.3
          return <M key={i} role="accent" op={1} position={[x, (neck - 6.5) / 2, 0.62]} geo={<boxGeometry args={[0.06, neck + 6.5, 0.06]} />} />
        })}
      </group>
    </Piece>
  )
}

/** 巨大鼓組：孤獨搖滾（虹夏） */
function GiantDrums() {
  return (
    <Piece recipe="drums" position={[0, 6, -15]} update={(g, t) => { g.children.forEach((c, i) => { if (i === 1 || i === 2) c.scale.setScalar(1 + Math.max(0, Math.sin(t * 6.4 + i)) * 0.06); if (i === 3 || i === 4) c.rotation.z = Math.sin(t * 7 + i) * 0.12 }) }}>
      <group scale={1.3}>
        <M role="main" op={0.95} position={[0, -2.5, 0]} rotation={[Math.PI / 2, 0, 0]} geo={<cylinderGeometry args={[4.4, 4.4, 3, 40]} />} />
        <M role="white" op={0.95} position={[-3.6, 3.4, 0.4]} rotation={[Math.PI / 2 - 0.3, 0, 0]} geo={<cylinderGeometry args={[2.1, 2.1, 1.5, 28]} />} />
        <M role="white" op={0.95} position={[3.6, 3.4, 0.4]} rotation={[Math.PI / 2 - 0.3, 0, 0]} geo={<cylinderGeometry args={[2.1, 2.1, 1.5, 28]} />} />
        <M role="accent" op={0.95} position={[-9.5, 6.8, 0]} rotation={[0.25, 0, 0.2]} geo={<cylinderGeometry args={[3.2, 3.2, 0.14, 32]} />} />
        <M role="accent" op={0.95} position={[9.5, 6.8, 0]} rotation={[0.25, 0, -0.2]} geo={<cylinderGeometry args={[3.2, 3.2, 0.14, 32]} />} />
        <M role="accent" op={0.95} position={[-7.5, -2.6, 0.5]} rotation={[Math.PI / 2, 0, 0]} geo={<cylinderGeometry args={[2.1, 2.1, 1.4, 28]} />} />
        {/* 底座與支架 */}
        <M role="dark" op={1} position={[-9.5, 1.8, 0]} geo={<cylinderGeometry args={[0.15, 0.15, 10, 8]} />} />
        <M role="dark" op={1} position={[9.5, 1.8, 0]} geo={<cylinderGeometry args={[0.15, 0.15, 10, 8]} />} />
        <M role="dark" op={1} position={[0, -2.5, 1.6]} rotation={[Math.PI / 2, 0, 0]} geo={<torusGeometry args={[4.4, 0.18, 8, 40]} />} />
        {/* 鼓棒 */}
        <M role="white" op={1} position={[-1.6, 6, 1.2]} rotation={[0, 0, 0.7]} geo={<cylinderGeometry args={[0.18, 0.12, 5, 8]} />} />
        <M role="white" op={1} position={[1.6, 6, 1.2]} rotation={[0, 0, -0.7]} geo={<cylinderGeometry args={[0.18, 0.12, 5, 8]} />} />
      </group>
    </Piece>
  )
}

export function UltPieces() {
  return (
    <>
      <BlackHole />
      <Orb />
      <GiantWheel />
      <Star />
      <Chomp />
      <Shrine />
      <MalevolentShrinePiece />
      <Blade />
      <Fist />
      <Cannon />
      <Meteor />
      <Bomb />
      <Blocks />
      <Dragon />
      <Spotlights />
      <GiantString kind="guitar" />
      <GiantString kind="bass" />
      <GiantDrums />
      <Piano />
      <Sawblade />
      <Ice />
      <Fire />
      <Wings />
      <Cards />
      <Lightning />
    </>
  )
}
