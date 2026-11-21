import type { RapierRigidBody } from '@react-three/rapier'

export type FighterId = 'p1' | 'p2' | 'p3' | 'p4' | 'p5' | 'p6' | 'p7' | 'p8'
export const ALL_FIGHTER_IDS: FighterId[] = ['p1', 'p2', 'p3', 'p4', 'p5', 'p6', 'p7', 'p8']
export const FIGHTER_IDS: FighterId[] = ALL_FIGHTER_IDS
export const PLAYER_COLORS: Record<FighterId, string> = {
  p1: '#ff4d4d',
  p2: '#3d9bff',
  p3: '#ffd24d',
  p4: '#4ade80',
  p5: '#fb923c',
  p6: '#22d3ee',
  p7: '#c084fc',
  p8: '#f472b6',
}
export type CharacterId =
  | 'tetro'
  | 'pacman' | 'mario' | 'invader' | 'bomber'
  | 'snake' | 'frogger' | 'kong' | 'pong'
  | 'reimu' | 'marisa' | 'seija' | 'youmu'
  | 'ryu' | 'chunli' | 'yugi' | 'kaiba'
  | 'omnom' | 'tom' | 'ben' | 'crossy' | 'red' | 'steve' | 'arisa'
  | 'chihiro' | 'ichi' | 'ruri' | 'nona' | 'gojo' | 'deku' | 'yodaka' | 'saki' | 'spe' | 'kaoruko'
  | 'stelle' | 'lumine' | 'miyabi' | 'rover' | 'rapi' | 'akira'
  | 'kotone' | 'hutao'
  | 'luigi' | 'blinky' | 'diddy' | 'creeper' | 'chuck' | 'suzuka'
  | 'firefly' | 'ellen' | 'jinhsi' | 'anis' | 'erika' | 'vaus'
  | 'mino' | 'ufo' | 'blackbomber' | 'viper' | 'ladyfrog' | 'paddle' | 'omnelle' | 'ducky'
  | 'hakuri' | 'desscaras' | 'umi' | 'miramira' | 'sukuna' | 'bakugo' | 'hibari' | 'rintaro' | 'hajime' | 'doh'
  | 'josuke' | 'angelo' | 'samura' | 'sojo' | 'duo' | 'raloud'
  | 'chatgpt' | 'claude' | 'gemini' | 'grok' | 'pig' | 'temari' | 'raiden' | 'acheron' | 'miku' | 'teto' | 'chess' | 'xiangqi' | 'mahjong' | 'chisato' | 'takina' | 'bocchi' | 'nijika' | 'ryo' | 'kita' | 'kikuri' | 'miyo' | 'kiyoka' | 'maomao' | 'jinshi' | 'rayman' | 'minion' | 'tomori' | 'anon' | 'rana' | 'soyo' | 'taki' | 'uika' | 'mutsumi' | 'umiri' | 'nyamu' | 'sakiko' | 'wheelchair' | 'segway' | 'dad' | 'shopper'
export type FsmState =
  | 'IDLE' | 'RUN' | 'JUMP'
  | 'ATTACK_STARTUP' | 'ATTACK_ACTIVE' | 'ATTACK_RECOVERY'
  | 'HITSTUN' | 'SHIELD' | 'LEDGE' | 'DODGE'
export type SkillSlot = 'attack' | 'skill1' | 'skill2' | 'ult' | 'smash'
export type Vec3 = [number, number, number]
export type Btn = 'jump' | 'attack' | 'skill1' | 'skill2' | 'ult' | 'shield' | 'grab'

/** 局部座標：x=角色右側(2.5D 中不用)、y=上、z=面向前方 */
export interface HitboxDef {
  offset: Vec3
  radius: number
  /** 光束：沿面向方向掃出的長度（以多顆球取樣） */
  length?: number
  /** true：不會自動每幀判定，只在 hook 呼叫 ctx.strike() 時判定 */
  manual?: boolean
}
export interface KnockbackDef {
  /** 局部座標方向（z=前方）。radial=true 時 z 代表「由判定中心向外」的分量 */
  dir: Vec3
  /** 擊飛初速度 = (base + scaling * 損傷%/100) * 倍率 */
  base: number
  scaling: number
  radial?: boolean
  hitstunMs?: number
}
export interface ProjectileDef {
  speed: number
  radius: number
  lifetimeMs: number
  pierce: boolean
  offset: Vec3
  color: string
  gravity?: number
  explodeRadius?: number
}
export interface ChargeDef {
  /** true：只是「按住持續進行」（例如挖礦），不顯示蓄力球 */
  hidden?: boolean
  maxMs: number
  knockbackMult: [number, number]
  damageMult: [number, number]
}
export interface ZoneDef {
  radius: number
  durationMs: number
  slowFactor: number
  color: string
  /** 敵人在範圍內每秒受到的損傷%（不造成擊飛） */
  damagePerSec?: number
  /** 把範圍內敵人往中心拉的加速度 */
  pull?: number
  /** 香蕉皮：敵人踩到就滑倒飛起，踩到後消失 */
  peel?: boolean
}

