import { create } from 'zustand'
import type { Vec3 } from '@/types'

export type CameraMode = 'orbit' | 'top' | 'fps' | 'ortho'
export type MeasureMode = 'none' | 'distance' | 'height' | 'angle' | 'area'

export interface MeasureResult {
  mode: MeasureMode
  value: string
  points: Vec3[]
}

export interface LinkLine {
  from: Vec3
  to: Vec3
}

export interface BallisticsParams {
  muzzle: Vec3
  impact: Vec3
}

/** 选中拾取结果：屏幕坐标 → 首个 mesh 的可读信息 */
export interface PickInfo {
  name: string
  material: string
  color: string
  map: boolean
  position: Vec3
}

/**
 * 编程式场景控制器：旋转 / 平移 / zoom / 聚焦 / 拾取。
 * 供页面调试浮层与内嵌 AI 共用；实现由 ThreeScene 内 SceneControllerBridge 注册。
 */
export interface ViewApi {
  /** 绕目标旋转视角（球坐标增量，弧度）；theta=方位角，phi=俯仰角 */
  rotate: (deltaTheta?: number, deltaPhi?: number) => void
  /** 平移相机目标（世界坐标增量） */
  pan: (dx?: number, dz?: number) => void
  /** 拉近/远，factor>1 拉近、<1 拉远 */
  zoom: (factor?: number) => void
  /** 飞向并聚焦某点（设置 OrbitControls target 并移动相机） */
  focus: (target: Vec3, distance?: number) => void
  /** 直接设置相机位置与朝向 */
  setView: (pos: Vec3, lookAt: Vec3) => void
  /** 读取当前视角（position/target/zoom） */
  getView: () => { position: Vec3; target: Vec3; zoom: number }
  /** 屏幕坐标(像素)拾取首个 mesh */
  select: (clientX: number, clientY: number) => PickInfo | null
}

interface SceneStore {
  cameraMode: CameraMode
  highlightIds: string[]
  wallsHidden: boolean
  /** 屋顶默认隐藏 */
  ceilingHidden: boolean
  furnitureHidden: boolean
  /** 是否渲染阴影 */
  shadowsEnabled: boolean
  scanEpoch: number
  measureMode: MeasureMode
  measurePoints: Vec3[]
  measureResult: MeasureResult | null
  flyTo: Vec3 | null
  focusMarkerId: string | null
  linkLines: LinkLine[]
  ballistics: BallisticsParams | null
  walkProgress: number
  /** 场景灯光强度 0–100，默认 70 */
  lightIntensity: number
  localAiLines: string[]
  /** 编程式场景控制器；由 ThreeScene 注册，供调试浮层/AI 调用 */
  viewApi: ViewApi | null
  setCameraMode: (m: CameraMode) => void
  setHighlightIds: (ids: string[]) => void
  setWallsHidden: (v: boolean) => void
  setCeilingHidden: (v: boolean) => void
  setFurnitureHidden: (v: boolean) => void
  setShadowsEnabled: (v: boolean) => void
  setScanEpoch: (n: number) => void
  setLightIntensity: (n: number) => void
  setMeasureMode: (m: MeasureMode) => void
  /** 仅切换模式标志，不清空点位与结果（测量完成后退出用） */
  exitMeasureMode: () => void
  addMeasurePoint: (p: Vec3) => void
  clearMeasure: () => void
  setMeasureResult: (r: MeasureResult | null) => void
  setFlyTo: (p: Vec3 | null) => void
  setFocusMarkerId: (id: string | null) => void
  setLinkLines: (lines: LinkLine[]) => void
  setBallistics: (b: BallisticsParams | null) => void
  setWalkProgress: (n: number) => void
  pushLocalAiLine: (line: string) => void
  clearLocalAiLines: () => void
  setViewApi: (api: ViewApi | null) => void
}

export const useSceneStore = create<SceneStore>((set, get) => ({
  cameraMode: 'orbit',
  highlightIds: [],
  wallsHidden: false,
  ceilingHidden: true,
  furnitureHidden: false,
  shadowsEnabled: true,
  scanEpoch: 0,
  measureMode: 'none',
  measurePoints: [],
  measureResult: null,
  flyTo: null,
  focusMarkerId: null,
  linkLines: [],
  ballistics: null,
  walkProgress: 0,
  lightIntensity: 70,
  localAiLines: [],
  viewApi: null,
  setCameraMode: (cameraMode) => set({ cameraMode }),
  setHighlightIds: (highlightIds) => set({ highlightIds }),
  setWallsHidden: (wallsHidden) => set({ wallsHidden }),
  setCeilingHidden: (ceilingHidden) => set({ ceilingHidden }),
  setFurnitureHidden: (furnitureHidden) => set({ furnitureHidden }),
  setShadowsEnabled: (shadowsEnabled) => set({ shadowsEnabled }),
  setScanEpoch: (scanEpoch) => set({ scanEpoch }),
  setLightIntensity: (lightIntensity) =>
    set({ lightIntensity: Math.min(100, Math.max(0, lightIntensity)) }),
  setMeasureMode: (measureMode) => set({ measureMode, measurePoints: [], measureResult: null }),
  exitMeasureMode: () => set({ measureMode: 'none' }),
  addMeasurePoint: (p) => set({ measurePoints: [...get().measurePoints, p] }),
  clearMeasure: () => set({ measureMode: 'none', measurePoints: [], measureResult: null }),
  setMeasureResult: (measureResult) => set({ measureResult }),
  setFlyTo: (flyTo) => set({ flyTo }),
  setFocusMarkerId: (focusMarkerId) => set({ focusMarkerId }),
  setLinkLines: (linkLines) => set({ linkLines }),
  setBallistics: (ballistics) => set({ ballistics }),
  setWalkProgress: (walkProgress) => set({ walkProgress }),
  pushLocalAiLine: (line) =>
    set({ localAiLines: [line, ...get().localAiLines].slice(0, 20) }),
  clearLocalAiLines: () => set({ localAiLines: [] }),
  setViewApi: (viewApi) => set({ viewApi })
}))
