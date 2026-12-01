import { useFrame } from '@react-three/fiber'
import { useEffect, useMemo, useRef, type ReactNode, type RefObject } from 'react'
import * as THREE from 'three'
import { groundSegments, type StageDef, type StageId, type StageTheme } from '../game/stages'
import { DEVICE } from '../game/quality'
import { ultScene } from '../game/ultScene'

const _bgObj = new THREE.Object3D()
const _bgCol = new THREE.Color()

/** 依 groundSegments(stage) 為每座獨立島嶼繪製底部底座，絕不跨過任何缺口／峽谷 */
export function StageBasePedestal({
  stage,
  color,
  subColor,
  trimColor,
  shape = 'box',
}: {
  stage: StageDef
  color: string
  subColor?: string
  trimColor?: string
  shape?: 'box' | 'taper' | 'rock'
}) {
  const segs = groundSegments(stage)
  const h = stage.half
  const sub = subColor ?? stage.theme.gridColor2
  return (
    <>
      {segs.map((sg, si) => {
        const w = sg.x1 - sg.x0
        const cx = (sg.x0 + sg.x1) / 2
        if (shape === 'taper') {
          return (
            <group key={`ped-${si}`}>
              <mesh position={[cx, -1.9, 0]} scale={[Math.max(0.8, w * 0.45), 1, h.z * 0.68]}>
                <cylinderGeometry args={[1, 0.36, 2.7, 10]} />
                <meshStandardMaterial color={color} roughness={0.85} />
              </mesh>
              <mesh position={[cx, -3.55, 0]} rotation={[Math.PI, 0, 0]} scale={[Math.max(0.5, w * 0.32), 1, h.z * 0.48]}>
                <coneGeometry args={[1, 2.9, 8]} />
                <meshStandardMaterial color={sub} roughness={0.9} />
              </mesh>
              {trimColor && (
                <mesh position={[cx, -0.62, h.z + 0.03]}>
                  <boxGeometry args={[Math.max(0.8, w - 0.18), 0.14, 0.08]} />
                  <meshBasicMaterial color={trimColor} />
                </mesh>
              )}
            </group>
          )
        }
        if (shape === 'rock') {
          const rockXs = w >= 6 ? [-w * 0.28, 0, w * 0.28] : [0]
          return (
            <group key={`ped-${si}`}>
              <mesh position={[cx, -1.65, 0]}>
                <boxGeometry args={[Math.max(0.8, w - 0.38), 1.9, h.z * 1.44]} />
                <meshStandardMaterial color={color} roughness={0.88} />
              </mesh>
              {rockXs.map((rx, ri) => (
                <mesh key={ri} position={[cx + rx, -3.15 - (ri % 2) * 0.35, 0]} rotation={[Math.PI, 0.35 * ri, 0]}>
                  <coneGeometry args={[Math.min(2.2, w * 0.24), 2.8 + (ri % 2) * 0.7, 6]} />
                  <meshStandardMaterial color={sub} roughness={0.92} />
                </mesh>
              ))}
              {trimColor && (
                <mesh position={[cx, -0.62, h.z + 0.03]}>
                  <boxGeometry args={[Math.max(0.8, w - 0.18), 0.14, 0.08]} />
                  <meshBasicMaterial color={trimColor} />
                </mesh>
              )}
            </group>
          )
        }
        return (
          <group key={`ped-${si}`}>
            <mesh position={[cx, -1.75, 0]}>
              <boxGeometry args={[Math.max(0.8, w - 0.34), 2.1, h.z * 1.46]} />
              <meshStandardMaterial color={color} roughness={0.78} metalness={0.18} />
            </mesh>
            <mesh position={[cx, -3.2, 0]}>
              <boxGeometry args={[Math.max(0.6, w - 1.5), 1.0, h.z * 1.1]} />
              <meshStandardMaterial color={sub} roughness={0.85} metalness={0.15} />
            </mesh>
            {w >= 5.5 && [-0.3, 0, 0.3].map((f, ri) => (
              <mesh key={ri} position={[cx + f * w, -1.9, 0]}>
                <boxGeometry args={[0.42, 2.35, h.z * 1.54]} />
                <meshStandardMaterial color={sub} roughness={0.7} metalness={0.22} />
              </mesh>
            ))}
            {trimColor && (
              <mesh position={[cx, -0.62, h.z + 0.03]}>
                <boxGeometry args={[Math.max(0.8, w - 0.16), 0.14, 0.08]} />
                <meshBasicMaterial color={trimColor} />
              </mesh>
            )}
          </group>
        )
      })}
    </>
  )
}

/** 依 54 個舞台的原作氛圍產生 360° 天空球紋理 */
export function makeCanonSkyTex(stageId: StageId, theme: StageTheme): THREE.CanvasTexture {
  const c = document.createElement('canvas')
  c.width = 512
  c.height = 256
  const g = c.getContext('2d')!
  const zenith = '#' + new THREE.Color(theme.bg).multiplyScalar(0.38).getHexString()
  const abyss = '#' + new THREE.Color(theme.bg).multiplyScalar(0.3).getHexString()
  const duskIds = new Set<StageId>(['reimu', 'ryu', 'kaoruko', 'akira', 'chuck', 'frogger', 'ruri', 'spe', 'suzuka'])
  const dayIds = new Set<StageId>(['mario', 'steve', 'red', 'tom', 'diddy', 'omnom'])
  const cyberIds = new Set<StageId>(['tetro', 'pacman', 'invader', 'bomber', 'snake', 'pong', 'kaiba', 'blinky', 'vaus', 'crossy'])
  const darkMoonIds = new Set<StageId>(['seija', 'gojo', 'chihiro', 'yodaka', 'hutao', 'luigi', 'erika', 'nona', 'rapi'])
  const isDusk = duskIds.has(stageId)
  const isDay = dayIds.has(stageId)
  const isCyber = cyberIds.has(stageId)
  const isDarkMoon = darkMoonIds.has(stageId)

  const horizonHex = isDusk
    ? '#' + new THREE.Color(theme.accentColor).lerp(new THREE.Color('#fb923c'), 0.45).getHexString()
    : isDay
      ? '#' + new THREE.Color('#7dd3fc').lerp(new THREE.Color(theme.accentColor), 0.18).getHexString()
      : '#' + new THREE.Color(theme.surfaceColor).lerp(new THREE.Color(theme.accentColor), 0.36).getHexString()

  const grad = g.createLinearGradient(0, 0, 0, c.height)
  grad.addColorStop(0, isDay ? '#0c4a6e' : zenith)
  grad.addColorStop(0.34, theme.bg)
  grad.addColorStop(0.5, horizonHex)
  grad.addColorStop(0.66, theme.bg)
  grad.addColorStop(1, abyss)
  g.fillStyle = grad
  g.fillRect(0, 0, c.width, c.height)

  if (stageId === 'seija') {
    const rad = g.createRadialGradient(c.width * 0.5, c.height * 0.34, 8, c.width * 0.5, c.height * 0.34, 150)
    rad.addColorStop(0, 'rgba(244,63,94,0.45)')
    rad.addColorStop(1, 'rgba(0,0,0,0)')
    g.fillStyle = rad
    g.fillRect(0, 0, c.width, c.height)
  } else if (stageId === 'gojo' || stageId === 'firefly' || stageId === 'lumine' || stageId === 'jinhsi') {
    const rad = g.createRadialGradient(c.width * 0.5, c.height * 0.42, 10, c.width * 0.5, c.height * 0.42, 165)
    rad.addColorStop(0, theme.accentColor + '55')
    rad.addColorStop(1, 'rgba(0,0,0,0)')
    g.fillStyle = rad
    g.fillRect(0, 0, c.width, c.height)
  }

  if (isCyber) {
    g.strokeStyle = theme.edgeColor + '33'
    g.lineWidth = 1
    for (let y = 96; y < 168; y += 12) {
      g.beginPath(); g.moveTo(0, y); g.lineTo(c.width, y); g.stroke()
    }
  }

  if (!isDay) {
    let seed = stageId.split('').reduce((a, ch) => a * 31 + ch.charCodeAt(0), 7919)
    const rnd = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646 }
    const stars = isDarkMoon || stageId === 'stelle' || stageId === 'ichi' || stageId === 'firefly' ? 160 : 95
    for (let i = 0; i < stars; i++) {
      const x = rnd() * c.width
      const y = (0.04 + rnd() * 0.44) * c.height
      const r = 0.5 + rnd() * 1.4
      g.fillStyle = i % 4 === 0 ? theme.accentColor : '#ffffff'
      g.globalAlpha = 0.25 + rnd() * 0.7
      g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill()
    }
    g.globalAlpha = 1
  }

  const tex = new THREE.CanvasTexture(c)
  tex.colorSpace = THREE.SRGBColorSpace
  return tex
}

/* ---------------- 共用原作場景 3D 元件庫（嚴禁簡陋單色三角，皆含前後層次與立體結構） ---------------- */

function Peaks({ y = -16, z = -56, color, ridgeColor, count = 11, inv = false, segs = 5 }: {
  y?: number; z?: number; color: string; ridgeColor?: string; count?: number; inv?: boolean; segs?: number
}) {
  const total = count * (ridgeColor ? 2 : 1)
  const meshRef = useRef<THREE.InstancedMesh>(null)
  useEffect(() => {
    const m = meshRef.current
    if (!m) return
    let idx = 0
    const baseC = new THREE.Color(color)
    const ridgeC = ridgeColor ? new THREE.Color(ridgeColor) : null
    for (let i = 0; i < count; i++) {
      const x = -112 + (224 / (count - 1)) * i
      const h = 44 + ((i * 7) % 4) * 7
      const r = 16 + (i % 3) * 3.5
      const py = y + (inv ? 34 : 0) + (i % 3) * 1.8
      const pz = z - (i % 2) * 5
      _bgObj.position.set(x, py, pz)
      _bgObj.rotation.set(inv ? Math.PI : 0, i * 0.4, 0)
      _bgObj.scale.set(r, h, r)
      _bgObj.updateMatrix()
      m.setMatrixAt(idx, _bgObj.matrix)
      m.setColorAt(idx, baseC)
      idx++
      if (ridgeC) {
        _bgObj.position.set(x, py + h * 0.22, pz + 0.2)
        _bgObj.scale.set(r * 0.55, h * 0.56, r * 0.55)
        _bgObj.updateMatrix()
        m.setMatrixAt(idx, _bgObj.matrix)
        m.setColorAt(idx, ridgeC)
        idx++
      }
    }
    m.instanceMatrix.needsUpdate = true
    if (m.instanceColor) m.instanceColor.needsUpdate = true
  }, [y, z, color, ridgeColor, count, inv])
  return (
    <instancedMesh ref={meshRef} args={[undefined, undefined, total]}>
      <coneGeometry args={[1, 1, segs]} />
      <meshBasicMaterial color="#ffffff" />
    </instancedMesh>
  )
}

