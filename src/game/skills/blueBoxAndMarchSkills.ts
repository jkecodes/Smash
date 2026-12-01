import './animeGachaSkills'
import { getSkill } from './registry'
import { build, type Spec } from './chessSkills'
import { marchPath } from '../tortleBridge'
import type { FighterId, FighterState, SkillContext } from '../types'

/**
 * 《青春之箱》（Blue Box）榮明學園三人組 ＋ 《崩壞：星穹鐵道》三月七（三命途切換）專屬招式：
 *  · TAIKI 豬股大喜（羽球社）：高速跳殺羽球、撲救滑步抽球、網前高躍扣殺、貼網放小球、全國大賽鬥志連殺！
 *  · CHINATSU 鹿野千夏（籃球社）：三分弧線跳投、切入變向突破、籃板起跳灌籃、後撤步跳投、冬季大賽壓哨絕殺！
 *  · HINA 蝶野雛（韻律體操部）：彩帶旋風抽擊、呼拉圈迴旋投擲、空中轉體三圈半、偷吃鯛魚燒回血、全國大賽彩帶終章！
 *  · MARCH 7TH 三月七（星穹列車看板娘）：下+特招切換三種命途：
 *      0 = 【存護・冰】六相冰弓凍結箭、相機閃光突進、冰晶護盾反擊
 *      1 = 【巡獵・虛數】仙舟雙劍三連劍氣、拜師學藝雙劍疾刺、師父請喝茶回血雙劍亂舞
 *      2 = 【長夜月・記憶冰】長夜霜月追蹤星芒、記憶裂隙瞬步、召喚憶靈「長夜」協同作戰！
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

// ============================================================================
// 1. 豬股大喜（TAIKI — 榮明學園羽球社：正統羽球技術全招式！）
// ============================================================================
set('taiki.s1', '#0ea5e9', {
  k: 'custom',
  name: '跳殺（Jump Smash）',
  cd: 980,
  startup: 85,
  active: 115,
  recovery: 185,
  dmg: 11.0,
  kb: 13.0,
  hooks: {
    onActive(c: SkillContext) {
      // 招牌羽球跳殺：輕躍起拍，朝斜下方揮出極速羽球殺球！
      if (c.isGrounded()) c.setVelocity(c.forward[0] * 3.5, 6.8, 0)
      c.spawnProjectile({
        pos: at(c, 0.6, 0.85),
        vel: [c.forward[0] * 29.5, c.isGrounded() ? -3.2 : -9.5, 0],
        radius: 0.44,
        ttlMs: 1050,
        color: '#e0f2fe',
        gravity: -4.5,
        explodeRadius: 1.5,
        maxRange: 21,
      })
      c.fx({ kind: 'slash', pos: at(c, 0.5, 0.9), yaw: c.forward[0] > 0 ? Math.PI / 2 : -Math.PI / 2, plane: 'vertical', color: '#38bdf8', ttl: 210, radius: 1.7 })
      c.fx({ kind: 'burst', pos: at(c, 0.5, 0.9), color: '#f8fafc', ttl: 220, count: 10, speed: 7, size: 0.12 })
    },
  },
})

set('taiki.side', '#0ea5e9', {
  k: 'custom',
  name: '魚躍救球・反擊平抽（Diving Drive）',
  cd: 1200,
  startup: 70,
  active: 260,
  recovery: 185,
  dmg: 10.5,
  kb: 12.0,
  radius: 1.25,
  hitbox: true,
  hooks: {
    onActive(c: SkillContext) {
      // 羽球魚躍撲救前衝，同時反手平抽一記貼地直線高速羽球！
      c.setVelocity(c.forward[0] * 22.5, 2.4, 0)
      c.spawnProjectile({
        pos: at(c, 0.12, 0.95),
        vel: [c.forward[0] * 26, 0.2, 0],
        radius: 0.38,
        ttlMs: 880,
        color: '#38bdf8',
        maxRange: 15,
      })
      c.fx({ kind: 'ring', pos: [...c.caster.pos], color: '#38bdf8', ttl: 240, radius: 1.45, plane: 'vertical' })
    },
    onTick(c: SkillContext) {
      if (c.phase === 'active') c.setLocalVelocity(0, null, 19.5)
    },
  },
})

set('taiki.up', '#0ea5e9', {
  k: 'custom',
  name: '高遠球起跳・頭頂攔殺（Overhead Clear）',
  cd: 1350,
  startup: 65,
  active: 300,
  recovery: 205,
  dmg: 11.5,
  kb: 13.5,
  radius: 1.45,
  hitbox: true,
  hooks: {
    onActive(c: SkillContext) {
      // 羽球後場起跳：高高躍起攔截並順勢揮出一記高弧線「高遠球」壓向對手後場！
      c.setVelocity(c.forward[0] * 5.8, 19.8, 0)
      c.spawnProjectile({
        pos: at(c, 0.95, 0.55),
        vel: [c.forward[0] * 11.5, 11.5, 0],
        radius: 0.4,
        ttlMs: 1450,
        color: '#bae6fd',
        gravity: -16,
        explodeRadius: 1.6,
        maxRange: 22,
        dmgMult: 0.75,
      })
      c.fx({ kind: 'ring', pos: [...c.caster.pos], color: '#7dd3fc', ttl: 280, radius: 1.65 })
      c.fx({ kind: 'slash', pos: at(c, 0.9, 0.6), yaw: c.forward[0] > 0 ? Math.PI / 2 : -Math.PI / 2, plane: 'vertical', color: '#e0f2fe', ttl: 240, radius: 1.9 })
    },
  },
})

set('taiki.down', '#0ea5e9', {
  k: 'custom',
  name: '網前搓球・放小球（Hairpin Net Drop）',
  cd: 1350,
  startup: 75,
  active: 110,
  recovery: 185,
  dmg: 9.0,
  kb: 11.5,
  hooks: {
    onActive(c: SkillContext) {
      // 經典網前放小球：短弧線貼網急墜，落地形成網前壓迫區逼迫對手起高球！
      c.spawnProjectile({
        pos: at(c, 0.25, 0.7),
        vel: [c.forward[0] * 6.8, 6.8, 0],
        radius: 0.42,
        ttlMs: 1050,
        color: '#e0f2fe',
        gravity: -24,
        explodeRadius: 2.0,
        landZone: { radius: 2.35, durationMs: 2600, slowFactor: 0.48, color: '#38bdf8', damagePerSec: 3.5 },
      })
      c.fx({ kind: 'ring', pos: at(c, 0.1, 0.8), color: '#38bdf8', ttl: 240, radius: 1.25 })
    },
  },
})

set('taiki.s2', '#0ea5e9', {
  k: 'custom',
  name: '調動連段：切球 → 平抽 → 對角殺球！',
  cd: 2300,
  startup: 90,
  active: 220,
  recovery: 215,
  dmg: 9.5,
  kb: 12.0,
  hooks: {
    onActive(c: SkillContext) {
      c.caster.damage = Math.max(0, c.caster.damage - 5)
      // 羽球經典三拍調動：短弧切球（Drop）＋中路平抽（Drive）＋高速直線殺球（Smash）！
      c.spawnProjectile({
        pos: at(c, 0.45, 0.85),
        vel: [c.forward[0] * 11.5, 5.2, 0],
        radius: 0.36,
        ttlMs: 1150,
        color: '#bae6fd',
        gravity: -18,
        explodeRadius: 1.5,
        dmgMult: 0.72,
      })
      c.spawnProjectile({
        pos: at(c, 0.3, 0.9),
        vel: [c.forward[0] * 25.5, 0.4, 0],
        radius: 0.38,
        ttlMs: 950,
        color: '#38bdf8',
        maxRange: 17,
        dmgMult: 0.85,
      })
      c.spawnProjectile({
        pos: at(c, 0.55, 0.9),
        vel: [c.forward[0] * 30, -3.5, 0],
        radius: 0.42,
        ttlMs: 1000,
        color: '#e0f2fe',
        gravity: -4,
        explodeRadius: 1.65,
        maxRange: 20,
      })
      c.fx({ kind: 'ring', pos: [...c.caster.pos], color: '#0ea5e9', ttl: 340, radius: 2.2, plane: 'vertical' })
      c.fx({ kind: 'text', pos: [c.caster.pos[0], c.caster.pos[1] + 1.45, 0], color: '#7dd3fc', ttl: 700, text: '切球 → 殺球！' })
    },
  },
})

set('taiki.ult', '#0ea5e9', {
  k: 'custom',
  name: '「打進全國大賽！」決勝分極限羽球連殺',
  cd: 0,
  startup: 180,
  active: 920,
  recovery: 250,
  dmg: 14.5,
  kb: 18.5,
  radius: 2.8,
  hitbox: true,
  hooks: {
    onStart(c: SkillContext) {
      c.scratch.n = 0
      c.setVelocity(0, 12.5, 0)
      c.fx({ kind: 'ring', pos: [...c.caster.pos], color: '#38bdf8', ttl: 480, radius: 3.5, plane: 'vertical' })
      c.fx({ kind: 'text', pos: [c.caster.pos[0], c.caster.pos[1] + 1.5, 0], color: '#7dd3fc', ttl: 900, text: '🏸 MATCH POINT!' })
    },
    onTick(c: SkillContext) {
      if (c.phase !== 'active') return
      c.scratch.t = (c.scratch.t ?? 0) - c.dt * 1000
      if (c.scratch.t <= 0 && (c.scratch.n ?? 0) < 7) {
        c.scratch.t = 110
        c.scratch.n = (c.scratch.n ?? 0) + 1
        const isLast = c.scratch.n === 7
        const tgt = c.nearestEnemy()
        const dx = tgt ? tgt.pos[0] - c.caster.pos[0] : c.forward[0] * 6
        const dy = tgt ? tgt.pos[1] - c.caster.pos[1] : -2.5
        const d = Math.hypot(dx, dy) || 1
        c.spawnProjectile({
          pos: at(c, 0.4, 0.85),
          vel: [(dx / d) * (isLast ? 35 : 30), (dy / d) * (isLast ? 35 : 30), 0],
          radius: isLast ? 0.72 : 0.52,
          ttlMs: 1100,
          color: '#e0f2fe',
          explodeRadius: isLast ? 3.0 : 2.1,
          pierce: false,
          maxRange: 28,
          dmgMult: isLast ? 1.4 : 0.9,
          kbMult: isLast ? 1.35 : 0.85,
        })
        c.fx({ kind: 'slash', pos: at(c, 0.35, 0.85), yaw: c.forward[0] > 0 ? Math.PI / 2 : -Math.PI / 2, color: isLast ? '#fde047' : '#38bdf8', ttl: 210, radius: isLast ? 2.8 : 2.1 })
        c.shake(isLast ? 0.65 : 0.32)
      }
    },
  },
})

// ============================================================================
// 2. 鹿野千夏（CHINATSU — 榮明學園籃球社王牌）
// ============================================================================
set('chinatsu.s1', '#f97316', {
  k: 'custom',
  name: '三分弧線跳投',
  cd: 1150,
  startup: 105,
  active: 110,
  recovery: 200,
  dmg: 11.5,
  kb: 13.0,
  hooks: {
    onActive(c: SkillContext) {
      // 優美高弧線三分球：拋物線墜落命中大範圍刷網爆開
      c.spawnProjectile({
        pos: at(c, 0.55, 0.75),
        vel: [c.forward[0] * 14.5, 10.5, 0],
        radius: 0.5,
        ttlMs: 1400,
        color: '#f97316',
        gravity: -18,
        explodeRadius: 2.35,
        maxRange: 22,
      })
      c.fx({ kind: 'ring', pos: at(c, 0.55, 0.75), color: '#fde047', ttl: 240, radius: 1.25, plane: 'vertical' })
    },
  },
})

set('chinatsu.side', '#f97316', {
  k: 'custom',
  name: '切入變向突破',
  cd: 1300,
  startup: 70,
  active: 260,
  recovery: 190,
  dmg: 11.0,
  kb: 12.5,
  radius: 1.3,
  hitbox: true,
  hooks: {
    onActive(c: SkillContext) {
      c.setVelocity(c.forward[0] * 24, 1.5, 0)
      c.fx({ kind: 'burst', pos: [...c.caster.pos], color: '#fb923c', ttl: 240, count: 10, speed: 6, size: 0.14 })
    },
    onTick(c: SkillContext) {
      if (c.phase === 'active') c.setLocalVelocity(0, null, 21)
    },
  },
})

set('chinatsu.up', '#f97316', {
  k: 'custom',
  name: '籃板起跳灌籃',
  cd: 1400,
  startup: 75,
  active: 310,
  recovery: 220,
  dmg: 12.5,
  kb: 14.0,
  radius: 1.45,
  hitbox: true,
  hooks: {
    onActive(c: SkillContext) {
      c.setVelocity(c.forward[0] * 6.0, 19.2, 0)
      c.fx({ kind: 'ring', pos: [...c.caster.pos], color: '#fb923c', ttl: 280, radius: 1.7 })
      c.fx({ kind: 'burst', pos: at(c, 0.8, 0.4), color: '#fde047', ttl: 280, count: 14, speed: 7, size: 0.16 })
    },
  },
})

set('chinatsu.down', '#f97316', {
  k: 'custom',
  name: '假動作後撤步跳投',
  cd: 1350,
  startup: 80,
  active: 120,
  recovery: 200,
  dmg: 10.5,
  kb: 12.0,
  hooks: {
    onActive(c: SkillContext) {
      // 帥氣後撤步拉開距離，同時順手投出一記高精準度後仰跳投！
      c.setVelocity(-c.forward[0] * 9.5, 6.5, 0)
      c.spawnProjectile({
        pos: at(c, 0.55, 0.6),
        vel: [c.forward[0] * 17.5, 6.2, 0],
        radius: 0.48,
        ttlMs: 1250,
        color: '#fb923c',
        gravity: -16,
        explodeRadius: 2.0,
        homing: 1.8,
      })
      c.fx({ kind: 'ring', pos: [...c.caster.pos], color: '#fef3c7', ttl: 240, radius: 1.35, plane: 'vertical' })
    },
  },
})

set('chinatsu.s2', '#f97316', {
  k: 'custom',
  name: '冬季大賽王牌三分領域',
  cd: 2500,
  startup: 100,
  active: 150,
  recovery: 220,
  dmg: 10.5,
  kb: 12.5,
  hooks: {
    onActive(c: SkillContext) {
      const tgt = c.nearestEnemy()
      const zx = tgt ? tgt.pos[0] : c.caster.pos[0] + c.forward[0] * 4
      const zy = tgt ? tgt.pos[1] : c.caster.pos[1]
      c.spawnZone([zx, zy, 0], { radius: 2.8, durationMs: 3200, slowFactor: 0.52, color: '#f97316', damagePerSec: 4.5, pull: 6 })
      for (const vy of [5.5, 9.2]) {
        c.spawnProjectile({
          pos: at(c, 0.5, 0.8),
          vel: [c.forward[0] * 15, vy, 0],
          radius: 0.45,
          ttlMs: 1300,
          color: '#f97316',
          gravity: -18,
          explodeRadius: 2.0,
        })
      }
      c.fx({ kind: 'ring', pos: [zx, zy, 0], color: '#fde047', ttl: 380, radius: 2.8 })
    },
  },
})

set('chinatsu.ult', '#f97316', {
  k: 'custom',
  name: '「冬季大賽壓哨絕殺！」綻放三分球',
  cd: 0,
  startup: 190,
  active: 920,
  recovery: 260,
  dmg: 15.5,
  kb: 19.5,
  radius: 3.0,
  hitbox: true,
  hooks: {
    onStart(c: SkillContext) {
      c.scratch.n = 0
      c.setVelocity(0, 11.5, 0)
      c.fx({ kind: 'ring', pos: [...c.caster.pos], color: '#f97316', ttl: 500, radius: 3.6, plane: 'vertical' })
    },
    onTick(c: SkillContext) {
      if (c.phase !== 'active') return
      c.scratch.t = (c.scratch.t ?? 0) - c.dt * 1000
      if (c.scratch.t <= 0 && (c.scratch.n ?? 0) < 6) {
        c.scratch.t = 135
        c.scratch.n = (c.scratch.n ?? 0) + 1
        const tgt = c.nearestEnemy()
        const tx = tgt ? tgt.pos[0] : c.caster.pos[0] + c.forward[0] * 5
        c.spawnProjectile({
          pos: [tx + (Math.random() - 0.5) * 2.4, 11.5, 0],
          vel: [0, -20, 0],
          radius: 0.68,
          ttlMs: 1200,
          color: '#f97316',
          gravity: -12,
          explodeRadius: 2.8,
        })
        c.fx({ kind: 'pillar', pos: [tx, 0, 0], color: '#fde047', ttl: 280, radius: 1.25 })
        c.shake(0.45)
      }
    },
  },
})

// ============================================================================
// 3. 蝶野雛（HINA — 榮明學園韻律體操部王牌：高機動移動＋近戰體操彩帶連段！）
// ============================================================================
set('hina.s1', '#f472b6', {
  k: 'custom',
  name: '彩帶旋風前衝斬',
  cd: 950,
  startup: 70,
  active: 220,
  recovery: 165,
  dmg: 9.5,
  kb: 11.5,
  radius: 1.55,
  hitbox: true,
  hooks: {
    onActive(c: SkillContext) {
      c.setVelocity(c.forward[0] * 18.5, 2.2, 0)
      c.fx({ kind: 'slash', pos: at(c, 0.25, 1.0), yaw: c.forward[0] > 0 ? Math.PI / 2 : -Math.PI / 2, plane: 'horizontal', color: '#f472b6', ttl: 260, radius: 2.25 })
      c.fx({ kind: 'ring', pos: [...c.caster.pos], color: '#fbcfe8', ttl: 240, radius: 1.5, plane: 'vertical' })
    },
    onTick(c: SkillContext) {
      if (c.phase === 'active') c.setLocalVelocity(0, null, 16.5)
    },
  },
})

set('hina.side', '#f472b6', {
  k: 'custom',
  name: '呼拉圈翻騰疾衝踢',
  cd: 1150,
  startup: 65,
  active: 280,
  recovery: 175,
  dmg: 11.0,
  kb: 12.8,
  radius: 1.45,
  hitbox: true,
  hooks: {
    onActive(c: SkillContext) {
      c.setVelocity(c.forward[0] * 24.5, 4.5, 0)
      c.fx({ kind: 'ring', pos: [...c.caster.pos], color: '#fde047', ttl: 300, radius: 1.75, plane: 'vertical' })
      c.fx({ kind: 'slash', pos: at(c, 0.2, 0.9), yaw: c.forward[0] > 0 ? Math.PI / 2 : -Math.PI / 2, plane: 'vertical', color: '#f472b6', ttl: 240, radius: 2.0 })
    },
    onTick(c: SkillContext) {
      if (c.phase === 'active') c.setLocalVelocity(0, null, 22)
    },
  },
})

set('hina.up', '#f472b6', {
  k: 'custom',
  name: '空中轉體三圈半',
  cd: 1250,
  startup: 60,
  active: 340,
  recovery: 190,
  dmg: 11.0,
  kb: 12.8,
  radius: 1.65,
  hitbox: true,
  hooks: {
    onActive(c: SkillContext) {
      c.setVelocity(c.forward[0] * 6.5, 20.0, 0)
      c.fx({ kind: 'ring', pos: [...c.caster.pos], color: '#f472b6', ttl: 320, radius: 2.0 })
      c.fx({ kind: 'slash', pos: [...c.caster.pos], yaw: 0, plane: 'horizontal', color: '#fbcfe8', ttl: 280, radius: 2.2 })
    },
  },
})

set('hina.down', '#f472b6', {
  k: 'custom',
  name: '偷偷吃鯛魚燒（回血＋可愛震波）',
  cd: 2800,
  startup: 85,
  active: 140,
  recovery: 210,
  dmg: 8.5,
  kb: 10.5,
  radius: 2.35,
  hitbox: true,
  hooks: {
    onActive(c: SkillContext) {
      c.caster.damage = Math.max(0, c.caster.damage - 9)
      c.fx({ kind: 'ring', pos: [...c.caster.pos], color: '#f59e0b', ttl: 340, radius: 2.35 })
      c.fx({ kind: 'burst', pos: [...c.caster.pos], color: '#fde047', ttl: 300, count: 14, speed: 6, size: 0.14 })
      c.fx({ kind: 'text', pos: [c.caster.pos[0], c.caster.pos[1] + 1.45, 0], color: '#fde047', ttl: 800, text: '🐟 鯛魚燒！-9%' })
    },
  },
})

set('hina.s2', '#f472b6', {
  k: 'custom',
  name: '韻律彩帶圓舞旋風突進',
  cd: 2100,
  startup: 85,
  active: 320,
  recovery: 195,
  dmg: 12.0,
  kb: 14.0,
  radius: 2.8,
  hitbox: true,
  hooks: {
    onActive(c: SkillContext) {
      c.setVelocity(c.forward[0] * 16, 2.0, 0)
      c.fx({ kind: 'ring', pos: [...c.caster.pos], color: '#f472b6', ttl: 380, radius: 2.85, plane: 'vertical' })
      c.fx({ kind: 'slash', pos: [...c.caster.pos], yaw: 0, plane: 'horizontal', color: '#fde047', ttl: 300, radius: 2.7 })
      c.shake(0.32)
    },
    onTick(c: SkillContext) {
      if (c.phase === 'active') c.setLocalVelocity(0, null, 15)
    },
  },
})

set('hina.ult', '#f472b6', {
  k: 'custom',
  name: '「全國大賽・努力到最後一刻」彩帶極限連舞',
  cd: 0,
  startup: 170,
  active: 920,
  recovery: 240,
  dmg: 15.0,
  kb: 19.5,
  radius: 3.4,
  hitbox: true,
  hooks: {
    onStart(c: SkillContext) {
      c.scratch.n = 0
      c.scratch._hinaCutin = false
      c.caster.damage = Math.max(0, c.caster.damage - 10)
      c.fx({ kind: 'ring', pos: [...c.caster.pos], color: '#f472b6', ttl: 500, radius: 3.8, plane: 'vertical' })
    },
    onHit(c: SkillContext, tgt: FighterState) {
      if (!c.scratch._hinaCutin) {
        c.scratch._hinaCutin = true
        c.triggerUltCutin(1, [tgt.id])
      }
    },
    onTick(c: SkillContext) {
      if (c.phase !== 'active') return
      c.scratch.t = (c.scratch.t ?? 0) - c.dt * 1000
      if (c.scratch.t <= 0 && (c.scratch.n ?? 0) < 6) {
        c.scratch.t = 135
        c.scratch.n = (c.scratch.n ?? 0) + 1
        c.resetHits()
        const tgt = c.nearestEnemy()
        if (tgt) {
          const side = c.scratch.n % 2 ? 1.15 : -1.15
          c.teleport([tgt.pos[0] + side, tgt.pos[1] + 0.35, 0])
          c.setVelocity(-side * 8, 5, 0)
          c.strike()
        } else {
          c.setVelocity(c.forward[0] * 18, 4, 0)
        }
        c.fx({ kind: 'slash', pos: [...c.caster.pos], yaw: c.scratch.n * 0.9, plane: c.scratch.n % 2 ? 'vertical' : 'horizontal', color: c.scratch.n % 2 ? '#f472b6' : '#fde047', ttl: 260, radius: 3.0 })
        c.fx({ kind: 'burst', pos: [...c.caster.pos], color: '#fbcfe8', ttl: 240, count: 14, speed: 7, size: 0.15 })
        c.shake(0.45)
      }
    },
  },
})

// ============================================================================
// 4. 三月七（MARCH 7TH — 《崩壞：星穹鐵道》三命途切換！）
//    0 = 存護・冰（六相冰弓＆護盾反擊）
//    1 = 巡獵・虛數（仙舟雙劍＆拜師強化）
//    2 = 長夜月・記憶冰（召喚憶靈「長夜」！）
// ============================================================================
const pathOf = (id: FighterId): 0 | 1 | 2 => ((marchPath[id] ?? 0) as 0 | 1 | 2)
export const getMarchPath = pathOf
const PATH_META = [
  { name: '❄ 存護・冰', color: '#38bdf8' },
  { name: '⚔ 巡獵・虛數', color: '#facc15' },
  { name: '🌙 長夜月・記憶冰', color: '#818cf8' },
] as const

set('march7th.down', '#38bdf8', {
  k: 'custom',
  name: '命途切換（存護・冰 ⇄ 巡獵・虛數 ⇄ 長夜月）',
  cd: 280,
  startup: 35,
  active: 50,
  recovery: 85,
  dmg: 0,
  kb: 0,
  hooks: {
    onActive(c: SkillContext) {
      const next = ((pathOf(c.caster.id) + 1) % 3) as 0 | 1 | 2
      marchPath[c.caster.id] = next
      const meta = PATH_META[next]
      c.caster.ledgeCd = Math.max(c.caster.ledgeCd, 550)
      c.fx({ kind: 'ring', pos: [...c.caster.pos], color: meta.color, ttl: 340, radius: 1.75, plane: 'vertical' })
      c.fx({ kind: 'burst', pos: [...c.caster.pos], color: meta.color, ttl: 260, count: 12, speed: 5.5, size: 0.14 })
      c.fx({ kind: 'text', pos: [c.caster.pos[0], c.caster.pos[1] + 1.55, 0], color: meta.color, ttl: 950, text: meta.name })
    },
  },
})

set('march7th.s1', '#38bdf8', {
  k: 'custom',
  name: '蓄力六相冰箭／仙舟雙劍氣／長夜星芒（按住拉弓蓄力！）',
  cd: 980,
  startup: 85,
  active: 110,
  recovery: 185,
  dmg: 9.5,
  kb: 11.5,
  hooks: {
    onTick(c: SkillContext) {
      if (c.phase !== 'startup') return
      const col = PATH_META[pathOf(c.caster.id)].color
      c.scratch.cf = (c.scratch.cf ?? 0) - c.dt * 1000
      if (c.scratch.cf <= 0) {
        c.scratch.cf = 120
        c.fx({ kind: 'burst', pos: at(c, 0.25, 0.85), color: c.chargeRatio >= 0.85 ? '#ffffff' : col, ttl: 220, count: 4 + Math.round(c.chargeRatio * 6), speed: 3.5, size: 0.12 })
      }
    },
    onActive(c: SkillContext) {
      const p = pathOf(c.caster.id)
      const r = c.chargeRatio
      const full = r >= 0.85
      if (p === 0) {
        // 存護・冰：按住拉弓蓄力六相冰箭！蓄力越久箭速越快、範圍越大，滿蓄附帶冰爆貫穿！
        c.spawnProjectile({
          pos: at(c, 0.25, 0.9),
          vel: [c.forward[0] * (20 + r * 17), 0, 0],
          radius: 0.38 + r * 0.28,
          ttlMs: 1150 + Math.round(r * 450),
          color: full ? '#bae6fd' : '#38bdf8',
          pierce: r >= 0.55,
          explodeRadius: full ? 2.2 : 0,
          maxRange: 15 + r * 14,
        })
        c.fx({ kind: 'ring', pos: at(c, 0.25, 0.9), color: full ? '#ffffff' : '#bae6fd', ttl: 260, radius: 1.1 + r * 1.1, plane: 'vertical' })
        if (full) c.shake(0.32)
      } else if (p === 1) {
        // 巡獵・虛數：仙舟雙劍三連虛數劍氣（蓄力加速並加粗）
        for (const vy of [-1.4, 0, 1.4]) {
          c.spawnProjectile({
            pos: at(c, 0.25, 0.9),
            vel: [c.forward[0] * (22 + r * 10), vy, 0],
            radius: 0.34 + r * 0.14,
            ttlMs: 950,
            color: '#facc15',
            pierce: full,
            maxRange: 15 + r * 7,
            dmgMult: 0.72,
          })
        }
        c.fx({ kind: 'slash', pos: at(c, 0.25, 1.0), yaw: c.forward[0] > 0 ? Math.PI / 2 : -Math.PI / 2, color: '#facc15', ttl: 220, radius: 1.9 + r * 0.6 })
      } else {
        // 長夜月・記憶冰：追蹤長夜冰晶星芒（滿蓄 3 發齊射！）
        const vys = full ? [-2.4, 0, 2.4] : [-2.0, 2.0]
        for (const vy of vys) {
          c.spawnProjectile({
            pos: at(c, 0.3, 0.85),
            vel: [c.forward[0] * (17 + r * 8), vy, 0],
            radius: 0.42 + r * 0.14,
            ttlMs: 1450,
            color: '#818cf8',
            homing: 4.2,
            explodeRadius: 1.75 + r * 0.6,
            maxRange: 18 + r * 6,
          })
        }
        c.fx({ kind: 'ring', pos: at(c, 0.3, 0.85), color: '#a5b4fc', ttl: 260, radius: 1.4 + r * 0.7, plane: 'vertical' })
      }
    },
  },
})
const mS1Def = getSkill('march7th.s1')
if (mS1Def) mS1Def.charge = { maxMs: 950, damageMult: [1, 2.2], knockbackMult: [1, 1.8] }

set('march7th.side', '#f472b6', {
  k: 'custom',
  name: '相機閃光突進／仙舟雙劍疾刺／霜月瞬步',
  cd: 1300,
  startup: 75,
  active: 250,
  recovery: 195,
  dmg: 11.0,
  kb: 12.5,
  radius: 1.35,
  hitbox: true,
  hooks: {
    onActive(c: SkillContext) {
      const p = pathOf(c.caster.id)
      const col = PATH_META[p].color
      c.setVelocity(c.forward[0] * (p === 1 ? 26 : 21), p === 2 ? 3.5 : 1.5, 0)
      c.fx({ kind: 'ring', pos: at(c, 0.25, 0.8), color: p === 0 ? '#ffffff' : col, ttl: 260, radius: 1.7, plane: 'vertical' })
      if (p === 0) {
        c.fx({ kind: 'text', pos: [c.caster.pos[0], c.caster.pos[1] + 1.45, 0], color: '#bae6fd', ttl: 650, text: '📸 茄子！' })
      } else if (p === 1) {
        c.fx({ kind: 'slash', pos: at(c, 0.2, 1.1), yaw: c.forward[0] > 0 ? Math.PI / 2 : -Math.PI / 2, color: '#facc15', ttl: 220, radius: 2.0 })
      } else {
        c.fx({ kind: 'burst', pos: [...c.caster.pos], color: '#818cf8', ttl: 280, count: 14, speed: 6.5, size: 0.15 })
      }
    },
    onTick(c: SkillContext) {
      if (c.phase === 'active') c.setLocalVelocity(0, null, pathOf(c.caster.id) === 1 ? 24 : 19)
    },
  },
})

set('march7th.up', '#38bdf8', {
  k: 'custom',
  name: '六相冰階躍升',
  cd: 1350,
  startup: 70,
  active: 300,
  recovery: 210,
  dmg: 10.5,
  kb: 12.5,
  radius: 1.45,
  hitbox: true,
  hooks: {
    onActive(c: SkillContext) {
      const col = PATH_META[pathOf(c.caster.id)].color
      c.setVelocity(c.forward[0] * 5.2, 19.5, 0)
      c.fx({ kind: 'ring', pos: [...c.caster.pos], color: col, ttl: 280, radius: 1.7 })
      c.fx({ kind: 'pillar', pos: [c.caster.pos[0], c.caster.pos[1] - 0.5, 0], color: col, ttl: 260, radius: 0.9 })
    },
  },
})

set('march7th.s2', '#38bdf8', {
  k: 'custom',
  name: '可愛即是正義（冰盾反擊／師父請喝茶／召喚憶靈長夜）',
  cd: 2400,
  startup: 90,
  active: 200,
  recovery: 220,
  dmg: 11.0,
  kb: 13.0,
  radius: 2.5,
  hitbox: true,
  hooks: {
    onActive(c: SkillContext) {
      const p = pathOf(c.caster.id)
      if (p === 0) {
        // 存護・冰：六相冰晶護盾（反射＋短暫霸體）＋周圍冰爆
        c.caster.reflectMs = Math.max(c.caster.reflectMs ?? 0, 650)
        c.caster.invulnMs = Math.max(c.caster.invulnMs, 260)
        c.spawnZone([...c.caster.pos], { radius: 2.6, durationMs: 2200, slowFactor: 0.45, color: '#38bdf8', damagePerSec: 4.0 })
        c.fx({ kind: 'ring', pos: [...c.caster.pos], color: '#7dd3fc', ttl: 420, radius: 2.6, plane: 'vertical' })
        c.fx({ kind: 'text', pos: [c.caster.pos[0], c.caster.pos[1] + 1.45, 0], color: '#7dd3fc', ttl: 750, text: '🛡 可愛即是正義！' })
      } else if (p === 1) {
        // 巡獵・虛數：師父請喝茶！回血 7%＋強化虛數雙劍亂舞
        c.caster.damage = Math.max(0, c.caster.damage - 7)
        c.fx({ kind: 'slash', pos: at(c, 0.2, 1.1), yaw: c.forward[0] > 0 ? Math.PI / 2 : -Math.PI / 2, plane: 'horizontal', color: '#facc15', ttl: 260, radius: 2.4 })
        c.fx({ kind: 'slash', pos: at(c, 0.3, 1.1), yaw: c.forward[0] > 0 ? Math.PI / 2 : -Math.PI / 2, plane: 'vertical', color: '#f472b6', ttl: 260, radius: 2.3 })
        c.fx({ kind: 'text', pos: [c.caster.pos[0], c.caster.pos[1] + 1.45, 0], color: '#facc15', ttl: 750, text: '🍵 師父請喝茶！' })
      } else {
        // 長夜月・記憶冰：召喚憶靈「長夜」協同射擊冰霜記憶彈！
        c.spawnSummon({
          kind: 'spirit',
          label: '憶靈・長夜',
          behavior: 'shoot',
          durationMs: 9500,
          fireIntervalMs: 650,
          damage: 7.5,
          kbBase: 9.5,
          kbScaling: 11.0,
          speed: 11.5,
          radius: 0.56,
          color: '#818cf8',
          offset: [-c.forward[0] * 1.1, 1.45, 0],
        })
        c.fx({ kind: 'ring', pos: [...c.caster.pos], color: '#818cf8', ttl: 400, radius: 2.6, plane: 'vertical' })
        c.fx({ kind: 'text', pos: [c.caster.pos[0], c.caster.pos[1] + 1.45, 0], color: '#c7d2fe', ttl: 800, text: '🌙 憶靈・長夜降臨！' })
      }
      c.shake(0.32)
    },
  },
})

set('march7th.ult', '#38bdf8', {
  k: 'custom',
  name: '「冰刻箭雨之時 × 長夜月降臨！」',
  cd: 0,
  startup: 190,
  active: 950,
  recovery: 260,
  dmg: 15.5,
  kb: 19.5,
  radius: 3.4,
  hitbox: true,
  hooks: {
    onStart(c: SkillContext) {
      c.scratch.n = 0
      // 同步召喚憶靈「長夜」助陣，再降下六相冰刻箭雨！
      c.spawnSummon({
        kind: 'spirit',
        label: '憶靈・長夜',
        behavior: 'shoot',
        durationMs: 10000,
        fireIntervalMs: 520,
        damage: 9.0,
        kbBase: 11.0,
        kbScaling: 12.5,
        speed: 12.5,
        radius: 0.62,
        color: '#818cf8',
        offset: [-c.forward[0] * 1.2, 1.5, 0],
      })
      c.fx({ kind: 'ring', pos: [...c.caster.pos], color: '#38bdf8', ttl: 520, radius: 4.0, plane: 'vertical' })
    },
    onTick(c: SkillContext) {
      if (c.phase !== 'active') return
      c.scratch.t = (c.scratch.t ?? 0) - c.dt * 1000
      if (c.scratch.t <= 0 && (c.scratch.n ?? 0) < 7) {
        c.scratch.t = 120
        c.scratch.n = (c.scratch.n ?? 0) + 1
        const tgt = c.nearestEnemy()
        const tx = tgt ? tgt.pos[0] : c.caster.pos[0] + c.forward[0] * 5
        c.spawnProjectile({
          pos: [tx + (Math.random() - 0.5) * 3.4, 12, 0],
          vel: [0, -23, 0],
          radius: 0.62,
          ttlMs: 1150,
          color: c.scratch.n % 2 ? '#38bdf8' : '#818cf8',
          gravity: -10,
          explodeRadius: 2.6,
        })
        c.fx({ kind: 'pillar', pos: [tx, 0, 0], color: c.scratch.n % 2 ? '#7dd3fc' : '#a5b4fc', ttl: 280, radius: 1.2 })
        c.shake(0.45)
      }
    },
  },
})
