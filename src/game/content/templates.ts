// 教學頁與招式說明用的固定句型。格式：中文 ||| 日文 ||| 英文（{k}／{s}／{label} 是變數）
export const TEMPLATES_TSV = `
# ---- 招式標籤 ----
最終奧義 ||| 最終奥義 ||| Final Smash
↑ 回場技 ||| ↑ 復帰技 ||| ↑ Recovery
自動追蹤 ||| 自動追尾 ||| Homing
貫穿光波 ||| 貫通ビーム ||| Piercing beam
範圍爆炸 ||| 範囲爆発 ||| Area blast
拋物線彈道 ||| 放物線弾道 ||| Arcing shot
遠程投射 ||| 遠距離射撃 ||| Ranged shot
可蓄力 ||| ため可能 ||| Chargeable
多段連攜 ||| 多段連携 ||| Multi-hit chain
防反 / 吸收 ||| カウンター / 吸収 ||| Counter / Absorb
召喚協戰 ||| 召喚で援護 ||| Summons ally
高速位移 ||| 高速移動 ||| Fast dash
自我回復 ||| 自己回復 ||| Self heal
定身牽制 ||| 拘束 ||| Pins target
強制下墜 ||| 強制落下 ||| Forced fall
凍結 ||| 凍結 ||| Freeze
燃燒 ||| 燃焼 ||| Burn
感電 ||| 感電 ||| Shock
中毒 ||| 毒 ||| Poison
強力擊飛 ||| 強力な吹っ飛ばし ||| Strong knockback
快速出招 ||| 発生が速い ||| Fast startup
# ---- 異常狀態 ----
凍結無法行動 ||| 凍りついて動けなくなる ||| freezes the target solid
持續灼傷 ||| 継続的にやけどを負わせる ||| burns the target over time
感電麻痺 ||| 感電させて麻痺させる ||| shocks and paralyzes the target
中毒持續扣血 ||| 毒で継続的にダメージを与える ||| poisons the target for damage over time
命中目標將附帶{s} ||| 命中した相手を{s} ||| Hits also inflict: {s}
異常狀態 ||| 状態異常にする ||| a status effect
# ---- 關鍵字說明 ----
擺出防禦架式，擋下或吸收來襲攻擊後立刻順勢反擊 ||| 防御の構えで攻撃を受け止め、すぐに反撃する ||| Takes a guard stance, then counters right after blocking or absorbing an attack
獲得短暫防護或霸體減傷效果，適合硬拚換血 ||| 短時間の防御効果やスーパーアーマーを得る。ごり押しの打ち合いに向く ||| Gains brief protection or super armor, good for trading hits
召喚夥伴、分身或使魔協同作戰並自動追擊對手 ||| 仲間や分身、使い魔を呼び出して自動で追撃させる ||| Summons allies, clones or familiars that chase opponents automatically
在戰場上設置滯留陷阱或結界，敵人踩入即會中招 ||| 場に罠や結界を設置し、踏んだ相手に命中する ||| Sets a lingering trap or barrier that hits anyone who steps in
產生強大牽引力，把附近敵人拉向核心控制站位 ||| 強い引力で周囲の相手を中心へ引き寄せる ||| Creates a strong pull that drags nearby enemies to the center
高速空間移動或換位突襲，適合繞背奇襲或脫離險境 ||| 高速移動や位置入れ替えで奇襲する。背後を取ったり危機を脱するのに便利 ||| Teleports or swaps position for a flank attack or an escape
恢復自身狀態並穩住場上續航 ||| 自分の状態を回復して粘る ||| Restores your own state and keeps you in the fight
往高空高速衝刺，兼顧空中追擊與場外回場救命 ||| 高く素早く飛び上がる。空中追撃にも復帰にも使える ||| Rockets upward, useful for air chasing and for recovering from off-stage
朝前方快速位移突進並掃蕩沿途對手 ||| 前方へ素早く突進し、道中の相手を巻き込む ||| Dashes forward and sweeps up opponents along the way
引發大範圍爆風與高吹飛衝擊，適合終結殘血敵人 ||| 広範囲の爆風で大きく吹き飛ばす。とどめ向き ||| Causes a wide blast with heavy knockback, good for finishing weakened foes
射出長距離直線光波貫穿對手，封鎖水平走位 ||| 長距離の光線で相手を貫き、横の動きを封じる ||| Fires a long straight beam that pierces opponents and shuts down horizontal movement
以自身為中心向四周擴散衝擊波，彈開近身敵人 ||| 自分を中心に衝撃波を広げ、近くの相手を弾き飛ばす ||| Sends a shockwave outward from you, knocking back close enemies
可長按累積威力的爆發技，蓄滿後大幅強化擊飛 ||| 長押しで威力を溜められる技。フルチャージで吹っ飛ばしが大幅に上がる ||| A burst move you can hold to charge; fully charged it launches much farther
連續傾瀉多段攻擊壓制對手護盾與硬直 ||| 連続の多段攻撃でシールドや硬直を押し込む ||| Pours out a flurry of hits that pressures shields and stuns
附帶雷電屬性，命中後可使目標感電麻痺 ||| 雷属性。命中すると相手を感電させて麻痺させる ||| Lightning element: hits can shock and paralyze the target
附帶極寒冰屬性，命中可將敵人凍結成冰塊 ||| 氷属性。命中すると相手を凍らせる ||| Ice element: hits can freeze enemies solid
附帶熾熱火屬性，命中後持續燃燒消耗對手 ||| 炎属性。命中すると相手を燃やして削り続ける ||| Fire element: hits keep burning the target
附帶劇毒侵蝕，命中後令敵人持續承受傷害 ||| 猛毒を帯びる。命中した相手は継続ダメージを受ける ||| Poisonous: hit enemies keep taking damage
# ---- 動作說明 ----
朝前方投出彈體，命中敵人或落地時觸發範圍爆炸 ||| 前方に弾を投げ、命中または着弾で範囲爆発する ||| throws a projectile that explodes on hit or landing
朝前方貫穿射出，可同時擊穿多名對手 ||| 前方に貫通弾を撃ち、複数の相手を同時に撃ち抜く ||| fires a piercing shot that can hit several opponents at once
朝前方發射遠程彈體進行牽制 ||| 前方に遠距離弾を撃って牽制する ||| fires a ranged projectile to keep opponents at bay
彈道帶重力拋物線，適合封鎖落點 ||| 重力で放物線を描くので、落下地点を封じるのに向く ||| the arc is affected by gravity, good for zoning a landing spot
向前方橫掃出一道寬廣判定軌跡 ||| 前方を広く薙ぎ払う ||| sweeps a wide arc in front of you
迅速近身揮擊壓制對手 ||| 素早く近づいて攻撃し、相手を押さえ込む ||| closes in quickly and strikes to pressure the opponent
彈體會自動鎖定並追蹤鄰近目標 ||| 弾が近くの相手を自動で追尾する ||| the shot locks on and tracks nearby targets
按住蓄力後放開可打出更高傷害與擊飛 ||| 長押しで溜めて離すと、ダメージと吹っ飛ばしが上がる ||| hold to charge, release for more damage and knockback
連續點擊攻擊鍵即可銜接下一段攻勢 ||| 攻撃ボタンを連打すると次の段につながる ||| keep tapping attack to chain into the next hit
被打出場外時按下即可往高空搶救回場 ||| 場外へ飛ばされたとき、高く飛んで復帰できる ||| press it after being knocked off-stage to fly back up
命中後可短暫將對手定在原地 ||| 命中すると相手を短時間その場に固定する ||| briefly pins the opponent in place on hit
被打中的對手重力倍增、在場外會急速下墜 ||| 命中した相手は重力が増し、場外では急降下する ||| hit opponents get heavier gravity and plunge fast off-stage
擁有優秀的終結擊飛力 ||| 優れた撃墜力を持つ ||| has excellent finishing knockback
近身發動俐落攻勢打亂對手節奏。 ||| 近づいて鋭い攻めで相手のリズムを崩す。 ||| A sharp close-range attack that breaks the opponent's rhythm.
近身揮出攻擊。 ||| 近距離で攻撃を繰り出す。 ||| A close-range attack.
# ---- 教學頁：招式分類 ----
通常攻擊・強攻擊（Ground & Tilts） ||| 通常攻撃・強攻撃（Ground & Tilts） ||| Normals & Tilts
猛擊（Smash Attacks — 地面高擊飛終結技） ||| スマッシュ攻撃（地上の高威力フィニッシュ技） ||| Smash Attacks (high-knockback ground finishers)
空中攻擊（Aerials — 空中限定） ||| 空中攻撃（Aerials — 空中専用） ||| Aerials (air only)
必殺技（Specials） ||| 必殺技（Specials） ||| Specials
最終絕招與基礎行動（Final Smash & Core） ||| 最後の切りふだと基本アクション（Final Smash & Core） ||| Final Smash & Core Actions
弱攻擊 ||| 弱攻撃 ||| Jab
橫強攻 ||| 横強攻撃 ||| Side Tilt
上強攻 ||| 上強攻撃 ||| Up Tilt
下強攻 ||| 下強攻撃 ||| Down Tilt
橫猛擊 ||| 横スマッシュ ||| Side Smash
上猛擊 ||| 上スマッシュ ||| Up Smash
下猛擊 ||| 下スマッシュ ||| Down Smash
NB 通常必殺 ||| NB 通常必殺技 ||| Neutral B
橫B 橫必殺 ||| 横B 横必殺技 ||| Side B
上B 回場必殺 ||| 上B 上必殺技（復帰） ||| Up B (recovery)
下B 下必殺 ||| 下B 下必殺技 ||| Down B
特招2 ||| 特招2 ||| Special 2
蓄力特招 ||| チャージ必殺技 ||| Charge Special
最終絕招 ||| 最後の切りふだ ||| Final Smash
普攻 ({k}) ||| 通常攻撃 ({k}) ||| Attack ({k})
左/右 + 普攻 ({k}) ||| 左/右 + 通常攻撃 ({k}) ||| Left/Right + Attack ({k})
上 + 普攻 ({k}) ||| 上 + 通常攻撃 ({k}) ||| Up + Attack ({k})
下 + 普攻 ({k}) ||| 下 + 通常攻撃 ({k}) ||| Down + Attack ({k})
地面 左/右 + 普攻({k})+特招({s}) ||| 地上 左/右 + 通常攻撃({k})+特招({s}) ||| Ground: Left/Right + Attack ({k}) + Special ({s})
地面 上 + 普攻({k})+特招({s}) ||| 地上 上 + 通常攻撃({k})+特招({s}) ||| Ground: Up + Attack ({k}) + Special ({s})
地面 下 + 普攻({k})+特招({s}) ||| 地上 下 + 通常攻撃({k})+特招({s}) ||| Ground: Down + Attack ({k}) + Special ({s})
空中無方向 + 普攻 ({k}) ||| 空中ニュートラル + 通常攻撃 ({k}) ||| Air, no direction + Attack ({k})
空中下 + 普攻 ({k}) ||| 空中 下 + 通常攻撃 ({k}) ||| Air, Down + Attack ({k})
特招 ({k}) ||| 特招 ({k}) ||| Special ({k})
左/右 + 特招 ({k}) ||| 左/右 + 特招 ({k}) ||| Left/Right + Special ({k})
上 + 特招 ({k}) ||| 上 + 特招 ({k}) ||| Up + Special ({k})
下 + 特招 ({k}) ||| 下 + 特招 ({k}) ||| Down + Special ({k})
原地長按特招 ({k}，約0.45秒) ||| その場で特招を長押し ({k}、約0.45秒) ||| Hold Special in place ({k}, about 0.45s)
蓄力特招（長按 {k}） ||| チャージ必殺技（{k}長押し） ||| Charge Special (Hold {k})
打破大招球後按特招 ({k}) ||| 最後の切りふだボールを割ったあと特招 ({k}) ||| After breaking the Final Smash Ball, press Special ({k})
靠近按抓取 ({k}) ||| 近づいてつかみ ({k}) ||| Get close and press Grab ({k})
按住防禦 ({k}) ||| ガード長押し ({k}) ||| Hold Shield ({k})
空中旋轉迴踢 ||| 空中回転キック ||| Spinning Air Kick
全方位空中踢擊，快速打斷貼身追擊 ||| 全方向の空中キック。密着した追撃をすばやく断ち切る ||| An all-around aerial kick that quickly interrupts close pursuit
空中下擊・隕石扣殺 ||| 空中下攻撃・メテオスマッシュ ||| Down Air: Meteor Smash
隕石扣殺！命中空中敵人垂直砸落場外 ||| メテオ！空中の相手を真下へ叩き落として場外へ ||| A meteor smash that spikes airborne enemies straight off-stage
抓取 / 投擲 ||| つかみ / 投げ ||| Grab / Throw
破除防禦！抓到後可依方向鍵往左/右/上/下投擲 ||| ガードを崩せる！つかんだあと方向キーで左右上下に投げられる ||| Breaks shields! After grabbing, throw left, right, up or down with the direction keys
護盾 / 完美防禦 ||| シールド / ジャストガード ||| Shield / Perfect Shield
舉盾防禦攻擊；受擊瞬間舉盾觸發完美防禦 ||| シールドで攻撃を防ぐ。被弾の瞬間にガードするとジャストガード ||| Block attacks with the shield; shielding right as a hit lands triggers a perfect shield
投技 ||| 投げ技 ||| Throw
依方向 ||| 方向による ||| Varies
減傷 ||| ダメージ軽減 ||| Reduces damage
無敵 ||| 無敵 ||| Invincible
# ---- 教學頁：充能條 ----
專屬充能條：{label} ||| 専用ゲージ：{label} ||| Exclusive gauge: {label}
藏・亞空間抽取條 ||| 蔵・亜空間ドローゲージ ||| Kura: Subspace Draw Gauge
純粹強化型鬥士（無充能條限制） ||| 純粋な強化型ファイター（専用ゲージなし） ||| Pure power fighter (no gauge)
不需依賴充能條，常駐享有 威力、擊飛、判定範圍與技能冷卻 的基礎強度補正！ ||| ゲージに頼らず、威力・吹っ飛ばし・判定範囲・技のクールダウンに常時ボーナスを得る！ ||| No gauge to manage: you always get bonuses to power, knockback, hitbox size and skill cooldowns!
推薦連段： ||| おすすめコンボ： ||| Recommended combo:
攻擊命中或被打中時累積；集滿 100% 就會自動從亞空間抽一件東西出來使用：平常抽到炸彈、刀劍、煙幕、飛刀，約 40% 機率中大獎——抽到妖刀（淵天／刳雲／勾罪／飛宗／酌搖的能力），威力 ×1.35！ ||| 攻撃を当てたり受けたりすると溜まる。100%で自動的に亜空間から道具を取り出して使う。通常は爆弾・刀・煙幕・苦無が出て、約40%で大当たり。妖刀（淵天／刳雲／勾罪／飛宗／酌揺の能力）を引くと威力×1.35！ ||| Builds when you hit or get hit. At 100% it automatically pulls an item from subspace: usually a bomb, sword, smoke or kunai, with about a 40% jackpot chance of a demon blade (Enten / Kokumo / Magatsumi / Hisou / Shakuyo powers) for x1.35 power!
極限充能條（Limit） ||| リミットゲージ（Limit） ||| Limit Gauge
攻擊命中或被打中時累積充能；集滿 100% 後，下一次施放「特招」將消耗極限條，大幅提升該招式的威力與擊飛力！ ||| 攻撃を当てたり受けたりすると溜まる。100%になると次の「特招」でゲージを消費し、その技の威力と吹っ飛ばしが大幅に上がる！ ||| Builds when you hit or get hit. At 100%, your next Special spends the gauge for a big boost to that move's power and knockback!
覺醒充能條（Awaken） ||| 覚醒ゲージ（Awaken） ||| Awaken Gauge
輸出或受擊累積覺醒值，集滿 100% 即自動進入覺醒狀態：全身燃起氣場、判定範圍擴大 1.35 倍、特招追加貫穿覺醒波（座村更會長出烏鴉翅膀自由飛行＋回血）。 ||| 攻撃や被弾で覚醒値が溜まり、100%で自動的に覚醒状態に入る。オーラをまとい、判定が1.35倍に拡大し、特招に貫通する覚醒波が加わる（座村はカラスの翼が生えて自由に飛べ、体力も回復する）。 ||| Dealing or taking hits builds Awaken. At 100% you awaken automatically: an aura flares up, hitboxes grow 1.35x and Specials add a piercing awakening wave (Samura also grows crow wings, flies freely and heals).
K.O. 必殺拳充能條（K.O.） ||| K.O.必殺拳ゲージ（K.O.） ||| K.O. Punch Gauge
出手命中或被打中時累積，滿 100% 進入一擊必殺準備狀態，下一次攻擊或特招會附加超高擊飛力將對手轟出場外！ ||| 攻撃を当てたり受けたりすると溜まる。100%で一撃必殺の構えになり、次の攻撃か特招が超高威力で相手を場外へ吹き飛ばす！ ||| Builds when you hit or get hit. At 100% you ready a one-hit finisher: your next attack or Special adds huge knockback to blast the opponent off-stage!
波導背水條（Aura） ||| 波動・背水ゲージ（Aura） ||| Aura Gauge
隨自身累積的 % 同步提升！自身 % 越高、波導條越滿，全招式威力與擊飛力越強（絕地反殺機制）。 ||| 自分の%に合わせて上昇！%が高いほどゲージが満ち、全技の威力と吹っ飛ばしが強くなる（逆転の仕組み）。 ||| Rises with your own damage %! The higher your %, the fuller the gauge and the stronger every move's power and knockback (a comeback mechanic).
魔力充能條（Mana） ||| 魔力ゲージ（Mana） ||| Mana Gauge
隨時間自動恢復魔力；當魔力高於 75% 時施放特招會消耗魔力並獲得額外威力與擊飛加成。 ||| 魔力は時間で自動回復する。75%を超えているときに特招を使うと魔力を消費し、威力と吹っ飛ばしにボーナスが付く。 ||| Mana refills over time; above 75%, using a Special spends mana for extra power and knockback.
`
