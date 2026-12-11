import axios from 'axios'
import { showToast } from 'vant'

const TOKEN_KEY = 'chk_fl_user_token'

export const getToken = () => localStorage.getItem(TOKEN_KEY) || ''
export const setToken = (t) => localStorage.setItem(TOKEN_KEY, t)
export const removeToken = () => localStorage.removeItem(TOKEN_KEY)

/**
 * C 端接口封装
 * <p>
 * 所有业务请求都必须走本实例：统一在请求拦截器里从 localStorage 读取最新 token 并带
 * {@code Authorization: Bearer <token>}，页面里不要另起 axios/fetch 直连（会丢 token）。
 * <p>
 * 401 处理（B25）：登录态失效时不再「静默清 token + 硬跳 /login」——
 * 那样会丢掉当前页面（例如交付页的 orderId），用户登录后回到列表页，看起来像「提交交付被踢下线」。
 * 现在改为：提示「登录已过期」→ 清 token → 跳登录页并带 redirect=当前完整地址，
 * 登录成功后原路返回交付页；同时保证并发多个请求同时 401 时只提示/跳转一次，
 * 并做短时冷却，避免「登录页 401 → 再跳登录页」的循环。
 */
const service = axios.create({ baseURL: (import.meta.env.VITE_API_BASE || '') + '/api/user', timeout: 20000 })

/** 401 并发去重：同一时刻只处理一次 */
let expiredHandling = false

/** 待执行的「清 token 后跳登录」定时器（DEMA4：登录成功时撤销，避免把刚登录的账号又踢回登录页） */
let expiredTimer = null

/**
 * 撤销「过期跳登录」：登录 / 注册成功后调用。
 * <p>
 * DEMA4（Boss 生产实测「注册后进首页还要二次登录」）：旧实现 401 后先 removeToken，
 * 再 setTimeout 600ms 才 location.replace 到登录页。这 600ms 内用户若已完成登录/注册
 * （登录页预填演示账号，一次点击 + 接口约 200ms 就够），定时器随后照样触发，
 * 把刚登录成功的页面硬跳回登录页 —— 用户看到的就是「登录完还得再登录一次」。
 * 现在登录成功会撤销定时器；定时器触发时也会再确认一次是否已有新 token。
 */
export function cancelPendingExpire() {
  if (expiredTimer) {
    clearTimeout(expiredTimer)
    expiredTimer = null
  }
  expiredHandling = false
}

/** 当前页面地址（含 query，O15 改 hash 路由后取 # 之后的部分），登录页本身返回 null，避免 401 循环 */
function currentRedirect() {
  const { pathname, search, hash } = window.location
  // hash 路由：真实业务路径在 # 之后，例如 /#/orders?x=1 -> /orders?x=1
  const inner = hash && hash.startsWith('#') ? hash.slice(1) : ''
  const target = inner || `${pathname || '/'}${search || ''}`
  if (!target || target.startsWith('/login')) return null
  return target
}

/**
 * 登录页地址：hash 路由下必须是 `/#/login?redirect=...`，
 * 否则 window.location.replace('/login') 会被服务端当成真实路径（静态托管直接 404 白屏）。
 */
function loginUrl(redirect) {
  const base = window.location.pathname || '/'
  return `${base}#/login?redirect=${encodeURIComponent(redirect)}`
}

/**
 * 登录态失效统一处理：提示 + 清 token + 带 redirect 跳登录页
 * 已在登录页时直接忽略（否则会「登录页 401 → 再跳登录页」死循环），
 * 并发多个请求同时 401 只提示、只跳一次。
 */
export function handleTokenExpired(failedToken) {
  const current = getToken()
  // DEMA4：迟到的 401（旧 token 发出的请求在重新登录后才返回）不能清掉新登录态。
  // 当前 token 与失败 token 不一致 = 用户已经重新登录过，这次 401 视为过期噪音，直接忽略。
  if (current && failedToken && current !== failedToken) return
  if (expiredHandling) return
  const redirect = currentRedirect()
  if (!redirect) return
  expiredHandling = true
  removeToken()
  showToast('登录已过期，请重新登录')
  // 留出提示展示时间，再跳登录并带上回跳地址（交付页可凭 orderId 恢复）
  expiredTimer = setTimeout(() => {
    expiredTimer = null
    // 期间用户已完成登录/注册 → 撤销跳转，保住新登录态（DEMA4）
    if (getToken()) {
      expiredHandling = false
      return
    }
    window.location.replace(loginUrl(redirect))
    expiredHandling = false
  }, 600)
}

service.interceptors.request.use((config) => {
  // 每次请求都实时读取 token：同源多标签页重新登录后，本页能立即用上新 token
  const token = getToken()
  if (token) {
    config.headers.Authorization = `Bearer ${token}`
    // 记录本次请求实际携带的 token：401 回来时据此判断是否已被新登录覆盖（DEMA4）
    config.__failedToken = token
  }
  return config
})

service.interceptors.response.use(
  (response) => {
    const res = response.data
    if (res.code === 200) return res.data
    if (res.code === 401) {
      handleTokenExpired(response.config && response.config.__failedToken)
      return Promise.reject(new Error(res.message || '登录已过期'))
    }
    showToast(res.message || '操作失败')
    return Promise.reject(new Error(res.message))
  },
  (error) => {
    const status = error?.response?.status
    if (status === 401) {
      handleTokenExpired(error?.config && error.config.__failedToken)
      return Promise.reject(error)
    }
    if (status === 404) return Promise.reject(error)
    if (axios.isCancel?.(error)) return Promise.reject(error)
    showToast('网络异常，请稍后重试')
    return Promise.reject(error)
  }
)

export default service
