import { defineStore } from 'pinia'
import { ref, computed } from 'vue'
import request from '@/utils/request'
import { getToken, setToken, removeToken } from '@/utils/auth'

/**
 * 后台登录态
 * 真实接口：POST /api/backend/auth/login（sys_account 校验，返回 JWT）。
 * 后端不可用（404/网络断）时回退骨架模式，保证页面结构可演示；
 * 账号密码错误由 request.js 拦截器统一弹错，不回退。
 */
export const useUserStore = defineStore('admin', () => {
  const token = ref(getToken())
  const userInfo = ref(JSON.parse(localStorage.getItem('chk_fl_admin_user') || 'null'))

  const isLogin = computed(() => !!token.value)
  const roleCode = computed(() => userInfo.value?.roleCode || 'ADMIN')

  async function login(form) {
    let data
    try {
      const res = await request.post('/api/backend/auth/login', {
        mobile: form.username,
        password: form.password
      })
      data = {
        token: res.token,
        name: res.name || '平台运营',
        accountId: res.accountId,
        accountType: res.accountType,
        roleCode: 'ADMIN',
        roleName: '平台运营'
      }
    } catch (e) {
      if (e?.response?.status !== 404) throw e
      // 骨架兜底（后端服务未启动/接口不存在时）
      data = {
        token: 'dev-admin-token',
        name: form.username || '平台管理员',
        roleCode: 'ADMIN',
        roleName: '超级管理员'
      }
    }
    token.value = data.token
    userInfo.value = data
    setToken(data.token)
    localStorage.setItem('chk_fl_admin_user', JSON.stringify(data))
    return data
  }

  async function logout() {
    try {
      await request.post('/api/backend/auth/logout')
    } catch (e) {
      // 忽略登出接口异常，本地照常清理
    }
    token.value = ''
    userInfo.value = null
    removeToken()
    localStorage.removeItem('chk_fl_admin_user')
  }

  return { token, userInfo, isLogin, roleCode, login, logout }
})
