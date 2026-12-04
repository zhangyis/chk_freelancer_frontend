import request from '@/utils/request'

/** 发布页下拉选项 */
export const getOptions = () => request.post('/demand/options')

/** 实时试算：镜头配比 -> 总价 / 最短工期 / 单元数 */
export const estimate = (data) => request.post('/demand/estimate', data)

/** 保存需求，draft=true 存草稿 */
export const saveDemand = (data) => request.post('/demand', data)

export const getDemandPage = (params) => request.post('/demand/page', params || {})

export const getDemandDetail = (id) => request.get(`/demand/${id}`)

export const closeDemand = (id) => request.post(`/demand/${id}/close`)

export const copyDemand = (id) => request.post(`/demand/${id}/copy`)

export const deleteDemand = (id) => request.delete(`/demand/${id}`)

/**
 * 未处理申请总数（B22 角标）：复用 /apply/stat，不传 demandId 即按当前企业全量统计
 * 返回 { pending, passed, rejected, assigned, total }
 */
export const getApplyStat = () => request.post('/apply/stat')
