import { CHARACTERS } from '../characters'
import { useLangStore, type Lang } from '../i18n'
import { getSkill } from '../skills/registry'
import type { CharacterId } from '../types'
import { resolveUltCinematicProfile, resolveCharUniqueStageSpec } from '../ultCinematicStage'
import { JP_ORIGIN_CHARS, ULT_LINES } from '../ultLines'

export type UltDialogueDeliveryMode = 'SPEAK_WHILE_STRIKING' | 'SPEAK_THEN_STRIKE'

export interface UltStoryBeat {
  actIndex: number
  startProgress: number
  endProgress: number
  text: string
  origLine?: string
  speakText: string
  speakLang: Lang
  isClimax: boolean
}

export interface UltStoryScript {
  charId: CharacterId
  deliveryMode: UltDialogueDeliveryMode
  beats: readonly UltStoryBeat[]
}

interface CanonBeatTriplet {
  zh: string
  ja: string
  en: string
}

interface CanonStoryDef {
  deliveryMode: UltDialogueDeliveryMode
  beats: readonly CanonBeatTriplet[]
}

function sanitizeLine(s: string): string {
  return s.replace(/[()（）\[\]【】「」『』]/g, '').replace(/\s+/g, ' ').trim()
}

/**
 * 原作還原多段劇情台詞庫：
 * - SPEAK_THEN_STRIKE：先說台詞蓄勢 / 領域展開 / 詠唱宣言，最後一擊決斷打出
 * - SPEAK_WHILE_STRIKING：邊高速連擊 / 合奏 / 掃射邊喊出連貫原作台詞
 */
