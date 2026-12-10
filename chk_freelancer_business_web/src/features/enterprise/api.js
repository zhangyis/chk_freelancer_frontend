import request from '@/utils/request'

export const getEnterprise = () => request.post('/enterprise')
export const updateEnterprise = (data) => request.put('/enterprise', data)
export const submitVerify = () => request.post('/enterprise/verify')
export const getVerifyLogs = () => request.post('/enterprise/verify-logs')

/* ---------------- 成员管理（OPT6） ---------------- */
export const queryMembers = (data) => request.post('/enterprise/members/query', data || {})
export const getMemberDetail = (id) => request.get(`/enterprise/members/${id}`)
export const inviteMember = (data) => request.post('/enterprise/members', data)
export const updateMemberRole = (id, data) => request.put(`/enterprise/members/${id}`, data)
export const updateMemberStatus = (id, status) => request.post(`/enterprise/members/${id}/status`, { status })
export const removeMember = (id) => request.delete(`/enterprise/members/${id}`)
/** 操作记录：分页 + operatorName / action / targetType / startTime / endTime 筛选 */
export const getAuditLogs = (data) => request.post('/enterprise/audit-logs', data || {})

/* ---------------- 角色与权限（OPT6） ---------------- */
export const queryRoles = () => request.post('/enterprise/roles/query')
export const saveRole = (data) => request.post('/enterprise/roles/save', data)
export const deleteRole = (id) => request.post('/enterprise/roles/delete', { id })
export const copyRole = (data) => request.post('/enterprise/roles/copy', data)
export const getPermTree = () => request.post('/enterprise/roles/perm-tree')
export const getRoleOptions = () => request.post('/enterprise/roles/options')

/** 成员状态字典：1=正常 2=停用 0=已移除 */
export const MEMBER_STATUS = {
  1: { label: '正常', tag: 'success' },
  2: { label: '已停用', tag: 'warning' },
  0: { label: '已移除', tag: 'info' }
}
