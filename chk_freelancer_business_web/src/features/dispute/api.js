import request from '@/utils/request'

export const getDisputePage = (params) => request.post('/dispute/page', params || {})
export const getDisputeDetail = (id) => request.get(`/dispute/${id}`)
export const createDispute = (data) => request.post('/dispute', data)

/** AGREE 协商一致 / ESCALATE 申请平台介入 / EVIDENCE 补证据 / CLOSE 撤销 */
export const disputeAction = (data) => request.post('/dispute/action', data)
