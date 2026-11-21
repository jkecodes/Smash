/**
 * 妖刀的共用 3D 模型：千礦、座村、嚴一與漣伯理拿的是同一把刀，所以全部用這一份模型，材質不會不一致。
 * 刀身沿 +Y 延伸，握把在原點；pose=true 時套用角色手上的持刀姿勢。
 */
export type YokaiKind = '淵天' | '飛宗' | '刳雲'

export function YokaiSword({ kind, pose = true }: { kind: YokaiKind; pose?: boolean }) {
  const p = pose ? { position: [0, -0.04, 0.36] as [number, number, number], rotation: [0.95, 0, 0] as [number, number, number] } : {}
  if (kind === '淵天') {
    // 黑刃橘光＋金鍔，刀身纏著金魚（涅／錦／赤）
    return (
      <group {...p}>
        <mesh position={[0, 0.28, 0]}><boxGeometry args={[0.04, 0.72, 0.07]} /><meshStandardMaterial color="#0f172a" emissive="#f97316" emissiveIntensity={0.5} metalness={0.8} roughness={0.25} /></mesh>
        <mesh position={[0, -0.08, 0]}><boxGeometry args={[0.14, 0.04, 0.14]} /><meshStandardMaterial color="#facc15" /></mesh>
        <group position={[0.09, 0.3, 0]}>
          <mesh scale={[1, 1.5, 0.7]}><sphereGeometry args={[0.07, 10, 10]} /><meshStandardMaterial color="#f97316" emissive="#ea580c" emissiveIntensity={0.7} /></mesh>
          <mesh position={[0, -0.14, 0]} rotation={[0, 0, Math.PI]}><coneGeometry args={[0.07, 0.12, 4]} /><meshStandardMaterial color="#fb923c" emissive="#f97316" emissiveIntensity={0.6} /></mesh>
          <mesh position={[0.035, 0.05, 0.05]}><sphereGeometry args={[0.012, 6, 6]} /><meshBasicMaterial color="#111827" /></mesh>
        </group>
      </group>
    )
  }
  if (kind === '飛宗') {
    // 純黑刃，灰鍔
    return (
      <group {...p}>
        <mesh position={[0, 0.28, 0]}><boxGeometry args={[0.042, 0.72, 0.075]} /><meshStandardMaterial color="#09090b" metalness={0.9} roughness={0.15} /></mesh>
        <mesh position={[0, -0.08, 0]}><boxGeometry args={[0.14, 0.04, 0.14]} /><meshStandardMaterial color="#52525b" /></mesh>
      </group>
    )
  }
  // 刳雲：銀白電光刃＋金色圓鍔
  return (
    <group {...p}>
      <mesh position={[0, 0.28, 0]}><boxGeometry args={[0.04, 0.72, 0.072]} /><meshStandardMaterial color="#e0f2fe" emissive="#38bdf8" emissiveIntensity={0.65} metalness={0.85} roughness={0.15} /></mesh>
      <mesh position={[0, -0.08, 0]}><cylinderGeometry args={[0.085, 0.085, 0.035, 12]} /><meshStandardMaterial color="#eab308" metalness={0.8} roughness={0.2} /></mesh>
    </group>
  )
}
