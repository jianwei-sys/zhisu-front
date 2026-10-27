import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  Button,
  Form,
  Input,
  InputNumber,
  Modal,
  Popconfirm,
  Select,
  Space,
  Table,
  Tag,
  message,
} from 'antd'
import { PlusOutlined, ReloadOutlined } from '@ant-design/icons'
import type { ColumnsType } from 'antd/es/table'
import { buildingApi, roomApi } from '../api/dorm'
import { GENDER_TYPE, ROOM_STATUS, ROOM_TYPE, type DormRoom } from '../api/types'
import { useAuth } from '../store/auth'

interface FormValues {
  building_id: number
  room_no: string
  floor: number
  room_type: number
  bed_total: number
  gender_type: number
  status: number
  has_aircon: boolean
  has_bathroom: boolean
  remark?: string
}

export default function RoomsPage() {
  const qc = useQueryClient()
  const { can } = useAuth()
  const [buildingId, setBuildingId] = useState<number | undefined>()
  const [open, setOpen] = useState(false)
  const [editing, setEditing] = useState<DormRoom | null>(null)
  const [form] = Form.useForm<FormValues>()

  const buildings = useQuery({ queryKey: ['buildings'], queryFn: buildingApi.list })
  const rooms = useQuery({
    queryKey: ['rooms', { buildingId }],
    queryFn: () => roomApi.list({ building_id: buildingId, size: 100 }),
  })

  const invalidate = () => {
    qc.invalidateQueries({ queryKey: ['rooms'] })
    qc.invalidateQueries({ queryKey: ['buildings'] })
  }

  const save = useMutation({
    mutationFn: async (values: FormValues) =>
      editing ? roomApi.update(editing.id, values) : roomApi.create(values),
    onSuccess: () => {
      message.success(editing ? '已保存' : '已创建，床位已按数量自动生成')
      setOpen(false)
      setEditing(null)
      invalidate()
    },
  })

  const remove = useMutation({
    mutationFn: (id: number) => roomApi.remove(id),
    onSuccess: () => {
      message.success('已删除')
      invalidate()
    },
  })

  const openCreate = () => {
    setEditing(null)
    form.setFieldsValue({
      building_id: buildingId ?? buildings.data?.[0]?.id,
      room_no: '',
      floor: 1,
      room_type: 4,
      bed_total: 4,
      gender_type: 0,
      status: 1,
      has_aircon: false,
      has_bathroom: false,
    })
    setOpen(true)
  }

  const openEdit = (row: DormRoom) => {
    setEditing(row)
    form.setFieldsValue({
      building_id: row.building_id,
      room_no: row.room_no,
      floor: row.floor,
      room_type: row.room_type,
      bed_total: row.bed_total,
      gender_type: row.gender_type,
      status: row.status,
      has_aircon: row.has_aircon,
      has_bathroom: row.has_bathroom,
      remark: row.remark ?? undefined,
    })
    setOpen(true)
  }

  const columns: ColumnsType<DormRoom> = [
    { title: '房间号', dataIndex: 'room_no', width: 110 },
    {
      title: '楼栋',
      dataIndex: 'building_id',
      width: 140,
      render: (v: number) => buildings.data?.find((b) => b.id === v)?.building_name ?? v,
    },
    { title: '楼层', dataIndex: 'floor', width: 70 },
    {
      title: '房型',
      dataIndex: 'room_type',
      width: 90,
      render: (v: number) => ROOM_TYPE[v] ?? v,
    },
    {
      title: '床位',
      width: 110,
      render: (_, row) => `${row.bed_used} / ${row.bed_total}`,
    },
    {
      title: '性别',
      dataIndex: 'gender_type',
      width: 70,
      render: (v: number) => GENDER_TYPE[v] ?? v,
    },
    {
      title: '状态',
      dataIndex: 'status',
      width: 90,
      render: (v: number) => {
        const color = v === 1 ? 'green' : v === 2 ? 'blue' : v === 3 ? 'orange' : 'default'
        return <Tag color={color}>{ROOM_STATUS[v] ?? v}</Tag>
      },
    },
    {
      title: '设施',
      width: 130,
      render: (_, row) => (
        <Space size={4}>
          {row.has_aircon && <Tag>空调</Tag>}
          {row.has_bathroom && <Tag>独卫</Tag>}
        </Space>
      ),
    },
    {
      title: '操作',
      width: 140,
      render: (_, row) =>
        can('dorm:room:write') ? (
          <Space size={0}>
            <Button type="link" size="small" onClick={() => openEdit(row)}>
              编辑
            </Button>
            <Popconfirm
              title="确认删除该房间？"
              description="有在住学生或启用中的水电表时会被拒绝"
              onConfirm={() => remove.mutate(row.id)}
            >
              <Button type="link" size="small" danger>
                删除
              </Button>
            </Popconfirm>
          </Space>
        ) : null,
    },
  ]

  return (
    <>
      <div className="page-toolbar">
        <Select
          allowClear
          placeholder="按楼栋筛选"
          style={{ width: 200 }}
          value={buildingId}
          onChange={setBuildingId}
          options={(buildings.data ?? []).map((b) => ({ value: b.id, label: b.building_name }))}
        />
        {can('dorm:room:write') && (
          <Button type="primary" icon={<PlusOutlined />} onClick={openCreate}>
            新增房间
          </Button>
        )}
        <Button icon={<ReloadOutlined />} onClick={() => rooms.refetch()}>
          刷新
        </Button>
      </div>

      <Table
        rowKey="id"
        size="middle"
        loading={rooms.isLoading}
        columns={columns}
        dataSource={rooms.data ?? []}
        pagination={{ pageSize: 20, showSizeChanger: false }}
      />

      <Modal
        title={editing ? '编辑房间' : '新增房间'}
        open={open}
        onCancel={() => setOpen(false)}
        onOk={() => form.submit()}
        confirmLoading={save.isPending}
        destroyOnClose
      >
        <Form form={form} layout="vertical" onFinish={(v) => save.mutate(v)} preserve={false}>
          <Form.Item name="building_id" label="所属楼栋" rules={[{ required: true, message: '请选择楼栋' }]}>
            <Select
              options={(buildings.data ?? []).map((b) => ({ value: b.id, label: b.building_name }))}
            />
          </Form.Item>
          <Space size="middle" style={{ display: 'flex' }}>
            <Form.Item name="room_no" label="房间号" rules={[{ required: true, message: '请输入房间号' }]} style={{ flex: 1 }}>
              <Input placeholder="如 101" maxLength={32} />
            </Form.Item>
            <Form.Item name="floor" label="楼层" style={{ flex: 1 }}>
              <InputNumber min={1} max={99} style={{ width: '100%' }} />
            </Form.Item>
          </Space>
          <Space size="middle" style={{ display: 'flex' }}>
            <Form.Item name="room_type" label="房型" style={{ flex: 1 }}>
              <Select
                options={Object.entries(ROOM_TYPE).map(([k, label]) => ({
                  value: Number(k),
                  label,
                }))}
              />
            </Form.Item>
            <Form.Item name="bed_total" label="床位数" style={{ flex: 1 }} tooltip="保存后自动生成对应数量的床位">
              <InputNumber min={0} max={20} style={{ width: '100%' }} />
            </Form.Item>
            <Form.Item name="status" label="状态" style={{ flex: 1 }}>
              <Select
                options={Object.entries(ROOM_STATUS).map(([k, label]) => ({
                  value: Number(k),
                  label,
                }))}
              />
            </Form.Item>
          </Space>
          <Space size="middle" style={{ display: 'flex' }}>
            <Form.Item name="gender_type" label="性别限制" style={{ flex: 1 }}>
              <Select
                options={Object.entries(GENDER_TYPE).map(([k, label]) => ({
                  value: Number(k),
                  label,
                }))}
              />
            </Form.Item>
            <Form.Item name="has_aircon" label="空调" style={{ flex: 1 }}>
              <Select
                options={[
                  { value: true, label: '有' },
                  { value: false, label: '无' },
                ]}
              />
            </Form.Item>
            <Form.Item name="has_bathroom" label="独卫" style={{ flex: 1 }}>
              <Select
                options={[
                  { value: true, label: '有' },
                  { value: false, label: '无' },
                ]}
              />
            </Form.Item>
          </Space>
          <Form.Item name="remark" label="备注">
            <Input.TextArea rows={2} maxLength={255} />
          </Form.Item>
        </Form>
      </Modal>
    </>
  )
}
