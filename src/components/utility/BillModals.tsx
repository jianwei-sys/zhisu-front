import { useEffect } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  Alert,
  Checkbox,
  DatePicker,
  Descriptions,
  Form,
  Input,
  InputNumber,
  Modal,
  Select,
  Typography,
  message,
} from 'antd'
import dayjs, { type Dayjs } from 'dayjs'
import { billApi, paymentApi, readingApi } from '../../api/utility'
import { PAY_CHANNEL, type UtilityBill } from '../../api/types'
import { fmtMoney } from '../../utils/format'

/* --------------------------- 出账 --------------------------- */

interface GenerateValues {
  room_id: number
  period: Dayjs
}

export function GenerateBillModal({
  open,
  roomOptions,
  emptyHint,
  onClose,
}: {
  open: boolean
  roomOptions: { value: number; label: string }[]
  /** 房间下拉为空时的提示（例如还没选楼栋） */
  emptyHint?: string
  onClose: () => void
}) {
  const qc = useQueryClient()
  const [form] = Form.useForm<GenerateValues>()

  useEffect(() => {
    if (open) form.setFieldsValue({ period: dayjs() })
  }, [open, form])

  // 出账不校验抄表：没有抄表记录时后端按 0 用量出账，容易悄悄出一张 0 元账单
  const watchRoom = Form.useWatch('room_id', form)
  const watchPeriod = Form.useWatch('period', form) as Dayjs | undefined
  const periodStr = watchPeriod ? watchPeriod.format('YYYY-MM') : undefined
  const readings = useQuery({
    queryKey: ['readings', { roomId: watchRoom, period: periodStr, check: true }],
    queryFn: () => readingApi.list({ room_id: watchRoom, period: periodStr, size: 100 }),
    enabled: open && !!watchRoom && !!periodStr,
    staleTime: 30_000,
  })
  const noReading = !!watchRoom && !!periodStr && !readings.isLoading && (readings.data?.length ?? 0) === 0

  const run = useMutation({
    mutationFn: (values: GenerateValues) =>
      billApi.generate({ room_id: values.room_id, period: values.period.format('YYYY-MM') }),
    onSuccess: (bill) => {
      message.success(`账单 ${bill.bill_no} 已生成，应付 ${fmtMoney(bill.payable_fee)} 元`)
      qc.invalidateQueries({ queryKey: ['bills'] })
      onClose()
    },
    // 409「该账期账单已存在」等错误由请求层提示，弹窗保留让管理员改条件
  })

  return (
    <Modal
      title="生成账期账单"
      open={open}
      onCancel={onClose}
      onOk={() => form.submit()}
      okText="出账"
      confirmLoading={run.isPending}
      destroyOnClose
    >
      <Alert
        type="info"
        showIcon
        style={{ marginBottom: 16 }}
        message="按「房间 + 账期」出账"
        description="后端汇总该账期的抄表用量，套用当期价目表计算水费电费；同一房间同一账期重复出账会返回 409。没有抄表记录时用量为 0。"
      />
      <Form form={form} layout="vertical" onFinish={(v) => run.mutate(v)} preserve={false}>
        <Form.Item
          name="room_id"
          label="房间"
          rules={[{ required: true, message: '请选择房间' }]}
          extra={roomOptions.length === 0 ? emptyHint : undefined}
        >
          <Select
            showSearch
            optionFilterProp="label"
            placeholder={roomOptions.length ? '按楼栋 / 房间号搜索' : '暂无可选房间'}
            options={roomOptions}
          />
        </Form.Item>
        <Form.Item name="period" label="账期" rules={[{ required: true, message: '请选择账期' }]}>
          <DatePicker picker="month" style={{ width: '100%' }} />
        </Form.Item>
      </Form>

      {noReading && (
        <Alert
          type="warning"
          showIcon
          message="该房间本账期没有抄表记录"
          description="继续出账会得到一张 0 元账单，之后该账期会因「账单已存在」而无法重复出账。建议先去「表计与抄表」补录读数。"
        />
      )}
    </Modal>
  )
}

/* --------------------------- 缴费 --------------------------- */

interface PayValues {
  pay_amount: number
  pay_channel: number
  pay_method?: string
  trade_no?: string
  remark?: string
}

