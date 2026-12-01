import { useEffect, useRef } from 'react'
import { zouLast } from '../game/skills/hakuriSkills'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { classifySkillAnim, computeSkillPose } from '../game/skillAnimations'
import { runtime } from '../game/runtime'
import { PARTNERS, PARTNER_IDS } from '../game/partners'
import { useGameStore } from '../game/store'
import { getProjHeat } from '../game/projHeat'
import { getSteveInv } from '../game/skills/steveBlocks'
import { FireflyModel } from './FireflyModel'
import { AcheronForm } from './AcheronForm'
import { PearForm } from './PearForm'
import { tetoPear } from '../game/tortleBridge'
import { YokaiSword } from './YokaiSword'
import { BandInstrument, BAND_INSTRUMENT_IDS } from './BandInstrument'
import { CustomAvatar, CUSTOM_STYLE_OF } from './CustomAvatars'
import { NewIndieModel, NEW_INDIE_MODEL_STYLE } from './NewIndieModels'
import { AnimeHeadExtras, AnimeBodyExtras, AnimeHandExtras, CUSTOM_HAND_IDS } from './AnimeModelExtras'
import { ChessPieceModel } from './ChessPieceModel'
import { MahjongModel } from './MahjongModel'
import { RaidenEyeRing } from './RaidenEyeRing'
import { RaloudWheel3D } from './RaloudWheel3D'
import { evaluateUltLimbPose, getUltActorPose, type UltLimbPoseTarget } from '../game/ai/UltActorPose'
import { ultTimelineClock } from '../game/ai/UltTimelineClock'
import type { CharacterId, FighterId } from '../game/types'

const RETRO_IDS = new Set<CharacterId>([
  'pacman', 'mario', 'invader', 'bomber', 'snake',
  'frogger', 'kong', 'pong', 'reimu', 'marisa',
  'ryu', 'chunli', 'yugi', 'kaiba',
  'omnom', 'tom', 'ben', 'crossy', 'red', 'steve', 'arisa',
  'chihiro', 'ichi', 'ruri', 'nona', 'gojo', 'deku', 'yodaka', 'saki', 'spe', 'kaoruko',
  'stelle', 'lumine', 'miyabi', 'rover', 'rapi', 'akira', 'kotone', 'hutao', 'seija', 'youmu',
  'luigi', 'blinky', 'diddy', 'creeper', 'chuck', 'suzuka', 'firefly', 'ellen', 'jinhsi', 'anis', 'erika', 'vaus',
  ...PARTNER_IDS,
])

type AnimePreset = {
  body: string; hair: string; accent: string; head?: string; bladeColor?: string; eye?: string
  prop?: 'katana' | 'spear' | 'orb' | 'horns' | 'ears' | 'bat' | 'rifle' | 'hat' | 'mic' | 'needle' | 'book'
  style?: 'sword' | 'spear' | 'martial' | 'gun' | 'idol' | 'mage'
  shortHair?: boolean; bobHair?: boolean; scar?: boolean; twintails?: boolean; huTaoHat?: boolean; blindfold?: boolean; hornColor?: string; dualSword?: boolean
}
const INLINE_STYLE_OF: Partial<Record<CharacterId, NonNullable<AnimePreset['style']>>> = {
  firefly: 'sword',
  samura: 'sword',
  sojo: 'sword',
  ellen: 'sword',
  desscaras: 'sword',
  sukuna: 'martial',
  bakugo: 'martial',
  diddy: 'martial',
  luigi: 'martial',
  rayman: 'martial',
  minion: 'martial',
  duo: 'martial',
  claude: 'martial',
  wheelchair: 'martial',
  segway: 'martial',
  dad: 'martial',
  shopper: 'martial',
}
const ANIME_PRESETS: Partial<Record<CharacterId, AnimePreset>> = {
  raloud: { body: '#7c2d12', hair: '#292524', accent: '#f97316', eye: '#f59e0b', style: 'mage', shortHair: true },
  chihiro: { body: '#18181b', hair: '#09090b', accent: '#ef4444', eye: '#ef4444', prop: 'katana', style: 'sword', shortHair: true, scar: true },
  nona: { body: '#4a044e', hair: '#e9d5ff', accent: '#e879f9', eye: '#a855f7', prop: 'needle', style: 'mage', bobHair: true },
  yodaka: { body: '#0f172a', hair: '#334155', accent: '#38bdf8', eye: '#94a3b8', prop: 'katana', style: 'sword', shortHair: true },
  saki: { body: '#be123c', hair: '#fb7185', accent: '#fde047', eye: '#f43f5e', prop: 'mic', style: 'idol' },
  spe: { body: '#ffffff', hair: '#78350f', accent: '#c084fc', eye: '#a855f7', prop: 'ears', style: 'martial' },
  kaoruko: { body: '#831843', hair: '#1e1b2e', accent: '#f9a8d4', eye: '#a855f7', prop: 'book', style: 'idol' },
  stelle: { body: '#1e293b', hair: '#94a3b8', accent: '#facc15', eye: '#eab308', prop: 'bat', style: 'spear' },
  lumine: { body: '#f8fafc', hair: '#fde047', accent: '#5eead4', eye: '#facc15', prop: 'katana', style: 'sword', bobHair: true },
  rover: { body: '#1e293b', hair: '#09090b', accent: '#facc15', eye: '#eab308', prop: 'katana', style: 'sword', shortHair: true },
  rapi: { body: '#27272a', hair: '#9a3412', accent: '#ef4444', eye: '#ef4444', prop: 'rifle', style: 'gun' },
  akira: { body: '#1e3a8a', hair: '#f472b6', accent: '#fbcfe8', eye: '#ec4899', prop: 'book', style: 'mage', bobHair: true },
  kotone: { body: '#f59e0b', hair: '#facc15', accent: '#fef08a', eye: '#38bdf8', prop: 'mic', style: 'idol', twintails: true },
  seija: { body: '#be123c', hair: '#1e1b4b', accent: '#f8fafc', eye: '#ef4444', prop: 'horns', style: 'mage', shortHair: true, hornColor: '#e11d48' },
  youmu: { body: '#0f766e', hair: '#e2e8f0', accent: '#34d399', eye: '#10b981', prop: 'katana', style: 'sword', shortHair: true, bobHair: true, dualSword: true },
  suzuka: { body: '#22c55e', hair: '#f97316', accent: '#ffffff', eye: '#10b981', prop: 'ears', style: 'martial' },
  anis: { body: '#18181b', hair: '#eab308', accent: '#f97316', eye: '#f59e0b', prop: 'rifle', style: 'gun', bobHair: true },
  erika: { body: '#312e81', hair: '#1e293b', accent: '#facc15', eye: '#818cf8', prop: 'katana', style: 'sword' },
  ...(Object.fromEntries(
    PARTNERS.filter((p) => !NEW_INDIE_MODEL_STYLE[p.id as CharacterId] && !['mino', 'ufo', 'blackbomber', 'viper', 'ladyfrog', 'paddle', 'omnelle', 'ducky', 'doh', 'desscaras', 'bakugo', 'sukuna', 'duo', 'samura', 'sojo', 'chess', 'xiangqi', 'mahjong', 'chatgpt', 'claude', 'gemini', 'grok', 'pig', 'rayman', 'minion', 'wheelchair', 'segway', 'dad', 'shopper', 'josuke', 'miku'].includes(p.id))
      .map((p) => [p.id, { ...p.preset, eye: p.portrait.eye, bobHair: p.portrait.bobHair }]),
  ) as Record<string, AnimePreset>),
}

export function isRetroAvatar(c: CharacterId): boolean {
  return RETRO_IDS.has(c)
}

interface MatSnapshot {
  mat: THREE.MeshStandardMaterial
  baseEmissive: THREE.Color
  baseIntensity: number
  baseTransparent: boolean
  baseOpacity: number
  baseDepthWrite: boolean
}

const _ultLimbOut: UltLimbPoseTarget = {
  rootPosY: 0,
  rootRotX: 0,
  rootRotY: 0,
  rootRotZ: 0,
  scaleX: 1,
  scaleY: 1,
  scaleZ: 1,
  armA: [0, 0, 0],
  armB: [0, 0, 0],
  legL: [0, 0, 0],
  legR: [0, 0, 0],
  secondaryTargetX: 0,
  secondaryTargetZ: 0,
}

/**
 * 經典街機 ＋ 東方 Project 角色專屬 3D 程式化造型與動作演出。
 * 局部座標以 +Z 為角色正前方、+Y 為上方（對應 World.tsx 的 ±PI/2 轉向）。
 */
