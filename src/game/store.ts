import { create } from 'zustand'
import { finishUltSceneSmooth, startUltScene, ultScreenFxFor, type ScreenFxKind } from './ultScene'
import { cancelUltSpeech, pickUltQuote, speakQuote } from './ultLines'
import { sfx } from './audio'
import { CHARACTERS, CHARACTER_IDS } from './characters'
import { ENERGY_MAX, SHIELD_MAX, SPAWN_X, START_STOCKS } from './constants'
import { STAGE_IDS, type StageForm, type StageId } from './stages'
import { ALL_FIGHTER_IDS, type CharacterId, type FighterId, type FighterState, type UiFighter } from './types'

export type Phase = 'menu' | 'playing' | 'ended'
export type SpecialZoomKind = 'kill' | 'heavy' | 'shieldBreak'

const DEFAULT_SELECTION: Record<FighterId, CharacterId> = {
  p1: 'reimu',
  p2: 'marisa',
  p3: 'mario',
  p4: 'pacman',
  p5: 'tetro',
  p6: 'bomber',
  p7: 'invader',
  p8: 'kong',
}

const DEFAULT_CPU: Record<FighterId, number> = {
  p1: 0, p2: 9, p3: 9, p4: 9, p5: 9, p6: 9, p7: 9, p8: 9,
}

export function createFighter(id: FighterId, character: CharacterId, stocks = START_STOCKS, startDamage = 0): FighterState {
  const sx = (SPAWN_X as Record<string, number>)[id] ?? 0
  const faceRight = id === 'p1' || id === 'p3' || id === 'p5' || id === 'p7'
  return {
    id, character, damage: startDamage, stocks, energy: ENERGY_MAX, shield: SHIELD_MAX,
    fsm: 'IDLE', stateMs: 0, pos: [sx, 1, 0], vel: [0, 0, 0],
    facing: [faceRight ? 1 : -1, 0], grounded: false, jumpsLeft: 2, skill: null, cooldowns: {},
    comboBufferMs: 0, hitstunMs: 0, invulnMs: 0, respawnMs: 0, slowFactor: 1, flashMs: 0,
    alive: false, firstSpawn: true, ultReady: false, dodgeMs: 0, dodgeKind: null, dodgeDir: [0, 0], airDodgeUsed: false, caged: false, upSpecialUsed: 0, diveStartY: null, dropMs: 0, downMs: 0, ledgeSide: 0, ledgeMs: 0, ledgeCd: 0,
    comboCount: 0, comboTimerMs: 0, lastHitBy: null, jumpBufferMs: 0, coyoteMs: 0,
    stats: { kos: 0, koList: [], damageDealt: 0, damageTaken: 0, maxCombo: 0, perfectShields: 0 },
  }
}

const emptyUi = (c: CharacterId): UiFighter => {
  const ch = CHARACTERS[c] ?? CHARACTERS.reimu
  return {
    name: ch.name, color: ch.color, damage: 0, stocks: START_STOCKS,
    energy: ENERGY_MAX, shield: SHIELD_MAX, fsm: 'IDLE', charge: 0, ultReady: false,
    combo: 0, stats: { kos: 0, koList: [], damageDealt: 0, damageTaken: 0, maxCombo: 0, perfectShields: 0 },
    slots: [],
  }
}

function buildFighters(sel: Record<FighterId, CharacterId>, stocks = START_STOCKS): Record<FighterId, FighterState> {
  const out = {} as Record<FighterId, FighterState>
  for (const id of ALL_FIGHTER_IDS) out[id] = createFighter(id, sel[id], stocks)
  return out
}

function buildUi(sel: Record<FighterId, CharacterId>): Record<FighterId, UiFighter> {
  const out = {} as Record<FighterId, UiFighter>
  for (const id of ALL_FIGHTER_IDS) out[id] = emptyUi(sel[id])
  return out
}

