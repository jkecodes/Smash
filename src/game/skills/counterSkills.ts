import './retroSkills'
import './animeGachaSkills'
import { runtime } from '../runtime'
import { getSkill } from './registry'
import { build, type Spec } from './chessSkills'
import { counters } from '../tortleBridge'
import { counterAndWitchTime } from '../combat/CounterAndWitchTimeController'
import type { SkillContext, SkillDef } from '../types'

/**
 * 反擊技能：部分角色的下＋特招改成「反擊姿勢」——站姿期間被打中就免傷，並立刻對攻擊者反擊（sim.applyHit 判定）。
 * 沒被打中就白白消耗冷卻，所以是高風險高報酬的招式。
 * 連續使用會觸發視窗衰減懲罰；艾蓮與正邪成功時額外觸發「視界慢動作（Witch Time）」局部緩速！
 */
const STANCE_MS = 800
const WITCH_TIME_CHARS = new Set(['ellen', 'seija'])
interface C { name: string; label: string; color: string; dmg: number; kb: number; tp: boolean }
const CS: Record<string, C> = {
  yugi: { name: '陷阱發動！聖防護罩 -反射鏡力-（反擊）', label: '反射鏡力！', color: '#a855f7', dmg: 18, kb: 19, tp: false },
  miyabi: { name: '招架支援：花筏／花辭（招架後瞬移烈霜斬）', label: '花筏・花辭！', color: '#38bdf8', dmg: 19, kb: 19, tp: true },
  youmu: { name: '人鬼・居合一閃（見切反擊）', label: '一閃！', color: '#86efac', dmg: 18, kb: 19, tp: true },
  ellen: { name: '極限閃避・冰刃反擊', label: '極限閃避！', color: '#7dd3fc', dmg: 17, kb: 18, tp: true },
  seija: { name: '逆符・反轉！（把攻擊翻回去）', label: '逆轉！', color: '#f43f5e', dmg: 16, kb: 19, tp: false },
  rover: { name: '共鳴・變奏反擊', label: '變奏反擊！', color: '#a78bfa', dmg: 18, kb: 19, tp: true },
  isshin: { name: '見切・彈刀反擊（招架反殺）', label: '見切反擊！', color: '#fde047', dmg: 20, kb: 20, tp: true },
}
export const COUNTER_CHARS = Object.keys(CS)

for (const [cid, c] of Object.entries(CS)) {
  const base = getSkill(`${cid}.down`)
  if (!base) continue
  const def: SkillDef = {
    ...base, id: `${cid}.counter`, name: c.label, hitbox: undefined, hooks: undefined, charge: undefined, projectile: undefined, chain: undefined, applyStatus: undefined,
    damage: c.dmg, knockback: { dir: [0, 0.45, 1], base: c.kb, scaling: c.kb, hitstunMs: 460 },
  }
  const spec: Spec = {
    k: 'custom', name: c.name, cd: 3200, startup: 60, active: STANCE_MS, recovery: 320, dmg: 0, kb: 0,
    hooks: {
      onStart(k: SkillContext) {
        k.fx({ kind: 'ring', pos: [k.caster.pos[0], k.caster.pos[1] + 0.5, 0], color: c.color, ttl: 360, radius: 1.8, plane: 'vertical' })
      },
      onActive(k: SkillContext) {
        const effFrames = counterAndWitchTime.startCounterStance(k.caster.id, 22, 1.25, c.dmg, WITCH_TIME_CHARS.has(cid))
        const effMs = Math.min(STANCE_MS, Math.round(effFrames * (1000 / 60)))
        counters[k.caster.id] = { until: runtime.gameMs + effMs, def, color: c.color, teleport: c.tp, label: c.label }
        k.fx({ kind: 'ring', pos: [k.caster.pos[0], k.caster.pos[1] + 0.5, 0], color: c.color, ttl: effMs, radius: 1.3, plane: 'vertical' })
      },
      onTick(k: SkillContext) {
        if (k.phase !== 'active') return
        k.setLocalVelocity(0, null, 0)
        if (!k.scratch.p || k.phaseMs - (k.scratch.p as number) > 160) { k.scratch.p = k.phaseMs; k.fx({ kind: 'burst', pos: [k.caster.pos[0], k.caster.pos[1] + 0.5, 0], color: c.color, ttl: 260, count: 3, speed: 2, size: 0.1 }) }
      },
      onEnd(k: SkillContext) {
        delete counters[k.caster.id]
        counterAndWitchTime.endStance(k.caster.id)
      },
    },
  }
  Object.assign(base, build(`${cid}.down`, base, c.color, spec))
}
