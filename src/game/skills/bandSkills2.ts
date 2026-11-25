import { getSkill } from './registry'
import { build, type Spec } from './chessSkills'
import type { SkillContext } from '../types'

/**
 * 《BanG Dream! It's MyGO!!!!!》與《Ave Mujica》十位樂手、《Happy Wheels》四位角色。
 * 招式依角色設定與萌百／原作特色推演（歌詞吶喊、樂器、面具與花、輪椅／賽格威／腳踏車／購物車），非原作招式。
 */
const custom = (name: string, o: Omit<Extract<Spec, { k: 'custom' }>, 'k' | 'name'>): Spec => ({ k: 'custom', name, ...o })
function set(id: string, color: string, spec: Spec) {
  const base = getSkill(id)
  if (!base) return
  Object.assign(base, build(id, base, color, spec))
}
const heal = (id: string, color: string, name: string, amount: number, cd: number, glyph: string) =>
  set(id, color, custom(name, {
    cd, startup: 130, active: 130, recovery: 260, dmg: 10, kb: 12, radius: 3.1,
    hooks: {
      onActive(c: SkillContext) {
        c.caster.damage = Math.max(0, c.caster.damage - amount)
        c.fx({ kind: 'ring', pos: [c.caster.pos[0], c.caster.pos[1] + 0.4, 0], color, ttl: 600, radius: 3.1 })
        c.fx({ kind: 'burst', pos: [c.caster.pos[0], c.caster.pos[1] + 0.5, 0], color, ttl: 600, count: 20, speed: 5.5, size: 0.2 })
        c.fx({ kind: 'text', pos: [c.caster.pos[0], c.caster.pos[1] + 1, 0], color, ttl: 700, text: glyph })
        c.strike()
      },
    },
  }))

set('tomori.s1', '#77bbdd', { k: 'shots', name: '迷星叫（吶喊音波）', angles: [-7, 0, 7], speed: 23, radius: 0.55, dmg: 8.5, kb: 11.5, pierce: true, cd: 1450 })
set('tomori.side', '#77bbdd', { k: 'rush', name: '羽丘的怪女生（直率衝撞）', speed: 22, ms: 420, dmg: 11, radius: 1.35, kb: 12 })
set('tomori.up', '#77bbdd', { k: 'leap', name: '碧天伴走（仰望天空躍起）', vx: 2.5, vy: 18, dmg: 9.5, radius: 1.45 })
set('tomori.down', '#a5d8f0', { k: 'field', name: '收集癖・小石頭與創可貼陷阱', radius: 3.0, ms: 2800, slow: 0.38, dps: 6.5, dmg: 9 })
set('tomori.s2', '#a5d8f0', { k: 'field', name: '詩超絆（歌詞覺醒・全方位心靈共鳴）', radius: 4.1, ms: 2600, slow: 0.45, dps: 7, dmg: 12.5, kb: 13.5, cd: 3100 })

set('anon.s1', '#ff8899', { k: 'shots', name: '社群貼文連發（按讚愛心彈）', angles: [-9, 0, 9], speed: 21, radius: 0.48, dmg: 8, kb: 9.5, cd: 1500 })
set('anon.side', '#ff8899', { k: 'rush', name: '歸國子女衝刺（Anon Tokyo）', speed: 23, ms: 420, dmg: 11, radius: 1.35, kb: 12 })
set('anon.up', '#ff8899', { k: 'leap', name: '學生會長飛躍', vx: 3, vy: 18, dmg: 9.5, radius: 1.45 })
set('anon.down', '#ffb3c1', { k: 'field', name: '那我呢！（吐槽震波）', radius: 2.9, ms: 1000, slow: 0.25, dps: 6.5, dmg: 12, kb: 13 })
heal('anon.s2', '#ffb3c1', 'ANON TOKYO 時尚秀（C位聚光燈回復＋閃光）', 12, 3800, '♥')

