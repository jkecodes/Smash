import { getSkill } from './registry'
import type { SkillContext, SkillDef, Vec3 } from '../types'

/**
 * 《學園偶像大師》
 *  藤田言音（Kotone）——超愛錢、皮卡丘梗：
 *   · 特招    撒幣連射：金幣機關砲，一口氣射出六枚會微微追蹤的金幣
 *   · 側特招  ピッカーン！電光衝刺：皮卡丘梗的電光衝刺，命中麻痺
 *   · 上特招  雷光高跳：電光往上衝（空中可用 2 次）
 *   · 技能 2  現金大放送：在前方上空撒下一整片錢雨
 *   · 大招    黃金鈔票雨 LIVE：整個舞台下起鈔票與金幣的暴雨
 *  花海咲季（Saki）——小火龍、姊姊特製飲料「SSD」（超級體力飲料，非常難喝）：
 *   · 特招    特製 SSD 飲料瓶：連拋兩瓶（低彈道＋高拋），砸中爆開，沾到的人中毒（太難喝）
 *   · 側特招  全力衝刺：前運動員的直線突進
 *   · 上特招  小火龍・烈焰昇拳：點燃對手的升空拳（空中可用 2 次）
 *   · 技能 2  灌飲：近身硬灌特製飲料，對手被按住、長時間僵直並中毒
 *   · 下＋特招 營養便當：放下一盒難吃的健康便當，附近的人被噁心到減速、持續受損
 */
const at = (c: SkillContext, y: number, fwd: number): Vec3 => {
  const w = c.toWorld([0, y, fwd])
  return [c.caster.pos[0] + w[0], c.caster.pos[1] + w[1], 0]
}
function rewrite(id: string, patch: Partial<SkillDef>) {
  const d = getSkill(id)
  if (!d) return
  Object.assign(d, { charge: undefined, projectile: undefined, chain: undefined, applyStatus: undefined, hitbox: undefined, noAim: undefined, heavyMs: undefined, pinMs: undefined }, patch)
}
const text = (c: SkillContext, t: string, color: string) =>
  undefined // 技能名稱不再在頭上冒字（參數保留以相容既有呼叫）

// ================================================================ 藤田言音：錢
rewrite('kotone.s1', {
  name: '撒幣連射（金幣機關砲）',
  energyCost: 0, cooldownMs: 1200, startupMs: 90, activeMs: 480, recoveryMs: 220,
  damage: 4, knockback: { dir: [0, 0.2, 1], base: 5, scaling: 5, hitstunMs: 180 },
  hooks: {
    onStart(c: SkillContext) { c.scratch.n = 0; text(c, '💰', '#facc15') },
    onTick(c: SkillContext) {
      if (c.phase !== 'active') return
      c.setLocalVelocity(0, null, 0)
      const due = Math.min(6, 1 + Math.floor(c.phaseMs / 80))
      while ((c.scratch.n ?? 0) < due) {
        const i = c.scratch.n ?? 0
        c.scratch.n = i + 1
        c.resetHits()
        c.spawnProjectile({ pos: at(c, 0.3 + (i % 2) * 0.12, 0.9), vel: [c.forward[0] * 21, (i - 2.5) * 0.9, 0], radius: 0.3, ttlMs: 800, pierce: false, color: '#fde047', maxRange: 14, homing: 1.6 })
        c.fx({ kind: 'burst', pos: at(c, 0.3, 0.9), color: '#fef08a', ttl: 180, count: 4, speed: 5, size: 0.09 })
      }
    },
  },
})

