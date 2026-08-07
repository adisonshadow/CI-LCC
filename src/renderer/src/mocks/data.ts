import type {
  CrimeCase,
  CrimeScene,
  Evidence,
  TodoItem,
  TimelineEvent,
  TrainingCase,
  ConsultMessage,
  PresentationNode,
  DigitalMaterial,
  ForgeryCaseSummary,
  TraceTimelineNode,
  HumanMachineRecord
} from '@/types'

/** 20 个案件；seriesGroup 'A' 共享同一作案手法供串并演示 */
export const cases: CrimeCase[] = [
  {
    id: 'c1',
    code: 'A2026-0312',
    name: '城南小区入室命案',
    type: '命案',
    district: '城南分局',
    officer: '张伟',
    stage: '研判中',
    filedAt: '2026-03-12',
    summary: '受害人于家中遇害，北窗有翻入痕迹，客厅至卧室有连续血迹与足迹。',
    features: {
      entryPreference: '北窗翻入',
      routePattern: '客厅→卧室→卫生间逃离',
      damageMethod: '一字改锥撬锁',
      targetPreference: '现金首饰'
    },
    seriesGroup: 'A',
    riskCount: 2,
    qualityScore: 86
  },
  {
    id: 'c2',
    code: 'A2026-0288',
    name: '河东花园入室盗窃',
    type: '入室盗窃',
    district: '河东分局',
    officer: '李娜',
    stage: '勘查中',
    filedAt: '2026-02-28',
    summary: '北侧阳台翻入，卧室梳妆台被撬，手法与系列A高度相似。',
    features: {
      entryPreference: '北窗翻入',
      routePattern: '客厅→卧室→卫生间逃离',
      damageMethod: '一字改锥撬锁',
      targetPreference: '现金首饰'
    },
    seriesGroup: 'A',
    riskCount: 1,
    qualityScore: 78
  },
  {
    id: 'c3',
    code: 'A2026-0215',
    name: '西城公寓入室盗窃',
    type: '入室盗窃',
    district: '西城分局',
    officer: '王强',
    stage: '已结案',
    filedAt: '2026-02-15',
    summary: '同样北窗翻入、改锥撬锁，已抓获嫌疑人。',
    features: {
      entryPreference: '北窗翻入',
      routePattern: '客厅→卧室→卫生间逃离',
      damageMethod: '一字改锥撬锁',
      targetPreference: '现金首饰'
    },
    seriesGroup: 'A',
    riskCount: 0,
    qualityScore: 92
  },
  {
    id: 'c4',
    code: 'A2026-0190',
    name: '东湖路入室盗窃',
    type: '入室盗窃',
    district: '东湖分局',
    officer: '赵敏',
    stage: '研判中',
    filedAt: '2026-01-30',
    summary: '系列A外围案件，手法一致，待确认串并。',
    features: {
      entryPreference: '北窗翻入',
      routePattern: '客厅→卧室→卫生间逃离',
      damageMethod: '一字改锥撬锁',
      targetPreference: '现金首饰'
    },
    seriesGroup: 'A',
    riskCount: 1,
    qualityScore: 81
  },
  {
    id: 'c5',
    code: 'B2026-0401',
    name: '工业园仓库纵火案',
    type: '纵火',
    district: '经开分局',
    officer: '陈军',
    stage: '勘查中',
    filedAt: '2026-04-01',
    summary: '仓库西南角起火点明确，现场有助燃剂痕迹。',
    features: {
      entryPreference: '侧门破坏',
      routePattern: '侧门→货架区→起火点',
      damageMethod: '液压钳剪锁',
      targetPreference: '销毁账目'
    },
    riskCount: 3,
    qualityScore: 70
  },
  {
    id: 'c6',
    code: 'C2026-0318',
    name: '高新区高坠案',
    type: '高坠',
    district: '高新分局',
    officer: '刘洋',
    stage: '研判中',
    filedAt: '2026-03-18',
    summary: '坠点与窗台高度关系待量化校验。',
    features: {
      entryPreference: '楼内进入',
      routePattern: '走廊→窗台',
      damageMethod: '无',
      targetPreference: '无'
    },
    riskCount: 2,
    qualityScore: 75
  },
  {
    id: 'c7',
    code: 'D2026-0220',
    name: '旧城巷入室盗窃',
    type: '入室盗窃',
    district: '古城分局',
    officer: '周杰',
    stage: '已结案',
    filedAt: '2026-02-20',
    summary: '南门踹门进入，手法与系列A不同。',
    features: {
      entryPreference: '南门踹门',
      routePattern: '门口→客厅→厨房',
      damageMethod: '脚踹门锁',
      targetPreference: '家电'
    },
    riskCount: 0,
    qualityScore: 88
  },
  {
    id: 'c8',
    code: 'E2026-0410',
    name: '滨江路命案',
    type: '命案',
    district: '滨江分局',
    officer: '孙丽',
    stage: '勘查中',
    filedAt: '2026-04-10',
    summary: '客厅中心有大量血迹，疑似近距离冲突。',
    features: {
      entryPreference: '正门',
      routePattern: '正门→客厅中心',
      damageMethod: '无',
      targetPreference: '人身'
    },
    riskCount: 1,
    qualityScore: 80
  },
  {
    id: 'c9',
    code: 'F2026-0112',
    name: '城北工地爆炸警情',
    type: '爆炸',
    district: '城北分局',
    officer: '马超',
    stage: '已结案',
    filedAt: '2026-01-12',
    summary: '施工爆破误报，已排除刑事。',
    features: {
      entryPreference: '工地入口',
      routePattern: '入口→爆点',
      damageMethod: '无',
      targetPreference: '无'
    },
    riskCount: 0,
    qualityScore: 95
  },
  {
    id: 'c10',
    code: 'A2026-0415',
    name: '新区人才公寓盗窃',
    type: '入室盗窃',
    district: '新区派出所',
    officer: '吴芳',
    stage: '勘查中',
    filedAt: '2026-04-15',
    summary: '新发案件，初步判断与系列A手法接近。',
    features: {
      entryPreference: '北窗翻入',
      routePattern: '客厅→卧室→卫生间逃离',
      damageMethod: '一字改锥撬锁',
      targetPreference: '现金首饰'
    },
    seriesGroup: 'A',
    riskCount: 0,
    qualityScore: 72
  },
  {
    id: 'c11',
    code: 'G2026-0420',
    name: '南站商圈金店盗窃',
    type: '入室盗窃',
    district: '南站分局',
    officer: '何俊',
    stage: '勘查中',
    filedAt: '2026-04-20',
    summary: '凌晨砸窗进入金店，监控显示两名蒙面男子快速撤离。',
    features: {
      entryPreference: '临街橱窗砸破',
      routePattern: '橱窗→柜台→后门逃离',
      damageMethod: '铁锤砸玻璃',
      targetPreference: '黄金饰品'
    },
    riskCount: 1,
    qualityScore: 76
  },
  {
    id: 'c12',
    code: 'H2026-0418',
    name: '空港物流园纵火案',
    type: '纵火',
    district: '空港分局',
    officer: '邓蕾',
    stage: '研判中',
    filedAt: '2026-04-18',
    summary: '快递分拣仓东北角起火，疑似人为泼洒助燃剂。',
    features: {
      entryPreference: '卸货口翻入',
      routePattern: '卸货口→分拣线→起火点',
      damageMethod: '剪断卷帘门锁',
      targetPreference: '销毁包裹'
    },
    riskCount: 2,
    qualityScore: 71
  },
  {
    id: 'c13',
    code: 'I2026-0412',
    name: '湖畔别墅命案',
    type: '命案',
    district: '西湖分局',
    officer: '曹磊',
    stage: '研判中',
    filedAt: '2026-04-12',
    summary: '别墅主卧发现受害人，花园围墙有翻越痕迹。',
    features: {
      entryPreference: '后院围墙翻入',
      routePattern: '花园→客厅→主卧',
      damageMethod: '无',
      targetPreference: '人身'
    },
    riskCount: 2,
    qualityScore: 83
  },
  {
    id: 'c14',
    code: 'J2026-0408',
    name: '地铁站高坠警情',
    type: '高坠',
    district: '轨交分局',
    officer: '冯雪',
    stage: '勘查中',
    filedAt: '2026-04-08',
    summary: '换乘大厅夹层护栏内侧有擦蹭，坠点位于站厅地面。',
    features: {
      entryPreference: '站厅进入',
      routePattern: '扶梯→夹层护栏',
      damageMethod: '无',
      targetPreference: '无'
    },
    riskCount: 1,
    qualityScore: 74
  },
  {
    id: 'c15',
    code: 'K2026-0405',
    name: '化工厂疑似爆炸',
    type: '爆炸',
    district: '化工园区派出所',
    officer: '蒋平',
    stage: '研判中',
    filedAt: '2026-04-05',
    summary: '罐区旁空地发现爆炸残留，排除生产事故待查。',
    features: {
      entryPreference: '园区侧门',
      routePattern: '侧门→罐区空地',
      damageMethod: '无',
      targetPreference: '设施破坏'
    },
    riskCount: 3,
    qualityScore: 68
  },
  {
    id: 'c16',
    code: 'A2026-0402',
    name: '望江苑入室盗窃',
    type: '入室盗窃',
    district: '望江派出所',
    officer: '沈婷',
    stage: '勘查中',
    filedAt: '2026-04-02',
    summary: '北阳台翻入，手法与系列A高度吻合。',
    features: {
      entryPreference: '北窗翻入',
      routePattern: '客厅→卧室→卫生间逃离',
      damageMethod: '一字改锥撬锁',
      targetPreference: '现金首饰'
    },
    seriesGroup: 'A',
    riskCount: 0,
    qualityScore: 79
  },
  {
    id: 'c17',
    code: 'L2026-0328',
    name: '夜市摊主被砍伤案',
    type: '命案',
    district: '城中分局',
    officer: '韩冰',
    stage: '已结案',
    filedAt: '2026-03-28',
    summary: '夜市过道发生持刀冲突，嫌疑人已被抓获。',
    features: {
      entryPreference: '摊位过道',
      routePattern: '摊位→过道冲突点→逃离',
      damageMethod: '刀具砍击',
      targetPreference: '人身'
    },
    riskCount: 0,
    qualityScore: 91
  },
  {
    id: 'c18',
    code: 'M2026-0325',
    name: '废弃厂房纵火案',
    type: '纵火',
    district: '城西分局',
    officer: '罗凯',
    stage: '勘查中',
    filedAt: '2026-03-25',
    summary: '废弃纺织厂房二层起火，现场发现多个起火点。',
    features: {
      entryPreference: '破损围墙',
      routePattern: '围墙→楼梯→二层车间',
      damageMethod: '撬开铁门',
      targetPreference: '销毁现场'
    },
    riskCount: 2,
    qualityScore: 73
  },
  {
    id: 'c19',
    code: 'N2026-0322',
    name: '大学城宿舍盗窃',
    type: '入室盗窃',
    district: '大学城派出所',
    officer: '许晴',
    stage: '研判中',
    filedAt: '2026-03-22',
    summary: '连续三晚宿舍被盗笔记本电脑，门锁未见破坏。',
    features: {
      entryPreference: '技术开锁',
      routePattern: '走廊→宿舍门口→书桌',
      damageMethod: '万能钥匙',
      targetPreference: '电子产品'
    },
    riskCount: 1,
    qualityScore: 77
  },
  {
    id: 'c20',
    code: 'O2026-0316',
    name: '高速服务区爆炸物警情',
    type: '爆炸',
    district: '高速交警大队',
    officer: '唐辉',
    stage: '已结案',
    filedAt: '2026-03-16',
    summary: '服务区停车场发现疑似爆炸装置，经排爆确认为仿真装置。',
    features: {
      entryPreference: '停车场',
      routePattern: '入口→停车位',
      damageMethod: '无',
      targetPreference: '无'
    },
    riskCount: 0,
    qualityScore: 94
  },
  {
    id: 'c21',
    code: 'P2026-0804',
    name: '鸿升大楼非正常死亡案',
    type: '命案',
    district: '城中派出所',
    officer: '夏涛',
    stage: '勘查中',
    filedAt: '2026-08-04',
    summary: '鸿升大楼9527室发现一具男尸，现场门窗完好，死因待查。已用 PortalCam 扫描建立实景三维现场。',
    features: {
      entryPreference: '正门进入',
      routePattern: '走廊→办公室门口→工位',
      damageMethod: '待定',
      targetPreference: '人身'
    },
    riskCount: 1,
    qualityScore: 80
  },
  {
    id: 'c22',
    code: 'E2026-0804',
    name: '临港产业园办公楼盗窃案',
    type: '入室盗窃',
    district: '临港分局',
    officer: '夏涛',
    stage: '勘查中',
    filedAt: '2026-08-04',
    summary: '临港产业园办公楼 3 层办公区失窃，现场已用 PortalCam 实景扫描，经 LCC 官方 Web SDK 直载渲染（.lcc2 不转换）。',
    features: {
      entryPreference: '侧门进入',
      routePattern: '走廊→工位区→财务室',
      damageMethod: '撬锁',
      targetPreference: '笔记本'
    },
    riskCount: 1,
    qualityScore: 82
  }
]

