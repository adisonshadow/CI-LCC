export type CaseStage = '勘查中' | '研判中' | '已结案'
export type CaseType = '命案' | '入室盗窃' | '纵火' | '高坠' | '爆炸'
export type EvidenceType = '血迹' | '足迹' | '工具痕' | '遗留物品' | '生物检材'
export type EvidenceStatus = '已提取' | '送检中' | '已出结果' | '已入库'
export type SceneRole = '中心现场' | '关联现场' | '外围现场' | '抛尸点' | '监控点'

export interface Vec3 {
  x: number
  y: number
  z: number
}

/**
 * 标注时记录的相机视角。
 * position 为模型本地坐标（z-up）；heading/pitch/roll 为 Cesium 相机姿态（弧度）。
 */
export interface MarkerViewPose {
  position: Vec3
  heading: number
  pitch: number
  roll?: number
}

export interface GpsCoord {
  /** 纬度 */
  lat: number
  /** 经度 */
  lng: number
  /** 海拔米，可选 */
  altitude?: number
}

/**
 * 现场底层 3D 模型类型：
 * - builtin-room：内置硬编码房间（默认）
 * - splat-scan：实景 3D 高斯泼溅扫描模型（需提供 modelSrc 指向 .splat 文件）
 * - lcc-scan：LCC 官方 Web SDK 直接加载 .lcc2 实景扫描模型（Cesium 渲染、无需转换，
 *   需提供 lccSrc 指向 .lcc2 清单文件，数据目录见 public/lcc2-result）
 */
export type SceneModelType = 'builtin-room' | 'splat-scan' | 'lcc-scan'

/** 单个案发现场（一案可有多个） */
export interface CrimeScene {
  id: string
  caseId: string
  name: string
  role: SceneRole
  /** 行政区划/路名等标准地址 */
  address: string
  /**
   * 地理性描述，如「3栋2单元1502室」「北门岗亭东北面约13米」
   */
  locationDetail: string
  gps: GpsCoord
  /** 补充地理标签 */
  geoTags?: string[]
  deductionPath: DeductionNode[]
  /** 底层 3D 模型类型，默认 builtin-room */
  modelType?: SceneModelType
  /** splat-scan 模式下 .splat 文件的运行时 URL（相对 public） */
  modelSrc?: string
  /** lcc-scan 模式下 .lcc2 清单文件的运行时 URL（相对 public，如 /lcc2-result/夏涛P1.lcc2） */
  lccSrc?: string
}

export interface MultiSourceItem {
  id: string
  kind: '监控' | '通讯' | '证言' | '法医'
  title: string
  summary: string
  time: string
}

export interface ChainStep {
  step: string
  operator: string
  time: string
  note?: string
}

export interface Evidence {
  id: string
  caseId: string
  sceneId: string
  name: string
  code: string
  type: EvidenceType
  status: EvidenceStatus
  position: Vec3
  /**
   * 是否已在场景中落点。
   * - `false`：位置已清除，列表保留，场景不渲染，可再次点击落点
   * - `undefined` / `true`：正常显示
   */
  hasPosition?: boolean
  /**
   * 标注瞬间的相机视角；查看物证时优先还原，避免自动环绕飞到墙内/模型外。
   * 无此字段时回退为按 position 环绕观察。
   */
  viewPose?: MarkerViewPose
  extractor: string
  extractTime: string
  area: string
  chain: ChainStep[]
  multiSource: MultiSourceItem[]
  visibleInEpochs: number[]
  /** 现场照片 / 物证图片 URL（打包后由 Vite 资源路径解析） */
  images?: string[]
}

export interface CaseFeature {
  entryPreference: string
  routePattern: string
  damageMethod: string
  targetPreference: string
}

export interface DeductionNode {
  id: string
  time: string
  label: string
  position: Vec3
}

export interface CrimeCase {
  id: string
  code: string
  name: string
  type: CaseType
  district: string
  officer: string
  stage: CaseStage
  filedAt: string
  summary: string
  features: CaseFeature
  seriesGroup?: string
  riskCount: number
  qualityScore: number
}

export interface TodoItem {
  id: string
  caseId: string
  priority: '高' | '中' | '低'
  title: string
  kind: '待复勘' | '待会商' | '待送检' | '即将到期'
}

export interface TimelineEvent {
  id: string
  caseId: string
  time: string
  title: string
  type: '立案' | '勘查' | '破案' | '会商'
}

export interface TrainingCase {
  id: string
  title: string
  category: CaseType
  difficulty: '初级' | '中级' | '高级'
  knowledge: string
  standardEvidenceIds: string[]
  standardPathLabels: string[]
}

export interface ConsultMessage {
  id: string
  user: string
  role: string
  content: string
  markerId?: string
  time: string
}

export interface PresentationNode {
  id: string
  title: string
  camera: 'overview' | 'center' | 'evidence' | 'route'
  script: string
  /** 关联物证：示证时选中并还原其标注视角（LCC） */
  evidenceId?: string
}

/** 多源数字材料类型 */
export type DigitalMaterialKind = '证言录音' | '监控视频' | '文件' | '通讯' | '物证'

export interface DigitalMaterial {
  id: string
  caseId: string
  sceneId?: string
  kind: DigitalMaterialKind
  title: string
  code: string
  summary: string
  time: string
  source: string
  /** 关联物证 id（物证类材料） */
  evidenceId?: string
  /** 空间位置（可挂载） */
  position?: Vec3
  area?: string
  status: string
  previewHint: string
  chain: ChainStep[]
}

export type TraceKind = '脚印' | '血迹' | '其他痕迹'

export interface TraceTimelineNode {
  id: string
  caseId: string
  sceneId: string
  time: string
  label: string
  position: Vec3
  confidence: '高' | '中' | '低'
  traces: Array<{
    kind: TraceKind
    evidenceId?: string
    title: string
    detail: string
  }>
}

export interface ForgeryFinding {
  id: string
  caseId: string
  severity: '高' | '中' | '低'
  title: string
  left: string
  right: string
  detail: string
  materialIds: string[]
  sceneJump?: string
  status: '待复核' | '已确认' | '已排除'
}

export interface ForgeryCaseSummary {
  caseId: string
  overallScore: number
  riskLabel: string
  summary: string
  materialIds: string[]
  findings: ForgeryFinding[]
}

/** 人机记录：采证/调查过程中的人员、设备与产出 */
export interface HumanMachineDevice {
  /** 设备类型，如 实景扫描 / 取证终端 / 录音设备 */
  type: string
  name: string
  /** 设备编号 */
  code: string
}

export interface HumanMachineOutput {
  /** 产出内容名称 */
  name: string
  /** 文件/材料编号 */
  code: string
  /** 产出类型 */
  kind: string
}

export interface HumanMachineParticipant {
  name: string
  role: string
  org?: string
}

export interface HumanMachineRecord {
  id: string
  caseId: string
  /** 作业时段 */
  time: string
  /** 作业环节 */
  phase: string
  personnel: HumanMachineParticipant[]
  devices: HumanMachineDevice[]
  outputs: HumanMachineOutput[]
  note?: string
}
