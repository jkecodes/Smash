import { useEffect, useRef } from 'react'
import { CHARACTERS } from '../game/characters'
import { GRAVITY, HALF, PLATFORM_THICKNESS } from '../game/constants'
import { runtime } from '../game/runtime'
import { stepSimulation } from '../game/sim'
import { getSteveBlocks } from '../game/skills/steveBlocks'
import { getPlatformPos, hasGround, platformSurfaceY, resolveStage, slopeAt } from '../game/stages'
import { getActiveFighterIds, useGameStore } from '../game/store'
import { raidenEye } from '../game/tortleBridge'
import { PLAYER_COLORS, type FighterId, type FsmState } from '../game/types'
import { drawFighter2D, type Pose2D } from './Fighter2DModel'

function fsmToPose2D(fsm: FsmState, grounded: boolean, vx: number): Pose2D {
  if (fsm === 'HITSTUN') return 'hitstun'
  if (fsm === 'ATTACK_STARTUP' || fsm === 'ATTACK_ACTIVE' || fsm === 'ATTACK_RECOVERY') return 'attack'
  if (fsm === 'SHIELD') return 'shield'
  if (fsm === 'DODGE') return 'dodge'
  if (fsm === 'LEDGE') return 'ledge'
  if (!grounded) return 'jump'
  if (Math.abs(vx) > 1.2) return 'run'
  return 'idle'
}

/**
 * 輕量 2D 運動學剛體（模擬 RapierRigidBody 介面），讓完全無 WebGL 的雲端／無頭瀏覽器
 * 也能透過同一套 `stepSimulation()` 進行完整格鬥、物理、技能與 AI 對戰。
 */
class SoftBody2D {
  public readonly handle: number
  public x = 0
  public y = 2
  public vx = 0
  public vy = 0
  public gravScale = 1
  public enabled = true
  private readonly colObj = { setCollisionGroups: (_g: number) => {} }

  constructor(handle: number) {
    this.handle = handle
  }

  public translation() {
    return { x: this.x, y: this.y, z: 0 }
  }

  public linvel() {
    return { x: this.vx, y: this.vy, z: 0 }
  }

  public setTranslation(v: { x: number; y: number; z?: number }, _wake?: boolean) {
    this.x = v.x
    this.y = v.y
  }

  public setLinvel(v: { x: number; y: number; z?: number }, _wake?: boolean) {
    this.vx = v.x
    this.vy = v.y
  }

  public setGravityScale(s: number, _wake?: boolean) {
    this.gravScale = s
  }

  public gravityScale() {
    return this.gravScale
  }

  public setEnabled(en: boolean) {
    this.enabled = en
  }

  public isValid() {
    return true
  }

  public collider(_idx: number) {
    return this.colObj
  }
}

