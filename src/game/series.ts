import { PARTNERS } from './partners'

/** 角色所屬作品（像大亂鬥一樣，在傷害卡片背面顯示作品圖示浮水印）。沒有授權圖檔，所以用符號代替。 */
export interface Series { name: string; icon: string }
const S = (name: string, icon: string): Series => ({ name, icon })
const TETRIS = S('Tetris', '🧩'), PAC = S('PAC-MAN', '🟡'), MARIO = S('Super Mario', '🍄'), INV = S('Space Invaders', '👾')
const BOMB = S('Bomberman', '💣'), SNAKE = S('Snake', '🐍'), FROG = S('Frogger', '🐸'), DK = S('Donkey Kong', '🦍')
const PONG = S('Pong', '🏓'), ARK = S('Arkanoid', '🧱'), TOUHOU = S('東方Project', '☯️'), SF = S('Street Fighter', '🥋')
const YGO = S('遊戲王', '🃏'), ROPE = S('Cut the Rope', '🍬'), TALK = S('Talking Tom & Friends', '🐱'), CROSSY = S('Crossy Road', '🐔')
const BIRDS = S('Angry Birds', '🐦'), MC = S('Minecraft', '⛏️'), SV = S('Shadowverse', '🧝'), KAGURA = S('神樂鉢', '🐟')
const ICHI = S('魔男伊奇', '🐺'), RURI = S('RuriDragon', '🐉'), WITCH = S('WITCHRIV', '🪡'), JJK = S('咒術迴戰', '♾️')
const MHA = S('我的英雄學院', '⚡'), SHINOBI = S('SHINOBI GOTO', '🥷'), IDOL = S('學園偶像大師', '🎤'), UMA = S('賽馬娘', '🐎')
const KAO = S('薰香花朵凜然綻放', '🍰'), HSR = S('崩壞：星穹鐵道', '🚂'), GI = S('原神', '✨'), ZZZ = S('絕區零', '🦊')
const WW = S('鳴潮', '🌊'), NIKKE = S('勝利女神：妮姬', '🔫'), MOMO = S('百瀨同學的初戀破綻百出', '💌'), JOJO = S('JoJo', '💎')
const DUO = S('Duolingo', '🦉'), RAY = S('Rayman', '🏃'), MYGO = S('BanG Dream! It\'s MyGO!!!!!', '🎸'), MUJ = S('BanG Dream! Ave Mujica', '🎭'), HWL = S('Happy Wheels', '♿')
const LYCO = S('Lycoris Recoil', '☕'), BTR = S('孤獨搖滾！', '🎸')
const MHM = S('我的幸福婚約', '💍'), KUS = S('藥屋少女的呢喃', '🌿')
const AI = S('AI', '🤖'), VOC = S('VOCALOID', '🎵'), BOARD = S('棋類', '♟️'), BLUEBOX = S('青春之箱', '🏸')
const GT = S('守望傳說', '🛡️'), HK = S('空洞騎士', '🪲'), SILK = S('空洞騎士：絲之歌', '🧵'), BLASP = S('Blasphemous', '⛪')
const SPONGE = S('海綿寶寶', '🧽'), SUBWAY = S('Subway Surfers', '🚇'), STS2 = S('Slay the Spire 2', '🗼'), LIMBUS = S('Limbus Company', '🚌'), WELL = S('Well Dweller', '🔥'), SEKIRO = S('隻狼：暗影雙死', '⚔️'), TOS = S('神魔之塔', '💎'), STARBLAST = S('Starblast', '🚀'), DM = S('神偷奶爸', '🌙'), IB = S('Infinity Blade', '⚔️')

const SERIES_OF: Record<string, Series> = {
  tetro: TETRIS, pacman: PAC, mario: MARIO, invader: INV, bomber: BOMB, snake: SNAKE, frogger: FROG, kong: DK, pong: PONG,
  reimu: TOUHOU, marisa: TOUHOU, seija: TOUHOU, youmu: TOUHOU, ryu: SF, chunli: SF, yugi: YGO, kaiba: YGO, omnom: ROPE,
  tom: TALK, ben: TALK, crossy: CROSSY, red: BIRDS, chuck: BIRDS, steve: MC, creeper: MC, arisa: SV, erika: SV,
  chihiro: KAGURA, ichi: ICHI, ruri: RURI, nona: WITCH, gojo: JJK, deku: MHA, yodaka: SHINOBI, saki: IDOL, kotone: IDOL,
  spe: UMA, suzuka: UMA, kaoruko: KAO, stelle: HSR, firefly: HSR, march7th: HSR, lumine: GI, hutao: GI, klee: GI, zhongli: GI, miyabi: ZZZ, ellen: ZZZ,
  rover: WW, jinhsi: WW, rapi: NIKKE, anis: NIKKE, neon: NIKKE, syuen: NIKKE, siren: NIKKE, akira: MOMO, luigi: MARIO, blinky: PAC, diddy: DK, vaus: ARK,
  temari: IDOL, raiden: GI, acheron: HSR, josuke: JOJO, angelo: JOJO, joseph: JOJO, duo: DUO, raloud: WITCH, doh: ARK,
  miku: VOC, teto: VOC, chess: BOARD, xiangqi: BOARD, mahjong: BOARD,
  chisato: LYCO, takina: LYCO, bocchi: BTR, nijika: BTR, ryo: BTR, kita: BTR, kikuri: BTR,
  miyo: MHM, kiyoka: MHM, maomao: KUS, jinshi: KUS, rayman: RAY, minion: DM, tomori: MYGO, anon: MYGO, rana: MYGO, soyo: MYGO, taki: MYGO, uika: MUJ, mutsumi: MUJ, umiri: MUJ, nyamu: MUJ, sakiko: MUJ, wheelchair: HWL, segway: HWL, dad: HWL, shopper: HWL,
  taiki: BLUEBOX, chinatsu: BLUEBOX, hina: BLUEBOX,
  guardian: GT, hkKnight: HK, hornet: SILK, penitent: BLASP, spongebob: SPONGE, patrick: SPONGE,
  jake: SUBWAY, tedlutz: SUBWAY, stsFool: STS2, stsRegent: STS2, stsDefect: STS2, stsNecro: STS2,
  donquixote: LIMBUS, glimmer: WELL, genichiro: SEKIRO, isshin: SEKIRO,
  molly: TOS, sean: TOS, duncan: TOS, nathaniel: TOS, endor: TOS,
  sbOdyssey: STARBLAST, sbX3: STARBLAST, sbBastion: STARBLAST, sbAries: STARBLAST,
  vector: DM,
  raidriar: IB, siris: IB,
  chatgpt: AI, claude: AI, gemini: AI, grok: AI,
}
// 搭檔角色沿用主角色的作品（上面已指定的優先）
for (const p of PARTNERS) if (!SERIES_OF[p.id] && SERIES_OF[p.partnerOf]) SERIES_OF[p.id] = SERIES_OF[p.partnerOf]

export const seriesOf = (id: string): Series | null => SERIES_OF[id] ?? null
