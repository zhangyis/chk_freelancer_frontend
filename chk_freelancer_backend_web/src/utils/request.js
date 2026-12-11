import axios from 'axios'
import { ElMessage } from 'element-plus'

const TOKEN_KEY = 'chk_fl_admin_token'

export const getToken = () => localStorage.getItem(TOKEN_KEY) || ''
export const setToken = (t) => localStorage.setItem(TOKEN_KEY, t)
export const removeToken = () => localStorage.removeItem(TOKEN_KEY)

/**
 * 部署基路径：生产挂在 /admin/ 下（vite base = VITE_BASE），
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

function isLoginPage() {
  const pathname = (window.location.pathname || '/').replace(/\/+$/, '')
  return pathname === LOGIN_PATH.replace(/\/+$/, '')
}

/** 当前站内路由（去掉 BASE_URL 前缀，history 路由的 to.fullPath 口径）；登录页返回 null 防循环 */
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
    // 已在登录页（例如账号密码错误）：不跳转，由页面展示错误文案
    lastExpiredAt = now
    return false
  }

  expiredHandling = true
  lastExpiredAt = now
  removeToken()
  ElMessage.error(message || '登录状态已失效，请重新登录')
  // 留出提示时间再跳，保证用户看得见「为什么被踢回登录页」
  setTimeout(() => {
    window.location.replace(`${LOGIN_PATH}?redirect=${encodeURIComponent(redirect)}`)
    expiredHandling = false
  }, 500)
  return true
}

/**
 * 后台接口统一封装
 * 后端约定与 B 端一致：成功时 HTTP 200 + body.code=200；未登录可能返回 body.code=401，
 * 也可能直接返回 HTTP 401。两种都要走同一套失效处理，否则会出现「提示了但不跳登录页」。
 */
// baseURL 置空：backend 9902 同时存在 /api/admin/health 与 /api/backend/**（auth/enterprise/demand/order/dispute），
// 各调用方传完整路径，避免单一前缀对不上后端 @RequestMapping。
const service = axios.create({ baseURL: import.meta.env.VITE_API_BASE || '', timeout: 20000 })

service.interceptors.request.use((config) => {
  const token = getToken()
  if (token) config.headers.Authorization = `Bearer ${token}`
  return config
})

service.interceptors.response.use(
  (response) => {
    const res = response.data
    if (res.code === 200) return res.data
    if (res.code === 401) {
      if (!handleTokenExpired(res.message)) {
        ElMessage.error(res.message || '登录状态已失效，请重新登录')
      }
      return Promise.reject(new Error(res.message || '未登录'))
    }
    ElMessage.error(res.message || '操作失败')
    return Promise.reject(new Error(res.message))
  },
  (error) => {
    const status = error?.response?.status
    // HTTP 401 与 body.code=401 同等处理（生产网关未登录时直接回 401 状态码）
    if (status === 401) {
      if (!handleTokenExpired(error?.response?.data?.message)) {
        ElMessage.error(error?.response?.data?.message || '登录状态已失效，请重新登录')
      }
      return Promise.reject(error)
    }
    // 404 说明后端接口还没写，交给页面展示占位，不弹全局错误
    if (status === 404) {
      return Promise.reject(error)
    }
    ElMessage.error(error.message || '网络异常')
    return Promise.reject(error)
  }
)

export default service