export function RetroAvatar({ id, charId, hideProps = false, preview = false }: { id: FighterId; charId: CharacterId; hideProps?: boolean; preview?: boolean }) {
  const root = useRef<THREE.Group>(null)
  const animA = useRef<THREE.Group>(null)
  const steveBlade = useRef<THREE.Mesh>(null)
  const steveSword = useRef<THREE.Group>(null)
  const stevePick = useRef<THREE.Group>(null)
  const animB = useRef<THREE.Group>(null)
  const animC = useRef<THREE.Group>(null)
  const legL = useRef<THREE.Group>(null)
  const legR = useRef<THREE.Group>(null)
  const matsRef = useRef<MatSnapshot[]>([])
  const animTimeRef = useRef(0)
  const secLagX = useRef(0)
  const secLagZ = useRef(0)
  const hadUltPoseRef = useRef(false)

  useEffect(() => {
    if (animA.current) animA.current.userData.cutinIgnoreBounds = true
    if (animB.current) animB.current.userData.cutinIgnoreBounds = true
    const list: MatSnapshot[] = []
    root.current?.traverse((obj) => {
      if (obj instanceof THREE.Mesh && obj.material instanceof THREE.MeshStandardMaterial) {
        const snap: MatSnapshot = (obj.material.userData.__baseMatSnap ??= {
          mat: obj.material,
          baseEmissive: obj.material.emissive.clone(),
          baseIntensity: obj.material.emissiveIntensity,
          baseTransparent: obj.material.transparent,
          baseOpacity: obj.material.opacity,
          baseDepthWrite: obj.material.depthWrite,
        })
        if (obj.material.transparent !== snap.baseTransparent) {
          obj.material.transparent = snap.baseTransparent
          obj.material.needsUpdate = true
        }
        obj.material.opacity = snap.baseOpacity
        obj.material.depthWrite = snap.baseDepthWrite
        list.push(snap)
      }
    })
    matsRef.current = list
  }, [charId])

  useFrame(({ clock }, rawDt) => {
    const gs = useGameStore.getState()
    const f = gs.fighters[id]
    if (!f || !root.current) return
    const now = performance.now()
    const dt = Math.min(0.05, rawDt)
    animTimeRef.current += dt * (preview ? 1 : ultTimelineClock.getFighterTimeScale(id, now, gs.paused))
    const cutin = gs.ultCutin
    const isCutinHero = !preview && !!cutin && now < cutin.until && (cutin.casterId ? cutin.casterId === id : cutin.charId === charId)
    if (charId === 'teto') { // Teto Pear 變身中：隱藏原本的人形，只留梨子
      const pear = !preview && (tetoPear[id] ?? 0) > 0
      if (pear !== !!root.current.userData.pearOn) { // 只在切換瞬間處理，並記住原本的可見狀態（有些子物件本來就是隱藏的）
        root.current.userData.pearOn = pear
        for (const ch of root.current.children) {
          if (ch.name === 'pearForm') continue
          if (pear) { ch.userData.wasVisible = ch.visible; ch.visible = false } else ch.visible = ch.userData.wasVisible ?? true
        }
      }
    }
    const t = preview ? clock.elapsedTime : animTimeRef.current
    const attacking = !preview && (f.fsm === 'ATTACK_ACTIVE' || f.fsm === 'ATTACK_STARTUP')
    const running = !preview && f.fsm === 'RUN'
    const flash = !preview && !isCutinHero && f.flashMs > 0
    const overheatRed = gs.phase === 'playing' && !preview && !isCutinHero && (getProjHeat(id)?.overheatMs ?? 0) > 0
    const overheatPulse = overheatRed ? (0.5 + 0.5 * Math.sin(now * 0.022)) : 0
    const blink = !preview && !isCutinHero && f.invulnMs > 0 && Math.floor(now / 80) % 2 === 0

    // 閃避旋轉、受擊後仰、蓄力下蹲、奧義浮空、猛擊前衝與奔跑擺動
    const hitstun = !preview && f.fsm === 'HITSTUN'
    const shielding = !preview && f.fsm === 'SHIELD'
    const jumping = !preview && f.fsm === 'JUMP'
    const startup = !preview && f.fsm === 'ATTACK_STARTUP'
    const active = !preview && f.fsm === 'ATTACK_ACTIVE'
    const dodge = !preview && f.fsm === 'DODGE'
    const ledge = !preview && f.fsm === 'LEDGE'
    const sk = preview ? null : f.skill
    const isUlt = !!sk?.def.requiresUlt
    const isSmash = sk?.slot === 'smash'
    const isCharging = !!sk && sk.phase === 'startup' && !sk.released && !!sk.def.charge && !sk.def.charge.hidden
    const chargeR = sk?.chargeRatio ?? 0
    const comboStep = f.comboCount % 3
    const aerialAtk = !preview && !f.grounded && (startup || active)
    const activeStyle = ANIME_PRESETS[charId]?.style ?? CUSTOM_STYLE_OF[charId] ?? NEW_INDIE_MODEL_STYLE[charId] ?? INLINE_STYLE_OF[charId] ?? 'martial'

    // 大招動作通道（UltActorPose）：優先覆蓋四肢、擠壓伸展與 3 幀延遲次要動作
    const ultPose = !preview && !isCutinHero ? getUltActorPose(id) : null
    if (ultPose && ultPose.active) {
      hadUltPoseRef.current = true
      for (const s of matsRef.current) {
        if (flash) {
          s.mat.emissive.set('#ffffff')
          s.mat.emissiveIntensity = 0.85
        } else if (overheatRed) {
          s.mat.emissive.set('#ef4444')
          s.mat.emissiveIntensity = 0.25 + overheatPulse * 0.95
        } else if (ultPose.role === 'caster') {
          s.mat.emissive.copy(s.baseEmissive)
          s.mat.emissiveIntensity = Math.max(s.baseIntensity, 0.48)
        } else {
          s.mat.emissive.copy(s.baseEmissive)
          s.mat.emissiveIntensity = s.baseIntensity
        }
        const wantTrans = blink ? true : s.baseTransparent
        if (s.mat.transparent !== wantTrans) s.mat.transparent = wantTrans
        s.mat.depthWrite = blink ? false : s.baseDepthWrite
        s.mat.opacity = blink ? 0.42 : s.baseOpacity
      }
      if (!gs.paused && !ultPose.hitstopFreeze) {
        evaluateUltLimbPose(ultPose, _ultLimbOut)
        root.current.position.y = _ultLimbOut.rootPosY
        root.current.rotation.set(_ultLimbOut.rootRotX, _ultLimbOut.rootRotY, _ultLimbOut.rootRotZ)
        root.current.scale.set(_ultLimbOut.scaleX, _ultLimbOut.scaleY, _ultLimbOut.scaleZ)
        if (animA.current) {
          animA.current.rotation.x = _ultLimbOut.armA[0]
          animA.current.rotation.z = _ultLimbOut.armA[2]
        }
        if (animB.current) {
          animB.current.rotation.x = _ultLimbOut.armB[0]
          animB.current.rotation.z = _ultLimbOut.armB[2]
        }
        if (legL.current) {
          legL.current.rotation.x = _ultLimbOut.legL[0]
          legL.current.rotation.z = _ultLimbOut.legL[2]
        }
        if (legR.current) {
          legR.current.rotation.x = _ultLimbOut.legR[0]
          legR.current.rotation.z = _ultLimbOut.legR[2]
        }
        secLagX.current = THREE.MathUtils.lerp(secLagX.current, _ultLimbOut.secondaryTargetX, 0.28)
        secLagZ.current = THREE.MathUtils.lerp(secLagZ.current, _ultLimbOut.secondaryTargetZ, 0.28)
        if (animC.current) {
          animC.current.rotation.x = secLagX.current
          animC.current.rotation.z = secLagZ.current
        }
      }
      return
    }
    if (hadUltPoseRef.current) {
      hadUltPoseRef.current = false
      root.current.scale.set(1, 1, 1)
      if (animA.current) animA.current.rotation.z = 0
      if (animB.current) animB.current.rotation.z = 0
      if (legL.current) legL.current.rotation.z = 0
      if (legR.current) legR.current.rotation.z = 0
      if (animC.current) animC.current.rotation.set(0, 0, 0)
      secLagX.current = 0
      secLagZ.current = 0
    }
    let targetScaleY = 1
    let targetRotZ = 0
    if (isCutinHero && cutin) {
      const cutinSec = Math.max(0, (now - cutin.startedAt) / 1000)
      if (cutinSec < 0.3) {
        // 第一拍：蓄勢微收（配合發聲前傾蓄力）
        const p1 = cutinSec / 0.3
        root.current.rotation.x = 0.08 * (1 - p1)
        root.current.rotation.y = -0.14 * (1 - p1)
        targetRotZ = -0.04 * (1 - p1)
        targetScaleY = 0.96 + 0.08 * p1
        root.current.position.y = -0.02 * (1 - p1)
      } else {
        // 第二拍：英雄展開擺拍 ＋ 說話律動
        const p2 = Math.min(1, (cutinSec - 0.3) / 0.18)
        const c1 = 1.70158
        const pop = 1 + (c1 + 1) * Math.pow(p2 - 1, 3) + c1 * Math.pow(p2 - 1, 2)
        root.current.rotation.x = -0.08 * pop + Math.sin(cutinSec * 11) * 0.025
        root.current.rotation.y = Math.sin(cutinSec * 3.8) * 0.055
        targetRotZ = Math.sin(cutinSec * 5) * 0.03
        targetScaleY = 1.035
        root.current.position.y = 0.045 + Math.sin(cutinSec * 12) * 0.016
      }
    } else if (dodge) {
      root.current.rotation.x = (f.stateMs / 360) * Math.PI * 2
      root.current.position.y = 0
    } else if (hitstun) {
      const hitFromBehind = f.vel[0] * (f.facing[0] || 1) > 1.5
      const targetHitPitch = (hitFromBehind ? 0.5 : -0.5) + Math.sin(t * 32) * 0.08
      root.current.rotation.x = THREE.MathUtils.lerp(root.current.rotation.x % (Math.PI * 2), targetHitPitch, 0.35)
      targetRotZ = 0
      root.current.position.y = Math.sin(t * 28) * 0.04
    } else if (!preview && (f.footstoolStunMs ?? 0) > 0) {
      root.current.rotation.x = THREE.MathUtils.lerp(root.current.rotation.x % (Math.PI * 2), 0.38, 0.35)
      targetRotZ = 0
      targetScaleY = 0.88
      root.current.position.y = -0.06 + Math.sin(t * 42) * 0.03
    } else if (shielding) {
      root.current.rotation.x = THREE.MathUtils.lerp(root.current.rotation.x % (Math.PI * 2), 0.25, 0.35)
      root.current.position.y = -0.09
      targetScaleY = 0.9
    } else if (ledge) {
      root.current.rotation.x = THREE.MathUtils.lerp(root.current.rotation.x % (Math.PI * 2), 0.22, 0.3)
      root.current.position.y = Math.sin(t * 4) * 0.04
    } else if (isCharging) {
      root.current.rotation.x = THREE.MathUtils.lerp(root.current.rotation.x % (Math.PI * 2), -0.24 - chargeR * 0.22, 0.35)
      targetRotZ = Math.sin(t * 58) * 0.055 * chargeR
      targetScaleY = 1 - 0.14 * chargeR
      root.current.position.y = -0.11 * chargeR
    } else if (isUlt && (startup || active)) {
      root.current.rotation.x = THREE.MathUtils.lerp(root.current.rotation.x % (Math.PI * 2), active ? 0.16 : -0.14, 0.3)
      targetRotZ = Math.sin(t * 6) * 0.05
      root.current.position.y = 0.14 + Math.sin(t * 10) * 0.05
    } else {
      const jumpLean = jumping ? (f.vel[1] > 2 ? -0.18 : f.vel[1] < -4 ? 0.2 : 0) : 0
      const activeLean = isSmash ? 0.42 : 0.28
      const targetLean = running ? 0.22 : startup ? -0.18 : active ? activeLean : jumpLean
      root.current.rotation.x = THREE.MathUtils.lerp(root.current.rotation.x % (Math.PI * 2), targetLean, 0.28)
      targetRotZ = aerialAtk && active ? Math.sin(t * 24) * 0.26 : running ? Math.sin(t * 14) * 0.09 : Math.sin(t * 2.2) * 0.035
      if (isSmash && active) targetScaleY = 1.07
      else if (jumping) targetScaleY = f.vel[1] > 4 ? 1.09 : f.vel[1] < -6 ? 0.92 : 1
      const bobSpeed = running ? 14 : 4.2
      const bobAmp = running ? 0.065 : jumping ? 0.015 : 0.035
      root.current.position.y = Math.sin(t * bobSpeed) * bobAmp
    }
    root.current.rotation.z = THREE.MathUtils.lerp(root.current.rotation.z, targetRotZ, 0.3)
    root.current.scale.y = THREE.MathUtils.lerp(root.current.scale.y, targetScaleY, 0.25)
    if (!isCutinHero) {
      const curY = ((root.current.rotation.y + Math.PI) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2) - Math.PI
      root.current.rotation.y = THREE.MathUtils.lerp(curY, 0, 0.32)
    }

    // 受擊閃白、過熱閃紅與無敵閃爍
    for (const s of matsRef.current) {
      if (flash) {
        s.mat.emissive.set('#ffffff')
        s.mat.emissiveIntensity = 0.85
      } else if (overheatRed) {
        s.mat.emissive.set('#ef4444')
        s.mat.emissiveIntensity = 0.25 + overheatPulse * 0.95
      } else if (isCutinHero) {
        s.mat.emissive.copy(s.baseEmissive)
        s.mat.emissiveIntensity = Math.max(s.baseIntensity + 0.18, 0.32)
      } else if (isUlt && (startup || active)) {
        s.mat.emissive.copy(s.baseEmissive)
        s.mat.emissiveIntensity = Math.max(s.baseIntensity, 0.62)
      } else if (active) {
        s.mat.emissive.copy(s.baseEmissive)
        s.mat.emissiveIntensity = Math.max(s.baseIntensity, 0.35)
      } else {
        s.mat.emissive.copy(s.baseEmissive)
        s.mat.emissiveIntensity = s.baseIntensity
      }
      const wantTrans = blink ? true : s.baseTransparent
      if (s.mat.transparent !== wantTrans) {
        s.mat.transparent = wantTrans
      }
      s.mat.depthWrite = blink ? false : s.baseDepthWrite
      s.mat.opacity = blink ? 0.42 : s.baseOpacity
    }

    if (legL.current && legR.current) {
      const highKick = active && (activeStyle === 'martial' || charId === 'ryu' || charId === 'chunli') && (comboStep === 2 || isSmash)
      if (highKick) {
        legR.current.rotation.x = THREE.MathUtils.lerp(legR.current.rotation.x, -1.35, 0.45)
        legL.current.rotation.x = THREE.MathUtils.lerp(legL.current.rotation.x, 0.35, 0.45)
      } else if (aerialAtk) {
        legL.current.rotation.x = THREE.MathUtils.lerp(legL.current.rotation.x, -0.45, 0.35)
        legR.current.rotation.x = THREE.MathUtils.lerp(legR.current.rotation.x, -0.3, 0.35)
      } else {
        const legSwing = shielding ? -0.35 : running ? Math.sin(t * 14) * 0.72 : jumping ? (f.vel[1] > 0 ? -0.35 : 0.25) : active ? -0.25 : 0
        legL.current.rotation.x = THREE.MathUtils.lerp(legL.current.rotation.x, legSwing, 0.35)
        legR.current.rotation.x = THREE.MathUtils.lerp(legR.current.rotation.x, -legSwing, 0.35)
      }
    }

    // 角色專屬動畫（重用 animA / animB / animC 三個樞紐群組）
    if (charId === 'pacman') {
      const chomp = 0.14 + Math.abs(Math.sin(t * (attacking ? 18 : running ? 13 : 6))) * 0.42
      if (animA.current) animA.current.rotation.x = -chomp
      if (animB.current) animB.current.rotation.x = chomp
    } else if (charId === 'mario' || charId === 'bomber' || charId === 'kong') {
      if (isCutinHero && cutin) {
        const cutinSec = Math.max(0, (now - cutin.startedAt) / 1000)
        const burst = Math.min(1, Math.max(0, (cutinSec - 0.24) / 0.22))
        if (animA.current) animA.current.rotation.x = THREE.MathUtils.lerp(0.45, -1.65 + Math.sin(cutinSec * 8) * 0.08, burst)
        if (animB.current) animB.current.rotation.x = THREE.MathUtils.lerp(0.35, -1.15, burst)
        root.current.rotation.y = 0
      } else {
        const swing = shielding ? -1.15 : running ? Math.sin(t * 14) * 0.72 : startup ? 0.7 : active ? -1.25 : Math.sin(t * 3) * 0.12
        if (animA.current) animA.current.rotation.x = swing
        if (animB.current) animB.current.rotation.x = shielding ? -1.15 : active ? 0.45 : -swing
        root.current.rotation.y = THREE.MathUtils.lerp(root.current.rotation.y, startup ? -0.32 : active ? 0.38 : 0, 0.3)
      }
      if (charId === 'bomber' && animC.current) {
        animC.current.scale.setScalar(1 + Math.sin(t * 18) * 0.22)
      }
    } else if (charId === 'invader') {
      const step = Math.sin(t * (running ? 14 : 6))
      if (animA.current) animA.current.position.y = step * 0.08
      if (animB.current) animB.current.position.y = -step * 0.08
    } else if (charId === 'snake') {
      const slither = running ? 12 : 5
      if (animA.current) animA.current.position.x = Math.sin(t * slither) * 0.12
      if (animB.current) animB.current.position.x = -Math.sin(t * slither + 1.2) * 0.14
      if (animC.current) animC.current.scale.z = 0.7 + Math.abs(Math.sin(t * 9)) * 0.7
    } else if (charId === 'frogger') {
      const jumpStretch = !f.grounded ? 0.28 : 0
      if (animA.current) animA.current.rotation.x = -jumpStretch
      if (animB.current) animB.current.scale.setScalar(1 + Math.max(0, Math.sin(t * 5)) * 0.18)
    } else if (charId === 'pong') {
      if (animA.current) {
        const ballOut = runtime.projectiles.some((p) => p.owner === id)
        animA.current.visible = !ballOut && f.fsm !== 'ATTACK_ACTIVE'
        const orbit = t * (attacking ? 11 : 4.8)
        animA.current.position.set(0, Math.sin(orbit) * 0.34, 0.36 + Math.cos(orbit) * 0.16)
      }
      if (attacking) root.current.rotation.x = 0.25
    } else if (charId === 'reimu') {
      // 兩顆陰陽玉繞體公轉 ＋ 御幣揮動（特寫期間高速旋轉綻放）
      if (animA.current) {
        animA.current.rotation.y = t * (isCutinHero ? 10 : attacking ? 7 : 2.6)
        animA.current.rotation.z = Math.sin(t * (isCutinHero ? 4 : 2)) * 0.24
      }
      if (animB.current) {
        animB.current.rotation.x = isCutinHero ? -1.15 + Math.sin(t * 7) * 0.12 : attacking ? -0.9 : Math.sin(t * 3.5) * 0.15
      }
    } else if (charId === 'marisa') {
      // 八卦爐脈動 ＋ 掃帚懸浮微擺（特寫期間八卦爐放大閃耀）
      if (animA.current) {
        animA.current.rotation.z = t * (isCutinHero ? 11 : attacking ? 8 : 2.4)
        animA.current.scale.setScalar(isCutinHero ? 1.45 + Math.sin(t * 12) * 0.1 : attacking ? 1.3 : 1 + Math.sin(t * 6) * 0.08)
      }
      if (animB.current) animB.current.rotation.x = isCutinHero ? -0.35 + Math.sin(t * 6) * 0.08 : Math.sin(t * 4) * 0.08
    } else if (charId === 'ryu' || charId === 'chunli') {
      if (isCutinHero && cutin) {
        const cutinSec = Math.max(0, (now - cutin.startedAt) / 1000)
        const burst = Math.min(1, Math.max(0, (cutinSec - 0.22) / 0.2))
        if (animA.current) animA.current.rotation.x = THREE.MathUtils.lerp(0.6, -1.45, burst)
        if (animB.current) animB.current.rotation.x = THREE.MathUtils.lerp(0.4, -1.25, burst)
        root.current.rotation.y = 0
      } else {
        const kick = shielding ? -1.15 : running ? Math.sin(t * 15) * 0.75 : startup ? 0.75 : active ? -1.35 + Math.sin(t * 28) * 0.35 : Math.sin(t * 4) * 0.14
        if (animA.current) animA.current.rotation.x = kick
        if (animB.current) animB.current.rotation.x = shielding ? -1.15 : active ? -1.1 - Math.sin(t * 28) * 0.35 : -kick
        root.current.rotation.y = THREE.MathUtils.lerp(root.current.rotation.y, startup ? -0.35 : active ? 0.42 : 0, 0.32)
      }
      if (charId === 'ryu' && animC.current) animC.current.scale.setScalar(isCutinHero || attacking ? 1.45 : 0.8 + Math.sin(t * 6) * 0.15)
    } else if (charId === 'yugi' || charId === 'kaiba') {
      if (animA.current) animA.current.rotation.y = t * (isCutinHero ? 10 : attacking ? 7 : 2.2)
      if (animB.current) animB.current.rotation.x = isCutinHero ? -1.2 + Math.sin(t * 6) * 0.08 : running ? 0.35 + Math.sin(t * 10) * 0.15 : Math.sin(t * 3) * 0.08
    } else if (charId === 'omnom' || charId === 'red') {
      if (animA.current) animA.current.rotation.x = running ? Math.sin(t * 14) * 0.25 : Math.sin(t * 4) * 0.08
    } else if (ANIME_PRESETS[charId] || CUSTOM_STYLE_OF[charId] || NEW_INDIE_MODEL_STYLE[charId] || INLINE_STYLE_OF[charId]) {
      const pr = ANIME_PRESETS[charId]
      const style = activeStyle
      const sw = running ? Math.sin(t * 14) * 0.7 : Math.sin(t * 3.5) * 0.12
      const flipCombo = (f.comboCount % 2) === 1
      let targetYaw = 0
      if (isCutinHero && cutin) {
        // 兩拍式電影大招正臉姿勢：0~0.3s 胸前蓄勢收劍／聚氣 → 0.3s 瞬間甩舉展開，搭配說話微動
        const cutinSec = Math.max(0, (now - cutin.startedAt) / 1000)
        const c1 = Math.min(1, cutinSec / 0.24)
        const c2 = Math.min(1, Math.max(0, (cutinSec - 0.28) / 0.2))
        const ease1 = 1 - Math.pow(1 - c1, 3)
        const ease2 = 1 - Math.pow(1 - c2, 3)
        if (charId === 'hutao') {
          // 胡桃大招特寫：伸手把身邊小幽靈一把抓過來高舉放大！
          if (animA.current) {
            const rx = THREE.MathUtils.lerp(-0.55 * ease1, -1.75 + Math.sin(cutinSec * 7) * 0.08, ease2)
            const ry = THREE.MathUtils.lerp(-0.45 * ease1, 0.18, ease2)
            const rz = THREE.MathUtils.lerp(0.5 * ease1, -0.22, ease2)
            animA.current.rotation.set(rx, ry, rz)
          }
          if (animB.current) {
            const rxB = THREE.MathUtils.lerp(-0.45 * ease1, -1.55, ease2)
            animB.current.rotation.set(rxB, THREE.MathUtils.lerp(0.45 * ease1, -0.25, ease2), 0.35 * ease2)
          }
        } else if (activeStyle === 'sword' || activeStyle === 'spear') {
          if (animA.current) {
            const rx = THREE.MathUtils.lerp(-0.55 * ease1, -1.42 + Math.sin(cutinSec * 6) * 0.08, ease2)
            const ry = THREE.MathUtils.lerp(0.55 * ease1, -0.38, ease2)
            const rz = THREE.MathUtils.lerp(0.62 * ease1, -0.48, ease2)
            animA.current.rotation.set(rx, ry, rz)
          }
          if (animB.current) {
            const rxB = THREE.MathUtils.lerp(-0.35 * ease1, -0.82 + Math.sin(cutinSec * 8) * 0.06, ease2)
            animB.current.rotation.set(rxB, 0.26, 0.42 * ease2)
          }
        } else if (activeStyle === 'gun') {
          if (animA.current) animA.current.rotation.set(THREE.MathUtils.lerp(-0.45 * ease1, -1.48, ease2), THREE.MathUtils.lerp(0.4, -0.22, ease2), -0.24)
          if (animB.current) animB.current.rotation.set(-0.98 * ease2 + Math.sin(cutinSec * 7) * 0.08, 0.2, 0.36)
        } else if (activeStyle === 'idol' || activeStyle === 'mage') {
          if (animA.current) animA.current.rotation.set(THREE.MathUtils.lerp(-0.85 * ease1, -1.78 + Math.sin(cutinSec * 7) * 0.1, ease2), 0, THREE.MathUtils.lerp(0.45 * ease1, -0.38, ease2))
          if (animB.current) animB.current.rotation.set(THREE.MathUtils.lerp(-0.85 * ease1, -1.2, ease2), 0, THREE.MathUtils.lerp(-0.45 * ease1, 0.46, ease2))
        } else {
          if (animA.current) animA.current.rotation.set(THREE.MathUtils.lerp(0.55 * ease1, -1.35 + Math.sin(cutinSec * 8) * 0.08, ease2), 0, -0.26 * ease2)
          if (animB.current) animB.current.rotation.set(THREE.MathUtils.lerp(0.55 * ease1, -1.1, ease2), 0, 0.26 * ease2)
        }
        targetYaw = 0
      } else if (shielding) {
        if (animA.current) animA.current.rotation.set(-1.1, 0, -0.35)
        if (animB.current) animB.current.rotation.set(-1.1, 0, 0.35)
      } else if (isCharging) {
        targetYaw = -0.35 * (0.4 + chargeR * 0.6)
        const coil = 0.65 + chargeR * 0.65
        if (animA.current) animA.current.rotation.set(coil, 0, -0.35)
        if (animB.current) animB.current.rotation.set(coil * 0.6, 0, 0.25)
      } else if (style === 'sword') {
        const heavyCleave = comboStep === 2 || isSmash
        if (startup) {
          targetYaw = heavyCleave ? -0.55 : flipCombo ? 0.45 : -0.45
          if (animA.current) animA.current.rotation.set(heavyCleave ? 1.25 : 0.9, 0, heavyCleave ? -0.2 : flipCombo ? -0.45 : 0.45)
        } else if (active) {
          targetYaw = heavyCleave ? 0.65 : flipCombo ? -0.55 : 0.55
          if (animA.current) animA.current.rotation.set(heavyCleave ? -2.05 : -1.65, 0, heavyCleave ? 0.15 : flipCombo ? 0.85 : -0.85)
        } else if (animA.current) {
          animA.current.rotation.set(sw, 0, 0)
        }
        if (animB.current) {
          if (pr?.dualSword && active) animB.current.rotation.set(-1.6, 0, flipCombo ? -0.7 : 0.7)
          else if (pr?.dualSword && startup) animB.current.rotation.set(0.8, 0, -0.35)
          else animB.current.rotation.set(active ? 0.6 : -sw, 0, 0)
        }
      } else if (charId === 'hutao' && isUlt) {
        // 安神秘法：前搖伸臂抓住 Boo Tao 往後蓄力 → 發動期 360° 大風車橫掃砸人 → 收招跟隨
        if (startup) {
          targetYaw = -0.85
          if (animA.current) animA.current.rotation.set(0.95, 0.3, -0.45)
          if (animB.current) animB.current.rotation.set(-0.6, -0.4, 0.5)
        } else if (active) {
          targetYaw = (f.stateMs * 0.024) % (Math.PI * 2)
          if (animA.current) animA.current.rotation.set(-1.55, 0.15, -0.35)
          if (animB.current) animB.current.rotation.set(-1.35, -0.3, 0.4)
        } else {
          targetYaw = 0.45
          if (animA.current) animA.current.rotation.set(-0.6, 0, -0.2)
          if (animB.current) animB.current.rotation.set(-0.4, 0, 0.2)
        }
      } else if (style === 'spear') {
        const heavyThrust = comboStep === 2 || isSmash
        if (startup) {
          targetYaw = -0.5
          if (animA.current) animA.current.rotation.set(0.95, 0, 0)
        } else if (active) {
          targetYaw = heavyThrust ? 0.42 : Math.sin(t * 22) * 0.55
          const thrustOsc = heavyThrust ? -1.85 : -1.45 + Math.sin(t * 28) * 0.45
          if (animA.current) animA.current.rotation.set(thrustOsc, 0, -0.3)
        } else if (animA.current) {
          animA.current.rotation.set(sw, 0, 0)
        }
        if (animB.current) animB.current.rotation.set(active ? -1.05 : -sw, 0, 0)
      } else if (style === 'gun') {
        const meleeSwing = (sk?.slot === 'attack') && active
        const recoil = active ? (isSmash ? -1.85 : -1.45) + Math.sin(t * 42) * (isSmash ? 0.28 : 0.16) : 0
        if (meleeSwing) {
          targetYaw = 0.5
          if (animA.current) animA.current.rotation.set(-1.6, 0, -0.65)
          if (animB.current) animB.current.rotation.set(0.45, 0, 0.25)
        } else {
          if (animA.current) animA.current.rotation.set(attacking ? recoil : sw * 0.4, 0, 0)
          if (animB.current) animB.current.rotation.set(attacking ? -1.28 + Math.sin(t * 42) * 0.12 : -sw * 0.4, 0, 0)
        }
      } else if (style === 'idol') {
        const spinDance = (comboStep === 2 || isSmash || isUlt) && active
        if (spinDance) targetYaw = (f.stateMs * 0.018) % (Math.PI * 2)
        else if (active) targetYaw = flipCombo ? -0.35 : 0.35
        if (animA.current) animA.current.rotation.set(attacking ? (spinDance ? -2.25 : -1.75) : sw, 0, active ? -0.55 : 0)
        if (animB.current) animB.current.rotation.set(attacking ? (spinDance ? -2.25 : -1.35) : -sw, 0, active ? 0.55 : 0)
      } else if (style === 'mage') {
        if (isUlt && (startup || active)) {
          targetYaw = Math.sin(t * 10) * 0.2
          if (animA.current) animA.current.rotation.set(-2.55, 0, -0.45)
          if (animB.current) animB.current.rotation.set(-2.55, 0, 0.45)
        } else if (startup) {
          if (animA.current) animA.current.rotation.set(-0.85, 0, 0.42)
          if (animB.current) animB.current.rotation.set(-0.85, 0, -0.42)
        } else if (active) {
          targetYaw = Math.sin(t * 16) * 0.28
          if (animA.current) animA.current.rotation.set(-1.95, 0, -0.55)
          if (animB.current) animB.current.rotation.set(-1.95, 0, 0.55)
        } else {
          if (animA.current) animA.current.rotation.set(sw, 0, 0)
          if (animB.current) animB.current.rotation.set(-sw, 0, 0)
        }
      } else {
        // martial: 一拳刺拳 -> 二段反手擺拳 -> 三段／猛擊上鉤掃踢
        if (startup) {
          targetYaw = comboStep === 1 ? 0.4 : -0.45
          if (animA.current) animA.current.rotation.set(0.65, 0, 0)
          if (animB.current) animB.current.rotation.set(0.45, 0, 0)
        } else if (active) {
          if (comboStep === 0) {
            targetYaw = 0.35
            if (animA.current) animA.current.rotation.set(-1.55, 0, 0)
            if (animB.current) animB.current.rotation.set(0.45, 0, 0)
          } else if (comboStep === 1) {
            targetYaw = -0.35
            if (animA.current) animA.current.rotation.set(0.45, 0, 0)
            if (animB.current) animB.current.rotation.set(-1.55, 0, 0)
          } else {
            const flurry = Math.sin(t * 32) * 0.9
            targetYaw = isSmash ? 0.6 : Math.sin(t * 18) * 0.35
            if (animA.current) animA.current.rotation.set(-1.95 + flurry * 0.4, 0, -0.25)
            if (animB.current) animB.current.rotation.set(-1.55 - flurry * 0.4, 0, 0.25)
          }
        } else {
          if (animA.current) animA.current.rotation.set(sw, 0, 0)
          if (animB.current) animB.current.rotation.set(-sw, 0, 0)
        }
      }
      root.current.rotation.y = THREE.MathUtils.lerp(root.current.rotation.y, targetYaw, 0.35)
    } else if (charId === 'tom' || charId === 'ben' || charId === 'steve' || charId === 'crossy' || charId === 'arisa') {
      const sw = shielding ? -1.15 : running ? Math.sin(t * 14) * 0.72 : startup ? 0.65 : active ? -1.3 : Math.sin(t * 3.5) * 0.12
      if (animA.current) animA.current.rotation.x = sw
      if (animB.current) animB.current.rotation.x = shielding ? -1.15 : active ? 0.5 : -sw
      root.current.rotation.y = THREE.MathUtils.lerp(root.current.rotation.y, startup ? -0.3 : active ? 0.35 : 0, 0.3)
      if (charId === 'steve') {
        // 史蒂夫：平常拿著劍（材質隨升級改變）；按住「特招」挖地上方塊時換成鎬子並做出揮鎬動作
        const inv = getSteveInv(id)
        const mining = inv.mining && f.skill?.def.id === 'steve.bow'
        if (steveSword.current) steveSword.current.visible = !mining
        if (stevePick.current) stevePick.current.visible = mining
        if (steveBlade.current) {
          const m = steveBlade.current.material as THREE.MeshStandardMaterial
          m.color.set(inv.sword.color)
          m.emissive.set(inv.sword.color)
        }
        if (mining && animA.current) animA.current.rotation.x = -0.9 + Math.sin(t * 16) * 0.85
      }
    }

    // 依當前招式客製化 3D 全身與四肢動作（突刺、旋風、昇龍、下砸、反擊架式、拉弓、光束、投擲、召喚、亂舞、奧義）
    if (!preview && sk && !dodge && !hitstun && !shielding && !ledge && (startup || active)) {
      const animKind = classifySkillAnim(charId, sk)
      const pose = computeSkillPose(animKind, startup ? 'startup' : 'active', t, f.stateMs, chargeR)
      if (pose) {
        if (pose.rootRotX !== undefined) root.current.rotation.x = THREE.MathUtils.lerp(root.current.rotation.x % (Math.PI * 2), pose.rootRotX, 0.42)
        if (pose.rootRotY !== undefined) root.current.rotation.y = THREE.MathUtils.lerp(root.current.rotation.y, pose.rootRotY, 0.42)
        if (pose.rootRotZ !== undefined) root.current.rotation.z = THREE.MathUtils.lerp(root.current.rotation.z, pose.rootRotZ, 0.4)
        if (pose.rootPosY !== undefined) root.current.position.y = THREE.MathUtils.lerp(root.current.position.y, pose.rootPosY, 0.4)
        if (pose.rootScaleY !== undefined) root.current.scale.y = THREE.MathUtils.lerp(root.current.scale.y, pose.rootScaleY, 0.35)
        const nonArmRig = charId === 'pacman' || charId === 'invader' || charId === 'snake' || charId === 'frogger' || charId === 'pong' || charId === 'reimu' || charId === 'marisa' || charId === 'yugi' || charId === 'kaiba' || charId === 'omnom' || charId === 'red'
        if (!nonArmRig) {
          if (pose.armA && animA.current) animA.current.rotation.set(pose.armA[0], pose.armA[1], pose.armA[2])
          if (pose.armB && animB.current) animB.current.rotation.set(pose.armB[0], pose.armB[1], pose.armB[2])
        }
        if (legL.current && pose.legL !== undefined) legL.current.rotation.x = THREE.MathUtils.lerp(legL.current.rotation.x, pose.legL, 0.42)
        if (legR.current && pose.legR !== undefined) legR.current.rotation.x = THREE.MathUtils.lerp(legR.current.rotation.x, pose.legR, 0.42)
      }
    }
  })

  return (
    <group ref={root}>
      {charId === 'pacman' && (
        <group position={[0, 0.04, 0]}>
          {/* 上顎半球（往 +Z 張嘴） */}
          <group ref={animA}>
            <mesh castShadow>
              <sphereGeometry args={[0.48, 22, 12, 0, Math.PI * 2, 0, Math.PI * 0.5]} />
              <meshStandardMaterial color="#ffe01b" roughness={0.3} />
            </mesh>
            <mesh position={[0.17, 0.24, 0.35]}>
              <sphereGeometry args={[0.075, 10, 10]} />
              <meshStandardMaterial color="#111827" />
            </mesh>
            <mesh position={[-0.17, 0.24, 0.35]}>
              <sphereGeometry args={[0.075, 10, 10]} />
              <meshStandardMaterial color="#111827" />
            </mesh>
          </group>
          {/* 下顎半球 */}
          <group ref={animB}>
            <mesh castShadow>
              <sphereGeometry args={[0.48, 22, 12, 0, Math.PI * 2, Math.PI * 0.5, Math.PI * 0.5]} />
              <meshStandardMaterial color="#facc15" roughness={0.3} />
            </mesh>
          </group>
          {/* 口腔核心 */}
          <mesh>
            <sphereGeometry args={[0.33, 14, 14]} />
            <meshStandardMaterial color="#7f1d1d" roughness={0.8} />
          </mesh>
        </group>
      )}

      {charId === 'mario' && (
        <group>
          {/* 馬力歐：藍吊帶褲＋金扣＋紅襯衫＋分開可動雙腿＋立體雙眼與濃眉＋白色 M 帽徽 */}
          <group ref={legR} position={[0.105, -0.22, 0]}>
            <mesh position={[0, -0.09, 0]} castShadow><cylinderGeometry args={[0.07, 0.065, 0.18, 10]} /><meshStandardMaterial color="#2563eb" roughness={0.5} /></mesh>
            <mesh position={[0, -0.2, 0.04]} castShadow><boxGeometry args={[0.16, 0.13, 0.24]} /><meshStandardMaterial color="#78350f" /></mesh>
          </group>
          <group ref={legL} position={[-0.105, -0.22, 0]}>
            <mesh position={[0, -0.09, 0]} castShadow><cylinderGeometry args={[0.07, 0.065, 0.18, 10]} /><meshStandardMaterial color="#2563eb" roughness={0.5} /></mesh>
            <mesh position={[0, -0.2, 0.04]} castShadow><boxGeometry args={[0.16, 0.13, 0.24]} /><meshStandardMaterial color="#78350f" /></mesh>
          </group>
          <mesh position={[0, -0.08, 0]} castShadow><cylinderGeometry args={[0.21, 0.25, 0.34, 14]} /><meshStandardMaterial color="#2563eb" roughness={0.5} /></mesh>
          <mesh position={[0, 0.08, 0]}><boxGeometry args={[0.34, 0.18, 0.26]} /><meshStandardMaterial color="#dc2626" /></mesh>
          <mesh position={[0.11, 0.04, 0.14]}><boxGeometry args={[0.06, 0.18, 0.04]} /><meshStandardMaterial color="#2563eb" /></mesh>
          <mesh position={[-0.11, 0.04, 0.14]}><boxGeometry args={[0.06, 0.18, 0.04]} /><meshStandardMaterial color="#2563eb" /></mesh>
          <mesh position={[0.11, -0.02, 0.18]} castShadow><sphereGeometry args={[0.042, 8, 8]} /><meshStandardMaterial color="#facc15" emissive="#ca8a04" emissiveIntensity={0.35} /></mesh>
          <mesh position={[-0.11, -0.02, 0.18]} castShadow><sphereGeometry args={[0.042, 8, 8]} /><meshStandardMaterial color="#facc15" emissive="#ca8a04" emissiveIntensity={0.35} /></mesh>
          <group ref={animA} position={[0.3, 0.06, 0]}>
            <mesh position={[0, -0.1, 0.06]} castShadow><boxGeometry args={[0.13, 0.26, 0.13]} /><meshStandardMaterial color="#dc2626" /></mesh>
            <mesh position={[0, -0.25, 0.08]} castShadow><sphereGeometry args={[0.095, 10, 10]} /><meshStandardMaterial color="#f8fafc" /></mesh>
          </group>
          <group ref={animB} position={[-0.3, 0.06, 0]}>
            <mesh position={[0, -0.1, 0.06]} castShadow><boxGeometry args={[0.13, 0.26, 0.13]} /><meshStandardMaterial color="#dc2626" /></mesh>
            <mesh position={[0, -0.25, 0.08]} castShadow><sphereGeometry args={[0.095, 10, 10]} /><meshStandardMaterial color="#f8fafc" /></mesh>
          </group>
          {/* 頭＋耳朵＋大鼻＋八字鬍＋白眼藍瞳＋M帽 */}
          <mesh position={[0, 0.31, 0.02]} castShadow><sphereGeometry args={[0.24, 16, 16]} /><meshStandardMaterial color="#fed7aa" roughness={0.6} /></mesh>
          <mesh position={[0.23, 0.3, 0]}><sphereGeometry args={[0.06, 8, 8]} /><meshStandardMaterial color="#fed7aa" /></mesh>
          <mesh position={[-0.23, 0.3, 0]}><sphereGeometry args={[0.06, 8, 8]} /><meshStandardMaterial color="#fed7aa" /></mesh>
          <mesh position={[0, 0.32, -0.08]}><sphereGeometry args={[0.23, 12, 12]} /><meshStandardMaterial color="#451a03" /></mesh>
          <mesh position={[-0.075, 0.34, 0.22]}><sphereGeometry args={[0.042, 8, 8]} /><meshBasicMaterial color="#ffffff" /></mesh>
          <mesh position={[0.075, 0.34, 0.22]}><sphereGeometry args={[0.042, 8, 8]} /><meshBasicMaterial color="#ffffff" /></mesh>
          <mesh position={[-0.07, 0.34, 0.25]}><sphereGeometry args={[0.022, 8, 8]} /><meshBasicMaterial color="#2563eb" /></mesh>
          <mesh position={[0.07, 0.34, 0.25]}><sphereGeometry args={[0.022, 8, 8]} /><meshBasicMaterial color="#2563eb" /></mesh>
          <mesh position={[-0.075, 0.39, 0.215]} rotation={[0, 0, -0.12]}><boxGeometry args={[0.07, 0.02, 0.02]} /><meshBasicMaterial color="#451a03" /></mesh>
          <mesh position={[0.075, 0.39, 0.215]} rotation={[0, 0, 0.12]}><boxGeometry args={[0.07, 0.02, 0.02]} /><meshBasicMaterial color="#451a03" /></mesh>
          <mesh position={[0, 0.28, 0.27]} castShadow><sphereGeometry args={[0.075, 10, 10]} /><meshStandardMaterial color="#fb923c" /></mesh>
          <mesh position={[0, 0.22, 0.23]} scale={[1.4, 0.55, 0.7]} castShadow><sphereGeometry args={[0.085, 10, 8]} /><meshStandardMaterial color="#27170e" /></mesh>
          <mesh position={[0, 0.44, -0.01]} castShadow><sphereGeometry args={[0.255, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.52]} /><meshStandardMaterial color="#dc2626" roughness={0.45} /></mesh>
          <mesh position={[0, 0.49, 0.215]}><circleGeometry args={[0.068, 12]} /><meshBasicMaterial color="#ffffff" /></mesh>
          <mesh position={[0, 0.49, 0.22]}><boxGeometry args={[0.055, 0.04, 0.01]} /><meshBasicMaterial color="#dc2626" /></mesh>
          <mesh position={[0, 0.41, 0.21]} castShadow><boxGeometry args={[0.32, 0.05, 0.18]} /><meshStandardMaterial color="#b91c1c" /></mesh>
        </group>
      )}

      {charId === 'invader' && (
        <group>
          {/* 3D 像素螃蟹外星人本體（局部 +Z 為正前方、±X 為左右兩側） */}
          <mesh position={[0, 0.04, 0]} castShadow>
            <boxGeometry args={[0.62, 0.34, 0.46]} />
            <meshStandardMaterial color="#22c55e" emissive="#16a34a" emissiveIntensity={0.45} roughness={0.35} />
          </mesh>
          <mesh position={[0.18, 0.26, 0]} castShadow>
            <boxGeometry args={[0.14, 0.14, 0.14]} />
            <meshStandardMaterial color="#4ade80" emissive="#22c55e" emissiveIntensity={0.5} />
          </mesh>
          <mesh position={[-0.18, 0.26, 0]} castShadow>
            <boxGeometry args={[0.14, 0.14, 0.14]} />
            <meshStandardMaterial color="#4ade80" emissive="#22c55e" emissiveIntensity={0.5} />
          </mesh>
          {/* 雙眼對齊正面 +Z */}
          <mesh position={[0.15, 0.07, 0.22]}>
            <boxGeometry args={[0.14, 0.11, 0.08]} />
            <meshStandardMaterial color="#090d16" />
          </mesh>
          <mesh position={[-0.15, 0.07, 0.22]}>
            <boxGeometry args={[0.14, 0.11, 0.08]} />
            <meshStandardMaterial color="#090d16" />
          </mesh>
          {/* 左右雙側大鉗子與觸腳（±X 兩側，上下擺動） */}
          <group ref={animA} position={[0.38, -0.02, 0]}>
            <mesh castShadow>
              <boxGeometry args={[0.14, 0.24, 0.36]} />
              <meshStandardMaterial color="#4ade80" emissive="#22c55e" emissiveIntensity={0.4} />
            </mesh>
          </group>
          <group ref={animB} position={[-0.38, -0.02, 0]}>
            <mesh castShadow>
              <boxGeometry args={[0.14, 0.24, 0.36]} />
              <meshStandardMaterial color="#4ade80" emissive="#22c55e" emissiveIntensity={0.4} />
            </mesh>
          </group>
          <mesh position={[0.19, -0.3, 0]} castShadow>
            <boxGeometry args={[0.14, 0.2, 0.36]} />
            <meshStandardMaterial color="#16a34a" />
          </mesh>
          <mesh position={[-0.19, -0.3, 0]} castShadow>
            <boxGeometry args={[0.14, 0.2, 0.36]} />
            <meshStandardMaterial color="#16a34a" />
          </mesh>
        </group>
      )}

      {charId === 'bomber' && (
        <group>
          {/* 白頭盔 ＋ 深藍護目臉 */}
          <mesh position={[0, 0.25, 0]} castShadow>
            <sphereGeometry args={[0.29, 16, 16]} />
            <meshStandardMaterial color="#f8fafc" roughness={0.3} />
          </mesh>
          <mesh position={[0, 0.23, 0.22]} castShadow>
            <boxGeometry args={[0.32, 0.2, 0.14]} />
            <meshStandardMaterial color="#1e293b" />
          </mesh>
          <mesh position={[0.08, 0.24, 0.3]}>
            <boxGeometry args={[0.05, 0.11, 0.03]} />
            <meshStandardMaterial color="#38bdf8" emissive="#38bdf8" emissiveIntensity={0.8} />
          </mesh>
          <mesh position={[-0.08, 0.24, 0.3]}>
            <boxGeometry args={[0.05, 0.11, 0.03]} />
            <meshStandardMaterial color="#38bdf8" emissive="#38bdf8" emissiveIntensity={0.8} />
          </mesh>
          {/* 頭頂天線柄＋粉紅天線球 */}
          <mesh position={[0, 0.5, 0]}><cylinderGeometry args={[0.02, 0.025, 0.14, 8]} /><meshStandardMaterial color="#ec4899" /></mesh>
          <mesh position={[0, 0.6, 0]} castShadow>
            <sphereGeometry args={[0.09, 12, 12]} />
            <meshStandardMaterial color="#ec4899" emissive="#db2777" emissiveIntensity={0.3} />
          </mesh>
          {/* 藍色身軀 ＋ 金腰帶 ＋ 分開可動雙腿 */}
          <mesh position={[0, -0.1, 0]} castShadow>
            <boxGeometry args={[0.38, 0.36, 0.32]} />
            <meshStandardMaterial color="#2563eb" />
          </mesh>
          <mesh position={[0, -0.2, 0]} castShadow>
            <boxGeometry args={[0.42, 0.09, 0.35]} />
            <meshStandardMaterial color="#f8fafc" />
          </mesh>
          <mesh position={[0, -0.2, 0.18]}>
            <boxGeometry args={[0.12, 0.1, 0.04]} />
            <meshStandardMaterial color="#facc15" />
          </mesh>
          <group ref={animA} position={[0.26, -0.02, 0.08]}>
            <mesh position={[0, -0.08, 0.12]} castShadow>
              <sphereGeometry args={[0.11, 10, 10]} />
              <meshStandardMaterial color="#ec4899" />
            </mesh>
            <mesh position={[0, 0.08, 0.26]} castShadow>
              <sphereGeometry args={[0.15, 12, 12]} />
              <meshStandardMaterial color="#0f172a" roughness={0.4} />
            </mesh>
            <group ref={animC} position={[0, 0.26, 0.26]}>
              <mesh>
                <sphereGeometry args={[0.06, 8, 8]} />
                <meshStandardMaterial color="#fb923c" emissive="#f97316" emissiveIntensity={1} />
              </mesh>
            </group>
          </group>
          <group ref={animB} position={[-0.26, -0.02, 0.04]}>
            <mesh position={[0, -0.1, 0.06]} castShadow>
              <sphereGeometry args={[0.11, 10, 10]} />
              <meshStandardMaterial color="#ec4899" />
            </mesh>
          </group>
          <group ref={legR} position={[0.11, -0.28, 0]}>
            <mesh position={[0, -0.08, 0]}><cylinderGeometry args={[0.055, 0.05, 0.14, 8]} /><meshStandardMaterial color="#f8fafc" /></mesh>
            <mesh position={[0, -0.16, 0.04]} castShadow><boxGeometry args={[0.15, 0.12, 0.22]} /><meshStandardMaterial color="#ec4899" /></mesh>
          </group>
          <group ref={legL} position={[-0.11, -0.28, 0]}>
            <mesh position={[0, -0.08, 0]}><cylinderGeometry args={[0.055, 0.05, 0.14, 8]} /><meshStandardMaterial color="#f8fafc" /></mesh>
            <mesh position={[0, -0.16, 0.04]} castShadow><boxGeometry args={[0.15, 0.12, 0.22]} /><meshStandardMaterial color="#ec4899" /></mesh>
          </group>
        </group>
      )}

      {charId === 'snake' && (
        <group>
          {/* 蛇頭（向 +Z 伸出紅信子） */}
          <mesh position={[0, 0.34, 0.22]} castShadow>
            <boxGeometry args={[0.34, 0.24, 0.42]} />
            <meshStandardMaterial color="#22c55e" emissive="#15803d" emissiveIntensity={0.25} />
          </mesh>
          <mesh position={[0.13, 0.39, 0.36]}>
            <sphereGeometry args={[0.055, 8, 8]} />
            <meshStandardMaterial color="#fde047" emissive="#eab308" emissiveIntensity={0.6} />
          </mesh>
          <mesh position={[-0.13, 0.39, 0.36]}>
            <sphereGeometry args={[0.055, 8, 8]} />
            <meshStandardMaterial color="#fde047" emissive="#eab308" emissiveIntensity={0.6} />
          </mesh>
          <group ref={animC} position={[0, 0.28, 0.45]}>
            <mesh position={[0, 0, 0.12]}>
              <boxGeometry args={[0.06, 0.03, 0.24]} />
              <meshStandardMaterial color="#ef4444" emissive="#dc2626" emissiveIntensity={0.4} />
            </mesh>
          </group>
          {/* S 型盤繞蛇身方塊節點 */}
          <group ref={animA}>
            <mesh position={[0, 0.1, 0.06]} castShadow>
              <boxGeometry args={[0.3, 0.26, 0.3]} />
              <meshStandardMaterial color="#4ade80" />
            </mesh>
            <mesh position={[0, -0.14, -0.06]} castShadow>
              <boxGeometry args={[0.34, 0.24, 0.34]} />
              <meshStandardMaterial color="#16a34a" />
            </mesh>
          </group>
          <group ref={animB}>
            <mesh position={[0, -0.36, -0.16]} castShadow>
              <boxGeometry args={[0.36, 0.22, 0.44]} />
              <meshStandardMaterial color="#15803d" />
            </mesh>
            <mesh position={[0, -0.38, -0.44]} castShadow>
              <boxGeometry args={[0.18, 0.14, 0.24]} />
              <meshStandardMaterial color="#86efac" />
            </mesh>
          </group>
        </group>
      )}

      {charId === 'frogger' && (
        <group>
          {/* 蹲姿青蛙身體 ＋ 米白肚皮 */}
          <group ref={animA}>
            <mesh position={[0, -0.04, 0]} scale={[1.1, 0.82, 1.25]} castShadow>
              <sphereGeometry args={[0.34, 16, 14]} />
              <meshStandardMaterial color="#4ade80" roughness={0.4} />
            </mesh>
            <mesh position={[0, -0.14, 0.08]} scale={[0.95, 0.65, 1.05]}>
              <sphereGeometry args={[0.28, 12, 12]} />
              <meshStandardMaterial color="#fef3c7" />
            </mesh>
            {/* 鼓起鳴囊 */}
            <group ref={animB} position={[0, -0.04, 0.33]}>
              <mesh>
                <sphereGeometry args={[0.14, 12, 12]} />
                <meshStandardMaterial color="#fde047" />
              </mesh>
            </group>
            {/* 頭頂凸出大眼睛 */}
            <mesh position={[0.18, 0.28, 0.2]} castShadow>
              <sphereGeometry args={[0.13, 12, 12]} />
              <meshStandardMaterial color="#f8fafc" />
            </mesh>
            <mesh position={[-0.18, 0.28, 0.2]} castShadow>
              <sphereGeometry args={[0.13, 12, 12]} />
              <meshStandardMaterial color="#f8fafc" />
            </mesh>
            <mesh position={[0.18, 0.29, 0.31]}>
              <sphereGeometry args={[0.06, 8, 8]} />
              <meshStandardMaterial color="#0f172a" />
            </mesh>
            <mesh position={[-0.18, 0.29, 0.31]}>
              <sphereGeometry args={[0.06, 8, 8]} />
              <meshStandardMaterial color="#0f172a" />
            </mesh>
          </group>
          {/* 強壯跳躍後腿 */}
          <mesh position={[0.32, -0.32, -0.16]} rotation={[0.4, 0, 0]} castShadow>
            <boxGeometry args={[0.16, 0.22, 0.42]} />
            <meshStandardMaterial color="#16a34a" />
          </mesh>
          <mesh position={[-0.32, -0.32, -0.16]} rotation={[0.4, 0, 0]} castShadow>
            <boxGeometry args={[0.16, 0.22, 0.42]} />
            <meshStandardMaterial color="#16a34a" />
          </mesh>
        </group>
      )}

      {charId === 'kong' && (
        <group>
          {/* 厚實大猩猩胸膛 ＋ 淺褐胸甲 */}
          <mesh position={[0, 0.02, -0.02]} castShadow>
            <boxGeometry args={[0.7, 0.54, 0.5]} />
            <meshStandardMaterial color="#78350f" roughness={0.7} />
          </mesh>
          <mesh position={[0, 0.04, 0.22]}>
            <boxGeometry args={[0.46, 0.38, 0.1]} />
            <meshStandardMaterial color="#d97706" />
          </mesh>
          {/* 標誌紅領帶 */}
          <mesh position={[0, -0.02, 0.29]} castShadow>
            <boxGeometry args={[0.16, 0.42, 0.05]} />
            <meshStandardMaterial color="#dc2626" emissive="#991b1b" emissiveIntensity={0.25} />
          </mesh>
          <mesh position={[0, -0.18, 0.3]}>
            <boxGeometry args={[0.12, 0.1, 0.06]} />
            <meshStandardMaterial color="#facc15" />
          </mesh>
          {/* 頭部 ＋ 濃眉大眼 ＋ 尖刺髮型 ＋ 可動粗壯雙腿 */}
          <mesh position={[0, 0.38, 0.06]} castShadow>
            <sphereGeometry args={[0.25, 14, 14]} />
            <meshStandardMaterial color="#78350f" />
          </mesh>
          <mesh position={[0, 0.33, 0.24]} castShadow>
            <boxGeometry args={[0.28, 0.18, 0.16]} />
            <meshStandardMaterial color="#d97706" />
          </mesh>
          <mesh position={[-0.08, 0.43, 0.26]}><sphereGeometry args={[0.045, 8, 8]} /><meshBasicMaterial color="#ffffff" /></mesh>
          <mesh position={[0.08, 0.43, 0.26]}><sphereGeometry args={[0.045, 8, 8]} /><meshBasicMaterial color="#ffffff" /></mesh>
          <mesh position={[-0.075, 0.43, 0.295]}><sphereGeometry args={[0.022, 8, 8]} /><meshBasicMaterial color="#111827" /></mesh>
          <mesh position={[0.075, 0.43, 0.295]}><sphereGeometry args={[0.022, 8, 8]} /><meshBasicMaterial color="#111827" /></mesh>
          <mesh position={[0, 0.49, 0.25]}><boxGeometry args={[0.26, 0.055, 0.08]} /><meshStandardMaterial color="#451a03" /></mesh>
          <mesh position={[0.24, 0.38, 0.06]}><sphereGeometry args={[0.075, 8, 8]} /><meshStandardMaterial color="#d97706" /></mesh>
          <mesh position={[-0.24, 0.38, 0.06]}><sphereGeometry args={[0.075, 8, 8]} /><meshStandardMaterial color="#d97706" /></mesh>
          <mesh position={[0, 0.61, 0.08]} rotation={[0.3, 0, 0]} castShadow>
            <coneGeometry args={[0.13, 0.22, 6]} />
            <meshStandardMaterial color="#451a03" />
          </mesh>
          <group ref={legL} position={[-0.16, -0.25, 0]}>
            <mesh position={[0, -0.1, 0]}><cylinderGeometry args={[0.1, 0.09, 0.2, 8]} /><meshStandardMaterial color="#78350f" /></mesh>
            <mesh position={[0, -0.2, 0.06]}><boxGeometry args={[0.18, 0.09, 0.24]} /><meshStandardMaterial color="#d97706" /></mesh>
          </group>
          <group ref={legR} position={[0.16, -0.25, 0]}>
            <mesh position={[0, -0.1, 0]}><cylinderGeometry args={[0.1, 0.09, 0.2, 8]} /><meshStandardMaterial color="#78350f" /></mesh>
            <mesh position={[0, -0.2, 0.06]}><boxGeometry args={[0.18, 0.09, 0.24]} /><meshStandardMaterial color="#d97706" /></mesh>
          </group>
          {/* 巨大雙拳 */}
          <group ref={animA} position={[0.44, 0.1, 0]}>
            <mesh position={[0, -0.22, 0.14]} castShadow>
              <boxGeometry args={[0.22, 0.44, 0.24]} />
              <meshStandardMaterial color="#92400e" />
            </mesh>
            <mesh position={[0, -0.44, 0.18]} castShadow>
              <sphereGeometry args={[0.14, 10, 10]} />
              <meshStandardMaterial color="#d97706" />
            </mesh>
          </group>
          <group ref={animB} position={[-0.44, 0.1, 0]}>
            <mesh position={[0, -0.22, 0.14]} castShadow>
              <boxGeometry args={[0.22, 0.44, 0.24]} />
              <meshStandardMaterial color="#92400e" />
            </mesh>
            <mesh position={[0, -0.44, 0.18]} castShadow>
              <sphereGeometry args={[0.14, 10, 10]} />
              <meshStandardMaterial color="#d97706" />
            </mesh>
          </group>
        </group>
      )}

      {charId === 'pong' && (
        <group>
          {/* 經典霓虹白色長條球拍 */}
          <mesh castShadow>
            <boxGeometry args={[0.24, 0.96, 0.24]} />
            <meshStandardMaterial color="#f8fafc" emissive="#38bdf8" emissiveIntensity={0.65} roughness={0.2} />
          </mesh>
          <mesh position={[0, 0.36, 0.14]}>
            <boxGeometry args={[0.28, 0.12, 0.08]} />
            <meshStandardMaterial color="#38bdf8" emissive="#38bdf8" emissiveIntensity={0.9} />
          </mesh>
          <mesh position={[0, -0.36, 0.14]}>
            <boxGeometry args={[0.28, 0.12, 0.08]} />
            <meshStandardMaterial color="#38bdf8" emissive="#38bdf8" emissiveIntensity={0.9} />
          </mesh>
          {/* 前方高速彈跳方塊球 */}
          <group ref={animA} position={[0, 0, 0.36]}>
            <mesh>
              <boxGeometry args={[0.18, 0.18, 0.18]} />
              <meshStandardMaterial color="#ffffff" emissive="#67e8f9" emissiveIntensity={1} />
            </mesh>
          </group>
        </group>
      )}

      {charId === 'reimu' && (
        <group>
          {/* 博麗靈夢：巫女紅袴裙＋分開可動足袋雙腿＋黃領結＋露肩寬袖＋立體動漫紅眼與前瀏海＋巨型紅蝴蝶結 */}
          <group ref={legL} position={[-0.1, -0.34, 0]}>
            <mesh position={[0, -0.09, 0]}><cylinderGeometry args={[0.055, 0.05, 0.16, 8]} /><meshStandardMaterial color="#f8fafc" /></mesh>
            <mesh position={[0, -0.18, 0.03]}><boxGeometry args={[0.09, 0.055, 0.14]} /><meshStandardMaterial color="#78350f" /></mesh>
          </group>
          <group ref={legR} position={[0.1, -0.34, 0]}>
            <mesh position={[0, -0.09, 0]}><cylinderGeometry args={[0.055, 0.05, 0.16, 8]} /><meshStandardMaterial color="#f8fafc" /></mesh>
            <mesh position={[0, -0.18, 0.03]}><boxGeometry args={[0.09, 0.055, 0.14]} /><meshStandardMaterial color="#78350f" /></mesh>
          </group>
          <mesh position={[0, -0.22, 0]} castShadow>
            <cylinderGeometry args={[0.18, 0.38, 0.44, 12]} />
            <meshStandardMaterial color="#dc2626" roughness={0.5} />
          </mesh>
          <mesh position={[0, 0.08, 0]} castShadow>
            <boxGeometry args={[0.34, 0.3, 0.24]} />
            <meshStandardMaterial color="#f8fafc" roughness={0.5} />
          </mesh>
          <mesh position={[0, 0.14, 0.13]}><boxGeometry args={[0.16, 0.14, 0.04]} /><meshStandardMaterial color="#dc2626" /></mesh>
          <mesh position={[0, 0.1, 0.145]}><boxGeometry args={[0.08, 0.06, 0.04]} /><meshStandardMaterial color="#facc15" /></mesh>
          <mesh position={[-0.25, 0.02, 0.02]} rotation={[0, 0, 0.2]} castShadow><boxGeometry args={[0.16, 0.34, 0.24]} /><meshStandardMaterial color="#f8fafc" /></mesh>
          <mesh position={[-0.21, 0.16, 0.02]}><sphereGeometry args={[0.048, 8, 8]} /><meshStandardMaterial color="#fde8d7" /></mesh>
          <group ref={animB} position={[0.25, 0.08, 0.05]}>
            <mesh position={[-0.02, 0.08, 0]}><sphereGeometry args={[0.048, 8, 8]} /><meshStandardMaterial color="#fde8d7" /></mesh>
            <mesh position={[0, -0.05, 0.04]} rotation={[0, 0, -0.2]} castShadow><boxGeometry args={[0.16, 0.32, 0.22]} /><meshStandardMaterial color="#f8fafc" /></mesh>
            <mesh position={[0.04, 0.06, 0.28]} rotation={[0.9, 0, 0]} castShadow><cylinderGeometry args={[0.02, 0.02, 0.56, 8]} /><meshStandardMaterial color="#fef3c7" /></mesh>
            <mesh position={[0.04, 0.2, 0.44]}><boxGeometry args={[0.08, 0.24, 0.14]} /><meshStandardMaterial color="#ffffff" emissive="#fca5a5" emissiveIntensity={0.4} /></mesh>
          </group>
          {/* 頭＋雙眼＋瀏海＋鬢角白色髮帶結 */}
          <mesh position={[0, 0.37, 0.03]} castShadow><sphereGeometry args={[0.2, 14, 14]} /><meshStandardMaterial color="#fde8d7" /></mesh>
          <mesh position={[0, 0.4, -0.03]} castShadow><sphereGeometry args={[0.22, 14, 12]} /><meshStandardMaterial color="#1e1b2e" roughness={0.5} /></mesh>
          <mesh position={[0, 0.48, 0.14]} rotation={[0.35, 0, 0]}><boxGeometry args={[0.32, 0.075, 0.12]} /><meshStandardMaterial color="#1e1b2e" /></mesh>
          {[-0.068, 0.068].map((ex, idx) => (
            <group key={idx} position={[ex, 0.37, 0]}>
              <mesh position={[0, 0, 0.205]}><sphereGeometry args={[0.04, 8, 8]} /><meshBasicMaterial color="#ffffff" /></mesh>
              <mesh position={[0, 0, 0.218]}><sphereGeometry args={[0.028, 8, 8]} /><meshStandardMaterial color="#ef4444" emissive="#dc2626" emissiveIntensity={0.45} /></mesh>
              <mesh position={[0, -0.002, 0.226]}><sphereGeometry args={[0.015, 6, 6]} /><meshBasicMaterial color="#111827" /></mesh>
              <mesh position={[-0.01, 0.012, 0.23]}><sphereGeometry args={[0.008, 6, 6]} /><meshBasicMaterial color="#ffffff" /></mesh>
            </group>
          ))}
          <mesh position={[-0.17, 0.24, 0.11]}><boxGeometry args={[0.06, 0.22, 0.06]} /><meshStandardMaterial color="#1e1b2e" /></mesh>
          <mesh position={[0.17, 0.24, 0.11]}><boxGeometry args={[0.06, 0.22, 0.06]} /><meshStandardMaterial color="#1e1b2e" /></mesh>
          <mesh position={[-0.17, 0.2, 0.14]}><boxGeometry args={[0.07, 0.03, 0.07]} /><meshStandardMaterial color="#f8fafc" /></mesh>
          <mesh position={[0.17, 0.2, 0.14]}><boxGeometry args={[0.07, 0.03, 0.07]} /><meshStandardMaterial color="#f8fafc" /></mesh>
          <mesh position={[0, 0.12, -0.18]} castShadow><boxGeometry args={[0.3, 0.48, 0.12]} /><meshStandardMaterial color="#1e1b2e" /></mesh>
          <mesh position={[0.16, 0.54, -0.18]} rotation={[0, 0, 0.4]} castShadow><boxGeometry args={[0.24, 0.14, 0.08]} /><meshStandardMaterial color="#ef4444" emissive="#b91c1c" emissiveIntensity={0.25} /></mesh>
          <mesh position={[-0.16, 0.54, -0.18]} rotation={[0, 0, -0.4]} castShadow><boxGeometry args={[0.24, 0.14, 0.08]} /><meshStandardMaterial color="#ef4444" emissive="#b91c1c" emissiveIntensity={0.25} /></mesh>
          <mesh position={[0.1, 0.36, -0.22]} rotation={[0.2, 0, 0.25]}><boxGeometry args={[0.06, 0.34, 0.03]} /><meshStandardMaterial color="#ef4444" /></mesh>
          <mesh position={[-0.1, 0.36, -0.22]} rotation={[0.2, 0, -0.25]}><boxGeometry args={[0.06, 0.34, 0.03]} /><meshStandardMaterial color="#ef4444" /></mesh>
          <group ref={animA} position={[0, 0.15, 0]}>
            <mesh position={[0, 0, 0.56]}><sphereGeometry args={[0.1, 12, 12]} /><meshStandardMaterial color="#ffffff" emissive="#ef4444" emissiveIntensity={0.55} /></mesh>
            <mesh position={[0, 0, -0.56]}><sphereGeometry args={[0.1, 12, 12]} /><meshStandardMaterial color="#0f172a" emissive="#f87171" emissiveIntensity={0.45} /></mesh>
          </group>
        </group>
      )}

      {charId === 'marisa' && (
        <group>
          {/* 霧雨魔理沙：黑白荷葉圍裙洋裝＋金星大魔女帽＋側麻花辮＋立體動漫金眼＋迷你八卦爐與掃帚 */}
          <mesh position={[0, -0.24, 0]} castShadow><cylinderGeometry args={[0.18, 0.36, 0.46, 12]} /><meshStandardMaterial color="#18181b" roughness={0.6} /></mesh>
          <mesh position={[0, -0.24, 0.14]}><boxGeometry args={[0.22, 0.34, 0.12]} /><meshStandardMaterial color="#f8fafc" /></mesh>
          <mesh position={[0, -0.44, 0]}><cylinderGeometry args={[0.37, 0.38, 0.05, 14]} /><meshStandardMaterial color="#f8fafc" /></mesh>
          <mesh position={[0, 0.07, 0]} castShadow><boxGeometry args={[0.3, 0.28, 0.24]} /><meshStandardMaterial color="#18181b" /></mesh>
          <mesh position={[0, 0.08, 0.13]}><boxGeometry args={[0.18, 0.2, 0.04]} /><meshStandardMaterial color="#f8fafc" /></mesh>
          <mesh position={[-0.22, 0.04, 0]} rotation={[0, 0, 0.2]}><boxGeometry args={[0.1, 0.24, 0.1]} /><meshStandardMaterial color="#18181b" /></mesh>
          <mesh position={[0.22, 0.04, 0]} rotation={[0, 0, -0.2]}><boxGeometry args={[0.1, 0.24, 0.1]} /><meshStandardMaterial color="#18181b" /></mesh>
          <mesh position={[0, 0.34, 0.03]} castShadow><sphereGeometry args={[0.19, 14, 14]} /><meshStandardMaterial color="#fde8d7" /></mesh>
          <mesh position={[0, 0.34, -0.04]} castShadow><sphereGeometry args={[0.22, 14, 12]} /><meshStandardMaterial color="#facc15" roughness={0.4} /></mesh>
          <mesh position={[0, 0.44, 0.13]} rotation={[0.3, 0, 0]}><boxGeometry args={[0.3, 0.07, 0.1]} /><meshStandardMaterial color="#facc15" /></mesh>
          {[-0.065, 0.065].map((ex, idx) => (
            <group key={idx} position={[ex, 0.34, 0]}>
              <mesh position={[0, 0, 0.195]}><sphereGeometry args={[0.038, 8, 8]} /><meshBasicMaterial color="#ffffff" /></mesh>
              <mesh position={[0, 0, 0.208]}><sphereGeometry args={[0.026, 8, 8]} /><meshStandardMaterial color="#f59e0b" emissive="#eab308" emissiveIntensity={0.45} /></mesh>
              <mesh position={[0, -0.002, 0.215]}><sphereGeometry args={[0.015, 6, 6]} /><meshBasicMaterial color="#111827" /></mesh>
              <mesh position={[-0.01, 0.01, 0.22]}><sphereGeometry args={[0.008, 6, 6]} /><meshBasicMaterial color="#ffffff" /></mesh>
            </group>
          ))}
          <mesh position={[0.18, 0.16, 0.04]} castShadow><boxGeometry args={[0.09, 0.34, 0.12]} /><meshStandardMaterial color="#eab308" /></mesh>
          <mesh position={[-0.18, 0.16, 0.04]} castShadow><boxGeometry args={[0.09, 0.34, 0.12]} /><meshStandardMaterial color="#eab308" /></mesh>
          <mesh position={[-0.19, 0.02, 0.06]}><boxGeometry args={[0.08, 0.05, 0.06]} /><meshStandardMaterial color="#f8fafc" /></mesh>
          <mesh position={[0, 0.49, 0]} castShadow><cylinderGeometry args={[0.42, 0.44, 0.04, 16]} /><meshStandardMaterial color="#09090b" /></mesh>
          <mesh position={[0, 0.54, 0]}><cylinderGeometry args={[0.21, 0.22, 0.08, 14]} /><meshStandardMaterial color="#f8fafc" /></mesh>
          <mesh position={[0, 0.56, 0.21]}><sphereGeometry args={[0.045, 6, 6]} /><meshStandardMaterial color="#fde047" emissive="#facc15" emissiveIntensity={0.7} /></mesh>
          <mesh position={[0, 0.72, -0.04]} rotation={[-0.18, 0, 0]} castShadow><coneGeometry args={[0.21, 0.44, 14]} /><meshStandardMaterial color="#18181b" /></mesh>
          <group ref={animB} position={[0, -0.34, 0]}>
            <mesh rotation={[Math.PI / 2, 0, 0]} castShadow><cylinderGeometry args={[0.03, 0.03, 1.05, 8]} /><meshStandardMaterial color="#78350f" /></mesh>
            <mesh position={[0, 0, -0.52]} rotation={[-Math.PI / 2, 0, 0]} castShadow><coneGeometry args={[0.15, 0.32, 10]} /><meshStandardMaterial color="#eab308" /></mesh>
          </group>
          <group ref={animA} position={[0.22, 0.06, 0.36]}>
            <mesh rotation={[Math.PI / 2, 0, 0]}><cylinderGeometry args={[0.12, 0.12, 0.06, 8]} /><meshStandardMaterial color="#fde047" emissive="#facc15" emissiveIntensity={0.9} /></mesh>
          </group>
        </group>
      )}

      {charId === 'ryu' && (
        <group>
          {/* 隆：白無袖撕邊道服＋黑帶垂尾＋立體雙眼濃眉＋紅頭帶＋可動赤足雙腿＋波動拳套 */}
          <mesh position={[0, -0.04, 0]} castShadow><boxGeometry args={[0.42, 0.46, 0.32]} /><meshStandardMaterial color="#f8fafc" /></mesh>
          <mesh position={[0, 0.04, 0.16]}><boxGeometry args={[0.16, 0.26, 0.04]} /><meshStandardMaterial color="#fed7aa" /></mesh>
          <mesh position={[0, -0.14, 0]}><boxGeometry args={[0.45, 0.09, 0.35]} /><meshStandardMaterial color="#111827" /></mesh>
          <mesh position={[0.08, -0.25, 0.18]} rotation={[0, 0, -0.25]}><boxGeometry args={[0.06, 0.18, 0.04]} /><meshStandardMaterial color="#111827" /></mesh>
          <group ref={legL} position={[-0.11, -0.26, 0]}>
            <mesh position={[0, -0.11, 0]} castShadow><boxGeometry args={[0.16, 0.22, 0.18]} /><meshStandardMaterial color="#f1f5f9" /></mesh>
            <mesh position={[0, -0.22, 0.03]}><boxGeometry args={[0.12, 0.06, 0.18]} /><meshStandardMaterial color="#fed7aa" /></mesh>
          </group>
          <group ref={legR} position={[0.11, -0.26, 0]}>
            <mesh position={[0, -0.11, 0]} castShadow><boxGeometry args={[0.16, 0.22, 0.18]} /><meshStandardMaterial color="#f1f5f9" /></mesh>
            <mesh position={[0, -0.22, 0.03]}><boxGeometry args={[0.12, 0.06, 0.18]} /><meshStandardMaterial color="#fed7aa" /></mesh>
          </group>
          <mesh position={[0, 0.34, 0.02]} castShadow><sphereGeometry args={[0.21, 14, 14]} /><meshStandardMaterial color="#fed7aa" /></mesh>
          <mesh position={[0, 0.41, -0.02]} castShadow><sphereGeometry args={[0.22, 14, 12]} /><meshStandardMaterial color="#3b1b0e" /></mesh>
          <mesh position={[0, 0.52, 0.05]} rotation={[0.2, 0, 0]}><coneGeometry args={[0.12, 0.18, 5]} /><meshStandardMaterial color="#3b1b0e" /></mesh>
          <mesh position={[-0.07, 0.34, 0.21]}><sphereGeometry args={[0.036, 8, 8]} /><meshBasicMaterial color="#ffffff" /></mesh>
          <mesh position={[0.07, 0.34, 0.21]}><sphereGeometry args={[0.036, 8, 8]} /><meshBasicMaterial color="#ffffff" /></mesh>
          <mesh position={[-0.065, 0.34, 0.236]}><sphereGeometry args={[0.018, 6, 6]} /><meshBasicMaterial color="#111827" /></mesh>
          <mesh position={[0.065, 0.34, 0.236]}><sphereGeometry args={[0.018, 6, 6]} /><meshBasicMaterial color="#111827" /></mesh>
          <mesh position={[-0.075, 0.385, 0.21]} rotation={[0, 0, -0.2]}><boxGeometry args={[0.08, 0.024, 0.02]} /><meshBasicMaterial color="#27170e" /></mesh>
          <mesh position={[0.075, 0.385, 0.21]} rotation={[0, 0, 0.2]}><boxGeometry args={[0.08, 0.024, 0.02]} /><meshBasicMaterial color="#27170e" /></mesh>
          <mesh position={[0, 0.41, 0.02]}><cylinderGeometry args={[0.22, 0.22, 0.07, 14]} /><meshStandardMaterial color="#ef4444" /></mesh>
          <mesh position={[0, 0.32, -0.28]} rotation={[0.5, 0, 0]}><boxGeometry args={[0.08, 0.28, 0.04]} /><meshStandardMaterial color="#ef4444" /></mesh>
          <group ref={animA} position={[0.28, 0.1, 0.08]}>
            <mesh position={[0, -0.1, 0.12]} castShadow><boxGeometry args={[0.14, 0.24, 0.2]} /><meshStandardMaterial color="#fed7aa" /></mesh>
            <mesh position={[0, -0.1, 0.26]} castShadow><boxGeometry args={[0.15, 0.15, 0.15]} /><meshStandardMaterial color="#dc2626" /></mesh>
            <group ref={animC} position={[0, -0.08, 0.4]}>
              <mesh><sphereGeometry args={[0.1, 10, 10]} /><meshStandardMaterial color="#38bdf8" emissive="#38bdf8" emissiveIntensity={0.8} /></mesh>
            </group>
          </group>
          <group ref={animB} position={[-0.28, 0.1, 0.08]}>
            <mesh position={[0, -0.1, 0.1]} castShadow><boxGeometry args={[0.14, 0.24, 0.2]} /><meshStandardMaterial color="#fed7aa" /></mesh>
            <mesh position={[0, -0.1, 0.24]} castShadow><boxGeometry args={[0.15, 0.15, 0.15]} /><meshStandardMaterial color="#dc2626" /></mesh>
          </group>
        </group>
      )}

      {charId === 'chunli' && (
        <group>
          {/* 春麗：皇家藍金邊旗袍＋尖刺護腕＋白丸子頭絲帶＋立體雙眼與白長靴 */}
          <mesh position={[0, -0.1, 0]} castShadow><cylinderGeometry args={[0.18, 0.34, 0.56, 12]} /><meshStandardMaterial color="#2563eb" /></mesh>
          <mesh position={[0, -0.35, 0]}><cylinderGeometry args={[0.35, 0.36, 0.07, 12]} /><meshStandardMaterial color="#facc15" /></mesh>
          <mesh position={[0, 0.1, 0.18]}><boxGeometry args={[0.08, 0.14, 0.04]} /><meshStandardMaterial color="#facc15" /></mesh>
          <mesh position={[0.24, -0.04, 0.04]}><cylinderGeometry args={[0.048, 0.045, 0.22, 8]} /><meshStandardMaterial color="#fde8d7" /></mesh>
          <mesh position={[-0.24, -0.04, 0.04]}><cylinderGeometry args={[0.048, 0.045, 0.22, 8]} /><meshStandardMaterial color="#fde8d7" /></mesh>
          <mesh position={[0.24, -0.1, 0.04]}><cylinderGeometry args={[0.062, 0.062, 0.08, 8]} /><meshStandardMaterial color="#78350f" /></mesh>
          <mesh position={[-0.24, -0.1, 0.04]}><cylinderGeometry args={[0.062, 0.062, 0.08, 8]} /><meshStandardMaterial color="#78350f" /></mesh>
          <mesh position={[0, 0.32, 0.02]} castShadow><sphereGeometry args={[0.19, 14, 14]} /><meshStandardMaterial color="#fde8d7" /></mesh>
          <mesh position={[0, 0.36, -0.03]}><sphereGeometry args={[0.2, 12, 12]} /><meshStandardMaterial color="#27170e" /></mesh>
          <mesh position={[0, 0.43, 0.12]} rotation={[0.3, 0, 0]}><boxGeometry args={[0.28, 0.065, 0.09]} /><meshStandardMaterial color="#27170e" /></mesh>
          {[-0.065, 0.065].map((ex, idx) => (
            <group key={idx} position={[ex, 0.325, 0]}>
              <mesh position={[0, 0, 0.195]}><sphereGeometry args={[0.036, 8, 8]} /><meshBasicMaterial color="#ffffff" /></mesh>
              <mesh position={[0, 0, 0.206]}><sphereGeometry args={[0.024, 8, 8]} /><meshBasicMaterial color="#451a03" /></mesh>
              <mesh position={[-0.008, 0.01, 0.214]}><sphereGeometry args={[0.008, 6, 6]} /><meshBasicMaterial color="#ffffff" /></mesh>
            </group>
          ))}
          <mesh position={[0.2, 0.44, -0.02]} castShadow><sphereGeometry args={[0.11, 10, 10]} /><meshStandardMaterial color="#f8fafc" /></mesh>
          <mesh position={[-0.2, 0.44, -0.02]} castShadow><sphereGeometry args={[0.11, 10, 10]} /><meshStandardMaterial color="#f8fafc" /></mesh>
          <mesh position={[0.24, 0.28, -0.06]} rotation={[0, 0, -0.18]}><boxGeometry args={[0.04, 0.24, 0.03]} /><meshStandardMaterial color="#f8fafc" /></mesh>
          <mesh position={[-0.24, 0.28, -0.06]} rotation={[0, 0, 0.18]}><boxGeometry args={[0.04, 0.24, 0.03]} /><meshStandardMaterial color="#f8fafc" /></mesh>
          <group ref={animA} position={[0.12, -0.32, 0.06]}>
            <mesh position={[0, -0.12, 0.08]} castShadow><boxGeometry args={[0.14, 0.28, 0.18]} /><meshStandardMaterial color="#f8fafc" /></mesh>
          </group>
          <group ref={animB} position={[-0.12, -0.32, -0.04]}>
            <mesh position={[0, -0.12, 0.08]} castShadow><boxGeometry args={[0.14, 0.28, 0.18]} /><meshStandardMaterial color="#f8fafc" /></mesh>
          </group>
        </group>
      )}

      {charId === 'yugi' && (
        <group>
          {/* 武藤遊戲（闇遊戲）：童實野高中深藍制服披風＋無袖黑背心皮帶＋銀鍊千年積木（倒金字塔＋荷魯斯之眼）＋正統五芒黑紅邊海星頭＋金色閃電瀏海＋左臂決鬥盤＋右手抽牌 */}
          <group ref={legL} position={[-0.095, -0.32, 0]}>
            <mesh position={[0, -0.1, 0]} castShadow><cylinderGeometry args={[0.064, 0.056, 0.22, 10]} /><meshStandardMaterial color="#1e1b4b" roughness={0.5} /></mesh>
            <mesh position={[0, -0.22, 0.035]}><boxGeometry args={[0.11, 0.075, 0.17]} /><meshStandardMaterial color="#0f172a" metalness={0.35} roughness={0.35} /></mesh>
            <mesh position={[0, -0.19, 0.09]}><boxGeometry args={[0.09, 0.025, 0.04]} /><meshStandardMaterial color="#cbd5e1" metalness={0.8} roughness={0.2} /></mesh>
          </group>
          <group ref={legR} position={[0.095, -0.32, 0]}>
            <mesh position={[0, -0.1, 0]} castShadow><cylinderGeometry args={[0.064, 0.056, 0.22, 10]} /><meshStandardMaterial color="#1e1b4b" roughness={0.5} /></mesh>
            <mesh position={[0, -0.22, 0.035]}><boxGeometry args={[0.11, 0.075, 0.17]} /><meshStandardMaterial color="#0f172a" metalness={0.35} roughness={0.35} /></mesh>
            <mesh position={[0, -0.19, 0.09]}><boxGeometry args={[0.09, 0.025, 0.04]} /><meshStandardMaterial color="#cbd5e1" metalness={0.8} roughness={0.2} /></mesh>
          </group>

          {/* 軀幹：貼身深紫黑無袖決鬥背心＋雙層鉚釘皮帶與銀扣 */}
          <mesh position={[0, -0.08, 0]} castShadow><boxGeometry args={[0.33, 0.46, 0.23]} /><meshStandardMaterial color="#17153b" roughness={0.55} /></mesh>
          <mesh position={[0, -0.25, 0.01]}><boxGeometry args={[0.35, 0.065, 0.25]} /><meshStandardMaterial color="#09090b" roughness={0.4} /></mesh>
          <mesh position={[0, -0.25, 0.138]}><boxGeometry args={[0.085, 0.075, 0.02]} /><meshStandardMaterial color="#e2e8f0" metalness={0.85} roughness={0.2} /></mesh>
          {/* 頸部項圈與高領制服肩甲 */}
          <mesh position={[0, 0.155, 0]}><cylinderGeometry args={[0.105, 0.115, 0.05, 12]} /><meshStandardMaterial color="#09090b" /></mesh>
          <mesh position={[0, 0.155, 0.105]}><boxGeometry args={[0.045, 0.04, 0.02]} /><meshStandardMaterial color="#cbd5e1" metalness={0.85} /></mesh>
          <mesh position={[-0.19, 0.12, -0.02]} rotation={[0, 0, 0.25]} castShadow><boxGeometry args={[0.14, 0.11, 0.26]} /><meshStandardMaterial color="#312e81" roughness={0.45} /></mesh>
          <mesh position={[0.19, 0.12, -0.02]} rotation={[0, 0, -0.25]} castShadow><boxGeometry args={[0.14, 0.11, 0.26]} /><meshStandardMaterial color="#312e81" roughness={0.45} /></mesh>

          {/* 肩披童實野高中深藍制服外套披風（隨動作飄揚） */}
          <group ref={animB} position={[0, 0.12, -0.14]}>
            <mesh position={[0, 0.06, 0.03]}><boxGeometry args={[0.38, 0.11, 0.18]} /><meshStandardMaterial color="#312e81" roughness={0.45} /></mesh>
            <mesh position={[0, -0.22, -0.06]} rotation={[0.24, 0, 0]} castShadow>
              <cylinderGeometry args={[0.21, 0.34, 0.56, 10, 1, false, -Math.PI * 0.65, Math.PI * 1.3]} />
              <meshStandardMaterial color="#312e81" roughness={0.5} side={THREE.DoubleSide} />
            </mesh>
            <mesh position={[-0.2, -0.2, -0.01]} rotation={[0.2, 0.2, 0.18]}><boxGeometry args={[0.08, 0.52, 0.05]} /><meshStandardMaterial color="#3730a3" /></mesh>
            <mesh position={[0.2, -0.2, -0.01]} rotation={[0.2, -0.2, -0.18]}><boxGeometry args={[0.08, 0.52, 0.05]} /><meshStandardMaterial color="#3730a3" /></mesh>
          </group>

          {/* 千年積木（Millennium Puzzle）：銀色鎖鍊＋正四角倒金字塔＋正面荷魯斯黃金之眼＋中心吊環 */}
          <mesh position={[0, 0.11, 0.05]} rotation={[0.42, 0, 0]}><torusGeometry args={[0.125, 0.016, 8, 20]} /><meshStandardMaterial color="#cbd5e1" metalness={0.85} roughness={0.2} /></mesh>
          <group position={[0, 0.0, 0.165]}>
            <mesh position={[0, 0.085, 0]}><torusGeometry args={[0.025, 0.008, 6, 12]} /><meshStandardMaterial color="#facc15" metalness={0.8} roughness={0.2} /></mesh>
            <mesh rotation={[Math.PI, Math.PI / 4, 0]} castShadow>
              <coneGeometry args={[0.115, 0.15, 4]} />
              <meshStandardMaterial color="#facc15" emissive="#ca8a04" emissiveIntensity={0.45} metalness={0.75} roughness={0.22} />
            </mesh>
            {/* 千年積木正面的荷魯斯之眼紋章 */}
            <mesh position={[0, 0.022, 0.058]} rotation={[0.38, 0, 0]}>
              <sphereGeometry args={[0.022, 8, 8]} />
              <meshBasicMaterial color="#fef08a" />
            </mesh>
            <mesh position={[0, 0.022, 0.068]} rotation={[0.38, 0, 0]}>
              <sphereGeometry args={[0.01, 6, 6]} />
              <meshBasicMaterial color="#451a03" />
            </mesh>
          </group>

          {/* 左手＋戰鬥城市版雙翼決鬥盤（Duel Disk） */}
          <group position={[-0.24, 0.08, 0.04]} rotation={[0.35, 0.2, 0.15]}>
            <mesh position={[0, -0.11, 0]} castShadow><capsuleGeometry args={[0.048, 0.16, 6, 10]} /><meshStandardMaterial color="#fde8d7" /></mesh>
            <mesh position={[0, -0.18, 0.02]}><cylinderGeometry args={[0.056, 0.054, 0.08, 10]} /><meshStandardMaterial color="#1e1b4b" /></mesh>
            {/* 決鬥盤主核心（藍光 LP 計數器）與左右怪獸卡槽雙翼 */}
            <group position={[-0.03, -0.16, 0.12]} rotation={[0.2, 0.25, 0]}>
              <mesh><cylinderGeometry args={[0.09, 0.09, 0.06, 14]} /><meshStandardMaterial color="#e2e8f0" metalness={0.65} roughness={0.25} /></mesh>
              <mesh position={[0, 0.035, 0]}><cylinderGeometry args={[0.058, 0.058, 0.02, 12]} /><meshStandardMaterial color="#38bdf8" emissive="#0284c7" emissiveIntensity={0.85} /></mesh>
              <mesh position={[0, 0.01, 0.19]} rotation={[0.08, 0, 0]} castShadow><boxGeometry args={[0.11, 0.032, 0.34]} /><meshStandardMaterial color="#f8fafc" metalness={0.5} roughness={0.3} /></mesh>
              <mesh position={[0.02, 0.025, 0.18]} rotation={[0.08, 0, 0]}><boxGeometry args={[0.07, 0.018, 0.28]} /><meshStandardMaterial color="#dc2626" emissive="#991b1b" emissiveIntensity={0.35} /></mesh>
              {/* 決鬥盤上的 3 張怪獸卡插槽 */}
              {[-0.08, 0.02, 0.12].map((cz, ci) => (
                <mesh key={ci} position={[0.04, 0.03, 0.16 + cz]} rotation={[0.08, 0, 0]}>
                  <boxGeometry args={[0.065, 0.012, 0.075]} />
                  <meshStandardMaterial color="#d97706" emissive="#b45309" emissiveIntensity={0.3} />
                </mesh>
              ))}
            </group>
          </group>

          {/* 右手（animA）：高舉夾著發光王牌怪獸卡（「抽牌！」經典姿勢）＋環繞魔陷卡 */}
          <group ref={animA} position={[0.24, 0.08, 0.06]}>
            <mesh position={[0, -0.09, 0.08]} rotation={[-0.75, 0, -0.15]} castShadow><capsuleGeometry args={[0.048, 0.16, 6, 10]} /><meshStandardMaterial color="#fde8d7" /></mesh>
            <mesh position={[0.02, -0.14, 0.16]} rotation={[-0.75, 0, -0.15]}><cylinderGeometry args={[0.055, 0.052, 0.07, 10]} /><meshStandardMaterial color="#1e1b4b" /></mesh>
            {/* 指尖夾住的發光遊戲王卡片（背面紫紅漩渦／正面金框） */}
            <group position={[0.03, -0.12, 0.29]} rotation={[-0.4, 0.25, -0.2]}>
              <mesh castShadow><boxGeometry args={[0.13, 0.19, 0.014]} /><meshStandardMaterial color="#a855f7" emissive="#c084fc" emissiveIntensity={0.85} /></mesh>
              <mesh position={[0, 0, 0.009]}><boxGeometry args={[0.105, 0.16, 0.006]} /><meshStandardMaterial color="#fde047" emissive="#facc15" emissiveIntensity={0.65} /></mesh>
            </group>
            {/* 身旁浮空環繞的魔法／陷阱卡 */}
            <mesh position={[-0.22, 0.06, 0.42]} rotation={[0.15, 0.4, 0.2]}><boxGeometry args={[0.02, 0.2, 0.14]} /><meshStandardMaterial color="#a855f7" emissive="#c084fc" emissiveIntensity={0.85} /></mesh>
            <mesh position={[-0.22, 0.06, -0.44]} rotation={[-0.15, -0.4, -0.2]}><boxGeometry args={[0.02, 0.2, 0.14]} /><meshStandardMaterial color="#fde047" emissive="#facc15" emissiveIntensity={0.8} /></mesh>
          </group>

          {/* 頭部與闇遊戲銳利紫紅雙瞳 */}
          <mesh position={[0, 0.34, 0.03]} castShadow><sphereGeometry args={[0.188, 16, 16]} /><meshStandardMaterial color="#fde8d7" /></mesh>
          {[-0.066, 0.066].map((ex, idx) => (
            <group key={idx} position={[ex, 0.342, 0]}>
              <mesh position={[0, 0, 0.198]}><sphereGeometry args={[0.038, 10, 10]} /><meshBasicMaterial color="#ffffff" /></mesh>
              <mesh position={[0, 0, 0.212]}><sphereGeometry args={[0.025, 10, 10]} /><meshStandardMaterial color="#9333ea" emissive="#c026d3" emissiveIntensity={0.65} /></mesh>
              <mesh position={[0, 0, 0.221]}><sphereGeometry args={[0.012, 8, 8]} /><meshBasicMaterial color="#09090b" /></mesh>
              <mesh position={[-0.009, 0.01, 0.224]}><sphereGeometry args={[0.008, 6, 6]} /><meshBasicMaterial color="#ffffff" /></mesh>
              {/* 闇遊戲凌厲上揚雙眉 */}
              <mesh position={[0, 0.052, 0.205]} rotation={[0, 0, idx === 0 ? -0.24 : 0.24]}>
                <boxGeometry args={[0.068, 0.016, 0.016]} />
                <meshBasicMaterial color="#111827" />
              </mesh>
            </group>
          ))}

          {/* 武藤遊戲招牌三色海星頭（黑底＋洋紅紫紅邊七芒放射巨刺＋金色閃電前瀏海與雙頰長金鬢） */}
          {/* 後腦黑色髮殼基底 */}
          <mesh position={[0, 0.38, -0.03]} castShadow><sphereGeometry args={[0.195, 14, 12]} /><meshStandardMaterial color="#09090b" roughness={0.6} /></mesh>
          {/* 5 根黑底＋洋紅挑染外緣的扇形放射海星巨刺（頂中、左上、右上、左中、右中） */}
          {[
            { pos: [0, 0.62, -0.03] as [number, number, number], rot: [-0.12, 0, 0] as [number, number, number], r: 0.115, h: 0.34 },
            { pos: [-0.18, 0.56, -0.02] as [number, number, number], rot: [-0.08, 0, 0.58] as [number, number, number], r: 0.105, h: 0.32 },
            { pos: [0.18, 0.56, -0.02] as [number, number, number], rot: [-0.08, 0, -0.58] as [number, number, number], r: 0.105, h: 0.32 },
            { pos: [-0.27, 0.41, -0.01] as [number, number, number], rot: [0, 0, 1.18] as [number, number, number], r: 0.095, h: 0.29 },
            { pos: [0.27, 0.41, -0.01] as [number, number, number], rot: [0, 0, -1.18] as [number, number, number], r: 0.095, h: 0.29 },
            { pos: [-0.22, 0.26, -0.05] as [number, number, number], rot: [0.1, 0, 1.65] as [number, number, number], r: 0.075, h: 0.22 },
            { pos: [0.22, 0.26, -0.05] as [number, number, number], rot: [0.1, 0, -1.65] as [number, number, number], r: 0.075, h: 0.22 },
          ].map((sp, i) => (
            <group key={`spike-${i}`} position={sp.pos} rotation={sp.rot}>
              {/* 內層純黑尖刺 */}
              <mesh position={[0, 0, 0.012]} castShadow>
                <coneGeometry args={[sp.r * 0.82, sp.h * 0.92, 4]} />
                <meshStandardMaterial color="#09090b" roughness={0.5} />
              </mesh>
              {/* 外層洋紅紫紅挑染輪廓尖刺 */}
              <mesh position={[0, 0.02, -0.01]} castShadow>
                <coneGeometry args={[sp.r, sp.h, 4]} />
                <meshStandardMaterial color="#be185d" emissive="#9d174d" emissiveIntensity={0.28} roughness={0.4} />
              </mesh>
            </group>
          ))}
          {/* 前額與臉側招牌黃金閃電瀏海（5 束金黃尖刺瀏海＋頭頂上揚金呆毛） */}
          <mesh position={[0, 0.47, 0.165]} rotation={[0.55, 0, 0]} castShadow><coneGeometry args={[0.055, 0.2, 4]} /><meshStandardMaterial color="#facc15" emissive="#eab308" emissiveIntensity={0.3} roughness={0.3} /></mesh>
          <mesh position={[-0.085, 0.46, 0.155]} rotation={[0.45, 0, 0.28]} castShadow><coneGeometry args={[0.05, 0.22, 4]} /><meshStandardMaterial color="#facc15" emissive="#eab308" emissiveIntensity={0.3} roughness={0.3} /></mesh>
          <mesh position={[0.085, 0.46, 0.155]} rotation={[0.45, 0, -0.28]} castShadow><coneGeometry args={[0.05, 0.22, 4]} /><meshStandardMaterial color="#facc15" emissive="#eab308" emissiveIntensity={0.3} roughness={0.3} /></mesh>
          {/* 雙頰兩側垂下的長金黃鬢角 */}
          <mesh position={[-0.165, 0.34, 0.125]} rotation={[2.75, 0, 0.18]} castShadow><coneGeometry args={[0.052, 0.26, 4]} /><meshStandardMaterial color="#facc15" emissive="#eab308" emissiveIntensity={0.3} roughness={0.3} /></mesh>
          <mesh position={[0.165, 0.34, 0.125]} rotation={[2.75, 0, -0.18]} castShadow><coneGeometry args={[0.052, 0.26, 4]} /><meshStandardMaterial color="#facc15" emissive="#eab308" emissiveIntensity={0.3} roughness={0.3} /></mesh>
          {/* 闇遊戲向上斜竄的金色閃電呆毛 */}
          <mesh position={[-0.11, 0.59, 0.08]} rotation={[0.25, 0, 0.48]} castShadow><coneGeometry args={[0.048, 0.24, 4]} /><meshStandardMaterial color="#fde047" emissive="#facc15" emissiveIntensity={0.35} /></mesh>
          <mesh position={[0.11, 0.59, 0.08]} rotation={[0.25, 0, -0.48]} castShadow><coneGeometry args={[0.048, 0.24, 4]} /><meshStandardMaterial color="#fde047" emissive="#facc15" emissiveIntensity={0.35} /></mesh>
        </group>
      )}

      {charId === 'kaiba' && (
        <group>
          {/* 白銀社長長大衣 */}
          <mesh position={[0, -0.1, 0]} castShadow><cylinderGeometry args={[0.19, 0.32, 0.58, 10]} /><meshStandardMaterial color="#f8fafc" /></mesh>
          <mesh position={[0, 0.02, 0.12]}><boxGeometry args={[0.24, 0.34, 0.1]} /><meshStandardMaterial color="#1e293b" /></mesh>
          <group ref={animB} position={[0, 0.06, -0.18]}>
            <mesh position={[0, -0.24, -0.1]} rotation={[0.25, 0, 0]} castShadow><boxGeometry args={[0.46, 0.58, 0.07]} /><meshStandardMaterial color="#e2e8f0" /></mesh>
          </group>
          {/* 棕刺髮頭 ＋ 完整後腦髮罩與兩側劉海 ＋ 高領 */}
          <mesh position={[0, 0.36, 0.02]} castShadow><sphereGeometry args={[0.19, 14, 14]} /><meshStandardMaterial color="#fde8d7" /></mesh>
          <mesh position={[0, 0.4, -0.04]} castShadow><sphereGeometry args={[0.215, 14, 12]} /><meshStandardMaterial color="#78350f" /></mesh>
          <mesh position={[0, 0.56, 0.02]} rotation={[0.15, 0, 0]}><coneGeometry args={[0.14, 0.24, 5]} /><meshStandardMaterial color="#78350f" /></mesh>
          <mesh position={[-0.14, 0.44, 0.08]} rotation={[0.25, 0, 0.5]}><coneGeometry args={[0.09, 0.22, 5]} /><meshStandardMaterial color="#78350f" /></mesh>
          <mesh position={[0.14, 0.44, 0.08]} rotation={[0.25, 0, -0.5]}><coneGeometry args={[0.09, 0.22, 5]} /><meshStandardMaterial color="#78350f" /></mesh>
          <mesh position={[0, 0.24, -0.14]} rotation={[-0.4, 0, 0]}><boxGeometry args={[0.28, 0.2, 0.14]} /><meshStandardMaterial color="#78350f" /></mesh>
          <mesh position={[-0.06, 0.37, 0.19]}><sphereGeometry args={[0.028, 8, 8]} /><meshStandardMaterial color="#38bdf8" /></mesh>
          <mesh position={[0.06, 0.37, 0.19]}><sphereGeometry args={[0.028, 8, 8]} /><meshStandardMaterial color="#38bdf8" /></mesh>
          {/* 青眼白龍光環決鬥盤 */}
          <mesh position={[0.26, 0.04, 0.3]}><boxGeometry args={[0.14, 0.07, 0.4]} /><meshStandardMaterial color="#38bdf8" emissive="#0284c7" emissiveIntensity={0.6} /></mesh>
          <group ref={animA} position={[0, 0.15, 0]}>
            <mesh rotation={[Math.PI / 2, 0, 0]}><torusGeometry args={[0.56, 0.03, 8, 24]} /><meshStandardMaterial color="#67e8f9" emissive="#38bdf8" emissiveIntensity={0.9} /></mesh>
          </group>
        </group>
      )}

      {charId === 'omnom' && (
        <group ref={animA}>
          <mesh position={[0, 0.02, 0]} scale={[1.05, 0.95, 1.05]} castShadow><sphereGeometry args={[0.42, 16, 16]} /><meshStandardMaterial color="#4ade80" /></mesh>
          <mesh position={[0, 0.45, 0]}><coneGeometry args={[0.08, 0.2, 8]} /><meshStandardMaterial color="#22c55e" /></mesh>
          <mesh position={[0.14, 0.18, 0.34]}><sphereGeometry args={[0.11, 10, 10]} /><meshStandardMaterial color="#ffffff" /></mesh>
          <mesh position={[-0.14, 0.18, 0.34]}><sphereGeometry args={[0.11, 10, 10]} /><meshStandardMaterial color="#ffffff" /></mesh>
          <mesh position={[0.14, 0.19, 0.43]}><sphereGeometry args={[0.05, 8, 8]} /><meshStandardMaterial color="#0f172a" /></mesh>
          <mesh position={[-0.14, 0.19, 0.43]}><sphereGeometry args={[0.05, 8, 8]} /><meshStandardMaterial color="#0f172a" /></mesh>
          <mesh position={[0, -0.05, 0.36]}><boxGeometry args={[0.36, 0.14, 0.1]} /><meshStandardMaterial color="#7f1d1d" /></mesh>
          <mesh position={[0.08, -0.02, 0.4]}><boxGeometry args={[0.07, 0.07, 0.06]} /><meshStandardMaterial color="#ffffff" /></mesh>
          <mesh position={[-0.08, -0.02, 0.4]}><boxGeometry args={[0.07, 0.07, 0.06]} /><meshStandardMaterial color="#ffffff" /></mesh>
        </group>
      )}

      {charId === 'tom' && (
        <group>
          <group ref={legL} position={[-0.1, -0.32, 0]}><mesh position={[0, -0.1, 0]}><cylinderGeometry args={[0.06, 0.055, 0.2, 8]} /><meshStandardMaterial color="#94a3b8" /></mesh><mesh position={[0, -0.2, 0.04]}><boxGeometry args={[0.11, 0.06, 0.16]} /><meshStandardMaterial color="#f8fafc" /></mesh></group>
          <group ref={legR} position={[0.1, -0.32, 0]}><mesh position={[0, -0.1, 0]}><cylinderGeometry args={[0.06, 0.055, 0.2, 8]} /><meshStandardMaterial color="#94a3b8" /></mesh><mesh position={[0, -0.2, 0.04]}><boxGeometry args={[0.11, 0.06, 0.16]} /><meshStandardMaterial color="#f8fafc" /></mesh></group>
          <mesh position={[0, -0.08, 0]} castShadow><cylinderGeometry args={[0.22, 0.26, 0.48, 12]} /><meshStandardMaterial color="#94a3b8" /></mesh>
          <mesh position={[0, -0.08, 0.14]}><boxGeometry args={[0.24, 0.36, 0.14]} /><meshStandardMaterial color="#f8fafc" /></mesh>
          <mesh position={[0, -0.22, -0.28]} rotation={[-0.7, 0, 0]}><coneGeometry args={[0.045, 0.44, 6]} /><meshStandardMaterial color="#64748b" /></mesh>
          <mesh position={[0, 0.34, 0.02]} castShadow><sphereGeometry args={[0.24, 14, 14]} /><meshStandardMaterial color="#94a3b8" /></mesh>
          <mesh position={[0.16, 0.56, 0]}><coneGeometry args={[0.09, 0.22, 4]} /><meshStandardMaterial color="#64748b" /></mesh>
          <mesh position={[-0.16, 0.56, 0]}><coneGeometry args={[0.09, 0.22, 4]} /><meshStandardMaterial color="#64748b" /></mesh>
          <mesh position={[0.15, 0.54, 0.03]}><coneGeometry args={[0.05, 0.14, 4]} /><meshStandardMaterial color="#fda4af" /></mesh>
          <mesh position={[-0.15, 0.54, 0.03]}><coneGeometry args={[0.05, 0.14, 4]} /><meshStandardMaterial color="#fda4af" /></mesh>
          <mesh position={[0.09, 0.38, 0.22]}><sphereGeometry args={[0.052, 8, 8]} /><meshStandardMaterial color="#22c55e" /></mesh>
          <mesh position={[-0.09, 0.38, 0.22]}><sphereGeometry args={[0.052, 8, 8]} /><meshStandardMaterial color="#22c55e" /></mesh>
          <mesh position={[0.09, 0.38, 0.265]}><sphereGeometry args={[0.022, 6, 6]} /><meshBasicMaterial color="#0f172a" /></mesh>
          <mesh position={[-0.09, 0.38, 0.265]}><sphereGeometry args={[0.022, 6, 6]} /><meshBasicMaterial color="#0f172a" /></mesh>
          <mesh position={[0, 0.27, 0.22]}><boxGeometry args={[0.18, 0.1, 0.08]} /><meshStandardMaterial color="#f8fafc" /></mesh>
          <mesh position={[0, 0.31, 0.27]}><sphereGeometry args={[0.032, 8, 8]} /><meshStandardMaterial color="#f472b6" /></mesh>
          <mesh position={[0.14, 0.28, 0.24]} rotation={[0, 0, 0.12]}><boxGeometry args={[0.12, 0.012, 0.012]} /><meshBasicMaterial color="#18181b" /></mesh>
          <mesh position={[-0.14, 0.28, 0.24]} rotation={[0, 0, -0.12]}><boxGeometry args={[0.12, 0.012, 0.012]} /><meshBasicMaterial color="#18181b" /></mesh>
          <group ref={animA} position={[0.26, 0.02, 0]}><mesh position={[0, -0.14, 0.06]}><boxGeometry args={[0.12, 0.28, 0.14]} /><meshStandardMaterial color="#94a3b8" /></mesh><mesh position={[0, -0.28, 0.08]}><sphereGeometry args={[0.065, 8, 8]} /><meshStandardMaterial color="#f8fafc" /></mesh></group>
          <group ref={animB} position={[-0.26, 0.02, 0]}><mesh position={[0, -0.14, 0.06]}><boxGeometry args={[0.12, 0.28, 0.14]} /><meshStandardMaterial color="#94a3b8" /></mesh><mesh position={[0, -0.28, 0.08]}><sphereGeometry args={[0.065, 8, 8]} /><meshStandardMaterial color="#f8fafc" /></mesh></group>
        </group>
      )}

      {charId === 'ben' && (
        <group>
          <group ref={legL} position={[-0.1, -0.32, 0]}><mesh position={[0, -0.1, 0]}><cylinderGeometry args={[0.065, 0.06, 0.2, 8]} /><meshStandardMaterial color="#b45309" /></mesh><mesh position={[0, -0.2, 0.04]}><boxGeometry args={[0.12, 0.06, 0.16]} /><meshStandardMaterial color="#78350f" /></mesh></group>
          <group ref={legR} position={[0.1, -0.32, 0]}><mesh position={[0, -0.1, 0]}><cylinderGeometry args={[0.065, 0.06, 0.2, 8]} /><meshStandardMaterial color="#b45309" /></mesh><mesh position={[0, -0.2, 0.04]}><boxGeometry args={[0.12, 0.06, 0.16]} /><meshStandardMaterial color="#78350f" /></mesh></group>
          <mesh position={[0, -0.08, 0]} castShadow><cylinderGeometry args={[0.25, 0.28, 0.48, 12]} /><meshStandardMaterial color="#b45309" /></mesh>
          <mesh position={[0, -0.06, -0.03]}><cylinderGeometry args={[0.265, 0.3, 0.46, 12]} /><meshStandardMaterial color="#f8fafc" /></mesh>
          <mesh position={[0, 0.14, 0.2]}><boxGeometry args={[0.1, 0.05, 0.04]} /><meshStandardMaterial color="#dc2626" /></mesh>
          <mesh position={[0, 0.34, 0.02]} castShadow><sphereGeometry args={[0.23, 14, 14]} /><meshStandardMaterial color="#b45309" /></mesh>
          <mesh position={[0, 0.28, 0.22]}><boxGeometry args={[0.22, 0.14, 0.18]} /><meshStandardMaterial color="#fde68a" /></mesh>
          <mesh position={[0, 0.33, 0.31]}><sphereGeometry args={[0.05, 8, 8]} /><meshStandardMaterial color="#18181b" /></mesh>
          <mesh position={[-0.085, 0.4, 0.225]}><sphereGeometry args={[0.036, 8, 8]} /><meshBasicMaterial color="#ffffff" /></mesh>
          <mesh position={[0.085, 0.4, 0.225]}><sphereGeometry args={[0.036, 8, 8]} /><meshBasicMaterial color="#ffffff" /></mesh>
          <mesh position={[-0.082, 0.4, 0.252]}><sphereGeometry args={[0.02, 8, 8]} /><meshBasicMaterial color="#0f172a" /></mesh>
          <mesh position={[0.082, 0.4, 0.252]}><sphereGeometry args={[0.02, 8, 8]} /><meshBasicMaterial color="#0f172a" /></mesh>
          <mesh position={[-0.085, 0.4, 0.24]}><torusGeometry args={[0.052, 0.008, 6, 14]} /><meshStandardMaterial color="#e2e8f0" metalness={0.6} /></mesh>
          <mesh position={[0.085, 0.4, 0.24]}><torusGeometry args={[0.052, 0.008, 6, 14]} /><meshStandardMaterial color="#e2e8f0" metalness={0.6} /></mesh>
          <mesh position={[0, 0.4, 0.24]}><boxGeometry args={[0.06, 0.01, 0.01]} /><meshStandardMaterial color="#e2e8f0" /></mesh>
          <mesh position={[0.18, 0.42, 0]}><boxGeometry args={[0.1, 0.24, 0.14]} /><meshStandardMaterial color="#78350f" /></mesh>
          <mesh position={[-0.18, 0.42, 0]}><boxGeometry args={[0.1, 0.24, 0.14]} /><meshStandardMaterial color="#78350f" /></mesh>
          <group ref={animA} position={[0.28, 0.02, 0]}>
            <mesh position={[0, -0.1, 0.14]}><cylinderGeometry args={[0.06, 0.07, 0.24, 10]} /><meshStandardMaterial color="#22c55e" emissive="#22c55e" emissiveIntensity={0.6} /></mesh>
          </group>
          <group ref={animB} position={[-0.28, 0.02, 0]}><mesh position={[0, -0.12, 0.06]}><boxGeometry args={[0.13, 0.28, 0.13]} /><meshStandardMaterial color="#f8fafc" /></mesh></group>
        </group>
      )}

      {charId === 'crossy' && (
        <group>
          <mesh position={[0, -0.05, -0.04]} castShadow><boxGeometry args={[0.46, 0.42, 0.54]} /><meshStandardMaterial color="#f8fafc" /></mesh>
          <mesh position={[0.26, -0.04, -0.04]}><boxGeometry args={[0.08, 0.24, 0.34]} /><meshStandardMaterial color="#e2e8f0" /></mesh>
          <mesh position={[-0.26, -0.04, -0.04]}><boxGeometry args={[0.08, 0.24, 0.34]} /><meshStandardMaterial color="#e2e8f0" /></mesh>
          <mesh position={[0, 0.06, -0.34]}><boxGeometry args={[0.14, 0.14, 0.12]} /><meshStandardMaterial color="#f1f5f9" /></mesh>
          <mesh position={[0, 0.3, 0.12]} castShadow><boxGeometry args={[0.36, 0.34, 0.34]} /><meshStandardMaterial color="#ffffff" /></mesh>
          <mesh position={[-0.15, 0.33, 0.24]}><boxGeometry args={[0.07, 0.07, 0.06]} /><meshBasicMaterial color="#111827" /></mesh>
          <mesh position={[0.15, 0.33, 0.24]}><boxGeometry args={[0.07, 0.07, 0.06]} /><meshBasicMaterial color="#111827" /></mesh>
          <mesh position={[0, 0.52, 0.12]}><boxGeometry args={[0.12, 0.12, 0.24]} /><meshStandardMaterial color="#ef4444" /></mesh>
          <mesh position={[0, 0.28, 0.33]}><boxGeometry args={[0.18, 0.1, 0.14]} /><meshStandardMaterial color="#f97316" /></mesh>
          <mesh position={[0, 0.18, 0.29]}><boxGeometry args={[0.1, 0.12, 0.08]} /><meshStandardMaterial color="#ef4444" /></mesh>
          <group ref={animA} position={[0.14, -0.34, 0]}><mesh><boxGeometry args={[0.1, 0.22, 0.18]} /><meshStandardMaterial color="#f97316" /></mesh></group>
          <group ref={animB} position={[-0.14, -0.34, 0]}><mesh><boxGeometry args={[0.1, 0.22, 0.18]} /><meshStandardMaterial color="#f97316" /></mesh></group>
        </group>
      )}

      {charId === 'red' && (
        <group ref={animA}>
          <mesh position={[0, 0.02, 0]} castShadow><sphereGeometry args={[0.42, 16, 16]} /><meshStandardMaterial color="#dc2626" /></mesh>
          <mesh position={[0, -0.16, 0.22]}><sphereGeometry args={[0.26, 12, 12]} /><meshStandardMaterial color="#fef3c7" /></mesh>
          <mesh position={[0, 0.46, -0.04]} rotation={[-0.4, 0, 0]}><boxGeometry args={[0.12, 0.22, 0.18]} /><meshStandardMaterial color="#b91c1c" /></mesh>
          <mesh position={[0, 0.04, -0.44]} rotation={[-0.2, 0, 0]}><boxGeometry args={[0.14, 0.18, 0.16]} /><meshStandardMaterial color="#0f172a" /></mesh>
          <mesh position={[-0.1, 0.1, 0.37]}><sphereGeometry args={[0.075, 10, 10]} /><meshBasicMaterial color="#ffffff" /></mesh>
          <mesh position={[0.1, 0.1, 0.37]}><sphereGeometry args={[0.075, 10, 10]} /><meshBasicMaterial color="#ffffff" /></mesh>
          <mesh position={[-0.08, 0.1, 0.435]}><sphereGeometry args={[0.032, 8, 8]} /><meshBasicMaterial color="#0f172a" /></mesh>
          <mesh position={[0.08, 0.1, 0.435]}><sphereGeometry args={[0.032, 8, 8]} /><meshBasicMaterial color="#0f172a" /></mesh>
          <mesh position={[0, 0.02, 0.44]} rotation={[Math.PI / 2, 0, 0]}><coneGeometry args={[0.12, 0.24, 4]} /><meshStandardMaterial color="#facc15" /></mesh>
          <mesh position={[0.12, 0.2, 0.36]} rotation={[0, 0, 0.35]}><boxGeometry args={[0.18, 0.06, 0.06]} /><meshStandardMaterial color="#0f172a" /></mesh>
          <mesh position={[-0.12, 0.2, 0.36]} rotation={[0, 0, -0.35]}><boxGeometry args={[0.18, 0.06, 0.06]} /><meshStandardMaterial color="#0f172a" /></mesh>
        </group>
      )}

      {charId === 'steve' && (
        <group>
          {/* Steve 方塊頭（五官＋鬍子）＋ 青藍襯衫 ＋ 深藍分離式可動雙腿 ＋ 武器 */}
          <mesh position={[0, 0.36, 0]} castShadow><boxGeometry args={[0.36, 0.36, 0.36]} /><meshStandardMaterial color="#d97706" /></mesh>
          <mesh position={[0, 0.47, 0]}><boxGeometry args={[0.37, 0.14, 0.37]} /><meshStandardMaterial color="#451a03" /></mesh>
          <mesh position={[-0.08, 0.38, 0.185]}><boxGeometry args={[0.08, 0.045, 0.02]} /><meshBasicMaterial color="#ffffff" /></mesh>
          <mesh position={[-0.06, 0.38, 0.19]}><boxGeometry args={[0.045, 0.045, 0.02]} /><meshBasicMaterial color="#3b82f6" /></mesh>
          <mesh position={[0.08, 0.38, 0.185]}><boxGeometry args={[0.08, 0.045, 0.02]} /><meshBasicMaterial color="#ffffff" /></mesh>
          <mesh position={[0.06, 0.38, 0.19]}><boxGeometry args={[0.045, 0.045, 0.02]} /><meshBasicMaterial color="#3b82f6" /></mesh>
          <mesh position={[0, 0.32, 0.185]}><boxGeometry args={[0.08, 0.04, 0.02]} /><meshStandardMaterial color="#92400e" /></mesh>
          <mesh position={[0, 0.24, 0.185]}><boxGeometry args={[0.14, 0.06, 0.02]} /><meshStandardMaterial color="#451a03" /></mesh>
          <mesh position={[0, -0.02, 0]} castShadow><boxGeometry args={[0.38, 0.42, 0.24]} /><meshStandardMaterial color="#06b6d4" /></mesh>
          <group ref={legR} position={[0.095, -0.22, 0]}>
            <mesh position={[0, -0.1, 0]} castShadow><boxGeometry args={[0.16, 0.24, 0.22]} /><meshStandardMaterial color="#312e81" /></mesh>
            <mesh position={[0, -0.23, 0.02]}><boxGeometry args={[0.165, 0.06, 0.24]} /><meshStandardMaterial color="#1e293b" /></mesh>
          </group>
          <group ref={legL} position={[-0.095, -0.22, 0]}>
            <mesh position={[0, -0.1, 0]} castShadow><boxGeometry args={[0.16, 0.24, 0.22]} /><meshStandardMaterial color="#312e81" /></mesh>
            <mesh position={[0, -0.23, 0.02]}><boxGeometry args={[0.165, 0.06, 0.24]} /><meshStandardMaterial color="#1e293b" /></mesh>
          </group>
          <group ref={animA} position={[0.27, 0.1, 0]}>
            <mesh position={[0, -0.14, 0.04]}><boxGeometry args={[0.14, 0.34, 0.14]} /><meshStandardMaterial color="#d97706" /></mesh>
            <group ref={steveSword}>
              <mesh ref={steveBlade} position={[0, -0.14, 0.34]} rotation={[0.8, 0, 0]}><boxGeometry args={[0.06, 0.56, 0.12]} /><meshStandardMaterial color="#d97706" emissive="#d97706" emissiveIntensity={0.35} /></mesh>
              <mesh position={[0, -0.26, 0.12]} rotation={[0.8, 0, 0]}><boxGeometry args={[0.07, 0.1, 0.2]} /><meshStandardMaterial color="#78350f" /></mesh>
            </group>
            <group ref={stevePick} visible={false}>
              {/* 鎬子：木柄＋橫向鎬頭 */}
              <mesh position={[0, -0.22, 0.24]} rotation={[0.8, 0, 0]}><boxGeometry args={[0.05, 0.5, 0.05]} /><meshStandardMaterial color="#92400e" /></mesh>
              <mesh position={[0, -0.06, 0.42]} rotation={[0.8, 0, 0]}><boxGeometry args={[0.07, 0.07, 0.44]} /><meshStandardMaterial color="#94a3b8" metalness={0.4} /></mesh>
            </group>
          </group>
          <group ref={animB} position={[-0.27, 0.1, 0]}><mesh position={[0, -0.14, 0]}><boxGeometry args={[0.14, 0.34, 0.14]} /><meshStandardMaterial color="#d97706" /></mesh></group>
        </group>
      )}

      {charId === 'arisa' && (
        <group>
          {/* 亞里莎（Shadowverse 精靈弓手）：金髮雙馬尾＋精靈尖耳＋分開可動長靴＋立體翠綠動漫雙眼＋發光長弓 */}
          <group ref={legL} position={[-0.08, -0.24, 0]}>
            <mesh position={[0, -0.08, 0]} castShadow><cylinderGeometry args={[0.055, 0.05, 0.18, 8]} /><meshStandardMaterial color="#fde8d7" /></mesh>
            <mesh position={[0, -0.18, 0.02]}><boxGeometry args={[0.11, 0.12, 0.17]} /><meshStandardMaterial color="#047857" /></mesh>
          </group>
          <group ref={legR} position={[0.08, -0.24, 0]}>
            <mesh position={[0, -0.08, 0]} castShadow><cylinderGeometry args={[0.055, 0.05, 0.18, 8]} /><meshStandardMaterial color="#fde8d7" /></mesh>
            <mesh position={[0, -0.18, 0.02]}><boxGeometry args={[0.11, 0.12, 0.17]} /><meshStandardMaterial color="#047857" /></mesh>
          </group>
          <mesh position={[0, -0.12, 0]} castShadow><cylinderGeometry args={[0.17, 0.3, 0.26, 14]} /><meshStandardMaterial color="#10b981" /></mesh>
          <mesh position={[0, -0.24, 0]}><cylinderGeometry args={[0.305, 0.31, 0.04, 14]} /><meshStandardMaterial color="#f8fafc" /></mesh>
          <mesh position={[0, 0.0, 0]}><cylinderGeometry args={[0.18, 0.18, 0.05, 12]} /><meshStandardMaterial color="#92400e" /></mesh>
          <mesh position={[0, 0.14, 0]} castShadow><boxGeometry args={[0.22, 0.26, 0.3]} /><meshStandardMaterial color="#f8fafc" /></mesh>
          <mesh position={[0, 0.2, 0]}><boxGeometry args={[0.23, 0.07, 0.31]} /><meshStandardMaterial color="#34d399" /></mesh>
          <mesh position={[0, 0.42, 0.02]} castShadow><sphereGeometry args={[0.2, 16, 14]} /><meshStandardMaterial color="#fde8d7" /></mesh>
          {[-0.07, 0.07].map((ex, idx) => (
            <group key={idx} position={[ex, 0.425, 0]}>
              <mesh position={[0, 0, 0.195]}><sphereGeometry args={[0.04, 8, 8]} /><meshBasicMaterial color="#ffffff" /></mesh>
              <mesh position={[0, 0, 0.208]}><sphereGeometry args={[0.028, 8, 8]} /><meshStandardMaterial color="#059669" emissive="#10b981" emissiveIntensity={0.5} /></mesh>
              <mesh position={[0, -0.002, 0.216]}><sphereGeometry args={[0.015, 6, 6]} /><meshBasicMaterial color="#111827" /></mesh>
              <mesh position={[-0.01, 0.01, 0.22]}><sphereGeometry args={[0.008, 6, 6]} /><meshBasicMaterial color="#ffffff" /></mesh>
              <mesh position={[0, 0.055, 0.204]}><boxGeometry args={[0.055, 0.014, 0.015]} /><meshBasicMaterial color="#a16207" /></mesh>
            </group>
          ))}
          <mesh position={[0, 0.47, -0.04]}><sphereGeometry args={[0.225, 14, 12]} /><meshStandardMaterial color="#facc15" /></mesh>
          <mesh position={[0, 0.54, 0.12]} rotation={[0.3, 0, 0]}><boxGeometry args={[0.34, 0.08, 0.12]} /><meshStandardMaterial color="#facc15" /></mesh>
          <mesh position={[-0.17, 0.34, 0.08]}><boxGeometry args={[0.06, 0.18, 0.07]} /><meshStandardMaterial color="#facc15" /></mesh>
          <mesh position={[0.17, 0.34, 0.08]}><boxGeometry args={[0.06, 0.18, 0.07]} /><meshStandardMaterial color="#facc15" /></mesh>
          <mesh position={[0.2, 0.28, -0.14]} rotation={[0.3, 0, -0.25]}><coneGeometry args={[0.07, 0.5, 8]} /><meshStandardMaterial color="#facc15" /></mesh>
          <mesh position={[-0.2, 0.28, -0.14]} rotation={[0.3, 0, 0.25]}><coneGeometry args={[0.07, 0.5, 8]} /><meshStandardMaterial color="#facc15" /></mesh>
          <mesh position={[0.17, 0.5, -0.1]}><sphereGeometry args={[0.05, 8, 8]} /><meshStandardMaterial color="#10b981" /></mesh>
          <mesh position={[-0.17, 0.5, -0.1]}><sphereGeometry args={[0.05, 8, 8]} /><meshStandardMaterial color="#10b981" /></mesh>
          <mesh position={[0.24, 0.47, 0.02]} rotation={[0, 0, -1.1]}><coneGeometry args={[0.045, 0.24, 5]} /><meshStandardMaterial color="#fde8d7" /></mesh>
          <mesh position={[-0.24, 0.47, 0.02]} rotation={[0, 0, 1.1]}><coneGeometry args={[0.045, 0.24, 5]} /><meshStandardMaterial color="#fde8d7" /></mesh>
          <mesh position={[0, 0.12, -0.2]} rotation={[0.35, 0, 0]}><cylinderGeometry args={[0.06, 0.05, 0.4, 8]} /><meshStandardMaterial color="#92400e" /></mesh>
          <group ref={animA} position={[0.2, 0.18, 0.05]}>
            <mesh position={[0, -0.1, 0.08]}><boxGeometry args={[0.07, 0.24, 0.07]} /><meshStandardMaterial color="#fde8d7" /></mesh>
            <mesh position={[0, -0.2, 0.12]} rotation={[0, -Math.PI / 2, -Math.PI / 2]}><torusGeometry args={[0.34, 0.025, 8, 20, Math.PI]} /><meshStandardMaterial color="#6ee7b7" emissive="#10b981" emissiveIntensity={0.9} /></mesh>
            <mesh position={[0, -0.2, 0.12]}><boxGeometry args={[0.01, 0.68, 0.01]} /><meshStandardMaterial color="#ecfdf5" /></mesh>
          </group>
          <group ref={animB} position={[-0.2, 0.18, 0.05]}><mesh position={[0, -0.1, 0.04]}><boxGeometry args={[0.07, 0.24, 0.07]} /><meshStandardMaterial color="#fde8d7" /></mesh></group>
        </group>
      )}

      {charId === 'creeper' && (
        <group>
          {/* Minecraft 苦力怕：四足綠色方塊怪＋黑色苦力怕臉 */}
          <mesh position={[0, 0.04, 0]} castShadow><boxGeometry args={[0.36, 0.48, 0.24]} /><meshStandardMaterial color="#22c55e" /></mesh>
          <mesh position={[0, 0.46, 0]} castShadow><boxGeometry args={[0.38, 0.38, 0.38]} /><meshStandardMaterial color="#22c55e" /></mesh>
          <mesh position={[-0.09, 0.5, 0.2]}><boxGeometry args={[0.08, 0.08, 0.02]} /><meshStandardMaterial color="#09090b" /></mesh>
          <mesh position={[0.09, 0.5, 0.2]}><boxGeometry args={[0.08, 0.08, 0.02]} /><meshStandardMaterial color="#09090b" /></mesh>
          <mesh position={[0, 0.39, 0.2]}><boxGeometry args={[0.16, 0.1, 0.02]} /><meshStandardMaterial color="#09090b" /></mesh>
          <mesh position={[-0.12, -0.26, 0.14]}><boxGeometry args={[0.14, 0.2, 0.14]} /><meshStandardMaterial color="#16a34a" /></mesh>
          <mesh position={[0.12, -0.26, 0.14]}><boxGeometry args={[0.14, 0.2, 0.14]} /><meshStandardMaterial color="#16a34a" /></mesh>
          <mesh position={[-0.12, -0.26, -0.14]}><boxGeometry args={[0.14, 0.2, 0.14]} /><meshStandardMaterial color="#16a34a" /></mesh>
          <mesh position={[0.12, -0.26, -0.14]}><boxGeometry args={[0.14, 0.2, 0.14]} /><meshStandardMaterial color="#16a34a" /></mesh>
        </group>
      )}

      {charId === 'blinky' && (
        <group>
          {/* Pac-Man Blinky 紅幽靈：圓頂＋波浪裙擺＋大白藍眼 */}
          <mesh position={[0, 0.18, 0]} castShadow><sphereGeometry args={[0.34, 14, 12]} /><meshStandardMaterial color="#ef4444" emissive="#dc2626" emissiveIntensity={0.25} /></mesh>
          <mesh position={[0, -0.04, 0]} castShadow><cylinderGeometry args={[0.34, 0.36, 0.38, 14]} /><meshStandardMaterial color="#ef4444" emissive="#dc2626" emissiveIntensity={0.25} /></mesh>
          <mesh position={[-0.12, 0.22, 0.28]}><sphereGeometry args={[0.095, 10, 10]} /><meshStandardMaterial color="#ffffff" /></mesh>
          <mesh position={[0.12, 0.22, 0.28]}><sphereGeometry args={[0.095, 10, 10]} /><meshStandardMaterial color="#ffffff" /></mesh>
          <mesh position={[-0.11, 0.22, 0.36]}><sphereGeometry args={[0.045, 8, 8]} /><meshStandardMaterial color="#2563eb" /></mesh>
          <mesh position={[0.13, 0.22, 0.36]}><sphereGeometry args={[0.045, 8, 8]} /><meshStandardMaterial color="#2563eb" /></mesh>
        </group>
      )}

      {charId === 'vaus' && (
        <group>
          {/* Arkanoid Vaus 戰機：銀藍紅橫向膠囊戰機＋浮空能量球 */}
          <mesh position={[0, 0.05, 0]} castShadow><boxGeometry args={[0.82, 0.24, 0.28]} /><meshStandardMaterial color="#cbd5e1" metalness={0.5} roughness={0.3} /></mesh>
          <mesh position={[-0.4, 0.05, 0]}><boxGeometry args={[0.16, 0.26, 0.3]} /><meshStandardMaterial color="#ef4444" /></mesh>
          <mesh position={[0.4, 0.05, 0]}><boxGeometry args={[0.16, 0.26, 0.3]} /><meshStandardMaterial color="#ef4444" /></mesh>
          <mesh position={[0, 0.14, 0]}><boxGeometry args={[0.44, 0.14, 0.22]} /><meshStandardMaterial color="#38bdf8" emissive="#0ea5e9" emissiveIntensity={0.65} /></mesh>
          <group ref={animA} position={[0, 0.42, 0.12]}><mesh><sphereGeometry args={[0.12, 10, 10]} /><meshStandardMaterial color="#fde047" emissive="#facc15" emissiveIntensity={0.9} /></mesh></group>
        </group>
      )}

      {charId === 'luigi' && (
        <group>
          {/* 路易吉：藍吊帶褲＋綠襯衫＋大鼻八字鬍＋L 綠帽＋雙眼＋分開雙腿 */}
          <group ref={legR} position={[0.09, -0.22, 0]}>
            <mesh position={[0, -0.09, 0]}><cylinderGeometry args={[0.06, 0.055, 0.18, 8]} /><meshStandardMaterial color="#2563eb" /></mesh>
            <mesh position={[0, -0.2, 0.03]}><boxGeometry args={[0.11, 0.08, 0.17]} /><meshStandardMaterial color="#451a03" /></mesh>
          </group>
          <group ref={legL} position={[-0.09, -0.22, 0]}>
            <mesh position={[0, -0.09, 0]}><cylinderGeometry args={[0.06, 0.055, 0.18, 8]} /><meshStandardMaterial color="#2563eb" /></mesh>
            <mesh position={[0, -0.2, 0.03]}><boxGeometry args={[0.11, 0.08, 0.17]} /><meshStandardMaterial color="#451a03" /></mesh>
          </group>
          <mesh position={[0, -0.08, 0]} castShadow><cylinderGeometry args={[0.19, 0.24, 0.34, 12]} /><meshStandardMaterial color="#2563eb" /></mesh>
          <mesh position={[-0.08, 0.02, 0.18]}><sphereGeometry args={[0.032, 8, 8]} /><meshStandardMaterial color="#facc15" /></mesh>
          <mesh position={[0.08, 0.02, 0.18]}><sphereGeometry args={[0.032, 8, 8]} /><meshStandardMaterial color="#facc15" /></mesh>
          <mesh position={[0, 0.09, 0]}><boxGeometry args={[0.3, 0.18, 0.24]} /><meshStandardMaterial color="#16a34a" /></mesh>
          <mesh position={[0, 0.34, 0.02]} castShadow><sphereGeometry args={[0.2, 14, 14]} /><meshStandardMaterial color="#fde8d7" /></mesh>
          <mesh position={[-0.068, 0.36, 0.195]}><sphereGeometry args={[0.036, 8, 8]} /><meshBasicMaterial color="#ffffff" /></mesh>
          <mesh position={[0.068, 0.36, 0.195]}><sphereGeometry args={[0.036, 8, 8]} /><meshBasicMaterial color="#ffffff" /></mesh>
          <mesh position={[-0.065, 0.36, 0.22]}><sphereGeometry args={[0.02, 8, 8]} /><meshBasicMaterial color="#2563eb" /></mesh>
          <mesh position={[0.065, 0.36, 0.22]}><sphereGeometry args={[0.02, 8, 8]} /><meshBasicMaterial color="#2563eb" /></mesh>
          <mesh position={[0, 0.33, 0.23]}><sphereGeometry args={[0.05, 8, 8]} /><meshStandardMaterial color="#fb923c" /></mesh>
          <mesh position={[0, 0.28, 0.2]}><boxGeometry args={[0.18, 0.045, 0.06]} /><meshStandardMaterial color="#451a03" /></mesh>
          <mesh position={[0, 0.48, 0]}><sphereGeometry args={[0.21, 12, 10, 0, Math.PI * 2, 0, Math.PI / 2]} /><meshStandardMaterial color="#16a34a" /></mesh>
          <mesh position={[0, 0.51, 0.18]}><circleGeometry args={[0.055, 10]} /><meshBasicMaterial color="#ffffff" /></mesh>
          <mesh position={[0, 0.45, 0.2]}><boxGeometry args={[0.28, 0.05, 0.16]} /><meshStandardMaterial color="#15803d" /></mesh>
          <group ref={animA} position={[0.25, 0.06, 0]}>
            <mesh position={[0, -0.06, 0]}><boxGeometry args={[0.09, 0.16, 0.09]} /><meshStandardMaterial color="#16a34a" /></mesh>
            <mesh position={[0, -0.18, 0.04]}><sphereGeometry args={[0.08, 8, 8]} /><meshStandardMaterial color="#ffffff" /></mesh>
          </group>
          <group ref={animB} position={[-0.25, 0.06, 0]}>
            <mesh position={[0, -0.06, 0]}><boxGeometry args={[0.09, 0.16, 0.09]} /><meshStandardMaterial color="#16a34a" /></mesh>
            <mesh position={[0, -0.18, 0.04]}><sphereGeometry args={[0.08, 8, 8]} /><meshStandardMaterial color="#ffffff" /></mesh>
          </group>
        </group>
      )}

      {charId === 'sukuna' && (
        <group>
          {/* 兩面宿儺：白黑和服＋可動雙手＋粉紅刺髮＋臉部黑紋＋四隻紅眼＋木屐雙腿 */}
          <group ref={legR} position={[0.095, -0.22, 0]}>
            <mesh position={[0, -0.1, 0]}><cylinderGeometry args={[0.06, 0.052, 0.2, 8]} /><meshStandardMaterial color="#18181b" /></mesh>
            <mesh position={[0, -0.21, 0.02]}><boxGeometry args={[0.11, 0.07, 0.17]} /><meshStandardMaterial color="#78350f" /></mesh>
          </group>
          <group ref={legL} position={[-0.095, -0.22, 0]}>
            <mesh position={[0, -0.1, 0]}><cylinderGeometry args={[0.06, 0.052, 0.2, 8]} /><meshStandardMaterial color="#18181b" /></mesh>
            <mesh position={[0, -0.21, 0.02]}><boxGeometry args={[0.11, 0.07, 0.17]} /><meshStandardMaterial color="#78350f" /></mesh>
          </group>
          <mesh position={[0, -0.06, 0]} castShadow><cylinderGeometry args={[0.195, 0.28, 0.4, 12]} /><meshStandardMaterial color="#f8fafc" /></mesh>
          <mesh position={[0, 0.04, 0.14]}><boxGeometry args={[0.26, 0.3, 0.08]} /><meshStandardMaterial color="#18181b" /></mesh>
          <mesh position={[0, 0.35, 0.02]} castShadow><sphereGeometry args={[0.2, 14, 14]} /><meshStandardMaterial color="#fde8d7" /></mesh>
          <mesh position={[0, 0.41, -0.015]}><sphereGeometry args={[0.222, 12, 12]} /><meshStandardMaterial color="#fda4af" /></mesh>
          <mesh position={[0, 0.48, 0.13]} rotation={[0.35, 0, 0]}><boxGeometry args={[0.3, 0.07, 0.11]} /><meshStandardMaterial color="#fda4af" /></mesh>
          <mesh position={[-0.18, 0.35, 0.055]}><boxGeometry args={[0.045, 0.15, 0.055]} /><meshStandardMaterial color="#fda4af" /></mesh>
          <mesh position={[0.18, 0.35, 0.055]}><boxGeometry args={[0.045, 0.15, 0.055]} /><meshStandardMaterial color="#fda4af" /></mesh>
          <mesh position={[0, 0.59, 0.02]}><coneGeometry args={[0.11, 0.22, 5]} /><meshStandardMaterial color="#fda4af" /></mesh>
          <mesh position={[-0.13, 0.54, 0.04]} rotation={[0, 0, 0.45]}><coneGeometry args={[0.075, 0.18, 5]} /><meshStandardMaterial color="#fda4af" /></mesh>
          <mesh position={[0.13, 0.54, 0.04]} rotation={[0, 0, -0.45]}><coneGeometry args={[0.075, 0.18, 5]} /><meshStandardMaterial color="#fda4af" /></mesh>
          {/* 臉部與額頭詛咒黑紋＋立體四紅眼 */}
          <mesh position={[-0.07, 0.43, 0.195]}><boxGeometry args={[0.06, 0.016, 0.02]} /><meshBasicMaterial color="#18181b" /></mesh>
          <mesh position={[0.07, 0.43, 0.195]}><boxGeometry args={[0.06, 0.016, 0.02]} /><meshBasicMaterial color="#18181b" /></mesh>
          {[-0.07, 0.07].map((ex, idx) => (
            <group key={idx} position={[ex, 0.365, 0]}>
              <mesh position={[0, 0, 0.195]}><sphereGeometry args={[0.036, 8, 8]} /><meshBasicMaterial color="#ffffff" /></mesh>
              <mesh position={[0, 0, 0.208]}><sphereGeometry args={[0.024, 8, 8]} /><meshStandardMaterial color="#ef4444" emissive="#dc2626" emissiveIntensity={0.65} /></mesh>
              <mesh position={[0, 0, 0.215]}><sphereGeometry args={[0.012, 6, 6]} /><meshBasicMaterial color="#09090b" /></mesh>
            </group>
          ))}
          <mesh position={[-0.07, 0.305, 0.195]}><sphereGeometry args={[0.022, 8, 8]} /><meshStandardMaterial color="#ef4444" emissive="#dc2626" emissiveIntensity={0.5} /></mesh>
          <mesh position={[0.07, 0.305, 0.195]}><sphereGeometry args={[0.022, 8, 8]} /><meshStandardMaterial color="#ef4444" emissive="#dc2626" emissiveIntensity={0.5} /></mesh>
          <group ref={animA} position={[0.26, 0.06, 0]}>
            <mesh position={[0, -0.11, 0.05]}><boxGeometry args={[0.13, 0.28, 0.14]} /><meshStandardMaterial color="#f8fafc" /></mesh>
            <mesh position={[0, -0.26, 0.06]}><sphereGeometry args={[0.055, 8, 8]} /><meshStandardMaterial color="#fde8d7" /></mesh>
          </group>
          <group ref={animB} position={[-0.26, 0.06, 0]}>
            <mesh position={[0, -0.11, 0.05]}><boxGeometry args={[0.13, 0.28, 0.14]} /><meshStandardMaterial color="#f8fafc" /></mesh>
            <mesh position={[0, -0.26, 0.06]}><sphereGeometry args={[0.055, 8, 8]} /><meshStandardMaterial color="#fde8d7" /></mesh>
          </group>
        </group>
      )}

      {charId === 'ellen' && (
        <group>
          {/* 艾蓮・喬：黑白女僕裝＋蕾絲女僕頭飾＋紅眼＋雙刃巨型鯊魚剪＋左手＋大鯊魚尾＋長靴 */}
          <group ref={legR} position={[0.09, -0.22, 0]}>
            <mesh position={[0, -0.09, 0]}><cylinderGeometry args={[0.05, 0.045, 0.18, 8]} /><meshStandardMaterial color="#1e293b" /></mesh>
            <mesh position={[0, -0.2, 0.03]}><boxGeometry args={[0.1, 0.08, 0.15]} /><meshStandardMaterial color="#0f172a" /></mesh>
          </group>
          <group ref={legL} position={[-0.09, -0.22, 0]}>
            <mesh position={[0, -0.09, 0]}><cylinderGeometry args={[0.05, 0.045, 0.18, 8]} /><meshStandardMaterial color="#1e293b" /></mesh>
            <mesh position={[0, -0.2, 0.03]}><boxGeometry args={[0.1, 0.08, 0.15]} /><meshStandardMaterial color="#0f172a" /></mesh>
          </group>
          <mesh position={[0, -0.06, 0]} castShadow><cylinderGeometry args={[0.175, 0.31, 0.38, 12]} /><meshStandardMaterial color="#0f172a" /></mesh>
          <mesh position={[0, 0.06, 0.12]}><boxGeometry args={[0.22, 0.24, 0.08]} /><meshStandardMaterial color="#f8fafc" /></mesh>
          <mesh position={[0, 0.34, 0.02]} castShadow><sphereGeometry args={[0.19, 14, 14]} /><meshStandardMaterial color="#fde8d7" /></mesh>
          <mesh position={[0, 0.385, -0.02]}><sphereGeometry args={[0.212, 14, 12]} /><meshStandardMaterial color="#18181b" /></mesh>
          <mesh position={[0, 0.46, 0.12]} rotation={[0.38, 0, 0]}><boxGeometry args={[0.3, 0.07, 0.11]} /><meshStandardMaterial color="#18181b" /></mesh>
          <mesh position={[-0.175, 0.32, 0.055]}><boxGeometry args={[0.048, 0.16, 0.055]} /><meshStandardMaterial color="#18181b" /></mesh>
          <mesh position={[0.175, 0.32, 0.055]}><boxGeometry args={[0.048, 0.16, 0.055]} /><meshStandardMaterial color="#18181b" /></mesh>
          {/* 白色蕾絲女僕頭飾＋立體動漫紅眼與眉 */}
          <mesh position={[0, 0.56, 0.04]} rotation={[0.25, 0, 0]}><torusGeometry args={[0.17, 0.035, 6, 14, Math.PI]} /><meshStandardMaterial color="#f8fafc" /></mesh>
          {[-0.068, 0.068].map((ex, idx) => (
            <group key={idx} position={[ex, 0.345, 0]}>
              <mesh position={[0, 0, 0.188]}><sphereGeometry args={[0.04, 8, 8]} /><meshBasicMaterial color="#ffffff" /></mesh>
              <mesh position={[0, 0, 0.202]}><sphereGeometry args={[0.028, 8, 8]} /><meshStandardMaterial color="#ef4444" emissive="#dc2626" emissiveIntensity={0.45} /></mesh>
              <mesh position={[0, -0.002, 0.21]}><sphereGeometry args={[0.015, 6, 6]} /><meshBasicMaterial color="#111827" /></mesh>
              <mesh position={[-0.01, 0.01, 0.214]}><sphereGeometry args={[0.008, 6, 6]} /><meshBasicMaterial color="#ffffff" /></mesh>
              <mesh position={[0, 0.055, 0.194]}><boxGeometry args={[0.055, 0.014, 0.014]} /><meshBasicMaterial color="#18181b" /></mesh>
            </group>
          ))}
          {/* 大鯊魚尾 */}
          <mesh position={[0, -0.14, -0.3]} rotation={[0.5, 0, 0]}><coneGeometry args={[0.14, 0.48, 6]} /><meshStandardMaterial color="#1e293b" /></mesh>
          <mesh position={[0, -0.22, -0.52]} rotation={[1.2, 0, 0]}><boxGeometry args={[0.28, 0.06, 0.22]} /><meshStandardMaterial color="#ef4444" /></mesh>
          <group ref={animA} position={[0.25, 0.06, 0]}>
            <mesh position={[0, -0.1, 0.06]}><boxGeometry args={[0.1, 0.24, 0.1]} /><meshStandardMaterial color="#0f172a" /></mesh>
            {!hideProps && (
              <group position={[0, -0.22, 0.08]} rotation={[0.95, 0, 0]}>
                <mesh position={[0, 0.34, 0.05]} rotation={[0.22, 0, 0]}><boxGeometry args={[0.05, 0.68, 0.11]} /><meshStandardMaterial color="#cbd5e1" emissive="#ef4444" emissiveIntensity={0.45} /></mesh>
                <mesh position={[0, 0.34, -0.05]} rotation={[-0.22, 0, 0]}><boxGeometry args={[0.05, 0.68, 0.11]} /><meshStandardMaterial color="#94a3b8" emissive="#ef4444" emissiveIntensity={0.45} /></mesh>
                <mesh position={[0, 0, 0]}><torusGeometry args={[0.08, 0.02, 6, 12]} /><meshStandardMaterial color="#dc2626" /></mesh>
              </group>
            )}
          </group>
          <group ref={animB} position={[-0.25, 0.06, 0]}>
            <mesh position={[0, -0.1, 0.06]}><boxGeometry args={[0.1, 0.24, 0.1]} /><meshStandardMaterial color="#0f172a" /></mesh>
            <mesh position={[0, -0.23, 0.06]}><sphereGeometry args={[0.048, 8, 8]} /><meshStandardMaterial color="#fde8d7" /></mesh>
          </group>
        </group>
      )}

      {charId === 'acheron' && <AcheronForm id={id} />}
      {charId === 'teto' && <PearForm id={id} />}
      {charId === 'raiden' && <RaidenEyeRing id={id} />}
      {charId === 'firefly' && <FireflyModel id={id} hideProps={hideProps} animA={animA} animB={animB} />}

      {charId === 'diddy' && (
        <group>
          {/* Diddy Kong 狄狄剛：棕毛猴身＋紅星背心＋大嘴部＋紅鴨舌帽＋長猴尾＋可動雙腿 */}
          <group ref={legL} position={[-0.1, -0.32, 0]}>
            <mesh position={[0, -0.09, 0]}><cylinderGeometry args={[0.055, 0.05, 0.18, 8]} /><meshStandardMaterial color="#78350f" /></mesh>
            <mesh position={[0, -0.19, 0.04]}><boxGeometry args={[0.11, 0.06, 0.16]} /><meshStandardMaterial color="#fcd39d" /></mesh>
          </group>
          <group ref={legR} position={[0.1, -0.32, 0]}>
            <mesh position={[0, -0.09, 0]}><cylinderGeometry args={[0.055, 0.05, 0.18, 8]} /><meshStandardMaterial color="#78350f" /></mesh>
            <mesh position={[0, -0.19, 0.04]}><boxGeometry args={[0.11, 0.06, 0.16]} /><meshStandardMaterial color="#fcd39d" /></mesh>
          </group>
          <mesh position={[0, -0.14, 0]} castShadow><cylinderGeometry args={[0.19, 0.24, 0.44, 12]} /><meshStandardMaterial color="#dc2626" /></mesh>
          <mesh position={[0, -0.1, 0.16]}><boxGeometry args={[0.14, 0.14, 0.06]} /><meshStandardMaterial color="#facc15" /></mesh>
          <mesh position={[0, 0.28, 0]} castShadow><sphereGeometry args={[0.21, 14, 14]} /><meshStandardMaterial color="#78350f" /></mesh>
          {/* 淺膚色猴嘴吻＋大白眼＋雙耳 */}
          <mesh position={[0, 0.2, 0.16]}><sphereGeometry args={[0.14, 12, 10]} /><meshStandardMaterial color="#fcd39d" /></mesh>
          <mesh position={[-0.07, 0.31, 0.18]}><sphereGeometry args={[0.055, 10, 10]} /><meshStandardMaterial color="#ffffff" /></mesh>
          <mesh position={[0.07, 0.31, 0.18]}><sphereGeometry args={[0.055, 10, 10]} /><meshStandardMaterial color="#ffffff" /></mesh>
          <mesh position={[-0.06, 0.31, 0.23]}><sphereGeometry args={[0.025, 8, 8]} /><meshStandardMaterial color="#111827" /></mesh>
          <mesh position={[0.06, 0.31, 0.23]}><sphereGeometry args={[0.025, 8, 8]} /><meshStandardMaterial color="#111827" /></mesh>
          <mesh position={[-0.22, 0.28, 0]}><sphereGeometry args={[0.07, 8, 8]} /><meshStandardMaterial color="#fcd39d" /></mesh>
          <mesh position={[0.22, 0.28, 0]}><sphereGeometry args={[0.07, 8, 8]} /><meshStandardMaterial color="#fcd39d" /></mesh>
          {/* 紅色鴨舌帽 */}
          <mesh position={[0, 0.44, 0]}><sphereGeometry args={[0.21, 12, 10, 0, Math.PI * 2, 0, Math.PI / 2]} /><meshStandardMaterial color="#dc2626" /></mesh>
          <mesh position={[0, 0.42, 0.22]} rotation={[0.15, 0, 0]}><boxGeometry args={[0.3, 0.05, 0.22]} /><meshStandardMaterial color="#dc2626" /></mesh>
          {/* 長猴尾 */}
          <mesh position={[0, -0.15, -0.3]} rotation={[0.8, 0, 0]}><cylinderGeometry args={[0.035, 0.045, 0.48, 8]} /><meshStandardMaterial color="#78350f" /></mesh>
          <group ref={animA} position={[0.26, 0.02, 0.06]}><mesh position={[0, -0.12, 0]}><boxGeometry args={[0.1, 0.28, 0.1]} /><meshStandardMaterial color="#78350f" /></mesh></group>
          <group ref={animB} position={[-0.26, 0.02, 0.06]}><mesh position={[0, -0.12, 0]}><boxGeometry args={[0.1, 0.28, 0.1]} /><meshStandardMaterial color="#78350f" /></mesh></group>
        </group>
      )}

      {charId === 'bakugo' && (
        <group>
          {/* 爆豪勝己：黑戰衣橘 X ＋ 頭後橘邊尾翼 ＋ 淡金刺髮瀏海 ＋ 立體紅眼怒眉 ＋ 可動膝護雙腿 ＋ 巨大手榴彈護手 */}
          <group ref={legL} position={[-0.1, -0.34, 0]}>
            <mesh position={[0, -0.1, 0]}><cylinderGeometry args={[0.06, 0.055, 0.22, 8]} /><meshStandardMaterial color="#18181b" /></mesh>
            <mesh position={[0, -0.11, 0.04]}><boxGeometry args={[0.1, 0.06, 0.06]} /><meshStandardMaterial color="#ea580c" /></mesh>
            <mesh position={[0, -0.22, 0.03]}><boxGeometry args={[0.11, 0.075, 0.16]} /><meshStandardMaterial color="#09090b" /></mesh>
          </group>
          <group ref={legR} position={[0.1, -0.34, 0]}>
            <mesh position={[0, -0.1, 0]}><cylinderGeometry args={[0.06, 0.055, 0.22, 8]} /><meshStandardMaterial color="#18181b" /></mesh>
            <mesh position={[0, -0.11, 0.04]}><boxGeometry args={[0.1, 0.06, 0.06]} /><meshStandardMaterial color="#ea580c" /></mesh>
            <mesh position={[0, -0.22, 0.03]}><boxGeometry args={[0.11, 0.075, 0.16]} /><meshStandardMaterial color="#09090b" /></mesh>
          </group>
          <mesh position={[0, -0.16, 0]} castShadow><cylinderGeometry args={[0.19, 0.3, 0.54, 12]} /><meshStandardMaterial color="#18181b" /></mesh>
          <mesh position={[0, 0.06, 0.14]} rotation={[0, 0, 0.78]}><boxGeometry args={[0.3, 0.07, 0.08]} /><meshStandardMaterial color="#ea580c" /></mesh>
          <mesh position={[0, 0.06, 0.14]} rotation={[0, 0, -0.78]}><boxGeometry args={[0.3, 0.07, 0.08]} /><meshStandardMaterial color="#ea580c" /></mesh>
          <mesh position={[0, 0.24, 0.02]}><cylinderGeometry args={[0.2, 0.22, 0.12, 10]} /><meshStandardMaterial color="#18181b" /></mesh>
          {/* 頭與淡金刺刺頭瀏海＋立體紅眼怒眉 */}
          <mesh position={[0, 0.38, 0.02]} castShadow><sphereGeometry args={[0.19, 14, 14]} /><meshStandardMaterial color="#fde8d7" /></mesh>
          <mesh position={[0, 0.43, -0.015]}><sphereGeometry args={[0.215, 12, 12]} /><meshStandardMaterial color="#fef08a" /></mesh>
          <mesh position={[0, 0.495, 0.125]} rotation={[0.4, 0, 0]}><boxGeometry args={[0.3, 0.07, 0.11]} /><meshStandardMaterial color="#fef08a" /></mesh>
          <mesh position={[-0.175, 0.37, 0.055]}><boxGeometry args={[0.045, 0.14, 0.055]} /><meshStandardMaterial color="#fef08a" /></mesh>
          <mesh position={[0.175, 0.37, 0.055]}><boxGeometry args={[0.045, 0.14, 0.055]} /><meshStandardMaterial color="#fef08a" /></mesh>
          <mesh position={[0, 0.62, 0.02]}><coneGeometry args={[0.14, 0.24, 5]} /><meshStandardMaterial color="#fef08a" /></mesh>
          <mesh position={[-0.14, 0.54, 0.04]} rotation={[0, 0, 0.55]}><coneGeometry args={[0.1, 0.22, 5]} /><meshStandardMaterial color="#fef08a" /></mesh>
          <mesh position={[0.14, 0.54, 0.04]} rotation={[0, 0, -0.55]}><coneGeometry args={[0.1, 0.22, 5]} /><meshStandardMaterial color="#fef08a" /></mesh>
          {[-0.07, 0.07].map((ex, idx) => (
            <group key={idx} position={[ex, 0.385, 0]}>
              <mesh position={[0, 0, 0.188]}><sphereGeometry args={[0.038, 8, 8]} /><meshBasicMaterial color="#ffffff" /></mesh>
              <mesh position={[0, 0, 0.202]}><sphereGeometry args={[0.026, 8, 8]} /><meshStandardMaterial color="#ef4444" emissive="#dc2626" emissiveIntensity={0.65} /></mesh>
              <mesh position={[0, 0, 0.21]}><sphereGeometry args={[0.014, 6, 6]} /><meshBasicMaterial color="#111827" /></mesh>
              <mesh position={[0, 0.052, 0.194]} rotation={[0, 0, idx === 0 ? -0.22 : 0.22]}><boxGeometry args={[0.06, 0.015, 0.014]} /><meshBasicMaterial color="#b45309" /></mesh>
            </group>
          ))}
          {/* 頭後兩側橘邊黑尾翼 */}
          <mesh position={[-0.24, 0.36, -0.18]} rotation={[0, -0.3, 0.9]}><coneGeometry args={[0.09, 0.36, 4]} /><meshStandardMaterial color="#18181b" emissive="#f97316" emissiveIntensity={0.35} /></mesh>
          <mesh position={[0.24, 0.36, -0.18]} rotation={[0, 0.3, -0.9]}><coneGeometry args={[0.09, 0.36, 4]} /><meshStandardMaterial color="#18181b" emissive="#f97316" emissiveIntensity={0.35} /></mesh>
          {/* 雙手巨大綠色手榴彈護手＋銀環 */}
          <group ref={animA} position={[0.3, 0.02, 0.1]}>
            <mesh><cylinderGeometry args={[0.15, 0.13, 0.32, 10]} /><meshStandardMaterial color="#14532d" /></mesh>
            <mesh position={[0, 0.04, 0]}><torusGeometry args={[0.15, 0.028, 6, 12]} /><meshStandardMaterial color="#cbd5e1" /></mesh>
          </group>
          <group ref={animB} position={[-0.3, 0.02, 0.1]}>
            <mesh><cylinderGeometry args={[0.15, 0.13, 0.32, 10]} /><meshStandardMaterial color="#14532d" /></mesh>
            <mesh position={[0, 0.04, 0]}><torusGeometry args={[0.15, 0.028, 6, 12]} /><meshStandardMaterial color="#cbd5e1" /></mesh>
          </group>
        </group>
      )}

      {charId === 'samura' && (
        <group>
          {/* 座村清市：黑西裝＋敞開白襯衫＋捲黑髮＋雙眼刀疤＋窄版黑墨鏡＋下巴鬍渣＋黑刀飛宗 */}
          <mesh position={[0, -0.16, 0]} castShadow><cylinderGeometry args={[0.2, 0.3, 0.56, 12]} /><meshStandardMaterial color="#18181b" /></mesh>
          <mesh position={[0, -0.02, 0.16]}><boxGeometry args={[0.18, 0.34, 0.08]} /><meshStandardMaterial color="#f8fafc" /></mesh>
          <mesh position={[0, 0.34, 0.02]} castShadow><sphereGeometry args={[0.21, 14, 14]} /><meshStandardMaterial color="#f5d5be" /></mesh>
          {/* 立體前瀏海＋鬢角＋捲曲黑髮 */}
          <mesh position={[0, 0.41, -0.025]}><sphereGeometry args={[0.23, 14, 12]} /><meshStandardMaterial color="#09090b" /></mesh>
          <mesh position={[0, 0.47, 0.13]} rotation={[0.35, 0, 0]}><boxGeometry args={[0.32, 0.075, 0.12]} /><meshStandardMaterial color="#09090b" /></mesh>
          <mesh position={[-0.14, 0.46, 0.1]}><sphereGeometry args={[0.095, 8, 8]} /><meshStandardMaterial color="#09090b" /></mesh>
          <mesh position={[0.14, 0.46, 0.1]}><sphereGeometry args={[0.095, 8, 8]} /><meshStandardMaterial color="#09090b" /></mesh>
          <mesh position={[-0.185, 0.33, 0.06]}><boxGeometry args={[0.05, 0.16, 0.06]} /><meshStandardMaterial color="#09090b" /></mesh>
          <mesh position={[0.185, 0.33, 0.06]}><boxGeometry args={[0.05, 0.16, 0.06]} /><meshStandardMaterial color="#09090b" /></mesh>
          {/* 縱向白色雙眼刀疤 */}
          <mesh position={[-0.08, 0.33, 0.215]}><boxGeometry args={[0.022, 0.2, 0.015]} /><meshBasicMaterial color="#ffffff" /></mesh>
          <mesh position={[0.08, 0.33, 0.215]}><boxGeometry args={[0.022, 0.2, 0.015]} /><meshBasicMaterial color="#ffffff" /></mesh>
          {/* 窄版黑色小墨鏡 */}
          <mesh position={[-0.08, 0.35, 0.23]}><boxGeometry args={[0.11, 0.055, 0.03]} /><meshStandardMaterial color="#09090b" metalness={0.8} roughness={0.15} /></mesh>
          <mesh position={[0.08, 0.35, 0.23]}><boxGeometry args={[0.11, 0.055, 0.03]} /><meshStandardMaterial color="#09090b" metalness={0.8} roughness={0.15} /></mesh>
          <mesh position={[0, 0.355, 0.23]}><boxGeometry args={[0.06, 0.018, 0.02]} /><meshStandardMaterial color="#52525b" /></mesh>
          {/* 下巴鬍渣 */}
          <mesh position={[0, 0.18, 0.18]}><boxGeometry args={[0.1, 0.03, 0.04]} /><meshStandardMaterial color="#27272a" /></mesh>
          {/* 右手持黑刃飛宗 */}
          <group ref={animA} position={[0.25, 0.06, 0]}>
            <mesh position={[0, -0.12, 0.06]}><boxGeometry args={[0.11, 0.28, 0.12]} /><meshStandardMaterial color="#18181b" /></mesh>
            {!hideProps && (
              <YokaiSword kind="飛宗" />
            )}
          </group>
          <group ref={animB} position={[-0.25, 0.06, 0]}>
            <mesh position={[0, -0.12, 0.04]}><boxGeometry args={[0.11, 0.28, 0.12]} /><meshStandardMaterial color="#18181b" /></mesh>
          </group>
          <group ref={legL} position={[-0.1, -0.34, 0]}>
            <mesh position={[0, -0.1, 0]}><cylinderGeometry args={[0.06, 0.055, 0.24, 8]} /><meshStandardMaterial color="#18181b" /></mesh>
            <mesh position={[0, -0.23, 0.03]}><boxGeometry args={[0.1, 0.07, 0.16]} /><meshStandardMaterial color="#09090b" /></mesh>
          </group>
          <group ref={legR} position={[0.1, -0.34, 0]}>
            <mesh position={[0, -0.1, 0]}><cylinderGeometry args={[0.06, 0.055, 0.24, 8]} /><meshStandardMaterial color="#18181b" /></mesh>
            <mesh position={[0, -0.23, 0.03]}><boxGeometry args={[0.1, 0.07, 0.16]} /><meshStandardMaterial color="#09090b" /></mesh>
          </group>
        </group>
      )}

      {charId === 'sojo' && (
        <group>
          {/* 雙城嚴一：黑大衣＋蓬鬆白毛領＋狂野凌亂黑髮＋重黑眼圈瘋狂大眼＋狂笑＋刳雲（金鍔銀刃） */}
          <mesh position={[0, -0.16, 0]} castShadow><cylinderGeometry args={[0.2, 0.32, 0.56, 12]} /><meshStandardMaterial color="#09090b" /></mesh>
          {/* 白毛大衣領 */}
          <mesh position={[0, 0.12, 0]}><torusGeometry args={[0.24, 0.095, 8, 16]} /><meshStandardMaterial color="#f8fafc" roughness={0.85} /></mesh>
          <mesh position={[0, 0.35, 0.02]} castShadow><sphereGeometry args={[0.2, 14, 14]} /><meshStandardMaterial color="#f3d8c7" /></mesh>
          {/* 凌亂狂野中長黑髮＋前額碎瀏海 */}
          <mesh position={[0, 0.41, -0.025]}><sphereGeometry args={[0.23, 14, 12]} /><meshStandardMaterial color="#09090b" /></mesh>
          <mesh position={[0, 0.48, 0.12]} rotation={[0.4, 0, 0]}><boxGeometry args={[0.3, 0.075, 0.11]} /><meshStandardMaterial color="#09090b" /></mesh>
          <mesh position={[-0.2, 0.32, -0.02]} rotation={[0, 0, 0.35]}><coneGeometry args={[0.09, 0.34, 6]} /><meshStandardMaterial color="#09090b" /></mesh>
          <mesh position={[0.2, 0.32, -0.02]} rotation={[0, 0, -0.35]}><coneGeometry args={[0.09, 0.34, 6]} /><meshStandardMaterial color="#09090b" /></mesh>
          <mesh position={[0, 0.52, 0.02]} rotation={[0.3, 0, 0]}><coneGeometry args={[0.12, 0.24, 6]} /><meshStandardMaterial color="#09090b" /></mesh>
          {/* 瞪大白眼＋極細瞳孔＋露齒狂笑 */}
          <mesh position={[-0.075, 0.36, 0.195]}><sphereGeometry args={[0.052, 10, 10]} /><meshBasicMaterial color="#ffffff" /></mesh>
          <mesh position={[0.075, 0.36, 0.195]}><sphereGeometry args={[0.052, 10, 10]} /><meshBasicMaterial color="#ffffff" /></mesh>
          <mesh position={[-0.075, 0.36, 0.24]}><sphereGeometry args={[0.02, 8, 8]} /><meshBasicMaterial color="#09090b" /></mesh>
          <mesh position={[0.075, 0.36, 0.24]}><sphereGeometry args={[0.02, 8, 8]} /><meshBasicMaterial color="#09090b" /></mesh>
          <mesh position={[0, 0.25, 0.195]}><boxGeometry args={[0.13, 0.045, 0.03]} /><meshBasicMaterial color="#ffffff" /></mesh>
          {/* 右手持妖刀刳雲（銀白電光刃＋金鍔） */}
          <group ref={animA} position={[0.25, 0.06, 0]}>
            <mesh position={[0, -0.12, 0.06]}><boxGeometry args={[0.11, 0.28, 0.12]} /><meshStandardMaterial color="#09090b" /></mesh>
            {!hideProps && (
              <YokaiSword kind="刳雲" />
            )}
          </group>
          <group ref={animB} position={[-0.25, 0.06, 0]}>
            <mesh position={[0, -0.12, 0.04]}><boxGeometry args={[0.11, 0.28, 0.12]} /><meshStandardMaterial color="#09090b" /></mesh>
          </group>
          <group ref={legL} position={[-0.1, -0.34, 0]}>
            <mesh position={[0, -0.1, 0]}><cylinderGeometry args={[0.06, 0.055, 0.24, 8]} /><meshStandardMaterial color="#09090b" /></mesh>
            <mesh position={[0, -0.23, 0.03]}><boxGeometry args={[0.1, 0.07, 0.16]} /><meshStandardMaterial color="#18181b" /></mesh>
          </group>
          <group ref={legR} position={[0.1, -0.34, 0]}>
            <mesh position={[0, -0.1, 0]}><cylinderGeometry args={[0.06, 0.055, 0.24, 8]} /><meshStandardMaterial color="#09090b" /></mesh>
            <mesh position={[0, -0.23, 0.03]}><boxGeometry args={[0.1, 0.07, 0.16]} /><meshStandardMaterial color="#18181b" /></mesh>
          </group>
        </group>
      )}

      {(charId === 'chess' || charId === 'xiangqi') && <ChessPieceModel id={id} kind={charId} />}
      {charId === 'mahjong' && <MahjongModel id={id} />}

      {charId === 'wheelchair' && (
        <group>
          {/* 輪椅人：紅衣坐在輪椅上——大後輪、小前輪、椅背、扶手、推把 */}
          {[-0.3, 0.3].map((x) => (
            <group key={x}>
              <mesh position={[x, -0.2, -0.05]} rotation={[0, Math.PI / 2, 0]}><torusGeometry args={[0.3, 0.035, 8, 24]} /><meshStandardMaterial color="#cbd5e1" metalness={0.7} roughness={0.3} /></mesh>
              <mesh position={[x, -0.2, -0.05]} rotation={[0, Math.PI / 2, 0]}><torusGeometry args={[0.24, 0.012, 6, 24]} /><meshStandardMaterial color="#94a3b8" metalness={0.6} /></mesh>
              <mesh position={[x, -0.2, -0.05]} rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[0.04, 0.04, 0.05, 10]} /><meshStandardMaterial color="#475569" /></mesh>
              <mesh position={[x * 0.9, -0.36, 0.32]} rotation={[0, Math.PI / 2, 0]}><torusGeometry args={[0.09, 0.025, 6, 14]} /><meshStandardMaterial color="#111827" /></mesh>
              <mesh position={[x * 0.9, 0.04, -0.05]}><boxGeometry args={[0.03, 0.03, 0.34]} /><meshStandardMaterial color="#334155" /></mesh>
            </group>
          ))}
          {/* 座墊＋椅背＋腳踏 */}
          <mesh position={[0, -0.12, 0.02]}><boxGeometry args={[0.46, 0.06, 0.4]} /><meshStandardMaterial color="#1f2937" /></mesh>
          <mesh position={[0, 0.1, -0.2]}><boxGeometry args={[0.46, 0.4, 0.05]} /><meshStandardMaterial color="#1f2937" /></mesh>
          <mesh position={[0, -0.42, 0.34]}><boxGeometry args={[0.34, 0.04, 0.16]} /><meshStandardMaterial color="#334155" /></mesh>
          {/* 人：身體、頭、腿、手 */}
          <mesh position={[0, 0.14, -0.04]} castShadow><boxGeometry args={[0.36, 0.42, 0.24]} /><meshStandardMaterial color="#dc2626" roughness={0.6} /></mesh>
          <mesh position={[0, 0.5, -0.02]}><sphereGeometry args={[0.2, 14, 12]} /><meshStandardMaterial color="#f5c58b" roughness={0.5} /></mesh>
          <mesh position={[0, 0.58, -0.05]}><sphereGeometry args={[0.2, 12, 10, 0, Math.PI * 2, 0, Math.PI / 2]} /><meshStandardMaterial color="#7c4a1e" /></mesh>
          <mesh position={[-0.07, 0.5, 0.17]}><sphereGeometry args={[0.03, 8, 8]} /><meshBasicMaterial color="#111827" /></mesh>
          <mesh position={[0.07, 0.5, 0.17]}><sphereGeometry args={[0.03, 8, 8]} /><meshBasicMaterial color="#111827" /></mesh>
          <mesh position={[-0.1, -0.16, 0.2]}><boxGeometry args={[0.13, 0.12, 0.42]} /><meshStandardMaterial color="#1e3a8a" /></mesh>
          <mesh position={[0.1, -0.16, 0.2]}><boxGeometry args={[0.13, 0.12, 0.42]} /><meshStandardMaterial color="#1e3a8a" /></mesh>
          <group ref={animA} position={[0.22, 0.2, 0]}><mesh position={[0, -0.1, 0.06]}><boxGeometry args={[0.09, 0.28, 0.09]} /><meshStandardMaterial color="#dc2626" /></mesh></group>
          <group ref={animB} position={[-0.22, 0.2, 0]}><mesh position={[0, -0.1, 0.06]}><boxGeometry args={[0.09, 0.28, 0.09]} /><meshStandardMaterial color="#dc2626" /></mesh></group>
        </group>
      )}
      {charId === 'segway' && (
        <group>
          {/* 賽格威人：西裝領帶＋黃色安全帽，站在雙輪平衡車上 */}
          {[-0.3, 0.3].map((x) => (
            <mesh key={x} position={[x, -0.24, 0]} rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[0.21, 0.21, 0.1, 20]} /><meshStandardMaterial color="#111827" roughness={0.7} /></mesh>
          ))}
          <mesh position={[0, -0.24, 0]} rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[0.03, 0.03, 0.62, 8]} /><meshStandardMaterial color="#94a3b8" metalness={0.6} /></mesh>
          <mesh position={[0, -0.12, 0]}><boxGeometry args={[0.56, 0.08, 0.36]} /><meshStandardMaterial color="#e5e7eb" roughness={0.4} /></mesh>
          {/* 把手柱＋橫把 */}
          <mesh position={[0, 0.1, 0.16]}><cylinderGeometry args={[0.03, 0.03, 0.5, 8]} /><meshStandardMaterial color="#cbd5e1" metalness={0.5} /></mesh>
          <mesh position={[0, 0.34, 0.16]} rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[0.025, 0.025, 0.4, 8]} /><meshStandardMaterial color="#111827" /></mesh>
          {/* 人 */}
          <mesh position={[-0.09, -0.02, -0.04]}><boxGeometry args={[0.12, 0.2, 0.14]} /><meshStandardMaterial color="#1e3a8a" /></mesh>
          <mesh position={[0.09, -0.02, -0.04]}><boxGeometry args={[0.12, 0.2, 0.14]} /><meshStandardMaterial color="#1e3a8a" /></mesh>
          <mesh position={[0, 0.2, -0.04]} castShadow><boxGeometry args={[0.34, 0.34, 0.2]} /><meshStandardMaterial color="#1e3a8a" roughness={0.6} /></mesh>
          <mesh position={[0, 0.22, 0.07]}><boxGeometry args={[0.07, 0.28, 0.02]} /><meshStandardMaterial color="#dc2626" /></mesh>
          <mesh position={[0, 0.5, -0.04]}><sphereGeometry args={[0.18, 14, 12]} /><meshStandardMaterial color="#f5c58b" roughness={0.5} /></mesh>
          <mesh position={[0, 0.58, -0.04]}><sphereGeometry args={[0.2, 14, 10, 0, Math.PI * 2, 0, Math.PI / 2]} /><meshStandardMaterial color="#facc15" roughness={0.4} /></mesh>
          <mesh position={[-0.06, 0.5, 0.13]}><sphereGeometry args={[0.028, 8, 8]} /><meshBasicMaterial color="#111827" /></mesh>
          <mesh position={[0.06, 0.5, 0.13]}><sphereGeometry args={[0.028, 8, 8]} /><meshBasicMaterial color="#111827" /></mesh>
          <group ref={animA} position={[0.2, 0.3, 0]}><mesh position={[0, -0.1, 0.1]} rotation={[0.9, 0, 0]}><boxGeometry args={[0.08, 0.3, 0.08]} /><meshStandardMaterial color="#1e3a8a" /></mesh></group>
          <group ref={animB} position={[-0.2, 0.3, 0]}><mesh position={[0, -0.1, 0.1]} rotation={[0.9, 0, 0]}><boxGeometry args={[0.08, 0.3, 0.08]} /><meshStandardMaterial color="#1e3a8a" /></mesh></group>
        </group>
      )}
      {charId === 'dad' && (
        <group>
          {/* 不負責任的老爸：綠衣大叔騎腳踏車，後座綁著小兒子 */}
          {[-0.42, 0.42].map((z) => (
            <group key={z}>
              <mesh position={[0, -0.22, z]} rotation={[0, Math.PI / 2, 0]}><torusGeometry args={[0.26, 0.03, 8, 24]} /><meshStandardMaterial color="#111827" /></mesh>
              <mesh position={[0, -0.22, z]} rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[0.03, 0.03, 0.06, 8]} /><meshStandardMaterial color="#94a3b8" /></mesh>
            </group>
          ))}
          <mesh position={[0, -0.04, 0]} rotation={[Math.PI / 2 - 0.15, 0, 0]}><cylinderGeometry args={[0.025, 0.025, 0.86, 8]} /><meshStandardMaterial color="#ef4444" metalness={0.4} /></mesh>
          <mesh position={[0, 0.1, 0.38]}><cylinderGeometry args={[0.022, 0.022, 0.34, 8]} /><meshStandardMaterial color="#ef4444" /></mesh>
          <mesh position={[0, 0.28, 0.38]} rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[0.022, 0.022, 0.36, 8]} /><meshStandardMaterial color="#111827" /></mesh>
          <mesh position={[0, 0.06, -0.12]}><boxGeometry args={[0.1, 0.04, 0.2]} /><meshStandardMaterial color="#111827" /></mesh>
          {/* 老爸 */}
          <mesh position={[0, 0.3, -0.04]} castShadow><boxGeometry args={[0.4, 0.44, 0.28]} /><meshStandardMaterial color="#16a34a" roughness={0.6} /></mesh>
          <mesh position={[0, 0.65, 0.0]}><sphereGeometry args={[0.2, 14, 12]} /><meshStandardMaterial color="#f5c58b" roughness={0.5} /></mesh>
          <mesh position={[0, 0.72, -0.03]}><sphereGeometry args={[0.2, 12, 10, 0, Math.PI * 2, 0, Math.PI / 2]} /><meshStandardMaterial color="#3f3f46" /></mesh>
          <mesh position={[0, 0.58, 0.17]}><boxGeometry args={[0.14, 0.03, 0.03]} /><meshStandardMaterial color="#3f3f46" /></mesh>
          <mesh position={[-0.07, 0.66, 0.18]}><sphereGeometry args={[0.028, 8, 8]} /><meshBasicMaterial color="#111827" /></mesh>
          <mesh position={[0.07, 0.66, 0.18]}><sphereGeometry args={[0.028, 8, 8]} /><meshBasicMaterial color="#111827" /></mesh>
          <mesh position={[-0.11, 0.0, 0.0]}><boxGeometry args={[0.13, 0.28, 0.14]} /><meshStandardMaterial color="#1e3a8a" /></mesh>
          <mesh position={[0.11, 0.0, 0.0]}><boxGeometry args={[0.13, 0.28, 0.14]} /><meshStandardMaterial color="#1e3a8a" /></mesh>
          <group ref={animA} position={[0.24, 0.45, 0]}><mesh position={[0, -0.1, 0.18]} rotation={[1.0, 0, 0]}><boxGeometry args={[0.09, 0.34, 0.09]} /><meshStandardMaterial color="#16a34a" /></mesh></group>
          <group ref={animB} position={[-0.24, 0.45, 0]}><mesh position={[0, -0.1, 0.18]} rotation={[1.0, 0, 0]}><boxGeometry args={[0.09, 0.34, 0.09]} /><meshStandardMaterial color="#16a34a" /></mesh></group>
          {/* 小兒子（後座） */}
          <mesh position={[0, 0.16, -0.4]}><boxGeometry args={[0.2, 0.22, 0.16]} /><meshStandardMaterial color="#facc15" /></mesh>
          <mesh position={[0, 0.36, -0.4]}><sphereGeometry args={[0.12, 12, 10]} /><meshStandardMaterial color="#f5c58b" /></mesh>
        </group>
      )}
      {charId === 'shopper' && (
        <group>
          {/* 高效購物者：紅衣店員推著裝滿商品的購物車 */}
          <mesh position={[0, -0.02, 0.3]}><boxGeometry args={[0.56, 0.34, 0.5]} /><meshStandardMaterial color="#cbd5e1" wireframe /></mesh>
          <mesh position={[0, -0.18, 0.3]}><boxGeometry args={[0.52, 0.03, 0.46]} /><meshStandardMaterial color="#94a3b8" metalness={0.5} /></mesh>
          {[[-0.14, 0.4, '#ef4444'], [0.12, 0.35, '#22c55e'], [0, 0.22, '#facc15']].map(([x, z, col], i) => (
            <mesh key={i} position={[x as number, 0.02 + (i === 2 ? 0.2 : 0), z as number]}><boxGeometry args={[0.2, 0.2, 0.2]} /><meshStandardMaterial color={col as string} /></mesh>
          ))}
          {[[-0.22, 0.12], [0.22, 0.12], [-0.22, 0.5], [0.22, 0.5]].map(([x, z], i) => (
            <mesh key={i} position={[x, -0.34, z]} rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[0.07, 0.07, 0.05, 12]} /><meshStandardMaterial color="#111827" /></mesh>
          ))}
          <mesh position={[0, 0.2, 0.02]} rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[0.025, 0.025, 0.54, 8]} /><meshStandardMaterial color="#111827" /></mesh>
          {/* 人 */}
          <mesh position={[0, 0.22, -0.2]} castShadow><boxGeometry args={[0.38, 0.44, 0.24]} /><meshStandardMaterial color="#ef4444" roughness={0.6} /></mesh>
          <mesh position={[0, 0.58, -0.18]}><sphereGeometry args={[0.2, 14, 12]} /><meshStandardMaterial color="#f5c58b" roughness={0.5} /></mesh>
          <mesh position={[0, 0.66, -0.2]}><sphereGeometry args={[0.2, 12, 10, 0, Math.PI * 2, 0, Math.PI / 2]} /><meshStandardMaterial color="#3f3f46" /></mesh>
          <mesh position={[-0.07, 0.59, -0.0]}><sphereGeometry args={[0.028, 8, 8]} /><meshBasicMaterial color="#111827" /></mesh>
          <mesh position={[0.07, 0.59, -0.0]}><sphereGeometry args={[0.028, 8, 8]} /><meshBasicMaterial color="#111827" /></mesh>
          <mesh position={[-0.1, -0.12, -0.2]}><boxGeometry args={[0.13, 0.34, 0.14]} /><meshStandardMaterial color="#1e3a8a" /></mesh>
          <mesh position={[0.1, -0.12, -0.2]}><boxGeometry args={[0.13, 0.34, 0.14]} /><meshStandardMaterial color="#1e3a8a" /></mesh>
          <group ref={animA} position={[0.22, 0.36, -0.2]}><mesh position={[0, -0.04, 0.2]} rotation={[1.35, 0, 0]}><boxGeometry args={[0.08, 0.34, 0.08]} /><meshStandardMaterial color="#ef4444" /></mesh></group>
          <group ref={animB} position={[-0.22, 0.36, -0.2]}><mesh position={[0, -0.04, 0.2]} rotation={[1.35, 0, 0]}><boxGeometry args={[0.08, 0.34, 0.08]} /><meshStandardMaterial color="#ef4444" /></mesh></group>
        </group>
      )}

      {charId === 'rayman' && (
        <group>
          {/* Rayman：沒有手腳——頭、身體、雙手、雙腳全部分離漂浮 */}
          <mesh position={[0, 0.12, 0]} castShadow><sphereGeometry args={[0.3, 16, 14]} /><meshStandardMaterial color="#f5c58b" roughness={0.5} /></mesh>
          {/* 大鼻子 */}
          <mesh position={[0, 0.06, 0.34]} scale={[1, 0.8, 1.2]}><sphereGeometry args={[0.17, 12, 12]} /><meshStandardMaterial color="#f5b66a" roughness={0.5} /></mesh>
          {/* 橘黃色翹髮（螺旋槳頭髮） */}
          {[-0.18, -0.06, 0.06, 0.18].map((x, i) => (
            <mesh key={i} position={[x, 0.46 + (i % 2) * 0.05, -0.02]} rotation={[0, 0, (x) * -1.4]}><coneGeometry args={[0.08, 0.28, 6]} /><meshStandardMaterial color="#f59e0b" /></mesh>
          ))}
          <mesh position={[0, 0.36, -0.04]}><sphereGeometry args={[0.24, 12, 10, 0, Math.PI * 2, 0, Math.PI / 2]} /><meshStandardMaterial color="#f59e0b" /></mesh>
          {/* 眼睛 */}
          <mesh position={[-0.1, 0.22, 0.26]}><sphereGeometry args={[0.08, 10, 10]} /><meshBasicMaterial color="#ffffff" /></mesh>
          <mesh position={[0.1, 0.22, 0.26]}><sphereGeometry args={[0.08, 10, 10]} /><meshBasicMaterial color="#ffffff" /></mesh>
          <mesh position={[-0.09, 0.22, 0.33]}><sphereGeometry args={[0.035, 8, 8]} /><meshBasicMaterial color="#1e3a8a" /></mesh>
          <mesh position={[0.11, 0.22, 0.33]}><sphereGeometry args={[0.035, 8, 8]} /><meshBasicMaterial color="#1e3a8a" /></mesh>
          {/* 紅色連帽領＋紫色披風身體 */}
          <mesh position={[0, -0.12, 0]}><cylinderGeometry args={[0.22, 0.14, 0.32, 12]} /><meshStandardMaterial color="#7c3aed" roughness={0.6} /></mesh>
          <mesh position={[0, 0.02, 0]}><torusGeometry args={[0.2, 0.07, 8, 16]} /><meshStandardMaterial color="#dc2626" roughness={0.6} /></mesh>
          <mesh position={[0, -0.12, 0.15]}><circleGeometry args={[0.07, 12]} /><meshBasicMaterial color="#e9d5ff" /></mesh>
          {/* 漂浮的白手套 */}
          <group ref={animA} position={[0.46, 0.0, 0.04]}><mesh><sphereGeometry args={[0.13, 12, 12]} /><meshStandardMaterial color="#f8fafc" roughness={0.4} /></mesh></group>
          <group ref={animB} position={[-0.46, 0.0, 0.04]}><mesh><sphereGeometry args={[0.13, 12, 12]} /><meshStandardMaterial color="#f8fafc" roughness={0.4} /></mesh></group>
          {/* 漂浮的白黃鞋子 */}
          <mesh position={[-0.14, -0.42, 0.06]} scale={[1, 0.7, 1.4]}><sphereGeometry args={[0.12, 12, 10]} /><meshStandardMaterial color="#f8fafc" /></mesh>
          <mesh position={[0.14, -0.42, 0.06]} scale={[1, 0.7, 1.4]}><sphereGeometry args={[0.12, 12, 10]} /><meshStandardMaterial color="#f8fafc" /></mesh>
          <mesh position={[-0.14, -0.4, 0.16]} scale={[1, 0.6, 0.7]}><sphereGeometry args={[0.09, 10, 8]} /><meshStandardMaterial color="#facc15" /></mesh>
          <mesh position={[0.14, -0.4, 0.16]} scale={[1, 0.6, 0.7]}><sphereGeometry args={[0.09, 10, 8]} /><meshStandardMaterial color="#facc15" /></mesh>
        </group>
      )}
      {charId === 'minion' && (
        <group scale={0.92}>
          {/* 小小兵：黃色膠囊身體＋護目鏡＋藍色吊帶褲＋黑手套 */}
          <mesh position={[0, 0.0, 0]} castShadow><cylinderGeometry args={[0.29, 0.29, 0.6, 16]} /><meshStandardMaterial color="#facc15" roughness={0.45} /></mesh>
          <mesh position={[0, 0.3, 0]}><sphereGeometry args={[0.29, 16, 12]} /><meshStandardMaterial color="#facc15" roughness={0.45} /></mesh>
          <mesh position={[0, -0.3, 0]}><sphereGeometry args={[0.29, 16, 12]} /><meshStandardMaterial color="#1d4ed8" roughness={0.6} /></mesh>
          <mesh position={[0, -0.12, 0]}><cylinderGeometry args={[0.3, 0.3, 0.36, 16]} /><meshStandardMaterial color="#2563eb" roughness={0.65} /></mesh>
          <mesh position={[0, -0.06, 0.28]}><boxGeometry args={[0.2, 0.14, 0.04]} /><meshStandardMaterial color="#1e40af" /></mesh>
          {/* 吊帶 */}
          <mesh position={[-0.12, 0.08, 0.27]}><boxGeometry args={[0.05, 0.3, 0.03]} /><meshStandardMaterial color="#1d4ed8" /></mesh>
          <mesh position={[0.12, 0.08, 0.27]}><boxGeometry args={[0.05, 0.3, 0.03]} /><meshStandardMaterial color="#1d4ed8" /></mesh>
          {/* 護目鏡：黑帶＋銀框＋大白眼＋棕色瞳孔 */}
          <mesh position={[0, 0.3, 0]}><cylinderGeometry args={[0.3, 0.3, 0.07, 16]} /><meshStandardMaterial color="#18181b" /></mesh>
          {[-0.125, 0.125].map((x) => (
            <group key={x} position={[x, 0.3, 0]}>
              <mesh position={[0, 0, 0.27]}><torusGeometry args={[0.115, 0.035, 8, 18]} /><meshStandardMaterial color="#9ca3af" metalness={0.7} roughness={0.3} /></mesh>
              <mesh position={[0, 0, 0.28]}><sphereGeometry args={[0.105, 14, 12]} /><meshBasicMaterial color="#ffffff" /></mesh>
              <mesh position={[0.01, 0, 0.375]}><sphereGeometry args={[0.048, 10, 10]} /><meshBasicMaterial color="#7c4a1e" /></mesh>
              <mesh position={[0.01, 0, 0.415]}><sphereGeometry args={[0.022, 8, 8]} /><meshBasicMaterial color="#111827" /></mesh>
            </group>
          ))}
          {/* 笑嘴 */}
          <mesh position={[0, 0.1, 0.29]} rotation={[0, 0, Math.PI]}><torusGeometry args={[0.07, 0.012, 6, 12, Math.PI]} /><meshBasicMaterial color="#451a03" /></mesh>
          {/* 頭頂幾根毛 */}
          {[-0.08, 0, 0.08].map((x, i) => (<mesh key={i} position={[x, 0.62, 0]} rotation={[0, 0, x * -2]}><cylinderGeometry args={[0.008, 0.008, 0.14, 4]} /><meshStandardMaterial color="#18181b" /></mesh>))}
          {/* 手臂與黑手套 */}
          <group ref={animA} position={[0.3, 0.04, 0]}>
            <mesh position={[0.04, -0.1, 0]} rotation={[0, 0, -0.2]}><cylinderGeometry args={[0.05, 0.05, 0.22, 8]} /><meshStandardMaterial color="#facc15" /></mesh>
            <mesh position={[0.07, -0.24, 0]}><sphereGeometry args={[0.09, 10, 10]} /><meshStandardMaterial color="#18181b" /></mesh>
          </group>
          <group ref={animB} position={[-0.3, 0.04, 0]}>
            <mesh position={[-0.04, -0.1, 0]} rotation={[0, 0, 0.2]}><cylinderGeometry args={[0.05, 0.05, 0.22, 8]} /><meshStandardMaterial color="#facc15" /></mesh>
            <mesh position={[-0.07, -0.24, 0]}><sphereGeometry args={[0.09, 10, 10]} /><meshStandardMaterial color="#18181b" /></mesh>
          </group>
          {/* 黑鞋 */}
          <mesh position={[-0.12, -0.5, 0.06]} scale={[1, 0.6, 1.4]}><sphereGeometry args={[0.1, 10, 8]} /><meshStandardMaterial color="#18181b" /></mesh>
          <mesh position={[0.12, -0.5, 0.06]} scale={[1, 0.6, 1.4]}><sphereGeometry args={[0.1, 10, 8]} /><meshStandardMaterial color="#18181b" /></mesh>
        </group>
      )}

      {CUSTOM_STYLE_OF[charId] && !ANIME_PRESETS[charId] && (
        <CustomAvatar charId={charId} id={id} hideProps={hideProps} animA={animA} animB={animB} legL={legL} legR={legR} />
      )}

      {NEW_INDIE_MODEL_STYLE[charId] && !ANIME_PRESETS[charId] && (
        <NewIndieModel id={id} charId={charId} hideProps={hideProps} animA={animA} animB={animB} legL={legL} legR={legR} />
      )}

      {charId === 'duo' && (
        <group>
          {/* Duolingo 綠色貓頭鷹 Duo：圓潤綠羽身體＋淺綠肚羽＋雙耳羽＋超大凝視白眼＋橘黃鳥喙＋雙翼 */}
          <mesh position={[0, 0.04, 0]} castShadow><sphereGeometry args={[0.42, 16, 14]} /><meshStandardMaterial color="#58cc02" roughness={0.45} /></mesh>
          <mesh position={[0, -0.05, 0.24]}><sphereGeometry args={[0.28, 12, 12]} /><meshStandardMaterial color="#89e219" roughness={0.5} /></mesh>
          {/* 貓頭鷹頭頂羽角 */}
          <mesh position={[-0.24, 0.42, 0.02]} rotation={[0, 0, 0.35]}><coneGeometry args={[0.12, 0.24, 8]} /><meshStandardMaterial color="#58cc02" /></mesh>
          <mesh position={[0.24, 0.42, 0.02]} rotation={[0, 0, -0.35]}><coneGeometry args={[0.12, 0.24, 8]} /><meshStandardMaterial color="#58cc02" /></mesh>
          {/* 淺綠眼眶＋巨大白眼＋黑瞳孔 */}
          <mesh position={[-0.15, 0.16, 0.34]}><sphereGeometry args={[0.15, 12, 12]} /><meshStandardMaterial color="#89e219" /></mesh>
          <mesh position={[0.15, 0.16, 0.34]}><sphereGeometry args={[0.15, 12, 12]} /><meshStandardMaterial color="#89e219" /></mesh>
          <mesh position={[-0.15, 0.16, 0.4]}><sphereGeometry args={[0.115, 12, 12]} /><meshBasicMaterial color="#ffffff" /></mesh>
          <mesh position={[0.15, 0.16, 0.4]}><sphereGeometry args={[0.115, 12, 12]} /><meshBasicMaterial color="#ffffff" /></mesh>
          <mesh position={[-0.14, 0.16, 0.49]}><sphereGeometry args={[0.055, 8, 8]} /><meshBasicMaterial color="#09090b" /></mesh>
          <mesh position={[0.14, 0.16, 0.49]}><sphereGeometry args={[0.055, 8, 8]} /><meshBasicMaterial color="#09090b" /></mesh>
          {/* 亮黃橘鳥喙 */}
          <mesh position={[0, 0.04, 0.44]} rotation={[Math.PI / 2, 0, 0]}><coneGeometry args={[0.1, 0.18, 6]} /><meshStandardMaterial color="#f59e0b" /></mesh>
          {/* 左右翅膀 */}
          <group ref={animA} position={[0.38, 0.02, 0]}><mesh rotation={[0, 0, -0.3]}><boxGeometry args={[0.24, 0.34, 0.1]} /><meshStandardMaterial color="#58cc02" /></mesh></group>
          <group ref={animB} position={[-0.38, 0.02, 0]}><mesh rotation={[0, 0, 0.3]}><boxGeometry args={[0.24, 0.34, 0.1]} /><meshStandardMaterial color="#58cc02" /></mesh></group>
          {/* 橘色小腳 */}
          <mesh position={[-0.14, -0.4, 0.06]}><boxGeometry args={[0.14, 0.08, 0.2]} /><meshStandardMaterial color="#f97316" /></mesh>
          <mesh position={[0.14, -0.4, 0.06]}><boxGeometry args={[0.14, 0.08, 0.2]} /><meshStandardMaterial color="#f97316" /></mesh>
        </group>
      )}

      {/* AI 模型角色：不是人，是各家的標誌化身（沒有臉）——ChatGPT 六瓣交織六角花結、Claude 橘色像素吉祥物、Gemini 雙子四芒星、Grok 黑底斜線圓環 */}
      {charId === 'chatgpt' && (
        <group position={[0, 0.06, 0]}>
          {/* ChatGPT / OpenAI 官方六瓣交織花結（Blossom）標誌：純白底盤 ＋ 黑色 60° 旋轉對稱交織環瓣 ＋ 中央六角白孔 */}
          <mesh position={[0, 0, -0.055]} rotation={[Math.PI / 2, 0, 0]} castShadow>
            <cylinderGeometry args={[0.42, 0.42, 0.07, 36]} />
            <meshStandardMaterial color="#ffffff" emissive="#ffffff" emissiveIntensity={0.18} roughness={0.25} metalness={0.05} />
          </mesh>
          <mesh position={[0, 0, -0.055]}>
            <torusGeometry args={[0.42, 0.024, 12, 40]} />
            <meshStandardMaterial color="#e4e4e7" roughness={0.3} />
          </mesh>
          {/* 6 瓣 60° 對稱交織迴圈：純黑立體交織環瓣 */}
          {[0, 1, 2, 3, 4, 5].map((i) => {
            const ang = (i * Math.PI) / 3
            return (
              <group key={i} rotation={[0, 0, ang]}>
                {/* 外側圓弧瓣頂（U 型迴圈半圓弧） */}
                <mesh position={[0.055, 0.195, 0.01]} rotation={[0, 0, -0.52]} castShadow>
                  <torusGeometry args={[0.132, 0.041, 14, 28, Math.PI * 1.05]} />
                  <meshStandardMaterial color="#09090b" roughness={0.35} metalness={0.15} />
                </mesh>
                {/* 內側切線直條（圍繞中央正六邊形鏤空邊緣延伸至圓弧） */}
                <mesh position={[-0.042, 0.142, 0.018]} rotation={[0, 0, -0.52]} castShadow>
                  <capsuleGeometry args={[0.041, 0.165, 8, 14]} />
                  <meshStandardMaterial color="#09090b" roughness={0.35} metalness={0.15} />
                </mesh>
                {/* 外側折返直條（與相鄰下一瓣形成交織間隙） */}
                <mesh position={[0.168, 0.118, 0.004]} rotation={[0, 0, -0.52]} castShadow>
                  <capsuleGeometry args={[0.039, 0.125, 8, 14]} />
                  <meshStandardMaterial color="#09090b" roughness={0.35} metalness={0.15} />
                </mesh>
                {/* 瓣與瓣之間的純白分界溝槽線，確保六瓣交織結構與中央六角白孔在任何角度都清晰分明 */}
                <mesh position={[-0.005, 0.162, 0.024]} rotation={[0, 0, -0.52]}>
                  <boxGeometry args={[0.018, 0.24, 0.068]} />
                  <meshBasicMaterial color="#ffffff" />
                </mesh>
              </group>
            )
          })}
          {/* 正中央鏤空正六邊形純白內孔（還原 ChatGPT 標誌中心白孔） */}
          <mesh position={[0, 0, 0.022]} rotation={[Math.PI / 2, Math.PI / 6, 0]}>
            <cylinderGeometry args={[0.095, 0.095, 0.065, 6]} />
            <meshBasicMaterial color="#ffffff" />
          </mesh>
        </group>
      )}
      {charId === 'claude' && (
        <group position={[0, 0.02, 0]}>
          {/* Claude Code 吉祥物「Clawd」：橘色像素小生物——寬身體、兩個黑色直條眼睛、兩側小手臂、四隻短腳 */}
          <mesh position={[0, 0.2, 0]} castShadow><boxGeometry args={[0.6, 0.2, 0.34]} /><meshStandardMaterial color="#d97757" roughness={0.55} /></mesh>
          <mesh position={[0, 0.02, 0]} castShadow><boxGeometry args={[0.78, 0.26, 0.34]} /><meshStandardMaterial color="#d97757" roughness={0.55} /></mesh>
          <mesh position={[-0.15, 0.16, 0.175]}><boxGeometry args={[0.07, 0.16, 0.02]} /><meshBasicMaterial color="#1c1917" /></mesh>
          <mesh position={[0.15, 0.16, 0.175]}><boxGeometry args={[0.07, 0.16, 0.02]} /><meshBasicMaterial color="#1c1917" /></mesh>
          <group ref={animA} position={[0.46, 0.04, 0]}><mesh><boxGeometry args={[0.16, 0.14, 0.2]} /><meshStandardMaterial color="#c4623f" roughness={0.55} /></mesh></group>
          <group ref={animB} position={[-0.46, 0.04, 0]}><mesh><boxGeometry args={[0.16, 0.14, 0.2]} /><meshStandardMaterial color="#c4623f" roughness={0.55} /></mesh></group>
          {[-0.27, -0.09, 0.09, 0.27].map((x) => (
            <mesh key={x} position={[x, -0.2, 0]}><boxGeometry args={[0.1, 0.18, 0.12]} /><meshStandardMaterial color="#c4623f" roughness={0.55} /></mesh>
          ))}
        </group>
      )}
      {charId === 'gemini' && (
        <group position={[0, 0.05, 0]} scale={[1, 1, 0.55]}>
          {/* Gemini 四芒星：上紅、左黃、下綠、右藍（面向鏡頭平面） */}
          <mesh position={[0, 0.3, 0]}><coneGeometry args={[0.16, 0.5, 14]} /><meshStandardMaterial color="#f43f5e" roughness={0.35} emissive="#be123c" emissiveIntensity={0.3} /></mesh>
          <mesh position={[0, -0.3, 0]} rotation={[0, 0, Math.PI]}><coneGeometry args={[0.16, 0.5, 14]} /><meshStandardMaterial color="#10b981" roughness={0.35} emissive="#047857" emissiveIntensity={0.3} /></mesh>
          <mesh position={[-0.3, 0, 0]} rotation={[0, 0, Math.PI / 2]}><coneGeometry args={[0.16, 0.5, 14]} /><meshStandardMaterial color="#facc15" roughness={0.35} emissive="#a16207" emissiveIntensity={0.3} /></mesh>
          <mesh position={[0.3, 0, 0]} rotation={[0, 0, -Math.PI / 2]}><coneGeometry args={[0.16, 0.5, 14]} /><meshStandardMaterial color="#3b82f6" roughness={0.35} emissive="#1d4ed8" emissiveIntensity={0.3} /></mesh>
          <mesh castShadow><sphereGeometry args={[0.2, 14, 12]} /><meshStandardMaterial color="#60a5fa" roughness={0.3} emissive="#1d4ed8" emissiveIntensity={0.3} /></mesh>
        </group>
      )}
      {charId === 'grok' && (
        <group position={[0, 0.05, 0]}>
          {/* Grok 標誌：一圈粗白環＋一道斜貫穿的細長刃（面向鏡頭平面） */}
          <mesh castShadow><sphereGeometry args={[0.26, 14, 12]} /><meshStandardMaterial color="#09090b" roughness={0.3} metalness={0.3} /></mesh>
          <mesh rotation={[0.25, 0.2, 0]}><torusGeometry args={[0.4, 0.1, 12, 40]} /><meshStandardMaterial color="#ffffff" emissive="#ffffff" emissiveIntensity={0.5} roughness={0.3} /></mesh>
          <mesh position={[0, 0, 0.12]} rotation={[0, 0, 0.8]} scale={[1.7, 0.07, 0.12]}><sphereGeometry args={[0.5, 14, 8]} /><meshStandardMaterial color="#ffffff" emissive="#ffffff" emissiveIntensity={0.7} /></mesh>
        </group>
      )}

      {charId === 'desscaras' && (
        <group>
          {/* 魔男伊奇 黛絲卡菈思：深褐膚色＋三段泡泡黑馬尾＋白衣金領＋細劍 */}
          <mesh position={[0, -0.16, 0]} castShadow><cylinderGeometry args={[0.19, 0.3, 0.54, 12]} /><meshStandardMaterial color="#f8fafc" /></mesh>
          <mesh position={[0, 0.08, 0.11]}><boxGeometry args={[0.24, 0.28, 0.1]} /><meshStandardMaterial color="#eab308" /></mesh>
          <mesh position={[0, 0.34, 0.02]} castShadow><sphereGeometry args={[0.2, 14, 14]} /><meshStandardMaterial color="#7c4a32" /></mesh>
          <mesh position={[0, 0.385, -0.02]}><sphereGeometry args={[0.222, 14, 12]} /><meshStandardMaterial color="#09090b" /></mesh>
          <mesh position={[0, 0.455, 0.125]} rotation={[0.38, 0, 0]}><boxGeometry args={[0.31, 0.072, 0.11]} /><meshStandardMaterial color="#09090b" /></mesh>
          <mesh position={[-0.185, 0.33, 0.055]}><boxGeometry args={[0.048, 0.16, 0.06]} /><meshStandardMaterial color="#09090b" /></mesh>
          <mesh position={[0.185, 0.33, 0.055]}><boxGeometry args={[0.048, 0.16, 0.06]} /><meshStandardMaterial color="#09090b" /></mesh>
          {/* 立體金色發光雙眼＋眼白＋眉毛 */}
          {[-0.07, 0.07].map((ex, idx) => (
            <group key={idx} position={[ex, 0.345, 0]}>
              <mesh position={[0, 0, 0.192]}><sphereGeometry args={[0.04, 8, 8]} /><meshBasicMaterial color="#ffffff" /></mesh>
              <mesh position={[0, 0, 0.205]}><sphereGeometry args={[0.028, 8, 8]} /><meshStandardMaterial color="#fde047" emissive="#facc15" emissiveIntensity={1.0} /></mesh>
              <mesh position={[0, -0.002, 0.214]}><sphereGeometry args={[0.014, 6, 6]} /><meshBasicMaterial color="#111827" /></mesh>
              <mesh position={[-0.01, 0.01, 0.218]}><sphereGeometry args={[0.008, 6, 6]} /><meshBasicMaterial color="#ffffff" /></mesh>
              <mesh position={[0, 0.056, 0.198]}><boxGeometry args={[0.055, 0.014, 0.014]} /><meshBasicMaterial color="#09090b" /></mesh>
            </group>
          ))}
          {/* 背後三段式泡泡黑馬尾＋金髮環 */}
          <mesh position={[0, 0.3, -0.28]}><sphereGeometry args={[0.15, 10, 10]} /><meshStandardMaterial color="#09090b" /></mesh>
          <mesh position={[0, 0.1, -0.34]}><sphereGeometry args={[0.13, 10, 10]} /><meshStandardMaterial color="#09090b" /></mesh>
          <mesh position={[0, -0.1, -0.36]}><sphereGeometry args={[0.11, 10, 10]} /><meshStandardMaterial color="#09090b" /></mesh>
          <mesh position={[0, 0.2, -0.31]}><torusGeometry args={[0.09, 0.02, 6, 12]} /><meshStandardMaterial color="#fde047" /></mesh>
          <mesh position={[0, 0, -0.35]}><torusGeometry args={[0.08, 0.02, 6, 12]} /><meshStandardMaterial color="#fde047" /></mesh>
          {/* 右手黑手套＋細劍（Rapier） */}
          <group ref={animA} position={[0.25, 0.06, 0]}>
            <mesh position={[0, -0.12, 0.06]}><boxGeometry args={[0.11, 0.28, 0.12]} /><meshStandardMaterial color="#18181b" /></mesh>
            <group position={[0, -0.26, 0.08]} rotation={[1.05, 0, 0]}>
              <mesh position={[0, 0.48, 0]}><cylinderGeometry args={[0.015, 0.025, 0.85, 6]} /><meshStandardMaterial color="#f8fafc" emissive="#fde047" emissiveIntensity={0.45} /></mesh>
              <mesh position={[0, 0.06, 0]}><torusGeometry args={[0.08, 0.02, 6, 12]} /><meshStandardMaterial color="#eab308" /></mesh>
            </group>
          </group>
          <group ref={animB} position={[-0.25, 0.06, 0]}><mesh position={[0, -0.12, 0.04]}><boxGeometry args={[0.11, 0.28, 0.12]} /><meshStandardMaterial color="#18181b" /></mesh></group>
          <group ref={legL} position={[-0.1, -0.34, 0]}>
            <mesh position={[0, -0.1, 0]}><cylinderGeometry args={[0.06, 0.055, 0.24, 8]} /><meshStandardMaterial color="#18181b" /></mesh>
            <mesh position={[0, -0.22, 0.02]}><boxGeometry args={[0.11, 0.075, 0.16]} /><meshStandardMaterial color="#09090b" /></mesh>
            <mesh position={[0, -0.18, 0.02]}><boxGeometry args={[0.115, 0.025, 0.165]} /><meshStandardMaterial color="#eab308" /></mesh>
          </group>
          <group ref={legR} position={[0.1, -0.34, 0]}>
            <mesh position={[0, -0.1, 0]}><cylinderGeometry args={[0.06, 0.055, 0.24, 8]} /><meshStandardMaterial color="#18181b" /></mesh>
            <mesh position={[0, -0.22, 0.02]}><boxGeometry args={[0.11, 0.075, 0.16]} /><meshStandardMaterial color="#09090b" /></mesh>
            <mesh position={[0, -0.18, 0.02]}><boxGeometry args={[0.115, 0.025, 0.165]} /><meshStandardMaterial color="#eab308" /></mesh>
          </group>
        </group>
      )}

      {charId === 'pig' && (
        <group>
          {/* Angry Birds 綠豬：圓圓的綠色豬頭＋豬鼻＋小耳朵＋凸眼 */}
          <mesh position={[0, -0.05, 0]} castShadow><sphereGeometry args={[0.46, 20, 16]} /><meshStandardMaterial color="#84cc16" roughness={0.55} /></mesh>
          <mesh position={[-0.26, 0.36, 0]} rotation={[0, 0, 0.5]}><sphereGeometry args={[0.13, 10, 10]} /><meshStandardMaterial color="#65a30d" /></mesh>
          <mesh position={[0.26, 0.36, 0]} rotation={[0, 0, -0.5]}><sphereGeometry args={[0.13, 10, 10]} /><meshStandardMaterial color="#65a30d" /></mesh>
          <mesh position={[0, -0.12, 0.42]} rotation={[Math.PI / 2, 0, 0]}><cylinderGeometry args={[0.2, 0.2, 0.14, 16]} /><meshStandardMaterial color="#a3e635" roughness={0.5} /></mesh>
          <mesh position={[-0.07, -0.12, 0.5]}><sphereGeometry args={[0.03, 8, 8]} /><meshStandardMaterial color="#365314" /></mesh>
          <mesh position={[0.07, -0.12, 0.5]}><sphereGeometry args={[0.03, 8, 8]} /><meshStandardMaterial color="#365314" /></mesh>
          <mesh position={[-0.17, 0.1, 0.36]}><sphereGeometry args={[0.1, 12, 12]} /><meshStandardMaterial color="#ffffff" /></mesh>
          <mesh position={[0.17, 0.1, 0.36]}><sphereGeometry args={[0.1, 12, 12]} /><meshStandardMaterial color="#ffffff" /></mesh>
          <mesh position={[-0.15, 0.09, 0.45]}><sphereGeometry args={[0.045, 10, 10]} /><meshStandardMaterial color="#111827" /></mesh>
          <mesh position={[0.15, 0.09, 0.45]}><sphereGeometry args={[0.045, 10, 10]} /><meshStandardMaterial color="#111827" /></mesh>
          {/* 小短腳 */}
          <mesh position={[-0.16, -0.5, 0.05]}><boxGeometry args={[0.16, 0.1, 0.2]} /><meshStandardMaterial color="#65a30d" /></mesh>
          <mesh position={[0.16, -0.5, 0.05]}><boxGeometry args={[0.16, 0.1, 0.2]} /><meshStandardMaterial color="#65a30d" /></mesh>
        </group>
      )}

      {charId === 'chuck' && (
        <group>
          {/* Angry Birds Chuck 飛鏢黃：三角形黃色鳥身＋白肚＋黑冠毛＋濃眉橘尖喙 */}
          <mesh position={[0, 0.08, 0]} castShadow><coneGeometry args={[0.42, 0.86, 4]} /><meshStandardMaterial color="#facc15" /></mesh>
          <mesh position={[0, -0.14, 0.16]}><boxGeometry args={[0.38, 0.24, 0.2]} /><meshStandardMaterial color="#fef9c3" /></mesh>
          <mesh position={[0, 0.56, -0.02]} rotation={[-0.25, 0, 0]}><coneGeometry args={[0.09, 0.24, 4]} /><meshStandardMaterial color="#18181b" /></mesh>
          <mesh position={[0, -0.1, -0.34]} rotation={[-0.9, 0, 0]}><boxGeometry args={[0.12, 0.08, 0.24]} /><meshStandardMaterial color="#18181b" /></mesh>
          <mesh position={[-0.12, 0.14, 0.24]}><sphereGeometry args={[0.075, 10, 10]} /><meshStandardMaterial color="#ffffff" /></mesh>
          <mesh position={[0.12, 0.14, 0.24]}><sphereGeometry args={[0.075, 10, 10]} /><meshStandardMaterial color="#ffffff" /></mesh>
          <mesh position={[-0.11, 0.14, 0.31]}><sphereGeometry args={[0.035, 8, 8]} /><meshStandardMaterial color="#111827" /></mesh>
          <mesh position={[0.11, 0.14, 0.31]}><sphereGeometry args={[0.035, 8, 8]} /><meshStandardMaterial color="#111827" /></mesh>
          <mesh position={[-0.12, 0.22, 0.27]} rotation={[0, 0, -0.32]}><boxGeometry args={[0.16, 0.05, 0.05]} /><meshStandardMaterial color="#451a03" /></mesh>
          <mesh position={[0.12, 0.22, 0.27]} rotation={[0, 0, 0.32]}><boxGeometry args={[0.16, 0.05, 0.05]} /><meshStandardMaterial color="#451a03" /></mesh>
          <mesh position={[0, 0.02, 0.36]} rotation={[Math.PI / 2, 0, 0]}><coneGeometry args={[0.11, 0.26, 4]} /><meshStandardMaterial color="#f97316" /></mesh>
        </group>
      )}

      {charId === 'mino' && (
        <group>
          {/* TETRIS T 型方塊精靈：4 顆發光方塊＋雙眼＋懸浮方塊手 */}
          <mesh position={[0, -0.08, 0]} castShadow><boxGeometry args={[0.84, 0.28, 0.34]} /><meshStandardMaterial color="#7c3aed" emissive="#a855f7" emissiveIntensity={0.45} /></mesh>
          <mesh position={[0, 0.2, 0]} castShadow><boxGeometry args={[0.3, 0.3, 0.36]} /><meshStandardMaterial color="#8b5cf6" emissive="#22d3ee" emissiveIntensity={0.5} /></mesh>
          <mesh position={[-0.08, 0.22, 0.19]}><boxGeometry args={[0.06, 0.08, 0.03]} /><meshStandardMaterial color="#22d3ee" emissive="#22d3ee" emissiveIntensity={1} /></mesh>
          <mesh position={[0.08, 0.22, 0.19]}><boxGeometry args={[0.06, 0.08, 0.03]} /><meshStandardMaterial color="#22d3ee" emissive="#22d3ee" emissiveIntensity={1} /></mesh>
          <group ref={animA} position={[0.52, 0.08, 0.08]}><mesh><boxGeometry args={[0.18, 0.18, 0.18]} /><meshStandardMaterial color="#fde047" emissive="#f59e0b" emissiveIntensity={0.6} /></mesh></group>
          <group ref={animB} position={[-0.52, 0.08, 0.08]}><mesh><boxGeometry args={[0.18, 0.18, 0.18]} /><meshStandardMaterial color="#22d3ee" emissive="#06b6d4" emissiveIntensity={0.6} /></mesh></group>
        </group>
      )}

      {charId === 'ufo' && (
        <group>
          {/* Space Invaders 神秘飛碟：紅色碟盤＋貼合不懸空的發光艙蓋＋底部底座＋牽引光環 */}
          <mesh position={[0, 0.05, 0]} castShadow><cylinderGeometry args={[0.42, 0.56, 0.2, 16]} /><meshStandardMaterial color="#dc2626" metalness={0.45} roughness={0.3} /></mesh>
          <mesh position={[0, 0.13, 0]}><sphereGeometry args={[0.28, 14, 10, 0, Math.PI * 2, 0, Math.PI / 2]} /><meshStandardMaterial color="#fde047" emissive="#facc15" emissiveIntensity={0.75} transparent opacity={0.92} /></mesh>
          <mesh position={[0, 0.145, 0]} rotation={[Math.PI / 2, 0, 0]}><torusGeometry args={[0.28, 0.03, 8, 18]} /><meshStandardMaterial color="#991b1b" metalness={0.5} roughness={0.3} /></mesh>
          <mesh position={[0, -0.06, 0]} rotation={[Math.PI / 2, 0, 0]}><torusGeometry args={[0.46, 0.04, 8, 20]} /><meshStandardMaterial color="#fca5a5" emissive="#ef4444" emissiveIntensity={0.9} /></mesh>
          {[-0.28, 0, 0.28].map((lx, i) => (
            <mesh key={i} position={[lx, 0.05, 0.44]}><sphereGeometry args={[0.05, 8, 8]} /><meshStandardMaterial color="#4ade80" emissive="#22c55e" emissiveIntensity={1} /></mesh>
          ))}
        </group>
      )}

      {charId === 'blackbomber' && (
        <group>
          {/* 黑炸彈人：黑甲白手套＋粉紅天線＋發光黃眼＋炸彈 */}
          <mesh position={[0, -0.14, 0]} castShadow><cylinderGeometry args={[0.22, 0.26, 0.44, 12]} /><meshStandardMaterial color="#18181b" /></mesh>
          <mesh position={[0, 0.3, 0]} castShadow><sphereGeometry args={[0.25, 14, 14]} /><meshStandardMaterial color="#27272a" /></mesh>
          <mesh position={[0, 0.3, 0.14]}><boxGeometry args={[0.3, 0.18, 0.16]} /><meshStandardMaterial color="#09090b" /></mesh>
          <mesh position={[-0.07, 0.32, 0.23]}><boxGeometry args={[0.05, 0.1, 0.02]} /><meshStandardMaterial color="#fde047" emissive="#facc15" emissiveIntensity={1} /></mesh>
          <mesh position={[0.07, 0.32, 0.23]}><boxGeometry args={[0.05, 0.1, 0.02]} /><meshStandardMaterial color="#fde047" emissive="#facc15" emissiveIntensity={1} /></mesh>
          <mesh position={[0, 0.58, 0]}><cylinderGeometry args={[0.02, 0.02, 0.16, 6]} /><meshStandardMaterial color="#18181b" /></mesh>
          <mesh position={[0, 0.68, 0]}><sphereGeometry args={[0.075, 10, 10]} /><meshStandardMaterial color="#ec4899" emissive="#db2777" emissiveIntensity={0.8} /></mesh>
          <group ref={animA} position={[0.28, 0.04, 0.08]}>
            <mesh><sphereGeometry args={[0.1, 8, 8]} /><meshStandardMaterial color="#f8fafc" /></mesh>
            <mesh position={[0, 0.16, 0.12]}><sphereGeometry args={[0.14, 10, 10]} /><meshStandardMaterial color="#09090b" /></mesh>
            <mesh position={[0, 0.32, 0.12]}><sphereGeometry args={[0.045, 6, 6]} /><meshStandardMaterial color="#f97316" emissive="#ef4444" emissiveIntensity={1} /></mesh>
          </group>
          <group ref={animB} position={[-0.28, 0.04, 0.04]}><mesh><sphereGeometry args={[0.1, 8, 8]} /><meshStandardMaterial color="#f8fafc" /></mesh></group>
        </group>
      )}

      {charId === 'viper' && (
        <group>
          {/* 霓虹毒蛇 VIPER：盤踞蛇身＋流線蛇頭＋毒牙紅信 */}
          <mesh position={[0, -0.24, -0.05]} rotation={[Math.PI / 2, 0, 0]} castShadow><torusGeometry args={[0.28, 0.1, 10, 18]} /><meshStandardMaterial color="#065f46" /></mesh>
          <mesh position={[0, -0.02, 0]} castShadow><cylinderGeometry args={[0.14, 0.18, 0.38, 10]} /><meshStandardMaterial color="#10b981" /></mesh>
          <mesh position={[0, 0.28, 0.08]} castShadow><boxGeometry args={[0.32, 0.22, 0.42]} /><meshStandardMaterial color="#059669" /></mesh>
          <mesh position={[-0.12, 0.34, 0.22]}><sphereGeometry args={[0.05, 8, 8]} /><meshStandardMaterial color="#a855f7" emissive="#c084fc" emissiveIntensity={1} /></mesh>
          <mesh position={[0.12, 0.34, 0.22]}><sphereGeometry args={[0.05, 8, 8]} /><meshStandardMaterial color="#a855f7" emissive="#c084fc" emissiveIntensity={1} /></mesh>
          <mesh position={[0, 0.22, 0.34]}><boxGeometry args={[0.06, 0.02, 0.18]} /><meshStandardMaterial color="#ef4444" emissive="#ef4444" emissiveIntensity={0.9} /></mesh>
        </group>
      )}

      {charId === 'ladyfrog' && (
        <group>
          {/* 粉紅青蛙 LADY FROG：圓潤蛙身＋頂部大眼＋蝴蝶結 */}
          <mesh position={[0, -0.1, 0]} castShadow><sphereGeometry args={[0.32, 14, 12]} /><meshStandardMaterial color="#ec4899" /></mesh>
          <mesh position={[0, -0.12, 0.16]}><sphereGeometry args={[0.22, 12, 10]} /><meshStandardMaterial color="#fbcfe8" /></mesh>
          <mesh position={[-0.16, 0.22, 0.12]}><sphereGeometry args={[0.11, 10, 10]} /><meshStandardMaterial color="#ffffff" /></mesh>
          <mesh position={[0.16, 0.22, 0.12]}><sphereGeometry args={[0.11, 10, 10]} /><meshStandardMaterial color="#ffffff" /></mesh>
          <mesh position={[-0.16, 0.22, 0.21]}><sphereGeometry args={[0.05, 8, 8]} /><meshStandardMaterial color="#111827" /></mesh>
          <mesh position={[0.16, 0.22, 0.21]}><sphereGeometry args={[0.05, 8, 8]} /><meshStandardMaterial color="#111827" /></mesh>
          <mesh position={[0, 0.3, 0.02]}><boxGeometry args={[0.24, 0.08, 0.08]} /><meshStandardMaterial color="#fde047" emissive="#facc15" emissiveIntensity={0.6} /></mesh>
          <group ref={animA} position={[0.3, -0.26, 0.06]}><mesh><boxGeometry args={[0.14, 0.1, 0.24]} /><meshStandardMaterial color="#db2777" /></mesh></group>
          <group ref={animB} position={[-0.3, -0.26, 0.06]}><mesh><boxGeometry args={[0.14, 0.1, 0.24]} /><meshStandardMaterial color="#db2777" /></mesh></group>
        </group>
      )}

      {charId === 'paddle' && (
        <group>
          {/* PONG 雙打板：發光長方打板＋懸浮像素球 */}
          <mesh position={[0, 0.06, 0]} castShadow><boxGeometry args={[0.22, 0.88, 0.22]} /><meshStandardMaterial color="#f8fafc" emissive="#38bdf8" emissiveIntensity={0.55} /></mesh>
          <mesh position={[0, 0.06, 0]}><boxGeometry args={[0.26, 0.16, 0.26]} /><meshStandardMaterial color="#38bdf8" emissive="#22d3ee" emissiveIntensity={0.9} /></mesh>
          <group ref={animA} position={[0.34, 0.22, 0.14]}><mesh><boxGeometry args={[0.16, 0.16, 0.16]} /><meshStandardMaterial color="#ffffff" emissive="#fde047" emissiveIntensity={1} /></mesh></group>
        </group>
      )}

      {charId === 'omnelle' && (
        <group>
          {/* OM NELLE：亮綠色圓滾小怪獸＋頭頂捲捲觸角＋深綠睫毛＋藍眼珠 */}
          <mesh position={[0, 0.02, 0]} castShadow><sphereGeometry args={[0.35, 14, 14]} /><meshStandardMaterial color="#84cc16" /></mesh>
          <mesh position={[-0.12, 0.14, 0.29]}><sphereGeometry args={[0.095, 10, 10]} /><meshStandardMaterial color="#ffffff" /></mesh>
          <mesh position={[0.12, 0.14, 0.29]}><sphereGeometry args={[0.095, 10, 10]} /><meshStandardMaterial color="#ffffff" /></mesh>
          <mesh position={[-0.11, 0.14, 0.37]}><sphereGeometry args={[0.045, 8, 8]} /><meshStandardMaterial color="#2563eb" /></mesh>
          <mesh position={[0.11, 0.14, 0.37]}><sphereGeometry args={[0.045, 8, 8]} /><meshStandardMaterial color="#2563eb" /></mesh>
          <mesh position={[-0.2, 0.22, 0.3]} rotation={[0, 0, -0.35]}><boxGeometry args={[0.11, 0.03, 0.03]} /><meshStandardMaterial color="#14532d" /></mesh>
          <mesh position={[0.2, 0.22, 0.3]} rotation={[0, 0, 0.35]}><boxGeometry args={[0.11, 0.03, 0.03]} /><meshStandardMaterial color="#14532d" /></mesh>
          <mesh position={[0.06, 0.44, 0]} rotation={[0, 0, -0.25]}><cylinderGeometry args={[0.03, 0.04, 0.2, 8]} /><meshStandardMaterial color="#84cc16" /></mesh>
          <mesh position={[0.14, 0.54, 0]}><torusGeometry args={[0.07, 0.028, 6, 14, Math.PI * 1.5]} /><meshStandardMaterial color="#84cc16" /></mesh>
          <mesh position={[0, -0.04, 0.3]}><boxGeometry args={[0.28, 0.11, 0.08]} /><meshStandardMaterial color="#7f1d1d" /></mesh>
          <mesh position={[-0.16, -0.32, 0.06]}><boxGeometry args={[0.14, 0.1, 0.18]} /><meshStandardMaterial color="#65a30d" /></mesh>
          <mesh position={[0.16, -0.32, 0.06]}><boxGeometry args={[0.14, 0.1, 0.18]} /><meshStandardMaterial color="#65a30d" /></mesh>
        </group>
      )}

      {charId === 'ducky' && (
        <group>
          {/* Crossy Road 方塊鴨子：白身黃頭＋橘色扁嘴＋方塊翅 */}
          <mesh position={[0, -0.08, -0.04]} castShadow><boxGeometry args={[0.42, 0.34, 0.48]} /><meshStandardMaterial color="#f8fafc" /></mesh>
          <mesh position={[0, 0.24, 0.1]} castShadow><boxGeometry args={[0.34, 0.3, 0.32]} /><meshStandardMaterial color="#fde047" /></mesh>
          <mesh position={[0, 0.18, 0.32]}><boxGeometry args={[0.22, 0.1, 0.18]} /><meshStandardMaterial color="#f97316" /></mesh>
          <mesh position={[-0.15, 0.28, 0.22]}><boxGeometry args={[0.06, 0.06, 0.06]} /><meshStandardMaterial color="#111827" /></mesh>
          <mesh position={[0.15, 0.28, 0.22]}><boxGeometry args={[0.06, 0.06, 0.06]} /><meshStandardMaterial color="#111827" /></mesh>
          <group ref={animA} position={[0.26, -0.04, 0]}><mesh><boxGeometry args={[0.1, 0.22, 0.28]} /><meshStandardMaterial color="#e2e8f0" /></mesh></group>
          <group ref={animB} position={[-0.26, -0.04, 0]}><mesh><boxGeometry args={[0.1, 0.22, 0.28]} /><meshStandardMaterial color="#e2e8f0" /></mesh></group>
        </group>
      )}

      {charId === 'doh' && (
        <group>
          {/* Arkanoid 魔王 DOH：巨大浮空摩艾石像頭＋紅眼＋環繞能量磚 */}
          <mesh position={[0, 0.08, 0]} castShadow><boxGeometry args={[0.56, 0.78, 0.46]} /><meshStandardMaterial color="#b45309" roughness={0.6} /></mesh>
          <mesh position={[0, 0.24, 0.22]}><boxGeometry args={[0.58, 0.12, 0.12]} /><meshStandardMaterial color="#92400e" /></mesh>
          <mesh position={[0, 0.04, 0.26]}><boxGeometry args={[0.14, 0.28, 0.12]} /><meshStandardMaterial color="#d97706" /></mesh>
          <mesh position={[-0.14, 0.16, 0.24]}><boxGeometry args={[0.1, 0.07, 0.04]} /><meshStandardMaterial color="#ef4444" emissive="#ef4444" emissiveIntensity={1} /></mesh>
          <mesh position={[0.14, 0.16, 0.24]}><boxGeometry args={[0.1, 0.07, 0.04]} /><meshStandardMaterial color="#ef4444" emissive="#ef4444" emissiveIntensity={1} /></mesh>
          <mesh position={[0, -0.18, 0.24]}><boxGeometry args={[0.28, 0.08, 0.06]} /><meshStandardMaterial color="#451a03" /></mesh>
        </group>
      )}

      {ANIME_PRESETS[charId] && (() => {
        const pr = ANIME_PRESETS[charId]!
        const isBand = BAND_INSTRUMENT_IDS.has(charId)
        const hasCustomHand = CUSTOM_HAND_IDS.has(charId)
        const eyeCol = pr.eye ?? pr.accent
        const showGenericHand = !isBand && !hasCustomHand && charId !== 'hakuri' && charId !== 'chihiro' && charId !== 'raloud' && charId !== 'miramira'
        return (
          <group>
            {/* 身體衣領＋肩章＋腰帶＋裙擺飾邊＋頸部 */}
            <mesh position={[0, -0.13, 0]} castShadow><cylinderGeometry args={[0.18, 0.28, 0.5, 12]} /><meshStandardMaterial color={pr.body} /></mesh>
            <mesh position={[0, 0.06, 0.12]}><boxGeometry args={[0.24, 0.26, 0.1]} /><meshStandardMaterial color={pr.accent} /></mesh>
            <mesh position={[0, 0.15, 0.05]}><cylinderGeometry args={[0.15, 0.17, 0.06, 12]} /><meshStandardMaterial color={pr.accent} /></mesh>
            <mesh position={[0, -0.12, 0]}><cylinderGeometry args={[0.22, 0.23, 0.06, 12]} /><meshStandardMaterial color={pr.accent} /></mesh>
            <mesh position={[0, -0.36, 0]}><cylinderGeometry args={[0.275, 0.285, 0.045, 12]} /><meshStandardMaterial color={pr.accent} /></mesh>
            <mesh position={[0, 0.17, 0]}><cylinderGeometry args={[0.065, 0.075, 0.12, 10]} /><meshStandardMaterial color="#fde8d7" /></mesh>
            {/* 雙腿與靴子 */}
            <group ref={legL} position={[-0.1, -0.36, 0]}>
              <mesh position={[0, -0.1, 0]}><cylinderGeometry args={[0.058, 0.05, 0.22, 8]} /><meshStandardMaterial color={pr.body} /></mesh>
              <mesh position={[0, -0.22, 0.03]}><boxGeometry args={[0.095, 0.065, 0.15]} /><meshStandardMaterial color="#18181b" /></mesh>
              <mesh position={[0, -0.185, 0.03]}><boxGeometry args={[0.1, 0.022, 0.155]} /><meshStandardMaterial color={pr.accent} /></mesh>
            </group>
            <group ref={legR} position={[0.1, -0.36, 0]}>
              <mesh position={[0, -0.1, 0]}><cylinderGeometry args={[0.058, 0.05, 0.22, 8]} /><meshStandardMaterial color={pr.body} /></mesh>
              <mesh position={[0, -0.22, 0.03]}><boxGeometry args={[0.095, 0.065, 0.15]} /><meshStandardMaterial color="#18181b" /></mesh>
              <mesh position={[0, -0.185, 0.03]}><boxGeometry args={[0.1, 0.022, 0.155]} /><meshStandardMaterial color={pr.accent} /></mesh>
            </group>
            {/* 頭部＋前額立體瀏海＋兩側鬢角（避開 y=0.36 眼罩／假面／眼鏡區）＋基礎髮型 */}
            <mesh position={[0, 0.34, 0.02]} castShadow><sphereGeometry args={[0.2, 14, 14]} /><meshStandardMaterial color="#fde8d7" /></mesh>
            <mesh position={[0, 0.385, -0.02]}><sphereGeometry args={[0.222, 14, 12]} /><meshStandardMaterial color={pr.hair} /></mesh>
            <mesh position={[0, 0.455, 0.125]} rotation={[0.38, 0, 0]}><boxGeometry args={[0.31, 0.072, 0.11]} /><meshStandardMaterial color={pr.hair} /></mesh>
            <mesh position={[-0.185, 0.33, 0.055]}><boxGeometry args={[0.048, 0.16, 0.06]} /><meshStandardMaterial color={pr.hair} /></mesh>
            <mesh position={[0.185, 0.33, 0.055]}><boxGeometry args={[0.048, 0.16, 0.06]} /><meshStandardMaterial color={pr.hair} /></mesh>
            {/* 立體動漫雙眼與眉毛（有眼罩或樂奈異色瞳由專屬零件繪製） */}
            {!pr.blindfold && charId !== 'rana' && (
              <>
                {[-0.068, 0.068].map((ex, idx) => (
                  <group key={idx} position={[ex, 0.345, 0]}>
                    <mesh position={[0, 0, 0.192]}><sphereGeometry args={[0.042, 8, 8]} /><meshBasicMaterial color="#ffffff" /></mesh>
                    <mesh position={[0, 0, 0.206]}><sphereGeometry args={[0.03, 8, 8]} /><meshStandardMaterial color={eyeCol} emissive={eyeCol} emissiveIntensity={0.45} /></mesh>
                    <mesh position={[0, -0.003, 0.214]}><sphereGeometry args={[0.017, 6, 6]} /><meshBasicMaterial color="#111827" /></mesh>
                    <mesh position={[-0.012, 0.012, 0.218]}><sphereGeometry args={[0.008, 6, 6]} /><meshBasicMaterial color="#ffffff" /></mesh>
                    <mesh position={[0, 0.056, 0.196]}><boxGeometry args={[0.055, 0.014, 0.014]} /><meshBasicMaterial color="#1e1b2e" /></mesh>
                  </group>
                ))}
              </>
            )}
            {pr.shortHair ? (
              <>
                <mesh position={[0, 0.56, 0.02]} rotation={[0.2, 0, 0]}><coneGeometry args={[0.1, 0.2, 5]} /><meshStandardMaterial color={pr.hair} /></mesh>
                <mesh position={[-0.12, 0.52, 0.04]} rotation={[0.1, 0, 0.45]}><coneGeometry args={[0.08, 0.18, 5]} /><meshStandardMaterial color={pr.hair} /></mesh>
                <mesh position={[0.12, 0.52, 0.04]} rotation={[0.1, 0, -0.45]}><coneGeometry args={[0.08, 0.18, 5]} /><meshStandardMaterial color={pr.hair} /></mesh>
                <mesh position={[0.06, 0.43, 0.17]} rotation={[0.35, 0, -0.2]}><coneGeometry args={[0.06, 0.16, 4]} /><meshStandardMaterial color={pr.hair} /></mesh>
              </>
            ) : (
              <group ref={animC}>
                <mesh position={[-0.16, 0.26, 0.08]} rotation={[0.1, 0, 0.12]}><coneGeometry args={[0.055, 0.26, 6]} /><meshStandardMaterial color={pr.hair} /></mesh>
                <mesh position={[0.16, 0.26, 0.08]} rotation={[0.1, 0, -0.12]}><coneGeometry args={[0.055, 0.26, 6]} /><meshStandardMaterial color={pr.hair} /></mesh>
                <mesh position={[0, pr.bobHair ? 0.24 : 0.14, -0.16]} rotation={[0.14, 0, 0]}><coneGeometry args={[0.21, pr.bobHair ? 0.34 : 0.56, 10]} /><meshStandardMaterial color={pr.hair} /></mesh>
                {pr.twintails && (
                  <>
                    <mesh position={[-0.22, 0.22, -0.04]} rotation={[0, 0, 0.22]}><coneGeometry args={[0.075, 0.44, 8]} /><meshStandardMaterial color={pr.hair} /></mesh>
                    <mesh position={[0.22, 0.22, -0.04]} rotation={[0, 0, -0.22]}><coneGeometry args={[0.075, 0.44, 8]} /><meshStandardMaterial color={pr.hair} /></mesh>
                  </>
                )}
              </group>
            )}
            {pr.scar && (
              <mesh position={[0.08, 0.34, 0.2]} rotation={[0, 0, -0.35]}><boxGeometry args={[0.025, 0.11, 0.03]} /><meshStandardMaterial color="#ef4444" emissive="#ef4444" emissiveIntensity={0.35} /></mesh>
            )}
            {pr.huTaoHat && (
              <group position={[0, 0.52, 0]}>
                <mesh><cylinderGeometry args={[0.28, 0.3, 0.05, 16]} /><meshStandardMaterial color="#18181b" /></mesh>
                <mesh position={[0, 0.1, 0]}><cylinderGeometry args={[0.16, 0.2, 0.18, 14]} /><meshStandardMaterial color="#27272a" /></mesh>
                <mesh position={[-0.1, 0.1, 0.17]}><sphereGeometry args={[0.055, 8, 8]} /><meshStandardMaterial color="#ef4444" emissive="#ef4444" emissiveIntensity={0.4} /></mesh>
              </group>
            )}
            {pr.blindfold && (
              <mesh position={[0, 0.36, 0.14]}><boxGeometry args={[0.36, 0.09, 0.18]} /><meshStandardMaterial color="#111827" /></mesh>
            )}
            {pr.prop === 'horns' && (
              <>
                <mesh position={[0.12, 0.6, 0.04]} rotation={[0, 0, -0.25]}><coneGeometry args={[0.05, 0.22, 6]} /><meshStandardMaterial color={pr.hornColor ?? '#d97706'} /></mesh>
                <mesh position={[-0.12, 0.6, 0.04]} rotation={[0, 0, 0.25]}><coneGeometry args={[0.05, 0.22, 6]} /><meshStandardMaterial color={pr.hornColor ?? '#d97706'} /></mesh>
              </>
            )}
            {pr.prop === 'ears' && (
              <>
                <mesh position={[0.14, 0.6, 0]}><coneGeometry args={[0.06, 0.24, 6]} /><meshStandardMaterial color={pr.hair} /></mesh>
                <mesh position={[-0.14, 0.6, 0]}><coneGeometry args={[0.06, 0.24, 6]} /><meshStandardMaterial color={pr.hair} /></mesh>
              </>
            )}
            {charId === 'nijika' && (
              /* 虹夏的呆毛：頭頂一撮三角形的毛，會微微晃動 */
              <mesh position={[0.02, 0.66, 0]} rotation={[0, 0, -0.18]} scale={[1, 1, 0.45]}><coneGeometry args={[0.07, 0.3, 3]} /><meshStandardMaterial color={pr.hair} /></mesh>
            )}
            {pr.prop === 'hat' && (
              <mesh position={[0, 0.62, 0]}><coneGeometry args={[0.26, 0.36, 12]} /><meshStandardMaterial color={pr.body} /></mesh>
            )}
            <AnimeHeadExtras charId={charId} />
            <AnimeBodyExtras charId={charId} />
            <group ref={animA} position={[0.25, 0.06, 0]}>
              <mesh position={[0, -0.12, 0.06]}><boxGeometry args={[0.11, 0.26, 0.12]} /><meshStandardMaterial color={pr.body} /></mesh>
              <mesh position={[0, -0.26, 0.06]}><sphereGeometry args={[0.052, 8, 8]} /><meshStandardMaterial color="#fde8d7" /></mesh>
              {!hideProps && charId === 'hakuri' && <HakuriHeld id={id} />}
              {!hideProps && charId === 'chihiro' && <YokaiSword kind="淵天" />}
              {!hideProps && isBand && <BandInstrument id={charId} />}
              {!hideProps && hasCustomHand && <AnimeHandExtras charId={charId} />}
              {!hideProps && showGenericHand && pr.prop === 'katana' && (
                <group position={[0, -0.26, 0.08]} rotation={[1.05, 0, 0]}>
                  <mesh position={[0, 0.4, 0]}>
                    <boxGeometry args={[0.04, 0.68, 0.07]} />
                    <meshStandardMaterial
                      color={pr.bladeColor ?? pr.accent}
                      emissive={pr.bladeColor ?? pr.accent}
                      emissiveIntensity={pr.bladeColor ? 0.12 : 0.6}
                      metalness={pr.bladeColor ? 0.85 : 0.3}
                      roughness={pr.bladeColor ? 0.2 : 0.4}
                    />
                  </mesh>
                  <mesh position={[0, 0.06, 0]}><boxGeometry args={[0.14, 0.04, 0.14]} /><meshStandardMaterial color="#facc15" /></mesh>
                </group>
              )}
              {!hideProps && showGenericHand && pr.prop === 'spear' && (
                <group position={[0, -0.26, 0.08]} rotation={[1.05, 0, 0]}>
                  <mesh><cylinderGeometry args={[0.025, 0.025, 1.05, 8]} /><meshStandardMaterial color="#18181b" /></mesh>
                  <mesh position={[0, 0.62, 0]}><coneGeometry args={[0.08, 0.28, 5]} /><meshStandardMaterial color={pr.accent} emissive={pr.accent} emissiveIntensity={0.75} /></mesh>
                </group>
              )}
              {!hideProps && showGenericHand && pr.prop === 'bat' && (
                <group position={[0, -0.26, 0.08]} rotation={[1.0, 0, 0]}>
                  <mesh position={[0, 0.24, 0]}><cylinderGeometry args={[0.055, 0.025, 0.66, 10]} /><meshStandardMaterial color="#e2e8f0" emissive={pr.accent} emissiveIntensity={0.45} /></mesh>
                </group>
              )}
              {!hideProps && showGenericHand && pr.prop === 'rifle' && (
                <group position={[0, -0.24, 0.2]}>
                  <mesh><boxGeometry args={[0.08, 0.14, 0.68]} /><meshStandardMaterial color="#18181b" /></mesh>
                  <mesh position={[0, 0.1, -0.05]}><boxGeometry args={[0.05, 0.06, 0.22]} /><meshStandardMaterial color="#ef4444" emissive="#ef4444" emissiveIntensity={0.6} /></mesh>
                </group>
              )}
              {!hideProps && showGenericHand && pr.prop === 'mic' && (
                <group position={[0, -0.26, 0.09]} rotation={[0.7, 0, 0]}>
                  <mesh><cylinderGeometry args={[0.03, 0.025, 0.26, 8]} /><meshStandardMaterial color="#18181b" /></mesh>
                  <mesh position={[0, 0.16, 0]}><sphereGeometry args={[0.075, 10, 10]} /><meshStandardMaterial color={pr.accent} emissive={pr.accent} emissiveIntensity={0.85} /></mesh>
                </group>
              )}
              {!hideProps && charId === 'raloud' && (
                <group position={[0, -0.26, 0.08]} rotation={[0.5, 0, 0]}>
                  {/* 拉羅德：握著麻繩法杖，杖頂掛著立體 3D 木製鐵箍小車輪 */}
                  <mesh position={[0, 0.2, 0]}><cylinderGeometry args={[0.02, 0.02, 0.9, 6]} /><meshStandardMaterial color="#e7e5e4" /></mesh>
                  <group position={[0, 0.78, 0]}>
                    <RaloudWheel3D radius={0.155} tilt={[0.18, 0.44, 0]} autoSpin={2.2} bright />
                  </group>
                </group>
              )}
              {!hideProps && charId === 'miramira' && (
                <group position={[0, -0.26, 0.08]} rotation={[0.38, 0, 0]}>
                  {/* 蜜拉蜜拉：紅色彎鉤法杖（握於掌心、杖頂與彎鉤圓弧無縫相接） */}
                  <mesh position={[0, 0.24, 0]}><cylinderGeometry args={[0.028, 0.028, 0.96, 10]} /><meshStandardMaterial color="#dc2626" emissive="#ef4444" emissiveIntensity={0.55} /></mesh>
                  <mesh position={[0, 0.72, 0.1]} rotation={[0, Math.PI / 2, 0]}><torusGeometry args={[0.1, 0.028, 8, 16, Math.PI * 1.25]} /><meshStandardMaterial color="#dc2626" emissive="#ef4444" emissiveIntensity={0.6} /></mesh>
                  <mesh position={[0, 0.649, 0.171]}><sphereGeometry args={[0.028, 8, 8]} /><meshStandardMaterial color="#dc2626" emissive="#ef4444" emissiveIntensity={0.6} /></mesh>
                </group>
              )}
              {!hideProps && showGenericHand && pr.prop === 'needle' && (
                <group position={[0, -0.26, 0.08]} rotation={[Math.PI / 2 - 0.15, 0, 0]}>
                  <mesh position={[0, 0.22, 0]}><coneGeometry args={[0.04, 0.62, 8]} /><meshStandardMaterial color="#e2e8f0" emissive="#e879f9" emissiveIntensity={0.7} /></mesh>
                </group>
              )}
              {!hideProps && showGenericHand && pr.prop === 'book' && (
                <mesh position={[0, -0.25, 0.12]} rotation={[0.4, 0, 0]}><boxGeometry args={[0.18, 0.22, 0.05]} /><meshStandardMaterial color={pr.accent} emissive={pr.accent} emissiveIntensity={0.35} /></mesh>
              )}
              {!hideProps && showGenericHand && pr.prop === 'orb' && (
                <mesh position={[0, -0.25, 0.14]}><sphereGeometry args={[0.12, 10, 10]} /><meshStandardMaterial color={pr.accent} emissive={pr.accent} emissiveIntensity={0.85} /></mesh>
              )}
            </group>
            <group ref={animB} position={[-0.25, 0.06, 0]}>
              <mesh position={[0, -0.12, 0.04]}><boxGeometry args={[0.11, 0.26, 0.12]} /><meshStandardMaterial color={pr.body} /></mesh>
              <mesh position={[0, -0.26, 0.04]}><sphereGeometry args={[0.052, 8, 8]} /><meshStandardMaterial color="#fde8d7" /></mesh>
              {!hideProps && pr.dualSword && (
                <group position={[0, -0.26, 0.06]} rotation={[1.05, 0, 0]}>
                  <mesh position={[0, 0.32, 0]}><boxGeometry args={[0.036, 0.52, 0.06]} /><meshStandardMaterial color="#f8fafc" emissive={pr.accent} emissiveIntensity={0.45} /></mesh>
                  <mesh position={[0, 0.06, 0]}><boxGeometry args={[0.12, 0.035, 0.12]} /><meshStandardMaterial color="#facc15" /></mesh>
                </group>
              )}
            </group>
            {pr.dualSword && (
              <group position={[0, 0.32, -0.38]}>
                <mesh><sphereGeometry args={[0.16, 12, 12]} /><meshStandardMaterial color="#f8fafc" emissive="#a7f3d0" emissiveIntensity={0.7} transparent opacity={0.9} /></mesh>
                <mesh position={[0, -0.1, -0.14]} rotation={[0.6, 0, 0]}><coneGeometry args={[0.1, 0.26, 8]} /><meshStandardMaterial color="#ecfdf5" transparent opacity={0.8} /></mesh>
              </group>
            )}
            {charId === 'jake' && !preview && <JakeSkateboard id={id} />}
          </group>
        )
      })()}
    </group>
  )
}

