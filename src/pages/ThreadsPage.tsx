import { useMemo, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Button, Input, InputNumber, Popconfirm, Select, Space, Table, Tag, Typography, message } from 'antd'
import { ReloadOutlined } from '@ant-design/icons'
import type { ColumnsType } from 'antd/es/table'
import { threadApi } from '../api/messages'
import { THREAD_STATUS, THREAD_STATUS_COLOR, type MsgThread } from '../api/types'
import { fmtDateTime } from '../utils/format'
import { useDebounced } from '../utils/useDebounced'
import { useAuth } from '../store/auth'
import ThreadDetailDrawer from '../components/messages/ThreadDetailDrawer'

const LOAD_SIZE = 100

export default function ThreadsPage() {
  const qc = useQueryClient()
  const { can } = useAuth()
  const [category, setCategory] = useState<number | undefined>()
  const [status, setStatus] = useState<number | undefined>()
  const [keyword, setKeyword] = useState('')
  const debounced = useDebounced(keyword)
  const [activeId, setActiveId] = useState<number | null>(null)

  const threads = useQuery({
    queryKey: ['threads', { category, status }],
    queryFn: () => threadApi.list({ category, status, size: LOAD_SIZE }),
  })

  const remove = useMutation({
    mutationFn: (id: number) => threadApi.remove(id),
    onSuccess: () => {
      message.success('留言已删除')
      qc.invalidateQueries({ queryKey: ['threads'] })
    },
  })

  const rows = threads.data ?? []
  const filtered = useMemo(() => {
    const kw = debounced.trim().toLowerCase()
    if (!kw) return rows
    return rows.filter(
      (r) =>
        r.title.toLowerCase().includes(kw) ||
        r.thread_no.toLowerCase().includes(kw) ||
        (r.publisher_name ?? '').toLowerCase().includes(kw),
    )
  }, [rows, debounced])

  const columns: ColumnsType<MsgThread> = [
    {
      title: '标题',
      dataIndex: 'title',
      ellipsis: true,
      render: (v: string, row) => (
        <Space size={4}>
          {row.is_urgent && <Tag color="red">紧急</Tag>}
          {!row.is_public && <Tag>仅内部</Tag>}
          <Typography.Link onClick={() => setActiveId(row.id)}>{v}</Typography.Link>
        </Space>
      ),
    },
    { title: '编号', dataIndex: 'thread_no', width: 150 },
    {
      title: '分类',
      dataIndex: 'category',
      width: 80,
      render: (v: number) => `#${v}`,
    },
    {
      title: '状态',
      dataIndex: 'status',
      width: 100,
      render: (v: number) => <Tag color={THREAD_STATUS_COLOR[v]}>{THREAD_STATUS[v] ?? v}</Tag>,
    },
    { title: '发布人', dataIndex: 'publisher_name', width: 110, render: (v: string | null) => v || '-' },
    {
      title: '处理人',
      dataIndex: 'handler_id',
      width: 90,
      render: (v: number | null) => (v ? `#${v}` : '-'),
    },
    { title: '回复数', dataIndex: 'reply_count', width: 80, align: 'right' },
    {
      title: '最后回复',
      dataIndex: 'last_reply_time',
      width: 150,
      render: (v: string | null) => fmtDateTime(v),
    },
    { title: '创建时间', dataIndex: 'create_time', width: 150, render: (v: string) => fmtDateTime(v) },
    {
      title: '操作',
      width: 140,
      render: (_, row) => (
        <Space size={0}>
          <Button type="link" size="small" onClick={() => setActiveId(row.id)}>
            查看
          </Button>
          {can('msg:send') && (
            <Popconfirm title="确认删除该留言？" onConfirm={() => remove.mutate(row.id)}>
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
        <InputNumber
          min={1}
          precision={0}
          placeholder="分类编号"
          style={{ width: 120 }}
          value={category}
          onChange={(v) => setCategory(v ?? undefined)}
        />
        <Select
          allowClear
          placeholder="按状态筛选"
          style={{ width: 140 }}
          value={status}
          onChange={setStatus}
          options={Object.entries(THREAD_STATUS).map(([k, label]) => ({
            value: Number(k),
            label,
          }))}
        />
        <Input
          allowClear
          placeholder="搜标题 / 编号 / 发布人"
          style={{ width: 220 }}
          value={keyword}
          onChange={(e) => setKeyword(e.target.value)}
        />
        <Typography.Text type="secondary" style={{ alignSelf: 'center' }}>
          分类编号由后端自由填写，暂无枚举定义
        </Typography.Text>
        <Button icon={<ReloadOutlined />} loading={threads.isFetching} onClick={() => threads.refetch()}>
          刷新
        </Button>
      </div>

      <Table
        rowKey="id"
        size="middle"
        loading={threads.isLoading}
        columns={columns}
        dataSource={filtered}
        scroll={{ x: 1250 }}
        pagination={{
          pageSize: 20,
          showSizeChanger: false,
          showTotal: (total) => `共 ${total} 条（已加载 ${rows.length} 条）`,
        }}
      />

      <ThreadDetailDrawer threadId={activeId} onClose={() => setActiveId(null)} />
    </>
  )
}
