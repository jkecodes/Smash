import { chessForm, counters, denjin, guardianWeapon, marchPath, nishiki, raidenBlade, raidenEye, raidenZap, riding, samWings, spirit, tetoPear } from './tortleBridge'
import { zouLast } from './skills/hakuriSkills'
import { resetMechanics } from './mechanics'
import { clearFeathers } from './skills/animeGachaSkills'
import { clearClassmateUltAssists } from './classmateUltEffect'
import { resetProjHeat } from './projHeat'
import { useGameStore } from './store'
import { ALL_FIGHTER_IDS } from './types'

/** 比賽結束、進結算畫面時：把變身／持刀／覺醒等「外觀形態」全部還原成角色最初的樣子（頒獎台上的 3D 模型會讀這些狀態） */
export function resetFormsForResult() {
  for (const rec of [chessForm, counters, denjin, guardianWeapon, marchPath, nishiki, raidenBlade, raidenEye, raidenZap, riding, samWings, spirit, tetoPear] as Record<string, unknown>[]) {
    for (const k of Object.keys(rec)) delete rec[k]
  }
  for (const k of Object.keys(zouLast)) delete zouLast[k]
  resetMechanics()
  resetProjHeat() // 清除彈幕過熱閃紅計時器，避免帶到結算頒獎台
  clearFeathers() // 座村的黑羽標記也一併清掉
  clearClassmateUltAssists()
  // 比賽結束的那一瞬間，有人可能正被打中（閃白、受擊後仰顫抖、無敵閃爍、異常狀態）：結算畫面上一律還原成正常站姿
  const fs = useGameStore.getState().fighters
  for (const id of ALL_FIGHTER_IDS) {
    const f = fs[id]
    if (!f) continue
    f.flashMs = 0
    f.invulnMs = 0
    f.hitstunMs = 0
    f.statusKind = null
    f.statusMs = 0
    f.elementAura = null
    f.elementAuraMs = 0
    f.elementReactCdMs = 0
    f.revivalMs = 0
    f.jadeShieldHp = 0
    f.jadeShieldMs = 0
    f.skill = null
    f.fsm = 'IDLE'
    f.stateMs = 0
    f.vel = [0, 0, 0]
  }
}
