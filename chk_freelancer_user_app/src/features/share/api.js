import axios from 'axios'

/**
 * 分享落地页接口（O15）
 * <p>
 * 刻意不复用 `@/utils/request`：那是登录态实例，401 时会清 token 并跳登录页；
 * 分享页是「未登录也要能看」的场景，任何未登录错误都会让微信里的访客直接看到白屏/跳转。
 * 因此这里用独立实例：不带 token、不做 401 跳转，失败就交给页面展示「链接已失效」。
 */
const publicApi = axios.create({ baseURL: (import.meta.env.VITE_API_BASE || '') + '/api/user', timeout: 15000 })

publicApi.interceptors.response.use(
  (response) => {
    const res = response.data
    if (res && res.code === 200) return res.data
    return Promise.reject(new Error(res?.message || '内容加载失败'))
  },
  (error) => Promise.reject(error)
)

/** 作品分享落地：只返回已通过审核的作品公开字段 */
export const getWorkShare = (id) => publicApi.get(`/work/share/${id}`)

/** 需求分享落地：标题/预算/交付类型/交付摘要/截止时间 */
export const getDemandShare = (id) => publicApi.get(`/demand/share/${id}`)

/** 作者主页分享落地：昵称/等级 + 已通过作品 */
export const getAuthorShare = (id) => publicApi.get(`/work/share/author/${id}`)
