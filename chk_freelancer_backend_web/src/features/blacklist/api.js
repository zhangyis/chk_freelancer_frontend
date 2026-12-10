import request from '@/utils/request'

/**
 * 后台「用户 → 黑名单」（ENH2，backend 9902 /api/backend/blacklist/**）
 * 加入/移除会同步对象状态：账号停用 + 档案封禁 / 企业冻结；移除按拉黑前状态恢复。
 */

/** 分页：{ objectType, keyword, status, pageNum, pageSize }，查询前服务端自动解除已到期记录 */
export const pageBlacklist = (data) => request.post('/api/backend/blacklist/page', data)

/** 详情（含同对象历史） */
export const blacklistDetail = (id) => request.get(`/api/backend/blacklist/${id}`)

/** 加入黑名单：{ objectType: 'ACCOUNT' | 'ENTERPRISE', objectId, reason, days(0=永久) } */
export const addBlacklist = (data) => request.post('/api/backend/blacklist/add', data)

/** 移除：{ id, reason } */
export const removeBlacklist = (data) => request.post('/api/backend/blacklist/remove', data)

/** 筛选项 + 生效/已解除计数 */
export const blacklistOptions = () => request.post('/api/backend/blacklist/options')

/** 对象类型文案 */
export const OBJECT_TYPE_TEXT = { ACCOUNT: '接单方账号', ENTERPRISE: '需求方企业' }

/** 常用拉黑原因（可自由填写，这里只是省事的预设） */
export const REASON_PRESETS = [
  '盗用他人作品/素材',
  '恶意刷单或虚假交付',
  '多次恶意拖欠验收',
  '发布违规内容',
  '线下交易绕过平台',
  '其他（在原因中说明）'
]
