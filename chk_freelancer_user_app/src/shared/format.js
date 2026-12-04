/**
 * C 端展示格式化工具
 * 说明：本模块 C 端未引入 dayjs，金额与时间格式化用原生实现，保持与 B 端 money() 口径一致（两位小数、千分位）。
 */

/** 金额：1234.5 -> ¥1,234.50；空值 -> '-' */
export function money(value, withSymbol = true) {
  if (value === null || value === undefined || value === '') return '-'
  const num = Number(value)
  if (Number.isNaN(num)) return '-'
  const text = num.toLocaleString('zh-CN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
  return withSymbol ? `¥${text}` : text
}

/** 时间字符串截取到分钟：2026-12-04T02:22:10 -> 2026-12-04 02:22 */
export function datetime(value) {
  if (!value) return '-'
  const s = String(value)
  if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(s)) return s.slice(0, 16).replace('T', ' ')
  return s.slice(0, 16)
}

/** 需求状态描述（列表固定 RECRUITING，这里兜底详情可能返回的其他状态） */
export function demandStatusText(status) {
  const map = {
    DRAFT: '草稿',
    PENDING_AUDIT: '审核中',
    RECRUITING: '招募中',
    ASSIGNED: '已中选',
    FINISHED: '已完成',
    CLOSED: '已关闭',
    REJECTED: '已驳回'
  }
  return map[status] || status || '-'
}

/** 投递状态描述，后端 statusDesc 优先，缺省时按码兜底 */
export function applyStatusText(row) {
  if (row?.statusDesc) return row.statusDesc
  const map = {
    PENDING: '待审核',
    PASS: '已通过',
    ASSIGNED: '已中选',
    REJECTED: '未通过',
    EXPIRED: '已过期'
  }
  return map[row?.status] || row?.status || '-'
}

/** 交付环节文案，后端 deliverTypeDesc 优先 */
export function deliverTypeText(row) {
  return row?.deliverTypeDesc || row?.deliverType || '-'
}

/** 验收粒度文案，后端 acceptGranularityDesc 优先 */
export function granularityText(row) {
  return row?.acceptGranularityDesc || row?.acceptGranularity || '-'
}
