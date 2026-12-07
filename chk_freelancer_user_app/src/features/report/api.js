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

/** 我的举报详情：{ id } → 状态 / 处理结果 / 时间线（OPT5） */
export const getReportDetail = (data) => request.post('/report/detail', data)

/** 举报状态筛选与服务端 status 码一致 */
export const REPORT_STATUS_TAG = {
  PENDING: '待处理',
  PROCESSING: '处理中',
  APPROVED: '已处置',
  REJECTED: '已驳回'
}

/* -------------------- 申诉（U6） -------------------- */

/** 申诉页选项：{ appealDays, reasonMaxChars, reviewSlaHours } */
export const getAppealOptions = () => request.post('/report/appeal/options')

/** 我受到的处置（申诉入口）：{ pageNum, pageSize, status } */
export const getMyPunishments = (params) => request.post('/report/appeal/punishments', params)

/** 提交申诉：{ reportId, reason } */
export const submitAppeal = (data) => request.post('/report/appeal/submit', data)

/** 我的申诉记录：{ pageNum, pageSize, status } */
export const getMyAppealPage = (params) => request.post('/report/appeal/page', params)

export const APPEAL_STATUS_TAG = {
  PENDING: '待复核',
  REVOKED: '处罚已撤销',
  UPHELD: '维持原判'
}
