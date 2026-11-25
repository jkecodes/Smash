import { create } from 'zustand'
import { sfx } from './audio'
import { runtime } from './runtime'
import { netExportSteve, netImportSteve } from './skills/steveBlocks'
import { getActiveFighterIds, useGameStore } from './store'
import type { InputFrame } from './input'
import type { Btn, FighterId } from './types'

export type DummyBehavior = 'stand' | 'jump' | 'evade' | 'shield' | 'di_random' | 'cpu'

interface FighterSnapshot {
  pos: [number, number, number]
  vel: [number, number, number]
  damage: number
  facing: [number, number]
  ultReady: boolean
  shield: number
}

export interface TrainingState {
  enabled: boolean
  drawerOpen: boolean
  dummyMode: DummyBehavior
  lockDamage: boolean
  fixedDamage: number
  gameSpeed: 1 | 0.5 | 0.25 | 0
  stepTokens: number
  showHitboxes: boolean
  showTrajectory: boolean
  trueCombo: number
  comboActive: boolean
  lastMove: { name: string; startupF: number; activeF: number; recoveryF: number; damage: number } | null
  savedState: { fighters: Partial<Record<FighterId, FighterSnapshot>>; steve: any } | null
  setEnabled(v: boolean): void
  setDrawerOpen(v: boolean): void
  setDummyMode(m: DummyBehavior): void
  setLockDamage(v: boolean): void
  setFixedDamage(n: number): void
  setGameSpeed(s: 1 | 0.5 | 0.25 | 0): void
  stepOneFrame(): void
  setShowHitboxes(v: boolean): void
  setShowTrajectory(v: boolean): void
  savePosition(): void
  loadPosition(): void
}

export const useTrainingStore = create<TrainingState>((set, get) => ({
  enabled: false,
  drawerOpen: false,
  dummyMode: 'stand',
  lockDamage: false,
  fixedDamage: 100,
  gameSpeed: 1,
  stepTokens: 0,
  showHitboxes: true,
  showTrajectory: true,
  trueCombo: 0,
  comboActive: false,
  lastMove: null,
  savedState: null,
  setEnabled: (enabled) => {
    set({ enabled, drawerOpen: false })
    useGameStore.setState({ showDebug: enabled ? get().showHitboxes : false })
  },
  setDrawerOpen: (drawerOpen) => set({ drawerOpen }),
  setDummyMode: (dummyMode) => set({ dummyMode }),
  setLockDamage: (lockDamage) => set({ lockDamage }),
  setFixedDamage: (n) => {
    const v = Math.max(0, Math.min(300, Math.round(n)))
    set({ fixedDamage: v })
    if (get().enabled) {
      const gs = useGameStore.getState()
      for (const id of getActiveFighterIds()) {
        if (id !== 'p1' && gs.fighters[id]) gs.fighters[id].damage = v
      }
    }
  },
  setGameSpeed: (gameSpeed) => set({ gameSpeed }),
  stepOneFrame: () => set((s) => ({ gameSpeed: 0, stepTokens: s.stepTokens + 1 })),
  setShowHitboxes: (showHitboxes) => {
    set({ showHitboxes })
    if (get().enabled) useGameStore.setState({ showDebug: showHitboxes })
  },
  setShowTrajectory: (showTrajectory) => set({ showTrajectory }),
  savePosition: () => {
    const gs = useGameStore.getState()
    if (gs.phase !== 'playing') return
    const fighters: Partial<Record<FighterId, FighterSnapshot>> = {}
    for (const id of getActiveFighterIds()) {
      const f = gs.fighters[id]
      if (!f) continue
      fighters[id] = {
        pos: [...f.pos],
        vel: [...f.vel],
        damage: f.damage,
        facing: [...f.facing],
        ultReady: f.ultReady,
        shield: f.shield,
      }
    }
    set({ savedState: { fighters, steve: netExportSteve() } })
    sfx('ui')
  },
  loadPosition: () => {
    const snap = get().savedState
    const gs = useGameStore.getState()
    if (!snap || gs.phase !== 'playing') return
    for (const id of getActiveFighterIds()) {
      const s = snap.fighters[id]
      const f = gs.fighters[id]
      const rb = runtime.bodies[id]
      if (!s || !f) continue
      f.pos = [...s.pos]
      f.vel = [...s.vel]
      f.damage = s.damage
      f.facing = [...s.facing]
      f.ultReady = s.ultReady
      f.shield = s.shield
      f.hitstunMs = 0
      f.fsm = 'IDLE'
      f.skill = null
      f.jumpsLeft = 2
      f.airDodgeUsed = false
      f.upSpecialUsed = 0
      if (rb) {
        rb.setEnabled(true)
        rb.setTranslation({ x: s.pos[0], y: s.pos[1], z: 0 }, true)
        rb.setLinvel({ x: s.vel[0], y: s.vel[1], z: 0 }, true)
      }
    }
    if (snap.steve) netImportSteve(snap.steve)
    sfx('select')
  },
}))

