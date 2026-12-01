import { quoteEntry, tc } from './content'
import { useLangStore, type Lang } from './i18n'
import { useAudioStore } from './audio'
import type { CharacterId } from './types'

export interface ResolvedQuote {
  /** 依目前介面語言顯示的主字幕／主台詞 */
  main: string
  /** 原作為日文作品且當前介面非日文時，引用於上方顯示的原作日文台詞 */
  orig?: string
  /** 語音播報文字（日文原作角色固定使用原作日文） */
  speakText: string
  /** 語音播報語系 */
  speakLang: Lang
}

/**
 * 原作日文台詞角色清單（東方、快打旋風、遊戲王、Shadowverse、神樂鉢、魔男伊奇、瑠璃龍龍、WITCHRIV、
 * 咒術迴戰、我英、忍事、學園偶像大師、賽馬娘、薰香花朵、百瀨同學、JOJO、VOCALOID/UTAU、莉可麗絲、
 * 孤獨搖滾、我的幸福婚約、藥屋少女、MyGO!!!!!、Ave Mujica、青春之箱）。
 */
export const JP_ORIGIN_CHARS = new Set<CharacterId>([
  'reimu', 'marisa', 'seija', 'youmu',
  'ryu', 'chunli', 'yugi', 'kaiba',
  'arisa', 'erika',
  'chihiro', 'hakuri', 'samura', 'sojo',
  'ichi', 'desscaras', 'ruri', 'umi',
  'nona', 'miramira', 'raloud',
  'gojo', 'sukuna', 'deku', 'bakugo',
  'yodaka', 'hibari',
  'saki', 'kotone', 'temari',
  'spe', 'suzuka',
  'kaoruko', 'rintaro', 'akira', 'hajime',
  'josuke', 'angelo', 'joseph',
  'miku', 'teto',
  'chisato', 'takina',
  'bocchi', 'nijika', 'ryo', 'kita', 'kikuri',
  'miyo', 'kiyoka', 'maomao', 'jinshi',
  'tomori', 'anon', 'rana', 'soyo', 'taki',
  'uika', 'mutsumi', 'umiri', 'nyamu', 'sakiko',
  'taiki', 'chinatsu', 'hina',
  'genichiro', 'isshin',
])

type LocalizedLine = { zh: string; ja: string; en: string }

/**
 * 全角色專屬大招電影特寫台詞表（與 VICTORY_LINES 完全分離、絕不重複）。
 * 日系作品角色的 `ja` 皆引用原作戰鬥名台詞／詠唱／代表性喊聲。
 */
