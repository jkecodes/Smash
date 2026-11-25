import { getSkill } from './registry'
import { build, type Spec } from './chessSkills'
import type { SkillContext, SkillDef, Vec3 } from '../types'

/**
 * 孤獨搖滾！結束樂隊五人：招式用樂器與音符發動，招式名稱取自原聲帶／劇中曲目
 * （青春コンプレックス、ひとりぼっち東京、ギターと孤独と蒼い惑星、星座になれたら、あのバンド、
 *  転がる岩、君に朝が降る、カラカラ、忘れてやらない、フラッシュバッカー、光の中へ、distortion!!、私だけ幽霊）。
 * 招式內容是依樂器與角色設定推演，並非原作招式。
 */
const at = (c: SkillContext, y: number, fwd: number): Vec3 => {
  const w = c.toWorld([0, y, fwd])
  return [c.caster.pos[0] + w[0], c.caster.pos[1] + w[1], 0]
}
const text = (c: SkillContext, t: string, color: string, ttl = 900) =>
  undefined // 技能名稱不再在頭上冒字（參數保留以相容既有呼叫）
const notes = (c: SkillContext, color: string, n = 3) => {
  for (let i = 0; i < n; i++) c.fx({ kind: 'text', pos: [c.caster.pos[0] + (Math.random() * 2 - 1) * 1.2, c.caster.pos[1] + 0.8 + Math.random() * 1.2, 0], color, ttl: 700, text: Math.random() < 0.5 ? '♪' : '♬' })
}
const every = (c: SkillContext, key: string, ms: number) => {
  c.scratch[key] = (c.scratch[key] ?? 0) - c.dt * 1000
  if (c.scratch[key] > 0) return false
  c.scratch[key] = ms
  return true
}
const custom = (name: string, o: Omit<Extract<Spec, { k: 'custom' }>, 'k' | 'name'>): Spec => ({ k: 'custom', name, ...o })

function set(id: string, color: string, spec: Spec) {
  const base = getSkill(id)
  if (!base) return
  Object.assign(base, build(id, base, color, spec))
}

/** 音符暴雨大招：從天空落下音符，最後環形爆發 */
function concert(id: string, name: string, finale: string, c1: string, c2: string, glyphs: string[], ms: number) {
  const d = getSkill(id)
  if (!d) return
  Object.assign(d, {
    charge: undefined, projectile: undefined, chain: undefined, noAim: undefined, hitbox: undefined,
    name, ultStyle: 'barrage', startupMs: 420, activeMs: ms, recoveryMs: 420,
    damage: 6, knockback: { dir: [0, -0.2, 0.6], base: 8, scaling: 8, hitstunMs: 260 },
    hooks: {
      onStart(c: SkillContext) { text(c, name, c1, 1400) },
      onTick(c: SkillContext) {
        if (c.phase === 'startup') { c.setLocalVelocity(0, null, 0); return }
        if (c.phase !== 'active') return
        c.setLocalVelocity(0, null, 0)
        if (c.phaseMs > ms - 300 && !c.scratch.fin) {
          c.scratch.fin = 1
          text(c, finale, c2, 1300)
          c.fx({ kind: 'ring', pos: [c.caster.pos[0], c.caster.pos[1] + 0.5, 0], color: c1, ttl: 700, radius: 6, plane: 'vertical' })
          for (let i = 0; i < 14; i++) {
            const a = (i / 14) * Math.PI * 2
            c.spawnProjectile({ pos: [c.caster.pos[0], c.caster.pos[1] + 0.8, 0], vel: [Math.cos(a) * 14, Math.sin(a) * 14, 0], radius: 0.5, ttlMs: 700, pierce: true, color: i % 2 ? c1 : c2, maxRange: 10 })
          }
          c.shake(0.45)
        }
        if (!every(c, 't', 60)) return
        for (let k = 0; k < 2; k++) {
          const x = c.caster.pos[0] + (Math.random() * 2 - 1) * 11
          c.spawnProjectile({ pos: [x, c.caster.pos[1] + 8 + Math.random() * 2, 0], vel: [(Math.random() - 0.5) * 2, -(14 + Math.random() * 6), 0], radius: 0.42, ttlMs: 1200, pierce: false, color: Math.random() < 0.5 ? c1 : c2, maxRange: 16 })
        }
        if (Math.random() < 0.3) c.fx({ kind: 'text', pos: [c.caster.pos[0] + (Math.random() * 2 - 1) * 8, c.caster.pos[1] + 4, 0], color: c2, ttl: 800, text: glyphs[Math.floor(Math.random() * glyphs.length)] })
      },
    },
  } as Partial<SkillDef>)
}