interface GameStore {
  phase: Phase
  winner: FighterId | null
  playerCount: number
  setPlayerCount(n: number): void
  stockCount: number
  setStockCount(n: number): void
  teamMode: boolean
  setTeamMode(v: boolean): void
  teamCount: number
  setTeamCount(n: number): void
  randomTeams: boolean
  setRandomTeams(v: boolean): void
  teams: Record<FighterId, number>
  setTeam(id: FighterId, team: number): void
  randomizeTeams(): void
  suddenDeath: boolean
  setSuddenDeath(v: boolean): void
  /** 擊墜競賽：不限命數（隨時復活），先達到目標擊墜數的玩家／隊伍獲勝（團體戰算全隊總和） */
  killMode: boolean
  setKillMode(v: boolean): void
  killTarget: number
  setKillTarget(n: number): void
  /** 計時賽：時間到時依「擊墜數－被擊墜數」判勝負（團體戰算全隊總和）；平手就進入 Sudden Death */
  timedMode: boolean
  setTimedMode(v: boolean): void
  timeLimitSec: number
  setTimeLimitSec(n: number): void
  /** 計時賽時間到平手時是否進入 Sudden Death；關閉則直接以「總輸出傷害」較高者判勝 */
  timeoutSDEnabled: boolean
  setTimeoutSDEnabled(v: boolean): void
  /** 大招球設定：off＝完全不出現；on＝照原本規則（開局 15 秒後隨機出現）；start＝開局就在場中央出現一顆，之後照原本規則 */
  ballMode: 'off' | 'on' | 'start'
  setBallMode(v: 'off' | 'on' | 'start'): void
  /** 預設電腦難度（1~9）：新開 CPU 的初始等級；在遊戲設定調整時，現有的電腦也一起套用 */
  cpuDefault: number
  setCpuDefault(n: number): void
  matchTimeLeft: number | null
  setMatchTimeLeft(n: number | null): void
  /** 計時賽平手後進入的 Sudden Death（所有參戰者 300%、只剩 1 命） */
  timeoutSD: boolean
  setTimeoutSD(v: boolean): void
  selection: Record<FighterId, CharacterId>
  randomSlots: Record<FighterId, boolean>
  stageId: StageId
  randomStage: boolean
  selectStage(id: StageId, isRandom?: boolean): void
  stageForm: StageForm
  setStageForm(f: StageForm): void
  /** 核心戰鬥狀態：由模擬迴圈直接 mutate，React 不訂閱。 */
  fighters: Record<FighterId, FighterState>
  /** 低頻（~12Hz）發布給 React UI 的快照。 */
  ui: Record<FighterId, UiFighter>
  showDebug: boolean
  paused: boolean
  setPaused(p: boolean): void
  /** 電腦玩家難度：0=真人，1~9=CPU 等級 */
  cpu: Record<FighterId, number>
  setCpu(id: FighterId, lv: number): void
  /** 玩家拖曳匯入的自訂模型（blob URL） */
  playerModel: Record<FighterId, { url: string; name: string } | null>
  setPlayerModel(id: FighterId, file: File | null): void
  projVersion: number
  zoneVersion: number
  summonVersion: number
  fxVersion: number
  ultCutin: { charId: CharacterId; casterId?: FighterId; name: string; skillName: string; color: string; ultStyle?: 'catch' | 'barrage'; caughtCount?: number; line: string; origLine?: string; startedAt: number; until: number } | null
  fatalFlash: { until: number; startedAt: number; freezeMs: number; slowMs: number; x: number; y: number; ax?: number; ay?: number; kind: SpecialZoomKind } | null
  screenFx: { kind: ScreenFxKind; until: number; startedAt?: number; dissolvingAt?: number; letterbox?: boolean; local?: boolean; charId?: CharacterId; worldPos?: [number, number]; radius?: string } | null
  countdown: 'VS' | '3' | '2' | '1' | 'SMASH!!!' | 'SUDDEN DEATH' | null
  startSuddenDeathCountdown(): void
  gameFinish: { winner: FighterId; until: number; x: number; y: number; attacker?: FighterId; ax?: number; ay?: number } | null
  /** 慢動作演出中（最後一擊／GAME 結束）：物理也要放慢，由 SimLoop 手動以縮小的時間步長推進 */
  slowMo: number
  triggerUltCutin(data: { charId: CharacterId; casterId?: FighterId; name: string; skillName: string; color: string; ultStyle?: 'catch' | 'barrage'; caughtCount?: number; line?: string; origLine?: string }): void
  triggerFatalFlash(x: number, y: number, ax?: number, ay?: number, kind?: SpecialZoomKind): void
  triggerScreenFx(kind: ScreenFxKind, durationMs: number, opts?: boolean | { letterbox?: boolean; local?: boolean; charId?: CharacterId; worldPos?: [number, number]; radius?: string }): void
  /** 大招結束時的 3 階段濾鏡空間收縮溶解退場（0.45 秒平滑還原舞台原色） */
  dissolveScreenFx(fadeMs?: number): void
  triggerGameFinish(winner: FighterId, x?: number, y?: number, attacker?: FighterId, ax?: number, ay?: number): void
  select(id: FighterId, c: CharacterId, isRandom?: boolean): void
  startMatch(): void
  endMatch(w: FighterId): void
  toMenu(): void
  publishUi(ui: Record<FighterId, UiFighter>): void
  toggleDebug(): void
}

