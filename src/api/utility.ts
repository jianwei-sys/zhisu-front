import { request } from './http'
import type {
  UtilityBill,
  UtilityMeter,
  UtilityPayment,
  UtilityPrice,
  UtilityReading,
} from './types'

export interface PageQuery {
  page?: number
  size?: number
}

export const meterApi = {
  /** 只支持按房间筛选 + 分页 */
  list: (params: PageQuery & { room_id?: number }) =>
    request<UtilityMeter[]>({ url: '/utility/meters', method: 'GET', params }),
  get: (id: number) => request<UtilityMeter>({ url: `/utility/meters/${id}`, method: 'GET' }),
  create: (data: {
    room_id: number
    meter_type: number
    meter_no: string
    init_reading?: number
    last_reading?: number
    status?: number
    install_time?: string | null
  }) => request<UtilityMeter>({ url: '/utility/meters', method: 'POST', data }),
  update: (id: number, data: Partial<Omit<UtilityMeter, 'id'>>) =>
    request<UtilityMeter>({ url: `/utility/meters/${id}`, method: 'PUT', data }),
  remove: (id: number) => request<null>({ url: `/utility/meters/${id}`, method: 'DELETE' }),
}

export const readingApi = {
  list: (params: PageQuery & { meter_id?: number; room_id?: number; period?: string }) =>
    request<UtilityReading[]>({ url: '/utility/readings', method: 'GET', params }),
  /** usage_amount 由后端用「本次 - 上次」算，前端不传也不复算 */
  create: (data: { meter_id: number; period: string; reading_value: number; remark?: string }) =>
    request<UtilityReading>({ url: '/utility/readings', method: 'POST', data }),
  remove: (id: number) => request<null>({ url: `/utility/readings/${id}`, method: 'DELETE' }),
}

export const billApi = {
  list: (params: PageQuery & {
    room_id?: number
    building_id?: number
    period?: string
    pay_status?: number
  }) => request<UtilityBill[]>({ url: '/utility/bills', method: 'GET', params }),
  get: (id: number) => request<UtilityBill>({ url: `/utility/bills/${id}`, method: 'GET' }),
  /** 同房间同账期重复出账返回 409 */
  generate: (data: { room_id: number; period: string }) =>
    request<UtilityBill>({ url: '/utility/bills/generate', method: 'POST', data }),
  update: (id: number, data: {
    due_date?: string | null
    remark?: string | null
    late_fee?: number | null
    /** 只能传 3（减免），缴费流不置 3 */
    pay_status?: 3 | null
  }) => request<UtilityBill>({ url: `/utility/bills/${id}`, method: 'PUT', data }),
  remove: (id: number) => request<null>({ url: `/utility/bills/${id}`, method: 'DELETE' }),
}

export const paymentApi = {
  list: (params: PageQuery & { bill_id?: number }) =>
    request<UtilityPayment[]>({ url: '/utility/payments', method: 'GET', params }),
  create: (data: {
    bill_id: number
    pay_amount: number
    pay_channel?: number
    pay_method?: string | null
    trade_no?: string | null
    remark?: string | null
  }) => request<UtilityPayment>({ url: '/utility/payments', method: 'POST', data }),
}

export const priceApi = {
  list: (params: PageQuery & { price_type?: number }) =>
    request<UtilityPrice[]>({ url: '/utility/prices', method: 'GET', params }),
  get: (id: number) => request<UtilityPrice>({ url: `/utility/prices/${id}`, method: 'GET' }),
  create: (data: {
    price_type: number
    tier_no?: number
    tier_start?: number
    /** 空表示该档无上限 */
    tier_end?: number | null
    unit_price: number
    free_quota?: number
    effective_date: string
    expire_date?: string | null
    status?: number
    remark?: string | null
  }) => request<UtilityPrice>({ url: '/utility/prices', method: 'POST', data }),
  update: (id: number, data: Partial<Omit<UtilityPrice, 'id'>>) =>
    request<UtilityPrice>({ url: `/utility/prices/${id}`, method: 'PUT', data }),
  remove: (id: number) => request<null>({ url: `/utility/prices/${id}`, method: 'DELETE' }),
}
