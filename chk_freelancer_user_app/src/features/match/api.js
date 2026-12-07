import request from '@/utils/request'

/**
 * 匹配度与定向邀约（OPT1）
 * <p>
 * 匹配度本身挂在需求大厅列表项上（matchScore / matchReasons / suitable），
 * 这里只补齐大厅拿不到的三件事：适合我的概览、我的邀约、邀约响应。
 */

/** 适合我的需求概览：{ suitableCount, totalRecruiting, minScore, matchEnabled, disabledReason } */
export const getSuitableSummary = () => request.post('/match/suitable', {})

/** 我的邀约分页：{ pageNum, pageSize, status } -> { list, total } */
export const getMyInvites = (params) => request.post('/match/invites/page', params || {})

/** 响应邀约：{ inviteId, accept, note } */
export const respondInvite = (data) => request.post('/match/invites/respond', data)
