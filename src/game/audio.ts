import { create } from 'zustand'
import { getActiveFighterIds, useGameStore } from './store'

/**
 * 音效：部分用「小森平」音效（public/sfx，出處見 CREDITS.md），其餘用 Web Audio 即時合成；音檔還沒載入或載入失敗時自動退回合成音。
 * 瀏覽器規定要有使用者操作後才能出聲，所以第一次按鍵 / 點擊 / 手把按鍵時才會啟動。
 */
interface AudioStore {
  muted: boolean
  bgmMuted: boolean
  volume: number // 音效音量
  bgmVolume: number // 音樂音量（和音效分開）
  setMuted(m: boolean): void
  setBgmMuted(m: boolean): void
  setVolume(v: number): void
  setBgmVolume(v: number): void
}
const KEY = 'smash.audio'
type Saved = { muted: boolean; bgmMuted: boolean; volume: number; bgmVolume: number }
const DEFAULTS: Saved = { muted: false, bgmMuted: false, volume: 0.6, bgmVolume: 0.7 }
const load = (): Saved => {
  try { return { ...DEFAULTS, ...JSON.parse(localStorage.getItem(KEY) ?? '{}') } } catch { return { ...DEFAULTS } }
}
const save = (s: Saved) => { try { localStorage.setItem(KEY, JSON.stringify(s)) } catch { /* ignore */ } }
const snap = (g: () => AudioStore, o: Partial<Saved> = {}): Saved => ({ muted: g().muted, bgmMuted: g().bgmMuted, volume: g().volume, bgmVolume: g().bgmVolume, ...o })

export const useAudioStore = create<AudioStore>((set, get) => ({
  ...load(),
  setMuted: (muted) => { set({ muted }); save(snap(get, { muted })); applyVolume() },
  setBgmMuted: (bgmMuted) => { set({ bgmMuted }); save(snap(get, { bgmMuted })) },
  setVolume: (volume) => { set({ volume }); save(snap(get, { volume })); applyVolume() },
  setBgmVolume: (bgmVolume) => { set({ bgmVolume }); save(snap(get, { bgmVolume })) },
}))

let ctx: AudioContext | null = null
let master: GainNode | null = null
let noiseBuf: AudioBuffer | null = null

function applyVolume() {
  if (!master) return
  const { muted, volume } = useAudioStore.getState()
  master.gain.value = muted ? 0 : volume * volume // 感知上較線性
}

function ensure(): AudioContext | null {
  if (typeof window === 'undefined' || !('AudioContext' in window || 'webkitAudioContext' in window)) return null
  if (!ctx) {
    try {
      const AC = (window as any).AudioContext || (window as any).webkitAudioContext
      ctx = new AC() as AudioContext
      master = ctx.createGain()
      const comp = ctx.createDynamicsCompressor() // 避免多音同時爆音
      master.connect(comp); comp.connect(ctx.destination)
      noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate)
      const d = noiseBuf.getChannelData(0)
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1
      applyVolume()
    } catch { return null }
  }
  if (ctx.state === 'suspended') void ctx.resume()
  return ctx
}

if (typeof window !== 'undefined') {
  const unlock = () => { ensure() }
  window.addEventListener('keydown', unlock)
  window.addEventListener('pointerdown', unlock)
  window.addEventListener('gamepadconnected', unlock)
  window.addEventListener('keydown', (e) => {
    const t = (e.target as HTMLElement | null) ?? (document.activeElement as HTMLElement | null)
    const tag = t?.tagName
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || t?.isContentEditable) return
    if (e.code === 'KeyM' && !e.repeat) { const s = useAudioStore.getState(); s.setMuted(!s.muted) }
    if (e.code === 'KeyB' && !e.repeat) { const s = useAudioStore.getState(); s.setBgmMuted(!s.bgmMuted) }
  })
}

