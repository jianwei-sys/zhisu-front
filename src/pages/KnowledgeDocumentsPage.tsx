import { useMemo, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  Button,
  Input,
  Modal,
  Popconfirm,
  Space,
  Table,
  Tag,
  Tooltip,
  Typography,
  message,
} from 'antd'
import type { ColumnsType } from 'antd/es/table'
import { buildingApi } from '../api/dorm'
import { aiKbApi, categoryApi, documentApi } from '../api/knowledge'
import {
  AUDIENCE_OPTIONS,
  INDEX_STATUS,
  INDEX_STATUS_COLOR,
  KB_SOURCE_TYPE,
  type KbDocument,
} from '../api/types'
import { fmtDateTime } from '../utils/format'
import { useDebounced } from '../utils/useDebounced'
import { useAuth } from '../store/auth'
import DocumentModal from '../components/knowledge/DocumentModal'
import ChunksDrawer from '../components/knowledge/ChunksDrawer'
import KnowledgeToolbar from '../components/knowledge/KnowledgeToolbar'

const LOAD_SIZE = 100

export default function KnowledgeDocumentsPage() {
  const qc = useQueryClient()
  const { can } = useAuth()
  const [categoryId, setCategoryId] = useState<number | undefined>()
  const [indexStatus, setIndexStatus] = useState<number | undefined>()
  const [kw, setKw] = useState('')
  const debounced = useDebounced(kw)
  const [modalOpen, setModalOpen] = useState(false)
  const [editing, setEditing] = useState<KbDocument | null>(null)
  const [chunkDoc, setChunkDoc] = useState<KbDocument | null>(null)
  const [errorDoc, setErrorDoc] = useState<KbDocument | null>(null)
  const [reindexingId, setReindexingId] = useState<number | null>(null)

  const categories = useQuery({
    queryKey: ['kb-categories', { keyword: '' }],
    queryFn: () => categoryApi.list({ size: 100 }),
    staleTime: 60_000,
  })
  const buildings = useQuery({ queryKey: ['buildings'], queryFn: buildingApi.list })
  const docs = useQuery({
    queryKey: ['kb-documents', { categoryId, indexStatus, keyword: debounced }],
    queryFn: () =>
      documentApi.list({
        category_id: categoryId,
        index_status: indexStatus,
        keyword: debounced.trim() || undefined,
        size: LOAD_SIZE,
      }),
  })

  const invalidate = () => qc.invalidateQueries({ queryKey: ['kb-documents'] })

  const categoryName = (id: number) =>
    categories.data?.find((c) => c.id === id)?.name ?? (id ? `#${id}` : '未分类')

  const audienceLabel = (v: string) => {
    if (!v) return '-'
    return v
      .split(',')
      .filter(Boolean)
      .map((a) => AUDIENCE_OPTIONS.find((o) => o.value === a)?.label ?? a)
      .join('、')
  }

  const reindex = useMutation({
    mutationFn: (id: number) => documentApi.reindex(id),
    onMutate: (id) => setReindexingId(id),
    onSuccess: (doc) => {
      if (doc.index_status === 2) {
        message.success(`索引完成，生成 ${doc.chunk_count} 片`)
      } else if (doc.index_status === 3) {
        message.error(`索引失败：${doc.index_error ?? '未知原因'}`)
        setErrorDoc(doc)
      } else {
        message.info('索引已提交，状态未完成，稍后刷新查看')
      }
      invalidate()
    },
    onSettled: () => setReindexingId(null),
  })

  const reindexAll = useMutation({
    mutationFn: () => aiKbApi.reindexAll(),
    onSuccess: (res) => {
      const failed = res.results.filter((r) => r.error || r.index_status === 3)
      if (failed.length) {
        message.warning(`重建完成：共 ${res.total} 篇，失败 ${failed.length} 篇，行内看错误详情`)
      } else {
        message.success(`重建完成：共 ${res.total} 篇全部成功`)
      }
      invalidate()
    },
  })

  const remove = useMutation({
    mutationFn: (id: number) => documentApi.remove(id),
    onSuccess: () => {
      message.success('文档已删除')
      invalidate()
    },
  })

  const rows = docs.data ?? []

  const columns: ColumnsType<KbDocument> = useMemo(
    () => [
      {
        title: '标题',
        dataIndex: 'title',
        ellipsis: true,
        render: (v: string, row) => (
          <Typography.Link onClick={() => setChunkDoc(row)}>{v}</Typography.Link>
        ),
      },
      {
        title: '分类',
        dataIndex: 'category_id',
        width: 140,
        render: (v: number) => categoryName(v),
      },
      {
        title: '来源',
        dataIndex: 'source_type',
        width: 90,
        render: (v: number) => <Tag>{KB_SOURCE_TYPE[v] ?? v}</Tag>,
      },
      { title: '版本', dataIndex: 'version', width: 80 },
      {
        title: '受众',
        dataIndex: 'audience',
        width: 120,
        render: (v: string) => audienceLabel(v),
      },
      {
        title: '楼栋范围',
        dataIndex: 'building_scope',
        width: 130,
        render: (v: number[] | null) =>
          v?.length
            ? v.map((id) => buildings.data?.find((b) => b.id === id)?.building_name ?? `#${id}`).join('、')
            : '不限',
      },
      { title: '切片', dataIndex: 'chunk_count', width: 70, align: 'right' },
      {
        title: '索引状态',
        dataIndex: 'index_status',
        width: 150,
        render: (v: number, row) => (
          <Space size={4}>
            <Tag color={INDEX_STATUS_COLOR[v]}>{INDEX_STATUS[v] ?? v}</Tag>
            {v === 3 && row.index_error && (
              <Typography.Link onClick={() => setErrorDoc(row)}>错误详情</Typography.Link>
            )}
          </Space>
        ),
      },
      {
        title: '上次索引',
        dataIndex: 'last_index_time',
        width: 150,
        render: (v: string | null) => fmtDateTime(v),
      },
      {
        title: '操作',
        width: 230,
        fixed: 'right',
        render: (_, row) => (
          <Space size={0}>
            <Button type="link" size="small" onClick={() => setChunkDoc(row)}>
              切片
            </Button>
            {can('kb:manage') && (
              <Tooltip title={row.content ? '' : '文档没有正文，重建索引会被后端拒绝'}>
                <Button
                  type="link"
                  size="small"
                  loading={reindexingId === row.id}
                  disabled={!row.content}
                  onClick={() => reindex.mutate(row.id)}
                >
                  重建索引
                </Button>
              </Tooltip>
            )}
            {can('kb:manage') && (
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
            )}
            {can('kb:manage') && (
              <Popconfirm
                title="确认删除该文档？"
                description="软删除，向量库里的切片不会自动清理"
                onConfirm={() => remove.mutate(row.id)}
              >
                <Button type="link" size="small" danger>
                  删除
                </Button>
              </Popconfirm>
            )}
          </Space>
        ),
      },
    ],
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [categories.data, buildings.data, can, reindexingId],
  )

  return (
    <>
      <KnowledgeToolbar
        categories={categories.data ?? []}
        categoryId={categoryId}
        onCategoryChange={setCategoryId}
        indexStatus={indexStatus}
        onIndexStatusChange={setIndexStatus}
        keyword={kw}
        onKeywordChange={setKw}
        canManage={can('kb:manage')}
        fetching={docs.isFetching}
        reindexing={reindexAll.isPending}
        onCreate={() => {
          setEditing(null)
          setModalOpen(true)
        }}
        onReindexAll={() => reindexAll.mutateAsync()}
        onRefresh={() => docs.refetch()}
      />

      <Table
        rowKey="id"
        size="middle"
        loading={docs.isLoading}
        columns={columns}
        dataSource={rows}
        scroll={{ x: 1500 }}
        pagination={{
          pageSize: 20,
          showSizeChanger: false,
          showTotal: (total) => `共 ${total} 条（已加载 ${rows.length} 条）`,
        }}
      />

      <DocumentModal
        open={modalOpen}
        editing={editing}
        categories={categories.data ?? []}
        buildings={buildings.data ?? []}
        onClose={() => {
          setModalOpen(false)
          setEditing(null)
        }}
      />
      <ChunksDrawer doc={chunkDoc} onClose={() => setChunkDoc(null)} />

      <Modal
        title={errorDoc ? `索引错误 · ${errorDoc.title}` : '索引错误'}
        open={!!errorDoc}
        onCancel={() => setErrorDoc(null)}
        footer={<Button onClick={() => setErrorDoc(null)}>关闭</Button>}
        width={720}
      >
        <Typography.Paragraph type="secondary">
          这是后端 `index_error` 的原文，排障用；常见原因是 embedding 服务或 Qdrant 不可达。
        </Typography.Paragraph>
        <Input.TextArea
          readOnly
          value={errorDoc?.index_error ?? ''}
          autoSize={{ minRows: 6, maxRows: 16 }}
        />
      </Modal>
    </>
  )
}
