import { CHARACTERS, CHARACTER_IDS } from '../characters'
import { getSkill } from './registry'

/**
 * 蓄力特招（原技能2，原地長按特招發動）與左右特招（移動型）統一正規化：
 * 1. 「蓄力特招」可由任何擁有 skill2 的角色在原地長按特招（>= 0.45 秒）發動。
 *    - 若角色原本的通常特招（skill1）可蓄力、而 skill2 不可蓄力 → 互換，讓單按特招為非蓄力技、長按特招為蓄力特招。
 *    - 若角色的下特招（skill1:down）可蓄力、而 skill2 不可蓄力 → 互換，讓蓄力技進蓄力特招、原 skill2 改至下＋特招。
 *    - 其餘角色的 skill2 維持保留，全部統一歸為「蓄力特招（原地長按特招）」。
 * 2. 確保所有角色的左右＋特招（skill1:side）皆具備實際位移／突進效果。
 */
const STATIONARY_SIDE_IDS = new Set([
  'reimu.yinyangOrb',
  'bomber.kickBomb',
  'frogger.highwayTruck',
  'deku.side',
  'raloud.side',
])

for (const id of CHARACTER_IDS) {
  const lo = CHARACTERS[id].loadout
  const s1Id = lo.skill1
  const s2Id = lo.skill2
  const downId = lo['skill1:down']
  const s1 = s1Id ? getSkill(s1Id) : undefined
  const s2 = s2Id ? getSkill(s2Id) : undefined
  const down = downId ? getSkill(downId) : undefined

  if (id !== 'miramira' && s2 && !s2.charge) {
    if (s1?.charge && !s1.charge.hidden && s1Id && s2Id) {
      // 互換：單按特招＝原非蓄力招，長按特招（蓄力特招）＝原蓄力招
      lo.skill1 = s2Id
      lo.skill2 = s1Id
    } else if (down?.charge && !down.charge.hidden && downId && s2Id) {
      // 互換：下＋特招＝原非蓄力招，長按特招（蓄力特招）＝原蓄力招
      lo['skill1:down'] = s2Id
      lo.skill2 = downId
    }
  }

  // 確保左右特招都是移動型技能
  const sideId = lo['skill1:side']
  const side = sideId ? getSkill(sideId) : undefined
  if (side && STATIONARY_SIDE_IDS.has(side.id)) {
    const prevActive = side.hooks?.onActive
    side.hooks = {
      ...side.hooks,
      onActive(c) {
        c.setLocalVelocity(0, 2.2, 16)
        c.fx({ kind: 'ring', pos: [...c.caster.pos], color: CHARACTERS[id].color, ttl: 240, radius: 1.2, plane: 'vertical' })
        prevActive?.(c)
      },
    }
  }
}
