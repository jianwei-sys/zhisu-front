import { useMemo, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Button, Empty, Popconfirm, Space, Table, Tabs, Tag, Typography, message } from 'antd'
import { PlusOutlined, ReloadOutlined } from '@ant-design/icons'
import type { ColumnsType } from 'antd/es/table'
import { priceApi } from '../api/utility'
import {
  PRICE_STATUS,
  PRICE_TYPE,
  PRICE_TYPE_UNIT,
  type UtilityPrice,
} from '../api/types'
import { fmtDate } from '../utils/format'
import { useAuth } from '../store/auth'
import PriceTierPreview from '../components/utility/PriceTierPreview'
import PriceModal from '../components/utility/PriceModal'

const LOAD_SIZE = 100

export default function UtilityPricesPage() {
  const qc = useQueryClient()
  const { can } = useAuth()
  const [priceType, setPriceType] = useState(1)
  const [modalOpen, setModalOpen] = useState(false)
  const [editing, setEditing] = useState<UtilityPrice | null>(null)

  const prices = useQuery({
    queryKey: ['prices', {}],
    queryFn: () => priceApi.list({ size: LOAD_SIZE }),
  })

  const rows = prices.data ?? []

  /**
   * 同一「类型 + 档位序号」可以有多条历史版本，后端按生效日期取最新一条计费。
   * 这里算出每个档位当前参与计费的那条 id，用于在表格里标「计费中 / 历史版本」。
   */
  const activeByTier = useMemo(() => {
    const map = new Map<string, UtilityPrice>()
    rows
      .filter((r) => r.status === 1)
      .forEach((r) => {
        const key = `${r.price_type}-${r.tier_no}`
        const current = map.get(key)
        if (
          !current ||
          r.effective_date > current.effective_date ||
          (r.effective_date === current.effective_date && r.id > current.id)
        ) {
          map.set(key, r)
        }
      })
    return map
  }, [rows])

  const remove = useMutation({
    mutationFn: (id: number) => priceApi.remove(id),
    onSuccess: () => {
      message.success('档位已删除')
      qc.invalidateQueries({ queryKey: ['prices'] })
      qc.invalidateQueries({ queryKey: ['bills'] })
    },
  })

  const rowsOf = (type: number) =>
    rows
      .filter((r) => r.price_type === type)
      .sort((a, b) => a.tier_no - b.tier_no || b.effective_date.localeCompare(a.effective_date))

  const columns: ColumnsType<UtilityPrice> = [
    { title: '档位', dataIndex: 'tier_no', width: 80, render: (v: number) => `第 ${v} 档` },
    {
      title: '区间',
      width: 170,
      render: (_, row) => {
        const u = PRICE_TYPE_UNIT[row.price_type] ?? ''
        return row.tier_end === null
          ? `${Number(row.tier_start)} ${u}以上`
          : `${Number(row.tier_start)} – ${Number(row.tier_end)} ${u}`
      },
    },
    {
      title: '单价',
      dataIndex: 'unit_price',
      width: 120,
      align: 'right',
      render: (v: number) => (
        <span style={{ fontVariantNumeric: 'tabular-nums' }}>{Number(v).toFixed(4)} 元</span>
      ),
    },
    {
      title: '免费额度',
      dataIndex: 'free_quota',
      width: 100,
      align: 'right',
      render: (v: number) => Number(v).toFixed(2),
    },
    { title: '生效日期', dataIndex: 'effective_date', width: 110, render: (v: string) => fmtDate(v) },
    {
      title: '失效日期',
      dataIndex: 'expire_date',
      width: 110,
      render: (v: string | null) => (v ? fmtDate(v) : '长期'),
    },
    {
      title: '状态',
      dataIndex: 'status',
      width: 80,
      render: (v: number) => (
        <Tag color={v === 1 ? 'green' : 'default'}>{PRICE_STATUS[v] ?? v}</Tag>
      ),
    },
    {
      title: '参与计费',
      width: 110,
      render: (_, row) => {
        if (row.status !== 1) return <Tag>停用不参与</Tag>
        const active = activeByTier.get(`${row.price_type}-${row.tier_no}`)
        return active?.id === row.id ? <Tag color="blue">计费中</Tag> : <Tag color="orange">历史版本</Tag>
      },
    },
    { title: '备注', dataIndex: 'remark', ellipsis: true, render: (v: string | null) => v || '-' },
    {
      title: '操作',
      width: 120,
      render: (_, row) =>
        can('utility:manage') ? (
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
              title="确认删除该档位？"
              description="软删除，已生成的账单金额不会重算"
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
        {can('utility:manage') && (
          <Button
            type="primary"
            icon={<PlusOutlined />}
            onClick={() => {
              setEditing(null)
              setModalOpen(true)
            }}
          >
            新增档位
          </Button>
        )}
        <Button icon={<ReloadOutlined />} loading={prices.isFetching} onClick={() => prices.refetch()}>
          刷新
        </Button>
        <Typography.Text type="secondary" style={{ alignSelf: 'center' }}>
          出账时按账期取启用中的档位计算，改价不影响已生成的账单
        </Typography.Text>
      </div>

      <Tabs
        activeKey={String(priceType)}
        onChange={(key) => setPriceType(Number(key))}
        items={Object.entries(PRICE_TYPE).map(([k, label]) => {
          const list = rowsOf(Number(k))
          return {
            key: k,
            label,
            children: (
              <>
                <PriceTierPreview priceType={Number(k)} rows={list} />
                <Table
                  rowKey="id"
                  size="middle"
                  loading={prices.isLoading}
                  columns={columns}
                  dataSource={list}
                  pagination={{ pageSize: 20, showSizeChanger: false }}
                  locale={{
                    emptyText: <Empty description={`还没有配置${label}档位，出账金额会按 0 计算`} />,
                  }}
                />
              </>
            ),
          }
        })}
      />

      <PriceModal
        open={modalOpen}
        editing={editing}
        defaultType={priceType}
        onClose={() => {
          setModalOpen(false)
          setEditing(null)
        }}
      />
    </>
  )
}
