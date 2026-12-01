import type { UltCinematicArchetype } from '../ultCinematicStage'

export interface CutsceneKeyframe {
  frame: number
  camOffset: readonly [number, number, number]
  lookOffset: readonly [number, number, number]
  rollRad: number
  fov?: number
  hitEvent?: { damageScale: number; shake: number; flashColor?: string }
}

export interface UltimateCutsceneSpec {
  id: string
  archetype: UltCinematicArchetype
  totalDurationFrames: number
  keyframes: readonly CutsceneKeyframe[]
  finalLaunch: { angleDeg: number; baseKb: number; scaling: number }
}

const CUTSCENE_SPECS: Record<UltCinematicArchetype, UltimateCutsceneSpec> = {
  slash_dimension: {
    id: 'cutscene.slash_dimension',
    archetype: 'slash_dimension',
    totalDurationFrames: 92,
    keyframes: [
      { frame: 0, camOffset: [2.2, 1.3, 6.8], lookOffset: [0.6, 0.7, 0], rollRad: -0.09, fov: 35 },
      { frame: 22, camOffset: [-2.4, 1.8, 5.4], lookOffset: [0.2, 0.9, 0], rollRad: 0.13, fov: 31, hitEvent: { damageScale: 0.25, shake: 0.35 } },
      { frame: 48, camOffset: [2.6, 0.9, 5.1], lookOffset: [0.4, 0.8, 0], rollRad: -0.14, fov: 30, hitEvent: { damageScale: 0.35, shake: 0.45 } },
      { frame: 74, camOffset: [-0.8, 2.2, 7.6], lookOffset: [0.5, 0.9, 0], rollRad: 0.08, fov: 36, hitEvent: { damageScale: 0.65, shake: 0.7 } },
      { frame: 92, camOffset: [0, 1.6, 9.6], lookOffset: [0.4, 0.7, 0], rollRad: 0, fov: 40 },
    ],
    finalLaunch: { angleDeg: 38, baseKb: 18, scaling: 18 },
  },
  team_allout: {
    id: 'cutscene.team_allout',
    archetype: 'team_allout',
    totalDurationFrames: 96,
    keyframes: [
      { frame: 0, camOffset: [0, 1.1, 8.8], lookOffset: [0, 0.9, 0], rollRad: 0, fov: 38 },
      { frame: 28, camOffset: [-3.1, 1.5, 6.4], lookOffset: [0.3, 0.9, 0], rollRad: 0.07, fov: 34, hitEvent: { damageScale: 0.3, shake: 0.3 } },
      { frame: 58, camOffset: [3.2, 1.2, 6.2], lookOffset: [-0.2, 0.9, 0], rollRad: -0.07, fov: 33, hitEvent: { damageScale: 0.35, shake: 0.38 } },
      { frame: 80, camOffset: [0, 0.9, 9.2], lookOffset: [0, 1.1, 0], rollRad: 0, fov: 36, hitEvent: { damageScale: 0.65, shake: 0.68 } },
      { frame: 96, camOffset: [0, 1.8, 10.6], lookOffset: [0, 0.9, 0], rollRad: 0, fov: 40 },
    ],
    finalLaunch: { angleDeg: 42, baseKb: 17.5, scaling: 17.5 },
  },
  orbital_strike: {
    id: 'cutscene.orbital_strike',
    archetype: 'orbital_strike',
    totalDurationFrames: 96,
    keyframes: [
      { frame: 0, camOffset: [1.8, 3.8, 10.8], lookOffset: [0, 1.2, 0], rollRad: -0.05, fov: 42 },
      { frame: 36, camOffset: [0.9, 5.2, 11.4], lookOffset: [0, 0.9, 0], rollRad: 0, fov: 44, hitEvent: { damageScale: 0.3, shake: 0.4 } },
      { frame: 72, camOffset: [2.2, 1.9, 8.4], lookOffset: [0, 0.7, 0], rollRad: 0.06, fov: 36, hitEvent: { damageScale: 0.85, shake: 0.85 } },
      { frame: 96, camOffset: [0, 2.5, 11.5], lookOffset: [0, 0.9, 0], rollRad: 0, fov: 41 },
    ],
    finalLaunch: { angleDeg: 52, baseKb: 19, scaling: 18 },
  },
  highway_ram: {
    id: 'cutscene.highway_ram',
    archetype: 'highway_ram',
    totalDurationFrames: 90,
    keyframes: [
      { frame: 0, camOffset: [-3.2, 1.4, 8.6], lookOffset: [1.5, 0.8, 0], rollRad: -0.06, fov: 40 },
      { frame: 38, camOffset: [-1.8, 1.1, 7.2], lookOffset: [1.8, 0.7, 0], rollRad: 0.05, fov: 37, hitEvent: { damageScale: 0.35, shake: 0.42 } },
      { frame: 70, camOffset: [2.4, 1.3, 6.8], lookOffset: [0.6, 0.8, 0], rollRad: -0.09, fov: 34, hitEvent: { damageScale: 0.8, shake: 0.78 } },
      { frame: 90, camOffset: [0, 1.6, 9.8], lookOffset: [0.8, 0.8, 0], rollRad: 0, fov: 40 },
    ],
    finalLaunch: { angleDeg: 28, baseKb: 18.5, scaling: 18.5 },
  },
  domain_execution: {
    id: 'cutscene.domain_execution',
    archetype: 'domain_execution',
    totalDurationFrames: 96,
    keyframes: [
      { frame: 0, camOffset: [0, 2.2, 11.8], lookOffset: [0, 1.1, 0], rollRad: 0, fov: 44 },
      { frame: 32, camOffset: [2.4, 1.8, 8.2], lookOffset: [0.2, 1.0, 0], rollRad: 0.04, fov: 38, hitEvent: { damageScale: 0.3, shake: 0.35 } },
      { frame: 66, camOffset: [-2.2, 1.6, 7.0], lookOffset: [0, 1.0, 0], rollRad: -0.05, fov: 35, hitEvent: { damageScale: 0.75, shake: 0.75 } },
      { frame: 96, camOffset: [0, 2.1, 10.6], lookOffset: [0, 1.0, 0], rollRad: 0, fov: 41 },
    ],
    finalLaunch: { angleDeg: 45, baseKb: 18.5, scaling: 18 },
  },
}

export function getCutsceneSpecForArchetype(archetype: UltCinematicArchetype): UltimateCutsceneSpec {
  return CUTSCENE_SPECS[archetype]
}
