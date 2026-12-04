import axios from 'axios'
import { showToast } from 'vant'

const TOKEN_KEY = 'chk_fl_user_token'

export const getToken = () => localStorage.getItem(TOKEN_KEY) || ''
export const setToken = (t) => localStorage.setItem(TOKEN_KEY, t)
export const removeToken = () => localStorage.removeItem(TOKEN_KEY)

/**
 * C 端接口封装
 * chk_freelancer_user 目前只有 /api/user/health，业务接口待实现；
 * 页面在拿不到数据时展示空态与说明，不做假数据。
 */
const service = axios.create({ baseURL: '/api/user', timeout: 20000 })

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
    showToast(res.message || '操作失败')
    return Promise.reject(new Error(res.message))
  },
  (error) => {
    if (error?.response?.status === 404) return Promise.reject(error)
    showToast('网络异常，请稍后重试')
    return Promise.reject(error)
  }
)

export default service
