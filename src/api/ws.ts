import { tokenStore } from './http'

/**
 * WebSocket 约定（app/api/v1/ws.py）：
 * - 连接：`GET /api/v1/ws?token=<access>&topic=user:{uid}|ticket:{id}`
 *   token 走 query，因为浏览器 WebSocket 不支持自定义头；
 * - topic 只允许订阅自己的通知通道，或自己能看到的工单；
 * - 服务端每 25s 发 `{"type":"ping"}`，客户端回任意文本（这里回 `{"type":"pong"}`）；
 * - 业务事件：`{"type":"notification", id, title, content}` / `{"type":"ticket", action, ...}`；
 * - 鉴权失败关连接码 4401，无权订阅 4403。
 * 离线期间的消息由服务端入队，重连后补推。
 */

export interface WsEvent {
  type: string
  [key: string]: unknown
}

type Handler = (event: WsEvent) => void

interface Conn {
  ws: WebSocket | null
  handlers: Set<Handler>
  retry: number
  timer: number | null
  closed: boolean
  refs: number
}

const conns = new Map<string, Conn>()

function buildUrl(topic: string) {
  const token = tokenStore.get()
  const proto = window.location.protocol === 'https:' ? 'wss' : 'ws'
  const query = new URLSearchParams({ topic })
  if (token) query.set('token', token)
  // 开发期由 vite 的 /api 代理转发（已开 ws: true），生产由 nginx 反代同一前缀
  return `${proto}://${window.location.host}/api/v1/ws?${query.toString()}`
}

function connect(topic: string) {
  const conn = conns.get(topic)
  if (!conn) return
  if (conn.ws && (conn.ws.readyState === WebSocket.OPEN || conn.ws.readyState === WebSocket.CONNECTING)) {
    return
  }

  const ws = new WebSocket(buildUrl(topic))
  conn.ws = ws

  ws.onopen = () => {
    conn.retry = 0
  }

  ws.onmessage = (ev: MessageEvent<string>) => {
    let payload: WsEvent
    try {
      payload = JSON.parse(ev.data)
    } catch {
      return
    }
    if (payload.type === 'ping') {
      try {
        ws.send(JSON.stringify({ type: 'pong' }))
      } catch {
        // 连接已断，交给 onclose 处理
      }
      return
    }
    conn.handlers.forEach((handler) => handler(payload))
  }

  ws.onclose = (ev: CloseEvent) => {
    conn.ws = null
    if (conn.closed || conn.refs <= 0) return
    if (ev.code === 4401 || ev.code === 4403) {
      // 鉴权失效或无权限：不无限重试，直接把原因交给上层（如提示重新登录）
      conn.handlers.forEach((handler) =>
        handler({
          type: 'error',
          code: ev.code,
          message: ev.code === 4401 ? 'WebSocket 鉴权失败，请重新登录' : '无权订阅该通道',
        }),
      )
      return
    }
    const delay = Math.min(30000, 1000 * 2 ** conn.retry)
    conn.retry += 1
    conn.timer = window.setTimeout(() => connect(topic), delay)
  }

  // 出错后浏览器一定会再触发 onclose，这里不重复处理
  ws.onerror = () => undefined
}

/** 订阅一个 topic，返回取消订阅函数；同一 topic 的多个订阅共用一条连接 */
export function subscribeTopic(topic: string, handler: Handler): () => void {
  let conn = conns.get(topic)
  if (!conn) {
    conn = { ws: null, handlers: new Set(), retry: 0, timer: null, closed: false, refs: 0 }
    conns.set(topic, conn)
  }
  conn.handlers.add(handler)
  conn.refs += 1
  conn.closed = false
  connect(topic)

  return () => {
    const current = conns.get(topic)
    if (!current) return
    current.handlers.delete(handler)
    current.refs -= 1
    if (current.refs > 0) return
    current.closed = true
    if (current.timer !== null) window.clearTimeout(current.timer)
    current.ws?.close()
    current.ws = null
    conns.delete(topic)
  }
}
