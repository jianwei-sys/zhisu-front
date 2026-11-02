import axios, { AxiosError, type AxiosRequestConfig } from 'axios'
import { message } from 'antd'

/** 后端统一信封：成功 code=0，data 为业务数据。 */
export interface Envelope<T> {
  code: number
  message: string
  data: T
  trace_id?: string | null
  timestamp?: string
}

export class ApiError extends Error {
  code: number
  traceId?: string | null

  constructor(code: number, text: string, traceId?: string | null) {
    super(text)
    this.code = code
    this.traceId = traceId
  }
}

const TOKEN_KEY = 'zhisu_admin_token'

export const tokenStore = {
  get: () => localStorage.getItem(TOKEN_KEY),
  set: (token: string) => localStorage.setItem(TOKEN_KEY, token),
  clear: () => localStorage.removeItem(TOKEN_KEY),
}

const http = axios.create({
  baseURL: '/api/v1',
  timeout: 20000,
  // refresh token 走 HttpOnly Cookie，必须带上凭证
  withCredentials: true,
})

http.interceptors.request.use((config) => {
  const token = tokenStore.get()
  if (token) {
    config.headers.Authorization = `Bearer ${token}`
  }
  return config
})

let refreshing: Promise<string | null> | null = null

/** 用 Cookie 里的 refresh token 换新的 access token；并发请求共用同一次刷新。 */
async function refreshAccessToken(): Promise<string | null> {
  if (!refreshing) {
    refreshing = http
      .post<Envelope<{ access_token: string }>>('/auth/refresh')
      .then((resp) => {
        const token = resp.data?.data?.access_token
        if (token) {
          tokenStore.set(token)
          return token
        }
        return null
      })
      .catch(() => null)
      .finally(() => {
        refreshing = null
      })
  }
  return refreshing
}

function toApiError(error: AxiosError<Envelope<unknown>>): ApiError {
  const body = error.response?.data
  if (body && typeof body === 'object' && 'code' in body) {
    return new ApiError(Number(body.code), body.message || '请求失败', body.trace_id)
  }
  const status = error.response?.status
  if (status === 401) return new ApiError(40100, '登录已失效，请重新登录')
  if (status === 403) return new ApiError(40300, '没有权限执行该操作')
  if (status) return new ApiError(status * 100, `请求失败（HTTP ${status}）`)
  return new ApiError(-1, '网络异常，请确认后端已启动')
}

export interface RequestConfig extends AxiosRequestConfig {
  /**
   * 静默失败：不弹全局错误提示，由调用方自己决定怎么展示。
   * 用于概览这类「并发多个统计请求，坏一个不该糊一屏 toast」的场景。
   */
  silent?: boolean
}

/** 业务请求：直接拿到 data，失败统一抛 ApiError 并弹提示。 */
export async function request<T>(config: RequestConfig): Promise<T> {
  // silent 是前端自用开关，不带到 axios 的请求配置里
  const { silent, ...axiosConfig } = config
  try {
    const resp = await http.request<Envelope<T>>(axiosConfig)
    return resp.data.data
  } catch (error) {
    const err = error as AxiosError<Envelope<unknown>>
    // access token 过期：静默刷新一次后重放原请求
    if (err.response?.status === 401 && !axiosConfig.url?.includes('/auth/')) {
      const token = await refreshAccessToken()
      if (token) {
        const retried = await http.request<Envelope<T>>({
          ...axiosConfig,
          headers: { ...axiosConfig.headers, Authorization: `Bearer ${token}` },
        })
        return retried.data.data
      }
      tokenStore.clear()
      if (location.pathname !== '/login') location.href = '/login'
    }
    const apiError = toApiError(err)
    if (apiError.code !== 40100 && !silent) message.error(apiError.message)
    throw apiError
  }
}

export default http
