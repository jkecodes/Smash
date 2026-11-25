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
const DEFAULTS: Saved = { muted: false, bgmMuted: false, volume: 0.35, bgmVolume: 0.35 }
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
let bus1: GainNode | null = null // Bus 1 (最高優先級): 紅閃特寫、隕石扣殺、Blast KO 出局、破盾、完美防禦
let bus2: GainNode | null = null // Bus 2 (中級): 招式命中、抓技、投擲、道具爆炸
let bus3: GainNode | null = null // Bus 3 (背景操作級): 跳躍、落地、揮空風切聲、閃避、UI 選單音
let noiseBuf: AudioBuffer | null = null
let hardClipCurve: Float32Array | null = null
let currentBus: 1 | 2 | 3 = 2
let currentPan = 0

function makeHardClipCurve(amount = 40): Float32Array {
  if (hardClipCurve) return hardClipCurve
  const n = 44100
  const curve = new Float32Array(n)
  for (let i = 0; i < n; i++) {
    const x = (i * 2) / n - 1
    curve[i] = Math.tanh(x * amount)
  }
  hardClipCurve = curve
  return curve
}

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
      bus1 = ctx.createGain()
      bus2 = ctx.createGain()
      bus3 = ctx.createGain()
      // 全域防破音硬體限制器 (Master Limiter: threshold -6 dB, knee 12, ratio 12, attack 0.003s, release 0.15s)
      const comp = ctx.createDynamicsCompressor()
      comp.threshold.value = -6
      comp.knee.value = 12
      comp.ratio.value = 12
      comp.attack.value = 0.003
      comp.release.value = 0.15
      bus1.connect(master)
      bus2.connect(master)
      bus3.connect(master)
      master.connect(comp)
      comp.connect(ctx.destination)
      noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate)
      const d = noiseBuf.getChannelData(0)
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1
      applyVolume()
    } catch { return null }
  }
  if (ctx.state !== 'running') void ctx.resume().catch(() => { /* 還沒有使用者操作，下次手勢再試 */ }) // iOS 會進入 'interrupted'，不只 'suspended'
  return ctx
}

/** 取得目前音效對應的 Bus 與 2.5D X 軸左右聲道定位節點（限制在 ±0.65 保持自然聽感） */
function routeDest(c: AudioContext): AudioNode {
  const targetBus = (currentBus === 1 ? bus1 : currentBus === 3 ? bus3 : bus2) ?? master!
  if (Math.abs(currentPan) > 0.01 && typeof c.createStereoPanner === 'function') {
    const panner = c.createStereoPanner()
    panner.pan.value = Math.max(-0.65, Math.min(0.65, currentPan))
    panner.connect(targetBus)
    return panner
  }
  return targetBus
}

/** 當 Bus 1 高優先級音效觸發時，自動將 Bus 2、Bus 3 瞬間壓低 45%～55% 持續 durSec 秒 */
function triggerBus1Sidechain(durSec = 0.28) {
  const c = ensure()
  if (!c || !bus2 || !bus3) return
  const now = c.currentTime
  bus2.gain.cancelScheduledValues(now)
  bus2.gain.setValueAtTime(bus2.gain.value, now)
  bus2.gain.linearRampToValueAtTime(0.52, now + 0.015)
  bus2.gain.setValueAtTime(0.52, now + durSec * 0.7)
  bus2.gain.linearRampToValueAtTime(1.0, now + durSec)

  bus3.gain.cancelScheduledValues(now)
  bus3.gain.setValueAtTime(bus3.gain.value, now)
  bus3.gain.linearRampToValueAtTime(0.38, now + 0.015)
  bus3.gain.setValueAtTime(0.38, now + durSec * 0.75)
  bus3.gain.linearRampToValueAtTime(1.0, now + durSec + 0.05)
}

if (typeof window !== 'undefined') {
  const unlock = () => { ensure() }
  window.addEventListener('keydown', unlock)
  window.addEventListener('pointerdown', unlock)
  window.addEventListener('gamepadconnected', unlock)
  // 音效走 Web Audio，音樂走 <audio>：音樂關掉時就沒有 <audio> 的播放來「順便喚醒」，所以多掛幾種手勢，並在回到分頁時再喚醒一次
  for (const ev of ['pointerup', 'touchend', 'click', 'keyup']) window.addEventListener(ev, unlock, { passive: true })
  document.addEventListener('visibilitychange', () => { if (!document.hidden && ctx && ctx.state !== 'running') void ctx.resume().catch(() => { }) })
  window.addEventListener('keydown', (e) => {
    const t = (e.target as HTMLElement | null) ?? (document.activeElement as HTMLElement | null)
    const tag = t?.tagName
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || t?.isContentEditable) return
    if (e.code === 'KeyM' && !e.repeat) { // M：全部靜音／全部解除（音效＋音樂一起；解除時音量若為 0 就回到預設）
      const s = useAudioStore.getState()
      if (s.muted || s.bgmMuted || s.volume <= 0 || s.bgmVolume <= 0) {
        s.setMuted(false); s.setBgmMuted(false)
        if (s.volume <= 0) s.setVolume(DEFAULTS.volume)
        if (s.bgmVolume <= 0) s.setBgmVolume(DEFAULTS.bgmVolume)
      } else { s.setMuted(true); s.setBgmMuted(true) }
    }
    if (e.code === 'KeyB' && !e.repeat) { const s = useAudioStore.getState(); s.setBgmMuted(!s.bgmMuted) }
    if (e.code === 'KeyF' && !e.repeat && !e.ctrlKey && !e.metaKey && !e.altKey) { // F：進入／退出全螢幕
      if (document.fullscreenElement) void document.exitFullscreen?.().catch(() => { })
      else void document.documentElement.requestFullscreen?.().catch(() => { })
    }
  })
}

