import { getSkill } from './registry'
import { riding } from '../tortleBridge'
import { startClassmateUltAssist } from '../classmateUltEffect'
import { runtime } from '../runtime'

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
  'reimu.s1': 3.4,
  'blinky.s1': 4.4,
  'duo.s1': 2.4,
  'jinhsi.s1': 2.6,
  'youmu.s1': 2.4,
  'kaoruko.s1': 2.8,
  'akira.s1': 2.8,
  'lumine.s1': 2.4,
  'hutao.s1': 2.8,
  'omnom.s1': 3.0,
  'omnelle.s1': 3.2,
  'crossy.s1': 2.2,
  'ducky.s1': 2.4,
  'tomori.s1': 2.4,
  'anon.s1': 2.4,
  'uika.s1': 2.4,
  'mutsumi.s1': 2.4,
  'sakiko.s1': 2.6,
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
const DUO_MAX = 4
const DUO_REGEN_MS = 1500
const duoAmmo: Record<string, { n: number; t: number }> = {}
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
        // 彈藥制：一次最多 4 顆，每發一次少 1 顆（4→3→2→1），之後隨時間慢慢回復
        const now = performance.now()
        const st = duoAmmo[c.caster.id] ?? (duoAmmo[c.caster.id] = { n: DUO_MAX, t: now })
        const back = Math.floor((now - st.t) / DUO_REGEN_MS)
        if (back > 0) { st.n = Math.min(DUO_MAX, st.n + back); st.t = st.n >= DUO_MAX ? now : st.t + back * DUO_REGEN_MS }
        const shots = Math.max(1, st.n)
        if (st.n >= DUO_MAX) st.t = now
        st.n = Math.max(1, st.n - 1)
        c.fx({ kind: 'text', pos: [c.caster.pos[0], c.caster.pos[1] + 2.9, 0], color: '#58cc02', ttl: 700, size: 0.7, text: `×${shots}` })
        for (let i = 0; i < shots; i++) {
          const dv = (i - (shots - 1) / 2) * 3.2
          if (L.kind === 'es') c.spawnProjectile({ pos: o, vel: [f * 30, dv * 0.5, 0], radius: 0.4, ttlMs: 900, color: L.color })
          else if (L.kind === 'fr') for (const a of [-0.22, 0.22]) c.spawnProjectile({ pos: o, vel: [f * 17 * Math.cos(a), 17 * Math.sin(a) + dv, 0], radius: 0.4, ttlMs: 900, color: L.color })
          else if (L.kind === 'ja') c.spawnProjectile({ pos: o, vel: [f * 12, 3 + dv, 0], radius: 0.42, ttlMs: 1800, color: L.color, homing: 6, maxRange: 22 })
          else if (L.kind === 'ko') c.spawnProjectile({ pos: o, vel: [f * 13, dv * 0.6, 0], radius: 0.95, ttlMs: 1100, color: L.color, pierce: true })
          else if (L.kind === 'de') c.spawnProjectile({ pos: o, vel: [f * 14, 3 + dv, 0], radius: 0.6, ttlMs: 1200, color: L.color, explodeRadius: 3.2, gravity: -6 })
          else for (const vy of [7, 4, 1]) c.spawnProjectile({ pos: o, vel: [f * 13, vy + dv, 0], radius: 0.4, ttlMs: 1300, color: L.color, gravity: -14 })
        }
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
        riding[c.caster.id] = 7500
        c.fx({ kind: 'ring', pos: [...c.caster.pos], color: '#fde047', ttl: 500, radius: 3, plane: 'vertical' })
        c.fx({ kind: 'burst', pos: [...c.caster.pos], color: '#fef9c3', ttl: 500, count: 26, speed: 8, size: 0.2 })
        c.shake(0.4)
      },
    }
  }
}

