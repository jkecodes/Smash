import { useEffect } from 'react'
import { sfx } from '../game/audio'
import { tc } from '../game/content'
import { useLangStore } from '../game/i18n'
import { latestTrajectoryDebug } from '../game/combatPhysics'
import { resetSimStage } from '../game/sim'
import type { StageForm } from '../game/stages'
import { getActiveFighterIds, useGameStore } from '../game/store'
import { useTrainingStore, type DummyBehavior } from '../game/training'

const DUMMY_LABELS: { id: DummyBehavior; label: string }[] = [
  { id: 'stand', label: '站立不動' },
  { id: 'jump', label: '連續跳躍' },
  { id: 'evade', label: '受擊即空閃（測真連）' },
  { id: 'shield', label: '舉盾反擊（OOS）' },
  { id: 'di_random', label: '隨機 DI（±18°）' },
  { id: 'cpu', label: '正常 AI 對戰' },
]

/**
 * 訓練模式抬頭面板（真連段計數器＋招式幀數＋DI 角度差）與右側滑出式半透明速控選單（不暫停戰鬥）
 */
export function TrainingModeOverlay() {
  useLangStore((st) => st.lang)
  const enabled = useTrainingStore((s) => s.enabled)
  const drawerOpen = useTrainingStore((s) => s.drawerOpen)
  const setDrawerOpen = useTrainingStore((s) => s.setDrawerOpen)
  const dummyMode = useTrainingStore((s) => s.dummyMode)
  const setDummyMode = useTrainingStore((s) => s.setDummyMode)
  const lockDamage = useTrainingStore((s) => s.lockDamage)
  const setLockDamage = useTrainingStore((s) => s.setLockDamage)
  const fixedDamage = useTrainingStore((s) => s.fixedDamage)
  const setFixedDamage = useTrainingStore((s) => s.setFixedDamage)
  const gameSpeed = useTrainingStore((s) => s.gameSpeed)
  const setGameSpeed = useTrainingStore((s) => s.setGameSpeed)
  const stepOneFrame = useTrainingStore((s) => s.stepOneFrame)
  const showHitboxes = useTrainingStore((s) => s.showHitboxes)
  const setShowHitboxes = useTrainingStore((s) => s.setShowHitboxes)
  const showTrajectory = useTrainingStore((s) => s.showTrajectory)
  const setShowTrajectory = useTrainingStore((s) => s.setShowTrajectory)
  const trueCombo = useTrainingStore((s) => s.trueCombo)
  const comboActive = useTrainingStore((s) => s.comboActive)
  const lastMove = useTrainingStore((s) => s.lastMove)
  const savedState = useTrainingStore((s) => s.savedState)
  const savePosition = useTrainingStore((s) => s.savePosition)
  const loadPosition = useTrainingStore((s) => s.loadPosition)

  const phase = useGameStore((s) => s.phase)
  const paused = useGameStore((s) => s.paused)
  const stageForm = useGameStore((s) => s.stageForm)
  const setStageForm = useGameStore((s) => s.setStageForm)

  // 快捷鍵：K 存站位快照、L 讀取站位還原、N 單幀步進
  useEffect(() => {
    if (!enabled || phase !== 'playing') return
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName
      if (tag === 'INPUT' || tag === 'TEXTAREA') return
      if (e.code === 'KeyL') {
        e.preventDefault()
        loadPosition()
      } else if (e.code === 'KeyN') {
        e.preventDefault()
        stepOneFrame()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [enabled, phase, loadPosition, stepOneFrame])

  if (!enabled || phase !== 'playing' || paused) return null

  const morphStage = (f: StageForm) => {
    sfx('ui')
    setStageForm(f)
    resetSimStage()
  }

  const grantUltAll = () => {
    sfx('ultReady')
    const gs = useGameStore.getState()
    for (const id of getActiveFighterIds()) {
      if (gs.fighters[id]) gs.fighters[id].ultReady = true
    }
  }

  const diDeg = latestTrajectoryDebug.active ? latestTrajectoryDebug.angleDeltaDeg : 0

  return (
    <>
      {/* 左上幀數與真連段面板 */}
      <div className="pointer-events-auto absolute left-3 top-14 z-30 flex flex-col gap-1.5 rounded-xl border border-yellow-300/35 bg-black/80 px-3 py-2 text-xs text-white backdrop-blur-md shadow-xl">
        <div className="flex items-center gap-3">
          <span className="rounded bg-yellow-300 px-1.5 py-0.5 text-[10px] font-black tracking-wider text-black">
            {tc('訓練模式')}
          </span>
          <div className="flex items-baseline gap-1">
            <span className="text-[11px] font-bold text-zinc-400">{tc('真連段')}</span>
            <span
              className={`font-display text-xl font-black tabular-nums ${
                comboActive && trueCombo > 0 ? 'text-amber-400' : 'text-zinc-500'
              }`}
            >
              {trueCombo}
            </span>
          </div>
          {showTrajectory && Math.abs(diDeg) >= 0.5 && (
            <span className="rounded border border-sky-400/40 bg-sky-500/15 px-1.5 py-0.5 text-[10px] font-bold text-sky-300">
              DI {diDeg > 0 ? '+' : ''}{diDeg.toFixed(1)}°
            </span>
          )}
        </div>

        {lastMove && (
          <div className="flex flex-wrap items-center gap-2 border-t border-white/10 pt-1 text-[11px] text-zinc-300">
            <span className="max-w-[9rem] truncate font-bold text-white">{tc(lastMove.name)}</span>
            <span>{tc('前搖')} <strong className="text-yellow-300">{lastMove.startupF}F</strong></span>
            <span>{tc('持續')} <strong className="text-emerald-300">{lastMove.activeF}F</strong></span>
            <span>{tc('收招')} <strong className="text-rose-300">{lastMove.recoveryF}F</strong></span>
          </div>
        )}

        <div className="flex items-center gap-1.5 pt-0.5">
          <button
            type="button"
            onClick={savePosition}
            className="rounded border border-white/20 bg-white/10 px-2 py-0.5 text-[11px] font-bold hover:border-yellow-300 hover:text-yellow-300"
          >
            {tc('存站位')}
          </button>
          <button
            type="button"
            disabled={!savedState}
            onClick={loadPosition}
            className="rounded border border-white/20 bg-white/10 px-2 py-0.5 text-[11px] font-bold hover:border-yellow-300 hover:text-yellow-300 disabled:opacity-35"
          >
            {tc('讀站位 (L)')}
          </button>
          <button
            type="button"
            onClick={() => { sfx('ui'); setDrawerOpen(!drawerOpen) }}
            className="rounded bg-yellow-300 px-2.5 py-0.5 text-[11px] font-black text-black hover:bg-yellow-200"
          >
            {drawerOpen ? tc('收起面板') : tc('訓練設定')}
          </button>
        </div>
      </div>

      {/* 右側滑出式半透明速控側邊欄（不暫停對戰） */}
      {drawerOpen && (
        <div className="pointer-events-auto absolute right-2 top-14 bottom-16 z-40 flex w-72 sm:w-80 flex-col gap-2.5 overflow-y-auto rounded-xl border border-yellow-300/50 bg-black/88 p-3.5 text-xs text-white backdrop-blur-md shadow-2xl">
          <div className="flex items-center justify-between border-b border-white/15 pb-2">
            <span className="text-sm font-black text-yellow-300">{tc('訓練速控選單')}</span>
            <button
              type="button"
              onClick={() => { sfx('ui'); setDrawerOpen(false) }}
              className="rounded border border-white/25 px-2 py-0.5 text-[11px] font-bold text-white hover:border-yellow-300"
            >
              {tc('關閉')}
            </button>
          </div>

          {/* 1. 假人傷害固定鎖 */}
          <div className="space-y-1.5 rounded-lg border border-white/10 bg-zinc-950/90 p-2.5">
            <div className="flex items-center justify-between">
              <span className="font-black text-zinc-200">{tc('假人傷害 %（{n}%）', { n: fixedDamage })}</span>
              <button
                type="button"
                onClick={() => { sfx('ui'); setLockDamage(!lockDamage) }}
                className={`rounded px-2 py-0.5 text-[11px] font-black ${
                  lockDamage ? 'bg-yellow-300 text-black' : 'border border-white/20 bg-white/10 text-zinc-300'
                }`}
              >
                {lockDamage ? tc('已鎖定 %') : tc('鎖定 %')}
              </button>
            </div>
            <input
              type="range"
              min={0}
              max={300}
              step={5}
              value={fixedDamage}
              onChange={(e) => setFixedDamage(Number(e.target.value))}
              className="w-full accent-yellow-300"
            />
            <div className="flex gap-1">
              {[0, 40, 85, 115, 150].map((v) => (
                <button
                  key={v}
                  type="button"
                  onClick={() => { sfx('ui'); setFixedDamage(v) }}
                  className="flex-1 rounded border border-white/15 bg-white/5 py-0.5 text-[10px] font-bold hover:border-yellow-300"
                >
                  {v}%
                </button>
              ))}
            </div>
          </div>

          {/* 2. 遊戲速度倍率 & 單幀步進 */}
          <div className="space-y-1.5 rounded-lg border border-white/10 bg-zinc-950/90 p-2.5">
            <div className="font-black text-zinc-200">{tc('遊戲速度倍率')}</div>
            <div className="grid grid-cols-4 gap-1">
              {([1, 0.5, 0.25] as const).map((sp) => (
                <button
                  key={sp}
                  type="button"
                  onClick={() => { sfx('ui'); setGameSpeed(sp) }}
                  className={`rounded py-1 font-black ${
                    gameSpeed === sp ? 'bg-yellow-300 text-black' : 'border border-white/15 bg-white/5 text-zinc-300'
                  }`}
                >
                  {sp}x
                </button>
              ))}
              <button
                type="button"
                onClick={() => { sfx('ui'); stepOneFrame() }}
                className={`rounded py-1 font-black ${
                  gameSpeed === 0 ? 'bg-yellow-300 text-black' : 'border border-white/15 bg-white/5 text-yellow-200'
                }`}
              >
                +1F
              </button>
            </div>
          </div>

          {/* 3. 假人行為模式 */}
          <div className="space-y-1.5 rounded-lg border border-white/10 bg-zinc-950/90 p-2.5">
            <div className="font-black text-zinc-200">{tc('假人行為（CPU Dummy）')}</div>
            <div className="grid grid-cols-2 gap-1">
              {DUMMY_LABELS.map((d) => (
                <button
                  key={d.id}
                  type="button"
                  onClick={() => { sfx('ui'); setDummyMode(d.id) }}
                  className={`rounded px-2 py-1 text-left text-[11px] font-bold ${
                    dummyMode === d.id ? 'bg-yellow-300 text-black font-black' : 'border border-white/15 bg-white/5 text-zinc-300'
                  }`}
                >
                  {tc(d.label)}
                </button>
              ))}
            </div>
          </div>

          {/* 4. 判定框與擊飛拋物線顯示 */}
          <div className="space-y-1.5 rounded-lg border border-white/10 bg-zinc-950/90 p-2.5">
            <div className="font-black text-zinc-200">{tc('視覺除錯輔助')}</div>
            <div className="flex gap-1.5">
              <button
                type="button"
                onClick={() => { sfx('ui'); setShowHitboxes(!showHitboxes) }}
                className={`flex-1 rounded py-1 font-bold ${
                  showHitboxes ? 'bg-yellow-300 text-black font-black' : 'border border-white/15 bg-white/5 text-zinc-300'
                }`}
              >
                {tc('判定框 Hitbox')}
              </button>
              <button
                type="button"
                onClick={() => { sfx('ui'); setShowTrajectory(!showTrajectory) }}
                className={`flex-1 rounded py-1 font-bold ${
                  showTrajectory ? 'bg-yellow-300 text-black font-black' : 'border border-white/15 bg-white/5 text-zinc-300'
                }`}
              >
                {tc('DI 雙軌跡線')}
              </button>
            </div>
          </div>

          {/* 5. 一鍵切換場地型態 & 補滿大招 */}
          <div className="space-y-1.5 rounded-lg border border-white/10 bg-zinc-950/90 p-2.5">
            <div className="font-black text-zinc-200">{tc('場地拓撲切換')}</div>
            <div className="grid grid-cols-3 gap-1">
              {([
                ['normal', '一般'],
                ['battlefield', '戰場'],
                ['omega', '終點'],
              ] as const).map(([f, lbl]) => (
                <button
                  key={f}
                  type="button"
                  onClick={() => morphStage(f)}
                  className={`rounded py-1 font-bold ${
                    stageForm === f ? 'bg-yellow-300 text-black font-black' : 'border border-white/15 bg-white/5 text-zinc-300'
                  }`}
                >
                  {tc(lbl)}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={grantUltAll}
              className="mt-1.5 w-full rounded bg-yellow-300 py-1.5 font-black text-black hover:bg-yellow-200"
            >
              {tc('全員賦予最終大招')}
            </button>
          </div>
        </div>
      )}
    </>
  )
}
