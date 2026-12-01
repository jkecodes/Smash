/** 介面選單、設定、連線、好友、訓練、操作導覽、伺服器訊息的多語翻譯表（zh ||| ja ||| en） */
export const UI_EXTRA_TSV = `
# ---- 控制配置儲存 / 預設槽 ----
儲存配置 ||| 設定を保存 ||| Save Controls
✓ 已儲存！ ||| ✓ 保存完了！ ||| ✓ Saved!
存 ||| 保存 ||| Save
載入 ||| 読込 ||| Load
空槽 ||| 空き ||| Empty
退出全螢幕 ||| 全画面解除 ||| Exit Fullscreen
全螢幕 ||| 全画面 ||| Fullscreen
控制配置預設組（自動與登入帳號同步） ||| コントロール設定プリセット（アカウントに自動同期） ||| Control Presets (auto-synced with your account)
儲存至槽位 ||| スロットに保存 ||| Save to Slot
刪除預設組 ||| プリセット削除 ||| Delete Preset
預設配置 #{n} ||| プリセット #{n} ||| Preset #{n}
已套用「{name}」 ||| 「{name}」を適用しました ||| Applied "{name}"
已儲存到「{name}」 ||| 「{name}」に保存しました ||| Saved to "{name}"
預設頭像 ||| デフォルトアイコン ||| Default Avatar

# ---- 角色卡片／狀態條／HUD ----
按下 L3/R3（或持有大招球時按特招） ||| L3/R3 押下（またはスマッシュボール所持時に特招） ||| Press L3/R3 (or Special with Smash Ball)
長按特招 ||| 特招長押し ||| Hold Special
長按特 ||| 長押特 ||| Hold Sp
蓄力特 ||| 溜め特 ||| Chg Sp
彈幕熱度 ||| 弾幕ヒート ||| Barrage Heat
過熱！ ||| オーバーヒート！ ||| Overheat!
站在原地連發投射物會累積熱度，過熱時暫時無法發射；移動中冷卻較快 ||| その場で飛び道具を連射するとヒートが溜まり、オーバーヒート中は撃てない。移動中は早く冷える ||| Spamming projectiles in place builds heat; overheating locks them briefly. Heat cools faster while moving
蓄力特招（原地長按特招） ||| チャージ必殺技（その場で特招長押し） ||| Charge Special (Hold Special in place)
A隊 ||| Aチーム ||| Team A
B隊 ||| Bチーム ||| Team B
C隊 ||| Cチーム ||| Team C
D隊 ||| Dチーム ||| Team D
按住特招挖地上方塊 ||| 特招長押しで地面を採掘 ||| Hold Special to mine ground blocks
剛挖到：{label} ||| 採掘：{label} ||| Mined: {label}
需要 {n} ||| 必要 {n} ||| Need {n}
僅房主：由你選地圖 ||| あなたはホスト：ステージを選択 ||| You are host: choose stage
你是房主：由你選地圖 ||| あなたはホスト：ステージを選択 ||| You are host: choose stage
單機 ||| オフライン ||| Local
房主 ||| ホスト ||| Host
房客 ||| ゲスト ||| Guest
（你） ||| （あなた） ||| (You)
你 ||| あなた ||| You
切換訓練模式（無限復活、假人反制、判定框與 DI 軌跡、存讀站位） ||| トレーニング切替（無限復活・CPU反撃・判定表示・位置保存） ||| Toggle Training Mode (infinite stocks, dummy AI, hitboxes & DI)
訓練模式：開 ||| トレモ：ON ||| Training: ON
訓練模式 ||| トレモ ||| Training
切換背景音樂 BGM（亦可按鍵盤 B） ||| BGM オン／オフ（Bキーでも可） ||| Toggle BGM (or press B)
切換總靜音（亦可按鍵盤 M） ||| ミュート切替（Mキーでも可） ||| Toggle Mute (or press M)
請接手把 ||| コントローラーを接続 ||| Connect Pad
點擊切換 玩家 / CPU ||| クリックで プレイヤー / CPU 切替 ||| Click to toggle Player / CPU
切換至上一位角色（← / A） ||| 前のキャラへ（← / A） ||| Previous fighter (← / A)
切換至下一位角色（→ / D） ||| 次のキャラへ（→ / D） ||| Next fighter (→ / D)
點擊隨機選擇角色 ||| クリックでランダム選択 ||| Random fighter
點擊返回更換對戰地圖 ||| クリックでステージ選択へ戻る ||| Return to stage select
點擊切換隊伍 ||| クリックでチーム変更 ||| Click to switch team
點擊取消選定 ||| クリックで選択解除 ||| Click to deselect
取消選擇 ||| 選択解除 ||| Deselect
點擊編輯玩家頭貼與查看勝敗紀錄 ||| アイコン編集と戦績を確認 ||| Edit avatar & view stats
開啟好友系統與勝場排行榜 ||| フレンドと勝利数ランキングを開く ||| Open Friends & Leaderboard
好友 ||| フレンド ||| Friends

# ---- 帳號與好友系統 ----
玩家帳號與戰績紀錄 ||| アカウント＆戦績 ||| Account & Battle Stats
✕ 關閉 ||| ✕ 閉じる ||| ✕ Close
· 訪客模式 ||| ・ゲストモード ||| · Guest Mode
玩家暱稱 ||| プレイヤー名 ||| Player Name
上傳失敗 ||| アップロード失敗 ||| Upload failed
✓ 已複製 ||| ✓ コピー完了 ||| ✓ Copied
複製 UID ||| UID をコピー ||| Copy UID
複製 ||| コピー ||| Copy
已複製 ||| コピー済 ||| Copied
帳號 (3~16位英數字) ||| ID（英数字3〜16文字） ||| Username (3-16 alphanumeric)
密碼 (至少4位) ||| パスワード（4文字以上） ||| Password (min 4 chars)
玩家暱稱（選填，預設同帳號） ||| ニックネーム（任意・未入力はID） ||| Nickname (optional)
登入帳號 ||| ログイン ||| Log In
註冊並配發專屬 8 位數 UID ||| 新規登録して8桁UIDを発行 ||| Register & Get 8-Digit UID
好友系統 ||| フレンド ||| Friends
我的 UID： ||| マイ UID： ||| My UID:
輸入好友的 UID ||| フレンドの UID を入力 ||| Enter friend's UID
離線 ||| オフライン ||| Offline
戰鬥中 ||| 対戦中 ||| In Match
大廳中 ||| ロビー中 ||| In Lobby
對方離線中 ||| オフラインです ||| Player is offline
對方正在戰鬥中，無法邀請 ||| 対戦中のため招待できません ||| Player is in a match
僅房主可邀請進房 ||| ホストのみ招待可能 ||| Only host can invite
邀請進入你的房間 ||| ルームに招待 ||| Invite to your room
邀請進房 ||| 招待 ||| Invite
移除好友 ||| フレンド削除 ||| Remove friend
房間對戰邀請 ||| ルーム対戦招待 ||| Room Match Invite
勝場 ||| 勝利 ||| Wins
敗場 ||| 敗北 ||| Losses
勝率 ||| 勝率 ||| Win Rate
總擊墜 ||| 総撃墜 ||| Total KOs
依勝場數排名 ||| 勝利数ランキング ||| Ranked by Wins

# ---- 手把與按鍵設定 ----
手把多人配對 ||| コントローラー割り当て ||| Controller Pairing
未配對 ||| 未割当 ||| Unassigned
完成 ||| 完了 ||| Done
全部清空 ||| すべて解除 ||| Clear All
重設為自動分配 ||| 自動割当にリセット ||| Reset Auto-Assign
移除此配對 ||| 割当解除 ||| Unassign
返回 ||| 戻る ||| Back
取消 ||| キャンセル ||| Cancel
還原預設配置 ||| デフォルトに戻す ||| Reset Defaults
設定手把 ||| ボタン設定 ||| Map Pad
設定手把按鍵 ||| コントローラー設定 ||| Map Controller Buttons
手把 ||| パッド ||| Pad
開 ||| ON ||| ON
關 ||| OFF ||| OFF
此手把目前不支援瀏覽器震動 ||| この端末は振動に対応していません ||| Browser rumble not supported on this controller
未偵測到手把，請先按任一按鈕 ||| コントローラー未検出：いずれかのボタンを押してください ||| No controller detected—press any button first
通用手把 ||| 汎用コントローラー ||| Generic Controller
B 普攻・A 特招・X/Y 跳・LT/RT 防禦 ||| B 通常・A 特招・X/Y ジャンプ・LT/RT 防御 ||| B Attack・A Special・X/Y Jump・LT/RT Shield
○ 普攻・✕ 特招・□/△ 跳・L2/R2 防禦 ||| ○ 通常・✕ 特招・□/△ ジャンプ・L2/R2 防御 ||| ○ Attack・✕ Special・□/△ Jump・L2/R2 Shield
A 普攻・B 特招・X/Y 跳・ZL/ZR 防禦 ||| A 通常・B 特招・X/Y ジャンプ・ZL/ZR 防御 ||| A Attack・B Special・X/Y Jump・ZL/ZR Shield
右鍵 攻擊・下鍵 技能1・左/上鍵 跳・LT/RT 防禦 ||| 右 通常・下 特招・左/上 ジャンプ・LT/RT 防御 ||| Right Attack・Down Special・Left/Up Jump・LT/RT Shield
把搖桿「向左」推到底 ||| スティックを「左」に倒し切る ||| Push stick all the way LEFT
把搖桿「向上」推到底 ||| スティックを「上」に倒し切る ||| Push stick all the way UP
按下「跳躍」鍵 ||| 「ジャンプ」ボタンを押す ||| Press JUMP button
按下「攻擊」鍵 ||| 「攻撃」ボタンを押す ||| Press ATTACK button
按下「技能1」鍵 ||| 「特招」ボタンを押す ||| Press SPECIAL button
按下「大招」鍵 ||| 「必殺（大招）」ボタンを押す ||| Press ULTIMATE button
按下「防禦」鍵 ||| 「ガード」ボタンを押す ||| Press SHIELD button
按下「抓人」鍵 ||| 「つかみ」ボタンを押す ||| Press GRAB button
 ＋ 鍵盤 ||| ＋ キーボード ||| + Keyboard
鍵盤 ||| キーボード ||| Keyboard
向左 ||| 左へ ||| Left
向右 ||| 右へ ||| Right
向上 ||| 上へ ||| Up
向下／穿台 ||| 下／すり抜け ||| Down / Drop
空白鍵 ||| スペース ||| Space
スペース ||| スペース ||| Space
左Shift ||| 左Shift ||| L-Shift
右Shift ||| 右Shift ||| R-Shift
左Ctrl ||| 左Ctrl ||| L-Ctrl
右Ctrl ||| 右Ctrl ||| R-Ctrl
跳躍 ||| ジャンプ ||| Jump
普攻 ||| 通常 ||| Attack
防禦 ||| 防御 ||| Shield
抓取 ||| つかみ ||| Grab
搖桿 ||| スティック ||| Stick

# ---- 操作說明彈窗 (HelpModal) ----
左側移動 / 跳躍 ||| 左側：移動 / ジャンプ ||| Left: Move / Jump
SPACE 跳躍 ||| SPACE ジャンプ ||| SPACE Jump
右側招式區 ||| 右側：攻撃 / ワザ ||| Right: Attacks & Specials
特招/大招 ||| 特招/必殺 ||| Special / Ult
小技巧：地面同時按 普攻(←) + 特招(↓) = 蓄力重擊！ ||| コツ：地上で 通常(←) + 特招(↓) 同時押し＝スマッシュ攻撃！ ||| Tip: On ground, press Attack(←) + Special(↓) together for a Smash Attack!
鍵盤： ||| キーボード： ||| Keyboard:
WASD 移動/跳（Space）· ||| WASD 移動/ジャンプ（Space）· ||| WASD Move/Jump (Space) ·
穿板/快墜 · ||| 台すり抜け/急降下 · ||| Drop/Fast-fall ·
LT 防禦 ||| LT ガード ||| LT Shield
LB 抓取 ||| LB つかみ ||| LB Grab
RB 抓取 ||| RB つかみ ||| RB Grab
RT 防禦 ||| RT ガード ||| RT Shield
L搖桿 ||| Lスティック ||| L Stick
移動/跳 ||| 移動/ジャンプ ||| Move/Jump
下推穿板 ||| 下で台抜け ||| Down to drop
START 暫停 ||| START ポーズ ||| START Pause
X/Y 跳躍 ||| X/Y ジャンプ ||| X/Y Jump
B/○ 普攻 ||| B/○ 通常 ||| B/○ Attack
A/✕ 特招 ||| A/✕ 特招 ||| A/✕ Special
L3/R3 按搖桿 = 大招 · A 特招 · B 普攻 · X/Y 跳躍 ||| L3/R3 押し込み＝必殺 · A 特招 · B 通常 · X/Y ジャンプ ||| Click L3/R3 = Ult · A Special · B Attack · X/Y Jump
防禦/閃避： ||| ガード/回避： ||| Shield / Dodge:
LT/RT 搭配左搖桿翻滾 · ||| LT/RT＋左スティックで回避 · ||| LT/RT + L-Stick to roll ·
抓取： ||| つかみ： ||| Grab:
移動： ||| 移動： ||| Move:
左下任意落指即展開動態搖桿，往下推可穿板 ||| 左下のタッチで仮想スティック出現、下で台すり抜け ||| Touch bottom-left for floating stick; push down to drop
右側按鍵： ||| 右側ボタン： ||| Right buttons:
上＝跳躍、右＝普攻、下＝特招（大招可用時變成發光的大招鍵）、左＝防禦 ||| 上＝ジャンプ、右＝通常、下＝特招（満タン時は光る必殺鍵）、左＝ガード ||| Up=Jump, Right=Attack, Down=Special (glows as Ult when ready), Left=Shield
左側有獨立的「抓取」小鍵 ||| 左側に独立「つかみ」ボタンあり ||| Dedicated "Grab" button on the left
調整： ||| カスタマイズ： ||| Customize:
暫停選單裡的「按鈕位置／大小」可拖曳與縮放每顆按鍵 ||| ポーズメニューの「ボタン配置／サイズ」で各ボタンを移動・拡大縮小可能 ||| Pause menu's "Edit Touch Buttons" lets you drag & resize every button
SL 抓取 ||| SL つかみ ||| SL Grab
SR 防禦 ||| SR ガード ||| SR Shield
-/+ 暫停 ||| -/+ ポーズ ||| -/+ Pause
上 ||| 上 ||| Up
左 ||| 左 ||| Left
右 ||| 右 ||| Right
下 ||| 下 ||| Down
上/左 跳躍 ||| 上/左 ジャンプ ||| Up/Left Jump
右 普攻 ||| 右 通常 ||| Right Attack
下 特招/大招 ||| 下 特招/必殺 ||| Down Special/Ult
單支 Joy-Con 支援 2+ 支同機對戰 · 大招就緒時按「下鍵」直接放大招 ||| Joy-Con おすそ分け対応 · 必殺待機中に「下ボタン」で発動 ||| Single Joy-Con supports 2+ local players · Press Down when Ult is ready
橫握配置： ||| 横持ち操作： ||| Horizontal Layout:
方向招式： ||| 方向入力ワザ： ||| Directional Specials:
按住方向（左右／上／下）再按特招，各方向是不同招式（左右＋特招皆為移動突進技）；原地長按特招＝蓄力特招 ||| 方向（左右／上／下）を入れながら特招で技が変化（左右＋特招は突進技）。その場で特招長押し＝チャージ必殺技 ||| Hold direction + Special for different moves (Left/Right+Special dashes). Hold Special in place = Charge Special
蓄力重擊： ||| スマッシュ攻撃： ||| Smash Attack:
僅限地面 ||| 地上限定 ||| Ground only
，普攻＋特招同按，蓄滿可按住待機、放開出招 ||| 、通常＋特招同時押し、溜めて離すと発動 ||| , press Attack + Special together; hold to charge & release
大招： ||| 最後の切りふだ（大招）： ||| Ultimate (Final Smash):
擊破大招球或集滿後，特招鍵會變成大招鍵（鍵盤↓、手機特招鍵會發光），按下即發動 ||| スマッシュボール破壊またはゲージ満タンで特招が必殺に変化（↓／光るボタン） ||| Break Smash Ball or fill meter; Special turns into glowing Ult button
防禦與閃避： ||| ガード＆回避： ||| Shield & Dodge:
地面防禦＋左右＝翻滾；防禦＋下＝閃避；空中防禦限 1 次 ||| 地上ガード＋左右＝緊急回避；ガード＋下＝その場回避；空中回避は1回まで ||| Ground Shield+Left/Right = Roll; Shield+Down = Spot Dodge; 1 Air Dodge
按抓取鍵抓住近身敵人，抓住後可投擲；防禦中的敵人也能抓破 ||| つかみで近接の敵を捕獲・投げ。ガード中の敵もつかめる ||| Press Grab near foes to catch & throw; beats Shield!
抓邊與空戰： ||| 崖つかまり＆空中戦： ||| Ledge & Aerials:
掉到場外邊緣附近會自動抓邊（按下可放棄）；空中普攻＝360° 迴踢，下＋普攻＝隕石扣殺 ||| 場外端で自動崖つかまり（下で離す）；空N＝360°回転蹴り、空下＝メテオスマッシュ ||| Auto-grabs ledges (Down to let go); Air Attack = 360° kick, Down+Attack = Meteor Spike
反射： ||| 反射： ||| Reflect:
反擊型下特招可把子彈以 1.4 倍速度彈回去 ||| カウンター系下特招で飛び道具を1.4倍速で反射可能 ||| Counter-type Down Specials reflect projectiles at 1.4x speed
手機操作技巧： ||| スマホ操作のコツ： ||| Touch Tips:
快捷鍵： ||| ショートカット： ||| Shortcuts:
暫停 · ||| ポーズ · ||| Pause ·
靜音 · ||| ミュート · ||| Mute ·
Tab 關閉此面板 ||| Tab でこのパネルを閉じる ||| Tab to close panel

# ---- 訓練模式 (TrainingModeUI) ----
站立不動 ||| 棒立ち ||| Stand Still
連續跳躍 ||| 連続ジャンプ ||| Continuous Jump
受擊即空閃（測真連） ||| ヒット後空中回避（確定コンボ確認） ||| Air Dodge on Hit (True Combo Test)
舉盾反擊（OOS） ||| ガード反撃（OOS） ||| Shield Counter (OOS)
隨機 DI（±18°） ||| ランダム DI（±18°） ||| Random DI (±18°)
正常 AI 對戰 ||| 通常 CPU 対戦 ||| Normal CPU Battle
收起面板 ||| パネルを閉じる ||| Collapse
訓練設定 ||| トレモ設定 ||| Training
已鎖定 % ||| % 固定中 ||| % Locked
鎖定 % ||| % 固定 ||| Lock %
一般 ||| 通常 ||| Normal
戰場 ||| 戦場 ||| Battlefield
終點 ||| 終点 ||| Final Destination
真連段 ||| 確定コンボ ||| True Combo
前搖 ||| 発生 ||| Startup
持續 ||| 持続 ||| Active
收招 ||| 後隙 ||| Recovery
訓練速控選單 ||| トレーニングメニュー ||| Training Controls
遊戲速度倍率 ||| ゲーム速度 ||| Game Speed
假人行為（CPU Dummy） ||| ダミー行動 ||| CPU Dummy Behavior
視覺除錯輔助 ||| デバッグ表示 ||| Visual Debug Overlays
場地拓撲切換 ||| ステージ形式 ||| Stage Layout

# ---- FormGuide / SmashSpecials ----
特招 ||| 特招 ||| Special
特招＋左右 ||| 特招＋左右 ||| Side Special
特招＋上 ||| 特招＋上 ||| Up Special
特招＋下 ||| 特招＋下 ||| Down Special
大招 ||| 必殺 ||| Ultimate
通常特招 ||| ニュートラル特招 ||| Neutral Special
左右＋特招 ||| 横特招 ||| Side Special
上＋特招 ||| 上特招 ||| Up Special
下＋特招 ||| 下特招 ||| Down Special
怎麼按 ||| 入力 ||| Input
流螢 ⇄ 薩姆：兩種形態 ||| ホタル ⇄ サム：2つの形態 ||| Firefly ⇄ SAM: Two Forms
平常是輕巧的「流螢」：出招快、用踢擊與流火彈幕作戰。衝能（覺醒）條集滿，或放大招「完全燃燒」，就會變身成裝甲重砲的「薩姆」12 秒，招式整組換掉、威力更重；時間到或條空了變回流螢。 ||| 通常は軽快な「ホタル」で戦う。覚醒ゲージ満タンまたは必殺技「完全燃焼」で装甲形態「サム」に12秒間変身し、全スキルが重火器仕様に変化！ ||| Normally agile Firefly with fast kicks & fireballs. When Awakening fills or you Ult, transform into armored SAM for 12s with heavy artillery moves!
流螢（平常） ||| ホタル（通常） ||| Firefly (Normal)
身形輕、動作快，威力略輕。大招「完全燃燒」不是攻擊，而是直接進入薩姆形態。 ||| 軽量で素早い。必殺技「完全燃焼」は直接サム形態へ変身する。 ||| Light and nimble. Ult "Complete Combustion" transforms directly into SAM.
薩姆（覺醒中） ||| サム（覚醒中） ||| SAM (Awakened)
推進器噴射移動、重砲與貫穿炎刃，每一招都更重；大招換成星海連斬。 ||| スラスター突進・重砲・貫通炎刃に強化され、必殺技は星海連斬に変化。 ||| Thruster dashes, heavy cannons & piercing fire blades; Ult swaps to Starburst Slash.
黃泉：殘夢與居合 ||| 黄泉：残夢と居合 ||| Acheron: Slashed Dream & Iaido
特招「雨霽」每放一次，殘夢 +1 層（上限 9 層）並替目標打上「集真赤」標記；殘夢集滿 9 層後，長按特招會變成「殘夢盡染・一刀繚斷」：推著左右＝朝面向貫穿很遠的直線斬、不推方向＝以自己為中心的大型範圍斬，放完殘夢歸零。大招在殘夢集滿時會強化（斬擊更密、威力更高並消耗全部殘夢，場景變成黑洞把人吸向中心），被標記的對手在最後一擊還會再吃一道由上而下的血色斬。 ||| 特招「雨霽」で残夢＋1（最大9）と「集真赤」を付与。9層で特招長押しが「残夢尽染・一刀繚断」に変化！大招も9層時はブラックホール吸引と追加斬撃で超強化される。 ||| Special adds +1 Slashed Dream (max 9) & Crimson Knot. At 9 stacks, Hold Special becomes "Slashed Dream Cries in Red" and Ult upgrades with black-hole pull + finisher!
黃泉的招式 ||| 黄泉のスキル ||| Acheron's Moves
殘夢條沒滿時，長按特招是「結繩（八刃）」：以自己為中心八道雷光放射狀斬出。 ||| 残夢9層未満での特招長押しは周囲8方向への「結縄（八刃）」となる。 ||| Below 9 stacks, Hold Special performs an 8-way lightning slash ("Bind").
伯理自己的回場技（不變） ||| 伯理自身の復帰技（共通） ||| Hakuri's own recovery (unchanged)
西洋棋：五種棋子型態 ||| チェス：5種の駒形態 ||| Chess: 5 Piece Forms
🀄 象棋：五種棋子型態 ||| 🀄 シャンチー：5種の駒形態 ||| 🀄 Xiangqi: 5 Piece Forms
🀄 麻將：五種牌型態 ||| 🀄 麻雀：5種の牌形態 ||| 🀄 Mahjong: 5 Tile Forms
換牌 ||| 牌チェンジ ||| Swap Tile
換子 ||| 駒チェンジ ||| Swap Piece
妖刀圖鑑：藏條集滿時從亞空間抽出一把，之後下＋特招／特招就是它的能力 ||| 妖刀図鑑：蔵ゲージ満タンで亜空間から引き出し、特招がその妖刀の能力に変化 ||| Enchanted Blade Codex: Fill Storehouse gauge to draw a blade and unlock its Specials
妖刀怎麼按出來？ ||| 妖刀の出し方は？ ||| How do I draw an Enchanted Blade?
① 不用按任何鍵就會抽：用普攻／招式打中人、或被打中，畫面上的「藏條」就會增加。 ||| ① 攻撃を当てるか被弾すると画面の「蔵」ゲージが自動で溜まります。 ||| ① Landing or taking hits fills the Storehouse gauge automatically.
② 藏條集滿 100% 時，伯理會自動從亞空間抽出一件東西（頭上會跳出名字、手上握著它）；抽到妖刀就能用下面那把刀的招式。 ||| ② 100%になると亜空間から自動でアイテムや妖刀を取り出します。 ||| ② At 100%, Hakuri auto-draws an item or Enchanted Blade from his storehouse.
④ 想換另一把妖刀：再打人或被打到把藏條集滿一次，會再抽一次（只在妖刀之間切換）。被擊倒重生後，從一般物品重新開始。 ||| ③ 再度満タンにすると別の妖刀に入れ替わります（撃墜時は通常品から再スタート）。 ||| ③ Filling it again swaps between Enchanted Blades (resets to common items on KO).
抽取只升不降：第一次集滿＝淵天／刳雲，第二次起＝五把全部；到妖刀之後只在妖刀之間來回切換，且威力 ×1.35。重生後從一般物品開始。 ||| 初回は淵天／刳雲、2回目以降は全5本から抽選され威力×1.35。撃墜でリセット。 ||| 1st draw: Enten/Cloud Gouger; 2nd+: all 5 blades at 1.35x power. Resets on KO.
一般物品（還沒集滿前） ||| 通常アイテム（未覚醒時） ||| Common Items (Before 100%)
玄力炸彈（拋物線爆炸）／漣家刀劍（突進斬）／煙幕彈（前方鋪三片減速煙幕）／漣家飛刀（三連射）。 ||| 玄力爆弾／漣家の刀剣／煙幕弾／漣家の投げナイフをランダム使用。 ||| Spirit Bomb / Sazanami Blade / Smoke Bomb / Sazanami Knives.

# ---- 伺服器／帳號錯誤提示 ----
請求格式錯誤 ||| リクエスト形式が不正です ||| Invalid request format
帳號需為 3~16 位英文、數字或底線 ||| IDは3〜16文字の英数字・アンダースコアにしてください ||| Username must be 3-16 letters, numbers, or underscores
密碼長度至少需要 4 個字元 ||| パスワードは4文字以上必要です ||| Password must be at least 4 characters
此帳號已被註冊 ||| このIDは既に登録されています ||| Username already registered
嘗試次數太多，請一分鐘後再試 ||| 試行回数が多すぎます。1分後に再試行してください ||| Too many attempts—please try again in a minute
請輸入帳號與密碼 ||| IDとパスワードを入力してください ||| Please enter username and password
找不到此帳號 ||| アカウントが見つかりません ||| Account not found
密碼錯誤 ||| パスワードが違います ||| Incorrect password
登入已失效，請重新登入 ||| セッションが切れました。再ログインしてください ||| Session expired—please log in again
房主已離開房間 ||| ホストがルームを退出しました ||| Host left the room
尚未同步 UID，請稍後再試 ||| UID同期中です。少々お待ちください ||| UID syncing—please try again shortly
請輸入對方的 UID ||| 相手のUIDを入力してください ||| Please enter their UID
不能加自己為好友喔！ ||| 自分自身はフレンド追加できません！ ||| You can't add yourself as a friend!
你們已經是好友了！ ||| すでにフレンドです！ ||| You are already friends!
雙方互相邀請，已成為好友！ ||| 相互申請でフレンドになりました！ ||| Mutual request—you are now friends!
已經送出過好友邀請，等待對方接受中 ||| すでにフレンド申請済みです ||| Friend request already sent
已成為好友！ ||| フレンドになりました！ ||| Friend added!
尚未建立房間 ||| ルームがまだ作成されていません ||| No active room yet
對方目前離線，無法邀請 ||| 相手がオフラインのため招待できません ||| Player is offline
對方正在戰鬥中，暫時無法邀請！ ||| 相手が対戦中のため招待できません！ ||| Player is in a match right now!
房間已滿（最多 8 人） ||| ルームが満員です（最大8人） ||| Room is full (max 8 players)

# ---- ControlPresetsRow 額外標籤 ----
重新命名 ||| 名前変更 ||| Rename
覆蓋儲存 ||| 上書き保存 ||| Overwrite
設定已儲存 ||| 設定を保存しました ||| Controls Saved
目前未儲存自訂預設 ||| 未保存 ||| Empty Slot
輸入預設名稱 ||| プリセット名を入力 ||| Enter preset name
清除 ||| クリア ||| Clear
已儲存按鈕配置！ ||| ボタン設定を保存しました！ ||| Button layout saved!

# ---- FormGuide 型態與妖刀補齊 ----
整套招式換成千礦的招式 ||| 技セットが千鉱のものに切り替わる ||| Switches entire specials kit to Chihiro's moveset
整套招式換成雙城的招式 ||| 技セットが双城のものに切り替わる ||| Switches entire specials kit to Sojo's moveset
整套招式換成座村的招式 ||| 技セットが座村のものに切り替わる ||| Switches entire specials kit to Samura's moveset
真打，威力最強（再額外 ×1.5），被抽到的機率較低。特招＝蜻、左右＋特招＝蜂、長按特招＝蜈、下＋特招＝蛛・蝶・蠱（上＋特招仍是伯理的回場技） ||| 真打、最強威力（さらに×1.5、低確率）。特招＝蜻・横＝蜂・長押し＝蜈・下＝蛛蝶蠱（上特招は共通） ||| Shinuchi—highest power (extra 1.5x, rarer). N-Special=Dragonfly, Side=Wasp, Hold=Centipede, Down=Spider/Butterfly/Gu (Up remains Hakuri's)
契約者為晝彥。特招＝遊、左右＋特招＝宴（醉步：往前位移，起點與終點各留下酩酊領域）、長按特招＝宴（對手腳下的大範圍領域）、下＋特招＝宴・遊（上＋特招仍是伯理的回場技） ||| 契約者は昼彦。特招＝遊・横＝宴（前後地点に酩酊陣）・長押し＝宴（大範囲）・下＝宴・遊（上特招は共通） ||| Wielder: Hiruhiko. N-Special=Play, Side=Banquet (drunken dash leaving zones), Hold=Banquet (wide trap), Down=Banquet・Play
涅（黑金魚） ||| 涅（黒金魚） ||| Kuro (Black Goldfish)
遠程、範圍廣的強力斬擊，是淵天的基本戰技。 ||| 遠距離・広範囲の強力な斬撃。淵天の基本技。 ||| Long-range wide slash—Enten's signature strike.
錦（三色金魚） ||| 錦（三色金魚） ||| Nishiki (Tricolor Goldfish)
玄力纏身，高密度玄力提升攻擊與敏捷，往前突進斬擊（肉體負擔極大）。 ||| 玄力を纏い攻撃と敏捷を強化して突進斬り。 ||| Cloaks in dense spirit energy to boost speed & power and rush slash.
猩（紅金魚） ||| 猩（赤金魚） ||| Aka (Red Goldfish)
吸收對手的妖術並稍微回復，再把它釋放成貫穿波。 ||| 相手の術を吸収して少し回復し、貫通波として放つ。 ||| Absorbs incoming sorcery to heal slightly, then fires a piercing wave.
鳴（落雷） ||| 鳴（落雷） ||| Mei (Lightning)
朝最近的對手頭上劈下落雷，附帶感電。 ||| 最も近い相手の頭上に落雷を落とす（感電付与）。 ||| Drops a shock-inflicting thunderbolt onto the nearest foe.
結（冰刺） ||| 結（氷柱） ||| Yui (Ice Spikes)
射出三根冰刺，命中會凍結對手。 ||| 3本の氷柱を放ち、命中した相手を凍結させる。 ||| Fires 3 ice spikes that freeze hit opponents.
降（水流） ||| 降（水流） ||| Kou (Torrent)
一股粗大的水流衝擊，貫穿並大幅擊飛。 ||| 太い水流で貫通し、大きく吹き飛ばす。 ||| High-pressure water jet that pierces and launches strongly.
蜻（直線攻擊） ||| 蜻（直線斬撃） ||| Tonbo / Dragonfly (Line Slash)
刀身浮現蜻蜓翅膀，一道極長的貫穿波加兩道斜向小波，附帶中毒。 ||| 蜻蛉の羽が浮かび、長い貫通波と2本の斜め波を放つ（毒付与）。 ||| Fires a long piercing wave plus two angled waves with poison.
蛛（蛛網） ||| 蛛（蜘蛛の巣） ||| Kumo / Spider (Web Snare)
在對手腳下浮現蛛網紋樣，使對方幾乎無法動彈，持續傷害。 ||| 相手の足元に蜘蛛の巣を展開し、動きを止めて継続ダメージ。 ||| Conjures webs under foes to snare them and deal continuous damage.
蜈（四面八方斬擊） ||| 蜈（全方位斬撃） ||| Mukade / Centipede (All-Around)
周身浮現蜈蚣紋，向四面八方放出貫穿斬擊。 ||| 周囲に百足の紋様を広げ、全方位に貫通斬撃を放つ。 ||| Radiates piercing slashes in every direction around you.
蝶（空間斬） ||| 蝶（空間斬り） ||| Chou / Butterfly (Space Cut)
直接對目標所在的空間斬擊，沒有延遲也沒有軌跡。 ||| 対象の空間を直接切り裂く。発生遅延も軌道もない。 ||| Slices directly at the target's space with no travel delay.
蜂（一點突刺） ||| 蜂（一点突破） ||| Hachi / Wasp (Pinpoint Dash)
朝前一點突刺、削去路徑上的敵人，然後瞬移到終點。 ||| 前方一点へ突き進み敵を削って終点へ瞬移する。 ||| Pierces straight ahead, shredding foes along the dash path.
勾罪「蛛・蝶・蠱」：先用蛛網定住對手、再用蝶直接斬向他所在的空間，最後以蠱奪取生命回復自己，是勾罪專屬的下＋特招。 ||| 勾罪「蛛・蝶・蠱」：蜘蛛の巣で拘束し、蝶で空間ごと斬り、蠱で体力を奪い取る固有下特招。 ||| Magatsumi "Spider・Butterfly・Gu": Web-snare, spatial cut, then life-draining Gu finisher.
鴉（換位） ||| 鴉（位置交換） ||| Karasu / Crow (Swap)
與空中的羽毛互換位置，瞬間出現在對手旁並近身攻擊。 ||| 空中の羽根と位置を入れ替え、相手のそばへ瞬移攻撃。 ||| Swaps places with airborne feathers to ambush enemies up close.
梟（探知） ||| 梟（探知） ||| Fukurou / Owl (Sense)
展開探知範圍並放出追蹤彈。 ||| 探知領域を展開し、追尾弾を放つ。 ||| Deploys an owl-feather detection ring and fires homing shots.
雀（治癒） ||| 雀（治癒） ||| Suzaku / Sparrow (Heal)
大幅回復自己並解除異常狀態。 ||| 自身を大きく回復し、状態異常を解除する。 ||| Heavily heals yourself and cleanses status effects.
宴（酩酊） ||| 宴（酩酊） ||| Utage / Banquet (Intoxicate)
引發酩酊大醉般的幻覺，在對手腳下放出大幅減速的領域。 ||| 酩酊状態の幻覚を起こし、相手の足元に大減速陣を展開。 ||| Creates drunken illusions, placing a heavy slow zone under foes.
遊（操縱物體） ||| 遊（物体操作） ||| Yu / Play (Telekinesis)
自在操縱周圍的一切事物，放出追蹤的物件圍攻。 ||| 周囲の物体を自在に操り、追尾弾として放つ。 ||| Manipulates nearby objects to swarm targets automatically.
酌搖「宴・遊」酩酊百物：先放酩酊領域，再三輪放出追蹤物件，是酌搖專屬的下＋特招。 ||| 酌揺「宴・遊」酩酊百物：酩酊領域の後、3連で物体を追尾発射する固有下特招。 ||| Kumeyuri "Banquet・Play": Casts a Banquet zone followed by 3 waves of homing objects.
特招 {k} ||| 特招 {k} ||| Special {k}
左右＋{k} ||| 左右＋{k} ||| L/R + {k}
上＋{k} ||| 上＋{k} ||| Up + {k}
下＋{k} ||| 下＋{k} ||| Down + {k}
長按 {k} ||| 長押し {k} ||| Hold {k}
下＋特招：{d} ||| 下＋特招：{d} ||| Down + Special: {d}
③ 手上握著妖刀後，直接按【特招 {k}】【左右＋{k}】【下＋{k}】【長按 {k}】就會放出那把刀的招式；【上＋{k}】永遠是伯理自己的回場技。 ||| ③ 妖刀を持ったら【特招 {k}】【左右＋{k}】【下＋{k}】【長押し {k}】で妖刀の技を発動（【上＋{k}】は常に伯理自身の復帰技）。 ||| ③ While holding an Enchanted Blade, [Special {k}], [L/R+{k}], [Down+{k}], and [Hold {k}] use the blade's moves ([Up+{k}] is always Hakuri's).
{title}（下＋特招「{swap}」依序切換，特招全部不同） ||| {title}（下＋特招「{swap}」で順番に切替、各形態で全特招が変化） ||| {title} (Down+Special "{swap}" cycles forms—every form has unique Specials!)
換子（兵→騎士→主教→城堡→皇后） ||| 駒チェンジ（歩→騎士→角→飛→女王） ||| Swap Piece (Pawn→Knight→Bishop→Rook→Queen)
換子（兵→馬→炮→車→帥） ||| 駒チェンジ（兵→馬→砲→車→将） ||| Swap Piece (Pawn→Horse→Cannon→Chariot→General)
換牌（萬→筒→條→風→龍） ||| 牌チェンジ（萬→筒→索→風→三元） ||| Swap Tile (Man→Pin→Sou→Wind→Dragon)

# ---- TrainingModeUI 補齊 ----
存站位 ||| 位置保存 ||| Save Pos
讀站位 (L) ||| 位置読込 (L) ||| Load Pos (L)
關閉 ||| 閉じる ||| Close
假人傷害 %（{n}%） ||| ダミー蓄積%（{n}%） ||| Dummy Damage ({n}%)
判定框 Hitbox ||| 判定枠 Hitbox ||| Hitboxes
DI 雙軌跡線 ||| DI 軌道予測線 ||| DI Trajectory
全員賦予最終大招 ||| 全員に最終必殺を付与 ||| Grant Full Ult to All

# ---- FriendsModal 補齊 ----
{name} 邀請你加入房號 ||| {name} さんがルームへ招待中： ||| {name} invited you to room
正在加入房間 {code}... ||| ルーム {code} に参加中... ||| Joining room {code}...
接受並進房 ||| 参加する ||| Accept & Join
婉拒 ||| 辞退 ||| Decline
好友列表 ||| フレンド一覧 ||| Friends List
勝場排行榜 ||| 勝利数ランキング ||| Win Leaderboard
+ 加好友 ||| + 追加 ||| + Add
好友邀請（{n}） ||| フレンド申請（{n}） ||| Friend Requests ({n})
接受 ||| 承認 ||| Accept
拒絕 ||| 拒否 ||| Decline
好友列表（{n}） ||| フレンド（{n}） ||| Friends ({n})
目前房號：{code} ||| 現在のルーム：{code} ||| Room: {code}
還沒有好友，輸入對方的 UID 送出邀請吧！ ||| まだフレンドがいません。UIDを入力して申請しましょう！ ||| No friends yet—enter a friend's UID to send a request!
{w}勝 {l}敗 · 勝率 {rate} ||| {w}勝 {l}敗 · 勝率 {rate} ||| {w}W {l}L · Win {rate}
戰績 ||| 戦績 ||| Stats
已送出等待對方確認（{n}） ||| 申請中（承認待ち {n}） ||| Sent Requests ({n})
全服排名 ||| 全体ランキング ||| Global Top
好友排名 ||| フレンド内 ||| Friends Only
勝率 {rate} · {kos} 擊墜 ||| 勝率 {rate} · {kos} 撃墜 ||| Win {rate} · {kos} KOs
{w} 勝 ||| {w} 勝 ||| {w} W
{l} 敗 ||| {l} 敗 ||| {l} L

# ---- HUD 額外補齊 ----
震動：{v} ||| 振動：{v} ||| Rumble: {v}
測試 ||| テスト ||| Test
偵測到 {n} 支手把 ||| コントローラー {n} 台検出 ||| {n} controller(s) detected
{pad} 手把按鍵綁定 ||| {pad} コントローラーボタン設定 ||| {pad} Controller Mapping
（找不到手把，請先接上並按任一鍵） ||| （未検出：接続して任意のボタンを押してください） ||| (No pad found—connect & press any button)
步驟 {a} / {b} ||| ステップ {a} / {b} ||| Step {a} / {b}
{pad} 手把震動 ||| {pad} コントローラー振動 ||| {pad} Rumble
測試震動 ||| 振動テスト ||| Test Rumble
設定 ||| 設定 ||| Config
房主地圖：{name} ||| ホストステージ：{name} ||| Host Stage: {name}
手把圖解 ||| コントローラー図解 ||| Controller Guide
手機觸控 ||| タッチ操作 ||| Touch Controls
Joy-Con 單手橫握圖解 ||| Joy-Con 横持ち図解 ||| Single Joy-Con Horizontal
進階戰鬥機制 ||| 上級バトルシステム ||| Advanced Combat Mechanics
鍵盤圖解配置 ||| キーボード配置 ||| Keyboard Layout
防禦閃避 · 其他玩家用手把 ||| ガード・回避 · 2P〜はコントローラー推奨 ||| Shield/Dodge · Gamepads for other players
抓取： ||| つかみ： ||| Grab:
SL 抓取 · SR 防禦/閃避（可至「手把配對」按 L+R 自由分配席次） ||| SL つかみ · SR ガード/回避（ペアリング画面でL+R割当可） ||| SL Grab · SR Shield/Dodge (pair with L+R in Pad Pairing)
左拇指推到搖桿外緣亮黃標再點特招即可精準打出方向技，右上「全螢幕」鈕可隱藏網址列。 ||| 左スティックを黄色の縁まで倒して特招で方向ワザを正確に発動！右上の全画面ボタンも便利。 ||| Push the stick to the yellow rim before pressing Special; tap Fullscreen top-right to hide URL bar.
暫停 ||| ポーズ ||| Pause
靜音 ||| ミュート ||| Mute
每人一支手把。同時按 L + R 就會加入，下一位玩家依序遞補。鍵盤不須配對。 ||| 1人1台。L+R同時押しで順番に参加できます。キーボードはペアリング不要。 ||| One controller per player. Press L + R together to join in order. Keyboard needs no pairing.
在想使用的手把上按下 ||| 使用するコントローラーで同時押し： ||| Press on desired controller:
完成後請按 ||| 完了後に押す： ||| When finished, press
攻擊命中或被打中時累積；集滿 100% 就會自動從亞空間抽出一件東西出來使用：平常抽到炸彈、刀劍、煙幕、飛刀，約 40% 機率中大獎——抽到妖刀（淵天／刳雲／勾罪／飛宗／酌搖的能力），威力 ×1.35！ ||| 攻撃命中または被弾で蓄積。100%で亜空間から自動抽選し、通常品や約40%の大当たりで妖刀（威力×1.35）を引き出す！ ||| Builds on hit/hurt; at 100%, auto-draws from Storehouse (bombs/blades/smoke, or ~40% jackpot Enchanted Blade at 1.35x power)!
{name}（左鍵指派給 {p}／右鍵直選 P2） ||| {name}（左クリックで {p}／右クリックで P2） ||| {name} (L-Click: {p} / R-Click: P2)
{name}（左鍵指派給 {p}／右鍵直選 P2／點兩下開教學） ||| {name}（左クリックで {p}／右クリックで P2／ダブルクリックで解説） ||| {name} (L-Click: {p} / R-Click: P2 / Double-click: Guide)
延遲 {ms}ms · 收包 {hz}/s · ||| 遅延 {ms}ms · 受信 {hz}/s · ||| Ping {ms}ms · In {hz}/s ·
送包 {hz}/s · ||| 送信 {hz}/s · ||| Out {hz}/s ·
 (Tab 關閉) |||  (Tab で閉じる) |||  (Tab to close)
模式：{mode} ||| モード：{mode} ||| Mode: {mode}
 · 房號 {code} |||  · ルーム {code} |||  · Room {code}
封包：{size} · 間隔 {ms}ms · 佇列 {kb}KB ||| パケット：{size} · 間隔 {ms}ms · キュー {kb}KB ||| Packet: {size} · Int {ms}ms · Queue {kb}KB
場上：投射物 {p} · 特效 {fx} · 召喚物 {s} · 區域 {z} ||| 場上：弾 {p} · エフェクト {fx} · 召喚 {s} · 領域 {z} ||| Active: Proj {p} · FX {fx} · Summons {s} · Zones {z}
Tab 關閉此面板 ||| Tab でこのパネルを閉じる ||| Press Tab to close
音樂音量: {n}% ||| BGM 音量: {n}% ||| Music Volume: {n}%
音效音量: {n}% ||| SE 音量: {n}% ||| SFX Volume: {n}%
· 帳號：{u} ||| ・アカウント：{u} ||| · Account: {u}
登出 ||| ログアウト ||| Log Out
註冊新帳號 (取得 UID) ||| 新規登録 (UID発行) ||| Register New Account (Get UID)
上傳頭貼 ||| アイコンをアップロード ||| Upload Avatar
移除頭貼 ||| アイコンを削除 ||| Remove Avatar
重置後所有勝敗紀錄會清空，確定嗎？ ||| 戦績をすべてリセットしますか？この操作は取り消せません。 ||| Reset all win/loss stats? This cannot be undone.
重置勝敗紀錄 ||| 戦績をリセット ||| Reset Stats
`
