import type { CharacterId } from '../game/types'

/** 由 AnimeHandExtras 接手右手專屬 3D 武器，RetroAvatar 不再繪製通用道具 */
export const CUSTOM_HAND_IDS = new Set<string>([
  'nona', 'stelle', 'hibari', 'maomao', 'jinshi', 'raiden', 'lumine', 'acheron', 'teto', 'klee', 'zhongli', 'taiki', 'chinatsu', 'hina', 'march7th',
  'siren', 'guardian', 'hkKnight', 'hornet', 'penitent', 'joseph', 'spongebob', 'tedlutz', 'stsRegent', 'donquixote', 'glimmer',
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
        /* 雷電將軍：多節深紫麻花辮（漸層亮紫髮尾＋金髮束）＋右側稻妻櫻花折扇髮飾 */
        <>
          <group position={[0, 0.14, -0.22]} rotation={[0.16, 0, 0]}>
            <mesh position={[0, 0.14, 0]}><torusGeometry args={[0.068, 0.014, 6, 12]} /><meshStandardMaterial color="#facc15" metalness={0.7} roughness={0.25} /></mesh>
            {[
              { y: 0.05, r: 0.088, col: '#3b0764', em: 0 },
              { y: -0.07, r: 0.08, col: '#4c1d95', em: 0.1 },
              { y: -0.19, r: 0.072, col: '#581c87', em: 0.2 },
              { y: -0.31, r: 0.062, col: '#6b21a8', em: 0.32 },
            ].map((b, i) => (
              <mesh key={i} position={[i % 2 === 0 ? -0.012 : 0.012, b.y, 0]} scale={[1.1, 1.15, 0.85]}>
                <sphereGeometry args={[b.r, 10, 8]} />
                <meshStandardMaterial color={b.col} emissive="#7e22ce" emissiveIntensity={b.em} roughness={0.45} />
              </mesh>
            ))}
            <mesh position={[0, -0.45, 0]} rotation={[Math.PI, 0, 0]}><coneGeometry args={[0.056, 0.2, 8]} /><meshStandardMaterial color="#9333ea" emissive="#a855f7" emissiveIntensity={0.45} /></mesh>
          </group>
          {/* 右側櫻花折扇髮飾＋紫色流蘇 */}
          <group position={[-0.175, 0.44, 0.07]} rotation={[0.12, -0.25, 0.2]}>
            {[0, 1, 2, 3, 4].map((p) => {
              const a = (p / 5) * Math.PI * 2
              return (
                <mesh key={p} position={[Math.cos(a) * 0.042, Math.sin(a) * 0.042, 0]}>
                  <sphereGeometry args={[0.026, 6, 6]} />
                  <meshStandardMaterial color="#f472b6" emissive="#e879f9" emissiveIntensity={0.4} />
                </mesh>
              )
            })}
            <mesh position={[0, 0, 0.015]}><sphereGeometry args={[0.022, 6, 6]} /><meshStandardMaterial color="#fde047" emissive="#facc15" emissiveIntensity={0.5} /></mesh>
            <mesh position={[0.045, 0.04, -0.015]} rotation={[0, 0, -0.55]} scale={[1.2, 0.7, 0.25]}><cylinderGeometry args={[0.06, 0.01, 0.02, 6, 1, false, 0, Math.PI]} /><meshStandardMaterial color="#facc15" metalness={0.65} roughness={0.25} /></mesh>
            <mesh position={[0, -0.085, -0.01]}><coneGeometry args={[0.022, 0.11, 6]} /><meshStandardMaterial color="#9333ea" emissive="#7e22ce" emissiveIntensity={0.35} /></mesh>
          </group>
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

      {charId === 'hibari' && (
        /* 雲雀：銀框長方眼鏡 ＋ 橘棕耳際挑染（インナーカラー）＋ 淡粉皺褶髮圈高馬尾 ＋ 弧形頰側髮束 */
        <>
          {[-0.068, 0.068].map((gx, i) => (
            <group key={i} position={[gx, 0.345, 0.214]}>
              <mesh position={[0, 0.036, 0]}><boxGeometry args={[0.102, 0.012, 0.012]} /><meshStandardMaterial color="#e2e8f0" metalness={0.85} roughness={0.2} /></mesh>
              <mesh position={[0, -0.036, 0]}><boxGeometry args={[0.102, 0.012, 0.012]} /><meshStandardMaterial color="#e2e8f0" metalness={0.85} roughness={0.2} /></mesh>
              <mesh position={[-0.048, 0, 0]}><boxGeometry args={[0.012, 0.072, 0.012]} /><meshStandardMaterial color="#e2e8f0" metalness={0.85} roughness={0.2} /></mesh>
              <mesh position={[0.048, 0, 0]}><boxGeometry args={[0.012, 0.072, 0.012]} /><meshStandardMaterial color="#e2e8f0" metalness={0.85} roughness={0.2} /></mesh>
              <mesh position={[i === 0 ? -0.062 : 0.062, 0.01, -0.075]}><boxGeometry args={[0.01, 0.012, 0.15]} /><meshStandardMaterial color="#cbd5e1" metalness={0.8} roughness={0.25} /></mesh>
            </group>
          ))}
          <mesh position={[0, 0.352, 0.216]}><boxGeometry args={[0.04, 0.012, 0.012]} /><meshStandardMaterial color="#e2e8f0" metalness={0.85} roughness={0.2} /></mesh>
          {/* 兩側橘金耳際挑染（インナーカラー）＋ 弧形垂頰前髮 */}
          <mesh position={[-0.172, 0.285, 0.075]} rotation={[0.08, 0, 0.08]}><boxGeometry args={[0.038, 0.145, 0.048]} /><meshStandardMaterial color="#f59e0b" emissive="#ea580c" emissiveIntensity={0.35} /></mesh>
          <mesh position={[0.172, 0.285, 0.075]} rotation={[0.08, 0, -0.08]}><boxGeometry args={[0.038, 0.145, 0.048]} /><meshStandardMaterial color="#f59e0b" emissive="#ea580c" emissiveIntensity={0.35} /></mesh>
          <mesh position={[0.155, 0.22, 0.12]} rotation={[0.25, 0, -0.42]}><coneGeometry args={[0.028, 0.14, 6]} /><meshStandardMaterial color="#271714" /></mesh>
          {/* 頭頂後方高馬尾 ＋ 淡粉白皺褶大腸髮圈（シュシュ） */}
          <group position={[0.02, 0.49, -0.17]}>
            <mesh rotation={[0.5, 0, 0]}><torusGeometry args={[0.068, 0.026, 8, 14]} /><meshStandardMaterial color="#fbcfe8" roughness={0.55} /></mesh>
            <mesh position={[0, 0.03, -0.02]}><sphereGeometry args={[0.04, 8, 8]} /><meshStandardMaterial color="#fdf2f8" /></mesh>
            <mesh position={[0.02, 0.06, -0.16]} rotation={[-1.12, 0.12, 0]}><coneGeometry args={[0.085, 0.38, 9]} /><meshStandardMaterial color="#271714" /></mesh>
            <mesh position={[0.02, 0.02, -0.15]} rotation={[-1.12, 0.12, 0]}><coneGeometry args={[0.042, 0.3, 6]} /><meshStandardMaterial color="#f59e0b" emissive="#ea580c" emissiveIntensity={0.25} /></mesh>
          </group>
        </>
      )}

      {charId === 'lumine' && (
        /* 熒：雙朵因提瓦特花飾（藍白花瓣＋螢光青花蕊）、兩根白色長翎、金髮扣＋貼頰金髮鬢角 */
        <>
          <group position={[0.175, 0.45, 0.08]} rotation={[0.1, 0.25, -0.2]}>
            {/* 主朵因提瓦特花 */}
            {[0, 1, 2, 3, 4].map((p) => {
              const a = (p / 5) * Math.PI * 2
              return (
                <mesh key={p} position={[Math.cos(a) * 0.036, Math.sin(a) * 0.036, 0]}>
                  <sphereGeometry args={[0.024, 6, 6]} />
                  <meshStandardMaterial color="#f8fafc" emissive="#e0f2fe" emissiveIntensity={0.35} />
                </mesh>
              )
            })}
            <mesh position={[0, 0, 0.012]}><sphereGeometry args={[0.02, 6, 6]} /><meshStandardMaterial color="#5eead4" emissive="#2dd4bf" emissiveIntensity={0.85} /></mesh>
            {/* 小朵因提瓦特花 */}
            <group position={[-0.048, 0.05, 0.01]} scale={0.68}>
              {[0, 1, 2, 3, 4].map((p) => {
                const a = (p / 5) * Math.PI * 2
                return (
                  <mesh key={p} position={[Math.cos(a) * 0.035, Math.sin(a) * 0.035, 0]}>
                    <sphereGeometry args={[0.022, 6, 6]} />
                    <meshStandardMaterial color="#f8fafc" emissive="#bae6fd" emissiveIntensity={0.3} />
                  </mesh>
                )
              })}
              <mesh position={[0, 0, 0.01]}><sphereGeometry args={[0.02, 6, 6]} /><meshStandardMaterial color="#5eead4" emissive="#2dd4bf" emissiveIntensity={0.85} /></mesh>
            </group>
            {/* 兩根修長白色長翎與金扣 */}
            <mesh position={[0.015, 0.01, -0.01]}><boxGeometry args={[0.028, 0.028, 0.02]} /><meshStandardMaterial color="#facc15" metalness={0.7} roughness={0.25} /></mesh>
            <mesh position={[0.055, -0.065, -0.03]} rotation={[0.25, 0, -0.42]}><coneGeometry args={[0.02, 0.19, 4]} /><meshStandardMaterial color="#f8fafc" emissive="#e0f2fe" emissiveIntensity={0.2} /></mesh>
            <mesh position={[0.075, -0.02, -0.045]} rotation={[0.2, 0, -0.68]}><coneGeometry args={[0.016, 0.15, 4]} /><meshStandardMaterial color="#e0f2fe" /></mesh>
          </group>
          {/* 貼頰金髮長鬢角 */}
          {[-1, 1].map((sx) => (
            <mesh key={sx} position={[sx * 0.175, 0.21, 0.095]} rotation={[0.08, 0, sx * -0.1]}>
              <coneGeometry args={[0.042, 0.24, 6]} />
              <meshStandardMaterial color="#fde047" roughness={0.45} />
            </mesh>
          ))}
        </>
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

      {charId === 'rintaro' && (
        /* 紬凜太郎：原作金髮微刺蝟頭＋雙耳銀色耳環（ピアス）＋銳利眉眼 */
        <>
          {[-1, 1].map((sx) => (
            <group key={sx} position={[sx * 0.21, 0.28, 0.04]}>
              <mesh rotation={[0, Math.PI / 2, 0]}><torusGeometry args={[0.024, 0.006, 6, 12]} /><meshStandardMaterial color="#e2e8f0" metalness={0.85} roughness={0.2} /></mesh>
              <mesh position={[0, 0.028, -0.01]} rotation={[0, Math.PI / 2, 0]}><torusGeometry args={[0.018, 0.005, 6, 10]} /><meshStandardMaterial color="#cbd5e1" metalness={0.85} /></mesh>
            </group>
          ))}
        </>
      )}

      {charId === 'kaoruko' && (
        /* 和栗薰子：原作黑色姬髮式（兩側齊頰切齊鬢髮）＋垂至胸前的波浪長黑髮＋粉紅小花髮夾 */
        <>
          {[-1, 1].map((sx) => (
            <mesh key={sx} position={[sx * 0.19, 0.26, 0.09]} rotation={[0.05, 0, sx * -0.06]}>
              <boxGeometry args={[0.048, 0.24, 0.075]} />
              <meshStandardMaterial color="#181520" roughness={0.45} />
            </mesh>
          ))}
          <mesh position={[-0.17, 0.44, 0.11]}>
            <sphereGeometry args={[0.04, 8, 8]} />
            <meshStandardMaterial color="#f9a8d4" emissive="#f472b6" emissiveIntensity={0.4} />
          </mesh>
        </>
      )}

      {charId === 'erika' && (
        /* 艾莉卡：白色蕾絲女僕頭飾 */
        <mesh position={[0, 0.56, 0.05]} rotation={[0.25, 0, 0]}><torusGeometry args={[0.17, 0.035, 6, 14, Math.PI]} /><meshStandardMaterial color="#f8fafc" /></mesh>
      )}

      {charId === 'klee' && (
        /* 可莉：西風火花騎士蓬鬆紅貝雷帽（金四葉草徽章＋雙白羽）、尖精靈耳與雙側麻花小辮子 */
        <>
          <group position={[0, 0.54, 0.01]} rotation={[-0.08, 0, 0.12]}>
            <mesh><cylinderGeometry args={[0.22, 0.235, 0.1, 14]} /><meshStandardMaterial color="#dc2626" roughness={0.45} /></mesh>
            <mesh position={[0, 0.045, 0]}><sphereGeometry args={[0.215, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.5]} /><meshStandardMaterial color="#ef4444" roughness={0.5} /></mesh>
            {/* 深棕帽簷與金色四葉草徽章 */}
            <mesh position={[0, -0.048, 0.18]} rotation={[0.22, 0, 0]}><boxGeometry args={[0.24, 0.026, 0.12]} /><meshStandardMaterial color="#451a03" /></mesh>
            <group position={[0.04, 0.02, 0.215]}>
              <mesh><octahedronGeometry args={[0.028, 0]} /><meshStandardMaterial color="#facc15" metalness={0.7} roughness={0.25} /></mesh>
              <mesh position={[0, 0.028, 0]}><sphereGeometry args={[0.016, 6, 6]} /><meshStandardMaterial color="#fef08a" metalness={0.6} /></mesh>
              <mesh position={[0, -0.028, 0]}><sphereGeometry args={[0.016, 6, 6]} /><meshStandardMaterial color="#fef08a" metalness={0.6} /></mesh>
              <mesh position={[-0.028, 0, 0]}><sphereGeometry args={[0.016, 6, 6]} /><meshStandardMaterial color="#fef08a" metalness={0.6} /></mesh>
              <mesh position={[0.028, 0, 0]}><sphereGeometry args={[0.016, 6, 6]} /><meshStandardMaterial color="#fef08a" metalness={0.6} /></mesh>
            </group>
            {/* 雙根白色絨羽 */}
            <mesh position={[-0.18, 0.055, 0.06]} rotation={[0.1, 0, 0.45]}><coneGeometry args={[0.036, 0.17, 6]} /><meshStandardMaterial color="#fef3c7" emissive="#fde047" emissiveIntensity={0.25} /></mesh>
            <mesh position={[-0.16, 0.09, 0.03]} rotation={[-0.1, 0, 0.65]}><coneGeometry args={[0.026, 0.13, 6]} /><meshStandardMaterial color="#ffffff" /></mesh>
          </group>
          {/* 精靈尖耳＋低雙辮子與紅髮圈 */}
          {[-1, 1].map((sx) => (
            <group key={sx}>
              <mesh position={[sx * 0.24, 0.35, 0.02]} rotation={[0, 0, sx * -1.15]}>
                <coneGeometry args={[0.036, 0.14, 5]} />
                <meshStandardMaterial color="#fde8d8" />
              </mesh>
              <group position={[sx * 0.205, 0.24, 0.04]} rotation={[0.1, 0, sx * -0.16]}>
                <mesh position={[0, 0.02, 0]}><torusGeometry args={[0.032, 0.01, 6, 10]} /><meshStandardMaterial color="#dc2626" /></mesh>
                <mesh position={[0, -0.05, 0]}><sphereGeometry args={[0.042, 8, 8]} /><meshStandardMaterial color="#fde68a" /></mesh>
                <mesh position={[0, -0.12, 0]} rotation={[Math.PI, 0, 0]}><coneGeometry args={[0.036, 0.11, 6]} /><meshStandardMaterial color="#facc15" /></mesh>
              </group>
            </group>
          ))}
        </>
      )}

      {charId === 'zhongli' && (
        /* 鍾離：玄黑漸層琥珀岩神長馬尾（金髮扣）＋左側琥珀菱形耳墜 */
        <>
          <group position={[0, 0.14, -0.22]} rotation={[0.16, 0, 0]}>
            <mesh position={[0, 0.18, 0]}><torusGeometry args={[0.058, 0.012, 6, 10]} /><meshStandardMaterial color="#facc15" metalness={0.75} roughness={0.22} /></mesh>
            <mesh position={[0, 0.04, 0]}><cylinderGeometry args={[0.058, 0.046, 0.32, 8]} /><meshStandardMaterial color="#27272a" /></mesh>
            <mesh position={[0, -0.12, 0]}><cylinderGeometry args={[0.046, 0.038, 0.12, 8]} /><meshStandardMaterial color="#92400e" /></mesh>
            <mesh position={[0, -0.26, 0]} rotation={[Math.PI, 0, 0]}><coneGeometry args={[0.044, 0.24, 8]} /><meshStandardMaterial color="#f59e0b" emissive="#d97706" emissiveIntensity={0.7} /></mesh>
          </group>
          <group position={[0.205, 0.26, 0.05]}>
            <mesh><octahedronGeometry args={[0.032, 0]} /><meshStandardMaterial color="#fbbf24" emissive="#f59e0b" emissiveIntensity={0.85} /></mesh>
            <mesh position={[0, -0.042, 0]}><sphereGeometry args={[0.014, 6, 6]} /><meshStandardMaterial color="#facc15" metalness={0.8} /></mesh>
          </group>
        </>
      )}

      {charId === 'chinatsu' && (
        /* 鹿野千夏（依原作設定）：自然內彎暖栗棕及頸直短髮鮑伯頭（無髮夾） */
        <>
          <mesh position={[-0.175, 0.27, 0.05]} rotation={[0, 0, -0.06]}><boxGeometry args={[0.052, 0.21, 0.08]} /><meshStandardMaterial color="#9a653f" roughness={0.55} /></mesh>
          <mesh position={[0.175, 0.27, 0.05]} rotation={[0, 0, 0.06]}><boxGeometry args={[0.052, 0.21, 0.08]} /><meshStandardMaterial color="#9a653f" roughness={0.55} /></mesh>
        </>
      )}

      {charId === 'hina' && (
        /* 蝶野雛（依原作設定）：後腦兩側耳下綁成兩顆圓蓬蓬的珊瑚粉紅低雙丸子頭髮球（無蝴蝶結、無長馬尾） */
        <>
          {[-1, 1].map((sx) => (
            <group key={sx} position={[sx * 0.21, 0.225, -0.125]}>
              <mesh scale={[1.06, 0.96, 1.02]}>
                <sphereGeometry args={[0.105, 14, 12]} />
                <meshStandardMaterial color="#fb7185" roughness={0.5} />
              </mesh>
              {/* 頭髮球纏繞髮束線條與細髮圈 */}
              <mesh rotation={[0.4, sx * 0.5, 0.3]}>
                <torusGeometry args={[0.092, 0.018, 6, 14]} />
                <meshStandardMaterial color="#f43f5e" roughness={0.55} />
              </mesh>
              <mesh position={[-sx * 0.06, 0.03, 0.05]} rotation={[0.2, sx * 0.8, 0]}>
                <torusGeometry args={[0.045, 0.012, 6, 12]} />
                <meshStandardMaterial color="#1e293b" />
              </mesh>
            </group>
          ))}
        </>
      )}

      {charId === 'march7th' && (
        /* 三月七：粉髮側邊藍白星穹髮夾＋漸層粉藍呆毛 */
        <>
          <mesh position={[-0.17, 0.46, 0.14]} rotation={[0, 0, 0.3]}><boxGeometry args={[0.1, 0.03, 0.035]} /><meshStandardMaterial color="#38bdf8" emissive="#0ea5e9" emissiveIntensity={0.5} /></mesh>
          <mesh position={[0.03, 0.57, 0.02]} rotation={[0, 0, -0.35]}><coneGeometry args={[0.03, 0.14, 6]} /><meshStandardMaterial color="#fbcfe8" /></mesh>
        </>
      )}

      {charId === 'siren' && (
        /* NIKKE 小美人魚：頭頂飄浮夢幻泡泡光環 */
        <>
          <mesh position={[-0.22, 0.52, 0.05]}><sphereGeometry args={[0.07, 10, 10]} /><meshStandardMaterial color="#bae6fd" emissive="#38bdf8" emissiveIntensity={0.7} transparent opacity={0.75} /></mesh>
          <mesh position={[0.21, 0.56, -0.02]}><sphereGeometry args={[0.055, 10, 10]} /><meshStandardMaterial color="#e0f2fe" emissive="#7dd3fc" emissiveIntensity={0.7} transparent opacity={0.75} /></mesh>
        </>
      )}

      {charId === 'guardian' && (
        /* 守望傳說守護者（依原作立繪）：銀白開面騎士頭盔＋後方飄揚深紅長羽飾＋金髮馬尾 */
        <>
          <mesh position={[0, 0.49, 0]}><sphereGeometry args={[0.255, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.56]} /><meshStandardMaterial color="#e2e8f0" metalness={0.75} roughness={0.25} /></mesh>
          <mesh position={[0, 0.54, 0.14]} rotation={[-0.35, 0, 0]}><boxGeometry args={[0.24, 0.12, 0.14]} /><meshStandardMaterial color="#cbd5e1" metalness={0.75} roughness={0.28} /></mesh>
          <mesh position={[0, 0.68, -0.14]} rotation={[-0.65, 0, 0]}><coneGeometry args={[0.085, 0.44, 8]} /><meshStandardMaterial color="#dc2626" roughness={0.5} /></mesh>
          <mesh position={[0, 0.34, -0.26]} rotation={[0.45, 0, 0]}><coneGeometry args={[0.075, 0.3, 8]} /><meshStandardMaterial color="#fde047" /></mesh>
        </>
      )}

      {charId === 'hkKnight' && (
        /* 空洞騎士小騎士：蒼白雙弧角面具＋深邃漆黑空洞雙眼 */
        <>
          <mesh position={[-0.14, 0.56, 0]} rotation={[0, 0, 0.28]}><coneGeometry args={[0.075, 0.28, 8]} /><meshStandardMaterial color="#f8fafc" roughness={0.35} /></mesh>
          <mesh position={[0.14, 0.56, 0]} rotation={[0, 0, -0.28]}><coneGeometry args={[0.075, 0.28, 8]} /><meshStandardMaterial color="#f8fafc" roughness={0.35} /></mesh>
          <mesh position={[-0.085, 0.34, 0.23]} scale={[0.85, 1.25, 0.4]}><sphereGeometry args={[0.055, 8, 8]} /><meshBasicMaterial color="#09090b" /></mesh>
          <mesh position={[0.085, 0.34, 0.23]} scale={[0.85, 1.25, 0.4]}><sphereGeometry args={[0.055, 8, 8]} /><meshBasicMaterial color="#09090b" /></mesh>
        </>
      )}

      {charId === 'hornet' && (
        /* 絲之歌大黃蜂：修長雙彎尖角白面具＋深黑雙眼 */
        <>
          <mesh position={[-0.14, 0.62, -0.02]} rotation={[-0.15, 0, 0.22]}><coneGeometry args={[0.068, 0.42, 8]} /><meshStandardMaterial color="#f8fafc" roughness={0.3} /></mesh>
          <mesh position={[0.14, 0.62, -0.02]} rotation={[-0.15, 0, -0.22]}><coneGeometry args={[0.068, 0.42, 8]} /><meshStandardMaterial color="#f8fafc" roughness={0.3} /></mesh>
          <mesh position={[-0.08, 0.34, 0.23]} scale={[0.7, 1.35, 0.4]}><sphereGeometry args={[0.05, 8, 8]} /><meshBasicMaterial color="#09090b" /></mesh>
          <mesh position={[0.08, 0.34, 0.23]} scale={[0.7, 1.35, 0.4]}><sphereGeometry args={[0.05, 8, 8]} /><meshBasicMaterial color="#09090b" /></mesh>
        </>
      )}

      {charId === 'penitent' && (
        /* Blasphemous 懺悔者：高聳尖錐鐵盔（Capirote）＋纏繞荊棘冠冕 */
        <>
          <mesh position={[0, 0.72, 0]}><coneGeometry args={[0.2, 0.68, 12]} /><meshStandardMaterial color="#78716c" metalness={0.75} roughness={0.35} /></mesh>
          <mesh position={[0, 0.46, 0]} rotation={[Math.PI / 2, 0, 0]}><torusGeometry args={[0.22, 0.028, 6, 16]} /><meshStandardMaterial color="#451a03" /></mesh>
        </>
      )}

      {charId === 'joseph' && (
        /* JOJO 喬瑟夫：額頭條紋頭帶 */
        <mesh position={[0, 0.44, 0]} rotation={[Math.PI / 2, 0, 0]}><torusGeometry args={[0.235, 0.032, 6, 16]} /><meshStandardMaterial color="#facc15" /></mesh>
      )}

      {charId === 'spongebob' && (
        /* 海綿寶寶：經典鮮黃色方形海綿頭＋洞孔＋紅領帶 */
        <>
          <mesh position={[0, 0.36, 0]}><boxGeometry args={[0.48, 0.52, 0.34]} /><meshStandardMaterial color="#fde047" roughness={0.7} /></mesh>
          <mesh position={[-0.14, 0.5, 0.175]}><sphereGeometry args={[0.032, 6, 6]} /><meshStandardMaterial color="#ca8a04" /></mesh>
          <mesh position={[0.15, 0.48, 0.175]}><sphereGeometry args={[0.028, 6, 6]} /><meshStandardMaterial color="#ca8a04" /></mesh>
        </>
      )}

      {charId === 'patrick' && (
        /* 派大星：粉紅尖頂海星頭 */
        <mesh position={[0, 0.62, 0]}><coneGeometry args={[0.23, 0.46, 10]} /><meshStandardMaterial color="#f472b6" roughness={0.65} /></mesh>
      )}

      {charId === 'jake' && (
        /* Subway Surfers Jake：紅白棒球帽 */
        <>
          <mesh position={[0, 0.48, 0]}><cylinderGeometry args={[0.24, 0.245, 0.14, 14]} /><meshStandardMaterial color="#dc2626" /></mesh>
          <mesh position={[0, 0.43, 0.2]}><boxGeometry args={[0.3, 0.035, 0.18]} /><meshStandardMaterial color="#dc2626" /></mesh>
        </>
      )}

      {charId === 'tedlutz' && (
        /* Subway Surfers 保安 Ted Lutz：深藍警帽＋金色警徽＋大鬍子 */
        <>
          <mesh position={[0, 0.5, 0]}><cylinderGeometry args={[0.26, 0.23, 0.14, 14]} /><meshStandardMaterial color="#1e3a8a" /></mesh>
          <mesh position={[0, 0.44, 0.2]}><boxGeometry args={[0.3, 0.035, 0.16]} /><meshStandardMaterial color="#0f172a" /></mesh>
          <mesh position={[0, 0.51, 0.24]}><octahedronGeometry args={[0.04, 0]} /><meshStandardMaterial color="#facc15" metalness={0.7} /></mesh>
          <mesh position={[0, 0.24, 0.24]}><boxGeometry args={[0.18, 0.045, 0.04]} /><meshStandardMaterial color="#78350f" /></mesh>
        </>
      )}

      {charId === 'stsRegent' && (
        /* Slay the Spire 2 儲君：懸浮金色星冕 */
        <group position={[0, 0.62, 0]}>
          <mesh rotation={[Math.PI / 2, 0, 0]}><torusGeometry args={[0.22, 0.022, 6, 16]} /><meshStandardMaterial color="#fbbf24" emissive="#f59e0b" emissiveIntensity={0.8} /></mesh>
          <mesh position={[0, 0.07, 0.22]}><octahedronGeometry args={[0.055, 0]} /><meshStandardMaterial color="#fef08a" emissive="#fde047" emissiveIntensity={1.2} /></mesh>
        </group>
      )}

      {charId === 'stsDefect' && (
        /* Slay the Spire 2 故障機器人：單眼發光黃核＋三顆環繞元素法球 */
        <>
          <mesh position={[0, 0.36, 0.23]}><sphereGeometry args={[0.085, 10, 10]} /><meshStandardMaterial color="#fef08a" emissive="#facc15" emissiveIntensity={1.2} /></mesh>
          <mesh position={[-0.36, 0.52, 0]}><sphereGeometry args={[0.075, 10, 10]} /><meshStandardMaterial color="#fde047" emissive="#facc15" emissiveIntensity={1.1} /></mesh>
          <mesh position={[0.36, 0.52, 0]}><sphereGeometry args={[0.075, 10, 10]} /><meshStandardMaterial color="#7dd3fc" emissive="#38bdf8" emissiveIntensity={1.1} /></mesh>
          <mesh position={[0, 0.72, -0.05]}><sphereGeometry args={[0.07, 10, 10]} /><meshStandardMaterial color="#c084fc" emissive="#9333ea" emissiveIntensity={1.1} /></mesh>
        </>
      )}

      {charId === 'glimmer' && (
        /* Well Dweller 微光：可愛尖鳥喙＋發光黃眼 */
        <>
          <mesh position={[0, 0.31, 0.26]} rotation={[Math.PI / 2, 0, 0]}><coneGeometry args={[0.048, 0.14, 6]} /><meshStandardMaterial color="#f59e0b" /></mesh>
          <mesh position={[-0.08, 0.37, 0.22]}><sphereGeometry args={[0.04, 8, 8]} /><meshBasicMaterial color="#fef08a" /></mesh>
          <mesh position={[0.08, 0.37, 0.22]}><sphereGeometry args={[0.04, 8, 8]} /><meshBasicMaterial color="#fef08a" /></mesh>
        </>
      )}
    </>
  )
}

/** 疊加於 ANIME_PRESETS 身體的專屬 3D 披風、圍巾、肩章、獸尾 */
export function AnimeBodyExtras({ charId }: { charId: CharacterId }) {
  return (
    <>
      {charId === 'chinatsu' && (
        /* 鹿野千夏（依原作榮明學園女子制服）：敞開天藍西裝外套＋鵝黃色 V 領針織毛衣＋白襯衫領＋天藍色百褶裙 */
        <>
          {/* 內搭鵝黃色針織毛衣與白襯衫領口 */}
          <mesh position={[0, -0.02, 0.135]}><boxGeometry args={[0.17, 0.34, 0.07]} /><meshStandardMaterial color="#fde68a" roughness={0.65} /></mesh>
          <mesh position={[0, 0.135, 0.145]}><boxGeometry args={[0.13, 0.07, 0.06]} /><meshStandardMaterial color="#f8fafc" roughness={0.5} /></mesh>
          {/* 敞開的天藍色西裝外套左右衣襟 */}
          <mesh position={[-0.138, -0.04, 0.135]}><boxGeometry args={[0.1, 0.38, 0.07]} /><meshStandardMaterial color="#4ec5df" roughness={0.5} /></mesh>
          <mesh position={[0.138, -0.04, 0.135]}><boxGeometry args={[0.1, 0.38, 0.07]} /><meshStandardMaterial color="#4ec5df" roughness={0.5} /></mesh>
          {/* 天藍色百褶裙 */}
          <mesh position={[0, -0.275, 0]}><cylinderGeometry args={[0.23, 0.31, 0.21, 14]} /><meshStandardMaterial color="#4ec5df" roughness={0.55} /></mesh>
        </>
      )}
      {charId === 'taiki' && (
        /* 豬股大喜（依原作榮明學園制服）：敞開天藍西裝外套＋白襯衫＋紅色領帶＋棕色皮帶 */
        <>
          {/* 內搭白襯衫前胸 */}
          <mesh position={[0, 0.01, 0.135]}><boxGeometry args={[0.16, 0.3, 0.07]} /><meshStandardMaterial color="#f8fafc" roughness={0.5} /></mesh>
          {/* 紅色領帶（領結＋垂落領帶身） */}
          <mesh position={[0, 0.11, 0.175]}><boxGeometry args={[0.048, 0.042, 0.025]} /><meshStandardMaterial color="#b91c1c" /></mesh>
          <mesh position={[0, -0.02, 0.175]}><boxGeometry args={[0.04, 0.22, 0.02]} /><meshStandardMaterial color="#dc2626" /></mesh>
          {/* 敞開的天藍色西裝外套左右翻領與衣襟 */}
          <mesh position={[-0.135, -0.04, 0.135]}><boxGeometry args={[0.1, 0.4, 0.07]} /><meshStandardMaterial color="#4ec5df" roughness={0.5} /></mesh>
          <mesh position={[0.135, -0.04, 0.135]}><boxGeometry args={[0.1, 0.4, 0.07]} /><meshStandardMaterial color="#4ec5df" roughness={0.5} /></mesh>
          {/* 腰間棕色皮帶＋金屬皮帶扣 */}
          <mesh position={[0, -0.145, 0]}><cylinderGeometry args={[0.23, 0.235, 0.055, 12]} /><meshStandardMaterial color="#78350f" roughness={0.65} /></mesh>
          <mesh position={[0, -0.145, 0.23]}><boxGeometry args={[0.075, 0.055, 0.025]} /><meshStandardMaterial color="#94a3b8" metalness={0.7} roughness={0.3} /></mesh>
        </>
      )}
      {charId === 'hina' && (
        /* 蝶野雛：深藍白雙色運動外套（深藍立領與肩部＋敞開白色下擺）內搭藍綠漸層韻律體操服 */
        <>
          {/* 深藍立領與上肩運動外套區塊 */}
          <mesh position={[0, 0.13, 0]}><cylinderGeometry args={[0.175, 0.215, 0.14, 12]} /><meshStandardMaterial color="#1e293b" roughness={0.55} /></mesh>
          <mesh position={[0, 0.04, -0.02]}><cylinderGeometry args={[0.205, 0.23, 0.16, 12]} /><meshStandardMaterial color="#1e293b" roughness={0.55} /></mesh>
          {/* 敞開的白色運動外套左右前襟 */}
          <mesh position={[-0.14, -0.14, 0.13]}><boxGeometry args={[0.11, 0.42, 0.07]} /><meshStandardMaterial color="#f8fafc" roughness={0.5} /></mesh>
          <mesh position={[0.14, -0.14, 0.13]}><boxGeometry args={[0.11, 0.42, 0.07]} /><meshStandardMaterial color="#f8fafc" roughness={0.5} /></mesh>
          {/* 內搭：藍色上胸＋薄荷青綠韻律體操服 */}
          <mesh position={[0, 0.02, 0.145]}><boxGeometry args={[0.14, 0.2, 0.06]} /><meshStandardMaterial color="#0284c7" roughness={0.35} /></mesh>
          <mesh position={[0, -0.18, 0.145]}><boxGeometry args={[0.14, 0.22, 0.06]} /><meshStandardMaterial color="#5eead4" roughness={0.35} /></mesh>
        </>
      )}
      {charId === 'march7th' && (
        /* 三月七：隨身攜帶的粉藍復古相機掛在胸前＋星穹列車藍白披肩 */
        <>
          <group position={[0, 0.02, 0.22]}>
            <mesh><boxGeometry args={[0.18, 0.12, 0.08]} /><meshStandardMaterial color="#f8fafc" /></mesh>
            <mesh position={[0, 0, 0.05]} rotation={[Math.PI / 2, 0, 0]}><cylinderGeometry args={[0.042, 0.045, 0.05, 10]} /><meshStandardMaterial color="#38bdf8" emissive="#0ea5e9" emissiveIntensity={0.55} /></mesh>
            <mesh position={[0.06, 0.05, 0.04]}><sphereGeometry args={[0.018, 6, 6]} /><meshBasicMaterial color="#f472b6" /></mesh>
          </group>
          <mesh position={[0, -0.04, -0.21]} rotation={[0.16, 0, 0]}><boxGeometry args={[0.34, 0.36, 0.04]} /><meshStandardMaterial color="#38bdf8" /></mesh>
        </>
      )}
      {charId === 'klee' && (
        /* 可莉：紅白條紋針織圍巾＋白色毛絨衣擺／金扣＋棕色皮革書包（金釦＋火神之眼＋毛絨嘟嘟可吊飾） */
        <>
          {/* 紅白格條紋圍巾＋金色四葉草胸扣 */}
          <mesh position={[0, 0.14, 0.02]} rotation={[Math.PI / 2, 0, 0]}><torusGeometry args={[0.165, 0.046, 8, 14]} /><meshStandardMaterial color="#b91c1c" roughness={0.55} /></mesh>
          <mesh position={[0.06, 0.04, 0.165]} rotation={[0, 0, -0.15]}><boxGeometry args={[0.075, 0.18, 0.035]} /><meshStandardMaterial color="#dc2626" /></mesh>
          <mesh position={[0.06, -0.02, 0.172]} rotation={[0, 0, -0.15]}><boxGeometry args={[0.078, 0.04, 0.036]} /><meshStandardMaterial color="#fef3c7" /></mesh>
          <mesh position={[-0.04, 0.08, 0.175]}><octahedronGeometry args={[0.028, 0]} /><meshStandardMaterial color="#facc15" metalness={0.7} /></mesh>
          <mesh position={[0, -0.34, 0]}><cylinderGeometry args={[0.285, 0.295, 0.055, 12]} /><meshStandardMaterial color="#f8fafc" roughness={0.7} /></mesh>
          {/* 背後棕色書包＋雙金扣＋火神之眼＋嘟嘟可 */}
          <group position={[0, 0.01, -0.22]}>
            <mesh><boxGeometry args={[0.29, 0.31, 0.15]} /><meshStandardMaterial color="#78350f" roughness={0.6} /></mesh>
            <mesh position={[0, 0.06, -0.078]}><boxGeometry args={[0.26, 0.14, 0.04]} /><meshStandardMaterial color="#92400e" /></mesh>
            <mesh position={[-0.08, -0.01, -0.095]}><boxGeometry args={[0.032, 0.045, 0.02]} /><meshStandardMaterial color="#facc15" metalness={0.75} /></mesh>
            <mesh position={[0.08, -0.01, -0.095]}><boxGeometry args={[0.032, 0.045, 0.02]} /><meshStandardMaterial color="#facc15" metalness={0.75} /></mesh>
            {/* 火神之眼 */}
            <mesh position={[-0.14, 0.08, -0.06]}><torusGeometry args={[0.036, 0.009, 6, 10]} /><meshStandardMaterial color="#facc15" metalness={0.75} /></mesh>
            <mesh position={[-0.14, 0.08, -0.06]}><sphereGeometry args={[0.026, 8, 8]} /><meshStandardMaterial color="#ef4444" emissive="#f97316" emissiveIntensity={0.85} /></mesh>
            {/* 嘟嘟可吊飾 */}
            <group position={[0.16, -0.03, -0.06]}>
              <mesh><sphereGeometry args={[0.072, 10, 10]} /><meshStandardMaterial color="#fef3c7" /></mesh>
              <mesh position={[-0.032, 0.078, 0]} rotation={[0, 0, 0.25]}><coneGeometry args={[0.026, 0.085, 6]} /><meshStandardMaterial color="#fef3c7" /></mesh>
              <mesh position={[0.032, 0.078, 0]} rotation={[0, 0, -0.25]}><coneGeometry args={[0.026, 0.085, 6]} /><meshStandardMaterial color="#fef3c7" /></mesh>
              <mesh position={[0, -0.045, 0]} rotation={[Math.PI / 2, 0, 0]}><torusGeometry args={[0.048, 0.012, 6, 10]} /><meshStandardMaterial color="#dc2626" /></mesh>
              <mesh position={[-0.024, 0.01, -0.065]}><sphereGeometry args={[0.011, 6, 6]} /><meshBasicMaterial color="#18181b" /></mesh>
              <mesh position={[0.024, 0.01, -0.065]}><sphereGeometry args={[0.011, 6, 6]} /><meshBasicMaterial color="#18181b" /></mesh>
            </group>
          </group>
        </>
      )}

      {charId === 'zhongli' && (
        /* 鍾離：玄岩鎏金雙襟燕尾禮服（高領金邊、白襯衫琥珀領帶、岩菱胸針、雙肩金肩章）＋背後燕尾＋岩神之眼 */
        <>
          <mesh position={[0, 0.16, 0.02]}><cylinderGeometry args={[0.16, 0.18, 0.08, 12]} /><meshStandardMaterial color="#1c1917" /></mesh>
          <mesh position={[0, 0.02, 0.14]}><boxGeometry args={[0.16, 0.26, 0.06]} /><meshStandardMaterial color="#f8fafc" /></mesh>
          <mesh position={[0, 0.01, 0.175]}><boxGeometry args={[0.045, 0.22, 0.02]} /><meshStandardMaterial color="#d97706" /></mesh>
          <mesh position={[0, 0.11, 0.185]}><octahedronGeometry args={[0.032, 0]} /><meshStandardMaterial color="#facc15" emissive="#f59e0b" emissiveIntensity={0.6} metalness={0.75} /></mesh>
          {[-1, 1].map((sx) => (
            <group key={sx}>
              <mesh position={[sx * 0.22, 0.145, 0]}><boxGeometry args={[0.11, 0.036, 0.14]} /><meshStandardMaterial color="#facc15" metalness={0.75} roughness={0.25} /></mesh>
              <mesh position={[sx * 0.11, -0.18, -0.21]} rotation={[0.18, 0, sx * -0.08]}><boxGeometry args={[0.14, 0.46, 0.035]} /><meshStandardMaterial color="#27170a" /></mesh>
              <mesh position={[sx * 0.11, -0.35, -0.24]} rotation={[0.18, 0, sx * -0.08]}><octahedronGeometry args={[0.038, 0]} /><meshStandardMaterial color="#fbbf24" emissive="#d97706" emissiveIntensity={0.5} /></mesh>
            </group>
          ))}
          <group position={[0, -0.04, -0.215]}>
            <mesh><torusGeometry args={[0.062, 0.012, 6, 12]} /><meshStandardMaterial color="#facc15" metalness={0.8} /></mesh>
            <mesh><octahedronGeometry args={[0.048, 0]} /><meshStandardMaterial color="#fbbf24" emissive="#f59e0b" emissiveIntensity={0.9} /></mesh>
          </group>
        </>
      )}
      {AVE_MUJICA_COLORS[charId] && (
        /* Ave Mujica：哥德深色披肩 */
        <mesh position={[0, 0.02, -0.22]} rotation={[0.22, 0, 0]}><boxGeometry args={[0.42, 0.52, 0.04]} /><meshStandardMaterial color="#0f172a" /></mesh>
      )}

      {(charId === 'yodaka' || charId === 'rapi') && (
        /* 圍巾 */
        <mesh position={[0, 0.16, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[0.17, 0.05, 8, 16]} />
          <meshStandardMaterial color={charId === 'rapi' ? '#dc2626' : '#1e293b'} />
        </mesh>
      )}

      {charId === 'hibari' && (
        /* 雲雀：寬鬆鮮紅連帽兜（背後垂墜）＋ 敞開紅連帽前襟與拉鍊 ＋ 白襯衫 ＋ 飄逸洋紅領帶 ＋ 黑色百褶裙 */
        <>
          <mesh position={[0, 0.14, -0.16]} rotation={[0.48, 0, 0]}><torusGeometry args={[0.16, 0.055, 8, 16]} /><meshStandardMaterial color="#b91c1c" roughness={0.6} /></mesh>
          <mesh position={[0, 0.08, -0.22]} rotation={[0.2, 0, 0]}><boxGeometry args={[0.26, 0.16, 0.1]} /><meshStandardMaterial color="#b91c1c" roughness={0.6} /></mesh>
          <mesh position={[0, 0.02, 0.13]}><boxGeometry args={[0.18, 0.24, 0.08]} /><meshStandardMaterial color="#f8fafc" /></mesh>
          <mesh position={[0.025, -0.02, 0.182]} rotation={[0, 0, -0.28]}><boxGeometry args={[0.05, 0.24, 0.025]} /><meshStandardMaterial color="#db2777" emissive="#9d174d" emissiveIntensity={0.25} /></mesh>
          {[-0.12, 0.12].map((lx) => (
            <group key={lx}>
              <mesh position={[lx, -0.02, 0.135]}><boxGeometry args={[0.09, 0.34, 0.08]} /><meshStandardMaterial color="#dc2626" roughness={0.55} /></mesh>
              <mesh position={[lx * 0.65, -0.02, 0.178]}><boxGeometry args={[0.015, 0.32, 0.015]} /><meshStandardMaterial color="#e2e8f0" metalness={0.7} /></mesh>
            </group>
          ))}
          <mesh position={[0, -0.27, 0]} castShadow><cylinderGeometry args={[0.21, 0.3, 0.22, 14]} /><meshStandardMaterial color="#18181b" roughness={0.65} /></mesh>
        </>
      )}

      {charId === 'kiyoka' && (
        /* 久堂清霞：金色軍服肩章 */
        <>
          <mesh position={[-0.22, 0.15, 0]}><boxGeometry args={[0.12, 0.045, 0.14]} /><meshStandardMaterial color="#facc15" metalness={0.6} /></mesh>
          <mesh position={[0.22, 0.15, 0]}><boxGeometry args={[0.12, 0.045, 0.14]} /><meshStandardMaterial color="#facc15" metalness={0.6} /></mesh>
        </>
      )}

      {charId === 'raiden' && (
        /* 雷電將軍：斜襟和服領緣＋左側巴紋鎧甲肩當＋朱紅腰繩配雷神巴紋＋背後和風大蝴蝶結與垂帶 */
        <>
          {/* 左側甲冑肩當 */}
          <group position={[0.22, 0.14, 0]} rotation={[0, 0, -0.18]}>
            <mesh><boxGeometry args={[0.12, 0.08, 0.15]} /><meshStandardMaterial color="#312e81" metalness={0.5} roughness={0.3} /></mesh>
            <mesh position={[0.04, 0.01, 0]}><octahedronGeometry args={[0.028, 0]} /><meshStandardMaterial color="#facc15" emissive="#eab308" emissiveIntensity={0.4} /></mesh>
          </group>
          {/* 前襟白紫和服交領＋朱紅組紐腰繩與雷紋佩飾 */}
          <mesh position={[0, 0.05, 0.155]} rotation={[0, 0, 0.35]}><boxGeometry args={[0.22, 0.036, 0.04]} /><meshStandardMaterial color="#e9d5ff" /></mesh>
          <mesh position={[0, -0.1, 0.185]}><boxGeometry args={[0.24, 0.04, 0.05]} /><meshStandardMaterial color="#dc2626" /></mesh>
          <mesh position={[0, -0.1, 0.21]}><octahedronGeometry args={[0.036, 0]} /><meshStandardMaterial color="#facc15" emissive="#a855f7" emissiveIntensity={0.55} /></mesh>
          {/* 背後和風多層大蝴蝶結＋金邊雙垂帶 */}
          <group position={[0, -0.02, -0.21]} rotation={[0.1, 0, 0]}>
            <mesh><boxGeometry args={[0.34, 0.16, 0.08]} /><meshStandardMaterial color="#7e22ce" emissive="#6b21a8" emissiveIntensity={0.35} /></mesh>
            <mesh position={[-0.11, 0.02, -0.02]} rotation={[0, 0, 0.25]}><boxGeometry args={[0.16, 0.12, 0.06]} /><meshStandardMaterial color="#a855f7" /></mesh>
            <mesh position={[0.11, 0.02, -0.02]} rotation={[0, 0, -0.25]}><boxGeometry args={[0.16, 0.12, 0.06]} /><meshStandardMaterial color="#a855f7" /></mesh>
            <mesh><boxGeometry args={[0.08, 0.1, 0.09]} /><meshStandardMaterial color="#facc15" metalness={0.65} /></mesh>
            <mesh position={[-0.07, -0.18, -0.01]} rotation={[0.12, 0, 0.12]}><boxGeometry args={[0.06, 0.26, 0.03]} /><meshStandardMaterial color="#581c87" /></mesh>
            <mesh position={[0.07, -0.18, -0.01]} rotation={[0.12, 0, -0.12]}><boxGeometry args={[0.06, 0.26, 0.03]} /><meshStandardMaterial color="#581c87" /></mesh>
          </group>
        </>
      )}

      {charId === 'rana' && (
        /* 要樂奈：灰白貓尾 */
        <mesh position={[0, -0.18, -0.28]} rotation={[-0.85, 0, 0]}><coneGeometry args={[0.045, 0.42, 6]} /><meshStandardMaterial color="#d4d4d8" /></mesh>
      )}

      {(charId === 'spe' || charId === 'suzuka') && (
        /* 賽馬娘：馬尾 */
        <mesh position={[0, -0.14, -0.3]} rotation={[-0.7, 0, 0]}><coneGeometry args={[0.07, 0.46, 8]} /><meshStandardMaterial color={charId === 'spe' ? '#78350f' : '#f97316'} /></mesh>
      )}

      {charId === 'lumine' && (
        /* 熒：白金雙分岔星光披肩、青藍光芒菱形胸飾、藍金裙擺飄帶 */
        <>
          <mesh position={[0, 0.13, 0.13]}><boxGeometry args={[0.24, 0.06, 0.1]} /><meshStandardMaterial color="#facc15" metalness={0.7} roughness={0.25} /></mesh>
          <mesh position={[0, 0.06, 0.175]}><octahedronGeometry args={[0.042, 0]} /><meshStandardMaterial color="#5eead4" emissive="#38bdf8" emissiveIntensity={0.85} /></mesh>
          <mesh position={[-0.12, -0.28, 0.14]} rotation={[0, 0, 0.08]}><boxGeometry args={[0.07, 0.2, 0.04]} /><meshStandardMaterial color="#1e3a8a" /></mesh>
          <mesh position={[0.12, -0.28, 0.14]} rotation={[0, 0, -0.08]}><boxGeometry args={[0.07, 0.2, 0.04]} /><meshStandardMaterial color="#1e3a8a" /></mesh>
          {[-1, 1].map((sx) => (
            <group key={sx} position={[sx * 0.11, -0.06, -0.21]} rotation={[0.22, 0, sx * -0.14]}>
              <mesh><boxGeometry args={[0.13, 0.52, 0.032]} /><meshStandardMaterial color="#f8fafc" roughness={0.4} /></mesh>
              <mesh position={[sx * 0.055, 0, -0.005]}><boxGeometry args={[0.02, 0.52, 0.036]} /><meshStandardMaterial color="#facc15" metalness={0.7} /></mesh>
              <mesh position={[0, -0.08, -0.015]}><boxGeometry args={[0.05, 0.34, 0.014]} /><meshStandardMaterial color="#38bdf8" emissive="#0ea5e9" emissiveIntensity={0.65} /></mesh>
            </group>
          ))}
        </>
      )}

      {charId === 'rover' && (
        /* 背後披巾 */
        <mesh position={[0, -0.04, -0.21]} rotation={[0.2, 0, 0]}><boxGeometry args={[0.32, 0.48, 0.04]} /><meshStandardMaterial color="#1e293b" /></mesh>
      )}

      {(charId === 'hkKnight' || charId === 'hornet') && (
        /* 空洞騎士／大黃蜂：招牌披風 */
        <mesh position={[0, -0.06, -0.18]} rotation={[0.22, 0, 0]}>
          <coneGeometry args={[0.34, 0.56, 10]} />
          <meshStandardMaterial color={charId === 'hornet' ? '#dc2626' : '#334155'} roughness={0.65} />
        </mesh>
      )}

      {charId === 'joseph' && (
        /* 喬瑟夫：條紋圍巾 */
        <mesh position={[0, 0.16, 0]} rotation={[Math.PI / 2, 0, 0]}><torusGeometry args={[0.18, 0.055, 8, 16]} /><meshStandardMaterial color="#facc15" /></mesh>
      )}

      {charId === 'spongebob' && (
        /* 海綿寶寶：白襯衫＋紅領帶＋棕色方褲 */
        <>
          <mesh position={[0, -0.06, 0.14]}><boxGeometry args={[0.34, 0.16, 0.08]} /><meshStandardMaterial color="#f8fafc" /></mesh>
          <mesh position={[0, -0.08, 0.185]}><boxGeometry args={[0.055, 0.14, 0.02]} /><meshStandardMaterial color="#ef4444" /></mesh>
          <mesh position={[0, -0.21, 0]}><boxGeometry args={[0.38, 0.14, 0.28]} /><meshStandardMaterial color="#78350f" /></mesh>
        </>
      )}

      {charId === 'patrick' && (
        /* 派大星：螢光綠紫花沙灘褲 */
        <mesh position={[0, -0.22, 0]}><cylinderGeometry args={[0.26, 0.28, 0.22, 12]} /><meshStandardMaterial color="#a3e635" /></mesh>
      )}

      {charId === 'tedlutz' && (
        /* Subway Surfers 保安 Ted Lutz：身邊總是跟著的搭檔警犬 Dog！ */
        <group position={[0.42, -0.28, 0.12]}>
          <mesh><boxGeometry args={[0.16, 0.14, 0.28]} /><meshStandardMaterial color="#b45309" roughness={0.7} /></mesh>
          <mesh position={[0, 0.1, 0.14]}><boxGeometry args={[0.14, 0.13, 0.15]} /><meshStandardMaterial color="#92400e" /></mesh>
          <mesh position={[-0.06, 0.16, 0.12]}><boxGeometry args={[0.04, 0.09, 0.06]} /><meshStandardMaterial color="#451a03" /></mesh>
          <mesh position={[0.06, 0.16, 0.12]}><boxGeometry args={[0.04, 0.09, 0.06]} /><meshStandardMaterial color="#451a03" /></mesh>
          <mesh position={[0, 0.08, 0.22]}><sphereGeometry args={[0.025, 6, 6]} /><meshBasicMaterial color="#09090b" /></mesh>
        </group>
      )}

      {charId === 'stsNecro' && (
        /* Slay the Spire 2 亡靈契約師：身邊懸浮的白骨左手 Osty */
        <group position={[-0.4, 0.06, 0.14]}>
          <mesh><boxGeometry args={[0.16, 0.18, 0.08]} /><meshStandardMaterial color="#e2e8f0" emissive="#a855f7" emissiveIntensity={0.45} /></mesh>
          {[-0.06, -0.02, 0.02, 0.06].map((fx, idx) => (
            <mesh key={idx} position={[fx, 0.14, 0]}><boxGeometry args={[0.028, 0.14, 0.04]} /><meshStandardMaterial color="#f8fafc" emissive="#c084fc" emissiveIntensity={0.4} /></mesh>
          ))}
        </group>
      )}

      {charId === 'guardian' && (
        /* 守望傳說守護者：深紅領巾＋深紅披風＋深藍戰裙＋左側紅白金十字大盾 */
        <>
          <mesh position={[0, 0.16, 0]} rotation={[Math.PI / 2, 0, 0]}><torusGeometry args={[0.175, 0.052, 8, 16]} /><meshStandardMaterial color="#dc2626" /></mesh>
          <mesh position={[0, -0.06, -0.22]} rotation={[0.24, 0, 0]}><boxGeometry args={[0.42, 0.56, 0.04]} /><meshStandardMaterial color="#b91c1c" roughness={0.6} /></mesh>
          <mesh position={[0, -0.25, 0]}><cylinderGeometry args={[0.22, 0.3, 0.22, 12]} /><meshStandardMaterial color="#1e3a8a" /></mesh>
          <mesh position={[0, -0.14, 0]}><cylinderGeometry args={[0.23, 0.235, 0.06, 12]} /><meshStandardMaterial color="#78350f" /></mesh>
          {/* 左側紅白金十字大鳶盾 */}
          <group position={[-0.31, -0.02, 0.14]} rotation={[0, -0.35, 0]}>
            <mesh><boxGeometry args={[0.06, 0.52, 0.34]} /><meshStandardMaterial color="#dc2626" roughness={0.4} /></mesh>
            <mesh position={[-0.035, 0.02, 0]}><boxGeometry args={[0.02, 0.34, 0.22]} /><meshStandardMaterial color="#f8fafc" /></mesh>
            <mesh position={[-0.05, 0.04, 0]}><boxGeometry args={[0.02, 0.22, 0.06]} /><meshStandardMaterial color="#facc15" metalness={0.7} /></mesh>
            <mesh position={[-0.05, 0.08, 0]}><boxGeometry args={[0.02, 0.06, 0.16]} /><meshStandardMaterial color="#facc15" metalness={0.7} /></mesh>
          </group>
        </>
      )}

      {charId === 'donquixote' && (
        /* Limbus Company Don Quixote：紅金罪人徽章＋黃色領巾 */
        <>
          <mesh position={[0, 0.14, 0.16]}><boxGeometry args={[0.14, 0.08, 0.05]} /><meshStandardMaterial color="#facc15" /></mesh>
          <mesh position={[0.1, 0.04, 0.17]}><octahedronGeometry args={[0.042, 0]} /><meshStandardMaterial color="#dc2626" emissive="#ef4444" emissiveIntensity={0.6} /></mesh>
        </>
      )}
    </>
  )
}

/** 疊加於右手的專屬 3D 武器與手持道具（需配合 CUSTOM_HAND_IDS 使用） */
export function AnimeHandExtras({ charId }: { charId: CharacterId }) {
  if (charId === 'nona') {
    return (
      <group position={[0, -0.26, 0.08]} rotation={[Math.PI / 2 - 0.2, 0, 0]}>
        <mesh position={[0, 0.22, 0]}><coneGeometry args={[0.026, 0.78, 8]} /><meshStandardMaterial color="#e2e8f0" metalness={0.85} roughness={0.2} /></mesh>
        <mesh position={[0, -0.18, 0]}><torusGeometry args={[0.048, 0.012, 6, 12]} /><meshStandardMaterial color="#cbd5e1" /></mesh>
        <mesh position={[0, -0.17, 0]} rotation={[0.4, 0.5, 0]}><torusGeometry args={[0.1, 0.012, 6, 18]} /><meshBasicMaterial color="#e879f9" /></mesh>
      </group>
    )
  }
  if (charId === 'stelle') {
    return (
      <group position={[0, -0.26, 0.08]} rotation={[1.05, 0, 0]}>
        <mesh position={[0, 0.3, 0]}><cylinderGeometry args={[0.06, 0.026, 0.72, 12]} /><meshStandardMaterial color="#94a3b8" metalness={0.75} roughness={0.25} /></mesh>
        <mesh position={[0, 0.52, 0]}><cylinderGeometry args={[0.064, 0.06, 0.22, 12]} /><meshStandardMaterial color="#38bdf8" emissive="#0ea5e9" emissiveIntensity={1.0} /></mesh>
        <mesh position={[0, 0.06, 0]}><torusGeometry args={[0.045, 0.012, 6, 12]} /><meshStandardMaterial color="#facc15" /></mesh>
      </group>
    )
  }
  if (charId === 'maomao') {
    return (
      <group position={[0, -0.25, 0.11]}>
        <mesh><cylinderGeometry args={[0.065, 0.075, 0.18, 10]} /><meshStandardMaterial color="#4ade80" emissive="#22c55e" emissiveIntensity={0.75} transparent opacity={0.9} /></mesh>
        <mesh position={[0, 0.11, 0]}><cylinderGeometry args={[0.032, 0.04, 0.06, 8]} /><meshStandardMaterial color="#d97706" /></mesh>
      </group>
    )
  }
  if (charId === 'jinshi') {
    return (
      <group position={[0, -0.26, 0.1]} rotation={[0.35, 0, -0.25]}>
        <mesh><circleGeometry args={[0.24, 12, 0.2, Math.PI - 0.4]} /><meshStandardMaterial color="#4c2a6e" emissive="#a78bfa" emissiveIntensity={0.3} side={2} /></mesh>
        <mesh position={[0, -0.02, 0.01]}><circleGeometry args={[0.25, 12, 0.2, Math.PI - 0.4]} /><meshBasicMaterial color="#fbbf24" wireframe /></mesh>
      </group>
    )
  }
  if (charId === 'raiden') {
    /* 薙草之稻光（Engulfing Lightning）：深紫金桿、金色新月鍔與紫色電光薙刀刃 */
    return (
      <group position={[0, -0.26, 0.08]} rotation={[1.05, 0, 0]}>
        <mesh><cylinderGeometry args={[0.022, 0.022, 1.18, 8]} /><meshStandardMaterial color="#3b0764" /></mesh>
        <mesh position={[0, -0.58, 0]}><octahedronGeometry args={[0.042, 0]} /><meshStandardMaterial color="#facc15" metalness={0.75} /></mesh>
        <mesh position={[0, 0.45, 0]}><torusGeometry args={[0.075, 0.016, 6, 12]} /><meshStandardMaterial color="#facc15" metalness={0.75} /></mesh>
        <mesh position={[0, 0.48, 0]}><octahedronGeometry args={[0.045, 0]} /><meshStandardMaterial color="#c084fc" emissive="#a855f7" emissiveIntensity={0.95} /></mesh>
        <mesh position={[0, 0.67, 0.025]} rotation={[0.18, 0, 0]} scale={[0.4, 1.4, 0.9]}><coneGeometry args={[0.09, 0.3, 4]} /><meshStandardMaterial color="#e9d5ff" emissive="#a855f7" emissiveIntensity={1.0} metalness={0.5} /></mesh>
      </group>
    )
  }
  if (charId === 'lumine') {
    /* 旅行者銀白金飾長劍（無鋒／原初之劍風格） */
    return (
      <group position={[0, -0.26, 0.08]} rotation={[1.05, 0, 0]}>
        <mesh position={[0, -0.02, 0]}><cylinderGeometry args={[0.024, 0.02, 0.2, 8]} /><meshStandardMaterial color="#1e3a8a" /></mesh>
        <mesh position={[0, -0.13, 0]}><octahedronGeometry args={[0.036, 0]} /><meshStandardMaterial color="#facc15" metalness={0.8} /></mesh>
        <mesh position={[0, 0.08, 0]}><boxGeometry args={[0.18, 0.04, 0.06]} /><meshStandardMaterial color="#facc15" metalness={0.8} roughness={0.2} /></mesh>
        <mesh position={[0, 0.085, 0.02]}><octahedronGeometry args={[0.032, 0]} /><meshStandardMaterial color="#5eead4" emissive="#2dd4bf" emissiveIntensity={0.95} /></mesh>
        <mesh position={[0, 0.44, 0]} scale={[0.45, 1, 1]}><boxGeometry args={[0.07, 0.66, 0.085]} /><meshStandardMaterial color="#e2e8f0" emissive="#bae6fd" emissiveIntensity={0.18} metalness={0.85} roughness={0.18} /></mesh>
        <mesh position={[0, 0.82, 0]} scale={[0.45, 1, 1]}><coneGeometry args={[0.052, 0.14, 4]} /><meshStandardMaterial color="#f8fafc" metalness={0.85} roughness={0.18} /></mesh>
      </group>
    )
  }
  if (charId === 'acheron') {
    return (
      <group position={[0, -0.26, 0.08]} rotation={[1.05, 0, 0]}>
        <mesh position={[0, 0.48, 0]}><boxGeometry args={[0.038, 0.86, 0.07]} /><meshStandardMaterial color="#18181b" emissive="#7c3aed" emissiveIntensity={0.7} /></mesh>
        <mesh position={[0, 0.06, 0]}><boxGeometry args={[0.14, 0.04, 0.14]} /><meshStandardMaterial color="#dc2626" /></mesh>
      </group>
    )
  }
  if (charId === 'teto') {
    return (
      <group position={[0, -0.26, 0.08]} rotation={[1.0, 0, 0]}>
        <mesh position={[0, 0.18, 0]}><cylinderGeometry args={[0.055, 0.05, 0.72, 10]} /><meshStandardMaterial color="#d97706" roughness={0.65} /></mesh>
        <mesh position={[0, 0.56, 0]}><sphereGeometry args={[0.055, 8, 8]} /><meshStandardMaterial color="#b45309" /></mesh>
        <mesh position={[0, -0.2, 0]}><sphereGeometry args={[0.05, 8, 8]} /><meshStandardMaterial color="#b45309" /></mesh>
      </group>
    )
  }
  if (charId === 'klee') {
    /* 蹦蹦炸彈（Jumpy Dumpty）：圓滾奶白兔耳炸彈＋紅白小帽＋招牌豆豆眼與笑臉 */
    return (
      <group position={[0, -0.24, 0.12]}>
        <mesh><sphereGeometry args={[0.132, 12, 12]} /><meshStandardMaterial color="#fef3c7" roughness={0.45} /></mesh>
        <mesh position={[0, 0.095, 0]}><cylinderGeometry args={[0.11, 0.125, 0.075, 12]} /><meshStandardMaterial color="#dc2626" /></mesh>
        <mesh position={[0, 0.095, 0.118]}><octahedronGeometry args={[0.024, 0]} /><meshStandardMaterial color="#facc15" metalness={0.7} /></mesh>
        {[-1, 1].map((sx) => (
          <group key={sx} position={[sx * 0.072, 0.17, 0]} rotation={[0, 0, sx * -0.35]}>
            <mesh><coneGeometry args={[0.036, 0.11, 6]} /><meshStandardMaterial color="#fef3c7" /></mesh>
            <mesh position={[0, -0.005, 0.014]}><coneGeometry args={[0.02, 0.075, 5]} /><meshStandardMaterial color="#f472b6" /></mesh>
          </group>
        ))}
        <mesh position={[-0.042, 0.01, 0.124]}><sphereGeometry args={[0.014, 6, 6]} /><meshBasicMaterial color="#dc2626" /></mesh>
        <mesh position={[0.042, 0.01, 0.124]}><sphereGeometry args={[0.014, 6, 6]} /><meshBasicMaterial color="#dc2626" /></mesh>
        <mesh position={[0, -0.025, 0.124]}><boxGeometry args={[0.04, 0.012, 0.012]} /><meshBasicMaterial color="#991b1b" /></mesh>
      </group>
    )
  }
  if (charId === 'zhongli') {
    /* 貫虹之槊（Vortex Vanquisher）：玄金長桿＋對稱金色雙翼尖刺＋岩晶核心與琥珀槍尖 */
    return (
      <group position={[0, -0.26, 0.08]} rotation={[1.05, 0, 0]}>
        <mesh><cylinderGeometry args={[0.024, 0.024, 1.24, 8]} /><meshStandardMaterial color="#27170a" metalness={0.5} /></mesh>
        <mesh position={[0, -0.62, 0]}><octahedronGeometry args={[0.042, 0]} /><meshStandardMaterial color="#facc15" metalness={0.75} /></mesh>
        <mesh position={[0, 0.46, 0]}><boxGeometry args={[0.16, 0.045, 0.06]} /><meshStandardMaterial color="#d97706" metalness={0.75} /></mesh>
        <mesh position={[-0.075, 0.56, 0]} rotation={[0, 0, 0.16]}><coneGeometry args={[0.022, 0.2, 4]} /><meshStandardMaterial color="#facc15" metalness={0.8} /></mesh>
        <mesh position={[0.075, 0.56, 0]} rotation={[0, 0, -0.16]}><coneGeometry args={[0.022, 0.2, 4]} /><meshStandardMaterial color="#facc15" metalness={0.8} /></mesh>
        <mesh position={[0, 0.52, 0]}><octahedronGeometry args={[0.062, 0]} /><meshStandardMaterial color="#f59e0b" emissive="#fbbf24" emissiveIntensity={0.85} /></mesh>
        <mesh position={[0, 0.72, 0]}><coneGeometry args={[0.065, 0.4, 4]} /><meshStandardMaterial color="#fde047" emissive="#f59e0b" emissiveIntensity={0.95} metalness={0.75} /></mesh>
      </group>
    )
  }
  if (charId === 'taiki') {
    /* 豬股大喜：羽球拍（球拍握把＋細長拍桿＋橢圓形拍框與拍網） */
    return (
      <group position={[0, -0.24, 0.1]} rotation={[1.1, 0, 0]}>
        <mesh position={[0, -0.05, 0]}><cylinderGeometry args={[0.028, 0.026, 0.24, 8]} /><meshStandardMaterial color="#0f172a" /></mesh>
        <mesh position={[0, 0.22, 0]}><cylinderGeometry args={[0.012, 0.012, 0.36, 6]} /><meshStandardMaterial color="#38bdf8" metalness={0.5} /></mesh>
        <mesh position={[0, 0.56, 0]} scale={[1, 1.28, 0.35]}><torusGeometry args={[0.16, 0.018, 6, 16]} /><meshStandardMaterial color="#0ea5e9" metalness={0.4} /></mesh>
        <mesh position={[0, 0.56, 0]} scale={[1, 1.25, 0.12]}><circleGeometry args={[0.145, 14]} /><meshBasicMaterial color="#e0f2fe" transparent opacity={0.45} side={2} /></mesh>
      </group>
    )
  }
  if (charId === 'chinatsu') {
    /* 鹿野千夏：橘色籃球 */
    return (
      <group position={[0, -0.24, 0.14]}>
        <mesh><sphereGeometry args={[0.165, 14, 12]} /><meshStandardMaterial color="#ea580c" roughness={0.65} /></mesh>
        <mesh rotation={[0, 0, Math.PI / 2]}><torusGeometry args={[0.167, 0.009, 6, 16]} /><meshBasicMaterial color="#18181b" /></mesh>
        <mesh><torusGeometry args={[0.167, 0.009, 6, 16]} /><meshBasicMaterial color="#18181b" /></mesh>
      </group>
    )
  }
  if (charId === 'hina') {
    /* 蝶野雛：韻律體操彩帶棒＋飄逸粉紅絲帶 */
    return (
      <group position={[0, -0.24, 0.1]} rotation={[1.05, 0, 0]}>
        <mesh position={[0, 0.14, 0]}><cylinderGeometry args={[0.016, 0.02, 0.44, 6]} /><meshStandardMaterial color="#f8fafc" /></mesh>
        <mesh position={[0.05, 0.52, 0.06]} rotation={[0.3, 0.2, 0.35]}><boxGeometry args={[0.07, 0.55, 0.015]} /><meshStandardMaterial color="#f472b6" emissive="#ec4899" emissiveIntensity={0.45} /></mesh>
        <mesh position={[-0.04, 0.85, 0.14]} rotation={[-0.4, 0.1, -0.25]}><boxGeometry args={[0.065, 0.48, 0.015]} /><meshStandardMaterial color="#fbcfe8" emissive="#f472b6" emissiveIntensity={0.4} /></mesh>
      </group>
    )
  }
  if (charId === 'march7th') {
    /* 三月七：六相冰晶長弓（冰藍發光弓臂朝前、弓弦垂直連接上下弓梢＋粉色寶石握把） */
    return (
      <group position={[0, -0.22, 0.14]} rotation={[0.25, 0, 0]}>
        <mesh rotation={[0, -Math.PI / 2, -Math.PI / 2]}><torusGeometry args={[0.34, 0.026, 8, 16, Math.PI]} /><meshStandardMaterial color="#7dd3fc" emissive="#38bdf8" emissiveIntensity={0.85} roughness={0.15} /></mesh>
        <mesh position={[0, 0, 0.34]}><octahedronGeometry args={[0.06, 0]} /><meshStandardMaterial color="#f472b6" emissive="#ec4899" emissiveIntensity={0.75} /></mesh>
        <mesh position={[0, 0, 0]}><cylinderGeometry args={[0.008, 0.008, 0.68, 6]} /><meshBasicMaterial color="#e0f2fe" /></mesh>
      </group>
    )
  }
  if (charId === 'siren') {
    /* NIKKE 小美人魚：水藍泡泡衝鋒槍（SMG） */
    return (
      <group position={[0, -0.24, 0.14]} rotation={[0.15, 0, 0]}>
        <mesh position={[0, 0, 0.12]}><boxGeometry args={[0.08, 0.11, 0.38]} /><meshStandardMaterial color="#e0f2fe" metalness={0.4} /></mesh>
        <mesh position={[0, 0.02, 0.32]} rotation={[Math.PI / 2, 0, 0]}><cylinderGeometry args={[0.024, 0.024, 0.14, 8]} /><meshStandardMaterial color="#38bdf8" emissive="#0ea5e9" emissiveIntensity={0.7} /></mesh>
        <mesh position={[0, -0.09, 0.14]}><boxGeometry args={[0.045, 0.14, 0.06]} /><meshStandardMaterial color="#0284c7" /></mesh>
      </group>
    )
  }
  if (charId === 'guardian') {
    /* 守望傳說守護者：利貝拉雷電長劍 */
    return (
      <group position={[0, -0.25, 0.1]} rotation={[1.05, 0, 0]}>
        <mesh position={[0, 0.42, 0]}><boxGeometry args={[0.06, 0.78, 0.03]} /><meshStandardMaterial color="#fde047" emissive="#facc15" emissiveIntensity={0.65} metalness={0.75} /></mesh>
        <mesh position={[0, 0.04, 0]}><boxGeometry args={[0.24, 0.05, 0.06]} /><meshStandardMaterial color="#2563eb" metalness={0.6} /></mesh>
      </group>
    )
  }
  if (charId === 'hkKnight') {
    /* 空洞騎士小騎士：純粹骨釘（Pure Nail） */
    return (
      <group position={[0, -0.24, 0.1]} rotation={[1.05, 0, 0]}>
        <mesh position={[0, 0.36, 0]}><coneGeometry args={[0.065, 0.72, 4]} /><meshStandardMaterial color="#e2e8f0" metalness={0.85} roughness={0.2} /></mesh>
        <mesh position={[0, -0.04, 0]}><cylinderGeometry args={[0.022, 0.022, 0.18, 6]} /><meshStandardMaterial color="#475569" /></mesh>
      </group>
    )
  }
  if (charId === 'hornet') {
    /* 絲之歌大黃蜂：修長骨針（Needle）＋尾端絲線環 */
    return (
      <group position={[0, -0.24, 0.1]} rotation={[1.05, 0, 0]}>
        <mesh position={[0, 0.48, 0]}><coneGeometry args={[0.045, 1.05, 6]} /><meshStandardMaterial color="#f1f5f9" metalness={0.85} roughness={0.18} /></mesh>
        <mesh position={[0, -0.1, 0]}><torusGeometry args={[0.06, 0.016, 6, 12]} /><meshStandardMaterial color="#cbd5e1" /></mesh>
      </group>
    )
  }
  if (charId === 'penitent') {
    /* Blasphemous 懺悔者：荊棘之劍「孽刃（Mea Culpa）」 */
    return (
      <group position={[0, -0.25, 0.1]} rotation={[1.05, 0, 0]}>
        <mesh position={[0, 0.46, 0]}><boxGeometry args={[0.055, 0.88, 0.032]} /><meshStandardMaterial color="#d6d3d1" emissive="#991b1b" emissiveIntensity={0.45} metalness={0.8} /></mesh>
        <mesh position={[0, 0.05, 0]}><boxGeometry args={[0.26, 0.06, 0.06]} /><meshStandardMaterial color="#b45309" metalness={0.7} /></mesh>
      </group>
    )
  }
  if (charId === 'joseph') {
    /* JOJO 喬瑟夫：雙顆金色波紋鋼球（Clacker Volley） */
    return (
      <group position={[0, -0.24, 0.14]}>
        <mesh position={[-0.08, -0.08, 0]}><sphereGeometry args={[0.075, 10, 10]} /><meshStandardMaterial color="#facc15" emissive="#eab308" emissiveIntensity={0.7} metalness={0.8} /></mesh>
        <mesh position={[0.08, -0.08, 0.04]}><sphereGeometry args={[0.075, 10, 10]} /><meshStandardMaterial color="#facc15" emissive="#eab308" emissiveIntensity={0.7} metalness={0.8} /></mesh>
      </group>
    )
  }
  if (charId === 'spongebob') {
    /* 海綿寶寶：金色鍋鏟（Golden Spatula） */
    return (
      <group position={[0, -0.24, 0.1]} rotation={[1.05, 0, 0]}>
        <mesh position={[0, 0.22, 0]}><cylinderGeometry args={[0.018, 0.018, 0.48, 8]} /><meshStandardMaterial color="#facc15" metalness={0.8} /></mesh>
        <mesh position={[0, 0.52, 0]}><boxGeometry args={[0.18, 0.18, 0.02]} /><meshStandardMaterial color="#fde047" metalness={0.85} roughness={0.2} /></mesh>
      </group>
    )
  }
  if (charId === 'tedlutz') {
    /* Subway Surfers 保安 Ted Lutz：強力警用手電筒 */
    return (
      <group position={[0, -0.24, 0.12]} rotation={[Math.PI / 2, 0, 0]}>
        <mesh><cylinderGeometry args={[0.048, 0.036, 0.34, 10]} /><meshStandardMaterial color="#18181b" metalness={0.6} /></mesh>
        <mesh position={[0, 0.18, 0]}><cylinderGeometry args={[0.052, 0.048, 0.04, 10]} /><meshBasicMaterial color="#fef08a" /></mesh>
      </group>
    )
  }
  if (charId === 'stsRegent') {
    /* Slay the Spire 2 儲君：星輝王者長劍 */
    return (
      <group position={[0, -0.25, 0.1]} rotation={[1.05, 0, 0]}>
        <mesh position={[0, 0.48, 0]}><boxGeometry args={[0.06, 0.88, 0.03]} /><meshStandardMaterial color="#fef08a" emissive="#fbbf24" emissiveIntensity={0.85} metalness={0.7} /></mesh>
        <mesh position={[0, 0.05, 0]}><octahedronGeometry args={[0.09, 0]} /><meshStandardMaterial color="#38bdf8" emissive="#0ea5e9" emissiveIntensity={0.9} /></mesh>
      </group>
    )
  }
  if (charId === 'donquixote') {
    /* Limbus Company Don Quixote：金色騎士長槍（Rocinante Lance） */
    return (
      <group position={[0, -0.25, 0.1]} rotation={[1.05, 0, 0]}>
        <mesh position={[0, 0.54, 0]}><coneGeometry args={[0.075, 1.18, 8]} /><meshStandardMaterial color="#fde047" emissive="#f59e0b" emissiveIntensity={0.5} metalness={0.75} /></mesh>
        <mesh position={[0, -0.02, 0]}><cylinderGeometry args={[0.09, 0.09, 0.06, 10]} /><meshStandardMaterial color="#dc2626" /></mesh>
      </group>
    )
  }
  if (charId === 'glimmer') {
    /* Well Dweller 微光：燃燒中的巨型 3D 火柴棒＋橘黃火光 */
    return (
      <group position={[0, -0.24, 0.1]} rotation={[1.05, 0, 0]}>
        <mesh position={[0, 0.34, 0]}><boxGeometry args={[0.05, 0.72, 0.05]} /><meshStandardMaterial color="#d6b48c" roughness={0.8} /></mesh>
        <mesh position={[0, 0.72, 0]}><sphereGeometry args={[0.075, 10, 10]} /><meshStandardMaterial color="#dc2626" emissive="#ea580c" emissiveIntensity={0.8} /></mesh>
        <mesh position={[0, 0.86, 0]}><coneGeometry args={[0.085, 0.22, 8]} /><meshBasicMaterial color="#fef08a" /></mesh>
      </group>
    )
  }
  if (charId === 'hibari') {
    /* 雲雀：單行本第 3 集封面黑白纏布忍具長槍（柄巻き長槍） */
    return (
      <group position={[0, -0.25, 0.09]} rotation={[1.02, 0, 0]}>
        <mesh position={[0, 0.34, 0]}><cylinderGeometry args={[0.024, 0.024, 1.32, 10]} /><meshStandardMaterial color="#18181b" roughness={0.45} /></mesh>
        <mesh position={[0, 0.14, 0]}><cylinderGeometry args={[0.03, 0.03, 0.36, 10]} /><meshStandardMaterial color="#f8fafc" roughness={0.7} /></mesh>
        {[-0.01, 0.08, 0.17, 0.26].map((wy, idx) => (
          <mesh key={idx} position={[0, wy, 0]} rotation={[0.35, 0, 0]}><torusGeometry args={[0.029, 0.008, 6, 12]} /><meshStandardMaterial color="#cbd5e1" /></mesh>
        ))}
        <mesh position={[0, 0.96, 0]}><cylinderGeometry args={[0.038, 0.032, 0.06, 10]} /><meshStandardMaterial color="#dc2626" metalness={0.4} /></mesh>
        <mesh position={[0, 1.15, 0]} scale={[1.15, 1, 0.42]}><coneGeometry args={[0.068, 0.36, 4]} /><meshStandardMaterial color="#e2e8f0" emissive="#f8fafc" emissiveIntensity={0.25} metalness={0.85} roughness={0.2} /></mesh>
      </group>
    )
  }
  return null
}
