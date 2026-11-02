import { useMemo, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import {
  Button,
  Card,
  Descriptions,
  Empty,
  Result,
  Space,
  Spin,
  Tag,
  Timeline,
  Typography,
} from 'antd'
import { ArrowLeftOutlined, ReloadOutlined } from '@ant-design/icons'
import { ticketApi, type TicketAction } from '../api/tickets'
import { buildingApi, roomApi } from '../api/dorm'
import {
  TICKET_ACTION,
  TICKET_PRIORITY,
  TICKET_STATUS,
  TICKET_STATUS_COLOR,
  type TicketFlow,
} from '../api/types'
import { fmtDate, fmtDateTime } from '../utils/format'
import { useAuth } from '../store/auth'
import TicketActionModal from '../components/tickets/TicketActionModal'
import { ticketActionsFor } from '../components/tickets/ticketActions'
import { useWsTopic } from '../utils/useWsTopic'

const FLOW_COLOR: Record<number, string> = {
  1: 'gold',
  2: 'blue',
  3: 'red',
  4: 'green',
  5: 'gray',
}

export default function TicketDetailPage() {
  const { id } = useParams<{ id: string }>()
  const ticketId = Number(id)
  const navigate = useNavigate()
  const { can } = useAuth()
  const [action, setAction] = useState<TicketAction | null>(null)

  const ticket = useQuery({
    queryKey: ['ticket', ticketId],
    queryFn: () => ticketApi.get(ticketId),
    enabled: Number.isFinite(ticketId),
  })
  const flows = useQuery({
    queryKey: ['ticket-flows', ticketId],
    queryFn: () => ticketApi.flows(ticketId),
    enabled: Number.isFinite(ticketId),
  })
  // 楼栋/房间只用来把 ID 翻成名字，失败不影响主信息展示
  const buildings = useQuery({ queryKey: ['buildings'], queryFn: buildingApi.list })
  const rooms = useQuery({ queryKey: ['rooms', { buildingId: undefined }], queryFn: () => roomApi.list({ size: 100 }) })

  // 同一工单被别人流转后实时刷新；topic 只允许订阅自己有权限看的工单
  const qc = useQueryClient()
  useWsTopic(Number.isFinite(ticketId) ? `ticket:${ticketId}` : null, (event) => {
    if (event.type === 'ticket') {
      qc.invalidateQueries({ queryKey: ['ticket', ticketId] })
      qc.invalidateQueries({ queryKey: ['ticket-flows', ticketId] })
      qc.invalidateQueries({ queryKey: ['tickets'] })
    }
  })

  const data = ticket.data

  /** 严格按状态机与权限码决定按钮，终态不出现任何流转按钮 */
  const actions = useMemo(() => (data ? ticketActionsFor(data.status, can) : []), [data, can])

  if (ticket.isLoading) {
    return (
      <div style={{ padding: 64, textAlign: 'center' }}>
        <Spin />
      </div>
    )
  }

  if (!data) {
    return (
      <Result
        status="404"
        title="工单不存在"
        subTitle="可能已被删除，或不在你的数据范围内"
        extra={
          <Button type="primary" onClick={() => navigate('/tickets')}>
            返回工单列表
          </Button>
        }
      />
    )
  }

  const buildingName = (bid: number | null) =>
    bid ? buildings.data?.find((b) => b.id === bid)?.building_name ?? `#${bid}` : '-'
  const roomName = (rid: number | null) =>
    rid ? rooms.data?.find((r) => r.id === rid)?.room_no ?? `#${rid}` : '-'

  const flowItems = (flows.data ?? []).map((f: TicketFlow) => ({
    color: f.to_status ? FLOW_COLOR[f.to_status] : 'gray',
    children: (
      <div>
        <Space size={8} wrap>
          <Typography.Text strong>{TICKET_ACTION[f.action] ?? f.action}</Typography.Text>
          <Typography.Text type="secondary">
            {(f.from_status ? TICKET_STATUS[f.from_status] : '—') +
              ' → ' +
              (f.to_status ? TICKET_STATUS[f.to_status] : '—')}
          </Typography.Text>
        </Space>
        <div>
          <Typography.Text type="secondary">
            {f.operator_name || `用户 ${f.operator_id ?? '-'}`} · {fmtDateTime(f.operate_time)}
          </Typography.Text>
        </div>
        {f.opinion && <div style={{ marginTop: 4 }}>意见：{f.opinion}</div>}
      </div>
    ),
  }))

  return (
    <>
      <div className="page-toolbar">
        <Button icon={<ArrowLeftOutlined />} onClick={() => navigate('/tickets')}>
          返回列表
        </Button>
        <div style={{ flex: 1 }} />
        <Space size={8} wrap>
          {actions.map((item) => (
            <Button
              key={item.action}
              type={item.primary ? 'primary' : 'default'}
              danger={item.danger}
              onClick={() => setAction(item.action)}
            >
              {item.label}
            </Button>
          ))}
          <Button
            icon={<ReloadOutlined />}
            loading={ticket.isFetching || flows.isFetching}
            onClick={() => {
              ticket.refetch()
              flows.refetch()
            }}
          >
            刷新
          </Button>
        </Space>
      </div>

      <Space direction="vertical" size={16} style={{ display: 'flex' }}>
        <Card
          size="small"
          title={
            <Space size={8} wrap>
              <Typography.Text strong style={{ fontSize: 16 }}>
                {data.title}
              </Typography.Text>
              <Tag color={TICKET_STATUS_COLOR[data.status]}>{TICKET_STATUS[data.status] ?? data.status}</Tag>
              <Tag color={data.priority >= 4 ? 'red' : data.priority === 3 ? 'orange' : 'default'}>
                {TICKET_PRIORITY[data.priority] ?? data.priority}
              </Tag>
            </Space>
          }
          extra={
            <Typography.Text type="secondary" copyable>
              {data.ticket_no}
            </Typography.Text>
          }
        >
          <Descriptions
            size="small"
            bordered
            column={{ xs: 1, sm: 1, md: 2, xl: 3 }}
            items={[
              { key: 'applicant', label: '申请人', children: data.applicant_name || `#${data.applicant_id}` },
              { key: 'submit', label: '提交时间', children: fmtDateTime(data.submit_time) },
              { key: 'expect', label: '期望完成', children: fmtDate(data.expect_date) },
              {
                key: 'handler',
                label: '当前处理人',
                children: data.current_handler_id ? `#${data.current_handler_id}` : '未派单',
              },
              { key: 'building', label: '楼栋', children: buildingName(data.target_building_id) },
              { key: 'room', label: '房间', children: roomName(data.target_room_id) },
              { key: 'location', label: '报修位置', children: data.repair_location || '-' },
              { key: 'category', label: '维修类别', children: data.repair_category || '-' },
              { key: 'finish', label: '完成时间', children: fmtDateTime(data.finish_time) },
              { key: 'due', label: '应完成时间', children: fmtDateTime(data.due_time) },
              { key: 'version', label: '数据版本', children: data.version },
            ]}
          />
        </Card>

        <Card size="small" title="报修内容">
          <Typography.Paragraph style={{ whiteSpace: 'pre-wrap', marginBottom: 0 }}>
            {data.content || '-'}
          </Typography.Paragraph>
        </Card>

        <Card
          size="small"
          title="流转记录"
          extra={<Typography.Text type="secondary">共 {(flows.data ?? []).length} 条</Typography.Text>}
        >
          {flows.isLoading ? (
            <Spin />
          ) : flowItems.length ? (
            <Timeline items={flowItems} />
          ) : (
            <Empty description="暂无流转记录" />
          )}
        </Card>
      </Space>

      <TicketActionModal ticket={data} action={action} onClose={() => setAction(null)} />
    </>
  )
}
