import type { CharacterId } from '../game/types'

/** 由 AnimeHandExtras 接手右手專屬 3D 武器，RetroAvatar 不再繪製通用道具 */
export const CUSTOM_HAND_IDS = new Set<string>([
  'nona', 'stelle', 'maomao', 'jinshi', 'raiden', 'acheron', 'teto',
])

const AVE_MUJICA_COLORS: Record<string, string> = {
  uika: '#d4af37',
  mutsumi: '#86efac',
  umiri: '#38bdf8',
  nyamu: '#f472b6',
  sakiko: '#7799cc',
}

/** 疊加於 ANIME_PRESETS 頭部的專屬 3D 髮飾、假面、眼鏡、異色瞳、耳機等 */
export function AnimeHeadExtras({ charId }: { charId: CharacterId }) {
  const maskCol = AVE_MUJICA_COLORS[charId]
  return (
    <>
      {charId === 'teto' && (
        /* 重音テト：招牌螺旋紅褐雙鑽頭馬尾 */
        <>
          {[-1, 1].map((sx) => (
            <group key={sx} position={[sx * 0.24, 0.34, -0.06]} rotation={[0.1, 0, sx * -0.35]}>
              <mesh position={[0, -0.06, 0]}><coneGeometry args={[0.11, 0.22, 8]} /><meshStandardMaterial color="#b4373f" /></mesh>
              <mesh position={[sx * 0.03, -0.19, 0]}><coneGeometry args={[0.09, 0.22, 8]} /><meshStandardMaterial color="#9f1239" /></mesh>
              <mesh position={[sx * 0.05, -0.31, 0]}><coneGeometry args={[0.06, 0.2, 8]} /><meshStandardMaterial color="#b4373f" /></mesh>
            </group>
          ))}
        </>
      )}

      {charId === 'raiden' && (
        /* 雷電將軍：背後深紫麻花辮＋右側粉金花飾 */
        <>
          <mesh position={[0, 0.08, -0.24]} rotation={[0.18, 0, 0]}><coneGeometry args={[0.11, 0.62, 8]} /><meshStandardMaterial color="#3b0764" /></mesh>
          <mesh position={[-0.17, 0.44, 0.08]}><sphereGeometry args={[0.065, 8, 8]} /><meshStandardMaterial color="#f472b6" emissive="#a855f7" emissiveIntensity={0.45} /></mesh>
          <mesh position={[-0.17, 0.44, 0.1]}><sphereGeometry args={[0.025, 6, 6]} /><meshStandardMaterial color="#fde047" /></mesh>
        </>
      )}

      {charId === 'acheron' && (
        /* 黃泉：紫色長披髮＋右側紅銀髮飾＋黑頸環 */
        <>
          <mesh position={[0, 0.02, -0.23]} rotation={[0.12, 0, 0]}><coneGeometry args={[0.2, 0.72, 10]} /><meshStandardMaterial color="#5b21b6" /></mesh>
          <mesh position={[-0.18, 0.44, 0.08]}><boxGeometry args={[0.05, 0.11, 0.05]} /><meshStandardMaterial color="#e11d48" emissive="#be123c" emissiveIntensity={0.6} /></mesh>
          <mesh position={[0, 0.17, 0]}><cylinderGeometry args={[0.14, 0.14, 0.05, 12]} /><meshStandardMaterial color="#111827" /></mesh>
        </>
      )}

      {maskCol && (
        /* Ave Mujica：哥德漆黑雕紋半罩假面＋金屬眉飾翼緣 */
        <group position={[0, 0.368, 0.185]}>
          <mesh>
            <boxGeometry args={[0.29, 0.095, 0.062]} />
            <meshStandardMaterial color="#11131c" roughness={0.28} metalness={0.38} />
          </mesh>
          <mesh position={[-0.14, 0.015, -0.012]} rotation={[0, 0.25, 0.28]}>
            <boxGeometry args={[0.09, 0.068, 0.045]} />
            <meshStandardMaterial color="#11131c" roughness={0.28} metalness={0.38} />
          </mesh>
          <mesh position={[0.14, 0.015, -0.012]} rotation={[0, -0.25, -0.28]}>
            <boxGeometry args={[0.09, 0.068, 0.045]} />
            <meshStandardMaterial color="#11131c" roughness={0.28} metalness={0.38} />
          </mesh>
          <mesh position={[0, 0.048, 0.012]}>
            <boxGeometry args={[0.31, 0.022, 0.066]} />
            <meshStandardMaterial color={maskCol} emissive={maskCol} emissiveIntensity={0.45} metalness={0.6} roughness={0.25} />
          </mesh>
          <mesh position={[0, -0.02, 0.026]}>
            <coneGeometry args={[0.025, 0.045, 4]} />
            <meshStandardMaterial color="#11131c" roughness={0.3} metalness={0.4} />
          </mesh>
          <mesh position={[-0.072, -0.002, 0.032]}>
            <boxGeometry args={[0.068, 0.036, 0.014]} />
            <meshBasicMaterial color="#020617" />
          </mesh>
          <mesh position={[0.072, -0.002, 0.032]}>
            <boxGeometry args={[0.068, 0.036, 0.014]} />
            <meshBasicMaterial color="#020617" />
          </mesh>
          <mesh position={[-0.072, -0.002, 0.028]}>
            <boxGeometry args={[0.078, 0.046, 0.01]} />
            <meshStandardMaterial color={maskCol} metalness={0.6} roughness={0.25} />
          </mesh>
          <mesh position={[0.072, -0.002, 0.028]}>
            <boxGeometry args={[0.078, 0.046, 0.01]} />
            <meshStandardMaterial color={maskCol} metalness={0.6} roughness={0.25} />
          </mesh>
          {charId === 'sakiko' && (
            <mesh position={[0, 0.18, -0.04]} rotation={[0, 0, 0.5]}><torusGeometry args={[0.07, 0.015, 6, 12, Math.PI * 1.3]} /><meshStandardMaterial color="#fde047" emissive="#fbbf24" emissiveIntensity={0.6} /></mesh>
          )}
        </group>
      )}

      {charId === 'bocchi' && (
        /* 波奇：藍黃雙色方塊髮飾 */
        <group position={[-0.16, 0.45, 0.11]} rotation={[0, 0, 0.25]}>
          <mesh position={[0, 0.03, 0]}><boxGeometry args={[0.065, 0.065, 0.04]} /><meshStandardMaterial color="#38bdf8" /></mesh>
          <mesh position={[0.02, -0.04, 0]}><boxGeometry args={[0.055, 0.055, 0.04]} /><meshStandardMaterial color="#facc15" /></mesh>
        </group>
      )}

      {charId === 'nijika' && (
        /* 虹夏：大三角呆毛（主檔保留）＋長側馬尾＋紅髮夾 */
        <>
          <mesh position={[-0.22, 0.26, -0.08]} rotation={[0.15, 0, 0.25]}><coneGeometry args={[0.075, 0.45, 8]} /><meshStandardMaterial color="#f6d44a" /></mesh>
          <mesh position={[-0.16, 0.46, 0.11]}><boxGeometry args={[0.05, 0.05, 0.04]} /><meshStandardMaterial color="#dc2626" /></mesh>
        </>
      )}

      {charId === 'kita' && (
        /* 喜多：黃色髮夾與側小馬尾 */
        <mesh position={[-0.16, 0.45, 0.11]}><boxGeometry args={[0.06, 0.035, 0.04]} /><meshStandardMaterial color="#fde047" /></mesh>
      )}

      {charId === 'kikuri' && (
        /* 菊里：側小麻花辮＋條狀耳墜 */
        <>
          <mesh position={[0.2, 0.2, 0.06]}><cylinderGeometry args={[0.03, 0.02, 0.24, 6]} /><meshStandardMaterial color="#a8246b" /></mesh>
          <mesh position={[-0.2, 0.25, 0.06]}><boxGeometry args={[0.02, 0.08, 0.02]} /><meshStandardMaterial color="#e5e7eb" /></mesh>
        </>
      )}

      {charId === 'anon' && (
        /* 愛音：細框銀色眼鏡 */
        <group position={[0, 0.355, 0.215]}>
          <mesh position={[-0.072, 0, 0]}><torusGeometry args={[0.046, 0.008, 6, 16]} /><meshStandardMaterial color="#e2e8f0" metalness={0.6} /></mesh>
          <mesh position={[0.072, 0, 0]}><torusGeometry args={[0.046, 0.008, 6, 16]} /><meshStandardMaterial color="#e2e8f0" metalness={0.6} /></mesh>
          <mesh><boxGeometry args={[0.05, 0.01, 0.01]} /><meshStandardMaterial color="#e2e8f0" /></mesh>
        </group>
      )}

      {charId === 'rana' && (
        /* 要樂奈：招牌異色瞳（角色右側金黃、左側水藍） */
        <>
          <mesh position={[-0.072, 0.355, 0.208]}><sphereGeometry args={[0.027, 8, 8]} /><meshStandardMaterial color="#facc15" emissive="#eab308" emissiveIntensity={0.65} /></mesh>
          <mesh position={[0.072, 0.355, 0.208]}><sphereGeometry args={[0.027, 8, 8]} /><meshStandardMaterial color="#38bdf8" emissive="#0ea5e9" emissiveIntensity={0.65} /></mesh>
        </>
      )}

      {charId === 'maomao' && (
        /* 猫猫：雙側髮髻＋橘花飾 */
        <>
          <mesh position={[-0.17, 0.54, -0.02]}><sphereGeometry args={[0.085, 10, 10]} /><meshStandardMaterial color="#1f4d3a" /></mesh>
          <mesh position={[0.17, 0.54, -0.02]}><sphereGeometry args={[0.085, 10, 10]} /><meshStandardMaterial color="#1f4d3a" /></mesh>
          <mesh position={[-0.17, 0.55, 0.06]}><sphereGeometry args={[0.04, 8, 8]} /><meshStandardMaterial color="#fb923c" /></mesh>
        </>
      )}

      {charId === 'jinshi' && (
        /* 壬氏：金色束髮冠＋長銀髮簪 */
        <group position={[0, 0.59, -0.02]}>
          <mesh><cylinderGeometry args={[0.075, 0.09, 0.1, 10]} /><meshStandardMaterial color="#fbbf24" metalness={0.7} roughness={0.25} /></mesh>
          <mesh rotation={[0, 0, 0.2]}><cylinderGeometry args={[0.01, 0.01, 0.42, 6]} /><meshStandardMaterial color="#e2e8f0" metalness={0.8} /></mesh>
        </group>
      )}

      {charId === 'kiyoka' && (
        /* 清霞：長淡金側髮束＋紫髮帶 */
        <group position={[-0.19, 0.16, 0.06]}>
          <mesh><cylinderGeometry args={[0.036, 0.024, 0.36, 8]} /><meshStandardMaterial color="#e8e2cf" /></mesh>
          <mesh position={[0, 0.14, 0]}><boxGeometry args={[0.07, 0.04, 0.07]} /><meshStandardMaterial color="#7c3aed" /></mesh>
        </group>
      )}

      {charId === 'miyo' && (
        /* 美世：櫻粉小花髮飾 */
        <mesh position={[0.17, 0.46, 0.1]}><sphereGeometry args={[0.045, 8, 8]} /><meshStandardMaterial color="#f9a8d4" emissive="#f472b6" emissiveIntensity={0.35} /></mesh>
      )}

      {charId === 'seija' && (
        /* 鬼人正邪：黑白半邊分色髮 */
        <mesh position={[0.09, 0.41, 0.01]}><sphereGeometry args={[0.185, 12, 10, 0, Math.PI]} /><meshStandardMaterial color="#f8fafc" /></mesh>
      )}

      {charId === 'youmu' && (
        /* 魂魄妖夢：頭頂大黑蝴蝶結髮帶 */
        <group position={[0, 0.57, -0.02]}>
          <mesh position={[-0.1, 0, 0]} rotation={[0, 0, 0.35]}><coneGeometry args={[0.06, 0.16, 4]} /><meshStandardMaterial color="#111827" /></mesh>
          <mesh position={[0.1, 0, 0]} rotation={[0, 0, -0.35]}><coneGeometry args={[0.06, 0.16, 4]} /><meshStandardMaterial color="#111827" /></mesh>
          <mesh><sphereGeometry args={[0.035, 8, 8]} /><meshStandardMaterial color="#1f2937" /></mesh>
        </group>
      )}

      {charId === 'yodaka' && (
        /* 夜鷹：青光通訊耳機（オペさん） */
        <group position={[-0.21, 0.35, 0.04]}>
          <mesh><cylinderGeometry args={[0.055, 0.055, 0.04, 10]} /><meshStandardMaterial color="#0f172a" /></mesh>
          <mesh rotation={[0, Math.PI / 2, 0]}><torusGeometry args={[0.045, 0.012, 6, 12]} /><meshStandardMaterial color="#38bdf8" emissive="#0ea5e9" emissiveIntensity={1.2} /></mesh>
        </group>
      )}

      {charId === 'lumine' && (
        /* 熒：因提瓦特花飾與白色長翎 */
        <group position={[0.17, 0.46, 0.08]}>
          <mesh><sphereGeometry args={[0.045, 8, 8]} /><meshStandardMaterial color="#ffffff" emissive="#5eead4" emissiveIntensity={0.4} /></mesh>
          <mesh position={[0.05, -0.04, -0.03]} rotation={[0.3, 0, -0.4]}><coneGeometry args={[0.02, 0.16, 4]} /><meshStandardMaterial color="#f8fafc" /></mesh>
        </group>
      )}

      {charId === 'chisato' && (
        /* 千束：右側紅絲帶蝴蝶結 */
        <group position={[-0.19, 0.44, 0.02]} rotation={[0, 0, 0.3]}>
          <mesh position={[0, 0.04, 0]}><boxGeometry args={[0.06, 0.1, 0.04]} /><meshStandardMaterial color="#dc2626" /></mesh>
          <mesh position={[-0.04, -0.05, 0]} rotation={[0, 0, 0.3]}><coneGeometry args={[0.035, 0.14, 4]} /><meshStandardMaterial color="#ef4444" /></mesh>
        </group>
      )}

      {charId === 'temari' && (
        /* 手毬：瀏海藍色髮夾 */
        <mesh position={[-0.12, 0.46, 0.16]} rotation={[0, 0, 0.2]}><boxGeometry args={[0.075, 0.028, 0.03]} /><meshStandardMaterial color="#38bdf8" emissive="#0ea5e9" emissiveIntensity={0.4} /></mesh>
      )}

      {charId === 'spe' && (
        /* 特別週：粉紫耳飾蝴蝶結＋額前白鬃 */
        <>
          <mesh position={[0, 0.48, 0.19]}><boxGeometry args={[0.05, 0.12, 0.04]} /><meshStandardMaterial color="#f8fafc" /></mesh>
          <mesh position={[-0.15, 0.56, 0.04]}><sphereGeometry args={[0.045, 8, 8]} /><meshStandardMaterial color="#c084fc" /></mesh>
        </>
      )}

      {charId === 'suzuka' && (
        /* 無聲鈴鹿：綠白耳罩＋紅髮帶 */
        <>
          <mesh position={[0.14, 0.59, 0.02]}><cylinderGeometry args={[0.065, 0.065, 0.06, 8]} /><meshStandardMaterial color="#22c55e" /></mesh>
          <mesh position={[-0.14, 0.59, 0.02]}><cylinderGeometry args={[0.065, 0.065, 0.06, 8]} /><meshStandardMaterial color="#22c55e" /></mesh>
          <mesh position={[0, 0.54, 0.04]}><boxGeometry args={[0.24, 0.03, 0.12]} /><meshStandardMaterial color="#ef4444" /></mesh>
        </>
      )}

      {charId === 'rapi' && (
        /* 拉毗：暗紅軍用貝雷帽 */
        <group position={[0.03, 0.54, 0]} rotation={[0.08, 0, -0.22]}>
          <mesh><cylinderGeometry args={[0.21, 0.22, 0.09, 14]} /><meshStandardMaterial color="#991b1b" /></mesh>
        </group>
      )}

      {charId === 'erika' && (
        /* 艾莉卡：白色蕾絲女僕頭飾 */
        <mesh position={[0, 0.56, 0.05]} rotation={[0.25, 0, 0]}><torusGeometry args={[0.17, 0.035, 6, 14, Math.PI]} /><meshStandardMaterial color="#f8fafc" /></mesh>
      )}
    </>
  )
}

