import { useEffect, useState } from 'react'
import { Button, Input, List, Space, Typography, message } from 'antd'
import { ThreeScene } from '@/components/ThreeScene'
import { presentationNodes } from '@/mocks/data'
import { useSceneStore } from '@/stores/sceneStore'
import { streamAssistantReply } from '@/services/ai/chatService'
import { useCaseContext } from '@/hooks/useCaseContext'
import type { PresentationNode } from '@/types'

export default function PresentationPage(): React.JSX.Element {
  const { caseId, current, sceneEvidences, deductionPath } = useCaseContext()
  const markers = sceneEvidences
  const [nodes, setNodes] = useState<PresentationNode[]>(presentationNodes)
  const [idx, setIdx] = useState(0)
  const [playing, setPlaying] = useState(false)
  const [scriptPanel, setScriptPanel] = useState(true)
  const setFlyTo = useSceneStore((s) => s.setFlyTo)
  const setCameraMode = useSceneStore((s) => s.setCameraMode)

  const applyNode = (node: PresentationNode): void => {
    if (node.camera === 'overview') {
      setCameraMode('top')
      setFlyTo({ x: 0, y: 8, z: 0 })
    } else if (node.camera === 'center') {
      setCameraMode('orbit')
      setFlyTo({ x: 2, y: 2, z: -1 })
    } else if (node.camera === 'evidence') {
      setCameraMode('orbit')
      setFlyTo(markers[0] ? { ...markers[0].position, y: 2 } : { x: 0, y: 2, z: 0 })
    } else {
      setCameraMode('orbit')
      setFlyTo({ x: -4, y: 2, z: 3 })
    }
  }

  useEffect(() => {
    applyNode(nodes[idx])
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [idx])

  useEffect(() => {
    if (!playing) return
    const t = setInterval(() => {
      setIdx((i) => {
        if (i >= nodes.length - 1) {
          setPlaying(false)
          return i
        }
        return i + 1
      })
    }, 3500)
    return () => clearInterval(t)
  }, [playing, nodes.length])

  return (
    <div style={{ position: 'relative', margin: -16, height: 'calc(100vh - 64px)' }}>
      <div
        style={{
          position: 'absolute',
          top: 12,
          left: 16,
          right: 16,
          zIndex: 2,
          display: 'flex',
          justifyContent: 'space-between'
        }}
      >
        <Typography.Title level={4} style={{ margin: 0, color: '#e8edf7' }}>
          可视化示证 · {current?.code}
        </Typography.Title>
        <Space>
          <Button onClick={() => message.success('已导出离线示证包（Demo 模拟）')}>
            导出离线包
          </Button>
          <Button onClick={() => message.success('已导出演示视频（Demo 模拟）')}>导出视频</Button>
          <Button onClick={() => setScriptPanel(!scriptPanel)}>
            {scriptPanel ? '收起脚本' : '展开脚本'}
          </Button>
        </Space>
      </div>
      <ThreeScene markers={markers} walkPath={deductionPath} height="100%" />
      <div
        style={{
          position: 'absolute',
          left: 16,
          bottom: 24,
          zIndex: 2,
          padding: 12,
          borderRadius: 8,
          background: 'rgba(11,14,20,0.92)',
          border: '1px solid #1e2533'
        }}
      >
        <Space>
          <Button disabled={idx === 0} onClick={() => setIdx((i) => i - 1)}>
            上一步
          </Button>
          <Button type="primary" onClick={() => setPlaying(!playing)}>
            {playing ? '暂停' : '播放'}
          </Button>
          <Button disabled={idx >= nodes.length - 1} onClick={() => setIdx((i) => i + 1)}>
            下一步
          </Button>
          <Button size="small" onClick={() => setIdx(0)}>
            现场概览
          </Button>
          <Button size="small" onClick={() => setIdx(1)}>
            中心现场
          </Button>
          <Button size="small" onClick={() => setIdx(2)}>
            证据分布
          </Button>
          <Button size="small" onClick={() => setIdx(3)}>
            作案动线
          </Button>
        </Space>
        <div style={{ marginTop: 8, fontSize: 12, color: '#9aa8c0', maxWidth: 420 }}>
          {nodes[idx]?.script}
        </div>
      </div>
      {scriptPanel && (
        <div
          style={{
            position: 'absolute',
            right: 0,
            top: 56,
            bottom: 0,
            width: 320,
            zIndex: 2,
            background: 'rgba(11,14,20,0.96)',
            borderLeft: '1px solid #1e2533',
            padding: 12,
            overflow: 'auto'
          }}
        >
          <Space style={{ marginBottom: 8 }}>
            <Typography.Text strong>示证脚本</Typography.Text>
            <Button
              size="small"
              onClick={async () => {
                await streamAssistantReply({
                  userText: '请生成标准汇报脚本与讲解词',
                  caseId,
                  pathname: '/presentation',
                  onChunk: () => undefined,
                  onDone: (full) => {
                    setNodes((n) =>
                      n.map((node, i) => (i === idx ? { ...node, script: full.slice(0, 120) } : node))
                    )
                    message.success('脚本已更新')
                  }
                })
              }}
            >
              AI 生成
            </Button>
          </Space>
          <List
            dataSource={nodes}
            renderItem={(item, i) => (
              <List.Item
                style={{
                  cursor: 'pointer',
                  background: i === idx ? '#152238' : undefined,
                  borderRadius: 6,
                  padding: 8
                }}
                onClick={() => setIdx(i)}
              >
                <List.Item.Meta
                  title={item.title}
                  description={
                    <Input.TextArea
                      rows={2}
                      value={item.script}
                      onChange={(e) => {
                        const v = e.target.value
                        setNodes((list) =>
                          list.map((n, j) => (j === i ? { ...n, script: v } : n))
                        )
                      }}
                    />
                  }
                />
              </List.Item>
            )}
          />
        </div>
      )}
    </div>
  )
}
