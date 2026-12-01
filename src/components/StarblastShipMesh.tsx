import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'

export type StarblastShipId = 'sbOdyssey' | 'sbX3' | 'sbBastion' | 'sbAries'
export type MaterialBucket = 'hull' | 'trim' | 'gun' | 'cockpit' | 'glow'

interface StarblastBodySpec {
  section_segments: number
  offset: { x: number; y: number; z: number }
  position: { x: number[]; y: number[]; z: number[] }
  width: number[]
  height: number[]
  texture: number[]
  angle?: number
  propeller?: boolean
  isWeapon?: boolean
}

interface StarblastWingSpec {
  offset: { x: number; y: number; z: number }
  doubleside?: boolean
  length: number[]
  width: number[]
  angle: number[]
  position: number[]
  texture: number[]
  bump?: { position: number; size: number }
}

interface StarblastTorusSpec {
  segments: number
  radius: number
  section_segments: number
  offset: { x: number; y: number; z: number }
  position: { x: number[]; y: number[]; z: number[] }
  width: number[]
  height: number[]
  texture: number[]
}

interface StarblastShipSpec {
  name: string
  targetRadius: number
  tori?: Record<string, StarblastTorusSpec>
  bodies: Record<string, StarblastBodySpec>
  wings?: Record<string, StarblastWingSpec>
}

export interface StarblastPalette {
  hull: string
  trim: string
  gun: string
  cockpit: string
  glow: string
  flame: string
}

export interface CompiledStarblastShip {
  buckets: Record<MaterialBucket, THREE.BufferGeometry | null>
  thrusters: Array<{ pos: [number, number, number]; radius: number }>
  palette: StarblastPalette
}

const PALETTES: Record<StarblastShipId, StarblastPalette> = {
  sbOdyssey: {
    hull: '#475569',
    trim: '#64748b',
    gun: '#1e293b',
    cockpit: '#38bdf8',
    glow: '#7dd3fc',
    flame: '#38bdf8',
  },
  sbX3: {
    hull: '#1e1b4b',
    trim: '#312e81',
    gun: '#0f172a',
    cockpit: '#c084fc',
    glow: '#e879f9',
    flame: '#e879f9',
  },
  sbBastion: {
    hull: '#365314',
    trim: '#4d7c0f',
    gun: '#334155',
    cockpit: '#22c55e',
    glow: '#4ade80',
    flame: '#86efac',
  },
  sbAries: {
    hull: '#7c2d12',
    trim: '#b45309',
    gun: '#292524',
    cockpit: '#f97316',
    glow: '#fde047',
    flame: '#fde047',
  },
}

