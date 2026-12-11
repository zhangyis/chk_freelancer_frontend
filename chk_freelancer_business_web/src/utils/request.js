import axios from 'axios'
import { ElMessage } from 'element-plus'
import { getToken, removeToken } from './auth'

/**
 * 部署基路径：生产挂在 /business/ 下（vite base = VITE_BASE），
 * 登录页地址必须用 import.meta.env.BASE_URL 拼，**禁止硬编码 '/login'**
 * —— 硬编码会跳到站点根 /login，静态托管直接 404，表现就是「提示了但没跳回登录页」。
 */
const BASE = import.meta.env.BASE_URL || '/'
const LOGIN_PATH = `${BASE.replace(/\/+$/, '')}/login`

/** 401 并发去重：同一时刻只提示、只跳转一次 */
let expiredHandling = false
/** 短冷却：登录页自身请求 401 时不重复跳转 */
let lastExpiredAt = 0
const EXPIRED_COOLDOWN = 3000

/** 当前站内路由（去掉 BASE_URL 前缀，history 路由口径）；登录页返回 null 防循环 */
function currentRedirect() {
  const { pathname, search } = window.location
  const base = BASE.replace(/\/+$/, '')
  let p = pathname || '/'
  if (base && p.startsWith(base)) p = p.slice(base.length) || '/'
  if (!p.startsWith('/')) p = `/${p}`
  const target = `${p}${search || ''}`
  if (target.startsWith('/login')) return null
  return target
}

/**
 * 登录态失效统一处理：清 token + 只提示一次 + 跳登录页并带 redirect。
 * 返回 true 表示已接管（调用方不要再弹提示）；false 表示在登录页/冷却中，交给页面自己提示。
 */
export function handleTokenExpired(message) {
  const now = Date.now()
  if (expiredHandling || now - lastExpiredAt < EXPIRED_COOLDOWN) return true

  const redirect = currentRedirect()
  if (!redirect) {
    lastExpiredAt = now
    return false
  }

  expiredHandling = true
  lastExpiredAt = now
  removeToken()
  ElMessage.error(message || '登录状态已失效，请重新登录')
  // 留出提示时间再跳，登录成功后按 redirect 回到原页
  setTimeout(() => {
    window.location.replace(`${LOGIN_PATH}?redirect=${encodeURIComponent(redirect)}`)
    expiredHandling = false
  }, 500)
  return true
}

/**
 * 统一请求封装
 * 后端约定：成功时 HTTP 200 + body.code=200；未登录可能返回 body.code=401，
 * 也可能直接返回 HTTP 401（网关拦截）。两种都走同一套失效处理，
 * 否则会出现「只提示不跳登录页」。
 */
const service = axios.create({
  baseURL: (import.meta.env.VITE_API_BASE || '') + '/api/business',
  timeout: 30000
})

service.interceptors.request.use(
  (config) => {
    const token = getToken()
    if (token) {
      config.headers.Authorization = `Bearer ${token}`
    }
    return config
  },
  (error) => Promise.reject(error)
)

service.interceptors.response.use(
  (response) => {
    const res = response.data
    if (res.code === 200) {
      return res.data
    }
    if (res.code === 401) {
      if (!handleTokenExpired(res.message)) {
        ElMessage.error(res.message || '登录状态已失效，请重新登录')
      }
      return Promise.reject(new Error(res.message || '未登录'))
    }
    ElMessage.error(res.message || '操作失败')
    return Promise.reject(new Error(res.message || '操作失败'))
  },
  (error) => {
    const status = error?.response?.status
    if (status === 401) {
      if (!handleTokenExpired(error?.response?.data?.message)) {
        ElMessage.error(error?.response?.data?.message || '登录状态已失效，请重新登录')
      }
      return Promise.reject(error)
    }
    // 404：接口未实现/无数据，交给页面空态，不弹全局错误
    if (status === 404) {
      return Promise.reject(error)
    }
    ElMessage.error(error.message || '网络异常，请稍后重试')
    return Promise.reject(error)
  }
)

export default service