const indoorPath = [
  { id: 'd1', time: '00:00', label: '北窗入口', position: { x: -4, y: 0.1, z: 3 } },
  { id: 'd2', time: '00:05', label: '客厅翻动', position: { x: -1, y: 0.1, z: 1 } },
  { id: 'd3', time: '00:12', label: '卧室中心', position: { x: 2, y: 0.1, z: -1 } },
  { id: 'd4', time: '00:18', label: '南门逃离', position: { x: 0, y: 0.1, z: -4 } }
]

/** 案发现场：一案可对应多个现场，含 GPS 与地理描述 */
export const scenes: CrimeScene[] = [
  {
    id: 'c1-s1',
    caseId: 'c1',
    name: '中心现场·1502室',
    role: '中心现场',
    address: '本市城南区锦绣路88号城南花园小区',
    locationDetail: '3栋2单元1502室（15层）',
    gps: { lat: 31.230416, lng: 121.473701, altitude: 48 },
    geoTags: ['住宅', '高层', '两室一厅'],
    deductionPath: indoorPath
  },
  {
    id: 'c1-s2',
    caseId: 'c1',
    name: '北侧外围窗下',
    role: '外围现场',
    address: '本市城南区锦绣路88号城南花园小区',
    locationDetail: '3栋北侧绿化带，相对1502室北窗东北面约13米',
    gps: { lat: 31.230501, lng: 121.473812, altitude: 12 },
    geoTags: ['室外', '翻入路径'],
    deductionPath: [
      { id: 'd1', time: '00:00', label: '绿化带落脚', position: { x: -2, y: 0.1, z: 2 } },
      { id: 'd2', time: '00:03', label: '北窗外侧', position: { x: 0, y: 0.1, z: 0 } }
    ]
  },
  {
    id: 'c1-s3',
    caseId: 'c1',
    name: '地下车库关联点',
    role: '监控点',
    address: '本市城南区锦绣路88号城南花园小区地下车库',
    locationDetail: '地下B1层A区车位廊道，靠近3号电梯厅西南约8米',
    gps: { lat: 31.230280, lng: 121.473650, altitude: -4 },
    geoTags: ['地下', '监控覆盖'],
    deductionPath: [
      { id: 'd1', time: '00:00', label: '车库入口', position: { x: -3, y: 0.1, z: 0 } },
      { id: 'd2', time: '00:02', label: '电梯厅', position: { x: 2, y: 0.1, z: 1 } }
    ]
  },
  {
    id: 'c2-s1',
    caseId: 'c2',
    name: '中心现场·卧室',
    role: '中心现场',
    address: '本市河东区翠湖路16号河东花园',
    locationDetail: '12栋1单元803室',
    gps: { lat: 31.245102, lng: 121.512330, altitude: 28 },
    geoTags: ['住宅'],
    deductionPath: indoorPath
  },
  {
    id: 'c2-s2',
    caseId: 'c2',
    name: '北侧阳台外围',
    role: '外围现场',
    address: '本市河东区翠湖路16号河东花园',
    locationDetail: '12栋北阳台外侧消防通道，阳台正下方偏东约6米',
    gps: { lat: 31.245160, lng: 121.512410, altitude: 6 },
    geoTags: ['翻入点'],
    deductionPath: [
      { id: 'd1', time: '00:00', label: '消防通道', position: { x: -2, y: 0.1, z: 1 } },
      { id: 'd2', time: '00:02', label: '阳台外', position: { x: 0, y: 0.1, z: 0 } }
    ]
  },
  {
    id: 'c3-s1',
    caseId: 'c3',
    name: '中心现场',
    role: '中心现场',
    address: '本市西城区学院路9号西城公寓',
    locationDetail: 'B座17层1706室',
    gps: { lat: 31.218880, lng: 121.445210 },
    deductionPath: indoorPath
  },
  {
    id: 'c4-s1',
    caseId: 'c4',
    name: '中心现场',
    role: '中心现场',
    address: '本市东湖区东湖路221号',
    locationDetail: '东湖路221号2单元401室',
    gps: { lat: 31.255010, lng: 121.490120 },
    deductionPath: indoorPath
  },
  {
    id: 'c5-s1',
    caseId: 'c5',
    name: '仓库起火点',
    role: '中心现场',
    address: '本市经开区工业园三路66号',
    locationDetail: '3号库房西南角货架区，距侧门内侧约18米',
    gps: { lat: 31.198220, lng: 121.560440 },
    geoTags: ['厂房', '纵火'],
    deductionPath: [
      { id: 'd1', time: '00:00', label: '侧门', position: { x: -3, y: 0.1, z: -2 } },
      { id: 'd2', time: '00:08', label: '起火点', position: { x: 2, y: 0.1, z: 2 } }
    ]
  },
  {
    id: 'c5-s2',
    caseId: 'c5',
    name: '侧门破坏点',
    role: '关联现场',
    address: '本市经开区工业园三路66号',
    locationDetail: '3号库房西侧门，面向厂区通道',
    gps: { lat: 31.198180, lng: 121.560380 },
    deductionPath: [{ id: 'd1', time: '00:00', label: '侧门', position: { x: 0, y: 0.1, z: 0 } }]
  },
  {
    id: 'c6-s1',
    caseId: 'c6',
    name: '窗台坠落关联',
    role: '中心现场',
    address: '本市高新区科技大道88号',
    locationDetail: '研发楼A座22层走廊西侧窗台',
    gps: { lat: 31.275500, lng: 121.601200, altitude: 78 },
    deductionPath: [
      { id: 'd1', time: '00:00', label: '走廊', position: { x: -2, y: 0.1, z: 0 } },
      { id: 'd2', time: '00:03', label: '窗台', position: { x: 3, y: 0.1, z: 0 } }
    ]
  },
  {
    id: 'c6-s2',
    caseId: 'c6',
    name: '地面坠点',
    role: '关联现场',
    address: '本市高新区科技大道88号',
    locationDetail: '研发楼A座西侧广场硬质铺装，窗台正下方偏南约4米',
    gps: { lat: 31.275420, lng: 121.601150, altitude: 8 },
    deductionPath: [{ id: 'd1', time: '00:00', label: '坠点', position: { x: 0, y: 0.1, z: 0 } }]
  },
  {
    id: 'c7-s1',
    caseId: 'c7',
    name: '中心现场',
    role: '中心现场',
    address: '本市古城区旧城巷47号',
    locationDetail: '旧城巷47号一楼临街铺面后宅',
    gps: { lat: 31.221100, lng: 121.470800 },
    deductionPath: [
      { id: 'd1', time: '00:00', label: '南门', position: { x: 0, y: 0.1, z: -4 } },
      { id: 'd2', time: '00:05', label: '客厅', position: { x: -1, y: 0.1, z: 1 } }
    ]
  },
  {
    id: 'c8-s1',
    caseId: 'c8',
    name: '中心现场·客厅',
    role: '中心现场',
    address: '本市滨江区滨江大道120号',
    locationDetail: '滨江华庭5栋3单元1201室客厅',
    gps: { lat: 31.239900, lng: 121.498700 },
    deductionPath: [
      { id: 'd1', time: '00:00', label: '正门', position: { x: 0, y: 0.1, z: -4 } },
      { id: 'd2', time: '00:04', label: '冲突点', position: { x: 0, y: 0.1, z: 0 } }
    ]
  },
  {
    id: 'c9-s1',
    caseId: 'c9',
    name: '工地爆点',
    role: '中心现场',
    address: '本市城北区建设路工地',
    locationDetail: '基坑东侧临建区，距围挡大门内侧约35米',
    gps: { lat: 31.290100, lng: 121.455600 },
    deductionPath: [
      { id: 'd1', time: '00:00', label: '入口', position: { x: -4, y: 0.1, z: 0 } },
      { id: 'd2', time: '00:02', label: '爆点', position: { x: 1, y: 0.1, z: 1 } }
    ]
  },
  {
    id: 'c10-s1',
    caseId: 'c10',
    name: '中心现场',
    role: '中心现场',
    address: '本市新区人才路66号人才公寓',
    locationDetail: 'C栋11层1108室',
    gps: { lat: 31.268800, lng: 121.530200 },
    deductionPath: indoorPath
  },
  {
    id: 'c10-s2',
    caseId: 'c10',
    name: '楼道监控点',
    role: '监控点',
    address: '本市新区人才路66号人才公寓',
    locationDetail: 'C栋11层西侧消防楼梯间门口',
    gps: { lat: 31.268820, lng: 121.530160 },
    deductionPath: [{ id: 'd1', time: '00:00', label: '楼梯间', position: { x: 0, y: 0.1, z: 0 } }]
  },
  {
    id: 'c11-s1',
    caseId: 'c11',
    name: '金店中心现场',
    role: '中心现场',
    address: '本市南站商圈步行街12号',
    locationDetail: '金辉珠宝店一层营业厅',
    gps: { lat: 31.154200, lng: 121.480500 },
    deductionPath: [
      { id: 'd1', time: '00:00', label: '橱窗', position: { x: -3, y: 0.1, z: 2 } },
      { id: 'd2', time: '00:03', label: '柜台', position: { x: 0, y: 0.1, z: 0 } },
      { id: 'd3', time: '00:06', label: '后门', position: { x: 3, y: 0.1, z: -2 } }
    ]
  },
  {
    id: 'c11-s2',
    caseId: 'c11',
    name: '后门巷道',
    role: '外围现场',
    address: '本市南站商圈步行街12号后巷',
    locationDetail: '金店后门巷道东侧约20米垃圾桶旁',
    gps: { lat: 31.154260, lng: 121.480620 },
    deductionPath: [{ id: 'd1', time: '00:00', label: '巷道', position: { x: 0, y: 0.1, z: 0 } }]
  },
  {
    id: 'c12-s1',
    caseId: 'c12',
    name: '分拣仓起火点',
    role: '中心现场',
    address: '本市空港物流园三期8号库',
    locationDetail: '分拣仓东北角传送带区域',
    gps: { lat: 31.152800, lng: 121.805100 },
    deductionPath: [
      { id: 'd1', time: '00:00', label: '卸货口', position: { x: -4, y: 0.1, z: 0 } },
      { id: 'd2', time: '00:05', label: '起火点', position: { x: 2, y: 0.1, z: 2 } }
    ]
  },
  {
    id: 'c13-s1',
    caseId: 'c13',
    name: '主卧中心现场',
    role: '中心现场',
    address: '本市西湖区湖畔路188号',
    locationDetail: '湖畔别墅区B12栋主卧二层',
    gps: { lat: 31.210400, lng: 120.135600 },
    deductionPath: [
      { id: 'd1', time: '00:00', label: '花园', position: { x: -3, y: 0.1, z: 3 } },
      { id: 'd2', time: '00:08', label: '主卧', position: { x: 1, y: 0.1, z: -1 } }
    ]
  },
  {
    id: 'c13-s2',
    caseId: 'c13',
    name: '后院围墙',
    role: '外围现场',
    address: '本市西湖区湖畔路188号',
    locationDetail: 'B12栋后院南侧围墙外绿化带',
    gps: { lat: 31.210350, lng: 120.135680 },
    deductionPath: [{ id: 'd1', time: '00:00', label: '围墙', position: { x: 0, y: 0.1, z: 0 } }]
  },
  {
    id: 'c14-s1',
    caseId: 'c14',
    name: '夹层护栏',
    role: '中心现场',
    address: '本市地铁2号线中央公园站',
    locationDetail: '换乘大厅夹层西侧护栏',
    gps: { lat: 31.228900, lng: 121.460200, altitude: 12 },
    deductionPath: [
      { id: 'd1', time: '00:00', label: '扶梯', position: { x: -2, y: 0.1, z: 0 } },
      { id: 'd2', time: '00:02', label: '护栏', position: { x: 2, y: 0.1, z: 0 } }
    ]
  },
  {
    id: 'c14-s2',
    caseId: 'c14',
    name: '站厅坠点',
    role: '关联现场',
    address: '本市地铁2号线中央公园站',
    locationDetail: '站厅地面，相对夹层护栏正下方偏北约3米',
    gps: { lat: 31.228930, lng: 121.460180, altitude: 0 },
    deductionPath: [{ id: 'd1', time: '00:00', label: '坠点', position: { x: 0, y: 0.1, z: 0 } }]
  },
  {
    id: 'c15-s1',
    caseId: 'c15',
    name: '罐区空地',
    role: '中心现场',
    address: '本市化工园区纬五路9号',
    locationDetail: '3号罐区东侧空地，距围栏约15米',
    gps: { lat: 30.890100, lng: 121.720400 },
    deductionPath: [
      { id: 'd1', time: '00:00', label: '侧门', position: { x: -4, y: 0.1, z: 0 } },
      { id: 'd2', time: '00:04', label: '爆点', position: { x: 1, y: 0.1, z: 1 } }
    ]
  },
  {
    id: 'c16-s1',
    caseId: 'c16',
    name: '中心现场',
    role: '中心现场',
    address: '本市望江区望江苑小区',
    locationDetail: '7栋3单元602室',
    gps: { lat: 31.205600, lng: 121.490800 },
    deductionPath: indoorPath
  },
  {
    id: 'c17-s1',
    caseId: 'c17',
    name: '夜市过道',
    role: '中心现场',
    address: '本市城中区美食街夜市',
    locationDetail: 'B区12–15号摊位过道',
    gps: { lat: 31.235100, lng: 121.475300 },
    deductionPath: [
      { id: 'd1', time: '00:00', label: '摊位', position: { x: -1, y: 0.1, z: 1 } },
      { id: 'd2', time: '00:01', label: '冲突点', position: { x: 0, y: 0.1, z: 0 } }
    ]
  },
  {
    id: 'c18-s1',
    caseId: 'c18',
    name: '二层车间',
    role: '中心现场',
    address: '本市城西区旧工业大道66号',
    locationDetail: '废弃纺织厂房二层东侧车间',
    gps: { lat: 31.198700, lng: 121.410200 },
    deductionPath: [
      { id: 'd1', time: '00:00', label: '围墙', position: { x: -4, y: 0.1, z: 2 } },
      { id: 'd2', time: '00:06', label: '起火点', position: { x: 1, y: 0.1, z: 0 } }
    ]
  },
  {
    id: 'c19-s1',
    caseId: 'c19',
    name: '宿舍现场',
    role: '中心现场',
    address: '本市大学城学府路1号',
    locationDetail: '学生公寓D栋4层408室',
    gps: { lat: 31.280500, lng: 121.550100 },
    deductionPath: [
      { id: 'd1', time: '00:00', label: '走廊', position: { x: -2, y: 0.1, z: 0 } },
      { id: 'd2', time: '00:02', label: '书桌', position: { x: 1, y: 0.1, z: -1 } }
    ]
  },
  {
    id: 'c19-s2',
    caseId: 'c19',
    name: '楼道监控',
    role: '监控点',
    address: '本市大学城学府路1号',
    locationDetail: 'D栋4层电梯厅摄像头覆盖区',
    gps: { lat: 31.280520, lng: 121.550080 },
    deductionPath: [{ id: 'd1', time: '00:00', label: '电梯厅', position: { x: 0, y: 0.1, z: 0 } }]
  },
  {
    id: 'c20-s1',
    caseId: 'c20',
    name: '停车场排爆点',
    role: '中心现场',
    address: '本市沪杭高速临港服务区',
    locationDetail: '大型车停车场C区18号车位',
    gps: { lat: 30.920300, lng: 121.630800 },
    deductionPath: [
      { id: 'd1', time: '00:00', label: '入口', position: { x: -3, y: 0.1, z: 0 } },
      { id: 'd2', time: '00:02', label: '车位', position: { x: 1, y: 0.1, z: 0 } }
    ]
  },
  {
    id: 'c21-s1',
    caseId: 'c21',
    name: '鸿升大楼9527室',
    role: '中心现场',
    address: '本市城中区鸿升路1号鸿升大楼',
    locationDetail: '9层9527室（PortalCam 实景扫描）',
    gps: { lat: 31.235600, lng: 121.481200, altitude: 32 },
    geoTags: ['办公楼', '实景扫描', '3DGS'],
    modelType: 'splat-scan',
    modelSrc: '/models/office.splat',
    // 坐标在扫描模型归一化后（居中至原点）的空间中给出，可在 UI 内观察后微调
    deductionPath: [
      { id: 'd1', time: '00:00', label: '办公室门口', position: { x: -4, y: 0.2, z: 0 } },
      { id: 'd2', time: '00:08', label: '工位区', position: { x: 0, y: 0.2, z: 0 } },
      { id: 'd3', time: '00:15', label: '遗体发现点', position: { x: 3, y: 0.2, z: -1 } },
      { id: 'd4', time: '00:22', label: '窗台勘察', position: { x: 4, y: 0.2, z: 2 } }
    ]
  },
  {
    id: 'c22-s1',
    caseId: 'c22',
    name: '产业园3层办公区',
    role: '中心现场',
    address: '本市临港区海港大道1188号临港产业园',
    locationDetail: '3层办公区（PortalCam 实景扫描 · LCC 直载）',
    gps: { lat: 30.920300, lng: 121.630800, altitude: 12 },
    geoTags: ['办公楼', '实景扫描', 'LCC'],
    modelType: 'lcc-scan',
    lccSrc: '/lcc2-result/夏涛P1.lcc2',
    // 坐标取自 .lcc2 root 包围盒（min[-10.1,-12.7,-3.15] max[22.8,7.4,4.28]）本地空间，
    // 经 LccScene 以场景 gps 为锚点（eastNorthUp）换算到 Cesium 世界坐标
    deductionPath: [
      { id: 'd1', time: '00:00', label: '侧门入口', position: { x: 0.7094, y: -2.433, z: 0.3453 } },
      { id: 'd2', time: '00:05', label: '工位烟头', position: { x: -3.1262, y: -0.3439, z: -0.1626 } },
      { id: 'd3', time: '00:09', label: '工位旁遗留', position: { x: 0.7829, y: 0.2033, z: -0.5279 } },
      { id: 'd4', time: '00:14', label: '走廊足迹', position: { x: -3.098, y: 1.1794, z: -0.2739 } },
      { id: 'd5', time: '00:20', label: '财务室门', position: { x: -1.5367, y: 2.3467, z: -0.6893 } },
      { id: 'd6', time: '00:26', label: '东窗侧', position: { x: -4.2776, y: 0.6598, z: -0.1973 } }
    ]
  },
  {
    id: 'c22-s2',
    caseId: 'c22',
    name: '产业园二楼展厅',
    role: '关联现场',
    address: '本市临港区海港大道1188号临港产业园',
    locationDetail: '2楼展厅（PortalCam 实景扫描 · LCC 直载）',
    gps: { lat: 30.920300, lng: 121.630800, altitude: 12 },
    geoTags: ['展厅', '实景扫描', 'LCC'],
    modelType: 'lcc-scan',
    lccSrc: '/Room_tour_L2_PRO_P/meta.lcc2',
    // 坐标取自 poses 轨迹范围（min[-6.58,-12.71,-0.01] max[8.38,0.40,1.78]）本地空间，
    // 模型 root bbox 较大（min[-150.5,-137,-16.2] max[18.5,75.9,26.8]），轨迹位于模型内
    deductionPath: [
      { id: 'd1', time: '00:00', label: '展厅入口', position: { x: -5, y: -10, z: 0.8 } },
      { id: 'd2', time: '00:10', label: '展品区', position: { x: 2, y: -6, z: 0.9 } },
      { id: 'd3', time: '00:18', label: '立柱角落', position: { x: 6, y: -1, z: 0.9 } },
      { id: 'd4', time: '00:25', label: '后门通道', position: { x: -3, y: -12, z: 0.8 } }
    ]
  }
]