// 官方 Starblast Tier 7 船艦模型幾何定義（Odyssey / Shadow X-3 / Bastion / Aries）
export const STARBLAST_MODELS: Record<StarblastShipId, StarblastShipSpec> = {
  sbOdyssey: {
    name: 'Odyssey',
    targetRadius: 0.78,
    tori: {
      circle: {
        segments: 20,
        radius: 95,
        section_segments: 12,
        offset: { x: 0, y: 0, z: 0 },
        position: {
          x: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
          y: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
          z: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
        },
        width: [20, 20, 20, 20, 20, 20, 20, 20, 20, 20, 20, 20, 20, 20, 20, 20, 20, 20, 20, 20, 20],
        height: [8, 8, 8, 8, 8, 8, 8, 8, 8, 8, 8, 8, 8, 8, 8, 8, 8, 8, 8, 8, 8],
        texture: [63, 63, 4, 10, 4, 4, 10, 4, 63, 63, 63, 63, 3, 10, 3, 3, 10, 3, 63],
      },
    },
    bodies: {
      main: {
        section_segments: 20,
        offset: { x: 0, y: -10, z: 0 },
        position: {
          x: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
          y: [-130, -130, -85, -70, -60, -20, -25, 40, 40, 100, 90],
          z: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
        },
        width: [0, 20, 40, 45, 10, 12, 30, 30, 40, 30, 0],
        height: [0, 20, 25, 25, 10, 12, 25, 25, 20, 10, 0],
        texture: [4, 15, 63, 4, 4, 4, 11, 10, 4, 12],
      },
      laser1: {
        section_segments: 12,
        offset: { x: 110, y: 0, z: 0 },
        position: {
          x: [0, 0, 0, 0, 0, 0, 0],
          y: [-25, -30, -20, 0, 20, 30, 20],
          z: [0, 0, 0, 0, 0, 0, 0],
        },
        width: [0, 3, 5, 5, 5, 3, 0],
        height: [0, 3, 5, 5, 5, 3, 0],
        texture: [12, 6, 63, 63, 6, 12],
        isWeapon: true,
      },
      laser2: {
        section_segments: 12,
        offset: { x: 110, y: 0, z: 0 },
        position: {
          x: [0, 0, 0, 0, 0, 0, 0],
          y: [-25, -30, -20, 0, 20, 30, 20],
          z: [0, 0, 0, 0, 0, 0, 0],
        },
        width: [0, 3, 5, 5, 5, 3, 0],
        height: [0, 3, 5, 5, 5, 3, 0],
        texture: [12, 6, 63, 63, 6, 12],
        angle: 180,
        isWeapon: true,
      },
      cannon: {
        section_segments: 6,
        offset: { x: 0, y: -115, z: 0 },
        position: {
          x: [0, 0, 0, 0],
          y: [-25, -30, -20, 0],
          z: [0, 0, 0, 0],
        },
        width: [0, 15, 9, 7],
        height: [0, 10, 9, 7],
        texture: [6, 6, 6, 10],
        isWeapon: true,
      },
      cockpit: {
        section_segments: 10,
        offset: { x: 0, y: 0, z: 15 },
        position: {
          x: [0, 0, 0, 0, 0, 0, 0],
          y: [-30, -10, 0, 10, 30],
          z: [0, 0, 0, 0, 0],
        },
        width: [0, 12, 15, 10, 0],
        height: [0, 20, 22, 18, 0],
        texture: [9],
      },
      bumpers: {
        section_segments: 8,
        offset: { x: 85, y: 20, z: 0 },
        position: {
          x: [-5, 0, 5, 10, 5, 0, -5],
          y: [-85, -80, -40, 0, 20, 50, 55],
          z: [0, 0, 0, 0, 0, 0, 0],
        },
        width: [0, 10, 15, 15, 15, 5, 0],
        height: [0, 20, 35, 35, 25, 15, 0],
        texture: [11, 2, 63, 4, 3],
        angle: 0,
      },
      toppropulsors: {
        section_segments: 10,
        offset: { x: 17, y: 50, z: 15 },
        position: {
          x: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
          y: [-20, -15, 0, 10, 20, 25, 30, 40, 50, 40],
          z: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
        },
        width: [0, 10, 15, 15, 15, 10, 10, 15, 10, 0],
        height: [0, 10, 15, 15, 15, 10, 10, 15, 10, 0],
        texture: [3, 4, 10, 3, 3, 63, 4],
        propeller: true,
      },
      bottompropulsors: {
        section_segments: 10,
        offset: { x: 17, y: 50, z: -15 },
        position: {
          x: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
          y: [-20, -15, 0, 10, 20, 25, 30, 40, 50, 40],
          z: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
        },
        width: [0, 10, 15, 15, 15, 10, 10, 15, 10, 0],
        height: [0, 10, 15, 15, 15, 10, 10, 15, 10, 0],
        texture: [3, 4, 10, 3, 3, 63, 4],
        propeller: true,
      },
    },
    wings: {
      topjoin: {
        offset: { x: 0, y: -3, z: 0 },
        doubleside: true,
        length: [100],
        width: [20, 20],
        angle: [25],
        position: [0, 0, 0, 50],
        texture: [1],
        bump: { position: 10, size: 30 },
      },
      bottomjoin: {
        offset: { x: 0, y: -3, z: 0 },
        doubleside: true,
        length: [100],
        width: [20, 20],
        angle: [-25],
        position: [0, 0, 0, 50],
        texture: [1],
        bump: { position: -10, size: 30 },
      },
    },
  },

  sbX3: {
    name: 'Shadow X-3',
    targetRadius: 0.74,
    bodies: {
      main: {
        section_segments: 20,
        offset: { x: 0, y: 0, z: 0 },
        position: {
          x: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
          y: [-130, -128, -115, -70, -40, 0, 40, 70, 80, 90, 100],
          z: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
        },
        width: [0, 5, 10, 20, 20, 20, 20, 30, 30, 30, 20, 0],
        height: [0, 5, 10, 30, 20, 10, 10, 15, 15, 15, 10, 10],
        texture: [12, 3, 15, 4, 63, 63, 4, 4, 5],
        isWeapon: true,
      },
      air: {
        section_segments: 10,
        offset: { x: 0, y: 0, z: 0 },
        position: {
          x: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
          y: [0, -80, -30, -10, 10, 30, 50],
          z: [0, 0, 0, 0, 0, 0, 0],
        },
        width: [0, 25, 35, 30, 30, 32, 20],
        height: [0, 15, 10, 10, 10, 10, 10, 15, 15, 15, 10, 10],
        texture: [4, 3, 2, 2, 2, 3],
      },
      back: {
        section_segments: 10,
        offset: { x: 0, y: 0, z: 0 },
        position: {
          x: [0, 0, 0, 0, 0],
          y: [90, 95, 100, 105, 90],
          z: [0, 0, 0, 0, 0],
        },
        width: [10, 15, 18, 22, 2],
        height: [3, 5, 7, 8, 2],
        texture: [63],
        propeller: true,
      },
      cockpit: {
        section_segments: 8,
        offset: { x: 0, y: -30, z: 18 },
        position: {
          x: [0, 0, 0, 0, 0, 0, 0, 0],
          y: [-65, -25, 0, 25, 60, 90, 100],
          z: [0, 0, 0, 0, -10, -8, -10],
        },
        width: [0, 10, 15, 10, 20, 15, 10],
        height: [0, 15, 20, 10, 10, 10, 10],
        texture: [9, 9, 9, 10, 63, 3],
      },
      laser: {
        section_segments: 10,
        offset: { x: 90, y: 10, z: -19 },
        position: {
          x: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
          y: [-30, -25, 0, 10, 20, 25, 30, 40, 70, 60],
          z: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
        },
        width: [0, 10, 15, 15, 15, 10, 10, 15, 10, 0],
        height: [0, 10, 15, 15, 15, 10, 10, 15, 5, 0],
        texture: [6, 4, 10, 3, 4, 3, 2],
        propeller: true,
        isWeapon: true,
      },
      laser2: {
        section_segments: 10,
        offset: { x: 50, y: -20, z: -20 },
        position: {
          x: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
          y: [-30, -25, 0, 10, 20, 25, 30, 40, 70, 60],
          z: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
        },
        width: [0, 10, 15, 15, 15, 10, 10, 15, 12, 0],
        height: [0, 10, 15, 15, 15, 10, 10, 15, 5, 0],
        texture: [6, 4, 10, 3, 4, 3, 2],
        propeller: true,
        isWeapon: true,
      },
    },
    wings: {
      wings: {
        offset: { x: 10, y: 0, z: 0 },
        length: [35, 15, 30, 25],
        width: [100, 50, 60, 30, 45],
        angle: [-10, 20, 0, 0],
        position: [0, 0, 10, 30, -10],
        texture: [4],
        bump: { position: -20, size: 15 },
      },
    },
  },

  sbBastion: {
    name: 'Bastion',
    targetRadius: 0.76,
    bodies: {
      main: {
        section_segments: 8,
        offset: { x: 0, y: 50, z: 10 },
        position: {
          x: [0, 0, 0, 0, 0, 0, 0],
          y: [-40, -50, -20, 0, 20, 40, 25],
          z: [0, 0, 0, 0, 0, 0, 0],
        },
        width: [0, 5, 22, 18, 16, 15, 0],
        height: [0, 2, 12, 16, 16, 15, 0],
        texture: [10, 1, 1, 10, 8, 17],
        propeller: true,
      },
      thrusters: {
        section_segments: 8,
        offset: { x: 40, y: 43, z: -24 },
        position: {
          x: [0, 0, 0, 0, 0, 0],
          y: [-25, -20, 0, 20, 40, 30],
          z: [0, 0, 0, 0, 0, 0],
        },
        width: [0, 8, 12, 8, 8, 0],
        height: [0, 12, 12, 8, 8, 0],
        texture: [63, 2, 2, 2, 17],
        propeller: true,
      },
      cockpit: {
        section_segments: 8,
        offset: { x: 0, y: 30, z: 20 },
        position: {
          x: [0, 0, 0, 0, 0, 0, 0],
          y: [-15, -10, 0, 11, 35],
          z: [-5, -3, -1, 0, 0],
        },
        width: [0, 5, 10, 10, 0],
        height: [0, 3, 5, 7, 0],
        texture: [9],
      },
      cannon1: {
        section_segments: 4,
        offset: { x: 10, y: -80, z: 1 },
        position: {
          x: [0, 0, 0, 0, 0, 0, 0],
          y: [-10, 0, 20, 30, 40],
          z: [0, 0, 0, 0, 0],
        },
        width: [0, 2, 4, 7, 3],
        height: [0, 1, 3, 6, 0],
        texture: [17, 4],
        isWeapon: true,
      },
      cannon2: {
        section_segments: 4,
        offset: { x: 42, y: -129, z: 8 },
        position: {
          x: [0, 0, 0, 0, 0, 0, 0],
          y: [-10, 0, 20, 30, 40],
          z: [0, 0, 0, 0, 0],
        },
        width: [0, 2, 4, 7, 3],
        height: [0, 1, 3, 6, 0],
        texture: [17, 4],
        angle: 3,
        isWeapon: true,
      },
      cannon3: {
        section_segments: 4,
        offset: { x: 75, y: -105, z: -8 },
        position: {
          x: [0, 0, 0, 0, 0, 0, 0],
          y: [-10, 0, 20, 30, 40],
          z: [0, 0, 0, 0, 0],
        },
        width: [0, 2, 4, 7, 3],
        height: [0, 1, 3, 6, 0],
        texture: [17, 4],
        angle: 5,
        isWeapon: true,
      },
    },
    wings: {
      main1: {
        doubleside: true,
        offset: { x: 9, y: 15, z: 0 },
        length: [0, 15, 0, 7],
        width: [0, 160, 70, 30, 30],
        angle: [0, 20, 0, -10],
        position: [30, -20, 30, 30, 30],
        texture: [13, 63, 13, 8],
        bump: { position: 35, size: 5 },
      },
      main2: {
        doubleside: true,
        offset: { x: 30, y: 15, z: 0 },
        length: [0, 15, 0, 20],
        width: [0, 80, 90, 200, 30],
        angle: [30, 30, 30, 30],
        position: [30, 30, 10, -45, 30],
        texture: [13, 3, 13, 4],
        bump: { position: 35, size: 7 },
      },
      main3: {
        doubleside: true,
        offset: { x: 0, y: 25, z: -7 },
        length: [45, 35, 0, 20],
        width: [40, 40, 40, 200, 40],
        angle: [-20, 20, -20, -5],
        position: [20, 30, 0, -30, 10],
        texture: [0, 8, 13, 63],
        bump: { position: 35, size: 20 },
      },
    },
  },

  sbAries: {
    name: 'Aries',
    targetRadius: 0.82,
    bodies: {
      arm: {
        section_segments: 6,
        angle: 0,
        offset: { x: 0, y: 0, z: 0 },
        position: {
          x: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
          y: [-90, -85, -70, -60, -10, 10, 60, 70, 85, 90, 85],
          z: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
        },
        width: [0, 20, 25, 10, 12, 12, 15, 20, 20, 15, 0],
        height: [0, 10, 12, 8, 12, 12, 8, 12, 10, 5, 0],
        texture: [4, 63, 4, 4, 4, 4, 4, 63, 3],
        propeller: true,
      },
      arm45: {
        section_segments: 6,
        angle: 45,
        offset: { x: 0, y: 0, z: 0 },
        position: {
          x: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
          y: [-90, -85, -70, -60, -10, 10, 60, 70, 85, 90],
          z: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
        },
        width: [0, 20, 25, 10, 12, 12, 10, 25, 20, 0],
        height: [0, 10, 12, 8, 12, 12, 8, 12, 10, 0],
        texture: [4, 63, 4, 4, 4, 4, 4, 63, 4],
      },
      arm90: {
        section_segments: 6,
        angle: 90,
        offset: { x: 0, y: 0, z: 0 },
        position: {
          x: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
          y: [-90, -85, -70, -60, -10, 10, 60, 70, 85, 90],
          z: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
        },
        width: [0, 20, 25, 10, 12, 12, 10, 25, 20, 0],
        height: [0, 10, 12, 8, 12, 12, 8, 12, 10, 0],
        texture: [4, 63, 4, 4, 4, 4, 4, 63, 4],
      },
      arm135: {
        section_segments: 6,
        angle: -45,
        offset: { x: 0, y: 0, z: 0 },
        position: {
          x: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
          y: [-90, -85, -70, -60, -10, 10, 60, 70, 85, 90],
          z: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
        },
        width: [0, 20, 25, 10, 12, 12, 10, 25, 20, 0],
        height: [0, 10, 12, 8, 12, 12, 8, 12, 10, 0],
        texture: [4, 63, 4, 4, 4, 4, 4, 63, 4],
      },
      cockpit: {
        section_segments: 20,
        offset: { x: 0, y: -10, z: 8 },
        position: {
          x: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
          y: [-50, -35, -25, -15, 0, 15, 25, 35, 70],
          z: [0, 0, 0, 0, 0, 0, 0, 0, 0],
        },
        width: [0, 15, 20, 25, 20, 10, 15, 15, 0],
        height: [0, 10, 13, 15, 15, 15, 12, 10, 0],
        texture: [6, 15, 15, 1, 4, 3, 3, 15],
      },
      topcockpit: {
        section_segments: 16,
        offset: { x: 0, y: -23, z: 7 },
        position: {
          x: [0, 0, 0, 0, 0, 0, 0],
          y: [-30, -10, 0, 10, 30],
          z: [0, 0, 0, 0, 0],
        },
        width: [0, 12, 15, 10, 0],
        height: [0, 20, 22, 18, 0],
        texture: [9],
      },
      cannon: {
        section_segments: 6,
        offset: { x: 0, y: -63, z: 0 },
        position: {
          x: [0, 0, 0, 0, 0, 0],
          y: [-25, -30, -20, 0, 10, 12],
          z: [0, 0, 0, 0, 0, 0],
        },
        width: [0, 10, 8, 7, 6, 0],
        height: [0, 5, 5, 7, 6, 0],
        texture: [6, 6, 6, 10, 12],
        isWeapon: true,
      },
      sidecannons: {
        section_segments: 6,
        offset: { x: 45, y: -45, z: 7 },
        position: {
          x: [0, 0, 0, 0, 0, 0],
          y: [0, -30, -20, 0, 10, 12],
          z: [0, 0, 0, 0, -5, -10],
        },
        width: [0, 3, 5, 7, 6, 0],
        height: [0, 3, 5, 7, 6, 0],
        texture: [6, 6, 15, 4, 4],
        angle: -45,
        isWeapon: true,
      },
      backsidecannons: {
        section_segments: 6,
        offset: { x: 45, y: 45, z: 7 },
        position: {
          x: [0, 0, 0, 0, 0, 0],
          y: [0, -30, -20, 0, 10, 12],
          z: [0, 0, 0, 0, -5, -10],
        },
        width: [0, 3, 5, 7, 6, 0],
        height: [0, 3, 5, 7, 6, 0],
        texture: [6, 6, 15, 4, 4],
        angle: 225,
        isWeapon: true,
      },
    },
    wings: {
      side_joins: {
        offset: { x: 0, y: 0, z: 5 },
        length: [40, 30],
        width: [50, 30, 0],
        angle: [30, -10],
        position: [0, 0, 50],
        texture: [1, 11],
        bump: { position: 10, size: 20 },
      },
    },
  },
}