export type SkillPhase = 'startup' | 'active' | 'recovery'

export interface SkillHooks {
  onStart?(ctx: SkillContext): void
  onActive?(ctx: SkillContext): void
  /** 每幀（三個階段皆會呼叫，用 ctx.phase 區分） */
  onTick?(ctx: SkillContext): void
  onHit?(ctx: SkillContext, target: FighterState): void
  onEnd?(ctx: SkillContext): void
}

export interface SkillDef {
  id: string
  name: string
  energyCost: number
  cooldownMs?: number
  startupMs: number
  activeMs: number
  recoveryMs: number
  hitbox?: HitboxDef
  damage: number
  knockback: KnockbackDef
  projectile?: ProjectileDef
  /** 這招發射的投射物會自動追蹤最近的敵人（每秒最大轉向弧度） */
  homing?: number
  charge?: ChargeDef
  /** 連段：恢復期間再按攻擊鍵接續的下一招 */
  chain?: string
  /** 需要先打破大招球取得大招資格（施放時消耗） */
  requiresUlt?: boolean
  /** 命中必定附帶的異常狀態（例如冰鯊的結凍） */
  applyStatus?: { kind: StatusKind; ms: number }
  /** 命中後把對手「縫在原地」這麼久（毫秒）：無法移動，可狂按按鍵縮短 */
  pinMs?: number
  /** true：這招的投射物自己處理方向，不套用通用的 360°／180° 瞄準 */
  noAim?: boolean
  /** 命中後對手的重力變成 3 倍這麼久（毫秒）：被打出場外後會快速下墜 */
  heavyMs?: number
  hooks?: SkillHooks
}

export interface CharacterDef {
  id: CharacterId
  name: string
  color: string
  /** 角色專屬戰鬥特色說明 */
  trait?: string
  /** 角色詳細遊玩教學 */
  guide?: { summary: string; steps: string[]; combo: string }
  /** 角色體型縮放倍率（預設 1.0；大隻角色 > 1.0，小隻角色 < 1.0） */
  scale?: number
  /** 移動與跳躍速度倍率（大隻角色較遲鈍 < 1.0，輕巧角色 > 1.0） */
  speedMult?: number
  /** 傷害輸出倍率（大隻角色傷害更高 > 1.0） */
  damageMult?: number
  /** 重量倍率（影響抗擊飛能力，大隻角色 > 1.0） */
  weightMult?: number
  /** 額外空中跳躍次數（專精回場角色可 > 1） */
  extraJumps?: number
  /** 上特回場推力倍率（預設 1.0） */
  upSpecialBoost?: number
  /** 鍵為 'skill1'，或帶方向的 'skill1:up' / 'skill1:down'（按住搖桿方向 + 該鍵時優先使用） */
  loadout: Partial<Record<string, string>>
  /** 模型動畫片段名稱覆寫（狀態 → clip 名稱） */
  clips?: Partial<Record<string, string>>
}

export interface HitSource {
  def: SkillDef
  hitSet: Set<string>
  kbMult: number
  dmgMult: number
}

export interface ActiveSkill extends HitSource {
  slot: SkillSlot
  phase: SkillPhase
  phaseMs: number
  chargeMs: number
  chargeRatio: number
  released: boolean
  ended: boolean
  scratch: Record<string, any>
}

export interface FighterStats {
  kos: number
  /** 擊墜過的對手角色（依序，結算畫面用人頭圖示顯示） */
  koList?: CharacterId[]
  damageDealt: number
  damageTaken: number
  maxCombo: number
  perfectShields: number
}

export type StatusKind = 'freeze' | 'burn' | 'shock' | 'poison'

