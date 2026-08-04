---
name: 刑侦Demo开发计划
overview: 从零搭建 electron-vite + React + Ant Design v6 + Ant Design X + Three.js 桌面 Demo：深黑主题、纯前端 Mock、DeepSeek V4 经 IPC 代理接入，覆盖说明书 10 页与全局 AI 助手。
todos:
  - id: m1-scaffold
    content: electron-vite 初始化 + Ant Design v6 深黑主题 Layout/路由 + ai.config.json + IPC 流式代理打通
    status: completed
  - id: m2-ai-3d
    content: IpcChatProvider + AIAssistant 三态 + 指令分发 + ThreeScene（WASD/标注层）+ AI 失败回落/骨架屏
    status: completed
  - id: m3-core-pages
    content: 工作台、勘查、3D总览（四测量+时间轴）、证据管理（多源挂载）四页主路径
    status: completed
  - id: m4-analysis-collab
    content: 推演（含枪击弹道）、串并案（黄线相似点）、会商、示证；同步定稿培训评分数据结构
    status: completed
  - id: m5-capability-polish
    content: 培训复盘（评分落地）+ 执法台账 + 视觉打磨；仅验 mac arm64 打包
    status: completed
isProject: false
---

# 刑侦 AI+3D 智慧办案系统 Demo 开发计划

## 目标与约束

- **形态**：Electron 桌面应用 Demo（非 Web 上线产品）
- **数据**：无数据库，全部本地 Mock（案件 / 物证 / 点位 / 会商 / 培训成绩等）
- **AI**：DeepSeek V4，OpenAI 兼容协议；`baseURL` / `model` / `apiKey` 写入本地配置文件；**仅主进程持有 key**
- **UI**：深黑色主题，细节丰富；全局布局 + 右下角三级态 AI 助手严格对齐说明书
- **3D**：统一 `ThreeScene` 占位场景（房间几何体 + 彩色物证标记点），不接真实扫描模型；**锁定 Three.js + R3F + drei**，明确 **排除 Unity / WebGL 游戏引擎嵌入**

默认交付策略：**一期做齐全部 10 页**（可演示交互 + Mock），开发按里程碑顺序推进。

---

## 技术栈（已拍板）

| 层 | 选型 |
|---|---|
| 壳 | **electron-vite**（main / preload / renderer 三端开箱，不再二选一）+ electron-builder |
| UI | React 18 + TypeScript + **Ant Design v6** + `@ant-design/x` + `@ant-design/x-sdk` + `@ant-design/x-markdown` |
| 设计 Token | 遵循 Ant Design v6 design-token 体系（颜色 / 4px 间距 / radius / motion），禁止硬编码散落 hex（主题 token 集中定义除外） |
| 3D | **Three.js + `@react-three/fiber` + `@react-three/drei`**（业务可视化容器；不做 Unity/Babylon 嵌入） |
| 路由/状态 | react-router-dom + Zustand（`currentCaseId` + 场景指令 store） |
| AI | **自定义 `IpcChatProvider`**（继承 `AbstractChatProvider`），经 preload IPC 转发；**不使用**渲染进程直连的内置 `OpenAIChatProvider` / `DeepSeekChatProvider` |
| 图表/地图 | `@ant-design/charts` + 简易 SVG/Canvas 热力层 |

仓库目前仅有 `docs/`，从零初始化工程。

---

## AI 架构：IPC 代理 + 自定义 Provider（消除矛盾）

内置 Provider 会在渲染进程 `fetch` OpenAI 兼容端点，key 会进 DevTools / 打包资源，与「主进程持 key」冲突。本 Demo **统一走 IPC**：

```mermaid
flowchart LR
  UI[AIAssistant_Bubble_Sender] --> Disp[CommandDispatcher]
  Disp -->|本地指令| Store[sceneStore]
  Disp -->|模型问答| Prov[IpcChatProvider]
  Prov --> XR[XRequest_或自定义fetch]
  XR --> Preload[preload_ipc]
  Preload --> Main[electron_main]
  Main --> Cfg[ai.config.json]
  Main --> DS[DeepSeek_api.deepseek.com]
  DS --> Main --> UI
```

