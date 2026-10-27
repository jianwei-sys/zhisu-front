/** 与后端 app/schemas 对齐的类型定义（手写版，后续可用 openapi-typescript 生成替换）。 */

export interface UserOut {
  id: number
  username: string
  real_name?: string | null
  user_type?: number | null
  status?: number | null
}

export interface AuthResult {
  access_token: string
  user: UserOut
  permissions: string[]
  expires_in: number
}

export interface DormBuilding {
  id: number
  building_code: string
  building_name: string
  campus: string | null
  gender_type: number
  floor_count: number
  room_count: number
  status: number
  manager_id: number | null
}

export interface DormRoom {
  id: number
  building_id: number
  room_no: string
  floor: number
  room_type: number
  bed_total: number
  bed_used: number
  gender_type: number
  status: number
  has_aircon: boolean
  has_bathroom: boolean
  remark: string | null
}

export interface DormBed {
  id: number
  room_id: number
  bed_no: string
  status: number
  student_id: number | null
  remark: string | null
}

export interface DormAssignment {
  id: number
  student_id: number
  building_id: number
  room_id: number
  bed_id: number
  assign_type: number
  check_in_date: string
  check_out_date: string | null
  status: number
  operator_id: number | null
  remark: string | null
}

export interface Ticket {
  id: number
  ticket_no: string
  type: number
  title: string
  content: string
  status: number
  priority: number
  applicant_id: number
  applicant_name?: string | null
  current_handler_id?: number | null
  submit_time?: string | null
  target_building_id?: number | null
  target_room_id?: number | null
}

export interface HealthResult {
  status: string
  app_env: string
  deep?: boolean
  checks: Record<string, boolean>
}

/** 后端枚举的中文标签 */
export const GENDER_TYPE: Record<number, string> = { 0: '不限', 1: '男', 2: '女' }
export const ROOM_TYPE: Record<number, string> = { 2: '两人间', 4: '四人间', 6: '六人间', 8: '八人间' }
export const ROOM_STATUS: Record<number, string> = { 1: '可分配', 2: '已满', 3: '维修', 4: '锁定' }
export const BED_STATUS: Record<number, string> = { 1: '空闲', 2: '占用', 3: '维修', 4: '锁定' }
export const ASSIGN_STATUS: Record<number, string> = { 1: '在住', 2: '退宿', 3: '作废' }
export const TICKET_STATUS: Record<number, string> = {
  1: '待审',
  2: '通过',
  3: '驳回',
  4: '完成',
  5: '取消',
}
export const TICKET_PRIORITY: Record<number, string> = {
  1: '低',
  2: '中',
  3: '高',
  4: '紧急',
  5: '特急',
}