function Skyline({ color, altColor, winColor, z = -50, count = 22, lit = true }: {
  color: string; altColor: string; winColor: string; z?: number; count?: number; lit?: boolean
}) {
  const bCount = DEVICE.touch ? Math.min(count, 16) : count
  const bMesh = useRef<THREE.InstancedMesh>(null)
  const wMesh = useRef<THREE.InstancedMesh>(null)
  useEffect(() => {
    const bm = bMesh.current
    const wm = wMesh.current
    const cMain = new THREE.Color(color)
    const cAlt = new THREE.Color(altColor)
    const cWin = new THREE.Color(winColor)
    const winRows = [0.54, 0.66, 0.78, 0.9]
    let wi = 0
    for (let i = 0; i < bCount; i++) {
      const x = -108 + i * (216 / Math.max(1, bCount - 1))
      const bh = 38 + ((i * 5 + 3) % 6) * 5.2
      const bw = 5.4 + (i % 3) * 1.4
      const bz = z - (i % 3) * 4
      const by = bh / 2 - 44
      if (bm) {
        _bgObj.position.set(x, by, bz)
        _bgObj.rotation.set(0, 0, 0)
        _bgObj.scale.set(bw, bh, 3.4)
        _bgObj.updateMatrix()
        bm.setMatrixAt(i, _bgObj.matrix)
        bm.setColorAt(i, i % 2 === 0 ? cMain : cAlt)
      }
      if (lit && wm) {
        const bTone = i % 2 === 0 ? cMain : cAlt
        for (let j = 0; j < winRows.length; j++) {
          const alpha = 0.35 + ((i + j) % 3) * 0.14
          _bgObj.position.set(x, by - bh * 0.5 + winRows[j] * bh, bz + 1.8)
          _bgObj.rotation.set(0, 0, 0)
          _bgObj.scale.set(bw * 0.7, 0.48, 0.1)
          _bgObj.updateMatrix()
          wm.setMatrixAt(wi, _bgObj.matrix)
          _bgCol.copy(bTone).lerp(cWin, alpha)
          wm.setColorAt(wi, _bgCol)
          wi++
        }
      }
    }
    if (bm) {
      bm.instanceMatrix.needsUpdate = true
      if (bm.instanceColor) bm.instanceColor.needsUpdate = true
    }
    if (wm) {
      wm.instanceMatrix.needsUpdate = true
      if (wm.instanceColor) wm.instanceColor.needsUpdate = true
    }
  }, [color, altColor, winColor, z, bCount, lit])
  return (
    <group>
      <instancedMesh ref={bMesh} args={[undefined, undefined, bCount]}>
        <boxGeometry args={[1, 1, 1]} />
        <meshBasicMaterial color="#ffffff" />
      </instancedMesh>
      {lit && (
        <instancedMesh ref={wMesh} args={[undefined, undefined, bCount * 4]}>
          <boxGeometry args={[1, 1, 1]} />
          <meshBasicMaterial color="#ffffff" />
        </instancedMesh>
      )}
    </group>
  )
}

function Clouds({ y = 14, z = -42, col = '#ffffff', opacity = 0.22, blocky = false }: {
  y?: number; z?: number; col?: string; opacity?: number; blocky?: boolean
}) {
  const xs = DEVICE.touch ? [-84, -38, 4, 44, 86] : [-92, -64, -36, -12, 14, 40, 68, 96]
  const puffsPerCloud = blocky ? 2 : 3
  const meshRef = useRef<THREE.InstancedMesh>(null)
  useEffect(() => {
    const m = meshRef.current
    if (!m) return
    let idx = 0
    for (let i = 0; i < xs.length; i++) {
      const cx = xs[i]
      const cy = y + (i % 3) * 2.5
      const cz = z - (i % 2) * 5
      if (blocky) {
        _bgObj.position.set(cx, cy, cz); _bgObj.rotation.set(0, 0, 0); _bgObj.scale.set(6.4, 1.3, 2.6); _bgObj.updateMatrix()
        m.setMatrixAt(idx++, _bgObj.matrix)
        _bgObj.position.set(cx + 0.6, cy + 0.9, cz); _bgObj.scale.set(3.4, 1.0, 2.4); _bgObj.updateMatrix()
        m.setMatrixAt(idx++, _bgObj.matrix)
      } else {
        _bgObj.position.set(cx, cy, cz); _bgObj.rotation.set(0, 0, 0); _bgObj.scale.setScalar(2.8); _bgObj.updateMatrix()
        m.setMatrixAt(idx++, _bgObj.matrix)
        _bgObj.position.set(cx - 2.2, cy - 0.4, cz); _bgObj.scale.setScalar(2.1); _bgObj.updateMatrix()
        m.setMatrixAt(idx++, _bgObj.matrix)
        _bgObj.position.set(cx + 2.2, cy - 0.4, cz); _bgObj.scale.setScalar(2.0); _bgObj.updateMatrix()
        m.setMatrixAt(idx++, _bgObj.matrix)
      }
    }
    m.instanceMatrix.needsUpdate = true
  }, [y, z, blocky, xs.length])
  return (
    <instancedMesh ref={meshRef} args={[undefined, undefined, xs.length * puffsPerCloud]}>
      {blocky ? <boxGeometry args={[1, 1, 1]} /> : <sphereGeometry args={[1, 8, 6]} />}
      <meshBasicMaterial color={col} transparent opacity={blocky ? opacity + 0.16 : opacity * 0.9} depthWrite={false} />
    </instancedMesh>
  )
}

function Torii({ pos, scale = 1, pillarCol = '#dc2626', capCol = '#18181b', inv = false }: {
  pos: [number, number, number]; scale?: number; pillarCol?: string; capCol?: string; inv?: boolean
}) {
  return (
    <group position={pos} scale={scale} rotation={[inv ? Math.PI : 0, 0, 0]}>
      <mesh position={[-2.3, 0, 0]}><cylinderGeometry args={[0.26, 0.34, 6.8, 10]} /><meshStandardMaterial color={pillarCol} /></mesh>
      <mesh position={[2.3, 0, 0]}><cylinderGeometry args={[0.26, 0.34, 6.8, 10]} /><meshStandardMaterial color={pillarCol} /></mesh>
      <mesh position={[0, 2.0, 0]}><boxGeometry args={[6.4, 0.42, 0.42]} /><meshStandardMaterial color={pillarCol} /></mesh>
      <mesh position={[0, 3.25, 0]}><boxGeometry args={[7.4, 0.56, 0.55]} /><meshStandardMaterial color={pillarCol} /></mesh>
      <mesh position={[0, 3.62, 0]}><boxGeometry args={[7.8, 0.25, 0.62]} /><meshStandardMaterial color={capCol} /></mesh>
      <mesh position={[0, 2.65, 0.1]}><boxGeometry args={[0.9, 1.0, 0.25]} /><meshStandardMaterial color={capCol} /></mesh>
    </group>
  )
}

function PagodaTier({ pos, w, wallCol, roofCol, glowCol }: {
  pos: [number, number, number]; w: number; wallCol: string; roofCol: string; glowCol?: string
}) {
  return (
    <group position={pos}>
      <mesh><boxGeometry args={[w * 0.72, w * 0.34, w * 0.6]} /><meshStandardMaterial color={wallCol} /></mesh>
      <mesh position={[0, w * 0.24, 0]}><boxGeometry args={[w, 0.52, w * 0.76]} /><meshStandardMaterial color={roofCol} /></mesh>
      <mesh position={[-w * 0.48, w * 0.3, 0]} rotation={[0, 0, 0.45]}><boxGeometry args={[w * 0.16, 0.32, w * 0.74]} /><meshStandardMaterial color={roofCol} /></mesh>
      <mesh position={[w * 0.48, w * 0.3, 0]} rotation={[0, 0, -0.45]}><boxGeometry args={[w * 0.16, 0.32, w * 0.74]} /><meshStandardMaterial color={roofCol} /></mesh>
      {glowCol && (
        <mesh position={[0, 0, w * 0.31]}><boxGeometry args={[w * 0.44, w * 0.18, 0.08]} /><meshStandardMaterial color={glowCol} emissive={glowCol} emissiveIntensity={0.7} /></mesh>
      )}
    </group>
  )
}

function SakuraTree({ pos, s = 1, bloomCol = '#f9a8d4', trunkCol = '#451a03' }: {
  pos: [number, number, number]; s?: number; bloomCol?: string; trunkCol?: string
}) {
  return (
    <group position={pos} scale={s}>
      <mesh position={[0, 1.4, 0]}><cylinderGeometry args={[0.38, 0.62, 5.4, 8]} /><meshStandardMaterial color={trunkCol} /></mesh>
      {[[-1.4, 4.3, 2.0], [1.4, 4.1, 1.9], [0, 5.2, 2.4]].map(([cx, cy, r], i) => (
        <mesh key={i} position={[cx, cy, 0]}>
          <sphereGeometry args={[r, 12, 10]} />
          <meshStandardMaterial color={bloomCol} emissive={bloomCol} emissiveIntensity={0.22} />
        </mesh>
      ))}
    </group>
  )
}

