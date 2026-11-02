import { useMutation, useQueryClient } from '@tanstack/react-query'
import {
  DatePicker,
  Form,
  Input,
  InputNumber,
  Modal,
  Select,
  Typography,
  message,
} from 'antd'
import { useEffect } from 'react'
import dayjs, { type Dayjs } from 'dayjs'
import { meterApi, readingApi } from '../../api/utility'
import {
  METER_STATUS,
  METER_TYPE,
  type DormBuilding,
  type DormRoom,
  type UtilityMeter,
  type UtilityReading,
} from '../../api/types'

interface MeterFormValues {
  room_id: number
  meter_type: number
  meter_no: string
  init_reading: number
  last_reading: number
  status: number
  install_time?: Dayjs | null
}

interface MeterFormProps {
  open: boolean
  editing: UtilityMeter | null
  rooms: DormRoom[]
  buildings: DormBuilding[]
  defaultRoomId?: number
  onClose: () => void
}

/** 新增/编辑表计。表号与房间+类型由后端校验，重复会返回 409/400。 */
export function MeterFormModal({
  open,
  editing,
  rooms,
  buildings,
  defaultRoomId,
  onClose,
}: MeterFormProps) {
  const qc = useQueryClient()
  const [form] = Form.useForm<MeterFormValues>()

  useEffect(() => {
    if (!open) return
    if (editing) {
      form.setFieldsValue({
        room_id: editing.room_id,
        meter_type: editing.meter_type,
        meter_no: editing.meter_no,
        init_reading: editing.init_reading,
        last_reading: editing.last_reading,
        status: editing.status,
        install_time: editing.install_time ? dayjs(editing.install_time) : null,
      })
    } else {
      form.setFieldsValue({
        room_id: defaultRoomId,
        meter_type: 2,
        meter_no: '',
        init_reading: 0,
        last_reading: 0,
        status: 1,
        install_time: null,
      })
    }
  }, [open, editing, defaultRoomId, form])

  const save = useMutation({
    mutationFn: async (values: MeterFormValues) => {
      const payload = {
        room_id: values.room_id,
        meter_type: values.meter_type,
        meter_no: values.meter_no.trim(),
        init_reading: values.init_reading ?? 0,
        last_reading: values.last_reading ?? 0,
        status: values.status,
        install_time: values.install_time ? values.install_time.format('YYYY-MM-DD HH:mm:ss') : null,
      }
      return editing ? meterApi.update(editing.id, payload) : meterApi.create(payload)
    },
    onSuccess: () => {
      message.success(editing ? '表计已更新' : '表计已新增')
      qc.invalidateQueries({ queryKey: ['meters'] })
      onClose()
    },
    // 失败保留弹窗，错误信息由请求层弹出
  })

  const roomLabel = (roomId: number) => {
    const room = rooms.find((r) => r.id === roomId)
    if (!room) return `#${roomId}`
    const building = buildings.find((b) => b.id === room.building_id)
    return `${building?.building_name ?? `#${room.building_id}`} / ${room.room_no}`
  }

  return (
    <Modal
      title={editing ? `编辑表计 ${editing.meter_no}` : '新增表计'}
      open={open}
      onCancel={onClose}
      onOk={() => form.submit()}
      confirmLoading={save.isPending}
      destroyOnClose
    >
      <Form form={form} layout="vertical" onFinish={(v) => save.mutate(v)} preserve={false}>
        <Form.Item name="room_id" label="所属房间" rules={[{ required: true, message: '请选择房间' }]}>
          <Select
            showSearch
            optionFilterProp="label"
            placeholder="按楼栋 / 房间号搜索"
            options={rooms.map((r) => ({ value: r.id, label: roomLabel(r.id) }))}
          />
        </Form.Item>
        <Form.Item name="meter_type" label="表计类型" rules={[{ required: true, message: '请选择类型' }]}>
          <Select options={Object.entries(METER_TYPE).map(([k, label]) => ({ value: Number(k), label }))} />
        </Form.Item>
        <Form.Item
          name="meter_no"
          label="表号"
          rules={[{ required: true, message: '请填写表号' }, { max: 64, message: '最多 64 字符' }]}
        >
          <Input placeholder="如 E-2024-001" maxLength={64} />
        </Form.Item>
        <Form.Item name="init_reading" label="初始读数" tooltip="装表时的读数，用于首期用量计算">
          <InputNumber min={0} precision={2} style={{ width: '100%' }} />
        </Form.Item>
        <Form.Item
          name="last_reading"
          label="上次读数"
          tooltip="抄表后由后端自动更新，新增表计通常等于初始读数"
        >
          <InputNumber min={0} precision={2} style={{ width: '100%' }} />
        </Form.Item>
        <Form.Item name="status" label="状态">
          <Select options={Object.entries(METER_STATUS).map(([k, label]) => ({ value: Number(k), label }))} />
        </Form.Item>
        <Form.Item name="install_time" label="安装时间">
          <DatePicker showTime style={{ width: '100%' }} />
        </Form.Item>
      </Form>
    </Modal>
  )
}

