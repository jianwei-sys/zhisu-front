import { request } from './http'
import type { DormAssignment, DormBed, DormBuilding, DormRoom, Ticket } from './types'

export interface PageQuery {
  page?: number
  size?: number
}

export const buildingApi = {
  list: () => request<DormBuilding[]>({ url: '/dorm/buildings', method: 'GET' }),
  create: (data: Partial<DormBuilding>) =>
    request<DormBuilding>({ url: '/dorm/buildings', method: 'POST', data }),
  update: (id: number, data: Partial<DormBuilding>) =>
    request<DormBuilding>({ url: `/dorm/buildings/${id}`, method: 'PUT', data }),
}

export const roomApi = {
  list: (params: PageQuery & { building_id?: number }) =>
    request<DormRoom[]>({ url: '/dorm/rooms', method: 'GET', params }),
  create: (data: Partial<DormRoom>) =>
    request<DormRoom>({ url: '/dorm/rooms', method: 'POST', data }),
  update: (id: number, data: Partial<DormRoom>) =>
    request<DormRoom>({ url: `/dorm/rooms/${id}`, method: 'PUT', data }),
  remove: (id: number) => request<unknown>({ url: `/dorm/rooms/${id}`, method: 'DELETE' }),
}

export const bedApi = {
  list: (params: { room_id?: number; building_id?: number; status?: number }) =>
    request<DormBed[]>({ url: '/dorm/beds', method: 'GET', params: { ...params, size: 200 } }),
}

export const assignmentApi = {
  list: (params: PageQuery & { student_id?: number; room_id?: number; status?: number }) =>
    request<DormAssignment[]>({ url: '/dorm/assignments', method: 'GET', params }),
  create: (data: { student_id: number; bed_id: number; check_in_date?: string; remark?: string }) =>
    request<DormAssignment>({ url: '/dorm/assignments', method: 'POST', data }),
  transfer: (id: number, data: { bed_id: number; remark?: string }) =>
    request<DormAssignment>({ url: `/dorm/assignments/${id}/transfer`, method: 'POST', data }),
  checkout: (id: number, data: { check_out_date?: string; remark?: string } = {}) =>
    request<DormAssignment>({ url: `/dorm/assignments/${id}/checkout`, method: 'POST', data }),
}

export const ticketApi = {
  list: (params: PageQuery & { status?: number }) =>
    request<Ticket[]>({ url: '/tickets', method: 'GET', params }),
  transition: (
    id: number,
    action: 'approve' | 'reject' | 'dispatch' | 'complete' | 'cancel',
    data: { opinion?: string; current_handler_id?: number } = {},
  ) => request<unknown>({ url: `/tickets/${id}/${action}`, method: 'POST', data }),
}