/**
 * 原作設定強化：
 *  · 胡桃（《原神》往生堂堂主）：「血梅香」突刺與「彼岸蝶舞」附帶火元素灼燒，施放「彼岸蝶舞 (s2)」或「安神秘法 (ult)」時蝶舞回血（回復 8% 損傷）並放出追蹤紅蝶。
 *  · 和栗薰子＆紬凜太郎（《花薰凜然》）：分享與烘焙特製草莓蛋糕（s2）時回復自身 8% 損傷並濺出香甜草莓光彈。
 *  · Om Nom＆Om Nelle（《Cut the Rope》）：吃下星星糖果（s2）時補充體力（回復 7% 損傷）並噴出彈跳糖果星。
 */
{
  for (const id of ['hutao.side', 'hutao.s1', 'hutao.s2']) {
    const d = getSkill(id)
    if (d) d.applyStatus = { kind: 'burn', ms: 1600 }
  }
  for (const id of ['hutao.s2', 'hutao.ult']) {
    const d = getSkill(id)
    if (!d) continue
    const prev = d.hooks?.onActive
    d.hooks = {
      ...d.hooks,
      onActive(c: SkillContext) {
        c.caster.damage = Math.max(0, c.caster.damage - 8)
        for (const a of [-0.3, 0.3]) {
          c.spawnProjectile({
            pos: [c.caster.pos[0] + c.forward[0] * 0.8, c.caster.pos[1] + 0.6, 0],
            vel: [c.forward[0] * 18 * Math.cos(a), 18 * Math.sin(a) + 2, 0],
            radius: 0.42, ttlMs: 1100, color: '#ef4444', homing: 3.4, maxRange: 14,
          })
        }
        prev?.(c)
      },
    }
  }
  for (const id of ['omnom.s2', 'omnelle.s2']) {
    const d = getSkill(id)
    if (!d) continue
    const prev = d.hooks?.onActive
    d.hooks = {
      ...d.hooks,
      onActive(c: SkillContext) {
        c.caster.damage = Math.max(0, c.caster.damage - 8)
        c.fx({ kind: 'text', pos: [c.caster.pos[0], c.caster.pos[1] + 1.3, 0], color: '#f9a8d4', ttl: 800, text: '🍬' })
        prev?.(c)
      },
    }
  }
}