function makeEvidence(
  caseId: string,
  sceneId: string,
  items: Array<Partial<Evidence> & Pick<Evidence, 'id' | 'name' | 'type' | 'position' | 'area'>>
): Evidence[] {
  return items.map((item, i) => ({
    id: item.id,
    caseId,
    sceneId: item.sceneId ?? sceneId,
    name: item.name,
    code: `${caseId.toUpperCase()}-W${String(i + 1).padStart(2, '0')}`,
    type: item.type,
    status: item.status ?? (i % 3 === 0 ? '送检中' : i % 3 === 1 ? '已出结果' : '已提取'),
    position: item.position,
    hasPosition: item.hasPosition,
    viewPose: item.viewPose,
    extractor: item.extractor ?? '痕检组',
    extractTime: item.extractTime ?? '2026-03-12 09:20',
    area: item.area,
    chain: item.chain ?? [
      { step: '提取', operator: '痕检组', time: '2026-03-12 09:20' },
      { step: '封装', operator: '痕检组', time: '2026-03-12 09:35' },
      { step: '送检', operator: '法技大队', time: '2026-03-12 14:00' },
      ...(i % 3 === 1
        ? [
            { step: '鉴定', operator: '市局鉴定中心', time: '2026-03-14 16:00' },
            { step: '入库', operator: '物证室', time: '2026-03-15 10:00' }
          ]
        : [])
    ],
    multiSource: item.multiSource ?? [
      {
        id: `${item.id}-ms1`,
        kind: '监控',
        title: '单元楼北侧摄像头',
        summary: '案发前23:40可见戴帽男子靠近北窗。',
        time: '2026-03-11 23:40'
      },
      {
        id: `${item.id}-ms2`,
        kind: '证言',
        title: '邻居证言',
        summary: '听到客厅有拖拽声约两分钟。',
        time: '2026-03-12 08:10'
      },
      {
        id: `${item.id}-ms3`,
        kind: '通讯',
        title: '受害人末通',
        summary: '末通号码归属外地，通话42秒。',
        time: '2026-03-11 22:15'
      }
    ],
    visibleInEpochs: item.visibleInEpochs ?? [0, 1, 2]
  }))
}

