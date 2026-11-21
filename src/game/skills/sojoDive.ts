import { getSkill } from './registry'
import type { SkillContext } from '../types'

/**
 * Sojo 空中「下+特招」：叫來閃電跟著他一起往下劈，觸地爆炸，越高爆炸越大。
 * 通用的 `${id}.dive` 是在 groundDownSkills 之後才註冊的，所以這個覆寫必須放在它後面載入（見 skills/index.ts）。
 */
{
  // 空中下+特招：叫來閃電跟著 Sojo 一起往下劈，觸地爆炸——從越高的地方下來，爆炸範圍越大、傷害越高
  const dv = getSkill('sojo.dive')
  if (dv) {
    dv.name = '鳴（Mei）落雷俯衝（越高爆炸越大）'
    dv.cooldownMs = 2600
    const prevTick = dv.hooks?.onTick
    const prevStart = dv.hooks?.onStart
    dv.hooks = {
      ...dv.hooks,
      onStart(c: SkillContext) { prevStart?.(c); c.scratch.y0 = c.caster.pos[1]; c.scratch.boom = false },
      onTick(c: SkillContext) {
        prevTick?.(c)
        if (c.scratch.boom) return
        if (c.phase === 'active') {
          // 閃電跟著他一起往下劈：每 60ms 在他身上補一道（dir=2 表示不用先聚雲，直接顯示）
          c.scratch.bt = (c.scratch.bt ?? 0) - c.dt * 1000
          if (c.scratch.bt <= 0) { c.scratch.bt = 60; c.fx({ kind: 'summon', model: 'bolt', pos: [c.caster.pos[0], c.caster.pos[1] - 0.6, 0], color: '#facc15', ttl: 200, size: 1, dir: 2 }) }
        }
        if (c.phase === 'active' && c.isGrounded() && c.phaseMs > 60) {
          c.scratch.boom = true
          const h = Math.max(0, (c.scratch.y0 ?? c.caster.pos[1]) - c.caster.pos[1])
          const R = Math.min(7.5, 1.7 + h * 0.3) // 高度越高，爆炸範圍越大
          c.strike({ offset: [0, -0.3, 0], radius: R })
          c.fx({ kind: 'ring', pos: [c.caster.pos[0], c.caster.pos[1] - 0.4, 0], color: '#facc15', ttl: 520, radius: R, plane: 'vertical' })
          c.fx({ kind: 'ring', pos: [c.caster.pos[0], c.caster.pos[1] - 0.45, 0], color: '#ffffff', ttl: 400, radius: R * 0.65 })
          c.fx({ kind: 'burst', pos: [c.caster.pos[0], c.caster.pos[1] - 0.4, 0], color: '#fde047', ttl: 560, count: 16 + Math.round(R * 6), speed: 6 + R, size: 0.2 })
          c.fx({ kind: 'pillar', pos: [c.caster.pos[0], c.caster.pos[1] - 0.5, 0], color: '#fef9c3', ttl: 360, radius: Math.min(2, R * 0.4) })
          c.shake(0.4 + R * 0.12)
        }
      },
    }
  }
}
