import request from '@/utils/request'

/**
 * B 端 · 站内通知（O7 订单全生命周期）
 * 需求方侧：交付待验收、创作者确认接单、验收倒计时提醒等
 */
export const getNotificationPage = (params) => request.post('/notification/page', params || {})
export const getUnreadCount = () => request.post('/notification/unread-count')
export const readNotification = (data) => request.post('/notification/read', data)
