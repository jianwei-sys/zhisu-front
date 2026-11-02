import { useMemo, useState, type ReactNode } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  Button,
  Form,
  Input,
  Popconfirm,
  Select,
  Space,
  Table,
  Typography,
  message,
} from 'antd'
import { PlusOutlined, ReloadOutlined } from '@ant-design/icons'
import type { ColumnsType } from 'antd/es/table'
import dayjs, { type Dayjs } from 'dayjs'
import type { CrudApi, OrgListParams } from '../../api/org'
import { useDebounced } from '../../utils/useDebounced'
import { useAuth } from '../../store/auth'
import OrgEditModal from './OrgEditModal'

const LOAD_SIZE = 100

export type FieldType = 'text' | 'number' | 'select' | 'date' | 'textarea' | 'multiSelect'

export interface OrgField {
  name: string
  label: string
  type?: FieldType
  required?: boolean
  maxLength?: number
  options?: { value: number | string; label: string }[]
  tooltip?: string
  placeholder?: string
  /** 表单里占几列（24 栅格），默认 12 */
  span?: number
  /** 只在表单里出现，不进表格 */
  hideInTable?: boolean
  width?: number
  ellipsis?: boolean
  align?: 'left' | 'right'
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  render?: (value: any, row: any) => ReactNode
}

export interface OrgFilter {
  name: 'college_id' | 'class_id'
  placeholder: string
  width?: number
  options: { value: number; label: string }[]
}

interface Props<T extends { id: number }> {
  title: string
  /** 权限码前缀：college / class / student / teacher */
  perm: string
  queryKey: string
  api: CrudApi<T>
  fields: OrgField[]
  filters?: OrgFilter[]
  /** 文本搜索映射到哪个查询参数 */
  keyword?: { param: 'student_no' | 'teacher_no' | 'college_name'; placeholder: string }
  defaultValues?: Record<string, unknown>
  scrollX?: number
}

/**
 * 组织域通用 CRUD 页（规格 7.12：四个实体接口形态完全一致，写一个组件复用）。
 * 页面只声明字段、筛选器与权限前缀，增删改查、表单、分页全在这里。
 */
