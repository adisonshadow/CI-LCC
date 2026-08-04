import { useState } from 'react'
import { Button, List, Space, Table, Tag, Typography, message } from 'antd'
import { cases } from '@/mocks/data'
import { useCaseStore } from '@/stores/caseStore'
import { streamAssistantReply } from '@/services/ai/chatService'

const risks = [
  { id: 'r1', title: '勘查笔录时间与物证提取时间不一致', advice: '补正笔录并说明原因' },
  { id: 'r2', title: '命案必查点「外围足迹」未勾选完成', advice: '补勘外围并更新必查点台账' },
  { id: 'r3', title: '扫描盲区未在复勘前闭环', advice: '按盲区清单补扫并留痕' }
]

export default function CompliancePage(): React.JSX.Element {
  const enterCase = useCaseStore((s) => s.enterCase)
  const caseId = useCaseStore((s) => s.currentCaseId)!
  const [selected, setSelected] = useState(caseId)
  const [doc, setDoc] = useState('')
  const row = cases.find((c) => c.id === selected)!

  return (
    <div>
      <h1 className="page-title">勘查执法规范</h1>
      <div className="page-card" style={{ marginBottom: 16 }}>
        <Table
          size="small"
          rowKey="id"
          dataSource={cases}
          pagination={{ pageSize: 8 }}
          onRow={(r) => ({
            onClick: () => {
              setSelected(r.id)
              enterCase(r.id)
            },
            style: {
              background: r.riskCount > 1 ? 'rgba(239,68,68,0.08)' : undefined,
              cursor: 'pointer'
            }
          })}
          columns={[
            { title: '案号', dataIndex: 'code' },
            { title: '案件类型', dataIndex: 'type' },
            {
              title: '评查得分',
              dataIndex: 'qualityScore',
              render: (s) => <Tag color={s < 80 ? 'error' : 'success'}>{s}</Tag>
            },
            {
              title: '风险点数量',
              dataIndex: 'riskCount',
              render: (n) => <Tag color={n > 0 ? 'warning' : 'default'}>{n}</Tag>
            },
            {
              title: '评查状态',
              render: (_, r) => (r.riskCount > 0 ? '待整改' : '已通过')
            }
          ]}
        />
      </div>
      <div className="page-card">
        <Typography.Title level={5}>
          勘查合规详情 · {row.code}（得分 {row.qualityScore}）
        </Typography.Title>
        <Typography.Paragraph strong>勘查流程与必查点</Typography.Paragraph>
        <Space wrap style={{ marginBottom: 12 }}>
          <Tag color="success">勘查顺序</Tag>
          <Tag color={row.riskCount ? 'warning' : 'success'}>必查点覆盖</Tag>
          <Tag color={row.riskCount > 1 ? 'error' : 'success'}>勘查文书</Tag>
        </Space>
        <Typography.Paragraph strong>风险点清单</Typography.Paragraph>
        <List
          size="small"
          dataSource={row.riskCount ? risks.slice(0, row.riskCount) : []}
          locale={{ emptyText: '暂无风险点' }}
          renderItem={(item) => (
            <List.Item>
              <List.Item.Meta title={item.title} description={`整改建议：${item.advice}`} />
            </List.Item>
          )}
        />
        <Space wrap style={{ marginTop: 16 }}>
          {['现场勘查笔录', '材料清单', '必查点核查表'].map((name) => (
            <Button
              key={name}
              type="primary"
              onClick={async () => {
                await streamAssistantReply({
                  userText: `请生成符合公安文书规范的${name}摘要`,
                  caseId: selected,
                  pathname: '/compliance',
                  onChunk: setDoc,
                  onDone: (full) => {
                    setDoc(full)
                    message.success(`${name}已生成（可导出 Word/PDF Mock）`)
                  }
                })
              }}
            >
              生成{name}
            </Button>
          ))}
          <Button onClick={() => message.success('已导出 Word（Demo）')}>导出 Word</Button>
          <Button onClick={() => message.success('已导出 PDF（Demo）')}>导出 PDF</Button>
        </Space>
        {doc && (
          <Typography.Paragraph
            style={{
              marginTop: 16,
              whiteSpace: 'pre-wrap',
              fontSize: 12,
              color: '#9aa8c0',
              borderTop: '1px solid #1e2533',
              paddingTop: 12
            }}
          >
            {doc}
          </Typography.Paragraph>
        )}
      </div>
    </div>
  )
}