// ---------------------------------------------------------------- 後藤一里（吉他）
const PINK = '#f472b6', BLUE = '#38bdf8'
set('bocchi.s1', PINK, custom('ギターと孤独と蒼い惑星（三連音符）', {
  cd: 1700, startup: 130, active: 260, recovery: 280, dmg: 5, kb: 7,
  hooks: {
    onStart(c: SkillContext) { c.scratch.n = 0; text(c, 'ギターと孤独と蒼い惑星', BLUE) },
    onTick(c: SkillContext) {
      if (c.phase !== 'active') { if (c.phase === 'startup') c.setLocalVelocity(0, null, 0); return }
      c.setLocalVelocity(0, null, 0)
      const due = Math.min(3, 1 + Math.floor(c.phaseMs / 90))
      while ((c.scratch.n ?? 0) < due) {
        const i = c.scratch.n ?? 0; c.scratch.n = i + 1
        c.spawnProjectile({ pos: at(c, 0.4, 0.9), vel: [c.forward[0] * 21, (i - 1) * 2.4, 0], radius: 0.4, ttlMs: 800, pierce: false, color: i === 1 ? BLUE : PINK, maxRange: 14 })
        notes(c, i === 1 ? BLUE : PINK, 1)
      }
    },
  },
}))
set('bocchi.side', PINK, { k: 'rush', name: 'ひとりぼっち東京（社恐衝刺）', speed: 19, ms: 420, dmg: 10, radius: 1.3, kb: 10 })
set('bocchi.up', PINK, { k: 'leap', name: 'あのバンド（紙箱彈跳）', vx: 2, vy: 17, dmg: 9, radius: 1.4 })
set('bocchi.down', PINK, { k: 'field', name: 'フラッシュバッカー（融化崩壞）', radius: 2.6, ms: 2200, slow: 0.6, dps: 7, dmg: 9, kb: 9 })
set('bocchi.s2', BLUE, custom('ギターヒーロー（吉他英雄・滑音貫穿）', {
  cd: 3000, startup: 220, active: 160, recovery: 360, dmg: 15, kb: 14,
  hooks: {
    onStart(c: SkillContext) { text(c, 'Guitar Hero！', BLUE, 1100) },
    onActive(c: SkillContext) {
      c.spawnProjectile({ pos: at(c, 0.4, 0.9), vel: [c.forward[0] * 30, 0, 0], radius: 1.1, ttlMs: 700, pierce: true, color: BLUE, maxRange: 22 })
      c.fx({ kind: 'ring', pos: at(c, 0.4, 1), color: PINK, ttl: 400, radius: 2.2, plane: 'vertical' })
      notes(c, BLUE, 5); c.shake(0.25)
    },
  },
}))
concert('bocchi.ult', '《青春コンプレックス》斷弦滑音！', 'ギターヒーロー！', PINK, BLUE, ['♪', '♬', '卍', '★'], 2800)

