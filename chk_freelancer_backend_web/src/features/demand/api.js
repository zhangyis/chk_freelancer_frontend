import request from '@/utils/request'

/**
 * 需求审核（backend 9902 /api/backend/demand，契约 D1-08 · 三）
 * 列表/审核为 POST + @RequestBody；详情为 GET /{id}。
 */
export const pageDemand = (data) => request.post('/api/backend/demand/page', data)

export const demandDetail = (id) => request.get(`/api/backend/demand/${id}`)

export const auditDemand = (id, data) => request.post(`/api/backend/demand/${id}/audit`, data)

export const DEMAND_STATUS_OPTIONS = [
  { value: 'PENDING_AUDIT', label: '待审核' },
  { value: 'RECRUITING', label: '招募中' },
  { value: 'REJECTED', label: '已驳回' },
  { value: 'IN_PROGRESS', label: '进行中' },
  { value: 'COMPLETED', label: '已完成' },
  { value: 'CANCELLED', label: '已取消' }
]

export const DEMAND_STATUS_TAG = {
  PENDING_AUDIT: 'warning',
  RECRUITING: 'primary',
  REJECTED: 'danger',
  IN_PROGRESS: 'primary',
  COMPLETED: 'success',
  CANCELLED: 'info'
}

export const DELIVER_TYPE_LABEL = { A: '整单交付', B: '按单元交付', C: '按镜头交付' }
