import { Alert, Space, Tag, Tooltip, Typography } from 'antd'
import { RobotOutlined, UserOutlined } from '@ant-design/icons'
import type { ChatDonePayload } from '../../api/ai'

export interface ChatMessage {
  id: string
  role: 'user' | 'assistant'
  content: string
  /** 正在流式输出 */
  streaming?: boolean
  /** done 帧的内容，权威答案与参考资料都在这里 */
  meta?: ChatDonePayload
  error?: string
}

const bubbleStyle = (isUser: boolean): React.CSSProperties => ({
  maxWidth: '78%',
  padding: '10px 14px',
  borderRadius: 8,
  whiteSpace: 'pre-wrap',
  wordBreak: 'break-word',
  background: isUser ? '#1677ff' : '#f5f5f5',
  color: isUser ? '#fff' : 'inherit',
})

/** 单条对话：用户气泡 + 助手气泡（含参考资料、意图、转人工提示） */
export default function ChatMessageItem({ message }: { message: ChatMessage }) {
  const isUser = message.role === 'user'
  const meta = message.meta

  return (
    <div
      style={{
        display: 'flex',
        justifyContent: isUser ? 'flex-end' : 'flex-start',
        gap: 8,
        marginBottom: 16,
      }}
    >
      {!isUser && (
        <div style={{ width: 24, paddingTop: 6, color: '#1677ff' }}>
          <RobotOutlined />
        </div>
      )}
      <div style={{ maxWidth: '78%' }}>
        <div style={bubbleStyle(isUser)}>
          {message.content || (message.streaming ? '' : '（空）')}
          {message.streaming && <span style={{ opacity: 0.5 }}>▍</span>}
        </div>

        {message.error && (
          <Alert type="error" showIcon style={{ marginTop: 8 }} message={message.error} />
        )}

        {meta?.needs_human && (
          <Alert
            type="warning"
            showIcon
            style={{ marginTop: 8 }}
            message="已转人工"
            description="系统判断这个问题知识库答不了（置信度不足），上面是转人工话术，不要当成正常答案。"
          />
        )}

        {meta && (
          <div style={{ marginTop: 8 }}>
            <Space size={8} wrap>
              <Typography.Text type="secondary" style={{ fontSize: 12 }}>
                意图 {meta.intent} · 置信度 {Number(meta.confidence).toFixed(2)}
              </Typography.Text>
              {meta.chunk_ids?.length > 0 && (
                <>
                  <Typography.Text type="secondary" style={{ fontSize: 12 }}>
                    参考资料
                  </Typography.Text>
                  {meta.chunk_ids.map((cid) => {
                    const [docId, chunkIndex] = cid.split(':')
                    return (
                      <Tooltip key={cid} title={`文档 ${docId} 第 ${chunkIndex} 段`}>
                        <Tag style={{ cursor: 'default' }}>{cid}</Tag>
                      </Tooltip>
                    )
                  })}
                </>
              )}
            </Space>
          </div>
        )}
      </div>
      {isUser && (
        <div style={{ width: 24, paddingTop: 6, textAlign: 'right', color: '#8c8c8c' }}>
          <UserOutlined />
        </div>
      )}
    </div>
  )
}
