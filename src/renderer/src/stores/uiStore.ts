import { create } from 'zustand'

export type AiPanelMode = 'collapsed' | 'mini' | 'full'

interface UiStore {
  siderCollapsed: boolean
  aiMode: AiPanelMode
  notificationsOpen: boolean
  setSiderCollapsed: (v: boolean) => void
  setAiMode: (m: AiPanelMode) => void
  setNotificationsOpen: (v: boolean) => void
}

export const useUiStore = create<UiStore>((set) => ({
  siderCollapsed: false,
  aiMode: 'collapsed',
  notificationsOpen: false,
  setSiderCollapsed: (siderCollapsed) => set({ siderCollapsed }),
  setAiMode: (aiMode) => set({ aiMode }),
  setNotificationsOpen: (notificationsOpen) => set({ notificationsOpen })
}))
