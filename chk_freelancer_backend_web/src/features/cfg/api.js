import request from '@/utils/request'

/**
 * 后台「系统配置 / 数据字典」（backend 9902，/api/backend/cfg/**）
 * 全部 POST（SOP §3.7），改完服务端立即刷新配置/字典缓存。
 */
export const getCfgMeta = () => request.post('/api/backend/cfg/meta')

export const configList = (data) => request.post('/api/backend/cfg/config/list', data)
export const createConfig = (data) => request.post('/api/backend/cfg/config/create', data)
export const updateConfig = (data) => request.post('/api/backend/cfg/config/update', data)
export const deleteConfig = (data) => request.post('/api/backend/cfg/config/delete', data)

export const dictList = (data) => request.post('/api/backend/cfg/dict/list', data)
export const dictOptions = (type) => request.post('/api/backend/cfg/dict/options', { type })
export const createDict = (data) => request.post('/api/backend/cfg/dict/create', data)
export const updateDict = (data) => request.post('/api/backend/cfg/dict/update', data)
export const deleteDict = (data) => request.post('/api/backend/cfg/dict/delete', data)

/** O7：通知模板与开关（文案落库 cfg_notify_template，保存后服务端缓存立即刷新） */
export const notifyTemplateList = () => request.post('/api/backend/cfg/notify/list')
export const notifyTemplateUpdate = (data) => request.post('/api/backend/cfg/notify/update', data)