export interface FighterState {
  id: FighterId
  character: CharacterId
  /** 屬性異常狀態（冰凍 / 燃燒 / 感電 / 中毒） */
  statusKind?: StatusKind | null
  statusMs?: number
  statusBy?: FighterId | null
  /** 復活暫時懸浮小平台剩餘時間 */
  revivalMs?: number
  /** 投射物反射護盾剩餘時間（ms） */
  reflectMs?: number
  damage: number
  stocks: number
  energy: number
  shield: number
  fsm: FsmState
  stateMs: number
  pos: Vec3
  vel: Vec3
  facing: [number, number] // 2.5D：永遠是 [±1, 0]
  grounded: boolean
  jumpsLeft: number
  skill: ActiveSkill | null
  cooldowns: Record<string, number>
  comboBufferMs: number
  hitstunMs: number
  invulnMs: number
  respawnMs: number
  slowFactor: number
  flashMs: number
  alive: boolean
  firstSpawn: boolean
  ultReady: boolean
  dodgeMs: number
  dodgeKind: 'roll' | 'spot' | 'air' | null
  dodgeDir: [number, number]
  airDodgeUsed: boolean
  diveStartY: number | null // 空中「下+特招」開始時的高度，用來計算下落攻擊的威力
  /** 被關進籠／鐘口（長硬直、擊退很小）：可狂按按鍵掙脫 */
  caged: boolean
  upSpecialUsed: number // 滯空時「上+特招」已使用次數（上限見 AIR_UP_USES，預設 1）
  scratchTrail?: number
  dropMs: number // >0：暫時穿過層板
  downMs: number // 連續向下推的時間
  ledgeSide: -1 | 1 | 0
  ledgeMs: number
  ledgeCd: number
  comboCount: number
  comboTimerMs: number
  lastHitBy?: FighterId | null
  jumpBufferMs?: number
  coyoteMs?: number
  stats: FighterStats
}

export interface SkillContext {
  caster: FighterState
  def: SkillDef
  phase: SkillPhase
  phaseMs: number
  dt: number // 秒
  chargeRatio: number
  scratch: Record<string, any>
  forward: Vec3
  /** 目前玩家搖桿瞄準方向（用於蓄力瞄準移動技） */
  aimX?: number
  /** 這一幀剛按下跳躍鍵 */
  jumpPressed?: boolean
  /** 這一幀剛按下特招鍵（技能 1）：鉤索類招式用它「再按一次特招 → 把自己拉去抓邊」 */
  skillPressed?: boolean
  aimY?: number
  toWorld(local: Vec3): Vec3
  /** y 傳 null 代表保留目前垂直速度 */
  setVelocity(x: number, y: number | null, z: number): void
  setLocalVelocity(x: number, y: number | null, z: number): void
  setGravityScale(s: number): void
  setInvulnerable(ms: number): void
  teleport(pos: Vec3): void
  spawnZone(pos: Vec3, def: ZoneDef): void
  /** 發射自訂投射物（可指定速度向量 / 重力 / 爆炸半徑），傷害與擊飛取自目前招式 */
  spawnProjectile(p: { pos: Vec3; vel: Vec3; radius: number; ttlMs: number; pierce?: boolean; color: string; gravity?: number; explodeRadius?: number; steerable?: number; maxRange?: number; homing?: number; landZone?: ZoneDef; dmgMult?: number; kbMult?: number }): void
  /** 召喚獨立運作的召喚物（自動追蹤、射擊或環繞護衛） */
  spawnSummon(opts?: SummonSpawnOpts): void
  fx(item: FxSpec): void
  nearestEnemy(): FighterState | null
  /** 直接擊殺目標（扣 1 命、不吃防禦／護盾；復活無敵中的人不受影響）。回傳是否成功 */
  killFighter(target: FighterState): boolean
  /** 取得場上所有活著的對手 */
  enemies(): FighterState[]
  isGrounded(): boolean
  strike(override?: Partial<HitboxDef>): void
  /** 清除本招已命中名單，讓多段招式能對同一人再次命中 */
  resetHits(): void
  endActive(): void
  shake(amount: number): void
}

