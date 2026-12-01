import { runtime } from '../runtime'
import { getSkill } from './registry'
import { getMechanic } from '../mechanics'
import { ultThemeOverride } from '../ultScene'
import { useGameStore } from '../store'
import { resolveStage } from '../stages'
import type { SkillContext, SkillDef, Vec3 } from '../types'

/**
 * 《崩壞：星穹鐵道》黃泉（Acheron）——雷屬性・虛無的居合劍客，一襲黑白＋紫藍，大招化為銀白長髮、血色彼岸花。
 * 萌百頁面沒寫技能內容，這裡依參考截圖與遊戲內常見招式名設計（非萌百資料）：
 *  · 特招  雨霽：朝前飛出一道斬擊，沿途灑下血紅花瓣
 *  · 左右＋特招  赤花・疾斬：拔刀居合，瞬間突進斬過去
 *  · 技能 2  結繩：以自己為中心八道雷光呈放射狀斬出（八刃）
 *  · 大招  幻朧「紅色的夢的哭聲」：黑白虛空中血色斬擊連發，最後一刀爆開
 */
const at = (c: SkillContext, y: number, fwd: number): Vec3 => {
  const w = c.toWorld([0, y, fwd])
  return [c.caster.pos[0] + w[0], c.caster.pos[1] + w[1], 0]
}
const yawOf = (c: SkillContext) => Math.atan2(c.forward[0], c.forward[2])
const text = (c: SkillContext, t: string, color: string, ttl = 900) =>
  undefined // 技能名稱不再在頭上冒字（參數保留以相容既有呼叫）
const RED = '#e11d48', PET = '#fb7185'

/** 大招特寫開始時，若殘夢已集滿 → 場景變成黑洞（黑白紅） */
ultThemeOverride.acheron = () => {
  const f = useGameStore.getState().fighters
  for (const id of Object.keys(f)) {
    if (f[id as keyof typeof f]?.character !== 'acheron') continue
    const m = getMechanic(id as never)
    if (m && m.gauge >= 99) return 'blackhole'
  }
  return null
}

/** 殘夢：條滿＝9 層（每層約 11%）；戰技（特招）+1 層並對目標施加「集真赤」標記 */
const addStack = (c: SkillContext, n = 1) => {
  const m = getMechanic(c.caster.id)
  if (m) m.gauge = Math.min(100, m.gauge + n * 11.2)
}
/** 集真赤標記：id → 到期時間（performance.now 毫秒） */
const marks = new Map<string, number>()
const markTarget = (c: SkillContext) => {
  const e = c.nearestEnemy()
  if (!e || Math.hypot(e.pos[0] - c.caster.pos[0], e.pos[1] - c.caster.pos[1]) > 12) return
  marks.set(e.id, runtime.gameMs + 7000)
  c.fx({ kind: 'text', pos: [c.caster.pos[0], c.caster.pos[1] + 2.0, 0], color: RED, ttl: 1000, text: '集真赤' }) // 寫在自己頭上
  c.fx({ kind: 'ring', pos: [e.pos[0], e.pos[1], 0], color: RED, ttl: 600, radius: 1.3, plane: 'vertical' })
}

function rewrite(id: string, patch: Partial<SkillDef>) {
  const d = getSkill(id)
  if (!d) return
  Object.assign(d, { charge: undefined, projectile: undefined, chain: undefined, applyStatus: undefined, hitbox: undefined, noAim: undefined, heavyMs: undefined, pinMs: undefined }, patch)
}

rewrite('acheron.s1', {
  name: '雨霽（戰技：血色斬擊波・集真赤）',
  energyCost: 0, cooldownMs: 1400, startupMs: 120, activeMs: 100, recoveryMs: 300,
  damage: 7, knockback: { dir: [0, 0.25, 1], base: 8, scaling: 9, hitstunMs: 260 },
  hooks: {
    onActive(c: SkillContext) {
      c.spawnProjectile({ pos: at(c, 0.2, 0.9), vel: [c.forward[0] * 24, 0, 0], radius: 0.7, ttlMs: 650, pierce: true, color: RED, maxRange: 12 })
      c.fx({ kind: 'slash', pos: at(c, 0.2, 1.0), yaw: yawOf(c), plane: 'vertical', color: RED, ttl: 280, radius: 2.4 })
      c.fx({ kind: 'burst', pos: at(c, 0.2, 1.2), color: PET, ttl: 520, count: 14, speed: 5, size: 0.16 }) // 花瓣
      // 一道斬擊波（不再三向擴散）；同時 +1 殘夢並施加集真赤
      addStack(c, 1)
      markTarget(c)
    },
  },
})

