import { useFrame } from '@react-three/fiber'
import { useEffect, useRef } from 'react'
import * as THREE from 'three'
import { activeUltTelegraphs } from '../game/combat/UltimateTriggerHitboxEvaluator'
import { UltimateTriggerTelegraphVisualizer } from '../game/combat/UltimateTriggerTelegraphVisualizer'
import { useGameStore } from '../game/store'
import { ultCinematicStage } from '../game/ultCinematicStage'

const _worldPos = new THREE.Vector3()

/**
 * 主舞台大招起手判定預警範圍 3D 圖層（UltTriggerTelegraphLayer）：
 * 將模擬層註冊的 `activeUltTelegraphs` 同步至預配置的零記憶體配置幾何池，
 * 特寫期間或進入 `FULL_SWAP` 獨立雙場景時自動隱藏。
 */
export function UltTriggerTelegraphLayer() {
  const groupRef = useRef<THREE.Group>(null)
  const visRef = useRef<UltimateTriggerTelegraphVisualizer | null>(null)

  useEffect(() => {
    const grp = groupRef.current
    if (!grp) return
    const viz = new UltimateTriggerTelegraphVisualizer(grp)
    visRef.current = viz
    return () => {
      visRef.current = null
      viz.dispose()
    }
  }, [])

  useFrame(() => {
    const grp = groupRef.current
    const viz = visRef.current
    if (!grp || !viz) return

    const now = performance.now()
    const cutin = useGameStore.getState().ultCutin
    const inCutin = !!(cutin && now < cutin.until)
    if (inCutin || ultCinematicStage.shouldHideMainStage(now) || activeUltTelegraphs.size === 0) {
      grp.visible = false
      if (viz.activeSlotCount > 0) viz.releaseUnused(activeUltTelegraphs)
      return
    }

    grp.visible = true
    viz.releaseUnused(activeUltTelegraphs)
    activeUltTelegraphs.forEach((tg) => {
      _worldPos.set(tg.x, tg.y, 0)
      viz.syncTelegraph(tg.ownerId, _worldPos, tg.facingSign, tg.spec, tg.progressRatio, tg.isActiveHitboxFrame, tg.colorHex)
    })
  })

  return <group ref={groupRef} visible={false} />
}
