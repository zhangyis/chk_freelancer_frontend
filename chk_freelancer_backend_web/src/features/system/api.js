import request from '@/utils/request'

/**
 * 后台「运营与系统 → 角色与权限」（ENH2，backend 9902 /api/backend/system/**）
 * 角色与权限点落 sys_admin_role，权限点目录来自后端 AdminPerm 常量。
 */

/* ------------------------------ 角色与权限点 ------------------------------ */

/** 角色列表（含在用账号数） */
export const roleList = () => request.post('/api/backend/system/role/list')

/** 权限点目录（分组） */
export const permCatalog = () => request.post('/api/backend/system/role/perms')

/** 新增/编辑角色：{ id, roleCode, roleName, perms: [], remark, status } */
export const saveRole = (data) => request.post('/api/backend/system/role/save', data)

/** 删除角色：{ id } */
export const deleteRole = (id) => request.post('/api/backend/system/role/delete', { id })

/* -------------------------------- 管理员账号 -------------------------------- */

/** 管理员分页：{ keyword, status, roleCode, pageNum, pageSize } */
export const adminPage = (data) => request.post('/api/backend/system/admin/page', data)

/** 启用中的角色（下拉） */
export const adminRoleOptions = () => request.post('/api/backend/system/admin/role-options')

/** 新增管理员：{ mobile, name, roleCode, password } */
export const adminCreate = (data) => request.post('/api/backend/system/admin/create', data)

/** 调整角色：{ accountId, roleCode } */
export const adminChangeRole = (data) => request.post('/api/backend/system/admin/role', data)

/** 启用/停用：{ accountId, status, reason } */
export const adminChangeStatus = (data) => request.post('/api/backend/system/admin/status', data)

/** 重置密码：{ accountId, password } */
export const adminResetPassword = (data) => request.post('/api/backend/system/admin/password', data)
