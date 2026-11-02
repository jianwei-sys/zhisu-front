import { Button, Card, Space, Typography } from 'antd'
import {
  FileTextOutlined,
  ReadOutlined,
  ToolOutlined,
  UserAddOutlined,
  WalletOutlined,
} from '@ant-design/icons'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../store/auth'
import { useDashboardStats } from '../utils/useDashboardStats'
import OverviewStats from '../components/dashboard/OverviewStats'
import SystemHealth from '../components/dashboard/SystemHealth'
import { fmtDate } from '../utils/format'

export default function DashboardPage() {
  const { user, can } = useAuth()
  const navigate = useNavigate()
  const stats = useDashboardStats()

  const shortcuts = [
    { perm: 'dorm:assignment:manage', label: '办理入住', icon: <UserAddOutlined />, to: '/dorm/assignments' },
    { perm: 'ticket:read', label: '报修工单', icon: <ToolOutlined />, to: '/tickets' },
    { perm: 'utility:read', label: '账单与缴费', icon: <WalletOutlined />, to: '/utility/bills' },
    { perm: 'msg:read', label: '公告管理', icon: <FileTextOutlined />, to: '/messages/notices' },
    { perm: 'kb:read', label: '知识库', icon: <ReadOutlined />, to: '/knowledge/documents' },
  ].filter((item) => can(item.perm))

  return (
    <>
      <Space style={{ width: '100%', justifyContent: 'space-between', marginBottom: 4 }}>
        <Typography.Title level={5} style={{ margin: 0 }}>
          {user?.real_name || user?.username}，欢迎回来
        </Typography.Title>
        <Typography.Text type="secondary">{fmtDate(new Date().toISOString())}</Typography.Text>
      </Space>
      <Typography.Paragraph type="secondary" style={{ fontSize: 12 }}>
        这页的数字是实时拉接口算出来的，切换页面回来会重新校验一次。
      </Typography.Paragraph>

      <OverviewStats stats={stats.data} loading={stats.isLoading} />

      {shortcuts.length > 0 && (
        <Card size="small" title="常用入口" style={{ marginBottom: 16 }}>
          <Space wrap>
            {shortcuts.map((item) => (
              <Button key={item.to} icon={item.icon} onClick={() => navigate(item.to)}>
                {item.label}
              </Button>
            ))}
          </Space>
        </Card>
      )}

      <SystemHealth />
    </>
  )
}
