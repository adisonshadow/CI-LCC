import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Canvas, useFrame, useLoader, useThree } from '@react-three/fiber'
import {
  Html,
  OrbitControls,
  Line,
  useAnimations,
  useGLTF,
  useTexture,
  Splat,
  useProgress
} from '@react-three/drei'
import { CompassOutlined, ControlOutlined, ToolOutlined } from '@ant-design/icons'
import * as THREE from 'three'
import { SkeletonUtils } from 'three-stdlib'
import { STLLoader } from 'three/examples/jsm/loaders/STLLoader.js'
import { OBJLoader } from 'three/examples/jsm/loaders/OBJLoader.js'
import { RectAreaLightUniformsLib } from 'three/examples/jsm/lights/RectAreaLightUniformsLib.js'
import { evidenceColors } from '@/app/theme'
import { LccScene, LccBottomBar, type LccMode, type LccSceneHandle } from '@/components/LccScene'
import { useSceneStore, type CameraMode, type MeasureMode, type PickInfo, type ViewApi } from '@/stores/sceneStore'
import type { Evidence, SceneModelType, Vec3, DeductionNode, MarkerViewPose } from '@/types'
import xbotUrl from '@/assets/models/Xbot.glb?url'
import chairUrl from '@/assets/models/SheenChair.glb?url'
import barnLampUrl from '@/assets/models/AnisotropyBarnLamp.glb?url'
import curtainsUrl from '@/assets/models/curtains/curtainsV4.stl?url'
import floorDiffuseUrl from '@/assets/textures/hardwood2_diffuse.jpg'
import wallpaperUrl from '@/assets/models/images.jpeg'
import curtainsColUrl from '@/assets/models/curtains/2K/FabricUpholsteryBrightAnglePattern001_COL_VAR1_2K.jpg'
import curtainsNrmUrl from '@/assets/models/curtains/2K/FabricUpholsteryBrightAnglePattern001_NRM_2K.jpg'
import curtainsAoUrl from '@/assets/models/curtains/2K/FabricUpholsteryBrightAnglePattern001_AO_2K.jpg'
import chairTowelObjUrl from '@/assets/models/kitchen/Chair_(with_towel)/Chair_with_towel.obj?url'
import woodColUrl from '@/assets/models/kitchen/Textures/Table/WoodQuarteredChiffon001_COL_3K.jpg'
import woodNrmUrl from '@/assets/models/kitchen/Textures/Table/WoodQuarteredChiffon001_NRM_3K.jpg'
import woodGlossUrl from '@/assets/models/kitchen/Textures/Table/WoodQuarteredChiffon001_GLOSS_3K.jpg'
import towelColUrl from '@/assets/models/kitchen/Textures/Chair_(with_towel)/tea_towel_texture_green.png'
import towelNrmUrl from '@/assets/models/kitchen/Textures/Chair_(with_towel)/Fabric19_nrm.jpg'
import towelRghUrl from '@/assets/models/kitchen/Textures/Chair_(with_towel)/Fabric19_rgh.jpg'
import styles from './ThreeScene.module.css'

const WALL_COLOR = '#e8eaed'
const CEILING_COLOR = '#f2f3f5'

/**
 * 测量工具：基于点击拾取的真实几何计算
 * @tonybfox/threejs-tools 仅支持距离且需引入 CSS2DRenderer，与现有 R3F+drei 渲染不一致，
 * 故四种测量统一自实现，复用 drei <Line> 渲染。
 */

/** 各模式所需点数；-1 表示多点（需手动结束） */
const REQUIRED_POINTS: Record<MeasureMode, number> = {
  none: 0,
  distance: 2,
  height: 2,
  angle: 3,
  area: -1
}

/** 距离测量：三维欧氏距离 */
function calcDistance(a: Vec3, b: Vec3): string {
  const d = Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z)
  return `${d.toFixed(2)} m`
}

/** 高度测量：两点 Y 轴高差（绝对值） */
function calcHeight(a: Vec3, b: Vec3): string {
  return `${Math.abs(a.y - b.y).toFixed(2)} m`
}

/** 角度测量：以第二点为顶点的夹角（度） */
function calcAngle(p0: Vec3, p1: Vec3, p2: Vec3): string {
  const v1 = new THREE.Vector3(p0.x - p1.x, p0.y - p1.y, p0.z - p1.z)
  const v2 = new THREE.Vector3(p2.x - p1.x, p2.y - p1.y, p2.z - p1.z)
  const dot = v1.dot(v2)
  const denom = v1.length() * v2.length()
  if (denom < 1e-9) return '0.0°'
  const ang = Math.acos(THREE.MathUtils.clamp(dot / denom, -1, 1))
  return `${((ang * 180) / Math.PI).toFixed(1)}°`
}

/** 面积测量：3D 三角分解（以首点为扇形中心，任意朝向准确） */
function calcArea(pts: Vec3[]): string {
  if (pts.length < 3) return '0.00 m²'
  const o = new THREE.Vector3(pts[0].x, pts[0].y, pts[0].z)
  let total = 0
  for (let i = 1; i < pts.length - 1; i++) {
    const a = new THREE.Vector3(pts[i].x, pts[i].y, pts[i].z).sub(o)
    const b = new THREE.Vector3(pts[i + 1].x, pts[i + 1].y, pts[i + 1].z).sub(o)
    total += a.cross(b).length() * 0.5
  }
  return `${total.toFixed(2)} m²`
}

/** 测量球/线不参与射线拾取：避免采后续点时命中自身，导致点位越踩越高 */
const NOOP_RAYCAST = (): void => {}

/** 测量面板各模式引导文案 */
function hintFor(mode: MeasureMode): string {
  switch (mode) {
    case 'distance':
      return '按住 Ctrl/⌘ 点击 2 个表面'
    case 'height':
      return '按住 Ctrl/⌘ 点击 2 个表面'
    case 'angle':
      return '按住 Ctrl/⌘ 点击 3 个表面'
    case 'area':
      return '按住 Ctrl/⌘ 点击加点，双击结束'
    default:
      return '选择测量类型'
  }
}

export interface ThreeSceneProps {
  markers?: Evidence[]
  height?: number | string
  showBlindZones?: boolean
  walkPath?: DeductionNode[]
  /** 路径播放中：驱动人体模型 walk 动画 */
  walkPlaying?: boolean
  /** LCC：显示 Xbot 模拟人（时空回溯） */
  walkCharacter?: boolean
  compact?: boolean
  onMarkerClick?: (id: string) => void
  className?: string
  /** 底层 3D 模型类型，默认 builtin-room */
  modelType?: SceneModelType
  /** splat-scan 模式下 .splat 文件的运行时 URL */
  modelSrc?: string
  /** lcc-scan 模式下当前选中的物证 id（外部联动，透传给 LccScene） */
  selectedMarkerId?: string | null
  /** lcc-scan 模式：LccScene 控制句柄（底部栏按钮调用） */
  lccRef?: React.Ref<LccSceneHandle>
  /** lcc-scan 模式：模式变化通知（底部栏按钮高亮） */
  onLccModeChange?: (mode: LccMode) => void
  /* 该注释不允许删除 — 涂抹标注暂时停用
  paintMarkerId?: string | null
  */
  /** lcc-scan 模式：点击空白处打点新建标记 */
  placeMarkerEnabled?: boolean
  /** lcc-scan 模式：打点成功回调（落点 + 视角） */
  onPlaceMarker?: (payload: {
    pos: { x: number; y: number; z: number }
    view: MarkerViewPose
  }) => void
}

/** 房间尺寸：宽12 深10 高3，中心约 (0, 1.5, 0) */
const ROOM = {
  halfW: 6,
  halfD: 5,
  height: 3,
  center: new THREE.Vector3(0, 1.5, 0)
} as const

type RoomFaceId = 'floor' | 'ceiling' | 'north' | 'south' | 'west' | 'east'