export function PayModal({
  open,
  bill,
  onClose,
}: {
  open: boolean
  bill: UtilityBill | null
  onClose: () => void
}) {
  const qc = useQueryClient()
  const [form] = Form.useForm<PayValues>()

  // 待缴金额只是把输入框预填好，真正的状态变更由后端按累计已缴判断
  const remaining = bill ? Math.max(Number(bill.payable_fee) - Number(bill.paid_fee), 0) : 0

  useEffect(() => {
    if (open) form.setFieldsValue({ pay_amount: remaining, pay_channel: 1 })
  }, [open, remaining, form])

  const run = useMutation({
    mutationFn: (values: PayValues) => {
      if (!bill) throw new Error('未选择账单')
      return paymentApi.create({
        bill_id: bill.id,
        pay_amount: values.pay_amount,
        pay_channel: values.pay_channel,
        pay_method: values.pay_method?.trim() || null,
        trade_no: values.trade_no?.trim() || null,
        remark: values.remark?.trim() || null,
      })
    },
    onSuccess: () => {
      message.success('缴费已登记，账单已缴金额与状态已由后端更新')
      qc.invalidateQueries({ queryKey: ['bills'] })
      qc.invalidateQueries({ queryKey: ['payments'] })
      onClose()
    },
  })

  return (
    <Modal
      title={bill ? `缴费 · ${bill.bill_no}` : '缴费'}
      open={open}
      onCancel={onClose}
      onOk={() => form.submit()}
      okText="确认缴费"
      confirmLoading={run.isPending}
      destroyOnClose
    >
      {bill && (
        <Descriptions size="small" column={3} style={{ marginBottom: 16 }}>
          <Descriptions.Item label="应付">{fmtMoney(bill.payable_fee)}</Descriptions.Item>
          <Descriptions.Item label="已付">{fmtMoney(bill.paid_fee)}</Descriptions.Item>
          <Descriptions.Item label="待缴">{fmtMoney(remaining)}</Descriptions.Item>
        </Descriptions>
      )}
      <Form form={form} layout="vertical" onFinish={(v) => run.mutate(v)} preserve={false}>
        <Form.Item
          name="pay_amount"
          label="缴费金额（元）"
          rules={[
            { required: true, message: '请填写金额' },
            {
              validator: (_, value) =>
                Number(value) > 0
                  ? Promise.resolve()
                  : Promise.reject(new Error('缴费金额必须大于 0')),
            },
          ]}
        >
          <InputNumber min={0.01} precision={2} style={{ width: '100%' }} />
        </Form.Item>
        <Form.Item name="pay_channel" label="缴费渠道" rules={[{ required: true, message: '请选择渠道' }]}>
          <Select options={Object.entries(PAY_CHANNEL).map(([k, label]) => ({ value: Number(k), label }))} />
        </Form.Item>
        <Form.Item name="pay_method" label="支付方式">
          <Input placeholder="如 现金收款 / 线上支付" maxLength={64} />
        </Form.Item>
        <Form.Item name="trade_no" label="交易号">
          <Input placeholder="外部支付流水号，可留空" maxLength={128} />
        </Form.Item>
        <Form.Item name="remark" label="备注">
          <Input.TextArea rows={2} maxLength={255} showCount />
        </Form.Item>
      </Form>
    </Modal>
  )
}

/* --------------------------- 账单编辑 --------------------------- */

interface EditValues {
  due_date?: Dayjs | null
  late_fee?: number | null
  exempt?: boolean
  remark?: string
}

export function BillEditModal({
  open,
  bill,
  onClose,
}: {
  open: boolean
  bill: UtilityBill | null
  onClose: () => void
}) {
  const qc = useQueryClient()
  const [form] = Form.useForm<EditValues>()

  useEffect(() => {
    if (open && bill) {
      form.setFieldsValue({
        due_date: bill.due_date ? dayjs(bill.due_date) : null,
        late_fee: bill.late_fee,
        exempt: bill.pay_status === 3,
        remark: bill.remark ?? undefined,
      })
    }
  }, [open, bill, form])

  const run = useMutation({
    mutationFn: async (values: EditValues) => {
      if (!bill) throw new Error('未选择账单')
      return billApi.update(bill.id, {
        due_date: values.due_date ? values.due_date.format('YYYY-MM-DD') : null,
        late_fee: values.late_fee ?? 0,
        remark: values.remark?.trim() || null,
        // 只允许置 3（减免）；取消减免后端没有对应入口，所以只在勾选时下发
        pay_status: values.exempt && bill.pay_status !== 3 ? 3 : undefined,
      })
    },
    onSuccess: () => {
      message.success('账单已更新')
      qc.invalidateQueries({ queryKey: ['bills'] })
      onClose()
    },
  })

  return (
    <Modal
      title={bill ? `编辑账单 ${bill.bill_no}` : '编辑账单'}
      open={open}
      onCancel={onClose}
      onOk={() => form.submit()}
      confirmLoading={run.isPending}
      destroyOnClose
    >
      <Form form={form} layout="vertical" onFinish={(v) => run.mutate(v)} preserve={false}>
        <Form.Item name="due_date" label="到期日">
          <DatePicker style={{ width: '100%' }} />
        </Form.Item>
        <Form.Item
          name="late_fee"
          label="滞纳金（元）"
          tooltip="保存后后端会重算应付 = 合计 + 滞纳金"
        >
          <InputNumber min={0} precision={2} style={{ width: '100%' }} />
        </Form.Item>
        <Form.Item
          name="exempt"
          valuePropName="checked"
          extra="减免为终态，缴费接口对已减免账单会直接拒绝；置为减免后无法取消"
        >
          <Checkbox>标记为减免（pay_status=3）</Checkbox>
        </Form.Item>
        <Form.Item name="remark" label="备注">
          <Input.TextArea rows={2} maxLength={255} showCount />
        </Form.Item>
      </Form>
      <Typography.Text type="secondary">
        水费、电费、用量由后端计费结果决定，前端不提供修改入口。
      </Typography.Text>
    </Modal>
  )
}
