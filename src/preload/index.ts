import { contextBridge, ipcRenderer } from 'electron'

export type ChatMessage = { role: string; content: string }

export type ChatChunk = {
  requestId: string
  content?: string
  done?: boolean
  error?: string
}

const aiApi = {
  getConfigPublic: (): Promise<{
    baseURL?: string
    model?: string
    hasKey?: boolean
    error?: string
  }> => ipcRenderer.invoke('ai:get-config-public'),

  saveConfig: (partial: Record<string, string>): Promise<{ ok: boolean }> =>
    ipcRenderer.invoke('ai:save-config', partial),

  chatStream: (
    requestId: string,
    messages: ChatMessage[],
    onChunk: (chunk: ChatChunk) => void
  ): Promise<{ ok: boolean; error?: string }> => {
    const listener = (_event: Electron.IpcRendererEvent, chunk: ChatChunk): void => {
      if (chunk.requestId !== requestId) return
      onChunk(chunk)
      if (chunk.done) {
        ipcRenderer.removeListener('ai:chat-chunk', listener)
      }
    }
    ipcRenderer.on('ai:chat-chunk', listener)
    return ipcRenderer.invoke('ai:chat-stream', { requestId, messages })
  }
}

contextBridge.exposeInMainWorld('ai', aiApi)

contextBridge.exposeInMainWorld('electron', {
  process: { platform: process.platform }
})