set('rana.s1', '#77dd77', { k: 'shots', name: '貓爪連抓（三道爪風）', angles: [-11, 0, 11], speed: 23, radius: 0.46, dmg: 8, kb: 9.5, cd: 1450 })
set('rana.side', '#77dd77', { k: 'rush', name: '野良猫突襲（無聲撲擊）', speed: 27, ms: 380, dmg: 11, radius: 1.35, kb: 11.5 })
set('rana.up', '#77dd77', { k: 'leap', name: '貓跳（輕巧高跳）', vx: 2.5, vy: 19.5, dmg: 9.5, radius: 1.45 })
set('rana.down', '#86efac', { k: 'field', name: '抹茶芭菲茶碗地雷', radius: 2.7, ms: 3200, slow: 0.4, dps: 6, dmg: 9.5 })
set('rana.s2', '#86efac', custom('有趣的女人（一眼學會・瞬身繞背奇襲）', {
  cd: 3000, startup: 100, active: 260, recovery: 260, dmg: 13.5, kb: 14.5, radius: 1.6, hitbox: true,
  hooks: {
    onActive(c: SkillContext) {
      const e = c.nearestEnemy()
      if (e && Math.abs(e.pos[0] - c.caster.pos[0]) < 8.5 && Math.abs(e.pos[1] - c.caster.pos[1]) < 4.5) {
        const behind = -(e.facing[0] || 1)
        c.teleport([e.pos[0] + behind * 1.1, e.pos[1], 0])
        c.caster.facing = [-behind as -1 | 1, 0]
      }
      c.setLocalVelocity(0, null, 24)
      c.fx({ kind: 'ring', pos: [...c.caster.pos], color: '#77dd77', ttl: 320, radius: 1.9, plane: 'vertical' })
    },
  },
}))

set('soyo.s1', '#ffdd88', { k: 'shots', name: '調停（撥片音波）', angles: [0], speed: 21, radius: 0.68, dmg: 11.5, kb: 11.5, pierce: true, cd: 1400 })
set('soyo.side', '#ffdd88', { k: 'rush', name: '指彈之舞（溫柔逼近）', speed: 21, ms: 430, dmg: 11, radius: 1.35, kb: 12 })
set('soyo.up', '#ffdd88', { k: 'leap', name: '旋身上挑（玩頭髮）', vx: 2.5, vy: 17.5, dmg: 9.5, radius: 1.45 })
set('soyo.down', '#fbbf24', { k: 'field', name: '碇司令的手勢（沉重壓力場）', radius: 3.3, ms: 2800, slow: 0.28, dps: 7.5, dmg: 10.5 })
set('soyo.s2', '#fbbf24', { k: 'field', name: '為什麼要演奏《春日影》！（質問重擊爆發）', radius: 3.6, ms: 750, slow: 0.15, dps: 6, dmg: 16, kb: 17.5, cd: 3100 })

set('taki.s1', '#a5a5d6', { k: 'shots', name: '怪力鼓棒（雙重投擲）', angles: [-5, 5], speed: 23, radius: 0.54, dmg: 9.5, kb: 11.5, pierce: true, cd: 1400 })
set('taki.side', '#7777aa', { k: 'rush', name: '怪力衝撞', speed: 23, ms: 420, dmg: 12, radius: 1.4, kb: 13 })
set('taki.up', '#7777aa', { k: 'leap', name: '鈸擊升空', vx: 2.5, vy: 17.5, dmg: 10, radius: 1.45 })
set('taki.down', '#7777aa', { k: 'field', name: '大鼓踏地（連環震波）', radius: 3.1, ms: 900, slow: 0.25, dps: 7, dmg: 12.5, kb: 13.5 })
set('taki.s2', '#7777aa', { k: 'field', name: '「為什麼我就不行……」（劣等感全力爆發）', radius: 3.7, ms: 850, slow: 0.2, dps: 6, dmg: 15, kb: 16.5, cd: 3100 })

set('uika.s1', '#fbbf24', { k: 'shots', name: '萬壽菊花瓣（悲傷三連彈）', angles: [-13, 0, 13], speed: 21, radius: 0.46, dmg: 8, kb: 9.5, cd: 1500 })
set('uika.side', '#bb9955', { k: 'rush', name: '金毛大狗狗（忠犬突進）', speed: 22, ms: 420, dmg: 11, radius: 1.35, kb: 12 })
set('uika.up', '#bb9955', { k: 'leap', name: '觀星躍起', vx: 2.5, vy: 18, dmg: 9.5, radius: 1.45 })
set('uika.down', '#bb9955', { k: 'field', name: 'sumimi 閃光舞台', radius: 2.9, ms: 2600, slow: 0.38, dps: 6.5, dmg: 9.5 })
set('uika.s2', '#bb9955', { k: 'field', name: 'Doloris・悲傷詠唱', radius: 3.9, ms: 2800, slow: 0.4, dps: 7.5, dmg: 12, kb: 12.5, cd: 3100 })