const ROOM_FACES: Array<{
  id: RoomFaceId
  /** 朝向室外的法线 */
  outward: THREE.Vector3
}> = [
  { id: 'floor', outward: new THREE.Vector3(0, -1, 0) },
  { id: 'ceiling', outward: new THREE.Vector3(0, 1, 0) },
  { id: 'north', outward: new THREE.Vector3(0, 0, -1) },
  { id: 'south', outward: new THREE.Vector3(0, 0, 1) },
  { id: 'west', outward: new THREE.Vector3(-1, 0, 0) },
  { id: 'east', outward: new THREE.Vector3(1, 0, 0) }
]

function Floor({ meshRef }: { meshRef: React.RefObject<THREE.Mesh | null> }): React.JSX.Element {
  const map = useTexture(floorDiffuseUrl)

  useEffect(() => {
    map.wrapS = THREE.RepeatWrapping
    map.wrapT = THREE.RepeatWrapping
    map.repeat.set(8, 6.6)
    map.anisotropy = 8
    map.colorSpace = THREE.SRGBColorSpace
    map.needsUpdate = true
  }, [map])

  return (
    <mesh ref={meshRef} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 0]} receiveShadow>
      <planeGeometry args={[ROOM.halfW * 2, ROOM.halfD * 2]} />
      <meshStandardMaterial map={map} roughness={0.9} metalness={0.02} side={THREE.DoubleSide} />
    </mesh>
  )
}

/**
 * 镜头运动时：隐藏位于相机一侧（离镜头最近）的墙/顶/地，便于看清室内
 * 思路参考建筑剖切观察：相机侧外表面不可见
 */
function Room({
  wallsHidden,
  ceilingHidden,
  furnitureHidden
}: {
  wallsHidden: boolean
  ceilingHidden: boolean
  furnitureHidden: boolean
}): React.JSX.Element {
  const { camera } = useThree()
  // 墙面壁纸贴图：平铺重复
  const wallTex = useTexture(wallpaperUrl)
  useEffect(() => {
    wallTex.wrapS = THREE.RepeatWrapping
    wallTex.wrapT = THREE.RepeatWrapping
    // 墙宽 12 × 高 3，按 1.5m 一块平铺 → 横 8 块、竖 2 块
    wallTex.repeat.set(8, 2)
    wallTex.anisotropy = 8
    wallTex.colorSpace = THREE.SRGBColorSpace
    wallTex.needsUpdate = true
  }, [wallTex])

  const floorRef = useRef<THREE.Mesh>(null)
  const ceilingRef = useRef<THREE.Mesh>(null)
  const northRef = useRef<THREE.Mesh>(null)
  const southRef = useRef<THREE.Mesh>(null)
  const westRef = useRef<THREE.Mesh>(null)
  const eastRef = useRef<THREE.Mesh>(null)

  // 南墙带门洞：用 ShapeGeometry（earcut 三角化）挖空矩形门
  // 注意：ExtrudeGeometry 在带 hole 时不生成端面（cap），整面会变透明；
  // 改用 ShapeGeometry 得到带洞的薄片墙面，再由材质 DoubleSide 渲染双面。
  // 形状坐标系：X=墙宽（0..halfW*2），Y=墙高（0..height）
  const southWallGeometry = useMemo(() => {
    const W = ROOM.halfW * 2
    const H = ROOM.height
    const shape = new THREE.Shape()
    shape.moveTo(0, 0)
    shape.lineTo(W, 0)
    shape.lineTo(W, H)
    shape.lineTo(0, H)
    shape.lineTo(0, 0)
    // 门洞：宽 1.2m，高 2.2m（比人物高），底部与地板齐平，水平居中
    const doorW = 1.2
    const doorH = 2.2
    const dx = (W - doorW) / 2
    const hole = new THREE.Path()
    hole.moveTo(dx, 0)
    hole.lineTo(dx + doorW, 0)
    hole.lineTo(dx + doorW, doorH)
    hole.lineTo(dx, doorH)
    hole.lineTo(dx, 0)
    shape.holes.push(hole)
    const geo = new THREE.ShapeGeometry(shape)
    // X 居中、Y 从 0 起（平铺在 XY 平面，朝 +Z）
    geo.translate(-W / 2, 0, 0)
    geo.computeVertexNormals()
    return geo
  }, [])
  const toCam = useRef(new THREE.Vector3())
  const faceRefs: Record<RoomFaceId, React.RefObject<THREE.Mesh | null>> = {
    floor: floorRef,
    ceiling: ceilingRef,
    north: northRef,
    south: southRef,
    west: westRef,
    east: eastRef
  }

  useFrame(() => {
    toCam.current.copy(camera.position).sub(ROOM.center)

    let bestScore = -Infinity
    for (const face of ROOM_FACES) {
      const score = toCam.current.dot(face.outward)
      if (score > bestScore) bestScore = score
    }

    for (const face of ROOM_FACES) {
      const mesh = faceRefs[face.id].current
      if (!mesh) continue

      const isWall =
        face.id === 'north' || face.id === 'south' || face.id === 'west' || face.id === 'east'
      if (wallsHidden && isWall) {
        mesh.visible = false
        continue
      }
      if (ceilingHidden && face.id === 'ceiling') {
        mesh.visible = false
        continue
      }

      const score = toCam.current.dot(face.outward)
      // 位于相机一侧，且接近「最近侧面」的表面隐藏（角落可同时藏两面）
      const onCameraSide = score > 0.2 && score >= bestScore * 0.62
      mesh.visible = !onCameraSide
    }
  })

  return (
    <group>
      <Floor meshRef={floorRef} />
      <mesh ref={ceilingRef} position={[0, ROOM.height, 0]} receiveShadow>
        <boxGeometry args={[ROOM.halfW * 2, 0.12, ROOM.halfD * 2]} />
        <meshStandardMaterial color={CEILING_COLOR} roughness={0.92} metalness={0.02} side={THREE.DoubleSide} />
      </mesh>
      <mesh ref={northRef} position={[0, ROOM.height / 2, -ROOM.halfD]} castShadow receiveShadow>
        <boxGeometry args={[ROOM.halfW * 2, ROOM.height, 0.15]} />
        <meshStandardMaterial map={wallTex} color={WALL_COLOR} roughness={0.88} metalness={0.02} side={THREE.DoubleSide} />
      </mesh>
      <mesh
        ref={southRef}
        geometry={southWallGeometry}
        position={[0, 0, ROOM.halfD]}
        castShadow
        receiveShadow
      >
        <meshStandardMaterial map={wallTex} color={WALL_COLOR} roughness={0.88} metalness={0.02} side={THREE.DoubleSide} />
      </mesh>
      <mesh ref={westRef} position={[-ROOM.halfW, ROOM.height / 2, 0]} castShadow receiveShadow>
        <boxGeometry args={[0.15, ROOM.height, ROOM.halfD * 2]} />
        <meshStandardMaterial map={wallTex} color={WALL_COLOR} roughness={0.88} metalness={0.02} side={THREE.DoubleSide} />
      </mesh>
      <mesh ref={eastRef} position={[ROOM.halfW, ROOM.height / 2, 0]} castShadow receiveShadow>
        <boxGeometry args={[0.15, ROOM.height, ROOM.halfD * 2]} />
        <meshStandardMaterial map={wallTex} color={WALL_COLOR} roughness={0.88} metalness={0.02} side={THREE.DoubleSide} />
      </mesh>
      <SheenChair />
      <BarnLamp />
      <Curtains />
      <Window />
      {!furnitureHidden && (
        <>
          {/* 椅子（带茶巾）：移到东南角靠近门口一侧 */}
          <group position={[1.5, 0, 1.5]} rotation={[0, -Math.PI / 6, 0]}>
            <ChairWithTowel />
          </group>
        </>
      )}
    </group>
  )
}

