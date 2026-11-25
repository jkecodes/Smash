/** 樂團角色手持的樂器（當作武器揮舞）：吉他／貝斯／鼓棒／麥克風／鍵盤（支援結束樂隊＋MyGO!!!!!＋Ave Mujica）。 */
type Spec = { body: string; trim: string; neck: number; bass?: boolean }
const SPEC: Record<string, Spec> = {
  // 孤獨搖滾（結束樂隊）
  bocchi: { body: '#b4452f', trim: '#f5f5f4', neck: 0.52 },       // Yamaha PACIFICA
  kita: { body: '#7dd3fc', trim: '#fafafa', neck: 0.5 },          // Les Paul Junior DC (Pelham Blue)
  ryo: { body: '#f5f5f4', trim: '#111827', neck: 0.62, bass: true }, // Precision Bass
  kikuri: { body: '#d9a45b', trim: '#292524', neck: 0.7, bass: true }, // Yamaha TRB1004J
  // MyGO!!!!!
  anon: { body: '#fda4af', trim: '#f8fafc', neck: 0.52 },         // ESP ULTRATONE
  rana: { body: '#77dd77', trim: '#e2e8f0', neck: 0.5 },          // ESP POTBELLY
  soyo: { body: '#f5f0e6', trim: '#d97706', neck: 0.64, bass: true }, // ESP GB
  // Ave Mujica
  uika: { body: '#18181b', trim: '#d4af37', neck: 0.54 },         // Doloris 黑金電吉他
  mutsumi: { body: '#14532d', trim: '#86efac', neck: 0.56 },      // Mortis 暗綠 7 弦電吉他
  umiri: { body: '#1e3a5f', trim: '#94a3b8', neck: 0.66, bass: true }, // Timoris 深海 5 弦貝斯
}

export const BAND_INSTRUMENT_IDS = new Set([
  'bocchi', 'nijika', 'ryo', 'kita', 'kikuri',
  'tomori', 'anon', 'rana', 'soyo', 'taki',
  'uika', 'mutsumi', 'umiri', 'nyamu', 'sakiko',
])

function Drumsticks({ stick, accent }: { stick: string; accent: string }) {
  return (
    <group position={[0, -0.26, 0.08]} rotation={[1.0, 0, 0]}>
      <mesh position={[-0.05, 0.2, 0]} rotation={[0, 0, 0.12]}><cylinderGeometry args={[0.018, 0.026, 0.62, 8]} /><meshStandardMaterial color={stick} /></mesh>
      <mesh position={[0.05, 0.2, 0]} rotation={[0, 0, -0.12]}><cylinderGeometry args={[0.018, 0.026, 0.62, 8]} /><meshStandardMaterial color={stick} /></mesh>
      <mesh position={[-0.09, 0.5, 0]}><sphereGeometry args={[0.032, 8, 8]} /><meshStandardMaterial color={accent} emissive={accent} emissiveIntensity={0.45} /></mesh>
      <mesh position={[0.09, 0.5, 0]}><sphereGeometry args={[0.032, 8, 8]} /><meshStandardMaterial color={accent} emissive={accent} emissiveIntensity={0.45} /></mesh>
    </group>
  )
}

export function BandInstrument({ id }: { id: string }) {
  if (id === 'nijika') return <Drumsticks stick="#e7d3a8" accent="#e7d3a8" />
  if (id === 'taki') return <Drumsticks stick="#7777aa" accent="#e2e8f0" />
  if (id === 'nyamu') return <Drumsticks stick="#f472b6" accent="#a855f7" />
  if (id === 'tomori') {
    return (
      <group position={[0, -0.26, 0.09]}>
        {/* 舞台麥克風 */}
        <group rotation={[0.7, 0, 0]}>
          <mesh><cylinderGeometry args={[0.026, 0.022, 0.26, 8]} /><meshStandardMaterial color="#1e293b" /></mesh>
          <mesh position={[0, 0.16, 0]}><sphereGeometry args={[0.07, 10, 10]} /><meshStandardMaterial color="#e2e8f0" emissive="#77bbdd" emissiveIntensity={0.55} /></mesh>
        </group>
        {/* 歌詞筆記本 */}
        <mesh position={[-0.08, -0.06, -0.04]} rotation={[0.3, 0.2, 0]}>
          <boxGeometry args={[0.16, 0.2, 0.04]} />
          <meshStandardMaterial color="#77bbdd" emissive="#38bdf8" emissiveIntensity={0.25} />
        </mesh>
      </group>
    )
  }
  if (id === 'sakiko') {
    return (
      <group position={[0, -0.24, 0.16]} rotation={[0.32, 0, 0]}>
        {/* 哥德黑金浮空迷你鍵盤 */}
        <mesh><boxGeometry args={[0.48, 0.06, 0.22]} /><meshStandardMaterial color="#0f172a" metalness={0.5} roughness={0.3} /></mesh>
        <mesh position={[0, 0.035, 0.01]}><boxGeometry args={[0.42, 0.02, 0.16]} /><meshStandardMaterial color="#f8fafc" emissive="#7799cc" emissiveIntensity={0.35} /></mesh>
        <mesh position={[0, 0.048, -0.02]}><boxGeometry args={[0.38, 0.02, 0.07]} /><meshStandardMaterial color="#1e293b" /></mesh>
        <mesh position={[0, -0.035, 0]}><boxGeometry args={[0.5, 0.018, 0.24]} /><meshStandardMaterial color="#d4af37" emissive="#fbbf24" emissiveIntensity={0.45} /></mesh>
      </group>
    )
  }
  const s = SPEC[id]
  if (!s) return null
  return (
    <group position={[0, -0.26, 0.09]} rotation={[1.0, 0, 0]}>
      {/* 琴身 */}
      <mesh position={[0, -0.02, 0]}><boxGeometry args={[0.3, 0.34, 0.07]} /><meshStandardMaterial color={s.body} roughness={0.4} /></mesh>
      <mesh position={[0, -0.06, 0.04]}><boxGeometry args={[0.1, 0.14, 0.02]} /><meshStandardMaterial color={s.trim} /></mesh>
      {/* 琴頸＋琴頭 */}
      <mesh position={[0, 0.15 + s.neck / 2, 0]}><boxGeometry args={[0.055, s.neck, 0.04]} /><meshStandardMaterial color="#4a2c17" /></mesh>
      <mesh position={[0, 0.17 + s.neck, 0]}><boxGeometry args={[0.09, 0.14, 0.04]} /><meshStandardMaterial color={s.trim} /></mesh>
      {/* 琴弦 */}
      <mesh position={[0, 0.15 + s.neck / 2, 0.025]}><boxGeometry args={[s.bass ? 0.025 : 0.03, s.neck + 0.1, 0.004]} /><meshStandardMaterial color="#e5e7eb" emissive="#e5e7eb" emissiveIntensity={0.4} /></mesh>
    </group>
  )
}
