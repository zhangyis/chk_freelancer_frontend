import request from '@/utils/request'

/**
 * C 端 · 订阅条件（OPT8）
 * 新需求 / 新整包发布时按条件命中并推站内通知；接口全部 POST（SOP §3.7），
 * 账号一律由登录态解析，这里不传 userId。
 */

/** 我的订阅分页：{ pageNum, pageSize, status } status = ALL / ON / OFF */
export const getSubscriptionPage = (params) => request.post('/subscription/page', params)

/** 订阅页选项：题材/画风字典、条数上限、已建与开启条数、空态引导 */
export const getSubscriptionOptions = () => request.post('/subscription/options')

/** 保存（新建 id 为空 / 编辑 id 必填） */
export const saveSubscription = (data) => request.post('/subscription/save', data)

/** 开关：{ id, enabled }；不传 enabled 表示取反 */
export const toggleSubscription = (data) => request.post('/subscription/toggle', data)

/** 删除：{ id } */
export const deleteSubscription = (id) => request.post('/subscription/delete', { id })