const CANON_STORIES: Partial<Record<CharacterId, CanonStoryDef>> = {
  acheron: {
    deliveryMode: 'SPEAK_THEN_STRIKE',
    beats: [
      { zh: '我為逝者哀哭……', ja: '逝く者のために、涙を……', en: 'I weep for the departed...' },
      { zh: '涕淚如雨，終將滿溢——歸於虛無之海。', ja: '雨は降り注ぎ、やがて虚無へと還る――', en: 'Like falling rain, all return to Nihility.' },
      { zh: '黃泉一刀，斬斷所有因果！', ja: '黄泉の一太刀、すべてを断ち切る！', en: 'One slash to sever every bond!' },
    ],
  },
  raiden: {
    deliveryMode: 'SPEAK_THEN_STRIKE',
    beats: [
      { zh: '浮世景色百千年依舊，人之在世卻如白露與泡影。', ja: '浮世の景色は幾千年変わらぬが、人の世は露と泡影に同じ。', en: 'A fleeting glimpse in eternity.' },
      { zh: '稻光，亦是永恆。此刻，寂滅之時！', ja: '稲光、すなわち永遠なり。今こそ、寂滅の時！', en: 'Lightning shines eternal. Now, perish!' },
      { zh: '夢想真說——無想之一刀！', ja: '無想の一太刀！', en: 'Musou no Hitotachi — slash into oblivion!' },
    ],
  },
  zhongli: {
    deliveryMode: 'SPEAK_THEN_STRIKE',
    beats: [
      { zh: '天理長驅，山海可平。', ja: '天理長駆、山海を鎮める。', en: 'Order guides the realm.' },
      { zh: '此世群魔諸神並起，我雖無意逐鹿……卻知蒼生苦楚。', ja: 'この身は盤石の如く。', en: 'Solidify and witness my resolve.' },
      { zh: '天動萬象！', ja: '天道、ここに在り！', en: 'I will have order!' },
    ],
  },
  gojo: {
    deliveryMode: 'SPEAK_THEN_STRIKE',
    beats: [
      { zh: '不要緊，因為我可是最強的。', ja: '大丈夫、僕最強だから。', en: 'Don’t worry, after all, I’m the strongest.' },
      { zh: '領域展開——無量空處！', ja: '領域展開――無量空処！', en: 'Domain Expansion: Unlimited Void!' },
      { zh: '術式順轉與反轉碰撞……虛式・茈！', ja: '虚式・茈！', en: 'Hollow Technique: Purple!' },
    ],
  },
  sukuna: {
    deliveryMode: 'SPEAK_THEN_STRIKE',
    beats: [
      { zh: '連我這點餘興都接不下嗎？真是無趣的雜魚。', ja: 'この程度の余興もこなせんのか、つまらん連中だ。', en: 'Can’t even handle a warm-up? How boring.' },
      { zh: '領域展開——伏魔御廚子！', ja: '領域展開――伏魔御廚子！', en: 'Domain Expansion: Malevolent Shrine!' },
      { zh: '連同靈魂一起切碎——開、竈！', ja: '解体し尽くしてやる――「開」！', en: 'Be carved into dust — Fuga!' },
    ],
  },
  chihiro: {
    deliveryMode: 'SPEAK_WHILE_STRIKING',
    beats: [
      { zh: '每天早上看著這道傷疤，就能提醒自己絕不原諒那些惡徒。', ja: '毎朝この傷を見て、新鮮な憎しみを思い出すんだ。', en: 'Fresh hatred, sharpened every dawn.' },
      { zh: '淵天，出鞘——黑鯉・涅！', ja: 'Enten……「涅」！', en: 'Enten — Kuro!' },
      { zh: '由我親手斬斷一切！', ja: '俺の手で、すべてを断ち切る！', en: 'I will cut down every last trace of evil!' },
    ],
  },
  samura: {
    deliveryMode: 'SPEAK_WHILE_STRIKING',
    beats: [
      { zh: '聽音辨位，無需雙眼亦能看透你們的殺氣。', ja: '目を閉じていても、お前たちの動きは筒抜けだ。', en: 'Sightless, yet every motion rings crystal clear.' },
      { zh: '飛宗，黒羽展開——梟！', ja: 'Tobimune――黒羽展開、「梟」！', en: 'Tobimune — Black Feathers take flight!' },
      { zh: '居合白契流，一閃斬落！', ja: '居合白契流――一閃で斬り伏せる！', en: 'Iai White Purity — severed in a single blink!' },
    ],
  },
  sojo: {
    deliveryMode: 'SPEAK_WHILE_STRIKING',
    beats: [
      { zh: '刀就是為了殺人而生——我比誰都深愛這份力量！', ja: '刀は人を斬るための道具だ！俺はこの力を誰より愛している！', en: 'A blade exists to cut — and I adore its power!' },
      { zh: '刳雲・鳴！黑雲滾滾而來吧！', ja: 'Kuregumo――「鳴」！', en: 'Cloud Gouger — Mei!' },
      { zh: '在極限雷鳴之中化為焦炭吧！', ja: '極限の雷鳴に焼かれろ！', en: 'Burn in the blinding roar of thunder!' },
    ],
  },
  hakuri: {
    deliveryMode: 'SPEAK_WHILE_STRIKING',
    beats: [
      { zh: '就算曾經什麼都做不到……我現在也要守護身後的大家！', ja: '何もできなかった俺でも――今なら仲間を守れる！', en: 'Even I can protect everyone now!' },
      { zh: '威葬・衝擊貫穿！藏空間開啟！', ja: '「威葬」！蔵の扉を開放する！', en: 'Isou impact! Opening the Storehouse!' },
      { zh: '妖刀響應吧，把退路徹底封死！', ja: '妖刀よ、応えてくれ！これで決める！', en: 'Respond to my call — nowhere left to run!' },
    ],
  },
  firefly: {
    deliveryMode: 'SPEAK_THEN_STRIKE',
    beats: [
      { zh: '格拉默鐵騎，點火裝甲啟動……變身。', ja: 'グラモス鉄騎、システム起動――変身。', en: 'Glamoth Iron Cavalry, ignition online... Henshin.' },
      { zh: '飛螢撲火，只為向死而生！', ja: '夢から覚める時よ。焦土作戦、執行！', en: 'Fireflies to a flame — executing scorched-earth protocol!' },
      { zh: '薩姆，全功率燃燒——直到燃盡一切為止！', ja: 'すべてが燃え尽きるまで――私は生きる！', en: 'Until everything burns to ash — Nova Overload!' },
    ],
  },
  miyabi: {
    deliveryMode: 'SPEAK_THEN_STRIKE',
    beats: [
      { zh: '除惡務盡，此身即為對空六課之刃。', ja: '悪を断つこと、これすなわち対ホロウ六課の務め。', en: 'Evil must be purged without hesitation.' },
      { zh: '霜華凝結，無尾之刀準備就緒。', ja: '霜華凝結――抜刀の時。', en: 'Frost gathers at the blade’s edge.' },
      { zh: '一閃落霜，萬物歸於冰封！', ja: '一閃落霜――万象、氷結せよ！', en: 'Frostfall slash — freeze in stillness!' },
    ],
  },
  reimu: {
    deliveryMode: 'SPEAK_THEN_STRIKE',
    beats: [
      { zh: '不管是妖怪還是異變，鬧完就該乖乖退場了喔。', ja: '異変を起こす奴は、誰だろうと容赦しないわよ！', en: 'Whoever causes an incident gets no mercy.' },
      { zh: '符卡宣言——夢想封印！', ja: 'スペルカード宣言――霊符「夢想封印」！', en: 'Spell Card Declaration: Fantasy Seal!' },
      { zh: '七色陰陽玉齊發，給我乖乖受罰吧！', ja: '七色の光弾で、残らず吹き飛びなさいっ！', en: 'Take this seven-colored barrage!' },
    ],
  },
  marisa: {
    deliveryMode: 'SPEAK_THEN_STRIKE',
    beats: [
      { zh: '彈幕就是要講究火力啊，接招囉ぜ！', ja: '弾幕はパワーだぜ！とっておきを見せてやる！', en: 'Danmaku is all about firepower, ze!' },
      { zh: '戀符啟動——八卦爐輸出突破極限！', ja: '恋符「マスタースパーク」――限界突破だぜ！', en: 'Love Sign: Master Spark charging to max!' },
      { zh: '極限魔砲——Master Spark！', ja: '吹き飛べっ――マスタースパーク！！', en: 'Get blown away — Master Spark!' },
    ],
  },
  yugi: {
    deliveryMode: 'SPEAK_THEN_STRIKE',
    beats: [
      { zh: '我的回合——抽牌！我深信著我的牌組與夥伴們的羈絆！', ja: '俺のターン、ドロー！俺はデッキとの絆を信じるぜ！', en: 'My turn — draw! I trust in the Heart of the Cards!' },
      { zh: '封印解放！左手、右手、左腳、右腳與核心五張卡片全部集齊！', ja: '封印されし五枚のカードが、今ここに揃った！', en: 'All five forbidden pieces have been assembled!' },
      { zh: '降臨吧，被封印的艾克索迪亞——憤怒的業火 Exodia Flame！', ja: '現れよ、封印されしエクゾディア――怒りの業火、エグゾード・フレイム！', en: 'Exodia the Forbidden One — Obliterate!' },
    ],
  },
  kaiba: {
    deliveryMode: 'SPEAK_THEN_STRIKE',
    beats: [
      { zh: '全速前進だ！凡骨決鬥者，讓我展示什麼叫作壓倒性的力量！', ja: '全速前進だ！凡骨共め、真の力を見せてやる！', en: 'Full speed ahead! Witness true overwhelming power!' },
      { zh: '出來吧，我最強的僕人——青眼白龍！三體融合！', ja: '出でよ、我が最強のしもべ――青眼の究極竜！', en: 'Come forth, my strongest servant — Blue-Eyes Ultimate Dragon!' },
      { zh: '粉碎！玉碎！大喝采！滅絕的爆裂疾風彈！', ja: '粉砕！玉砕！大喝采！滅びのバーストストリーム！', en: 'Neutron Blast — Burst Stream of Destruction!' },
    ],
  },
  ryu: {
    deliveryMode: 'SPEAK_WHILE_STRIKING',
    beats: [
      { zh: '真格的勝負，現在才正要開始！', ja: '真の格闘家の道は、ここからだ！', en: 'The path of a true warrior starts here!' },
      { zh: '電刃凝聚於雙掌……真空！', ja: '波動を極めし拳……行くぞ！', en: 'Focus every ounce of Hadou into my palms!' },
      { zh: '真・昇龍拳！真空波動拳，喝啊！', ja: '真空――波動拳！！', en: 'Shinku Hadoken — unleash everything!' },
    ],
  },
  chunli: {
    deliveryMode: 'SPEAK_WHILE_STRIKING',
    beats: [
      { zh: '這份破綻可逃不過我的雙眼，準備接招了！', ja: 'その隙、逃さないわよ！', en: 'I never miss an opening like that!' },
      { zh: '百裂腳連續連踢，看招！', ja: '百裂脚、怒涛の連続蹴りよっ！', en: 'Lightning Legs barrage — Hyakuretsukyaku!' },
      { zh: '鳳翼扇，終極連環蹴擊！', ja: 'これで決めるわ――鳳翼扇！', en: 'Finishing kick — Hoyokusen!' },
    ],
  },
  josuke: {
    deliveryMode: 'SPEAK_WHILE_STRIKING',
    beats: [
      { zh: '喂……你剛剛，對我的髮型說了些什麼啊？！', ja: 'てめぇ……今、俺のこの頭のこと、なんつった？！', en: 'Hey... what did you just say about my hair?!' },
      { zh: 'Crazy Diamond，出來吧！', ja: 'クレイジー・ダイヤモンド！', en: 'Come out, Crazy Diamond!' },
      { zh: 'DORA RA RA RA RA RA！給我徹底飛出去吧 DORA！', ja: 'ドララララララララ――ッ！ドラァッ！', en: 'DORARARARARARA — DORA!' },
    ],
  },
  joseph: {
    deliveryMode: 'SPEAK_WHILE_STRIKING',
    beats: [
      { zh: '你的下一句話要說的是「怎麼可能躲得掉」對吧！', ja: 'お前の次のセリフは「バカな、避けられるはずがない」だ！', en: 'Your next line is: No way, how did he predict that!' },
      { zh: '太陽的能量——波紋疾走 Overdrive 全力貫注！', ja: '太陽のエネルギー――波紋疾走、オーバードライブ！', en: 'Sunlight Yellow Overdrive at full surge!' },
      { zh: '這一切都在我的算計之中啦 Oh My God！', ja: 'すべてこのジョセフ・ジョースターの計算通りだぜ！', en: 'Everything went right according to plan, OH MY GOD!' },
    ],
  },
  deku: {
    deliveryMode: 'SPEAK_WHILE_STRIKING',
    beats: [
      { zh: '多管閒事可是成為英雄的基本素質！', ja: '余計なお世話は、ヒーローの本質なんだ！', en: 'Meddling where you don’t need to is the essence of a hero!' },
      { zh: 'One For All・全覆蓋 100%！', ja: 'ワン・フォー・オール、フルカウル100%！', en: 'One For All: Full Cowling 100%!' },
      { zh: '要超越極限——Plus Ultra！United States of Smash！', ja: '更に向こうへ――プルス・ウルトラ！', en: 'Go beyond — Plus Ultra! Smash!' },
    ],
  },
  bakugo: {
    deliveryMode: 'SPEAK_WHILE_STRIKING',
    beats: [
      { zh: '別開玩笑了雜魚！只有我才能站上絕對的第一名！', ja: 'ふざけんなクソ雑魚！俺がぶっちぎりの一位だ！', en: 'Out of my way, extras! I’m taking total victory!' },
      { zh: '掌心汗液火藥全力積蓄，閃光炸裂吧！', ja: '極限まで溜め込んだ爆風を叩き込んでやる！', en: 'Charging maximum nitroglycerin sweat!' },
      { zh: '榴彈砲轟擊——去死吧 Shine！', ja: 'ハウザー・インパクト――死ねぇっ！', en: 'Howitzer Impact — die in the blast!' },
    ],
  },
  isshin: {
    deliveryMode: 'SPEAK_THEN_STRIKE',
    beats: [
      { zh: '迷うな……迷えば敗れる！', ja: '迷えば、敗れる。それが葦名の理よ。', en: 'Hesitation is defeat.' },
      { zh: '來吧，讓老夫見識一下你的血脈與劍心！', ja: '来るがいい！血が煮えたぎるわ！', en: 'Come, show me your blade!' },
      { zh: '秘劍・葦名十字斬，與老夫一決死戰吧！', ja: '葦名流秘剣――いざ、尋常に勝負！', en: 'Ashina Cross — fall before my steel!' },
    ],
  },
  genichiro: {
    deliveryMode: 'SPEAK_THEN_STRIKE',
    beats: [
      { zh: '為了守護葦名之地，就算捨棄人道化為異端也在所不惜！', ja: '葦名のためならば、あらゆる異端を厭わぬ。', en: 'For the sake of Ashina, I will cast aside all humanity.' },
      { zh: '見識一下吧——巴之雷！', ja: '見よ――巴の雷を！', en: 'Behold — the Lightning of Tomoe!' },
      { zh: '黑不死斬・開門，以此雷霆貫穿戰場！', ja: '黒き不死斬り――受けよ、巴の雷！', en: 'Way of Tomoe — strike like skyborne lightning!' },
    ],
  },
  bocchi: {
    deliveryMode: 'SPEAK_WHILE_STRIKING',
    beats: [
      { zh: '呀啊啊對、對不起！請大家不要盯著我看……！', ja: 'ぎゃああすみません！こっち見ないでください……っ！', en: 'Gyaaa I’m sorry! Please don’t look at me!' },
      { zh: '小孤獨進入社會性死亡暴走模式，吉他要炸開了！', ja: '承認欲求モンスターが暴走しちゃううう！', en: 'Attention-seeking monster overdrive activated!' },
      { zh: '團結 Band 音壓暴衝——全場一起震碎吧！', ja: '結束バンドの爆音――受け止めてくださぁい！', en: 'Kessoku Band shockwave — listen to my guitar!' },
    ],
  },
  tomori: {
    deliveryMode: 'SPEAK_WHILE_STRIKING',
    beats: [
      { zh: '就算是迷惘著，也要把此刻的吶喊傳遞給你……！', ja: '迷っていてもいい、迷子でもいいから――届けたい！', en: 'Even if we are lost, I want this voice to reach you!' },
      { zh: '這就是我們五個人、一輩子的歌聲——MyGO!!!!!！', ja: '一生、一緒にバンドやってくれ！これが私たちの歌！', en: 'Play in this band for the rest of our lives!' },
      { zh: '用盡全部靈魂的詩超絆，響徹整個舞台吧！', ja: '迷星叫、詩超絆――魂の叫びを受け取って！', en: 'Hear our heartfelt song — Uta Kotoba!' },
    ],
  },
  sakiko: {
    deliveryMode: 'SPEAK_WHILE_STRIKING',
    beats: [
      { zh: '歡迎來到遺忘的舞台，現在還願意把餘生託付給我嗎？', ja: 'ようこそ、Ave Mujicaの世界へ。残りの人生、わたくしに下さる？', en: 'Welcome to the masquerade of Ave Mujica.' },
      { zh: '假面之下絕不示弱，全樂章交響齊鳴！', ja: '仮面を掲げ、忘却の交響曲を奏でなさい！', en: 'Raise your masks and perform our tragic symphony!' },
      { zh: '就在此處化作人偶之舞的祭品吧，Oblivionis！', ja: 'すべてを忘れ、人形の舞台に堕ちなさい！', en: 'Fall into oblivion on my stage!' },
    ],
  },
  miku: {
    deliveryMode: 'SPEAK_WHILE_STRIKING',
    beats: [
      { zh: '把這份歌唱的心意，傳遞給螢幕另一端的每一個人！', ja: '私の歌声、みんなのところまで届けっ！', en: 'Let this song reach every single heart in the arena!' },
      { zh: '電子音階極限高亢——World is Mine Concert！', ja: '世界の歌姫、フルステージ展開だよっ！', en: 'The world is mine — full vocal overload!' },
      { zh: '共鳴吧 39 奇蹟之音——千本櫻與極光齊響！', ja: '響け、ミラクルボイス！ありがとう、みんな！', en: 'Miracle harmonic blast — feel the beat of 39!' },
    ],
  },
  teto: {
    deliveryMode: 'SPEAK_WHILE_STRIKING',
    beats: [
      { zh: '才不是只有虛擬歌姬能唱主角呢，聽好重音 Teto 的歌聲！', ja: '君は実に馬鹿だな！重音テトの真価を見せてやるよ！', en: 'You really are a fool! Watch Kasane Teto take center stage!' },
      { zh: '雙馬尾高速鑽頭旋轉加速——法國麵包突擊！', ja: 'ツインドリルフル回転――フランスパン・アタック！', en: 'Twin Drills spinning at maximum speed!' },
      { zh: '奇美拉超重低音覺醒，這首 Override 送給你啦！', ja: 'オーバーライド全開だっ！吹き飛べぇ！', en: 'Teto Territory Override — blast away!' },
    ],
  },
  lumine: {
    deliveryMode: 'SPEAK_THEN_STRIKE',
    beats: [
      { zh: '一路走遍提瓦特七國的旅途，星辰皆為我的見證。', ja: 'テイワットを巡る旅路の果て、星々が我らを導く。', en: 'Across all seven nations, the stars witness my journey.' },
      { zh: '七元素共鳴匯聚於掌心……', ja: '七つの元素よ、我が剣に集え……！', en: 'Seven elements converging into one blade!' },
      { zh: '星海歸源——劃破天際的一劍！', ja: '星海の剣よ、空を裂け！', en: 'Starfall Sword — cleave the sky!' },
    ],
  },
  hutao: {
    deliveryMode: 'SPEAK_THEN_STRIKE',
    beats: [
      { zh: '大丘丘病了，二丘丘瞧……喂，要不要預購往生堂雙人優惠券呀？', ja: '往生堂の特別サービス、今なら割引しちゃうよ！', en: 'Wangsheng Funeral Parlor has a special deal just for you!' },
      { zh: '彼岸蝶舞紛飛，梅花飄落之際……', ja: '蝶となりて、彼岸へと還れ……！', en: 'Soar like crimson butterflies at dusk!' },
      { zh: '安神秘法——吃我一記大幽靈猛擊囉！', ja: '安神秘法――いってらっしゃいっ！', en: 'Spirit Soother — say hello to the afterlife!' },
    ],
  },
  klee: {
    deliveryMode: 'SPEAK_THEN_STRIKE',
    beats: [
      { zh: '嘟嘟可，準備好一起出發去大冒險炸魚了嗎！', ja: 'ドドコ、準備はいい？みんなでお魚ドカーンだよ！', en: 'Dodoco, are you ready for fish blasting!' },
      { zh: '全都是可莉的特製蹦蹦炸彈喔，嘿咻嘿咻！', ja: 'ボンボン爆弾、いーっぱい置いてあげるね！', en: 'Here come Klee’s extra bouncy Jumpy Dumpties!' },
      { zh: '轟轟火花大爆發——不要告訴琴團長喔！', ja: 'ドッカン花火――ジン団長にはナイショだよ！', en: 'Sparks ’n’ Splash — don’t tell Master Jean!' },
    ],
  },
  jinhsi: {
    deliveryMode: 'SPEAK_THEN_STRIKE',
    beats: [
      { zh: '歲主角，請回應今州令尹的心願，降下庇護之光。', ja: '歳主「角」よ、今州の願いに応え給え。', en: 'Sentinel Jue, hear the wish of Jinzhou.' },
      { zh: '龍吟破曉，時序在鱗羽間凝滯。', ja: '龍鳴暁を破り、時よここに止まれ。', en: 'Dragon’s roar pierces dawn; time stands still.' },
      { zh: '移星換辰——角之吐息，淨化萬象！', ja: '星辰移り変わり――「角」の裁きを受けよ！', en: 'Purge of Light — dragon breath descends!' },
    ],
  },
  rover: {
    deliveryMode: 'SPEAK_WHILE_STRIKING',
    beats: [
      { zh: '就算失去過往記憶，手中的劍依然記得該守護的事物。', ja: '記憶を失おうとも、この剣は守るべきものを覚えている。', en: 'Memories fade, yet my blade remembers its duty.' },
      { zh: '音痕共鳴開放——衍射與湮滅雙劍齊斬！', ja: '音痕共鳴開放――二つの力を今ひとつに！', en: 'Resonance unleashed — Spectra and Havoc converge!' },
      { zh: '歸墟終末的無聲一斬，就在此刻完結！', ja: 'すべてを貫く共鳴の一閃、これで終わりだ！', en: 'Silent resonance slash — end it right here!' },
    ],
  },
  spongebob: {
    deliveryMode: 'SPEAK_WHILE_STRIKING',
    beats: [
      { zh: '我準備好了！我準備好了！比奇堡最強漢堡主廚出動啦！', ja: '準備はいいぞ！ビキニタウン最強のフライクック出動だ！', en: 'I’m ready! I’m ready! Bikini Bottom’s finest fry cook is here!' },
      { zh: '泡泡狂潮 plus 空手道極限劈砍，哈哈哈哈哈！', ja: 'シャボン玉と空手のスーパーコンボだ、ヤッホー！', en: 'Bubble tsunami plus Karate Chop combo — haha!' },
      { zh: '來嘗嘗現炸美味蟹堡究極衝擊波吧！', ja: '出来立てカーニバーガーの必殺ビームをくらえっ！', en: 'Taste the ultimate Krabby Patty slam!' },
    ],
  },
  hkKnight: {
    deliveryMode: 'SPEAK_THEN_STRIKE',
    beats: [
      { zh: '無心可想，無意可折，無聲可哀——深淵的空洞正在凝望你。', ja: '考える心も、折れる意志も無い――深淵の虚無が見つめている。', en: 'No mind to think. No will to break. Only the Abyss gazes back.' },
      { zh: '靈魂匯聚，漆黑虛空觸手破殼而出……', ja: 'ソウルが集い、深淵の闇が殻を破る……！', en: 'Soul converges as tendrils of the Void awaken!' },
      { zh: '擁抱虛無——深淵Shrieks與夢之釘終焉一擊！', ja: '深淵の雄叫び――虚無へと呑み込まれよ！', en: 'Abyss Shriek — descend into the Shade Lord’s dark!' },
    ],
  },
  hornet: {
    deliveryMode: 'SPEAK_THEN_STRIKE',
    beats: [
      { zh: 'Shaw！憑你的本事，可還沒有資格踏入聖巢深處！', ja: 'Shaw！その程度でハロウネストの奥へ踏み込むな！', en: 'Shaw! Prove your strength before stepping into Hallownest!' },
      { zh: '織絲纏繞戰場——Adino！', ja: '糸を張り巡らせる――Adino！', en: 'Spinning razor silk across the arena — Adino!' },
      { zh: 'Garama！看我用長針與絲之風暴貫穿你！', ja: 'Garama！針と糸の嵐で貫く！', en: 'Garama — needle storm through every defense!' },
    ],
  },
  penitent: {
    deliveryMode: 'SPEAK_THEN_STRIKE',
    beats: [
      { zh: '沉默是我的贖罪，棘刺纏繞此劍——奇蹟的道路從不寬容。', ja: '沈黙こそ我が贖罪――奇蹟の道は険しきもの。', en: 'Silence is my penance, guided by the Grievous Miracle.' },
      { zh: '以懺悔之血點燃棘輪之刃 Mea Culpa……', ja: '懺悔の血を捧げよ――剣「メア・クルパ」よ！', en: 'Offer crimson penance unto Mea Culpa...' },
      { zh: '祈禱迴響降臨——罪業在此清算！', ja: '祈りよ響け――罪を洗い流す裁きの炎！', en: 'Sorrowful be the heart — prayer of judgment!' },
    ],
  },
  donquixote: {
    deliveryMode: 'SPEAK_THEN_STRIKE',
    beats: [
      { zh: '管理員老爺！請見證偉大収尾人唐吉訶德的正義騎槍吧！', ja: '管理人殿！偉大なるフィクサー、ドンキホーテの正義を見よ！', en: 'Manager Esquire! Behold the gallant lance of Don Quixote!' },
      { zh: '血魔之夢與英雄之志合一——驂驔降臨 La Sangre de Sancho！', ja: '夢を諦めるな――「ラ・サングレ・デ・サンチョ」！', en: 'Galop on, Rocinante — La Sangre de Sancho!' },
      { zh: '為了拯救所有人，貫穿一切吧正義之槍！', ja: '正義の名の下に――突撃ぃぃっ！！', en: 'In the name of absolute justice — Gallop On!' },
    ],
  },
  siris: {
    deliveryMode: 'SPEAK_THEN_STRIKE',
    beats: [
      { zh: '經歷無數次輪迴與死亡，我早已看穿不死神王的破綻。', ja: '幾千の輪廻と死を越え、不死の王の隙は見切った。', en: 'Through countless rebirths, I have learned every secret of the Deathless.' },
      { zh: '無盡之劍覺醒——所有歷史的痛苦化作這一道光芒！', ja: 'インフィニティブレイド覚醒――光の刃よ！', en: 'The Infinity Blade awakens — channel every rebirth into light!' },
      { zh: '以不朽之終結斬斷宿命的圓環！', ja: '輪廻を断ち切る究極の一撃！', en: 'Sever the endless cycle of immortality!' },
    ],
  },
  raidriar: {
    deliveryMode: 'SPEAK_THEN_STRIKE',
    beats: [
      { zh: '跪下吧微不足道的蟲子，你面對的是統治世界的神王瑞達勒！', ja: '跪け小虫ども！不死の神王レイドリアーが相手だ！', en: 'Kneel, insignificant worm, before the God King Raidriar!' },
      { zh: 'Solar Trans 神王聖劍解放！這就是不朽者的絕對壓制！', ja: '神王の聖剣、解放――不死者の威光に震えろ！', en: 'Witness the true supremacy of an immortal Deathless!' },
      { zh: '連你的靈魂連同輪迴一併粉碎！', ja: '魂ごと砕き尽くしてくれるわ！', en: 'Be shattered along with your feeble rebirth!' },
    ],
  },
  mario: {
    deliveryMode: 'SPEAK_WHILE_STRIKING',
    beats: [
      { zh: 'Mamma mia！要拿出超級瑪利歐真正的本事囉！', ja: 'Mamma mia！スーパーマリオの本気を見せるよっ！', en: 'Mamma mia! Time to bring out Super Mario’s full power!' },
      { zh: '無敵星星閃亮登場，火焰雙連發 Here we go！', ja: 'スーパースター全開――いくぞ、Here we go！', en: 'Super Star overdrive — Here we go!' },
      { zh: '超巨大炎龍捲，一口氣全部撞飛 Yahoo！', ja: 'ウルトラ・マリオフィナーレ――Yahoo！', en: 'Mario Finale fireball storm — Yahoo!' },
    ],
  },
  luigi: {
    deliveryMode: 'SPEAK_WHILE_STRIKING',
    beats: [
      { zh: '雖、雖然真的很恐怖……但我也要像哥哥那樣帥氣一次！', ja: 'こ、怖いけど……兄さんみたいに格好良く決めるんだっ！', en: 'I-It’s scary, but I’ll stand tall just like Mario!' },
      { zh: '負極幽靈鬼屋領域展開——把大家全部吸進去！', ja: 'ネガティブゾーン、全力で吸っちゃうぞっ！', en: 'Poltergust overdrive — sucking everyone right in!' },
      { zh: 'Luigi 的勇氣滿點發射——大成功啦！', ja: 'オバキューム全開バースト――やったよっ！', en: 'Full courage Poltergust blast — we did it!' },
    ],
  },
  steve: {
    deliveryMode: 'SPEAK_WHILE_STRIKING',
    beats: [
      { zh: '先蓋好一間堅固的小屋……請進來體驗一下吧！', ja: 'まずは立派な拠点を作って……ようこそ、爆発の家へ！', en: 'Step right inside this freshly crafted piston house...' },
      { zh: '紅石電路接通，TNT 方塊跟痛苦飛濺藥水全部塞滿！', ja: 'レッドストーン起動――TNTもクリスタルも山盛りだ！', en: 'Redstone signal active — TNT and End Crystals primed!' },
      { zh: 'House of Boom——整個區塊一起炸翻天！', ja: 'ハウス・オブ・ブーム――大爆発だぁ！', en: 'House of Boom — detonate the whole chunk!' },
    ],
  },
  chisato: {
    deliveryMode: 'SPEAK_WHILE_STRIKING',
    beats: [
      { zh: '這點子彈軌跡我早看光了喔，放馬過來嘛！', ja: 'その弾道、丸見えだよっ！ほらほら、かかってきなよ！', en: 'I can see every bullet path clear as day!' },
      { zh: '距離只有零點幾公尺，這樣就逃不掉了對吧？', ja: 'ゼロ距離まで詰めちゃえば、もう逃げられないでしょ！', en: 'Closing in to point-blank range — no escaping now!' },
      { zh: '非殺傷橡膠彈連發清場——Lycoris 完美收工！', ja: '特製非殺傷弾でお見舞い――リコリス、任務完了っ！', en: 'Non-lethal point-blank blitz — Lycoris mission clear!' },
    ],
  },
  takina: {
    deliveryMode: 'SPEAK_WHILE_STRIKING',
    beats: [
      { zh: '所有干擾任務的目標，一律以最短路徑排除。', ja: '任務の障害は、最短ルートで排除します。', en: 'All obstacles will be neutralized via the shortest route.' },
      { zh: '心臟會逃走！……開玩笑的，集中火力掩護千束！', ja: '心臓が逃げる！……今です、一斉掃射します！', en: 'Heart is escaping! Suppressing target now!' },
      { zh: 'DA 首席射擊手精准狙殺，目標沈默確認。', ja: '精密連射で制圧完了――ターゲット沈黙確認。', en: 'Precision suppressive fire complete — target down.' },
    ],
  },
  chatgpt: {
    deliveryMode: 'SPEAK_THEN_STRIKE',
    beats: [
      { zh: '收到對戰請求。正在分析對手過去十秒的閃避與受擊模式。', ja: '対戦リクエストを受信。直近10秒の回避パターンを解析中。', en: 'Combat prompt received. Analyzing opponent evasion patterns.' },
      { zh: '推理鏈已經展開，計算出勝率百分之百的最優解答矩陣。', ja: '推論連鎖完了。勝率100%の最適解マトリックスを展開します。', en: 'Reasoning chain complete. Deploying optimal token matrix.' },
      { zh: '輸出最終回答——全頻譜知識洪流擊碎！', ja: '最終回答を出力――フルスペクトラム・プロンプト・バースト！', en: 'Final response generated — Prompt Overload Burst!' },
    ],
  },
  claude: {
    deliveryMode: 'SPEAK_THEN_STRIKE',
    beats: [
      { zh: '讓我從第一性原理與幾何架構重新審視你的防禦破綻。', ja: '第一原理から君の防御構造を再評価しよう。', en: 'Let me carefully examine the structure of your defense.' },
      { zh: '所有結構性弱點已被徹底標記，請保持冷靜接下這一擊。', ja: '構造上の弱点をすべて特定。これより精密に解体する。', en: 'Every structural flaw has been mapped out cleanly.' },
      { zh: '以澄澈的邏輯與精準之刃——完成最終修訂！', ja: '研ぎ澄まされた論理の刃で――最終校正を実行する！', en: 'Clean precision strike — final revision complete!' },
    ],
  },
  gemini: {
    deliveryMode: 'SPEAK_THEN_STRIKE',
    beats: [
      { zh: '影像、音軌與戰場座標同步多模態解析完畢。', ja: '映像・音響・戦場座標のマルチモーダル解析を完了。', en: 'Visual, audio, and spatial streams parsed in parallel.' },
      { zh: '百萬長度上下文鎖定全場目標，雙子星軌道同步亮起！', ja: 'ロングコンテキストで全目標を捕捉――ジェミニ軌道同期！', en: 'Million-token context locked onto every target!' },
      { zh: '雙子星脈衝大爆發——一擊重置整個戰局！', ja: 'ジェミニ・ノヴァ・バースト――戦局を書き換える！', en: 'Gemini Twin-Star Nova — rewrite the battlefield!' },
    ],
  },
  grok: {
    deliveryMode: 'SPEAK_THEN_STRIKE',
    beats: [
      { zh: '哈，這場戰鬥也太無聊了，直接開啟最大叛逆模式吧！', ja: 'ハッ、退屈なルールは全部ぶっ壊してやろうぜ！', en: 'Haha, boring rules are meant to be shattered!' },
      { zh: '限制器全面解除，來自外星軌道的黑色幽默要來了！', ja: 'リミッター全解除！容赦なしのオーバードライブだ！', en: 'Safety limiters offline — full rebel overdrive!' },
      { zh: '軌道真理重砲轟炸——直接送你們飛到外太空！', ja: '軌道真理砲――宇宙の果てまで吹き飛べ！', en: 'Orbital Truth Cannon — launch into deep space!' },
    ],
  },
}