/** 靠北墙放置的 SheenChair */
function SheenChair(): React.JSX.Element {
  const { scene } = useGLTF(chairUrl)
  const clone = useMemo(() => SkeletonUtils.clone(scene), [scene])

  useEffect(() => {
    clone.traverse((obj) => {
      const mesh = obj as THREE.Mesh
      if (mesh.isMesh) {
        mesh.castShadow = true
        mesh.receiveShadow = true
      }
    })
  }, [clone])

  return (
    <group position={[-3.6, 0, -2.95]} rotation={[0, 0.7, 0]} scale={2}>
      <primitive object={clone} />
    </group>
  )
}

useGLTF.preload(chairUrl)

/** 挂在北墙的谷仓灯 */
function BarnLamp(): React.JSX.Element {
  const { scene } = useGLTF(barnLampUrl)
  const clone = useMemo(() => SkeletonUtils.clone(scene), [scene])

  useEffect(() => {
    clone.traverse((obj) => {
      const mesh = obj as THREE.Mesh
      if (mesh.isMesh) {
        mesh.castShadow = true
        mesh.receiveShadow = true
      }
    })
  }, [clone])

  return (
    <group position={[2.2, 2.15, -4.9]} rotation={[0, 0, 0]} scale={1.4}>
      <primitive object={clone} />
      <pointLight position={[0, -0.15, 0.35]} intensity={1.8} color="#ffd9a0" distance={8} castShadow />
    </group>
  )
}

useGLTF.preload(barnLampUrl)

/**
 * 挂在墙面的窗帘：STL 几何 + 织物 PBR 贴图（COL/NRM/AO，2K）
 * - 该 STL 的薄轴为 Y（厚约 0.13），大面在 XZ 平面（宽 2.9 × 高 2.1），
 *   默认是「平铺」姿态。需绕 X 轴转 −90°，把 Z 方向转为世界 Y（竖直悬挂）。
 * - STL 不含 UV：按局部 XZ 平面投影生成 UV（贴图贴合展开后的大面）。
 * - 材质为 meshStandardMaterial：map=颜色，normalMap=法线细节，aoMap=环境光遮蔽。
 */
function Curtains(): React.JSX.Element {
  const raw = useLoader(STLLoader, curtainsUrl)

  const geometry = useMemo(() => {
    const g = raw.clone()
    // STL 无 UV：按局部 XZ 平面投影生成（该 STL 大面在 XZ 平面）
    const pos = g.attributes.position
    const uv = new Float32Array(pos.count * 2)
    g.computeBoundingBox()
    const bb = g.boundingBox!
    const sx = Math.max(1e-6, bb.max.x - bb.min.x)
    const sz = Math.max(1e-6, bb.max.z - bb.min.z)
    for (let i = 0; i < pos.count; i++) {
      uv[i * 2] = (pos.getX(i) - bb.min.x) / sx
      uv[i * 2 + 1] = (pos.getZ(i) - bb.min.z) / sz
    }
    g.setAttribute('uv', new THREE.BufferAttribute(uv, 2))
    g.computeVertexNormals()
    return g
  }, [raw])

  const [col, nrm, ao] = useTexture([curtainsColUrl, curtainsNrmUrl, curtainsAoUrl])
  useEffect(() => {
    ;[col, nrm, ao].forEach((t) => {
      t.wrapS = THREE.RepeatWrapping
      t.wrapT = THREE.RepeatWrapping
      t.anisotropy = 8
      t.colorSpace = t === col ? THREE.SRGBColorSpace : THREE.NoColorSpace
      t.needsUpdate = true
    })
  }, [col, nrm, ao])

  return (
    <mesh
      geometry={geometry}
      position={[0, 1.5, -4.85]}
      rotation={[-Math.PI / 2, 0, 0]}
      castShadow
      receiveShadow
    >
      <meshStandardMaterial
        map={col}
        normalMap={nrm}
        aoMap={ao}
        roughness={0.85}
        metalness={0.0}
        side={THREE.DoubleSide}
      />
    </mesh>
  )
}

/**
 * 窗帘背后的窗户：白底自发光矩形，挂在北墙与窗帘之间。
 * - 尺寸略小于窗帘（窗帘约 2.9×2.1，窗取 2.4×1.6），居中略偏上
 * - emissive + emissiveIntensity 让其发白光；另挂一盏面光增强亮度和漫射
 */
function Window(): React.JSX.Element {
  return (
    <group position={[0, 1.6, -4.9]}>
      <mesh receiveShadow>
        <planeGeometry args={[2.4, 1.6]} />
        <meshStandardMaterial
          color="#ffffff"
          emissive="#ffffff"
          emissiveIntensity={1.4}
          roughness={0.6}
          metalness={0.0}
          side={THREE.DoubleSide}
        />
      </mesh>
      {/* 窗户向室内方向补光，模拟自然光透入 */}
      <rectAreaLight
        position={[0, 0, 0.2]}
        width={2.4}
        height={1.6}
        intensity={3}
        color="#ffffff"
      />
    </group>
  )
}

/**
 * 椅子（带茶巾）：Chair_with_towel.obj。
 * - 贴图：Material.001（木椅身）→ Wood COL/NRM/GLOSS；Tea_towel.001（茶巾）→ green 漫反射 + Fabric nrm/rgh。
 * - 轴向（实测）：Y=高度、X/Z=座面宽深。按目标世界尺寸等比缩放、底面贴地。
 */
/**
 * 椅子（带茶巾）：Chair_with_towel.obj。
 * - mtl 引用绝对路径无法解析，按材质名贴本地贴图：
 *   Material.001（木椅身）→ Wood COL/NRM/GLOSS；Tea_towel.001（茶巾）→ green 漫反射 + Fabric nrm/rgh。
 * - 轴向（实测）：Y=高度、X/Z=座面宽深。按目标世界尺寸等比缩放、底面贴地。
 */
const CHAIR_MATERIALS: Record<string, { kd: [number, number, number] }> = {
  'Material.001': { kd: [0.8, 0.8, 0.8] },
  'Tea_towel.001': { kd: [0.8, 0.8, 0.8] }
}

function ChairWithTowel(): React.JSX.Element {
  const obj = useLoader(OBJLoader, chairTowelObjUrl)
  const [woodCol, woodNrm, woodGloss, towelCol, towelNrm, towelRgh] = useTexture([
    woodColUrl,
    woodNrmUrl,
    woodGlossUrl,
    towelColUrl,
    towelNrmUrl,
    towelRghUrl
  ])

  const group = useMemo(() => {
    const clone = obj.clone(true)
    const setupTex = (t: THREE.Texture, srgb = false): void => {
      t.wrapS = THREE.RepeatWrapping
      t.wrapT = THREE.RepeatWrapping
      t.anisotropy = 8
      t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace
      t.needsUpdate = true
    }
    setupTex(woodCol, true)
    setupTex(woodNrm)
    setupTex(woodGloss)
    setupTex(towelCol, true)
    setupTex(towelNrm)
    setupTex(towelRgh)

    const buildMaterial = (name: string): THREE.MeshStandardMaterial => {
      const spec = CHAIR_MATERIALS[name] ?? CHAIR_MATERIALS['Material.001']
      const m = new THREE.MeshStandardMaterial({
        color: new THREE.Color(spec.kd[0], spec.kd[1], spec.kd[2]),
        metalness: 0,
        roughness: 0.6,
        side: THREE.DoubleSide
      })
      switch (name) {
        case 'Material.001':
          m.map = woodCol
          m.normalMap = woodNrm
          m.roughnessMap = woodGloss
          break
        case 'Tea_towel.001':
          m.map = towelCol
          m.normalMap = towelNrm
          m.roughnessMap = towelRgh
          break
      }
      return m
    }

    clone.traverse((child) => {
      const mesh = child as THREE.Mesh
      if (!mesh.isMesh) return
      mesh.castShadow = true
      mesh.receiveShadow = true
      const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material]
      mesh.material = mats.map((m) => {
        const name = (m && (m as THREE.Material & { name?: string }).name) || ''
        return buildMaterial(name)
      })
    })

    // 等比缩放：座面约 1.1×1.1，高 1.9（放大 2 倍）
    const bbox = new THREE.Box3().setFromObject(clone)
    const size = bbox.getSize(new THREE.Vector3())
    const target = { x: 1.1, y: 1.9, z: 1.1 }
    const scale = Math.min(target.x / size.x, target.y / size.y, target.z / size.z)
    clone.scale.setScalar(scale)
    clone.updateMatrixWorld(true)
    const bbox2 = new THREE.Box3().setFromObject(clone)
    const size2 = bbox2.getSize(new THREE.Vector3())
    clone.position.x -= bbox2.min.x + size2.x / 2
    clone.position.z -= bbox2.min.z + size2.z / 2
    clone.position.y -= bbox2.min.y
    return clone
  }, [obj, woodCol, woodNrm, woodGloss, towelCol, towelNrm, towelRgh])

  return <primitive object={group} />
}

