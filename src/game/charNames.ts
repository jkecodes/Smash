import { CHARACTERS } from './characters'
import { useLangStore, type Lang } from './i18n'

/** 角色日文名（官方表記；原作沒有日文名的用片假名音譯）。英文名維持原本的羅馬字。 */
export const CHAR_NAME_JA: Record<string, string> = {
  tetro: 'テトロ', pacman: 'パックマン', mario: 'マリオ', invader: 'インベーダー', bomber: 'ボンバーマン', snake: 'スネーク',
  frogger: 'フロッガー', kong: 'ドンキーコング', pong: 'ポン', reimu: '博麗霊夢', marisa: '霧雨魔理沙', ryu: 'リュウ',
  chunli: '春麗', yugi: '武藤遊戯', kaiba: '海馬瀬人', omnom: 'オム・ノム', tom: 'トム', ben: 'ベン博士',
  crossy: 'ニワトリ', red: 'レッド', steve: 'スティーブ', arisa: 'アリサ', chihiro: '六平千鉱', ichi: 'イチ',
  ruri: '青木瑠璃', nona: 'ノナ', gojo: '五条悟', deku: '緑谷出久', yodaka: '夜鷹', saki: '花海咲季',
  spe: 'スペシャルウィーク', kaoruko: '和栗薫子', stelle: '星', lumine: '蛍', miyabi: '星見雅', rover: '漂泊者',
  rapi: 'ラピ', akira: '百瀬アキラ', kotone: '藤田ことね', hutao: '胡桃', seija: '鬼人正邪', youmu: '魂魄妖夢',
  luigi: 'ルイージ', blinky: 'アカベイ', diddy: 'ディディーコング', creeper: 'クリーパー', chuck: 'チャック',
  suzuka: 'サイレンススズカ', firefly: '流蛍', ellen: 'エレン・ジョー', jinhsi: '今汐', anis: 'アニス', erika: 'エリカ',
  vaus: 'バウス', mino: 'ミノ', ufo: 'ミステリーUFO', blackbomber: 'ブラックボンバー', viper: 'バイパー',
  ladyfrog: 'レディフロッグ', paddle: 'パドル', omnelle: 'オム・ネル', ducky: 'ダッキー', hakuri: '漣伯理',
  desscaras: 'デスカラス', umi: '青木海', miramira: 'ミラミラ', sukuna: '両面宿儺', bakugo: '爆豪勝己', hibari: '雲雀',
  rintaro: '紬凜太郎', hajime: '久我山元', doh: 'ドー', josuke: '東方仗助', angelo: '片桐安十郎', samura: '座村清市',
  sojo: '双城厳一', duo: 'デュオ', raloud: 'ラロード', temari: '月村手毬', raiden: '雷電将軍', acheron: '黄泉',
  miku: '初音ミク', teto: '重音テト', chess: 'チェス', xiangqi: 'シャンチー', mahjong: '麻雀', chisato: '錦木千束',
  takina: '井ノ上たきな', bocchi: '後藤ひとり', nijika: '伊地知虹夏', ryo: '山田リョウ', kita: '喜多郁代',
  kikuri: '廣井きくり', miyo: '斎森美世', kiyoka: '久堂清霞', maomao: '猫猫', jinshi: '壬氏', rayman: 'レイマン',
  minion: 'ミニオン', tomori: '高松燈', anon: '千早愛音', rana: '要楽奈', soyo: '長崎そよ', taki: '椎名立希',
  uika: '三角初華', mutsumi: '若葉睦', umiri: '八幡海鈴', nyamu: '祐天寺にゃむ', sakiko: '豊川祥子',
  wheelchair: '車いすの人', segway: 'セグウェイの人', dad: '無責任なお父さん', shopper: '効率的な買い物客',
  pig: '緑のブタ', neon: 'ネオン', syuen: 'シュエン', klee: 'クレー', zhongli: '鍾離',
  chatgpt: 'ChatGPT', claude: 'Claude', gemini: 'Gemini', grok: 'Grok',
  taiki: '猪股大喜', chinatsu: '鹿野千夏', hina: '蝶野雛', march7th: '三月なのか',
  siren: 'リトルマーメイド', guardian: 'ガーディアン（騎士）', hkKnight: '放浪者（ナイト）', hornet: 'ホーネット',
  penitent: '悔悛者', joseph: 'ジョセフ・ジョースター', spongebob: 'スポンジ・ボブ', patrick: 'パトリック・スター',
  jake: 'ジェイク', tedlutz: 'テッド・ルッツ＆ドッグ', stsFool: 'フール（愚者）', stsRegent: 'リージェント（王太子）',
  stsDefect: 'ディフェクト', stsNecro: 'ネクロバインダー', donquixote: 'ドンキホーテ', glimmer: 'グリマー',
  genichiro: '葦名弦一郎', isshin: '葦名一心',
  molly: 'モリー', sean: 'ショーン', duncan: 'ダンカン', nathaniel: 'ナサニエル', endor: 'アンド',
  sbOdyssey: 'オデッセイ', sbX3: 'シャドウ X-3', sbBastion: 'バスティオン', sbAries: 'アリエス',
  vector: 'ベクター',
  raidriar: 'レイドリアー', siris: 'サイリス',
}

/** 名字裡的中文部分（"MARIO 馬力歐" → "馬力歐"；"博麗靈夢 REIMU" → "博麗靈夢"）；純英文名回傳空字串 */
export function zhPartOf(full: string): string {
  const r = full.replace(/^(?:[A-Za-z0-9.'&!\-・]+\s+)+/, '').replace(/\s+[A-Za-z0-9.'&!\-]+$/, '').trim()
  return /[^\x00-\x7f]/.test(r) ? r : ''
}

/** 角色英文名（"MARIO 馬力歐" → "MARIO"） */
export function engPartOf(id: string): string {
  const full = (CHARACTERS as Record<string, { name: string }>)[id]?.name ?? id.toUpperCase()
  return (full.match(/[A-Za-z][A-Za-z0-9.'&!\- ]*/)?.[0] ?? id.toUpperCase()).trim()
}

/** 依目前語言回傳角色的「本地名稱」：中文＝中文名、日文＝日文名、英文＝沒有（只顯示英文名） */
export function charLocalName(id: string, lang: Lang = useLangStore.getState().lang): string {
  const full = (CHARACTERS as Record<string, { name: string }>)[id]?.name ?? ''
  if (lang === 'ja') return CHAR_NAME_JA[id] ?? zhPartOf(full)
  if (lang === 'en') return ''
  return zhPartOf(full)
}

/** 依目前語言回傳單行顯示名（zh＝中文名或英文、ja＝日文名、en＝英文名） */
export function charDisplayName(id: string, lang: Lang = useLangStore.getState().lang): string {
  return charLocalName(id, lang) || engPartOf(id)
}

/** 完整顯示名（英文名＋本地名）：zh「MARIO 馬力歐」、ja「MARIO マリオ」、en「MARIO」 */
export function charFullName(id: string, lang: Lang = useLangStore.getState().lang): string {
  const full = (CHARACTERS as Record<string, { name: string }>)[id]?.name ?? id.toUpperCase()
  if (lang === 'zh') return full
  const eng = engPartOf(id)
  const loc = charLocalName(id, lang)
  return loc && loc !== eng ? `${eng} ${loc}` : eng
}
