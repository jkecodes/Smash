import './animeGachaSkills'
import { getSkill } from './registry'
import { build, type Spec } from './chessSkills'
import type { SkillContext } from '../types'

/**
 * 《勝利女神：妮姬》（NIKKE）追加角色專屬招式：
 *  · NEON 尼恩（反擊部隊・火力狂人＋笨蛋間諜）：5 連扇形霰彈、後座力躍升、全爆裂火砲與「火力至上！」彈幕轟炸。
 *  · SYUEN 舒恩（米西利斯執行長・雌小鬼CEO）：消音鳥驚慌亂射、逃命衝刺、失控電場、軌道雷射與「救命啊墨提斯！！」。
 */
function set(id: string, color: string, spec: Spec) {
  const base = getSkill(id)
  if (!base) return
  Object.assign(base, build(id, base, color, spec))
}

const at = (c: SkillContext, y: number, fwd: number): [number, number, number] => {
  const w = c.toWorld([0, y, fwd])
  return [c.caster.pos[0] + w[0], c.caster.pos[1] + w[1], 0]
}

// ---------------------------------------------------------------- NEON 尼恩（火力、火力、火力！）
set('neon.s1', '#fb923c', {
  k: 'shots',
  name: '尼恩特製彈（5連扇形散彈）',
  angles: [-14, -7, 0, 7, 14],
  speed: 23,
  radius: 0.36,
  dmg: 4.4,
  kb: 9.5,
  ttl: 580,
  range: 10.5,
  cd: 1150,
})
set('neon.side', '#38bdf8', {
  k: 'rush',
  name: '火力推進衝鋒（反作用力突擊）',
  speed: 24,
  ms: 360,
  dmg: 11.5,
  radius: 1.3,
  kb: 12.5,
  cd: 1400,
})
set('neon.up', '#38bdf8', {
  k: 'custom',
  name: '霰彈後座力跳躍（火力升空）',
  cd: 1450,
  startup: 85,
  active: 340,
  recovery: 250,
  dmg: 10.5,
  kb: 13,
  radius: 1.35,
  hitbox: true,
  hooks: {
    onActive(c: SkillContext) {
      c.setLocalVelocity(0, 19.5, 4.5)
      for (const deg of [-110, -90, -70]) {
        const rad = (deg * Math.PI) / 180
        c.spawnProjectile({
          pos: at(c, -0.25, 0.2),
          vel: [c.forward[0] * Math.cos(rad) * 18, Math.sin(rad) * 18, 0],
          radius: 0.38,
          ttlMs: 500,
          color: '#fb923c',
          explodeRadius: 1.5,
          maxRange: 8,
        })
      }
      c.fx({ kind: 'burst', pos: [...c.caster.pos], color: '#fb923c', ttl: 300, count: 14, speed: 6, size: 0.15 })
      c.shake(0.25)
    },
  },
})
set('neon.down', '#fb923c', {
  k: 'field',
  name: '間諜閃光爆裂雷（火力陷阱）',
  radius: 3.0,
  ms: 2600,
  slow: 0.42,
  dps: 7.5,
  dmg: 11,
  kb: 12,
  cd: 1800,
})
set('neon.s2', '#f97316', {
  k: 'custom',
  name: '火力萬歲！（全爆裂重砲齊射）',
  cd: 2400,
  startup: 160,
  active: 140,
  recovery: 260,
  dmg: 14,
  kb: 15,
  radius: 1.4,
  hooks: {
    onActive(c: SkillContext) {
      c.fx({ kind: 'text', pos: [c.caster.pos[0], c.caster.pos[1] + 1.4, 0], color: '#fb923c', ttl: 800, text: '火力萬歲！' })
      for (const dy of [-0.15, 0.35, 0.85]) {
        c.spawnProjectile({
          pos: at(c, dy, 0.9),
          vel: [c.forward[0] * 25, (dy - 0.35) * 3.5, 0],
          radius: 0.56,
          ttlMs: 950,
          pierce: true,
          color: dy === 0.35 ? '#fde047' : '#fb923c',
          explodeRadius: 2.2,
          maxRange: 17,
        })
      }
      c.fx({ kind: 'ring', pos: at(c, 0.35, 0.9), color: '#fb923c', ttl: 340, radius: 2.0, plane: 'vertical' })
      c.shake(0.38)
    },
  },
})
{
  const u = getSkill('neon.ult')
  if (u) {
    Object.assign(u, {
      name: '火力至上！（FIREPOWER MAX 終極齊射！）',
      ultStyle: 'barrage',
      startupMs: 380,
      activeMs: 2200,
      recoveryMs: 360,
      damage: 8.5,
      knockback: { dir: [0, 0.35, 1], base: 14, scaling: 15, hitstunMs: 320 },
      hooks: {
        onStart(c: SkillContext) {
          c.scratch.t = 0
          c.fx({ kind: 'text', pos: [c.caster.pos[0], c.caster.pos[1] + 1.5, 0], color: '#fb923c', ttl: 1000, text: '火力！火力！火力至上！' })
        },
        onTick(c: SkillContext) {
          if (c.phase !== 'active') return
          c.setLocalVelocity(0, null, 0)
          c.scratch.t = (c.scratch.t ?? 0) - c.dt * 1000
          if (c.scratch.t > 0) return
          c.scratch.t = 140
          const degs = [-16, -6, 4, 14]
          for (const deg of degs) {
            const rad = (deg * Math.PI) / 180
            c.spawnProjectile({
              pos: at(c, 0.35, 1.0),
              vel: [c.forward[0] * Math.cos(rad) * 28, Math.sin(rad) * 28 + (Math.random() - 0.5) * 2, 0],
              radius: 0.48,
              ttlMs: 950,
              color: Math.random() < 0.5 ? '#fb923c' : '#38bdf8',
              explodeRadius: 2.2,
              maxRange: 20,
            })
          }
          c.fx({ kind: 'burst', pos: at(c, 0.35, 1.0), color: '#fde047', ttl: 240, count: 10, speed: 6, size: 0.14 })
          c.shake(0.28)
        },
      },
    } as Partial<typeof u>)
  }
}

