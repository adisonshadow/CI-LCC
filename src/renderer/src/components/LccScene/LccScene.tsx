import { useCallback, useEffect, useImperativeHandle, useRef, useState } from 'react'
import { CompassOutlined, ControlOutlined, ToolOutlined } from '@ant-design/icons'
import type { DeductionNode, Evidence, GpsCoord, MarkerViewPose, Vec3 } from '@/types'
import { useSceneStore } from '@/stores/sceneStore'
import xbotUrl from '@/assets/models/Xbot.glb?url'
import styles from './LccScene.module.css'

/**
 * LCC 官方 Web SDK 渲染组件（Cesium 渲染引擎，直接加载 .lcc2，不转换）。
 *
 * 官方示例（public/LCC-Web/examples/cesium.html）：
 * 1. 引入 LCC-Web 自带的 Cesium.js（全局脚本）与 widgets.css
 * 2. import { LCCRender } from 'lcc-web-sdk.js'
 * 3. new Cesium.Viewer(...) 按官方参数配置
 * 4. LCCRender.load({ camera, scene, dataPath, renderLib: Cesium, ... }) 直接加载 .lcc2 清单
 *    其中的 data/mesh/*.ply、data/3dgs/*.sog 等分块数据由 SDK 按清单相对路径自动请求。
 *
 * 本组件将该流程封装为 React 组件：动态注入脚本、创建 Viewer、加载模型、
 * 把标记点换算为 Cesium 世界坐标并支持点击高亮/飞行定位。
 *
 * 扩展功能（本文件新增）：
 * - 扫描路径模拟：读取 <lccSrc 同目录>/info/poses.json 的扫描轨迹（T 平移 + R 四元数），
 *   相机以固定步行速度沿轨迹移动，模拟采集人员走查一遍。
 * - 返回原点：恢复模型加载完成后的初始观察视角。
 * - 第一人称漫游：WASD 移动 + 鼠标（Pointer Lock）调整视角；移动前做碰撞检测
 *   （优先 SDK 球体刚体 intersectsSphere，回退点云射线 raycastFromOrigin），
 *   碰到墙壁不会穿过去，且不显示人物模型。
 */

/* eslint-disable @typescript-eslint/no-explicit-any */

// ---------------------------------------------------------------------------
// 全局单例：Cesium.js（13MB，避免重复加载）与 LCC SDK（ESM，Vite 不打包 public 资源）
// ---------------------------------------------------------------------------
let cesiumLoading: Promise<any> | null = null
let lccSdkLoading: Promise<{ LCCRender: any }> | null = null

/** 加载 LCC-Web 自带的 Cesium.js（官方示例同一份引擎），返回全局 Cesium 对象 */
function loadCesium(): Promise<any> {
  const w = window as any
  if (w.Cesium) return Promise.resolve(w.Cesium)
  if (cesiumLoading) return cesiumLoading
  cesiumLoading = new Promise((resolve, reject) => {
    // Cesium 依赖同目录 Widgets/ 与 Assets/（相对脚本地址解析，官方示例同法）
    const link = document.createElement('link')
    link.rel = 'stylesheet'
    link.href = `${import.meta.env.BASE_URL}LCC-Web/examples/engine/cesium/widgets.css`
    document.head.appendChild(link)

    const script = document.createElement('script')
    script.src = `${import.meta.env.BASE_URL}LCC-Web/examples/engine/cesium/Cesium.js`
    script.async = true
    script.onload = () => resolve(w.Cesium)
    script.onerror = () => reject(new Error('Cesium.js 加载失败，请检查 public/LCC-Web 目录'))
    document.head.appendChild(script)
  })
  return cesiumLoading
}

/** 动态加载 LCC Web SDK。
 * 注意：public/LCC-Web 下的资源不能通过 ESM import 引用（Vite 明确拒绝：public 文件
 * 不经 transform，只能由 HTML 标签引用），而 lcc-web-sdk.js 又是 ESM（无法用 script 标签）。
 * 因此用 fetch 取文件内容 + Blob URL 原生 import，完全绕过 Vite 模块系统；
 * SDK 为自包含单文件（worker 均以 Blob 内建），无相对依赖，可安全这样做。
 */
function loadLccSdk(): Promise<{ LCCRender: any }> {
  if (lccSdkLoading) return lccSdkLoading
  const sdkUrl = `${import.meta.env.BASE_URL}LCC-Web/sdk/lcc-web-sdk.js`
  lccSdkLoading = fetch(sdkUrl)
    .then((r) => {
      if (!r.ok) throw new Error(`LCC SDK 加载失败: HTTP ${r.status}`)
      return r.text()
    })
    .then((code) => {
      const blob = new Blob([code], { type: 'text/javascript' })
      const blobUrl = URL.createObjectURL(blob)
      return import(/* @vite-ignore */ blobUrl) as Promise<{ LCCRender: any }>
    })
  return lccSdkLoading
}

/** 标记点的默认颜色（与 three.js 内置场景物证红点保持一致观感） */
const MARKER_COLOR = '#EF4444'
const MARKER_ACTIVE_COLOR = '#FACC15'
/** 序号圆屏幕像素尺寸（不随相机距离缩放） */
const MARKER_BADGE_SIZE = 32

/** 生成固定尺寸的序号圆 canvas，供 Cesium Billboard 使用（始终朝向相机） */
function makeMarkerBadgeImage(index: number, active: boolean): HTMLCanvasElement {
  const size = MARKER_BADGE_SIZE
  const canvas = document.createElement('canvas')
  canvas.width = size
  canvas.height = size
  const ctx = canvas.getContext('2d')!
  const cx = size / 2
  const cy = size / 2
  const r = size / 2 - 2
  ctx.beginPath()
  ctx.arc(cx, cy, r, 0, Math.PI * 2)
  ctx.fillStyle = active ? MARKER_ACTIVE_COLOR : MARKER_COLOR
  ctx.fill()
  ctx.lineWidth = 2
  ctx.strokeStyle = active ? '#FFFFFF' : 'rgba(255,255,255,0.9)'
  ctx.stroke()
  if (active) {
    ctx.beginPath()
    ctx.arc(cx, cy, r - 3, 0, Math.PI * 2)
    ctx.strokeStyle = 'rgba(0,0,0,0.35)'
    ctx.lineWidth = 1.5
    ctx.stroke()
  }
  const label = String(index)
  ctx.fillStyle = active ? '#1A1A1A' : '#FFFFFF'
  ctx.font = `bold ${label.length > 2 ? 11 : 14}px sans-serif`
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText(label, cx, cy + 0.5)
  return canvas
}

/** 扫描轨迹对齐参数。
 * 标定依据（report.json + poses.json 数据分析）：
 * - poses 原始轨迹平均速度 0.196 m/s ≈ report.walkSpeed=0.19 → T 即为真实米制轨迹
 * - T 首帧 ≈ (0,0,0)，且 .lcc2 的 offset/shift 均为 0 → 扫描起点即模型原点，
 *   轨迹中心 (-1.0, 0.2) 位于子节点 0/2/5/6/7 交汇的内容密集区（小房间区）
 * - 因此 poses.T 直接作为模型本地坐标使用，无需中心对齐/缩放
 */
const TRAJ = {
  /** 轨迹坐标 → 模型坐标的附加平移（默认 0；若实际有偏差可微调） */
  offset: { x: 0, y: 0, z: 0 },
  /** 第一人称眼睛高度（模型本地 z，米） */
  eyeHeight: 1.55
}

/**
 * 扫描轨迹抽样间隔：poses.json 为 10fps 采集（共 7193 帧），相邻帧位姿高度重复。
 * 加载时每 TRAJECTORY_SAMPLE_STEP 帧取 1 帧（保留首尾帧），可显著减少原地停顿；
 * 若路径出现明显折线跳变，可调小（如 10）；若仍觉停顿，可调大（如 200）。
 */
const TRAJECTORY_SAMPLE_STEP = 100

/**
 * 扫描路径播放时相机朝向：
 * PortalCam 为环绕式扫描设备（四元数 R 显示设备自由转动），真实观察方向由 R 给出，
 * 而非轨迹切线。POSE_FORWARD_AXIS 为设备前向在设备坐标系中的轴 —— 由数据标定：
 * 对 6 个候选轴计算「R×轴」与「轨迹→模型内容方向」的平均夹角，
 * +X 为 54°（中位 55°）明显优于其余轴（+Y 82°、-Z 89°、-X 126°），故取 [1,0,0]。
 * 若视角仍偏差可尝试 [0,1,0]、[0,0,-1] 等。
 */
const POSE_FORWARD_AXIS: [number, number, number] = [1, 0, 0]

/** 扫描路径是否循环播放；false 表示模拟「走一遍」，播放完成自动停止 */
const WALK_LOOP = false

/** 第一人称漫游参数 */
const FPS = {
  /** 步行速度 m/s */
  speed: 2.2,
  /** 奔跑倍速（Shift 加速） */
  runFactor: 2.6,
  /** 虚拟人体积：碰撞球半径（米）。已减小（漂浮模式下仅作备用，不参与移动判定） */
  radius: 0.12,
  /** 点云射线 fallback 的检测半径（米） */
  rayRadius: 0.02,
  /** 鼠标灵敏度（弧度/像素） */
  mouseSens: 0.0024
}

/** 自由探索（飞行）速度 m/s；Space 上升、Shift 下降 */
const FREE_SPEED = 5

/** 扫描路径播放速度（m/s，模拟步行） */
const WALK_SPEED = 2.0

/** poses.json 单帧：T 平移 + R 四元数 [x,y,z,w] */
interface TrajectoryPose {
  ts: number
  T: [number, number, number]
  R: [number, number, number, number]
}

/**
 * 相机模式（单选）：
 * - orbit：默认，Cesium 自由控制
 * - walk：扫描路径播放（相机沿扫描轨迹走查）
 * - fps：第一人称（WASD + 鼠标，碰撞不穿透、固定眼高）
 * - free：自由探索（飞行，WASD + Space/Shift 上下，无视碰撞/重力）
 */
export type LccMode = 'orbit' | 'walk' | 'fps' | 'free'

/** 暴露给父组件（Scene3dPage 底部栏）的控制方法 */
export interface LccSceneHandle {
  toggleWalk: () => void
  toggleFps: () => void
  toggleFree: () => void
  goInitial: () => void
  /* 该注释不允许删除 — 涂抹标注暂时停用
  clearPaint: (markerId?: string) => void
  */
}

export interface LccSceneProps {
  /** .lcc2 清单文件的运行时 URL（相对 public，如 /lcc2-result/夏涛P1.lcc2） */
  src: string
  /** 模型地理锚点：本地坐标系 z 轴垂直地面、y 轴指向北，以该点作为 eastNorthUp 原点 */
  anchor?: GpsCoord
  /** 标记点（坐标在模型本地空间，z 轴向上） */
  markers?: Evidence[]
  /** 当前选中的物证 id（外部联动，如左侧物证列表点击） */
  selectedMarkerId?: string | null
  onMarkerClick?: (id: string) => void
  className?: string
  height?: number | string
  /** React 19：ref 作为普通 prop，暴露 LccSceneHandle 控制方法 */
  ref?: React.Ref<LccSceneHandle>
  /** 模式变化通知（供父组件底部按钮高亮） */
  onModeChange?: (mode: LccMode) => void
  /* 该注释不允许删除 — 涂抹标注暂时停用
  paintMarkerId?: string | null
  */
  /** 点击空白处（raycast）打点新建标记；仅 survey「标记」Tab 开启 */
  placeMarkerEnabled?: boolean
  /** 打点成功回调：落点本地坐标 + 当前相机视角 */
  onPlaceMarker?: (payload: PlaceMarkerPayload) => void
  /** 嫌疑人行走路径（模型本地坐标）；时空回溯 / 案情推演 */
  walkPath?: DeductionNode[]
  /** 路径播放中（驱动人物前进） */
  walkPlaying?: boolean
  /** 显示 Xbot 模拟人沿路径行走（仅时空回溯等需要时开启） */
  walkCharacter?: boolean
}

/**
 * 把模型本地坐标 (x,y,z)（z-up）经 eastNorthUpToFixedFrame 锚点矩阵换算为 Cesium 世界坐标。
 * 与官方示例一致：本地 z 轴垂直地面、y 轴指北，因此本地坐标可直接作为 ENU 坐标。
 */
function localToCartesian(Cesium: any, modelMatrix: any, x: number, y: number, z: number): any {
  return Cesium.Matrix4.multiplyByPoint(
    modelMatrix,
    new Cesium.Cartesian3(x, y, z),
    new Cesium.Cartesian3()
  )
}

/** ECEF → 模型本地（z-up） */
function cartesianToLocal(Cesium: any, modelMatrix: any, world: any): { x: number; y: number; z: number } {
  const inv = Cesium.Matrix4.inverse(modelMatrix, new Cesium.Matrix4())
  const local = Cesium.Matrix4.multiplyByPoint(inv, world, new Cesium.Cartesian3())
  return { x: local.x, y: local.y, z: local.z }
}

/** 采集当前相机视角（本地坐标 + 姿态） */
function captureCameraViewPose(Cesium: any, viewer: any, modelMatrix: any): MarkerViewPose {
  const cam = viewer.camera
  return {
    position: cartesianToLocal(Cesium, modelMatrix, cam.position),
    heading: cam.heading ?? 0,
    pitch: cam.pitch ?? -0.4,
    roll: cam.roll ?? 0
  }
}

/**
 * 飞向物证点：相机以目标为注视点环绕定位（无 viewPose 时的回退方案）。
 */
function flyCameraToLocalPoint(
  Cesium: any,
  viewer: any,
  modelMatrix: any,
  local: { x: number; y: number; z: number },
  opts?: { duration?: number; range?: number; pitchDeg?: number }
): void {
  const world = localToCartesian(Cesium, modelMatrix, local.x, local.y, local.z)
  const range = opts?.range ?? 3
  const pitchDeg = opts?.pitchDeg ?? -40
  const duration = opts?.duration ?? 1.2
  const heading = viewer.camera.heading ?? 0
  viewer.camera.flyToBoundingSphere(new Cesium.BoundingSphere(world, 0.35), {
    duration,
    offset: new Cesium.HeadingPitchRange(heading, Cesium.Math.toRadians(pitchDeg), range)
  })
}

/** 还原标注时保存的相机视角 */
function restoreCameraViewPose(
  Cesium: any,
  viewer: any,
  modelMatrix: any,
  view: MarkerViewPose,
  duration = 1.0
): void {
  const world = localToCartesian(
    Cesium,
    modelMatrix,
    view.position.x,
    view.position.y,
    view.position.z
  )
  viewer.camera.flyTo({
    destination: world,
    orientation: {
      heading: view.heading,
      pitch: view.pitch,
      roll: view.roll ?? 0
    },
    duration
  })
}