rewrite('acheron.side', {
  name: '赤花・疾斬（遠距居合突進）',
  energyCost: 0, cooldownMs: 1500, startupMs: 120, activeMs: 280, recoveryMs: 280,
  damage: 11, knockback: { dir: [0, 0.3, 1], base: 11, scaling: 12, hitstunMs: 300 },
  hitbox: { offset: [0, 0.1, 1.3], radius: 1.75 },
  hooks: {
    onStart(c: SkillContext) {
      c.scratch.trailT = 0
    },
    onActive(c: SkillContext) {
      c.setGravityScale(0.15)
      c.setLocalVelocity(0, c.isGrounded() ? 0 : 0.4, 38)
      c.fx({ kind: 'afterimage', pos: [...c.caster.pos], yaw: yawOf(c), color: RED, ttl: 380 })
      c.fx({ kind: 'beam', pos: at(c, 0.1, 1.2), yaw: yawOf(c), length: 8.5, radius: 0.24, color: '#ffffff', ttl: 220 })
      c.fx({ kind: 'slash', pos: at(c, 0.2, 1.6), yaw: yawOf(c), plane: 'horizontal', color: RED, ttl: 280, radius: 2.6 })
    },
    onTick(c: SkillContext) {
      if (c.phase !== 'active') return
      if (c.phaseMs < 210) {
        c.setLocalVelocity(0, c.isGrounded() ? 0 : 0.2, 34)
      }
      c.scratch.trailT = (c.scratch.trailT ?? 0) + c.dt * 1000
      if (c.scratch.trailT >= 75) {
        c.scratch.trailT = 0
        c.fx({ kind: 'afterimage', pos: [...c.caster.pos], yaw: yawOf(c), color: RED, ttl: 280 })
        c.fx({ kind: 'burst', pos: at(c, 0.15, 0.2), color: PET, ttl: 320, count: 5, speed: 3.5, size: 0.14 })
      }
    },
    onEnd(c: SkillContext) {
      c.setGravityScale(1)
      c.setLocalVelocity(0, null, 8)
    },
  },
})

// 上＋特招：逆居合——往斜上方拔刀斬一道，同時朝場地中央衝上去（空中可連用 2 次，場外時方向強制朝內）
rewrite('acheron.up', {
  name: '彼岸・逆居合（斜上突進回場）',
  energyCost: 0, cooldownMs: 1400, startupMs: 70, activeMs: 300, recoveryMs: 220,
  damage: 8, knockback: { dir: [0, 0.9, 0.35], base: 11, scaling: 12 },
  hitbox: { offset: [0, 0.4, 0.8], radius: 1.7 },
  hooks: {
    onStart(c: SkillContext) { c.fx({ kind: 'ring', pos: [...c.caster.pos], color: RED, ttl: 240, radius: 1.3 }) },
    onActive(c: SkillContext) {
      const st = useGameStore.getState()
      const hx = resolveStage(st.stageId, st.stageForm).half.x
      const px = c.caster.pos[0]
      const out = Math.abs(px) > hx - 1.5
      const dirX = out ? -Math.sign(px) : (c.aimX && Math.abs(c.aimX) > 0.3 ? Math.sign(c.aimX) : c.forward[0] >= 0 ? 1 : -1)
      const vx = dirX * (out ? 15 : 9)
      c.setVelocity(vx, out ? 19 : 18, 0)
      c.fx({ kind: 'afterimage', pos: [...c.caster.pos], yaw: Math.atan2(dirX, 0.001), color: RED, ttl: 380 })
      c.fx({ kind: 'slash', pos: at(c, 0.5, 0.5), yaw: yawOf(c), plane: 'vertical', tilt: 0.6, color: RED, ttl: 300, radius: 2.4 })
      c.fx({ kind: 'beam', pos: [...c.caster.pos], yaw: Math.atan2(dirX, 0.001), length: 5, radius: 0.2, color: '#ffffff', ttl: 220 })
      c.fx({ kind: 'burst', pos: [...c.caster.pos], color: PET, ttl: 480, count: 16, speed: 6, size: 0.16 })
    },
    onTick(c: SkillContext) {
      if (c.phase === 'active' && Math.random() < 0.6) c.fx({ kind: 'burst', pos: [...c.caster.pos], color: PET, ttl: 360, count: 2, speed: 1.5, size: 0.12 })
    },
  },
})