// ---------------------------------------------------------------- 伊地知虹夏（鼓）
const YEL = '#facc15', ORG = '#fb923c'
set('nijika.s1', YEL, custom('あのバンド（四連鼓點彈）', {
  cd: 1600, startup: 110, active: 340, recovery: 260, dmg: 4, kb: 6,
  hooks: {
    onStart(c: SkillContext) { c.scratch.n = 0; text(c, 'あのバンド', YEL) },
    onTick(c: SkillContext) {
      if (c.phase !== 'active') { if (c.phase === 'startup') c.setLocalVelocity(0, null, 0); return }
      c.setLocalVelocity(0, null, 0)
      const due = Math.min(4, 1 + Math.floor(c.phaseMs / 85))
      while ((c.scratch.n ?? 0) < due) {
        const i = c.scratch.n ?? 0; c.scratch.n = i + 1
        c.spawnProjectile({ pos: at(c, 0.5 + (i % 2) * 0.3, 0.9), vel: [c.forward[0] * 24, 0, 0], radius: 0.36, ttlMs: 700, pierce: false, color: i % 2 ? ORG : YEL, maxRange: 13 })
        c.fx({ kind: 'text', pos: at(c, 1.3, 1.1), color: YEL, ttl: 400, text: i % 2 ? 'ドン' : 'タン' })
      }
    },
  },
}))
set('nijika.side', YEL, { k: 'rush', name: '星座になれたら（流星突進）', speed: 21, ms: 380, dmg: 9, radius: 1.3, kb: 10 })
set('nijika.up', YEL, custom('シンバルクラッシュ（鈸擊升空）', {
  cd: 2200, startup: 110, active: 420, recovery: 300, dmg: 9, kb: 10, radius: 1.5, hitbox: true,
  hooks: {
    onStart(c: SkillContext) { text(c, 'シンバル！', YEL) },
    onActive(c: SkillContext) { c.setLocalVelocity(0, 17, 1.5); c.fx({ kind: 'ring', pos: [c.caster.pos[0], c.caster.pos[1], 0], color: YEL, ttl: 450, radius: 2.2 }); notes(c, YEL, 4) },
  },
}))
set('nijika.down', ORG, custom('バスドラム・ストンプ（地板鼓・震盪波）', {
  cd: 3000, startup: 130, active: 620, recovery: 340, dmg: 7, kb: 12,
  hooks: {
    onStart(c: SkillContext) { c.scratch.n = 0; text(c, '地板當鼓！', ORG, 1000) },
    onTick(c: SkillContext) {
      if (c.phase !== 'active') { if (c.phase === 'startup') c.setLocalVelocity(0, null, 0); return }
      c.setLocalVelocity(0, null, 0)
      const due = Math.min(3, 1 + Math.floor(c.phaseMs / 200)) // 三拍：ドン・ドン・ドドン
      while ((c.scratch.n ?? 0) < due) {
        const i = c.scratch.n ?? 0; c.scratch.n = i + 1
        const foot: Vec3 = [c.caster.pos[0], c.caster.pos[1] - 0.5, 0]
        // 左右各一道貼地震盪波，一拍比一拍大、跑得更遠
        for (const dir of [-1, 1]) c.spawnProjectile({ pos: [foot[0] + dir * 0.6, foot[1], 0], vel: [dir * (13 + i * 3), 0, 0], radius: 0.6 + i * 0.2, ttlMs: 700, pierce: true, color: i === 2 ? '#fde047' : ORG, maxRange: 7 + i * 2.5 })
        c.fx({ kind: 'ring', pos: foot, color: i === 2 ? '#fde047' : ORG, ttl: 450, radius: 2 + i * 1.2 })
        c.fx({ kind: 'burst', pos: foot, color: YEL, ttl: 300, count: 8, speed: 5, size: 0.12 })
        c.fx({ kind: 'text', pos: [foot[0], foot[1] + 1.4, 0], color: ORG, ttl: 450, text: i === 1 ? 'ドン' : i === 2 ? 'ドドン！' : 'ドン' })
        c.shake(0.18 + i * 0.1)
      }
    },
  },
}))
set('nijika.s2', YEL, custom('リズムキープ（穩住節奏・回復）', {
  cd: 4200, startup: 140, active: 120, recovery: 260, dmg: 4, kb: 6, radius: 2.8,
  hooks: {
    onActive(c: SkillContext) {
      c.caster.damage = Math.max(0, c.caster.damage - 10)
      text(c, '1・2・3・4！', YEL, 1100)
      c.fx({ kind: 'ring', pos: [c.caster.pos[0], c.caster.pos[1], 0], color: YEL, ttl: 600, radius: 2.8 })
      notes(c, YEL, 5); c.strike()
    },
  },
}))
concert('nijika.ult', '《星座になれたら》星空下的鼓點', '一起上吧、結束樂隊！', YEL, '#fde68a', ['★', '✦', '♪', 'ドン'], 2800)

