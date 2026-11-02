import { useEffect, useMemo, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Button, Empty, Popconfirm, Select, Space, Table, Tag, message } from 'antd'
import { PlusOutlined, ReloadOutlined } from '@ant-design/icons'
import type { ColumnsType } from 'antd/es/table'
import { buildingApi, roomApi } from '../api/dorm'
import { meterApi, readingApi } from '../api/utility'
import {
  METER_STATUS,
  METER_TYPE,
  type UtilityMeter,
  type UtilityReading,
} from '../api/types'
import { fmtDateTime } from '../utils/format'
import { useAuth } from '../store/auth'
import { MeterFormModal, ReadingFormModal } from '../components/utility/MeterModals'
import MeterReadingsCard from '../components/utility/MeterReadingsCard'

const LOAD_SIZE = 100

export default function UtilityMetersPage() {
  const qc = useQueryClient()
  const { can } = useAuth()
  const [buildingId, setBuildingId] = useState<number | undefined>()
  const [roomId, setRoomId] = useState<number | undefined>()
  const [selectedId, setSelectedId] = useState<number | undefined>()
  const [meterFormOpen, setMeterFormOpen] = useState(false)
  const [editing, setEditing] = useState<UtilityMeter | null>(null)
  const [readingOpen, setReadingOpen] = useState(false)

  const buildings = useQuery({ queryKey: ['buildings'], queryFn: buildingApi.list })
  // 只用于把 room_id 翻成「楼栋 / 房间号」，前 100 条够用
  const rooms = useQuery({
    queryKey: ['rooms', {}],
    queryFn: () => roomApi.list({ size: LOAD_SIZE }),
    staleTime: 60_000,
  })
  // 房间下拉走服务端按楼栋查，避免「只取前 100 条」在房间多时漏数据
  const buildingRooms = useQuery({
    queryKey: ['rooms', { buildingId }],
    queryFn: () => roomApi.list({ building_id: buildingId, size: LOAD_SIZE }),
    enabled: !!buildingId,
    staleTime: 60_000,
  })
  const meters = useQuery({
    queryKey: ['meters', { roomId }],
    queryFn: () => meterApi.list({ room_id: roomId, size: LOAD_SIZE }),
  })
  const readings = useQuery({
    queryKey: ['readings', { meterId: selectedId }],
    queryFn: () => readingApi.list({ meter_id: selectedId, size: LOAD_SIZE }),
    enabled: !!selectedId,
  })

  const meterRows = meters.data ?? []

  /** 房间 → 「楼栋 / 房间号」标签，与楼栋筛选无关，避免筛楼栋后标签退化成 #id */
  const allRoomOptions = useMemo(
    () =>
      (rooms.data ?? []).map((r) => {
        const building = buildings.data?.find((b) => b.id === r.building_id)
        return {
          value: r.id,
          label: `${building?.building_name ?? `#${r.building_id}`} / ${r.room_no}`,
          buildingId: r.building_id,
        }
      }),
    [rooms.data, buildings.data],
  )

  const roomOptions = useMemo(
    () =>
      (buildingRooms.data ?? []).map((r) => {
        const building = buildings.data?.find((b) => b.id === r.building_id)
        return {
          value: r.id,
          label: `${building?.building_name ?? `#${r.building_id}`} / ${r.room_no}`,
        }
      }),
    [buildingRooms.data, buildings.data],
  )

  /** 表计接口只支持按房间筛，按楼栋筛时在已加载数据上做客户端过滤 */
  const visibleMeters = useMemo(() => {
    if (!buildingId) return meterRows
    const allowed = new Set(allRoomOptions.filter((o) => o.buildingId === buildingId).map((o) => o.value))
    return meterRows.filter((m) => allowed.has(m.room_id))
  }, [meterRows, buildingId, allRoomOptions])

  // 列表变化后保持选中项有效：默认选中第一块表
  useEffect(() => {
    if (!visibleMeters.length) {
      setSelectedId(undefined)
      return
    }
    if (!selectedId || !visibleMeters.some((m) => m.id === selectedId)) {
      setSelectedId(visibleMeters[0].id)
    }
  }, [visibleMeters, selectedId])

  const selected = meterRows.find((m) => m.id === selectedId)

  const roomLabel = (rid: number) =>
    allRoomOptions.find((o) => o.value === rid)?.label ?? `房间 #${rid}`

  const readingByPeriod = useMemo(() => {
    const map = new Map<string, UtilityReading>()
    ;(readings.data ?? []).forEach((r) => map.set(r.period, r))
    return map
  }, [readings.data])

  const removeMeter = useMutation({
    mutationFn: (id: number) => meterApi.remove(id),
    onSuccess: () => {
      message.success('表计已删除')
      qc.invalidateQueries({ queryKey: ['meters'] })
    },
  })

  const removeReading = useMutation({
    mutationFn: (id: number) => readingApi.remove(id),
    onSuccess: () => {
      message.success('抄表记录已删除')
      qc.invalidateQueries({ queryKey: ['readings'] })
    },
  })

  const meterColumns: ColumnsType<UtilityMeter> = [
    { title: '表号', dataIndex: 'meter_no', width: 170, ellipsis: true },
    { title: '房间', dataIndex: 'room_id', width: 200, render: (v: number) => roomLabel(v) },
    {
      title: '类型',
      dataIndex: 'meter_type',
      width: 90,
      render: (v: number) => <Tag color={v === 1 ? 'blue' : 'orange'}>{METER_TYPE[v] ?? v}</Tag>,
    },
    {
      title: '上次读数',
      dataIndex: 'last_reading',
      width: 110,
      align: 'right',
      render: (v: number) => Number(v).toFixed(2),
    },
    {
      title: '状态',
      dataIndex: 'status',
      width: 90,
      render: (v: number) => (
        <Tag color={v === 1 ? 'green' : 'default'}>{METER_STATUS[v] ?? v}</Tag>
      ),
    },
    {
      title: '安装时间',
      dataIndex: 'install_time',
      width: 150,
      render: (v: string | null) => fmtDateTime(v),
    },
    {
      title: '操作',
      width: 170,
      render: (_, row) => (
        <Space size={0}>
          {can('utility:manage') && (
            <Button
              type="link"
              size="small"
              onClick={() => {
                setSelectedId(row.id)
                setReadingOpen(true)
              }}
            >
              抄表
            </Button>
          )}
          {can('utility:manage') && (
            <Button
              type="link"
              size="small"
              onClick={() => {
                setEditing(row)
                setMeterFormOpen(true)
              }}
            >
              编辑
            </Button>
          )}
          {can('utility:manage') && (
            <Popconfirm
              title="确认删除该表计？"
              description="已有抄表记录与账单不会随之删除，历史数据仍保留"
              onConfirm={() => removeMeter.mutate(row.id)}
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
          style={{ width: 180 }}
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
          style={{ width: 220 }}
          value={roomId}
          disabled={!buildingId}
          loading={buildingRooms.isFetching}
          onChange={setRoomId}
          options={roomOptions}
        />
        {can('utility:manage') && (
          <Button
            type="primary"
            icon={<PlusOutlined />}
            onClick={() => {
              setEditing(null)
              setMeterFormOpen(true)
            }}
          >
            新增表计
          </Button>
        )}
        <Button icon={<ReloadOutlined />} loading={meters.isFetching} onClick={() => meters.refetch()}>
          刷新
        </Button>
      </div>

      <Table
        rowKey="id"
        size="middle"
        loading={meters.isLoading}
        columns={meterColumns}
        dataSource={visibleMeters}
        rowSelection={{
          type: 'radio',
          selectedRowKeys: selectedId ? [selectedId] : [],
          onChange: (keys) => setSelectedId(Number(keys[0])),
        }}
        pagination={{ pageSize: 20, showSizeChanger: false }}
        locale={{ emptyText: <Empty description="还没有表计，先新增水表或电表" /> }}
      />

      <MeterReadingsCard
        meter={selected}
        roomLabel={roomLabel}
        readings={readings.data ?? []}
        loading={readings.isLoading}
        fetching={readings.isFetching}
        canManage={can('utility:manage')}
        onRefresh={() => readings.refetch()}
        onAddReading={() => setReadingOpen(true)}
        onRemoveReading={(id) => removeReading.mutate(id)}
      />

      <MeterFormModal
        open={meterFormOpen}
        editing={editing}
        rooms={rooms.data ?? []}
        buildings={buildings.data ?? []}
        defaultRoomId={roomId}
        onClose={() => {
          setMeterFormOpen(false)
          setEditing(null)
        }}
      />
      <ReadingFormModal
        open={readingOpen}
        meter={selected ?? null}
        readingByPeriod={readingByPeriod}
        onClose={() => setReadingOpen(false)}
      />
    </>
  )
}
