import axios from 'axios'
import { ElMessage } from 'element-plus'
import { getToken, removeToken } from './auth'

/**
 * 统一请求封装
 * 后端约定：HTTP 恒为 200，业务结果看 body.code，200 为成功。
 */
const service = axios.create({
  baseURL: '/api/business',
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
      removeToken()
      ElMessage.error('登录已过期，请重新登录')
      // 用 replace 避免在历史记录里堆一堆登录页
      window.location.hash = ''
      window.location.href = '/login'
      return Promise.reject(new Error(res.message || '未登录'))
    }
    ElMessage.error(res.message || '操作失败')
    return Promise.reject(new Error(res.message || '操作失败'))
  },
  (error) => {
    const status = error?.response?.status
    if (status === 401) {
      removeToken()
      window.location.href = '/login'
      return Promise.reject(error)
    }
    ElMessage.error(error.message || '网络异常，请稍后重试')
    return Promise.reject(error)
  }
)

export default service