// ============================================================================
// 《薰香花朵凜然綻放》紬凜太郎（rintaro）＆ 和栗薰子（kaoruko）招式調整：
//  · 平常皆為單人作戰（特招／草莓蛋糕回血／花香結界／防反）；不再於平常召喚同學
//  · 千鳥死黨（夏澤朔、宇佐美翔平、依田絢斗）與桔梗閨蜜（保科昴、柚原圓、澤渡亞由美、源千紗、淺倉鈴香）只在大招期間以純特效全員衝入場內聯手攻擊！
// ============================================================================
{
  // 旅行者熒（lumine）：放大招時派蒙也會立刻現身助陣射擊！
  const lumUlt = getSkill('lumine.ult')
  if (lumUlt) {
    const prevStart = lumUlt.hooks?.onStart
    lumUlt.hooks = {
      ...lumUlt.hooks,
      onStart(c: SkillContext) {
        prevStart?.(c)
        const existing = runtime.summons.find((s) => s.owner === c.caster.id && s.label === 'Paimon')
        if (existing) {
          existing.ttlMs = Math.max(existing.ttlMs, 16000)
          existing.fireCdMs = 0
        } else {
          c.spawnSummon({
            kind: 'drone', behavior: 'shoot', label: 'Paimon', durationMs: 16000,
            fireIntervalMs: 950, damage: 7.2, kbBase: 9, kbScaling: 9.5, speed: 12,
            radius: 0.52, color: '#fde047', offset: [-c.forward[0] * 0.9, 1.4, 0],
          })
        }
      },
    }
  }

  // 1. 紬凜太郎（rintaro）技能調整
  const rA1 = getSkill('rintaro.a1')
  if (rA1) { rA1.damage = 6.5; if (rA1.hitbox) rA1.hitbox.radius = 1.25 }
  const rA2 = getSkill('rintaro.a2')
  if (rA2) { rA2.damage = 8.5; if (rA2.hitbox) rA2.hitbox.radius = 1.35 }

  const rS1 = getSkill('rintaro.s1')
  if (rS1) {
    rS1.charge = undefined
    rS1.name = '千鳥威壓・重磅蛋糕盒全壘打（揮拳＋飛出雙層蛋糕彈）'
    rS1.damage = 16.5
    rS1.cooldownMs = 1150
    if (rS1.hitbox) rS1.hitbox.radius = 1.85
    rS1.knockback = { dir: [0, 0.42, 1], base: 15.5, scaling: 15.5 }
    const prevS1 = rS1.hooks?.onActive
    rS1.hooks = {
      ...rS1.hooks,
      onActive(c: SkillContext) {
        prevS1?.(c)
        c.spawnProjectile({
          pos: [c.caster.pos[0] + c.forward[0] * 1.0, c.caster.pos[1] + 0.35, 0],
          vel: [c.forward[0] * (18 + (c.chargeRatio ?? 0) * 6), 2.2, 0],
          radius: 0.58,
          ttlMs: 1100,
          color: '#fda4af',
          gravity: -10,
          explodeRadius: 2.3,
        })
      },
    }
  }

  const rSide = getSkill('rintaro.side')
  if (rSide) {
    rSide.name = '蛋糕職人・高速護身突擊'
    rSide.damage = 13.5
    rSide.cooldownMs = 1400
    rSide.knockback = { dir: [0, 0.45, 1], base: 13.5, scaling: 14 }
  }

  const rDown = getSkill('rintaro.down')
  if (rDown) {
    rDown.name = '千鳥威壓・重踏碎地'
    rDown.damage = 14.5
    rDown.cooldownMs = 1150
    if (rDown.hitbox) rDown.hitbox.radius = 2.3
  }

  const rS2 = getSkill('rintaro.s2')
  if (rS2) {
    rS2.name = '特製草莓鮮奶油蛋糕・暖心出爐'
    rS2.cooldownMs = 1600
    rS2.startupMs = 110
    rS2.activeMs = 120
    rS2.recoveryMs = 240
    rS2.damage = 12
    rS2.hitbox = { offset: [0, 0.2, 0], radius: 2.5 }
    rS2.knockback = { dir: [0, 0.55, 1], base: 12.5, scaling: 12.5, radial: true }
    rS2.hooks = {
      onActive(c: SkillContext) {
        c.caster.damage = Math.max(0, c.caster.damage - 8)
        for (const vx of [-7.5, 7.5]) {
          c.spawnProjectile({
            pos: [c.caster.pos[0], c.caster.pos[1] + 0.85, 0],
            vel: [vx, 6.8, 0],
            radius: 0.48,
            ttlMs: 1050,
            color: '#fda4af',
            gravity: -17,
            explodeRadius: 2.1,
          })
        }
        c.fx({ kind: 'ring', pos: [...c.caster.pos], color: '#fda4af', ttl: 380, radius: 2.6, plane: 'vertical' })
        c.fx({ kind: 'burst', pos: [...c.caster.pos], color: '#fde047', ttl: 320, count: 16, speed: 6.5, size: 0.16 })
        c.shake(0.35)
      },
    }
  }

  const rUlt = getSkill('rintaro.ult')
  if (rUlt) {
    rUlt.name = '「千鳥四天王總進擊・死黨全員助陣！」'
    rUlt.damage = 30
    rUlt.startupMs = 200
    rUlt.activeMs = 520
    rUlt.recoveryMs = 260
    rUlt.hitbox = { offset: [0, 0.3, 0], radius: 4.5 }
    rUlt.knockback = { dir: [0, 0.72, 1], base: 18, scaling: 21, radial: true }
    rUlt.hooks = {
      onStart(c: SkillContext) {
        c.caster.damage = Math.max(0, c.caster.damage - 15)
        startClassmateUltAssist(c.caster.id, 'rintaro', rUlt)
        c.fx({ kind: 'ring', pos: [...c.caster.pos], color: '#38bdf8', ttl: 520, radius: 4.2, plane: 'vertical' })
        c.fx({ kind: 'burst', pos: [...c.caster.pos], color: '#fde047', ttl: 480, count: 24, speed: 9, size: 0.2 })
        c.shake(0.7)
      },
      onActive(c: SkillContext) {
        const tgt = c.nearestEnemy()
        const tx = tgt ? tgt.pos[0] : c.caster.pos[0] + c.forward[0] * 4
        const ty = tgt ? tgt.pos[1] : c.caster.pos[1] + 0.5
        c.fx({ kind: 'pillar', pos: [tx, ty - 0.5, 0], color: '#38bdf8', ttl: 420, radius: 1.6 })
        c.fx({ kind: 'ring', pos: [tx, ty, 0], color: '#4ade80', ttl: 420, radius: 3.6, plane: 'vertical' })
        c.fx({ kind: 'burst', pos: [tx, ty, 0], color: '#f87171', ttl: 460, count: 26, speed: 10, size: 0.2 })
        c.shake(0.85)
      },
    }
  }

  // 2. 和栗薰子（kaoruko）技能調整：平常以蛋糕爆彈、花朵突進與花香結界作戰，只有大招期間五位桔梗閨蜜才衝入場內聯合打人！
  const kA1 = getSkill('kaoruko.a1')
  if (kA1) { kA1.damage = 5.8; if (kA1.hitbox) kA1.hitbox.radius = 1.2 }
  const kA2 = getSkill('kaoruko.a2')
  if (kA2) { kA2.damage = 7.8; if (kA2.hitbox) kA2.hitbox.radius = 1.3 }

  const kS1 = getSkill('kaoruko.s1')
  if (kS1) {
    kS1.name = '愛心草莓蛋糕投擲（拋物線爆裂）'
    kS1.damage = 11.5
    kS1.cooldownMs = 1100
    kS1.hooks = {
      onActive(c: SkillContext) {
        c.spawnProjectile({
          pos: [c.caster.pos[0] + c.forward[0] * 0.85, c.caster.pos[1] + 0.4, 0],
          vel: [c.forward[0] * 14.5, 8.2, 0],
          radius: 0.54,
          ttlMs: 1350,
          color: '#f472b6',
          gravity: -18,
          explodeRadius: 2.2,
        })
        c.fx({ kind: 'ring', pos: [c.caster.pos[0] + c.forward[0] * 0.9, c.caster.pos[1] + 0.35, 0], color: '#f9a8d4', ttl: 260, radius: 1.5, plane: 'vertical' })
      },
    }
  }

  const kSide = getSkill('kaoruko.side')
  if (kSide) {
    kSide.name = '薰香花朵・凜然疾風突進'
    kSide.damage = 12.5
    kSide.cooldownMs = 1350
  }

  const kDown = getSkill('kaoruko.down')
  if (kDown) {
    kDown.name = '凜然花瓣・優雅反擊波'
    kDown.damage = 13
    kDown.cooldownMs = 1050
  }

  const kS2 = getSkill('kaoruko.s2')
  if (kS2) {
    kS2.name = '暖心治癒花香結界'
    kS2.cooldownMs = 1600
    kS2.startupMs = 105
    kS2.activeMs = 120
    kS2.recoveryMs = 235
    kS2.damage = 10.5
    kS2.hitbox = { offset: [0, 0.2, 0], radius: 2.5 }
    kS2.knockback = { dir: [0, 0.58, 1], base: 11.5, scaling: 12, radial: true }
    kS2.hooks = {
      onActive(c: SkillContext) {
        c.caster.damage = Math.max(0, c.caster.damage - 8)
        c.spawnZone([...c.caster.pos], {
          radius: 3.1,
          durationMs: 3600,
          slowFactor: 0.46,
          color: '#f9a8d4',
          damagePerSec: 6.5,
        })
        c.fx({ kind: 'ring', pos: [...c.caster.pos], color: '#f9a8d4', ttl: 380, radius: 2.8, plane: 'vertical' })
        c.fx({ kind: 'burst', pos: [...c.caster.pos], color: '#fbcfe8', ttl: 320, count: 16, speed: 6, size: 0.16 })
        c.shake(0.32)
      },
    }
  }

  const kUlt = getSkill('kaoruko.ult')
  if (kUlt) {
    kUlt.name = '「桔梗五閨蜜全員護駕・凜然百花齊放！」'
    kUlt.damage = 30
    kUlt.startupMs = 200
    kUlt.activeMs = 520
    kUlt.recoveryMs = 260
    kUlt.hitbox = { offset: [0, 0.3, 0], radius: 4.8 }
    kUlt.knockback = { dir: [0, 0.72, 1], base: 18, scaling: 21, radial: true }
    kUlt.hooks = {
      onStart(c: SkillContext) {
        c.caster.damage = Math.max(0, c.caster.damage - 15)
        startClassmateUltAssist(c.caster.id, 'kaoruko', kUlt)
        c.fx({ kind: 'ring', pos: [...c.caster.pos], color: '#f472b6', ttl: 520, radius: 4.5, plane: 'vertical' })
        c.fx({ kind: 'burst', pos: [...c.caster.pos], color: '#fbcfe8', ttl: 480, count: 26, speed: 9.5, size: 0.2 })
        c.shake(0.72)
      },
      onActive(c: SkillContext) {
        const tgt = c.nearestEnemy()
        const tx = tgt ? tgt.pos[0] : c.caster.pos[0] + c.forward[0] * 4
        const ty = tgt ? tgt.pos[1] : c.caster.pos[1] + 0.5
        c.fx({ kind: 'pillar', pos: [tx, ty - 0.5, 0], color: '#f472b6', ttl: 420, radius: 1.7 })
        c.fx({ kind: 'ring', pos: [tx, ty, 0], color: '#fbbf24', ttl: 420, radius: 3.8, plane: 'vertical' })
        c.fx({ kind: 'burst', pos: [tx, ty, 0], color: '#34d399', ttl: 460, count: 28, speed: 10, size: 0.2 })
        c.shake(0.85)
      },
    }
  }
}
