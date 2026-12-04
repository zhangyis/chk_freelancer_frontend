import request from '@/utils/request'

/**
 * 提交报价（后端不信任前端金额，totalAmount / amount 由服务端按 Σ数量×单价 计算）
 * { demandId, items:[{ shotLevel, quantity, unitPrice }], deliveryDays, batchPlan, applyIntro }
 */
export const submitApply = (data) => request.post('/apply', data)

/** 我的投递分页：{ pageNum, pageSize, status } */
export const getApplyPage = (params) => request.post('/apply/page', params || {})