### 配置文件

[`config/ai.config.json`](config/ai.config.json)（真实 key gitignore；提供 [`config/ai.config.example.json`](config/ai.config.example.json)）：

```json
{
  "baseURL": "https://api.deepseek.com",
  "model": "deepseek-v4-flash",
  "apiKey": "sk-xxx",
  "systemPrompt": "你是公安刑侦智能助手……"
}
```

- 默认 `deepseek-v4-flash`，可改为 `deepseek-v4-pro`
- 主进程读配置并代理 `POST /chat/completions`（含 `stream: true` SSE）；preload 暴露 `window.ai.chatStream(...)`（Readable 事件或 chunk 回调）
- 渲染层实现 `IpcChatProvider extends AbstractChatProvider`：把 x-sdk 期望的请求/流式回调桥接到 IPC（对照 `x-chat-provider`、`x-request` skill），**不**把 `apiKey` 传入 renderer

### AI 失败回落（M2 即验收）

- 主进程网络失败 / 超时 / 401 / 空流：渲染层捕获后注入预置 Mock 回复模板（按当前页面类型：勘查提示 / 证据链说明 / 会商纪要摘要等）
- 对话区展示轻量错误提示 +「已切换本地演示回复」，不白屏、不抛未捕获异常
- AI 面板与主内容区具备骨架屏 / 加载态

---

## 本地指令 vs 模型问答：分发规则

所有用户输入（快捷 `Prompts` 点击、Sender 发送）先经 `CommandDispatcher`：

| 优先级 | 匹配条件 | 行为 |
|---|---|---|
| 1 | 命中当前页注册的 **精确快捷指令 id**（Prompts 点击） | 直接 `sceneStore` / 页面 store 动作；迷你区写 1 行本地结论；**不调模型** |
| 2 | 文本命中 **指令词典**（正则/关键词，如「高亮.*血迹」「隐藏.*墙」「测量.*入口.*尸体」「飞向.*」） | 同上，本地执行；可选附一句确认文案 |
| 3 | 显式前缀 `/ask` 或未命中词典 | 走 `IpcChatProvider` → DeepSeek；注入 `currentCaseId`、路由、物证摘要 |
| 4 | 文书类按钮（生成纪要 / 证据链说明 / 汇报脚本） | 走模型；失败回落对应 Mock 模板 |

约束：

- 快捷指令**必须**能真实改 UI（高亮 markers、相机飞行、墙体显隐、测量模式），禁止「只回一句话假装执行」
- 词典与 Prompts 同源配置（`src/services/ai/pageCommands.ts` 按路由导出），避免按钮与自然语言两套逻辑

---

## 深黑主题与视觉方向

根节点 `XProvider` + Ant Design v6 token：

- 背景层级：`#050608` / `#0B0E14` / `#12161F`；强调色警务冷蓝 + 警示琥珀/血红；**避免紫渐变与默认亮色**
- 侧栏 220px / 折叠 80px，顶栏 64px；玻璃态半透明、细描边、克制扫描线
- 3D：深色网格地面 + 冷色环境光；物证按类型配色（血迹红 / 足迹橙 / 工具痕青等）
- 动效：侧栏折叠、AI 三态切换、抽屉、点位相机飞行

---

## 工程目录

```
config/ai.config.json
src/
  main/              # electron-vite main：读配置、IPC 流式代理
  preload/           # contextBridge 暴露 ai API
  renderer/
    app/             # 路由、主题、providers
    layouts/         # AppLayout
    components/
      AIAssistant/   # 收起 / 迷你 / 全屏
      ThreeScene/    # 统一 3D 容器
      CaseSelector/
    pages/           # 10 个业务页（与说明书菜单一致）
    mocks/           # 8–12 案件及关联数据
    stores/
    services/ai/     # IpcChatProvider、CommandDispatcher、pageCommands、fallbackTemplates
```

---

## 核心共享能力