/** Subway Surfers Jake 左右特招（懸浮滑板衝刺）時腳下顯現的 3D 塗鴉滑板！ */
function JakeSkateboard({ id }: { id: FighterId }) {
  const ref = useRef<THREE.Group>(null)
  useFrame(({ clock }) => {
    if (!ref.current) return
    const f = useGameStore.getState().fighters[id]
    const onBoard = !!f && f.skill?.def.id === 'jake.side'
    ref.current.visible = onBoard
    if (onBoard) {
      ref.current.rotation.z = Math.sin(clock.elapsedTime * 18) * 0.08
    }
  })
  return (
    <group ref={ref} position={[0, -0.58, 0.04]} visible={false}>
      {/* 黑色防滑砂紙板面＋亮黃紅塗鴉板底 */}
      <mesh position={[0, 0.02, 0]}><boxGeometry args={[0.32, 0.036, 0.96]} /><meshStandardMaterial color="#18181b" roughness={0.85} /></mesh>
      <mesh position={[0, -0.008, 0]}><boxGeometry args={[0.31, 0.025, 0.94]} /><meshStandardMaterial color="#facc15" roughness={0.4} /></mesh>
      <mesh position={[0, -0.022, 0]}><boxGeometry args={[0.2, 0.012, 0.72]} /><meshStandardMaterial color="#ef4444" emissive="#dc2626" emissiveIntensity={0.35} /></mesh>
      {/* 前後上翹板頭板尾（Kicktail） */}
      <mesh position={[0, 0.052, 0.54]} rotation={[-0.36, 0, 0]}><boxGeometry args={[0.29, 0.034, 0.2]} /><meshStandardMaterial color="#18181b" roughness={0.8} /></mesh>
      <mesh position={[0, 0.052, -0.54]} rotation={[0.36, 0, 0]}><boxGeometry args={[0.29, 0.034, 0.2]} /><meshStandardMaterial color="#18181b" roughness={0.8} /></mesh>
      {/* 兩組銀色支架（Trucks）與四顆亮藍滑板輪 */}
      {[-0.28, 0.28].map((z) => (
        <group key={z} position={[0, -0.055, z]}>
          <mesh rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[0.02, 0.02, 0.34, 8]} /><meshStandardMaterial color="#cbd5e1" metalness={0.85} roughness={0.2} /></mesh>
          <mesh position={[-0.17, -0.02, 0]} rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[0.055, 0.055, 0.055, 10]} /><meshStandardMaterial color="#38bdf8" emissive="#0284c7" emissiveIntensity={0.5} /></mesh>
          <mesh position={[0.17, -0.02, 0]} rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[0.055, 0.055, 0.055, 10]} /><meshStandardMaterial color="#38bdf8" emissive="#0284c7" emissiveIntensity={0.5} /></mesh>
        </group>
      ))}
      {/* 板底霓虹懸浮推進光條 */}
      <mesh position={[0, -0.04, 0]}><boxGeometry args={[0.16, 0.014, 0.62]} /><meshBasicMaterial color="#38bdf8" /></mesh>
    </group>
  )
}