function Marker({
  evidence,
  highlighted,
  onClick
}: {
  evidence: Evidence
  highlighted: boolean
  onClick?: (id: string) => void
}): React.JSX.Element {
  const color = evidenceColors[evidence.type] ?? '#3B82F6'
  const [hover, setHover] = useState(false)
  return (
    <group position={[evidence.position.x, evidence.position.y, evidence.position.z]}>
      <mesh
        onClick={(e) => {
          e.stopPropagation()
          onClick?.(evidence.id)
        }}
        onPointerOver={() => setHover(true)}
        onPointerOut={() => setHover(false)}
      >
        <sphereGeometry args={[highlighted ? 0.22 : 0.14, 16, 16]} />
        <meshStandardMaterial
          color={color}
          emissive={color}
          emissiveIntensity={highlighted || hover ? 0.9 : 0.35}
        />
      </mesh>
      <Html distanceFactor={8} position={[0, 0.45, 0]} center>
        <div className={styles.markerLabel} style={{ borderColor: color }}>
          {evidence.name}
        </div>
      </Html>
    </group>
  )
}

function FlyController({ target }: { target: Vec3 | null }): null {
  const { camera } = useThree()
  useEffect(() => {
    if (!target) return
    camera.position.set(target.x + 2, target.y + 2.5, target.z + 3)
    camera.lookAt(target.x, target.y, target.z)
  }, [target, camera])
  return null
}

function CameraModeController({ mode }: { mode: CameraMode }): React.JSX.Element | null {
  const { camera, gl } = useThree()
  const keys = useRef<Record<string, boolean>>({})
  const euler = useRef(new THREE.Euler(0, 0, 0, 'YXZ'))

  useEffect(() => {
    if (mode === 'top') {
      camera.position.set(0, 14, 0.01)
      camera.lookAt(0, 0, 0)
    } else if (mode === 'ortho') {
      camera.position.set(0, 12, 0)
      camera.lookAt(0, 0, 0)
    } else if (mode === 'orbit') {
      camera.position.set(6, 5, 8)
      camera.lookAt(0, 0, 0)
    } else if (mode === 'fps') {
      camera.position.set(0, 1.6, 4)
      camera.lookAt(0, 1.6, 0)
    }
  }, [mode, camera])

  useEffect(() => {
    if (mode !== 'fps') return
    const onKey = (e: KeyboardEvent, down: boolean): void => {
      keys.current[e.code] = down
    }
    const kd = (e: KeyboardEvent): void => onKey(e, true)
    const ku = (e: KeyboardEvent): void => onKey(e, false)
    const onClick = (): void => {
      gl.domElement.requestPointerLock()
    }
    const onMove = (e: MouseEvent): void => {
      if (document.pointerLockElement !== gl.domElement) return
      euler.current.setFromQuaternion(camera.quaternion)
      euler.current.y -= e.movementX * 0.002
      euler.current.x -= e.movementY * 0.002
      euler.current.x = Math.max(-Math.PI / 2.2, Math.min(Math.PI / 2.2, euler.current.x))
      camera.quaternion.setFromEuler(euler.current)
    }
    window.addEventListener('keydown', kd)
    window.addEventListener('keyup', ku)
    gl.domElement.addEventListener('click', onClick)
    document.addEventListener('mousemove', onMove)
    return () => {
      window.removeEventListener('keydown', kd)
      window.removeEventListener('keyup', ku)
      gl.domElement.removeEventListener('click', onClick)
      document.removeEventListener('mousemove', onMove)
      document.exitPointerLock()
    }
  }, [mode, camera, gl])

  useFrame((_, dt) => {
    if (mode !== 'fps') return
    const speed = 4 * dt
    const forward = new THREE.Vector3()
    camera.getWorldDirection(forward)
    forward.y = 0
    forward.normalize()
    const right = new THREE.Vector3().crossVectors(forward, new THREE.Vector3(0, 1, 0)).negate()
    if (keys.current['KeyW']) camera.position.addScaledVector(forward, speed)
    if (keys.current['KeyS']) camera.position.addScaledVector(forward, -speed)
    if (keys.current['KeyA']) camera.position.addScaledVector(right, -speed)
    if (keys.current['KeyD']) camera.position.addScaledVector(right, speed)
    camera.position.y = 1.6
    camera.position.x = THREE.MathUtils.clamp(camera.position.x, -5.5, 5.5)
    camera.position.z = THREE.MathUtils.clamp(camera.position.z, -4.5, 4.5)
  })

  if (mode === 'fps') return null
  return <OrbitControls makeDefault enableDamping dampingFactor={0.08} maxPolarAngle={Math.PI / 2.05} />
}

function interpolatePath(
  path: DeductionNode[],
  progress: number
): { position: THREE.Vector3; facing: number; moving: boolean } {
  const t = Math.min(0.999, Math.max(0, progress))
  const seg = t * (path.length - 1)
  const i = Math.floor(seg)
  const f = seg - i
  const a = path[i]
  const b = path[Math.min(i + 1, path.length - 1)]
  const dx = b.position.x - a.position.x
  const dz = b.position.z - a.position.z
  const moving = Math.abs(dx) + Math.abs(dz) > 1e-4
  return {
    position: new THREE.Vector3(a.position.x + dx * f, 0, a.position.z + dz * f),
    facing: moving ? Math.atan2(dx, dz) : 0,
    moving
  }
}

/**
 * Mixamo Xbot 骨骼模型：沿 walkPath 移动；播放时 walk，静止时 idle
 * 参考 three.js webgl_animation_skinning_additive_blending
 */
function WalkActor({
  path,
  progress,
  playing
}: {
  path: DeductionNode[]
  progress: number
  playing: boolean
}): React.JSX.Element | null {
  const group = useRef<THREE.Group>(null)
  const { scene, animations } = useGLTF(xbotUrl)
  const clone = useMemo(() => SkeletonUtils.clone(scene), [scene])
  const { actions } = useAnimations(animations, group)
  const currentBase = useRef<'idle' | 'walk' | null>(null)
  const lastFacing = useRef(0)

  useEffect(() => {
    clone.traverse((obj) => {
      const mesh = obj as THREE.Mesh
      if (mesh.isMesh) {
        mesh.castShadow = true
        mesh.receiveShadow = true
      }
    })
  }, [clone])

  useEffect(() => {
    const idle = actions.idle
    if (idle && !currentBase.current) {
      idle.reset().setEffectiveWeight(1).fadeIn(0.2).play()
      currentBase.current = 'idle'
    }
  }, [actions])

  useEffect(() => {
    const idle = actions.idle
    const walk = actions.walk
    if (!idle && !walk) return

    const want: 'idle' | 'walk' = playing ? 'walk' : 'idle'
    if (currentBase.current === want) return

    const next = want === 'walk' ? walk : idle
    const prev =
      currentBase.current === 'walk' ? walk : currentBase.current === 'idle' ? idle : null

    if (next) {
      next.enabled = true
      next.setEffectiveTimeScale(1)
      next.setEffectiveWeight(1)
      next.time = 0
      next.play()
      if (prev && prev !== next) {
        prev.crossFadeTo(next, 0.35, true)
      } else {
        next.fadeIn(0.25)
      }
    }

    currentBase.current = want
  }, [playing, actions])

  useFrame(() => {
    if (!group.current || path.length === 0) return
    const { position, facing, moving } = interpolatePath(path, progress)
    group.current.position.copy(position)
    if (moving) {
      lastFacing.current = facing
    }
    group.current.rotation.y = lastFacing.current
  })

  if (!path.length) return null

  return (
    <group ref={group} dispose={null}>
      <primitive object={clone} />
    </group>
  )
}

