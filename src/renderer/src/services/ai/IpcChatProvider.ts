/**
 * Custom chat provider bridge: renderer never holds apiKey.
 * Streaming is forwarded via preload IPC to Electron main → DeepSeek OpenAI-compatible API.
 * Ant Design X UI uses chatService.streamAssistantReply which shares this transport.
 */
export class IpcChatProvider {
  async stream(
    messages: Array<{ role: string; content: string }>,
    handlers: {
      onChunk: (text: string) => void
      onError: (err: string) => void
      onDone: () => void
    }
  ): Promise<void> {
    if (!window.ai?.chatStream) {
      handlers.onError('AI bridge unavailable')
      handlers.onDone()
      return
    }
    const requestId = `ipc_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`
    let full = ''
    await window.ai.chatStream(requestId, messages, (chunk) => {
      if (chunk.error) {
        handlers.onError(chunk.error)
        handlers.onDone()
        return
      }
      if (chunk.content) {
        full += chunk.content
        handlers.onChunk(full)
      }
      if (chunk.done) handlers.onDone()
    })
  }
}

export const ipcChatProvider = new IpcChatProvider()
