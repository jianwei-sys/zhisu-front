import { useQuery } from '@tanstack/react-query'
import { Descriptions, Drawer, Empty, Space, Spin, Tag, Timeline, Typography } from 'antd'
import { ticketApi } from '../../api/tickets'
import {
  TICKET_ACTION,
  TICKET_PRIORITY,
  TICKET_STATUS,
  TICKET_STATUS_COLOR,
  TICKET_TYPE,
} from '../../api/types'
import { fmtDateTime } from '../../utils/format'

interface Props {
  ticketId: number | null
  onClose: () => void
}

/** 我的报修详情：工单信息 + 处理流程（只读，学生不能流转工单） */
export default function RepairDetailDrawer({ ticketId, onClose }: Props) {
  const ticket = useQuery({
    queryKey: ['student-ticket', ticketId],
    queryFn: () => ticketApi.get(ticketId as number),
    enabled: !!ticketId,
  })

  const flows = useQuery({
    queryKey: ['ticket-flows', ticketId],
    queryFn: () => ticketApi.flows(ticketId as number),
    enabled: !!ticketId,
  })

  const data = ticket.data

  return (
    <Drawer open={!!ticketId} onClose={onClose} width={560} title="报修详情" destroyOnClose>
      {ticket.isLoading ? (
        <div style={{ padding: 48, textAlign: 'center' }}>
          <Spin />
        </div>
      ) : !data ? (
        <Empty description="工单不存在或已在别处删除" />
      ) : (
        <>
          <Space style={{ marginBottom: 8 }} wrap>
            <Tag color={TICKET_STATUS_COLOR[data.status] ?? 'default'}>
              {TICKET_STATUS[data.status] ?? data.status}
            </Tag>
            <Tag>{TICKET_PRIORITY[data.priority] ?? data.priority}优先级</Tag>
            <Typography.Text type="secondary">{data.ticket_no}</Typography.Text>
          </Space>

          <Typography.Title level={5} style={{ marginTop: 0 }}>
            {data.title}
          </Typography.Title>
          <Typography.Paragraph style={{ whiteSpace: 'pre-wrap' }}>{data.content}</Typography.Paragraph>

          <Descriptions size="small" column={2} bordered style={{ marginBottom: 16 }}>
            <Descriptions.Item label="类型">
              {TICKET_TYPE[data.type] ?? data.type}
            </Descriptions.Item>
            <Descriptions.Item label="提交时间">{fmtDateTime(data.submit_time)}</Descriptions.Item>
            <Descriptions.Item label="故障类别">{data.repair_category || '-'}</Descriptions.Item>
            <Descriptions.Item label="报修位置">{data.repair_location || '-'}</Descriptions.Item>
            <Descriptions.Item label="期望日期">{data.expect_date || '-'}</Descriptions.Item>
            <Descriptions.Item label="完工时间">{fmtDateTime(data.finish_time)}</Descriptions.Item>
          </Descriptions>

          <Typography.Text strong>处理流程</Typography.Text>
          <div style={{ marginTop: 12 }}>
            {flows.isLoading ? (
              <Spin />
            ) : (flows.data?.length ?? 0) === 0 ? (
              <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="暂无流转记录" />
            ) : (
              <Timeline
                items={(flows.data ?? []).map((f) => ({
                  color: f.to_status === 4 ? 'green' : f.to_status === 3 ? 'red' : 'blue',
                  children: (
                    <div>
                      <div>
                        <Typography.Text strong>
                          {TICKET_ACTION[f.action] ?? f.action}
                        </Typography.Text>
                        <Typography.Text type="secondary" style={{ marginLeft: 8, fontSize: 12 }}>
                          {fmtDateTime(f.operate_time)}
                        </Typography.Text>
                      </div>
                      <Typography.Text type="secondary" style={{ fontSize: 12 }}>
                        操作人：{f.operator_name || `#${f.operator_id ?? '-'}`}
                        {f.from_status !== null && f.to_status !== null
                          ? ` · ${TICKET_STATUS[f.from_status] ?? f.from_status} → ${TICKET_STATUS[f.to_status] ?? f.to_status}`
                          : ''}
                      </Typography.Text>
                      {f.opinion && (
                        <div style={{ marginTop: 4, fontSize: 13 }}>意见：{f.opinion}</div>
                      )}
                    </div>
                  ),
                }))}
              />
            )}
          </div>
        </>
      )}
    </Drawer>
  )
}