export default function OrgCrudPage<T extends { id: number }>({
  title,
  perm,
  queryKey,
  api,
  fields,
  filters = [],
  keyword,
  defaultValues,
  scrollX = 1200,
}: Props<T>) {
  const qc = useQueryClient()
  const { can } = useAuth()
  const [filterValues, setFilterValues] = useState<Record<string, number | undefined>>({})
  const [kw, setKw] = useState('')
  const debouncedKw = useDebounced(kw)
  const [open, setOpen] = useState(false)
  const [editing, setEditing] = useState<T | null>(null)
  const [form] = Form.useForm<Record<string, any>>()

  const params: OrgListParams = {
    size: LOAD_SIZE,
    ...filterValues,
    ...(keyword ? { [keyword.param]: debouncedKw.trim() || undefined } : {}),
  }

  const list = useQuery({
    queryKey: [queryKey, params],
    queryFn: () => api.list(params),
  })

  const save = useMutation({
    mutationFn: (values: Record<string, unknown>) => {
      const payload: Record<string, unknown> = {}
      fields.forEach((f) => {
        const v = values[f.name]
        if (f.type === 'date') {
          payload[f.name] = v ? (v as Dayjs).format('YYYY-MM-DD') : null
        } else if (v === undefined || v === '') {
          payload[f.name] = f.required ? v : null
        } else {
          payload[f.name] = v
        }
      })
      return editing
        ? api.update(editing.id, payload as Partial<T>)
        : api.create(payload as Partial<T>)
    },
    onSuccess: () => {
      message.success(editing ? '已保存' : '已创建')
      qc.invalidateQueries({ queryKey: [queryKey] })
      setOpen(false)
      setEditing(null)
    },
    // 失败（409 编号重复、403 越权、400 字段不能为空）由请求层弹提示，弹窗保持打开
  })

  const remove = useMutation({
    mutationFn: (id: number) => api.remove(id),
    onSuccess: () => {
      message.success('已删除')
      qc.invalidateQueries({ queryKey: [queryKey] })
    },
  })

  const openCreate = () => {
    setEditing(null)
    const init: Record<string, any> = {}
    fields.forEach((f) => {
      init[f.name] = f.type === 'date' ? null : undefined
    })
    form.setFieldsValue({ ...init, ...(defaultValues ?? {}) })
    setOpen(true)
  }

  const openEdit = (row: T) => {
    setEditing(row)
    const values: Record<string, any> = {}
    fields.forEach((f) => {
      const v = (row as Record<string, unknown>)[f.name]
      values[f.name] = f.type === 'date' ? (v ? dayjs(v as string) : null) : v ?? undefined
    })
    form.setFieldsValue(values)
    setOpen(true)
  }

  const columns: ColumnsType<T> = useMemo(() => {
    const cols: ColumnsType<T> = fields
      .filter((f) => !f.hideInTable)
      .map((f) => ({
        title: f.label,
        dataIndex: f.name,
        width: f.width,
        ellipsis: f.ellipsis,
        align: f.align,
        render: f.render
          ? (value: unknown, row: T) => f.render?.(value, row)
          : f.type === 'select' || f.type === 'multiSelect'
            ? (value: unknown) => {
                if (Array.isArray(value)) {
                  const labels = value
                    .map((v) => f.options?.find((o) => o.value === v)?.label ?? v)
                    .join('、')
                  return labels || '-'
                }
                if (value === null || value === undefined) return '-'
                return f.options?.find((o) => o.value === value)?.label ?? String(value)
              }
            : undefined,
      }))

    cols.push({
      title: '操作',
      width: 130,
      fixed: 'right',
      render: (_, row) =>
        can(`${perm}:write`) ? (
          <Space size={0}>
            <Button type="link" size="small" onClick={() => openEdit(row)}>
              编辑
            </Button>
            <Popconfirm
              title="确认删除该记录？"
              description="软删除，列表不再展示"
              onConfirm={() => remove.mutate(row.id)}
            >
              <Button type="link" size="small" danger>
                删除
              </Button>
            </Popconfirm>
          </Space>
        ) : null,
    })
    return cols
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fields, can, perm, remove])

  return (
    <>
      <div className="page-toolbar">
        {filters.map((f) => (
          <Select
            key={f.name}
            allowClear
            showSearch
            optionFilterProp="label"
            placeholder={f.placeholder}
            style={{ width: f.width ?? 200 }}
            value={filterValues[f.name]}
            onChange={(v) => setFilterValues((prev) => ({ ...prev, [f.name]: v }))}
            options={f.options}
          />
        ))}
        {keyword && (
          <Input
            allowClear
            placeholder={keyword.placeholder}
            style={{ width: 200 }}
            value={kw}
            onChange={(e) => setKw(e.target.value)}
          />
        )}
        {can(`${perm}:write`) && (
          <Button type="primary" icon={<PlusOutlined />} onClick={openCreate}>
            新增{title}
          </Button>
        )}
        <Button icon={<ReloadOutlined />} loading={list.isFetching} onClick={() => list.refetch()}>
          刷新
        </Button>
        {(list.data?.length ?? 0) >= LOAD_SIZE && (
          <Typography.Text type="secondary" style={{ alignSelf: 'center' }}>
            已加载最多 {LOAD_SIZE} 条，请用筛选收窄
          </Typography.Text>
        )}
      </div>

      <Table
        rowKey="id"
        size="middle"
        loading={list.isLoading}
        columns={columns}
        dataSource={list.data ?? []}
        scroll={{ x: scrollX }}
        pagination={{
          pageSize: 20,
          showSizeChanger: false,
          showTotal: (total) => `共 ${total} 条（已加载 ${list.data?.length ?? 0} 条）`,
        }}
      />

      <OrgEditModal
        open={open}
        title={title}
        editing={!!editing}
        fields={fields}
        form={form}
        submitting={save.isPending}
        onSubmit={(v) => save.mutate(v)}
        onClose={() => {
          setOpen(false)
          setEditing(null)
        }}
      />
    </>
  )
}
