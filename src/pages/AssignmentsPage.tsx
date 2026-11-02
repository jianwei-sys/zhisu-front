import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  Button,
  DatePicker,
  Form,
  Input,
  Modal,
  Select,
  Space,
  Table,
  Tag,
  message,
} from 'antd'
import { LoginOutlined, ReloadOutlined, SwapOutlined } from '@ant-design/icons'
import type { ColumnsType } from 'antd/es/table'
import dayjs, { type Dayjs } from 'dayjs'
import { assignmentApi, bedApi, buildingApi, roomApi } from '../api/dorm'
import { studentApi } from '../api/org'
import { ASSIGN_STATUS, BED_STATUS, type DormAssignment } from '../api/types'
import { useAuth } from '../store/auth'
import { useDebounced } from '../utils/useDebounced'
import TransferModal from '../components/dorm/TransferModal'
import CheckoutModal from '../components/dorm/CheckoutModal'

interface AssignForm {
  building_id: number
  room_id: number
  bed_id: number
  student_id: number
  check_in_date?: Dayjs
  remark?: string
}

export default function AssignmentsPage() {
  const qc = useQueryClient()
  const { can } = useAuth()
  const [open, setOpen] = useState(false)
  const [transferRow, setTransferRow] = useState<DormAssignment | null>(null)
  const [checkoutRow, setCheckoutRow] = useState<DormAssignment | null>(null)
  const [form] = Form.useForm<AssignForm>()
  const buildingId = Form.useWatch('building_id', form)
  const roomId = Form.useWatch('room_id', form)

  const assignments = useQuery({
    queryKey: ['assignments'],
    queryFn: () => assignmentApi.list({ size: 100 }),
  })
  const buildings = useQuery({ queryKey: ['buildings'], queryFn: buildingApi.list })
  const rooms = useQuery({
    queryKey: ['rooms', { buildingId }],
    queryFn: () => roomApi.list({ building_id: buildingId, size: 100 }),
    enabled: !!buildingId,
  })
  const beds = useQuery({
    queryKey: ['beds', { roomId }],
    queryFn: () => bedApi.list({ room_id: roomId }),
    enabled: !!roomId,
  })
  // 学生下拉改用组织域档案，取代手填 user_id（住宿分配的 student_id 就是 sys_user.id）
  // 列表里这份只用于把 id 翻成学号（前 100 条），下拉走下面的远程按学号搜索
  const students = useQuery({
    queryKey: ['org-options', 'students'],
    queryFn: () => studentApi.list({ size: 100 }),
    staleTime: 60_000,
  })
  const [studentKw, setStudentKw] = useState('')
  const studentKwDebounced = useDebounced(studentKw)
  const studentSearch = useQuery({
    queryKey: ['org-options', 'students', { kw: studentKwDebounced }],
    queryFn: () => studentApi.list({ student_no: studentKwDebounced.trim() || undefined, size: 50 }),
    enabled: open && !!studentKwDebounced.trim(),
    staleTime: 30_000,
  })
  const studentOptions = (
    (studentKwDebounced.trim() ? studentSearch.data : students.data) ?? []
  ).map((st) => ({ value: st.user_id, label: `${st.student_no} · user_id ${st.user_id}` }))

  const invalidate = () => {
    qc.invalidateQueries({ queryKey: ['assignments'] })
    qc.invalidateQueries({ queryKey: ['beds'] })
    qc.invalidateQueries({ queryKey: ['rooms'] })
    qc.invalidateQueries({ queryKey: ['buildings'] })
  }

  const assign = useMutation({
    mutationFn: (values: AssignForm) =>
      assignmentApi.create({
        student_id: values.student_id,
        bed_id: values.bed_id,
        check_in_date: values.check_in_date?.format('YYYY-MM-DD'),
        remark: values.remark,
      }),
    onSuccess: () => {
      message.success('入住办理成功')
      setOpen(false)
      invalidate()
    },
  })

  const openAssign = () => {
    setStudentKw('')
    form.resetFields()
    form.setFieldsValue({ check_in_date: dayjs() })
    setOpen(true)
  }

  const columns: ColumnsType<DormAssignment> = [
    { title: '记录号', dataIndex: 'id', width: 90 },
    {
      title: '学生',
      dataIndex: 'student_id',
      width: 160,
      render: (v: number) => {
        const s = students.data?.find((x) => x.user_id === v)
        return s ? `${s.student_no}（#${v}）` : `#${v}`
      },
    },
    {
      title: '楼栋',
      dataIndex: 'building_id',
      width: 140,
      render: (v: number) => buildings.data?.find((b) => b.id === v)?.building_name ?? v,
    },
    { title: '房间 id', dataIndex: 'room_id', width: 100 },
    { title: '床位 id', dataIndex: 'bed_id', width: 100 },
    { title: '入住日期', dataIndex: 'check_in_date', width: 120 },
    { title: '退宿日期', dataIndex: 'check_out_date', width: 120, render: (v) => v || '-' },
    {
      title: '状态',
      dataIndex: 'status',
      width: 90,
      render: (v: number) => {
        const color = v === 1 ? 'green' : v === 2 ? 'default' : 'red'
        return <Tag color={color}>{ASSIGN_STATUS[v] ?? v}</Tag>
      },
    },
    {
      title: '操作',
      width: 170,
      render: (_, row) =>
        can('dorm:assignment:manage') && row.status === 1 ? (
          <Space size={0}>
            <Button
              type="link"
              size="small"
              icon={<SwapOutlined />}
              onClick={() => setTransferRow(row)}
            >
              调宿
            </Button>
            <Button
              type="link"
              size="small"
              danger
              icon={<LoginOutlined />}
              onClick={() => setCheckoutRow(row)}
            >
              退宿
            </Button>
          </Space>
        ) : null,
    },
  ]

  return (
    <>
      <div className="page-toolbar">
        {can('dorm:assignment:manage') && (
          <Button type="primary" icon={<SwapOutlined />} onClick={openAssign}>
            办理入住
          </Button>
        )}
        <Button icon={<ReloadOutlined />} onClick={() => assignments.refetch()}>
          刷新
        </Button>
      </div>

      <Table
        rowKey="id"
        size="middle"
        loading={assignments.isLoading}
        columns={columns}
        dataSource={assignments.data ?? []}
        pagination={{ pageSize: 20, showSizeChanger: false }}
      />

      <Modal
        title="办理入住"
        open={open}
        onCancel={() => setOpen(false)}
        onOk={() => form.submit()}
        confirmLoading={assign.isPending}
        destroyOnClose
      >
        <Form form={form} layout="vertical" onFinish={(v) => assign.mutate(v)} preserve={false}>
          <Form.Item name="building_id" label="楼栋" rules={[{ required: true, message: '请选择楼栋' }]}>
            <Select
              options={(buildings.data ?? []).map((b) => ({ value: b.id, label: b.building_name }))}
              onChange={() => {
                form.setFieldValue('room_id', undefined)
                form.setFieldValue('bed_id', undefined)
              }}
            />
          </Form.Item>
          <Form.Item name="room_id" label="房间" rules={[{ required: true, message: '请选择房间' }]}>
            <Select
              disabled={!buildingId}
              loading={rooms.isLoading}
              options={(rooms.data ?? []).map((r) => ({
                value: r.id,
                label: `${r.room_no}（${r.bed_used}/${r.bed_total}）`,
              }))}
              onChange={() => form.setFieldValue('bed_id', undefined)}
            />
          </Form.Item>
          <Form.Item name="bed_id" label="床位" rules={[{ required: true, message: '请选择床位' }]}>
            <Select
              disabled={!roomId}
              loading={beds.isLoading}
              options={(beds.data ?? []).map((b) => ({
                value: b.id,
                label: `${b.bed_no} 号床 · ${BED_STATUS[b.status] ?? b.status}`,
                disabled: b.status !== 1 || b.student_id !== null,
              }))}
            />
          </Form.Item>
          <Form.Item
            name="student_id"
            label="学生"
            rules={[{ required: true, message: '请选择学生' }]}
            tooltip="从学生档案里选，提交的是该学生的 user_id；档案里没有就去「组织档案 → 学生档案」先录入"
          >
            <Select
              showSearch
              filterOption={false}
              onSearch={setStudentKw}
              loading={studentSearch.isFetching}
              notFoundContent={
                (students.data?.length ?? 0) === 0 ? '学生档案为空，请先去组织档案录入' : undefined
              }
              placeholder="输入学号搜索（支持模糊）"
              options={studentOptions}
            />
          </Form.Item>
          <Form.Item name="check_in_date" label="入住日期">
            <DatePicker style={{ width: '100%' }} />
          </Form.Item>
          <Form.Item name="remark" label="备注">
            <Input.TextArea rows={2} maxLength={500} placeholder="可留空" />
          </Form.Item>
        </Form>
      </Modal>

      <TransferModal assignment={transferRow} onClose={() => setTransferRow(null)} />
      <CheckoutModal assignment={checkoutRow} onClose={() => setCheckoutRow(null)} />
    </>
  )
}
