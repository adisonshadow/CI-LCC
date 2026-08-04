import { getFallbackReply, buildCaseContextPrompt } from './fallbackTemplates'
import { ipcChatProvider } from './IpcChatProvider'

export async function streamAssistantReply(opts: {
  userText: string
  caseId: string
  pathname: string
  onChunk: (text: string) => void
  onDone: (full: string, fromFallback: boolean) => void
}): Promise<void> {
  const context = buildCaseContextPrompt(opts.caseId, opts.pathname)
  let full = ''
  let failed = false

  try {
    await ipcChatProvider.stream(
      [
        { role: 'user', content: context },
        { role: 'user', content: opts.userText }
      ],
      {
        onChunk: (text) => {
          full = text
          opts.onChunk(full)
        },
        onError: (err) => {
          failed = true
          const fb = `${getFallbackReply(opts.pathname)}\n\n（原因：${err}）`
          full = fb
          opts.onChunk(fb)
          opts.onDone(fb, true)
        },
        onDone: () => {
          if (failed) return
          if (!full.trim()) {
            const fb = getFallbackReply(opts.pathname)
            opts.onChunk(fb)
            opts.onDone(fb, true)
          } else {
            opts.onDone(full, false)
          }
        }
      }
    )
  } catch {
    const fb = `${getFallbackReply(opts.pathname)}\n\n（已切换本地演示回复）`
    opts.onChunk(fb)
    opts.onDone(fb, true)
  }
}
