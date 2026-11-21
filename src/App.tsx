import './game/skills' // 註冊所有招式
import { Canvas } from '@react-three/fiber'
import { Physics } from '@react-three/rapier'
import { useGameStore } from './game/store'
import { STAGES } from './game/stages'
import { EdgeMarksProbe } from './components/EdgeMarks'
import { DebugHitboxes, FxLayer, Projectiles, SmashBallView, Summons, Zones, FeatherMarks } from './components/Effects'
import { HUD } from './components/HUD'
import { RotateNotice } from './components/RotateNotice'
import { Arena, CameraRig, Fighters, SimLoop } from './components/World'
import { UltScene3D } from './components/UltScene3D'
import { UltPieces } from './components/UltPieces'
import { GRAVITY } from './game/constants'
import { installClickSounds } from './game/audio'
import { useEffect } from 'react'

export default function App() {
  const paused = useGameStore((s) => s.paused)
  const ultCutin = useGameStore((s) => s.ultCutin)
  const slowMo = useGameStore((s) => s.slowMo < 1)
  const stageId = useGameStore((s) => s.stageId)
  const stage = (STAGES[stageId] ?? STAGES.reimu)!
  const theme = stage.theme
  useEffect(() => { installClickSounds() }, [])

  return (
    <div className="relative h-full w-full" style={{ backgroundColor: theme.bg }}>
      <Canvas camera={{ position: [0, 8, 24], fov: 45 }} shadows dpr={paused ? 1 : [1, 2]}>
        <color attach="background" args={[theme.bg]} />
        <fog attach="fog" args={[theme.fog, 58, 175]} />
        <ambientLight color={theme.ambientColor} intensity={theme.ambientIntensity} />
        <directionalLight
          position={theme.dirLightPos}
          color={theme.dirLightColor}
          intensity={theme.dirLightIntensity}
          castShadow
        />
        <hemisphereLight args={[theme.ambientColor, theme.mainColor, 0.45]} />
        <directionalLight position={[-theme.dirLightPos[0], 10, -14]} color={theme.accentColor} intensity={0.55} />
        <Physics gravity={[0, GRAVITY, 0]} timeStep="vary" paused={paused || !!ultCutin || slowMo}>
          <Arena />
          <Fighters />
          <SimLoop />
        </Physics>
        <UltScene3D />
        <UltPieces />
        <Projectiles />
        <Zones />
        <FeatherMarks />
        <Summons />
        <SmashBallView />
        <FxLayer />
        <DebugHitboxes />
        <CameraRig />
        <EdgeMarksProbe />
      </Canvas>
      <HUD />
      <RotateNotice />
    </div>
  )
}
