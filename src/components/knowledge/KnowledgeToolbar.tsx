import { Button, Input, Modal, Select } from 'antd'
import { PlusOutlined, ReloadOutlined, SyncOutlined } from '@ant-design/icons'
import { INDEX_STATUS, type KbCategory } from '../../api/types'

interface Props {
  categories: KbCategory[]
  categoryId: number | undefined
  onCategoryChange: (v: number | undefined) => void
  indexStatus: number | undefined
  onIndexStatusChange: (v: number | undefined) => void
  keyword: string
  onKeywordChange: (v: string) => void
  canManage: boolean
  fetching: boolean
  reindexing: boolean
  onCreate: () => void
  onReindexAll: () => void
  onRefresh: () => void
}

/** 知识库文档页顶部工具栏（筛选 + 新增 + 全量重建），从页面里拆出来 */
export default function KnowledgeToolbar({
  categories,
  categoryId,
  onCategoryChange,
  indexStatus,
  onIndexStatusChange,
  keyword,
  onKeywordChange,
  canManage,
  fetching,
  reindexing,
  onCreate,
  onReindexAll,
  onRefresh,
}: Props) {
  return (
    <div className="page-toolbar">
      <Select
        allowClear
        placeholder="按分类筛选"
        style={{ width: 180 }}
        value={categoryId}
        onChange={onCategoryChange}
        options={categories.map((c) => ({ value: c.id, label: c.name }))}
      />
      <Select
        allowClear
        placeholder="按索引状态筛选"
        style={{ width: 150 }}
        value={indexStatus}
        onChange={onIndexStatusChange}
        options={Object.entries(INDEX_STATUS).map(([k, label]) => ({ value: Number(k), label }))}
      />
      <Input
        allowClear
        placeholder="搜标题"
        style={{ width: 200 }}
        value={keyword}
        onChange={(e) => onKeywordChange(e.target.value)}
      />
      {canManage && (
        <Button type="primary" icon={<PlusOutlined />} onClick={onCreate}>
          新增文档
        </Button>
      )}
      {canManage && (
        <Button
          icon={<SyncOutlined spin={reindexing} />}
          loading={reindexing}
          onClick={() =>
            Modal.confirm({
              title: '重建全部文档索引？',
              content: '会逐篇重新切分并写入向量库，文档多时耗时较长；期间不要重复点击。',
              okText: '开始重建',
              cancelText: '取消',
              onOk: onReindexAll,
            })
          }
        >
          重建全部索引
        </Button>
      )}
      <Button icon={<ReloadOutlined />} loading={fetching} onClick={onRefresh}>
        刷新
      </Button>
    </div>
  )
}
