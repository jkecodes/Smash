import type { FighterId, SmashBall } from '../types'

export interface StandbyFighterAuraState {
  fighterId: FighterId
  hasFinalSmashReady: boolean
  standbyElapsedSec: number
  accumulatedDropDamage: number
}

/**
 * 大招待機光環（Final Smash Standby）與打落重生管理器：
 * 1. 大招待機最長維持 20 秒，最後 4 秒光環閃爍加速提示，超時自動消散
 * 2. 持有光環被重擊命中（單發 >= 15% 有 60% 機率掉球；或持球期間累計 >= 38% 必定掉球）
 *    → 從頭頂斜上方噴出剩餘 35% 血量的殘血大招球（一觸即破）
 * 3. 若持球者來不及開大就被 KO 出局 → 必定在最後有效舞台安全座標噴出剩餘 50% 血量的大招球
 * 4. 噴出瞬間賦予 28 幀（約 0.47 秒）無敵保護期，防止同一招多段攻擊立即把球砍破
 */
export class SmashBallDropAndStandbyManager {
  private readonly MAX_STANDBY_DURATION_SEC = 20.0
  private readonly SINGLE_HIT_DROP_THRESHOLD = 15.0
  private readonly SINGLE_HIT_DROP_CHANCE = 0.60
  private readonly CUMULATIVE_DROP_DAMAGE = 38.0
  private readonly DROP_HP_RATIO = 0.35
  private readonly KO_DROP_HP_RATIO = 0.50
  private readonly DROP_GRACE_FRAMES = 28

  private readonly auras = new Map<FighterId, StandbyFighterAuraState>()
  private readonly lastSafeStagePos: Partial<Record<FighterId, [number, number]>> = {}
  private dropGraceRemainingFrames = 0

  public get isSmashBallInDropGracePeriod(): boolean {
    return this.dropGraceRemainingFrames > 0
  }

  public reset() {
    this.auras.clear()
    for (const k of Object.keys(this.lastSafeStagePos)) delete this.lastSafeStagePos[k as FighterId]
    this.dropGraceRemainingFrames = 0
  }

  public grantFinalSmash(fighterId: FighterId) {
    this.auras.set(fighterId, {
      fighterId,
      hasFinalSmashReady: true,
      standbyElapsedSec: 0,
      accumulatedDropDamage: 0,
    })
  }

  public consumeOrClearFinalSmash(fighterId: FighterId) {
    this.auras.delete(fighterId)
  }

  public hasFinalSmash(fighterId: FighterId): boolean {
    return this.auras.get(fighterId)?.hasFinalSmashReady ?? false
  }

  public getRemainingMs(fighterId: FighterId): number {
    const aura = this.auras.get(fighterId)
    if (!aura || !aura.hasFinalSmashReady) return 0
    return Math.max(0, (this.MAX_STANDBY_DURATION_SEC - aura.standbyElapsedSec) * 1000)
  }

  public recordSafeStagePos(fighterId: FighterId, x: number, y: number) {
    const cur = this.lastSafeStagePos[fighterId]
    if (cur) {
      cur[0] = x
      cur[1] = y
    } else {
      this.lastSafeStagePos[fighterId] = [x, y]
    }
  }

  public onStandbyFighterDamaged(
    defenderId: FighterId,
    posX: number,
    posY: number,
    incomingDamage: number,
    impulseDirX: number,
    stageHalfX: number,
    ballAlreadyActive: boolean,
    maxBallHp = 30.0,
  ): SmashBall | null {
    const aura = this.auras.get(defenderId)
    if (!aura || !aura.hasFinalSmashReady) return null

    aura.accumulatedDropDamage += incomingDamage
    const meetsSingleHit = incomingDamage >= this.SINGLE_HIT_DROP_THRESHOLD
    const meetsCumulative = aura.accumulatedDropDamage >= this.CUMULATIVE_DROP_DAMAGE
    if (!meetsSingleHit && !meetsCumulative) return null
    if (!meetsCumulative && Math.random() > this.SINGLE_HIT_DROP_CHANCE) return null
    if (ballAlreadyActive) return null

    this.auras.delete(defenderId)
    const dir = Math.abs(impulseDirX) > 0.1 ? Math.sign(impulseDirX) : (Math.random() > 0.5 ? 1 : -1)
    const safeDir = Math.abs(posX + dir * 3.2) > stageHalfX - 0.8 ? (-Math.sign(posX) || dir) : dir
    return this.createEjectedBall(posX, posY + 1.3, safeDir * 5.2, 7.5, maxBallHp, maxBallHp * this.DROP_HP_RATIO)
  }

  public onStandbyFighterKO(
    defenderId: FighterId,
    fallbackX: number,
    fallbackY: number,
    stageHalfX: number,
    ballAlreadyActive: boolean,
    maxBallHp = 30.0,
  ): SmashBall | null {
    const aura = this.auras.get(defenderId)
    if (!aura || !aura.hasFinalSmashReady) return null

    this.auras.delete(defenderId)
    if (ballAlreadyActive) return null

    const saved = this.lastSafeStagePos[defenderId]
    const safeBoundX = Math.max(1.5, stageHalfX - 1.5)
    const rawX = saved ? saved[0] : fallbackX
    const rawY = saved ? saved[1] : fallbackY
    const spawnX = Math.max(-safeBoundX, Math.min(safeBoundX, rawX))
    const spawnY = Math.max(2.2, Math.min(8.0, rawY + 1.2))
    const popX = (spawnX > 0 ? -1 : spawnX < 0 ? 1 : (Math.random() > 0.5 ? 1 : -1)) * 2.2
    return this.createEjectedBall(spawnX, spawnY, popX, 7.5, maxBallHp, maxBallHp * this.KO_DROP_HP_RATIO)
  }

  public update(gameplayDelta: number, outExpiredIds: FighterId[]): void {
    outExpiredIds.length = 0
    if (gameplayDelta <= 0) return

    if (this.dropGraceRemainingFrames > 0) {
      this.dropGraceRemainingFrames = Math.max(0, this.dropGraceRemainingFrames - gameplayDelta * 60)
    }

    for (const [id, aura] of this.auras.entries()) {
      aura.standbyElapsedSec += gameplayDelta
      if (aura.standbyElapsedSec >= this.MAX_STANDBY_DURATION_SEC) {
        outExpiredIds.push(id)
        this.auras.delete(id)
      }
    }
  }

  private createEjectedBall(
    spawnX: number,
    spawnY: number,
    vx: number,
    vy: number,
    maxBallHp: number,
    remainingHp: number,
  ): SmashBall {
    this.dropGraceRemainingFrames = this.DROP_GRACE_FRAMES
    const invulnMs = Math.round((this.DROP_GRACE_FRAMES * 1000) / 60)
    return {
      pos: [spawnX, spawnY, 0],
      vel: [vx, vy, 0],
      hp: Math.max(5.0, remainingHp),
      maxHp: maxBallHp,
      radius: 0.55,
      ttlMs: 18000,
      turnMs: 1100,
      flashMs: invulnMs,
      invulnMs,
    }
  }
}

export const smashBallDropManager = new SmashBallDropAndStandbyManager()
