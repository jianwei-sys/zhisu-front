import { useEffect, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  Button,
  Drawer,
  Empty,
  Form,
  Input,
  InputNumber,
  Modal,
  Popconfirm,
  Space,
  Table,
  Tag,
  Tooltip,
  Typography,
  message,
} from 'antd'
import { PlusOutlined, ReloadOutlined } from '@ant-design/icons'
import type { ColumnsType } from 'antd/es/table'
import { chunkApi, documentApi } from '../../api/knowledge'
import { INDEX_STATUS, INDEX_STATUS_COLOR, type KbChunk, type KbDocument } from '../../api/types'
import { fmtDateTime } from '../../utils/format'
import { useAuth } from '../../store/auth'

interface ChunkFormValues {
  chunk_index: number
  content: string
  section_title?: string
  page_no?: number
}

/** 文档切片：查看/新增/改文本/删除。改完切片要重新索引才会进向量库 */
export default function ChunksDrawer({
  doc,
  onClose,
}: {
  doc: KbDocument | null
  onClose: () => void
}) {
  const qc = useQueryClient()
  const { can } = useAuth()
  const docId = doc?.id
  const [modalOpen, setModalOpen] = useState(false)
  const [editing, setEditing] = useState<KbChunk | null>(null)
  const [form] = Form.useForm<ChunkFormValues>()

  const chunks = useQuery({
    queryKey: ['kb-chunks', docId],
    queryFn: () => documentApi.chunks(docId as number),
    enabled: !!docId,
  })

  const invalidate = () => {
    qc.invalidateQueries({ queryKey: ['kb-chunks', docId] })
    qc.invalidateQueries({ queryKey: ['kb-documents'] })
  }

  const save = useMutation({
    mutationFn: (values: ChunkFormValues) => {
      const content = values.content.trim()
      const payload = {
        chunk_index: values.chunk_index,
        content,
        // 手写切片后端不会算字数，这里补上便于列表展示；重建索引时后端会按自己的口径重算
        char_count: content.length,
        section_title: values.section_title?.trim() || null,
        page_no: values.page_no ?? null,
      }
      return editing
        ? chunkApi.update(editing.id, payload)
        : documentApi.createChunk(docId as number, payload)
    },
    onSuccess: () => {
      message.success(editing ? '切片已更新，记得重新索引' : '切片已新增')
      invalidate()
      setModalOpen(false)
      setEditing(null)
    },
  })

  const remove = useMutation({
    mutationFn: (id: number) => chunkApi.remove(id),
    onSuccess: () => {
      message.success('切片已删除')
      invalidate()
    },
  })

  useEffect(() => {
    if (!modalOpen) return
    if (editing) {
      form.setFieldsValue({
        chunk_index: editing.chunk_index,
        content: editing.content,
        section_title: editing.section_title ?? undefined,
        page_no: editing.page_no ?? undefined,
      })
    } else {
      form.setFieldsValue({
        chunk_index: chunks.data?.length ?? 0,
        content: '',
        section_title: undefined,
        page_no: undefined,
      })
    }
  }, [modalOpen, editing, chunks.data, form])

  const columns: ColumnsType<KbChunk> = [
    { title: '序号', dataIndex: 'chunk_index', width: 70, align: 'center' },
    {
      title: '小节',
      dataIndex: 'section_title',
      width: 150,
      ellipsis: true,
      render: (v: string | null) => v || '-',
    },
    {
      title: '内容',
      dataIndex: 'content',
      ellipsis: true,
      render: (v: string) => (
        <Tooltip title={<span style={{ whiteSpace: 'pre-wrap' }}>{v}</span>} placement="topLeft">
          <span>{v}</span>
        </Tooltip>
      ),
    },
    { title: '字数', dataIndex: 'char_count', width: 80, align: 'right' },
    {
      title: '向量 ID',
      dataIndex: 'vector_id',
      width: 120,
      render: (v: string | null) =>
        v ? (
          <Typography.Text code>{v.slice(0, 8)}</Typography.Text>
        ) : (
          <Typography.Text type="secondary">未入库</Typography.Text>
        ),
    },
    {
      title: '操作',
      width: 120,
      render: (_, row) =>
        can('kb:manage') ? (
          <Space size={0}>
            <Button
              type="link"
              size="small"
              onClick={() => {
                setEditing(row)
                setModalOpen(true)
              }}
            >
              编辑
            </Button>
            <Popconfirm
              title="确认删除该切片？"
              description="删除后需要重新索引才能同步到向量库"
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
    <Drawer
      width={860}
      open={!!doc}
      onClose={onClose}
      destroyOnClose
      title={
        doc ? (
          <Space size={8} wrap>
            <Typography.Text strong>{doc.title}</Typography.Text>
            <Tag color={INDEX_STATUS_COLOR[doc.index_status]}>
              {INDEX_STATUS[doc.index_status] ?? doc.index_status}
            </Tag>
            <Typography.Text type="secondary">
              共 {doc.chunk_count} 片
              {doc.last_index_time ? ` · 上次索引 ${fmtDateTime(doc.last_index_time)}` : ''}
            </Typography.Text>
          </Space>
        ) : (
          '文档切片'
        )
      }
      extra={
        can('kb:manage') ? (
          <Space size={8}>
            <Button
              size="small"
              type="primary"
              icon={<PlusOutlined />}
              onClick={() => {
                setEditing(null)
                setModalOpen(true)
              }}
            >
              新增切片
            </Button>
            <Button
              size="small"
              icon={<ReloadOutlined />}
              loading={chunks.isFetching}
              onClick={() => chunks.refetch()}
            >
              刷新
            </Button>
          </Space>
        ) : null
      }
    >
      <Table
        rowKey="id"
        size="small"
        loading={chunks.isLoading}
        columns={columns}
        dataSource={chunks.data ?? []}
        pagination={{ pageSize: 10, showSizeChanger: false }}
        locale={{ emptyText: <Empty description="还没有切片，点「重建索引」自动切分，或手动新增" /> }}
      />

      <Modal
        title={editing ? `编辑切片 ${editing.chunk_index}` : '新增切片'}
        open={modalOpen}
        onCancel={() => {
          setModalOpen(false)
          setEditing(null)
        }}
        onOk={() => form.submit()}
        confirmLoading={save.isPending}
        destroyOnClose
        width={680}
      >
        <Form form={form} layout="vertical" onFinish={(v) => save.mutate(v)} preserve={false}>
          <Space size={12} style={{ display: 'flex' }}>
            <Form.Item
              name="chunk_index"
              label="切片序号"
              style={{ flex: 1 }}
              rules={[{ required: true, message: '请填写序号' }]}
            >
              <InputNumber min={0} precision={0} style={{ width: '100%' }} />
            </Form.Item>
            <Form.Item name="page_no" label="页码" style={{ flex: 1 }}>
              <InputNumber min={1} precision={0} style={{ width: '100%' }} placeholder="可留空" />
            </Form.Item>
          </Space>
          <Form.Item name="section_title" label="小节标题">
            <Input maxLength={128} placeholder="可留空，重建索引时会用正文里的 # 标题" />
          </Form.Item>
          <Form.Item
            name="content"
            label="切片内容"
            rules={[{ required: true, whitespace: true, message: '请填写内容' }]}
          >
            <Input.TextArea rows={8} placeholder="这一段送给 embedding 的文本" />
          </Form.Item>
        </Form>
      </Modal>
    </Drawer>
  )
}
