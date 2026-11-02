import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  Button,
  Card,
  Divider,
  Drawer,
  Empty,
  Input,
  Popconfirm,
  Space,
  Spin,
  Tag,
  Typography,
  message,
} from 'antd'
import { threadApi } from '../../api/messages'
import { THREAD_STATUS, THREAD_STATUS_COLOR, type MsgReply } from '../../api/types'
import { fmtDateTime } from '../../utils/format'
import { useAuth } from '../../store/auth'

/** 留言详情：原帖 + 回复流 + 处理/办结/关闭。状态机 1待处理→2处理中→3办结，非终态可关闭→4 */
export default function ThreadDetailDrawer({
  threadId,
  onClose,
}: {
  threadId: number | null
  onClose: () => void
}) {
  const qc = useQueryClient()
  const { can } = useAuth()
  const [reply, setReply] = useState('')

  const detail = useQuery({
    queryKey: ['thread', threadId],
    queryFn: () => threadApi.get(threadId as number),
    enabled: !!threadId,
  })

  const invalidate = () => {
    qc.invalidateQueries({ queryKey: ['thread', threadId] })
    qc.invalidateQueries({ queryKey: ['threads'] })
  }

  const sendReply = useMutation({
    mutationFn: (content: string) => threadApi.reply(threadId as number, { content }),
    onSuccess: () => {
      message.success('回复已发送')
      setReply('')
      invalidate()
    },
  })

  const transition = useMutation({
    mutationFn: (action: 'process' | 'resolve' | 'close') =>
      threadApi[action](threadId as number),
    onSuccess: (_, action) => {
      message.success({ process: '已标记处理中', resolve: '已办结', close: '已关闭' }[action])
      invalidate()
    },
  })

  const data = detail.data
  const status = data?.status ?? 0
  const replies: MsgReply[] = data?.replies ?? []

  return (
    <Drawer
      width={720}
      open={!!threadId}
      onClose={onClose}
      destroyOnClose
      title={
        data ? (
          <Space size={8} wrap>
            <Typography.Text strong>{data.title}</Typography.Text>
            <Tag color={THREAD_STATUS_COLOR[status]}>{THREAD_STATUS[status] ?? status}</Tag>
            {data.is_urgent && <Tag color="red">紧急</Tag>}
            {!data.is_public && <Tag>仅内部</Tag>}
          </Space>
        ) : (
          '留言详情'
        )
      }
      extra={
        data && can('msg:send') ? (
          <Space size={8}>
            {status === 1 && (
              <Button size="small" onClick={() => transition.mutate('process')}>
                受理
              </Button>
            )}
            {status === 2 && (
              <Button size="small" type="primary" onClick={() => transition.mutate('resolve')}>
                办结
              </Button>
            )}
            {status !== 3 && status !== 4 && (
              <Popconfirm
                title="确认关闭该留言？"
                description="关闭后进入终态，不能再受理或办结"
                onConfirm={() => transition.mutate('close')}
              >
                <Button size="small" danger>
                  关闭
                </Button>
              </Popconfirm>
            )}
          </Space>
        ) : null
      }
    >
      {detail.isLoading ? (
        <Spin />
      ) : !data ? (
        <Empty description="留言不存在" />
      ) : (
        <>
          <Typography.Text type="secondary">
            {data.thread_no} · {data.publisher_name || `用户 ${data.publisher_id}`} ·{' '}
            {fmtDateTime(data.create_time)} · 分类 #{data.category}
            {data.handler_id ? ` · 处理人 #${data.handler_id}` : ''}
          </Typography.Text>
          <Card size="small" style={{ marginTop: 8 }}>
            <Typography.Paragraph style={{ whiteSpace: 'pre-wrap', marginBottom: 0 }}>
              {data.content}
            </Typography.Paragraph>
          </Card>

          <Divider orientation="left" plain>
            回复 {replies.length} 条
          </Divider>

          {replies.length === 0 ? (
            <Empty description="还没有回复" />
          ) : (
            <Space direction="vertical" size={12} style={{ display: 'flex' }}>
              {replies.map((item) => (
                <div
                  key={item.id}
                  style={{
                    borderLeft: `3px solid ${item.is_official ? '#1677ff' : '#d9d9d9'}`,
                    paddingLeft: 12,
                  }}
                >
                  <Space size={6} wrap>
                    <Typography.Text strong>{item.replier_name || `用户 ${item.replier_id}`}</Typography.Text>
                    {item.replier_role && <Tag>{item.replier_role}</Tag>}
                    {item.is_official && <Tag color="blue">官方回复</Tag>}
                    <Typography.Text type="secondary">{fmtDateTime(item.create_time)}</Typography.Text>
                  </Space>
                  <Typography.Paragraph style={{ whiteSpace: 'pre-wrap', margin: '4px 0 0' }}>
                    {item.content}
                  </Typography.Paragraph>
                </div>
              ))}
            </Space>
          )}

          {can('msg:send') && status !== 4 && (
            <div style={{ marginTop: 16 }}>
              <Input.TextArea
                rows={3}
                maxLength={1000}
                showCount
                value={reply}
                onChange={(e) => setReply(e.target.value)}
                placeholder="以管理员身份回复，会带「官方回复」标记"
              />
              <Button
                type="primary"
                style={{ marginTop: 8 }}
                loading={sendReply.isPending}
                disabled={!reply.trim()}
                onClick={() => sendReply.mutate(reply.trim())}
              >
                发送回复
              </Button>
            </div>
          )}
        </>
      )}
    </Drawer>
  )
}
