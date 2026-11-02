import { useMemo, useState } from 'react'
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
  Typography,
  message,
} from 'antd'
import { PlusOutlined, ReloadOutlined } from '@ant-design/icons'
import type { ColumnsType } from 'antd/es/table'
import { categoryApi } from '../api/knowledge'
import { ORG_STATUS, type KbCategory } from '../api/types'
import { useDebounced } from '../utils/useDebounced'
import { useAuth } from '../store/auth'

interface FormValues {
  parent_id?: number
  name: string
  code: string
  sort: number
  status: number
}

/** 顶级分类在后端用 parent_id=0 表示（列是 NOT NULL） */
const ROOT_PARENT = 0

export default function KnowledgeCategoriesPage() {
  const qc = useQueryClient()
  const { can } = useAuth()
  const [kw, setKw] = useState('')
  const debounced = useDebounced(kw)
  const [open, setOpen] = useState(false)
  const [editing, setEditing] = useState<KbCategory | null>(null)
  const [form] = Form.useForm<FormValues>()

  const list = useQuery({
    queryKey: ['kb-categories', { keyword: debounced }],
    queryFn: () => categoryApi.list({ size: 100, name: debounced.trim() || undefined }),
  })

  const rows = list.data ?? []
  const nameOf = useMemo(() => {
    const map = new Map<number, string>()
    rows.forEach((r) => map.set(r.id, r.name))
    return map
  }, [rows])

  const save = useMutation({
    mutationFn: (values: FormValues) => {
      const payload = {
        parent_id: values.parent_id ?? ROOT_PARENT,
        name: values.name.trim(),
        code: values.code.trim(),
        sort: values.sort ?? 0,
        status: values.status,
      }
      return editing
        ? categoryApi.update(editing.id, payload)
        : categoryApi.create(payload)
    },
    onSuccess: () => {
      message.success(editing ? '分类已更新' : '分类已创建')
      qc.invalidateQueries({ queryKey: ['kb-categories'] })
      setOpen(false)
      setEditing(null)
    },
  })

  const remove = useMutation({
    mutationFn: (id: number) => categoryApi.remove(id),
    onSuccess: () => {
      message.success('分类已删除')
      qc.invalidateQueries({ queryKey: ['kb-categories'] })
    },
  })

  const openCreate = () => {
    setEditing(null)
    form.setFieldsValue({ parent_id: undefined, name: '', code: '', sort: 0, status: 1 })
    setOpen(true)
  }

  const openEdit = (row: KbCategory) => {
    setEditing(row)
    form.setFieldsValue({
      parent_id: row.parent_id || undefined,
      name: row.name,
      code: row.code,
      sort: row.sort,
      status: row.status,
    })
    setOpen(true)
  }

  const columns: ColumnsType<KbCategory> = [
    { title: '名称', dataIndex: 'name', ellipsis: true },
    { title: '编码', dataIndex: 'code', width: 140 },
    {
      title: '上级分类',
      dataIndex: 'parent_id',
      width: 160,
      render: (v: number) => (v ? nameOf.get(v) ?? `#${v}` : '顶级'),
    },
    { title: '排序', dataIndex: 'sort', width: 80, align: 'right' },
    {
      title: '状态',
      dataIndex: 'status',
      width: 90,
      render: (v: number) => (
        <Tag color={v === 1 ? 'green' : 'default'}>{ORG_STATUS[v] ?? v}</Tag>
      ),
    },
    {
      title: '操作',
      width: 130,
      render: (_, row) =>
        can('kb:manage') ? (
          <Space size={0}>
            <Button type="link" size="small" onClick={() => openEdit(row)}>
              编辑
            </Button>
            <Popconfirm
              title="确认删除该分类？"
              description="分类下若还有文档，删除后文档会变成无分类归属"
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
        <Input
          allowClear
          placeholder="按分类名称搜索"
          style={{ width: 220 }}
          value={kw}
          onChange={(e) => setKw(e.target.value)}
        />
        {can('kb:manage') && (
          <Button type="primary" icon={<PlusOutlined />} onClick={openCreate}>
            新增分类
          </Button>
        )}
        <Button icon={<ReloadOutlined />} loading={list.isFetching} onClick={() => list.refetch()}>
          刷新
        </Button>
        <Typography.Text type="secondary" style={{ alignSelf: 'center' }}>
          顶级分类的 parent_id 是 0；分类编码由人工维护，后端不校验重复
        </Typography.Text>
      </div>

      <Table
        rowKey="id"
        size="middle"
        loading={list.isLoading}
        columns={columns}
        dataSource={rows}
        pagination={{ pageSize: 20, showSizeChanger: false }}
      />

      <Modal
        title={editing ? '编辑分类' : '新增分类'}
        open={open}
        onCancel={() => {
          setOpen(false)
          setEditing(null)
        }}
        onOk={() => form.submit()}
        confirmLoading={save.isPending}
        destroyOnClose
      >
        <Form form={form} layout="vertical" onFinish={(v) => save.mutate(v)} preserve={false}>
          <Form.Item name="parent_id" label="上级分类" tooltip="留空表示顶级分类">
            <Select
              allowClear
              placeholder="留空 = 顶级分类"
              options={rows
                .filter((r) => r.id !== editing?.id)
                .map((r) => ({ value: r.id, label: r.name }))}
            />
          </Form.Item>
          <Form.Item
            name="name"
            label="分类名称"
            rules={[{ required: true, whitespace: true, message: '请填写分类名称' }, { max: 128 }]}
          >
            <Input maxLength={128} placeholder="如 住宿管理规定" />
          </Form.Item>
          <Form.Item
            name="code"
            label="分类编码"
            rules={[{ required: true, whitespace: true, message: '请填写分类编码' }, { max: 64 }]}
          >
            <Input maxLength={64} placeholder="如 dorm-rules" />
          </Form.Item>
          <Space size={12} style={{ display: 'flex' }}>
            <Form.Item name="sort" label="排序" style={{ flex: 1 }} tooltip="数字越小越靠前">
              <InputNumber precision={0} style={{ width: '100%' }} />
            </Form.Item>
            <Form.Item name="status" label="状态" style={{ flex: 1 }}>
              <Select
                options={Object.entries(ORG_STATUS).map(([k, label]) => ({
                  value: Number(k),
                  label,
                }))}
              />
            </Form.Item>
          </Space>
        </Form>
      </Modal>
    </>
  )
}