/** 安全索引：若 Starblast 陣列長度短於剖面/段數時自動夾限，避免 undefined/NaN */
function at(arr: number[] | undefined, i: number, fallback = 0): number {
  if (!arr || arr.length === 0) return fallback
  const idx = Math.max(0, Math.min(arr.length - 1, i))
  const v = arr[idx]
  return Number.isFinite(v) ? v : fallback
}

function textureToBucket(tex: number, isWeapon = false): MaterialBucket {
  if (tex === 9) return 'cockpit'
  if (tex === 63) return 'glow'
  if (tex === 6 || tex === 17) return 'gun'
  if (isWeapon && (tex === 10 || tex === 12 || tex === 15)) return 'gun'
  if (tex === 1 || tex === 3 || tex === 4 || tex === 5) return 'hull'
  return 'trim'
}

type Tri = [number, number, number] // raw vertex coords before scale: [sx, sy, sz]
interface RawBuckets {
  hull: number[]
  trim: number[]
  gun: number[]
  cockpit: number[]
  glow: number[]
}

function pushTri(buf: number[], a: Tri, b: Tri, c: Tri, invertWinding: boolean) {
  if (invertWinding) {
    buf.push(a[0], a[1], a[2], c[0], c[1], c[2], b[0], b[1], b[2])
  } else {
    buf.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2])
  }
}

