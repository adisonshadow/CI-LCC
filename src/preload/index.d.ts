import type { ChatChunk, ChatMessage } from './index'

export interface AiApi {
  getConfigPublic: () => Promise<{
    baseURL?: string
    model?: string
    hasKey?: boolean
    error?: string
  }>
  saveConfig: (partial: Record<string, string>) => Promise<{ ok: boolean }>
  chatStream: (
    requestId: string,
    messages: ChatMessage[],
    onChunk: (chunk: ChatChunk) => void
  ) => Promise<{ ok: boolean; error?: string }>
}

declare global {
  interface Window {
    ai: AiApi
    electron: { process: { platform: string } }
  }
}

export {}