rewrite('kotone.s2', {
  name: '現金大放送（撒錢雨）',
  energyCost: 0, cooldownMs: 2400, startupMs: 160, activeMs: 200, recoveryMs: 320,
  damage: 5, knockback: { dir: [0, -0.3, 0.8], base: 7, scaling: 7, hitstunMs: 240 },
  hooks: {
    onActive(c: SkillContext) {
      text(c, '💴 💴 💴', '#4ade80')
      for (let i = 0; i < 12; i++) { // 前方上空灑下一片鈔票與金幣
        const x = c.caster.pos[0] + c.forward[0] * (0.8 + i * 0.7)
        c.spawnProjectile({ pos: [x, c.caster.pos[1] + 4.5 + (i % 3) * 0.7, 0], vel: [0, -15, 0], radius: 0.36, ttlMs: 900, pierce: false, color: i % 2 ? '#4ade80' : '#fde047', maxRange: 8 })
      }
      c.fx({ kind: 'ring', pos: at(c, 3.5, 3), color: '#facc15', ttl: 420, radius: 2.4, plane: 'vertical' })
      c.shake(0.2)
    },
  },
})

// 側特招：ピッカーン！——皮卡丘梗的電光衝刺，命中麻痺
rewrite('kotone.side', {
  name: 'ピッカーン！電光衝刺',
  energyCost: 0, cooldownMs: 1500, startupMs: 80, activeMs: 300, recoveryMs: 240,
  damage: 8, knockback: { dir: [0, 0.35, 1], base: 9, scaling: 10, hitstunMs: 260 },
  applyStatus: { kind: 'shock', ms: 900 },
  hitbox: { offset: [0, 0.1, 0.7], radius: 1.35 },
  hooks: {
    onStart(c: SkillContext) { c.fx({ kind: 'ring', pos: [...c.caster.pos], color: '#fde047', ttl: 240, radius: 1.3, plane: 'vertical' }) },
    onTick(c: SkillContext) {
      if (c.phase !== 'active') return
      c.setLocalVelocity(0, null, 21)
      if (Math.random() < 0.7) c.fx({ kind: 'burst', pos: [...c.caster.pos], color: '#fef08a', ttl: 240, count: 4, speed: 5, size: 0.1 })
    },
    onActive(c: SkillContext) { c.fx({ kind: 'afterimage', pos: [...c.caster.pos], yaw: c.forward[0] >= 0 ? Math.PI / 2 : -Math.PI / 2, color: '#fde047', ttl: 300 }) },
  },
})

// 上特招：雷光高跳（電光往上衝，空中可連用 2 次）
rewrite('kotone.up', {
  name: 'ピッカーン！雷光高跳（鈔票飛躍）',
  energyCost: 0, cooldownMs: 1400, startupMs: 70, activeMs: 300, recoveryMs: 220,
  damage: 6, knockback: { dir: [0, 1, 0.2], base: 9, scaling: 10, hitstunMs: 240 },
  applyStatus: { kind: 'shock', ms: 700 },
  hitbox: { offset: [0, 0.7, 0.4], radius: 1.6 },
  hooks: {
    onActive(c: SkillContext) {
      const dir = c.aimX && Math.abs(c.aimX) > 0.3 ? Math.sign(c.aimX) : 0
      c.setVelocity(dir * 7, 18, 0)
      c.fx({ kind: 'pillar', pos: [c.caster.pos[0], c.caster.pos[1] - 0.2, 0], color: '#fde047', ttl: 320, radius: 0.8 })
      c.fx({ kind: 'burst', pos: [...c.caster.pos], color: '#fef08a', ttl: 460, count: 16, speed: 6, size: 0.14 })
    },
  },
})

