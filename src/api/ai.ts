import { request, tokenStore } from './http'

export interface ChatDonePayload {
  session_id: string
  /** 权威答案：流式拼出来的文本必须用它覆盖 */
  answer: string
  /** 形如 "12:3" = 文档 12 第 3 段 */
  chunk_ids: string[]
  intent: string
  confidence: number
  needs_human: boolean
}

export interface ChatStreamHandlers {
  onDelta: (text: string) => void
  onDone: (payload: ChatDonePayload) => void
  onError: (message: string) => void
}

export interface ChatHistoryMessage {
  type: string
  content: string
}

export const aiApi = {
  sessions: () =>
    request<{ session_id: string }>({ url: '/ai/chat/sessions', method: 'POST' }),
  history: (sessionId: string) =>
    request<{ session_id: string; messages: ChatHistoryMessage[] }>({
      url: `/ai/chat/sessions/${sessionId}/history`,
      method: 'GET',
    }),
  /** 非流式接口很慢（十几秒起），页面一律用 streamChat */
  chat: (data: { question: string; session_id?: string }) =>
    request<ChatDonePayload>({
      url: '/ai/chat',
      method: 'POST',
      data,
      timeout: 180000,
    }),
}

/**
 * SSE 流式问答。
 *
 * 为什么不用 EventSource：
 * - 它只能发 GET、不能带 Authorization 头，后端要求 Bearer token；
 * - 请求体要 POST JSON。
 * 所以这里用 fetch + ReadableStream 手动按 `\n\n` 切帧、解析 `data:` 行，
 * 并通过 AbortController 支持「停止生成」。
 *
 * 注意：这条链路不走 axios 实例，401 不会触发 http.ts 的静默续期，需要自己提示重新登录。
 */
export async function streamChat(
  params: { question: string; sessionId?: string },
  handlers: ChatStreamHandlers,
  signal?: AbortSignal,
): Promise<void> {
  const token = tokenStore.get()
  const resp = await fetch('/api/v1/ai/chat/stream', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'text/event-stream',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: JSON.stringify({ question: params.question, session_id: params.sessionId }),
    signal,
  })

  if (resp.status === 401) {
    throw new Error('登录已失效，请重新登录后再提问')
  }
  if (!resp.ok || !resp.body) {
    throw new Error(`请求失败（HTTP ${resp.status}）`)
  }

  const reader = resp.body.getReader()
  const decoder = new TextDecoder('utf-8')
  let buffer = ''

  const handleBlock = (block: string) => {
    // 后端每帧只有一行 data: {json}，没有 event: 字段，类型在 JSON 的 type 里
    const dataLine = block.split('\n').find((line) => line.startsWith('data:'))
    if (!dataLine) return
    const raw = dataLine.slice(5).trim()
    if (!raw) return
    let frame: { type?: string; content?: string; message?: string } & Partial<ChatDonePayload>
    try {
      frame = JSON.parse(raw)
    } catch {
      return
    }
    if (frame.type === 'delta') {
      handlers.onDelta(frame.content ?? '')
    } else if (frame.type === 'done') {
      handlers.onDone(frame as ChatDonePayload)
    } else if (frame.type === 'error') {
      handlers.onError(frame.message ?? '生成失败')
    }
  }

  while (true) {
    const { done, value } = await reader.read()
    if (done) break
    buffer += decoder.decode(value, { stream: true })
    let index = buffer.indexOf('\n\n')
    while (index >= 0) {
      const block = buffer.slice(0, index)
      buffer = buffer.slice(index + 2)
      handleBlock(block)
      index = buffer.indexOf('\n\n')
    }
  }
  // 流结束时可能还有没被空行收尾的最后一帧
  if (buffer.trim()) handleBlock(buffer)
}