/** 漣伯理「藏」抽到什麼，手上就拿什麼（依 zouLast 切換，只顯示對應的那一件） */
const HELD_KEYS = ['淵天', '刳雲', '勾罪', '飛宗', '酌搖', '炸彈', '煙幕', '飛刀', '刀劍'] as const
function heldKey(name: string | undefined): (typeof HELD_KEYS)[number] {
  return HELD_KEYS.find((k) => name?.includes(k)) ?? '刀劍'
}
function HakuriHeld({ id }: { id: FighterId }) {
  const refs = useRef<Record<string, THREE.Group | null>>({})
  useFrame(() => {
    const k = heldKey(zouLast[id]?.name)
    for (const key of HELD_KEYS) { const g = refs.current[key]; if (g) g.visible = key === k }
  })
  const blade = (len: number, color: string, emissive: string, w = 0.04) => (
    <>
      <mesh position={[0, len / 2 + 0.06, 0]}><boxGeometry args={[w, len, 0.07]} /><meshStandardMaterial color={color} emissive={emissive} emissiveIntensity={0.5} metalness={0.8} roughness={0.25} /></mesh>
      <mesh position={[0, 0.06, 0]}><boxGeometry args={[0.14, 0.04, 0.14]} /><meshStandardMaterial color="#facc15" /></mesh>
    </>
  )
  const swordPose = { position: [0, -0.26, 0.08] as [number, number, number], rotation: [1.05, 0, 0] as [number, number, number] }
  const setRef = (k: string) => (g: THREE.Group | null) => { refs.current[k] = g }
  return (
    <>
      <group ref={setRef('淵天')}><YokaiSword kind="淵天" /></group>
      <group ref={setRef('刳雲')} visible={false}><YokaiSword kind="刳雲" /></group>
      <group ref={setRef('勾罪')} {...swordPose} visible={false}>
        {blade(0.72, '#14532d', '#4ade80', 0.05)}
        <mesh position={[0.05, 0.34, 0]} rotation={[0, 0, -0.5]}><coneGeometry args={[0.05, 0.2, 4]} /><meshStandardMaterial color="#84cc16" emissive="#84cc16" emissiveIntensity={0.6} /></mesh>
      </group>
      <group ref={setRef('飛宗')} visible={false}><YokaiSword kind="飛宗" /></group>
      <group ref={setRef('酌搖')} {...swordPose} visible={false}>
        {blade(0.68, '#f9a8d4', '#f472b6')}
        <mesh position={[0.1, 0.1, 0]}><sphereGeometry args={[0.07, 10, 10]} /><meshStandardMaterial color="#d97706" /></mesh>
      </group>
      <group ref={setRef('炸彈')} position={[0, -0.25, 0.14]} visible={false}>
        <mesh><sphereGeometry args={[0.12, 12, 12]} /><meshStandardMaterial color="#111827" /></mesh>
        <mesh position={[0, 0.15, 0]}><cylinderGeometry args={[0.012, 0.012, 0.1, 6]} /><meshStandardMaterial color="#facc15" /></mesh>
        <mesh position={[0, 0.21, 0]}><sphereGeometry args={[0.03, 8, 8]} /><meshStandardMaterial color="#f43f5e" emissive="#f43f5e" emissiveIntensity={1} /></mesh>
      </group>
      <group ref={setRef('煙幕')} position={[0, -0.25, 0.13]} visible={false}>
        <mesh><sphereGeometry args={[0.1, 12, 12]} /><meshStandardMaterial color="#94a3b8" /></mesh>
        <mesh position={[0, 0.11, 0]}><cylinderGeometry args={[0.03, 0.03, 0.05, 8]} /><meshStandardMaterial color="#475569" /></mesh>
      </group>
      <group ref={setRef('飛刀')} {...swordPose} visible={false}>{blade(0.28, '#e2e8f0', '#cbd5e1', 0.05)}</group>
      <group ref={setRef('刀劍')} {...swordPose} visible={false}>{blade(0.62, '#e2e8f0', '#94a3b8')}</group>
    </>
  )
}
