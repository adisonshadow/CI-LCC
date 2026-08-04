import { create } from 'zustand'
import { getScenesByCase } from '@/mocks/data'

interface CaseStore {
  /** 未选案件时为 null，工作台可进入；办案区需已选 */
  currentCaseId: string | null
  currentSceneId: string | null
  stageFilter: '全部' | '勘查中' | '研判中' | '已结案'
  search: string
  setCurrentCaseId: (id: string | null) => void
  setCurrentSceneId: (id: string | null) => void
  /** 进入办案区：锁定案件并默认首个现场 */
  enterCase: (caseId: string, sceneId?: string) => void
  /** 返回工作台 */
  leaveCase: () => void
  setStageFilter: (f: CaseStore['stageFilter']) => void
  setSearch: (s: string) => void
}

export const useCaseStore = create<CaseStore>((set) => ({
  currentCaseId: null,
  currentSceneId: null,
  stageFilter: '全部',
  search: '',
  setCurrentCaseId: (id) => set({ currentCaseId: id }),
  setCurrentSceneId: (id) => set({ currentSceneId: id }),
  enterCase: (caseId, sceneId) => {
    const scenes = getScenesByCase(caseId)
    const sid = sceneId ?? scenes[0]?.id ?? null
    set({ currentCaseId: caseId, currentSceneId: sid })
  },
  leaveCase: () => set({ currentCaseId: null, currentSceneId: null }),
  setStageFilter: (stageFilter) => set({ stageFilter }),
  setSearch: (search) => set({ search })
}))