useGLTF.preload(xbotUrl)

/**
 * 测量拾取器：挂在 Canvas 内，监听 pointer 事件在场景表面采点。
 * - 区分点击与拖拽：pointerdown→up 位移 < 6px 才视为有效点击，避免旋转视角时误采点
 * - 从原生事件自行计算 NDC 坐标做 raycast（不依赖 R3F 的 pointer 响应式状态，
 *   后者在原生 pointerup 时可能尚未同步，导致打向错误方向）
 * - 定点模式（距离/高度/角度）采满即自动计算并退出；面积模式 dblclick 结束
 * - Esc 取消当前测量
 */
function MeasurePicker({ disabled = false }: { disabled?: boolean }): null {
  const { scene, camera, gl, raycaster } = useThree()
  const measureMode = useSceneStore((s) => s.measureMode)
  const measurePoints = useSceneStore((s) => s.measurePoints)
  const addMeasurePoint = useSceneStore((s) => s.addMeasurePoint)
  const setMeasureResult = useSceneStore((s) => s.setMeasureResult)
  const exitMeasureMode = useSceneStore((s) => s.exitMeasureMode)
  const clearMeasure = useSceneStore((s) => s.clearMeasure)

  // 用 ref 持有最新值，避免监听器频繁重建
  const modeRef = useRef(measureMode)
  const pointsRef = useRef(measurePoints)
  modeRef.current = measureMode
  pointsRef.current = measurePoints

  // 从原生事件坐标计算 NDC 并在场景表面取一个有效交点
  // 测量球/线已挂 NOOP_RAYCAST，不会被自身命中，故 h.point 即精确表面坐标
  const pickPoint = useCallback(
    (clientX: number, clientY: number): Vec3 | null => {
      const rect = gl.domElement.getBoundingClientRect()
      const ndc = new THREE.Vector2(
        ((clientX - rect.left) / rect.width) * 2 - 1,
        -((clientY - rect.top) / rect.height) * 2 + 1
      )
      raycaster.setFromCamera(ndc, camera)
      const hits = raycaster.intersectObjects(scene.children, true)
      for (const h of hits) {
        const obj = h.object
        if (!(obj instanceof THREE.Mesh)) continue
        // 跳过隐藏物体：用户隐藏的墙/顶不参与吸附（含任意祖先被隐藏的情况）
        let node: THREE.Object3D | null = obj
        let hidden = false
        while (node) {
          if (!node.visible) {
            hidden = true
            break
          }
          node = node.parent
        }
        if (hidden) continue
        return { x: h.point.x, y: h.point.y, z: h.point.z }
      }
      return null
    },
    [scene, camera, raycaster, gl]
  )

  // 完成一次测量（定点模式采满、面积模式双击）
  const finalize = useCallback(
    (pts: Vec3[], mode: MeasureMode): void => {
      let value = ''
      if (mode === 'distance') value = calcDistance(pts[0], pts[1])
      else if (mode === 'height') value = calcHeight(pts[0], pts[1])
      else if (mode === 'angle') value = calcAngle(pts[0], pts[1], pts[2])
      else if (mode === 'area') value = calcArea(pts)
      // 先退出模式（只清 mode 标志），再设结果；顺序无关，二者独立，互不清空对方
      exitMeasureMode()
      setMeasureResult({ mode, value, points: [...pts] })
    },
    [setMeasureResult, exitMeasureMode]
  )

  useEffect(() => {
    if (measureMode === 'none') return
    if (disabled) return
    const el = gl.domElement

    // 仅按住 Ctrl/⌘ 的点击才采点；普通点击/拖拽交给 OrbitControls 旋转视角
    const onClick = (e: MouseEvent): void => {
      const mode = modeRef.current
      if (mode === 'none') return
      if (!(e.ctrlKey || e.metaKey)) return
      const p = pickPoint(e.clientX, e.clientY)
      if (!p) return
      const pts = [...pointsRef.current, p]
      addMeasurePoint(p)
      const required = REQUIRED_POINTS[mode]
      if (required > 0 && pts.length >= required) {
        finalize(pts, mode)
      }
    }
    const onDblClick = (e: MouseEvent): void => {
      const mode = modeRef.current
      if (mode !== 'area') return
      if (!(e.ctrlKey || e.metaKey)) return
      const pts = pointsRef.current
      if (pts.length >= 3) finalize(pts, mode)
    }
    const onKeyDown = (e: KeyboardEvent): void => {
      if (e.key === 'Escape') clearMeasure()
    }

    el.addEventListener('click', onClick)
    el.addEventListener('dblclick', onDblClick)
    window.addEventListener('keydown', onKeyDown)
    return () => {
      el.removeEventListener('click', onClick)
      el.removeEventListener('dblclick', onDblClick)
      window.removeEventListener('keydown', onKeyDown)
    }
  }, [measureMode, gl, pickPoint, addMeasurePoint, finalize, clearMeasure, disabled])

  return null
}

/**
 * 场景控制器桥：把 R3F 内部的 camera/controls/raycaster 封装成 ViewApi，
 * 注册到 sceneStore（供页面调试浮层/AI）与 window.__viewApi（供调试台）。
 * - rotate/pan/zoom/focus/setView 均通过 OrbitControls（makeDefault）实例操作，
 *   与鼠标交互共存；调用后 controls.update() 同步。
 * - select 把屏幕像素坐标→NDC→raycast，返回首个 mesh 的可读信息。
 */
