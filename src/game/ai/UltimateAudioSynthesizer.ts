import { getSharedAudioOutput } from '../audio'
import type { CharacterId } from '../types'

export type UltSfxFamily =
  | 'void_domain'
  | 'shrine_cleave'
  | 'thunder_judgment'
  | 'geo_meteor'
  | 'idol_concert'
  | 'retro_arcade'
  | 'reverse_glitch'
  | 'martial_ki'
  | 'magic_danmaku'
  | 'cartoon_rush'

export interface UltSfxProfile {
  charId: CharacterId
  family: UltSfxFamily
  rootFreqHz: number
  chordSemitones: readonly [number, number, number]
  sweepRatio: number
  filterQ: number
  accentPitch: number
  waveform: OscillatorType
  signatureKey: string
}

const VOID_DOMAIN_CHARS = new Set<string>(['gojo', 'acheron', 'hkKnight', 'stsNecro', 'gemini', 'chatgpt', 'luigi'])
const SHRINE_CLEAVE_CHARS = new Set<string>([
  'sukuna', 'chihiro', 'samura', 'sojo', 'youmu', 'erika', 'isshin', 'genichiro',
  'miyabi', 'siris', 'raidriar', 'donquixote', 'penitent', 'hornet', 'claude', 'jinshi',
])
const THUNDER_JUDGMENT_CHARS = new Set<string>([
  'raiden', 'guardian', 'vector', 'firefly', 'jinhsi', 'rover', 'stelle', 'march7th',
  'sbOdyssey', 'sbX3', 'sbBastion', 'sbAries', 'ufo', 'vaus', 'rapi', 'anis', 'neon', 'syuen',
])
const GEO_METEOR_CHARS = new Set<string>(['zhongli', 'kong', 'steve', 'creeper', 'doh', 'tetro', 'mino', 'tedlutz', 'joseph'])
const REVERSE_GLITCH_CHARS = new Set<string>(['seija', 'blinky', 'grok', 'stsFool', 'stsDefect', 'stsRegent'])
const MARTIAL_KI_CHARS = new Set<string>(['ryu', 'chunli', 'deku', 'bakugo', 'yodaka', 'hibari', 'josuke', 'akira', 'hajime', 'duncan', 'nathaniel', 'sean', 'endor'])
const IDOL_CONCERT_CHARS = new Set<string>([
  'miku', 'teto', 'bocchi', 'nijika', 'ryo', 'kita', 'kikuri',
  'tomori', 'anon', 'rana', 'soyo', 'taki', 'uika', 'mutsumi', 'umiri', 'nyamu', 'sakiko',
  'saki', 'temari', 'kotone', 'ruri', 'miramira', 'hina', 'suzuka', 'spe',
])
const MAGIC_DANMAKU_CHARS = new Set<string>([
  'reimu', 'marisa', 'lumine', 'hutao', 'klee', 'yugi', 'kaiba',
  'nona', 'arisa', 'glimmer', 'kaoruko', 'rintaro', 'umi', 'miyo', 'kiyoka', 'maomao', 'ellen',
])
const RETRO_ARCADE_CHARS = new Set<string>(['mario', 'pacman', 'invader', 'bomber', 'snake', 'frogger', 'diddy', 'pong', 'paddle', 'red', 'pig'])

function hashId(s: string, seed = 2166136261): number {
  let h = seed >>> 0
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i)
    h = Math.imul(h, 16777619) >>> 0
  }
  return h >>> 0
}

function pickFamily(charId: CharacterId): UltSfxFamily {
  if (VOID_DOMAIN_CHARS.has(charId)) return 'void_domain'
  if (SHRINE_CLEAVE_CHARS.has(charId)) return 'shrine_cleave'
  if (THUNDER_JUDGMENT_CHARS.has(charId)) return 'thunder_judgment'
  if (GEO_METEOR_CHARS.has(charId)) return 'geo_meteor'
  if (REVERSE_GLITCH_CHARS.has(charId)) return 'reverse_glitch'
  if (MARTIAL_KI_CHARS.has(charId)) return 'martial_ki'
  if (IDOL_CONCERT_CHARS.has(charId)) return 'idol_concert'
  if (MAGIC_DANMAKU_CHARS.has(charId)) return 'magic_danmaku'
  if (RETRO_ARCADE_CHARS.has(charId)) return 'retro_arcade'
  return 'cartoon_rush'
}

