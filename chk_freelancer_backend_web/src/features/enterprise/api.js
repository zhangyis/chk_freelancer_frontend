import request from '@/utils/request'

/**
 * 主体审核（backend 9902 /api/backend/enterprise，契约 D1-08 · 二）
 * 列表/审核为 POST + @RequestBody；详情为 GET /{id}。
 */
export const pageEnterprise = (data) => request.post('/api/backend/enterprise/page', data)

export const enterpriseDetail = (id) => request.get(`/api/backend/enterprise/${id}`)

export const auditEnterprise = (id, data) => request.post(`/api/backend/enterprise/${id}/audit`, data)

export const ENT_STATUS_OPTIONS = [
  { value: 'DRAFT', label: '草稿' },
  { value: 'PENDING', label: '待审核' },
  { value: 'PASSED', label: '已通过' },
  { value: 'REJECTED', label: '已驳回' },
  { value: 'FROZEN', label: '已冻结' }
]

export const ENT_STATUS_TAG = {
  DRAFT: 'info',
  PENDING: 'warning',
  PASSED: 'success',
  REJECTED: 'danger',
  FROZEN: 'info'
}
