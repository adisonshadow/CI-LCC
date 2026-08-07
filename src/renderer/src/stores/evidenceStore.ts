import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { evidences as seedEvidences } from '@/mocks/data'
import { removeImagesByEvidence } from '@/utils/evidenceImageStore'
import type { Evidence } from '@/types'

const STORAGE_KEY = 'ai3d-evidences-v1'

interface EvidenceStore {
  /** 运行时可增删的物证列表（初始来自 mock，变更会持久化） */
  evidences: Evidence[]
  addEvidence: (evidence: Evidence) => void
  /** 从列表移除并清理该物证下 IndexedDB 图片 */
  removeEvidence: (id: string) => Promise<void>
  updateEvidence: (id: string, patch: Partial<Evidence>) => void
  /** 恢复为 mock 初始数据（调试用） */
  resetToSeed: () => void
}

/**
 * 物证可变数据源。页面通过 useCaseContext / 本 store 读写；
 * 使用 localStorage 持久化，刷新后保留打点位置、新增与删除。
 */
export const useEvidenceStore = create<EvidenceStore>()(
  persist(
    (set) => ({
      evidences: seedEvidences.map((e) => ({ ...e })),
      addEvidence: (evidence) =>
        set((s) => ({
          evidences: [evidence, ...s.evidences.filter((x) => x.id !== evidence.id)]
        })),
      removeEvidence: async (id) => {
        set((s) => ({ evidences: s.evidences.filter((x) => x.id !== id) }))
        try {
          await removeImagesByEvidence(id)
        } catch {
          // 图片清理失败不回滚列表删除
        }
      },
      updateEvidence: (id, patch) =>
        set((s) => ({
          evidences: s.evidences.map((x) => (x.id === id ? { ...x, ...patch } : x))
        })),
      resetToSeed: () => set({ evidences: seedEvidences.map((e) => ({ ...e })) })
    }),
    {
      name: STORAGE_KEY,
      // 只持久化 evidences，不存函数
      partialize: (s) => ({ evidences: s.evidences })
    }
  )
)