const CHORDS: readonly (readonly [number, number, number])[] = [
  [0, 4, 7],
  [0, 3, 7],
  [0, 5, 7],
  [0, 4, 11],
  [0, 7, 14],
  [0, 3, 10],
]

const FAMILY_ROOT_BASE: Record<UltSfxFamily, { minHz: number; spanHz: number; wave: OscillatorType }> = {
  void_domain: { minHz: 110, spanHz: 65, wave: 'sine' },
  shrine_cleave: { minHz: 165, spanHz: 120, wave: 'sawtooth' },
  thunder_judgment: { minHz: 220, spanHz: 140, wave: 'sawtooth' },
  geo_meteor: { minHz: 68, spanHz: 42, wave: 'triangle' },
  idol_concert: { minHz: 330, spanHz: 220, wave: 'triangle' },
  retro_arcade: { minHz: 262, spanHz: 200, wave: 'square' },
  reverse_glitch: { minHz: 290, spanHz: 180, wave: 'square' },
  martial_ki: { minHz: 145, spanHz: 95, wave: 'sawtooth' },
  magic_danmaku: { minHz: 370, spanHz: 230, wave: 'sine' },
  cartoon_rush: { minHz: 280, spanHz: 190, wave: 'triangle' },
}

const _sfxProfileCache = new Map<CharacterId, UltSfxProfile>()

/**
 * 解析 156 名角色各自的專屬大招音效音色參數（Zero-Allocation Cache）
 */
export function resolveCharUltSfxProfile(charId: CharacterId): UltSfxProfile {
  const cached = _sfxProfileCache.get(charId)
  if (cached) return cached

  const family = pickFamily(charId)
  const h1 = hashId(charId, 0x811c9dc5)
  const h2 = hashId(`${charId}:sfx`, 0x9e3779b9)
  const spec = FAMILY_ROOT_BASE[family]

  const rootFreqHz = Number((spec.minHz + (h1 % 1000) / 1000 * spec.spanHz).toFixed(2))
  const chordSemitones = CHORDS[h2 % CHORDS.length]
  const sweepRatio = Number((1.35 + ((h1 >>> 8) % 12) * 0.14).toFixed(2))
  const filterQ = Number((1.4 + ((h2 >>> 6) % 7) * 0.65).toFixed(2))
  const accentPitch = Number((1.15 + ((h1 >>> 15) % 9) * 0.12).toFixed(2))
  const signatureKey = `${charId}|${family}|${rootFreqHz}|${chordSemitones.join(',')}|${sweepRatio}|${filterQ}`

  const profile: UltSfxProfile = {
    charId,
    family,
    rootFreqHz,
    chordSemitones,
    sweepRatio,
    filterQ,
    accentPitch,
    waveform: spec.wave,
    signatureKey,
  }
  _sfxProfileCache.set(charId, profile)
  return profile
}

function semiFreq(baseHz: number, semis: number): number {
  return baseHz * Math.pow(2, semis / 12)
}

function scheduleTone(
  ctx: AudioContext,
  dest: AudioNode,
  startTime: number,
  freqStart: number,
  freqEnd: number,
  durSec: number,
  gainPeak: number,
  type: OscillatorType,
): void {
  const osc = ctx.createOscillator()
  const gain = ctx.createGain()
  osc.type = type
  osc.frequency.setValueAtTime(Math.max(24, freqStart), startTime)
  if (freqEnd !== freqStart) {
    osc.frequency.exponentialRampToValueAtTime(Math.max(24, freqEnd), startTime + Math.max(0.02, durSec))
  }
  gain.gain.setValueAtTime(0.0001, startTime)
  gain.gain.linearRampToValueAtTime(gainPeak, startTime + Math.min(0.025, durSec * 0.2))
  gain.gain.exponentialRampToValueAtTime(0.0001, startTime + durSec)
  osc.connect(gain)
  gain.connect(dest)
  osc.start(startTime)
  osc.stop(startTime + durSec + 0.02)
}

