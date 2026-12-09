import { createRouter, createWebHistory } from 'vue-router'
import { menuRoutes, flatRoutes, extraRoutes } from './routes'
import { useUserStore } from '@/store/user'
import { getToken, removeToken } from '@/utils/auth'
import { isTokenExpired } from '@/utils/jwt'

const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  routes: [
    {
      path: '/login',
      name: 'Login',
      component: () => import('@/features/auth/views/login.vue'),
      meta: { public: true, title: '登录' }
    },
    {
      path: '/',
      component: () => import('@/layout/index.vue'),
      redirect: '/dashboard',
      children: [...flatRoutes(menuRoutes), ...extraRoutes]
    },
    { path: '/:pathMatch(.*)*', redirect: '/dashboard' }
  ]
})

router.beforeEach((to, from, next) => {
  document.title = to.meta?.title ? `${to.meta.title} · 运营后台` : '辰漫坊运营后台'
  if (to.meta?.public) return next()
  const token = getToken()
  if (!token) return next({ path: '/login', query: { redirect: to.fullPath }, replace: true })
  // token 存在但已过期：直接回登录页并带 redirect，不渲染业务页（否则进页面后逐接口 401，白屏 + 错误文案）
  if (isTokenExpired(token)) {
    removeToken()
    return next({ path: '/login', query: { redirect: to.fullPath }, replace: true })
  }
  next()
})

export default router
