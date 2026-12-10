import request from '@/utils/request'

/**
 * 后台「用户 → 用户管理」（ENH2，backend 9902 /api/backend/user/**）
 * 列表/选项/状态变更走 POST + @RequestBody；详情按 side 走路径式 GET。
 */

/** 分页：{ side: 'C' | 'B', keyword, status, pageNum, pageSize } */
export const pageUser = (data) => request.post('/api/backend/user/page', data)

/** 详情：side=C 传账号 ID；side=B 传企业 ID */
export const userDetail = (side, id) => request.get(`/api/backend/user/${side}/${id}`)

/** 禁用/解禁：C 端 1 正常 / 0 停用；B 端 0 冻结 / 1 解禁回已通过 */
export const changeUserStatus = (data) => request.post('/api/backend/user/status', data)

/** 筛选项：用户类型、C 端状态、B 端主体状态、等级、实名状态 */
export const userOptions = () => request.post('/api/backend/user/options')

/** 按手机号/名称定位（黑名单加入选对象），POST 化与其它查询接口一致 */
export const lookupUser = (keyword) => request.post('/api/backend/user/lookup', { keyword })

/** C 端状态标签：正常绿、停用灰 */
export const accountStatusTag = (code) => (String(code) === '1' ? 'success' : 'info')

/** B 端主体状态标签：已通过绿、冻结红、待审橙、驳回灰、草稿灰 */
export const ENT_STATUS_TAG = {
  PASSED: 'success',
  FROZEN: 'danger',
  PENDING: 'warning',
  REJECTED: 'info',
  DRAFT: 'info'
}
