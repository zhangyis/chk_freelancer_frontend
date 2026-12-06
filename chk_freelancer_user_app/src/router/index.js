import { createRouter, createWebHistory } from 'vue-router'
import { getToken } from '@/utils/auth'

const routes = [
  { path: '/', redirect: '/hall' },
  {
    path: '/login',
    component: () => import('@/features/auth/views/login.vue'),
    meta: { public: true, tab: false, title: '登录' }
  },
  { path: '/hall', component: () => import('@/features/demand/views/hall.vue'), meta: { title: '派单大厅' } },
  { path: '/orders', component: () => import('@/features/order/views/index.vue'), meta: { title: '我的订单' } },
  { path: '/works', component: () => import('@/features/order/views/works.vue'), meta: { title: '我的作品' } },
  {
    path: '/notifications',
    component: () => import('@/features/notification/views/index.vue'),
    meta: { title: '消息中心' }
  },
  { path: '/credit', component: () => import('@/features/credit/views/index.vue'), meta: { title: '信誉分' } },
  { path: '/appeals', component: () => import('@/features/report/views/appeal.vue'), meta: { title: '我的申诉' } },
  { path: '/profile', component: () => import('@/features/wallet/views/profile.vue'), meta: { title: '我的' } }
]

const router = createRouter({ history: createWebHistory(), routes })

router.beforeEach((to, from, next) => {
  document.title = to.meta?.title ? `${to.meta.title} · 辰汇客` : '辰汇客'
  if (to.meta?.public) return next()
  if (!getToken()) return next({ path: '/login', query: { redirect: to.fullPath } })
  next()
})

export default router