// ---------------------------------------------------------------- 山田凉（貝斯）
const SKY = '#38bdf8', DEEP = '#1d4ed8'
set('ryo.s1', SKY, custom('スラップ（Bass Slap・低音拍擊）', {
  cd: 1500, startup: 150, active: 120, recovery: 300, dmg: 12, kb: 15,
  hooks: {
    onStart(c: SkillContext) { text(c, 'SLAP！', SKY, 800) },
    onActive(c: SkillContext) {
      c.spawnProjectile({ pos: at(c, 0.3, 0.8), vel: [c.forward[0] * 20, 0, 0], radius: 1.2, ttlMs: 260, pierce: true, color: SKY, maxRange: 4.5 })
      c.fx({ kind: 'ring', pos: at(c, 0.3, 1.1), color: DEEP, ttl: 300, radius: 1.8, plane: 'vertical' })
      c.fx({ kind: 'burst', pos: at(c, 0.3, 1.1), color: SKY, ttl: 300, count: 10, speed: 5, size: 0.12 })
      c.shake(0.2)
    },
  },
}))
set('ryo.side', SKY, { k: 'rush', name: '下北澤蹭飯（大口吞食衝刺）', speed: 18, ms: 460, dmg: 11, radius: 1.4, kb: 12 })
set('ryo.up', SKY, { k: 'leap', name: '轉がる岩、君に朝が降る（躍起）', vx: 2, vy: 16, dmg: 9, radius: 1.5 })
set('ryo.down', '#65a30d', { k: 'field', name: '野草地雷（吃草陷阱）', radius: 2.8, ms: 2400, slow: 0.55, dps: 7, dmg: 8 })
set('ryo.s2', DEEP, custom('忘れてやらない（重低音三連拍）', {
  cd: 3000, startup: 160, active: 420, recovery: 320, dmg: 8, kb: 11,
  hooks: {
    onStart(c: SkillContext) { c.scratch.n = 0; text(c, '忘れてやらない', DEEP, 1000) },
    onTick(c: SkillContext) {
      if (c.phase !== 'active') { if (c.phase === 'startup') c.setLocalVelocity(0, null, 0); return }
      c.setLocalVelocity(0, null, 0)
      const due = Math.min(3, 1 + Math.floor(c.phaseMs / 140))
      while ((c.scratch.n ?? 0) < due) {
        const i = c.scratch.n ?? 0; c.scratch.n = i + 1
        c.spawnProjectile({ pos: at(c, 0.3, 0.8), vel: [c.forward[0] * (15 + i * 3), 0, 0], radius: 0.9 + i * 0.25, ttlMs: 520, pierce: true, color: i === 2 ? SKY : DEEP, maxRange: 9 + i * 2 })
        c.fx({ kind: 'ring', pos: at(c, 0.3, 1 + i * 0.3), color: DEEP, ttl: 300, radius: 1.5 + i * 0.4, plane: 'vertical' })
        c.shake(0.12)
      }
    },
  },
}))
concert('ryo.ult', '《カラカラ》重低音全開', '音圧、解放！', SKY, DEEP, ['♩', '♪', 'ドゥーン', '𝄢'], 2800)