// ---------------------------------------------------------------- 合成積木
function tone(freq: number, dur: number, o: { type?: OscillatorType; gain?: number; to?: number; delay?: number; attack?: number } = {}) {
  const c = ensure(); if (!c || !master) return
  const dest = routeDest(c)
  const t = c.currentTime + (o.delay ?? 0)
  const osc = c.createOscillator(); const g = c.createGain()
  osc.type = o.type ?? 'sine'
  osc.frequency.setValueAtTime(freq, t)
  if (o.to) osc.frequency.exponentialRampToValueAtTime(Math.max(20, o.to), t + dur)
  const peak = o.gain ?? 0.3
  g.gain.setValueAtTime(0.0001, t)
  g.gain.exponentialRampToValueAtTime(peak, t + (o.attack ?? 0.004))
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur)
  osc.connect(g); g.connect(dest)
  osc.start(t); osc.stop(t + dur + 0.02)
}
function noise(dur: number, o: { type?: BiquadFilterType; from?: number; to?: number; gain?: number; delay?: number; q?: number; hardClip?: number; fadeIn?: number } = {}) {
  const c = ensure(); if (!c || !master || !noiseBuf) return
  const dest = routeDest(c)
  const t = c.currentTime + (o.delay ?? 0)
  const src = c.createBufferSource(); src.buffer = noiseBuf; src.loop = true
  const f = c.createBiquadFilter(); f.type = o.type ?? 'lowpass'
  f.frequency.setValueAtTime(o.from ?? 1200, t)
  if (o.to) f.frequency.exponentialRampToValueAtTime(Math.max(30, o.to), t + dur)
  f.Q.value = o.q ?? 1
  const g = c.createGain()
  g.gain.setValueAtTime(0.0001, t)
  g.gain.exponentialRampToValueAtTime(o.gain ?? 0.3, t + (o.fadeIn ?? 0.005))
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur)
  src.connect(f)
  if (o.hardClip) {
    const shaper = c.createWaveShaper()
    shaper.curve = makeHardClipCurve(o.hardClip)
    f.connect(shaper)
    shaper.connect(g)
  } else {
    f.connect(g)
  }
  g.connect(dest)
  src.start(t); src.stop(t + dur + 0.02)
}
/** 調頻合成（FM Synthesis）：用於 Meteor Smash 標誌性的非整數倍鐵砧金屬共鳴（1 : 1.474） */
function fmTone(carrierFreq: number, modFreq: number, modDepth: number, dur: number, o: { carrierType?: OscillatorType; modType?: OscillatorType; gain?: number; delay?: number } = {}) {
  const c = ensure(); if (!c || !master) return
  const dest = routeDest(c)
  const t = c.currentTime + (o.delay ?? 0)
  const carrier = c.createOscillator()
  const mod = c.createOscillator()
  const modGain = c.createGain()
  const outGain = c.createGain()
  carrier.type = o.carrierType ?? 'triangle'
  carrier.frequency.setValueAtTime(carrierFreq, t)
  mod.type = o.modType ?? 'sine'
  mod.frequency.setValueAtTime(modFreq, t)
  modGain.gain.setValueAtTime(modDepth, t)
  modGain.gain.exponentialRampToValueAtTime(8, t + dur * 0.85)
  outGain.gain.setValueAtTime(o.gain ?? 0.55, t)
  outGain.gain.exponentialRampToValueAtTime(0.0001, t + dur)
  mod.connect(modGain)
  modGain.connect(carrier.frequency)
  carrier.connect(outGain)
  outGain.connect(dest)
  mod.start(t); carrier.start(t)
  mod.stop(t + dur + 0.02); carrier.stop(t + dur + 0.02)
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
  const dest = routeDest(c)
  const src = c.createBufferSource(); src.buffer = buf
  src.playbackRate.value = o.rate ?? 1
  const g = c.createGain(); g.gain.value = o.gain ?? 1
  src.connect(g); g.connect(dest)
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
  | 'hit' | 'swing' | 'slash' | 'shoot' | 'boom' | 'jump' | 'land' | 'block' | 'perfect' | 'shieldBreak' | 'dodge' | 'tech' | 'clank'
  | 'grab' | 'throw' | 'killZoom' | 'heavyZoom' | 'meteor'
  | 'ledge' | 'ko' | 'respawn' | 'warp' | 'zone' | 'charge' | 'ultStart' | 'ultReady' | 'ballHit' | 'ballBreak' | 'ballDrop' | 'ultExpireWarn'
  | 'finalKo' | 'blackFlash' | 'bumper' | 'ballSpawn' | 'select' | 'ui' | 'hover' | 'start' | 'win' | 'pause' | 'vsReveal'

const lastPlayed = new Map<string, number>()
const MIN_GAP: Partial<Record<Sfx, number>> = {
  hit: 45, swing: 48, slash: 48, shoot: 45, boom: 60, blackFlash: 120,
  killZoom: 180, heavyZoom: 160, meteor: 120, grab: 80, throw: 80,
  jump: 55, land: 75, charge: 100, zone: 200, block: 45, perfect: 60, dodge: 55, tech: 70,
}

const BUS1_SFX = new Set<Sfx>(['killZoom', 'heavyZoom', 'meteor', 'ko', 'finalKo', 'shieldBreak', 'perfect', 'blackFlash', 'ultStart', 'vsReveal'])
const BUS3_SFX = new Set<Sfx>(['jump', 'land', 'swing', 'slash', 'dodge', 'charge', 'zone', 'hover', 'ui', 'select', 'pause'])

let bgmDuckUntil = 0
function duckBgm(ms: number) {
  bgmDuckUntil = Math.max(bgmDuckUntil, performance.now() + ms)
}

/**
 * p：0~1 強度（依招式 / 擊飛速度），部分音效用來控制音量或音高
 * worldX：可選的 2.5D 舞台 X 座標，自動映射到 ±0.65 立體聲道定位（Stereo Panning）
 */
let lastAnySfx = -1e9
export function sfx(name: Sfx, p = 0.5, worldX?: number) {
  const now = performance.now()
  lastAnySfx = now
  const prevAt = lastPlayed.get(name) ?? -1e9
  const minGap = MIN_GAP[name] ?? 45
  if (now - prevAt < minGap) return
  lastPlayed.set(name, now)
  if (useAudioStore.getState().muted) return

  // 1. 優先級匯流排分流與 Sidechain Ducking
  currentBus = BUS1_SFX.has(name) ? 1 : BUS3_SFX.has(name) ? 3 : 2
  if (currentBus === 1) triggerBus1Sidechain(name === 'killZoom' || name === 'finalKo' ? 0.45 : 0.26)

  // 2. 2.5D X 軸左右聲道空間定位（限制在 ±0.65）
  currentPan = worldX !== undefined && Number.isFinite(worldX)
    ? Math.max(-0.65, Math.min(0.65, (worldX / 15) * 0.65))
    : 0

  // 3. 連續觸發微調音高（Voice Stealing Pitch Shift +3%），避免多段連擊相位疊加刺耳
  const rapidShift = now - prevAt < minGap * 2.2 ? 1.03 : 1.0
  const r = (0.94 + Math.random() * 0.12) * rapidShift
  try {
    switch (name) {
      case 'hit': {
        // 拳擊聲：音檔搭配低頻體感悶響＋高強擊金屬脆裂，讓重擊更有重量感
        const s = Math.min(1, Math.max(0.15, p))
        if (play(s < 0.4 ? 'short_punch1' : s < 0.75 ? 'middle_punch1' : 'heavy_punch1', { gain: (s < 0.4 ? 0.35 : s < 0.75 ? 0.28 : 0.42) * (0.85 + s * 0.3), rate: r })) {
          if (s > 0.65) {
            tone(86, 0.24, { type: 'sine', gain: 0.42 * s, to: 30, delay: 0.004 })
            noise(0.06, { type: 'highpass', from: 3200, gain: 0.14 * s, delay: 0.008 })
          }
          if (s > 0.85) play('knocking_out', { gain: 0.24, rate: r })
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
        if (s > 0.8) { tone(1800 * r, 0.06, { type: 'triangle', gain: 0.14, to: 900, delay: 0.015 }) }
        break
      }
      case 'swing': {
        // 揮空風切聲 (Whoosh)：依招式重量 p 動態映射頻率（輕拳高頻細風 1600->850Hz，重猛擊低沉破風 450->220Hz）
        const isHeavy = p >= 0.55
        play('swish1_1', { gain: 0.38 + p * 0.22, rate: (isHeavy ? 0.82 : 1.08) * r })
        const dur = isHeavy ? 0.21 : 0.11
        noise(dur, {
          type: 'bandpass',
          from: (isHeavy ? 460 : 1600) * r,
          to: isHeavy ? 210 : 840,
          gain: isHeavy ? 0.28 : 0.16,
          q: 2.6,
          fadeIn: dur * 0.3,
        })
        break
      }
      case 'slash': {
        const isHeavy = p >= 0.55
        play('oga_knife_slice', { gain: 0.42 + p * 0.16, rate: r })
        noise(isHeavy ? 0.19 : 0.12, {
          type: 'bandpass',
          from: (isHeavy ? 680 : 1850) * r,
          to: isHeavy ? 2800 : 3400,
          gain: 0.16 + p * 0.12,
          q: 2.4,
        })
        break
      }
      case 'shoot': if (play('shoot1', { gain: 0.4, rate: r })) break; tone(900 * r, 0.14, { type: 'sawtooth', gain: 0.12, to: 220 }); noise(0.05, { type: 'highpass', from: 3000, gain: 0.08 }); break
      case 'boom': {
        if (play(Math.random() < 0.5 ? 'oga_BlastImpact_02' : 'oga_BlastImpact_03', { gain: 1.4, rate: r })) break
        noise(0.03, { type: 'highpass', from: 3000, gain: 0.5 })
        tone(140 * r, 0.7, { type: 'sine', gain: 0.75, to: 24, attack: 0.003 })
        tone(70, 0.9, { type: 'triangle', gain: 0.35, to: 28, attack: 0.004 })
        noise(0.9, { type: 'lowpass', from: 4000, to: 70, gain: 0.6, q: 0.7 })
        noise(0.5, { type: 'bandpass', from: 900, to: 200, gain: 0.3, delay: 0.04, q: 0.6 })
        noise(1.2, { type: 'lowpass', from: 350, to: 50, gain: 0.3, delay: 0.12 })
        for (let i = 0; i < 4; i++) noise(0.03, { type: 'highpass', from: 2500 + Math.random() * 2500, gain: 0.12, delay: 0.15 + i * 0.09 + Math.random() * 0.05 })
        break
      }
      case 'jump': {
        // 起跳 vs 二段跳音高與氣流環泛音區隔：一段跳 180->420Hz，二段跳 (p > 0.5) 疊加 1200->2400Hz 氣流環擴散高頻泛音
        const isDoubleJump = p > 0.5
        play('jump01', { gain: 0.24, rate: isDoubleJump ? 1.15 : 0.95 })
        tone((isDoubleJump ? 240 : 180) * r, 0.075, { type: 'sine', gain: 0.15, to: (isDoubleJump ? 540 : 420) * r, attack: 0.003 })
        if (isDoubleJump) {
          noise(0.10, { type: 'bandpass', from: 1200, to: 2450, gain: 0.14, q: 2.2, fadeIn: 0.008 })
          tone(720 * r, 0.08, { type: 'triangle', gain: 0.08, to: 1180 * r, delay: 0.015 })
        }
        break
      }
      case 'land': noise(0.07, { type: 'lowpass', from: 500, to: 120, gain: 0.18 }); break
      case 'block': {
        // 普通舉盾擋下攻擊：低頻三角波悶響 140Hz -> 70Hz ＋ 帶通能量阻尼噪音 600Hz (80ms)
        play('button05', { gain: 0.75, rate: r })
        tone(145 * r, 0.09, { type: 'triangle', gain: 0.32, to: 68, attack: 0.002 })
        noise(0.08, { type: 'bandpass', from: 620, to: 420, gain: 0.22, q: 1.8 })
        break
      }
      case 'perfect': {
        // 完美防禦（Parry）：三組非整數倍高頻諧波水晶鐘鳴（1760Hz, 2637Hz, 3520Hz）＋ 350ms 亮麗尾韻
        noise(0.025, { type: 'highpass', from: 5200, gain: 0.28 })
        const parryFreqs = [1760, 2637, 3520]
        parryFreqs.forEach((f, idx) => {
          tone(f * r, 0.33 - idx * 0.04, { type: 'sine', gain: 0.42 / (idx + 1), to: f * 1.01, attack: 0.002 })
        })
        noise(0.14, { type: 'bandpass', from: 3800, to: 6500, gain: 0.13, q: 2.2, delay: 0.018 })
        break
      }
      case 'shieldBreak': {
        // 破盾暈眩（Shield Break）：高通玻璃碎裂 (>3000Hz) ＋ 重低音下墜 ＋ 520Hz <-> 680Hz 交替暈眩警報音
        duckBgm(520)
        play('powerdown02', { gain: 0.55 })
        noise(0.035, { type: 'highpass', from: 5800, gain: 0.48 })
        noise(0.45, { type: 'bandpass', from: 4200, to: 650, gain: 0.38, q: 1.6 })
        tone(110, 0.44, { type: 'sine', gain: 0.54, to: 32, delay: 0.008 })
          ;[2600, 1950, 3100, 1520].forEach((f, i) => {
            tone(f * r, 0.13, { type: 'triangle', gain: 0.15, to: f * 0.74, delay: i * 0.028 })
          })
          // 暈眩轉圈高低雙音交替顫音（520Hz <-> 680Hz）
          ;[520, 680, 520, 680, 520, 680].forEach((f, i) => {
            tone(f, 0.11, { type: 'sine', gain: 0.14 * Math.pow(0.88, i), to: i % 2 === 0 ? 660 : 530, delay: 0.16 + i * 0.105 })
          })
        break
      }
      case 'dodge': {
        // 空中閃避 / 地面翻滾：粉紅/低通氣流切換 800Hz -> 250Hz (120ms)，起音 15ms 淡入防爆音
        noise(0.125, { type: 'lowpass', from: 820, to: 245, gain: 0.24, q: 1.4, fadeIn: 0.015 })
        tone(260 * r, 0.10, { type: 'sine', gain: 0.13, to: 490 * r, attack: 0.012 })
        break
      }
      case 'tech': {
        // 受身成功（Tech）：清脆高頻正弦波 880Hz -> 1320Hz 快速掃頻 (70ms) ＋ 短促確認音
        tone(880 * r, 0.075, { type: 'sine', gain: 0.28, to: 1320 * r, attack: 0.002 })
        tone(1760 * r, 0.09, { type: 'triangle', gain: 0.16, to: 2240 * r, delay: 0.02 })
        noise(0.035, { type: 'bandpass', from: 2600, to: 4200, gain: 0.12, q: 2.0 })
        break
      }
      case 'grab': {
        // 抓取命中：俐落擒拿拍擊＋掌心壓實悶響
        noise(0.02, { type: 'highpass', from: 3500, gain: 0.26 })
        tone(340 * r, 0.08, { type: 'triangle', gain: 0.26, to: 140, attack: 0.002 })
        tone(150, 0.1, { type: 'sine', gain: 0.3, to: 65, delay: 0.008 })
        break
      }
      case 'throw': {
        // 投擲甩出：疾風破空上揚掃頻
        noise(0.16, { type: 'bandpass', from: 600, to: 3200, gain: 0.24, q: 1.2 })
        tone(220 * r, 0.14, { type: 'triangle', gain: 0.22, to: 680 * r, attack: 0.003 })
        break
      }
      case 'killZoom': {
        // 終結特寫（Kill Screen 紅閃）：
        // Layer A: BGM 真空壓制 (0.48s 定格 + 0.3s 恢復)
        // Layer B: 超低頻真空下潛 (115Hz -> 32Hz 貫穿整個定格期)
        // Layer C: 4 段高壓閃電撕裂爆裂聲 (0.0, 0.045, 0.11, 0.19s 帶通 + WaveShaper 硬削波失真)
        // Layer D: 頓幀結束 (0.45s) 的音爆釋放 (Sonic Boom Release)
        duckBgm(750)
        play('knocking_out', { gain: 0.32, rate: 0.82 })
        // Layer B: Sub-Bass Vacuum Drop (115Hz -> 32Hz)
        tone(115, 0.62, { type: 'sine', gain: 0.92, to: 32, attack: 0.003 })
        noise(0.45, { type: 'lowpass', from: 1100, to: 58, gain: 0.48, q: 0.85, delay: 0.005 })
        // Layer C: 4 段高壓電流撕裂聲 (High-Voltage Lightning Crack)
        const crackOffsets = [0.0, 0.045, 0.11, 0.19]
        crackOffsets.forEach((offset, idx) => {
          const peak = 0.52 * Math.pow(0.82, idx)
          noise(0.036, {
            type: 'bandpass',
            from: 2450 - idx * 280,
            to: 1350 - idx * 150,
            gain: peak,
            q: 2.1,
            delay: offset,
            hardClip: 40,
          })
        })
        // 金屬高頻共鳴泛音
        tone(1760, 0.45, { type: 'sine', gain: 0.14, to: 1660, delay: 0.02, attack: 0.008 })
        tone(2637, 0.45, { type: 'triangle', gain: 0.09, to: 2489, delay: 0.02, attack: 0.008 })
        // Layer D: 第 450ms 頓幀結束的音爆釋放 (Sonic Boom Release)
        tone(92, 0.34, { type: 'sine', gain: 0.55, to: 28, delay: 0.44, attack: 0.004 })
        noise(0.36, { type: 'lowpass', from: 2600, to: 110, gain: 0.38, q: 1.4, delay: 0.44 })
        break
      }
      case 'heavyZoom': {
        // 藍紫高威力純傷害特寫：厚實低音重拳＋紫電激盪＋晶亮餘音
        duckBgm(420)
        play('heavy_punch1', { gain: 0.45, rate: 0.9 })
        noise(0.022, { type: 'highpass', from: 4800, gain: 0.4, hardClip: 25 })
        tone(115, 0.34, { type: 'sine', gain: 0.62, to: 38, attack: 0.002 })
        tone(1320 * r, 0.22, { type: 'triangle', gain: 0.18, to: 440, delay: 0.01 })
        tone(2093, 0.32, { type: 'sine', gain: 0.1, delay: 0.02 })
        tone(2793, 0.32, { type: 'sine', gain: 0.07, delay: 0.03 })
        noise(0.09, { type: 'bandpass', from: 4200, to: 1600, gain: 0.22, q: 1.8, delay: 0.012 })
        break
      }
      case 'meteor': {
        // 隕石扣殺（Meteor Smash / Spike）：
        // Layer A: 下墜低頻重拳 (280Hz -> 55Hz 急墜)
        // Layer B: 標誌性鐵砧金屬共鳴 (192Hz Carrier + 283Hz Modulator, 1 : 1.474 非整數倍 FM 調頻合成)
        // Layer C: 向下氣流風壓掃頻噪音 (1400Hz -> 160Hz, Q = 3.5)
        duckBgm(340)
        play('heavy_punch1', { gain: 0.42, rate: 0.85 })
        // Layer A: Transient Punch (280Hz -> 55Hz)
        tone(280 * r, 0.22, { type: 'sine', gain: 0.78, to: 55, attack: 0.002 })
        noise(0.024, { type: 'highpass', from: 5000, gain: 0.35, hardClip: 30 })
        // Layer B: Metallic Anvil FM Ring (192Hz / 283Hz + 高頻金屬泛音)
        fmTone(192 * r, 283 * r, 420, 0.32, { carrierType: 'triangle', modType: 'sine', gain: 0.56 })
        tone(1680 * r, 0.15, { type: 'triangle', gain: 0.2, to: 640, delay: 0.005 })
        // Layer C: Downward Air Whoosh (Lowpass 1400Hz -> 160Hz, Q = 3.5)
        noise(0.33, { type: 'lowpass', from: 1400, to: 160, gain: 0.48, q: 3.5, delay: 0.012 })
        break
      }
      case 'ledge': {
        // 抓懸崖（Ledge Grab）：極短促方波金屬扣環鎖定聲 (1200Hz -> 400Hz, 35ms) ＋ 高頻瞬態確認音
        tone(1200 * r, 0.036, { type: 'square', gain: 0.16, to: 400, attack: 0.001 })
        noise(0.022, { type: 'highpass', from: 4200, gain: 0.18 })
        tone(980 * r, 0.065, { type: 'sine', gain: 0.14, to: 1180 * r, delay: 0.028 })
        break
      }
      case 'ko': {
        // 出局爆破光柱（Blast KO）：超低頻衝擊波 (95Hz -> 26Hz) ＋ 爆破氣浪低通拖尾 (3200Hz -> 110Hz, Q = 1.8)
        duckBgm(360)
        play('oga_ElectricExplosion', { gain: 0.88, rate: r })
        tone(95, 0.65, { type: 'sine', gain: 0.85, to: 26, attack: 0.003 })
        tone(190, 0.45, { type: 'sawtooth', gain: 0.22, to: 38, attack: 0.002 })
        noise(0.82, { type: 'lowpass', from: 3200, to: 110, gain: 0.62, q: 1.8 })
        break
      }
      case 'finalKo': { // 最後一擊：電爆 + 上行七音琶音（彩虹）+ 低頻重擊 + 閃亮高音
        duckBgm(1200)
        play('oga_ElectricExplosion', { gain: 0.9, rate: 0.8 })
        tone(55, 1.2, { type: 'sine', gain: 0.6, to: 28 })
        noise(1.0, { type: 'lowpass', from: 3000, to: 60, gain: 0.4 })
          ;[523, 587, 659, 784, 880, 1047, 1319].forEach((f, i) => tone(f, 0.5, { type: 'triangle', gain: 0.2, delay: 0.08 + i * 0.09, to: f * 1.01 }))
        tone(2093, 0.9, { type: 'sine', gain: 0.16, delay: 0.75 }); tone(2637, 0.9, { type: 'sine', gain: 0.12, delay: 0.8 })
        break
      }
      case 'blackFlash': { // 黑閃：瞬間「啪嘰」的黑紅電裂＋下墜的低頻衝擊＋電弧餘音（咒力撞擊的扭曲感）
        duckBgm(360)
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
      case 'warp': {
        noise(0.18, { type: 'bandpass', from: 3200, to: 600, gain: 0.16, q: 1.5 })
        tone(1320 * r, 0.19, { type: 'sine', gain: 0.2, to: 240 })
        tone(660 * r, 0.16, { type: 'triangle', gain: 0.1, to: 1480, delay: 0.02 })
        break
      }
      case 'zone': tone(180, 0.35, { type: 'sine', gain: 0.18, to: 360 }); break
      case 'charge': tone(220 + p * 700, 0.1, { type: 'sine', gain: 0.1 + p * 0.1 }); break
      case 'ultStart': {
        // 最終絕招啟動：壓低音樂＋低頻衝擊＋雙重和聲掃頻＋光輝和弦
        duckBgm(700)
        tone(88, 0.55, { type: 'sine', gain: 0.65, to: 34, attack: 0.003 })
        tone(160, 0.65, { type: 'sawtooth', gain: 0.26, to: 640 })
        tone(240, 0.65, { type: 'triangle', gain: 0.18, to: 960, delay: 0.01 })
        noise(0.6, { type: 'bandpass', from: 400, to: 4200, gain: 0.22, q: 1.1 })
          ;[1047, 1319, 1568].forEach((f, i) => tone(f, 0.35, { type: 'sine', gain: 0.1, delay: 0.08 + i * 0.04 }))
        break
      }
      case 'ultReady': if (play('powerup01', { gain: 0.5 })) break;[523, 659, 784, 1047].forEach((f, i) => tone(f, 0.22, { type: 'triangle', gain: 0.22, delay: i * 0.07 })); break
      case 'ballHit': if (play('poka01', { gain: 0.57, rate: r })) break; tone(1318 * r, 0.12, { type: 'triangle', gain: 0.22 }); tone(1760 * r, 0.14, { type: 'triangle', gain: 0.16, delay: 0.04 }); break
      case 'ballBreak': {
        noise(0.03, { type: 'highpass', from: 5000, gain: 0.35 })
        noise(0.45, { type: 'lowpass', from: 3800, to: 220, gain: 0.38 })
        tone(95, 0.38, { type: 'sine', gain: 0.5, to: 40 })
          ;[523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, 0.32, { type: 'triangle', gain: 0.16, delay: i * 0.05 }))
        break
      }
      case 'clank': { // 投射物被普攻擊落消散音：清脆高頻空氣爆破＋金屬切開聲
        noise(0.045, { type: 'highpass', from: 3800 * r, to: 1800, gain: 0.34 })
        tone(1680 * r, 0.08, { type: 'triangle', gain: 0.28, to: 720 })
        tone(940 * r, 0.06, { type: 'sine', gain: 0.24, to: 420, delay: 0.012 })
        break
      }
      case 'ballDrop': { // 能量剝離音效：高頻能量抽離＋玻璃震動下行琶音（與打破大招球的上行爆裂聲區隔）
        play('powerdown02', { gain: 0.48, rate: 1.15 })
        noise(0.03, { type: 'highpass', from: 5400, gain: 0.38 })
        fmTone(1480 * r, 2180 * r, 360, 0.24, { carrierType: 'sine', modType: 'triangle', gain: 0.34 })
          ;[1319, 1047, 784, 587, 440].forEach((f, i) => tone(f * r, 0.16, { type: 'triangle', gain: 0.18, to: f * 0.85, delay: i * 0.038 }))
        tone(160, 0.28, { type: 'sine', gain: 0.36, to: 52, delay: 0.02 })
        break
      }
      case 'ultExpireWarn': { // 大招待機最後 3 秒低沉閃爍警報提示音
        tone(330, 0.09, { type: 'triangle', gain: 0.16, to: 260, attack: 0.004 })
        tone(660, 0.07, { type: 'sine', gain: 0.08, to: 520, delay: 0.02 })
        break
      }
      case 'ballSpawn': tone(880, 0.25, { type: 'sine', gain: 0.18, to: 1760 }); break
      case 'select': // 角色確定：短促的「叮噔」＋一點重擊感
        if (play('select03', { gain: 0.8 })) break
        noise(0.02, { type: 'highpass', from: 4000, gain: 0.2 })
        tone(130, 0.12, { type: 'sine', gain: 0.4, to: 60 })
        tone(784, 0.1, { type: 'square', gain: 0.14 }); tone(1175, 0.22, { type: 'triangle', gain: 0.22, delay: 0.07 }); tone(1568, 0.3, { type: 'sine', gain: 0.14, delay: 0.07 })
        break
      case 'hover': tone(1180, 0.03, { type: 'sine', gain: 0.038, to: 1380 }); break
      case 'ui': if (play('poka01', { gain: 0.4 })) break; tone(660, 0.06, { type: 'square', gain: 0.1 }); break
      case 'pause': {
        tone(587, 0.06, { type: 'sine', gain: 0.14, to: 523 })
        tone(392, 0.1, { type: 'triangle', gain: 0.12, delay: 0.045 })
        break
      }
      case 'start': if (play('starting_gong', { gain: 1.2 })) break;[392, 523, 784].forEach((f, i) => tone(f, 0.18, { type: 'square', gain: 0.13, delay: i * 0.09 })); break
      case 'win': {
        tone(130, 0.3, { type: 'sine', gain: 0.25, to: 65 })
          ;[523, 659, 784, 1047, 784, 1047, 1319].forEach((f, i) => {
            tone(f, 0.28, { type: 'triangle', gain: 0.22, delay: i * 0.11 })
            tone(f * 2, 0.24, { type: 'sine', gain: 0.07, delay: i * 0.11 })
          })
        break
      }
      case 'vsReveal': { // 戰前 VS 黑影轉正片時的電影預告級厚重低音「碰！」衝擊（Cinematic Boom）
        duckBgm(800)
        play('oga_BlastImpact_02', { gain: 0.75, rate: 0.72 })
        noise(0.025, { type: 'highpass', from: 2600, gain: 0.42 })
        tone(190, 0.14, { type: 'sawtooth', gain: 0.22, to: 52, attack: 0.001 })
        tone(98, 1.25, { type: 'sine', gain: 0.95, to: 28, attack: 0.003 })
        tone(147, 1.1, { type: 'triangle', gain: 0.42, to: 42, attack: 0.005 })
        tone(65.4, 0.9, { type: 'sawtooth', gain: 0.14, to: 62, delay: 0.015, attack: 0.02 })
        tone(98, 0.85, { type: 'sawtooth', gain: 0.1, to: 94, delay: 0.015, attack: 0.025 })
        noise(1.15, { type: 'lowpass', from: 1400, to: 55, gain: 0.58, q: 0.7 })
        noise(0.95, { type: 'bandpass', from: 420, to: 110, gain: 0.28, delay: 0.05, q: 0.9 })
        break
      }
    }
  } finally {
    currentBus = 2
    currentPan = 0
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
const BGM_MENU = 'bgm_neorock33' // 選單改用節奏較快的搖滾曲（原本 8bit16 偏悠閒）；為避免和戰鬥重複，已從戰鬥曲庫移除
const BGM_BATTLE = [
  'bgm_fantasy12', 'bgm_fantasy15', 'bgm_fantasy03', 'bgm_fantasy04',
  'bgm_fantasy11', 'bgm_8bit25', 'bgm_8bit05', 'bgm_8bit07',
  'bgm_8bit09', 'bgm_8bit10', 'bgm_8bit18', 'bgm_orchestra11',
  'bgm_orchestra12', 'bgm_cyber10', 'bgm_cyber39', 'bgm_neorock01',
  'bgm_neorock03', 'bgm_neorock04', 'bgm_neorock13', 'bgm_neorock19',
  'bgm_neorock20', 'bgm_neorock36', 'bgm_neorock38',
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
let battleStarted = false // 這場的 3-2-1 倒數是否已結束（結束後才開始放戰鬥音樂；之後的 Sudden Death 倒數不再停音樂）
function bgmTarget(phase: string): string | null {
  if (phase === 'menu') return BGM_MENU
  if (phase === 'ended') return BGM_RESULT
  if (phase === 'playing') return battlePick || BGM_BATTLE[0]
  return null
}
function stepFileBgm() {
  const { muted, bgmMuted, bgmVolume: volume } = useAudioStore.getState()
  const gs = useGameStore.getState()
  if (gs.phase !== 'playing') { battlePick = ''; battleStarted = false } // 下一場重新抽
  else if (gs.countdown === 'VS') { battlePick = ''; battleStarted = false } // 新的一局（含「重新開始」，phase 沒變）：重抽歌、倒數完才播
  else if (!battleStarted && (gs.countdown === null || gs.countdown === 'SMASH!!!')) battleStarted = true
  if (gs.phase === 'playing' && !battlePick) battlePick = BGM_BATTLE[Math.floor(Math.random() * BGM_BATTLE.length)]
  const want = muted || bgmMuted || (gs.phase === 'playing' && !battleStarted) ? null : bgmTarget(gs.phase)
  if (!want) { if (bgmEl && !bgmEl.paused) bgmEl.pause(); return }
  if (!bgmEl) {
    bgmEl = new Audio(); bgmEl.loop = true; bgmEl.preload = 'auto'
    bgmEl.addEventListener('error', () => { bgmFail = true })
  }
  if (bgmName !== want) { // 換曲：先淡出再換
    bgmFade = Math.max(0, bgmFade - 0.25)
    if (bgmFade <= 0.01) { bgmName = want; bgmEl.src = `${BGM_BASE}${want}.ogg`; bgmEl.currentTime = 0 }
  } else bgmFade = Math.min(1, bgmFade + 0.1)
  const duck = gs.paused ? 0.35 : performance.now() < bgmDuckUntil ? 0.28 : 1 // 暫停或特寫重擊瞬間自動壓低背景音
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

/** 網站進場開場動畫專屬音效（第 1 拍拔刀斬 → 第 2 拍金屬交鋒鐘鳴 → 第 3 拍重低音砸落 → 點擊確認解鎖） */
export function playIntroSfx(part: 'slash' | 'parry' | 'impact' | 'confirm' | 'whoosh'): boolean {
  const { muted } = useAudioStore.getState()
  if (muted) return false
  const c = ensure()
  if (!c) return false
  if ((c.state as string) !== 'running') {
    void c.resume().catch(() => { /* ignore */ })
    if ((c.state as string) !== 'running') return false
  }
  if (part === 'slash') {
    noise(0.22, { type: 'bandpass', from: 1100, to: 5600, gain: 0.24 })
    tone(720, 0.2, { to: 1960, type: 'sawtooth', gain: 0.09, attack: 0.006 })
  } else if (part === 'parry') {
    // 交叉刀光交會：清脆金屬交鋒 Parry 鐘鳴
    noise(0.14, { type: 'highpass', from: 2800, to: 7200, gain: 0.26 })
    tone(1567.98, 0.34, { type: 'triangle', gain: 0.14, attack: 0.003 })
    tone(2349.32, 0.28, { type: 'sine', gain: 0.11, attack: 0.003 })
    tone(3135.96, 0.22, { type: 'sine', gain: 0.08, attack: 0.004 })
  } else if (part === 'impact') {
    // 標題重砸：深沉 Sub-Bass 衝擊 + 金屬破殼 + 閃耀和弦
    tone(148, 0.58, { to: 34, type: 'sine', gain: 0.44, attack: 0.004 })
    tone(94, 0.44, { to: 28, type: 'triangle', gain: 0.3, attack: 0.004 })
    noise(0.2, { type: 'lowpass', from: 2800, to: 160, gain: 0.34 })
    tone(523.25, 0.9, { type: 'triangle', gain: 0.13, attack: 0.012 })
    tone(783.99, 0.9, { type: 'triangle', gain: 0.11, attack: 0.018 })
    tone(1174.66, 0.8, { type: 'sine', gain: 0.08, attack: 0.025 })
  } else if (part === 'confirm') {
    // 點擊 TAP TO START：解鎖音訊並播放清脆選單確認重擊音
    tone(130, 0.32, { to: 42, type: 'sine', gain: 0.34, attack: 0.003 })
    tone(659.25, 0.28, { to: 987.77, type: 'triangle', gain: 0.15, attack: 0.005 })
    tone(1318.51, 0.36, { type: 'sine', gain: 0.12, attack: 0.008 })
    noise(0.16, { type: 'highpass', from: 2000, to: 6500, gain: 0.14 })
  } else {
    noise(0.26, { type: 'highpass', from: 1800, to: 6500, gain: 0.14 })
    tone(440, 0.22, { to: 880, type: 'sine', gain: 0.06, attack: 0.01 })
  }
  return true
}
