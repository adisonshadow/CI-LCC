## 修改范围

**唯一改动文件：** `src/renderer/src/pages/survey/index.tsx` 和 `src/renderer/src/pages/survey/survey.module.css`（保持"现场扫描建模"页面所有逻辑内联在本页的现有风格，不新建组件文件）。

## 1. Tab 结构调整

将 `tabItems` 数组的 `defaultActiveKey` 从 `'basic'` 改为 `'scene'`（现场成为默认 Tab）。**移除"基础"Tab**（用户明确要求"基础不要"），Tab 数组变为两项：`scene`（现场）、`mark`（标记）。

## 2. 现场面板重构（`scene` Tab）

新增本地 state：

```ts
type ScanStatus = '未开始' | '扫描中' | '已暂停' | '已扫描' | '上传中' | '解析中' | '已解析'
interface ScanRecord {
  id: string
  index: number            // 序号
  name: string             // 已扫描的记录名，如 "扫描记录 1"
  size: string             // 文件大小，如 "12.4 MB"
  operator: string         // 扫描人，取 current?.officer
  status: ScanStatus
  progress: number         // 该次扫描的进度（0-100），扫描中时显示
}
const [records, setRecords] = useState<ScanRecord[]>([初始一条"未开始"])
const [activeId, setActiveId] = useState<string | null>(null) // 当前操作中的记录
const [aiAssist, setAiAssist] = useState(true)
```

布局（三段式，自上而下）：

**(a) 扫描记录 List — 自定义 `<ul>`/`<li>`（不使用 antd `<List>`，遵循 `scene3d.module.css` 的 `.evidenceItem` 模式）**

每行包含：`序号` · `记录名+文件大小` · `扫描人` · `状态 Tag`。状态用 antd `<Tag>` 颜色区分：
- 未开始 → `default`（灰）
- 扫描中 / 上传中 / 解析中 → `processing`（蓝色 + 在 Tag 前加 `<LoadingOutlined spin />`）
- 已暂停 → `warning`（橙）
- 已扫描 → `cyan`
- 已解析 → `success`（绿）

新 CSS 类：`.recordList` / `.recordItem` / `.recordItemActive` / `.recordRow` / `.recordTop` / `.recordName` / `.recordSize` / `.recordMeta`，全部加到 `survey.module.css`，复用 `#9aa8c0`、`#1e2533`、`rgba(59,130,246,…)` 等既有色值。

**(b) 分割线** —— antd `<Divider style={{ margin: '12px 0' }} />`

**(c) 扫描操作区（联动）**

根据 `activeRecord`（当前选中的记录）的 `status` 渲染不同 UI，**所有操作都修改同一条记录的状态**：

- **`未开始` 状态**：仅显示按钮 `立即开始`（primary）。点击 → 该记录 `status='扫描中'`、`activeId` 指向它。
- **`扫描中` 状态**：显示 `扫描中` 文字 + 跳动点（用现有 `scanning` 视觉风格）、`AI 辅助识别异常` Switch、`暂停/继续` 按钮、`结束扫描` 按钮、`新建扫描` 按钮。
  - `暂停/继续` 在 `扫描中`/`已暂停` 间切换。
  - `结束扫描`（danger）→ 记录 `status='已扫描'`，并触发**自动状态流转**（见下）。
  - `新建扫描` → 在 `records` 顶部插入一条新的"未开始"记录，`activeId` 切到新记录，UI 回到"立即开始"状态。（实现"循环完成"）
- **`已暂停` 状态**：同 `扫描中`，但按钮文字变为"继续"，Switch/按钮可见。
- **`已扫描/上传中/解析中/已解析`（终态流转中或完成）**：操作区显示该记录当前状态文字 + `新建扫描` 按钮（开启下一轮）。

**自动状态流转**（用户选择"自动模拟流转"）：点击"结束扫描"后，用 `setTimeout` 链模拟：
`已扫描` →(800ms)→ `上传中` →(1500ms)→ `解析中` →(1200ms)→ `已解析`。
每步通过 `setRecords` 更新对应记录的 `status`。为防泄漏，在 `useEffect` 的 cleanup 中清理定时器（用 `useRef<number[]>` 存所有 timer id 一起清除）。

`AI 辅助识别异常 Switch`：保留现有 `aiAssist` state 与逻辑（点击 marker 时弹 AI 确认 Modal）。

## 3. 标记面板重构（`mark` Tab，label 改为"标记"）

**新增 state：**
```ts
const [markerRows, setMarkerRows] = useState<Evidence[]>(markers) // 初始来自现有 markers
const [markerModalOpen, setMarkerModalOpen] = useState(false)
```
（用户选择"同步到3D场景"，所以新标记点构造为 `Evidence` 对象并入 `markerRows`，`markerRows` 同时传给 `<ThreeScene markers={markerRows}>`）

**布局：**
- 顶部按钮 `新建标记点`（`PlusOutlined`，primary，block）→ 打开 Modal。
- 下方 antd `<Table>`（`size="small"`、`pagination={false}`、`rowKey="id"`、`scroll={{ y: 240 }}`，遵循 `series/index.tsx` 模式）。
- **列定义：**
  1. `序号` —— `render: (_, __, i) => i + 1`，`width: 56`
  2. `类型` —— `dataIndex: 'type'`，用 `<Tag>` 上色（复用 `theme.ts` 的 `evidenceColors` map）
  3. `名称` —— `dataIndex: 'name'`，`ellipsis: true`
  4. `图/视频` —— `dataIndex: 'images'`，`render` 用 antd `<Image.PreviewGroup>` 渲染多张缩略图（最多显示前 3 张 + `+N` 角标），遵循 `evidence/index.tsx` 模式；无图时显示 `—`
  5. `操作`（可选，`fixed:'right'`，`width:56`）—— 删除图标按钮

**新建标记点 Modal：**
- `Form` 字段：类型（`Select`，选项 = 现有 `EvidenceType`：血迹/足迹/工具痕/遗留物品/生物检材，必填）、名称（`Input`，必填）、图/视频（`Upload` `listType="picture-card"` `multiple`，Mock 模式 `beforeUpload: () => false` 直接拿本地预览 URL）。
- 确认 → 构造新 `Evidence`（id 用 `crypto.randomUUID()` 或 `Date.now()`，position 取场景中心默认值 `{x:0,y:0,z:0}`，其余字段填合理默认/空），加入 `markerRows` 头部，`message.success('已新增标记点')`。

## 4. 顶部"新建扫描"按钮

页面顶部右上角现有的"新建扫描"按钮（`header` 内）保留，但其 `onClick` 改为与面板内"新建扫描"相同的逻辑（在 records 插入新"未开始"记录），并切到 `scene` Tab。

## 5. 清理与依赖

- 移除不再使用的 import（`Form`/`Input` 仅在标记 Modal 中仍会用到；`Steps`/`Typography` 可移除，因为勘查引导 Steps 不再需要——若用户希望保留勘查引导可放回，目前按"现场面板要改"理解为替换）。
- `tabItems` 的 `useMemo` 依赖数组更新为新的 state。
- `survey.module.css` 新增约 10 个类（record list 相关），不改动既有布局类。

## 不改动
- `SegmentedTabs` 组件、`ThreeScene` 组件、`theme.ts`、`global.css`、其它页面。
- 既有的 AI 识别确认 Modal 逻辑保留。