// ---------------------------------------------------------------- 喜多郁代（吉他・主唱）
const RED = '#ef4444', GOLD = '#fde047'
set('kita.s1', GOLD, custom('光の中へ（追光音符）', {
  cd: 1600, startup: 120, active: 200, recovery: 280, dmg: 6, kb: 8,
  hooks: {
    onStart(c: SkillContext) { text(c, '光の中へ', GOLD) },
    onActive(c: SkillContext) {
      for (const dy of [0.2, 0.7]) c.spawnProjectile({ pos: at(c, dy, 0.9), vel: [c.forward[0] * 19, (dy - 0.45) * 5, 0], radius: 0.42, ttlMs: 900, pierce: false, color: dy > 0.5 ? GOLD : RED, maxRange: 14, homing: 3 })
      notes(c, GOLD, 3); c.fx({ kind: 'ring', pos: at(c, 0.4, 1), color: GOLD, ttl: 300, radius: 1.5, plane: 'vertical' })
    },
  },
}))
set('kita.side', RED, custom('キターン！（閃光突進）', {
  cd: 1900, startup: 100, active: 380, recovery: 280, dmg: 9, kb: 11, radius: 1.4, hitbox: true,
  hooks: {
    onStart(c: SkillContext) {
      text(c, 'キターン！', GOLD, 1000)
      // 起手閃光：光柱＋白色光環
      c.fx({ kind: 'pillar', pos: [c.caster.pos[0], c.caster.pos[1], 0], color: '#fffbeb', ttl: 450, radius: 1.4 })
      c.fx({ kind: 'ring', pos: [c.caster.pos[0], c.caster.pos[1] + 0.5, 0], color: '#fffbeb', ttl: 350, radius: 2.6 })
    },
    onTick(c: SkillContext) {
      if (c.phase !== 'active') return
      c.setLocalVelocity(0, null, 22)
      if (every(c, 'f', 90)) {
        c.resetHits()
        c.fx({ kind: 'burst', pos: [c.caster.pos[0], c.caster.pos[1] + 0.5, 0], color: '#fffbeb', ttl: 300, count: 8, speed: 5, size: 0.14 })
        c.fx({ kind: 'text', pos: [c.caster.pos[0], c.caster.pos[1] + 1.2, 0], color: GOLD, ttl: 500, text: '✦' })
      }
    },
    onEnd(c: SkillContext) {
      // 收招閃光爆發
      const p: Vec3 = [c.caster.pos[0], c.caster.pos[1] + 0.5, 0]
      c.fx({ kind: 'ring', pos: p, color: '#fffbeb', ttl: 500, radius: 3.4 })
      c.fx({ kind: 'burst', pos: p, color: GOLD, ttl: 450, count: 16, speed: 6, size: 0.16 })
      c.spawnProjectile({ pos: p, vel: [0, 0, 0], radius: 0.5, ttlMs: 80, pierce: false, color: GOLD, explodeRadius: 2.4 })
      c.shake(0.2)
    },
  },
}))
set('kita.up', GOLD, { k: 'leap', name: 'ひみつ基地（舞台躍起）', vx: 3, vy: 17, dmg: 8, radius: 1.4 })
set('kita.down', GOLD, { k: 'field', name: '閃光ストロボ（舞台燈）', radius: 2.8, ms: 1800, slow: 0.65, dps: 6, dmg: 9, kb: 9 })
set('kita.s2', RED, custom('distortion!!（破音全方位）', {
  cd: 3200, startup: 150, active: 140, recovery: 320, dmg: 7, kb: 10,
  hooks: {
    onStart(c: SkillContext) { text(c, 'distortion!!', RED, 1100) },
    onActive(c: SkillContext) {
      const p: Vec3 = [c.caster.pos[0], c.caster.pos[1] + 0.6, 0]
      for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI * 2; c.spawnProjectile({ pos: p, vel: [Math.cos(a) * 15, Math.sin(a) * 15, 0], radius: 0.4, ttlMs: 600, pierce: false, color: i % 2 ? RED : GOLD, maxRange: 9 }) }
      c.fx({ kind: 'ring', pos: p, color: RED, ttl: 500, radius: 3 }); notes(c, GOLD, 5); c.shake(0.25)
    },
  },
}))
concert('kita.ult', '《distortion!!》喜多喜多全場點亮', 'キタキタ！', GOLD, RED, ['★', '♪', 'キタ', '✨'], 2800)

