import request from '@/utils/request'

/** 可接单需求分页：{ pageNum, pageSize, keyword, deliverType, theme, budgetMin } */
export const getDemandPage = (params) => request.post('/demand/page', params || {})

/** 需求详情：id -> 公开字段 + shotPlans[] + baselines[] */
export const getDemandDetail = (id) => request.get(`/demand/${id}`)
