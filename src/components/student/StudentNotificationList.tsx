import { useMemo, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Badge, Button, Empty, List, Segmented, Space, Tag, Typography, message } from 'antd'
import { notificationApi } from '../../api/messages'
import { fmtDateTime } from '../../utils/format'

/** 学生只看自己的站内信：后端对 scope<5 强制 user_id = 自己 */
export default function StudentNotificationList() {
  const [tab, setTab] = useState<'all' | 'unread'>('all')
  const qc = useQueryClient()

  const list = useQuery({
    queryKey: ['student-notifications'],
    queryFn: () => notificationApi.list({ size: 100 }),
  })

  const rows = useMemo(() => {
    const all = list.data ?? []
    return tab === 'unread' ? all.filter((n) => !n.is_read) : all
  }, [list.data, tab])

  const unread = (list.data ?? []).filter((n) => !n.is_read).length

  const markOne = useMutation({
    mutationFn: (id: number) => notificationApi.markRead(id),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['student-notifications'] }),
  })

  const markAll = useMutation({
    mutationFn: () => notificationApi.markAllRead(),
    onSuccess: () => {
      message.success('已全部标为已读')
      qc.invalidateQueries({ queryKey: ['student-notifications'] })
    },
  })

  return (
    <>
      <Space style={{ marginBottom: 12 }} wrap>
        <Segmented
          value={tab}
          onChange={(v) => setTab(v as 'all' | 'unread')}
          options={[
            { value: 'all', label: `全部 ${list.data?.length ?? 0}` },
            { value: 'unread', label: `未读 ${unread}` },
          ]}
        />
        <Button
          size="small"
          disabled={unread === 0}
          loading={markAll.isPending}
          onClick={() => markAll.mutate()}
        >
          全部标为已读
        </Button>
      </Space>

      <List
        loading={list.isLoading}
        dataSource={rows}
        locale={{
          emptyText: (
            <Empty
              image={Empty.PRESENTED_IMAGE_SIMPLE}
              description={tab === 'unread' ? '没有未读消息' : '暂时没有站内信'}
            />
          ),
        }}
        renderItem={(item) => (
          <List.Item
            actions={
              item.is_read
                ? undefined
                : [
                    <Button
                      key="read"
                      type="link"
                      size="small"
                      onClick={() => markOne.mutate(item.id)}
                    >
                      标为已读
                    </Button>,
                  ]
            }
          >
            <List.Item.Meta
              avatar={<Badge dot={!item.is_read} offset={[-2, 4]} />}
              title={
                <Space size={6} wrap>
                  <Typography.Text strong={!item.is_read}>{item.title}</Typography.Text>
                  <Tag>{item.event_type}</Tag>
                </Space>
              }
              description={
                <div>
                  {item.content && (
                    <div style={{ whiteSpace: 'pre-wrap', marginBottom: 4 }}>{item.content}</div>
                  )}
                  <Typography.Text type="secondary" style={{ fontSize: 12 }}>
                    {fmtDateTime(item.create_time)}
                    {item.biz_type ? ` · 关联 ${item.biz_type} #${item.biz_id ?? '-'}` : ''}
                  </Typography.Text>
                </div>
              }
            />
          </List.Item>
        )}
      />
    </>
  )
}