rewrite('kotone.down', {
  name: '小豬存錢筒砸擊・大豐收！',
  energyCost: 0, cooldownMs: 2200, startupMs: 130, activeMs: 180, recoveryMs: 260,
  damage: 11, knockback: { dir: [0, 0.85, 0.45], base: 10, scaling: 11, hitstunMs: 320 },
  hitbox: { offset: [0, -0.1, 0], radius: 2.1 },
  hooks: {
    onActive(c: SkillContext) {
      c.caster.damage = Math.max(0, c.caster.damage - 6)
      for (let i = -2; i <= 2; i++) {
        c.spawnProjectile({ pos: at(c, 0.5, i * 0.2), vel: [i * 3.8, 9.5 - Math.abs(i) * 1.1, 0], radius: 0.34, ttlMs: 950, color: '#fde047', gravity: 1 })
      }
      const zp: Vec3 = [c.caster.pos[0], Math.max(0, c.caster.pos[1] - 0.25), 0]
      c.spawnZone(zp, { radius: 2.2, durationMs: 3200, slowFactor: 0.85, color: '#facc15', damagePerSec: 3.5 })
      c.fx({ kind: 'ring', pos: zp, color: '#fde047', ttl: 420, radius: 2.2 })
      c.fx({ kind: 'burst', pos: [...c.caster.pos], color: '#4ade80', ttl: 380, count: 14, speed: 6, size: 0.14 })
      c.shake(0.32)
    },
  },
})

rewrite('kotone.fTilt', {
  name: 'Wink♡心動魅力波',
  energyCost: 0, cooldownMs: 550, startupMs: 85, activeMs: 80, recoveryMs: 165,
  damage: 7, knockback: { dir: [0, 0.3, 1], base: 8, scaling: 8, hitstunMs: 260 },
  applyStatus: { kind: 'shock', ms: 650 },
  hooks: {
    onActive(c: SkillContext) {
      c.spawnProjectile({ pos: at(c, 0.25, 0.8), vel: [c.forward[0] * 17, 0, 0], radius: 0.44, ttlMs: 560, color: '#f472b6', maxRange: 6.5 })
      c.fx({ kind: 'ring', pos: at(c, 0.25, 0.8), color: '#facc15', ttl: 260, radius: 1.35, plane: 'vertical' })
      c.fx({ kind: 'text', pos: at(c, 0.7, 0.6), color: '#f472b6', ttl: 550, text: '♡' })
    },
  },
})

rewrite('kotone.fSmash', {
  name: 'Yellow Big Bang! 巨星爆擊',
  energyCost: 0, startupMs: 180, activeMs: 140, recoveryMs: 280,
  charge: { maxMs: 900, damageMult: [1, 1.55], knockbackMult: [1, 1.5] },
  damage: 15, knockback: { dir: [0, 0.45, 1], base: 14.5, scaling: 15.5, hitstunMs: 360 },
  hitbox: { offset: [0, 0.15, 1.05], radius: 1.45 },
  hooks: {
    onActive(c: SkillContext) {
      c.spawnProjectile({ pos: at(c, 0.2, 0.95), vel: [c.forward[0] * 18, 0, 0], radius: 0.65, ttlMs: 900, color: '#fde047', explodeRadius: 2.8, maxRange: 9.5 })
      c.fx({ kind: 'ring', pos: at(c, 0.2, 1.0), color: '#facc15', ttl: 340, radius: 2.2, plane: 'vertical' })
      c.fx({ kind: 'burst', pos: at(c, 0.2, 1.0), color: '#fef08a', ttl: 380, count: 18, speed: 8, size: 0.16 })
      c.shake(0.38)
    },
  },
})

rewrite('kotone.uSmash', {
  name: '世界一可愛い♡聚光燈安可',
  energyCost: 0, startupMs: 170, activeMs: 160, recoveryMs: 270,
  charge: { maxMs: 900, damageMult: [1, 1.5], knockbackMult: [1, 1.45] },
  damage: 14, knockback: { dir: [0, 1, 0.22], base: 14, scaling: 15.5, hitstunMs: 340 },
  hitbox: { offset: [0, 1.1, 0], radius: 1.75 },
  hooks: {
    onActive(c: SkillContext) {
      c.fx({ kind: 'pillar', pos: [c.caster.pos[0], c.caster.pos[1] - 0.1, 0], color: '#fef08a', ttl: 480, radius: 1.55 })
      c.fx({ kind: 'ring', pos: at(c, 1.2, 0), color: '#facc15', ttl: 340, radius: 2.0 })
      c.fx({ kind: 'burst', pos: at(c, 1.3, 0), color: '#f472b6', ttl: 380, count: 16, speed: 7, size: 0.15 })
      c.shake(0.32)
    },
  },
})

