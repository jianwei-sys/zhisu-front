import { request } from './http'
import type { Ticket, TicketFlow } from './types'

export type TicketAction = 'approve' | 'reject' | 'dispatch' | 'complete' | 'cancel'

/**
 * 流转请求体。`version` 是乐观锁，后端 TransitionIn 里必填，
 * 与工单当前 version 不一致会返回 409「工单已被他人修改」。
 */
export interface TicketTransitionPayload {
  version: number
  opinion?: string
  current_handler_id?: number
}

export interface TicketUpdatePayload extends Partial<Omit<Ticket, 'id' | 'ticket_no'>> {
  version: number
}

export const ticketApi = {
  /** 后端只接受 page/size，不支持按状态筛选（规格 12.2） */
  list: (params: { page?: number; size?: number }) =>
    request<Ticket[]>({ url: '/tickets', method: 'GET', params }),
  get: (id: number) => request<Ticket>({ url: `/tickets/${id}`, method: 'GET' }),
  /** 学生提交报修也走这里：后端固定写 type=4、status=1、applicant=当前登录人 */
  create: (data: {
    title: string
    content: string
    priority?: number
    expect_date?: string | null
    repair_location?: string | null
    repair_category?: string | null
    target_building_id?: number | null
    target_room_id?: number | null
    target_bed_id?: number | null
  }) => request<Ticket>({ url: '/tickets', method: 'POST', data }),
  flows: (id: number) => request<TicketFlow[]>({ url: `/tickets/${id}/flows`, method: 'GET' }),
  transition: (id: number, action: TicketAction, data: TicketTransitionPayload) =>
    request<Ticket>({ url: `/tickets/${id}/${action}`, method: 'POST', data }),
  update: (id: number, data: TicketUpdatePayload) =>
    request<Ticket>({ url: `/tickets/${id}`, method: 'PUT', data }),
  remove: (id: number) => request<null>({ url: `/tickets/${id}`, method: 'DELETE' }),
}
