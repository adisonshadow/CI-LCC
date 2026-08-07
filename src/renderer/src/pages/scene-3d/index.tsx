import { useEffect, useMemo, useRef, useState } from 'react'
import {
  Button,
  Dropdown,
  Flex,
  Image,
  Input,
  Modal,
  Segmented,
  Tag,
  Tooltip,
  Typography,
  Upload,
  message
} from 'antd'
import type { UploadFile } from 'antd'
import {
  CameraOutlined,
  DownOutlined,
  EnvironmentOutlined,
  FullscreenExitOutlined,
  FullscreenOutlined,
  LeftOutlined,
  PlusOutlined,
  QuestionCircleOutlined,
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

  // ---- 非 LCC 画布：全屏 / 帮助（LCC 底部栏已内置到 ThreeScene） ----
  const isLcc = scene?.modelType === 'lcc-scan'
  const canvasWrapRef = useRef<HTMLDivElement>(null)
  const [isFullscreen, setIsFullscreen] = useState(false)
  const [helpOpen, setHelpOpen] = useState(false)

  const toggleFullscreen = (): void => {
    const el = canvasWrapRef.current
    if (!el) return
    if (document.fullscreenElement) {
      void document.exitFullscreen()
    } else {
      void el.requestFullscreen()
    }
  }

  useEffect(() => {
    const onFsChange = (): void => {
      setIsFullscreen(!!document.fullscreenElement)
    }
    document.addEventListener('fullscreenchange', onFsChange)
    return () => document.removeEventListener('fullscreenchange', onFsChange)
  }, [])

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
        <div className={styles.canvasWrap} ref={canvasWrapRef}>
          <ThreeScene
            markers={markers}
            height="100%"
            walkPath={deductionPath}
            modelType={scene?.modelType}
            modelSrc={scene?.modelType === 'lcc-scan' ? scene?.lccSrc : scene?.modelSrc}
            selectedMarkerId={selectedEvidenceId}
            onMarkerClick={(id) => {
              setFocusMarkerId(id)
              setHighlightIds([id])
              const m = allMarkers.find((x) => x.id === id)
              if (m) setFlyTo({ ...m.position, y: m.position.y + 1.5 })
            }}
          />

          {!isLcc && (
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
              <Dropdown
                menu={{
                  items: [
                    {
                      key: 'shot',
                      icon: <CameraOutlined />,
                      label: '截图'
                    },
                    {
                      key: 'fullscreen',
                      icon: isFullscreen ? <FullscreenExitOutlined /> : <FullscreenOutlined />,
                      label: isFullscreen ? '退出全屏' : '全屏'
                    },
                    {
                      key: 'help',
                      icon: <QuestionCircleOutlined />,
                      label: '帮助'
                    }
                  ],
                  onClick: ({ key }) => {
                    if (key === 'shot') {
                      message.success('已截图（Mock）')
                    } else if (key === 'fullscreen') {
                      toggleFullscreen()
                    } else if (key === 'help') {
                      setHelpOpen(true)
                    }
                  }
                }}
              >
                <Button size="small">
                  更多 <DownOutlined />
                </Button>
              </Dropdown>
              <Button size="small" onClick={() => setFlyTo({ x: -4, y: 1.6, z: 3 })}>
                出入口
              </Button>
            </div>
          )}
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

      {/* 三维现场画布使用帮助 */}
      <Modal
        title="三维现场画布使用帮助"
        open={helpOpen}
        centered
        width={520}
        onCancel={() => setHelpOpen(false)}
        onOk={() => setHelpOpen(false)}
        okText="知道了"
        cancelButtonProps={{ style: { display: 'none' } }}
        styles={{ body: { maxHeight: '60vh', overflow: 'auto', fontSize: 13, lineHeight: 1.9 } }}
      >
        <div>
          <div style={{ fontWeight: 600, marginBottom: 4, color: '#e8edf7' }}>画布操作</div>
          <ul style={{ margin: '0 0 12px', paddingLeft: 18 }}>
            <li>
              <b>旋转视角</b>：按住 <code>Shift</code> + 鼠标左键拖拽
            </li>
            <li>
              <b>平移画面</b>：按住 <code>Ctrl</code> / <code>⌘</code> + 鼠标左键拖拽（或中键拖拽）
            </li>
            <li>
              <b>缩放画面</b>：触控板双指捏合 / 鼠标滚轮 / 鼠标右键拖拽
            </li>
            <li>
              <b>涂抹等工具</b>：不按修饰键时左键拖拽留给工具态（如选中标记后涂抹）；默认无视角操作
            </li>
          </ul>

          <div style={{ fontWeight: 600, marginBottom: 4, color: '#e8edf7' }}>顶部工具栏</div>
          <ul style={{ margin: '0 0 12px', paddingLeft: 18 }}>
            <li>🧭 视角控制：偏转 / 缩放 / 北东南西方位 / 拾取坐标</li>
            <li>📐 测量工具：距离 / 高度 / 角度 / 面积（点击表面采点，面积双击结束）</li>
            <li>⚙️ 场景设置：点云模式 / 点云颜色 / 环境数据 / 球谐增强</li>
          </ul>

          <div style={{ fontWeight: 600, marginBottom: 4, color: '#e8edf7' }}>底部功能栏</div>
          <ul style={{ margin: '0 0 12px', paddingLeft: 18 }}>
            <li>▶ 扫描路径：模拟扫描人员按采集轨迹走查一遍</li>
            <li>返回初始点：回到扫描人员起始位置与方向</li>
            <li>第一人称：WASD 走动 + 鼠标视角（碰到墙壁不会穿过去）</li>
            <li>自由探索：飞行模式（WASD 水平 · Space 上升 · Shift 下降）</li>
            <li>更多：截图 / 全屏 / 帮助</li>
          </ul>

          <div style={{ fontWeight: 600, marginBottom: 4, color: '#e8edf7' }}>物证点位</div>
          <ul style={{ margin: 0, paddingLeft: 18 }}>
            <li>点击左侧物证列表或画布上的红色点位，可联动定位并查看物证详情</li>
          </ul>
        </div>
      </Modal>
    </div>
  )
}
