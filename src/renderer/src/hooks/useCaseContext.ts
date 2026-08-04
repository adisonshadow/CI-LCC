import { useMemo } from 'react'
import { useCaseStore } from '@/stores/caseStore'
import {
  getCaseById,
  getDeductionPath,
  getEvidencesByCase,
  getEvidencesByScene,
  getSceneById,
  getScenesByCase
} from '@/mocks/data'

/** 办案区当前案件 / 现场上下文 */
export function useCaseContext() {
  const currentCaseId = useCaseStore((s) => s.currentCaseId)!
  const currentSceneId = useCaseStore((s) => s.currentSceneId)
  const setCurrentSceneId = useCaseStore((s) => s.setCurrentSceneId)

  const current = getCaseById(currentCaseId)
  const scenes = useMemo(() => getScenesByCase(currentCaseId), [currentCaseId])
  const scene =
    (currentSceneId ? getSceneById(currentSceneId) : undefined) ??
    scenes.find((s) => s.role === '中心现场') ??
    scenes[0]

  const sceneEvidences = useMemo(
    () => (scene ? getEvidencesByScene(scene.id) : []),
    [scene]
  )
  const caseEvidences = useMemo(() => getEvidencesByCase(currentCaseId), [currentCaseId])
  const deductionPath = useMemo(
    () => getDeductionPath(currentCaseId, scene?.id),
    [currentCaseId, scene?.id]
  )

  return {
    caseId: currentCaseId,
    current,
    scenes,
    scene,
    sceneId: scene?.id ?? null,
    setCurrentSceneId,
    sceneEvidences,
    caseEvidences,
    deductionPath
  }
}