### 1. 全局布局
- `Layout` + `Menu` 二级分组：案件总览 / 现场勘查 / 证据研判 / 协同示证 / 能力管理
- 顶栏：折叠、案件模糊搜索、状态 Tag、通知、用户下拉（Mock）
- Zustand `currentCaseId`；案号点击 → 3D 数字现场总览

### 2. `ThreeScene`（含第一人称与标注层）
- Props：`markers[]`、`cameraMode`（`orbit` / `top` / `fps` / `ortho`）、`highlightIds`、`onMarkerClick`、轨迹线、`measurementMode`、`scanEpoch`、`linkLines[]`（串并黄线）、`ballistics`（弹道线）、`walkPath`（推演占位体）等
- 内置：房间 mesh；**OrbitControls（俯视/自由旋转）**；**第一人称 WASD + 鼠标视角**（PointerLock / 等价实现，可选简易碰撞与脚步音效 Mock）
- **标注层**：`drei` 的 `Html` / `Billboard` 世界坐标标签；点击 marker 弹出与 Ant Design 一致的物证摘要卡（不另起游戏 GUI 体系）
- 推演「行走」：路径点 + 胶囊/人物占位体沿轨迹移动（非全身 IK / 非角色控制器引擎）
- **双实例**支持串并案左右分屏（各自 props，可同步相机可选）
- **不引入** Unity WebGL、PlayCanvas 等游戏引擎；后续若需高拟真训练场，再评估 Babylon 并保持 `ThreeScene` 可替换边界

### 3. `AIAssistant`（Ant Design X RICH）
- 收起悬浮球 → 迷你（~200px + 3 行结论 + Sender + Prompts）→ 全屏右侧 480px（Bubble + ThoughtChain/Think + Markdown）
- 经 `CommandDispatcher` 接本地动作与模型问答

---

## Mock 数据设计

预置 **8–12 个案件**（命案、入室盗窃为主，可含纵火/高坠各 1）：

- 其中 **3–4 个共享同一作案手法特征**（入口偏好、室内翻动路线、破坏手法一致），供串并案「相似度排序 → 确认串并」闭环
- 每案：案号/类型/辖区/主办/阶段/立案时间；物证 + 3D 坐标；流转时间轴；**多源挂载**（监控片段占位、通讯记录摘要、证人证言条目）；推演节点；会商消息；执法风险点
- 培训：独立案例库条目 + **标准答案点位/动线**（供评分比对）
- 写操作改内存/localStorage，刷新可恢复初始 Mock

---

## Spec 对齐补强（相对初版计划）

### 3D 数字现场总览
- **四种测量**：距离（两点连线）、高度（竖直差）、角度（三点）、面积（多边形顶点 Mock 闭合）；底栏/右抽屉四个按钮都可点，结果在 HUD 显示数值
- **时间轴（右抽屉）**：至少 2–3 个扫描时段（`scanEpoch`），切换时 markers / 家具显隐有可感知差异（对比「多时段扫描」）
- **视角**：底栏支持俯视 / 第一人称（WASD）/ 正交；第一人称下标注层仍可读（Billboard 朝向相机）

### 空间证据管理
- 物证详情含 **多源数据挂载**区块：监控 / 通讯 / 证言等 Mock 条目，可点开展示占位预览

### 案情推演
- **枪击弹道**做完整一类：参数表单（枪口位置、弹着点/角度等）+ 3D 弹道线可视化
- 高坠 / 爆炸 / 纵火：模式切换入口 + 占位表单 + Toast「Demo 占位」

### 串并案
- 双 3D 对比 + **相似特征点黄色连线**（`linkLines`：两端 marker 世界坐标连线，材质黄色）

### 示证导出
- 仍为非目标：按钮 + Toast「Demo 已模拟导出」

---

## 页面实现顺序（里程碑）

### M1 — 工程骨架与视觉基座
- **electron-vite** 初始化；Ant Design **v6** 深黑 token；AppLayout + 10 路由空壳
- Mock 骨架 + `currentCaseId`
- `ai.config.json` + 主进程 IPC 流式代理健康检查（一次真实 DeepSeek 流式往返）