const sharedMarkers = [
  { id: 'e-blood-1', name: '客厅血迹点', type: '血迹' as const, position: { x: 0.5, y: 0.15, z: 0.5 }, area: '客厅' },
  { id: 'e-blood-2', name: '卧室血迹拖拽', type: '血迹' as const, position: { x: 2.5, y: 0.15, z: 2 }, area: '卧室' },
  { id: 'e-foot-1', name: '北窗内侧足迹', type: '足迹' as const, position: { x: 0, y: 0.1, z: -4 }, area: '北窗' },
  { id: 'e-tool-1', name: '窗户撬压痕', type: '工具痕' as const, position: { x: 1.2, y: 1.4, z: -4.85 }, area: '北窗' },
  { id: 'e-item-1', name: '遗留手套', type: '遗留物品' as const, position: { x: 2, y: 0.2, z: 1.2 }, area: '卧室' },
  { id: 'e-bio-1', name: '窗台生物检材', type: '生物检材' as const, position: { x: -0.8, y: 1.0, z: -4.85 }, area: '北窗' }
]

export const evidences: Evidence[] = [
  ...makeEvidence(
    'c1',
    'c1-s1',
    sharedMarkers.map((m) => ({ ...m, id: `c1-${m.id}` }))
  ),
  ...makeEvidence('c1', 'c1-s2', [
    {
      id: 'c1-e-out-1',
      name: '窗下踩踏痕',
      type: '足迹',
      position: { x: -1, y: 0.1, z: 1 },
      area: '绿化带'
    },
    {
      id: 'c1-e-out-2',
      name: '烟蒂检材',
      type: '生物检材',
      position: { x: 0.5, y: 0.1, z: 0 },
      area: '窗下'
    }
  ]),
  ...makeEvidence('c1', 'c1-s3', [
    {
      id: 'c1-e-park-1',
      name: '轮胎摩擦痕',
      type: '工具痕',
      position: { x: -2, y: 0.1, z: 0 },
      area: '车位廊道'
    }
  ]),
  ...makeEvidence(
    'c2',
    'c2-s1',
    sharedMarkers.slice(0, 5).map((m) => ({ ...m, id: `c2-${m.id}`, visibleInEpochs: [0, 1] }))
  ),
  ...makeEvidence('c2', 'c2-s2', [
    {
      id: 'c2-e-out-1',
      name: '阳台外足迹',
      type: '足迹',
      position: { x: 0, y: 0.1, z: 0 },
      area: '消防通道'
    }
  ]),
  ...makeEvidence(
    'c3',
    'c3-s1',
    sharedMarkers.map((m) => ({ ...m, id: `c3-${m.id}` }))
  ),
  ...makeEvidence(
    'c4',
    'c4-s1',
    sharedMarkers.slice(0, 4).map((m) => ({ ...m, id: `c4-${m.id}` }))
  ),
  ...makeEvidence('c5', 'c5-s1', [
    { id: 'c5-e1', name: '助燃剂痕迹', type: '遗留物品', position: { x: 2, y: 0.1, z: 2 }, area: '货架区' }
  ]),
  ...makeEvidence('c5', 'c5-s2', [
    { id: 'c5-e2', name: '剪断锁具', type: '工具痕', position: { x: -3, y: 1, z: -2 }, area: '侧门' }
  ]),
  ...makeEvidence('c6', 'c6-s1', [
    { id: 'c6-e1', name: '窗台擦蹭', type: '工具痕', position: { x: 3, y: 1.1, z: 0 }, area: '窗台' }
  ]),
  ...makeEvidence('c6', 'c6-s2', [
    { id: 'c6-e2', name: '落地血迹', type: '血迹', position: { x: 3, y: 0.1, z: -1 }, area: '坠落点' }
  ]),
  ...makeEvidence('c7', 'c7-s1', [
    { id: 'c7-e1', name: '踹门变形', type: '工具痕', position: { x: 0, y: 1, z: -4 }, area: '南门' },
    { id: 'c7-e2', name: '厨房足迹', type: '足迹', position: { x: 1, y: 0.1, z: 2 }, area: '厨房' }
  ]),
  ...makeEvidence('c8', 'c8-s1', [
    { id: 'c8-e1', name: '中心血迹', type: '血迹', position: { x: 0, y: 0.15, z: 0 }, area: '客厅' },
    { id: 'c8-e2', name: '凶器疑似物', type: '遗留物品', position: { x: 1, y: 0.2, z: 0.5 }, area: '客厅' },
    { id: 'c8-e3', name: '生物检材', type: '生物检材', position: { x: -0.5, y: 0.1, z: 0.2 }, area: '客厅' }
  ]),
  ...makeEvidence('c9', 'c9-s1', [
    { id: 'c9-e1', name: '爆点残留', type: '遗留物品', position: { x: 1, y: 0.1, z: 1 }, area: '工地' }
  ]),
  ...makeEvidence(
    'c10',
    'c10-s1',
    sharedMarkers.slice(0, 5).map((m) => ({ ...m, id: `c10-${m.id}` }))
  ),
  ...makeEvidence('c10', 'c10-s2', [
    {
      id: 'c10-e-cam-1',
      name: '楼梯间遗留口罩',
      type: '遗留物品',
      position: { x: 0.5, y: 0.1, z: 0 },
      area: '消防楼梯'
    }
  ]),
  ...makeEvidence('c11', 'c11-s1', [
    { id: 'c11-e1', name: '橱窗碎玻璃', type: '遗留物品', position: { x: -3, y: 0.1, z: 2 }, area: '橱窗' },
    { id: 'c11-e2', name: '柜台撬痕', type: '工具痕', position: { x: 0, y: 0.8, z: 0 }, area: '柜台' }
  ]),
  ...makeEvidence('c11', 'c11-s2', [
    { id: 'c11-e3', name: '巷道足迹', type: '足迹', position: { x: 0, y: 0.1, z: 0 }, area: '后巷' }
  ]),
  ...makeEvidence('c12', 'c12-s1', [
    { id: 'c12-e1', name: '助燃剂气味区', type: '遗留物品', position: { x: 2, y: 0.1, z: 2 }, area: '传送带' },
    { id: 'c12-e2', name: '卷帘门锁剪断处', type: '工具痕', position: { x: -4, y: 1, z: 0 }, area: '卸货口' }
  ]),
  ...makeEvidence('c13', 'c13-s1', [
    { id: 'c13-e1', name: '主卧血迹', type: '血迹', position: { x: 1, y: 0.15, z: -1 }, area: '主卧' },
    { id: 'c13-e2', name: '生物检材', type: '生物检材', position: { x: 0.5, y: 0.1, z: -0.5 }, area: '主卧' }
  ]),
  ...makeEvidence('c13', 'c13-s2', [
    { id: 'c13-e3', name: '围墙翻越痕', type: '工具痕', position: { x: 0, y: 1.2, z: 0 }, area: '围墙' }
  ]),
  ...makeEvidence('c14', 'c14-s1', [
    { id: 'c14-e1', name: '护栏擦蹭', type: '工具痕', position: { x: 2, y: 1, z: 0 }, area: '夹层' }
  ]),
  ...makeEvidence('c14', 'c14-s2', [
    { id: 'c14-e2', name: '坠点血迹', type: '血迹', position: { x: 0, y: 0.1, z: 0 }, area: '站厅' }
  ]),
  ...makeEvidence('c15', 'c15-s1', [
    { id: 'c15-e1', name: '爆炸残留物', type: '遗留物品', position: { x: 1, y: 0.1, z: 1 }, area: '空地' }
  ]),
  ...makeEvidence(
    'c16',
    'c16-s1',
    sharedMarkers.slice(0, 4).map((m) => ({ ...m, id: `c16-${m.id}` }))
  ),
  ...makeEvidence('c17', 'c17-s1', [
    { id: 'c17-e1', name: '过道血迹', type: '血迹', position: { x: 0, y: 0.15, z: 0 }, area: '过道' },
    { id: 'c17-e2', name: '疑似刀具', type: '遗留物品', position: { x: 0.8, y: 0.2, z: 0.3 }, area: '过道' }
  ]),
  ...makeEvidence('c18', 'c18-s1', [
    { id: 'c18-e1', name: '多点起火残留', type: '遗留物品', position: { x: 1, y: 0.1, z: 0 }, area: '车间' },
    { id: 'c18-e2', name: '铁门撬痕', type: '工具痕', position: { x: -4, y: 1, z: 2 }, area: '入口' }
  ]),
  ...makeEvidence('c19', 'c19-s1', [
    { id: 'c19-e1', name: '门锁痕迹', type: '工具痕', position: { x: -1.5, y: 1, z: 0 }, area: '门口' },
    { id: 'c19-e2', name: '书桌翻动', type: '遗留物品', position: { x: 1, y: 0.5, z: -1 }, area: '书桌' }
  ]),
  ...makeEvidence('c19', 'c19-s2', [
    { id: 'c19-e3', name: '电梯厅足迹', type: '足迹', position: { x: 0, y: 0.1, z: 0 }, area: '电梯厅' }
  ]),
  ...makeEvidence('c20', 'c20-s1', [
    { id: 'c20-e1', name: '仿真装置残骸', type: '遗留物品', position: { x: 1, y: 0.2, z: 0 }, area: '车位' }
  ]),
  ...makeEvidence('c21', 'c21-s1', [
    {
      id: 'c21-e1',
      name: '遗体发现点',
      type: '血迹',
      position: { x: 3, y: 0.2, z: -1 },
      area: '工位旁',
      extractTime: '2026-08-04 10:15'
    },
    {
      id: 'c21-e2',
      name: '水杯残留',
      type: '生物检材',
      position: { x: 0, y: 0.7, z: 0 },
      area: '工位桌面',
      extractTime: '2026-08-04 10:30'
    },
    {
      id: 'c21-e3',
      name: '门锁无破坏痕',
      type: '工具痕',
      position: { x: -4, y: 1.0, z: 0 },
      area: '办公室门',
      extractTime: '2026-08-04 10:45'
    },
    {
      id: 'c21-e4',
      name: '窗台烟灰',
      type: '遗留物品',
      position: { x: 4, y: 0.9, z: 2 },
      area: '窗台',
      extractTime: '2026-08-04 11:00'
    }
  ]),
  ...makeEvidence('c22', 'c22-s1', [
    {
      id: 'c22-e1',
      name: '财务室撬锁痕',
      type: '工具痕',
      position: { x: -1.5367, y: 2.3467, z: -0.6893 },
      area: '财务室门',
      extractTime: '2026-08-04 09:10',
      hasPosition: true,
      viewPose: {
        position: { x: -0.6022, y: 1.4569, z: -0.0502 },
        heading: 5.55547454993761,
        pitch: -0.47652511143035214,
        roll: 6.283185294830355
      }
    },
    {
      id: 'c22-e2',
      name: '工位烟头',
      type: '生物检材',
      position: { x: -3.1262, y: -0.3439, z: -0.1626 },
      area: '工位区桌面',
      extractTime: '2026-08-04 09:22',
      hasPosition: true,
      viewPose: {
        position: { x: -2.913, y: 0.4348, z: 0.4676 },
        heading: 3.7601016771037163,
        pitch: -0.7439472018533224,
        roll: 0.010391375390749857
      }
    },
    {
      id: 'c22-e3',
      name: '地面足迹',
      type: '足迹',
      position: { x: -3.098, y: 1.1794, z: -0.2739 },
      area: '走廊至财务室',
      extractTime: '2026-08-04 09:30',
      hasPosition: true,
      viewPose: {
        position: { x: -2.1212, y: 1.1563, z: 0.6592 },
        heading: 4.777783780266256,
        pitch: -0.49852785704725067,
        roll: 0
      }
    },
    {
      id: 'c22-e4',
      name: '遗失笔记本底座',
      type: '遗留物品',
      position: { x: 0.7094, y: -2.433, z: 0.3453 },
      area: '侧门入口',
      extractTime: '2026-08-04 09:40',
      hasPosition: true,
      viewPose: {
        position: { x: -0.0094, y: -0.0351, z: 0.009 },
        heading: 3.1336819447964466,
        pitch: 0.006154561991217111,
        roll: 6.283185305981143
      }
    },
    {
      id: 'c22-e5',
      name: '窗台灰迹',
      type: '血迹',
      position: { x: -4.2776, y: 0.6598, z: -0.1973 },
      area: '办公区东窗',
      extractTime: '2026-08-04 09:55',
      hasPosition: true,
      viewPose: {
        position: { x: -4.2579, y: 0.6753, z: -0.1715 },
        heading: 4.096248896742315,
        pitch: -0.8274338113195521,
        roll: 6.067157099051407
      }
    },
    {
      id: 'c22-e6',
      name: '工位旁遗留物',
      type: '遗留物品',
      position: { x: 0.7829, y: 0.2033, z: -0.5279 },
      area: '工位区',
      extractTime: '2026-08-06 01:56',
      extractor: '夏涛',
      hasPosition: true,
      viewPose: {
        position: { x: 1.1797, y: 0.7099, z: 0.261 },
        heading: 3.9410813356112278,
        pitch: -0.8982652851104072,
        roll: 6.263004975075042
      }
    }
  ])
]

