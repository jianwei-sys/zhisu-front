import { useQuery } from '@tanstack/react-query'
import { Alert, Card, Descriptions, Empty, Spin, Tag, Typography } from 'antd'
import { studentApi } from '../api/org'
import { DORM_STATUS } from '../api/types'

/**
 * 我的档案。学生角色的数据范围是 1（本人），`GET /students` 会自动只返回自己那条，
 * 所以这里不需要传 user_id，也不能传别人的。
 */
export default function StudentProfilePage() {
  const students = useQuery({
    queryKey: ['student-self', 'profile'],
    queryFn: () => studentApi.list({ size: 5 }),
  })

  if (students.isLoading) {
    return (
      <div style={{ padding: 48, textAlign: 'center' }}>
        <Spin />
      </div>
    )
  }

  const profile = students.data?.[0]

  if (!profile) {
    return (
      <Empty
        description="还没有你的学生档案，请联系辅导员或宿管在「组织档案 → 学生档案」里录入"
        style={{ marginTop: 80 }}
      />
    )
  }

  return (
    <Card size="small" title="我的档案" style={{ maxWidth: 760 }}>
      <Alert
        type="info"
        showIcon
        style={{ marginBottom: 16 }}
        message="这里只显示你自己的档案"
        description="学生角色的数据范围是「本人」，后端会按登录身份过滤，页面拿不到别人的数据。"
      />
      <Descriptions size="small" column={2} bordered>
        <Descriptions.Item label="学号">{profile.student_no}</Descriptions.Item>
        <Descriptions.Item label="年级">{profile.grade || '-'}</Descriptions.Item>
        <Descriptions.Item label="专业">{profile.major || '-'}</Descriptions.Item>
        <Descriptions.Item label="住宿状态">
          <Tag color={profile.dorm_status === 1 ? 'green' : 'default'}>
            {DORM_STATUS[profile.dorm_status] ?? profile.dorm_status}
          </Tag>
        </Descriptions.Item>
        <Descriptions.Item label="入学日期">{profile.enroll_date || '-'}</Descriptions.Item>
        <Descriptions.Item label="出生日期">{profile.birthday || '-'}</Descriptions.Item>
        <Descriptions.Item label="政治面貌">{profile.political_status || '-'}</Descriptions.Item>
        <Descriptions.Item label="籍贯">{profile.native_place || '-'}</Descriptions.Item>
        <Descriptions.Item label="紧急联系人">{profile.emergency_contact || '-'}</Descriptions.Item>
        <Descriptions.Item label="紧急联系电话">{profile.emergency_mobile || '-'}</Descriptions.Item>
        <Descriptions.Item label="家庭住址" span={2}>
          {profile.address || '-'}
        </Descriptions.Item>
      </Descriptions>
      <Typography.Paragraph type="secondary" style={{ marginTop: 12, marginBottom: 0 }}>
        档案信息由学校维护，发现错误请联系辅导员修改；本页不提供编辑入口。
      </Typography.Paragraph>
    </Card>
  )
}
