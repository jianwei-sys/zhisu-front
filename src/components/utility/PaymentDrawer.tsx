import { useQuery } from '@tanstack/react-query'
import { Descriptions, Drawer, Empty, Table, Tag, Typography } from 'antd'
import type { ColumnsType } from 'antd/es/table'
import { paymentApi } from '../../api/utility'
import { PAY_CHANNEL, type UtilityBill, type UtilityPayment } from '../../api/types'
import { fmtDateTime, fmtMoney } from '../../utils/format'

const columns: ColumnsType<UtilityPayment> = [
  { title: '缴费时间', dataIndex: 'pay_time', width: 150, render: (v: string) => fmtDateTime(v) },
  {
    title: '金额',
    dataIndex: 'pay_amount',
    width: 100,
    align: 'right',
    render: (v: number) => <Typography.Text strong>{fmtMoney(v)}</Typography.Text>,
  },
  {
    title: '渠道',
    dataIndex: 'pay_channel',
    width: 90,
    render: (v: number) => <Tag>{PAY_CHANNEL[v] ?? v}</Tag>,
  },
  { title: '方式', dataIndex: 'pay_method', width: 120, render: (v: string | null) => v || '-' },
  { title: '交易号', dataIndex: 'trade_no', width: 160, ellipsis: true, render: (v: string | null) => v || '-' },
  { title: '操作人', dataIndex: 'operator_id', width: 90, render: (v: number | null) => (v ? `#${v}` : '-') },
  { title: '备注', dataIndex: 'remark', ellipsis: true, render: (v: string | null) => v || '-' },
]

/** 账单缴费流水：GET /utility/payments?bill_id= */
export default function PaymentDrawer({
  bill,
  onClose,
}: {
  bill: UtilityBill | null
  onClose: () => void
}) {
  const payments = useQuery({
    queryKey: ['payments', { billId: bill?.id }],
    queryFn: () => paymentApi.list({ bill_id: bill?.id, size: 100 }),
    enabled: !!bill,
  })

  return (
    <Drawer
      width={760}
      open={!!bill}
      onClose={onClose}
      title={bill ? `缴费记录 · ${bill.bill_no}` : '缴费记录'}
      destroyOnClose
    >
      {bill && (
        <Descriptions size="small" column={2} bordered style={{ marginBottom: 16 }}>
          <Descriptions.Item label="账期">{bill.period}</Descriptions.Item>
          <Descriptions.Item label="房间">#{bill.room_id}</Descriptions.Item>
          <Descriptions.Item label="应付">{fmtMoney(bill.payable_fee)}</Descriptions.Item>
          <Descriptions.Item label="已付">{fmtMoney(bill.paid_fee)}</Descriptions.Item>
        </Descriptions>
      )}
      <Table
        rowKey="id"
        size="small"
        loading={payments.isLoading}
        columns={columns}
        dataSource={payments.data ?? []}
        pagination={{ pageSize: 10, showSizeChanger: false }}
        locale={{ emptyText: <Empty description="该账单还没有缴费记录" /> }}
        scroll={{ x: 800 }}
      />
    </Drawer>
  )
}
