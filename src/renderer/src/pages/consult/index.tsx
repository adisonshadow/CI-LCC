import { useEffect, useState } from 'react'
import { Avatar, Badge, Button, Input, List, Space, Tag, Typography, message } from 'antd'
import { ThreeScene } from '@/components/ThreeScene'
import { SceneWorkbench } from '@/components/SceneWorkbench'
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
  const { caseId, current, scene, sceneEvidences } = useCaseContext()
  const markers = sceneEvidences
  const [msgs, setMsgs] = useState<ConsultMessage[]>(consultMessages)
  const [text, setText] = useState('')
  const [syncView, setSyncView] = useState(true)
  const [seconds, setSeconds] = useState(368)
  const [minutes, setMinutes] = useState('')
  const setFlyTo = useSceneStore((s) => s.setFlyTo)
  const setHighlightIds = useSceneStore((s) => s.setHighlightIds)
  const highlightIds = useSceneStore((s) => s.highlightIds)
  const selectedMarkerId = highlightIds[highlightIds.length - 1] ?? null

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
    <SceneWorkbench
      header={
        <>
          <h1 className="page-title" style={{ margin: 0, flex: 1, minWidth: 0 }}>
            远程专家会商
          </h1>
          <Space wrap>
            <Tag color="processing">在线 {experts.filter((e) => e.online).length}</Tag>
            <Tag>
              时长 {mm}:{ss}
            </Tag>
            <Button onClick={() => message.success('已发送邀请（Mock）')}>邀请专家</Button>
            <Button type={syncView ? 'primary' : 'default'} onClick={() => setSyncView(!syncView)}>
              {syncView ? '视角同步中' : '自由查看'}
            </Button>
            <Button onClick={() => message.success('会商录制中（Mock）')}>录制</Button>
            <Button danger onClick={() => message.info('会商已结束')}>
              结束会商
            </Button>
          </Space>
        </>
      }
      right={{
        title: '会商协作',
        width: 320,
        openTitle: '展开会商面板',
        bodyFlex: true,
        children: (
          <>
            <Typography.Title level={5} style={{ marginTop: 0, flexShrink: 0 }}>
              参会人员
            </Typography.Title>
            <List
              size="small"
              style={{ flexShrink: 0 }}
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
            <Typography.Title level={5} style={{ flexShrink: 0 }}>
              讨论
            </Typography.Title>
            <div style={{ flex: 1, overflow: 'auto', minHeight: 0 }}>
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
            <Space.Compact style={{ width: '100%', marginTop: 8, flexShrink: 0 }}>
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
              style={{ marginTop: 8, flexShrink: 0 }}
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
              <Typography.Paragraph
                style={{ marginTop: 8, fontSize: 12, whiteSpace: 'pre-wrap', flexShrink: 0 }}
              >
                {minutes}
              </Typography.Paragraph>
            )}
          </>
        )
      }}
    >
      <ThreeScene
        markers={markers}
        height="100%"
        modelType={scene?.modelType}
        modelSrc={scene?.modelType === 'lcc-scan' ? scene?.lccSrc : scene?.modelSrc}
        selectedMarkerId={selectedMarkerId}
        onMarkerClick={(id) => {
          const m = markers.find((x) => x.id === id)
          if (m) {
            setHighlightIds([id])
            setFlyTo({ ...m.position, y: m.position.y + 1.5 })
          }
        }}
      />
    </SceneWorkbench>
  )
}