export type PlaceMarkerPayload = {
  pos: { x: number; y: number; z: number }
  view: MarkerViewPose
}

/** LCC 表面拾取结果（世界 + 模型本地） */
type SurfacePickResult = {
  ecef: any
  local: { x: number; y: number; z: number }
  depth: number
  src: string
}

/**
 * 稳健表面拾取：对抗 LCC 近处漂浮 splat /「看不见遮挡」。
 * SDK raycast 只返回最近命中且无穿透 API；此处用小 radius + 深度剥离 + 邻域深度投票。
 * radius 是检测精度（非笔刷直径），见 LCC-Web-SDK raycastFromOrigin。
 */
function pickSurfaceRobust(
  Cesium: any,
  viewer: any,
  lccObj: any,
  modelMatrix: any,
  clientX: number,
  clientY: number
): SurfacePickResult | null {
  if (!Cesium || !viewer || !lccObj || !modelMatrix) return null

  const RADIUS_FINE = 0.03
  const RADIUS_COARSE = 0.08
  const MAX_DIST = 200
  const PEEL_EPS = 0.05
  const PEEL_MAX = 4
  const NEIGHBOR_STEP = 3
  const ISOLATION_GAP = 0.15

  const canvasEl = viewer.scene.canvas as HTMLCanvasElement
  const camPos = viewer.camera.position

  const screenToRay = (
    cx: number,
    cy: number
  ): { origin: any; direction: any } | null => {
    const rect = canvasEl.getBoundingClientRect()
    const sx = cx - rect.left
    const sy = cy - rect.top
    const ray = viewer.camera.getPickRay(new Cesium.Cartesian2(sx, sy))
    if (!ray) return null
    return { origin: ray.origin, direction: ray.direction }
  }

  const castOnce = (
    origin: any,
    direction: any,
    maxDistance: number,
    radius: number,
    clientFallback: { x: number; y: number } | null
  ): any | null => {
    try {
      const hit = lccObj.raycastFromOrigin({
        origin: { x: origin.x, y: origin.y, z: origin.z },
        direction: { x: direction.x, y: direction.y, z: direction.z },
        maxDistance,
        radius
      })
      if (hit) return hit
    } catch {
      /* ignore */
    }
    if (clientFallback) {
      try {
        // SDK raycast 强依赖 evt.x/y（client 坐标）
        return lccObj.raycast({
          evt: { x: clientFallback.x, y: clientFallback.y },
          maxDistance,
          radius
        })
      } catch {
        /* ignore */
      }
    }
    return null
  }

  const toResult = (hit: { x: number; y: number; z: number }, src: string): SurfacePickResult => {
    const ecef = new Cesium.Cartesian3(hit.x, hit.y, hit.z)
    const depth = Cesium.Cartesian3.distance(camPos, ecef)
    const inv = Cesium.Matrix4.inverse(modelMatrix, new Cesium.Matrix4())
    const localCart = Cesium.Matrix4.multiplyByPoint(inv, ecef, new Cesium.Cartesian3())
    return {
      ecef,
      local: { x: localCart.x, y: localCart.y, z: localCart.z },
      depth,
      src
    }
  }

  /** 沿视线剥离多层（SDK 每层只返回最近命中） */
  const depthPeel = (
    cx: number,
    cy: number,
    radius: number
  ): SurfacePickResult[] => {
    const base = screenToRay(cx, cy)
    if (!base) return []
    const dir = Cesium.Cartesian3.normalize(base.direction, new Cesium.Cartesian3())
    let origin = Cesium.Cartesian3.clone(base.origin)
    let remaining = MAX_DIST
    const out: SurfacePickResult[] = []
    for (let i = 0; i < PEEL_MAX && remaining > PEEL_EPS; i++) {
      const hit = castOnce(origin, dir, remaining, radius, i === 0 ? { x: cx, y: cy } : null)
      if (!hit) break
      const res = toResult(hit, i === 0 ? 'peel0' : 'peel' + i)
      // 防止卡在同一点
      if (out.length && Math.abs(res.depth - out[out.length - 1].depth) < PEEL_EPS * 0.5) break
      out.push(res)
      const along = Cesium.Cartesian3.multiplyByScalar(dir, PEEL_EPS, new Cesium.Cartesian3())
      origin = Cesium.Cartesian3.add(res.ecef, along, new Cesium.Cartesian3())
      const traveled = Cesium.Cartesian3.distance(base.origin, origin)
      remaining = MAX_DIST - traveled
    }
    return out
  }

  /** 单层首命中深度（邻域投票用） */
  const firstHitDepth = (cx: number, cy: number, radius: number): number | null => {
    const base = screenToRay(cx, cy)
    if (!base) return null
    const hit = castOnce(base.origin, base.direction, MAX_DIST, radius, { x: cx, y: cy })
    if (!hit) return null
    return Cesium.Cartesian3.distance(camPos, new Cesium.Cartesian3(hit.x, hit.y, hit.z))
  }

  let peel = depthPeel(clientX, clientY, RADIUS_FINE)
  if (!peel.length) peel = depthPeel(clientX, clientY, RADIUS_COARSE)
  if (!peel.length) return null

  // 3×3 邻域首层深度（小 radius；miss 再试 coarse）
  const neighborDepths: number[] = []
  for (let dy = -1; dy <= 1; dy++) {
    for (let dx = -1; dx <= 1; dx++) {
      if (dx === 0 && dy === 0) continue
      const nx = clientX + dx * NEIGHBOR_STEP
      const ny = clientY + dy * NEIGHBOR_STEP
      let d = firstHitDepth(nx, ny, RADIUS_FINE)
      if (d == null) d = firstHitDepth(nx, ny, RADIUS_COARSE)
      if (d != null) neighborDepths.push(d)
    }
  }

  if (!neighborDepths.length) {
    return { ...peel[0], src: peel[0].src + '+alone' }
  }

  neighborDepths.sort((a, b) => a - b)
  const median = neighborDepths[(neighborDepths.length / 2) | 0]
  const first = peel[0]
  const nearVotes = neighborDepths.filter((d) => Math.abs(d - first.depth) < 0.1).length
  const nearRatio = nearVotes / neighborDepths.length
  const isolated = first.depth < median - ISOLATION_GAP || nearRatio < 0.3

  if (!isolated) {
    return { ...first, src: first.src + '+surface' }
  }

  // 孤立近层（浮点/椅子背边缘）：选剥离候选中最接近邻域中位深度者
  let best = peel[0]
  let bestDiff = Math.abs(best.depth - median)
  for (let i = 1; i < peel.length; i++) {
    const diff = Math.abs(peel[i].depth - median)
    if (diff < bestDiff) {
      best = peel[i]
      bestDiff = diff
    }
  }
  return { ...best, src: best.src + '+vote' }
}

/** 轨迹坐标 → 模型本地坐标（T 即为模型坐标，原点对齐，仅附加可调平移） */
function trajToLocal(t: { x: number; y: number; z: number }): { x: number; y: number; z: number } {
  return {
    x: t.x + TRAJ.offset.x,
    y: t.y + TRAJ.offset.y,
    z: t.z + TRAJ.offset.z
  }
}

/** 扫描轨迹预处理：对齐到模型本地坐标 + 累计弧长（用于按固定步行速度播放） */
function preprocessTrajectory(poses: TrajectoryPose[]): {
  points: { x: number; y: number; z: number }[]
  arc: Float64Array
  total: number
  poses: TrajectoryPose[]
} {
  const points = poses.map((p) => trajToLocal({ x: p.T[0], y: p.T[1], z: p.T[2] }))
  const arc = new Float64Array(points.length)
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1]
    const b = points[i]
    arc[i] = arc[i - 1] + Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z)
  }
  return { points, arc, total: arc[points.length - 1], poses }
}

/** 按累计弧长取轨迹上的点（线性插值），返回 { point, index } index 为所在帧索引（用于取四元数朝向） */
function sampleTrajectory(
  data: { points: { x: number; y: number; z: number }[]; arc: Float64Array; total: number },
  dist: number
): { point: { x: number; y: number; z: number }; index: number } {
  const { points, arc, total } = data
  if (points.length === 1) return { point: points[0], index: 0 }
  const d = WALK_LOOP ? ((dist % total) + total) % total : Math.min(Math.max(dist, 0), total)
  // 二分查找 arc[i] <= d < arc[i+1]
  let lo = 0
  let hi = points.length - 1
  while (lo < hi - 1) {
    const mid = (lo + hi) >> 1
    if (arc[mid] <= d) lo = mid
    else hi = mid
  }
  const i = lo
  const seg = Math.max(arc[i + 1] - arc[i], 1e-9)
  const t = Math.min(Math.max((d - arc[i]) / seg, 0), 1)
  const a = points[i]
  const b = points[i + 1]
  const point = {
    x: a.x + (b.x - a.x) * t,
    y: a.y + (b.y - a.y) * t,
    z: a.z + (b.z - a.z) * t
  }
  return { point, index: i }
}


/** 测量模式（LCC 本地坐标系为 z-up，高度取 z 轴高差） */
type MeasureMode = 'none' | 'distance' | 'height' | 'angle' | 'area'

/** 各模式所需点数；-1 表示多点（双击结束） */
const MEASURE_REQUIRED: Record<Exclude<MeasureMode, 'none'>, number> = {
  distance: 2,
  height: 2,
  angle: 3,
  area: -1
}

/** 测量面板各模式引导文案 */
const MEASURE_HINTS: Record<MeasureMode, string> = {
  none: '选择测量类型',
  distance: '点击 2 个表面点，测量三维距离',
  height: '点击 2 个点，测量高度差',
  angle: '点击 3 个点，以第 2 点为顶点测夹角',
  area: '点击多个点围成区域，双击结束'
}

/** 距离测量：三维欧氏距离 */
function calcDistance(a: Vec3, b: Vec3): string {
  const d = Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z)
  return `${d.toFixed(2)} m`
}

/** 高度测量：两点本地 z 轴高差（LCC 本地坐标系 z 向上） */
function calcHeight(a: Vec3, b: Vec3): string {
  return `${Math.abs(a.z - b.z).toFixed(2)} m`
}

/** 角度测量：以第二点为顶点的夹角（度） */
function calcAngle(p0: Vec3, p1: Vec3, p2: Vec3): string {
  const v1 = { x: p0.x - p1.x, y: p0.y - p1.y, z: p0.z - p1.z }
  const v2 = { x: p2.x - p1.x, y: p2.y - p1.y, z: p2.z - p1.z }
  const dot = v1.x * v2.x + v1.y * v2.y + v1.z * v2.z
  const denom = Math.hypot(v1.x, v1.y, v1.z) * Math.hypot(v2.x, v2.y, v2.z)
  if (denom < 1e-9) return '0.0°'
  const ang = Math.acos(Math.max(-1, Math.min(1, dot / denom)))
  return `${((ang * 180) / Math.PI).toFixed(1)}°`
}

/** 面积测量：3D 三角分解（以首点为扇形中心，任意朝向准确） */
function calcArea(pts: Vec3[]): string {
  if (pts.length < 3) return '0.00 m²'
  let total = 0
  for (let i = 1; i < pts.length - 1; i++) {
    const a = { x: pts[i].x - pts[0].x, y: pts[i].y - pts[0].y, z: pts[i].z - pts[0].z }
    const b = { x: pts[i + 1].x - pts[0].x, y: pts[i + 1].y - pts[0].y, z: pts[i + 1].z - pts[0].z }
    const cx = a.y * b.z - a.z * b.y
    const cy = a.z * b.x - a.x * b.z
    const cz = a.x * b.y - a.y * b.x
    total += Math.hypot(cx, cy, cz) * 0.5
  }
  return `${total.toFixed(2)} m²`
}

/** 按模式计算测量结果文案 */
function computeMeasure(m: Exclude<MeasureMode, 'none'>, pts: Vec3[]): string {
  switch (m) {
    case 'distance':
      return `距离 ${calcDistance(pts[0], pts[1])}`
    case 'height':
      return `高差 ${calcHeight(pts[0], pts[1])}`
    case 'angle':
      return `夹角 ${calcAngle(pts[0], pts[1], pts[2])}`
    case 'area':
      return `面积 ${calcArea(pts)}`
    default:
      return ''
  }
}

/**
 * 由 poses 四元数 R 计算 Cesium 相机朝向（ECEF direction/up）：
 * R 为设备姿态（模型本地坐标系），前向轴经 R 旋转后再经 modelMatrix 转到 ECEF。
 */
function poseOrientation(
  Cesium: any,
  modelMatrix: any,
  R: [number, number, number, number]
): { direction: any; up: any } {
  const q = new Cesium.Quaternion(R[0], R[1], R[2], R[3])
  const rot = Cesium.Matrix3.fromQuaternion(q)
  const fwdLocal = Cesium.Matrix3.multiplyByVector(
    rot,
    new Cesium.Cartesian3(POSE_FORWARD_AXIS[0], POSE_FORWARD_AXIS[1], POSE_FORWARD_AXIS[2]),
    new Cesium.Cartesian3()
  )
  // 观察方向：四元数 R 给出的设备前向（保留，保证看向真实扫描目标）
  const direction = Cesium.Matrix4.multiplyByPointAsVector(modelMatrix, fwdLocal, new Cesium.Cartesian3())
  Cesium.Cartesian3.normalize(direction, direction)
  // 世界向上（模型本地 z 轴）的 ECEF 方向
  const worldUpLocal = new Cesium.Cartesian3(0, 0, 1)
  const worldUp = Cesium.Matrix4.multiplyByPointAsVector(modelMatrix, worldUpLocal, new Cesium.Cartesian3())
  Cesium.Cartesian3.normalize(worldUp, worldUp)
  // 把世界向上投影到「垂直于 direction」的平面，作为相机 up：
  // 画面始终保持水平向上（roll=0），即使拍摄者倾斜/倒置设备也不翻转
  const dot = Cesium.Cartesian3.dot(worldUp, direction)
  const up = Cesium.Cartesian3.add(
    worldUp,
    Cesium.Cartesian3.multiplyByScalar(direction, -dot, new Cesium.Cartesian3()),
    new Cesium.Cartesian3()
  )
  const len = Cesium.Cartesian3.magnitude(up)
  if (len < 1e-6) {
    // direction 几乎与竖直平行（看天/看地）时退化为任意水平 up
    Cesium.Cartesian3.normalize(new Cesium.Cartesian3(-direction.y, direction.x, 0), up)
  } else {
    Cesium.Cartesian3.divideByScalar(up, len, up)
  }
  return { direction, up }
}