function pushQuad(buf: number[], a: Tri, b: Tri, c: Tri, d: Tri, invertWinding: boolean) {
  pushTri(buf, a, b, c, invertWinding)
  pushTri(buf, a, c, d, invertWinding)
}

function emitTorus(tori: StarblastTorusSpec, out: RawBuckets) {
  const segs = Math.max(6, Math.floor(tori.segments))
  const secSegs = Math.max(4, Math.floor(tori.section_segments))
  const rings: Tri[][] = []

  for (let i = 0; i <= segs; i++) {
    const theta = (i / segs) * Math.PI * 2
    const cx = Math.cos(theta) * (tori.radius + at(tori.position.x, i, 0)) + tori.offset.x
    const cy = Math.sin(theta) * (tori.radius + at(tori.position.y, i, 0)) + tori.offset.y
    const cz = at(tori.position.z, i, 0) + tori.offset.z
    const rx = at(tori.width, i, 10) * 0.5
    const rz = at(tori.height, i, 6)
    const dirX = Math.cos(theta)
    const dirY = Math.sin(theta)

    const ring: Tri[] = []
    for (let j = 0; j < secSegs; j++) {
      const phi = (j / secSegs) * Math.PI * 2
      const radialOff = Math.cos(phi) * rx
      const zOff = Math.sin(phi) * rz
      ring.push([cx + dirX * radialOff, cy + dirY * radialOff, cz + zOff])
    }
    rings.push(ring)
  }

  for (let i = 0; i < segs; i++) {
    const r0 = rings[i]
    const r1 = rings[i + 1]
    const bucket = textureToBucket(at(tori.texture, i, 4))
    const target = out[bucket]
    for (let j = 0; j < secSegs; j++) {
      const jn = (j + 1) % secSegs
      pushQuad(target, r0[j], r1[j], r1[jn], r0[jn], false)
    }
  }
}

