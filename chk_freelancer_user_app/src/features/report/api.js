import request from '@/utils/request'

/**
 * 举报 / 投诉接口（U3）
 * <p>
 * 举报对象支持作品（WORK）/ 评论（COMMENT）/ 用户（USER）；
 * 举报分类、字数上限、重复窗口、每日上限、SLA 全部由服务端下发，前端不写死。
 */

/** 举报入口选项：{ reportTypes, reasonMaxChars, duplicateHours, dailyLimit, slaHours } */
export const getReportOptions = () => request.post('/report/options')

/** 提交举报：{ targetType, targetId, reportType, reason, evidenceUrls } */
export const submitReport = (data) => request.post('/report/submit', data)

/** 我提交的举报分页：{ pageNum, pageSize, status } */
export const getMyReportPage = (params) => request.post('/report/page', params)
