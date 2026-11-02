import { Button, Card, Empty, Popconfirm, Space, Table, Typography } from 'antd'
import { ReloadOutlined } from '@ant-design/icons'
import type { ColumnsType } from 'antd/es/table'
import { METER_TYPE, type UtilityMeter, type UtilityReading } from '../../api/types'
import { fmtDateTime } from '../../utils/format'

interface Props {
  meter: UtilityMeter | undefined
  roomLabel: (roomId: number) => string
  readings: UtilityReading[]
  loading: boolean
  fetching: boolean
  canManage: boolean
  onRefresh: () => void
  onAddReading: () => void
  onRemoveReading: (id: number) => void
}

/** 选中表计的抄表历史（含删除）。单独拆出来，避免表计页过长 */
export default function MeterReadingsCard({
  meter,
  roomLabel,
  readings,
  loading,
  fetching,
  canManage,
  onRefresh,
  onAddReading,
  onRemoveReading,
}: Props) {
  const columns: ColumnsType<UtilityReading> = [
    { title: '账期', dataIndex: 'period', width: 100 },
    {
      title: '本次读数',
      dataIndex: 'reading_value',
      width: 110,
      align: 'right',
      render: (v: number) => Number(v).toFixed(2),
    },
    {
      title: '用量',
      dataIndex: 'usage_amount',
      width: 110,
      align: 'right',
      render: (v: number) => <Typography.Text strong>{Number(v).toFixed(2)}</Typography.Text>,
    },
    { title: '抄表时间', dataIndex: 'read_time', width: 150, render: (v: string) => fmtDateTime(v) },
    {
      title: '抄表人',
      dataIndex: 'reader_id',
      width: 90,
      render: (v: number | null) => (v ? `#${v}` : '-'),
    },
    { title: '备注', dataIndex: 'remark', ellipsis: true, render: (v: string | null) => v || '-' },
    {
      title: '操作',
      width: 80,
      render: (_, row) =>
        canManage ? (
          <Popconfirm
            title="确认删除该抄表记录？"
            description="删除不会回退表计的上次读数，后续账期用量会因此偏小"
            onConfirm={() => onRemoveReading(row.id)}
          >
            <Button type="link" size="small" danger>
              删除
            </Button>
          </Popconfirm>
        ) : null,
    },
  ]

  return (
    <Card
      size="small"
      style={{ marginTop: 16 }}
      title={
        <Space size={8}>
          <span>抄表历史</span>
          {meter && (
            <Typography.Text type="secondary">
              {meter.meter_no} · {roomLabel(meter.room_id)} · {METER_TYPE[meter.meter_type]}
            </Typography.Text>
          )}
        </Space>
      }
      extra={
        <Space size={8}>
          <Button size="small" disabled={!meter || !canManage} onClick={onAddReading}>
            抄表
          </Button>
          <Button
            size="small"
            icon={<ReloadOutlined />}
            disabled={!meter}
            loading={fetching}
            onClick={onRefresh}
          >
            刷新
          </Button>
        </Space>
      }
    >
      <Table
        rowKey="id"
        size="small"
        loading={loading}
        columns={columns}
        dataSource={readings}
        pagination={{ pageSize: 10, showSizeChanger: false }}
        locale={{
          emptyText: <Empty description={meter ? '该表还没有抄表记录' : '请先在上方选择一块表'} />,
        }}
      />
    </Card>
  )
}