function rotateXY(x: number, y: number, deg: number): [number, number] {
  if (!deg) return [x, y]
  const rad = (deg * Math.PI) / 180
  const c = Math.cos(rad)
  const s = Math.sin(rad)
  return [x * c - y * s, x * s + y * c]
}

function emitBody(
  body: StarblastBodySpec,
  out: RawBuckets,
  thrustersRaw: Array<{ sx: number; sy: number; sz: number; radius: number }>
) {
  const n = body.position.y.length
  if (n < 2) return
  const secSegs = Math.max(4, Math.floor(body.section_segments))
  const angleDeg = body.angle ?? 0
  const sides = body.offset.x !== 0 ? [1, -1] : [1]

  for (const side of sides) {
    const invertWinding = side < 0
    const rings: Tri[][] = []

    let maxStationY = -Infinity
    let thrusterRing: { sx: number; sy: number; sz: number; radius: number } | null = null

    for (let i = 0; i < n; i++) {
      const lx = at(body.position.x, i, 0)
      const ly = at(body.position.y, i, 0)
      const lz = at(body.position.z, i, 0)
      const rx = Math.max(0.01, at(body.width, i, 0))
      const rz = Math.max(0.01, at(body.height, i, 0))

      const [rPosX, rPosY] = rotateXY(lx, ly, angleDeg)
      const cx = (body.offset.x + rPosX) * side
      const cy = body.offset.y + rPosY
      const cz = body.offset.z + lz

      if (body.propeller && ly >= maxStationY) {
        maxStationY = ly
        const prevR = i > 0 ? Math.max(at(body.width, i - 1, 6), at(body.height, i - 1, 6)) : 0
        thrusterRing = { sx: cx, sy: cy, sz: cz, radius: Math.max(rx, rz, prevR, 4) }
      }

      const ring: Tri[] = []
      for (let j = 0; j < secSegs; j++) {
        const phi = (j / secSegs) * Math.PI * 2
        const ox = Math.cos(phi) * rx
        const oz = Math.sin(phi) * rz
        const [rox, roy] = rotateXY(ox, 0, angleDeg)
        ring.push([cx + rox * side, cy + roy, cz + oz])
      }
      rings.push(ring)
    }

    if (body.propeller && thrusterRing) {
      thrustersRaw.push(thrusterRing)
    }

    for (let i = 0; i < n - 1; i++) {
      const r0 = rings[i]
      const r1 = rings[i + 1]
      const bucket = textureToBucket(at(body.texture, i, 4), Boolean(body.isWeapon))
      const target = out[bucket]
      for (let j = 0; j < secSegs; j++) {
        const jn = (j + 1) % secSegs
        pushQuad(target, r0[j], r1[j], r1[jn], r0[jn], invertWinding)
      }
    }

    // 閉合前後端蓋（若首/尾有寬度則補三角形端蓋）
    const firstBucket = out[textureToBucket(at(body.texture, 0, 4), Boolean(body.isWeapon))]
    const lastBucket = out[textureToBucket(at(body.texture, n - 2, 4), Boolean(body.isWeapon))]
    const c0: Tri = rings[0].reduce<Tri>((acc, p) => [acc[0] + p[0] / secSegs, acc[1] + p[1] / secSegs, acc[2] + p[2] / secSegs], [0, 0, 0])
    const cN: Tri = rings[n - 1].reduce<Tri>((acc, p) => [acc[0] + p[0] / secSegs, acc[1] + p[1] / secSegs, acc[2] + p[2] / secSegs], [0, 0, 0])
    for (let j = 0; j < secSegs; j++) {
      const jn = (j + 1) % secSegs
      pushTri(firstBucket, c0, rings[0][jn], rings[0][j], invertWinding)
      pushTri(lastBucket, cN, rings[n - 1][j], rings[n - 1][jn], invertWinding)
    }
  }
}