/** 疊加於 ANIME_PRESETS 身體的專屬 3D 披風、圍巾、肩章、獸尾 */
export function AnimeBodyExtras({ charId }: { charId: CharacterId }) {
  return (
    <>
      {AVE_MUJICA_COLORS[charId] && (
        /* Ave Mujica：哥德深色披肩 */
        <mesh position={[0, 0.02, -0.22]} rotation={[0.22, 0, 0]}><boxGeometry args={[0.42, 0.52, 0.04]} /><meshStandardMaterial color="#0f172a" /></mesh>
      )}

      {(charId === 'yodaka' || charId === 'hibari' || charId === 'rapi') && (
        /* 圍巾 */
        <mesh position={[0, 0.16, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[0.17, 0.05, 8, 16]} />
          <meshStandardMaterial color={charId === 'rapi' ? '#dc2626' : '#1e293b'} />
        </mesh>
      )}

      {charId === 'kiyoka' && (
        /* 久堂清霞：金色軍服肩章 */
        <>
          <mesh position={[-0.22, 0.15, 0]}><boxGeometry args={[0.12, 0.045, 0.14]} /><meshStandardMaterial color="#facc15" metalness={0.6} /></mesh>
          <mesh position={[0.22, 0.15, 0]}><boxGeometry args={[0.12, 0.045, 0.14]} /><meshStandardMaterial color="#facc15" metalness={0.6} /></mesh>
        </>
      )}

      {charId === 'raiden' && (
        /* 雷電將軍：背後和風大蝴蝶結 */
        <mesh position={[0, -0.02, -0.21]} rotation={[0.1, 0, 0]}><boxGeometry args={[0.32, 0.18, 0.08]} /><meshStandardMaterial color="#a855f7" emissive="#7e22ce" emissiveIntensity={0.3} /></mesh>
      )}

      {charId === 'rana' && (
        /* 要樂奈：灰白貓尾 */
        <mesh position={[0, -0.18, -0.28]} rotation={[-0.85, 0, 0]}><coneGeometry args={[0.045, 0.42, 6]} /><meshStandardMaterial color="#d4d4d8" /></mesh>
      )}

      {(charId === 'spe' || charId === 'suzuka') && (
        /* 賽馬娘：馬尾 */
        <mesh position={[0, -0.14, -0.3]} rotation={[-0.7, 0, 0]}><coneGeometry args={[0.07, 0.46, 8]} /><meshStandardMaterial color={charId === 'spe' ? '#78350f' : '#f97316'} /></mesh>
      )}

      {(charId === 'lumine' || charId === 'rover') && (
        /* 背後披巾 */
        <mesh position={[0, -0.04, -0.21]} rotation={[0.2, 0, 0]}><boxGeometry args={[0.32, 0.48, 0.04]} /><meshStandardMaterial color={charId === 'lumine' ? '#e2e8f0' : '#1e293b'} /></mesh>
      )}
    </>
  )
}

/** 疊加於右手的專屬 3D 武器與手持道具（需配合 CUSTOM_HAND_IDS 使用） */
export function AnimeHandExtras({ charId }: { charId: CharacterId }) {
  if (charId === 'nona') {
    return (
      <group position={[0, -0.04, 0.4]} rotation={[Math.PI / 2, 0, 0]}>
        <mesh position={[0, 0.12, 0]}><coneGeometry args={[0.026, 0.78, 8]} /><meshStandardMaterial color="#e2e8f0" metalness={0.85} roughness={0.2} /></mesh>
        <mesh position={[0, -0.27, 0]}><torusGeometry args={[0.048, 0.012, 6, 12]} /><meshStandardMaterial color="#cbd5e1" /></mesh>
        <mesh position={[0, -0.26, 0]} rotation={[0.4, 0.5, 0]}><torusGeometry args={[0.1, 0.012, 6, 18]} /><meshBasicMaterial color="#e879f9" /></mesh>
      </group>
    )
  }
  if (charId === 'stelle') {
    return (
      <group position={[0, -0.02, 0.4]} rotation={[0.92, 0, 0]}>
        <mesh position={[0, 0.14, 0]}><cylinderGeometry args={[0.06, 0.026, 0.72, 12]} /><meshStandardMaterial color="#94a3b8" metalness={0.75} roughness={0.25} /></mesh>
        <mesh position={[0, 0.36, 0]}><cylinderGeometry args={[0.064, 0.06, 0.22, 12]} /><meshStandardMaterial color="#38bdf8" emissive="#0ea5e9" emissiveIntensity={1.0} /></mesh>
        <mesh position={[0, -0.06, 0]}><torusGeometry args={[0.045, 0.012, 6, 12]} /><meshStandardMaterial color="#facc15" /></mesh>
      </group>
    )
  }
  if (charId === 'maomao') {
    return (
      <group position={[0, -0.02, 0.28]}>
        <mesh><cylinderGeometry args={[0.065, 0.075, 0.18, 10]} /><meshStandardMaterial color="#4ade80" emissive="#22c55e" emissiveIntensity={0.75} transparent opacity={0.9} /></mesh>
        <mesh position={[0, 0.11, 0]}><cylinderGeometry args={[0.032, 0.04, 0.06, 8]} /><meshStandardMaterial color="#d97706" /></mesh>
      </group>
    )
  }
  if (charId === 'jinshi') {
    return (
      <group position={[0, 0.02, 0.3]} rotation={[0.35, 0, -0.25]}>
        <mesh><circleGeometry args={[0.24, 12, 0.2, Math.PI - 0.4]} /><meshStandardMaterial color="#4c2a6e" emissive="#a78bfa" emissiveIntensity={0.3} side={2} /></mesh>
        <mesh position={[0, -0.02, 0.01]}><circleGeometry args={[0.25, 12, 0.2, Math.PI - 0.4]} /><meshBasicMaterial color="#fbbf24" wireframe /></mesh>
      </group>
    )
  }
  if (charId === 'raiden') {
    return (
      <group position={[0, -0.02, 0.45]} rotation={[1.05, 0, 0]}>
        <mesh><cylinderGeometry args={[0.024, 0.024, 1.15, 8]} /><meshStandardMaterial color="#3b0764" /></mesh>
        <mesh position={[0, 0.65, 0]}><coneGeometry args={[0.07, 0.34, 4]} /><meshStandardMaterial color="#e9d5ff" emissive="#a855f7" emissiveIntensity={1.0} /></mesh>
        <mesh position={[0, 0.46, 0]}><torusGeometry args={[0.07, 0.016, 6, 12]} /><meshStandardMaterial color="#fbbf24" /></mesh>
      </group>
    )
  }
  if (charId === 'acheron') {
    return (
      <group position={[0, -0.04, 0.42]} rotation={[0.95, 0, 0]}>
        <mesh position={[0, 0.32, 0]}><boxGeometry args={[0.038, 0.86, 0.07]} /><meshStandardMaterial color="#18181b" emissive="#7c3aed" emissiveIntensity={0.7} /></mesh>
        <mesh position={[0, -0.1, 0]}><boxGeometry args={[0.14, 0.04, 0.14]} /><meshStandardMaterial color="#dc2626" /></mesh>
      </group>
    )
  }
  if (charId === 'teto') {
    return (
      <group position={[0, -0.02, 0.36]} rotation={[0.95, 0, 0]}>
        <mesh position={[0, 0.18, 0]}><cylinderGeometry args={[0.055, 0.05, 0.72, 10]} /><meshStandardMaterial color="#d97706" roughness={0.65} /></mesh>
        <mesh position={[0, 0.56, 0]}><sphereGeometry args={[0.055, 8, 8]} /><meshStandardMaterial color="#b45309" /></mesh>
        <mesh position={[0, -0.2, 0]}><sphereGeometry args={[0.05, 8, 8]} /><meshStandardMaterial color="#b45309" /></mesh>
      </group>
    )
  }
  return null
}
