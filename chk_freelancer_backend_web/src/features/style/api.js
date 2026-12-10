import request from '@/utils/request'

/**
 * 后台「运营与系统 → 画风词库」（ENH3，backend /api/backend/ops/style/**）
 * 词条本体是字典表 cfg_style（C 端发布/订阅读同一份），写操作后服务端立即刷新字典缓存。
 */

/** 列表：{ keyword, enabled }，含停用项 + 需求/作品引用数 */
export const pageStyleWords = (data) => request.post('/api/backend/ops/style/page', data)

/** 新增/编辑：{ id?, name, sort, enabled } */
export const saveStyleWord = (data) => request.post('/api/backend/ops/style/save', data)

/** 启停：{ id, enabled, force? }，有引用时停用需 force=true */
export const toggleStyleWord = (data) => request.post('/api/backend/ops/style/toggle', data)

/** 批量排序：{ items: [{ id, sort }] } */
export const sortStyleWords = (data) => request.post('/api/backend/ops/style/sort', data)

/** 删除：{ id }，有引用会被拒绝（请改用停用） */
export const deleteStyleWord = (data) => request.post('/api/backend/ops/style/delete', data)

/** 启用中的画风下拉 */
export const styleWordOptions = () => request.post('/api/backend/ops/style/options')