// ---------------------------------------------------------------- 廣井菊里（貝斯・酒）
const PUR = '#a855f7', SAKE = '#f9a8d4'
set('kikuri.s1', SAKE, custom('ワンカップ（三連酒瓶拋擲）', {
  cd: 2000, startup: 140, active: 520, recovery: 300, dmg: 9, kb: 11,
  hooks: {
    onStart(c: SkillContext) { c.scratch.n = 0; text(c, 'ワンカップ！', SAKE) },
    onTick(c: SkillContext) {
      if (c.phase !== 'active') { if (c.phase === 'startup') c.setLocalVelocity(0, null, 0); return }
      c.setLocalVelocity(0, null, 0)
      const due = Math.min(3, 1 + Math.floor(c.phaseMs / 200))
      while ((c.scratch.n ?? 0) < due) {
        const i = c.scratch.n ?? 0; c.scratch.n = i + 1
        // 近、中、遠三種拋物線的酒瓶，落地碎裂爆開
        c.spawnProjectile({ pos: at(c, 0.9, 0.5), vel: [c.forward[0] * (8 + i * 4), 8 + (i === 0 ? 1 : 0), 0], radius: 0.45, ttlMs: 1600, pierce: false, color: i === 1 ? '#fbbf24' : '#b45309', gravity: -24, explodeRadius: 2.4 })
        c.fx({ kind: 'text', pos: at(c, 1.4, 0.8), color: SAKE, ttl: 700, text: '🍶' })
        c.fx({ kind: 'burst', pos: at(c, 0.9, 0.6), color: '#fde68a', ttl: 300, count: 6, speed: 3, size: 0.1 })
      }
    },
  },
}))
set('kikuri.side', PUR, custom('醉步（千鳥足突進）', {
  cd: 1900, startup: 110, active: 500, recovery: 300, dmg: 10, kb: 11, radius: 1.4, hitbox: true,
  hooks: {
    onTick(c: SkillContext) {
      if (c.phase !== 'active') return
      c.setLocalVelocity(0, null, 15 + Math.sin(c.phaseMs / 70) * 6)
      if (every(c, 'r', 160)) { c.resetHits(); notes(c, PUR, 1) }
    },
  },
}))
set('kikuri.up', PUR, custom('ハッピースパイラル（幸福螺旋）', {
  cd: 2300, startup: 110, active: 520, recovery: 320, dmg: 9, kb: 10, radius: 1.7, hitbox: true,
  hooks: {
    onStart(c: SkillContext) { text(c, '幸福螺旋', PUR, 1000) },
    onActive(c: SkillContext) { c.setLocalVelocity(0, 18, 2); c.fx({ kind: 'ring', pos: [c.caster.pos[0], c.caster.pos[1], 0], color: PUR, ttl: 500, radius: 2 }) },
    onTick(c: SkillContext) { if (c.phase === 'active' && every(c, 'r', 150)) { c.resetHits(); c.fx({ kind: 'ring', pos: [c.caster.pos[0], c.caster.pos[1], 0], color: SAKE, ttl: 300, radius: 1.6 }) } },
  },
}))
set('kikuri.down', SAKE, { k: 'field', name: 'STRONG −虛無−（酒瓶地雷）', radius: 3.0, ms: 2600, slow: 0.5, dps: 8, dmg: 8 })
set('kikuri.s2', PUR, custom('三味線ベース（撥片音波）', {
  cd: 3000, startup: 200, active: 140, recovery: 340, dmg: 13, kb: 16,
  hooks: {
    onStart(c: SkillContext) { text(c, '三味線ベース', PUR, 1000) },
    onActive(c: SkillContext) {
      for (const a of [-14, 0, 14]) { const r = (a * Math.PI) / 180; c.spawnProjectile({ pos: at(c, 0.4, 0.9), vel: [c.forward[0] * Math.cos(r) * 20, Math.sin(r) * 20, 0], radius: 0.7, ttlMs: 700, pierce: true, color: PUR, maxRange: 15 }) }
      c.fx({ kind: 'ring', pos: at(c, 0.4, 1), color: SAKE, ttl: 400, radius: 2, plane: 'vertical' }); notes(c, PUR, 4); c.shake(0.2)
    },
  },
}))
concert('kikuri.ult', '《私だけ幽霊》幸福螺旋', '乾杯！', PUR, SAKE, ['🍶', '♪', '酒', '♬'], 2800)

// 平衡：五人的特招冷卻縮短 15%（團體戰對上強角色時偏弱）
for (const cid of ['bocchi', 'nijika', 'ryo', 'kita', 'kikuri']) {
  for (const slot of ['s1', 'side', 'up', 'down', 's2']) {
    const d = getSkill(`${cid}.${slot}`)
    if (d?.cooldownMs) d.cooldownMs = Math.round(d.cooldownMs * 0.85)
  }
}
