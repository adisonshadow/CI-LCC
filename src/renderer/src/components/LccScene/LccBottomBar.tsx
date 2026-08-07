import { useEffect, useRef, useState } from 'react'
import { Button, Dropdown, Modal, message } from 'antd'
import {
  CameraOutlined,
  DownOutlined,
  FullscreenExitOutlined,
  FullscreenOutlined,
  QuestionCircleOutlined
} from '@ant-design/icons'
import type { LccMode, LccSceneHandle } from './LccScene'
import styles from './LccBottomBar.module.css'

export interface LccBottomBarProps {
  lccRef: React.RefObject<LccSceneHandle | null>
  mode: LccMode
  /** 全屏作用的容器；不传则尝试找最近的定位父级 */
  fullscreenTargetRef?: React.RefObject<HTMLElement | null>
}

/**
 * LCC 场景底部功能栏（扫描路径 / 初始点 / 第一人称 / 自由探索 / 更多）
 * 与数字现场总览一致，供所有 LCC 画布复用。
 */
export function LccBottomBar({
  lccRef,
  mode,
  fullscreenTargetRef
}: LccBottomBarProps): React.JSX.Element {
  const selfRef = useRef<HTMLDivElement>(null)
  const [isFullscreen, setIsFullscreen] = useState(false)
  const [helpOpen, setHelpOpen] = useState(false)

  useEffect(() => {
    const onFsChange = (): void => {
      setIsFullscreen(!!document.fullscreenElement)
    }
    document.addEventListener('fullscreenchange', onFsChange)
    return () => document.removeEventListener('fullscreenchange', onFsChange)
  }, [])

  const toggleFullscreen = (): void => {
    const el =
      fullscreenTargetRef?.current ??
      selfRef.current?.closest<HTMLElement>('[data-lcc-chrome]') ??
      selfRef.current?.parentElement
    if (!el) return
    if (document.fullscreenElement) {
      void document.exitFullscreen()
    } else {
      void el.requestFullscreen()
    }
  }

  return (
    <>
      <div className={styles.bottomBar} ref={selfRef}>
        <Button
          size="small"
          type={mode === 'walk' ? 'primary' : 'default'}
          onClick={() => lccRef.current?.toggleWalk()}
        >
          {mode === 'walk' ? '停止扫描' : '扫描路径'}
        </Button>
        <Button size="small" onClick={() => lccRef.current?.goInitial()}>
          返回初始点
        </Button>
        <Button
          size="small"
          type={mode === 'fps' ? 'primary' : 'default'}
          onClick={() => lccRef.current?.toggleFps()}
        >
          第一人称
        </Button>
        <Button
          size="small"
          type={mode === 'free' ? 'primary' : 'default'}
          onClick={() => lccRef.current?.toggleFree()}
        >
          自由探索
        </Button>
        <Dropdown
          menu={{
            items: [
              { key: 'shot', icon: <CameraOutlined />, label: '截图' },
              {
                key: 'fullscreen',
                icon: isFullscreen ? <FullscreenExitOutlined /> : <FullscreenOutlined />,
                label: isFullscreen ? '退出全屏' : '全屏'
              },
              { key: 'help', icon: <QuestionCircleOutlined />, label: '帮助' }
            ],
            onClick: ({ key }) => {
              if (key === 'shot') message.success('已截图（Mock）')
              else if (key === 'fullscreen') toggleFullscreen()
              else if (key === 'help') setHelpOpen(true)
            }
          }}
        >
          <Button size="small">
            更多 <DownOutlined />
          </Button>
        </Dropdown>
      </div>

      <Modal
        title="三维现场画布使用帮助"
        open={helpOpen}
        centered
        width={520}
        onCancel={() => setHelpOpen(false)}
        onOk={() => setHelpOpen(false)}
        okText="知道了"
        cancelButtonProps={{ style: { display: 'none' } }}
        styles={{ body: { maxHeight: '60vh', overflow: 'auto', fontSize: 13, lineHeight: 1.9 } }}
      >
        <div>
          <div style={{ fontWeight: 600, marginBottom: 4, color: '#e8edf7' }}>画布操作</div>
          <ul style={{ margin: '0 0 12px', paddingLeft: 18 }}>
            <li>
              <b>旋转视角</b>：按住 <code>Shift</code> + 鼠标左键拖拽
            </li>
            <li>
              <b>平移画面</b>：按住 <code>Ctrl</code> / <code>⌘</code> + 鼠标左键拖拽（或中键拖拽）
            </li>
            <li>
              <b>缩放画面</b>：触控板双指捏合 / 鼠标滚轮 / 鼠标右键拖拽
            </li>
            <li>
              <b>点击标注</b>：在「标记」模式下，左键点击表面落点；点序号圆可选中物证
            </li>
          </ul>

          <div style={{ fontWeight: 600, marginBottom: 4, color: '#e8edf7' }}>顶部工具栏</div>
          <ul style={{ margin: '0 0 12px', paddingLeft: 18 }}>
            <li>🧭 视角控制：偏转 / 缩放 / 北东南西方位 / 拾取坐标</li>
            <li>📐 测量工具：距离 / 高度 / 角度 / 面积（点击表面采点，面积双击结束）</li>
            <li>⚙️ 场景设置：点云模式 / 点云颜色 / 环境数据 / 球谐增强</li>
          </ul>

          <div style={{ fontWeight: 600, marginBottom: 4, color: '#e8edf7' }}>底部功能栏</div>
          <ul style={{ margin: '0 0 12px', paddingLeft: 18 }}>
            <li>▶ 扫描路径：模拟扫描人员按采集轨迹走查一遍</li>
            <li>返回初始点：回到扫描人员起始位置与方向</li>
            <li>第一人称：WASD 走动 + 鼠标视角（碰到墙壁不会穿过去）</li>
            <li>自由探索：飞行模式（WASD 水平 · Space 上升 · Shift 下降）</li>
            <li>更多：截图 / 全屏 / 帮助</li>
          </ul>

          <div style={{ fontWeight: 600, marginBottom: 4, color: '#e8edf7' }}>物证点位</div>
          <ul style={{ margin: 0, paddingLeft: 18 }}>
            <li>点击画布上的序号圆或侧栏列表，可联动选中并查看详情</li>
          </ul>
        </div>
      </Modal>
    </>
  )
}

export default LccBottomBar
