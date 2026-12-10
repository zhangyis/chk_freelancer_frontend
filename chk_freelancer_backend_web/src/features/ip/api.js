import request from '@/utils/request'

/**
 * 后台「审核 → IP 授权核验」（ENH3，backend /api/backend/ip/**）
 * 数据源是改编类需求（dem_demand.ip_authorized / ip_license_url）；
 * 每次核验写一条流水，列表展示每单最新一条。
 */

/** 分页：{ keyword, status: NONE|PASSED|REJECTED|'', pageNum, pageSize } */
export const pageIpVerify = (data) => request.post('/api/backend/ip/page', data)

/** 详情（需求档案 + 凭证 + 核验历史） */
export const ipVerifyDetail = (demandId) => request.get(`/api/backend/ip/${demandId}`)

/** 核验：{ demandId, result: 'PASS' | 'REJECT', remark }（驳回必填原因） */
export const verifyIp = (data) => request.post('/api/backend/ip/verify', data)

/** 代登凭证：{ demandId, licenseUrl }（企业线下补传时由运营登记） */
export const saveIpLicense = (data) => request.post('/api/backend/ip/license', data)

/** 筛选项 + 计数 */
export const ipVerifyOptions = () => request.post('/api/backend/ip/options')

/** 状态文案 */
export const VERIFY_STATUS_TEXT = { NONE: '未核验', PASSED: '已通过', REJECTED: '已驳回' }

/** 常用驳回原因（可自由填写） */
export const REJECT_PRESETS = [
  '授权文件与需求剧名/角色不一致',
  '授权书已过期或授权范围不覆盖改编',
  '凭证图片模糊、缺骑缝章或签署方',
  '仅有口头授权，无书面证明',
  '授权方与被授权方主体不符'
]
