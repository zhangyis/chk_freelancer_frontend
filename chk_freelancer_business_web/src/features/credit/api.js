import request from '@/utils/request'

/**
 * 企业信用（CR5 / CR6，B 端 / business 9901）
 * <p>
 * 数据来源：
 * - 我的信用（CR6）：POST /enterprise/credit/my（分数/等级/成长值/认证清单/近 30 天涨跌）
 * - 涨跌明细（CR6）：POST /enterprise/credit/log/page（仅本企业流水）
 * - 企业资料：POST /enterprise（认证信息、对公账户脱敏值）
 * - 经营看板：POST /dashboard（已完成订单数）
 * - 收到的创作者评价：POST /review/received/page、POST /review/reply
 * <p>
 * 信用科技口径全部由服务端下发（dem_enterprise + dem_enterprise_credit_log），前端不写死分数与成长值。
 */

/** 我的信用概览（CR6）：按项目规范收敛为 POST，路径不变 */
export const getMyCredit = () => request.post('/enterprise/credit/my')

/** 我的信用涨跌明细（CR6）：{ pageNum, pageSize, source, keyword, startTime, endTime } */
export const getCreditLogs = (data) => request.post('/enterprise/credit/log/page', data || {})

/** 企业资料（含信用分与认证信息） */
export const getEnterprise = () => request.post('/enterprise')

/** 经营看板（已完成订单数等） */
export const getDashboard = () => request.post('/dashboard')

/** 我收到的创作者评价：{ pageNum, pageSize, keyword, unreplied } */
export const getReceivedReviews = (data) => request.post('/review/received/page', data || {})

/** 回复评价：{ reviewId, reply } */
export const replyReview = (data) => request.post('/review/reply', data)

/* ---------------------------------------------------------------- 字典与派生 */

/** 信用变动来源（与后端 EnterpriseCreditSourceEnum 同code） */
export const CREDIT_SOURCES = [
  { code: 'ORDER_COMPLETE', text: '订单完成验收' },
  { code: 'REVIEW_GOOD', text: '创作者好评' },
  { code: 'REVIEW_BAD', text: '创作者差评' },
  { code: 'SETTLE_OVERDUE', text: '结算逾期' },
  { code: 'DISPUTE', text: '争议企业责任' },
  { code: 'VIOLATION', text: '违规处罚' },
  { code: 'AUTH', text: '资质认证' },
  { code: 'BLACKLIST', text: '黑名单' },
  { code: 'MANUAL', text: '人工调整' }
]

/** 等级阈值（与后端 EnterpriseCreditRules 默认值一致，用于企业端展示与建议） */
export const LEVEL_THRESHOLDS = [
  { level: 'A+', min: 95, text: '优秀', color: '#b8860b', tip: '优先推荐，结算与验收记录优秀' },
  { level: 'A', min: 85, text: '良好', color: '#0e9f5b', tip: '信用良好，可放心合作' },
  { level: 'B', min: 70, text: '正常', color: '#2b7cff', tip: '信用正常，注意按约验收结算' },
  { level: 'C', min: 50, text: '关注', color: '#e6a23c', tip: '存在扣分记录，接单方会更谨慎' },
  { level: 'D', min: 0, text: '高风险', color: '#f56c6c', tip: '信用风险高，可能影响招募接单' }
]

/** 等级由分数派生（后端同口径，前端只做展示） */
export function levelOf(score) {
  const s = Number(score) || 0
  const hit = LEVEL_THRESHOLDS.find((t) => s >= t.min)
  return hit || LEVEL_THRESHOLDS[LEVEL_THRESHOLDS.length - 1]
}

/** 评分色：加分红、扣分绿（国内口径） */
export const deltaClass = (v) => (Number(v || 0) >= 0 ? 'delta-plus' : 'delta-minus')

export const deltaText = (v) => {
  const n = Number(v || 0)
  return n > 0 ? `+${n}` : `${n}`
}

/** 认证项清单：三项齐全即「资质认证齐全」 */
export function certItems(ent) {
  const e = ent || {}
  return [
    { key: 'creditCode', label: '统一社会信用代码', done: !!e.creditCode },
    { key: 'legalPerson', label: '法定代表人', done: !!e.legalPerson },
    { key: 'bankAccount', label: '对公账户', done: !!e.bankAccountMasked }
  ]
}
