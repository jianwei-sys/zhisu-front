import { useMemo, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Button, DatePicker, Popconfirm, Select, Space, Table, Tag, Typography, message } from 'antd'
import { PlusOutlined, ReloadOutlined } from '@ant-design/icons'
import type { ColumnsType } from 'antd/es/table'
import type { Dayjs } from 'dayjs'
import { buildingApi, roomApi } from '../api/dorm'
import { billApi } from '../api/utility'
import { PAY_STATUS, type UtilityBill } from '../api/types'
import { fmtDate, fmtMoney } from '../utils/format'
import { useAuth } from '../store/auth'
import { BillEditModal, GenerateBillModal, PayModal } from '../components/utility/BillModals'
import BatchGenerateModal from '../components/utility/BatchGenerateModal'
import PaymentDrawer from '../components/utility/PaymentDrawer'

const LOAD_SIZE = 100

const PAY_STATUS_COLOR: Record<number, string> = {
  0: 'red',
  1: 'orange',
  2: 'green',
  3: 'default',
}

const amount = (v: number) => <span style={{ fontVariantNumeric: 'tabular-nums' }}>{fmtMoney(v)}</span>
const usage = (v: number) => <span style={{ fontVariantNumeric: 'tabular-nums' }}>{fmtMoney(v)}</span>