export const todos: TodoItem[] = [
  { id: 't1', caseId: 'c1', priority: '高', title: '城南命案待专家会商', kind: '待会商' },
  { id: 't2', caseId: 'c2', priority: '高', title: '河东盗窃待复勘北窗', kind: '待复勘' },
  { id: 't3', caseId: 'c1', priority: '中', title: '血迹检材待送检', kind: '待送检' },
  { id: 't4', caseId: 'c5', priority: '高', title: '纵火案程序即将到期', kind: '即将到期' },
  { id: 't5', caseId: 'c8', priority: '中', title: '滨江命案物证补拍', kind: '待复勘' }
]

export const timelineEvents: TimelineEvent[] = [
  { id: 'tl1', caseId: 'c10', time: '2026-04-15', title: '新区公寓立案', type: '立案' },
  { id: 'tl2', caseId: 'c8', time: '2026-04-10', title: '滨江命案出勘', type: '勘查' },
  { id: 'tl3', caseId: 'c5', time: '2026-04-01', title: '仓库纵火勘查', type: '勘查' },
  { id: 'tl4', caseId: 'c1', time: '2026-03-20', title: '城南命案专案会商', type: '会商' },
  { id: 'tl5', caseId: 'c3', time: '2026-03-01', title: '西城盗窃破案', type: '破案' },
  { id: 'tl6', caseId: 'c7', time: '2026-02-25', title: '旧城巷盗窃破案', type: '破案' }
]

export const trainingCases: TrainingCase[] = [
  {
    id: 'tr1',
    title: '经典入室命案复盘',
    category: '命案',
    difficulty: '中级',
    knowledge: '出入口→中心现场→尸体→外围',
    standardEvidenceIds: ['c1-e-blood-1', 'c1-e-blood-2', 'c1-e-foot-1', 'c1-e-tool-1'],
    standardPathLabels: ['北窗入口', '客厅翻动', '卧室中心', '南门逃离']
  },
  {
    id: 'tr2',
    title: '系列盗窃手法识别',
    category: '入室盗窃',
    difficulty: '初级',
    knowledge: '空间行为特征串并',
    standardEvidenceIds: ['c2-e-foot-1', 'c2-e-tool-1', 'c2-e-item-1'],
    standardPathLabels: ['北窗入口', '卧室', '南门逃离']
  },
  {
    id: 'tr3',
    title: '纵火起火点判定',
    category: '纵火',
    difficulty: '高级',
    knowledge: '助燃剂与蔓延路径',
    standardEvidenceIds: ['c5-e1', 'c5-e2'],
    standardPathLabels: ['侧门', '起火点']
  }
]

export const consultMessages: ConsultMessage[] = [
  {
    id: 'cm1',
    user: '专家·痕检',
    role: '痕检',
    content: '北窗撬痕与足迹方向一致，建议优先送检手套。',
    markerId: 'c1-e-tool-1',
    time: '14:02'
  },
  {
    id: 'cm2',
    user: '专家·法医',
    role: '法医',
    content: '卧室拖拽血迹形态支持由客厅向卧室移动。',
    markerId: 'c1-e-blood-2',
    time: '14:08'
  },
  {
    id: 'cm3',
    user: '主办·张伟',
    role: '刑侦',
    content: '请同步标注南门逃离是否有对应足迹。',
    time: '14:12'
  }
]

export const presentationNodes: PresentationNode[] = [
  { id: 'p1', title: '现场概览', camera: 'overview', script: '本案现场为两室一厅住宅，北窗为主要入口。' },
  { id: 'p2', title: '中心现场', camera: 'center', script: '卧室为中心现场，可见拖拽血迹与遗留手套。' },
  { id: 'p3', title: '证据分布', camera: 'evidence', script: '物证沿入口—客厅—卧室—逃离路线分布。' },
  { id: 'p4', title: '作案动线', camera: 'route', script: 'AI推演动线与痕迹指向高度吻合。' }
]

/** E2026-0804（c22）示证脚本：镜头关联实景标注物证与视角 */
export const presentationNodesC22: PresentationNode[] = [
  {
    id: 'c22-p1',
    title: '现场概览',
    camera: 'overview',
    evidenceId: 'c22-e4',
    script:
      '本案为临港产业园3层办公区入室盗窃。PortalCam 实景扫描显示侧门为可疑进出路径，现场门禁未见明显破坏痕迹以外的异常。'
  },
  {
    id: 'c22-p2',
    title: '侧门入口',
    camera: 'center',
    evidenceId: 'c22-e4',
    script: '侧门入口发现遗失笔记本底座，指向财物被带离前的短暂停留或拆卸动作。'
  },
  {
    id: 'c22-p3',
    title: '工位烟头',
    camera: 'evidence',
    evidenceId: 'c22-e2',
    script: '工位区桌面提取烟头生物检材，可与人员活动时段交叉比对。'
  },
  {
    id: 'c22-p4',
    title: '工位旁遗留物',
    camera: 'evidence',
    evidenceId: 'c22-e6',
    script: '工位旁发现遗留物品，与工位区翻动、取财行为相互印证。'
  },
  {
    id: 'c22-p5',
    title: '地面足迹',
    camera: 'evidence',
    evidenceId: 'c22-e3',
    script: '走廊至财务室地面足迹连贯，反映作案人由工位区向财务室移动。'
  },
  {
    id: 'c22-p6',
    title: '财务室撬锁',
    camera: 'evidence',
    evidenceId: 'c22-e1',
    script: '财务室门存在撬锁工具痕迹，为侵入重点目标区域的直接证据。'
  },
  {
    id: 'c22-p7',
    title: '窗台灰迹',
    camera: 'evidence',
    evidenceId: 'c22-e5',
    script: '办公区东窗窗台灰迹异常，需排查是否存在观察、攀爬或二次进出可能。'
  },
  {
    id: 'c22-p8',
    title: '作案动线',
    camera: 'route',
    evidenceId: 'c22-e3',
    script: '综合痕迹：侧门进入 → 工位区取财/停留 → 走廊移动 → 撬开财务室 → 东窗侧异常接触，动线与物证分布高度吻合。'
  }
]