// ---------------------------------------------------------------- 合成積木
function tone(freq: number, dur: number, o: { type?: OscillatorType; gain?: number; to?: number; delay?: number; attack?: number } = {}) {
  const c = ensure(); if (!c || !master) return
  const t = c.currentTime + (o.delay ?? 0)
  const osc = c.createOscillator(); const g = c.createGain()
  osc.type = o.type ?? 'sine'
  osc.frequency.setValueAtTime(freq, t)
  if (o.to) osc.frequency.exponentialRampToValueAtTime(Math.max(20, o.to), t + dur)
  const peak = o.gain ?? 0.3
  g.gain.setValueAtTime(0.0001, t)
  g.gain.exponentialRampToValueAtTime(peak, t + (o.attack ?? 0.004))
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur)
  osc.connect(g); g.connect(master)
  osc.start(t); osc.stop(t + dur + 0.02)
}
function noise(dur: number, o: { type?: BiquadFilterType; from?: number; to?: number; gain?: number; delay?: number; q?: number } = {}) {
  const c = ensure(); if (!c || !master || !noiseBuf) return
  const t = c.currentTime + (o.delay ?? 0)
  const src = c.createBufferSource(); src.buffer = noiseBuf; src.loop = true
  const f = c.createBiquadFilter(); f.type = o.type ?? 'lowpass'
  f.frequency.setValueAtTime(o.from ?? 1200, t)
  if (o.to) f.frequency.exponentialRampToValueAtTime(Math.max(30, o.to), t + dur)
  f.Q.value = o.q ?? 1
  const g = c.createGain()
  g.gain.setValueAtTime(0.0001, t)
  g.gain.exponentialRampToValueAtTime(o.gain ?? 0.3, t + 0.005)
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur)
  src.connect(f); f.connect(g); g.connect(master)
  src.start(t); src.stop(t + dur + 0.02)
}

// ---------------------------------------------------------------- 音檔（小森平 https://taira-komori.net/freesoundtw.html）
const SAMPLE_FILES = ['short_punch1', 'middle_punch1', 'heavy_punch1', 'knocking_out', 'swish1_1', 'oga_ElectricExplosion', 'oga_BlastImpact_02', 'oga_BlastImpact_03', 'jump01', 'select03', 'poka01', 'powerup01', 'starting_gong', 'button05', 'powerdown02', 'shoot1', 'poyo', 'oga_knife_slice'] as const
type SampleKey = (typeof SAMPLE_FILES)[number]
const samples: Partial<Record<SampleKey, AudioBuffer>> = {}
let samplesLoading = false
function loadSamples() {
  const c = ensure(); if (!c || samplesLoading) return
  samplesLoading = true
  const base = (import.meta as any).env?.BASE_URL ?? '/'
  for (const k of SAMPLE_FILES) {
    fetch(`${base}sfx/${k}.mp3`).then((r) => (r.ok ? r.arrayBuffer() : Promise.reject())).then((ab) => c.decodeAudioData(ab)).then((buf) => { samples[k] = buf }).catch(() => { /* 載入失敗就一直用合成音 */ })
  }
}
/** 播放音檔；還沒載入好回傳 false（呼叫端改用合成音） */
function play(k: SampleKey, o: { gain?: number; rate?: number; delay?: number } = {}): boolean {
  const c = ensure(); if (!c || !master) return false
  const buf = samples[k]; if (!buf) return false
  const src = c.createBufferSource(); src.buffer = buf
  src.playbackRate.value = o.rate ?? 1
  const g = c.createGain(); g.gain.value = o.gain ?? 1
  src.connect(g); g.connect(master)
  src.start(c.currentTime + (o.delay ?? 0))
  return true
}
if (typeof window !== 'undefined') {
  const kick = () => loadSamples()
  window.addEventListener('keydown', kick, { once: true })
  window.addEventListener('pointerdown', kick, { once: true })
  window.addEventListener('gamepadconnected', kick, { once: true })
}

// ---------------------------------------------------------------- 音效表
export type Sfx =
  | 'hit' | 'swing' | 'slash' | 'shoot' | 'boom' | 'jump' | 'land' | 'block' | 'perfect' | 'shieldBreak' | 'dodge'
  | 'ledge' | 'ko' | 'respawn' | 'warp' | 'zone' | 'charge' | 'ultStart' | 'ultReady' | 'ballHit' | 'ballBreak'
  | 'finalKo' | 'blackFlash' | 'bumper' | 'ballSpawn' | 'select' | 'ui' | 'hover' | 'start' | 'win' | 'pause'

