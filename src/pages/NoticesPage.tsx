import { useMemo, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Button, Input, Popconfirm, Select, Space, Table, Tag, Typography, message } from 'antd'
import { PlusOutlined, ReloadOutlined } from '@ant-design/icons'
import type { ColumnsType } from 'antd/es/table'
import { buildingApi } from '../api/dorm'
import { noticeApi } from '../api/messages'
import { rbacApi } from '../api/rbac'
import {
  DATA_SCOPE_ALL,
  NOTICE_PUBLISH_STATUS,
  NOTICE_TYPE,
  type Notice,
} from '../api/types'
import { fmtDateTime } from '../utils/format'
import { useDebounced } from '../utils/useDebounced'
import { useAuth } from '../store/auth'
import NoticeModal from '../components/messages/NoticeModal'

const LOAD_SIZE = 100

const STATUS_COLOR: Record<number, string> = { 1: 'default', 2: 'green', 3: 'orange' }

export default function NoticesPage() {
  const qc = useQueryClient()
  const { can } = useAuth()
  const [noticeType, setNoticeType] = useState<number | undefined>()
  const [publishStatus, setPublishStatus] = useState<number | undefined>()
  const [keyword, setKeyword] = useState('')
  const debounced = useDebounced(keyword)
  const [modalOpen, setModalOpen] = useState(false)
  const [editing, setEditing] = useState<Notice | null>(null)

  const me = useQuery({
    queryKey: ['me-permissions'],
    queryFn: rbacApi.mePermissions,
    staleTime: 5 * 60_000,
  })
  const buildings = useQuery({ queryKey: ['buildings'], queryFn: buildingApi.list })

  // 数据范围决定能不能发全校公告、以及状态筛选是否有效（后端只对 scope=5 应用该参数）
  const isAdmin = (me.data?.data_scope ?? 0) >= DATA_SCOPE_ALL

  const notices = useQuery({
    queryKey: ['notices', { noticeType, publishStatus }],
    queryFn: () =>
      noticeApi.list({
        notice_type: noticeType,
        publish_status: isAdmin ? publishStatus : undefined,
        size: LOAD_SIZE,
      }),
  })

  const invalidate = () => qc.invalidateQueries({ queryKey: ['notices'] })

  const transition = useMutation({
    mutationFn: ({ id, action }: { id: number; action: 'publish' | 'unpublish' }) =>
      action === 'publish' ? noticeApi.publish(id) : noticeApi.unpublish(id),
    onSuccess: (_, vars) => {
      message.success(vars.action === 'publish' ? '已发布' : '已下架，可编辑后重新发布')
      invalidate()
    },
  })

  const remove = useMutation({
    mutationFn: (id: number) => noticeApi.remove(id),
    onSuccess: () => {
      message.success('公告已删除')
      invalidate()
    },
  })

  const rows = notices.data ?? []
  const filtered = useMemo(() => {
    const kw = debounced.trim().toLowerCase()
    if (!kw) return rows
    return rows.filter(
      (r) => r.title.toLowerCase().includes(kw) || r.content.toLowerCase().includes(kw),
    )
  }, [rows, debounced])

  const buildingName = (ids: number[] | null) => {
    if (!ids?.length) return <Tag color="purple">全校</Tag>
    return (
      <Space size={4} wrap>
        {ids.map((id) => (
          <Tag key={id}>
            {buildings.data?.find((b) => b.id === id)?.building_name ?? `#${id}`}
          </Tag>
        ))}
      </Space>
    )
  }

  const columns: ColumnsType<Notice> = [
    {
      title: '标题',
      dataIndex: 'title',
      ellipsis: true,
      render: (v: string, row) => (
        <Space size={4}>
          {row.is_top && <Tag color="red">置顶</Tag>}
          <Typography.Text>{v}</Typography.Text>
        </Space>
      ),
    },
    {
      title: '类型',
      dataIndex: 'notice_type',
      width: 90,
      render: (v: number) => (
        <Tag color={v === 3 ? 'red' : v === 2 ? 'blue' : 'default'}>{NOTICE_TYPE[v] ?? v}</Tag>
      ),
    },
    { title: '目标范围', width: 200, render: (_, row) => buildingName(row.target_building) },
    {
      title: '目标角色',
      dataIndex: 'target_role',
      width: 130,
      render: (v: string | null) => v || '不限',
    },
    {
      title: '状态',
      dataIndex: 'publish_status',
      width: 100,
      render: (v: number) => (
        <Tag color={STATUS_COLOR[v]}>{NOTICE_PUBLISH_STATUS[v] ?? v}</Tag>
      ),
    },
    { title: '发布人', dataIndex: 'publisher_name', width: 110, render: (v: string | null) => v || '-' },
    { title: '发布时间', dataIndex: 'publish_time', width: 150, render: (v: string | null) => fmtDateTime(v) },
    { title: '过期时间', dataIndex: 'expire_time', width: 150, render: (v: string | null) => fmtDateTime(v) },
    { title: '阅读', dataIndex: 'read_count', width: 80, align: 'right' },
    {
      title: '操作',
      width: 190,
      render: (_, row) => (
        <Space size={0}>
          {can('msg:send') && row.publish_status !== 2 && (
            <Button
              type="link"
              size="small"
              onClick={() => transition.mutate({ id: row.id, action: 'publish' })}
            >
              发布
            </Button>
          )}
          {can('msg:send') && row.publish_status === 2 && (
            <Button
              type="link"
              size="small"
              onClick={() => transition.mutate({ id: row.id, action: 'unpublish' })}
            >
              下架
            </Button>
          )}
          {can('msg:send') && (
            <Button
              type="link"
              size="small"
              onClick={() => {
                setEditing(row)
                setModalOpen(true)
              }}
            >
              编辑
            </Button>
          )}
          {can('msg:send') && (
            <Popconfirm
              title="确认删除该公告？"
              description="软删除后列表不再展示；已发布的内容学生侧也看不到"
              onConfirm={() => remove.mutate(row.id)}
            >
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
          placeholder="按类型筛选"
          style={{ width: 130 }}
          value={noticeType}
          onChange={setNoticeType}
          options={Object.entries(NOTICE_TYPE).map(([k, label]) => ({ value: Number(k), label }))}
        />
        {isAdmin && (
          <Select
            allowClear
            placeholder="按发布状态筛选"
            style={{ width: 150 }}
            value={publishStatus}
            onChange={setPublishStatus}
            options={Object.entries(NOTICE_PUBLISH_STATUS).map(([k, label]) => ({
              value: Number(k),
              label,
            }))}
          />
        )}
        <Input
          allowClear
          placeholder="搜标题 / 正文"
          style={{ width: 220 }}
          value={keyword}
          onChange={(e) => setKeyword(e.target.value)}
        />
        {can('msg:send') && (
          <Button
            type="primary"
            icon={<PlusOutlined />}
            onClick={() => {
              setEditing(null)
              setModalOpen(true)
            }}
          >
            新建公告
          </Button>
        )}
        <Button icon={<ReloadOutlined />} loading={notices.isFetching} onClick={() => notices.refetch()}>
          刷新
        </Button>
        {!isAdmin && me.data && (
          <Typography.Text type="secondary" style={{ alignSelf: 'center' }}>
            当前账号数据范围为 {me.data.data_scope === 4 ? '管辖楼栋' : '非全校'}，只能看到已发布与本人创建的公告
          </Typography.Text>
        )}
      </div>

      <Table
        rowKey="id"
        size="middle"
        loading={notices.isLoading}
        columns={columns}
        dataSource={filtered}
        scroll={{ x: 1500 }}
        pagination={{
          pageSize: 20,
          showSizeChanger: false,
          showTotal: (total) => `共 ${total} 条（已加载 ${rows.length} 条）`,
        }}
      />

      <NoticeModal
        open={modalOpen}
        editing={editing}
        buildings={buildings.data ?? []}
        isAdmin={isAdmin}
        onClose={() => {
          setModalOpen(false)
          setEditing(null)
        }}
      />
    </>
  )
}
