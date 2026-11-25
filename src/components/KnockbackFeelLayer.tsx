import { useFrame, useThree } from '@react-three/fiber'
import { useEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { latestTrajectoryDebug } from '../game/combatPhysics'
import { GRAVITY } from '../game/constants'
import { getActiveFighterIds, useGameStore } from '../game/store'
import { useTrainingStore } from '../game/training'
import { PLAYER_COLORS, type FighterId } from '../game/types'

/** 標題進場／載入完成後預編譯場景 Shader，消除第一拳揮出時的著色器編譯卡頓 */
export function ShaderPrewarmer() {
  const { gl, scene, camera } = useThree()
  const done = useRef(false)
  useEffect(() => {
    if (done.current) return
    done.current = true
    const t = window.setTimeout(() => {
      try { gl.compile(scene, camera) } catch { /* ignore */ }
    }, 120)
    return () => window.clearTimeout(t)
  }, [gl, scene, camera])
  return null
}

interface SmokeSlot {
  active: boolean
  pos: THREE.Vector3
  vel: THREE.Vector3
  age: number
  maxLife: number
  baseScale: number
  heat: number
  rotZ: number
  rotSpd: number
}

/**
 * 單一 Draw Call 零 GC「雙色受擊煙霧與火焰拖尾系統（KnockbackSmokeTrailSystem）」
 * - 極高速段（亮白核心 #fffbeb -> 橘紅烈焰 #ff4500）隨氣球減速冷卻過渡為濃密灰白煙團
 * - 一旦脫離受擊硬直（hitstunMs <= 0）立刻停止發射，5~8 人混戰自動節流
 */
export function KnockbackSmokeAndSmearLayer() {
  const maxParticles = 180
  const meshRef = useRef<THREE.InstancedMesh>(null)
  const emitAcc = useRef<Partial<Record<FighterId, number>>>({})
  const smearAcc = useRef<Partial<Record<FighterId, number>>>({})

  const data = useMemo(() => {
    const geo = new THREE.PlaneGeometry(1, 1)
    const alphaArray = new Float32Array(maxParticles)
    const alphaAttr = new THREE.InstancedBufferAttribute(alphaArray, 1)
    geo.setAttribute('aAlpha', alphaAttr)

    const mat = new THREE.MeshBasicMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
    })
    mat.customProgramCacheKey = () => 'smash-knockback-smoke-puff-v1'
    mat.onBeforeCompile = (shader) => {
      shader.vertexShader = shader.vertexShader
        .replace(
          '#include <common>',
          /* glsl */ `
          #include <common>
          attribute float aAlpha;
          varying float vAlpha;
          varying vec2 vPuffUv;
          `,
        )
        .replace(
          '#include <begin_vertex>',
          /* glsl */ `
          #include <begin_vertex>
          vAlpha = aAlpha;
          vPuffUv = uv;
          `,
        )

      shader.fragmentShader = shader.fragmentShader
        .replace(
          '#include <common>',
          /* glsl */ `
          #include <common>
          varying float vAlpha;
          varying vec2 vPuffUv;
          `,
        )
        .replace(
          '#include <dithering_fragment>',
          /* glsl */ `
          vec2 centered = (vPuffUv - 0.5) * 2.0;
          float angle = atan(centered.y, centered.x);
          float organicWobble = 0.08 * sin(angle * 3.0 + vAlpha * 6.0) + 0.05 * cos(angle * 5.0);
          float dist = length(centered) + organicWobble;
          float puffMask = smoothstep(1.0, 0.32, dist);
          if (puffMask * vAlpha <= 0.005) discard;
          float coreHighlight = smoothstep(0.65, 0.0, dist) * 0.25 + 0.85;
          gl_FragColor = vec4(gl_FragColor.rgb * coreHighlight, puffMask * vAlpha);
          #include <dithering_fragment>
          `,
        )
    }

    const slots: SmokeSlot[] = Array.from({ length: maxParticles }, () => ({
      active: false,
      pos: new THREE.Vector3(),
      vel: new THREE.Vector3(),
      age: 0,
      maxLife: 0.3,
      baseScale: 0.5,
      heat: 0,
      rotZ: 0,
      rotSpd: 0,
    }))

    return {
      geo,
      mat,
      alphaArray,
      alphaAttr,
      slots,
      cursor: 0,
      dummy: new THREE.Object3D(),
      tempCol: new THREE.Color(),
      colWhiteHot: new THREE.Color(2.1, 1.95, 1.55),
      colFlame: new THREE.Color(1.75, 0.42, 0.08),
      colSmoke: new THREE.Color(0.78, 0.82, 0.88),
    }
  }, [])

  // 局部假動態模糊：高速拉伸殘影池（Motion Smear Afterimage Pool，完全不開全螢幕動態模糊）
  const ghostCount = 16
  const ghostRefs = useRef<(THREE.Mesh | null)[]>([])
  const ghostState = useMemo(
    () => Array.from({ length: ghostCount }, () => ({ active: false, age: 0, maxLife: 0.15 })),
    [],
  )

  useEffect(() => {
    const im = meshRef.current
    if (!im) return
    data.dummy.scale.setScalar(0)
    data.dummy.updateMatrix()
    for (let i = 0; i < maxParticles; i++) {
      im.setMatrixAt(i, data.dummy.matrix)
      im.setColorAt(i, data.colSmoke)
    }
    im.instanceMatrix.needsUpdate = true
    if (im.instanceColor) im.instanceColor.needsUpdate = true
    return () => {
      data.geo.dispose()
      data.mat.dispose()
    }
  }, [data])

  useFrame((_, rawDt) => {
    const gs = useGameStore.getState()
    if (gs.phase !== 'playing' || gs.paused) return
    const dt = Math.min(0.05, rawDt) * gs.slowMo
    if (dt <= 0) return

    const activeIds = getActiveFighterIds()
    const multiThrottle = activeIds.length >= 5 ? 1.4 : 1.0

    for (const id of activeIds) {
      const f = gs.fighters[id]
      if (!f?.alive) continue
      const speed = Math.hypot(f.vel[0], f.vel[1])

      // 1. 雙色受擊煙霧拖尾：僅在 hitstunMs > 0 且速度 >= 9.5 時發射
      if (f.hitstunMs > 0 && speed >= 9.5) {
        const speedRatio = THREE.MathUtils.clamp((speed - 9.5) / 22.0, 0, 1)
        const interval = THREE.MathUtils.lerp(0.032, 0.013, speedRatio) * multiThrottle
        const acc = (emitAcc.current[id] ?? 0) + dt
        if (acc >= interval) {
          emitAcc.current[id] = 0
          const p = data.slots[data.cursor]
          data.cursor = (data.cursor + 1) % maxParticles
          p.active = true
          p.age = 0
          p.maxLife = THREE.MathUtils.lerp(0.42, 0.25, speedRatio)
          p.heat = speedRatio
          p.baseScale = THREE.MathUtils.lerp(0.46, 0.84, speedRatio) * (0.85 + Math.random() * 0.3)
          p.pos.set(
            f.pos[0] + (Math.random() - 0.5) * 0.32,
            f.pos[1] + 0.25 + (Math.random() - 0.5) * 0.32,
            -0.15,
          )
          p.vel.set(
            -f.vel[0] * 0.06 + (Math.random() - 0.5) * 1.3,
            -f.vel[1] * 0.06 + 0.55 + Math.random() * 0.7,
            0,
          )
          p.rotZ = Math.random() * Math.PI * 2
          p.rotSpd = (Math.random() - 0.5) * 5.0
        } else {
          emitAcc.current[id] = acc
        }
      } else {
        emitAcc.current[id] = 0
      }

      // 2. 高速運動拉伸殘影（speed >= 18.5，含高擊飛飛出與極速突進技）
      if (speed >= 18.5) {
        const sa = (smearAcc.current[id] ?? 0) + dt
        if (sa >= 0.036 * multiThrottle) {
          smearAcc.current[id] = 0
          const slotIdx = ghostState.findIndex((g) => !g.active)
          const gm = slotIdx >= 0 ? ghostRefs.current[slotIdx] : null
          if (gm && slotIdx >= 0) {
            const st = ghostState[slotIdx]
            st.active = true
            st.age = 0
            st.maxLife = 0.15
            gm.visible = true
            gm.position.set(f.pos[0], f.pos[1] + 0.1, -0.12)
            const ang = Math.atan2(f.vel[1], f.vel[0]) - Math.PI * 0.5
            gm.rotation.set(0, 0, ang)
            const stretchY = Math.min(2.3, 1.0 + (speed - 18.0) * 0.04)
            gm.scale.set(0.75, stretchY, 0.75)
            const mat = gm.material as THREE.MeshBasicMaterial
            mat.color.set(PLAYER_COLORS[id] ?? '#38bdf8')
            mat.opacity = 0.42
          }
        } else {
          smearAcc.current[id] = sa
        }
      } else {
        smearAcc.current[id] = 0
      }
    }

    // 更新煙霧 InstancedMesh
    const im = meshRef.current
    if (im) {
      let dirty = false
      for (let i = 0; i < maxParticles; i++) {
        const p = data.slots[i]
        if (!p.active) continue
        dirty = true
        p.age += dt
        const prog = p.age / p.maxLife
        if (prog >= 1) {
          p.active = false
          data.alphaArray[i] = 0
          data.dummy.scale.setScalar(0)
          data.dummy.updateMatrix()
          im.setMatrixAt(i, data.dummy.matrix)
          continue
        }
        p.pos.addScaledVector(p.vel, dt)
        p.vel.multiplyScalar(Math.max(0, 1 - 4.5 * dt))
        p.rotZ += p.rotSpd * dt
        const sc = 0.55 + 0.85 * Math.sin(Math.min(1, prog * 1.3) * (Math.PI * 0.5))
        data.dummy.position.copy(p.pos)
        data.dummy.rotation.set(0, 0, p.rotZ)
        data.dummy.scale.setScalar(p.baseScale * sc)
        data.dummy.updateMatrix()
        im.setMatrixAt(i, data.dummy.matrix)

        const heatNow = Math.max(0, p.heat * (1 - prog * 1.35))
        if (heatNow > 0.55) {
          data.tempCol.copy(data.colFlame).lerp(data.colWhiteHot, (heatNow - 0.55) / 0.45)
        } else {
          data.tempCol.copy(data.colSmoke).lerp(data.colFlame, heatNow / 0.55)
        }
        im.setColorAt(i, data.tempCol)
        data.alphaArray[i] = (1 - Math.pow(prog, 1.6)) * 0.8
      }
      if (dirty) {
        im.instanceMatrix.needsUpdate = true
        if (im.instanceColor) im.instanceColor.needsUpdate = true
        data.alphaAttr.needsUpdate = true
      }
    }

    // 更新拉伸殘影池
    for (let i = 0; i < ghostCount; i++) {
      const st = ghostState[i]
      const gm = ghostRefs.current[i]
      if (!st.active || !gm) continue
      st.age += dt
      const t = st.age / st.maxLife
      if (t >= 1) {
        st.active = false
        gm.visible = false
      } else {
        ;(gm.material as THREE.MeshBasicMaterial).opacity = 0.42 * (1 - t)
      }
    }
  })

  return (
    <group>
      <instancedMesh
        ref={meshRef}
        args={[data.geo, data.mat, maxParticles]}
        frustumCulled={false}
      />
      {Array.from({ length: ghostCount }, (_, i) => (
        <mesh
          key={i}
          ref={(el) => { ghostRefs.current[i] = el }}
          visible={false}
          frustumCulled={false}
        >
          <capsuleGeometry args={[0.32, 0.72, 4, 8]} />
          <meshBasicMaterial
            color="#38bdf8"
            transparent
            opacity={0}
            depthWrite={false}
            blending={THREE.AdditiveBlending}
          />
        </mesh>
      ))}
    </group>
  )
}

