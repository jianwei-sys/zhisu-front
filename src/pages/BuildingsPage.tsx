import { useState } from 'react'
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
import { PlusOutlined, ReloadOutlined } from '@ant-design/icons'
import type { ColumnsType } from 'antd/es/table'
import { buildingApi } from '../api/dorm'
import { GENDER_TYPE, type DormBuilding } from '../api/types'
import { useAuth } from '../store/auth'

interface FormValues {
  building_code: string
  building_name: string
  campus?: string
  gender_type: number
  floor_count: number
  status: number
  manager_id?: number | null
}

export default function BuildingsPage() {
  const qc = useQueryClient()
  const { can } = useAuth()
  const [open, setOpen] = useState(false)
  const [editing, setEditing] = useState<DormBuilding | null>(null)
  const [form] = Form.useForm<FormValues>()

  const list = useQuery({ queryKey: ['buildings'], queryFn: buildingApi.list })

  const save = useMutation({
    mutationFn: async (values: FormValues) =>
      editing ? buildingApi.update(editing.id, values) : buildingApi.create(values),
    onSuccess: () => {
      message.success(editing ? '已保存' : '已创建')
      setOpen(false)
      setEditing(null)
      form.resetFields()
      qc.invalidateQueries({ queryKey: ['buildings'] })
    },
  })

  const openCreate = () => {
    setEditing(null)
    form.setFieldsValue({
      building_code: '',
      building_name: '',
      gender_type: 0,
      floor_count: 1,
      status: 1,
    })
    setOpen(true)
  }

  const openEdit = (row: DormBuilding) => {
    setEditing(row)
    form.setFieldsValue({
      building_code: row.building_code,
      building_name: row.building_name,
      campus: row.campus ?? undefined,
      gender_type: row.gender_type,
      floor_count: row.floor_count,
      status: row.status,
      manager_id: row.manager_id ?? undefined,
    })
    setOpen(true)
  }

  const columns: ColumnsType<DormBuilding> = [
    { title: '编号', dataIndex: 'building_code', width: 120 },
    { title: '名称', dataIndex: 'building_name' },
    { title: '校区', dataIndex: 'campus', render: (v) => v || '-' },
    {
      title: '性别',
      dataIndex: 'gender_type',
      width: 80,
      render: (v: number) => GENDER_TYPE[v] ?? v,
    },
    { title: '层数', dataIndex: 'floor_count', width: 80 },
    { title: '房间数', dataIndex: 'room_count', width: 100 },
    {
      title: '状态',
      dataIndex: 'status',
      width: 90,
      render: (v: number) => <Tag color={v === 1 ? 'green' : 'default'}>{v === 1 ? '开放' : '关闭'}</Tag>,
    },
    {
      title: '操作',
      width: 100,
      render: (_, row) =>
        can('dorm:building:write') ? (
          <Button type="link" size="small" onClick={() => openEdit(row)}>
            编辑
          </Button>
        ) : null,
    },
  ]

  return (
    <>
      <div className="page-toolbar">
        {can('dorm:building:write') && (
          <Button type="primary" icon={<PlusOutlined />} onClick={openCreate}>
            新增楼栋
          </Button>
        )}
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
        title={editing ? '编辑楼栋' : '新增楼栋'}
        open={open}
        onCancel={() => setOpen(false)}
        onOk={() => form.submit()}
        confirmLoading={save.isPending}
        destroyOnClose
      >
        <Form form={form} layout="vertical" onFinish={(v) => save.mutate(v)} preserve={false}>
          <Form.Item name="building_code" label="楼栋编号" rules={[{ required: true, message: '请输入编号' }]}>
            <Input placeholder="如 B01" maxLength={32} />
          </Form.Item>
          <Form.Item name="building_name" label="楼栋名称" rules={[{ required: true, message: '请输入名称' }]}>
            <Input placeholder="如 一号楼" maxLength={128} />
          </Form.Item>
          <Form.Item name="campus" label="校区">
            <Input maxLength={64} />
          </Form.Item>
          <Space size="middle" style={{ display: 'flex' }}>
            <Form.Item name="gender_type" label="性别限制" style={{ flex: 1 }}>
              <Select
                options={Object.entries(GENDER_TYPE).map(([k, label]) => ({
                  value: Number(k),
                  label,
                }))}
              />
            </Form.Item>
            <Form.Item name="floor_count" label="层数" style={{ flex: 1 }}>
              <InputNumber min={1} max={99} style={{ width: '100%' }} />
            </Form.Item>
            <Form.Item name="status" label="状态" style={{ flex: 1 }}>
              <Select
                options={[
                  { value: 1, label: '开放' },
                  { value: 0, label: '关闭' },
                ]}
              />
            </Form.Item>
          </Space>
          <Form.Item name="manager_id" label="楼栋负责人 user_id">
            <InputNumber min={1} style={{ width: '100%' }} placeholder="可留空" />
          </Form.Item>
        </Form>
      </Modal>
    </>
  )
}