interface ReadingFormValues {
  period: Dayjs
  reading_value: number
  remark?: string
}

interface ReadingFormProps {
  open: boolean
  meter: UtilityMeter | null
  /** 该表已有抄表记录，按账期索引，用于重复账期提示 */
  readingByPeriod: Map<string, UtilityReading>
  onClose: () => void
}

/**
 * 抄表。用量由后端用「本次读数 - 上次读数」计算，前端只提交读数本身。
 * 后端不禁止同账期重复抄表，所以这里做二次确认提示。
 */
export function ReadingFormModal({ open, meter, readingByPeriod, onClose }: ReadingFormProps) {
  const qc = useQueryClient()
  const [form] = Form.useForm<ReadingFormValues>()

  useEffect(() => {
    if (open) {
      form.setFieldsValue({ period: dayjs(), reading_value: meter?.last_reading ?? 0 })
    }
  }, [open, meter, form])

  const save = useMutation({
    mutationFn: async (values: ReadingFormValues) => {
      if (!meter) return null
      return readingApi.create({
        meter_id: meter.id,
        period: values.period.format('YYYY-MM'),
        reading_value: values.reading_value,
        remark: values.remark?.trim() || undefined,
      })
    },
    onSuccess: () => {
      if (!meter) return
      message.success('抄表成功，用量已由后端计算并更新表计上次读数')
      qc.invalidateQueries({ queryKey: ['readings'] })
      qc.invalidateQueries({ queryKey: ['meters'] })
      onClose()
    },
  })

  const submit = (values: ReadingFormValues) => {
    const period = values.period.format('YYYY-MM')
    const existing = readingByPeriod.get(period)
    if (existing) {
      Modal.confirm({
        title: `账期 ${period} 已有抄表记录`,
        content: `该表在此账期已有一条读数 ${existing.reading_value} 的记录。继续新增会再写一条，出账时按全部记录汇总用量，确认继续？`,
        okText: '仍然新增',
        cancelText: '取消',
        onOk: () => save.mutate(values),
      })
      return
    }
    save.mutate(values)
  }

  return (
    <Modal
      title={meter ? `抄表 · ${meter.meter_no}` : '抄表'}
      open={open}
      onCancel={onClose}
      onOk={() => form.submit()}
      confirmLoading={save.isPending}
      destroyOnClose
    >
      {meter && (
        <Typography.Paragraph type="secondary">
          上次读数 {meter.last_reading}，用量 = 本次读数 − 上次读数（小于上次记 0）
        </Typography.Paragraph>
      )}
      <Form form={form} layout="vertical" onFinish={submit} preserve={false}>
        <Form.Item name="period" label="账期" rules={[{ required: true, message: '请选择账期' }]}>
          <DatePicker picker="month" style={{ width: '100%' }} />
        </Form.Item>
        <Form.Item
          name="reading_value"
          label="本次读数"
          rules={[{ required: true, message: '请填写本次读数' }]}
        >
          <InputNumber min={0} precision={2} style={{ width: '100%' }} />
        </Form.Item>
        <Form.Item name="remark" label="备注">
          <Input.TextArea rows={2} maxLength={255} showCount />
        </Form.Item>
      </Form>
    </Modal>
  )
}
