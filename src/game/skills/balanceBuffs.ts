import { CHARACTERS } from '../characters'
import { getSkill } from './registry'

/**
 * 平衡補強：統計全角色的技能（傷害＋擊退，不含大招）後，墊底的一批角色小幅補強。
 * 補強方式：角色傷害倍率 +0.06，並把「非控場型」的技能 1 / 側 / 上 / 下特招與重擊的冷卻縮短 8%。
 * 已經另外手工大改過的角色（伊奇、Desscaras、瑠璃、雙城、諾娜）不在這裡處理。
 */
const WEAK = 'blinky angelo reimu jinhsi akira ladyfrog omnelle snake omnom miramira saki lumine kotone arisa seija viper frogger kaoruko umi chunli blackbomber tom youmu'.split(' ')
for (const id of WEAK) {
  const ch = CHARACTERS[id as keyof typeof CHARACTERS]
  if (!ch) continue
  ch.damageMult = +((ch.damageMult ?? 1) + 0.06).toFixed(2)
  for (const [k, sid] of Object.entries(ch.loadout)) {
    if (k === 'ult' || k === 'attack' || k === 'skill2') continue
    const d = getSkill(sid)
    if (d?.cooldownMs) d.cooldownMs = Math.round(d.cooldownMs * 0.92)
  }
}
