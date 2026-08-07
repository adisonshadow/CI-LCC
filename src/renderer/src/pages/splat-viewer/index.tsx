import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Button, Popover, Segmented, Select, Slider, Switch } from 'antd'
import { HomeOutlined, SettingOutlined } from '@ant-design/icons'
import styles from './splat-viewer.module.css'

/**
 * 3D 模型查看器（SuperSplat Viewer）
 * - iframe 加载 public/supersplat-viewer/ 静态页，?content= 指定模型、?settings= 指定体验配置
 * - 顶部配置面板可调节：色调映射 / 高精度渲染 / 背景色 / 后处理（锐化·辉光·分级·暗角·色差）/ 相机 FOV
 *   配置变化时动态生成 settings.json（v2 schema），经 data URL 传给播放器
 *   （不用 blob URL：blob 在 iframe 里 fetch 受浏览器同源/CORS 限制会失败）
 */

// 说明：高清模型用 compressed.ply（supersplat 原生支持的格式，readPly 直接解析）。
// 不用 .splat（antimatter15）：播放器对 .splat 会请求 <name>.splat-gsplat 转换缓存，
// 404 后把 HTML 响应交给 PLY 解析器导致 "Invalid ply header"。
const MODELS = [
  { key: 'room-hd', label: 'Room Tour（高清 .ply）', url: '/models/room-tour.compressed.ply' },
  { key: 'room', label: 'Room Tour（原始 .sog）', url: '/Room_tour_L2_PRO_P/data/3dgs/0_0.sog' },
  { key: 'lcc2', label: 'lcc2-result（夏涛P1）', url: '/lcc2-result/data/3dgs/0_0.sog' }
]

const TONEMAPPING = ['none', 'linear', 'filmic', 'hejl', 'aces', 'aces2', 'neutral']

interface ViewerConfig {
  tonemapping: string
  highPrecision: boolean
  bgColor: string
  sharpness: boolean
  sharpnessAmount: number
  bloom: boolean
  bloomIntensity: number
  grading: boolean
  brightness: number
  contrast: number
  saturation: number
  vignette: boolean
  vignetteIntensity: number
  fringing: boolean
  fringingIntensity: number
  fov: number
  /** 渲染预算（百万 splat）：SuperSplat 默认预算会裁剪点导致质量下降，覆盖为模型全量 */
  budget: number
}

const DEFAULT_CFG: ViewerConfig = {
  tonemapping: 'linear',
  highPrecision: false,
  bgColor: '#000000',
  sharpness: false,
  sharpnessAmount: 0.5,
  bloom: false,
  bloomIntensity: 1,
  grading: false,
  brightness: 0,
  contrast: 1,
  saturation: 1,
  vignette: false,
  vignetteIntensity: 0.5,
  fringing: false,
  fringingIntensity: 0.5,
  fov: 75,
  budget: 5
}

/** '#rrggbb' → [r,g,b]（0-1） */
function hexToRgb01(hex: string): [number, number, number] {
  const n = parseInt(hex.replace('#', ''), 16)
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255]
}

/** 生成 ExperienceSettings v2 JSON */
function buildSettings(cfg: ViewerConfig): Record<string, unknown> {
  return {
    version: 2,
    tonemapping: cfg.tonemapping,
    highPrecisionRendering: cfg.highPrecision,
    background: { color: hexToRgb01(cfg.bgColor) },
    postEffectSettings: {
      sharpness: { enabled: cfg.sharpness, amount: cfg.sharpnessAmount },
      bloom: { enabled: cfg.bloom, intensity: cfg.bloomIntensity, blurLevel: 2 },
      grading: {
        enabled: cfg.grading,
        brightness: cfg.brightness,
        contrast: cfg.contrast,
        saturation: cfg.saturation,
        tint: [1, 1, 1]
      },
      vignette: {
        enabled: cfg.vignette,
        intensity: cfg.vignetteIntensity,
        inner: 0.3,
        outer: 0.75,
        curvature: 1
      },
      fringing: { enabled: cfg.fringing, intensity: cfg.fringingIntensity }
    },
    animTracks: [],
    cameras: [{ initial: { position: [0, 2, 0], target: [2, 2, 0], fov: cfg.fov } }],
    annotations: [],
    startMode: 'default'
  }
}

