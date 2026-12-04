import dayjs from 'dayjs'

/** 金额：1234.5 -> ¥1,234.50 */
export function money(value, withSymbol = true) {
  if (value === null || value === undefined || value === '') return '-'
  const num = Number(value)
  if (Number.isNaN(num)) return '-'
  const text = num.toLocaleString('zh-CN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
  return withSymbol ? `¥${text}` : text
}

/** 万元简写：128900 -> 12.89 万 */
export function moneyShort(value) {
  const num = Number(value || 0)
  if (num >= 10000) return `${(num / 10000).toFixed(2)} 万`
  return money(num)
}

/** 时间：2026-12-03 10:20:00 */
export function datetime(value) {
  if (!value) return '-'
  return dayjs(value).format('YYYY-MM-DD HH:mm')
}

export function date(value) {
  if (!value) return '-'
  return dayjs(value).format('YYYY-MM-DD')
}

/** 相对时间：3 分钟前 */
export function fromNow(value) {
  if (!value) return '-'
  const diff = dayjs().diff(dayjs(value), 'minute')
  if (diff < 1) return '刚刚'
  if (diff < 60) return `${diff} 分钟前`
  if (diff < 60 * 24) return `${Math.floor(diff / 60)} 小时前`
  if (diff < 60 * 24 * 30) return `${Math.floor(diff / 60 / 24)} 天前`
  return date(value)
}

/** 倒计时文案：剩余 2 天 3 小时 / 已超时 */
export function countdown(hours) {
  if (hours === null || hours === undefined) return '-'
  if (hours < 0) return '已超时'
  const d = Math.floor(hours / 24)
  const h = hours % 24
  if (d > 0) return `剩余 ${d} 天 ${h} 小时`
  if (h > 0) return `剩余 ${h} 小时`
  return '不足 1 小时'
}

/** 百分比：0.0449 -> 4.5% */
export function percent(value, digits = 1) {
  if (value === null || value === undefined) return '-'
  return `${(Number(value) * 100).toFixed(digits)}%`
}

/** 订单状态 -> el-tag 类型 */
export function orderStatusType(status) {
  const map = {
    WAIT_CREATOR_CONFIRM: 'warning',
    CREATING: 'primary',
    DELIVERING: 'primary',
    WAIT_ACCEPT: 'warning',
    REWORKING: 'danger',
    FINISHED: 'success',
    ARCHIVED: 'success',
    SETTLED: 'info',
    NEGOTIATING: 'danger',
    MEDIATING: 'danger',
    ARBITRATING: 'danger',
    REFUNDED: 'info',
    TERMINATED: 'info',
    CANCELED: 'info'
  }
  return map[status] || 'info'
}

export function demandStatusType(status) {
  const map = {
    DRAFT: 'info',
    PENDING_AUDIT: 'warning',
    RECRUITING: 'primary',
    ASSIGNED: 'success',
    FINISHED: 'success',
    CLOSED: 'info',
    REJECTED: 'danger'
  }
  return map[status] || 'info'
}

export function unitStatusType(status) {
  const map = {
    WAIT_DELIVER: 'info',
    WAIT_ACCEPT: 'warning',
    REWORKING: 'danger',
    PASSED: 'success',
    SETTLED: 'success'
  }
  return map[status] || 'info'
}

export function shotStatusType(status) {
  const map = {
    WAIT_DELIVER: 'info',
    WAIT_ACCEPT: 'warning',
    PASSED: 'success',
    REWORK: 'danger'
  }
  return map[status] || 'info'
}