function emitWing(wing: StarblastWingSpec, out: RawBuckets) {
  const segCount = wing.length.length
  if (segCount < 1) return
  const stationCount = Math.max(segCount + 1, wing.width.length, wing.position.length)
  const maxWidth = Math.max(1, ...wing.width)
  const bumpSize = Math.max(2, Math.abs(wing.bump?.size ?? 10))
  const bumpBias = Math.max(-0.65, Math.min(0.65, (wing.bump?.position ?? 0) / 100))

  // Build span polyline stations (length[k] === 0 keeps spanX same for bulkhead step)
  const stations: Array<{ x: number; y: number; z: number; chord: number; thick: number }> = []
  let spanX = wing.offset.x
  let spanY = wing.offset.y
  const baseZ = wing.offset.z

  for (let k = 0; k < stationCount; k++) {
    const posOff = at(wing.position, k, 0)
    const chord = Math.max(0.05, at(wing.width, k, at(wing.width, wing.width.length - 1, 20)))
    const taper = chord <= 0.2 ? 0.05 : 0.35 + 0.65 * (chord / maxWidth)
    stations.push({
      x: spanX,
      y: spanY + posOff,
      z: baseZ,
      chord,
      thick: bumpSize * 0.45 * taper,
    })
    if (k < segCount) {
      const segLen = at(wing.length, k, 0)
      const deg = at(wing.angle, k, 0)
      const rad = (deg * Math.PI) / 180
      spanX += segLen * Math.cos(rad)
      spanY += segLen * Math.sin(rad)
    }
  }

  for (const side of [1, -1] as const) {
    const invertWinding = side < 0
    // Closed 4-point airfoil cross-section per station: [front, topRidge, back, bottomRidge]
    const sections: Array<[Tri, Tri, Tri, Tri]> = stations.map((st) => {
      const halfC = st.chord * 0.5
      const ridgeY = st.y + bumpBias * halfC
      const sx = st.x * side
      return [
        [sx, st.y - halfC, st.z],
        [sx, ridgeY, st.z + st.thick],
        [sx, st.y + halfC, st.z],
        [sx, ridgeY, st.z - st.thick * 0.85],
      ]
    })

    for (let k = 0; k < sections.length - 1; k++) {
      const a = sections[k]
      const b = sections[k + 1]
      const bucket = out[textureToBucket(at(wing.texture, k, 1))]
      for (let e = 0; e < 4; e++) {
        const en = (e + 1) % 4
        pushQuad(bucket, a[e], b[e], b[en], a[en], invertWinding)
      }
    }

    // End caps at root and wingtip so closed volume has no holes
    const rootBucket = out[textureToBucket(at(wing.texture, 0, 1))]
    const tipBucket = out[textureToBucket(at(wing.texture, Math.max(0, sections.length - 2), 1))]
    const s0 = sections[0]
    const sN = sections[sections.length - 1]
    pushTri(rootBucket, s0[0], s0[3], s0[2], invertWinding)
    pushTri(rootBucket, s0[0], s0[2], s0[1], invertWinding)
    pushTri(tipBucket, sN[0], sN[1], sN[2], invertWinding)
    pushTri(tipBucket, sN[0], sN[2], sN[3], invertWinding)
  }
}