const prevDummyHeld: Record<string, Record<Btn, boolean>> = {}
const dummyWasHitstun: Record<string, boolean> = {}
const dummyShieldHitAt: Record<string, number> = {}

export function noteDummyShieldHit(id: FighterId) {
  dummyShieldHitAt[id] = performance.now()
}

/** 產生訓練模式假人（CPU Dummy）的精準反制測試輸入 */
export function computeTrainingDummyInput(id: FighterId): InputFrame | null {
  const tr = useTrainingStore.getState()
  if (!tr.enabled || tr.dummyMode === 'cpu') return null
  const gs = useGameStore.getState()
  const f = gs.fighters[id]
  const p1 = gs.fighters.p1
  if (!f) return null

  const held: Record<Btn, boolean> = {
    jump: false, attack: false, skill1: false, skill2: false, ult: false, shield: false, grab: false,
  }
  let moveX = 0
  let moveY = 0

  // 簡單場外自動回場，避免假人掉下懸崖還要等重生
  const stgHalfX = 12
  if (Math.abs(f.pos[0]) > stgHalfX && !f.grounded) {
    moveX = f.pos[0] > 0 ? -1 : 1
    if (f.vel[1] < -2 && f.jumpsLeft > 0) held.jump = true
    else if (f.pos[1] < 0 && f.upSpecialUsed === 0) { moveY = 1; held.skill1 = true }
  } else {
    const mode = tr.dummyMode
    if (mode === 'jump') {
      if (f.grounded) held.jump = true
    } else if (mode === 'evade') {
      // 受擊硬直結束的第 1 幀立刻輸入空中閃避／地面閃避，精準檢測是否為「真連段（True Combo）」
      if (f.hitstunMs > 0) {
        dummyWasHitstun[id] = true
      } else if (dummyWasHitstun[id]) {
        dummyWasHitstun[id] = false
        held.shield = true
        moveX = p1 && p1.pos[0] < f.pos[0] ? 1 : -1
      }
    } else if (mode === 'shield') {
      const sinceBlock = performance.now() - (dummyShieldHitAt[id] ?? 0)
      if (sinceBlock < 220) {
        // Out of Shield Punish：擋下攻擊後立刻放盾反擊最快普攻
        held.shield = false
        held.attack = true
        if (p1) moveX = Math.sign(p1.pos[0] - f.pos[0]) * 0.25
      } else {
        held.shield = true
      }
    } else if (mode === 'di_random') {
      if (f.hitstunMs > 0 || runtime.hitstopMs > 0) {
        const seed = Math.floor(performance.now() / 120) + id.charCodeAt(1)
        moveX = Math.cos(seed * 2.1)
        moveY = Math.sin(seed * 2.1)
      }
    }
  }

  const prev = (prevDummyHeld[id] ??= {
    jump: false, attack: false, skill1: false, skill2: false, ult: false, shield: false, grab: false,
  })
  const pressed = {} as Record<Btn, boolean>
  for (const k of Object.keys(held) as Btn[]) {
    pressed[k] = held[k] && !prev[k]
    prev[k] = held[k]
  }
  return { moveX, moveY, held, pressed }
}
