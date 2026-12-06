import request from '@/utils/request'

/**
 * 举报审核（backend 9902 /api/backend/report，U3）
 * 列表/选项/处理为 POST + @RequestBody；详情为 GET /{id}。
 */

/** 举报工单分页：{ pageNum, pageSize, status, targetType, reportType, keyword } */
export const pageReport = (data) => request.post('/api/backend/report/page', data)

/** 工单详情：含作品摘要、评论正文、作者信誉分 */
export const reportDetail = (id) => request.get(`/api/backend/report/${id}`)

/** 审核页选项：举报分类、处置动作、SLA、待审/超时数量 */
export const reportOptions = () => request.post('/api/backend/report/options')

/** 处理举报：{ reportId, approved, handleAction, note } */
export const handleReport = (data) => request.post('/api/backend/report/handle', data)

export const REPORT_STATUS_OPTIONS = [
  { value: 'PENDING', label: '待审核' },
  { value: 'PROCESSING', label: '处理中' },
  { value: 'APPROVED', label: '举报成立' },
  { value: 'REJECTED', label: '举报驳回' }
]

export const REPORT_STATUS_TAG = {
  PENDING: 'warning',
  PROCESSING: 'primary',
  APPROVED: 'success',
  REJECTED: 'info'
}

export const TARGET_TYPE_OPTIONS = [
  { value: 'WORK', label: '作品' },
  { value: 'COMMENT', label: '评论' },
  { value: 'USER', label: '用户' }
]

/* -------------------- 申诉复核（U6） -------------------- */

/** 申诉单分页：{ pageNum, pageSize, status, targetType, keyword } */
export const pageAppeal = (data) => request.post('/api/backend/report/appeal/page', data)

/** 申诉详情：含原工单、作品摘要、评论正文、被处置方与本工单扣分流水 */
export const appealDetail = (id) => request.get(`/api/backend/report/appeal/${id}`)

/** 复核页选项：开放天数、复核时限、待复核/超时数量 */
export const appealOptions = () => request.post('/api/backend/report/appeal/options')

/** 复核申诉：{ appealId, approved, note } */
export const handleAppeal = (data) => request.post('/api/backend/report/appeal/handle', data)

export const APPEAL_STATUS_OPTIONS = [
  { value: 'PENDING', label: '待复核' },
  { value: 'REVOKED', label: '申诉成立' },
  { value: 'UPHELD', label: '维持原判' }
]

export const APPEAL_STATUS_TAG = {
  PENDING: 'warning',
  REVOKED: 'success',
  UPHELD: 'info'
}