export function getPresentationNodes(caseId: string): PresentationNode[] {
  if (caseId === 'c22') return presentationNodesC22.map((n) => ({ ...n }))
  return presentationNodes.map((n) => ({ ...n }))
}

export const scanEpochLabels = ['初次扫描 09:10', '补扫 11:30', '复勘 16:00']

/** 多源数字材料（Demo Mock） */
export const digitalMaterials: DigitalMaterial[] = [
  {
    id: 'm-c1-audio-1',
    caseId: 'c1',
    sceneId: 'c1-s1',
    kind: '证言录音',
    title: '邻居王某证言录音',
    code: 'C1-AUDIO-01',
    summary: '称当晚约22:10听见北侧阳台有响动，未见外人进出单元门。',
    time: '2026-03-12 10:20',
    source: '询问笔录配套录音',
    position: { x: -4, y: 1.2, z: 3 },
    area: '北窗外侧走廊',
    status: '已入库',
    previewHint: '音频预览占位 · 时长 08:42',
    chain: [
      { step: '采集', operator: '办案民警', time: '2026-03-12 10:20' },
      { step: '入库', operator: '材料室', time: '2026-03-12 11:00' }
    ]
  },
  {
    id: 'm-c1-video-1',
    caseId: 'c1',
    sceneId: 'c1-s3',
    kind: '监控视频',
    title: '小区北门岗亭监控',
    code: 'C1-VIDEO-01',
    summary: '21:50–22:30 时段，穿深色外套男子步行进入小区后向3栋方向。',
    time: '2026-03-12 08:30',
    source: '物业监控调取',
    position: { x: -2, y: 0.1, z: 0 },
    area: '北门岗亭',
    status: '已入库',
    previewHint: '视频预览占位 · 40分钟节选',
    chain: [
      { step: '调取', operator: '网安/技侦', time: '2026-03-12 08:30' },
      { step: '固定', operator: '办案民警', time: '2026-03-12 09:00' }
    ]
  },
  {
    id: 'm-c1-file-1',
    caseId: 'c1',
    sceneId: 'c1-s1',
    kind: '文件',
    title: '现场勘查笔录扫描件',
    code: 'C1-FILE-01',
    summary: '含出警时间、参加人员、初步勘查结论与必查点勾选记录。',
    time: '2026-03-12 16:00',
    source: '法制文书',
    area: '卷宗',
    status: '已归档',
    previewHint: 'PDF 预览占位 · 12页',
    chain: [
      { step: '生成', operator: '勘查组', time: '2026-03-12 15:30' },
      { step: '归档', operator: '法制', time: '2026-03-12 16:00' }
    ]
  },
  {
    id: 'm-c1-comm-1',
    caseId: 'c1',
    kind: '通讯',
    title: '受害人末次通话记录',
    code: 'C1-COMM-01',
    summary: '案发前一晚 21:05 与未知号码通话 46 秒，基站落在城南片区。',
    time: '2026-03-13 09:10',
    source: '通讯调证',
    status: '研判中',
    previewHint: '通讯清单预览占位',
    chain: [
      { step: '调证', operator: '技侦', time: '2026-03-13 09:10' },
      { step: '分析', operator: '专案组', time: '2026-03-13 14:00' }
    ]
  },
  {
    id: 'm-c1-audio-2',
    caseId: 'c1',
    sceneId: 'c1-s1',
    kind: '证言录音',
    title: '嫌疑人亲属询问录音',
    code: 'C1-AUDIO-02',
    summary: '称案发时段嫌疑人一直在家，与北门监控出现时段存在冲突。',
    time: '2026-03-13 11:00',
    source: '询问笔录配套录音',
    status: '待复核',
    previewHint: '音频预览占位 · 时长 15:20',
    chain: [
      { step: '采集', operator: '办案民警', time: '2026-03-13 11:00' },
      { step: '入库', operator: '材料室', time: '2026-03-13 11:40' }
    ]
  },
  {
    id: 'm-c2-video-1',
    caseId: 'c2',
    sceneId: 'c2-s1',
    kind: '监控视频',
    title: '单元楼道摄像头',
    code: 'C2-VIDEO-01',
    summary: '03:12 有戴口罩人员从消防通道方向进入本层。',
    time: '2026-03-10 14:00',
    source: '小区监控',
    position: { x: 0, y: 1.5, z: -3 },
    area: '楼道',
    status: '已入库',
    previewHint: '视频预览占位 · 8分钟',
    chain: [{ step: '调取', operator: '办案民警', time: '2026-03-10 14:00' }]
  },
  {
    id: 'm-c2-comm-1',
    caseId: 'c2',
    kind: '通讯',
    title: '失主手机基站轨迹',
    code: 'C2-COMM-01',
    summary: '案发前后手机静止于案发地址，未见异常位移。',
    time: '2026-03-11 10:00',
    source: '通讯调证',
    status: '已入库',
    previewHint: '轨迹表预览占位',
    chain: [{ step: '调证', operator: '技侦', time: '2026-03-11 10:00' }]
  },
  // —— E2026-0804（c22）临港产业园办公楼盗窃 · 非物证类数字材料 ——
  {
    id: 'm-c22-audio-1',
    caseId: 'c22',
    sceneId: 'c22-s1',
    kind: '证言录音',
    title: '值班保安刘某证言',
    code: 'E2026-0804-AUDIO-01',
    summary:
      '称 8 月 4 日凌晨约 01:05 听见 3 层侧门方向有轻响，巡查时未见异常人员；财务室门当时看似完好。',
    time: '2026-08-04 10:30',
    source: '询问笔录配套录音',
    position: { x: 0.7094, y: -2.433, z: 0.3453 },
    area: '侧门入口外侧',
    status: '已入库',
    previewHint: '音频预览占位 · 时长 12:18',
    chain: [
      { step: '采集', operator: '夏涛', time: '2026-08-04 10:30' },
      { step: '入库', operator: '材料室', time: '2026-08-04 11:10' }
    ]
  },
  {
    id: 'm-c22-audio-2',
    caseId: 'c22',
    sceneId: 'c22-s1',
    kind: '证言录音',
    title: '失主财务主管陈某证言',
    code: 'E2026-0804-AUDIO-02',
    summary:
      '陈述笔记本与部分票据存放于财务室保险柜旁工位；案发前一晚 22:40 离开，侧门由其落锁。',
    time: '2026-08-04 14:20',
    source: '询问笔录配套录音',
    area: '财务室相关',
    status: '已入库',
    previewHint: '音频预览占位 · 时长 18:05',
    chain: [
      { step: '采集', operator: '办案民警', time: '2026-08-04 14:20' },
      { step: '入库', operator: '材料室', time: '2026-08-04 15:00' }
    ]
  },
  {
    id: 'm-c22-video-1',
    caseId: 'c22',
    sceneId: 'c22-s1',
    kind: '监控视频',
    title: '产业园东门岗亭监控',
    code: 'E2026-0804-VIDEO-01',
    summary:
      '01:00–01:50 时段：戴口罩深色外套男子步行进入园区后朝 3 号楼方向，未在门禁刷卡记录中匹配到有效身份。',
    time: '2026-08-04 09:00',
    source: '物业监控调取',
    position: { x: 0.7094, y: -2.433, z: 0.3453 },
    area: '园区东门→3 号楼',
    status: '已入库',
    previewHint: '视频预览占位 · 50 分钟节选',
    chain: [
      { step: '调取', operator: '网安/技侦', time: '2026-08-04 09:00' },
      { step: '固定', operator: '夏涛', time: '2026-08-04 09:40' }
    ]
  },
  {
    id: 'm-c22-video-2',
    caseId: 'c22',
    sceneId: 'c22-s1',
    kind: '监控视频',
    title: '3 层走廊半球摄像',
    code: 'E2026-0804-VIDEO-02',
    summary:
      '01:18 前后走廊灯光晃动，画面被立柱遮挡；可见人影由工位区方向短暂出现后消失，与足迹走向时段吻合。',
    time: '2026-08-04 11:20',
    source: '楼宇监控调取',
    position: { x: -3.098, y: 1.1794, z: -0.2739 },
    area: '走廊至财务室',
    status: '已入库',
    previewHint: '视频预览占位 · 15 分钟',
    chain: [
      { step: '调取', operator: '办案民警', time: '2026-08-04 11:20' },
      { step: '固定', operator: '材料室', time: '2026-08-04 11:50' }
    ]
  },
  {
    id: 'm-c22-file-1',
    caseId: 'c22',
    sceneId: 'c22-s1',
    kind: '文件',
    title: '现场勘查笔录（PortalCam）',
    code: 'E2026-0804-FILE-01',
    summary:
      '含出警时间、参加人员、LCC 实景扫描说明、必查点勾选及侧门/财务室/东窗初步结论。',
    time: '2026-08-04 16:30',
    source: '法制文书',
    area: '卷宗',
    status: '已归档',
    previewHint: 'PDF 预览占位 · 16 页',
    chain: [
      { step: '生成', operator: '勘查组', time: '2026-08-04 16:00' },
      { step: '归档', operator: '法制', time: '2026-08-04 16:30' }
    ]
  },
  {
    id: 'm-c22-file-2',
    caseId: 'c22',
    kind: '文件',
    title: '失窃财物清单',
    code: 'E2026-0804-FILE-02',
    summary: '列明 ThinkPad 笔记本 1 台、财务备份 U 盘 2 枚及部分现金票据；与现场底座遗留相互印证。',
    time: '2026-08-04 15:10',
    source: '受害单位盖章清单',
    area: '卷宗',
    status: '已入库',
    previewHint: 'PDF/表格预览占位 · 3 页',
    chain: [
      { step: '接收', operator: '办案民警', time: '2026-08-04 15:10' },
      { step: '入库', operator: '材料室', time: '2026-08-04 15:40' }
    ]
  },
  {
    id: 'm-c22-comm-1',
    caseId: 'c22',
    kind: '通讯',
    title: '园区门禁刷卡记录',
    code: 'E2026-0804-COMM-01',
    summary:
      '00:50–02:10 无有效员工刷卡进入 3 层；侧门为机械锁，门禁日志与监控时段存在空白窗口。',
    time: '2026-08-04 13:00',
    source: '物业门禁系统导出',
    status: '研判中',
    previewHint: '门禁日志预览占位',
    chain: [
      { step: '调取', operator: '技侦', time: '2026-08-04 13:00' },
      { step: '分析', operator: '专案组', time: '2026-08-04 17:00' }
    ]
  },
  {
    id: 'm-c22-comm-2',
    caseId: 'c22',
    kind: '通讯',
    title: '失主手机基站轨迹',
    code: 'E2026-0804-COMM-02',
    summary: '案发时段手机基站稳定落在住宅小区，与本人不在场陈述一致，排除本人作案初步嫌疑。',
    time: '2026-08-05 09:30',
    source: '通讯调证',
    status: '已入库',
    previewHint: '轨迹表预览占位',
    chain: [
      { step: '调证', operator: '技侦', time: '2026-08-05 09:30' },
      { step: '入库', operator: '材料室', time: '2026-08-05 10:20' }
    ]
  }
]