/** 沿推演路径插值（本地 z-up）；progress ∈ [0,1] */
function interpolateWalkPath(
  path: DeductionNode[],
  progress: number
): { position: Vec3; heading: number; moving: boolean } {
  if (!path.length) return { position: { x: 0, y: 0, z: 0 }, heading: 0, moving: false }
  if (path.length === 1) return { position: { ...path[0].position }, heading: 0, moving: false }
  const t = Math.max(0, Math.min(1, progress))
  const seg = t * (path.length - 1)
  const i = Math.min(path.length - 2, Math.floor(seg))
  const f = seg - i
  const a = path[i].position
  const b = path[i + 1].position
  const dx = b.x - a.x
  const dy = b.y - a.y
  const dz = b.z - a.z
  const moving = Math.abs(dx) + Math.abs(dy) > 1e-4
  return {
    position: {
      x: a.x + dx * f,
      y: a.y + dy * f,
      z: a.z + dz * f
    },
    // ENU：x 东 y 北 → heading 相对正北
    heading: moving ? Math.atan2(dx, dy) : 0,
    moving
  }
}

/**
 * 竖直向下剥离点云命中，取最低点作为地面高度。
 * - 无视水平碰撞（调用方不检测墙体）
 * - 穿透桌椅等家具顶面落到地板，避免「站在家具上走」
 */
function snapFeetToFloorZ(
  Cesium: any,
  modelMatrix: any,
  lccObj: any,
  x: number,
  y: number,
  hintZ: number
): number {
  if (!lccObj || typeof lccObj.raycastFromOrigin !== 'function') return hintZ
  try {
    const startLocal = new Cesium.Cartesian3(x, y, hintZ + 2.6)
    let origin = Cesium.Matrix4.multiplyByPoint(modelMatrix, startLocal, new Cesium.Cartesian3())
    const downLocal = new Cesium.Cartesian3(0, 0, -1)
    const direction = Cesium.Matrix4.multiplyByPointAsVector(
      modelMatrix,
      downLocal,
      new Cesium.Cartesian3()
    )
    Cesium.Cartesian3.normalize(direction, direction)
    const inv = Cesium.Matrix4.inverse(modelMatrix, new Cesium.Matrix4())
    const zs: number[] = []
    const startEcef = Cesium.Cartesian3.clone(origin)
    let remaining = 5.5
    const PEEL = 0.05
    for (let i = 0; i < 10 && remaining > 0.08; i++) {
      const hit = lccObj.raycastFromOrigin({
        origin: { x: origin.x, y: origin.y, z: origin.z },
        direction: { x: direction.x, y: direction.y, z: direction.z },
        maxDistance: remaining,
        radius: 0.04
      })
      if (!hit) break
      const ecef = new Cesium.Cartesian3(hit.x, hit.y, hit.z)
      const local = Cesium.Matrix4.multiplyByPoint(inv, ecef, new Cesium.Cartesian3())
      zs.push(local.z)
      origin = Cesium.Cartesian3.add(
        ecef,
        Cesium.Cartesian3.multiplyByScalar(direction, PEEL, new Cesium.Cartesian3()),
        new Cesium.Cartesian3()
      )
      remaining = 5.5 - Cesium.Cartesian3.distance(startEcef, origin)
    }
    if (!zs.length) return hintZ
    // 最低命中 = 地面；过滤相对起点过高的噪点（漂浮 splat）
    const floorCandidates = zs.filter((z) => z < hintZ + 2.2)
    const pool = floorCandidates.length ? floorCandidates : zs
    const floorZ = Math.min(...pool)
    // 相对路径提示高度不要塌得太离谱（穿模）
    return Math.max(floorZ, hintZ - 1.8)
  } catch {
    return hintZ
  }
}

/** Mixamo 角色朝向校正：模型默认朝向与 Cesium heading（正北）差 π */
const XBOT_HEADING_OFFSET = Math.PI

function buildWalkActorMatrix(
  Cesium: any,
  modelMatrix: any,
  local: Vec3,
  heading: number
): any {
  const world = localToCartesian(Cesium, modelMatrix, local.x, local.y, local.z)
  const hpr = new Cesium.HeadingPitchRoll(heading + XBOT_HEADING_OFFSET, 0, 0)
  return Cesium.Transforms.headingPitchRollToFixedFrame(world, hpr)
}

function setWalkActorAnimation(model: any, Cesium: any, name: 'idle' | 'walk'): void {
  if (!model?.activeAnimations) return
  try {
    model.activeAnimations.removeAll()
    model.activeAnimations.add({
      name,
      loop: Cesium.ModelAnimationLoop?.REPEAT ?? 1,
      multiplier: name === 'walk' ? 1.15 : 1
    })
  } catch (e) {
    console.warn('Xbot animation switch failed', e)
  }
}

