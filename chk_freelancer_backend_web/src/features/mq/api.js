import request from '@/utils/request'

/**
 * 后台「系统 → MQ 配置 / 消息记录」（backend 9902，/api/backend/mq/**）
 * 队列/交换机/绑定全部落 mq_config（服务启动按 service_name 查表声明），
 * 消息收发记录落 mq_message（发要记录、消费要更新）。全部 POST（SOP §3.7）。
 */
export const getMqMeta = () => request.post('/api/backend/mq/meta')

export const configList = (data) => request.post('/api/backend/mq/config/list', data)
export const createConfig = (data) => request.post('/api/backend/mq/config/create', data)
export const updateConfig = (data) => request.post('/api/backend/mq/config/update', data)
export const toggleConfig = (data) => request.post('/api/backend/mq/config/toggle', data)
export const deleteConfig = (data) => request.post('/api/backend/mq/config/delete', data)
export const declareTopology = () => request.post('/api/backend/mq/config/declare')

export const messagePage = (data) => request.post('/api/backend/mq/message/page', data)
export const messageStats = () => request.post('/api/backend/mq/message/stats')
export const resendMessage = (data) => request.post('/api/backend/mq/message/resend', data)
