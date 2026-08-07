import { useMemo, useState } from 'react'
import { Button, List, Progress, Segmented, Space, Tag, Typography, message } from 'antd'
import { ThreeScene } from '@/components/ThreeScene'
import { getEvidencesByCase, scoreTraining, trainingCases } from '@/mocks/data'
import { useSceneStore } from '@/stores/sceneStore'

export default function TrainingPage(): React.JSX.Element {
  const [category, setCategory] = useState<string>('全部')
  const [selectedId, setSelectedId] = useState(trainingCases[0].id)
  const [mode, setMode] = useState<'训练' | '考核'>('训练')
  const [marked, setMarked] = useState<string[]>([])
  const [pathLabels, setPathLabels] = useState<string[]>([])
  const training = trainingCases.find((t) => t.id === selectedId)!
  const derivedCaseId = training.standardEvidenceIds[0]?.match(/^(c\d+)/)?.[1] ?? 'c1'
  const markers = useMemo(() => getEvidencesByCase(derivedCaseId), [derivedCaseId])
  const setHighlightIds = useSceneStore((s) => s.setHighlightIds)
  const highlightIds = useSceneStore((s) => s.highlightIds)
  const selectedMarkerId = highlightIds[highlightIds.length - 1] ?? null
  const score = scoreTraining(marked, pathLabels, training)

  const list = trainingCases.filter((t) => category === '全部' || t.category === category)

  return (
    <div>
      <h1 className="page-title">实战培训与复盘</h1>
      <div className="split-2">
        <div className="page-card">
          <Segmented
            options={['全部', '命案', '入室盗窃', '纵火', '高坠', '爆炸']}
            value={category}
            onChange={(v) => setCategory(String(v))}
            style={{ marginBottom: 12 }}
          />
          <List
            dataSource={list}
            renderItem={(item) => (
              <List.Item
                style={{
                  cursor: 'pointer',
                  background: item.id === selectedId ? '#152238' : undefined,
                  borderRadius: 6,
                  padding: 8
                }}
                onClick={() => {
                  setSelectedId(item.id)
                  setMarked([])
                  setPathLabels([])
                }}
              >
                <List.Item.Meta
                  title={
                    <Space>
                      {item.title}
                      <Tag>{item.difficulty}</Tag>
                      <Tag color="blue">{item.category}</Tag>
                    </Space>
                  }
                  description={item.knowledge}
                />
              </List.Item>
            )}
          />
        </div>
        <div className="page-card" style={{ padding: 0 }}>
          <div style={{ padding: 12, display: 'flex', justifyContent: 'space-between' }}>
            <Typography.Text strong>{training.title}</Typography.Text>
            <Segmented
              size="small"
              value={mode}
              options={['训练', '考核']}
              onChange={(v) => setMode(v as '训练' | '考核')}
            />
          </div>
          {mode === '训练' && (
            <Typography.Paragraph type="secondary" style={{ padding: '0 12px' }}>
              提示：点击场景中的物证进行标记；可添加动线节点标签。
            </Typography.Paragraph>
          )}
          <ThreeScene
            markers={markers}
            height={420}
            selectedMarkerId={selectedMarkerId}
            onMarkerClick={(id) => {
              setMarked((m) => (m.includes(id) ? m : [...m, id]))
              setHighlightIds([id])
              if (mode === '训练') message.info('已标记物证')
            }}
          />
          <Space style={{ padding: 12 }} wrap>
            {['北窗入口', '客厅翻动', '卧室中心', '南门逃离', '侧门', '起火点'].map((label) => (
              <Button
                key={label}
                size="small"
                type={pathLabels.includes(label) ? 'primary' : 'default'}
                onClick={() =>
                  setPathLabels((p) =>
                    p.includes(label) ? p.filter((x) => x !== label) : [...p, label]
                  )
                }
              >
                动线:{label}
              </Button>
            ))}
            <Button
              type="primary"
              onClick={() => message.success(`得分 ${score.total}`)}
            >
              提交评分
            </Button>
          </Space>
        </div>
      </div>
      <div className="page-card" style={{ marginTop: 16 }}>
        <Typography.Title level={5}>成绩与复盘</Typography.Title>
        <Space size={32} wrap>
          <div>
            勘查完成度
            <Progress percent={score.explore} />
          </div>
          <div>
            物证识别准确率
            <Progress percent={score.evidence} status="active" />
          </div>
          <div>
            推演符合度
            <Progress percent={score.deduction} />
          </div>
          <div>
            总分
            <Typography.Title level={3} style={{ margin: 0 }}>
              {score.total}
            </Typography.Title>
          </div>
        </Space>
        {score.missed.length > 0 && (
          <Typography.Paragraph type="warning" style={{ marginTop: 12 }}>
            遗漏点位：{score.missed.join('、')}
          </Typography.Paragraph>
        )}
      </div>
    </div>
  )
}