export function LccScene(props: LccSceneProps): React.JSX.Element {
  const containerRef = useRef<HTMLDivElement>(null)
  const viewerRef = useRef<any>(null)
  const cesiumRef = useRef<any>(null)
  const modelMatrixRef = useRef<any>(null)
  const markerEntitiesRef = useRef<Map<string, any>>(new Map())
  const walkPathEntityRef = useRef<any>(null)
  /** Cesium.Model 原型（Xbot），非 Entity */
  const walkActorModelRef = useRef<any>(null)
  const walkAnimNameRef = useRef<'idle' | 'walk' | null>(null)
  const walkHeadingRef = useRef(0)
  const walkFloorZRef = useRef<number | null>(null)
  const walkProgress = useSceneStore((s) => s.walkProgress)
  const onMarkerClickRef = useRef(props.onMarkerClick)
  onMarkerClickRef.current = props.onMarkerClick
  const onPlaceMarkerRef = useRef(props.onPlaceMarker)
  onPlaceMarkerRef.current = props.onPlaceMarker
  const placeMarkerEnabledRef = useRef(!!props.placeMarkerEnabled)
  placeMarkerEnabledRef.current = !!props.placeMarkerEnabled

  const [progress, setProgress] = useState<number | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [ready, setReady] = useState(false)
  const [activeId, setActiveId] = useState<string | null>(null)
  // ---- 顶部工具栏状态（视角 / 测量 / 设置） ----
  const [openTool, setOpenTool] = useState<'view' | 'measure' | 'settings' | null>(null)
  const [facing, setFacing] = useState('')
  const [pickMode, setPickMode] = useState(false)
  const [pickInfo, setPickInfo] = useState<{ position: Vec3 } | null>(null)
  const [measureMode, setMeasureMode] = useState<MeasureMode>('none')
  const [measurePoints, setMeasurePoints] = useState<Vec3[]>([])
  const [measureResult, setMeasureResult] = useState<{ value: string; points: Vec3[] } | null>(null)
  // 场景设置（SDK 状态镜像）
  const [pointsMode, setPointsMode] = useState(false)
  const [pointsColor, setPointsColor] = useState<'default' | 'rainbow'>('default')
  const [useEnv, setUseEnv] = useState(false)
  const [useShcoef, setUseShcoef] = useState(false)
  const measureModeRef = useRef<MeasureMode>('none')
  measureModeRef.current = measureMode
  const pickModeRef = useRef(false)
  pickModeRef.current = pickMode
  const measurePointsRef = useRef<Vec3[]>([])
  const measureEntitiesRef = useRef<any[]>([])
  /* 该注释不允许删除 — 涂抹标注暂时停用（refs/state） */
  // // ---- 涂抹标注（选中标记后左键拖拽；必须用 pointer*，见下方 Cesium 事件说明） ----
  // const [brushSize, setBrushSize] = useState(0.12)
  // const brushSizeRef = useRef(0.12)
  // brushSizeRef.current = brushSize
  // const paintMarkerIdRef = useRef<string | null>(props.paintMarkerId ?? null)
  // paintMarkerIdRef.current = props.paintMarkerId ?? null
  // const [paintMode, setPaintMode] = useState(!!props.paintMarkerId)
  // const paintModeRef = useRef(!!props.paintMarkerId)
  // paintModeRef.current = paintMode
  // /** 每个标记一个 PointPrimitiveCollection（半透明涂层） */
  // const paintLayersRef = useRef<Map<string, any>>(new Map())
  // /** 每个标记已标注点 key 集合（同标记涂抹不重叠） */
  // const paintKeysRef = useRef<Map<string, Set<string>>>(new Map())
  // const paintCircleElRef = useRef<HTMLDivElement>(null)
  // /** 当前涂抹操作（一次连续拖拽）的点列表；null 表示无进行中操作 */
  // const paintStrokeRef = useRef<{ pos: any; key: string; prim: any; pixelSize: number }[] | null>(null)
  // /** 撤销栈：markerId → 操作列表（每个操作 = 一次涂抹的点列表） */
  // const paintUndoStackRef = useRef<Map<string, { pos: any; key: string; prim: any; pixelSize: number }[][]>>(new Map())
  // /** 还原栈：markerId → 操作列表（每个操作 = 一次涂抹的点列表） */
  // const paintRedoStackRef = useRef<Map<string, { pos: any; key: string; prim: any; pixelSize: number }[][]>>(new Map())
  // LccMode 类型见模块级导出；orbit=默认 / walk=扫描路径 / fps=第一人称 / free=自由探索
  const [mode, setMode] = useState<LccMode>('orbit')
  const modeRef = useRef<LccMode>('orbit')
  modeRef.current = mode
  /** 是否已进入过漫游（fps/free）：false 时首次进入的起点为扫描初始点 */
  const hasStartedWalkRef = useRef(false)

  // ---- 扩展功能 refs ----
  const lccObjRef = useRef<any>(null)
  /** 碰撞能力：'sphere'（SDK 球体刚体）| 'raycast'（点云射线回退）| null（未探测） */
  const collisionRef = useRef<'sphere' | 'raycast' | null>(null)
  const initialViewRef = useRef<{ position: any; direction: any; up: any } | null>(null)
  const trajDataRef = useRef<ReturnType<typeof preprocessTrajectory> | null>(null)
  const walkAnimRef = useRef<number | null>(null)
  const walkDistRef = useRef(0)
  const walkLastTRef = useRef(0)
  const fpsAnimRef = useRef<number | null>(null)
  const fpsLastTRef = useRef(0)
  const fpsStateRef = useRef<{ pos: { x: number; y: number; z: number }; heading: number; pitch: number } | null>(null)
  const fpsKeysRef = useRef<Set<string>>(new Set())
  const walkReqRef = useRef<number | null>(null)
  /** 顶部方向显示（compassHud）DOM 引用 */
  const compassElRef = useRef<HTMLDivElement>(null)
  /** fps↔free 切换过渡动画（dip=降高晃镜 / land=落回地面） */
  const transitionRef = useRef<{
    type: 'dip' | 'land'
    start: number
    duration: number
    from: { x: number; y: number; z: number; heading: number }
    to: { x: number; y: number; z: number }
    swing: number
  } | null>(null)

  // -------------------------------------------------------------------------
  // 挂载：加载 Cesium + LCC SDK → 创建 Viewer → 加载 .lcc2 → 标记点拾取
  // -------------------------------------------------------------------------
  useEffect(() => {
    if (!containerRef.current || !props.src) return

    let disposed = false
    let viewer: any = null
    let lccRender: any = null
    let lccObj: any = null
    let clickHandler: any = null
    let viewerCompassCleanup: (() => void) | null = null
    let viewerInputCleanup: (() => void) | null = null

    setProgress(0)
    setError(null)
    setReady(false)

    const init = async (): Promise<void> => {
      try {
        const Cesium = await loadCesium()
        if (disposed || !containerRef.current) return
        cesiumRef.current = Cesium

        // 官方示例：Ion 访问令牌（未使用在线底图时仅作保险）
        Cesium.Ion.defaultAccessToken =
          'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJqdGkiOiIxMmVhYTY1Zi0yZjNmLTQ4YjItYmFhZC04YjkxZGZkYTY5YjAiLCJpZCI6NDY0OTA3LCJpc3MiOiJodHRwczovL2FwaS5jZXNpdW0uY29tIiwiYXVkIjoidW5kZWZpbmVkX2RlZmF1bHQiLCJpYXQiOjE3ODYwODk3NDF9.dVZ-V7cLzUvFtifYjtdSUhnsXWZtqBKWmHz2wv14I7U'

        // 官方示例 Viewer 参数：requestRenderMode 按需渲染、关闭 UI 组件
        viewer = new Cesium.Viewer(containerRef.current, {
          orderIndependentTranslucency: false,
          useDefaultRenderLoop: true,
          requestRenderMode: true,
          resolutionScale: window.devicePixelRatio,
          maximumRenderTimeChange: Infinity,
          animation: false,
          timeline: false,
          baseLayerPicker: false,
          geocoder: false,
          homeButton: false,
          infoBox: false,
          sceneModePicker: false,
          selectionIndicator: false,
          navigationHelpButton: false,
          // 室内扫描现场：关闭在线底图/地球，纯黑背景展示模型
          baseLayer: false
        })
        viewer.scene.globe.show = false
        viewer.scene.skyBox.show = false
        viewer.scene.debugShowFramesPerSecond = true
        viewer.scene.screenSpaceCameraController.enableCollisionDetection = false
        viewer.clock.shouldAnimate = false
        viewer.scene.screenSpaceCameraController.enableInertia = false
        // 画布交互（与「更多 → 帮助」说明一致；仅 orbit 模式）：
        // - Shift + 左键拖拽 = 旋转视角（绕模型目标旋转）
        // - Ctrl / Cmd + 左键拖拽 = 平移画面
        // - 无修饰键左键拖拽 = 默认无视角操作；涂抹等工具态可在此处理（未来可扩展）
        // - 滚轮 / 触控板双指 / 右键拖拽 = 缩放
        // 注意：LCC 定制版 Cesium 的 CameraEventType 不含 SHIFT_LEFT_DRAG（配置 undefined
        // 会触发 reactToInput 崩溃），故禁用 Cesium 默认旋转/平移，改用原生 Pointer 监听实现。
        //
        // 【禁止改回 mouse*】官方 Cesium 示例用 pointerdown，Three.js 才用 mousedown。
        // Cesium 输入系统通常在 pointerdown 上 preventDefault()，从而抑制后续
        // mousedown / mousemove / mouseup；若只监听 mouse*，handler 永远不会触发
        //（表现为涂抹无日志、拖拽无响应）。LCC-Web-SDK 亦写明：Cesium 需监听 canvas 的 pointerdown。
        const scc = viewer.scene.screenSpaceCameraController
        scc.rotateEventTypes = []
        scc.translateEventTypes = []
        scc.zoomEventTypes = [
          Cesium.CameraEventType.WHEEL,
          Cesium.CameraEventType.PINCH,
          Cesium.CameraEventType.RIGHT_DRAG
        ]

        // 自定义拖拽：Shift=旋转 / Ctrl·Cmd=平移（仅 orbit；无修饰键留给工具态）
        const dragState: {
          active: boolean
          lastX: number
          lastY: number
          kind: 'rotate' | 'pan' | null
        } = { active: false, lastX: 0, lastY: 0, kind: null }
        const rotateAroundTarget = (dh: number, dp: number): void => {
          const target = lccObj?.getTranslation?.()
          if (!target) return
          const camera = viewer.camera
          const offset = Cesium.Cartesian3.subtract(camera.position, target, new Cesium.Cartesian3())
          const up = Cesium.Ellipsoid.WGS84.geodeticSurfaceNormal(target, new Cesium.Cartesian3())
          const m1 = Cesium.Matrix3.fromRotationAxisAngle(up, dh)
          let newOffset = Cesium.Matrix3.multiplyByVector(m1, offset, new Cesium.Cartesian3())
          const right = Cesium.Cartesian3.normalize(
            Cesium.Cartesian3.cross(offset, up, new Cesium.Cartesian3()),
            new Cesium.Cartesian3()
          )
          if (Cesium.Cartesian3.magnitude(right) > 1e-6 && Math.abs(dp) > 1e-6) {
            const m2 = Cesium.Matrix3.fromRotationAxisAngle(right, dp)
            newOffset = Cesium.Matrix3.multiplyByVector(m2, newOffset, newOffset)
          }
          // 俯仰 clamp：偏移与 up 夹角限制在约 5°~175°，避免翻转到地下
          const norm = Cesium.Cartesian3.normalize(newOffset, new Cesium.Cartesian3())
          const ang = Math.acos(Math.max(-1, Math.min(1, Cesium.Cartesian3.dot(norm, up))))
          if (ang < 0.09 || ang > Math.PI - 0.09) {
            newOffset = Cesium.Matrix3.multiplyByVector(m1, offset, new Cesium.Cartesian3())
          }
          camera.position = Cesium.Cartesian3.add(target, newOffset, camera.position)
          camera.lookAt(target)
          viewer.scene.requestRender()
        }
        const panByScreen = (dx: number, dy: number): void => {
          const camera = viewer.camera
          const canvasEl = viewer.scene.canvas
          const target = lccObj?.getTranslation?.()
          let dist = 20
          if (target) dist = Cesium.Cartesian3.distance(camera.position, target)
          const h = canvasEl.clientHeight || 1
          const fov = (camera.frustum as any)?.fovy ?? Math.PI / 4
          const perPx = (2 * dist * Math.tan(fov / 2)) / h
          // 画面跟随拖拽：鼠标右移 → 相机左移；鼠标下移 → 相机上移
          camera.moveRight(-dx * perPx)
          camera.moveUp(dy * perPx)
          viewer.scene.requestRender()
        }
        /* 该注释不允许删除 — 涂抹标注暂时停用（pointer 涂抹 helpers） */
        // // 涂抹标注：无修饰键左键拖拽（选中标记后）。
        // // SDK 约束（见 LCC-Web-SDK.md + sdk 源码）：
        // // - raycast 只返回最近命中；近处漂浮 splat 会挡远处目标 → 用 pickSurfaceRobust
        // // - raycast({evt}) 强依赖 evt.x/y；连续笔刷用 getPickRay + raycastFromOrigin
        // // - 不用 intersectsRayExt（文档：当前仅 Three.js）
        // // - 标注可见性对齐测量点：disableDepthTestDistance Infinity
        // const paintingRef = { active: false }
        // let lastPaintLocal: { x: number; y: number; z: number } | null = null
        // let lastPaintScreen: { x: number; y: number } | null = null
        // let strokeHit = 0
        // let strokeMiss = 0
        // const paintPixelSize = (): number => Math.max(10, brushSizeRef.current * 100)

        // /** 表面拾取：稳健穿透近距浮点（与测量/坐标拾取共用 pickSurfaceRobust） */
        // const pickPaintHit = (
        // clientX: number,
        // clientY: number
        // ): { ecef: any; local: { x: number; y: number; z: number }; src: string } | null => {
        // if (!lccObj) return null
        // const modelMatrix = modelMatrixRef.current
        // if (!modelMatrix) return null
        // return pickSurfaceRobust(Cesium, viewer, lccObj, modelMatrix, clientX, clientY)
        // }

        // /** 落一章：世界网格去重（brushSize*0.25）；可见性对齐测量 */
        // const stampPaint = (
        // markerId: string,
        // ecef: any,
        // local: { x: number; y: number; z: number }
        // ): boolean => {
        // const grid = Math.max(brushSizeRef.current * 0.25, 0.02)
        // const qx = Math.round(local.x / grid)
        // const qy = Math.round(local.y / grid)
        // const qz = Math.round(local.z / grid)
        // const key = qx + ',' + qy + ',' + qz
        // let keys = paintKeysRef.current.get(markerId)
        // if (!keys) {
        // keys = new Set()
        // paintKeysRef.current.set(markerId, keys)
        // }
        // if (keys.has(key)) return false
        // keys.add(key)
        // let layer = paintLayersRef.current.get(markerId)
        // if (!layer) {
        // layer = viewer.scene.primitives.add(new Cesium.PointPrimitiveCollection())
        // paintLayersRef.current.set(markerId, layer)
        // }
        // const pixelSize = paintPixelSize()
        // const prim = layer.add({
        // position: ecef,
        // color: Cesium.Color.fromCssColorString('#22C55E').withAlpha(0.55),
        // pixelSize,
        // // 与测量点一致：否则 PointPrimitive 常被 LCC 高斯深度挡住，体感「涂了没反应」
        // disableDepthTestDistance: Number.POSITIVE_INFINITY
        // })
        // if (paintStrokeRef.current) {
        // paintStrokeRef.current.push({ pos: ecef, key, prim, pixelSize })
        // }
        // return true
        // }

        // /** 在屏幕点 (cx,cy) 拾取并落章；miss 返回 false（不中断 stroke） */
        // const paintAtScreen = (markerId: string, cx: number, cy: number): boolean => {
        // const picked = pickPaintHit(cx, cy)
        // if (!picked) {
        // strokeMiss++
        // return false
        // }
        // strokeHit++
        // stampPaint(markerId, picked.ecef, picked.local)
        // lastPaintLocal = picked.local
        // return true
        // }

        // const paintAt = (e: PointerEvent): void => {
        // const markerId = paintMarkerIdRef.current
        // if (!markerId || !lccObj) return
        // try {
        // const cx = e.clientX
        // const cy = e.clientY
        // const pixelSize = paintPixelSize()
        // // 屏幕像素间距：密铺重叠圆斑形成连续笔迹带
        // const screenSpacing = Math.max(2, pixelSize * 0.35)
        // if (!lastPaintScreen) {
        // paintAtScreen(markerId, cx, cy)
        // lastPaintScreen = { x: cx, y: cy }
        // viewer.scene.requestRender()
        // return
        // }
        // const sdx = cx - lastPaintScreen.x
        // const sdy = cy - lastPaintScreen.y
        // const sdist = Math.hypot(sdx, sdy)
        // if (sdist < screenSpacing) return
        // const steps = Math.max(1, Math.ceil(sdist / screenSpacing))
        // for (let i = 1; i <= steps; i++) {
        // const t = i / steps
        // // 中点 miss 跳过，继续后续采样（不中断 stroke）
        // paintAtScreen(markerId, lastPaintScreen.x + sdx * t, lastPaintScreen.y + sdy * t)
        // }
        // lastPaintScreen = { x: cx, y: cy }
        // viewer.scene.requestRender()
        // } catch (err) {
        // console.warn('[paint] paintAt 异常:', err)
        // }
        // }
        // // 涂抹模式下鼠标圆圈跟随
        // const updatePaintCircle = (e: PointerEvent): void => {
        // const el = paintCircleElRef.current
        // if (!el || !paintModeRef.current) return
        // const rect = containerRef.current?.getBoundingClientRect()
        // if (!rect) return
        // el.style.left = e.clientX - rect.left + 'px'
        // el.style.top = e.clientY - rect.top + 'px'
        // const d = Math.max(12, brushSizeRef.current * 80)
        // el.style.width = d + 'px'
        // el.style.height = d + 'px'
        // }
        const capturePointer = (e: PointerEvent): void => {
          try {
            viewer.scene.canvas.setPointerCapture(e.pointerId)
          } catch {
            /* ignore: 部分环境不支持 capture */
          }
        }
        const releasePointer = (e: PointerEvent): void => {
          try {
            if (viewer.scene.canvas.hasPointerCapture?.(e.pointerId)) {
              viewer.scene.canvas.releasePointerCapture(e.pointerId)
            }
          } catch {
            /* ignore */
          }
        }
        const onCanvasPointerDown = (e: PointerEvent): void => {
          if (modeRef.current !== 'orbit') return
          // 中键：平移（快捷，不依赖 Ctrl/Cmd）
          if (e.button === 1) {
            e.preventDefault()
            dragState.active = true
            dragState.lastX = e.clientX
            dragState.lastY = e.clientY
            dragState.kind = 'pan'
            capturePointer(e)
            return
          }
          if (e.button !== 0) return
          // Shift 优先：旋转视角
          if (e.shiftKey) {
            e.preventDefault()
            dragState.active = true
            dragState.lastX = e.clientX
            dragState.lastY = e.clientY
            dragState.kind = 'rotate'
            capturePointer(e)
            return
          }
          // Ctrl / Cmd：平移画面
          if (e.ctrlKey || e.metaKey) {
            e.preventDefault()
            dragState.active = true
            dragState.lastX = e.clientX
            dragState.lastY = e.clientY
            dragState.kind = 'pan'
            capturePointer(e)
            return
          }
          /* 该注释不允许删除 — 涂抹标注暂时停用（pointerdown 涂抹分支）
          if (paintMarkerIdRef.current) {
            e.preventDefault()
            paintingRef.active = true
            paintStrokeRef.current = []
            lastPaintLocal = null
            lastPaintScreen = null
            strokeHit = 0
            strokeMiss = 0
            capturePointer(e)
            paintAt(e)
          }
          */
        }
        const onWindowPointerMove = (e: PointerEvent): void => {
          /* 该注释不允许删除 — 涂抹标注暂时停用（pointermove 涂抹分支）
          if (paintModeRef.current) updatePaintCircle(e)
          if (paintingRef.active) {
            paintAt(e)
            return
          }
          */
          if (!dragState.active || !dragState.kind || modeRef.current !== 'orbit') return
          const dx = e.clientX - dragState.lastX
          const dy = e.clientY - dragState.lastY
          dragState.lastX = e.clientX
          dragState.lastY = e.clientY
          if (dragState.kind === 'rotate') {
            rotateAroundTarget(-dx * 0.008, -dy * 0.008)
          } else {
            panByScreen(dx, dy)
          }
        }
        const onWindowPointerUp = (e: PointerEvent): void => {
          /* 该注释不允许删除 — 涂抹标注暂时停用（pointerup 涂抹提交）
          if (paintingRef.active) {
            const markerId = paintMarkerIdRef.current
            const stroke = paintStrokeRef.current
            if (markerId && stroke && stroke.length) {
              let undoStack = paintUndoStackRef.current.get(markerId)
              if (!undoStack) {
                undoStack = []
                paintUndoStackRef.current.set(markerId, undoStack)
              }
              undoStack.push(stroke)
              paintRedoStackRef.current.delete(markerId)
            }
            if (strokeHit + strokeMiss > 0) {
              console.log('[paint] stroke done hit=' + strokeHit + ' miss=' + strokeMiss + ' stamps=' + (stroke?.length ?? 0))
            }
            paintStrokeRef.current = null
          }
          paintingRef.active = false
          lastPaintLocal = null
          lastPaintScreen = null
          */
          dragState.active = false
          dragState.kind = null
          releasePointer(e)
        }
        // 绑定 pointer*（勿改为 mouse*：Cesium preventDefault(pointerdown) 会抑制 mouse 事件）
        viewer.scene.canvas.addEventListener('pointerdown', onCanvasPointerDown)
        window.addEventListener('pointermove', onWindowPointerMove)
        window.addEventListener('pointerup', onWindowPointerUp)
        window.addEventListener('pointercancel', onWindowPointerUp)
        viewerInputCleanup = (): void => {
          viewer.scene.canvas.removeEventListener('pointerdown', onCanvasPointerDown)
          window.removeEventListener('pointermove', onWindowPointerMove)
          window.removeEventListener('pointerup', onWindowPointerUp)
          window.removeEventListener('pointercancel', onWindowPointerUp)
        }
        viewerRef.current = viewer

        // 顶部方向显示：跟随相机 heading 实时更新（0=北，顺时针）
        const updateCompass = (): void => {
          const el = compassElRef.current
          if (!el || !viewer) return
          const h = viewer.camera.heading ?? 0
          const deg = Math.round((((h % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2)) * (180 / Math.PI))
          const idx = Math.round(((deg + 360) % 360) / 45) % 8
          const label = ['北', '东北', '东', '东南', '南', '西南', '西', '西北'][idx]
          el.textContent = deg + '° ' + label
        }
        viewer.camera.changed.addEventListener(updateCompass)
        updateCompass()
        viewerCompassCleanup = updateCompass

        // 标记点点击拾取 / 空白处打点（Cesium 场景拾取 + LCC raycast）
        clickHandler = new Cesium.ScreenSpaceEventHandler(viewer.scene.canvas)
        clickHandler.setInputAction((movement: any) => {
          // 测量 / 坐标拾取激活时，点击交给工具栏处理
          if (measureModeRef.current !== 'none' || pickModeRef.current) return
          const picked = viewer.scene.pick(movement.position)
          if (picked?.id?.properties?.evidenceId) {
            const id = picked.id.properties.evidenceId.getValue()
            setActiveId(id)
            onMarkerClickRef.current?.(id)
            return
          }
          // 打点模式：空白处 raycast 落点
          if (!placeMarkerEnabledRef.current || !onPlaceMarkerRef.current) return
          const canvas = viewer.scene.canvas as HTMLCanvasElement
          const rect = canvas.getBoundingClientRect()
          const clientX = rect.left + movement.position.x
          const clientY = rect.top + movement.position.y
          const lccObj = lccObjRef.current
          const modelMatrix = modelMatrixRef.current
          if (!lccObj || !modelMatrix) return
          const hit = pickSurfaceRobust(Cesium, viewer, lccObj, modelMatrix, clientX, clientY)
          if (hit?.local) {
            const view = captureCameraViewPose(Cesium, viewer, modelMatrix)
            onPlaceMarkerRef.current({ pos: hit.local, view })
          }
        }, Cesium.ScreenSpaceEventType.LEFT_CLICK)

        // 模型地理锚点：默认上海坐标（演示），由场景 gps 覆盖
        const a = props.anchor ?? { lat: 30.9203, lng: 121.6308, altitude: 12 }
        const origin = Cesium.Cartesian3.fromDegrees(a.lng, a.lat, a.altitude ?? 0)
        const modelMatrix = Cesium.Transforms.eastNorthUpToFixedFrame(origin)
        modelMatrixRef.current = modelMatrix

        const { LCCRender } = await loadLccSdk()
        if (disposed) return
        lccRender = LCCRender

        // dataPath：相对 public 的 URL 规范化（兼容中文文件名）。
        // 注意：LCC SDK 基于 URL 解析（new URL + location.origin），生产环境若以 file://
        // 加载页面则 origin 为 "null" 无法构造数据地址，需 dev 服务或自定义协议提供 http(s)。
        const dataPath = new URL(props.src.replace(/^\//, ''), location.origin).href
        lccObj = LCCRender.load(
          {
            camera: viewer.camera,
            scene: viewer.scene,
            dataPath,
            renderLib: Cesium,
            canvas: viewer.scene.canvas,
            useEnv: false,
            modelMatrix,
            useIndexDB: true,
            appKey: null
          },
          (mesh: any) => {
            if (disposed) return
            console.log('Lcc object loaded: ', mesh)
            setReady(true)
            setProgress(null)
            lccObjRef.current = lccObj
            // 开启空地一体化 LOD（近处细节更精细）
            try {
              lccObj?.setLodAutoLevelUp?.(true)
            } catch (e) {
              /* ignore */
            }
            // AI 语义着色（setSemantic/setSemanticColor）：仅改变模型自带语义分类显示色，
            // 与涂抹标注无关。涂抹使用独立的 PointPrimitiveCollection，不依赖 semantic API。
            // 若 LCC 数据无 AI 语义标识则无效，不影响涂抹。
            try {
              lccObj?.setSemantic?.(true)
              lccObj?.setSemanticColor?.([
                [34, 197, 94],
                [255, 82, 82],
                [238, 177, 20]
              ])
            } catch (e) {
              /* ignore */
            }
            // 探测碰撞能力：优先 SDK 球体刚体（文档标注 threejs 可用，Cesium 实测后回退点云射线）
            try {
              if (lccObj?.hasCollision?.() === true) collisionRef.current = 'sphere'
              else collisionRef.current = 'raycast'
            } catch (e) {
              console.warn('hasCollision check failed, fallback to raycast', e)
              collisionRef.current = 'raycast'
            }
            // 模型初始化后默认定位到扫描初始点（poses[0]：扫描人起始位置与方向）
            const flyToOverview = (): void => {
              // 回退方案（轨迹加载失败）：俯瞰模型全貌
              try {
                const cartesian = lccObj?.getTranslation?.()
                if (cartesian) {
                  const normal = Cesium.Ellipsoid.WGS84.geodeticSurfaceNormal(
                    cartesian,
                    new Cesium.Cartesian3()
                  )
                  const up = Cesium.Cartesian3.multiplyByScalar(normal, 45, new Cesium.Cartesian3())
                  const destination = Cesium.Cartesian3.add(cartesian, up, new Cesium.Cartesian3())
                  viewer.camera.flyTo({
                    destination,
                    duration: 1.6,
                    orientation: {
                      heading: 0,
                      pitch: Cesium.Math.toRadians(-55),
                      roll: 0
                    }
                  })
                }
              } catch (e) {
                console.warn('flyTo overview failed', e)
              }
            }
            void ensureTrajectory().then((ok) => {
              if (disposed) return
              const data = trajDataRef.current
              if (!ok || !data || !data.points.length) {
                flyToOverview()
                return
              }
              const p0 = data.points[0]
              const R0 = data.poses[0].R
              const world = localToCartesian(Cesium, modelMatrix, p0.x, p0.y, p0.z)
              const orientation = poseOrientation(Cesium, modelMatrix, R0)
              viewer.camera.setView({ destination: world, orientation })
              viewer.scene.requestRender()
            })
            // 兼容旧逻辑：记录当前视角（初始点由 poses[0] 决定，此处仅作缓存）
            walkReqRef.current = window.setTimeout(() => {
              if (disposed || !viewer) return
              initialViewRef.current = {
                position: viewer.camera.position.clone(),
                direction: viewer.camera.direction.clone(),
                up: viewer.camera.up.clone()
              }
            }, 300)
          },
          (percent: number) => {
            if (disposed) return
            setProgress(Math.round(percent * 100))
          },
          () => {
            if (disposed) return
            setError('LCC 模型加载失败，请检查 public/lcc2-result 数据与 dev 服务')
          }
        )
      } catch (e) {
        if (!disposed) {
          console.error(e)
          setError(e instanceof Error ? e.message : 'LCC 场景初始化失败')
        }
      }
    }

    void init()

    return () => {
      disposed = true
      clickHandler?.destroy()
      try {
        viewerCompassCleanup && viewer?.camera?.changed?.removeEventListener?.(viewerCompassCleanup)
      } catch (e) {
        /* ignore */
      }
      try {
        viewerInputCleanup?.()
      } catch (e) {
        /* ignore */
      }
      /* 该注释不允许删除 — 涂抹标注暂时停用（unmount 清理涂层）
      try {
        paintLayersRef.current.forEach((layer) => viewer?.scene?.primitives?.remove(layer))
      } catch (e) {
        // ignore
      }
      paintLayersRef.current.clear()
      paintKeysRef.current.clear()
      */
      try {
        lccRender?.setSemantic?.(false)
      } catch (e) {
        /* ignore */
      }
      if (walkReqRef.current != null) window.clearTimeout(walkReqRef.current)
      if (walkAnimRef.current != null) cancelAnimationFrame(walkAnimRef.current)
      if (fpsAnimRef.current != null) cancelAnimationFrame(fpsAnimRef.current)
      document.exitPointerLock?.()
      // 先卸载 LCC 模型，再销毁 Cesium viewer（SDK 顶层为单例）
      try {
        lccRender?.dispose?.()
      } catch (e) {
        console.warn('LCC dispose failed', e)
      }
      try {
        viewer?.destroy()
      } catch (e) {
        console.warn('Cesium viewer destroy failed', e)
      }
      viewerRef.current = null
      cesiumRef.current = null
      modelMatrixRef.current = null
      markerEntitiesRef.current.clear()
      walkPathEntityRef.current = null
      walkActorModelRef.current = null
      walkAnimNameRef.current = null
      walkFloorZRef.current = null
      measureEntitiesRef.current = []
      lccObjRef.current = null
      collisionRef.current = null
      initialViewRef.current = null
      trajDataRef.current = null
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [props.src, props.anchor?.lat, props.anchor?.lng, props.anchor?.altitude])

  // -------------------------------------------------------------------------
  // 标记点：固定 32px 序号圆 Billboard（始终朝向屏幕，不随距离缩放）
  // -------------------------------------------------------------------------
  useEffect(() => {
    const viewer = viewerRef.current
    const Cesium = cesiumRef.current
    const modelMatrix = modelMatrixRef.current
    if (!viewer || !Cesium || !modelMatrix) return

    // 清理旧点位
    markerEntitiesRef.current.forEach((entity) => viewer.entities.remove(entity))
    markerEntitiesRef.current.clear()

    const list = props.markers ?? []
    const selectedId = props.selectedMarkerId ?? activeId
    list.forEach((m, index) => {
      // 位置已清除：不渲染，保留序号与列表项，供重新标注
      if (m.hasPosition === false) return
      const position = localToCartesian(Cesium, modelMatrix, m.position.x, m.position.y, m.position.z)
      const active = m.id === selectedId
      const entity = viewer.entities.add({
        position,
        billboard: {
          image: makeMarkerBadgeImage(index + 1, active),
          width: MARKER_BADGE_SIZE,
          height: MARKER_BADGE_SIZE,
          verticalOrigin: Cesium.VerticalOrigin.CENTER,
          horizontalOrigin: Cesium.HorizontalOrigin.CENTER,
          disableDepthTestDistance: Number.POSITIVE_INFINITY
        },
        properties: { evidenceId: m.id }
      })
      markerEntitiesRef.current.set(m.id, entity)
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [props.markers, ready])

  // -------------------------------------------------------------------------
  // 选中点位：更新序号圆样式 + 相机飞行定位
  // -------------------------------------------------------------------------
  useEffect(() => {
    const viewer = viewerRef.current
    const Cesium = cesiumRef.current
    const modelMatrix = modelMatrixRef.current
    if (!viewer || !Cesium || !modelMatrix) return

    const id = props.selectedMarkerId ?? activeId
    const list = props.markers ?? []
    list.forEach((m, index) => {
      const entity = markerEntitiesRef.current.get(m.id)
      if (!entity?.billboard) return
      const active = m.id === id
      entity.billboard.image = makeMarkerBadgeImage(index + 1, active)
    })

    const marker = list.find((m) => m.id === id)
    if (id && marker && marker.hasPosition !== false) {
      if (marker.viewPose) {
        restoreCameraViewPose(Cesium, viewer, modelMatrix, marker.viewPose)
      } else {
        flyCameraToLocalPoint(Cesium, viewer, modelMatrix, marker.position)
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [props.selectedMarkerId, activeId, ready])

  // -------------------------------------------------------------------------
  // 嫌疑人行走路径：折线 +（可选）Xbot 模拟人
  // 模拟人无视水平碰撞；脚底用向下剥离射线贴地面（取最低命中，不站在家具上）
  // -------------------------------------------------------------------------
  useEffect(() => {
    const viewer = viewerRef.current
    const Cesium = cesiumRef.current
    const modelMatrix = modelMatrixRef.current
    if (!viewer || !Cesium || !modelMatrix) return
    if (typeof viewer.isDestroyed === 'function' && viewer.isDestroyed()) return

    let cancelled = false

    const safeRemoveEntity = (entity: any): void => {
      if (!entity) return
      try {
        const v = viewerRef.current
        if (!v || (typeof v.isDestroyed === 'function' && v.isDestroyed())) return
        v.entities.remove(entity)
      } catch {
        /* viewer 已销毁 */
      }
    }

    const safeRemoveModel = (model: any): void => {
      if (!model) return
      try {
        const v = viewerRef.current
        if (v && !(typeof v.isDestroyed === 'function' && v.isDestroyed())) {
          v.scene.primitives.remove(model)
        }
        model.destroy?.()
      } catch {
        /* ignore */
      }
    }

    safeRemoveEntity(walkPathEntityRef.current)
    walkPathEntityRef.current = null
    safeRemoveModel(walkActorModelRef.current)
    walkActorModelRef.current = null
    walkAnimNameRef.current = null

    const path = props.walkPath ?? []
    if (path.length < 2) return

    const positions = path.map((n) =>
      localToCartesian(Cesium, modelMatrix, n.position.x, n.position.y, n.position.z)
    )
    try {
      walkPathEntityRef.current = viewer.entities.add({
        polyline: {
          positions,
          width: 4,
          material: Cesium.Color.fromCssColorString('#38BDF8'),
          clampToGround: false,
          disableDepthTestDistance: Number.POSITIVE_INFINITY
        }
      })
    } catch (e) {
      console.warn('LCC walk path polyline failed', e)
    }

    if (!props.walkCharacter) {
      return () => {
        safeRemoveEntity(walkPathEntityRef.current)
        walkPathEntityRef.current = null
      }
    }

    const lccObj = lccObjRef.current
    const { position: p0, heading: h0 } = interpolateWalkPath(path, walkProgress)
    const floorZ = snapFeetToFloorZ(Cesium, modelMatrix, lccObj, p0.x, p0.y, p0.z)
    walkFloorZRef.current = floorZ
    walkHeadingRef.current = h0
    const feet: Vec3 = { x: p0.x, y: p0.y, z: floorZ }
    const initMatrix = buildWalkActorMatrix(Cesium, modelMatrix, feet, h0)

    const attachModel = (model: any): void => {
      if (cancelled) {
        try {
          model.destroy?.()
        } catch {
          /* ignore */
        }
        return
      }
      const v = viewerRef.current
      if (!v || (typeof v.isDestroyed === 'function' && v.isDestroyed())) {
        try {
          model.destroy?.()
        } catch {
          /* ignore */
        }
        return
      }
      walkActorModelRef.current = model
      v.scene.primitives.add(model)
      const applyAnim = (): void => {
        const want: 'idle' | 'walk' = props.walkPlaying ? 'walk' : 'idle'
        setWalkActorAnimation(model, Cesium, want)
        walkAnimNameRef.current = want
      }
      if (model.readyPromise) {
        model.readyPromise.then(applyAnim).catch(() => undefined)
      } else if (model.ready) {
        applyAnim()
      } else {
        model.readyEvent?.addEventListener?.(applyAnim)
      }
    }

    ;(async () => {
      try {
        let model: any
        if (typeof Cesium.Model.fromGltfAsync === 'function') {
          model = await Cesium.Model.fromGltfAsync({
            url: xbotUrl,
            modelMatrix: initMatrix,
            scale: 1,
            maximumScale: 4
          })
        } else {
          model = Cesium.Model.fromGltf({
            url: xbotUrl,
            modelMatrix: initMatrix,
            scale: 1,
            maximumScale: 4
          })
          if (model.readyPromise) await model.readyPromise
        }
        attachModel(model)
      } catch (e) {
        console.warn('Xbot load failed', e)
      }
    })()

    return () => {
      cancelled = true
      safeRemoveEntity(walkPathEntityRef.current)
      walkPathEntityRef.current = null
      safeRemoveModel(walkActorModelRef.current)
      walkActorModelRef.current = null
      walkAnimNameRef.current = null
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [props.walkPath, props.walkCharacter, ready])

  // 更新 Xbot 位姿（贴地）+ idle/walk 动画
  useEffect(() => {
    const viewer = viewerRef.current
    const Cesium = cesiumRef.current
    const modelMatrix = modelMatrixRef.current
    const model = walkActorModelRef.current
    const path = props.walkPath ?? []
    if (!props.walkCharacter) return
    if (!viewer || !Cesium || !modelMatrix || !model || path.length < 1) return
    if (typeof viewer.isDestroyed === 'function' && viewer.isDestroyed()) return

    try {
      const { position, heading, moving } = interpolateWalkPath(path, walkProgress)
      if (moving) walkHeadingRef.current = heading
      const floorZ = snapFeetToFloorZ(
        Cesium,
        modelMatrix,
        lccObjRef.current,
        position.x,
        position.y,
        position.z
      )
      // 轻微平滑，减少贴地抖动
      const prev = walkFloorZRef.current
      const z = prev == null ? floorZ : prev * 0.35 + floorZ * 0.65
      walkFloorZRef.current = z
      const feet: Vec3 = { x: position.x, y: position.y, z }
      const nextMatrix = buildWalkActorMatrix(Cesium, modelMatrix, feet, walkHeadingRef.current)
      if (model.modelMatrix) {
        Cesium.Matrix4.clone(nextMatrix, model.modelMatrix)
      } else {
        model.modelMatrix = nextMatrix
      }

      const want: 'idle' | 'walk' = props.walkPlaying ? 'walk' : 'idle'
      if (walkAnimNameRef.current !== want && model.ready !== false) {
        setWalkActorAnimation(model, Cesium, want)
        walkAnimNameRef.current = want
      }
      viewer.scene.requestRender?.()
    } catch {
      /* viewer 已销毁 */
    }
  }, [walkProgress, props.walkPath, props.walkPlaying, props.walkCharacter, ready])

  // -------------------------------------------------------------------------
  // 碰撞检测（模型本地坐标空间）：
  // 优先 SDK 球体刚体 intersectsSphere（若 hasCollision 可用），否则点云射线回退。
  // -------------------------------------------------------------------------
  const checkCollision = (local: { x: number; y: number; z: number }, move: { x: number; y: number; z: number }): boolean => {
    const Cesium = cesiumRef.current
    const modelMatrix = modelMatrixRef.current
    const lccObj = lccObjRef.current
    if (!Cesium || !modelMatrix || !lccObj) return false
    try {
      // 只采用「眼位高度水平短射线」碰撞判定：
      // - 从身体中部高度（local.z + 1.2，约胸口）沿移动方向发射短射线，命中的才视为墙体
      // - 地面附近稀疏/低不透明度高斯点、低矮遮挡物（低于检测高度）不会命中 → 不影响行走
      // - 不使用 intersectsSphere：SDK 文档标注该球体刚体「当前仅支持 threejs」，Cesium 下
      //   会把身体周围所有点云都判为碰撞（含地面），导致「走不动」
      if (typeof lccObj.raycastFromOrigin !== 'function') return false
      const eyeLocal = new Cesium.Cartesian3(local.x, local.y, local.z + 1.2)
      const eye = Cesium.Matrix4.multiplyByPoint(modelMatrix, eyeLocal, new Cesium.Cartesian3())
      const dirLocal = new Cesium.Cartesian3(move.x, move.y, move.z)
      const len = Cesium.Cartesian3.magnitude(dirLocal) || 1
      const step = Math.min(len, 0.5)
      const dir = Cesium.Matrix4.multiplyByPointAsVector(
        modelMatrix,
        Cesium.Cartesian3.normalize(dirLocal, new Cesium.Cartesian3()),
        new Cesium.Cartesian3()
      )
      const ret = lccObj.raycastFromOrigin({
        origin: eye,
        direction: dir,
        maxDistance: step + 0.1,
        radius: FPS.rayRadius
      })
      return !!ret
    } catch (e) {
      console.warn('collision check failed', e)
    }
    return false
  }

  // -------------------------------------------------------------------------
  // 顶部工具栏：视角控制（Cesium 相机旋转 / 缩放 / 方位）
  // -------------------------------------------------------------------------
  const adjustView = (dh: number, dp: number): void => {
    const viewer = viewerRef.current
    const Cesium = cesiumRef.current
    if (!viewer || !Cesium) return
    const pitch = Math.max(-1.5, Math.min(1.5, (viewer.camera.pitch ?? 0) + dp))
    viewer.camera.setView({
      destination: viewer.camera.position.clone(),
      orientation: { heading: (viewer.camera.heading ?? 0) + dh, pitch, roll: 0 }
    })
    viewer.scene.requestRender()
  }

  const zoomBy = (factor: number): void => {
    const viewer = viewerRef.current
    const Cesium = cesiumRef.current
    const lccObj = lccObjRef.current
    if (!viewer || !Cesium || !lccObj) return
    const center = lccObj.getTranslation?.()
    if (!center) return
    const d = Cesium.Cartesian3.distance(viewer.camera.position, center) || 1
    viewer.camera.moveForward(d * (1 - 1 / factor))
    viewer.scene.requestRender()
  }

  const FACING_HEADING: Record<string, number> = { 北: 0, 东: Math.PI / 2, 南: Math.PI, 西: -Math.PI / 2 }

  const applyFacing = (dir: string): void => {
    const viewer = viewerRef.current
    const Cesium = cesiumRef.current
    if (!viewer || !Cesium) return
    viewer.camera.setView({
      destination: viewer.camera.position.clone(),
      orientation: { heading: FACING_HEADING[dir] ?? 0, pitch: viewer.camera.pitch ?? -0.3, roll: 0 }
    })
    setFacing(dir)
    viewer.scene.requestRender()
  }

  /** 点击拾取（坐标查看）：稳健表面拾取（穿透近距漂浮 splat） */
  const pickPoint = (evt: MouseEvent): void => {
    const Cesium = cesiumRef.current
    const viewer = viewerRef.current
    const modelMatrix = modelMatrixRef.current
    const lccObj = lccObjRef.current
    if (!Cesium || !viewer || !modelMatrix || !lccObj) return
    try {
      const picked = pickSurfaceRobust(Cesium, viewer, lccObj, modelMatrix, evt.clientX, evt.clientY)
      if (!picked) return
      setPickInfo({ position: { ...picked.local } })
      setPickMode(false)
    } catch (e) {
      console.warn('pick failed', e)
    }
  }

  /** 测量采点：稳健表面拾取，满点自动计算 */
  const pickMeasurePoint = (evt: MouseEvent): void => {
    const Cesium = cesiumRef.current
    const viewer = viewerRef.current
    const modelMatrix = modelMatrixRef.current
    const lccObj = lccObjRef.current
    const m = measureModeRef.current
    if (!Cesium || !viewer || !modelMatrix || !lccObj || m === 'none') return
    try {
      const picked = pickSurfaceRobust(Cesium, viewer, lccObj, modelMatrix, evt.clientX, evt.clientY)
      if (!picked) return
      const pt: Vec3 = { ...picked.local }
      const next = [...measurePointsRef.current, pt]
      const need = MEASURE_REQUIRED[m]
      if (need > 0 && next.length >= need) {
        // 定点模式：采满即完成
        setMeasureResult({ value: computeMeasure(m, next), points: next })
        measurePointsRef.current = []
        setMeasurePoints([])
        setMeasureMode('none')
        setOpenTool(null)
      } else {
        // 面积等多点模式：继续采点（双击结束见 dblclick）
        measurePointsRef.current = next
        setMeasurePoints(next)
        setMeasureResult(null)
      }
    } catch (e) {
      console.warn('measure pick failed', e)
    }
  }

  /** 清除测量 */
  const clearMeasure = (): void => {
    measurePointsRef.current = []
    setMeasurePoints([])
    setMeasureResult(null)
    setMeasureMode('none')
    setOpenTool(null)
  }

  /* 该注释不允许删除 — 涂抹标注暂时停用（undo/redo/clearPaint） */
  // /** 涂抹：撤销最近一次涂抹操作 */
  // const undoPaint = (): void => {
  // const markerId = paintMarkerIdRef.current
  // if (!markerId) return
  // const undoStack = paintUndoStackRef.current.get(markerId)
  // if (!undoStack?.length) return
  // const op = undoStack.pop()!
  // const layer = paintLayersRef.current.get(markerId)
  // const keys = paintKeysRef.current.get(markerId)
  // op.forEach(({ prim, key }) => {
  // layer?.remove(prim)
  // keys?.delete(key)
  // })
  // let redoStack = paintRedoStackRef.current.get(markerId)
  // if (!redoStack) {
  // redoStack = []
  // paintRedoStackRef.current.set(markerId, redoStack)
  // }
  // redoStack.push(op)
  // viewerRef.current?.scene?.requestRender?.()
  // }

  // /** 涂抹：还原（撤销的逆操作） */
  // const redoPaint = (): void => {
  // const markerId = paintMarkerIdRef.current
  // const Cesium = cesiumRef.current
  // const viewer = viewerRef.current
  // if (!markerId || !Cesium || !viewer) return
  // const redoStack = paintRedoStackRef.current.get(markerId)
  // if (!redoStack?.length) return
  // const op = redoStack.pop()!
  // let layer = paintLayersRef.current.get(markerId)
  // if (!layer) {
  // layer = viewer.scene.primitives.add(new Cesium.PointPrimitiveCollection())
  // paintLayersRef.current.set(markerId, layer)
  // }
  // let keys = paintKeysRef.current.get(markerId)
  // if (!keys) {
  // keys = new Set()
  // paintKeysRef.current.set(markerId, keys)
  // }
  // op.forEach((item) => {
  // const prim = layer.add({
  // position: item.pos,
  // color: Cesium.Color.fromCssColorString('#22C55E').withAlpha(0.55),
  // pixelSize: item.pixelSize,
  // disableDepthTestDistance: Number.POSITIVE_INFINITY
  // })
  // item.prim = prim
  // keys.add(item.key)
  // })
  // let undoStack = paintUndoStackRef.current.get(markerId)
  // if (!undoStack) {
  // undoStack = []
  // paintUndoStackRef.current.set(markerId, undoStack)
  // }
  // undoStack.push(op)
  // viewer.scene.requestRender()
  // }

  // /** 涂抹：清除指定标记（默认当前涂抹标记）的全部涂层 */
  // const clearPaint = (markerIdArg?: string): void => {
  // const markerId = markerIdArg ?? paintMarkerIdRef.current
  // const viewer = viewerRef.current
  // if (!markerId || !viewer) return
  // const layer = paintLayersRef.current.get(markerId)
  // if (layer) {
  // viewer.scene.primitives.remove(layer)
  // paintLayersRef.current.delete(markerId)
  // }
  // paintKeysRef.current.delete(markerId)
  // paintUndoStackRef.current.delete(markerId)
  // paintRedoStackRef.current.delete(markerId)
  // if (paintMarkerIdRef.current === markerId) {
  // paintStrokeRef.current = null
  // }
  // viewer.scene.requestRender()
  // }

  // -------------------------------------------------------------------------
  // 共享：加载扫描轨迹（info/poses.json → 抽样 → 预处理），供 walk / 初始点 / 漫游使用
  // -------------------------------------------------------------------------
  const ensureTrajectory = useCallback(async (): Promise<boolean> => {
    if (trajDataRef.current) return true
    try {
      const dataPath = new URL(props.src.replace(/^\//, ''), location.origin).href
      // 注意：必须用 './' 而非 '../' —— 相对 URL 解析时 '..' 会把路径回退到站点根目录
      const posesUrl = new URL('./info/poses.json', dataPath).href
      const res = await fetch(posesUrl)
      if (!res.ok) throw new Error(`HTTP ${res.status}`)
      const json = await res.json()
      const poses: TrajectoryPose[] = json.poses ?? []
      if (!poses.length) throw new Error('poses 为空')
      // poses.json 为 10fps 采集，相邻帧存在大量重复/静止位姿，直接使用会令
      // 相机长时间原地不动。先抽样（每 N 帧取 1 帧，保留首尾帧保证路径覆盖）
      const sampled = poses.filter((_, i) => i % TRAJECTORY_SAMPLE_STEP === 0 || i === poses.length - 1)
      console.log(`扫描轨迹: 原始 ${poses.length} 帧, 100抽1 后 ${sampled.length} 帧`)
      trajDataRef.current = preprocessTrajectory(sampled)
      console.log(`扫描轨迹已加载: ${sampled.length} 帧, 总长 ${trajDataRef.current.total.toFixed(1)}m`)
      return true
    } catch (e) {
      console.error('扫描轨迹加载失败', e)
      setError('扫描轨迹加载失败，请检查 info/poses.json')
      return false
    }
  }, [props.src])

  /** 由四元数 R 计算本地 heading/pitch（供漫游模式使用） */
  const quatToHeadingPitch = useCallback((R: [number, number, number, number]): { heading: number; pitch: number } => {
    const Cesium = cesiumRef.current
    if (!Cesium) return { heading: 0, pitch: -0.2 }
    const q = new Cesium.Quaternion(R[0], R[1], R[2], R[3])
    const rot = Cesium.Matrix3.fromQuaternion(q)
    const fwdLocal = Cesium.Matrix3.multiplyByVector(
      rot,
      new Cesium.Cartesian3(POSE_FORWARD_AXIS[0], POSE_FORWARD_AXIS[1], POSE_FORWARD_AXIS[2]),
      new Cesium.Cartesian3()
    )
    const len = Cesium.Cartesian3.magnitude(fwdLocal) || 1
    const heading = Math.atan2(fwdLocal.x / len, fwdLocal.y / len)
    const pitch = Math.max(-1.45, Math.min(1.45, Math.asin(-fwdLocal.z / len)))
    return { heading, pitch }
  }, [])

  // -------------------------------------------------------------------------
  // 扫描路径模拟：加载 <lccSrc 目录>/info/poses.json，相机按步行速度沿轨迹移动
  // -------------------------------------------------------------------------
  useEffect(() => {
    if (mode !== 'walk' || !ready) return
    const viewer = viewerRef.current
    const Cesium = cesiumRef.current
    const modelMatrix = modelMatrixRef.current
    if (!viewer || !Cesium || !modelMatrix) {
      setMode('orbit')
      return
    }

    // 禁用 Cesium 默认相机控制，避免冲突
    viewer.scene.screenSpaceCameraController.enableInputs = false
    let cancelled = false

    const frame = (now: number): void => {
      if (cancelled) return
      const data = trajDataRef.current
      if (!data) {
        walkAnimRef.current = requestAnimationFrame(frame)
        return
      }
      const dt = Math.min((now - walkLastTRef.current) / 1000, 0.1)
      walkLastTRef.current = now
      walkDistRef.current += WALK_SPEED * dt
      if (!WALK_LOOP && walkDistRef.current >= data.total) {
        // 模拟「走一遍」：到达终点后停在最后一帧，自动结束播放
        walkDistRef.current = data.total
        const { point } = sampleTrajectory(data, data.total)
        applyPose(point, data.poses[data.poses.length - 1].R)
        setMode('orbit')
        return
      }
      const { point, index } = sampleTrajectory(data, walkDistRef.current)
      applyPose(point, data.poses[index].R)
      walkAnimRef.current = requestAnimationFrame(frame)
    }

    /** 应用位姿：位置 + 四元数朝向（真实扫描视角） */
    const applyPose = (
      point: { x: number; y: number; z: number },
      R: [number, number, number, number]
    ): void => {
      const world = localToCartesian(Cesium, modelMatrix, point.x, point.y, point.z)
      const orientation = poseOrientation(Cesium, modelMatrix, R)
      viewer.camera.setView({ destination: world, orientation })
      viewer.scene.requestRender()
    }

    void ensureTrajectory().then((ok) => {
      if (!ok || cancelled) return
      walkDistRef.current = 0
      walkLastTRef.current = performance.now()
      walkAnimRef.current = requestAnimationFrame(frame)
    })

    return () => {
      cancelled = true
      if (walkAnimRef.current != null) cancelAnimationFrame(walkAnimRef.current)
      walkAnimRef.current = null
      viewer.scene.screenSpaceCameraController.enableInputs = true
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode, ready, props.src])

  // -------------------------------------------------------------------------
  // 漫游模式（fps 第一人称 / free 自由探索）：fps 碰撞不穿透、free 无碰撞飞行
  // -------------------------------------------------------------------------
  useEffect(() => {
    const isRoam = mode === 'fps' || mode === 'free'
    if (!isRoam || !ready) return
    const viewer = viewerRef.current
    const Cesium = cesiumRef.current
    const modelMatrix = modelMatrixRef.current
    const canvas = viewerRef.current?.scene?.canvas as HTMLCanvasElement | undefined
    if (!viewer || !Cesium || !modelMatrix || !canvas) {
      setMode('orbit')
      return
    }
    const isFree = mode === 'free'

    viewer.scene.screenSpaceCameraController.enableInputs = false

    // 初始化漫游状态：fps↔free 互切时保留，仅首次/从 orbit 进入时初始化
    if (!fpsStateRef.current) {
      const initFromCamera = (): void => {
        try {
          const inv = Cesium.Matrix4.inverse(modelMatrix, new Cesium.Matrix4())
          const local = Cesium.Matrix4.multiplyByPoint(inv, viewer.camera.position, new Cesium.Cartesian3())
          fpsStateRef.current = {
            pos: { x: local.x, y: local.y, z: local.z },
            heading: viewer.camera.heading ?? 0,
            pitch: Math.max(-1.45, Math.min(1.45, viewer.camera.pitch ?? -0.2))
          }
        } catch (e) {
          fpsStateRef.current = { pos: { x: -1.0, y: 0.2, z: TRAJ.eyeHeight }, heading: 0, pitch: -0.2 }
        }
      }
      if (!hasStartedWalkRef.current) {
        // 首次进入漫游：起点 = 扫描初始点（扫描人刚开始站的位置与方向）
        hasStartedWalkRef.current = true
        void ensureTrajectory().then((ok) => {
          if (!ok) return
          const data = trajDataRef.current
          if (!data || !data.points.length) return
          const p0 = data.points[0]
          const hp = quatToHeadingPitch(data.poses[0].R)
          fpsStateRef.current = {
            pos: { x: p0.x, y: p0.y, z: Math.max(p0.z, TRAJ.eyeHeight) },
            heading: hp.heading,
            pitch: hp.pitch
          }
        })
      } else {
        initFromCamera()
      }
    }
    fpsLastTRef.current = performance.now()
    fpsKeysRef.current.clear()

    const onKeyDown = (e: KeyboardEvent): void => {
      fpsKeysRef.current.add(e.code)
      // Esc 由浏览器自动退出 Pointer Lock
    }
    const onKeyUp = (e: KeyboardEvent): void => {
      fpsKeysRef.current.delete(e.code)
    }
    const onMouseMove = (e: MouseEvent): void => {
      const s = fpsStateRef.current
      if (!s) return
      s.heading += e.movementX * FPS.mouseSens
      s.pitch -= e.movementY * FPS.mouseSens
      s.pitch = Math.max(-1.45, Math.min(1.45, s.pitch))
    }
    const onPointerLockChange = (): void => {
      // 用户按 Esc 退出锁定时重新请求（保持第一人称体验）；离开页面时则退出模式
      if (!document.pointerLockElement && !document.hidden) {
        try {
          canvas.requestPointerLock()
        } catch (_) {
          /* ignore */
        }
      }
    }
    const onVisibility = (): void => {
      if (document.hidden) setMode('orbit')
    }

    window.addEventListener('keydown', onKeyDown)
    window.addEventListener('keyup', onKeyUp)
    window.addEventListener('mousemove', onMouseMove)
    document.addEventListener('pointerlockchange', onPointerLockChange)
    document.addEventListener('visibilitychange', onVisibility)

    // 请求鼠标锁定（失败不阻塞：键盘仍可移动）
    try {
      canvas.requestPointerLock()
    } catch (_) {
      /* ignore */
    }

    const frame = (now: number): void => {
      const s = fpsStateRef.current
      if (!s) {
        fpsAnimRef.current = requestAnimationFrame(frame)
        return
      }
      const dt = Math.min((now - fpsLastTRef.current) / 1000, 0.1)
      fpsLastTRef.current = now

      // fps<->free 切换过渡动画
      const tr = transitionRef.current
      if (tr) {
        const t = Math.min((now - tr.start) / tr.duration, 1)
        const e = 1 - Math.pow(1 - t, 3) // easeOutCubic
        if (tr.type === 'dip') {
          // 第一人称 -> 自由探索：高度小降一段 + 左右轻微晃镜
          s.pos.z = tr.from.z + (tr.to.z - tr.from.z) * e
          s.heading = tr.from.heading + tr.swing * Math.sin(t * Math.PI * 2) * (1 - t)
        } else {
          // 自由探索 -> 第一人称：落回地面（或最近扫描轨迹点）
          s.pos.x = tr.from.x + (tr.to.x - tr.from.x) * e
          s.pos.y = tr.from.y + (tr.to.y - tr.from.y) * e
          s.pos.z = tr.from.z + (tr.to.z - tr.from.z) * e
        }
        if (t >= 1) transitionRef.current = null
      }

      const keys = fpsKeysRef.current

      // WASD 位移（本地 ENU 平面；heading 0=+y 北，+pi/2=+x 东）
      let dx = 0
      let dy = 0
      let dz = 0
      if (keys.has('KeyW') || keys.has('ArrowUp')) {
        dx += Math.sin(s.heading)
        dy += Math.cos(s.heading)
      }
      if (keys.has('KeyS') || keys.has('ArrowDown')) {
        dx -= Math.sin(s.heading)
        dy -= Math.cos(s.heading)
      }
      if (keys.has('KeyD') || keys.has('ArrowRight')) {
        dx += Math.cos(s.heading)
        dy -= Math.sin(s.heading)
      }
      if (keys.has('KeyA') || keys.has('ArrowLeft')) {
        dx -= Math.cos(s.heading)
        dy += Math.sin(s.heading)
      }
      if (isFree) {
        // 自由探索：Space 上升 / Shift 下降（无重力、无碰撞）
        if (keys.has('Space')) dz += 1
        if (keys.has('ShiftLeft') || keys.has('ShiftRight')) dz -= 1
      }
      const hlen = Math.hypot(dx, dy)
      if (hlen > 1e-6) {
        const nx = dx / hlen
        const ny = dy / hlen
        if (isFree) {
          // 飞行：无视碰撞
          s.pos.x += nx * FREE_SPEED * dt
          s.pos.y += ny * FREE_SPEED * dt
        } else {
          // 第一人称：水平移动 + 智能碰撞（Shift 加速）。
          // 不能穿墙：眼位高度水平短射线命中墙体则不移动；地面低矮遮挡物不影响行走。
          const run = keys.has('ShiftLeft') || keys.has('ShiftRight')
          const step = FPS.speed * (run ? FPS.runFactor : 1) * dt
          const nextX = s.pos.x + nx * step
          const nextY = s.pos.y + ny * step
          if (!checkCollision({ x: nextX, y: nextY, z: s.pos.z }, { x: nx, y: ny, z: 0 })) {
            s.pos.x = nextX
            s.pos.y = nextY
          }
        }
      }
      if (isFree && Math.abs(dz) > 1e-6) {
        s.pos.z += dz * FREE_SPEED * dt
      }

      // 更新相机
      const world = localToCartesian(Cesium, modelMatrix, s.pos.x, s.pos.y, s.pos.z)
      viewer.camera.setView({
        destination: world,
        orientation: { heading: s.heading, pitch: s.pitch, roll: 0 }
      })
      viewer.scene.requestRender()
      fpsAnimRef.current = requestAnimationFrame(frame)
    }
    fpsAnimRef.current = requestAnimationFrame(frame)

    return () => {
      fpsKeysRef.current.clear()
      window.removeEventListener('keydown', onKeyDown)
      window.removeEventListener('keyup', onKeyUp)
      window.removeEventListener('mousemove', onMouseMove)
      document.removeEventListener('pointerlockchange', onPointerLockChange)
      document.removeEventListener('visibilitychange', onVisibility)
      // fps<->free 互切时保留 fpsStateRef 与 Pointer Lock；退出漫游由 changeMode 清理
      if (fpsAnimRef.current != null) cancelAnimationFrame(fpsAnimRef.current)
      fpsAnimRef.current = null
      viewer.scene.screenSpaceCameraController.enableInputs = true
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode, ready])

  // -------------------------------------------------------------------------
  // 测量/拾取：点击画布采点（仅 orbit 模式可用），渲染测量实体
  // -------------------------------------------------------------------------
  useEffect(() => {
    const canvas = viewerRef.current?.scene?.canvas
    if (!canvas) return
    const active = measureMode !== 'none' || pickMode
    if (!active || mode !== 'orbit') return
    const onClick = (evt: MouseEvent): void => {
      if (pickModeRef.current) pickPoint(evt)
      else pickMeasurePoint(evt)
    }
    const onDblClick = (evt: MouseEvent): void => {
      const m = measureModeRef.current
      if (m !== 'area') return
      const pts = measurePointsRef.current
      if (pts.length >= 3) {
        setMeasureResult({ value: computeMeasure('area', pts), points: pts })
        measurePointsRef.current = []
        setMeasurePoints([])
        setMeasureMode('none')
        setOpenTool(null)
      }
    }
    canvas.addEventListener('click', onClick)
    canvas.addEventListener('dblclick', onDblClick)
    return () => {
      canvas.removeEventListener('click', onClick)
      canvas.removeEventListener('dblclick', onDblClick)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [measureMode, pickMode, mode, ready])

  // 测量渲染：点 / 连线 / 结果标签（Cesium entity）
  useEffect(() => {
    const viewer = viewerRef.current
    const Cesium = cesiumRef.current
    const modelMatrix = modelMatrixRef.current
    if (!viewer || !Cesium || !modelMatrix) return
    measureEntitiesRef.current.forEach((e) => viewer.entities.remove(e))
    measureEntitiesRef.current = []
    const pts = [...measurePoints, ...(measureResult?.points ?? [])]
    if (!pts.length) return
    const positions = pts.map((p) => localToCartesian(Cesium, modelMatrix, p.x, p.y, p.z))
    pts.forEach((p, i) => {
      measureEntitiesRef.current.push(
        viewer.entities.add({
          position: positions[i],
          point: {
            pixelSize: 8,
            color: Cesium.Color.fromCssColorString('#34D399'),
            disableDepthTestDistance: Number.POSITIVE_INFINITY
          }
        })
      )
    })
    if (positions.length >= 2) {
      measureEntitiesRef.current.push(
        viewer.entities.add({
          polyline: {
            positions,
            width: 2,
            material: Cesium.Color.fromCssColorString('#34D399').withAlpha(0.9)
          }
        })
      )
    }
    if (measureResult) {
      const last = positions[positions.length - 1]
      measureEntitiesRef.current.push(
        viewer.entities.add({
          position: last,
          label: {
            text: measureResult.value,
            font: '12px sans-serif',
            fillColor: Cesium.Color.WHITE,
            style: Cesium.LabelStyle.FILL_AND_OUTLINE,
            outlineWidth: 3,
            outlineColor: Cesium.Color.BLACK.withAlpha(0.7),
            disableDepthTestDistance: Number.POSITIVE_INFINITY,
            pixelOffset: new Cesium.Cartesian2(0, -14)
          }
        })
      )
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [measurePoints, measureResult])

  // -------------------------------------------------------------------------
  // 辅助：向下找地面 / 最近扫描轨迹点（用于 free → fps 落回）
  // -------------------------------------------------------------------------
  const findGround = (local: { x: number; y: number; z: number }): { x: number; y: number; z: number } | null => {
    const Cesium = cesiumRef.current
    const modelMatrix = modelMatrixRef.current
    const lccObj = lccObjRef.current
    if (!Cesium || !modelMatrix || !lccObj) return null
    try {
      const dir = Cesium.Matrix4.multiplyByPointAsVector(
        modelMatrix,
        new Cesium.Cartesian3(0, 0, -1),
        new Cesium.Cartesian3()
      )
      const origin = Cesium.Matrix4.multiplyByPoint(
        modelMatrix,
        new Cesium.Cartesian3(local.x, local.y, local.z + 0.3),
        new Cesium.Cartesian3()
      )
      const hit = lccObj.raycastFromOrigin({ origin, direction: dir, maxDistance: 300, radius: 0.1 })
      if (!hit) return null
      const inv = Cesium.Matrix4.inverse(modelMatrix, new Cesium.Matrix4())
      const localHit = Cesium.Matrix4.multiplyByPoint(inv, hit, new Cesium.Cartesian3())
      return { x: localHit.x, y: localHit.y, z: localHit.z }
    } catch (e) {
      return null
    }
  }

  const nearestTrajPoint = (local: { x: number; y: number; z: number }): { x: number; y: number; z: number } => {
    const data = trajDataRef.current
    if (!data || !data.points.length) return { x: -1.0, y: 0.2, z: TRAJ.eyeHeight }
    let best = data.points[0]
    let bestD = Infinity
    for (const p of data.points) {
      const d = Math.hypot(p.x - local.x, p.y - local.y)
      if (d < bestD) {
        bestD = d
        best = p
      }
    }
    return { x: best.x, y: best.y, z: TRAJ.eyeHeight }
  }

  /** 统一模式切换：处理 fps<->free 过渡动画与漫游退出清理 */
  const changeMode = (m: LccMode): void => {
    const cur = modeRef.current
    if (m === cur) return
    const curRoam = cur === 'fps' || cur === 'free'
    const nextRoam = m === 'fps' || m === 'free'
    const s = fpsStateRef.current
    if (cur === 'fps' && m === 'free' && s) {
      // 第一人称 → 自由探索：高度小幅下降 + 左右轻微晃动
      transitionRef.current = {
        type: 'dip',
        start: performance.now(),
        duration: 700,
        from: { x: s.pos.x, y: s.pos.y, z: s.pos.z, heading: s.heading },
        to: { x: s.pos.x, y: s.pos.y, z: s.pos.z - 0.4 },
        swing: 0.15
      }
    } else if (cur === 'free' && m === 'fps' && s) {
      // 自由探索 → 第一人称：先落回地面；落不回（飞出路面）则落到最近扫描轨迹点
      const ground = findGround(s.pos)
      const to = ground
        ? { x: ground.x, y: ground.y, z: ground.z + TRAJ.eyeHeight }
        : nearestTrajPoint(s.pos)
      transitionRef.current = {
        type: 'land',
        start: performance.now(),
        duration: 500,
        from: { x: s.pos.x, y: s.pos.y, z: s.pos.z, heading: s.heading },
        to,
        swing: 0
      }
    }
    if (curRoam && !nextRoam) {
      // 退出漫游：清理状态与 Pointer Lock
      fpsStateRef.current = null
      transitionRef.current = null
      const canvas = viewerRef.current?.scene?.canvas
      if (canvas && document.pointerLockElement === canvas) document.exitPointerLock()
    }
    setMode(m)
  }

  /** 返回初始点：扫描人起始位置与方向（poses[0]） */
  const goInitial = (): void => {
    const viewer = viewerRef.current
    if (!viewer) return
    void ensureTrajectory().then((ok) => {
      if (!ok) return
      const data = trajDataRef.current
      if (!data || !data.points.length) return
      const p0 = data.points[0]
      const R0 = data.poses[0].R
      const cur = modeRef.current
      if (cur === 'fps' || cur === 'free') {
        // 漫游中：把漫游位置/朝向重置到初始点（保持当前模式）
        if (fpsStateRef.current) {
          const hp = quatToHeadingPitch(R0)
          fpsStateRef.current.pos = { x: p0.x, y: p0.y, z: Math.max(p0.z, TRAJ.eyeHeight) }
          fpsStateRef.current.heading = hp.heading
          fpsStateRef.current.pitch = hp.pitch
          transitionRef.current = null
        }
        return
      }
      if (cur === 'walk') changeMode('orbit')
      const Cesium = cesiumRef.current
      const modelMatrix = modelMatrixRef.current
      if (!Cesium || !modelMatrix) return
      const world = localToCartesian(Cesium, modelMatrix, p0.x, p0.y, p0.z)
      const orientation = poseOrientation(Cesium, modelMatrix, R0)
      viewer.camera.setView({ destination: world, orientation })
      viewer.scene.requestRender()
    })
  }

  /** 切换扫描路径播放 */
  const toggleWalk = (): void => {
    changeMode(modeRef.current === 'walk' ? 'orbit' : 'walk')
  }

  /** 切换第一人称漫游 */
  const toggleFps = (): void => {
    changeMode(modeRef.current === 'fps' ? 'orbit' : 'fps')
  }

  /** 切换自由探索（飞行） */
  const toggleFree = (): void => {
    changeMode(modeRef.current === 'free' ? 'orbit' : 'free')
  }

  // 暴露控制方法给父组件（Scene3dPage 底部栏）
  useImperativeHandle(
    props.ref,
    () => ({
      toggleWalk,
      toggleFps,
      toggleFree,
      goInitial
      /* 该注释不允许删除 — 涂抹标注暂时停用
      , clearPaint
      */
    }),
    // toggle/goInitial 内部均基于 refs 与稳定函数，句柄创建一次即可
    // eslint-disable-next-line react-hooks/exhaustive-deps
    []
  )

  // 模式变化通知父组件（用于底部按钮高亮）
  useEffect(() => {
    props.onModeChange?.(mode)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode])

  /* 该注释不允许删除 — 涂抹标注暂时停用（paintMode effect） */
  // // 涂抹模式：跟随 paintMarkerId，切换时控制光标（圆圈）与画布 cursor
  // useEffect(() => {
  // const pm = !!props.paintMarkerId
  // setPaintMode(pm)
  // const canvas = viewerRef.current?.scene?.canvas as HTMLCanvasElement | undefined
  // if (canvas) canvas.style.cursor = pm ? 'none' : ''
  // if (!pm) {
  // // 退出涂抹：恢复光标
  // const el = paintCircleElRef.current
  // if (el) el.style.opacity = '0'
  // } else {
  // const el = paintCircleElRef.current
  // if (el) el.style.opacity = '1'
  // }
  // // eslint-disable-next-line react-hooks/exhaustive-deps
  // }, [props.paintMarkerId])

  return (
    <div className={`${styles.root} ${props.className ?? ''}`} style={{ height: props.height ?? '100%' }}>
      <div ref={containerRef} style={{ position: 'absolute', inset: 0 }} />
      {(progress !== null || !ready) && !error && (
        <div className={styles.overlay}>
          <div className={styles.overlayCard}>
            {progress === null ? 'LCC 场景初始化中…' : `LCC 实景模型加载中… ${progress}%`}
          </div>
        </div>
      )}
      {error && (
        <div className={styles.overlay}>
          <div className={styles.overlayError}>{error}</div>
        </div>
      )}
      {mode === 'fps' && (
        <div className={styles.fpsHint}>
          WASD / 方向键 移动 · Shift 加速 · 鼠标转动视角 · Esc 解锁鼠标
        </div>
      )}
      {mode === 'free' && (
        <div className={styles.fpsHint}>
          飞行：WASD 水平 · Space 上升 · Shift 下降 · 鼠标转动视角 · Esc 解锁鼠标
        </div>
      )}
      {/* 顶部工具栏：视角控制 / 测量工具 / 场景设置（自 ThreeScene 移植，适配 Cesium） */}
      <div className={styles.topbar}>
        {/* 视角控制组 */}
        <div className={styles.toolGroup}>
          <button
            type="button"
            className={`${styles.iconBtn} ${openTool === 'view' ? styles.iconBtnActive : ''}`}
            title="视角控制"
            aria-expanded={openTool === 'view'}
            onClick={() => setOpenTool((t) => (t === 'view' ? null : 'view'))}
          >
            <CompassOutlined style={{ fontSize: 18 }} />
          </button>
          {openTool === 'view' && (
            <div className={styles.popPanel}>
              <div className={styles.popTitle}>视角控制</div>
              <div className={styles.modeRow}>
                <button type="button" className={styles.modeBtn} onClick={() => adjustView(-Math.PI / 6, 0)}>
                  ← 左偏
                </button>
                <button type="button" className={styles.modeBtn} onClick={() => adjustView(Math.PI / 6, 0)}>
                  右偏 →
                </button>
                <button type="button" className={styles.modeBtn} onClick={() => adjustView(0, -Math.PI / 12)}>
                  ↑ 仰
                </button>
                <button type="button" className={styles.modeBtn} onClick={() => adjustView(0, Math.PI / 12)}>
                  ↓ 俯
                </button>
              </div>
              <div className={styles.modeRow}>
                <button type="button" className={styles.modeBtn} onClick={() => zoomBy(1.3)}>
                  ＋ 拉近
                </button>
                <button type="button" className={styles.modeBtn} onClick={() => zoomBy(1 / 1.3)}>
                  － 拉远
                </button>
              </div>
              <div className={styles.modeRow}>
                {['北', '东', '南', '西'].map((d) => (
                  <button
                    key={d}
                    type="button"
                    className={`${styles.modeBtn} ${facing === d ? styles.modeBtnActive : ''}`}
                    onClick={() => applyFacing(d)}
                  >
                    {d}
                  </button>
                ))}
              </div>
              <div className={styles.modeRow}>
                <button
                  type="button"
                  className={`${styles.modeBtn} ${pickMode ? styles.modeBtnActive : ''}`}
                  onClick={() => {
                    setPickMode(true)
                    setOpenTool(null)
                  }}
                  disabled={pickMode}
                >
                  拾取坐标
                </button>
                <button
                  type="button"
                  className={styles.clearBtn}
                  style={{ width: 'auto', margin: 0 }}
                  onClick={() => {
                    setFacing('')
                    setPickInfo(null)
                    setPickMode(false)
                  }}
                >
                  重置
                </button>
              </div>
              {pickInfo && (
                <div className={styles.popHint} style={{ color: '#a7f3d0' }}>
                  拾取 @ ({pickInfo.position.x.toFixed(2)}, {pickInfo.position.y.toFixed(2)},{' '}
                  {pickInfo.position.z.toFixed(2)})
                </div>
              )}
              {pickMode && <div className={styles.popHint}>点击画布任意表面查看坐标</div>}
            </div>
          )}
        </div>

        {/* 测量组 */}
        <div className={styles.toolGroup}>
          <button
            type="button"
            className={`${styles.iconBtn} ${measureMode !== 'none' ? styles.iconBtnActive : ''}`}
            title="测量工具"
            aria-expanded={openTool === 'measure'}
            onClick={() => setOpenTool((t) => (t === 'measure' ? null : 'measure'))}
          >
            <ToolOutlined style={{ fontSize: 18 }} />
          </button>
          {openTool === 'measure' && (
            <div className={styles.popPanel}>
              <div className={styles.popTitle}>测量工具</div>
              <div className={styles.modeRow}>
                {(
                  [
                    ['distance', '距离'],
                    ['height', '高度'],
                    ['angle', '角度'],
                    ['area', '面积']
                  ] as const
                ).map(([m, label]) => (
                  <button
                    key={m}
                    type="button"
                    className={`${styles.modeBtn} ${measureMode === m ? styles.modeBtnActive : ''}`}
                    onClick={() => setMeasureMode(measureMode === m ? 'none' : m)}
                  >
                    {label}
                  </button>
                ))}
              </div>
              <div className={styles.popHint}>{MEASURE_HINTS[measureMode]}</div>
              <button type="button" className={styles.clearBtn} onClick={() => clearMeasure()}>
                清除测量
              </button>
            </div>
          )}
        </div>

        {/* 设置组 */}
        <div className={styles.toolGroup}>
          <button
            type="button"
            className={`${styles.iconBtn} ${openTool === 'settings' ? styles.iconBtnActive : ''}`}
            title="场景设置"
            aria-expanded={openTool === 'settings'}
            onClick={() => setOpenTool((t) => (t === 'settings' ? null : 'settings'))}
          >
            <ControlOutlined style={{ fontSize: 18 }} />
          </button>
          {openTool === 'settings' && (
            <div className={styles.popPanel}>
              <div className={styles.popTitle}>场景设置</div>
              <div className={styles.popHint}>LCC 实景扫描模型：墙体/屋顶/光影为场景自带，无需调节</div>
              <label className={styles.settingsRow}>
                <span>点云模式</span>
                <input
                  type="checkbox"
                  checked={pointsMode}
                  onChange={(e) => {
                    setPointsMode(e.target.checked)
                    lccObjRef.current?.togglePointsDisplayMode?.()
                  }}
                />
              </label>
              <div className={styles.settingsBlock}>
                <div className={styles.settingsRow}>
                  <span>点云颜色</span>
                  <span className={styles.settingsValue}>{pointsColor === 'default' ? '原色' : '高程色'}</span>
                </div>
                <input
                  className={styles.settingsSlider}
                  type="range"
                  min={0}
                  max={1}
                  step={1}
                  value={pointsColor === 'default' ? 0 : 1}
                  onChange={(e) => {
                    const v: 'default' | 'rainbow' = Number(e.target.value) === 0 ? 'default' : 'rainbow'
                    setPointsColor(v)
                    lccObjRef.current?.setPointsColor?.(v)
                  }}
                />
              </div>
              <label className={styles.settingsRow}>
                <span>环境数据</span>
                <input
                  type="checkbox"
                  checked={useEnv}
                  onChange={(e) => {
                    setUseEnv(e.target.checked)
                    lccObjRef.current?.useEnvironment?.(e.target.checked)
                  }}
                />
              </label>
              <label className={styles.settingsRow}>
                <span>球谐增强</span>
                <input
                  type="checkbox"
                  checked={useShcoef}
                  onChange={(e) => {
                    setUseShcoef(e.target.checked)
                    lccObjRef.current?.useShcoef?.(e.target.checked)
                  }}
                />
              </label>
            </div>
          )}
        </div>
      </div>

      {/* 测量结果 / 拾取 HUD */}
      <div className={styles.measureHud}>
        {measureResult && <span className={styles.measure}>测量：{measureResult.value}</span>}
        {measureMode !== 'none' && (
          <span className={styles.measureProgress}>
            {MEASURE_HINTS[measureMode]}：已采集 {measurePoints.length} 点
          </span>
        )}
        {pickMode && <span className={styles.measureProgress}>点击画布拾取坐标</span>}
      </div>

      {/* 该注释不允许删除 — 涂抹标注暂时停用（paintBar / paintCircle 原文保留如下）
      {paintMode && (
        <div className={styles.paintBar}>
          <span>按住左键涂抹（Shift 旋转 · Ctrl/⌘ 平移）</span>
          <input
            type="range"
            min={0.05}
            max={0.5}
            step={0.01}
            value={brushSize}
            onChange={(e) => setBrushSize(Number(e.target.value))}
            title="笔刷大小"
          />
          <span className={styles.paintBarValue}>{brushSize.toFixed(2)}m</span>
          <button type="button" className={styles.paintBtn} onClick={undoPaint} title="撤销最近一次涂抹">
            撤销
          </button>
          <button type="button" className={styles.paintBtn} onClick={redoPaint} title="还原撤销的涂抹">
            还原
          </button>
          <button type="button" className={styles.paintBtn} onClick={clearPaint} title="清除当前标记的全部标注">
            清除
          </button>
        </div>
      )}
      <div
        className={styles.paintCircle}
        ref={paintCircleElRef}
        style={{ opacity: paintMode ? 1 : 0 }}
      />
      */}

      {/* 顶部居中：实时方向角度 + 八方位描述 */}
      <div className={styles.compassHud} ref={compassElRef}>
        —
      </div>

      <div className={styles.legend}>
        <span className={styles.legendItem}>
          <span className={styles.legendDot} style={{ background: MARKER_COLOR }} /> 标记点
        </span>
        <span className={styles.legendItem}>
          <span className={styles.legendActive} style={{ background: MARKER_ACTIVE_COLOR }} /> 当前选中
        </span>
      </div>
    </div>
  )
}

export default LccScene
