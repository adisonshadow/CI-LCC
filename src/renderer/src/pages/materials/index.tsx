import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  Button,
  Descriptions,
  Empty,
  Image,
  Space,
  Tag,
  Timeline,
  Tree,
  Typography,
  message
} from 'antd'
import { ThreeScene } from '@/components/ThreeScene'
import { SceneWorkbench } from '@/components/SceneWorkbench'
import { streamAssistantReply } from '@/services/ai/chatService'
import { resolveEvidenceImages } from '@/mocks/evidenceImages'
import { getDigitalMaterialsByCase } from '@/mocks/data'
import { useSceneStore } from '@/stores/sceneStore'
import { useCaseContext } from '@/hooks/useCaseContext'
import type { DigitalMaterial, DigitalMaterialKind, Evidence } from '@/types'

const KIND_ORDER: DigitalMaterialKind[] = ['物证', '证言录音', '监控视频', '文件', '通讯']
const KIND_COLOR: Record<DigitalMaterialKind, string> = {
  证言录音: 'purple',
  监控视频: 'blue',
  文件: 'default',
  通讯: 'cyan',
  物证: 'orange'
}

export default function MaterialsPage(): React.JSX.Element {
  const navigate = useNavigate()
  const { caseId, current, caseEvidences, scene, setCurrentSceneId } = useCaseContext()
  const materials = useMemo(() => getDigitalMaterialsByCase(caseId), [caseId])
  const [selectedId, setSelectedId] = useState(materials[0]?.id)

  useEffect(() => {
    if (!materials.some((m) => m.id === selectedId)) {
      setSelectedId(materials[0]?.id)
    }
  }, [materials, selectedId])
  const selected = materials.find((m) => m.id === selectedId) ?? materials[0]
  const linkedEvidence: Evidence | undefined = selected?.evidenceId
    ? caseEvidences.find((e) => e.id === selected.evidenceId)
    : undefined
  const selectedImages = useMemo(
    () => (linkedEvidence ? resolveEvidenceImages(linkedEvidence) : []),
    [linkedEvidence]
  )
  const setHighlightIds = useSceneStore((s) => s.setHighlightIds)
  const setFlyTo = useSceneStore((s) => s.setFlyTo)
  const [doc, setDoc] = useState('')

  const markers = useMemo(
    () =>
      materials
        .filter((m) => m.position && (m.evidenceId || m.kind !== '物证'))
        .map((m) => {
          if (m.evidenceId) {
            const e = caseEvidences.find((x) => x.id === m.evidenceId)
            if (e) return e
          }
          return {
            id: m.id,
            caseId: m.caseId,
            sceneId: m.sceneId ?? '',
            name: m.title,
            code: m.code,
            type: '遗留物品' as const,
            status: '已提取' as const,
            position: m.position!,
            extractor: m.source,
            extractTime: m.time,
            area: m.area ?? '',
            chain: m.chain,
            multiSource: [],
            visibleInEpochs: [0, 1, 2]
          }
        }),
    [materials, caseEvidences]
  )

  const treeData = useMemo(() => {
    return KIND_ORDER.map((kind) => {
      const children = materials
        .filter((m) => m.kind === kind)
        .map((m) => ({
          title: `${m.title}（${m.status}）`,
          key: m.id,
          isLeaf: true
        }))
      return {
        title: `${kind}（${children.length}）`,
        key: `kind-${kind}`,
        children
      }
    }).filter((n) => (n.children?.length ?? 0) > 0)
  }, [materials])

  const selectMaterial = (id: string): void => {
    setSelectedId(id)
    const m = materials.find((x) => x.id === id)
    if (!m) return
    if (m.evidenceId) {
      setHighlightIds([m.evidenceId])
      const e = caseEvidences.find((x) => x.id === m.evidenceId)
      if (e) {
        setCurrentSceneId(e.sceneId)
        setFlyTo({ ...e.position, y: e.position.y + 1.5 })
      }
    } else if (m.position) {
      setHighlightIds([m.id])
      if (m.sceneId) setCurrentSceneId(m.sceneId)
      setFlyTo({ ...m.position, y: m.position.y + 1.5 })
    }
  }

  return (
    <SceneWorkbench
      header={
        <>
          <h1 className="page-title" style={{ margin: 0, flex: 1, minWidth: 0 }}>
            多源数字材料 · {materials.length} 项
            {/* {scene && (
              <Typography.Text
                type="secondary"
                style={{ fontSize: 13, marginLeft: 8, fontWeight: 400 }}
              >
                当前现场：{scene.name} · {scene.locationDetail}
              </Typography.Text>
            )} */}
          </h1>
          <Space wrap>
            <Button onClick={() => message.success('已新增材料（Mock）')}>新增材料</Button>
            <Button onClick={() => message.success('已导出材料台账（Mock）')}>批量导出</Button>
            <Button
              type="primary"
              onClick={async () => {
                setDoc('生成中…')
                await streamAssistantReply({
                  userText: '请生成多源数字材料说明摘要，校验证据链完整性',
                  caseId,
                  pathname: '/materials',
                  onChunk: setDoc,
                  onDone: (full) => {
                    setDoc(full)
                    message.success('材料说明已生成')
                  }
                })
              }}
            >
              生成材料说明
            </Button>
            <Button onClick={() => navigate('/human-machine-record')}>人机记录</Button>
          </Space>
        </>
      }
      left={{
        title: '材料分类树',
        width: 280,
        openTitle: '展开材料分类',
        children: (
          <Tree
            treeData={treeData}
            defaultExpandAll
            selectedKeys={selectedId ? [selectedId] : []}
            onSelect={(keys) => {
              const k = String(keys[0] ?? '')
              if (materials.some((m) => m.id === k)) selectMaterial(k)
            }}
          />
        )
      }}
      right={{
        title: '材料详情',
        width: 320,
        openTitle: '展开材料详情',
        children: selected ? (
          <MaterialDetail selected={selected} selectedImages={selectedImages} doc={doc} />
        ) : (
          <Empty description="暂无材料" />
        )
      }}
    >
      <ThreeScene
        markers={markers}
        height="100%"
        modelType={scene?.modelType}
        modelSrc={scene?.modelType === 'lcc-scan' ? scene?.lccSrc : scene?.modelSrc}
        selectedMarkerId={selected?.evidenceId ?? selected?.id ?? null}
        onMarkerClick={(id) => {
          const byEvidence = materials.find((m) => m.evidenceId === id)
          selectMaterial(byEvidence?.id ?? id)
        }}
      />
    </SceneWorkbench>
  )
}

