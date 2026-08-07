import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  Button,
  Divider,
  Form,
  Image,
  Input,
  Modal,
  Select,
  Switch,
  Table,
  Tag,
  Upload,
  message
} from 'antd'
import {
  InboxOutlined,
  LoadingOutlined,
  PlusOutlined
} from '@ant-design/icons'
import type { ColumnsType } from 'antd/es/table'
import type { UploadFile } from 'antd'
import { ThreeScene } from '@/components/ThreeScene'
import { SegmentedTabs } from '@/components/SegmentedTabs'
import { useSceneStore } from '@/stores/sceneStore'
import { useEvidenceStore } from '@/stores/evidenceStore'
import { useCaseContext } from '@/hooks/useCaseContext'
import { useEvidenceImages } from '@/hooks/useEvidenceImages'
import type { Evidence, EvidenceType, MarkerViewPose } from '@/types'
import styles from './survey.module.css'

type ScanStatus =
  | '未开始'
  | '扫描中'
  | '已暂停'
  | '已扫描'
  | '上传中'
  | '解析中'
  | '已解析'

interface ScanRecord {
  id: string
  /** 序号，从 1 开始 */
  index: number
  /** 已扫描的记录名 */
  name: string
  /** 文件大小 */
  size: string
  /** 扫描人 */
  operator: string
  status: ScanStatus
}

/** 状态 → antd Tag 颜色 */
const STATUS_COLOR: Record<ScanStatus, string> = {
  未开始: 'default',
  扫描中: 'processing',
  已暂停: 'warning',
  已扫描: 'cyan',
  上传中: 'processing',
  解析中: 'processing',
  已解析: 'success'
}

const EVIDENCE_TYPE_OPTIONS: EvidenceType[] = ['血迹', '足迹', '工具痕', '遗留物品', '生物检材']

let seq = 0
const genId = (): string => `scan-${Date.now()}-${++seq}`

/** 构造一条新的「未开始」扫描记录 */
function createRecord(index: number, operator: string): ScanRecord {
  return {
    id: genId(),
    index,
    name: `扫描记录 ${index}`,
    size: '0 MB',
    operator: operator || '—',
    status: '未开始'
  }
}

