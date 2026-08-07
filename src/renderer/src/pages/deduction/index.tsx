import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  Button,
  Form,
  Input,
  InputNumber,
  Radio,
  Slider,
  Tag,
  Typography,
  message
} from 'antd'
import { ThreeScene } from '@/components/ThreeScene'
import { useSceneStore } from '@/stores/sceneStore'
import { streamAssistantReply } from '@/services/ai/chatService'
import { useCaseContext } from '@/hooks/useCaseContext'
import styles from './deduction.module.css'

export default function DeductionPage(): React.JSX.Element {
  const navigate = useNavigate()
  const { caseId, current, scene, sceneEvidences, deductionPath } = useCaseContext()
  const markers = sceneEvidences
  const { walkProgress, setWalkProgress, setBallistics, ballistics } = useSceneStore()
  const [playing, setPlaying] = useState(false)
  const [mode, setMode] = useState<'ai' | 'manual'>('ai')
  const [simType, setSimType] = useState<'枪击' | '高坠' | '爆炸' | '纵火'>('枪击')
  const [hypothesis, setHypothesis] = useState('嫌疑人从北窗翻入')
  const [checks, setChecks] = useState<{ ok: string[]; bad: string[] } | null>(null)
  const [report, setReport] = useState('')

  useEffect(() => {
    if (!playing) return
    const t = setInterval(() => {
      setWalkProgress(Math.min(1, walkProgress + 0.02))
    }, 120)
    return () => clearInterval(t)
  }, [playing, walkProgress, setWalkProgress])

  useEffect(() => {
    if (walkProgress >= 1) setPlaying(false)
  }, [walkProgress])

  useEffect(() => {
    return () => {
      setBallistics(null)
      setWalkProgress(0)
    }
  }, [setBallistics, setWalkProgress])

  return (
    <div className={styles.page}>
      <div className={styles.header}>
        <h1 className={styles.title}>
          案情推演
        </h1>
        <div className={styles.playback}>
          <Button type="primary" size="small" onClick={() => setPlaying(true)}>
            播放
          </Button>
          <Button size="small" onClick={() => setPlaying(false)}>
            暂停
          </Button>
          <Button size="small" onClick={() => setWalkProgress(0)}>
            重置
          </Button>
          <span>进度</span>
          <Slider
            className={styles.progress}
            min={0}
            max={1}
            step={0.01}
            value={walkProgress}
            onChange={(v) => {
              setWalkProgress(v)
              setPlaying(false)
            }}
          />
        </div>
      </div>

      <div className={styles.main}>
        <div className={`page-card ${styles.sceneCard}`}>
          <ThreeScene
            markers={markers}
            walkPath={deductionPath}
            walkPlaying={playing}
            height="100%"
            modelType={scene?.modelType}
            modelSrc={scene?.modelType === 'lcc-scan' ? scene?.lccSrc : scene?.modelSrc}
          />
        </div>

        <div className={`page-card ${styles.panel}`}>
          <Typography.Title level={5} style={{ marginTop: 0 }}>
            推演控制
          </Typography.Title>
          <Typography.Paragraph type="secondary" style={{ fontSize: 12 }}>
            痕迹还原请用
            <Button
              type="link"
              size="small"
              onClick={() => navigate('/timeline-trace')}
              style={{ padding: '0 2px' }}
            >
              时空回溯
            </Button>
          </Typography.Paragraph>
          <Radio.Group
            value={mode}
            onChange={(e) => setMode(e.target.value)}
            style={{ marginBottom: 12 }}
            size="small"
          >
            <Radio.Button value="ai">AI 校验</Radio.Button>
            <Radio.Button value="manual">手动</Radio.Button>
          </Radio.Group>
          <Typography.Paragraph strong style={{ marginBottom: 8 }}>
            专业场景模拟
          </Typography.Paragraph>
          <Radio.Group
            value={simType}
            onChange={(e) => setSimType(e.target.value)}
            optionType="button"
            buttonStyle="solid"
            options={['枪击', '高坠', '爆炸', '纵火']}
            style={{ marginBottom: 12 }}
            size="small"
          />
          {simType === '枪击' ? (
            <Form
              layout="vertical"
              size="small"
              onFinish={(v) => {
                setBallistics({
                  muzzle: { x: v.mx, y: v.my, z: v.mz },
                  impact: { x: v.ix, y: v.iy, z: v.iz }
                })
                message.success('已生成弹道线')
              }}
              initialValues={{ mx: -3, my: 1.4, mz: 2, ix: 2, iy: 1.1, iz: -1 }}
            >
              <Form.Item name="mx" label="枪口X" style={{ marginBottom: 8 }}>
                <InputNumber step={0.1} style={{ width: '100%' }} />
              </Form.Item>
              <Form.Item name="my" label="枪口Y" style={{ marginBottom: 8 }}>
                <InputNumber step={0.1} style={{ width: '100%' }} />
              </Form.Item>
              <Form.Item name="mz" label="枪口Z" style={{ marginBottom: 8 }}>
                <InputNumber step={0.1} style={{ width: '100%' }} />
              </Form.Item>
              <Form.Item name="ix" label="弹着X" style={{ marginBottom: 8 }}>
                <InputNumber step={0.1} style={{ width: '100%' }} />
              </Form.Item>
              <Form.Item name="iy" label="弹着Y" style={{ marginBottom: 8 }}>
                <InputNumber step={0.1} style={{ width: '100%' }} />
              </Form.Item>
              <Form.Item name="iz" label="弹着Z" style={{ marginBottom: 8 }}>
                <InputNumber step={0.1} style={{ width: '100%' }} />
              </Form.Item>
              <Button type="primary" htmlType="submit" block size="small">
                计算弹道
              </Button>
            </Form>
          ) : (
            <Typography.Text type="secondary" style={{ fontSize: 12 }}>
              {simType} Demo 占位：参数表单后续扩展
            </Typography.Text>
          )}
          {ballistics && (
            <Tag color="red" style={{ marginTop: 8 }}>
              弹道已显示
            </Tag>
          )}

          <Typography.Paragraph strong style={{ marginTop: 16, marginBottom: 8 }}>
            案情假设
          </Typography.Paragraph>
          <Input.TextArea
            rows={3}
            value={hypothesis}
            onChange={(e) => setHypothesis(e.target.value)}
          />
          <Button
            style={{ marginTop: 8 }}
            block
            size="small"
            onClick={() => {
              const support = ['北窗内侧足迹朝向室内', '门锁撬痕与改锥类工具吻合']
              const contradict =
                hypothesis.includes('南门') || hypothesis.includes('正门')
                  ? ['窗外足迹方向与南门进入假设矛盾', '正门无明显破坏痕迹']
                  : hypothesis.includes('两人')
                    ? ['现场主要足迹花纹单一，双人协同证据不足']
                    : []
              setChecks({ ok: support, bad: contradict })
            }}
          >
            校验假设
          </Button>
          {checks && (
            <div style={{ marginTop: 8 }}>
              {[...checks.ok.map((t) => ({ t, ok: true })), ...checks.bad.map((t) => ({ t, ok: false }))].map(
                (item) => (
                  <div key={item.t} style={{ marginBottom: 6, fontSize: 12 }}>
                    <Tag color={item.ok ? 'success' : 'error'}>{item.ok ? '支撑' : '矛盾'}</Tag>
                    {item.t}
                  </div>
                )
              )}
            </div>
          )}
          <Button
            type="primary"
            block
            size="small"
            style={{ marginTop: 16 }}
            onClick={async () => {
              await streamAssistantReply({
                userText: `请对假设「${hypothesis}」做校验并生成推演报告（不要做痕迹自动还原）：${current?.summary}`,
                caseId,
                pathname: '/deduction',
                onChunk: setReport,
                onDone: setReport
              })
            }}
          >
            一键假设校验报告
          </Button>
          {report && (
            <Typography.Paragraph style={{ marginTop: 8, whiteSpace: 'pre-wrap', fontSize: 12 }}>
              {report}
            </Typography.Paragraph>
          )}
        </div>
      </div>
    </div>
  )
}
