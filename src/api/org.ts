import { request } from './http'
import type { OrgClass, OrgCollege, OrgStudent, OrgTeacher } from './types'

/** 四个实体的列表接口共用这套查询参数，只有相关项有意义 */
export interface OrgListParams {
  page?: number
  size?: number
  college_id?: number
  class_id?: number
  student_no?: string
  college_name?: string
  teacher_no?: string
}

export interface CrudApi<T> {
  list: (params?: OrgListParams) => Promise<T[]>
  get: (id: number) => Promise<T>
  create: (data: Partial<T>) => Promise<T>
  update: (id: number, data: Partial<T>) => Promise<T>
  remove: (id: number) => Promise<null>
}

/** 四个实体接口形态完全一致，只有路径不同（规格 7.12：写一个通用组件，不要复制四份） */
function crud<T>(path: string): CrudApi<T> {
  return {
    list: (params) => request<T[]>({ url: path, method: 'GET', params }),
    get: (id) => request<T>({ url: `${path}/${id}`, method: 'GET' }),
    create: (data) => request<T>({ url: path, method: 'POST', data }),
    update: (id, data) => request<T>({ url: `${path}/${id}`, method: 'PUT', data }),
    remove: (id) => request<null>({ url: `${path}/${id}`, method: 'DELETE' }),
  }
}

export const collegeApi = crud<OrgCollege>('/colleges')
export const classApi = crud<OrgClass>('/classes')
export const studentApi = crud<OrgStudent>('/students')
export const teacherApi = crud<OrgTeacher>('/teachers')
