import request from '@/utils/request'

/**
 * C 端 · 创作者经营看板（OPT7）
 * <p>
 * 只读接口，全部 POST（SOP §3.7）；不传 creatorId——服务端按登录态解析，
 * 天然只能看到自己的数据，前端传了也会被忽略。
 */

/**
 * 看板总览
 * { days } days ∈ 7 / 30 / 90（其它值服务端按 7 天处理）
 * 返回：{ days, startDate, endDate, metrics, trend[], topWorks[], preferences[], emptyHints[], empty, caliber }
 */
export const getDashboardOverview = (params) => request.post('/dashboard/overview', params || {})

/** 作品表现 Top5：{ days } -> [{ workId, title, coverUrl, workType, status, viewCount, likeCount, collectCount, commentCount, interactionCount, score }] */
export const getDashboardWorks = (params) => request.post('/dashboard/works', params || {})