export default function UtilityBillsPage() {
  const qc = useQueryClient()
  const { can } = useAuth()
  const [buildingId, setBuildingId] = useState<number | undefined>()
  const [roomId, setRoomId] = useState<number | undefined>()
  const [period, setPeriod] = useState<Dayjs | null>(null)
  const [payStatus, setPayStatus] = useState<number | undefined>()

  const [generateOpen, setGenerateOpen] = useState(false)
  const [batchOpen, setBatchOpen] = useState(false)
  const [payBill, setPayBill] = useState<UtilityBill | null>(null)
  const [editBill, setEditBill] = useState<UtilityBill | null>(null)
  const [drawerBill, setDrawerBill] = useState<UtilityBill | null>(null)

  const buildings = useQuery({ queryKey: ['buildings'], queryFn: buildingApi.list })
  // 全量房间只用于把 room_id 翻成名字（前 100 条）
  const rooms = useQuery({
    queryKey: ['rooms', {}],
    queryFn: () => roomApi.list({ size: LOAD_SIZE }),
    staleTime: 60_000,
  })
  // 房间筛选与出账选房走服务端按楼栋查，房间多时不会漏
  const buildingRooms = useQuery({
    queryKey: ['rooms', { buildingId }],
    queryFn: () => roomApi.list({ building_id: buildingId, size: LOAD_SIZE }),
    enabled: !!buildingId,
    staleTime: 60_000,
  })

  const periodStr = period ? period.format('YYYY-MM') : undefined
  const bills = useQuery({
    queryKey: ['bills', { buildingId, roomId, periodStr, payStatus }],
    queryFn: () =>
      billApi.list({
        building_id: buildingId,
        room_id: roomId,
        period: periodStr,
        pay_status: payStatus,
        size: LOAD_SIZE,
      }),
  })

  /** 标签用「全量 + 当前楼栋」两路结果合并，避免只筛一栋楼时其它行显示 #id */
  const roomLabelMap = useMemo(() => {
    const map = new Map<number, string>()
    const label = (buildingIdOfRoom: number, roomNo: string) => {
      const building = buildings.data?.find((b) => b.id === buildingIdOfRoom)
      return `${building?.building_name ?? `#${buildingIdOfRoom}`} / ${roomNo}`
    }
    ;(rooms.data ?? []).forEach((r) => map.set(r.id, label(r.building_id, r.room_no)))
    ;(buildingRooms.data ?? []).forEach((r) => map.set(r.id, label(r.building_id, r.room_no)))
    return map
  }, [rooms.data, buildingRooms.data, buildings.data])

  /** 下拉选项只来自当前楼栋（服务端查询，不受 100 条上限影响） */
  const roomOptions = useMemo(
    () =>
      (buildingRooms.data ?? []).map((r) => ({
        value: r.id,
        label: roomLabelMap.get(r.id) ?? `房间 #${r.id}`,
      })),
    [buildingRooms.data, roomLabelMap],
  )

  const roomLabel = (rid: number) => roomLabelMap.get(rid) ?? `房间 #${rid}`

  const remove = useMutation({
    mutationFn: (id: number) => billApi.remove(id),
    onSuccess: () => {
      message.success('账单已删除')
      qc.invalidateQueries({ queryKey: ['bills'] })
    },
  })

  const rows = bills.data ?? []

  const columns: ColumnsType<UtilityBill> = [
    { title: '账单号', dataIndex: 'bill_no', width: 160, ellipsis: true },
    { title: '房间', dataIndex: 'room_id', width: 190, render: (v: number) => roomLabel(v) },
    { title: '账期', dataIndex: 'period', width: 90 },
    {
      title: '水',
      children: [
        { title: '用量', dataIndex: 'water_usage', width: 90, align: 'right', render: usage },
        { title: '水费', dataIndex: 'water_fee', width: 100, align: 'right', render: amount },
        { title: '免额', dataIndex: 'free_water', width: 90, align: 'right', render: usage },
      ],
    },
    {
      title: '电',
      children: [
        { title: '用量', dataIndex: 'electric_usage', width: 90, align: 'right', render: usage },
        { title: '电费', dataIndex: 'electric_fee', width: 100, align: 'right', render: amount },
        { title: '免额', dataIndex: 'free_electric', width: 90, align: 'right', render: usage },
      ],
    },
    { title: '合计', dataIndex: 'total_fee', width: 100, align: 'right', render: amount },
    { title: '滞纳金', dataIndex: 'late_fee', width: 100, align: 'right', render: amount },
    {
      title: '应付',
      dataIndex: 'payable_fee',
      width: 110,
      align: 'right',
      render: (v: number) => <Typography.Text strong>{fmtMoney(v)}</Typography.Text>,
    },
    { title: '已付', dataIndex: 'paid_fee', width: 100, align: 'right', render: amount },
    {
      title: '缴费状态',
      dataIndex: 'pay_status',
      width: 100,
      render: (v: number) => <Tag color={PAY_STATUS_COLOR[v]}>{PAY_STATUS[v] ?? v}</Tag>,
    },
    { title: '到期日', dataIndex: 'due_date', width: 110, render: (v: string | null) => fmtDate(v) },
    {
      title: '操作',
      width: 200,
      fixed: 'right',
      render: (_, row) => (
        <Space size={0}>
          {can('utility:manage') && (row.pay_status === 0 || row.pay_status === 1) && (
            <Button type="link" size="small" onClick={() => setPayBill(row)}>
              缴费
            </Button>
          )}
          <Button type="link" size="small" onClick={() => setDrawerBill(row)}>
            记录
          </Button>
          {can('utility:manage') && (
            <Button type="link" size="small" onClick={() => setEditBill(row)}>
              编辑
            </Button>
          )}
          {can('utility:manage') && (
            <Popconfirm
              title="确认删除该账单？"
              description="软删除后列表不再展示，且不会连带删除缴费记录"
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
  ]

  return (
    <>
      <div className="page-toolbar">
        <Select
          allowClear
          placeholder="按楼栋筛选"
          style={{ width: 170 }}
          value={buildingId}
          onChange={(v) => {
            setBuildingId(v)
            setRoomId(undefined)
          }}
          options={(buildings.data ?? []).map((b) => ({ value: b.id, label: b.building_name }))}
        />
        <Select
          allowClear
          showSearch
          optionFilterProp="label"
          placeholder={buildingId ? '按房间筛选' : '先选楼栋再筛房间'}
          style={{ width: 210 }}
          value={roomId}
          disabled={!buildingId}
          loading={buildingRooms.isFetching}
          onChange={setRoomId}
          options={roomOptions}
        />
        <DatePicker
          picker="month"
          placeholder="按账期筛选"
          value={period}
          onChange={setPeriod}
          style={{ width: 150 }}
        />
        <Select
          allowClear
          placeholder="按缴费状态筛选"
          style={{ width: 150 }}
          value={payStatus}
          onChange={setPayStatus}
          options={Object.entries(PAY_STATUS).map(([k, label]) => ({ value: Number(k), label }))}
        />
        {can('utility:manage') && (
          <Space size={8}>
            <Button type="primary" icon={<PlusOutlined />} onClick={() => setGenerateOpen(true)}>
              单间出账
            </Button>
            <Button onClick={() => setBatchOpen(true)}>按楼栋批量出账</Button>
          </Space>
        )}
        <Button icon={<ReloadOutlined />} loading={bills.isFetching} onClick={() => bills.refetch()}>
          刷新
        </Button>
        {rows.length >= LOAD_SIZE && (
          <Typography.Text type="secondary" style={{ alignSelf: 'center' }}>
            已加载最多 {LOAD_SIZE} 条，请用筛选条件收窄
          </Typography.Text>
        )}
      </div>

      <Table
        rowKey="id"
        size="middle"
        loading={bills.isLoading}
        columns={columns}
        dataSource={rows}
        scroll={{ x: 1750 }}
        pagination={{
          pageSize: 20,
          showSizeChanger: false,
          showTotal: (total) => `共 ${total} 条`,
        }}
      />

      <GenerateBillModal
        open={generateOpen}
        roomOptions={roomOptions}
        emptyHint={!buildingId ? '先在工具栏选择楼栋，房间下拉才会有选项' : undefined}
        onClose={() => setGenerateOpen(false)}
      />
      <BatchGenerateModal
        open={batchOpen}
        defaultBuildingId={buildingId}
        onClose={() => setBatchOpen(false)}
      />
      <PayModal open={!!payBill} bill={payBill} onClose={() => setPayBill(null)} />
      <BillEditModal open={!!editBill} bill={editBill} onClose={() => setEditBill(null)} />
      <PaymentDrawer bill={drawerBill} onClose={() => setDrawerBill(null)} />
    </>
  )
}
