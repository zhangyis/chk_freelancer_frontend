import request from '@/utils/request'

/**
 * 作品审核（backend 9902 /api/backend/work，U3b）
 * 列表/审核/选项为 POST + @RequestBody；详情为 GET /{id}。
 */

/** 作品分页：{ pageNum, pageSize, status, workType, keyword } */
export const pageWork = (data) => request.post('/api/backend/work/page', data)

/** 作品详情：图片/视频地址、剧本文案正文、作者信息、审核记录 */
export const workDetail = (id) => request.get(`/api/backend/work/${id}`)

/** 审核页选项：状态/类型筛选项 + 待审/已通过/已驳回数量 */
export const workAuditOptions = () => request.post('/api/backend/work/options')

/** 审核作品：{ workId, approved, remark } */
export const auditWork = (data) => request.post('/api/backend/work/audit', data)

/**
 * 素材地址补全：作品素材由 C 端 9903 提供（/api/user/open/work-file/...），
 * 开发期由 vite 代理 /api/user → 9903，生产由网关按前缀同源转发，这里保持相对路径即可。
 */
export const mediaUrl = (url) => url || ''

export const WORK_STATUS_OPTIONS = [
  { value: 'PENDING', label: '待审核' },
  { value: 'PASSED', label: '已通过' },
  { value: 'REJECTED', label: '已驳回' },
  { value: 'OFF', label: '已下架' }
]

export const WORK_STATUS_TAG = {
  DRAFT: 'info',
  PENDING: 'warning',
  PASSED: 'success',
  REJECTED: 'danger',
  OFF: 'info'
}