rewrite('kotone.dSmash', {
  name: '打工托盤旋風・全場買單！',
  energyCost: 0, startupMs: 150, activeMs: 180, recoveryMs: 280,
  damage: 12, knockback: { dir: [0, 0.5, 1], base: 13.5, scaling: 14, hitstunMs: 320, radial: true },
  hitbox: { offset: [0, 0, 0], radius: 2.1 },
  hooks: {
    onActive(c: SkillContext) {
      for (const s of [-1, 1]) {
        c.spawnProjectile({ pos: [c.caster.pos[0] + s * 0.8, c.caster.pos[1] + 0.15, 0], vel: [s * 15.5, 1.2, 0], radius: 0.42, ttlMs: 650, color: '#fde047', maxRange: 7 })
      }
      c.fx({ kind: 'ring', pos: [...c.caster.pos], color: '#facc15', ttl: 340, radius: 2.3 })
      c.fx({ kind: 'burst', pos: [...c.caster.pos], color: '#fef08a', ttl: 320, count: 14, speed: 7, size: 0.14 })
      c.shake(0.28)
    },
  },
})

// 大招：《自己肯定感爆上げ↑↑しゅきしゅきソング》（自我肯定感爆棚↑↑超愛超愛之歌）
const KOTONE_LYRICS = ['しゅき♡', 'かわいい！', '爆上げ↑↑', '世界一！', '最高↑↑'] as const
{
  const d = getSkill('kotone.ult')
  if (d) {
    Object.assign(d, {
      charge: undefined, projectile: undefined, chain: undefined, noAim: undefined,
      name: '《自己肯定感爆上げ↑↑しゅきしゅきソング》（自我肯定感爆棚↑↑超愛超愛之歌）', ultStyle: 'barrage',
      startupMs: 420, activeMs: 2600, recoveryMs: 420,
      damage: 6.5, knockback: { dir: [0, -0.2, 0.6], base: 8.5, scaling: 8.5, hitstunMs: 260 },
      hitbox: undefined,
      hooks: {
        onStart(c: SkillContext) {
          c.scratch.finale = false
          c.caster.damage = Math.max(0, c.caster.damage - 18) // 自我肯定感爆棚：先自我療癒 18%
          const p: Vec3 = [...c.caster.pos]
          c.fx({ kind: 'ring', pos: p, color: '#f472b6', ttl: 520, radius: 2.8, plane: 'vertical' })
          c.fx({ kind: 'burst', pos: p, color: '#fde047', ttl: 480, count: 20, speed: 7, size: 0.16 })
          c.fx({ kind: 'text', pos: [p[0], p[1] + 1.5, 0], color: '#f472b6', ttl: 1050, text: '自己肯定感爆上げ↑↑ しゅきしゅき！' })
          text(c, '自己肯定感爆上げ↑↑ しゅきしゅき！', '#f472b6')
        },
        onTick(c: SkillContext) {
          if (c.phase === 'startup') { c.setLocalVelocity(0, null, 0); return }
          if (c.phase !== 'active') return
          c.setLocalVelocity(0, null, 0)
          if (!c.scratch.finale && c.phaseMs >= 2100) {
            c.scratch.finale = true
            c.resetHits()
            const p: Vec3 = [...c.caster.pos]
            c.fx({ kind: 'ring', pos: p, color: '#f472b6', ttl: 680, radius: 6.8, plane: 'vertical' })
            c.fx({ kind: 'ring', pos: p, color: '#fde047', ttl: 620, radius: 5.8 })
            c.fx({ kind: 'pillar', pos: [p[0], p[1] - 0.5, 0], color: '#f472b6', ttl: 720, radius: 3.1 })
            c.fx({ kind: 'text', pos: [p[0], p[1] + 1.8, 0], color: '#fde047', ttl: 1000, text: '自我肯定感 MAX↑↑！' })
            c.shake(0.9)
            for (let i = 0; i < 10; i++) {
              const a = (i / 10) * Math.PI * 2
              c.spawnProjectile({
                pos: [p[0], p[1] + 0.4, 0],
                vel: [Math.cos(a) * 19, Math.sin(a) * 19, 0],
                radius: 0.65, ttlMs: 950, color: i % 2 ? '#fef08a' : '#f472b6', explodeRadius: 2.5, dmgMult: 2.3, kbMult: 2.0,
              })
            }
          }
          c.scratch.t = (c.scratch.t ?? 0) - c.dt * 1000
          if (c.scratch.t > 0) return
          c.scratch.t = 55
          const colors = ['#f472b6', '#fde047', '#fb7185']
          for (let k = 0; k < 2; k++) {
            const x = c.caster.pos[0] + (Math.random() * 2 - 1) * 11
            const col = colors[(k + Math.floor(Math.random() * 3)) % colors.length]
            c.spawnProjectile({
              pos: [x, c.caster.pos[1] + 8 + Math.random() * 2, 0], vel: [(Math.random() - 0.5) * 2.4, -(14 + Math.random() * 6), 0],
              radius: 0.42, ttlMs: 1200, pierce: false, color: col, maxRange: 16,
            })
          }
          if (Math.random() < 0.28) {
            const lyric = KOTONE_LYRICS[Math.floor(Math.random() * KOTONE_LYRICS.length)]
            c.fx({ kind: 'text', pos: [c.caster.pos[0] + (Math.random() * 2 - 1) * 7.5, c.caster.pos[1] + 2.5 + Math.random() * 2.5, 0], color: Math.random() < 0.5 ? '#f472b6' : '#fde047', ttl: 750, text: lyric })
          }
        },
      },
    } as Partial<SkillDef>)
  }
}

