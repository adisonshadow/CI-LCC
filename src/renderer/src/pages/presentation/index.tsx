import { useEffect, useMemo, useState } from 'react'
import { Button, Input, List, Space, Typography, message } from 'antd'
import { ThreeScene } from '@/components/ThreeScene'
import { SceneWorkbench } from '@/components/SceneWorkbench'
import { getPresentationNodes } from '@/mocks/data'
import { useSceneStore } from '@/stores/sceneStore'
import { streamAssistantReply } from '@/services/ai/chatService'
import { useCaseContext } from '@/hooks/useCaseContext'
import type { PresentationNode } from '@/types'

export default function PresentationPage(): React.JSX.Element {
  const { caseId, current, scene, sceneEvidences, deductionPath } = useCaseContext()
  const markers = sceneEvidences
  const caseNodes = useMemo(() => {
    const base = getPresentationNodes(caseId)
    // 示证镜头按名称对齐当前现场物证（兼容本地持久化里的 mk-* id）
    return base.map((node) => {
      if (!node.evidenceId) return node
      if (sceneEvidences.some((e) => e.id === node.evidenceId)) return node
      const byName = sceneEvidences.find((e) => {
        if (e.name === node.title) return true
        if (node.evidenceId === 'c22-e6') {
          return e.name === '工位旁遗留物' || e.id.startsWith('mk-')
        }
        const titleToName: Record<string, string> = {
          侧门入口: '遗失笔记本底座',
          工位烟头: '工位烟头',
          地面足迹: '地面足迹',
          财务室撬锁: '财务室撬锁痕',
          窗台灰迹: '窗台灰迹',
          现场概览: '遗失笔记本底座',
          作案动线: '地面足迹'
        }
        return e.name === titleToName[String(node.title)]
      })
      return byName ? { ...node, evidenceId: byName.id } : node
    })
  }, [caseId, sceneEvidences])
  const [nodes, setNodes] = useState<PresentationNode[]>(caseNodes)
  const [idx, setIdx] = useState(0)
  const [playing, setPlaying] = useState(false)
  const [selectedMarkerId, setSelectedMarkerId] = useState<string | null>(null)
  const setFlyTo = useSceneStore((s) => s.setFlyTo)
  const setCameraMode = useSceneStore((s) => s.setCameraMode)
  const setHighlightIds = useSceneStore((s) => s.setHighlightIds)

  useEffect(() => {
    setNodes(caseNodes)
    setIdx(0)
    setPlaying(false)
    // 仅切案件时重置进度；物证 id 对齐在下方合并
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [caseId])

  useEffect(() => {
    setNodes((prev) =>
      caseNodes.map((n) => {
        const old = prev.find((p) => p.id === n.id)
        return old ? { ...n, script: old.script } : n
      })
    )
  }, [caseNodes])

  const applyNode = (node: PresentationNode): void => {
    const evidenceId = node.evidenceId
    if (evidenceId) {
      setSelectedMarkerId(evidenceId)
      setHighlightIds([evidenceId])
      const m = markers.find((x) => x.id === evidenceId)
      // 非 LCC：仍用 store flyTo；LCC 由 selectedMarkerId + viewPose 还原视角
      if (scene?.modelType !== 'lcc-scan' && m) {
        setCameraMode('orbit')
        setFlyTo({ ...m.position, y: m.position.y + 1.5 })
      }
      return
    }

    setSelectedMarkerId(null)
    setHighlightIds([])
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
    if (nodes[idx]) applyNode(nodes[idx])
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [idx, nodes])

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

  const jumpLabels = nodes.slice(0, 4)

  return (
    <SceneWorkbench
      header={
        <>
          <h1 className="page-title" style={{ margin: 0, flex: 1, minWidth: 0 }}>
            可视化示证
            {current && (
              <Typography.Text type="secondary" style={{ fontSize: 13, marginLeft: 12, fontWeight: 400 }}>
                {current.code} · {current.name}
              </Typography.Text>
            )}
          </h1>
          <Space wrap>
            <Button onClick={() => message.success('已导出离线示证包（Demo 模拟）')}>
              导出离线包
            </Button>
            <Button onClick={() => message.success('已导出演示视频（Demo 模拟）')}>导出视频</Button>
            <Button disabled={idx === 0} onClick={() => setIdx((i) => i - 1)}>
              上一步
            </Button>
            <Button type="primary" onClick={() => setPlaying(!playing)}>
              {playing ? '暂停' : '播放'}
            </Button>
            <Button disabled={idx >= nodes.length - 1} onClick={() => setIdx((i) => i + 1)}>
              下一步
            </Button>
            {jumpLabels.map((n, i) => (
              <Button key={n.id} size="small" type={idx === i ? 'primary' : 'default'} onClick={() => setIdx(i)}>
                {n.title}
              </Button>
            ))}
          </Space>
        </>
      }
      right={{
        title: '示证脚本',
        width: 320,
        openTitle: '展开示证脚本',
        children: (
          <>
            <Space style={{ marginBottom: 8 }}>
              <Typography.Text type="secondary" style={{ fontSize: 12 }}>
                {nodes[idx]?.title}
              </Typography.Text>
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
                        n.map((node, i) =>
                          i === idx ? { ...node, script: full.slice(0, 120) } : node
                        )
                      )
                      message.success('脚本已更新')
                    }
                  })
                }}
              >
                AI 生成
              </Button>
            </Space>
            <Typography.Paragraph type="secondary" style={{ fontSize: 12, marginBottom: 8 }}>
              {nodes[idx]?.script}
            </Typography.Paragraph>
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
                        onClick={(e) => e.stopPropagation()}
                      />
                    }
                  />
                </List.Item>
              )}
            />
          </>
        )
      }}
    >
      <ThreeScene
        markers={markers}
        walkPath={deductionPath}
        height="100%"
        modelType={scene?.modelType}
        modelSrc={scene?.modelType === 'lcc-scan' ? scene?.lccSrc : scene?.modelSrc}
        selectedMarkerId={selectedMarkerId}
        onMarkerClick={(id) => {
          setSelectedMarkerId(id)
          setHighlightIds([id])
        }}
      />
    </SceneWorkbench>
  )
}