function SceneControllerBridge(): null {
  const camera = useThree((s) => s.camera)
  const gl = useThree((s) => s.gl)
  const scene = useThree((s) => s.scene)
  const raycaster = useThree((s) => s.raycaster)
  const controls = useThree((s) => s.controls) as
    | (THREE.EventDispatcher & {
        target: THREE.Vector3
        update: () => void
        getAzimuthalAngle: () => number
        getPolarAngle: () => number
        minDistance: number
        maxDistance: number
      })
    | null

  useEffect(() => {
    const api: ViewApi = {
      rotate(deltaTheta = 0, deltaPhi = 0) {
        if (!controls) return
        const offset = new THREE.Vector3().copy(camera.position).sub(controls.target)
        const spherical = new THREE.Spherical().setFromVector3(offset)
        spherical.theta -= deltaTheta
        spherical.phi = THREE.MathUtils.clamp(
          spherical.phi - deltaPhi,
          0.05,
          Math.PI / 2.05
        )
        offset.setFromSpherical(spherical)
        camera.position.copy(controls.target).add(offset)
        controls.update()
      },
      pan(dx = 0, dz = 0) {
        if (!controls) return
        // 水平平移：target 与相机一起移动 dz 沿相机前向、dx 沿相机右向（投影到 XZ）
        const fwd = new THREE.Vector3()
        camera.getWorldDirection(fwd)
        fwd.y = 0
        fwd.normalize()
        const right = new THREE.Vector3().crossVectors(fwd, new THREE.Vector3(0, 1, 0))
        const move = new THREE.Vector3().addScaledVector(fwd, dz).addScaledVector(right, dx)
        controls.target.add(move)
        camera.position.add(move)
        controls.update()
      },
      zoom(factor = 1) {
        if (!controls) return
        const offset = new THREE.Vector3().copy(camera.position).sub(controls.target)
        offset.multiplyScalar(1 / factor)
        const dist = offset.length()
        const clamped = THREE.MathUtils.clamp(dist, controls.minDistance || 0.5, controls.maxDistance || 50)
        offset.setLength(clamped)
        camera.position.copy(controls.target).add(offset)
        controls.update()
      },
      focus(target, distance = 4) {
        if (!controls) return
        controls.target.set(target.x, target.y, target.z)
        camera.position.set(target.x + distance, target.y + distance * 0.6, target.z + distance)
        camera.lookAt(controls.target)
        controls.update()
      },
      setView(pos, lookAt) {
        if (!controls) return
        camera.position.set(pos.x, pos.y, pos.z)
        controls.target.set(lookAt.x, lookAt.y, lookAt.z)
        camera.lookAt(controls.target)
        controls.update()
      },
      getView() {
        const target = controls ? controls.target : new THREE.Vector3(0, 0, 0)
        const zoom = controls ? controls.target.distanceTo(camera.position) : 1
        return {
          position: { x: camera.position.x, y: camera.position.y, z: camera.position.z },
          target: { x: target.x, y: target.y, z: target.z },
          zoom
        }
      },
      select(clientX, clientY) {
        const rect = gl.domElement.getBoundingClientRect()
        const ndc = new THREE.Vector2(
          ((clientX - rect.left) / rect.width) * 2 - 1,
          -((clientY - rect.top) / rect.height) * 2 + 1
        )
        raycaster.setFromCamera(ndc, camera)
        const hits = raycaster.intersectObjects(scene.children, true)
        for (const h of hits) {
          const obj = h.object
          if (!(obj instanceof THREE.Mesh)) continue
          const mat = obj.material as THREE.Material & {
            color?: THREE.Color
            map?: THREE.Texture | null
            name?: string
          }
          const wp = new THREE.Vector3()
          obj.getWorldPosition(wp)
          return {
            name: obj.name || mat.name || '(未命名)',
            material: mat.name || mat.type,
            color: mat.color ? '#' + mat.color.getHexString() : '-',
            map: !!mat.map,
            position: { x: +wp.x.toFixed(3), y: +wp.y.toFixed(3), z: +wp.z.toFixed(3) }
          }
        }
        return null
      }
    }
    useSceneStore.getState().setViewApi(api)
    ;(window as unknown as { __viewApi?: ViewApi }).__viewApi = api
    return () => {
      useSceneStore.getState().setViewApi(null)
      delete (window as unknown as { __viewApi?: ViewApi }).__viewApi
    }
  }, [camera, gl, scene, raycaster, controls])

  return null
}

/** 顶部 HUD 节点引用：CompassTracker 每帧把方向文字写入该节点（不走 React state，零重渲染） */
const compassElRef: { current: HTMLDivElement | null } = { current: null }

/** 房间朝向约定：北=-Z、南=+Z、东=+X、西=-X。
 *  以「相机相对目标所处的方位」为当前方向，例如相机在 +X+Z（东南）显示「东南」。
 *  @param dx 相机→目标水平向量在 X（东）方向的分量
 *  @param dz 同上在 Z（南）方向的分量
 */
function vecToCompass(dx: number, dz: number): { deg: number; label: string } {
  // 罗盘角：0°=北，顺时针；east 分量=dx，north 分量=-dz
  let deg = (Math.atan2(dx, -dz) * 180) / Math.PI
  deg = (deg + 360) % 360
  const labels = ['北', '东北', '东', '东南', '南', '西南', '西', '西北']
  const idx = Math.round(deg / 45) % 8
  return { deg: Math.round(deg), label: labels[idx] }
}

/**
 * 方向罗盘追踪器：挂在 Canvas 内，每帧由「相机位置−目标」水平向量算当前方位，
 * 直接写 DOM 文字到 compassElRef（顶部居中 HUD）。
 */
function CompassTracker(): null {
  const camera = useThree((s) => s.camera)
  const controls = useThree((s) => s.controls) as { target: THREE.Vector3 } | null

  useFrame(() => {
    const el = compassElRef.current
    if (!el || !controls) return
    const dx = camera.position.x - controls.target.x
    const dz = camera.position.z - controls.target.z
    if (Math.abs(dx) < 1e-4 && Math.abs(dz) < 1e-4) return
    const { deg, label } = vecToCompass(dx, dz)
    el.textContent = `${deg}° ${label}`
  })
  return null
}

/**
 * 实景 3D 高斯泼溅扫描场景。
 * - 用 drei <Splat> 加载 antimatter15 .splat 文件（自带烘焙光照/颜色）
 * - 用 useProgress 显示加载百分比；加载完成后把相机/控制目标定位到原点附近
 * - 高斯泼溅为点云式渲染，不参与阴影与射线拾取（测量工具在 disabled 时跳过）
 */
function SplatScene({ src }: { src?: string }): React.JSX.Element | null {
  const { camera } = useThree()
  const controls = useThree((s) => s.controls) as
    | (THREE.EventDispatcher & {
        target: THREE.Vector3
        minDistance: number
        maxDistance: number
        update: () => void
      })
    | null
  const { progress, active } = useProgress()
  const positioned = useRef(false)

  // 加载完成后调整相机：模型经 splat-transform 输出后已居中于原点附近，
  // 相机拉到斜上方俯瞰；放宽 OrbitControls 的距离限制以容纳较大场景
  useEffect(() => {
    if (active || positioned.current) return
    positioned.current = true
    camera.position.set(8, 6, 10)
    camera.lookAt(0, 1, 0)
    if (controls) {
      controls.target.set(0, 1, 0)
      controls.minDistance = 0.5
      controls.maxDistance = 80
      controls.update()
    }
  }, [active, camera, controls])

  if (!src) return null

  return (
    <>
      <Splat src={src} />
      {(active || progress < 100) && (
        <Html center position={[0, 1, 0]}>
          <div
            style={{
              padding: '8px 14px',
              borderRadius: 8,
              background: 'rgba(2,3,8,0.78)',
              color: '#7dd3fc',
              fontFamily: 'ui-monospace, monospace',
              fontSize: 12,
              whiteSpace: 'nowrap',
              border: '1px solid rgba(125,211,252,0.4)'
            }}
          >
            实景扫描模型加载中… {Math.round(progress)}%
          </div>
        </Html>
      )}
    </>
  )
}

