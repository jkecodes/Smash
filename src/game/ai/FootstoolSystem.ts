import type { FighterId } from '../types'

export interface FootstoolMeta {
  jumpPressedBufferFrames: number
  justSpentAirJumpFrames: number
  consecutiveFootstoolsPerformed: number
  footstoolStunRemainingFrames: number
  airborneFootstooled: boolean
}

export interface FighterFootstoolParticipant {
  id: FighterId
  x: number
  feetY: number
  velX: number
  velY: number
  isGrounded: boolean
  isDead: boolean
  teamId: number

  jumpPressedBufferFrames: number
  justSpentAirJumpFrames: number
  hitstunFrames: number
  isAttacking: boolean
  isAirdodging: boolean
  isHangingOnLedge: boolean
  consecutiveFootstoolsPerformed: number

  isIntangible: boolean
  footstoolStunRemainingFrames: number
  airborneFootstooled: boolean
  headBoxCenterOffsetY: number
  headBoxHalfWidth: number
  headBoxHalfHeight: number
  footBoxHalfWidth: number
}

export interface FootstoolEvent {
  attackerId: FighterId
  victimId: FighterId
  contactX: number
  contactY: number
  victimWasGrounded: boolean
  attackerLaunchVy: number
  victimStunFrames: number
  refundAirJump: boolean
}

export class FootstoolSystem {
  private readonly MAX_AIRBORNE_FOOTSTOOLS = 2
  private readonly ATTACKER_BOUNCE_VY = 13.8
  private readonly VICTIM_AIR_PUSH_VY = -9.5
  private readonly VICTIM_AIR_STUN_FRAMES = 26
  private readonly VICTIM_GROUND_STUN_FRAMES = 22
  private readonly JUMP_BUFFER_FRAMES = 7

  private readonly _metas = new Map<FighterId, FootstoolMeta>()
  private readonly _events: FootstoolEvent[] = []
  private readonly _eventPool: FootstoolEvent[] = []

  public getMeta(id: FighterId): FootstoolMeta {
    let m = this._metas.get(id)
    if (!m) {
      m = {
        jumpPressedBufferFrames: 0,
        justSpentAirJumpFrames: 0,
        consecutiveFootstoolsPerformed: 0,
        footstoolStunRemainingFrames: 0,
        airborneFootstooled: false,
      }
      this._metas.set(id, m)
    }
    return m
  }

  public resetFighter(id: FighterId): void {
    const m = this.getMeta(id)
    m.jumpPressedBufferFrames = 0
    m.justSpentAirJumpFrames = 0
    m.consecutiveFootstoolsPerformed = 0
    m.footstoolStunRemainingFrames = 0
    m.airborneFootstooled = false
  }

  public resetAll(): void {
    for (const id of this._metas.keys()) this.resetFighter(id)
  }

  public onJumpPressedInAir(id: FighterId): void {
    this.getMeta(id).jumpPressedBufferFrames = this.JUMP_BUFFER_FRAMES
  }

  public onAirJumpConsumed(id: FighterId): void {
    this.getMeta(id).justSpentAirJumpFrames = 3
  }

  public onFighterGroundedOrLedgeGrab(id: FighterId): void {
    this.getMeta(id).consecutiveFootstoolsPerformed = 0
  }

  public clearStun(id: FighterId): void {
    const m = this.getMeta(id)
    m.footstoolStunRemainingFrames = 0
    m.airborneFootstooled = false
  }

