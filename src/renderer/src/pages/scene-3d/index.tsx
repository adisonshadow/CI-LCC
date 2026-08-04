import { useMemo, useState } from 'react'
import {
  Button,
  Flex,
  Image,
  Input,
  Segmented,
  Tag,
  Tooltip,
  Typography,
  Upload,
  message
} from 'antd'
import type { UploadFile } from 'antd'
import {
  EnvironmentOutlined,
  LeftOutlined,
  PlusOutlined,
  RightOutlined,
  UnorderedListOutlined
} from '@ant-design/icons'
import { ThreeScene } from '@/components/ThreeScene'
import { useSceneStore } from '@/stores/sceneStore'
import { useCaseContext } from '@/hooks/useCaseContext'
import { useEvidenceImages } from '@/hooks/useEvidenceImages'
import styles from './scene3d.module.css'

export default function Scene3dPage(): React.JSX.Element {
  const { scene, sceneEvidences, caseEvidences, deductionPath } = useCaseContext()
  const allMarkers = sceneEvidences
  const {
    scanEpoch,
    setCameraMode,
    setFlyTo,
    setFocusMarkerId,
    setHighlightIds,
    highlightIds
  } = useSceneStore()

  const [leftOpen, setLeftOpen] = useState(true)
  const [rightOpen, setRightOpen] = useState(true)
  const [filter, setFilter] = useState('')

  const markers = useMemo(() => {
    return allMarkers.filter((m) => {
      const epochOk = m.visibleInEpochs.includes(scanEpoch) || scanEpoch === 0
      const epoch2Hide = scanEpoch === 2 ? m.type !== '遗留物品' : true
      const textOk = !filter || m.name.includes(filter) || m.code.includes(filter)
      return epochOk && epoch2Hide && textOk
    })
  }, [allMarkers, scanEpoch, filter])

  const groups = ['血迹', '足迹', '工具痕', '遗留物品', '生物检材'] as const

  // 当前选中的物证：复用左侧「物证点位」点击与 3D 标记点击写入的 highlightIds
  const selectedEvidenceId = highlightIds[highlightIds.length - 1] ?? null
  const selectedEvidence =
    allMarkers.find((m) => m.id === selectedEvidenceId) ?? null

  // 物证图片：从 IndexedDB 读取，与 survey（现场扫描建模）共享同一份数据
  const evidenceImages = useEvidenceImages(selectedEvidenceId)
  const [previewOpen, setPreviewOpen] = useState(false)
  const [previewImage, setPreviewImage] = useState('')

  const handleImagePreview = async (file: UploadFile): Promise<void> => {
    setPreviewImage(file.url ?? '')
    setPreviewOpen(true)
  }

  return (
    <div className={styles.page}>
      <Flex justify="space-between" align="center" className={styles.header}>
        <h1 className="page-title" style={{ margin: 0 }}>
          数字现场总览 
          <Typography.Text type="secondary" style={{ fontSize: 13, marginLeft: 12, fontWeight: 400 }}>
            本案共 {caseEvidences.length} 件物证
          </Typography.Text>
        </h1>
        {scene && (
          <Tooltip
            title={
              <div>
                <div>{scene.address}</div>
                <div>{scene.locationDetail}</div>
                <div>
                  GPS {scene.gps.lat.toFixed(6)}, {scene.gps.lng.toFixed(6)}
                  {scene.gps.altitude != null ? ` · 海拔 ${scene.gps.altitude}m` : ''}
                </div>
              </div>
            }
          >
            <Typography.Text type="secondary" className={styles.geoHint}>
              <EnvironmentOutlined /> {scene.locationDetail}
            </Typography.Text>
          </Tooltip>
        )}
      </Flex>

      <div className={`full-height-scene ${styles.sceneShell}`}>
        {/* 左侧物证列表 */}
        <aside className={`${styles.sidePanel} ${styles.left} ${leftOpen ? styles.open : ''}`}>
          <div className={styles.panelHeader}>
            <Typography.Text strong>物证点位</Typography.Text>
            <Button
              type="text"
              size="small"
              icon={<LeftOutlined />}
              onClick={() => setLeftOpen(false)}
            />
          </div>
          <div className={styles.panelBody}>
            <Input
              placeholder="搜索物证"
              value={filter}
              onChange={(e) => setFilter(e.target.value)}
              style={{ marginBottom: 12 }}
            />
            {groups.map((g) => {
              const items = markers.filter((m) => m.type === g)
              if (!items.length) return null
              return (
                <div key={g} className={styles.evidenceGroup}>
                  <Tag>{g}</Tag>
                  <ul className={styles.evidenceList}>
                    {items.map((item) => {
                      const selected = highlightIds.includes(item.id)
                      return (
                        <li key={item.id}>
                          <button
                            type="button"
                            className={`${styles.evidenceItem}${selected ? ` ${styles.evidenceItemSelected}` : ''}`}
                            onClick={() => {
                              setHighlightIds([item.id])
                              setFocusMarkerId(item.id)
                              setFlyTo({ ...item.position, y: item.position.y + 1.6 })
                            }}
                          >
                            <span className={styles.evidenceName}>{item.name}</span>
                            <span className={styles.evidenceCode}>{item.code}</span>
                          </button>
                        </li>
                      )
                    })}
                  </ul>
                </div>
              )
            })}
          </div>
        </aside>

        {!leftOpen && (
          <button
            type="button"
            className={`${styles.edgeToggle} ${styles.edgeLeft}`}
            onClick={() => setLeftOpen(true)}
            title="展开物证列表"
          >
            <UnorderedListOutlined />
          </button>
        )}

        {/* 中间 3D 画布 */}
        <div className={styles.canvasWrap}>
          <ThreeScene
            markers={markers}
            height="100%"
            walkPath={deductionPath}
            modelType={scene?.modelType}
            modelSrc={scene?.modelSrc}
            onMarkerClick={(id) => {
              setFocusMarkerId(id)
              setHighlightIds([id])
              const m = allMarkers.find((x) => x.id === id)
              if (m) setFlyTo({ ...m.position, y: m.position.y + 1.5 })
            }}
          />

          <div className={styles.bottomBar}>
            <Segmented
              size="small"
              options={[
                { label: '自由', value: 'orbit' },
                { label: '俯视', value: 'top' },
                { label: '第一人称', value: 'fps' },
                { label: '正交', value: 'ortho' }
              ]}
              onChange={(v) => setCameraMode(v as 'orbit' | 'top' | 'fps' | 'ortho')}
            />
            <Button size="small" onClick={() => message.success('已截图（Mock）')}>
              截图
            </Button>
            <Button size="small" onClick={() => setFlyTo({ x: -4, y: 1.6, z: 3 })}>
              出入口
            </Button>
            <Button size="small" onClick={() => setFlyTo({ x: 2, y: 1.6, z: -1 })}>
              中心现场
            </Button>
          </div>
        </div>

        {!rightOpen && (
          <button
            type="button"
            className={`${styles.edgeToggle} ${styles.edgeRight}`}
            onClick={() => setRightOpen(true)}
            title="展开物证明细"
          >
            <UnorderedListOutlined />
          </button>
        )}

        {/* 右侧物证明细 */}
        <aside className={`${styles.sidePanel} ${styles.right} ${rightOpen ? styles.open : ''}`}>
          <div className={styles.panelHeader}>
            <Typography.Text strong>物证明细</Typography.Text>
            <Button
              type="text"
              size="small"
              icon={<RightOutlined />}
              onClick={() => setRightOpen(false)}
            />
          </div>
          <div className={styles.panelBody}>
            {/* 第一行：简要概述 */}
            {selectedEvidence ? (
              <div className={styles.summary}>
                <div className={styles.summaryTitle}>
                  <Tag color="blue">{selectedEvidence.type}</Tag>
                  <Typography.Text strong ellipsis style={{ flex: 1, minWidth: 0 }}>
                    {selectedEvidence.name}
                  </Typography.Text>
                </div>
                <div className={styles.summaryRow}>
                  <Typography.Text type="secondary">编号</Typography.Text>
                  <Typography.Text>{selectedEvidence.code}</Typography.Text>
                </div>
                <div className={styles.summaryRow}>
                  <Typography.Text type="secondary">状态</Typography.Text>
                  <Typography.Text>{selectedEvidence.status}</Typography.Text>
                </div>
                <div className={styles.summaryRow}>
                  <Typography.Text type="secondary">提取人</Typography.Text>
                  <Typography.Text>{selectedEvidence.extractor || '—'}</Typography.Text>
                </div>
                {selectedEvidence.extractTime && (
                  <div className={styles.summaryRow}>
                    <Typography.Text type="secondary">时间</Typography.Text>
                    <Typography.Text style={{ fontSize: 12 }}>
                      {selectedEvidence.extractTime}
                    </Typography.Text>
                  </div>
                )}
              </div>
            ) : (
              <Typography.Text type="secondary" style={{ display: 'block', padding: '4px 0' }}>
                无证细节
              </Typography.Text>
            )}

            {/* 第二行：物证图片（与现场扫描建模「标记」照片墙共享 IndexedDB） */}
            <div className={styles.wallTitle}>
              {selectedEvidence ? '物证图片' : '未选中物证'}
            </div>
            <Upload
              listType="picture-card"
              fileList={evidenceImages.files}
              multiple
              beforeUpload={evidenceImages.addImage}
              onRemove={(file) => evidenceImages.removeImage(file.uid)}
              onPreview={handleImagePreview}
              className={styles.wall}
            >
              {selectedEvidence ? (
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
          </div>
        </aside>
      </div>
    </div>
  )
}
