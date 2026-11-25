import {
  emitControlsUpdated,
  getAllSavedPadMaps,
  getCustomKeyBinds,
  getManualAssign,
  setAllSavedPadMaps,
  setCustomKeyBinds,
  setManualAssign,
  useRumbleStore,
  type KeyAction,
  type PadMap,
} from './input'
import { registerControlsRestoreHandler, useProfileStore } from './profile'
import type { FighterId } from './types'

export const TOUCH_LAYOUT_KEY = 'smash.touchLayout.v1'
export const CONTROL_PRESETS_KEY = 'smash.controlpresets.v1'
export const ACTIVE_CONTROLS_KEY = 'smash.activeControls.v1'

export interface TouchLayoutSnapshot {
  off: Record<string, { x: number; y: number }>
  sz: Record<string, number>
  size: number
}

export interface SavedControlsSnapshot {
  keybinds: Partial<Record<KeyAction, string>>
  padMaps: Record<string, PadMap>
  manualAssign: Record<number, number> | null
  rumbleOn: boolean
  rumblePerPad: Partial<Record<FighterId, boolean>>
  touchLayout: TouchLayoutSnapshot
}

export interface ControlPresetSlot {
  name?: string
  savedAt: number
  data: SavedControlsSnapshot
}

function readTouchLayout(): TouchLayoutSnapshot {
  try {
    const d = JSON.parse(localStorage.getItem(TOUCH_LAYOUT_KEY) ?? '{}')
    return {
      off: d.off && typeof d.off === 'object' ? d.off : {},
      sz: d.sz && typeof d.sz === 'object' ? d.sz : {},
      size: Math.min(1.5, Math.max(0.6, Number(d.size) || 1)),
    }
  } catch {
    return { off: {}, sz: {}, size: 1 }
  }
}

export function captureControlsSnapshot(): SavedControlsSnapshot {
  const rumble = useRumbleStore.getState()
  return {
    keybinds: getCustomKeyBinds(),
    padMaps: getAllSavedPadMaps(),
    manualAssign: getManualAssign() ? { ...getManualAssign()! } : null,
    rumbleOn: rumble.on,
    rumblePerPad: { ...rumble.perPad },
    touchLayout: readTouchLayout(),
  }
}

export function applyControlsSnapshot(raw: unknown): boolean {
  if (!raw || typeof raw !== 'object') return false
  const snap = raw as Partial<SavedControlsSnapshot>
  if (snap.keybinds && typeof snap.keybinds === 'object') {
    setCustomKeyBinds(snap.keybinds)
  }
  if (snap.padMaps && typeof snap.padMaps === 'object') {
    setAllSavedPadMaps(snap.padMaps)
  }
  if ('manualAssign' in snap) {
    const ma = snap.manualAssign
    setManualAssign(ma && typeof ma === 'object' ? ma : null)
  }
  if (typeof snap.rumbleOn === 'boolean' || (snap.rumblePerPad && typeof snap.rumblePerPad === 'object')) {
    const cur = useRumbleStore.getState()
    cur.replaceAll(
      typeof snap.rumbleOn === 'boolean' ? snap.rumbleOn : cur.on,
      snap.rumblePerPad && typeof snap.rumblePerPad === 'object' ? snap.rumblePerPad : cur.perPad,
    )
  }
  if (snap.touchLayout && typeof snap.touchLayout === 'object') {
    try {
      const clean: TouchLayoutSnapshot = {
        off: snap.touchLayout.off && typeof snap.touchLayout.off === 'object' ? snap.touchLayout.off : {},
        sz: snap.touchLayout.sz && typeof snap.touchLayout.sz === 'object' ? snap.touchLayout.sz : {},
        size: Math.min(1.5, Math.max(0.6, Number(snap.touchLayout.size) || 1)),
      }
      localStorage.setItem(TOUCH_LAYOUT_KEY, JSON.stringify(clean))
    } catch { /* ignore */ }
  }
  try {
    localStorage.setItem(ACTIVE_CONTROLS_KEY, JSON.stringify(captureControlsSnapshot()))
  } catch { /* ignore */ }
  emitControlsUpdated()
  return true
}

/** 將目前全部按鈕／手把／觸控配置正式儲存至本機與玩家帳號存檔 */
export function saveActiveControls(): SavedControlsSnapshot {
  const snap = captureControlsSnapshot()
  try {
    localStorage.setItem(ACTIVE_CONTROLS_KEY, JSON.stringify(snap))
  } catch { /* ignore */ }
  try {
    useProfileStore.getState().saveControls(snap)
  } catch { /* ignore */ }
  emitControlsUpdated()
  return snap
}

export function loadControlPresets(): (ControlPresetSlot | null)[] {
  try {
    const v = JSON.parse(localStorage.getItem(CONTROL_PRESETS_KEY) ?? '[]')
    return Array.from({ length: 5 }, (_, i) => {
      const item = v?.[i]
      return item && typeof item === 'object' && item.data ? (item as ControlPresetSlot) : null
    })
  } catch {
    return Array(5).fill(null)
  }
}

export function persistControlPresets(slots: (ControlPresetSlot | null)[]) {
  try {
    localStorage.setItem(CONTROL_PRESETS_KEY, JSON.stringify(slots))
  } catch { /* ignore */ }
}

export function saveControlPreset(slotIdx: number, customName?: string): (ControlPresetSlot | null)[] {
  const slots = loadControlPresets()
  const data = saveActiveControls()
  const existingName = slots[slotIdx]?.name
  const trimmed = (customName ?? existingName ?? '').trim().slice(0, 14)
  slots[slotIdx] = {
    ...(trimmed ? { name: trimmed } : {}),
    savedAt: Date.now(),
    data,
  }
  persistControlPresets(slots)
  return slots
}

export function applyControlPreset(slotIdx: number): boolean {
  const slots = loadControlPresets()
  const slot = slots[slotIdx]
  if (!slot?.data) return false
  const ok = applyControlsSnapshot(slot.data)
  if (ok) saveActiveControls()
  return ok
}

export function deleteControlPreset(slotIdx: number): (ControlPresetSlot | null)[] {
  const slots = loadControlPresets()
  slots[slotIdx] = null
  persistControlPresets(slots)
  return slots
}

export function renameControlPreset(slotIdx: number, name: string): (ControlPresetSlot | null)[] {
  const slots = loadControlPresets()
  const cur = slots[slotIdx]
  if (cur) {
    const clean = name.trim().slice(0, 14)
    slots[slotIdx] = { ...cur, name: clean || undefined }
    persistControlPresets(slots)
  }
  return slots
}

registerControlsRestoreHandler((controls) => {
  applyControlsSnapshot(controls)
})