const compiledCache = new Map<StarblastShipId, CompiledStarblastShip>()

/**
 * 將 Starblast 官方 JSON/CoffeeScript 模型資料編譯為標準化的 Three.js 幾何（依材質分桶）。
 * 座標轉換：Starblast `(sx, sy, sz)` (前 `-Y`, 上 `+Z`, 右 `+X`)
 *        -> Three.js Fighter Space `(sx * scale, sz * scale + 0.08, -sy * scale)` (前 `+Z`, 上 `+Y`, 右 `+X`)
 */
export function compileStarblastShip(id: StarblastShipId): CompiledStarblastShip {
  const cached = compiledCache.get(id)
  if (cached) return cached

  const spec = STARBLAST_MODELS[id]
  const raw: RawBuckets = { hull: [], trim: [], gun: [], cockpit: [], glow: [] }
  const thrustersRaw: Array<{ sx: number; sy: number; sz: number; radius: number }> = []

  if (spec.tori) {
    for (const tori of Object.values(spec.tori)) {
      emitTorus(tori, raw)
    }
  }
  for (const body of Object.values(spec.bodies)) {
    emitBody(body, raw, thrustersRaw)
  }
  if (spec.wings) {
    for (const wing of Object.values(spec.wings)) {
      emitWing(wing, raw)
    }
  }

  // Compute max extent across all raw vertices so ship fits uniform targetRadius cleanly
  let maxExtent = 1
  for (const arr of Object.values(raw)) {
    for (let i = 0; i < arr.length; i += 3) {
      const ax = Math.abs(arr[i])
      const ay = Math.abs(arr[i + 1])
      const az = Math.abs(arr[i + 2])
      if (ax > maxExtent) maxExtent = ax
      if (ay > maxExtent) maxExtent = ay
      if (az > maxExtent) maxExtent = az
    }
  }
  const scale = spec.targetRadius / maxExtent

  const convertToThree = (arr: number[]): THREE.BufferGeometry | null => {
    if (arr.length === 0) return null
    const pos = new Float32Array(arr.length)
    for (let i = 0; i < arr.length; i += 3) {
      const sx = arr[i]
      const sy = arr[i + 1]
      const sz = arr[i + 2]
      pos[i] = sx * scale
      pos[i + 1] = sz * scale + 0.08
      pos[i + 2] = -sy * scale
    }
    const geo = new THREE.BufferGeometry()
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3))
    geo.computeVertexNormals()
    geo.computeBoundingSphere()
    return geo
  }

  const buckets: Record<MaterialBucket, THREE.BufferGeometry | null> = {
    hull: convertToThree(raw.hull),
    trim: convertToThree(raw.trim),
    gun: convertToThree(raw.gun),
    cockpit: convertToThree(raw.cockpit),
    glow: convertToThree(raw.glow),
  }

  const thrusters = thrustersRaw.map((t) => ({
    pos: [t.sx * scale, t.sz * scale + 0.08, -t.sy * scale] as [number, number, number],
    radius: Math.max(0.055, Math.min(0.13, t.radius * scale * 0.72)),
  }))

  const compiled: CompiledStarblastShip = {
    buckets,
    thrusters,
    palette: PALETTES[id],
  }
  compiledCache.set(id, compiled)
  return compiled
}

