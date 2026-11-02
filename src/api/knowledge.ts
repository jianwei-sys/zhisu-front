import { request } from './http'
import type { KbCategory, KbChunk, KbDocument } from './types'

export interface PageQuery {
  page?: number
  size?: number
}

export interface DocumentPayload {
  category_id?: number
  title: string
  source_type?: number
  file_type?: string | null
  file_url?: string | null
  file_size?: number | null
  content?: string | null
  version?: string
  effective_date?: string | null
  /** 逗号分隔：student / teacher / all */
  audience?: string
  building_scope?: number[] | null
  status?: number
}

export interface ChunkPayload {
  chunk_index: number
  content: string
  token_count?: number | null
  char_count?: number | null
  section_title?: string | null
  page_no?: number | null
  audience?: string | null
  status?: number
}

export const categoryApi = {
  list: (params: PageQuery & { name?: string; code?: string } = {}) =>
    request<KbCategory[]>({ url: '/knowledge/categories', method: 'GET', params }),
  create: (data: Partial<KbCategory>) =>
    request<KbCategory>({ url: '/knowledge/categories', method: 'POST', data }),
  update: (id: number, data: Partial<KbCategory>) =>
    request<KbCategory>({ url: `/knowledge/categories/${id}`, method: 'PUT', data }),
  remove: (id: number) =>
    request<null>({ url: `/knowledge/categories/${id}`, method: 'DELETE' }),
}

export const documentApi = {
  list: (params: PageQuery & {
    category_id?: number
    keyword?: string
    audience?: string
    index_status?: number
  } = {}) => request<KbDocument[]>({ url: '/knowledge/documents', method: 'GET', params }),
  get: (id: number) => request<KbDocument>({ url: `/knowledge/documents/${id}`, method: 'GET' }),
  create: (data: DocumentPayload) =>
    request<KbDocument>({ url: '/knowledge/documents', method: 'POST', data }),
  update: (id: number, data: Partial<DocumentPayload>) =>
    request<KbDocument>({ url: `/knowledge/documents/${id}`, method: 'PUT', data }),
  remove: (id: number) =>
    request<null>({ url: `/knowledge/documents/${id}`, method: 'DELETE' }),
  chunks: (id: number, params: PageQuery = {}) =>
    request<KbChunk[]>({
      url: `/knowledge/documents/${id}/chunks`,
      method: 'GET',
      params: { size: 100, ...params },
    }),
  createChunk: (id: number, data: ChunkPayload) =>
    request<KbChunk>({ url: `/knowledge/documents/${id}/chunks`, method: 'POST', data }),
  /**
   * 重建索引：会切分正文、软删旧切片、重建切片，再调 embedding 写入 Qdrant。
   * 耗时随切片数增长，默认 20s 超时不够，这里单独放宽。
   */
  reindex: (id: number) =>
    request<KbDocument>({
      url: `/knowledge/documents/${id}/reindex`,
      method: 'POST',
      timeout: 180000,
    }),
}

export const chunkApi = {
  update: (id: number, data: Partial<ChunkPayload>) =>
    request<KbChunk>({ url: `/knowledge/chunks/${id}`, method: 'PUT', data }),
  remove: (id: number) => request<null>({ url: `/knowledge/chunks/${id}`, method: 'DELETE' }),
}

export interface ReindexAllResult {
  total: number
  results: { id: number; index_status?: number; error?: string }[]
}

export const aiKbApi = {
  /** 全量重建，逐篇返回结果，单篇失败不影响其它篇 */
  reindexAll: () =>
    request<ReindexAllResult>({
      url: '/ai/kb/reindex-all',
      method: 'POST',
      timeout: 600000,
    }),
  embed: (docId: number) =>
    request<{ id: number; index_status: number; chunk_count: number }>({
      url: `/ai/kb/${docId}/embed`,
      method: 'POST',
      timeout: 180000,
    }),
}
