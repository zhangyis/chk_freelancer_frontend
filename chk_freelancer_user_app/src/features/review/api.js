import request from '@/utils/request'

/**
 * 创作者评价雇主（CR5，接口来自 CR4 / user 9903）
 * <p>
 * 一单一评：五维（需求清晰 / 验收公正 / 沟通 / 付款及时 / 配合度，1-5 星）+ 标签 + 文本。
 * 评价写 ord_review（from_type=CREATOR → to_type=ENTERPRISE），提交后触发企业信用算分。
 */

/** 评价页信息：订单摘要 + 企业名称/信用分/等级 + 是否已评（已评回显） */
export const getReviewPanel = (orderId) => request.get(`/review/panel/${orderId}`)

/**
 * 提交评价
 * { orderId, clarity, justice, comm, payment, cooperation, content, tags: string[] }
 */
export const submitReview = (data) => request.post('/review/submit', data)

/** 我提交过的评价（含企业回复） */
export const getMyReviews = (params) => request.post('/review/page', params || {})

/** 五维定义：字段名与后端 SubmitParam 一一对应 */
export const DIMENSIONS = [
  { key: 'clarity', label: '需求清晰', hint: '需求描述是否清楚、参考素材是否够用' },
  { key: 'justice', label: '验收公正', hint: '验收标准是否一致、驳回理由是否讲得清' },
  { key: 'comm', label: '沟通', hint: '响应是否及时、沟通是否顺畅' },
  { key: 'payment', label: '付款及时', hint: '结算是否按约定时间到账' },
  { key: 'cooperation', label: '配合度', hint: '改需求、加急、返工时是否配合' }
]

/** 标签预设（可多选，最多 6 个） */
export const TAG_PRESETS = [
  '需求清晰',
  '沟通顺畅',
  '验收公正',
  '付款及时',
  '配合度高',
  '要求合理',
  '素材齐全',
  '专业靠谱'
]

/** 等级配色（与后台企业信用页同口径） */
export const LEVEL_STYLE = {
  'A+': { color: '#b8860b', bg: '#fff8e1', border: '#f0d089', text: 'A+ 优秀' },
  A: { color: '#0e9f5b', bg: '#e9f8f0', border: '#b7e6cd', text: 'A 良好' },
  B: { color: '#2b7cff', bg: '#eef4ff', border: '#bcd4ff', text: 'B 正常' },
  C: { color: '#c47a00', bg: '#fff7e6', border: '#ffd591', text: 'C 关注' },
  D: { color: '#d4380d', bg: '#fff1f0', border: '#ffb3a7', text: 'D 风险' }
}

/** 低信用提示文案（C / D 级接单前提醒） */
export const LOW_LEVEL_TIP = {
  C: '该雇主信用等级为 C，存在结算逾期或评价偏低记录，接单前请确认验收标准与付款节点。',
  D: '该雇主信用等级为 D，历史存在较严重违约或处罚记录，建议谨慎接单并保留沟通证据。'
}

export const levelStyle = (level) => LEVEL_STYLE[level] || { color: '#646566', bg: '#f7f8fa', border: '#e5e6eb', text: level || '—' }

export const isLowLevel = (level) => level === 'C' || level === 'D'
