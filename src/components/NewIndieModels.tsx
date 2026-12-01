import { useRef, type RefObject } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import type { CharacterId, FighterId } from '../game/types'
import { StarblastShipMesh } from './StarblastShipMesh'
import { useGameStore } from '../game/store'
import { runtime } from '../game/runtime'
import { getMarchPath } from '../game/skills/blueBoxAndMarchSkills'
import { guardianWeapon, isTedDogKo } from '../game/skills/newIndieCrossoverSkills'

/**
 * 統一 3D 長弓元件：
 *  - 弓身直立於 YZ 平面、弓腹朝前 (+Z)，弓弦垂直沿 Y 軸連接上下弓梢
 *  - 箭矢沿 +Z 軸與弓弦呈 90° 垂直，平時隱藏，僅在拉弓／蓄力／射擊時顯現並向後拉動！
 */
function BowWithDrawArrow({
  id,
  position,
  radius = 0.44,
  tube = 0.028,
  bowColor,
  bowEmissive,
  metalness = 0.75,
  roughness = 0.25,
  stringColor,
  shaftColor,
  shaftEmissive,
  tipColor,
  tipEmissive,
}: {
  id: FighterId
  position: [number, number, number]
  radius?: number
  tube?: number
  bowColor: string
  bowEmissive?: string
  metalness?: number
  roughness?: number
  stringColor: string
  shaftColor: string
  shaftEmissive?: string
  tipColor: string
  tipEmissive?: string
}) {
  const arrowRef = useRef<THREE.Group>(null)
  useFrame(() => {
    if (!arrowRef.current) return
    const f = useGameStore.getState().fighters[id]
    const drawing = !!f && (f.fsm === 'ATTACK_STARTUP' || f.fsm === 'ATTACK_ACTIVE')
    arrowRef.current.visible = drawing
    if (drawing) {
      arrowRef.current.position.z = f.fsm === 'ATTACK_STARTUP' ? -(0.06 + (f.skill?.chargeRatio ?? 0) * 0.16) : 0.06
    }
  })

  return (
    <group position={position}>
      {/* 直立弓身（上下弓梢在 ±Y，弓腹朝前 +Z） */}
      <mesh rotation={[0, -Math.PI / 2, -Math.PI / 2]}>
        <torusGeometry args={[radius, tube, 8, 22, Math.PI]} />
        <meshStandardMaterial
          color={bowColor}
          metalness={metalness}
          roughness={roughness}
          emissive={bowEmissive ?? '#000000'}
          emissiveIntensity={bowEmissive ? 0.4 : 0}
        />
      </mesh>
      {/* 垂直弓弦（沿 Y 軸連接上下弓梢） */}
      <mesh position={[0, 0, 0]}>
        <cylinderGeometry args={[0.008, 0.008, radius * 2, 6]} />
        <meshBasicMaterial color={stringColor} />
      </mesh>
      {/* 箭矢（沿 +Z 與弓弦呈 90° 垂直；平時隱藏，拉弓時出現） */}
      <group ref={arrowRef} visible={false}>
        <mesh position={[0, 0, radius * 0.56]} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.017, 0.017, radius * 1.65, 6]} />
          <meshStandardMaterial
            color={shaftColor}
            emissive={shaftEmissive ?? shaftColor}
            emissiveIntensity={1.35}
          />
        </mesh>
        <mesh position={[0, 0, radius * 1.42]} rotation={[Math.PI / 2, 0, 0]}>
          <coneGeometry args={[0.062, 0.16, 4]} />
          <meshStandardMaterial
            color={tipColor}
            emissive={tipEmissive ?? tipColor}
            emissiveIntensity={1.55}
          />
        </mesh>
      </group>
    </group>
  )
}

export const NEW_INDIE_MODEL_STYLE: Partial<Record<CharacterId, 'sword' | 'spear' | 'martial' | 'mage' | 'gun'>> = {
  hkKnight: 'sword',
  hornet: 'spear',
  penitent: 'sword',
  spongebob: 'martial',
  patrick: 'martial',
  stsFool: 'sword',
  stsRegent: 'mage',
  stsDefect: 'mage',
  stsNecro: 'spear',
  glimmer: 'sword',
  march7th: 'sword',
  tedlutz: 'martial',
  guardian: 'sword',
  siren: 'gun',
  genichiro: 'sword',
  isshin: 'sword',
  molly: 'mage',
  sean: 'sword',
  duncan: 'sword',
  nathaniel: 'mage',
  endor: 'sword',
  sbOdyssey: 'gun',
  sbX3: 'gun',
  sbBastion: 'gun',
  sbAries: 'gun',
  vector: 'gun',
  raidriar: 'sword',
  siris: 'sword',
}

interface Props {
  id: FighterId
  charId: CharacterId
  hideProps?: boolean
  animA: RefObject<THREE.Group>
  animB: RefObject<THREE.Group>
  legL: RefObject<THREE.Group>
  legR: RefObject<THREE.Group>
}

/** 三月七三命途（0=存護・冰／1=巡獵・虛數／2=長夜月・記憶冰）即時切換 3D 模型！ */
function March7thThreeFormModel({ id, hideProps, animA, animB, legL, legR }: Omit<Props, 'charId'>) {
  const b0 = useRef<THREE.Group>(null)
  const b1 = useRef<THREE.Group>(null)
  const b2 = useRef<THREE.Group>(null)
  const aA0 = useRef<THREE.Group>(null)
  const aA1 = useRef<THREE.Group>(null)
  const aA2 = useRef<THREE.Group>(null)
  const aB0 = useRef<THREE.Group>(null)
  const aB1 = useRef<THREE.Group>(null)
  const aB2 = useRef<THREE.Group>(null)
  const lL0 = useRef<THREE.Group>(null)
  const lL1 = useRef<THREE.Group>(null)
  const lL2 = useRef<THREE.Group>(null)
  const lR0 = useRef<THREE.Group>(null)
  const lR1 = useRef<THREE.Group>(null)
  const lR2 = useRef<THREE.Group>(null)
  const memoRef = useRef<THREE.Group>(null)

  useFrame((state) => {
    const p = getMarchPath(id)
    const setVis = (g0: THREE.Group | null, g1: THREE.Group | null, g2: THREE.Group | null) => {
      if (g0) g0.visible = p === 0
      if (g1) g1.visible = p === 1
      if (g2) g2.visible = p === 2
    }
    setVis(b0.current, b1.current, b2.current)
    setVis(aA0.current, aA1.current, aA2.current)
    setVis(aB0.current, aB1.current, aB2.current)
    setVis(lL0.current, lL1.current, lL2.current)
    setVis(lR0.current, lR1.current, lR2.current)
    if (memoRef.current && p === 2) {
      const t = state.clock.elapsedTime
      memoRef.current.position.y = 0.42 + Math.sin(t * 3.4) * 0.1
      memoRef.current.rotation.y = Math.sin(t * 2.1) * 0.35
    }
  })

  return (
    <group>
      {/* ════════ 形態 0：存護・冰（水手白衣＋天藍披肩＋深藍百褶裙＋腰間青色相機＋六相冰弓） ════════ */}
      <group ref={b0}>
        {/* 頭部與粉櫻短髮 */}
        <mesh position={[0, 0.44, 0]}><sphereGeometry args={[0.2, 16, 14]} /><meshStandardMaterial color="#ffe4d6" roughness={0.5} /></mesh>
        <mesh position={[0, 0.48, -0.02]}><sphereGeometry args={[0.22, 16, 14]} /><meshStandardMaterial color="#f9a8d4" roughness={0.45} /></mesh>
        {/* 粉櫻側髮與瀏海 */}
        <mesh position={[-0.17, 0.34, 0.04]} rotation={[0, 0, 0.15]}><capsuleGeometry args={[0.06, 0.18, 4, 8]} /><meshStandardMaterial color="#f9a8d4" /></mesh>
        <mesh position={[0.17, 0.34, 0.04]} rotation={[0, 0, -0.15]}><capsuleGeometry args={[0.06, 0.18, 4, 8]} /><meshStandardMaterial color="#f9a8d4" /></mesh>
        {/* 左側天藍十字髮夾 */}
        <mesh position={[-0.16, 0.56, 0.12]} rotation={[0, 0, 0.35]}><boxGeometry args={[0.11, 0.032, 0.025]} /><meshStandardMaterial color="#38bdf8" emissive="#0284c7" emissiveIntensity={0.35} /></mesh>
        <mesh position={[-0.16, 0.56, 0.12]} rotation={[0, 0, -0.35]}><boxGeometry args={[0.11, 0.032, 0.025]} /><meshStandardMaterial color="#f8fafc" /></mesh>
        {/* 雙眼（藍粉漸層） */}
        <mesh position={[-0.07, 0.44, 0.185]}><sphereGeometry args={[0.032, 8, 8]} /><meshBasicMaterial color="#38bdf8" /></mesh>
        <mesh position={[0.07, 0.44, 0.185]}><sphereGeometry args={[0.032, 8, 8]} /><meshBasicMaterial color="#f472b6" /></mesh>
        {/* 白色水手上衣＋天藍披肩與胸前蝴蝶結 */}
        <mesh position={[0, 0.04, 0]}><cylinderGeometry args={[0.16, 0.19, 0.42, 12]} /><meshStandardMaterial color="#f8fafc" roughness={0.45} /></mesh>
        <mesh position={[0, 0.16, 0]}><cylinderGeometry args={[0.22, 0.24, 0.16, 12]} /><meshStandardMaterial color="#38bdf8" roughness={0.4} /></mesh>
        <mesh position={[0, 0.1, 0.17]}><boxGeometry args={[0.14, 0.08, 0.05]} /><meshStandardMaterial color="#0ea5e9" /></mesh>
        {/* 深藍百褶裙＋白邊 */}
        <mesh position={[0, -0.22, 0]}><coneGeometry args={[0.29, 0.32, 14]} /><meshStandardMaterial color="#1e3a8a" roughness={0.5} /></mesh>
        <mesh position={[0, -0.36, 0]} rotation={[Math.PI / 2, 0, 0]}><torusGeometry args={[0.28, 0.018, 6, 18]} /><meshStandardMaterial color="#f8fafc" /></mesh>
        {/* 腰間青色拍立得相機 */}
        <group position={[-0.22, -0.1, 0.12]} rotation={[0, 0.4, -0.18]}>
          <mesh><boxGeometry args={[0.14, 0.1, 0.07]} /><meshStandardMaterial color="#22d3ee" roughness={0.3} /></mesh>
          <mesh position={[0, 0, 0.04]} rotation={[Math.PI / 2, 0, 0]}><cylinderGeometry args={[0.034, 0.034, 0.03, 10]} /><meshStandardMaterial color="#0f172a" metalness={0.7} /></mesh>
        </group>
      </group>

      {/* ════════ 形態 1：巡獵・虛數（仙舟雙丸子熊耳頭＋紅緞帶＋緋紅仙舟武服＋雙劍） ════════ */}
      <group ref={b1} visible={false}>
        <mesh position={[0, 0.44, 0]}><sphereGeometry args={[0.2, 16, 14]} /><meshStandardMaterial color="#ffe4d6" roughness={0.5} /></mesh>
        <mesh position={[0, 0.48, -0.02]}><sphereGeometry args={[0.22, 16, 14]} /><meshStandardMaterial color="#fbcfe8" roughness={0.45} /></mesh>
        {/* 招牌雙熊耳粉髮丸子＋銀鈴＋飄揚紅緞帶 */}
        <mesh position={[-0.16, 0.66, 0]}><sphereGeometry args={[0.085, 10, 10]} /><meshStandardMaterial color="#f9a8d4" /></mesh>
        <mesh position={[0.16, 0.66, 0]}><sphereGeometry args={[0.085, 10, 10]} /><meshStandardMaterial color="#f9a8d4" /></mesh>
        <mesh position={[0.21, 0.63, 0.04]}><sphereGeometry args={[0.03, 8, 8]} /><meshStandardMaterial color="#e2e8f0" metalness={0.85} /></mesh>
        <mesh position={[0.14, 0.56, -0.18]} rotation={[0.55, 0.2, -0.35]}><boxGeometry args={[0.05, 0.42, 0.015]} /><meshStandardMaterial color="#dc2626" /></mesh>
        <mesh position={[0.04, 0.52, -0.2]} rotation={[0.65, -0.15, -0.18]}><boxGeometry args={[0.045, 0.36, 0.015]} /><meshStandardMaterial color="#ef4444" /></mesh>
        {/* 雙眼（藍粉） */}
        <mesh position={[-0.07, 0.44, 0.185]}><sphereGeometry args={[0.032, 8, 8]} /><meshBasicMaterial color="#38bdf8" /></mesh>
        <mesh position={[0.07, 0.44, 0.185]}><sphereGeometry args={[0.032, 8, 8]} /><meshBasicMaterial color="#ec4899" /></mesh>
        {/* 仙舟棕金中衣＋緋紅短褂＋藍白雲紋腰帶 */}
        <mesh position={[0, 0.04, 0]}><cylinderGeometry args={[0.16, 0.18, 0.4, 12]} /><meshStandardMaterial color="#573b2c" roughness={0.5} /></mesh>
        <mesh position={[0, 0.12, -0.02]}><cylinderGeometry args={[0.22, 0.24, 0.24, 12]} /><meshStandardMaterial color="#dc2626" roughness={0.4} /></mesh>
        <mesh position={[0, 0.15, 0.15]}><boxGeometry args={[0.12, 0.18, 0.05]} /><meshStandardMaterial color="#f8fafc" /></mesh>
        <mesh position={[0, -0.08, 0]}><cylinderGeometry args={[0.19, 0.19, 0.07, 12]} /><meshStandardMaterial color="#38bdf8" /></mesh>
        {/* 黑粉層次武俠裙＋長藍飄帶 */}
        <mesh position={[0, -0.23, 0]}><coneGeometry args={[0.28, 0.3, 14]} /><meshStandardMaterial color="#27272a" roughness={0.5} /></mesh>
        <mesh position={[0, -0.26, 0.04]}><coneGeometry args={[0.25, 0.22, 12]} /><meshStandardMaterial color="#f472b6" roughness={0.45} /></mesh>
        <mesh position={[-0.18, -0.22, -0.14]} rotation={[0.45, 0, 0.3]}><boxGeometry args={[0.06, 0.48, 0.015]} /><meshStandardMaterial color="#7dd3fc" /></mesh>
      </group>

      {/* ════════ 形態 2：長夜月・記憶冰（哥德黑紅洋裝大衣＋黑紅蝴蝶結冠冕＋赤瞳＋浮空憶靈「長夜」） ════════ */}
      <group ref={b2} visible={false}>
        <mesh position={[0, 0.44, 0]}><sphereGeometry args={[0.2, 16, 14]} /><meshStandardMaterial color="#fff1f2" roughness={0.45} /></mesh>
        <mesh position={[0, 0.48, -0.02]}><sphereGeometry args={[0.22, 16, 14]} /><meshStandardMaterial color="#f5d0fe" roughness={0.4} /></mesh>
        {/* 哥德黑紅冠冕蝴蝶結＋背後長飄粉紫緞帶髮尾 */}
        <mesh position={[0, 0.69, 0.05]} rotation={[0, 0, 0.28]}><boxGeometry args={[0.18, 0.08, 0.05]} /><meshStandardMaterial color="#18181b" /></mesh>
        <mesh position={[0, 0.69, 0.05]} rotation={[0, 0, -0.28]}><boxGeometry args={[0.18, 0.08, 0.05]} /><meshStandardMaterial color="#9f1239" /></mesh>
        <mesh position={[0, 0.72, 0.08]}><octahedronGeometry args={[0.045, 0]} /><meshStandardMaterial color="#e11d48" emissive="#e11d48" emissiveIntensity={1.2} /></mesh>
        <mesh position={[-0.14, 0.42, -0.22]} rotation={[0.55, 0, 0.25]}><boxGeometry args={[0.09, 0.64, 0.02]} /><meshStandardMaterial color="#e879f9" emissive="#a855f7" emissiveIntensity={0.35} /></mesh>
        <mesh position={[0.14, 0.42, -0.22]} rotation={[0.55, 0, -0.25]}><boxGeometry args={[0.09, 0.64, 0.02]} /><meshStandardMaterial color="#f0abfc" emissive="#c084fc" emissiveIntensity={0.35} /></mesh>
        {/* 發光赤紅雙眼 */}
        <mesh position={[-0.07, 0.44, 0.185]}><sphereGeometry args={[0.032, 8, 8]} /><meshBasicMaterial color="#e11d48" /></mesh>
        <mesh position={[0.07, 0.44, 0.185]}><sphereGeometry args={[0.032, 8, 8]} /><meshBasicMaterial color="#e11d48" /></mesh>
        {/* 哥德黑紅洋裝大衣＋銀色腰鍊＋純白荷葉下擺 */}
        <mesh position={[0, 0.04, 0]}><cylinderGeometry args={[0.16, 0.2, 0.44, 12]} /><meshStandardMaterial color="#18181b" roughness={0.35} /></mesh>
        <mesh position={[0, 0.06, 0.16]}><boxGeometry args={[0.05, 0.34, 0.03]} /><meshStandardMaterial color="#9f1239" /></mesh>
        <mesh position={[0, -0.1, 0]} rotation={[Math.PI / 2, 0, 0]}><torusGeometry args={[0.2, 0.016, 6, 16]} /><meshStandardMaterial color="#e2e8f0" metalness={0.9} /></mesh>
        <mesh position={[0, -0.24, 0]}><coneGeometry args={[0.3, 0.34, 14]} /><meshStandardMaterial color="#18181b" roughness={0.4} /></mesh>
        <mesh position={[0, -0.36, 0]}><coneGeometry args={[0.33, 0.16, 14]} /><meshStandardMaterial color="#f1f5f9" roughness={0.5} /></mesh>
        {/* 浮空憶靈「長夜」（發光粉紫蝶翼水母） */}
        <group ref={memoRef} position={[-0.54, 0.42, -0.1]}>
          <mesh><sphereGeometry args={[0.1, 10, 10]} /><meshStandardMaterial color="#f5d0fe" emissive="#c084fc" emissiveIntensity={1.4} transparent opacity={0.9} /></mesh>
          <mesh position={[-0.14, 0.06, 0]} rotation={[0, 0, 0.5]} scale={[1.4, 0.8, 0.18]}><sphereGeometry args={[0.14, 10, 8]} /><meshStandardMaterial color="#e9d5ff" emissive="#a855f7" emissiveIntensity={1.1} transparent opacity={0.82} /></mesh>
          <mesh position={[0.14, 0.06, 0]} rotation={[0, 0, -0.5]} scale={[1.4, 0.8, 0.18]}><sphereGeometry args={[0.14, 10, 8]} /><meshStandardMaterial color="#f5d0fe" emissive="#ec4899" emissiveIntensity={1.1} transparent opacity={0.82} /></mesh>
          <mesh position={[0, -0.18, 0]}><coneGeometry args={[0.06, 0.24, 8]} /><meshStandardMaterial color="#e11d48" emissive="#e11d48" emissiveIntensity={0.9} /></mesh>
        </group>
      </group>

      {/* ════════ 右手 animA（隨命途切換：六相冰弓／仙舟紅刃劍／記憶赤晶） ════════ */}
      <group ref={animA} position={[0.24, 0.1, 0]}>
        <group ref={aA0}>
          <mesh position={[0, -0.14, 0]}><capsuleGeometry args={[0.048, 0.22, 4, 8]} /><meshStandardMaterial color="#f8fafc" /></mesh>
          {!hideProps && (
            <BowWithDrawArrow
              id={id}
              position={[0.02, -0.2, 0.14]}
              radius={0.42}
              tube={0.028}
              bowColor="#38bdf8"
              bowEmissive="#0284c7"
              stringColor="#e0f2fe"
              shaftColor="#bae6fd"
              shaftEmissive="#38bdf8"
              tipColor="#ffffff"
              tipEmissive="#7dd3fc"
            />
          )}
        </group>
        <group ref={aA1} visible={false}>
          <mesh position={[0, -0.14, 0]}><capsuleGeometry args={[0.052, 0.22, 4, 8]} /><meshStandardMaterial color="#f8fafc" /></mesh>
          {!hideProps && (
            <group position={[0, -0.22, 0.1]} rotation={[1.05, 0, 0]}>
              <mesh position={[0, 0.42, 0]}><boxGeometry args={[0.055, 0.84, 0.018]} /><meshStandardMaterial color="#f8fafc" metalness={0.9} roughness={0.15} /></mesh>
              <mesh position={[0, 0.42, 0.012]}><boxGeometry args={[0.022, 0.78, 0.01]} /><meshStandardMaterial color="#dc2626" emissive="#dc2626" emissiveIntensity={0.6} /></mesh>
              <mesh position={[0, 0, 0]}><boxGeometry args={[0.16, 0.04, 0.05]} /><meshStandardMaterial color="#facc15" metalness={0.85} /></mesh>
            </group>
          )}
        </group>
        <group ref={aA2} visible={false}>
          <mesh position={[0, -0.14, 0]}><capsuleGeometry args={[0.048, 0.22, 4, 8]} /><meshStandardMaterial color="#18181b" /></mesh>
          {!hideProps && (
            <mesh position={[0, -0.24, 0.14]} rotation={[0.4, 0.4, 0]}><octahedronGeometry args={[0.11, 0]} /><meshStandardMaterial color="#f43f5e" emissive="#e11d48" emissiveIntensity={1.3} /></mesh>
          )}
        </group>
      </group>

      {/* ════════ 左手 animB（隨命途切換：白袖／仙舟冰藍副劍／黑手套） ════════ */}
      <group ref={animB} position={[-0.24, 0.1, 0]}>
        <group ref={aB0}>
          <mesh position={[0, -0.14, 0]}><capsuleGeometry args={[0.048, 0.22, 4, 8]} /><meshStandardMaterial color="#f8fafc" /></mesh>
        </group>
        <group ref={aB1} visible={false}>
          <mesh position={[0, -0.14, 0]}><capsuleGeometry args={[0.052, 0.22, 4, 8]} /><meshStandardMaterial color="#f8fafc" /></mesh>
          {!hideProps && (
            <group position={[0, -0.22, 0.08]} rotation={[-1.05, 0, 0]}>
              <mesh position={[0, 0.36, 0]}><boxGeometry args={[0.05, 0.72, 0.018]} /><meshStandardMaterial color="#e0f2fe" metalness={0.85} roughness={0.18} /></mesh>
              <mesh position={[0, 0.36, 0.012]}><boxGeometry args={[0.02, 0.66, 0.01]} /><meshStandardMaterial color="#38bdf8" emissive="#0ea5e9" emissiveIntensity={0.65} /></mesh>
              <mesh position={[0, 0, 0]}><boxGeometry args={[0.14, 0.036, 0.045]} /><meshStandardMaterial color="#7dd3fc" metalness={0.8} /></mesh>
            </group>
          )}
        </group>
        <group ref={aB2} visible={false}>
          <mesh position={[0, -0.14, 0]}><capsuleGeometry args={[0.048, 0.22, 4, 8]} /><meshStandardMaterial color="#18181b" /></mesh>
        </group>
      </group>

      {/* ════════ 雙腿 legL / legR（隨命途切換靴色） ════════ */}
      <group ref={legL} position={[-0.1, -0.34, 0]}>
        <group ref={lL0}>
          <mesh position={[0, -0.12, 0]}><capsuleGeometry args={[0.052, 0.2, 4, 8]} /><meshStandardMaterial color="#ffe4d6" /></mesh>
          <mesh position={[0, -0.24, 0.02]}><boxGeometry args={[0.1, 0.11, 0.14]} /><meshStandardMaterial color="#1e3a8a" /></mesh>
        </group>
        <group ref={lL1} visible={false}>
          <mesh position={[0, -0.12, 0]}><capsuleGeometry args={[0.052, 0.2, 4, 8]} /><meshStandardMaterial color="#f8fafc" /></mesh>
          <mesh position={[0, -0.24, 0.02]}><boxGeometry args={[0.1, 0.11, 0.14]} /><meshStandardMaterial color="#27272a" /></mesh>
        </group>
        <group ref={lL2} visible={false}>
          <mesh position={[0, -0.12, 0]}><capsuleGeometry args={[0.052, 0.2, 4, 8]} /><meshStandardMaterial color="#fff1f2" /></mesh>
          <mesh position={[0, -0.24, 0.02]}><boxGeometry args={[0.1, 0.12, 0.14]} /><meshStandardMaterial color="#4c0519" /></mesh>
        </group>
      </group>
      <group ref={legR} position={[0.1, -0.34, 0]}>
        <group ref={lR0}>
          <mesh position={[0, -0.12, 0]}><capsuleGeometry args={[0.052, 0.2, 4, 8]} /><meshStandardMaterial color="#ffe4d6" /></mesh>
          <mesh position={[0, -0.24, 0.02]}><boxGeometry args={[0.1, 0.11, 0.14]} /><meshStandardMaterial color="#1e3a8a" /></mesh>
        </group>
        <group ref={lR1} visible={false}>
          <mesh position={[0, -0.12, 0]}><capsuleGeometry args={[0.052, 0.2, 4, 8]} /><meshStandardMaterial color="#f8fafc" /></mesh>
          <mesh position={[0, -0.24, 0.02]}><boxGeometry args={[0.1, 0.11, 0.14]} /><meshStandardMaterial color="#27272a" /></mesh>
        </group>
        <group ref={lR2} visible={false}>
          <mesh position={[0, -0.12, 0]}><capsuleGeometry args={[0.052, 0.2, 4, 8]} /><meshStandardMaterial color="#fff1f2" /></mesh>
          <mesh position={[0, -0.24, 0.02]}><boxGeometry args={[0.1, 0.12, 0.14]} /><meshStandardMaterial color="#4c0519" /></mesh>
        </group>
      </group>
    </group>
  )
}

