// 角色教學翻譯 1（鍵：角色代號:欄位）
export const GUIDES1 = `
tetro:trait ||| 技を出すと自動でブロックが積み上がる。特招で1〜4列消しのTETRISレーザー爆撃！ ||| Moves auto-stack blocks. Special triggers a 1-4 line TETRIS laser barrage!
tetro:summary ||| 戦いながら自動でテトリスが積み上がる！位置合わせは不要。通常攻撃や移動技で左3列が自動で埋まり、特招で一気に列消し爆発。 ||| Tetris stacks itself while you fight! No aiming needed: attacks and movement moves auto-fill the left 3 columns, then Special clears lines in one burst.
tetro:step0 ||| 自由に動き、【通常攻撃】や【左右/上+特招】で攻撃すると、背後の4×6マトリクスの左3列が自動で埋まる。 ||| Move freely and attack with [Attack] or [Left/Right/Up+Special]; the 4x6 matrix behind you auto-fills its left 3 columns.
tetro:step1 ||| 状態カードの「消去待ち」表示に注目。4列が光ったら【特招】か【下+特招】でブロックを落とし、「TETRIS!!」22mの破壊レーザーを発動！ ||| Watch the "Lines Ready" card. When 4 rows glow, press [Special] or [Down+Special] to drop the block and fire the 22m "TETRIS!!" laser!
tetro:step2 ||| 使ったブロックの種類で効果が変わる（体＝現在のブロック、横の小枠＝次）：Iは射程が伸び、Oは範囲が広がり、Tは上方判定が追加、Sは前進、Zは背後判定、Jは下段判定、Lは上段判定が追加。一度に4列消せるのはIブロックだけ（他は最大3列）。 ||| The block type you use adds a bonus (body = current block, small box = next): I reaches farther, O widens the area, T adds an upper hitbox, S lunges forward, Z adds a rear hitbox, J adds a low hitbox, L adds a high hitbox. Only an I block can clear 4 rows for TETRIS (others clear up to 3).
tetro:step3 ||| 囲まれたら【長押し特招】でマトリクスの全弾を放出。溜めたブロックがすべて跳ねる爆弾になって飛んでいく！ ||| When swarmed, [Hold Special] dumps the whole matrix: every stacked block becomes a bouncing bomb!
tetro:combo ||| 通常攻撃連打 / 左右+特招 (自動で4列積み) → 特招 (ハードドロップで4列TETRISレーザー!) → 長押し特招 (全弾一掃爆撃) ||| Attack spam / Left/Right+Special (auto-stack 4 rows) → Special (hard drop, 4-line TETRIS laser!) → Hold Special (full-matrix purge)
pacman:trait ||| 噛みつきでエネルギー回復・アーケードのゴースト召喚・消火栓の噴水とトランポリンで復帰 ||| Bites restore energy, summon arcade ghosts, hydrant fountain and trampoline recovery
pacman:summary ||| 変幻自在のアーケードの伝説！ゴースト・消火栓・フルーツ爆弾など多彩な道具で牽制でき、上特招の「トランポリン」で垂直復帰も抜群。 ||| An agile arcade legend! Ghosts, a fire hydrant and fruit bombs keep foes at bay, and the Up Special "trampoline" gives superb vertical recovery.
pacman:step0 ||| 【特招】でカラフルなピクセルゴーストを直線に放って妨害し、【長押し特招】で威力の高い跳ねるフルーツ爆弾を投げよう。 ||| Use [Special] to send pixel ghosts in a line, and [Hold Special] to lob a powerful bouncing fruit bomb.
pacman:step1 ||| 近くで囲まれたら【下+特招】の消火栓噴射で周囲の敵をまとめて弾き飛ばす！ ||| When surrounded up close, [Down+Special] hydrant spray knocks everyone away!
pacman:step2 ||| 切り込むときは【左右+特招】のパワーペレットダッシュ。通常攻撃の噛みつきが当たるとエネルギーも回復し続ける。 ||| Dive in with [Left/Right+Special] Power Pellet Dash; landing bite attacks keeps restoring energy.
pacman:combo ||| 長押し特招 (フルーツ爆弾) → 左右+特招 (パワーペレットダッシュで追撃) → 下+特招 (消火栓でフォロー) ||| Hold Special (fruit bomb) → Left/Right+Special (Power Pellet dash chase) → Down+Special (hydrant follow-up)
mario:trait ||| 跳ねるファイアボール＋黄金のマント＋土管で足元から奇襲＋コイン昇龍拳 ||| Bouncing fireballs + golden cape + pipe ambush from below + coin rising uppercut
mario:summary ||| 最もバランスの取れたオールラウンダー！跳ねるファイアボールで遠距離から牽制し、長押し特招の「土管奇襲」で敵の足元から飛び出して致命の一撃を与える。 ||| The most balanced all-rounder! Bouncing fireballs pressure from afar, and Hold Special "Pipe Ambush" pops out under enemies for a deadly hit.
mario:step0 ||| 開幕は【特招】のファイアボールを跳ねさせて相手をジャンプさせ、【左右+特招】の黄金マント回転斬りや【通常攻撃】の2連キックで攻める。 ||| Open with [Special] bouncing fireballs to force jumps, then press in with [Left/Right+Special] golden cape spin or [Attack] double kick.
mario:step1 ||| 敵が遠くでぼんやりしていたり着地したところを見たら、【長押し特招】の土管奇襲で足元へ瞬間移動して突き上げる！ ||| When an enemy idles far away or is landing, [Hold Special] pipe ambush teleports you under them to burst upward!
mario:step2 ||| 密着してとどめを刺すなら【上+特招】のコイン昇龍拳、空中では【下+特招】のヒップドロップで制圧。 ||| To finish up close, use [Up+Special] coin rising uppercut, or [Down+Special] ground pound in the air.
mario:combo ||| 特招 (ファイアボール牽制) → 長押し特招 (土管で足元から出現) → 上+特招 (コイン昇龍拳で追撃) ||| Special (fireball pressure) → Hold Special (pipe pop-out) → Up+Special (coin uppercut follow-up)
invader:trait ||| 8ビットレーザーで牽制・UFOトラクタービーム・ピクセルワープとバリア砲台 ||| 8-bit laser pressure, UFO tractor beam, pixel warp and shield turret
invader:summary ||| 古典シューティングのボス型遠距離砲台。遠くにバリア力場を築き、高貫通レーザーを放ち、UFOのトラクタービームで敵の逃走を封じる。 ||| A classic shooter boss-style long-range turret. Set up barrier fields from afar, fire highly piercing lasers, and pin enemies with the UFO tractor beam.
invader:step0 ||| 【通常攻撃】と方向通常攻撃で8ビットレーザーを撃ち続け、敵の横からの接近を封じる。 ||| Keep firing 8-bit lasers with [Attack] and directional attacks to block enemies' horizontal approach.
invader:step1 ||| 【長押し特招】で足元にピクセルバリア（近づく敵は減速してダメージ）を設置し、同時に貫通する青緑のレーザーを撃つ！ ||| [Hold Special] places a pixel barrier at your feet (nearby enemies are slowed and damaged) while firing a piercing cyan beam!
invader:step2 ||| 【特招】のUFOトラクタービームで前方の敵を吸い上げ、場外に出たら【上+特招】で瞬間移動して復帰。 ||| [Special] UFO tractor beam sucks enemies upward; if knocked out, [Up+Special] teleports you back up.
invader:combo ||| 長押し特招 (バリア設置＋貫通砲) → 特招 (UFOトラクタービームで捕獲) → 通常攻撃+特招 (溜め強攻撃) ||| Hold Special (barrier + piercing cannon) → Special (UFO tractor beam grab) → Attack+Special (charged heavy)
bomber:trait ||| 十字爆裂弾・爆弾キックで滑走・三連地雷で全域爆破 ||| Cross blast bombs, kick-slide bombs, triple mine field blasts the whole stage
bomber:summary ||| 爆発は芸術！ほぼすべての特招が広範囲の爆炎判定を生み、乱戦では大勢をまとめて吹き飛ばせる。 ||| Explosions are art! Nearly every Special creates a wide fire blast, sending many foes flying in a brawl.
bomber:step0 ||| 中距離では【特招】の十字爆裂弾と【長押し特招】の三連高爆地雷でプラットフォーム全体を覆おう。 ||| At mid range, cover the whole platform with [Special] cross bombs and [Hold Special] triple high-explosive mines.
bomber:step1 ||| 直線上のターゲットを素早く狙うなら、【左右+特招】で爆弾をキックして滑走させ、一気に起爆！ ||| To hit a target in a straight line fast, [Left/Right+Special] kicks a bomb sliding across to detonate!
bomber:step2 ||| 【上+特招】の爆風ロケットジャンプは、強力な復帰と頭上の敵の吹き飛ばしを両立できる。 ||| [Up+Special] blast rocket jump gives strong recovery and blasts enemies overhead.
bomber:combo ||| 長押し特招 (三連地雷で場を制圧) → 左右+特招 (爆弾キックで前進) → 上+特招 (ロケットジャンプでフィニッシュ) ||| Hold Special (triple mines) → Left/Right+Special (kick bomb advance) → Up+Special (rocket jump finish)
snake:trait ||| 毒牙で噛みつき「リンゴでエネルギー・体力回復」・Z字蛇行奇襲・貪欲な迷路 ||| Venom bite "apple heals energy and HP", zigzag slither ambush, greedy maze
snake:summary ||| 高機動の奇襲＋継戦型ファイター。通常攻撃の「毒牙でリンゴ噛み」が当たるとエネルギー8回復し、自分の与ダメージ蓄積を1.5%下げる。超高速の蛇行で戦場を駆け抜けよう。 ||| A high-mobility ambusher with staying power. The "venom apple bite" attack restores 8 energy and lowers your damage by 1.5%; weave through the field with fast slithers.
snake:step0 ||| 超高速移動と【左右+特招】のZ字蛇行奇襲で敵の砲火をかわし、密着して攻める。 ||| Dodge enemy fire with super-fast movement and [Left/Right+Special] zigzag ambush to close in.
snake:step1 ||| 接近したら【通常攻撃】連打で噛みつき、「リンゴ」効果で体力とエネルギーを回復。【長押し特招】で貪欲な蛇の迷路を置いてダメージを与える。 ||| Up close, mash [Attack] to bite and trigger the "apple" heal for HP and energy; [Hold Special] lays a snake maze that drains health.
snake:step2 ||| 中距離では【特招】の赤リンゴ爆弾を投げ、空中では【下+特招】の巨大な尾の叩きつけで追撃。 ||| At mid range throw [Special] red apple bombs; in the air finish with [Down+Special] giant tail slam.
snake:combo ||| 長押し特招 (迷路で減速) → 左右+特招 (Z字蛇行で突入) → 通常攻撃で噛みつき吸収 → 特招 (リンゴ爆弾で追撃) ||| Hold Special (maze slow) → Left/Right+Special (zigzag dash-in) → Attack bites to drain → Special (apple bomb follow-up)
frogger:trait ||| 超長いカエルの舌で遠距離通常攻撃・丸太と高速トラック召喚・全キャラ最高のジャンプ ||| Super-long frog tongue ranged attack, summons logs and fast trucks, highest jump of all
frogger:summary ||| リーチが長く、空中制圧力最強のジャンプ職人！長い舌の鞭打ちはリーチ驚異的で、定番の丸太や高速道路の大型トラックで地面を薙ぎ払う。 ||| A long-reach jumping expert with the best air control! The long-tongue whip has amazing range, and classic logs and highway trucks sweep the ground.
frogger:step0 ||| 普通の近接キャラより少し離れた安全距離を保ち、【通常攻撃】の長い舌の鞭で着実に削ろう。 ||| Keep a slightly longer safe distance than melee fighters and chip away with the [Attack] long-tongue whip.
frogger:step1 ||| 相手が着地するタイミングで【左右+特招】の高速道路トラック召喚を発動。トラックと自分の突進で二重に轢く！ ||| When a foe lands, use [Left/Right+Special] highway truck summon: the truck and your own charge hit twice!
frogger:step2 ||| 【特招】の丸太で地面を制圧し、場外に出たら【上+特招】のカエル大ジャンプでほぼ確実に復帰できる。 ||| Control the ground with [Special] logs; if knocked out, [Up+Special] frog mega-jump almost always gets you back.
frogger:combo ||| 通常攻撃 (長い舌で鞭打ち) → 特招 (丸太で押し込み) → 左右+特招 (高速トラック召喚で激突) ||| Attack (tongue whip) → Special (log push) → Left/Right+Special (summon truck crash)
kong:trait ||| スーパーアーマーの鉄頭突進・重い転がる樽・全キャラ最強の溜めゴリラパンチ ||| Super-armor iron-head charge, heavy rolling barrels, strongest charged gorilla punch
kong:summary ||| パワー型の重量級！一発の威力と吹っ飛ばし力は全キャラでもトップクラス。【左右+特招】の鉄頭突進は無敵のスーパーアーマー付きで、溜めパンチは一撃で高ダメージの敵を倒せる。 ||| A power-type heavyweight! Single-hit power and knockback rank among the best. The [Left/Right+Special] iron-head charge has super armor, and the charged punch can KO high-damage foes in one hit.
kong:step0 ||| 遠くから【特招】の転がる樽を投げて相手をジャンプさせ、スーパーアーマーの【左右+特招】鉄頭突進で防御を突き破る。 ||| Throw [Special] rolling barrels from afar to force jumps, then break defenses with the super-armor [Left/Right+Special] iron-head charge.
kong:step1 ||| 敵が密集しているところで【下+特招】の地震ダブルスラップを叩き込み、広範囲で吹き飛ばす。 ||| When enemies cluster, [Down+Special] quake double slap sends them flying over a wide area.
kong:step2 ||| 隙を見て【長押し特招】でゴリラパンチを溜め、フルチャージで当てれば破壊的な吹っ飛ばし！ ||| Find an opening and [Hold Special] to charge the gorilla punch; a full-charge hit has devastating knockback!
kong:combo ||| 特招 (転がる樽) → 左右+特招 (スーパーアーマーの鉄頭突進で接近) → 長押し特招 (溜めゴリラパンチ) ||| Special (rolling barrel) → Left/Right+Special (super-armor charge in) → Hold Special (charged gorilla punch)
pong:trait ||| 跳ねるエネルギー弾・七色ブロックの5連弾幕・ネオンの高速体当たり ||| Bouncing energy balls, rainbow brick five-shot barrage, neon high-speed ram
pong:summary ||| 高速の幾何学弾幕シューター！高速で反射するエネルギー弾と五色の扇形ブロック弾を撃ち、戦場を密集したブロック崩しのピンボールに変える。 ||| A high-speed geometric barrage shooter! Fast ricocheting energy balls and five-color fan brick shots turn the arena into a dense breakout pinball table.
pong:step0 ||| 【通常攻撃】のサーブと【特招】のブロック崩しボールを、異なる放物線で跳ね続けさせて敵を襲わせる。 ||| Keep [Attack] serves and [Special] breakout balls bouncing on different arcs to harass enemies.
pong:step1 ||| 【長押し特招】の七色ブロック爆砕陣は、五色の扇形ブロック弾を5発一度に撃つ。8人乱戦では複数人に同時命中しやすい！ ||| [Hold Special] rainbow brick burst fires 5 fan-shaped colored bricks at once; in 8-player brawls it easily hits several foes!
pong:step2 ||| 迫られたら【左右+特招】のネオンパドル体当たりで反撃、または【上+特招】のツインレーザーで上昇して距離を取る。 ||| When pressed, counter with [Left/Right+Special] neon paddle ram, or rise with [Up+Special] twin laser.
pong:combo ||| 特招 (跳ねるボールで位置を封じる) → 長押し特招 (5連の七色ブロック陣) → 左右+特招 (パドルで吹き飛ばし) ||| Special (bouncing ball zoning) → Hold Special (five-brick rainbow array) → Left/Right+Special (paddle launch)
reimu:trait ||| 博麗の霊符三連弾幕・高く跳ねる陰陽玉・退魔八方結界と夢想封印 ||| Hakurei talisman triple barrage, high-bouncing Yin-Yang Orb, exorcism octagram barrier and Fantasy Seal
reimu:summary ||| 東方Projectの主人公！「弾幕制圧＋結界でコントロール」が得意な紅白の巫女。お祓い棒で霊符を撃ち、陰陽玉はよく跳ね、大技の夢想封印は自動で敵を追尾する。 ||| The Touhou Project protagonist! A red-and-white shrine maiden who excels at barrage suppression plus barrier control. Gohei swings shoot talismans, the Yin-Yang Orb bounces hard, and the ult Fantasy Seal homes in on enemies.
reimu:step0 ||| 動きながら【通常攻撃】でお祓い棒を振って霊符を撃ち、中〜遠距離では【特招】で三連の扇形霊符弾幕をばらまく。 ||| Move while using [Attack] to swing the gohei and shoot talismans; at mid-to-long range spam [Special] for a three-shot fan talisman barrage.
reimu:step1 ||| 敵の着地点に【長押し特招】で博麗大結界を置いて継続ダメージと減速を与え、【左右+特招】で巨大な高跳ね陰陽玉を投げる。 ||| Place a Hakurei Great Barrier with [Hold Special] on landing spots for damage over time and slow, then throw a huge high-bouncing Yin-Yang Orb with [Left/Right+Special].
reimu:step2 ||| 囲まれたら【下+特招】の退魔八方結界で周囲を弾き飛ばし、場外に出たら【上+特招】の亜空穴で無重力瞬間移動して高く復帰！ ||| When surrounded, [Down+Special] exorcism octagram blows everyone away; if knocked out, [Up+Special] Sub-Space Hole teleports you high back to the stage!
reimu:combo ||| 長押し特招 (博麗大結界で減速) → 左右+特招 (陰陽玉で制圧) → 特招 (三連霊符弾幕で追撃) ||| Hold Special (Hakurei barrier slow) → Left/Right+Special (Yin-Yang Orb pressure) → Special (triple talisman barrage follow-up)
marisa:trait ||| 魔導スターダストミサイル・彗星ほうきで超高速突進・ミニ八卦炉の溜め魔砲とマスタースパーク ||| Stardust missiles, comet-broom rush, charged Mini-Hakkero cannon and Master Spark
marisa:summary ||| 東方Projectの高火力魔法使い！非常に速く爆発力も驚異的。ほうきのブレイジングスターで高速突貫し、八卦炉の魔砲と全画面マスタースパークで相手を粉砕する。 ||| A high-firepower Touhou mage! Very fast with astonishing burst; charge in on the Blazing Star broom and crush foes with the Hakkero cannon and full-screen Master Spark.
marisa:step0 ||| 中距離では【特招】の魔導スターダスト三連ミサイルを連射し、【通常攻撃】のほうき星屑スイングで先手を取る。 ||| At mid range spam [Special] stardust triple missiles, and take the initiative with [Attack] broom stardust swing.
marisa:step1 ||| 敵が同じ高さに並んだら【左右+特招】の彗星「ブレイジングスター」で高速突貫、または【長押し特招】で八卦炉魔砲を溜めて全体を薙ぎ払う！ ||| When enemies line up, [Left/Right+Special] Comet "Blazing Star" rushes through, or [Hold Special] charges the Hakkero cannon to sweep the whole field!
marisa:step2 ||| 敵の頭上で【下+特招】の高爆ポーションを投下すると、自分は反動で上に跳ねる。安全で高ダメージ！ ||| Above an enemy, [Down+Special] drops a high-explosive potion and bounces you upward: safe and high-damage!
marisa:combo ||| 特招 (スターダストミサイル牽制) → 左右+特招 (ブレイジングスター突進) → 長押し特招 (八卦炉の溜め魔砲) ||| Special (stardust missile pressure) → Left/Right+Special (Blazing Star rush) → Hold Special (charged Hakkero cannon)
ryu:trait ||| 波動拳で牽制・無敵昇龍拳・竜巻旋風脚と真空波動拳 ||| Hadouken pressure, invincible Shoryuken, Tatsumaki Senpukyaku and Shinku Hadouken
ryu:summary ||| 『ストリートファイター』の波動の格闘家！地上の波動拳で制圧し、竜巻旋風脚で突進。発生から無敵の強力な対空「昇龍拳」も備える。 ||| The classic Street Fighter Hadou fighter! Zone with ground Hadoukens, rush with Tatsumaki Senpukyaku, and anti-air with the invincible-startup Shoryuken.
ryu:step0 ||| 中距離では【特招】の波動拳や【長押し特招】の灼熱波動拳で相手にジャンプを強いる。 ||| At mid range, [Special] Hadouken or [Hold Special] Shakunetsu Hadouken forces opponents to jump.
ryu:step1 ||| 相手が飛び込んできたら、【上+特招】の昇龍拳を無敵で当てて吹き飛ばせ！ ||| When opponents jump in, hit them with an invincible [Up+Special] Shoryuken and blast them away!
ryu:step2 ||| 地上では【左右+特招】の竜巻旋風脚で長距離の連続蹴り、または【下+特招】の気合の崩拳で耐えて反撃。 ||| On the ground, [Left/Right+Special] Tatsumaki Senpukyaku for long-range multi-kicks, or [Down+Special] Kiai punch to tank and counter.
ryu:combo ||| 通常攻撃連打 (正拳→鳩尾砕き) → 左右+特招 (竜巻旋風脚) / 上+特招 (昇龍拳でフィニッシュ) ||| Attack string (straight → Solar Plexus Strike) → Left/Right+Special (Tatsumaki) / Up+Special (Shoryuken finish)
chunli:trait ||| 超高速の百裂脚・旋回鶴脚蹴・気功拳と奥義気功掌 ||| Super-fast Hyakuretsukyaku, spinning bird kick, Kikoken and Kikosho
chunli:summary ||| 『ストリートファイター』の俊足の脚技の達人！高機動の連続蹴りで制圧力が非常に高く、百裂脚で素早くダメージ%を稼ぎ、旋回鶴脚蹴は突進と復帰を兼ねる。 ||| The Street Fighter leg-technique master! High-mobility kick strings suppress hard, Hyakuretsukyaku quickly stacks damage %, and the spinning bird kick doubles as a rush and a recovery.
chunli:step0 ||| 密着戦で【通常攻撃】を連打して【特招】の百裂脚へつなげ、一瞬で多段コンボを叩き込む！ ||| In close combat, chain [Attack] into [Special] Hyakuretsukyaku for an instant multi-hit combo!
chunli:step1 ||| 横の追撃や崖からの復帰には【左右+特招】の旋回鶴脚蹴を。空中でも長く水平に滑空できる。 ||| For sideways chases or ledge recovery use [Left/Right+Special] spinning bird kick; it can glide horizontally for a long time in the air.
chunli:step2 ||| 高所からの急降下は【下+特招】の覇山蹴で地面を叩き、遠距離は【長押し特招】の気功拳で牽制する。 ||| Dive from high up with [Down+Special] Hazanshu to smash the ground, and pressure from afar with [Hold Special] Kikoken.
chunli:combo ||| 通常攻撃 → 特招 (百裂脚で連打) → 上+特招 (天昇脚で撃墜) ||| Attack → Special (Hyakuretsukyaku barrage) → Up+Special (Tenshokyaku knock-down)
yugi:trait ||| ブラック・マジシャンの貫通砲・聖なる彗星の反撃・エクゾディアの封印！ ||| Dark Magician piercing cannon, sacred comet counter, Exodia seal!
yugi:summary ||| 『遊戯王』初代デュエルキング！魔導の遠距離攻撃、反撃罠「反射力」、天空龍の雷撃を併せ持ち、切りふだボールを割るとエクゾディアを召喚して全体を壊滅させる！ ||| The original Yu-Gi-Oh! Duel King! Combines magic ranged attacks, the counter trap "Reflect Power," and sky-dragon lightning; break the Final Smash Ball to summon Exodia and wipe out the field!
yugi:step0 ||| 中〜遠距離では【特招】のブラック・マジシャン貫通ビームと、【長押し特招】のオシリスの雷弾でコントロール・爆撃する。 ||| At mid-to-far range, control and bombard with [Special] Dark Magician piercing beams and [Hold Special] Osiris lightning bombs.
yugi:step1 ||| 相手が密着して攻めてきたら【下+特招】で「神聖彗星－反射力－」を発動し、無敵で周囲を弾き飛ばす！ ||| When opponents press in, [Down+Special] triggers "Sacred Comet: Reflect Power," blowing everyone away while invincible!
yugi:step2 ||| 場外に出たら【上+特招】の光の護封剣で真上に瞬間移動して復帰し、【左右+特招】のガイア・ザ・ドラゴンの槍殺で奇襲する。 ||| If knocked out, [Up+Special] Swords of Revealing Light teleports you straight up back to the stage, and [Left/Right+Special] Gaia the Fierce Knight spear charge ambushes.
yugi:combo ||| 下+特招 (反射力で弾く) → 特招 (ブラック・マジシャンで追撃) → 長押し特招 (天空龍の雷撃で爆破) ||| Down+Special (Reflect Power parry) → Special (Dark Magician follow-up) → Hold Special (sky-dragon lightning blast)
kaiba:trait ||| 滅びの爆裂疾風弾・死のデッキ破壊ウイルス領域・青眼の究極竜！ ||| Burst Stream of Destruction, Crush Virus zone, Blue-Eyes Ultimate Dragon!
kaiba:summary ||| 『遊戯王』海馬コーポレーション社長！通常攻撃でカードの刃を飛ばし、青眼の白龍の貫通ブレス「滅びの爆裂疾風弾」と死のデッキ破壊ウイルス領域で敵を削り続ける。 ||| The Yu-Gi-Oh! president of Kaiba Corporation! Basic attacks fire card blades, and Blue-Eyes White Dragon's piercing Burst Stream of Destruction plus the Crush Virus zone keep draining enemies.
kaiba:step0 ||| 普段は【通常攻撃】のカードの刃と【特招】の滅びの爆裂疾風弾で遠くから敵を制圧する。 ||| Normally, suppress enemies from afar with [Attack] card blades and [Special] Burst Stream of Destruction.
kaiba:step1 ||| ステージ中央を取ったら【下+特招】で「死のデッキ破壊ウイルス」を発動し、減速＋継続ダメージの暗紫色の力場を残す！ ||| Holding stage center, [Down+Special] launches "Crush Virus," leaving a dark-purple field that slows and deals damage over time!
kaiba:step2 ||| 中距離で隙を見つけたら【長押し特招】のエネミーコントローラーで長い硬直を与え、【左右+特招】の青眼の翼突進で吹き飛ばす！ ||| At mid range, punish openings with [Hold Special] Enemy Controller for long stun, then ram with [Left/Right+Special] Blue-Eyes wing charge!
kaiba:combo ||| 下+特招 (ウイルスで減速＋継続ダメージ) → 長押し特招 (エネミーコントローラーで拘束) → 左右+特招 / 特招 (爆裂疾風弾) ||| Down+Special (virus slow + damage) → Hold Special (Enemy Controller) → Left/Right+Special / Special (Burst Stream)
omnom:trait ||| Cut the Ropeのお菓子好きモンスター・クモの糸で引き寄せコントロール・バブルで浮遊 ||| Cut the Rope candy-loving monster, spider-silk pull control, bubble float
omnom:summary ||| 『Cut the Rope』のかわいい緑のモンスター！クモの糸で敵を引き寄せて減速させ、キャンディー爆弾と三つ星キャンディー雨で全体を爆撃する。 ||| The cute green monster from Cut the Rope! Pull and slow enemies with spider silk, then bombard everyone with candy bombs and three-star candy rain.
omnom:step0 ||| まず【長押し特招】でクモの糸の減速陣を張って敵を引き寄せ、【通常攻撃】のベタベタ舌の連続噛みつきでダメージを与える。 ||| First [Hold Special] sets a spider-silk slow zone that pulls enemies in, then dish out damage with [Attack] sticky tongue bites.
omnom:step1 ||| 中距離では【特招】のキャンディー爆弾で牽制し、【左右+特招】でロープを切って振り子の勢いで突撃！ ||| At mid range pressure with [Special] candy bombs, or [Left/Right+Special] cut the rope and swing in!
omnom:step2 ||| 場外に出たら【上+特招】のバブルで浮かび上がる。垂直方向の浮力が高く簡単に復帰できる。 ||| If knocked out, [Up+Special] bubble floats you up; its high vertical lift makes recovery easy.
omnom:combo ||| 長押し特招 (糸で引き寄せ減速) → 通常攻撃連打 (ベタベタ舌で大噛みつき) → 特招 (キャンディー爆弾) ||| Hold Special (silk pull and slow) → Attack spam (sticky tongue bites) → Special (candy bomb)
tom:trait ||| トーキングトムのオウム返しの音波・クリームパイを顔面に・ミルクをこぼして減速 ||| Talking Tom echo soundwave, cream pie to the face, spilled milk slow
tom:summary ||| 『トーキングトム』の機敏な近接妨害型！エコー音波の貫通で牽制し、ミルクをこぼして敵を滑らせ減速させ、クリームパイで相手を吹き飛ばす。 ||| Talking Tom is an agile melee harasser! Pierce with echo soundwaves, spill milk to slip and slow enemies, and launch foes with cream pies.
tom:step0 ||| 中距離では【特招】のエコー音波で複数人を貫通させ、【左右+特招】の猫の飛びつきで密着する。 ||| At mid range, [Special] echo soundwave pierces multiple foes, and [Left/Right+Special] cat pounce gets you close.
tom:step1 ||| プラットフォームの要所で【下+特招】のミルクこぼしを使い、滑る減速エリアを残して相手の動きを制限する。 ||| Use [Down+Special] milk spill at key platform chokepoints to leave a slippery slow zone and limit enemy movement.
tom:step2 ||| ダメージが溜まった敵には【長押し特招】のクリームパイでフィニッシュ！ ||| Finish high-damage enemies with [Hold Special] cream pie!
tom:combo ||| 下+特招 (ミルクで減速) → 左右+特招 (飛びついて接近) → 長押し特招 (クリームパイで吹き飛ばし) ||| Down+Special (milk slow) → Left/Right+Special (pounce in) → Hold Special (cream pie launch)
ben:trait ||| トーキングベンの化学毒ガス領域・4色ローテーションの薬品・"Yes?"/"No." ||| Talking Ben chemical gas zone, four-color rotating potions, "Yes?"/"No."
ben:summary ||| 『トーキングベン』の毒ガス陣地を築く学者！薬は赤＝爆発、緑＝毒の輪、青＝凍結減速、黄＝重力吸引の順に投げ（プレイヤー枠に次の薬が表示される）、腐食ガスのフラスコでプラットフォームを封鎖する。 ||| Talking Ben is a scholar who builds poison-gas strongholds! Potions rotate red = explosion, green = poison ring, blue = freeze slow, yellow = gravity pull (the player card shows the next one), and corrosive gas flasks lock down platforms.
ben:step0 ||| 敵が必ず通る場所で【長押し特招】の腐食ガスフラスコを置き、毎秒大きな毒ダメージを与え続ける。 ||| At enemy chokepoints, [Hold Special] plants a corrosive gas flask that deals heavy poison damage every second.
ben:step1 ||| 中〜遠距離では【特招】を連投：薬は赤（爆発）→緑（毒の輪）→青（減速）→黄（吸引）の順。プレイヤー枠の「次の一本」を見てコンボを組もう。 ||| At mid-to-far range spam [Special]: potions go red (explosion) → green (poison ring) → blue (slow) → yellow (pull). Watch the "Next" in the player card to plan combos.
ben:step2 ||| 囲まれたら【下+特招】の「No.」拒絶の地震で敵を全員弾き飛ばす！ ||| When surrounded, [Down+Special] "No." rejection quake blasts every enemy away!
ben:combo ||| 長押し特招 (ガスフラスコで減速＋ダメージ) → 特招 (化学試験管で爆破) → 下+特招 (No.で吹き飛ばし) ||| Hold Special (gas flask slow + damage) → Special (chemical test tube blast) → Down+Special (No. blowback)
`