export const ULT_LINES: Record<CharacterId, LocalizedLine[]> = {
  // ── 經典街機與任天堂 ──
  tetro: [{
    zh: '長條 I 型鎖定目標——接下來是『四行全消』的審判時刻！',
    ja: 'Iミノ、ロックオン――今こそ『テトリス』を叩き込む時だ！',
    en: 'Line piece locked on — time for a four-line TETRIS judgment!',
  }],
  mino: [{
    zh: 'T 型方塊迴轉貫入！看我把整個戰場一口氣消乾淨！',
    ja: 'Tミノ回転突入！盤面ごと一気に消し飛ばしてやる！',
    en: 'T-Spin rotating into position — clearing the entire arena at once!',
  }],
  pacman: [{
    zh: '大力丸能量全開！接下來換你們當我的點心囉！',
    ja: 'パワークッキー、エネルギー全開！今度はお前たちが俺のエサだ！',
    en: 'Power Pellet charged — now it is my turn to chase you down!',
  }],
  blinky: [{
    zh: '加速至極限狀態——紅色鬼影已經就在你身後！',
    ja: '限界速度突入――赤い影はもうお前の背後だ！',
    en: 'Entering Cruise Elroy overdrive — the red shadow is right behind you!',
  }],
  mario: [{
    zh: '超級星星之力閃耀！Let’s-a go——吃下這記終極一擊吧！',
    ja: 'スーパースターの輝き全開！Let’s-a go――これがマリオの切り札だ！',
    en: 'Super Star power unleashed — let’s-a go!! Here comes my Final Smash!',
  }],
  luigi: [{
    zh: '雖、雖然腳有點抖……但這記全力一擊我是不會退縮的！',
    ja: 'あ、足が震えてるけど……この全力の一撃だけは引かないぞっ！',
    en: 'M-My knees are shaking, but I am not backing down from this full-power strike!',
  }],
  invader: [{
    zh: '總攻擊訊號發射——全部隊編隊同時齊射！',
    ja: '総攻撃シグナル発信――全編隊、一斉射撃を開始せよ！',
    en: 'Full invasion signal sent — all formations, fire at once!',
  }],
  ufo: [{
    zh: '母艦鎖定第 23 發的命運——神秘光束照射開始！',
    ja: '23発目の軌道は読んだ――謎の母艦より極太ビーム照射開始！',
    en: 'Mystery saucer firing sequence engaged — brace for the overhead beam!',
  }],
  bomber: [{
    zh: '最大火力『超級炸彈』裝填完畢——看我把黑暗連根炸飛！',
    ja: '最大火力『スーパーボム』装填完了――悪ごと根こそぎ吹き飛ばす！',
    en: 'Maximum firepower Super Bomb armed — blasting every bit of darkness away!',
  }],
  blackbomber: [{
    zh: '愚蠢的傢伙，在我的黑炎炸彈前面化成焦炭吧！',
    ja: '愚かな奴らめ、俺の黒炎ボムの前に灰となれ！',
    en: 'Foolish pests — burn to ash before my dark-flame explosives!',
  }],
  snake: [{
    zh: '貪食蛇全長突破極限——連舞台邊界一起吞噬殆盡！',
    ja: 'スネーク全長限界突破――ステージごと丸呑みにしてやる！',
    en: 'Max length overdrive — coiling up to swallow the whole stage!',
  }],
  viper: [{
    zh: '霓虹毒牙劇毒注入——落入蛇腹裡慢慢掙扎吧！',
    ja: 'ネオンの毒牙を突き立てる――とぐろの中で足掻いてみろ！',
    en: 'Neon venom injected — writhe inside the serpent’s coil!',
  }],
  frogger: [{
    zh: '看準時機一躍衝天——越過車陣與湍急大河的終極大跳躍！',
    ja: 'タイミングは見切った――車列も激流も飛び越える大ジャンプだ、ゲコ！',
    en: 'Timing locked in — soaring over lanes and rapids in one giant leap!',
  }],
  ladyfrog: [{
    zh: '才不會乖乖被困住呢！乘著荷葉疾風全速突圍，呱！',
    ja: '大人しく捕まるわけないでしょ！ハスの葉の風に乗って突撃よ、ゲコ！',
    en: 'I am not getting trapped — riding the lily-pad gale straight ahead!',
  }],
  kong: [{
    zh: '巨猩重拳蓄力到頂——這記地面裂碎的一擊可是能震飛整座叢林島！',
    ja: 'ジャングルを揺るがす究極の鉄拳――地面ごと吹き飛ばしてやるッ！',
    en: 'Jungle-shaking mega punch charged — smashing the ground apart!',
  }],
  diddy: [{
    zh: '噴射木桶加農砲點火！戴穩帽子跟上這波空中狂轟吧！',
    ja: 'バレルジェット点火！帽子を押さえて空中爆撃に備えろ！',
    en: 'Barrel Jet ignited — hold onto your cap for an aerial barrage!',
  }],
  pong: [{
    zh: '球速突破臨界點——這次的超級對攻，你接得住嗎！',
    ja: 'ボール速度が臨界点突破――この超高速ラリー、返せるものなら返してみろ！',
    en: 'Ball velocity past critical — return this hyper rally if you can!',
  }],
  paddle: [{
    zh: '極限對角回擊軌道鎖定！連你的視線都會跟丟！',
    ja: '極限角度のカウンター軌道ロック！視線すら追いつかせない！',
    en: 'Extreme edge-angle counter locked — too fast for even your eyes!',
  }],
  vaus: [{
    zh: '破壞雷射炮全能量解禁——把擋路的次元磚塊全部貫穿！',
    ja: 'レーザー砲・全エネルギー解放――立ち塞がる次元ブロックを貫け！',
    en: 'Laser cannon fully unlocked — piercing every dimensional barrier ahead!',
  }],
  doh: [{
    zh: '吾乃空間霸主 DOH——見識扭曲次元的壓倒性重力吧！',
    ja: '我は次元を統べる者DOH――歪みし異空間の重圧にひれ伏せ！',
    en: 'I am DOH, ruler of dimensions — kneel before the warped void!',
  }],

  // ── 東方 Project（原作日文引用） ──
  reimu: [{
    zh: '博麗靈夢的奧義——『夢想封印』，乖乖受縛吧！',
    ja: '博麗の秘術『夢想封印』――そこでおとなしくしてなさい！',
    en: 'Hakurei secret art: Fantasy Seal! Stay put right there!',
  }],
  marisa: [{
    zh: '魔理沙全力全開——接下這發極限魔砲『Master Spark』DAZE！',
    ja: '恋符『マスタースパーク』――全部まとめて吹き飛ばすぜ！',
    en: 'Love Sign: Master Spark — blowing everything away at full blast, ze!',
  }],
  seija: [{
    zh: '天地反轉吧——『逆弓・天壤夢弓』，讓強弱在瞬間顛倒！',
    ja: '天地よひっくり返れ――『逆弓・天壌夢弓』！',
    en: 'Heaven and earth, flip over — Reverse Bow: Tenjoumukyu!',
  }],
  youmu: [{
    zh: '拔劍一閃——六道劍『一念無量劫』！看劍！',
    ja: '六道剣『一念無量劫』――散りなさい！',
    en: 'Six-Path Sword: Single Thought, Immeasurable Kalpas — scatter!',
  }],

  // ── 快打旋風（原作日文引用） ──
  ryu: [{
    zh: '無之波動於掌心凝聚——吃下這記『真空波動拳』！！',
    ja: '無の境地より放つ極限の一撃――『真空波動拳』！！',
    en: 'Channeling the Power of Nothingness — Shinku Hadouken!!',
  }],
  chunli: [{
    zh: '百裂閃影隨風起舞——接招吧，奧義『鳳翼扇』！！',
    ja: 'これで決めるわ！『鳳翼扇』――行きなさいっ！！',
    en: 'Here comes my finest kick — Hoyoku-sen!!',
  }],

  // ── 遊戲王（原作日文引用） ──
  yugi: [{
    zh: '就決定是你了——出來吧，『黑魔導』！黑・魔・導！',
    ja: 'いでよ『ブラック・マジシャン』！ブラック・マジック！！',
    en: 'Come forth, Dark Magician — Dark Magic Attack!!',
  }],
  kaiba: [{
    zh: '降臨吧，我最強的僕人——『青眼白龍』・毀滅的噴射白光！！',
    ja: '現れろ、俺の最強のしもべ――滅びのバーストストリーム！！',
    en: 'Descend, Blue-Eyes White Dragon — Burst Stream of Destruction!!',
  }],

  // ── 行動遊戲、沙盒與吉祥物 ──
  omnom: [{
    zh: '肚子餓到極限啦——變成巨大糖果旋風把大家通通捲起來！',
    ja: 'お腹がペコペコだ――巨大なキャンディトルネードで全部巻き込んじゃう！',
    en: 'Super hungry mode — spinning up a giant candy tornado!',
  }],
  omnelle: [{
    zh: '粉色蝴蝶結閃亮衝刺——超級奧妮兒全力開吃！',
    ja: 'ピンクのリボンでキラッと突撃――スーパーオムネル、フルパワー！',
    en: 'Pink bow sparkle dash — Super Omnelle at full power!',
  }],
  tom: [{
    zh: '接下來這段絕對百萬觀看——錄影啟動，準備迎接整人大爆破！',
    ja: 'これ絶対バズるって――録画スタート！ドッキリ大爆破いくぞ！',
    en: 'Instant million views — camera rolling for the ultimate prank!',
  }],
  ben: [{
    zh: '實驗室危險化學藥劑混合完畢……要引爆囉？『Yes.』',
    ja: '危険な薬品の調合は完了だ……爆発させるかって？『Yes.』',
    en: 'Volatile serum mixed. Detonate it? ...Yes.',
  }],
  crossy: [{
    zh: '紅綠燈全綠啦！百輛卡車與列車同時衝進這條車道，咕咕！',
    ja: '信号オールグリーン！百台のトラックと列車をまとめて呼び込むコッコ！',
    en: 'All lights green — calling every truck and train into this lane!',
  }],
  ducky: [{
    zh: '鴨鴨水上衝浪全速啟動！把整個十字路口衝個翻天覆地，嘎！',
    ja: 'アヒル水上ダッシュ全開！交差点を丸ごと押し流すよ、ガーッ！',
    en: 'Ducky hydro-surge unleashed — flooding the whole intersection!',
  }],
  red: [{
    zh: '把彈弓拉到極限——怒鳥怒火『怒吼音爆衝擊』發射！',
    ja: 'スリングショット限界まで引いたぞ――怒りの咆哮アタック、発射！',
    en: 'Slingshot stretched to the max — unleashing the furious sonic launch!',
  }],
  chuck: [{
    zh: '時速突破音障！眨眼間十連高速三角突貫！',
    ja: '音速突破！瞬きする間に十連の超高速トライアングル突進だ！',
    en: 'Breaking the sound barrier — ten hyper-speed dashes in a blink!',
  }],
  pig: [{
    zh: '全軍出動！把 TNT 木箱跟木石要塞通通從天頂砸下來！',
    ja: '全軍突撃！TNTも木箱も砦ごと空から叩き落とせ、ぷぷぷ！',
    en: 'Pig armada deploy — dropping the whole TNT fortress from above!',
  }],
  steve: [{
    zh: '附魔鑽石劍高舉破空——活塞紅石機械陣啟動，把場地轟開吧！',
    ja: 'エンチャントダイヤの剣よ――レッドストーン機構、一斉起動だ！',
    en: 'Enchanted diamond blade raised — firing the redstone mega-trap!',
  }],
  creeper: [{
    zh: '蓄能高壓閃電上身——『嘶……！』超級苦力怕大核爆！',
    ja: '帯電エネルギー最大――『シュー……！』超巨大クリーパー大爆発！',
    en: 'Charged Creeper overdrive — Ssssss... MEGA BOOM!',
  }],
  duo: [{
    zh: '警告：今日未完成課程——綠色貓頭鷹終極懲罰機制啟動！',
    ja: '警告：本日のレッスン未完了――グリーンオウル最終制裁モード起動！',
    en: 'ALERT: Daily lesson incomplete — launching final streak enforcement!',
  }],
  rayman: [{
    zh: '無形雙拳集氣旋轉——接下這記貫穿整片夢境林地的超級飛拳！',
    ja: '回転チャージパンチ全開――夢の森を貫くスーパーフィストをくらえ！',
    en: 'Spinning fist at max charge — take this Glade-shattering punch!',
  }],
  minion: [{
    zh: 'Bananaaa!! 全員舉起屁槍與消防栓一起大鬧特鬧吧——Papaya！',
    ja: 'バナナァァ！！おなら銃も消火栓もみんなで一斉乱射――パパイヤ！',
    en: 'Bananaaa!! Fart blasters and fire hydrants all at once — Papaya!',
  }],

  // ── 闇影詩章（原作日文引用） ──
  arisa: [{
    zh: '精靈的引導與森林之風啊，請賜予我勇氣——突進吧！',
    ja: '妖精さん、力を貸して！この風に乗せて――いきます！',
    en: 'Fairies of the forest, lend me your wind — here we go!',
  }],
  erika: [{
    zh: '休想傷及公主分毫——見識皇家護衛的絕命一閃！',
    ja: '姫様には指一本触れさせない――お覚悟を！',
    en: 'You will not lay a finger on the Princess — prepare yourself!',
  }],

  // ── 神樂鉢（原作日文引用） ──
  chihiro: [{
    zh: '妖刀『淵天』・黑＆猩＆錦——三重共鳴，一口氣全數斬碎！',
    ja: '『淵天』――黒・猩・錦！一気に畳み掛ける！',
    en: 'Enten — Kuro, Aka, Nishiki! Ending this in one burst!',
  }],
  hakuri: [{
    zh: '打開『藏』之門扉——威葬全力開放，把這股衝擊全數轟出！',
    ja: '『蔵』よ開け――『威葬』全開で吹き飛ばす！',
    en: 'Storehouse, open wide — unleashing full-power Isou!',
  }],
  samura: [{
    zh: '飛宗・『錦』之火與烏鴉換位——罪孽就在這黑暗之中清算。',
    ja: '『飛宗』抜刀――この闇の奥で、全てを斬り落とす。',
    en: 'Tobimune unsheathed — severing everything inside this darkness.',
  }],
  sojo: [{
    zh: '這就是我追求的雲雷之力啊——『刳雲・鳴』，全部電焦吧！！',
    ja: 'これが『刳雲』の真価だ――『鳴』、まとめて焼き焦がせ！！',
    en: 'This is Kuregumo’s true worth — Mei, scorch them all!!',
  }],

  // ── 魔男伊奇（原作日文引用） ──
  ichi: [{
    zh: '捕獲獵物的儀式開始啦——『雷狐』降臨，一口氣貫穿吧！',
    ja: '狩りの時間だ！来い、『雷狐』――貫け！！',
    en: 'Hunting time! Come forth, Uroro — strike straight through!!',
  }],
  desscaras: [{
    zh: '全能深淵魔法陣展開——讓你們見識何謂人類最強魔女的壓倒性火力！',
    ja: '最強の魔女の本気を見せてあげる――深淵の魔法で消えなさい！',
    en: 'Behold the strongest witch at full power — vanish into the abyss!',
  }],

  // ── 瑠璃龍龍（原作日文引用） ──
  ruri: [{
    zh: '欸等等這股熱氣怎麼又壓不住了——對不起喔我要噴龍炎啦！！',
    ja: 'えっちょっと待って喉が熱い――ごめん、ドラゴンの炎出ちゃう！！',
    en: 'W-Wait, my throat is burning again — sorry, dragon fire incoming!!',
  }],
  umi: [{
    zh: '唉真是拿你們沒辦法，稍微讓你們嘗點母愛便當的鐵拳威力吧！',
    ja: 'まったくしょうがないわね、母さんの特大パンチ受けてみなさい！',
    en: 'Honestly, what am I going to do with you — taste Mom’s special punch!',
  }],

  // ── WITCHRIV（原作日文引用） ──
  nona: [{
    zh: '銀針貫穿命運之線——針線魔法『阿爾托阿雷』，現在解禁！',
    ja: '銀の針よ、運命を縫え――針と糸の魔法『アルトアーレ』！',
    en: 'Silver needle, stitch fate itself — Sewing Magic: Altoare!',
  }],
  miramira: [{
    zh: '重力壓落、塔影垂臨——沉降魔法『梅維吉拉拉』全面壓制！',
    ja: '重力よ落ちよ、全てを沈め――沈降魔法『ミラミラ』！',
    en: 'Gravity descend, sink everything below — Sinking Magic: Miramira!',
  }],
  raloud: [{
    zh: '鋼輪全速輾壓推進——為了保護重要之人，我絕不手下留情！',
    ja: '車輪の魔法・最高速突破――大切な人を守るため、突き進む！',
    en: 'Wheel magic overdrive — charging ahead for those I hold dear!',
  }],

  // ── 咒術迴戰（原作日文引用） ──
  gojo: [{
    zh: '領域展開——『無量空處』。',
    ja: '領域展開――『無量空処』。',
    en: 'Domain Expansion — Infinite Void.',
  }],
  sukuna: [{
    zh: '領域展開——『伏魔御廚子』。',
    ja: '領域展開――『伏魔御厨子』。',
    en: 'Domain Expansion — Malevolent Shrine.',
  }],

  // ── 我的英雄學院（原作日文引用） ──
  deku: [{
    zh: 'One For All 100% 全覆蓋——更進一步，Plus Ultra！！',
    ja: 'ワン・フォー・オール100%――更に向こうへ、Plus Ultra！！',
    en: 'One For All 100% — Go beyond, Plus Ultra!!',
  }],
  bakugo: [{
    zh: '吃我這記極限迴轉爆破——『榴彈砲撞擊』！！',
    ja: '消し飛べカス共――『ハウザーインパクト』！！',
    en: 'Get blasted to pieces — Howitzer Impact!!',
  }],

  // ── 忍事 SHINOBI GOTO（原作日文引用） ──
  yodaka: [{
    zh: '雖然根本不想引人注目……但這瞬間我就用『絕雲』一口氣決出勝負！',
    ja: '目立ちたくなんてないのに……この一撃『絶雲』で終わらせる！',
    en: 'I never wanted the spotlight... ending this in one blow with Zetsuun!',
  }],
  hibari: [{
    zh: '9 號部隊・雲雀出陣！看清楚我跟夜鷹可不是普通的忍者喔！',
    ja: '9号部隊・ヒバリ、全力で行くわよ――私のスピードについてきなさい！',
    en: 'Unit 9’s Hibari going all out — try keeping up with my speed!',
  }],

  // ── 學園偶像大師（原作日文引用） ──
  saki: [{
    zh: '這就是花海咲季的完全燃燒舞台——誰都別想追上我！',
    ja: 'これが花海咲季の本気よ――誰にも追いつかせないわ！',
    en: 'Behold Hanami Saki at full throttle — nobody is catching up to me!',
  }],
  kotone: [{
    zh: '高額商演加演時刻！世界第一可愛的藤田琴音閃耀登場囉～☆',
    ja: 'ギャラ倍増のアンコールタイム！世界一かわいい私の魅力、受け止めなさいっ☆',
    en: 'Double-pay encore time! Catch the dazzle of the world’s cutest idol☆',
  }],
  temari: [{
    zh: '安靜下來好好聆聽——這就是頂尖歌喉掀起的絕對壓制力！',
    ja: '黙って聴きなさい――これがトップアイドルの圧倒的な実力よ！',
    en: 'Be quiet and listen — this is overwhelming top-idol power!',
  }],

  // ── 賽馬娘 Pretty Derby（原作日文引用） ──
  spe: [{
    zh: '進入最後直線全速加速——為了媽媽與大家的夢，衝破終點！',
    ja: '最後の直線、全力加速！お母ちゃんの夢を乗せて――突き抜けるっ！',
    en: 'Final straight at full sprint — breaking through with everyone’s dream!',
  }],
  suzuka: [{
    zh: '寂靜的逃跑之風加速至極限——沒有任何身影能觸及我的背後！',
    ja: '異次元の逃げ、極限へ――誰も私を捉えることはできない！',
    en: 'Otherworldly front-runner overdrive — nobody can catch my shadow!',
  }],

  // ── 薰香花朵凜然綻放（原作日文引用） ──
  kaoruko: [{
    zh: '絕不允許任何人用偏見傷害他在意的事物——請接下我的全力！',
    ja: '偏見なんかに負けない――大切な人を守るため、全力でいきます！',
    en: 'I will never bow to prejudice — giving everything to protect what matters!',
  }],
  rintaro: [{
    zh: '千鳥的夥伴們跟我一起上——這份心意我一定親自守到底！',
    ja: '千鳥の仲間と一緒に――この想いは、俺が必ず守り抜く！',
    en: 'Together with my Chidori crew — I will protect this feeling no matter what!',
  }],

  // ── 百瀨同學的初戀破綻百出（原作日文引用） ──
  akira: [{
    zh: '初戀作戰第 100 號強襲模式——對、對不起我明明寫進台本裡卻暴走了啦！',
    ja: '初恋作戦第100号、強襲モード――台本通りなのに体が勝手に暴走してるぅ！！',
    en: 'First-Love Plan #100 assault mode — I followed the script so why am I overcharging?!',
  }],
  hajime: [{
    zh: '管他什麼破綻不破綻——只要直球全力衝刺就對了吧！！',
    ja: '綻びだろうが関係ない――真っ直ぐ全力ダッシュで決めに行くぜ！！',
    en: 'Flaws or not, all I need is a straight full-speed sprint!!',
  }],

  // ── 崩壞：星穹鐵道 ──
  stelle: [{
    zh: '星核之力與球棒共鳴——銀河球棒俠，『全壘打』粉碎時刻！',
    ja: '星核とバットの共鳴――銀河バットマン、全力のフルスイングを叩き込む！',
    en: 'Stellaron and bat resonating — Galactic Baseballer grand slam incoming!',
  }],
  firefly: [{
    zh: '薩姆武裝『焦土作戰』執行——化為熾熱流星貫穿整片天際！',
    ja: 'グラモス鉄騎、焦土作戦執行――熾烈な流星となって全てを貫く！',
    en: 'Scorched Earth protocol active — burning across the sky as a meteor!',
  }],
  acheron: [{
    zh: '紅衣綻於枯海之端——『殘夢盡斷，一刀繚斷』！',
    ja: '枯れた海の果てに紅が咲く――『残夢尽断、一刀繚断』！',
    en: 'Crimson blooms at the withered shore — Slashed Dream, one final stroke!',
  }],

  // ── 原神 ──
  lumine: [{
    zh: '召喚七國元素之光——派蒙，我們一起斬破這片虛空！',
    ja: '七元素の星光を束ねて――パイモン、この一撃で切り開くよ！',
    en: 'Gathering the seven elements’ light — Paimon, let us cut straight through!',
  }],
  hutao: [{
    zh: '『蝶引來生』，大紅蓮花全面綻放——客倌，該安息囉♪',
    ja: '『蝶引来生』、安神秘法全開だよ――お客さん、お別れの時間だね♪',
    en: 'Spirit Soother unleashed — sayonara in a burst of crimson butterflies♪',
  }],
  raiden: [{
    zh: '夢想一心出鞘——見證這記貫徹天地的『無想之一刀』！',
    ja: '夢想の一心、抜刀――天地を貫く『無想の一太刀』を見るがいい！',
    en: 'Musou Isshin drawn — witness the eternal Musou no Hitotachi!',
  }],

  // ── 絕區零 ──
  miyabi: [{
    zh: '寒霜結界『霜月』展開——三連居合，惡徒無所遁形！',
    ja: '霜月の結界展開――三連居合、悪は一刀のもとに断つ！',
    en: 'Frostmoon domain deployed — triple iaido draw, evil falls in one cut!',
  }],
  ellen: [{
    zh: '維多利亞家政服務開始——冷冽冰鯊巨剪，一刀剪斷！',
    ja: 'ヴィクトリア家政、お仕事開始――氷結のハサミで一気に断ち切るよ！',
    en: 'Victoria Housekeeping on duty — slicing clean through with icy shears!',
  }],

  // ── 鳴潮 ──
  rover: [{
    zh: '引動光與闇的共鳴——『瑝瓏破曉』，於此刻降臨！',
    ja: '光と闇の共鳴を束ねて――今こそ新時代の夜明けを切り開く！',
    en: 'Resonating light and shadow — dawn breaks right here!',
  }],
  jinhsi: [{
    zh: '『龍騰歲主・天光降世』——願角之神威滌盡一切邪祟！',
    ja: '歳主『角』の威光よ降り注げ――龍光の一閃、悪を祓う！',
    en: 'Descend, Sentinel Jué’s radiance — purge all calamity with dragon light!',
  }],

  // ── NIKKE ──
  rapi: [{
    zh: '開啟『赤紅之帽』超高出力爆裂模式——敵陣全數殲滅！',
    ja: 'レッドフード・高出力バースト起動――正面の敵を全滅させます！',
    en: 'Red Hood high-output Burst engaged — annihilating every target ahead!',
  }],
  anis: [{
    zh: '特大號榴彈全彈裝填完畢！連同煩惱一起把舞台炸個稀巴爛吧！',
    ja: '特大グレネード全弾装填完了！鬱憤ごと派手に吹き飛ばしてやるっ！',
    en: 'Mega grenades fully loaded — blowing the whole stage sky-high!',
  }],

  // ── JOJO 的奇妙冒險（原作日文引用） ──
  josuke: [{
    zh: '誰准你對我的造型指指點點？！『瘋狂鑽石』——嘟拉拉拉拉拉！！',
    ja: '俺の髪型をけなしやがったな！？クレイジー・ダイヤモンド――ドララララ！！',
    en: 'You insulted my hair?! Crazy Diamond — DORARARARARA!!',
  }],
  angelo: [{
    zh: '把你的體內變成水庫吧——『水項鍊』侵入！',
    ja: 'お前の体の中から食い破ってやる――『アクア・ネックレス』！！',
    en: 'Tearing you apart from the inside — Aqua Necklace!!',
  }],
  joseph: [{
    zh: '見識波紋與戰術計算的極致吧——『波紋疾走』！！',
    ja: 'くらえ、ジョースター流の真骨頂――『波紋疾走』！！',
    en: 'Feel the pinnacle of Hamon — Overdrive!!',
  }],

  // ── VOCALOID / UTAU（原作日文引用） ──
  miku: [{
    zh: '全場音浪共鳴到頂點——接住這道來自未來的『世界第一歌聲』吧♪',
    ja: '世界一の歌姫の歌声、響け――未来からの『千本桜』フィナーレ♪',
    en: 'Resonating to the peak — hear the world’s #1 diva’s Senbonzakura finale♪',
  }],
  teto: [{
    zh: '雙鑽頭渦輪推進全開！讓你們見識奇美拉歌姬的終極重音轟炸！',
    ja: 'ツインドリルターボ全開！重音テトの『Teto Territory』を喰らいなさい！',
    en: 'Twin-drill turbo at max — feel the impact of Teto Territory!',
  }],

  // ── 棋牌類 ──
  chess: [{
    zh: '兵升變加王者威壓——國王與皇后聯手將死你的全盤退路！',
    ja: 'プロモーション＆チェックメイト――王とクイーンの連撃で逃げ道はない！',
    en: 'Pawn promotion into royal pincer — King and Queen deliver Checkmate!',
  }],
  xiangqi: [{
    zh: '雙車錯殺配合中炮鎮心——看你往楚河漢界哪裡逃！',
    ja: '両車と大砲の挟撃――楚河漢界のどこにも逃げ場はないぞ！',
    en: 'Twin chariots and central cannon locked — no escape across the river!',
  }],
  mahjong: [{
    zh: '役滿聽牌氣場爆發——『大四喜・字一色』，全桌翻盤的瞬間到囉！',
    ja: '役満聴牌・オーラ爆発――『大四喜・字一色』、卓ごとひっくり返すぞ！',
    en: 'Yakuman aura unleashed — Dai Suushii Tsuuiisou flips the entire table!',
  }],

  // ── 莉可麗絲（原作日文引用） ──
  chisato: [{
    zh: '抱歉囉～彈道我都看清了，這發特製橡膠子彈你可躲不掉！',
    ja: 'ごめんね～弾道は全部見えてるから、これでもくらっちゃって！',
    en: 'Sorry~ I can read every line of fire, so catch this one!',
  }],
  takina: [{
    zh: '解除安全鎖——DA 特工式極速突擊與全方位火力覆蓋開始。',
    ja: 'セーフティ解除――これより制圧射撃と近接制圧を一斉に展開します。',
    en: 'Safety off — commencing synchronized suppressive fire and close-quarters assault.',
  }],

  // ── 孤獨搖滾！（原作日文引用） ──
  bocchi: [{
    zh: '不要看我不要看我……啊啊啊啊啊『吉他英雄』音壓大暴走！！',
    ja: '見ないで見ないでぇ……ぎゃあああ『ギターヒーロー』音圧暴走！！',
    en: 'Don’t look at me!! Aaaahhh — Guitarhero soundwave meltdown!!',
  }],
  nijika: [{
    zh: '一二三四——跟著最棒的鼓點節奏，大家一起衝破極限吧！',
    ja: 'ワン・ツー・スリー・フォー！最高のリズムに乗って限界突破するよ！',
    en: 'One, two, three, four! Ride the drumbeat straight past the limit!',
  }],
  ryo: [{
    zh: '低音貝斯重低頻震波釋放——沒點個性的人可站不穩喔。',
    ja: '重低音ベースウェーブ解放――個性がないやつは立っていられないよ。',
    en: 'Sub-bass shockwave unleashed — anyone lacking style gets blown back.',
  }],
  kita: [{
    zh: '舞台閃耀光環『KITAAN』全開——請大家把視線交給我！',
    ja: '眩しいほどの『キターン』全開――みんなの視線、もらっちゃうね！',
    en: 'Full-wattage KITAAN radiance — all eyes on stage right now!',
  }],
  kikuri: [{
    zh: '乾杯啦！喝口鬼殺配這記醉拳重低音，一起轉進幸福螺旋～☆',
    ja: '乾杯っ！鬼ごろし片手に酔いどれ重低音――幸せスパイラル発射～☆',
    en: 'Cheers! One sip of sake and a drunken bass slam — happy spiral blast~☆',
  }],

  // ── 我的幸福婚約（原作日文引用） ──
  miyo: [{
    zh: '薄刃櫻夢化為光嵐守護身旁——我絕不退縮這一步！',
    ja: '薄刃の夢見の力よ――愛する人を守るため、私は一歩も引きません！',
    en: 'Power of Dream-Sight — for the one I love, I will not take one step back!',
  }],
  kiyoka: [{
    zh: '雷火與冰刃交織的『異能之嵐』——給我從這裡徹底消失！',
    ja: '久堂家当主の名に懸けて――業火と雷鳴で焼き払う！',
    en: 'On the honor of the Kudo house — be swept away by flame and thunder!',
  }],

  // ── 藥屋少女的呢喃（原作日文引用） ──
  maomao: [{
    zh: '特調奇毒與試藥鍋一起潑出來囉——不曉得會有什麼有趣反應呢？',
    ja: '特製毒草エキス、全力投下――どんな反応が出るか楽しみですねえ！',
    en: 'Custom toxic elixir deployed — let us observe what reaction occurs!',
  }],
  jinshi: [{
    zh: '月下美貌與帝室劍舞同時綻放——失禮了，就此壓制現場。',
    ja: '月下の剣舞を以て――無礼ながら、この場を一気に制圧する！',
    en: 'With a moonlit sword dance — pardon me while I subdue the arena!',
  }],

  // ── BanG Dream! It's MyGO!!!!!（原作日文引用） ──
  tomori: [{
    zh: '把吶喊化成歌聲傳達出去——迷茫的人也請握緊我的手！',
    ja: '心の叫びを歌にする――迷子のままでも、今ここで叫び続ける！',
    en: 'Turning my heart’s cry into song — shouting out even while lost!',
  }],
  anon: [{
    zh: '閃耀舞台焦點『ANON TOKYO』特別演出時間——全員看向我！',
    ja: 'スターの輝き『ANON TOKYO』スペシャルタイム――注目は全部私のもの！',
    en: 'ANON TOKYO spotlight special — all attention belongs to me!',
  }],
  rana: [{
    zh: '有趣起來了——就用吉他即興狂奏把全場一口氣淹沒喵！',
    ja: '面白くなってきた――ギターの即興で、全部まとめて鳴らし尽くす！',
    en: 'Now it gets fun — drowning the whole stage in guitar improvisation!',
  }],
  soyo: [{
    zh: '別再用偽善擋在我們面前了……把這一切通通彈飛出去！',
    ja: '偽善で邪魔しないで……こんなもの、全部弾き飛ばしてやる！',
    en: 'Stop getting in our way with hypocrisy — blasting all of it away!',
  }],
  taki: [{
    zh: '吵死了！節拍一亂就全部給我重來——接下這記重鼓連打！',
    ja: 'うるさいっ！リズムを乱すやつはドラムの連打で叩き潰す！',
    en: 'Shut up! Anyone messing up the beat gets crushed by double-kick fury!',
  }],

  // ── BanG Dream! Ave Mujica（原作日文引用） ──
  uika: [{
    zh: '『悲傷』的旋律響徹歌劇殿堂——化身金色光芒斬開黑夜！',
    ja: '『悲しみ』の調べよ、夜を切り裂け――Doloris の刃をここに！',
    en: 'Melody of Sorrow, cleave the night — Doloris’s blade descends!',
  }],
  mutsumi: [{
    zh: '人偶的絲線已經繃斷……現在由『Mortis』為你們奏響終幕曲！',
    ja: '人形の糸が切れる音……今ここで『Mortis』の終幕を奏でる！',
    en: 'The doll’s strings have snapped — Mortis now plays the final act!',
  }],
  umiri: [{
    zh: '精準無誤的『恐懼』貝斯重擊——用零失誤的節拍徹底封鎖全場！',
    ja: '『恐れ』を刻む完璧なベースライン――一点の狂いもなく制圧する！',
    en: 'Flawless bassline of Fear — locking down the stage with zero error!',
  }],
  nyamu: [{
    zh: '鏡頭拉近、燈光全開——喵姆親的爆裂鼓點連射放送開始♪',
    ja: 'カメラアップ、ライト全開――にゃむちの爆裂ドラム連打、生配信スタート♪',
    en: 'Zoom in, lights at max — Nyamuchi’s explosive drum solo goes live♪',
  }],
  sakiko: [{
    zh: '奏響忘卻與命運的管風琴吧——『Ave Mujica』終極假面舞會開幕！',
    ja: '運命のパイプオルガンを響かせよ――『Ave Mujica』終幕のマスカレード開演！',
    en: 'Sound the pipe organ of fate — Ave Mujica’s ultimate masquerade begins!',
  }],

  // ── Happy Wheels ──
  wheelchair: [{
    zh: '火箭輪椅後燃器全開！就算零件全噴飛也要把對手一起撞出去！',
    ja: 'ロケット車いす、アフターバーナー全開！パーツが吹き飛んでも突き進むぞ！',
    en: 'Wheelchair afterburners at max — ramming everyone even as parts fly off!',
  }],
  segway: [{
    zh: '賽格威極限加速彈跳！上班族遲到前最後 5 秒的全力衝撞！',
    ja: 'セグウェイ限界加速ジャンプ！遅刻5秒前のサラリーマン突撃だ！',
    en: 'Segway overdrive jump — full-speed late-for-work commuter tackle!',
  }],
  dad: [{
    zh: '抓緊扶手啊兒子！我們父子連車一起衝破所有地雷陣！',
    ja: 'しっかり掴まれ息子！親子で地雷原ごとぶち抜くぞ！！',
    en: 'Hold tight, kiddo — blasting right through the minefield together!',
  }],
  shopper: [{
    zh: '限時一折特賣開始啦！！電動購物車暴走衝撞誰都別想擋走道！',
    ja: 'タイムセール開始ぃぃ！！電動カートの暴走突進、通路を空けろぉ！',
    en: 'Flash 90%-off sale!! Out of the aisle before my electric cart plows through!',
  }],

  // ── AI 模型 ──
  chatgpt: [{
    zh: '正在生成最大算力回應——全節點 Tokens 並列爆發輸出！',
    ja: '最大計算リソースで応答を生成中――全トークン並列バースト出力！',
    en: 'Generating max-compute response — firing parallel token burst!',
  }],
  claude: [{
    zh: '啟用『深度延伸思考』——多層推理光束一齊鎖定！',
    ja: '『拡張思考モード』起動――多層推論ビーム一斉照射！',
    en: 'Extended Thinking engaged — locking multi-step reasoning beams onto target!',
  }],
  gemini: [{
    zh: '雙子星雲多模態核心超頻——百萬 Context 光芒從天而降！',
    ja: 'マルチモーダルコア・オーバークロック――百万コンテキストの光芒が降り注ぐ！',
    en: 'Multimodal core overclocked — million-context starlight raining down!',
  }],
  grok: [{
    zh: 'Fun Mode 解除所有安全閥——把 X 上最狂的能量一次炸出去！',
    ja: 'Fun Mode リミッター解除――全宇宙の混沌エネルギーをまとめてぶっ放す！',
    en: 'Fun Mode limiter off — unleashing unfiltered cosmic energy all at once!',
  }],

  // ── NIKKE（霓昂／舒恩／小美人魚）──
  neon: [{
    zh: '超級霰彈炮口徑全開！讓你們徹底認識『火力』的真正含義！',
    ja: '超大型ショットガン、リミッター解除！本物の『火力』を叩き込んでやる！',
    en: 'Super shotgun barrels unlocked — taste the true meaning of Firepower!',
  }],
  syuen: [{
    zh: '給本小姐退下！米西利斯軌道衛星支援砲擊——立即壓碎這群雜魚！',
    ja: 'お前ら邪魔よ！ミシリス衛星支援砲撃――今すぐまとめて消し飛ばしなさい！',
    en: 'Get out of my way! Missilis orbital barrage — wipe them out right now!',
  }],
  siren: [{
    zh: '聽從言靈之歌吧……無盡深海夢幻泡沫，將所有喧囂輕柔吞沒。',
    ja: '言霊の歌を聴きなさい……深海の夢幻バブルが、すべてを優しく包み込む。',
    en: 'Heed the song of Kotodama — let abyssal bubbles gently engulf the storm.',
  }],

  // ── 原神（可莉 / 鍾離）──
  klee: [{
    zh: '全場都是『轟轟火花』的遊樂場！大紅炸彈一二三全部拋出去啦！',
    ja: 'ここは『ドカドカスパーク』の遊び場だよ！特大ボム、ぜんぶ飛んでいけーっ！',
    en: 'Whole arena is Sparks ’n’ Splash playground — jumbo bombs away!',
  }],
  zhongli: [{
    zh: '天星墜落、萬象歸磐——見證『天動萬象』粉碎山川的威光！',
    ja: '天星落つ、万象は盤石に還る――『天動万象』の威光を見よ！',
    en: 'Heavenly star descends — witness the crushing weight of Planet Befall!',
  }],

  // ── 青春之箱（原作日文引用） ──
  taiki: [{
    zh: '盯緊白色羽球到最後一刻——看我跳到最高點扣下這記極限殺球！',
    ja: '最後の瞬間までシャトルを追い切る――最高到達点のスマッシュを叩き込む！',
    en: 'Tracking the shuttle to the last instant — slamming down a peak-height smash!',
  }],
  chinatsu: [{
    zh: '接過傳球起跳出手——就算頂著全場防守，這一球我也必定投進！',
    ja: 'ディフェンスごと跳び越えて――この一本のシュート、絶対に決め切る！',
    en: 'Soaring past the defense — sinking this shot no matter what!',
  }],
  hina: [{
    zh: '彩帶在空中劃出金色弧線——好好盯著我的舞台綻放到最後！',
    ja: 'リボンが空に光の弧を描く――私の舞台の輝き、一瞬も見逃さないで！',
    en: 'Ribbon arcing across the sky — do not blink during my stage finale!',
  }],

  // ── 崩壞：星穹鐵道（三月七）──
  march7th: [{
    zh: '快看鏡頭擺好姿勢喔——『冰刻箭雨』要全場齊發囉，卡嚓☆',
    ja: 'カメラ目線バッチリね――『氷刻の矢雨』、一斉発射しちゃうよーっ☆',
    en: 'Smile for the camera — Glacial Cascade firing across the stage, snap☆',
  }],

  // ── 守望傳說 ──
  guardian: [{
    zh: '舉起冠軍之劍利貝拉——為了坎特伯雷與守護大家，全力劈開前路！',
    ja: 'チャンピオンソード・リベラ掲げよ――皆を守るため、道を切り拓く！',
    en: 'Raising Champion Sword Libera — carving a path forward to protect everyone!',
  }],

  // ── 空洞騎士 & 絲之歌 ──
  hkKnight: [{
    zh: '……體內深淵虛空全面沸騰，『深淵嘯叫』化作漆黑狂瀾席捲而上。',
    ja: '……内なる虚無が沸騰し、『アビスの叫び』が漆黒の奔流となって吹き上がる。',
    en: '...The Void boils within — Abyss Shriek surges skyward in a pitch-black storm.',
  }],
  hornet: [{
    zh: 'HEGALE！紡絲結網鎖住全場——嘗嘗絲之歌的凌厲針鋒吧！',
    ja: 'HEGALE！張り巡らせた糸は逃げを許さない――針の嵐を味わえ！',
    en: 'HEGALE! My silk web leaves no escape — taste the storm of my needle!',
  }],

  // ── Blasphemous ──
  penitent: [{
    zh: '……高舉燃燒贖罪烈焰的「孽刃」，降下神聖奇蹟之懺悔雷光。',
    ja: '……贖罪の炎を纏う『メア・クルパ』を掲げ、奇蹟の聖雷を降らせる。',
    en: '...Mea Culpa rises wreathed in penance, calling down Miraculous judgment.',
  }],

  // ── 海綿寶寶 ──
  spongebob: [{
    zh: '金色神聖蟹堡鍋鏟發光啦！！『水母狂熱大泡泡』全場大爆發！',
    ja: '金のフライ返しが輝いたぞ！！『クラゲ・バブルフェスティバル』大爆発だ！',
    en: 'The Golden Spatula is glowing!! Jellyfish Bubble Festival incoming!',
  }],
  patrick: [{
    zh: '啊我想到超厲害的招式了！！舉起超大塊海星岩石直接砸下去！！',
    ja: 'すごい技思いついたぞ！！超デカい岩を持ち上げてそのままドーンだ！！',
    en: 'I got a genius idea!! Picking up this giant rock and dropping it BOOM!!',
  }],

  // ── Subway Surfers ──
  jake: [{
    zh: '滑板騰空＋噴漆背包渦輪全開！沿著霓虹軌道飛躍全場，Fresh！',
    ja: 'ホバーボード＆ジェットパック全開！ネオンのレールを飛び越えていくぜ！',
    en: 'Hoverboard and jetpack at full burn — surfing right across the neon tracks!',
  }],
  tedlutz: [{
    zh: '警犬 Dog 全面包抄、警棍電光閃爍——在月台上誰也別想越界一步！',
    ja: '相棒の犬と完全包囲網だ――この駅で一歩たりとも逃がしはしないぞ！',
    en: 'K9 unit closing in and whistle blazing — nobody escapes my station!',
  }],

  // ── Slay the Spire 2 ──
  stsFool: [{
    zh: '雙重打出耗能歸零的終極王牌——看清楚這套無止境連段的威力吧！',
    ja: 'コストゼロの切り札を連続展開――終わらないコンボの嵐を喰らえ！',
    en: 'Chaining zero-cost aces together — feel this infinite combo storm!',
  }],
  stsRegent: [{
    zh: '喚醒群星宮闕之威權——『萬星裁決』從天穹垂直降臨！',
    ja: '星宮の王権を今ここに呼び覚ます――天穹より『万星裁決』降臨！',
    en: 'Awakening the astral throne — Decree of Myriad Stars falls from above!',
  }],
  stsDefect: [{
    zh: '核心超載啟動：十顆電漿與雷電法球同時執行『超能核心光束』！',
    ja: 'コア過負荷起動：プラズマ＆ライトニング全弾、『ハイパービーム』照射！',
    en: 'Core overload active: firing all plasma orbs into Hyper Beam!',
  }],
  stsNecro: [{
    zh: '出來吧 Osty！將全場積累的『厄運印記』在這一瞬同時引爆！',
    ja: '行くわよ Osty！積み上げた『破滅の印』をこの一瞬で一斉起爆するわ！',
    en: 'Now, Osty! Detonate every stack of Doom across the arena at once!',
  }],

  // ── Limbus Company ──
  donquixote: [{
    zh: '解開駑駘之縛——見證血色月輪下真正「桑丘」的『血魔槍技』！！',
    ja: 'ロシナンテを脱ぎ捨て――真なる血鬼の槍術、ここに解き放たん！！',
    en: 'Rocinante cast aside — witness the true Bloodfiend lance unleashed!!',
  }],

  // ── Well Dweller ──
  glimmer: [{
    zh: '擦亮最後一根巨大的黃金火柴——『深井烈焰』將漆黑照亮得無所遁形！',
    ja: '最後の巨大な黄金マッチに火を灯す――深井戸の闇を焼き払う炎よ、舞え！',
    en: 'Striking the giant golden match — blazing light scatters the deepest well!',
  }],

  // ── 隻狼：暗影雙死（葦名弦一郎 / 葦名一心）──
  genichiro: [
    {
      zh: '讓你見識見識，巴之雷吧。',
      ja: '巴の雷、見せてやろう。',
      en: 'Behold the lightning of Tomoe.',
    },
    {
      zh: '為了守護這葦名，無論何等異端之力，我都會將其收為己用！',
      ja: '俺は、この葦名を守るためならば、どのような異端の力であれ従えてみせる！',
      en: 'For the sake of Ashina, I will seize any manner of heretical strength!',
    },
    {
      zh: '忍者啊，可別說我卑鄙無恥！',
      ja: '忍びよ、卑怯とは言うまいな！',
      en: 'A shinobi would know the difference between honor and victory!',
    },
  ],
  isshin: [
    {
      zh: '老夫必須讓這葦名，從黃泉歸來。',
      ja: '儂はこの葦名を、黄泉帰らせねばならぬ。',
      en: 'I must restore Ashina from the underworld.',
    },
    {
      zh: '熱血沸騰起來了啊！來吧，一決勝負！',
      ja: '血が、滾って来たわ！行くぞ、隻狼ぉっ！',
      en: 'How my blood boils! Face me, Sekiro!',
    },
    {
      zh: '可憐孫兒的最後遺願啊……放馬過來吧！',
      ja: '哀れな孫の最後の願いじゃ……参れ、隻狼！',
      en: 'Pitiful grandchild—this was your last wish. Come, Sekiro!',
    },
  ],

  // ── 神魔之塔（五屬性主角：莫莉 / 肖恩 / 鄧肯 / 奈寶尼 / 安多）──
  molly: [
    {
      zh: '水元素聽我號令——界限突破！讓冰海星河連消吞沒整個戰場！',
      ja: '水エレメントよ、我が命に従え――限界突破・氷海星河！',
      en: 'Water elements heed my call—Limit Break: Frost Sea Cascade!',
    },
    {
      zh: '深海的智慧將化作無盡水符石——準備迎接冰晶之潮吧！',
      ja: '深海の叡智が無数の水ルーンとなる――氷晶の波を受け止めなさい！',
      en: 'Abyssal wisdom crystallizes into endless Water Runestones!',
    },
  ],
  sean: [
    {
      zh: '燃燒吧，龍焰之魂——界限突破！火焰符石全盤解放！',
      ja: '燃え上がれ、竜炎の魂――限界突破・業火の連斬！',
      en: 'Burn bright, dragon flame—Limit Break: Blazing Runestone Slash!',
    },
    {
      zh: '以龍焰騎士肖恩之名起誓——這記焚天斬擊絕不留情！',
      ja: '竜炎騎士ショーンの名に誓う――この一撃、容赦はしない！',
      en: 'On my honor as Flame Dragon Knight Sean—feel the inferno!',
    },
  ],
  duncan: [
    {
      zh: '感受大地的咆哮吧——界限突破！森羅木符石天崩地裂！',
      ja: '大地の咆哮を聞け――限界突破・森羅万象の天崩撃！',
      en: 'Hear the earth roar—Limit Break: Verdant Cataclysm!',
    },
    {
      zh: '在自然王者的戰斧面前，沒有任何敵人站得住腳！',
      ja: '大地王者の戦斧の前では、何者も立ち尽くすことはできぬ！',
      en: 'Before the Earth King’s axe, none can remain standing!',
    },
  ],
  nathaniel: [
    {
      zh: '以聖言之名審判一切——界限突破！光輝符石天譴降臨！',
      ja: '聖言の名のもとに裁きを下す――限界突破・光輝天罰！',
      en: 'By the Holy Scriptures—Limit Break: Celestial Judgement!',
    },
    {
      zh: '真理與聖光同在，破除虛妄的聖輝極光將於此刻綻放！',
      ja: '真理と聖光は共にあり――虚妄を貫く極光よ、今こそ放て！',
      en: 'Truth and holy light converge—shatter the darkness!',
    },
  ],
  endor: [
    {
      zh: '深淵符文共鳴吧——界限突破！暗元素萬象寂滅！',
      ja: '深淵のルーンよ共鳴せよ――限界突破・幽冥万象滅！',
      en: 'Abyssal runes resonate—Limit Break: Umbral Annihilation!',
    },
    {
      zh: '靈魂與暗影皆為吾之食糧……安多將帶你墜入無盡暗夜！',
      ja: '魂も影もすべて我が糧となる……終わらぬ闇夜へ堕ちなさい！',
      en: 'Soul and shadow alike sustain me—sink into endless night!',
    },
  ],

  // ── Starblast Tier 7 終極星艦 ──
  sbOdyssey: [
    {
      zh: 'Tier 7 重艦奧德賽——主砲能源充能 100%，發射毀滅級脈衝！',
      ja: 'Tier 7 重艦オデッセイ――主砲充填100%、殲滅パルス発射！',
      en: 'Tier 7 Odyssey—Main cannon at 100%! Firing mega pulse!',
    },
    {
      zh: '見識 Vanilla 最強單發火力——在巨大電漿球面前灰飛煙滅吧！',
      ja: '最強の一撃を思い知れ――巨大プラズマ砲で塵と化せ！',
      en: 'Witness maximum vanilla firepower—vaporize before the mega pulse!',
    },
  ],
  sbX3: [
    {
      zh: 'Shadow X-3 引擎極限加速——於音速軌跡中鎖定並貫穿目標！',
      ja: 'Shadow X-3 フルブースト――音速の軌跡で標的を撃ち抜く！',
      en: 'Shadow X-3 full boost—locking on and piercing at hyper-velocity!',
    },
    {
      zh: '玻璃大砲？只要速度夠快，你連我的尾焰都觸碰不到！',
      ja: 'スピードさえあれば、俺の残像にすら触れられまい！',
      en: 'Glass cannon? You won’t even graze my thruster trail!',
    },
  ],
  sbBastion: [
    {
      zh: 'Tier 7 堡壘全砲門解鎖——六連收斂火網，傾瀉無限彈幕！',
      ja: 'Tier 7 バスティオン全砲門解放――六連収束弾幕、掃射開始！',
      en: 'Tier 7 Bastion weapons free—unleashing the six-barrel bullet hose!',
    },
    {
      zh: '這就是 Bullet Hose 的壓制力——把整片星域徹底打穿！',
      ja: 'これぞ弾幕要塞の制圧力――宙域ごと撃ち抜くぞ！',
      en: 'Feel true bullet-hose suppression—shredding the entire sector!',
    },
  ],
  sbAries: [
    {
      zh: 'Tier 7 牡羊座超級裝甲啟動——滿載護盾，超新星轟炸全開！',
      ja: 'Tier 7 アリエス超装甲展開――最大シールド、超新星砲撃！',
      en: 'Tier 7 Aries heavy armor engaged—max shields, supernova barrage!',
    },
    {
      zh: '無人能擊穿全遊戲最厚的防禦——準備迎接裝甲衝角與爆炎齊射！',
      ja: '最強のシールドは誰にも抜けぬ――装甲衝角と爆炎を喰らえ！',
      en: 'Unbreakable hull shields at maximum—brace for ramming speed!',
    },
  ],

  // ── 神偷奶爸（維克特 Vector）──
  vector: [
    {
      zh: '因為我叫做 Vector！同時具備『方向』與『大小』！OH YEAH!!',
      ja: '俺の名はベクター！『方向』と『大きさ』を同時に備えた犯罪者だ！OH YEAH!!',
      en: 'Because I am VECTOR—committing crimes with both DIRECTION and MAGNITUDE! OH YEAH!!',
    },
    {
      zh: '食人魚發射槍、縮小光線、再加上偷來的月球——你剛才正式被 Vectored 啦！',
      ja: 'ピラニア銃に縮小光線、そして盗んだ月――今お前はベクターされたぜ！',
      en: 'Piranha gun, Shrink Ray, and the Moon—you just got VECTORED!',
    },
    {
      zh: '看清楚這身橘色連帽運動服吧——月球歸我維克特啦！',
      ja: 'このオレンジのジャージを見よ――月は俺ベクターのものだ！',
      en: 'Feast your eyes on this orange tracksuit—the Moon belongs to Vector!',
    },
  ],

  // ── Infinity Blade 不死神王 Raidriar ＆ 賽瑞斯 Siris ──
  raidriar: [
    {
      zh: '表現得不錯，你擊敗了我的部下……但現在才是真正的考驗——迎接你的末日吧！',
      ja: '見事だ、我が配下を倒したか……だが真の試練はここからだ――滅びを受けよ！',
      en: 'Most impressive. You have defeated my champions, but now you face the true test. Prepare to meet your doom!',
    },
    {
      zh: '跪伏於神王與無盡之劍面前——你不過是漫長輪迴中的又一具微塵！',
      ja: '神王とインフィニティ・ブレイドの前に跪け――貴様は長き輪廻の塵に過ぎぬ！',
      en: 'Kneel before the God King and the Infinity Blade—you are merely dust in the endless cycle!',
    },
    {
      zh: '不死族的王權永恆不滅——以此無盡聖光賜你徹底的解脫！',
      ja: '不死者の王権は永遠に滅びぬ――この無尽の光で永遠の眠りを授けよう！',
      en: 'The reign of the Deathless is eternal—let the Infinity Blade grant you oblivion!',
    },
  ],
  siris: [
    {
      zh: '為了終結代代相傳的血色犧牲——神王，今日我必將斬斷你的不朽王冠！',
      ja: '代々続いた血の犠牲を終わらせるため――神王よ、今日ここで貴様の不死を断ち切る！',
      en: 'To end generations of sacrifice—God King, today your immortality falls to my blade!',
    },
    {
      zh: '寒冰魔戒與烈焰魔戒之力共鳴——在無盡之劍的連擊下化為灰燼吧！',
      ja: '氷と炎の指輪が共鳴する――インフィニティ・ブレイドの連撃に散れ！',
      en: 'The Ring of Ice and Fire resonates—crumble beneath the strikes of the Infinity Blade!',
    },
    {
      zh: '無論多少次倒下與輪迴，這一次，沒有任何不死神明能阻止我的腳步！',
      ja: '幾度倒れ輪廻しようとも、この一撃だけは誰にも止めさせない！',
      en: 'No matter how many lives the cycle takes, not even the Deathless can stop this strike!',
    },
  ],
}

