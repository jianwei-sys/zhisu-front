import { request } from './http'
import type { AuthResult, UserOut } from './types'

export function login(username: string, password: string) {
  return request<AuthResult>({
    url: '/auth/login',
    method: 'POST',
    data: { username, password },
  })
}

export function me() {
  return request<UserOut>({ url: '/auth/me', method: 'GET' })
}

export function logout() {
  return request<unknown>({ url: '/auth/logout', method: 'POST' })
}

export function logoutAll() {
  return request<unknown>({ url: '/auth/logout-all', method: 'POST' })
}
