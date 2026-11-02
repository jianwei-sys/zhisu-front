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

/** 工单主体（TicketOut）：后端 type=4 表示报修工单 */
export interface Ticket {
  id: number
  ticket_no: string
  type: number
  title: string
  content: string
  applicant_id: number
  applicant_name: string | null
  current_handler_id: number | null
  status: number
  priority: number
  expect_date: string | null
  target_building_id: number | null
  target_room_id: number | null
  target_bed_id: number | null
  source_room_id: number | null
  repair_location: string | null
  repair_category: string | null
  submit_time: string
  finish_time: string | null
  due_time: string | null
  /** 乐观锁版本号：所有流转接口都必须回传当前值，否则 409 */
  version: number
}

/** 工单流转记录（TicketFlowOut），一次状态变更一条 */
export interface TicketFlow {
  id: number
  ticket_id: number
  action: string
  from_status: number | null
  to_status: number | null
  operator_id: number | null
  operator_name: string | null
  opinion: string | null
  attachments: unknown[] | null
  operate_time: string
}

/* ------------------------------ 水电域 ------------------------------ */

/** 表计（MeterOut）：meter_type 1 水 2 电 */
export interface UtilityMeter {
  id: number
  room_id: number
  meter_type: number
  meter_no: string
  init_reading: number
  last_reading: number
  status: number
  install_time: string | null
}

/** 抄表记录（ReadingOut）：usage_amount 由后端算，前端不复算 */
export interface UtilityReading {
  id: number
  meter_id: number
  room_id: number
  meter_type: number
  period: string
  reading_value: number
  usage_amount: number
  reader_id: number | null
  read_time: string
  remark: string | null
}

/** 账期金额字段非常规，统一按 float 展示并保留两位小数 */
export interface UtilityBill {  id: number
  bill_no: string
  room_id: number
  building_id: number
  period: string
  water_usage: number
  electric_usage: number
  water_fee: number
  electric_fee: number
  free_water: number
  free_electric: number
  total_fee: number
  late_fee: number
  payable_fee: number
  paid_fee: number
  pay_status: number
  bill_status: number
  due_date: string | null
  pay_time: string | null
  resident_count: number
  generate_time: string
  remark: string | null
  create_by: number | null
}

export interface UtilityPayment {
  id: number
  bill_id: number
  pay_amount: number
  pay_channel: number
  pay_method: string | null
  trade_no: string | null
  payer_id: number | null
  operator_id: number | null
  pay_time: string
  remark: string | null
}

/**
 * 价目档位（PriceOut）。计价口径：
 * - 免费额度只取第一档的 free_quota，当月只扣一次；
 * - 每档区间是 [tier_start, tier_end)，tier_end 为空表示无上限；
 * - 同一 tier_no 可以有多条历史版本，后端按 effective_date 最新的一条生效。
 */
export interface UtilityPrice {
  id: number
  price_type: number
  tier_no: number
  tier_start: number
  tier_end: number | null
  unit_price: number
  free_quota: number
  effective_date: string
  expire_date: string | null
  status: number
  remark: string | null
}

/* ------------------------------ 消息域 ------------------------------ */

/** 公告（NoticeOut）。publish_status 1草稿 2已发布 3已下架 */
export interface Notice {
  id: number
  title: string
  content: string
  notice_type: number
  /** 逗号分隔的角色串，如 student,teacher；空表示不限 */
  target_role: string | null
  /** 目标楼栋 id 数组；为空表示全校公告（仅管理员可发） */
  target_building: number[] | null
  is_top: boolean
  publish_status: number
  publisher_id: number | null
  publisher_name: string | null
  publish_time: string | null
  expire_time: string | null
  read_count: number
  create_time: string
  update_time: string
}

/** 站内通知（NotificationOut）。event_type 是字符串，不是数字 */
export interface Notification {
  id: number
  user_id: number
  event_type: string
  title: string
  content: string | null
  biz_type: string | null
  biz_id: number | null
  channel: string | null
  is_read: boolean
  read_time: string | null
  create_time: string
}

