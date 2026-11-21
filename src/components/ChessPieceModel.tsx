import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { chessForm } from '../game/tortleBridge'
import { useGameStore } from '../game/store'
import type { FighterId } from '../game/types'

/**
 * 西洋棋／象棋角色的 3D 外觀：整個人就是一枚棋子（不是人形）。
 * 依目前的棋子型態（chessForm）切換：西洋棋＝兵、騎士、主教、城堡、皇后；象棋＝兵、馬、炮、車、帥（圓形木棋子、刻字）。
 */
const IVORY = '#f1efe6', DARK = '#27272a', GOLD = '#facc15'
type Refs = React.MutableRefObject<Record<number, THREE.Group | null>>

function label(char: string, color: string) {
  const c = document.createElement('canvas')
  c.width = c.height = 128
  const g = c.getContext('2d')!
  g.fillStyle = '#e8b86a'; g.fillRect(0, 0, 128, 128)
  g.strokeStyle = color; g.lineWidth = 6; g.beginPath(); g.arc(64, 64, 54, 0, Math.PI * 2); g.stroke()
  g.fillStyle = color; g.font = 'bold 78px "DFKai-SB","BiauKai","標楷體","KaiTi","STKaiti","Noto Serif TC",serif'; g.textAlign = 'center'; g.textBaseline = 'middle'
  g.fillText(char, 64, 70)
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  return t
}

const Base = () => (
  <>
    <mesh position={[0, -0.42, 0]}><cylinderGeometry args={[0.3, 0.34, 0.1, 18]} /><meshStandardMaterial color={IVORY} roughness={0.35} /></mesh>
    <mesh position={[0, -0.34, 0]}><cylinderGeometry args={[0.24, 0.3, 0.07, 18]} /><meshStandardMaterial color={IVORY} roughness={0.35} /></mesh>
  </>
)
const m = (c: string = IVORY) => <meshStandardMaterial color={c} roughness={0.35} metalness={0.1} emissive={c} emissiveIntensity={0.12} />

function ChessPieces({ gr }: { gr: Refs }) {
  const set = (i: number) => (g: THREE.Group | null) => { gr.current[i] = g }
  return (
    <>
      {/* 0 兵 */}
      <group ref={set(0)}>
        <Base />
        <mesh position={[0, -0.05, 0]}><cylinderGeometry args={[0.1, 0.22, 0.55, 16]} />{m()}</mesh>
        <mesh position={[0, 0.27, 0]}><cylinderGeometry args={[0.17, 0.17, 0.04, 16]} />{m()}</mesh>
        <mesh position={[0, 0.4, 0]}><sphereGeometry args={[0.17, 16, 14]} />{m()}</mesh>
      </group>
      {/* 1 騎士 */}
      <group ref={set(1)} visible={false}>
        <Base />
        <mesh position={[0, -0.08, 0]}><cylinderGeometry args={[0.17, 0.22, 0.5, 16]} />{m()}</mesh>
        <mesh position={[0.04, 0.3, 0.02]} rotation={[0, 0, -0.35]}><boxGeometry args={[0.26, 0.5, 0.22]} />{m()}</mesh>
        <mesh position={[0.02, 0.5, 0.2]} rotation={[0.9, 0, -0.35]}><boxGeometry args={[0.2, 0.3, 0.16]} />{m()}</mesh>
        <mesh position={[-0.06, 0.6, -0.02]}><coneGeometry args={[0.05, 0.12, 4]} />{m()}</mesh>
        <mesh position={[0.1, 0.58, -0.02]}><coneGeometry args={[0.05, 0.12, 4]} />{m()}</mesh>
        <mesh position={[0.1, 0.46, 0.34]}><sphereGeometry args={[0.025, 6, 6]} /><meshBasicMaterial color={DARK} /></mesh>
      </group>
      {/* 2 主教 */}
      <group ref={set(2)} visible={false}>
        <Base />
        <mesh position={[0, 0, 0]}><coneGeometry args={[0.22, 0.75, 16]} />{m()}</mesh>
        <mesh position={[0, 0.38, 0]}><cylinderGeometry args={[0.1, 0.1, 0.04, 14]} />{m()}</mesh>
        <mesh position={[0, 0.5, 0]} scale={[1, 1.35, 1]}><sphereGeometry args={[0.13, 14, 12]} />{m()}</mesh>
        <mesh position={[0.05, 0.52, 0.08]} rotation={[0, 0, -0.7]}><boxGeometry args={[0.03, 0.2, 0.12]} /><meshBasicMaterial color={DARK} /></mesh>
        <mesh position={[0, 0.7, 0]}><sphereGeometry args={[0.04, 8, 8]} />{m()}</mesh>
      </group>
      {/* 3 城堡 */}
      <group ref={set(3)} visible={false}>
        <Base />
        <mesh position={[0, 0, 0]}><cylinderGeometry args={[0.22, 0.26, 0.7, 16]} />{m()}</mesh>
        <mesh position={[0, 0.4, 0]}><cylinderGeometry args={[0.28, 0.24, 0.12, 16]} />{m()}</mesh>
        {[0, 1, 2, 3].map((i) => (
          <mesh key={i} position={[Math.cos((i * Math.PI) / 2) * 0.2, 0.52, Math.sin((i * Math.PI) / 2) * 0.2]}><boxGeometry args={[0.12, 0.14, 0.12]} />{m()}</mesh>
        ))}
      </group>
      {/* 4 皇后 */}
      <group ref={set(4)} visible={false}>
        <Base />
        <mesh position={[0, 0, 0]}><coneGeometry args={[0.26, 0.9, 16]} />{m()}</mesh>
        <mesh position={[0, 0.46, 0]}><cylinderGeometry args={[0.2, 0.13, 0.1, 16]} />{m(GOLD)}</mesh>
        {[0, 1, 2, 3, 4, 5].map((i) => (
          <mesh key={i} position={[Math.cos((i * Math.PI) / 3) * 0.16, 0.6, Math.sin((i * Math.PI) / 3) * 0.16]}><coneGeometry args={[0.05, 0.16, 5]} />{m(GOLD)}</mesh>
        ))}
        <mesh position={[0, 0.7, 0]}><sphereGeometry args={[0.07, 10, 10]} />{m(GOLD)}</mesh>
      </group>
    </>
  )
}