rewrite('acheron.s2', {
  name: '結繩（八刃）／殘夢盡染，一刀繚斷',
  energyCost: 0, cooldownMs: 2600, startupMs: 180, activeMs: 520, recoveryMs: 340,
  damage: 5, knockback: { dir: [0, 0.4, 1], base: 7, scaling: 8, radial: true, hitstunMs: 240 },
  hitbox: { offset: [0, 0.1, 0], radius: 2.8, manual: true },
  hooks: {
    onStart(c: SkillContext) {
      c.scratch.k = 0; c.scratch.t = 0
      const d = getSkill('acheron.s2')!
      const m = getMechanic(c.caster.id)
      if (m && m.gauge >= 99) {
        // 殘夢集滿：殘夢盡染・一刀繚斷。推著方向（左右）＝直線斬；不推方向＝大型範圍斬
        m.gauge = 0
        const horiz = Math.abs(c.aimX ?? 0) > 0.5
        c.scratch.mode = horiz ? 'line' : 'aoe'
        d.damage = 17
        d.knockback = { dir: [0, 0.5, 1], base: 14, scaling: 15, radial: !horiz, hitstunMs: 420 }
        text(c, '殘夢盡染，一刀繚斷', RED, 1400)
        c.fx({ kind: 'ring', pos: [c.caster.pos[0], c.caster.pos[1] + 0.5, 0], color: RED, ttl: 600, radius: 3, plane: 'vertical' })
      } else {
        c.scratch.mode = 'ring'
        d.damage = 5
        d.knockback = { dir: [0, 0.4, 1], base: 7, scaling: 8, radial: true, hitstunMs: 240 }
        text(c, '結繩', '#c4b5fd')
      }
    },
    onEnd(c: SkillContext) {
      // 殘夢盡染打完：殘夢歸零（打擊過程中命中會再累積，這裡統一清掉）
      if (c.scratch.mode === 'aoe' || c.scratch.mode === 'line') { const m = getMechanic(c.caster.id); if (m) m.gauge = 0 }
    },
    onTick(c: SkillContext) {
      if (c.phase !== 'active') { if (c.phase === 'startup') c.setLocalVelocity(0, null, 0); return }
      const p = c.caster.pos
      if (c.scratch.mode === 'aoe' || c.scratch.mode === 'line') {
        if (c.scratch.mode === 'line') {
          // 左右集真赤滿「一刀繚斷」：高速居合向前突進移動（前 240ms 疾衝，之後急煞）
          const dashOn = c.phaseMs < 240
          c.setLocalVelocity(0, dashOn ? 0 : null, dashOn ? 32 : 0)
        } else {
          c.setLocalVelocity(0, null, 0)
        }
        if (c.scratch.k >= 1) return
        c.scratch.k = 1
        c.resetHits()
        if (c.scratch.mode === 'aoe') {
          // 大型範圍：以自己為中心的血色圓斬
          c.strike({ offset: [0, 0.2, 0], radius: 6.2 })
          // 大範圍揮刀：往前、往後各橫掃一道超長刀光（沿地面兩側判定）
          for (const side of [1, -1]) for (let i = 1; i <= 5; i++) c.strike({ offset: [0, 0.2, side * i * 1.6], radius: 1.7 })
          for (const side of [1, -1]) {
            const yaw = yawOf(c) + (side < 0 ? Math.PI : 0)
            c.fx({ kind: 'beam', pos: [p[0], p[1] + 0.4, 0], yaw, length: 10, radius: 0.9, color: RED, ttl: 560 })
            c.fx({ kind: 'beam', pos: [p[0], p[1] + 0.4, 0], yaw, length: 10, radius: 0.4, color: '#ffffff', ttl: 460 })
            c.fx({ kind: 'slash', pos: [p[0] + c.forward[0] * side * 3.5, p[1] + 0.7, 0], yaw, plane: 'vertical', color: '#ffffff', ttl: 520, radius: 6 })
          }
          c.fx({ kind: 'ring', pos: [p[0], p[1] + 0.3, 0], color: '#ffffff', ttl: 700, radius: 6.2 })
          c.fx({ kind: 'ring', pos: [p[0], p[1] + 0.3, 0], color: RED, ttl: 800, radius: 4.2, plane: 'vertical' })
          c.fx({ kind: 'burst', pos: [p[0], p[1] + 0.5, 0], color: PET, ttl: 900, count: 46, speed: 11, size: 0.2 })
          // 紅白交錯的放射軌跡
          for (let i = 0; i < 16; i++) {
            const ang = (i / 16) * Math.PI * 2
            c.fx({ kind: 'beam', pos: [p[0], p[1] + 0.4, 0], yaw: ang, length: 7, radius: 0.2, color: i % 2 ? RED : '#ffffff', ttl: 520 })
            c.fx({ kind: 'slash', pos: [p[0] + Math.cos(ang) * 3, p[1] + 0.6 + Math.sin(ang) * 1.5, 0], yaw: ang, plane: 'vertical', color: i % 2 ? '#ffffff' : RED, ttl: 460, radius: 2.4 })
          }
        } else {
          // 直線：朝面向方向貫穿很遠的一條斬線
          for (let i = 0; i <= 9; i++) c.strike({ offset: [0, 0.2, 1 + i * 1.5], radius: 1.5 })
          c.fx({ kind: 'beam', pos: [p[0], p[1] + 0.3, 0], yaw: yawOf(c), length: 16, radius: 0.5, color: '#ffffff', ttl: 420 })
          c.fx({ kind: 'beam', pos: [p[0], p[1] + 0.3, 0], yaw: yawOf(c), length: 16, radius: 0.9, color: RED, ttl: 520 })
          c.fx({ kind: 'slash', pos: at(c, 0.3, 2), yaw: yawOf(c), plane: 'vertical', color: RED, ttl: 460, radius: 4 })
          c.fx({ kind: 'burst', pos: at(c, 0.3, 6), color: PET, ttl: 800, count: 30, speed: 9, size: 0.18 })
          // 紅白交錯的殘影軌跡，沿斬線一路拖出去
          for (let i = 0; i <= 12; i++) {
            const q = at(c, 0.2, 1 + i * 1.3)
            c.fx({ kind: 'afterimage', pos: q, yaw: yawOf(c), color: i % 2 ? '#ffffff' : RED, ttl: 600 })
            c.fx({ kind: 'slash', pos: q, yaw: yawOf(c), plane: 'vertical', color: i % 2 ? RED : '#ffffff', ttl: 420, radius: 1.8 })
          }
        }
        c.shake(0.8)
        return
      }
      c.scratch.t = (c.scratch.t ?? 0) - c.dt * 1000
      if (c.scratch.t > 0 || c.scratch.k >= 8) return
      c.scratch.t = 60
      const k = c.scratch.k++
      const a = (k / 8) * Math.PI * 2
      c.resetHits()
      c.strike()
      c.fx({ kind: 'beam', pos: [p[0], p[1] + 0.3, 0], yaw: a, length: 3.2, radius: 0.12, color: k % 2 ? '#a78bfa' : RED, ttl: 220 })
      c.fx({ kind: 'burst', pos: [p[0] + Math.sin(a) * 2, p[1] + 0.3 + Math.cos(a) * 1.2, 0], color: PET, ttl: 380, count: 6, speed: 3, size: 0.12 })
      c.shake(0.12)
    },
  },
})

