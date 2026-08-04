import { ArrowLeftOutlined, ArrowRightOutlined } from '@ant-design/icons'
import { Tooltip } from 'antd'
import { useAppHistory } from '@/hooks/useAppHistory'
import styles from './TitlebarNav.module.css'

const isDarwin = window.electron?.process?.platform === 'darwin'

interface TitlebarNavProps {
  /**
   * 是否位于从窗口最左侧开始的 Header（工作台 Header）。
   * - true：Header 紧贴窗口左缘，需为红黄绿按钮让位（margin-left: 56px）
   * - false（默认）：Header 位于 Sider 右侧，红黄绿在 Sider 上方而非 Header 上方，用正常 margin（5px）
   */
  atWindowEdge?: boolean
}

/**
 * macOS 标题栏导航：在红黄绿按钮之后渲染 Go Back / Go Forward。
 * 仅 darwin 生效；其余平台返回 null。
 */
export function TitlebarNav({ atWindowEdge = false }: TitlebarNavProps): React.JSX.Element | null {
  const { canBack, canForward, back, forward } = useAppHistory()

  if (!isDarwin) return null

  return (
    <div className={`${styles.wrap}${atWindowEdge ? ` ${styles.wrapAtEdge}` : ''}`}>
      <Tooltip title="后退" placement="bottom">
        <button
          type="button"
          className={styles.navBtn}
          aria-label="Go Back"
          disabled={!canBack}
          onClick={back}
        >
          <ArrowLeftOutlined />
        </button>
      </Tooltip>
      <Tooltip title="前进" placement="bottom">
        <button
          type="button"
          className={styles.navBtn}
          aria-label="Go Forward"
          disabled={!canForward}
          onClick={forward}
        >
          <ArrowRightOutlined />
        </button>
      </Tooltip>
    </div>
  )
}

export default TitlebarNav
