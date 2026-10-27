import { useQuery } from '@tanstack/react-query'
import { Alert, Card, Col, Descriptions, Row, Statistic, Tag, Typography } from 'antd'
import { buildingApi, roomApi, ticketApi } from '../api/dorm'
import { aiHealth, health } from '../api/system'
import { useAuth } from '../store/auth'

function StatusTag({ ok }: { ok: boolean }) {
  return <Tag color={ok ? 'green' : 'red'}>{ok ? '正常' : '不可用'}</Tag>
}

export default function DashboardPage() {
  const { user } = useAuth()

  const healthQuery = useQuery({
    queryKey: ['health', 'deep'],
    queryFn: async () => {
      try {
        return await health(true)
      } catch {
        return null
      }
    },
    retry: false,
  })

  const aiQuery = useQuery({
    queryKey: ['health', 'ai'],
    queryFn: async () => {
      try {
        return await aiHealth()
      } catch {
        return null
      }
    },
    retry: false,
  })

  const buildings = useQuery({ queryKey: ['buildings'], queryFn: buildingApi.list })
  const rooms = useQuery({ queryKey: ['rooms', {}], queryFn: () => roomApi.list({ size: 100 }) })
  const tickets = useQuery({ queryKey: ['tickets', {}], queryFn: () => ticketApi.list({ size: 100 }) })

  const checks = healthQuery.data?.checks ?? {}

  return (
    <>
      <Typography.Title level={5} style={{ marginTop: 0 }}>
        {user?.real_name || user?.username}，欢迎回来
      </Typography.Title>

      <Row gutter={16} style={{ marginBottom: 16 }}>
        <Col xs={12} md={6}>
          <Card>
            <Statistic title="楼栋" value={buildings.data?.length ?? 0} suffix="栋" loading={buildings.isLoading} />
          </Card>
        </Col>
        <Col xs={12} md={6}>
          <Card>
            <Statistic title="房间" value={rooms.data?.length ?? 0} suffix="间" loading={rooms.isLoading} />
          </Card>
        </Col>
        <Col xs={12} md={6}>
          <Card>
            <Statistic title="报修工单" value={tickets.data?.length ?? 0} suffix="单" loading={tickets.isLoading} />
          </Card>
        </Col>
        <Col xs={12} md={6}>
          <Card>
            <Statistic
              title="待审批工单"
              value={tickets.data?.filter((t) => t.status === 1).length ?? 0}
              suffix="单"
              loading={tickets.isLoading}
            />
          </Card>
        </Col>
      </Row>

      <Card title="依赖服务状态" size="small">
        {healthQuery.data ? (
          <Descriptions column={2} size="small">
            <Descriptions.Item label="MySQL">
              <StatusTag ok={!!checks.mysql} />
            </Descriptions.Item>
            <Descriptions.Item label="Redis">
              <StatusTag ok={!!checks.redis} />
            </Descriptions.Item>
            <Descriptions.Item label="Qdrant">
              <StatusTag ok={!!checks.qdrant} />
            </Descriptions.Item>
            <Descriptions.Item label="Ollama">
              <StatusTag ok={!!checks.ollama} />
            </Descriptions.Item>
          </Descriptions>
        ) : (
          <Alert type="warning" showIcon message="无法获取 /health?deep=1，请确认后端已启动" />
        )}
        {aiQuery.data && (
          <Typography.Paragraph type="secondary" style={{ marginTop: 12, marginBottom: 0 }}>
            AI 通道：qdrant {aiQuery.data.qdrant} / ollama {aiQuery.data.ollama}
          </Typography.Paragraph>
        )}
      </Card>
    </>
  )
}
