import axios from 'axios'
import { ElMessage } from 'element-plus'

const TOKEN_KEY = 'chk_fl_admin_token'

export const getToken = () => localStorage.getItem(TOKEN_KEY) || ''
export const setToken = (t) => localStorage.setItem(TOKEN_KEY, t)
export const removeToken = () => localStorage.removeItem(TOKEN_KEY)

/**
 * 后台接口统一封装
 * 后端约定与 B 端一致：HTTP 恒 200，业务结果看 body.code。
 * 注意：chk_freelancer_backend 目前只有 /api/admin/health，其余接口待实现，
 * 页面在拿不到数据时会显示「接口待实现」而不是报错弹窗。
 */
// baseURL 置空：backend 9902 同时存在 /api/admin/health 与 /api/backend/**（auth/enterprise/demand/order/dispute），
// 各调用方传完整路径，避免单一前缀对不上后端 @RequestMapping。
const service = axios.create({ baseURL: '', timeout: 20000 })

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
      removeToken()
      window.location.href = '/login'
      return Promise.reject(new Error('未登录'))
    }
    ElMessage.error(res.message || '操作失败')
    return Promise.reject(new Error(res.message))
  },
  (error) => {
    // 404 说明后端接口还没写，交给页面展示占位，不弹全局错误
    if (error?.response?.status === 404) {
      return Promise.reject(error)
    }
    ElMessage.error(error.message || '网络异常')
    return Promise.reject(error)
  }
)

export default service