// ================================================================ 花海咲季：特製飲料與便當
rewrite('saki.s1', {
  name: '姊姊特製 SSD（拋出的難喝飲料）',
  energyCost: 0, cooldownMs: 1400, startupMs: 110, activeMs: 100, recoveryMs: 200,
  damage: 8, knockback: { dir: [0, 0.4, 1], base: 8, scaling: 8, hitstunMs: 320 },
  applyStatus: { kind: 'poison', ms: 2400 },
  hooks: {
    onActive(c: SkillContext) {
      text(c, '🥤 お姉ちゃん特製SSD！', '#a78bfa')
      c.spawnProjectile({ pos: at(c, 0.5, 0.8), vel: [c.forward[0] * 13, 6.5, 0], radius: 0.4, ttlMs: 1300, pierce: false, color: '#a78bfa', gravity: 1, explodeRadius: 2.3 })
      c.spawnProjectile({ pos: at(c, 0.9, 0.6), vel: [c.forward[0] * 8.5, 10, 0], radius: 0.4, ttlMs: 1500, pierce: false, color: '#c4b5fd', gravity: 1, explodeRadius: 2.3 }) // 第二瓶拋高一點
      c.setLocalVelocity(0, null, 5) // 「追加行動」：丟完瓶子順勢前壓
      c.fx({ kind: 'burst', pos: at(c, 0.5, 0.8), color: '#c4b5fd', ttl: 300, count: 10, speed: 5, size: 0.12 })
    },
  },
})

rewrite('saki.s2', {
  name: '灌飲！特製 SSD 硬灌',
  energyCost: 0, cooldownMs: 2200, startupMs: 140, activeMs: 120, recoveryMs: 360,
  damage: 8, knockback: { dir: [0, 0.15, 0.6], base: 5, scaling: 4, hitstunMs: 900 },
  applyStatus: { kind: 'poison', ms: 2600 },
  pinMs: 700,
  hitbox: { offset: [0, 0.2, 1.1], radius: 1.25 },
  hooks: {
    onActive(c: SkillContext) {
      c.setLocalVelocity(0, null, 5)
      text(c, '🤮 難喝！', '#86efac')
      c.fx({ kind: 'burst', pos: at(c, 0.3, 1.1), color: '#a78bfa', ttl: 380, count: 16, speed: 4, size: 0.14 })
      c.fx({ kind: 'ring', pos: at(c, 0.3, 1.1), color: '#c4b5fd', ttl: 320, radius: 1.5, plane: 'vertical' })
    },
  },
})

