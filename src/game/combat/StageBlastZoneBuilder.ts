import * as THREE from 'three'

export interface StageBoundarySpec {
  stageHalfWidth: number
  stageFloorY: number
  leftBlastX: number
  rightBlastX: number
  topBlastY: number
  bottomBlastY: number
  /** 攝影機允許追蹤的最大範圍（比死亡線內縮，讓場外放大鏡有發揮空間） */
  cameraClampMinX: number
  cameraClampMaxX: number
  cameraClampMinY: number
  cameraClampMaxY: number
}

/**
 * 依據主舞台平台半寬與角色身高，自動生成比例協調的死亡線與攝影機邊界
 */
export function buildProportionalStageBoundaries(
  stageHalfWidth: number,
  stageFloorY = 0,
  fighterHeight = 1.75,
  isLargeFreeForAllStage = false,
): StageBoundarySpec {
  const sideMargin = fighterHeight * (isLargeFreeForAllStage ? 6.2 : 5.4)
  const topMargin = fighterHeight * (isLargeFreeForAllStage ? 10.5 : 8.8)
  const bottomMargin = fighterHeight * (isLargeFreeForAllStage ? 7.5 : 6.4)

  const leftBlastX = -(stageHalfWidth + sideMargin)
  const rightBlastX = stageHalfWidth + sideMargin
  const topBlastY = stageFloorY + topMargin
  const bottomBlastY = stageFloorY - bottomMargin

  const camInset = fighterHeight * 2.2

  return {
    stageHalfWidth,
    stageFloorY,
    leftBlastX,
    rightBlastX,
    topBlastY,
    bottomBlastY,
    cameraClampMinX: leftBlastX + camInset,
    cameraClampMaxX: rightBlastX - camInset,
    cameraClampMinY: bottomBlastY + camInset * 0.85,
    cameraClampMaxY: topBlastY - camInset,
  }
}

/**
 * 在主場地中繪製半透明線框（紅色死亡線外框 + 青色攝影機邊界內框），便於除錯模式直接確認比例
 */
export function createStageBoundaryDebugHelper(
  spec: StageBoundarySpec,
  mainStageGroup: THREE.Group,
): THREE.Group {
  const debugGroup = new THREE.Group()

  const blastW = spec.rightBlastX - spec.leftBlastX
  const blastH = spec.topBlastY - spec.bottomBlastY
  const blastGeom = new THREE.EdgesGeometry(new THREE.PlaneGeometry(blastW, blastH))
  const blastLines = new THREE.LineSegments(
    blastGeom,
    new THREE.LineBasicMaterial({ color: 0xff3355 }),
  )
  blastLines.position.set(
    (spec.leftBlastX + spec.rightBlastX) * 0.5,
    (spec.bottomBlastY + spec.topBlastY) * 0.5,
    0,
  )

  const camW = spec.cameraClampMaxX - spec.cameraClampMinX
  const camH = spec.cameraClampMaxY - spec.cameraClampMinY
  const camGeom = new THREE.EdgesGeometry(new THREE.PlaneGeometry(camW, camH))
  const camLines = new THREE.LineSegments(
    camGeom,
    new THREE.LineBasicMaterial({ color: 0x33eeff }),
  )
  camLines.position.set(
    (spec.cameraClampMinX + spec.cameraClampMaxX) * 0.5,
    (spec.cameraClampMinY + spec.cameraClampMaxY) * 0.5,
    0.05,
  )

  debugGroup.add(blastLines, camLines)
  mainStageGroup.add(debugGroup)
  return debugGroup
}
