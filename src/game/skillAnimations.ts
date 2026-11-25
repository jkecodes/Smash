import type { ActiveSkill, CharacterId } from './types'

export type SkillAnimKind =
  | 'dash_spin'
  | 'dash_lunge'
  | 'uppercut_rise'
  | 'dive_slam'
  | 'counter_guard'
  | 'bow_aim'
  | 'beam_cast'
  | 'throw_lob'
  | 'summon_raise'
  | 'flurry_combo'
  | 'ult_cinematic'
  | 'default'

export interface SkillPose {
  rootRotX?: number
  rootRotY?: number
  rootRotZ?: number
  rootPosY?: number
  rootScaleY?: number
  armA?: [number, number, number]
  armB?: [number, number, number]
  legL?: number
  legR?: number
}

const SPIN_RE = /旋風|翻滾|迴旋|滾動|龍卷|旋轉|陀螺|轉|roll|spin|tatsumaki|sbk|acrobatics/i
const DASH_RE = /突進|衝刺|衝撞|衝鋒|突襲|突刺|飛撲|居合|瞬閃|瞬步|滑板|疾走|疾衝|暴衝|加速|穿牆|side|dash|lunge|rush|step/i
const UP_RE = /昇|升空|回場|飛翔|高躍|上鉤|升天|衝天|翼|火箭|鉤索|彈跳|\.up\b|shoryuken|rising/i
const DIVE_RE = /下落|下砸|隕石|扣殺|墜|地震|重踏|踐踏|砸地|\.dive\b|\.gdown\b/i
const GUARD_RE = /反擊|格擋|招架|看破|防禦|護盾|守護|盾|結界|金剛|吸收|counter|shield|guard/i
const BOW_RE = /弓|箭|狙|瞄|射擊|連射|彈匣|槍|砲彈|arrow|bow|snipe/i
const BEAM_RE = /光束|雷射|魔砲|波動|砲擊|吐息|死光|滅殺|射線|極光|spark|beam|laser|hadou/i
const SUMMON_RE = /召喚|領域|陷阱|地雷|設置|陣|治癒|回復|回血|祈願|歌|奏|演奏|樂|分身|使魔|式神|summon|zone|heal/i
const FLURRY_RE = /百裂|亂舞|連斬|連打|連擊|連發|狂轟|快拳|rush|flurry|barrage/i

/** 依據角色與目前施放中的招式定義，自動推導最貼合該招式特色的 3D 動作分類 */
export function classifySkillAnim(charId: CharacterId, sk: ActiveSkill | null): SkillAnimKind {
  if (!sk) return 'default'
  const def = sk.def
  const id = def.id
  const name = def.name

  if (def.requiresUlt) return 'ult_cinematic'
  if (sk.slot === 'attack' || sk.slot === 'smash') return 'default'

  // 明確方向／類型優先
  if (DIVE_RE.test(id) || DIVE_RE.test(name)) return 'dive_slam'
  if (UP_RE.test(id) || UP_RE.test(name)) return 'uppercut_rise'
  if (GUARD_RE.test(name)) return 'counter_guard'
  if (SPIN_RE.test(id) || SPIN_RE.test(name)) return 'dash_spin'
  if (BOW_RE.test(name) || charId === 'stsFool' && id === 'stsFool.s1') return 'bow_aim'
  if (def.projectile?.pierce || BEAM_RE.test(name)) return 'beam_cast'
  if (FLURRY_RE.test(name)) return 'flurry_combo'
  if (id.includes('.side') || DASH_RE.test(id) || DASH_RE.test(name)) return 'dash_lunge'
  if (SUMMON_RE.test(name)) return 'summon_raise'
  if (def.projectile) return 'throw_lob'
  return 'default'
}