/** 将物证映射为材料台账中的「物证」类条目 */
function evidenceAsMaterials(caseId: string): DigitalMaterial[] {
  return getEvidencesByCase(caseId).map((e) => ({
    id: `mat-ev-${e.id}`,
    caseId: e.caseId,
    sceneId: e.sceneId,
    kind: '物证' as const,
    title: e.name,
    code: e.code,
    summary: `${e.type} · ${e.area} · ${e.status}`,
    time: e.extractTime,
    source: e.extractor,
    evidenceId: e.id,
    position: e.position,
    area: e.area,
    status: e.status,
    previewHint: '物证照片 / 鉴定附件预览',
    chain: e.chain
  }))
}

export function getDigitalMaterialsByCase(caseId: string): DigitalMaterial[] {
  const extra = digitalMaterials.filter((m) => m.caseId === caseId)
  // 物证在前，证言/监控/文件/通讯等其他数字材料在后（侧栏「物证」下方展示）
  return [...evidenceAsMaterials(caseId), ...extra]
}

/** 人机记录：采证/调查过程人员 · 设备 · 产出（按案件） */
export const humanMachineRecords: HumanMachineRecord[] = [
  // —— E2026-0804（c22） ——
  {
    id: 'hm-c22-1',
    caseId: 'c22',
    time: '2026-08-04 09:10–11:40',
    phase: '现场实景扫描',
    personnel: [
      { name: '夏涛', role: '主办侦查员', org: '临港分局刑侦大队' },
      { name: '李娜', role: '现场勘查员', org: '临港分局刑侦大队' }
    ],
    devices: [
      { type: '实景扫描', name: 'PortalCam P1', code: 'DEV-PCAM-2024-017' },
      { type: '移动终端', name: '执法记录平板', code: 'DEV-PAD-LG-083' }
    ],
    outputs: [
      { name: '产业园3层办公区 LCC 实景包', code: 'E2026-0804-LCC-01', kind: 'LCC 实景' },
      { name: '扫描作业日志', code: 'E2026-0804-LOG-01', kind: '日志文件' }
    ],
    note: 'PortalCam 环绕扫描，.lcc2 直载入库'
  },
  {
    id: 'hm-c22-2',
    caseId: 'c22',
    time: '2026-08-04 09:10–12:00',
    phase: '物证提取与固定',
    personnel: [
      { name: '夏涛', role: '主办侦查员', org: '临港分局刑侦大队' },
      { name: '王强', role: '痕检技术员', org: '市局刑科所' },
      { name: '赵敏', role: '法医助理', org: '市局法医中心' }
    ],
    devices: [
      { type: '取证相机', name: 'Canon EOS R6', code: 'DEV-CAM-XS-112' },
      { type: '足迹固定', name: '静电足迹提取仪', code: 'DEV-FOOT-09' },
      { type: '生物检材', name: '便携物证冷藏箱', code: 'DEV-BIO-LG-03' }
    ],
    outputs: [
      { name: '财务室撬锁痕照片组', code: 'E2026-0804-WZ-01', kind: '物证照片' },
      { name: '工位烟头检材袋', code: 'E2026-0804-WZ-02', kind: '生物检材' },
      { name: '地面足迹提取记录', code: 'E2026-0804-WZ-03', kind: '痕迹笔录' },
      { name: '遗失笔记本底座照片', code: 'E2026-0804-WZ-04', kind: '物证照片' },
      { name: '窗台灰迹采样记录', code: 'E2026-0804-WZ-05', kind: '检材记录' },
      { name: '工位旁遗留物登记', code: 'E2026-0804-WZ-06', kind: '物证台账' }
    ]
  },
  {
    id: 'hm-c22-3',
    caseId: 'c22',
    time: '2026-08-04 10:30–15:00',
    phase: '询问取证',
    personnel: [
      { name: '周磊', role: '询问民警', org: '临港分局刑侦大队' },
      { name: '陈悦', role: '记录员', org: '临港分局刑侦大队' }
    ],
    devices: [
      { type: '录音设备', name: '执法记录仪 DSJ-T8', code: 'DEV-REC-LG-221' },
      { type: '笔录终端', name: '询问专用笔记本', code: 'DEV-NB-XW-014' }
    ],
    outputs: [
      { name: '值班保安刘某证言录音', code: 'E2026-0804-AUDIO-01', kind: '证言录音' },
      { name: '失主财务主管陈某证言录音', code: 'E2026-0804-AUDIO-02', kind: '证言录音' },
      { name: '询问笔录扫描件', code: 'E2026-0804-FILE-XW-01', kind: '文书 PDF' }
    ]
  },
  {
    id: 'hm-c22-4',
    caseId: 'c22',
    time: '2026-08-04 09:00–13:00',
    phase: '监控与门禁调取',
    personnel: [
      { name: '孙浩', role: '网安协查', org: '临港分局网安大队' },
      { name: '夏涛', role: '主办侦查员', org: '临港分局刑侦大队' }
    ],
    devices: [
      { type: '取证终端', name: '只读拷贝工作站', code: 'DEV-WRK-WA-007' },
      { type: '存储介质', name: '加密取证硬盘', code: 'DEV-HDD-EV-556' }
    ],
    outputs: [
      { name: '产业园东门岗亭监控节选', code: 'E2026-0804-VIDEO-01', kind: '监控视频' },
      { name: '3层走廊半球摄像节选', code: 'E2026-0804-VIDEO-02', kind: '监控视频' },
      { name: '园区门禁刷卡记录', code: 'E2026-0804-COMM-01', kind: '门禁日志' }
    ]
  },
  {
    id: 'hm-c22-5',
    caseId: 'c22',
    time: '2026-08-04 16:00–16:30',
    phase: '文书归档',
    personnel: [
      { name: '李娜', role: '现场勘查员', org: '临港分局刑侦大队' },
      { name: '法制审核员', role: '法制审核', org: '临港分局法制大队' }
    ],
    devices: [
      { type: '办公终端', name: '法制文书工作站', code: 'DEV-PC-FZ-031' },
      { type: '扫描仪', name: '高速双面扫描仪', code: 'DEV-SCN-FZ-08' }
    ],
    outputs: [
      { name: '现场勘查笔录（PortalCam）', code: 'E2026-0804-FILE-01', kind: '勘查笔录' },
      { name: '失窃财物清单', code: 'E2026-0804-FILE-02', kind: '财物清单' }
    ]
  },
  // —— 默认演示（c1） ——
  {
    id: 'hm-c1-1',
    caseId: 'c1',
    time: '2026-03-12 09:30–14:00',
    phase: '现场勘查',
    personnel: [
      { name: '张伟', role: '主办侦查员', org: '城南分局刑侦大队' },
      { name: '刘洋', role: '勘查员', org: '城南分局刑侦大队' }
    ],
    devices: [
      { type: '实景扫描', name: 'PortalCam Lite', code: 'DEV-PCAM-2023-008' },
      { type: '取证相机', name: 'Sony A7IV', code: 'DEV-CAM-CN-044' }
    ],
    outputs: [
      { name: '中心现场实景包', code: 'A2026-0312-LCC-01', kind: 'LCC 实景' },
      { name: '北窗足迹照片组', code: 'A2026-0312-WZ-01', kind: '物证照片' }
    ]
  }
]

export function getHumanMachineRecords(caseId: string): HumanMachineRecord[] {
  const list = humanMachineRecords.filter((r) => r.caseId === caseId)
  if (list.length) return list
  const c = getCaseById(caseId)
  if (!c) return []
  return [
    {
      id: `hm-gen-${caseId}-1`,
      caseId,
      time: `${c.filedAt} 09:00–12:00`,
      phase: '现场勘查（通用 Mock）',
      personnel: [{ name: c.officer, role: '主办侦查员', org: c.district }],
      devices: [
        { type: '移动终端', name: '执法记录平板', code: `DEV-PAD-${caseId.toUpperCase()}` },
        { type: '取证相机', name: '现场取证相机', code: `DEV-CAM-${caseId.toUpperCase()}` }
      ],
      outputs: [
        { name: '现场勘查笔录', code: `${c.code}-FILE-01`, kind: '勘查笔录' },
        { name: '物证台账摘要', code: `${c.code}-WZ-LEDGER`, kind: '物证台账' }
      ],
      note: '本案暂无专项人机记录，已按主办信息生成演示条目'
    }
  ]
}