set('mutsumi.s1', '#d9f99d', { k: 'shots', name: '雛菊飛散（花瓣連射）', angles: [-9, 0, 9], speed: 21, radius: 0.45, dmg: 8, kb: 9.5, cd: 1450 })
set('mutsumi.side', '#779977', { k: 'rush', name: 'Mortis（無聲疾走）', speed: 24, ms: 400, dmg: 11, radius: 1.35, kb: 11.5 })
set('mutsumi.up', '#779977', { k: 'leap', name: '園藝剪・躍起', vx: 2.5, vy: 18, dmg: 9.5, radius: 1.45 })
set('mutsumi.down', '#779977', { k: 'field', name: '小黃瓜菜園（園藝地雷）', radius: 2.9, ms: 3400, slow: 0.4, dps: 6, dmg: 9.5 })
heal('mutsumi.s2', '#779977', 'Mortis 覺醒（雙重人格切換・回復＋人偶震波）', 12, 3800, '❀')

set('umiri.s1', '#ef4444', { k: 'shots', name: '彼岸花低音彈（重低音拍擊）', angles: [0], speed: 20, radius: 0.82, dmg: 12.5, kb: 13, pierce: true, cd: 1450 })
set('umiri.side', '#44778f', { k: 'rush', name: '僱傭兵突擊（支援樂手）', speed: 22.5, ms: 430, dmg: 11.5, radius: 1.38, kb: 13 })
set('umiri.up', '#44778f', { k: 'leap', name: '夾克一躍', vx: 2.5, vy: 17.5, dmg: 9.5, radius: 1.45 })
set('umiri.down', '#335566', { k: 'field', name: '彼岸花地雷（恐懼領域）', radius: 3.1, ms: 3200, slow: 0.35, dps: 7, dmg: 10 })
set('umiri.s2', '#335566', { k: 'field', name: 'Timoris（恐懼共鳴・重低音震波）', radius: 4.0, ms: 2200, slow: 0.28, dps: 9, dmg: 13, kb: 14, cd: 3100 })

set('nyamu.s1', '#f9a8d4', { k: 'shots', name: '喵姆喵姆～♪（美妝粉餅三連發）', angles: [-9, 0, 9], speed: 21.5, radius: 0.46, dmg: 8, kb: 9.5, cd: 1400 })
set('nyamu.side', '#aa4477', { k: 'rush', name: '雙利手連打衝刺', speed: 23, ms: 420, dmg: 11, radius: 1.35, kb: 12 })
set('nyamu.up', '#aa4477', { k: 'leap', name: '蝴蝶躍起', vx: 3, vy: 18, dmg: 9.5, radius: 1.45 })
set('nyamu.down', '#aa4477', { k: 'field', name: '直播打賞地雷', radius: 2.8, ms: 3000, slow: 0.4, dps: 6, dmg: 9.5 })
set('nyamu.s2', '#aa4477', { k: 'field', name: '喵姆親直播（補光燈自拍閃光）', radius: 3.7, ms: 1500, slow: 0.35, dps: 5.5, dmg: 13, kb: 13.5, cd: 3100 })

set('sakiko.s1', '#7799cc', { k: 'shots', name: '鋼琴音符彈（命運和弦連射）', angles: [-9, 0, 9], speed: 21, radius: 0.5, dmg: 8.5, kb: 10, cd: 1500 })
set('sakiko.side', '#7799cc', { k: 'rush', name: '大小姐的突進（請把人生交給我）', speed: 22, ms: 440, dmg: 11.5, radius: 1.38, kb: 12.5 })
set('sakiko.up', '#7799cc', { k: 'leap', name: '離家出走・鋼琴躍起', vx: 2.5, vy: 17.5, dmg: 9.5, radius: 1.45 })
set('sakiko.down', '#7799cc', { k: 'field', name: '黑祥（遺忘深淵領域）', radius: 3.3, ms: 3400, slow: 0.32, dps: 7.5, dmg: 10.5 })
set('sakiko.s2', '#7799cc', { k: 'field', name: 'Oblivionis（白祥↔黑祥・假面舞會遺忘領域）', radius: 4.3, ms: 3000, slow: 0.28, dps: 8.5, dmg: 13.5, kb: 14, cd: 3100 })

