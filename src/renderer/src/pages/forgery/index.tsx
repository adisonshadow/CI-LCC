import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Button, Card, List, Progress, Space, Tag, Typography, message } from 'antd'
import { getDigitalMaterialsByCase, getForgerySummary } from '@/mocks/data'
import { streamAssistantReply } from '@/services/ai/chatService'
import { useCaseContext } from '@/hooks/useCaseContext'
import type { ForgeryFinding } from '@/types'

const SEV_COLOR = { 高: 'error', 中: 'warning', 低: 'default' } as const
const STATUS_COLOR = { 待复核: 'processing', 已确认: 'error', 已排除: 'success' } as const

export default function ForgeryPage(): React.JSX.Element {
  const navigate = useNavigate()
  const { caseId, current } = useCaseContext()
  const base = useMemo(() => getForgerySummary(caseId), [caseId])
  const materials = useMemo(() => getDigitalMaterialsByCase(caseId), [caseId])
  const [findings, setFindings] = useState<ForgeryFinding[]>(base.findings)
  const [selectedMaterialId, setSelectedMaterialId] = useState<string | undefined>(
    base.materialIds[0]
  )
  const [aiText, setAiText] = useState('')

  useEffect(() => {
    setFindings(base.findings)
    setSelectedMaterialId(base.materialIds[0])
    setAiText('')
  }, [base])

  const score = base.overallScore
  const listMaterials = materials.filter(
    (m) => base.materialIds.includes(m.id) || m.kind !== '物证'
  )

  const relatedFindings = findings.filter(
    (f) => !selectedMaterialId || f.materialIds.includes(selectedMaterialId)
  )

  const setStatus = (id: string, status: ForgeryFinding['status']): void => {
    setFindings((prev) => prev.map((f) => (f.id === id ? { ...f, status } : f)))
    message.success(`已标记为${status}`)
  }

  return (
    <div>
      <Space style={{ marginBottom: 12 }} wrap>
        <h1 className="page-title" style={{ margin: 0 }}>
          智能识别伪证 · {current?.code}
        </h1>
        <Button
          onClick={async () => {
            await streamAssistantReply({
              userText: '请对照证言、监控、通讯与现场痕迹重新检测伪证矛盾点',
              caseId,
              pathname: '/forgery',
              onChunk: setAiText,
              onDone: (full) => {
                setAiText(full)
                message.success('已完成重新检测（Mock）')
              }
            })
          }}
        >
          一键重新检测
        </Button>
      </Space>
      <div className="split-2" style={{ minHeight: 520 }}>
        <div className="page-card">
          <Typography.Title level={5}>待检材料 / 证言</Typography.Title>
          <List
            size="small"
            dataSource={listMaterials.length ? listMaterials : materials.slice(0, 6)}
            renderItem={(m) => (
              <List.Item
                style={{
                  cursor: 'pointer',
                  background: m.id === selectedMaterialId ? 'rgba(22,119,255,0.12)' : undefined,
                  borderRadius: 6,
                  padding: '8px 10px'
                }}
                onClick={() => setSelectedMaterialId(m.id)}
              >
                <List.Item.Meta
                  title={
                    <Space>
                      <Tag>{m.kind}</Tag>
                      {m.title}
                    </Space>
                  }
                  description={`${m.source} · ${m.time}`}
                />
              </List.Item>
            )}
          />
        </div>
        <div className="page-card">
          <Typography.Title level={5}>分析结果</Typography.Title>
          <Card size="small" style={{ marginBottom: 16 }}>
            <Space align="start" size={24}>
              <Progress
                type="circle"
                percent={score}
                size={88}
                strokeColor={score < 70 ? '#ff4d4f' : score < 85 ? '#faad14' : '#52c41a'}
                format={(p) => `${p}`}
              />
              <div>
                <Typography.Text strong>总体可信度</Typography.Text>
                <div>
                  <Tag color={score < 70 ? 'error' : score < 85 ? 'warning' : 'success'}>
                    {base.riskLabel}
                  </Tag>
                </div>
                <Typography.Paragraph type="secondary" style={{ marginTop: 8, marginBottom: 0 }}>
                  {base.summary}
                </Typography.Paragraph>
              </div>
            </Space>
          </Card>

          <Typography.Paragraph strong>
            矛盾点（{selectedMaterialId ? '当前材料相关' : '全部'}）
          </Typography.Paragraph>
          <List
            dataSource={relatedFindings.length ? relatedFindings : findings}
            locale={{ emptyText: '暂无明显矛盾点' }}
            renderItem={(f) => (
              <List.Item>
                <Card size="small" style={{ width: '100%' }}>
                  <Space wrap style={{ marginBottom: 8 }}>
                    <Tag color={SEV_COLOR[f.severity]}>风险 {f.severity}</Tag>
                    <Tag color={STATUS_COLOR[f.status]}>{f.status}</Tag>
                    <Typography.Text strong>{f.title}</Typography.Text>
                  </Space>
                  <Typography.Paragraph style={{ marginBottom: 4 }}>
                    <Tag color="blue">A</Tag>
                    {f.left}
                  </Typography.Paragraph>
                  <Typography.Paragraph style={{ marginBottom: 8 }}>
                    <Tag color="red">B</Tag>
                    {f.right}
                  </Typography.Paragraph>
                  <Typography.Paragraph type="secondary" style={{ fontSize: 12 }}>
                    {f.detail}
                  </Typography.Paragraph>
                  <Space wrap>
                    <Button size="small" onClick={() => navigate(f.sceneJump ?? '/materials')}>
                      查看依据
                    </Button>
                    <Button size="small" danger onClick={() => setStatus(f.id, '已确认')}>
                      确认嫌疑
                    </Button>
                    <Button size="small" onClick={() => setStatus(f.id, '已排除')}>
                      排除嫌疑
                    </Button>
                  </Space>
                </Card>
              </List.Item>
            )}
          />
          {aiText && (
            <Typography.Paragraph
              style={{ marginTop: 12, whiteSpace: 'pre-wrap', fontSize: 12, color: '#9aa8c0' }}
            >
              {aiText}
            </Typography.Paragraph>
          )}
        </div>
      </div>
    </div>
  )
}
