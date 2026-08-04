import { useEffect, useMemo, useState } from 'react'
import { useLocation } from 'react-router-dom'
import { Avatar, Button, Flex, Space, Tooltip, Typography } from 'antd'
import {
  CloseOutlined,
  ExpandOutlined,
  RobotOutlined,
  CompressOutlined,
  AudioOutlined
} from '@ant-design/icons'
import { Bubble, Prompts, Sender, Welcome } from '@ant-design/x'
import { useUiStore } from '@/stores/uiStore'
import { useCaseStore } from '@/stores/caseStore'
import { useSceneStore } from '@/stores/sceneStore'
import { dispatchUserInput, getCommandsForPath } from '@/services/ai/pageCommands'
import { streamAssistantReply } from '@/services/ai/chatService'
import styles from './AIAssistant.module.css'

interface Msg {
  id: string
  role: 'user' | 'assistant'
  content: string
  fallback?: boolean
}

export function AIAssistant(): React.JSX.Element {
  const location = useLocation()
  const { aiMode, setAiMode } = useUiStore()
  const caseId = useCaseStore((s) => s.currentCaseId) ?? ''
  const localAiLines = useSceneStore((s) => s.localAiLines)
  const [messages, setMessages] = useState<Msg[]>([])
  const [input, setInput] = useState('')
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    ;(window as unknown as { __currentCaseId?: string }).__currentCaseId = caseId || undefined
  }, [caseId])

  const commands = useMemo(() => getCommandsForPath(location.pathname), [location.pathname])

  const handleSend = async (text: string, commandId?: string): Promise<void> => {
    const value = text.trim()
    if (!value && !commandId) return
    const display = commandId
      ? commands.find((c) => c.id === commandId)?.label ?? value
      : value
    setMessages((m) => [...m, { id: `u_${Date.now()}`, role: 'user', content: display }])
    setInput('')

    const result = dispatchUserInput(value || display, location.pathname, { commandId })
    if (result.kind === 'local') {
      setMessages((m) => [
        ...m,
        { id: `a_${Date.now()}`, role: 'assistant', content: result.message }
      ])
      return
    }

    setLoading(true)
    const id = `a_${Date.now()}`
    setMessages((m) => [...m, { id, role: 'assistant', content: '' }])
    await streamAssistantReply({
      userText: result.prompt,
      caseId,
      pathname: location.pathname,
      onChunk: (full) => {
        setMessages((m) => m.map((x) => (x.id === id ? { ...x, content: full } : x)))
      },
      onDone: (full, fromFallback) => {
        setMessages((m) =>
          m.map((x) => (x.id === id ? { ...x, content: full, fallback: fromFallback } : x))
        )
        setLoading(false)
      }
    })
  }

  if (aiMode === 'collapsed') {
    return (
      <Tooltip title="智能刑侦助手" placement="left">
        <button type="button" className={styles.fab} onClick={() => setAiMode('mini')}>
          <RobotOutlined />
        </button>
      </Tooltip>
    )
  }

  if (aiMode === 'mini') {
    return (
      <div className={`${styles.panel} ${styles.mini}`}>
        <div className={styles.miniHeader}>
          <Space>
            <RobotOutlined />
            <Typography.Text strong>智能刑侦助手</Typography.Text>
          </Space>
          <Space>
            <Button
              type="text"
              size="small"
              icon={<ExpandOutlined />}
              onClick={() => setAiMode('full')}
            />
            <Button
              type="text"
              size="small"
              icon={<CompressOutlined />}
              onClick={() => setAiMode('collapsed')}
            />
          </Space>
        </div>
        <div className={styles.miniBody}>
          {(localAiLines.length ? localAiLines : ['待命中：可语音/文字提问，或点快捷指令']).map(
            (line, i) => (
              <div key={i} className={styles.miniLine}>
                {line}
              </div>
            )
          )}
        </div>
        <Prompts
          items={commands.slice(0, 4).map((c) => ({ key: c.id, label: c.label }))}
          onItemClick={(info) =>
            handleSend(String(info.data.label ?? ''), String(info.data.key))
          }
          className={styles.prompts}
        />
        <Sender
          value={input}
          onChange={setInput}
          onSubmit={(msg) => handleSend(msg)}
          loading={loading}
          placeholder="提问或输入指令…"
          prefix={
            <Button
              type="text"
              icon={<AudioOutlined />}
              onClick={() => setInput('高亮所有血迹点位')}
            />
          }
        />
      </div>
    )
  }

  return (
    <div className={`${styles.panel} ${styles.full}`}>
      <div className={styles.fullHeader}>
        <Space>
          <Avatar icon={<RobotOutlined />} style={{ background: '#1d4ed8' }} />
          <div>
            <Typography.Text strong>智能刑侦助手</Typography.Text>
            <div className={styles.sub}>DeepSeek V4 · IPC 代理</div>
          </div>
        </Space>
        <Button type="text" icon={<CloseOutlined />} onClick={() => setAiMode('mini')} />
      </div>
      <div className={styles.fullBody}>
        {messages.length === 0 ? (
          <Welcome
            icon={<RobotOutlined />}
            title="刑侦现场智能助手"
            description="支持快捷操控 3D 场景，或 /ask 进行案情问答。"
          />
        ) : (
          <Bubble.List
            items={messages.map((m) => ({
              key: m.id,
              role: m.role === 'user' ? 'user' : 'ai',
              content: m.content + (m.fallback ? '\n\n（已切换本地演示回复）' : ''),
              loading: loading && m.role === 'assistant' && !m.content
            }))}
          />
        )}
      </div>
      <Flex vertical gap={8} className={styles.fullFooter}>
        <Prompts
          items={commands.map((c) => ({ key: c.id, label: c.label }))}
          onItemClick={(info) =>
            handleSend(String(info.data.label ?? ''), String(info.data.key))
          }
        />
        <Sender
          value={input}
          onChange={setInput}
          onSubmit={(msg) => handleSend(msg)}
          loading={loading}
          placeholder="输入问题，或 /ask 强制走模型…"
        />
      </Flex>
    </div>
  )
}

export default AIAssistant
