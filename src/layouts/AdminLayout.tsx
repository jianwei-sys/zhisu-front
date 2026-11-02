import { Suspense, useMemo, type ReactNode } from 'react'
import { Avatar, Badge, Dropdown, Layout, Menu, Spin, Tag, Typography } from 'antd'
import {
  AppstoreOutlined,
  BuildOutlined,
  HomeOutlined,
  LogoutOutlined,
  MessageOutlined,
  ProfileOutlined,
  ReadOutlined,
  SafetyOutlined,
  TeamOutlined,
  ThunderboltOutlined,
  ToolOutlined,
  UserOutlined,
} from '@ant-design/icons'
import type { MenuProps } from 'antd'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Outlet, useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../store/auth'
import { notificationApi } from '../api/messages'
import { useWsTopic } from '../utils/useWsTopic'

const { Header, Sider, Content } = Layout

interface NavNode {
  key: string
  label: ReactNode
  icon?: ReactNode
  perm?: string
  children?: NavNode[]
}

/** 未读角标数据源：没有未读统计接口，只能拉 is_read=false 的列表取长度（上限 100） */
function buildNav(unreadCount: number): NavNode[] {
  return [
  { key: '/dashboard', icon: <AppstoreOutlined />, label: '概览' },
  { key: '/dorm/buildings', icon: <BuildOutlined />, label: '楼栋管理', perm: 'dorm:building:read' },
  { key: '/dorm/rooms', icon: <HomeOutlined />, label: '房间管理', perm: 'dorm:room:read' },
  { key: '/dorm/assignments', icon: <ProfileOutlined />, label: '住宿分配', perm: 'dorm:assignment:manage' },
  { key: '/tickets', icon: <ToolOutlined />, label: '报修工单', perm: 'ticket:read' },
  { key: '/rbac/roles', icon: <SafetyOutlined />, label: '权限管理', perm: 'sys:role:view' },
  {
    key: '/utility',
    icon: <ThunderboltOutlined />,
    label: '水电管理',
    children: [
      { key: '/utility/meters', label: '表计与抄表', perm: 'utility:read' },
      { key: '/utility/bills', label: '账单与缴费', perm: 'utility:read' },
      { key: '/utility/prices', label: '单价与阶梯', perm: 'utility:read' },
    ],
  },
  {
    key: '/messages',
    icon: <MessageOutlined />,
    label: '消息中心',
    children: [
      { key: '/messages/notices', label: '公告管理', perm: 'msg:read' },
      {
        key: '/messages/notifications',
        label: (
          <span>
            我的通知
            {unreadCount > 0 && (
              <Badge count={unreadCount} size="small" style={{ marginLeft: 8 }} />
            )}
          </span>
        ),
        perm: 'msg:read',
      },
      { key: '/messages/threads', label: '留言板', perm: 'msg:read' },
    ],
  },
  {
    key: '/org',
    icon: <TeamOutlined />,
    label: '组织档案',
    children: [
      { key: '/org/colleges', label: '学院', perm: 'college:read' },
      { key: '/org/classes', label: '班级', perm: 'class:read' },
      { key: '/org/students', label: '学生档案', perm: 'student:read' },
      { key: '/org/teachers', label: '教师档案', perm: 'teacher:read' },
    ],
  },
  {
    key: '/knowledge',
    icon: <ReadOutlined />,
    label: '知识库',
    children: [
      { key: '/knowledge/documents', label: '知识库文档', perm: 'kb:read' },
      { key: '/knowledge/categories', label: '知识库分类', perm: 'kb:read' },
      { key: '/ai/chat', label: 'AI 问答', perm: 'kb:read' },
    ],
  },
]
}

/** 按权限码裁剪菜单；父级在自己的子项全被裁掉时也隐藏 */
function filterNav(nodes: NavNode[], can: (perm: string) => boolean): NavNode[] {
  return nodes.flatMap((node) => {
    if (node.children?.length) {
      const children = filterNav(node.children, can)
      return children.length ? [{ ...node, children }] : []
    }
    return !node.perm || can(node.perm) ? [node] : []
  })
}

function collectLeafKeys(nodes: NavNode[]): string[] {
  return nodes.flatMap((node) => (node.children?.length ? collectLeafKeys(node.children) : [node.key]))
}

export default function AdminLayout() {
  const { user, signOut, can } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()

  const unreadQuery = useQuery({
    queryKey: ['notifications', 'unread-count'],
    queryFn: () => notificationApi.list({ is_read: false, size: 100 }),
    enabled: can('msg:read'),
    staleTime: 60_000,
  })
  const unreadCount = unreadQuery.data?.length ?? 0

  // 站内信实时到达：收到事件就失效通知列表，角标与「我的通知」页一起刷新
  const qc = useQueryClient()
  useWsTopic(user && can('msg:read') ? `user:${user.id}` : null, (event) => {
    if (event.type === 'notification') {
      qc.invalidateQueries({ queryKey: ['notifications'] })
    }
  })

  const nav = useMemo(() => buildNav(unreadCount), [unreadCount])
  const items = useMemo(() => filterNav(nav, can) as unknown as MenuProps['items'], [nav, can])

  // 取最长匹配，保证 /tickets/12 高亮到 /tickets，/utility/bills 不会被 /utility 抢走
  const selected = useMemo(() => {
    const leaves = collectLeafKeys(filterNav(nav, can))
    const hit = leaves
      .filter((key) => location.pathname === key || location.pathname.startsWith(`${key}/`))
      .sort((a, b) => b.length - a.length)[0]
    return hit ?? '/dashboard'
  }, [nav, can, location.pathname])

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
          defaultOpenKeys={['/utility', '/messages', '/org', '/knowledge']}
          items={items}
          onClick={({ key }) => {
            // 父级菜单只负责展开，不要跳到它自己的 key 上
            if (['/utility', '/messages', '/org', '/knowledge'].includes(key)) return
            navigate(key)
          }}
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
              {/* 权限判断走 permissions 数组，这里只做展示提示 */}
              {can('sys:role:manage') && <Tag color="blue">超管</Tag>}
            </span>
          </Dropdown>
        </Header>
        <Content style={{ margin: 16, padding: 16, background: '#fff', borderRadius: 8 }}>
          {/* 路由级懒加载：只在内容区显示 loading，布局不跟着闪 */}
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
      </Layout>
    </Layout>
  )
}
