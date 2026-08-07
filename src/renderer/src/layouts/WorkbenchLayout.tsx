import { Outlet, useNavigate } from 'react-router-dom'
import {
  Badge,
  Dropdown,
  Flex,
  Input,
  Layout,
  Space,
  Tooltip,
  Typography
} from 'antd'
import { BellOutlined } from '@ant-design/icons'
import { useCaseStore } from '@/stores/caseStore'
import { cases, todos } from '@/mocks/data'
import { APP_NAME } from '@/constants/brand'
import logoUrl from '@/assets/GAlogo.png'
import { TitlebarNav } from '@/components/TitlebarNav'
import styles from './WorkbenchLayout.module.css'

const { Header, Content } = Layout

/** 案件工作台：无侧栏，先选案件再进入办案区 */
export function WorkbenchLayout(): React.JSX.Element {
  const navigate = useNavigate()
  const { search, setSearch, enterCase } = useCaseStore()

  return (
    <Layout className={styles.root}>
      <Header className={styles.header}>
        <Flex align="center" gap={12}>
          <TitlebarNav atWindowEdge />
          <Tooltip title={APP_NAME}>
            <div className={styles.brand}>
              <img src={logoUrl} alt={APP_NAME} className={styles.logo} />
              <div>
                <div className={styles.brandTitle}>{APP_NAME}</div>
              </div>
            </div>
          </Tooltip>
        </Flex>
        <Flex align="center" gap={16} style={{ flex: 1, justifyContent: 'center', maxWidth: 480 }}>
          <Input.Search
            allowClear
            placeholder="搜索案号 / 案件名称 / 辖区"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            onSearch={(v) => {
              const hit = cases.find(
                (c) => c.code.includes(v) || c.name.includes(v) || c.district.includes(v)
              )
              if (hit) {
                enterCase(hit.id)
                navigate('/scene-3d')
              }
            }}
          />
        </Flex>
        <Space size={16}>
          <Badge count={todos.length} size="small">
            <BellOutlined className={styles.bell} />
          </Badge>
          <Dropdown
            menu={{
              items: [
                { key: 'profile', label: '个人信息' },
                { key: 'settings', label: '系统设置' },
                { key: 'splat-viewer', label: '3D 模型查看器', onClick: () => navigate('/splat-viewer') },
                { key: 'threejs-player', label: 'threejs-player（LCC Three.js）', onClick: () => navigate('/threejs-player') },
                { type: 'divider' },
                { key: 'logout', label: '退出登录' }
              ]
            }}
          >
            <Space className={styles.user}>
              {/* <Avatar size="small" style={{ background: '#1d4ed8' }}>
                张
              </Avatar> */}
              <Typography.Text>张伟</Typography.Text>
            </Space>
          </Dropdown>
        </Space>
      </Header>
      <Content className={styles.content}>
        <Outlet />
      </Content>
    </Layout>
  )
}

export default WorkbenchLayout
