import { getSkill } from './registry'
import { riding } from '../tortleBridge'

/**
 * 弱勢角色補強（新招式）：給偏弱的角色一個符合原作形象的新機制——「自動追蹤」。
 *  · 博麗靈夢：靈符會追著敵人跑（東方 Project 的「誘導靈符」就是靈夢的招牌）。
 *  · 紅幽靈 Blinky：Pac-Man 裡最會追人的鬼——幽靈彈會死纏著目標。
 *  · 多鄰國貓頭鷹 Duo：追著你不放的推播通知。
 *  · 今汐：歲主之龍息會追蹤。
 *  · 魂魄妖夢：半靈追擊劍氣。
 * 追蹤型投射物只會「轉向」不會加速，所以閃躲、跳開仍然有效；威力保持原本數值，主要補的是命中率。
 */
const HOMING: Record<string, number> = {
  'reimu.s1': 3.2,
  'blinky.s1': 4.2,
  'duo.s1': 2.0,
  'jinhsi.s1': 2.2,
  'youmu.s1': 2.0,
}
for (const [id, rate] of Object.entries(HOMING)) {
  const d = getSkill(id)
  if (d) d.homing = rate
}

/**
 * 多鄰國貓頭鷹 Duo：每次「每日提醒」都會隨機用一種語言攻擊——頭上飄出該語言的招呼語，並附帶不同效果：
 *  西班牙語（Spanish or Vanish！）快速追加彈／法語 三連扇形／日語 追蹤彈／韓語 大顆貫穿彈／德語 重型爆裂彈／義大利語 三發拋物彈。
 */
import type { SkillContext } from '../types'
{
  const d = getSkill('duo.s1')
  if (d) {
    d.name = '「每日提醒」多國語言通知炸彈（隨機語言）'
    const prev = d.hooks?.onActive
    const LANGS = [
      { text: '¡Hola!', color: '#ef4444', kind: 'es' },
      { text: 'Bonjour!', color: '#3b82f6', kind: 'fr' },
      { text: 'こんにちは', color: '#f472b6', kind: 'ja' },
      { text: '안녕하세요', color: '#a855f7', kind: 'ko' },
      { text: 'Hallo!', color: '#facc15', kind: 'de' },
      { text: 'Ciao!', color: '#22c55e', kind: 'it' },
    ] as const
    d.hooks = {
      ...d.hooks,
      onActive(c: SkillContext) {
        prev?.(c)
        const L = LANGS[Math.floor(Math.random() * LANGS.length)]
        const o: [number, number, number] = [c.caster.pos[0] + c.forward[0] * 0.8, c.caster.pos[1] + 0.9, 0]
        c.fx({ kind: 'text', pos: [c.caster.pos[0], c.caster.pos[1] + 2.2, 0], color: L.color, ttl: 1000, size: 1, text: L.text })
        c.fx({ kind: 'ring', pos: o, color: L.color, ttl: 280, radius: 1.2, plane: 'vertical' })
        const f = c.forward[0]
        if (L.kind === 'es') c.spawnProjectile({ pos: o, vel: [f * 30, 0, 0], radius: 0.4, ttlMs: 900, color: L.color })
        else if (L.kind === 'fr') for (const a of [-0.22, 0.22]) c.spawnProjectile({ pos: o, vel: [f * 17 * Math.cos(a), 17 * Math.sin(a), 0], radius: 0.4, ttlMs: 900, color: L.color })
        else if (L.kind === 'ja') c.spawnProjectile({ pos: o, vel: [f * 12, 3, 0], radius: 0.42, ttlMs: 1800, color: L.color, homing: 6, maxRange: 22 })
        else if (L.kind === 'ko') c.spawnProjectile({ pos: o, vel: [f * 13, 0, 0], radius: 0.95, ttlMs: 1100, color: L.color, pierce: true })
        else if (L.kind === 'de') c.spawnProjectile({ pos: o, vel: [f * 14, 3, 0], radius: 0.6, ttlMs: 1200, color: L.color, explodeRadius: 3.2, gravity: -6 })
        else for (const vy of [7, 4, 1]) c.spawnProjectile({ pos: o, vel: [f * 13, vy, 0], radius: 0.4, ttlMs: 1300, color: L.color, gravity: -14 })
      },
    }
  }
}

/**
 * 今汐：技能 2 改成「騎龍作戰」（和 Doh 的招式拉開差異）——召喚歲主之龍，騎在龍背上戰鬥 7 秒：
 * 移速 ×1.35、傷害 ×1.25、攻擊範圍 ×1.2，並且龍頭會自己撞傷前方的敵人（每 0.38 秒一次）。冷卻 13 秒。
 */
{
  const d = getSkill('jinhsi.s2')
  if (d) {
    d.name = '歲主「角」騎龍作戰（騎在龍上 7 秒）'
    d.cooldownMs = 13000
    delete (d as any).hitbox
    delete (d as any).projectile
    d.hooks = {
      onActive(c: SkillContext) {
        riding[c.caster.id] = 7000
        c.fx({ kind: 'ring', pos: [...c.caster.pos], color: '#fde047', ttl: 500, radius: 3, plane: 'vertical' })
        c.fx({ kind: 'burst', pos: [...c.caster.pos], color: '#fef9c3', ttl: 500, count: 26, speed: 8, size: 0.2 })
        c.shake(0.4)
      },
    }
  }
}
