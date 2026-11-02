import type { TicketAction } from '../../api/tickets'

export interface TicketActionItem {
  action: TicketAction
  label: string
  danger?: boolean
  primary?: boolean
}

/** 终态：驳回 / 完成 / 取消，不再有任何流转按钮 */
export const TERMINAL_TICKET_STATUS = [3, 4, 5]

/**
 * 工单状态机 → 可用按钮（规格 7.5）。
 * 列表与详情共用同一份判断，避免两处显隐规则漂移。
 */
export function ticketActionsFor(
  status: number,
  can: (perm: string) => boolean,
): TicketActionItem[] {
  if (TERMINAL_TICKET_STATUS.includes(status)) return []
  const list: TicketActionItem[] = []
  if (status === 1 && can('ticket:approve')) {
    list.push({ action: 'approve', label: '通过', primary: true })
    list.push({ action: 'reject', label: '驳回', danger: true })
  }
  if (status === 2 && can('ticket:manage')) {
    list.push({ action: 'dispatch', label: '派单' })
    list.push({ action: 'complete', label: '完工', primary: true })
  }
  if (can('ticket:manage')) {
    list.push({ action: 'cancel', label: '取消', danger: true })
  }
  return list
}