### M2 — 全局 AI + ThreeScene + 韧性
- `IpcChatProvider` + `CommandDispatcher` + 页内 Prompts
- AIAssistant 三态（含切换动效）
- ThreeScene 基础：房间、markers、**Html/Billboard 标注层**、点击、相机飞行、高亮、**第一人称 WASD 漫游**
- **验收必含**：AI 失败回落 Mock 模板 + 骨架屏/加载态；快捷指令真实触发 store（高亮/飞行）；FPS 模式可 WASD 走动且标注仍可见

### M3 — 核心办案链路
1. **案件工作台**：KPI 卡、案件表、热力+待办、时间轴  
2. **现场勘查作业**：扫描进度/盲区 + 控制面板与步骤条  
3. **3D 数字现场总览**：左右抽屉 + **四测量** + **多时段时间轴** + 底栏视角  
4. **空间证据管理**：左树 / 中缩略 3D / 右详情流转 + **多源挂载**  

硬指标：工作台 → 3D → 证据 →（可进）推演入口，同一 `currentCaseId` 下案号、阶段、物证点数一致。

### M4 — 研判与协同 + 培训数据定稿
5. **案情推演**：轨迹播放 + 假设校验（AI/Mock）+ **枪击弹道**可视化；其余三类占位  
6. **串并案**：8–12 案候选表 + 双画布 + 黄线相似点 + 规律面板  
7. **远程会商**：共享场景 + 人员/聊天/疑点（本地模拟消息）  
8. **示证汇报**：全屏演示 + 脚本节点 + 控制浮窗  
- **同期定稿**：培训案例标准答案结构 + 评分算法 Mock（勘查完成度 / 物证识别准确率 / 推演符合度）的接口与样例数据，供 M5 页面直接消费

### M5 — 能力建设与打磨
9. **培训复盘**：案例库 + 训练/考核 + 成绩面板（落地 M4 已定评分逻辑）  
10. **执法台账**：质量列表 + 风险清单 + 文书生成（AI/模板）  
- 视觉走查、通知 Mock  
- **打包**：仅验收 **macOS arm64**（darwin）；win 目标可保留 electron-builder 配置/脚本，**不强制本阶段验证**

---

## AI 在各页的落地方式（Demo 级）

| 能力 | 实现 |
|---|---|
| 对话问答 | IPC → DeepSeek 流式；注入案件摘要 |
| 页内操控指令 | `CommandDispatcher` → store，不调模型 |
| 文书/纪要/报告 | 调模型；失败回落 Mock 模板 |
| 语音输入 | Web Speech 或按钮模拟填入，不阻塞主路径 |

---

## 非目标（明确不做）

- 真实 3D 扫描模型、后端 API、数据库、公安内网鉴权
- 真实多人 WebRTC、生产级语音识别
- 离线示证包 / 视频导出完整实现
- Windows 安装包本阶段强制验收
- 渲染进程直连 DeepSeek（禁止把 apiKey 放进 renderer 包）
- **Unity / 其他游戏引擎 WebGL 嵌入**；全身 IK、高拟真物理角色控制器

---

## 验收标准

**演示层**

- 深色主题下 10 页均可进入；主路径工作台 → 勘查 → 3D → 证据 → 推演流畅
- 全局 AI 三态可用；改 `config/ai.config.json` 的 model/key 后重启或热加载可对话
- 点击案号进入对应 3D 现场；Three.js 占位稳定，点位可点；**第一人称 WASD 可漫游，标注层可读**
- 无后端、无 DB；仅本地 Mock +（可选）DeepSeek 网络
- **不依赖** Unity 等游戏引擎

**硬指标（补充）**

- AI 三态切换动画顺滑；快捷指令点击**真实**触发 store（高亮 / 相机飞行 / 显隐），而非仅文本回复
- 同一 `currentCaseId` 在「工作台 → 3D 总览 → 证据 → 推演」四页的 **案号、当前阶段、物证点数**完全一致
- DeepSeek 不可达时，助手仍返回 Mock 回落文案并可继续演示
- 3D 总览四种测量按钮均可出结果；右抽屉时间轴可切换至少 2 个扫描时段
- 串并案可见黄色相似特征连线；推演页枪击弹道可调参并出线