const lastPlayed = new Map<string, number>()
const MIN_GAP: Partial<Record<Sfx, number>> = { hit: 40, swing: 50, slash: 50, shoot: 40, boom: 60, blackFlash: 120, jump: 60, land: 80, charge: 100, zone: 200 }

/** p：0~1 強度（依招式 / 擊飛速度），部分音效用來控制音量或音高 */
let lastAnySfx = -1e9
export function sfx(name: Sfx, p = 0.5) {
  const now = performance.now()
  lastAnySfx = now
  if (now - (lastPlayed.get(name) ?? -1e9) < (MIN_GAP[name] ?? 0)) return
  lastPlayed.set(name, now)
  if (useAudioStore.getState().muted) return
  const r = 0.94 + Math.random() * 0.12 // 隨機微調音高，避免聽膩
  switch (name) {
    case 'hit': {
      // 拳擊聲：①瞬間「啪」的破音 ②中頻拍擊（皮肉聲）③低頻悶響（身體重量）④強擊再加低頻衝擊波
      const s = Math.min(1, Math.max(0.15, p))
      if (play(s < 0.4 ? 'short_punch1' : s < 0.75 ? 'middle_punch1' : 'heavy_punch1', { gain: (s < 0.4 ? 0.35 : s < 0.75 ? 0.25 : 0.38) * (0.85 + s * 0.3), rate: r })) {
        if (s > 0.85) play('knocking_out', { gain: 0.2, rate: r }) // 超強擊再疊一層重擊
        break
      }
      noise(0.02, { type: 'highpass', from: 4500, gain: 0.35 + s * 0.25 })
      noise(0.05 + s * 0.05, { type: 'bandpass', from: 1500 * r, to: 500, gain: 0.3 + s * 0.3, q: 0.9 })
      tone(210 * r - s * 60, 0.07 + s * 0.08, { type: 'sine', gain: 0.5 + s * 0.3, to: 55, attack: 0.002 })
      tone(120 * r, 0.05, { type: 'square', gain: 0.12 + s * 0.1, to: 60, attack: 0.001 })
      if (s > 0.5) {
        noise(0.18, { type: 'lowpass', from: 900, to: 90, gain: 0.35, delay: 0.01 })
        tone(75, 0.28, { type: 'sine', gain: 0.55, to: 32, delay: 0.01 })
      }
      if (s > 0.8) { tone(1800 * r, 0.06, { type: 'triangle', gain: 0.12, to: 900, delay: 0.015 }) } // 爆擊的金屬感
      break
    }
    case 'swing': if (play('swish1_1', { gain: 0.45 + p * 0.2, rate: r })) break; noise(0.12 + p * 0.1, { type: 'bandpass', from: 500 + p * 300, to: 2200 + p * 1200, gain: 0.1 + p * 0.12, q: 0.8 }); break
    case 'slash': if (play('oga_knife_slice', { gain: 0.45 + p * 0.15, rate: r })) break; noise(0.12 + p * 0.1, { type: 'bandpass', from: 700 + p * 300, to: 3000, gain: 0.12 + p * 0.12, q: 0.8 }); break
    case 'shoot': if (play('shoot1', { gain: 0.4, rate: r })) break; tone(900 * r, 0.14, { type: 'sawtooth', gain: 0.12, to: 220 }); noise(0.05, { type: 'highpass', from: 3000, gain: 0.08 }); break
    case 'boom': {
      if (play(Math.random() < 0.5 ? 'oga_BlastImpact_02' : 'oga_BlastImpact_03', { gain: 1.4, rate: r })) break
      // 爆炸：①裂響 ②低頻下沉重擊 ③火球轟鳴（低通雜訊緩降）④延遲的餘波與碎片劈啪聲
      noise(0.03, { type: 'highpass', from: 3000, gain: 0.5 })
      tone(140 * r, 0.7, { type: 'sine', gain: 0.75, to: 24, attack: 0.003 })
      tone(70, 0.9, { type: 'triangle', gain: 0.35, to: 28, attack: 0.004 })
      noise(0.9, { type: 'lowpass', from: 4000, to: 70, gain: 0.6, q: 0.7 })
      noise(0.5, { type: 'bandpass', from: 900, to: 200, gain: 0.3, delay: 0.04, q: 0.6 })
      noise(1.2, { type: 'lowpass', from: 350, to: 50, gain: 0.3, delay: 0.12 })
      for (let i = 0; i < 4; i++) noise(0.03, { type: 'highpass', from: 2500 + Math.random() * 2500, gain: 0.12, delay: 0.15 + i * 0.09 + Math.random() * 0.05 })
      break
    }
    case 'jump': if (play('jump01', { gain: 0.26, rate: p > 0.5 ? 1.12 : 0.95 })) break; tone((p > 0.5 ? 520 : 380) * r, 0.14, { type: 'square', gain: 0.1, to: (p > 0.5 ? 900 : 700) }); break
    case 'land': noise(0.07, { type: 'lowpass', from: 500, to: 120, gain: 0.18 }); break
    case 'block': if (play('button05', { gain: 0.9, rate: r })) break; tone(1200 * r, 0.1, { type: 'triangle', gain: 0.2, to: 700 }); noise(0.05, { type: 'highpass', from: 4000, gain: 0.12 }); break
    case 'perfect': tone(1568, 0.25, { type: 'sine', gain: 0.25 }); tone(2093, 0.3, { type: 'sine', gain: 0.2, delay: 0.05 }); break
    case 'shieldBreak': if (play('powerdown02', { gain: 0.55 })) break; noise(0.4, { type: 'bandpass', from: 3000, to: 500, gain: 0.35 }); tone(400, 0.4, { type: 'sawtooth', gain: 0.2, to: 80 }); break
    case 'dodge': noise(0.18, { type: 'bandpass', from: 800, to: 3000, gain: 0.12, q: 1.2 }); break
    case 'ledge': tone(700, 0.05, { type: 'square', gain: 0.12 }); tone(1100, 0.07, { type: 'square', gain: 0.1, delay: 0.05 }); break
    case 'ko':
      if (play('oga_ElectricExplosion', { gain: 0.95 })) break
      noise(0.9, { type: 'lowpass', from: 2500, to: 80, gain: 0.5 })
      tone(220, 0.9, { type: 'sawtooth', gain: 0.25, to: 40 })
      tone(60, 0.9, { type: 'sine', gain: 0.5, to: 30 })
      break
    case 'finalKo': { // 最後一擊：電爆 + 上行七音琶音（彩虹）+ 低頻重擊 + 閃亮高音
      play('oga_ElectricExplosion', { gain: 0.9, rate: 0.8 })
      tone(55, 1.2, { type: 'sine', gain: 0.6, to: 28 })
      noise(1.0, { type: 'lowpass', from: 3000, to: 60, gain: 0.4 })
      ;[523, 587, 659, 784, 880, 1047, 1319].forEach((f, i) => tone(f, 0.5, { type: 'triangle', gain: 0.2, delay: 0.08 + i * 0.09, to: f * 1.01 }))
      tone(2093, 0.9, { type: 'sine', gain: 0.16, delay: 0.75 }); tone(2637, 0.9, { type: 'sine', gain: 0.12, delay: 0.8 })
      break
    }
    case 'blackFlash': { // 黑閃：瞬間「啪嘰」的黑紅電裂＋下墜的低頻衝擊＋電弧餘音（咒力撞擊的扭曲感）
      noise(0.03, { type: 'highpass', from: 6000, gain: 0.55 })
      noise(0.14, { type: 'bandpass', from: 5200, to: 700, gain: 0.4, q: 1.4, delay: 0.005 })
      tone(1900, 0.09, { type: 'sawtooth', gain: 0.2, to: 140, attack: 0.001 })
      tone(70, 0.5, { type: 'sine', gain: 0.75, to: 26, delay: 0.015 })
      noise(0.32, { type: 'lowpass', from: 1400, to: 70, gain: 0.45, delay: 0.02 })
      tone(310, 0.22, { type: 'square', gain: 0.1, to: 120, delay: 0.05 })
      tone(2600, 0.5, { type: 'sine', gain: 0.08, to: 2500, delay: 0.09 })
      break
    }
    case 'bumper': { // 彈跳床「嘟哎～」：低音往上一彈、再帶一點彈簧的餘顫
      tone(170 * r, 0.16, { type: 'sine', gain: 0.38, to: 560 * r, attack: 0.004 })
      tone(340 * r, 0.16, { type: 'triangle', gain: 0.16, to: 1120 * r, delay: 0.015 })
      tone(620 * r, 0.12, { type: 'sine', gain: 0.18, to: 430 * r, delay: 0.15 })
      tone(520 * r, 0.1, { type: 'sine', gain: 0.1, to: 640 * r, delay: 0.25 })
      break
    }
    case 'respawn': if (play('poyo', { gain: 0.33 })) break; tone(330, 0.12, { type: 'triangle', gain: 0.2 }); tone(495, 0.12, { type: 'triangle', gain: 0.2, delay: 0.1 }); tone(660, 0.2, { type: 'triangle', gain: 0.2, delay: 0.2 }); break
    case 'warp': tone(1400, 0.18, { type: 'sine', gain: 0.18, to: 200 }); noise(0.15, { type: 'highpass', from: 2500, gain: 0.1 }); break
    case 'zone': tone(180, 0.35, { type: 'sine', gain: 0.18, to: 360 }); break
    case 'charge': tone(220 + p * 700, 0.1, { type: 'sine', gain: 0.1 + p * 0.1 }); break
    case 'ultStart':
      tone(120, 0.7, { type: 'sawtooth', gain: 0.3, to: 480 }); tone(240, 0.7, { type: 'square', gain: 0.12, to: 960 })
      noise(0.7, { type: 'bandpass', from: 300, to: 3500, gain: 0.2 })
      break
    case 'ultReady': if (play('powerup01', { gain: 0.5 })) break; [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.22, { type: 'triangle', gain: 0.22, delay: i * 0.07 })); break
    case 'ballHit': if (play('poka01', { gain: 0.57, rate: r })) break; tone(1318 * r, 0.12, { type: 'triangle', gain: 0.22 }); tone(1760 * r, 0.14, { type: 'triangle', gain: 0.16, delay: 0.04 }); break
    case 'ballBreak':
      noise(0.5, { type: 'lowpass', from: 3500, to: 200, gain: 0.4 })
        ;[392, 523, 659, 784, 1047].forEach((f, i) => tone(f, 0.3, { type: 'square', gain: 0.14, delay: i * 0.06 }))
      break
    case 'ballSpawn': tone(880, 0.25, { type: 'sine', gain: 0.18, to: 1760 }); break
    case 'select': // 角色確定：短促的「叮噔」＋一點重擊感
      if (play('select03', { gain: 0.8 })) break
      noise(0.02, { type: 'highpass', from: 4000, gain: 0.2 })
      tone(130, 0.12, { type: 'sine', gain: 0.4, to: 60 })
      tone(784, 0.1, { type: 'square', gain: 0.14 }); tone(1175, 0.22, { type: 'triangle', gain: 0.22, delay: 0.07 }); tone(1568, 0.3, { type: 'sine', gain: 0.14, delay: 0.07 })
      break
    case 'hover': tone(1040, 0.035, { type: 'triangle', gain: 0.045 }); break
    case 'ui': if (play('poka01', { gain: 0.4 })) break; tone(660, 0.06, { type: 'square', gain: 0.1 }); break
    case 'pause': tone(440, 0.07, { type: 'triangle', gain: 0.15 }); tone(330, 0.1, { type: 'triangle', gain: 0.12, delay: 0.06 }); break
    case 'start': if (play('starting_gong', { gain: 1.2 })) break; [392, 523, 784].forEach((f, i) => tone(f, 0.18, { type: 'square', gain: 0.13, delay: i * 0.09 })); break
    case 'win': [523, 659, 784, 1047, 784, 1047, 1319].forEach((f, i) => tone(f, 0.25, { type: 'triangle', gain: 0.22, delay: i * 0.12 })); break
  }
}