// ---------------------------------------------------------------- SYUEN 舒恩（雌小鬼 CEO／墨提斯救場！）
const SYUEN_RANT = ['嗶——！', '氣死本小姐了！', '雜魚指揮官！'] as const
set('syuen.s1', '#e879f9', {
  k: 'custom',
  name: '驚慌亂射（消音鳥連彈！）',
  cd: 1100,
  startup: 95,
  active: 140,
  recovery: 220,
  dmg: 5.5,
  kb: 8.5,
  hooks: {
    onActive(c: SkillContext) {
      if (Math.random() < 0.45) {
        const line = SYUEN_RANT[Math.floor(Math.random() * SYUEN_RANT.length)]
        c.fx({ kind: 'text', pos: [c.caster.pos[0], c.caster.pos[1] + 1.35, 0], color: '#f0abfc', ttl: 700, text: line })
      }
      for (const deg of [-10, 2, 14]) {
        const rad = ((deg + (Math.random() - 0.5) * 6) * Math.PI) / 180
        c.spawnProjectile({
          pos: at(c, 0.35, 0.85),
          vel: [c.forward[0] * Math.cos(rad) * 24, Math.sin(rad) * 24, 0],
          radius: 0.34,
          ttlMs: 800,
          color: deg === 2 ? '#22d3ee' : '#e879f9',
          maxRange: 14,
        })
      }
      c.fx({ kind: 'ring', pos: at(c, 0.35, 0.85), color: '#e879f9', ttl: 240, radius: 1.1, plane: 'vertical' })
    },
  },
})
set('syuen.side', '#c084fc', {
  k: 'rush',
  name: '裝甲電梯緊急暴衝（逃命衝刺）',
  speed: 25,
  ms: 340,
  dmg: 10.5,
  radius: 1.25,
  kb: 12,
  cd: 1300,
})
set('syuen.up', '#22d3ee', {
  k: 'leap',
  name: '米西利斯無人機急拉升空',
  vx: 3.5,
  vy: 19.5,
  dmg: 9.5,
  radius: 1.35,
  kb: 12,
  cd: 1400,
})
set('syuen.down', '#22d3ee', {
  k: 'field',
  name: '企業權威封鎖區（實驗失控力場）',
  radius: 3.1,
  ms: 2800,
  slow: 0.45,
  dps: 7,
  dmg: 10.5,
  kb: 11.5,
  cd: 1850,
})
set('syuen.s2', '#22d3ee', {
  k: 'custom',
  name: '總裁緊急呼叫（米西利斯軌道雷射）',
  cd: 2500,
  startup: 170,
  active: 140,
  recovery: 260,
  dmg: 13.5,
  kb: 14.5,
  hooks: {
    onActive(c: SkillContext) {
      c.fx({ kind: 'text', pos: [c.caster.pos[0], c.caster.pos[1] + 1.4, 0], color: '#22d3ee', ttl: 800, text: '米西利斯權限啟動！' })
      c.spawnProjectile({
        pos: at(c, 0.35, 0.9),
        vel: [c.forward[0] * 30, 0, 0],
        radius: 0.65,
        ttlMs: 900,
        pierce: true,
        color: '#22d3ee',
        maxRange: 20,
      })
      c.fx({ kind: 'beam', pos: at(c, 0.35, 0.9), yaw: Math.atan2(c.forward[0], c.forward[2]), length: 18, radius: 0.55, color: '#a855f7', ttl: 300 })
      c.shake(0.32)
    },
  },
})
{
  const u = getSkill('syuen.ult')
  if (u) {
    Object.assign(u, {
      name: '救命啊墨提斯！！（Doro 化墨提斯突擊！）',
      ultStyle: 'barrage',
      startupMs: 400,
      activeMs: 2400,
      recoveryMs: 380,
      damage: 8,
      knockback: { dir: [0, 0.45, 1], base: 14.5, scaling: 15, hitstunMs: 320 },
      hooks: {
        onStart(c: SkillContext) {
          c.scratch.t = 0
          c.fx({ kind: 'text', pos: [c.caster.pos[0], c.caster.pos[1] + 1.5, 0], color: '#e879f9', ttl: 1100, text: '救命啊！！拉普拉斯快來救我！！' })
        },
        onTick(c: SkillContext) {
          if (c.phase !== 'active') return
          c.setLocalVelocity(0, null, 0)
          c.scratch.t = (c.scratch.t ?? 0) - c.dt * 1000
          if (c.scratch.t > 0) return
          c.scratch.t = 160
          const side = Math.random() < 0.5 ? -1 : 1
          const rx = c.caster.pos[0] + (Math.random() - 0.5) * 14
          // 墨提斯三人組應援色：拉普拉斯(青)、麥斯威爾(紫)、德雷克(紅)
          const matisColors = ['#22d3ee', '#c084fc', '#ef4444']
          const col = matisColors[Math.floor(Math.random() * matisColors.length)]
          c.spawnProjectile({
            pos: [c.caster.pos[0] - side * 9, c.caster.pos[1] + 1.0 + Math.random() * 2.5, 0],
            vel: [side * 27, (Math.random() - 0.5) * 3, 0],
            radius: 0.62,
            ttlMs: 950,
            pierce: true,
            color: col,
            explodeRadius: 2.3,
            maxRange: 22,
          })
          c.spawnProjectile({
            pos: [rx, c.caster.pos[1] + 9, 0],
            vel: [(Math.random() - 0.5) * 3, -19, 0],
            radius: 0.55,
            ttlMs: 1000,
            color: col,
            explodeRadius: 2.2,
            maxRange: 16,
          })
          if (Math.random() < 0.35) {
            c.fx({ kind: 'text', pos: [rx, c.caster.pos[1] + 3.2, 0], color: col, ttl: 700, text: 'HERO!!' })
          }
          c.shake(0.25)
        },
      },
    } as Partial<typeof u>)
  }
}