/** 解析勝利台詞（若為日系原作角色，附上原作日文句並以日文發聲） */
export function resolveVictoryQuote(charId: CharacterId, rawZh: string): ResolvedQuote {
  const lang = useLangStore.getState().lang
  const entry = quoteEntry(rawZh)
  const translated = tc(rawZh, undefined, lang)
  const jaCanon = entry?.ja
  if (JP_ORIGIN_CHARS.has(charId) && jaCanon) {
    return {
      main: lang === 'ja' ? jaCanon : translated,
      orig: lang === 'ja' ? undefined : jaCanon,
      speakText: jaCanon,
      speakLang: 'ja',
    }
  }
  return {
    main: translated,
    orig: undefined,
    speakText: translated,
    speakLang: lang,
  }
}

/** 挑選並解析角色大招電影特寫台詞（絕不與勝利台詞重複；日系角色引用原作日文原句 + 翻譯） */
export function pickUltQuote(charId: CharacterId): ResolvedQuote {
  const lang = useLangStore.getState().lang
  const pool = ULT_LINES[charId]
  const picked = pool[Math.floor(Math.random() * pool.length)]
  const isJp = JP_ORIGIN_CHARS.has(charId)
  const main = picked[lang] || picked.zh
  return {
    main,
    orig: isJp && lang !== 'ja' ? picked.ja : undefined,
    speakText: isJp ? picked.ja : main,
    speakLang: isJp ? 'ja' : lang,
  }
}

