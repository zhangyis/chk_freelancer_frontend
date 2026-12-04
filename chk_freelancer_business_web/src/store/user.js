import { defineStore } from 'pinia'
import { ref, computed } from 'vue'
import { login as loginApi, logout as logoutApi, getCurrent } from '@/features/auth/api'
import { getToken, setToken, removeToken } from '@/utils/auth'

export const useUserStore = defineStore('user', () => {
  const token = ref(getToken())
  const userInfo = ref(null)

  const isLogin = computed(() => !!token.value)
  const perms = computed(() => userInfo.value?.perms || [])
  const enterpriseName = computed(() => userInfo.value?.enterpriseName || '')
  const roleName = computed(() => userInfo.value?.roleName || '')

  /** 是否具备某权限点 */
  function hasPerm(perm) {
    if (!perm) return true
    return perms.value.includes(perm)
  }

  async function login(form) {
    const data = await loginApi(form)
    token.value = data.token
    setToken(data.token)
    userInfo.value = data
    return data
  }

  /** 刷新页面时恢复登录态与最新权限 */
  async function fetchCurrent() {
    if (!token.value) return null
    const data = await getCurrent()
    userInfo.value = data
    return data
  }

  async function logout() {
    try {
      await logoutApi()
    } catch (e) {
      // 退出失败也要清本地，否则用户会卡在登录态
    }
    token.value = ''
    userInfo.value = null
    removeToken()
  }

  return {
    token,
    userInfo,
    isLogin,
    perms,
    enterpriseName,
    roleName,
    hasPerm,
    login,
    fetchCurrent,
    logout
  }
})
