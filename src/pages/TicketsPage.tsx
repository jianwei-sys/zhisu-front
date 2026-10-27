import { useState, type ReactNode } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  Button,
  Form,
  Input,
  InputNumber,
  Modal,
  Select,
  Space,
  Table,
  Tag,
  message,
} from 'antd'
import { ReloadOutlined } from '@ant-design/icons'
import type { ColumnsType } from 'antd/es/table'
import { ticketApi } from '../api/dorm'
import { TICKET_PRIORITY, TICKET_STATUS, type Ticket } from '../api/types'
import { useAuth } from '../store/auth'

type Action = 'approve' | 'reject' | 'dispatch' | 'complete' | 'cancel'

const ACTION_LABEL: Record<Action, string> = {
  approve: '通过',
  reject: '驳回',
  dispatch: '派单',
  complete: '完工',
  cancel: '取消',
}

export default function TicketsPage() {
  const qc = useQueryClient()
  const { can } = useAuth()
  const [status, setStatus] = useState<number | undefined>()
  const [action, setAction] = useState<Action | null>(null)
  const [current, setCurrent] = useState<Ticket | null>(null)
  const [form] = Form.useForm<{ opinion?: string; current_handler_id?: number }>()

  const list = useQuery({
    queryKey: ['tickets', { status }],
    queryFn: () => ticketApi.list({ status, size: 100 }),
  })

  const run = useMutation({
    mutationFn: async (values: { opinion?: string; current_handler_id?: number }) => {
      if (!current || !action) return
      await ticketApi.transition(current.id, action, values)
    },
    onSuccess: () => {
      message.success('操作成功')
      setAction(null)
      setCurrent(null)
      qc.invalidateQueries({ queryKey: ['tickets'] })
    },
  })

  const openAction = (row: Ticket, act: Action) => {
    setCurrent(row)
    setAction(act)
    form.resetFields()
  }

  const columns: ColumnsType<Ticket> = [
    { title: '工单号', dataIndex: 'ticket_no', width: 170 },
    { title: '标题', dataIndex: 'title', ellipsis: true },
    {
      title: '优先级',
      dataIndex: 'priority',
      width: 90,
      render: (v: number) => (
        <Tag color={v >= 4 ? 'red' : v === 3 ? 'orange' : 'default'}>
          {TICKET_PRIORITY[v] ?? v}
        </Tag>
      ),
    },
    {
      title: '状态',
      dataIndex: 'status',
      width: 90,
      render: (v: number) => {
        const color = v === 1 ? 'gold' : v === 2 ? 'blue' : v === 3 ? 'red' : v === 4 ? 'green' : 'default'
        return <Tag color={color}>{TICKET_STATUS[v] ?? v}</Tag>
      },
    },
    { title: '申请人', dataIndex: 'applicant_name', width: 110, render: (v) => v || '-' },
    {
      title: '提交时间',
      dataIndex: 'submit_time',
      width: 170,
      render: (v: string) => (v ? v.replace('T', ' ').slice(0, 19) : '-'),
    },
    {
      title: '操作',
      width: 220,
      render: (_, row) => {
        const buttons: ReactNode[] = []
        if (row.status === 1 && can('ticket:approve')) {
          buttons.push(
            <Button key="approve" type="link" size="small" onClick={() => openAction(row, 'approve')}>
              通过
            </Button>,
            <Button key="reject" type="link" size="small" danger onClick={() => openAction(row, 'reject')}>
              驳回
            </Button>,
          )
        }
        if (row.status === 2 && can('ticket:manage')) {
          buttons.push(
            <Button key="dispatch" type="link" size="small" onClick={() => openAction(row, 'dispatch')}>
              派单
            </Button>,
            <Button key="complete" type="link" size="small" onClick={() => openAction(row, 'complete')}>
              完工
            </Button>,
          )
        }
        if (row.status !== 4 && row.status !== 5 && can('ticket:manage')) {
          buttons.push(
            <Button key="cancel" type="link" size="small" onClick={() => openAction(row, 'cancel')}>
              取消
            </Button>,
          )
        }
        return <Space size={0}>{buttons}</Space>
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
          options={Object.entries(TICKET_STATUS).map(([k, label]) => ({
            value: Number(k),
            label,
          }))}
        />
        <Button icon={<ReloadOutlined />} onClick={() => list.refetch()}>
          刷新
        </Button>
      </div>

      <Table
        rowKey="id"
        size="middle"
        loading={list.isLoading}
        columns={columns}
        dataSource={list.data ?? []}
        pagination={{ pageSize: 20, showSizeChanger: false }}
      />

      <Modal
        title={action ? `${ACTION_LABEL[action]}工单 ${current?.ticket_no ?? ''}` : ''}
        open={!!action}
        onCancel={() => setAction(null)}
        onOk={() => form.submit()}
        confirmLoading={run.isPending}
        destroyOnClose
      >
        <Form form={form} layout="vertical" onFinish={(v) => run.mutate(v)} preserve={false}>
          {action === 'dispatch' && (
            <Form.Item
              name="current_handler_id"
              label="处理人 user_id"
              rules={[{ required: true, message: '派单必须指定处理人' }]}
            >
              <InputNumber min={1} style={{ width: '100%' }} />
            </Form.Item>
          )}
          {(action === 'reject' || action === 'approve' || action === 'cancel') && (
            <Form.Item
              name="opinion"
              label={action === 'reject' ? '驳回意见（必填）' : '处理意见'}
              rules={action === 'reject' ? [{ required: true, message: '驳回必须填写意见' }] : []}
            >
              <Input.TextArea rows={3} maxLength={500} />
            </Form.Item>
          )}
        </Form>
      </Modal>
    </>
  )
}