/** 計算目前招式在當下時間點 t（秒）與階段（startup / active）的全身與四肢 3D 客製化動作姿態 */
export function computeSkillPose(
  kind: SkillAnimKind,
  phase: 'startup' | 'active' | 'recovery',
  t: number,
  stateMs: number,
  chargeRatio: number,
): SkillPose | null {
  if (kind === 'default' || phase === 'recovery') return null
  const isStart = phase === 'startup'

  switch (kind) {
    case 'dash_spin':
      return {
        rootRotX: isStart ? -0.22 : 0.34,
        rootRotY: isStart ? -0.6 : (stateMs * 0.026) % (Math.PI * 2),
        rootRotZ: isStart ? 0 : Math.sin(t * 26) * 0.18,
        rootScaleY: isStart ? 0.88 : 0.96,
        armA: isStart ? [0.6, 0, -0.5] : [-1.55, 0, -1.25],
        armB: isStart ? [0.6, 0, 0.5] : [-1.55, 0, 1.25],
        legL: isStart ? -0.4 : -0.75,
        legR: isStart ? 0.3 : 0.75,
      }

    case 'dash_lunge':
      return {
        rootRotX: isStart ? -0.26 : 0.56,
        rootRotY: isStart ? -0.52 : 0.42,
        rootRotZ: isStart ? 0 : -0.1,
        rootPosY: isStart ? -0.06 : 0.04,
        rootScaleY: isStart ? 0.9 : 1.04,
        armA: isStart ? [1.05, 0, -0.35] : [-1.82, 0, -0.22],
        armB: isStart ? [-0.6, 0, 0.25] : [0.95, 0, 0.38],
        legL: isStart ? -0.45 : 0.85,
        legR: isStart ? 0.35 : -0.55,
      }

    case 'uppercut_rise':
      return {
        rootRotX: isStart ? 0.24 : -0.34,
        rootRotY: isStart ? -0.5 : (stateMs * 0.016) % (Math.PI * 2),
        rootPosY: isStart ? -0.1 : 0.14,
        rootScaleY: isStart ? 0.86 : 1.12,
        armA: isStart ? [0.75, 0, -0.25] : [-2.85, 0, -0.18],
        armB: isStart ? [-0.35, 0, 0.3] : [0.55, 0, 0.42],
        legL: isStart ? -0.5 : 0.45,
        legR: isStart ? -0.3 : -1.15,
      }

    case 'dive_slam':
      return {
        rootRotX: isStart ? -0.38 : 0.68,
        rootRotY: 0,
        rootPosY: isStart ? 0.14 : -0.06,
        rootScaleY: isStart ? 1.08 : 0.88,
        armA: isStart ? [-2.65, 0, -0.25] : [-1.95, 0, -0.12],
        armB: isStart ? [-2.65, 0, 0.25] : [-1.95, 0, 0.12],
        legL: isStart ? -0.6 : -0.85,
        legR: isStart ? -0.6 : -0.85,
      }

    case 'counter_guard':
      return {
        rootRotX: isStart ? 0.14 : 0.06,
        rootRotY: isStart ? -0.25 : 0.15,
        rootPosY: -0.07,
        rootScaleY: 0.92,
        armA: [-1.28, 0, 0.58],
        armB: [-1.28, 0, -0.58],
        legL: -0.38,
        legR: 0.38,
      }

    case 'bow_aim': {
      const pull = 0.25 + chargeRatio * 0.55
      return {
        rootRotX: isStart ? -0.08 : 0.12,
        rootRotY: isStart ? -0.68 : -0.45,
        rootPosY: -0.03,
        armA: isStart ? [-1.52, 0.2, -0.15] : [-1.55, 0.1, -0.25],
        armB: isStart ? [-1.35 + pull * 0.3, -0.35, 0.55] : [0.55, 0, 0.45],
        legL: -0.32,
        legR: 0.32,
      }
    }

    case 'beam_cast':
      return {
        rootRotX: isStart ? -0.24 : -0.16,
        rootRotY: isStart ? -0.35 : 0,
        rootRotZ: isStart ? 0 : Math.sin(t * 48) * 0.06,
        rootPosY: isStart ? -0.06 : 0.02,
        armA: isStart ? [0.65, 0, -0.55] : [-1.58, 0, -0.18],
        armB: isStart ? [0.65, 0, 0.55] : [-1.58, 0, 0.18],
        legL: -0.42,
        legR: 0.42,
      }

    case 'throw_lob':
      return {
        rootRotX: isStart ? -0.26 : 0.34,
        rootRotY: isStart ? -0.58 : 0.52,
        armA: isStart ? [1.22, 0, -0.35] : [-1.85, 0, -0.2],
        armB: isStart ? [-0.45, 0, 0.25] : [0.65, 0, 0.32],
        legL: isStart ? -0.3 : 0.42,
        legR: isStart ? 0.3 : -0.38,
      }

    case 'summon_raise':
      return {
        rootRotX: isStart ? -0.14 : -0.08,
        rootRotY: Math.sin(t * 7) * 0.24,
        rootPosY: 0.1 + Math.sin(t * 9) * 0.04,
        armA: [-2.45 + Math.sin(t * 12) * 0.15, 0, -0.45],
        armB: [-2.45 - Math.sin(t * 12) * 0.15, 0, 0.45],
        legL: -0.2,
        legR: -0.2,
      }

    case 'flurry_combo': {
      const s = Math.sin(t * 38)
      return {
        rootRotX: isStart ? -0.18 : 0.28,
        rootRotY: isStart ? -0.3 : s * 0.52,
        armA: isStart ? [0.7, 0, -0.2] : [-1.55 + s * 0.65, 0, -0.25],
        armB: isStart ? [0.7, 0, 0.2] : [-1.55 - s * 0.65, 0, 0.25],
        legL: -0.35 + s * 0.25,
        legR: 0.35 - s * 0.25,
      }
    }

    case 'ult_cinematic':
      return {
        rootRotX: isStart ? -0.22 : 0.18,
        rootRotY: isStart ? Math.sin(t * 8) * 0.18 : Math.sin(t * 14) * 0.26,
        rootPosY: 0.18 + Math.sin(t * 10) * 0.05,
        rootScaleY: 1.06,
        armA: isStart ? [-2.65, 0, -0.55] : [-1.95, 0, -0.45],
        armB: isStart ? [-2.65, 0, 0.55] : [-1.95, 0, 0.45],
        legL: -0.25,
        legR: 0.25,
      }

    default:
      return null
  }
}
