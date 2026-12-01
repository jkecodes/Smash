import './animeGachaSkills'
import { getSkill } from './registry'
import { build, type Spec } from './chessSkills'
import type { SkillContext } from '../types'

/**
 * 《原神》（Genshin Impact）追加角色專屬招式 ＋ 經典炸彈角色定時炸彈（Timed Bomb）升級：
 *  · KLEE 可莉（西風騎士團火花騎士・逃跑的太陽）：三連彈跳「蹦蹦炸彈」、定時分裂詭雷、火花四葉草重擊光束與「轟轟火花！」
 *  · ZHONGLI 鍾離（往生堂客卿・岩王帝君摩拉克斯）：地心・岩脊共鳴柱、貫虹之槊踢槍突進、玉璋護盾霸體反震與「天星（天動萬象・石化巨隕）」！
 *  · 定時炸彈升級：炸彈人（Bomberman）、黑炸彈人（Black Bomber）、綠豬（Pig）的炸彈落地後會彈跳停駐並倒數引爆！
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

// ---------------------------------------------------------------- KLEE 可莉（火花騎士・定時蹦蹦炸彈！）
set('klee.s1', '#ef4444', {
  k: 'custom',
  name: '蹦蹦炸彈（彈跳＋定時分裂詭雷）',
  cd: 1350,
  startup: 110,
  active: 140,
  recovery: 240,
  dmg: 11.5,
  kb: 13.5,
  hooks: {
    onActive(c: SkillContext) {
      c.fx({ kind: 'text', pos: [c.caster.pos[0], c.caster.pos[1] + 1.35, 0], color: '#fde047', ttl: 750, text: '蹦蹦炸彈！' })
      // 主蹦蹦炸彈：沿地面彈跳前進並定時引爆
      c.spawnProjectile({
        pos: at(c, 0.25, 0.75),
        vel: [c.forward[0] * 11.5, 7.5, 0],
        radius: 0.56,
        ttlMs: 1850,
        color: '#ef4444',
        gravity: -20,
        explodeRadius: 2.6,
        maxRange: 26,
        timedBomb: true,
      })
      // 伴隨兩顆小型定時詭雷（落地後停在場上倒數引爆）
      for (const [vx, vy, ttl] of [[7.2, 5.2, 2350], [14.2, 6.4, 2650]] as const) {
        c.spawnProjectile({
          pos: at(c, 0.2, 0.65),
          vel: [c.forward[0] * vx, vy, 0],
          radius: 0.34,
          ttlMs: ttl,
          color: '#fb923c',
          gravity: -22,
          explodeRadius: 1.85,
          maxRange: 24,
          timedBomb: true,
          dmgMult: 0.65,
          kbMult: 0.75,
        })
      }
      c.fx({ kind: 'burst', pos: at(c, 0.25, 0.8), color: '#fde047', ttl: 260, count: 12, speed: 6, size: 0.14 })
    },
  },
})

set('klee.side', '#fb923c', {
  k: 'custom',
  name: '嘟嘟可飛撲衝撞（火花連爆突進）',
  cd: 1400,
  startup: 85,
  active: 340,
  recovery: 220,
  dmg: 11,
  kb: 12.5,
  radius: 1.25,
  hitbox: true,
  hooks: {
    onStart(c: SkillContext) {
      c.scratch.t = 0
    },
    onTick(c: SkillContext) {
      if (c.phase !== 'active') return
      c.setLocalVelocity(0, null, 20.5)
      c.scratch.t = (c.scratch.t ?? 0) - c.dt * 1000
      if (c.scratch.t <= 0) {
        c.scratch.t = 110
        c.fx({ kind: 'ring', pos: [...c.caster.pos], color: '#fde047', ttl: 220, radius: 1.2, plane: 'vertical' })
        // 身後留下一顆短引信定時小詭雷
        c.spawnProjectile({
          pos: [c.caster.pos[0] - c.forward[0] * 0.5, c.caster.pos[1] + 0.1, 0],
          vel: [-c.forward[0] * 2.5, 3.2, 0],
          radius: 0.32,
          ttlMs: 1150,
          color: '#ef4444',
          gravity: -22,
          explodeRadius: 1.65,
          maxRange: 14,
          timedBomb: true,
          dmgMult: 0.55,
          kbMult: 0.65,
        })
      }
    },
  },
})

set('klee.up', '#ef4444', {
  k: 'custom',
  name: '爆裂火花火箭跳（四葉草爆風升空）',
  cd: 1400,
  startup: 70,
  active: 340,
  recovery: 230,
  dmg: 11,
  kb: 13.5,
  radius: 1.4,
  hitbox: true,
  hooks: {
    onActive(c: SkillContext) {
      c.setLocalVelocity(0, 19.5, 4.2)
      c.fx({ kind: 'ring', pos: [c.caster.pos[0], c.caster.pos[1] - 0.35, 0], color: '#fde047', ttl: 340, radius: 2.2 })
      c.fx({ kind: 'burst', pos: [c.caster.pos[0], c.caster.pos[1] - 0.35, 0], color: '#ef4444', ttl: 340, count: 16, speed: 7, size: 0.16 })
      // 往腳下丟出一顆定時炸彈封鎖追擊
      c.spawnProjectile({
        pos: [c.caster.pos[0], c.caster.pos[1] - 0.3, 0],
        vel: [0, -6, 0],
        radius: 0.42,
        ttlMs: 1350,
        color: '#ef4444',
        gravity: -20,
        explodeRadius: 2.1,
        maxRange: 18,
        timedBomb: true,
        dmgMult: 0.75,
      })
      c.shake(0.26)
    },
  },
})

set('klee.down', '#fb923c', {
  k: 'custom',
  name: '定時詭雷地雷陣（三連定時炸彈）',
  cd: 1750,
  startup: 100,
  active: 140,
  recovery: 230,
  dmg: 10.5,
  kb: 12.5,
  hooks: {
    onActive(c: SkillContext) {
      c.fx({ kind: 'text', pos: [c.caster.pos[0], c.caster.pos[1] + 1.3, 0], color: '#fb923c', ttl: 700, text: '嘿咻～藏好囉！' })
      for (const [vx, vy, ttl] of [[-4.5, 5.5, 2200], [2.5, 6.2, 2450], [8.5, 5.8, 2700]] as const) {
        c.spawnProjectile({
          pos: [c.caster.pos[0], c.caster.pos[1] + 0.3, 0],
          vel: [c.forward[0] * vx, vy, 0],
          radius: 0.38,
          ttlMs: ttl,
          color: '#ef4444',
          gravity: -22,
          explodeRadius: 2.0,
          maxRange: 22,
          timedBomb: true,
        })
      }
      c.fx({ kind: 'ring', pos: [...c.caster.pos], color: '#fb923c', ttl: 260, radius: 1.6 })
    },
  },
})

set('klee.s2', '#fde047', {
  k: 'custom',
  name: '重擊・火花四葉草轟擊光束',
  cd: 2200,
  startup: 150,
  active: 160,
  recovery: 250,
  dmg: 14.5,
  kb: 16,
  hooks: {
    onActive(c: SkillContext) {
      const targetPos = at(c, 0.2, 2.6)
      const skyPos: [number, number, number] = [targetPos[0] - c.forward[0] * 0.6, targetPos[1] + 3.2, 0]
      c.fx({ kind: 'ring', pos: skyPos, color: '#fde047', ttl: 360, radius: 1.6 })
      c.fx({ kind: 'beam', pos: skyPos, yaw: Math.atan2(c.forward[0], c.forward[2]), tilt: -1.15, length: 4.2, radius: 0.55, color: '#fde047', ttl: 280 })
      c.fx({ kind: 'ring', pos: targetPos, color: '#ef4444', ttl: 380, radius: 2.5 })
      c.fx({ kind: 'burst', pos: targetPos, color: '#fde047', ttl: 380, count: 20, speed: 8, size: 0.18 })
      c.spawnProjectile({
        pos: targetPos,
        vel: [c.forward[0] * 2, -2, 0],
        radius: 1.4,
        ttlMs: 120,
        pierce: true,
        color: '#fde047',
        explodeRadius: 2.6,
        maxRange: 4,
      })
      c.shake(0.38)
    },
  },
})

{
  const u = getSkill('klee.ult')
  if (u) {
    Object.assign(u, {
      name: '轟轟火花！（全場四葉草浮游砲齊射！）',
      ultStyle: 'barrage',
      startupMs: 360,
      activeMs: 2300,
      recoveryMs: 340,
      damage: 8.5,
      knockback: { dir: [0, 0.45, 1], base: 14.5, scaling: 15.5, hitstunMs: 320 },
      hooks: {
        onStart(c: SkillContext) {
          c.scratch.t = 0
          c.fx({ kind: 'text', pos: [c.caster.pos[0], c.caster.pos[1] + 1.5, 0], color: '#fde047', ttl: 1050, text: '哒哒哒～！全部炸光光！' })
          c.fx({ kind: 'ring', pos: [...c.caster.pos], color: '#ef4444', ttl: 420, radius: 3.0 })
        },
        onTick(c: SkillContext) {
          if (c.phase !== 'active') return
          c.scratch.t = (c.scratch.t ?? 0) - c.dt * 1000
          if (c.scratch.t > 0) return
          c.scratch.t = 135
          const foe = c.nearestEnemy()
          const tx = foe ? foe.pos[0] + (Math.random() - 0.5) * 1.6 : c.caster.pos[0] + c.forward[0] * (3 + Math.random() * 6)
          const ty = foe ? foe.pos[1] + 0.4 : c.caster.pos[1] + 0.5
          const sx = c.caster.pos[0] + (Math.random() - 0.5) * 2.4
          const sy = c.caster.pos[1] + 2.4 + Math.random() * 1.2
          const dx = tx - sx, dy = ty - sy
          const len = Math.hypot(dx, dy) || 1
          c.fx({ kind: 'ring', pos: [sx, sy, 0], color: '#fde047', ttl: 200, radius: 0.75, plane: 'vertical' })
          c.spawnProjectile({
            pos: [sx, sy, 0],
            vel: [(dx / len) * 26, (dy / len) * 26, 0],
            radius: 0.5,
            ttlMs: 850,
            color: Math.random() < 0.5 ? '#fde047' : '#ef4444',
            explodeRadius: 2.2,
            maxRange: 20,
          })
          c.shake(0.24)
        },
      },
    } as Partial<typeof u>)
  }
}

// ---------------------------------------------------------------- ZHONGLI 鍾離（岩王帝君・玉璋護盾＆天星石化！）
set('zhongli.s1', '#f59e0b', {
  k: 'custom',
  name: '地心・岩脊共鳴（原岩共鳴柱）',
  cd: 1350,
  startup: 115,
  active: 150,
  recovery: 230,
  dmg: 12,
  kb: 13.5,
  hooks: {
    onActive(c: SkillContext) {
      const pPos = at(c, 0, 1.9)
      c.fx({ kind: 'pillar', pos: [pPos[0], pPos[1] - 0.5, 0], color: '#f59e0b', ttl: 650, radius: 0.95 })
      c.fx({ kind: 'ring', pos: pPos, color: '#fbbf24', ttl: 380, radius: 2.4 })
      c.spawnZone(pPos, {
        radius: 2.8,
        durationMs: 2600,
        slowFactor: 0.65,
        color: '#f59e0b',
        damagePerSec: 6.5,
      })
      c.spawnProjectile({
        pos: at(c, 0.3, 1.4),
        vel: [c.forward[0] * 21, 0, 0],
        radius: 0.55,
        ttlMs: 800,
        pierce: true,
        color: '#fbbf24',
        explodeRadius: 1.9,
        maxRange: 14,
      })
      c.shake(0.3)
    },
  },
})

set('zhongli.side', '#fbbf24', {
  k: 'rush',
  name: '岩雨・踢槍疾突（貫虹旋槍衝鋒）',
  speed: 24,
  ms: 360,
  dmg: 12.5,
  radius: 1.35,
  kb: 13.5,
  cd: 1350,
})

set('zhongli.up', '#f59e0b', {
  k: 'custom',
  name: '磐岩昇天柱（踏柱登雲）',
  cd: 1400,
  startup: 70,
  active: 340,
  recovery: 230,
  dmg: 11.5,
  kb: 13.5,
  radius: 1.4,
  hitbox: true,
  hooks: {
    onActive(c: SkillContext) {
      c.fx({ kind: 'pillar', pos: [c.caster.pos[0], c.caster.pos[1] - 0.6, 0], color: '#f59e0b', ttl: 460, radius: 0.9 })
      c.fx({ kind: 'ring', pos: [...c.caster.pos], color: '#fde047', ttl: 300, radius: 1.8 })
      c.setLocalVelocity(0, 19.2, 4.0)
      c.shake(0.25)
    },
  },
})

set('zhongli.down', '#d97706', {
  k: 'field',
  name: '地心・原岩共鳴陣（岩潮衝擊）',
  radius: 3.3,
  ms: 2800,
  slow: 0.48,
  dps: 7.5,
  dmg: 12,
  kb: 13,
  cd: 1800,
})

set('zhongli.s2', '#fbbf24', {
  k: 'custom',
  name: '地心・玉璋護盾（安如磐石・減傷護盾）',
  cd: 3000,
  startup: 95,
  active: 220,
  recovery: 220,
  dmg: 14,
  kb: 16,
  radius: 2.7,
  hitbox: true,
  hooks: {
    onStart(c: SkillContext) {
      c.setInvulnerable(720)
    },
    onActive(c: SkillContext) {
      c.setInvulnerable(550)
      c.caster.jadeShieldMaxHp = 45
      c.caster.jadeShieldHp = 45
      c.caster.jadeShieldMaxMs = 10000
      c.caster.jadeShieldMs = 10000
      c.fx({ kind: 'text', pos: [c.caster.pos[0], c.caster.pos[1] + 1.45, 0], color: '#fde047', ttl: 850, text: '安如磐石！' })
      c.fx({ kind: 'pillar', pos: [c.caster.pos[0], c.caster.pos[1] - 0.5, 0], color: '#fbbf24', ttl: 420, radius: 1.25 })
      c.fx({ kind: 'ring', pos: [...c.caster.pos], color: '#fde047', ttl: 380, radius: 3.1, plane: 'vertical' })
      c.fx({ kind: 'burst', pos: [...c.caster.pos], color: '#f59e0b', ttl: 380, count: 20, speed: 7.5, size: 0.17 })
      c.shake(0.38)
    },
  },
})

{
  const u = getSkill('zhongli.ult')
  if (u) {
    Object.assign(u, {
      name: '天星！（天動萬象・巨型石化隕石）',
      ultStyle: 'barrage',
      startupMs: 160,
      activeMs: 1500,
      recoveryMs: 340,
      damage: 28,
      applyStatus: { kind: 'freeze', ms: 2200 },
      knockback: { dir: [0, 0.55, 1], base: 18, scaling: 18, radial: true, hitstunMs: 420 },
      hooks: {
        onStart(c: SkillContext) {
          c.setInvulnerable(1900)
          c.setGravityScale(0)
          c.setVelocity(0, 0, 0)
          c.scratch.dropped = false
          c.scratch.tx = 0
          c.scratch.ty = 0
          c.fx({ kind: 'text', pos: [c.caster.pos[0], c.caster.pos[1] + 1.55, 0], color: '#fde047', ttl: 1200, text: '天動萬象！' })
          c.fx({ kind: 'ring', pos: [c.caster.pos[0], c.caster.pos[1] + 8.5, 0], color: '#f59e0b', ttl: 750, radius: 4.8 })
        },
        onTick(c: SkillContext) {
          if (c.phase === 'recovery') {
            c.setGravityScale(1)
            return
          }
          c.setVelocity(0, 0, 0)
          if (c.phase !== 'active') return
          const fallDir = (c.caster.facing[0] ?? 1) >= 0 ? 1 : -1
          if (!c.scratch.dropped && c.phaseMs >= 40) {
            c.scratch.dropped = true
            const foe = c.nearestEnemy()
            const tx = foe ? foe.pos[0] : c.caster.pos[0] + fallDir * 4.5
            const ty = foe ? foe.pos[1] : c.caster.pos[1]
            c.scratch.tx = tx
            c.scratch.ty = ty
            const spawnX = tx - fallDir * 11.5
            const spawnY = ty + 16.0
            // 高空降下的巨型 3D 天星隕石本體（面朝右由左上往右下、面朝左由右上往左下持續俯衝）
            c.fx({ kind: 'ring', pos: [spawnX, spawnY, 0], color: '#fde047', ttl: 520, radius: 4.2, plane: 'vertical' })
            c.fx({ kind: 'burst', pos: [spawnX, spawnY, 0], color: '#fbbf24', ttl: 520, count: 22, speed: 9, size: 0.22 })
            c.spawnProjectile({
              pos: [spawnX, spawnY, 0],
              vel: [fallDir * 14.5, -20.5, 0],
              gravity: -5,
              radius: 2.3,
              ttlMs: 1300,
              pierce: true,
              color: '#f59e0b',
              explodeRadius: 5.8,
              maxRange: 40,
            })
            c.shake(0.55)
          }
        },
        onEnd(c: SkillContext) {
          c.setGravityScale(1)
        },
      },
    } as Partial<typeof u>)
  }
}

// ---------------------------------------------------------------- 經典炸彈系角色：升級為「定時炸彈（Timed Bomb）」
for (const id of ['bomber.crossBomb', 'bomber.tripleMine', 'pig.s1']) {
  const sk = getSkill(id)
  if (sk?.projectile) {
    sk.projectile.timedBomb = true
    sk.projectile.gravity = sk.projectile.gravity || -18
    sk.projectile.lifetimeMs = Math.max(sk.projectile.lifetimeMs, 1950)
  }
}
