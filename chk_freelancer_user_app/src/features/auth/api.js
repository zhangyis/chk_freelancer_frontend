import request from '@/utils/request'

/** C 端登录：{ mobile, password } -> { token, expireSeconds, accountId, name, mobile, avatar, realNameStatus } */
export const login = (data) => request.post('/auth/login', data)

/**
 * C 端账号密码注册（注册即登录）
 * { mobile, password, confirmPassword, nickname? } -> 与 login 同结构（含 token，不返回密码）
 */
export const register = (data) => request.post('/auth/register', data)

/** 发送短信验证码：{ mobile } -> void（60s 冷却；测试模式固定验证码，控制台打印） */
export const sendSmsCode = (data) => request.post('/auth/sms/send', data)

/** 短信验证码登录：{ mobile, code } -> { token, ... } 同 login 返回 */
export const smsLogin = (data) => request.post('/auth/sms/login', data)

/** 微信登录开通状态：{ enabled, mock }；未配置时按钮 toast「未开通」 */
export const wechatConfig = () => request.post('/auth/wechat/config')

/** 微信一键登录：{ code } -> LoginVo；未绑定手机号时 { needBindPhone:true, token:null } */
export const wechatLogin = (data) => request.post('/auth/wechat/login', data)

/** mock 手机号绑定：{ code, mobile } -> LoginVo（绑定成功后签发 token） */
export const wechatBindPhone = (data) => request.post('/auth/wechat/bind-phone', data)

/** 当前登录用户 */
export const current = () => request.get('/auth/current')

/** 退出登录 */
export const logout = () => request.post('/auth/logout')
