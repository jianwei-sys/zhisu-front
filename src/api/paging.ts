import type { PageQuery } from './dorm'

export interface FetchAllResult<T> {
  rows: T[]
  /** 达到 maxPages 仍取不完，说明数据没全拿到，调用方要如实展示「至少 N」 */
  truncated: boolean
  pages: number
}

/**
 * 后端所有列表接口都只返回数组、没有 total（`page` / `size` 上限 100）。
 * 需要「全量」时只能逐页翻到返回条数小于 size 为止，并设一个上限防止拉爆。
 *
 * 注意：这不是分页展示用的，是统计/下拉补全用的。列表页仍应保持单页展示。
 */
export async function fetchAllPages<T>(
  fetchPage: (params: PageQuery) => Promise<T[]>,
  { size = 100, maxPages = 10 }: { size?: number; maxPages?: number } = {},
): Promise<FetchAllResult<T>> {
  const rows: T[] = []
  for (let page = 1; page <= maxPages; page += 1) {
    const batch = await fetchPage({ page, size })
    rows.push(...batch)
    if (batch.length < size) return { rows, truncated: false, pages: page }
  }
  return { rows, truncated: true, pages: maxPages }
}
