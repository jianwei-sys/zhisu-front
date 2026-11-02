import { useMutation } from '@tanstack/react-query'
import { Form, Input, InputNumber, Modal, Typography, message } from 'antd'
import { notificationApi } from '../../api/messages'

interface FormValues {
  user_id: number
  event_type: string
  title: string
  content?: string
  biz_type?: string
  biz_id?: number
  channel?: string
}

/** 发站内信：后端要求 data_scope>=4 且目标用户在自己的楼栋范围内 */
export default function SendNotificationModal({
  open,
  onClose,
}: {
  open: boolean
  onClose: () => void
}) {
  const [form] = Form.useForm<FormValues>()

  const send = useMutation({
    mutationFn: (values: FormValues) =>
      notificationApi.create({
        user_id: values.user_id,
        event_type: values.event_type.trim(),
        title: values.title.trim(),
        content: values.content?.trim() || null,
        biz_type: values.biz_type?.trim() || null,
        biz_id: values.biz_id ?? null,
        channel: values.channel?.trim() || null,
      }),
    onSuccess: () => {
      message.success('站内信已发送')
      onClose()
    },
  })

  return (
    <Modal
      title="发送站内信"
      open={open}
      onCancel={onClose}
      onOk={() => form.submit()}
      confirmLoading={send.isPending}
      destroyOnClose
      width={560}
    >
      <Typography.Paragraph type="secondary" style={{ marginTop: 0 }}>
        系统没有「按姓名搜用户」的接口，只能填用户 ID；后端会校验对方是否在你管辖楼栋内。
      </Typography.Paragraph>
      <Form form={form} layout="vertical" onFinish={(v) => send.mutate(v)} preserve={false}>
        <Form.Item
          name="user_id"
          label="接收人 user_id"
          rules={[{ required: true, message: '请填写接收人' }]}
        >
          <InputNumber min={1} precision={0} style={{ width: '100%' }} />
        </Form.Item>
        <Form.Item
          name="event_type"
          label="事件类型"
          tooltip="字符串，不是数字，例如 ticket / notice / utility"
          rules={[{ required: true, whitespace: true, message: '请填写事件类型' }, { max: 64 }]}
        >
          <Input placeholder="ticket / notice / utility" maxLength={64} />
        </Form.Item>
        <Form.Item
          name="title"
          label="标题"
          rules={[{ required: true, whitespace: true, message: '请填写标题' }, { max: 200 }]}
        >
          <Input maxLength={200} showCount />
        </Form.Item>
        <Form.Item name="content" label="内容">
          <Input.TextArea rows={3} maxLength={500} showCount />
        </Form.Item>
        <Form.Item name="biz_type" label="关联业务类型">
          <Input placeholder="如 ticket / bill，可留空" maxLength={32} />
        </Form.Item>
        <Form.Item name="biz_id" label="关联业务 ID">
          <InputNumber min={1} precision={0} style={{ width: '100%' }} placeholder="可留空" />
        </Form.Item>
        <Form.Item name="channel" label="渠道">
          <Input placeholder="如 inapp，可留空" maxLength={32} />
        </Form.Item>
      </Form>
    </Modal>
  )
}
