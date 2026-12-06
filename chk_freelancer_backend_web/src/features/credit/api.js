import request from '@/utils/request'

/**
 * 信誉分管理（backend 9902 /api/backend/credit，U4）
 * 列表/调整/回滚/批跑/选项为 POST + @RequestBody；作者概览为路径式详情 GET。
 */

/** 流水分页：{ pageNum, pageSize, creatorId, source, startTime, endTime, keyword } */
export const pageCredit = (data) => request.post('/api/backend/credit/page', data)

/** 作者信誉概览：分数 / 等级 / 接单资格 / 本月加减分 / 最近流水 */
export const creditCreator = (id) => request.get(`/api/backend/credit/creator/${id}`)

/** 手动调整：{ creatorId, delta, remark }，delta 正加负扣 */
export const adjustCredit = (data) => request.post('/api/backend/credit/adjust', data)

/** 申诉回滚：{ creatorId, refId, remark }，按原扣分流水逐笔回滚且只回滚一次 */
export const revokeCredit = (data) => request.post('/api/backend/credit/revoke', data)

/** 恶意举报扣分：{ reportId, remark } */
export const penalizeReport = (data) => request.post('/api/backend/credit/reject-penalty', data)

/** 优质作品加分批跑：{ dryRun } */
export const runGoodWork = (data) => request.post('/api/backend/credit/good-work/run', data)

/** 等级同步：{ dryRun } */
export const runLevelSync = (data) => request.post('/api/backend/credit/level/sync', data)

/** 信誉恢复批跑（O11）：{ dryRun } —— 连续 N 天无有效违规 +N 分，每月封顶，同日重跑幂等 */
export const runCreditRecover = (data) => request.post('/api/backend/credit/recover/run', data)

/** 规则与选项：来源/等级字典、上下限、接单阈值、加减分封顶 */
export const creditOptions = () => request.post('/api/backend/credit/options')

/** 流水变动色：加分红、扣分绿（国内财务口径） */
export const DELTA_CLASS = (v) => (Number(v || 0) >= 0 ? 'delta-plus' : 'delta-minus')
