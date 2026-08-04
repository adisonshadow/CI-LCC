import { useEffect, useMemo, useState } from 'react'
import { Button, Slider, Space, Table, Tag, Typography, message } from 'antd'
import { ThreeScene } from '@/components/ThreeScene'
import { cases, computeSeriesScore, getEvidencesByCase } from '@/mocks/data'
import { useCaseStore } from '@/stores/caseStore'
import { useSceneStore } from '@/stores/sceneStore'

export default function SeriesPage(): React.JSX.Element {
  const caseId = useCaseStore((s) => s.currentCaseId)!
  const current = cases.find((c) => c.id === caseId)!
  const [weights, setWeights] = useState({ entry: 25, route: 25, damage: 20, target: 10 })
  const [compareId, setCompareId] = useState<string | null>(null)
  const setLinkLines = useSceneStore((s) => s.setLinkLines)

  const rows = useMemo(() => {
    return cases
      .filter((c) => c.id !== caseId)
      .map((c) => ({
        ...c,
        score: computeSeriesScore(current, c)
      }))
      .sort((a, b) => b.score - a.score)
  }, [caseId, current])

  const leftMarkers = getEvidencesByCase(caseId)
  const rightId = compareId ?? rows[0]?.id
  const rightMarkers = rightId ? getEvidencesByCase(rightId) : []

  const applyLinks = (otherId: string): void => {
    setCompareId(otherId)
    const a = getEvidencesByCase(caseId)
    const b = getEvidencesByCase(otherId)
    const lines = a
      .filter((x) => x.type === '足迹' || x.type === '工具痕')
      .slice(0, 2)
      .map((x, i) => ({
        from: x.position,
        to: b[Math.min(i, b.length - 1)]?.position ?? x.position
      }))
    setLinkLines(lines)
  }

  useEffect(() => {
    if (rows[0]) applyLinks(rows[0].id)
    return () => setLinkLines([])
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [caseId])

  return (
    <div>
      <h1 className="page-title">串并案智能研判 · 基准 {current.code}</h1>
      <div className="page-card" style={{ marginBottom: 16 }}>
        <Space wrap>
          <Tag>范围：本市</Tag>
          <span>出入口权重 {weights.entry}</span>
          <Slider
            style={{ width: 120 }}
            value={weights.entry}
            onChange={(v) => setWeights((w) => ({ ...w, entry: v }))}
          />
          <span>动线 {weights.route}</span>
          <Slider
            style={{ width: 120 }}
            value={weights.route}
            onChange={(v) => setWeights((w) => ({ ...w, route: v }))}
          />
          <span>破坏手法 {weights.damage}</span>
          <Slider
            style={{ width: 120 }}
            value={weights.damage}
            onChange={(v) => setWeights((w) => ({ ...w, damage: v }))}
          />
        </Space>
      </div>
      <div className="page-card" style={{ marginBottom: 16 }}>
        <Table
          size="small"
          rowKey="id"
          pagination={false}
          dataSource={rows}
          columns={[
            { title: '案件', dataIndex: 'name' },
            { title: '时间', dataIndex: 'filedAt' },
            { title: '辖区', dataIndex: 'district' },
            {
              title: '相似度',
              dataIndex: 'score',
              render: (s) => <Tag color={s > 80 ? 'error' : 'processing'}>{s}%</Tag>
            },
            { title: '作案手法', dataIndex: ['features', 'damageMethod'] },
            {
              title: '操作',
              render: (_, r) => (
                <Space>
                  <Button size="small" onClick={() => applyLinks(r.id)}>
                    对比
                  </Button>
                  <Button
                    size="small"
                    type="primary"
                    onClick={() => message.success(`已确认与 ${r.code} 串并（Mock）`)}
                  >
                    确认串并
                  </Button>
                </Space>
              )
            }
          ]}
        />
      </div>
      <div className="split-2">
        <div className="page-card" style={{ padding: 0 }}>
          <Typography.Text style={{ padding: 8, display: 'block' }}>
            本案 {current.code}
          </Typography.Text>
          <ThreeScene markers={leftMarkers} height={320} />
        </div>
        <div className="page-card" style={{ padding: 0 }}>
          <Typography.Text style={{ padding: 8, display: 'block' }}>
            对比案 {cases.find((c) => c.id === rightId)?.code}
          </Typography.Text>
          <ThreeScene markers={rightMarkers} height={320} />
        </div>
      </div>
      <div className="page-card" style={{ marginTop: 16 }}>
        <Typography.Title level={5}>规律分析</Typography.Title>
        <Typography.Paragraph>
          系列案件高发时段：深夜 23:00–02:00；区域偏好城南—河东—新区连片；目标偏好现金首饰；
          下一高发建议关注新区人才公寓周边（Mock）。
        </Typography.Paragraph>
        <Typography.Text type="secondary">
          黄色连线表示相似特征点（足迹/工具痕），点击「对比」后显示。
        </Typography.Text>
      </div>
    </div>
  )
}
