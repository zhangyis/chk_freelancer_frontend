import request from '@/utils/request'

/** 我的订单分页：{ pageNum, pageSize, status } */
export const getOrderPage = (params) => request.post('/order/page', params || {})

/** 订单详情：含交付单元、镜头清单与流转记录 */
export const getOrderDetail = (id) => request.get(`/order/${id}`)

/** C 端待办数：待确认 / 进行中 / 待交付单元 */
export const getOrderTodo = () => request.post('/order/todo')

/** 确认接单：待创作者确认 → 创作中 */
export const confirmOrder = (id) => request.post(`/order/${id}/confirm`)

/**
 * 按交付单元提交镜头（含返工重交，只重做被标记镜头）
 * { unitId, shots: [{ shotId, previewUrl, originUrl, videoUrl, duration }] }
 */
export const deliverOrder = (id, data) => request.post(`/order/${id}/deliver`, data)
