import { Alert, Card, Col, Progress, Row, Space, Statistic, Tooltip, Typography } from 'antd'
import type { DashboardStats } from '../../utils/useDashboardStats'
import { fmtMoney } from '../../utils/format'

interface Props {
  stats?: DashboardStats
  loading: boolean
}

function Money({ title, value, color }: { title: string; value?: number | null; color?: string }) {
  return (
    <Statistic
      title={title}
      value={value === null || value === undefined ? '-' : fmtMoney(value)}
      prefix={value === null || value === undefined ? undefined : '¥'}
      valueStyle={color ? { color } : undefined}
    />
  )
}

/** 概览的数据卡片。缺权限或加载失败的板块显示「—」，不显示误导性的 0 */
export default function OverviewStats({ stats, loading }: Props) {
  const beds = stats?.beds ?? null
  const bedRate = beds && beds.total > 0 ? Math.round((beds.used / beds.total) * 1000) / 10 : null
  const ticketTotal =
    stats?.tickets === null || stats?.tickets === undefined
      ? null
      : stats.tickets.pending + stats.tickets.processing
  const missing = stats?.missing ?? []

  return (
    <>
      {stats?.truncated && (
        <Alert
          type="warning"
          showIcon
          style={{ marginBottom: 12 }}
          message="统计达到翻页上限（每类最多 1000 条），数字只保证是下限"
          description="数据量继续增长后需要后端提供统计接口，否则概览只能给近似值。"
        />
      )}
      {missing.length > 0 && (
        <Alert
          type="info"
          showIcon
          style={{ marginBottom: 12 }}
          message={`以下板块没有数据，显示为「—」：${missing.join('、')}`}
          description="可能是当前账号缺少对应权限，或者该接口请求失败。"
        />
      )}

      <Row gutter={[16, 16]} style={{ marginBottom: 16 }}>
        <Col xs={24} sm={12} lg={6}>
          <Card>
            <Statistic
              title="房间总数"
              value={stats?.rooms ?? '-'}
              suffix="间"
              loading={loading}
            />
            <Typography.Text type="secondary" style={{ fontSize: 12 }}>
              共 {stats?.buildings ?? '—'} 栋楼
            </Typography.Text>
          </Card>
        </Col>

        <Col xs={24} sm={12} lg={6}>
          <Card>
            <Tooltip title="床位使用率，来源：房间的 bed_used / bed_total（后端维护）">
              <Typography.Text type="secondary">床位使用率</Typography.Text>
            </Tooltip>
            <Progress
              percent={bedRate ?? 0}
              status={bedRate === null ? 'normal' : bedRate >= 95 ? 'exception' : 'normal'}
              format={() => (bedRate === null ? '—' : `${bedRate}%`)}
              strokeColor={bedRate === null ? '#d9d9d9' : undefined}
            />
            <Typography.Text type="secondary" style={{ fontSize: 12 }}>
              {beds ? `已住 ${beds.used} / 共 ${beds.total} 床` : '已住 — / 共 — 床'}
            </Typography.Text>
          </Card>
        </Col>

        <Col xs={24} sm={12} lg={6}>
          <Card>
            <Statistic
              title="在住学生"
              value={stats?.residents ?? '-'}
              suffix="人"
              loading={loading}
            />
            <Typography.Text type="secondary" style={{ fontSize: 12 }}>
              状态为「在住」的住宿记录
            </Typography.Text>
          </Card>
        </Col>

        <Col xs={24} sm={12} lg={6}>
          <Card>
            <Statistic
              title="待处理工单"
              value={ticketTotal ?? '-'}
              suffix="张"
              loading={loading}
              valueStyle={ticketTotal ? { color: '#fa8c16' } : undefined}
            />
            <Typography.Text type="secondary" style={{ fontSize: 12 }}>
              待审 {stats?.tickets?.pending ?? '—'} · 处理中 {stats?.tickets?.processing ?? '—'}
            </Typography.Text>
          </Card>
        </Col>
      </Row>

      <Card size="small" title="账单概览" loading={loading} style={{ marginBottom: 16 }}>
        <Row gutter={16}>
          <Col xs={24} sm={8}>
            <Money title="应收合计" value={stats?.bills?.payable} />
          </Col>
          <Col xs={24} sm={8}>
            <Money title="已收合计" value={stats?.bills?.paid} color="#389e0d" />
          </Col>
          <Col xs={24} sm={8}>
            <Space direction="vertical" size={0}>
              <Money title="待收金额" value={stats?.bills?.unsettledAmount} color="#cf1322" />
              <Typography.Text type="secondary" style={{ fontSize: 12 }}>
                未结清 {stats?.bills?.unsettled ?? '—'} 笔
              </Typography.Text>
            </Space>
          </Col>
        </Row>
      </Card>
    </>
  )
}