export type FxKind = 'slash' | 'ring' | 'burst' | 'afterimage' | 'beam' | 'pillar' | 'slingshot' | 'summon' | 'fatal' | 'text'
export type SummonModel = 'ufo' | 'goldfish' | 'blueEyes' | 'ghost' | 'train' | 'eagle' | 'needle' | 'hollow' | 'iceShark' | 'thunderFox' | 'bolt' | 'koi' | 'baku' | 'mushroom' | 'cageSpider' | 'frillGiant' | 'lazud' | 'speedray' | 'tortle' | 'wheel' | 'wheelFall' | 'gravField' | 'dingdong' | 'yatsukami' | 'octobomb' | 'starSword' | 'urolo' | 'exodia' | 'loong' | 'yatsuHook'
export interface FxSpec {
  kind: FxKind
  pos: Vec3
  color: string
  ttl: number
  yaw?: number
  radius?: number
  length?: number
  count?: number
  speed?: number
  size?: number
  plane?: 'horizontal' | 'vertical'
  tilt?: number
  flip?: boolean
  shape?: 'box' | 'sphere'
  char?: CharacterId
  model?: SummonModel
  dir?: number
  /** kind: 'text' 時顯示的文字（會往上飄並淡出） */
  text?: string
}
export interface FxItem extends FxSpec { id: number; createdAt: number }

export interface Projectile {
  id: number
  owner: FighterId
  pos: Vec3
  vel: Vec3
  radius: number
  ttlMs: number
  pierce: boolean
  color: string
  source: HitSource
  trailMs: number
  gravity: number
  explodeRadius: number
  /** 爆開（落地／命中）時在該處留下的領域（藥水瓶用） */
  landZone?: ZoneDef
  traveled?: number
  maxRange?: number
  steerable?: number
  /** 自動追蹤：每秒最多轉向的弧度，朝最近的敵人偏轉（0／未設定＝不追） */
  homing?: number
}
export interface Zone {
  id: number
  owner: FighterId
  pos: Vec3
  radius: number
  ttlMs: number
  durationMs: number
  slowFactor: number
  color: string
  damagePerSec: number
  pull: number
  peel?: boolean
}

export interface UiFighter {
  name: string
  color: string
  damage: number
  stocks: number
  energy: number
  shield: number
  fsm: FsmState
  charge: number
  ultReady: boolean
  combo: number
  stats: FighterStats
  slots: { slot: SkillSlot; name: string; cd: number; cost: number; locked: boolean }[]
}

export type SummonKind = 'spirit' | 'drone' | 'puppet' | 'loong' | 'mushroom' | 'cloudDragon' | 'plush'
export type SummonBehavior = 'shoot' | 'chase' | 'orbit'
export interface SummonSpawnOpts {
  kind?: SummonKind
  behavior?: SummonBehavior
  durationMs?: number
  fireIntervalMs?: number
  damage?: number
  kbBase?: number
  kbScaling?: number
  speed?: number
  radius?: number
  color?: string
  offset?: Vec3
  explodeOnHit?: boolean
}
export interface Summon {
  id: number
  owner: FighterId
  kind: SummonKind
  behavior: SummonBehavior
  pos: Vec3
  vel: Vec3
  color: string
  radius: number
  ttlMs: number
  durationMs: number
  fireCdMs: number
  fireIntervalMs: number
  damage: number
  /** 召喚物自身累積的 % 傷害（越高被打飛越遠） */
  selfDamage: number
  hitstunMs: number
  flashMs: number
  kbBase: number
  kbScaling: number
  speed: number
  explodeOnHit: boolean
  source: HitSource
}
export interface SmashBall {
  pos: Vec3
  vel: Vec3
  hp: number
  maxHp: number
  radius: number
  ttlMs: number
  turnMs: number
  flashMs: number
}

export interface Runtime {
  ball: SmashBall | null
  bodies: Record<FighterId, RapierRigidBody | null>
  platformBodies: (RapierRigidBody | null)[]
  handles: Map<number, FighterId>
  physics: { world: any; rapier: any } | null
  projectiles: Projectile[]
  zones: Zone[]
  summons: Summon[]
  fx: FxItem[]
  debugSpheres: { pos: Vec3; r: number; ttl: number }[]
  shake: number
  stageTime: number
  /** 遊戲時鐘（毫秒）：只在模擬進行時前進，暫停／大招特寫凍結時會停；招式的「持續幾秒」用它計時，不要用 performance.now() */
  gameMs: number
  hitstopMs: number
}

/** 分隊模式的隊伍代表色（A～D 隊） */
export const TEAM_COLORS = ['#ef4444', '#3b82f6', '#eab308', '#22c55e'] as const
