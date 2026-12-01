/** 技能 → 模擬 的橋接：技能檔不能直接 import sim（循環相依），所以把「要生成的籠龜」丟進這個佇列，模擬每幀取走。 */
import type { FighterId, Vec3 } from './types'
export interface TortleSpawn { owner: FighterId; pos: Vec3; vel: Vec3 }
export const tortleQueue: TortleSpawn[] = []

/** 重力領域（蜜拉蜜拉）：領域內的人、子彈、召喚物都會受到 3 倍重力 */
export interface GravFieldSpawn { owner: FighterId; pos: Vec3; radius: number; ttlMs: number }
export const gravQueue: GravFieldSpawn[] = []

/** 拉羅德的車輪：可瞄準、會彈來彈去，場上最多 3 個 */
export interface WheelSpawn { owner: FighterId; pos: Vec3; vel: Vec3; wild?: boolean; power?: number; kb?: number; boom?: boolean }
export const wheelQueue: WheelSpawn[] = []

/** 象鐘（叮咚）：從上方墜落的鐘，碰到人就罩住，碰到地板才消失 */
export interface BellSpawn { owner: FighterId; pos: Vec3 }
export const bellQueue: BellSpawn[] = []

/** 每位玩家場上目前的輪子數（stepWheels 每幀更新） */
export const wheelCounts: Record<string, number> = {}
export const MAX_WHEELS = 3

/** 今汐騎龍作戰：剩餘毫秒（>0 ＝ 騎在歲主龍身上，移速、傷害、攻擊範圍提升，龍身會撞人） */
export const riding: Record<string, number> = {}

/** 錦（三色金魚披風）強化剩餘毫秒：移速＋攻擊力提升，並無效化身上的異常狀態 */
export const nishiki: Record<string, number> = {}

/** 瑠璃的鬼火：強化剩餘毫秒（>0 ＝ 身邊環繞鬼火，傷害／範圍提升、攻擊會點燃對手） */
/** 流螢大招「完全燃燒」：要求 mechanics 立刻進入薩姆形態（覺醒狀態） */
export const samRequest: Record<string, boolean> = {}
export const spirit: Record<string, number> = {}
/** 鬼火蓄積量 0~100：用特招累積，滿了就進入鬼火狀態 */
export const spiritCharge: Record<string, number> = {}
/** 瑠璃的火力存量 0~1：噴火會消耗、不噴會慢慢補充（用時間戳惰性回復） */
export const ruriFuel: Record<string, { v: number; t: number }> = {}

/** 隆的電刃練氣：剩餘毫秒（>0 ＝ 帶電，下一次波動拳／波掌擊／超必殺會被強化並消耗掉） */
export const denjin: Record<string, number> = {}

/** 雷電將軍：「雷罰惡曜之眼」剩餘毫秒（期間每次出手會引來雷光協同攻擊、大招更痛）／「夢想一心」刀刃狀態剩餘毫秒 */
export const raidenEye: Record<string, number> = {}
export const raidenBlade: Record<string, number> = {}
/** 惡曜開眼協同雷擊的閃光剩餘毫秒（紫環閃亮用） */
export const raidenZap: Record<string, number> = {}

/** 西洋棋／象棋：目前的棋子型態（0＝兵，1~4＝其他棋子） */
/** 重音テト「Teto Pear」變身梨子剩餘毫秒（>0 ＝ 外觀變成梨子） */
export const tetoPear: Record<string, number> = {}

/** 飛宗「鴉」黑羽翔空：翅膀剩餘毫秒（>0 長翅膀＋緩降，落地就清掉） */
export const samWings: Record<string, number> = {}

export const chessForm: Record<string, number> = {}

/** 守望傳說・守護者騎士武器型態：0＝利貝拉單手劍＆盾，1＝利貝拉 Type.B 雷霆長弓 */
export const guardianWeapon: Record<string, number> = {}

/** 三月七命途型態：0＝存護・冰，1＝巡獵・虛數，2＝長夜月・記憶冰 */
export const marchPath: Record<string, number> = {}

/** 反擊姿勢：下＋特招是反擊技能的角色，站姿期間被打中就會免傷並立刻反擊（until＝performance.now 毫秒） */
export interface CounterStance { until: number; def: import('./types').SkillDef; color: string; teleport: boolean; label: string }
export const counters: Record<string, CounterStance> = {}
