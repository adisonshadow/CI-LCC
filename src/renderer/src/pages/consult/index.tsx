import { useEffect, useState } from 'react'
import { Avatar, Badge, Button, Input, List, Space, Tag, Typography, message } from 'antd'
import { ThreeScene } from '@/components/ThreeScene'
import { consultMessages } from '@/mocks/data'
import { useSceneStore } from '@/stores/sceneStore'
import { streamAssistantReply } from '@/services/ai/chatService'
import { useCaseContext } from '@/hooks/useCaseContext'
import type { ConsultMessage } from '@/types'

const experts = [
  { name: '专家·痕检', role: '痕检', online: true },
  { name: '专家·法医', role: '法医', online: true },
  { name: '专家·刑侦', role: '刑侦', online: false },
  { name: '主办·张伟', role: '刑侦', online: true }
]

export default function ConsultPage(): React.JSX.Element {
  const { caseId, current, sceneEvidences } = useCaseContext()
  const markers = sceneEvidences
  const [msgs, setMsgs] = useState<ConsultMessage[]>(consultMessages)
  const [text, setText] = useState('')
  const [syncView, setSyncView] = useState(true)
  const [seconds, setSeconds] = useState(368)
  const [minutes, setMinutes] = useState('')
  const setFlyTo = useSceneStore((s) => s.setFlyTo)
  const setHighlightIds = useSceneStore((s) => s.setHighlightIds)

  useEffect(() => {
    const t = setInterval(() => setSeconds((s) => s + 1), 1000)
    return () => clearInterval(t)
  }, [])

  useEffect(() => {
    const t = setTimeout(() => {
      setMsgs((m) => [
        ...m,
        {
          id: `auto_${Date.now()}`,
          user: '专家·痕检',
          role: '痕检',
          content: '建议在南门补采足迹，排除第二逃离路线。',
          time: '刚刚'
        }
      ])
    }, 8000)
    return () => clearTimeout(t)
  }, [])

  const mm = String(Math.floor(seconds / 60)).padStart(2, '0')
  const ss = String(seconds % 60).padStart(2, '0')

  return (
    <div>
      <Space style={{ marginBottom: 12 }} wrap>
        <h1 className="page-title" style={{ margin: 0 }}>
          远程专家会商 · {current?.code}
        </h1>
        <Tag color="processing">在线 {experts.filter((e) => e.online).length}</Tag>
        <Tag>时长 {mm}:{ss}</Tag>
        <Button onClick={() => message.success('已发送邀请（Mock）')}>邀请专家</Button>
        <Button type={syncView ? 'primary' : 'default'} onClick={() => setSyncView(!syncView)}>
          {syncView ? '视角同步中' : '自由查看'}
        </Button>
        <Button onClick={() => message.success('会商录制中（Mock）')}>录制</Button>
        <Button danger onClick={() => message.info('会商已结束')}>
          结束会商
        </Button>
      </Space>
      <div className="split-2">
        <div className="page-card" style={{ padding: 0 }}>
          <ThreeScene
            markers={markers}
            height={560}
            onMarkerClick={(id) => {
              const m = markers.find((x) => x.id === id)
              if (m) {
                setHighlightIds([id])
                setFlyTo({ ...m.position, y: m.position.y + 1.5 })
              }
            }}
          />
        </div>
        <div className="page-card" style={{ display: 'flex', flexDirection: 'column', height: 560 }}>
          <Typography.Title level={5}>参会人员</Typography.Title>
          <List
            size="small"
            dataSource={experts}
            renderItem={(item) => (
              <List.Item>
                <Space>
                  <Badge status={item.online ? 'success' : 'default'} />
                  <Avatar size="small">{item.name.slice(-1)}</Avatar>
                  {item.name}
                  <Tag>{item.role}</Tag>
                </Space>
              </List.Item>
            )}
          />
          <Typography.Title level={5}>讨论</Typography.Title>
          <div style={{ flex: 1, overflow: 'auto' }}>
            <List
              size="small"
              dataSource={msgs}
              renderItem={(item) => (
                <List.Item
                  style={{ cursor: item.markerId ? 'pointer' : 'default' }}
                  onClick={() => {
                    if (!item.markerId) return
                    const m = markers.find((x) => x.id === item.markerId)
                    if (m) {
                      setHighlightIds([m.id])
                      setFlyTo({ ...m.position, y: m.position.y + 1.5 })
                    }
                  }}
                >
                  <List.Item.Meta
                    title={`${item.user} · ${item.time}`}
                    description={item.content}
                  />
                </List.Item>
              )}
            />
          </div>
          <Space.Compact style={{ width: '100%', marginTop: 8 }}>
            <Input
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder="输入讨论…"
              onPressEnter={() => {
                if (!text.trim()) return
                setMsgs((m) => [
                  ...m,
                  {
                    id: `m_${Date.now()}`,
                    user: '主办·张伟',
                    role: '刑侦',
                    content: text,
                    time: '现在'
                  }
                ])
                setText('')
              }}
            />
            <Button type="primary">发送</Button>
          </Space.Compact>
          <Button
            block
            style={{ marginTop: 8 }}
            onClick={async () => {
              await streamAssistantReply({
                userText: '请根据会商讨论生成结构化会商纪要',
                caseId,
                pathname: '/consult',
                onChunk: setMinutes,
                onDone: setMinutes
              })
            }}
          >
            AI 生成会商纪要
          </Button>
          {minutes && (
            <Typography.Paragraph style={{ marginTop: 8, fontSize: 12, whiteSpace: 'pre-wrap' }}>
              {minutes}
            </Typography.Paragraph>
          )}
        </div>
      </div>
    </div>
  )
}
