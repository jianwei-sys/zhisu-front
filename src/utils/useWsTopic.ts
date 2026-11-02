import { useEffect, useRef } from 'react'
import { subscribeTopic, type WsEvent } from '../api/ws'

/**
 * 订阅一个 WebSocket topic。
 * - `topic` 为 null / 空串时不连接（例如工单详情页还没拿到 id）；
 * - handler 用 ref 保存，回调变化不会重复建立连接；
 * - 组件卸载或 topic 变化时自动退订，连接按引用计数关闭。
 */
export function useWsTopic(topic: string | null | undefined, handler: (event: WsEvent) => void) {
  const handlerRef = useRef(handler)

  useEffect(() => {
    handlerRef.current = handler
  }, [handler])

  useEffect(() => {
    if (!topic) return
    return subscribeTopic(topic, (event) => handlerRef.current(event))
  }, [topic])
}