/** Subway Surfers 保安 Ted Lutz（圓胖橄欖綠制服＋黑八字鬍＋大橘鼻＋遮眼警帽）與米白紅刺項圈警犬 Dog！ */
function TedLutzModel({ id, hideProps, animA, animB, legL, legR }: Omit<Props, 'charId'>) {
  const dogRef = useRef<THREE.Group>(null)
  useFrame((state) => {
    if (dogRef.current) {
      // 當 Dog 分離到場上作戰、或在本條命已被擊飛出界陣亡時，隱藏身旁這隻！
      const ownerF = useGameStore.getState().fighters[id]
      const separated = runtime.summons.some((s) => s.owner === id && s.label === 'Dog')
      const dead = !!ownerF && isTedDogKo(id, ownerF.stocks, runtime.stageTime)
      dogRef.current.visible = !separated && !dead
      if (!separated && !dead) {
        const t = state.clock.elapsedTime
        dogRef.current.position.y = -0.38 + Math.abs(Math.sin(t * 7.5)) * 0.06
        dogRef.current.rotation.z = Math.sin(t * 7.5) * 0.06
      }
    }
  })

  return (
    <group>
      {/* 圓胖橄欖綠保安上衣大肚子 */}
      <mesh position={[0, 0.0, 0]} scale={[1.18, 1.05, 1.08]}><sphereGeometry args={[0.34, 16, 14]} /><meshStandardMaterial color="#7c942d" roughness={0.65} /></mesh>
      {/* 淺綠寬大翻領＋黑領帶＋中線拉鍊 */}
      <mesh position={[-0.1, 0.3, 0.18]} rotation={[0.2, 0, -0.35]}><boxGeometry args={[0.16, 0.12, 0.06]} /><meshStandardMaterial color="#bef264" roughness={0.6} /></mesh>
      <mesh position={[0.1, 0.3, 0.18]} rotation={[0.2, 0, 0.35]}><boxGeometry args={[0.16, 0.12, 0.06]} /><meshStandardMaterial color="#bef264" roughness={0.6} /></mesh>
      <mesh position={[0, 0.22, 0.29]}><boxGeometry args={[0.075, 0.18, 0.03]} /><meshStandardMaterial color="#18181b" /></mesh>
      <mesh position={[0, -0.02, 0.35]}><boxGeometry args={[0.02, 0.42, 0.02]} /><meshStandardMaterial color="#365314" /></mesh>
      {/* 雙胸口袋＋淺綠袋蓋 */}
      <mesh position={[-0.18, 0.08, 0.31]} rotation={[0, -0.28, 0]}><boxGeometry args={[0.14, 0.13, 0.04]} /><meshStandardMaterial color="#65a30d" /></mesh>
      <mesh position={[-0.18, 0.14, 0.32]} rotation={[0, -0.28, 0]}><boxGeometry args={[0.15, 0.045, 0.045]} /><meshStandardMaterial color="#bef264" /></mesh>
      <mesh position={[0.18, 0.08, 0.31]} rotation={[0, 0.28, 0]}><boxGeometry args={[0.14, 0.13, 0.04]} /><meshStandardMaterial color="#65a30d" /></mesh>
      <mesh position={[0.18, 0.14, 0.32]} rotation={[0, 0.28, 0]}><boxGeometry args={[0.15, 0.045, 0.045]} /><meshStandardMaterial color="#bef264" /></mesh>
      {/* 圓厚下巴頭部＋大橘鼻＋招牌厚黑八字鬍 */}
      <mesh position={[0, 0.5, 0.02]} scale={[0.92, 1.12, 0.95]}><sphereGeometry args={[0.2, 14, 12]} /><meshStandardMaterial color="#f5a962" roughness={0.55} /></mesh>
      <mesh position={[0, 0.56, 0.21]} scale={[1.15, 0.85, 1.0]}><sphereGeometry args={[0.068, 10, 10]} /><meshStandardMaterial color="#ea580c" roughness={0.45} /></mesh>
      <mesh position={[0, 0.49, 0.18]} rotation={[0.12, 0, 0]} scale={[1.45, 0.48, 0.55]}><boxGeometry args={[0.22, 0.12, 0.1]} /><meshStandardMaterial color="#18181b" roughness={0.6} /></mesh>
      {/* 橄欖綠保安大盤帽＋漆黑遮眼帽簷 */}
      <mesh position={[0, 0.72, 0]}><cylinderGeometry args={[0.23, 0.19, 0.16, 12]} /><meshStandardMaterial color="#65a30d" roughness={0.55} /></mesh>
      <mesh position={[0, 0.62, 0.12]} rotation={[0.22, 0, 0]}><cylinderGeometry args={[0.22, 0.23, 0.045, 12]} /><meshStandardMaterial color="#18181b" roughness={0.25} /></mesh>
      {/* 棕色褲子腰部＋銀皮帶扣 */}
      <mesh position={[0, -0.32, 0]}><cylinderGeometry args={[0.28, 0.22, 0.18, 12]} /><meshStandardMaterial color="#78350f" roughness={0.65} /></mesh>
      <mesh position={[0, -0.25, 0.26]}><boxGeometry args={[0.1, 0.06, 0.04]} /><meshStandardMaterial color="#cbd5e1" metalness={0.8} /></mesh>
      {/* 雙手＋手電筒 */}
      <group ref={animA} position={[0.38, 0.14, 0]}>
        <mesh position={[0, -0.14, 0]}><capsuleGeometry args={[0.085, 0.22, 4, 8]} /><meshStandardMaterial color="#65a30d" /></mesh>
        <mesh position={[0, -0.28, 0]}><sphereGeometry args={[0.068, 10, 10]} /><meshStandardMaterial color="#f5a962" /></mesh>
        {!hideProps && (
          <group position={[0, -0.3, 0.14]} rotation={[Math.PI / 2, 0, 0]}>
            <mesh><cylinderGeometry args={[0.042, 0.032, 0.3, 10]} /><meshStandardMaterial color="#18181b" metalness={0.7} /></mesh>
            <mesh position={[0, 0.16, 0]}><cylinderGeometry args={[0.056, 0.042, 0.06, 10]} /><meshStandardMaterial color="#fef08a" emissive="#facc15" emissiveIntensity={1.2} /></mesh>
          </group>
        )}
      </group>
      <group ref={animB} position={[-0.38, 0.14, 0]}>
        <mesh position={[0, -0.14, 0]}><capsuleGeometry args={[0.085, 0.22, 4, 8]} /><meshStandardMaterial color="#65a30d" /></mesh>
        <mesh position={[0, -0.28, 0]}><sphereGeometry args={[0.068, 10, 10]} /><meshStandardMaterial color="#f5a962" /></mesh>
      </group>
      {/* 棕色褲管與深色皮靴 */}
      <group ref={legL} position={[-0.14, -0.38, 0]}>
        <mesh position={[0, -0.12, 0]}><capsuleGeometry args={[0.068, 0.18, 4, 8]} /><meshStandardMaterial color="#78350f" /></mesh>
        <mesh position={[0, -0.24, 0.04]}><boxGeometry args={[0.12, 0.1, 0.18]} /><meshStandardMaterial color="#27272a" /></mesh>
      </group>
      <group ref={legR} position={[0.14, -0.38, 0]}>
        <mesh position={[0, -0.12, 0]}><capsuleGeometry args={[0.068, 0.18, 4, 8]} /><meshStandardMaterial color="#78350f" /></mesh>
        <mesh position={[0, -0.24, 0.04]}><boxGeometry args={[0.12, 0.1, 0.18]} /><meshStandardMaterial color="#27272a" /></mesh>
      </group>
      {/* 身旁忠犬搭檔 Dog：米白色尖耳牛頭梗＋招牌紅色尖刺項圈！ */}
      <group ref={dogRef} position={[-0.56, -0.38, 0.16]}>
        <mesh position={[0, 0, -0.06]} rotation={[Math.PI / 2, 0, 0]}><capsuleGeometry args={[0.11, 0.2, 6, 10]} /><meshStandardMaterial color="#f5efe0" roughness={0.6} /></mesh>
        {/* 頭部與長鼻口 */}
        <mesh position={[0, 0.14, 0.14]} scale={[0.95, 0.9, 1.25]}><sphereGeometry args={[0.11, 12, 10]} /><meshStandardMaterial color="#f5efe0" roughness={0.55} /></mesh>
        <mesh position={[0, 0.12, 0.27]}><sphereGeometry args={[0.032, 8, 8]} /><meshStandardMaterial color="#18181b" /></mesh>
        {/* 尖豎雙耳 */}
        <mesh position={[-0.075, 0.26, 0.09]} rotation={[0.1, 0, 0.2]}><coneGeometry args={[0.042, 0.14, 6]} /><meshStandardMaterial color="#f5efe0" /></mesh>
        <mesh position={[0.075, 0.26, 0.09]} rotation={[0.1, 0, -0.2]}><coneGeometry args={[0.042, 0.14, 6]} /><meshStandardMaterial color="#f5efe0" /></mesh>
        {/* 兇狠雙眼 */}
        <mesh position={[-0.048, 0.17, 0.22]}><sphereGeometry args={[0.02, 8, 8]} /><meshBasicMaterial color="#18181b" /></mesh>
        <mesh position={[0.048, 0.17, 0.22]}><sphereGeometry args={[0.02, 8, 8]} /><meshBasicMaterial color="#18181b" /></mesh>
        {/* 紅色尖刺項圈 */}
        <mesh position={[0, 0.07, 0.08]} rotation={[Math.PI / 2.4, 0, 0]}><torusGeometry args={[0.105, 0.026, 8, 16]} /><meshStandardMaterial color="#dc2626" roughness={0.35} /></mesh>
        <mesh position={[-0.11, 0.07, 0.09]} rotation={[0, 0, Math.PI / 2]}><coneGeometry args={[0.02, 0.055, 6]} /><meshStandardMaterial color="#e2e8f0" metalness={0.9} /></mesh>
        <mesh position={[0.11, 0.07, 0.09]} rotation={[0, 0, -Math.PI / 2]}><coneGeometry args={[0.02, 0.055, 6]} /><meshStandardMaterial color="#e2e8f0" metalness={0.9} /></mesh>
        {/* 四條短腿 */}
        <mesh position={[-0.07, -0.14, 0.04]}><cylinderGeometry args={[0.028, 0.024, 0.16, 6]} /><meshStandardMaterial color="#e7dcc6" /></mesh>
        <mesh position={[0.07, -0.14, 0.04]}><cylinderGeometry args={[0.028, 0.024, 0.16, 6]} /><meshStandardMaterial color="#e7dcc6" /></mesh>
        <mesh position={[-0.07, -0.14, -0.14]}><cylinderGeometry args={[0.028, 0.024, 0.16, 6]} /><meshStandardMaterial color="#e7dcc6" /></mesh>
        <mesh position={[0.07, -0.14, -0.14]}><cylinderGeometry args={[0.028, 0.024, 0.16, 6]} /><meshStandardMaterial color="#e7dcc6" /></mesh>
      </group>
    </group>
  )
}