// 流程音效：開始 / 結束 / 暫停
useGameStore.subscribe((s, prev) => {
  if (s.phase !== prev.phase) {
    if (s.phase === 'playing') sfx('start')
    else if (s.phase === 'ended') sfx('win')
  }
  if (s.paused !== prev.paused) sfx('pause')
})

// ---------------------------------------------------------------- 程序化背景音樂（Web Audio 即時合成 BGM）
const MENU_BASS = [110, 87.31, 130.81, 98] // A2, F2, C3, G2
const MENU_ARP = [220, 261.63, 329.63, 392, 329.63, 261.63, 246.94, 196]
const BATTLE_BASS = [82.41, 65.41, 73.42, 61.74] // E2, C2, D2, B1
const BATTLE_MELODY = [
  329.63, 0, 392, 440, 493.88, 0, 392, 329.63,
  293.66, 329.63, 392, 0, 440, 392, 329.63, 246.94,
]

// ---- 魔王魂 BGM 檔（public/bgm，出處見 CREDITS.md）：選單一首、戰鬥每場隨機一首、結算一首
const BGM_BASE = ((import.meta as any).env?.BASE_URL ?? '/') + 'bgm/'
const BGM_GAIN = 0.4 // 檔案平均音量約 -11 dB，比音效大很多，整體壓低（再乘上主音量）
const BGM_MENU = 'bgm_8bit16'
const BGM_BATTLE = [
  'bgm_fantasy12', 'bgm_fantasy15', 'bgm_fantasy03', 'bgm_fantasy04',
  'bgm_fantasy11', 'bgm_8bit25', 'bgm_8bit05', 'bgm_8bit07',
  'bgm_8bit09', 'bgm_8bit10', 'bgm_8bit18', 'bgm_orchestra11',
  'bgm_orchestra12', 'bgm_cyber10', 'bgm_cyber39', 'bgm_neorock01',
  'bgm_neorock03', 'bgm_neorock04', 'bgm_neorock13', 'bgm_neorock19',
  'bgm_neorock20', 'bgm_neorock33', 'bgm_neorock36', 'bgm_neorock38',
  'bgm_neorock40', 'bgm_neorock49', 'bgm_neorock54', 'bgm_neorock68',
  'bgm_neorock71b', 'bgm_neorock75', 'bgm_neorock76', 'bgm_neorock78',
  'bgm_neorock79', 'bgm_neorock80', 'bgm_neorock83', 'bgm_ethnic33',
]
const BGM_RESULT = 'bgm_neorock17'
let bgmEl: HTMLAudioElement | null = null
let bgmName = ''
let bgmFail = false // 音檔載入失敗 → 退回原本的合成 BGM
let battlePick = ''
let bgmFade = 0
function bgmTarget(phase: string): string | null {
  if (phase === 'menu') return BGM_MENU
  if (phase === 'ended') return BGM_RESULT
  if (phase === 'playing') return battlePick || BGM_BATTLE[0]
  return null
}
function stepFileBgm() {
  const { muted, bgmMuted, bgmVolume: volume } = useAudioStore.getState()
  const gs = useGameStore.getState()
  if (gs.phase !== 'playing') battlePick = '' // 下一場重新抽
  else if (!battlePick) battlePick = BGM_BATTLE[Math.floor(Math.random() * BGM_BATTLE.length)]
  const want = muted || bgmMuted ? null : bgmTarget(gs.phase)
  if (!want) { if (bgmEl && !bgmEl.paused) bgmEl.pause(); return }
  if (!bgmEl) {
    bgmEl = new Audio(); bgmEl.loop = true; bgmEl.preload = 'auto'
    bgmEl.addEventListener('error', () => { bgmFail = true })
  }
  if (bgmName !== want) { // 換曲：先淡出再換
    bgmFade = Math.max(0, bgmFade - 0.25)
    if (bgmFade <= 0.01) { bgmName = want; bgmEl.src = `${BGM_BASE}${want}.ogg`; bgmEl.currentTime = 0 }
  } else bgmFade = Math.min(1, bgmFade + 0.1)
  const duck = gs.paused ? 0.35 : 1 // 暫停時變小聲
  bgmEl.volume = Math.max(0, Math.min(1, Math.pow(volume, 1.5) * BGM_GAIN * bgmFade * duck))
  if (bgmName === want && bgmEl.paused) void bgmEl.play().catch(() => { /* 還沒有使用者操作，等下次 */ })
}

