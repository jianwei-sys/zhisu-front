import { useQuery } from '@tanstack/react-query'
import { Alert, Button, Empty, Space, Table, Tag, Typography } from 'antd'
import type { ColumnsType } from 'antd/es/table'
import { ReloadOutlined } from '@ant-design/icons'
import { billApi, paymentApi } from '../api/utility'
import { PAY_CHANNEL, PAY_STATUS } from '../api/types'
import type { UtilityBill } from '../api/types'
import { fmtDate, fmtMoney } from '../utils/format'

/**
 * 我的账单。**当前后端取不到数据**：`_util_scope_where` 对数据范围 1/2/3 直接 `where(false())`，
 * 只有楼栋(4) 和全校(5) 能查账单，学生（本人范围）拿到的一定是空数组。
 * 页面照实展示：能查就展示，查不到就说清原因，不伪造数据。
 */
export default function StudentBillsPage() {
  const bills = useQuery({
    queryKey: ['student-bills'],
    queryFn: () => billApi.list({ size: 100 }),
  })

  const columns: ColumnsType<UtilityBill> = [
    { title: '账期', dataIndex: 'period', width: 100 },
    { title: '账单号', dataIndex: 'bill_no', width: 170 },
    {
      title: '水费',
      dataIndex: 'water_fee',
      width: 140,
      render: (v: number, row) => (
        <span>
          ¥{fmtMoney(v)}
          <Typography.Text type="secondary" style={{ fontSize: 12, marginLeft: 6 }}>
            {row.water_usage} 吨
          </Typography.Text>
        </span>
      ),
    },
    {
      title: '电费',
      dataIndex: 'electric_fee',
      width: 140,
      render: (v: number, row) => (
        <span>
          ¥{fmtMoney(v)}
          <Typography.Text type="secondary" style={{ fontSize: 12, marginLeft: 6 }}>
            {row.electric_usage} 度
          </Typography.Text>
        </span>
      ),
    },
    {
      title: '应付',
      dataIndex: 'payable_fee',
      width: 110,
      render: (v: number) => <Typography.Text strong>¥{fmtMoney(v)}</Typography.Text>,
    },
    { title: '已缴', dataIndex: 'paid_fee', width: 100, render: (v: number) => `¥${fmtMoney(v)}` },
    {
      title: '状态',
      dataIndex: 'pay_status',
      width: 100,
      render: (v: number) => (
        <Tag color={v === 2 ? 'green' : v === 1 ? 'orange' : v === 3 ? 'blue' : 'red'}>
          {PAY_STATUS[v] ?? v}
        </Tag>
      ),
    },
    { title: '应缴日期', dataIndex: 'due_date', width: 120, render: (v: string | null) => fmtDate(v) },
  ]

  const empty = !bills.isLoading && (bills.data?.length ?? 0) === 0

  return (
    <>
      <div className="page-toolbar">
        <Typography.Text strong>我的账单</Typography.Text>
        <Button icon={<ReloadOutlined />} onClick={() => bills.refetch()}>
          刷新
        </Button>
      </div>

      {empty && (
        <Alert
          type="warning"
          showIcon
          style={{ marginBottom: 12 }}
          message="查不到账单：后端账单的数据范围没有「本人宿舍」这一档"
          description={
            <Space direction="vertical" size={2} style={{ fontSize: 13 }}>
              <span>
                后端 `_util_scope_where` 对数据范围 1/2/3（本人/本班/本院）直接返回空集合，
                只有楼栋(4) 与全校(5) 能查到账单。学生账号即使有 `utility:read` 也拿不到数据。
              </span>
              <span>
                页面已按真实接口实现，后端补上「按本人宿舍过滤」后无需改前端即可出数据。
              </span>
            </Space>
          }
        />
      )}

      <Table
        size="middle"
        rowKey="id"
        loading={bills.isLoading}
        dataSource={bills.data ?? []}
        columns={columns}
        locale={{
          emptyText: (
            <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="暂无账单数据" />
          ),
        }}
        expandable={{
          expandedRowRender: (row) => <PaymentsOfBill billId={row.id} />,
          rowExpandable: (row) => row.paid_fee > 0,
        }}
        pagination={{ pageSize: 20, showSizeChanger: false, showTotal: (n) => `共 ${n} 条` }}
      />
    </>
  )
}

/** 单张账单的缴费记录，展开行时才请求 */
function PaymentsOfBill({ billId }: { billId: number }) {
  const payments = useQuery({
    queryKey: ['student-payments', billId],
    queryFn: () => paymentApi.list({ bill_id: billId, size: 100 }),
  })

  if (payments.isLoading) return <Typography.Text type="secondary">加载缴费记录…</Typography.Text>
  if ((payments.data?.length ?? 0) === 0) {
    return <Typography.Text type="secondary">这张账单还没有缴费记录</Typography.Text>
  }

  return (
    <Space direction="vertical" size={4}>
      {(payments.data ?? []).map((p) => (
        <Space key={p.id} size={8}>
          <Tag>{PAY_CHANNEL[p.pay_channel] ?? `渠道 ${p.pay_channel}`}</Tag>
          <Typography.Text>¥{fmtMoney(p.pay_amount)}</Typography.Text>
          <Typography.Text type="secondary" style={{ fontSize: 12 }}>
            {fmtDate(p.pay_time)}
          </Typography.Text>
        </Space>
      ))}
    </Space>
  )
}