/** 作案过程时空回溯节点（按案件；缺省时由推演路径生成） */
export const traceTimelines: TraceTimelineNode[] = [
  // —— E2026-0804（c22）临港产业园办公楼盗窃：与实景标注物证对齐 ——
  {
    id: 'tt-c22-1',
    caseId: 'c22',
    sceneId: 'c22-s1',
    time: '01:12',
    label: '侧门进入',
    position: { x: 0.7094, y: -2.433, z: 0.3453 },
    confidence: '高',
    traces: [
      {
        kind: '其他痕迹',
        evidenceId: 'c22-e4',
        title: '遗失笔记本底座',
        detail: '侧门入口遗留底座，指向进入后短暂拆卸/停留'
      }
    ]
  },
  {
    id: 'tt-c22-2',
    caseId: 'c22',
    sceneId: 'c22-s1',
    time: '01:18',
    label: '工位区翻动',
    position: { x: -3.1262, y: -0.3439, z: -0.1626 },
    confidence: '高',
    traces: [
      {
        kind: '其他痕迹',
        evidenceId: 'c22-e2',
        title: '工位烟头',
        detail: '工位桌面烟头生物检材，与人员活动时段可交叉比对'
      },
      {
        kind: '其他痕迹',
        evidenceId: 'c22-e6',
        title: '工位旁遗留物',
        detail: '工位旁遗留物与翻动、取财行为相互印证'
      }
    ]
  },
  {
    id: 'tt-c22-3',
    caseId: 'c22',
    sceneId: 'c22-s1',
    time: '01:22',
    label: '工位旁停留',
    position: { x: 0.7829, y: 0.2033, z: -0.5279 },
    confidence: '中',
    traces: [
      {
        kind: '其他痕迹',
        evidenceId: 'c22-e6',
        title: '工位旁遗留物',
        detail: '遗留位置靠近通道，提示由工位区向走廊转移'
      }
    ]
  },
  {
    id: 'tt-c22-4',
    caseId: 'c22',
    sceneId: 'c22-s1',
    time: '01:28',
    label: '走廊向财务室',
    position: { x: -3.098, y: 1.1794, z: -0.2739 },
    confidence: '高',
    traces: [
      {
        kind: '脚印',
        evidenceId: 'c22-e3',
        title: '地面足迹',
        detail: '走廊至财务室足迹连贯，反映作案人由工位区向财务室移动'
      }
    ]
  },
  {
    id: 'tt-c22-5',
    caseId: 'c22',
    sceneId: 'c22-s1',
    time: '01:35',
    label: '撬开财务室',
    position: { x: -1.5367, y: 2.3467, z: -0.6893 },
    confidence: '高',
    traces: [
      {
        kind: '其他痕迹',
        evidenceId: 'c22-e1',
        title: '财务室撬锁痕',
        detail: '财务室门撬锁工具痕，侵入重点目标区域的直接证据'
      }
    ]
  },
  {
    id: 'tt-c22-6',
    caseId: 'c22',
    sceneId: 'c22-s1',
    time: '01:42',
    label: '东窗侧接触',
    position: { x: -4.2776, y: 0.6598, z: -0.1973 },
    confidence: '中',
    traces: [
      {
        kind: '血迹',
        evidenceId: 'c22-e5',
        title: '窗台灰迹',
        detail: '东窗窗台灰迹异常，排查观察、攀爬或二次进出可能'
      }
    ]
  },
  {
    id: 'tt-c1-1',
    caseId: 'c1',
    sceneId: 'c1-s1',
    time: '22:08',
    label: '北窗翻入',
    position: { x: -4, y: 0.1, z: 3 },
    confidence: '高',
    traces: [
      {
        kind: '脚印',
        evidenceId: 'c1-e-foot-1',
        title: '北窗内侧足迹',
        detail: '鞋底花纹朝向室内，泥土新鲜度与案发时段吻合'
      },
      {
        kind: '其他痕迹',
        title: '窗框撬压痕',
        detail: '外侧窗框有工具压痕，方向由外向内'
      }
    ]
  },
  {
    id: 'tt-c1-2',
    caseId: 'c1',
    sceneId: 'c1-s1',
    time: '22:11',
    label: '客厅翻动',
    position: { x: 0, y: 0.1, z: 0 },
    confidence: '高',
    traces: [
      {
        kind: '脚印',
        title: '客厅连续足迹',
        detail: '足迹间距显示快速移动，指向卧室方向'
      },
      {
        kind: '其他痕迹',
        title: '抽屉翻动位移',
        detail: '物品位移方向与足迹走向一致'
      }
    ]
  },
  {
    id: 'tt-c1-3',
    caseId: 'c1',
    sceneId: 'c1-s1',
    time: '22:14',
    label: '中心现场接触',
    position: { x: 2, y: 0.1, z: -1 },
    confidence: '高',
    traces: [
      {
        kind: '血迹',
        evidenceId: 'c1-e-blood-2',
        title: '卧室滴落血迹',
        detail: '滴落形态提示伤者/加害者曾在此短暂停留'
      },
      {
        kind: '血迹',
        title: '拖拽血迹带',
        detail: '由床侧向门口延伸，速度与足迹节奏匹配'
      }
    ]
  },
  {
    id: 'tt-c1-4',
    caseId: 'c1',
    sceneId: 'c1-s1',
    time: '22:18',
    label: '沿原路逃离',
    position: { x: -3.5, y: 0.1, z: 2.5 },
    confidence: '中',
    traces: [
      {
        kind: '脚印',
        title: '返回足迹叠加',
        detail: '部分足迹与进入足迹重叠，方向相反'
      },
      {
        kind: '其他痕迹',
        title: '窗台擦蹭',
        detail: '逃离时窗台纤维残留，可信度中等，建议补扫'
      }
    ]
  }
]

export function getTraceTimeline(caseId: string, sceneId?: string | null): TraceTimelineNode[] {
  const nodes = traceTimelines.filter((n) => n.caseId === caseId)
  if (nodes.length) {
    if (sceneId) {
      const filtered = nodes.filter((n) => n.sceneId === sceneId)
      return filtered.length ? filtered : nodes
    }
    return nodes
  }
  const path = getDeductionPath(caseId, sceneId)
  const scene =
    (sceneId && getSceneById(sceneId)) ||
    getScenesByCase(caseId).find((s) => s.role === '中心现场') ||
    getScenesByCase(caseId)[0]
  return path.map((p, i) => ({
    id: `tt-gen-${caseId}-${p.id}`,
    caseId,
    sceneId: scene?.id ?? '',
    time: p.time,
    label: p.label,
    position: p.position,
    confidence: (i === 0 ? '高' : i === path.length - 1 ? '中' : '高') as '高' | '中' | '低',
    traces: [
      {
        kind: (i % 3 === 0 ? '脚印' : i % 3 === 1 ? '血迹' : '其他痕迹') as
          | '脚印'
          | '血迹'
          | '其他痕迹',
        title: `${p.label}关联痕迹`,
        detail: `基于现场痕迹 Mock 还原节点「${p.label}」`
      }
    ]
  }))
}

export const forgerySummaries: ForgeryCaseSummary[] = [
  {
    caseId: 'c1',
    overallScore: 62,
    riskLabel: '存在伪证嫌疑',
    summary: '亲属不在场证明与北门监控时段冲突；部分证言与足迹时间线不一致。',
    materialIds: ['m-c1-audio-1', 'm-c1-audio-2', 'm-c1-video-1', 'm-c1-comm-1'],
    findings: [
      {
        id: 'f-c1-1',
        caseId: 'c1',
        severity: '高',
        title: '不在场证言与监控冲突',
        left: '嫌疑人亲属询问录音：称 21:50–22:30 一直在家',
        right: '北门岗亭监控：22:02 出现同衣着特征男子进入小区',
        detail: '时空表述与视频画面直接矛盾，建议进一步核验亲属陈述真实性。',
        materialIds: ['m-c1-audio-2', 'm-c1-video-1'],
        sceneJump: '/scene-3d',
        status: '待复核'
      },
      {
        id: 'f-c1-2',
        caseId: 'c1',
        severity: '中',
        title: '邻居证言与足迹时段偏差',
        left: '邻居证言：约 22:10 听见阳台响动',
        right: '足迹新鲜度与拖拽血迹推算接触高峰约 22:14',
        detail: '时间接近但存在数分钟偏差，可能为感知误差，需结合更多旁证。',
        materialIds: ['m-c1-audio-1'],
        sceneJump: '/timeline-trace',
        status: '待复核'
      },
      {
        id: 'f-c1-3',
        caseId: 'c1',
        severity: '低',
        title: '通讯基站与监控路径不完全吻合',
        left: '末次通话基站落在城南片区',
        right: '监控显示进入路径经北门',
        detail: '基站覆盖范围较大， alone 不足以认定矛盾，标记为低风险。',
        materialIds: ['m-c1-comm-1', 'm-c1-video-1'],
        status: '待复核'
      }
    ]
  },
  {
    caseId: 'c2',
    overallScore: 78,
    riskLabel: '材料基本一致',
    summary: '楼道监控与足迹进入方向一致，通讯轨迹无明显矛盾。',
    materialIds: ['m-c2-video-1', 'm-c2-comm-1'],
    findings: [
      {
        id: 'f-c2-1',
        caseId: 'c2',
        severity: '低',
        title: '监控遮挡导致身份存疑',
        left: '单元楼道摄像头：戴口罩人员进入',
        right: '现场足迹花纹清晰但无法直接人像比对',
        detail: '非证言矛盾，属识别能力限制，建议补调其他角度监控。',
        materialIds: ['m-c2-video-1'],
        status: '待复核'
      }
    ]
  }
]

export function getForgerySummary(caseId: string): ForgeryCaseSummary {
  const found = forgerySummaries.find((s) => s.caseId === caseId)
  if (found) return found
  return {
    caseId,
    overallScore: 85,
    riskLabel: '暂无明显矛盾',
    summary: '当前案件 Mock 材料与现场痕迹暂未检出高风险伪证点。',
    materialIds: getDigitalMaterialsByCase(caseId)
      .filter((m) => m.kind !== '物证')
      .slice(0, 4)
      .map((m) => m.id),
    findings: []
  }
}

export function getCaseById(id: string): CrimeCase | undefined {
  return cases.find((c) => c.id === id)
}

export function getScenesByCase(caseId: string): CrimeScene[] {
  return scenes.filter((s) => s.caseId === caseId)
}

export function getSceneById(id: string): CrimeScene | undefined {
  return scenes.find((s) => s.id === id)
}

export function getEvidencesByCase(caseId: string): Evidence[] {
  return evidences.filter((e) => e.caseId === caseId)
}

export function getEvidencesByScene(sceneId: string): Evidence[] {
  return evidences.filter((e) => e.sceneId === sceneId)
}

/** 当前案件默认/指定现场的推演路径 */
export function getDeductionPath(caseId: string, sceneId?: string | null) {
  const scene =
    (sceneId && getSceneById(sceneId)) ||
    getScenesByCase(caseId).find((s) => s.role === '中心现场') ||
    getScenesByCase(caseId)[0]
  return scene?.deductionPath ?? []
}

export function computeSeriesScore(a: CrimeCase, b: CrimeCase): number {
  if (a.id === b.id) return 100
  let score = 20
  if (a.features.entryPreference === b.features.entryPreference) score += 25
  if (a.features.routePattern === b.features.routePattern) score += 25
  if (a.features.damageMethod === b.features.damageMethod) score += 20
  if (a.features.targetPreference === b.features.targetPreference) score += 10
  if (a.seriesGroup && a.seriesGroup === b.seriesGroup) score = Math.max(score, 88)
  return Math.min(99, score)
}

/** Training score mock: compare marked ids / path labels to standard */
export function scoreTraining(
  markedIds: string[],
  pathLabels: string[],
  training: TrainingCase
): { explore: number; evidence: number; deduction: number; total: number; missed: string[] } {
  const stdE = new Set(training.standardEvidenceIds)
  const hit = markedIds.filter((id) => stdE.has(id)).length
  const evidence = Math.round((hit / Math.max(1, stdE.size)) * 100)
  const explore = Math.min(100, Math.round((markedIds.length / Math.max(1, stdE.size)) * 80) + 20)
  const pathHit = pathLabels.filter((l) => training.standardPathLabels.includes(l)).length
  const deduction = Math.round((pathHit / Math.max(1, training.standardPathLabels.length)) * 100)
  const missed = training.standardEvidenceIds.filter((id) => !markedIds.includes(id))
  const total = Math.round(explore * 0.3 + evidence * 0.4 + deduction * 0.3)
  return { explore, evidence, deduction, total, missed }
}