let bgmStep = 0
if (typeof window !== 'undefined') {
  setInterval(() => {
    if (!bgmFail) { try { stepFileBgm() } catch { bgmFail = true } return }
    if (!ctx || ctx.state !== 'running') return
    const { muted, bgmMuted } = useAudioStore.getState()
    if (muted || bgmMuted) return
    const gs = useGameStore.getState()
    if (gs.paused || gs.phase === 'ended') return

    const step = bgmStep++
    if (gs.phase === 'menu') {
      if (step % 2 !== 0) return
      const s = Math.floor(step / 2)
      const root = MENU_BASS[Math.floor(s / 8) % MENU_BASS.length]
      if (s % 4 === 0) tone(root, 0.45, { type: 'triangle', gain: 0.13, attack: 0.02 })
      const arp = MENU_ARP[s % MENU_ARP.length]
      tone(arp, 0.2, { type: 'sine', gain: 0.09, attack: 0.01 })
    } else if (gs.phase === 'playing') {
      const bar = Math.floor(step / 16) % BATTLE_BASS.length
      const root = BATTLE_BASS[bar]
      const bassNote = step % 2 === 0 ? root : root * 2
      tone(bassNote, 0.11, { type: 'triangle', gain: 0.15, attack: 0.005 })

      const mel = BATTLE_MELODY[step % BATTLE_MELODY.length]
      if (mel > 0) {
        tone(mel, 0.14, { type: 'triangle', gain: 0.12, attack: 0.006 })
        const climax = getActiveFighterIds().some((id) => gs.fighters[id]?.ultReady || gs.fighters[id]?.stocks === 1)
        if (climax) tone(mel * 2, 0.12, { type: 'sine', gain: 0.075, attack: 0.006 })
      }
      if (step % 4 === 2) {
        noise(0.03, { type: 'highpass', from: 6000, gain: 0.05 })
      }
    }
  }, 135)
}

