import * as THREE from 'three'
import type { FighterId, FighterState, SmashBall } from '../types'

export interface SmashBallConfig {
  maxHp: number
  cruiseSpeed: number
  maxSpeed: number
  turnResponsiveness: number
  evadeRadius: number
  evadeStrength: number
  maxLifetimeSec: number
}

/**
 * 大招集氣球（Smash Ball）巡航與逃逸控制器：
 * - 多段巡航路徑（於舞台安全區內平滑轉向、避免卡牆或飛出死亡線）
 * - 玩家靠近微幅斜上排斥力（Proximity Evasion Force）
 * - 受擊衰減擊飛推力與重選遠端巡航點
 * - 超時自動朝高空安全線外退場
 * 全程零每幀記憶體分配（Zero-Allocation）。
 */
export class SmashBallController {
  public lastAttackerId: FighterId | null = null
  private isLeavingArena = false
  private readonly targetWaypoint = new THREE.Vector2()
  private readonly _desiredVel = new THREE.Vector2()
  private readonly _evadeForce = new THREE.Vector2()
  private readonly _toTarget = new THREE.Vector2()

  public readonly cfg: SmashBallConfig = {
    maxHp: 30,
    cruiseSpeed: 4.8,
    maxSpeed: 14.5,
    turnResponsiveness: 2.6,
    evadeRadius: 2.8,
    evadeStrength: 4.5,
    maxLifetimeSec: 28,
  }

  public reset() {
    this.lastAttackerId = null
    this.isLeavingArena = false
    this.targetWaypoint.set(0, 3.8)
  }

  public initFromBall(b: SmashBall, stageHalfX: number) {
    this.lastAttackerId = null
    this.isLeavingArena = false
    this.pickNextPatrolWaypoint(b.pos[0], stageHalfX)
  }

  private patrolRange(stageHalfX: number) {
    const boundX = Math.max(4.5, Math.min(stageHalfX, 16.5) * 1.15)
    return { minX: -boundX, maxX: boundX, minY: 1.6, maxY: 6.2 }
  }

  private pickNextPatrolWaypoint(curX: number, stageHalfX: number) {
    const b = this.patrolRange(stageHalfX)
    const preferOppositeSide = curX > 0 ? -1 : 1
    const halfSpan = (b.maxX - b.minX) * 0.5
    const nextX = THREE.MathUtils.clamp(
      preferOppositeSide * (halfSpan * (0.35 + Math.random() * 0.65)),
      b.minX,
      b.maxX,
    )
    const nextY = THREE.MathUtils.lerp(b.minY, b.maxY, Math.random())
    this.targetWaypoint.set(nextX, nextY)
  }

  public applyHit(
    b: SmashBall,
    attackerId: FighterId,
    damage: number,
    dirX: number,
    dirY: number,
    knockbackUnits: number,
    stageHalfX: number,
  ): boolean {
    if (this.isLeavingArena) return false
    this.lastAttackerId = attackerId
    b.hp -= damage
    b.flashMs = 160
    if (b.hp <= 0) {
      this.reset()
      return true
    }

    const impulseSpeed = Math.min(11.0, 3.5 + knockbackUnits * 0.08)
    let vx = b.vel[0] + dirX * impulseSpeed
    let vy = b.vel[1] + dirY * impulseSpeed
    const mag = Math.hypot(vx, vy)
    if (mag > this.cfg.maxSpeed) {
      const s = this.cfg.maxSpeed / mag
      vx *= s
      vy *= s
    }
    b.vel[0] = vx
    b.vel[1] = vy
    this.pickNextPatrolWaypoint(b.pos[0], stageHalfX)
    return false
  }

