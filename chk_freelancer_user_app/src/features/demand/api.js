import request from '@/utils/request'

/**
 * 可接单需求分页：{ pageNum, pageSize, keyword, deliverType, theme, budgetMin, sort }
 * sort：latest（默认）/ budgetDesc / budgetAsc / daysAsc / competitionAsc
 * 返回项含 deadline、remainSeconds、enterpriseVerified、ipAuthorized、deliverSummary、competitorCount
 */
export const getDemandPage = (params) => request.post('/demand/page', params || {})

/** 需求详情：id -> 公开字段 + shotPlans[] + baselines[] */
export const getDemandDetail = (id) => request.get(`/demand/${id}`)

/** 数据字典（题材/画风/平台/擅长标签/问题类型），下拉统一走这里取数，前端不再写死 */
export const getDictList = (type) => request.post('/dict/list', { type })
