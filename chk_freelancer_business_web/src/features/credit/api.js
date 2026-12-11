import request from '@/utils/request'

/**
 * 企业信用（CR5，B 端 / business 9901）
 * <p>
 * 数据来源：
 * - 企业资料：POST /enterprise（creditScore / 认证状态 / 订单数）
 * - 经营看板：POST /dashboard（已完成订单数）
 * - 收到的创作者评价：POST /review/received/page、POST /review/reply
 * <p>
 * 成长值与信用流水暂无企业端接口（后台 /api/backend/ops/credit/log/page 仅运营可调），
 * 页面按「待接口」呈现，不编造数据。
 */

/** 企业资料（含信用分与认证信息） */
export const getEnterprise = () => request.post('/enterprise')

/** 经营看板（已完成订单数等） */
export const getDashboard = () => request.post('/dashboard')

/** 我收到的创作者评价：{ pageNum, pageSize, keyword, unreplied } */
export const getReceivedReviews = (data) => request.post('/review/received/page', data || {})

/** 回复评价：{ reviewId, reply } */
export const replyReview = (data) => request.post('/review/reply', data)

/* ---------------------------------------------------------------- 字典与派生 */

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
