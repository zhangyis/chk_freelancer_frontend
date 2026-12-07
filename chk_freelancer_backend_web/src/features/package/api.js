import request from '@/utils/request'

/**
 * 后台 · 整包审核（PKG1，backend 9902 /api/backend/package）
 * 列表 / 详情 / 审核 / 上下架 / 选项 / 售出统计一律 POST。
 */

/** 整包分页：{ pageNum, pageSize, status, deliverType, keyword } */
export const pagePackage = (data) => request.post('/api/backend/package/page', data)

/** 整包详情：封面/样片/配比/库存/作品/作者/审核记录/售出统计 */
export const packageDetail = (id) => request.post('/api/backend/package/detail', { id })

/** 审核：{ packageId, approved, remark } */
export const auditPackage = (data) => request.post('/api/backend/package/audit', data)

/** 上下架：{ packageId, on } */
export const shelfPackage = (data) => request.post('/api/backend/package/shelf', data)

/** 审核页选项与各状态数量 */
export const packageAuditOptions = () => request.post('/api/backend/package/options')

/** 整包售出统计（汇总 + 销量前 20） */
export const packageSales = () => request.post('/api/backend/package/sales')

/** 列表状态筛选项（与后端 displayStatus 一一对应） */
export const PACKAGE_STATUS_OPTIONS = [
  { value: 'PENDING', label: '待审核' },
  { value: 'ON', label: '在售' },
  { value: 'SOLD_OUT', label: '已售完' },
  { value: 'OFF', label: '已下架' },
  { value: 'REJECTED', label: '已驳回' },
  { value: 'DRAFT', label: '草稿' }
]

export const PACKAGE_STATUS_TAG = {
  DRAFT: 'info',
  PENDING: 'warning',
  ON: 'success',
  SOLD_OUT: 'danger',
  OFF: 'info',
  REJECTED: 'danger'
}
