import { request } from './http'
import type { MsgReply, MsgThread, MsgThreadDetail, Notice, Notification } from './types'

export interface PageQuery {
  page?: number
  size?: number
}

export interface NoticePayload {
  title: string
  content: string
  notice_type?: number
  target_role?: string | null
  /** 空/null 表示全校公告，后端只允许管理员这么发 */
  target_building?: number[] | null
  is_top?: boolean
  expire_time?: string | null
}

export const noticeApi = {
  /** 宿管只能拿到「已发布 + 自己创建的」，publish_status 过滤只对管理员生效 */
  list: (params: PageQuery & { notice_type?: number; publish_status?: number }) =>
    request<Notice[]>({ url: '/notices', method: 'GET', params }),
  /** 注意：取已发布公告详情会让后端 read_count +1 */
  get: (id: number) => request<Notice>({ url: `/notices/${id}`, method: 'GET' }),
  create: (data: NoticePayload) => request<Notice>({ url: '/notices', method: 'POST', data }),
  update: (id: number, data: Partial<NoticePayload>) =>
    request<Notice>({ url: `/notices/${id}`, method: 'PUT', data }),
  publish: (id: number) => request<Notice>({ url: `/notices/${id}/publish`, method: 'POST' }),
  unpublish: (id: number) => request<Notice>({ url: `/notices/${id}/unpublish`, method: 'POST' }),
  remove: (id: number) => request<null>({ url: `/notices/${id}`, method: 'DELETE' }),
}

export const notificationApi = {
  /** event_type 是字符串（如 ticket / notice），不是数字 */
  list: (params: PageQuery & { is_read?: boolean; event_type?: string }) =>
    request<Notification[]>({ url: '/notifications', method: 'GET', params }),
  markRead: (id: number) =>
    request<Notification>({ url: `/notifications/${id}/read`, method: 'POST' }),
  markAllRead: () => request<null>({ url: '/notifications/read-all', method: 'POST' }),
  remove: (id: number) => request<null>({ url: `/notifications/${id}`, method: 'DELETE' }),
  create: (data: {
    user_id: number
    event_type: string
    title: string
    content?: string | null
    biz_type?: string | null
    biz_id?: number | null
    channel?: string | null
  }) => request<Notification>({ url: '/notifications', method: 'POST', data }),
}

export const threadApi = {
  list: (params: PageQuery & { category?: number; status?: number }) =>
    request<MsgThread[]>({ url: '/threads', method: 'GET', params }),
  /** 发起留言：归属由后端按登录人写入 publisher_id，前端不传 */
  create: (data: { title: string; content: string; category?: number; is_urgent?: boolean; is_public?: boolean }) =>
    request<MsgThread>({ url: '/threads', method: 'POST', data }),
  /** 详情里已带 replies，省一次请求 */
  get: (id: number) => request<MsgThreadDetail>({ url: `/threads/${id}`, method: 'GET' }),
  replies: (id: number, params: PageQuery) =>
    request<MsgReply[]>({ url: `/threads/${id}/replies`, method: 'GET', params }),
  reply: (id: number, data: { content: string; parent_id?: number | null }) =>
    request<MsgReply>({ url: `/threads/${id}/replies`, method: 'POST', data }),
  /** 1 待处理 -> 2 处理中 */
  process: (id: number) => request<MsgThread>({ url: `/threads/${id}/process`, method: 'POST' }),
  /** 2 处理中 -> 3 办结 */
  resolve: (id: number) => request<MsgThread>({ url: `/threads/${id}/resolve`, method: 'POST' }),
  /** 非终态 -> 4 关闭 */
  close: (id: number) => request<MsgThread>({ url: `/threads/${id}/close`, method: 'POST' }),
  remove: (id: number) => request<null>({ url: `/threads/${id}`, method: 'DELETE' }),
}