  public update(
    gameplayDelta: number,
    participants: readonly FighterFootstoolParticipant[],
  ): readonly FootstoolEvent[] {
    this._events.length = 0
    if (gameplayDelta <= 0) return this._events

    const frameStep = gameplayDelta * 60

    // 1. 衰減既有的踏頭硬直、跳躍緩衝與二段跳補償視窗，並同步回持久化狀態
    for (let i = 0; i < participants.length; i++) {
      const f = participants[i]
      const m = this.getMeta(f.id)

      if (f.footstoolStunRemainingFrames > 0) {
        f.footstoolStunRemainingFrames = Math.max(0, f.footstoolStunRemainingFrames - frameStep)
      }
      if (f.footstoolStunRemainingFrames <= 0) {
        f.airborneFootstooled = false
      }
      if (f.jumpPressedBufferFrames > 0) {
        f.jumpPressedBufferFrames = Math.max(0, f.jumpPressedBufferFrames - frameStep)
      }
      if (f.justSpentAirJumpFrames > 0) {
        f.justSpentAirJumpFrames = Math.max(0, f.justSpentAirJumpFrames - frameStep)
      }

      m.footstoolStunRemainingFrames = f.footstoolStunRemainingFrames
      m.airborneFootstooled = f.airborneFootstooled
      m.jumpPressedBufferFrames = f.jumpPressedBufferFrames
      m.justSpentAirJumpFrames = f.justSpentAirJumpFrames
    }

    // 2. 兩兩配對檢測「踩踏者腳底踩中對手頭頂」
    for (let i = 0; i < participants.length; i++) {
      const attacker = participants[i]
      if (!this.canPerformFootstool(attacker)) continue

      for (let j = 0; j < participants.length; j++) {
        if (i === j) continue
        const victim = participants[j]
        if (attacker.id === victim.id) continue
        if (attacker.teamId >= 0 && attacker.teamId === victim.teamId) continue
        if (!this.canBeFootstooled(victim)) continue

        const headCenterY = victim.feetY + victim.headBoxCenterOffsetY
        const dx = Math.abs(attacker.x - victim.x)
        const dy = Math.abs(attacker.feetY - headCenterY)
        const combinedHalfW = attacker.footBoxHalfWidth + victim.headBoxHalfWidth

        if (dx > combinedHalfW || dy > victim.headBoxHalfHeight) {
          continue
        }

        // --- 觸發踏頭跳（Footstool Jump）---
        const refundAirJump = attacker.justSpentAirJumpFrames > 0
        const attackerMeta = this.getMeta(attacker.id)
        attackerMeta.jumpPressedBufferFrames = 0
        attackerMeta.justSpentAirJumpFrames = 0
        attackerMeta.consecutiveFootstoolsPerformed++

        attacker.jumpPressedBufferFrames = 0
        attacker.justSpentAirJumpFrames = 0
        attacker.consecutiveFootstoolsPerformed = attackerMeta.consecutiveFootstoolsPerformed
        attacker.velY = this.ATTACKER_BOUNCE_VY
        attacker.feetY = headCenterY + victim.headBoxHalfHeight + 0.05

        const stunFrames = victim.isGrounded
          ? this.VICTIM_GROUND_STUN_FRAMES
          : this.VICTIM_AIR_STUN_FRAMES
        const victimMeta = this.getMeta(victim.id)
        victimMeta.footstoolStunRemainingFrames = stunFrames
        victimMeta.airborneFootstooled = !victim.isGrounded

        victim.footstoolStunRemainingFrames = stunFrames
        victim.airborneFootstooled = !victim.isGrounded
        if (!victim.isGrounded) {
          victim.velX *= 0.4
          victim.velY = Math.min(victim.velY, this.VICTIM_AIR_PUSH_VY)
        } else {
          victim.velX = 0
          victim.velY = 0
        }

        const idx = this._events.length
        let ev = this._eventPool[idx]
        if (!ev) {
          ev = {
            attackerId: attacker.id,
            victimId: victim.id,
            contactX: attacker.x,
            contactY: attacker.feetY,
            victimWasGrounded: victim.isGrounded,
            attackerLaunchVy: this.ATTACKER_BOUNCE_VY,
            victimStunFrames: stunFrames,
            refundAirJump,
          }
          this._eventPool[idx] = ev
        } else {
          ev.attackerId = attacker.id
          ev.victimId = victim.id
          ev.contactX = attacker.x
          ev.contactY = attacker.feetY
          ev.victimWasGrounded = victim.isGrounded
          ev.attackerLaunchVy = this.ATTACKER_BOUNCE_VY
          ev.victimStunFrames = stunFrames
          ev.refundAirJump = refundAirJump
        }
        this._events.push(ev)
        break
      }
    }

    return this._events
  }

  private canPerformFootstool(f: FighterFootstoolParticipant): boolean {
    if (f.isGrounded || f.isDead || f.isHangingOnLedge) return false
    if (f.hitstunFrames > 0 || f.footstoolStunRemainingFrames > 0) return false
    if (f.isAttacking || f.isAirdodging) return false
    if (f.consecutiveFootstoolsPerformed >= this.MAX_AIRBORNE_FOOTSTOOLS) return false
    if (f.jumpPressedBufferFrames <= 0) return false
    if (f.velY > 6.5 && f.justSpentAirJumpFrames <= 0 && f.jumpPressedBufferFrames < 4) return false
    return true
  }

  private canBeFootstooled(f: FighterFootstoolParticipant): boolean {
    if (f.isDead || f.isHangingOnLedge || f.isIntangible) return false
    if (f.hitstunFrames > 0 || f.footstoolStunRemainingFrames > 0) return false
    return true
  }
}

export const footstoolSystem = new FootstoolSystem()
