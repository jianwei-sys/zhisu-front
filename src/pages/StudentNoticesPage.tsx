import { useMemo, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Badge, Button, Empty, List, Select, Space, Tag, Typography } from 'antd'
import { ReloadOutlined } from '@ant-design/icons'
import { noticeApi } from '../api/messages'
import { NOTICE_TYPE } from '../api/types'
import type { Notice } from '../api/types'
import { fmtDate } from '../utils/format'
import StudentNoticeDrawer from '../components/student/StudentNoticeDrawer'

/**
 * 宿舍公告。后端对 scope<5 只返回「已发布」的公告（`_notice_scope_where`），
 * 所以学生看不到草稿与已下架，这是对的。
 *
 * 注意：公告详情 `GET /notices/{id}` 会让 read_count +1，
 * 这里点开才调详情（用于计一次阅读），列表页不预先拉详情。
 */
export default function StudentNoticesPage() {
  const [type, setType] = useState<number | undefined>()
  const [openId, setOpenId] = useState<number | null>(null)

  const notices = useQuery({
    queryKey: ['student-notices'],
    queryFn: () => noticeApi.list({ size: 100 }),
  })

  const rows = useMemo(() => {
    const all = notices.data ?? []
    const filtered = type ? all.filter((n) => n.notice_type === type) : all
    // 置顶优先，其余按发布时间倒序（后端已按 id 倒序，这里只把置顶挑到前面）
    return [...filtered].sort((a, b) => Number(b.is_top) - Number(a.is_top))
  }, [notices.data, type])

  return (
    <>
      <div className="page-toolbar">
        <Typography.Text strong>宿舍公告</Typography.Text>
        <Select
          allowClear
          placeholder="按类型筛选"
          style={{ width: 140 }}
          value={type}
          onChange={setType}
          options={Object.entries(NOTICE_TYPE).map(([k, label]) => ({
            value: Number(k),
            label,
          }))}
        />
        <Button icon={<ReloadOutlined />} onClick={() => notices.refetch()}>
          刷新
        </Button>
        <Typography.Text type="secondary" style={{ fontSize: 12 }}>
          只显示已发布的公告
        </Typography.Text>
      </div>

      <List
        loading={notices.isLoading}
        dataSource={rows}
        locale={{
          emptyText: (
            <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="暂时没有公告" />
          ),
        }}
        renderItem={(item: Notice) => (
          <List.Item
            actions={[
              <Button key="open" type="link" onClick={() => setOpenId(item.id)}>
                查看全文
              </Button>,
            ]}
          >
            <List.Item.Meta
              avatar={item.is_top ? <Badge.Ribbon text="置顶" color="red" /> : undefined}
              title={
                <Space size={6} wrap>
                  <Typography.Link onClick={() => setOpenId(item.id)}>{item.title}</Typography.Link>
                  <Tag color={item.notice_type === 3 ? 'red' : item.notice_type === 2 ? 'blue' : 'default'}>
                    {NOTICE_TYPE[item.notice_type] ?? item.notice_type}
                  </Tag>
                </Space>
              }
              description={
                <div>
                  <Typography.Paragraph
                    type="secondary"
                    ellipsis={{ rows: 2 }}
                    style={{ marginBottom: 4 }}
                  >
                    {item.content}
                  </Typography.Paragraph>
                  <Typography.Text type="secondary" style={{ fontSize: 12 }}>
                    {fmtDate(item.publish_time ?? item.create_time)}
                    {item.publisher_name ? ` · ${item.publisher_name}` : ''}
                    {item.expire_time ? ` · 有效期至 ${fmtDate(item.expire_time)}` : ''}
                  </Typography.Text>
                </div>
              }
            />
          </List.Item>
        )}
        pagination={{ pageSize: 20, showSizeChanger: false }}
      />

      <StudentNoticeDrawer noticeId={openId} onClose={() => setOpenId(null)} />
    </>
  )
}