/** 全域按鈕音效：任何 <button>／role=button 被點擊都會有聲音；該按鈕自己已經播過音效（約 80ms 內）就不重複播 */
let clickSoundsOn = false
export function installClickSounds() {
  if (clickSoundsOn || typeof document === 'undefined') return
  clickSoundsOn = true
  document.addEventListener('click', (e) => {
    const t = e.target as HTMLElement | null
    const b = t?.closest?.('button, [role="button"], a[href], summary')
    if (!b || (b as HTMLButtonElement).disabled || b.hasAttribute('data-nosound')) return
    if (performance.now() - lastAnySfx < 80) return
    sfx('ui')
  })
  // 滑過按鈕的輕微提示音
  let lastHover: Element | null = null
  document.addEventListener('pointerover', (e) => {
    if ((e as PointerEvent).pointerType === 'touch') return
    const b = (e.target as HTMLElement | null)?.closest?.('button, [role="button"]')
    if (!b || b === lastHover || (b as HTMLButtonElement).disabled || b.hasAttribute('data-nosound')) return
    lastHover = b
    if (performance.now() - lastAnySfx < 60) return
    sfx('hover')
  })
  document.addEventListener('pointerout', (e) => { if (lastHover && !lastHover.contains(e.relatedTarget as Node)) lastHover = null })
}