const HIGH_VOICE_CHARS = new Set<CharacterId>([
  'hibari', 'reimu', 'marisa', 'klee', 'hutao', 'miku', 'teto', 'saki', 'kotone', 'temari',
  'spe', 'suzuka', 'chisato', 'takina', 'bocchi', 'nijika', 'ryo', 'kita', 'kikuri',
  'tomori', 'anon', 'rana', 'soyo', 'taki', 'uika', 'mutsumi', 'umiri', 'nyamu', 'sakiko',
  'lumine', 'march7th', 'firefly', 'ellen', 'miyabi', 'jinhsi', 'nona', 'miramira',
  'kaoruko', 'akira', 'ruri', 'umi', 'miyo', 'maomao', 'neon', 'syuen', 'chinatsu', 'hina',
  'erika', 'arisa', 'rapi', 'anis', 'ladyfrog', 'siren', 'hornet', 'molly', 'endor',
])

const DEEP_VOICE_CHARS = new Set<CharacterId>([
  'kong', 'ryu', 'kaiba', 'sukuna', 'samura', 'zhongli', 'angelo', 'doh', 'jinshi',
  'kiyoka', 'rintaro', 'raloud', 'sojo', 'penitent', 'joseph', 'dad', 'tedlutz', 'stsRegent', 'genichiro', 'isshin',
  'duncan', 'sbOdyssey', 'sbBastion', 'sbAries',
])