export default function SurveyPage(): React.JSX.Element {
  const { current, scene, sceneEvidences } = useCaseContext()
  const operator = current?.officer ?? '—'
  const addEvidence = useEvidenceStore((s) => s.addEvidence)
  const removeEvidence = useEvidenceStore((s) => s.removeEvidence)
  const updateEvidence = useEvidenceStore((s) => s.updateEvidence)

  // ===== 现场 Tab：扫描记录 =====
  const [records, setRecords] = useState<ScanRecord[]>(() => [createRecord(1, operator)])
  const [activeId, setActiveId] = useState<string>(() => records[0].id)
  const [aiAssist, setAiAssist] = useState(true)
  const [confirmOpen, setConfirmOpen] = useState(false)

  const activeRecord = useMemo(
    () => records.find((r) => r.id === activeId) ?? records[0] ?? null,
    [records, activeId]
  )

  // 自动状态流转的定时器，组件卸载时统一清理
  const timersRef = useRef<number[]>([])
  useEffect(() => {
    const timers = timersRef.current
    return () => timers.forEach((t) => window.clearTimeout(t))
  }, [])

  const updateRecord = (id: string, patch: Partial<ScanRecord>): void => {
    setRecords((prev) => prev.map((r) => (r.id === id ? { ...r, ...patch } : r)))
  }

  /** 启动某条记录的自动流转：已扫描→上传中→解析中→已解析 */
  const runAutoPipeline = (id: string): void => {
    const schedule = (delay: number, next: ScanStatus) => {
      const t = window.setTimeout(() => updateRecord(id, { status: next }), delay)
      timersRef.current.push(t)
    }
    schedule(800, '上传中')
    schedule(800 + 1500, '解析中')
    schedule(800 + 1500 + 1200, '已解析')
  }

  /** 在列表顶部新增一条「未开始」记录并切为活动记录 */
  const newScan = (): void => {
    setRecords((prev) => {
      const nextIndex = prev.length + 1
      const rec = createRecord(nextIndex, operator)
      setActiveId(rec.id)
      return [rec, ...prev]
    })
  }

  const handleStart = (id: string): void => {
    updateRecord(id, { status: '扫描中', size: `${(Math.random() * 8 + 2).toFixed(1)} MB` })
    message.success('扫描进行中')
  }

  const handleTogglePause = (rec: ScanRecord): void => {
    const next: ScanStatus = rec.status === '已暂停' ? '扫描中' : '已暂停'
    updateRecord(rec.id, { status: next })
  }

  const handleFinish = (id: string): void => {
    updateRecord(id, { status: '已扫描' })
    message.success('扫描结束，开始上传解析')
    runAutoPipeline(id)
  }

  // ===== 标记 Tab：物证列表直接来自全局 evidenceStore（经 useCaseContext） =====
  const markerRows = sceneEvidences
  const [selectedMarkerId, setSelectedMarkerId] = useState<string | null>(null)
  const [markerModalOpen, setMarkerModalOpen] = useState(false)
  const [markerForm] = Form.useForm<{ type: EvidenceType; name: string }>()
  const [uploadFiles, setUploadFiles] = useState<UploadFile[]>([])

  const setHighlightIds = useSceneStore((s) => s.setHighlightIds)

  const [panelTabKey, setPanelTabKey] = useState<string>('scene')

  const selectedMarker = useMemo(
    () => markerRows.find((m) => m.id === selectedMarkerId) ?? null,
    [markerRows, selectedMarkerId]
  )

  const evidenceImages = useEvidenceImages(selectedMarker?.id)
  const [previewOpen, setPreviewOpen] = useState(false)
  const [previewImage, setPreviewImage] = useState('')

  const handleMarkerRowClick = (row: Evidence): void => {
    setSelectedMarkerId(row.id)
    setHighlightIds([row.id])
  }

  /** 清除：去掉该标记在场景中的位置，保留列表项，便于重新点击标注 */
  const handleClearMarker = useCallback(
    (e: React.MouseEvent): void => {
      e.preventDefault()
      e.stopPropagation()
      if (!selectedMarkerId) {
        message.warning('请先选中标记点')
        return
      }
      if (selectedMarker?.hasPosition === false) {
        message.info('当前位置已清除，请在场景中点击重新标注')
        return
      }
      updateEvidence(selectedMarkerId, { hasPosition: false, viewPose: undefined })
      setHighlightIds([])
      message.success('已清除位置，请在场景中点击重新标注')
    },
    [selectedMarkerId, selectedMarker?.hasPosition, updateEvidence, setHighlightIds]
  )

  /** 删除：从全局物证库移除整个标记点 */
  const handleDeleteMarker = useCallback(
    (e: React.MouseEvent): void => {
      e.preventDefault()
      e.stopPropagation()
      if (!selectedMarkerId) {
        message.warning('请先选中标记点')
        return
      }
      const id = selectedMarkerId
      const name = selectedMarker?.name ?? id
      Modal.confirm({
        title: '确认删除标记点？',
        content: `将永久删除「${name}」及其照片，其他页面也会同步更新。`,
        okText: '删除',
        okType: 'danger',
        cancelText: '取消',
        onOk: async () => {
          await removeEvidence(id)
          setSelectedMarkerId((cur) => (cur === id ? null : cur))
          setHighlightIds([])
          message.success('已删除标记点')
        }
      })
    },
    [selectedMarkerId, selectedMarker?.name, removeEvidence, setHighlightIds]
  )

  /** 场景空白处点击：若当前选中项待重标则更新位置+视角，否则新建标记 */
  const handlePlaceMarker = (payload: {
    pos: { x: number; y: number; z: number }
    view: MarkerViewPose
  }): void => {
    const { pos, view } = payload
    if (selectedMarkerId && selectedMarker?.hasPosition === false) {
      updateEvidence(selectedMarkerId, { position: pos, hasPosition: true, viewPose: view })
      setHighlightIds([selectedMarkerId])
      message.success('已重新标注位置')
      return
    }
    const index = markerRows.length + 1
    const newMarker: Evidence = {
      id: `mk-${Date.now()}`,
      caseId: current?.id ?? '',
      sceneId: scene?.id ?? '',
      name: `标记点 ${index}`,
      code: `M-${Math.floor(Math.random() * 9000 + 1000)}`,
      type: '遗留物品',
      status: '已提取',
      position: { x: pos.x, y: pos.y, z: pos.z },
      hasPosition: true,
      viewPose: view,
      extractor: operator,
      extractTime: new Date().toLocaleString('zh-CN'),
      area: '',
      chain: [],
      multiSource: [],
      visibleInEpochs: [],
      images: []
    }
    addEvidence(newMarker)
    setSelectedMarkerId(newMarker.id)
    setHighlightIds([newMarker.id])
    message.success('已添加标记点')
  }

  const handleWallPreview = async (file: UploadFile): Promise<void> => {
    setPreviewImage(file.url ?? '')
    setPreviewOpen(true)
  }

  const markerColumns: ColumnsType<Evidence> = useMemo(
    () => [
      {
        title: '序号',
        width: 48,
        align: 'center',
        render: (_: unknown, __: Evidence, index: number) => index + 1
      },
      {
        title: '类型',
        dataIndex: 'type',
        width: 64
      },
      {
        title: '名称',
        dataIndex: 'name',
        ellipsis: true,
        render: (name: string, row: Evidence) => (
          <span title={name}>
            {row.hasPosition === false ? (
              <Tag style={{ marginInlineEnd: 4 }} color="warning">
                待标注
              </Tag>
            ) : null}
            {name}
          </span>
        )
      }
    ],
    []
  )

  const handleAddMarker = async (): Promise<void> => {
    const values = await markerForm.validateFields()
    const newMarker: Evidence = {
      id: `mk-${Date.now()}`,
      caseId: current?.id ?? '',
      sceneId: scene?.id ?? '',
      name: values.name,
      code: `M-${Math.floor(Math.random() * 9000 + 1000)}`,
      type: values.type,
      status: '已提取',
      position: { x: 0, y: 0, z: 0 },
      hasPosition: false,
      extractor: operator,
      extractTime: new Date().toLocaleString('zh-CN'),
      area: '',
      chain: [],
      multiSource: [],
      visibleInEpochs: [],
      images: []
    }
    const rawFiles = uploadFiles
      .map((f) => f.originFileObj as File | undefined)
      .filter((f): f is File => Boolean(f))
    addEvidence(newMarker)
    setMarkerModalOpen(false)
    markerForm.resetFields()
    setUploadFiles([])
    await evidenceImages.persistFiles(newMarker.id, rawFiles)
    setSelectedMarkerId(newMarker.id)
    setHighlightIds([newMarker.id])
    message.success('已新增标记点，请在场景中点击标注位置')
  }

  // ===== 现场 Tab 操作区渲染 =====
  const renderScanOps = (rec: ScanRecord): React.ReactNode => {
    // 未开始：仅显示「立即开始」
    if (rec.status === '未开始') {
      return (
        <Button type="primary" block onClick={() => handleStart(rec.id)}>
          立即开始
        </Button>
      )
    }

    // 扫描中 / 已暂停：完整操作
    if (rec.status === '扫描中' || rec.status === '已暂停') {
      const paused = rec.status === '已暂停'
      return (
        <>
          <div className={styles.scanOpRow}>
            <span className={styles.scanStatusText}>
              {paused ? '已暂停' : '扫描中'}
              {!paused && (
                <span className={styles.scanDots}>
                  <i />
                  <i />
                  <i />
                </span>
              )}
            </span>
            <span style={{ flex: 1 }} />
            <Button onClick={() => handleTogglePause(rec)}>{paused ? '继续' : '暂停'}</Button>
            <Button danger onClick={() => handleFinish(rec.id)}>
              结束扫描
            </Button>
          </div>
          <div className={styles.scanOpRow} style={{ marginTop: 8, alignItems: 'center' }}>
            <span style={{ color: '#9aa8c0', fontSize: 13 }}>AI 辅助识别异常</span>
            <span style={{ flex: 1 }} />
            <Switch checked={aiAssist} onChange={setAiAssist} />
          </div>
          <Button block style={{ marginTop: 12 }} onClick={newScan}>
            新建扫描
          </Button>
        </>
      )
    }

    // 终态流转中（已扫描/上传中/解析中）或完成（已解析）
    const busy = rec.status === '上传中' || rec.status === '解析中'
    return (
      <>
        <div className={styles.scanOpRow}>
          <Tag
            icon={busy ? <LoadingOutlined spin /> : undefined}
            color={STATUS_COLOR[rec.status]}
          >
            {rec.status}
          </Tag>
          <span style={{ flex: 1 }} />
          <Button onClick={newScan}>新建扫描</Button>
        </div>
        {rec.status === '已解析' && (
          <div style={{ marginTop: 8, color: '#9aa8c0', fontSize: 12 }}>
            本次扫描已解析完成，可开始下一轮。
          </div>
        )}
      </>
    )
  }

  const tabItems = useMemo(
    () => [
      {
        key: 'scene',
        label: '现场',
        children: (
          <>
            <ul className={styles.recordList}>
              {records.map((rec) => {
                const active = rec.id === activeRecord?.id
                const busy = ['扫描中', '上传中', '解析中'].includes(rec.status)
                return (
                  <li key={rec.id}>
                    <button
                      type="button"
                      className={`${styles.recordItem}${active ? ` ${styles.recordItemActive}` : ''}`}
                      onClick={() => setActiveId(rec.id)}
                    >
                      <div className={styles.recordTop}>
                        <span className={styles.recordIndex}>{rec.index}</span>
                        <span className={styles.recordName}>{rec.name}</span>
                        <span className={styles.recordSize}>{rec.size}</span>
                      </div>
                      <div className={styles.recordMeta}>
                        <span>{rec.operator}</span>
                        <Tag
                          icon={busy ? <LoadingOutlined spin /> : undefined}
                          color={STATUS_COLOR[rec.status]}
                          style={{ marginInlineEnd: 0 }}
                        >
                          {rec.status}
                        </Tag>
                      </div>
                    </button>
                  </li>
                )
              })}
            </ul>

            <Divider style={{ margin: '12px 0' }} />

            {activeRecord ? (
              renderScanOps(activeRecord)
            ) : (
              <Button type="primary" block onClick={newScan}>
                新建扫描
              </Button>
            )}
          </>
        )
      },
      {
        key: 'mark',
        label: '标记',
        children: (
          <>
            <Button
              type="primary"
              block
              icon={<PlusOutlined />}
              onClick={() => setMarkerModalOpen(true)}
              style={{ marginBottom: 12 }}
            >
              新建标记点
            </Button>
            <Table<Evidence>
              size="small"
              rowKey="id"
              pagination={false}
              dataSource={markerRows}
              columns={markerColumns}
              scroll={{ y: 200 }}
              rowClassName={(row) =>
                row.id === selectedMarkerId ? 'ant-table-row-selected' : ''
              }
              onRow={(row) => ({
                onClick: () => handleMarkerRowClick(row),
                style: { cursor: 'pointer' }
              })}
            />

            <div className={styles.wallTitle}>
              <span className={styles.wallTitleText}>
                {selectedMarker
                  ? selectedMarker.hasPosition === false
                    ? `${selectedMarker.name}（请点击场景重新标注）`
                    : selectedMarker.name
                  : '未选中标记点'}
              </span>
              {selectedMarker && (
                <span className={styles.wallTitleActions}>
                  <Button size="small" onClick={handleClearMarker}>
                    清除
                  </Button>
                  <Button size="small" danger onClick={handleDeleteMarker}>
                    删除
                  </Button>
                </span>
              )}
            </div>
            <Upload
              listType="picture-card"
              fileList={evidenceImages.files}
              multiple
              beforeUpload={evidenceImages.addImage}
              onRemove={(file) => evidenceImages.removeImage(file.uid)}
              onPreview={handleWallPreview}
              className={styles.wall}
            >
              {selectedMarker ? (
                <button style={{ border: 0, background: 'none' }} type="button">
                  <PlusOutlined />
                  <div style={{ marginTop: 4, fontSize: 12, color: '#9aa8c0' }}>上传</div>
                </button>
              ) : null}
            </Upload>
            {previewImage && (
              <Image
                styles={{ root: { display: 'none' } }}
                preview={{
                  open: previewOpen,
                  onOpenChange: setPreviewOpen,
                  afterOpenChange: (visible) => !visible && setPreviewImage('')
                }}
                src={previewImage}
              />
            )}
          </>
        )
      }
    ],
    // renderScanOps 闭包内引用了 records/aiAssist 等，整体依赖如下
    [
      records,
      activeRecord,
      aiAssist,
      markerRows,
      markerColumns,
      setHighlightIds,
      selectedMarkerId,
      selectedMarker,
      evidenceImages.files,
      evidenceImages.addImage,
      evidenceImages.removeImage,
      handleClearMarker,
      handleDeleteMarker,
      previewOpen,
      previewImage
    ]
  )

  // 选中项若已被删除，清空本地选中态
  useEffect(() => {
    if (selectedMarkerId && !markerRows.some((m) => m.id === selectedMarkerId)) {
      setSelectedMarkerId(null)
    }
  }, [markerRows, selectedMarkerId])

  return (
    <div className={styles.page}>
      <div className={styles.header}>
        <h1 className={styles.title}>现场扫描建模</h1>
        <Button type="primary" icon={<PlusOutlined />} onClick={newScan}>
            新建扫描
          </Button>
        </div>

        <div className={styles.main}>
          <div className={`page-card ${styles.sceneCard}`}>
            <div className={styles.statusBar}>
              <span>扫描精度 2mm</span>
              <span>当前活动记录：{activeRecord?.name ?? '—'}</span>
            </div>
            <div className={styles.sceneBody}>
              <ThreeScene
                markers={markerRows}
                showBlindZones
                height="100%"
                modelType={scene?.modelType}
                modelSrc={scene?.modelType === 'lcc-scan' ? scene?.lccSrc : scene?.modelSrc}
                selectedMarkerId={selectedMarkerId}
                placeMarkerEnabled={panelTabKey === 'mark'}
                onPlaceMarker={handlePlaceMarker}
                onMarkerClick={(id) => {
                  setSelectedMarkerId(id)
                  setHighlightIds([id])
                  if (aiAssist) setConfirmOpen(true)
                }}
              />
            </div>
          </div>

          <div className={`page-card ${styles.panel}`}>
            <SegmentedTabs
              className={styles.panelTabs}
              items={tabItems}
              activeKey={panelTabKey}
              onChange={setPanelTabKey}
            />
          </div>
        </div>

        <Modal
          title="AI 识别确认"
          open={confirmOpen}
          onOk={() => {
            setConfirmOpen(false)
            message.success('已确认物证标注')
          }}
          onCancel={() => setConfirmOpen(false)}
        >
          左侧预览区检测到可疑痕迹，是否确认为有效物证并写入台账？
        </Modal>

        <Modal
          title="新建标记点"
          open={markerModalOpen}
          onOk={handleAddMarker}
          onCancel={() => {
            setMarkerModalOpen(false)
            markerForm.resetFields()
            setUploadFiles([])
          }}
          okText="确定"
          cancelText="取消"
          destroyOnHidden
        >
          <Form form={markerForm} layout="vertical" preserve={false}>
            <Form.Item
              name="type"
              label="类型"
              rules={[{ required: true, message: '请选择类型' }]}
            >
              <Select
                placeholder="请选择类型"
                options={EVIDENCE_TYPE_OPTIONS.map((t) => ({ value: t, label: t }))}
              />
            </Form.Item>
            <Form.Item
              name="name"
              label="名称"
              rules={[{ required: true, message: '请输入名称' }]}
            >
              <Input placeholder="请输入标记点名称" />
            </Form.Item>
            <Form.Item label="图/视频">
              <Upload
                listType="picture-card"
                multiple
                fileList={uploadFiles}
                beforeUpload={(file) => {
                  setUploadFiles((prev) => [
                    ...prev,
                    {
                      uid: file.uid,
                      name: file.name,
                      status: 'done',
                      url: URL.createObjectURL(file),
                      originFileObj: file
                    }
                  ])
                  return false
                }}
                onChange={({ fileList }) => {
                  setUploadFiles(fileList.filter((f) => f.status !== 'removed'))
                }}
                onPreview={(file) => {
                  if (file.url) window.open(file.url, '_blank')
                }}
              >
                <div style={{ color: '#9aa8c0' }}>
                  <InboxOutlined />
                  <div style={{ marginTop: 4, fontSize: 12 }}>上传</div>
                </div>
              </Upload>
            </Form.Item>
          </Form>
        </Modal>
    </div>
  )
}
