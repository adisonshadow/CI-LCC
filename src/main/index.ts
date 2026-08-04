import { app, BrowserWindow, ipcMain, shell } from 'electron'
import { join } from 'path'
import { readFileSync, writeFileSync, existsSync } from 'fs'

export interface AiConfig {
  baseURL: string
  model: string
  apiKey: string
  systemPrompt: string
}

const isDev = !app.isPackaged

function getConfigPath(): string {
  if (isDev) {
    return join(process.cwd(), 'config', 'ai.config.json')
  }
  return join(process.resourcesPath, 'config', 'ai.config.json')
}

function loadAiConfig(): AiConfig {
  const path = getConfigPath()
  if (!existsSync(path)) {
    throw new Error(`AI 配置文件不存在: ${path}`)
  }
  return JSON.parse(readFileSync(path, 'utf-8')) as AiConfig
}

function createWindow(): void {
  const mainWindow = new BrowserWindow({
    width: 1440,
    height: 900,
    minWidth: 1200,
    minHeight: 720,
    show: false,
    // title: '公安刑侦智能数字孪生现场',
    backgroundColor: '#050608',
    // macOS：保留红黄绿按钮，隐藏原生标题文字，让渲染层铺满到顶部边缘
    // 以便在 Header 内、红黄绿按钮之后渲染 Go Back / Go Forward
    titleBarStyle: process.platform === 'darwin' ? 'hidden' : 'default',
    trafficLightPosition: process.platform === 'darwin' ? { x: 16, y: 22 } : undefined,
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      sandbox: false,
      contextIsolation: true,
      nodeIntegration: false
    }
  })

  mainWindow.on('ready-to-show', () => {
    mainWindow.show()
  })

  mainWindow.webContents.setWindowOpenHandler((details) => {
    shell.openExternal(details.url)
    return { action: 'deny' }
  })

  if (isDev && process.env['ELECTRON_RENDERER_URL']) {
    mainWindow.loadURL(process.env['ELECTRON_RENDERER_URL'])
  } else {
    mainWindow.loadFile(join(__dirname, '../renderer/index.html'))
  }
}

async function streamChat(
  messages: Array<{ role: string; content: string }>,
  eventSender: Electron.WebContents,
  requestId: string
): Promise<void> {
  const config = loadAiConfig()
  const base = config.baseURL.replace(/\/$/, '')
  const url = `${base}/chat/completions`

  const res = await fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${config.apiKey}`
    },
    body: JSON.stringify({
      model: config.model,
      messages: [{ role: 'system', content: config.systemPrompt }, ...messages],
      stream: true,
      thinking: { type: 'disabled' }
    })
  })

  if (!res.ok) {
    const text = await res.text()
    throw new Error(`DeepSeek ${res.status}: ${text.slice(0, 200)}`)
  }

  if (!res.body) {
    throw new Error('响应无 body')
  }

  const reader = res.body.getReader()
  const decoder = new TextDecoder()
  let buffer = ''

  while (true) {
    const { done, value } = await reader.read()
    if (done) break
    buffer += decoder.decode(value, { stream: true })
    const lines = buffer.split('\n')
    buffer = lines.pop() || ''

    for (const line of lines) {
      const trimmed = line.trim()
      if (!trimmed || !trimmed.startsWith('data:')) continue
      const data = trimmed.slice(5).trim()
      if (data === '[DONE]') {
        eventSender.send('ai:chat-chunk', { requestId, done: true })
        return
      }
      try {
        const json = JSON.parse(data) as {
          choices?: Array<{ delta?: { content?: string } }>
        }
        const content = json.choices?.[0]?.delta?.content
        if (content) {
          eventSender.send('ai:chat-chunk', { requestId, content, done: false })
        }
      } catch {
        // ignore
      }
    }
  }
  eventSender.send('ai:chat-chunk', { requestId, done: true })
}

app.whenReady().then(() => {
  if (process.platform === 'win32') {
    app.setAppUserModelId('com.demo.ai3d.criminal')
  }

  ipcMain.handle('ai:get-config-public', () => {
    try {
      const c = loadAiConfig()
      return {
        baseURL: c.baseURL,
        model: c.model,
        hasKey: Boolean(c.apiKey && !c.apiKey.includes('your-deepseek'))
      }
    } catch (e) {
      return { error: String(e) }
    }
  })

  ipcMain.handle('ai:save-config', (_e, partial: Partial<AiConfig>) => {
    const path = getConfigPath()
    const current = loadAiConfig()
    const next = { ...current, ...partial }
    writeFileSync(path, JSON.stringify(next, null, 2), 'utf-8')
    return { ok: true }
  })

  ipcMain.handle(
    'ai:chat-stream',
    async (
      event,
      payload: { requestId: string; messages: Array<{ role: string; content: string }> }
    ) => {
      try {
        await streamChat(payload.messages, event.sender, payload.requestId)
        return { ok: true }
      } catch (err) {
        const message = err instanceof Error ? err.message : String(err)
        event.sender.send('ai:chat-chunk', {
          requestId: payload.requestId,
          done: true,
          error: message
        })
        return { ok: false, error: message }
      }
    }
  )

  createWindow()

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow()
  })
})

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit()
})
