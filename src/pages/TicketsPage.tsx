import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { Button, Input, Select, Space, Table, Tag, Typography } from 'antd'
import { ReloadOutlined } from '@ant-design/icons'
import type { ColumnsType } from 'antd/es/table'
import { ticketApi, type TicketAction } from '../api/tickets'
import { fetchAllPages } from '../api/paging'
import { TICKET_PRIORITY, TICKET_STATUS, TICKET_STATUS_COLOR, type Ticket } from '../api/types'
import { fmtDateTime } from '../utils/format'
import { useDebounced } from '../utils/useDebounced'
import { useAuth } from '../store/auth'
import TicketActionModal from '../components/tickets/TicketActionModal'
import { ticketActionsFor } from '../components/tickets/ticketActions'

/**
 * 后端 `GET /tickets` 只接受 page/size，会忽略 status（规格 12.2），
 * 所以筛选只能在客户端做。策略：
 * - 默认（无筛选）：只取最近 100 条，快。
 * - 一旦选了状态或输入关键字：逐页取到 1000 条为止再筛，避免「只在前 100 条里搜」。
 */
const LOAD_SIZE = 100

export default function TicketsPage() {
  const { can } = useAuth()
  const navigate = useNavigate()
  const [status, setStatus] = useState<number | undefined>()
  const [keyword, setKeyword] = useState('')
  const debouncedKeyword = useDebounced(keyword)
  const [action, setAction] = useState<TicketAction | null>(null)
  const [current, setCurrent] = useState<Ticket | null>(null)

  const filtering = status !== undefined || !!debouncedKeyword.trim()

  const list = useQuery({
    queryKey: ['tickets', { filtering, status, kw: debouncedKeyword }],
    queryFn: async () => {
      if (!filtering) {
        const page = await ticketApi.list({ page: 1, size: LOAD_SIZE })
        return { rows: page, truncated: false }
      }
      return fetchAllPages((p) => ticketApi.list(p))
    },
  })

  const rows = list.data?.rows ?? []
  const truncated = list.data?.truncated ?? false

  const filtered = useMemo(() => {
    const kw = debouncedKeyword.trim().toLowerCase()
    return rows.filter((row) => {
      if (status !== undefined && row.status !== status) return false
      if (!kw) return true
      return (
        row.ticket_no.toLowerCase().includes(kw) ||
        row.title.toLowerCase().includes(kw) ||
        (row.applicant_name ?? '').toLowerCase().includes(kw)
      )
    })
  }, [rows, status, debouncedKeyword])

  const columns: ColumnsType<Ticket> = [
    {
      title: '工单号',
      dataIndex: 'ticket_no',
      width: 170,
      render: (v: string, row) => (
        <Typography.Link onClick={() => navigate(`/tickets/${row.id}`)}>{v}</Typography.Link>
      ),
    },
    { title: '标题', dataIndex: 'title', ellipsis: true },
    {
      title: '优先级',
      dataIndex: 'priority',
      width: 90,
      render: (v: number) => (
        <Tag color={v >= 4 ? 'red' : v === 3 ? 'orange' : 'default'}>{TICKET_PRIORITY[v] ?? v}</Tag>
      ),
    },
    {
      title: '状态',
      dataIndex: 'status',
      width: 90,
      render: (v: number) => <Tag color={TICKET_STATUS_COLOR[v]}>{TICKET_STATUS[v] ?? v}</Tag>,
    },
    { title: '申请人', dataIndex: 'applicant_name', width: 110, render: (v) => v || '-' },
    { title: '提交时间', dataIndex: 'submit_time', width: 150, render: (v: string) => fmtDateTime(v) },
    {
      title: '操作',
      width: 210,
      render: (_, row) => {
        const quick = ticketActionsFor(row.status, can)
        return (
          <Space size={0} wrap>
            <Button type="link" size="small" onClick={() => navigate(`/tickets/${row.id}`)}>
              详情
            </Button>
            {quick.map((item) => (
              <Button
                key={item.action}
                type="link"
                size="small"
                danger={item.danger}
                onClick={() => {
                  setCurrent(row)
                  setAction(item.action)
                }}
              >
                {item.label}
              </Button>
            ))}
          </Space>
        )
      },
    },
  ]

  return (
    <>
      <div className="page-toolbar">
        <Select
          allowClear
          placeholder="按状态筛选"
          style={{ width: 160 }}
          value={status}
          onChange={setStatus}
          options={Object.entries(TICKET_STATUS).map(([k, label]) => ({ value: Number(k), label }))}
        />
        <Input
          allowClear
          placeholder="搜工单号 / 标题 / 申请人"
          style={{ width: 240 }}
          value={keyword}
          onChange={(e) => setKeyword(e.target.value)}
        />
        <Button
          icon={<ReloadOutlined />}
          loading={list.isFetching}
          onClick={() => list.refetch()}
        >
          刷新
        </Button>
        <Typography.Text type="secondary" style={{ alignSelf: 'center' }}>
          {filtering
            ? truncated
              ? `筛选范围内最多加载 1000 条，结果可能不全`
              : `已加载 ${rows.length} 条用于筛选`
            : `默认显示最近 ${LOAD_SIZE} 单，筛选时会自动加载更多`}
        </Typography.Text>
      </div>

      <Table
        rowKey="id"
        size="middle"
        loading={list.isLoading}
        columns={columns}
        dataSource={filtered}
        pagination={{
          pageSize: 20,
          showSizeChanger: false,
          showTotal: (total) => `共 ${total} 条`,
        }}
      />

      <TicketActionModal ticket={current} action={action} onClose={() => setAction(null)} />
    </>
  )
}