/** 留言板主帖（ThreadOut）。status 1待处理 2处理中 3办结 4关闭 */
export interface MsgThread {
  id: number
  thread_no: string
  title: string
  content: string
  category: number
  publisher_id: number
  publisher_name: string | null
  handler_id: number | null
  status: number
  is_urgent: boolean
  is_public: boolean
  last_reply_time: string | null
  reply_count: number
  close_time: string | null
  create_time: string
  update_time: string
}

export interface MsgThreadDetail extends MsgThread {
  replies: MsgReply[]
}

export interface MsgReply {
  id: number
  thread_id: number
  parent_id: number | null
  content: string
  replier_id: number
  replier_name: string | null
  replier_role: string | null
  is_official: boolean
  attachments: unknown[] | null
  create_time: string
}

/* ------------------------------ 组织域 ------------------------------ */

export interface OrgCollege {
  id: number
  college_code: string
  college_name: string
  /** 负责人教师 user_id */
  leader_id: number | null
  status: number
}

export interface OrgClass {
  id: number
  college_id: number
  class_code: string
  class_name: string
  grade: string | null
  /** 辅导员 user_id */
  advisor_id: number | null
  status: number
}

export interface OrgStudent {
  id: number
  /** 关联 sys_user.id；系统没有「按姓名搜用户」接口 */
  user_id: number
  student_no: string
  id_card_no: string | null
  college_id: number | null
  class_id: number | null
  grade: string | null
  major: string | null
  enroll_date: string | null
  birthday: string | null
  political_status: string | null
  native_place: string | null
  address: string | null
  emergency_contact: string | null
  emergency_mobile: string | null
  /** 0未住 1在住 2退宿 3校外 */
  dorm_status: number
  remark: string | null
  create_by?: number | null
  update_by?: number | null
}

