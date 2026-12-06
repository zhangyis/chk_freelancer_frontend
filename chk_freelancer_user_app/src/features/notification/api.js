import request from '@/utils/request'

/**
 * 站内通知接口（U3）
 * <p>
 * 举报受理 / 成立 / 驳回、违规处罚都会推一条通知；列表只返回当前账号自己的通知。
 */

/** 通知分页：{ pageNum, pageSize, type, onlyUnread } */
export const getNotificationPage = (params) => request.post('/notification/page', params)

/** 未读数：{ unreadCount } */
export const getUnreadCount = () => request.post('/notification/unread-count')

/** 标记已读：{ id } 单条，{ all: true } 全部 */
export const readNotification = (data) => request.post('/notification/read', data)