// 大招：幻朧「紅色的夢的哭聲」
{
  const d = getSkill('acheron.ult')
  if (d) {
    Object.assign(d, {
      charge: undefined, projectile: undefined, chain: undefined, noAim: undefined, applyStatus: undefined,
      name: '幻朧「紅色的夢的哭聲」', ultStyle: 'barrage',
      startupMs: 460, activeMs: 2400, recoveryMs: 480,
      damage: 7, knockback: { dir: [0, 0.2, 0.8], base: 8, scaling: 9, radial: true, hitstunMs: 260 },
      hitbox: { offset: [0, 0.1, 0], radius: 6, manual: true },
      hooks: {
        onStart(c: SkillContext) {
          // 殘夢集滿（9 層）：終結技強化——斬擊更密、威力更高，並消耗全部殘夢
          const m = getMechanic(c.caster.id)
          const full = !!m && m.gauge >= 99
          if (full && m) m.gauge = 0
          c.scratch.full = full
          d.damage = full ? 10 : 7
          text(c, full ? '紅色的夢的哭聲' : '幻朧', full ? RED : '#a5b4fc', 1500)
          const p: Vec3 = [...c.caster.pos]
          if (full) {
            // 殘夢集滿才有黑洞：黑白紅配色，把周圍的敵人往中心吸
            c.fx({ kind: 'ring', pos: [p[0], p[1] + 3, 0], color: '#ffffff', ttl: 2600, radius: 5.5, plane: 'vertical' })
            c.fx({ kind: 'ring', pos: [p[0], p[1] + 3, 0], color: '#ffffff', ttl: 2600, radius: 5.0, plane: 'vertical' })
            c.fx({ kind: 'ring', pos: [p[0], p[1] + 3, 0], color: RED, ttl: 2600, radius: 3.6, plane: 'vertical' })
            c.fx({ kind: 'burst', pos: [p[0], p[1] + 3, 0], color: '#111111', ttl: 1800, count: 30, speed: 1.2, size: 0.5 })
            c.spawnZone([p[0], p[1] + 0.5, 0], { radius: 7, durationMs: 2400, slowFactor: 0.55, color: '#000000', damagePerSec: 0, pull: 9 })
          } else {
            c.fx({ kind: 'ring', pos: [p[0], p[1] + 2.5, 0], color: '#a5b4fc', ttl: 900, radius: 4, plane: 'vertical' })
            c.fx({ kind: 'ring', pos: [p[0], p[1] + 2.5, 0], color: '#7c3aed', ttl: 900, radius: 2.6, plane: 'vertical' })
          }
        },
        onTick(c: SkillContext) {
          if (c.phase === 'startup') { c.setLocalVelocity(0, null, 0); return }
          if (c.phase !== 'active') return
          c.setLocalVelocity(0, null, 0)
          c.scratch.t = (c.scratch.t ?? 0) - c.dt * 1000
          if (c.scratch.t > 0) return
          c.scratch.t = c.scratch.full ? 150 : 220
          const n = (c.scratch.n = (c.scratch.n ?? 0) + 1)
          c.resetHits()
          c.strike()
          const p = c.caster.pos
          const ang = (n * 2.4) % (Math.PI * 2)
          const A = c.scratch.full ? RED : '#7c3aed', B = c.scratch.full ? '#ffffff' : '#a5b4fc' // 滿＝黑白紅，未滿＝紫藍
          c.fx({ kind: 'beam', pos: [p[0], p[1] + 0.4, 0], yaw: ang, length: 8, radius: 0.18, color: n % 2 ? A : B, ttl: 200 })
          c.fx({ kind: 'slash', pos: [p[0] + Math.cos(ang) * 2.5, p[1] + 1 + Math.sin(ang), 0], yaw: ang, plane: 'vertical', color: A, ttl: 260, radius: 3 })
          c.fx({ kind: 'burst', pos: [p[0], p[1] + 0.6, 0], color: c.scratch.full ? PET : '#c4b5fd', ttl: 700, count: 18, speed: 7, size: 0.18 }) // 血紅花瓣
          c.shake(0.25)
        },
        onEnd(c: SkillContext) {
          if (c.scratch.full) { const m = getMechanic(c.caster.id); if (m) m.gauge = 0 } // 殘夢強化的大招打完歸零
          c.resetHits()
          c.strike()
          const p: Vec3 = [...c.caster.pos]
          c.fx({ kind: 'ring', pos: p, color: '#ffffff', ttl: 700, radius: 6 })
          c.fx({ kind: 'burst', pos: p, color: c.scratch.full ? RED : '#818cf8', ttl: 1000, count: 50, speed: 12, size: 0.22 })
          c.shake(0.7)
          // 集真赤：被標記的對手在最後一擊時再吃一道由上而下的血色斬
          const e = c.nearestEnemy()
          if (e && (marks.get(e.id) ?? 0) > runtime.gameMs) {
            c.spawnProjectile({ pos: [e.pos[0], e.pos[1] + 6, 0], vel: [0, -34, 0], radius: 1.1, ttlMs: 500, pierce: false, color: RED, maxRange: 9 })
            c.fx({ kind: 'pillar', pos: [e.pos[0], e.pos[1], 0], color: RED, ttl: 500, radius: 1.2 })
            marks.delete(e.id)
          }
        },
      },
    } as Partial<SkillDef>)
  }
}
