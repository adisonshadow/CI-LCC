import { useMemo } from 'react'
import { useNavigate } from 'react-router-dom'
import { Button, Descriptions, Empty, Space, Table, Tag, Typography } from 'antd'
import { ArrowLeftOutlined } from '@ant-design/icons'
import type { ColumnsType } from 'antd/es/table'
import { getHumanMachineRecords } from '@/mocks/data'
import { useCaseContext } from '@/hooks/useCaseContext'
import type { HumanMachineRecord } from '@/types'

export default function HumanMachineRecordPage(): React.JSX.Element {
  const navigate = useNavigate()
  const { caseId, current } = useCaseContext()
  const records = useMemo(() => getHumanMachineRecords(caseId), [caseId])

  const columns: ColumnsType<HumanMachineRecord> = [
    {
      title: '作业环节',
      dataIndex: 'phase',
      width: 140,
      render: (v: string) => <Tag color="blue">{v}</Tag>
    },
    {
      title: '时段',
      dataIndex: 'time',
      width: 200
    },
    {
      title: '参与人员',
      key: 'personnel',
      render: (_, r) => (
        <Space direction="vertical" size={2}>
          {r.personnel.map((p) => (
            <span key={`${p.name}-${p.role}`}>
              {p.name}
              <Typography.Text type="secondary" style={{ marginLeft: 6, fontSize: 12 }}>
                {p.role}
                {p.org ? ` · ${p.org}` : ''}
              </Typography.Text>
            </span>
          ))}
        </Space>
      )
    },
    {
      title: '使用设备',
      key: 'devices',
      render: (_, r) => (
        <Space direction="vertical" size={4}>
          {r.devices.map((d) => (
            <div key={d.code}>
              <Tag>{d.type}</Tag>
              {d.name}
              <Typography.Text code style={{ marginLeft: 6, fontSize: 12 }}>
                {d.code}
              </Typography.Text>
            </div>
          ))}
        </Space>
      )
    },
    {
      title: '产出内容',
      key: 'outputs',
      render: (_, r) => (
        <Space direction="vertical" size={4}>
          {r.outputs.map((o) => (
            <div key={o.code}>
              <Tag color="orange">{o.kind}</Tag>
              {o.name}
              <Typography.Text code style={{ marginLeft: 6, fontSize: 12 }}>
                {o.code}
              </Typography.Text>
            </div>
          ))}
        </Space>
      )
    }
  ]

  const personCount = useMemo(() => {
    const set = new Set<string>()
    records.forEach((r) => r.personnel.forEach((p) => set.add(p.name)))
    return set.size
  }, [records])

  const deviceCount = useMemo(() => {
    const set = new Set<string>()
    records.forEach((r) => r.devices.forEach((d) => set.add(d.code)))
    return set.size
  }, [records])

  const outputCount = useMemo(
    () => records.reduce((n, r) => n + r.outputs.length, 0),
    [records]
  )

  return (
    <div>
      <Space style={{ marginBottom: 12 }} wrap align="center">
        <Button onClick={() => navigate('/materials')} icon={<ArrowLeftOutlined />} />
        <h1 className="page-title" style={{ margin: 0 }}>
          人机记录
        </h1>
        <Typography.Paragraph type="secondary" style={{ marginBottom: 0, fontSize: 12 }}>
          记录本案采证 / 调查过程中的人员、同步使用的设备（类型 · 名称 · 编号）及产出内容文件编号。
        </Typography.Paragraph>
      </Space>

      <div className="page-card" style={{ marginBottom: 16 }}>
        <Descriptions size="small" column={{ xs: 1, sm: 2, md: 4 }}>
          <Descriptions.Item label="作业记录">{records.length} 条</Descriptions.Item>
          <Descriptions.Item label="参与人员">{personCount} 人</Descriptions.Item>
          <Descriptions.Item label="使用设备">{deviceCount} 台</Descriptions.Item>
          <Descriptions.Item label="产出文件">{outputCount} 项</Descriptions.Item>
        </Descriptions>
      </div>

      <div className="page-card">
        {records.length ? (
          <Table
            rowKey="id"
            size="middle"
            pagination={false}
            dataSource={records}
            columns={columns}
            expandable={{
              expandedRowRender: (r) =>
                r.note ? (
                  <Typography.Text type="secondary">备注：{r.note}</Typography.Text>
                ) : (
                  <Typography.Text type="secondary">无附加备注</Typography.Text>
                )
            }}
          />
        ) : (
          <Empty description="暂无人机记录" />
        )}
      </div>
    </div>
  )
}
