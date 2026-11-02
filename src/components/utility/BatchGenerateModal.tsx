import { useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import {
  Alert,
  Button,
  DatePicker,
  Descriptions,
  Form,
  List,
  Modal,
  Progress,
  Select,
  Space,
  Switch,
  Typography,
  message,
} from 'antd'
import type { Dayjs } from 'dayjs'
import dayjs from 'dayjs'
import { buildingApi, roomApi } from '../../api/dorm'
import { billApi, readingApi } from '../../api/utility'
import { ApiError } from '../../api/http'
import { fetchAllPages } from '../../api/paging'

interface Props {
  open: boolean
  defaultBuildingId?: number
  onClose: () => void
}

interface Summary {
  ok: number
  skipped: number
  /** 因为本账期没有抄表记录被跳过（出账会变 0 元账单） */
  noReading: number
  failed: number
  failures: { room: string; reason: string }[]
}

/** 重复出账后端返回 409「该账期账单已存在」，批量时要跳过而不是记成失败 */
function isDuplicate(err: unknown): boolean {
  if (!(err instanceof ApiError)) return false
  return err.code === 40900 || err.message.includes('已存在')
}

/**
 * 批量出账：后端只有「单房间出账」接口，这里按房间串行调用。
 * 串行而不是并发，是为了让 409 查重可靠、也让进度条能反映真实进度。
 */
export default function BatchGenerateModal({ open, defaultBuildingId, onClose }: Props) {
  const [form] = Form.useForm<{ building_id: number; period: Dayjs }>()
  const [running, setRunning] = useState(false)
  const [total, setTotal] = useState(0)
  const [processed, setProcessed] = useState(0)
  const [summary, setSummary] = useState<Summary | null>(null)
  // 默认跳过没抄表的房间：否则会批量产出一堆 0 元账单，且该账期之后不能再出
  const [skipNoReading, setSkipNoReading] = useState(true)
  const qc = useQueryClient()

  const buildings = useQuery({ queryKey: ['buildings'], queryFn: buildingApi.list, enabled: open })

  const buildingId = Form.useWatch('building_id', form) ?? defaultBuildingId

  const rooms = useQuery({
    queryKey: ['rooms', { buildingId, batch: true }],
    queryFn: () => roomApi.list({ building_id: buildingId, size: 100 }),
    enabled: open && !!buildingId,
    staleTime: 30_000,
  })

  const reset = () => {
    setRunning(false)
    setTotal(0)
    setProcessed(0)
    setSummary(null)
  }

  const start = async () => {
    const values = await form.validateFields()
    const period = values.period.format('YYYY-MM')
    setRunning(true)
    setSummary(null)
    setProcessed(0)

    const result: Summary = { ok: 0, skipped: 0, noReading: 0, failed: 0, failures: [] }
    try {
      // 房间多于一页时逐页取全，避免漏掉 100 间之后的房间
      const { rows, truncated } = await fetchAllPages((p) =>
        roomApi.list({ ...p, building_id: values.building_id }),
      )
      setTotal(rows.length)
      if (truncated) {
        result.failures.push({ room: '—', reason: '房间超过 1000 间，本次只处理了前 1000 间' })
      }

      for (const room of rows) {
        try {
          if (skipNoReading) {
            const rs = await readingApi.list({ room_id: room.id, period, size: 1 })
            if (rs.length === 0) {
              result.noReading += 1
              setProcessed((n) => n + 1)
              continue
            }
          }
          await billApi.generate({ room_id: room.id, period })
          result.ok += 1
        } catch (err) {
          if (isDuplicate(err)) {
            result.skipped += 1
          } else {
            result.failed += 1
            const reason = err instanceof ApiError ? err.message : String(err)
            result.failures.push({ room: room.room_no, reason })
          }
        }
        setProcessed((n) => n + 1)
      }

      qc.invalidateQueries({ queryKey: ['bills'] })
      const tail = result.noReading > 0 ? `，无抄表跳过 ${result.noReading} 间` : ''
      if (result.failed === 0) {
        message.success(`出账完成：成功 ${result.ok} 间，已有账单跳过 ${result.skipped} 间${tail}`)
      } else {
        message.warning(
          `出账完成：成功 ${result.ok} 间，已有账单跳过 ${result.skipped} 间${tail}，失败 ${result.failed} 间`,
        )
      }
    } finally {
      setSummary(result)
      setRunning(false)
    }
  }

  const percent = total > 0 ? Math.round((processed / total) * 100) : 0

  return (
    <Modal
      open={open}
      title="批量出账"
      width={620}
      onCancel={() => {
        if (running) return
        reset()
        onClose()
      }}
      maskClosable={!running}
      closable={!running}
      footer={
        <Space>
          <Button
            onClick={() => {
              reset()
              onClose()
            }}
            disabled={running}
          >
            关闭
          </Button>
          <Button type="primary" loading={running} onClick={start}>
            {summary ? '重新出账' : '开始出账'}
          </Button>
        </Space>
      }
    >
      <Alert
        type="info"
        showIcon
        style={{ marginBottom: 12 }}
        message="按楼栋给所有房间出账"
        description="后端逐间调用，已有账单的房间会自动跳过（409 该账期账单已存在），不影响其它房间。房间多时请耐心等进度走完。"
      />

      <Form
        form={form}
        layout="vertical"
        initialValues={{ building_id: defaultBuildingId, period: dayjs() }}
      >
        <Form.Item name="building_id" label="楼栋" rules={[{ required: true, message: '请选择楼栋' }]}>
          <Select
            placeholder="选择要出账的楼栋"
            options={(buildings.data ?? []).map((b) => ({ value: b.id, label: b.building_name }))}
            disabled={running}
          />
        </Form.Item>
        <Form.Item name="period" label="账期" rules={[{ required: true, message: '请选择账期' }]}>
          <DatePicker picker="month" style={{ width: '100%' }} disabled={running} />
        </Form.Item>
        <Form.Item
          label="跳过本账期没有抄表的房间"
          tooltip="出账不校验抄表：没有读数时后端按 0 用量生成 0 元账单，而该账期之后会因「账单已存在」无法重出"
        >
          <Switch checked={skipNoReading} onChange={setSkipNoReading} disabled={running} />
        </Form.Item>
      </Form>

      {!!buildingId && (
        <Typography.Text type="secondary" style={{ fontSize: 12 }}>
          该楼栋共 {rooms.data?.length ?? 0} 间房（列表最多 100 间，超过会逐页取全）
        </Typography.Text>
      )}

      {(running || summary) && (
        <div style={{ marginTop: 16 }}>
          <Progress percent={percent} status={running ? 'active' : 'normal'} />
          <Descriptions size="small" column={4} style={{ marginTop: 8 }}>
            <Descriptions.Item label="成功">{summary?.ok ?? 0}</Descriptions.Item>
            <Descriptions.Item label="跳过">{summary?.skipped ?? 0}</Descriptions.Item>
            <Descriptions.Item label="失败">{summary?.failed ?? 0}</Descriptions.Item>
          </Descriptions>
        </div>
      )}

      {summary && summary.failures.length > 0 && (
        <Alert
          type="warning"
          showIcon
          style={{ marginTop: 8 }}
          message={`${summary.failures.length} 间房没出账成功`}
          description={
            <List
              size="small"
              dataSource={summary.failures.slice(0, 10)}
              renderItem={(f) => (
                <List.Item style={{ padding: '2px 0' }}>
                  <Typography.Text style={{ fontSize: 12 }}>
                    房间 {f.room}：{f.reason}
                  </Typography.Text>
                </List.Item>
              )}
            />
          }
        />
      )}
    </Modal>
  )
}