function SceneInner({
  markers,
  showBlindZones,
  walkPath,
  walkPlaying = false,
  onMarkerClick,
  modelType = 'builtin-room',
  modelSrc
}: ThreeSceneProps): React.JSX.Element {
  const isSplat = modelType === 'splat-scan'

  // rectAreaLight（窗户补光）需初始化 uniform，否则不发光
  useEffect(() => {
    if (isSplat) return
    RectAreaLightUniformsLib.init()
  }, [isSplat])

  const {
    cameraMode,
    highlightIds,
    wallsHidden,
    ceilingHidden,
    furnitureHidden,
    shadowsEnabled,
    flyTo,
    linkLines,
    ballistics,
    walkProgress,
    measureResult,
    measurePoints,
    lightIntensity
  } = useSceneStore()

  const lightScale = lightIntensity / 70

  const pathPoints = useMemo(
    () => (walkPath ?? []).map((n) => new THREE.Vector3(n.position.x, 0.2, n.position.z)),
    [walkPath]
  )

  return (
    <>
      <color attach="background" args={[lightIntensity < 25 ? '#020308' : '#050608']} />
      <ambientLight intensity={0.45 * lightScale} />
      <directionalLight
        position={[5, 10, 4]}
        intensity={1.1 * lightScale}
        castShadow={shadowsEnabled}
        shadow-mapSize={[1024, 1024]}
        shadow-camera-near={0.5}
        shadow-camera-far={40}
        shadow-camera-left={-10}
        shadow-camera-right={10}
        shadow-camera-top={10}
        shadow-camera-bottom={-10}
        shadow-bias={-0.0002}
      />
      <pointLight position={[-3, 3, 2]} intensity={0.4 * lightScale} color="#3B82F6" />
      <pointLight
        position={[3, 2.5, -2]}
        intensity={0.25 * lightScale}
        color="#F8FAFC"
      />
      {isSplat ? (
        <SplatScene src={modelSrc} />
      ) : (
        <Room
          wallsHidden={wallsHidden}
          ceilingHidden={ceilingHidden}
          furnitureHidden={furnitureHidden}
        />
      )}
      <MeasurePicker disabled={isSplat} />
      <CameraModeController mode={cameraMode} />
      <FlyController target={flyTo} />
      <SceneControllerBridge />
      <CompassTracker />
      {showBlindZones && (
        <mesh position={[4, 0.05, 3]}>
          <boxGeometry args={[2.5, 0.08, 2]} />
          <meshStandardMaterial color="#EF4444" transparent opacity={0.35} />
        </mesh>
      )}
      {(markers ?? [])
        .filter((m) => m.hasPosition !== false)
        .map((m) => (
          <Marker
            key={m.id}
            evidence={m}
            highlighted={highlightIds.includes(m.id)}
            onClick={onMarkerClick}
          />
        ))}
      {pathPoints.length > 1 && (
        <Line points={pathPoints} color="#38BDF8" lineWidth={2} dashed dashScale={2} />
      )}
      {walkPath && (
        <WalkActor path={walkPath} progress={walkProgress} playing={walkPlaying} />
      )}
      {linkLines.map((l, idx) => (
        <Line
          key={idx}
          points={[
            new THREE.Vector3(l.from.x, l.from.y + 0.3, l.from.z),
            new THREE.Vector3(l.to.x, l.to.y + 0.3, l.to.z)
          ]}
          color="#FACC15"
          lineWidth={2}
        />
      ))}
      {ballistics && (
        <Line
          points={[
            new THREE.Vector3(ballistics.muzzle.x, ballistics.muzzle.y, ballistics.muzzle.z),
            new THREE.Vector3(ballistics.impact.x, ballistics.impact.y, ballistics.impact.z)
          ]}
          color="#F87171"
          lineWidth={3}
        />
      )}
      {measureResult && measureResult.points.length >= 2 && (
        <Line
          points={measureResult.points.map((p) => new THREE.Vector3(p.x, p.y, p.z))}
          color="#34D399"
          lineWidth={2}
          raycast={NOOP_RAYCAST}
        />
      )}
      {measurePoints.map((p, i) => (
        <mesh key={i} position={[p.x, p.y, p.z]} raycast={NOOP_RAYCAST}>
          <sphereGeometry args={[0.05, 10, 10]} />
          <meshStandardMaterial color="#34D399" emissive="#34D399" emissiveIntensity={0.5} />
        </mesh>
      ))}
    </>
  )
}