function scheduleNoise(
  ctx: AudioContext,
  dest: AudioNode,
  buf: AudioBuffer | null,
  startTime: number,
  durSec: number,
  freqFrom: number,
  freqTo: number,
  q: number,
  gainPeak: number,
): void {
  if (!buf) return
  const src = ctx.createBufferSource()
  src.buffer = buf
  const filter = ctx.createBiquadFilter()
  filter.type = 'bandpass'
  filter.frequency.setValueAtTime(Math.max(80, freqFrom), startTime)
  filter.frequency.exponentialRampToValueAtTime(Math.max(80, freqTo), startTime + durSec)
  filter.Q.value = q
  const gain = ctx.createGain()
  gain.gain.setValueAtTime(gainPeak, startTime)
  gain.gain.exponentialRampToValueAtTime(0.0001, startTime + durSec)
  src.connect(filter)
  filter.connect(gain)
  gain.connect(dest)
  src.start(startTime)
  src.stop(startTime + durSec + 0.02)
}

/**
 * 播放指定角色的專屬大招 Web Audio 合成音效（start 啟動宣言 / hit 連段斬擊 / finisher 終結爆散）
 */
export function playCharUltSfx(
  charId: CharacterId,
  phase: 'start' | 'hit' | 'finisher' = 'start',
): void {
  const out = getSharedAudioOutput()
  if (!out) return
  try {
    const { ctx, dest, noiseBuf, duckBgm } = out
    const prof = resolveCharUltSfxProfile(charId)
    const now = ctx.currentTime
    const r = prof.rootFreqHz

    duckBgm(phase === 'finisher' ? 850 : phase === 'start' ? 750 : 250)

    if (phase === 'start') {
      switch (prof.family) {
        case 'void_domain':
          // 無限空處／虛無靜域：極低頻共鳴下沉 ＋ 水晶高音閃爍泛音
          scheduleTone(ctx, dest, now, r * 0.55, r * 0.28, 0.72, 0.34, 'sine')
          prof.chordSemitones.forEach((s, i) => {
            const f = semiFreq(r * 4, s)
            scheduleTone(ctx, dest, now + i * 0.045, f, f * 1.03, 0.48, 0.14, 'sine')
          })
          scheduleNoise(ctx, dest, noiseBuf, now, 0.55, 2200, 520, prof.filterQ, 0.14)
          break
        case 'shrine_cleave':
          // 居合刀光／伏魔御廚子：鋼刃抽刀高頻金屬嘯鳴 ＋ 低沉拔刀斬
          scheduleNoise(ctx, dest, noiseBuf, now, 0.38, 1200, 6200, prof.filterQ + 1.5, 0.24)
          scheduleTone(ctx, dest, now, r * 2.2, r * 4.8 * prof.accentPitch, 0.24, 0.18, 'sawtooth')
          scheduleTone(ctx, dest, now + 0.06, semiFreq(r * 3, prof.chordSemitones[1]), semiFreq(r * 3, prof.chordSemitones[2]) * 1.2, 0.32, 0.14, 'triangle')
          break
        case 'thunder_judgment':
          // 雷電將軍／正義雷擊：銳利落雷爆鳴 ＋ 高壓電弧震盪
          scheduleNoise(ctx, dest, noiseBuf, now, 0.42, 4800, 320, 1.2, 0.28)
          scheduleTone(ctx, dest, now, r * 3.5, r * 0.45, 0.45, 0.28, 'sawtooth')
          scheduleTone(ctx, dest, now + 0.03, r * 1.5, r * 3.2, 0.28, 0.16, 'square')
          break
        case 'geo_meteor':
          // 天動萬象／巨型重墜：地震共鳴深層低音＋岩石轟鳴
          scheduleTone(ctx, dest, now, r * 1.3, 32, 0.85, 0.42, 'sine')
          scheduleTone(ctx, dest, now + 0.02, r * 2.0, r * 0.8, 0.58, 0.2, 'triangle')
          scheduleNoise(ctx, dest, noiseBuf, now, 0.72, 180, 950, 0.9, 0.26)
          break
        case 'idol_concert':
          // 偶像舞台／樂團合奏：明亮和弦快速琶音 ＋ 聚光燈閃爍音
          prof.chordSemitones.forEach((s, i) => {
            const f = semiFreq(r, s)
            scheduleTone(ctx, dest, now + i * 0.055, f, f * 1.01, 0.36, 0.18, 'triangle')
            scheduleTone(ctx, dest, now + i * 0.055 + 0.02, f * 2, f * 2, 0.28, 0.1, 'sine')
          })
          break
        case 'retro_arcade':
          // 懷舊 8-bit 電玩：方波連階上升破關號角
          prof.chordSemitones.forEach((s, i) => {
            const f = semiFreq(r, s)
            scheduleTone(ctx, dest, now + i * 0.06, f, f, 0.16, 0.16, 'square')
          })
          scheduleTone(ctx, dest, now + 0.2, semiFreq(r * 2, prof.chordSemitones[2]), semiFreq(r * 2, prof.chordSemitones[2]), 0.35, 0.16, 'square')
          break
        case 'reverse_glitch':
          // 天地逆轉／異常干擾：反向俯衝滑音 ＋ 數位錯位階梯音
          scheduleTone(ctx, dest, now, r * 3.2, r * 0.55, 0.38, 0.2, 'square')
          scheduleTone(ctx, dest, now + 0.12, r * 0.6, r * 2.9 * prof.accentPitch, 0.34, 0.18, 'sawtooth')
          scheduleNoise(ctx, dest, noiseBuf, now, 0.35, 3600, 900, 3.2, 0.18)
          break
        case 'martial_ki':
          // 氣功爆衝／超音速體術：聚氣渦輪掃頻 ＋ 重拳氣爆
          scheduleTone(ctx, dest, now, r * 0.7, r * 2.4 * prof.sweepRatio, 0.42, 0.25, 'sawtooth')
          scheduleTone(ctx, dest, now + 0.04, r, 46, 0.45, 0.32, 'sine')
          scheduleNoise(ctx, dest, noiseBuf, now + 0.02, 0.36, 550, 3200, 1.4, 0.22)
          break
        case 'magic_danmaku':
          // 符卡展開／魔法詠唱：清亮鐘鈴泛音雙重共振
          prof.chordSemitones.forEach((s, i) => {
            const f = semiFreq(r, s)
            scheduleTone(ctx, dest, now + i * 0.04, f, f * 1.12, 0.48, 0.16, 'sine')
            scheduleTone(ctx, dest, now + i * 0.04, f * 1.5, f * 1.52, 0.42, 0.09, 'triangle')
          })
          break
        case 'cartoon_rush':
        default:
          // 吉祥物高速突擊：彈性雙滑音哨響 ＋ 輕快連擊起手
          scheduleTone(ctx, dest, now, r * 0.75, r * 2.3 * prof.accentPitch, 0.24, 0.2, 'triangle')
          scheduleTone(ctx, dest, now + 0.14, r * 1.5, r * 2.9, 0.28, 0.18, 'sine')
          scheduleNoise(ctx, dest, noiseBuf, now, 0.25, 900, 4200, 1.6, 0.14)
          break
      }
      return
    }

    if (phase === 'hit') {
      const pitchShift = 0.92 + Math.random() * 0.18
      scheduleTone(ctx, dest, now, r * 1.8 * pitchShift, r * 0.65, 0.12, 0.22, prof.waveform)
      scheduleNoise(ctx, dest, noiseBuf, now, 0.11, 1400 * pitchShift, 4800, prof.filterQ, 0.18)
      return
    }

    // phase === 'finisher'
    scheduleTone(ctx, dest, now, r * 0.95, 30, 0.62, 0.42, 'sine')
    scheduleTone(ctx, dest, now, r * 2.1, r * 0.5, 0.48, 0.24, prof.waveform)
    prof.chordSemitones.forEach((s, i) => {
      const f = semiFreq(r * 2, s)
      scheduleTone(ctx, dest, now + 0.03 + i * 0.025, f, f * 0.98, 0.45, 0.13, 'triangle')
    })
    scheduleNoise(ctx, dest, noiseBuf, now, 0.52, 3200, 260, 1.1, 0.28)
  } catch {
    /* 音訊尚未解鎖或裝置不支援時靜默忽略 */
  }
}