set('wheelchair.s1', '#94a3b8', { k: 'shots', name: '輪椅輪子（飛出去的輪胎）', angles: [0], speed: 20, radius: 0.6, dmg: 10, kb: 11, gravity: -6, cd: 1500 })
set('wheelchair.side', '#60a5fa', { k: 'rush', name: '輪椅加速衝撞', speed: 26, ms: 480, dmg: 11, radius: 1.3, kb: 13 })
set('wheelchair.up', '#60a5fa', { k: 'leap', name: '翹輪椅彈跳', vx: 3, vy: 16.5, dmg: 8, radius: 1.4 })
set('wheelchair.down', '#60a5fa', { k: 'field', name: '尖刺陷阱（鋸片地雷）', radius: 2.4, ms: 3200, slow: 0.4, dps: 7, dmg: 8 })
set('wheelchair.s2', '#60a5fa', { k: 'rush', name: '輪椅噴射加速（全速衝刺）', speed: 30, ms: 500, dmg: 12, radius: 1.4, kb: 14, cd: 3400 })

set('segway.s1', '#a16207', { k: 'shots', name: '丟出公事包（拋物線）', angles: [0], speed: 16, radius: 0.55, dmg: 9, kb: 10, explode: 1.6, gravity: -14, cd: 1500 })
set('segway.side', '#facc15', { k: 'rush', name: '賽格威全速衝撞', speed: 28, ms: 520, dmg: 12, radius: 1.3, kb: 14 })
set('segway.up', '#facc15', { k: 'leap', name: '斜坡起飛（騰空）', vx: 3.5, vy: 17, dmg: 8, radius: 1.4 })
set('segway.down', '#facc15', { k: 'field', name: '平衡車急停（甩尾震波）', radius: 3.0, ms: 600, slow: 0.2, dps: 5, dmg: 11 })
set('segway.s2', '#facc15', { k: 'rush', name: '加速模式（高速突擊）', speed: 32, ms: 480, dmg: 11, radius: 1.4, kb: 13, cd: 3400 })

set('dad.s1', '#fbbf24', { k: 'shots', name: '把兒子丟出去（重型投擲）', angles: [0], speed: 17, radius: 0.6, dmg: 13, kb: 14, explode: 2.0, gravity: -12, cd: 2000 })
set('dad.side', '#16a34a', { k: 'rush', name: '腳踏車衝撞', speed: 22, ms: 460, dmg: 12, radius: 1.3, kb: 14 })
set('dad.up', '#16a34a', { k: 'leap', name: '腳踏車跳躍', vx: 2.5, vy: 16, dmg: 9, radius: 1.4 })
set('dad.down', '#16a34a', { k: 'field', name: '兒子地雷（放在地上）', radius: 2.4, ms: 4000, slow: 0.5, dps: 5, dmg: 10 })
heal('dad.s2', '#16a34a', '兒子！快回來！（喊話回復）', 12, 4600, '👦')

set('shopper.s1', '#fbbf24', { k: 'shots', name: '丟出買來的箱子（拋物線）', angles: [-12, 0, 12], speed: 16, radius: 0.5, dmg: 7, kb: 9, gravity: -12, explode: 1.3, cd: 1700 })
set('shopper.side', '#ef4444', { k: 'rush', name: '購物車衝撞', speed: 27, ms: 480, dmg: 11, radius: 1.3, kb: 13 })
set('shopper.up', '#ef4444', { k: 'leap', name: '購物車翹頭彈跳', vx: 3, vy: 16.5, dmg: 8, radius: 1.4 })
set('shopper.down', '#ef4444', { k: 'field', name: '商品散落地雷', radius: 2.8, ms: 3600, slow: 0.45, dps: 5, dmg: 8 })
set('shopper.s2', '#ef4444', { k: 'rush', name: '特價大搶購（加速）', speed: 30, ms: 440, dmg: 10, radius: 1.4, kb: 12, cd: 3400 })