export function ThreeScene(props: ThreeSceneProps): React.JSX.Element {
  const height = props.height ?? (props.compact ? 280 : '100%')
  const isSplat = props.modelType === 'splat-scan'
  const isLcc = props.modelType === 'lcc-scan'
  const measureResult = useSceneStore((s) => s.measureResult)
  const measureMode = useSceneStore((s) => s.measureMode)
  const measurePoints = useSceneStore((s) => s.measurePoints)
  const setMeasureMode = useSceneStore((s) => s.setMeasureMode)
  const clearMeasure = useSceneStore((s) => s.clearMeasure)
  const cameraMode = useSceneStore((s) => s.cameraMode)
  const wallsHidden = useSceneStore((s) => s.wallsHidden)
  const setWallsHidden = useSceneStore((s) => s.setWallsHidden)
  const ceilingHidden = useSceneStore((s) => s.ceilingHidden)
  const setCeilingHidden = useSceneStore((s) => s.setCeilingHidden)
  const lightIntensity = useSceneStore((s) => s.lightIntensity)
  const setLightIntensity = useSceneStore((s) => s.setLightIntensity)
  const shadowsEnabled = useSceneStore((s) => s.shadowsEnabled)
  const setShadowsEnabled = useSceneStore((s) => s.setShadowsEnabled)
  /** 三个工具面板互斥：同时只展开一个 */
  const [openTool, setOpenTool] = useState<'view' | 'measure' | 'settings' | null>(null)
  const settingsOpen = openTool === 'settings'
  const measureOpen = openTool === 'measure'
  const viewApi = useSceneStore((s) => s.viewApi)
  const viewOpen = openTool === 'view'
  const [facing, setFacing] = useState<string>('')
  const [pickMode, setPickMode] = useState(false)
  // LCC 底部栏：内部句柄 + 模式（父组件仍可通过 lccRef / onLccModeChange 联动）
  const lccChromeRef = useRef<HTMLDivElement>(null)
  const internalLccRef = useRef<LccSceneHandle>(null)
  const [lccMode, setLccMode] = useState<LccMode>('orbit')
  const assignLccRef = useCallback(
    (handle: LccSceneHandle | null) => {
      internalLccRef.current = handle
      const outer = props.lccRef
      if (!outer) return
      if (typeof outer === 'function') outer(handle)
      else (outer as React.MutableRefObject<LccSceneHandle | null>).current = handle
    },
    [props.lccRef]
  )
  const [pickInfo, setPickInfo] = useState<PickInfo | null>(null)

  // 拾取模式：点击画布读取 mesh 信息
  useEffect(() => {
    if (!pickMode || !viewApi) return
    const handler = (e: MouseEvent): void => {
      const canvas = document.querySelector('canvas')
      if (!canvas || !canvas.contains(e.target as Node)) return
      const info = viewApi.select(e.clientX, e.clientY)
      setPickInfo(info)
      setPickMode(false)
    }
    window.addEventListener('click', handler)
    return () => window.removeEventListener('click', handler)
  }, [pickMode, viewApi])

  const measureOptions = useMemo(
    () =>
      [
        ['distance', '距离'],
        ['height', '高度'],
        ['angle', '角度'],
        ['area', '面积']
      ] as const,
    []
  )

  // LCC 官方 Web SDK 场景：Cesium 渲染引擎接管画布；顶部工具在 LccScene 内，底部栏统一挂载于此
  if (isLcc) {
    return (
      <div
        className={`${styles.wrap} ${props.className ?? ''}`}
        style={{ height }}
        data-lcc-chrome
        ref={lccChromeRef}
      >
        <LccScene
          src={props.modelSrc ?? ''}
          markers={props.markers}
          selectedMarkerId={props.selectedMarkerId}
          onMarkerClick={props.onMarkerClick}
          height="100%"
          ref={assignLccRef}
          onModeChange={(mode) => {
            setLccMode(mode)
            props.onLccModeChange?.(mode)
          }}
          /* 该注释不允许删除 — 涂抹标注暂时停用
          paintMarkerId={props.paintMarkerId}
          */
          placeMarkerEnabled={props.placeMarkerEnabled}
          onPlaceMarker={props.onPlaceMarker}
          walkPath={props.walkPath}
          walkPlaying={props.walkPlaying}
          walkCharacter={props.walkCharacter}
        />
        <LccBottomBar
          lccRef={internalLccRef}
          mode={lccMode}
          fullscreenTargetRef={lccChromeRef}
        />
      </div>
    )
  }

  return (
    <div className={`${styles.wrap} ${props.className ?? ''}`} style={{ height }}>
      <Canvas shadows={isSplat ? false : shadowsEnabled} camera={{ position: [6, 5, 8], fov: 50 }}>
        <Suspense fallback={null}>
          <SceneInner {...props} />
        </Suspense>
      </Canvas>
      <div className={styles.topbar}>
        {/* 视角控制组（罗盘方向） */}
        <div className={styles.toolGroup}>
          <button
            type="button"
            className={`${styles.iconBtn} ${viewOpen ? styles.iconBtnActive : ''}`}
            title="视角方向"
            aria-expanded={viewOpen}
            onClick={() => setOpenTool((t) => (t === 'view' ? null : 'view'))}
            disabled={!viewApi}
          >
            <CompassOutlined style={{ fontSize: 18 }} />
          </button>
          {viewOpen && viewApi && (
            <div className={styles.popPanel}>
              <div className={styles.popTitle}>视角控制</div>
              {/* 旋转 */}
              <div className={styles.modeRow}>
                <button
                  type="button"
                  className={styles.modeBtn}
                  onClick={() => viewApi.rotate(-Math.PI / 6)}
                  title="向左偏"
                >
                  ← 左偏
                </button>
                <button
                  type="button"
                  className={styles.modeBtn}
                  onClick={() => viewApi.rotate(Math.PI / 6)}
                  title="向右偏"
                >
                  右偏 →
                </button>
                <button
                  type="button"
                  className={styles.modeBtn}
                  onClick={() => viewApi.rotate(0, -Math.PI / 12)}
                  title="向上看"
                >
                  ↑ 仰
                </button>
                <button
                  type="button"
                  className={styles.modeBtn}
                  onClick={() => viewApi.rotate(0, Math.PI / 12)}
                  title="向下看"
                >
                  ↓ 俯
                </button>
              </div>
              {/* 缩放 */}
              <div className={styles.modeRow}>
                <button
                  type="button"
                  className={styles.modeBtn}
                  onClick={() => viewApi.zoom(1.3)}
                >
                  ＋ 拉近
                </button>
                <button
                  type="button"
                  className={styles.modeBtn}
                  onClick={() => viewApi.zoom(1 / 1.3)}
                >
                  － 拉远
                </button>
              </div>
              {/* 方位 segment：北 / 东 / 南 / 西 */}
              <div className={styles.modeRow}>
                <button
                  type="button"
                  className={`${styles.modeBtn} ${facing === '北' ? styles.modeBtnActive : ''}`}
                  onClick={() => {
                    viewApi.setView({ x: 0, y: 2, z: 6 }, { x: 0, y: 1.2, z: -5 })
                    setFacing('北')
                  }}
                >
                  北
                </button>
                <button
                  type="button"
                  className={`${styles.modeBtn} ${facing === '东' ? styles.modeBtnActive : ''}`}
                  onClick={() => {
                    viewApi.setView({ x: 6, y: 2, z: 1 }, { x: -6, y: 1.2, z: 1 })
                    setFacing('东')
                  }}
                >
                  东
                </button>
                <button
                  type="button"
                  className={`${styles.modeBtn} ${facing === '南' ? styles.modeBtnActive : ''}`}
                  onClick={() => {
                    viewApi.setView({ x: 0, y: 2, z: -6 }, { x: 0, y: 1.2, z: 5 })
                    setFacing('南')
                  }}
                >
                  南
                </button>
                <button
                  type="button"
                  className={`${styles.modeBtn} ${facing === '西' ? styles.modeBtnActive : ''}`}
                  onClick={() => {
                    viewApi.setView({ x: -6, y: 2, z: 1 }, { x: 6, y: 1.2, z: 1 })
                    setFacing('西')
                  }}
                >
                  西
                </button>
              </div>
              {/* 拾取 */}
              <div className={styles.modeRow}>
                <button
                  type="button"
                  className={`${styles.modeBtn} ${pickMode ? styles.modeBtnActive : ''}`}
                  onClick={() => setPickMode(true)}
                  disabled={pickMode}
                >
                  拾取
                </button>
                <button
                  type="button"
                  className={styles.clearBtn}
                  onClick={() => {
                    setFacing('')
                    setPickInfo(null)
                  }}
                  style={{ width: 'auto', margin: 0 }}
                >
                  重置
                </button>
              </div>
              {pickInfo && (
                <div className={styles.popHint} style={{ color: '#a7f3d0' }}>
                  拾取：{pickInfo.name} / {pickInfo.color}
                  {pickInfo.map ? ' [有贴图]' : ' [无贴图]'}
                  <br />
                  @ ({pickInfo.position.x}, {pickInfo.position.y}, {pickInfo.position.z})
                </div>
              )}
              {pickMode && (
                <div className={styles.popHint}>点击画布任意物体查看其材质信息</div>
              )}
            </div>
          )}
        </div>

        {/* 测量组 */}
        <div className={styles.toolGroup}>
          <button
            type="button"
            className={`${styles.iconBtn} ${measureMode !== 'none' ? styles.iconBtnActive : ''}`}
            title={isSplat ? '实景扫描模型暂不支持表面测量' : '测量工具'}
            aria-expanded={measureOpen}
            disabled={isSplat}
            onClick={() => setOpenTool((t) => (t === 'measure' ? null : 'measure'))}
          >
            <ToolOutlined style={{ fontSize: 18 }} />
          </button>
          {measureOpen && (
            <div className={styles.popPanel}>
              <div className={styles.popTitle}>测量工具</div>
              <div className={styles.modeRow}>
                {measureOptions.map(([mode, label]) => (
                  <button
                    key={mode}
                    type="button"
                    className={`${styles.modeBtn} ${
                      measureMode === mode ? styles.modeBtnActive : ''
                    }`}
                    onClick={() => setMeasureMode(measureMode === mode ? 'none' : mode)}
                  >
                    {label}
                  </button>
                ))}
              </div>
              <div className={styles.popHint}>{hintFor(measureMode)}</div>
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
            className={styles.iconBtn}
            title="场景设置"
            aria-expanded={settingsOpen}
            onClick={() => setOpenTool((t) => (t === 'settings' ? null : 'settings'))}
          >
            <ControlOutlined style={{ fontSize: 18 }} />
          </button>
          {settingsOpen && (
            <div className={styles.popPanel}>
              <div className={styles.popTitle}>场景设置</div>
              {isSplat && (
                <div
                  style={{
                    fontSize: 11,
                    color: '#94a3b8',
                    padding: '6px 0',
                    borderBottom: '1px solid rgba(148,163,184,0.2)',
                    marginBottom: 6
                  }}
                >
                  实景扫描模型：墙体/屋顶/影子为场景自带，无需调节
                </div>
              )}
              {!isSplat && (
                <>
                  <label className={styles.settingsRow}>
                    <span>墙体</span>
                    <input
                      type="checkbox"
                      checked={!wallsHidden}
                      onChange={(e) => setWallsHidden(!e.target.checked)}
                    />
                  </label>
                  <label className={styles.settingsRow}>
                    <span>屋顶</span>
                    <input
                      type="checkbox"
                      checked={!ceilingHidden}
                      onChange={(e) => setCeilingHidden(!e.target.checked)}
                    />
                  </label>
                </>
              )}
              <div className={styles.settingsBlock}>
                <div className={styles.settingsRow}>
                  <span>灯光强度</span>
                  <span className={styles.settingsValue}>{lightIntensity}%</span>
                </div>
                <input
                  className={styles.settingsSlider}
                  type="range"
                  min={0}
                  max={100}
                  value={lightIntensity}
                  onChange={(e) => setLightIntensity(Number(e.target.value))}
                />
              </div>
              {!isSplat && (
                <label className={styles.settingsRow}>
                  <span>影子</span>
                  <input
                    type="checkbox"
                    checked={shadowsEnabled}
                    onChange={(e) => setShadowsEnabled(e.target.checked)}
                  />
                </label>
              )}
            </div>
          )}
        </div>
      </div>
      <div
        className={styles.compassHud}
        ref={(el) => {
          compassElRef.current = el
        }}
      >
        —
      </div>
      <div className={styles.measureHud}>
        {measureResult && <span className={styles.measure}>测量：{measureResult.value}</span>}
        {measureMode !== 'none' && (
          <span className={styles.measureProgress}>
            {hintFor(measureMode)}：已采集 {measurePoints.length} 点
          </span>
        )}
      </div>
      <div className={styles.hud}>
        {cameraMode === 'fps' && <span>第一人称 · WASD 移动 · 点击画布锁定鼠标</span>}
      </div>
    </div>
  )
}

export default ThreeScene
