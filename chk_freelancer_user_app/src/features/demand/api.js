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

/**
 * 大厅筛选选项（O6）：交付类型来自发布需求同一份枚举，返回 { deliverTypes: [{ code, name, note }] }
 * 前端 value 用 code、label 用 name，说明用 note —— 不在页面写死中文数组
 */
export const getDemandOptions = () => request.post('/demand/options', {})
