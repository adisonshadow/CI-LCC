import { useMemo } from 'react'
import { useCaseStore } from '@/stores/caseStore'
import { useEvidenceStore } from '@/stores/evidenceStore'
import {
  getCaseById,
  getDeductionPath,
  getSceneById,
  getScenesByCase
} from '@/mocks/data'

/** 办案区当前案件 / 现场上下文 */
export function useCaseContext() {
  const currentCaseId = useCaseStore((s) => s.currentCaseId)!
  const currentSceneId = useCaseStore((s) => s.currentSceneId)
  const setCurrentSceneId = useCaseStore((s) => s.setCurrentSceneId)
  const evidences = useEvidenceStore((s) => s.evidences)

  const current = getCaseById(currentCaseId)
  const scenes = useMemo(() => getScenesByCase(currentCaseId), [currentCaseId])
  const scene =
    (currentSceneId ? getSceneById(currentSceneId) : undefined) ??
    scenes.find((s) => s.role === '中心现场') ??
    scenes[0]

  const sceneEvidences = useMemo(
    () => (scene ? evidences.filter((e) => e.sceneId === scene.id) : []),
    [evidences, scene]
  )
  const caseEvidences = useMemo(
    () => evidences.filter((e) => e.caseId === currentCaseId),
    [evidences, currentCaseId]
  )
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
