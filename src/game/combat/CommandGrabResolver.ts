import type { FighterId, FighterState, KnockbackDef } from '../types'

export interface CommandGrabMoveSpec {
  moveId: string
  totalCinematicsFrames: number
  damagePercent: number
  knockback: KnockbackDef
  /** 抓到人後將受害者固定在施放者身前的相對偏移 */
  holdOffsetX: number
  holdOffsetY: number
}

export interface CommandGrabActiveState {
  isExecuting: boolean
  attackerId: FighterId
  victimId: FighterId
  elapsedFrames: number
  spec: CommandGrabMoveSpec
}

/**
 * 指令投／必殺抓投判定器：
 * - 無視一般護盾與當身反擊架勢
 * - 不參與地面武器互抵（No Clank）
 * - 無連打掙脫（Unmashable），鎖定固定演出幀數後套用完整傷害與擊飛
 */
export class CommandGrabResolver {
  private readonly activeGrabs = new Map<FighterId, CommandGrabActiveState>()

  public isAttackerInCommandGrab(fighterId: FighterId): boolean {
    return this.activeGrabs.has(fighterId)
  }

  public isVictimCommandGrabbed(fighterId: FighterId): boolean {
    for (const state of this.activeGrabs.values()) {
      if (state.victimId === fighterId) return true
    }
    return false
  }

  public tryExecuteCommandGrab(
    attackerId: FighterId,
    victimId: FighterId,
    victimIsIntangible: boolean,
    spec: CommandGrabMoveSpec,
  ): boolean {
    if (victimIsIntangible || attackerId === victimId || this.isVictimCommandGrabbed(victimId) || this.activeGrabs.has(attackerId)) {
      return false
    }

    this.activeGrabs.set(attackerId, {
      isExecuting: true,
      attackerId,
      victimId,
      elapsedFrames: 0,
      spec,
    })
    return true
  }

  public cancelForFighter(fighterId: FighterId): void {
    this.activeGrabs.delete(fighterId)
    for (const [attId, st] of this.activeGrabs.entries()) {
      if (st.victimId === fighterId) {
        this.activeGrabs.delete(attId)
      }
    }
  }

  public resetAll(): void {
    this.activeGrabs.clear()
  }

  public update(
    gameplayDelta: number,
    getFighter: (id: FighterId) => FighterState | undefined,
    lockVictimPosition: (attacker: FighterState, victim: FighterState, holdOffsetX: number, holdOffsetY: number) => void,
    onFinalThrowRelease: (attackerId: FighterId, victimId: FighterId, spec: CommandGrabMoveSpec) => void,
  ): void {
    if (gameplayDelta <= 0 || this.activeGrabs.size === 0) return
    const frameStep = gameplayDelta * 60

    for (const [attackerId, state] of this.activeGrabs.entries()) {
      const attacker = getFighter(attackerId)
      const victim = getFighter(state.victimId)

      if (!attacker || !victim || !attacker.alive || !victim.alive) {
        this.activeGrabs.delete(attackerId)
        continue
      }

      state.elapsedFrames += frameStep
      lockVictimPosition(attacker, victim, state.spec.holdOffsetX, state.spec.holdOffsetY)

      if (state.elapsedFrames >= state.spec.totalCinematicsFrames) {
        this.activeGrabs.delete(attackerId)
        onFinalThrowRelease(attackerId, state.victimId, state.spec)
      }
    }
  }
}

export const commandGrabResolver = new CommandGrabResolver()
