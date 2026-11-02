import { request } from './http'
import type { PermissionItem, SysRole, SysUserBrief } from './types'

/** GET /rbac/me/permissions：当前登录用户的角色、权限与生效数据范围 */
export interface MyPermission {
  user_id: number
  role_codes: string[]
  /** 数据范围：5 = 全校，4 = 管辖楼栋，<4 是学生/班级/学院级 */
  data_scope: number
  permissions: string[]
  /** 2026-11-02 新增：true 表示通配符 *，permissions 只是权限表展开结果 */
  is_superuser?: boolean
}

export const rbacApi = {
  mePermissions: () => request<MyPermission>({ url: '/rbac/me/permissions', method: 'GET' }),
  roles: () => request<SysRole[]>({ url: '/rbac/roles', method: 'GET' }),

  /** 权限目录：前端据此渲染勾选树，也是投 perm_ids 的唯一来源 */
  permissions: (params?: { module?: string; perm_type?: number }) =>
    request<PermissionItem[]>({ url: '/rbac/permissions', method: 'GET', params }),

  /** 角色当前已绑权限：覆盖式写入前必须先回填现状 */
  rolePermissions: (roleId: number) =>
    request<{ role_id: number; perm_ids: number[] }>({
      url: `/rbac/roles/${roleId}/permissions`,
      method: 'GET',
    }),
  assignRolePermissions: (roleId: number, permIds: number[]) =>
    request<{ msg?: string }>({
      url: `/rbac/roles/${roleId}/permissions`,
      method: 'POST',
      data: { perm_ids: permIds },
    }),

  /** 用户当前角色：同样是覆盖式写入 */
  userRoles: (userId: number) =>
    request<{ user_id: number; role_ids: number[] }>({
      url: `/rbac/users/${userId}/roles`,
      method: 'GET',
    }),
  assignUserRoles: (userId: number, roleIds: number[]) =>
    request<{ msg?: string }>({
      url: `/rbac/users/${userId}/roles`,
      method: 'POST',
      data: { role_ids: roleIds },
    }),

  /** 用户列表（按 username / real_name 关键字搜索） */
  users: (params: { keyword?: string; page?: number; size?: number } = {}) =>
    request<SysUserBrief[]>({ url: '/rbac/users', method: 'GET', params }),
}