/** 守望傳說守護者騎士雙武器型態（0=利貝拉單手劍＆紅白金十字大盾／1=利貝拉 Type.B 雷霆長弓＆背後箭筒）即時切換 3D 模型！ */
function GuardianTwoFormModel({ id, hideProps, animA, animB, legL, legR }: Omit<Props, 'charId'>) {
  const b0 = useRef<THREE.Group>(null)
  const b1 = useRef<THREE.Group>(null)
  const aA0 = useRef<THREE.Group>(null)
  const aA1 = useRef<THREE.Group>(null)
  const aB0 = useRef<THREE.Group>(null)
  const aB1 = useRef<THREE.Group>(null)

  useFrame(() => {
    const isBow = guardianWeapon[id] === 1
    if (b0.current) b0.current.visible = !isBow
    if (b1.current) b1.current.visible = isBow
    if (aA0.current) aA0.current.visible = !isBow
    if (aA1.current) aA1.current.visible = isBow
    if (aB0.current) aB0.current.visible = !isBow
    if (aB1.current) aB1.current.visible = isBow
  })

  return (
    <group>
      {/* 共用頭部：金髮、翠綠雙眼、銀白開面騎士頭盔與飄揚紅羽飾 */}
      <mesh position={[0, 0.44, 0]}><sphereGeometry args={[0.2, 16, 14]} /><meshStandardMaterial color="#ffe4d6" roughness={0.5} /></mesh>
      <mesh position={[0, 0.46, -0.04]}><sphereGeometry args={[0.22, 14, 12]} /><meshStandardMaterial color="#fde047" roughness={0.45} /></mesh>
      <mesh position={[-0.07, 0.44, 0.185]}><sphereGeometry args={[0.032, 8, 8]} /><meshBasicMaterial color="#22c55e" /></mesh>
      <mesh position={[0.07, 0.44, 0.185]}><sphereGeometry args={[0.032, 8, 8]} /><meshBasicMaterial color="#22c55e" /></mesh>
      {/* 銀白開面頭盔＋紅羽飾 */}
      <mesh position={[0, 0.54, 0]}><sphereGeometry args={[0.23, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.56]} /><meshStandardMaterial color="#e2e8f0" metalness={0.85} roughness={0.22} /></mesh>
      <mesh position={[0, 0.56, 0.18]} rotation={[0.22, 0, 0]}><boxGeometry args={[0.26, 0.08, 0.08]} /><meshStandardMaterial color="#cbd5e1" metalness={0.85} roughness={0.22} /></mesh>
      <mesh position={[0, 0.72, -0.18]} rotation={[0.55, 0, 0]}><coneGeometry args={[0.085, 0.46, 8]} /><meshStandardMaterial color="#dc2626" roughness={0.5} /></mesh>

      {/* ════════ 型態 0：利貝拉單手劍＆盾（重裝銀白板甲＋紅披風＋深藍金邊戰裙） ════════ */}
      <group ref={b0}>
        <mesh position={[0, 0.06, 0]}><cylinderGeometry args={[0.18, 0.2, 0.44, 12]} /><meshStandardMaterial color="#e2e8f0" metalness={0.78} roughness={0.25} /></mesh>
        <mesh position={[0, 0.22, 0]}><torusGeometry args={[0.19, 0.055, 8, 16]} /><meshStandardMaterial color="#dc2626" roughness={0.55} /></mesh>
        <mesh position={[0, -0.02, -0.22]} rotation={[0.2, 0, 0]}><boxGeometry args={[0.42, 0.68, 0.03]} /><meshStandardMaterial color="#b91c1c" roughness={0.6} /></mesh>
        <mesh position={[0, -0.22, 0]}><coneGeometry args={[0.28, 0.3, 12]} /><meshStandardMaterial color="#1e3a8a" roughness={0.5} /></mesh>
        <mesh position={[0, -0.08, 0]}><cylinderGeometry args={[0.21, 0.21, 0.07, 12]} /><meshStandardMaterial color="#78350f" /></mesh>
      </group>

      {/* ════════ 型態 1：利貝拉 Type.B 雷霆長弓（輕裝游騎天藍金雷光斗篷＋背後雷箭筒） ════════ */}
      <group ref={b1} visible={false}>
        <mesh position={[0, 0.06, 0]}><cylinderGeometry args={[0.16, 0.18, 0.44, 12]} /><meshStandardMaterial color="#f8fafc" metalness={0.55} roughness={0.3} /></mesh>
        <mesh position={[0, 0.22, 0]}><torusGeometry args={[0.18, 0.05, 8, 16]} /><meshStandardMaterial color="#0ea5e9" emissive="#0284c7" emissiveIntensity={0.45} /></mesh>
        <mesh position={[0, -0.02, -0.21]} rotation={[0.24, 0, 0]}><boxGeometry args={[0.38, 0.64, 0.025]} /><meshStandardMaterial color="#0284c7" roughness={0.45} /></mesh>
        <mesh position={[0, -0.22, 0]}><coneGeometry args={[0.26, 0.28, 12]} /><meshStandardMaterial color="#0f172a" roughness={0.45} /></mesh>
        {/* 背後金色雷霆箭筒與三支發光雷箭 */}
        <group position={[0.14, 0.12, -0.26]} rotation={[0.2, 0, -0.35]}>
          <mesh><cylinderGeometry args={[0.065, 0.055, 0.42, 8]} /><meshStandardMaterial color="#78350f" /></mesh>
          <mesh position={[-0.02, 0.26, 0]}><coneGeometry args={[0.028, 0.12, 4]} /><meshStandardMaterial color="#38bdf8" emissive="#38bdf8" emissiveIntensity={1.5} /></mesh>
          <mesh position={[0.02, 0.28, 0.02]}><coneGeometry args={[0.028, 0.12, 4]} /><meshStandardMaterial color="#fde047" emissive="#facc15" emissiveIntensity={1.5} /></mesh>
        </group>
      </group>

      {/* 右手 animA：單手劍利貝拉 ⇄ 雷霆長弓利貝拉 Type.B */}
      <group ref={animA} position={[0.25, 0.1, 0]}>
        <group ref={aA0}>
          <mesh position={[0, -0.14, 0]}><capsuleGeometry args={[0.055, 0.22, 4, 8]} /><meshStandardMaterial color="#e2e8f0" metalness={0.75} /></mesh>
          {!hideProps && (
            <group position={[0, -0.22, 0.1]} rotation={[1.05, 0, 0]}>
              <mesh position={[0, 0.42, 0]}><boxGeometry args={[0.075, 0.84, 0.024]} /><meshStandardMaterial color="#f8fafc" metalness={0.9} roughness={0.15} /></mesh>
              <mesh position={[0, 0.42, 0.014]}><boxGeometry args={[0.024, 0.72, 0.012]} /><meshStandardMaterial color="#fde047" emissive="#facc15" emissiveIntensity={0.8} /></mesh>
              <mesh position={[0, 0, 0]}><boxGeometry args={[0.22, 0.05, 0.06]} /><meshStandardMaterial color="#facc15" metalness={0.85} /></mesh>
            </group>
          )}
        </group>
        <group ref={aA1} visible={false}>
          <mesh position={[0, -0.14, 0]}><capsuleGeometry args={[0.052, 0.22, 4, 8]} /><meshStandardMaterial color="#38bdf8" metalness={0.5} /></mesh>
          {!hideProps && (
            <BowWithDrawArrow
              id={id}
              position={[0.02, -0.22, 0.16]}
              radius={0.46}
              tube={0.032}
              bowColor="#facc15"
              bowEmissive="#ca8a04"
              metalness={0.85}
              roughness={0.2}
              stringColor="#7dd3fc"
              shaftColor="#38bdf8"
              shaftEmissive="#38bdf8"
              tipColor="#fde047"
              tipEmissive="#facc15"
            />
          )}
        </group>
      </group>

      {/* 左手 animB：紅白金十字大盾 ⇄ 雷光拉弦手 */}
      <group ref={animB} position={[-0.25, 0.1, 0]}>
        <group ref={aB0}>
          <mesh position={[0, -0.14, 0]}><capsuleGeometry args={[0.055, 0.22, 4, 8]} /><meshStandardMaterial color="#e2e8f0" metalness={0.75} /></mesh>
          {!hideProps && (
            <group position={[-0.1, -0.18, 0.14]} rotation={[0.1, -0.45, 0]}>
              <mesh><boxGeometry args={[0.38, 0.56, 0.055]} /><meshStandardMaterial color="#dc2626" roughness={0.38} /></mesh>
              <mesh position={[0, 0, 0.032]}><boxGeometry args={[0.24, 0.34, 0.014]} /><meshStandardMaterial color="#f8fafc" /></mesh>
              <mesh position={[0, 0, 0.044]}><boxGeometry args={[0.065, 0.24, 0.014]} /><meshStandardMaterial color="#facc15" metalness={0.85} /></mesh>
              <mesh position={[0, 0.04, 0.044]}><boxGeometry args={[0.18, 0.06, 0.014]} /><meshStandardMaterial color="#facc15" metalness={0.85} /></mesh>
            </group>
          )}
        </group>
        <group ref={aB1} visible={false}>
          <mesh position={[0, -0.14, 0]}><capsuleGeometry args={[0.052, 0.22, 4, 8]} /><meshStandardMaterial color="#38bdf8" metalness={0.5} /></mesh>
          {!hideProps && (
            <mesh position={[0, -0.26, 0.08]}><octahedronGeometry args={[0.075, 0]} /><meshStandardMaterial color="#7dd3fc" emissive="#38bdf8" emissiveIntensity={1.5} /></mesh>
          )}
        </group>
      </group>

      {/* 雙腿銀甲靴 */}
      <group ref={legL} position={[-0.1, -0.34, 0]}>
        <mesh position={[0, -0.14, 0]}><capsuleGeometry args={[0.055, 0.22, 4, 8]} /><meshStandardMaterial color="#e2e8f0" metalness={0.75} /></mesh>
      </group>
      <group ref={legR} position={[0.1, -0.34, 0]}>
        <mesh position={[0, -0.14, 0]}><capsuleGeometry args={[0.055, 0.22, 4, 8]} /><meshStandardMaterial color="#e2e8f0" metalness={0.75} /></mesh>
      </group>
    </group>
  )
}

/** NIKKE 小美人魚（Little Mermaid / Siren）：烏黑超長雙馬尾（青綠／粉紫漸層挑染）＋銀黑魚鰭機甲耳飾與天線＋琥珀金眼＋漆黑青光緊身戰衣＋漂浮虹彩大泡泡！ */
function SirenModel({ hideProps, animA, animB, legL, legR }: Omit<Props, 'charId' | 'id'>) {
  const bubRef = useRef<THREE.Group>(null)
  useFrame((state) => {
    if (bubRef.current) {
      const t = state.clock.elapsedTime
      bubRef.current.position.y = 0.24 + Math.sin(t * 2.4) * 0.1
      bubRef.current.rotation.y = t * 0.65
    }
  })

  return (
    <group>
      {/* 頭部＋白皙臉龐＋琥珀金雙眼 */}
      <mesh position={[0, 0.44, 0]}><sphereGeometry args={[0.19, 16, 14]} /><meshStandardMaterial color="#fff1f2" roughness={0.45} /></mesh>
      <mesh position={[0, 0.47, -0.02]}><sphereGeometry args={[0.205, 16, 14]} /><meshStandardMaterial color="#0f172a" roughness={0.38} /></mesh>
      <mesh position={[-0.068, 0.44, 0.175]}><sphereGeometry args={[0.03, 8, 8]} /><meshBasicMaterial color="#f59e0b" /></mesh>
      <mesh position={[0.068, 0.44, 0.175]}><sphereGeometry args={[0.03, 8, 8]} /><meshBasicMaterial color="#f59e0b" /></mesh>
      {/* 雙側銀黑魚鰭機甲耳飾＋細長觸角天線＋頭頂青寶石 */}
      <mesh position={[-0.22, 0.62, 0]} rotation={[0, 0, 0.55]}><coneGeometry args={[0.07, 0.2, 4]} /><meshStandardMaterial color="#1e293b" metalness={0.8} roughness={0.25} /></mesh>
      <mesh position={[0.22, 0.62, 0]} rotation={[0, 0, -0.55]}><coneGeometry args={[0.07, 0.2, 4]} /><meshStandardMaterial color="#1e293b" metalness={0.8} roughness={0.25} /></mesh>
      <mesh position={[-0.28, 0.72, 0]} rotation={[0, 0, 0.95]}><cylinderGeometry args={[0.01, 0.012, 0.22, 6]} /><meshStandardMaterial color="#cbd5e1" metalness={0.85} /></mesh>
      <mesh position={[0.28, 0.72, 0]} rotation={[0, 0, -0.95]}><cylinderGeometry args={[0.01, 0.012, 0.22, 6]} /><meshStandardMaterial color="#cbd5e1" metalness={0.85} /></mesh>
      <mesh position={[0, 0.67, 0.08]}><octahedronGeometry args={[0.04, 0]} /><meshStandardMaterial color="#2dd4bf" emissive="#2dd4bf" emissiveIntensity={1.4} /></mesh>
      {/* 超長垂地烏黑雙馬尾＋青綠與薰衣草紫內層挑染 */}
      {[-1, 1].map((sx) => (
        <group key={sx} position={[sx * 0.24, 0.52, -0.06]} rotation={[0.14, 0, sx * -0.14]}>
          <mesh position={[0, -0.52, 0]}><coneGeometry args={[0.09, 1.15, 8]} /><meshStandardMaterial color="#0f172a" roughness={0.4} /></mesh>
          <mesh position={[sx * -0.025, -0.48, 0.035]}><boxGeometry args={[0.038, 0.96, 0.02]} /><meshStandardMaterial color="#2dd4bf" emissive="#14b8a6" emissiveIntensity={0.7} /></mesh>
          <mesh position={[sx * 0.02, -0.78, -0.02]}><boxGeometry args={[0.045, 0.42, 0.02]} /><meshStandardMaterial color="#c084fc" emissive="#a855f7" emissiveIntensity={0.65} /></mesh>
        </group>
      ))}
      {/* 漆黑光澤科幻緊身戰衣＋腰腹發光青藍生物光紋 */}
      <mesh position={[0, 0.04, 0]}><cylinderGeometry args={[0.14, 0.16, 0.46, 12]} /><meshStandardMaterial color="#18181b" metalness={0.45} roughness={0.25} /></mesh>
      <mesh position={[-0.08, -0.04, 0.145]} rotation={[0, 0, 0.35]}><boxGeometry args={[0.035, 0.14, 0.015]} /><meshStandardMaterial color="#2dd4bf" emissive="#38bdf8" emissiveIntensity={1.5} /></mesh>
      <mesh position={[0.08, -0.04, 0.145]} rotation={[0, 0, -0.35]}><boxGeometry args={[0.035, 0.14, 0.015]} /><meshStandardMaterial color="#2dd4bf" emissive="#38bdf8" emissiveIntensity={1.5} /></mesh>
      <mesh position={[0, -0.2, 0]}><sphereGeometry args={[0.165, 12, 10]} /><meshStandardMaterial color="#18181b" metalness={0.45} roughness={0.25} /></mesh>
      {/* 環繞浮空粉紫＆青藍虹彩泡泡 */}
      {!hideProps && (
        <group ref={bubRef} position={[0, 0.24, -0.1]}>
          <mesh position={[0.42, 0.32, 0.08]}><sphereGeometry args={[0.16, 14, 12]} /><meshStandardMaterial color="#f5d0fe" emissive="#e879f9" emissiveIntensity={0.75} transparent opacity={0.55} roughness={0.05} metalness={0.2} /></mesh>
          <mesh position={[-0.46, -0.14, -0.12]}><sphereGeometry args={[0.24, 14, 12]} /><meshStandardMaterial color="#e9d5ff" emissive="#c084fc" emissiveIntensity={0.65} transparent opacity={0.48} roughness={0.05} metalness={0.2} /></mesh>
          <mesh position={[0.36, -0.28, -0.18]}><sphereGeometry args={[0.14, 12, 10]} /><meshStandardMaterial color="#bae6fd" emissive="#38bdf8" emissiveIntensity={0.75} transparent opacity={0.55} roughness={0.05} /></mesh>
        </group>
      )}
      {/* 黑色長袖手套雙臂＋右手科幻泡沫衝鋒槍（Bubble SMG） */}
      <group ref={animA} position={[0.21, 0.12, 0]}>
        <mesh position={[0, -0.14, 0]}><capsuleGeometry args={[0.042, 0.24, 4, 8]} /><meshStandardMaterial color="#18181b" metalness={0.4} roughness={0.28} /></mesh>
        {!hideProps && (
          <group position={[0.02, -0.22, 0.16]}>
            {/* 槍身主體（深灰銀科幻衝鋒槍） */}
            <mesh position={[0, 0, 0.14]}><boxGeometry args={[0.075, 0.11, 0.44]} /><meshStandardMaterial color="#1e293b" metalness={0.8} roughness={0.22} /></mesh>
            {/* 槍管與青綠發光能量導槽 */}
            <mesh position={[0, 0.015, 0.42]} rotation={[Math.PI / 2, 0, 0]}><cylinderGeometry args={[0.024, 0.028, 0.2, 8]} /><meshStandardMaterial color="#cbd5e1" metalness={0.9} roughness={0.18} /></mesh>
            <mesh position={[0, 0.055, 0.16]}><boxGeometry args={[0.036, 0.025, 0.34]} /><meshStandardMaterial color="#2dd4bf" emissive="#2dd4bf" emissiveIntensity={1.5} /></mesh>
            {/* 下方粉紫泡泡球形彈匣 */}
            <mesh position={[0, -0.09, 0.18]}><sphereGeometry args={[0.068, 10, 10]} /><meshStandardMaterial color="#f5d0fe" emissive="#e879f9" emissiveIntensity={1.0} transparent opacity={0.82} /></mesh>
          </group>
        )}
      </group>
      <group ref={animB} position={[-0.21, 0.12, 0]}>
        <mesh position={[0, -0.14, 0]}><capsuleGeometry args={[0.042, 0.24, 4, 8]} /><meshStandardMaterial color="#18181b" metalness={0.4} roughness={0.28} /></mesh>
      </group>
      {/* 修長漆黑緊身腿部＋側邊寶藍線條 */}
      <group ref={legL} position={[-0.085, -0.34, 0]}>
        <mesh position={[0, -0.15, 0]}><capsuleGeometry args={[0.052, 0.26, 4, 8]} /><meshStandardMaterial color="#18181b" metalness={0.45} roughness={0.25} /></mesh>
        <mesh position={[-0.048, -0.1, 0]}><boxGeometry args={[0.015, 0.18, 0.03]} /><meshStandardMaterial color="#2563eb" emissive="#3b82f6" emissiveIntensity={0.6} /></mesh>
      </group>
      <group ref={legR} position={[0.085, -0.34, 0]}>
        <mesh position={[0, -0.15, 0]}><capsuleGeometry args={[0.052, 0.26, 4, 8]} /><meshStandardMaterial color="#18181b" metalness={0.45} roughness={0.25} /></mesh>
        <mesh position={[0.048, -0.1, 0]}><boxGeometry args={[0.015, 0.18, 0.03]} /><meshStandardMaterial color="#2563eb" emissive="#3b82f6" emissiveIntensity={0.6} /></mesh>
      </group>
    </group>
  )
}

