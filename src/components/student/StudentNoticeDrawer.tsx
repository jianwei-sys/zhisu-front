import { useQuery } from '@tanstack/react-query'
import { Descriptions, Drawer, Empty, Spin, Tag, Typography } from 'antd'
import { noticeApi } from '../../api/messages'
import { NOTICE_TYPE } from '../../api/types'
import { fmtDateTime } from '../../utils/format'

interface Props {
  noticeId: number | null
  onClose: () => void
}

/**
 * 公告全文。打开时才请求详情——后端对的已发布公告会 read_count +1，
 * 所以不要在列表渲染时批量拉详情，否则阅读数会虚高。
 */
export default function StudentNoticeDrawer({ noticeId, onClose }: Props) {
  const detail = useQuery({
    queryKey: ['student-notice', noticeId],
    queryFn: () => noticeApi.get(noticeId as number),
    enabled: !!noticeId,
    // 同一会话内不重复请求，避免来回开关把阅读数刷高
    staleTime: Infinity,
  })

  const data = detail.data

  return (
    <Drawer open={!!noticeId} onClose={onClose} width={620} title="公告详情" destroyOnClose>
      {detail.isLoading ? (
        <div style={{ padding: 48, textAlign: 'center' }}>
          <Spin />
        </div>
      ) : !data ? (
        <Empty description="公告不存在或已下架" />
      ) : (
        <>
          <Typography.Title level={5} style={{ marginTop: 0 }}>
            {data.title}
          </Typography.Title>
          <Typography.Paragraph style={{ whiteSpace: 'pre-wrap', fontSize: 14 }}>
            {data.content}
          </Typography.Paragraph>
          <Descriptions size="small" column={2} bordered>
            <Descriptions.Item label="类型">
              <Tag>{NOTICE_TYPE[data.notice_type] ?? data.notice_type}</Tag>
            </Descriptions.Item>
            <Descriptions.Item label="发布人">{data.publisher_name || '-'}</Descriptions.Item>
            <Descriptions.Item label="发布时间">{fmtDateTime(data.publish_time)}</Descriptions.Item>
            <Descriptions.Item label="有效期至">
              {data.expire_time ? fmtDateTime(data.expire_time) : '不限'}
            </Descriptions.Item>
          </Descriptions>
        </>
      )}
    </Drawer>
  )
}