function XiangqiPieces({ gr }: { gr: Refs }) {
  const chars = ['兵', '馬', '炮', '車', '帥']
  const tex = useMemo(() => chars.map((c) => label(c, '#b91c1c')), [])
  return (
    <>
      {chars.map((c, i) => (
        <group key={c} ref={(g) => { gr.current[i] = g }} visible={i === 0}>
          {/* 圓形木質棋子：厚度＋正面刻字（面向前方），帥更大並加冠 */}
          <mesh position={[0, 0.05, -0.04]} rotation={[Math.PI / 2, 0, 0]} scale={i === 4 ? 1.1 : 1}><cylinderGeometry args={[0.46, 0.46, 0.2, 24]} /><meshStandardMaterial color="#c88a42" roughness={0.6} /></mesh>
          <mesh position={[0, 0.05, i === 4 ? 0.075 : 0.065]} scale={i === 4 ? 1.1 : 1}><circleGeometry args={[0.43, 24]} /><meshStandardMaterial map={tex[i]} roughness={0.5} /></mesh>
          {i === 4 && <mesh position={[0, 0.58, -0.04]}><coneGeometry args={[0.14, 0.2, 6]} /><meshStandardMaterial color={GOLD} emissive="#b45309" emissiveIntensity={0.4} /></mesh>}
        </group>
      ))}
    </>
  )
}

const pq = new THREE.Quaternion()
export function ChessPieceModel({ id, kind }: { id: FighterId; kind: 'chess' | 'xiangqi' }) {
  const gr = useRef<Record<number, THREE.Group | null>>({})
  const root = useRef<THREE.Group>(null)
  useFrame(({ clock }) => {
    const f = chessForm[id] ?? 0
    for (const k of Object.keys(gr.current)) { const g = gr.current[+k]; if (g) g.visible = +k === f }
    if (root.current) {
      root.current.position.y = Math.sin(clock.elapsedTime * 2.4) * 0.025
      if (kind === 'xiangqi' && root.current.parent) {
        // 象棋是扁平圓棋子：完整抵銷父層的所有旋轉（左右轉向、被打飛時的翻滾），刻字永遠正面朝向鏡頭
        root.current.parent.getWorldQuaternion(pq)
        root.current.quaternion.copy(pq.invert())
      }
    }
  })
  return (
    <group ref={root}>
      {kind === 'chess' ? <ChessPieces gr={gr} /> : <XiangqiPieces gr={gr} />}
    </group>
  )
}