export default function SplatViewerPage(): React.JSX.Element {
  const navigate = useNavigate()
  const [model, setModel] = useState<string>(MODELS[0].key)
  const [cfg, setCfg] = useState<ViewerConfig>(DEFAULT_CFG)
  const [cfgOpen, setCfgOpen] = useState(false)

  const active = MODELS.find((m) => m.key === model) ?? MODELS[0]

  // 配置 → settings JSON → data URL（iframe 通过 ?settings= 加载；
  //  data URL 无源限制，iframe 内 fetch 可靠，无需生命周期管理）
  const settingsUrl = useMemo(() => {
    const json = JSON.stringify(buildSettings(cfg))
    return 'data:application/json;charset=utf-8,' + encodeURIComponent(json)
  }, [cfg])

  // 高精度渲染：settings.highPrecisionRendering + URL ?hpr 双保险（hpr 参数会覆盖 settings）
  // 渲染预算：?budget=N（百万 splat）覆盖 SuperSplat 默认预算，避免裁剪导致质量下降
  const src =
    `/supersplat-viewer/index.html?content=${encodeURIComponent(active.url)}&settings=${encodeURIComponent(settingsUrl)}` +
    (cfg.highPrecision ? '&hpr=true' : '') +
    `&budget=${cfg.budget}`

  const set = <K extends keyof ViewerConfig>(k: K, v: ViewerConfig[K]): void => {
    setCfg((c) => ({ ...c, [k]: v }))
  }

  const row = (label: string, control: React.JSX.Element): React.JSX.Element => (
    <div className={styles.cfgRow}>
      <span className={styles.cfgLabel}>{label}</span>
      {control}
    </div>
  )

  const cfgPanel = (
    <div className={styles.cfgPanel}>
      <div className={styles.cfgSection}>渲染</div>
      {row(
        '色调映射',
        <Select
          size="small"
          style={{ width: 120 }}
          value={cfg.tonemapping}
          onChange={(v) => set('tonemapping', v)}
          options={TONEMAPPING.map((t) => ({ label: t, value: t }))}
        />
      )}
      {row('高精度渲染', <Switch size="small" checked={cfg.highPrecision} onChange={(v) => set('highPrecision', v)} />)}
      {row('背景色', <input type="color" value={cfg.bgColor} onChange={(e) => set('bgColor', e.target.value)} />)}

      <div className={styles.cfgSection}>后处理</div>
      {row('锐化', <Switch size="small" checked={cfg.sharpness} onChange={(v) => set('sharpness', v)} />)}
      {cfg.sharpness &&
        row(
          '锐化强度',
          <Slider style={{ width: 120 }} min={0} max={2} step={0.05} value={cfg.sharpnessAmount} onChange={(v) => set('sharpnessAmount', v)} />
        )}
      {row('辉光', <Switch size="small" checked={cfg.bloom} onChange={(v) => set('bloom', v)} />)}
      {cfg.bloom &&
        row(
          '辉光强度',
          <Slider style={{ width: 120 }} min={0} max={3} step={0.1} value={cfg.bloomIntensity} onChange={(v) => set('bloomIntensity', v)} />
        )}
      {row('色调分级', <Switch size="small" checked={cfg.grading} onChange={(v) => set('grading', v)} />)}
      {cfg.grading && (
        <>
          {row('亮度', <Slider style={{ width: 120 }} min={-1} max={1} step={0.05} value={cfg.brightness} onChange={(v) => set('brightness', v)} />)}
          {row('对比度', <Slider style={{ width: 120 }} min={0} max={2} step={0.05} value={cfg.contrast} onChange={(v) => set('contrast', v)} />)}
          {row('饱和度', <Slider style={{ width: 120 }} min={0} max={2} step={0.05} value={cfg.saturation} onChange={(v) => set('saturation', v)} />)}
        </>
      )}
      {row('暗角', <Switch size="small" checked={cfg.vignette} onChange={(v) => set('vignette', v)} />)}
      {cfg.vignette &&
        row(
          '暗角强度',
          <Slider style={{ width: 120 }} min={0} max={1} step={0.05} value={cfg.vignetteIntensity} onChange={(v) => set('vignetteIntensity', v)} />
        )}
      {row('色差', <Switch size="small" checked={cfg.fringing} onChange={(v) => set('fringing', v)} />)}
      {cfg.fringing &&
        row(
          '色差强度',
          <Slider style={{ width: 120 }} min={0} max={1} step={0.05} value={cfg.fringingIntensity} onChange={(v) => set('fringingIntensity', v)} />
        )}

      <div className={styles.cfgSection}>渲染</div>
      {row(
        '渲染预算（M splat）',
        <Slider style={{ width: 120 }} min={1} max={10} step={0.5} value={cfg.budget} onChange={(v) => set('budget', v)} />
      )}

      <div className={styles.cfgSection}>相机</div>
      {row('初始 FOV（°）', <Slider style={{ width: 120 }} min={15} max={120} step={1} value={cfg.fov} onChange={(v) => set('fov', v)} />)}
    </div>
  )

  return (
    <div className={styles.page}>
      <div className={styles.bar}>
        <Button type="text" icon={<HomeOutlined />} onClick={() => navigate('/')}>
          返回首页
        </Button>
        <span className={styles.barTitle}>3D 模型查看器</span>
        <Segmented
          options={MODELS.map((m) => ({ label: m.label, value: m.key }))}
          value={model}
          onChange={(v) => setModel(v as string)}
        />
        <Popover
          content={cfgPanel}
          title="播放器配置（体验设置）"
          trigger="click"
          open={cfgOpen}
          onOpenChange={setCfgOpen}
          placement="bottomRight"
        >
          <Button size="small" icon={<SettingOutlined />}>
            配置
          </Button>
        </Popover>
      </div>
      <iframe key={model} src={src} className={styles.frame} title="SuperSplat Viewer" allow="fullscreen" />
    </div>
  )
}
