import request from '@/utils/request'

/**
 * 操作日志（OPT6）
 * 数据源：log_enterprise_audit（主体审核 + 成员变更 + 角色/权限点变更共用一张表）
 * 列表为 POST + @RequestBody，分页参数放 body。
 */
export const pageAuditLogs = (data) => request.post('/api/backend/enterprise/audit-logs/query', data)

/** 动作字典：与后端 EnterpriseAuditActionEnum 一致（value 用于筛选，label 仅兜底展示） */
export const AUDIT_ACTIONS = [
  { value: 'MEMBER_INVITE', label: '邀请成员' },
  { value: 'MEMBER_ACTIVATE', label: '成员激活' },
  { value: 'MEMBER_ROLE', label: '修改成员角色' },
  { value: 'MEMBER_ENABLE', label: '启用成员' },
  { value: 'MEMBER_DISABLE', label: '停用成员' },
  { value: 'MEMBER_REMOVE', label: '移除成员' },
  { value: 'ROLE_CREATE', label: '新建角色' },
  { value: 'ROLE_UPDATE', label: '修改角色权限' },
  { value: 'ROLE_DELETE', label: '删除角色' },
  { value: 'ROLE_COPY', label: '复制角色' },
  { value: 'SUBMIT', label: '提交主体审核' },
  { value: 'PASS', label: '主体审核通过' },
  { value: 'REJECT', label: '主体审核驳回' },
  { value: 'UPDATE', label: '企业资料变更' },
  { value: 'VIEW', label: '读取敏感资料' }
]

export const TARGET_TYPES = [
  { value: 'ENTERPRISE', label: '企业主体' },
  { value: 'MEMBER', label: '成员' },
  { value: 'ROLE', label: '角色' }
]
