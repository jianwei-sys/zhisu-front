import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Alert, Button, Descriptions, Drawer, Empty, Input, Space, Spin, Tag, Typography, message } from 'antd'
import { useState } from 'react'
import { threadApi } from '../../api/messages'
import { THREAD_STATUS, THREAD_STATUS_COLOR } from '../../api/types'
import { fmtDateTime } from '../../utils/format'

interface Props {
  threadId: number | null
  onClose: () => void
}

/** 留言详情：原帖 + 回复流 + 回复框。学生只能发回复，不能流转/关闭工单式状态 */
export default function StudentThreadDrawer({ threadId, onClose }: Props) {
  const [content, setContent] = useState('')
  const qc = useQueryClient()

  const detail = useQuery({
    queryKey: ['student-thread', threadId],
    queryFn: () => threadApi.get(threadId as number),
    enabled: !!threadId,
  })

  const reply = useMutation({
    mutationFn: () => threadApi.reply(threadId as number, { content: content.trim() }),
    onSuccess: () => {
      setContent('')
      message.success('回复已发送')
      qc.invalidateQueries({ queryKey: ['student-thread', threadId] })
      qc.invalidateQueries({ queryKey: ['student-threads'] })
    },
  })

  const data = detail.data

  return (
    <Drawer open={!!threadId} onClose={onClose} width={620} title="留言详情" destroyOnClose>
      {detail.isLoading ? (
        <div style={{ padding: 48, textAlign: 'center' }}>
          <Spin />
        </div>
      ) : !data ? (
        <Empty description="留言不存在或已被删除" />
      ) : (
        <>
          <Space style={{ marginBottom: 8 }} wrap>
            <Tag color={THREAD_STATUS_COLOR[data.status] ?? 'default'}>
              {THREAD_STATUS[data.status] ?? data.status}
            </Tag>
            {data.is_urgent && <Tag color="red">紧急</Tag>}
            {data.is_public && <Tag>公开</Tag>}
            <Typography.Text type="secondary">{data.thread_no}</Typography.Text>
          </Space>

          <Typography.Title level={5} style={{ marginTop: 0 }}>
            {data.title}
          </Typography.Title>
          <Typography.Paragraph style={{ whiteSpace: 'pre-wrap' }}>{data.content}</Typography.Paragraph>

          <Descriptions size="small" column={2} bordered style={{ marginBottom: 16 }}>
            <Descriptions.Item label="发起人">{data.publisher_name || `#${data.publisher_id}`}</Descriptions.Item>
            <Descriptions.Item label="发起时间">{fmtDateTime(data.create_time)}</Descriptions.Item>
            <Descriptions.Item label="最后回复">{fmtDateTime(data.last_reply_time)}</Descriptions.Item>
            <Descriptions.Item label="回复数">{data.reply_count}</Descriptions.Item>
          </Descriptions>

          <Typography.Text strong>回复（{data.replies?.length ?? 0}）</Typography.Text>
          <div style={{ marginTop: 12, marginBottom: 16 }}>
            {(data.replies ?? []).length === 0 ? (
              <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="还没有人回复" />
            ) : (
              (data.replies ?? []).map((r) => (
                <div
                  key={r.id}
                  style={{
                    padding: '8px 12px',
                    marginBottom: 8,
                    background: r.is_official ? '#f0f7ff' : '#fafafa',
                    borderLeft: `3px solid ${r.is_official ? '#1677ff' : '#e5e5e5'}`,
                    borderRadius: 4,
                  }}
                >
                  <Space size={6} wrap>
                    <Typography.Text strong>{r.replier_name || `#${r.replier_id}`}</Typography.Text>
                    {r.is_official && <Tag color="blue">官方回复</Tag>}
                    <Typography.Text type="secondary" style={{ fontSize: 12 }}>
                      {fmtDateTime(r.create_time)}
                    </Typography.Text>
                  </Space>
                  <div style={{ whiteSpace: 'pre-wrap', marginTop: 4 }}>{r.content}</div>
                </div>
              ))
            )}
          </div>

          {data.status === 4 ? (
            <Alert type="info" showIcon message="该留言已关闭，不能再回复" />
          ) : (
            <Space.Compact style={{ width: '100%' }}>
              <Input.TextArea
                rows={2}
                value={content}
                maxLength={500}
                placeholder="补充说明或追问"
                onChange={(e) => setContent(e.target.value)}
              />
              <Button
                type="primary"
                loading={reply.isPending}
                disabled={!content.trim()}
                onClick={() => reply.mutate()}
              >
                发送
              </Button>
            </Space.Compact>
          )}
        </>
      )}
    </Drawer>
  )
}
