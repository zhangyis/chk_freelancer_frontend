import request from '@/utils/request'

/**
 * 企业入驻（CR3）
 * 后台「审核中心 → 企业入驻」：运营线下核验资质后直接录入企业 + 初始化超管账号，
 * 系统内不再有「企业提交 → 平台审核」流程。
 * 接口（backend 9902）：POST /api/backend/ops/enterprise/page、/create
 * 权限点：enterprise.entry.view / enterprise.entry.create
 */
export const pageEnterprise = (data) => request.post('/api/backend/ops/enterprise/page', data)

/**
 * 新增企业并初始化超管账号（同一事务）
 * 入参：{ entName, entType, shortName, creditCode, contactName, contactMobile, adminName, adminMobile, password }
 * 返回：{ enterpriseId, accountId, entName, adminMobile, initPassword } —— 初始密码仅本次返回
 */
export const createEnterprise = (data) => request.post('/api/backend/ops/enterprise/create', data)

/** 企业详情（沿用原主体详情接口，只读） */
export const enterpriseDetail = (id) => request.get(`/api/backend/enterprise/${id}`)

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

export const ENT_TYPE_OPTIONS = [
  { value: 'COMPANY', label: '企业' },
  { value: 'PERSONAL', label: '个人' }
]
