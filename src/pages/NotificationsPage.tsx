import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Badge, Button, Input, Popconfirm, Select, Space, Table, Tag, Typography, message } from 'antd'
import { CheckOutlined, ReloadOutlined, SendOutlined } from '@ant-design/icons'
import type { ColumnsType } from 'antd/es/table'
import { notificationApi } from '../api/messages'
import type { Notification } from '../api/types'
import { fmtDateTime } from '../utils/format'
import { useDebounced } from '../utils/useDebounced'
import { useAuth } from '../store/auth'
import SendNotificationModal from '../components/messages/SendNotificationModal'

const LOAD_SIZE = 100

export default function NotificationsPage() {
  const qc = useQueryClient()
  const { can } = useAuth()
  const [isRead, setIsRead] = useState<boolean | undefined>()
  const [eventType, setEventType] = useState('')
  const debouncedType = useDebounced(eventType)
  const [sendOpen, setSendOpen] = useState(false)

  const list = useQuery({
    queryKey: ['notifications', { isRead, eventType: debouncedType }],
    queryFn: () =>
      notificationApi.list({
        is_read: isRead,
        event_type: debouncedType.trim() || undefined,
        size: LOAD_SIZE,
      }),
  })

  const invalidate = () => qc.invalidateQueries({ queryKey: ['notifications'] })

  const markRead = useMutation({
    mutationFn: (id: number) => notificationApi.markRead(id),
    onSuccess: () => {
      message.success('已标为已读')
      invalidate()
    },
  })

  const markAll = useMutation({
    mutationFn: () => notificationApi.markAllRead(),
    onSuccess: () => {
      message.success('全部标为已读')
      invalidate()
    },
  })

  const remove = useMutation({
    mutationFn: (id: number) => notificationApi.remove(id),
    onSuccess: () => {
      message.success('已删除')
      invalidate()
    },
  })

  const rows = list.data ?? []
  const unread = rows.filter((r) => !r.is_read).length

  const columns: ColumnsType<Notification> = [
    {
      title: '标题',
      dataIndex: 'title',
      ellipsis: true,
      render: (v: string, row) => (
        <Space size={6}>
          {!row.is_read && <Badge status="processing" />}
          <Typography.Text strong={!row.is_read}>{v}</Typography.Text>
        </Space>
      ),
    },
    {
      title: '事件类型',
      dataIndex: 'event_type',
      width: 120,
      render: (v: string) => <Tag>{v}</Tag>,
    },
    {
      title: '内容',
      dataIndex: 'content',
      ellipsis: true,
      render: (v: string | null) => v || '-',
    },
    {
      title: '关联',
      width: 140,
      render: (_, row) =>
        row.biz_type || row.biz_id ? (
          <Typography.Text type="secondary">
            {row.biz_type ?? '-'}
            {row.biz_id ? ` #${row.biz_id}` : ''}
          </Typography.Text>
        ) : (
          '-'
        ),
    },
    { title: '渠道', dataIndex: 'channel', width: 90, render: (v: string | null) => v || '-' },
    {
      title: '状态',
      dataIndex: 'is_read',
      width: 90,
      render: (v: boolean) => (v ? <Tag>已读</Tag> : <Tag color="blue">未读</Tag>),
    },
    { title: '时间', dataIndex: 'create_time', width: 150, render: (v: string) => fmtDateTime(v) },
    {
      title: '操作',
      width: 150,
      render: (_, row) => (
        <Space size={0}>
          {!row.is_read && (
            <Button type="link" size="small" onClick={() => markRead.mutate(row.id)}>
              标为已读
            </Button>
          )}
          {can('msg:send') && (
            <Popconfirm title="确认删除该通知？" onConfirm={() => remove.mutate(row.id)}>
              <Button type="link" size="small" danger>
                删除
              </Button>
            </Popconfirm>
          )}
        </Space>
      ),
    },
  ]

  return (
    <>
      <div className="page-toolbar">
        <Select
          allowClear
          placeholder="按阅读状态筛选"
          style={{ width: 150 }}
          value={isRead}
          onChange={setIsRead}
          options={[
            { value: false, label: '未读' },
            { value: true, label: '已读' },
          ]}
        />
        <Input
          allowClear
          placeholder="按事件类型筛选，如 ticket"
          style={{ width: 200 }}
          value={eventType}
          onChange={(e) => setEventType(e.target.value)}
        />
        <Button
          icon={<CheckOutlined />}
          loading={markAll.isPending}
          disabled={!unread}
          onClick={() => markAll.mutate()}
        >
          全部标为已读
        </Button>
        {can('msg:send') && (
          <Button icon={<SendOutlined />} onClick={() => setSendOpen(true)}>
            发站内信
          </Button>
        )}
        <Button icon={<ReloadOutlined />} loading={list.isFetching} onClick={() => list.refetch()}>
          刷新
        </Button>
        {rows.length >= LOAD_SIZE && (
          <Typography.Text type="secondary" style={{ alignSelf: 'center' }}>
            已加载最多 {LOAD_SIZE} 条
          </Typography.Text>
        )}
      </div>

      <Table
        rowKey="id"
        size="middle"
        loading={list.isLoading}
        columns={columns}
        dataSource={rows}
        pagination={{
          pageSize: 20,
          showSizeChanger: false,
          showTotal: (total) => `共 ${total} 条，其中未读 ${unread} 条`,
        }}
      />

      <SendNotificationModal open={sendOpen} onClose={() => setSendOpen(false)} />
    </>
  )
}
