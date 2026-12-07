import { createRouter, createWebHistory } from 'vue-router'
import { menuRoutes, flatRoutes, extraRoutes } from './routes'
import { useUserStore } from '@/store/user'
import { getToken } from '@/utils/auth'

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
  document.title = to.meta?.title ? `${to.meta.title} · 运营后台` : '辰汇客运营后台'
  if (to.meta?.public) return next()
  if (!getToken()) return next({ path: '/login', query: { redirect: to.fullPath } })
  next()
})

export default router
