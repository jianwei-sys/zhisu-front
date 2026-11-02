/**
 * 登录后落在哪个工作台。
 *
 * 不能用 `user_type`：库里 it_admin / it_tester 都是 1（注释里 1 是学生），不可信。
 * 也不能再按「权限只有 student:*」判断——学生端要报修、看账单、看消息，
 * 这些权限码会和宿管的读权限重叠。
 *
 * 现在的规则：只按「有没有管理端专属权限」区分。
 * 学生即使拿到 ticket:read / utility:read 这类只读权限，也不会被误判成管理员。
 */

/** 只有管理端菜单/写操作才会用的权限码，出现任意一个即视为管理端账号 */
const ADMIN_ONLY_PERMS = [
  'dorm:building:write',
  'dorm:room:write',
  'dorm:assignment:manage',
  'utility:manage',
  'kb:manage',
  'msg:manage',
  'notice:manage',
  'sys:role:view',
  'sys:role:manage',
  'sys:user:manage',
  'sys:perm:view',
  'college:read',
  'college:write',
  'class:read',
  'class:write',
  'teacher:read',
  'teacher:write',
  'ai:manage',
]

export function isStudentAccount(permissions: string[]): boolean {
  if (!permissions.length) return false
  if (permissions.includes('*')) return false
  if (permissions.some((p) => ADMIN_ONLY_PERMS.includes(p))) return false
  return permissions.includes('student:read')
}

export function homePath(permissions: string[]): string {
  return isStudentAccount(permissions) ? '/student/profile' : '/dashboard'
}
