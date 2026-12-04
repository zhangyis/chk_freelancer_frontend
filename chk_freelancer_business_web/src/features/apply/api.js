import request from '@/utils/request'

export const getApplyPage = (params) => request.post('/apply/page', params || {})
export const getApplyStat = (demandId) => request.post('/apply/stat', null, { params: { demandId } })
export const getApplyDetail = (id) => request.get(`/apply/${id}`)

/** 资格审核：pass=false 时 rejectType 必填 */
export const auditApply = (data) => request.post('/apply/audit', data)

/** 给单：生成订单 + 托管资金 */
export const assignApply = (data) => request.post('/apply/assign', data)