export function Canvas2DFallbackStage() {
  const canvasRef = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const softBodies: Partial<Record<FighterId, SoftBody2D>> = {}
    let nextHandle = 9001
    for (const id of getActiveFighterIds()) {
      const sb = new SoftBody2D(nextHandle++)
      const f = useGameStore.getState().fighters[id]
      if (f) {
        sb.x = f.pos[0]
        sb.y = f.pos[1]
        sb.enabled = f.alive
      }
      softBodies[id] = sb
      runtime.bodies[id] = sb as unknown as typeof runtime.bodies['p1']
      runtime.handles.set(sb.handle, id)
    }

    let raf = 0
    let last = performance.now()
    let camX = 0
    let camY = 2.4
    let camSpan = 16

    const stepAndDraw = (now: number) => {
      const rawDt = Math.min(0.05, Math.max(0.001, (now - last) / 1000))
      last = now

      const st = useGameStore.getState()
      if (st.paused) {
        raf = window.requestAnimationFrame(stepAndDraw)
        return
      }

      stepSimulation(rawDt)

      const stage = resolveStage(st.stageId, st.stageForm)
      const activeIds = getActiveFighterIds()

      // 物理積分（僅在對戰進行且無頓幀／過場時推進）
      if (
        st.phase === 'playing' &&
        !st.paused &&
        !st.ultCutin &&
        st.countdown !== 'VS' &&
        runtime.hitstopMs <= 0
      ) {
        const effDt = Math.min(rawDt, 1 / 30) * (st.slowMo > 0 && st.slowMo < 1 ? st.slowMo : 1)
        for (let i = 0; i < activeIds.length; i++) {
          const id = activeIds[i]
          const f = st.fighters[id]
          const sb = softBodies[id]
          if (!f || !sb || !sb.enabled || !f.alive) continue

          const prevFeet = sb.y - HALF
          sb.vy += GRAVITY * sb.gravScale * effDt
          sb.x += sb.vx * effDt
          sb.y += sb.vy * effDt

          const newFeet = sb.y - HALF
          // 1) 主舞台地面接住
          if (sb.vy <= 0 && !slopeAt(stage.slopes, sb.x, 0.25) && hasGround(stage, sb.x) && prevFeet >= -0.45 && newFeet <= 0.02) {
            sb.y = HALF
            sb.vy = 0
          }
          // 2) 穿透層板接住
          if (sb.vy <= 0 && f.dropMs <= 0) {
            for (let pi = 0; pi < stage.platforms.length; pi++) {
              const p = stage.platforms[pi]
              const pPos = getPlatformPos(p, runtime.stageTime)
              if (Math.abs(sb.x - pPos.x) > p.w / 2 + 0.32) continue
              const sy = platformSurfaceY(p, pPos, sb.x)
              if (prevFeet >= sy - 0.45 && sb.y - HALF <= sy + 0.04) {
                sb.y = sy + HALF
                sb.vy = 0
                break
              }
            }
          }
        }
      }

      // ---- 2D Canvas 繪製
      const cvs = canvasRef.current
      if (cvs) {
        const dpr = Math.min(1.5, window.devicePixelRatio || 1)
        const vw = Math.max(320, window.innerWidth)
        const vh = Math.max(240, window.innerHeight)
        if (cvs.width !== Math.round(vw * dpr) || cvs.height !== Math.round(vh * dpr)) {
          cvs.width = Math.round(vw * dpr)
          cvs.height = Math.round(vh * dpr)
        }
        const g = cvs.getContext('2d')
        if (g) {
          g.setTransform(dpr, 0, 0, dpr, 0, 0)

          // 相機追蹤所有存活角色
          let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity, aliveCnt = 0
          for (const id of activeIds) {
            const f = st.fighters[id]
            if (!f?.alive) continue
            aliveCnt++
            if (f.pos[0] < minX) minX = f.pos[0]
            if (f.pos[0] > maxX) maxX = f.pos[0]
            if (f.pos[1] < minY) minY = f.pos[1]
            if (f.pos[1] > maxY) maxY = f.pos[1]
          }
          const tgtX = aliveCnt > 0 ? Math.max(-14, Math.min(14, (minX + maxX) * 0.5)) : 0
          const tgtY = aliveCnt > 0 ? Math.max(1.2, Math.min(9, (minY + maxY) * 0.5 + 1.0)) : 2.5
          const tgtSpan = aliveCnt > 1 ? Math.max(15, Math.min(34, (maxX - minX) * 0.8 + 10, (maxY - minY) * 1.4 + 10)) : 16
          const lerp = 1 - Math.pow(0.015, rawDt)
          camX += (tgtX - camX) * lerp
          camY += (tgtY - camY) * lerp
          camSpan += (tgtSpan - camSpan) * lerp

          const pxPerUnit = Math.min(vw / camSpan, vh / (camSpan * 0.62))
          const shakeX = runtime.shake > 0.01 ? (Math.random() - 0.5) * runtime.shake * 14 : 0
          const shakeY = runtime.shake > 0.01 ? (Math.random() - 0.5) * runtime.shake * 14 : 0
          const toSx = (wx: number) => vw * 0.5 + (wx - camX) * pxPerUnit + shakeX
          const toSy = (wy: number) => vh * 0.54 - (wy - camY) * pxPerUnit + shakeY

          // 背景漸層
          const theme = stage.theme
          const bgGrad = g.createLinearGradient(0, 0, 0, vh)
          bgGrad.addColorStop(0, theme.bg)
          bgGrad.addColorStop(1, '#05070e')
          g.fillStyle = bgGrad
          g.fillRect(0, 0, vw, vh)

          // 舞台底盤＋安全邊界
          const slabW = stage.half.x * 2 * pxPerUnit
          const slabX = toSx(-stage.half.x)
          const slabY = toSy(0)
          g.fillStyle = theme.mainColor
          g.fillRect(slabX, slabY, slabW, 0.9 * pxPerUnit)
          g.fillStyle = theme.accentColor
          g.fillRect(slabX, slabY, slabW, 0.18 * pxPerUnit)
          g.fillStyle = '#0f172a'
          g.fillRect(slabX + slabW * 0.08, slabY + 0.9 * pxPerUnit, slabW * 0.84, 5.5 * pxPerUnit)

          // 舞台洞口（多島嶼）
          if (stage.gaps?.length) {
            g.fillStyle = theme.bg
            for (const gp of stage.gaps) {
              const gx = toSx(gp.x0)
              const gw = (gp.x1 - gp.x0) * pxPerUnit
              g.fillRect(gx, slabY - 2, gw, 7 * pxPerUnit)
            }
          }

          // 實體方塊與斜坡
          for (const so of stage.solids ?? []) {
            g.fillStyle = theme.mainColor
            g.fillRect(toSx(so.x - so.w / 2), toSy(so.y + so.h), so.w * pxPerUnit, so.h * pxPerUnit)
            g.strokeStyle = theme.accentColor
            g.lineWidth = 2
            g.strokeRect(toSx(so.x - so.w / 2), toSy(so.y + so.h), so.w * pxPerUnit, so.h * pxPerUnit)
          }
          for (const sl of stage.slopes ?? []) {
            g.fillStyle = theme.mainColor
            g.beginPath()
            g.moveTo(toSx(sl.x0), toSy(sl.y0))
            g.lineTo(toSx(sl.x1), toSy(sl.y1))
            g.lineTo(toSx(sl.x1), toSy(0))
            g.lineTo(toSx(sl.x0), toSy(0))
            g.closePath()
            g.fill()
            g.strokeStyle = theme.accentColor
            g.lineWidth = 3
            g.beginPath()
            g.moveTo(toSx(sl.x0), toSy(sl.y0))
            g.lineTo(toSx(sl.x1), toSy(sl.y1))
            g.stroke()
          }

          // Steve 方塊
          for (const b of getSteveBlocks()) {
            g.fillStyle = '#78563a'
            g.fillRect(toSx(b.x - 0.5), toSy(b.y + 0.5), pxPerUnit, pxPerUnit)
            g.fillStyle = '#4ade80'
            g.fillRect(toSx(b.x - 0.5), toSy(b.y + 0.5), pxPerUnit, 0.22 * pxPerUnit)
          }

          // 層板
          for (const p of stage.platforms) {
            const pPos = getPlatformPos(p, runtime.stageTime)
            const px0 = toSx(pPos.x - p.w / 2)
            const py0 = toSy(pPos.y)
            const pw = p.w * pxPerUnit
            const ph = Math.max(4, PLATFORM_THICKNESS * pxPerUnit)
            if (p.tilt) {
              g.save()
              g.translate(toSx(pPos.x), py0)
              g.rotate(-Math.atan(p.tilt))
              g.fillStyle = p.edgeColor ?? theme.platEdgeColor
              g.fillRect(-pw / 2, 0, pw, ph)
              g.restore()
            } else {
              g.fillStyle = p.edgeColor ?? theme.platEdgeColor
              g.fillRect(px0, py0, pw, ph)
            }
          }

          // 區域效果（Zones）
          for (const z of runtime.zones) {
            g.save()
            g.globalAlpha = 0.28
            g.fillStyle = z.color
            g.beginPath()
            g.arc(toSx(z.pos[0]), toSy(z.pos[1]), z.radius * pxPerUnit, 0, Math.PI * 2)
            g.fill()
            g.globalAlpha = 0.75
            g.strokeStyle = z.color
            g.lineWidth = 2
            g.stroke()
            g.restore()
          }

          // 大招球
          if (runtime.ball) {
            const b = runtime.ball
            const bx = toSx(b.pos[0]), by = toSy(b.pos[1]), br = b.radius * pxPerUnit
            const hpPct = Math.max(0, b.hp / Math.max(1, b.maxHp))
            const ballCol = hpPct > 0.6 ? '#5eead4' : hpPct > 0.3 ? '#fde047' : '#ef4444'
            g.save()
            g.fillStyle = ballCol
            g.beginPath(); g.arc(bx, by, br, 0, Math.PI * 2); g.fill()
            g.strokeStyle = '#ffffff'
            g.lineWidth = 2.5
            g.beginPath()
            g.arc(bx, by, br * 1.18, 0, Math.PI * 2)
            g.moveTo(bx - br * 1.1, by - br * 0.25); g.lineTo(bx + br * 1.1, by - br * 0.25)
            g.moveTo(bx - br * 0.25, by - br * 1.1); g.lineTo(bx - br * 0.25, by + br * 1.1)
            g.stroke()
            g.restore()
          }

          // 召喚物（Summons）
          for (const sum of runtime.summons) {
            const sx = toSx(sum.pos[0]), sy = toSy(sum.pos[1]), sr = Math.max(8, sum.radius * pxPerUnit)
            g.save()
            g.fillStyle = sum.color || '#facc15'
            g.beginPath(); g.arc(sx, sy, sr, 0, Math.PI * 2); g.fill()
            g.strokeStyle = '#ffffff'; g.lineWidth = 2; g.stroke()
            if (sum.label) {
              g.fillStyle = '#ffffff'; g.font = 'bold 11px sans-serif'; g.textAlign = 'center'
              g.fillText(sum.label, sx, sy - sr - 4)
            }
            g.restore()
          }

          // 角色（全角色 2D 向量模型）
          const timeSec = now / 1000
          for (const id of activeIds) {
            const f = st.fighters[id]
            if (!f?.alive) continue
            const ch = CHARACTERS[f.character]
            const fx = toSx(f.pos[0])
            const fy = toSy(f.pos[1])
            const sc = (ch?.scale ?? 1) * 1.1
            const uPx = sc * pxPerUnit
            const h = 1.65 * uPx
            const pCol = st.teamMode ? ['#ef4444', '#3b82f6', '#facc15', '#22c55e'][(st.teams[id] ?? 0) % 4] : PLAYER_COLORS[id]

            g.save()
            if (f.grounded) {
              g.fillStyle = 'rgba(0,0,0,0.38)'
              g.beginPath(); g.ellipse(fx, fy + 0.85 * pxPerUnit, 0.48 * uPx, 0.14 * uPx, 0, 0, Math.PI * 2); g.fill()
            }
            if (f.invulnMs > 0 && Math.floor(now / 65) % 2 === 0) g.globalAlpha = 0.52

            // 大招待機金光 / 雷電惡曜之眼紫環 / 玉璋護盾橘光
            if (f.ultReady) {
              g.strokeStyle = '#fde047'
              g.lineWidth = 3.5
              g.beginPath(); g.arc(fx, fy, h * 0.62, 0, Math.PI * 2); g.stroke()
            }
            if ((raidenEye[id] ?? 0) > 0) {
              g.strokeStyle = '#a855f7'
              g.lineWidth = 3
              g.beginPath(); g.arc(fx, fy - h * 0.1, h * 0.72, 0, Math.PI * 2); g.stroke()
            }
            if ((f.jadeShieldHp ?? 0) > 0) {
              g.strokeStyle = '#fb923c'
              g.fillStyle = 'rgba(251, 146, 60, 0.18)'
              g.lineWidth = 3
              g.beginPath(); g.arc(fx, fy, h * 0.68, 0, Math.PI * 2); g.fill(); g.stroke()
            }

            drawFighter2D(g, {
              charId: f.character,
              x: fx,
              y: fy,
              unitPx: uPx,
              facing: f.facing[0] >= 0 ? 1 : -1,
              pose: fsmToPose2D(f.fsm, f.grounded, f.vel[0]),
              timeSec,
              flash: f.flashMs > 0,
              velX: f.vel[0],
              velY: f.vel[1],
            })

            // 護盾泡泡
            if (f.fsm === 'SHIELD') {
              const shR = (0.55 + (f.shield / 100) * 0.6) * pxPerUnit
              g.fillStyle = 'rgba(56, 189, 248, 0.25)'
              g.strokeStyle = '#38bdf8'
              g.lineWidth = 2.5
              g.beginPath(); g.arc(fx, fy, shR, 0, Math.PI * 2); g.fill(); g.stroke()
            }

            // 頭上玩家標記
            g.fillStyle = pCol
            g.font = 'bold 12px sans-serif'
            g.textAlign = 'center'
            g.fillText(id.toUpperCase(), fx, fy - h * 0.78)
            g.beginPath()
            g.moveTo(fx - 6, fy - h * 0.7)
            g.lineTo(fx + 6, fy - h * 0.7)
            g.lineTo(fx, fy - h * 0.6)
            g.closePath()
            g.fill()
            g.restore()
          }

          // 投射物
          for (const pr of runtime.projectiles) {
            g.fillStyle = pr.color || '#fde047'
            g.beginPath()
            g.arc(toSx(pr.pos[0]), toSy(pr.pos[1]), Math.max(4, pr.radius * pxPerUnit), 0, Math.PI * 2)
            g.fill()
            g.strokeStyle = '#ffffff'
            g.lineWidth = 1.5
            g.stroke()
          }

          // 簡易特效（環／光束／劈砍／文字）
          for (const fx of runtime.fx) {
            const age = (now - fx.createdAt) / Math.max(1, fx.ttl)
            if (age < 0 || age >= 1) continue
            const x = toSx(fx.pos[0]), y = toSy(fx.pos[1])
            g.save()
            g.globalAlpha = Math.max(0, 1 - age)
            if (fx.kind === 'text' && fx.text) {
              g.fillStyle = fx.color || '#ffffff'
              g.font = 'bold 14px sans-serif'
              g.textAlign = 'center'
              g.fillText(fx.text, x, y - age * 18)
            } else if (fx.kind === 'ring' || fx.kind === 'slash') {
              g.strokeStyle = fx.color || '#ffffff'
              g.lineWidth = 3
              g.beginPath()
              g.arc(x, y, Math.max(6, (fx.radius ?? 1.5) * (0.3 + age * 0.85) * pxPerUnit), 0, Math.PI * 2)
              g.stroke()
            } else if (fx.kind === 'pillar') {
              const pw = Math.max(6, (fx.radius ?? 0.9) * pxPerUnit * 0.8)
              g.fillStyle = fx.color || '#e9d5ff'
              g.fillRect(x - pw / 2, y - 9 * pxPerUnit, pw, 9 * pxPerUnit)
            } else if (fx.kind === 'beam') {
              const len = (fx.length ?? 6) * pxPerUnit
              const dir = Math.sin(fx.yaw ?? Math.PI / 2) >= 0 ? 1 : -1
              g.strokeStyle = fx.color || '#ffffff'
              g.lineWidth = Math.max(3, (fx.radius ?? 0.3) * pxPerUnit * 1.4)
              g.beginPath()
              g.moveTo(x, y)
              g.lineTo(x + dir * len, y)
              g.stroke()
            } else {
              g.fillStyle = fx.color || '#fde047'
              g.beginPath()
              g.arc(x, y, 5 + age * 8, 0, Math.PI * 2)
              g.fill()
            }
            g.restore()
          }
        }
      }

      raf = window.requestAnimationFrame(stepAndDraw)
    }

    raf = window.requestAnimationFrame(stepAndDraw)
    return () => {
      window.cancelAnimationFrame(raf)
      for (const id of Object.keys(softBodies) as FighterId[]) {
        const sb = softBodies[id]
        if (!sb) continue
        runtime.handles.delete(sb.handle)
        if (runtime.bodies[id] === (sb as unknown as typeof runtime.bodies['p1'])) {
          runtime.bodies[id] = null
        }
      }
    }
  }, [])

  return (
    <div className="relative h-full w-full">
      <canvas ref={canvasRef} className="block h-full w-full" />
      <div className="pointer-events-none fixed right-3 top-3 z-20 rounded-full border border-white/20 bg-black/65 px-2.5 py-0.5 text-[11px] font-bold text-cyan-200 backdrop-blur">
        2D 相容模式（無 WebGL）
      </div>
    </div>
  )
}