// 側特招：全力衝刺（前運動員的直線突進）
rewrite('saki.side', {
  name: '全力衝刺（Fighting My Way）',
  energyCost: 0, cooldownMs: 1500, startupMs: 70, activeMs: 340, recoveryMs: 240,
  damage: 9, knockback: { dir: [0, 0.35, 1], base: 10, scaling: 11, hitstunMs: 280 },
  hitbox: { offset: [0, 0.1, 0.7], radius: 1.4 },
  hooks: {
    onStart(c: SkillContext) { c.fx({ kind: 'ring', pos: [...c.caster.pos], color: '#f43f5e', ttl: 240, radius: 1.3, plane: 'vertical' }) },
    onTick(c: SkillContext) {
      if (c.phase !== 'active') return
      c.setLocalVelocity(0, null, 21)
      if (Math.random() < 0.7) c.fx({ kind: 'burst', pos: [...c.caster.pos], color: '#fb7185', ttl: 240, count: 4, speed: 5, size: 0.1 })
    },
    onActive(c: SkillContext) { c.fx({ kind: 'afterimage', pos: [...c.caster.pos], yaw: c.forward[0] >= 0 ? Math.PI / 2 : -Math.PI / 2, color: '#f43f5e', ttl: 300 }) },
  },
})

// 上特招：小火龍・烈焰昇拳（點燃對手，空中可連用 2 次）
rewrite('saki.up', {
  name: '小火龍・烈焰昇拳',
  energyCost: 0, cooldownMs: 1400, startupMs: 70, activeMs: 300, recoveryMs: 220,
  damage: 9, knockback: { dir: [0, 1, 0.2], base: 10, scaling: 11, hitstunMs: 260 },
  applyStatus: { kind: 'burn', ms: 1400 },
  hitbox: { offset: [0, 0.7, 0.4], radius: 1.6 },
  hooks: {
    onActive(c: SkillContext) {
      const dir = c.aimX && Math.abs(c.aimX) > 0.3 ? Math.sign(c.aimX) : 0
      c.setVelocity(dir * 7, 18, 0)
      c.fx({ kind: 'pillar', pos: [c.caster.pos[0], c.caster.pos[1] - 0.2, 0], color: '#f97316', ttl: 340, radius: 0.8 })
      c.fx({ kind: 'burst', pos: [...c.caster.pos], color: '#fdba74', ttl: 480, count: 18, speed: 6, size: 0.16 })
    },
  },
})

rewrite('saki.down', {
  name: '營養便當（很難吃的健康餐）',
  energyCost: 0, cooldownMs: 2600, startupMs: 120, activeMs: 120, recoveryMs: 300,
  damage: 0, knockback: { dir: [0, 0, 0], base: 0, scaling: 0 },
  hooks: {
    onActive(c: SkillContext) {
      const p = at(c, -0.2, 1.7)
      text(c, '🥦 營養均衡！', '#4ade80')
      c.spawnZone([p[0], p[1], 0], { radius: 2.4, durationMs: 3600, slowFactor: 0.55, color: '#65a30d', damagePerSec: 6 })
      c.fx({ kind: 'ring', pos: p, color: '#84cc16', ttl: 600, radius: 2.4 })
      c.fx({ kind: 'burst', pos: p, color: '#bef264', ttl: 500, count: 18, speed: 3, size: 0.14 })
    },
  },
})

{
  const u = getSkill('saki.ult')
  if (u) u.name = '《Fighting My Way》全力開麥 LIVE！'
}
