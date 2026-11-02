import { useEffect, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  Alert,
  Col,
  DatePicker,
  Descriptions,
  Form,
  Input,
  Modal,
  Row,
  Select,
  Typography,
  message,
} from 'antd'
import dayjs, { type Dayjs } from 'dayjs'
import { assignmentApi, bedApi, buildingApi, roomApi } from '../../api/dorm'
import { BED_STATUS, type DormAssignment } from '../../api/types'

interface FormValues {
  building_id: number
  room_id: number
  bed_id: number
  check_in_date?: Dayjs
  remark?: string
}

/**
 * 调宿：后端不是改原记录，而是「原记录置退宿 + 新建一条 assign_type=2 的记录」，
 * 所以同一学生会留下多条历史，这里要提示清楚原床位会被释放。
 */
export default function TransferModal({
  assignment,
  onClose,
}: {
  assignment: DormAssignment | null
  onClose: () => void
}) {
  const qc = useQueryClient()
  const [form] = Form.useForm<FormValues>()
  const [buildingId, setBuildingId] = useState<number | undefined>()
  const [roomId, setRoomId] = useState<number | undefined>()

  const buildings = useQuery({ queryKey: ['buildings'], queryFn: buildingApi.list })
  const rooms = useQuery({
    queryKey: ['rooms', { buildingId: buildingId ?? 'transfer' }],
    queryFn: () => roomApi.list({ building_id: buildingId, size: 100 }),
    enabled: !!buildingId,
  })
  const beds = useQuery({
    queryKey: ['beds', { roomId: roomId ?? 'transfer' }],
    queryFn: () => bedApi.list({ room_id: roomId }),
    enabled: !!roomId,
  })

  useEffect(() => {
    if (!assignment) return
    // 默认落地在原来的楼栋，方便就近换床
    setBuildingId(assignment.building_id)
    setRoomId(undefined)
    form.setFieldsValue({
      building_id: assignment.building_id,
      room_id: undefined,
      bed_id: undefined,
      check_in_date: dayjs(),
      remark: undefined,
    })
  }, [assignment, form])

  const save = useMutation({
    mutationFn: (values: FormValues) =>
      assignmentApi.transfer(assignment!.id, {
        bed_id: values.bed_id,
        check_in_date: values.check_in_date ? values.check_in_date.format('YYYY-MM-DD') : undefined,
        remark: values.remark?.trim() || undefined,
      }),
    onSuccess: () => {
      message.success('调宿完成：原床位已释放，历史记录保留')
      qc.invalidateQueries({ queryKey: ['assignments'] })
      qc.invalidateQueries({ queryKey: ['beds'] })
      qc.invalidateQueries({ queryKey: ['rooms'] })
      qc.invalidateQueries({ queryKey: ['buildings'] })
      onClose()
    },
    // 失败（400 同床位 / 新床位已占 / 403 越权）由请求层提示，弹窗保持打开
  })

  const bedOptions = (beds.data ?? []).map((b) => {
    const usable = b.status === 1 && b.student_id === null
    return {
      value: b.id,
      label: `${b.bed_no} 号床 · ${usable ? '空闲' : BED_STATUS[b.status] ?? '不可用'}`,
      disabled: !usable || b.id === assignment?.bed_id,
    }
  })

  return (
    <Modal
      title={assignment ? `调宿 · 记录 #${assignment.id}` : '调宿'}
      open={!!assignment}
      onCancel={onClose}
      onOk={() => form.submit()}
      okText="确认调宿"
      confirmLoading={save.isPending}
      destroyOnClose
      width={620}
    >
      <Alert
        type="warning"
        showIcon
        style={{ marginBottom: 16 }}
        message="调宿 = 原记录退宿 + 新建一条调宿记录"
        description="原床位会立即释放，两条记录都会保留在列表里（新记录类型为「调宿」），可按退宿日期追溯轨迹。"
      />

      {assignment && (
        <Descriptions size="small" column={2} bordered style={{ marginBottom: 16 }}>
          <Descriptions.Item label="学生 user_id">{assignment.student_id}</Descriptions.Item>
          <Descriptions.Item label="当前床位">#{assignment.bed_id}</Descriptions.Item>
          <Descriptions.Item label="原房间">#{assignment.room_id}</Descriptions.Item>
          <Descriptions.Item label="入住日期">{assignment.check_in_date}</Descriptions.Item>
        </Descriptions>
      )}

      <Form form={form} layout="vertical" onFinish={(v) => save.mutate(v)} preserve={false}>
        <Row gutter={12}>
          <Col span={12}>
            <Form.Item name="building_id" label="新楼栋" rules={[{ required: true }]}>
              <Select
                showSearch
                optionFilterProp="label"
                placeholder="选择楼栋"
                onChange={(v) => {
                  setBuildingId(v)
                  setRoomId(undefined)
                  form.setFieldsValue({ room_id: undefined, bed_id: undefined })
                }}
                options={(buildings.data ?? []).map((b) => ({ value: b.id, label: b.building_name }))}
              />
            </Form.Item>
          </Col>
          <Col span={12}>
            <Form.Item name="room_id" label="新房间" rules={[{ required: true, message: '请选择房间' }]}>
              <Select
                showSearch
                optionFilterProp="label"
                placeholder={buildingId ? '选择房间' : '先选楼栋'}
                disabled={!buildingId}
                onChange={(v) => {
                  setRoomId(v)
                  form.setFieldsValue({ bed_id: undefined })
                }}
                options={(rooms.data ?? []).map((r) => ({ value: r.id, label: r.room_no }))}
              />
            </Form.Item>
          </Col>
        </Row>

        <Form.Item
          name="bed_id"
          label="新床位"
          rules={[{ required: true, message: '请选择新床位' }]}
          extra="只列出空闲床位；当前床位与已占用/维修中的床位不可选"
        >
          <Select
            placeholder={roomId ? '选择床位' : '先选房间'}
            disabled={!roomId}
            loading={beds.isFetching}
            options={bedOptions}
          />
        </Form.Item>

        <Row gutter={12}>
          <Col span={12}>
            <Form.Item name="check_in_date" label="新床位入住日期">
              <DatePicker style={{ width: '100%' }} />
            </Form.Item>
          </Col>
          <Col span={12}>
            <Form.Item name="remark" label="调宿原因">
              <Input maxLength={200} placeholder="如 与室友矛盾 / 楼层调整" />
            </Form.Item>
          </Col>
        </Row>
      </Form>

      <Typography.Text type="secondary">
        跨楼栋调宿会同时重算原楼栋与新楼栋的入住统计。
      </Typography.Text>
    </Modal>
  )
}
