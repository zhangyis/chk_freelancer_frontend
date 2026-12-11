import request from '@/utils/request'

/**
 * 企业信用（CR5，接口来自 CR4 / backend 9902）
 * <p>
 * 页面：用户管理 → 企业信用。权限点 enterprise.credit.view（只读）/ enterprise.credit.edit（人工调整）。
 * 分数唯一真源是 dem_enterprise.credit_score，等级由分数派生；成长值只增不减。
 */

/** 企业信用列表：{ pageNum, pageSize, keyword, level, status, riskOnly, minScore, maxScore } */
export const pageEnterpriseCredit = (data) => request.post('/api/backend/ops/credit/enterprise/page', data)

/** 企业信用详情：基础信息 + 近 30 天来源统计 + 最近 20 条流水 */
export const enterpriseCreditDetail = (id) => request.get(`/api/backend/ops/credit/enterprise/${id}`)

/** 变动明细分页：{ pageNum, pageSize, enterpriseId, source, keyword, startTime, endTime } */
export const pageCreditLog = (data) => request.post('/api/backend/ops/credit/log/page', data)

/** 规则与字典：初始分 / 等级阈值 / 事件分值 / 来源与等级字典 */
export const getCreditRules = () => request.post('/api/backend/ops/credit/rules')

/**
 * 人工调整：{ enterpriseId, delta, growthDelta, source, serious, reason }
 * 单次 ±50 内、成长值只能加、原因必填；后端 @Idempotent 10 秒防重
 */
export const adjustEnterpriseCredit = (data) => request.post('/api/backend/ops/credit/adjust', data)

/** 创作者评价雇主列表：{ pageNum, pageSize, enterpriseId, minScore, maxScore, unreplied, startTime, endTime } */
export const pageCreditReview = (data) => request.post('/api/backend/ops/credit/review/page', data)

/* ---------------------------------------------------------------- 字典 */

/** 等级配色：A+ 金 / A 绿 / B 蓝 / C 橙 / D 红 */
export const LEVEL_TAG = {
  'A+': 'warning',
  A: 'success',
  B: 'primary',
  C: 'warning',
  D: 'danger'
}

/** 风险标记 */
export const RISK_TAG = {
  HIGH: 'danger',
  WATCH: 'warning',
  NORMAL: 'info'
}

/** 风险标记文案兜底（后端已返回 riskText，缺失时用这里） */
export const RISK_TEXT = {
  HIGH: '高风险',
  WATCH: '需关注',
  NORMAL: '正常'
}

/** 主体状态（与「企业入驻」页保持一致） */
export const ENT_STATUS_OPTIONS = [
  { value: 'PASSED', label: '已入驻' },
  { value: 'PENDING', label: '待审核（历史）' },
  { value: 'DRAFT', label: '草稿（历史）' },
  { value: 'REJECTED', label: '已驳回（历史）' },
  { value: 'FROZEN', label: '已冻结' }
]

export const ENT_STATUS_TAG = {
  DRAFT: 'info',
  PENDING: 'warning',
  PASSED: 'success',
  REJECTED: 'danger',
  FROZEN: 'info'
}

/** 人工调整可选的来源（与后端 EnterpriseCreditSourceEnum 对齐，只允许运营侧可发起的三种） */
export const ADJUST_SOURCE_OPTIONS = [
  { value: 'MANUAL', label: '人工调整' },
  { value: 'DISPUTE', label: '争议判责' },
  { value: 'VIOLATION', label: '违规处罚' }
]

/** 变动色：加分红、扣分绿（国内财务口径，与信誉分管理页一致） */
export const deltaClass = (v) => (Number(v || 0) >= 0 ? 'delta-plus' : 'delta-minus')

/** 变动展示：+5 / -10 / 0 */
export const deltaText = (v) => {
  const n = Number(v || 0)
  if (n === 0) return '0'
  return n > 0 ? `+${n}` : `${n}`
}