/** 訓練模式專屬雙色擊飛預測拋物線：灰色原始軌跡 vs 亮青色 DI 後軌跡（未來 45 幀零配置更新） */
export function TrainingTrajectoryOverlay() {
  const enabled = useTrainingStore((s) => s.enabled && s.showTrajectory)
  const steps = 45

  const lines = useMemo(() => {
    const makeLine = (color: number, opacity: number) => {
      const arr = new Float32Array(steps * 3)
      const geo = new THREE.BufferGeometry()
      geo.setAttribute('position', new THREE.BufferAttribute(arr, 3))
      const mat = new THREE.LineBasicMaterial({
        color,
        transparent: true,
        opacity,
        depthTest: false,
      })
      const line = new THREE.Line(geo, mat)
      line.renderOrder = 998
      line.frustumCulled = false
      return { line, arr, geo, mat }
    }
    return {
      raw: makeLine(0x94a3b8, 0.55),
      di: makeLine(0x38bdf8, 0.95),
    }
  }, [])

  useEffect(() => () => {
    lines.raw.geo.dispose(); lines.raw.mat.dispose()
    lines.di.geo.dispose(); lines.di.mat.dispose()
  }, [lines])

  useFrame(() => {
    const dbg = latestTrajectoryDebug
    const show = enabled && dbg.active && performance.now() - dbg.updatedAt < 2600
    lines.raw.line.visible = show
    lines.di.line.visible = show
    if (!show) return

    const fillCurve = (arr: Float32Array, vx0: number, vy0: number) => {
      let px = dbg.startPos[0]
      let py = dbg.startPos[1] + 0.35
      let vx = vx0
      let vy = vy0
      const dt = 1 / 60
      const grav = Math.abs(GRAVITY)
      for (let s = 0; s < steps; s++) {
        arr[s * 3] = px
        arr[s * 3 + 1] = py
        arr[s * 3 + 2] = 0.25
        vx *= Math.max(0, 1 - 1.15 * dt)
        vy = Math.max(-24, vy - grav * dt)
        px += vx * dt
        py += vy * dt
      }
    }

    fillCurve(lines.raw.arr, dbg.rawVel[0], dbg.rawVel[1])
    fillCurve(lines.di.arr, dbg.diVel[0], dbg.diVel[1])
    ;(lines.raw.geo.attributes.position as THREE.BufferAttribute).needsUpdate = true
    ;(lines.di.geo.attributes.position as THREE.BufferAttribute).needsUpdate = true
  })

  if (!enabled) return null

  return (
    <group>
      <primitive object={lines.raw.line} />
      <primitive object={lines.di.line} />
    </group>
  )
}
