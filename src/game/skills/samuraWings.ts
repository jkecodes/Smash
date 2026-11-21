import { getSkill } from './registry'
import { build } from './chessSkills'
import { samWings } from '../tortleBridge'
import type { SkillContext } from '../types'

/**
 * 飛宗「鴉」黑羽翔空（座村的上＋特招；伯理拿飛宗時也一樣）：
 * 暫時長出烏鴉翅膀往上飛，之後翅膀留著、緩降（不會快速墜落）直到落地。緩降與翅膀顯示在 sim／World 依 samWings 處理。
 */
const base = getSkill('samura.up')
if (base) {
  Object.assign(base, build('samura.up', base, '#1e293b', {
    k: 'custom', name: '「鴉」黑羽翔空（長出翅膀飛起・緩降至落地）', cd: 2600, startup: 110, active: 460, recovery: 260, dmg: 8, kb: 10, radius: 1.5, hitbox: true,
    hooks: {
      onStart(c: SkillContext) {
        c.fx({ kind: 'text', pos: [c.caster.pos[0], c.caster.pos[1] + 1.6, 0], color: '#cbd5e1', ttl: 1100, text: '「鴉」黑羽翔空' })
        c.fx({ kind: 'burst', pos: [c.caster.pos[0], c.caster.pos[1], 0], color: '#1e293b', ttl: 500, count: 22, speed: 6, size: 0.14 })
      },
      onActive(c: SkillContext) {
        c.caster.jumpsLeft = 5 // 長翅膀：空中再多 5 次跳躍
        samWings[c.caster.id] = 9000 // 翅膀留著，直到落地（最多 9 秒）
        c.setLocalVelocity(0, 18, 1.2)
        c.fx({ kind: 'ring', pos: [c.caster.pos[0], c.caster.pos[1], 0], color: '#475569', ttl: 450, radius: 2 })
      },
    },
  }))
}
