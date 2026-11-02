import { useEffect } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { DatePicker, Form, Input, Modal, Select, message } from 'antd'
import type { Dayjs } from 'dayjs'
import { ticketApi } from '../../api/tickets'
import { TICKET_PRIORITY } from '../../api/types'

interface Props {
  open: boolean
  /** 从「我的宿舍」带出的目标位置，提交时一起给后端，宿管按楼栋就能筛到 */
  target?: { buildingId?: number; roomId?: number; bedId?: number }
  onClose: () => void
}

interface FormValues {
  title: string
  content: string
  priority: number
  repair_category?: string
  repair_location?: string
  expect_date?: Dayjs
}

const CATEGORIES = ['水电', '门窗', '家具', '网络', '空调', '其他']

export default function RepairFormModal({ open, target, onClose }: Props) {
  const [form] = Form.useForm<FormValues>()
  const qc = useQueryClient()

  useEffect(() => {
    if (open) form.resetFields()
  }, [open, form])

  const save = useMutation({
    mutationFn: (values: FormValues) =>
      ticketApi.create({
        title: values.title.trim(),
        content: values.content.trim(),
        priority: values.priority,
        repair_category: values.repair_category ?? null,
        repair_location: values.repair_location?.trim() || null,
        expect_date: values.expect_date ? values.expect_date.format('YYYY-MM-DD') : null,
        target_building_id: target?.buildingId ?? null,
        target_room_id: target?.roomId ?? null,
        target_bed_id: target?.bedId ?? null,
      }),
    onSuccess: (ticket) => {
      message.success(`报修已提交，单号 ${ticket.ticket_no}`)
      qc.invalidateQueries({ queryKey: ['student-tickets'] })
      onClose()
    },
  })

  return (
    <Modal
      open={open}
      title="提交报修"
      okText="提交"
      confirmLoading={save.isPending}
      onOk={() => form.submit()}
      onCancel={onClose}
      // 提交失败保持弹窗，避免用户重填
      maskClosable={!save.isPending}
    >
      <Form
        form={form}
        layout="vertical"
        initialValues={{ priority: 2 }}
        onFinish={(values) => save.mutate(values)}
      >
        <Form.Item name="title" label="报修标题" rules={[{ required: true, message: '请填写标题' }]}>
          <Input maxLength={200} showCount placeholder="例如：宿舍水管漏水" />
        </Form.Item>

        <Form.Item name="content" label="问题描述" rules={[{ required: true, message: '请描述问题' }]}>
          <Input.TextArea rows={4} placeholder="尽量写清现象、位置和影响，方便师傅一次带对工具" />
        </Form.Item>

        <Form.Item name="repair_category" label="故障类型">
          <Select
            allowClear
            placeholder="选择或留空"
            options={CATEGORIES.map((c) => ({ value: c, label: c }))}
          />
        </Form.Item>

        <Form.Item
          name="repair_location"
          label="具体位置"
          tooltip="方便师傅找上门，例如「1 号楼 101 房卫生间」"
        >
          <Input maxLength={100} placeholder="楼栋 / 房间 / 具体位置" />
        </Form.Item>

        <Form.Item name="priority" label="紧急程度">
          <Select
            options={Object.entries(TICKET_PRIORITY).map(([k, label]) => ({
              value: Number(k),
              label,
            }))}
          />
        </Form.Item>

        <Form.Item name="expect_date" label="期望上门日期">
          <DatePicker style={{ width: '100%' }} />
        </Form.Item>
      </Form>
    </Modal>
  )
}
