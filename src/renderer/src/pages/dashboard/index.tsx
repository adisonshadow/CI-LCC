import { useMemo } from 'react'
import { useNavigate } from 'react-router-dom'
import { Button, Flex, List, Segmented, Space, Table, Tag, Timeline, Typography, message } from 'antd'
import { PlusOutlined, PushpinOutlined } from '@ant-design/icons'
import {
  cases,
  timelineEvents,
  todos,
  getScenesByCase
} from '@/mocks/data'
import { useCaseStore } from '@/stores/caseStore'
import type { CrimeCase } from '@/types'

export default function DashboardPage(): React.JSX.Element {
  const navigate = useNavigate()
  const { stageFilter, search, setStageFilter, enterCase } = useCaseStore()

  const filtered = useMemo(() => {
    return cases
      .filter((c) => {
        const stageOk = stageFilter === '全部' || c.stage === stageFilter
        const q = search.trim()
        const searchOk =
          !q || c.code.includes(q) || c.name.includes(q) || c.district.includes(q)
        return stageOk && searchOk
      })
      // 立案时间降序（desc）：最新案件排最前
      .sort((a, b) => b.filedAt.localeCompare(a.filedAt))
  }, [stageFilter, search])

  const openCase = (id: string, sceneId?: string, path = '/scene-3d'): void => {
    enterCase(id, sceneId)
    navigate(path)
  }

  const inProgress = cases.filter((c) => c.stage !== '已结案').length
  const todayNew = cases.filter((c) => c.filedAt >= '2026-04-01').length
  const closed = cases.filter((c) => c.stage === '已结案').length
  const rate = Math.round((closed / cases.length) * 100)
  const overdue = cases.filter((c) => c.riskCount > 0).length

  return (
    <div>
      <div className="kpi-grid" style={{ marginBottom: 16 }}>
        <div className="kpi">
          <div className="label">在办案件</div>
          <div className="value">{inProgress}</div>
          <div className="delta">环比 +2</div>
        </div>
        <div className="kpi">
          <div className="label">在办采证完成</div>
          <div className="value">{todayNew}</div>
          <div className="delta">环比 +1</div>
        </div>
        <div className="kpi">
          <div className="label">空闲采证资源</div>
          <div className="value">{rate}%</div>
          <div className="delta">环比 +3%</div>
        </div>
        <div className="kpi">
          <div className="label">送检超期预警</div>
          <div className="value" style={{ color: '#F59E0B' }}>
            {overdue}
          </div>
          <div className="delta" style={{ color: '#F59E0B' }}>
            需关注
          </div>
        </div>
      </div>

      <div className="split-2">
        <div className="page-card">
          <Flex align="center" justify="space-between" gap={12} style={{ marginBottom: 12 }}>
            <Typography.Title level={5} style={{ margin: 0 }}>
              案件列表
            </Typography.Title>
            <Space wrap>
              <Segmented
                shape="round"
                value={stageFilter}
                options={['全部', '勘查中', '研判中', '已结案']}
                onChange={(v) => setStageFilter(v as typeof stageFilter)}
                styles={{
                  root: {
                    backgroundColor: "rgb(92 92 92 / 25%)"
                  }
                }}
              />
              <Button
                type="text"
                // size="small"
                icon={<PlusOutlined />}
                onClick={() => message.info('新建案件（Demo 占位）')}
              >
                新建
              </Button>
            </Space>
          </Flex>
          <Table<CrimeCase>
            size="small"
            rowKey="id"
            pagination={{ pageSize: 12, placement: ['bottomCenter'] }}
            dataSource={filtered}
            expandable={{
              expandedRowRender: (r) => {
                const list = getScenesByCase(r.id)
                return (
                  <List
                    size="small"
                    dataSource={list}
                    renderItem={(s) => (
                      <List.Item
                        actions={[
                          <Button
                            key="enter"
                            type="default"
                            variant='filled'
                            size="small"
                            onClick={() => openCase(r.id, s.id)}
                            icon={<PushpinOutlined />}
                          >
                            进入此现场
                          </Button>
                        ]}
                      >
                        <List.Item.Meta
                          title={
                            <Space>
                              <Tag color="cyan" variant="outlined">
                                {s.role}
                              </Tag>
                              {s.name}
                            </Space>
                          }
                          description={
                            <span>
                              {s.locationDetail}
                              <br />
                              {s.address} · GPS {s.gps.lat.toFixed(5)}, {s.gps.lng.toFixed(5)}
                              {s.gps.altitude != null ? ` · 海拔 ${s.gps.altitude}m` : ''}
                            </span>
                          }
                        />
                      </List.Item>
                    )}
                  />
                )
              },
              rowExpandable: (r) => getScenesByCase(r.id).length > 0
            }}
            columns={[
              {
                title: '案号',
                dataIndex: 'code',
                width: 100,
                // render: (v, r) => (
                //   <Button type="text" style={{ padding: 0 }} onClick={() => openCase(r.id)}>
                //     {v}
                //   </Button>
                // )
              },
              { title: '案件名称', dataIndex: 'name', width: 200, ellipsis: true },
              { title: '类型', dataIndex: 'type', width: 90 },
              {
                title: '阶段',
                dataIndex: 'stage',
                width: 88,
                render: (s) => (
                  <Tag color={s === '已结案' ? 'success' : s === '研判中' ? 'processing' : 'warning'}>
                    {s}
                  </Tag>
                )
              },
              { title: '辖区', dataIndex: 'district', width: 100 },
              { title: '主办', dataIndex: 'officer', width: 72 },
              {
                title: '现场数',
                width: 72,
                render: (_, r) => getScenesByCase(r.id).length
              },
              {
                title: '操作',
                width: 100,
                fixed: 'right',
                render: (_, r) => (
                  <Button
                    // size="small"
                    // color="default"
                    // variant="filled"
                    type='default'
                    onClick={() => openCase(r.id)}
                  >
                    进入办案
                  </Button>
                )
              }
            ]}
          />
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div className="page-card">
            <Typography.Title style={{ marginTop: 0 }} level={5}>
              近期案件时间轴
            </Typography.Title>
            <Timeline
              items={timelineEvents.map((e) => ({
                color: e.type === '破案' ? 'green' : e.type === '会商' ? 'blue' : 'gray',
                children: (
                  <Button type="text" style={{ padding: 0, height: 'auto' }} onClick={() => openCase(e.caseId)}>
                    {e.time} · {e.title}
                  </Button>
                )
              }))}
            />
          </div>
          <div className="page-card" style={{ flex: 1 }}>
            <Typography.Title style={{ marginTop: 0 }} level={5}>
              待办任务
            </Typography.Title>
            <List
              size="small"
              dataSource={todos}
              renderItem={(item) => (
                <List.Item
                  actions={[
                    <Button
                      key="go"
                      type="default"
                      onClick={() =>
                        openCase(
                          item.caseId,
                          undefined,
                          item.kind === '待会商' ? '/consult' : '/scene-3d'
                        )
                      }
                    >
                      直达
                    </Button>
                  ]}
                >
                  <List.Item.Meta
                    title={
                      <Space>
                        <Tag color={item.priority === '高' ? 'error' : 'warning'}>{item.kind}</Tag>
                        {item.title}
                      </Space>
                    }
                  />
                </List.Item>
              )}
            />
          </div>
        </div>
      </div>
    </div>
  )
}
