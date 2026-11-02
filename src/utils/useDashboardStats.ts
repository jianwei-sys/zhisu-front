import { useQuery } from '@tanstack/react-query'
import { assignmentApi, buildingApi, roomApi } from '../api/dorm'
import { fetchAllPages } from '../api/paging'
import { ticketApi } from '../api/tickets'
import { billApi } from '../api/utility'
import { useAuth } from '../store/auth'

/**
 * 取不到的一律是 null，不是 0。
 * 「缺权限」和「真的一个都没有」在界面上必须能区分开。
 */
export interface DashboardStats {
  buildings: number | null
  rooms: number | null
  beds: { total: number; used: number } | null
  residents: number | null
  tickets: { pending: number; processing: number } | null
  bills: { payable: number; paid: number; unsettled: number; unsettledAmount: number } | null
  /** 缺权限或该块请求失败的原因，用于页面提示 */
  missing: string[]
  /** 某项达到翻页上限，数字可能偏小 */
  truncated: boolean
}

/**
 * 概览统计。后端没有统计接口（规格 12.4），只能拉列表自己算：
 * - 用 fetchAllPages 逐页取，避免「只取前 100 条」在数据量大时失真
 * - 每块独立判断权限，缺权限的模块不请求，不会因为 403 让整页失败
 */
export function useDashboardStats() {
  const { user, can } = useAuth()

  return useQuery({
    queryKey: ['dashboard', 'stats', user?.id],
    enabled: !!user,
    staleTime: 60_000,
    queryFn: async (): Promise<DashboardStats> => {
      const stats: DashboardStats = {
        buildings: null,
        rooms: null,
        beds: null,
        residents: null,
        tickets: null,
        bills: null,
        missing: [],
        truncated: false,
      }
      const jobs: { name: string; run: () => Promise<void> }[] = []

      if (can('dorm:building:read')) {
        jobs.push({
          name: '楼栋',
          run: async () => {
            stats.buildings = (await buildingApi.list()).length
          },
        })
      } else {
        stats.missing.push('楼栋')
      }

      if (can('dorm:room:read')) {
        jobs.push({
          name: '房间与床位',
          run: async () => {
            const { rows, truncated } = await fetchAllPages((p) => roomApi.list(p))
            stats.rooms = rows.length
            // bed_total / bed_used 是后端维护的冗余字段，已核对与床位 status=2 的数量一致
            stats.beds = {
              total: rows.reduce((sum, r) => sum + (r.bed_total ?? 0), 0),
              used: rows.reduce((sum, r) => sum + (r.bed_used ?? 0), 0),
            }
            stats.truncated = stats.truncated || truncated
          },
        })
      } else {
        stats.missing.push('房间与床位')
      }

      if (can('dorm:assignment:manage')) {
        jobs.push({
          name: '在住人数',
          run: async () => {
            const { rows, truncated } = await fetchAllPages((p) =>
              assignmentApi.list({ ...p, status: 1 }),
            )
            stats.residents = rows.length
            stats.truncated = stats.truncated || truncated
          },
        })
      } else {
        stats.missing.push('在住人数')
      }

      if (can('ticket:read')) {
        jobs.push({
          name: '工单',
          run: async () => {
            const { rows, truncated } = await fetchAllPages((p) => ticketApi.list(p))
            stats.tickets = {
              pending: rows.filter((t) => t.status === 1).length,
              processing: rows.filter((t) => t.status === 2).length,
            }
            stats.truncated = stats.truncated || truncated
          },
        })
      } else {
        stats.missing.push('工单')
      }

      if (can('utility:read')) {
        jobs.push({
          name: '账单',
          run: async () => {
            const { rows, truncated } = await fetchAllPages((p) => billApi.list(p))
            // pay_status 0 未缴 / 1 部分缴 / 2 已结清 / 3 减免
            const unsettled = rows.filter((b) => b.pay_status === 0 || b.pay_status === 1)
            stats.bills = {
              payable: rows.reduce((sum, b) => sum + Number(b.payable_fee ?? 0), 0),
              paid: rows.reduce((sum, b) => sum + Number(b.paid_fee ?? 0), 0),
              unsettled: unsettled.length,
              unsettledAmount: unsettled.reduce(
                (sum, b) => sum + (Number(b.payable_fee ?? 0) - Number(b.paid_fee ?? 0)),
                0,
              ),
            }
            stats.truncated = stats.truncated || truncated
          },
        })
      } else {
        stats.missing.push('账单')
      }

      // 单块失败不影响其它块：该块保持 null（显示「—」），并把名字记进 missing
      const results = await Promise.allSettled(jobs.map((j) => j.run()))
      results.forEach((r, i) => {
        if (r.status === 'rejected') stats.missing.push(`${jobs[i].name}加载失败`)
      })

      return stats
    },
  })
}
