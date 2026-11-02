import { useEffect, useMemo } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Alert, DatePicker, Form, Input, Modal, Spin, Tag, Typography, message } from 'antd'
import dayjs, { type Dayjs } from 'dayjs'
import { assignmentApi } from '../../api/dorm'
import { billApi } from '../../api/utility'
import type { DormAssignment } from '../../api/types'
import { PAY_STATUS } from '../../api/types'
import { fmtMoney } from '../../utils/format'

interface Props {
  assignment: DormAssignment | null
  onClose: () => void
}

interface FormValues {
  check_out_date: Dayjs
  remark?: string
}

/**
 * 退宿确认。后端 `checkout_assignment` 只改状态、释放床位，**不检查欠费**，
 * 所以这里在提交前把该房间未结清的账单摆出来，避免「欠着钱就退宿了」。
 */
export default function CheckoutModal({ assignment, onClose }: Props) {
  const [form] = Form.useForm<FormValues>()
  const qc = useQueryClient()

  useEffect(() => {
    if (assignment) form.setFieldsValue({ check_out_date: dayjs(), remark: undefined })
  }, [assignment, form])

  const bills = useQuery({
    queryKey: ['bills', { roomId: assignment?.room_id, checkout: true }],
    queryFn: () => billApi.list({ room_id: assignment?.room_id, size: 100 }),
    enabled: !!assignment?.room_id,
  })

  const unsettled = useMemo(
    () => (bills.data ?? []).filter((b) => b.pay_status === 0 || b.pay_status === 1),
    [bills.data],
  )
  const unpaid = unsettled.reduce(
    (sum, b) => sum + (Number(b.payable_fee ?? 0) - Number(b.paid_fee ?? 0)),
    0,
  )

  const save = useMutation({
    mutationFn: (values: FormValues) =>
      assignmentApi.checkout(assignment!.id, {
        check_out_date: values.check_out_date.format('YYYY-MM-DD'),
        remark: values.remark?.trim() || undefined,
      }),
    onSuccess: () => {
      message.success('已办理退宿，床位已释放')
      qc.invalidateQueries({ queryKey: ['assignments'] })
      qc.invalidateQueries({ queryKey: ['beds'] })
      qc.invalidateQueries({ queryKey: ['buildings'] })
      qc.invalidateQueries({ queryKey: ['rooms'] })
      onClose()
    },
  })

  return (
    <Modal
      open={!!assignment}
      title="办理退宿"
      okText="确认退宿"
      okButtonProps={{ danger: true }}
      confirmLoading={save.isPending}
      onOk={() => form.submit()}
      onCancel={onClose}
      destroyOnClose
    >
      {bills.isLoading ? (
        <div style={{ padding: 24, textAlign: 'center' }}>
          <Spin />
        </div>
      ) : unsettled.length > 0 ? (
        <Alert
          type="warning"
          showIcon
          style={{ marginBottom: 12 }}
          message={`该房间还有 ${unsettled.length} 张账单未结清，合计 ¥${fmtMoney(unpaid)}`}
          description={
            <div style={{ fontSize: 13 }}>
              {unsettled.map((b) => (
                <div key={b.id}>
                  {b.period} · 应付 ¥{fmtMoney(b.payable_fee)} · 已缴 ¥{fmtMoney(b.paid_fee)} ·{' '}
                  <Tag color={b.pay_status === 1 ? 'orange' : 'red'}>
                    {PAY_STATUS[b.pay_status]}
                  </Tag>
                </div>
              ))}
              <Typography.Text type="secondary" style={{ fontSize: 12 }}>
                退宿不会自动结清账单，请先到「账单与缴费」处理，或确认由宿管线下收取。
              </Typography.Text>
            </div>
          }
        />
      ) : (
        <Alert
          type="success"
          showIcon
          style={{ marginBottom: 12 }}
          message="该房间没有未结清账单"
        />
      )}

      <Form form={form} layout="vertical">
        <Form.Item
          name="check_out_date"
          label="退宿日期"
          rules={[{ required: true, message: '请选择退宿日期' }]}
        >
          <DatePicker style={{ width: '100%' }} />
        </Form.Item>
        <Form.Item name="remark" label="备注">
          <Input.TextArea rows={2} maxLength={200} placeholder="例如：毕业离校 / 换宿" />
        </Form.Item>
      </Form>
    </Modal>
  )
}
