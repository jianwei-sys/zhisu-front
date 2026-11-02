import { useMemo, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Button, Empty, Form, Input, Modal, Segmented, Space, Switch, Table, Tag, Typography, message } from 'antd'
import type { ColumnsType } from 'antd/es/table'
import { PlusOutlined } from '@ant-design/icons'
import { threadApi } from '../../api/messages'
import { THREAD_STATUS, THREAD_STATUS_COLOR } from '../../api/types'
import type { MsgThread } from '../../api/types'
import { useAuth } from '../../store/auth'
import { fmtDateTime } from '../../utils/format'
import StudentThreadDrawer from './StudentThreadDrawer'

interface CreateValues {
  title: string
  content: string
  is_urgent: boolean
  is_public: boolean
}

/**
 * 学生留言板。后端对 scope<3 的过滤是「本人发起 OR 公开」，
 * 所以这里既能看自己提的，也能看别人公开的；「只看我的」只是前端再筛一层。
 */
export default function StudentThreadPanel() {
  const { user } = useAuth()
  const qc = useQueryClient()
  const [onlyMine, setOnlyMine] = useState(true)
  const [open, setOpen] = useState(false)
  const [detailId, setDetailId] = useState<number | null>(null)
  const [form] = Form.useForm<CreateValues>()

  const threads = useQuery({
    queryKey: ['student-threads'],
    queryFn: () => threadApi.list({ size: 100 }),
  })

  const rows = useMemo(() => {
    const all = threads.data ?? []
    return onlyMine ? all.filter((t) => t.publisher_id === user?.id) : all
  }, [threads.data, onlyMine, user?.id])

  const create = useMutation({
    mutationFn: (values: CreateValues) =>
      threadApi.create({
        title: values.title.trim(),
        content: values.content.trim(),
        is_urgent: values.is_urgent,
        is_public: values.is_public,
      }),
    onSuccess: () => {
      message.success('留言已提交，宿管处理后会有回复')
      setOpen(false)
      form.resetFields()
      qc.invalidateQueries({ queryKey: ['student-threads'] })
    },
  })

  const columns: ColumnsType<MsgThread> = [
    { title: '编号', dataIndex: 'thread_no', width: 150 },
    {
      title: '标题',
      dataIndex: 'title',
      ellipsis: true,
      render: (v: string, row) => (
        <Space size={4}>
          {row.is_urgent && <Tag color="red">急</Tag>}
          <Typography.Link onClick={() => setDetailId(row.id)}>{v}</Typography.Link>
        </Space>
      ),
    },
    {
      title: '状态',
      dataIndex: 'status',
      width: 100,
      render: (v: number) => (
        <Tag color={THREAD_STATUS_COLOR[v] ?? 'default'}>{THREAD_STATUS[v] ?? v}</Tag>
      ),
    },
    { title: '回复', dataIndex: 'reply_count', width: 70 },
    {
      title: '最后回复',
      dataIndex: 'last_reply_time',
      width: 160,
      render: (v: string | null) => (v ? fmtDateTime(v) : '-'),
    },
    {
      title: '发起时间',
      dataIndex: 'create_time',
      width: 160,
      render: (v: string) => fmtDateTime(v),
    },
  ]

  return (
    <>
      <div className="page-toolbar">
        <Button type="primary" icon={<PlusOutlined />} onClick={() => setOpen(true)}>
          发起留言
        </Button>
        <Segmented
          value={onlyMine ? 'mine' : 'all'}
          onChange={(v) => setOnlyMine(v === 'mine')}
          options={[
            { value: 'mine', label: '我的留言' },
            { value: 'all', label: '含公开留言' },
          ]}
        />
        <Typography.Text type="secondary" style={{ fontSize: 12 }}>
          宿管回复后会带「官方回复」标记
        </Typography.Text>
      </div>

      <Table
        size="middle"
        rowKey="id"
        loading={threads.isLoading}
        dataSource={rows}
        columns={columns}
        locale={{
          emptyText: <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="还没有留言" />,
        }}
        pagination={{ pageSize: 20, showSizeChanger: false, showTotal: (n) => `共 ${n} 条` }}
      />

      <Modal
        open={open}
        title="发起留言"
        okText="提交"
        confirmLoading={create.isPending}
        onOk={() => form.submit()}
        onCancel={() => setOpen(false)}
      >
        <Form
          form={form}
          layout="vertical"
          initialValues={{ is_urgent: false, is_public: true }}
          onFinish={(values) => create.mutate(values)}
        >
          <Form.Item name="title" label="标题" rules={[{ required: true, message: '请填写标题' }]}>
            <Input maxLength={200} showCount placeholder="一句话说明诉求" />
          </Form.Item>
          <Form.Item name="content" label="内容" rules={[{ required: true, message: '请填写内容' }]}>
            <Input.TextArea rows={4} placeholder="写清具体情况，方便宿管判断" />
          </Form.Item>
          <Form.Item name="is_urgent" label="标记为紧急" valuePropName="checked">
            <Switch />
          </Form.Item>
          <Form.Item
            name="is_public"
            label="公开给其他同学看"
            valuePropName="checked"
            tooltip="公开后其他同学也能在留言板看到这条"
          >
            <Switch />
          </Form.Item>
        </Form>
      </Modal>

      <StudentThreadDrawer threadId={detailId} onClose={() => setDetailId(null)} />
    </>
  )
}
