import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Button, Segmented } from 'antd'
import { HomeOutlined } from '@ant-design/icons'
import * as THREE from 'three'
import { FirstPersonControls } from '@/three/FirstPersonControls'
import styles from './threejs-player.module.css'

/**
 * LCC Three.js 播放器测试页
 * 对应官方示例 public/LCC-Web/examples/three.html：
 * - 用 three.js（而非 Cesium）作为渲染引擎
 * - LCCRender.load({ renderLib: THREE, ... }) 加载 .lcc2 模型
 * - FirstPersonControls（官方自带）控制：WASD 移动 + 鼠标转向
 * - 每帧 LCCRender.update() + renderer.render(scene, camera)
 */

// LCC SDK：public 资源不能 ESM import（Vite 拒绝），fetch + Blob URL 原生 import
let lccSdkLoading: Promise<{ LCCRender: any }> | null = null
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
      return import(/* @vite-ignore */ URL.createObjectURL(blob)) as Promise<{ LCCRender: any }>
    })
  return lccSdkLoading
}

const MODELS = [
  { key: 'room', label: 'Room Tour（L2 PRO）', url: '/Room_tour_L2_PRO_P/meta.lcc2' },
  { key: 'lcc2', label: 'lcc2-result（夏涛P1）', url: '/lcc2-result/夏涛P1.lcc2' }
]

export default function ThreejsPlayerPage(): React.JSX.Element {
  const containerRef = useRef<HTMLDivElement>(null)
  const navigate = useNavigate()
  const [model, setModel] = useState<string>(MODELS[0].key)
  const [progress, setProgress] = useState<number | null>(null)
  const [error, setError] = useState<string | null>(null)
  const modelRef = useRef(model)
  modelRef.current = model

  useEffect(() => {
    const container = containerRef.current
    if (!container) return
    let disposed = false
    let cleanup: (() => void) | null = null

    const init = async (): Promise<void> => {
      try {
        const { LCCRender } = await loadLccSdk()
        if (disposed) return

        const renderer = new THREE.WebGLRenderer({ antialias: true })
        renderer.setPixelRatio(window.devicePixelRatio)
        renderer.setClearColor(0x000000)
        container.appendChild(renderer.domElement)

        const scene = new THREE.Scene()
        const camera = new THREE.PerspectiveCamera(45, 1, 1, 150000)
        camera.position.set(0, 2, 0)

        // 官方示例控制：FirstPersonControls（WASD + 鼠标）
        const controls: any = new FirstPersonControls(camera, renderer.domElement)
        controls.enabled = true
        controls.movementSpeed = 5
        controls.lookAt(new THREE.Vector3(0, 2, 1))

        // 官方示例模型矩阵（模型坐标系变换）
        const modelMatrix = new THREE.Matrix4(-1, 0, 0, 0, 0, 0, 1, 0, 0, 1, 0, 0, 0, 0, 0, 1)

        const active = MODELS.find((m) => m.key === modelRef.current) ?? MODELS[0]
        const dataPath = new URL(active.url.replace(/^\//, ''), location.origin).href

        LCCRender.load(
          {
            camera,
            scene,
            dataPath,
            renderLib: THREE,
            canvas: renderer.domElement,
            renderer,
            useEnv: true,
            useIndexDB: true,
            useLoadingEffect: true,
            modelMatrix,
            appKey: null
          },
          () => {
            if (!disposed) setProgress(null)
          },
          (percent: number) => {
            if (!disposed) setProgress(Math.round(percent * 100))
          },
          () => {
            if (!disposed) setError('LCC 模型加载失败，请检查数据与 dev 服务')
          }
        )

        const resize = (): void => {
          const w = container.clientWidth || 1
          const h = container.clientHeight || 1
          camera.aspect = w / h
          camera.updateProjectionMatrix()
          renderer.setSize(w, h)
        }
        resize()
        const ro = new ResizeObserver(resize)
        ro.observe(container)

        const clock = new THREE.Clock()
        const render = (): void => {
          if (controls?.enabled) controls.update(clock.getDelta())
          LCCRender.update()
          renderer.render(scene, camera)
        }
        let animId = requestAnimationFrame(function loop(): void {
          render()
          animId = requestAnimationFrame(loop)
        })

        cleanup = (): void => {
          cancelAnimationFrame(animId)
          ro.disconnect()
          try {
            LCCRender.dispose?.()
          } catch (e) {
            /* ignore */
          }
          renderer.dispose()
          if (renderer.domElement.parentElement === container) {
            container.removeChild(renderer.domElement)
          }
        }
      } catch (e) {
        if (!disposed) {
          console.error(e)
          setError(e instanceof Error ? e.message : 'three.js 播放器初始化失败')
        }
      }
    }

    void init()
    return () => {
      disposed = true
      cleanup?.()
    }
  }, [model])

  return (
    <div className={styles.page}>
      <div className={styles.bar}>
        <Button type="text" icon={<HomeOutlined />} onClick={() => navigate('/')}>
          返回首页
        </Button>
        <span className={styles.barTitle}>LCC Three.js 播放器</span>
        <Segmented
          options={MODELS.map((m) => ({ label: m.label, value: m.key }))}
          value={model}
          onChange={(v) => setModel(v as string)}
        />
        <span className={styles.barHint}>WASD 移动 · 鼠标转向 · 官方 three.html 示例</span>
      </div>
      <div ref={containerRef} className={styles.canvas}>
        {(progress !== null || error) && (
          <div className={styles.overlay}>
            <div className={styles.overlayCard}>{error ?? `LCC 模型加载中… ${progress}%`}</div>
          </div>
        )}
      </div>
    </div>
  )
}
