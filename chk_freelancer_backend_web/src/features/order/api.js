import request from '@/utils/request'

/**
 * 订单与争议（backend 9902，契约 D1-08 · 四/五，均只读）
 * 列表为 POST + @RequestBody。
 */
export const pageOrder = (data) => request.post('/api/backend/order/page', data)

export const orderDetail = (id) => request.get(`/api/backend/order/${id}`)

export const pageDispute = (data) => request.post('/api/backend/dispute/page', data)

export const disputeDetail = (id) => request.get(`/api/backend/dispute/${id}`)

export const DISPUTE_STAGE_OPTIONS = [
  { value: 'NEGOTIATING', label: '协商中' },
  { value: 'MEDIATING', label: '调解中' },
  { value: 'ARBITRATING', label: '仲裁中' },
  { value: 'CLOSED', label: '已关闭' }
]
