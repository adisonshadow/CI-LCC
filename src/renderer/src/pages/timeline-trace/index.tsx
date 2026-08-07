import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Button, List, Slider, Space, Tag, Typography, message } from 'antd'
import { ThreeScene } from '@/components/ThreeScene'
import { SceneWorkbench } from '@/components/SceneWorkbench'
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

/** 将 mock 物证 id 对齐到当前现场（兼容本地持久化 mk-*） */
function resolveEvidenceId(
  preferredId: string | undefined,
  sceneEvidences: { id: string; name: string }[]
): string | undefined {
  if (!preferredId) return undefined
  if (sceneEvidences.some((e) => e.id === preferredId)) return preferredId
  const nameById: Record<string, string> = {
    'c22-e1': '财务室撬锁痕',
    'c22-e2': '工位烟头',
    'c22-e3': '地面足迹',
    'c22-e4': '遗失笔记本底座',
    'c22-e5': '窗台灰迹',
    'c22-e6': '工位旁遗留物'
  }
  const name = nameById[preferredId]
  if (name) {
    const hit = sceneEvidences.find((e) => e.name === name)
    if (hit) return hit.id
  }
  if (preferredId === 'c22-e6') {
    const mk = sceneEvidences.find((e) => e.id.startsWith('mk-'))
    if (mk) return mk.id
  }
  return preferredId
}

export default function TimelineTracePage(): React.JSX.Element {
  const navigate = useNavigate()
  const { caseId, current, sceneEvidences, scene, sceneId } = useCaseContext()
  const isLcc = scene?.modelType === 'lcc-scan'
  const rawNodes = useMemo(() => getTraceTimeline(caseId, sceneId), [caseId, sceneId])
  const nodes = useMemo(
    () =>
      rawNodes.map((n) => ({
        ...n,
        traces: n.traces.map((t) => ({
          ...t,
          evidenceId: resolveEvidenceId(t.evidenceId, sceneEvidences)
        }))
      })),
    [rawNodes, sceneEvidences]
  )
  const { walkProgress, setWalkProgress, setFlyTo, setHighlightIds, highlightIds } = useSceneStore()
  const selectedMarkerId = highlightIds[highlightIds.length - 1] ?? null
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
  const walkPathKey = walkPath.map((n) => `${n.id}:${n.position.x},${n.position.y},${n.position.z}`).join('|')
  // eslint-disable-next-line react-hooks/exhaustive-deps -- 仅坐标变化时重建
  const stableWalkPath = useMemo(() => walkPath, [walkPathKey])

  useEffect(() => {
    if (!nodes.length) return
    setActiveId(nodes[0].id)
    setWalkProgress(0)
  }, [caseId, sceneId, setWalkProgress])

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
      const ids = node.traces.map((t) => t.evidenceId).filter(Boolean) as string[]
      setHighlightIds(ids)
      // 非 LCC：flyTo；LCC 由 selectedMarkerId + viewPose 还原
      if (!isLcc) {
        setFlyTo({ ...node.position, y: node.position.y + 1.6 })
      }
    }
  }, [walkProgress, nodes, activeId, setFlyTo, setHighlightIds, isLcc])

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
    const ids = node.traces.map((t) => t.evidenceId).filter(Boolean) as string[]
    setHighlightIds(ids)
    if (!isLcc) {
      setFlyTo({ ...node.position, y: node.position.y + 1.6 })
    }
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
    <SceneWorkbench
      header={
        <>
          <h1 className="page-title" style={{ margin: 0, flex: 1, minWidth: 0 }}>
            作案过程时空回溯
            
          </h1>
          <Space wrap align="center">
            <Button onClick={() => navigate('/deduction')}>前往案情推演（假设校验）</Button>
            <Button
              type="primary"
              onClick={() => {
                message.success(
                  caseId === 'c22'
                    ? '已按脚印/遗留物/撬锁痕生成时空序列：侧门→工位→走廊→财务室→东窗'
                    : '已按脚印/血迹/其他痕迹生成时空序列（Mock）'
                )
                if (nodes[0]) selectNode(nodes[0])
              }}
            >
              一键痕迹还原
            </Button>
            <Button type="primary" size="small" onClick={() => setPlaying(true)}>
              播放还原
            </Button>
            <Button size="small" onClick={() => setPlaying(false)}>
              暂停
            </Button>
            <Button
              size="small"
              onClick={() => {
                setWalkProgress(0)
                if (nodes[0]) selectNode(nodes[0])
              }}
            >
              重置
            </Button>
            <span style={{ color: '#9aa8c0', fontSize: 13 }}>时间轴</span>
            <Slider
              style={{ width: 160, margin: 0 }}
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
        </>
      }
      right={{
        title: '痕迹与节点',
        width: 320,
        openTitle: '展开痕迹依据',
        children: (
          <>
            <Typography.Title level={5} style={{ marginTop: 0 }}>
              痕迹依据
            </Typography.Title>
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
                        (t) =>
                          t.title === item.title.split(' · ').slice(1).join(' · ') ||
                          t.detail === item.detail
                      )
                    )
                    return (
                      <List.Item
                        style={{ cursor: 'pointer' }}
                        onClick={() => {
                          const hit =
                            nodes.find((n) => n.traces.some((t) => t.detail === item.detail)) ??
                            node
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
          </>
        )
      }}
    >
      <ThreeScene
        markers={sceneEvidences}
        walkPath={stableWalkPath}
        walkPlaying={playing}
        walkCharacter
        height="100%"
        modelType={scene?.modelType}
        modelSrc={scene?.modelType === 'lcc-scan' ? scene?.lccSrc : scene?.modelSrc}
        selectedMarkerId={selectedMarkerId}
        onMarkerClick={(id) => setHighlightIds([id])}
      />
    </SceneWorkbench>
  )
}
