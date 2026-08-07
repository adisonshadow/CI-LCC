import { useState, type CSSProperties, type ReactNode } from 'react'
import { Button, Typography } from 'antd'
import {
  LeftOutlined,
  RightOutlined,
  UnorderedListOutlined
} from '@ant-design/icons'
import styles from './SceneWorkbench.module.css'

export interface SceneWorkbenchPanel {
  title: ReactNode
  children: ReactNode
  /** 展开宽度，默认 280 */
  width?: number
  /** 默认是否展开，默认 true */
  defaultOpen?: boolean
  /** 折叠后边缘按钮 title */
  openTitle?: string
  /** 折叠后边缘按钮图标，默认列表图标 */
  openIcon?: ReactNode
  /** 面板内容区使用列 flex（适合底部固定输入区） */
  bodyFlex?: boolean
}

export interface SceneWorkbenchProps {
  header: ReactNode
  left?: SceneWorkbenchPanel
  right?: SceneWorkbenchPanel
  children: ReactNode
  className?: string
}

export function SceneWorkbench({
  header,
  left,
  right,
  children,
  className
}: SceneWorkbenchProps): React.JSX.Element {
  const [leftOpen, setLeftOpen] = useState(left?.defaultOpen ?? true)
  const [rightOpen, setRightOpen] = useState(right?.defaultOpen ?? true)

  const leftWidth = left?.width ?? 280
  const rightWidth = right?.width ?? 280

  return (
    <div className={`${styles.page}${className ? ` ${className}` : ''}`}>
      <div className={styles.header}>{header}</div>

      <div className={styles.sceneShell}>
        {left && (
          <aside
            className={`${styles.sidePanel} ${styles.left}${leftOpen ? ` ${styles.open}` : ''}`}
            style={{ '--panel-width': `${leftWidth}px` } as CSSProperties}
          >
            <div className={styles.panelHeader}>
              <Typography.Text strong>{left.title}</Typography.Text>
              <Button
                type="text"
                size="small"
                icon={<LeftOutlined />}
                onClick={() => setLeftOpen(false)}
              />
            </div>
            <div
              className={
                left.bodyFlex
                  ? `${styles.panelBody} ${styles.panelBodyFlex}`
                  : styles.panelBody
              }
            >
              {left.children}
            </div>
          </aside>
        )}

        {left && !leftOpen && (
          <button
            type="button"
            className={`${styles.edgeToggle} ${styles.edgeLeft}`}
            onClick={() => setLeftOpen(true)}
            title={left.openTitle ?? '展开侧栏'}
          >
            {left.openIcon ?? <UnorderedListOutlined />}
          </button>
        )}

        <div className={styles.canvasWrap}>{children}</div>

        {right && !rightOpen && (
          <button
            type="button"
            className={`${styles.edgeToggle} ${styles.edgeRight}`}
            onClick={() => setRightOpen(true)}
            title={right.openTitle ?? '展开侧栏'}
          >
            {right.openIcon ?? <UnorderedListOutlined />}
          </button>
        )}

        {right && (
          <aside
            className={`${styles.sidePanel} ${styles.right}${rightOpen ? ` ${styles.open}` : ''}`}
            style={{ '--panel-width': `${rightWidth}px` } as CSSProperties}
          >
            <div className={styles.panelHeader}>
              <Typography.Text strong>{right.title}</Typography.Text>
              <Button
                type="text"
                size="small"
                icon={<RightOutlined />}
                onClick={() => setRightOpen(false)}
              />
            </div>
            <div
              className={
                right.bodyFlex
                  ? `${styles.panelBody} ${styles.panelBodyFlex}`
                  : styles.panelBody
              }
            >
              {right.children}
            </div>
          </aside>
        )}
      </div>
    </div>
  )
}

export default SceneWorkbench
