import { useMutation, useQueryClient } from '@tanstack/react-query'
import { Form, Input, InputNumber, Modal, Typography, message } from 'antd'
import { ticketApi, type TicketAction } from '../../api/tickets'
import { TICKET_STATUS, type Ticket } from '../../api/types'

const ACTION_LABEL: Record<TicketAction, string> = {
  approve: '审批通过',
  reject: '审批驳回',
  dispatch: '派单',
  complete: '完工',
  cancel: '取消工单',
}

interface Props {
  ticket: Ticket | null
  action: TicketAction | null
  onClose: () => void
}

interface FormValues {
  opinion?: string
  current_handler_id?: number
}

/** 工单流转弹窗：列表与详情共用，流转必须带 version 做乐观锁 */
export default function TicketActionModal({ ticket, action, onClose }: Props) {
  const qc = useQueryClient()
  const [form] = Form.useForm<FormValues>()

  const run = useMutation({
    mutationFn: async (values: FormValues) => {
      if (!ticket || !action) return null
      return ticketApi.transition(ticket.id, action, {
        version: ticket.version,
        opinion: values.opinion || undefined,
        current_handler_id: values.current_handler_id,
      })
    },
    onSuccess: (result) => {
      if (!result) return
      message.success(
        `${action ? ACTION_LABEL[action] : '操作'}成功，当前状态：${TICKET_STATUS[result.status] ?? result.status}`,
      )
      qc.invalidateQueries({ queryKey: ['tickets'] })
      qc.invalidateQueries({ queryKey: ['ticket', ticket?.id] })
      qc.invalidateQueries({ queryKey: ['ticket-flows', ticket?.id] })
      onClose()
    },
    // 失败（422/409/400）由请求层弹提示，弹窗保持打开，让管理员能改后重试
  })

  const close = () => {
    if (run.isPending) return
    onClose()
  }

  return (
    <Modal
      title={action ? `${ACTION_LABEL[action]} · ${ticket?.ticket_no ?? ''}` : ''}
      open={!!action}
      onCancel={close}
      onOk={() => form.submit()}
      okText="提交"
      confirmLoading={run.isPending}
      destroyOnClose
    >
      {ticket && (
        <Typography.Paragraph type="secondary" style={{ marginBottom: 16 }}>
          当前状态：{TICKET_STATUS[ticket.status] ?? ticket.status}
          {action === 'dispatch' && '，派单后状态不变，仅记录处理人'}
          {action === 'reject' && '，驳回为终态，不可再流转'}
        </Typography.Paragraph>
      )}
      <Form form={form} layout="vertical" onFinish={(v) => run.mutate(v)} preserve={false}>
        {action === 'dispatch' && (
          <Form.Item
            name="current_handler_id"
            label="处理人 user_id"
            tooltip="系统暂无按姓名搜用户的接口，只能填用户 ID"
            rules={[{ required: true, message: '派单必须指定处理人' }]}
          >
            <InputNumber min={1} precision={0} style={{ width: '100%' }} placeholder="填写处理人的用户 ID" />
          </Form.Item>
        )}
        <Form.Item
          name="opinion"
          label={action === 'reject' ? '驳回意见（必填）' : '处理意见'}
          rules={
            action === 'reject'
              ? [{ required: true, whitespace: true, message: '驳回必须填写意见' }]
              : [{ max: 1000, message: '最多 1000 字' }]
          }
        >
          <Input.TextArea rows={3} maxLength={1000} showCount placeholder="可选，会记录到流转时间线" />
        </Form.Item>
      </Form>
    </Modal>
  )
}
