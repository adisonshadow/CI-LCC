import { Outlet, useLocation, useNavigate } from 'react-router-dom'
import {
  Badge,
  Button,
  Dropdown,
  Flex,
  Layout,
  Menu,
  Select,
  Space,
  Tooltip,
  Typography
} from 'antd'
import {
  AimOutlined,
  ApartmentOutlined,
  AuditOutlined,
  BankOutlined,
  BellOutlined,
  ClusterOutlined,
  EnvironmentOutlined,
  ExperimentOutlined,
  FieldTimeOutlined,
  FileSearchOutlined,
  LogoutOutlined,
  MenuFoldOutlined,
  MenuUnfoldOutlined,
  NodeIndexOutlined,
  SafetyCertificateOutlined,
  TeamOutlined,
  ThunderboltOutlined,
  VideoCameraOutlined
} from '@ant-design/icons'
import { useCaseStore } from '@/stores/caseStore'
import { useUiStore } from '@/stores/uiStore'
import { AIAssistant } from '@/components/AIAssistant'
import { TitlebarNav } from '@/components/TitlebarNav'
import {
  getCaseById,
  getSceneById,
  getScenesByCase,
  todos
} from '@/mocks/data'
import { APP_NAME, APP_NAME_SHORT } from '@/constants/brand'

import { PanelLeftClose, PanelLeftOpen } from 'lucide-react'

import logoUrl from '@/assets/GAlogo.png'
import styles from './AppLayout.module.css'

const { Header, Sider, Content } = Layout

const menuItems = [
  {
    key: 'survey-group',
    icon: <AimOutlined />,
    label: '现场勘查',
    children: [
      { key: '/survey', icon: <VideoCameraOutlined />, label: '现场扫描建模' },
      { key: '/materials', icon: <ClusterOutlined />, label: '多源数字材料' },
      { key: '/compliance', icon: <AuditOutlined />, label: '勘查执法规范' }
    ]
  },
  {
    key: 'judge-group',
    icon: <FileSearchOutlined />,
    label: '案情研判',
    children: [
      { key: '/scene-3d', icon: <ApartmentOutlined />, label: '数字现场总览' },
      { key: '/deduction', icon: <NodeIndexOutlined />, label: '案情推演' },
      /*{
        key: 'knowledge-graph',
        icon: <ClusterOutlined />,
        label: (
          <Tooltip title="二期规划，本期不交付">
            <span>案情知识图谱</span>
          </Tooltip>
        ),
        disabled: true
      },*/
      { key: '/presentation', icon: <BankOutlined />, label: '可视化示证' },
      { key: '/consult', icon: <TeamOutlined />, label: '远程专家会商' }
    ]
  },
  {
    key: 'ai-group',
    icon: <ThunderboltOutlined />,
    label: 'AI分析',
    children: [
      { key: '/timeline-trace', icon: <FieldTimeOutlined />, label: '作案过程时空回溯' },
      { key: '/series', icon: <ExperimentOutlined />, label: '串并案智能研判' },
      { key: '/forgery', icon: <SafetyCertificateOutlined />, label: '智能识别伪证' }
    ]
  }
]

export function AppLayout(): React.JSX.Element {
  const navigate = useNavigate()
  const location = useLocation()
  const { siderCollapsed, setSiderCollapsed } = useUiStore()
  const { currentCaseId, currentSceneId, setCurrentSceneId, leaveCase } = useCaseStore()
  const current = currentCaseId ? getCaseById(currentCaseId) : undefined
  const sceneList = currentCaseId ? getScenesByCase(currentCaseId) : []
  const currentScene = currentSceneId ? getSceneById(currentSceneId) : sceneList[0]

  const backToWorkbench = (): void => {
    leaveCase()
    navigate('/')
  }

  return (
    <Layout className={styles.root}>
      <Sider
        collapsible
        collapsed={siderCollapsed}
        trigger={null}
        width={220}
        collapsedWidth={80}
        className={styles.sider}
      >
        <Tooltip title={APP_NAME} placement="bottom">
          <div className={styles.brand}>
            <img src={logoUrl} alt={APP_NAME} className={styles.brandLogo} />
            {!siderCollapsed && <span className={styles.brandText}>{APP_NAME_SHORT}</span>}
          </div>
        </Tooltip>
        <div className={styles.menuScroll}>
          <Menu
            theme="dark"
            mode="inline"
            selectedKeys={[location.pathname]}
            defaultOpenKeys={['survey-group', 'judge-group', 'ai-group']}
            items={menuItems}
            onClick={({ key }) => {
              if (key.startsWith('/')) navigate(key)
            }}
            style={{backgroundColor: 'transparent'}}
          />
        </div>
        <div className={styles.siderFooter}>
          <Button
            type="text"
            block
            icon={<LogoutOutlined />}
            onClick={backToWorkbench}
            className={styles.backBtn}
          >
            {!siderCollapsed && '返回工作台'}
          </Button>
        </div>
      </Sider>
      <Layout className={styles.main}>
        <Header className={styles.header}>
          <Flex align="center" gap={16} style={{ flex: 1, minWidth: 0 }}>
            
            <button
              type="button"
              className={styles.iconBtn}
              onClick={() => setSiderCollapsed(!siderCollapsed)}
            >
              {siderCollapsed ? <PanelLeftOpen size={18} strokeWidth={1.75} /> : <PanelLeftClose size={18} strokeWidth={1.75} />}
            </button>

            <TitlebarNav />

            {current && (
              <div className={styles.caseMeta}>
                <Typography.Text strong className={styles.caseMetaText}>
                  {current.code}
                </Typography.Text>
                <Typography.Text type="secondary" className={styles.caseMetaText} title={current.name}>
                  {current.name}
                </Typography.Text>
                <Typography.Text type="secondary" className={styles.caseMetaText}>
                  · {current.stage}
                </Typography.Text>
              </div>
            )}
            <Select
              style={{ minWidth: 260, maxWidth: 420 }}
              value={currentScene?.id}
              placeholder="选择案发现场"
              suffixIcon={<EnvironmentOutlined />}
              options={sceneList.map((s) => ({
                value: s.id,
                label: `${s.name}（${s.role}）`
              }))}
              onChange={(id) => setCurrentSceneId(id)}
              optionRender={(opt) => {
                const s = sceneList.find((x) => x.id === opt.value)
                if (!s) return opt.label
                return (
                  <div style={{ lineHeight: 1.4 }}>
                    <div>{s.name}</div>
                    <div style={{ fontSize: 11, color: '#9aa8c0' }}>
                      {s.locationDetail} · {s.gps.lat.toFixed(5)}, {s.gps.lng.toFixed(5)}
                    </div>
                  </div>
                )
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
                  { key: 'workbench', label: '返回工作台', onClick: backToWorkbench },
                  { key: 'profile', label: '个人信息' },
                  { type: 'divider' },
                  { key: 'logout', label: '退出登录' }
                ]
              }}
            >
              <span className={styles.user}>张伟</span>
            </Dropdown>
          </Space>
        </Header>
        <Content className={styles.content}>
          <Outlet />
        </Content>
      </Layout>
      <AIAssistant />
    </Layout>
  )
}

export default AppLayout