function canonLayers(
  stage: StageDef,
  spinRef: RefObject<THREE.Group>,
  driftRef: RefObject<THREE.Group>,
): { far: ReactNode; mid: ReactNode } {
  const { theme } = stage
  const farTone = '#' + new THREE.Color(theme.bg).lerp(new THREE.Color(theme.mainColor), 0.45).getHexString()
  const midTone = '#' + new THREE.Color(theme.mainColor).lerp(new THREE.Color(theme.bg), 0.3).getHexString()

  switch (stage.id) {
    case 'reimu':
      return {
        far: (
          <group>
            <mesh position={[16, 16, -64]}><circleGeometry args={[6.4, 32]} /><meshBasicMaterial color="#ffe4e6" transparent opacity={0.24} fog={false} depthWrite={false} /></mesh>
            <Peaks color="#2e1828" ridgeColor="#3f2035" z={-58} />
          </group>
        ),
        mid: (
          <group>
            {[-26, -15, 15, 26].map((x, i) => <SakuraTree key={i} pos={[x, -4, -24 - (i % 2) * 4]} s={1.45} bloomCol="#fda4af" />)}
            <Torii pos={[-18, 1.2, -26]} scale={1.1} />
            <Torii pos={[18, 1.2, -26]} scale={1.1} />
            <PagodaTier pos={[0, 1.6, -32]} w={16} wallCol="#3f2822" roofCol="#7f1d1d" glowCol="#fef08a" />
            <PagodaTier pos={[0, 6.2, -32]} w={11.5} wallCol="#4a2e26" roofCol="#991b1b" />
          </group>
        ),
      }
    case 'marisa':
      return {
        far: (
          <group>
            <mesh position={[-18, 16, -64]}><circleGeometry args={[5.5, 32]} /><meshBasicMaterial color="#fef08a" transparent opacity={0.22} fog={false} depthWrite={false} /></mesh>
            <Peaks color="#161433" z={-58} segs={7} />
          </group>
        ),
        mid: (
          <group>
            {/* 霧雨魔法店尖頂木屋與發光巨大魔菇 */}
            <group position={[-20, 0.5, -28]}>
              <mesh><boxGeometry args={[7.2, 6.2, 5.2]} /><meshStandardMaterial color="#312e81" /></mesh>
              <mesh position={[0, 5.8, 0]}><coneGeometry args={[5.6, 5.8, 6]} /><meshStandardMaterial color="#1e1b4b" /></mesh>
              <mesh position={[0, 0.5, 2.7]}><boxGeometry args={[1.8, 2.0, 0.15]} /><meshStandardMaterial color="#fde047" emissive="#facc15" emissiveIntensity={0.8} /></mesh>
            </group>
            {[16, 25, -31].map((x, i) => (
              <group key={i} position={[x, -3 + i * 1.2, -23 - i * 2]}>
                <mesh><cylinderGeometry args={[0.9, 1.3, 6.5, 10]} /><meshStandardMaterial color="#fef3c7" /></mesh>
                <mesh position={[0, 3.2, 0]}><sphereGeometry args={[3.4, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.5]} /><meshStandardMaterial color={i % 2 === 0 ? '#a855f7' : '#38bdf8'} emissive={i % 2 === 0 ? '#a855f7' : '#38bdf8'} emissiveIntensity={0.45} /></mesh>
              </group>
            ))}
            <group ref={spinRef} position={[6, 9.5, -30]}>
              <mesh><torusGeometry args={[5.8, 0.16, 8, 8]} /><meshBasicMaterial color="#fde047" transparent opacity={0.45} /></mesh>
            </group>
          </group>
        ),
      }
    case 'tetro':
      return {
        far: (
          <group>
            <Skyline color="#0c192c" altColor="#11243f" winColor="#00f0f0" z={-54} />
          </group>
        ),
        mid: (
          <group ref={driftRef}>
            {[-24, -14, 14, 24].map((x, i) => (
              <group key={i} position={[x, 2 + (i % 2) * 3, -24 - (i % 2) * 5]}>
                {[0, 1, 2, 3].map((k) => (
                  <mesh key={k} position={[(k === 3 ? 1.8 : 0), k * 1.85, 0]}>
                    <boxGeometry args={[1.7, 1.7, 1.7]} />
                    <meshStandardMaterial color={['#00f0f0', '#b84dff', '#facc15', '#ef4444'][i % 4]} emissive={['#00f0f0', '#b84dff', '#facc15', '#ef4444'][(i + k) % 4]} emissiveIntensity={0.55} />
                  </mesh>
                ))}
              </group>
            ))}
          </group>
        ),
      }
    case 'pacman':
      return {
        far: (
          <group>
            {[-80, -48, -16, 16, 48, 80].map((x, i) => (
              <mesh key={i} position={[x, -2, -56]}><boxGeometry args={[20, 48, 2]} /><meshBasicMaterial color="#091536" /></mesh>
            ))}
            <mesh position={[0, 12, -52]}><boxGeometry args={[180, 0.9, 0.9]} /><meshBasicMaterial color="#2563eb" transparent opacity={0.4} /></mesh>
          </group>
        ),
        mid: (
          <group>
            {[-22, 0, 22].map((x, i) => (
              <group key={i} position={[x, 3, -26 - (i === 1 ? 6 : 0)]}>
                <mesh position={[0, 4.5, 0]}><boxGeometry args={[11, 1.2, 1.2]} /><meshStandardMaterial color="#1d4ed8" emissive="#3b82f6" emissiveIntensity={0.65} /></mesh>
                <mesh position={[-5, 0, 0]}><boxGeometry args={[1.2, 10, 1.2]} /><meshStandardMaterial color="#1d4ed8" emissive="#3b82f6" emissiveIntensity={0.65} /></mesh>
                <mesh position={[5, 0, 0]}><boxGeometry args={[1.2, 10, 1.2]} /><meshStandardMaterial color="#1d4ed8" emissive="#3b82f6" emissiveIntensity={0.65} /></mesh>
                {[-3, 0, 3].map((dx, j) => (
                  <mesh key={j} position={[dx, 0, 0]}><sphereGeometry args={[0.45, 10, 10]} /><meshStandardMaterial color="#fde047" emissive="#facc15" emissiveIntensity={0.9} /></mesh>
                ))}
              </group>
            ))}
          </group>
        ),
      }
    case 'mario':
      return {
        far: (
          <group>
            <Clouds y={16} z={-46} col="#ffffff" opacity={0.35} />
            {[-84, -44, 0, 44, 84].map((x, i) => (
              <mesh key={i} position={[x, -24, -56]} scale={[2.4, 1.4, 1]}><sphereGeometry args={[16, 16, 12]} /><meshBasicMaterial color={i % 2 === 0 ? '#15803d' : '#166534'} /></mesh>
            ))}
            {/* 遠景碧姬城堡剪影 */}
            <group position={[0, -4, -60]}>
              <mesh><boxGeometry args={[18, 22, 6]} /><meshBasicMaterial color="#475569" /></mesh>
              <mesh position={[0, 15, 0]}><coneGeometry args={[7, 10, 8]} /><meshBasicMaterial color="#dc2626" /></mesh>
              {[-7, 7].map((cx, i) => (
                <group key={i} position={[cx, 6, 1]}>
                  <mesh><cylinderGeometry args={[2.4, 2.4, 16, 10]} /><meshBasicMaterial color="#64748b" /></mesh>
                  <mesh position={[0, 10, 0]}><coneGeometry args={[3.2, 5.5, 10]} /><meshBasicMaterial color="#dc2626" /></mesh>
                </group>
              ))}
            </group>
          </group>
        ),
        mid: (
          <group>
            {/* 經典 1-1 紅磚階梯金字塔、懸浮問號磚塊與終點旗桿 */}
            {[-20, 20].map((px, i) => (
              <group key={i} position={[px, -2, -24]}>
                {[0, 1, 2, 3].map((step) => (
                  <mesh key={step} position={[i === 0 ? step * 1.4 : -step * 1.4, step * 1.3, 0]}>
                    <boxGeometry args={[1.4, 1.4 * (step + 1), 1.4]} />
                    <meshStandardMaterial color="#b45309" />
                  </mesh>
                ))}
              </group>
            ))}
            {[-8, -4, 0, 4, 8].map((bx, i) => (
              <mesh key={i} position={[bx, 6.2, -22]}>
                <boxGeometry args={[1.8, 1.8, 1.8]} />
                <meshStandardMaterial color={i % 2 === 0 ? '#9a3412' : '#facc15'} emissive={i % 2 === 0 ? '#000000' : '#eab308'} emissiveIntensity={0.45} />
              </mesh>
            ))}
            <group position={[26, 2.5, -26]}>
              <mesh><cylinderGeometry args={[0.16, 0.2, 13, 8]} /><meshStandardMaterial color="#e2e8f0" /></mesh>
              <mesh position={[0, 6.8, 0]}><sphereGeometry args={[0.6, 10, 10]} /><meshStandardMaterial color="#22c55e" /></mesh>
              <mesh position={[-1.4, 4.8, 0]}><boxGeometry args={[2.6, 1.6, 0.12]} /><meshStandardMaterial color="#ef4444" /></mesh>
            </group>
          </group>
        ),
      }
    case 'invader':
      return {
        far: (
          <group>
            <group position={[22, 14, -58]}>
              <mesh><sphereGeometry args={[5.5, 20, 20]} /><meshBasicMaterial color="#14532d" /></mesh>
              <mesh rotation={[1.2, 0.3, 0]}><torusGeometry args={[9.2, 0.35, 8, 40]} /><meshBasicMaterial color="#4ade80" transparent opacity={0.4} /></mesh>
            </group>
            {[-72, -38, 38, 72].map((x, i) => (
              <mesh key={i} position={[x, -10, -54]}><boxGeometry args={[14, 34, 4]} /><meshBasicMaterial color="#0b2415" /></mesh>
            ))}
          </group>
        ),
        mid: (
          <group ref={driftRef}>
            {[-24, -12, 0, 12, 24].map((x, i) => (
              <group key={i} position={[x, 6 + (i % 2) * 3, -26]}>
                <mesh><boxGeometry args={[4.4, 2.2, 1.4]} /><meshStandardMaterial color={i === 2 ? '#ff3366' : '#22c55e'} emissive={i === 2 ? '#ff3366' : '#16a34a'} emissiveIntensity={0.55} /></mesh>
                <mesh position={[-1.2, 1.5, 0]}><boxGeometry args={[1.0, 1.0, 1.0]} /><meshStandardMaterial color="#4ade80" emissive="#4ade80" emissiveIntensity={0.6} /></mesh>
                <mesh position={[1.2, 1.5, 0]}><boxGeometry args={[1.0, 1.0, 1.0]} /><meshStandardMaterial color="#4ade80" emissive="#4ade80" emissiveIntensity={0.6} /></mesh>
              </group>
            ))}
          </group>
        ),
      }
    case 'bomber':
      return {
        far: (
          <group>
            <Skyline color="#1e293b" altColor="#334155" winColor="#fb923c" z={-52} />
          </group>
        ),
        mid: (
          <group>
            {[-20, -10, 10, 20].map((x, i) => (
              <group key={i} position={[x, 1.2, -24 - (i % 2) * 5]}>
                <mesh><boxGeometry args={[3.4, 7.6, 3.4]} /><meshStandardMaterial color="#475569" roughness={0.5} /></mesh>
                <mesh position={[0, 4.2, 0]}><boxGeometry args={[3.8, 0.6, 3.8]} /><meshStandardMaterial color="#fb923c" emissive="#f97316" emissiveIntensity={0.45} /></mesh>
              </group>
            ))}
            <group position={[0, 6.2, -30]}>
              <mesh><sphereGeometry args={[3.2, 18, 16]} /><meshStandardMaterial color="#0f172a" roughness={0.3} /></mesh>
              <mesh position={[0, 3.6, 0]}><sphereGeometry args={[0.9, 10, 10]} /><meshBasicMaterial color="#fde047" /></mesh>
            </group>
          </group>
        ),
      }
    case 'snake':
      return {
        far: (
          <group>
            {[-76, -40, 0, 40, 76].map((x, i) => (
              <mesh key={i} position={[x, -12, -56]}><boxGeometry args={[26, 32, 2]} /><meshBasicMaterial color={i % 2 === 0 ? '#0d2616' : '#12331e'} /></mesh>
            ))}
          </group>
        ),
        mid: (
          <group>
            {Array.from({ length: 12 }, (_, i) => (
              <mesh key={i} position={[-22 + i * 4, 2 + Math.sin(i * 0.9) * 3.5, -24 - (i % 2) * 3]}>
                <boxGeometry args={[3.2, 3.2, 2.2]} />
                <meshStandardMaterial color={i === 11 ? '#86efac' : '#22c55e'} emissive="#15803d" emissiveIntensity={0.45} />
              </mesh>
            ))}
          </group>
        ),
      }
    case 'frogger':
      return {
        far: (
          <group>
            <Peaks color="#0f293d" z={-58} />
            {/* 遠方跨河大橋 */}
            <mesh position={[0, -2, -46]}><boxGeometry args={[170, 2.4, 2]} /><meshBasicMaterial color="#1e293b" /></mesh>
            {[-60, -20, 20, 60].map((x, i) => (
              <mesh key={i} position={[x, -16, -46]}><boxGeometry args={[2.5, 28, 2.5]} /><meshBasicMaterial color="#334155" /></mesh>
            ))}
          </group>
        ),
        mid: (
          <group>
            {[-20, -6, 6, 20].map((x, i) => (
              <group key={i} position={[x, -3.5, -22 - (i % 2) * 4]}>
                <mesh><cylinderGeometry args={[3.6, 3.6, 0.5, 20]} /><meshStandardMaterial color="#16a34a" /></mesh>
                <mesh position={[0, 1.0, 0]}><sphereGeometry args={[0.9, 10, 10]} /><meshStandardMaterial color="#f472b6" emissive="#ec4899" emissiveIntensity={0.3} /></mesh>
              </group>
            ))}
            <mesh position={[0, -2, -32]}><boxGeometry args={[86, 1.2, 3.5]} /><meshStandardMaterial color="#0369a1" emissive="#0284c7" emissiveIntensity={0.25} /></mesh>
          </group>
        ),
      }
    case 'kong':
      return {
        far: (
          <group>
            <Skyline color="#2b0b1d" altColor="#450a26" winColor="#fde047" z={-54} />
          </group>
        ),
        mid: (
          <group>
            {[-24, 0, 24].map((x, i) => (
              <mesh key={i} position={[x, 2, -26]}><boxGeometry args={[1.6, 22, 1.6]} /><meshStandardMaterial color="#9d174d" metalness={0.35} /></mesh>
            ))}
            {[2.5, 7.5].map((y, i) => (
              <mesh key={i} position={[0, y, -26]} rotation={[0, 0, i === 0 ? 0.06 : -0.06]}><boxGeometry args={[62, 1.2, 1.8]} /><meshStandardMaterial color="#be185d" /></mesh>
            ))}
            <mesh position={[-12, 4.5, -24]}><cylinderGeometry args={[0.9, 0.9, 10, 8]} /><meshStandardMaterial color="#38bdf8" /></mesh>
            <mesh position={[12, 5.5, -24]}><cylinderGeometry args={[0.9, 0.9, 10, 8]} /><meshStandardMaterial color="#38bdf8" /></mesh>
          </group>
        ),
      }
    case 'pong':
      return {
        far: (
          <group>
            {[-24, -12, 0, 12, 24].map((y, i) => (
              <mesh key={i} position={[0, y - 6, -58]}><boxGeometry args={[180, 0.35, 0.35]} /><meshBasicMaterial color="#1e293b" /></mesh>
            ))}
            {Array.from({ length: 12 }, (_, i) => (
              <mesh key={i} position={[0, -22 + i * 4.5, -56]}><boxGeometry args={[0.7, 2.2, 0.4]} /><meshBasicMaterial color="#38bdf8" transparent opacity={0.45} /></mesh>
            ))}
          </group>
        ),
        mid: (
          <group>
            {[-22, 22].map((x, i) => (
              <mesh key={i} position={[x, 3, -24]}><boxGeometry args={[2.2, 12, 2.2]} /><meshStandardMaterial color="#e2e8f0" emissive="#38bdf8" emissiveIntensity={0.45} /></mesh>
            ))}
          </group>
        ),
      }
    case 'ryu':
      return {
        far: (
          <group>
            <mesh position={[0, 12, -62]}><circleGeometry args={[10.5, 36]} /><meshBasicMaterial color="#dc2626" transparent opacity={0.34} fog={false} depthWrite={false} /></mesh>
            <Peaks color="#29120e" ridgeColor="#3f1a12" z={-54} />
          </group>
        ),
        mid: (
          <group>
            <PagodaTier pos={[0, 1.5, -30]} w={22} wallCol="#27170e" roofCol="#1e293b" glowCol="#fde68a" />
            <PagodaTier pos={[0, 7.6, -30]} w={15} wallCol="#451a03" roofCol="#991b1b" />
            <PagodaTier pos={[0, 12.2, -30]} w={9.5} wallCol="#27170e" roofCol="#7f1d1d" />
            {[-22, 22].map((x, i) => <SakuraTree key={i} pos={[x, -2, -24]} s={1.3} bloomCol="#166534" trunkCol="#451a03" />)}
          </group>
        ),
      }
    case 'chunli':
      return {
        far: (
          <group>
            <Skyline color="#0f172a" altColor="#1e293b" winColor="#facc15" z={-52} />
          </group>
        ),
        mid: (
          <group>
            {[[-20, '#38bdf8'], [-11, '#f43f5e'], [11, '#facc15'], [20, '#a855f7']].map(([x, col], i) => (
              <group key={i} position={[x as number, 2 + (i % 2) * 2, -24 - (i % 2) * 4]}>
                <mesh><boxGeometry args={[5.2, 14, 3.8]} /><meshStandardMaterial color="#1e293b" /></mesh>
                <mesh position={[0, 1.5, 2.2]}><boxGeometry args={[2.4, 5.4, 0.35]} /><meshStandardMaterial color="#090d16" emissive={col as string} emissiveIntensity={0.85} /></mesh>
              </group>
            ))}
          </group>
        ),
      }
    case 'yugi':
      return {
        far: (
          <group>
            <mesh position={[18, 16, -60]}><circleGeometry args={[5.5, 32]} /><meshBasicMaterial color="#fef08a" transparent opacity={0.28} fog={false} depthWrite={false} /></mesh>
            {[-88, -60, -32, 0, 32, 60, 88].map((x, i) => (
              <group key={i} position={[x, -12, -52]}>
                <mesh><boxGeometry args={[9, 44, 4]} /><meshBasicMaterial color="#1e0b3b" /></mesh>
                <mesh position={[0, 26, 0]}><coneGeometry args={[6.4, 12, 4]} /><meshBasicMaterial color="#4c1d95" /></mesh>
              </group>
            ))}
          </group>
        ),
        mid: (
          <group>
            {[-20, -10, 10, 20].map((x, i) => (
              <group key={i} position={[x, 2, -25]}>
                <mesh><cylinderGeometry args={[1.1, 1.35, 11, 10]} /><meshStandardMaterial color="#4c1d95" /></mesh>
                <mesh position={[0, 6.0, 0]}><boxGeometry args={[2.8, 1.0, 2.8]} /><meshStandardMaterial color="#ca8a04" /></mesh>
              </group>
            ))}
            <mesh position={[0, 5.5, -28]}><torusGeometry args={[6.2, 0.16, 8, 36]} /><meshBasicMaterial color="#facc15" transparent opacity={0.4} /></mesh>
          </group>
        ),
      }
    case 'kaiba':
      return {
        far: (
          <group>
            <Skyline color="#082f49" altColor="#0c4a6e" winColor="#67e8f9" z={-52} />
            {/* 飛艇 */}
            <mesh position={[-22, 16, -54]} rotation={[0, 0, Math.PI / 2]}><capsuleGeometry args={[2.6, 12, 6, 14]} /><meshBasicMaterial color="#38bdf8" transparent opacity={0.35} /></mesh>
          </group>
        ),
        mid: (
          <group>
            {[-22, 22].map((x, i) => (
              <group key={i} position={[x, 3, -24]}>
                <mesh><boxGeometry args={[4.4, 18, 3.6]} /><meshStandardMaterial color="#0f172a" emissive="#0284c7" emissiveIntensity={0.35} metalness={0.5} /></mesh>
                <mesh position={[0, 5, 2.0]}><boxGeometry args={[3.2, 1.0, 0.2]} /><meshStandardMaterial color="#e0f2fe" emissive="#38bdf8" emissiveIntensity={0.85} /></mesh>
              </group>
            ))}
            <mesh position={[0, 7.5, -28]}><boxGeometry args={[46, 0.8, 0.8]} /><meshStandardMaterial color="#38bdf8" emissive="#38bdf8" emissiveIntensity={0.5} /></mesh>
          </group>
        ),
      }
    case 'omnom':
      return {
        far: (
          <group>
            {[-64, -22, 22, 64].map((x, i) => (
              <mesh key={i} position={[x, -4, -56]}><boxGeometry args={[32, 60, 2]} /><meshBasicMaterial color={i % 2 === 0 ? '#451a03' : '#58240a'} /></mesh>
            ))}
          </group>
        ),
        mid: (
          <group ref={driftRef}>
            {[-18, 0, 18].map((x, i) => (
              <group key={i} position={[x, 7 + (i === 1 ? 2 : 0), -24]}>
                <mesh position={[0, 6, 0]}><cylinderGeometry args={[0.14, 0.14, 12, 8]} /><meshStandardMaterial color="#fde68a" /></mesh>
                <mesh><sphereGeometry args={[2.2, 16, 14]} /><meshStandardMaterial color={i === 1 ? '#facc15' : '#f43f5e'} emissive={i === 1 ? '#eab308' : '#e11d48'} emissiveIntensity={0.35} /></mesh>
              </group>
            ))}
          </group>
        ),
      }
    case 'tom':
      return {
        far: (
          <group>
            {/* 客廳大幅百葉窗背景 */}
            <mesh position={[0, 6, -54]}><boxGeometry args={[96, 42, 2]} /><meshBasicMaterial color="#1e293b" /></mesh>
            {[-4, 2, 8, 14].map((y, i) => (
              <mesh key={i} position={[0, y, -52]}><boxGeometry args={[86, 0.9, 0.6]} /><meshBasicMaterial color="#475569" /></mesh>
            ))}
          </group>
        ),
        mid: (
          <group>
            {/* 巨大沙發靠背與客廳書櫃立燈 */}
            <mesh position={[0, 0, -26]}><boxGeometry args={[28, 7.5, 4.5]} /><meshStandardMaterial color="#334155" /></mesh>
            <mesh position={[-15, 1, -24]}><boxGeometry args={[3.5, 5.5, 4.8]} /><meshStandardMaterial color="#475569" /></mesh>
            <mesh position={[15, 1, -24]}><boxGeometry args={[3.5, 5.5, 4.8]} /><meshStandardMaterial color="#475569" /></mesh>
            <group position={[-22, 3, -24]}>
              <mesh><cylinderGeometry args={[0.25, 0.4, 12, 8]} /><meshStandardMaterial color="#ca8a04" /></mesh>
              <mesh position={[0, 6.2, 0]}><coneGeometry args={[2.0, 2.2, 12]} /><meshStandardMaterial color="#fef08a" emissive="#fde047" emissiveIntensity={0.55} /></mesh>
            </group>
          </group>
        ),
      }
    case 'ben':
      return {
        far: (
          <group>
            <Skyline color="#1e1b4b" altColor="#2e1065" winColor="#4ade80" z={-54} />
          </group>
        ),
        mid: (
          <group>
            {[-20, 20].map((x, i) => (
              <group key={i} position={[x, 2, -24]}>
                <mesh><cylinderGeometry args={[1.2, 2.6, 7.5, 14]} /><meshStandardMaterial color={i === 0 ? '#22c55e' : '#a855f7'} emissive={i === 0 ? '#16a34a' : '#7e22ce'} emissiveIntensity={0.55} transparent opacity={0.85} /></mesh>
                <mesh position={[0, 4.8, 0]}><cylinderGeometry args={[0.9, 0.9, 2.4, 10]} /><meshStandardMaterial color="#cbd5e1" /></mesh>
              </group>
            ))}
            <mesh position={[0, 3.5, -28]}><boxGeometry args={[16, 10, 2]} /><meshStandardMaterial color="#312e81" /></mesh>
          </group>
        ),
      }
    case 'crossy':
      return {
        far: (
          <group>
            <Clouds y={16} z={-46} col="#ffffff" opacity={0.32} blocky />
            <Skyline color="#1e293b" altColor="#334155" winColor="#fef08a" z={-54} />
          </group>
        ),
        mid: (
          <group>
            {[-24, -14, 14, 24].map((x, i) => (
              <group key={i} position={[x, 1, -24]}>
                <mesh><boxGeometry args={[1.4, 4.2, 1.4]} /><meshStandardMaterial color="#78350f" /></mesh>
                <mesh position={[0, 4.2, 0]}><boxGeometry args={[3.8, 5.2, 3.8]} /><meshStandardMaterial color={i % 2 === 0 ? '#16a34a' : '#15803d'} /></mesh>
              </group>
            ))}
            {/* 方塊紅綠燈 */}
            <group position={[-8, 3, -22]}>
              <mesh><boxGeometry args={[0.45, 7, 0.45]} /><meshStandardMaterial color="#334155" /></mesh>
              <mesh position={[0, 3.5, 0]}><boxGeometry args={[1.2, 2.8, 1.0]} /><meshStandardMaterial color="#18181b" /></mesh>
              <mesh position={[0, 4.2, 0.55]}><boxGeometry args={[0.55, 0.55, 0.1]} /><meshBasicMaterial color="#ef4444" /></mesh>
              <mesh position={[0, 3.2, 0.55]}><boxGeometry args={[0.55, 0.55, 0.1]} /><meshBasicMaterial color="#22c55e" /></mesh>
            </group>
          </group>
        ),
      }
    case 'red':
      return {
        far: (
          <group>
            <Clouds y={16} z={-46} col="#ffffff" opacity={0.34} />
            <Peaks color="#14532d" z={-56} segs={8} />
          </group>
        ),
        mid: (
          <group>
            {/* 巨大 Y 字木彈弓 ＋ 木石堡壘 */}
            <group position={[-20, 2, -23]}>
              <mesh position={[0, -1, 0]}><cylinderGeometry args={[0.6, 0.7, 5, 10]} /><meshStandardMaterial color="#78350f" /></mesh>
              <mesh position={[-1.1, 2.5, 0]} rotation={[0, 0, 0.45]}><cylinderGeometry args={[0.45, 0.5, 4.4, 10]} /><meshStandardMaterial color="#92400e" /></mesh>
              <mesh position={[1.1, 2.5, 0]} rotation={[0, 0, -0.45]}><cylinderGeometry args={[0.45, 0.5, 4.4, 10]} /><meshStandardMaterial color="#92400e" /></mesh>
            </group>
            <group position={[18, 2, -25]}>
              <mesh position={[0, 0, 0]}><boxGeometry args={[7.2, 6.2, 3.2]} /><meshStandardMaterial color="#b45309" /></mesh>
              <mesh position={[0, 4.8, 0]}><boxGeometry args={[5.4, 3.6, 2.8]} /><meshStandardMaterial color="#64748b" /></mesh>
              <mesh position={[0, 7.6, 0]}><coneGeometry args={[3.4, 2.4, 4]} /><meshStandardMaterial color="#92400e" /></mesh>
            </group>
          </group>
        ),
      }
    case 'steve':
      return {
        far: (
          <group>
            {/* Minecraft 方塊太陽與方塊山巒 */}
            <mesh position={[20, 17, -60]}><boxGeometry args={[8.5, 8.5, 1]} /><meshBasicMaterial color="#fef08a" fog={false} /></mesh>
            <Clouds y={14} z={-46} col="#ffffff" opacity={0.36} blocky />
            {[-92, -56, -24, 12, 48, 86].map((x, i) => (
              <mesh key={i} position={[x, -18 + (i % 3) * 4, -56]}><boxGeometry args={[28, 36 + (i % 2) * 8, 6]} /><meshBasicMaterial color={i % 2 === 0 ? '#15803d' : '#166534'} /></mesh>
            ))}
          </group>
        ),
        mid: (
          <group>
            {[-24, 24].map((x, i) => (
              <group key={i} position={[x, 2, -26]}>
                <mesh><boxGeometry args={[2.0, 9.0, 2.0]} /><meshStandardMaterial color="#78350f" /></mesh>
                <mesh position={[0, 5.2, 0]}><boxGeometry args={[6.2, 4.8, 6.2]} /><meshStandardMaterial color="#16a34a" /></mesh>
              </group>
            ))}
            <mesh position={[0, 4.5, -32]}><boxGeometry args={[8.0, 9.6, 1.8]} /><meshStandardMaterial color="#312e81" emissive="#a855f7" emissiveIntensity={0.45} /></mesh>
          </group>
        ),
      }
    case 'arisa':
      return {
        far: (
          <group>
            <Peaks color="#042f2e" ridgeColor="#064e3b" z={-56} segs={6} />
          </group>
        ),
        mid: (
          <group>
            <SakuraTree pos={[-22, -2, -26]} s={1.65} bloomCol="#10b981" trunkCol="#451a03" />
            <SakuraTree pos={[22, -2, -26]} s={1.65} bloomCol="#34d399" trunkCol="#451a03" />
            {[-12, 12].map((x, i) => (
              <mesh key={i} position={[x, 5.5, -24]}><octahedronGeometry args={[1.8, 0]} /><meshStandardMaterial color="#fde047" emissive="#10b981" emissiveIntensity={0.65} /></mesh>
            ))}
          </group>
        ),
      }
    case 'chihiro':
      return {
        far: (
          <group>
            <mesh position={[0, 14, -62]}><circleGeometry args={[7.2, 32]} /><meshBasicMaterial color="#ef4444" transparent opacity={0.28} fog={false} depthWrite={false} /></mesh>
            <Peaks color="#26090d" z={-56} />
          </group>
        ),
        mid: (
          <group>
            <PagodaTier pos={[0, 3.0, -30]} w={22} wallCol="#1c1114" roofCol="#271216" glowCol="#f97316" />
            {[-19, 19].map((x, i) => (
              <group key={i} position={[x, 2, -23]}>
                <mesh><boxGeometry args={[3.4, 9.5, 2.8]} /><meshStandardMaterial color="#18181b" /></mesh>
                <mesh position={[0, -2, 1.5]}><boxGeometry args={[2.0, 2.8, 0.25]} /><meshStandardMaterial color="#ef4444" emissive="#f97316" emissiveIntensity={1.0} /></mesh>
              </group>
            ))}
          </group>
        ),
      }
    case 'ichi':
      return {
        far: (
          <group>
            <Peaks color="#0a1f36" ridgeColor="#164e63" z={-56} segs={5} />
          </group>
        ),
        mid: (
          <group>
            {[-22, -11, 11, 22].map((x, i) => (
              <mesh key={i} position={[x, 2 + (i % 2) * 2.5, -24]} rotation={[0.12, 0.4, (i - 1.5) * 0.22]}>
                <coneGeometry args={[2.6, 12, 5]} />
                <meshStandardMaterial color="#0c4a6e" emissive="#38bdf8" emissiveIntensity={0.5} />
              </mesh>
            ))}
          </group>
        ),
      }
    case 'ruri':
      return {
        far: (
          <group>
            <Clouds y={15} z={-46} col="#ffffff" opacity={0.32} />
            <Skyline color="#1e293b" altColor="#334155" winColor="#bae6fd" z={-52} />
          </group>
        ),
        mid: (
          <group>
            {[-20, 20].map((x, i) => (
              <group key={i} position={[x, 2, -24]}>
                <mesh><boxGeometry args={[8.5, 10, 4]} /><meshStandardMaterial color="#475569" /></mesh>
                <mesh position={[0, 2, 2.1]}><boxGeometry args={[6.4, 1.6, 0.15]} /><meshStandardMaterial color="#38bdf8" emissive="#0ea5e9" emissiveIntensity={0.45} /></mesh>
              </group>
            ))}
          </group>
        ),
      }
    case 'nona':
      return {
        far: (
          <group>
            <Skyline color="#240b38" altColor="#3b0764" winColor="#f0abfc" z={-54} />
          </group>
        ),
        mid: (
          <group>
            {[-18, 18].map((x, i) => (
              <mesh key={i} position={[x, 5, -26]} rotation={[0, 0, i === 0 ? -0.38 : 0.38]}>
                <cylinderGeometry args={[0.4, 0.1, 18, 8]} />
                <meshStandardMaterial color="#e2e8f0" emissive="#e879f9" emissiveIntensity={0.55} />
              </mesh>
            ))}
            <mesh position={[0, 7, -30]}><torusGeometry args={[6.5, 0.15, 8, 28]} /><meshBasicMaterial color="#f0abfc" transparent opacity={0.48} /></mesh>
          </group>
        ),
      }
    case 'gojo':
      return {
        far: (
          <group>
            {/* 無量空處星渦圓環 */}
            <group ref={spinRef} position={[0, 12, -62]}>
              <mesh><circleGeometry args={[12, 36]} /><meshBasicMaterial color="#4338ca" transparent opacity={0.28} fog={false} depthWrite={false} /></mesh>
              <mesh><torusGeometry args={[16, 0.24, 8, 48]} /><meshBasicMaterial color="#a855f7" transparent opacity={0.45} fog={false} /></mesh>
            </group>
            <Skyline color="#11102a" altColor="#19163d" winColor="#818cf8" z={-54} />
          </group>
        ),
        mid: (
          <group>
            {/* 涉谷地下鐵B5F鋼拱月台樑柱與軌道燈帶 */}
            <mesh position={[0, 11.5, -24]}><boxGeometry args={[68, 1.4, 3.2]} /><meshStandardMaterial color="#1e1b4b" /></mesh>
            {[-24, -12, 12, 24].map((x, i) => (
              <group key={i} position={[x, 3, -24]}>
                <mesh><boxGeometry args={[1.8, 16, 2.2]} /><meshStandardMaterial color="#312e81" /></mesh>
                <mesh position={[0, 4, 1.2]}><boxGeometry args={[1.4, 0.8, 0.2]} /><meshStandardMaterial color="#38bdf8" emissive="#38bdf8" emissiveIntensity={0.8} /></mesh>
              </group>
            ))}
          </group>
        ),
      }
    case 'deku':
      return {
        far: (
          <group>
            <Clouds y={16} z={-46} col="#cbd5e1" opacity={0.2} />
            <Skyline color="#132520" altColor="#1e352d" winColor="#4ade80" z={-52} />
          </group>
        ),
        mid: (
          <group>
            {[-20, 0, 20].map((x, i) => (
              <group key={i} position={[x, 2, -25]}>
                <mesh><boxGeometry args={[5.5, 13, 3.5]} /><meshStandardMaterial color="#334155" /></mesh>
                <mesh position={[0, 5, 1.8]}><boxGeometry args={[3.8, 0.6, 0.2]} /><meshStandardMaterial color="#22c55e" emissive="#22c55e" emissiveIntensity={0.65} /></mesh>
              </group>
            ))}
          </group>
        ),
      }
    case 'yodaka':
      return {
        far: (
          <group>
            <mesh position={[0, 15, -62]}><circleGeometry args={[7.4, 32]} /><meshBasicMaterial color="#e2e8f0" transparent opacity={0.35} fog={false} depthWrite={false} /></mesh>
            <Peaks color="#0f172a" z={-56} />
          </group>
        ),
        mid: (
          <group>
            {[-18, 18].map((x, i) => (
              <PagodaTier key={i} pos={[x, 1.5 + i * 1.2, -25]} w={12} wallCol="#0f172a" roofCol="#1e293b" glowCol="#fbbf24" />
            ))}
            <PagodaTier pos={[0, 5.5, -30]} w={15} wallCol="#1e293b" roofCol="#020617" glowCol="#38bdf8" />
          </group>
        ),
      }
    case 'saki':
      return {
        far: (
          <group>
            <mesh position={[0, 15, -52]}><boxGeometry args={[140, 1.0, 1.0]} /><meshBasicMaterial color="#334155" /></mesh>
            {[-54, -24, 24, 54].map((x, i) => (
              <mesh key={i} position={[x, -12, -52]}><boxGeometry args={[1.4, 56, 1.4]} /><meshBasicMaterial color="#334155" /></mesh>
            ))}
            <group ref={driftRef}>
              {[-34, -18, 0, 18, 34].map((x, i) => (
                <mesh key={i} position={[x, 4, -48]}><coneGeometry args={[4.4, 32, 8, 1, true]} /><meshBasicMaterial color={i % 2 === 0 ? '#f43f5e' : '#fde047'} transparent opacity={0.14} blending={THREE.AdditiveBlending} depthWrite={false} fog={false} /></mesh>
              ))}
            </group>
          </group>
        ),
        mid: (
          <group>
            {[-20, 20].map((x, i) => (
              <group key={i} position={[x, 3, -24]}>
                <mesh><boxGeometry args={[4.8, 11, 3.0]} /><meshStandardMaterial color="#1e1b4b" /></mesh>
                <mesh position={[0, 2.2, 1.6]}><torusGeometry args={[1.4, 0.24, 8, 24]} /><meshStandardMaterial color="#f43f5e" emissive="#fb7185" emissiveIntensity={0.9} /></mesh>
                <mesh position={[0, -2.2, 1.6]}><torusGeometry args={[1.6, 0.24, 8, 24]} /><meshStandardMaterial color="#fde047" emissive="#facc15" emissiveIntensity={0.8} /></mesh>
              </group>
            ))}
          </group>
        ),
      }
    case 'kotone':
      return {
        far: (
          <group>
            <Skyline color="#2b1905" altColor="#422006" winColor="#fde047" z={-54} />
            <group ref={driftRef}>
              {[-28, -10, 10, 28].map((x, i) => (
                <mesh key={i} position={[x, 5, -48]}><coneGeometry args={[3.8, 30, 8, 1, true]} /><meshBasicMaterial color="#facc15" transparent opacity={0.15} blending={THREE.AdditiveBlending} depthWrite={false} fog={false} /></mesh>
              ))}
            </group>
          </group>
        ),
        mid: (
          <group>
            <group ref={spinRef} position={[0, 8.5, -28]}>
              <mesh><torusGeometry args={[5.5, 0.28, 8, 5]} /><meshStandardMaterial color="#facc15" emissive="#fde047" emissiveIntensity={0.75} /></mesh>
            </group>
            {[-21, 21].map((x, i) => (
              <mesh key={i} position={[x, 3, -24]}><boxGeometry args={[4.2, 12, 2.8]} /><meshStandardMaterial color="#713f12" emissive="#facc15" emissiveIntensity={0.35} /></mesh>
            ))}
          </group>
        ),
      }
    case 'spe':
      return {
        far: (
          <group>
            <Clouds y={16} z={-46} col="#ffffff" opacity={0.3} />
            {/* 富士山遠景 */}
            <mesh position={[0, -6, -62]}><coneGeometry args={[28, 36, 12]} /><meshBasicMaterial color="#1e3a5f" /></mesh>
            <mesh position={[0, 3.8, -61.8]}><coneGeometry args={[12.5, 16, 12]} /><meshBasicMaterial color="#f8fafc" /></mesh>
          </group>
        ),
        mid: (
          <group>
            {[-20, 20].map((x, i) => (
              <group key={i} position={[x, 3, -25]}>
                <mesh><boxGeometry args={[13, 8, 4.2]} /><meshStandardMaterial color="#1e293b" /></mesh>
                <mesh position={[0, 4.4, 0.5]}><boxGeometry args={[14.5, 0.9, 5.2]} /><meshStandardMaterial color="#f8fafc" /></mesh>
              </group>
            ))}
          </group>
        ),
      }
    case 'suzuka':
      return {
        far: (
          <group>
            <Clouds y={15} z={-46} col="#bbf7d0" opacity={0.2} />
            <Peaks color="#0d3322" ridgeColor="#14532d" z={-56} />
          </group>
        ),
        mid: (
          <group>
            {[-24, -12, 12, 24].map((x, i) => (
              <group key={i} position={[x, 3.5, -24]}>
                <mesh><cylinderGeometry args={[0.35, 0.5, 13, 8]} /><meshStandardMaterial color="#334155" /></mesh>
                <mesh position={[0, 6.6, 0.6]}><boxGeometry args={[3.4, 1.5, 0.9]} /><meshStandardMaterial color="#fef08a" emissive="#fde047" emissiveIntensity={0.9} /></mesh>
              </group>
            ))}
          </group>
        ),
      }
    case 'kaoruko':
      return {
        far: (
          <group>
            <Clouds y={16} z={-48} col="#fbcfe8" opacity={0.22} />
            <Skyline color="#2a1530" altColor="#3b1d36" winColor="#fde68a" z={-52} />
          </group>
        ),
        mid: (
          <group>
            <SakuraTree pos={[-22, -2, -24]} s={1.45} bloomCol="#f9a8d4" />
            <SakuraTree pos={[22, -2, -24]} s={1.45} bloomCol="#fbcfe8" />
          </group>
        ),
      }
    case 'stelle':
      return {
        far: (
          <group>
            <group position={[22, 14, -58]}>
              <mesh><sphereGeometry args={[6.0, 24, 24]} /><meshBasicMaterial color="#facc15" transparent opacity={0.5} fog={false} /></mesh>
              <mesh rotation={[1.2, 0.35, 0]}><torusGeometry args={[10.5, 0.35, 8, 48]} /><meshBasicMaterial color="#fde68a" transparent opacity={0.4} fog={false} /></mesh>
            </group>
            <group ref={spinRef} position={[-20, 12, -56]}>
              <mesh><circleGeometry args={[9, 32]} /><meshBasicMaterial color="#38bdf8" transparent opacity={0.14} blending={THREE.AdditiveBlending} depthWrite={false} fog={false} /></mesh>
              <mesh rotation={[0.5, 0.2, 0]}><torusGeometry args={[13, 0.16, 8, 48]} /><meshBasicMaterial color="#facc15" transparent opacity={0.28} fog={false} /></mesh>
            </group>
          </group>
        ),
        mid: (
          <group>
            {/* 宇宙銀軌與黑塔太空站遠景艦體 */}
            <mesh position={[0, -2.5, -28]}><boxGeometry args={[84, 0.55, 1.2]} /><meshStandardMaterial color="#facc15" emissive="#eab308" emissiveIntensity={0.65} /></mesh>
            {[-20, 20].map((x, i) => (
              <mesh key={i} position={[x, 4, -28]} rotation={[0, 0, Math.PI / 2]}><capsuleGeometry args={[2.2, 9.5, 8, 14]} /><meshStandardMaterial color="#334155" emissive="#38bdf8" emissiveIntensity={0.35} /></mesh>
            ))}
          </group>
        ),
      }
    case 'lumine':
      return {
        far: (
          <group>
            <Clouds y={16} z={-46} col="#ccfbf1" opacity={0.22} />
            <Peaks color="#113838" ridgeColor="#e2e8f0" z={-58} />
          </group>
        ),
        mid: (
          <group>
            <SakuraTree pos={[0, -2, -28]} s={2.1} bloomCol="#22c55e" trunkCol="#78350f" />
            {[-22, 22].map((x, i) => (
              <mesh key={i} position={[x, 3, -24]}><cylinderGeometry args={[1.4, 2.0, 9, 8]} /><meshStandardMaterial color="#64748b" emissive="#5eead4" emissiveIntensity={0.3} /></mesh>
            ))}
          </group>
        ),
      }
    case 'miyabi':
      return {
        far: (
          <group>
            {/* 新艾利都巨大空洞球形穹頂 */}
            <group ref={spinRef} position={[0, 10, -58]}>
              <mesh><sphereGeometry args={[13, 24, 18]} /><meshBasicMaterial color="#164e63" wireframe transparent opacity={0.32} fog={false} /></mesh>
              <mesh><torusGeometry args={[16.5, 0.25, 8, 48]} /><meshBasicMaterial color="#22d3ee" transparent opacity={0.35} fog={false} /></mesh>
            </group>
            <Skyline color="#0c1d2b" altColor="#132d40" winColor="#22d3ee" z={-52} />
          </group>
        ),
        mid: (
          <group>
            {[-22, -10, 10, 22].map((x, i) => (
              <mesh key={i} position={[x, 3 + (i % 2) * 2.5, -24]} rotation={[0.22, 0.4, (i - 1.5) * 0.16]}>
                <boxGeometry args={[3.4, 10, 3.4]} />
                <meshStandardMaterial color="#0f172a" emissive="#22d3ee" emissiveIntensity={0.45} />
              </mesh>
            ))}
          </group>
        ),
      }
    case 'rover':
      return {
        far: (
          <group>
            <Peaks color="#1e293b" ridgeColor="#334155" z={-58} />
          </group>
        ),
        mid: (
          <group>
            {[-20, 20].map((x, i) => <PagodaTier key={i} pos={[x, 2, -26]} w={12} wallCol="#1e293b" roofCol="#ca8a04" glowCol="#fde047" />)}
            <group ref={spinRef} position={[0, 8, -30]}>
              <mesh><torusGeometry args={[5.8, 0.18, 8, 36]} /><meshStandardMaterial color="#facc15" emissive="#eab308" emissiveIntensity={0.65} /></mesh>
            </group>
          </group>
        ),
      }
    case 'rapi':
      return {
        far: (
          <group>
            <Skyline color="#271414" altColor="#3f1d1d" winColor="#ef4444" z={-52} />
          </group>
        ),
        mid: (
          <group>
            {[-22, 0, 22].map((x, i) => (
              <group key={i} position={[x, 2, -25]}>
                <mesh><boxGeometry args={[7.4, 9.5, 4.2]} /><meshStandardMaterial color="#3f3f46" /></mesh>
                <mesh position={[0, 5.2, 0]}><cylinderGeometry args={[0.3, 0.3, 4.5, 6]} /><meshStandardMaterial color="#ef4444" emissive="#dc2626" emissiveIntensity={0.7} /></mesh>
              </group>
            ))}
          </group>
        ),
      }
    case 'akira':
      return {
        far: (
          <group>
            <Clouds y={16} z={-46} col="#fce7f3" opacity={0.28} />
            <Peaks color="#2d1a2c" z={-56} segs={8} />
          </group>
        ),
        mid: (
          <group>
            {[-24, -12, 12, 24].map((x, i) => <SakuraTree key={i} pos={[x, -2, -24 - (i % 2) * 3]} s={1.4} bloomCol="#f472b6" />)}
          </group>
        ),
      }
    case 'hutao':
      return {
        far: (
          <group>
            <mesh position={[-16, 16, -62]}><circleGeometry args={[5.4, 28]} /><meshBasicMaterial color="#fca5a5" transparent opacity={0.28} fog={false} depthWrite={false} /></mesh>
            <Peaks color="#220c11" z={-56} />
          </group>
        ),
        mid: (
          <group>
            <Torii pos={[0, 1.5, -28]} scale={1.55} pillarCol="#7f1d1d" capCol="#18181b" />
            {[-18, 18].map((x, i) => (
              <group key={i} position={[x, 2, -22]}>
                <mesh><boxGeometry args={[2.0, 7.5, 2.0]} /><meshStandardMaterial color="#271216" /></mesh>
                <mesh position={[0, 4.5, 0]}><sphereGeometry args={[1.3, 12, 12]} /><meshStandardMaterial color="#ef4444" emissive="#f97316" emissiveIntensity={0.9} /></mesh>
              </group>
            ))}
          </group>
        ),
      }
    case 'seija':
      return {
        far: (
          <group>
            {/* 血紅逆轉滿月 ＋ 倒懸赤紅山巒（取代單調黑三角！） */}
            <mesh position={[0, 15, -62]}><circleGeometry args={[9.0, 32]} /><meshBasicMaterial color="#f43f5e" transparent opacity={0.42} fog={false} depthWrite={false} /></mesh>
            <mesh position={[0, 15, -62.4]}><ringGeometry args={[10.2, 10.9, 36]} /><meshBasicMaterial color="#fb7185" transparent opacity={0.32} fog={false} /></mesh>
            <Peaks y={-10} z={-56} color="#3b071c" ridgeColor="#500724" inv />
          </group>
        ),
        mid: (
          <group>
            {/* 立體倒懸輝針城天守閣 ＋ 兩側倒掛紅鳥居與懸浮逆轉石柱 */}
            <group position={[0, 8.5, -28]} rotation={[Math.PI, 0, 0]}>
              <PagodaTier pos={[0, -2.5, 0]} w={22} wallCol="#311022" roofCol="#881337" glowCol="#38bdf8" />
              <PagodaTier pos={[0, 3.8, 0]} w={15} wallCol="#4c0519" roofCol="#9f1239" glowCol="#fda4af" />
              <PagodaTier pos={[0, 8.5, 0]} w={9.5} wallCol="#1e1b4b" roofCol="#be123c" />
            </group>
            <Torii pos={[-20, 6.2, -24]} scale={1.15} pillarCol="#be123c" capCol="#1e1b4b" inv />
            <Torii pos={[20, 6.2, -24]} scale={1.15} pillarCol="#be123c" capCol="#1e1b4b" inv />
            {[-12, 12].map((x, i) => (
              <mesh key={i} position={[x, 2.5, -22]} rotation={[Math.PI, 0.3, 0]}>
                <cylinderGeometry args={[1.1, 0.7, 9.5, 6]} />
                <meshStandardMaterial color="#4c0519" emissive="#e11d48" emissiveIntensity={0.3} />
              </mesh>
            ))}
          </group>
        ),
      }
    case 'youmu':
      return {
        far: (
          <group>
            <mesh position={[0, 16, -62]}><circleGeometry args={[6.4, 32]} /><meshBasicMaterial color="#d1fae5" transparent opacity={0.34} fog={false} depthWrite={false} /></mesh>
            <Peaks color="#072e28" z={-56} />
          </group>
        ),
        mid: (
          <group>
            <SakuraTree pos={[0, -2, -30]} s={2.35} bloomCol="#f9a8d4" trunkCol="#451a03" />
            <SakuraTree pos={[-22, -3, -24]} s={1.4} bloomCol="#fbcfe8" trunkCol="#451a03" />
            <SakuraTree pos={[22, -3, -24]} s={1.4} bloomCol="#fbcfe8" trunkCol="#451a03" />
          </group>
        ),
      }
    case 'luigi':
      return {
        far: (
          <group>
            <mesh position={[16, 17, -60]}><circleGeometry args={[5.5, 28]} /><meshBasicMaterial color="#fef08a" transparent opacity={0.3} fog={false} depthWrite={false} /></mesh>
            {[-88, -58, -28, 0, 28, 58, 88].map((x, i) => (
              <group key={i} position={[x, -14, -52]}>
                <mesh><boxGeometry args={[9, 44, 4]} /><meshBasicMaterial color="#1e0b3b" /></mesh>
                <mesh position={[0, 25, 0]}><coneGeometry args={[5.8, 12, 4]} /><meshBasicMaterial color="#3b0764" /></mesh>
              </group>
            ))}
          </group>
        ),
        mid: (
          <group>
            {[-18, 0, 18].map((x, i) => (
              <group key={i} position={[x, 3, -25]}>
                <mesh><boxGeometry args={[6.4, 12, 2.2]} /><meshStandardMaterial color="#2e1065" /></mesh>
                <mesh position={[0, 1.5, 1.2]}><boxGeometry args={[3.2, 6.2, 0.2]} /><meshStandardMaterial color="#14532d" emissive="#4ade80" emissiveIntensity={0.6} /></mesh>
              </group>
            ))}
          </group>
        ),
      }
    case 'blinky':
      return {
        far: (
          <group>
            <Skyline color="#170614" altColor="#290822" winColor="#ef4444" z={-54} />
          </group>
        ),
        mid: (
          <group>
            {[-18, 18].map((x, i) => (
              <mesh key={i} position={[x, 4, -24]}><boxGeometry args={[8.5, 1.4, 1.4]} /><meshStandardMaterial color="#1d4ed8" emissive="#ef4444" emissiveIntensity={0.65} /></mesh>
            ))}
            <mesh position={[0, 6.5, -26]}><boxGeometry args={[16, 1.0, 1.0]} /><meshStandardMaterial color="#f472b6" emissive="#ec4899" emissiveIntensity={0.8} /></mesh>
          </group>
        ),
      }
    case 'diddy':
      return {
        far: (
          <group>
            <Peaks color="#291608" ridgeColor="#14532d" z={-56} segs={7} />
          </group>
        ),
        mid: (
          <group>
            {[-22, 0, 22].map((x, i) => <SakuraTree key={i} pos={[x, -2, -25]} s={1.55} bloomCol="#15803d" trunkCol="#78350f" />)}
            <mesh position={[0, -2, -28]}><boxGeometry args={[82, 1.0, 2.4]} /><meshStandardMaterial color="#92400e" /></mesh>
          </group>
        ),
      }
    case 'creeper':
      return {
        far: (
          <group>
            {[-84, -52, -20, 20, 52, 84].map((x, i) => (
              <mesh key={i} position={[x, 0, -56]}><boxGeometry args={[12, 64, 8]} /><meshBasicMaterial color="#0f291c" /></mesh>
            ))}
          </group>
        ),
        mid: (
          <group>
            {[-20, 20].map((x, i) => (
              <group key={i} position={[x, 3, -24]}>
                <mesh><boxGeometry args={[4.4, 14, 4.4]} /><meshStandardMaterial color="#334155" /></mesh>
                <mesh position={[0, 1, 2.3]}><boxGeometry args={[2.0, 2.0, 0.2]} /><meshStandardMaterial color="#4ade80" emissive="#22c55e" emissiveIntensity={0.8} /></mesh>
              </group>
            ))}
          </group>
        ),
      }
    case 'chuck':
      return {
        far: (
          <group>
            <Clouds y={16} z={-46} col="#fef3c7" opacity={0.28} />
            <Peaks color="#243817" z={-56} segs={8} />
          </group>
        ),
        mid: (
          <group>
            {[-20, 20].map((x, i) => (
              <group key={i} position={[x, 2, -24]}>
                <mesh><boxGeometry args={[6.4, 10, 4]} /><meshStandardMaterial color="#92400e" /></mesh>
                <mesh position={[0, 7.2, 0]}><coneGeometry args={[5.2, 4.8, 4]} /><meshStandardMaterial color="#b45309" /></mesh>
              </group>
            ))}
          </group>
        ),
      }
    case 'firefly':
      return {
        far: (
          <group>
            <Skyline color="#0c192c" altColor="#172a46" winColor="#f59e0b" z={-52} />
            <group ref={spinRef} position={[0, 12, -56]}>
              <mesh><torusGeometry args={[13, 0.25, 8, 48]} /><meshBasicMaterial color="#f59e0b" transparent opacity={0.35} fog={false} /></mesh>
            </group>
          </group>
        ),
        mid: (
          <group>
            {[-22, 0, 22].map((x, i) => (
              <group key={i} position={[x, 2 + (i === 1 ? 2 : 0), -26]}>
                <mesh><boxGeometry args={[5.4, 15, 4.0]} /><meshStandardMaterial color="#1e293b" emissive="#5eead4" emissiveIntensity={0.22} /></mesh>
                <mesh position={[0, 4, 2.1]}><boxGeometry args={[3.4, 1.4, 0.2]} /><meshStandardMaterial color="#f59e0b" emissive="#fb923c" emissiveIntensity={0.9} /></mesh>
              </group>
            ))}
          </group>
        ),
      }
    case 'ellen':
      return {
        far: (
          <group>
            <mesh position={[-18, 16, -60]}><circleGeometry args={[5.0, 28]} /><meshBasicMaterial color="#e0f2fe" transparent opacity={0.28} fog={false} depthWrite={false} /></mesh>
            <Skyline color="#0f1c30" altColor="#182a45" winColor="#38bdf8" z={-52} />
          </group>
        ),
        mid: (
          <group>
            {[-20, 20].map((x, i) => (
              <group key={i} position={[x, 2, -24]}>
                <mesh><boxGeometry args={[5.4, 13, 3.8]} /><meshStandardMaterial color="#0f172a" /></mesh>
                <mesh position={[0, 3.5, 2.0]}><boxGeometry args={[3.2, 4.4, 0.2]} /><meshStandardMaterial color={i === 0 ? '#ef4444' : '#38bdf8'} emissive={i === 0 ? '#ef4444' : '#38bdf8'} emissiveIntensity={0.85} /></mesh>
              </group>
            ))}
          </group>
        ),
      }
    case 'jinhsi':
      return {
        far: (
          <group>
            <mesh position={[0, 15, -62]}><circleGeometry args={[7.2, 32]} /><meshBasicMaterial color="#fef08a" transparent opacity={0.32} fog={false} depthWrite={false} /></mesh>
            <Peaks color="#162238" ridgeColor="#334155" z={-56} />
          </group>
        ),
        mid: (
          <group>
            <group ref={spinRef} position={[0, 8.5, -30]}>
              <mesh><torusGeometry args={[7.4, 0.28, 10, 40]} /><meshStandardMaterial color="#fde047" emissive="#eab308" emissiveIntensity={0.75} /></mesh>
              <mesh><torusGeometry args={[4.6, 0.16, 8, 32]} /><meshStandardMaterial color="#fef08a" emissive="#fde047" emissiveIntensity={0.65} /></mesh>
            </group>
            {[-21, 21].map((x, i) => <PagodaTier key={i} pos={[x, 2, -26]} w={11} wallCol="#1e293b" roofCol="#334155" glowCol="#fde047" />)}
          </group>
        ),
      }
    case 'anis':
      return {
        far: (
          <group>
            <Skyline color="#27272a" altColor="#3f3f46" winColor="#fb923c" z={-52} />
          </group>
        ),
        mid: (
          <group>
            {[-20, 20].map((x, i) => (
              <group key={i} position={[x, 2, -24]}>
                <mesh><boxGeometry args={[6.4, 12, 4.2]} /><meshStandardMaterial color="#27272a" /></mesh>
                <mesh position={[0, 6.8, 0]}><cylinderGeometry args={[0.9, 1.1, 2.2, 10]} /><meshStandardMaterial color="#fb923c" emissive="#f97316" emissiveIntensity={0.75} /></mesh>
              </group>
            ))}
          </group>
        ),
      }
    case 'erika':
      return {
        far: (
          <group>
            <mesh position={[16, 16, -60]}><circleGeometry args={[5.2, 28]} /><meshBasicMaterial color="#fef9c3" transparent opacity={0.28} fog={false} depthWrite={false} /></mesh>
            {[-88, -58, -28, 0, 28, 58, 88].map((x, i) => (
              <group key={i} position={[x, -14, -52]}>
                <mesh><boxGeometry args={[8.4, 46, 4]} /><meshBasicMaterial color="#18173c" /></mesh>
                <mesh position={[0, 26, 0]}><coneGeometry args={[5.8, 12, 4]} /><meshBasicMaterial color="#312e81" /></mesh>
              </group>
            ))}
          </group>
        ),
        mid: (
          <group>
            {[-18, 18].map((x, i) => (
              <group key={i} position={[x, 3, -24]}>
                <mesh><boxGeometry args={[4.4, 14, 3.6]} /><meshStandardMaterial color="#1e1b4b" /></mesh>
                <mesh position={[0, 2, 1.9]}><boxGeometry args={[2.2, 6.2, 0.2]} /><meshStandardMaterial color="#38bdf8" emissive="#818cf8" emissiveIntensity={0.6} /></mesh>
              </group>
            ))}
            <mesh position={[0, 8, -28]}><torusGeometry args={[5.4, 0.28, 10, 32]} /><meshStandardMaterial color="#facc15" emissive="#818cf8" emissiveIntensity={0.55} /></mesh>
          </group>
        ),
      }
    case 'vaus':
      return {
        far: (
          <group>
            {[-28, -14, 0, 14, 28].map((y, i) => (
              <mesh key={i} position={[0, y, -58]}><boxGeometry args={[180, 0.45, 0.4]} /><meshBasicMaterial color="#0284c7" transparent opacity={0.4} /></mesh>
            ))}
          </group>
        ),
        mid: (
          <group>
            {[-20, -10, 0, 10, 20].map((x, i) => {
              const col = ['#ef4444', '#facc15', '#22c55e', '#38bdf8', '#a855f7'][i]
              return (
                <group key={i} position={[x, 6.5, -24]}>
                  <mesh><boxGeometry args={[7.2, 2.2, 2.2]} /><meshStandardMaterial color={col} emissive={col} emissiveIntensity={0.6} /></mesh>
                  <mesh position={[0, 3.2, 0]}><boxGeometry args={[7.2, 2.2, 2.2]} /><meshStandardMaterial color={col} emissive={col} emissiveIntensity={0.45} /></mesh>
                </group>
              )
            })}
          </group>
        ),
      }
    default:
      return {
        far: (
          <group>
            <Clouds y={16} z={-46} col="#fce7f3" opacity={0.28} />
            <Peaks color={farTone} ridgeColor={midTone} z={-56} />
          </group>
        ),
        mid: (
          <group>
            {[-22, 22].map((x, i) => <SakuraTree key={i} pos={[x, -2, -24]} s={1.5} bloomCol="#f472b6" />)}
            <mesh position={[0, 5.5, -26]}><torusGeometry args={[7.5, 0.24, 8, 28, Math.PI]} /><meshStandardMaterial color="#9f1239" /></mesh>
          </group>
        ),
      }
  }
}

