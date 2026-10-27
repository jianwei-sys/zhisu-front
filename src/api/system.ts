import http from './http'
import type { HealthResult } from './types'

/**
 * /health 不在 /api/v1 前缀下，也不走统一信封（直接返回裸 JSON），
 * 因此单独用 axios 实例、绕开 request() 的信封解包。
 */
export async function health(deep = false): Promise<HealthResult> {
  const resp = await http.get<HealthResult>('/health', {
    baseURL: '',
    params: deep ? { deep: 1 } : undefined,
  })
  return resp.data
}

export interface AiHealth {
  qdrant: string
  ollama: string
}

export async function aiHealth(): Promise<AiHealth> {
  const resp = await http.get<{ data: AiHealth }>('/ai/health')
  return resp.data.data
}
