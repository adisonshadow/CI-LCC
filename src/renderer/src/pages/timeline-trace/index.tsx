import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Button, List, Slider, Space, Tag, Typography, message } from 'antd'
import { ThreeScene } from '@/components/ThreeScene'
import { getTraceTimeline } from '@/mocks/data'
import { useSceneStore } from '@/stores/sceneStore'
import { useCaseContext } from '@/hooks/useCaseContext'
import type { TraceKind, TraceTimelineNode } from '@/types'

const KIND_COLOR: Record<TraceKind, string> = {
  脚印: 'blue',
  血迹: 'red',
  其他痕迹: 'orange'
}

const CONF_COLOR = { 高: 'success', 中: 'warning', 低: 'default' } as const

export default function TimelineTracePage(): React.JSX.Element {
  const navigate = useNavigate()
  const { caseId, current, sceneEvidences, scene, sceneId } = useCaseContext()
  const nodes = useMemo(
    () => getTraceTimeline(caseId, sceneId),
    [caseId, sceneId]
  )
  const { walkProgress, setWalkProgress, setFlyTo, setHighlightIds } = useSceneStore()
  const [playing, setPlaying] = useState(false)
  const [activeId, setActiveId] = useState(nodes[0]?.id)

  const activeIndex = Math.max(
    0,
    nodes.findIndex((n) => n.id === activeId)
  )
  const active = nodes[activeIndex] ?? nodes[0]

  const walkPath = useMemo(
    () =>
      nodes.map((n) => ({
        id: n.id,
        time: n.time,
        label: n.label,
        position: n.position
      })),
    [nodes]
  )

  useEffect(() => {
    if (!nodes.length) return
    setActiveId(nodes[0].id)
    setWalkProgress(0)
  }, [caseId, sceneId, nodes, setWalkProgress])

  useEffect(() => {
    if (!playing || nodes.length < 2) return
    const t = setInterval(() => {
      setWalkProgress(Math.min(1, walkProgress + 0.015))
    }, 100)
    return () => clearInterval(t)
  }, [playing, walkProgress, setWalkProgress, nodes.length])

  useEffect(() => {
    if (walkProgress >= 1) setPlaying(false)
    if (!nodes.length) return
    const idx = Math.min(nodes.length - 1, Math.floor(walkProgress * (nodes.length - 0.001)))
    const node = nodes[idx]
    if (node && node.id !== activeId) {
      setActiveId(node.id)
      setFlyTo({ ...node.position, y: node.position.y + 1.6 })
      const ids = node.traces.map((t) => t.evidenceId).filter(Boolean) as string[]
      setHighlightIds(ids)
    }
  }, [walkProgress, nodes, activeId, setFlyTo, setHighlightIds])

  useEffect(() => {
    return () => {
      setWalkProgress(0)
      setHighlightIds([])
    }
  }, [setWalkProgress, setHighlightIds])

  const selectNode = (node: TraceTimelineNode): void => {
    setActiveId(node.id)
    const idx = nodes.findIndex((n) => n.id === node.id)
    setWalkProgress(nodes.length <= 1 ? 0 : idx / (nodes.length - 1))
    setFlyTo({ ...node.position, y: node.position.y + 1.6 })
    const ids = node.traces.map((t) => t.evidenceId).filter(Boolean) as string[]
    setHighlightIds(ids)
  }

  const groupedTraces = useMemo(() => {
    const groups: Record<TraceKind, TraceTimelineNode['traces']> = {
      脚印: [],
      血迹: [],
      其他痕迹: []
    }
    for (const n of nodes) {
      for (const t of n.traces) {
        groups[t.kind].push({ ...t, title: `${n.time} ${n.label} · ${t.title}` })
      }
    }
    return groups
  }, [nodes])

  return (
    <div>
      <Space style={{ marginBottom: 12 }} wrap>
        <h1 className="page-title" style={{ margin: 0 }}>
          作案过程时空回溯 · {current?.code}
          {scene && (
            <Typography.Text type="secondary" style={{ fontSize: 13, marginLeft: 8, fontWeight: 400 }}>
              {scene.name} · 痕迹驱动还原
            </Typography.Text>
          )}
        </h1>
        <Button onClick={() => navigate('/deduction')}>前往案情推演（假设校验）</Button>
        <Button
          type="primary"
          onClick={() => {
            message.success('已按脚印/血迹/其他痕迹生成时空序列（Mock）')
            if (nodes[0]) selectNode(nodes[0])
          }}
        >
          一键痕迹还原
        </Button>
      </Space>
      <div className="split-2" style={{ minHeight: 520 }}>
        <div className="page-card" style={{ padding: 0 }}>
          <ThreeScene markers={sceneEvidences} walkPath={walkPath} walkPlaying={playing} height={520} />
        </div>
        <div className="page-card" style={{ maxHeight: 520, overflow: 'auto' }}>
          <Typography.Title level={5}>痕迹依据</Typography.Title>
          <Typography.Paragraph type="secondary" style={{ fontSize: 12 }}>
            当前节点：{active ? `${active.time} ${active.label}` : '—'}
            {active && (
              <Tag color={CONF_COLOR[active.confidence]} style={{ marginLeft: 8 }}>
                可信度 {active.confidence}
              </Tag>
            )}
          </Typography.Paragraph>
          {(Object.keys(groupedTraces) as TraceKind[]).map((kind) => (
            <div key={kind} style={{ marginBottom: 12 }}>
              <Tag color={KIND_COLOR[kind]}>{kind}</Tag>
              <List
                size="small"
                dataSource={groupedTraces[kind]}
                locale={{ emptyText: '暂无' }}
                renderItem={(item) => {
                  const node = nodes.find((n) =>
                    n.traces.some(
                      (t) => t.title === item.title.split(' · ').slice(1).join(' · ') || t.detail === item.detail
                    )
                  )
                  return (
                    <List.Item
                      style={{ cursor: 'pointer' }}
                      onClick={() => {
                        const hit =
                          nodes.find((n) => n.traces.some((t) => t.detail === item.detail)) ?? node
                        if (hit) selectNode(hit)
                      }}
                    >
                      <List.Item.Meta title={item.title} description={item.detail} />
                    </List.Item>
                  )
                }}
              />
            </div>
          ))}
          <Typography.Title level={5} style={{ marginTop: 8 }}>
            还原节点
          </Typography.Title>
          <List
            size="small"
            dataSource={nodes}
            renderItem={(n) => (
              <List.Item
                style={{
                  cursor: 'pointer',
                  background: n.id === activeId ? 'rgba(22,119,255,0.12)' : undefined,
                  borderRadius: 6,
                  padding: '8px 10px'
                }}
                onClick={() => selectNode(n)}
              >
                <Space>
                  <Tag>{n.time}</Tag>
                  <span>{n.label}</span>
                  <Tag color={CONF_COLOR[n.confidence]}>{n.confidence}</Tag>
                </Space>
              </List.Item>
            )}
          />
        </div>
      </div>
      <div className="page-card" style={{ marginTop: 16 }}>
        <Space wrap style={{ width: '100%' }}>
          <Button type="primary" onClick={() => setPlaying(true)}>
            播放还原
          </Button>
          <Button onClick={() => setPlaying(false)}>暂停</Button>
          <Button
            onClick={() => {
              setWalkProgress(0)
              if (nodes[0]) selectNode(nodes[0])
            }}
          >
            重置
          </Button>
          <span>作案过程时间轴</span>
          <Slider
            style={{ width: 320 }}
            min={0}
            max={1}
            step={0.01}
            value={walkProgress}
            onChange={(v) => {
              setWalkProgress(v)
              setPlaying(false)
            }}
          />
        </Space>
      </div>
    </div>
  )
}