/** 54 個角色主場專屬的多層景深 3D 天空與遠景地標（施放大招特寫時自動隱藏） */
export function StageBackdrop({ stage }: { stage: StageDef }) {
  const rootRef = useRef<THREE.Group>(null)
  const domeRef = useRef<THREE.Mesh>(null)
  const farRef = useRef<THREE.Group>(null)
  const midRef = useRef<THREE.Group>(null)
  const driftRef = useRef<THREE.Group>(null)
  const spinRef = useRef<THREE.Group>(null)
  const { theme } = stage

  const skyTex = useMemo(() => makeCanonSkyTex(stage.id, theme), [stage.id, theme])
  useEffect(() => () => skyTex.dispose(), [skyTex])

  useFrame((state, dt) => {
    if (!rootRef.current) return
    const sc = ultScene
    rootRef.current.visible = !(sc && performance.now() <= sc.startedAt + sc.durationMs)
    if (domeRef.current) domeRef.current.position.copy(state.camera.position)
    if (farRef.current) farRef.current.position.x = state.camera.position.x * 0.68
    if (midRef.current) midRef.current.position.x = state.camera.position.x * 0.32
    const t = state.clock.elapsedTime
    if (driftRef.current) {
      if (stage.id === 'saki' || stage.id === 'kotone') {
        driftRef.current.children.forEach((ch, idx) => {
          ch.rotation.z = Math.sin(t * (0.9 + idx * 0.15) + idx) * 0.28
        })
      } else {
        driftRef.current.position.x = Math.sin(t * 0.35) * 2.4
      }
    }
    if (spinRef.current) spinRef.current.rotation.z += dt * 0.16
  })

  const layers = useMemo(() => canonLayers(stage, spinRef, driftRef), [stage.id, theme.bg, theme.mainColor, theme.surfaceColor, theme.accentColor])

  return (
    <group ref={rootRef}>
      <mesh ref={domeRef} renderOrder={-10} frustumCulled={false}>
        <sphereGeometry args={[260, DEVICE.touch ? 16 : 32, DEVICE.touch ? 12 : 24]} />
        <meshBasicMaterial map={skyTex} side={THREE.BackSide} fog={false} depthWrite={false} />
      </mesh>
      <group ref={farRef}>{layers.far}</group>
      <group ref={midRef}>{layers.mid}</group>
    </group>
  )
}
