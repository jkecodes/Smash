/**
 * 槍械角色的彈藥系統：每種彈種有各自的彈匣（切換彈種不會浪費子彈），彈匣打空會自動填彈（填彈中不能開槍）。
 * 目前套用在 Lycoris Recoil 的千束與瀧奈。HUD 玩家框顯示彈種與剩餘彈數。
 */
export interface AmmoType { name: string; color: string; mag: number; reloadMs: number }

export const AMMO: Record<string, AmmoType[]> = {
  chisato: [
    { name: '橡膠彈', color: '#fecaca', mag: 7, reloadMs: 1200 },
    { name: '霰彈', color: '#fdba74', mag: 6, reloadMs: 1600 },
    { name: '閃光彈', color: '#fffbeb', mag: 3, reloadMs: 1800 },
  ],
  // NIKKE：單一彈匣，每個武器招式各吃不同數量的彈藥（見 COSTS），打光自動填彈
  rapi: [{ name: '步槍彈匣', color: '#fca5a5', mag: 30, reloadMs: 2000 }],
  anis: [{ name: '榴彈彈倉', color: '#fdba74', mag: 12, reloadMs: 2200 }],
  neon: [{ name: '霰彈彈匣', color: '#38bdf8', mag: 9, reloadMs: 1820 }],
  syuen: [{ name: '試作彈匣', color: '#e879f9', mag: 15, reloadMs: 1700 }],
  siren: [{ name: '泡泡彈匣', color: '#2dd4bf', mag: 36, reloadMs: 1750 }],
  takina: [
    { name: '消音彈', color: '#93c5fd', mag: 10, reloadMs: 1300 },
    { name: '穿甲彈', color: '#fde047', mag: 5, reloadMs: 1500 },
    { name: '拘束彈', color: '#c4b5fd', mag: 4, reloadMs: 1700 },
  ],
}

export interface AmmoState { char: string; type: number; mags: number[]; reload: number; swap?: boolean }
export const ammoStates: Record<string, AmmoState> = {}

/** 連線同步：彈藥 */
export const netExportAmmo = () => Object.fromEntries(Object.entries(ammoStates).map(([k, v]) => [k, { ...v, reload: Math.round(v.reload) }]))
export function netImportAmmo(d: any) {
  if (!d) return
  for (const k of Object.keys(ammoStates)) if (!d[k]) delete ammoStates[k]
  for (const [k, v] of Object.entries(d)) ammoStates[k] = v as AmmoState
}

export const hasAmmo = (charId: string) => !!AMMO[charId]

export function getAmmo(fid: string, charId: string): AmmoState | null {
  const types = AMMO[charId]
  if (!types) return null
  let s = ammoStates[fid]
  if (!s || s.char !== charId) s = ammoStates[fid] = { char: charId, type: 0, mags: types.map((t) => t.mag), reload: 0 }
  return s
}

export const currentType = (s: AmmoState) => AMMO[s.char][s.type]

/** 消耗一發；打空時自動開始填彈。回傳是否成功開槍 */
export function spendAmmo(s: AmmoState): boolean {
  if (s.reload > 0 || s.mags[s.type] <= 0) return false
  s.mags[s.type]--
  if (s.mags[s.type] <= 0) { s.reload = currentType(s).reloadMs; s.swap = false }
  return true
}

export function startReload(s: AmmoState) {
  if (s.reload > 0 || s.mags[s.type] >= currentType(s).mag) return
  s.reload = currentType(s).reloadMs
  s.swap = false
}

/** 切換彈種：換彈匣固定要約 2 秒（填彈中切換也一樣重新計 2 秒）；換上去的彈匣如果是空的，會在這段時間裡順便填滿 */
export const SWAP_MS = 2000
export function cycleAmmo(s: AmmoState) {
  s.type = (s.type + 1) % AMMO[s.char].length
  s.swap = s.mags[s.type] > 0 // 彈匣還有子彈＝只是換彈種，結束後不補彈；空的＝一併填滿
  s.reload = Math.max(SWAP_MS, s.mags[s.type] <= 0 ? currentType(s).reloadMs : 0)
}

export function stepAmmo(dt: number) {
  for (const s of Object.values(ammoStates)) {
    if (s.reload <= 0) continue
    s.reload -= dt * 1000
    if (s.reload <= 0) { s.reload = 0; if (!s.swap) s.mags[s.type] = currentType(s).mag; s.swap = false }
  }
}

export function resetAmmo() {
  for (const k of Object.keys(ammoStates)) delete ammoStates[k]
}

/** NIKKE 角色：各招式消耗的彈藥數（沒列出的招式不耗彈，例如大招） */
export const COSTS: Record<string, number> = {
  'rapi.a1': 1, 'rapi.a2': 1, 'rapi.s1': 4, 'rapi.side': 3, 'rapi.up': 3, 'rapi.down': 5, 'rapi.s2': 8,
  'anis.a1': 1, 'anis.a2': 1, 'anis.s1': 2, 'anis.side': 2, 'anis.up': 2, 'anis.down': 3, 'anis.s2': 5,
  'neon.a1': 1, 'neon.a2': 1, 'neon.s1': 2, 'neon.side': 2, 'neon.up': 1, 'neon.down': 2, 'neon.s2': 4,
  'syuen.a1': 1, 'syuen.a2': 1, 'syuen.s1': 3, 'syuen.side': 2, 'syuen.up': 1, 'syuen.down': 3, 'syuen.s2': 5,
  'siren.a1': 1, 'siren.a2': 1, 'siren.s1': 4, 'siren.side': 3, 'siren.up': 2, 'siren.down': 4, 'siren.s2': 6,
}
/** 這招現在能不能出：填彈中、或彈匣空了都不能 */
export function ammoAllows(fid: string, charId: string, skillId: string): boolean {
  if (!COSTS[skillId]) return true
  const s = getAmmo(fid, charId)
  if (!s) return true
  if (s.reload > 0) return false
  if (s.mags[0] <= 0) { s.reload = currentType(s).reloadMs; s.swap = false; return false }
  return true
}
/** 出招時扣彈；彈匣打空就自動開始填彈 */
export function ammoConsume(fid: string, charId: string, skillId: string) {
  const cost = COSTS[skillId]
  if (!cost) return
  const s = getAmmo(fid, charId)
  if (!s || s.reload > 0) return
  s.mags[0] = Math.max(0, s.mags[0] - cost)
  if (s.mags[0] <= 0) { s.reload = currentType(s).reloadMs; s.swap = false }
}
