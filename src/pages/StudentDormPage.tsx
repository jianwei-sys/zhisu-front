import { useQuery } from '@tanstack/react-query'
import { Alert, Card, Descriptions, Empty, Spin, Tag, Typography } from 'antd'
import { assignmentApi, bedApi, buildingApi } from '../api/dorm'
import { ASSIGN_TYPE } from '../api/types'
import { useAuth } from '../store/auth'
import { fmtDate } from '../utils/format'

/**
 * 我的宿舍：`GET /dorm/assignments/me` 不需要权限码，只返回当前登录人的在住记录。
 *
 * 名称解析的可行性（2026-11-02 实测）：
 * - 楼栋：`GET /dorm/buildings` 本身没有数据范围过滤，学生有 `dorm:building:read` 即可拿到全部楼栋名。
 * - 床位：`GET /dorm/beds` 对本人范围只返回「自己那张床」，能拿到 bed_no。
 * - 房间：`GET /dorm/rooms` 对 scope<5 直接返回空数组（`list_rooms` 里 `return []`），
 *   单查 `GET /dorm/rooms/{id}` 又要求 scope.building_ids，本人范围没有 → 403。
 *   所以房间号目前只能显示 #id，需要后端放开（或让 assignments/me 直接带 room_no）。
 */
export default function StudentDormPage() {
  const { can } = useAuth()
  const assignment = useQuery({
    queryKey: ['student-self', 'assignment'],
    queryFn: assignmentApi.myAssignment,
    retry: false,
  })

  const buildings = useQuery({
    queryKey: ['dorm-buildings'],
    queryFn: buildingApi.list,
    enabled: can('dorm:building:read'),
    staleTime: 5 * 60_000,
  })

  const data = assignment.data

  const beds = useQuery({
    queryKey: ['student-self', 'bed', data?.bed_id],
    queryFn: () => bedApi.list({ room_id: data?.room_id, size: 100 }),
    enabled: can('dorm:room:read') && !!data?.room_id,
  })

  if (assignment.isLoading) {
    return (
      <div style={{ padding: 48, textAlign: 'center' }}>
        <Spin />
      </div>
    )
  }

  if (assignment.isError || !data) {
    return (
      <Empty
        description="你当前没有在住记录。如需入住，请联系宿管中心办理。"
        style={{ marginTop: 80 }}
      />
    )
  }

  const buildingName = buildings.data?.find((b) => b.id === data.building_id)?.building_name
  const bedNo = (beds.data ?? []).find((b) => b.id === data.bed_id)?.bed_no

  return (
    <Card size="small" title="我的宿舍" style={{ maxWidth: 720 }}>
      <Descriptions size="small" column={2} bordered>
        <Descriptions.Item label="楼栋">
          {buildingName ?? `#${data.building_id}`}
        </Descriptions.Item>
        <Descriptions.Item label="房间">#{data.room_id}</Descriptions.Item>
        <Descriptions.Item label="床位">{bedNo ? `${bedNo} 号床` : `#${data.bed_id}`}</Descriptions.Item>
        <Descriptions.Item label="入住类型">
          <Tag>{ASSIGN_TYPE[data.assign_type] ?? data.assign_type}</Tag>
        </Descriptions.Item>
        <Descriptions.Item label="入住日期">{fmtDate(data.check_in_date)}</Descriptions.Item>
        <Descriptions.Item label="状态">
          <Tag color={data.status === 1 ? 'green' : 'default'}>
            {data.status === 1 ? '在住' : '已退宿'}
          </Tag>
        </Descriptions.Item>
        {data.remark && (
          <Descriptions.Item label="备注" span={2}>
            {data.remark}
          </Descriptions.Item>
        )}
      </Descriptions>

      <Alert
        type="warning"
        showIcon
        style={{ marginTop: 16 }}
        message="房间号仍显示为编号"
        description="房间列表接口对「本人」数据范围直接返回空、单查房间又需要本人在楼栋范围内，所以拿不到房间号。宿舍管理中心的页面上是完整名称。"
      />

      <Typography.Paragraph type="secondary" style={{ marginTop: 12, marginBottom: 0 }}>
        调宿、退宿由宿管中心办理，学生端不提供自助操作。
      </Typography.Paragraph>
    </Card>
  )
}