function MaterialDetail({
  selected,
  selectedImages,
  doc
}: {
  selected: DigitalMaterial
  selectedImages: string[]
  doc: string
}): React.JSX.Element {
  return (
    <>
      <Typography.Title level={5} style={{ marginTop: 0 }}>
        <Tag color={KIND_COLOR[selected.kind]}>{selected.kind}</Tag>
        {selected.title}
      </Typography.Title>
      <Descriptions size="small" column={1}>
        <Descriptions.Item label="编号">{selected.code}</Descriptions.Item>
        <Descriptions.Item label="来源">{selected.source}</Descriptions.Item>
        <Descriptions.Item label="时间">{selected.time}</Descriptions.Item>
        <Descriptions.Item label="位置">{selected.area ?? '未挂载空间'}</Descriptions.Item>
        <Descriptions.Item label="状态">
          <Tag>{selected.status}</Tag>
        </Descriptions.Item>
      </Descriptions>
      <Typography.Paragraph style={{ marginTop: 8 }}>{selected.summary}</Typography.Paragraph>

      <Typography.Paragraph strong>附件预览</Typography.Paragraph>
      {selected.kind === '物证' && selectedImages.length > 0 ? (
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
                alt={selected.title}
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
        <div
          style={{
            marginBottom: 16,
            padding: 24,
            border: '1px dashed #2a3344',
            borderRadius: 8,
            textAlign: 'center',
            color: '#9aa8c0',
            background: 'rgba(30,37,51,0.4)'
          }}
        >
          {selected.previewHint}
        </div>
      )}

      <Typography.Paragraph strong>流转时间轴</Typography.Paragraph>
      <Timeline
        items={selected.chain.map((c) => ({
          children: `${c.step} · ${c.operator} · ${c.time}`
        }))}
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
  )
}