/** 渲染編譯後的 Starblast Tier 7 3D 星艦，含懸浮微動與動態推進器火焰 */
export function StarblastShipMesh({ charId }: { charId: StarblastShipId }) {
  const compiled = useMemo(() => compileStarblastShip(charId), [charId])
  const hoverRef = useRef<THREE.Group>(null)
  const flameRefs = useRef<Array<THREE.Mesh | null>>([])

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime()
    if (hoverRef.current) {
      hoverRef.current.position.y = Math.sin(t * 3.2) * 0.025
    }
    for (let i = 0; i < flameRefs.current.length; i++) {
      const mesh = flameRefs.current[i]
      if (!mesh) continue
      const pulse = 0.85 + 0.28 * Math.sin(t * 24 + i * 1.3)
      mesh.scale.set(1, pulse, 1)
    }
  })

  const { buckets, thrusters, palette } = compiled

  return (
    <group ref={hoverRef}>
      {buckets.hull && (
        <mesh geometry={buckets.hull}>
          <meshStandardMaterial color={palette.hull} metalness={0.78} roughness={0.28} flatShading />
        </mesh>
      )}
      {buckets.trim && (
        <mesh geometry={buckets.trim}>
          <meshStandardMaterial color={palette.trim} metalness={0.72} roughness={0.32} flatShading />
        </mesh>
      )}
      {buckets.gun && (
        <mesh geometry={buckets.gun}>
          <meshStandardMaterial color={palette.gun} metalness={0.86} roughness={0.22} flatShading />
        </mesh>
      )}
      {buckets.cockpit && (
        <mesh geometry={buckets.cockpit}>
          <meshStandardMaterial
            color={palette.cockpit}
            emissive={palette.cockpit}
            emissiveIntensity={0.85}
            metalness={0.55}
            roughness={0.18}
            flatShading
          />
        </mesh>
      )}
      {buckets.glow && (
        <mesh geometry={buckets.glow}>
          <meshStandardMaterial
            color={palette.glow}
            emissive={palette.glow}
            emissiveIntensity={1.2}
            metalness={0.4}
            roughness={0.2}
            flatShading
          />
        </mesh>
      )}
      {thrusters.map((t, idx) => (
        <mesh
          key={idx}
          ref={(el) => {
            flameRefs.current[idx] = el
          }}
          position={[t.pos[0], t.pos[1], t.pos[2] - 0.09]}
          rotation={[-Math.PI / 2, 0, 0]}
        >
          <coneGeometry args={[t.radius, t.radius * 3.1, 8]} />
          <meshBasicMaterial color={palette.flame} transparent opacity={0.92} />
        </mesh>
      ))}
    </group>
  )
}