export interface OrgTeacher {
  id: number
  user_id: number
  teacher_no: string
  college_id: number | null
  title: string | null
  department: string | null
  office_phone: string | null
  manage_buildings: number[] | null
  manage_classes: number[] | null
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
export const ASSIGN_TYPE: Record<number, string> = { 1: '新生入住', 2: '调宿', 3: '临时' }
export const TICKET_STATUS: Record<number, string> = {
  1: '待审',
  2: '通过',
  3: '驳回',
  4: '完成',
  5: '取消',
}

/** 状态标签配色，列表与详情共用 */
export const TICKET_STATUS_COLOR: Record<number, string> = {
  1: 'gold',
  2: 'blue',
  3: 'red',
  4: 'green',
  5: 'default',
}
/** 工单类型：宿舍场景里列表只返回 type=4（报修），其余类型后端暂未开列表入口 */
export const TICKET_TYPE: Record<number, string> = {
  1: '住宿',
  2: '调宿',
  3: '退宿',
  4: '报修',
  5: '其他',
}

export const TICKET_PRIORITY: Record<number, string> = {
  1: '低',
  2: '中',
  3: '高',
  4: '紧急',
  5: '特急',
}

/** 流转动作（ticket_flow.action）对应的中文名 */
export const TICKET_ACTION: Record<string, string> = {
  submit: '提交工单',
  approve: '审批通过',
  reject: '审批驳回',
  dispatch: '派单',
  complete: '完工',
  cancel: '取消',
}

export const METER_TYPE: Record<number, string> = { 1: '水表', 2: '电表' }
export const METER_STATUS: Record<number, string> = { 0: '停用', 1: '启用' }
/** 价目类型与表计类型同一套编码：1 水 2 电 */
export const PRICE_TYPE: Record<number, string> = { 1: '水费', 2: '电费' }
export const PRICE_TYPE_UNIT: Record<number, string> = { 1: '吨', 2: '度' }
export const PRICE_STATUS: Record<number, string> = { 0: '停用', 1: '启用' }
/** 0未缴 1部分 2已清 3减免（3 只能由账单 PUT 手动置） */
export const PAY_STATUS: Record<number, string> = { 0: '未缴', 1: '部分缴', 2: '已结清', 3: '减免' }
/** 缴费渠道：后端只约束为正整数，标签为前端约定，见 DEV-PLAN §六 */
export const PAY_CHANNEL: Record<number, string> = {
  1: '现金',
  2: '微信',
  3: '支付宝',
  4: '银行卡',
  5: '校园卡',
}

export const NOTICE_TYPE: Record<number, string> = { 1: '通知', 2: '公告', 3: '警示' }
export const NOTICE_PUBLISH_STATUS: Record<number, string> = { 1: '草稿', 2: '已发布', 3: '已下架' }
export const THREAD_STATUS: Record<number, string> = {
  1: '待处理',
  2: '处理中',
  3: '办结',
  4: '关闭',
}
export const THREAD_STATUS_COLOR: Record<number, string> = {
  1: 'red',
  2: 'blue',
  3: 'green',
  4: 'default',
}
/* ------------------------------ 知识库域 ------------------------------ */

export interface KbCategory {
  id: number
  parent_id: number | null
  name: string
  code: string
  sort: number
  status: number
  create_time: string
  update_time: string
}

/** 知识库文档：index_status 0未索引 1索引中 2已索引 3失败 */
export interface KbDocument {
  id: number
  category_id: number
  title: string
  /** 1文件 2录入 3URL */
  source_type: number
  file_type: string | null
  file_url: string | null
  file_size: number | null
  content: string | null
  version: string
  effective_date: string | null
  /** 逗号分隔，取值 student / teacher / all */
  audience: string
  building_scope: number[] | null
  index_status: number
  chunk_count: number
  last_index_time: string | null
  /** 索引失败原因，排障入口，要完整展示 */
  index_error: string | null
  status: number
  uploader_id: number | null
  create_by: number | null
  update_by: number | null
  create_time: string
  update_time: string
}

export interface KbChunk {
  id: number
  doc_id: number
  chunk_index: number
  content: string
  token_count: number | null
  char_count: number | null
  vector_id: string | null
  section_title: string | null
  page_no: number | null
  audience: string | null
  status: number
  create_time: string
  update_time: string
}

/** 系统角色（RoleOut，注意不含权限列表） */
export interface SysRole {
  id: number
  role_code: string
  role_name: string
  data_scope: number
  description: string | null
  status: number
}

/** 权限目录条目（2026-11-02 后端新增 GET /rbac/permissions） */
export interface PermissionItem {
  id: number
  /** 形如 dorm:room:write */
  perm_code: string
  perm_name: string
  /** auth / dorm / ticket / utility / msg / kb / ai / org / sys */
  module: string
  /** 1 菜单 2 按钮/接口 */
  perm_type: number
  parent_id: number
  sort: number
}

/** GET /rbac/users 的精简用户（没有这个接口之前只能手填 user_id） */
export interface SysUserBrief {
  id: number
  username: string
  real_name: string | null
  status: number
}

/** 数据范围：1 本人 / 2 班级 / 3 学院 / 4 管辖楼栋 / 5 全校 */
export const DATA_SCOPE_LABEL: Record<number, string> = {
  1: '本人',
  2: '本班',
  3: '本院',
  4: '管辖楼栋',
  5: '全校',
}

/** 数据范围（rbac/me/permissions 的 data_scope）：5 才是全校管理员 */
export const DATA_SCOPE_ALL = 5

export const INDEX_STATUS: Record<number, string> = {
  0: '未索引',
  1: '索引中',
  2: '已索引',
  3: '失败',
}
export const INDEX_STATUS_COLOR: Record<number, string> = {
  0: 'default',
  1: 'processing',
  2: 'green',
  3: 'red',
}
export const KB_SOURCE_TYPE: Record<number, string> = { 1: '文件', 2: '录入', 3: 'URL' }
/** audience 是逗号分隔的字符串，后端只认这三类口令 */
export const AUDIENCE_OPTIONS = [
  { value: 'student', label: '学生' },
  { value: 'teacher', label: '教师' },
  { value: 'all', label: '全部' },
]

/** 学院/班级的启用状态；后端 status 无枚举注释，按 1 启用 / 0 停用展示 */
export const ORG_STATUS: Record<number, string> = { 0: '停用', 1: '启用' }
/** 学生住宿状态：0未住 1在住 2退宿 3校外（模型里有注释） */
export const DORM_STATUS: Record<number, string> = { 0: '未住', 1: '在住', 2: '退宿', 3: '校外' }
