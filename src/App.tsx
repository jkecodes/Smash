import './game/skills' // 註冊所有招式
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { Physics } from '@react-three/rapier'
import { useGameStore } from './game/store'
import { type ScreenFxKind } from './game/ultScene'
import { STAGES } from './game/stages'
import { isolatedStageManager } from './game/ai/IsolatedCinematicStageManager'
import { EdgeMarksProbe } from './components/EdgeMarks'
import { ClassmateUltEffects, DebugHitboxes, FinishZoomBackdrop, FxLayer, Projectiles, SmashBallView, Summons, Zones, FeatherMarks } from './components/Effects'
import { HUD } from './components/HUD'
import { IntroSplash } from './components/IntroSplash'
import { KnockbackSmokeAndSmearLayer, ShaderPrewarmer, TrainingTrajectoryOverlay } from './components/KnockbackFeelLayer'
import { RotateNotice } from './components/RotateNotice'
import { TrainingModeOverlay } from './components/TrainingModeUI'
import { Arena, CameraRig, Fighters, RespawnPlatforms3D, SimLoop, SmashChargeAuras3D, setScreenFxOverlayEl } from './components/World'
import { UltScene3D } from './components/UltScene3D'
import { CombatEffectsTransferGroup, DualSceneRenderController, UltCinematicStage3D } from './components/UltCinematicStage3D'
import { UltTransitionOverlay } from './components/UltTransitionOverlay'
import { UltStoryDialogueOverlay } from './components/UltStoryDialogueOverlay'
import { UltTriggerTelegraphLayer } from './components/UltTriggerTelegraphLayer'
import { UltPieces } from './components/UltPieces'
import { GRAVITY } from './game/constants'
import { installClickSounds } from './game/audio'
import { Component, useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from 'react'
import * as THREE from 'three'
import { qualityConfig, useQualityStore } from './game/quality'
import { WebGLCanvasBoundary, detectWebGLMode } from './components/WebGLSafe'
import { Canvas2DFallbackStage } from './components/Canvas2DFallbackStage'

/** 暫停畫面真・全場靜止控制器：停止 Three.Clock 並維持靜止畫面，解除暫停時從凍結毫秒無縫接續 */
function PauseFreezeController({ paused }: { paused: boolean }) {
  const { gl, scene, camera, clock } = useThree()
  const pausedClockRef = useRef(false)

  useEffect(() => {
    if (paused) {
      pausedClockRef.current = true
      clock.stop()
      let raf = 0
      const onResize = () => {
        cancelAnimationFrame(raf)
        raf = requestAnimationFrame(() => isolatedStageManager.renderFrame(gl, scene, camera))
      }
      window.addEventListener('resize', onResize)
      return () => {
        cancelAnimationFrame(raf)
        window.removeEventListener('resize', onResize)
      }
    } else if (pausedClockRef.current) {
      pausedClockRef.current = false
      // 絕不呼叫 clock.start() 以免重設 elapsedTime = 0；直接把 oldTime 撥回現在並恢復 running
      ;(clock as { oldTime: number }).oldTime = performance.now()
      clock.running = true
    }
  }, [paused, gl, scene, camera, clock])

  return null
}

/** 大招特寫期間暫時隱藏場上的彈幕、召喚物與爆炸特效，避免遮擋角色正面特寫鏡頭 */
function CutinSuppressedGroup({ children }: { children: ReactNode }) {
  const ref = useRef<THREE.Group>(null)
  useFrame(() => {
    if (!ref.current) return
    const cutin = useGameStore.getState().ultCutin
    ref.current.visible = !(cutin && performance.now() < cutin.until)
  })
  return <group ref={ref}>{children}</group>
}

const SCREEN_FX_FILTER: Record<ScreenFxKind, string> = {
  kaguraInk: 'grayscale(1) contrast(1.52) brightness(1.06)',
  monochrome: 'grayscale(1) contrast(1.3)',
  crimson: 'grayscale(0.78) contrast(1.42) sepia(0.32) hue-rotate(-48deg) saturate(2.35)',
  invert: 'invert(0.92) contrast(1.25)',
  sepia: 'sepia(0.38) contrast(1.18) saturate(1.15)',
  cyber: 'contrast(1.22) saturate(1.35)',
  letterbox: 'contrast(1.14) saturate(1.18)',
}

/** 依實際幀率自動調整解析度：掉到 48fps 以下就降一階、掉到 28fps 以下快速大降一階，穩定在 57fps 以上才慢慢升回去 */
function AdaptiveDprProbe({ min, max, onChange, active }: { min: number; max: number; onChange: (d: number) => void; active: boolean }) {
  const acc = useRef({ t: 0, n: 0, cur: max })
  useEffect(() => { acc.current = { t: 0, n: 0, cur: max }; onChange(max) }, [min, max, onChange])
  useFrame((_, dt) => {
    if (!active || min >= max) return
    const a = acc.current
    if (dt > 0.5) return // 切分頁、載入等暫停不算
    a.t += dt; a.n += 1
    if (a.t < 0.75) return
    const fps = a.n / a.t
    a.t = 0; a.n = 0
    if (fps < 28 && a.cur > min) { a.cur = Math.max(min, +(a.cur - 0.25).toFixed(2)); onChange(a.cur) }
    else if (fps < 48 && a.cur > min) { a.cur = Math.max(min, +(a.cur - 0.15).toFixed(2)); onChange(a.cur) }
    else if (fps > 57 && a.cur < max) { a.cur = Math.min(max, +(a.cur + 0.08).toFixed(2)); onChange(a.cur) }
  })
  return null
}

class AppErrorBoundary extends Component<{ children: ReactNode }, { error: string | null }> {
  state = { error: null as string | null }
  static getDerivedStateFromError(e: unknown) {
    return { error: e instanceof Error ? e.message : String(e) }
  }
  componentDidCatch(e: unknown) {
    console.error('[smash] UI/WebGL error recovered:', e)
  }
  render() {
    if (this.state.error) {
      return (
        <div className="flex h-full w-full flex-col items-center justify-center gap-4 bg-black p-6 text-center text-white">
          <div className="max-w-md rounded-xl border-2 border-yellow-300 bg-zinc-950 px-6 py-5 shadow-2xl">
            <div className="text-lg font-black text-yellow-300">畫面渲染發生異常</div>
            <p className="mt-2 break-all text-xs text-zinc-300">{this.state.error}</p>
            <div className="mt-4 flex justify-center gap-3">
              <button
                type="button"
                onClick={() => { useGameStore.getState().toMenu(); this.setState({ error: null }) }}
                className="rounded-lg bg-yellow-300 px-4 py-2 text-sm font-black text-black hover:bg-yellow-200"
              >
                回到選單
              </button>
              <button
                type="button"
                onClick={() => window.location.reload()}
                className="rounded-lg border border-white/25 bg-white/10 px-4 py-2 text-sm font-bold text-white hover:bg-white/20"
              >
                重新整理
              </button>
            </div>
          </div>
        </div>
      )
    }
    return this.props.children
  }
}

export default function App() {
  return (
    <AppErrorBoundary>
      <AppInner />
    </AppErrorBoundary>
  )
}

function AppInner() {
  const paused = useGameStore((s) => s.paused)
  const ultCutin = useGameStore((s) => s.ultCutin)
  const studioIsolated = useSyncExternalStore(
    (cb) => isolatedStageManager.subscribe(cb),
    () => isolatedStageManager.isStudioIsolatedHudHidden(),
  )
  const fatalFlash = useGameStore((s) => s.fatalFlash)
  const countdown = useGameStore((s) => s.countdown)
  const screenFx = useGameStore((s) => s.screenFx)
  const phase = useGameStore((s) => s.phase)
  const playerCount = useGameStore((s) => s.playerCount)
  const slowMo = useGameStore((s) => s.slowMo < 1)
  const stageId = useGameStore((s) => s.stageId)
  const stage = (STAGES[stageId] ?? STAGES.reimu)!
  const theme = stage.theme
  useEffect(() => { installClickSounds() }, [])

  // 濾鏡優先級衝突解決（Filter Priority Stack）：
  // 一旦觸發終結特寫紅黑濾鏡（fatalFlash?.kind === 'kill'），強制讓位給終結紅閃，避免兩個全螢幕濾鏡打架覆蓋
  const killScreenOverride = !!fatalFlash && fatalFlash.kind === 'kill' && performance.now() < fatalFlash.until
  const isDissolving = !!screenFx?.dissolvingAt
  const activeGlobalFilter = phase === 'playing' && screenFx && !screenFx.local && !killScreenOverride
    ? (isDissolving ? 'brightness(1.12) contrast(1.04)' : SCREEN_FX_FILTER[screenFx.kind])
    : 'none'
  const qLevel = useQualityStore((s) => s.level)
  const qc = qualityConfig(qLevel, playerCount)
  const [adaptiveDpr, setAdaptiveDpr] = useState(qc.dprMax)
  const [introDone, setIntroDone] = useState(false)
  const webglMode = detectWebGLMode()
  const isSoftGl = webglMode === 'software'
  const shouldMountCanvas = introDone && webglMode !== 'none' && (!isSoftGl || phase === 'playing')

  const noWebglBackdrop =
    phase === 'playing' ? (
      <Canvas2DFallbackStage />
    ) : (
      <div
        className="relative h-full w-full"
        style={{ background: `radial-gradient(circle at 50% 42%, ${theme.mainColor}44 0%, ${theme.bg} 72%)` }}
      />
    )

  const isBattleFrozen = phase === 'playing' && paused

  return (
    <div className="relative h-full w-full" style={{ backgroundColor: theme.bg }}>
      <div className={isBattleFrozen ? 'battle-paused h-full w-full' : 'h-full w-full'}>
      {phase !== 'ended' && (
        <div
          className={activeGlobalFilter !== 'none' ? 'h-full w-full transition-[filter] duration-300 ease-out' : 'h-full w-full'}
          style={activeGlobalFilter !== 'none' ? { filter: activeGlobalFilter } : undefined}
        >
          {!shouldMountCanvas ? noWebglBackdrop : (
            <WebGLCanvasBoundary fallback={noWebglBackdrop}>
              <Canvas
                frameloop={isBattleFrozen ? 'never' : 'always'}
                camera={{ position: [0, 8, 24], fov: 45 }}
                key={`aa${isSoftGl ? 0 : qc.aa ? 1 : 0}`}
                shadows={isSoftGl ? false : qc.shadows}
                dpr={isSoftGl ? 0.75 : phase !== 'playing' ? Math.min(1, qc.dprMax) : Math.min(adaptiveDpr, 1.5)}
                gl={{
                  powerPreference: isSoftGl ? 'default' : 'high-performance',
                  antialias: isSoftGl ? false : qc.aa,
                  stencil: false,
                  alpha: false,
                  failIfMajorPerformanceCaveat: false,
                  toneMapping: THREE.ACESFilmicToneMapping,
                  toneMappingExposure: 1.0,
                }}
                onCreated={({ gl }) => {
                  gl.setPixelRatio(isSoftGl ? 0.75 : Math.min(qc.dprMax, 1.5))
                  gl.domElement.addEventListener('webglcontextlost', (e) => { e.preventDefault() }, false)
                }}
              >
                <AdaptiveDprProbe min={qc.dprMin} max={qc.dprMax} onChange={setAdaptiveDpr} active={phase === 'playing' && !paused && !isSoftGl} />
                <color attach="background" args={[theme.bg]} />
                <fog attach="fog" args={[theme.fog, 58, 175]} />
                <ambientLight color={theme.ambientColor} intensity={theme.ambientIntensity} />
                <directionalLight
                  position={theme.dirLightPos}
                  color={theme.dirLightColor}
                  intensity={theme.dirLightIntensity}
                  castShadow={!isSoftGl && qc.shadows}
                  shadow-mapSize={!isSoftGl && qc.shadows ? [1024, 1024] : [512, 512]}
                  shadow-bias={-0.0005}
                  shadow-camera-left={-22}
                  shadow-camera-right={22}
                  shadow-camera-top={18}
                  shadow-camera-bottom={-8}
                  shadow-camera-near={1}
                  shadow-camera-far={65}
                />
                <hemisphereLight args={[theme.ambientColor, theme.mainColor, 0.72]} />
                <directionalLight position={[-theme.dirLightPos[0], 11, -14]} color={theme.accentColor} intensity={0.62} />
                <Physics gravity={[0, GRAVITY, 0]} timeStep="vary" paused={paused || phase !== 'playing' || countdown === 'VS' || !!ultCutin || slowMo || studioIsolated}>
                  <Arena />
                  {phase === 'playing' && <Fighters />}
                  {phase === 'playing' && <SimLoop />}
                </Physics>
                {!isSoftGl && <ShaderPrewarmer />}
                {phase === 'playing' && (
                  <>
                    <UltScene3D />
                    <UltCinematicStage3D />
                    <UltTriggerTelegraphLayer />
                    <RespawnPlatforms3D />
                    <SmashChargeAuras3D />
                    <FinishZoomBackdrop />
                    <UltPieces />
                    <CutinSuppressedGroup>
                      <CombatEffectsTransferGroup>
                        <Projectiles />
                        <Zones />
                        <FeatherMarks />
                        <Summons />
                        <ClassmateUltEffects />
                        <KnockbackSmokeAndSmearLayer />
                        <FxLayer />
                      </CombatEffectsTransferGroup>
                      <SmashBallView />
                    </CutinSuppressedGroup>
                    <TrainingTrajectoryOverlay />
                    <DebugHitboxes />
                    <EdgeMarksProbe />
                  </>
                )}
                <CameraRig />
                <DualSceneRenderController />
                <PauseFreezeController paused={isBattleFrozen} />
              </Canvas>
            </WebGLCanvasBoundary>
          )}
        </div>
      )}
      {phase === 'playing' && screenFx?.local && (
        <div
          ref={setScreenFxOverlayEl}
          className="pointer-events-none absolute inset-0 z-[14]"
          style={{
            backdropFilter: SCREEN_FX_FILTER[screenFx.kind],
            WebkitBackdropFilter: SCREEN_FX_FILTER[screenFx.kind],
            maskImage: `radial-gradient(circle ${screenFx.radius ?? '36vmax'} at var(--fx-x, 50%) var(--fx-y, 50%), #000 0%, #000 58%, transparent 100%)`,
            WebkitMaskImage: `radial-gradient(circle ${screenFx.radius ?? '36vmax'} at var(--fx-x, 50%) var(--fx-y, 50%), #000 0%, #000 58%, transparent 100%)`,
          }}
        />
      )}
      {phase === 'playing' && screenFx?.letterbox && (
        <>
          <div className="game-bar-top pointer-events-none absolute inset-x-0 top-0 z-[15] h-[9vh] sm:h-[11vh] bg-black" />
          <div className="game-bar-bot pointer-events-none absolute inset-x-0 bottom-0 z-[15] h-[9vh] sm:h-[11vh] bg-black" />
        </>
      )}
      {phase === 'playing' && <UltTransitionOverlay />}
      {phase === 'playing' && <UltStoryDialogueOverlay />}
      </div>
      <HUD />
      <TrainingModeOverlay />
      <RotateNotice />
      <IntroSplash onDone={() => setIntroDone(true)} />
    </div>
  )
}
