import { createRouter, createWebHistory } from 'vue-router'
import { ElMessage } from 'element-plus'
import { menuRoutes, hiddenRoutes, flatRoutes } from './routes'
import { useUserStore } from '@/store/user'
import { getToken } from '@/utils/auth'

const Layout = () => import('@/layout/index.vue')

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
      component: Layout,
      redirect: '/dashboard',
      children: [...flatRoutes(menuRoutes), ...hiddenRoutes]
    },
    {
      path: '/403',
      name: 'Forbidden',
      component: () => import('@/features/error/views/403.vue'),
      meta: { public: true }
    },
    { path: '/:pathMatch(.*)*', redirect: '/dashboard' }
  ]
})

router.beforeEach(async (to, from, next) => {
  document.title = to.meta?.title ? `${to.meta.title} · 辰漫坊` : '辰漫坊'

  if (to.meta?.public) {
    next()
    return
  }

  if (!getToken()) {
    next({ path: '/login', query: { redirect: to.fullPath } })
    return
  }

  const userStore = useUserStore()
  // 刷新后 store 是空的，用 current 接口恢复（同时拿到最新权限点）
  if (!userStore.userInfo) {
    try {
      await userStore.fetchCurrent()
    } catch (e) {
      next({ path: '/login' })
      return
    }
  }

  // 路由级权限校验：前端拦一道，服务端还会再校验一次
  if (to.meta?.perm && !userStore.hasPerm(to.meta.perm)) {
    ElMessage.warning('当前角色无权访问该页面')
    next('/403')
    return
  }

  next()
})

export default router
