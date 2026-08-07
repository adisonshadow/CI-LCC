import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  Button,
  Descriptions,
  Empty,
  Image,
  List,
  Space,
  Tag,
  Timeline,
  Tree,
  Typography,
  message
} from 'antd'
import { ThreeScene } from '@/components/ThreeScene'
import { streamAssistantReply } from '@/services/ai/chatService'
import { resolveEvidenceImages } from '@/mocks/evidenceImages'
import { useSceneStore } from '@/stores/sceneStore'
import { useCaseContext } from '@/hooks/useCaseContext'
import type { Evidence } from '@/types'

export default function EvidencePage(): React.JSX.Element {
  const navigate = useNavigate()
  const { caseId, current, caseEvidences, scene, scenes, setCurrentSceneId } = useCaseContext()
  const evidences = caseEvidences
  const [selectedId, setSelectedId] = useState(evidences[0]?.id)
  const selected = evidences.find((e) => e.id === selectedId) ?? evidences[0]
  const selectedImages = useMemo(
    () => (selected ? resolveEvidenceImages(selected) : []),
    [selected]
  )
  const setHighlightIds = useSceneStore((s) => s.setHighlightIds)
  const setFlyTo = useSceneStore((s) => s.setFlyTo)
  const [doc, setDoc] = useState('')

  const treeData = useMemo(() => {
    return scenes.map((s) => ({
      title: `${s.name}（${s.role}）`,
      key: `scene-${s.id}`,
      children: evidences
        .filter((e) => e.sceneId === s.id)
        .map((e) => ({
          title: `${e.name}（${e.status}）`,
          key: e.id,
          isLeaf: true
        }))
    }))
  }, [evidences, scenes])

  const selectEvidence = (id: string): void => {
    setSelectedId(id)
    setHighlightIds([id])
    const e = evidences.find((x) => x.id === id)
    if (e) {
      setCurrentSceneId(e.sceneId)
      setFlyTo({ ...e.position, y: e.position.y + 1.5 })
    }
  }

  return (
    <div>
      <Space style={{ marginBottom: 12 }} wrap>
        <h1 className="page-title" style={{ margin: 0 }}>
          空间证据管理 · {current?.code} · {evidences.length} 件
          {scene && (
            <Typography.Text type="secondary" style={{ fontSize: 13, marginLeft: 8, fontWeight: 400 }}>
              当前现场：{scene.name} · {scene.locationDetail}
            </Typography.Text>
          )}
        </h1>
        <Button onClick={() => message.success('已新增物证（Mock）')}>新增物证</Button>
        <Button onClick={() => message.success('已导出证据台账（Mock）')}>批量导出</Button>
        <Button
          type="primary"
          onClick={async () => {
            setDoc('生成中…')
            await streamAssistantReply({
              userText: '请生成证据链说明文书摘要',
              caseId,
              pathname: '/evidence',
              onChunk: setDoc,
              onDone: (full) => {
                setDoc(full)
                message.success('证据链说明已生成')
              }
            })
          }}
        >
          生成证据链说明
        </Button>
      </Space>
      <div className="split-3">
        <div className="page-card">
          <Typography.Title level={5}>物证分类树</Typography.Title>
          <Tree
            treeData={treeData}
            defaultExpandAll
            selectedKeys={selectedId ? [selectedId] : []}
            onSelect={(keys) => {
              const k = String(keys[0] ?? '')
              if (evidences.some((e) => e.id === k)) selectEvidence(k)
            }}
          />
        </div>
        <div className="page-card" style={{ padding: 0 }}>
          <div style={{ padding: '8px 12px', display: 'flex', justifyContent: 'space-between' }}>
            <Typography.Text>3D 分布</Typography.Text>
            <Button size="small" type="link" onClick={() => navigate('/scene-3d')}>
              放大查看
            </Button>
          </div>
          <ThreeScene
            compact
            markers={evidences}
            height={480}
            selectedMarkerId={selectedId ?? null}
            onMarkerClick={selectEvidence}
          />
        </div>
        <div className="page-card">
          {selected && (
            <>
              <Typography.Title level={5}>{selected.name}</Typography.Title>
              <Descriptions size="small" column={1}>
                <Descriptions.Item label="编号">{selected.code}</Descriptions.Item>
                <Descriptions.Item label="位置">{selected.area}</Descriptions.Item>
                <Descriptions.Item label="提取人">{selected.extractor}</Descriptions.Item>
                <Descriptions.Item label="时间">{selected.extractTime}</Descriptions.Item>
                <Descriptions.Item label="状态">
                  <Tag>{selected.status}</Tag>
                </Descriptions.Item>
              </Descriptions>
              <Typography.Paragraph strong style={{ marginTop: 12 }}>
                现场照片
              </Typography.Paragraph>
              {selectedImages.length > 0 ? (
                <Image.PreviewGroup>
                  <div
                    style={{
                      display: 'grid',
                      gridTemplateColumns: 'repeat(2, 1fr)',
                      gap: 8,
                      marginBottom: 16
                    }}
                  >
                    {selectedImages.map((src) => (
                      <Image
                        key={src}
                        src={src}
                        alt={selected.name}
                        style={{
                          width: '100%',
                          height: 120,
                          objectFit: 'cover',
                          borderRadius: 6,
                          border: '1px solid #1e2533'
                        }}
                      />
                    ))}
                  </div>
                </Image.PreviewGroup>
              ) : (
                <Empty
                  image={Empty.PRESENTED_IMAGE_SIMPLE}
                  description="暂无照片"
                  style={{ margin: '8px 0 16px' }}
                />
              )}
              <Typography.Paragraph strong>流转时间轴</Typography.Paragraph>
              <Timeline
                items={selected.chain.map((c) => ({
                  children: `${c.step} · ${c.operator} · ${c.time}`
                }))}
              />
              <Typography.Paragraph strong>多源数据挂载</Typography.Paragraph>
              <List
                size="small"
                dataSource={selected.multiSource}
                renderItem={(item) => (
                  <List.Item>
                    <List.Item.Meta
                      title={
                        <Space>
                          <Tag color="blue">{item.kind}</Tag>
                          {item.title}
                        </Space>
                      }
                      description={`${item.time} — ${item.summary}`}
                    />
                  </List.Item>
                )}
              />
              {doc && (
                <Typography.Paragraph
                  style={{
                    marginTop: 12,
                    whiteSpace: 'pre-wrap',
                    fontSize: 12,
                    color: '#9aa8c0'
                  }}
                >
                  {doc}
                </Typography.Paragraph>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  )
}
