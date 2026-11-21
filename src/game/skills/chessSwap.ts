import { CHARACTERS } from '../characters'
import { getSkill } from './registry'

/**
 * 西洋棋／象棋／麻將／千束／瀧奈：下＋特招＝換子（換牌、換彈種），原本各棋子（牌型）自己的下招改放到技能 2。
 * 招式本身的 id 不變（`${角色}.s2`＝換子、`${角色}.down`＝下招），只是對調按鍵。
 */
for (const cid of ['chess', 'xiangqi', 'mahjong', 'chisato', 'takina'] as const) {
  const lo = CHARACTERS[cid]?.loadout as Record<string, string> | undefined
  if (!lo || !getSkill(`${cid}.s2`) || !getSkill(`${cid}.down`)) continue
  lo['skill1:down'] = `${cid}.s2`
  lo['skill2'] = `${cid}.down`
}
