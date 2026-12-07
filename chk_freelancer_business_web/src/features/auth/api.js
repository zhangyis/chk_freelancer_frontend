import request from '@/utils/request'

export const login = (data) => request.post('/auth/login', data)
export const logout = () => request.post('/auth/logout')
export const getCurrent = () => request.get('/auth/current')
export const changePassword = (data) => request.post('/auth/password', data)
export const getRoles = () => request.post('/auth/roles')

/* ---------------- AUTH1：手机号验证码登录 ---------------- */

/** 发送短信验证码：{ mobile } -> void（60s 冷却 / 每号每日上限，阈值由服务端配置） */
export const sendSmsCode = (data) => request.post('/auth/sms/send', data)

/** 验证码登录：{ mobile, code } -> 同 login 返回（含 token / 企业 / 角色 / 权限点） */
export const smsLogin = (data) => request.post('/auth/sms/login', data)