/** 專屬原作 3D 模型（含非人型／全覆面具角色、三月七三命途切換模型、守護者雙武器切換模型、Ted Lutz ＆ Dog、NIKKE 小美人魚） */
export function NewIndieModel({ id, charId, hideProps, animA, animB, legL, legR }: Props) {
  if (charId === 'march7th') {
    return <March7thThreeFormModel id={id} hideProps={hideProps} animA={animA} animB={animB} legL={legL} legR={legR} />
  }
  if (charId === 'guardian') {
    return <GuardianTwoFormModel id={id} hideProps={hideProps} animA={animA} animB={animB} legL={legL} legR={legR} />
  }
  if (charId === 'tedlutz') {
    return <TedLutzModel id={id} hideProps={hideProps} animA={animA} animB={animB} legL={legL} legR={legR} />
  }
  if (charId === 'siren') {
    return <SirenModel hideProps={hideProps} animA={animA} animB={animB} legL={legL} legR={legR} />
  }
  if (charId === 'hkKnight') {
    /* 空洞騎士小騎士：蒼白雙彎角頭殼＋漆黑大眼＋暗灰披風＋純粹骨釘 */
    return (
      <group>
        {/* 蒼白圓潤頭殼與雙弧角 */}
        <mesh position={[0, 0.36, 0]} scale={[1.05, 0.96, 0.95]}><sphereGeometry args={[0.28, 16, 14]} /><meshStandardMaterial color="#f8fafc" roughness={0.35} /></mesh>
        <mesh position={[-0.17, 0.64, 0]} rotation={[0, 0, 0.25]}><coneGeometry args={[0.085, 0.34, 8]} /><meshStandardMaterial color="#f8fafc" roughness={0.35} /></mesh>
        <mesh position={[0.17, 0.64, 0]} rotation={[0, 0, -0.25]}><coneGeometry args={[0.085, 0.34, 8]} /><meshStandardMaterial color="#f8fafc" roughness={0.35} /></mesh>
        {/* 招牌漆黑空洞大雙眼 */}
        <mesh position={[-0.095, 0.35, 0.24]} scale={[0.75, 1.25, 0.35]}><sphereGeometry args={[0.068, 10, 10]} /><meshBasicMaterial color="#05070b" /></mesh>
        <mesh position={[0.095, 0.35, 0.24]} scale={[0.75, 1.25, 0.35]}><sphereGeometry args={[0.068, 10, 10]} /><meshBasicMaterial color="#05070b" /></mesh>
        {/* 暗藍灰蛾翼披風身體 */}
        <mesh position={[0, -0.1, 0]}><coneGeometry args={[0.3, 0.56, 12]} /><meshStandardMaterial color="#334155" roughness={0.65} /></mesh>
        <mesh position={[0, -0.12, -0.1]} rotation={[0.2, 0, 0]}><coneGeometry args={[0.32, 0.54, 10]} /><meshStandardMaterial color="#1e293b" roughness={0.7} /></mesh>
        {/* 右手＋純粹骨釘 */}
        <group ref={animA} position={[0.24, 0.04, 0]}>
          <mesh position={[0, -0.14, 0]}><capsuleGeometry args={[0.045, 0.16, 4, 8]} /><meshStandardMaterial color="#09090b" /></mesh>
          {!hideProps && (
            <group position={[0, -0.2, 0.1]} rotation={[1.05, 0, 0]}>
              <mesh position={[0, 0.36, 0]}><coneGeometry args={[0.068, 0.76, 4]} /><meshStandardMaterial color="#e2e8f0" metalness={0.85} roughness={0.2} /></mesh>
              <mesh position={[0, -0.05, 0]}><cylinderGeometry args={[0.022, 0.022, 0.18, 6]} /><meshStandardMaterial color="#475569" /></mesh>
            </group>
          )}
        </group>
        <group ref={animB} position={[-0.24, 0.04, 0]}>
          <mesh position={[0, -0.14, 0]}><capsuleGeometry args={[0.045, 0.16, 4, 8]} /><meshStandardMaterial color="#09090b" /></mesh>
        </group>
        <group ref={legL} position={[-0.09, -0.34, 0]}><mesh position={[0, -0.12, 0]}><capsuleGeometry args={[0.045, 0.16, 4, 8]} /><meshStandardMaterial color="#09090b" /></mesh></group>
        <group ref={legR} position={[0.09, -0.34, 0]}><mesh position={[0, -0.12, 0]}><capsuleGeometry args={[0.045, 0.16, 4, 8]} /><meshStandardMaterial color="#09090b" /></mesh></group>
      </group>
    )
  }

  if (charId === 'hornet') {
    /* 絲之歌大黃蜂：修長雙彎角白面具＋緋紅圓錐披風＋長骨針 */
    return (
      <group>
        <mesh position={[0, 0.42, 0]} scale={[0.92, 1.08, 0.9]}><sphereGeometry args={[0.24, 16, 14]} /><meshStandardMaterial color="#f8fafc" roughness={0.3} /></mesh>
        <mesh position={[-0.14, 0.76, -0.02]} rotation={[-0.12, 0, 0.2]}><coneGeometry args={[0.075, 0.48, 8]} /><meshStandardMaterial color="#f8fafc" roughness={0.3} /></mesh>
        <mesh position={[0.14, 0.76, -0.02]} rotation={[-0.12, 0, -0.2]}><coneGeometry args={[0.075, 0.48, 8]} /><meshStandardMaterial color="#f8fafc" roughness={0.3} /></mesh>
        <mesh position={[-0.085, 0.4, 0.2]} rotation={[0, 0, 0.2]} scale={[0.62, 1.35, 0.35]}><sphereGeometry args={[0.056, 10, 10]} /><meshBasicMaterial color="#05070b" /></mesh>
        <mesh position={[0.085, 0.4, 0.2]} rotation={[0, 0, -0.2]} scale={[0.62, 1.35, 0.35]}><sphereGeometry args={[0.056, 10, 10]} /><meshBasicMaterial color="#05070b" /></mesh>
        {/* 招牌鮮紅披風 */}
        <mesh position={[0, -0.06, 0]}><coneGeometry args={[0.34, 0.64, 14]} /><meshStandardMaterial color="#dc2626" roughness={0.55} /></mesh>
        <group ref={animA} position={[0.22, 0.08, 0]}>
          <mesh position={[0, -0.14, 0]}><capsuleGeometry args={[0.036, 0.2, 4, 8]} /><meshStandardMaterial color="#09090b" /></mesh>
          {!hideProps && (
            <group position={[0, -0.2, 0.1]} rotation={[1.05, 0, 0]}>
              <mesh position={[0, 0.48, 0]}><coneGeometry args={[0.042, 1.08, 6]} /><meshStandardMaterial color="#f1f5f9" metalness={0.85} roughness={0.18} /></mesh>
              <mesh position={[0, -0.08, 0]}><torusGeometry args={[0.06, 0.016, 6, 12]} /><meshStandardMaterial color="#cbd5e1" /></mesh>
            </group>
          )}
        </group>
        <group ref={animB} position={[-0.22, 0.08, 0]}>
          <mesh position={[0, -0.14, 0]}><capsuleGeometry args={[0.036, 0.2, 4, 8]} /><meshStandardMaterial color="#09090b" /></mesh>
        </group>
        <group ref={legL} position={[-0.08, -0.34, 0]}><mesh position={[0, -0.16, 0]}><capsuleGeometry args={[0.034, 0.26, 4, 8]} /><meshStandardMaterial color="#09090b" /></mesh></group>
        <group ref={legR} position={[0.08, -0.34, 0]}><mesh position={[0, -0.16, 0]}><capsuleGeometry args={[0.034, 0.26, 4, 8]} /><meshStandardMaterial color="#09090b" /></mesh></group>
      </group>
    )
  }

  if (charId === 'penitent') {
    /* Blasphemous 懺悔者：高聳尖錐鐵盔＋荊棘冠冕＋銀質面具＋孽刃 */
    return (
      <group>
        <mesh position={[0, 0.84, 0]}><coneGeometry args={[0.2, 0.72, 12]} /><meshStandardMaterial color="#a8a29e" metalness={0.75} roughness={0.32} /></mesh>
        <mesh position={[0, 0.42, 0]}><cylinderGeometry args={[0.19, 0.16, 0.28, 12]} /><meshStandardMaterial color="#d6d3d1" metalness={0.7} roughness={0.3} /></mesh>
        <mesh position={[0, 0.52, 0]} rotation={[Math.PI / 2, 0, 0]}><torusGeometry args={[0.21, 0.032, 6, 16]} /><meshStandardMaterial color="#451a03" /></mesh>
        <mesh position={[-0.065, 0.42, 0.175]}><sphereGeometry args={[0.025, 6, 6]} /><meshBasicMaterial color="#09090b" /></mesh>
        <mesh position={[0.065, 0.42, 0.175]}><sphereGeometry args={[0.025, 6, 6]} /><meshBasicMaterial color="#09090b" /></mesh>
        {/* 懺悔者深灰鎧袍＋紅布帶 */}
        <mesh position={[0, -0.06, 0]}><cylinderGeometry args={[0.21, 0.29, 0.62, 12]} /><meshStandardMaterial color="#44403c" roughness={0.7} /></mesh>
        <mesh position={[0, 0.16, 0]}><boxGeometry args={[0.52, 0.12, 0.22]} /><meshStandardMaterial color="#78716c" metalness={0.65} /></mesh>
        <group ref={animA} position={[0.27, 0.08, 0]}>
          <mesh position={[0, -0.16, 0]}><capsuleGeometry args={[0.055, 0.22, 4, 8]} /><meshStandardMaterial color="#57534e" /></mesh>
          {!hideProps && (
            <group position={[0, -0.24, 0.1]} rotation={[1.05, 0, 0]}>
              <mesh position={[0, 0.48, 0]}><boxGeometry args={[0.055, 0.92, 0.032]} /><meshStandardMaterial color="#e7e5e4" emissive="#991b1b" emissiveIntensity={0.45} metalness={0.8} /></mesh>
              <mesh position={[0, 0.05, 0]}><boxGeometry args={[0.26, 0.06, 0.06]} /><meshStandardMaterial color="#b45309" metalness={0.75} /></mesh>
            </group>
          )}
        </group>
        <group ref={animB} position={[-0.27, 0.08, 0]}><mesh position={[0, -0.16, 0]}><capsuleGeometry args={[0.055, 0.22, 4, 8]} /><meshStandardMaterial color="#57534e" /></mesh></group>
        <group ref={legL} position={[-0.1, -0.36, 0]}><mesh position={[0, -0.16, 0]}><capsuleGeometry args={[0.06, 0.22, 4, 8]} /><meshStandardMaterial color="#292524" /></mesh></group>
        <group ref={legR} position={[0.1, -0.36, 0]}><mesh position={[0, -0.16, 0]}><capsuleGeometry args={[0.06, 0.22, 4, 8]} /><meshStandardMaterial color="#292524" /></mesh></group>
      </group>
    )
  }

  if (charId === 'spongebob') {
    /* 海綿寶寶：經典鮮黃色方形海綿本體＋白襯衫紅領帶＋棕方褲＋金鍋鏟 */
    return (
      <group>
        <mesh position={[0, 0.22, 0]}><boxGeometry args={[0.56, 0.62, 0.34]} /><meshStandardMaterial color="#fde047" roughness={0.7} /></mesh>
        {/* 洞孔與五官 */}
        <mesh position={[-0.18, 0.42, 0.175]}><sphereGeometry args={[0.038, 6, 6]} /><meshStandardMaterial color="#ca8a04" /></mesh>
        <mesh position={[0.19, 0.38, 0.175]}><sphereGeometry args={[0.032, 6, 6]} /><meshStandardMaterial color="#ca8a04" /></mesh>
        <mesh position={[-0.11, 0.28, 0.175]}><sphereGeometry args={[0.085, 10, 10]} /><meshBasicMaterial color="#ffffff" /></mesh>
        <mesh position={[0.11, 0.28, 0.175]}><sphereGeometry args={[0.085, 10, 10]} /><meshBasicMaterial color="#ffffff" /></mesh>
        <mesh position={[-0.1, 0.28, 0.24]}><sphereGeometry args={[0.042, 8, 8]} /><meshBasicMaterial color="#38bdf8" /></mesh>
        <mesh position={[0.1, 0.28, 0.24]}><sphereGeometry args={[0.042, 8, 8]} /><meshBasicMaterial color="#38bdf8" /></mesh>
        <mesh position={[-0.04, 0.11, 0.18]}><boxGeometry args={[0.055, 0.065, 0.02]} /><meshBasicMaterial color="#ffffff" /></mesh>
        <mesh position={[0.04, 0.11, 0.18]}><boxGeometry args={[0.055, 0.065, 0.02]} /><meshBasicMaterial color="#ffffff" /></mesh>
        {/* 白襯衫＋紅領帶＋棕色方褲 */}
        <mesh position={[0, -0.14, 0]}><boxGeometry args={[0.57, 0.12, 0.35]} /><meshStandardMaterial color="#f8fafc" /></mesh>
        <mesh position={[0, -0.19, 0.185]}><boxGeometry args={[0.07, 0.16, 0.025]} /><meshStandardMaterial color="#ef4444" /></mesh>
        <mesh position={[0, -0.28, 0]}><boxGeometry args={[0.57, 0.18, 0.35]} /><meshStandardMaterial color="#78350f" /></mesh>
        {/* 細長黃手＋金鍋鏟 */}
        <group ref={animA} position={[0.32, 0.06, 0]}>
          <mesh position={[0, -0.14, 0]}><capsuleGeometry args={[0.036, 0.22, 4, 8]} /><meshStandardMaterial color="#fde047" /></mesh>
          {!hideProps && (
            <group position={[0, -0.22, 0.1]} rotation={[1.05, 0, 0]}>
              <mesh position={[0, 0.22, 0]}><cylinderGeometry args={[0.018, 0.018, 0.46, 8]} /><meshStandardMaterial color="#facc15" metalness={0.8} /></mesh>
              <mesh position={[0, 0.5, 0]}><boxGeometry args={[0.18, 0.18, 0.02]} /><meshStandardMaterial color="#fde047" metalness={0.85} /></mesh>
            </group>
          )}
        </group>
        <group ref={animB} position={[-0.32, 0.06, 0]}><mesh position={[0, -0.14, 0]}><capsuleGeometry args={[0.036, 0.22, 4, 8]} /><meshStandardMaterial color="#fde047" /></mesh></group>
        <group ref={legL} position={[-0.14, -0.38, 0]}>
          <mesh position={[0, -0.12, 0]}><cylinderGeometry args={[0.032, 0.032, 0.22, 8]} /><meshStandardMaterial color="#fde047" /></mesh>
          <mesh position={[0, -0.24, 0.04]}><boxGeometry args={[0.1, 0.08, 0.16]} /><meshStandardMaterial color="#0f172a" /></mesh>
        </group>
        <group ref={legR} position={[0.14, -0.38, 0]}>
          <mesh position={[0, -0.12, 0]}><cylinderGeometry args={[0.032, 0.032, 0.22, 8]} /><meshStandardMaterial color="#fde047" /></mesh>
          <mesh position={[0, -0.24, 0.04]}><boxGeometry args={[0.1, 0.08, 0.16]} /><meshStandardMaterial color="#0f172a" /></mesh>
        </group>
      </group>
    )
  }

  if (charId === 'patrick') {
    /* 派大星：粉紅尖頂海星身軀＋呆萌大眼粗眉＋螢光綠紫花短褲 */
    return (
      <group>
        <mesh position={[0, 0.16, 0]}><coneGeometry args={[0.38, 1.05, 14]} /><meshStandardMaterial color="#f472b6" roughness={0.65} /></mesh>
        <mesh position={[-0.09, 0.28, 0.24]}><sphereGeometry args={[0.068, 10, 10]} /><meshBasicMaterial color="#ffffff" /></mesh>
        <mesh position={[0.09, 0.28, 0.24]}><sphereGeometry args={[0.068, 10, 10]} /><meshBasicMaterial color="#ffffff" /></mesh>
        <mesh position={[-0.08, 0.28, 0.295]}><sphereGeometry args={[0.03, 8, 8]} /><meshBasicMaterial color="#0f172a" /></mesh>
        <mesh position={[0.08, 0.28, 0.295]}><sphereGeometry args={[0.03, 8, 8]} /><meshBasicMaterial color="#0f172a" /></mesh>
        <mesh position={[-0.09, 0.38, 0.24]} rotation={[0, 0, -0.2]}><boxGeometry args={[0.12, 0.03, 0.03]} /><meshBasicMaterial color="#0f172a" /></mesh>
        <mesh position={[0.09, 0.38, 0.24]} rotation={[0, 0, 0.2]}><boxGeometry args={[0.12, 0.03, 0.03]} /><meshBasicMaterial color="#0f172a" /></mesh>
        <mesh position={[0, -0.24, 0]}><cylinderGeometry args={[0.34, 0.38, 0.26, 14]} /><meshStandardMaterial color="#a3e635" /></mesh>
        <group ref={animA} position={[0.32, 0.04, 0]} rotation={[0, 0, -0.45]}><mesh position={[0, -0.14, 0]}><coneGeometry args={[0.1, 0.36, 8]} /><meshStandardMaterial color="#f472b6" /></mesh></group>
        <group ref={animB} position={[-0.32, 0.04, 0]} rotation={[0, 0, 0.45]}><mesh position={[0, -0.14, 0]}><coneGeometry args={[0.1, 0.36, 8]} /><meshStandardMaterial color="#f472b6" /></mesh></group>
        <group ref={legL} position={[-0.14, -0.38, 0]}><mesh position={[0, -0.12, 0]}><coneGeometry args={[0.1, 0.28, 8]} /><meshStandardMaterial color="#f472b6" /></mesh></group>
        <group ref={legR} position={[0.14, -0.38, 0]}><mesh position={[0, -0.12, 0]}><coneGeometry args={[0.1, 0.28, 8]} /><meshStandardMaterial color="#f472b6" /></mesh></group>
      </group>
    )
  }

  if (charId === 'stsFool') {
    /* Slay the Spire 2 愚者：黃衣雙彎角鈴鐺小丑兜帽＋暗木菱形面孔發光綠眼＋青綠披肩＋長弓與螢光綠魔箭 */
    return (
      <group>
        {/* 黃色小丑兜帽與雙彎垂帽角＋小銀鈴 */}
        <mesh position={[0, 0.38, 0]}><sphereGeometry args={[0.25, 16, 14]} /><meshStandardMaterial color="#eab308" roughness={0.65} /></mesh>
        <mesh position={[-0.26, 0.42, -0.02]} rotation={[0, 0, 1.05]}><coneGeometry args={[0.095, 0.34, 8]} /><meshStandardMaterial color="#eab308" roughness={0.65} /></mesh>
        <mesh position={[0.26, 0.42, -0.02]} rotation={[0, 0, -1.05]}><coneGeometry args={[0.095, 0.34, 8]} /><meshStandardMaterial color="#eab308" roughness={0.65} /></mesh>
        <mesh position={[-0.4, 0.32, -0.02]}><sphereGeometry args={[0.032, 8, 8]} /><meshStandardMaterial color="#cbd5e1" metalness={0.85} /></mesh>
        <mesh position={[0.4, 0.32, -0.02]}><sphereGeometry args={[0.032, 8, 8]} /><meshStandardMaterial color="#cbd5e1" metalness={0.85} /></mesh>
        {/* 兜帽內暗木菱形面孔＋發光螢光綠雙眼 */}
        <mesh position={[0, 0.36, 0.21]} rotation={[0, 0, Math.PI / 4]} scale={[0.9, 1.15, 0.25]}><boxGeometry args={[0.22, 0.22, 0.14]} /><meshStandardMaterial color="#3b2f2f" roughness={0.85} /></mesh>
        <mesh position={[-0.075, 0.38, 0.24]}><sphereGeometry args={[0.048, 10, 10]} /><meshStandardMaterial color="#86efac" emissive="#4ade80" emissiveIntensity={1.6} /></mesh>
        <mesh position={[0.075, 0.38, 0.24]}><sphereGeometry args={[0.048, 10, 10]} /><meshStandardMaterial color="#86efac" emissive="#4ade80" emissiveIntensity={1.6} /></mesh>
        {/* 青綠圍巾披肩＋寬鬆黃色小丑長袍 */}
        <mesh position={[0, 0.15, 0]}><cylinderGeometry args={[0.24, 0.28, 0.14, 12]} /><meshStandardMaterial color="#0f766e" roughness={0.7} /></mesh>
        <mesh position={[0, -0.1, 0]}><coneGeometry args={[0.32, 0.56, 12]} /><meshStandardMaterial color="#eab308" roughness={0.65} /></mesh>
        {/* 右手白手套＋木製長弓與發光螢光綠魔箭 */}
        <group ref={animA} position={[0.28, 0.08, 0]}>
          <mesh position={[0, -0.14, 0]}><capsuleGeometry args={[0.068, 0.2, 4, 8]} /><meshStandardMaterial color="#eab308" /></mesh>
          <mesh position={[0, -0.26, 0]}><sphereGeometry args={[0.06, 8, 8]} /><meshStandardMaterial color="#f8fafc" /></mesh>
          {!hideProps && (
            <BowWithDrawArrow
              id={id}
              position={[0.02, -0.22, 0.16]}
              radius={0.42}
              tube={0.026}
              bowColor="#78350f"
              metalness={0.15}
              roughness={0.75}
              stringColor="#fef08a"
              shaftColor="#86efac"
              shaftEmissive="#4ade80"
              tipColor="#86efac"
              tipEmissive="#22c55e"
            />
          )}
        </group>
        <group ref={animB} position={[-0.28, 0.08, 0]}>
          <mesh position={[0, -0.14, 0]}><capsuleGeometry args={[0.068, 0.2, 4, 8]} /><meshStandardMaterial color="#eab308" /></mesh>
          <mesh position={[0, -0.26, 0]}><sphereGeometry args={[0.06, 8, 8]} /><meshStandardMaterial color="#f8fafc" /></mesh>
        </group>
        <group ref={legL} position={[-0.1, -0.38, 0]}><mesh position={[0, -0.1, 0]}><capsuleGeometry args={[0.055, 0.16, 4, 8]} /><meshStandardMaterial color="#422006" /></mesh></group>
        <group ref={legR} position={[0.1, -0.38, 0]}><mesh position={[0, -0.1, 0]}><capsuleGeometry args={[0.055, 0.16, 4, 8]} /><meshStandardMaterial color="#422006" /></mesh></group>
      </group>
    )
  }

  if (charId === 'stsRegent') {
    /* Slay the Spire 2 儲君：蟹足行走暗石高背王座＋橘銅四角星首與發光金眼＋星空皇家藍蓬袖袍＋金肩甲 */
    return (
      <group>
        {/* 高背暗石王座靠背與底座 */}
        <mesh position={[0, 0.24, -0.22]}><boxGeometry args={[0.52, 0.96, 0.12]} /><meshStandardMaterial color="#3f3f46" roughness={0.75} /></mesh>
        <mesh position={[0, 0.78, -0.22]}><coneGeometry args={[0.3, 0.28, 4]} /><meshStandardMaterial color="#27272a" roughness={0.75} /></mesh>
        <mesh position={[0, -0.24, -0.02]}><boxGeometry args={[0.54, 0.44, 0.42]} /><meshStandardMaterial color="#27272a" roughness={0.8} /></mesh>
        {/* 橘銅色四角星首（上下左右尖角）＋漆黑中空＋發光金黃單眼 */}
        <mesh position={[0, 0.52, 0.04]}><coneGeometry args={[0.11, 0.34, 4]} /><meshStandardMaterial color="#d97706" roughness={0.45} /></mesh>
        <mesh position={[0, 0.26, 0.04]} rotation={[Math.PI, 0, 0]}><coneGeometry args={[0.11, 0.26, 4]} /><meshStandardMaterial color="#c2410c" roughness={0.45} /></mesh>
        <mesh position={[-0.17, 0.4, 0.04]} rotation={[0, 0, Math.PI / 2]}><coneGeometry args={[0.095, 0.26, 4]} /><meshStandardMaterial color="#d97706" roughness={0.45} /></mesh>
        <mesh position={[0.17, 0.4, 0.04]} rotation={[0, 0, -Math.PI / 2]}><coneGeometry args={[0.095, 0.26, 4]} /><meshStandardMaterial color="#d97706" roughness={0.45} /></mesh>
        <mesh position={[0, 0.4, 0.1]}><sphereGeometry args={[0.085, 10, 10]} /><meshBasicMaterial color="#09090b" /></mesh>
        <mesh position={[0, 0.4, 0.16]} scale={[1.3, 0.75, 0.6]}><sphereGeometry args={[0.048, 10, 10]} /><meshStandardMaterial color="#fef08a" emissive="#facc15" emissiveIntensity={1.8} /></mesh>
        {/* 星空皇家藍袍身＋橘金肩甲與金領鏈 */}
        <mesh position={[0, 0.08, 0.04]}><cylinderGeometry args={[0.16, 0.2, 0.34, 12]} /><meshStandardMaterial color="#2563eb" roughness={0.45} /></mesh>
        <mesh position={[-0.22, 0.22, 0.04]} rotation={[0, 0, 0.3]}><boxGeometry args={[0.14, 0.08, 0.14]} /><meshStandardMaterial color="#f59e0b" metalness={0.7} /></mesh>
        <mesh position={[0.22, 0.22, 0.04]} rotation={[0, 0, -0.3]}><boxGeometry args={[0.14, 0.08, 0.14]} /><meshStandardMaterial color="#f59e0b" metalness={0.7} /></mesh>
        <mesh position={[0, 0.19, 0.15]} rotation={[Math.PI / 2, 0, 0]}><torusGeometry args={[0.11, 0.018, 6, 14]} /><meshStandardMaterial color="#fde047" metalness={0.85} /></mesh>
        {/* 蓬鬆星空藍雙臂 */}
        <group ref={animA} position={[0.26, 0.1, 0.06]}>
          <mesh position={[0, -0.1, 0]}><sphereGeometry args={[0.11, 10, 10]} /><meshStandardMaterial color="#2563eb" /></mesh>
          <mesh position={[0, -0.22, 0.06]}><sphereGeometry args={[0.055, 8, 8]} /><meshStandardMaterial color="#d97706" /></mesh>
        </group>
        <group ref={animB} position={[-0.26, 0.1, 0.06]}>
          <mesh position={[0, -0.1, 0]}><sphereGeometry args={[0.11, 10, 10]} /><meshStandardMaterial color="#2563eb" /></mesh>
          <mesh position={[0, -0.22, 0.06]}><sphereGeometry args={[0.055, 8, 8]} /><meshStandardMaterial color="#d97706" /></mesh>
        </group>
        {/* 王座底部的橘銅蟹足雙腿 */}
        <group ref={legL} position={[-0.2, -0.44, 0]}>
          <mesh position={[0, -0.08, 0]} rotation={[0, 0, 0.35]}><capsuleGeometry args={[0.05, 0.18, 4, 8]} /><meshStandardMaterial color="#c2410c" /></mesh>
        </group>
        <group ref={legR} position={[0.2, -0.44, 0]}>
          <mesh position={[0, -0.08, 0]} rotation={[0, 0, -0.35]}><capsuleGeometry args={[0.05, 0.18, 4, 8]} /><meshStandardMaterial color="#c2410c" /></mesh>
        </group>
      </group>
    )
  }

  if (charId === 'stsDefect') {
    /* Slay the Spire 2 故障機器人：金銅裂痕三瓣冠頭＋大小發光青藍圓眼＋青藍披肩＋亮藍金屬胸甲＋金銅巨爪臂＋三元素法球 */
    return (
      <group>
        {/* 金銅色三瓣裂冠頭部 */}
        <mesh position={[0, 0.38, 0]}><sphereGeometry args={[0.22, 14, 12]} /><meshStandardMaterial color="#d4a843" metalness={0.55} roughness={0.35} /></mesh>
        <mesh position={[-0.14, 0.56, 0]} rotation={[0, 0, 0.25]}><boxGeometry args={[0.11, 0.18, 0.14]} /><meshStandardMaterial color="#d4a843" metalness={0.55} /></mesh>
        <mesh position={[0, 0.59, 0]}><boxGeometry args={[0.12, 0.2, 0.14]} /><meshStandardMaterial color="#ca8a04" metalness={0.55} /></mesh>
        <mesh position={[0.14, 0.56, 0]} rotation={[0, 0, -0.25]}><boxGeometry args={[0.11, 0.18, 0.14]} /><meshStandardMaterial color="#d4a843" metalness={0.55} /></mesh>
        {/* 大小雙發光青藍圓眼 */}
        <mesh position={[0, 0.36, 0.2]}><sphereGeometry args={[0.105, 12, 10]} /><meshStandardMaterial color="#38bdf8" emissive="#0ea5e9" emissiveIntensity={1.45} /></mesh>
        <mesh position={[0, 0.52, 0.16]}><sphereGeometry args={[0.048, 10, 10]} /><meshStandardMaterial color="#7dd3fc" emissive="#38bdf8" emissiveIntensity={1.3} /></mesh>
        {/* 三顆環繞元素法球：雷電／冰霜／黑暗 */}
        <mesh position={[-0.44, 0.58, 0]}><sphereGeometry args={[0.085, 10, 10]} /><meshStandardMaterial color="#fde047" emissive="#facc15" emissiveIntensity={1.3} /></mesh>
        <mesh position={[0.44, 0.58, 0]}><sphereGeometry args={[0.085, 10, 10]} /><meshStandardMaterial color="#7dd3fc" emissive="#38bdf8" emissiveIntensity={1.3} /></mesh>
        <mesh position={[0, 0.84, -0.05]}><sphereGeometry args={[0.08, 10, 10]} /><meshStandardMaterial color="#c084fc" emissive="#9333ea" emissiveIntensity={1.3} /></mesh>
        {/* 青藍破舊圍巾披肩＋亮藍圓潤金屬胸甲 */}
        <mesh position={[0, 0.14, -0.02]}><cylinderGeometry args={[0.28, 0.32, 0.2, 12]} /><meshStandardMaterial color="#0e7490" roughness={0.7} /></mesh>
        <mesh position={[0, -0.08, 0]}><sphereGeometry args={[0.26, 14, 12]} /><meshStandardMaterial color="#0ea5e9" metalness={0.6} roughness={0.28} /></mesh>
        {/* 金銅色機械巨爪雙臂 */}
        <group ref={animA} position={[0.3, 0.06, 0]}>
          <mesh position={[0, -0.14, 0]}><capsuleGeometry args={[0.075, 0.22, 4, 8]} /><meshStandardMaterial color="#a16207" metalness={0.6} /></mesh>
          <mesh position={[0, -0.3, 0.06]}><coneGeometry args={[0.09, 0.18, 4]} /><meshStandardMaterial color="#cbd5e1" metalness={0.75} /></mesh>
        </group>
        <group ref={animB} position={[-0.3, 0.06, 0]}>
          <mesh position={[0, -0.14, 0]}><capsuleGeometry args={[0.075, 0.22, 4, 8]} /><meshStandardMaterial color="#a16207" metalness={0.6} /></mesh>
          <mesh position={[0, -0.3, 0.06]}><coneGeometry args={[0.09, 0.18, 4]} /><meshStandardMaterial color="#cbd5e1" metalness={0.75} /></mesh>
        </group>
        <group ref={legL} position={[-0.12, -0.34, 0]}><mesh position={[0, -0.14, 0]}><capsuleGeometry args={[0.065, 0.2, 4, 8]} /><meshStandardMaterial color="#a16207" metalness={0.6} /></mesh></group>
        <group ref={legR} position={[0.12, -0.34, 0]}><mesh position={[0, -0.14, 0]}><capsuleGeometry args={[0.065, 0.2, 4, 8]} /><meshStandardMaterial color="#a16207" metalness={0.6} /></mesh></group>
      </group>
    )
  }

  if (charId === 'stsNecro') {
    /* Slay the Spire 2 亡靈契約師：浮空蒼白骷髏身姿＋藍黑幽冥焰髮＋高立紫紅領＋粉紅破披肩＋暗酒紅長裙＋巨型死神鐮刀 */
    return (
      <group>
        {/* 蒼白骷髏頭＋深黑眼眶＋衝天藍黑靈焰髮 */}
        <mesh position={[0, 0.42, 0.04]}><sphereGeometry args={[0.17, 14, 12]} /><meshStandardMaterial color="#e5e5cb" roughness={0.55} /></mesh>
        <mesh position={[-0.06, 0.42, 0.18]}><sphereGeometry args={[0.04, 8, 8]} /><meshBasicMaterial color="#09090b" /></mesh>
        <mesh position={[0.06, 0.42, 0.18]}><sphereGeometry args={[0.04, 8, 8]} /><meshBasicMaterial color="#09090b" /></mesh>
        <mesh position={[0, 0.62, -0.05]} rotation={[-0.18, 0, 0]}><coneGeometry args={[0.16, 0.44, 8]} /><meshStandardMaterial color="#0284c7" emissive="#38bdf8" emissiveIntensity={1.45} /></mesh>
        <mesh position={[-0.06, 0.56, -0.04]}><sphereGeometry args={[0.14, 10, 10]} /><meshStandardMaterial color="#09090b" emissive="#0369a1" emissiveIntensity={0.6} /></mesh>
        {/* 骷髏肋骨胸腔＋高立暗紫紅領＋粉紅垂袖披肩 */}
        <mesh position={[0, 0.12, 0]}><cylinderGeometry args={[0.11, 0.08, 0.34, 10]} /><meshStandardMaterial color="#e5e5cb" roughness={0.6} /></mesh>
        <mesh position={[-0.18, 0.28, -0.04]} rotation={[0, 0, 0.42]}><coneGeometry args={[0.08, 0.26, 4]} /><meshStandardMaterial color="#4c0519" /></mesh>
        <mesh position={[0.18, 0.28, -0.04]} rotation={[0, 0, -0.42]}><coneGeometry args={[0.08, 0.26, 4]} /><meshStandardMaterial color="#4c0519" /></mesh>
        <mesh position={[0, 0.14, -0.06]}><boxGeometry args={[0.42, 0.24, 0.14]} /><meshStandardMaterial color="#f472b6" roughness={0.65} /></mesh>
        {/* 銀色腰環＋飄逸暗酒紅長裙與珊瑚粉條紋 */}
        <mesh position={[0, -0.06, 0]} rotation={[Math.PI / 2, 0, 0]}><torusGeometry args={[0.14, 0.025, 6, 14]} /><meshStandardMaterial color="#cbd5e1" metalness={0.85} /></mesh>
        <mesh position={[0, -0.28, 0]}><coneGeometry args={[0.28, 0.48, 12]} /><meshStandardMaterial color="#4c0519" roughness={0.6} /></mesh>
        <mesh position={[0, -0.28, 0.16]} rotation={[-0.25, 0, 0]}><boxGeometry args={[0.075, 0.44, 0.02]} /><meshStandardMaterial color="#fb7185" /></mesh>
        {/* 右骨臂＋巨型死神鐮刀 */}
        <group ref={animA} position={[0.24, 0.12, 0]}>
          <mesh position={[0, -0.14, 0]}><capsuleGeometry args={[0.036, 0.22, 4, 8]} /><meshStandardMaterial color="#e5e5cb" /></mesh>
          {!hideProps && (
            <group position={[0.02, -0.18, 0.08]} rotation={[0.55, 0, 0]}>
              {/* 鐮刀長柄（從 -0.51 延伸至頂端 +1.03） */}
              <mesh position={[0, 0.26, 0]}><cylinderGeometry args={[0.024, 0.024, 1.54, 8]} /><meshStandardMaterial color="#3f3f46" metalness={0.6} /></mesh>
              {/* 刀柄頂端接頭，緊密銜接鐮刀弧刃 */}
              <mesh position={[0, 1.02, 0]}><boxGeometry args={[0.06, 0.09, 0.12]} /><meshStandardMaterial color="#52525b" metalness={0.8} /></mesh>
              {/* 緊貼柄頂 (0, 1.02, 0) 向前下方彎曲的銀灰月牙鐮刀刃 */}
              <mesh position={[0, 0.68, 0]} rotation={[0, -Math.PI / 2, 0]} scale={[1, 1, 0.55]}><torusGeometry args={[0.34, 0.048, 6, 18, Math.PI * 0.62]} /><meshStandardMaterial color="#94a3b8" metalness={0.85} roughness={0.2} /></mesh>
              <mesh position={[0, 0.62, 0.34]} rotation={[Math.PI, 0, 0]}><coneGeometry args={[0.048, 0.16, 4]} /><meshStandardMaterial color="#cbd5e1" metalness={0.9} roughness={0.18} /></mesh>
            </group>
          )}
        </group>
        <group ref={animB} position={[-0.24, 0.12, 0]}>
          <mesh position={[0, -0.14, 0]}><capsuleGeometry args={[0.036, 0.22, 4, 8]} /><meshStandardMaterial color="#e5e5cb" /></mesh>
        </group>
        <group ref={legL} position={[-0.08, -0.44, 0]}><mesh position={[0, -0.08, 0]}><capsuleGeometry args={[0.036, 0.14, 4, 8]} /><meshStandardMaterial color="#d6d3c4" /></mesh></group>
        <group ref={legR} position={[0.08, -0.44, 0]}><mesh position={[0, -0.08, 0]}><capsuleGeometry args={[0.036, 0.14, 4, 8]} /><meshStandardMaterial color="#d6d3c4" /></mesh></group>
      </group>
    )
  }

  if (charId === 'glimmer') {
    /* Well Dweller 微光：草編尖斗笠＋深藍黑小鳥與尖藍喙＋大白眼黑瞳＋米黃草編斗篷＋高燃巨型火柴棒 */
    return (
      <group>
        {/* 招牌草編圓錐斗笠＋頂端打結草束 */}
        <mesh position={[0, 0.48, 0]}><coneGeometry args={[0.38, 0.28, 10]} /><meshStandardMaterial color="#d6c38c" roughness={0.85} /></mesh>
        <mesh position={[0, 0.65, 0]}><cylinderGeometry args={[0.045, 0.03, 0.1, 6]} /><meshStandardMaterial color="#bfa76f" roughness={0.85} /></mesh>
        {/* 深藍黑圓滾滾小鳥頭與身軀 */}
        <mesh position={[0, 0.24, 0]}><sphereGeometry args={[0.23, 14, 12]} /><meshStandardMaterial color="#0f172a" roughness={0.6} /></mesh>
        <mesh position={[0, -0.06, 0]}><sphereGeometry args={[0.25, 14, 12]} /><meshStandardMaterial color="#09090b" roughness={0.65} /></mesh>
        {/* 深藍尖鳥喙＋招牌大白眼黑瞳 */}
        <mesh position={[0, 0.22, 0.25]} rotation={[Math.PI / 2, 0, 0]}><coneGeometry args={[0.055, 0.15, 6]} /><meshStandardMaterial color="#1e3a5f" /></mesh>
        <mesh position={[-0.095, 0.27, 0.19]}><sphereGeometry args={[0.068, 10, 10]} /><meshBasicMaterial color="#ffffff" /></mesh>
        <mesh position={[0.095, 0.27, 0.19]}><sphereGeometry args={[0.068, 10, 10]} /><meshBasicMaterial color="#ffffff" /></mesh>
        <mesh position={[-0.1, 0.27, 0.245]}><sphereGeometry args={[0.036, 8, 8]} /><meshBasicMaterial color="#09090b" /></mesh>
        <mesh position={[0.1, 0.27, 0.245]}><sphereGeometry args={[0.036, 8, 8]} /><meshBasicMaterial color="#09090b" /></mesh>
        {/* 米黃破舊草編小披肩斗篷 */}
        <mesh position={[0, -0.08, -0.06]} rotation={[0.15, 0, 0]}><coneGeometry args={[0.31, 0.42, 10]} /><meshStandardMaterial color="#c9b57c" roughness={0.85} /></mesh>
        <mesh position={[0, -0.08, 0.21]}><boxGeometry args={[0.14, 0.26, 0.04]} /><meshStandardMaterial color="#a89360" roughness={0.85} /></mesh>
        {/* 右手＋高燃巨型火柴棒（高聳金橘火柱！） */}
        <group ref={animA} position={[0.24, 0.02, 0]}>
          <mesh position={[0, -0.1, 0]}><capsuleGeometry args={[0.045, 0.14, 4, 8]} /><meshStandardMaterial color="#09090b" /></mesh>
          {!hideProps && (
            <group position={[0, -0.14, 0.06]} rotation={[0.72, 0, 0]}>
              <mesh position={[0, 0.38, 0]}><boxGeometry args={[0.06, 0.88, 0.06]} /><meshStandardMaterial color="#8c5a32" roughness={0.85} /></mesh>
              <mesh position={[0, 0.82, 0]}><sphereGeometry args={[0.085, 10, 10]} /><meshStandardMaterial color="#7c2d12" emissive="#ea580c" emissiveIntensity={0.85} /></mesh>
              <mesh position={[0, 1.18, 0]}><coneGeometry args={[0.12, 0.62, 8]} /><meshStandardMaterial color="#f97316" emissive="#f97316" emissiveIntensity={1.6} transparent opacity={0.92} /></mesh>
              <mesh position={[0, 1.12, 0]}><coneGeometry args={[0.07, 0.48, 8]} /><meshBasicMaterial color="#fef08a" /></mesh>
            </group>
          )}
        </group>
        <group ref={animB} position={[-0.24, 0.02, 0]}><mesh position={[0, -0.1, 0]}><capsuleGeometry args={[0.045, 0.14, 4, 8]} /><meshStandardMaterial color="#09090b" /></mesh></group>
        <group ref={legL} position={[-0.1, -0.32, 0]}><mesh position={[0, -0.1, 0]}><capsuleGeometry args={[0.04, 0.14, 4, 8]} /><meshStandardMaterial color="#09090b" /></mesh></group>
        <group ref={legR} position={[0.1, -0.32, 0]}><mesh position={[0, -0.1, 0]}><capsuleGeometry args={[0.04, 0.14, 4, 8]} /><meshStandardMaterial color="#09090b" /></mesh></group>
      </group>
    )
  }

  if (charId === 'genichiro') {
    /* 隻狼：巴流 葦名弦一郎 — 蓬亂長髮＋赤身傷痕繩帶＋破敗袴與佩楯甲＋背後巨型漆紅大弓＋太刀 */
    return (
      <group>
        {/* 頭部＋陰鬱神情＋狂亂披肩黑褐長髮 */}
        <mesh position={[0, 0.42, 0]}><sphereGeometry args={[0.175, 14, 12]} /><meshStandardMaterial color="#c89a78" roughness={0.62} /></mesh>
        <mesh position={[0, 0.47, -0.02]}><sphereGeometry args={[0.185, 12, 10]} /><meshStandardMaterial color="#261c18" roughness={0.85} /></mesh>
        <mesh position={[0, 0.34, -0.14]} rotation={[0.22, 0, 0]}><coneGeometry args={[0.21, 0.34, 10]} /><meshStandardMaterial color="#1c1411" roughness={0.88} /></mesh>
        {[-0.12, -0.05, 0.05, 0.12].map((hx, idx) => (
          <mesh key={idx} position={[hx, 0.45, 0.13]} rotation={[0.2, 0, hx * 1.4]}><coneGeometry args={[0.045, 0.16, 6]} /><meshStandardMaterial color="#261c18" /></mesh>
        ))}
        {/* 銳利黃瞳微光 */}
        <mesh position={[-0.055, 0.41, 0.16]}><sphereGeometry args={[0.022, 6, 6]} /><meshBasicMaterial color="#fef08a" /></mesh>
        <mesh position={[0.055, 0.41, 0.16]}><sphereGeometry args={[0.022, 6, 6]} /><meshBasicMaterial color="#fef08a" /></mesh>
        {/* 赤裸結實上身＋胸背戰傷痕與斜纏粗麻繩 */}
        <mesh position={[0, 0.1, 0]} scale={[1.08, 1, 0.72]}><cylinderGeometry args={[0.21, 0.175, 0.44, 12]} /><meshStandardMaterial color="#c89a78" roughness={0.62} /></mesh>
        <mesh position={[0.03, 0.11, 0.14]} rotation={[0, 0, -0.62]}><boxGeometry args={[0.035, 0.28, 0.025]} /><meshStandardMaterial color="#7f1d1d" roughness={0.75} /></mesh>
        <mesh position={[0, 0.1, 0]} rotation={[0, 0, -0.78]}><torusGeometry args={[0.19, 0.018, 6, 16]} /><meshStandardMaterial color="#6b4c35" roughness={0.9} /></mesh>
        {/* 白色腰帶 Obi＋破損黑灰袴＋雙側鎧甲佩楯（Haidate） */}
        <mesh position={[0, -0.11, 0]}><cylinderGeometry args={[0.19, 0.2, 0.08, 12]} /><meshStandardMaterial color="#e7e5e4" roughness={0.8} /></mesh>
        <mesh position={[0, -0.24, 0]}><cylinderGeometry args={[0.21, 0.3, 0.28, 12]} /><meshStandardMaterial color="#292524" roughness={0.88} /></mesh>
        {[-0.12, 0.12].map((px, idx) => (
          <mesh key={idx} position={[px, -0.23, 0.16]} rotation={[-0.08, 0, idx === 0 ? 0.1 : -0.1]}><boxGeometry args={[0.14, 0.22, 0.04]} /><meshStandardMaterial color="#3f3f46" metalness={0.55} roughness={0.45} /></mesh>
        ))}
        {/* 背後斜掛：巴流漆紅巨型大弓＋弓弦＋腰間長刀鞘 */}
        {!hideProps && (
          <group position={[-0.02, 0.12, -0.17]} rotation={[0, 0, -0.72]}>
            <mesh rotation={[0, 0, -Math.PI / 2]}><torusGeometry args={[0.56, 0.034, 8, 22, Math.PI]} /><meshStandardMaterial color="#7f1d1d" roughness={0.42} metalness={0.2} /></mesh>
            <mesh position={[0, 0, 0]}><cylinderGeometry args={[0.008, 0.008, 1.12, 6]} /><meshBasicMaterial color="#e5e7eb" /></mesh>
            <mesh position={[0.04, -0.32, 0.04]} rotation={[0, 0, 1.82]}><cylinderGeometry args={[0.02, 0.022, 0.88, 6]} /><meshStandardMaterial color="#18181b" roughness={0.5} /></mesh>
          </group>
        )}
        {/* 右手＋不死斬／巴流太刀 */}
        <group ref={animA} position={[0.26, 0.14, 0]}>
          <mesh position={[0, -0.16, 0]}><capsuleGeometry args={[0.048, 0.22, 4, 8]} /><meshStandardMaterial color="#c89a78" roughness={0.62} /></mesh>
          {!hideProps && (
            <group position={[0, -0.24, 0.1]} rotation={[1.08, 0, 0]}>
              <mesh position={[0, 0.44, 0]}><boxGeometry args={[0.024, 0.92, 0.045]} /><meshStandardMaterial color="#f8fafc" emissive="#fde047" emissiveIntensity={0.28} metalness={0.85} roughness={0.18} /></mesh>
              <mesh position={[0, -0.02, 0]}><cylinderGeometry args={[0.052, 0.052, 0.02, 10]} /><meshStandardMaterial color="#78350f" metalness={0.65} /></mesh>
              <mesh position={[0, -0.13, 0]}><cylinderGeometry args={[0.02, 0.022, 0.22, 6]} /><meshStandardMaterial color="#18181b" /></mesh>
            </group>
          )}
        </group>
        <group ref={animB} position={[-0.26, 0.14, 0]}>
          <mesh position={[0, -0.16, 0]}><capsuleGeometry args={[0.048, 0.22, 4, 8]} /><meshStandardMaterial color="#c89a78" roughness={0.62} /></mesh>
        </group>
        {/* 赤足雙腿 */}
        <group ref={legL} position={[-0.1, -0.38, 0]}>
          <mesh position={[0, -0.1, 0]}><capsuleGeometry args={[0.048, 0.16, 4, 8]} /><meshStandardMaterial color="#c89a78" roughness={0.65} /></mesh>
        </group>
        <group ref={legR} position={[0.1, -0.38, 0]}>
          <mesh position={[0, -0.1, 0]}><capsuleGeometry args={[0.048, 0.16, 4, 8]} /><meshStandardMaterial color="#c89a78" roughness={0.65} /></mesh>
        </group>
      </group>
    )
  }

  if (charId === 'isshin') {
    /* 隻狼：劍聖 葦名一心 — 華麗金銅角飾兜鍪（黑羽後飾＋紅綴錣）＋淡藍白敞懷羽織＋精瘦戰軀＋長太刀＋背後十文字槍 */
    return (
      <group>
        {/* 滄桑面容＋山羊鬍 */}
        <mesh position={[0, 0.42, 0]}><sphereGeometry args={[0.17, 14, 12]} /><meshStandardMaterial color="#d4a688" roughness={0.62} /></mesh>
        <mesh position={[0, 0.27, 0.13]}><coneGeometry args={[0.045, 0.12, 6]} /><meshStandardMaterial color="#374151" /></mesh>
        <mesh position={[-0.055, 0.41, 0.155]}><sphereGeometry args={[0.02, 6, 6]} /><meshBasicMaterial color="#93c5fd" /></mesh>
        <mesh position={[0.055, 0.41, 0.155]}><sphereGeometry args={[0.02, 6, 6]} /><meshBasicMaterial color="#93c5fd" /></mesh>
        {/* 華麗金銅武士兜鍪（Kabuto）＋高立鍬形角＋黑羽翎飾＋赤色威錣 */}
        <mesh position={[0, 0.48, -0.01]}><sphereGeometry args={[0.195, 14, 12, 0, Math.PI * 2, 0, Math.PI * 0.56]} /><meshStandardMaterial color="#57534e" metalness={0.75} roughness={0.32} /></mesh>
        <mesh position={[0, 0.52, 0.17]} rotation={[0.18, 0, 0]}><boxGeometry args={[0.24, 0.036, 0.045]} /><meshStandardMaterial color="#eab308" metalness={0.8} roughness={0.22} /></mesh>
        <mesh position={[0, 0.72, 0.15]}><boxGeometry args={[0.048, 0.28, 0.025]} /><meshStandardMaterial color="#facc15" metalness={0.85} roughness={0.2} /></mesh>
        <mesh position={[-0.12, 0.65, 0.14]} rotation={[0, 0, 0.46]}><boxGeometry args={[0.042, 0.2, 0.022]} /><meshStandardMaterial color="#d97706" metalness={0.8} roughness={0.24} /></mesh>
        <mesh position={[0.12, 0.65, 0.14]} rotation={[0, 0, -0.46]}><boxGeometry args={[0.042, 0.2, 0.022]} /><meshStandardMaterial color="#d97706" metalness={0.8} roughness={0.24} /></mesh>
        <mesh position={[-0.03, 0.74, -0.1]} rotation={[-0.5, 0, 0.25]}><coneGeometry args={[0.055, 0.24, 6]} /><meshStandardMaterial color="#27272a" roughness={0.85} /></mesh>
        <mesh position={[0, 0.39, -0.08]} rotation={[0.12, 0, 0]}><cylinderGeometry args={[0.22, 0.28, 0.16, 12, 1, false, Math.PI * 0.6, Math.PI * 1.8]} /><meshStandardMaterial color="#7f1d1d" metalness={0.45} roughness={0.5} /></mesh>
        {/* 精瘦赤裸胸膛＋兩側飄逸淡銀藍白敞開羽織＋深色腰帶袴 */}
        <mesh position={[0, 0.08, 0.01]} scale={[0.92, 1, 0.66]}><cylinderGeometry args={[0.18, 0.15, 0.44, 10]} /><meshStandardMaterial color="#c89a78" roughness={0.62} /></mesh>
        <mesh position={[0, 0.04, -0.06]}><cylinderGeometry args={[0.23, 0.28, 0.56, 12, 1, false, Math.PI * 0.65, Math.PI * 1.7]} /><meshStandardMaterial color="#cbd5e1" roughness={0.55} /></mesh>
        {[-0.15, 0.15].map((wx, idx) => (
          <mesh key={idx} position={[wx, 0.02, 0.08]} rotation={[0, 0, idx === 0 ? 0.1 : -0.1]}><boxGeometry args={[0.13, 0.5, 0.12]} /><meshStandardMaterial color="#e2e8f0" roughness={0.55} /></mesh>
        ))}
        <mesh position={[0, -0.14, 0]}><cylinderGeometry args={[0.18, 0.2, 0.09, 12]} /><meshStandardMaterial color="#1e293b" roughness={0.75} /></mesh>
        <mesh position={[0, -0.28, 0]}><cylinderGeometry args={[0.2, 0.28, 0.24, 12]} /><meshStandardMaterial color="#334155" roughness={0.8} /></mesh>
        {/* 背後斜掛：十字刃十文字槍（Cross-Spear） */}
        {!hideProps && (
          <group position={[-0.04, 0.12, -0.18]} rotation={[0, 0, -0.58]}>
            <mesh position={[0, 0, 0]}><cylinderGeometry args={[0.02, 0.022, 1.38, 6]} /><meshStandardMaterial color="#3f2e21" roughness={0.75} /></mesh>
            <mesh position={[0, 0.72, 0]}><coneGeometry args={[0.042, 0.26, 4]} /><meshStandardMaterial color="#f1f5f9" metalness={0.88} roughness={0.18} /></mesh>
            <mesh position={[0, 0.58, 0]} rotation={[0, 0, Math.PI / 2]}><boxGeometry args={[0.032, 0.34, 0.018]} /><meshStandardMaterial color="#e2e8f0" metalness={0.85} roughness={0.2} /></mesh>
          </group>
        )}
        {/* 右手＋劍聖太刀（長刀身＋金銅鐔） */}
        <group ref={animA} position={[0.25, 0.14, 0]}>
          <mesh position={[0, -0.16, 0]}><capsuleGeometry args={[0.044, 0.22, 4, 8]} /><meshStandardMaterial color="#c89a78" roughness={0.62} /></mesh>
          {!hideProps && (
            <group position={[0, -0.24, 0.1]} rotation={[1.05, 0, 0]}>
              <mesh position={[0, 0.52, 0]}><boxGeometry args={[0.022, 1.06, 0.042]} /><meshStandardMaterial color="#f8fafc" emissive="#93c5fd" emissiveIntensity={0.26} metalness={0.9} roughness={0.15} /></mesh>
              <mesh position={[0, -0.02, 0]}><cylinderGeometry args={[0.052, 0.052, 0.02, 10]} /><meshStandardMaterial color="#d97706" metalness={0.78} /></mesh>
              <mesh position={[0, -0.14, 0]}><cylinderGeometry args={[0.02, 0.022, 0.24, 6]} /><meshStandardMaterial color="#78350f" /></mesh>
            </group>
          )}
        </group>
        <group ref={animB} position={[-0.25, 0.14, 0]}>
          <mesh position={[0, -0.16, 0]}><capsuleGeometry args={[0.044, 0.22, 4, 8]} /><meshStandardMaterial color="#c89a78" roughness={0.62} /></mesh>
        </group>
        <group ref={legL} position={[-0.09, -0.4, 0]}>
          <mesh position={[0, -0.1, 0]}><capsuleGeometry args={[0.042, 0.15, 4, 8]} /><meshStandardMaterial color="#334155" /></mesh>
        </group>
        <group ref={legR} position={[0.09, -0.4, 0]}>
          <mesh position={[0, -0.1, 0]}><capsuleGeometry args={[0.042, 0.15, 4, 8]} /><meshStandardMaterial color="#334155" /></mesh>
        </group>
      </group>
    )
  }

  // ── 神魔之塔（五屬性主角：莫莉 / 肖恩 / 鄧肯 / 奈寶尼 / 安多）──
  if (charId === 'molly') {
    return (
      <group>
        {/* 暖栗棕波浪長髮＋藍寶石黃金王冠＋碧綠雙眸＋銀白肩甲＋寶藍金飾胸衣短裙＋三叉青藍水晶法杖 */}
        <mesh position={[0, 0.42, 0.01]}><sphereGeometry args={[0.175, 14, 12]} /><meshStandardMaterial color="#fde8d7" roughness={0.55} /></mesh>
        <mesh position={[0, 0.45, -0.04]}><sphereGeometry args={[0.195, 14, 12]} /><meshStandardMaterial color="#6b3e26" roughness={0.48} /></mesh>
        <mesh position={[0, 0.22, -0.15]} rotation={[0.16, 0, 0]}><boxGeometry args={[0.34, 0.48, 0.09]} /><meshStandardMaterial color="#854d27" roughness={0.5} /></mesh>
        {/* 黃金藍寶石王冠 */}
        <mesh position={[0, 0.59, 0.06]} rotation={[0.15, 0, 0]}><cylinderGeometry args={[0.14, 0.16, 0.08, 8]} /><meshStandardMaterial color="#eab308" metalness={0.75} roughness={0.25} /></mesh>
        <mesh position={[0, 0.61, 0.17]}><octahedronGeometry args={[0.045, 0]} /><meshStandardMaterial color="#0284c7" emissive="#38bdf8" emissiveIntensity={1.1} /></mesh>
        <mesh position={[-0.055, 0.42, 0.165]}><sphereGeometry args={[0.025, 6, 6]} /><meshBasicMaterial color="#22c55e" /></mesh>
        <mesh position={[0.055, 0.42, 0.165]}><sphereGeometry args={[0.025, 6, 6]} /><meshBasicMaterial color="#22c55e" /></mesh>
        {/* 寶藍束腰＋裸露腰線＋金藍荷葉短裙 */}
        <mesh position={[0, 0.13, 0]}><cylinderGeometry args={[0.15, 0.13, 0.24, 12]} /><meshStandardMaterial color="#0284c7" roughness={0.45} /></mesh>
        <mesh position={[0, 0.0, 0]}><cylinderGeometry args={[0.11, 0.12, 0.11, 10]} /><meshStandardMaterial color="#fde8d7" roughness={0.6} /></mesh>
        <mesh position={[0, -0.18, 0]}><cylinderGeometry args={[0.16, 0.34, 0.28, 14]} /><meshStandardMaterial color="#0369a1" roughness={0.5} /></mesh>
        <mesh position={[0, 0.15, 0.13]}><boxGeometry args={[0.16, 0.04, 0.04]} /><meshStandardMaterial color="#eab308" metalness={0.75} /></mesh>
        {/* 銀白金邊肩甲 */}
        <mesh position={[-0.22, 0.22, 0]}><boxGeometry args={[0.11, 0.1, 0.16]} /><meshStandardMaterial color="#e2e8f0" metalness={0.7} roughness={0.28} /></mesh>
        <mesh position={[0.22, 0.22, 0]}><boxGeometry args={[0.11, 0.1, 0.16]} /><meshStandardMaterial color="#e2e8f0" metalness={0.7} roughness={0.28} /></mesh>
        {/* 懸浮水元素青白三角菱晶 */}
        <mesh position={[-0.36, 0.38, 0.08]}><octahedronGeometry args={[0.095, 0]} /><meshStandardMaterial color="#38bdf8" emissive="#bae6fd" emissiveIntensity={1.3} /></mesh>
        <group ref={animA} position={[0.24, 0.15, 0]}>
          <mesh position={[0, -0.16, 0]}><capsuleGeometry args={[0.04, 0.22, 4, 8]} /><meshStandardMaterial color="#e2e8f0" /></mesh>
          {!hideProps && (
            <group position={[0, -0.22, 0.1]} rotation={[0.85, 0, 0]}>
              <mesh position={[0, 0.38, 0]}><cylinderGeometry args={[0.02, 0.02, 1.06, 8]} /><meshStandardMaterial color="#cbd5e1" metalness={0.65} /></mesh>
              <mesh position={[0, 0.94, 0]}><torusGeometry args={[0.09, 0.02, 6, 14, Math.PI]} /><meshStandardMaterial color="#e2e8f0" metalness={0.7} /></mesh>
              <mesh position={[0, 0.96, 0]}><octahedronGeometry args={[0.085, 0]} /><meshStandardMaterial color="#38bdf8" emissive="#bae6fd" emissiveIntensity={1.45} /></mesh>
            </group>
          )}
        </group>
        <group ref={animB} position={[-0.24, 0.15, 0]}>
          <mesh position={[0, -0.16, 0]}><capsuleGeometry args={[0.04, 0.22, 4, 8]} /><meshStandardMaterial color="#fde8d7" /></mesh>
        </group>
        <group ref={legL} position={[-0.09, -0.4, 0]}><mesh position={[0, -0.1, 0]}><capsuleGeometry args={[0.04, 0.16, 4, 8]} /><meshStandardMaterial color="#f8fafc" /></mesh></group>
        <group ref={legR} position={[0.09, -0.4, 0]}><mesh position={[0, -0.1, 0]}><capsuleGeometry args={[0.04, 0.16, 4, 8]} /><meshStandardMaterial color="#f8fafc" /></mesh></group>
      </group>
    )
  }

  if (charId === 'sean') {
    return (
      <group>
        {/* 暖褐金中分短髮與小馬尾＋赤紅圓環額飾＋深藍雙瞳＋銀邊紅鎧甲＋深灰披風＋熾焰長劍 */}
        <mesh position={[0, 0.42, 0.01]}><sphereGeometry args={[0.17, 14, 12]} /><meshStandardMaterial color="#fde8d7" roughness={0.58} /></mesh>
        <mesh position={[0, 0.48, -0.02]}><sphereGeometry args={[0.19, 12, 10]} /><meshStandardMaterial color="#9a6b3e" roughness={0.48} /></mesh>
        <mesh position={[0.03, 0.34, -0.18]} rotation={[0.4, 0, 0.2]}><coneGeometry args={[0.035, 0.18, 6]} /><meshStandardMaterial color="#9a6b3e" /></mesh>
        {/* 赤紅額飾 */}
        <mesh position={[0, 0.49, 0.14]} rotation={[Math.PI / 2 - 0.15, 0, 0]}><torusGeometry args={[0.045, 0.014, 6, 12]} /><meshStandardMaterial color="#dc2626" emissive="#ef4444" emissiveIntensity={0.4} /></mesh>
        <mesh position={[-0.055, 0.42, 0.165]}><sphereGeometry args={[0.024, 6, 6]} /><meshBasicMaterial color="#2563eb" /></mesh>
        <mesh position={[0.055, 0.42, 0.165]}><sphereGeometry args={[0.024, 6, 6]} /><meshBasicMaterial color="#2563eb" /></mesh>
        {/* 銀邊緋紅胸甲與橘黑下擺戰衣＋深灰披風 */}
        <mesh position={[0, 0.08, 0]}><boxGeometry args={[0.36, 0.42, 0.22]} /><meshStandardMaterial color="#b91c1c" metalness={0.58} roughness={0.32} /></mesh>
        <mesh position={[0, -0.18, 0]}><cylinderGeometry args={[0.2, 0.3, 0.28, 10]} /><meshStandardMaterial color="#ea580c" roughness={0.55} /></mesh>
        <mesh position={[0, 0.04, 0.12]} rotation={[0, 0, 0.35]}><boxGeometry args={[0.36, 0.055, 0.05]} /><meshStandardMaterial color="#78350f" /></mesh>
        <mesh position={[0, 0.0, -0.15]} rotation={[0.18, 0, 0]}><boxGeometry args={[0.4, 0.64, 0.05]} /><meshStandardMaterial color="#334155" roughness={0.75} /></mesh>
        <mesh position={[-0.24, 0.22, 0]}><boxGeometry args={[0.13, 0.11, 0.19]} /><meshStandardMaterial color="#dc2626" metalness={0.62} roughness={0.28} /></mesh>
        <mesh position={[0.24, 0.22, 0]}><boxGeometry args={[0.13, 0.11, 0.19]} /><meshStandardMaterial color="#dc2626" metalness={0.62} roughness={0.28} /></mesh>
        <mesh position={[-0.38, 0.42, 0.06]}><octahedronGeometry args={[0.085, 0]} /><meshStandardMaterial color="#ef4444" emissive="#fb923c" emissiveIntensity={1.3} /></mesh>
        <group ref={animA} position={[0.26, 0.15, 0]}>
          <mesh position={[0, -0.16, 0]}><capsuleGeometry args={[0.046, 0.22, 4, 8]} /><meshStandardMaterial color="#991b1b" /></mesh>
          {!hideProps && (
            <group position={[0, -0.22, 0.12]} rotation={[1.05, 0, 0]}>
              <mesh position={[0, 0.54, 0]}><boxGeometry args={[0.05, 1.04, 0.095]} /><meshStandardMaterial color="#f97316" emissive="#fb923c" emissiveIntensity={1.15} metalness={0.5} /></mesh>
              <mesh position={[0, -0.02, 0]}><boxGeometry args={[0.2, 0.04, 0.08]} /><meshStandardMaterial color="#cbd5e1" metalness={0.8} /></mesh>
              <mesh position={[0, -0.15, 0]}><cylinderGeometry args={[0.024, 0.024, 0.24, 6]} /><meshStandardMaterial color="#27272a" /></mesh>
            </group>
          )}
        </group>
        <group ref={animB} position={[-0.26, 0.15, 0]}><mesh position={[0, -0.16, 0]}><capsuleGeometry args={[0.046, 0.22, 4, 8]} /><meshStandardMaterial color="#991b1b" /></mesh></group>
        <group ref={legL} position={[-0.1, -0.36, 0]}><mesh position={[0, -0.1, 0]}><capsuleGeometry args={[0.046, 0.16, 4, 8]} /><meshStandardMaterial color="#991b1b" /></mesh></group>
        <group ref={legR} position={[0.1, -0.36, 0]}><mesh position={[0, -0.1, 0]}><capsuleGeometry args={[0.046, 0.16, 4, 8]} /><meshStandardMaterial color="#991b1b" /></mesh></group>
      </group>
    )
  }

  if (charId === 'duncan') {
    return (
      <group>
        {/* 後梳深棕黑髮＋橘紅部族臉紋與紅眸＋裸肌上身＋毛皮墨綠長大衣＋雙柄翡翠戰戟 */}
        <mesh position={[0, 0.42, 0.01]}><sphereGeometry args={[0.18, 14, 12]} /><meshStandardMaterial color="#e0ac8c" roughness={0.62} /></mesh>
        <mesh position={[0, 0.48, -0.04]}><sphereGeometry args={[0.195, 12, 10]} /><meshStandardMaterial color="#3d281c" roughness={0.5} /></mesh>
        <mesh position={[-0.085, 0.38, 0.14]}><boxGeometry args={[0.035, 0.05, 0.02]} /><meshBasicMaterial color="#ea580c" /></mesh>
        <mesh position={[0.085, 0.38, 0.14]}><boxGeometry args={[0.035, 0.05, 0.02]} /><meshBasicMaterial color="#ea580c" /></mesh>
        <mesh position={[-0.055, 0.42, 0.17]}><sphereGeometry args={[0.024, 6, 6]} /><meshBasicMaterial color="#dc2626" /></mesh>
        <mesh position={[0.055, 0.42, 0.17]}><sphereGeometry args={[0.024, 6, 6]} /><meshBasicMaterial color="#dc2626" /></mesh>
        {/* 壯碩裸上身＋毛皮綠領＋墨綠藍底長擺 */}
        <mesh position={[0, 0.08, 0]}><boxGeometry args={[0.38, 0.44, 0.24]} /><meshStandardMaterial color="#e0ac8c" roughness={0.62} /></mesh>
        <mesh position={[0, 0.22, -0.04]}><torusGeometry args={[0.21, 0.055, 8, 16]} /><meshStandardMaterial color="#a8a29e" roughness={0.85} /></mesh>
        <mesh position={[0, -0.14, -0.04]}><cylinderGeometry args={[0.24, 0.36, 0.42, 12]} /><meshStandardMaterial color="#166534" roughness={0.6} /></mesh>
        <mesh position={[-0.25, 0.16, 0]}><boxGeometry args={[0.11, 0.12, 0.14]} /><meshStandardMaterial color="#4ade80" metalness={0.45} /></mesh>
        <mesh position={[-0.4, 0.42, 0.06]}><octahedronGeometry args={[0.095, 0]} /><meshStandardMaterial color="#22c55e" emissive="#4ade80" emissiveIntensity={1.25} /></mesh>
        {/* 雙柄發光翡翠戰戟 */}
        <group ref={animA} position={[0.29, 0.15, 0]}>
          <mesh position={[0, -0.17, 0]}><capsuleGeometry args={[0.052, 0.24, 4, 8]} /><meshStandardMaterial color="#e0ac8c" /></mesh>
          {!hideProps && (
            <group position={[0, -0.22, 0.1]} rotation={[0.95, 0, 0]}>
              <mesh position={[0, 0.35, 0]}><cylinderGeometry args={[0.022, 0.022, 1.15, 6]} /><meshStandardMaterial color="#78350f" /></mesh>
              <mesh position={[0, 0.88, 0]}><coneGeometry args={[0.085, 0.34, 4]} /><meshStandardMaterial color="#86efac" emissive="#4ade80" emissiveIntensity={1.1} metalness={0.5} /></mesh>
            </group>
          )}
        </group>
        <group ref={animB} position={[-0.29, 0.15, 0]}>
          <mesh position={[0, -0.17, 0]}><capsuleGeometry args={[0.052, 0.24, 4, 8]} /><meshStandardMaterial color="#e0ac8c" /></mesh>
          {!hideProps && (
            <group position={[0, -0.22, 0.1]} rotation={[1.1, 0, 0]}>
              <mesh position={[0, 0.32, 0]}><cylinderGeometry args={[0.02, 0.02, 1.05, 6]} /><meshStandardMaterial color="#78350f" /></mesh>
              <mesh position={[0, 0.82, 0]}><coneGeometry args={[0.075, 0.3, 4]} /><meshStandardMaterial color="#86efac" emissive="#22c55e" emissiveIntensity={1.0} metalness={0.5} /></mesh>
            </group>
          )}
        </group>
        <group ref={legL} position={[-0.12, -0.37, 0]}><mesh position={[0, -0.11, 0]}><capsuleGeometry args={[0.052, 0.17, 4, 8]} /><meshStandardMaterial color="#4d7c0f" /></mesh></group>
        <group ref={legR} position={[0.12, -0.37, 0]}><mesh position={[0, -0.11, 0]}><capsuleGeometry args={[0.052, 0.17, 4, 8]} /><meshStandardMaterial color="#4d7c0f" /></mesh></group>
      </group>
    )
  }

  if (charId === 'nathaniel') {
    return (
      <group>
        {/* 淡金飄逸長髮＋藍青雙眼＋白色高立領公爵長袍＋金質雕花胸甲＋雙耀金聖言光劍 */}
        <mesh position={[0, 0.42, 0.01]}><sphereGeometry args={[0.175, 14, 12]} /><meshStandardMaterial color="#fde8d7" roughness={0.55} /></mesh>
        <mesh position={[0, 0.46, -0.02]}><sphereGeometry args={[0.195, 14, 12]} /><meshStandardMaterial color="#e5c158" roughness={0.35} /></mesh>
        <mesh position={[0, 0.26, -0.15]} rotation={[0.16, 0, 0]}><boxGeometry args={[0.36, 0.44, 0.07]} /><meshStandardMaterial color="#e5c158" roughness={0.38} /></mesh>
        <mesh position={[-0.055, 0.42, 0.165]}><sphereGeometry args={[0.024, 6, 6]} /><meshBasicMaterial color="#0891b2" /></mesh>
        <mesh position={[0.055, 0.42, 0.165]}><sphereGeometry args={[0.024, 6, 6]} /><meshBasicMaterial color="#0891b2" /></mesh>
        {/* 白金高立領風衣＋金色胸甲 */}
        <mesh position={[0, 0.26, -0.08]}><cylinderGeometry args={[0.23, 0.18, 0.22, 10, 1, true]} /><meshStandardMaterial color="#f8fafc" side={THREE.DoubleSide} roughness={0.4} /></mesh>
        <mesh position={[0, 0.08, 0]}><cylinderGeometry args={[0.18, 0.22, 0.44, 12]} /><meshStandardMaterial color="#d97706" metalness={0.68} roughness={0.28} /></mesh>
        <mesh position={[0, -0.18, -0.02]}><cylinderGeometry args={[0.22, 0.34, 0.36, 12]} /><meshStandardMaterial color="#f8fafc" roughness={0.45} /></mesh>
        <mesh position={[0, 0.06, -0.16]} rotation={[0.2, 0, 0]}><boxGeometry args={[0.44, 0.62, 0.05]} /><meshStandardMaterial color="#f1f5f9" roughness={0.45} /></mesh>
        <mesh position={[-0.36, 0.4, 0.08]}><octahedronGeometry args={[0.09, 0]} /><meshStandardMaterial color="#fde047" emissive="#fef08a" emissiveIntensity={1.35} /></mesh>
        <group ref={animA} position={[0.25, 0.15, 0]}>
          <mesh position={[0, -0.16, 0]}><capsuleGeometry args={[0.044, 0.22, 4, 8]} /><meshStandardMaterial color="#f8fafc" /></mesh>
          {!hideProps && (
            <group position={[0, -0.22, 0.1]} rotation={[1.0, 0, 0]}>
              <mesh position={[0, 0.45, 0]}><boxGeometry args={[0.036, 0.92, 0.075]} /><meshStandardMaterial color="#fef08a" emissive="#facc15" emissiveIntensity={1.25} /></mesh>
              <mesh position={[0, -0.03, 0]}><boxGeometry args={[0.16, 0.035, 0.06]} /><meshStandardMaterial color="#f8fafc" metalness={0.7} /></mesh>
            </group>
          )}
        </group>
        <group ref={animB} position={[-0.25, 0.15, 0]}>
          <mesh position={[0, -0.16, 0]}><capsuleGeometry args={[0.044, 0.22, 4, 8]} /><meshStandardMaterial color="#f8fafc" /></mesh>
          {!hideProps && (
            <group position={[0, -0.22, 0.1]} rotation={[1.1, 0, 0]}>
              <mesh position={[0, 0.42, 0]}><boxGeometry args={[0.032, 0.84, 0.065]} /><meshStandardMaterial color="#fde047" emissive="#eab308" emissiveIntensity={1.15} /></mesh>
            </group>
          )}
        </group>
        <group ref={legL} position={[-0.09, -0.4, 0]}><mesh position={[0, -0.1, 0]}><capsuleGeometry args={[0.044, 0.15, 4, 8]} /><meshStandardMaterial color="#374151" /></mesh></group>
        <group ref={legR} position={[0.09, -0.4, 0]}><mesh position={[0, -0.1, 0]}><capsuleGeometry args={[0.044, 0.15, 4, 8]} /><meshStandardMaterial color="#374151" /></mesh></group>
      </group>
    )
  }

  if (charId === 'endor') {
    return (
      <group>
        {/* 深咖啡短鮑伯頭＋紅金髮帶與垂珠＋發光純白雙眼＋灰藍圍巾＋紫金緊身衣短裙＋巨型白骨骷髏＋桃紅靈體觸鬚 */}
        <mesh position={[0, 0.42, 0.01]}><sphereGeometry args={[0.17, 14, 12]} /><meshStandardMaterial color="#f3e8ff" roughness={0.55} /></mesh>
        <mesh position={[0, 0.45, -0.04]}><sphereGeometry args={[0.195, 14, 12]} /><meshStandardMaterial color="#3b1f1a" roughness={0.48} /></mesh>
        <mesh position={[0, 0.51, 0.02]} rotation={[0.18, 0, 0]}><torusGeometry args={[0.185, 0.022, 6, 16]} /><meshStandardMaterial color="#dc2626" /></mesh>
        <mesh position={[-0.055, 0.42, 0.16]}><sphereGeometry args={[0.025, 6, 6]} /><meshBasicMaterial color="#fefce8" /></mesh>
        <mesh position={[0.055, 0.42, 0.16]}><sphereGeometry args={[0.025, 6, 6]} /><meshBasicMaterial color="#fefce8" /></mesh>
        {/* 深藍灰圍巾領＋紫金束衣＋深紫不規則長擺裙 */}
        <mesh position={[0, 0.24, 0.01]}><torusGeometry args={[0.16, 0.048, 8, 14]} /><meshStandardMaterial color="#334155" roughness={0.7} /></mesh>
        <mesh position={[0, 0.09, 0]}><cylinderGeometry args={[0.14, 0.13, 0.24, 12]} /><meshStandardMaterial color="#581c87" roughness={0.5} /></mesh>
        <mesh position={[0, -0.2, 0]}><cylinderGeometry args={[0.16, 0.3, 0.34, 12]} /><meshStandardMaterial color="#3b0764" roughness={0.55} /></mesh>
        {/* 旁側浮空巨大骨白骷髏＋桃紅靈體與暗黑球 */}
        <group position={[-0.36, 0.18, 0.05]}>
          <mesh><sphereGeometry args={[0.13, 10, 10]} /><meshStandardMaterial color="#e5e7eb" roughness={0.55} /></mesh>
          <mesh position={[-0.04, 0.02, 0.11]}><sphereGeometry args={[0.028, 6, 6]} /><meshBasicMaterial color="#18181b" /></mesh>
          <mesh position={[0.04, 0.02, 0.11]}><sphereGeometry args={[0.028, 6, 6]} /><meshBasicMaterial color="#18181b" /></mesh>
          <mesh position={[-0.14, 0.22, -0.05]}><sphereGeometry args={[0.07, 8, 8]} /><meshBasicMaterial color="#09090b" /></mesh>
        </group>
        <mesh position={[0.34, 0.28, -0.08]} rotation={[0.3, 0.2, -0.6]}><torusGeometry args={[0.16, 0.026, 6, 14, Math.PI * 1.4]} /><meshBasicMaterial color="#ec4899" /></mesh>
        <group ref={animA} position={[0.24, 0.14, 0]}>
          <mesh position={[0, -0.16, 0]}><capsuleGeometry args={[0.04, 0.22, 4, 8]} /><meshStandardMaterial color="#3b1f1a" /></mesh>
          {!hideProps && (
            <group position={[0, -0.22, 0.1]} rotation={[1.05, 0, 0]}>
              <mesh position={[0, 0.42, 0]}><boxGeometry args={[0.032, 0.85, 0.06]} /><meshStandardMaterial color="#ec4899" emissive="#a855f7" emissiveIntensity={1.2} /></mesh>
            </group>
          )}
        </group>
        <group ref={animB} position={[-0.24, 0.14, 0]}><mesh position={[0, -0.16, 0]}><capsuleGeometry args={[0.04, 0.22, 4, 8]} /><meshStandardMaterial color="#3b1f1a" /></mesh></group>
        <group ref={legL} position={[-0.09, -0.4, 0]}><mesh position={[0, -0.1, 0]}><capsuleGeometry args={[0.038, 0.15, 4, 8]} /><meshStandardMaterial color="#18181b" /></mesh></group>
        <group ref={legR} position={[0.09, -0.4, 0]}><mesh position={[0, -0.1, 0]}><capsuleGeometry args={[0.038, 0.15, 4, 8]} /><meshStandardMaterial color="#18181b" /></mesh></group>
      </group>
    )
  }

  // ── Starblast：Tier 7 終極星艦（Odyssey / Shadow X-3 / Bastion / Aries）──
  if (charId === 'sbOdyssey' || charId === 'sbX3' || charId === 'sbBastion' || charId === 'sbAries') {
    return <StarblastShipMesh charId={charId} />
  }

  // ── 神偷奶爸：維克特 Vector（招牌橘色連帽運動服＋白條紋＋蘑菇頭＋黑框方形眼鏡＋食人魚發射槍）──
  if (charId === 'vector') {
    return (
      <group>
        {/* 頭部＋招牌深褐蘑菇頭＋厚重黑框方形眼鏡＋得意露齒笑 */}
        <mesh position={[0, 0.43, 0.01]}><sphereGeometry args={[0.18, 14, 12]} /><meshStandardMaterial color="#f5ccb0" roughness={0.6} /></mesh>
        <mesh position={[0, 0.49, -0.01]}><sphereGeometry args={[0.195, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.58]} /><meshStandardMaterial color="#3b1f14" roughness={0.7} /></mesh>
        <mesh position={[0, 0.51, 0.09]}><boxGeometry args={[0.31, 0.075, 0.14]} /><meshStandardMaterial color="#3b1f14" roughness={0.65} /></mesh>
        {/* 黑框粗邊眼鏡（左右鏡框＋鼻橋） */}
        <mesh position={[-0.068, 0.43, 0.172]}><boxGeometry args={[0.1, 0.068, 0.028]} /><meshStandardMaterial color="#09090b" /></mesh>
        <mesh position={[0.068, 0.43, 0.172]}><boxGeometry args={[0.1, 0.068, 0.028]} /><meshStandardMaterial color="#09090b" /></mesh>
        <mesh position={[-0.068, 0.43, 0.184]}><boxGeometry args={[0.072, 0.044, 0.014]} /><meshStandardMaterial color="#f8fafc" /></mesh>
        <mesh position={[0.068, 0.43, 0.184]}><boxGeometry args={[0.072, 0.044, 0.014]} /><meshStandardMaterial color="#f8fafc" /></mesh>
        <mesh position={[-0.068, 0.43, 0.192]}><sphereGeometry args={[0.016, 6, 6]} /><meshBasicMaterial color="#09090b" /></mesh>
        <mesh position={[0.068, 0.43, 0.192]}><sphereGeometry args={[0.016, 6, 6]} /><meshBasicMaterial color="#09090b" /></mesh>
        <mesh position={[0, 0.435, 0.175]}><boxGeometry args={[0.045, 0.022, 0.022]} /><meshStandardMaterial color="#09090b" /></mesh>
        {/* 招牌高領橘色拉鍊運動上衣＋白色拉鍊＆胸前白邊＋背後飛鼠翼袋 */}
        <mesh position={[0, 0.25, -0.02]}><cylinderGeometry args={[0.15, 0.16, 0.1, 12]} /><meshStandardMaterial color="#f97316" /></mesh>
        <mesh position={[0, 0.06, 0]}><cylinderGeometry args={[0.165, 0.185, 0.42, 12]} /><meshStandardMaterial color="#f97316" roughness={0.55} /></mesh>
        <mesh position={[0, 0.06, 0.15]}><boxGeometry args={[0.032, 0.4, 0.05]} /><meshStandardMaterial color="#f8fafc" /></mesh>
        <mesh position={[0, 0.1, -0.14]}><boxGeometry args={[0.24, 0.3, 0.09]} /><meshStandardMaterial color="#ea580c" /></mesh>
        <mesh position={[0, -0.16, 0]}><boxGeometry args={[0.34, 0.12, 0.22]} /><meshStandardMaterial color="#f97316" /></mesh>
        {/* 右手＋食人魚發射槍 */}
        <group ref={animA} position={[0.24, 0.15, 0]}>
          <mesh position={[0, -0.15, 0]}><capsuleGeometry args={[0.045, 0.22, 4, 8]} /><meshStandardMaterial color="#f97316" /></mesh>
          <mesh position={[0.045, -0.14, 0]}><boxGeometry args={[0.016, 0.22, 0.03]} /><meshStandardMaterial color="#f8fafc" /></mesh>
          {!hideProps && (
            <group position={[0, -0.2, 0.18]} rotation={[0.15, 0, 0]}>
              <mesh position={[0, 0, 0.12]} rotation={[Math.PI / 2, 0, 0]}><cylinderGeometry args={[0.055, 0.065, 0.38, 10]} /><meshStandardMaterial color="#334155" metalness={0.7} /></mesh>
              <mesh position={[0, 0.02, 0.34]}><sphereGeometry args={[0.072, 10, 10]} /><meshStandardMaterial color="#ef4444" emissive="#dc2626" emissiveIntensity={0.4} /></mesh>
              <mesh position={[0, -0.02, 0.4]}><boxGeometry args={[0.065, 0.03, 0.05]} /><meshBasicMaterial color="#f8fafc" /></mesh>
            </group>
          )}
        </group>
        {/* 左手＋白條紋 */}
        <group ref={animB} position={[-0.24, 0.15, 0]}>
          <mesh position={[0, -0.15, 0]}><capsuleGeometry args={[0.045, 0.22, 4, 8]} /><meshStandardMaterial color="#f97316" /></mesh>
          <mesh position={[-0.045, -0.14, 0]}><boxGeometry args={[0.016, 0.22, 0.03]} /><meshStandardMaterial color="#f8fafc" /></mesh>
        </group>
        {/* 雙腿：橘色運動褲＋白側條紋＋白色運動鞋 */}
        <group ref={legL} position={[-0.09, -0.26, 0]}>
          <mesh position={[0, -0.14, 0]}><capsuleGeometry args={[0.048, 0.22, 4, 8]} /><meshStandardMaterial color="#f97316" /></mesh>
          <mesh position={[-0.046, -0.14, 0]}><boxGeometry args={[0.016, 0.24, 0.03]} /><meshStandardMaterial color="#f8fafc" /></mesh>
          <mesh position={[0, -0.28, 0.03]}><boxGeometry args={[0.09, 0.07, 0.15]} /><meshStandardMaterial color="#f8fafc" /></mesh>
        </group>
        <group ref={legR} position={[0.09, -0.26, 0]}>
          <mesh position={[0, -0.14, 0]}><capsuleGeometry args={[0.048, 0.22, 4, 8]} /><meshStandardMaterial color="#f97316" /></mesh>
          <mesh position={[0.046, -0.14, 0]}><boxGeometry args={[0.016, 0.24, 0.03]} /><meshStandardMaterial color="#f8fafc" /></mesh>
          <mesh position={[0, -0.28, 0.03]}><boxGeometry args={[0.09, 0.07, 0.15]} /><meshStandardMaterial color="#f8fafc" /></mesh>
        </group>
      </group>
    )
  }

  // ── Infinity Blade：不死神王 雷德里亞（象牙金三尖冠太陽頭盔＋無面黑縫面罩＋太陽神鎧＋太陽風暴盾＋無盡之劍）──
  if (charId === 'raidriar') {
    return (
      <group>
        {/* 象牙金頭盔與三尖王冠＋深黑無面垂直裂縫護面 */}
        <mesh position={[0, 0.44, 0]}><sphereGeometry args={[0.175, 12, 12]} /><meshStandardMaterial color="#18181b" roughness={0.65} /></mesh>
        <mesh position={[0, 0.45, 0.03]}><cylinderGeometry args={[0.145, 0.165, 0.34, 8]} /><meshStandardMaterial color="#d6c89d" metalness={0.58} roughness={0.32} /></mesh>
        {/* 頭盔中央豎縫與三尖冠角 */}
        <mesh position={[0, 0.44, 0.18]}><boxGeometry args={[0.025, 0.25, 0.03]} /><meshStandardMaterial color="#09090b" /></mesh>
        <mesh position={[0, 0.69, 0.05]}><coneGeometry args={[0.05, 0.2, 4]} /><meshStandardMaterial color="#e5d7ad" metalness={0.65} roughness={0.28} /></mesh>
        <mesh position={[-0.1, 0.63, 0.04]} rotation={[0, 0, 0.2]}><coneGeometry args={[0.035, 0.14, 4]} /><meshStandardMaterial color="#d6c89d" metalness={0.65} roughness={0.3} /></mesh>
        <mesh position={[0.1, 0.63, 0.04]} rotation={[0, 0, -0.2]}><coneGeometry args={[0.035, 0.14, 4]} /><meshStandardMaterial color="#d6c89d" metalness={0.65} roughness={0.3} /></mesh>
        {/* 太陽神象牙金雕刻胸甲與深炭灰肋紋內甲 */}
        <mesh position={[0, 0.05, 0]}><boxGeometry args={[0.38, 0.5, 0.24]} /><meshStandardMaterial color="#1e2024" roughness={0.6} /></mesh>
        <mesh position={[0, 0.14, 0.02]}><boxGeometry args={[0.42, 0.3, 0.27]} /><meshStandardMaterial color="#d6c89d" metalness={0.58} roughness={0.3} /></mesh>
        <mesh position={[0, 0.15, 0.165]}><octahedronGeometry args={[0.055, 0]} /><meshStandardMaterial color="#38bdf8" emissive="#7dd3fc" emissiveIntensity={1.1} /></mesh>
        {/* 雙層象牙金弧形肩甲 */}
        <mesh position={[-0.27, 0.24, 0]} rotation={[0, 0, 0.28]}><boxGeometry args={[0.16, 0.12, 0.26]} /><meshStandardMaterial color="#d6c89d" metalness={0.6} roughness={0.3} /></mesh>
        <mesh position={[0.27, 0.24, 0]} rotation={[0, 0, -0.28]}><boxGeometry args={[0.16, 0.12, 0.26]} /><meshStandardMaterial color="#d6c89d" metalness={0.6} roughness={0.3} /></mesh>
        {/* 右手＋經典無盡之劍（圓形鑰匙孔劍格＋藍銀發光劍刃） */}
        <group ref={animA} position={[0.27, 0.14, 0]}>
          <mesh position={[0, -0.15, 0]}><capsuleGeometry args={[0.048, 0.23, 4, 8]} /><meshStandardMaterial color="#d6c89d" metalness={0.55} /></mesh>
          {!hideProps && (
            <group position={[0, -0.22, 0.12]} rotation={[1.05, 0, 0]}>
              <mesh position={[0, -0.14, 0]}><cylinderGeometry args={[0.022, 0.024, 0.22, 6]} /><meshStandardMaterial color="#27272a" /></mesh>
              <mesh position={[0, 0.02, 0]} rotation={[0, Math.PI / 2, 0]}><torusGeometry args={[0.085, 0.024, 6, 14]} /><meshStandardMaterial color="#d6c89d" metalness={0.7} /></mesh>
              <mesh position={[0, 0.56, 0]}><boxGeometry args={[0.042, 0.98, 0.13]} /><meshStandardMaterial color="#bae6fd" emissive="#38bdf8" emissiveIntensity={0.95} metalness={0.8} roughness={0.18} /></mesh>
              <mesh position={[0, 0.52, 0]}><boxGeometry args={[0.052, 0.08, 0.05]} /><meshBasicMaterial color="#09090b" /></mesh>
              <mesh position={[0, 0.72, 0]}><boxGeometry args={[0.052, 0.06, 0.04]} /><meshBasicMaterial color="#09090b" /></mesh>
            </group>
          )}
        </group>
        {/* 左手＋太陽風暴神盾 */}
        <group ref={animB} position={[-0.27, 0.14, 0]}>
          <mesh position={[0, -0.15, 0]}><capsuleGeometry args={[0.048, 0.23, 4, 8]} /><meshStandardMaterial color="#d6c89d" metalness={0.55} /></mesh>
          {!hideProps && (
            <group position={[-0.08, -0.14, 0.12]} rotation={[0.1, -0.45, 0]}>
              <mesh><boxGeometry args={[0.05, 0.48, 0.34]} /><meshStandardMaterial color="#d6c89d" metalness={0.65} roughness={0.28} /></mesh>
              <mesh position={[-0.03, 0, 0]}><octahedronGeometry args={[0.09, 0]} /><meshStandardMaterial color="#fde047" emissive="#f97316" emissiveIntensity={1.0} /></mesh>
            </group>
          )}
        </group>
        <group ref={legL} position={[-0.1, -0.34, 0]}><mesh position={[0, -0.13, 0]}><capsuleGeometry args={[0.05, 0.2, 4, 8]} /><meshStandardMaterial color="#27272a" /></mesh></group>
        <group ref={legR} position={[0.1, -0.34, 0]}><mesh position={[0, -0.13, 0]}><capsuleGeometry args={[0.05, 0.2, 4, 8]} /><meshStandardMaterial color="#27272a" /></mesh></group>
      </group>
    )
  }

  // ── Infinity Blade：賽瑞斯（蒼灰戰損 T 字面罩鐵盔＋古銅紋飾鋼鐵騎士胸甲＋雙階肩甲＋冰火魔戒＋無盡之劍與諾達斯盾）──
  if (charId === 'siris') {
    return (
      <group>
        {/* 戰損銀灰鐵盔＋T 字深黑視孔＋古銅邊紋 */}
        <mesh position={[0, 0.44, 0]}><cylinderGeometry args={[0.165, 0.18, 0.34, 10]} /><meshStandardMaterial color="#64748b" metalness={0.65} roughness={0.38} /></mesh>
        <mesh position={[0, 0.46, 0.165]}><boxGeometry args={[0.2, 0.038, 0.03]} /><meshBasicMaterial color="#09090b" /></mesh>
        <mesh position={[0, 0.4, 0.165]}><boxGeometry args={[0.042, 0.16, 0.03]} /><meshBasicMaterial color="#09090b" /></mesh>
        <mesh position={[0, 0.61, 0.02]}><boxGeometry args={[0.045, 0.06, 0.26]} /><meshStandardMaterial color="#92400e" metalness={0.7} /></mesh>
        {/* 銀鋼雕刻胸甲＋古銅渦紋嵌飾＋雙階厚肩甲 */}
        <mesh position={[0, 0.05, 0]}><boxGeometry args={[0.37, 0.48, 0.24]} /><meshStandardMaterial color="#334155" roughness={0.55} /></mesh>
        <mesh position={[0, 0.12, 0.02]}><boxGeometry args={[0.4, 0.3, 0.26]} /><meshStandardMaterial color="#64748b" metalness={0.65} roughness={0.35} /></mesh>
        <mesh position={[0, 0.14, 0.155]}><boxGeometry args={[0.2, 0.16, 0.03]} /><meshStandardMaterial color="#92400e" metalness={0.68} /></mesh>
        <mesh position={[-0.26, 0.22, 0]} rotation={[0, 0, 0.22]}><boxGeometry args={[0.16, 0.14, 0.25]} /><meshStandardMaterial color="#475569" metalness={0.68} roughness={0.35} /></mesh>
        <mesh position={[0.26, 0.22, 0]} rotation={[0, 0, -0.22]}><boxGeometry args={[0.16, 0.14, 0.25]} /><meshStandardMaterial color="#475569" metalness={0.68} roughness={0.35} /></mesh>
        {/* 右手＋無盡之劍 */}
        <group ref={animA} position={[0.26, 0.14, 0]}>
          <mesh position={[0, -0.15, 0]}><capsuleGeometry args={[0.046, 0.22, 4, 8]} /><meshStandardMaterial color="#475569" metalness={0.55} /></mesh>
          {!hideProps && (
            <group position={[0, -0.22, 0.12]} rotation={[1.05, 0, 0]}>
              <mesh position={[0, -0.14, 0]}><cylinderGeometry args={[0.02, 0.022, 0.2, 6]} /><meshStandardMaterial color="#451a03" /></mesh>
              <mesh position={[0, 0.02, 0]}><boxGeometry args={[0.05, 0.05, 0.22]} /><meshStandardMaterial color="#92400e" metalness={0.7} /></mesh>
              <mesh position={[0, 0.52, 0]}><boxGeometry args={[0.036, 0.9, 0.11]} /><meshStandardMaterial color="#e0f2fe" emissive="#60a5fa" emissiveIntensity={0.8} metalness={0.82} roughness={0.18} /></mesh>
            </group>
          )}
        </group>
        {/* 左手＋諾達斯戰盾與冰火魔戒雙環 */}
        <group ref={animB} position={[-0.26, 0.14, 0]}>
          <mesh position={[0, -0.15, 0]}><capsuleGeometry args={[0.046, 0.22, 4, 8]} /><meshStandardMaterial color="#475569" metalness={0.55} /></mesh>
          <mesh position={[-0.02, -0.24, 0.04]}><sphereGeometry args={[0.045, 8, 8]} /><meshBasicMaterial color="#38bdf8" /></mesh>
          <mesh position={[0.02, -0.24, -0.02]}><sphereGeometry args={[0.045, 8, 8]} /><meshBasicMaterial color="#fb923c" /></mesh>
          {!hideProps && (
            <group position={[-0.08, -0.14, 0.12]} rotation={[0.1, -0.45, 0]}>
              <mesh rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[0.22, 0.22, 0.05, 12]} /><meshStandardMaterial color="#475569" metalness={0.7} roughness={0.32} /></mesh>
              <mesh position={[-0.03, 0, 0]} rotation={[0, Math.PI / 2, 0]}><torusGeometry args={[0.16, 0.02, 6, 16]} /><meshStandardMaterial color="#92400e" metalness={0.75} /></mesh>
            </group>
          )}
        </group>
        <group ref={legL} position={[-0.095, -0.34, 0]}><mesh position={[0, -0.13, 0]}><capsuleGeometry args={[0.046, 0.2, 4, 8]} /><meshStandardMaterial color="#334155" /></mesh></group>
        <group ref={legR} position={[0.095, -0.34, 0]}><mesh position={[0, -0.13, 0]}><capsuleGeometry args={[0.046, 0.2, 4, 8]} /><meshStandardMaterial color="#334155" /></mesh></group>
      </group>
    )
  }

  return null
}