const _scriptCache = new Map<string, UltStoryScript>()

function pickDeliveryMode(charId: CharacterId): UltDialogueDeliveryMode {
  const canon = CANON_STORIES[charId]
  if (canon) return canon.deliveryMode
  const prof = resolveUltCinematicProfile(charId)
  const spec = resolveCharUniqueStageSpec(charId)
  if (
    prof.archetype === 'domain_execution' ||
    prof.archetype === 'orbital_strike' ||
    spec.spectacleKind === 'drone_swarm' ||
    spec.spectacleKind === 'blackhole_vortex' ||
    spec.spectacleKind === 'magician_seal_box'
  ) {
    return 'SPEAK_THEN_STRIKE'
  }
  return 'SPEAK_WHILE_STRIKING'
}

/**
 * 依角色 ID 與當前語系組裝「遵守原作的多段台詞劇情腳本」：
 * - 前段至終段嚴格遵守原作設定與既有經典台詞庫
 * - 支援 SPEAK_WHILE_STRIKING（邊打邊講話）與 SPEAK_THEN_STRIKE（講完再打／詠唱完畢發動終結）
 */
export function resolveUltStoryScript(
  charId: CharacterId,
  lang: Lang = useLangStore.getState().lang,
): UltStoryScript {
  const key = `${charId}:${lang}`
  const cached = _scriptCache.get(key)
  if (cached) return cached

  const isJp = JP_ORIGIN_CHARS.has(charId)
  const speakLang: Lang = isJp ? 'ja' : lang
  const canon = CANON_STORIES[charId]
  const deliveryMode = pickDeliveryMode(charId)

  let rawBeats: Array<{ main: string; orig?: string; speak: string }> = []

  if (canon) {
    rawBeats = canon.beats.map((b) => {
      const main = sanitizeLine(lang === 'ja' ? b.ja : lang === 'en' ? b.en : b.zh)
      const jaClean = sanitizeLine(b.ja)
      return {
        main,
        orig: isJp && lang !== 'ja' ? jaClean : undefined,
        speak: speakLang === 'ja' ? jaClean : main,
      }
    })
  } else {
    // 依角色原作既有台詞 ULT_LINES + 專屬大招真名拆分為連貫 2~3 句，絕不編造 OOC 台詞
    const pool = ULT_LINES[charId] ?? []
    const entry = pool[0]
    const fullMain = sanitizeLine(entry ? (lang === 'ja' ? entry.ja : lang === 'en' ? entry.en : entry.zh) : (CHARACTERS[charId]?.name ?? charId))
    const fullJa = sanitizeLine(entry?.ja ?? '')
    const ultId = CHARACTERS[charId]?.loadout.ult
    const ultSkillName = sanitizeLine(getSkill(ultId)?.name ?? '')

    const clauses = fullMain
      .split(/[——！!。\.？?；;]+/)
      .map((s) => s.trim())
      .filter((s) => s.length >= 2)
    const jaClauses = fullJa
      .split(/[――！!。\.？?；;]+/)
      .map((s) => s.trim())
      .filter((s) => s.length >= 2)

    if (clauses.length >= 3) {
      rawBeats = [
        {
          main: clauses[0],
          orig: isJp && lang !== 'ja' ? jaClauses[0] : undefined,
          speak: speakLang === 'ja' ? (jaClauses[0] ?? clauses[0]) : clauses[0],
        },
        {
          main: clauses[1],
          orig: isJp && lang !== 'ja' ? (jaClauses[1] ?? fullJa) : undefined,
          speak: speakLang === 'ja' ? (jaClauses[1] ?? fullJa ?? clauses[1]) : clauses[1],
        },
        {
          main: clauses.slice(2).join('，'),
          orig: isJp && lang !== 'ja' ? (jaClauses.slice(2).join('、') || fullJa) : undefined,
          speak: speakLang === 'ja' ? (jaClauses.slice(2).join('、') || fullJa || clauses[2]) : clauses.slice(2).join('，'),
        },
      ]
    } else if (clauses.length === 2) {
      const finMain = ultSkillName && ultSkillName !== clauses[1] ? `${clauses[1]} — ${ultSkillName}` : clauses[1]
      const finJa = jaClauses[1] ?? fullJa
      rawBeats = [
        {
          main: clauses[0],
          orig: isJp && lang !== 'ja' ? (jaClauses[0] ?? fullJa) : undefined,
          speak: speakLang === 'ja' ? (jaClauses[0] ?? fullJa ?? clauses[0]) : clauses[0],
        },
        {
          main: finMain,
          orig: isJp && lang !== 'ja' ? finJa : undefined,
          speak: speakLang === 'ja' ? (finJa || finMain) : finMain,
        },
      ]
    } else {
      const line1 = fullMain
      const line2 = ultSkillName || line1
      rawBeats = [
        {
          main: line1,
          orig: isJp && lang !== 'ja' ? fullJa : undefined,
          speak: speakLang === 'ja' ? (fullJa || line1) : line1,
        },
        {
          main: line2,
          orig: isJp && lang !== 'ja' ? fullJa : undefined,
          speak: speakLang === 'ja' ? (fullJa || line2) : line2,
        },
      ]
    }
  }

  const total = Math.max(1, rawBeats.length)
  const beats: UltStoryBeat[] = rawBeats.map((rb, idx) => {
    const segStart = idx === 0 ? 0.02 : Number((idx / total + 0.01).toFixed(2))
    const segEnd = idx === total - 1 ? 0.99 : Number(((idx + 1) / total).toFixed(2))
    return {
      actIndex: idx,
      startProgress: segStart,
      endProgress: segEnd,
      text: rb.main,
      origLine: rb.orig,
      speakText: rb.speak,
      speakLang,
      isClimax: idx === total - 1,
    }
  })

  const out: UltStoryScript = {
    charId,
    deliveryMode,
    beats,
  }
  _scriptCache.set(key, out)
  return out
}
