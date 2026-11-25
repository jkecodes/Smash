import { CHARACTERS } from '../characters'
import { getSkill } from './registry'

/**
 * 平衡補強：統計全角色的技能（傷害＋擊退，不含大招）與體質後，針對偏弱或輕量脆皮角色進行數值、冷卻與空中跳躍次數補強。
 * 補強方式：
 *  1) 墊底／輕量角色提升基礎傷害倍率（最低保底至 1.05~1.18）與抗擊飛重量倍率（最低保底至 0.90~0.98），避免過早被擊飛又打不痛。
 *  2) 把「非控場型」的技能 1 / 側 / 上 / 下特招與重擊的冷卻縮短 10%。
 *  3) 依角色體型／強弱給予額外空中跳躍次數（extraJumps：墊底／超輕量 4＝6段跳、輕量／支援／樂團 3＝5段跳、其餘弱勢保底 2＝4段跳），強化回場與空戰生存力。
 */
const WEAK = 'blinky angelo reimu jinhsi akira ladyfrog omnelle snake omnom miramira saki lumine kotone arisa seija viper frogger kaoruko umi chunli blackbomber tom ben youmu crossy ducky red chuck diddy miku spe suzuka hutao ruri maomao jinshi miyo kiyoka chatgpt claude gemini grok pig minion rayman bocchi nijika ryo kita kikuri tomori anon rana soyo taki uika mutsumi umiri nyamu sakiko wheelchair segway dad shopper'.split(' ')
const MIN_DMG_MULT: Record<string, number> = {
  omnom: 1.06, omnelle: 1.06, crossy: 1.06, ducky: 1.06, frogger: 1.06, ladyfrog: 1.08,
  red: 1.08, chuck: 1.06, diddy: 1.06, miku: 1.1, spe: 1.08, suzuka: 1.08,
  hutao: 1.1, ruri: 1.1, blinky: 1.08, maomao: 1.14, jinshi: 1.15, miyo: 1.16, kiyoka: 1.18,
  kaoruko: 1.12, akira: 1.12, lumine: 1.1, arisa: 1.1, kotone: 1.1, saki: 1.1,
  chatgpt: 1.14, claude: 1.14, gemini: 1.14, grok: 1.15, pig: 1.14, minion: 1.14, rayman: 1.16,
}
const MIN_WEIGHT_MULT: Record<string, number> = {
  omnom: 0.9, omnelle: 0.9, crossy: 0.9, ducky: 0.9, frogger: 0.92, ladyfrog: 0.92,
  red: 0.94, chuck: 0.9, diddy: 0.94, miku: 0.96, spe: 0.98, suzuka: 0.95,
  hutao: 0.95, ruri: 0.98, blinky: 0.96, maomao: 0.96, miyo: 0.98, minion: 0.94, rayman: 0.96,
}
const MIN_EXTRA_JUMPS: Record<string, number> = {
  // 最輕量／短手／純輔助與惡搞角色：extraJumps = 4（共 6 段跳／5 次空中跳）
  crossy: 4, omnom: 4, omnelle: 4, frogger: 4, minion: 4, wheelchair: 4, segway: 4, dad: 4, shopper: 4,
  // 輕量脆皮／非戰鬥型／樂團／支援型角色：extraJumps = 3（共 5 段跳／4 次空中跳）
  tom: 3, ben: 3, ladyfrog: 3, maomao: 3, miyo: 3, jinshi: 3, kiyoka: 3, akira: 3, kaoruko: 3,
  umi: 3, miramira: 3, saki: 3, kotone: 3, miku: 3, bocchi: 3, nijika: 3, ryo: 3, kita: 3, kikuri: 3,
  tomori: 3, anon: 3, rana: 3, soyo: 3, taki: 3, uika: 3, mutsumi: 3, umiri: 3, nyamu: 3, sakiko: 3,
  rayman: 3, pig: 3, arisa: 3,
}
for (const id of WEAK) {
  const ch = CHARACTERS[id as keyof typeof CHARACTERS]
  if (!ch) continue
  const boostedDmg = +((ch.damageMult ?? 1) + 0.06).toFixed(2)
  ch.damageMult = Math.max(boostedDmg, MIN_DMG_MULT[id] ?? 1.05)
  if (MIN_WEIGHT_MULT[id]) {
    ch.weightMult = Math.max(ch.weightMult ?? 1, MIN_WEIGHT_MULT[id])
  }
  ch.extraJumps = Math.max(ch.extraJumps ?? 0, MIN_EXTRA_JUMPS[id] ?? 2)
  for (const [k, sid] of Object.entries(ch.loadout)) {
    if (k === 'ult' || k === 'attack' || k === 'skill2') continue
    const d = getSkill(sid)
    if (d?.cooldownMs) d.cooldownMs = Math.round(d.cooldownMs * 0.9)
  }
}

/**
 * 普攻數值防膨脹校正（避免低 % 開局挨一下普攻就被直接打出場外）：
 * 統一替全角色普攻（A1 / A2）與方向普攻（fTilt / uTilt / dTilt）設下合理上限，
 * 把真正的低血高擊飛斬殺留給蓄力重擊（Smash）與特招／大招。
 */
for (const ch of Object.values(CHARACTERS)) {
  if ((ch.damageMult ?? 1) > 1.24) ch.damageMult = 1.24
  const lo = ch.loadout
  const jab = getSkill(lo.attack)
  if (jab) {
    jab.damage = Math.min(jab.damage, 6.5)
    jab.knockback.base = Math.min(jab.knockback.base, 6.5)
    jab.knockback.scaling = Math.min(jab.knockback.scaling, 7.5)
    if (jab.chain) {
      const a2 = getSkill(jab.chain)
      if (a2) {
        a2.damage = Math.min(a2.damage, 8.5)
        a2.knockback.base = Math.min(a2.knockback.base, 8.0)
        a2.knockback.scaling = Math.min(a2.knockback.scaling, 9.0)
      }
    }
  }
  for (const key of ['attack:side', 'attack:up', 'attack:down'] as const) {
    const t = getSkill(lo[key])
    if (!t) continue
    t.damage = Math.min(t.damage, 9.2)
    t.knockback.base = Math.min(t.knockback.base, 8.2)
    t.knockback.scaling = Math.min(t.knockback.scaling, 9.8)
    if (t.charge) {
      t.charge.damageMult = [t.charge.damageMult[0], Math.min(t.charge.damageMult[1], 1.45)]
      t.charge.knockbackMult = [t.charge.knockbackMult[0], Math.min(t.charge.knockbackMult[1], 1.32)]
    }
  }
}
