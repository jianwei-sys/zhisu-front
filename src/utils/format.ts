import dayjs from 'dayjs'

/** 时间统一 YYYY-MM-DD HH:mm（规格 5.4） */
export function fmtDateTime(value?: string | null): string {
  if (!value) return '-'
  return dayjs(value).format('YYYY-MM-DD HH:mm')
}

/** 日期统一 YYYY-MM-DD */
export function fmtDate(value?: string | null): string {
  if (!value) return '-'
  return dayjs(value).format('YYYY-MM-DD')
}

/** 金额只做展示格式化保留两位，不做业务复算（规格 5.4） */
export function fmtMoney(value?: number | null): string {
  if (value === null || value === undefined) return '-'
  return Number(value).toFixed(2)
}

/** 账期 YYYY-MM */
export function fmtPeriod(value?: string | null): string {
  return value || '-'
}
