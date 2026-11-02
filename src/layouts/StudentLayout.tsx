import { Suspense, useMemo } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Avatar, Badge, Dropdown, Layout, Menu, Spin, Tag, Typography } from 'antd'
import {
  AlertOutlined,
  HomeOutlined,
  IdcardOutlined,
  LogoutOutlined,
  MessageOutlined,
  RobotOutlined,
  UserOutlined,
  WalletOutlined,
} from '@ant-design/icons'
import type { MenuProps } from 'antd'
import { Outlet, useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../store/auth'
import { notificationApi } from '../api/messages'

const { Header, Content } = Layout

interface NavItem {
  key: string
  icon: React.ReactNode
  label: string
  perm?: string
}

const NAV: NavItem[] = [
  { key: '/student/profile', icon: <IdcardOutlined />, label: '我的档案', perm: 'student:read' },
  { key: '/student/dorm', icon: <HomeOutlined />, label: '我的宿舍' },
  { key: '/student/repair', icon: <AlertOutlined />, label: '我要报修', perm: 'ticket:read' },
  { key: '/student/bills', icon: <WalletOutlined />, label: '我的账单', perm: 'utility:read' },
  { key: '/student/messages', icon: <MessageOutlined />, label: '消息中心', perm: 'msg:read' },
  { key: '/student/ai', icon: <RobotOutlined />, label: 'AI 问答', perm: 'kb:read' },
]

/** 学生端：顶部导航，不复用管理端侧边栏；菜单按权限码过滤，没开权限的入口不显示 */
export default function StudentLayout() {
  const { user, signOut, can } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()

  const items = useMemo(
    () => NAV.filter((n) => !n.perm || can(n.perm)),
    [can],
  )

  const unread = useQuery({
    queryKey: ['student-notifications'],
    queryFn: () => notificationApi.list({ size: 100 }),
    enabled: can('msg:read'),
    staleTime: 30_000,
  })
  const unreadCount = (unread.data ?? []).filter((n) => !n.is_read).length

  const selected =
    items
      .map((n) => n.key)
      .filter((key) => location.pathname === key || location.pathname.startsWith(`${key}/`))
      .sort((a, b) => b.length - a.length)[0] ?? '/student/profile'

  const menuItems = items.map((n) => ({
    key: n.key,
    icon: n.icon,
    label:
      n.key === '/student/messages' && unreadCount > 0 ? (
        <span>
          {n.label}
          <Badge count={unreadCount} size="small" style={{ marginLeft: 6 }} />
        </span>
      ) : (
        n.label
      ),
  })) as MenuProps['items']

  return (
    <Layout style={{ minHeight: '100vh', background: '#f5f5f5' }}>
      <Header
        style={{
          background: '#fff',
          padding: '0 20px',
          display: 'flex',
          alignItems: 'center',
          gap: 24,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 600 }}>
          <HomeOutlined />
          <span>智宿 · 学生端</span>
        </div>
        <Menu
          mode="horizontal"
          selectedKeys={[selected]}
          items={menuItems}
          style={{ flex: 1, borderBottom: 'none' }}
          onClick={({ key }) => navigate(key)}
        />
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
            <Tag color="blue">学生</Tag>
          </span>
        </Dropdown>
      </Header>
      <Content style={{ margin: 16, padding: 16, background: '#fff', borderRadius: 8 }}>
        <Suspense
          fallback={
            <div style={{ padding: 48, textAlign: 'center' }}>
              <Spin />
            </div>
          }
        >
          <Outlet />
        </Suspense>
      </Content>
      <div style={{ textAlign: 'center', paddingBottom: 16 }}>
        <Typography.Text type="secondary" style={{ fontSize: 12 }}>
          看不到的入口说明当前账号还没有对应权限，需要管理员在「权限管理」里给「学生」角色开通
        </Typography.Text>
      </div>
    </Layout>
  )
}
