import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { chessForm } from '../game/tortleBridge'
import { MJ_FORMS } from '../game/skills/mahjongSkills'
import type { FighterId } from '../game/types'

/** 麻將角色：整個人是一張立起來的麻將牌（白色牌面＋綠色牌背），牌面依目前牌型態（萬／筒／條／風／龍）換字，永遠面向鏡頭。 */
const KAI = '"DFKai-SB","BiauKai","標楷體","KaiTi","STKaiti","Noto Serif TC",serif'

function circle(g: CanvasRenderingContext2D, x: number, y: number, r: number, col: string) {
  g.fillStyle = col; g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill()
  g.strokeStyle = '#f8f4e4'; g.lineWidth = r * 0.16; g.beginPath(); g.arc(x, y, r * 0.62, 0, Math.PI * 2); g.stroke()
  g.fillStyle = col; g.beginPath(); g.arc(x, y, r * 0.28, 0, Math.PI * 2); g.fill()
}
function bamboo(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, col: string) {
  g.fillStyle = col; g.beginPath(); g.roundRect(x - w / 2, y - h / 2, w, h, w / 2); g.fill()
  g.strokeStyle = '#f8f4e4'; g.lineWidth = 2; g.beginPath(); g.moveTo(x - w / 2, y); g.lineTo(x + w / 2, y); g.stroke()
}

/** 依正版麻將牌面繪製：萬子（數字＋萬）、筒子（圓點）、條子（竹）、風牌（東）、三元牌（中紅／發綠／白藍框）。 */
function faceTex(form: number) {
  const c = document.createElement('canvas')
  c.width = 128; c.height = 180
  const g = c.getContext('2d')!
  g.fillStyle = '#f8f4e4'; g.fillRect(0, 0, 128, 180)
  g.textAlign = 'center'; g.textBaseline = 'middle'
  const txt = (t: string, x: number, y: number, px: number, col: string) => { g.fillStyle = col; g.font = `bold ${px}px ${KAI}`; g.fillText(t, x, y) }
  if (form === 0) { // 五萬
    txt('五', 64, 56, 78, '#1e3a8a'); txt('萬', 64, 128, 78, '#dc2626')
  } else if (form === 1) { // 五筒
    const r = 20
    for (const [x, y, col] of [[34, 40, '#2563eb'], [94, 40, '#2563eb'], [64, 90, '#dc2626'], [34, 140, '#2563eb'], [94, 140, '#2563eb']] as [number, number, string][]) circle(g, x, y, r, col)
  } else if (form === 2) { // 五條
    for (const [x, y, col] of [[36, 42, '#15803d'], [92, 42, '#15803d'], [64, 90, '#dc2626'], [36, 138, '#15803d'], [92, 138, '#15803d']] as [number, number, string][]) bamboo(g, x, y, 22, 58, col)
  } else if (form === 3) { // 東風
    txt('東', 64, 92, 112, '#111827')
  } else { // 中、發、白（三元牌）只畫「中」：紅字
    txt('中', 64, 92, 116, '#dc2626')
  }
  const tex = new THREE.CanvasTexture(c)
  tex.colorSpace = THREE.SRGBColorSpace
  return tex
}

const q = new THREE.Quaternion()
const e = new THREE.Euler()
export function MahjongModel({ id }: { id: FighterId }) {
  const root = useRef<THREE.Group>(null)
  const face = useRef<THREE.MeshStandardMaterial>(null)
  const last = useRef(-1)
  const texes = useMemo(() => MJ_FORMS.map((_, i) => faceTex(i)), [])
  useFrame(({ clock }) => {
    const form = chessForm[id] ?? 0
    if (face.current && last.current !== form) { face.current.map = texes[form]; face.current.needsUpdate = true; last.current = form }
    if (root.current) {
      root.current.position.y = 0.06 + Math.sin(clock.elapsedTime * 2.2) * 0.03
      // 抵銷上層所有的轉向（戰鬥中的左右轉向、頒獎台的旋轉擺動…），牌面永遠正對鏡頭（+Z）
      const par = root.current.parent
      if (par) { par.getWorldQuaternion(q); e.setFromQuaternion(q, 'YXZ'); root.current.rotation.y = -e.y }
    }
  })
  return (
    <group ref={root}>
      <mesh position={[0, 0, 0.02]}><boxGeometry args={[0.7, 1.0, 0.12]} /><meshStandardMaterial color="#f8f4e4" roughness={0.4} /></mesh>
      <mesh position={[0, 0, -0.1]}><boxGeometry args={[0.7, 1.0, 0.14]} /><meshStandardMaterial color="#15803d" roughness={0.45} /></mesh>
      <mesh position={[0, 0, 0.085]}><planeGeometry args={[0.62, 0.9]} /><meshStandardMaterial ref={face} map={texes[0]} roughness={0.5} /></mesh>
    </group>
  )
}
