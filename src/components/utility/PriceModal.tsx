import { useEffect } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import {
  Col,
  DatePicker,
  Form,
  Input,
  InputNumber,
  Modal,
  Row,
  Select,
  Typography,
  message,
} from 'antd'
import dayjs, { type Dayjs } from 'dayjs'
import { priceApi } from '../../api/utility'
import { PRICE_STATUS, PRICE_TYPE, type UtilityPrice } from '../../api/types'

interface PriceFormValues {
  price_type: number
  tier_no: number
  tier_start: number
  tier_end?: number | null
  unit_price: number
  free_quota: number
  effective_date: Dayjs
  expire_date?: Dayjs | null
  status: number
  remark?: string
}

interface Props {
  open: boolean
  editing: UtilityPrice | null
  /** 新增时默认落在当前 tab 的类型上 */
  defaultType: number
  onClose: () => void
}

export default function PriceModal({ open, editing, defaultType, onClose }: Props) {
  const qc = useQueryClient()
  const [form] = Form.useForm<PriceFormValues>()

  useEffect(() => {
    if (!open) return
    if (editing) {
      form.setFieldsValue({
        price_type: editing.price_type,
        tier_no: editing.tier_no,
        tier_start: Number(editing.tier_start),
        tier_end: editing.tier_end === null ? null : Number(editing.tier_end),
        unit_price: Number(editing.unit_price),
        free_quota: Number(editing.free_quota),
        effective_date: dayjs(editing.effective_date),
        expire_date: editing.expire_date ? dayjs(editing.expire_date) : null,
        status: editing.status,
        remark: editing.remark ?? undefined,
      })
    } else {
      form.setFieldsValue({
        price_type: defaultType,
        tier_no: 1,
        tier_start: 0,
        tier_end: null,
        unit_price: 0,
        free_quota: 0,
        effective_date: dayjs(),
        expire_date: null,
        status: 1,
      })
    }
  }, [open, editing, defaultType, form])

  const save = useMutation({
    mutationFn: (values: PriceFormValues) => {
      const payload = {
        price_type: values.price_type,
        tier_no: values.tier_no,
        tier_start: values.tier_start ?? 0,
        tier_end: values.tier_end ?? null,
        unit_price: values.unit_price,
        free_quota: values.free_quota ?? 0,
        effective_date: values.effective_date.format('YYYY-MM-DD'),
        expire_date: values.expire_date ? values.expire_date.format('YYYY-MM-DD') : null,
        status: values.status,
        remark: values.remark?.trim() || null,
      }
      return editing ? priceApi.update(editing.id, payload) : priceApi.create(payload)
    },
    onSuccess: () => {
      message.success(editing ? '档位已更新' : '档位已新增')
      qc.invalidateQueries({ queryKey: ['prices'] })
      qc.invalidateQueries({ queryKey: ['bills'] })
      onClose()
    },
  })

  return (
    <Modal
      title={editing ? `编辑档位 ${editing.tier_no}` : '新增价目档位'}
      open={open}
      onCancel={onClose}
      onOk={() => form.submit()}
      confirmLoading={save.isPending}
      destroyOnClose
      width={560}
    >
      <Typography.Paragraph type="secondary" style={{ marginTop: 0 }}>
        区间按 [档起, 档止) 计算，档止留空表示无上限。缺口与重叠不会阻止保存，但出账结果会受影响，保存前看一眼阶梯预览。
      </Typography.Paragraph>
      <Form form={form} layout="vertical" onFinish={(v) => save.mutate(v)} preserve={false}>
        <Row gutter={12}>
          <Col span={12}>
            <Form.Item name="price_type" label="类型" rules={[{ required: true }]}>
              <Select
                options={Object.entries(PRICE_TYPE).map(([k, label]) => ({ value: Number(k), label }))}
              />
            </Form.Item>
          </Col>
          <Col span={12}>
            <Form.Item name="tier_no" label="档位序号" tooltip="同一序号可有多条历史版本，只有生效日期最新的一条参与计费">
              <InputNumber min={1} max={99} precision={0} style={{ width: '100%' }} />
            </Form.Item>
          </Col>
        </Row>
        <Row gutter={12}>
          <Col span={12}>
            <Form.Item name="tier_start" label="档起" rules={[{ required: true, message: '请填写档起' }]}>
              <InputNumber min={0} precision={2} style={{ width: '100%' }} />
            </Form.Item>
          </Col>
          <Col span={12}>
            <Form.Item
              name="tier_end"
              label="档止（留空=无上限）"
              dependencies={['tier_start']}
              rules={[
                ({ getFieldValue }) => ({
                  validator(_, value) {
                    if (value === null || value === undefined) return Promise.resolve()
                    const start = Number(getFieldValue('tier_start') ?? 0)
                    return Number(value) > start
                      ? Promise.resolve()
                      : Promise.reject(new Error('档止必须大于档起'))
                  },
                }),
              ]}
            >
              <InputNumber min={0} precision={2} style={{ width: '100%' }} placeholder="不填表示无上限" />
            </Form.Item>
          </Col>
        </Row>
        <Row gutter={12}>
          <Col span={12}>
            <Form.Item
              name="unit_price"
              label="单价（元）"
              rules={[{ required: true, message: '请填写单价' }]}
            >
              <InputNumber min={0} precision={4} step={0.01} style={{ width: '100%' }} addonAfter="元" />
            </Form.Item>
          </Col>
          <Col span={12}>
            <Form.Item name="free_quota" label="免费额度" tooltip="只有第一档的免费额度生效，且当月只扣一次">
              <InputNumber min={0} precision={2} style={{ width: '100%' }} />
            </Form.Item>
          </Col>
        </Row>
        <Row gutter={12}>
          <Col span={12}>
            <Form.Item
              name="effective_date"
              label="生效日期"
              rules={[{ required: true, message: '请选择生效日期' }]}
            >
              <DatePicker style={{ width: '100%' }} />
            </Form.Item>
          </Col>
          <Col span={12}>
            <Form.Item
              name="expire_date"
              label="失效日期"
              dependencies={['effective_date']}
              rules={[
                ({ getFieldValue }) => ({
                  validator(_, value) {
                    if (!value) return Promise.resolve()
                    const start = getFieldValue('effective_date')
                    return !start || !value.isBefore(start, 'day')
                      ? Promise.resolve()
                      : Promise.reject(new Error('失效日期不能早于生效日期'))
                  },
                }),
              ]}
            >
              <DatePicker style={{ width: '100%' }} placeholder="留空表示长期有效" />
            </Form.Item>
          </Col>
        </Row>
        <Row gutter={12}>
          <Col span={12}>
            <Form.Item name="status" label="状态">
              <Select
                options={Object.entries(PRICE_STATUS).map(([k, label]) => ({ value: Number(k), label }))}
              />
            </Form.Item>
          </Col>
          <Col span={12}>
            <Form.Item name="remark" label="备注">
              <Input maxLength={255} placeholder="可留空" />
            </Form.Item>
          </Col>
        </Row>
      </Form>
    </Modal>
  )
}