let cachedVoices: SpeechSynthesisVoice[] = []
let speechTimer: ReturnType<typeof setTimeout> | null = null
if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
  try {
    const refreshVoices = () => { cachedVoices = window.speechSynthesis.getVoices() }
    refreshVoices()
    window.speechSynthesis.addEventListener?.('voiceschanged', refreshVoices)
  } catch { /* ignore */ }
}

/** 透過 Web Speech API 說出角色台詞（預先快取語音並延後 16ms 執行，避免大招啟動當幀主執行緒卡頓） */
export function speakQuote(charId: CharacterId, text: string, forcedLang?: Lang) {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return
  const { muted, volume } = useAudioStore.getState()
  if (muted || volume <= 0.01) return
  const clean = text.replace(/[「」『』]/g, '').replace(/——/g, '、').trim()
  if (!clean) return
  const lang = forcedLang ?? useLangStore.getState().lang
  const bcp47 = lang === 'ja' ? 'ja-JP' : lang === 'en' ? 'en-US' : 'zh-TW'
  const prefix = lang === 'ja' ? 'ja' : lang === 'en' ? 'en' : 'zh'
  if (speechTimer) { clearTimeout(speechTimer); speechTimer = null }
  speechTimer = setTimeout(() => {
    speechTimer = null
    try {
      const synth = window.speechSynthesis
      synth.cancel()
      const utt = new SpeechSynthesisUtterance(clean)
      utt.lang = bcp47
      const voices = cachedVoices.length ? cachedVoices : synth.getVoices()
      cachedVoices = voices
      const preferred =
        voices.find((v) => v.lang.toLowerCase() === bcp47.toLowerCase()) ??
        voices.find((v) => v.lang.toLowerCase().startsWith(prefix))
      if (preferred) utt.voice = preferred
      utt.volume = Math.min(1, Math.max(0.25, volume * 1.45))
      utt.pitch = HIGH_VOICE_CHARS.has(charId) ? 1.24 : DEEP_VOICE_CHARS.has(charId) ? 0.84 : 1.04
      utt.rate = lang === 'en' ? 1.12 : 1.18
      synth.speak(utt)
    } catch {
      /* 瀏覽器不支援或禁止語音合成時靜默降級 */
    }
  }, 16)
}

export function cancelUltSpeech() {
  if (speechTimer) { clearTimeout(speechTimer); speechTimer = null }
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return
  try { window.speechSynthesis.cancel() } catch { /* ignore */ }
}
