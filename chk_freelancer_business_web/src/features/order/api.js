import request from '@/utils/request'

export const getOrderPage = (params) => request.post('/order/page', params || {})
export const getOrderStat = () => request.post('/order/stat')
export const getOrderDetail = (id) => request.get(`/order/${id}`)
export const cancelOrder = (id) => request.post(`/order/${id}/cancel`)

/** 提前结束：按已交付单元结算，剩余退回 */
export const finishOrder = (data) => request.post('/order/finish', data)

/** 终止订单并退回需求池 */
export const terminateOrder = (data) => request.post('/order/terminate', data)
