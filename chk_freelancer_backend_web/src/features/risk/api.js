import request from '@/utils/request'

/**
 * 刷分检测（backend 9902 /api/backend/risk，U5）
 * 列表/扫描/处置/忽略/选项为 POST + @RequestBody；事件详情为路径式 GET。
 */

/** 事件分页：{ pageNum, pageSize, riskType, status, userId, workId, startTime, endTime } */
export const pageRisk = (data) => request.post('/api/backend/risk/page', data)

/** 事件详情：证据明细 + 账号信誉分 + 作品权重/计数快照 */
export const riskDetail = (id) => request.get(`/api/backend/risk/${id}`)

/** 每日扫描（也可手动补跑）：{ dryRun }，dryRun=true 只出清单不写库、不降权 */
export const scanRisk = (data) => request.post('/api/backend/risk/scan', data)

/** 确认处置：{ eventId, clearInteractions, downweight, offlineWork, deductScore, note } */
export const confirmRisk = (data) => request.post('/api/backend/risk/confirm', data)

/** 忽略：{ eventId, note } */
export const ignoreRisk = (data) => request.post('/api/backend/risk/ignore', data)

/** 选项：类型/信号/状态字典 + 全部阈值（来自 cfg_work_rule.risk.*）+ 各状态计数 */
export const riskOptions = () => request.post('/api/backend/risk/options')

/** 状态标签色：待审橙、已确认红、已忽略灰 */
export const RISK_STATUS_TAG = { PENDING: 'warning', CONFIRMED: 'danger', IGNORED: 'info' }

/** 风险分等级色：>=80 高危、>=60 中危、其余低危 */
export const riskScoreTag = (score) => {
  const value = Number(score || 0)
  if (value >= 80) return 'danger'
  if (value >= 60) return 'warning'
  return 'info'
}