let _matchSeqCounter = 0

export const useGameStore = create<GameStore>((set, get) => ({
  phase: 'menu',
  winner: null,
  playerCount: 2,
  setPlayerCount: (n) => set({ playerCount: Math.max(2, Math.min(8, Math.round(n))) }),
  stockCount: START_STOCKS,
  setStockCount: (n) => set({ stockCount: Math.max(1, Math.min(8, Math.round(n))) }),
  teamMode: false,
  setTeamMode: (teamMode) => set({ teamMode }),
  teamCount: 2,
  setTeamCount: (n) => {
    const tc = Math.max(2, Math.min(4, Math.round(n)))
    set((s) => {
      const next = { ...s.teams }
      // 依新的隊伍數重新平均分配（以前只是把舊編號取餘數，所以預設的 A/B 交錯永遠只有兩隊）
      ALL_FIGHTER_IDS.forEach((id, i) => { next[id] = i % tc })
      return { teamCount: tc, teams: next }
    })
  },
  randomTeams: false,
  setRandomTeams: (randomTeams) => set({ randomTeams }),
  teams: { p1: 0, p2: 1, p3: 0, p4: 1, p5: 0, p6: 1, p7: 0, p8: 1 },
  setTeam: (id, team) => set((s) => ({ teams: { ...s.teams, [id]: Math.max(0, Math.min(s.teamCount - 1, team)) } })),
  randomizeTeams: () => set((s) => {
    const active = ALL_FIGHTER_IDS.slice(0, s.playerCount)
    const shuffled = [...active].sort(() => Math.random() - 0.5)
    const next = { ...s.teams }
    shuffled.forEach((id, i) => { next[id] = i % s.teamCount })
    return { teams: next }
  }),
  suddenDeath: false,
  setSuddenDeath: (suddenDeath) => set({ suddenDeath }),
  timedMode: false,
  setTimedMode: (timedMode) => set({ timedMode }),
  killMode: false,
  setKillMode: (v) => set({ killMode: v }),
  killTarget: 5,
  setKillTarget: (n) => set({ killTarget: Math.max(1, Math.min(30, Math.round(n))) }),
  timeoutSDEnabled: true,
  setTimeoutSDEnabled: (timeoutSDEnabled) => set({ timeoutSDEnabled }),
  timeLimitSec: 180,
  setTimeLimitSec: (n) => set({ timeLimitSec: Math.max(30, Math.min(900, Math.round(n / 30) * 30)) }),
  ballMode: 'on',
  setBallMode: (ballMode) => set({ ballMode }),
  cpuDefault: 9,
  setCpuDefault: (n) => set((s) => {
    const lv = Math.max(1, Math.min(9, Math.round(n)))
    const cpu = { ...s.cpu }
    for (const id of Object.keys(cpu) as FighterId[]) if (cpu[id] > 0) cpu[id] = lv
    return { cpuDefault: lv, cpu }
  }),
  matchTimeLeft: null,
  setMatchTimeLeft: (matchTimeLeft) => set({ matchTimeLeft }),
  timeoutSD: false,
  setTimeoutSD: (timeoutSD) => set({ timeoutSD }),
  stageId: 'reimu',
  randomStage: false,
  selectStage: (stageId, isRandom = false) => set({ stageId, randomStage: isRandom }),
  stageForm: 'normal',
  setStageForm: (stageForm) => set({ stageForm }),
  selection: { ...DEFAULT_SELECTION },
  randomSlots: { p1: true, p2: true, p3: true, p4: true, p5: true, p6: true, p7: true, p8: true },
  fighters: buildFighters(DEFAULT_SELECTION),
  ui: buildUi(DEFAULT_SELECTION),
  showDebug: false,
  paused: false,
  // 勝負已定（gameFinish 收尾演出中）或不在對戰中時不能暫停；取消暫停永遠允許
  setPaused: (p) => set((s) => (p && (s.gameFinish || s.phase !== 'playing') ? {} : { paused: p })),
  cpu: { ...DEFAULT_CPU },
  setCpu: (id, lv) => set((s) => ({ cpu: { ...s.cpu, [id]: Math.max(0, Math.min(9, Math.round(lv))) } })),
  playerModel: { p1: null, p2: null, p3: null, p4: null, p5: null, p6: null, p7: null, p8: null },
  setPlayerModel: (id, file) => {
    const old = get().playerModel[id]
    if (old) URL.revokeObjectURL(old.url)
    set((s) => ({ playerModel: { ...s.playerModel, [id]: file ? { url: URL.createObjectURL(file), name: file.name } : null } }))
  },
  projVersion: 0, zoneVersion: 0, summonVersion: 0, fxVersion: 0,
  ultCutin: null,
  fatalFlash: null,
  screenFx: null,
  countdown: null,
  gameFinish: null,
  slowMo: 1,
  triggerUltCutin: (data) => {
    const cutinMs = 1750
    const startedAt = performance.now()
    const until = startedAt + cutinMs
    const quote = pickUltQuote(data.charId)
    const line = data.line ?? quote.main
    const origLine = data.origLine ?? quote.orig
    // 特寫期間先不啟動全場背景與全域濾鏡，讓正臉特寫擁有專屬視覺效果；特寫結束接續招式爆發時再展開全場大招特效
    set({ ultCutin: { ...data, line, origLine, startedAt, until } })
    speakQuote(data.charId, origLine ?? quote.speakText, quote.speakLang)
    setTimeout(() => {
      const cur = get()
      if ((cur.ultCutin?.until ?? 0) <= performance.now()) {
        set({ ultCutin: null })
        if (cur.phase === 'playing' && !cur.gameFinish) {
          startUltScene(data.charId, data.color, 3400)
          const fx = ultScreenFxFor(data.charId)
          cur.triggerScreenFx(fx.kind, 3200, { letterbox: fx.letterbox, local: fx.local, charId: data.charId, radius: '42vmax' })
        }
      }
    }, cutinMs + 30)
  },
  triggerFatalFlash: (x, y, ax, ay, kind = 'kill') => {
    const freezeMs = kind === 'kill' ? 480 : 240
    const slowMs = kind === 'kill' ? 420 : kind === 'heavy' ? 140 : 120
    const dur = freezeMs + slowMs
    const startedAt = performance.now()
    const until = startedAt + dur
    set({ fatalFlash: { until, startedAt, freezeMs, slowMs, x, y, ax, ay, kind } })
    setTimeout(() => {
      if ((get().fatalFlash?.until ?? 0) <= performance.now()) set({ fatalFlash: null })
    }, dur + 25)
  },
  triggerScreenFx: (kind, durationMs, opts = false) => {
    const cfg = typeof opts === 'boolean' ? { letterbox: opts } : opts
    const startedAt = performance.now()
    const until = startedAt + durationMs
    set({ screenFx: { kind, until, startedAt, ...cfg } })
    setTimeout(() => {
      if ((get().screenFx?.until ?? 0) <= performance.now()) set({ screenFx: null })
    }, durationMs + 30)
  },
  dissolveScreenFx: (fadeMs = 450) => {
    finishUltSceneSmooth(fadeMs)
    const cur = get().screenFx
    if (!cur) return
    const now = performance.now()
    const until = now + fadeMs
    set({ screenFx: { ...cur, dissolvingAt: now, until, letterbox: false } })
    setTimeout(() => {
      if ((get().screenFx?.until ?? 0) <= performance.now()) set({ screenFx: null })
    }, fadeMs + 25)
  },
  triggerGameFinish: (winner, x = 0, y = 2, attacker, ax, ay) => set({ gameFinish: { winner, until: performance.now() + 1750, x, y, attacker, ax, ay }, countdown: null }),
  select: (id, c, isRandom = false) => set((s) => ({
    selection: { ...s.selection, [id]: c },
    randomSlots: { ...s.randomSlots, [id]: isRandom },
  })),
  startMatch: () => {
    const { selection, randomSlots, randomStage, stageId, stockCount, teamMode, randomTeams, teamCount, playerCount, suddenDeath, killMode } = get()
    let nextTeams = get().teams
    if (teamMode && randomTeams) {
      const active = ALL_FIGHTER_IDS.slice(0, playerCount)
      const shuffled = [...active].sort(() => Math.random() - 0.5)
      nextTeams = { ...nextTeams }
      shuffled.forEach((id, i) => { nextTeams[id] = i % teamCount })
    }
    const nextStage = randomStage
      ? (STAGE_IDS[Math.floor(Math.random() * STAGE_IDS.length)] ?? STAGE_IDS[0])
      : stageId
    const nextSel = { ...selection }
    for (const id of ALL_FIGHTER_IDS) {
      if (randomSlots[id]) {
        nextSel[id] = CHARACTER_IDS[Math.floor(Math.random() * CHARACTER_IDS.length)] ?? CHARACTER_IDS[0]
      }
    }
    const matchSeq = ++_matchSeqCounter
      ; (useGameStore as any)._matchSeq = matchSeq
    const initDmg = suddenDeath ? 300 : 0
    const nextFighters = Object.fromEntries(
      ALL_FIGHTER_IDS.map((id) => [id, createFighter(id, nextSel[id], killMode ? 1 : stockCount, initDmg)]),
    ) as Record<FighterId, FighterState>
    set({
      phase: 'playing', winner: null, paused: false,
      ultCutin: null, fatalFlash: null, screenFx: null, countdown: 'VS', gameFinish: null,
      matchTimeLeft: get().timedMode ? get().timeLimitSec : null, timeoutSD: false,
      stageId: nextStage,
      selection: nextSel,
      teams: nextTeams,
      fighters: nextFighters,
      ui: buildUi(nextSel),
    })
    sfx('swing', 0.8)
    // 開戰過場（VS 黑影現形＋火光讀取）與倒數計時：只在沒暫停時累積時間，且限制單幀最大步進避免著色器編譯卡頓直接跳過 3/2/1
    let elapsed = 0, last = performance.now(), step = 0, revealed = false
    const steps: [number, '3' | '2' | '1' | 'SMASH!!!' | null, 'ui' | 'perfect' | null][] = [[2200, '3', 'ui'], [2950, '2', 'ui'], [3700, '1', 'ui'], [4450, 'SMASH!!!', 'perfect'], [5150, null, null]]
    const timer = setInterval(() => {
      const now = performance.now()
      const dt = Math.min(80, Math.max(0, now - last))
      last = now
      const st = get()
      if ((useGameStore as any)._matchSeq !== matchSeq || st.phase !== 'playing' || st.countdown === null) { clearInterval(timer); return }
      if (st.paused) return
      elapsed += dt
      if (!revealed && elapsed >= 520) {
        revealed = true
        sfx('vsReveal')
      }
      while (step < steps.length && elapsed >= steps[step][0]) {
        const [, cd, snd] = steps[step++]
        set({ countdown: cd })
        if (snd) sfx(snd)
      }
      if (step >= steps.length) clearInterval(timer)
    }, 40)
  },
  // 時間到平手 → Sudden Death：像重新開局一樣 3-2-1，最後顯示 SUDDEN DEATH（人物回到出生點、分數保留）
  startSuddenDeathCountdown: () => {
    const matchSeq = ++_matchSeqCounter
    ; (useGameStore as any)._matchSeq = matchSeq
    set({ countdown: '3' })
    sfx('ui')
    let elapsed = 0, last = performance.now(), step = 0
    const steps: [number, '2' | '1' | 'SUDDEN DEATH' | null, 'ui' | 'boom' | null][] = [[750, '2', 'ui'], [1500, '1', 'ui'], [2250, 'SUDDEN DEATH', 'boom'], [3100, null, null]]
    const timer = setInterval(() => {
      const now = performance.now()
      const dt = Math.min(80, Math.max(0, now - last))
      last = now
      const st = get()
      if ((useGameStore as any)._matchSeq !== matchSeq || st.phase !== 'playing' || st.countdown === null) { clearInterval(timer); return }
      if (st.paused) return
      elapsed += dt
      while (step < steps.length && elapsed >= steps[step][0]) {
        const [, cd, snd] = steps[step++]
        set({ countdown: cd })
        if (snd) sfx(snd)
      }
      if (step >= steps.length) clearInterval(timer)
    }, 40)
  },
  endMatch: (w) => {
    cancelUltSpeech()
    set({ phase: 'ended', winner: w, paused: false, ultCutin: null, fatalFlash: null, screenFx: null, countdown: null, gameFinish: null })
  },
  toMenu: () => {
    cancelUltSpeech()
    set({ phase: 'menu', winner: null, paused: false, ultCutin: null, fatalFlash: null, screenFx: null, countdown: null, gameFinish: null })
  },
  publishUi: (ui) => set({ ui }),
  toggleDebug: () => set((s) => ({ showDebug: !s.showDebug })),
}))

export function getActiveFighterIds(): FighterId[] {
  return ALL_FIGHTER_IDS.slice(0, useGameStore.getState().playerCount)
}

export function isAlly(a: FighterId, b: FighterId): boolean {
  if (a === b) return true
  const s = useGameStore.getState()
  return s.teamMode && s.teams[a] === s.teams[b]
}
