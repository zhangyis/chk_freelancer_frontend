import request from '@/utils/request'

/**
 * 提交报价（后端不信任前端金额，totalAmount / amount 由服务端按 Σ数量×单价 计算）
 * { demandId, items:[{ shotLevel, quantity, unitPrice }], deliveryDays, batchPlan, applyIntro }
 */
export const submitApply = (data) => request.post('/apply', data)

/** 我的投递分页：{ pageNum, pageSize, status } */
export const getApplyPage = (params) => request.post('/apply/page', params || {})

/**
 * 平台参考价（O9）：A/B/C 参考单价（取 cfg_pricing）× 需求镜头配比 = 参考总价，
 * 另含需求方预算区间、建议区间、当前用户历史成交均价、偏差告警阈值；只读接口
 */
export const getRefPrice = (demandId) => request.post('/apply/ref-price', { demandId })
