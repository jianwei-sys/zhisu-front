import { useMemo } from 'react'
import { Avatar, Dropdown, Layout, Menu, Tag, Typography } from 'antd'
import {
  AppstoreOutlined,
  BuildOutlined,
  HomeOutlined,
  LogoutOutlined,
  ProfileOutlined,
  ToolOutlined,
  UserOutlined,
} from '@ant-design/icons'
import { Outlet, useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../store/auth'

const { Header, Sider, Content } = Layout

export default function AdminLayout() {
  const { user, signOut, can } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()

  const items = useMemo(() => {
    const all = [
      { key: '/dashboard', icon: <AppstoreOutlined />, label: '概览' },
      { key: '/dorm/buildings', icon: <BuildOutlined />, label: '楼栋管理', perm: 'dorm:building:read' },
      { key: '/dorm/rooms', icon: <HomeOutlined />, label: '房间管理', perm: 'dorm:room:read' },
      { key: '/dorm/assignments', icon: <ProfileOutlined />, label: '住宿分配', perm: 'dorm:assignment:manage' },
      { key: '/tickets', icon: <ToolOutlined />, label: '报修工单', perm: 'ticket:read' },
    ]
    return all.filter((item) => !item.perm || can(item.perm))
  }, [can])

  const selected = items.find((item) => location.pathname.startsWith(item.key))?.key ?? '/dashboard'

  return (
    <Layout style={{ minHeight: '100vh' }}>
      <Sider width={208} theme="dark" breakpoint="lg" collapsedWidth={64}>
        <div className="brand">
          <HomeOutlined />
          <span>智宿管理端</span>
        </div>
        <Menu
          theme="dark"
          mode="inline"
          selectedKeys={[selected]}
          items={items}
          onClick={({ key }) => navigate(key)}
        />
      </Sider>
      <Layout>
        <Header
          style={{
            background: '#fff',
            padding: '0 20px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
          }}
        >
          <Typography.Text type="secondary">
            高校宿舍综合管理 · 管理员端
          </Typography.Text>
          <Dropdown
            menu={{
              items: [{ key: 'logout', icon: <LogoutOutlined />, label: '退出登录' }],
              onClick: async ({ key }) => {
                if (key === 'logout') {
                  await signOut()
                  navigate('/login')
                }
              },
            }}
          >
            <span style={{ cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 8 }}>
              <Avatar size="small" icon={<UserOutlined />} />
              {user?.real_name || user?.username}
              {user?.username === 'it_admin' && <Tag color="blue">超管</Tag>}
            </span>
          </Dropdown>
        </Header>
        <Content style={{ margin: 16, padding: 16, background: '#fff', borderRadius: 8 }}>
          <Outlet />
        </Content>
      </Layout>
    </Layout>
  )
}
