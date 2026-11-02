import { useMemo, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Button, Empty, Popconfirm, Select, Space, Table, Tag, Typography, message } from 'antd'
import type { ColumnsType } from 'antd/es/table'
import { PlusOutlined, ReloadOutlined } from '@ant-design/icons'
import { ticketApi } from '../api/tickets'
import { assignmentApi } from '../api/dorm'
import { TICKET_PRIORITY, TICKET_STATUS, TICKET_STATUS_COLOR } from '../api/types'
import type { Ticket } from '../api/types'
import { useAuth } from '../store/auth'
import { fmtDateTime } from '../utils/format'
import RepairFormModal from '../components/student/RepairFormModal'
import RepairDetailDrawer from '../components/student/RepairDetailDrawer'

/**
 * 我要报修。数据范围由后端按登录人过滤（scope=1 → applicant_id = 我），前端不传 userId。
 * `GET /tickets` 只返回 type=4（报修），无需再筛类型。
 */
export default function StudentRepairPage() {
  const { can } = useAuth()
  const [status, setStatus] = useState<number | undefined>()
  const [formOpen, setFormOpen] = useState(false)
  const [detailId, setDetailId] = useState<number | null>(null)

  const tickets = useQuery({
    queryKey: ['student-tickets'],
    queryFn: () => ticketApi.list({ size: 100 }),
  })

  const qc = useQueryClient()
  // 后端 cancel 的规则是「非终态即可」，这里只给待审(1)/通过(2) 开放，且必须带 version
  const cancel = useMutation({
    mutationFn: (t: Ticket) =>
      ticketApi.transition(t.id, 'cancel', { version: t.version, opinion: '学生主动撤销' }),
    onSuccess: () => {
      message.success('报修已撤销')
      qc.invalidateQueries({ queryKey: ['student-tickets'] })
    },
  })

  // 提交报修时把宿舍位置带给后端，宿管按楼栋筛选能看到
  const mine = useQuery({
    queryKey: ['student-self', 'assignment'],
    queryFn: assignmentApi.myAssignment,
    retry: false,
  })

  const rows = useMemo(
    () => (tickets.data ?? []).filter((t) => (status ? t.status === status : true)),
    [tickets.data, status],
  )

  const columns: ColumnsType<Ticket> = [
    { title: '单号', dataIndex: 'ticket_no', width: 150 },
    { title: '标题', dataIndex: 'title', ellipsis: true },
    {
      title: '位置',
      dataIndex: 'repair_location',
      width: 160,
      ellipsis: true,
      render: (v: string | null) => v || '-',
    },
    {
      title: '紧急程度',
      dataIndex: 'priority',
      width: 100,
      render: (v: number) => <Tag>{TICKET_PRIORITY[v] ?? v}</Tag>,
    },
    {
      title: '状态',
      dataIndex: 'status',
      width: 100,
      render: (v: number) => (
        <Tag color={TICKET_STATUS_COLOR[v] ?? 'default'}>{TICKET_STATUS[v] ?? v}</Tag>
      ),
    },
    {
      title: '提交时间',
      dataIndex: 'submit_time',
      width: 160,
      render: (v: string) => fmtDateTime(v),
    },
    {
      title: '操作',
      width: 150,
      render: (_, row) => (
        <Space size={0}>
          <Button type="link" size="small" onClick={() => setDetailId(row.id)}>
            详情
          </Button>
          {row.status === 1 || row.status === 2 ? (
            <Popconfirm
              title="确认撤销这条报修？"
              description="撤销后状态变为「取消」，不能再恢复。"
              okText="撤销"
              cancelText="再想想"
              onConfirm={() => cancel.mutate(row)}
            >
              <Button type="link" size="small" danger loading={cancel.isPending}>
                撤销
              </Button>
            </Popconfirm>
          ) : null}
        </Space>
      ),
    },
  ]

  return (
    <>
      <div className="page-toolbar">
        <Button
          type="primary"
          icon={<PlusOutlined />}
          disabled={!can('ticket:manage')}
          onClick={() => setFormOpen(true)}
        >
          提交报修
        </Button>
        <Select
          allowClear
          placeholder="按状态筛选"
          style={{ width: 140 }}
          value={status}
          onChange={setStatus}
          options={Object.entries(TICKET_STATUS).map(([k, label]) => ({
            value: Number(k),
            label,
          }))}
        />
        <Button icon={<ReloadOutlined />} onClick={() => tickets.refetch()}>
          刷新
        </Button>
        <Typography.Text type="secondary" style={{ fontSize: 12 }}>
          只显示你本人提交的报修
        </Typography.Text>
      </div>

      <Table
        size="middle"
        rowKey="id"
        loading={tickets.isLoading}
        dataSource={rows}
        columns={columns}
        locale={{
          emptyText: (
            <Empty
              image={Empty.PRESENTED_IMAGE_SIMPLE}
              description="还没有报修记录，点左上角「提交报修」发起第一条"
            />
          ),
        }}
        pagination={{ pageSize: 20, showSizeChanger: false, showTotal: (n) => `共 ${n} 条` }}
      />

      <RepairFormModal
        open={formOpen}
        target={
          mine.data
            ? {
                buildingId: mine.data.building_id,
                roomId: mine.data.room_id,
                bedId: mine.data.bed_id,
              }
            : undefined
        }
        onClose={() => setFormOpen(false)}
      />
      <RepairDetailDrawer ticketId={detailId} onClose={() => setDetailId(null)} />
    </>
  )
}