  /** @returns true 表示仍留在場上；false 表示已超時飛離舞台可回收 */
  public update(
    b: SmashBall,
    dt: number,
    fighters: Record<FighterId, FighterState>,
    activeIds: readonly FighterId[],
    stageHalfX: number,
  ): boolean {
    if (dt <= 0) return true
    const ms = dt * 1000
    b.ttlMs -= ms
    b.flashMs = Math.max(0, b.flashMs - ms)
    b.turnMs = Math.max(0, b.turnMs - ms)
    b.invulnMs = Math.max(0, (b.invulnMs ?? 0) - ms)

    const bounds = this.patrolRange(stageHalfX)

    // 剛從持大招者體內被打掉出來的 0.5 秒：保留拋物線彈飛弧度
    if ((b.invulnMs ?? 0) > 0) {
      b.vel[1] -= 10.5 * dt
      b.pos[0] += b.vel[0] * dt
      b.pos[1] += b.vel[1] * dt
      if (b.pos[1] < bounds.minY - 0.35) {
        b.pos[1] = bounds.minY - 0.35
        b.vel[1] = Math.abs(b.vel[1]) * 0.75 + 2.0
      }
      return true
    }

    if (!this.isLeavingArena && b.ttlMs <= 0) {
      this.isLeavingArena = true
      this.targetWaypoint.set(b.pos[0] * 0.5, bounds.maxY + 12.0)
    }

    if (this.isLeavingArena && b.pos[1] > bounds.maxY + 9.0) {
      this.reset()
      return false
    }

    this._toTarget.set(this.targetWaypoint.x - b.pos[0], this.targetWaypoint.y - b.pos[1])
    const distToWaypoint = this._toTarget.length()

    if (!this.isLeavingArena && distToWaypoint < 1.1) {
      this.pickNextPatrolWaypoint(b.pos[0], stageHalfX)
      this._toTarget.set(this.targetWaypoint.x - b.pos[0], this.targetWaypoint.y - b.pos[1])
    }
    const dLen = this._toTarget.length()
    if (dLen > 0.001) {
      const targetSpeed = this.isLeavingArena ? this.cfg.cruiseSpeed * 1.85 : this.cfg.cruiseSpeed
      this._desiredVel.copy(this._toTarget).divideScalar(dLen).multiplyScalar(targetSpeed)
    }

    // 掃描鄰近角色產生微幅斜上方排斥閃避力
    this._evadeForce.set(0, 0)
    if (!this.isLeavingArena) {
      const evadeR2 = this.cfg.evadeRadius * this.cfg.evadeRadius
      for (let i = 0; i < activeIds.length; i++) {
        const f = fighters[activeIds[i]]
        if (!f || !f.alive) continue
        const dx = b.pos[0] - f.pos[0]
        const dy = b.pos[1] - (f.pos[1] + 0.9)
        const distSq = dx * dx + dy * dy
        if (distSq > 0.001 && distSq < evadeR2) {
          const dist = Math.sqrt(distSq)
          const falloff = 1.0 - dist / this.cfg.evadeRadius
          this._evadeForce.x += (dx / dist) * falloff * this.cfg.evadeStrength
          this._evadeForce.y += (dy / dist + 0.25) * falloff * this.cfg.evadeStrength
        }
      }
    }

    const targetVx = this._desiredVel.x + this._evadeForce.x
    const targetVy = this._desiredVel.y + this._evadeForce.y
    const blend = 1.0 - Math.exp(-this.cfg.turnResponsiveness * dt)

    b.vel[0] = THREE.MathUtils.lerp(b.vel[0], targetVx, blend)
    b.vel[1] = THREE.MathUtils.lerp(b.vel[1], targetVy, blend)
    b.pos[0] += b.vel[0] * dt
    b.pos[1] += b.vel[1] * dt

    if (!this.isLeavingArena) {
      if (b.pos[1] < bounds.minY - 0.35) {
        b.pos[1] = bounds.minY - 0.35
        b.vel[1] = Math.abs(b.vel[1]) * 0.8 + 1.5
      } else if (b.pos[1] > bounds.maxY + 2.2) {
        b.pos[1] = bounds.maxY + 2.2
        b.vel[1] = -Math.abs(b.vel[1]) * 0.5
      }
      if (Math.abs(b.pos[0]) > bounds.maxX + 1.2) {
        b.pos[0] = Math.sign(b.pos[0]) * (bounds.maxX + 1.2)
        b.vel[0] *= -0.7
      }
    }

    return true
  }
}

export const smashBallController = new SmashBallController()
