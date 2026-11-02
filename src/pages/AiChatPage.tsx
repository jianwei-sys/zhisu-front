import { useCallback, useEffect, useRef, useState } from 'react'
import { Alert, Badge, Button, Card, Empty, Input, Space, Tag, Typography, message } from 'antd'
import { ClearOutlined, SendOutlined, StopOutlined } from '@ant-design/icons'
import { aiApi, streamChat } from '../api/ai'
import ChatMessageItem, { type ChatMessage } from '../components/chat/ChatMessageItem'

const SESSION_KEY = 'zhisu_ai_session'
const EXAMPLES = ['宿舍晚上几点关门？', '水电费怎么缴？', '违规用电怎么处理？']

let seq = 0
const nextId = () => `m${Date.now()}-${seq++}`

export default function AiChatPage() {
  const [messages, setMessages] = useState<ChatMessage[]>([])
  const [input, setInput] = useState('')
  const [sending, setSending] = useState(false)
  const [elapsed, setElapsed] = useState(0)
  const [restored, setRestored] = useState(false)
  const [sessionId, setSessionId] = useState<string | undefined>(
    () => localStorage.getItem(SESSION_KEY) ?? undefined,
  )
  const abortRef = useRef<AbortController | null>(null)
  const bottomRef = useRef<HTMLDivElement | null>(null)

  // 刷新后恢复历史（session_id 是当前用户命名空间内的子键，读不到别人的）
  const loadHistory = useCallback(async (sid: string) => {
    try {
      const res = await aiApi.history(sid)
      const restoredMessages = res.messages.map((m) => ({
        id: nextId(),
        role: (m.type === 'human' || m.type === 'user' ? 'user' : 'assistant') as
          | 'user'
          | 'assistant',
        content: m.content,
      }))
      setMessages(restoredMessages)
      setRestored(restoredMessages.length > 0)
    } catch {
      // 历史读不到（会话过期/后端未开启持久化）就从空白开始，不打扰用户
      localStorage.removeItem(SESSION_KEY)
      setSessionId(undefined)
    }
  }, [])

  useEffect(() => {
    if (sessionId) loadHistory(sessionId)
    // 只在首次挂载时恢复一次
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' })
  }, [messages])

  useEffect(() => {
    if (!sending) return
    setElapsed(0)
    const timer = setInterval(() => setElapsed((v) => v + 1), 1000)
    return () => clearInterval(timer)
  }, [sending])

  const patchLast = (patch: Partial<ChatMessage>) => {
    setMessages((prev) => {
      const next = [...prev]
      const last = next[next.length - 1]
      if (last) next[next.length - 1] = { ...last, ...patch }
      return next
    })
  }

  const send = async (question?: string) => {
    const text = (question ?? input).trim()
    if (!text || sending) return
    setInput('')
    setSending(true)
    setMessages((prev) => [
      ...prev,
      { id: nextId(), role: 'user', content: text },
      { id: nextId(), role: 'assistant', content: '', streaming: true },
    ])

    const controller = new AbortController()
    abortRef.current = controller
    let streamed = ''

    try {
      await streamChat(
        { question: text, sessionId },
        {
          onDelta: (delta) => {
            streamed += delta
            patchLast({ content: streamed })
          },
          onDone: (payload) => {
            // done 是权威值：needs_human 时它和流式文本完全不是一回事
            patchLast({ content: payload.answer, streaming: false, meta: payload })
            if (payload.session_id) {
              setSessionId(payload.session_id)
              localStorage.setItem(SESSION_KEY, payload.session_id)
            }
          },
          onError: (msg) => {
            patchLast({ streaming: false, error: msg })
          },
        },
        controller.signal,
      )
    } catch (err) {
      const aborted = err instanceof DOMException && err.name === 'AbortError'
      patchLast({
        streaming: false,
        content: aborted ? `${streamed}（已停止生成）` : streamed,
        error: aborted ? undefined : err instanceof Error ? err.message : '请求失败',
      })
    } finally {
      abortRef.current = null
      setSending(false)
    }
  }

  const newSession = async () => {
    const res = await aiApi.sessions()
    setSessionId(res.session_id)
    localStorage.setItem(SESSION_KEY, res.session_id)
    setMessages([])
    message.success('已新建会话')
  }

  const stop = () => {
    abortRef.current?.abort()
  }

  return (
    <Card
      size="small"
      title={
        <Space size={8} wrap>
          <span>AI 问答</span>
          <Badge status={sending ? 'processing' : 'default'} />
          <Typography.Text type="secondary" style={{ fontSize: 12 }}>
            {sessionId ? `会话 ${sessionId.slice(0, 8)}` : '尚未建立会话'}
          </Typography.Text>
        </Space>
      }
      extra={
        <Space size={8}>
          {sending && (
            <Typography.Text type="secondary" style={{ fontSize: 12 }}>
              已等待 {elapsed}s（本地模型较慢）
            </Typography.Text>
          )}
          {sending && (
            <Button size="small" danger icon={<StopOutlined />} onClick={stop}>
              停止
            </Button>
          )}
          <Button size="small" icon={<ClearOutlined />} onClick={newSession} disabled={sending}>
            新会话
          </Button>
        </Space>
      }
    >
      <div
        style={{
          height: 'calc(100vh - 320px)',
          minHeight: 320,
          overflowY: 'auto',
          padding: '8px 4px',
        }}
      >
        {restored && (
          <Alert
            type="info"
            showIcon
            closable
            style={{ marginBottom: 12 }}
            message="这是上次会话的历史记录"
            description="后端的历史接口只保存了 AI 侧回复，没有保存你的提问，所以这里只有答案。继续提问会接在同一个会话上。"
            onClose={() => setRestored(false)}
          />
        )}
        {messages.length === 0 ? (
          <Empty
            description={
              <Space direction="vertical" size={12}>
                <Typography.Text type="secondary">
                  问点知识库里的内容。首次提问要经过改写、意图分类、检索、重排、生成、护栏评分，本地模型大概要 1 分钟。
                </Typography.Text>
                <Space size={8} wrap>
                  {EXAMPLES.map((q) => (
                    <Tag
                      key={q}
                      style={{ cursor: 'pointer' }}
                      onClick={() => send(q)}
                    >
                      {q}
                    </Tag>
                  ))}
                </Space>
              </Space>
            }
            style={{ marginTop: 60 }}
          />
        ) : (
          messages.map((m) => <ChatMessageItem key={m.id} message={m} />)
        )}
        <div ref={bottomRef} />
      </div>

      <div style={{ borderTop: '1px solid #f0f0f0', paddingTop: 12, marginTop: 8 }}>
        <Input.TextArea
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="输入问题，Enter 发送，Shift+Enter 换行"
          autoSize={{ minRows: 2, maxRows: 5 }}
          disabled={sending}
          onPressEnter={(e) => {
            if (!e.shiftKey) {
              e.preventDefault()
              send()
            }
          }}
        />
        <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 8 }}>
          <Typography.Text type="secondary" style={{ fontSize: 12 }}>
            流式输出走 fetch + ReadableStream（EventSource 带不了 Authorization 头）；「停止」会中断当前生成。
          </Typography.Text>
          <Button
            type="primary"
            icon={<SendOutlined />}
            loading={sending}
            disabled={!input.trim()}
            onClick={() => send()}
          >
            发送
          </Button>
        </div>
      </div>
    </Card>
  )
}
